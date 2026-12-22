import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  RotateCcw,
  Store,
  Truck,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Button } from '../ui/button';
import { formatInr, formatShortOrderId } from './orderTypes';

interface OrderItem {
  product_id?: string;
  productId?: string;
  name?: string;
  product_name?: string;
  quantity: number;
  price: number;
  is_returnable?: boolean;
  non_returnable?: boolean;
}

interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_type: 'delivery' | 'pickup';
  delivery_fee?: number;
  delivery_fee_minor?: number;
  total: number;
  return_status?: string;
  return_reason?: string;
  items?: OrderItem[];
}

interface ReturnDetailsModalProps {
  isOpen: boolean;
  order: Order | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ReturnDetailsModal({
  isOpen,
  order,
  onClose,
  onSuccess,
}: ReturnDetailsModalProps) {
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newReturnReason, setNewReturnReason] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setShowRejectForm(false);
    setRejectReason('');
    setNewReturnReason('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !order) return null;

  const deliveryFee =
    order.delivery_fee !== undefined
      ? Number(order.delivery_fee)
      : order.delivery_fee_minor
      ? order.delivery_fee_minor / 100
      : order.delivery_type === 'delivery'
      ? 50
      : 0;

  const isDelivery = order.delivery_type === 'delivery';
  const deliveryCourierLoss = isDelivery ? deliveryFee : 0;
  const isReturnRequested = order.return_status === 'requested';
  const isAlreadyProcessed = ['approved', 'rejected'].includes(order.return_status || '');

  const handleApprove = async () => {
    setIsSubmitting(true);
    try {
      await api.post(`/orders/${order.id}/return/approve`, {
        notes: 'Merchant accepted and approved return request',
      });
      toast.success('Return approved');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not approve return');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!rejectReason.trim()) {
      toast.error('Enter a reason for rejecting this return');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post(`/orders/${order.id}/return/reject`, {
        reason: rejectReason.trim(),
      });
      toast.success('Return rejected');
      setShowRejectForm(false);
      setRejectReason('');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not reject return');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInitiateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.post(`/orders/${order.id}/return`, {
        reason: newReturnReason.trim() || 'Merchant recorded return request',
      });
      toast.success('Return recorded');
      setNewReturnReason('');
      onSuccess();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Could not record return');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-modal-title"
      className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-[#091124]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-[#E5EAF2] overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-6 py-5 border-b border-[#E5EAF2] shrink-0">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center shrink-0">
              <RotateCcw size={18} strokeWidth={1.75} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="return-modal-title" className="font-display text-lg font-semibold text-[#091124]">
                  Return review
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#F7F9FC] text-[#334155] border border-[#E5EAF2]">
                  {order.return_status || 'New return'}
                </span>
              </div>
              <p className="text-xs text-[#526077] mt-0.5 font-mono tabular-nums">
                {formatShortOrderId(order.id)} · {order.customer_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close return review"
            className="w-9 h-9 rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {order.return_reason && (
            <div className="space-y-1">
              <div className="text-xs font-medium text-[#526077]">Customer reason</div>
              <p className="text-sm text-[#091124]">{order.return_reason}</p>
            </div>
          )}

          {/* Courier fee loss summary */}
          <div className="p-4 bg-[#F7F9FC] rounded-xl space-y-3 border border-[#E5EAF2]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#091124]">
                <AlertTriangle size={16} strokeWidth={1.75} className={isDelivery ? 'text-[#C2410C]' : 'text-emerald-700'} />
                <span>Courier fee impact</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526077]">
                {isDelivery ? (
                  <>
                    <Truck size={13} strokeWidth={1.75} /> Home delivery
                  </>
                ) : (
                  <>
                    <Store size={13} strokeWidth={1.75} /> Store pickup
                  </>
                )}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1 border-t border-[#E5EAF2]">
              <div>
                <div className="text-xs text-[#526077]">Transit fee</div>
                <div className="text-lg font-semibold text-[#091124] tabular-nums mt-0.5">
                  {formatInr(deliveryFee)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#526077]">Unrecoverable loss</div>
                <div className={`text-lg font-semibold tabular-nums mt-0.5 ${isDelivery ? 'text-red-700' : 'text-emerald-800'}`}>
                  {formatInr(deliveryCourierLoss)}
                </div>
              </div>
            </div>

            <p className="text-xs text-[#526077] leading-relaxed">
              {isDelivery
                ? `A courier was dispatched for this order. The ${formatInr(deliveryFee)} transit fee is non-refundable and counts as a store expense if this return is approved.`
                : 'This order was picked up at the store counter, so there is no courier fee loss.'}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-[#526077]">
              <span className="font-semibold text-[#091124] text-sm">
                Items ({order.items?.length || 0})
              </span>
              <span>Check return eligibility</span>
            </div>

            <div className="divide-y divide-[#E5EAF2] border-y border-[#E5EAF2]">
              {(order.items || []).map((it, idx) => {
                const isNonReturnable =
                  it.is_returnable === false ||
                  it.non_returnable === true ||
                  (it.name || '').toLowerCase().includes('non-returnable');

                return (
                  <div key={idx} className="py-3 flex items-center justify-between text-sm gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[#091124] flex flex-wrap items-center gap-2">
                        <span className="truncate">{it.name || it.product_name}</span>
                        {isNonReturnable && (
                          <span className="px-2 py-0.5 bg-[#FFF4ED] text-[#9A3412] text-xs font-medium rounded-full border border-[#FED7AA]">
                            Non-returnable
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#526077] tabular-nums mt-0.5">
                        {it.quantity} × {formatInr(it.price)}
                      </div>
                    </div>
                    <div className="font-semibold text-[#091124] tabular-nums shrink-0">
                      {formatInr(it.quantity * it.price)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {!isReturnRequested && !isAlreadyProcessed && (
            <form onSubmit={handleInitiateReturn} className="space-y-3 pt-1">
              <label htmlFor="new-return-reason" className="block text-sm font-semibold text-[#091124]">
                Record return
              </label>
              <textarea
                id="new-return-reason"
                rows={2}
                value={newReturnReason}
                onChange={(e) => setNewReturnReason(e.target.value)}
                placeholder="Reason for return, such as damaged or wrong item"
                className="w-full text-sm p-3 rounded-xl border border-[#D5DCE8] bg-white text-[#091124] placeholder:text-[#526077] outline-none focus:ring-2 focus:ring-[#0052FF]/25 focus:border-[#0052FF]"
              />
              <Button type="submit" variant="brand" size="default" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Recording...' : 'Record return request'}
              </Button>
            </form>
          )}

          {showRejectForm && (
            <form onSubmit={handleReject} className="p-4 bg-red-50 border border-red-200 rounded-xl space-y-3">
              <label htmlFor="reject-return-reason" className="block text-sm font-semibold text-red-900">
                Reason for rejection
              </label>
              <textarea
                id="reject-return-reason"
                rows={2}
                autoFocus
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Opened seal, non-returnable item, or past return window"
                className="w-full text-sm p-3 rounded-xl border border-red-200 bg-white outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-500 text-[#091124]"
              />
              <div className="flex gap-2.5">
                <Button
                  type="submit"
                  variant="destructive"
                  size="default"
                  disabled={isSubmitting || !rejectReason.trim()}
                  className="flex-1"
                >
                  {isSubmitting ? 'Rejecting...' : 'Reject return'}
                </Button>
                <Button type="button" variant="outline" size="default" onClick={() => setShowRejectForm(false)}>
                  Back
                </Button>
              </div>
            </form>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5EAF2] bg-[#F7F9FC] flex items-center justify-between gap-2.5 shrink-0">
          {isReturnRequested && !showRejectForm ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="default"
                className="text-red-700 border-red-200 hover:bg-red-50"
                onClick={() => setShowRejectForm(true)}
              >
                <Ban size={16} strokeWidth={1.75} />
                <span>Reject</span>
              </Button>
              <Button
                type="button"
                variant="default"
                size="default"
                disabled={isSubmitting}
                onClick={handleApprove}
                className="flex-1"
              >
                <CheckCircle2 size={16} strokeWidth={1.75} />
                <span>{isSubmitting ? 'Approving...' : 'Approve return'}</span>
              </Button>
            </>
          ) : (
            <Button type="button" variant="outline" size="default" onClick={onClose} className="w-full">
              Close
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
