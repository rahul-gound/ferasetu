/**
 * Cloudflare Pages Middleware for Edge SEO & Social Preview Pre-rendering.
 * Uses Cloudflare Pages' native HTMLRewriter to rewrite <head> meta tags and
 * JSON-LD structured data at the edge for non-JS crawlers, Googlebot, and social scrapers,
 * while ensuring static assets (sitemap.xml, robots.txt, llms.txt, images) pass untouched with correct MIME types.
 */

interface RouteMeta {
  title: string;
  description: string;
  canonical: string;
  faqs?: { q: string; a: string }[];
}

const BASE_URL = 'https://ferasetu.com';

const ROUTE_REGISTRY: Record<string, RouteMeta> = {
  '/': {
    title: 'FeraSetu — Offline & Online Store (0% Commission)',
    description:
      'Built for physical stores to manage offline counter sales, online orders, and WhatsApp checkout. Accept UPI, Razorpay, or Stripe with 0% commission.',
    canonical: `${BASE_URL}/`,
  },
  '/pricing': {
    title: 'Pricing — ₹0 Free Plan & 0% Commission | FeraSetu',
    description:
      'Start for ₹0 with 25 products, or upgrade to Pro (₹399/mo) or Business (₹999/mo). 0% FeraSetu platform commission and no hidden fees.',
    canonical: `${BASE_URL}/pricing/`,
  },
  '/compare': {
    title: 'Compare E-Commerce Platforms | FeraSetu',
    description:
      'Compare FeraSetu vs Shopify, WooCommerce, BigCommerce, Dukaan, Wix, and marketplaces. 0% platform commission and direct bank payouts.',
    canonical: `${BASE_URL}/compare/`,
  },
  '/compare/shopify-alternative': {
    title: 'Shopify Alternative — 0% Commission | FeraSetu',
    description:
      'Compare FeraSetu vs Shopify. 0% platform commission, direct bank settlement, native WhatsApp cart checkout, and zero 3rd-party transaction penalties.',
    canonical: `${BASE_URL}/compare/shopify-alternative/`,
    faqs: [
      {
        q: 'Does FeraSetu charge transaction commissions like Shopify?',
        a: 'No. FeraSetu has an absolute 0% platform transaction commission policy. While Shopify charges up to 2% when using non-Shopify payment gateways, FeraSetu charges ₹0.',
      },
      {
        q: 'Can I connect my existing custom domain (e.g. mybrand.com)?',
        a: 'Yes. On FeraSetu Pro (₹399/mo) and Business (₹999/mo) plans, you can connect your existing domain with automated Cloudflare SSL.',
      },
    ],
  },
  '/compare/woocommerce-alternative': {
    title: 'WooCommerce Alternative — 0% Fee | FeraSetu',
    description:
      'Compare FeraSetu vs WooCommerce. Eliminate server crashes, plugin updates, database bloat, and costly VPS maintenance with managed edge commerce.',
    canonical: `${BASE_URL}/compare/woocommerce-alternative/`,
    faqs: [
      {
        q: 'Why should I switch from WooCommerce to FeraSetu if WooCommerce is free?',
        a: 'While WooCommerce is free software, the real cost of hosting, SSL, caching, security plugins, and developer upkeep often exceeds ₹3,000–₹10,000/month. FeraSetu eliminates all maintenance with managed edge performance.',
      },
    ],
  },
  '/compare/bigcommerce-alternative': {
    title: 'BigCommerce Alternative — 0% Fee | FeraSetu',
    description:
      'Compare FeraSetu vs BigCommerce. Avoid forced annual revenue tier upgrades and enterprise bloat with 0% commission commerce starting at ₹0.',
    canonical: `${BASE_URL}/compare/bigcommerce-alternative/`,
  },
  '/compare/dukaan-alternative': {
    title: 'Dukaan Alternative — 0% Commission | FeraSetu',
    description:
      'Compare FeraSetu vs Dukaan. Enjoy 100% data ownership, 0% platform commission, direct bank settlement, and custom domains with zero hidden fees.',
    canonical: `${BASE_URL}/compare/dukaan-alternative/`,
  },
  '/compare/wix-squarespace-alternative': {
    title: 'Wix & Squarespace Alternative | FeraSetu',
    description:
      'Compare FeraSetu vs Wix and Squarespace. Fast mobile edge speed, native WhatsApp ordering, and 0% commission commerce built for real shops.',
    canonical: `${BASE_URL}/compare/wix-squarespace-alternative/`,
  },
  '/compare/marketplace-alternative': {
    title: 'Marketplace Alternative — 0% Fee | FeraSetu',
    description:
      'Compare FeraSetu vs online marketplaces. Keep 100% customer revenue, own buyer contact details, and stop paying 15-30% commissions on sales.',
    canonical: `${BASE_URL}/compare/marketplace-alternative/`,
    faqs: [
      {
        q: 'Does FeraSetu take commission on orders like Amazon or Flipkart?',
        a: 'No. FeraSetu has an absolute 0% platform transaction commission policy. While marketplaces take 15% to 30%, FeraSetu charges ₹0 commission on all sales.',
      },
      {
        q: 'Do I get access to customer phone numbers and addresses?',
        a: 'Yes. On FeraSetu, customer records are 100% unmasked and owned by the merchant, allowing direct WhatsApp and customer support relationships.',
      },
    ],
  },
  '/docs': {
    title: 'Docs & Merchant Help Center | FeraSetu',
    description:
      'Official FeraSetu docs and guides for independent merchants: setup, offline billing, WhatsApp orders, UPI, Razorpay, Stripe, and custom domains.',
    canonical: `${BASE_URL}/docs/`,
  },
  '/docs/quickstart': {
    title: 'Store Setup in 2 Minutes — Docs | FeraSetu',
    description:
      'Step-by-step walkthrough to register your merchant account, claim your free ferasetu.store link, add stock, and start taking customer orders.',
    canonical: `${BASE_URL}/docs/quickstart/`,
  },
  '/docs/whatsapp-ordering': {
    title: 'WhatsApp 1-Click Checkout — Docs | FeraSetu',
    description:
      'Turn WhatsApp chats into direct sales. Learn how the persistent bottom cart bar formats orders and sends them straight to your WhatsApp chat.',
    canonical: `${BASE_URL}/docs/whatsapp-ordering/`,
  },
  '/docs/payments-zero-commission': {
    title: 'UPI, Razorpay & Stripe (0% Fee) — Docs | FeraSetu',
    description:
      'Keep 100% of your revenue. Set up direct UPI IDs, Razorpay for India, Stripe for international cards, or Cash / Counter Pay with 0% fee.',
    canonical: `${BASE_URL}/docs/payments-zero-commission/`,
  },
  '/docs/custom-domains': {
    title: 'Custom Domains & DNS Sync — Docs | FeraSetu',
    description:
      'Connect your own domain name (mystore.com) with automated Cloudflare edge SSL, Domain Connect v2, and fast global routing on ferasetu.store.',
    canonical: `${BASE_URL}/docs/custom-domains/`,
  },
  '/docs/inventory-locations': {
    title: 'Inventory & SKU Register — Docs | FeraSetu',
    description:
      'Sync inventory across offline retail counters and online storefronts. Prevent out-of-stock orders, import CSV catalogs, and track variants.',
    canonical: `${BASE_URL}/docs/inventory-locations/`,
  },
  '/docs/orders-delivery-otp': {
    title: 'Orders, OTP & GST Invoices — Docs | FeraSetu',
    description:
      'Handle walk-in counter bills and online orders from checkout to handover. Verify with 4-digit delivery OTPs and download GST PDF invoices.',
    canonical: `${BASE_URL}/docs/orders-delivery-otp/`,
  },
  '/docs/ferasetu-ai-copilot': {
    title: 'FeraSetu AI Copilot Guide — Docs | FeraSetu',
    description:
      'See how FeraSetu AI Copilot helps merchants with catalog-grounded actions, word-by-word replies, decimal credit billing, and 48 languages.',
    canonical: `${BASE_URL}/docs/ferasetu-ai-copilot/`,
  },
  '/docs/developer-api': {
    title: 'REST API, Webhooks & POS — Docs | FeraSetu',
    description:
      'API documentation for developers and hardware integrators. Query catalogs, ingest orders, register webhooks, and pair ESC/POS printers.',
    canonical: `${BASE_URL}/docs/developer-api/`,
  },
  '/docs/faq': {
    title: 'FeraSetu Architecture & FAQs — Docs | FeraSetu',
    description:
      'Authoritative answers to the 12 core questions about FeraSetu: architecture, 0% commission, offline+online sync, data ownership, and limits.',
    canonical: `${BASE_URL}/docs/faq/`,
    faqs: [
      {
        q: 'What is FeraSetu?',
        a: 'FeraSetu is digital commerce infrastructure built for physical stores and independent shopkeepers to manage offline counter sales, online orders, and WhatsApp checkout with 0% platform commission.',
      },
      {
        q: 'How does FeraSetu differ from online marketplaces?',
        a: 'FeraSetu is not a marketplace. Merchants own 100% of their customer data, pay 0% commission, and operate under their own brand and custom domain.',
      },
      {
        q: 'What does 0% platform commission actually mean?',
        a: 'FeraSetu takes ₹0 cut of merchant sales revenue across all tiers. Merchants only pay standard acquiring fees directly to payment gateways like Razorpay, Cashfree, or Stripe, or 0% on direct UPI and cash.',
      },
    ],
  },
  '/community': {
    title: 'Shopkeeper Community & Updates | FeraSetu',
    description:
      'Ask fellow shopkeepers, vote on feature ideas, share setup tips, and read FeraSetu product announcements in your preferred language.',
    canonical: `${BASE_URL}/community/`,
  },
  '/online-dukaan-banaye': {
    title: 'Online Dukaan Kaise Banaye — Guide | FeraSetu',
    description:
      'Apni dukaan ki online website 4 aasan steps me banayein. Subdomain claim karein, products add karein, WhatsApp orders paayein. Free me shuru karein.',
    canonical: `${BASE_URL}/online-dukaan-banaye/`,
  },
  '/kirana-store-online': {
    title: 'Kirana Store Online Kaise Banaye | FeraSetu',
    description:
      'Apne kirana store ko FeraSetu par online le jayein. 25 products free, WhatsApp cart orders, direct UPI payments, aur 0% platform commission.',
    canonical: `${BASE_URL}/kirana-store-online/`,
  },
  '/free-online-store': {
    title: 'Free Online Store Kaise Banaye — ₹0 | FeraSetu',
    description:
      'FeraSetu par ₹0 me apna online store shuru karein. 25 products, WhatsApp cart checkout, UPI payments, aur 0% commission. No credit card required.',
    canonical: `${BASE_URL}/free-online-store/`,
  },
  '/shopify-alternative-india': {
    title: 'Shopify Alternative India — 0% Fee | FeraSetu',
    description:
      'Compare FeraSetu vs Shopify on ₹0 pricing, 0% sales commission, direct UPI payments, and built-in WhatsApp customer orders in India.',
    canonical: `${BASE_URL}/shopify-alternative-india/`,
  },
  '/terms': {
    title: 'Terms of Service | FeraSetu',
    description:
      'Rights and responsibilities for merchants using FeraSetu software, including storefronts, orders, billing, and data ownership.',
    canonical: `${BASE_URL}/terms/`,
  },
  '/privacy': {
    title: 'Privacy Policy | FeraSetu',
    description:
      'Learn how FeraSetu collects, uses, protects, and manages personal data when you use FeraSetu services with transparency and security.',
    canonical: `${BASE_URL}/privacy/`,
  },
};

