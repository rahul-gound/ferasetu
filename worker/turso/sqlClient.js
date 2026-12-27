/**
 * FeraSetu Turso Hrana v2 HTTP Pipeline Client (Cloudflare Workers Native)
 *
 * Executes SQL against a dedicated merchant Turso database using the official
 * Hrana over HTTP v2 pipeline endpoint: POST https://{hostname}/v2/pipeline.
 *
 * Why Hrana HTTP v2 Pipeline:
 * - 100% Web-standard `fetch` + `AbortController` (zero Node.js native deps).
 * - Full Cloudflare Workers runtime compatibility.
 * - Supports parameterized queries, atomic batches, and D1-compatible API
 *   (`prepare().bind().first()/all()/run()`, `batch()`, `exec()`).
 * - Strict URL validation prevents URL injection / SSRF.
 * - Uses ONLY the dedicated merchant database JWT (never TURSO_API_TOKEN).
 */

import { TURSO_DEFAULTS, validateTursoDatabaseUrl } from './config.js';
import { redactErrorMessage } from './observability.js';

export class TursoSqlError extends Error {
  constructor(message, { status = 500, code = 'TURSO_SQL_ERROR' } = {}) {
    super(redactErrorMessage(message));
    this.name = 'TursoSqlError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Encodes a JS parameter value into a Hrana v2 typed arg object.
 */
function encodeHranaArg(value) {
  if (value === null || value === undefined) {
    return { type: 'null' };
  }
  if (typeof value === 'boolean') {
    return { type: 'integer', value: value ? '1' : '0' };
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      return { type: 'null' };
    }
    if (Number.isInteger(value)) {
      return { type: 'integer', value: String(value) };
    }
    return { type: 'float', value };
  }
  if (typeof value === 'bigint') {
    return { type: 'integer', value: value.toString() };
  }
  if (value instanceof Uint8Array) {
    let binary = '';
    for (let i = 0; i < value.byteLength; i++) {
      binary += String.fromCharCode(value[i]);
    }
    return { type: 'blob', base64: btoa(binary) };
  }
  return { type: 'text', value: String(value) };
}

/**
 * Decodes a Hrana v2 typed cell object into a JS value.
 */
function decodeHranaCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') {
    const n = Number(cell.value);
    return Number.isSafeInteger(n) ? n : cell.value;
  }
  if (cell.type === 'float') return Number(cell.value);
  if (cell.type === 'text') return cell.value;
  if (cell.type === 'blob') {
    const bin = atob(cell.base64 || '');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }
  return cell.value ?? null;
}

/**
 * Converts a Hrana execute result into D1-compatible `{ results, success, meta }`.
 */
function convertExecuteResult(hranaResult) {
  const cols = Array.isArray(hranaResult?.cols) ? hranaResult.cols : [];
  const rawRows = Array.isArray(hranaResult?.rows) ? hranaResult.rows : [];

  const results = rawRows.map(rawRow => {
    const obj = {};
    for (let i = 0; i < cols.length; i++) {
      const colName = cols[i]?.name ?? `col_${i}`;
      obj[colName] = decodeHranaCell(rawRow[i]);
    }
    return obj;
  });

  return {
    results,
    success: true,
    meta: {
      changes: Number(hranaResult?.affected_row_count ?? 0),
      last_row_id: hranaResult?.last_insert_rowid != null ? Number(hranaResult.last_insert_rowid) : null,
      replication_index: hranaResult?.replication_index ?? null,
    },
  };
}

/**
 * Splits a SQL script into individual statements, respecting single-quoted strings
 * and `--` line comments.
 */
