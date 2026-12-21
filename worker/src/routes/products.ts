import { Hono } from 'hono';
import { z } from 'zod';
import {
  CreateProductInputSchema,
  UpdateProductInputSchema,
} from '../../../packages/contracts/src/product.ts';
import { type AppEnv, getTenantScope, requireMerchant } from '../types.ts';

export const productsRouter = new Hono<AppEnv>();

const ProductIdParamSchema = z.object({
  id: z.string().trim().min(1).max(120),
});

productsRouter.get('/', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const scope = getTenantScope(merchant);
  const query =
    scope.column === 'organization_id'
      ? `SELECT * FROM products WHERE organization_id = ? ORDER BY created_at DESC`
      : `SELECT * FROM products WHERE user_id = ? ORDER BY created_at DESC`;

  const result = await c.env.DB.prepare(query).bind(scope.value).all();
  return c.json({ products: result.results || [] });
});

productsRouter.post('/', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const rawBody = await c.req.json().catch(() => null);
  const parsed = CreateProductInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid product payload', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const data = parsed.data;
  const id = `prod_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const isActive = data.is_active === false || data.is_active === 0 ? 0 : 1;

  await c.env.DB.prepare(
    `INSERT INTO products (
      id, user_id, organization_id, name, description, cost_price,
      price, sale_price, category, stock, stock_quantity,
      image_url, media_key, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      merchant.id,
      merchant.organization_id,
      data.name,
      data.description ?? null,
      data.cost_price ?? null,
      data.price,
      data.sale_price ?? null,
      data.category ?? 'General',
      data.stock_quantity,
      data.stock_quantity,
      data.image_url ?? null,
      data.media_key ?? null,
      isActive,
      now,
      now
    )
    .run();

  return c.json({ id, created: true }, 201);
});

productsRouter.put('/:id', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const param = ProductIdParamSchema.safeParse({ id: c.req.param('id') });
  if (!param.success) return c.json({ error: 'Invalid product id' }, 400);

  const rawBody = await c.req.json().catch(() => null);
  const parsed = UpdateProductInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid product update payload', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const scope = getTenantScope(merchant);
  const data = parsed.data;
  const sets: string[] = ['updated_at = ?'];
  const values: unknown[] = [new Date().toISOString()];

  if (data.name !== undefined) { sets.push('name = ?'); values.push(data.name); }
  if (data.description !== undefined) { sets.push('description = ?'); values.push(data.description); }
  if (data.cost_price !== undefined) { sets.push('cost_price = ?'); values.push(data.cost_price); }
  if (data.price !== undefined) { sets.push('price = ?'); values.push(data.price); }
  if (data.sale_price !== undefined) { sets.push('sale_price = ?'); values.push(data.sale_price); }
  if (data.category !== undefined) { sets.push('category = ?'); values.push(data.category); }
  if (data.stock_quantity !== undefined) {
    sets.push('stock = ?', 'stock_quantity = ?');
    values.push(data.stock_quantity, data.stock_quantity);
  }
  if (data.image_url !== undefined) { sets.push('image_url = ?'); values.push(data.image_url); }
  if (data.media_key !== undefined) { sets.push('media_key = ?'); values.push(data.media_key); }
  if (data.is_active !== undefined) {
    sets.push('is_active = ?');
    values.push(data.is_active === false || data.is_active === 0 ? 0 : 1);
  }

  const whereClause = scope.column === 'organization_id' ? 'id = ? AND organization_id = ?' : 'id = ? AND user_id = ?';
  values.push(param.data.id, scope.value);

  const res = await c.env.DB.prepare(`UPDATE products SET ${sets.join(', ')} WHERE ${whereClause}`)
    .bind(...values)
    .run();

  if (!res.meta?.changes) return c.json({ error: 'Product not found' }, 404);
  return c.json({ id: param.data.id, updated: true });
});

productsRouter.delete('/:id', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const param = ProductIdParamSchema.safeParse({ id: c.req.param('id') });
  if (!param.success) return c.json({ error: 'Invalid product id' }, 400);

  const scope = getTenantScope(merchant);
  const whereClause = scope.column === 'organization_id' ? 'id = ? AND organization_id = ?' : 'id = ? AND user_id = ?';
  const res = await c.env.DB.prepare(`DELETE FROM products WHERE ${whereClause}`)
    .bind(param.data.id, scope.value)
    .run();

  if (!res.meta?.changes) return c.json({ error: 'Product not found' }, 404);
  return c.json({ id: param.data.id, deleted: true });
});
