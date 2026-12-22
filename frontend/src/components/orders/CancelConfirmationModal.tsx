import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, ArrowLeft, Ban, Loader2, X } from 'lucide-react';
import { Button } from '../ui/button';
import { formatInr, formatShortOrderId } from './orderTypes';

export interface CancelOrderTarget {
  id: string;
  customer_name?: string;
  customer_phone?: string;
  total?: number;
  currency?: string;
  items_count?: number;
  items?: any[];
}

interface CancelConfirmationModalProps {
  isOpen: boolean;
  order: CancelOrderTarget | null;
  onClose: () => void;
  onProceed: (reason?: string) => Promise<void> | void;
  isSubmitting?: boolean;
}

export default function CancelConfirmationModal({
  isOpen,
  order,
  onClose,
  onProceed,
  isSubmitting = false,
}: CancelConfirmationModalProps) {
  const [reason, setReason] = useState('');
  const backButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      const timer = setTimeout(() => {
        backButtonRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !order) return null;

  const orderShortId = formatShortOrderId(order.id);
  const itemCount = order.items_count || order.items?.length || 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    onProceed(reason.trim());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-order-modal-title"
      aria-describedby="cancel-order-modal-description"
      className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-[#091124]/50 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-[#E5EAF2] overflow-hidden flex flex-col">
        <div className="flex items-start justify-between px-6 py-5 border-b border-[#E5EAF2]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-700 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="cancel-order-modal-title"
                className="font-display text-lg font-semibold text-[#091124] leading-tight"
              >
                Cancel order
              </h2>
              <p className="text-xs font-mono text-[#526077] mt-0.5 tabular-nums">
                {orderShortId} {order.customer_name ? `· ${order.customer_name}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-9 h-9 rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer"
            aria-label="Close"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-4 rounded-xl bg-red-50 border border-red-200/80 flex items-start gap-2.5">
            <Ban size={17} strokeWidth={1.75} className="text-red-700 mt-0.5 shrink-0" />
            <div className="space-y-1">
              <p
                id="cancel-order-modal-description"
                className="text-sm font-semibold text-red-900"
              >
                Cancelling an order cannot be undone
              </p>
              <p className="text-xs text-red-800 leading-relaxed">
                This order will stay locked as cancelled, its invoice will be voided, and items will not be dispatched.
              </p>
            </div>
          </div>

          <div className="p-4 bg-[#F7F9FC] rounded-xl grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[#526077] block">Customer</span>
              <span className="font-semibold text-[#091124] truncate block mt-1">
                {order.customer_name || 'Guest'}
              </span>
              {order.customer_phone && (
                <span className="text-[#526077] font-mono block mt-0.5">
                  {order.customer_phone}
                </span>
              )}
            </div>
            <div className="text-right">
              <span className="text-[#526077] block">Order value</span>
              {order.total !== undefined && (
                <span className="font-semibold text-[#091124] text-sm tabular-nums block mt-1">
                  {formatInr(order.total)}
                </span>
              )}
              <span className="text-[#526077] tabular-nums block mt-0.5">
                {itemCount} {itemCount === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="cancellation-reason"
              className="block text-xs font-medium text-[#334155] mb-1.5"
            >
              Reason for cancellation <span className="text-[#526077]">(optional)</span>
            </label>
            <input
              id="cancellation-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={isSubmitting}
              placeholder="Customer requested, out of stock, or unreachable"
              className="w-full h-11 px-3.5 text-sm text-[#091124] bg-white border border-[#D5DCE8] rounded-xl placeholder:text-[#526077] focus:outline-none focus:ring-2 focus:ring-red-500/25 focus:border-red-500 transition-colors disabled:bg-[#F7F9FC] disabled:opacity-60"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-center gap-2.5">
            <Button
              ref={backButtonRef}
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
              disabled={isSubmitting}
              className="w-full sm:flex-1"
            >
              <ArrowLeft size={17} strokeWidth={1.75} />
              <span>Keep order</span>
            </Button>

            <Button
              type="submit"
              variant="destructive"
              size="lg"
              disabled={isSubmitting}
              className="w-full sm:flex-1"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={17} strokeWidth={1.75} className="animate-spin" />
                  <span>Cancelling...</span>
                </>
              ) : (
                <>
                  <Ban size={17} strokeWidth={1.75} />
                  <span>Cancel order</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
