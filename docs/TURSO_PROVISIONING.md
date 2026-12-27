# Turso Automatic Per-Tenant Database Provisioning — Deployment & Operations Runbook

This guide covers setting up, deploying, monitoring, recovering, and rotating credentials for FeraSetu's automatic per-merchant Turso database provisioning architecture.

## 1. Architecture Summary

- **Central Control Plane (Cloudflare D1 — `env.DB`):**
  - Stores global platform data (`users`, `organizations`, `organization_members`, `subscriptions`, `shards`) and the new Turso registry (`tenant_databases`, `tenant_provisioning_events`, `tenant_provisioning_locks`).
  - Existing merchants without a `tenant_databases` row continue operating seamlessly on Cloudflare D1.
  - Organization-wide management credentials (`TURSO_API_TOKEN`) are **never** stored in D1 or exposed to browsers.
- **Dedicated Merchant Databases (Turso libSQL):**
  - One isolated Turso database per newly registered merchant (`fs-{region}-{shortOrgId}`).
  - Holds merchant-scoped operational tables (`shops`, `products`, `product_options`, `product_variants`, `shop_skus`, `shop_barcodes`, `orders`, `order_items`, `customers`, `customer_segments`, `locations`, `inventory_locations`, `inventory_transfers`, `inventory_transfer_items`, `invoices`, `websites`, `website_drafts`, `website_versions`, `discounts`, `discount_codes`, `discount_redemptions`, `gift_cards`, `gift_card_transactions`, `transactions`).
  - Accessed via **Hrana over HTTP v2 Pipeline** (`POST https://{hostname}/v2/pipeline`) using 100% Web-standard `fetch` (Cloudflare Workers native) and a **dedicated database-scoped JWT** decrypted on demand from AES-256-GCM ciphertext (`enc:v1:...`).
- **Regional Placement:**
  - Strictly resolved from the merchant's **explicit operating region / country / market** (never from visitor IP / `cf-ipcountry`).
  - Default mapping:
    - India (`IN` / `India`) → `indian-database-group`
    - United States (`US` / `United States`) → `american-database-group`
    - Europe (`EU` / `Europe` / EU member countries) → `eu-database-group`
    - Australia (`AU` / `Australia`) → `austrilia-database-group`
  - Unmapped or unavailable regions fail safely (`422 UNSUPPORTED_REGION` / `REGION_GROUP_UNAVAILABLE`) unless an explicit `TURSO_FALLBACK_GROUP` is configured.

---

## 2. Turso Organization & Regional Group Setup

1. Install the Turso CLI and authenticate:
   ```bash
   curl -sSfL https://get.tur.so/install.sh | bash
   turso auth login
   ```
2. Create or confirm your organization slug:
   ```bash
   turso org list
   ```
   Use this exact slug for `TURSO_ORG` in `worker/wrangler.toml` (and root `wrangler.toml`).
3. Pre-create (or confirm) the four regional database groups **before** enabling automatic provisioning:
   ```bash
   turso group create indian-database-group --location bom
   turso group create american-database-group --location iad
   turso group create eu-database-group --location fra
   turso group create austrilia-database-group --location syd
   ```
   Verify all groups exist:
   ```bash
   turso group list
   ```
   > **Note:** Provisioning never creates arbitrary groups per merchant. If you want different primary locations or group names, configure `TURSO_REGION_GROUP_MAP` (JSON) or `TURSO_GROUP_IN`, `TURSO_GROUP_US`, `TURSO_GROUP_EU`, `TURSO_GROUP_AU`.

---

## 3. API Token Permissions

Create a dedicated **organization-scoped** Turso Platform API token for the Worker backend:

```bash
turso org token create ferasetu-worker-provisioning
```

Security rules:
- Use an organization-scoped token (least privilege — never a personal full-account token if avoidable).
- Store **only** as a Cloudflare Worker secret (`TURSO_API_TOKEN`).
- Never place it in `wrangler.toml`, `.env`, frontend bundles, logs, or git.
- Rotate the platform token periodically via Turso Dashboard / CLI and update the Cloudflare secret immediately.

