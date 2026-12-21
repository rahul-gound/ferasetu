import { Hono } from 'hono';
import { z } from 'zod';
import {
  CreateOrderInputSchema,
  UpdateOrderStatusInputSchema,
} from '../../../packages/contracts/src/order.ts';
import { type AppEnv, getTenantScope, requireMerchant } from '../types.ts';

export const ordersRouter = new Hono<AppEnv>();

const OrderIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

ordersRouter.get('/', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const scope = getTenantScope(merchant);
  const query =
    scope.column === 'organization_id'
      ? `SELECT * FROM orders WHERE organization_id = ? ORDER BY created_at DESC LIMIT 200`
      : `SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 200`;

  const result = await c.env.DB.prepare(query).bind(scope.value).all();
  const orders = (result.results || []).map((row) => {
    let items: unknown[] = [];
    try {
      items = typeof row.items === 'string' ? JSON.parse(row.items) : [];
    } catch {
      items = [];
    }
    return { ...row, items };
  });

  return c.json({ orders });
});

ordersRouter.post('/', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const rawBody = await c.req.json().catch(() => null);
  const parsed = CreateOrderInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid order payload', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const data = parsed.data;
  const computedSubtotal = data.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const subtotal = data.subtotal ?? computedSubtotal;
  const deliveryFee = data.delivery_fee ?? 0;
  const total = data.total ?? subtotal + deliveryFee;
  const id = `ord_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO orders (
      id, user_id, organization_id, customer_name, customer_email, customer_phone,
      delivery_address, delivery_type, status, payment_status, items,
      subtotal, delivery_fee, total, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'unpaid', ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      merchant.id,
      merchant.organization_id,
      data.customer_name,
      data.customer_email || null,
      data.customer_phone ?? null,
      data.delivery_address ?? null,
      data.delivery_type,
      JSON.stringify(data.items),
      subtotal,
      deliveryFee,
      total,
      data.notes ?? null,
      now,
      now
    )
    .run();

  return c.json({ id, status: 'pending', total, created: true }, 201);
});

ordersRouter.patch('/:id', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const param = OrderIdParamSchema.safeParse({ id: c.req.param('id') });
  if (!param.success) return c.json({ error: 'Invalid order id' }, 400);

  const rawBody = await c.req.json().catch(() => null);
  const parsed = UpdateOrderStatusInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid order update payload', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const scope = getTenantScope(merchant);
  const sets: string[] = ['updated_at = ?'];
  const values: unknown[] = [new Date().toISOString()];

  if (parsed.data.status !== undefined) {
    sets.push('status = ?');
    values.push(parsed.data.status);
  }
  if (parsed.data.payment_status !== undefined) {
    sets.push('payment_status = ?');
    values.push(parsed.data.payment_status);
  }
  if (parsed.data.notes !== undefined) {
    sets.push('notes = ?');
    values.push(parsed.data.notes);
  }

  const whereClause =
    scope.column === 'organization_id' ? 'id = ? AND organization_id = ?' : 'id = ? AND user_id = ?';
  values.push(param.data.id, scope.value);

  const res = await c.env.DB.prepare(`UPDATE orders SET ${sets.join(', ')} WHERE ${whereClause}`)
    .bind(...values)
    .run();

  if (!res.meta?.changes) return c.json({ error: 'Order not found' }, 404);
  return c.json({ id: param.data.id, updated: true });
});
