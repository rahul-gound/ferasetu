import type {
  MerchantThemeOverrides,
  StorefrontSection,
  ThemeId,
} from '../../storefront/theme/themeTypes';
import { THEME_REGISTRY } from '../../storefront/theme/themeDefinitions';

export interface StoreCanvasState {
  shopName: string;
  shopPhone: string;
  logoUrl: string;
  themeId: ThemeId;
  overrides: MerchantThemeOverrides;
  sections: StorefrontSection[];
}

export interface StorePatchResult {
  matched: boolean;
  shouldOpenCanvas: boolean;
  changes: string[];
  nextState: StoreCanvasState;
}

export const ACCENT_SWATCHES = [
  { label: 'Sovereign Blue', hex: '#0052FF', match: /\b(blue|royal|cobalt|sovereign)\b/i },
  { label: 'Saffron Orange', hex: '#EA580C', match: /\b(orange|saffron|warm|amber|sunset)\b/i },
  { label: 'Deep Navy', hex: '#091124', match: /\b(navy|dark|midnight|black|charcoal|ink)\b/i },
  { label: 'Emerald Green', hex: '#059669', match: /\b(green|emerald|fresh|mint|organic|natural)\b/i },
  { label: 'Crimson Rose', hex: '#E11D48', match: /\b(red|crimson|rose|berry|maroon|pink)\b/i },
  { label: 'Indigo Slate', hex: '#4338CA', match: /\b(indigo|slate|violet)\b/i },
] as const;

const THEME_KEYWORDS: Array<{ id: ThemeId; label: string; pattern: RegExp }> = [
  { id: 'retail', label: 'Retail Storefront', pattern: /\b(retail|kirana|local shop|general store|indian retail)\b/i },
  { id: 'market', label: 'Market Retail', pattern: /\b(market|grocery|supermarket|mart|vibrant|pantry)\b/i },
  { id: 'atelier', label: 'Atelier Luxury', pattern: /\b(atelier|luxury|boutique|editorial|fashion|jewellery|jewelry|elegant|minimal)\b/i },
  { id: 'mono', label: 'Mono Brutalist', pattern: /\b(mono|monochrome|minimalist|architectural|brutalist|black and white)\b/i },
  { id: 'bold', label: 'Bold Rounded', pattern: /\b(bold|playful|streetwear|youthful|rounded|modern)\b/i },
  { id: 'artisan', label: 'Artisan Craft', pattern: /\b(artisan|handmade|craft|handloom|pottery|ceramics)\b/i },
  { id: 'dine', label: 'Dine & Bakery', pattern: /\b(dine|restaurant|cafe|bakery|food|sweet|mithai|kitchen)\b/i },
  { id: 'electronic', label: 'Electronics', pattern: /\b(electronic|electronics|gadget|tech|mobile|laptop|phone)\b/i },
  { id: 'home', label: 'Home & Living', pattern: /\b(home|furniture|decor|living|interior)\b/i },
  { id: 'studio', label: 'Studio', pattern: /\b(studio|agency|service|salon|spa)\b/i },
  { id: 'gym', label: 'Athletic Club', pattern: /\b(gym|fitness|crossfit|athletic|workout|sports)\b/i },
];

export function isWebsiteDesignIntent(message: string): boolean {
  return /\b(website|storefront|landing page|build (my |a )?(store|shop|site)|design (my |a )?(store|shop|site)|redesign|layout|theme|template|hero|headline|banner|section|canvas|preview|store color|primary color|button color|rounded|sharp corners|font|switch to|make it|hide announcement|show announcement)\b/i.test(
    message
  );
}

