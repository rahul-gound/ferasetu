import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '..');

test('sitemap.xml has valid format, canonical trailing slashes, includes /community/, and no redirecting URLs', () => {
  const sitemapPath = path.join(frontendDir, 'public/sitemap.xml');
  assert.ok(fs.existsSync(sitemapPath), 'sitemap.xml must exist');

  const content = fs.readFileSync(sitemapPath, 'utf8');
  assert.match(content, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);

  const locMatches = [...content.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locMatches.length >= 26, `Expected at least 26 canonical URLs, found ${locMatches.length}`);

  for (const url of locMatches) {
    assert.ok(url.startsWith('https://ferasetu.com/'), `URL must start with https://ferasetu.com/: ${url}`);
    if (url !== 'https://ferasetu.com/') {
      assert.ok(url.endsWith('/'), `Directory URL must end with trailing slash: ${url}`);
    }
  }

  assert.ok(locMatches.includes('https://ferasetu.com/pricing/'));
  assert.ok(locMatches.includes('https://ferasetu.com/compare/marketplace-alternative/'));
  assert.ok(locMatches.includes('https://ferasetu.com/docs/'));
  assert.ok(locMatches.includes('https://ferasetu.com/docs/sovereign-commerce-answers/'));
  assert.ok(locMatches.includes('https://ferasetu.com/community/'));
  assert.ok(locMatches.includes('https://ferasetu.com/free-online-store/'));
  assert.ok(locMatches.includes('https://ferasetu.com/shopify-alternative-india/'));
  assert.ok(locMatches.includes('https://ferasetu.com/terms/'));
  assert.ok(locMatches.includes('https://ferasetu.com/privacy/'));
});

test('robots.txt and llms.txt exist with consistent discovery policies', () => {
  const robotsPath = path.join(frontendDir, 'public/robots.txt');
  const llmsPath = path.join(frontendDir, 'public/llms.txt');
  assert.ok(fs.existsSync(robotsPath), 'robots.txt must exist');
  assert.ok(fs.existsSync(llmsPath), 'llms.txt must exist');

  const content = fs.readFileSync(robotsPath, 'utf8');
  assert.match(content, /User-agent: \*/);
  assert.match(content, /User-agent: OAI-SearchBot/);
  assert.match(content, /User-agent: PerplexityBot/);
  assert.match(content, /User-agent: GPTBot/);
  assert.match(content, /User-agent: ClaudeBot/);
  assert.match(content, /Disallow: \/dashboard/);
  assert.match(content, /Disallow: \/admin/);
  assert.match(content, /Sitemap: https:\/\/ferasetu\.com\/sitemap\.xml/);

  const llms = fs.readFileSync(llmsPath, 'utf8');
  assert.match(llms, /0% platform commission/);
  assert.match(llms, /offline/i);
  assert.match(llms, /Razorpay/);
  assert.match(llms, /Stripe/);
});

test('index.html uses valid Schema.org graph (no ratingless SoftwareApplication), short title, exact logo size, and non-blocking fonts', () => {
  const indexPath = path.join(frontendDir, 'index.html');
  const content = fs.readFileSync(indexPath, 'utf8');

  const titleMatch = content.match(/<title>(.*?)<\/title>/i);
  assert.ok(titleMatch, 'index.html must contain <title>');
  const decodedTitle = titleMatch[1].replace(/&amp;/g, '&');
  assert.ok(decodedTitle.length <= 60, `index.html title too long (${decodedTitle.length}): "${decodedTitle}"`);

  assert.match(content, /<link rel="canonical" href="https:\/\/ferasetu\.com\/" \/>/);
  assert.match(content, /"@type":\s*"Organization"/);
  assert.match(content, /"@type":\s*"WebSite"/);
  assert.match(content, /"@type":\s*"Service"/);
  assert.doesNotMatch(content, /"@type":\s*"SoftwareApplication"/);
  assert.match(content, /"width":\s*297/);
  assert.match(content, /"height":\s*128/);
  assert.match(content, /rel="preload"\s+as="style"/);
  assert.doesNotMatch(content, /fonts\.googleapis\.com\/css2\?family=Inter/);
});

