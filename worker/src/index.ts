import { Hono } from 'hono';
import type { AppEnv, Env } from './types.ts';
import { ordersRouter } from './routes/orders.ts';
import { productsRouter } from './routes/products.ts';
import { paymentsRouter } from './routes/payments.ts';
import { aiRouter } from './routes/ai.ts';
import { domainsRouter } from './routes/domains.ts';

/**
 * Incremental Hono + Zod Worker app (Step 4 migration foundation).
 *
 * `worker/wrangler.toml` still points `main = "index.js"` until auth/JWT middleware
 * and route parity tests are switched over module by module. Unmigrated requests
 * can fall back to the legacy Worker export in `../index.js`.
 */
export function createHonoApp() {
  const app = new Hono<AppEnv>();

  app.use('*', async (c, next) => {
    c.set('requestId', crypto.randomUUID());
    await next();
  });

  app.get('/api/health', (c) =>
    c.json({
      ok: true,
      service: 'ferasetu-worker',
      router: 'hono',
      timestamp: new Date().toISOString(),
    })
  );

  app.route('/api/orders', ordersRouter);
  app.route('/api/products', productsRouter);
  app.route('/api/payment', paymentsRouter);
  app.route('/api/ai', aiRouter);
  app.route('/api/v1/ai', aiRouter);
  app.route('/api/domains', domainsRouter);

  return app;
}

export const app = createHonoApp();

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return app.fetch(request, env, ctx);
  },
};
