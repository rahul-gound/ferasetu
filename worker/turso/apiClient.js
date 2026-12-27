/**
 * FeraSetu Official Turso Platform REST API v1 Client
 *
 * Uses ONLY Web-standard APIs (fetch, AbortController, URL) for full
 * compatibility with Cloudflare Workers and Node.js 18+.
 *
 * Verified Turso Platform API endpoints (https://api.turso.tech):
 * - GET    /v1/organizations/{org}/groups
 * - POST   /v1/organizations/{org}/databases                { name, group }
 * - GET    /v1/organizations/{org}/databases/{name}
 * - DELETE /v1/organizations/{org}/databases/{name}
 * - POST   /v1/organizations/{org}/databases/{name}/auth/tokens?expiration=...&authorization=...
 * - POST   /v1/organizations/{org}/databases/{name}/auth/rotate
 *
 * SECURITY INVARIANT:
 * - TURSO_API_TOKEN is strictly server-side management auth.
 * - Never log API tokens or minted database JWTs.
 * - Never use TURSO_API_TOKEN for ordinary merchant SQL queries.
 */

import {
  TURSO_DEFAULTS,
  getTursoApiBaseUrl,
  validateTursoDatabaseUrl,
} from './config.js';
import {
  redactErrorMessage,
  recordProvisioningMetric,
  logTursoEvent,
} from './observability.js';

export class TursoApiError extends Error {
  constructor(message, { status = 500, code = 'TURSO_API_ERROR', retryable = false, retryAfterMs = null } = {}) {
    super(redactErrorMessage(message));
    this.name = 'TursoApiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

function validateSafeSlug(value, label) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]?$/i.test(value.trim())) {
    throw new TursoApiError(`Invalid Turso ${label} format`, {
      status: 400,
      code: 'INVALID_IDENTIFIER',
      retryable: false,
    });
  }
  return value.trim();
}

function parseRetryAfterMs(headerVal) {
  if (!headerVal) return null;
  const seconds = Number(headerVal);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(Math.round(seconds * 1000), 30_000);
  }
  const dateMs = Date.parse(headerVal);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), 30_000);
  }
  return null;
}

function defaultSleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function computeBackoffMs(attempt, baseDelayMs, maxDelayMs, retryAfterMs) {
  if (retryAfterMs !== null && retryAfterMs > 0) {
    return Math.min(retryAfterMs, maxDelayMs);
  }
  const exp = Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs);
  const jitter = Math.floor(Math.random() * Math.max(25, Math.round(exp * 0.25)));
  return Math.min(exp + jitter, maxDelayMs);
}

/**
 * Normalizes a Turso database API object into a consistent shape.
 */
function normalizeDatabaseResponse(data, env) {
  const dbObj = data?.database || data;
  if (!dbObj || typeof dbObj !== 'object') {
    throw new TursoApiError('Malformed Turso database response payload', {
      status: 502,
      code: 'MALFORMED_RESPONSE',
      retryable: false,
    });
  }

  const databaseId = String(dbObj.DbId || dbObj.db_id || dbObj.id || '').trim();
  const databaseName = String(dbObj.Name || dbObj.name || '').trim();
  const rawHostname = String(dbObj.Hostname || dbObj.hostname || '').trim();
  const group = String(dbObj.group || '').trim();
  const primaryRegion = String(dbObj.primaryRegion || dbObj.primary_region || '').trim();
  const regions = Array.isArray(dbObj.regions) ? dbObj.regions : [];

  if (!databaseName || !rawHostname) {
    throw new TursoApiError('Turso database response missing Name or Hostname', {
      status: 502,
      code: 'MALFORMED_RESPONSE',
      retryable: false,
    });
  }

  const validatedUrl = validateTursoDatabaseUrl(rawHostname, env);

  return {
    databaseId: databaseId || databaseName,
    databaseName,
    hostname: validatedUrl.hostname,
    databaseUrl: validatedUrl.libsqlUrl,
    httpsUrl: validatedUrl.httpsUrl,
    group,
    primaryRegion,
    regions,
    blockReads: Boolean(dbObj.block_reads),
    blockWrites: Boolean(dbObj.block_writes),
    deleteProtection: Boolean(dbObj.delete_protection),
    createdAt: dbObj.created_at || null,
  };
}

/**
 * Creates a Turso Platform API client bound to a single organization.
 */
