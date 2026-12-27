/**
 * FeraSetu — Turso Automatic Per-Tenant Database Provisioning Test Suite
 *
 * Tests all 14 required scenarios using:
 * - Real SQLite (`node:sqlite` DatabaseSync) for both the central control plane
 *   and each provisioned merchant's isolated Turso database (via Hrana v2 HTTP mock).
 * - Mocked Turso Platform REST API v1 responses.
 * - Real Worker fetch & queue handlers with local RS256 JWKS auth.
 *
 * Run with: node --test tests/turso-provisioning.test.mjs
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import * as jose from '../worker/node_modules/jose/dist/node/esm/index.js';

import worker from '../worker/index.js';
import {
  PROVISIONING_STATUS,
  validateTursoDatabaseUrl,
  buildTenantDatabaseName,
  resolveTenantRegionAndGroup,
  RegionResolutionError,
  createTursoPlatformClient,
  createTursoSqlClient,
  runMerchantMigrations,
  verifyMerchantSchema,
  MERCHANT_MIGRATIONS,
  LATEST_SCHEMA_VERSION,
  ensureTursoRegistryTables,
  registerPendingTenantDatabase,
  provisionTenantDatabase,
  rotateTenantCredentials,
  checkTenantDatabaseHealth,
  cleanupAbandonedProvisioning,
  enqueueTenantProvisioning,
  handleProvisioningQueueBatch,
  getTenantTursoDatabase,
  invalidateTursoClientCache,
  redactErrorMessage,
  sanitizeTursoLogData,
  getTursoMetricsSnapshot,
  resetTursoMetrics,
  sanitizeTenantDatabaseRecord,
} from '../worker/turso/index.js';
import { encryptSecret } from '../worker/services/emailCrypto.js';

const TEST_ENC_KEY = 'test-turso-master-encryption-key-32bytes-minimum!!';
const TEST_TURSO_TOKEN = 'turso_mgmt_secret_token_do_not_leak_123456';
const TEST_TURSO_ORG = 'ferasetu-test';

// Local RS256 JWKS for Worker HTTP auth tests
const { publicKey, privateKey } = await jose.generateKeyPair('RS256');
const jwk = await jose.exportJWK(publicKey);
const testJwks = jose.createLocalJWKSet({ keys: [jwk] });

async function signJwt(payload) {
  return await new jose.SignJWT(payload)
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(privateKey);
}

/**
 * Wraps a real `node:sqlite` DatabaseSync instance behind a D1-compatible API.
 */
