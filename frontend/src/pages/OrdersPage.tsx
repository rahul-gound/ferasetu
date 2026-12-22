import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Ban,
  Check,
  Copy,
  Download,
  FileText,
  Key,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Store,
  Truck,
  X,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { getStorefrontUrl } from '../utils/canonicalHostname';
import { resolveMediaUrl } from '../utils/media';
import posthog from '../lib/posthog';
import { PageHeader } from '../components/ui/page-header';
import { Button } from '../components/ui/button';
import InvoiceDocumentModal from '../components/orders/InvoiceDocumentModal';
import AddOrderModal from '../components/orders/AddOrderModal';
import CancelConfirmationModal from '../components/orders/CancelConfirmationModal';
import OrderPaymentQrModal from '../components/orders/OrderPaymentQrModal';
import EnterDeliveryCodeModal from '../components/orders/EnterDeliveryCodeModal';
import ReturnDetailsModal from '../components/orders/ReturnDetailsModal';
import OrderDetailDrawer from '../components/orders/OrderDetailDrawer';
import {
  OrderIntelligenceRadar,
  AiRiskModal,
  TopBuyersModal,
  computeOrderIntelligence,
  type SmartFilterType,
  type OrderIntelligence,
  type IntelligenceData,
} from '../components/orders/OrderIntelligenceRadar';
import {
  downloadOrderPdf,
  formatInr,
  formatOrderDate,
  formatOrderTime,
  formatShortOrderId,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  ORDER_STATUS_TABS,
  PAYMENT_STATUS_STYLES,
  type Order,
} from '../components/orders/orderTypes';

type SortKey = 'newest' | 'highest' | 'pending_first' | 'risk';

