import { Hono } from 'hono';
import { z } from 'zod';
import { PlanIdSchema } from '../../../packages/contracts/src/plan.ts';
import { type AppEnv, requireMerchant } from '../types.ts';

export const paymentsRouter = new Hono<AppEnv>();

export const InitializePaymentSchema = z.object({
  plan: PlanIdSchema.optional(),
  billing_cycle: z.enum(['monthly', 'yearly']).default('monthly'),
  provider: z.enum(['razorpay', 'cashfree']).default('razorpay'),
});

export const VerifyPaymentSchema = z.object({
  transaction_id: z.string().trim().min(1).max(160),
  razorpay_order_id: z.string().trim().min(1).max(160).optional(),
  razorpay_payment_id: z.string().trim().min(1).max(160).optional(),
  razorpay_signature: z.string().trim().min(1).max(256).optional(),
  cashfree_order_id: z.string().trim().min(1).max(160).optional(),
  provider: z.enum(['razorpay', 'cashfree']).default('razorpay'),
});

paymentsRouter.get('/history', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const result = await c.env.DB.prepare(
    `SELECT id, plan, amount, currency, status, provider, created_at
     FROM transactions
     WHERE user_id = ?
     ORDER BY created_at DESC
     LIMIT 100`
  )
    .bind(merchant.id)
    .all();

  return c.json({ transactions: result.results || [] });
});

paymentsRouter.post('/initialize', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const rawBody = await c.req.json().catch(() => null);
  const parsed = InitializePaymentSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid payment initialization payload', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  // Forward validated request to legacy authoritative pricing/Cashfree handler until cutover.
  return c.json(
    {
      error: 'Payment initialization route pending cutover to Hono handler',
      validated: true,
    },
    501
  );
});
