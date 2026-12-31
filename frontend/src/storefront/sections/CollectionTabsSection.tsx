import { useStorefront } from '../runtime/StorefrontProvider';
import { sanitizeText } from '../utilities/formatting';

interface CollectionTabsSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

/**
 * Flat wayfinding tabs (nav-rule.md compliant: NO 3D button shelves, NO oval pills).
 * Lets shoppers jump across real merchant categories instantly.
 */
export default function CollectionTabsSection({
  config = {},
  variant = 'underline',
}: CollectionTabsSectionProps) {
  const { categories, selectedCategory, setSelectedCategory, products } = useStorefront();

  const title = sanitizeText((config.title as string) || '');
  const styleVariant = String(config.variant || variant || 'underline');
  const showCounts = config.showCounts !== false;

  if (!categories || categories.length === 0) return null;

  const tabs = ['all', ...categories];

  const handleSelect = (cat: string) => {
    setSelectedCategory(cat);
    const grid = document.getElementById('products');
    if (grid) {
      grid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  return (
    <section
      aria-label="Product collections"
      className="bg-[var(--theme-color-surface,#FFFFFF)] border-b border-[var(--theme-color-border,#E2E8F0)]"
    >
      <div className="max-w-[var(--theme-max-width)] mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
          {title && (
            <span className="hidden sm:inline text-xs font-semibold text-[var(--theme-color-text-muted,#475569)] whitespace-nowrap shrink-0 pr-2 border-r border-[var(--theme-color-border,#E2E8F0)]">
              {title}
            </span>
          )}
          <nav
            role="tablist"
            aria-label="Filter catalog by collection"
            className={`flex items-center ${styleVariant === 'tinted' ? 'gap-1.5 py-2.5' : 'gap-1'}`}
          >
            {tabs.map((cat) => {
              const isAll = cat === 'all';
              const active = selectedCategory.toLowerCase() === cat.toLowerCase();
              const count = isAll
                ? products.length
                : products.filter(
                    (p) => (p.category || '').trim().toLowerCase() === cat.trim().toLowerCase()
                  ).length;

              if (styleVariant === 'tinted') {
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelect(cat)}
                    className={`min-h-[40px] px-3.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-[var(--theme-color-primary,#0052FF)]/10 text-[var(--theme-color-primary,#0052FF)] font-semibold'
                        : 'text-[var(--theme-color-text-muted,#475569)] hover:text-[var(--theme-color-text,#0F172A)] hover:bg-slate-100'
                    }`}
                  >
                    <span>{isAll ? 'All Items' : sanitizeText(cat)}</span>
                    {showCounts && (
                      <span className="text-xs opacity-75 tabular-nums">{count}</span>
                    )}
                  </button>
                );
              }

              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelect(cat)}
                  className={`min-h-[48px] px-3.5 text-sm whitespace-nowrap transition-colors border-b-2 cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'border-[var(--theme-color-primary,#0052FF)] text-[var(--theme-color-text,#0F172A)] font-semibold'
                      : 'border-transparent text-[var(--theme-color-text-muted,#475569)] hover:text-[var(--theme-color-text,#0F172A)] hover:border-slate-300 font-medium'
                  }`}
                >
                  <span>{isAll ? 'All Items' : sanitizeText(cat)}</span>
                  {showCounts && (
                    <span className="text-xs text-[var(--theme-color-text-subtle,#64748B)] tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </section>
  );
}
