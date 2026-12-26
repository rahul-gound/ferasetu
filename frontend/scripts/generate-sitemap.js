import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://ferasetu.com';
const TODAY = '2026-12-26';

// Canonical indexable routes — always use trailing slashes to avoid Cloudflare Pages 308 redirects.
const PUBLIC_CORE_PAGES = [
  { path: '/', priority: '1.0', changefreq: 'weekly', lastmod: TODAY },
  { path: '/pricing/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/shopify-alternative/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/woocommerce-alternative/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/bigcommerce-alternative/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/dukaan-alternative/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/wix-squarespace-alternative/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/compare/marketplace-alternative/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/quickstart/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/whatsapp-ordering/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/payments-zero-commission/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/custom-domains/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/inventory-locations/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/orders-delivery-otp/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/ferasetu-ai-copilot/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/developer-api/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/docs/sovereign-commerce-answers/', priority: '0.9', changefreq: 'weekly', lastmod: TODAY },
  { path: '/community/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/free-online-store/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/shopify-alternative-india/', priority: '0.8', changefreq: 'weekly', lastmod: TODAY },
  { path: '/online-dukaan-banaye/', priority: '0.7', changefreq: 'weekly', lastmod: TODAY },
  { path: '/kirana-store-online/', priority: '0.7', changefreq: 'weekly', lastmod: TODAY },
  { path: '/terms/', priority: '0.5', changefreq: 'monthly', lastmod: TODAY },
  { path: '/privacy/', priority: '0.5', changefreq: 'monthly', lastmod: TODAY },
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PUBLIC_CORE_PAGES.map(
  (page) => `  <url>
    <loc>${BASE_URL}${page.path}</loc>
    <lastmod>${page.lastmod}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
).join('\n')}
</urlset>
`;

const outputPath = path.resolve(__dirname, '../public/sitemap.xml');
fs.writeFileSync(outputPath, xml, 'utf-8');
console.log(`✅ Sitemap successfully written with ${PUBLIC_CORE_PAGES.length} canonical URLs to ${outputPath}`);
