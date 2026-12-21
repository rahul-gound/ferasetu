import { z } from 'zod';
import { LegacyPlanIdSchema, MarketSchema } from './plan.ts';

export const OrganizationSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  store_slug: z.string().optional(),
  store_url: z.string().url().optional(),
  role: z.string().optional(),
});
export type Organization = z.infer<typeof OrganizationSchema>;

export const UserSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string(),
  is_verified: z.boolean(),
  phone: z.string().optional(),
  business_name: z.string().optional(),
  shop_name: z.string().optional(),
  store_name: z.string().optional(),
  profile_picture: z.string().optional(),
  logo_url: z.string().optional(),
  plan: LegacyPlanIdSchema,
  market: MarketSchema.optional(),
  trial_started_at: z.string().optional(),
  trial_ends_at: z.string().optional(),
  cancel_at_period_end: z.union([z.number(), z.boolean()]).optional(),
  preferred_language: z.string().default('en'),
  subdomain: z.string().optional(),
  store_slug: z.string().optional(),
  hostname: z.string().optional(),
  custom_domain: z.string().optional(),
  upi_id: z.string().optional(),
  plan_expires_at: z.string().optional(),
  ai_credits_balance: z.number().nonnegative().optional(),
  ai_credits_monthly_limit: z.number().nonnegative().optional(),
  ai_credits_used_month: z.number().nonnegative().optional(),
  ai_credits_reset_at: z.string().optional(),
  storage_used_bytes: z.number().nonnegative().optional(),
  storage_limit_bytes: z.number().nonnegative().optional(),
  organization: OrganizationSchema.nullable().optional(),
  has_organization: z.boolean().optional(),
});
export type User = z.infer<typeof UserSchema>;
