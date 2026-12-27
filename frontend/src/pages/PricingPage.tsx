import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useMarket } from '../contexts/MarketContext';
import SEO from '../components/SEO';
import PublicLayout from '../components/public/PublicLayout';
import { Button } from '../components/ui/button';
import { getMarketPlans, normalizePlanId } from '../config/plans';
import type { PlanDefinition } from '../config/plans';
import { trackPricingPlanSelect, trackPricingView, trackSignupStart } from '../lib/analytics/tracker';

const PRICING_FAQS = [
  {
    q: 'Are there any commissions on sales?',
    a: 'No. FeraSetu charges 0% platform commission across every plan. Standard payment processing fees charged by your payment provider (such as UPI, Cashfree, Razorpay, or Stripe) apply directly.',
  },
  {
    q: 'Can I switch plans or cancel anytime?',
    a: 'Yes. You can upgrade, downgrade, or cancel from your dashboard settings at any time with no exit penalty. Your store records remain exportable.',
  },
  {
    q: 'Do I need a credit card to start?',
    a: 'No. Every plan includes a 14-day free trial before billing begins, including Starter at ₹99/month in India.',
  },
  {
    q: 'Are custom domains supported?',
    a: 'Yes. Every shop starts on a free ferasetu.store address. Paid plans let you attach your own custom domain with guided DNS verification.',
  },
];

