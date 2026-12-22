import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  FileText,
  Key,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../ui/button';
import { resolveMediaUrl } from '../../utils/media';
import {
  downloadOrderPdf,
  extractDeliveryCode,
  extractPaymentOtp,
  formatInr,
  formatOrderDate,
  formatOrderTime,
  formatShortOrderId,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_STATUS_STYLES,
  type Order,
} from './orderTypes';

interface OrderDetailDrawerProps {
  order: Order | null;
  afterSales: any;
  productMap: Map<string, any>;
  merchantStoreName?: string;
  isUpdating: boolean;
  isCancelPending: boolean;
  isRefundPending: boolean;
  isCreditNotePending: boolean;
  isReturnApprovePending: boolean;
  onClose: () => void;
  onStatusChange: (order: Order, nextStatus: string) => void;
  onOpenCancel: (order: Order) => void;
  onOpenDeliveryCode: (order: Order) => void;
  onOpenReturnReview: (order: Order) => void;
  onOpenInvoice: (order: Order) => void;
  onOpenQr: (order: Order) => void;
  onEmailInvoice: (order: Order) => Promise<void>;
  onApproveReturn: (orderId: string) => void;
  onSubmitRefund: (payload: {
    id: string;
    amountMinor: number;
    reason: string;
    refundMethod: 'original_payment_method' | 'upi' | 'bank_transfer' | 'cash';
    isManual: boolean;
    manualReference?: string;
  }) => void;
  onSubmitCreditNote: (payload: { id: string; reason: string; items: any[] }) => void;
}

