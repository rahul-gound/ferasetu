import { useEffect, useMemo, useState } from 'react';

/**
 * Formats decimal AI credits cleanly (up to 3 decimal places, stripping trailing zeros).
 * Examples: 20 -> "20", 19.9 -> "19.9", 19.875 -> "19.875".
 */
export function formatCredits(value?: number | null): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round(num * 1000) / 1000;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(3).replace(/\.?0+$/, '');
}

/**
 * Smooth word-by-word reveal for newly arrived AI replies.
 * - Preserves whitespace/newlines cleanly so markdown bullets & headings render smoothly.
 * - Skips animation instantly for historical messages (animate=false) or reduced-motion users.
 * - Allows instant finish via `skip()`.
 */
export function useWordByWordReveal(fullText: string, animate: boolean) {
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  const tokens = useMemo(() => {
    const clean = String(fullText || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    // Split into word + trailing whitespace chunks so spacing/newlines remain natural
    return clean.match(/\S+\s*|\s+/g) || [];
  }, [fullText]);

  const shouldAnimate = animate && !prefersReducedMotion && tokens.length > 1;
  const [visibleCount, setVisibleCount] = useState<number>(() => (shouldAnimate ? 1 : tokens.length));

  useEffect(() => {
    if (!shouldAnimate) {
      setVisibleCount(tokens.length);
      return;
    }

    setVisibleCount(1);
    let idx = 1;
    // Pace slightly faster for very long replies so waiting always feels crisp & satisfying
    const stepMs = tokens.length > 180 ? 18 : tokens.length > 90 ? 24 : 32;
    const stepSize = tokens.length > 260 ? 2 : 1;

    const timer = window.setInterval(() => {
      idx = Math.min(tokens.length, idx + stepSize);
      setVisibleCount(idx);
      if (idx >= tokens.length) {
        window.clearInterval(timer);
      }
    }, stepMs);

    return () => window.clearInterval(timer);
  }, [shouldAnimate, tokens]);

  const isRevealing = shouldAnimate && visibleCount < tokens.length;
  const displayedText = isRevealing ? tokens.slice(0, visibleCount).join('') : String(fullText || '');

  const skip = () => setVisibleCount(tokens.length);

  return { displayedText, isRevealing, skip };
}
