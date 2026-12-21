import { z } from 'zod';

export const MarketSchema = z.enum(['IN', 'US', 'EU', 'GLOBAL', 'OTHER']);
export type Market = z.infer<typeof MarketSchema>;

export const PlanIdSchema = z.enum(['free', 'starter', 'pro', 'business']);
export type PlanId = z.infer<typeof PlanIdSchema>;

export const LegacyPlanIdSchema = z.enum([
  'free',
  'beta',
  'trial',
  'starter',
  'basic',
  'business',
  'growth',
  'standard',
  'pro',
  'premium',
  'scale',
  'enterprise',
]);
export type LegacyPlanId = z.infer<typeof LegacyPlanIdSchema>;

export const LEGACY_PLAN_MAP: Record<string, PlanId> = {
  free: 'free',
  beta: 'free',
  trial: 'free',
  starter: 'starter',
  basic: 'starter',
  business: 'business',
  growth: 'business',
  standard: 'business',
  pro: 'pro',
  premium: 'pro',
  scale: 'pro',
  enterprise: 'pro',
};

export function normalizePlanId(plan: string | null | undefined): PlanId {
  if (!plan) return 'free';
  return LEGACY_PLAN_MAP[String(plan).toLowerCase().trim()] ?? 'free';
}

export const PlanPriceSchema = z.object({
  monthly: z.number().nonnegative(),
  yearly: z.number().nonnegative(),
  yearlyPerMonth: z.number().nonnegative(),
});
export type PlanPrice = z.infer<typeof PlanPriceSchema>;

export const PlanLimitsSchema = z.object({
  products: z.number().nonnegative(),
  aiCreditsPerMonth: z.number().int().nonnegative(),
  storageBytes: z.number().int().nonnegative(),
  customDomain: z.boolean(),
  advancedAnalytics: z.boolean(),
  staffAccounts: z.number().int().positive(),
  removeBranding: z.boolean(),
  prioritySupport: z.boolean(),
});
export type PlanLimits = z.infer<typeof PlanLimitsSchema>;

export const PlanFeatureSchema = z.object({
  label: z.string().min(1),
  included: z.boolean(),
  note: z.string().optional(),
});
export type PlanFeature = z.infer<typeof PlanFeatureSchema>;

export const PlanDefinitionSchema = z.object({
  id: PlanIdSchema,
  displayName: z.string().min(1),
  tagline: z.string().min(1),
  outcome: z.string().min(1),
  price: PlanPriceSchema,
  limits: PlanLimitsSchema,
  features: z.array(PlanFeatureSchema),
  highlighted: z.boolean().optional(),
  badge: z.string().optional(),
  ctaText: z.string().min(1),
  ctaHref: z.string().min(1),
});
export type PlanDefinition = z.infer<typeof PlanDefinitionSchema>;