export function createTursoPlatformClient({
  env = {},
  org = env.TURSO_ORG,
  apiToken = env.TURSO_API_TOKEN,
  apiBaseUrl = getTursoApiBaseUrl(env),
  fetcher = env.TURSO_API_FETCHER || fetch,
  timeoutMs = TURSO_DEFAULTS.requestTimeoutMs,
  maxRetries = TURSO_DEFAULTS.maxRetries,
  baseRetryDelayMs = TURSO_DEFAULTS.baseRetryDelayMs,
  maxRetryDelayMs = TURSO_DEFAULTS.maxRetryDelayMs,
  sleep = env._tursoSleep || defaultSleep,
} = {}) {
  if (!org || typeof org !== 'string' || !org.trim() || org.trim() === 'YOUR_TURSO_ORGANIZATION_SLUG') {
    throw new TursoApiError('TURSO_ORG is not configured', {
      status: 503,
      code: 'TURSO_NOT_CONFIGURED',
    });
  }
  if (!apiToken || typeof apiToken !== 'string' || !apiToken.trim()) {
    throw new TursoApiError('TURSO_API_TOKEN is not configured', {
      status: 503,
      code: 'TURSO_NOT_CONFIGURED',
    });
  }

  const cleanOrg = validateSafeSlug(org, 'organization slug');
  const cleanToken = apiToken.trim();

  async function requestJson(method, path, { body = undefined, allowStatuses = [] } = {}) {
    const url = `${apiBaseUrl}${path}`;
    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = timeoutMs > 0
        ? setTimeout(() => controller.abort(), timeoutMs)
        : null;

      try {
        const headers = {
          'Authorization': `Bearer ${cleanToken}`,
          'Accept': 'application/json',
        };
        const init = {
          method,
          headers,
          signal: controller.signal,
        };
        if (body !== undefined) {
          headers['Content-Type'] = 'application/json';
          init.body = JSON.stringify(body);
        }

        const res = await fetcher(url, init);
        const status = res.status;

        if (allowStatuses.includes(status)) {
          let payload = null;
          try { payload = await res.json(); } catch {}
          return { ok: false, status, data: payload };
        }

        if (res.ok) {
          if (status === 204) return { ok: true, status, data: null };
          const text = await res.text();
          return { ok: true, status, data: text ? JSON.parse(text) : null };
        }

        // Parse error message safely
        let rawErr = `Turso API ${method} ${path} failed with HTTP ${status}`;
        try {
          const errPayload = await res.json();
          if (typeof errPayload?.error === 'string' && errPayload.error.trim()) {
            rawErr = errPayload.error.trim();
          } else if (typeof errPayload?.message === 'string' && errPayload.message.trim()) {
            rawErr = errPayload.message.trim();
          }
        } catch {}

        const retryAfterMs = parseRetryAfterMs(res.headers?.get?.('retry-after'));
        const isRateLimited = status === 429;
        const isTransient = isRateLimited || status === 500 || status === 502 || status === 503 || status === 504;

        const apiErr = new TursoApiError(rawErr, {
          status,
          code: isRateLimited ? 'TURSO_RATE_LIMITED' : (status === 404 ? 'TURSO_NOT_FOUND' : (status === 409 ? 'TURSO_CONFLICT' : 'TURSO_API_ERROR')),
          retryable: isTransient,
          retryAfterMs,
        });

        if (isTransient && attempt < maxRetries) {
          const delayMs = computeBackoffMs(attempt, baseRetryDelayMs, maxRetryDelayMs, retryAfterMs);
          recordProvisioningMetric('retryCount', 1);
          logTursoEvent('api_retry', {
            method,
            path,
            status,
            attempt: attempt + 1,
            delayMs,
            reason: isRateLimited ? 'rate_limited' : 'transient_server_error',
          }, 'warn');
          await sleep(delayMs);
          lastError = apiErr;
          continue;
        }

        throw apiErr;
      } catch (err) {
        if (err instanceof TursoApiError) {
          throw err;
        }

        const isAbort = err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort');
        const apiErr = new TursoApiError(
          isAbort ? `Turso API request timed out after ${timeoutMs}ms` : (err?.message || 'Network error calling Turso API'),
          {
            status: isAbort ? 504 : 502,
            code: isAbort ? 'TURSO_TIMEOUT' : 'TURSO_NETWORK_ERROR',
            retryable: true,
          }
        );

        if (attempt < maxRetries) {
          const delayMs = computeBackoffMs(attempt, baseRetryDelayMs, maxRetryDelayMs, null);
          recordProvisioningMetric('retryCount', 1);
          logTursoEvent('api_retry', {
            method,
            path,
            attempt: attempt + 1,
            delayMs,
            reason: isAbort ? 'timeout' : 'network_error',
          }, 'warn');
          await sleep(delayMs);
          lastError = apiErr;
          continue;
        }

        throw apiErr;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    throw lastError || new TursoApiError('Turso API request failed after retries');
  }

  return {
    org: cleanOrg,

    /**
     * Lists existing database groups in the Turso organization.
     * GET /v1/organizations/{org}/groups
     */
    async listGroups() {
      const { data } = await requestJson('GET', `/v1/organizations/${encodeURIComponent(cleanOrg)}/groups`);
      return Array.isArray(data?.groups) ? data.groups : [];
    },

    /**
     * Retrieves details for a database by name.
     * GET /v1/organizations/{org}/databases/{name}
     * Returns null if not found (404).
     */
    async getDatabase(databaseName) {
      const cleanName = validateSafeSlug(databaseName, 'database name');
      const res = await requestJson(
        'GET',
        `/v1/organizations/${encodeURIComponent(cleanOrg)}/databases/${encodeURIComponent(cleanName)}`,
        { allowStatuses: [404] }
      );
      if (res.status === 404 || !res.data) return null;
      return normalizeDatabaseResponse(res.data, env);
    },

    /**
     * Creates a new database inside an existing regional group.
     * POST /v1/organizations/{org}/databases
     * Handles 409 / already-exists idempotently by retrieving the existing database
     * and verifying it belongs to the expected group.
     */
    async createDatabase({ name, group }) {
      const cleanName = validateSafeSlug(name, 'database name');
      const cleanGroup = validateSafeSlug(group, 'database group');

      const res = await requestJson(
        'POST',
        `/v1/organizations/${encodeURIComponent(cleanOrg)}/databases`,
        {
          body: { name: cleanName, group: cleanGroup },
          allowStatuses: [409],
        }
      );

      if (res.status === 409) {
        const existing = await this.getDatabase(cleanName);
        if (!existing) {
          throw new TursoApiError(
            `Database '${cleanName}' reported conflict (409) but could not be retrieved`,
            { status: 409, code: 'TURSO_CONFLICT', retryable: true }
          );
        }
        if (existing.group && existing.group.toLowerCase() !== cleanGroup.toLowerCase()) {
          throw new TursoApiError(
            `Existing database '${cleanName}' belongs to group '${existing.group}', expected '${cleanGroup}'`,
            { status: 409, code: 'TURSO_GROUP_MISMATCH', retryable: false }
          );
        }
        return { ...existing, alreadyExisted: true };
      }

      return { ...normalizeDatabaseResponse(res.data, env), alreadyExisted: false };
    },

    /**
     * Mints a dedicated, database-scoped auth JWT.
     * POST /v1/organizations/{org}/databases/{name}/auth/tokens?expiration=...&authorization=...
     */
    async createDatabaseToken(databaseName, {
      expiration = env.TURSO_TOKEN_EXPIRATION || TURSO_DEFAULTS.defaultTokenExpiration,
      authorization = TURSO_DEFAULTS.defaultTokenAuthorization,
    } = {}) {
      const cleanName = validateSafeSlug(databaseName, 'database name');
      const safeAuth = authorization === 'read-only' ? 'read-only' : 'full-access';
      const params = new URLSearchParams();
      params.set('authorization', safeAuth);
      if (expiration && expiration !== 'never') {
        params.set('expiration', String(expiration).trim());
      }

      const { data } = await requestJson(
        'POST',
        `/v1/organizations/${encodeURIComponent(cleanOrg)}/databases/${encodeURIComponent(cleanName)}/auth/tokens?${params.toString()}`
      );

      const jwt = typeof data?.jwt === 'string' ? data.jwt.trim() : '';
      if (!jwt) {
        throw new TursoApiError('Turso token response did not include jwt', {
          status: 502,
          code: 'MALFORMED_TOKEN_RESPONSE',
          retryable: false,
        });
      }

      return {
        jwt,
        authorization: safeAuth,
        expiration: expiration || 'never',
      };
    },

    /**
     * Invalidates/rotates all database-scoped tokens for a single database.
     * POST /v1/organizations/{org}/databases/{name}/auth/rotate
     */
    async rotateDatabaseTokens(databaseName) {
      const cleanName = validateSafeSlug(databaseName, 'database name');
      await requestJson(
        'POST',
        `/v1/organizations/${encodeURIComponent(cleanOrg)}/databases/${encodeURIComponent(cleanName)}/auth/rotate`
      );
      return { rotated: true, databaseName: cleanName };
    },

    /**
     * Deletes a database.
     * DELETE /v1/organizations/{org}/databases/{name}
     * Callers MUST verify the database contains no merchant data before deleting.
     */
    async deleteDatabase(databaseName) {
      const cleanName = validateSafeSlug(databaseName, 'database name');
      const res = await requestJson(
        'DELETE',
        `/v1/organizations/${encodeURIComponent(cleanOrg)}/databases/${encodeURIComponent(cleanName)}`,
        { allowStatuses: [404] }
      );
      return { deleted: true, alreadyGone: res.status === 404, databaseName: cleanName };
    },
  };
}
