import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  MessageCircle,
  Phone,
  Search,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import { Button } from '../ui/button';
import { formatInr, formatShortOrderId } from './orderTypes';

export interface OrderIntelligence {
  id: string;
  customer_name: string;
  customer_phone: string;
  total: number;
  order_cost?: number;
  gross_profit?: number;
  margin_percent?: number;
  is_profitable?: boolean;
  is_loss?: boolean;
  status: string;
  payment_status?: string;
  created_at: string;
  risk_score: number;
  risk_level: 'safe' | 'medium' | 'high';
  risk_flags: string[];
  items_count?: number;
  units_count?: number;
}

export interface CustomerIntelligence {
  id: string;
  name: string;
  phone: string;
  total_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  total_spent: number;
  total_profit: number;
  average_order_value: number;
  cancellation_rate: number;
  is_profitable: boolean;
  is_loss: boolean;
  ai_risk: 'safe' | 'suspicious';
  risk_flags: string[];
  last_order_at?: string;
}

export interface IntelligenceSummary {
  total_orders: number;
  total_revenue: number;
  total_estimated_profit: number;
  overall_margin_percent: number;
  total_cancelled_orders: number;
  total_cancelled_value: number;
  top_buyer: CustomerIntelligence | null;
  profitable_customers_count: number;
  loss_customers_count: number;
  suspicious_orders_count: number;
}

export interface IntelligenceData {
  summary: IntelligenceSummary;
  top_buyers: CustomerIntelligence[];
  profitable_customers: CustomerIntelligence[];
  loss_customers: CustomerIntelligence[];
  profitable_orders: OrderIntelligence[];
  loss_orders: OrderIntelligence[];
  suspicious_orders: OrderIntelligence[];
}

