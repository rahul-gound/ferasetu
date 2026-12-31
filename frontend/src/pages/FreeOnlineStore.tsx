import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ShieldCheck,
  Store,
  Zap,
} from 'lucide-react';
import SEO from '../components/SEO';
import PublicLayout from '../components/public/PublicLayout';
import { Button } from '../components/ui/button';
import { useLanguage } from '../contexts/LanguageContext';
import { useMarket } from '../contexts/MarketContext';
import {
  AI_CREDITS_EXPLANATION,
  PRIMARY_CTA_LABEL,
  STORE_DOMAIN,
  TRIAL_DAYS,
  YEARLY_SAVINGS_LABEL,
  getMarketCopy,
  getMarketPlans,
} from '../config/plans';

const STORE_EXAMPLE = `yourshop.${STORE_DOMAIN}`;

export default function FreeOnlineStore() {
  const { getLocalizedLink } = useLanguage();
  const { market, formatPrice } = useMarket();
  const plans = useMemo(() => getMarketPlans(market), [market]);
  const marketCopy = useMemo(() => getMarketCopy(market), [market]);
  const starterPlan = plans.find((p) => p.id === 'starter') ?? plans[0];
  const proPlan = plans.find((p) => p.id === 'pro') ?? plans[1];
  const bizPlan = plans.find((p) => p.id === 'business') ?? plans[2];

  const trialFaqs = useMemo(
    () => [
      {
        q: 'How does the 14-day free trial work?',
        a: `Every FeraSetu plan (Starter, Pro, and Business) starts with a ${TRIAL_DAYS}-day free trial. You can add products, set up ${marketCopy.gatewayLabel} payments, share your ${STORE_EXAMPLE} link, and test checkout before paying.`,
      },
      {
        q: 'Is there a permanent free plan?',
        a: `No. FeraSetu uses simple paid plans starting at ${formatPrice(starterPlan.price.monthly)}/month in ${marketCopy.regionName} after your ${TRIAL_DAYS}-day free trial. That keeps the platform sustainable with zero marketplace commissions and zero ads on your storefront.`,
      },
      {
        q: 'Does FeraSetu take any commission on my sales?',
        a: `No. FeraSetu charges 0% platform commission across every plan during and after your trial. Standard processing fees from ${marketCopy.gatewayLabel} apply only on online transactions.`,
      },
      {
        q: 'What do FeraSetu AI credits include?',
        a: AI_CREDITS_EXPLANATION,
      },
      {
        q: 'What happens if I cancel during the trial?',
        a: 'You can cancel anytime from your account settings with no exit fee or surprise charge. Your product and customer records stay exportable.',
      },
    ],
    [marketCopy, starterPlan.price.monthly, formatPrice]
  );

  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: trialFaqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://ferasetu.com/' },
      {
        '@type': 'ListItem',
        position: 2,
        name: '14-Day Free Trial',
        item: 'https://ferasetu.com/free-online-store/',
      },
    ],
  };

  const comparisonRows = [
    {
      feature: `Monthly price (after ${TRIAL_DAYS}-day trial)`,
      starter: `${formatPrice(starterPlan.price.monthly)}/mo`,
      pro: `${formatPrice(proPlan.price.monthly)}/mo`,
      business: `${formatPrice(bizPlan.price.monthly)}/mo`,
    },
    {
      feature: 'Product catalog limit',
      starter: `${starterPlan.limits.products} products`,
      pro: `${proPlan.limits.products} products`,
      business: 'Unlimited',
    },
    {
      feature: 'Platform sales commission',
      starter: '0%',
      pro: '0%',
      business: '0%',
    },
    {
      feature: 'FeraSetu AI credits / month',
      starter: `${starterPlan.limits.aiCreditsPerMonth} credits`,
      pro: `${proPlan.limits.aiCreditsPerMonth} credits`,
      business: `${bizPlan.limits.aiCreditsPerMonth.toLocaleString()} credits`,
    },
    {
      feature: `Direct payments (${marketCopy.gatewayLabel})`,
      starter: 'Included',
      pro: 'Included',
      business: 'Included',
    },
    {
      feature: `Automatic ${marketCopy.taxInvoiceLabel}s`,
      starter: 'Included',
      pro: 'Included',
      business: 'Included',
    },
    {
      feature: 'Custom domain (yourshop.com)',
      starter: 'Subdomain only',
      pro: 'Included',
      business: 'Included',
    },
    {
      feature: 'Staff accounts',
      starter: `${starterPlan.limits.staffAccounts}`,
      pro: `${proPlan.limits.staffAccounts}`,
      business: `${bizPlan.limits.staffAccounts}`,
    },
  ];

  return (
    <PublicLayout>
      <SEO
        title={`Start Your ${TRIAL_DAYS}-Day Free Trial — 0% Commission | FeraSetu`}
        description={`Try FeraSetu free for ${TRIAL_DAYS} days with 0% sales commission, direct ${marketCopy.gatewayLabel} payouts, and automated ${marketCopy.taxInvoiceShort}s.`}
        type="website"
        canonicalPath="/free-online-store"
        structuredData={{
          '@graph': [faqSchema, breadcrumbSchema],
        }}
      />

      {/* Hero Section */}
      <section className="bg-[#F8FAFC] pt-14 pb-16 md:pt-20 md:pb-24 border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF7ED] border border-[#FED7AA] text-[#9A3412] text-xs sm:text-sm font-semibold mb-6">
            <Zap size={15} aria-hidden="true" />
            <span>{TRIAL_DAYS}-day free trial · {YEARLY_SAVINGS_LABEL} on yearly billing</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#0F172A] tracking-tight leading-[1.12] max-w-3xl mx-auto mb-6">
            Launch your online store with a {TRIAL_DAYS}-day free trial and 0% commission
          </h1>

          <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-2xl mx-auto mb-8">
            Test every storefront, counter billing, and order workflow for {TRIAL_DAYS} days. Paid plans start at{' '}
            <strong className="font-semibold text-[#0F172A] tabular-nums">
              {formatPrice(starterPlan.price.monthly)}/month
            </strong>{' '}
            in {marketCopy.regionName} — with zero commission taken from your sales.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-10">
            <Button asChild variant="brand" size="xl" className="w-full sm:w-auto">
              <Link to={getLocalizedLink('/register')}>
                <span>{PRIMARY_CTA_LABEL}</span>
                <ArrowRight size={18} strokeWidth={2} />
              </Link>
            </Button>
            <Button asChild variant="outline" size="xl" className="w-full sm:w-auto">
              <Link to={getLocalizedLink('/pricing')}>View full pricing</Link>
            </Button>
          </div>

          <div className="flex flex-wrap justify-center items-center gap-6 text-xs sm:text-sm text-[#334155] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={16} className="text-[#1D4ED8]" aria-hidden="true" /> {TRIAL_DAYS}-day free trial
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={16} className="text-[#1D4ED8]" aria-hidden="true" /> 0% platform commission
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={16} className="text-[#1D4ED8]" aria-hidden="true" /> Direct {marketCopy.gatewayLabel} payouts
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 size={16} className="text-[#1D4ED8]" aria-hidden="true" /> Cancel anytime
            </span>
          </div>
        </div>
      </section>

      {/* What Is Included In Your Trial */}
      <section className="py-16 md:py-24 bg-white">
        <div className="max-w-[1100px] mx-auto px-5 sm:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold text-[#0F172A] tracking-tight mb-3">
              Clear expectations from day one
            </h2>
            <p className="text-[#334155] text-base leading-relaxed">
              No misleading &ldquo;free forever&rdquo; promises or hidden transaction surcharges. Here is how FeraSetu works for your store.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-7">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center">
                  <Store size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  What you run
                </h3>
              </div>
              <ul className="space-y-3 text-sm text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="text-[#1D4ED8] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Add your products, photos, prices, and inventory counts.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="text-[#1D4ED8] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Share your store link (<code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-slate-200">{STORE_EXAMPLE}</code>) with local buyers.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="text-[#1D4ED8] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Pack confirmed orders and collect direct payouts via {marketCopy.gatewayLabel} or cash.</span>
                </li>
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-7">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-[#C2410C] text-white flex items-center justify-center">
                  <ShieldCheck size={20} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">
                  What FeraSetu handles
                </h3>
              </div>
              <ul className="space-y-3 text-sm text-[#334155]">
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="text-[#C2410C] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Fast mobile storefront hosting with automatic HTTPS security.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="text-[#C2410C] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Synced counter &amp; online inventory with order status tracking.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} className="text-[#C2410C] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Automatic {marketCopy.taxInvoiceLabel}s and full exportable customer records.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Plans After Trial Table */}
      <section className="py-16 md:py-24 bg-[#F8FAFC] border-y border-slate-200">
        <div className="max-w-[1000px] mx-auto px-5 sm:px-8">
          <div className="text-center mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">
              Simple plans after your {TRIAL_DAYS}-day free trial
            </h2>
            <p className="text-[#334155] text-sm sm:text-base mt-2">
              {AI_CREDITS_EXPLANATION}
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#0B1F3A] text-white">
                  <th className="py-4 px-5 font-semibold">Feature</th>
                  <th className="py-4 px-4 text-center font-semibold">Starter</th>
                  <th className="py-4 px-4 text-center font-semibold text-[#FDBA74]">Pro</th>
                  <th className="py-4 px-4 text-center font-semibold">Business</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparisonRows.map((row) => (
                  <tr key={row.feature} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-5 font-medium text-[#0F172A]">{row.feature}</td>
                    <td className="py-3.5 px-4 text-center text-[#334155] tabular-nums">{row.starter}</td>
                    <td className="py-3.5 px-4 text-center font-semibold text-[#1D4ED8] bg-[#EFF6FF]/40 tabular-nums">{row.pro}</td>
                    <td className="py-3.5 px-4 text-center text-[#334155] tabular-nums">{row.business}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 md:py-24 bg-white">
        <div className="max-w-3xl mx-auto px-5 sm:px-8">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight mb-8">
            Frequently asked questions
          </h2>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {trialFaqs.map((faq) => (
              <div key={faq.q} className="py-6 space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">{faq.q}</h3>
                <p className="text-sm sm:text-base text-[#334155] leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-[#1D4ED8] text-white text-center">
        <div className="max-w-2xl mx-auto px-5 sm:px-8 space-y-5">
          <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
            Ready to test FeraSetu for {TRIAL_DAYS} days?
          </h2>
          <p className="text-[#DBEAFE] text-base sm:text-lg">
            Keep 100% of your sales with 0% platform commission and direct {marketCopy.gatewayLabel} payouts.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button asChild variant="brand" size="xl" className="w-full sm:w-auto">
              <Link to={getLocalizedLink('/register')}>
                <span>{PRIMARY_CTA_LABEL}</span>
                <ArrowRight size={18} strokeWidth={2} />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="xl"
              className="w-full sm:w-auto bg-white/10 text-white border-white/35 hover:bg-white hover:text-[#1D4ED8]"
            >
              <Link to={getLocalizedLink('/contact')}>Contact sales</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
