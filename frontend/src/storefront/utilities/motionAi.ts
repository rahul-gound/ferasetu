// =============================================================================
// FeraSetu Motion AI Kit Engine (Zero-Dependency CSS Springs & MotionScore)
// Synthesizes Motion AI Kit (`npx motion-ai` / motiondivision/ai-kit) patterns
// for FeraSetu storefront templates:
//   1. CSS `linear()` spring curve generator from `visualDuration` + `bounce`
//   2. Canonical GPU-only animation preset registry
//   3. Static Performance Doctor / MotionScore audit (S-F grading)
// =============================================================================

import type { StorefrontSection } from '../theme/themeTypes';

export interface CssSpringOptions {
  /** Perceived settle duration in seconds (default: 0.46s). */
  visualDuration?: number;
  /** Bounciness from 0 (critically damped, zero overshoot) to 0.6 (lively). */
  bounce?: number;
  /** Number of samples in the generated CSS linear() function (default: 16). */
  samples?: number;
}

export interface CssSpringResult {
  easing: string;
  durationMs: number;
  visualDuration: number;
  bounce: number;
  fallbackEasing: string;
}

export interface MotionAiPresetSpec {
  id: string;
  label: string;
  className: string;
  durationMs: number;
  fallbackEasing: string;
  isSpring: boolean;
  isAmbientLoop: boolean;
  gpuOnly: boolean;
  bestFor: string;
}

export type MotionScoreGrade = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

export interface MotionScoreIssue {
  severity: 'warn' | 'error' | 'info';
  sectionType: string;
  code: string;
  message: string;
  fix: string;
}

export interface MotionScoreReport {
  score: number;
  grade: MotionScoreGrade;
  animatedCount: number;
  ambientLoopCount: number;
  springCount: number;
  issues: MotionScoreIssue[];
  recommendations: string[];
  summary: string;
}

const DEFAULT_FALLBACK_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

/**
 * Clamp a number between min and max.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Generate a physics-based CSS `linear(...)` spring easing string using a
 * damped harmonic oscillator parameterized like Motion (`visualDuration`, `bounce`).
 * Requires zero JS runtime libraries on merchant storefronts.
 */
export function generateCssSpringLinear({
  visualDuration = 0.46,
  bounce = 0.12,
  samples = 16,
}: CssSpringOptions = {}): CssSpringResult {
  const safeDuration = clamp(Number.isFinite(visualDuration) ? visualDuration : 0.46, 0.15, 1.5);
  const safeBounce = clamp(Number.isFinite(bounce) ? bounce : 0.12, 0, 0.65);
  const count = Math.round(clamp(Number.isFinite(samples) ? samples : 16, 6, 48));

  // Map bounce [0..0.65] -> damping ratio zeta [1.0..0.38]
  // bounce = 0 => critically damped (zeta = 1, zero overshoot)
  const zeta = safeBounce <= 0.001 ? 1 : clamp(1 - safeBounce * 0.95, 0.35, 0.999);

  // Natural angular frequency scaled so the spring feels settled near visualDuration
  const omega0 = (2 * Math.PI) / (safeDuration * 1.15);

  const springValue = (tSec: number): number => {
    if (zeta >= 0.999) {
      // Critically damped: 1 - e^(-w0*t) * (1 + w0*t)
      const decay = Math.exp(-omega0 * tSec);
      return 1 - decay * (1 + omega0 * tSec);
    }
    const omegaD = omega0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * omega0 * tSec);
    return (
      1 -
      decay *
        (Math.cos(omegaD * tSec) + ((zeta * omega0) / omegaD) * Math.sin(omegaD * tSec))
    );
  };

  // Total animation time extends slightly past visualDuration when bouncy so settle reaches 1
  const totalSec = safeDuration * (1 + safeBounce * 0.55);
  const stops: string[] = [];

  for (let i = 0; i <= count; i++) {
    const progress = i / count;
    if (i === 0) {
      stops.push('0');
    } else if (i === count) {
      stops.push('1');
    } else {
      const y = springValue(progress * totalSec);
      // Format concisely to keep CSS bundle tiny (max 4 decimals, strip trailing zeros)
      const rounded = Number(y.toFixed(4));
      stops.push(String(rounded));
    }
  }

  return {
    easing: `linear(${stops.join(', ')})`,
    durationMs: Math.round(totalSec * 1000),
    visualDuration: safeDuration,
    bounce: safeBounce,
    fallbackEasing: DEFAULT_FALLBACK_EASING,
  };
}

export const MOTION_AI_SPRING_PRESETS = {
  'spring-snappy': generateCssSpringLinear({ visualDuration: 0.32, bounce: 0.25, samples: 14 }),
  'spring-smooth': generateCssSpringLinear({ visualDuration: 0.44, bounce: 0.12, samples: 14 }),
  'spring-gentle': generateCssSpringLinear({ visualDuration: 0.52, bounce: 0.05, samples: 14 }),
} as const;

