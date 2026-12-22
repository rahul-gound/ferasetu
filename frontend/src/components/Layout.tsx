import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Gift,
  Globe,
  Home,
  LifeBuoy,
  LogOut,
  Menu,
  MoreHorizontal,
  Package,
  Search,
  Server,
  Settings,
  ShoppingCart,
  Sparkles,
  Tag,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useRealtimeSync } from '../services/realtimeSync';
import { useAiAssistant } from '../contexts/AiAssistantContext';
import ContextualAiAssistantPanel from './ai/ContextualAiAssistantPanel';
import FeraSetuUpdatesCenter, { useFeraSetuUpdates } from './notifications/FeraSetuUpdatesCenter';
import SectionTabs, { type NavSectionKey, resolveActiveSection } from './SectionTabs';
import { cleanUserSubtitle, resolveEffectiveProfilePicture } from '../utils/avatarUtils';
import { platformSitesApi } from '../services/platformSitesApi';

interface NavItem {
  key: NavSectionKey;
  path: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  accent?: 'orange' | 'blue';
}

export default function Layout({ children }: { children?: React.ReactNode }) {
  const { user, logout } = useAuth();
  useRealtimeSync({ channel: 'dashboard', enabled: Boolean(user) });

  const navigate = useNavigate();
  const location = useLocation();
  const { isOpen: isAssistantOpen, toggleAssistant } = useAiAssistant();
  const {
    announcements,
    unreadCount: unreadUpdatesCount,
    readIds,
    markAsRead,
    markAllAsRead,
  } = useFeraSetuUpdates();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [updatesOpen, setUpdatesOpen] = useState(false);
  const [hasPlatformAccess, setHasPlatformAccess] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const activeSection = useMemo(() => resolveActiveSection(location.pathname), [location.pathname]);

  const isOnAiStudio =
    location.pathname === '/ferasetu-ai' ||
    location.pathname === '/fera-ai' ||
    location.pathname === '/ai-assistant';

  useEffect(() => {
    let active = true;
    platformSitesApi
      .getEntitlement()
      .then((res) => {
        if (active && res.status === 'authorized') setHasPlatformAccess(true);
      })
      .catch(() => {
        if (active) setHasPlatformAccess(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setProfileOpen(false);
        setUpdatesOpen(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const { data: ordersData } = useQuery<any>({
    queryKey: ['orders'],
    queryFn: async () => {
      try {
        const res = await api.get('/orders');
        return res.data.orders || res.data || [];
      } catch {
        return [];
      }
    },
    staleTime: 30000,
  });

  // Badge ONLY for actionable orders (pending or unpaid, excluding cancelled/refunded)
  const actionableOrdersCount = useMemo(() => {
    const list: any[] = Array.isArray(ordersData)
      ? ordersData
      : Array.isArray(ordersData?.orders)
      ? ordersData.orders
      : [];
    return list.filter((o) => {
      const s = String(o?.status || '').toLowerCase();
      if (s === 'cancelled' || s === 'refunded') return false;
      const ps = String(o?.payment_status || '').toLowerCase();
      return s === 'pending' || (ps !== 'paid' && ps !== 'captured');
    }).length;
  }, [ordersData]);

  const storeSlug = user?.subdomain || user?.organization?.store_slug || '';
  const liveStoreUrl = user?.custom_domain
    ? `https://${user.custom_domain}`
    : storeSlug
    ? `https://${storeSlug}.ferasetu.store`
    : '';

  const copyStoreUrl = async () => {
    if (!liveStoreUrl) return;
    try {
      await navigator.clipboard.writeText(liveStoreUrl);
      toast.success('Store link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/orders?search=${encodeURIComponent(q)}`);
  };

  // 8 daily-habit top-level items (zero scrolling on desktop, zero compound labels, zero BETA/static badges)
  const mainItems: NavItem[] = [
    { key: 'home', path: '/dashboard', label: 'Home', icon: <Home size={18} strokeWidth={1.75} /> },
    {
      key: 'orders',
      path: '/orders',
      label: 'Orders',
      icon: <ShoppingCart size={18} strokeWidth={1.75} />,
      badge: actionableOrdersCount > 0 ? actionableOrdersCount : undefined,
      accent: 'orange',
    },
    { key: 'products', path: '/products', label: 'Products', icon: <Package size={18} strokeWidth={1.75} /> },
    { key: 'customers', path: '/customers', label: 'Customers', icon: <Users size={18} strokeWidth={1.75} /> },
    { key: 'online-store', path: '/website-settings', label: 'Online Store', icon: <Globe size={18} strokeWidth={1.75} /> },
    { key: 'offers', path: '/discounts', label: 'Offers', icon: <Tag size={18} strokeWidth={1.75} /> },
    { key: 'money', path: '/payments', label: 'Money', icon: <Wallet size={18} strokeWidth={1.75} /> },
    { key: 'ai', path: '/ferasetu-ai', label: 'FeraSetu AI', icon: <Sparkles size={18} strokeWidth={1.75} /> },
  ];

  // Bottom-pinned cluster: Settings (9th top-level item) + Help & Community footer link
  const bottomItems: NavItem[] = [
    { key: 'settings', path: '/staff', label: 'Settings', icon: <Settings size={18} strokeWidth={1.75} /> },
    { key: 'help', path: '/support', label: 'Help & Community', icon: <LifeBuoy size={18} strokeWidth={1.75} /> },
  ];

  // Flat spatial wayfinding link per nav-rule.md (blue = utility/navigation, orange = money/actionable badge)
  const renderNavLink = (item: NavItem) => {
    const isActive = activeSection === item.key;
    return (
      <Link
        key={item.key}
        to={item.path}
        aria-current={isActive ? 'page' : undefined}
        className={`flex min-h-[38px] items-center justify-between gap-2.5 rounded-xl px-3 text-[13.5px] transition-colors ${
          isActive
            ? 'bg-[#EFF6FF] text-[#0052FF] font-semibold'
            : 'text-[#334155] font-medium hover:bg-[#F8FAFC] hover:text-[#0F172A]'
        }`}
        title={isCollapsed ? item.label : undefined}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="shrink-0">{item.icon}</span>
          {!isCollapsed && <span className="truncate">{item.label}</span>}
        </span>
        {!isCollapsed && item.badge !== undefined && (
          <span
            className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
              item.accent === 'orange'
                ? 'bg-[#EA580C] text-white'
                : 'bg-[#0052FF] text-white'
            }`}
          >
            {item.badge}
          </span>
        )}
      </Link>
    );
  };

  // Mobile 4+1 bottom nav items
  const mobileBottomItems: { key: NavSectionKey; path: string; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'home', path: '/dashboard', label: 'Home', icon: <Home size={19} strokeWidth={1.75} /> },
    {
      key: 'orders',
      path: '/orders',
      label: 'Orders',
      icon: <ShoppingCart size={19} strokeWidth={1.75} />,
      badge: actionableOrdersCount > 0 ? actionableOrdersCount : undefined,
    },
    { key: 'products', path: '/products', label: 'Products', icon: <Package size={19} strokeWidth={1.75} /> },
    { key: 'money', path: '/payments', label: 'Money', icon: <Wallet size={19} strokeWidth={1.75} /> },
  ];

  const isMoreActive = ['customers', 'online-store', 'offers', 'ai', 'settings', 'help'].includes(activeSection);

  const avatarUrl = resolveEffectiveProfilePicture({
    customPicture: user?.profile_picture,
    seedName: user?.name || user?.business_name,
  });
  const subtitle = cleanUserSubtitle(user?.email || user?.business_name || '');

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F7F8FA] text-[#0F172A]">
      {/* Mobile / Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F172A]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Spatial Sidebar — 9 items, zero scroll on desktop, flat wayfinding per nav-rule.md */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#E5EAF2] bg-white transition-all duration-200 lg:static lg:z-auto ${
          sidebarOpen ? 'translate-x-0 w-[264px]' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-[72px]' : 'lg:w-[244px]'}`}
      >
        {/* Brand Row */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[#E5EAF2] px-4">
          <Link to="/dashboard" className="flex items-center gap-2 min-w-0">
            <img
              src={isCollapsed ? '/favicon-32x32.png' : '/logo-official.png'}
              alt="FeraSetu"
              className={isCollapsed ? 'h-8 w-8 rounded-lg object-contain' : 'h-8 w-auto object-contain'}
            />
          </Link>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F8FAFC]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Stack — fits cleanly with zero scrolling on 720px+ screens */}
        <nav aria-label="Main navigation" className="flex flex-1 min-h-0 flex-col overflow-y-auto px-3 py-3">
          <div className="space-y-1">{mainItems.map(renderNavLink)}</div>

          <div className="mt-auto pt-4 space-y-1 border-t border-[#E5EAF2]">
            {bottomItems.map(renderNavLink)}
            {hasPlatformAccess && (
              <Link
                to="/admin/platform-sites"
                className="flex min-h-[38px] items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors"
                title={isCollapsed ? 'Platform Sites' : undefined}
              >
                <Server size={18} strokeWidth={1.75} className="shrink-0" />
                {!isCollapsed && <span className="truncate">Platform Sites</span>}
              </Link>
            )}
          </div>
        </nav>

        {/* Bottom Store Plan Card (calm light surface + orange growth pill) */}
        {!isCollapsed && (
          <div className="shrink-0 border-t border-[#E5EAF2] p-3">
            <Link
              to="/upgrade"
              className="flex items-center justify-between gap-2 rounded-xl border border-[#E5EAF2] bg-[#F8FAFC] px-3 py-2.5 hover:bg-[#F1F5F9] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0F172A] truncate capitalize">{user?.plan || 'Free'} plan</p>
                <p className="text-xs text-[#475569] truncate">0% commission</p>
              </div>
              <span className="rounded-lg bg-[#EA580C] px-2.5 py-1 text-xs font-semibold text-white shrink-0">
                Plan
              </span>
            </Link>
          </div>
        )}
      </aside>

      {/* Right Workspace Column — Flexbox scroll invariant: h-full min-h-0 */}
      <div className="flex flex-1 flex-col min-w-0 h-full min-h-0">
        {/* Top Utility Bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E5EAF2] bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Tablet menu button (phones < md use the bottom 4+1 "More" button) */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="hidden md:inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-[#E5EAF2] text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>

            {/* Mobile brand mark when sidebar is tucked behind More drawer */}
            <Link to="/dashboard" className="inline-flex md:hidden items-center shrink-0">
              <img src="/logo-official.png" alt="FeraSetu" className="h-7 w-auto object-contain" />
            </Link>

            <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center relative max-w-sm flex-1">
              <Search className="absolute left-3 h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders (Ctrl+K)"
                className="h-10 w-full rounded-xl border border-[#E5EAF2] bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0052FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {liveStoreUrl && (
              <div className="hidden md:flex items-center gap-1 rounded-xl border border-[#E5EAF2] bg-[#F8FAFC] px-2.5 h-10">
                <a
                  href={liveStoreUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052FF] hover:underline max-w-[180px] truncate"
                >
                  <span className="h-2 w-2 rounded-full bg-[#EA580C] shrink-0" />
                  <span className="truncate font-mono">{user?.custom_domain || `${storeSlug}.ferasetu.store`}</span>
                  <ExternalLink size={12} strokeWidth={2} className="shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={copyStoreUrl}
                  aria-label="Copy store link"
                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] hover:bg-white hover:text-[#0F172A]"
                >
                  <Copy size={13} strokeWidth={1.75} />
                </button>
              </div>
            )}

            {!isOnAiStudio && (
              <button
                type="button"
                onClick={toggleAssistant}
                aria-label="Toggle FeraSetu AI assistant"
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                  isAssistantOpen
                    ? 'border-[#0052FF] bg-[#0052FF] text-white'
                    : 'border-[#DBEAFE] bg-[#EFF6FF] text-[#0052FF] hover:bg-[#DBEAFE]/70'
                }`}
              >
                <Sparkles size={15} strokeWidth={2} />
                <span className="hidden sm:inline">FeraSetu AI</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setUpdatesOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5EAF2] text-[#334155] hover:bg-[#F8FAFC]"
              >
                <Bell size={18} strokeWidth={1.75} />
                {unreadUpdatesCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#EA580C] px-1 text-[11px] font-bold text-white tabular-nums">
                    {unreadUpdatesCount > 9 ? '9+' : unreadUpdatesCount}
                  </span>
                )}
              </button>
            </div>

            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-label="Account menu"
                className="flex h-10 items-center gap-2 rounded-xl border border-[#E5EAF2] bg-white pl-1.5 pr-2.5 hover:bg-[#F8FAFC] transition-colors"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={user?.name || 'Merchant'}
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0052FF] text-xs font-bold text-white">
                    {(user?.business_name || user?.name || 'F').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="hidden xl:inline max-w-[120px] truncate text-xs font-semibold text-[#0F172A]">
                  {user?.business_name || user?.name || 'Merchant'}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E5EAF2] bg-white p-2 shadow-ambient-lg z-50">
                  <div className="px-3 py-2 border-b border-[#E5EAF2] mb-1">
                    <p className="text-sm font-bold text-[#0F172A] truncate">{user?.business_name || user?.name}</p>
                    {subtitle && <p className="text-xs text-[#475569] truncate">{subtitle}</p>}
                  </div>
                  <Link
                    to="/website-settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 text-sm text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  >
                    <Globe size={16} strokeWidth={1.75} />
                    <span>Store settings</span>
                  </Link>
                  <Link
                    to="/refer-earn"
                    onClick={() => setProfileOpen(false)}
                    className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 text-sm text-[#334155] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                  >
                    <Gift size={16} strokeWidth={1.75} />
                    <span>Refer a shop</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#EA580C] hover:bg-[#FFF7ED]"
                  >
                    <LogOut size={16} strokeWidth={1.75} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Inline Section Tabs (flat wayfinding; omitted on /dashboard, /orders, /customers) */}
        <SectionTabs />

        {/* Scrollable Content Region */}
        <main
          className={`flex-1 min-h-0 ${
            isOnAiStudio
              ? 'overflow-hidden pb-[60px] md:pb-0'
              : 'overflow-y-auto px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 md:pb-8'
          }`}
        >
          {isOnAiStudio || activeSection === 'orders' ? (
            children || <Outlet />
          ) : (
            <div className="mx-auto w-full max-w-[1200px]">
              {children || <Outlet />}
            </div>
          )}
        </main>
      </div>

      {/* Mobile 4+1 Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex md:hidden items-stretch justify-around border-t border-[#E5EAF2] bg-white pb-[env(safe-area-inset-bottom)]"
      >
        {mobileBottomItems.map((item) => {
          const isActive = activeSection === item.key;
          return (
            <Link
              key={item.key}
              to={item.path}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-1 min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-xs transition-colors ${
                isActive ? 'text-[#0052FF] font-semibold' : 'text-[#475569] font-medium'
              }`}
            >
              <span className="relative">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -right-2.5 -top-1.5 inline-flex min-w-[17px] items-center justify-center rounded-full bg-[#EA580C] px-1 text-[11px] font-bold leading-[15px] text-white tabular-nums">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          aria-expanded={sidebarOpen}
          className={`flex flex-1 min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-xs transition-colors ${
            isMoreActive || sidebarOpen ? 'text-[#0052FF] font-semibold' : 'text-[#475569] font-medium'
          }`}
        >
          <MoreHorizontal size={19} strokeWidth={1.75} />
          <span>More</span>
        </button>
      </nav>

      {/* Updates Center Popover */}
      <FeraSetuUpdatesCenter
        isOpen={updatesOpen}
        unreadCount={unreadUpdatesCount}
        announcements={announcements}
        readIds={readIds}
        onMarkAsRead={markAsRead}
        onMarkAllAsRead={markAllAsRead}
        onClose={() => setUpdatesOpen(false)}
      />

      {/* Contextual AI Assistant Side Drawer */}
      <ContextualAiAssistantPanel />
    </div>
  );
}
