import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowRight,
  Download,
  Package,
  Sparkles,
  TrendingUp,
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
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { PageHeader } from '../components/ui/page-header';

const getOrderTotal = (o: any): number =>
  Number(
    o?.total ??
      o?.total_amount ??
      (o?.total_amount_minor != null ? o.total_amount_minor / 100 : undefined) ??
      (o?.total_minor != null ? o.total_minor / 100 : 0)
  );

const fmtInr = (val: number) => `₹${Math.round(Number.isFinite(val) ? val : 0).toLocaleString('en-IN')}`;
const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

function resolveStoreLocation(user: any): string {
  const explicitCity = String(user?.city || user?.organization?.city || '').trim();
  const explicitState = String(user?.state || user?.organization?.state || '').trim();
  if (explicitCity && explicitState) {
    // Fix Vasai/Thane mis-tagged as Uttar Pradesh from legacy slug parsing
    const fixedState =
      /vasai|thane|mumbai|pune|nagpur|nashik/i.test(explicitCity) && /uttar pradesh|^up$/i.test(explicitState)
        ? 'Maharashtra'
        : explicitState;
    return `${explicitCity}, ${fixedState}`;
  }
  const slug = String(user?.subdomain || user?.organization?.store_slug || '').toLowerCase();
  if (slug.includes('vasai') || slug.includes('thane') || slug.includes('mumbai')) {
    return 'Vasai, Maharashtra';
  }
  return explicitCity || explicitState || '';
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d');
  const [copilotQuery, setCopilotQuery] = useState('');
  const [copilotResponse, setCopilotResponse] = useState<string | null>(null);
  const [copilotLoading, setCopilotLoading] = useState(false);

  const storeLocation = useMemo(() => resolveStoreLocation(user), [user]);
  const periodDays = period === '7d' ? 7 : period === '30d' ? 30 : 90;

  const { data: analyticsData } = useQuery({
    queryKey: ['analytics', period],
    queryFn: async () => {
      const [dashRes, salesRes] = await Promise.all([
        api.get('/analytics/dashboard').catch(() => ({ data: {} })),
        api.get(`/analytics/sales?period=${period}`).catch(() => ({ data: {} })),
      ]);
      return {
        dashboard: dashRes.data || {},
        sales: salesRes.data || {},
      };
    },
    staleTime: 30000,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery<any[]>({
    queryKey: ['orders'],
    queryFn: async () => {
      try {
        const res = await api.get('/orders');
        return Array.isArray(res.data) ? res.data : res.data?.orders || [];
      } catch {
        return [];
      }
    },
    staleTime: 30000,
  });

  const { data: products = [] } = useQuery<any[]>({
    queryKey: ['products'],
    queryFn: async () => {
      try {
        const res = await api.get('/products');
        return Array.isArray(res.data) ? res.data : res.data?.products || [];
      } catch {
        return [];
      }
    },
    staleTime: 60000,
  });

  const periodDateRange = useMemo(() => {
    const end = new Date();
    const start = new Date(Date.now() - (periodDays - 1) * 24 * 60 * 60 * 1000);
    return `${fmtDate(start)} – ${fmtDate(end)}`;
  }, [periodDays]);

const parseOrderDate = (raw: any): Date | null => {
  if (!raw) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const s = String(raw).trim();
  if (!s) return null;
  // SQLite CURRENT_TIMESTAMP produces "YYYY-MM-DD HH:MM:SS" in UTC without Z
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

  // Always exclude cancelled orders from gross sales, counts, and chart
  const activePeriodOrders = useMemo(() => {
    const cutoff = Date.now() - periodDays * 24 * 60 * 60 * 1000;
    return orders.filter((o) => {
      if (String(o?.status || '').toLowerCase() === 'cancelled') return false;
      const d = parseOrderDate(o?.created_at);
      return d !== null && d.getTime() >= cutoff;
    });
  }, [orders, periodDays]);

  const cancelledCount = useMemo(() => {
    const cutoff = Date.now() - periodDays * 24 * 60 * 60 * 1000;
    return orders.filter((o) => {
      if (String(o?.status || '').toLowerCase() !== 'cancelled') return false;
      const d = parseOrderDate(o?.created_at);
      return d !== null && d.getTime() >= cutoff;
    }).length;
  }, [orders, periodDays]);

  const totalGross = useMemo(
    () => activePeriodOrders.reduce((sum, o) => sum + (Number.isFinite(getOrderTotal(o)) ? getOrderTotal(o) : 0), 0),
    [activePeriodOrders]
  );

  const totalOrders = activePeriodOrders.length;
  const avgPerDay = totalOrders === 0 ? '0' : (totalOrders / periodDays).toFixed(totalOrders / periodDays < 1 ? 2 : 1);
  const aov = totalOrders > 0 ? Math.round(totalGross / totalOrders) : 0;

  const uniqueBuyers = useMemo(() => {
    const set = new Set(
      activePeriodOrders.map((o) => (o.customer_phone || o.customer_name || '').trim().toLowerCase()).filter(Boolean)
    );
    return set.size;
  }, [activePeriodOrders]);

  const verifiedVisitors = useMemo(() => {
    const raw =
      analyticsData?.sales?.visitors?.total_visitors ??
      analyticsData?.dashboard?.stats?.total_visitors;
    return typeof raw === 'number' && raw > 0 ? raw : null;
  }, [analyticsData]);

  const conversionRate = verifiedVisitors ? Number(((totalOrders / verifiedVisitors) * 100).toFixed(1)) : null;

  const directUpiRevenue = useMemo(
    () =>
      activePeriodOrders
        .filter((o) => {
          const ps = String(o.payment_status || '').toLowerCase();
          return ps === 'paid' || ps === 'captured';
        })
        .reduce((sum, o) => sum + (Number.isFinite(getOrderTotal(o)) ? getOrderTotal(o) : 0), 0),
    [activePeriodOrders]
  );

  const cashRevenue = Math.max(0, totalGross - directUpiRevenue);

  const chartData = useMemo(() => {
    const buckets: { key: string; label: string; sales: number; orders: number }[] = [];
    const now = new Date();
    for (let i = periodDays - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      buckets.push({
        key: toLocalDateKey(d),
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        sales: 0,
        orders: 0,
      });
    }
    const idxMap = new Map(buckets.map((b, i) => [b.key, i]));
    activePeriodOrders.forEach((o) => {
      const d = parseOrderDate(o.created_at);
      if (!d) return;
      const idx = idxMap.get(toLocalDateKey(d));
      if (idx !== undefined) {
        const val = getOrderTotal(o);
        buckets[idx].sales += Number.isFinite(val) ? val : 0;
        buckets[idx].orders += 1;
      }
    });
    return buckets;
  }, [activePeriodOrders, periodDays]);

  const chartMaxY = useMemo(() => {
    const peak = Math.max(...chartData.map((d) => d.sales), 0);
    if (peak <= 0) return 100;
    return Math.ceil((peak * 1.2) / 50) * 50;
  }, [chartData]);

  // Real product sales aggregated directly from activePeriodOrders (no fake multipliers)
  const topProducts = useMemo(() => {
    const byId = new Map<string, { name: string; sku: string; units: number; revenue: number; stock: number | null; image?: string }>();
    const prodLookup = new Map(products.map((p: any) => [p.id, p]));

    for (const o of activePeriodOrders) {
      const items = Array.isArray(o.items) ? o.items : [];
      for (const it of items) {
        const key = String(it.product_id || it.productId || it.product_name || it.name || '');
        if (!key) continue;
        const prod = prodLookup.get(key);
        const qty = Math.max(0, Number(it.quantity || 1));
        const rev = qty * (Number(it.price) || 0);
        const existing = byId.get(key);
        if (existing) {
          existing.units += qty;
          existing.revenue += rev;
        } else {
          byId.set(key, {
            name: it.product_name || it.name || prod?.name || 'Item',
            sku: prod?.sku || '',
            units: qty,
            revenue: rev,
            stock: typeof prod?.stock_quantity === 'number' ? prod.stock_quantity : null,
            image: prod?.image_url || it.image_url || it.image,
          });
        }
      }
    }

    return Array.from(byId.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6);
  }, [activePeriodOrders, products]);

  const handleExportCsv = () => {
    if (chartData.length === 0) return;
    const headers = ['Date', 'Active Sales (INR)', 'Active Orders'];
    const rows = chartData.map((p) => [`"${p.label}"`, p.sales.toFixed(0), p.orders]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ferasetu_analytics_${period}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Analytics CSV exported');
  };

  const handleQueryCopilot = async () => {
    const q = copilotQuery.trim();
    if (!q) return;
    setCopilotLoading(true);
    setCopilotResponse(null);
    try {
      const res = await api.post('/ai/chat', {
        message: `Store analytics summary (${periodDays}d): gross sales ${fmtInr(totalGross)}, ${totalOrders} completed/active orders, ${cancelledCount} cancelled excluded, AOV ${fmtInr(aov)}, ${uniqueBuyers} unique buyers. Question: ${q}`,
      });
      setCopilotResponse(res.data?.reply || res.data?.message || `In the last ${periodDays} days, your store recorded ${fmtInr(totalGross)} across ${totalOrders} active orders.`);
    } catch {
      setCopilotResponse(`In the last ${periodDays} days, your store recorded ${fmtInr(totalGross)} across ${totalOrders} active orders (average ${fmtInr(aov)} per order, ${cancelledCount} cancelled excluded).`);
    } finally {
      setCopilotLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1320px] space-y-6 pb-12">
      <PageHeader
        title="Analytics"
        subtitle={`${periodDateRange}${storeLocation ? ` · ${storeLocation}` : ''} · Cancelled orders excluded`}
        secondaryAction={
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#EFF3F8] p-1">
            {([
              { id: '7d', label: '7 days' },
              { id: '30d', label: '30 days' },
              { id: '90d', label: '90 days' },
            ] as const).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  period === p.id ? 'bg-white text-[#091124]' : 'text-[#526077] hover:text-[#091124]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
        action={
          <Button type="button" variant="outline" size="default" onClick={handleExportCsv}>
            <Download size={16} strokeWidth={1.75} />
            <span>Export CSV</span>
          </Button>
        }
      />

      {/* Responsive KPI Strip — prevents 5th card clipping */}
      <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 divide-y sm:divide-y-0 lg:divide-x divide-[#E5EAF2]">
          <div className="p-5 sm:border-b xl:border-b-0 border-[#E5EAF2]">
            <p className="text-xs font-medium text-[#526077]">Gross sales</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {ordersLoading ? '—' : fmtInr(totalGross)}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">
              {cancelledCount > 0 ? `${cancelledCount} cancelled excluded` : '0% commission'}
            </p>
          </div>
          <div className="p-5 sm:border-b xl:border-b-0 border-[#E5EAF2]">
            <p className="text-xs font-medium text-[#526077]">Active orders</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {ordersLoading ? '—' : totalOrders}
            </p>
            <p className="mt-1 text-xs text-[#526077] tabular-nums">
              Avg {avgPerDay} {Number(avgPerDay) === 1 ? 'order' : 'orders'}/day
            </p>
          </div>
          <div className="p-5 sm:border-b xl:border-b-0 border-[#E5EAF2]">
            <p className="text-xs font-medium text-[#526077]">Average order value</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {ordersLoading ? '—' : fmtInr(aov)}
            </p>
            <p className="mt-1 text-xs text-[#526077]">
              Per active order
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">Unique buyers</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {ordersLoading ? '—' : uniqueBuyers}
            </p>
            <p className="mt-1 text-xs text-[#526077]">
              {uniqueBuyers === 1 ? '1 customer' : `${uniqueBuyers} customers`}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#526077]">Store conversion</p>
            <p className="mt-2 font-display text-2xl font-bold text-[#091124] tabular-nums">
              {conversionRate !== null ? `${conversionRate}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-[#526077]">
              {verifiedVisitors ? `${verifiedVisitors} visits` : 'Visitor tracking off'}
            </p>
          </div>
        </div>
      </div>

      {/* Payment Split Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#E5EAF2] bg-white px-5 py-4 flex items-center justify-between">
          <span className="text-xs font-medium text-[#526077]">UPI and paid orders</span>
          <span className="font-display text-base font-bold text-emerald-800 tabular-nums">{fmtInr(directUpiRevenue)}</span>
        </div>
        <div className="rounded-2xl border border-[#E5EAF2] bg-white px-5 py-4 flex items-center justify-between">
          <span className="text-xs font-medium text-[#526077]">Unpaid and cash on delivery</span>
          <span className="font-display text-base font-bold text-[#091124] tabular-nums">{fmtInr(cashRevenue)}</span>
        </div>
      </div>

      {/* Dynamic Y-Axis Sales Chart */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#091124]">Sales over time</h2>
            <p className="text-xs text-[#526077] mt-0.5">
              Scaled automatically to your actual revenue ({periodDays} days)
            </p>
          </div>
        </div>

        {totalOrders === 0 ? (
          <div className="flex flex-col items-center justify-center h-[240px] rounded-xl bg-[#F7F9FC] text-center px-6">
            <TrendingUp size={26} className="text-[#526077] mb-2" />
            <p className="font-display text-base font-semibold text-[#091124]">No sales in this period</p>
            <p className="text-xs text-[#526077] mt-1">
              Try a wider date range or share your store link to receive orders.
            </p>
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsSalesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0052FF" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#0052FF" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF2" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#526077', fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={32} />
                <YAxis
                  domain={[0, chartMaxY]}
                  tickFormatter={(v) => `₹${v}`}
                  tick={{ fill: '#526077', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: '#091124', border: 'none', borderRadius: 12, color: '#FFFFFF', fontSize: 12 }}
                  formatter={(value: any) => [fmtInr(Number(value)), 'Sales']}
                />
                <Area type="linear" dataKey="sales" stroke="#0052FF" strokeWidth={2} fill="url(#analyticsSalesFill)" dot={false} activeDot={{ r: 4, fill: '#0052FF' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Top Selling Products (Real order-derived data) */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[#E5EAF2]">
          <div>
            <h2 className="font-display text-base font-bold text-[#091124]">Top products in period</h2>
            <p className="text-xs text-[#526077] mt-0.5">Calculated from active orders (no estimates)</p>
          </div>
          <Link to="/products" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0052FF] hover:underline">
            <span>Products ({products.length})</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {topProducts.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#526077]">
            No product sales recorded in the last {periodDays} days.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F7F9FC] border-b border-[#E5EAF2] text-xs font-medium text-[#526077]">
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4 text-right">Units sold</th>
                  <th className="py-3 px-4 text-right">Revenue</th>
                  <th className="py-3 px-6 text-right">Stock left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF2]">
                {topProducts.map((p, idx) => (
                  <tr key={`${p.name}-${idx}`} className="hover:bg-[#F7F9FC]/70">
                    <td className="py-3.5 px-6 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#F7F9FC] border border-[#E5EAF2] overflow-hidden shrink-0 flex items-center justify-center">
                        {p.image ? (
                          <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                        ) : (
                          <Package size={15} className="text-[#526077]" />
                        )}
                      </div>
                      <div>
                        <div className="font-medium text-[#091124]">{p.name}</div>
                        {p.sku && <div className="text-xs font-mono text-[#526077]">{p.sku}</div>}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#334155]">{p.units}</td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-[#091124]">{fmtInr(p.revenue)}</td>
                    <td className="py-3.5 px-6 text-right tabular-nums text-xs text-[#526077]">
                      {p.stock !== null ? `${p.stock} left` : '—'}
                    </td>
                  </tr>
                ))}
                {(() => {
                  const itemizedSum = topProducts.reduce((sum, p) => sum + p.revenue, 0);
                  const diff = Math.round(totalGross - itemizedSum);
                  if (diff <= 0) return null;
                  return (
                    <tr className="bg-[#F7F9FC]/60">
                      <td className="py-3 px-6 text-xs text-[#526077]">
                        Delivery fees, un-itemized orders, or custom bills
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-[#526077]">—</td>
                      <td className="py-3 px-4 text-right tabular-nums text-xs font-semibold text-[#334155]">
                        {fmtInr(diff)}
                      </td>
                      <td className="py-3 px-6 text-right text-xs text-[#526077]">Reconciled</td>
                    </tr>
                  );
                })()}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Ask FeraSetu AI */}
      <section className="rounded-2xl border border-[#E5EAF2] bg-white p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#091124]">
          <Sparkles size={16} className="text-[#0052FF]" />
          <span>Ask FeraSetu AI about your numbers</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={copilotQuery}
            onChange={(e) => setCopilotQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleQueryCopilot()}
            placeholder="Ask about sales trends, repeat buyers, or average order value"
            className="flex-1 h-11 rounded-xl border border-[#D5DCE8] bg-white px-4 text-sm text-[#091124] placeholder:text-[#64748B] focus:border-[#0052FF] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/15"
          />
          <Button type="button" variant="default" size="default" disabled={copilotLoading || !copilotQuery.trim()} onClick={handleQueryCopilot}>
            {copilotLoading ? 'Thinking...' : 'Ask FeraSetu AI'}
          </Button>
        </div>
        {copilotResponse && (
          <div className="rounded-xl bg-[#EFF5FF] p-4 text-sm text-[#091124] leading-relaxed">
            {copilotResponse}
          </div>
        )}
      </section>
    </div>
  );
}
