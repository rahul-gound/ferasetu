import type { SectionType, StorefrontSection } from '../theme/themeTypes';

export type ComponentPropControl =
  | 'text'
  | 'textarea'
  | 'select'
  | 'boolean'
  | 'number'
  | 'color';

export interface ComponentPropSpec {
  key: string;
  label: string;
  control: ComponentPropControl;
  placeholder?: string;
  options?: Array<{ label: string; value: string }>;
  min?: number;
  max?: number;
}

export type FeraComponentCategory =
  | 'essential'
  | 'merchandising'
  | 'trust'
  | 'conversion'
  | 'story';

export interface FeraStorefrontComponentSpec {
  type: SectionType;
  openUiName: string;
  label: string;
  category: FeraComponentCategory;
  description: string;
  usesProductImage?: boolean;
  variants: Array<{ label: string; value: string }>;
  defaultVariant: string;
  defaultConfig: Record<string, unknown>;
  customizableProps: ComponentPropSpec[];
}

export const MOTION_PRESET_OPTIONS = [
  { label: 'None (Instant)', value: 'none' },
  { label: 'Fade In', value: 'fade-in' },
  { label: 'Slide Up', value: 'slide-up' },
  { label: 'Scale Up', value: 'scale-up' },
  { label: 'Spring Snappy (CSS linear)', value: 'spring-snappy' },
  { label: 'Spring Smooth (CSS linear)', value: 'spring-smooth' },
  { label: 'Spring Gentle (CSS linear)', value: 'spring-gentle' },
  { label: 'Subtle Float', value: 'float' },
];

/**
 * Canonical catalog of 20 customizable FeraSetu UI components supported across
 * FeraStoreCanvas, TemplateRenderer, OpenUI Lang, and FeraSetu AI.
 */
