import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Package,
  Plus,
  Printer,
  QrCode,
  ShoppingCart,
  Store,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { StatCard } from '../ui/stat-card';
import SettlementModal from './SettlementModal';
import PrinterStatusModal from './PrinterStatusModal';
import QuickStockModal from './QuickStockModal';
import { resolveMediaUrl } from '../../utils/media';

export interface RealOrderItem {
  product_id?: string;
  productId?: string;
  product_name?: string;
  name?: string;
  quantity: number;
  price: number;
  image?: string;
  image_url?: string;
  media_key?: string;
}

export interface RealOrder {
  id: string;
  customer_name?: string;
  customer_phone?: string;
  customer_address?: string;
  items?: RealOrderItem[];
  items_count?: number;
  total?: number;
  status: string;
  payment_status?: string;
  payment_method?: string;
  delivery_type?: 'delivery' | 'pickup';
  invoice_number?: string;
  created_at: string;
  updated_at?: string;
}

export interface RealProduct {
  id: string;
  name: string;
  price: number;
  stock_quantity: number;
  category?: string;
  is_active?: boolean | number;
  image_url?: string;
  media_key?: string;
  image?: string;
}

export interface OperationsDashboardProps {
  orders: RealOrder[];
  products: RealProduct[];
  dashboardData?: any;
  user?: any;
  storeUrl?: string;
  merchantName?: string;
  storeName?: string;
  isLoading?: boolean;
  onOpenNewOrderModal?: () => void;
  onOpenInvoiceModal?: (order?: RealOrder) => void;
  onOpenQrModal?: () => void;
  onUpdateOrderStatus?: (orderId: string, newStatus: string) => Promise<void> | void;
  onUpdatePaymentStatus?: (orderId: string, newPaymentStatus: string) => Promise<void> | void;
  onUpdateStock?: (productId: string, newStock: number) => Promise<void> | void;
}

type PeriodKey = 'today' | '7d' | '30d';

const parseOrderDate = (raw: any): Date | null => {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const s = String(raw).trim();
  if (!s) return null;
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? `${s.replace(' ', 'T')}Z` : s;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? null : d;
};

const toLocalDateKey = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getOrderTotal = (o: any): number => {
  const raw =
    o?.total ??
    o?.total_amount ??
    (o?.total_amount_minor != null ? o.total_amount_minor / 100 : undefined) ??
    (o?.total_minor != null ? o.total_minor / 100 : 0);
  const num = Number(raw);
  return Number.isFinite(num) ? num : 0;
};

