import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles, TrendingUp, Settings2 } from 'lucide-react';

export type NavSectionKey =
  | 'home'
  | 'orders'
  | 'products'
  | 'customers'
  | 'online-store'
  | 'offers'
  | 'money'
  | 'ai'
  | 'settings'
  | 'help';

export interface SectionTab {
  label: string;
  to: string;
  matchPrefixes: string[];
}

export interface NavSectionDef {
  key: NavSectionKey;
  label: string;
  tabs: SectionTab[];
}

export const NAV_SECTIONS: Record<Exclude<NavSectionKey, 'home' | 'orders' | 'customers'>, NavSectionDef> = {
  products: {
    key: 'products',
    label: 'Products',
    tabs: [
      { label: 'Products', to: '/products', matchPrefixes: ['/products'] },
      { label: 'Transfers', to: '/transfers', matchPrefixes: ['/transfers'] },
    ],
  },
  'online-store': {
    key: 'online-store',
    label: 'Online Store',
    tabs: [
      {
        label: 'SEO & Settings',
        to: '/website-settings',
        matchPrefixes: ['/website-settings', '/website-builder/settings', '/marketing-and-seo', '/marketing-seo'],
      },
      { label: 'Domains', to: '/domains', matchPrefixes: ['/domains'] },
    ],
  },
  offers: {
    key: 'offers',
    label: 'Offers',
    tabs: [
      { label: 'Discounts', to: '/discounts', matchPrefixes: ['/discounts', '/dashboard/discounts'] },
      { label: 'Gift Cards', to: '/gift-cards', matchPrefixes: ['/gift-cards'] },
    ],
  },
  money: {
    key: 'money',
    label: 'Money',
    tabs: [
      { label: 'Payments', to: '/payments', matchPrefixes: ['/payments', '/operations/payments'] },
      { label: 'Analytics', to: '/analytics', matchPrefixes: ['/analytics'] },
    ],
  },
  ai: {
    key: 'ai',
    label: 'FeraSetu AI',
    tabs: [
      { label: 'Assistant', to: '/ferasetu-ai', matchPrefixes: ['/ferasetu-ai', '/fera-ai', '/ai-assistant'] },
      { label: 'WhatsApp', to: '/whatsapp-assistant', matchPrefixes: ['/whatsapp-assistant', '/dashboard/whatsapp-assistant'] },
      { label: 'Credits', to: '/ai-credits', matchPrefixes: ['/ai-credits'] },
    ],
  },
  settings: {
    key: 'settings',
    label: 'Settings',
    tabs: [
      { label: 'Staff', to: '/staff', matchPrefixes: ['/staff', '/operations/staff'] },
      { label: 'Email', to: '/email', matchPrefixes: ['/email', '/settings/email'] },
      { label: 'Integrations', to: '/integrations', matchPrefixes: ['/integrations', '/integrations-hub'] },
      { label: 'Billing', to: '/upgrade', matchPrefixes: ['/upgrade', '/refer-earn'] },
    ],
  },
  help: {
    key: 'help',
    label: 'Help & Community',
    tabs: [
      { label: 'Help', to: '/support', matchPrefixes: ['/support', '/survey-feedback'] },
      { label: 'Community', to: '/community', matchPrefixes: ['/community', '/help-and-community', '/merchant-community'] },
    ],
  },
};

const matchesPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export function resolveActiveSection(pathname: string): NavSectionKey {
  if (pathname === '/dashboard' || pathname === '/get-started') return 'home';
  if (matchesPrefix(pathname, '/orders')) return 'orders';
  if (matchesPrefix(pathname, '/customers')) return 'customers';

  // Nested gift-cards/transfers under /products/* route to their owning section
  if (matchesPrefix(pathname, '/products/gift-card')) return 'offers';
  if (matchesPrefix(pathname, '/products/transfers')) return 'products';

  for (const section of Object.values(NAV_SECTIONS)) {
    for (const tab of section.tabs) {
      if (tab.matchPrefixes.some((p) => matchesPrefix(pathname, p))) {
        return section.key;
      }
    }
  }
  return 'home';
}

export default function SectionTabs() {
  const { pathname } = useLocation();
  const activeKey = resolveActiveSection(pathname);

  // Orders, Home, and Customers have no inline section tabs (keeps /orders untouched)
  if (activeKey === 'home' || activeKey === 'orders' || activeKey === 'customers') {
    return null;
  }

  const section = NAV_SECTIONS[activeKey];
  const isSeoReport = matchesPrefix(pathname, '/marketing-and-seo') || matchesPrefix(pathname, '/marketing-seo');
  const isWebsiteSettings = matchesPrefix(pathname, '/website-settings') || matchesPrefix(pathname, '/website-builder/settings');

  return (
    <div className="shrink-0 border-b border-[#E5EAF2] bg-white px-4 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <nav
          role="tablist"
          aria-label={`${section.label} sections`}
          className="flex items-center gap-1 overflow-x-auto scrollbar-none min-w-0"
        >
          {section.tabs.map((tab) => {
            const isActive =
              tab.matchPrefixes.some((p) => matchesPrefix(pathname, p)) ||
              (activeKey === 'offers' && tab.to === '/gift-cards' && matchesPrefix(pathname, '/products/gift-card'));

            return (
              <Link
                key={tab.to}
                to={tab.to}
                role="tab"
                aria-selected={isActive}
                className={`relative flex min-h-[44px] items-center px-3 text-sm leading-5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#0052FF] text-[#0052FF] font-semibold'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A] font-medium'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>

        {/* Quiet right-side shortcuts for Online Store (no standalone Website Builder tab) */}
        {activeKey === 'online-store' && (
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            {isWebsiteSettings && (
              <Link
                to="/marketing-and-seo"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] whitespace-nowrap transition-colors"
              >
                <TrendingUp size={14} strokeWidth={1.75} />
                <span>SEO report</span>
              </Link>
            )}
            {isSeoReport && (
              <Link
                to="/website-settings"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] whitespace-nowrap transition-colors"
              >
                <Settings2 size={14} strokeWidth={1.75} />
                <span>Store settings</span>
              </Link>
            )}
            <Link
              to="/ferasetu-ai?canvas=1"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#0052FF] hover:bg-[#EFF6FF] whitespace-nowrap transition-colors"
            >
              <Sparkles size={14} strokeWidth={1.75} />
              <span>Edit with FeraSetu AI</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