test('prerender-seo.mjs has zero orphan sitemap URLs, all titles <= 60 chars, descriptions 100-160 chars, and valid Service schema', () => {
  const scriptPath = path.join(frontendDir, 'scripts/prerender-seo.mjs');
  const content = fs.readFileSync(scriptPath, 'utf8');
  const sitemapPath = path.join(frontendDir, 'public/sitemap.xml');
  const sitemapContent = fs.readFileSync(sitemapPath, 'utf8');
  const sitemapUrls = [...sitemapContent.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);

  // Verify H1 heading generation & zero ratingless SoftwareApplication
  assert.match(content, /<h1[\s\S]*?>\s*\$\{safeTitle\}\s*<\/h1>/);
  assert.match(content, /'@type':\s*'Organization'/);
  assert.match(content, /'@type':\s*'Service'/);
  assert.doesNotMatch(content, /'@type':\s*'SoftwareApplication'/);

  // Verify every sitemap URL has an incoming internal link in the prerendered header/footer
  const headerFooterMatch = content.match(/<header[\s\S]*?<\/header>[\s\S]*?(<footer[\s\S]*?<\/footer>)/);
  assert.ok(headerFooterMatch, 'prerender-seo.mjs must define header and footer');
  const navRegion = content.match(/<header[\s\S]*?<\/header>/)[0] + headerFooterMatch[1];
  const links = new Set([...navRegion.matchAll(/href="([^"]+)"/g)].map((m) => m[1]));
  for (const url of sitemapUrls) {
    const pathname = url.replace('https://ferasetu.com', '');
    assert.ok(links.has(pathname), `Sitemap URL ${pathname} has no incoming link in prerendered header/footer`);
  }

  // Verify all core route titles are <= 60 chars and descriptions 100-160 chars
  const routeBlocks = content.split(/\{\s*path:\s*'/);
  assert.ok(routeBlocks.length >= 26);
  for (const block of routeBlocks.slice(1)) {
    const titleMatch = block.match(/title:\s*'([^']+)'/);
    const descMatch = block.match(/description:\s*'([^']+)'/);
    const langMatch = block.match(/lang:\s*'([^']+)'/);
    if (titleMatch) {
      assert.ok(
        titleMatch[1].length <= 60,
        `Core title length ${titleMatch[1].length} exceeds 60 chars: "${titleMatch[1]}"`
      );
    }
    if (descMatch) {
      assert.ok(
        descMatch[1].length >= 100 && descMatch[1].length <= 160,
        `Core description length ${descMatch[1].length} outside bounds (100-160): "${descMatch[1]}"`
      );
    }
    if (langMatch) {
      assert.match(langMatch[1], /^[a-z]{2}(-[A-Z][a-zA-Z]{1,3})?$/, `Invalid HTML lang code: ${langMatch[1]}`);
    }
  }
});

