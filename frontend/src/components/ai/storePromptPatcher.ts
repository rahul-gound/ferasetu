import type {
  MerchantThemeOverrides,
  StorefrontSection,
  ThemeId,
} from '../../storefront/theme/themeTypes';
import { THEME_REGISTRY } from '../../storefront/theme/themeDefinitions';
import {
  createSectionFromComponent,
  FERASETU_20_COMPONENTS,
} from '../../storefront/library/ferasetuComponents';
import { extractOpenUiBlockFromReply } from '../../storefront/library/openUiLang';
import {
  auditTemplateMotionScore,
  getRecommendedPresetForSection,
} from '../../storefront/utilities/motionAi';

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
  tips: string[];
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
  return /\b(website|storefront|landing page|build (my |a )?(store|shop|site)|design (my |a )?(store|shop|site)|redesign|uncook|template is bad|improve (my |the )?(ui|design|template)|fix (my |the )?(ui|design|template)|layout|theme|template|hero|headline|banner|section|canvas|preview|store color|primary color|button color|rounded|sharp corners|font|switch to|make it|hide|show|add|remove|motion|animat|spring|bouncy|motionscore|jank|bento|faq|tabs|comparison|countdown|quick order|stats|marquee)\b/i.test(
    message
  );
}

/**
 * Build a high-craft, conversion-focused storefront blueprint using real merchant photos.
 */
function buildUpgradedRedesignSections(shopName: string, themeId: ThemeId): StorefrontSection[] {
  const isEditorial = themeId === 'atelier' || themeId === 'artisan';
  const heroVariant =
    themeId === 'atelier'
      ? 'editorial'
      : themeId === 'artisan'
      ? 'artisan-story'
      : themeId === 'mono'
      ? 'minimal'
      : 'product-focused';

  const cardVariant =
    themeId === 'atelier'
      ? 'editorial'
      : themeId === 'mono'
      ? 'mono'
      : themeId === 'artisan'
      ? 'artisan'
      : themeId === 'bold'
      ? 'bold'
      : 'clean';

  const list = [
    createSectionFromComponent('announcement', {
      text: 'Direct from our shop • Fast local dispatch & 0% extra fee',
      animation: 'fade-in',
    }, 'static-center'),
    createSectionFromComponent('header', {
      showSearch: true,
      showAccount: true,
    }, isEditorial ? 'editorial' : 'commerce'),
    createSectionFromComponent('hero', {
      eyebrow: 'DIRECT STORE',
      headline: `${shopName} — Quality You Can Trust`,
      subheadline: 'Browse real in-stock items and order directly via UPI, Cash on Delivery, or WhatsApp.',
      ctaText: 'Shop Catalog',
      ctaHref: '#products',
      useRealProductImage: true,
      animation: getRecommendedPresetForSection('hero', themeId),
    }, heroVariant),
    createSectionFromComponent('trust-strip', {
      badge1Title: 'Direct UPI & COD',
      badge1Subtitle: '0% marketplace markup',
      badge2Title: 'Fast Dispatch',
      badge2Subtitle: 'Packed directly at our shop',
      badge3Title: 'Easy Returns',
      badge3Subtitle: 'Support straight on WhatsApp',
      animation: 'fade-in',
    }, themeId === 'atelier' ? 'luxury-guarantee' : themeId === 'artisan' ? 'artisan-values' : 'commerce-badges'),
    createSectionFromComponent('collection-tabs', {
      title: 'Browse',
      showCounts: true,
    }, 'underline'),
    createSectionFromComponent('product-grid', {
      title: 'In Stock Today',
      subtitle: 'Live catalog synced directly with our counter.',
      columns: isEditorial ? 2 : 3,
      showStock: true,
      animation: 'none',
    }, cardVariant),
    createSectionFromComponent('featured-product', {
      eyebrow: 'TOP PICK',
      useRealProductImage: true,
      animation: getRecommendedPresetForSection('featured-product', themeId),
    }, 'spotlight'),
    createSectionFromComponent('bento-grid', {
      eyebrow: 'HIGHLIGHTS',
      headline: `Why Customers Order Direct`,
      subheadline: 'Clear pricing, real product photos, and personal shopkeeper support.',
      useRealProductImage: true,
      animation: getRecommendedPresetForSection('bento-grid', themeId),
    }, 'spotlight'),
    createSectionFromComponent('stats-strip', {
      title: 'Store Snapshot',
      animation: 'fade-in',
    }, 'clean'),
    createSectionFromComponent('faq', {
      title: 'Pickup, Delivery & Returns',
    }, 'accordion'),
    createSectionFromComponent('quick-order-bar', {
      label: `Questions or bulk order for ${shopName}?`,
      whatsappText: 'Order on WhatsApp',
      showCartButton: true,
      position: 'inline',
    }, 'clean'),
    createSectionFromComponent('footer', {
      tagline: 'Independent local store, direct to your door.',
    }, isEditorial ? 'editorial' : 'commerce'),
  ];

  return list.filter(Boolean) as StorefrontSection[];
}