const currencyFmt = (val: number, symbol = '₹') => {
  const num = Number.isFinite(val) ? val : 0;
  return `${symbol}${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
};

const statusBadgeVariant = (status: string): 'blue' | 'brand' | 'success' | 'destructive' | 'secondary' => {
  const s = (status || '').toLowerCase();
  if (s === 'delivered' || s === 'completed') return 'success';
  if (s === 'pending') return 'brand';
  if (s === 'cancelled' || s === 'refunded') return 'destructive';
  if (s === 'confirmed' || s === 'processing' || s === 'shipped') return 'blue';
  return 'secondary';
};

export default function OperationsDashboard({
  orders = [],
  products = [],
  user,
  storeUrl,
  merchantName,
  storeName,
  isLoading = false,
  onOpenNewOrderModal,
  onOpenInvoiceModal,
  onOpenQrModal,
  onUpdateOrderStatus,
  onUpdateStock,
}: OperationsDashboardProps) {
  const [period, setPeriod] = useState<PeriodKey>('7d');
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [printerOpen, setPrinterOpen] = useState(false);
  const [stockProduct, setStockProduct] = useState<RealProduct | null>(null);
  const [siteNoticeDismissed, setSiteNoticeDismissed] = useState(false);

  const symbol = user?.market === 'US' ? '$' : user?.market === 'EU' ? '€' : '₹';

  const periodDays = period === 'today' ? 1 : period === '7d' ? 7 : 30;
  const periodLabel = period === 'today' ? 'Today' : period === '7d' ? 'Last 7 days' : 'Last 30 days';

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    const cutoff = period === 'today'
      ? new Date().setHours(0, 0, 0, 0)
      : now - periodDays * 24 * 60 * 60 * 1000;
    return orders.filter((o) => {
      const d = parseOrderDate(o.created_at);
      return d !== null && d.getTime() >= cutoff;
    });
  }, [orders, period, periodDays]);

  const metrics = useMemo(() => {
    const valid = filteredOrders.filter((o) => String(o.status || '').toLowerCase() !== 'cancelled');
    const grossSales = valid.reduce((sum, o) => sum + getOrderTotal(o), 0);
    const pendingOrders = orders.filter((o) => {
      const s = String(o.status || '').toLowerCase();
      if (s === 'cancelled' || s === 'refunded') return false;
      const ps = String(o.payment_status || '').toLowerCase();
      return s === 'pending' || (ps !== 'paid' && ps !== 'captured');
    });
    const lowStockProducts = products.filter((p) => Number(p.stock_quantity || 0) <= 5);
    const paidTotal = valid
      .filter((o) => {
        const ps = String(o.payment_status || '').toLowerCase();
        return ps === 'paid' || ps === 'captured';
      })
      .reduce((sum, o) => sum + getOrderTotal(o), 0);
    const unpaidCount = valid.filter((o) => {
      const ps = String(o.payment_status || '').toLowerCase();
      return ps !== 'paid' && ps !== 'captured';
    }).length;
    const uniqueCustomers = new Set(
      valid.map((o) => (o.customer_phone || o.customer_name || '').trim().toLowerCase()).filter(Boolean)
    ).size;
    const avgOrderValue = valid.length > 0 ? grossSales / valid.length : 0;

    return {
      grossSales,
      orderCount: valid.length,
      pendingCount: pendingOrders.length,
      pendingOrders,
      lowStockProducts,
      paidTotal,
      unpaidCount,
      uniqueCustomers,
      avgOrderValue,
    };
  }, [filteredOrders, orders, products]);

  // Real time-series revenue data strictly derived from actual orders
  const chartData = useMemo(() => {
    const buckets: { label: string; key: string; sales: number; orders: number }[] = [];
    const now = new Date();

    if (period === 'today') {
      for (let h = 0; h <= now.getHours(); h += 3) {
        const label = `${h.toString().padStart(2, '0')}:00`;
        buckets.push({ label, key: String(h), sales: 0, orders: 0 });
      }
      filteredOrders.forEach((o) => {
        if (String(o.status).toLowerCase() === 'cancelled') return;
        const d = parseOrderDate(o.created_at);
        if (!d) return;
        const hr = d.getHours();
        const bucketIdx = Math.min(buckets.length - 1, Math.floor(hr / 3));
        if (buckets[bucketIdx]) {
          buckets[bucketIdx].sales += getOrderTotal(o);
          buckets[bucketIdx].orders += 1;
        }
      });
      return buckets;
    }

    for (let i = periodDays - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalDateKey(d);
      const label = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      buckets.push({ label, key, sales: 0, orders: 0 });
    }

    const indexMap = new Map(buckets.map((b, i) => [b.key, i]));
    filteredOrders.forEach((o) => {
      if (String(o.status).toLowerCase() === 'cancelled') return;
      const d = parseOrderDate(o.created_at);
      if (!d) return;
      const idx = indexMap.get(toLocalDateKey(d));
      if (idx !== undefined) {
        buckets[idx].sales += getOrderTotal(o);
        buckets[idx].orders += 1;
      }
    });
    return buckets;
  }, [filteredOrders, period, periodDays]);

  const chartMaxY = useMemo(() => {
    const peak = Math.max(...chartData.map((d) => d.sales), 0);
    if (peak <= 0) return 100;
    return Math.ceil((peak * 1.2) / 50) * 50;
  }, [chartData]);

  const recentOrders = useMemo(
    () =>
      [...orders]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 6),
    [orders]
  );

  const handleCopyStoreUrl = async () => {
    if (!storeUrl) return;
    try {
      await navigator.clipboard.writeText(storeUrl);
      toast.success('Store link copied');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const greeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const displayName = merchantName || storeName || user?.business_name || user?.name || 'Merchant';

  return (
    <div className="mx-auto max-w-[1360px] space-y-6 pb-10">
      {/* Admin site URL notice if present */}
      {user?.site_changed_notice && !siteNoticeDismissed && (
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#BFDBFE] bg-[#EFF5FF] p-4 text-sm text-[#0B2A6F]">
          <div>
            <p className="font-semibold">Your store URL was updated</p>
            <p className="text-[#334155] mt-0.5">{String(user.site_changed_notice)}</p>
          </div>
          <button
            type="button"
            onClick={() => setSiteNoticeDismissed(true)}
            aria-label="Dismiss notice"
            className="rounded-lg p-1 text-[#0052FF] hover:bg-white/70"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Header & Single Primary Action (store URL copy lives in global top bar) */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-xl leading-7 sm:text-2xl sm:leading-8 font-bold tracking-tight text-[#091124]">
            {greeting()}, {displayName}
          </h1>
          <p className="text-sm text-[#526077]">
            {storeName ? `${storeName} · ` : ''}Live overview for {periodLabel.toLowerCase()} · 0% platform commission
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button type="button" variant="brand" size="default" onClick={onOpenNewOrderModal}>
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span>New order</span>
          </Button>
        </div>
      </div>

      {/* Period Selector Tabs (flat spatial wayfinding) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-3">
        <div role="tablist" aria-label="Reporting period" className="inline-flex items-center gap-1 rounded-xl bg-[#EFF3F8] p-1">
          {([
            { id: 'today', label: 'Today' },
            { id: '7d', label: '7 days' },
            { id: '30d', label: '30 days' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={period === tab.id}
              onClick={() => setPeriod(tab.id)}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                period === tab.id
                  ? 'bg-white text-[#091124]'
                  : 'text-[#526077] hover:text-[#091124]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenQrModal && (
            <button
              type="button"
              onClick={onOpenQrModal}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 text-xs font-medium text-[#334155] hover:border-[#0052FF]/40 hover:text-[#0052FF] transition-colors"
            >
              <QrCode size={14} strokeWidth={1.75} />
              <span>Counter QR</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPrinterOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 text-xs font-medium text-[#334155] hover:border-[#0052FF]/40 hover:text-[#0052FF] transition-colors"
          >
            <Printer size={14} strokeWidth={1.75} />
            <span>Printer</span>
          </button>
          <button
            type="button"
            onClick={() => setSettlementOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#E5EAF2] bg-white px-3 text-xs font-medium text-[#334155] hover:border-[#EA580C]/40 hover:text-[#EA580C] transition-colors"
          >
            <Wallet size={14} strokeWidth={1.75} />
            <span>Settlements</span>
          </button>
        </div>
      </div>

      {/* 4 Live KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title={`Sales (${periodLabel})`}
          value={isLoading ? '...' : currencyFmt(metrics.grossSales, symbol)}
          subtitle={
            isLoading
              ? 'Loading sales'
              : metrics.orderCount === 0
              ? orders.length > 0
                ? `No orders in ${periodLabel.toLowerCase()}`
                : 'No orders yet'
              : `${metrics.orderCount} ${metrics.orderCount === 1 ? 'active order' : 'active orders'}`
          }
          icon={<TrendingUp className="h-4 w-4" strokeWidth={2} />}
          accent="blue"
        />
        <StatCard
          title="Pending orders"
          value={isLoading ? '...' : metrics.pendingCount}
          subtitle={
            isLoading
              ? 'Checking queue'
              : metrics.pendingCount > 0
              ? metrics.unpaidCount > 0
                ? `${metrics.unpaidCount} awaiting payment`
                : 'Needs confirmation'
              : 'All caught up'
          }
          icon={<ShoppingCart className="h-4 w-4" strokeWidth={2} />}
          accent="orange"
        />
        <StatCard
          title="Average order value"
          value={isLoading ? '...' : currencyFmt(metrics.avgOrderValue, symbol)}
          subtitle={
            isLoading
              ? 'Calculating'
              : metrics.unpaidCount > 0
              ? `${currencyFmt(metrics.paidTotal, symbol)} paid · ${metrics.unpaidCount} unpaid`
              : `${currencyFmt(metrics.paidTotal, symbol)} paid`
          }
          icon={<Wallet className="h-4 w-4" strokeWidth={2} />}
          accent="navy"
        />
        <StatCard
          title="Buyers in period"
          value={isLoading ? '...' : metrics.uniqueCustomers}
          subtitle={
            isLoading
              ? 'Counting buyers'
              : metrics.uniqueCustomers === 0
              ? 'From active orders'
              : `${metrics.uniqueCustomers} unique ${metrics.uniqueCustomers === 1 ? 'customer' : 'customers'}`
          }
          icon={<Users className="h-4 w-4" strokeWidth={2} />}
          accent="blue"
        />
      </div>

      {/* Main Split: Revenue Chart + Low Stock Alert Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-8 rounded-2xl border border-[#E5EAF2] bg-white p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-lg font-bold text-[#091124]">Sales activity</h2>
              <p className="text-xs text-[#526077] mt-0.5">Live totals from placed orders ({periodLabel})</p>
            </div>
            <Link to="/analytics" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052FF] hover:underline">
              <span>Full analytics</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {isLoading ? (
            <div className="h-[240px] rounded-xl bg-[#F7F9FC] flex items-center justify-center text-sm text-[#526077]">
              Loading sales activity...
            </div>
          ) : metrics.orderCount === 0 ? (
            <div className="flex flex-col items-center justify-center h-[240px] rounded-xl bg-[#F7F9FC] text-center px-6">
              <p className="font-display text-base font-bold text-[#091124]">
                {orders.length > 0 ? `No orders in ${periodLabel.toLowerCase()}` : 'No orders yet'}
              </p>
              <p className="text-sm text-[#526077] mt-1 max-w-sm">
                {orders.length > 0
                  ? `You have ${orders.length} total orders. Switch to 30 days to view recent sales activity.`
                  : 'Create a counter order using New order above or share your store link to start tracking sales.'}
              </p>
              {orders.length > 0 && period !== '30d' && (
                <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => setPeriod('30d')}>
                  View last 30 days
                </Button>
              )}
            </div>
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="feraSalesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0052FF" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0052FF" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#526077', fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis domain={[0, chartMaxY]} tickFormatter={(v) => `${symbol}${v}`} tick={{ fill: '#526077', fontSize: 12 }} axisLine={false} tickLine={false} width={54} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#091124',
                      border: 'none',
                      borderRadius: 12,
                      color: '#FFFFFF',
                      fontSize: 12,
                    }}
                    formatter={(value: any) => [currencyFmt(Number(value), symbol), 'Sales']}
                  />
                  <Area
                    type="linear"
                    dataKey="sales"
                    stroke="#0052FF"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, fill: '#0052FF' }}
                    fillOpacity={1}
                    fill="url(#feraSalesFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Low Stock / Catalog Action Panel */}
        <section className="xl:col-span-4 rounded-2xl border border-[#E5EAF2] bg-white p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-lg font-bold text-[#091124]">Inventory alerts</h2>
            <Badge variant={metrics.lowStockProducts.length > 0 ? 'brand' : 'secondary'}>
              {metrics.lowStockProducts.length} low
            </Badge>
          </div>

          {isLoading ? (
            <div className="flex-1 flex items-center justify-center rounded-xl bg-[#F7F9FC] p-6 text-sm text-[#526077]">
              Checking catalog...
            </div>
          ) : metrics.lowStockProducts.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl bg-[#F7F9FC] p-6 text-center">
              <Package className="h-7 w-7 text-[#0052FF] mb-2" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-[#091124]">
                {products.length === 0 ? 'No products added yet' : 'Stock levels look healthy'}
              </p>
              <p className="text-xs text-[#526077] mt-1">
                {products.length === 0
                  ? 'Add products to start accepting online orders.'
                  : 'All items have more than 5 units remaining.'}
              </p>
              <Button asChild size="sm" variant="outline" className="mt-4">
                <Link to="/products">{products.length === 0 ? 'Add products' : 'View catalog'}</Link>
              </Button>
            </div>
          ) : (
            <div className="flex-1 divide-y divide-[#E5EAF2] -mx-2 px-2 overflow-y-auto max-h-[260px]">
              {metrics.lowStockProducts.slice(0, 6).map((prod) => (
                <div key={prod.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] overflow-hidden shrink-0 flex items-center justify-center">
                      {prod.image_url || prod.media_key || prod.image ? (
                        <img
                          src={resolveMediaUrl(prod.image_url || prod.media_key || prod.image)}
                          alt={prod.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-[#EA580C]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#091124] truncate">{prod.name}</p>
                      <p className="text-xs font-medium text-[#EA580C] tabular-nums">
                        {prod.stock_quantity} left
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setStockProduct(prod)}
                  >
                    Restock
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Orders Queue */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-4 p-6 border-b border-[#E5EAF2]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#091124]">Recent orders</h2>
            <p className="text-xs text-[#526077] mt-0.5">Confirm incoming orders or generate GST receipts</p>
          </div>
          <Link to="/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052FF] hover:underline">
            <span>View all orders</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingCart className="h-8 w-8 text-[#94A3B8] mx-auto mb-2" strokeWidth={1.75} />
            <p className="font-display text-base font-bold text-[#091124]">No orders yet</p>
            <p className="text-sm text-[#526077] mt-1">
              Once customers place orders on your store or you log counter bills, they will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F9FC] text-xs font-semibold text-[#526077] border-b border-[#E5EAF2]">
                <tr>
                  <th className="px-6 py-3">Order</th>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {recentOrders.map((order) => {
                  const firstImg = order.items?.[0]?.image_url || order.items?.[0]?.image || order.items?.[0]?.media_key;
                  const isPending = String(order.status || '').toLowerCase() === 'pending';
                  return (
                    <tr key={order.id} className="hover:bg-[#F7F9FC]/70 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg bg-[#EFF5FF] text-[#0052FF] overflow-hidden shrink-0 flex items-center justify-center">
                            {firstImg ? (
                              <img src={resolveMediaUrl(firstImg)} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <ShoppingCart size={15} />
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#0F172A] tabular-nums">
                              #{String(order.id).slice(-6).toUpperCase()}
                            </p>
                            <p className="text-xs text-[#526077] tabular-nums">
                              {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-[#091124]">{order.customer_name || 'Walk-in customer'}</p>
                        {order.customer_phone && (
                          <p className="text-xs text-[#475569] tabular-nums">{order.customer_phone}</p>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={statusBadgeVariant(order.status)} className="capitalize">
                          {order.status || 'pending'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right font-display font-bold text-[#091124] tabular-nums">
                        {currencyFmt(Number(order.total || 0), symbol)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {isPending && onUpdateOrderStatus && (
                            <Button
                              type="button"
                              size="sm"
                              variant="default"
                              onClick={() => onUpdateOrderStatus(order.id, 'confirmed')}
                            >
                              <Check size={13} />
                              <span>Confirm</span>
                            </Button>
                          )}
                          {onOpenInvoiceModal && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => onOpenInvoiceModal(order)}
                              aria-label="Open invoice"
                            >
                              <FileText size={13} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modals */}
      <SettlementModal
        isOpen={settlementOpen}
        onClose={() => setSettlementOpen(false)}
        settlementAmount={metrics.paidTotal}
        upiId={user?.upi_id}
        mode="review"
      />
      <PrinterStatusModal
        isOpen={printerOpen}
        onClose={() => setPrinterOpen(false)}
        storeName={storeName || user?.business_name || 'My Store'}
      />
      <QuickStockModal
        isOpen={Boolean(stockProduct)}
        onClose={() => setStockProduct(null)}
        product={stockProduct}
        onUpdateStock={async (productId, newStock) => {
          if (onUpdateStock) await onUpdateStock(productId, newStock);
          setStockProduct(null);
        }}
      />
    </div>
  );
}
