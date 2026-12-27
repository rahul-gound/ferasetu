/**
 * Self-Hosted Stalwart Mail Server Provisioning Service
 * Automatically creates per-merchant domains (`{slug}.ferasetu.store`) and mailboxes
 * (`orders@{slug}.ferasetu.store`) on Stalwart via its JMAP Management API (`/jmap/`),
 * generates a strong random SMTP/IMAP password per shop, and saves it AES-256-GCM
 * encrypted in Cloudflare D1 (`email_provider_connections`).
 */

import { encryptSecret, decryptSecret } from './emailCrypto.js';

const DEFAULT_SMTP_PORT = 465;
const DEFAULT_IMAP_PORT = 993;
const DEFAULT_QUOTA_BYTES = 500 * 1024 * 1024; // 500 MB

/**
 * Generates a cryptographically strong random mailbox password using Web Crypto CSPRNG.
 */
export function generateMailboxPassword(length = 24) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function buildStalwartAuthHeader(env) {
  if (env?.STALWART_API_TOKEN && String(env.STALWART_API_TOKEN).trim()) {
    return `Bearer ${String(env.STALWART_API_TOKEN).trim()}`;
  }
  const user = String(env?.STALWART_ADMIN_USER || '').trim();
  const pass = String(env?.STALWART_ADMIN_PASS || '');
  if (!user || !pass) {
    throw new Error('Stalwart credentials missing: set STALWART_API_TOKEN or STALWART_ADMIN_USER + STALWART_ADMIN_PASS');
  }
  const bytes = new TextEncoder().encode(`${user}:${pass}`);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `Basic ${btoa(binary)}`;
}

export function isStalwartConfigured(env) {
  const hasUrl = Boolean(env?.STALWART_API_URL && String(env.STALWART_API_URL).trim());
  const hasToken = Boolean(env?.STALWART_API_TOKEN && String(env.STALWART_API_TOKEN).trim());
  const hasBasic = Boolean(env?.STALWART_ADMIN_USER && env?.STALWART_ADMIN_PASS);
  return hasUrl && (hasToken || hasBasic);
}

