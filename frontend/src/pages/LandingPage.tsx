import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Globe,
  ShieldCheck,
  Store,
  Wallet,
} from 'lucide-react';
import PublicLayout from '../components/public/PublicLayout';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useMarket } from '../contexts/MarketContext';
import { getMarketPlans } from '../config/plans';
import { trackCtaClick, trackSignupStart } from '../lib/analytics/tracker';

const HeroCommerce3D = lazy(() => import('../components/three/HeroCommerce3D'));

class SceneBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="aspect-[4/3] w-full overflow-hidden rounded-3xl border border-[#E5EAF2] bg-white shadow-ambient-lg">
          <img
            src="/redesign/hero-shopkeeper.jpg"
            alt="Independent shopkeeper behind a clean white retail counter"
            className="h-full w-full object-cover"
          />
        </div>
      );
    }
    return this.props.children;
  }
}

const FAQS = [
  {
    q: 'Does FeraSetu really charge 0% commission on orders?',
    a: 'Yes. FeraSetu takes 0% platform commission on your sales. Standard payment gateway fees from providers like UPI, Cashfree, Razorpay, or Stripe still apply when customers pay online.',
  },
  {
    q: 'Can I connect my own domain name?',
    a: 'Yes. Every store starts free on a clean ferasetu.store address, and you can connect your own custom domain from the Domains section whenever you are ready.',
  },
  {
    q: 'Do I own my customer list and order history?',
    a: 'Completely. Your customers, phone numbers, orders, and product catalog belong to your store. You can view and export your records anytime with no lock-in.',
  },
  {
    q: 'Can I run online orders alongside my walk-in counter?',
    a: 'Yes. Log counter and cash sales in the same dashboard as online orders so inventory, receipts, and daily totals stay accurate across both.',
  },
  {
    q: 'How fast can I put my store live?',
    a: 'Create your account, add your store name and first products, and share your store link on WhatsApp or social media in minutes.',
  },
];

