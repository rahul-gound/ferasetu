import { z } from 'zod';

export const StorefrontSectionSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  label: z.string().optional(),
  variant: z.string().optional(),
  enabled: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).default({}),
});
export type StorefrontSection = z.infer<typeof StorefrontSectionSchema>;

export const MerchantThemeOverridesSchema = z.object({
  primaryColor: z.string().optional(),
  accentColor: z.string().optional(),
  backgroundColor: z.string().optional(),
  textColor: z.string().optional(),
  logo: z.string().optional(),
  logoUrl: z.string().optional(),
  fontFamily: z.string().optional(),
  headingFont: z.string().optional(),
  bodyFont: z.string().optional(),
  radiusStyle: z.enum(['sharp', 'soft', 'rounded']).optional(),
  density: z.enum(['compact', 'balanced', 'editorial']).optional(),
});
export type MerchantThemeOverrides = z.infer<typeof MerchantThemeOverridesSchema>;

export const WebsiteSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().optional(),
  organization_id: z.string().nullable().optional(),
  name: z.string().min(1),
  template: z.string().default('retail'),
  sections: z.array(StorefrontSectionSchema).default([]),
  config: z.record(z.string(), z.unknown()).default({}),
  theme_overrides: MerchantThemeOverridesSchema.optional(),
  is_published: z.union([z.number(), z.boolean()]).default(0),
  updated_at: z.string().optional(),
});
export type Website = z.infer<typeof WebsiteSchema>;

export const SaveWebsiteInputSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  template: z.string().trim().min(1).max(60).optional(),
  sections: z.array(StorefrontSectionSchema).optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  theme_overrides: MerchantThemeOverridesSchema.optional(),
});
export type SaveWebsiteInput = z.infer<typeof SaveWebsiteInputSchema>;
