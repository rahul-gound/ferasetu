import { useMemo } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  ArrowRight,
  HelpCircle,
  ChevronRight,
} from 'lucide-react';
import PublicLayout from '../../components/public/PublicLayout';
import SEOHead from '../../components/seo/SEOHead';
import { COMPARISONS_DATA, type CompetitorComparisonData } from '../../content/comparisonsData';
import { useAuth } from '../../contexts/AuthContext';
import { useMarket } from '../../contexts/MarketContext';
import {
  PRIMARY_CTA_LABEL,
  TRIAL_DAYS,
  getMarketCopy,
  getMarketPlans,
} from '../../config/plans';
import { ComparisonVersusBadge, FeraSetuLogoBadge, getCompetitorLogo } from '../../components/compare/CompetitorLogos';

function localizeComparison(
  base: CompetitorComparisonData,
  market: ReturnType<typeof useMarket>['market'],
  formatPrice: (amount: number) => string
): CompetitorComparisonData {
  const plans = getMarketPlans(market);
  const marketCopy = getMarketCopy(market);
  const starter = plans.find((p) => p.id === 'starter') ?? plans[0];
  const pro = plans.find((p) => p.id === 'pro') ?? plans[1];
  const business = plans.find((p) => p.id === 'business') ?? plans[2];
  const isIndia = market === 'IN';
  const gw = marketCopy.gatewayLabel;
  const inv = marketCopy.taxInvoiceLabel;
  const invShort = marketCopy.taxInvoiceShort;

  const entryRow = {
    feature: 'Monthly Starting Price',
    category: 'Economics & Fees' as const,
    ferasetu: `${formatPrice(starter.price.monthly)}/mo Starter (${TRIAL_DAYS}-day free trial)`,
    competitor: '',
    isFeraAdvantage: true,
    notes: `All FeraSetu plans include a ${TRIAL_DAYS}-day free trial before billing starts.`,
  };

  const commissionRow = (competitorText: string, adv = true) => ({
    feature: 'Platform Transaction Commission',
    category: 'Economics & Fees' as const,
    ferasetu: `0% (${formatPrice(0)} platform fee on all plans)`,
    competitor: competitorText,
    isFeraAdvantage: adv,
    notes: `Merchant pays only standard ${gw} processing fees.`,
  });

  const dataRow = (competitorText: string) => ({
    feature: 'Customer Contact Ownership',
    category: 'Merchant Ownership' as const,
    ferasetu: 'Unmasked buyer names, phones & order history (CSV export anytime)',
    competitor: competitorText,
    isFeraAdvantage: true,
  });

  const whatsappRow = (competitorText: string) => ({
    feature: 'WhatsApp Order Checkout',
    category: 'Storefront & Ops' as const,
    ferasetu: 'Built-in 1-click WhatsApp order drawer',
    competitor: competitorText,
    isFeraAdvantage: true,
  });

  const invoiceRow = (competitorText: string) => ({
    feature: `Automated ${inv}s`,
    category: 'Storefront & Ops' as const,
    ferasetu: isIndia
      ? 'Built-in GST invoices with HSN/SAC codes'
      : `Built-in ${inv}s per confirmed order`,
    competitor: competitorText,
    isFeraAdvantage: true,
  });

  const commonSteps = (fromName: string) => [
    {
      step: 1,
      title: `Export Your Products from ${fromName}`,
      detail: `Download your product CSV (titles, prices, SKUs, and stock counts) from ${fromName}.`,
    },
    {
      step: 2,
      title: `Start Your ${TRIAL_DAYS}-Day Free Trial`,
      detail: 'Create your FeraSetu account and claim your store link (yourshop.ferasetu.store).',
    },
    {
      step: 3,
      title: `Import CSV & Connect ${gw}`,
      detail: `Upload your catalog, connect ${gw}, and take orders with 0% commission.`,
    },
  ];

  const commonFaqs = (fromName: string) => [
    {
      question: `Does FeraSetu charge sales commission like ${fromName}?`,
      answer: `No. FeraSetu charges 0% platform commission across Starter, Pro, and Business. You pay only standard ${gw} transaction fees on online orders.`,
    },
    {
      question: 'How does the 14-day free trial work?',
      answer: `Try FeraSetu free for ${TRIAL_DAYS} days. After the trial, plans start at ${formatPrice(starter.price.monthly)}/mo in ${marketCopy.regionName} (${formatPrice(pro.price.monthly)}/mo Pro, ${formatPrice(business.price.monthly)}/mo Business).`,
    },
    {
      question: 'Can I connect my existing custom domain?',
      answer: `Yes. Pro (${formatPrice(pro.price.monthly)}/mo) and Business (${formatPrice(business.price.monthly)}/mo) include custom domain setup with automatic HTTPS.`,
    },
    {
      question: `Are ${inv}s included?`,
      answer: `Yes. Every confirmed order can generate a downloadable ${invShort} without paying for a separate plugin.`,
    },
  ];

  switch (base.slug) {
    case 'shopify-alternative': {
      const shopifyRange = isIndia ? '₹1,999–₹22,680/mo' : '$39–$399/mo';
      const shopifyEntry = isIndia ? '~₹1,999/mo Basic tier' : '$39/mo Basic tier';
      const appAddon = isIndia ? '₹1,500–₹4,000/mo' : '$20–$50/mo';
      const appStack = isIndia ? '₹5,000–₹16,000' : '$60–$200';
      const vol = isIndia ? 1000000 : 50000;
      const loss = Math.round(vol * 0.02);
      return {
        ...base,
        summaryQuote: `Shopify charges ${shopifyRange} plus a 0.5%–2.0% surcharge when you use an external payment provider, along with extra monthly app bills for WhatsApp ordering and ${invShort}s. FeraSetu charges 0% platform commission and includes those tools out of the box after a ${TRIAL_DAYS}-day free trial.`,
        pillarHighlights: [
          {
            title: '0% Platform Commission',
            description: `Shopify adds up to 2% extra when using external gateways. FeraSetu charges ${formatPrice(0)} commission so your revenue settles directly via ${gw}.`,
            metric: '0%',
            metricLabel: 'Platform cut',
          },
          {
            title: 'Direct Bank Payouts',
            description: `Connect ${gw} directly so payouts land straight in your bank account on your provider schedule.`,
            metric: gw,
            metricLabel: 'Direct payouts',
          },
          {
            title: 'Built-in WhatsApp Orders',
            description: `Skip ${appAddon} third-party apps. FeraSetu formats itemized orders straight to your WhatsApp chat.`,
            metric: 'Built-in',
            metricLabel: 'No extra apps',
          },
          {
            title: 'Transparent Flat Plans',
            description: `${TRIAL_DAYS}-day free trial, then ${formatPrice(starter.price.monthly)}/mo (Starter), ${formatPrice(pro.price.monthly)}/mo (Pro), or ${formatPrice(business.price.monthly)}/mo (Business).`,
            metric: `${TRIAL_DAYS} days`,
            metricLabel: 'Free trial',
          },
        ],
        matrix: [
          commissionRow('0.5% – 2.0% surcharge for external gateways'),
          { ...entryRow, competitor: shopifyEntry },
          {
            feature: 'Custom Domain Connection',
            category: 'Merchant Ownership',
            ferasetu: `Included on Pro (${formatPrice(pro.price.monthly)}/mo) + ferasetu.store link on all plans`,
            competitor: `Included on paid plans (${shopifyEntry} min)`,
            isFeraAdvantage: true,
          },
          dataRow('Full data access, tied to proprietary ecosystem'),
          whatsappRow(`Requires paid apps (${appAddon})`),
          invoiceRow('Often requires paid App Store plugins'),
          {
            feature: 'Counter & Online Inventory Sync',
            category: 'Storefront & Ops',
            ferasetu: 'Built-in for physical stores',
            competitor: 'POS add-on fees apply for extra features',
            isFeraAdvantage: true,
          },
        ],
        whySwitchReasons: [
          {
            title: 'Skip the Third-Party Gateway Surcharge',
            description: `At ${formatPrice(vol)} in monthly sales, a 2% external gateway fee costs ${formatPrice(loss)}/month. FeraSetu charges 0% commission.`,
            takeaway: 'Save up to 2% on monthly gross sales.',
          },
          {
            title: 'Avoid Monthly App Creep',
            description: `Adding WhatsApp ordering and ${invShort}s via third-party apps can add ${appStack}/month in extra software bills. FeraSetu includes them natively.`,
            takeaway: 'One predictable monthly plan.',
          },
          {
            title: 'Run Counter & Web From One Stock List',
            description: 'Every walk-in sale updates your online store stock right away so you avoid double-selling.',
            takeaway: 'One inventory, one order list.',
          },
        ],
        migrationSteps: commonSteps('Shopify'),
        faqs: commonFaqs('Shopify'),
      };
    }

    case 'woocommerce-alternative': {
      const hostCost = isIndia ? '₹1,500–₹8,000/mo' : '$30–$100/mo';
      const pluginCost = isIndia ? '₹4,000–₹8,000/yr' : '$49–$99/yr each';
      return {
        ...base,
        summaryQuote: `WooCommerce is free to install, but reliable hosting (${hostCost}), security plugins, backups, and maintenance add up. FeraSetu bundles hosting, HTTPS, WhatsApp ordering, and ${invShort}s starting at ${formatPrice(starter.price.monthly)}/mo after a ${TRIAL_DAYS}-day free trial.`,
        matrix: [
          {
            feature: 'Hosting & Maintenance',
            category: 'Architecture & Speed',
            ferasetu: 'Fully managed hosting & HTTPS included',
            competitor: `Self-managed (${hostCost} + updates)`,
            isFeraAdvantage: true,
          },
          commissionRow('0% (plus hosting & plugin license costs)', false),
          { ...entryRow, competitor: `${hostCost} typical hosting & upkeep` },
          {
            feature: 'Plugin Conflicts',
            category: 'Architecture & Speed',
            ferasetu: 'One maintained platform — no plugin clashes',
            competitor: 'Frequent version conflicts after updates',
            isFeraAdvantage: true,
          },
          whatsappRow(`Requires third-party plugins (${pluginCost})`),
          invoiceRow(`Requires separate plugins (${pluginCost})`),
        ],
        whySwitchReasons: [
          {
            title: 'Stop Fixing Broken Updates',
            description: 'One mismatched WordPress plugin update can break checkout during busy hours. FeraSetu ships as a single maintained system.',
            takeaway: 'No developer emergencies.',
          },
          {
            title: 'Predictable Monthly Cost',
            description: `Skip separate hosting, SSL, backup, and ${invShort} bills. Everything is included from ${formatPrice(starter.price.monthly)}/mo.`,
            takeaway: 'One clear bill per month.',
          },
        ],
        migrationSteps: commonSteps('WooCommerce'),
        faqs: commonFaqs('WooCommerce'),
      };
    }

    case 'bigcommerce-alternative': {
      const bcRange = isIndia ? '₹3,200–₹33,000/mo' : '$39–$399/mo';
      const cap1 = isIndia ? '₹42L/yr' : '$50,000/yr';
      const cap2 = isIndia ? '₹1.5Cr/yr' : '$180,000/yr';
      return {
        ...base,
        summaryQuote: `BigCommerce automatically upgrades stores based on annual sales (${cap1} and ${cap2} limits). FeraSetu keeps flat pricing (${formatPrice(starter.price.monthly)}–${formatPrice(business.price.monthly)}/mo) with 0% commission and a ${TRIAL_DAYS}-day free trial.`,
        matrix: [
          {
            feature: 'Forced Upgrades on Sales Growth',
            category: 'Economics & Fees',
            ferasetu: 'Never — no annual revenue caps',
            competitor: `Yes (${cap1} and ${cap2} tier caps)`,
            isFeraAdvantage: true,
          },
          commissionRow('0% (with forced revenue tier jumps)'),
          { ...entryRow, competitor: bcRange },
          whatsappRow('Requires third-party connectors'),
          invoiceRow('Requires accounting add-ons'),
          dataRow('Exportable, tied to enterprise admin workflows'),
        ],
        whySwitchReasons: [
          {
            title: 'Keep Your Plan as Revenue Grows',
            description: `BigCommerce pushes growing shops to higher plans automatically. FeraSetu stays flat based on catalog size and team needs.`,
            takeaway: 'No penalty for selling more.',
          },
          {
            title: 'Built for Everyday Shopkeepers',
            description: 'Update prices, confirm orders, and download invoices from your phone without enterprise setup overhead.',
            takeaway: 'Faster daily store operations.',
          },
        ],
        migrationSteps: commonSteps('BigCommerce'),
        faqs: commonFaqs('BigCommerce'),
      };
    }

    case 'dukaan-alternative': {
      return {
        ...base,
        summaryQuote: `FeraSetu lets you connect your own ${gw} account for direct bank payouts, export full customer contact lists anytime, and pay 0% platform commission after a ${TRIAL_DAYS}-day free trial.`,
        matrix: [
          {
            feature: 'Payment Settlement Flow',
            category: 'Merchant Ownership',
            ferasetu: `Direct to your bank account via ${gw}`,
            competitor: 'Platform intermediary or wallet cycle on some plans',
            isFeraAdvantage: true,
          },
          commissionRow('0.99% – 4.99% depending on plan / payment mode'),
          { ...entryRow, competitor: 'Paid subscription required after short trial' },
          invoiceRow('Basic invoicing; extras may require upgrades'),
          dataRow('Platform controls some customer touchpoints'),
        ],
        whySwitchReasons: [
          {
            title: 'Direct Payouts to Your Bank',
            description: `With ${gw} linked directly to your store, FeraSetu never sits in between your sales and your bank account.`,
            takeaway: 'Clear cash flow on every order.',
          },
          {
            title: 'Full Ownership of Buyer Records',
            description: 'Download unmasked customer names, phone numbers, and order histories anytime with zero exit fee.',
            takeaway: 'Keep direct repeat customers.',
          },
        ],
        migrationSteps: commonSteps('Dukaan'),
        faqs: commonFaqs('Dukaan'),
      };
    }

    case 'wix-squarespace-alternative': {
      const wsEntry = isIndia ? '₹2,200–₹5,400/mo' : '$27–$65/mo';
      return {
        ...base,
        summaryQuote: `Wix and Squarespace charge ${wsEntry} for checkout plans and focus on general websites. FeraSetu focuses on fast mobile selling, synced counter stock, WhatsApp orders, and 0% commission after a ${TRIAL_DAYS}-day free trial.`,
        matrix: [
          { ...entryRow, competitor: `${wsEntry} minimum to accept payments` },
          commissionRow('0% on higher tiers; 3% on Squarespace Business'),
          {
            feature: 'Mobile Storefront Speed',
            category: 'Architecture & Speed',
            ferasetu: 'Lightweight mobile storefront pages',
            competitor: 'Heavier drag-and-drop script bundles',
            isFeraAdvantage: true,
          },
          whatsappRow('Requires external embed widgets'),
          invoiceRow(`Limited native ${invShort} options`),
        ],
        whySwitchReasons: [
          {
            title: 'Faster Mobile Checkout',
            description: 'Shoppers browse and check out quickly on phones without waiting for bloated site-builder scripts.',
            takeaway: 'Fewer abandoned carts on mobile.',
          },
          {
            title: 'Commerce Pricing That Fits Small Shops',
            description: `Start your ${TRIAL_DAYS}-day free trial and continue from ${formatPrice(starter.price.monthly)}/mo in ${marketCopy.regionName} with 0% sales commission.`,
            takeaway: 'No surprise transaction fees.',
          },
        ],
        migrationSteps: commonSteps('Wix / Squarespace'),
        faqs: commonFaqs('Wix & Squarespace'),
      };
    }

    case 'marketplace-alternative':
    default: {
      return {
        ...base,
        summaryQuote: `Online marketplaces hide buyer phone numbers and take 15%–30% on every sale. FeraSetu gives you your own branded store link, direct ${gw} payouts, and 0% commission after a ${TRIAL_DAYS}-day free trial.`,
        matrix: [
          commissionRow('15% – 30% commission + listing & closing fees'),
          {
            feature: 'Customer Contact Details',
            category: 'Merchant Ownership',
            ferasetu: 'Full unmasked names, phones & addresses',
            competitor: 'Masked / retained by the marketplace',
            isFeraAdvantage: true,
          },
          {
            feature: 'Payment Payout Timing',
            category: 'Economics & Fees',
            ferasetu: `Direct settlement via ${gw}`,
            competitor: '7–15 day holding cycle',
            isFeraAdvantage: true,
          },
          {
            feature: 'Competitor Ads on Your Products',
            category: 'Architecture & Speed',
            ferasetu: 'None — your brand only',
            competitor: 'Sponsored listings shown on your pages',
            isFeraAdvantage: true,
          },
          { ...entryRow, competitor: 'Storage, ad & fulfillment fees stack up' },
        ],
        whySwitchReasons: [
          {
            title: 'Keep 15%–30% More Margin',
            description: 'Redirect repeat buyers to your own store link and keep 100% of sales after standard gateway processing.',
            takeaway: 'Protect your net profit per order.',
          },
          {
            title: 'Build Direct Repeat Customers',
            description: 'Stay in touch with your buyers directly and own your full order history.',
            takeaway: 'Export your list anytime.',
          },
        ],
        migrationSteps: commonSteps('your marketplace portal'),
        faqs: commonFaqs('online marketplaces'),
      };
    }
  }
}

