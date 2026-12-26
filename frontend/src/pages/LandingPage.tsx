import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Lock,
  MessageCircle,
  Plus,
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

interface StorePreview {
  id: string;
  label: string;
  storeUrl: string;
  headline: string;
  summary: string;
  image: string;
  imageAlt: string;
  highlights: string[];
}

const STORE_PREVIEWS: StorePreview[] = [
  {
    id: 'grocery',
    label: 'Grocery',
    storeUrl: 'fresh-corner.ferasetu.store',
    headline: 'Daily essentials ordered straight from your shelf.',
    summary:
      'Group staples by aisle, keep live stock synced with walk-in bills, and share one store link on WhatsApp for neighborhood pickup or delivery.',
    image: '/redesign/showcase-pantry.jpg',
    imageAlt: 'Fresh produce arranged neatly inside a neighborhood grocery store display',
    highlights: [
      'Category aisles built for repeat pantry orders',
      'Live quantity updates across counter and web orders',
      'GST-ready invoices generated per confirmed bill',
    ],
  },
  {
    id: 'boutique',
    label: 'Boutique',
    storeUrl: 'loom-house.ferasetu.store',
    headline: 'Show your collection without marketplace clutter.',
    summary:
      'Keep full control over product photography, sizes, and pricing. Buyers browse your brand alone—no competing ads underneath your listings.',
    image: '/redesign/showcase-boutique.jpg',
    imageAlt: 'Independent boutique interior with apparel racks, footwear, and pendant lighting',
    highlights: [
      'Clean product pages tuned for mobile shoppers',
      'Custom domain support when you move past your starter link',
      'Direct buyer records for restock and launch updates',
    ],
  },
  {
    id: 'delivery',
    label: 'Local Delivery',
    storeUrl: 'city-dispatch.ferasetu.store',
    headline: 'Pack, hand over, and confirm every order cleanly.',
    summary:
      'Track pending, packed, and completed orders from one board. Delivery handshake codes give both your shop and buyer clear proof of drop-off.',
    image: '/redesign/counter-fulfillment.jpg',
    imageAlt: 'Direct handover of a sealed cardboard delivery box with a tamper-evident label',
    highlights: [
      'Order status updates visible to both store and customer',
      'Delivery confirmation codes before marking orders complete',
      'Instant refunds and stock restoration on cancelled bills',
    ],
  },
];

const FAQS = [
  {
    q: 'Is FeraSetu built for physical shops and offline orders?',
    a: 'Yes. FeraSetu is made specially for physical stores. Record walk-in counter bills, cash sales, and UPI QR payments fast — and every offline bill automatically updates the same stock used by your online store and WhatsApp orders.',
  },
  {
    q: 'How do I receive payments from customers?',
    a: 'During setup you can add your UPI ID (direct to your bank with 0% fee), connect Razorpay (India cards, UPI, netbanking), connect Stripe (international cards), or start with Cash / Counter Pay and add online payments anytime.',
  },
  {
    q: 'Does FeraSetu charge commission on orders?',
    a: 'No. FeraSetu takes 0% platform commission on both offline counter sales and online orders. Standard gateway fees apply only if customers pay through Razorpay or Stripe.',
  },
  {
    q: 'Can I connect my own domain name?',
    a: 'Yes. Every shop starts free on a ferasetu.store link, and paid plans let you connect your own custom domain from the Domains section with guided setup.',
  },
  {
    q: 'Do I own my customer list and order history?',
    a: 'Yes. Your customers, phone numbers, offline bills, online orders, and products belong to you. View or export your records anytime with no exit fee.',
  },
];

