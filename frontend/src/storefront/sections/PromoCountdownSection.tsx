import { useEffect, useState } from 'react';
import { ArrowRight, Calendar } from 'lucide-react';
import { sanitizeText } from '../utilities/formatting';

interface PromoCountdownSectionProps {
  config?: Record<string, unknown>;
  variant?: string;
}

/**
 * Honest Offer Banner — displays real merchant-supplied deadline if valid.
 * NEVER fabricates resetting fake scarcity timers.
 */
export default function PromoCountdownSection({
  config = {},
  variant = 'accent',
}: PromoCountdownSectionProps) {
  const badge = sanitizeText((config.badge as string) || 'Store Offer');
  const title = sanitizeText((config.title as string) || 'Seasonal Savings on Select Stock');
  const subtitle = sanitizeText(
    (config.subtitle as string) || 'Valid while listed inventory lasts. Direct store pricing applies automatically.'
  );
  const ctaText = sanitizeText((config.ctaText as string) || 'Browse Offers');
  const ctaHref = (config.ctaHref as string) || '#products';
  const terms = sanitizeText((config.terms as string) || '');
  const endDateIso = typeof config.endDateIso === 'string' ? config.endDateIso.trim() : '';
  const styleVariant = String(config.variant || variant || 'accent');

  const [timeLeft, setTimeLeft] = useState<{ d: number; h: number; m: number } | null>(null);

  useEffect(() => {
    if (!endDateIso) {
      setTimeLeft(null);
      return;
    }
    const targetMs = Date.parse(endDateIso);
    if (!Number.isFinite(targetMs)) {
      setTimeLeft(null);
      return;
    }

    const compute = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setTimeLeft(null);
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setTimeLeft({ d, h, m });
    };

    compute();
    const timer = window.setInterval(compute, 60000);
    return () => window.clearInterval(timer);
  }, [endDateIso]);

  const wrapperClass =
    styleVariant === 'dark'
      ? 'bg-[#091124] text-white border-[#182848]'
      : styleVariant === 'clean'
      ? 'bg-slate-50 text-[#0F172A] border-slate-200'
      : 'bg-[#FFF7ED] text-[#0F172A] border-[#FED7AA]';

  return (
    <section className="py-8 sm:py-10 px-4 sm:px-6 bg-[var(--theme-color-bg,#FFFFFF)]">
      <div
        className={`max-w-[var(--theme-max-width)] mx-auto rounded-[var(--theme-radius-card,16px)] border p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 ${wrapperClass}`}
      >
        <div className="space-y-2 max-w-2xl">
          <span
            className={`inline-block text-xs font-semibold px-2.5 py-1 rounded-md ${
              styleVariant === 'dark'
                ? 'bg-white/10 text-white'
                : 'bg-[#EA580C]/10 text-[#C2410C]'
            }`}
          >
            {badge}
          </span>
          <h2
            className="text-xl sm:text-2xl font-bold tracking-tight"
            style={{ fontFamily: 'var(--theme-font-heading)' }}
          >
            {title}
          </h2>
          <p
            className={`text-sm leading-relaxed ${
              styleVariant === 'dark' ? 'text-slate-300' : 'text-[#475569]'
            }`}
          >
            {subtitle}
          </p>
          {terms && (
            <p
              className={`text-xs ${
                styleVariant === 'dark' ? 'text-slate-400' : 'text-[#64748B]'
              }`}
            >
              {terms}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
          {timeLeft && (
            <div className="flex items-center gap-2 text-xs font-medium">
              <Calendar size={14} strokeWidth={1.75} className="opacity-75" />
              <div className="flex items-center gap-1.5 tabular-nums font-semibold">
                <span className="px-2 py-1 rounded bg-black/5">{timeLeft.d}d</span>
                <span className="px-2 py-1 rounded bg-black/5">{timeLeft.h}h</span>
                <span className="px-2 py-1 rounded bg-black/5">{timeLeft.m}m</span>
              </div>
            </div>
          )}

          <a
            href={ctaHref}
            className={`min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-all active:translate-y-0.5 active:scale-[0.985] ${
              styleVariant === 'dark'
                ? 'bg-white text-[#091124] hover:bg-slate-100'
                : 'bg-[#EA580C] text-white hover:bg-[#C2410C] shadow-[0_2px_4px_rgba(234,88,12,0.2)]'
            }`}
          >
            <span>{ctaText}</span>
            <ArrowRight size={15} strokeWidth={1.75} />
          </a>
        </div>
      </div>
    </section>
  );
}