test('Public page components have descriptions within 100-160 characters and titles <= 60 characters', () => {
  const pagesDir = path.join(frontendDir, 'src/pages');
  const targets = [
    { file: 'FreeOnlineStore.tsx', min: 100, max: 160 },
    { file: 'ShopifyAlternativeIndia.tsx', min: 100, max: 160 },
    { file: 'KiranaStoreOnline.tsx', min: 100, max: 160 },
    { file: 'OnlineDukaanBanaye.tsx', min: 100, max: 160 },
    { file: 'CommunityPage.tsx', min: 100, max: 160 },
    { file: 'TermsPage.tsx', min: 100, max: 160 },
    { file: 'LoginPage.tsx', min: 100, max: 160 },
    { file: 'RegisterPage.tsx', min: 100, max: 160 },
  ];

  for (const target of targets) {
    const filePath = path.join(pagesDir, target.file);
    const content = fs.readFileSync(filePath, 'utf8');
    const titleMatch = content.match(/<SEO[\s\S]*?title=\{?['"`](.*?)['"`]\}?/);
    if (titleMatch) {
      assert.ok(
        titleMatch[1].length <= 60,
        `${target.file} title length ${titleMatch[1].length} exceeds 60 chars: "${titleMatch[1]}"`
      );
    }
    const descMatch = content.match(/<SEO[\s\S]*?description=\{?['"`](.*?)['"`]\}?/);
    assert.ok(descMatch, `Description not found in ${target.file}`);
    const desc = descMatch[1];
    assert.ok(
      desc.length >= target.min && desc.length <= target.max,
      `${target.file} description length ${desc.length} outside bounds (${target.min}-${target.max}): "${desc}"`
    );
  }
});

test('Cloudflare Pages _middleware.ts sets href on canonical link, uses valid Service schema, and short titles', () => {
  const middlewarePath = path.join(frontendDir, 'functions/_middleware.ts');
  const content = fs.readFileSync(middlewarePath, 'utf8');

  assert.match(content, /e\.setAttribute\('href',\s*meta\.canonical\)/);
  assert.match(content, /contactPoint/);
  assert.match(content, /PostalAddress/);
  assert.match(content, /addressCountry/);
  assert.match(content, /'@type':\s*'Service'/);
  assert.doesNotMatch(content, /'@type':\s*'SoftwareApplication'/);
  assert.match(content, /Cache-Control/);
  assert.match(content, /\/community/);

  const titleMatches = [...content.matchAll(/title:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.ok(titleMatches.length >= 26);
  for (const title of titleMatches) {
    assert.ok(title.length <= 60, `Middleware title length ${title.length} > 60: "${title}"`);
  }
});

test('All i18n landing page titles are <= 60 chars and descriptions >= 100 chars', () => {
  const i18nDir = path.join(frontendDir, 'src/i18n');
  const files = fs.readdirSync(i18nDir).filter((f) => f.endsWith('.ts'));

  for (const file of files) {
    const content = fs.readFileSync(path.join(i18nDir, file), 'utf8');
    const titleMatch = content.match(/"seo\.landing\.title":\s*"([^"]+)"/);
    if (titleMatch) {
      assert.ok(
        titleMatch[1].length <= 60,
        `i18n ${file} title length ${titleMatch[1].length} exceeds 60 chars: "${titleMatch[1]}"`
      );
    }
    const descMatch = content.match(/"seo\.landing\.desc":\s*"([^"]+)"/);
    if (descMatch) {
      const desc = descMatch[1];
      assert.ok(
        desc.length >= 100,
        `i18n ${file} description length ${desc.length} is too short (< 100): "${desc}"`
      );
    }
  }
});

test('SEOHead.tsx flattens nested @graph schemas, normalizes BCP 47 lang tags, and matches exact logo size', () => {
  const seoHeadPath = path.join(frontendDir, 'src/components/seo/SEOHead.tsx');
  const content = fs.readFileSync(seoHeadPath, 'utf8');

  assert.match(content, /flattenSchemaNodes/);
  assert.match(content, /toValidBcp47Lang/);
  assert.match(content, /'hi-latn':\s*'hi-Latn'/);
  assert.match(content, /'en-gb':\s*'en-GB'/);
  assert.doesNotMatch(content, /'@type':\s*'SoftwareApplication'/);
  assert.match(content, /width:\s*297/);
  assert.match(content, /height:\s*128/);
});

test('PublicFooter.tsx contains incoming links for guides, comparisons, docs, community, and regional editions', () => {
  const footerPath = path.join(frontendDir, 'src/components/public/PublicFooter.tsx');
  const content = fs.readFileSync(footerPath, 'utf8');

  assert.match(content, /\/free-online-store/);
  assert.match(content, /\/shopify-alternative-india/);
  assert.match(content, /\/online-dukaan-banaye/);
  assert.match(content, /\/kirana-store-online/);
  assert.match(content, /\/compare\/wix-squarespace-alternative/);
  assert.match(content, /\/compare\/marketplace-alternative/);
  assert.match(content, /\/docs\/payments-zero-commission/);
  assert.match(content, /\/docs\/sovereign-commerce-answers/);
  assert.match(content, /\/community/);
  assert.match(content, /<MarketSelector\s*\/>/);
});

test('IndexNow key file exists and matches 32-character hexadecimal format', () => {
  const keyPath = path.join(frontendDir, 'public/c96b8e39f72b4c10a184e9d1bf7b9a2d.txt');
  assert.ok(fs.existsSync(keyPath), 'IndexNow key file must exist in public directory');
  const key = fs.readFileSync(keyPath, 'utf8').trim();
  assert.equal(key, 'c96b8e39f72b4c10a184e9d1bf7b9a2d');
});
