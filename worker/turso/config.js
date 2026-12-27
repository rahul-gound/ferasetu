/**
 * FeraSetu Turso Per-Tenant Database Provisioning Configuration
 *
 * Centralizes provisioning states, regional group mappings, retry policy,
 * and strict hostname allowlists for Turso Platform API & Hrana HTTP clients.
 */

export const PROVISIONING_STATUS = Object.freeze({
  PENDING: 'PENDING',
  CREATING_DATABASE: 'CREATING_DATABASE',
  DATABASE_CREATED: 'DATABASE_CREATED',
  CREATING_CREDENTIALS: 'CREATING_CREDENTIALS',
  APPLYING_SCHEMA: 'APPLYING_SCHEMA',
  VERIFYING_SCHEMA: 'VERIFYING_SCHEMA',
  ACTIVE: 'ACTIVE',
  PROVISIONING_FAILED: 'PROVISIONING_FAILED',
});

/**
 * Valid forward and recovery transitions in the provisioning state machine.
 */
export const ALLOWED_TRANSITIONS = Object.freeze({
  [PROVISIONING_STATUS.PENDING]: new Set([
    PROVISIONING_STATUS.CREATING_DATABASE,
    PROVISIONING_STATUS.PROVISIONING_FAILED,
  ]),
  [PROVISIONING_STATUS.CREATING_DATABASE]: new Set([
    PROVISIONING_STATUS.DATABASE_CREATED,
    PROVISIONING_STATUS.PROVISIONING_FAILED,
  ]),
  [PROVISIONING_STATUS.DATABASE_CREATED]: new Set([
    PROVISIONING_STATUS.CREATING_CREDENTIALS,
    PROVISIONING_STATUS.PROVISIONING_FAILED,
  ]),
  [PROVISIONING_STATUS.CREATING_CREDENTIALS]: new Set([
    PROVISIONING_STATUS.APPLYING_SCHEMA,
    PROVISIONING_STATUS.PROVISIONING_FAILED,
  ]),
  [PROVISIONING_STATUS.APPLYING_SCHEMA]: new Set([
    PROVISIONING_STATUS.VERIFYING_SCHEMA,
    PROVISIONING_STATUS.PROVISIONING_FAILED,
  ]),
  [PROVISIONING_STATUS.VERIFYING_SCHEMA]: new Set([
    PROVISIONING_STATUS.ACTIVE,
    PROVISIONING_STATUS.PROVISIONING_FAILED,
  ]),
  [PROVISIONING_STATUS.PROVISIONING_FAILED]: new Set([
    PROVISIONING_STATUS.PENDING,
    PROVISIONING_STATUS.CREATING_DATABASE,
    PROVISIONING_STATUS.DATABASE_CREATED,
    PROVISIONING_STATUS.CREATING_CREDENTIALS,
    PROVISIONING_STATUS.APPLYING_SCHEMA,
    PROVISIONING_STATUS.VERIFYING_SCHEMA,
  ]),
  [PROVISIONING_STATUS.ACTIVE]: new Set([
    PROVISIONING_STATUS.ACTIVE,
  ]),
});

/**
 * Canonical region -> Turso database group mapping.
 * Groups must be pre-created in the Turso organization; provisioning never
 * creates arbitrary groups per merchant.
 */
export const DEFAULT_REGION_GROUP_MAP = Object.freeze({
  IN: 'indian-database-group',
  US: 'american-database-group',
  EU: 'eu-database-group',
  AU: 'austrilia-database-group',
});

/**
 * Default retry/timeout configuration for Turso Platform API & SQL requests.
 */
export const TURSO_DEFAULTS = Object.freeze({
  apiBaseUrl: 'https://api.turso.tech',
  requestTimeoutMs: 10_000,
  sqlTimeoutMs: 15_000,
  maxRetries: 3,
  baseRetryDelayMs: 250,
  maxRetryDelayMs: 5_000,
  lockTtlSeconds: 120,
  defaultTokenExpiration: 'never', // Or override via env.TURSO_TOKEN_EXPIRATION (e.g. "90d", "1y")
  defaultTokenAuthorization: 'full-access',
  allowedHostSuffixes: ['.turso.io'],
  clientCacheTtlMs: 5 * 60 * 1000,
  clientCacheMaxSize: 200,
  maxSchemaVersionSupported: 1,
});

/**
 * Resolves the configured Turso API base URL (defaults to https://api.turso.tech).
 */