const STATIC_EXTENSIONS = new Set([
  'xml',
  'txt',
  'json',
  'webmanifest',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'svg',
  'ico',
  'woff',
  'woff2',
  'ttf',
  'eot',
  'css',
  'js',
  'mjs',
  'map',
]);

interface EventContext {
  request: Request & {
    cf?: {
      country?: string;
      region?: string;
      regionCode?: string;
      city?: string;
    };
  };
  next: () => Promise<Response>;
}

const WORKER_GEO_URL = 'https://ferasetu.singhantima203.workers.dev/api/geo';
const EU_COUNTRY_SET = new Set([
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI',
  'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
]);

function resolveEdgeMarket(countryCode?: string | null): 'IN' | 'UK' | 'US' | 'EU' | 'GLOBAL' {
  const code = String(countryCode || '').toUpperCase().trim();
  if (code === 'IN') return 'IN';
  if (code === 'GB' || code === 'UK') return 'UK';
  if (code === 'US') return 'US';
  if (EU_COUNTRY_SET.has(code)) return 'EU';
  return 'GLOBAL';
}

const MARKET_META = {
  IN: { name: 'India', currency: 'INR', symbol: '₹', pricingKey: 'india', locale: 'en-IN' },
  UK: { name: 'United Kingdom', currency: 'GBP', symbol: '£', pricingKey: 'uk', locale: 'en-GB' },
  US: { name: 'United States', currency: 'USD', symbol: '$', pricingKey: 'us', locale: 'en-US' },
  EU: { name: 'Europe', currency: 'EUR', symbol: '€', pricingKey: 'eu', locale: 'en' },
  GLOBAL: { name: 'Global', currency: 'USD', symbol: '$', pricingKey: 'global', locale: 'en-US' },
} as const;

