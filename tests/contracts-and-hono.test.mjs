import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PlanDefinitionSchema,
  UserSchema,
  ProductSchema,
  CreateProductInputSchema,
  OrderSchema,
  CreateOrderInputSchema,
  WebsiteSchema,
  normalizePlanId,
} from '../packages/contracts/src/index.ts';
import { createHonoApp } from '../worker/src/index.ts';
import { STOREFRONT_CNAME_TARGET } from '../worker/src/routes/domains.ts';

test('contracts: normalizePlanId handles legacy aliases consistently', () => {
  assert.equal(normalizePlanId('growth'), 'business');
  assert.equal(normalizePlanId('basic'), 'starter');
  assert.equal(normalizePlanId('premium'), 'pro');
  assert.equal(normalizePlanId('beta'), 'free');
  assert.equal(normalizePlanId(undefined), 'free');
});

test('contracts: Plan, User, Product, Order, and Website schemas validate canonical payloads', () => {
  const plan = PlanDefinitionSchema.parse({
    id: 'pro',
    displayName: 'Pro',
    tagline: 'Run and grow your retail business.',
    outcome: 'Expand your catalog.',
    price: { monthly: 399, yearly: 3990, yearlyPerMonth: 332.5 },
    limits: {
      products: 500,
      aiCreditsPerMonth: 200,
      storageBytes: 1024 * 1024 * 1024,
      customDomain: true,
      advancedAnalytics: true,
      staffAccounts: 2,
      removeBranding: true,
      prioritySupport: true,
    },
    features: [{ label: 'Up to 500 products', included: true }],
    ctaText: 'Get Pro',
    ctaHref: '/register?plan=pro',
  });
  assert.equal(plan.id, 'pro');

  const user = UserSchema.parse({
    id: 'usr_1',
    email: 'owner@example.com',
    name: 'Asha',
    is_verified: true,
    plan: 'growth',
    subdomain: 'asha-mart',
  });
  assert.equal(user.preferred_language, 'en');

  const prodInput = CreateProductInputSchema.parse({ name: 'Basmati Rice', price: '499', stock_quantity: '20' });
  assert.equal(prodInput.price, 499);
  assert.equal(prodInput.stock_quantity, 20);

  const product = ProductSchema.parse({
    id: 'prod_1',
    name: 'Basmati Rice',
    price: 499,
    stock_quantity: 20,
    is_active: true,
    created_at: new Date().toISOString(),
  });
  assert.equal(product.name, 'Basmati Rice');

  const orderInput = CreateOrderInputSchema.parse({
    customer_name: 'Rohan',
    items: [{ name: 'Basmati Rice', quantity: 2, price: 499 }],
  });
  assert.equal(orderInput.delivery_type, 'pickup');

  const order = OrderSchema.parse({
    id: 'ord_1',
    customer_name: 'Rohan',
    items: orderInput.items,
    total: 998,
    created_at: new Date().toISOString(),
  });
  assert.equal(order.currency, 'INR');

  const site = WebsiteSchema.parse({
    id: 'web_1',
    name: 'Asha Mart',
    template: 'retail',
    sections: [{ id: 'hero-1', type: 'hero', config: { title: 'Fresh Daily' } }],
  });
  assert.equal(site.template, 'retail');
});

test('hono worker: /api/health returns ok and router metadata', async () => {
  const app = createHonoApp();
  const res = await app.request('/api/health');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.router, 'hono');
});

test('hono worker: all merchant routes fail closed with 401 when unauthenticated', async () => {
  const app = createHonoApp();
  const endpoints = [
    ['GET', '/api/orders'],
    ['POST', '/api/orders'],
    ['GET', '/api/products'],
    ['POST', '/api/products'],
    ['GET', '/api/payment/history'],
    ['POST', '/api/ai/chat'],
    ['POST', '/api/v1/ai/chat'],
    ['GET', '/api/domains'],
    ['POST', '/api/domains'],
  ];

  for (const [method, path] of endpoints) {
    const res = await app.request(path, { method });
    assert.equal(res.status, 401, `${method} ${path} must fail closed with 401`);
  }
});

test('hono worker: domain CNAME target obeys ferasetu.store invariant', () => {
  assert.equal(STOREFRONT_CNAME_TARGET, 'shops.ferasetu.store');
});
