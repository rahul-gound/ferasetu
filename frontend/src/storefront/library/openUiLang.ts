// =============================================================================
// FeraSetu OpenUI Lang Bridge — Zero-Dependency Storefront Parser & Emitter
// Implements the compact line-oriented OpenUI Lang syntax (`root = Page([...])`)
// compatible with @openuidev/lang-core for FeraSetu's 20 customizable components.
// =============================================================================

import type { MerchantThemeOverrides, StorefrontSection, ThemeId } from '../theme/themeTypes';
import {
  FERASETU_COMPONENT_MAP,
  getFeraComponentSpec,
} from './ferasetuComponents';

export interface OpenUiStorefrontDocument {
  themeId?: ThemeId;
  overrides: MerchantThemeOverrides;
  sections: StorefrontSection[];
  parsedCount: number;
}

const VALID_THEMES = new Set<ThemeId>([
  'retail', 'atelier', 'market', 'mono', 'bold',
  'artisan', 'studio', 'home', 'dine', 'electronic', 'gym',
]);

function formatValue(val: unknown): string {
  if (val === null || val === undefined) return '""';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  if (typeof val === 'string') return JSON.stringify(val);
  try {
    return JSON.stringify(val);
  } catch {
    return '""';
  }
}

/**
 * Serialize the current FeraStoreCanvas state into compact OpenUI Lang.
 * Significantly smaller & cleaner than raw JSON for LLM round-trips.
 */
