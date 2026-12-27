/**
 * FeraSetu Tenant-Aware Turso Database Router
 *
 * Implements strict tenant database resolution with zero cross-tenant access:
 * 1. Validates caller's authorized organization matches target `orgId`.
 * 2. Reads database mapping from central control plane (`tenant_databases`).
 * 3. Fails closed if a registered Turso tenant is not yet ACTIVE.
 * 4. Decrypts the tenant's dedicated DB JWT (rejects plaintext).
 * 5. Reuses cached Hrana SQL client per isolate (never calls Turso management API
 *    on normal SQL queries).
 * 6. Seamlessly falls back to existing D1 (`env.DB`) for legacy merchants without
 *    a `tenant_databases` registry record.
 */

import { TURSO_DEFAULTS, PROVISIONING_STATUS, validateTursoDatabaseUrl } from './config.js';
import { createTursoSqlClient } from './sqlClient.js';
import { decryptSecret } from '../services/emailCrypto.js';

export class TenantRoutingError extends Error {
  constructor(message, { status = 403, code = 'TENANT_ROUTING_ERROR' } = {}) {
    super(message);
    this.name = 'TenantRoutingError';
    this.status = status;
    this.code = code;
  }
}

// Per-isolate LRU client cache: orgId -> { client, cacheKey, expiresAt }
const clientCache = new Map();

export function invalidateTursoClientCache(orgId = null) {
  if (orgId) {
    clientCache.delete(orgId);
  } else {
    clientCache.clear();
  }
}

function getCachedClient(orgId, cacheKey) {
  const entry = clientCache.get(orgId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt || entry.cacheKey !== cacheKey) {
    clientCache.delete(orgId);
    return null;
  }
  // Refresh LRU ordering
  clientCache.delete(orgId);
  clientCache.set(orgId, entry);
  return entry.client;
}

function setCachedClient(orgId, cacheKey, client) {
  if (clientCache.size >= TURSO_DEFAULTS.clientCacheMaxSize) {
    const oldestKey = clientCache.keys().next().value;
    if (oldestKey !== undefined) clientCache.delete(oldestKey);
  }
  clientCache.set(orgId, {
    client,
    cacheKey,
    expiresAt: Date.now() + TURSO_DEFAULTS.clientCacheTtlMs,
  });
}

/**
 * Resolves the database client for a tenant organization.
 *
 * SECURITY INVARIANT:
 * - Always pass `authenticatedOrgId` from verified session/membership middleware
 *   (`requireOrgContext`) so cross-tenant routing is strictly rejected.
 */
export async function getTenantTursoDatabase(orgId, env, {
  authenticatedOrgId = null,
  requireTurso = false,
  sqlClientFactory = null,
} = {}) {
  if (!orgId || typeof orgId !== 'string' || !orgId.trim()) {
    throw new TenantRoutingError('Organization ID is required for database routing', {
      status: 400,
      code: 'MISSING_ORG_ID',
    });
  }

  const targetOrgId = orgId.trim();

  // Strict cross-tenant ownership enforcement
  if (authenticatedOrgId !== null && authenticatedOrgId !== undefined && String(authenticatedOrgId) !== targetOrgId) {
    throw new TenantRoutingError('Cross-tenant database access denied', {
      status: 403,
      code: 'CROSS_TENANT_ACCESS_DENIED',
    });
  }

  let registryRow = null;
  try {
    registryRow = await env.DB.prepare(`
      SELECT org_id, database_id, database_name, database_url, database_group,
             region, schema_version, provisioning_status, auth_token_encrypted,
             token_rotated_at, updated_at
      FROM tenant_databases
      WHERE org_id = ?
    `).bind(targetOrgId).first();
  } catch {
    // Table not migrated yet -> existing D1 merchant compatibility
    registryRow = null;
  }

  // Backward compatibility for legacy merchants not yet migrated to Turso
  if (!registryRow) {
    if (requireTurso) {
      throw new TenantRoutingError(`No Turso database registered for organization '${targetOrgId}'`, {
        status: 404,
        code: 'TENANT_DB_NOT_FOUND',
      });
    }
    return env.DB;
  }

  // Verify tenant isolation on returned row
  if (String(registryRow.org_id) !== targetOrgId) {
    throw new TenantRoutingError('Tenant registry mismatch detected', {
      status: 403,
      code: 'TENANT_REGISTRY_MISMATCH',
    });
  }

  // Never allow traffic to an incompletely provisioned database
  if (registryRow.provisioning_status !== PROVISIONING_STATUS.ACTIVE) {
    throw new TenantRoutingError(
      `Tenant database is not ready (status: ${registryRow.provisioning_status}).`,
      {
        status: registryRow.provisioning_status === PROVISIONING_STATUS.PROVISIONING_FAILED ? 503 : 409,
        code: 'TENANT_DB_NOT_READY',
      }
    );
  }

  if (!registryRow.database_url || !registryRow.auth_token_encrypted) {
    throw new TenantRoutingError('Tenant database credentials are incomplete', {
      status: 503,
      code: 'TENANT_CREDENTIALS_MISSING',
    });
  }

  if (!registryRow.auth_token_encrypted.startsWith('enc:v1:')) {
    throw new TenantRoutingError('Tenant database credential is not encrypted at rest', {
      status: 500,
      code: 'INSECURE_CREDENTIAL_STATE',
    });
  }

  // Strictly validate database URL against allowed Turso host suffixes
  const validated = validateTursoDatabaseUrl(registryRow.database_url, env);
  const cacheKey = `${validated.httpsUrl}|${registryRow.token_rotated_at || ''}|${registryRow.updated_at || ''}`;
  const cached = getCachedClient(targetOrgId, cacheKey);
  if (cached) {
    return cached;
  }

  const plainToken = await decryptSecret(registryRow.auth_token_encrypted, env);
  const client = sqlClientFactory
    ? sqlClientFactory({ databaseUrl: validated.libsqlUrl, authToken: plainToken })
    : createTursoSqlClient({ databaseUrl: validated.libsqlUrl, authToken: plainToken, env });

  setCachedClient(targetOrgId, cacheKey, client);
  return client;
}

/**
 * Convenience wrapper for route handlers that already resolved `orgContext` via `requireOrgContext`.
 */
export async function resolveAuthorizedTenantDatabase(orgContext, env, options = {}) {
  if (!orgContext?.organizationId) {
    throw new TenantRoutingError('Authenticated organization context is required', {
      status: 401,
      code: 'UNAUTHENTICATED_ORG_CONTEXT',
    });
  }
  return await getTenantTursoDatabase(orgContext.organizationId, env, {
    ...options,
    authenticatedOrgId: orgContext.organizationId,
  });
}
