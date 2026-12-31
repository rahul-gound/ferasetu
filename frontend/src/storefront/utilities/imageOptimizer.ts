import type { ShopProduct } from '../../types/template';
import { resolveMediaUrl } from '../../utils/media';
import { getProductPlaceholderSvg } from './imageFallback';

export interface OptimizedImageProps {
  src: string;
  srcSet?: string;
  sizes: string;
  loading: 'eager' | 'lazy';
  decoding: 'sync' | 'async';
  fetchPriority?: 'high' | 'low' | 'auto';
  width?: number;
  height?: number;
}

export type ImageRole = 'hero' | 'card' | 'featured' | 'bento' | 'banner' | 'thumbnail';

const ROLE_CONFIG: Record<ImageRole, { width: number; height: number; sizes: string; eager?: boolean }> = {
  hero: { width: 1200, height: 900, sizes: '(max-width: 768px) 100vw, 50vw', eager: true },
  featured: { width: 900, height: 900, sizes: '(max-width: 768px) 100vw, 45vw', eager: false },
  bento: { width: 800, height: 600, sizes: '(max-width: 768px) 100vw, 40vw', eager: false },
  banner: { width: 1440, height: 640, sizes: '100vw', eager: false },
  card: { width: 640, height: 640, sizes: '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw', eager: false },
  thumbnail: { width: 160, height: 160, sizes: '80px', eager: false },
};

/**
 * Safely appends responsive width/format query params ONLY to CDNs that support them.
 * Never mutates data:, blob:, signed URLs, or unknown third-party URLs.
 */
function applySafeCdnResize(url: string, targetWidth: number, quality = 80): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    // Never touch presigned URLs (Backblaze B2 / S3 / R2 signatures)
    const isSigned =
      parsed.searchParams.has('X-Amz-Signature') ||
      parsed.searchParams.has('Signature') ||
      parsed.searchParams.has('token');
    if (isSigned) return url;

    // Unsplash supports auto=format, fit=crop, w, q
    if (host.includes('images.unsplash.com')) {
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      parsed.searchParams.set('w', String(targetWidth));
      parsed.searchParams.set('q', String(quality));
      return parsed.toString();
    }

    // FeraSetu CDN (cdn.ferasetu.com) — keep clean canonical path to avoid breaking B2/R2 object lookup
    return url;
  } catch {
    return url;
  }
}

/**
 * Build srcSet ONLY when the URL supports safe dynamic width transforms.
 */
function buildSafeSrcSet(url: string, baseWidth: number): string | undefined {
  if (!url || url.startsWith('data:') || url.startsWith('blob:')) return undefined;
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.toLowerCase().includes('images.unsplash.com')) {
      return undefined;
    }
    const widths = [Math.round(baseWidth * 0.5), baseWidth, Math.round(baseWidth * 1.5)].filter(
      (w, idx, arr) => w >= 160 && w <= 1920 && arr.indexOf(w) === idx
    );
    return widths.map((w) => `${applySafeCdnResize(url, w, 78)} ${w}w`).join(', ');
  } catch {
    return undefined;
  }
}

/**
 * Resolve the REAL uploaded product image for a product record.
 * Always prioritizes canonical merchant media_key -> image_url -> first active variant image.
 */
export function resolveProductImageUrl(
  product?: Partial<ShopProduct> | null,
  fallbackUrl?: string
): string {
  if (!product) return fallbackUrl || '';

  const candidate =
    product.media_key ||
    product.image_url ||
    product.variants?.find((v) => v.media_key || v.image_url)?.media_key ||
    product.variants?.find((v) => v.media_key || v.image_url)?.image_url ||
    '';

  const resolved = resolveMediaUrl(candidate);
  if (resolved) return resolved;

  return fallbackUrl ? resolveMediaUrl(fallbackUrl) : '';
}

/**
 * Collect real uploaded product images from a merchant's catalog (deduplicated).
 */
export function getRealProductImages(products: ShopProduct[] = []): Array<{
  url: string;
  product: ShopProduct;
}> {
  const seen = new Set<string>();
  const results: Array<{ url: string; product: ShopProduct }> = [];

  for (const product of products || []) {
    if (product.is_active === 0 || product.status === 'archived') continue;
    const url = resolveProductImageUrl(product);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    results.push({ url, product });
  }

  return results;
}

/**
 * Return the best real product image for a specific slot (hero, bento, banner, category).
 * Falls back to explicit config imageUrl only when no real product photo exists at that slot.
 */
export function pickRealSlotImage(
  products: ShopProduct[] = [],
  {
    preferredProductId,
    preferredCategory,
    slotIndex = 0,
    explicitUrl,
    fallbackLabel = 'Product',
    accentColor = '#0052FF',
  }: {
    preferredProductId?: string;
    preferredCategory?: string;
    slotIndex?: number;
    explicitUrl?: string;
    fallbackLabel?: string;
    accentColor?: string;
  } = {}
): { url: string; isRealProduct: boolean; product?: ShopProduct } {
  // 1. Explicit merchant-entered custom image wins if provided and non-empty
  if (explicitUrl && explicitUrl.trim()) {
    return { url: resolveMediaUrl(explicitUrl.trim()), isRealProduct: false };
  }

  // 2. Preferred product by ID
  if (preferredProductId) {
    const found = products.find((p) => p.id === preferredProductId);
    const url = resolveProductImageUrl(found);
    if (url) return { url, isRealProduct: true, product: found };
  }

  // 3. Preferred category match
  if (preferredCategory) {
    const catLower = preferredCategory.trim().toLowerCase();
    const match = products.find(
      (p) =>
        (p.category || '').trim().toLowerCase() === catLower &&
        Boolean(resolveProductImageUrl(p))
    );
    if (match) {
      return { url: resolveProductImageUrl(match), isRealProduct: true, product: match };
    }
  }

  // 4. Real merchant uploaded product photo at slotIndex (modulo count)
  const realImages = getRealProductImages(products);
  if (realImages.length > 0) {
    const picked = realImages[slotIndex % realImages.length];
    return { url: picked.url, isRealProduct: true, product: picked.product };
  }

  // 5. Honest clean SVG placeholder (no fake stock photo!)
  return {
    url: getProductPlaceholderSvg(fallbackLabel, accentColor),
    isRealProduct: false,
  };
}

/**
 * Returns optimized <img> attributes for performance (LCP eager vs lazy, async decode,
 * aspect dimensions to avoid CLS, safe CDN resizing & srcSet).
 */
export function getOptimizedImageProps(
  rawUrl: string,
  role: ImageRole = 'card',
  fallbackLabel = 'Product',
  accentColor = '#0F172A'
): OptimizedImageProps {
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.card;
  const resolved = resolveMediaUrl(rawUrl) || getProductPlaceholderSvg(fallbackLabel, accentColor);
  const optimizedSrc = applySafeCdnResize(resolved, cfg.width);
  const srcSet = buildSafeSrcSet(resolved, cfg.width);

  return {
    src: optimizedSrc,
    ...(srcSet ? { srcSet } : {}),
    sizes: cfg.sizes,
    loading: cfg.eager ? 'eager' : 'lazy',
    decoding: cfg.eager ? 'sync' : 'async',
    fetchPriority: cfg.eager ? 'high' : 'auto',
    width: cfg.width,
    height: cfg.height,
  };
}
