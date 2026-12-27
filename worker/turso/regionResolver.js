/**
 * FeraSetu Turso Regional Database Placement Resolver
 *
 * Resolves a merchant's Turso database group STRICTLY from the merchant's
 * explicitly configured operating region/country/market.
 *
 * SECURITY & COMPLIANCE INVARIANT:
 * - NEVER uses the visitor/customer IP address (`cf-ipcountry`) to select
 *   a merchant's database region.
 * - NEVER silently assigns an unmapped region to an inappropriate group.
 * - Fails safely unless an explicit `TURSO_FALLBACK_GROUP` is configured.
 */

import { DEFAULT_REGION_GROUP_MAP } from './config.js';

export class RegionResolutionError extends Error {
  constructor(message, code = 'UNSUPPORTED_REGION', details = undefined) {
    super(message);
    this.name = 'RegionResolutionError';
    this.status = 422;
    this.code = code;
    this.details = details;
  }
}

const REGION_ALIASES = Object.freeze({
  // India
  IN: 'IN',
  IND: 'IN',
  INDIA: 'IN',

  // United States
  US: 'US',
  USA: 'US',
  'UNITED STATES': 'US',
  'UNITED STATES OF AMERICA': 'US',

  // Europe
  EU: 'EU',
  EUROPE: 'EU',
  FR: 'EU', FRANCE: 'EU',
  DE: 'EU', GERMANY: 'EU',
  IT: 'EU', ITALY: 'EU',
  ES: 'EU', SPAIN: 'EU',
  NL: 'EU', NETHERLANDS: 'EU',
  BE: 'EU', BELGIUM: 'EU',
  AT: 'EU', AUSTRIA: 'EU',
  PT: 'EU', PORTUGAL: 'EU',
  IE: 'EU', IRELAND: 'EU',
  FI: 'EU', FINLAND: 'EU',
  GR: 'EU', GREECE: 'EU',
  LU: 'EU', LUXEMBOURG: 'EU',
  CY: 'EU', CYPRUS: 'EU',
  MT: 'EU', MALTA: 'EU',
  SK: 'EU', SLOVAKIA: 'EU',
  SI: 'EU', SLOVENIA: 'EU',
  EE: 'EU', ESTONIA: 'EU',
  LV: 'EU', LATVIA: 'EU',
  LT: 'EU', LITHUANIA: 'EU',
  BG: 'EU', BULGARIA: 'EU',
  HR: 'EU', CROATIA: 'EU',
  CZ: 'EU', 'CZECH REPUBLIC': 'EU', CZECHIA: 'EU',
  DK: 'EU', DENMARK: 'EU',
  HU: 'EU', HUNGARY: 'EU',
  PL: 'EU', POLAND: 'EU',
  RO: 'EU', ROMANIA: 'EU',
  SE: 'EU', SWEDEN: 'EU',
  GB: 'EU', UK: 'EU', 'UNITED KINGDOM': 'EU', 'GREAT BRITAIN': 'EU',

  // Australia
  AU: 'AU',
  AUS: 'AU',
  AUSTRALIA: 'AU',
});

/**
 * Loads the effective region -> Turso group mapping from env overrides or defaults.
 */
export function getRegionGroupMap(env) {
  const map = { ...DEFAULT_REGION_GROUP_MAP };

  // Optional JSON override: TURSO_REGION_GROUP_MAP='{"IN":"india","US":"usa","EU":"europe","AU":"australia"}'
  if (typeof env?.TURSO_REGION_GROUP_MAP === 'string' && env.TURSO_REGION_GROUP_MAP.trim()) {
    try {
      const parsed = JSON.parse(env.TURSO_REGION_GROUP_MAP);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            const normKey = normalizeRegionCode(k) || k.trim().toUpperCase();
            map[normKey] = v.trim().toLowerCase();
          }
        }
      }
    } catch {
      throw new RegionResolutionError(
        'Invalid TURSO_REGION_GROUP_MAP JSON configuration',
        'INVALID_REGION_CONFIG'
      );
    }
  }

  // Optional per-region overrides
  if (typeof env?.TURSO_GROUP_IN === 'string' && env.TURSO_GROUP_IN.trim()) {
    map.IN = env.TURSO_GROUP_IN.trim().toLowerCase();
  }
  if (typeof env?.TURSO_GROUP_US === 'string' && env.TURSO_GROUP_US.trim()) {
    map.US = env.TURSO_GROUP_US.trim().toLowerCase();
  }
  if (typeof env?.TURSO_GROUP_EU === 'string' && env.TURSO_GROUP_EU.trim()) {
    map.EU = env.TURSO_GROUP_EU.trim().toLowerCase();
  }
  if (typeof env?.TURSO_GROUP_AU === 'string' && env.TURSO_GROUP_AU.trim()) {
    map.AU = env.TURSO_GROUP_AU.trim().toLowerCase();
  }

  return map;
}