export function applyOpenUiBlockToStore(
  aiReply: string,
  current: StoreCanvasState
): StorePatchResult | null {
  const parsed = extractOpenUiBlockFromReply(aiReply);
  if (!parsed) return null;

  const nextThemeId = parsed.themeId || current.themeId;
  const themeDef = THEME_REGISTRY[nextThemeId] || THEME_REGISTRY.retail;

  const nextOverrides: MerchantThemeOverrides = {
    ...current.overrides,
    ...(parsed.themeId && !parsed.overrides.primaryColor ? { primaryColor: themeDef.colors.primary } : {}),
    ...(parsed.themeId && !parsed.overrides.accentColor ? { accentColor: themeDef.colors.accent } : {}),
    ...parsed.overrides,
  };

  const nextSections =
    parsed.sections.length > 0 ? parsed.sections : current.sections;
  const motionReport = auditTemplateMotionScore(nextSections);

  return {
    matched: true,
    shouldOpenCanvas: true,
    changes: [
      `Applied OpenUI layout (${parsed.parsedCount} customizable sections)`,
      ...(parsed.themeId ? [`Theme: ${themeDef.name}`] : []),
    ],
    tips: [
      'Real uploaded product images are bound automatically across Hero, Featured, Category, and Bento sections.',
      motionReport.summary,
      ...(motionReport.issues.length > 0 ? [motionReport.recommendations[0]] : []),
    ],
    nextState: {
      ...current,
      themeId: nextThemeId,
      overrides: nextOverrides,
      sections: nextSections,
    },
  };
}

