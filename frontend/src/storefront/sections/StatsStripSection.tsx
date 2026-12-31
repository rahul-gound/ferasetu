import { useStorefront } from '../runtime/StorefrontProvider';
import { sanitizeText } from '../utilities/formatting';

interface StatItem {
  label: string;
  value: string;
  note?: string;
}

interface StatsStripSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

/**
 * Honest live store facts strip (zero fabricated metrics).
 * Defaults pull live catalog count & categories from StorefrontProvider.
 */
export default function StatsStripSection({
  config = {},
  variant = 'clean',
}: StatsStripSectionProps) {
  const { products, categories } = useStorefront();

  const title = sanitizeText((config.title as string) || '');
  const styleVariant = String(config.variant || variant || 'clean');

  const rawItems = Array.isArray(config.items) ? (config.items as StatItem[]) : [];
  const items: StatItem[] =
    rawItems.length > 0
      ? rawItems.filter((item) => item && item.label && item.value)
      : [
          { label: 'Catalog Items', value: String(products.length), note: 'Synced live' },
          { label: 'Categories', value: String(Math.max(categories.length, 1)), note: 'Organized shelves' },
          { label: 'Platform Markup', value: '0%', note: 'Direct store pricing' },
          { label: 'Support', value: 'WhatsApp', note: 'Talk to our shop' },
        ];

  const isDark = styleVariant === 'dark';

  return (
    <section
      className={`py-10 sm:py-12 px-4 sm:px-6 border-b ${
        isDark
          ? 'bg-[#091124] text-white border-[#182848]'
          : 'bg-[var(--theme-color-surface,#FFFFFF)] text-[var(--theme-color-text,#0F172A)] border-[var(--theme-color-border,#E2E8F0)]'
      }`}
    >
      <div className="max-w-[var(--theme-max-width)] mx-auto">
        {title && (
          <h2
            className="text-lg sm:text-xl font-bold tracking-tight mb-6 text-center"
            style={{ fontFamily: 'var(--theme-font-heading)' }}
          >
            {title}
          </h2>
        )}
        <div
          className={`grid grid-cols-2 lg:grid-cols-4 ${
            styleVariant === 'cards' ? 'gap-4' : 'divide-y lg:divide-y-0 lg:divide-x divide-slate-200/70'
          }`}
        >
          {items.slice(0, 4).map((item, idx) => (
            <div
              key={idx}
              className={`${
                styleVariant === 'cards'
                  ? `rounded-2xl border p-5 ${
                      isDark ? 'border-[#26385E] bg-[#101C36]' : 'border-slate-200 bg-slate-50/60'
                    }`
                  : 'px-4 py-4 text-center'
              }`}
            >
              <p
                className={`text-xs font-medium uppercase tracking-wider mb-1 ${
                  isDark ? 'text-slate-300' : 'text-[var(--theme-color-text-muted,#475569)]'
                }`}
              >
                {sanitizeText(item.label)}
              </p>
              <p className="text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                {sanitizeText(item.value)}
              </p>
              {item.note && (
                <p
                  className={`text-xs mt-1 ${
                    isDark ? 'text-slate-400' : 'text-[var(--theme-color-text-subtle,#64748B)]'
                  }`}
                >
                  {sanitizeText(item.note)}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
