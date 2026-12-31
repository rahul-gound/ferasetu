import { ArrowRight, Sparkles } from 'lucide-react';
import { useStorefront } from '../runtime/StorefrontProvider';
import { sanitizeText } from '../utilities/formatting';
import { handleImageFallback } from '../utilities/imageFallback';
import { getOptimizedImageProps, pickRealSlotImage } from '../utilities/imageOptimizer';
import SpotlightCard from '../../components/ui/SpotlightCard';

interface BentoCardItem {
  id: string;
  badge?: string;
  title: string;
  description: string;
  iconName?: string;
  imageUrl?: string;
  productId?: string;
  imageShape?: 'rounded' | 'squircle' | 'sharp' | 'pill' | 'circle';
  ctaText?: string;
  ctaHref?: string;
  colSpan?: 1 | 2;
  highlight?: boolean;
}

interface BentoGridSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

export default function BentoGridSection({
  config = {},
}: BentoGridSectionProps) {
  const { shopName, products, openProductModal } = useStorefront();

  const eyebrow = sanitizeText((config.eyebrow as string) || '');
  const headline = sanitizeText((config.headline as string) || `${shopName} Highlights`);
  const subheadline = sanitizeText(
    (config.subheadline as string) ||
      'Straight from our shelf to your doorstep with transparent direct pricing.'
  );
  const useRealProductImage = config.useRealProductImage !== false;

  const defaultCards: BentoCardItem[] = [
    {
      id: 'card-1',
      badge: 'Bestseller',
      title: products[0]?.name ? sanitizeText(products[0].name) : 'Featured Store Pick',
      description:
        products[0]?.description
          ? sanitizeText(products[0].description).slice(0, 120)
          : 'Picked directly from our shop inventory with honest local pricing.',
      productId: products[0]?.id,
      imageShape: 'squircle',
      ctaText: products[0] ? 'View Item' : 'Explore Catalog',
      colSpan: 2,
      highlight: true,
    },
    {
      id: 'card-2',
      badge: '0% Fee',
      title: 'Direct Merchant Value',
      description: 'Order directly from our shop without marketplace commissions or hidden markups.',
      ctaText: 'Browse Store',
      ctaHref: '#products',
      colSpan: 1,
    },
    {
      id: 'card-3',
      badge: 'Fast Dispatch',
      title: 'Quick Local Handoff',
      description: 'Freshly packed at our counter with straightforward WhatsApp order updates.',
      ctaText: 'See Catalog',
      ctaHref: '#products',
      colSpan: 1,
    },
    {
      id: 'card-4',
      badge: 'In Stock',
      title: products[1]?.name ? sanitizeText(products[1].name) : 'Quality Checked Daily',
      description:
        products[1]?.description
          ? sanitizeText(products[1].description).slice(0, 120)
          : 'Every order is verified by our own shop staff before it leaves the store.',
      productId: products[1]?.id,
      imageShape: 'rounded',
      ctaText: 'Shop Catalog',
      ctaHref: '#products',
      colSpan: 2,
    },
  ];

  const rawCards = Array.isArray(config.cards) && config.cards.length > 0
    ? (config.cards as BentoCardItem[])
    : defaultCards;

  const getShapeClass = (shape?: string) => {
    switch (shape) {
      case 'sharp':
        return 'rounded-none';
      case 'squircle':
        return 'rounded-2xl';
      case 'pill':
        return 'rounded-full';
      case 'circle':
        return 'rounded-full aspect-square';
      default:
        return 'rounded-xl';
    }
  };

  return (
    <section className="py-12 sm:py-20 px-4 sm:px-6 bg-slate-50/70 border-b border-slate-200/80">
      <div className="max-w-[var(--theme-max-width)] mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-10 sm:mb-14">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-[var(--theme-color-surface,#FFFFFF)] text-[var(--theme-color-accent,#EA580C)] border border-[var(--theme-color-border,#E2E8F0)] mb-3">
              <Sparkles size={13} strokeWidth={1.75} />
              {eyebrow}
            </span>
          )}
          <h2
            className="text-2xl sm:text-4xl font-bold text-[var(--theme-color-text,#0F172A)] tracking-tight leading-tight mb-3"
            style={{ fontFamily: 'var(--theme-font-heading)' }}
          >
            {headline}
          </h2>
          {subheadline && (
            <p className="text-sm sm:text-base text-[var(--theme-color-text-muted,#475569)] leading-relaxed">
              {subheadline}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {rawCards.map((card, i) => {
            const isSpan2 = card.colSpan === 2;
            const shouldShowImage = Boolean(card.imageUrl || card.productId || (isSpan2 && useRealProductImage && products.length > 0));
            const slotImg = shouldShowImage
              ? pickRealSlotImage(products, {
                  preferredProductId: card.productId,
                  slotIndex: i === 0 ? 0 : Math.min(1, Math.max(0, products.length - 1)),
                  explicitUrl: card.imageUrl,
                  fallbackLabel: card.title,
                })
              : null;

            return (
              <div
                key={card.id || i}
                className={isSpan2 ? 'md:col-span-2' : 'md:col-span-1'}
              >
                <SpotlightCard
                  spotlightColor="rgba(0, 82, 255, 0.08)"
                  spotlightSize={320}
                  className={`h-full p-6 sm:p-8 flex flex-col justify-between rounded-[var(--theme-radius-card,16px)] border transition-all duration-300 hover:shadow-md ${
                    card.highlight
                      ? 'border-[var(--theme-color-border,#E2E8F0)] bg-white'
                      : 'border-[var(--theme-color-border,#E2E8F0)] bg-white'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      {card.badge && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
                          {card.badge}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3
                        className="text-lg sm:text-xl font-bold text-[var(--theme-color-text,#0F172A)] tracking-tight mb-1.5"
                        style={{ fontFamily: 'var(--theme-font-heading)' }}
                      >
                        {sanitizeText(card.title)}
                      </h3>
                      <p className="text-sm text-[var(--theme-color-text-muted,#475569)] leading-relaxed">
                        {sanitizeText(card.description)}
                      </p>
                    </div>

                    {slotImg && slotImg.url && (
                      <div
                        className={`mt-4 overflow-hidden bg-slate-100 border border-slate-200/70 aspect-[16/9] max-h-56 ${getShapeClass(
                          card.imageShape
                        )}`}
                        onClick={() => {
                          if (slotImg.product) openProductModal(slotImg.product);
                        }}
                      >
                        <img
                          {...getOptimizedImageProps(slotImg.url, 'bento', card.title)}
                          alt={slotImg.product?.name || card.title}
                          onError={(e) => handleImageFallback(e, card.title)}
                          className={`w-full h-full object-cover hover:scale-105 transition-transform duration-500 ${
                            slotImg.product ? 'cursor-pointer' : ''
                          }`}
                        />
                      </div>
                    )}
                  </div>

                  {card.ctaText && (
                    <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between">
                      {slotImg?.product ? (
                        <button
                          type="button"
                          onClick={() => openProductModal(slotImg.product!)}
                          className="text-sm font-semibold text-[var(--theme-color-primary,#0052FF)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{sanitizeText(card.ctaText)}</span>
                          <ArrowRight size={15} strokeWidth={1.75} />
                        </button>
                      ) : (
                        <a
                          href={card.ctaHref || '#products'}
                          className="text-sm font-semibold text-[var(--theme-color-primary,#0052FF)] hover:underline inline-flex items-center gap-1.5"
                        >
                          <span>{sanitizeText(card.ctaText)}</span>
                          <ArrowRight size={15} strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  )}
                </SpotlightCard>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