export function applyPromptPatchToStore(
  message: string,
  current: StoreCanvasState
): StorePatchResult {
  const lower = message.toLowerCase();
  const changes: string[] = [];
  const tips: string[] = [];
  let themeId = current.themeId;
  let sections = current.sections.map((s) => ({
    ...s,
    config: { ...s.config },
  }));
  const overrides: MerchantThemeOverrides = { ...current.overrides };
  let shouldOpenCanvas = isWebsiteDesignIntent(message);

  // 0. Smart Redesign / "Uncook" trigger
  const wantsFullRedesign =
    /\b(redesign|uncook|template is bad|improve (my |the )?(ui|design|template)|fix (my |the )?(ui|design|template)|looks? (bad|ugly|boring|generic|dated)|make it (better|modern|premium|cleaner|nicer))\b/i.test(
      message
    );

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

  if (wantsFullRedesign) {
    sections = buildUpgradedRedesignSections(current.shopName, themeId);
    const def = THEME_REGISTRY[themeId] || THEME_REGISTRY.retail;
    if (!overrides.primaryColor) overrides.primaryColor = def.colors.primary;
    if (!overrides.accentColor) overrides.accentColor = def.colors.accent;
    overrides.radiusStyle = overrides.radiusStyle || 'soft';
    overrides.density = overrides.density || 'balanced';
    const motionReport = auditTemplateMotionScore(sections);
    changes.push(`Rebuilt ${def.name} with 12 high-trust sections & real product image slots`);
    tips.push(
      'Hick’s Law: kept one primary Hero CTA and flat Collection Tabs so shoppers reach products faster.',
      'Fitts’s Law: added a 46px mobile Quick Order Bar for instant WhatsApp and cart checkout.',
      motionReport.summary
    );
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

  // 4.5. Motion AI Kit CSS linear() spring presets & MotionScore tuning
  const wantsNoMotion =
    /\b(no motion|remove animation|disable animation|turn off animation|static|calm motion|reduce motion|fix (motion|jank))\b/i.test(
      lower
    );
  const wantsSnappySpring = /\b(bouncy|snappy|playful motion|energetic motion|spring-snappy)\b/i.test(lower);
  const wantsGentleSpring = /\b(gentle motion|calm spring|soft spring|editorial motion|spring-gentle)\b/i.test(lower);
  const wantsSmoothSpring =
    /\b(spring|motion-ai|motion ai|smooth animation|add motion|add animation|animate|smooth motion|spring-smooth)\b/i.test(
      lower
    );

  if (wantsNoMotion) {
    sections = sections.map((sec) => ({
      ...sec,
      config: { ...sec.config, animation: 'none' },
    }));
    const report = auditTemplateMotionScore(sections);
    changes.push('Set storefront sections to instant static paint (zero motion)');
    tips.push(report.summary);
    shouldOpenCanvas = true;
  } else if (wantsSnappySpring || wantsGentleSpring || wantsSmoothSpring) {
    const heroPreset = wantsSnappySpring
      ? 'spring-snappy'
      : wantsGentleSpring
      ? 'spring-gentle'
      : 'spring-smooth';
    sections = sections.map((sec) => {
      if (sec.type === 'hero' || sec.type === 'bento-grid' || sec.type === 'featured-product' || sec.type === 'image-banner') {
        return { ...sec, config: { ...sec.config, animation: heroPreset } };
      }
      if (sec.type === 'product-grid' || sec.type === 'header' || sec.type === 'collection-tabs' || sec.type === 'category-grid' || sec.type === 'footer') {
        return { ...sec, config: { ...sec.config, animation: 'none' } };
      }
      return { ...sec, config: { ...sec.config, animation: 'fade-in' } };
    });
    const report = auditTemplateMotionScore(sections);
    changes.push(`Applied Motion AI CSS linear() preset "${heroPreset}" (catalog kept instant)`);
    tips.push(report.summary);
    shouldOpenCanvas = true;
  }

  // 5. Quoted headline replacement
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

  // 6. Toggle or ADD any of the 20 customizable FeraSetu components
  const toggleTargets: Array<{ type: StorefrontSection['type']; label: string; regex: RegExp }> = [
    { type: 'announcement', label: 'announcement bar', regex: /\b(announcement|promo bar|top bar)\b/i },
    { type: 'trust-strip', label: 'trust strip', regex: /\b(trust|guarantee|badges?)\b/i },
    { type: 'category-grid', label: 'category shelf', regex: /\b(category grid|category shelf|categories)\b/i },
    { type: 'collection-tabs', label: 'collection tabs', regex: /\b(collection tabs?|filter tabs?)\b/i },
    { type: 'featured-product', label: 'featured product spotlight', regex: /\b(featured product|spotlight|bestseller card)\b/i },
    { type: 'bento-grid', label: 'bento highlights grid', regex: /\b(bento|highlights? grid)\b/i },
    { type: 'image-banner', label: 'promo image banner', regex: /\b(image banner|promo banner|sale banner)\b/i },
    { type: 'marquee', label: 'scrolling ticker', regex: /\b(marquee|ticker|scrolling strip)\b/i },
    { type: 'stats-strip', label: 'store facts strip', regex: /\b(stats|facts strip|metrics strip)\b/i },
    { type: 'comparison-table', label: 'comparison table', regex: /\b(comparison|compare table|versus table)\b/i },
    { type: 'promo-countdown', label: 'offer banner', regex: /\b(countdown|offer banner|deadline banner)\b/i },
    { type: 'brand-story', label: 'brand story', regex: /\b(story|about section|origin)\b/i },
    { type: 'testimonials', label: 'reviews section', regex: /\b(testimonials?|reviews?)\b/i },
    { type: 'faq', label: 'FAQ section', regex: /\b(faq|questions)\b/i },
    { type: 'newsletter', label: 'newsletter section', regex: /\b(newsletter|email signup|subscribe)\b/i },
    { type: 'quick-order-bar', label: 'quick order bar', regex: /\b(quick order|whatsapp bar|sticky bar)\b/i },
  ];

  const wantsHide = /\b(hide|remove|disable|turn off|drop|delete)\b/i.test(lower);
  const wantsShow = /\b(show|add|enable|turn on|include|insert|restore)\b/i.test(lower);

  for (const target of toggleTargets) {
    if (!target.regex.test(lower)) continue;
    const exists = sections.some((s) => s.type === target.type);
    if (wantsHide && exists) {
      sections = sections.map((s) => (s.type === target.type ? { ...s, enabled: false } : s));
      changes.push(`Hidden ${target.label}`);
      shouldOpenCanvas = true;
    } else if (wantsShow) {
      if (exists) {
        sections = sections.map((s) => (s.type === target.type ? { ...s, enabled: true } : s));
        changes.push(`Shown ${target.label}`);
      } else {
        const created = createSectionFromComponent(target.type);
        if (created) {
          const footerIdx = sections.findIndex((s) => s.type === 'footer');
          if (footerIdx >= 0) sections.splice(footerIdx, 0, created);
          else sections.push(created);
          changes.push(`Added ${target.label} component`);
        }
      }
      shouldOpenCanvas = true;
    }
  }

  // 7. Generic "build my website" trigger
  if (changes.length === 0 && shouldOpenCanvas) {
    sections = sections.map((s) =>
      s.type === 'hero' || s.type === 'product-grid' || s.type === 'header' || s.type === 'footer'
        ? { ...s, enabled: true }
        : s
    );
    if (/\b(build|create|generate|design|make)\b/i.test(lower)) {
      changes.push(`Opened live ${THEME_REGISTRY[themeId]?.name || 'storefront'} preview in Canvas`);
      tips.push(`All ${FERASETU_20_COMPONENTS.length} customizable components are ready inside the Components tab.`);
    }
  }

  return {
    matched: changes.length > 0,
    shouldOpenCanvas,
    changes,
    tips,
    nextState: {
      ...current,
      themeId,
      overrides,
      sections,
    },
  };
}