export const FERASETU_20_COMPONENTS: FeraStorefrontComponentSpec[] = [
  {
    type: 'announcement',
    openUiName: 'Announcement',
    label: 'Announcement Bar',
    category: 'essential',
    description: 'Single-line top notice for delivery terms or seasonal store updates.',
    variants: [
      { label: 'Static Center', value: 'static-center' },
      { label: 'Ticker Strip', value: 'ticker' },
      { label: 'Split Promos', value: 'split-promos' },
      { label: 'Minimal', value: 'minimal' },
    ],
    defaultVariant: 'static-center',
    defaultConfig: {
      text: 'Direct from our shop • Free local pickup available',
      animation: 'fade-in',
    },
    customizableProps: [
      { key: 'text', label: 'Announcement text', control: 'text', placeholder: 'e.g. Same-day local delivery' },
      { key: 'bgColor', label: 'Background color', control: 'color' },
      { key: 'textColor', label: 'Text color', control: 'color' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'header',
    openUiName: 'Header',
    label: 'Header & Navigation',
    category: 'essential',
    description: 'Clean flat store header with logo, search bar, account, and cart.',
    variants: [
      { label: 'Commerce', value: 'commerce' },
      { label: 'Editorial', value: 'editorial' },
      { label: 'Minimal', value: 'minimal' },
      { label: 'Bold', value: 'bold' },
      { label: 'Artisan', value: 'artisan' },
    ],
    defaultVariant: 'commerce',
    defaultConfig: { showSearch: true, showAccount: true },
    customizableProps: [
      { key: 'showSearch', label: 'Show search bar', control: 'boolean' },
      { key: 'showAccount', label: 'Show customer account', control: 'boolean' },
    ],
  },
  {
    type: 'hero',
    openUiName: 'Hero',
    label: 'Hero Banner',
    category: 'essential',
    description: 'Opening banner featuring your real uploaded product photo and main CTA.',
    usesProductImage: true,
    variants: [
      { label: 'Product Focused', value: 'product-focused' },
      { label: 'Commerce Banner', value: 'commerce-banner' },
      { label: 'Split Layout', value: 'split' },
      { label: 'Editorial Centered', value: 'editorial' },
      { label: 'Minimal Swiss', value: 'minimal' },
      { label: 'Artisan Story', value: 'artisan-story' },
    ],
    defaultVariant: 'product-focused',
    defaultConfig: {
      eyebrow: 'DIRECT STORE',
      headline: 'Fresh Goods From Our Neighborhood Shop',
      subheadline: 'Order directly with UPI, Cash on Delivery, or WhatsApp — 0% marketplace fee.',
      ctaText: 'Browse Products',
      ctaHref: '#products',
      useRealProductImage: true,
      animation: 'slide-up',
    },
    customizableProps: [
      { key: 'eyebrow', label: 'Short label', control: 'text' },
      { key: 'headline', label: 'Main headline', control: 'text' },
      { key: 'subheadline', label: 'Subtitle', control: 'textarea' },
      { key: 'ctaText', label: 'Button label', control: 'text' },
      { key: 'imageUrl', label: 'Custom hero image URL (optional)', control: 'text', placeholder: 'Leave blank to use real product photo' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'trust-strip',
    openUiName: 'TrustStrip',
    label: 'Trust Badges',
    category: 'essential',
    description: 'Clear delivery, payment, and return reassurance near your catalog.',
    variants: [
      { label: 'Commerce Badges', value: 'commerce-badges' },
      { label: 'Artisan Values', value: 'artisan-values' },
      { label: 'Luxury Guarantee', value: 'luxury-guarantee' },
    ],
    defaultVariant: 'commerce-badges',
    defaultConfig: {
      badge1Title: 'Direct UPI & COD',
      badge1Subtitle: 'Pay safely with 0% extra fee',
      badge2Title: 'Fast Dispatch',
      badge2Subtitle: 'Packed directly at our counter',
      badge3Title: 'Easy Returns',
      badge3Subtitle: 'Straightforward 7-day support',
      animation: 'fade-in',
    },
    customizableProps: [
      { key: 'badge1Title', label: 'Badge 1 title', control: 'text' },
      { key: 'badge1Subtitle', label: 'Badge 1 note', control: 'text' },
      { key: 'badge2Title', label: 'Badge 2 title', control: 'text' },
      { key: 'badge2Subtitle', label: 'Badge 2 note', control: 'text' },
      { key: 'badge3Title', label: 'Badge 3 title', control: 'text' },
      { key: 'badge3Subtitle', label: 'Badge 3 note', control: 'text' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'category-grid',
    openUiName: 'CategoryGrid',
    label: 'Category Shelf',
    category: 'merchandising',
    description: 'Flat category filters or image cards pulled from your real product photos.',
    usesProductImage: true,
    variants: [
      { label: 'Visual Image Cards', value: 'cards' },
      { label: 'Flat Filter Chips', value: 'pills' },
    ],
    defaultVariant: 'cards',
    defaultConfig: {
      title: 'Shop by Shelf',
      columns: 4,
      useRealProductImage: true,
    },
    customizableProps: [
      { key: 'title', label: 'Section title', control: 'text' },
      { key: 'columns', label: 'Columns (desktop)', control: 'number', min: 2, max: 4 },
      { key: 'useRealProductImage', label: 'Use real product images', control: 'boolean' },
    ],
  },
  {
    type: 'collection-tabs',
    openUiName: 'CollectionTabs',
    label: 'Collection Tabs',
    category: 'merchandising',
    description: 'Flat tab wayfinding bar to switch product collections smoothly.',
    variants: [
      { label: 'Underline Tabs', value: 'underline' },
      { label: 'Soft Tint Tabs', value: 'tinted' },
    ],
    defaultVariant: 'underline',
    defaultConfig: {
      title: 'Collections',
      showCounts: true,
    },
    customizableProps: [
      { key: 'title', label: 'Label (optional)', control: 'text' },
      { key: 'showCounts', label: 'Show item counts', control: 'boolean' },
    ],
  },
  {
    type: 'product-grid',
    openUiName: 'ProductGrid',
    label: 'Product Catalog Grid',
    category: 'essential',
    description: 'Live inventory grid displaying real product photos, prices, and WhatsApp CTA.',
    usesProductImage: true,
    variants: [
      { label: 'Clean Retail', value: 'clean' },
      { label: 'Editorial Luxury', value: 'editorial' },
      { label: 'Mono Minimal', value: 'mono' },
      { label: 'Bold Rounded', value: 'bold' },
      { label: 'Artisan Warm', value: 'artisan' },
    ],
    defaultVariant: 'clean',
    defaultConfig: {
      title: 'In Stock Today',
      subtitle: 'Updated straight from our shop inventory.',
      columns: 3,
      showStock: true,
      animation: 'none',
    },
    customizableProps: [
      { key: 'title', label: 'Heading', control: 'text' },
      { key: 'subtitle', label: 'Subtitle', control: 'text' },
      { key: 'columns', label: 'Columns (desktop)', control: 'number', min: 2, max: 4 },
      { key: 'showStock', label: 'Show stock status', control: 'boolean' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'featured-product',
    openUiName: 'FeaturedProduct',
    label: 'Featured Product',
    category: 'merchandising',
    description: 'Spotlight a real product with large photography, MRP anchor, and instant buy.',
    usesProductImage: true,
    variants: [
      { label: 'Spotlight', value: 'spotlight' },
      { label: 'Split Reverse', value: 'split-reverse' },
    ],
    defaultVariant: 'spotlight',
    defaultConfig: {
      eyebrow: 'TOP PICK',
      title: '',
      useRealProductImage: true,
      animation: 'scale-up',
    },
    customizableProps: [
      { key: 'eyebrow', label: 'Badge label', control: 'text' },
      { key: 'title', label: 'Custom title (blank = product name)', control: 'text' },
      { key: 'productId', label: 'Product ID (optional)', control: 'text' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'bento-grid',
    openUiName: 'BentoGrid',
    label: 'Bento Highlights Grid',
    category: 'merchandising',
    description: 'Asymmetric highlight grid powered by your real uploaded product images.',
    usesProductImage: true,
    variants: [
      { label: 'Spotlight Cards', value: 'spotlight' },
      { label: 'Clean Flat', value: 'clean' },
    ],
    defaultVariant: 'spotlight',
    defaultConfig: {
      eyebrow: 'HIGHLIGHTS',
      headline: 'Picked From Our Shelf',
      subheadline: 'Standout products and honest local guarantees.',
      useRealProductImage: true,
      animation: 'slide-up',
    },
    customizableProps: [
      { key: 'eyebrow', label: 'Short badge', control: 'text' },
      { key: 'headline', label: 'Heading', control: 'text' },
      { key: 'subheadline', label: 'Subtitle', control: 'textarea' },
      { key: 'useRealProductImage', label: 'Use real product images', control: 'boolean' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'image-banner',
    openUiName: 'ImageBanner',
    label: 'Promo Image Banner',
    category: 'merchandising',
    description: 'Wide visual campaign banner backed by your real product photo or custom image.',
    usesProductImage: true,
    variants: [
      { label: 'Rounded Card', value: 'rounded' },
      { label: 'Full Bleed', value: 'full' },
    ],
    defaultVariant: 'rounded',
    defaultConfig: {
      headline: 'Direct Prices Every Day',
      subheadline: 'Order online or message us on WhatsApp for quick local pickup.',
      ctaText: 'Shop Now',
      clickAction: 'scroll',
      height: 'medium',
      overlayDarkness: 'medium',
      textAlign: 'center',
      useRealProductImage: true,
      animation: 'scale-up',
    },
    customizableProps: [
      { key: 'headline', label: 'Banner headline', control: 'text' },
      { key: 'subheadline', label: 'Subtitle', control: 'textarea' },
      { key: 'ctaText', label: 'Button label', control: 'text' },
      { key: 'clickAction', label: 'Action on click', control: 'select', options: [
        { label: 'Scroll to products', value: 'scroll' },
        { label: 'Open WhatsApp', value: 'whatsapp' },
        { label: 'Open Cart', value: 'cart' },
        { label: 'Track Order', value: 'track' },
      ] },
      { key: 'height', label: 'Banner height', control: 'select', options: [
        { label: 'Compact', value: 'small' },
        { label: 'Medium', value: 'medium' },
        { label: 'Tall', value: 'large' },
      ] },
      { key: 'overlayDarkness', label: 'Overlay contrast', control: 'select', options: [
        { label: 'Subtle', value: 'subtle' },
        { label: 'Medium', value: 'medium' },
        { label: 'Dark', value: 'dark' },
        { label: 'None', value: 'none' },
      ] },
      { key: 'imageUrl', label: 'Custom image URL (optional)', control: 'text' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'marquee',
    openUiName: 'Marquee',
    label: 'Scrolling Ticker',
    category: 'story',
    description: 'Smooth hardware-accelerated promise strip that pauses on hover.',
    variants: [
      { label: 'Brand Accent', value: 'brand' },
      { label: 'Deep Ink', value: 'dark' },
      { label: 'Subtle', value: 'subtle' },
    ],
    defaultVariant: 'brand',
    defaultConfig: {
      speed: 'normal',
    },
    customizableProps: [
      { key: 'speed', label: 'Scroll speed', control: 'select', options: [
        { label: 'Slow', value: 'slow' },
        { label: 'Normal', value: 'normal' },
        { label: 'Fast', value: 'fast' },
      ] },
    ],
  },
  {
    type: 'stats-strip',
    openUiName: 'StatsStrip',
    label: 'Store Facts Strip',
    category: 'trust',
    description: 'Verified store numbers synced live (items, categories, 0% markup, support).',
    variants: [
      { label: 'Clean Hairlines', value: 'clean' },
      { label: 'Tinted Cards', value: 'cards' },
      { label: 'Deep Navy', value: 'dark' },
    ],
    defaultVariant: 'clean',
    defaultConfig: {
      title: 'Store Snapshot',
      variant: 'clean',
      animation: 'fade-in',
    },
    customizableProps: [
      { key: 'title', label: 'Heading (optional)', control: 'text' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'comparison-table',
    openUiName: 'ComparisonTable',
    label: 'Comparison Table',
    category: 'trust',
    description: 'Clear tabular comparison showing direct store value vs marketplace apps.',
    variants: [
      { label: 'Standard', value: 'clean' },
      { label: 'Compact', value: 'compact' },
    ],
    defaultVariant: 'clean',
    defaultConfig: {
      title: 'Why Buy Direct From Us',
      subtitle: 'Clear comparison with no hidden charges.',
      highlightColumn: 1,
    },
    customizableProps: [
      { key: 'title', label: 'Table heading', control: 'text' },
      { key: 'subtitle', label: 'Subtitle', control: 'text' },
    ],
  },
  {
    type: 'promo-countdown',
    openUiName: 'PromoCountdown',
    label: 'Offer Banner & Deadline',
    category: 'conversion',
    description: 'Honest offer callout with optional real end date (no fake resetting timers).',
    variants: [
      { label: 'Warm Accent', value: 'accent' },
      { label: 'Clean Neutral', value: 'clean' },
      { label: 'Deep Navy', value: 'dark' },
    ],
    defaultVariant: 'accent',
    defaultConfig: {
      badge: 'Store Offer',
      title: 'Seasonal Savings on Select Stock',
      subtitle: 'Direct store pricing applies automatically while stock lasts.',
      ctaText: 'Browse Offers',
      ctaHref: '#products',
      terms: '',
      endDateIso: '',
    },
    customizableProps: [
      { key: 'badge', label: 'Offer badge', control: 'text' },
      { key: 'title', label: 'Offer headline', control: 'text' },
      { key: 'subtitle', label: 'Details', control: 'textarea' },
      { key: 'ctaText', label: 'Button label', control: 'text' },
      { key: 'endDateIso', label: 'Real end date (YYYY-MM-DD)', control: 'text', placeholder: 'Optional real deadline' },
      { key: 'terms', label: 'Short terms', control: 'text' },
    ],
  },
  {
    type: 'brand-story',
    openUiName: 'BrandStory',
    label: 'Store Story & Origin',
    category: 'story',
    description: 'Share who runs the shop and display a real product or store photo.',
    usesProductImage: true,
    variants: [
      { label: 'Split With Image', value: 'split-right-image' },
      { label: 'Centered Quote', value: 'quote-center' },
      { label: 'Heritage Panel', value: 'heritage-story' },
    ],
    defaultVariant: 'split-right-image',
    defaultConfig: {
      eyebrow: 'OUR STORY',
      title: 'Built by Local Hands for Our Community',
      body: 'We stock everyday quality you can trust, priced fairly with direct support on WhatsApp or in person at our counter.',
      useRealProductImage: true,
      animation: 'slide-up',
    },
    customizableProps: [
      { key: 'eyebrow', label: 'Label', control: 'text' },
      { key: 'title', label: 'Heading', control: 'text' },
      { key: 'body', label: 'Story text', control: 'textarea' },
      { key: 'quote', label: 'Optional pull quote', control: 'textarea' },
      { key: 'author', label: 'Quote author', control: 'text' },
      { key: 'imageUrl', label: 'Custom store photo URL (optional)', control: 'text' },
      { key: 'animation', label: 'Motion preset', control: 'select', options: MOTION_PRESET_OPTIONS },
    ],
  },
  {
    type: 'testimonials',
    openUiName: 'Testimonials',
    label: 'Customer Reviews',
    category: 'trust',
    description: 'Shows only real verified customer quotes you add (auto-hides when empty).',
    variants: [
      { label: 'Verified Buyer Feed', value: 'verified-buyer-feed' },
    ],
    defaultVariant: 'verified-buyer-feed',
    defaultConfig: {
      title: 'Customer Experiences',
      items: [],
    },
    customizableProps: [
      { key: 'title', label: 'Section heading', control: 'text' },
    ],
  },
  {
    type: 'faq',
    openUiName: 'FAQ',
    label: 'FAQ Accordion',
    category: 'essential',
    description: 'Smooth accordion answering pickup, shipping, payment, and return questions.',
    variants: [
      { label: 'Smooth Accordion', value: 'accordion' },
      { label: 'Two-Column Grid', value: 'two-column' },
    ],
    defaultVariant: 'accordion',
    defaultConfig: {
      title: 'Frequently Asked Questions',
      q1: 'How fast do you deliver locally?',
      a1: 'Most local orders are packed same day and delivered within 24 hours.',
      q2: 'Which payment methods do you accept?',
      a2: 'We accept UPI, Cash on Delivery, cards, and direct WhatsApp orders.',
    },
    customizableProps: [
      { key: 'title', label: 'Section title', control: 'text' },
      { key: 'q1', label: 'Question 1', control: 'text' },
      { key: 'a1', label: 'Answer 1', control: 'textarea' },
      { key: 'q2', label: 'Question 2', control: 'text' },
      { key: 'a2', label: 'Answer 2', control: 'textarea' },
    ],
  },
  {
    type: 'newsletter',
    openUiName: 'Newsletter',
    label: 'Restock Updates Signup',
    category: 'conversion',
    description: 'Simple signup strip for restock notices and new product drops.',
    variants: [
      { label: 'Clean Inline', value: 'clean' },
      { label: 'Card Surface', value: 'card' },
    ],
    defaultVariant: 'clean',
    defaultConfig: {
      title: 'Get restock updates',
      subtitle: 'Occasional messages when fresh stock arrives. Zero spam.',
      buttonText: 'Subscribe',
    },
    customizableProps: [
      { key: 'title', label: 'Heading', control: 'text' },
      { key: 'subtitle', label: 'Subtitle', control: 'text' },
      { key: 'buttonText', label: 'Button label', control: 'text' },
    ],
  },
  {
    type: 'quick-order-bar',
    openUiName: 'QuickOrderBar',
    label: 'Quick Order Bar',
    category: 'conversion',
    description: 'Thumb-friendly mobile bar for instant WhatsApp ordering and cart access.',
    variants: [
      { label: 'Clean White', value: 'clean' },
      { label: 'Brand Color', value: 'brand' },
    ],
    defaultVariant: 'clean',
    defaultConfig: {
      label: 'Ready to order direct?',
      whatsappText: 'Order on WhatsApp',
      showCartButton: true,
      position: 'inline',
    },
    customizableProps: [
      { key: 'label', label: 'Bar headline', control: 'text' },
      { key: 'whatsappText', label: 'WhatsApp button label', control: 'text' },
      { key: 'showCartButton', label: 'Show bag button', control: 'boolean' },
      { key: 'position', label: 'Bar placement', control: 'select', options: [
        { label: 'Inline section', value: 'inline' },
        { label: 'Sticky bottom bar', value: 'sticky' },
      ] },
    ],
  },
  {
    type: 'footer',
    openUiName: 'Footer',
    label: 'Store Footer',
    category: 'essential',
    description: 'Contact details, opening hours, WhatsApp link, and clear policies.',
    variants: [
      { label: 'Commerce', value: 'commerce' },
      { label: 'Editorial', value: 'editorial' },
      { label: 'Minimal', value: 'minimal' },
      { label: 'Bold', value: 'bold' },
      { label: 'Artisan', value: 'artisan' },
    ],
    defaultVariant: 'commerce',
    defaultConfig: {
      tagline: 'Independent local store, direct to your door.',
    },
    customizableProps: [
      { key: 'tagline', label: 'Store tagline', control: 'text' },
    ],
  },
];

export const FERASETU_COMPONENT_MAP: Record<string, FeraStorefrontComponentSpec> =
  Object.fromEntries(FERASETU_20_COMPONENTS.map((c) => [c.type, c]));

export const FERASETU_OPENUI_NAME_MAP: Record<string, FeraStorefrontComponentSpec> =
  Object.fromEntries(FERASETU_20_COMPONENTS.map((c) => [c.openUiName.toLowerCase(), c]));

export function getFeraComponentSpec(typeOrOpenUiName: string): FeraStorefrontComponentSpec | undefined {
  const key = String(typeOrOpenUiName || '').trim();
  return (
    FERASETU_COMPONENT_MAP[key] ||
    FERASETU_OPENUI_NAME_MAP[key.toLowerCase()]
  );
}

/**
 * Instantiate a brand-new customizable StorefrontSection from any of the 20 specs.
 */
export function createSectionFromComponent(
  typeOrOpenUiName: string,
  overridesConfig: Record<string, unknown> = {},
  variant?: string
): StorefrontSection | null {
  const spec = getFeraComponentSpec(typeOrOpenUiName);
  if (!spec) return null;
  const id = `${spec.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    type: spec.type,
    label: spec.label,
    variant: variant || spec.defaultVariant,
    enabled: true,
    config: {
      ...spec.defaultConfig,
      ...overridesConfig,
    },
  };
}
