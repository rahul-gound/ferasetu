import { useState } from 'react';
import { ShieldCheck, Lock, BarChart3, Megaphone, X } from 'lucide-react';
import { useConsent } from '../../contexts/ConsentContext';
import { Link } from 'react-router-dom';

export default function ConsentBanner() {
  const {
    consent,
    hasResponded,
    isModalOpen,
    acceptAll,
    rejectAll,
    savePreferences,
    openPreferencesModal,
    closePreferencesModal,
  } = useConsent();

  const [analyticsEnabled, setAnalyticsEnabled] = useState(consent.analytics);
  const [marketingEnabled, setMarketingEnabled] = useState(consent.marketing);

  // Storefront Isolation Invariant:
  // Independent merchant storefronts must never display FeraSetu's platform cookie bar.
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname.toLowerCase();
    const pathname = window.location.pathname.toLowerCase();
    const isShopRoute = pathname.startsWith('/shop/') || pathname === '/shop';
    const isStorefrontSubdomain =
      (hostname.endsWith('.ferasetu.com') &&
        !['www', 'app', 'admin', 'auth', 'api'].includes(hostname.split('.')[0])) ||
      (hostname.endsWith('.ferasetu.store') &&
        !['www', 'app', 'admin', 'auth', 'api'].includes(hostname.split('.')[0])) ||
      (hostname.endsWith('.localhost') && hostname !== 'localhost') ||
      (!hostname.includes('ferasetu') &&
        !hostname.includes('localhost') &&
        !hostname.includes('127.0.0.1') &&
        !hostname.includes('github.dev'));
    if (isShopRoute || isStorefrontSubdomain) {
      return null;
    }
  }

  if (hasResponded && !isModalOpen) {
    return null;
  }

  const handleSaveCustom = () => {
    savePreferences(analyticsEnabled, marketingEnabled);
  };

  if (isModalOpen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cookie-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
      >
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0052FF] shrink-0">
                <ShieldCheck size={18} strokeWidth={1.75} />
              </div>
              <div>
                <h3 id="cookie-modal-title" className="text-sm font-bold text-slate-900">
                  Privacy &amp; Cookie Preferences
                </h3>
                <p className="text-xs text-slate-600">Manage your cookie settings</p>
              </div>
            </div>
            <button
              type="button"
              onClick={closePreferencesModal}
              className="text-slate-500 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close preferences"
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div className="p-6 space-y-3 max-h-[70vh] overflow-y-auto">
            <div className="p-4 bg-slate-50 rounded-xl flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Lock size={15} strokeWidth={1.75} className="text-slate-600" />
                  <span className="font-semibold text-slate-900 text-sm">Essential</span>
                  <span className="text-xs font-medium text-slate-600">Always on</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Required for sign-in, session security, and core store operations.
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <BarChart3 size={15} strokeWidth={1.75} className="text-[#0052FF]" />
                  <span className="font-semibold text-slate-900 text-sm">Analytics</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Helps measure page speed and catch errors without selling personal data.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={analyticsEnabled}
                onClick={() => setAnalyticsEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-10 shrink-0 cursor-pointer rounded-full transition-colors ${
                  analyticsEnabled ? 'bg-[#0052FF]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition mt-1 ml-1 ${
                    analyticsEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Megaphone size={15} strokeWidth={1.75} className="text-[#EA580C]" />
                  <span className="font-semibold text-slate-900 text-sm">Attribution</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Tracks which link or referral brought you here. Off by default.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={marketingEnabled}
                onClick={() => setMarketingEnabled((v) => !v)}
                className={`relative inline-flex h-6 w-10 shrink-0 cursor-pointer rounded-full transition-colors ${
                  marketingEnabled ? 'bg-[#EA580C]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition mt-1 ml-1 ${
                    marketingEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <Link
              to="/privacy"
              onClick={closePreferencesModal}
              className="text-xs font-medium text-slate-600 hover:text-[#0052FF] transition-colors"
            >
              Privacy policy
            </Link>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={rejectAll}
                className="flex-1 sm:flex-none min-h-[40px] px-4 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={handleSaveCustom}
                className="flex-1 sm:flex-none min-h-[40px] px-4 text-xs font-semibold text-white bg-[#0052FF] hover:bg-[#0042D6] rounded-xl transition-colors cursor-pointer"
              >
                Save choices
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Slim Bottom Bar — single row on desktop, compact 2-line sheet on mobile
  return (
    <div
      role="region"
      aria-label="Cookie choices"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/97 backdrop-blur-md shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
    >
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
        <p className="text-xs text-slate-700 leading-snug">
          We use cookies for sign-in security and basic analytics. We never sell your data.{' '}
          <button
            type="button"
            onClick={() => {
              setAnalyticsEnabled(consent.analytics);
              setMarketingEnabled(consent.marketing);
              openPreferencesModal();
            }}
            className="font-semibold text-[#0052FF] underline underline-offset-2 hover:text-[#0042D6] cursor-pointer"
          >
            Preferences
          </button>
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={rejectAll}
            className="flex-1 sm:flex-none min-h-[38px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
          >
            Essential only
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="flex-1 sm:flex-none min-h-[38px] px-4 rounded-xl border border-[#0052FF] bg-[#0052FF] hover:bg-[#0042D6] text-white text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
