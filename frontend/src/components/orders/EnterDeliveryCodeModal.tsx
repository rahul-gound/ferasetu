import { useEffect, useState } from 'react';
import { AlertCircle, Key, ShieldCheck, Store, Truck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Button } from '../ui/button';
import { formatInr, formatShortOrderId } from './orderTypes';

interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  delivery_type: 'delivery' | 'pickup';
  delivery_code?: string;
  notes?: string;
  total: number;
}

interface EnterDeliveryCodeModalProps {
  isOpen: boolean;
  order: Order | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function EnterDeliveryCodeModal({
  isOpen,
  order,
  onClose,
  onSuccess,
}: EnterDeliveryCodeModalProps) {
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCode('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen || !order) return null;

  const detectedCode = (
    order.delivery_code ||
    (typeof order.notes === 'string' ? order.notes.match(/Code:\s*([A-Z0-9]+)/i)?.[1] : null) ||
    (typeof order.notes === 'string' ? order.notes.match(/OTP:\s*([0-9]+)/i)?.[1] : null) ||
    ''
  ).trim();

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      toast.error('Enter the delivery verification code');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post(`/orders/${order.id}/verify-otp`, {
        otp: cleanCode,
        code: cleanCode,
        delivery_code: cleanCode,
        deliveryCode: cleanCode,
      });
      toast.success('Delivery verified and locked');
      setCode('');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Invalid code. Check with the customer and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-code-title"
      className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-[#091124]/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-[#E5EAF2] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-6 py-5 border-b border-[#E5EAF2]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FFF4ED] text-[#C2410C] flex items-center justify-center shrink-0">
              <Key size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 id="delivery-code-title" className="font-display text-lg font-semibold text-[#091124]">
                Verify delivery code
              </h2>
              <p className="text-xs text-[#526077] mt-0.5 font-mono tabular-nums">
                {formatShortOrderId(order.id)} · {order.customer_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delivery code dialog"
            className="w-9 h-9 rounded-xl text-[#526077] hover:text-[#091124] hover:bg-[#EFF3F8] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="p-4 bg-[#F7F9FC] rounded-xl flex items-center justify-between text-xs gap-3">
            <div>
              <div className="font-semibold text-[#091124] text-sm">{order.customer_name}</div>
              <div className="text-[#526077] font-mono mt-0.5">{order.customer_phone}</div>
            </div>
            <div className="text-right">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#334155]">
                {order.delivery_type === 'delivery' ? (
                  <>
                    <Truck size={13} strokeWidth={1.75} /> Home delivery
                  </>
                ) : (
                  <>
                    <Store size={13} strokeWidth={1.75} /> Store pickup
                  </>
                )}
              </span>
              <div className="font-semibold text-[#091124] text-sm tabular-nums mt-0.5">
                {formatInr(order.total)}
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-[#EFF5FF] rounded-xl text-xs text-[#0B2A6F] flex items-start gap-2.5 leading-relaxed">
            <AlertCircle size={16} strokeWidth={1.75} className="text-[#0052FF] shrink-0 mt-0.5" />
            <span>
              Ask the customer for the{' '}
              {order.delivery_type === 'delivery' ? 'security code' : 'pickup OTP'} shown on their
              order receipt to lock delivery.
            </span>
          </div>

          <div className="space-y-2">
            <label htmlFor="delivery-code-input" className="block text-xs font-medium text-[#334155]">
              Customer code or OTP
            </label>
            <input
              id="delivery-code-input"
              type="text"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="4B82 or 782190"
              maxLength={12}
              className="w-full h-14 text-center text-2xl font-mono font-semibold tracking-widest px-4 rounded-xl border border-[#D5DCE8] focus:border-[#0052FF] focus:ring-2 focus:ring-[#0052FF]/20 outline-none uppercase transition-colors bg-white text-[#091124] placeholder:text-[#B8C4D6] placeholder:text-base placeholder:tracking-normal"
            />
            {detectedCode && (
              <div className="flex items-center justify-between text-xs pt-0.5">
                <span className="text-[#526077]">Code on order record</span>
                <button
                  type="button"
                  onClick={() => setCode(detectedCode)}
                  className="font-mono font-semibold text-[#0052FF] hover:underline cursor-pointer"
                >
                  Use {detectedCode}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <Button type="button" variant="outline" size="lg" onClick={onClose} className="sm:w-auto">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="default"
              size="lg"
              disabled={isSubmitting || !code.trim()}
              className="flex-1"
            >
              {isSubmitting ? (
                <span>Verifying...</span>
              ) : (
                <>
                  <ShieldCheck size={17} strokeWidth={1.75} />
                  <span>Mark delivered</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