export function sectionsToOpenUiLang({
  themeId = 'retail',
  overrides = {},
  sections = [],
}: {
  themeId?: ThemeId;
  overrides?: MerchantThemeOverrides;
  sections: StorefrontSection[];
}): string {
  const active = sections.filter((s) => s.enabled !== false);
  const refs: string[] = [];
  const lines: string[] = [];

  active.forEach((section, idx) => {
    const spec = FERASETU_COMPONENT_MAP[section.type];
    const openUiName = spec?.openUiName || section.type;
    const refId = `s${idx + 1}`;
    refs.push(refId);

    const argPairs: string[] = [];
    if (section.variant) {
      argPairs.push(`variant=${formatValue(section.variant)}`);
    }

    const cfg = (section.config || {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(cfg)) {
      if (v === undefined || v === null || v === '') continue;
      if (k === 'variant') continue;
      argPairs.push(`${k}=${formatValue(v)}`);
    }

    lines.push(`${refId} = ${openUiName}(${argPairs.join(', ')})`);
  });

  const rootArgs: string[] = [`theme=${formatValue(themeId)}`];
  if (overrides.primaryColor) rootArgs.push(`primary=${formatValue(overrides.primaryColor)}`);
  if (overrides.accentColor) rootArgs.push(`accent=${formatValue(overrides.accentColor)}`);
  if (overrides.radiusStyle) rootArgs.push(`radius=${formatValue(overrides.radiusStyle)}`);
  if (overrides.density) rootArgs.push(`density=${formatValue(overrides.density)}`);
  rootArgs.push(`sections=[${refs.join(', ')}]`);

  return [`root = Page(${rootArgs.join(', ')})`, ...lines].join('\n');
}

/**
 * Parse a `key=value, key2="val", items=[...]` argument list safely without eval.
 */
function parseArgs(rawArgs: string): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  let i = 0;
  const n = rawArgs.length;

  const skipWs = () => {
    while (i < n && /[\s,]/.test(rawArgs[i])) i++;
  };

  while (i < n) {
    skipWs();
    if (i >= n) break;

    // Parse key
    const keyStart = i;
    while (i < n && /[a-zA-Z0-9_-]/.test(rawArgs[i])) i++;
    const key = rawArgs.slice(keyStart, i).trim();
    skipWs();
    if (!key || rawArgs[i] !== '=') {
      // Advance safely to avoid infinite loop
      while (i < n && rawArgs[i] !== ',') i++;
      continue;
    }
    i++; // consume '='
    while (i < n && /\s/.test(rawArgs[i])) i++;

    // Parse value
    let value: unknown = '';
    const ch = rawArgs[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let buf = '';
      while (i < n) {
        if (rawArgs[i] === '\\' && i + 1 < n) {
          buf += rawArgs[i + 1];
          i += 2;
        } else if (rawArgs[i] === quote) {
          i++;
          break;
        } else {
          buf += rawArgs[i];
          i++;
        }
      }
      value = buf;
    } else if (ch === '[' || ch === '{') {
      const start = i;
      const open = ch;
      const close = ch === '[' ? ']' : '}';
      let depth = 0;
      let inStr: string | null = null;
      while (i < n) {
        const c = rawArgs[i];
        if (inStr) {
          if (c === '\\') {
            i += 2;
            continue;
          }
          if (c === inStr) inStr = null;
        } else {
          if (c === '"' || c === "'") inStr = c;
          else if (c === open) depth++;
          else if (c === close) {
            depth--;
            if (depth === 0) {
              i++;
              break;
            }
          }
        }
        i++;
      }
      const chunk = rawArgs.slice(start, i).trim();
      try {
        value = JSON.parse(chunk);
      } catch {
        // Handle bare identifier array like [ann, hdr, hero]
        if (open === '[' && close === ']') {
          value = chunk
            .slice(1, -1)
            .split(',')
            .map((s) => s.trim().replace(/^["']|["']$/g, ''))
            .filter(Boolean);
        } else {
          value = chunk;
        }
      }
    } else {
      const valStart = i;
      while (i < n && rawArgs[i] !== ',') i++;
      const token = rawArgs.slice(valStart, i).trim();
      if (token === 'true') value = true;
      else if (token === 'false') value = false;
      else if (token === 'null') value = null;
      else if (token !== '' && !Number.isNaN(Number(token))) value = Number(token);
      else value = token;
    }

    result[key] = value;
  }

  return result;
}

/**
 * Parse an OpenUI Lang program string into a validated FeraSetu Storefront document.
 */
export function parseOpenUiLang(source: string): OpenUiStorefrontDocument | null {
  const lines = String(source || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('//'));

  if (lines.length === 0) return null;

  const nodes = new Map<string, { component: string; args: Record<string, unknown> }>();

  for (const line of lines) {
    const match = line.match(/^([a-zA-Z0-9_-]+)\s*=\s*([a-zA-Z0-9_-]+)\(([\s\S]*)\)$/);
    if (!match) continue;
    const [, id, component, rawArgs] = match;
    nodes.set(id, { component, args: parseArgs(rawArgs) });
  }

  if (nodes.size === 0) return null;

  const root = nodes.get('root');
  const overrides: MerchantThemeOverrides = {};
  let themeId: ThemeId | undefined;

  if (root && root.component.toLowerCase() === 'page') {
    const t = String(root.args.theme || '').toLowerCase() as ThemeId;
    if (VALID_THEMES.has(t)) themeId = t;
    if (typeof root.args.primary === 'string' && root.args.primary.startsWith('#')) {
      overrides.primaryColor = root.args.primary;
    }
    if (typeof root.args.accent === 'string' && root.args.accent.startsWith('#')) {
      overrides.accentColor = root.args.accent;
    }
    if (['sharp', 'soft', 'rounded'].includes(String(root.args.radius))) {
      overrides.radiusStyle = root.args.radius as MerchantThemeOverrides['radiusStyle'];
    }
    if (['compact', 'balanced', 'editorial'].includes(String(root.args.density))) {
      overrides.density = root.args.density as MerchantThemeOverrides['density'];
    }
  }

  // Order sections by root.sections refs if present, else declaration order
  const orderedIds: string[] =
    root && Array.isArray(root.args.sections)
      ? (root.args.sections as string[]).filter((id) => nodes.has(id))
      : Array.from(nodes.keys()).filter((id) => id !== 'root');

  const sections: StorefrontSection[] = [];
  orderedIds.forEach((nodeId, idx) => {
    const node = nodes.get(nodeId);
    if (!node) return;
    const spec = getFeraComponentSpec(node.component);
    if (!spec) return;

    const variant =
      typeof node.args.variant === 'string' ? node.args.variant : spec.defaultVariant;
    const config: Record<string, unknown> = { ...spec.defaultConfig };
    for (const [k, v] of Object.entries(node.args)) {
      if (k === 'variant') continue;
      if (k === 'motion') {
        config.animation = v;
        continue;
      }
      config[k] = v;
    }

    sections.push({
      id: `${spec.type}-${nodeId}-${idx}`,
      type: spec.type,
      label: spec.label,
      variant,
      enabled: true,
      config,
    });
  });

  if (sections.length === 0 && !themeId && Object.keys(overrides).length === 0) {
    return null;
  }

  return {
    themeId,
    overrides,
    sections,
    parsedCount: sections.length,
  };
}

/**
 * Extract the first fenced ```openui block from an AI assistant message and parse it.
 */
export function extractOpenUiBlockFromReply(reply: string): OpenUiStorefrontDocument | null {
  const text = String(reply || '');
  const match = text.match(/```openui\s*([\s\S]*?)```/i);
  if (!match?.[1]) return null;
  return parseOpenUiLang(match[1]);
}