export function computeOrderIntelligence(orders: any[], products: any[] = []): IntelligenceData {
  const productCostMap: Record<string, number> = {};
  for (const p of products) {
    if (p.cost_price != null) {
      productCostMap[p.id] = Number(p.cost_price);
    } else if (p.cost_price_minor != null) {
      productCostMap[p.id] = p.cost_price_minor / 100;
    }
  }

  const customerMap = new Map<string, CustomerIntelligence>();
  let totalRevenue = 0;
  let totalGrossProfit = 0;
  let totalCancelledCount = 0;
  let totalCancelledValue = 0;

  const analyzedOrders: OrderIntelligence[] = [];

  for (const ord of orders) {
    let items: any[] = [];
    if (Array.isArray(ord.items)) {
      items = ord.items;
    } else if (typeof ord.items === 'string') {
      try {
        items = JSON.parse(ord.items);
      } catch {
        items = [];
      }
    }

    const orderTotal = Number(ord.total) || 0;
    const isCancelled = ord.status === 'cancelled';
    let orderCost = 0;
    let totalUnits = 0;

    for (const it of items) {
      const pId = it.productId || it.product_id;
      const qty = Math.max(1, Math.trunc(Number(it.quantity || it.qty || 1)));
      totalUnits += qty;
      const unitCost =
        productCostMap[pId] ??
        (it.cost_price != null ? Number(it.cost_price) : Number(it.price || 0) * 0.65);
      orderCost += unitCost * qty;
    }

    const orderProfit = Math.round((orderTotal - orderCost) * 100) / 100;
    const marginPercent = orderTotal > 0 ? Math.round((orderProfit / orderTotal) * 100) : 0;
    const isLoss = isCancelled || orderProfit <= 0;

    if (!isCancelled) {
      totalRevenue += orderTotal;
      totalGrossProfit += orderProfit;
    } else {
      totalCancelledCount++;
      totalCancelledValue += orderTotal;
    }

    const riskFlags: string[] = [];
    let riskScore = 10;

    const phoneDigits = (ord.customer_phone || '').replace(/\D/g, '');
    if (phoneDigits) {
      if (/^(\d)\1{6,}$/.test(phoneDigits)) {
        riskFlags.push('Repeated digits in phone number');
        riskScore += 45;
      }
      if (phoneDigits.length < 10) {
        riskFlags.push('Phone number has fewer than 10 digits');
        riskScore += 25;
      }
    }

    if (totalUnits >= 15) {
      riskFlags.push(`Unusually large order volume (${totalUnits} units)`);
      riskScore += 30;
    }

    if (ord.delivery_type === 'delivery' && ord.payment_status === 'unpaid' && orderTotal >= 5000) {
      riskFlags.push('Unpaid cash on delivery over ₹5,000');
      riskScore += 35;
    }

    if (orderProfit < 0 && !isCancelled) {
      riskFlags.push(`Order margin is negative (${formatInr(Math.abs(orderProfit))} loss)`);
      riskScore += 25;
    }

    const addr = (ord.delivery_address || ord.customer_address || '').toLowerCase().trim();
    if (addr && (addr.includes('test') || addr === 'asdf' || addr === 'xyz' || addr.length < 5)) {
      riskFlags.push('Incomplete or placeholder delivery address');
      riskScore += 30;
    }

    const riskLevel: 'safe' | 'medium' | 'high' =
      riskScore >= 60 ? 'high' : riskScore >= 35 ? 'medium' : 'safe';

    analyzedOrders.push({
      id: ord.id,
      customer_name: ord.customer_name || 'Customer',
      customer_phone: ord.customer_phone || '',
      total: orderTotal,
      order_cost: Math.round(orderCost * 100) / 100,
      gross_profit: orderProfit,
      margin_percent: marginPercent,
      is_profitable: !isCancelled && orderProfit > 0,
      is_loss: isLoss,
      status: ord.status || 'pending',
      payment_status: ord.payment_status || 'unpaid',
      created_at: ord.created_at || new Date().toISOString(),
      risk_score: Math.min(100, riskScore),
      risk_level: riskLevel,
      risk_flags: riskFlags,
      items_count: items.length,
      units_count: totalUnits,
    });

    const custKey = ord.customer_id || phoneDigits || ord.customer_name || 'unknown';
    let c = customerMap.get(custKey);
    if (!c) {
      c = {
        id: ord.customer_id || `cust_${custKey}`,
        name: ord.customer_name || 'Customer',
        phone: ord.customer_phone || '',
        total_orders: 0,
        completed_orders: 0,
        cancelled_orders: 0,
        total_spent: 0,
        total_profit: 0,
        average_order_value: 0,
        cancellation_rate: 0,
        is_profitable: true,
        is_loss: false,
        ai_risk: 'safe',
        risk_flags: [],
        last_order_at: ord.created_at,
      };
      customerMap.set(custKey, c);
    }

    c.total_orders++;
    if (isCancelled) {
      c.cancelled_orders++;
    } else {
      c.completed_orders++;
      c.total_spent += orderTotal;
      c.total_profit += orderProfit;
    }
  }

  const customersList = Array.from(customerMap.values()).map((c) => {
    const cancelRate = c.total_orders > 0 ? c.cancelled_orders / c.total_orders : 0;
    const isSuspicious = c.cancelled_orders >= 2 && cancelRate >= 0.5;
    const riskFlags: string[] = [];
    if (isSuspicious) {
      riskFlags.push(`High cancellation rate (${Math.round(cancelRate * 100)}%)`);
    }

    return {
      ...c,
      total_spent: Math.round(c.total_spent * 100) / 100,
      total_profit: Math.round(c.total_profit * 100) / 100,
      average_order_value: c.completed_orders > 0 ? Math.round(c.total_spent / c.completed_orders) : 0,
      cancellation_rate: Math.round(cancelRate * 100),
      is_profitable: c.total_profit > 0,
      is_loss: isSuspicious || c.total_profit <= 0,
      ai_risk: (isSuspicious ? 'suspicious' : 'safe') as 'safe' | 'suspicious',
      risk_flags: riskFlags,
    };
  });

  const topBuyers = [...customersList].sort((a, b) => b.total_spent - a.total_spent).slice(0, 10);
  const profitableCustomers = [...customersList]
    .filter((c) => c.is_profitable)
    .sort((a, b) => b.total_profit - a.total_profit)
    .slice(0, 10);
  const lossCustomers = [...customersList]
    .filter((c) => c.is_loss)
    .sort((a, b) => a.total_profit - b.total_profit);

  const profitableOrders = analyzedOrders
    .filter((o) => o.is_profitable)
    .sort((a, b) => (b.gross_profit || 0) - (a.gross_profit || 0))
    .slice(0, 10);
  const lossOrders = analyzedOrders
    .filter((o) => o.is_loss)
    .sort((a, b) => (a.gross_profit || 0) - (b.gross_profit || 0))
    .slice(0, 10);
  const suspiciousOrders = analyzedOrders
    .filter((o) => o.risk_level === 'high' || o.risk_level === 'medium')
    .sort((a, b) => b.risk_score - a.risk_score);

  const overallMargin = totalRevenue > 0 ? Math.round((totalGrossProfit / totalRevenue) * 100) : 0;

  return {
    summary: {
      total_orders: orders.length,
      total_revenue: Math.round(totalRevenue * 100) / 100,
      total_estimated_profit: Math.round(totalGrossProfit * 100) / 100,
      overall_margin_percent: overallMargin,
      total_cancelled_orders: totalCancelledCount,
      total_cancelled_value: Math.round(totalCancelledValue * 100) / 100,
      top_buyer: topBuyers.length > 0 && topBuyers[0].total_spent > 0 ? topBuyers[0] : null,
      profitable_customers_count: profitableCustomers.length,
      loss_customers_count: lossCustomers.length,
      suspicious_orders_count: suspiciousOrders.length,
    },
    top_buyers: topBuyers,
    profitable_customers: profitableCustomers,
    loss_customers: lossCustomers,
    profitable_orders: profitableOrders,
    loss_orders: lossOrders,
    suspicious_orders: suspiciousOrders,
  };
}

