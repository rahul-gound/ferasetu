import { Check, Minus } from 'lucide-react';
import { sanitizeText } from '../utilities/formatting';

interface ComparisonRow {
  label: string;
  values: Array<string | boolean>;
}

interface ComparisonTableSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

/**
 * Clean, tabular-nums comparison table for direct store value, sizes, or service packages.
 */
export default function ComparisonTableSection({
  config = {},
  variant = 'clean',
}: ComparisonTableSectionProps) {
  const title = sanitizeText((config.title as string) || 'Why Buy Direct From Us');
  const subtitle = sanitizeText(
    (config.subtitle as string) || 'Clear comparison with no hidden charges.'
  );
  const columns =
    Array.isArray(config.columns) && config.columns.length >= 2
      ? (config.columns as string[]).map((c) => sanitizeText(String(c)))
      : ['Feature', 'Direct Store', 'Marketplace App'];

  const rows: ComparisonRow[] =
    Array.isArray(config.rows) && config.rows.length > 0
      ? (config.rows as ComparisonRow[])
      : [
          { label: 'Extra platform commission', values: ['0% fee', '15% – 30% markup'] },
          { label: 'Talk directly to the shop', values: [true, false] },
          { label: 'Cash on Delivery & UPI', values: [true, true] },
          { label: 'Local pickup option', values: [true, false] },
          { label: 'Price clarity at checkout', values: ['Exact store price', 'Packaging & surge fees'] },
        ];

  const highlightCol = Number(config.highlightColumn ?? 1);
  const isCompact = String(config.variant || variant) === 'compact';

  const renderCell = (value: string | boolean) => {
    if (value === true) {
      return (
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-50 text-emerald-700">
          <Check size={14} strokeWidth={2.25} />
        </span>
      );
    }
    if (value === false) {
      return (
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-500">
          <Minus size={14} strokeWidth={2} />
        </span>
      );
    }
    return <span className="tabular-nums">{sanitizeText(String(value))}</span>;
  };

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-6 bg-[var(--theme-color-bg,#FFFFFF)] border-b border-[var(--theme-color-border,#E2E8F0)]">
      <div className="max-w-4xl mx-auto">
        <div className="text-center max-w-xl mx-auto mb-8">
          <h2
            className="text-2xl sm:text-3xl font-bold text-[var(--theme-color-text,#0F172A)] tracking-tight mb-2"
            style={{ fontFamily: 'var(--theme-font-heading)' }}
          >
            {title}
          </h2>
          {subtitle && (
            <p className="text-sm text-[var(--theme-color-text-muted,#475569)]">{subtitle}</p>
          )}
        </div>

        <div className="overflow-x-auto rounded-[var(--theme-radius-card,16px)] border border-[var(--theme-color-border,#E2E8F0)] bg-white">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--theme-color-border,#E2E8F0)] bg-slate-50/70">
                {columns.map((col, idx) => (
                  <th
                    key={idx}
                    className={`${isCompact ? 'py-2.5 px-4' : 'py-3.5 px-5'} text-xs font-semibold uppercase tracking-wider ${
                      idx === highlightCol
                        ? 'text-[var(--theme-color-primary,#0052FF)] bg-[var(--theme-color-primary,#0052FF)]/5'
                        : 'text-[var(--theme-color-text-muted,#475569)]'
                    }`}
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-color-border-subtle,#F1F5F9)]">
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  <td
                    className={`${
                      isCompact ? 'py-2.5 px-4' : 'py-3.5 px-5'
                    } text-sm font-medium text-[var(--theme-color-text,#0F172A)]`}
                  >
                    {sanitizeText(row.label)}
                  </td>
                  {row.values.map((val, cIdx) => (
                    <td
                      key={cIdx}
                      className={`${
                        isCompact ? 'py-2.5 px-4' : 'py-3.5 px-5'
                      } text-sm ${
                        cIdx + 1 === highlightCol
                          ? 'font-semibold text-[var(--theme-color-text,#0F172A)] bg-[var(--theme-color-primary,#0052FF)]/[0.03]'
                          : 'text-[var(--theme-color-text-muted,#475569)]'
                      }`}
                    >
                      {renderCell(val)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
