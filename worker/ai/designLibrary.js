// =============================================================================
// FeraSetu AI — Storefront 20-Component Library, Theme & TokenEconomizer Bridge
// Grounded registry of the exact 11 themes, 20 customizable UI components,
// colors, and Lucide icons rendered inside FeraStoreCanvas & TemplateRenderer.
// =============================================================================

import { buildEconomizedDesignContext } from './tokenEconomizer.js';

export const STOREFRONT_DESIGN_LIBRARY = {
  themes: [
    { id: 'retail', name: 'Retail Storefront', bestFor: 'Kirana, local shops, general retail' },
    { id: 'market', name: 'Market Retail', bestFor: 'Grocery, supermarkets, fresh produce' },
    { id: 'atelier', name: 'Atelier Luxury', bestFor: 'Fashion, jewellery, boutiques, beauty' },
    { id: 'mono', name: 'Mono Minimalist', bestFor: 'Design goods, modern apparel, studio brands' },
    { id: 'bold', name: 'Bold Rounded', bestFor: 'Streetwear, youthful brands, gifts' },
    { id: 'artisan', name: 'Artisan Craft', bestFor: 'Handmade goods, handloom, pottery, decor' },
    { id: 'dine', name: 'Dine & Bakery', bestFor: 'Cafes, bakeries, sweets, mithai, food' },
    { id: 'electronic', name: 'Electronics', bestFor: 'Mobiles, gadgets, accessories, appliances' },
    { id: 'home', name: 'Home & Living', bestFor: 'Furniture, home decor, interiors' },
    { id: 'studio', name: 'Studio / Service', bestFor: 'Coaching, yoga, salons, consulting' },
    { id: 'gym', name: 'Athletic Club', bestFor: 'Fitness, sports gear, supplements' },
  ],
  // 20 customizable FeraSetu storefront UI components (aligned 1:1 with frontend/src/storefront/library/ferasetuComponents.ts)
  sections: [
    { type: 'announcement', openUiName: 'Announcement', category: 'essential', label: 'Announcement Bar', purpose: 'Top promo or delivery strip', variants: ['ticker', 'static-center', 'split-promos', 'minimal'], props: ['text', 'variant', 'bgColor', 'textColor', 'motion'], keywords: ['announcement', 'top bar', 'promo', 'notice', 'delivery bar'] },
    { type: 'header', openUiName: 'Header', category: 'essential', label: 'Header & Navigation', purpose: 'Logo, search, cart & flat nav links', variants: ['commerce', 'editorial', 'minimal', 'bold', 'artisan', 'athletic'], props: ['variant', 'showSearch', 'showAccount', 'showWhatsApp'], keywords: ['header', 'navbar', 'menu', 'search', 'logo'] },
    { type: 'hero', openUiName: 'Hero', category: 'essential', label: 'Hero Banner', purpose: 'Main headline, real product image & CTA', variants: ['product-focused', 'split', 'editorial', 'commerce-banner', 'minimal', 'artisan-story', 'athletic'], props: ['headline', 'subheadline', 'eyebrow', 'ctaText', 'variant', 'useRealProductImage', 'motion'], usesProductImage: true, keywords: ['hero', 'banner', 'headline', 'top', 'opening', 'landing'] },
    { type: 'trust-strip', openUiName: 'TrustStrip', category: 'essential', label: 'Trust Badges', purpose: 'Direct UPI, dispatch & return reassurance', variants: ['commerce-badges', 'artisan-values', 'luxury-guarantee'], props: ['variant', 'badge1Title', 'badge1Subtitle', 'badge2Title', 'badge2Subtitle', 'badge3Title', 'badge3Subtitle', 'motion'], keywords: ['trust', 'guarantee', 'badges', 'upi', 'cod', 'returns', 'safe'] },
    { type: 'category-grid', openUiName: 'CategoryGrid', category: 'merchandising', label: 'Category Shelf', purpose: 'Category pills or visual cards with real product images', variants: ['pills', 'cards'], props: ['title', 'variant', 'columns', 'useRealProductImage'], usesProductImage: true, keywords: ['category', 'categories', 'aisle', 'shelf', 'browse'] },
    { type: 'collection-tabs', openUiName: 'CollectionTabs', category: 'merchandising', label: 'Collection Tabs', purpose: 'Flat tab wayfinding to filter catalog instantly', variants: ['underline', 'tinted'], props: ['title', 'variant', 'showCounts', 'defaultCategory'], keywords: ['tabs', 'filter', 'collection', 'switch', 'sort'] },
    { type: 'product-grid', openUiName: 'ProductGrid', category: 'essential', label: 'Product Catalog Grid', purpose: 'Main shoppable grid synced with live stock & photos', variants: ['clean', 'editorial', 'mono', 'bold', 'artisan'], props: ['title', 'subtitle', 'variant', 'columns', 'showStock', 'motion'], usesProductImage: true, keywords: ['products', 'catalog', 'grid', 'items', 'shop', 'list'] },
    { type: 'featured-product', openUiName: 'FeaturedProduct', category: 'merchandising', label: 'Featured Product Spotlight', purpose: 'Spotlight one real bestseller with MRP anchor & WhatsApp CTA', variants: ['spotlight', 'split-reverse'], props: ['eyebrow', 'title', 'productId', 'useRealProductImage', 'motion'], usesProductImage: true, keywords: ['featured', 'spotlight', 'bestseller', 'highlight', 'single product'] },
    { type: 'bento-grid', openUiName: 'BentoGrid', category: 'merchandising', label: 'Bento Highlights Grid', purpose: 'Asymmetric highlight grid using real uploaded product photos', variants: ['spotlight', 'clean'], props: ['eyebrow', 'headline', 'subheadline', 'useRealProductImage', 'cards', 'motion'], usesProductImage: true, keywords: ['bento', 'highlight', 'showcase', 'asymmetric', 'modern grid'] },
    { type: 'image-banner', openUiName: 'ImageBanner', category: 'merchandising', label: 'Promo Image Banner', purpose: 'Seasonal sale or store photo callout using real media', variants: ['full', 'rounded'], props: ['headline', 'subheadline', 'ctaText', 'clickAction', 'height', 'overlayDarkness', 'textAlign', 'useRealProductImage', 'motion'], usesProductImage: true, keywords: ['promo', 'sale banner', 'image banner', 'photo banner', 'campaign'] },
    { type: 'marquee', openUiName: 'Marquee', category: 'social', label: 'Scrolling Ticker', purpose: 'Smooth GPU-accelerated store promise ticker', variants: ['dark', 'brand', 'subtle'], props: ['items', 'speed', 'variant'], keywords: ['marquee', 'ticker', 'scroll strip', 'ribbon'] },
    { type: 'stats-strip', openUiName: 'StatsStrip', category: 'trust', label: 'Store Facts Strip', purpose: 'Verified live facts (catalog count, categories, 0% fee, dispatch)', variants: ['clean', 'cards', 'dark'], props: ['title', 'variant', 'items', 'motion'], keywords: ['stats', 'facts', 'numbers', 'proof', 'highlights'] },
    { type: 'comparison-table', openUiName: 'ComparisonTable', category: 'trust', label: 'Comparison Table', purpose: 'Tabular comparison of direct store value, sizes, or plans', variants: ['clean', 'compact'], props: ['title', 'subtitle', 'columns', 'rows', 'highlightColumn'], keywords: ['compare', 'comparison', 'table', 'versus', 'plans', 'specs', 'size'] },
    { type: 'promo-countdown', openUiName: 'PromoCountdown', category: 'conversion', label: 'Offer Banner & Deadline', purpose: 'Honest offer highlight with real merchant-entered date & terms', variants: ['accent', 'clean', 'dark'], props: ['badge', 'title', 'subtitle', 'ctaText', 'endDateIso', 'terms', 'variant'], keywords: ['offer', 'countdown', 'deal', 'sale', 'deadline', 'festival', 'discount'] },
    { type: 'brand-story', openUiName: 'BrandStory', category: 'story', label: 'Store Story & Origin', purpose: 'Your shop history, promise, and real store photo', variants: ['split-right-image', 'quote-center', 'heritage-story'], props: ['eyebrow', 'title', 'body', 'quote', 'author', 'variant', 'useRealProductImage', 'motion'], usesProductImage: true, keywords: ['story', 'about', 'origin', 'heritage', 'founder'] },
    { type: 'testimonials', openUiName: 'Testimonials', category: 'trust', label: 'Customer Reviews', purpose: 'Verified customer quotes only (hides automatically if empty)', variants: ['verified-buyer-feed'], props: ['title', 'items'], keywords: ['reviews', 'testimonials', 'feedback', 'quotes'] },
    { type: 'faq', openUiName: 'FAQ', category: 'essential', label: 'FAQ Accordion', purpose: 'Customizable pickup, delivery, returns & payment answers', variants: ['accordion', 'two-column'], props: ['title', 'items', 'variant'], keywords: ['faq', 'questions', 'delivery', 'returns', 'help', 'accordion'] },
    { type: 'newsletter', openUiName: 'Newsletter', category: 'conversion', label: 'Restock Updates Signup', purpose: 'Optional launch or restock alerts form', variants: ['clean', 'card'], props: ['title', 'subtitle', 'buttonText', 'placeholder', 'variant'], keywords: ['newsletter', 'signup', 'subscribe', 'updates', 'restock'] },
    { type: 'quick-order-bar', openUiName: 'QuickOrderBar', category: 'conversion', label: 'Quick Order Bar', purpose: 'Mobile thumb-zone WhatsApp & cart action bar (Fitts Law)', variants: ['clean', 'brand'], props: ['label', 'whatsappText', 'showCartButton', 'position', 'variant'], keywords: ['quick order', 'whatsapp bar', 'sticky', 'mobile bar', 'cta bar', 'thumb'] },
    { type: 'footer', openUiName: 'Footer', category: 'essential', label: 'Store Footer', purpose: 'Address, phone, hours, WhatsApp & store policies', variants: ['commerce', 'editorial', 'minimal', 'bold', 'artisan', 'athletic'], props: ['variant', 'tagline', 'showHours', 'showAddress'], keywords: ['footer', 'contact', 'hours', 'address', 'bottom'] },
  ],
  colors: [
    { name: 'Sovereign Blue', hex: '#0052FF' },
    { name: 'Saffron Orange', hex: '#EA580C' },
    { name: 'Deep Navy', hex: '#091124' },
    { name: 'Emerald Green', hex: '#059669' },
    { name: 'Crimson Rose', hex: '#E11D48' },
    { name: 'Indigo Slate', hex: '#4338CA' },
  ],
  icons: [
    'ShoppingBag', 'Store', 'Truck', 'ShieldCheck', 'CreditCard', 'Smartphone',
    'MessageCircle', 'Phone', 'MapPin', 'Clock', 'Star', 'CheckCircle2',
    'Package', 'Tag', 'Percent', 'Gift', 'Heart', 'Award', 'Lock', 'Headphones',
    'Sparkles', 'Search', 'Layers', 'Palette', 'Wallet', 'QrCode',
  ],
};

