/**
 * FeraSetu Turso Tenant Database Provisioning State Machine
 *
 * Implements the reliable, idempotent provisioning lifecycle:
 *
 *   PENDING
 *   → CREATING_DATABASE
 *   → DATABASE_CREATED
 *   → CREATING_CREDENTIALS
 *   → APPLYING_SCHEMA
 *   → VERIFYING_SCHEMA
 *   → ACTIVE
 *
 * Failure state: PROVISIONING_FAILED (safely recoverable/retryable).
 *
 * Invariants:
 * - Strictly idempotent with a unique idempotency key per organization.
 * - Distributed lock prevents duplicate database creation under concurrent requests.
 * - Persists every state transition in `tenant_databases` and `tenant_provisioning_events`.
 * - Never activates an incompletely provisioned merchant.
 * - Never stores plaintext auth tokens (encrypts with AES-256-GCM `enc:v1:...`).
 * - Never deletes databases containing merchant data automatically.
 * - Never logs secrets or API tokens.
 */

import { encryptSecret, decryptSecret } from '../services/emailCrypto.js';
import {
  PROVISIONING_STATUS,
  ALLOWED_TRANSITIONS,
  TURSO_DEFAULTS,
  buildTenantDatabaseName,
  validateTursoDatabaseUrl,
} from './config.js';
import { resolveTenantRegionAndGroup } from './regionResolver.js';
import { createTursoPlatformClient } from './apiClient.js';
import { createTursoSqlClient } from './sqlClient.js';
import { runMerchantMigrations, verifyMerchantSchema, MERCHANT_MIGRATIONS } from './migrations.js';
import {
  redactErrorMessage,
  recordProvisioningMetric,
  logTursoEvent,
} from './observability.js';
import { invalidateTursoClientCache } from './router.js';

export class ProvisioningError extends Error {
  constructor(message, { code = 'PROVISIONING_ERROR', status = 500, step = null, retryable = false } = {}) {
    super(redactErrorMessage(message));
    this.name = 'ProvisioningError';
    this.code = code;
    this.status = status;
    this.step = step;
    this.retryable = retryable;
  }
}

/**
 * Computes a deterministic idempotency key per organization.
 */
export function buildProvisioningIdempotencyKey(orgId) {
  return `turso_prov_${String(orgId || '').trim()}`;
}

/**
 * Ensures central control-plane Turso registry tables exist (self-healing safety).
 */
export async function ensureTursoRegistryTables(db) {
  if (!db) throw new ProvisioningError('Control-plane DB binding is required', { code: 'DB_UNAVAILABLE', status: 503 });

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS tenant_databases (
      id TEXT PRIMARY KEY,
      org_id TEXT UNIQUE NOT NULL,
      database_id TEXT UNIQUE,
      database_name TEXT UNIQUE NOT NULL,
      database_url TEXT,
      database_group TEXT NOT NULL,
      region TEXT NOT NULL,
      schema_version INTEGER NOT NULL DEFAULT 0,
      provisioning_status TEXT NOT NULL DEFAULT 'PENDING',
      idempotency_key TEXT UNIQUE NOT NULL,
      auth_token_encrypted TEXT,
      token_expires_at TEXT,
      token_rotated_at TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      last_failed_step TEXT,
      provisioning_started_at TEXT,
      provisioned_at TEXT,
      last_health_check_at TEXT,
      last_health_status TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS tenant_provisioning_events (
      id TEXT PRIMARY KEY,
      org_id TEXT NOT NULL,
      database_name TEXT,
      from_status TEXT,
      to_status TEXT NOT NULL,
      duration_ms INTEGER,
      attempt INTEGER NOT NULL DEFAULT 1,
      error_message TEXT,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    )
  `).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS tenant_provisioning_locks (
      org_id TEXT PRIMARY KEY,
      locked_by TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `).run();
}

/**
 * Strips sensitive columns before returning a tenant database record to callers/APIs.
 */
export function sanitizeTenantDatabaseRecord(row) {
  if (!row) return null;
  const {
    auth_token_encrypted: _redacted,
    ...safe
  } = row;
  return {
    ...safe,
    has_credentials: Boolean(_redacted),
  };
}

/**
 * Acquires a distributed lock for an organization's provisioning run.
 */