export const MOTION_AI_PRESETS: Record<string, MotionAiPresetSpec> = {
  none: {
    id: 'none',
    label: 'None (Instant)',
    className: '',
    durationMs: 0,
    fallbackEasing: 'linear',
    isSpring: false,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Dense product grids and fast-scanning catalogs',
  },
  'fade-in': {
    id: 'fade-in',
    label: 'Fade In',
    className: 'animate-fera-fade-in',
    durationMs: 320,
    fallbackEasing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    isSpring: false,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Announcement bars, trust strips, and story quotes',
  },
  'slide-up': {
    id: 'slide-up',
    label: 'Slide Up',
    className: 'animate-fera-slide-up',
    durationMs: 420,
    fallbackEasing: DEFAULT_FALLBACK_EASING,
    isSpring: false,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Hero content, bento highlights, and editorial blocks',
  },
  'scale-up': {
    id: 'scale-up',
    label: 'Scale Up',
    className: 'animate-fera-scale-up',
    durationMs: 360,
    fallbackEasing: DEFAULT_FALLBACK_EASING,
    isSpring: false,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Promo banners and featured product spotlights',
  },
  'spring-snappy': {
    id: 'spring-snappy',
    label: 'Spring Snappy',
    className: 'animate-fera-spring-snappy',
    durationMs: MOTION_AI_SPRING_PRESETS['spring-snappy'].durationMs,
    fallbackEasing: DEFAULT_FALLBACK_EASING,
    isSpring: true,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Callout banners, featured picks, and playful retail brands',
  },
  'spring-smooth': {
    id: 'spring-smooth',
    label: 'Spring Smooth',
    className: 'animate-fera-spring-smooth',
    durationMs: MOTION_AI_SPRING_PRESETS['spring-smooth'].durationMs,
    fallbackEasing: DEFAULT_FALLBACK_EASING,
    isSpring: true,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Hero text, bento highlights, and balanced modern storefronts',
  },
  'spring-gentle': {
    id: 'spring-gentle',
    label: 'Spring Gentle',
    className: 'animate-fera-spring-gentle',
    durationMs: MOTION_AI_SPRING_PRESETS['spring-gentle'].durationMs,
    fallbackEasing: DEFAULT_FALLBACK_EASING,
    isSpring: true,
    isAmbientLoop: false,
    gpuOnly: true,
    bestFor: 'Boutiques, artisan crafts, bakeries, and calm luxury',
  },
  float: {
    id: 'float',
    label: 'Subtle Float',
    className: 'animate-fera-float',
    durationMs: 4500,
    fallbackEasing: 'ease-in-out',
    isSpring: false,
    isAmbientLoop: true,
    gpuOnly: true,
    bestFor: 'Single hero spotlight only (max 1 per page)',
  },
  pulse: {
    id: 'pulse',
    label: 'Ambient Pulse',
    className: 'animate-fera-pulse',
    durationMs: 2400,
    fallbackEasing: 'ease-in-out',
    isSpring: false,
    isAmbientLoop: true,
    gpuOnly: true,
    bestFor: 'Single subtle live indicator only',
  },
};

export function getMotionAiClassName(preset?: unknown): string {
  if (typeof preset !== 'string') return '';
  return MOTION_AI_PRESETS[preset]?.className || '';
}

/**
 * Recommend an optimal zero-JS Motion AI preset based on section role & theme mood.
 */
export function getRecommendedPresetForSection(
  sectionType: string,
  themeId = 'retail'
): string {
  const calmThemes = new Set(['electronic', 'mono', 'market']);
  const warmThemes = new Set(['atelier', 'artisan', 'dine', 'home']);
  const livelyThemes = new Set(['bold', 'gym']);

  switch (sectionType) {
    case 'hero':
      if (calmThemes.has(themeId)) return 'slide-up';
      if (warmThemes.has(themeId)) return 'spring-gentle';
      return 'spring-smooth';
    case 'featured-product':
    case 'image-banner':
      if (livelyThemes.has(themeId)) return 'spring-snappy';
      return warmThemes.has(themeId) ? 'spring-gentle' : 'scale-up';
    case 'bento-grid':
    case 'brand-story':
      return warmThemes.has(themeId) ? 'spring-gentle' : 'spring-smooth';
    case 'announcement':
    case 'trust-strip':
    case 'stats-strip':
      return 'fade-in';
    case 'product-grid':
    case 'header':
    case 'collection-tabs':
    case 'category-grid':
    case 'footer':
    default:
      return 'none';
  }
}

const WAYFINDING_SECTIONS = new Set(['header', 'collection-tabs', 'category-grid']);

/**
 * Static Performance Doctor / MotionScore audit for a FeraSetu storefront template.
 * Checks compositor discipline, LCP safety, ambient loop budget, and nav restraint.
 */
