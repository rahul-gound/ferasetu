/**
 * UpgradePage — In-app upgrade flow with Market Awareness,
 * 14-day trial management, and trust-first cancellation.
 */
import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Check, ArrowRight, Loader2, ShieldCheck, Zap, Sparkles, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useMarket } from '../contexts/MarketContext';
import api from '../services/api';
import SEO from '../components/SEO';
import PlanBadge from '../components/ui/PlanBadge';
import PricingCard from '../components/pricing/PricingCard';
import FeatureComparison from '../components/pricing/FeatureComparison';
import ValueCalculator from '../components/pricing/ValueCalculator';
import PricingFAQ from '../components/pricing/PricingFAQ';
import MarketSelector from '../components/marketing/MarketSelector';
import { getMarketPlans, normalizePlanId, getPlan, getNextPlan, isFreePlan } from '../config/plans';
import type { PlanDefinition } from '../config/plans';
import { validateCashfreePaymentResponse, CashfreeConfigurationError } from '../utils/cashfree';
import posthog from '../lib/posthog';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
    Cashfree?: any;
  }
}

function loadCashfreeScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (typeof window === 'undefined') { resolve(false); return; }
    if (window.Cashfree) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (typeof window === 'undefined') { resolve(false); return; }
    if (window.Razorpay) { resolve(true); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function UpgradePage() {
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const { market, setMarket, isMarketOverridden, config, subscription, refreshSubscription } = useMarket();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Default currency toggle to India (INR) for Indian merchant accounts unless user manually switched
  useEffect(() => {
    if (isMarketOverridden) return;
    const isIndianUser =
      (user as any)?.market === 'IN' ||
      (user as any)?.currency === 'INR' ||
      String(user?.phone || '').startsWith('+91') ||
      String(user?.subdomain || '').includes('vasai') ||
      (typeof Intl !== 'undefined' && Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Kolkata');
    if (isIndianUser && market !== 'IN') {
      setMarket('IN');
    }
  }, [user, market, setMarket, isMarketOverridden]);

  const currentPlanId = normalizePlanId(user?.plan);
  const currentPlan = getPlan(user?.plan, null, market);
  const nextPlan = getNextPlan(user?.plan);
  const marketPlans = getMarketPlans(market);

  const verifiedOrderIds = useRef<Set<string>>(new Set());

  // Handle return from Cashfree checkout via ?order_id=
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('order_id');
    if (!orderId || !user) return;
    if (verifiedOrderIds.current.has(orderId)) return;
    verifiedOrderIds.current.add(orderId);

    // Clean URL parameter immediately to prevent duplicate runs on re-renders
    window.history.replaceState({}, '', window.location.pathname);

    let isMounted = true;
    const verifyCashfree = async () => {
      setUpgrading('verifying');
      const toastId = toast.loading('Verifying your payment with Cashfree...');
      try {
        const verifyRes = await api.post('/payment/verify', {
          cashfree_order_id: orderId,
          order_id: orderId,
          transaction_id: orderId,
        });

        if (verifyRes.data.success) {
          toast.success(verifyRes.data.message || 'Payment verified and plan activated!', { id: toastId });
          if (refreshSubscription) await refreshSubscription();
          if (updateUser) await updateUser({ plan: verifyRes.data.plan });
          navigate('/dashboard');
        } else {
          toast.error(verifyRes.data.error || 'Payment verification failed.', { id: toastId });
        }
      } catch (err: any) {
        toast.error(err?.response?.data?.error || 'Failed to verify payment with Cashfree.', { id: toastId });
      } finally {
        if (isMounted) setUpgrading(null);
      }
    };

    verifyCashfree();
    return () => { isMounted = false; };
  }, [user, updateUser, refreshSubscription, navigate]);

  const handleSelectPlan = async (plan: PlanDefinition) => {
    if (!user) { navigate('/login'); return; }
    if (normalizePlanId(user.plan) === plan.id) return;

    setUpgrading(plan.id);
    try {
      const res = await api.post('/payment/initialize', {
        plan: plan.id,
        billingCycle: billing,
      });

      if (!res.data.success) {
        toast.error(res.data.error || 'Could not start the upgrade. Please try again.');
        return;
      }

      // Free plans are activated directly by the backend — Razorpay is never used.
      if (!res.data.requiresPayment) {
        toast.success(`${plan.displayName} plan activated!`);
        if (updateUser) await updateUser({ plan: plan.id });
        navigate('/dashboard');
        return;
      }

      posthog.capture('subscription_checkout_started', {
        plan_id: plan.id,
        billing_cycle: billing,
        payment_gateway: res.data.gateway || (res.data.stripeUrl ? 'stripe' : 'razorpay'),
      });

      // Paid plans via Razorpay Checkout (Primary for FeraSetu subscriptions)
      if (res.data.gateway === 'razorpay' || (!res.data.gateway && !res.data.stripeUrl && res.data.razorpayOrderId)) {
        const razorpayLoaded = await loadRazorpayScript();
        if (!razorpayLoaded || !window.Razorpay) {
          toast.error('Could not load Razorpay payment window. Please check your connection and try again.');
          setUpgrading(null);
          return;
        }

        const razorpay = new window.Razorpay({
          key: res.data.razorpayKeyId || import.meta.env.VITE_RAZORPAY_KEY_ID,
          amount: res.data.amount * 100,
          currency: res.data.currency || 'INR',
          name: 'FeraSetu',
          description: `${plan.displayName} plan (${billing})`,
          order_id: res.data.razorpayOrderId,
          prefill: { email: user.email, name: user.name },
          theme: { color: '#FF6B35' },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await api.post('/payment/verify', {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                transaction_id: res.data.id,
              });

              if (verifyRes.data.success) {
                toast.success(`${plan.displayName} plan activated successfully!`);
                if (updateUser) await updateUser({ plan: plan.id });
                navigate('/dashboard');
              } else {
                toast.error(verifyRes.data.error || 'Payment verification failed.');
              }
            } catch (verifyErr: any) {
              toast.error(verifyErr?.response?.data?.error || 'Payment verification failed.');
            } finally {
              setUpgrading(null);
            }
          },
          modal: {
            ondismiss: () => {
              setUpgrading(null);
            }
          }
        });

        razorpay.open();
        return;
      }

      // Paid plans via Stripe Checkout (US & Europe markets)
      if (res.data.gateway === 'stripe' || res.data.stripeUrl) {
        if (res.data.stripeUrl) {
          window.location.href = res.data.stripeUrl;
          return;
        }
        toast.error('Stripe checkout session URL was not provided.');
        return;
      }

      // Fallback: Paid plans via Cashfree Checkout
      if (res.data.gateway === 'cashfree') {
        try {
          const { paymentSessionId, mode } = validateCashfreePaymentResponse(res.data);
          const cashfreeLoaded = await loadCashfreeScript();
          if (cashfreeLoaded && window.Cashfree) {
            const cashfree = window.Cashfree({ mode });
            cashfree.checkout({
              paymentSessionId,
              redirectTarget: '_self',
            });
            return;
          } else {
            toast.error('Could not load Cashfree checkout window. Please check your connection and try again.');
            setUpgrading(null);
            return;
          }
        } catch (err: any) {
          if (err instanceof CashfreeConfigurationError) {
            toast.error(err.message);
            setUpgrading(null);
            return;
          }
          throw err;
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || 'Something went wrong. Please try again.');
      setUpgrading(null);
    } finally {
      setUpgrading(null);
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      const res = await api.post('/payment/cancel-subscription');
      if (res.data.success) {
        posthog.capture('subscription_renewal_cancelled', {
          plan_id: currentPlanId,
        });
        toast.success('Subscription renewal cancelled. Access continues until your billing period ends.');
        if (updateUser) {
          await updateUser({
            cancel_at_period_end: true,
            plan_expires_at: res.data.plan_expires_at,
          } as any);
        }
        setShowCancelModal(false);
      } else {
        toast.error(res.data.error || 'Failed to cancel subscription.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to cancel subscription.');
    } finally {
      setCancelling(false);
    }
  };

  const handleResumeSubscription = async () => {
    setCancelling(true);
    try {
      const res = await api.post('/payment/resume-subscription');
      if (res.data.success) {
        posthog.capture('subscription_renewal_resumed', {
          plan_id: currentPlanId,
        });
        toast.success('Subscription renewal resumed.');
        if (updateUser) {
          await updateUser({
            cancel_at_period_end: false,
          } as any);
        }
      } else {
        toast.error(res.data.error || 'Failed to resume subscription.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to resume subscription.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <>
      <SEO
        title="Upgrade Your Plan — FeraSetu"
        description="Choose the right plan for your business. Honest pricing, no hidden fees."
        url="https://ferasetu.com/upgrade"
        type="website"
        noindex
      />

      <div className="py-6">
        {/* Navigation bar */}
        <div className="mx-auto mb-7 max-w-[1100px] px-5 sm:px-6">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-[#526077] hover:bg-[#EFF3F8] hover:text-[#091124] transition-colors"
            >
              <ArrowLeft size={16} strokeWidth={1.75} />
              <span>Back</span>
            </button>
            <MarketSelector variant="pills" />
          </div>
        </div>

        {/* Subscription Status Banners */}
        <div className="mx-auto mb-6 max-w-[1100px] px-5 sm:px-6 space-y-3">
          {/* Active 14-day trial banner (> 3 days remaining) */}
          {market !== 'IN' && subscription.isTrialing && !subscription.isEndingSoon && (
            <div className="rounded-2xl bg-[#0052FF] border border-[#0042D6] p-5 text-white">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 font-display font-bold text-lg">
                    <Sparkles size={18} className="text-[#FED7AA]" />
                    <span>14-day free trial: {subscription.trialDaysRemaining} {subscription.trialDaysRemaining === 1 ? 'day' : 'days'} left</span>
                  </div>
                  <p className="text-sm text-[#DBEAFE] mt-1">
                    Select a plan below to keep your storefront active when your trial ends.
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-[#EA580C] px-3 py-1 text-xs font-semibold text-white">
                  Trial active
                </span>
              </div>
            </div>
          )}

          {/* Trial Ending Soon banner (<= 3 days remaining) */}
          {market !== 'IN' && subscription.isTrialing && subscription.isEndingSoon && (
            <div className="rounded-2xl bg-[#FFF4ED] border border-[#EA580C] p-5 text-[#091124]">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <AlertCircle size={22} className="text-[#EA580C] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display font-bold text-base text-[#091124]">
                      Free trial ending soon: {subscription.trialDaysRemaining} {subscription.trialDaysRemaining === 1 ? 'day' : 'days'} left
                    </h3>
                    <p className="text-sm text-[#334155] mt-1 leading-relaxed">
                      Pick a plan below to keep customer ordering active without interruption.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full bg-[#EA580C] px-3 py-1 text-xs font-semibold text-white">
                  Ending soon
                </span>
              </div>
            </div>
          )}

          {/* Expired trial alert */}
          {market !== 'IN' && subscription.isTrialExpired && (
            <div className="rounded-2xl bg-white border-2 border-orange-500 p-5 text-slate-900 shadow-sm">
              <div className="flex items-start gap-3">
                <AlertCircle size={24} className="text-orange-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-black text-base text-slate-900">
                    Your 14-Day Free Trial Has Concluded
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Trust-First Billing: We did not surprise-charge you. Your products, orders, and store configurations are safely preserved. Select a plan below to reactivate customer ordering and continue running your store.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Cancelled plan pending expiration banner */}
          {subscription.isPaidActive && subscription.isCancelled && (
            <div className="rounded-2xl bg-slate-100 border border-slate-300 p-5 text-slate-800">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <div className="font-black text-base text-slate-900">
                    Subscription Cancellation Scheduled
                  </div>
                  <p className="text-sm text-slate-600 mt-1">
                    Your plan is cancelled, but you can continue using FeraSetu until{' '}
                    <strong>{subscription.planExpiresAt ? subscription.planExpiresAt.toLocaleDateString() : 'the end of your billing cycle'}</strong>.
                  </p>
                </div>
                <button
                  onClick={handleResumeSubscription}
                  disabled={cancelling}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow transition-all"
                >
                  Resume Renewal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Page header */}
        <div className="mx-auto mb-11 max-w-2xl px-5 sm:px-6 text-center">
          {user && (
            <div className="mb-3.5 flex items-center justify-center gap-2">
              <span className="text-xs font-medium text-[#526077]">Current plan:</span>
              <PlanBadge plan={user.plan} size="md" />
            </div>
          )}
          <h1 className="font-display text-balance text-3xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[#091124]">
            {isFreePlan(user?.plan)
              ? 'Take your business further'
              : `Upgrade from ${currentPlan.displayName}`
            }
          </h1>
          <p className="mx-auto mt-3.5 mb-6 max-w-xl text-base text-[#526077] leading-relaxed">
            {market === 'IN'
              ? isFreePlan(user?.plan)
                ? 'Start on Free (up to 25 products) or upgrade to Pro (up to 500 products, custom domain, and analytics).'
                : nextPlan
                ? nextPlan.outcome
                : 'You are on the top tier with full catalog and FeraSetu AI access.'
              : nextPlan
              ? nextPlan.outcome
              : 'You are on the top tier with full catalog and FeraSetu AI access.'}
          </p>

          {/* Billing toggle */}
          <div
            role="tablist"
            aria-label="Billing cycle"
            className="inline-flex items-center rounded-2xl border border-[#E5EAF2] bg-[#F1F5F9] p-1"
          >
            {(['monthly', 'yearly'] as const).map(cycle => (
              <button
                key={cycle}
                type="button"
                role="tab"
                id={`billing-toggle-${cycle}`}
                onClick={() => setBilling(cycle)}
                aria-selected={billing === cycle}
                className={`min-h-[40px] rounded-xl px-5 text-sm font-semibold transition-colors ${
                  billing === cycle
                    ? 'bg-white text-[#091124] border border-[#E5EAF2]'
                    : 'text-[#526077] hover:text-[#091124] border border-transparent'
                }`}
              >
                <span>{cycle === 'monthly' ? 'Monthly' : 'Annual'}</span>
                {cycle === 'yearly' && (
                  <span className="ml-2 rounded-md bg-[#ECFDF5] px-1.5 py-0.5 text-xs font-semibold text-[#047857]">
                    Save 2 months
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Pricing Cards */}
        <section
          aria-label="Upgrade options"
          className={`mx-auto px-5 sm:px-6 pb-16 ${market === 'IN' ? 'max-w-[1100px]' : 'max-w-[960px]'}`}
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
            {marketPlans.map(plan => (
              <PricingCard
                key={plan.id}
                plan={plan}
                billingCycle={billing}
                isCurrentPlan={currentPlanId === plan.id}
                loading={upgrading === plan.id}
                isAuthenticated={!!user}
                onSelect={handleSelectPlan}
              />
            ))}
          </div>

          {/* Trust & Strict No-Refund Policy Strip */}
          <div className="mt-8 pt-6 border-t border-slate-200/60 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 font-medium text-center">
            <span className="inline-flex items-center gap-1.5 text-slate-700 font-semibold">
              <ShieldCheck size={14} className="text-emerald-600" />
              Secure 256-bit payment via {market === 'IN' ? 'Cashfree' : 'Stripe'}
            </span>
            <span>•</span>
            <span>0% sales commission</span>
            <span>•</span>
            <span>Cancel anytime to stop future renewals</span>
            <span>•</span>
            <span className="text-amber-800 font-semibold">Strictly non-refundable — no partial refunds, prorated credits, or money-back guarantee</span>
          </div>

          {/* Non-Custodial Direct Settlement & Data Sovereignty Guarantee */}
          <div className="mt-6 max-w-3xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 flex items-center justify-center shrink-0">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 m-0">We Never Touch Your Money</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed m-0">
                  Customer payments go directly to your Cashfree, UPI, or Stripe account. Zero platform escrow, zero payout holds, zero intermediary cuts.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 flex items-center justify-center shrink-0">
                <Check size={20} />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 m-0">100% Data Sovereignty</h4>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed m-0">
                  You own all your product catalogs, order history, and customer phone contacts. Export everything to CSV anytime with 1 click from your dashboard.
                </p>
              </div>
            </div>
          </div>

          {/* Cancellation management for active paid users */}
          {subscription.isPaidActive && !subscription.isCancelled && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="text-xs text-slate-400 hover:text-red-600 font-semibold underline transition-colors"
              >
                Cancel subscription renewal
              </button>
            </div>
          )}
        </section>

        {/* Cancel Confirmation Modal */}
        {showCancelModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-fade-in">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100">
              <h3 className="text-lg font-black text-slate-900">Cancel Future Renewal?</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Cancellation stops future automatic renewals. In accordance with our Terms of Service, all subscription charges are strictly non-refundable and no partial or prorated refunds are issued. You retain full access to all features on your plan until the end of your prepaid billing period ({subscription.planExpiresAt ? subscription.planExpiresAt.toLocaleDateString() : 'current period'}). Your data and products are safely preserved.
              </p>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="rounded-xl px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-100"
                >
                  Keep My Plan
                </button>
                <button
                  type="button"
                  onClick={handleCancelSubscription}
                  disabled={cancelling}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 shadow"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Feature Comparison Table */}
        <div className="mx-auto mb-16 max-w-[1100px] px-5 sm:px-6">
          <FeatureComparison />
        </div>

        {/* Value Calculator */}
        <div className="mx-auto mb-16 max-w-[1100px] px-5 sm:px-6">
          <ValueCalculator billingCycle={billing} />
        </div>

        {/* FAQ Section */}
        <div className="mx-auto max-w-[1100px] px-5 sm:px-6">
          <PricingFAQ />
        </div>
      </div>
    </>
  );
}
