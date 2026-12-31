import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Info, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useMarket } from '../contexts/MarketContext';
import SEO from '../components/SEO';
import PublicLayout from '../components/public/PublicLayout';
import { Button } from '../components/ui/button';
import {
  AI_CREDITS_EXPLANATION,
  PRIMARY_CTA_LABEL,
  TRIAL_DAYS,
  YEARLY_SAVINGS_LABEL,
  getMarketCopy,
  getMarketPlans,
  normalizePlanId,
  type PlanDefinition,
} from '../config/plans';
import { trackPricingPlanSelect, trackPricingView, trackSignupStart } from '../lib/analytics/tracker';

export default function PricingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { getLocalizedLink } = useLanguage();
  const { market, config, formatPrice } = useMarket();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');
  const [showAiTooltip, setShowAiTooltip] = useState(false);

  const currentPlan = user ? normalizePlanId(user.plan) : null;
  const marketPlans = useMemo(() => getMarketPlans(market), [market]);
  const marketCopy = useMemo(() => getMarketCopy(market), [market]);
  const starterPlan = marketPlans.find((p) => p.id === 'starter') ?? marketPlans[0];
  const isIndia = market === 'IN';

  useEffect(() => {
    trackPricingView(market, billing);
  }, [market, billing]);

  const pricingFaqs = useMemo(
    () => [
      {
        q: 'Are there any commissions on sales?',
        a: `No. FeraSetu charges 0% platform commission across every plan. Standard payment processing fees charged by your payment provider (${marketCopy.gatewayLabel}) apply directly.`,
      },
      {
        q: 'Can I switch plans or cancel anytime?',
        a: 'Yes. You can upgrade, downgrade, or cancel from your dashboard settings at any time with no exit penalty. Your store records remain exportable.',
      },
      {
        q: 'How does the 14-day free trial work?',
        a: `Every plan includes a ${TRIAL_DAYS}-day free trial before billing begins, including Starter at ${formatPrice(starterPlan.price.monthly)}/month in ${marketCopy.regionName}. You can cancel anytime during the trial with no charge.`,
      },
      {
        q: 'What do FeraSetu AI credits cover?',
        a: `${AI_CREDITS_EXPLANATION} Credits reset each month on your billing date.`,
      },
      {
        q: 'Are custom domains supported?',
        a: 'Yes. Every shop starts on a ferasetu.store address. Pro and Business plans let you attach your own custom domain with guided DNS verification.',
      },
    ],
    [marketCopy, starterPlan.price.monthly, formatPrice]
  );

  const handleSelectPlan = (plan: PlanDefinition) => {
    const planPrice = billing === 'yearly' ? plan.price.yearly : plan.price.monthly;
    trackPricingPlanSelect(plan.id, market, billing, planPrice);

    if (!user) {
      trackSignupStart(market, `pricing_${plan.id}`);
      navigate(`/register?plan=${plan.id}&market=${market}&billing=${billing}`);
      return;
    }

    if (currentPlan === plan.id) return;
    navigate(`/upgrade?plan=${plan.id}&billing=${billing}`);
  };

  const pageTitle = isIndia
    ? `Pricing — FeraSetu | Starter ${formatPrice(starterPlan.price.monthly)}/mo & ${TRIAL_DAYS}-Day Free Trial`
    : `Pricing — FeraSetu | Starter ${formatPrice(starterPlan.price.monthly)}/mo & ${TRIAL_DAYS}-Day Free Trial`;

  const pageDescription = `Start your ${TRIAL_DAYS}-day free trial on Starter (${formatPrice(starterPlan.price.monthly)}/month in ${marketCopy.regionName}). Zero FeraSetu platform commission with ${marketCopy.gatewayLabel}.`;

  return (
    <PublicLayout>
      <SEO
        title={pageTitle}
        description={pageDescription}
        type="website"
        canonicalPath="/pricing"
      />

      {/* Hero Header */}
      <section className="bg-[#F8FAFC] border-b border-slate-200 py-16 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 text-center">
          <h1 className="font-display text-balance text-4xl sm:text-5xl font-extrabold tracking-[-0.035em] text-[#0F172A] max-w-2xl mx-auto leading-[1.08]">
            Clear pricing with 0% commission
          </h1>
          <p className="mt-4 text-[17px] text-[#334155] max-w-xl mx-auto leading-relaxed">
            Every plan starts with a {TRIAL_DAYS}-day free trial, direct customer ownership, online and counter orders, and {marketCopy.gatewayLabel} payouts.
          </p>

          {/* Monthly / Yearly Switch + Savings Pill */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <div
              role="tablist"
              aria-label="Billing interval"
              className="inline-flex items-center rounded-2xl border border-slate-300 bg-white p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={billing === 'monthly'}
                onClick={() => setBilling('monthly')}
                className={`min-h-[42px] rounded-xl px-5 text-sm font-semibold transition-colors cursor-pointer ${
                  billing === 'monthly'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={billing === 'yearly'}
                onClick={() => setBilling('yearly')}
                className={`min-h-[42px] rounded-xl px-5 text-sm font-semibold transition-colors cursor-pointer ${
                  billing === 'yearly'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Yearly
              </button>
            </div>
            <span className="inline-flex items-center rounded-full bg-[#FFF7ED] px-3.5 py-1.5 text-xs font-bold text-[#9A3412] border border-[#FED7AA]">
              {YEARLY_SAVINGS_LABEL}
            </span>
          </div>

          <p className="mt-3 text-xs text-[#475569]">{config.taxNote}</p>
        </div>
      </section>

      {/* Plans Grid */}
      <section className="bg-white py-16 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {marketPlans.map((plan) => {
              const isFeatured = Boolean(plan.highlighted);
              const isCurrent = currentPlan === plan.id;
              const price = billing === 'yearly' ? plan.price.yearly : plan.price.monthly;

              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-3xl p-8 transition-all ${
                    isFeatured
                      ? 'bg-[#0B1F3A] text-white border border-[#1E3A5F] shadow-ambient-lg'
                      : 'bg-white text-[#0F172A] border border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <h2 className="font-display text-2xl font-bold">{plan.displayName}</h2>
                      {isFeatured && (
                        <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-bold text-[#9A3412]">
                          Most popular
                        </span>
                      )}
                      {isCurrent && !isFeatured && (
                        <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-bold text-[#1E40AF]">
                          Current plan
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 mb-2">
                      <span className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight">
                        {formatPrice(price)}
                      </span>
                      <span className={`text-sm ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#475569]'}`}>
                        /{billing === 'yearly' ? 'year' : 'month'}
                      </span>
                    </div>

                    <p className={`text-xs font-semibold mb-3 ${isFeatured ? 'text-[#93C5FD]' : 'text-[#1E40AF]'}`}>
                      {TRIAL_DAYS}-day free trial included
                      {billing === 'yearly' && (
                        <span className={isFeatured ? 'text-[#FDBA74] ml-2' : 'text-[#9A3412] ml-2'}>
                          · Save 17%
                        </span>
                      )}
                    </p>

                    <p className={`text-sm leading-relaxed mb-7 ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#475569]'}`}>
                      {plan.tagline}
                    </p>

                    <ul className="space-y-3 text-sm mb-8">
                      {plan.features.map((feat) => (
                        <li
                          key={feat.label}
                          className={`flex items-start gap-2.5 ${feat.included ? '' : 'opacity-65'}`}
                        >
                          {feat.included ? (
                            <Check
                              className={`h-4 w-4 shrink-0 mt-0.5 ${isFeatured ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'}`}
                              strokeWidth={2.2}
                              aria-hidden="true"
                            />
                          ) : (
                            <X
                              className={`h-4 w-4 shrink-0 mt-0.5 ${isFeatured ? 'text-[#94A3B8]' : 'text-[#64748B]'}`}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={
                              feat.included
                                ? isFeatured
                                  ? 'text-[#E2E8F0]'
                                  : 'text-[#334155]'
                                : isFeatured
                                  ? 'text-[#CBD5E1] line-through'
                                  : 'text-[#64748B] line-through'
                            }
                          >
                            {!feat.included && <span className="sr-only">Not included: </span>}
                            {feat.label}
                            {feat.note ? ` (${feat.note})` : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    type="button"
                    size="lg"
                    variant="brand"
                    disabled={isCurrent}
                    onClick={() => handleSelectPlan(plan)}
                    className="w-full"
                  >
                    <span>{isCurrent ? 'Current plan' : PRIMARY_CTA_LABEL}</span>
                    {!isCurrent && <ArrowRight className="h-4 w-4" strokeWidth={2} />}
                  </Button>
                </div>
              );
            })}
          </div>

          {/* Concise FeraSetu AI Credits Explanation + Accessible Info Tooltip */}
          <div className="mt-8 mx-auto max-w-3xl rounded-2xl border border-blue-200 bg-[#EFF6FF] px-5 py-4 text-sm text-[#1E40AF]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#1D4ED8]" strokeWidth={2} aria-hidden="true" />
                <p>
                  <strong className="font-semibold">What are FeraSetu AI credits?</strong>{' '}
                  {AI_CREDITS_EXPLANATION}
                </p>
              </div>
              <button
                type="button"
                aria-expanded={showAiTooltip}
                aria-controls="ai-credits-details"
                onClick={() => setShowAiTooltip((prev) => !prev)}
                className="shrink-0 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                {showAiTooltip ? 'Hide details' : 'How it counts'}
              </button>
            </div>
            {showAiTooltip && (
              <div
                id="ai-credits-details"
                className="mt-2.5 pl-6 text-xs leading-relaxed text-[#1E3A8A] space-y-1.5"
              >
                <p>
                  <strong>Monthly credits (50 / 200 / 1,000):</strong> Each AI action — generating a product description, catalog setup help, or drafting a customer reply — uses 1 credit. Unused store operations (orders, invoices, checkout) never consume credits.
                </p>
                <p>
                  <strong>Predictive AI &amp; forecasting (Business plan):</strong> Flags low-stock items likely to sell out soon and highlights slow-moving products using your store&rsquo;s own sales history.
                </p>
              </div>
            )}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-medium text-[#334155]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" strokeWidth={2} aria-hidden="true" />
              0% FeraSetu commission on every plan
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#C2410C]" strokeWidth={2} aria-hidden="true" />
              Cancel anytime, zero penalty
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#1D4ED8]" strokeWidth={2} aria-hidden="true" />
              Standard {marketCopy.gatewayLabel} processing fees apply separately
            </span>
          </div>
        </div>
      </section>

      {/* Pricing FAQ */}
      <section className="bg-[#F8FAFC] border-t border-slate-200 py-16 lg:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#0F172A] mb-10">
            Pricing questions
          </h2>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {pricingFaqs.map((item) => (
              <div key={item.q} className="py-6 space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">{item.q}</h3>
                <p className="text-[15px] text-[#334155] leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-3xl bg-[#1D4ED8] text-white p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="font-display text-2xl font-bold">Need help picking a plan?</h3>
              <p className="text-sm text-[#DBEAFE] mt-1">
                Compare platforms side by side or talk to our team with no account required.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Button asChild size="lg" variant="brand">
                <Link to={getLocalizedLink('/contact')}>Contact us</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="bg-white/10 text-white border-white/35 hover:bg-white hover:text-[#1D4ED8]"
              >
                <Link to={getLocalizedLink('/compare')}>Compare</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