export type SmartFilterType = 'all' | 'highest_buyers' | 'profitable' | 'loss' | 'suspicious';

interface OrderIntelligenceRadarProps {
  intelligence?: IntelligenceData | null;
  activeSmartFilter: SmartFilterType;
  onSelectSmartFilter: (filter: SmartFilterType) => void;
  onInspectOrderRisk?: (order: OrderIntelligence) => void;
  onOpenTopBuyersModal?: () => void;
  merchantStoreName?: string;
}

export function OrderIntelligenceRadar({
  intelligence,
  activeSmartFilter,
  onSelectSmartFilter,
  onInspectOrderRisk,
  onOpenTopBuyersModal,
}: OrderIntelligenceRadarProps) {
  if (!intelligence || intelligence.summary.total_orders === 0) {
    return null;
  }

  const { summary, suspicious_orders } = intelligence;
  const topBuyer = summary.top_buyer;
  const isSuspiciousActive = activeSmartFilter === 'suspicious';
  const isLossActive = activeSmartFilter === 'loss';
  const isProfitableActive = activeSmartFilter === 'profitable';
  const isHighestBuyersActive = activeSmartFilter === 'highest_buyers';

  return (
    <section aria-label="Order summary metrics" className="mb-6">
      <div className="rounded-2xl border border-[#E5EAF2] bg-white overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-[#E5EAF2]">
          {/* Segment 1: Revenue & Estimated Profit */}
          <button
            type="button"
            onClick={() => onSelectSmartFilter(isProfitableActive ? 'all' : 'profitable')}
            className={`group text-left p-5 transition-colors cursor-pointer sm:border-b lg:border-b-0 border-[#E5EAF2] sm:border-r lg:border-r-0 ${
              isProfitableActive ? 'bg-[#EFF5FF]/60' : 'hover:bg-[#F7F9FC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#526077]">Estimated profit</span>
              <TrendingUp size={16} strokeWidth={1.75} className="text-[#526077] group-hover:text-[#0052FF] transition-colors" />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="font-display text-2xl font-semibold tracking-tight text-[#091124] tabular-nums">
                {formatInr(summary.total_estimated_profit)}
              </span>
              <span className="text-xs font-medium text-emerald-800 tabular-nums">
                {summary.overall_margin_percent}% margin
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#526077]">
              <span className="tabular-nums">{formatInr(summary.total_revenue)} gross sales</span>
              <span className={`font-medium ${isProfitableActive ? 'text-[#0052FF]' : 'text-[#526077] group-hover:text-[#091124]'}`}>
                {isProfitableActive ? 'Filtered' : 'View'}
              </span>
            </div>
          </button>

          {/* Segment 2: Top Spender */}
          <button
            type="button"
            onClick={() => {
              if (onOpenTopBuyersModal) {
                onOpenTopBuyersModal();
              } else {
                onSelectSmartFilter(isHighestBuyersActive ? 'all' : 'highest_buyers');
              }
            }}
            className={`group text-left p-5 transition-colors cursor-pointer sm:border-b lg:border-b-0 border-[#E5EAF2] ${
              isHighestBuyersActive ? 'bg-[#EFF5FF]/60' : 'hover:bg-[#F7F9FC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#526077]">Top buyer</span>
              <Award size={16} strokeWidth={1.75} className="text-[#526077] group-hover:text-[#0052FF] transition-colors" />
            </div>
            {topBuyer ? (
              <>
                <div className="mt-2.5 flex items-baseline gap-2 min-w-0">
                  <span className="font-display text-2xl font-semibold tracking-tight text-[#091124] tabular-nums">
                    {formatInr(topBuyer.total_spent)}
                  </span>
                  <span className="text-xs text-[#526077] truncate">{topBuyer.name}</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-[#526077]">
                  <span className="tabular-nums">
                    {topBuyer.completed_orders} {topBuyer.completed_orders === 1 ? 'order' : 'orders'}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-medium group-hover:text-[#091124]">
                    Leaderboard <ChevronRight size={13} strokeWidth={1.75} />
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="mt-2.5 font-display text-2xl font-semibold tracking-tight text-[#091124] tabular-nums">
                  ₹0
                </div>
                <div className="mt-1.5 text-xs text-[#526077]">No repeat orders yet</div>
              </>
            )}
          </button>

          {/* Segment 3: Cancelled & Loss */}
          <button
            type="button"
            onClick={() => onSelectSmartFilter(isLossActive ? 'all' : 'loss')}
            className={`group text-left p-5 transition-colors cursor-pointer sm:border-r lg:border-r-0 border-[#E5EAF2] ${
              isLossActive ? 'bg-red-50/60' : 'hover:bg-[#F7F9FC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#526077]">Cancelled and loss</span>
              <AlertTriangle size={16} strokeWidth={1.75} className={summary.total_cancelled_orders > 0 ? 'text-red-700' : 'text-[#526077]'} />
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className={`font-display text-2xl font-semibold tracking-tight tabular-nums ${summary.total_cancelled_value > 0 ? 'text-red-800' : 'text-[#091124]'}`}>
                {formatInr(summary.total_cancelled_value)}
              </span>
              <span className="text-xs text-[#526077] tabular-nums">
                {summary.total_cancelled_orders} {summary.total_cancelled_orders === 1 ? 'order' : 'orders'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#526077]">
              <span>{summary.total_cancelled_orders > 0 ? 'Voided or below cost' : 'No losses recorded'}</span>
              <span className={`font-medium ${isLossActive ? 'text-red-800' : 'group-hover:text-[#091124]'}`}>
                {isLossActive ? 'Filtered' : 'Filter'}
              </span>
            </div>
          </button>

          {/* Segment 4: Risk Review */}
          <button
            type="button"
            onClick={() => {
              if (suspicious_orders.length > 0 && onInspectOrderRisk) {
                onInspectOrderRisk(suspicious_orders[0]);
              } else {
                onSelectSmartFilter(isSuspiciousActive ? 'all' : 'suspicious');
              }
            }}
            className={`group text-left p-5 transition-colors cursor-pointer ${
              isSuspiciousActive ? 'bg-[#FFF4ED]/70' : 'hover:bg-[#F7F9FC]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#526077]">Risk checks</span>
              {suspicious_orders.length > 0 ? (
                <ShieldAlert size={16} strokeWidth={1.75} className="text-[#C2410C]" />
              ) : (
                <CheckCircle2 size={16} strokeWidth={1.75} className="text-emerald-700" />
              )}
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className={`font-display text-2xl font-semibold tracking-tight tabular-nums ${suspicious_orders.length > 0 ? 'text-[#9A3412]' : 'text-[#091124]'}`}>
                {suspicious_orders.length}
              </span>
              <span className="text-xs text-[#526077]">
                {suspicious_orders.length === 1 ? 'flagged order' : 'flagged orders'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-[#526077]">
              <span className="truncate pr-2">
                {suspicious_orders.length > 0
                  ? suspicious_orders[0].risk_flags[0] || 'Check before dispatch'
                  : 'All orders look normal'}
              </span>
              <span className={`font-medium shrink-0 ${suspicious_orders.length > 0 ? 'text-[#C2410C]' : 'text-emerald-800'}`}>
                {suspicious_orders.length > 0 ? 'Inspect' : 'Clear'}
              </span>
            </div>
          </button>
        </div>
      </div>

      {activeSmartFilter !== 'all' && (
        <div className="mt-2.5 flex items-center justify-between px-1 text-xs text-[#526077]">
          <span>
            Active filter:{' '}
            <strong className="font-semibold text-[#091124]">
              {activeSmartFilter === 'profitable'
                ? 'Profitable orders'
                : activeSmartFilter === 'loss'
                ? 'Cancelled or negative margin'
                : activeSmartFilter === 'highest_buyers'
                ? 'Top buyers'
                : 'Flagged for risk'}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => onSelectSmartFilter('all')}
            className="font-medium text-[#0052FF] hover:underline cursor-pointer"
          >
            Clear filter
          </button>
        </div>
      )}
    </section>
  );
}

export function AiRiskModal({
  order,
  onClose,
  onCancelOrder,
  merchantStoreName = 'Our Store',
}: {
  order: OrderIntelligence | null;
  onClose: () => void;
  onCancelOrder?: (orderId: string, reason: string) => void;
  merchantStoreName?: string;
}) {
  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  if (!order) return null;

  const isHighRisk = order.risk_score >= 60;
  const cleanPhone = (order.customer_phone || '').replace(/\D/g, '');

  const handleOpenWhatsAppVerification = () => {
    const text = encodeURIComponent(
      `Hello ${order.customer_name}, this is ${merchantStoreName}. We received your order ${formatShortOrderId(order.id)} for ${formatInr(order.total)}. Please confirm your delivery address so we can pack your items.`
    );
    window.open(`https://wa.me/91${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="risk-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#091124]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-[#E5EAF2] shadow-xl max-w-lg w-full overflow-hidden text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 flex items-start justify-between border-b border-[#E5EAF2]">
          <div className="flex items-start gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isHighRisk ? 'bg-red-50 text-red-700' : 'bg-[#FFF4ED] text-[#C2410C]'
              }`}
            >
              <ShieldAlert size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="risk-modal-title" className="font-display text-lg font-semibold text-[#091124]">
                Order risk check
              </h2>
              <p className="text-xs text-[#526077] mt-0.5 tabular-nums">
                <span className="font-mono">{formatShortOrderId(order.id)}</span> · {order.customer_name} · Score {order.risk_score}/100
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close risk check"
            className="w-9 h-9 rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
          <div className="rounded-xl bg-[#F7F9FC] p-4 grid grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-[#526077]">Phone</div>
              <div className="font-medium text-[#091124] font-mono mt-1 truncate">
                {order.customer_phone || 'None'}
              </div>
            </div>
            <div>
              <div className="text-[#526077]">Order total</div>
              <div className="font-semibold text-[#091124] tabular-nums mt-1">
                {formatInr(order.total)}
              </div>
            </div>
            <div>
              <div className="text-[#526077]">Est. margin</div>
              <div
                className={`font-semibold tabular-nums mt-1 ${
                  order.gross_profit != null && order.gross_profit >= 0
                    ? 'text-emerald-800'
                    : 'text-red-700'
                }`}
              >
                {order.gross_profit != null ? `${formatInr(order.gross_profit)} (${order.margin_percent}%)` : '—'}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#091124] mb-2.5">
              Signals found ({order.risk_flags.length})
            </h3>
            {order.risk_flags.length > 0 ? (
              <ul className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2]">
                {order.risk_flags.map((flag, idx) => (
                  <li key={idx} className="py-2.5 text-sm text-[#334155] flex items-start gap-2.5">
                    <AlertTriangle size={15} strokeWidth={1.75} className="text-[#C2410C] shrink-0 mt-0.5" />
                    <span>{flag}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#526077]">No unusual signals found on this order.</p>
            )}
          </div>

          <div className="text-xs text-[#334155] leading-relaxed bg-[#EFF5FF] rounded-xl p-4 space-y-1.5">
            <div className="font-semibold text-[#091124]">Suggested next step</div>
            <p>Message the customer on WhatsApp to confirm their address before packing. For cash on delivery over ₹5,000, request a small UPI token advance.</p>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#F7F9FC] border-t border-[#E5EAF2] flex flex-wrap items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="whatsapp"
            size="default"
            onClick={handleOpenWhatsAppVerification}
            disabled={!cleanPhone}
          >
            <MessageCircle size={16} strokeWidth={1.75} />
            <span>Verify on WhatsApp</span>
          </Button>
          <div className="flex items-center gap-2 ml-auto">
            {onCancelOrder && (
              <Button
                type="button"
                variant="outline"
                size="default"
                className="text-red-700 border-red-200 hover:bg-red-50 hover:border-red-300"
                onClick={() => {
                  onCancelOrder(order.id, 'Flagged by risk check: unverified order');
                  onClose();
                }}
              >
                Cancel order
              </Button>
            )}
            <Button type="button" variant="navy" size="default" onClick={onClose}>
              Done
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TopBuyersModal({
  customers,
  onClose,
  merchantStoreName = 'Our Store',
}: {
  customers: CustomerIntelligence[];
  onClose: () => void;
  merchantStoreName?: string;
}) {
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    if (!searchTerm.trim()) return customers;
    const q = searchTerm.toLowerCase();
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
  }, [customers, searchTerm]);

  const handleSendVipOffer = (cust: CustomerIntelligence) => {
    const cleanPhone = (cust.phone || '').replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hello ${cust.name}, thank you for shopping at ${merchantStoreName}. You have placed ${cust.completed_orders} orders with us totaling ${formatInr(cust.total_spent)}. Let us know if we can help with your next order.`
    );
    window.open(`https://wa.me/91${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="top-buyers-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#091124]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-[#E5EAF2] shadow-xl max-w-2xl w-full overflow-hidden text-left flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 flex items-start justify-between border-b border-[#E5EAF2]">
          <div>
            <h2 id="top-buyers-title" className="font-display text-lg font-semibold text-[#091124]">
              Top buyers
            </h2>
            <p className="text-xs text-[#526077] mt-0.5">
              Ranked by completed lifetime spend directly at your store
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close top buyers"
            className="w-9 h-9 rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-6 py-3.5 border-b border-[#E5EAF2] bg-[#F7F9FC]">
          <div className="relative">
            <Search size={16} strokeWidth={1.75} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#526077]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search buyer name or phone"
              className="w-full h-11 pl-10 pr-4 text-sm rounded-xl border border-[#D5DCE8] bg-white text-[#091124] placeholder:text-[#526077] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
            />
          </div>
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-[#E5EAF2]">
          {filtered.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-[#526077]">
              No matching buyers found.
            </div>
          ) : (
            filtered.map((cust, idx) => (
              <div
                key={cust.id}
                className="px-6 py-4 hover:bg-[#F7F9FC] transition-colors flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-7 text-xs font-mono font-medium text-[#526077] tabular-nums shrink-0">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#091124] text-sm truncate flex items-center gap-2">
                      <span>{cust.name}</span>
                      {idx === 0 && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#FFF4ED] text-[#9A3412] border border-[#FED7AA]">
                          Top spender
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#526077] mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone size={12} strokeWidth={1.75} />
                        {cust.phone || 'No phone'}
                      </span>
                      <span>·</span>
                      <span>{cust.completed_orders} completed</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-sm font-semibold text-[#091124] tabular-nums">
                      {formatInr(cust.total_spent)}
                    </div>
                    <div className="text-xs text-emerald-800 tabular-nums">
                      +{formatInr(cust.total_profit)} est. profit
                    </div>
                  </div>

                  {cust.phone && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => handleSendVipOffer(cust)}
                      aria-label={`Message ${cust.name} on WhatsApp`}
                      title="Send message on WhatsApp"
                    >
                      <MessageCircle size={17} strokeWidth={1.75} className="text-emerald-700" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5EAF2] bg-[#F7F9FC] flex items-center justify-between gap-3">
          <span className="text-xs text-[#526077] tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? 'buyer' : 'buyers'}
          </span>
          <Button type="button" variant="outline" size="default" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
