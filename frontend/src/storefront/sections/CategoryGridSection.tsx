import { useStorefront } from '../runtime/StorefrontProvider';
import { sanitizeText } from '../utilities/formatting';
import { handleImageFallback } from '../utilities/imageFallback';
import { getOptimizedImageProps, pickRealSlotImage } from '../utilities/imageOptimizer';

interface CategoryGridSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

export default function CategoryGridSection({
  config = {},
  variant = 'pills',
}: CategoryGridSectionProps) {
  const { categories, selectedCategory, setSelectedCategory, products } = useStorefront();

  const title = sanitizeText((config.title as string) || 'Shop by Category');
  const displayVariant = String(config.variant || variant || 'pills');
  const useRealProductImage = config.useRealProductImage !== false;
  const columns = Number(config.columns) || 4;

  if (categories.length === 0) return null;

  const gridCols =
    columns === 2
      ? 'grid-cols-2'
      : columns === 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

  return (
    <section id="categories" className="py-8 sm:py-10 px-4 sm:px-6 bg-[var(--theme-color-bg)]">
      <div className="max-w-[var(--theme-max-width)] mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h2
            className="text-base sm:text-xl font-bold text-[var(--theme-color-text)] tracking-tight"
            style={{ fontFamily: 'var(--theme-font-heading)' }}
          >
            {title}
          </h2>
          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="text-xs font-semibold text-[var(--theme-color-primary)] hover:underline cursor-pointer"
            >
              Show All
            </button>
          )}
        </div>

        {displayVariant === 'cards' ? (
          <div className={`grid ${gridCols} gap-3 sm:gap-4`}>
            {categories.map((cat, idx) => {
              const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
              const catCount = products.filter(
                (p) => (p.category || '').trim().toLowerCase() === cat.trim().toLowerCase()
              ).length;
              const slotImg = useRealProductImage
                ? pickRealSlotImage(products, {
                    preferredCategory: cat,
                    slotIndex: idx,
                    fallbackLabel: cat,
                  })
                : null;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(isSelected ? 'all' : cat)}
                  className={`group text-left rounded-[var(--theme-radius-card,14px)] overflow-hidden border transition-colors cursor-pointer bg-[var(--theme-color-surface,#FFFFFF)] ${
                    isSelected
                      ? 'border-[var(--theme-color-primary,#0052FF)] ring-1 ring-[var(--theme-color-primary,#0052FF)]'
                      : 'border-[var(--theme-color-border,#E2E8F0)] hover:border-slate-400'
                  }`}
                >
                  {slotImg && (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      <img
                        {...getOptimizedImageProps(slotImg.url, 'bento', cat)}
                        alt={cat}
                        onError={(e) => handleImageFallback(e, cat)}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  )}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--theme-color-text,#0F172A)] truncate">
                      {cat}
                    </span>
                    <span className="text-xs font-medium text-[var(--theme-color-text-muted,#475569)] tabular-nums shrink-0">
                      {catCount}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* Flat wayfinding filter chips per nav-rule.md */
          <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 border cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[var(--theme-color-primary,#0052FF)] text-white border-[var(--theme-color-primary,#0052FF)]'
                  : 'bg-[var(--theme-color-surface,#FFFFFF)] text-[var(--theme-color-text,#0F172A)] border-[var(--theme-color-border,#E2E8F0)] hover:bg-slate-50'
              }`}
            >
              <span>All Products</span>
              {products.length > 0 && (
                <span
                  className={`text-xs px-1.5 py-0.5 rounded tabular-nums ${
                    selectedCategory === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {products.length}
                </span>
              )}
            </button>

            {categories.map((cat) => {
              const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
              const catCount = products.filter(
                (p) => (p.category || '').trim().toLowerCase() === cat.trim().toLowerCase()
              ).length;

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors flex items-center gap-2 border cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--theme-color-primary,#0052FF)] text-white border-[var(--theme-color-primary,#0052FF)]'
                      : 'bg-[var(--theme-color-surface,#FFFFFF)] text-[var(--theme-color-text,#0F172A)] border-[var(--theme-color-border,#E2E8F0)] hover:bg-slate-50'
                  }`}
                >
                  <span>{cat}</span>
                  {catCount > 0 && (
                    <span
                      className={`text-xs px-1.5 py-0.5 rounded tabular-nums ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {catCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
