import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');

if (!fs.existsSync(distDir)) {
  console.error('❌ dist directory not found! Run vite build first.');
  process.exit(1);
}

const templatePath = path.join(distDir, 'index.html');
const template = fs.readFileSync(templatePath, 'utf8');

const BASE_URL = 'https://ferasetu.com';
const TODAY_ISO = '2026-12-26T00:00:00Z';

const coreRoutes = [
  {
    path: '/',
    outPath: 'index.html',
    title: 'FeraSetu — Offline & Online Store (0% Commission)',
    description: 'Built for physical stores to manage offline counter sales, online orders, and WhatsApp checkout. Accept UPI, Razorpay, or Stripe with 0% commission.',
    canonical: `${BASE_URL}/`,
    lang: 'en',
  },
  {
    path: '/pricing',
    outPath: 'pricing/index.html',
    title: 'Pricing — ₹0 Free Plan & 0% Commission | FeraSetu',
    description: 'Start for ₹0 with 25 products, or upgrade to Pro (₹399/mo) or Business (₹999/mo). 0% FeraSetu platform commission and no hidden fees.',
    canonical: `${BASE_URL}/pricing/`,
    lang: 'en',
  },
  {
    path: '/compare',
    outPath: 'compare/index.html',
    title: 'Compare E-Commerce Platforms | FeraSetu',
    description: 'Compare FeraSetu vs Shopify, WooCommerce, BigCommerce, Dukaan, Wix, and marketplaces. 0% platform commission and direct bank payouts.',
    canonical: `${BASE_URL}/compare/`,
    lang: 'en',
  },
  {
    path: '/compare/shopify-alternative',
    outPath: 'compare/shopify-alternative/index.html',
    title: 'Shopify Alternative — 0% Commission | FeraSetu',
    description: 'Compare FeraSetu vs Shopify. 0% platform commission, direct bank settlement, native WhatsApp cart checkout, and zero 3rd-party transaction penalties.',
    canonical: `${BASE_URL}/compare/shopify-alternative/`,
    lang: 'en',
    faq: [
      {
        q: 'Does FeraSetu charge transaction commissions like Shopify?',
        a: 'No. FeraSetu has an absolute 0% platform transaction commission policy. While Shopify charges up to 2% when using non-Shopify payment gateways, FeraSetu charges ₹0. You only pay standard gateway processing fees to your payment provider.',
      },
      {
        q: 'Can I connect my existing custom domain (e.g. mybrand.com)?',
        a: 'Yes. On FeraSetu Pro (₹399/mo) and Business (₹999/mo) plans, you can connect your existing domain with automated Cloudflare SSL.',
      },
      {
        q: 'How do WhatsApp cart orders work without paid plugins?',
        a: 'FeraSetu includes a native WhatsApp cart checkout drawer that formats order details and buyer addresses into a pre-filled message sent directly to your business WhatsApp.',
      },
    ],
  },
  {
    path: '/compare/woocommerce-alternative',
    outPath: 'compare/woocommerce-alternative/index.html',
    title: 'WooCommerce Alternative — 0% Fee | FeraSetu',
    description: 'Compare FeraSetu vs WooCommerce. Eliminate server crashes, plugin updates, database bloat, and costly VPS maintenance with managed edge commerce.',
    canonical: `${BASE_URL}/compare/woocommerce-alternative/`,
    lang: 'en',
    faq: [
      {
        q: 'Why should I switch from WooCommerce to FeraSetu if WooCommerce is free?',
        a: 'While WooCommerce is free software, the real cost of hosting, SSL, caching, security plugins, and developer upkeep often exceeds ₹3,000–₹10,000/month. FeraSetu eliminates all maintenance with managed edge performance.',
      },
      {
        q: 'Will I still own my customer data on FeraSetu?',
        a: 'Yes, 100%. You maintain sovereign ownership of your catalog, customer list, order histories, and domains with instant CSV export.',
      },
    ],
  },
  {
    path: '/compare/bigcommerce-alternative',
    outPath: 'compare/bigcommerce-alternative/index.html',
    title: 'BigCommerce Alternative — 0% Fee | FeraSetu',
    description: 'Compare FeraSetu vs BigCommerce. Avoid forced annual revenue tier upgrades and enterprise bloat with 0% commission commerce starting at ₹0.',
    canonical: `${BASE_URL}/compare/bigcommerce-alternative/`,
    lang: 'en',
    faq: [
      {
        q: 'Does FeraSetu limit my store revenue like BigCommerce?',
        a: 'No. FeraSetu never places sales caps or forced revenue tier upgrades on your account. Whether you generate ₹50,000 or ₹50,00,000 in monthly sales, your subscription tier remains unchanged.',
      },
    ],
  },
  {
    path: '/compare/dukaan-alternative',
    outPath: 'compare/dukaan-alternative/index.html',
    title: 'Dukaan Alternative — 0% Commission | FeraSetu',
    description: 'Compare FeraSetu vs Dukaan. Enjoy 100% data ownership, 0% platform commission, direct bank settlement, and custom domains with zero hidden fees.',
    canonical: `${BASE_URL}/compare/dukaan-alternative/`,
    lang: 'en',
    faq: [
      {
        q: 'Does FeraSetu take a commission on my orders like Dukaan?',
        a: 'No. FeraSetu charges 0% platform commission across all plans. You keep 100% of the money your customers pay.',
      },
      {
        q: 'How do customers pay me on FeraSetu?',
        a: 'Customers can pay via direct UPI, Razorpay, Stripe, or cash directly into your verified bank account with no middleman.',
      },
    ],
  },
  {
    path: '/compare/wix-squarespace-alternative',
    outPath: 'compare/wix-squarespace-alternative/index.html',
    title: 'Wix & Squarespace Alternative | FeraSetu',
    description: 'Compare FeraSetu vs Wix and Squarespace. Fast mobile edge speed, native WhatsApp ordering, and 0% commission commerce built for real shops.',
    canonical: `${BASE_URL}/compare/wix-squarespace-alternative/`,
    lang: 'en',
    faq: [
      {
        q: 'Can I sell digital and physical goods on FeraSetu?',
        a: 'Yes. FeraSetu supports physical goods, walk-in retail inventory, and digital merchandise with direct payments and unmasked customer data.',
      },
    ],
  },
  {
    path: '/compare/marketplace-alternative',
    outPath: 'compare/marketplace-alternative/index.html',
    title: 'Marketplace Alternative — 0% Fee | FeraSetu',
    description: 'Compare FeraSetu vs online marketplaces. Keep 100% customer revenue, own buyer contact details, and stop paying 15-30% commissions on sales.',
    canonical: `${BASE_URL}/compare/marketplace-alternative/`,
    lang: 'en',
    faq: [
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
  {
    path: '/docs',
    outPath: 'docs/index.html',
    title: 'Docs & Merchant Help Center | FeraSetu',
    description: 'Official FeraSetu docs and guides for independent merchants: setup, offline billing, WhatsApp orders, UPI, Razorpay, Stripe, and custom domains.',
    canonical: `${BASE_URL}/docs/`,
    lang: 'en',
  },
  {
    path: '/docs/quickstart',
    outPath: 'docs/quickstart/index.html',
    title: 'Store Setup in 2 Minutes — Docs | FeraSetu',
    description: 'Step-by-step walkthrough to register your merchant account, claim your free ferasetu.store link, add stock, and start taking customer orders.',
    canonical: `${BASE_URL}/docs/quickstart/`,
    lang: 'en',
  },
  {
    path: '/docs/whatsapp-ordering',
    outPath: 'docs/whatsapp-ordering/index.html',
    title: 'WhatsApp 1-Click Checkout — Docs | FeraSetu',
    description: 'Turn WhatsApp chats into direct sales. Learn how the persistent bottom cart bar formats orders and sends them straight to your WhatsApp chat.',
    canonical: `${BASE_URL}/docs/whatsapp-ordering/`,
    lang: 'en',
  },
  {
    path: '/docs/payments-zero-commission',
    outPath: 'docs/payments-zero-commission/index.html',
    title: 'UPI, Razorpay & Stripe (0% Fee) — Docs | FeraSetu',
    description: 'Keep 100% of your revenue. Set up direct UPI IDs, Razorpay for India, Stripe for international cards, or Cash / Counter Pay with 0% fee.',
    canonical: `${BASE_URL}/docs/payments-zero-commission/`,
    lang: 'en',
  },
  {
    path: '/docs/custom-domains',
    outPath: 'docs/custom-domains/index.html',
    title: 'Custom Domains & DNS Sync — Docs | FeraSetu',
    description: 'Connect your own domain name (mystore.com) with automated Cloudflare edge SSL, Domain Connect v2, and fast global routing on ferasetu.store.',
    canonical: `${BASE_URL}/docs/custom-domains/`,
    lang: 'en',
  },
  {
    path: '/docs/inventory-locations',
    outPath: 'docs/inventory-locations/index.html',
    title: 'Inventory & SKU Register — Docs | FeraSetu',
    description: 'Sync inventory across offline retail counters and online storefronts. Prevent out-of-stock orders, import CSV catalogs, and track variants.',
    canonical: `${BASE_URL}/docs/inventory-locations/`,
    lang: 'en',
  },
  {
    path: '/docs/orders-delivery-otp',
    outPath: 'docs/orders-delivery-otp/index.html',
    title: 'Orders, OTP & GST Invoices — Docs | FeraSetu',
    description: 'Handle walk-in counter bills and online orders from checkout to handover. Verify with 4-digit delivery OTPs and download GST PDF invoices.',
    canonical: `${BASE_URL}/docs/orders-delivery-otp/`,
    lang: 'en',
  },
  {
    path: '/docs/ferasetu-ai-copilot',
    outPath: 'docs/ferasetu-ai-copilot/index.html',
    title: 'FeraSetu AI Copilot Guide — Docs | FeraSetu',
    description: 'See how FeraSetu AI Copilot helps merchants with catalog-grounded actions, word-by-word replies, decimal credit billing, and 48 languages.',
    canonical: `${BASE_URL}/docs/ferasetu-ai-copilot/`,
    lang: 'en',
  },
  {
    path: '/docs/developer-api',
    outPath: 'docs/developer-api/index.html',
    title: 'REST API, Webhooks & POS — Docs | FeraSetu',
    description: 'API documentation for developers and hardware integrators. Query catalogs, ingest orders, register webhooks, and pair ESC/POS printers.',
    canonical: `${BASE_URL}/docs/developer-api/`,
    lang: 'en',
  },
  {
    path: '/docs/sovereign-commerce-answers',
    outPath: 'docs/sovereign-commerce-answers/index.html',
    title: 'FeraSetu Architecture & FAQs — Docs | FeraSetu',
    description: 'Authoritative answers to the 12 core questions about FeraSetu: architecture, 0% commission, offline+online sync, data ownership, and limits.',
    canonical: `${BASE_URL}/docs/sovereign-commerce-answers/`,
    lang: 'en',
    faq: [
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
  {
    path: '/community',
    outPath: 'community/index.html',
    title: 'Shopkeeper Community & Updates | FeraSetu',
    description: 'Ask fellow shopkeepers, vote on feature ideas, share setup tips, and read FeraSetu product announcements in your preferred language.',
    canonical: `${BASE_URL}/community/`,
    lang: 'en',
  },
  {
    path: '/free-online-store',
    outPath: 'free-online-store/index.html',
    title: 'Free Online Store Kaise Banaye — ₹0 | FeraSetu',
    description: 'FeraSetu par ₹0 me apna online store shuru karein. 25 products, WhatsApp cart checkout, UPI payments, aur 0% commission. No credit card required.',
    canonical: `${BASE_URL}/free-online-store/`,
    lang: 'en',
  },
  {
    path: '/shopify-alternative-india',
    outPath: 'shopify-alternative-india/index.html',
    title: 'Shopify Alternative India — 0% Fee | FeraSetu',
    description: 'Compare FeraSetu vs Shopify on ₹0 pricing, 0% sales commission, direct UPI payments, and built-in WhatsApp customer orders in India.',
    canonical: `${BASE_URL}/shopify-alternative-india/`,
    lang: 'en',
  },
  {
    path: '/online-dukaan-banaye',
    outPath: 'online-dukaan-banaye/index.html',
    title: 'Online Dukaan Kaise Banaye — Guide | FeraSetu',
    description: 'Apni dukaan ki online website 4 aasan steps me banayein. Subdomain claim karein, products add karein, WhatsApp orders paayein. Free me shuru karein.',
    canonical: `${BASE_URL}/online-dukaan-banaye/`,
    lang: 'en',
  },
  {
    path: '/kirana-store-online',
    outPath: 'kirana-store-online/index.html',
    title: 'Kirana Store Online Kaise Banaye | FeraSetu',
    description: 'Apne kirana store ko FeraSetu par online le jayein. 25 products free, WhatsApp cart orders, direct UPI payments, aur 0% platform commission.',
    canonical: `${BASE_URL}/kirana-store-online/`,
    lang: 'en',
  },
  {
    path: '/terms',
    outPath: 'terms/index.html',
    title: 'Terms of Service | FeraSetu',
    description: 'Rights and responsibilities for merchants using FeraSetu software, covering storefront operations, billing, and merchant catalog ownership.',
    canonical: `${BASE_URL}/terms/`,
    lang: 'en',
  },
  {
    path: '/privacy',
    outPath: 'privacy/index.html',
    title: 'Privacy Policy | FeraSetu',
    description: 'Learn how FeraSetu collects and safeguards personal data when you use FeraSetu services with complete security and transparency.',
    canonical: `${BASE_URL}/privacy/`,
    lang: 'en',
  },
];

// Organization + WebSite + Service JSON-LD Schema (valid for Google Rich Results with zero fake reviews)
const globalGraphSchema = {
  '@context': 'https://schema.org',
  '@graph': [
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
  ],
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generateSemanticBody(route) {
  const safeTitle = escapeHtml(route.title);
  const safeDesc = escapeHtml(route.description);

  return `
    <div id="root">
      <header style="padding: 16px 24px; border-bottom: 1px solid #e2e8f0; display: flex; justify-content: space-between; align-items: center; max-width: 1200px; margin: 0 auto; width: 100%; box-sizing: border-box;">
        <a href="/" style="font-weight: 800; font-size: 20px; color: #0f172a; text-decoration: none;">FeraSetu</a>
        <nav style="display: flex; gap: 16px; font-size: 14px; font-weight: 600; flex-wrap: wrap;">
          <a href="/pricing/" style="color: #334155; text-decoration: none;">Pricing</a>
          <a href="/compare/" style="color: #334155; text-decoration: none;">Compare</a>
          <a href="/docs/" style="color: #334155; text-decoration: none;">Docs</a>
          <a href="/community/" style="color: #334155; text-decoration: none;">Community</a>
          <a href="/free-online-store/" style="color: #334155; text-decoration: none;">Free Online Store</a>
          <a href="/kirana-store-online/" style="color: #334155; text-decoration: none;">Kirana Store</a>
        </nav>
      </header>

      <main style="max-width: 960px; margin: 0 auto; padding: 48px 24px; font-family: Inter, system-ui, -apple-system, sans-serif; box-sizing: border-box;">
        <h1 style="font-size: 36px; font-weight: 800; color: #091124; margin: 0 0 16px 0; line-height: 1.15; letter-spacing: -0.025em;">
          ${safeTitle}
        </h1>

        <p style="font-size: 18px; color: #475569; margin: 0 0 28px 0; line-height: 1.6; font-weight: 500;">
          ${safeDesc}
        </p>

        <section style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; margin-bottom: 36px; font-size: 15px; color: #334155; line-height: 1.75;">
          <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; margin: 0 0 12px 0;">
            Built for Physical Stores — Offline Counter &amp; Online Orders Together
          </h2>
          <p style="margin: 0 0 16px 0;">
            FeraSetu is made specially for physical shops and independent retailers. Manage fast walk-in counter bills, cash sales, UPI QR payments, WhatsApp orders, and online website checkouts from one simple screen — all sharing a single live stock list with 0% platform commission.
          </p>
          <p style="margin: 0 0 16px 0;">
            During setup, add your UPI ID (direct to your bank), connect Razorpay (India cards, UPI, netbanking), connect Stripe (international cards), or start with Cash / Counter Pay. You keep your customer names, phone numbers, order histories, and GST invoices with zero lock-in.
          </p>
          <p style="margin: 0;">
            Get started for ₹0 on the permanent Free plan with up to 25 catalog products, or upgrade to Pro (₹399/mo) and Business (₹999/mo) with custom domain support. No credit card required to start.
          </p>
        </section>

        ${route.faq && route.faq.length > 0 ? `
        <section style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; margin-bottom: 36px;">
          <h2 style="font-size: 20px; font-weight: 800; color: #0f172a; margin: 0 0 20px 0;">Frequently Asked Questions</h2>
          ${route.faq.map(item => `
            <div style="margin-bottom: 18px;">
              <h3 style="font-size: 16px; font-weight: 700; color: #0f172a; margin: 0 0 6px 0;">${escapeHtml(item.q)}</h3>
              <p style="font-size: 14px; color: #475569; margin: 0; line-height: 1.6;">${escapeHtml(item.a)}</p>
            </div>
          `).join('')}
        </section>
        ` : ''}

        <div style="display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 48px;">
          <a href="/pricing/" style="display: inline-flex; align-items: center; justify-content: center; background: #0052FF; color: #ffffff; padding: 14px 28px; border-radius: 12px; font-weight: 700; text-decoration: none; font-size: 15px;">
            Start Free (₹0) — See Plans
          </a>
          <a href="/docs/" style="display: inline-flex; align-items: center; justify-content: center; background: #ffffff; color: #334155; border: 1px solid #cbd5e1; padding: 14px 24px; border-radius: 12px; font-weight: 700; text-decoration: none; font-size: 15px;">
            Read Setup Docs
          </a>
        </div>
      </main>

      <footer style="padding: 40px 24px; border-top: 1px solid #e2e8f0; background: #f8fafc; font-size: 13px; color: #64748b; font-family: Inter, system-ui, sans-serif;">
        <div style="max-width: 1200px; margin: 0 auto;">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 24px; margin-bottom: 24px;">
            <div>
              <div style="font-weight: 700; color: #0f172a; margin-bottom: 10px;">Platform</div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <a href="/" style="color: #475569; text-decoration: none;">Home</a>
                <a href="/pricing/" style="color: #475569; text-decoration: none;">Pricing Plans</a>
                <a href="/community/" style="color: #475569; text-decoration: none;">Shopkeeper Community</a>
                <a href="/terms/" style="color: #475569; text-decoration: none;">Terms of Service</a>
                <a href="/privacy/" style="color: #475569; text-decoration: none;">Privacy Policy</a>
              </div>
            </div>
            <div>
              <div style="font-weight: 700; color: #0f172a; margin-bottom: 10px;">Compare Platforms</div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <a href="/compare/" style="color: #475569; text-decoration: none;">Compare All</a>
                <a href="/compare/shopify-alternative/" style="color: #475569; text-decoration: none;">Shopify Alternative</a>
                <a href="/compare/woocommerce-alternative/" style="color: #475569; text-decoration: none;">WooCommerce Alternative</a>
                <a href="/compare/bigcommerce-alternative/" style="color: #475569; text-decoration: none;">BigCommerce Alternative</a>
                <a href="/compare/dukaan-alternative/" style="color: #475569; text-decoration: none;">Dukaan Alternative</a>
                <a href="/compare/wix-squarespace-alternative/" style="color: #475569; text-decoration: none;">Wix &amp; Squarespace Alternative</a>
                <a href="/compare/marketplace-alternative/" style="color: #475569; text-decoration: none;">Marketplace Alternative</a>
              </div>
            </div>
            <div>
              <div style="font-weight: 700; color: #0f172a; margin-bottom: 10px;">Documentation</div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <a href="/docs/" style="color: #475569; text-decoration: none;">Docs Home</a>
                <a href="/docs/quickstart/" style="color: #475569; text-decoration: none;">Quickstart Setup</a>
                <a href="/docs/whatsapp-ordering/" style="color: #475569; text-decoration: none;">WhatsApp Ordering</a>
                <a href="/docs/payments-zero-commission/" style="color: #475569; text-decoration: none;">UPI, Razorpay &amp; Stripe</a>
                <a href="/docs/custom-domains/" style="color: #475569; text-decoration: none;">Custom Domains &amp; DNS</a>
                <a href="/docs/inventory-locations/" style="color: #475569; text-decoration: none;">Inventory &amp; SKUs</a>
                <a href="/docs/orders-delivery-otp/" style="color: #475569; text-decoration: none;">Orders, OTP &amp; GST</a>
                <a href="/docs/ferasetu-ai-copilot/" style="color: #475569; text-decoration: none;">FeraSetu AI Copilot</a>
                <a href="/docs/developer-api/" style="color: #475569; text-decoration: none;">REST API &amp; Webhooks</a>
                <a href="/docs/sovereign-commerce-answers/" style="color: #475569; text-decoration: none;">Architecture &amp; FAQs</a>
              </div>
            </div>
            <div>
              <div style="font-weight: 700; color: #0f172a; margin-bottom: 10px;">Merchant Guides</div>
              <div style="display: flex; flex-direction: column; gap: 6px;">
                <a href="/free-online-store/" style="color: #475569; text-decoration: none;">Free Online Store</a>
                <a href="/shopify-alternative-india/" style="color: #475569; text-decoration: none;">Shopify Alternative India</a>
                <a href="/online-dukaan-banaye/" style="color: #475569; text-decoration: none;">Online Dukaan Banaye</a>
                <a href="/kirana-store-online/" style="color: #475569; text-decoration: none;">Kirana Store Online</a>
              </div>
            </div>
          </div>

          <p style="margin: 0; color: #475569;">
            © 2026 FeraSetu Technologies. Merchant stores run on ferasetu.store with 0% platform commission.
          </p>
        </div>
      </footer>
    </div>
  `;
}

function renderPage(route) {
  let html = template;
  const safeTitle = escapeHtml(route.title);
  const safeDesc = escapeHtml(route.description);

  // Replace <html lang="...">
  html = html.replace(/<html\s+lang="[^"]*"/i, `<html lang="${route.lang}"`);

  // Replace <title>...</title>
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  // Replace <meta name="description" ...>
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );

  // Replace canonical link
  if (/<link\s+rel="canonical"[^>]*\/?>/i.test(html)) {
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${route.canonical}" />`
    );
  } else {
    html = html.replace('</head>', `    <link rel="canonical" href="${route.canonical}" />\n  </head>`);
  }

  // Replace Open Graph tags
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${route.canonical}" />`
  );

  // Replace Twitter tags
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );

  // Inject Schema.org Graph
  const graph = [...globalGraphSchema['@graph']];
  if (['/free-online-store', '/online-dukaan-banaye', '/kirana-store-online'].includes(route.path)) {
    graph.push({
      '@type': 'Article',
      headline: route.title,
      description: route.description,
      url: route.canonical,
      image: `${BASE_URL}/logo-official.png`,
      inLanguage: 'hi',
      author: {
        '@type': 'Organization',
        name: 'FeraSetu',
        url: `${BASE_URL}/`,
      },
      publisher: {
        '@type': 'Organization',
        name: 'FeraSetu',
        url: `${BASE_URL}/`,
        logo: {
          '@type': 'ImageObject',
          url: `${BASE_URL}/logo-official.png`,
          width: 297,
          height: 128,
        },
      },
      datePublished: '2026-10-15T00:00:00Z',
      dateModified: TODAY_ISO,
    });
  } else if (route.path.startsWith('/docs/') && route.path !== '/docs') {
    graph.push({
      '@type': 'TechArticle',
      headline: route.title,
      description: route.description,
      url: route.canonical,
      image: `${BASE_URL}/logo-official.png`,
      author: {
        '@type': 'Organization',
        name: 'FeraSetu',
        url: `${BASE_URL}/`,
      },
      publisher: {
        '@type': 'Organization',
        name: 'FeraSetu',
        url: `${BASE_URL}/`,
      },
      datePublished: '2026-10-15T00:00:00Z',
      dateModified: TODAY_ISO,
    });
  }
  if (route.faq && route.faq.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: route.faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  const combinedSchemaJson = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  });

  if (html.includes('<script type="application/ld+json">')) {
    html = html.replace(
      /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script type="application/ld+json">\n${combinedSchemaJson}\n    </script>`
    );
  } else {
    html = html.replace('</head>', `    <script type="application/ld+json">\n${combinedSchemaJson}\n    </script>\n  </head>`);
  }

  // Inject crawlable semantic body inside <div id="root"></div>
  const semanticBody = generateSemanticBody(route);
  html = html.replace('<div id="root"></div>', semanticBody);

  return html;
}

let generatedCount = 0;
for (const route of coreRoutes) {
  const destPath = path.join(distDir, route.outPath);
  const destDir = path.dirname(destPath);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  const rendered = renderPage(route);
  fs.writeFileSync(destPath, rendered, 'utf8');
  generatedCount++;
}

console.log(`✅ SEO Prerender: successfully generated ${generatedCount} canonical static HTML pages with valid Schema.org graph, short titles, and full internal link graph.`);