export default function CompetitorComparisonPage() {
  const { slug } = useParams<{ slug: string }>();
  const { register } = useAuth();
  const { market, formatPrice } = useMarket();

  const data = useMemo(() => {
    if (!slug) return null;
    const raw = COMPARISONS_DATA[slug];
    if (!raw) return null;
    return localizeComparison(raw, market, formatPrice);
  }, [slug, market, formatPrice]);

  if (!data) {
    return <Navigate to="/compare" replace />;
  }

  const faqSchema = {
    '@type': 'FAQPage',
    mainEntity: data.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };

  const breadcrumbs = [
    { name: 'Home', url: '/' },
    { name: 'Compare Platforms', url: '/compare' },
    { name: `${data.competitorName} Alternative`, url: `/compare/${data.slug}` },
  ];

  return (
    <PublicLayout>
      <SEOHead
        title={data.title}
        description={data.metaDescription}
        breadcrumbs={breadcrumbs}
        structuredData={faqSchema}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 md:pt-16 md:pb-24 border-b border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-6">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-medium text-[#475569] mb-6">
            <Link to="/" className="hover:text-[#1D4ED8] transition-colors">
              Home
            </Link>
            <ChevronRight size={12} className="text-slate-400" />
            <Link to="/compare" className="hover:text-[#1D4ED8] transition-colors">
              Compare
            </Link>
            <ChevronRight size={12} className="text-slate-400" />
            <span className="text-[#0F172A] font-semibold">{data.competitorName} Alternative</span>
          </nav>

          <div className="mb-5">
            <ComparisonVersusBadge slug={data.slug} competitorName={data.competitorName} size={42} showLabels={true} />
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] border border-blue-200 text-xs font-semibold text-[#1E40AF] mb-5">
            <span>{data.badge}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold text-[#0F172A] tracking-tight leading-[1.15] max-w-4xl mb-6">
            {data.h1}
          </h1>

          <p className="text-lg md:text-xl text-[#334155] leading-relaxed max-w-3xl mb-8">
            {data.subheading}
          </p>

          <div className="p-5 md:p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 max-w-3xl mb-8 text-sm md:text-base text-[#334155] leading-relaxed font-medium">
            <span className="font-bold text-[#0F172A]">Summary: </span>
            {data.summaryQuote}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => register()}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 px-6 rounded-2xl bg-[#C2410C] text-white font-semibold text-sm hover:bg-[#9A3412] transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:ring-offset-2"
            >
              <span>{PRIMARY_CTA_LABEL}</span>
              <ArrowRight size={16} />
            </button>
            <Link
              to="/pricing"
              className="inline-flex min-h-[48px] items-center justify-center px-5 rounded-2xl border border-slate-300 bg-white text-[#0F172A] font-semibold text-sm hover:bg-[#F8FAFC] transition-colors"
            >
              View pricing
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-[#475569] font-medium">
            <span>{TRIAL_DAYS}-day free trial</span>
            <span>·</span>
            <span>0% sales commission</span>
            <span>·</span>
            <span>Direct bank payouts</span>
          </div>
        </div>
      </section>

      {/* 4 Core Pillars Ribbon */}
      <section className="py-14 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {data.pillarHighlights.map((pillar, idx) => (
              <div
                key={idx}
                className="p-6 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-[#1D4ED8] tracking-tight mb-1 tabular-nums">
                    {pillar.metric}
                  </div>
                  <div className="text-xs font-semibold text-[#475569] mb-3">
                    {pillar.metricLabel}
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A] mb-2">{pillar.title}</h2>
                  <p className="text-xs text-[#334155] leading-relaxed">{pillar.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Side-by-Side Comparison Table */}
      <section className="py-16 md:py-24 bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <div className="mb-3">
              <ComparisonVersusBadge slug={data.slug} competitorName={data.competitorName} size={30} />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Fees &amp; Features Side by Side
            </h2>
            <p className="text-sm text-[#475569] mt-2">
              Based on published pricing pages and everyday store workflows.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
            <table className="w-full text-left border-collapse bg-white">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC]">
                  <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-[#475569] w-1/3">
                    Feature
                  </th>
                  <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-[#1E40AF] bg-[#EFF6FF] w-1/3">
                    <div className="flex items-center gap-2">
                      <FeraSetuLogoBadge size={24} />
                      <span>FeraSetu</span>
                    </div>
                  </th>
                  <th className="py-4 px-6 text-xs font-bold uppercase tracking-wider text-[#334155] w-1/3">
                    <div className="flex items-center gap-2">
                      {getCompetitorLogo(data.slug, 24)}
                      <span>{data.competitorName}</span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {data.matrix.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-4 px-6 align-top">
                      <div className="font-bold text-[#0F172A]">{row.feature}</div>
                      <div className="text-[11px] font-medium text-[#475569] mt-0.5">
                        {row.category}
                      </div>
                      {row.notes && (
                        <p className="text-xs text-[#475569] mt-1 leading-relaxed">{row.notes}</p>
                      )}
                    </td>
                    <td className="py-4 px-6 align-top bg-[#EFF6FF]/35 font-medium text-[#0F172A]">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{row.ferasetu}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 align-top text-[#334155]">
                      <div className="flex items-start gap-2">
                        {row.isFeraAdvantage ? (
                          <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 size={18} className="text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <span>{row.competitor}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Why Switch */}
      <section className="py-16 md:py-24 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="max-w-2xl mb-12">
            <div className="flex items-center gap-3">
              {getCompetitorLogo(data.slug, 32)}
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Why shopkeepers switch from {data.competitorName}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {(data.whySwitchPoints || data.whySwitchReasons || []).map((point, idx) => (
              <div
                key={idx}
                className="p-8 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center font-bold text-base mb-6 border border-blue-100">
                    {idx + 1}
                  </div>
                  <h3 className="text-lg font-bold text-[#0F172A] mb-3">{point.title}</h3>
                  <p className="text-sm text-[#334155] leading-relaxed mb-6">{point.description}</p>
                </div>
                <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-[#0F172A] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                  <span>{point.takeaway}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Step Migration */}
      <section className="py-16 md:py-20 bg-white border-b border-slate-200">
        <div className="max-w-[1000px] mx-auto px-6">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Move from {data.competitorName} in 3 steps
            </h2>
            <p className="text-sm text-[#334155] mt-2">
              No developer needed. Your domain, catalog, and buyer records move cleanly.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {data.migrationSteps.map((step) => (
              <div key={step.step} className="p-6 rounded-xl bg-[#F8FAFC] border border-slate-200">
                <div className="text-xs font-bold text-[#1D4ED8] mb-2">
                  Step {step.step}
                </div>
                <h3 className="text-base font-bold text-[#0F172A] mb-2">{step.title}</h3>
                <p className="text-xs text-[#334155] leading-relaxed">{step.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 md:py-24 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-[900px] mx-auto px-6">
          <div className="text-center max-w-xl mx-auto mb-14">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Common switching questions
            </h2>
          </div>

          <div className="space-y-4">
            {data.faqs.map((faq, idx) => (
              <div key={idx} className="p-6 rounded-xl bg-white border border-slate-200 shadow-sm">
                <h3 className="text-base font-bold text-[#0F172A] mb-2 flex items-start gap-2.5">
                  <HelpCircle size={18} className="text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{faq.question}</span>
                </h3>
                <p className="text-sm text-[#334155] leading-relaxed pl-7">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Competitor Hub Switcher */}
      <section className="py-12 bg-white border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="text-xs font-bold uppercase tracking-wider text-[#475569] mb-4">
            Compare other platforms
          </div>
          <div className="flex flex-wrap gap-2.5">
            {Object.values(COMPARISONS_DATA).map((comp) => (
              <Link
                key={comp.slug}
                to={`/compare/${comp.slug}`}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors border ${
                  comp.slug === data.slug
                    ? 'bg-[#EFF6FF] border-blue-200 text-[#1E40AF]'
                    : 'bg-[#F8FAFC] border-slate-200 text-[#334155] hover:bg-slate-100 hover:text-[#0F172A]'
                }`}
              >
                vs. {comp.competitorName}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 md:py-20 bg-[#0B1F3A] text-white">
        <div className="max-w-[900px] mx-auto px-6 text-center">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">
            Own your customer list. Keep your sales revenue.
          </h2>
          <p className="text-base text-[#CBD5E1] max-w-xl mx-auto mb-8">
            Start your {TRIAL_DAYS}-day free trial on a{' '}
            <span className="font-mono text-white">ferasetu.store</span> link with 0% sales commission.
          </p>

          <div className="flex flex-wrap justify-center gap-4">
            <button
              type="button"
              onClick={() => register()}
              className="btn-tactile inline-flex min-h-[48px] items-center justify-center gap-2 px-7 rounded-2xl bg-[#C2410C] text-white font-semibold text-sm hover:bg-[#9A3412] transition-colors cursor-pointer"
            >
              <span>{PRIMARY_CTA_LABEL}</span>
              <ArrowRight size={16} />
            </button>
            <Link
              to="/pricing"
              className="inline-flex min-h-[48px] items-center justify-center px-6 rounded-2xl border border-white/25 bg-white/10 text-white font-semibold text-sm hover:bg-white/20 transition-colors"
            >
              View pricing
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