export function auditTemplateMotionScore(sections: StorefrontSection[] = []): MotionScoreReport {
  const active = (Array.isArray(sections) ? sections : []).filter((s) => s && s.enabled !== false);
  const issues: MotionScoreIssue[] = [];
  const recommendations: string[] = [];

  let score = 100;
  let animatedCount = 0;
  let ambientLoopCount = 0;
  let springCount = 0;

  for (const section of active) {
    const rawAnim = section.config?.animation;
    const anim = typeof rawAnim === 'string' ? rawAnim : 'none';
    if (anim === 'none' || !anim) continue;

    animatedCount++;
    const spec = MOTION_AI_PRESETS[anim];

    if (!spec) {
      score -= 8;
      issues.push({
        severity: 'warn',
        sectionType: section.type,
        code: 'UNKNOWN_PRESET',
        message: `${section.type} uses unregistered motion preset "${anim}".`,
        fix: 'Use a GPU-only Motion AI preset (fade-in, slide-up, scale-up, spring-snappy, spring-smooth, spring-gentle).',
      });
      continue;
    }

    if (spec.isSpring) springCount++;
    if (spec.isAmbientLoop) ambientLoopCount++;

    // Navigation & wayfinding should stay calm (nav-rule.md)
    if (WAYFINDING_SECTIONS.has(section.type) && (spec.isSpring || spec.isAmbientLoop)) {
      score -= 12;
      issues.push({
        severity: 'warn',
        sectionType: section.type,
        code: 'NAV_BOUNCE',
        message: `${section.type} applies "${anim}" to a navigation/filter surface.`,
        fix: 'Keep header, category shelves, and collection tabs flat with "none" or subtle "fade-in".',
      });
    }

    // Dense product catalogs should paint instantly
    if (section.type === 'product-grid' && (spec.isAmbientLoop || anim === 'scale-up' || anim === 'spring-snappy')) {
      score -= 18;
      issues.push({
        severity: 'error',
        sectionType: section.type,
        code: 'GRID_JANK_RISK',
        message: `Product catalog grid uses "${anim}", which can hurt scan speed and FPS on budget phones.`,
        fix: 'Set product-grid animation to "none" (recommended) or subtle "fade-in".',
      });
    }

    // Hero LCP safety: avoid infinite loop or heavy bounce hiding above-the-fold
    if (section.type === 'hero' && spec.isAmbientLoop) {
      score -= 20;
      issues.push({
        severity: 'error',
        sectionType: section.type,
        code: 'HERO_LCP_LOOP',
        message: `Hero section uses infinite loop "${anim}", distracting shoppers and risking LCP instability.`,
        fix: 'Switch hero to "spring-smooth", "spring-gentle", or "slide-up" with instant image paint.',
      });
    }
  }

  // Loop budget: max 1 infinite ambient loop per storefront page
  if (ambientLoopCount > 1) {
    score -= (ambientLoopCount - 1) * 15;
    issues.push({
      severity: 'error',
      sectionType: 'global',
      code: 'AMBIENT_LOOP_BUDGET',
      message: `${ambientLoopCount} sections run infinite ambient loops (float/pulse). Budget is max 1 per page.`,
      fix: 'Keep at most 1 spotlight float and switch other sections to one-shot CSS springs or "fade-in".',
    });
  }

  // Mild suggestion if too many sections animate (visual noise)
  if (active.length >= 6 && animatedCount > Math.ceil(active.length * 0.75)) {
    score -= 8;
    issues.push({
      severity: 'info',
      sectionType: 'global',
      code: 'MOTION_DENSITY',
      message: `${animatedCount}/${active.length} sections animate; high motion density weakens focal hierarchy.`,
      fix: 'Reserve springs for hero, featured product, and bento sections while keeping catalogs calm.',
    });
  }

  score = Math.round(clamp(score, 0, 100));

  let grade: MotionScoreGrade = 'S';
  if (score >= 95) grade = 'S';
  else if (score >= 85) grade = 'A';
  else if (score >= 75) grade = 'B';
  else if (score >= 60) grade = 'C';
  else if (score >= 45) grade = 'D';
  else grade = 'F';

  for (const issue of issues) {
    if (!recommendations.includes(issue.fix)) {
      recommendations.push(issue.fix);
    }
  }

  if (recommendations.length === 0) {
    recommendations.push(
      springCount > 0
        ? 'All motion uses GPU-only CSS transforms and linear() springs within S-grade frame budget.'
        : 'Motion is calm and GPU-safe; consider spring-smooth on Hero or Featured Product for tactile warmth.'
    );
  }

  return {
    score,
    grade,
    animatedCount,
    ambientLoopCount,
    springCount,
    issues,
    recommendations,
    summary: `MotionScore ${grade} (${score}/100) — ${springCount} CSS spring${springCount === 1 ? '' : 's'}, ${animatedCount} animated section${animatedCount === 1 ? '' : 's'}, ${ambientLoopCount} ambient loop${ambientLoopCount === 1 ? '' : 's'}.`,
  };
}