export async function acquireProvisioningLock(db, orgId, lockId, ttlSeconds = TURSO_DEFAULTS.lockTtlSeconds) {
  const now = new Date();
  const nowIso = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();

  // Reclaim expired lock (crash recovery)
  try {
    await db.prepare('DELETE FROM tenant_provisioning_locks WHERE org_id = ? AND expires_at < ?')
      .bind(orgId, nowIso)
      .run();
  } catch {}

  try {
    await db.prepare(`
      INSERT INTO tenant_provisioning_locks (org_id, locked_by, expires_at, created_at)
      VALUES (?, ?, ?, ?)
    `).bind(orgId, lockId, expiresAt, nowIso).run();
    return true;
  } catch {
    return false;
  }
}

/**
 * Releases the provisioning lock owned by `lockId`.
 */
export async function releaseProvisioningLock(db, orgId, lockId) {
  try {
    await db.prepare('DELETE FROM tenant_provisioning_locks WHERE org_id = ? AND locked_by = ?')
      .bind(orgId, lockId)
      .run();
  } catch {}
}

/**
 * Records a state transition in `tenant_databases` and `tenant_provisioning_events`.
 */
async function transitionState(db, {
  orgId,
  databaseName,
  fromStatus,
  toStatus,
  updates = {},
  attempt = 1,
  durationMs = null,
  errorMessage = null,
  metadata = null,
}) {
  if (fromStatus && fromStatus !== toStatus) {
    const allowed = ALLOWED_TRANSITIONS[fromStatus];
    if (allowed && !allowed.has(toStatus)) {
      throw new ProvisioningError(
        `Invalid provisioning state transition: ${fromStatus} -> ${toStatus}`,
        { code: 'INVALID_STATE_TRANSITION', status: 409 }
      );
    }
  }

  const now = new Date().toISOString();
  const setClauses = ['provisioning_status = ?', 'updated_at = ?'];
  const values = [toStatus, now];

  for (const [col, val] of Object.entries(updates)) {
    setClauses.push(`${col} = ?`);
    values.push(val);
  }
  values.push(orgId);

  await db.prepare(
    `UPDATE tenant_databases SET ${setClauses.join(', ')} WHERE org_id = ?`
  ).bind(...values).run();

  const redactedErr = errorMessage ? redactErrorMessage(errorMessage) : null;
  try {
    await db.prepare(`
      INSERT INTO tenant_provisioning_events (
        id, org_id, database_name, from_status, to_status,
        duration_ms, attempt, error_message, metadata_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      `tpe_${crypto.randomUUID()}`,
      orgId,
      databaseName || null,
      fromStatus || null,
      toStatus,
      durationMs,
      attempt,
      redactedErr,
      metadata ? JSON.stringify(metadata) : null,
      now
    ).run();
  } catch {}

  logTursoEvent('state_transition', {
    org_id: orgId,
    database_name: databaseName,
    from_status: fromStatus,
    to_status: toStatus,
    attempt,
    duration_ms: durationMs,
    error: redactedErr,
    ...(metadata || {}),
  }, toStatus === PROVISIONING_STATUS.PROVISIONING_FAILED ? 'error' : 'info');
}

/**
 * Ensures a `PENDING` registry row exists for `orgId` idempotently.
 */
export async function registerPendingTenantDatabase(db, {
  orgId,
  region,
  country,
  market,
  env = {},
  idempotencyKey = null,
}) {
  await ensureTursoRegistryTables(db);

  const existing = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?')
    .bind(orgId)
    .first();
  if (existing) {
    return existing;
  }

  const resolved = resolveTenantRegionAndGroup({ region, country, market, env });
  const databaseName = buildTenantDatabaseName(orgId, resolved.region, env);
  const key = idempotencyKey || buildProvisioningIdempotencyKey(orgId);
  const now = new Date().toISOString();
  const id = `tdb_${crypto.randomUUID()}`;

  try {
    await db.prepare(`
      INSERT INTO tenant_databases (
        id, org_id, database_name, database_group, region,
        schema_version, provisioning_status, idempotency_key,
        retry_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 0, 'PENDING', ?, 0, ?, ?)
    `).bind(id, orgId, databaseName, resolved.group, resolved.region, key, now, now).run();
  } catch {
    // Race condition: another concurrent call inserted first
    const raced = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?')
      .bind(orgId)
      .first();
    if (raced) return raced;
    throw new ProvisioningError('Failed to register tenant database record', {
      code: 'REGISTRY_INSERT_FAILED',
      status: 500,
    });
  }

  try {
    await db.prepare(`
      INSERT INTO tenant_provisioning_events (
        id, org_id, database_name, from_status, to_status,
        attempt, metadata_json, created_at
      ) VALUES (?, ?, ?, NULL, 'PENDING', 1, ?, ?)
    `).bind(
      `tpe_${crypto.randomUUID()}`,
      orgId,
      databaseName,
      JSON.stringify({ region: resolved.region, group: resolved.group, usedFallback: resolved.usedFallback }),
      now
    ).run();
  } catch {}

  return await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?')
    .bind(orgId)
    .first();
}

/**
 * Updates merchant organization/shop activation status in central control plane.
 * Only called with `ACTIVE` AFTER full provisioning & schema verification succeed.
 */
async function updateMerchantActivationStatus(db, orgId, status) {
  const now = new Date().toISOString();
  const shopStatus = status === PROVISIONING_STATUS.ACTIVE ? 'active' : 'provisioning';

  try {
    await db.prepare(
      'UPDATE organizations SET db_provisioning_status = ?, updated_at = ? WHERE id = ?'
    ).bind(status, now, orgId).run();
  } catch {
    // Backward compatibility if column has not been added to organizations yet
  }

  try {
    await db.prepare(
      'UPDATE shops SET status = ?, updated_at = ? WHERE organization_id = ?'
    ).bind(shopStatus, now, orgId).run();
  } catch {}
}

/**
 * Parses a Turso JWT expiration duration string into an ISO timestamp (or null for "never").
 */
function computeTokenExpiresAt(expirationStr) {
  if (!expirationStr || expirationStr === 'never') return null;
  const regex = /(\d+)([wdhms])/g;
  let totalMs = 0;
  let matched = false;
  let m;
  while ((m = regex.exec(String(expirationStr))) !== null) {
    matched = true;
    const n = Number(m[1]);
    const unit = m[2];
    if (unit === 'w') totalMs += n * 7 * 86400_000;
    else if (unit === 'd') totalMs += n * 86400_000;
    else if (unit === 'h') totalMs += n * 3600_000;
    else if (unit === 'm') totalMs += n * 60_000;
    else if (unit === 's') totalMs += n * 1000;
  }
  return matched && totalMs > 0 ? new Date(Date.now() + totalMs).toISOString() : null;
}

/**
 * Encrypts a database auth token and asserts it produced valid AES-256-GCM ciphertext.
 */
async function encryptDatabaseToken(jwt, env) {
  const encrypted = await encryptSecret(jwt, env);
  if (!encrypted || !encrypted.startsWith('enc:v1:')) {
    throw new ProvisioningError(
      'Database credential encryption failed. Ensure DATA_ENCRYPTION_KEY is configured.',
      { code: 'CREDENTIAL_ENCRYPTION_FAILED', status: 500, step: PROVISIONING_STATUS.CREATING_CREDENTIALS }
    );
  }
  return encrypted;
}

/**
 * Decrypts a stored database auth token, strictly rejecting plaintext values.
 */
export async function decryptDatabaseToken(encryptedRef, env) {
  if (!encryptedRef || typeof encryptedRef !== 'string' || !encryptedRef.startsWith('enc:v1:')) {
    throw new ProvisioningError(
      'Stored database credential is missing or not encrypted',
      { code: 'INVALID_ENCRYPTED_CREDENTIAL', status: 500 }
    );
  }
  return await decryptSecret(encryptedRef, env);
}

/**
 * Executes the complete idempotent Turso provisioning state machine for an organization.
 * Safely resumes from the last durable checkpoint after retries or Worker crashes.
 */
export async function provisionTenantDatabase(orgId, env, options = {}) {
  if (!orgId || typeof orgId !== 'string') {
    throw new ProvisioningError('orgId is required', { code: 'INVALID_ORG_ID', status: 400 });
  }

  const db = env.DB;
  await ensureTursoRegistryTables(db);
  recordProvisioningMetric('provisioningAttempts', 1);

  const startedAt = Date.now();
  const lockId = `lock_${crypto.randomUUID()}`;
  const forceRetry = Boolean(options.forceRetry);

  // 1. Acquire per-org lock to prevent concurrent duplicate provisioning
  const acquired = await acquireProvisioningLock(db, orgId, lockId, options.lockTtlSeconds || TURSO_DEFAULTS.lockTtlSeconds);
  if (!acquired) {
    const current = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind(orgId).first();
    if (current?.provisioning_status === PROVISIONING_STATUS.ACTIVE) {
      return {
        alreadyActive: true,
        skippedConcurrent: false,
        database: sanitizeTenantDatabaseRecord(current),
      };
    }
    return {
      alreadyActive: false,
      skippedConcurrent: true,
      database: sanitizeTenantDatabaseRecord(current),
    };
  }

  let record = null;
  let currentStatus = null;
  let activeStep = null;

  try {
    // 2. Load or register pending record idempotently
    record = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind(orgId).first();
    if (!record) {
      // Load org metadata if caller didn't pass explicit region/country/market
      let region = options.region;
      let country = options.country;
      let market = options.market;
      if (!region && !country && !market) {
        const orgRow = await db.prepare('SELECT market, country FROM organizations WHERE id = ?').bind(orgId).first();
        if (orgRow) {
          country = orgRow.country;
          market = orgRow.market;
        }
      }
      record = await registerPendingTenantDatabase(db, {
        orgId,
        region,
        country,
        market,
        env,
        idempotencyKey: options.idempotencyKey,
      });
    }

    currentStatus = record.provisioning_status;

    // Already ACTIVE -> strictly idempotent no-op
    if (currentStatus === PROVISIONING_STATUS.ACTIVE && !options.verifyWhenActive) {
      return {
        alreadyActive: true,
        skippedConcurrent: false,
        database: sanitizeTenantDatabaseRecord(record),
      };
    }

    const attempt = (Number(record.retry_count) || 0) + (currentStatus === PROVISIONING_STATUS.PROVISIONING_FAILED || forceRetry ? 1 : 1);
    const apiClient = options.apiClient || createTursoPlatformClient({ env });
    const sqlClientFactory = options.sqlClientFactory || ((cfg) => createTursoSqlClient({ ...cfg, env }));
    const migrations = options.migrations || MERCHANT_MIGRATIONS;

    // Optionally verify target regional group exists in Turso org before creating DB
    if (options.validateGroupExists !== false && (!record.database_id || !record.database_url)) {
      const groups = await apiClient.listGroups();
      if (Array.isArray(groups) && groups.length > 0) {
        const groupNames = groups.map(g => String(g?.name || '').toLowerCase());
        if (!groupNames.includes(String(record.database_group).toLowerCase())) {
          resolveTenantRegionAndGroup({
            region: record.region,
            env,
            availableGroups: groupNames,
          });
        }
      }
    }

    let databaseId = record.database_id;
    let databaseUrl = record.database_url;
    let encryptedToken = record.auth_token_encrypted;
    let plainToken = null;

    // ─── STEP 1: CREATING_DATABASE → DATABASE_CREATED ────────────────────────
    if (!databaseId || !databaseUrl) {
      activeStep = PROVISIONING_STATUS.CREATING_DATABASE;
      await transitionState(db, {
        orgId,
        databaseName: record.database_name,
        fromStatus: currentStatus,
        toStatus: PROVISIONING_STATUS.CREATING_DATABASE,
        attempt,
        updates: {
          provisioning_started_at: record.provisioning_started_at || new Date().toISOString(),
          last_error: null,
          last_failed_step: null,
          ...(currentStatus === PROVISIONING_STATUS.PROVISIONING_FAILED ? { retry_count: (Number(record.retry_count) || 0) + 1 } : {}),
        },
      });
      currentStatus = PROVISIONING_STATUS.CREATING_DATABASE;

      let createdDb;
      try {
        createdDb = await apiClient.createDatabase({
          name: record.database_name,
          group: record.database_group,
        });
      } catch (dbErr) {
        recordProvisioningMetric('databaseCreationFailures', 1);
        throw new ProvisioningError(dbErr.message, {
          code: dbErr.code || 'DATABASE_CREATION_FAILED',
          status: dbErr.status || 502,
          step: PROVISIONING_STATUS.CREATING_DATABASE,
          retryable: Boolean(dbErr.retryable),
        });
      }

      databaseId = createdDb.databaseId;
      databaseUrl = createdDb.databaseUrl;

      await transitionState(db, {
        orgId,
        databaseName: record.database_name,
        fromStatus: currentStatus,
        toStatus: PROVISIONING_STATUS.DATABASE_CREATED,
        attempt,
        updates: {
          database_id: databaseId,
          database_url: databaseUrl,
        },
        metadata: {
          database_id: databaseId,
          database_group: createdDb.group || record.database_group,
          alreadyExisted: Boolean(createdDb.alreadyExisted),
        },
      });
      currentStatus = PROVISIONING_STATUS.DATABASE_CREATED;
    } else if (currentStatus === PROVISIONING_STATUS.PENDING || currentStatus === PROVISIONING_STATUS.PROVISIONING_FAILED) {
      // Resume after crash when DB was already persisted
      await transitionState(db, {
        orgId,
        databaseName: record.database_name,
        fromStatus: currentStatus,
        toStatus: PROVISIONING_STATUS.DATABASE_CREATED,
        attempt,
        updates: {
          last_error: null,
          last_failed_step: null,
          ...(currentStatus === PROVISIONING_STATUS.PROVISIONING_FAILED ? { retry_count: (Number(record.retry_count) || 0) + 1 } : {}),
        },
        metadata: { resumed: true },
      });
      currentStatus = PROVISIONING_STATUS.DATABASE_CREATED;
    }

    // ─── STEP 2: CREATING_CREDENTIALS ────────────────────────────────────────
    if (!encryptedToken || options.regenerateToken) {
      activeStep = PROVISIONING_STATUS.CREATING_CREDENTIALS;
      await transitionState(db, {
        orgId,
        databaseName: record.database_name,
        fromStatus: currentStatus,
        toStatus: PROVISIONING_STATUS.CREATING_CREDENTIALS,
        attempt,
      });
      currentStatus = PROVISIONING_STATUS.CREATING_CREDENTIALS;

      let tokenRes;
      try {
        tokenRes = await apiClient.createDatabaseToken(record.database_name, {
          expiration: env.TURSO_TOKEN_EXPIRATION || TURSO_DEFAULTS.defaultTokenExpiration,
          authorization: TURSO_DEFAULTS.defaultTokenAuthorization,
        });
      } catch (tokErr) {
        recordProvisioningMetric('credentialCreationFailures', 1);
        throw new ProvisioningError(tokErr.message, {
          code: tokErr.code || 'CREDENTIAL_CREATION_FAILED',
          status: tokErr.status || 502,
          step: PROVISIONING_STATUS.CREATING_CREDENTIALS,
          retryable: Boolean(tokErr.retryable),
        });
      }

      plainToken = tokenRes.jwt;
      encryptedToken = await encryptDatabaseToken(plainToken, env);
      const tokenExpiresAt = computeTokenExpiresAt(tokenRes.expiration);

      await db.prepare(`
        UPDATE tenant_databases
        SET auth_token_encrypted = ?, token_expires_at = ?, updated_at = ?
        WHERE org_id = ?
      `).bind(encryptedToken, tokenExpiresAt, new Date().toISOString(), orgId).run();
    } else {
      plainToken = await decryptDatabaseToken(encryptedToken, env);
    }

    // Validate database URL strictly before opening SQL client
    validateTursoDatabaseUrl(databaseUrl, env);
    const sqlClient = sqlClientFactory({ databaseUrl, authToken: plainToken });

    // ─── STEP 3: APPLYING_SCHEMA ─────────────────────────────────────────────
    activeStep = PROVISIONING_STATUS.APPLYING_SCHEMA;
    await transitionState(db, {
      orgId,
      databaseName: record.database_name,
      fromStatus: currentStatus,
      toStatus: PROVISIONING_STATUS.APPLYING_SCHEMA,
      attempt,
    });
    currentStatus = PROVISIONING_STATUS.APPLYING_SCHEMA;

    let migrationResult;
    try {
      migrationResult = await runMerchantMigrations(sqlClient, { migrations });
    } catch (migErr) {
      recordProvisioningMetric('migrationFailures', 1);
      throw new ProvisioningError(migErr.message, {
        code: 'SCHEMA_MIGRATION_FAILED',
        status: 500,
        step: PROVISIONING_STATUS.APPLYING_SCHEMA,
        retryable: true,
      });
    }

    await db.prepare(
      'UPDATE tenant_databases SET schema_version = ?, updated_at = ? WHERE org_id = ?'
    ).bind(migrationResult.schemaVersion, new Date().toISOString(), orgId).run();

    // ─── STEP 4: VERIFYING_SCHEMA ────────────────────────────────────────────
    activeStep = PROVISIONING_STATUS.VERIFYING_SCHEMA;
    await transitionState(db, {
      orgId,
      databaseName: record.database_name,
      fromStatus: currentStatus,
      toStatus: PROVISIONING_STATUS.VERIFYING_SCHEMA,
      attempt,
      metadata: {
        schema_version: migrationResult.schemaVersion,
        applied_versions: migrationResult.appliedVersions,
      },
    });
    currentStatus = PROVISIONING_STATUS.VERIFYING_SCHEMA;

    const verification = await verifyMerchantSchema(sqlClient);
    if (!verification.ok) {
      recordProvisioningMetric('migrationFailures', 1);
      throw new ProvisioningError(
        `Schema verification failed: missing tables [${verification.missingTables.join(', ')}], missing indexes [${verification.missingIndexes.join(', ')}]`,
        {
          code: 'SCHEMA_VERIFICATION_FAILED',
          status: 500,
          step: PROVISIONING_STATUS.VERIFYING_SCHEMA,
          retryable: true,
        }
      );
    }

    // Also run basic connectivity ping
    if (typeof sqlClient.ping === 'function') {
      const pingOk = await sqlClient.ping();
      if (!pingOk) {
        throw new ProvisioningError('Database connectivity check failed after migration', {
          code: 'CONNECTIVITY_CHECK_FAILED',
          status: 503,
          step: PROVISIONING_STATUS.VERIFYING_SCHEMA,
          retryable: true,
        });
      }
    }

    // ─── STEP 5: ACTIVATE ────────────────────────────────────────────────────
    const durationMs = Date.now() - startedAt;
    const nowIso = new Date().toISOString();

    await transitionState(db, {
      orgId,
      databaseName: record.database_name,
      fromStatus: currentStatus,
      toStatus: PROVISIONING_STATUS.ACTIVE,
      attempt,
      durationMs,
      updates: {
        schema_version: verification.schemaVersion,
        provisioned_at: nowIso,
        last_health_check_at: nowIso,
        last_health_status: 'healthy',
        last_error: null,
        last_failed_step: null,
      },
      metadata: {
        schema_version: verification.schemaVersion,
        duration_ms: durationMs,
      },
    });

    // Activate merchant ONLY after provisioning and verification succeed
    await updateMerchantActivationStatus(db, orgId, PROVISIONING_STATUS.ACTIVE);
    invalidateTursoClientCache(orgId);

    recordProvisioningMetric('provisioningSuccesses', 1);
    recordProvisioningMetric('durationMs', durationMs);

    const finalRecord = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind(orgId).first();
    return {
      alreadyActive: false,
      skippedConcurrent: false,
      durationMs,
      database: sanitizeTenantDatabaseRecord(finalRecord),
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const safeErr = redactErrorMessage(err);
    recordProvisioningMetric('provisioningFailures', 1);
    recordProvisioningMetric('durationMs', durationMs);

    if (record) {
      try {
        await transitionState(db, {
          orgId,
          databaseName: record.database_name,
          fromStatus: currentStatus,
          toStatus: PROVISIONING_STATUS.PROVISIONING_FAILED,
          durationMs,
          errorMessage: safeErr,
          updates: {
            last_error: safeErr,
            last_failed_step: activeStep || err.step || currentStatus || 'UNKNOWN',
          },
        });
      } catch {}
    }

    throw err instanceof ProvisioningError
      ? err
      : new ProvisioningError(safeErr, {
          code: err?.code || 'PROVISIONING_FAILED',
          status: err?.status || 500,
          step: activeStep,
          retryable: Boolean(err?.retryable),
        });
  } finally {
    await releaseProvisioningLock(db, orgId, lockId);
  }
}

/**
 * Safely rotates a merchant's database auth token:
 * 1. Mints a new token for the merchant's DB.
 * 2. Encrypts and persists the new token in `tenant_databases`.
 * 3. Invalidates old database-scoped tokens via `/auth/rotate`.
 * 4. Clears cached SQL client in this isolate.
 */
export async function rotateTenantCredentials(orgId, env, options = {}) {
  const db = env.DB;
  await ensureTursoRegistryTables(db);

  const record = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind(orgId).first();
  if (!record || !record.database_name) {
    throw new ProvisioningError(`No Turso database registered for organization '${orgId}'`, {
      code: 'TENANT_DB_NOT_FOUND',
      status: 404,
    });
  }

  const apiClient = options.apiClient || createTursoPlatformClient({ env });

  // Turso's POST /auth/rotate invalidates ALL previously issued tokens by rotating
  // the database signing key. Always rotate the key FIRST, then mint the new token
  // signed with the new key (unless caller explicitly sets invalidateOld: false).
  if (options.invalidateOld !== false) {
    await apiClient.rotateDatabaseTokens(record.database_name);
  }

  const tokenRes = await apiClient.createDatabaseToken(record.database_name, {
    expiration: options.expiration || env.TURSO_TOKEN_EXPIRATION || TURSO_DEFAULTS.defaultTokenExpiration,
    authorization: TURSO_DEFAULTS.defaultTokenAuthorization,
  });

  const encryptedToken = await encryptDatabaseToken(tokenRes.jwt, env);
  const expiresAt = computeTokenExpiresAt(tokenRes.expiration);
  const now = new Date().toISOString();

  await db.prepare(`
    UPDATE tenant_databases
    SET auth_token_encrypted = ?, token_expires_at = ?, token_rotated_at = ?, updated_at = ?
    WHERE org_id = ?
  `).bind(encryptedToken, expiresAt, now, now, orgId).run();

  invalidateTursoClientCache(orgId);
  logTursoEvent('credentials_rotated', {
    org_id: orgId,
    database_name: record.database_name,
    rotated_at: now,
  });

  return {
    rotated: true,
    org_id: orgId,
    database_name: record.database_name,
    token_rotated_at: now,
    token_expires_at: expiresAt,
  };
}

/**
 * Checks connectivity and schema integrity of a merchant's Turso database.
 */
export async function checkTenantDatabaseHealth(orgId, env, options = {}) {
  const db = env.DB;
  await ensureTursoRegistryTables(db);

  const record = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind(orgId).first();
  if (!record) {
    return { ok: false, status: 'NOT_FOUND', org_id: orgId };
  }
  if (!record.database_url || !record.auth_token_encrypted) {
    return { ok: false, status: record.provisioning_status, org_id: orgId, error: 'Missing database URL or credentials' };
  }

  const start = Date.now();
  try {
    const plainToken = await decryptDatabaseToken(record.auth_token_encrypted, env);
    const sqlClient = options.sqlClient || createTursoSqlClient({
      databaseUrl: record.database_url,
      authToken: plainToken,
      env,
    });
    const pingOk = typeof sqlClient.ping === 'function' ? await sqlClient.ping() : true;
    const verification = await verifyMerchantSchema(sqlClient);
    const latencyMs = Date.now() - start;
    const healthy = Boolean(pingOk && verification.ok);
    const now = new Date().toISOString();

    await db.prepare(`
      UPDATE tenant_databases
      SET last_health_check_at = ?, last_health_status = ?, updated_at = ?
      WHERE org_id = ?
    `).bind(now, healthy ? 'healthy' : 'degraded', now, orgId).run();

    if (!healthy) recordProvisioningMetric('healthCheckFailures', 1);

    return {
      ok: healthy,
      status: healthy ? 'healthy' : 'degraded',
      org_id: orgId,
      database_name: record.database_name,
      region: record.region,
      database_group: record.database_group,
      schema_version: verification.schemaVersion,
      missing_tables: verification.missingTables,
      missing_indexes: verification.missingIndexes,
      latency_ms: latencyMs,
      checked_at: now,
    };
  } catch (err) {
    recordProvisioningMetric('healthCheckFailures', 1);
    const safeErr = redactErrorMessage(err);
    const now = new Date().toISOString();
    try {
      await db.prepare(`
        UPDATE tenant_databases
        SET last_health_check_at = ?, last_health_status = 'unhealthy', updated_at = ?
        WHERE org_id = ?
      `).bind(now, now, orgId).run();
    } catch {}
    return {
      ok: false,
      status: 'unhealthy',
      org_id: orgId,
      database_name: record.database_name,
      error: safeErr,
      latency_ms: Date.now() - start,
      checked_at: now,
    };
  }
}

/**
 * Safely cleans up an abandoned failed provisioning attempt.
 * SAFETY INVARIANT:
 * - Refuses to delete any ACTIVE database.
 * - Refuses to delete any database that contains merchant data (products, orders, customers).
 */
export async function cleanupAbandonedProvisioning(orgId, env, options = {}) {
  const db = env.DB;
  await ensureTursoRegistryTables(db);

  const record = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind(orgId).first();
  if (!record) {
    return { cleaned: false, reason: 'not_found' };
  }
  if (record.provisioning_status === PROVISIONING_STATUS.ACTIVE) {
    throw new ProvisioningError('Refusing to delete an ACTIVE merchant database', {
      code: 'REFUSE_DELETE_ACTIVE_DB',
      status: 409,
    });
  }
  if (record.provisioning_status !== PROVISIONING_STATUS.PROVISIONING_FAILED) {
    throw new ProvisioningError(
      `Only PROVISIONING_FAILED records can be cleaned up (current status: ${record.provisioning_status})`,
      { code: 'INVALID_CLEANUP_STATE', status: 409 }
    );
  }

  // If DB was created and has credentials, verify zero merchant rows exist before deleting
  if (record.database_url && record.auth_token_encrypted) {
    const plainToken = await decryptDatabaseToken(record.auth_token_encrypted, env);
    const sqlClient = options.sqlClient || createTursoSqlClient({
      databaseUrl: record.database_url,
      authToken: plainToken,
      env,
    });

    for (const table of ['products', 'orders', 'customers']) {
      try {
        const cntRow = await sqlClient.prepare(`SELECT COUNT(*) as cnt FROM ${table}`).first();
        if (Number(cntRow?.cnt || 0) > 0) {
          throw new ProvisioningError(
            `Refusing to delete database '${record.database_name}': table '${table}' contains merchant data.`,
            { code: 'DATABASE_NOT_EMPTY', status: 409 }
          );
        }
      } catch (err) {
        if (err instanceof ProvisioningError) throw err;
        // Table may not exist yet if failure happened before migration
      }
    }
  }

  if (record.database_name && (record.database_id || options.forceRemoteDelete)) {
    const apiClient = options.apiClient || createTursoPlatformClient({ env });
    await apiClient.deleteDatabase(record.database_name);
  }

  await db.prepare('DELETE FROM tenant_databases WHERE org_id = ?').bind(orgId).run();
  invalidateTursoClientCache(orgId);

  logTursoEvent('abandoned_provisioning_cleaned', {
    org_id: orgId,
    database_name: record.database_name,
  });

  return { cleaned: true, org_id: orgId, database_name: record.database_name };
}

/**
 * Enqueues tenant provisioning via Cloudflare Queues (`env.TURSO_PROVISION_QUEUE`),
 * falling back to `ctx.waitUntil` or inline execution when queue binding isn't present.
 */
export async function enqueueTenantProvisioning(orgId, options = {}, env = {}, ctx = null) {
  const payload = {
    type: 'TURSO_PROVISION_TENANT',
    orgId,
    region: options.region || null,
    country: options.country || null,
    market: options.market || null,
    idempotencyKey: options.idempotencyKey || buildProvisioningIdempotencyKey(orgId),
    enqueuedAt: new Date().toISOString(),
  };

  if (env.TURSO_PROVISION_QUEUE && typeof env.TURSO_PROVISION_QUEUE.send === 'function') {
    await env.TURSO_PROVISION_QUEUE.send(payload);
    logTursoEvent('provisioning_enqueued', { org_id: orgId, transport: 'cloudflare_queue' });
    return { queued: true, transport: 'cloudflare_queue', payload };
  }

  if (options.sync) {
    const result = await provisionTenantDatabase(orgId, env, options);
    return { queued: false, transport: 'sync', result };
  }

  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(
      provisionTenantDatabase(orgId, env, options).catch(err => {
        logTursoEvent('background_provisioning_error', {
          org_id: orgId,
          error: redactErrorMessage(err),
        }, 'error');
      })
    );
    logTursoEvent('provisioning_enqueued', { org_id: orgId, transport: 'wait_until' });
    return { queued: true, transport: 'wait_until', payload };
  }

  return { queued: false, transport: 'deferred', payload };
}

/**
 * Cloudflare Queues batch consumer handler for `TURSO_PROVISION_QUEUE`.
 */
export async function handleProvisioningQueueBatch(batch, env, options = {}) {
  const messages = Array.isArray(batch?.messages) ? batch.messages : [];
  const results = [];

  for (const message of messages) {
    const body = message?.body || {};
    if (body.type !== 'TURSO_PROVISION_TENANT' || !body.orgId) {
      message?.ack?.();
      results.push({ ok: false, skipped: true, reason: 'invalid_message' });
      continue;
    }

    try {
      const res = await provisionTenantDatabase(body.orgId, env, {
        ...options,
        region: body.region,
        country: body.country,
        market: body.market,
        idempotencyKey: body.idempotencyKey,
      });
      message?.ack?.();
      results.push({ ok: true, orgId: body.orgId, ...res });
    } catch (err) {
      logTursoEvent('queue_message_failed', {
        org_id: body.orgId,
        error: redactErrorMessage(err),
        retryable: Boolean(err?.retryable),
      }, 'error');
      if (err?.retryable && typeof message?.retry === 'function') {
        message.retry();
      } else {
        message?.ack?.();
      }
      results.push({ ok: false, orgId: body.orgId, error: redactErrorMessage(err) });
    }
  }

  return results;
}