export function applyPromptPatchToStore(
  message: string,
  current: StoreCanvasState
): StorePatchResult {
  const lower = message.toLowerCase();
  const changes: string[] = [];
  let themeId = current.themeId;
  let sections = current.sections.map((s) => ({
    ...s,
    config: { ...s.config },
  }));
  const overrides: MerchantThemeOverrides = { ...current.overrides };
  let shouldOpenCanvas = isWebsiteDesignIntent(message);

  // 1. Theme switching
  const matchedTheme = THEME_KEYWORDS.find((entry) => entry.pattern.test(message));
  const wantsThemeSwitch =
    /\b(build|create|make|design|switch|change|use|apply|try|redesign|convert|give me)\b/i.test(
      message
    );

  if (matchedTheme && wantsThemeSwitch && THEME_REGISTRY[matchedTheme.id]) {
    if (matchedTheme.id !== themeId) {
      themeId = matchedTheme.id;
      const def = THEME_REGISTRY[matchedTheme.id];
      sections = def.defaultSections.map((s) => ({
        ...s,
        config: { ...s.config },
      }));
      overrides.primaryColor = def.colors.primary;
      overrides.accentColor = def.colors.accent;
      changes.push(`Applied ${matchedTheme.label} layout`);
    }
    shouldOpenCanvas = true;
  }

  // 2. Color overrides
  if (/\b(color|colour|palette|accent|button|theme|make it|change to|switch to)\b/i.test(message)) {
    const colorMatch = ACCENT_SWATCHES.find((sw) => sw.match.test(message));
    if (colorMatch) {
      if (/\b(accent|button|cta)\b/i.test(message)) {
        overrides.accentColor = colorMatch.hex;
        changes.push(`Set accent & CTA color to ${colorMatch.label} (${colorMatch.hex})`);
      } else {
        overrides.primaryColor = colorMatch.hex;
        changes.push(`Set primary brand color to ${colorMatch.label} (${colorMatch.hex})`);
      }
      shouldOpenCanvas = true;
    }
  }

  // 3. Corner radius style
  if (/\b(sharp corners|square corners|boxy|crisp corners)\b/i.test(message)) {
    overrides.radiusStyle = 'sharp';
    changes.push('Switched card corners to sharp');
    shouldOpenCanvas = true;
  } else if (/\b(rounded|pill|soft corners|curvy)\b/i.test(message)) {
    overrides.radiusStyle = 'rounded';
    changes.push('Switched card corners to rounded');
    shouldOpenCanvas = true;
  }

  // 4. Layout density
  if (/\b(compact|dense|tighter|show more products)\b/i.test(message)) {
    overrides.density = 'compact';
    changes.push('Set layout density to compact');
    shouldOpenCanvas = true;
  } else if (/\b(spacious|airy|editorial spacing|more whitespace|breathing room)\b/i.test(message)) {
    overrides.density = 'editorial';
    changes.push('Set layout density to spacious editorial');
    shouldOpenCanvas = true;
  }

  // 5. Quoted headline replacement (e.g. change headline to "Fresh Daily Produce")
  const headlineMatch = message.match(
    /(?:headline|title|heading)\s+(?:to|=|:)\s*["“”']([^"“”']{3,90})["“”']/i
  );
  if (headlineMatch?.[1]) {
    const newTitle = headlineMatch[1].trim();
    sections = sections.map((sec) =>
      sec.type === 'hero' || sec.type === 'banner'
        ? { ...sec, config: { ...sec.config, title: newTitle, headline: newTitle } }
        : sec
    );
    changes.push(`Updated hero headline to "${newTitle}"`);
    shouldOpenCanvas = true;
  }

  // 6. Toggle announcement / newsletter / faq / testimonials sections
  const toggleTargets: Array<{ type: StorefrontSection['type']; label: string; regex: RegExp }> = [
    { type: 'announcement', label: 'announcement bar', regex: /\b(announcement|promo bar|top bar|ticker)\b/i },
    { type: 'newsletter', label: 'newsletter section', regex: /\b(newsletter|email signup|subscribe)\b/i },
    { type: 'testimonials', label: 'reviews section', regex: /\b(testimonials?|reviews?)\b/i },
    { type: 'faq', label: 'FAQ section', regex: /\b(faq|questions)\b/i },
    { type: 'trust-strip', label: 'trust strip', regex: /\b(trust|guarantee|badges?)\b/i },
    { type: 'brand-story', label: 'brand story', regex: /\b(story|about section)\b/i },
  ];

  const wantsHide = /\b(hide|remove|disable|turn off|drop|delete)\b/i.test(lower);
  const wantsShow = /\b(show|add|enable|turn on|include|restore)\b/i.test(lower);

  for (const target of toggleTargets) {
    if (!target.regex.test(lower)) continue;
    const exists = sections.some((s) => s.type === target.type);
    if (!exists) continue;
    if (wantsHide) {
      sections = sections.map((s) => (s.type === target.type ? { ...s, enabled: false } : s));
      changes.push(`Hidden ${target.label}`);
      shouldOpenCanvas = true;
    } else if (wantsShow) {
      sections = sections.map((s) => (s.type === target.type ? { ...s, enabled: true } : s));
      changes.push(`Shown ${target.label}`);
      shouldOpenCanvas = true;
    }
  }

  // 7. Generic "build my website" trigger — ensure hero & product grid are enabled and canvas opens
  if (changes.length === 0 && shouldOpenCanvas) {
    sections = sections.map((s) =>
      s.type === 'hero' || s.type === 'product-grid' || s.type === 'header' || s.type === 'footer'
        ? { ...s, enabled: true }
        : s
    );
    if (/\b(build|create|generate|design|make)\b/i.test(lower)) {
      changes.push(`Opened live ${THEME_REGISTRY[themeId]?.name || 'storefront'} preview in Canvas`);
    }
  }

  return {
    matched: changes.length > 0,
    shouldOpenCanvas,
    changes,
    nextState: {
      ...current,
      themeId,
      overrides,
      sections,
    },
  };
}
