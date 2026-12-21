import { z } from 'zod';

export const OrderStatusSchema = z.enum([
  'pending',
  'confirmed',
  'packed',
  'preparing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'refunded',
]);
export type OrderStatus = z.infer<typeof OrderStatusSchema>;

export const PaymentStatusSchema = z.enum([
  'unpaid',
  'pending',
  'paid',
  'partially_refunded',
  'refunded',
  'failed',
]);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const DeliveryTypeSchema = z.enum(['delivery', 'pickup']);
export type DeliveryType = z.infer<typeof DeliveryTypeSchema>;

export const OrderItemSchema = z.object({
  product_id: z.string().optional(),
  productId: z.string().optional(),
  variant_id: z.string().optional(),
  name: z.string().min(1),
  quantity: z.number().int().positive(),
  price: z.number().nonnegative(),
  total: z.number().nonnegative().optional(),
  image_url: z.string().optional(),
});
export type OrderItem = z.infer<typeof OrderItemSchema>;

export const OrderSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().optional(),
  organization_id: z.string().nullable().optional(),
  customer_name: z.string().min(1),
  customer_email: z.string().nullable().optional(),
  customer_phone: z.string().nullable().optional(),
  customer_address: z.string().nullable().optional(),
  delivery_address: z.string().nullable().optional(),
  delivery_type: DeliveryTypeSchema.default('pickup'),
  status: z.string().default('pending'),
  payment_status: z.string().default('unpaid'),
  payment_method: z.string().optional(),
  provider_payment_id: z.string().optional(),
  items: z.array(OrderItemSchema).default([]),
  items_count: z.number().int().nonnegative().optional(),
  subtotal: z.number().nonnegative().default(0),
  delivery_fee: z.number().nonnegative().default(0),
  total: z.number().nonnegative().default(0),
  currency: z.string().default('INR'),
  subtotal_minor: z.number().int().nonnegative().optional(),
  delivery_fee_minor: z.number().int().nonnegative().optional(),
  total_minor: z.number().int().nonnegative().optional(),
  amount_paid_minor: z.number().int().nonnegative().optional(),
  refunded_amount_minor: z.number().int().nonnegative().optional(),
  refundable_amount_minor: z.number().int().nonnegative().optional(),
  cancellation_status: z.string().optional(),
  cancellation_reason: z.string().optional(),
  cancelled_at: z.string().optional(),
  cancelled_by: z.string().optional(),
  return_status: z.string().optional(),
  return_reason: z.string().optional(),
  invoice_number: z.string().nullable().optional(),
  tracking_token: z.string().optional(),
  delivery_code: z.string().nullable().optional(),
  payment_otp_hash: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
});
export type Order = z.infer<typeof OrderSchema>;

export const CreateOrderInputSchema = z.object({
  customer_name: z.string().trim().min(1, 'Customer name is required').max(150),
  customer_email: z.string().email().optional().or(z.literal('')),
  customer_phone: z.string().max(30).optional(),
  delivery_address: z.string().max(1000).optional(),
  delivery_type: DeliveryTypeSchema.default('pickup'),
  payment_method: z.string().max(50).optional(),
  items: z.array(OrderItemSchema).min(1, 'At least one item is required'),
  subtotal: z.coerce.number().nonnegative().optional(),
  delivery_fee: z.coerce.number().nonnegative().default(0),
  total: z.coerce.number().nonnegative().optional(),
  notes: z.string().max(1000).optional(),
});
export type CreateOrderInput = z.infer<typeof CreateOrderInputSchema>;

export const UpdateOrderStatusInputSchema = z.object({
  status: OrderStatusSchema.optional(),
  payment_status: PaymentStatusSchema.optional(),
  notes: z.string().max(1000).optional(),
});
export type UpdateOrderStatusInput = z.infer<typeof UpdateOrderStatusInputSchema>;
