import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import PublicLayout from '../components/public/PublicLayout';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useMarket } from '../contexts/MarketContext';
import {
  PRIMARY_CTA_LABEL,
  TRIAL_DAYS,
  getMarketCopy,
  getMarketPlans,
} from '../config/plans';
import { trackCtaClick, trackSignupStart } from '../lib/analytics/tracker';

function buildInitialQuantities(
  storePreviews: ReturnType<typeof getMarketCopy>['storePreviews']
): Record<string, Record<string, number>> {
  const result: Record<string, Record<string, number>> = {};
  for (const preview of storePreviews) {
    result[preview.id] = {};
    for (const item of preview.items) {
      result[preview.id][item.id] = item.defaultQty;
    }
  }
  return result;
}

export default function LandingPage() {
  const { getLocalizedLink } = useLanguage();
  const { user, register } = useAuth();
  const { market, setMarket, formatPrice } = useMarket();
  const plans = getMarketPlans(market);
  const marketCopy = useMemo(() => getMarketCopy(market), [market]);

  const [monthlySales, setMonthlySales] = useState(market === 'IN' ? 150000 : 8000);
  const [activePreviewId, setActivePreviewId] = useState<'grocery' | 'boutique' | 'delivery'>('grocery');
  const [cartQuantities, setCartQuantities] = useState<Record<string, Record<string, number>>>(() =>
    buildInitialQuantities(marketCopy.storePreviews)
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);

  // Sync market-dependent defaults when region/currency changes
  useEffect(() => {
    setMonthlySales(market === 'IN' ? 150000 : 8000);
    setCartQuantities(buildInitialQuantities(marketCopy.storePreviews));
  }, [market, marketCopy.storePreviews]);

  // Close invoice modal on Escape
  useEffect(() => {
    if (!showInvoiceModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInvoiceModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showInvoiceModal]);

  const sliderMin = market === 'IN' ? 25000 : 1000;
  const sliderMax = market === 'IN' ? 1000000 : 50000;
  const sliderStep = market === 'IN' ? 25000 : 1000;
  const salesPresets = market === 'IN' ? [50000, 150000, 500000] : [2000, 8000, 25000];
  const marketplaceCutMonthly = Math.round(monthlySales * 0.15);
  const marketplaceCutAnnual = marketplaceCutMonthly * 12;

  const activePreview =
    marketCopy.storePreviews.find((item) => item.id === activePreviewId) ??
    marketCopy.storePreviews[0];
  const activeCart = cartQuantities[activePreview.id] ?? {};
  const activeCartSubtotal = activePreview.items.reduce(
    (sum, item) => sum + item.price * (activeCart[item.id] ?? 0),
    0
  );
  const activeCartItemCount = activePreview.items.reduce(
    (sum, item) => sum + (activeCart[item.id] ?? 0),
    0
  );

  const updateItemQty = (storeId: string, itemId: string, delta: number) => {
    setCartQuantities((prev) => {
      const storeCart = { ...(prev[storeId] ?? {}) };
      const currentQty = storeCart[itemId] ?? 0;
      storeCart[itemId] = Math.max(0, Math.min(20, currentQty + delta));
      return { ...prev, [storeId]: storeCart };
    });
  };

  // Sample invoice math synced to active market
  const invoiceLineItems = useMemo(() => {
    const first = marketCopy.storePreviews[0].items[0];
    const second = marketCopy.storePreviews[0].items[1];
    return [
      { name: first.name, qty: 2, unitPrice: first.price, total: first.price * 2 },
      { name: second.name, qty: 1, unitPrice: second.price, total: second.price },
    ];
  }, [marketCopy.storePreviews]);
  const invoiceSubtotal = invoiceLineItems.reduce((acc, item) => acc + item.total, 0);
  const invoiceTaxAmount = Number(((invoiceSubtotal * marketCopy.taxRatePercent) / 100).toFixed(2));
  const invoiceGrandTotal = Number((invoiceSubtotal + invoiceTaxAmount).toFixed(2));

  const handleDownloadSampleInvoice = () => {
    const rows = invoiceLineItems
      .map(
        (item) =>
          `<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;">${item.name}</td><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;text-align:center;">${item.qty}</td><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;text-align:right;">${formatPrice(item.unitPrice)}</td><td style="padding:10px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${formatPrice(item.total)}</td></tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Sample ${marketCopy.taxInvoiceLabel} — ${marketCopy.sampleInvoiceNumber}</title>
<style>
body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 640px; margin: 40px auto; padding: 32px; border: 1px solid #e2e8f0; border-radius: 12px; }
.muted { color: #475569; font-size: 13px; }
.row { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
table { width: 100%; border-collapse: collapse; margin: 24px 0; font-size: 14px; }
th { text-align: left; color: #475569; font-size: 12px; text-transform: uppercase; padding-bottom: 8px; border-bottom: 2px solid #0f172a; }
.summary { max-width: 260px; margin-left: auto; font-size: 14px; }
.summary div { display: flex; justify-content: space-between; padding: 6px 0; }
.total { border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 10px; font-size: 16px; font-weight: 700; }
.note { margin-top: 28px; padding: 12px 16px; background: #eff6ff; color: #1e40af; border-radius: 8px; font-size: 13px; }
</style>
</head>
<body>
  <div class="row">
    <div>
      <h1 style="margin:0;font-size:20px;">${marketCopy.sampleShopName}</h1>
      <p class="muted" style="margin:4px 0 0;">${marketCopy.taxIdLabel}: ${marketCopy.taxIdSample}</p>
      <p class="muted" style="margin:2px 0 0;">Storefront: https://fresh-corner.ferasetu.store</p>
    </div>
    <div style="text-align:right;">
      <p style="margin:0;font-weight:700;">Sample ${marketCopy.taxInvoiceLabel}</p>
      <p class="muted" style="margin:4px 0 0;">Invoice #${marketCopy.sampleInvoiceNumber}</p>
      <p class="muted" style="margin:2px 0 0;">Customer: ${marketCopy.sampleCustomerName}</p>
    </div>
  </div>
  <table>
    <thead><tr><th>Item</th><th style="text-align:center;">Qty</th><th style="text-align:right;">Unit Price</th><th style="text-align:right;">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="summary">
    <div><span>Subtotal</span><span>${formatPrice(invoiceSubtotal)}</span></div>
    <div><span>${marketCopy.taxRateLabel}</span><span>${formatPrice(invoiceTaxAmount)}</span></div>
    <div><span>FeraSetu platform fee</span><span>${formatPrice(0)}</span></div>
    <div class="total"><span>Total</span><span>${formatPrice(invoiceGrandTotal)}</span></div>
  </div>
  <div class="note">${marketCopy.sampleSettlementNote}. 0% FeraSetu commission.</div>
  <p class="muted" style="margin-top:20px;">Sample receipt generated from the FeraSetu interactive preview.</p>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sample-${marketCopy.sampleInvoiceNumber.toLowerCase()}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Sample ${marketCopy.taxInvoiceShort} downloaded`);
  };

  const faqs = useMemo(
    () => [
      {
        q: 'Is FeraSetu built for physical shops and offline orders?',
        a: `Yes. FeraSetu is made for physical stores. Record walk-in counter bills, ${marketCopy.sampleCounterLabel} payments fast — and every offline bill automatically updates the same stock used by your online store and order link.`,
      },
      {
        q: 'How do I receive payments from customers?',
        a: `During setup you can add ${marketCopy.directPayOption}. Funds settle directly into your linked bank account with 0% FeraSetu commission.`,
      },
      {
        q: 'Does FeraSetu charge commission on orders?',
        a: `No. FeraSetu takes 0% platform commission on both offline counter sales and online orders. Standard payment processing fees apply only if customers pay through ${marketCopy.gatewayLabel}.`,
      },
      {
        q: 'Is there a free plan or free trial?',
        a: `Every plan (Starter, Pro, and Business) includes a ${TRIAL_DAYS}-day free trial so you can test your storefront, catalog, and checkout with zero risk before billing begins.`,
      },
      {
        q: 'Can I connect my own domain name?',
        a: 'Yes. Every shop starts on a ferasetu.store link, and Pro and Business plans let you connect your own custom domain from the Domains section with guided DNS setup.',
      },
      {
        q: 'Do I own my customer list and order history?',
        a: 'Yes. Your customers, phone numbers, offline bills, online orders, and products belong to you. View or export your records anytime with no exit fee.',
      },
    ],
    [marketCopy]
  );

  const handleGetStarted = (source: string) => {
    trackCtaClick(PRIMARY_CTA_LABEL, source, market);
    if (!user) {
      trackSignupStart(market, source);
      register();
    }
  };

  return (
    <PublicLayout>
      <SEO
        title="FeraSetu — Offline & Online Store (0% Commission)"
        description={`Built for physical stores to manage offline counter sales, online orders, and WhatsApp checkout. Accept ${marketCopy.gatewayList} with 0% commission. Start your ${TRIAL_DAYS}-day free trial.`}
        canonicalPath="/"
      />

      {/* 1. OPENING HERO — Photo-led Square × Coinbase Architectural Split */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="font-display text-balance text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold leading-[1.06] tracking-[-0.035em] text-[#0F172A]">
                Built for physical stores. Offline &amp; online orders in one place.
              </h1>

              <p className="text-lg leading-relaxed text-[#334155] max-w-[52ch]">
                Take fast walk-in counter bills, WhatsApp orders, and website checkouts on{' '}
                <span className="font-mono text-[15px] font-medium text-[#1D4ED8]">
                  ferasetu.store
                </span>{' '}
                or your own domain. Get paid directly via {marketCopy.gatewayList} with 0% FeraSetu commission.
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
                    <span>{PRIMARY_CTA_LABEL}</span>
                    <ArrowRight className="h-5 w-5" strokeWidth={2} />
                  </Button>
                )}

                <Button asChild variant="outline" size="xl" className="border-[#1D4ED8]/30 text-[#1D4ED8] hover:bg-[#EFF6FF] hover:text-[#1E40AF]">
                  <a href="#how-it-works">See how it works</a>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-sm font-medium text-[#334155]">
                <span className="inline-flex items-center gap-2">
                  <Store className="h-4 w-4 text-[#1D4ED8]" strokeWidth={2} aria-hidden="true" />
                  Offline counter billing
                </span>
                <span className="inline-flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#C2410C]" strokeWidth={2} aria-hidden="true" />
                  {marketCopy.gatewayLabel}
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" strokeWidth={2} aria-hidden="true" />
                  0% commission
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-[#EFF3F8] shadow-ambient-lg min-h-[300px] sm:min-h-[380px]">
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
                <div className="absolute inset-x-4 bottom-4 z-10 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-md shadow-ambient">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
                      <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    </span>
                    <span className="truncate font-mono text-xs sm:text-sm font-medium text-[#0F172A]">
                      yourshop.ferasetu.store
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#1E40AF]">
                    HTTPS included
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. OFFLINE + ONLINE ADVANTAGE */}
      <section className="bg-[#F8FAFC] border-b border-slate-200 py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#0F172A]">
                Built for physical shops first
              </h2>
              <p className="text-base leading-relaxed text-[#334155]">
                Most apps treat offline sales as an afterthought. FeraSetu is built around your shop counter first, so walk-in buyers and online orders work together cleanly.
              </p>
            </div>

            <div className="lg:col-span-7 divide-y divide-slate-200 border-y border-slate-200">
              <div className="py-6 flex gap-5">
                <div className="mt-2 h-2.5 w-2.5 rounded-full bg-[#C2410C] shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    Faster offline &amp; walk-in orders
                  </h3>
                  <p className="text-sm text-[#334155] mt-1.5 leading-relaxed max-w-[58ch]">
                    {marketCopy.sampleWalkInDesc}
                  </p>
                </div>
              </div>

              <div className="py-6 flex gap-5">
                <div className="mt-2 h-2.5 w-2.5 rounded-full bg-[#1D4ED8] shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    Offline &amp; online stock always match
                  </h3>
                  <p className="text-sm text-[#334155] mt-1.5 leading-relaxed max-w-[58ch]">
                    When you sell an item at your counter, it updates on your online store and order link right away — no double-selling or manual counting.
                  </p>
                </div>
              </div>

              <div className="py-6 flex gap-5">
                <div className="mt-2 h-2.5 w-2.5 rounded-full bg-[#0F172A] shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0F172A]">
                    Direct payments &amp; your own customer list
                  </h3>
                  <p className="text-sm text-[#334155] mt-1.5 leading-relaxed max-w-[58ch]">
                    Receive money via {marketCopy.gatewayList}. Every buyer name, number, and order history stays yours to view or export anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE MINI-STOREFRONT PREVIEW (coded interactive cart + live total) */}
      <section id="storefronts" className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl space-y-3">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#0F172A]">
                Try a sample storefront
              </h2>
              <p className="text-base text-[#334155] leading-relaxed">
                Pick a shop type and try adding items to the live sample cart on{' '}
                <span className="font-mono text-sm text-[#1D4ED8]">ferasetu.store</span>.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Example store categories"
              className="flex flex-wrap items-center gap-1 border-b border-slate-200"
            >
              {marketCopy.storePreviews.map((item) => {
                const isSelected = item.id === activePreview.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActivePreviewId(item.id)}
                    className={`min-h-[44px] px-4 text-sm font-semibold transition-colors border-b-2 -mb-px cursor-pointer ${
                      isSelected
                        ? 'border-[#1D4ED8] text-[#1D4ED8]'
                        : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Interactive coded mini-storefront browser frame */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-[#F8FAFC] shadow-ambient-md">
                {/* Browser bar */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span className="truncate font-mono text-xs sm:text-sm text-[#0F172A]">
                      https://{activePreview.storeUrl}
                    </span>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                    Interactive preview
                  </span>
                </div>

                {/* Coded Storefront Interior */}
                <div className="p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                        <ShoppingBag className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-[#0F172A] truncate">
                          {activePreview.storeName}
                        </p>
                        <p className="text-xs text-[#475569]">
                          Direct checkout · {marketCopy.gatewayLabel}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#0F172A] tabular-nums">
                      {activeCartItemCount} {activeCartItemCount === 1 ? 'item' : 'items'} in bag
                    </span>
                  </div>

                  {/* Interactive Sample Catalog Items */}
                  <ul className="divide-y divide-slate-200">
                    {activePreview.items.map((item) => {
                      const qty = activeCart[item.id] ?? 0;
                      return (
                        <li
                          key={item.id}
                          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 py-3.5"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-[#0F172A]">{item.name}</p>
                            <p className="text-xs text-[#475569] mt-0.5">{item.unit}</p>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <span className="text-sm font-bold text-[#0F172A] tabular-nums min-w-[4rem] text-right">
                              {formatPrice(item.price)}
                            </span>

                            {qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => updateItemQty(activePreview.id, item.id, 1)}
                                aria-label={`Add ${item.name}`}
                                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#1D4ED8] bg-white px-3.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                                <span>Add</span>
                              </button>
                            ) : (
                              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => updateItemQty(activePreview.id, item.id, -1)}
                                  aria-label={`Remove one ${item.name}`}
                                  className="inline-flex h-10 w-10 items-center justify-center text-[#0F172A] hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                  <Minus className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                                </button>
                                <span
                                  aria-live="polite"
                                  className="w-8 text-center text-xs font-bold text-[#0F172A] tabular-nums"
                                >
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateItemQty(activePreview.id, item.id, 1)}
                                  aria-label={`Add one more ${item.name}`}
                                  className="inline-flex h-10 w-10 items-center justify-center text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Live Order Total Summary */}
                  <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#9A3412] bg-[#FFF7ED] inline-flex items-center rounded-full px-2.5 py-0.5 mb-2">
                        0% platform fee · 100% direct payout
                      </p>
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-xs text-[#475569]">Order total</span>
                        <span
                          aria-live="polite"
                          className="font-display text-2xl font-bold text-[#0F172A] tabular-nums"
                        >
                          {formatPrice(activeCartSubtotal)}
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                        FeraSetu fee: {formatPrice(0)} · Payout to your bank: {formatPrice(activeCartSubtotal)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="brand"
                      size="default"
                      disabled={activeCartItemCount === 0}
                      onClick={() =>
                        toast.success(
                          `Sample order total: ${formatPrice(activeCartSubtotal)} (${formatPrice(0)} FeraSetu fee)`
                        )
                      }
                      className="shrink-0"
                    >
                      <span>Test checkout</span>
                      <ArrowRight className="h-4 w-4" strokeWidth={2} />
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6 lg:pt-2">
              <div className="space-y-3">
                <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] leading-[1.15] text-[#0F172A]">
                  {activePreview.headline}
                </h3>
                <p className="text-base text-[#334155] leading-relaxed">
                  {activePreview.summary}
                </p>
              </div>

              <ul className="space-y-3 text-sm text-[#0F172A]">
                {activePreview.highlights.map((point) => (
                  <li key={point} className="flex items-start gap-3">
                    <Check
                      className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5"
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
                    <span>{user ? 'Open storefront canvas' : PRIMARY_CTA_LABEL}</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. HOW IT WORKS — 3 Distinct Coded UI Step Visuals (zero duplicate stock photos) */}
      <section id="how-it-works" className="bg-[#F8FAFC] border-y border-slate-200 py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="max-w-2xl mb-12 space-y-3">
            <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#0F172A]">
              Set up offline &amp; online orders in three steps
            </h2>
            <p className="text-base text-[#334155] leading-relaxed">
              No coding, no plugins, and no confusing tech setup.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1: Add your products */}
            <article className="flex flex-col">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-5 min-h-[236px] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-xs font-semibold text-[#0F172A]">Catalog item</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                    <FileSpreadsheet className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                    CSV import
                  </span>
                </div>

                <div className="space-y-2.5 my-3">
                  <div>
                    <span className="block text-[11px] font-medium text-[#475569] mb-1">Product name</span>
                    <div className="h-9 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 flex items-center text-xs font-medium text-[#0F172A]">
                      {marketCopy.sampleItemName}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="block text-[11px] font-medium text-[#475569] mb-1">Price</span>
                      <div className="h-9 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 flex items-center text-xs font-semibold text-[#0F172A] tabular-nums">
                        {formatPrice(marketCopy.sampleItemPrice)}
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[#475569] mb-1">Stock</span>
                      <div className="h-9 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 flex items-center text-xs font-semibold text-[#0F172A] tabular-nums">
                        24 units
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] text-[#475569]">Syncs counter &amp; web</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#1D4ED8] px-2.5 py-1 text-[11px] font-semibold text-white">
                    <Plus className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                    Save item
                  </span>
                </div>
              </div>
              <p className="text-xs font-bold text-[#1D4ED8] mb-1.5">Step 1</p>
              <h3 className="font-display text-xl font-bold text-[#0F172A] mb-2">
                Add your products
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                Upload photos, prices, and stock counts one by one or import a CSV spreadsheet for both your counter and website.
              </p>
            </article>

            {/* Step 2: Connect your bank / payout method */}
            <article className="flex flex-col">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-5 min-h-[236px] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-xs font-semibold text-[#0F172A]">Payout setup</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FFF7ED] px-2 py-0.5 text-[11px] font-semibold text-[#9A3412]">
                    0% platform fee
                  </span>
                </div>

                <div className="space-y-2.5 my-3">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Wallet className="h-4 w-4 text-[#1D4ED8] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] truncate">
                          {marketCopy.gatewayLabel}
                        </p>
                        <p className="text-[11px] text-[#1E40AF] truncate">Connected</p>
                      </div>
                    </div>
                    <Check className="h-4 w-4 text-[#1D4ED8] shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Building2 className="h-4 w-4 text-[#475569] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] truncate">
                          Bank account payout
                        </p>
                        <p className="text-[11px] text-[#475569] truncate">Direct deposit</p>
                      </div>
                    </div>
                    <Lock className="h-3.5 w-3.5 text-[#475569] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-[#475569]">
                  Money goes straight to your account.
                </div>
              </div>
              <p className="text-xs font-bold text-[#9A3412] mb-1.5">Step 2</p>
              <h3 className="font-display text-xl font-bold text-[#0F172A] mb-2">
                Connect your bank / payout method
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                Link {marketCopy.gatewayLabel} or accept cash at the counter so every paid order settles straight to your business.
              </p>
            </article>

            {/* Step 3: Share your store link & take orders */}
            <article className="flex flex-col">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 mb-5 min-h-[236px] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <span className="text-xs font-semibold text-[#0F172A]">Share &amp; receive orders</span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Live link
                  </span>
                </div>

                <div className="space-y-3 my-3">
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2">
                    <span className="truncate font-mono text-[11px] font-medium text-[#0F172A]">
                      yourshop.ferasetu.store
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0 text-[#1D4ED8]">
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-xl bg-[#EFF6FF] px-3 py-2.5 border border-[#BFDBFE]">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F172A]">New pickup order</p>
                      <p className="text-[11px] text-[#1E40AF] tabular-nums">
                        3 items · {formatPrice(marketCopy.sampleOrderTotal)}
                      </p>
                    </div>
                    <Share2 className="h-4 w-4 text-[#1D4ED8] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 text-[11px] text-[#475569]">
                  {marketCopy.taxInvoiceLabel} ready for every order.
                </div>
              </div>
              <p className="text-xs font-bold text-[#0F172A] mb-1.5">Step 3</p>
              <h3 className="font-display text-xl font-bold text-[#0F172A] mb-2">
                Share your store link &amp; take orders
              </h3>
              <p className="text-sm text-[#334155] leading-relaxed">
                Send your store link to customers, manage walk-in and web orders on one screen, and download a {marketCopy.taxInvoiceShort} per bill.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 5. COMMISSION CALCULATOR — Deep Navy Anchor */}
      <section className="bg-[#0B1F3A] text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center rounded-xl border border-[#274670] bg-[#12294A] p-1" role="group" aria-label="Calculator currency region">
                <button
                  type="button"
                  aria-pressed={market === 'IN'}
                  onClick={() => setMarket('IN')}
                  className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors cursor-pointer ${
                    market === 'IN'
                      ? 'bg-white text-[#0B1F3A]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  India · ₹
                </button>
                <button
                  type="button"
                  aria-pressed={market !== 'IN'}
                  onClick={() => setMarket('US')}
                  className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold transition-colors cursor-pointer ${
                    market !== 'IN'
                      ? 'bg-white text-[#0B1F3A]'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  US · $
                </button>
              </div>
              <h2 className="font-display text-balance text-3xl sm:text-4xl lg:text-[2.5rem] font-bold tracking-[-0.03em] leading-[1.08] text-white">
                Check what 15% commission costs your shop each year
              </h2>
              <p className="text-base text-[#CBD5E1] leading-relaxed max-w-lg">
                Pick a turnover preset or drag the slider to compare a typical marketplace fee against FeraSetu&rsquo;s 0% platform commission.
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                {salesPresets.map((preset) => {
                  const isActive = monthlySales === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setMonthlySales(preset)}
                      className={`min-h-[44px] rounded-xl px-4 text-sm font-semibold tabular-nums border transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#C2410C] bg-[#C2410C] text-white'
                          : 'border-[#274670] bg-[#12294A] text-[#E2E8F0] hover:border-[#60A5FA] hover:text-white'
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
                  value={Math.min(sliderMax, Math.max(sliderMin, monthlySales))}
                  onChange={(e) => setMonthlySales(Number(e.target.value))}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer bg-[#1E3A5F] accent-[#C2410C]"
                />
                <div className="flex justify-between text-xs text-[#CBD5E1] tabular-nums">
                  <span>{formatPrice(sliderMin)}/mo</span>
                  <span>{formatPrice(sliderMax)}/mo</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#12294A] border border-[#274670] p-8 sm:p-10 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-[#274670]">
                  <div>
                    <p className="text-sm font-medium text-[#CBD5E1]">Annual commission avoided</p>
                    <p className="font-display text-4xl sm:text-5xl font-extrabold text-white tabular-nums mt-2 tracking-tight">
                      {formatPrice(marketplaceCutAnnual)}
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-[#C2410C] px-3.5 py-1 text-xs font-bold text-white whitespace-nowrap">
                    0% FeraSetu fee
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <p className="text-xs text-[#CBD5E1]">Typical marketplace (15%)</p>
                    <p className="font-display text-xl font-bold text-[#FDBA74] tabular-nums mt-1">
                      -{formatPrice(marketplaceCutMonthly)}/mo
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#CBD5E1]">FeraSetu commission</p>
                    <p className="font-display text-xl font-bold text-[#93C5FD] tabular-nums mt-1">
                      {formatPrice(0)}/mo
                    </p>
                    <p className="text-xs text-[#CBD5E1] mt-1">
                      + standard {marketCopy.gatewayLabel} fee
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  Illustrative calculation comparing against a 15% marketplace commission. Standard bank and {marketCopy.gatewayLabel} transaction fees apply on online payments.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. MERCHANT WORKSPACE — Editorial Desk Split with Interactive Invoice Button */}
      <section id="workspace" className="bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 space-y-6 order-2 lg:order-1">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#0F172A]">
                One workspace for counter and web operations
              </h2>
              <p className="text-base text-[#334155] leading-relaxed">
                Check today&rsquo;s sales, confirm pending orders, edit product stock, download {marketCopy.taxInvoiceShort}s, and use FeraSetu AI from one dashboard built for phones and desktops.
              </p>

              <ul className="space-y-3 text-sm text-[#0F172A]">
                <li className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Live order status with delivery verification codes</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>WhatsApp order assistant connected to your real catalog</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="h-4 w-4 text-[#C2410C] shrink-0 mt-0.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>FeraSetu AI live storefront canvas with custom domain DNS verification</span>
                </li>
              </ul>

              <div className="pt-2">
                <Button asChild size="lg" variant="brand">
                  <Link to={user ? '/dashboard' : getLocalizedLink('/register')}>
                    <Store className="h-4 w-4" strokeWidth={2} />
                    <span>{user ? 'Go to dashboard' : PRIMARY_CTA_LABEL}</span>
                  </Link>
                </Button>
              </div>
            </div>

            {/* Coded Merchant Workspace Preview */}
            <div className="lg:col-span-7 order-1 lg:order-2">
              <div className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-4 sm:p-6 shadow-ambient-lg">
                <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
                      Merchant counter &amp; web overview
                    </span>
                  </div>
                  <span className="text-xs font-medium text-[#475569] shrink-0">
                    Example preview
                  </span>
                </div>

                {/* Top KPI Strip */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4">
                  <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200">
                    <p className="text-xs font-medium text-[#475569]">Today&rsquo;s sales</p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums mt-1">
                      {formatPrice(marketCopy.sampleTodaySales)}
                    </p>
                    <p className="text-xs text-emerald-800 font-medium mt-1">
                      0% platform commission
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200">
                    <p className="text-xs font-medium text-[#475569]">Synced stock count</p>
                    <p className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tabular-nums mt-1">
                      142 items
                    </p>
                    <p className="text-xs text-[#475569] mt-1">
                      Counter &amp; web live
                    </p>
                  </div>
                </div>

                {/* Incoming Order Card with Working Invoice Preview Button */}
                <div className="rounded-2xl bg-white p-4 sm:p-5 border border-slate-200 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center shrink-0">
                        <MessageCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A]">
                          Incoming WhatsApp order
                        </p>
                        <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                          3 items · {formatPrice(marketCopy.sampleOrderTotal)} · Pickup today
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center rounded-lg bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1E40AF] tabular-nums shrink-0">
                      Code: 4829
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <span className="text-xs text-[#475569]">
                      Confirm delivery code before closing order.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowInvoiceModal(true)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
                    >
                      <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Download {marketCopy.taxInvoiceLabel}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. PRICING PREVIEW — Paid Plans with 14-day Free Trial */}
      <section className="bg-[#F8FAFC] border-y border-slate-200 py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-xl space-y-3">
              <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] leading-[1.1] text-[#0F172A]">
                Clear plans with zero sales cut
              </h2>
              <p className="text-base text-[#334155]">
                Every plan includes a {TRIAL_DAYS}-day free trial. Pick based on catalog size and team needs.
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
                      ? 'bg-[#0B1F3A] text-white border border-[#1E3A5F] shadow-ambient-lg'
                      : 'bg-white text-[#0F172A] border border-slate-200 hover:shadow-ambient-md'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="font-display text-xl font-bold">{plan.displayName}</h3>
                      {isFeatured && (
                        <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-bold text-[#9A3412]">
                          Recommended
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1 mb-2">
                      <span className="font-display text-4xl font-extrabold tabular-nums">
                        {formatPrice(plan.price.monthly)}
                      </span>
                      <span
                        className={`text-sm ${isFeatured ? 'text-[#CBD5E1]' : 'text-[#475569]'}`}
                      >
                        /month
                      </span>
                    </div>

                    <p
                      className={`text-xs font-semibold mb-3 ${
                        isFeatured ? 'text-[#93C5FD]' : 'text-[#1E40AF]'
                      }`}
                    >
                      Includes {TRIAL_DAYS}-day free trial
                    </p>

                    <p
                      className={`text-sm leading-relaxed mb-6 ${
                        isFeatured ? 'text-[#CBD5E1]' : 'text-[#475569]'
                      }`}
                    >
                      {plan.tagline}
                    </p>

                    <ul className="space-y-3 text-sm mb-8">
                      {(plan.id === 'pro'
                        ? [
                            'Everything in Starter',
                            `Up to ${plan.limits.products} products`,
                            'Connect custom domain',
                            `${plan.limits.staffAccounts} staff accounts`,
                            `${plan.limits.aiCreditsPerMonth} FeraSetu AI credits/month`,
                          ]
                        : plan.features
                            .filter((feature) => feature.included)
                            .slice(0, 5)
                            .map((f) => f.label)
                      ).map((label) => (
                        <li key={label} className="flex items-start gap-2.5">
                          <Check
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              isFeatured ? 'text-[#60A5FA]' : 'text-[#1D4ED8]'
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
                    <Link to={getLocalizedLink(`/register?plan=${plan.id}&market=${market}`)}>
                      {PRIMARY_CTA_LABEL}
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
          <h2 className="font-display text-balance text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#0F172A] mb-10">
            Common questions
          </h2>

          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-1">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full min-h-[60px] items-center justify-between gap-4 py-4 text-left font-display text-lg font-semibold text-[#0F172A] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#475569] transition-transform duration-700 ease-smooth ${
                        isOpen ? 'rotate-180 text-[#1D4ED8]' : ''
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

      {/* 9. FINAL CTA — Trust Blue Action Band */}
      <section className="bg-[#1D4ED8] text-white py-20 lg:py-24">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div className="max-w-xl space-y-3">
            <h2 className="font-display text-balance text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-white">
              Put your shop online on your own terms
            </h2>
            <p className="text-lg text-[#DBEAFE] leading-relaxed">
              Start your {TRIAL_DAYS}-day free trial on a ferasetu.store address today and keep direct ownership of your customers and revenue.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Button
              type="button"
              variant="brand"
              size="xl"
              onClick={() => handleGetStarted('final_cta')}
            >
              <span>{PRIMARY_CTA_LABEL}</span>
              <ArrowRight className="h-5 w-5" strokeWidth={2} />
            </Button>
            <Button
              asChild
              size="xl"
              variant="outline"
              className="bg-white/10 text-white border-white/35 hover:bg-white hover:text-[#1D4ED8]"
            >
              <Link to={getLocalizedLink('/docs')}>Read the docs</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Sample Invoice Preview Modal */}
      {showInvoiceModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sample-invoice-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInvoiceModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
              <div>
                <h2 id="sample-invoice-title" className="font-display text-lg font-bold text-[#0F172A]">
                  Sample {marketCopy.taxInvoiceLabel}
                </h2>
                <p className="text-xs text-[#475569] mt-0.5 tabular-nums">
                  Invoice #{marketCopy.sampleInvoiceNumber} · {marketCopy.sampleShopName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                aria-label="Close invoice preview"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap justify-between gap-4 text-xs text-[#334155]">
                <div>
                  <p className="font-semibold text-[#0F172A]">{marketCopy.sampleShopName}</p>
                  <p className="mt-0.5 tabular-nums">
                    {marketCopy.taxIdLabel}: {marketCopy.taxIdSample}
                  </p>
                  <p className="font-mono mt-0.5">fresh-corner.ferasetu.store</p>
                </div>
                <div className="sm:text-right">
                  <p className="font-semibold text-[#0F172A]">Bill to</p>
                  <p className="mt-0.5">{marketCopy.sampleCustomerName}</p>
                  <p className="mt-0.5">{marketCopy.gatewayLabel}</p>
                </div>
              </div>

              <div className="overflow-x-auto border-y border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-[#475569] border-b border-slate-100">
                      <th className="py-2.5 pr-3 font-semibold">Item</th>
                      <th className="py-2.5 px-2 text-center font-semibold">Qty</th>
                      <th className="py-2.5 pl-3 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoiceLineItems.map((line) => (
                      <tr key={line.name}>
                        <td className="py-3 pr-3 font-medium text-[#0F172A]">{line.name}</td>
                        <td className="py-3 px-2 text-center text-[#475569] tabular-nums">{line.qty}</td>
                        <td className="py-3 pl-3 text-right font-semibold text-[#0F172A] tabular-nums">
                          {formatPrice(line.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-2 text-sm sm:ml-auto sm:max-w-[260px]">
                <div className="flex justify-between text-[#334155]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatPrice(invoiceSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[#334155]">
                  <span>{marketCopy.taxRateLabel}</span>
                  <span className="tabular-nums">{formatPrice(invoiceTaxAmount)}</span>
                </div>
                <div className="flex justify-between text-[#1E40AF] font-medium">
                  <span>FeraSetu fee (0%)</span>
                  <span className="tabular-nums">{formatPrice(0)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#0F172A]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(invoiceGrandTotal)}</span>
                </div>
              </div>

              <p className="rounded-xl bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E40AF]">
                {marketCopy.sampleSettlementNote}. This is an interactive sample receipt.
              </p>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
                <Button type="button" variant="outline" onClick={() => setShowInvoiceModal(false)}>
                  Close
                </Button>
                <Button type="button" variant="brand" onClick={handleDownloadSampleInvoice}>
                  <Download className="h-4 w-4" strokeWidth={1.75} />
                  <span>Download sample receipt</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PublicLayout>
  );
}