async function callStalwartJmap(env, methodCalls) {
  const baseUrl = String(env.STALWART_API_URL).trim().replace(/\/+$/, '');
  const endpoint = `${baseUrl}/jmap/`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: buildStalwartAuthHeader(env),
    },
    body: JSON.stringify({
      using: ['urn:ietf:params:jmap:core', 'urn:stalwart:jmap'],
      methodCalls,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Stalwart JMAP HTTP ${res.status}: ${text.slice(0, 300)}`);
  }

  return await res.json();
}

export function getStalwartClientSettings(env, emailAddress) {
  return {
    emailAddress,
    smtpHost: String(env?.STALWART_SMTP_HOST || 'mail.ferasetu.com').trim(),
    smtpPort: Number(env?.STALWART_SMTP_PORT || DEFAULT_SMTP_PORT),
    smtpSecurity: String(env?.STALWART_SMTP_SECURITY || 'SSL_TLS').trim(),
    imapHost: String(env?.STALWART_IMAP_HOST || 'mail.ferasetu.com').trim(),
    imapPort: Number(env?.STALWART_IMAP_PORT || DEFAULT_IMAP_PORT),
    imapSecurity: 'SSL_TLS',
    username: emailAddress,
  };
}

/**
 * Provisions `{domain}` and `{localPart}@{domain}` on self-hosted Stalwart,
 * encrypts the generated password with AES-256-GCM, and saves it in D1.
 */
export async function provisionStalwartMailbox(env, {
  organizationId,
  domain,
  localPart = 'orders',
  displayName = 'Store Orders',
  quotaBytes = Number(env?.STALWART_DEFAULT_QUOTA_BYTES || DEFAULT_QUOTA_BYTES),
}) {
  if (!isStalwartConfigured(env)) {
    return { skipped: true, reason: 'Stalwart env vars not configured' };
  }
  if (!organizationId || !domain) {
    throw new Error('organizationId and domain are required for Stalwart provisioning');
  }

  const cleanDomain = String(domain).trim().toLowerCase();
  const cleanLocal = String(localPart).trim().toLowerCase();
  const emailAddress = `${cleanLocal}@${cleanDomain}`;
  const password = generateMailboxPassword(24);

  // 1. Check if the domain already exists in Stalwart (idempotent retries)
  let domainId = null;
  try {
    const queryRes = await callStalwartJmap(env, [
      ['x:Domain/query', { filter: { name: cleanDomain } }, 'q1'],
    ]);
    const ids = queryRes?.methodResponses?.find((r) => r[0] === 'x:Domain/query' && r[2] === 'q1')?.[1]?.ids;
    if (Array.isArray(ids) && ids.length > 0) {
      domainId = ids[0];
    }
  } catch (qErr) {
    // Proceed to create domain if query isn't supported or returns empty
    console.warn('[Stalwart] x:Domain/query note:', qErr?.message);
  }

  // 2. Create domain (if missing) + user account in JMAP
  const methodCalls = [];
  if (!domainId) {
    methodCalls.push([
      'x:Domain/set',
      {
        create: {
          dom1: {
            name: cleanDomain,
            dkimManagement: { '@type': 'Automatic' },
          },
        },
      },
      'c1',
    ]);
  }
  methodCalls.push([
    'x:Account/set',
    {
      create: {
        acc1: {
          '@type': 'User',
          name: cleanLocal,
          domainId: domainId || '#dom1',
          description: displayName,
          credentials: {
            0: {
              '@type': 'Password',
              secret: password,
            },
          },
          quotas: {
            maxDiskQuota: quotaBytes,
          },
        },
      },
    },
    'c2',
  ]);

  const jmapResponse = await callStalwartJmap(env, methodCalls);

  const responses = jmapResponse?.methodResponses || [];
  const domResult = responses.find((r) => r[0] === 'x:Domain/set' && r[2] === 'c1')?.[1];
  const accResult = responses.find((r) => r[0] === 'x:Account/set' && r[2] === 'c2')?.[1];

  const domError = domResult?.notCreated?.dom1;
  if (domError && !domainId) {
    throw new Error(`Stalwart domain creation failed for ${cleanDomain}: ${JSON.stringify(domError)}`);
  }
  const accError = accResult?.notCreated?.acc1;
  if (accError) {
    throw new Error(`Stalwart account creation failed for ${emailAddress}: ${JSON.stringify(accError)}`);
  }

  const finalDomainId = domainId || domResult?.created?.dom1?.id || null;
  const settings = getStalwartClientSettings(env, emailAddress);

  if (env?.DB) {
    const encryptedPassword = await encryptSecret(password, env);
    const now = new Date().toISOString();
    const providerId = `epc_${organizationId}`;

    await env.DB.prepare(`
      INSERT INTO email_provider_connections (
        id, organization_id, provider_type, smtp_host, smtp_port, smtp_username,
        encrypted_secret_reference, security_mode, status, created_at, updated_at
      ) VALUES (?, ?, 'FERASETU', ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)
      ON CONFLICT(organization_id) DO UPDATE SET
        smtp_host = excluded.smtp_host,
        smtp_port = excluded.smtp_port,
        smtp_username = excluded.smtp_username,
        encrypted_secret_reference = excluded.encrypted_secret_reference,
        security_mode = excluded.security_mode,
        status = 'ACTIVE',
        updated_at = excluded.updated_at
    `).bind(
      providerId,
      organizationId,
      settings.smtpHost,
      settings.smtpPort,
      emailAddress,
      encryptedPassword,
      settings.smtpSecurity,
      now,
      now
    ).run();
  }

  return {
    skipped: false,
    domainId: finalDomainId,
    accountId: accResult?.created?.acc1?.id || null,
    password,
    ...settings,
  };
}

/**
 * Reads and decrypts the stored Stalwart mailbox credentials for a merchant from D1.
 */
export async function getStoredStalwartCredentials(env, organizationId) {
  if (!env?.DB || !organizationId) return null;
  const row = await env.DB.prepare(
    'SELECT smtp_host, smtp_port, smtp_username, encrypted_secret_reference, security_mode FROM email_provider_connections WHERE organization_id = ?'
  ).bind(organizationId).first();

  if (!row?.encrypted_secret_reference || !row?.smtp_username) return null;
  const password = await decryptSecret(row.encrypted_secret_reference, env);

  return {
    smtpHost: row.smtp_host || String(env?.STALWART_SMTP_HOST || 'mail.ferasetu.com'),
    smtpPort: Number(row.smtp_port || DEFAULT_SMTP_PORT),
    securityMode: row.security_mode || 'SSL_TLS',
    username: row.smtp_username,
    password,
    imapHost: String(env?.STALWART_IMAP_HOST || 'mail.ferasetu.com'),
    imapPort: Number(env?.STALWART_IMAP_PORT || DEFAULT_IMAP_PORT),
  };
}
