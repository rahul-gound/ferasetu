import React from 'react';
import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';
import { SUPPORTED_LANGUAGES } from '../../i18n';
import { useLanguage } from '../../contexts/LanguageContext';

const BASE_URL = 'https://ferasetu.com';
const DEFAULT_IMAGE = `${BASE_URL}/logo-official.png`;

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface SEOHeadProps {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  canonicalPath?: string;
  type?: 'website' | 'article' | 'product';
  siteName?: string;
  shopName?: string;
  favicon?: string;
  noindex?: boolean;
  breadcrumbs?: BreadcrumbItem[];
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

/**
 * Normalize internal language codes into valid canonical BCP 47 HTML `lang` tags.
 */
export function toValidBcp47Lang(code: string | undefined | null): string {
  if (!code) return 'en';
  const clean = code.toLowerCase().trim();
  const map: Record<string, string> = {
    'hi-latn': 'hi-Latn',
    'en-gb': 'en-GB',
    gom: 'kok',
    brx: 'en',
    doi: 'hi',
    mai: 'hi',
    mni: 'en',
    sat: 'en',
  };
  if (map[clean]) return map[clean];
  const found = SUPPORTED_LANGUAGES.find((l) => l.code.toLowerCase() === clean);
  if (found && /^[a-z]{2}$/.test(found.code)) return found.code;
  return 'en';
}

function normalizeTrailingSlashUrl(raw: string): string {
  const full = raw.startsWith('http') ? raw : `${BASE_URL}${raw.startsWith('/') ? raw : `/${raw}`}`;
  try {
    const parsed = new URL(full);
    if (parsed.pathname !== '/' && !parsed.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(parsed.pathname)) {
      parsed.pathname = `${parsed.pathname}/`;
    }
    return parsed.toString();
  } catch {
    return full;
  }
}

/**
 * Recursively flatten nested `@graph` containers and strip nested `@context` keys
 * so the final JSON-LD document emits a single valid top-level `@context` and flat `@graph`.
 */
function flattenSchemaNodes(input: Record<string, unknown> | Array<Record<string, unknown>>): Record<string, unknown>[] {
  const items = Array.isArray(input) ? input : [input];
  const result: Record<string, unknown>[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    if (Array.isArray((item as Record<string, unknown>)['@graph'])) {
      result.push(...flattenSchemaNodes((item as Record<string, unknown>)['@graph'] as Array<Record<string, unknown>>));
      continue;
    }
    const copy: Record<string, unknown> = { ...item };
    delete copy['@context'];
    result.push(copy);
  }
  return result;
}

/**
 * Sovereign Global Organization + WebSite + Service JSON-LD Schemas.
 * Uses `Service` instead of `SoftwareApplication` so Google Rich Results does not
 * flag missing `aggregateRating`/`review` errors while staying 100% honest (zero fake reviews).
 */
export const GLOBAL_ORGANIZATION_SCHEMA = {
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
};

export const GLOBAL_WEBSITE_SCHEMA = {
  '@type': 'WebSite',
  '@id': `${BASE_URL}/#website`,
  url: `${BASE_URL}/`,
  name: 'FeraSetu',
  alternateName: ['Fera Setu', 'FeraSetu Commerce', 'erasetu'],
  publisher: {
    '@id': `${BASE_URL}/#organization`,
  },
};

export const GLOBAL_SERVICE_SCHEMA = {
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
};

export default function SEOHead({
  title,
  description,
  image = DEFAULT_IMAGE,
  url,
  canonicalPath,
  type = 'website',
  siteName,
  shopName,
  favicon,
  noindex = false,
  breadcrumbs,
  structuredData,
}: SEOHeadProps) {
  const { language, translate } = useLanguage();
  const location = useLocation();

  const finalNoIndex = noindex ?? false;
  const htmlLang = toValidBcp47Lang(language);

  // Compute final title & description
  const fallbackTitle = shopName ? shopName : translate('seo.landing.title');
  const rawTitle = title || fallbackTitle;
  const effectiveSiteName = siteName || shopName || 'FeraSetu';

  let fullTitle = rawTitle;
  if (shopName) {
    fullTitle = rawTitle.includes(shopName) ? rawTitle : `${rawTitle} | ${shopName}`;
  } else {
    fullTitle = rawTitle.includes('FeraSetu') ? rawTitle : `${rawTitle} | FeraSetu`;
  }

  const finalDesc =
    description ||
    translate('seo.landing.desc') ||
    'Built for physical stores to manage offline counter sales, online orders, and WhatsApp checkout. Accept UPI, Razorpay, or Stripe with 0% commission.';

  const ogImage = image || DEFAULT_IMAGE;
  const isDefaultLogo = ogImage === DEFAULT_IMAGE;

  // Normalized canonical URL with trailing slash convention
  const cleanPath = (canonicalPath || location.pathname).replace(/\/$/, '') || '/';
  const canonicalSubpath = cleanPath === '/' ? '/' : `${cleanPath}/`;
  const currentUrl = url ? normalizeTrailingSlashUrl(url) : `${BASE_URL}${canonicalSubpath}`;

  // Only emit canonical hreflang self/x-default (localized URL prefixes currently redirect to canonical)
  const isPublicRoute =
    !cleanPath.includes('/dashboard') &&
    !cleanPath.includes('/admin') &&
    !cleanPath.includes('/settings') &&
    !cleanPath.includes('/onboarding');
  const shouldEmitHreflang = isPublicRoute && !finalNoIndex;

  // Optional BreadcrumbList schema (no nested @context, trailing-slash normalized URLs)
  const breadcrumbSchema =
    breadcrumbs && breadcrumbs.length > 0
      ? {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbs.map((crumb, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: crumb.name,
            item: normalizeTrailingSlashUrl(crumb.url),
          })),
        }
      : null;

  // Assemble flat graph of structured data
  const combinedGraph: Record<string, unknown>[] = [
    GLOBAL_ORGANIZATION_SCHEMA,
    GLOBAL_WEBSITE_SCHEMA,
    GLOBAL_SERVICE_SCHEMA,
  ];

  if (breadcrumbSchema) {
    combinedGraph.push(breadcrumbSchema);
  }

  if (structuredData) {
    combinedGraph.push(...flattenSchemaNodes(structuredData));
  }

  const rootStructuredData = {
    '@context': 'https://schema.org',
    '@graph': combinedGraph,
  };

  return (
    <Helmet htmlAttributes={{ lang: htmlLang }}>
      {/* Primary HTML Meta Tags */}
      <title>{fullTitle}</title>
      <meta name="description" content={finalDesc} />
      <meta name="robots" content={finalNoIndex ? 'noindex, nofollow' : 'index, follow'} />

      {/* Canonical Link */}
      <link rel="canonical" href={currentUrl} />

      {/* OpenGraph / Facebook */}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={effectiveSiteName} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={finalDesc} />
      <meta property="og:url" content={currentUrl} />
      <meta property="og:image" content={ogImage} />
      {isDefaultLogo && <meta property="og:image:width" content="297" />}
      {isDefaultLogo && <meta property="og:image:height" content="128" />}

      {/* Twitter Cards */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@ferasetu" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={finalDesc} />
      <meta name="twitter:image" content={ogImage} />

      {/* Favicon & Web Manifest */}
      {favicon ? (
        <>
          <link
            rel="icon"
            href={favicon}
            type={favicon.endsWith('.png') ? 'image/png' : favicon.endsWith('.ico') ? 'image/x-icon' : undefined}
          />
          <link rel="shortcut icon" href={favicon} />
          <link rel="apple-touch-icon" href={favicon} />
        </>
      ) : (
        <>
          <link rel="icon" type="image/x-icon" href="/favicon.ico" />
          <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
          <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
          <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
          <link rel="manifest" href="/site.webmanifest" />
        </>
      )}

      {/* Canonical Hreflang */}
      {shouldEmitHreflang && (
        <>
          <link rel="alternate" hrefLang="en" href={currentUrl} />
          <link rel="alternate" hrefLang="x-default" href={currentUrl} />
        </>
      )}

      {/* JSON-LD Structured Data Schema */}
      <script type="application/ld+json">{JSON.stringify(rootStructuredData)}</script>
    </Helmet>
  );
}