export function splitSqlStatements(sql) {
  if (!sql || typeof sql !== 'string') return [];
  const statements = [];
  let current = '';
  let inSingleQuote = false;
  let inLineComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false;
        current += ch;
      }
      continue;
    }

    if (!inSingleQuote && ch === '-' && next === '-') {
      inLineComment = true;
      i++;
      continue;
    }

    if (ch === "'") {
      if (inSingleQuote && next === "'") {
        current += "''";
        i++;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      current += ch;
      continue;
    }

    if (!inSingleQuote && ch === ';') {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = '';
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

/**
 * Creates a D1-compatible Turso HTTP SQL client for a single merchant database.
 */
export function createTursoSqlClient({
  databaseUrl,
  authToken,
  env = {},
  fetcher = env.TURSO_SQL_FETCHER || fetch,
  timeoutMs = TURSO_DEFAULTS.sqlTimeoutMs,
} = {}) {
  const validated = validateTursoDatabaseUrl(databaseUrl, env);
  if (!authToken || typeof authToken !== 'string' || !authToken.trim()) {
    throw new TursoSqlError('Database auth token is required for Turso SQL client', {
      status: 500,
      code: 'MISSING_DB_TOKEN',
    });
  }

  const cleanToken = authToken.trim();
  const pipelineUrl = `${validated.httpsUrl}/v2/pipeline`;

  async function runPipeline(requests) {
    const controller = new AbortController();
    const timer = timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

    try {
      const res = await fetcher(pipelineUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${cleanToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [...requests, { type: 'close' }],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        let msg = `Turso SQL pipeline failed with HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.message) msg = errJson.message;
          else if (errJson?.error) msg = errJson.error;
        } catch {}
        throw new TursoSqlError(msg, {
          status: res.status === 401 || res.status === 403 ? res.status : 502,
          code: res.status === 401 ? 'TURSO_DB_UNAUTHORIZED' : 'TURSO_SQL_HTTP_ERROR',
        });
      }

      const data = await res.json();
      const results = Array.isArray(data?.results) ? data.results : [];

      const decoded = [];
      for (let i = 0; i < requests.length; i++) {
        const item = results[i];
        if (!item) {
          throw new TursoSqlError(`Turso SQL pipeline missing result at index ${i}`, {
            status: 502,
            code: 'TURSO_SQL_PROTOCOL_ERROR',
          });
        }
        if (item.type === 'error') {
          throw new TursoSqlError(item.error?.message || 'SQL execution error', {
            status: 400,
            code: item.error?.code || 'TURSO_SQL_EXEC_ERROR',
          });
        }
        if (item.response?.type === 'execute') {
          decoded.push(convertExecuteResult(item.response.result));
        } else {
          decoded.push({ results: [], success: true, meta: {} });
        }
      }

      return decoded;
    } catch (err) {
      if (err instanceof TursoSqlError) throw err;
      const isAbort = err?.name === 'AbortError' || String(err?.message || '').toLowerCase().includes('abort');
      throw new TursoSqlError(
        isAbort ? `Turso SQL query timed out after ${timeoutMs}ms` : (err?.message || 'Turso SQL network failure'),
        { status: isAbort ? 504 : 502, code: isAbort ? 'TURSO_SQL_TIMEOUT' : 'TURSO_SQL_NETWORK_ERROR' }
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function executeSingle(sql, params = []) {
    const [res] = await runPipeline([
      {
        type: 'execute',
        stmt: {
          sql,
          args: params.map(encodeHranaArg),
        },
      },
    ]);
    return res;
  }

  return {
    provider: 'turso',
    hostname: validated.hostname,
    databaseUrl: validated.libsqlUrl,

    prepare(sql) {
      return {
        _sql: sql,
        _params: [],
        bind(...params) {
          this._params = params;
          return this;
        },
        async first(col) {
          const res = await executeSingle(this._sql, this._params);
          const row = res.results?.[0] || null;
          if (!row) return null;
          return col ? row[col] : row;
        },
        async all() {
          return await executeSingle(this._sql, this._params);
        },
        async run() {
          const res = await executeSingle(this._sql, this._params);
          return { success: res.success, meta: res.meta };
        },
      };
    },

    async batch(statements) {
      if (!Array.isArray(statements) || statements.length === 0) return [];
      const requests = statements.map(stmt => ({
        type: 'execute',
        stmt: {
          sql: stmt._sql,
          args: (stmt._params || []).map(encodeHranaArg),
        },
      }));
      return await runPipeline(requests);
    },

    async exec(sql) {
      const statements = splitSqlStatements(sql);
      if (statements.length === 0) return { count: 0, duration: 0 };
      const start = Date.now();
      const requests = statements.map(s => ({
        type: 'execute',
        stmt: { sql: s, args: [] },
      }));
      await runPipeline(requests);
      return { count: statements.length, duration: Date.now() - start };
    },

    async ping() {
      const res = await executeSingle('SELECT 1 AS ok', []);
      return res.results?.[0]?.ok === 1 || res.results?.[0]?.ok === '1';
    },
  };
}
