import { z } from 'zod';

export const ProductStatusSchema = z.enum(['active', 'draft', 'archived']);
export type ProductStatus = z.infer<typeof ProductStatusSchema>;

export const ProductOptionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  position: z.number().int().nonnegative(),
  values: z.array(z.string()),
});
export type ProductOption = z.infer<typeof ProductOptionSchema>;

export const ProductVariantSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  option_signature: z.string(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  price: z.number().nonnegative(),
  price_minor: z.number().int().nonnegative(),
  compare_at_price: z.number().nonnegative().nullable().optional(),
  compare_at_price_minor: z.number().int().nonnegative().nullable().optional(),
  image_url: z.string().optional(),
  media_key: z.string().optional(),
  status: ProductStatusSchema.default('active'),
  option_values: z.record(z.string(), z.string()).optional(),
});
export type ProductVariant = z.infer<typeof ProductVariantSchema>;

export const ProductSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().optional(),
  organization_id: z.string().nullable().optional(),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  cost_price: z.number().nonnegative().nullable().optional(),
  price: z.number().nonnegative(),
  sale_price: z.number().nonnegative().nullable().optional(),
  category: z.string().nullable().optional(),
  stock: z.number().int().nonnegative().optional(),
  stock_quantity: z.number().int().nonnegative().default(0),
  image_url: z.string().nullable().optional(),
  media_key: z.string().nullable().optional(),
  is_active: z.union([z.boolean(), z.number()]).default(true),
  status: ProductStatusSchema.optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  has_variants: z.boolean().optional(),
  options: z.array(ProductOptionSchema).optional(),
  variants: z.array(ProductVariantSchema).optional(),
  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
});
export type Product = z.infer<typeof ProductSchema>;

export const CreateProductInputSchema = z.object({
  name: z.string().trim().min(1, 'Product name is required').max(200),
  description: z.string().max(5000).optional(),
  cost_price: z.coerce.number().nonnegative().optional(),
  price: z.coerce.number().nonnegative('Price must be 0 or greater'),
  sale_price: z.coerce.number().nonnegative().nullable().optional(),
  category: z.string().trim().max(120).optional(),
  stock_quantity: z.coerce.number().int().nonnegative().default(0),
  image_url: z.string().max(2048).optional(),
  media_key: z.string().max(512).optional(),
  is_active: z.union([z.boolean(), z.number()]).optional(),
  status: ProductStatusSchema.optional(),
  sku: z.string().max(100).optional(),
  barcode: z.string().max(100).optional(),
});
export type CreateProductInput = z.infer<typeof CreateProductInputSchema>;

export const UpdateProductInputSchema = CreateProductInputSchema.partial();
export type UpdateProductInput = z.infer<typeof UpdateProductInputSchema>;
