/**
 * FeraSetu Turso Per-Tenant Database Provisioning — Public Exports
 */

export {
  PROVISIONING_STATUS,
  ALLOWED_TRANSITIONS,
  DEFAULT_REGION_GROUP_MAP,
  TURSO_DEFAULTS,
  getTursoApiBaseUrl,
  getAllowedTursoHostSuffixes,
  validateTursoDatabaseUrl,
  buildTenantDatabaseName,
  isTursoProvisioningConfigured,
  shouldAutoProvisionTurso,
} from './config.js';

export {
  RegionResolutionError,
  getRegionGroupMap,
  normalizeRegionCode,
  resolveTenantRegionAndGroup,
} from './regionResolver.js';

export {
  redactErrorMessage,
  sanitizeTursoLogData,
  recordProvisioningMetric,
  getTursoMetricsSnapshot,
  resetTursoMetrics,
  logTursoEvent,
} from './observability.js';

export {
  TursoApiError,
  createTursoPlatformClient,
} from './apiClient.js';

export {
  TursoSqlError,
  splitSqlStatements,
  createTursoSqlClient,
} from './sqlClient.js';

export {
  REQUIRED_MERCHANT_TABLES,
  REQUIRED_MERCHANT_INDEXES,
  MERCHANT_MIGRATIONS,
  LATEST_SCHEMA_VERSION,
  runMerchantMigrations,
  verifyMerchantSchema,
} from './migrations.js';

export {
  ProvisioningError,
  buildProvisioningIdempotencyKey,
  ensureTursoRegistryTables,
  sanitizeTenantDatabaseRecord,
  acquireProvisioningLock,
  releaseProvisioningLock,
  registerPendingTenantDatabase,
  decryptDatabaseToken,
  provisionTenantDatabase,
  rotateTenantCredentials,
  checkTenantDatabaseHealth,
  cleanupAbandonedProvisioning,
  enqueueTenantProvisioning,
  handleProvisioningQueueBatch,
} from './provisioner.js';

export {
  TenantRoutingError,
  invalidateTursoClientCache,
  getTenantTursoDatabase,
  resolveAuthorizedTenantDatabase,
} from './router.js';
