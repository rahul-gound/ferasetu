-- Migration 0027: Turso Automatic Per-Tenant Database Registry & Provisioning Lifecycle
-- Central control-plane tables ONLY. Existing D1 tables and merchant data are preserved untouched.
-- Organization-wide management credentials (TURSO_API_TOKEN) are NEVER stored in the database.

-- 1. Central tenant database registry
CREATE TABLE IF NOT EXISTS tenant_databases (
  id TEXT PRIMARY KEY,
  org_id TEXT UNIQUE NOT NULL,
  database_id TEXT UNIQUE,
  database_name TEXT UNIQUE NOT NULL,
  database_url TEXT,
  database_group TEXT NOT NULL,
  region TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 0,
  provisioning_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(
    provisioning_status IN (
      'PENDING',
      'CREATING_DATABASE',
      'DATABASE_CREATED',
      'CREATING_CREDENTIALS',
      'APPLYING_SCHEMA',
      'VERIFYING_SCHEMA',
      'ACTIVE',
      'PROVISIONING_FAILED'
    )
  ),
  idempotency_key TEXT UNIQUE NOT NULL,
  -- AES-256-GCM encrypted per-database JWT ("enc:v1:<iv>:<ciphertext>").
  -- NEVER return this column in API responses or logs.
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
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_db_org ON tenant_databases(org_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_db_name ON tenant_databases(database_name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_tenant_db_idempotency ON tenant_databases(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_tenant_db_status ON tenant_databases(provisioning_status);
CREATE INDEX IF NOT EXISTS idx_tenant_db_region_group ON tenant_databases(region, database_group);

-- 2. Structured provisioning state-transition audit log (strictly redacted)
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
);

CREATE INDEX IF NOT EXISTS idx_tpe_org_created ON tenant_provisioning_events(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tpe_status ON tenant_provisioning_events(to_status);

-- 3. Distributed per-organization provisioning lock (prevents concurrent duplicate creation)
CREATE TABLE IF NOT EXISTS tenant_provisioning_locks (
  org_id TEXT PRIMARY KEY,
  locked_by TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