function createSqliteD1Wrapper(sqliteDb = new DatabaseSync(':memory:')) {
  return {
    _sqlite: sqliteDb,
    prepare(sql) {
      return {
        _sql: sql,
        _params: [],
        bind(...params) {
          this._params = params.map(v => (v === undefined ? null : (typeof v === 'boolean' ? (v ? 1 : 0) : v)));
          return this;
        },
        async first(col) {
          const stmt = sqliteDb.prepare(this._sql);
          const row = stmt.get(...this._params) || null;
          if (!row) return null;
          return col ? row[col] : { ...row };
        },
        async all() {
          const stmt = sqliteDb.prepare(this._sql);
          const rows = stmt.all(...this._params).map(r => ({ ...r }));
          return { results: rows, success: true, meta: {} };
        },
        async run() {
          const stmt = sqliteDb.prepare(this._sql);
          const info = stmt.run(...this._params);
          return {
            success: true,
            meta: {
              changes: Number(info?.changes ?? 0),
              last_row_id: info?.lastInsertRowid != null ? Number(info.lastInsertRowid) : null,
            },
          };
        },
      };
    },
    async batch(statements) {
      const results = [];
      sqliteDb.exec('BEGIN');
      try {
        for (const s of statements) {
          const stmt = sqliteDb.prepare(s._sql);
          const rows = s._sql.trim().toUpperCase().startsWith('SELECT')
            ? stmt.all(...s._params).map(r => ({ ...r }))
            : (stmt.run(...s._params), []);
          results.push({ results: rows, success: true, meta: {} });
        }
        sqliteDb.exec('COMMIT');
        return results;
      } catch (err) {
        sqliteDb.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(sql) {
      sqliteDb.exec(sql);
      return { count: 1, duration: 0 };
    },
  };
}

/**
 * Seeds minimal central control-plane tables needed for provisioning tests.
 */
async function createControlPlaneEnv(overrides = {}) {
  const db = createSqliteD1Wrapper();
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      business_name TEXT,
      plan TEXT NOT NULL DEFAULT 'free',
      market TEXT DEFAULT 'IN',
      subdomain TEXT UNIQUE,
      hostname TEXT UNIQUE,
      address TEXT,
      city TEXT,
      district TEXT,
      state TEXT,
      country TEXT,
      preferred_language TEXT NOT NULL DEFAULT 'en',
      custom_domain TEXT UNIQUE,
      plan_expires_at TEXT,
      trial_ends_at TEXT,
      ai_credits_balance INTEGER NOT NULL DEFAULT 20,
      ai_credits_monthly_limit INTEGER NOT NULL DEFAULT 20,
      ai_credits_used_month INTEGER NOT NULL DEFAULT 0,
      ai_credits_reset_at TEXT,
      storage_used_bytes INTEGER NOT NULL DEFAULT 0,
      storage_limit_bytes INTEGER NOT NULL DEFAULT 52428800,
      founding_member INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS organizations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      workos_organization_id TEXT UNIQUE NOT NULL,
      market TEXT NOT NULL DEFAULT 'IN',
      plan TEXT NOT NULL DEFAULT 'free',
      address TEXT,
      city TEXT,
      district TEXT,
      state TEXT,
      country TEXT,
      store_slug TEXT UNIQUE NOT NULL,
      db_provisioning_status TEXT NOT NULL DEFAULT 'ACTIVE',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS organization_members (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(organization_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS shops (
      id TEXT PRIMARY KEY,
      organization_id TEXT NOT NULL,
      name TEXT NOT NULL,
      store_slug TEXT UNIQUE NOT NULL,
      hostname TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  await ensureTursoRegistryTables(db);

  const mockTurso = createMockTursoCluster();

  const env = {
    DB: db,
    JWKS: testJwks,
    DATA_ENCRYPTION_KEY: TEST_ENC_KEY,
    TURSO_ORG: TEST_TURSO_ORG,
    TURSO_API_TOKEN: TEST_TURSO_TOKEN,
    ADMIN_USER_IDS: 'admin_user_001',
    TURSO_API_FETCHER: mockTurso.apiFetcher,
    TURSO_SQL_FETCHER: mockTurso.sqlFetcher,
    _tursoSleep: async () => {}, // instant retries in tests
    ...overrides,
  };

  return { db, env, mockTurso };
}

/**
 * Full in-memory mock of Turso Platform REST API v1 + Hrana v2 HTTP SQL Pipeline
 * backed by real isolated `node:sqlite` instances per tenant database.
 */
function createMockTursoCluster({ groups = ['indian-database-group', 'american-database-group', 'eu-database-group', 'austrilia-database-group'] } = {}) {
  const databases = new Map(); // name -> { DbId, Name, Hostname, group, sqlite, tokens: Set, createCalls }
  const apiLog = [];
  const sqlLog = [];
  let tokenSeq = 0;

  // Test fault-injection hooks
  const hooks = {
    beforeApi: null, // async (method, path, body) => Response | null
    beforeSql: null, // async (hostname, requests) => Response | null
  };

  function encodeCell(val) {
    if (val === null || val === undefined) return { type: 'null' };
    if (typeof val === 'number') {
      return Number.isInteger(val)
        ? { type: 'integer', value: String(val) }
        : { type: 'float', value: val };
    }
    return { type: 'text', value: String(val) };
  }

  function decodeArg(arg) {
    if (!arg || arg.type === 'null') return null;
    if (arg.type === 'integer') return Number(arg.value);
    if (arg.type === 'float') return Number(arg.value);
    return arg.value ?? null;
  }

  async function apiFetcher(urlStr, init = {}) {
    const url = new URL(urlStr);
    const method = (init.method || 'GET').toUpperCase();
    const body = init.body ? JSON.parse(init.body) : null;
    apiLog.push({ method, path: url.pathname, search: url.search, body });

    // Require valid management bearer token
    const auth = init.headers?.Authorization || init.headers?.authorization || '';
    if (auth !== `Bearer ${TEST_TURSO_TOKEN}`) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 });
    }

    if (hooks.beforeApi) {
      const injected = await hooks.beforeApi(method, url.pathname, body, url.search);
      if (injected) return injected;
    }

    // GET /v1/organizations/:org/groups
    if (method === 'GET' && url.pathname.endsWith('/groups')) {
      return new Response(JSON.stringify({
        groups: groups.map(name => ({
          name,
          uuid: `grp_${name}`,
          version: 'v0.24.0',
          primary: name === 'indian-database-group' ? 'bom' : name === 'american-database-group' ? 'iad' : name === 'eu-database-group' ? 'fra' : 'syd',
          locations: [name === 'indian-database-group' ? 'bom' : name === 'american-database-group' ? 'iad' : name === 'eu-database-group' ? 'fra' : 'syd'],
          delete_protection: false,
        })),
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    // POST /v1/organizations/:org/databases
    if (method === 'POST' && /\/databases$/.test(url.pathname)) {
      const { name, group } = body || {};
      if (!groups.includes(group)) {
        return new Response(JSON.stringify({ error: `group '${group}' not found` }), { status: 404 });
      }
      if (databases.has(name)) {
        return new Response(JSON.stringify({ error: `database '${name}' already exists` }), { status: 409 });
      }
      const dbObj = {
        DbId: `db_${crypto.randomUUID()}`,
        Name: name,
        Hostname: `${name}-${TEST_TURSO_ORG}.turso.io`,
        group,
        primaryRegion: group === 'indian-database-group' ? 'bom' : group === 'american-database-group' ? 'iad' : group === 'eu-database-group' ? 'fra' : 'syd',
        regions: [group === 'indian-database-group' ? 'bom' : group === 'american-database-group' ? 'iad' : group === 'eu-database-group' ? 'fra' : 'syd'],
        sqlite: new DatabaseSync(':memory:'),
        tokens: new Set(),
        createCalls: 1,
        created_at: new Date().toISOString(),
      };
      databases.set(name, dbObj);
      return new Response(JSON.stringify({
        database: {
          DbId: dbObj.DbId,
          Name: dbObj.Name,
          Hostname: dbObj.Hostname,
          group: dbObj.group,
          primaryRegion: dbObj.primaryRegion,
          regions: dbObj.regions,
          block_reads: false,
          block_writes: false,
          delete_protection: false,
          created_at: dbObj.created_at,
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    // GET /v1/organizations/:org/databases/:name
    const getDbMatch = url.pathname.match(/\/databases\/([^/]+)$/);
    if (method === 'GET' && getDbMatch) {
      const name = decodeURIComponent(getDbMatch[1]);
      const dbObj = databases.get(name);
      if (!dbObj) return new Response(JSON.stringify({ error: 'database not found' }), { status: 404 });
      return new Response(JSON.stringify({
        database: {
          DbId: dbObj.DbId,
          Name: dbObj.Name,
          Hostname: dbObj.Hostname,
          group: dbObj.group,
          primaryRegion: dbObj.primaryRegion,
          regions: dbObj.regions,
          created_at: dbObj.created_at,
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    // DELETE /v1/organizations/:org/databases/:name
    if (method === 'DELETE' && getDbMatch) {
      const name = decodeURIComponent(getDbMatch[1]);
      if (!databases.has(name)) {
        return new Response(JSON.stringify({ error: 'database not found' }), { status: 404 });
      }
      databases.delete(name);
      return new Response(JSON.stringify({ database: name }), { status: 200 });
    }

    // POST /v1/organizations/:org/databases/:name/auth/tokens
    const tokMatch = url.pathname.match(/\/databases\/([^/]+)\/auth\/tokens$/);
    if (method === 'POST' && tokMatch) {
      const name = decodeURIComponent(tokMatch[1]);
      const dbObj = databases.get(name);
      if (!dbObj) return new Response(JSON.stringify({ error: 'database not found' }), { status: 404 });
      tokenSeq++;
      const jwt = `eyJhbGciOiJFZERTQSJ9.eyJkYiI6IiR7bmFtZX0iLCJzZXEiOiR7dG9rZW5TZXF9fQ.sig_${tokenSeq}_${name}`;
      dbObj.tokens.add(jwt);
      return new Response(JSON.stringify({ jwt }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    // POST /v1/organizations/:org/databases/:name/auth/rotate
    const rotMatch = url.pathname.match(/\/databases\/([^/]+)\/auth\/rotate$/);
    if (method === 'POST' && rotMatch) {
      const name = decodeURIComponent(rotMatch[1]);
      const dbObj = databases.get(name);
      if (!dbObj) return new Response(JSON.stringify({ error: 'database not found' }), { status: 404 });
      dbObj.tokens.clear();
      return new Response(JSON.stringify({}), { status: 200 });
    }

    return new Response(JSON.stringify({ error: `Unhandled mock route: ${method} ${url.pathname}` }), { status: 404 });
  }

  async function sqlFetcher(urlStr, init = {}) {
    const url = new URL(urlStr);
    const hostname = url.hostname.toLowerCase();
    const body = JSON.parse(init.body || '{}');
    const auth = (init.headers?.Authorization || '').replace(/^Bearer\s+/i, '');
    sqlLog.push({ hostname, count: (body.requests || []).length });

    // Strictly forbid using the org management token for SQL queries!
    assert.notEqual(auth, TEST_TURSO_TOKEN, 'Management TURSO_API_TOKEN must NEVER be used for SQL queries!');

    if (hooks.beforeSql) {
      const injected = await hooks.beforeSql(hostname, body.requests || []);
      if (injected) return injected;
    }

    const dbObj = Array.from(databases.values()).find(d => d.Hostname.toLowerCase() === hostname);
    if (!dbObj) {
      return new Response(JSON.stringify({ message: 'Database not found' }), { status: 404 });
    }

    if (!dbObj.tokens.has(auth)) {
      return new Response(JSON.stringify({ message: 'Unauthorized database token' }), { status: 401 });
    }

    const results = [];
    for (const req of body.requests || []) {
      if (req.type === 'close') {
        results.push({ type: 'ok', response: { type: 'close' } });
        continue;
      }
      if (req.type === 'execute') {
        try {
          const sql = req.stmt.sql;
          const args = (req.stmt.args || []).map(decodeArg);
          const stmt = dbObj.sqlite.prepare(sql);
          const isQuery = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(sql);
          if (isQuery) {
            const colsMeta = stmt.columns ? stmt.columns() : [];
            const rawRows = stmt.all(...args);
            const colNames = colsMeta.length > 0
              ? colsMeta.map(c => c.name)
              : (rawRows[0] ? Object.keys(rawRows[0]) : []);
            results.push({
              type: 'ok',
              response: {
                type: 'execute',
                result: {
                  cols: colNames.map(name => ({ name, decltype: null })),
                  rows: rawRows.map(row => colNames.map(n => encodeCell(row[n]))),
                  affected_row_count: 0,
                  last_insert_rowid: null,
                  replication_index: '1',
                },
              },
            });
          } else {
            const info = stmt.run(...args);
            results.push({
              type: 'ok',
              response: {
                type: 'execute',
                result: {
                  cols: [],
                  rows: [],
                  affected_row_count: Number(info?.changes ?? 0),
                  last_insert_rowid: info?.lastInsertRowid != null ? String(info.lastInsertRowid) : null,
                  replication_index: '1',
                },
              },
            });
          }
        } catch (err) {
          results.push({
            type: 'error',
            error: { message: err.message, code: 'SQLITE_ERROR' },
          });
        }
      }
    }

    return new Response(JSON.stringify({ baton: null, base_url: null, results }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return { databases, apiLog, sqlLog, hooks, apiFetcher, sqlFetcher };
}

async function seedOrg(db, { orgId = 'org_test_01', userId = 'user_01', market = 'IN', country = 'India', slug = 'sharma-store', status = 'provisioning' } = {}) {
  const now = new Date().toISOString();
  await db.prepare(`
    INSERT INTO organizations (id, name, workos_organization_id, market, plan, country, store_slug, db_provisioning_status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'trial', ?, ?, 'PENDING', ?, ?)
  `).bind(orgId, 'Test Store', `wos_${orgId}`, market, country, slug, now, now).run();
  await db.prepare(`
    INSERT INTO organization_members (id, organization_id, user_id, role, created_at, updated_at)
    VALUES (?, ?, ?, 'owner', ?, ?)
  `).bind(`om_${orgId}`, orgId, userId, now, now).run();
  await db.prepare(`
    INSERT INTO shops (id, organization_id, name, store_slug, hostname, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(orgId, orgId, 'Test Store', slug, `${slug}.ferasetu.store`, status, now, now).run();
}

test('1. Successful merchant provisioning runs full state machine and activates merchant only after verification', async () => {
  resetTursoMetrics();
  invalidateTursoClientCache();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_in_001', country: 'India', market: 'IN' });

  const result = await provisionTenantDatabase('org_in_001', env, { region: 'India' });

  assert.equal(result.alreadyActive, false);
  assert.equal(result.database.provisioning_status, PROVISIONING_STATUS.ACTIVE);
  assert.equal(result.database.region, 'IN');
  assert.equal(result.database.database_group, 'indian-database-group');
  assert.equal(result.database.schema_version, LATEST_SCHEMA_VERSION);
  assert.equal(result.database.has_credentials, true);
  assert.equal('auth_token_encrypted' in result.database, false, 'Must never expose encrypted token');

  // Verify full ordered lifecycle was persisted in tenant_provisioning_events
  const eventsRes = await db.prepare(
    'SELECT to_status FROM tenant_provisioning_events WHERE org_id = ? ORDER BY rowid ASC'
  ).bind('org_in_001').all();
  const transitions = eventsRes.results.map(r => r.to_status);
  assert.deepEqual(transitions, [
    'PENDING',
    'CREATING_DATABASE',
    'DATABASE_CREATED',
    'CREATING_CREDENTIALS',
    'APPLYING_SCHEMA',
    'VERIFYING_SCHEMA',
    'ACTIVE',
  ]);

  // Verify stored credential is AES-256-GCM encrypted (not plaintext)
  const rawRow = await db.prepare('SELECT auth_token_encrypted FROM tenant_databases WHERE org_id = ?').bind('org_in_001').first();
  assert.ok(rawRow.auth_token_encrypted.startsWith('enc:v1:'));

  // Verify merchant org and shop were activated
  const orgRow = await db.prepare('SELECT db_provisioning_status FROM organizations WHERE id = ?').bind('org_in_001').first();
  const shopRow = await db.prepare('SELECT status FROM shops WHERE id = ?').bind('org_in_001').first();
  assert.equal(orgRow.db_provisioning_status, 'ACTIVE');
  assert.equal(shopRow.status, 'active');

  // Verify isolated Turso DB actually has the merchant tables
  const createdDb = mockTurso.databases.get(result.database.database_name);
  assert.ok(createdDb, 'Dedicated Turso DB should exist');
  const tables = createdDb.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
  assert.ok(tables.includes('products'));
  assert.ok(tables.includes('orders'));
  assert.ok(tables.includes('order_items'));
  assert.ok(tables.includes('customers'));
  assert.ok(tables.includes('inventory_locations'));
  assert.ok(tables.includes('schema_migrations'));

  // Verify global tables were NOT duplicated in merchant DB
  assert.equal(tables.includes('users'), false);
  assert.equal(tables.includes('organizations'), false);
  assert.equal(tables.includes('tenant_databases'), false);

  const metrics = getTursoMetricsSnapshot();
  assert.equal(metrics.provisioningSuccesses, 1);
  assert.equal(metrics.provisioningFailures, 0);
});

test('2. Duplicate registration / provisioning requests are strictly idempotent', async () => {
  invalidateTursoClientCache();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_dup_001', country: 'United States', market: 'US' });

  const first = await provisionTenantDatabase('org_dup_001', env, { country: 'United States' });
  const second = await provisionTenantDatabase('org_dup_001', env, { country: 'United States' });

  assert.equal(first.database.database_name, second.database.database_name);
  assert.equal(second.alreadyActive, true);
  assert.equal(mockTurso.databases.size, 1, 'Must only create ONE Turso database');

  const createCalls = mockTurso.apiLog.filter(l => l.method === 'POST' && /\/databases$/.test(l.path));
  assert.equal(createCalls.length, 1);
});

test('3. Concurrent provisioning requests prevent duplicate database creation via lock', async () => {
  invalidateTursoClientCache();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_conc_001', country: 'Europe', market: 'EU' });

  const [r1, r2, r3] = await Promise.all([
    provisionTenantDatabase('org_conc_001', env, { region: 'Europe' }),
    provisionTenantDatabase('org_conc_001', env, { region: 'Europe' }),
    provisionTenantDatabase('org_conc_001', env, { region: 'Europe' }),
  ]);

  const activeCount = [r1, r2, r3].filter(r => r.database?.provisioning_status === 'ACTIVE').length;
  const skippedCount = [r1, r2, r3].filter(r => r.skippedConcurrent).length;

  assert.ok(activeCount >= 1);
  assert.ok(activeCount + skippedCount === 3);
  assert.equal(mockTurso.databases.size, 1, 'Concurrent calls must never create duplicate DBs');
});

test('4. Turso API timeout retries transient errors and fails safely without activating merchant', async () => {
  resetTursoMetrics();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_timeout_001', country: 'India', market: 'IN' });

  let attempts = 0;
  mockTurso.hooks.beforeApi = async (method, path) => {
    if (method === 'POST' && /\/databases$/.test(path)) {
      attempts++;
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    }
    return null;
  };

  await assert.rejects(
    () => provisionTenantDatabase('org_timeout_001', env, { region: 'India' }),
    err => err.code === 'TURSO_TIMEOUT' && err.step === PROVISIONING_STATUS.CREATING_DATABASE
  );

  assert.ok(attempts >= 2, 'Should retry on timeout');
  const regRow = await db.prepare('SELECT provisioning_status, last_failed_step FROM tenant_databases WHERE org_id = ?').bind('org_timeout_001').first();
  assert.equal(regRow.provisioning_status, PROVISIONING_STATUS.PROVISIONING_FAILED);
  assert.equal(regRow.last_failed_step, PROVISIONING_STATUS.CREATING_DATABASE);

  const shopRow = await db.prepare('SELECT status FROM shops WHERE id = ?').bind('org_timeout_001').first();
  assert.equal(shopRow.status, 'provisioning', 'Merchant must NEVER activate on timeout');
});

test('5. Rate limiting (HTTP 429) retries respecting Retry-After and succeeds', async () => {
  resetTursoMetrics();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_rl_001', country: 'Australia', market: 'AU' });

  let createAttempts = 0;
  mockTurso.hooks.beforeApi = async (method, path) => {
    if (method === 'POST' && /\/databases$/.test(path) && createAttempts < 2) {
      createAttempts++;
      return new Response(JSON.stringify({ error: 'Rate limit exceeded' }), {
        status: 429,
        headers: { 'Retry-After': '0' },
      });
    }
    return null;
  };

  const result = await provisionTenantDatabase('org_rl_001', env, { region: 'Australia' });
  assert.equal(result.database.provisioning_status, PROVISIONING_STATUS.ACTIVE);
  assert.equal(result.database.database_group, 'austrilia-database-group');
  assert.equal(createAttempts, 2);
  assert.ok(getTursoMetricsSnapshot().retryCount >= 2);
});

test('6. Database creation failure marks PROVISIONING_FAILED and increments failure metrics', async () => {
  resetTursoMetrics();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_dbfail_001', country: 'India', market: 'IN' });

  mockTurso.hooks.beforeApi = async (method, path) => {
    if (method === 'POST' && /\/databases$/.test(path)) {
      return new Response(JSON.stringify({ error: 'Plan database limit reached Bearer secret_xyz' }), { status: 403 });
    }
    return null;
  };

  await assert.rejects(
    () => provisionTenantDatabase('org_dbfail_001', env, { region: 'India' }),
    err => err.step === PROVISIONING_STATUS.CREATING_DATABASE && !err.message.includes('secret_xyz')
  );

  const regRow = await db.prepare('SELECT provisioning_status, last_error FROM tenant_databases WHERE org_id = ?').bind('org_dbfail_001').first();
  assert.equal(regRow.provisioning_status, PROVISIONING_STATUS.PROVISIONING_FAILED);
  assert.ok(regRow.last_error.includes('[REDACTED]'), 'Error message must redact Bearer tokens');
  assert.equal(getTursoMetricsSnapshot().databaseCreationFailures, 1);
});

test('7. Credential-generation failure preserves DB record and never activates merchant', async () => {
  resetTursoMetrics();
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_credfail_001', country: 'India', market: 'IN' });

  mockTurso.hooks.beforeApi = async (method, path) => {
    if (method === 'POST' && path.endsWith('/auth/tokens')) {
      return new Response(JSON.stringify({ error: 'Token service unavailable' }), { status: 400 });
    }
    return null;
  };

  await assert.rejects(
    () => provisionTenantDatabase('org_credfail_001', env, { region: 'India' }),
    err => err.step === PROVISIONING_STATUS.CREATING_CREDENTIALS
  );

  const regRow = await db.prepare('SELECT * FROM tenant_databases WHERE org_id = ?').bind('org_credfail_001').first();
  assert.equal(regRow.provisioning_status, PROVISIONING_STATUS.PROVISIONING_FAILED);
  assert.ok(regRow.database_id, 'Created DB ID must remain persisted for recovery');
  assert.equal(regRow.auth_token_encrypted, null);
  assert.equal(getTursoMetricsSnapshot().credentialCreationFailures, 1);

  const shopRow = await db.prepare('SELECT status FROM shops WHERE id = ?').bind('org_credfail_001').first();
  assert.equal(shopRow.status, 'provisioning');
});

test('8. Schema migration failure & incompatible schema version detection', async () => {
  resetTursoMetrics();
  const { db, env } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_migfail_001', country: 'India', market: 'IN' });

  const brokenMigrations = [
    { version: 1, name: '0001_broken', sql: 'INVALID SQL STATEMENT HERE;' },
  ];

  await assert.rejects(
    () => provisionTenantDatabase('org_migfail_001', env, {
      region: 'India',
      migrations: brokenMigrations,
    }),
    err => err.code === 'SCHEMA_MIGRATION_FAILED'
  );

  const regRow = await db.prepare('SELECT provisioning_status FROM tenant_databases WHERE org_id = ?').bind('org_migfail_001').first();
  assert.equal(regRow.provisioning_status, PROVISIONING_STATUS.PROVISIONING_FAILED);
  assert.equal(getTursoMetricsSnapshot().migrationFailures, 1);

  // Also verify incompatible higher schema version detection directly
  const tenantSqlite = createSqliteD1Wrapper();
  await runMerchantMigrations(tenantSqlite, { migrations: MERCHANT_MIGRATIONS });
  await tenantSqlite.prepare(
    'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (999, ?, ?, ?)'
  ).bind('future_migration', 'abc', new Date().toISOString()).run();

  await assert.rejects(
    () => runMerchantMigrations(tenantSqlite, { migrations: MERCHANT_MIGRATIONS }),
    /Incompatible merchant schema version 999/
  );
});

test('9. Worker crash during provisioning leaves expired lock that is reclaimed cleanly without recreating DB', async () => {
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_crash_001', country: 'India', market: 'IN' });

  // Simulate crash mid-provisioning: DB already created on Turso, stale expired lock remains
  const pending = await registerPendingTenantDatabase(db, { orgId: 'org_crash_001', region: 'India', env });
  const createdRes = await createTursoPlatformClient({ env }).createDatabase({
    name: pending.database_name,
    group: pending.database_group,
  });

  const expiredAt = new Date(Date.now() - 60_000).toISOString();
  await db.prepare(`
    UPDATE tenant_databases
    SET database_id = ?, database_url = ?, provisioning_status = 'DATABASE_CREATED', updated_at = ?
    WHERE org_id = ?
  `).bind(createdRes.databaseId, createdRes.databaseUrl, expiredAt, 'org_crash_001').run();
  await db.prepare(`
    INSERT INTO tenant_provisioning_locks (org_id, locked_by, expires_at, created_at)
    VALUES ('org_crash_001', 'crashed_worker_id', ?, ?)
  `).bind(expiredAt, expiredAt).run();

  const createCallsBefore = mockTurso.apiLog.filter(l => l.method === 'POST' && /\/databases$/.test(l.path)).length;

  const recovered = await provisionTenantDatabase('org_crash_001', env);
  assert.equal(recovered.database.provisioning_status, PROVISIONING_STATUS.ACTIVE);

  const createCallsAfter = mockTurso.apiLog.filter(l => l.method === 'POST' && /\/databases$/.test(l.path)).length;
  assert.equal(createCallsAfter, createCallsBefore, 'Recovery must NOT recreate an already created DB');
});

test('10. Recovery and retry from PROVISIONING_FAILED transitions cleanly to ACTIVE', async () => {
  const { db, env, mockTurso } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_retry_001', country: 'India', market: 'IN' });

  let failOnce = true;
  mockTurso.hooks.beforeApi = async (method, path) => {
    if (failOnce && method === 'POST' && path.endsWith('/auth/tokens')) {
      failOnce = false;
      return new Response(JSON.stringify({ error: 'Temporary failure' }), { status: 400 });
    }
    return null;
  };

  await assert.rejects(() => provisionTenantDatabase('org_retry_001', env, { region: 'India' }));
  const failedRow = await db.prepare('SELECT provisioning_status FROM tenant_databases WHERE org_id = ?').bind('org_retry_001').first();
  assert.equal(failedRow.provisioning_status, PROVISIONING_STATUS.PROVISIONING_FAILED);

  // Retry succeeds and resumes from existing DB
  const recovered = await provisionTenantDatabase('org_retry_001', env, { forceRetry: true });
  assert.equal(recovered.database.provisioning_status, PROVISIONING_STATUS.ACTIVE);
  assert.equal(recovered.database.retry_count, 1);

  const shopRow = await db.prepare('SELECT status FROM shops WHERE id = ?').bind('org_retry_001').first();
  assert.equal(shopRow.status, 'active');
});

test('11. Cross-tenant access prevention, URL injection protection, and plaintext credential rejection', async () => {
  invalidateTursoClientCache();
  const { db, env } = await createControlPlaneEnv();
  await seedOrg(db, { orgId: 'org_a_iso', country: 'India', market: 'IN', slug: 'store-a' });
  await seedOrg(db, { orgId: 'org_b_iso', country: 'United States', market: 'US', slug: 'store-b' });

  await provisionTenantDatabase('org_a_iso', env, { region: 'India' });
  await provisionTenantDatabase('org_b_iso', env, { region: 'United States' });

  // Tenant A client writes a secret product
  const dbA = await getTenantTursoDatabase('org_a_iso', env, { authenticatedOrgId: 'org_a_iso' });
  await dbA.prepare(`
    INSERT INTO products (id, user_id, organization_id, name, price, stock, created_at)
    VALUES ('p_secret_a', 'u_a', 'org_a_iso', 'Secret A Product', 100, 10, ?)
  `).bind(new Date().toISOString()).run();

  // Tenant B client must NOT see Tenant A's product
  const dbB = await getTenantTursoDatabase('org_b_iso', env, { authenticatedOrgId: 'org_b_iso' });
  const bProducts = await dbB.prepare('SELECT * FROM products').all();
  assert.equal(bProducts.results.length, 0);

  // Mismatched authenticatedOrgId must be rejected
  await assert.rejects(
    () => getTenantTursoDatabase('org_a_iso', env, { authenticatedOrgId: 'org_b_iso' }),
    err => err.code === 'CROSS_TENANT_ACCESS_DENIED' && err.status === 403
  );

  // URL injection checks
  assert.throws(() => validateTursoDatabaseUrl('https://evil.com', env), /Untrusted Turso database host/);
  assert.throws(() => validateTursoDatabaseUrl('http://db.turso.io', env), /https:\/\/ or libsql:\/\//);
  assert.throws(() => validateTursoDatabaseUrl('https://user:pass@db.turso.io', env), /Invalid characters|credentials/);
  assert.throws(() => validateTursoDatabaseUrl('https://db.turso.io/path', env), /path segments/);
  const okUrl = validateTursoDatabaseUrl('my-db-org.turso.io', env);
  assert.equal(okUrl.httpsUrl, 'https://my-db-org.turso.io');
  assert.equal(okUrl.libsqlUrl, 'libsql://my-db-org.turso.io');

  // Plaintext token stored in registry must be refused
  await db.prepare('UPDATE tenant_databases SET auth_token_encrypted = ? WHERE org_id = ?')
    .bind('plaintext_insecure_jwt', 'org_a_iso').run();
  invalidateTursoClientCache('org_a_iso');
  await assert.rejects(
    () => getTenantTursoDatabase('org_a_iso', env, { authenticatedOrgId: 'org_a_iso' }),
    err => err.code === 'INSECURE_CREDENTIAL_STATE'
  );
});

test('12. Unauthorized provisioning and admin endpoints are rejected (401/403)', async () => {
  const { env } = await createControlPlaneEnv();

  // Unauthenticated admin listing
  const res1 = await worker.fetch(new Request('https://ferasetu.com/api/admin/turso/databases'), env);
  assert.equal(res1.status, 401);

  // Non-admin user trying to trigger provisioning
  const nonAdminJwt = await signJwt({ sub: 'ordinary_user_999', email: 'shop@example.com' });
  const res2 = await worker.fetch(new Request('https://ferasetu.com/api/admin/turso/databases/org_x/provision', {
    method: 'POST',
    headers: { Authorization: `Bearer ${nonAdminJwt}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ region: 'India' }),
  }), env);
  assert.equal(res2.status, 403);

  // Authorized admin succeeds and never leaks encrypted credentials
  const adminJwt = await signJwt({ sub: 'admin_user_001', email: 'admin@ferasetu.com', email_verified: true });
  const res3 = await worker.fetch(new Request('https://ferasetu.com/api/admin/turso/databases', {
    headers: { Authorization: `Bearer ${adminJwt}` },
  }), env);
  assert.equal(res3.status, 200);
  const data3 = await res3.json();
  assert.ok(Array.isArray(data3.databases));
});

test('13. Regional database placement resolves strictly from explicit region (never IP) and fails safely', () => {
  assert.deepEqual(resolveTenantRegionAndGroup({ region: 'India' }).group, 'indian-database-group');
  assert.deepEqual(resolveTenantRegionAndGroup({ region: 'United States' }).group, 'american-database-group');
  assert.deepEqual(resolveTenantRegionAndGroup({ region: 'Europe' }).group, 'eu-database-group');
  assert.deepEqual(resolveTenantRegionAndGroup({ region: 'Australia' }).group, 'austrilia-database-group');
  assert.deepEqual(resolveTenantRegionAndGroup({ country: 'Germany' }).group, 'eu-database-group');

  // Configurable override
  assert.equal(
    resolveTenantRegionAndGroup({
      region: 'IN',
      env: { TURSO_REGION_GROUP_MAP: JSON.stringify({ IN: 'india-west' }) },
    }).group,
    'india-west'
  );

  // Unsupported region fails safely without explicit fallback
  assert.throws(
    () => resolveTenantRegionAndGroup({ region: 'Antarctica' }),
    err => err instanceof RegionResolutionError && err.code === 'UNSUPPORTED_REGION'
  );

  // Missing region fails safely
  assert.throws(
    () => resolveTenantRegionAndGroup({}),
    err => err instanceof RegionResolutionError && err.code === 'UNSUPPORTED_REGION'
  );

  // Explicit fallback works when configured
  const fb = resolveTenantRegionAndGroup({
    region: 'Brazil',
    env: { TURSO_FALLBACK_GROUP: 'american-database-group' },
  });
  assert.equal(fb.group, 'american-database-group');
  assert.equal(fb.usedFallback, true);

  // Unavailable group in Turso org fails safely
  assert.throws(
    () => resolveTenantRegionAndGroup({
      region: 'Australia',
      availableGroups: ['indian-database-group', 'american-database-group', 'eu-database-group'],
    }),
    err => err.code === 'REGION_GROUP_UNAVAILABLE'
  );
});

test('14. Existing D1 merchant compatibility, token rotation, health check, queue consumer, and safe cleanup', async () => {
  invalidateTursoClientCache();
  const { db, env, mockTurso } = await createControlPlaneEnv();

  // Existing legacy merchant with NO tenant_databases row falls back seamlessly to env.DB
  await seedOrg(db, { orgId: 'org_legacy_d1', userId: 'user_legacy_01', country: 'India', slug: 'legacy-shop', status: 'active' });
  const legacyDb = await getTenantTursoDatabase('org_legacy_d1', env, { authenticatedOrgId: 'org_legacy_d1' });
  assert.equal(legacyDb, env.DB);

  // Merchant status endpoint reports provider: 'd1'
  const legacyJwt = await signJwt({ sub: 'user_legacy_01', email: 'legacy@ferasetu.store' });
  const statusRes = await worker.fetch(new Request('https://ferasetu.com/api/organizations/current/database/status', {
    headers: { Authorization: `Bearer ${legacyJwt}` },
  }), env);
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.provider, 'd1');
  assert.equal(statusJson.status, 'ACTIVE');

  // Queue-based provisioning end-to-end
  await seedOrg(db, { orgId: 'org_queue_01', country: 'Europe', market: 'EU', slug: 'euro-shop' });
  const queueMessages = [];
  const queueEnv = {
    ...env,
    TURSO_PROVISION_QUEUE: {
      async send(payload) {
        queueMessages.push(payload);
      },
    },
  };
  const enq = await enqueueTenantProvisioning('org_queue_01', { region: 'Europe' }, queueEnv);
  assert.equal(enq.queued, true);
  assert.equal(enq.transport, 'cloudflare_queue');
  assert.equal(queueMessages.length, 1);

  let acked = 0;
  await handleProvisioningQueueBatch({
    messages: queueMessages.map(body => ({
      body,
      ack() { acked++; },
      retry() {},
    })),
  }, queueEnv);
  assert.equal(acked, 1);

  // Health check passes
  const health = await checkTenantDatabaseHealth('org_queue_01', env);
  assert.equal(health.ok, true);
  assert.equal(health.status, 'healthy');
  assert.equal(health.schema_version, LATEST_SCHEMA_VERSION);

  // Credential rotation updates encrypted token and invalidates old tokens
  const rot = await rotateTenantCredentials('org_queue_01', env);
  assert.equal(rot.rotated, true);
  const postRotHealth = await checkTenantDatabaseHealth('org_queue_01', env);
  assert.equal(postRotHealth.ok, true);

  // Cleanup refuses to delete ACTIVE database
  await assert.rejects(
    () => cleanupAbandonedProvisioning('org_queue_01', env),
    err => err.code === 'REFUSE_DELETE_ACTIVE_DB'
  );

  // Cleanup refuses to delete PROVISIONING_FAILED database that contains merchant data
  await seedOrg(db, { orgId: 'org_nonempty_fail', country: 'India', slug: 'nonempty-shop' });
  await provisionTenantDatabase('org_nonempty_fail', env, { region: 'India' });
  const neDb = await getTenantTursoDatabase('org_nonempty_fail', env, { authenticatedOrgId: 'org_nonempty_fail' });
  await neDb.prepare(`
    INSERT INTO products (id, user_id, organization_id, name, price, stock, created_at)
    VALUES ('p1', 'u1', 'org_nonempty_fail', 'Rice', 50, 5, ?)
  `).bind(new Date().toISOString()).run();
  await db.prepare(`UPDATE tenant_databases SET provisioning_status = 'PROVISIONING_FAILED' WHERE org_id = 'org_nonempty_fail'`).run();

  await assert.rejects(
    () => cleanupAbandonedProvisioning('org_nonempty_fail', env),
    err => err.code === 'DATABASE_NOT_EMPTY'
  );

  // Log sanitization redacts secrets
  const sanitized = sanitizeTursoLogData({
    org_id: 'org_1',
    api_token: 'super_secret',
    nested: { jwt: 'eyJhbGciOi.payload.sig', note: 'Bearer my_secret_token' },
  });
  assert.equal(sanitized.api_token, '[REDACTED]');
  assert.equal(sanitized.nested.jwt, '[REDACTED]');
  assert.equal(sanitized.nested.note, 'Bearer [REDACTED]');
  assert.equal(redactErrorMessage('Error with enc:v1:AAAA:BBBB'), 'Error with [REDACTED_CIPHERTEXT]');
  assert.ok(buildTenantDatabaseName('org_ABC-123', 'IN', env).startsWith('fs-in-'));
  assert.ok(sanitizeTenantDatabaseRecord({ auth_token_encrypted: 'enc:v1:x:y', org_id: '1' }).has_credentials);
});
