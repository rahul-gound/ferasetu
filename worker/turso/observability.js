/**
 * FeraSetu Turso Provisioning Observability & Metrics
 *
 * Structured JSON logging with strict secret redaction plus lightweight
 * per-isolate counters suitable for Cloudflare Workers observability.
 */

const SENSITIVE_KEY_PATTERNS = [
  'token',
  'secret',
  'password',
  'authorization',
  'auth_token',
  'auth_header',
  'jwt',
  'cookie',
  'credential',
  'api_key',
  'apikey',
  'encryption_key',
];

const JWT_LIKE_RE = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g;
const BEARER_RE = /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi;
const ENC_V1_RE = /enc:v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+/g;

/**
 * Redacts JWTs, Bearer tokens, and encrypted credential strings from arbitrary error messages.
 */
export function redactErrorMessage(errOrMsg) {
  const raw = typeof errOrMsg === 'string'
    ? errOrMsg
    : (errOrMsg?.message || String(errOrMsg || 'Unknown error'));

  return raw
    .replace(BEARER_RE, 'Bearer [REDACTED]')
    .replace(JWT_LIKE_RE, '[REDACTED_JWT]')
    .replace(ENC_V1_RE, '[REDACTED_CIPHERTEXT]')
    .slice(0, 500);
}

/**
 * Recursively redacts sensitive keys and token patterns from structured log payloads.
 */
export function sanitizeTursoLogData(value, depth = 0) {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value
      .replace(BEARER_RE, 'Bearer [REDACTED]')
      .replace(JWT_LIKE_RE, '[REDACTED_JWT]')
      .replace(ENC_V1_RE, '[REDACTED_CIPHERTEXT]');
  }
  if (typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map(item => sanitizeTursoLogData(item, depth + 1));
  }

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    const lk = k.toLowerCase();
    if (SENSITIVE_KEY_PATTERNS.some(p => lk.includes(p))) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = sanitizeTursoLogData(v, depth + 1);
    }
  }
  return out;
}

// Per-isolate metrics counters
const metrics = {
  provisioningAttempts: 0,
  provisioningSuccesses: 0,
  provisioningFailures: 0,
  databaseCreationFailures: 0,
  credentialCreationFailures: 0,
  migrationFailures: 0,
  retryCount: 0,
  totalProvisioningDurationMs: 0,
  lastProvisioningDurationMs: 0,
  healthCheckFailures: 0,
};

export function recordProvisioningMetric(name, value = 1) {
  if (name === 'durationMs' && Number.isFinite(value) && value >= 0) {
    metrics.totalProvisioningDurationMs += value;
    metrics.lastProvisioningDurationMs = value;
    return;
  }
  if (Object.prototype.hasOwnProperty.call(metrics, name)) {
    metrics[name] += value;
  }
}

export function getTursoMetricsSnapshot() {
  const avgDurationMs = metrics.provisioningSuccesses > 0
    ? Math.round(metrics.totalProvisioningDurationMs / metrics.provisioningSuccesses)
    : 0;
  return {
    ...metrics,
    avgProvisioningDurationMs: avgDurationMs,
  };
}

export function resetTursoMetrics() {
  for (const k of Object.keys(metrics)) {
    metrics[k] = 0;
  }
}

/**
 * Emits a structured, sanitized JSON log entry.
 */
export function logTursoEvent(event, context = {}, level = 'info') {
  const entry = {
    type: 'TURSO_PROVISIONING_EVENT',
    event,
    timestamp: new Date().toISOString(),
    ...sanitizeTursoLogData(context),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
  return entry;
}