export function getTursoApiBaseUrl(env) {
  const raw = typeof env?.TURSO_API_BASE_URL === 'string' ? env.TURSO_API_BASE_URL.trim() : '';
  if (!raw) return TURSO_DEFAULTS.apiBaseUrl;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('Invalid TURSO_API_BASE_URL configuration');
  }
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    throw new Error('TURSO_API_BASE_URL must use HTTPS');
  }
  return raw.replace(/\/+$/, '');
}

/**
 * Resolves allowed database hostname suffixes to prevent URL injection / SSRF.
 */
export function getAllowedTursoHostSuffixes(env) {
  const raw = typeof env?.TURSO_ALLOWED_HOST_SUFFIXES === 'string' ? env.TURSO_ALLOWED_HOST_SUFFIXES.trim() : '';
  if (!raw) return TURSO_DEFAULTS.allowedHostSuffixes;
  const parsed = raw
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(s => s.startsWith('.') && s.length > 2);
  return parsed.length > 0 ? parsed : TURSO_DEFAULTS.allowedHostSuffixes;
}

/**
 * Validates and normalizes a Turso database URL or hostname to prevent URL injection.
 * Returns { hostname, httpsUrl, libsqlUrl }.
 */
export function validateTursoDatabaseUrl(rawUrlOrHost, env) {
  if (!rawUrlOrHost || typeof rawUrlOrHost !== 'string') {
    throw new Error('Turso database URL/hostname is required');
  }

  const trimmed = rawUrlOrHost.trim();
  if (/[\s@\\?#]/.test(trimmed)) {
    throw new Error('Invalid characters in Turso database URL');
  }

  let candidate = trimmed;
  if (!candidate.includes('://')) {
    candidate = `https://${candidate}`;
  } else if (candidate.startsWith('libsql://')) {
    candidate = `https://${candidate.slice('libsql://'.length)}`;
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Malformed Turso database URL');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Turso database URL must use https:// or libsql:// protocol');
  }
  if (parsed.username || parsed.password || parsed.port) {
    throw new Error('Turso database URL must not include credentials or custom ports');
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    throw new Error('Turso database URL must not include path segments');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(hostname)) {
    throw new Error('Invalid Turso database hostname format');
  }

  const allowedSuffixes = getAllowedTursoHostSuffixes(env);
  const isAllowed = allowedSuffixes.some(suffix => hostname.endsWith(suffix));
  if (!isAllowed) {
    throw new Error(`Untrusted Turso database host '${hostname}'. Must match allowed suffix (${allowedSuffixes.join(', ')}).`);
  }

  return {
    hostname,
    httpsUrl: `https://${hostname}`,
    libsqlUrl: `libsql://${hostname}`,
  };
}

/**
 * Generates a deterministic, valid Turso database name for a merchant organization.
 * Turso requires lowercase letters, digits, and hyphens, max 64 characters.
 */
export function buildTenantDatabaseName(orgId, region, env) {
  const prefix = (typeof env?.TURSO_DB_PREFIX === 'string' && env.TURSO_DB_PREFIX.trim())
    ? env.TURSO_DB_PREFIX.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
    : 'fs';
  const cleanRegion = String(region || 'in').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'in';
  const cleanOrg = String(orgId || '')
    .toLowerCase()
    .replace(/^org[_-]?/, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 40);

  if (!cleanOrg) {
    throw new Error('Cannot derive Turso database name from empty organization ID');
  }

  const rawName = `${prefix}-${cleanRegion}-${cleanOrg}`
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64)
    .replace(/-$/g, '');

  if (!/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(rawName)) {
    throw new Error(`Generated invalid Turso database name: '${rawName}'`);
  }

  return rawName;
}

/**
 * Checks whether automatic Turso provisioning is configured and enabled.
 */
export function isTursoProvisioningConfigured(env) {
  const hasOrg = typeof env?.TURSO_ORG === 'string'
    && env.TURSO_ORG.trim().length > 0
    && env.TURSO_ORG.trim() !== 'YOUR_TURSO_ORGANIZATION_SLUG';
  const hasToken = typeof env?.TURSO_API_TOKEN === 'string' && env.TURSO_API_TOKEN.trim().length > 0;
  return hasOrg && hasToken;
}

/**
 * Checks whether Turso auto-provisioning should run during org registration.
 * Can be explicitly disabled via TURSO_AUTO_PROVISION="false".
 */
export function shouldAutoProvisionTurso(env) {
  if (env?.TURSO_AUTO_PROVISION === 'false' || env?.TURSO_AUTO_PROVISION === false) {
    return false;
  }
  return isTursoProvisioningConfigured(env);
}
