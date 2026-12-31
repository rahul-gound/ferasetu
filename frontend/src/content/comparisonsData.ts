export interface ComparisonRow {
  feature: string;
  category: 'Economics & Fees' | 'Architecture & Speed' | 'Merchant Ownership' | 'Storefront & Ops';
  ferasetu: string;
  competitor: string;
  isFeraAdvantage: boolean;
  notes?: string;
}

export interface ComparisonFAQ {
  question: string;
  answer: string;
}

export interface CompetitorComparisonData {
  slug: string;
  competitorName: string;
  competitorCategory: string;
  title: string;
  metaDescription: string;
  h1: string;
  subheading: string;
  badge: string;
  targetQueries: string[];
  summaryQuote: string;
  pillarHighlights: {
    title: string;
    description: string;
    metric: string;
    metricLabel: string;
  }[];
  matrix: ComparisonRow[];
  whySwitchPoints?: {
    title: string;
    description: string;
    takeaway: string;
  }[];
  whySwitchReasons?: {
    title: string;
    description: string;
    takeaway: string;
  }[];
  migrationSteps: {
    step: number;
    title: string;
    detail: string;
  }[];
  faqs: ComparisonFAQ[];
}

export const COMPARISONS_DATA: Record<string, CompetitorComparisonData> = {
  'shopify-alternative': {
    slug: 'shopify-alternative',
    competitorName: 'Shopify',
    competitorCategory: 'Monthly fees + extra app costs',
    title: 'Shopify Alternative — 0% Commission | FeraSetu',
    metaDescription:
      'Compare FeraSetu vs Shopify. 0% platform commission, direct bank payouts, built-in WhatsApp ordering, and a 14-day free trial.',
    h1: 'A 0% Commission Shopify Alternative for Independent Shops',
    subheading:
      'Skip the 0.5%–2% third-party gateway surcharge and monthly app add-ons. FeraSetu gives you a direct online store, counter billing, and built-in WhatsApp ordering.',
    badge: '0% commission vs. up to 2% gateway surcharge',
    targetQueries: [
      'Shopify alternative',
      '0% commission Shopify alternative',
      'FeraSetu vs Shopify',
      'affordable Shopify alternative',
    ],
    summaryQuote:
      'Shopify charges monthly subscription fees plus an extra 0.5%–2.0% when you use your own payment provider, along with paid apps for WhatsApp ordering and tax invoices. FeraSetu charges 0% platform commission and includes those tools out of the box after a 14-day free trial.',
    pillarHighlights: [
      {
        title: '0% Platform Commission',
        description:
          'Shopify adds up to 2% extra when using external gateways. FeraSetu charges 0% commission on all plans so your sales settle straight to your bank.',
        metric: '0%',
        metricLabel: 'Platform cut',
      },
      {
        title: 'Direct Bank Payouts',
        description:
          'Connect your own payment account directly. Funds settle straight into your bank account on your provider schedule.',
        metric: 'Direct',
        metricLabel: 'Bank settlement',
      },
      {
        title: 'Built-in WhatsApp Orders',
        description:
          'Send formatted, itemized orders straight to your WhatsApp chat without paying monthly for third-party plugins.',
        metric: 'Built-in',
        metricLabel: 'No extra apps',
      },
      {
        title: '14-Day Free Trial',
        description:
          'Try Starter, Pro, or Business free for 14 days with custom domain support and automated tax invoices included on paid plans.',
        metric: '14 days',
        metricLabel: 'Free trial',
      },
    ],
    matrix: [],
    whySwitchReasons: [],
    migrationSteps: [],
    faqs: [],
  },

  'woocommerce-alternative': {
    slug: 'woocommerce-alternative',
    competitorName: 'WooCommerce',
    competitorCategory: 'Self-hosted WordPress plugin',
    title: 'WooCommerce Alternative — 0% Commission | FeraSetu',
    metaDescription:
      'Compare FeraSetu vs WooCommerce. Skip hosting upkeep, plugin conflicts, and manual security updates with a managed online store.',
    h1: 'A Managed WooCommerce Alternative With No Plugin Upkeep',
    subheading:
      'Tired of plugin updates breaking checkout and separate hosting bills? FeraSetu handles hosting, HTTPS, backups, and WhatsApp ordering in one place.',
    badge: 'Managed store vs. self-hosted WordPress',
    targetQueries: [
      'WooCommerce alternative',
      'managed store vs WooCommerce',
      'FeraSetu vs WooCommerce',
      'WordPress ecommerce alternative',
    ],
    summaryQuote:
      'WooCommerce is free to download, but hosting, security plugins, backups, and developer fixes add up quickly. FeraSetu includes hosting, automatic HTTPS, built-in WhatsApp ordering, and 0% commission with a 14-day free trial.',
    pillarHighlights: [
      {
        title: 'Zero Server Upkeep',
        description: 'No hosting panels, caching plugins, or emergency updates to manage.',
        metric: 'Managed',
        metricLabel: 'Hosting included',
      },
      {
        title: '0% Platform Commission',
        description: 'Both charge 0% commission on sales, without paying extra for WordPress maintenance.',
        metric: '0%',
        metricLabel: 'Platform cut',
      },
      {
        title: 'Fast Mobile Checkout',
        description: 'Lightweight storefronts designed to open quickly on mobile connections.',
        metric: 'Built-in',
        metricLabel: 'Mobile ready',
      },
      {
        title: 'One Simple Dashboard',
        description: 'Manage products, counter bills, online orders, and invoices in one workspace.',
        metric: '1 app',
        metricLabel: 'No plugin clashes',
      },
    ],
    matrix: [],
    whySwitchReasons: [],
    migrationSteps: [],
    faqs: [],
  },

  'bigcommerce-alternative': {
    slug: 'bigcommerce-alternative',
    competitorName: 'BigCommerce',
    competitorCategory: 'Revenue-capped SaaS plans',
    title: 'BigCommerce Alternative — Flat Plans | FeraSetu',
    metaDescription:
      'Compare FeraSetu vs BigCommerce. Keep flat monthly pricing with 0% commission and no forced annual sales-tier upgrades.',
    h1: 'A Simpler BigCommerce Alternative With No Sales Caps',
    subheading:
      'BigCommerce pushes stores into higher monthly tiers as annual sales grow. FeraSetu keeps pricing tied to catalog size and team needs with 0% sales commission.',
    badge: 'Flat catalog plans vs. annual sales caps',
    targetQueries: [
      'BigCommerce alternative',
      'flat pricing online store builder',
      'FeraSetu vs BigCommerce',
      'affordable BigCommerce competitor',
    ],
    summaryQuote:
      'BigCommerce automatically upgrades stores based on annual sales thresholds ($50k / $180k). FeraSetu keeps plans predictable with no revenue caps and a 14-day free trial.',
    pillarHighlights: [
      {
        title: 'No Sales Caps',
        description: 'Plans never jump automatically just because your store sells more this year.',
        metric: 'None',
        metricLabel: 'Revenue caps',
      },
      {
        title: '0% Platform Commission',
        description: 'Direct bank settlement through your own payment provider.',
        metric: '0%',
        metricLabel: 'Platform cut',
      },
      {
        title: 'Plain Visual Setup',
        description: 'No theme CLI or developer setup required to update prices and pages.',
        metric: 'No code',
        metricLabel: 'Easy editing',
      },
      {
        title: '14-Day Free Trial',
        description: 'Launch and test your store before paying for Starter, Pro, or Business.',
        metric: '14 days',
        metricLabel: 'Free trial',
      },
    ],
    matrix: [],
    whySwitchReasons: [],
    migrationSteps: [],
    faqs: [],
  },

  'dukaan-alternative': {
    slug: 'dukaan-alternative',
    competitorName: 'Dukaan',
    competitorCategory: 'Closed storefront SaaS',
    title: 'Dukaan Alternative — 0% Commission | FeraSetu',
    metaDescription:
      'Compare FeraSetu vs Dukaan. Own your customer records, connect your own payment account, and pay 0% platform commission.',
    h1: 'A Direct Dukaan Alternative Where You Own Your Customers',
    subheading:
      'Connect your own payment provider for direct bank payouts, keep full unmasked customer contact lists, and pay 0% FeraSetu commission.',
    badge: 'Direct payouts & full customer data export',
    targetQueries: [
      'Dukaan alternative',
      'online store vs Dukaan',
      'FeraSetu vs Dukaan',
      '0% commission store builder',
    ],
    summaryQuote:
      'Depending on plan, Dukaan can charge transaction fees or route payments through intermediary cycles. FeraSetu lets you keep your own customer records, connect direct payouts, and pay 0% platform commission.',
    pillarHighlights: [
      {
        title: 'Direct Bank Payouts',
        description: 'Funds settle straight to your linked bank account through your own payment provider.',
        metric: 'Direct',
        metricLabel: 'Bank payouts',
      },
      {
        title: '0% Platform Commission',
        description: 'Keep your order revenue across both counter sales and online checkout.',
        metric: '0%',
        metricLabel: 'Platform cut',
      },
      {
        title: 'Exportable Customer List',
        description: 'Full access to customer names, phone numbers, and order history anytime.',
        metric: '100%',
        metricLabel: 'Data exportable',
      },
      {
        title: '14-Day Free Trial',
        description: 'Test storefront setup, counter billing, and invoices before committing to a plan.',
        metric: '14 days',
        metricLabel: 'Free trial',
      },
    ],
    matrix: [],
    whySwitchReasons: [],
    migrationSteps: [],
    faqs: [],
  },

  'wix-squarespace-alternative': {
    slug: 'wix-squarespace-alternative',
    competitorName: 'Wix & Squarespace',
    competitorCategory: 'General website builders',
    title: 'Wix & Squarespace Alternative | FeraSetu',
    metaDescription:
      'Compare FeraSetu vs Wix and Squarespace. Storefronts built for selling with counter billing, WhatsApp ordering, and 0% commission.',
    h1: 'A Commerce-First Alternative to Wix & Squarespace',
    subheading:
      'General site builders treat inventory, counter bills, and checkout as add-ons. FeraSetu is focused on daily retail selling with fast mobile pages and 0% commission.',
    badge: 'Store-first workflow vs. general site builders',
    targetQueries: [
      'Wix eCommerce alternative',
      'Squarespace commerce alternative',
      'FeraSetu vs Wix',
      'FeraSetu vs Squarespace',
    ],
    summaryQuote:
      'Wix and Squarespace are built primarily for brochure websites and add higher-tier fees for online checkout. FeraSetu focuses on fast mobile stores, synced counter inventory, and 0% commission.',
    pillarHighlights: [
      {
        title: 'Built for Selling',
        description: 'Inventory, orders, tax invoices, and counter bills are core features, not add-ons.',
        metric: '100%',
        metricLabel: 'Retail focus',
      },
      {
        title: 'Fast Mobile Loads',
        description: 'No heavy drag-and-drop wrapper code slowing down shoppers on mobile.',
        metric: 'Fast',
        metricLabel: 'Mobile storefront',
      },
      {
        title: '0% Platform Commission',
        description: 'Never pay extra transaction percentages on lower-tier plans.',
        metric: '0%',
        metricLabel: 'Platform cut',
      },
      {
        title: 'WhatsApp Ordering',
        description: 'Share your catalog link and accept itemized WhatsApp orders out of the box.',
        metric: 'Built-in',
        metricLabel: 'Order drawer',
      },
    ],
    matrix: [],
    whySwitchReasons: [],
    migrationSteps: [],
    faqs: [],
  },

  'marketplace-alternative': {
    slug: 'marketplace-alternative',
    competitorName: 'Online Marketplaces',
    competitorCategory: '15%–30% commission marketplaces',
    title: 'Marketplace Alternative — 0% Commission | FeraSetu',
    metaDescription:
      'Compare FeraSetu vs online marketplaces. Stop paying 15%–30% commissions and keep direct contact with your repeat customers.',
    h1: 'Keep Your Customers Instead of Paying 15%–30% Marketplace Fees',
    subheading:
      'Marketplaces hide buyer contact details and take a steep cut on every order. FeraSetu gives you your own branded store link, direct payouts, and 0% commission.',
    badge: '0% commission vs. 15%–30% marketplace fees',
    targetQueries: [
      'marketplace alternative',
      'sell online without marketplace commission',
      'own customer data ecommerce',
      'direct online store vs marketplace',
    ],
    summaryQuote:
      'Online marketplaces hide customer phone numbers and take 15%–30% per order. FeraSetu gives you your own store link, full buyer contact access, direct payouts, and 0% commission.',
    pillarHighlights: [
      {
        title: '0% Platform Commission',
        description: 'Keep your margins instead of losing 15%–30% on every sale.',
        metric: '0%',
        metricLabel: 'Platform cut',
      },
      {
        title: 'Direct Customer List',
        description: 'See buyer names, phone numbers, and order histories with no masking.',
        metric: '100%',
        metricLabel: 'Unmasked records',
      },
      {
        title: 'Direct Bank Payouts',
        description: 'Get paid straight to your bank account instead of waiting 7–15 days.',
        metric: 'Direct',
        metricLabel: 'No long holds',
      },
      {
        title: 'Your Own Brand',
        description: 'No competitor ads or sponsored clones appearing under your listings.',
        metric: 'No ads',
        metricLabel: 'On your storefront',
      },
    ],
    matrix: [],
    whySwitchReasons: [],
    migrationSteps: [],
    faqs: [],
  },
};
