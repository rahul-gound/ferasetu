import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRightLeft,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  Gift,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  MessageSquareText,
  Package,
  Palette,
  Search,
  Server,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useRealtimeSync } from '../services/realtimeSync';
import { useAiAssistant } from '../contexts/AiAssistantContext';
import ContextualAiAssistantPanel from './ai/ContextualAiAssistantPanel';
import FeraSetuUpdatesCenter, { useFeraSetuUpdates } from './notifications/FeraSetuUpdatesCenter';
import { cleanUserSubtitle, resolveEffectiveProfilePicture } from '../utils/avatarUtils';
import { platformSitesApi } from '../services/platformSitesApi';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  accent?: 'orange' | 'blue';
}

interface NavGroup {
  title: string;
  items: NavItem[];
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

  const isWebsiteBuilder =
    (location.pathname === '/website-builder' ||
      location.pathname === '/pro-studio' ||
      location.pathname.startsWith('/pro-studio/') ||
      location.pathname === '/pro' ||
      location.pathname.startsWith('/pro/')) &&
    !location.pathname.includes('/settings');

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

  const pendingOrdersCount = useMemo(() => {
    const list: any[] = Array.isArray(ordersData)
      ? ordersData
      : Array.isArray(ordersData?.orders)
      ? ordersData.orders
      : [];
    return list.filter((o) => String(o?.status || '').toLowerCase() === 'pending').length;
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

  const primaryItems: NavItem[] = [
    { path: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} strokeWidth={1.75} /> },
    {
      path: '/orders',
      label: 'Orders',
      icon: <ShoppingCart size={18} strokeWidth={1.75} />,
      badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
      accent: 'orange',
    },
    { path: '/products', label: 'Products', icon: <Package size={18} strokeWidth={1.75} /> },
    { path: '/customers', label: 'Customers', icon: <Users size={18} strokeWidth={1.75} /> },
    { path: '/website-builder', label: 'Website Builder', icon: <Palette size={18} strokeWidth={1.75} /> },
  ];

  const groups: NavGroup[] = [
    {
      title: 'Storefront',
      items: [
        { path: '/website-design', label: 'Themes & Design', icon: <Sparkles size={18} strokeWidth={1.75} /> },
        { path: '/website-settings', label: 'SEO & Settings', icon: <Globe size={18} strokeWidth={1.75} /> },
        { path: '/domains', label: 'Domains', icon: <ShieldCheck size={18} strokeWidth={1.75} /> },
        { path: '/dashboard/discounts', label: 'Discounts', icon: <Tag size={18} strokeWidth={1.75} /> },
        { path: '/gift-cards', label: 'Gift Cards', icon: <Gift size={18} strokeWidth={1.75} /> },
        { path: '/transfers', label: 'Transfers', icon: <ArrowRightLeft size={18} strokeWidth={1.75} /> },
      ],
    },
    {
      title: 'Growth & AI',
      items: [
        { path: '/analytics', label: 'Analytics', icon: <BarChart3 size={18} strokeWidth={1.75} /> },
        { path: '/ferasetu-ai', label: 'FeraSetu AI', icon: <Sparkles size={18} strokeWidth={1.75} /> },
        { path: '/whatsapp-assistant', label: 'WhatsApp', icon: <MessageSquareText size={18} strokeWidth={1.75} /> },
        { path: '/marketing-and-seo', label: 'Marketing', icon: <TrendingUp size={18} strokeWidth={1.75} /> },
        { path: '/ai-credits', label: 'AI Credits', icon: <Coins size={18} strokeWidth={1.75} /> },
      ],
    },
    {
      title: 'Operations',
      items: [
        { path: '/payments', label: 'Payments', icon: <CreditCard size={18} strokeWidth={1.75} /> },
        { path: '/integrations', label: 'Integrations', icon: <Zap size={18} strokeWidth={1.75} /> },
        { path: '/staff', label: 'Staff', icon: <Users size={18} strokeWidth={1.75} /> },
        { path: '/settings/email', label: 'Email', icon: <Mail size={18} strokeWidth={1.75} /> },
        { path: '/community', label: 'Community', icon: <MessageSquare size={18} strokeWidth={1.75} /> },
        { path: '/support', label: 'Support', icon: <LifeBuoy size={18} strokeWidth={1.75} /> },
        ...(hasPlatformAccess
          ? [{ path: '/admin/platform-sites', label: 'Platform Sites', icon: <Server size={18} strokeWidth={1.75} /> }]
          : []),
      ],
    },
  ];

  const renderNavLink = (item: NavItem) => (
    <NavLink
      key={item.path}
      to={item.path}
      end={item.path === '/dashboard'}
      className={({ isActive }) =>
        `flex min-h-[40px] items-center justify-between gap-2.5 rounded-xl px-3 text-[13.5px] font-medium transition-colors ${
          isActive
            ? 'bg-[#EFF5FF] text-[#0052FF] font-semibold'
            : 'text-[#334155] hover:bg-[#F7F9FC] hover:text-[#091124]'
        }`
      }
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
    </NavLink>
  );

  const avatarUrl = resolveEffectiveProfilePicture(user?.profile_picture, user?.name || user?.business_name);
  const subtitle = cleanUserSubtitle(user?.email || user?.business_name || '');

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#F7F9FC] text-[#091124]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#091124]/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Spatial Sidebar — flat wayfinding per nav-rule.md */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#E5EAF2] bg-white transition-all duration-200 lg:static lg:z-auto ${
          sidebarOpen ? 'translate-x-0 w-[264px]' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-[72px]' : 'lg:w-[252px]'}`}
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
            className="hidden lg:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#526077] hover:bg-[#F7F9FC] hover:text-[#091124]"
          >
            {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg text-[#526077] hover:bg-[#F7F9FC]"
          >
            <X size={18} />
          </button>
        </div>

        {/* Nav Scroll Region */}
        <nav aria-label="Merchant workspace" className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-1">{primaryItems.map(renderNavLink)}</div>

          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              {!isCollapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                  {group.title}
                </p>
              )}
              {group.items.map(renderNavLink)}
            </div>
          ))}
        </nav>

        {/* Bottom Plan Link */}
        {!isCollapsed && (
          <div className="shrink-0 border-t border-[#E5EAF2] p-3">
            <Link
              to="/upgrade"
              className="flex items-center justify-between gap-2 rounded-xl bg-[#091124] px-3.5 py-2.5 text-white hover:bg-[#101C36] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate capitalize">{user?.plan || 'Free'} plan</p>
                <p className="text-[11px] text-[#CBD5E1] truncate">0% commission</p>
              </div>
              <span className="rounded-lg bg-[#EA580C] px-2 py-0.5 text-[11px] font-bold">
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
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl border border-[#E5EAF2] text-[#091124] hover:bg-[#F7F9FC]"
            >
              <Menu size={18} strokeWidth={1.75} />
            </button>

            <form onSubmit={handleSearchSubmit} className="hidden sm:flex items-center relative max-w-sm flex-1">
              <Search className="absolute left-3 h-4 w-4 text-[#64748B]" strokeWidth={1.75} />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search orders (Ctrl+K)"
                className="h-10 w-full rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] pl-9 pr-3 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {liveStoreUrl && (
              <div className="hidden md:flex items-center gap-1 rounded-xl border border-[#E5EAF2] bg-[#F7F9FC] px-2.5 h-10">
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
                  className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#526077] hover:bg-white hover:text-[#091124]"
                >
                  <Copy size={13} strokeWidth={1.75} />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={toggleAssistant}
              aria-label="Toggle FeraSetu AI assistant"
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                isAssistantOpen
                  ? 'border-[#0052FF] bg-[#0052FF] text-white'
                  : 'border-[#DBEAFE] bg-[#EFF5FF] text-[#0052FF] hover:bg-[#DBEAFE]/70'
              }`}
            >
              <Sparkles size={15} strokeWidth={2} />
              <span className="hidden sm:inline">Fera AI</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setUpdatesOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5EAF2] text-[#334155] hover:bg-[#F7F9FC]"
              >
                <Bell size={18} strokeWidth={1.75} />
                {unreadUpdatesCount > 0 && (
                  <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#EA580C] px-1 text-[10px] font-bold text-white tabular-nums">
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
                className="flex h-10 items-center gap-2 rounded-xl border border-[#E5EAF2] bg-white pl-1.5 pr-2.5 hover:bg-[#F7F9FC] transition-colors"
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
                <span className="hidden xl:inline max-w-[120px] truncate text-xs font-semibold text-[#091124]">
                  {user?.business_name || user?.name || 'Merchant'}
                </span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[#E5EAF2] bg-white p-2 shadow-ambient-lg z-50">
                  <div className="px-3 py-2 border-b border-[#E5EAF2] mb-1">
                    <p className="text-sm font-bold text-[#091124] truncate">{user?.business_name || user?.name}</p>
                    {subtitle && <p className="text-xs text-[#526077] truncate">{subtitle}</p>}
                  </div>
                  <Link
                    to="/website-settings"
                    onClick={() => setProfileOpen(false)}
                    className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 text-sm text-[#334155] hover:bg-[#F7F9FC] hover:text-[#091124]"
                  >
                    <Globe size={16} strokeWidth={1.75} />
                    <span>Store settings</span>
                  </Link>
                  <Link
                    to="/refer-earn"
                    onClick={() => setProfileOpen(false)}
                    className="flex min-h-[38px] items-center gap-2.5 rounded-xl px-3 text-sm text-[#334155] hover:bg-[#F7F9FC] hover:text-[#091124]"
                  >
                    <Gift size={16} strokeWidth={1.75} />
                    <span>Refer & earn</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="flex w-full min-h-[38px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-[#EA580C] hover:bg-[#FFF4ED]"
                  >
                    <LogOut size={16} strokeWidth={1.75} />
                    <span>Sign out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Region */}
        <main className={`flex-1 min-h-0 ${isWebsiteBuilder ? 'overflow-hidden' : 'overflow-y-auto p-4 sm:p-6 lg:p-8'}`}>
          {children || <Outlet />}
        </main>
      </div>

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