/**
 * Normalizes an explicit region/country/market input to a canonical region code.
 * Returns null if unrecognized.
 */
export function normalizeRegionCode(input) {
  if (typeof input !== 'string') return null;
  const clean = input.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!clean) return null;
  return REGION_ALIASES[clean] || null;
}

/**
 * Resolves the canonical region and Turso database group for a merchant.
 * Uses ONLY explicitly configured merchant attributes: `region`, `country`, `market`.
 *
 * @param {object} params
 * @param {string} [params.region] - Explicit merchant region (e.g., "India", "IN", "Europe", "Australia")
 * @param {string} [params.country] - Explicit merchant operating country
 * @param {string} [params.market] - Explicit merchant market code ("IN" | "US" | "EU" | "AU")
 * @param {object} [params.env] - Worker environment bindings
 * @param {string[]} [params.availableGroups] - Optional list of verified existing Turso groups
 * @returns {{ region: string, group: string, usedFallback: boolean, source: string }}
 */
export function resolveTenantRegionAndGroup({ region, country, market, env = {}, availableGroups = null } = {}) {
  const groupMap = getRegionGroupMap(env);
  const explicitFallback = typeof env?.TURSO_FALLBACK_GROUP === 'string' && env.TURSO_FALLBACK_GROUP.trim()
    ? env.TURSO_FALLBACK_GROUP.trim().toLowerCase()
    : null;

  // Priority: explicit region -> explicit country -> explicit market
  const candidates = [
    { source: 'region', value: region },
    { source: 'country', value: country },
    { source: 'market', value: market },
  ];

  let resolvedRegion = null;
  let source = null;
  let rawProvided = null;

  for (const candidate of candidates) {
    if (typeof candidate.value === 'string' && candidate.value.trim()) {
      if (!rawProvided) rawProvided = candidate.value.trim();
      const normalized = normalizeRegionCode(candidate.value);
      if (normalized) {
        resolvedRegion = normalized;
        source = candidate.source;
        break;
      }
    }
  }

  if (!resolvedRegion) {
    if (explicitFallback) {
      return {
        region: 'FALLBACK',
        group: explicitFallback,
        usedFallback: true,
        source: 'explicit_fallback',
      };
    }
    throw new RegionResolutionError(
      rawProvided
        ? `Unsupported operating region '${rawProvided}'. Supported regions: India (IN), United States (US), Europe (EU), Australia (AU).`
        : 'Explicit merchant operating region or country is required for database placement.',
      'UNSUPPORTED_REGION',
      { providedRegion: rawProvided, supportedRegions: Object.keys(groupMap) }
    );
  }

  const targetGroup = groupMap[resolvedRegion];
  if (!targetGroup || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(targetGroup)) {
    if (explicitFallback) {
      return {
        region: resolvedRegion,
        group: explicitFallback,
        usedFallback: true,
        source: 'explicit_fallback',
      };
    }
    throw new RegionResolutionError(
      `No valid Turso database group configured for region '${resolvedRegion}'.`,
      'REGION_GROUP_MISSING',
      { region: resolvedRegion }
    );
  }

  // If caller supplied verified existing Turso groups, validate target group exists
  if (Array.isArray(availableGroups) && availableGroups.length > 0) {
    const groupSet = new Set(availableGroups.map(g => String(g || '').toLowerCase()));
    if (!groupSet.has(targetGroup)) {
      if (explicitFallback && groupSet.has(explicitFallback)) {
        return {
          region: resolvedRegion,
          group: explicitFallback,
          usedFallback: true,
          source: 'explicit_fallback',
        };
      }
      throw new RegionResolutionError(
        `Configured Turso group '${targetGroup}' for region '${resolvedRegion}' does not exist in organization.`,
        'REGION_GROUP_UNAVAILABLE',
        { region: resolvedRegion, expectedGroup: targetGroup }
      );
    }
  }

  return {
    region: resolvedRegion,
    group: targetGroup,
    usedFallback: false,
    source,
  };
}