async function handleEdgeGeo(request: EventContext['request'], url: URL): Promise<Response> {
  const cfCountry = (
    request.headers.get('cf-ipcountry') ||
    request.cf?.country ||
    ''
  ).toUpperCase().trim();
  const cfRegion = request.headers.get('cf-region') || request.cf?.region || '';
  const cfRegionCode = request.headers.get('cf-region-code') || request.cf?.regionCode || '';
  const cfCity = request.headers.get('cf-ipcity') || request.cf?.city || '';
  const acceptLanguage = request.headers.get('accept-language') || '';
  const queryMarket = url.searchParams.get('market');

  // Only forward fera_market cookie when user explicitly picked a market via MarketSelector
  const rawCookie = request.headers.get('cookie') || '';
  const hasExplicitOverride = /(?:^|; )fera_market_override=true(?:;|$)/.test(rawCookie);
  const marketCookieMatch = hasExplicitOverride ? rawCookie.match(/(?:^|; )fera_market=([^;]*)/) : null;

  const responseHeaders = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store, max-age=0',
    'Vary': 'CF-IPCountry',
  });

  if (request.method === 'HEAD') {
    return new Response(null, { status: 200, headers: responseHeaders });
  }

  try {
    const upstreamUrl = new URL(WORKER_GEO_URL);
    if (queryMarket) upstreamUrl.searchParams.set('market', queryMarket);

    const upstreamHeaders = new Headers({ Accept: 'application/json' });
    // Pass x-user-* headers because Cloudflare overwrites cf-ipcountry on outbound Worker fetches
    if (cfCountry) upstreamHeaders.set('x-user-country', cfCountry);
    if (cfRegion) upstreamHeaders.set('x-user-region', cfRegion);
    if (cfRegionCode) upstreamHeaders.set('x-user-region-code', cfRegionCode);
    if (acceptLanguage) upstreamHeaders.set('accept-language', acceptLanguage);
    if (marketCookieMatch?.[1]) {
      upstreamHeaders.set('cookie', `fera_market=${marketCookieMatch[1]}`);
    }

    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: upstreamHeaders,
    });
    const upstreamType = upstreamRes.headers.get('content-type') || '';
    if (upstreamRes.ok && upstreamType.includes('application/json')) {
      const body = await upstreamRes.text();
      return new Response(body, { status: 200, headers: responseHeaders });
    }
  } catch {
    // Fall through to edge-derived JSON using Cloudflare request.cf metadata
  }

  const effectiveMarket = resolveEdgeMarket(
    queryMarket || (marketCookieMatch?.[1] ? decodeURIComponent(marketCookieMatch[1]) : null) || cfCountry
  );
  const meta = MARKET_META[effectiveMarket];
  return new Response(
    JSON.stringify({
      country: cfCountry || effectiveMarket,
      market: effectiveMarket,
      region: effectiveMarket,
      name: meta.name,
      currency: meta.currency,
      symbol: meta.symbol,
      pricingKey: meta.pricingKey,
      locale: meta.locale,
      subdivision: cfRegion || undefined,
      subdivisionCode: cfRegionCode || undefined,
      city: cfCity || undefined,
      source: 'pages-edge-fallback',
    }),
    { status: 200, headers: responseHeaders }
  );
}