/**
 * Determine if the user is asking to design, build, fix, or redesign a website.
 */
export function isWebsiteDesignIntent(message = '') {
  return /\b(website|storefront|landing page|build (my |a )?(store|shop|site)|design (my |a )?(store|shop|site)|redesign|uncook|improve (my |the )?(ui|design|template)|template is bad|looks? (bad|ugly|boring|generic)|layout|theme|template|hero|headline|banner|section|canvas|color|colour|icon|icons|component|components|button|openui|motion|animat|spring|bouncy|motionscore|jank|stagger|bento|faq|tabs|marquee|countdown|comparison|quick order|stats)\b/i.test(
    String(message || '')
  );
}

/**
 * Determine if a website design request is broad/vague (no specific theme, color, or sections named yet),
 * so FeraSetu AI should ask simple, plain-language discovery questions first.
 */
export function isVagueWebsiteRequest(message = '') {
  const text = String(message || '').trim();
  if (!/\b(build|create|make|design|redesign|setup|set up|new)\b/i.test(text)) return false;
  if (!/\b(website|storefront|site|shop design|store design|online store|page)\b/i.test(text)) return false;
  // Don't stall with questions if user says template is bad / fix / uncook
  if (/\b(bad|ugly|boring|generic|fix|uncook|improve)\b/i.test(text)) return false;

  const hasSpecificTheme = /\b(retail|kirana|market|grocery|atelier|luxury|boutique|mono|minimal|bold|artisan|dine|bakery|cafe|electronic|home|studio|gym|fitness)\b/i.test(text);
  const hasSpecificColor = /\b(blue|orange|saffron|navy|dark|black|green|emerald|red|rose|pink|indigo|violet|purple|gold)\b/i.test(text);
  const hasSpecificEdit = /\b(headline|hide|show|add section|remove section|rounded|sharp|compact|spacious|component|bento|tabs|comparison|countdown|quick order)\b/i.test(text);

  return !(hasSpecificTheme && (hasSpecificColor || hasSpecificEdit));
}

/**
 * Build the token-economized design prompt block + structured telemetry.
 */
export function buildEconomizedDesignPrompt({
  message = '',
  conversationHistory = [],
  vagueRequest = false,
} = {}) {
  return buildEconomizedDesignContext({
    message,
    conversationHistory,
    themes: STOREFRONT_DESIGN_LIBRARY.themes,
    components: STOREFRONT_DESIGN_LIBRARY.sections,
    colors: STOREFRONT_DESIGN_LIBRARY.colors,
    icons: STOREFRONT_DESIGN_LIBRARY.icons,
    vagueRequest,
  });
}

/**
 * Backward-compatible string helper used by existing callers/tests.
 */
export function buildDesignLibraryPromptBlock(vagueRequest = false, message = '', conversationHistory = []) {
  return buildEconomizedDesignPrompt({
    message: message || 'build my website storefront template',
    conversationHistory,
    vagueRequest,
  }).promptBlock;
}
