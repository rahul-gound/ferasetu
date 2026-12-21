import { Hono } from 'hono';
import { z } from 'zod';
import { type AppEnv, getTenantScope, requireMerchant } from '../types.ts';

export const domainsRouter = new Hono<AppEnv>();

const CUSTOM_DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
export const STOREFRONT_CNAME_TARGET = 'shops.ferasetu.store';

export const AddDomainInputSchema = z.object({
  domain: z
    .string()
    .trim()
    .toLowerCase()
    .min(4)
    .max(253)
    .regex(CUSTOM_DOMAIN_REGEX, 'Enter a valid domain name such as mystore.in')
    .refine(
      (d) => !d.endsWith('ferasetu.com') && !d.endsWith('ferasetu.store'),
      'Platform domains cannot be connected as custom merchant domains'
    ),
});

domainsRouter.get('/', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const scope = getTenantScope(merchant);
  const query =
    scope.column === 'organization_id'
      ? `SELECT id, domain, verification_status, created_at FROM email_domains WHERE organization_id = ? ORDER BY created_at DESC`
      : `SELECT id, domain, verification_status, created_at FROM email_domains WHERE user_id = ? ORDER BY created_at DESC`;

  const result = await c.env.DB.prepare(query).bind(scope.value).all();
  return c.json({
    domains: result.results || [],
    cname_target: STOREFRONT_CNAME_TARGET,
  });
});

domainsRouter.post('/', async (c) => {
  const merchant = requireMerchant(c);
  if (merchant instanceof Response) return merchant;

  const rawBody = await c.req.json().catch(() => null);
  const parsed = AddDomainInputSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'Invalid domain payload', details: parsed.error.flatten().fieldErrors },
      400
    );
  }

  const id = `dom_${crypto.randomUUID()}`;
  return c.json(
    {
      id,
      domain: parsed.data.domain,
      verification_status: 'PENDING',
      dns_records: [
        { type: 'CNAME', host: '@', value: STOREFRONT_CNAME_TARGET },
      ],
    },
    201
  );
});
