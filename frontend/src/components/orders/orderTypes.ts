import toast from 'react-hot-toast';
import api from '../../services/api';

export interface OrderItem {
  product_id?: string;
  productId?: string;
  product_name?: string;
  name?: string;
  quantity: number;
  price: number;
  unitPriceMinor?: number;
  totalMinor?: number;
  image?: string;
  image_url?: string;
  media_key?: string;
  is_returnable?: boolean;
  non_returnable?: boolean;
}

export interface Order {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  customer_address?: string;
  items: OrderItem[];
  items_count: number;
  total: number;
  currency?: string;
  subtotal?: number;
  delivery_fee?: number;
  total_minor?: number;
  subtotal_minor?: number;
  delivery_fee_minor?: number;
  amount_paid_minor?: number;
  refunded_amount_minor?: number;
  refundable_amount_minor?: number;
  delivery_type: 'delivery' | 'pickup';
  status: string;
  payment_status?: string;
  payment_method?: string;
  provider_payment_id?: string;
  cancellation_status?: string;
  cancellation_reason?: string;
  cancelled_at?: string;
  cancelled_by?: string;
  return_status?: string;
  return_reason?: string;
  invoice_number?: string;
  tracking_token?: string;
  delivery_code?: string;
  payment_otp_hash?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export type OrderStatusKey =
  | 'all'
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returns';

export const ORDER_STATUS_TABS: OrderStatusKey[] = [
  'all',
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'returns',
];

export const ORDER_STATUS_LABELS: Record<string, string> = {
  all: 'All',
  pending: 'Pending',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returns: 'Returns',
};

export interface StatusStyle {
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  label: string;
}

export const ORDER_STATUS_STYLES: Record<string, StatusStyle> = {
  pending: {
    bgClass: 'bg-[#FFF4ED]',
    textClass: 'text-[#9A3412]',
    borderClass: 'border-[#FED7AA]',
    dotClass: 'bg-[#EA580C]',
    label: 'Pending',
  },
  confirmed: {
    bgClass: 'bg-[#EFF5FF]',
    textClass: 'text-[#0033A8]',
    borderClass: 'border-[#BFDBFE]',
    dotClass: 'bg-[#0052FF]',
    label: 'Confirmed',
  },
  preparing: {
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-900',
    borderClass: 'border-sky-200',
    dotClass: 'bg-sky-600',
    label: 'Preparing',
  },
  out_for_delivery: {
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-900',
    borderClass: 'border-cyan-200',
    dotClass: 'bg-cyan-600',
    label: 'Out for delivery',
  },
  delivered: {
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-900',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
    label: 'Delivered',
  },
  cancelled: {
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    dotClass: 'bg-red-600',
    label: 'Cancelled',
  },
  returns: {
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-900',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-600',
    label: 'Returns',
  },
};

export const PAYMENT_STATUS_STYLES: Record<string, StatusStyle> = {
  paid: {
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
    label: 'Paid',
  },
  unpaid: {
    bgClass: 'bg-red-50',
    textClass: 'text-red-800',
    borderClass: 'border-red-200',
    dotClass: 'bg-red-600',
    label: 'Unpaid',
  },
  pay_later: {
    bgClass: 'bg-[#FFF4ED]',
    textClass: 'text-[#9A3412]',
    borderClass: 'border-[#FED7AA]',
    dotClass: 'bg-[#EA580C]',
    label: 'Pay later',
  },
};

export function formatInr(amount: number): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function formatOrderTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function formatShortOrderId(id: string): string {
  if (!id) return '—';
  return `#${id.slice(-6).toUpperCase()}`;
}

export function extractDeliveryCode(order: Pick<Order, 'delivery_code' | 'notes'>): string {
  if (order.delivery_code) return order.delivery_code.trim();
  if (typeof order.notes === 'string') {
    const match = order.notes.match(/Code:\s*([A-Z0-9]+)/i);
    if (match?.[1]) return match[1].trim();
  }
  return '';
}

export function extractPaymentOtp(order: Pick<Order, 'notes'>): string {
  if (typeof order.notes === 'string') {
    const match = order.notes.match(/OTP:\s*([0-9]+)/i);
    if (match?.[1]) return match[1].trim();
  }
  return '';
}

export async function downloadOrderPdf(url: string, filename: string): Promise<void> {
  try {
    const res = await api.get(url, { responseType: 'blob' });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
    toast.success('PDF downloaded');
  } catch {
    toast.error('Could not download PDF');
  }
}