export default function PricingPage() {
  const navigate = useNavigate();
  const { user, register } = useAuth();
  const { getLocalizedLink } = useLanguage();
  const { market, config, formatPrice } = useMarket();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');

  const currentPlan = user ? normalizePlanId(user.plan) : null;
  const marketPlans = getMarketPlans(market);
  const isIndia = market === 'IN';

  useEffect(() => {
    trackPricingView(market, billing);
  }, [market, billing]);

  const handleSelectPlan = (plan: PlanDefinition) => {
    const planPrice = billing === 'yearly' ? plan.price.yearly : plan.price.monthly;
    trackPricingPlanSelect(plan.id, market, billing, planPrice);

    if (plan.price.monthly === 0) {
      if (user) {
        navigate('/dashboard');
      } else {
        trackSignupStart(market, `pricing_${plan.id}`);
        register();
      }
      return;
    }

    if (!user) {
      trackSignupStart(market, `pricing_${plan.id}`);
      navigate(`/register?plan=${plan.id}&market=${market}`);
      return;
    }

    if (currentPlan === plan.id) return;
    navigate(`/upgrade?plan=${plan.id}`);
  };

  const pageTitle = isIndia
    ? 'Pricing — FeraSetu | Starter ₹99/mo & 14-Day Free Trial'
    : `Pricing — FeraSetu | ${config.trialDays}-Day Free Trial`;

  const pageDescription = isIndia
    ? 'Start your 14-day free trial on Starter (₹99/month). Zero FeraSetu platform commission and flat monthly plans as your catalog grows.'
    : `Start your ${config.trialDays}-day free trial on FeraSetu with 0% platform commission and direct bank payouts.`;

  return (
    <PublicLayout>
      <SEO
        title={pageTitle}
        description={pageDescription}
        type="website"
        canonicalPath="/pricing"
      />

      {/* Hero Header */}
      <section className="bg-[#F7F9FC] bg-grid-architect border-b border-[#E5EAF2] py-16 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 text-center">
          <h1 className="font-display text-balance text-4xl sm:text-5xl font-extrabold tracking-[-0.035em] text-[#091124] max-w-2xl mx-auto leading-[1.08]">
            Clear pricing with 0% commission
          </h1>
          <p className="mt-4 text-[17px] text-[#334155] max-w-xl mx-auto leading-relaxed">
            Every plan includes direct customer ownership, online and counter orders, and zero platform cut on sales.
          </p>

          {/* Monthly / Yearly Switch */}
          <div
            role="tablist"
            aria-label="Billing interval"
            className="mt-8 inline-flex items-center rounded-2xl border border-[#D5DCE8] bg-white p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={billing === 'monthly'}
              onClick={() => setBilling('monthly')}
              className={`min-h-[42px] rounded-xl px-5 text-sm font-semibold transition-colors ${
                billing === 'monthly'
                  ? 'bg-[#091124] text-white'
                  : 'text-[#526077] hover:text-[#091124]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billing === 'yearly'}
              onClick={() => setBilling('yearly')}
              className={`min-h-[42px] rounded-xl px-5 text-sm font-semibold transition-colors ${
                billing === 'yearly'
                  ? 'bg-[#091124] text-white'
                  : 'text-[#526077] hover:text-[#091124]'
              }`}
            >
              Yearly
            </button>
          </div>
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
                      ? 'bg-[#091124] text-white border border-[#182848] shadow-ambient-lg'
                      : 'bg-white text-[#091124] border border-[#E5EAF2]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <h2 className="font-display text-2xl font-bold">{plan.displayName}</h2>
                      {isFeatured && (
                        <span className="rounded-full bg-[#EA580C] px-3 py-1 text-xs font-bold text-white">
                          Most popular
                        </span>
                      )}
                      {isCurrent && !isFeatured && (
                        <span className="rounded-full bg-[#EFF5FF] px-3 py-1 text-xs font-bold text-[#0052FF]">
                          Current plan
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5 mb-2">
                      <span className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight">
                        {formatPrice(price)}
                      </span>
                      <span className={`text-sm ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#526077]'}`}>
                        /{billing === 'yearly' ? 'year' : 'month'}
                      </span>
                    </div>

                    {config.trialDays > 0 && price > 0 && (
                      <p className={`text-xs font-semibold mb-3 ${isFeatured ? 'text-[#93C5FD]' : 'text-[#0052FF]'}`}>
                        Includes {config.trialDays}-day free trial
                      </p>
                    )}

                    <p className={`text-sm leading-relaxed mb-7 ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#526077]'}`}>
                      {plan.tagline}
                    </p>

                    <ul className="space-y-3 text-sm mb-8">
                      {plan.features.map((feat) => (
                        <li
                          key={feat.label}
                          className={`flex items-start gap-2.5 ${feat.included ? '' : 'opacity-60'}`}
                        >
                          {feat.included ? (
                            <Check
                              className={`h-4 w-4 shrink-0 mt-0.5 ${isFeatured ? 'text-[#60A5FA]' : 'text-[#0052FF]'}`}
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
                                  ? 'text-[#94A3B8] line-through'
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
                    variant={isFeatured ? 'brand' : 'default'}
                    disabled={isCurrent}
                    onClick={() => handleSelectPlan(plan)}
                    className="w-full"
                  >
                    <span>
                      {isCurrent
                        ? 'Current plan'
                        : price === 0
                        ? 'Start free'
                        : config.trialDays > 0
                        ? `Start ${config.trialDays}-day free trial`
                        : `Choose ${plan.displayName}`}
                    </span>
                    {!isCurrent && <ArrowRight className="h-4 w-4" strokeWidth={2} />}
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-medium text-[#334155]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0052FF]" strokeWidth={2} />
              0% FeraSetu commission on every plan
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#EA580C]" strokeWidth={2} />
              Cancel anytime, zero penalty
            </span>
            <span className="inline-flex items-center gap-2">
              <Check className="h-4 w-4 text-[#0052FF]" strokeWidth={2} />
              Standard payment gateway fees apply separately
            </span>
          </div>
        </div>
      </section>

      {/* Pricing FAQ */}
      <section className="bg-[#F7F9FC] border-t border-[#E5EAF2] py-16 lg:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#091124] mb-10">
            Pricing questions
          </h2>
          <div className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2]">
            {PRICING_FAQS.map((item) => (
              <div key={item.q} className="py-6 space-y-2">
                <h3 className="font-display text-lg font-semibold text-[#091124]">{item.q}</h3>
                <p className="text-[15px] text-[#526077] leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-3xl bg-[#0052FF] text-white p-8 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h3 className="font-display text-2xl font-bold">Need help picking a plan?</h3>
              <p className="text-sm text-[#DBEAFE] mt-1">Read our setup guides or compare plans side by side.</p>
            </div>
            <Button
              asChild
              size="lg"
              variant="brand"
              className="shrink-0"
            >
              <Link to={getLocalizedLink('/compare')}>Compare platforms</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