---

## 4. Cloudflare Secrets & Environment Configuration

Run from `worker/` (or repository root with `-c worker/wrangler.toml`):

```bash
# Required secrets (never stored in wrangler.toml)
npx wrangler secret put TURSO_API_TOKEN
npx wrangler secret put DATA_ENCRYPTION_KEY   # 32+ random bytes for AES-256-GCM token encryption
```

Optional non-secret `[vars]` in `worker/wrangler.toml`:

```toml
[vars]
TURSO_ORG = "your-actual-turso-org-slug"
# Optional overrides:
# TURSO_AUTO_PROVISION = "true"        # Set "false" to pause auto-provisioning without removing secrets
# TURSO_SYNC_PROVISIONING = "false"    # Keep false in production so signup never blocks on HTTP
# TURSO_REGION_GROUP_MAP = '{"IN":"indian-database-group","US":"american-database-group","EU":"eu-database-group","AU":"austrilia-database-group"}'
# TURSO_FALLBACK_GROUP = ""            # Leave empty to fail safely on unknown regions
# TURSO_TOKEN_EXPIRATION = "90d"       # Omit or "never" for non-expiring per-DB tokens
# TURSO_DB_PREFIX = "fs"
```

### Optional (Recommended for Production): Cloudflare Queues

For durable, retriable background provisioning independent of HTTP request lifetimes:

```bash
npx wrangler queues create ferasetu-turso-provisioning
npx wrangler queues create ferasetu-turso-provisioning-dlq
```

Then add to `worker/wrangler.toml`:

```toml
[[queues.producers]]
binding = "TURSO_PROVISION_QUEUE"
queue = "ferasetu-turso-provisioning"

[[queues.consumers]]
queue = "ferasetu-turso-provisioning"
max_batch_size = 5
max_batch_timeout = 5
max_retries = 5
dead_letter_queue = "ferasetu-turso-provisioning-dlq"
```

The Worker already exports `queue(batch, env, ctx)` wired to `handleProvisioningQueueBatch`. When `TURSO_PROVISION_QUEUE` is not bound, `enqueueTenantProvisioning` falls back to `ctx.waitUntil(...)`.

---

## 5. Initial Control-Plane Database Migration

Apply migration `0027_turso_tenant_databases.sql` to the central Cloudflare D1 database:

```bash
# Local testing
npx wrangler d1 execute fera-shopkeeper --local --file=worker/migrations/0027_turso_tenant_databases.sql

# Production
npx wrangler d1 execute fera-shopkeeper --remote --file=worker/migrations/0027_turso_tenant_databases.sql
```

This creates:
- `tenant_databases`
- `tenant_provisioning_events`
- `tenant_provisioning_locks`

It does **not** alter or delete any existing D1 tables or merchant data.

Merchant Turso databases receive their schema automatically from `worker/turso/migrations.js` (`MERCHANT_MIGRATIONS`) during the `APPLYING_SCHEMA` step of the state machine.

---

## 6. Deployment Steps

1. Confirm `TURSO_ORG` in `worker/wrangler.toml` (and root `wrangler.toml`) is set to your real organization slug.
2. Confirm `TURSO_API_TOKEN` and `DATA_ENCRYPTION_KEY` secrets are set in Cloudflare.
3. Confirm regional groups (`indian-database-group`, `american-database-group`, `eu-database-group`, `austrilia-database-group`) exist in Turso.
4. Apply D1 migration `0027_turso_tenant_databases.sql` to `--remote`.
5. Run automated tests locally:
   ```bash
   node --test tests/turso-provisioning.test.mjs
   node --test tests/horizontal-sharding.test.mjs tests/tenant-isolation.test.mjs tests/workos-multi-tenant-organizations.test.mjs
   ```
6. Deploy the Worker:
   ```bash
   cd worker && npx wrangler deploy
   ```