export default function LandingPage() {
  const { getLocalizedLink } = useLanguage();
  const { user, register } = useAuth();
  const { market, formatPrice } = useMarket();
  const plans = getMarketPlans(market);
  const [monthlySales, setMonthlySales] = useState(market === 'IN' ? 150000 : 8000);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const sliderMin = market === 'IN' ? 25000 : 1000;
  const sliderMax = market === 'IN' ? 1000000 : 50000;
  const sliderStep = market === 'IN' ? 25000 : 1000;
  const marketplaceCutAnnual = Math.round(monthlySales * 0.15 * 12);

  const handleGetStarted = (source: string) => {
    trackCtaClick('Open free store', source, market);
    if (!user) {
      trackSignupStart(market, source);
      register();
    }
  };

  return (
    <PublicLayout>
      <SEO
        title="FeraSetu — Your business is yours. The internet should be too."
        description="Run your own branded online store, receive direct customer orders, and keep what you make after payment processing. 0% FeraSetu platform commission."
        canonicalPath="/"
      />

      {/* 1. HERO — Interactive 3D Commerce Sculpture + Direct Value Proposition */}
      <section className="relative overflow-hidden bg-[#F7F9FC] bg-grid-architect border-b border-[#E5EAF2]">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-12 pb-16 lg:pt-16 lg:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-display text-[2.6rem] sm:text-[3.4rem] lg:text-[4rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#091124]">
                Your shop, online. Zero commission.
              </h1>

              <p className="text-[17px] sm:text-[19px] leading-relaxed text-[#334155] max-w-[52ch]">
                Launch a fast branded storefront on <span className="font-mono text-[15px] text-[#0052FF]">ferasetu.store</span> or your own domain. Customers order directly from you, and payouts go straight to your bank.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                {user ? (
                  <Button asChild variant="brand" size="xl">
                    <Link to="/dashboard">
                      <span>Open dashboard</span>
                      <ArrowRight className="h-5 w-5" strokeWidth={2} />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="brand"
                    size="xl"
                    onClick={() => handleGetStarted('hero_primary')}
                  >
                    <span>Open free store</span>
                    <ArrowRight className="h-5 w-5" strokeWidth={2} />
                  </Button>
                )}

                <Button asChild variant="outline" size="xl">
                  <Link to={getLocalizedLink('/pricing')}>View pricing</Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-3 text-sm font-medium text-[#334155]">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#0052FF]" strokeWidth={2} />
                  0% platform fee
                </span>
                <span className="inline-flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#EA580C]" strokeWidth={2} />
                  Direct bank payouts
                </span>
                <span className="inline-flex items-center gap-2">
                  <Globe className="h-4 w-4 text-[#0052FF]" strokeWidth={2} />
                  Custom domain ready
                </span>
              </div>
            </div>

            {/* Right Interactive 3D Model Showcase */}
            <div className="lg:col-span-6 h-[380px] sm:h-[460px] lg:h-[540px] relative">
              <SceneBoundary>
                <Suspense
                  fallback={
                    <div className="h-full w-full flex items-center justify-center">
                      <img
                        src="/redesign/hero-shopkeeper.jpg"
                        alt="Independent shopkeeper behind a modern store counter"
                        className="h-full w-full max-h-[460px] rounded-3xl object-cover border border-[#E5EAF2] shadow-ambient-md"
                      />
                    </div>
                  }
                >
                  <HeroCommerce3D />
                </Suspense>
              </SceneBoundary>
            </div>
          </div>
        </div>
      </section>

      {/* 2. EDITORIAL SPLIT — Real Retail, Direct Relationships */}
      <section className="bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-[#E5EAF2] shadow-ambient-md bg-[#F7F9FC]">
                <img
                  src="/redesign/hero-shopkeeper.jpg"
                  alt="Independent shop owner standing calmly behind a clean white and oak store counter"
                  className="aspect-[16/10] w-full object-cover object-center"
                />
              </div>
            </div>

            <div className="lg:col-span-5 space-y-8">
              <div className="space-y-4">
                <h2 className="font-display text-3xl sm:text-[2.35rem] font-bold tracking-[-0.03em] leading-[1.12] text-[#091124]">
                  Keep the customers who trust your store.
                </h2>
                <p className="text-[16px] leading-relaxed text-[#334155]">
                  Marketplaces hide buyer phone numbers and take a slice of every order. FeraSetu gives independent shops the same clean online storefront—without standing between you and your regulars.
                </p>
              </div>

              <div className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2]">
                <div className="py-5 flex gap-4">
                  <div className="mt-1 h-2.5 w-2.5 rounded-full bg-[#0052FF] shrink-0" />
                  <div>
                    <h3 className="font-display text-[17px] font-bold text-[#091124]">Direct customer ownership</h3>
                    <p className="text-sm text-[#526077] mt-1 leading-relaxed">
                      Every order records full customer details so repeat buyers come back to your link directly.
                    </p>
                  </div>
                </div>

                <div className="py-5 flex gap-4">
                  <div className="mt-1 h-2.5 w-2.5 rounded-full bg-[#EA580C] shrink-0" />
                  <div>
                    <h3 className="font-display text-[17px] font-bold text-[#091124]">Counter and online in one ledger</h3>
                    <p className="text-sm text-[#526077] mt-1 leading-relaxed">
                      Walk-in bills, WhatsApp orders, and website checkouts share one live stock count.
                    </p>
                  </div>
                </div>

                <div className="py-5 flex gap-4">
                  <div className="mt-1 h-2.5 w-2.5 rounded-full bg-[#091124] shrink-0" />
                  <div>
                    <h3 className="font-display text-[17px] font-bold text-[#091124]">Export everything anytime</h3>
                    <p className="text-sm text-[#526077] mt-1 leading-relaxed">
                      Your catalog, invoices, and customer records stay portable. No lock-in fees or exit traps.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. HOW IT WORKS — Clean 3-Plate Photography Flow */}
      <section id="how-it-works" className="bg-[#F7F9FC] border-y border-[#E5EAF2] py-20 lg:py-28">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="max-w-2xl mb-14 space-y-3">
            <h2 className="font-display text-3xl sm:text-[2.4rem] font-bold tracking-[-0.03em] leading-[1.12] text-[#091124]">
              From shelf to online order in three clear steps.
            </h2>
            <p className="text-[16px] text-[#334155] leading-relaxed">
              No plugins to patch, no theme code to edit, and no commission surprises after your first sale.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <article className="flex flex-col">
              <div className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white mb-5">
                <img
                  src="/redesign/showcase-pantry.jpg"
                  alt="Artisan pantry goods arranged neatly on a bright white marble counter"
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#0052FF] mb-1.5">
                <span>Step 1</span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#091124] mb-2">Add your products</h3>
              <p className="text-[15px] text-[#526077] leading-relaxed">
                Upload photos, prices, and stock quantities manually or import a CSV spreadsheet in one shot.
              </p>
            </article>

            <article className="flex flex-col">
              <div className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white mb-5">
                <img
                  src="/redesign/showcase-boutique.jpg"
                  alt="Curated boutique products displayed on white architectural plinths"
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#EA580C] mb-1.5">
                <span>Step 2</span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#091124] mb-2">Publish your storefront</h3>
              <p className="text-[15px] text-[#526077] leading-relaxed">
                Pick a crisp layout, connect payments, and share your store link directly on WhatsApp or Instagram.
              </p>
            </article>

            <article className="flex flex-col">
              <div className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white mb-5">
                <img
                  src="/redesign/counter-fulfillment.jpg"
                  alt="Shopkeeper hands sealing a clean white and orange parcel box on a counter"
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#091124] mb-1.5">
                <span>Step 3</span>
              </div>
              <h3 className="font-display text-xl font-bold text-[#091124] mb-2">Confirm, pack, and ship</h3>
              <p className="text-[15px] text-[#526077] leading-relaxed">
                Verify deliveries with handshake codes, generate GST invoices, and keep every rupee after gateway fees.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 4. COMMISSION CALCULATOR — Deep Navy Anchor Surface */}
      <section className="bg-[#091124] bg-grid-navy text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <h2 className="font-display text-3xl sm:text-[2.5rem] font-bold tracking-[-0.03em] leading-[1.1] text-white">
                See what 15% commission costs your shop each year.
              </h2>
              <p className="text-[16px] text-[#CBD5E1] leading-relaxed max-w-lg">
                Slide to match your monthly sales. Compare a typical marketplace commission against FeraSetu's 0% platform commission.
              </p>

              <div className="pt-4 space-y-3 max-w-lg">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#CBD5E1]">Estimated monthly sales</span>
                  <span className="font-display text-xl font-bold text-white tabular-nums">
                    {formatPrice(monthlySales)}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Estimated monthly sales"
                  min={sliderMin}
                  max={sliderMax}
                  step={sliderStep}
                  value={monthlySales}
                  onChange={(e) => setMonthlySales(Number(e.target.value))}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer bg-[#182848] accent-[#EA580C]"
                />
                <div className="flex justify-between text-xs text-[#94A3B8] tabular-nums">
                  <span>{formatPrice(sliderMin)}/mo</span>
                  <span>{formatPrice(sliderMax)}/mo</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#101C36] border border-[#26385E] p-8 sm:p-10 space-y-6">
                <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-[#26385E]">
                  <div>
                    <p className="text-sm font-medium text-[#CBD5E1]">Yearly commission kept</p>
                    <p className="font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums mt-2 tracking-tight">
                      {formatPrice(marketplaceCutAnnual)}
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-[#EA580C] px-3.5 py-1 text-xs font-bold text-white whitespace-nowrap">
                    0% FeraSetu fee
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <p className="text-xs text-[#94A3B8]">Typical marketplace (15%)</p>
                    <p className="font-display text-xl font-bold text-[#FB923C] tabular-nums mt-1">
                      -{formatPrice(Math.round(monthlySales * 0.15))}/mo
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#94A3B8]">FeraSetu commission</p>
                    <p className="font-display text-xl font-bold text-[#60A5FA] tabular-nums mt-1">
                      {formatPrice(0)}/mo
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Illustrative estimate comparing against a 15% marketplace fee. Standard bank/payment gateway transaction charges still apply on online payments.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WORKBENCH SHOWCASE — Calm Studio Frame */}
      <section id="showcase" className="bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6 order-2 lg:order-1">
              <h2 className="font-display text-3xl sm:text-[2.3rem] font-bold tracking-[-0.03em] leading-[1.12] text-[#091124]">
                One calm workspace for your entire business.
              </h2>
              <p className="text-[16px] text-[#334155] leading-relaxed">
                Check today’s sales, confirm pending orders, edit product stock, download GST invoices, and talk to FeraSetu AI—all from one fast dashboard built for phones and shop counters.
              </p>

              <ul className="space-y-3 text-[15px] text-[#091124]">
                <li className="flex items-start gap-3">
                  <Check className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" strokeWidth={2.2} />
                  <span>Live orders with delivery code verification and quick cancellations</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="h-5 w-5 text-[#0052FF] shrink-0 mt-0.5" strokeWidth={2.2} />
                  <span>WhatsApp order assistant grounded directly in your real catalog</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="h-5 w-5 text-[#EA580C] shrink-0 mt-0.5" strokeWidth={2.2} />
                  <span>Instant Website Builder and custom domain DNS setup</span>
                </li>
              </ul>

              <div className="pt-2">
                <Button asChild size="lg" variant="default">
                  <Link to={user ? '/dashboard' : getLocalizedLink('/register')}>
                    <Store className="h-4 w-4" strokeWidth={2} />
                    <span>{user ? 'Go to dashboard' : 'Try the merchant workspace'}</span>
                  </Link>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2">
              <div className="overflow-hidden rounded-3xl border border-[#E5EAF2] shadow-ambient-lg bg-[#F7F9FC]">
                <img
                  src="/redesign/merchant-studio.jpg"
                  alt="Modern independent merchant desk with laptop, blue ledger notebook, and burnt orange espresso cup"
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. PRICING PREVIEW */}
      <section className="bg-[#F7F9FC] border-y border-[#E5EAF2] py-20 lg:py-28">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-xl space-y-3">
              <h2 className="font-display text-3xl sm:text-[2.4rem] font-bold tracking-[-0.03em] leading-[1.12] text-[#091124]">
                Simple plans. No hidden cuts.
              </h2>
              <p className="text-[16px] text-[#334155]">
                Start free or pick a plan that matches your monthly order volume.
              </p>
            </div>
            <Button asChild variant="outline" size="lg">
              <Link to={getLocalizedLink('/pricing')}>
                Compare all features
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => {
              const isFeatured = plan.id === 'business' || plan.popular;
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
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="font-display text-xl font-bold">{plan.name}</h3>
                      {isFeatured && (
                        <span className="rounded-full bg-[#EA580C] px-3 py-1 text-xs font-bold text-white">
                          Popular
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 mb-3">
                      <span className="font-display text-4xl font-extrabold tabular-nums">
                        {formatPrice(plan.price.monthly)}
                      </span>
                      <span className={`text-sm ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#526077]'}`}>
                        /month
                      </span>
                    </div>

                    <p className={`text-sm leading-relaxed mb-6 ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#526077]'}`}>
                      {plan.description}
                    </p>

                    <ul className="space-y-3 text-sm mb-8">
                      {plan.features.slice(0, 5).map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5">
                          <Check
                            className={`h-4 w-4 shrink-0 mt-0.5 ${isFeatured ? 'text-[#60A5FA]' : 'text-[#0052FF]'}`}
                            strokeWidth={2.2}
                          />
                          <span className={isFeatured ? 'text-[#E2E8F0]' : 'text-[#334155]'}>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Button
                    asChild
                    size="lg"
                    variant={isFeatured ? 'brand' : 'outline'}
                    className="w-full"
                  >
                    <Link to={getLocalizedLink('/pricing')}>
                      {plan.price.monthly === 0 ? 'Start free' : `Choose ${plan.name}`}
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. FAQ — Smooth 700ms Accordion */}
      <section className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <h2 className="font-display text-3xl sm:text-[2.2rem] font-bold tracking-[-0.03em] text-[#091124] mb-10">
            Common questions
          </h2>

          <div className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2]">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full min-h-[60px] items-center justify-between gap-4 py-4 text-left font-display text-[17px] font-semibold text-[#091124] hover:text-[#0052FF] transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#526077] transition-transform duration-500 ease-smooth ${
                        isOpen ? 'rotate-180 text-[#0052FF]' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                  <div
                    className={`grid accordion-smooth ${
                      isOpen ? 'grid-rows-[1fr] opacity-100 pb-5' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="text-[15px] leading-relaxed text-[#526077] max-w-[65ch]">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. FINAL CTA — Committed Sovereign Blue Band */}
      <section className="bg-[#0052FF] text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-xl space-y-3">
            <h2 className="font-display text-3xl sm:text-[2.6rem] font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
              Ready to put your shop online on your own terms?
            </h2>
            <p className="text-[17px] text-[#DBEAFE] leading-relaxed">
              Start with your free store address today. Keep every customer relationship and every rupee after payment processing.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Button
              type="button"
              variant="brand"
              size="xl"
              onClick={() => handleGetStarted('final_cta')}
            >
              <span>Open free store</span>
              <ArrowRight className="h-5 w-5" strokeWidth={2} />
            </Button>
            <Button
              asChild
              size="xl"
              variant="outline"
              className="bg-white/10 text-white border-white/30 hover:bg-white hover:text-[#0052FF]"
            >
              <Link to={getLocalizedLink('/docs')}>Read the docs</Link>
            </Button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
