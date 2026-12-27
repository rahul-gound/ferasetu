/**
 * FeraSetu Merchant Turso Database Schema & Migration Runner
 *
 * Canonical, versioned migration system shared across ALL merchant Turso databases.
 * Never maintains per-merchant custom schemas.
 *
 * Capabilities:
 * - Applies ordered migrations inside each merchant's dedicated database.
 * - Tracks applied versions in `schema_migrations`.
 * - Prevents duplicate execution & supports safe idempotent retries.
 * - Detects incompatible (newer/unknown) schema versions.
 * - Verifies all required merchant tables and indexes exist after migration.
 */

import { TURSO_DEFAULTS } from './config.js';
import { splitSqlStatements } from './sqlClient.js';

export const REQUIRED_MERCHANT_TABLES = Object.freeze([
  'schema_migrations',
  'shops',
  'products',
  'product_options',
  'product_variants',
  'shop_skus',
  'shop_barcodes',
  'orders',
  'order_items',
  'customers',
  'customer_segments',
  'locations',
  'inventory_locations',
  'inventory_transfers',
  'inventory_transfer_items',
  'invoices',
  'websites',
  'website_drafts',
  'website_versions',
  'discounts',
  'discount_codes',
  'discount_redemptions',
  'gift_cards',
  'gift_card_transactions',
  'transactions',
]);

export const REQUIRED_MERCHANT_INDEXES = Object.freeze([
  'idx_products_org',
  'idx_orders_org',
  'idx_order_items_order',
  'idx_customers_org',
  'idx_inv_loc_lookup',
  'idx_invoices_org',
]);

/**
 * Canonical merchant-scoped schema migrations.
 * Does NOT duplicate global authentication (`users`), organization membership,
 * platform control plane, or subscription billing tables.
 */