export default function LandingPage() {
  const { getLocalizedLink } = useLanguage();
  const { user, register } = useAuth();
  const { market, formatPrice } = useMarket();
  const plans = getMarketPlans(market);
  const [monthlySales, setMonthlySales] = useState(market === 'IN' ? 150000 : 8000);
  const [activePreviewId, setActivePreviewId] = useState<string>(STORE_PREVIEWS[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const sliderMin = market === 'IN' ? 25000 : 1000;
  const sliderMax = market === 'IN' ? 1000000 : 50000;
  const sliderStep = market === 'IN' ? 25000 : 1000;
  const salesPresets = market === 'IN' ? [50000, 150000, 500000] : [2000, 8000, 25000];
  const marketplaceCutMonthly = Math.round(monthlySales * 0.15);
  const marketplaceCutAnnual = marketplaceCutMonthly * 12;
  const activePreview =
    STORE_PREVIEWS.find((item) => item.id === activePreviewId) ?? STORE_PREVIEWS[0];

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
        title="FeraSetu — Offline & Online Store (0% Commission)"
        description="Built for physical stores to manage offline counter sales, online orders, and WhatsApp checkout. Accept UPI, Razorpay, or Stripe with 0% commission."
        canonicalPath="/"
      />

      {/* 1. OPENING HERO — Photo-led Square × Coinbase Architectural Split */}
      <section className="relative overflow-hidden bg-white border-b border-[#E5EAF2]">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-display text-balance text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#091124]">
                Built for physical stores. Offline &amp; online orders in one place.
              </h1>

              <p className="text-lg leading-relaxed text-[#334155] max-w-[52ch]">
                Take fast walk-in counter bills, WhatsApp orders, and website checkouts on{' '}
                <span className="font-mono text-[15px] font-medium text-[#0052FF]">
                  ferasetu.store
                </span>{' '}
                or your own domain. Get paid straight via UPI, Razorpay, Stripe, or cash with 0%
                FeraSetu commission.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                {user ? (
                  <Button asChild variant="brand" size="xl">
                    <Link to="/products">
                      <span>Manage catalog</span>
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

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm font-medium text-[#334155]">
                <span className="inline-flex items-center gap-2">
                  <Store className="h-4 w-4 text-[#0052FF]" strokeWidth={2} aria-hidden="true" />
                  Strong offline counter billing
                </span>
                <span className="inline-flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#EA580C]" strokeWidth={2} aria-hidden="true" />
                  UPI, Razorpay &amp; Stripe
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#0052FF]" strokeWidth={2} aria-hidden="true" />
                  0% commission
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-3xl border border-[#E5EAF2] bg-[#EFF3F8] shadow-ambient-lg min-h-[300px] sm:min-h-[380px]">
                <img
                  src="/redesign/hero-shopkeeper.jpg"
                  alt="Smiling independent shopkeeper assisting a customer at a retail tablet counter"
                  width={1200}
                  height={900}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  onError={(e) => {
                    const el = e.currentTarget;
                    if (!el.dataset.fallback) {
                      el.dataset.fallback = '1';
                      el.src = '/redesign/merchant-studio.jpg';
                    }
                  }}
                  className="aspect-[4/3] w-full h-full object-cover object-[50%_20%] block"
                />
                <div className="absolute inset-x-4 bottom-4 z-10 flex items-center justify-between gap-3 rounded-2xl border border-[#E5EAF2] bg-white/95 px-4 py-3 backdrop-blur-md shadow-ambient">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF5FF] text-[#0052FF]">
                      <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="truncate font-mono text-xs sm:text-sm font-medium text-[#091124]">
                      yourshop.ferasetu.store
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#0052FF]">
                    HTTPS included
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. OFFLINE + ONLINE ADVANTAGE — Built Specially for Physical Stores */}
      <section className="bg-[#F7F9FC] border-b border-[#E5EAF2] py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#091124]">
                Made for real physical shops — offline first, online ready
              </h2>
              <p className="text-base leading-relaxed text-[#334155]">
                Most apps treat offline sales as an afterthought. FeraSetu is built around your shop
                counter first, so walk-in buyers and online orders work together effortlessly.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#D5DCE8] border-y border-[#D5DCE8]">
              <div className="py-6 flex gap-5">
                <div className="mt-2 h-2.5 w-2.5 rounded-full bg-[#EA580C] shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#091124]">
                    Faster offline &amp; walk-in orders
                  </h3>
                  <p className="text-sm text-[#334155] mt-1.5 leading-relaxed max-w-[58ch]">
                    Create counter bills in seconds, show a real UPI QR code, take cash payments,
                    and print or share GST invoices right from your desk or phone.
                  </p>
                </div>
              </div>

              <div className="py-6 flex gap-5">
                <div className="mt-2 h-2.5 w-2.5 rounded-full bg-[#0052FF] shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#091124]">
                    Offline &amp; online stock always match
                  </h3>
                  <p className="text-sm text-[#334155] mt-1.5 leading-relaxed max-w-[58ch]">
                    When you sell an item at your counter, it updates on your online store and
                    WhatsApp link right away — no double-selling or manual counting.
                  </p>
                </div>
              </div>

              <div className="py-6 flex gap-5">
                <div className="mt-2 h-2.5 w-2.5 rounded-full bg-[#091124] shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#091124]">
                    Direct payments &amp; your own customer list
                  </h3>
                  <p className="text-sm text-[#334155] mt-1.5 leading-relaxed max-w-[58ch]">
                    Receive money via your own UPI ID, Razorpay, Stripe, or cash. Every buyer name,
                    number, and order history stays yours to view or export anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE STOREFRONT PREVIEW — Category Switcher (flat wayfinding tabs per nav-rule.md) */}
      <section id="storefronts" className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl space-y-3">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#091124]">
                Built for how real shops sell
              </h2>
              <p className="text-base text-[#334155] leading-relaxed">
                Pick a shop type to inspect an example storefront on{' '}
                <span className="font-mono text-sm text-[#0052FF]">ferasetu.store</span>.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Example store categories"
              className="flex flex-wrap items-center gap-1 border-b border-[#E5EAF2]"
            >
              {STORE_PREVIEWS.map((item) => {
                const isSelected = item.id === activePreview.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActivePreviewId(item.id)}
                    className={`min-h-[44px] px-4 text-sm font-semibold transition-colors border-b-2 -mb-px ${
                      isSelected
                        ? 'border-[#0052FF] text-[#0052FF]'
                        : 'border-transparent text-[#526077] hover:text-[#091124]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-[#E5EAF2] bg-[#F7F9FC]">
                <div className="flex items-center justify-between gap-3 border-b border-[#E5EAF2] bg-white px-5 py-3">
                  <span className="truncate font-mono text-xs sm:text-sm text-[#091124]">
                    https://{activePreview.storeUrl}
                  </span>
                  <span className="shrink-0 text-xs font-medium text-[#526077]">
                    Example preview
                  </span>
                </div>
                <img
                  src={activePreview.image}
                  alt={activePreview.imageAlt}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover transition-opacity duration-300"
                />
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-[1.15] text-[#091124]">
                  {activePreview.headline}
                </h3>
                <p className="text-base text-[#334155] leading-relaxed">
                  {activePreview.summary}
                </p>
              </div>

              <ul className="space-y-3 text-sm text-[#091124]">
                {activePreview.highlights.map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <Check
                      className="h-4 w-4 text-[#0052FF] shrink-0 mt-0.5"
                      strokeWidth={2.2}
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2">
                <Button asChild variant="outline" size="lg">
                  <Link to={user ? '/ferasetu-ai?canvas=1' : getLocalizedLink('/register')}>
                    <span>{user ? 'Build with FeraSetu AI' : 'Start your store link'}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS — Clean 3-Plate Photography Flow */}
      <section id="how-it-works" className="bg-[#F7F9FC] border-y border-[#E5EAF2] py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#091124]">
              Set up offline &amp; online orders in three easy steps
            </h2>
            <p className="text-base text-[#334155] leading-relaxed">
              No coding, no plugins, and no confusing tech setup.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <article className="flex flex-col">
              {/* Coded Add Product / CSV Upload Preview (avoids duplicate grocery photo) */}
              <div className="rounded-2xl border border-[#E5EAF2] bg-white p-5 mb-5 aspect-[4/3] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-xs font-semibold text-slate-900">Add catalog item</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF5FF] px-2 py-0.5 text-[11px] font-medium text-[#0052FF]">
                    <FileSpreadsheet className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                    CSV upload
                  </span>
                </div>

                <div className="space-y-2.5 my-3">
                  <div>
                    <span className="block text-[11px] font-medium text-slate-500 mb-1">Product name</span>
                    <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 flex items-center text-xs font-medium text-slate-800">
                      Basmati Rice 5kg
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500 mb-1">Price</span>
                      <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 flex items-center text-xs font-semibold text-slate-900 tabular-nums">
                        {formatPrice(market === 'IN' ? 480 : 12)}
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-slate-500 mb-1">In stock</span>
                      <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 flex items-center text-xs font-semibold text-slate-900 tabular-nums">
                        24 units
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-slate-500">Syncs to counter &amp; web</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#0052FF] px-2.5 py-1 text-[11px] font-semibold text-white">
                    <Plus className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                    Save item
                  </span>
                </div>
              </div>
              <p className="text-xs font-bold text-[#0052FF] mb-1.5">Step 1</p>
              <h3 className="font-display text-xl font-bold text-[#091124] mb-2">
                Add your catalog &amp; payment method
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                Add items one by one or import a CSV sheet, and save your UPI ID, Razorpay, or Stripe account so customers can pay you directly.
              </p>
            </article>

            <article className="flex flex-col">
              <div className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white mb-5">
                <img
                  src="/redesign/showcase-boutique.jpg"
                  alt="Independent boutique interior with apparel racks, footwear, and pendant lighting"
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>
              <p className="text-xs font-bold text-[#EA580C] mb-1.5">Step 2</p>
              <h3 className="font-display text-xl font-bold text-[#091124] mb-2">
                Add products once
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                Upload photos, prices, and stock counts once — use the same catalog at your physical counter, on WhatsApp, and on your website.
              </p>
            </article>

            <article className="flex flex-col">
              <div className="overflow-hidden rounded-2xl border border-[#E5EAF2] bg-white mb-5">
                <img
                  src="/redesign/counter-fulfillment.jpg"
                  alt="Direct handover of a sealed cardboard delivery box with a tamper-evident label"
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
              </div>
              <p className="text-xs font-bold text-[#091124] mb-1.5">Step 3</p>
              <h3 className="font-display text-xl font-bold text-[#091124] mb-2">
                Take walk-in &amp; online orders
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                Bill walk-in shoppers with cash or UPI QR, pack online orders with delivery OTP codes, and download GST invoices from one screen.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 5. COMMISSION CALCULATOR — Wise Transparency × Stripe Deep Navy Anchor */}
      <section className="bg-[#091124] bg-grid-navy text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <h2 className="font-display text-balance text-3xl sm:text-4xl lg:text-[2.5rem] font-bold tracking-[-0.03em] leading-[1.08] text-white">
                Check what 15% commission costs your shop each year
              </h2>
              <p className="text-base text-[#CBD5E1] leading-relaxed max-w-lg">
                Pick a turnover preset or drag the slider to compare a typical marketplace fee
                against FeraSetu's 0% platform commission.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {salesPresets.map((preset) => {
                  const isActive = monthlySales === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMonthlySales(preset)}
                      className={`min-h-[40px] rounded-xl px-4 text-sm font-semibold tabular-nums border transition-colors ${
                        isActive
                          ? 'border-[#EA580C] bg-[#EA580C] text-white'
                          : 'border-[#26385E] bg-[#101C36] text-[#CBD5E1] hover:border-[#60A5FA] hover:text-white'
                      }`}
                    >
                      {formatPrice(preset)}/mo
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 space-y-3 max-w-lg">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="sales-slider" className="text-[#CBD5E1]">
                    Estimated monthly sales
                  </label>
                  <span className="font-display text-xl font-bold text-white tabular-nums">
                    {formatPrice(monthlySales)}
                  </span>
                </div>
                <input
                  id="sales-slider"
                  type="range"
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
                <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-[#26385E]">
                  <div>
                    <p className="text-sm font-medium text-[#CBD5E1]">Annual commission avoided</p>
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
                      -{formatPrice(marketplaceCutMonthly)}/mo
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#94A3B8]">FeraSetu commission</p>
                    <p className="font-display text-xl font-bold text-[#60A5FA] tabular-nums mt-1">
                      {formatPrice(0)}/mo
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-1">
                      + standard UPI/gateway fee
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Illustrative calculation comparing against a 15% marketplace commission. Standard
                  bank and payment gateway transaction fees apply on online payments.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. MERCHANT WORKSPACE — Editorial Desk Split */}
      <section id="workspace" className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6 order-2 lg:order-1">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#091124]">
                One workspace for counter and web operations
              </h2>
              <p className="text-base text-[#334155] leading-relaxed">
                Check today’s sales, confirm pending orders, edit product stock, download GST
                invoices, and use FeraSetu AI from one dashboard built for phones and desktops.
              </p>

              <ul className="space-y-3 text-sm text-[#091124]">
                <li className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-[#0052FF] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Live order status with delivery verification codes</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-[#0052FF] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>WhatsApp order assistant connected to your real catalog</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-[#EA580C] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>FeraSetu AI live storefront canvas with custom domain DNS verification</span>
                </li>
              </ul>

              <div className="pt-2">
                <Button asChild size="lg" variant="default">
                  <Link to={user ? '/dashboard' : getLocalizedLink('/register')}>
                    <Store className="h-4 w-4" strokeWidth={2} />
                    <span>{user ? 'Go to dashboard' : 'Open free store'}</span>
                  </Link>
                </Button>
              </div>
            </div>

            {/* Coded Merchant Workspace Preview (replaces generic desk stock photo) */}
            <div className="lg:col-span-7 order-1 lg:order-2">
              <div className="rounded-3xl border border-[#E5EAF2] bg-[#F7F9FC] p-4 sm:p-6 shadow-ambient-lg">
                {/* Preview chrome header */}
                <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-[#E5EAF2]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-semibold text-[#091124] truncate">
                      Merchant counter &amp; web overview
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#526077] shrink-0">
                    Example preview
                  </span>
                </div>

                {/* Top KPI Strip */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4">
                  <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E5EAF2]">
                    <p className="text-xs font-medium text-[#526077]">Today&rsquo;s sales</p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-[#091124] tabular-nums mt-1">
                      {formatPrice(market === 'IN' ? 14850 : 620)}
                    </p>
                    <p className="text-xs text-emerald-700 font-medium mt-1">
                      0% platform commission
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E5EAF2]">
                    <p className="text-xs font-medium text-[#526077]">Synced stock count</p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-[#091124] tabular-nums mt-1">
                      142 items
                    </p>
                    <p className="text-xs text-[#526077] mt-1">
                      Counter &amp; web live
                    </p>
                  </div>
                </div>

                {/* Incoming WhatsApp Order Card */}
                <div className="rounded-2xl bg-white p-4 sm:p-5 border border-[#E5EAF2] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                        <MessageCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#091124]">
                          Incoming WhatsApp order
                        </p>
                        <p className="text-xs text-[#526077] mt-0.5 tabular-nums">
                          3 items · {formatPrice(market === 'IN' ? 1240 : 48)} · Pickup today
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-lg bg-[#EFF5FF] px-2.5 py-1 text-xs font-semibold text-[#0052FF] tabular-nums shrink-0">
                      Code: 4829
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <span className="text-xs text-[#526077]">
                      Confirm delivery handshake code before closing order.
                    </span>
                    <span className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#091124] px-3.5 py-2 text-xs font-semibold text-white shrink-0">
                      <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Download GST invoice
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. PRICING PREVIEW — Market-Aware Plans Synced with config/plans.ts */}
      <section className="bg-[#F7F9FC] border-y border-[#E5EAF2] py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-xl space-y-3">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#091124]">
                Clear plans with zero sales cut
              </h2>
              <p className="text-base text-[#334155]">
                Start free or select a plan based on catalog size and team needs.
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
              const isFeatured = Boolean(plan.highlighted);
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-3xl p-8 transition-shadow ${
                    isFeatured
                      ? 'bg-[#091124] text-white border border-[#182848] shadow-ambient-lg'
                      : 'bg-white text-[#091124] border border-[#E5EAF2] hover:shadow-ambient-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="font-display text-xl font-bold">{plan.displayName}</h3>
                      {isFeatured && (
                        <span className="rounded-full bg-[#EA580C] px-3 py-1 text-xs font-bold text-white">
                          Recommended
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 mb-3">
                      <span className="font-display text-4xl font-extrabold tabular-nums">
                        {formatPrice(plan.price.monthly)}
                      </span>
                      <span
                        className={`text-sm ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#526077]'}`}
                      >
                        /month
                      </span>
                    </div>

                    <p
                      className={`text-sm leading-relaxed mb-6 ${
                        isFeatured ? 'text-[#CBD5E1]' : 'text-[#526077]'
                      }`}
                    >
                      {plan.tagline}
                    </p>

                    <ul className="space-y-3 text-sm mb-8">
                      {(plan.id === 'pro'
                        ? [
                            market === 'IN' ? 'Everything in Free' : 'Everything in Starter',
                            `Up to ${plan.limits.products} products`,
                            'Connect custom domain',
                            `${plan.limits.staffAccounts} staff accounts`,
                            `${plan.limits.aiCreditsPerMonth} FeraSetu AI credits/month`,
                          ]
                        : plan.features.filter((feature) => feature.included).slice(0, 5).map((f) => f.label)
                      ).map((label) => (
                        <li key={label} className="flex items-start gap-2.5">
                          <Check
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              isFeatured ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                            }`}
                            strokeWidth={2.2}
                            aria-hidden="true"
                          />
                          <span className={isFeatured ? 'text-[#E2E8F0]' : 'text-[#334155]'}>
                            {label}
                          </span>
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
                      {plan.price.monthly === 0 ? 'Start free' : `Choose ${plan.displayName}`}
                    </Link>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. COMMON QUESTIONS — Smooth 700ms Accordion */}
      <section className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#091124] mb-10">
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
                    className="flex w-full min-h-[60px] items-center justify-between gap-4 py-4 text-left font-display text-lg font-semibold text-[#091124] hover:text-[#0052FF] transition-colors"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#526077] transition-transform duration-700 ease-smooth ${
                        isOpen ? 'rotate-180 text-[#0052FF]' : ''
                      }`}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    className={`grid accordion-smooth ${
                      isOpen ? 'grid-rows-[1fr] opacity-100 pb-5' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="text-base leading-relaxed text-[#334155] max-w-[65ch]">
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

      {/* 9. FINAL CTA — Sovereign Blue Action Band */}
      <section className="bg-[#0052FF] text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-xl space-y-3">
            <h2 className="font-display text-balance text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
              Put your shop online on your own terms
            </h2>
            <p className="text-lg text-[#DBEAFE] leading-relaxed">
              Start on a free ferasetu.store address today and keep direct ownership of your
              customers and revenue.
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