7. Verify health & admin endpoints:
   ```bash
   curl -H "Authorization: Bearer $ADMIN_JWT" https://api.ferasetu.com/api/admin/turso/metrics
   ```

---

## 7. Rollback Procedures

- **Instant Pause (zero data loss):** Set `TURSO_AUTO_PROVISION = "false"` in `worker/wrangler.toml` and redeploy. Existing active Turso tenants continue working; new signups fall back to D1.
- **Worker Rollback:** Roll back to the previous Worker deployment via Cloudflare Dashboard or `npx wrangler rollback`.
- **Database Safety:** Never delete `tenant_databases` rows or Turso databases containing merchant data during rollback. Turso paid plans also retain deleted databases for up to 5 days.

---

## 8. Provisioning Recovery & Admin Operations

All admin endpoints require a verified platform administrator token (`requirePlatformAdmin`):

| Action | Endpoint |
| :--- | :--- |
| List tenant DB registry | `GET /api/admin/turso/databases?status=PROVISIONING_FAILED&region=IN` |
| Provisioning metrics & status counts | `GET /api/admin/turso/metrics` |
| Retry / recover failed provisioning | `POST /api/admin/turso/databases/{orgId}/provision` |
| Connectivity & schema health check | `GET /api/admin/turso/databases/{orgId}/health` |
| Rotate dedicated DB auth token | `POST /api/admin/turso/databases/{orgId}/rotate-token` |
| Cleanup empty abandoned failed DB | `POST /api/admin/turso/databases/{orgId}/cleanup` |

Merchant-facing read-only status endpoint (requires authenticated org membership, never returns tokens):
- `GET /api/organizations/current/database/status`

Recovery guarantees:
- Retrying a `PROVISIONING_FAILED` organization resumes from its last durable checkpoint (`DATABASE_CREATED` reuses the existing DB without recreating it).
- Expired provisioning locks (`tenant_provisioning_locks.expires_at`) are automatically reclaimed after 120 seconds (Worker crash recovery).
- Cleanup refuses to delete any `ACTIVE` database or any database containing rows in `products`, `orders`, or `customers`.

---

## 9. Credential Rotation

To rotate a merchant's database JWT safely:

```bash
curl -X POST \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -H "Content-Type: application/json" \
  -d '{"expiration":"90d"}' \
  https://api.ferasetu.com/api/admin/turso/databases/{orgId}/rotate-token
```

What happens:
1. Calls Turso `POST /v1/organizations/{org}/databases/{name}/auth/rotate` (invalidates old database signing key / all previous tokens for that DB only — other merchants are unaffected).
2. Mints a new database-scoped JWT via `POST /auth/tokens`.
3. Encrypts with AES-256-GCM (`DATA_ENCRYPTION_KEY`) and updates `tenant_databases.auth_token_encrypted` and `token_rotated_at`.
4. Invalidates the isolate LRU client cache for that `orgId`.

---

## 10. Monitoring & Cost Considerations

- **Structured Logs:** Every lifecycle transition emits JSON logs with `type: "TURSO_PROVISIONING_EVENT"` and redacted error messages/fields. Tail with:
  ```bash
  npx wrangler tail --format=json | grep TURSO_PROVISIONING_EVENT
  ```
- **Metrics Tracked:** `provisioningAttempts`, `provisioningSuccesses`, `provisioningFailures`, `databaseCreationFailures`, `credentialCreationFailures`, `migrationFailures`, `retryCount`, `avgProvisioningDurationMs`, `lastProvisioningDurationMs`, `healthCheckFailures`, plus live D1 `status_counts`.
- **Cost & Scale Considerations:**
  - Turso supports high database-per-tenant counts inside shared regional groups (databases share group compute/infra and scale horizontally without creating a group per merchant).
  - Do not run health checks aggressively in a hot request path; run them on-demand or via scheduled monitoring.
  - Because `getTenantTursoDatabase` caches the Hrana SQL client per isolate, ordinary merchant queries never call the Turso Platform Management API.