export const MERCHANT_MIGRATIONS = Object.freeze([
  {
    version: 1,
    name: '0001_merchant_core_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS shops (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        name TEXT NOT NULL,
        store_slug TEXT UNIQUE NOT NULL,
        hostname TEXT UNIQUE,
        status TEXT NOT NULL DEFAULT 'active',
        is_service INTEGER NOT NULL DEFAULT 0,
        business_type TEXT NOT NULL DEFAULT 'retail',
        category TEXT,
        logo_url TEXT,
        favicon_url TEXT,
        primary_color TEXT,
        secondary_color TEXT,
        social_image_url TEXT,
        settings_json TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_shops_org ON shops(organization_id);
      CREATE INDEX IF NOT EXISTS idx_shops_slug ON shops(store_slug);

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        shop_id TEXT,
        name TEXT NOT NULL,
        slug TEXT,
        short_description TEXT,
        description TEXT,
        cost_price REAL,
        price REAL NOT NULL DEFAULT 0,
        sale_price REAL,
        currency TEXT NOT NULL DEFAULT 'INR',
        price_minor INTEGER NOT NULL DEFAULT 0,
        compare_at_price_minor INTEGER,
        cost_price_minor INTEGER,
        category TEXT,
        product_type TEXT,
        vendor TEXT,
        sku TEXT,
        barcode TEXT,
        sku_normalized TEXT,
        barcode_normalized TEXT,
        stock INTEGER NOT NULL DEFAULT 0,
        stock_quantity INTEGER NOT NULL DEFAULT 0,
        is_inventory_tracked INTEGER NOT NULL DEFAULT 1,
        image_url TEXT,
        media_key TEXT,
        image_file_id TEXT,
        image_size_bytes INTEGER NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'active',
        seo_title TEXT,
        seo_description TEXT,
        metadata TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_products_org ON products(organization_id);
      CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id);
      CREATE INDEX IF NOT EXISTS idx_products_shop_slug ON products(shop_id, slug);
      CREATE INDEX IF NOT EXISTS idx_products_shop_status ON products(shop_id, status);

      CREATE TABLE IF NOT EXISTS product_options (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        name TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        values_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_prod_opts_prod ON product_options(product_id);
      CREATE INDEX IF NOT EXISTS idx_prod_opts_shop ON product_options(shop_id);

      CREATE TABLE IF NOT EXISTS product_variants (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        title TEXT NOT NULL,
        option_signature TEXT NOT NULL,
        sku TEXT,
        barcode TEXT,
        sku_normalized TEXT,
        barcode_normalized TEXT,
        currency TEXT NOT NULL DEFAULT 'INR',
        price_minor INTEGER NOT NULL DEFAULT 0,
        compare_at_price_minor INTEGER,
        cost_price_minor INTEGER,
        image_url TEXT,
        weight_grams INTEGER DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','draft','archived')),
        option_values_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(product_id, option_signature)
      );
      CREATE INDEX IF NOT EXISTS idx_variants_prod ON product_variants(product_id);
      CREATE INDEX IF NOT EXISTS idx_variants_shop ON product_variants(shop_id);

      CREATE TABLE IF NOT EXISTS shop_skus (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        sku_normalized TEXT NOT NULL,
        product_id TEXT NOT NULL,
        variant_id TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        UNIQUE(shop_id, sku_normalized)
      );
      CREATE INDEX IF NOT EXISTS idx_shop_skus_lookup ON shop_skus(shop_id, sku_normalized);

      CREATE TABLE IF NOT EXISTS shop_barcodes (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        barcode_normalized TEXT NOT NULL,
        product_id TEXT NOT NULL,
        variant_id TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        UNIQUE(shop_id, barcode_normalized)
      );
      CREATE INDEX IF NOT EXISTS idx_shop_barcodes_lookup ON shop_barcodes(shop_id, barcode_normalized);

      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        shop_id TEXT,
        customer_id TEXT,
        customer_user_id TEXT,
        customer_name TEXT NOT NULL,
        customer_email TEXT,
        customer_phone TEXT,
        delivery_address TEXT,
        delivery_type TEXT NOT NULL DEFAULT 'pickup',
        fulfillment_location_id TEXT,
        fulfillment_status TEXT NOT NULL DEFAULT 'unfulfilled',
        channel TEXT NOT NULL DEFAULT 'storefront',
        status TEXT NOT NULL DEFAULT 'pending',
        payment_status TEXT NOT NULL DEFAULT 'unpaid',
        currency TEXT NOT NULL DEFAULT 'INR',
        items TEXT NOT NULL DEFAULT '[]',
        subtotal REAL NOT NULL DEFAULT 0,
        delivery_fee REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL DEFAULT 0,
        subtotal_minor INTEGER NOT NULL DEFAULT 0,
        discount_minor INTEGER NOT NULL DEFAULT 0,
        shipping_minor INTEGER NOT NULL DEFAULT 0,
        tax_minor INTEGER NOT NULL DEFAULT 0,
        total_minor INTEGER NOT NULL DEFAULT 0,
        amount_paid_minor INTEGER NOT NULL DEFAULT 0,
        refunded_minor INTEGER NOT NULL DEFAULT 0,
        tracking_carrier TEXT,
        tracking_number TEXT,
        notes TEXT,
        internal_notes TEXT,
        invoice TEXT,
        invoice_number TEXT,
        delivery_code TEXT,
        delivery_code_hash TEXT,
        payment_otp_hash TEXT,
        cancellation_status TEXT NOT NULL DEFAULT 'none',
        cancellation_reason TEXT,
        cancelled_at TEXT,
        cancelled_by TEXT,
        return_status TEXT NOT NULL DEFAULT 'none',
        created_at TEXT NOT NULL,
        updated_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_orders_org ON orders(organization_id);
      CREATE INDEX IF NOT EXISTS idx_orders_org_shop ON orders(organization_id, shop_id);
      CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

      CREATE TABLE IF NOT EXISTS order_items (
        id TEXT PRIMARY KEY,
        shop_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        order_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        variant_id TEXT NOT NULL DEFAULT '',
        title_snapshot TEXT NOT NULL,
        variant_title_snapshot TEXT,
        sku_snapshot TEXT,
        option_values_snapshot TEXT,
        quantity INTEGER NOT NULL CHECK(quantity > 0),
        unit_price_minor INTEGER NOT NULL,
        total_minor INTEGER NOT NULL,
        discount_minor INTEGER NOT NULL DEFAULT 0,
        tax_minor INTEGER NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'INR',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
      CREATE INDEX IF NOT EXISTS idx_order_items_prod ON order_items(product_id);
      CREATE INDEX IF NOT EXISTS idx_order_items_shop ON order_items(shop_id);

      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        name TEXT NOT NULL,
        email TEXT,
        phone TEXT,
        address TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_customers_org ON customers(organization_id);

      CREATE TABLE IF NOT EXISTS customer_segments (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        query_type TEXT NOT NULL DEFAULT 'custom',
        template_id TEXT,
        rules_json TEXT NOT NULL,
        conjunction TEXT NOT NULL DEFAULT 'AND',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_customer_segments_org ON customer_segments(organization_id);

      CREATE TABLE IF NOT EXISTS locations (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        store_id TEXT,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('warehouse', 'store', 'outlet', 'pickup', 'fulfillment')),
        address TEXT,
        contact_name TEXT,
        phone TEXT,
        country TEXT,
        state TEXT,
        city TEXT,
        postal_code TEXT,
        timezone TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_locations_org ON locations(organization_id);
      CREATE INDEX IF NOT EXISTS idx_locations_org_active ON locations(organization_id, is_active);

      CREATE TABLE IF NOT EXISTS inventory_locations (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        variant_id TEXT NOT NULL DEFAULT '',
        location_id TEXT NOT NULL,
        available_quantity INTEGER NOT NULL DEFAULT 0,
        reserved_quantity INTEGER NOT NULL DEFAULT 0,
        incoming_quantity INTEGER NOT NULL DEFAULT 0,
        reorder_threshold INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(organization_id, product_id, variant_id, location_id)
      );
      CREATE INDEX IF NOT EXISTS idx_inv_loc_lookup ON inventory_locations(organization_id, product_id, variant_id);
      CREATE INDEX IF NOT EXISTS idx_inv_loc_location ON inventory_locations(organization_id, location_id);

      CREATE TABLE IF NOT EXISTS inventory_transfers (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        user_id TEXT,
        transfer_number TEXT NOT NULL,
        reference_name TEXT,
        origin_location_id TEXT NOT NULL,
        origin_name TEXT NOT NULL,
        destination_location_id TEXT NOT NULL,
        destination_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        estimated_arrival TEXT,
        note TEXT,
        tags TEXT,
        purchase_order_id TEXT,
        total_items INTEGER NOT NULL DEFAULT 0,
        total_units INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_inv_transfers_org ON inventory_transfers(organization_id);

      CREATE TABLE IF NOT EXISTS inventory_transfer_items (
        id TEXT PRIMARY KEY,
        transfer_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_title TEXT NOT NULL,
        sku TEXT,
        quantity_requested INTEGER NOT NULL DEFAULT 1,
        quantity_received INTEGER NOT NULL DEFAULT 0,
        unit_cost REAL NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS idx_inv_transfer_items_transfer ON inventory_transfer_items(transfer_id);

      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        shop_id TEXT,
        customer_id TEXT,
        order_id TEXT,
        invoice_number TEXT UNIQUE NOT NULL,
        customer_name TEXT NOT NULL,
        amount REAL NOT NULL DEFAULT 0,
        subtotal REAL NOT NULL DEFAULT 0,
        discount REAL NOT NULL DEFAULT 0,
        shipping REAL NOT NULL DEFAULT 0,
        tax REAL NOT NULL DEFAULT 0,
        total REAL NOT NULL DEFAULT 0,
        amount_paid REAL NOT NULL DEFAULT 0,
        balance_due REAL NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'INR',
        status TEXT NOT NULL DEFAULT 'issued',
        billing_address TEXT,
        shipping_address TEXT,
        issued_at TEXT,
        due_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_invoices_org ON invoices(organization_id);
      CREATE INDEX IF NOT EXISTS idx_invoices_org_number ON invoices(organization_id, invoice_number);
      CREATE INDEX IF NOT EXISTS idx_invoices_order ON invoices(order_id);

      CREATE TABLE IF NOT EXISTS websites (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        name TEXT NOT NULL,
        template TEXT NOT NULL DEFAULT 'default',
        config TEXT,
        sections TEXT,
        is_published INTEGER NOT NULL DEFAULT 0,
        theme TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_websites_org ON websites(organization_id);

      CREATE TABLE IF NOT EXISTS website_drafts (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL UNIQUE,
        user_id TEXT NOT NULL,
        draft_data TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_website_drafts_org ON website_drafts(organization_id);

      CREATE TABLE IF NOT EXISTS website_versions (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        version_number INTEGER NOT NULL,
        snapshot_data TEXT NOT NULL,
        description TEXT,
        published_at TEXT NOT NULL,
        published_by TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_website_versions_org ON website_versions(organization_id, version_number DESC);

      CREATE TABLE IF NOT EXISTS discounts (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        shop_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        discount_type TEXT NOT NULL CHECK(discount_type IN ('percentage', 'fixed_amount', 'bogo', 'free_shipping')),
        value_minor INTEGER NOT NULL DEFAULT 0,
        target_type TEXT NOT NULL DEFAULT 'all',
        applies_to_resource_ids TEXT NOT NULL DEFAULT '[]',
        excluded_resource_ids TEXT NOT NULL DEFAULT '[]',
        application_method TEXT NOT NULL CHECK(application_method IN ('code', 'automatic')),
        status TEXT NOT NULL DEFAULT 'active',
        starts_at TEXT NOT NULL,
        expires_at TEXT,
        minimum_subtotal_minor INTEGER NOT NULL DEFAULT 0,
        minimum_quantity INTEGER NOT NULL DEFAULT 0,
        usage_limit_total INTEGER,
        usage_limit_per_customer INTEGER,
        times_used INTEGER NOT NULL DEFAULT 0,
        combines_with_product_discounts INTEGER NOT NULL DEFAULT 0,
        combines_with_order_discounts INTEGER NOT NULL DEFAULT 0,
        combines_with_shipping_discounts INTEGER NOT NULL DEFAULT 0,
        customer_eligibility TEXT NOT NULL DEFAULT 'all',
        eligible_customer_ids TEXT NOT NULL DEFAULT '[]',
        bogo_config TEXT,
        campaign_id TEXT,
        max_discount_minor INTEGER,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_discounts_org_status ON discounts(organization_id, status);

      CREATE TABLE IF NOT EXISTS discount_codes (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        discount_id TEXT NOT NULL,
        code TEXT NOT NULL,
        code_normalized TEXT NOT NULL,
        times_used INTEGER NOT NULL DEFAULT 0,
        max_uses INTEGER,
        is_primary INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        UNIQUE(organization_id, code_normalized)
      );
      CREATE INDEX IF NOT EXISTS idx_discount_codes_lookup ON discount_codes(organization_id, code_normalized);

      CREATE TABLE IF NOT EXISTS discount_redemptions (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        shop_id TEXT NOT NULL,
        discount_id TEXT NOT NULL,
        discount_code_id TEXT,
        code TEXT,
        order_id TEXT NOT NULL,
        customer_id TEXT,
        customer_phone TEXT,
        customer_email TEXT,
        discount_amount_minor INTEGER NOT NULL DEFAULT 0,
        order_subtotal_minor INTEGER NOT NULL DEFAULT 0,
        order_total_minor INTEGER NOT NULL DEFAULT 0,
        campaign_id TEXT,
        attribution_source TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_discount_redemptions_org ON discount_redemptions(organization_id, created_at);

      CREATE TABLE IF NOT EXISTS gift_cards (
        id TEXT PRIMARY KEY,
        organization_id TEXT NOT NULL,
        user_id TEXT,
        code TEXT UNIQUE NOT NULL,
        initial_value REAL NOT NULL,
        balance REAL NOT NULL,
        currency TEXT NOT NULL DEFAULT 'INR',
        recipient_email TEXT,
        recipient_name TEXT,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        expires_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_gift_cards_org ON gift_cards(organization_id);

      CREATE TABLE IF NOT EXISTS gift_card_transactions (
        id TEXT PRIMARY KEY,
        gift_card_id TEXT NOT NULL,
        order_id TEXT,
        amount REAL NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_gift_card_tx_card ON gift_card_transactions(gift_card_id);

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        organization_id TEXT NOT NULL,
        provider TEXT NOT NULL DEFAULT 'razorpay',
        provider_order_id TEXT,
        provider_payment_id TEXT,
        amount REAL NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'INR',
        status TEXT NOT NULL DEFAULT 'pending',
        plan TEXT NOT NULL,
        billing_cycle TEXT NOT NULL DEFAULT 'monthly',
        metadata TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_org ON transactions(organization_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_provider_order ON transactions(provider_order_id);
    `,
  },
]);

export const LATEST_SCHEMA_VERSION = MERCHANT_MIGRATIONS[MERCHANT_MIGRATIONS.length - 1].version;

/**
 * Ensures the `schema_migrations` tracking table exists inside a merchant DB.
 */
async function ensureMigrationsTable(sqlClient) {
  await sqlClient.prepare(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `).run();
}

/**
 * Computes a deterministic SHA-256 hex checksum for a migration SQL body.
 */
async function computeMigrationChecksum(sql) {
  const bytes = new TextEncoder().encode(sql.trim());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Applies all pending merchant migrations in order.
 * Detects incompatible schema versions (applied version > supported max OR checksum mismatch).
 */
export async function runMerchantMigrations(sqlClient, { migrations = MERCHANT_MIGRATIONS } = {}) {
  await ensureMigrationsTable(sqlClient);

  const appliedRes = await sqlClient.prepare(
    'SELECT version, name, checksum FROM schema_migrations ORDER BY version ASC'
  ).all();

  const appliedRows = appliedRes?.results || [];
  const appliedMap = new Map();
  let highestApplied = 0;

  for (const row of appliedRows) {
    const v = Number(row.version);
    if (Number.isFinite(v)) {
      appliedMap.set(v, row);
      if (v > highestApplied) highestApplied = v;
    }
  }

  const maxSupported = Math.max(
    TURSO_DEFAULTS.maxSchemaVersionSupported,
    ...migrations.map(m => m.version)
  );

  if (highestApplied > maxSupported) {
    throw new Error(
      `Incompatible merchant schema version ${highestApplied}; runtime supports up to version ${maxSupported}.`
    );
  }

  const ordered = [...migrations].sort((a, b) => a.version - b.version);
  const appliedNow = [];
  let currentVersion = highestApplied;

  for (const migration of ordered) {
    const checksum = await computeMigrationChecksum(migration.sql);
    const existing = appliedMap.get(migration.version);

    if (existing) {
      if (existing.checksum && existing.checksum !== checksum) {
        throw new Error(
          `Schema migration checksum mismatch for v${migration.version} (${migration.name}). Refusing to proceed.`
        );
      }
      continue;
    }

    const statements = splitSqlStatements(migration.sql);
    const prepared = statements.map(stmtSql => sqlClient.prepare(stmtSql));

    // Apply all statements atomically in a single Hrana pipeline batch when supported
    if (typeof sqlClient.batch === 'function') {
      await sqlClient.batch(prepared);
    } else {
      for (const stmt of prepared) {
        await stmt.run();
      }
    }

    const now = new Date().toISOString();
    await sqlClient.prepare(`
      INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at)
      VALUES (?, ?, ?, ?)
    `).bind(migration.version, migration.name, checksum, now).run();

    appliedNow.push(migration.version);
    if (migration.version > currentVersion) {
      currentVersion = migration.version;
    }
  }

  return {
    schemaVersion: currentVersion,
    appliedVersions: appliedNow,
    skippedCount: appliedMap.size,
  };
}

/**
 * Verifies required merchant tables and indexes exist in the Turso database.
 */
export async function verifyMerchantSchema(sqlClient, {
  requiredTables = REQUIRED_MERCHANT_TABLES,
  requiredIndexes = REQUIRED_MERCHANT_INDEXES,
} = {}) {
  const res = await sqlClient.prepare(
    "SELECT type, name FROM sqlite_master WHERE type IN ('table', 'index')"
  ).all();

  const rows = res?.results || [];
  const tables = new Set();
  const indexes = new Set();

  for (const row of rows) {
    if (row.type === 'table') tables.add(row.name);
    if (row.type === 'index') indexes.add(row.name);
  }

  const missingTables = requiredTables.filter(t => !tables.has(t));
  const missingIndexes = requiredIndexes.filter(idx => !indexes.has(idx));

  let schemaVersion = 0;
  if (tables.has('schema_migrations')) {
    const vRow = await sqlClient.prepare(
      'SELECT MAX(version) as max_version FROM schema_migrations'
    ).first();
    schemaVersion = Number(vRow?.max_version ?? 0);
  }

  return {
    ok: missingTables.length === 0 && missingIndexes.length === 0,
    schemaVersion,
    missingTables,
    missingIndexes,
  };
}