export async function onRequest(context: EventContext): Promise<Response> {
  const url = new URL(context.request.url);
  const pathname = url.pathname;

  // Handle /api/geo directly at the Cloudflare Pages edge (Pages ignores external 200 _redirects proxies)
  if (
    (pathname === '/api/geo' || pathname === '/api/geo/') &&
    (context.request.method === 'GET' || context.request.method === 'HEAD')
  ) {
    return handleEdgeGeo(context.request, url);
  }

  // Direct bypass for other API routes
  if (pathname.startsWith('/api/')) {
    return context.next();
  }

  // Preserve static asset responses and force correct MIME types for robots.txt, llms.txt & sitemap.xml
  const ext = pathname.split('.').pop()?.toLowerCase();
  if (ext && STATIC_EXTENSIONS.has(ext)) {
    const res = await context.next();
    if (pathname === '/robots.txt' || pathname === '/llms.txt') {
      const headers = new Headers(res.headers);
      headers.set('Content-Type', 'text/plain; charset=utf-8');
      return new Response(res.body, { status: res.status, headers });
    }
    if (pathname === '/sitemap.xml') {
      const headers = new Headers(res.headers);
      headers.set('Content-Type', 'application/xml; charset=utf-8');
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
  }

  // Normalize route path by stripping trailing slashes for lookup
  const normalizedPath = pathname.replace(/\/$/, '') || '/';

  // Permanent redirect for renamed FAQ documentation slug
  if (normalizedPath === '/docs/sovereign-commerce-answers') {
    const redirectUrl = new URL('/docs/faq/', context.request.url);
    return Response.redirect(redirectUrl.toString(), 301);
  }

  const meta = ROUTE_REGISTRY[normalizedPath];

  const response = await context.next();

  // If not an HTML response or route not in registry, return response directly
  const contentType = response.headers.get('content-type') || '';
  if (!meta || !contentType.includes('text/html')) {
    return response;
  }

  // Construct valid Schema.org structured data graph (zero fake reviews/ratings)
  const globalGraph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': `${BASE_URL}/#organization`,
      name: 'FeraSetu',
      legalName: 'FeraSetu Technologies',
      alternateName: ['Fera Setu', 'FeraSetu Commerce', 'ferasetu.com', 'erasetu'],
      url: `${BASE_URL}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${BASE_URL}/logo-official.png`,
        width: 297,
        height: 128,
      },
      description:
        'Commerce platform built specially for physical stores to manage offline counter sales, online orders, and WhatsApp checkout with UPI, Razorpay, Stripe, and 0% platform commission.',
      email: 'support@ferasetu.com',
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'support@ferasetu.com',
        availableLanguage: ['en', 'hi'],
        areaServed: ['IN', 'GB', 'US'],
      },
      address: {
        '@type': 'PostalAddress',
        addressCountry: 'IN',
      },
      foundingDate: '2024',
      sameAs: [
        'https://twitter.com/ferasetu',
        'https://linkedin.com/company/ferasetu',
        'https://github.com/ferasetu',
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${BASE_URL}/#website`,
      url: `${BASE_URL}/`,
      name: 'FeraSetu',
      alternateName: ['Fera Setu', 'FeraSetu Commerce', 'erasetu'],
      publisher: {
        '@id': `${BASE_URL}/#organization`,
      },
    },
    {
      '@type': 'Service',
      '@id': `${BASE_URL}/#service`,
      name: 'FeraSetu Commerce Platform',
      serviceType: 'Omnichannel Commerce & POS Software',
      provider: {
        '@id': `${BASE_URL}/#organization`,
      },
      url: `${BASE_URL}/`,
      areaServed: {
        '@type': 'Place',
        name: 'Worldwide',
      },
      description:
        'Built for physical stores and independent shopkeepers to take offline walk-in counter bills, online website orders, and WhatsApp orders with one synced stock list, direct UPI, Razorpay, Stripe payments, GST invoices, and 0% platform commission.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        url: `${BASE_URL}/pricing/`,
        description: 'Free forever tier with up to 25 products and 0% platform commission',
      },
    },
  ];

  if (meta.faqs && meta.faqs.length > 0) {
    globalGraph.push({
      '@type': 'FAQPage',
      mainEntity: meta.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    });
  }

  const structuredDataJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': globalGraph,
  });

  // Execute Edge HTMLRewriter
  const rewriter = new HTMLRewriter()
    .on('title', {
      element(e) {
        e.setInnerContent(meta.title);
      },
    })
    .on('meta[name="description"]', {
      element(e) {
        e.setAttribute('content', meta.description);
      },
    })
    .on('link[rel="canonical"]', {
      element(e) {
        e.setAttribute('href', meta.canonical);
      },
    })
    .on('meta[property="og:title"]', {
      element(e) {
        e.setAttribute('content', meta.title);
      },
    })
    .on('meta[property="og:description"]', {
      element(e) {
        e.setAttribute('content', meta.description);
      },
    })
    .on('meta[property="og:url"]', {
      element(e) {
        e.setAttribute('content', meta.canonical);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(e) {
        e.setAttribute('content', meta.title);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(e) {
        e.setAttribute('content', meta.description);
      },
    })
    .on('script[type="application/ld+json"]', {
      element(e) {
        e.setInnerContent(structuredDataJson, { html: true });
      },
    });

  const transformedResponse = rewriter.transform(response);
  transformedResponse.headers.set(
    'Cache-Control',
    'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800'
  );
  return transformedResponse;
}
