// =============================================================================
// FeraSetu AI — Storefront Component, Theme & Icon Library Registry
// Gives FeraSetu AI grounded knowledge of the exact real themes, sections,
// color palettes, and Lucide icons available inside FeraStoreCanvas.
// =============================================================================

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
  sections: [
    { type: 'announcement', label: 'Announcement Bar', purpose: 'Top promo strip (e.g. Free delivery / 0% fee)' },
    { type: 'header', label: 'Header & Navigation', purpose: 'Shop logo, search, cart & links' },
    { type: 'hero', label: 'Hero Banner', purpose: 'Main headline, photo & primary Shop Now CTA' },
    { type: 'trust-strip', label: 'Trust Badges', purpose: 'Genuine product, fast pickup, direct UPI badges' },
    { type: 'category-grid', label: 'Category Grid', purpose: 'Visual aisle/category navigation cards' },
    { type: 'product-grid', label: 'Product Catalog', purpose: 'Main shoppable grid synced with live stock' },
    { type: 'featured-product', label: 'Featured Item', purpose: 'Spotlight one bestseller or bundle' },
    { type: 'bento-grid', label: 'Bento Highlights', purpose: 'Modern asymmetric highlight grid' },
    { type: 'marquee', label: 'Scrolling Ticker', purpose: 'Brand promises or category ticker strip' },
    { type: 'image-banner', label: 'Promo Image Banner', purpose: 'Seasonal sale or store photo callout' },
    { type: 'brand-story', label: 'Store Story', purpose: 'Your shop history and local promise' },
    { type: 'testimonials', label: 'Customer Reviews', purpose: 'Verified customer quotes (never fake ones)' },
    { type: 'faq', label: 'Common Questions', purpose: 'Pickup, delivery, returns & payment FAQs' },
    { type: 'newsletter', label: 'Updates Signup', purpose: 'Optional launch/restock updates form' },
    { type: 'footer', label: 'Footer', purpose: 'Address, phone, hours, WhatsApp & policies' },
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
 * Determine if the user is asking to design/build a website.
 */
export function isWebsiteDesignIntent(message = '') {
  return /\b(website|storefront|landing page|build (my |a )?(store|shop|site)|design (my |a )?(store|shop|site)|redesign|layout|theme|template|hero|headline|banner|section|canvas|color|colour|icon|icons|component|components|button)\b/i.test(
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

  const hasSpecificTheme = /\b(retail|kirana|market|grocery|atelier|luxury|boutique|mono|minimal|bold|artisan|dine|bakery|cafe|electronic|home|studio|gym|fitness)\b/i.test(text);
  const hasSpecificColor = /\b(blue|orange|saffron|navy|dark|black|green|emerald|red|rose|pink|indigo|violet|purple|gold)\b/i.test(text);
  const hasSpecificEdit = /\b(headline|hide|show|add section|remove section|rounded|sharp|compact|spacious)\b/i.test(text);

  return !(hasSpecificTheme && (hasSpecificColor || hasSpecificEdit));
}

export function buildDesignLibraryPromptBlock(vagueRequest = false) {
  const themeList = STOREFRONT_DESIGN_LIBRARY.themes
    .map((t) => `${t.id} (${t.name}: ${t.bestFor})`)
    .join('; ');
  const sectionList = STOREFRONT_DESIGN_LIBRARY.sections
    .map((s) => `${s.type} (${s.label})`)
    .join(', ');
  const colorList = STOREFRONT_DESIGN_LIBRARY.colors
    .map((c) => `${c.name} ${c.hex}`)
    .join(', ');
  const iconList = STOREFRONT_DESIGN_LIBRARY.icons.join(', ');

  return `
FERASETU DESIGN & COMPONENT LIBRARY (use ONLY these real options):
- Themes: ${themeList}
- Sections/Components: ${sectionList}
- Approved Brand Colors: ${colorList}
- Lucide Icons (strokeWidth 1.75): ${iconList}
- Quality Rules: Never invent fake reviews/ratings. Keep high contrast, generous spacing, 48px mobile tap targets, and clean flat navigation. Remember FeraSetu works great for BOTH offline walk-in counter orders and online/WhatsApp orders.
${vagueRequest ? `
IMPORTANT — ASK SIMPLE DISCOVERY QUESTIONS FIRST:
The merchant gave a broad website request. Suggest a smart starting layout, then ask 3–4 short, plain-language questions so they can tell you exactly what they want:
1. What kind of look fits your shop best? (e.g. Clean Retail, Grocery Market, Luxury Boutique, Handmade Artisan, Bakery/Cafe, Electronics)
2. Which main color do you like? (Blue, Saffron Orange, Green, Navy, or Crimson)
3. Which extra sections should we include? (Trust Badges, Store Story, FAQ, WhatsApp Banner, Customer Reviews)
4. What short headline should shoppers see first at the top?` : ''}`.trim();
}