export default function OrderDetailDrawer({
  order,
  afterSales,
  productMap,
  merchantStoreName = 'Our Store',
  isUpdating,
  isRefundPending,
  isCreditNotePending,
  isReturnApprovePending,
  onClose,
  onStatusChange,
  onOpenCancel,
  onOpenDeliveryCode,
  onOpenReturnReview,
  onOpenInvoice,
  onOpenQr,
  onEmailInvoice,
  onApproveReturn,
  onSubmitRefund,
  onSubmitCreditNote,
}: OrderDetailDrawerProps) {
  const [copiedId, setCopiedId] = useState(false);
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<
    'original_payment_method' | 'upi' | 'bank_transfer' | 'cash'
  >('original_payment_method');
  const [manualReference, setManualReference] = useState('');

  const [showCreditNoteForm, setShowCreditNoteForm] = useState(false);
  const [creditNoteReason, setCreditNoteReason] = useState('');

  useEffect(() => {
    setShowRefundForm(false);
    setShowCreditNoteForm(false);
    setRefundAmount('');
    setRefundReason('');
    setManualReference('');
    setCreditNoteReason('');
  }, [order?.id]);

  useEffect(() => {
    if (!order) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [order, onClose]);

  if (!order) return null;

  const statusMeta = ORDER_STATUS_STYLES[order.status] || {
    bgClass: 'bg-[#F7F9FC]',
    textClass: 'text-[#334155]',
    borderClass: 'border-[#E5EAF2]',
    dotClass: 'bg-[#526077]',
    label: ORDER_STATUS_LABELS[order.status] || order.status,
  };
  const paymentMeta = PAYMENT_STATUS_STYLES[order.payment_status || 'unpaid'] || PAYMENT_STATUS_STYLES.unpaid;

  const deliveryCode = extractDeliveryCode(order);
  const paymentOtp = extractPaymentOtp(order);
  const hasCodes = Boolean(deliveryCode || paymentOtp || order.payment_otp_hash);

  const totalMinor = afterSales?.financials?.totalMinor ?? order.total * 100;
  const paidMinor =
    afterSales?.financials?.amountPaidMinor ?? (order.payment_status === 'paid' ? order.total * 100 : 0);
  const refundedMinor = afterSales?.financials?.refundedAmountMinor ?? 0;
  const refundableMinor = afterSales?.financials?.remainingRefundableMinor ?? 0;

  const cleanPhone = (order.customer_phone || '').replace(/\D/g, '');
  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(order.id);
      setCopiedId(true);
      toast.success('Order ID copied');
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error('Could not copy order ID');
    }
  };

  const handleWhatsAppCustomer = () => {
    const text = encodeURIComponent(
      `Hello ${order.customer_name}, regarding your order ${formatShortOrderId(order.id)} at ${merchantStoreName} (${formatInr(order.total)}).`
    );
    window.open(`https://wa.me/91${cleanPhone}?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const isLocked = order.status === 'delivered' || order.status === 'cancelled';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-drawer-title"
      className="fixed inset-0 z-[200] flex justify-end bg-[#091124]/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] h-full bg-white border-l border-[#E5EAF2] shadow-2xl flex flex-col text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Drawer Header */}
        <header className="px-6 py-5 border-b border-[#E5EAF2] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="order-drawer-title"
                className="font-mono text-base font-semibold text-[#091124] tabular-nums"
              >
                {formatShortOrderId(order.id)}
              </h2>
              <button
                type="button"
                onClick={handleCopyId}
                aria-label="Copy full order ID"
                className="p-1 rounded-lg text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] transition-colors cursor-pointer"
                title="Copy full order ID"
              >
                {copiedId ? <Check size={14} className="text-emerald-700" /> : <Copy size={14} />}
              </button>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${statusMeta.bgClass} ${statusMeta.textClass} ${statusMeta.borderClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                {statusMeta.label}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-medium ${paymentMeta.bgClass} ${paymentMeta.textClass} ${paymentMeta.borderClass}`}
              >
                {paymentMeta.label}
              </span>
            </div>
            <p className="text-xs text-[#526077] mt-1.5 tabular-nums">
              {formatOrderDate(order.created_at)} at {formatOrderTime(order.created_at)} ·{' '}
              {order.delivery_type === 'delivery' ? 'Home delivery' : 'Store pickup'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="w-10 h-10 rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X size={20} strokeWidth={1.75} />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#E5EAF2]">
          {/* Section: Primary Next Step */}
          <section className="px-6 py-5 space-y-3">
            {order.status === 'pending' && (
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="default"
                  size="default"
                  disabled={isUpdating}
                  onClick={() => onStatusChange(order, 'confirmed')}
                >
                  <CheckCircle2 size={17} strokeWidth={1.75} />
                  <span>Confirm order</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="text-red-700 border-red-200 hover:bg-red-50 hover:border-red-300"
                  disabled={isUpdating}
                  onClick={() => onOpenCancel(order)}
                >
                  <Ban size={17} strokeWidth={1.75} />
                  <span>Cancel order</span>
                </Button>
              </div>
            )}

            {['confirmed', 'preparing', 'out_for_delivery'].includes(order.status) && (
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Button
                  type="button"
                  variant="brand"
                  size="default"
                  className="flex-1"
                  onClick={() => onOpenDeliveryCode(order)}
                >
                  <Key size={17} strokeWidth={1.75} />
                  <span>Verify delivery code</span>
                </Button>
                <select
                  aria-label="Update order status"
                  value={order.status}
                  disabled={isUpdating}
                  onChange={(e) => {
                    if (e.target.value === 'delivered') {
                      onOpenDeliveryCode(order);
                    } else {
                      onStatusChange(order, e.target.value);
                    }
                  }}
                  className="h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm font-medium text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF] cursor-pointer"
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="preparing">Preparing</option>
                  <option value="out_for_delivery">Out for delivery</option>
                  <option value="delivered">Delivered (code)</option>
                </select>
              </div>
            )}

            {order.status === 'delivered' && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={18} strokeWidth={1.75} className="text-emerald-700 shrink-0" />
                  <span>Delivered and locked. Status cannot be changed.</span>
                </div>
              </div>
            )}

            {order.status === 'cancelled' && (
              <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-900 space-y-1">
                <div className="font-semibold flex items-center gap-2">
                  <Ban size={16} strokeWidth={1.75} className="text-red-700" />
                  <span>Cancelled by {order.cancelled_by || 'merchant'}</span>
                </div>
                <p className="text-xs text-red-800">{order.cancellation_reason || 'Order cancelled'}</p>
                {order.cancelled_at && (
                  <p className="text-xs text-red-700 tabular-nums">
                    {formatOrderDate(order.cancelled_at)} at {formatOrderTime(order.cancelled_at)}
                  </p>
                )}
              </div>
            )}

            {/* Quick Document & Payment Actions */}
            <div className="flex flex-wrap gap-2 pt-1">
              {order.status !== 'cancelled' && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[40px]"
                    onClick={() => onOpenQr(order)}
                  >
                    <QrCode size={15} strokeWidth={1.75} className="text-[#EA580C]" />
                    <span>Payment QR</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[40px]"
                    onClick={() => onOpenInvoice(order)}
                  >
                    <Receipt size={15} strokeWidth={1.75} />
                    <span>Invoice</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[40px]"
                    onClick={() =>
                      downloadOrderPdf(
                        `/orders/${order.id}/invoice/pdf`,
                        `invoice-${order.invoice_number || order.id.slice(-8)}.pdf`
                      )
                    }
                  >
                    <Download size={15} strokeWidth={1.75} />
                    <span>PDF</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[40px]"
                    onClick={() => onEmailInvoice(order)}
                  >
                    <Mail size={15} strokeWidth={1.75} />
                    <span>Email</span>
                  </Button>
                  {order.status === 'delivered' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[40px]"
                      onClick={() => onOpenReturnReview(order)}
                    >
                      <RotateCcw size={15} strokeWidth={1.75} />
                      <span>{order.return_status && order.return_status !== 'none' ? 'Review return' : 'Record return'}</span>
                    </Button>
                  )}
                  {!isLocked && order.status !== 'pending' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-[40px] text-red-700 hover:bg-red-50 hover:text-red-800"
                      onClick={() => onOpenCancel(order)}
                    >
                      <Ban size={15} strokeWidth={1.75} />
                      <span>Cancel</span>
                    </Button>
                  )}
                </>
              )}

              {refundableMinor > 0 && !afterSales?.financials?.isUnpaidCod && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="min-h-[40px]"
                  onClick={() => {
                    setRefundAmount((refundableMinor / 100).toString());
                    setShowRefundForm((prev) => !prev);
                    setShowCreditNoteForm(false);
                  }}
                >
                  <DollarSign size={15} strokeWidth={1.75} />
                  <span>Issue refund</span>
                </Button>
              )}

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-[40px]"
                onClick={() => {
                  setShowCreditNoteForm((prev) => !prev);
                  setShowRefundForm(false);
                }}
              >
                <FileText size={15} strokeWidth={1.75} />
                <span>Credit note</span>
              </Button>
            </div>

            {/* Inline Refund Form */}
            {showRefundForm && (
              <div className="rounded-xl bg-[#F7F9FC] p-4 space-y-3 border border-[#E5EAF2]">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-[#091124]">Issue refund</h4>
                  <span className="text-xs text-[#526077] tabular-nums">
                    Max {formatInr(refundableMinor / 100)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="drawer-refund-amount" className="block text-xs font-medium text-[#334155] mb-1">
                      Amount (₹)
                    </label>
                    <input
                      id="drawer-refund-amount"
                      type="number"
                      step="0.01"
                      max={refundableMinor / 100}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      placeholder="250"
                      className="w-full h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm text-[#091124] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="drawer-refund-method" className="block text-xs font-medium text-[#334155] mb-1">
                      Method
                    </label>
                    <select
                      id="drawer-refund-method"
                      value={refundMethod}
                      onChange={(e) => setRefundMethod(e.target.value as any)}
                      className="w-full h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
                    >
                      {order.payment_method === 'online' && (
                        <option value="original_payment_method">Original gateway</option>
                      )}
                      <option value="upi">Manual UPI</option>
                      <option value="bank_transfer">Bank transfer (NEFT/IMPS)</option>
                      <option value="cash">Cash</option>
                    </select>
                  </div>
                </div>
                {refundMethod !== 'original_payment_method' && (
                  <div>
                    <label htmlFor="drawer-refund-ref" className="block text-xs font-medium text-[#334155] mb-1">
                      UTR or reference (optional)
                    </label>
                    <input
                      id="drawer-refund-ref"
                      type="text"
                      value={manualReference}
                      onChange={(e) => setManualReference(e.target.value)}
                      placeholder="UPI reference or bank UTR"
                      className="w-full h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm font-mono text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
                    />
                    <p className="text-xs text-[#526077] mt-1">
                      Send the transfer in your UPI or bank app. FeraSetu logs the record.
                    </p>
                  </div>
                )}
                <div>
                  <label htmlFor="drawer-refund-reason" className="block text-xs font-medium text-[#334155] mb-1">
                    Reason
                  </label>
                  <input
                    id="drawer-refund-reason"
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Defective item, customer return, cancelled"
                    className="w-full h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="min-h-[40px]"
                    disabled={isRefundPending}
                    onClick={() => {
                      const amt = parseFloat(refundAmount);
                      if (!amt || amt <= 0) return toast.error('Enter a valid refund amount');
                      onSubmitRefund({
                        id: order.id,
                        amountMinor: Math.round(amt * 100),
                        reason: refundReason || 'Merchant issued refund',
                        refundMethod,
                        isManual: refundMethod !== 'original_payment_method',
                        manualReference,
                      });
                    }}
                  >
                    {isRefundPending ? 'Saving...' : 'Confirm refund'}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="min-h-[40px]" onClick={() => setShowRefundForm(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* Inline Credit Note Form */}
            {showCreditNoteForm && (
              <div className="rounded-xl bg-[#F7F9FC] p-4 space-y-3 border border-[#E5EAF2]">
                <div>
                  <h4 className="text-sm font-semibold text-[#091124]">Issue credit note</h4>
                  <p className="text-xs text-[#526077] mt-0.5">
                    Invoices cannot be edited. Use a credit note to record adjustments or returned goods.
                  </p>
                </div>
                <input
                  type="text"
                  value={creditNoteReason}
                  onChange={(e) => setCreditNoteReason(e.target.value)}
                  placeholder="Reason for credit note"
                  aria-label="Reason for credit note"
                  className="w-full h-11 px-3 rounded-xl border border-[#D5DCE8] bg-white text-sm text-[#091124] focus:outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="min-h-[40px]"
                    disabled={isCreditNotePending}
                    onClick={() => {
                      const items = (order.items || []).map((it) => ({
                        name: it.product_name || it.name,
                        quantity: it.quantity,
                        unitPriceMinor: it.unitPriceMinor || Math.round((it.price || 0) * 100),
                        totalMinor: it.totalMinor || Math.round((it.price || 0) * (it.quantity || 1) * 100),
                        reason: creditNoteReason,
                      }));
                      onSubmitCreditNote({
                        id: order.id,
                        reason: creditNoteReason || 'Goods returned or adjustment',
                        items,
                      });
                    }}
                  >
                    {isCreditNotePending ? 'Issuing...' : 'Issue credit note'}
                  </Button>
                  <Button type="button" variant="ghost" size="sm" className="min-h-[40px]" onClick={() => setShowCreditNoteForm(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* Section: Return Request */}
          {order.return_status && order.return_status !== 'none' && (
            <section className="px-6 py-5 space-y-3 bg-amber-50/40">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#091124] flex items-center gap-2">
                  <RotateCcw size={16} strokeWidth={1.75} className="text-amber-700" />
                  <span>Return {order.return_status}</span>
                </h3>
                <span className="text-xs font-medium text-[#526077]">
                  {order.delivery_type === 'delivery'
                    ? `Courier fee loss: ${formatInr(order.delivery_fee || 50)}`
                    : 'Zero courier loss (pickup)'}
                </span>
              </div>
              {order.return_reason && (
                <p className="text-sm text-[#334155]">{order.return_reason}</p>
              )}
              {order.return_status === 'requested' && (
                <div className="flex items-center gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="flex-1 min-h-[42px]"
                    disabled={isReturnApprovePending}
                    onClick={() => onApproveReturn(order.id)}
                  >
                    <Check size={15} strokeWidth={1.75} />
                    <span>Approve return</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 min-h-[42px] text-red-700 border-red-200 hover:bg-red-50"
                    onClick={() => onOpenReturnReview(order)}
                  >
                    <Ban size={15} strokeWidth={1.75} />
                    <span>Review or reject</span>
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* Section: Customer & Fulfillment */}
          <section className="px-6 py-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#091124]">Customer</h3>
              {cleanPhone && (
                <button
                  type="button"
                  onClick={handleWhatsAppCustomer}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 hover:text-emerald-900 cursor-pointer"
                >
                  <MessageCircle size={14} strokeWidth={1.75} />
                  <span>Message on WhatsApp</span>
                </button>
              )}
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="font-medium text-[#091124]">{order.customer_name}</div>
              <div className="flex items-center gap-2 text-[#526077] font-mono text-xs">
                <Phone size={13} strokeWidth={1.75} />
                <span>{order.customer_phone || 'No phone provided'}</span>
              </div>
              {order.customer_address && (
                <div className="flex items-start gap-2 text-[#526077] text-xs leading-relaxed">
                  <MapPin size={13} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                  <span>{order.customer_address}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-xs text-[#526077] pt-1">
                {order.delivery_type === 'delivery' ? (
                  <>
                    <Truck size={13} strokeWidth={1.75} />
                    <span>Home delivery</span>
                  </>
                ) : (
                  <>
                    <Store size={13} strokeWidth={1.75} />
                    <span>Store pickup</span>
                  </>
                )}
              </div>
            </div>

            {hasCodes && (
              <div className="mt-3 pt-3 border-t border-[#E5EAF2] flex items-center justify-between gap-4">
                <div className="flex items-center gap-6">
                  <div>
                    <div className="text-xs text-[#526077]">Delivery code</div>
                    <div className="font-mono text-base font-semibold text-[#0052FF] tracking-wider mt-0.5">
                      {deliveryCode || '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#526077]">Payment OTP</div>
                    <div className="font-mono text-sm font-medium text-[#091124] mt-1">
                      {paymentOtp || (order.payment_otp_hash ? 'Active' : '—')}
                    </div>
                  </div>
                </div>
                {!isLocked && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => onOpenDeliveryCode(order)}>
                    Enter code
                  </Button>
                )}
              </div>
            )}
          </section>

          {/* Section: Line Items */}
          <section className="px-6 py-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#091124]">
                Items ({order.items?.length || 0})
              </h3>
              <span className="text-xs text-[#526077] tabular-nums">
                {order.items_count || order.items?.length || 0} units
              </span>
            </div>
            <div className="divide-y divide-[#E5EAF2]">
              {(order.items || []).map((item, idx) => {
                const matchP = productMap.get(item.product_id || item.productId || '');
                const rawThumb =
                  item.image_url || item.image || item.media_key || matchP?.image_url || matchP?.media_key || matchP?.image;
                const thumbUrl = resolveMediaUrl(rawThumb);
                const label = item.product_name || item.name || 'Item';
                return (
                  <div key={idx} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] overflow-hidden flex items-center justify-center shrink-0">
                        {thumbUrl ? (
                          <img src={thumbUrl} alt={label} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-mono font-medium text-[#526077]">
                            {label[0]?.toUpperCase() || 'P'}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#091124] truncate">{label}</div>
                        <div className="text-xs text-[#526077] tabular-nums">
                          {item.quantity} × {formatInr(item.price)}
                        </div>
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-[#091124] tabular-nums shrink-0">
                      {formatInr(item.quantity * item.price)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section: Financials & Reconciliation */}
          <section className="px-6 py-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#091124]">Payment summary</h3>
              <span className="text-xs text-[#526077]">
                {order.payment_method ? order.payment_method.toUpperCase() : 'Direct UPI or cash'}
              </span>
            </div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#526077]">Order total</dt>
                <dd className="font-semibold text-[#091124] tabular-nums">{formatInr(totalMinor / 100)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#526077]">Amount paid</dt>
                <dd className="font-medium text-emerald-800 tabular-nums">{formatInr(paidMinor / 100)}</dd>
              </div>
              {refundedMinor > 0 && (
                <div className="flex justify-between">
                  <dt className="text-[#526077]">Refunded</dt>
                  <dd className="font-medium text-red-700 tabular-nums">-{formatInr(refundedMinor / 100)}</dd>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[#E5EAF2]">
                <dt className="text-[#526077]">Remaining refundable</dt>
                <dd className="font-semibold text-[#0052FF] tabular-nums">{formatInr(refundableMinor / 100)}</dd>
              </div>
            </dl>
            {afterSales?.financials?.isUnpaidCod && (
              <p className="text-xs text-[#526077]">No payment was collected for this cash-on-delivery order.</p>
            )}
          </section>

          {/* Section: Refunds History */}
          {afterSales?.refunds && afterSales.refunds.length > 0 && (
            <section className="px-6 py-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#091124]">
                Refund history ({afterSales.refunds.length})
              </h3>
              <ul className="divide-y divide-[#E5EAF2]">
                {afterSales.refunds.map((ref: any) => (
                  <li key={ref.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-medium text-[#091124]">{ref.refund_number}</span>
                      <span className="font-medium text-[#526077]">{ref.status}</span>
                    </div>
                    <div className="flex items-center justify-between text-[#526077] tabular-nums">
                      <span>{formatInr(ref.amount_minor / 100)} · {ref.refund_method}</span>
                      <span>{formatOrderDate(ref.created_at)}</span>
                    </div>
                    {ref.manual_reference && (
                      <div className="font-mono text-[#0052FF]">Ref: {ref.manual_reference}</div>
                    )}
                    {ref.error_message && (
                      <div className="text-red-700">{ref.error_message}</div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Section: Credit Notes History */}
          {afterSales?.creditNotes && afterSales.creditNotes.length > 0 && (
            <section className="px-6 py-5 space-y-2.5">
              <h3 className="text-sm font-semibold text-[#091124]">
                Credit notes ({afterSales.creditNotes.length})
              </h3>
              <ul className="divide-y divide-[#E5EAF2]">
                {afterSales.creditNotes.map((cn: any) => (
                  <li key={cn.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-medium text-[#091124]">{cn.credit_note_number}</span>
                      <button
                        type="button"
                        onClick={() =>
                          downloadOrderPdf(
                            `/orders/${order.id}/credit-notes/${cn.id}/pdf`,
                            `credit-note-${cn.credit_note_number}.pdf`
                          )
                        }
                        className="inline-flex items-center gap-1 font-medium text-[#0052FF] hover:underline cursor-pointer"
                      >
                        <Download size={12} /> PDF
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[#526077] tabular-nums">
                      <span>Credit {formatInr(cn.total_credit_minor / 100)}</span>
                      <span>{formatOrderDate(cn.issued_at || cn.created_at)}</span>
                    </div>
                    {cn.reason && <div className="text-[#526077]">{cn.reason}</div>}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Section: Customer Notes */}
          {order.notes && (
            <section className="px-6 py-5 space-y-1.5">
              <h3 className="text-sm font-semibold text-[#091124]">Order notes</h3>
              <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">{order.notes}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