function StatusDotBadge({ status }: { status: string }) {
  const s = ORDER_STATUS_STYLES[status] || {
    bgClass: 'bg-[#F7F9FC]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#E5EAF2]',
    dotClass: 'bg-[#526077]',
    label: ORDER_STATUS_LABELS[status] || status,
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap ${s.bgClass} ${s.textClass} ${s.borderClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dotClass}`} />
      {s.label}
    </span>
  );
}

function PaymentDotText({ status }: { status?: string }) {
  const key = status || 'unpaid';
  const cfg = PAYMENT_STATUS_STYLES[key] || PAYMENT_STATUS_STYLES.unpaid;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${cfg.textClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  );
}

function LedgerSkeleton() {
  return (
    <div className="divide-y divide-[#E5EAF2]">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-9 h-9 rounded-xl bg-[#EFF3F8]" />
            <div className="space-y-2 flex-1 max-w-[260px]">
              <div className="h-3.5 w-32 rounded bg-[#EFF3F8]" />
              <div className="h-3 w-48 rounded bg-[#F7F9FC]" />
            </div>
          </div>
          <div className="h-4 w-20 rounded bg-[#EFF3F8]" />
          <div className="hidden sm:block h-6 w-24 rounded-full bg-[#F7F9FC]" />
          <div className="hidden md:block h-8 w-24 rounded-xl bg-[#EFF3F8]" />
        </div>
      ))}
    </div>
  );
}

export default function OrdersPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState('all');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [activeSmartFilter, setActiveSmartFilter] = useState<SmartFilterType>('all');

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [showAddOrderModal, setShowAddOrderModal] = useState(false);
  const [orderToCancel, setOrderToCancel] = useState<Order | null>(null);
  const [qrModalOrder, setQrModalOrder] = useState<Order | null>(null);
  const [orderForDeliveryCode, setOrderForDeliveryCode] = useState<Order | null>(null);
  const [orderForReturnReview, setOrderForReturnReview] = useState<Order | null>(null);
  const [selectedRiskOrder, setSelectedRiskOrder] = useState<OrderIntelligence | null>(null);
  const [showTopBuyersModal, setShowTopBuyersModal] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const storeUrl = getStorefrontUrl(user);

  // Keyboard shortcut: "/" focuses search input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: orders = [], isLoading, isError, refetch } = useQuery<Order[]>({
    queryKey: ['orders'],
    queryFn: async () => {
      const res = await api.get('/orders');
      const data = res.data;
      return Array.isArray(data) ? data : data?.orders || [];
    },
  });

  const { data: rawIntelligence } = useQuery<IntelligenceData | null>({
    queryKey: ['orders-intelligence'],
    queryFn: async () => {
      try {
        const res = await api.get('/orders/intelligence');
        return res.data;
      } catch {
        return null;
      }
    },
    staleTime: 30000,
  });

  const { data: products = [] } = useQuery<any[]>({
    queryKey: ['products'],
    queryFn: async () => {
      try {
        const res = await api.get('/products');
        const data = res.data;
        return Array.isArray(data) ? data : data?.products || [];
      } catch {
        return [];
      }
    },
    staleTime: 60000,
  });

  const { data: afterSales, refetch: refetchAfterSales } = useQuery({
    queryKey: ['order-after-sales', selectedOrder?.id],
    queryFn: async () => {
      if (!selectedOrder?.id) return null;
      const res = await api.get(`/orders/${selectedOrder.id}/after-sales`);
      return res.data;
    },
    enabled: !!selectedOrder?.id,
  });

  const productMap = useMemo(
    () => new Map((products || []).map((p: any) => [p.id, p])),
    [products]
  );

  const intelligence: IntelligenceData = useMemo(() => {
    if (rawIntelligence && rawIntelligence.summary) {
      return rawIntelligence;
    }
    return computeOrderIntelligence(orders, products);
  }, [rawIntelligence, orders, products]);

  const analyzedOrderMap = useMemo(() => {
    const map = new Map<string, OrderIntelligence>();
    const allAnalyzed = [
      ...(intelligence.suspicious_orders || []),
      ...(intelligence.profitable_orders || []),
      ...(intelligence.loss_orders || []),
    ];
    for (const o of allAnalyzed) {
      if (!map.has(o.id)) map.set(o.id, o);
    }
    return map;
  }, [intelligence]);

  const topBuyerPhoneSet = useMemo(
    () => new Set(intelligence.top_buyers.map((c) => (c.phone || '').replace(/\D/g, '')).filter(Boolean)),
    [intelligence]
  );

  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length, returns: 0 };
    for (const o of orders) {
      counts[o.status] = (counts[o.status] || 0) + 1;
      if (o.return_status && o.return_status !== 'none') counts.returns += 1;
    }
    return counts;
  }, [orders]);

  const otpMutation = useMutation({
    mutationFn: ({ id, otp }: { id: string; otp: string }) =>
      api.post(`/orders/${id}/verify-otp`, { otp }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Delivery code verified');
      setInvoiceOrder(null);
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Invalid delivery code');
    },
  });

  const cancelOrderMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post(`/orders/${id}/cancel`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetchAfterSales();
      toast.success('Order cancelled');
      setOrderToCancel(null);
      setSelectedOrder((prev) =>
        prev ? { ...prev, status: 'cancelled', cancellation_status: 'cancelled' } : null
      );
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Could not cancel order');
    },
  });

  const refundOrderMutation = useMutation({
    mutationFn: (params: {
      id: string;
      amountMinor: number;
      reason: string;
      refundMethod: string;
      isManual: boolean;
      manualReference?: string;
    }) =>
      api.post(`/orders/${params.id}/refund`, {
        amountMinor: params.amountMinor,
        reason: params.reason,
        refundMethod: params.refundMethod,
        isManual: params.isManual,
        manualReference: params.manualReference,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetchAfterSales();
      toast.success(res.data?.message || 'Refund recorded');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Could not record refund');
    },
  });

  const creditNoteMutation = useMutation({
    mutationFn: ({ id, reason, items }: { id: string; reason: string; items: any[] }) =>
      api.post(`/orders/${id}/credit-notes`, { reason, items }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetchAfterSales();
      toast.success('Credit note issued');
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Could not issue credit note');
    },
  });

  const returnApproveMutation = useMutation({
    mutationFn: ({ id }: { id: string }) => api.post(`/orders/${id}/return/approve`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetchAfterSales();
      toast.success('Return approved');
      setOrderForReturnReview(null);
      setSelectedOrder((prev) => (prev ? { ...prev, return_status: 'approved' } : null));
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Could not approve return');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/orders/${id}/status`, { status }),
    onSuccess: (_data, { id, status }) => {
      posthog.capture('order_status_updated', { status });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setSelectedOrder((prev) => (prev && prev.id === id ? { ...prev, status } : prev));
      toast.success(`Marked as ${ORDER_STATUS_LABELS[status] || status}`);
      setUpdatingId(null);
    },
    onError: () => {
      toast.error('Could not update status');
      setUpdatingId(null);
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({ id, payment_status }: { id: string; payment_status: string }) =>
      api.patch(`/orders/${id}/payment`, { payment_status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      refetchAfterSales();
      toast.success('Payment status updated');
    },
    onError: () => toast.error('Could not update payment status'),
  });

  const handleStatusChange = (order: Order, status: string) => {
    if (status === 'cancelled') {
      setOrderToCancel(order);
      return;
    }
    if (status === 'delivered') {
      setOrderForDeliveryCode(order);
      return;
    }
    setUpdatingId(order.id);
    updateMutation.mutate({ id: order.id, status });
  };

  const handlePaymentUpdate = (id: string, payment_status: string) => {
    paymentMutation.mutate({ id, payment_status });
    if (invoiceOrder?.id === id) {
      setInvoiceOrder((prev) => (prev ? { ...prev, payment_status } : null));
    }
  };

  const handleVerifyOtp = (id: string, otp: string) => {
    if (!otp.trim()) return toast.error('Enter the delivery code');
    otpMutation.mutate({ id, otp });
  };

  const handleEmailInvoice = async (order: Order) => {
    const targetEmail = window.prompt('Send invoice to email:', order.customer_email || '');
    if (!targetEmail) return;
    try {
      await api.post(`/orders/${order.id}/invoice/send`, { email: targetEmail });
      toast.success(`Invoice sent to ${targetEmail}`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not send invoice');
    }
  };

  const handleExportOrdersCsv = () => {
    if (orders.length === 0) {
      toast.error('No orders to export');
      return;
    }
    setExportingCsv(true);
    try {
      const headers = [
        'Order ID',
        'Date',
        'Customer Name',
        'Phone',
        'Address',
        'Delivery Type',
        'Items Count',
        'Items Details',
        'Total Amount (INR)',
        'Order Status',
        'Payment Status',
        'Notes',
      ];
      const rows = orders.map((o) => {
        const itemSummary = (o.items || [])
          .map((it) => `${it.product_name || it.name || 'Item'} (x${it.quantity})`)
          .join('; ');
        return [
          `"${o.id}"`,
          `"${new Date(o.created_at).toLocaleString('en-IN')}"`,
          `"${(o.customer_name || '').replace(/"/g, '""')}"`,
          `"${(o.customer_phone || '').replace(/"/g, '""')}"`,
          `"${(o.customer_address || '').replace(/"/g, '""')}"`,
          o.delivery_type || 'delivery',
          o.items_count || o.items?.length || 0,
          `"${itemSummary.replace(/"/g, '""')}"`,
          o.total ?? 0,
          o.status || 'pending',
          o.payment_status || 'unpaid',
          `"${(o.notes || '').replace(/"/g, '""')}"`,
        ];
      });
      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `FeraSetu_Orders_Export_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Orders CSV exported');
    } catch {
      toast.error('Could not export orders');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopiedLink(true);
      toast.success('Store link copied');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error('Could not copy store link');
    }
  };

  const handleShareWhatsAppStatus = () => {
    const text = encodeURIComponent(
      `Order directly from our catalog with UPI or cash on delivery: ${storeUrl}`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const filtered = useMemo(() => {
    let base =
      activeTab === 'all'
        ? orders
        : activeTab === 'returns'
        ? orders.filter((o) => o.return_status && o.return_status !== 'none')
        : orders.filter((o) => o.status === activeTab);

    if (orderSearchQuery.trim()) {
      const q = orderSearchQuery.toLowerCase().trim();
      base = base.filter(
        (o) =>
          (o.id && o.id.toLowerCase().includes(q)) ||
          (o.customer_name && o.customer_name.toLowerCase().includes(q)) ||
          (o.customer_phone && o.customer_phone.includes(q)) ||
          (o.items &&
            o.items.some((it) => (it.product_name || it.name || '').toLowerCase().includes(q)))
      );
    }

    if (activeSmartFilter === 'highest_buyers') {
      const topPhones = new Set(
        intelligence.top_buyers.map((c) => (c.phone || '').replace(/\D/g, '')).filter(Boolean)
      );
      const topNames = new Set(intelligence.top_buyers.map((c) => c.name.toLowerCase()));
      base = base.filter((o) => {
        const phone = (o.customer_phone || '').replace(/\D/g, '');
        return (phone && topPhones.has(phone)) || topNames.has((o.customer_name || '').toLowerCase());
      });
    } else if (activeSmartFilter === 'profitable') {
      const ids = new Set(intelligence.profitable_orders.map((o) => o.id));
      base = base.filter((o) => ids.has(o.id));
    } else if (activeSmartFilter === 'loss') {
      const ids = new Set(intelligence.loss_orders.map((o) => o.id));
      base = base.filter((o) => ids.has(o.id) || o.status === 'cancelled');
    } else if (activeSmartFilter === 'suspicious') {
      const ids = new Set(intelligence.suspicious_orders.map((o) => o.id));
      base = base.filter((o) => ids.has(o.id));
    }

    const sorted = [...base];
    if (sortBy === 'highest') {
      sorted.sort((a, b) => Number(b.total || 0) - Number(a.total || 0));
    } else if (sortBy === 'pending_first') {
      const rank = (s: string) =>
        s === 'pending' ? 0 : s === 'confirmed' ? 1 : s === 'preparing' ? 2 : s === 'out_for_delivery' ? 3 : 4;
      sorted.sort(
        (a, b) => rank(a.status) - rank(b.status) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    } else if (sortBy === 'risk') {
      sorted.sort(
        (a, b) =>
          (analyzedOrderMap.get(b.id)?.risk_score || 0) - (analyzedOrderMap.get(a.id)?.risk_score || 0)
      );
    } else {
      sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    }
    return sorted;
  }, [orders, activeTab, activeSmartFilter, intelligence, orderSearchQuery, sortBy, analyzedOrderMap]);

  const filteredTotal = useMemo(
    () =>
      filtered
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.total || 0), 0),
    [filtered]
  );

  const hasActiveFilters = activeTab !== 'all' || activeSmartFilter !== 'all' || orderSearchQuery.trim() !== '';

  return (
    <div className="max-w-[1440px] mx-auto pb-8">
      {/* Page Header */}
      <PageHeader
        title="Orders"
        subtitle={`${orders.length} ${orders.length === 1 ? 'order' : 'orders'} recorded · Direct bank and cash settlement with 0% commission`}
        className="mb-6 pb-5 border-b border-[#E5EAF2]"
        secondaryAction={
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={handleExportOrdersCsv}
            disabled={exportingCsv || orders.length === 0}
            title="Download all orders and customer contacts as CSV"
          >
            <Download size={16} strokeWidth={1.75} />
            <span>{exportingCsv ? 'Exporting...' : 'Export CSV'}</span>
          </Button>
        }
        action={
          <Button
            type="button"
            variant="default"
            size="default"
            onClick={() => setShowAddOrderModal(true)}
          >
            <Plus size={17} strokeWidth={2} />
            <span>Add order</span>
          </Button>
        }
      />

      {/* Unified KPI Filter Strip */}
      <OrderIntelligenceRadar
        intelligence={intelligence}
        activeSmartFilter={activeSmartFilter}
        onSelectSmartFilter={setActiveSmartFilter}
        onInspectOrderRisk={(order) => setSelectedRiskOrder(order)}
        onOpenTopBuyersModal={() => setShowTopBuyersModal(true)}
        merchantStoreName={user?.business_name || 'Our Store'}
      />

      {/* Flat Navigation Tabs + Toolbar (nav-rule.md compliant) */}
      <div className="flex flex-col gap-3 mb-4">
        <div className="border-b border-[#E5EAF2] overflow-x-auto scrollbar-none">
          <div role="tablist" aria-label="Filter orders by status" className="flex items-center gap-1 min-w-max">
            {ORDER_STATUS_TABS.map((status) => {
              const count = tabCounts[status] || 0;
              const isActive = activeTab === status;
              return (
                <button
                  key={status}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(status)}
                  className={`relative px-3.5 py-3 text-sm whitespace-nowrap transition-colors cursor-pointer flex items-center gap-2 border-b-2 -mb-px ${
                    isActive
                      ? 'border-[#0052FF] text-[#091124] font-semibold'
                      : 'border-transparent text-[#526077] font-medium hover:text-[#091124]'
                  }`}
                >
                  <span>{ORDER_STATUS_LABELS[status]}</span>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      isActive ? 'text-[#0052FF]' : 'text-[#526077]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search
              size={16}
              strokeWidth={1.75}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#526077]"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={orderSearchQuery}
              onChange={(e) => setOrderSearchQuery(e.target.value)}
              placeholder="Search order ID, customer, phone, or item"
              className="w-full h-11 pl-10 pr-14 bg-white border border-[#D5DCE8] rounded-xl text-sm text-[#091124] placeholder:text-[#526077] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF]"
            />
            {orderSearchQuery ? (
              <button
                type="button"
                onClick={() => setOrderSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#526077] hover:text-[#091124] cursor-pointer"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center justify-center w-6 h-6 rounded-md border border-[#E5EAF2] bg-[#F7F9FC] font-mono text-xs text-[#526077] absolute right-2.5 top-1/2 -translate-y-1/2">
                /
              </kbd>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="orders-sort" className="text-xs text-[#526077] whitespace-nowrap">
              Sort
            </label>
            <select
              id="orders-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/20 focus:border-[#0052FF] cursor-pointer"
            >
              <option value="newest">Newest first</option>
              <option value="pending_first">Needs action first</option>
              <option value="highest">Highest value</option>
              <option value="risk">Highest risk score</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('all');
                  setActiveSmartFilter('all');
                  setOrderSearchQuery('');
                }}
                className="h-11 px-3 text-xs font-medium text-[#0052FF] hover:underline whitespace-nowrap cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Orders Ledger */}
      <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        {isLoading ? (
          <LedgerSkeleton />
        ) : isError ? (
          <div className="py-16 px-6 text-center space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#091124]">
              Could not load orders
            </h2>
            <p className="text-sm text-[#526077]">
              Check your connection and retry to fetch the latest order ledger.
            </p>
            <Button type="button" variant="outline" size="default" onClick={() => refetch()}>
              Retry orders
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          orders.length === 0 ? (
            <div className="py-14 px-6 max-w-xl mx-auto text-center space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[#EFF5FF] text-[#0052FF] flex items-center justify-center mx-auto">
                <ShoppingCart size={22} strokeWidth={1.75} />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold text-[#091124]">
                  No orders yet
                </h2>
                <p className="text-sm text-[#526077] leading-relaxed">
                  Share your store link on WhatsApp or record a walk-in sale at the counter. Payments settle directly to your UPI or bank account.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
                <Button
                  type="button"
                  variant="default"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={() => setShowAddOrderModal(true)}
                >
                  <Plus size={17} strokeWidth={2} />
                  <span>Create order</span>
                </Button>
                <Button
                  type="button"
                  variant="whatsapp"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={handleShareWhatsAppStatus}
                >
                  <Share2 size={16} strokeWidth={1.75} />
                  <span>Share on WhatsApp</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full sm:w-auto"
                  onClick={handleCopyStoreLink}
                >
                  {copiedLink ? <Check size={16} /> : <Copy size={16} />}
                  <span>{copiedLink ? 'Copied link' : 'Copy store link'}</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="py-14 px-6 text-center space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#091124]">
                No matching orders
              </h2>
              <p className="text-sm text-[#526077]">
                No orders match the current status, search, or summary filter.
              </p>
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => {
                  setActiveTab('all');
                  setActiveSmartFilter('all');
                  setOrderSearchQuery('');
                }}
              >
                Show all orders
              </Button>
            </div>
          )
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-[#E5EAF2]">
              {filtered.map((order) => {
                const intel = analyzedOrderMap.get(order.id);
                const isVip = topBuyerPhoneSet.has((order.customer_phone || '').replace(/\D/g, ''));
                const items = order.items || [];
                return (
                  <div
                    key={order.id}
                    className="p-4 flex flex-col gap-3 bg-white active:bg-[#F7F9FC] transition-colors cursor-pointer"
                    onClick={() => setSelectedOrder(order)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium text-[#0052FF] tabular-nums">
                            {formatShortOrderId(order.id)}
                          </span>
                          <span className="font-semibold text-[#091124] text-sm truncate">
                            {order.customer_name}
                          </span>
                          {isVip && (
                            <span className="text-xs font-medium text-[#9A3412]">VIP</span>
                          )}
                        </div>
                        <div className="text-xs text-[#526077] mt-0.5 tabular-nums">
                          {order.customer_phone} · {items.length || order.items_count || 0}{' '}
                          {(items.length || order.items_count || 0) === 1 ? 'item' : 'items'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-[#091124] text-base tabular-nums">
                          {formatInr(order.total)}
                        </div>
                        <div className="text-xs text-[#526077] tabular-nums">
                          {formatOrderDate(order.created_at)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <StatusDotBadge status={order.status} />
                      <PaymentDotText status={order.payment_status} />
                      <span className="inline-flex items-center gap-1 text-xs text-[#526077]">
                        {order.delivery_type === 'delivery' ? (
                          <Truck size={12} strokeWidth={1.75} />
                        ) : (
                          <Store size={12} strokeWidth={1.75} />
                        )}
                        {order.delivery_type === 'delivery' ? 'Delivery' : 'Pickup'}
                      </span>
                      {intel && intel.risk_level !== 'safe' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRiskOrder(intel);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#C2410C] cursor-pointer ml-auto"
                        >
                          <ShieldAlert size={13} strokeWidth={1.75} />
                          Risk {intel.risk_score}
                        </button>
                      )}
                      {order.return_status === 'requested' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOrderForReturnReview(order);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 cursor-pointer"
                        >
                          <RotateCcw size={13} strokeWidth={1.75} />
                          Return req
                        </button>
                      )}
                    </div>

                    <div
                      className="flex items-center gap-2 pt-2 border-t border-[#F1F5F9]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {order.status === 'pending' ? (
                        <>
                          <Button
                            type="button"
                            variant="default"
                            size="default"
                            className="flex-1 min-h-[44px]"
                            disabled={updatingId === order.id}
                            onClick={() => handleStatusChange(order, 'confirmed')}
                          >
                            <Check size={16} strokeWidth={2} />
                            <span>Confirm</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="default"
                            className="flex-1 min-h-[44px] text-red-700 border-red-200 hover:bg-red-50"
                            disabled={updatingId === order.id}
                            onClick={() => setOrderToCancel(order)}
                          >
                            <Ban size={15} strokeWidth={1.75} />
                            <span>Cancel</span>
                          </Button>
                        </>
                      ) : order.status === 'delivered' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 flex-1">
                          <ShieldCheck size={15} strokeWidth={1.75} />
                          Delivered and locked
                        </span>
                      ) : order.status === 'cancelled' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 flex-1">
                          <Ban size={14} strokeWidth={1.75} />
                          Cancelled
                        </span>
                      ) : (
                        <Button
                          type="button"
                          variant="brand"
                          size="default"
                          className="flex-1 min-h-[44px]"
                          onClick={() => setOrderForDeliveryCode(order)}
                        >
                          <Key size={15} strokeWidth={1.75} />
                          <span>Verify code</span>
                        </Button>
                      )}

                      {order.status !== 'cancelled' && (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Payment QR"
                            onClick={() => setQrModalOrder(order)}
                          >
                            <QrCode size={17} strokeWidth={1.75} className={order.payment_status === 'paid' ? 'text-emerald-700' : 'text-[#EA580C]'} />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Open invoice"
                            onClick={() => setInvoiceOrder(order)}
                          >
                            <FileText size={17} strokeWidth={1.75} />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Hairline Ledger Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F7F9FC] border-b border-[#E5EAF2] text-xs font-medium text-[#526077]">
                    <th className="py-3 px-5">Order</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4 text-right">Margin / risk</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-5 text-right">Next step</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF2]">
                  {filtered.map((order) => {
                    const items = order.items || [];
                    const primaryItem = items[0];
                    const matchedProduct = primaryItem
                      ? productMap.get(primaryItem.product_id || primaryItem.productId || '')
                      : null;
                    const rawImage =
                      primaryItem?.image_url ||
                      primaryItem?.image ||
                      primaryItem?.media_key ||
                      matchedProduct?.image_url ||
                      matchedProduct?.media_key ||
                      matchedProduct?.image;
                    const thumb = resolveMediaUrl(rawImage);
                    const summaryText =
                      items.length > 0
                        ? items.map((it) => `${it.product_name || it.name || 'Item'} ×${it.quantity}`).join(', ')
                        : order.notes || 'Storefront order';

                    const intel = analyzedOrderMap.get(order.id);
                    const isVip = topBuyerPhoneSet.has((order.customer_phone || '').replace(/\D/g, ''));
                    const isSelected = selectedOrder?.id === order.id;

                    return (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className={`transition-colors cursor-pointer group ${
                          isSelected ? 'bg-[#EFF5FF]/70' : 'hover:bg-[#F7F9FC]'
                        }`}
                      >
                        {/* Order ID & Timestamp */}
                        <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-[#0052FF] group-hover:underline tabular-nums">
                            {formatShortOrderId(order.id)}
                          </div>
                          <div className="text-xs text-[#526077] mt-0.5 tabular-nums">
                            {formatOrderDate(order.created_at)} · {formatOrderTime(order.created_at)}
                          </div>
                        </td>

                        {/* Customer */}
                        <td className="py-3.5 px-4 align-middle">
                          <div className="flex items-center gap-1.5">
                            <span className="font-medium text-sm text-[#091124]">
                              {order.customer_name}
                            </span>
                            {isVip && (
                              <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-[#FFF4ED] text-[#9A3412]">
                                VIP
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#526077] font-mono mt-0.5">
                            {order.customer_phone}
                          </div>
                        </td>

                        {/* Items */}
                        <td className="py-3.5 px-4 align-middle">
                          <div className="flex items-center gap-3 max-w-[240px]">
                            <div className="relative shrink-0 w-9 h-9 rounded-lg overflow-hidden border border-[#E5EAF2] bg-[#F7F9FC] flex items-center justify-center">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={primaryItem?.product_name || primaryItem?.name || 'Product'}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <span className="text-xs font-mono font-medium text-[#526077]">
                                  {(primaryItem?.product_name || primaryItem?.name || 'P')[0]?.toUpperCase()}
                                </span>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-[#091124] truncate" title={summaryText}>
                                {summaryText}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-[#526077] mt-0.5">
                                <span>
                                  {order.delivery_type === 'delivery' ? 'Delivery' : 'Pickup'}
                                </span>
                                <span>·</span>
                                <span className="tabular-nums">
                                  {order.items_count || items.length} {(order.items_count || items.length) === 1 ? 'unit' : 'units'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Lifecycle Status */}
                        <td className="py-3.5 px-4 align-middle">
                          <div className="flex flex-col items-start gap-1">
                            <StatusDotBadge status={order.status} />
                            {order.return_status === 'requested' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOrderForReturnReview(order);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw size={12} strokeWidth={1.75} />
                                Return requested
                              </button>
                            )}
                            {order.return_status === 'rejected' && (
                              <span className="text-xs text-red-700">Return rejected</span>
                            )}
                            {order.return_status === 'approved' && (
                              <span className="text-xs text-emerald-800">Return approved</span>
                            )}
                          </div>
                        </td>

                        {/* Payment */}
                        <td className="py-3.5 px-4 align-middle">
                          <div className="flex flex-col gap-0.5">
                            <PaymentDotText status={order.payment_status} />
                            <span className="text-xs text-[#526077]">
                              {order.payment_method ? order.payment_method.toUpperCase() : 'Direct UPI / Cash'}
                            </span>
                          </div>
                        </td>

                        {/* Margin / Risk */}
                        <td
                          className="py-3.5 px-4 align-middle text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {intel && intel.risk_level !== 'safe' ? (
                            <button
                              type="button"
                              onClick={() => setSelectedRiskOrder(intel)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[#FFF4ED] text-[#9A3412] border border-[#FED7AA] hover:bg-[#FFEDD5] cursor-pointer tabular-nums"
                              title="Inspect risk check signals"
                            >
                              <ShieldAlert size={12} strokeWidth={1.75} />
                              Risk {intel.risk_score}
                            </button>
                          ) : intel && intel.is_profitable ? (
                            <div>
                              <div className="text-xs font-medium text-emerald-800 tabular-nums">
                                +{formatInr(intel.gross_profit || 0)}
                              </div>
                              <div className="text-xs text-[#526077] tabular-nums">
                                {intel.margin_percent}% margin
                              </div>
                            </div>
                          ) : intel && intel.is_loss ? (
                            <div className="text-xs font-medium text-red-700 tabular-nums">
                              Loss {formatInr(Math.abs(intel.gross_profit || 0))}
                            </div>
                          ) : (
                            <span className="text-xs text-[#526077]">—</span>
                          )}
                        </td>

                        {/* Total */}
                        <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                          <div className="font-semibold text-sm text-[#091124] tabular-nums">
                            {formatInr(order.total)}
                          </div>
                          <div className="text-xs text-[#526077] tabular-nums">
                            {order.delivery_fee ? `+${formatInr(order.delivery_fee)} delivery` : 'Free delivery'}
                          </div>
                        </td>

                        {/* One Clear Next Step + Quick Icons */}
                        <td
                          className="py-3.5 px-5 align-middle text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {order.status === 'pending' ? (
                              <>
                                <Button
                                  type="button"
                                  variant="default"
                                  size="sm"
                                  disabled={updatingId === order.id}
                                  onClick={() => handleStatusChange(order, 'confirmed')}
                                >
                                  Confirm
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-700 hover:bg-red-50 hover:text-red-800"
                                  disabled={updatingId === order.id}
                                  onClick={() => setOrderToCancel(order)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : order.status === 'delivered' ? (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setInvoiceOrder(order)}
                                >
                                  Invoice
                                </Button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    downloadOrderPdf(
                                      `/orders/${order.id}/invoice/pdf`,
                                      `invoice-${order.invoice_number || order.id.slice(-8)}.pdf`
                                    )
                                  }
                                  aria-label="Download invoice PDF"
                                  title="Download invoice PDF"
                                  className="w-9 h-9 rounded-lg text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Download size={15} strokeWidth={1.75} />
                                </button>
                              </>
                            ) : order.status === 'cancelled' ? (
                              <span className="text-xs text-[#526077]">Voided</span>
                            ) : (
                              <>
                                <Button
                                  type="button"
                                  variant="brand"
                                  size="sm"
                                  onClick={() => setOrderForDeliveryCode(order)}
                                >
                                  <Key size={13} strokeWidth={1.75} />
                                  <span>Verify</span>
                                </Button>
                                <button
                                  type="button"
                                  onClick={() => setQrModalOrder(order)}
                                  aria-label="Show payment QR"
                                  title="Payment QR and link"
                                  className="w-9 h-9 rounded-lg text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <QrCode size={15} strokeWidth={1.75} className={order.payment_status === 'paid' ? 'text-emerald-700' : 'text-[#EA580C]'} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Reconciled Ledger Footer */}
            <div className="px-5 py-3.5 bg-[#F7F9FC] border-t border-[#E5EAF2] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#526077]">
              <div className="tabular-nums">
                Showing <span className="font-semibold text-[#091124]">{filtered.length}</span> of{' '}
                <span className="font-semibold text-[#091124]">{orders.length}</span> orders
              </div>
              <div className="tabular-nums">
                Active total:{' '}
                <span className="font-semibold text-[#091124]">{formatInr(filteredTotal)}</span> · 0%
                marketplace commission
              </div>
            </div>
          </>
        )}
      </div>

      {/* Right-Side Order Detail Drawer */}
      <OrderDetailDrawer
        order={selectedOrder}
        afterSales={afterSales}
        productMap={productMap}
        merchantStoreName={user?.business_name || 'Our Store'}
        isUpdating={updatingId === selectedOrder?.id}
        isCancelPending={cancelOrderMutation.isPending}
        isRefundPending={refundOrderMutation.isPending}
        isCreditNotePending={creditNoteMutation.isPending}
        isReturnApprovePending={returnApproveMutation.isPending}
        onClose={() => setSelectedOrder(null)}
        onStatusChange={handleStatusChange}
        onOpenCancel={(o) => setOrderToCancel(o)}
        onOpenDeliveryCode={(o) => setOrderForDeliveryCode(o)}
        onOpenReturnReview={(o) => setOrderForReturnReview(o)}
        onOpenInvoice={(o) => setInvoiceOrder(o)}
        onOpenQr={(o) => setQrModalOrder(o)}
        onEmailInvoice={handleEmailInvoice}
        onApproveReturn={(id) => returnApproveMutation.mutate({ id })}
        onSubmitRefund={(payload) => refundOrderMutation.mutate(payload)}
        onSubmitCreditNote={(payload) => creditNoteMutation.mutate(payload)}
      />

      {/* Supporting Modals */}
      {invoiceOrder && (
        <InvoiceDocumentModal
          order={invoiceOrder}
          onClose={() => setInvoiceOrder(null)}
          onPaymentUpdate={handlePaymentUpdate}
          onVerifyOtp={handleVerifyOtp}
          merchantName={user?.business_name || user?.name || 'Store'}
          merchantLogo={(user as any)?.logo_url || null}
        />
      )}

      <AddOrderModal
        isOpen={showAddOrderModal}
        onClose={() => setShowAddOrderModal(false)}
        user={user}
        onOrderCreated={() => queryClient.invalidateQueries({ queryKey: ['orders'] })}
      />

      <CancelConfirmationModal
        isOpen={!!orderToCancel}
        order={orderToCancel}
        onClose={() => setOrderToCancel(null)}
        onProceed={async (reason) => {
          if (!orderToCancel) return;
          await cancelOrderMutation.mutateAsync({
            id: orderToCancel.id,
            reason: reason || 'Merchant cancelled order',
          });
        }}
        isSubmitting={cancelOrderMutation.isPending}
      />

      <OrderPaymentQrModal
        isOpen={!!qrModalOrder}
        onClose={() => setQrModalOrder(null)}
        order={qrModalOrder}
        user={user}
        onPaymentConfirmed={(orderId) => {
          queryClient.invalidateQueries({ queryKey: ['orders'] });
          if (selectedOrder?.id === orderId) {
            setSelectedOrder((prev) =>
              prev ? { ...prev, payment_status: 'paid', status: 'confirmed' } : null
            );
          }
          setQrModalOrder((prev) =>
            prev ? { ...prev, payment_status: 'paid', status: 'confirmed' } : null
          );
        }}
      />

      <EnterDeliveryCodeModal
        isOpen={!!orderForDeliveryCode}
        order={orderForDeliveryCode as any}
        onClose={() => setOrderForDeliveryCode(null)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['orders'] });
          if (selectedOrder && orderForDeliveryCode && selectedOrder.id === orderForDeliveryCode.id) {
            setSelectedOrder((prev) =>
              prev ? { ...prev, status: 'delivered', payment_status: 'paid' } : null
            );
          }
          setOrderForDeliveryCode(null);
        }}
      />

      <ReturnDetailsModal
        isOpen={!!orderForReturnReview}
        order={orderForReturnReview as any}
        onClose={() => setOrderForReturnReview(null)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['orders'] });
          refetchAfterSales();
          setOrderForReturnReview(null);
        }}
      />

      {selectedRiskOrder && (
        <AiRiskModal
          order={selectedRiskOrder}
          onClose={() => setSelectedRiskOrder(null)}
          onCancelOrder={(orderId, reason) => {
            cancelOrderMutation.mutate({ id: orderId, reason });
          }}
          merchantStoreName={user?.business_name || 'Our Store'}
        />
      )}

      {showTopBuyersModal && (
        <TopBuyersModal
          customers={intelligence.top_buyers}
          onClose={() => setShowTopBuyersModal(false)}
          merchantStoreName={user?.business_name || 'Our Store'}
        />
      )}
    </div>
  );
}
