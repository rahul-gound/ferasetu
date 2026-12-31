// =============================================================================
// FeraSetu TokenEconomizer — Inspired by microsoft/TokenEconomizer
// Experience-driven prompt cost control for FeraSetu AI on Cloudflare Workers:
//   1. Micro-skills injection: load ONLY the compact design/motion/psych rules
//      relevant to this turn instead of dumping entire docs every message.
//   2. Component & tool schema pruning: prune the 20-component library down to
//      the components relevant to the user's intent (+ 1-line index for others).
//   3. Failure-loop detection & intervention: detect repeated dissatisfaction or
//      stalled redesign turns and inject a concise course-correction directive.
// =============================================================================

import { MICRO_SKILL_BLOCKS, selectActiveGuides, GUIDE_FILES } from './designPlaybooks.js';

/**
 * Estimate token count conservatively (1 token ≈ 4 chars for English/code).
 */
export function estimateTokens(text = '') {
  const s = String(text || '');
  if (!s) return 0;
  return Math.ceil(s.length / 4);
}

/**
 * Detect repeated failure or dissatisfaction loops in recent user messages
 * (e.g., "still bad", "try again", "looks generic", "you didn't fix it").
 */
export function detectFailureLoop(currentMessage = '', conversationHistory = []) {
  const loopPattern =
    /\b(still (bad|ugly|plain|boring|generic|broken|wrong|same|not good)|try again|redo|again|didn'?t (work|change|fix|update)|not (good|better|right|working)|template is (still )?bad|looks? (the )?same|same thing|worse|boring|ugly|generic|fix it)\b/i;

  const recentUserTurns = (Array.isArray(conversationHistory) ? conversationHistory : [])
    .filter((m) => m?.role === 'user' && m?.content)
    .slice(-6)
    .map((m) => String(m.content));

  const currentMatches = loopPattern.test(String(currentMessage || ''));
  const priorMatches = recentUserTurns.filter((t) => loopPattern.test(t)).length;
  const designTurns = recentUserTurns.filter((t) =>
    /\b(design|redesign|template|layout|theme|hero|ui|storefront|component|color)\b/i.test(t)
  ).length;

  const loopDetected = (currentMatches && priorMatches >= 1) || (currentMatches && designTurns >= 1) || priorMatches >= 2;

  if (!loopDetected) {
    return { loopDetected: false, loopScore: 0, directive: '' };
  }

  return {
    loopDetected: true,
    loopScore: Math.min(1, 0.4 + priorMatches * 0.25 + (currentMatches ? 0.25 : 0)),
    directive: `FAILURE-LOOP INTERVENTION (CRITICAL):
The merchant is not satisfied with prior design suggestions. DO NOT repeat the previous layout or generic wording.
1. Change the visual direction noticeably (theme, polarity, hero variant, or spacing density).
2. Explicitly bind real uploaded product photos (useRealProductImage=true) and remove any cluttered or redundant sections.
3. Add 2 high-impact conversion components they haven't used yet (e.g., CollectionTabs, QuickOrderBar, FeaturedProduct, BentoGrid, or ComparisonTable).
4. Emit ONE crisp \`\`\`openui block immediately with no filler preamble.`,
  };
}

/**
 * Prune component catalog to the highest-signal entries for the current turn,
 * keeping a compact 1-line ID index of the remaining components so the model
 * never hallucinates unknown names while saving 35-60% prompt tokens.
 */
export function pruneComponentsForIntent(components = [], message = '', { maxDetailed = 8, isRedesign = false } = {}) {
  if (!Array.isArray(components) || components.length === 0) {
    return { detailed: [], compactNames: [], prunedCount: 0 };
  }

  const text = String(message || '').toLowerCase();

  // Always include core structural backbone for redesign/build requests
  const coreIds = new Set(['hero', 'product-grid', 'trust-strip', 'collection-tabs', 'featured-product', 'quick-order-bar', 'faq', 'bento-grid']);

  const scored = components.map((comp) => {
    let score = 0;
    const typeLower = String(comp.type || '').toLowerCase();
    const labelLower = String(comp.label || '').toLowerCase();
    const openUiLower = String(comp.openUiName || '').toLowerCase();
    const keywords = Array.isArray(comp.keywords) ? comp.keywords : [];

    if (text.includes(typeLower) || text.includes(openUiLower) || text.includes(labelLower)) score += 10;
    for (const kw of keywords) {
      if (text.includes(String(kw).toLowerCase())) score += 4;
    }
    if ((isRedesign || /\b(build|create|redesign|store|website|template|layout)\b/.test(text)) && coreIds.has(comp.type)) {
      score += 5;
    }
    if (comp.usesProductImage && /\b(image|photo|product|picture|gallery|real|upload)\b/.test(text)) {
      score += 6;
    }
    if (comp.category === 'essential') score += 1;

    return { comp, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const detailed = scored.slice(0, maxDetailed).map((item) => item.comp);
  const remaining = scored.slice(maxDetailed).map((item) => item.comp);

  return {
    detailed,
    compactNames: remaining.map((c) => `${c.openUiName}(${c.type})`),
    prunedCount: remaining.length,
  };
}

/**
 * Full TokenEconomizer pass for a FeraSetu AI storefront/design turn.
 * Returns the minimized prompt block AND observability telemetry comparing
 * full verbose context vs economized context.
 */
export function buildEconomizedDesignContext({
  message = '',
  conversationHistory = [],
  themes = [],
  components = [],
  colors = [],
  icons = [],
  vagueRequest = false,
}) {
  const guideSelection = selectActiveGuides(message, conversationHistory);
  const loopState = detectFailureLoop(message, conversationHistory);

  // Measure baseline "un-economized" full verbose dump for honest savings telemetry
  const baselineFullBlock = [
    Object.values(MICRO_SKILL_BLOCKS).join('\n\n'),
    themes.map((t) => `${t.id} (${t.name}: ${t.bestFor})`).join('\n'),
    components.map((c) => JSON.stringify(c)).join('\n'),
    colors.map((c) => `${c.name} ${c.hex}`).join(', '),
    icons.join(', '),
  ].join('\n\n');
  const rawTokensEstimate = estimateTokens(baselineFullBlock);

  // Build pruned, turn-specific prompt block
  const parts = [];

  // 1. Themes (compact 1-line summary; pruned if user named a specific theme)
  const matchedThemes = themes.filter((t) => {
    const re = new RegExp(`\\b(${t.id}|${t.name.split(/\s+/)[0]})\\b`, 'i');
    return re.test(message);
  });
  const activeThemes = matchedThemes.length > 0 && !guideSelection.isRedesign
    ? matchedThemes
    : themes;
  parts.push(
    `THEMES: ${activeThemes.map((t) => `${t.id} (${t.bestFor})`).join('; ')}`
  );

  // 2. Pruned 20-component catalog (detailed specs ONLY for relevant components)
  const { detailed, compactNames, prunedCount } = pruneComponentsForIntent(components, message, {
    maxDetailed: guideSelection.isRedesign ? 10 : 7,
    isRedesign: guideSelection.isRedesign,
  });
  const detailedText = detailed
    .map(
      (c) =>
        `- ${c.openUiName} (${c.type}): variants=[${(c.variants || []).join('|')}] props=[${(c.props || []).slice(0, 6).join(',')}]${c.usesProductImage ? ' [REAL_PRODUCT_IMG]' : ''}`
    )
    .join('\n');
  parts.push(
    `CUSTOMIZABLE COMPONENTS (${components.length} total; ${detailed.length} expanded, ${prunedCount} compact):\n${detailedText}${
      compactNames.length > 0 ? `\nOther valid: ${compactNames.join(', ')}` : ''
    }`
  );

  // 3. Brand colors (always compact)
  parts.push(`COLORS: ${colors.map((c) => `${c.name} ${c.hex}`).join(', ')}`);

  // 4. Icons (pruned unless user mentions icons or redesign)
  if (guideSelection.isRedesign || /\b(icon|icons|badge|strip|trust)\b/i.test(message)) {
    parts.push(`LUCIDE ICONS (1.75px): ${icons.slice(0, 16).join(', ')}`);
  }

  // 5. Micro-skills (only load selected playbooks!)
  for (const key of guideSelection.activeGuides) {
    const block = MICRO_SKILL_BLOCKS[key];
    if (block) parts.push(block);
  }

  // 6. Failure-loop intervention (if repeated dissatisfaction detected)
  if (loopState.loopDetected) {
    parts.push(loopState.directive);
  }

  // 7. Vague request discovery prompt (skip if loop intervention is active!)
  if (vagueRequest && !loopState.loopDetected) {
    parts.push(
      `DISCOVERY QUESTIONS (merchant request was broad):
Propose a smart starting layout with real product photos, then ask 3 short questions:
1. Shop look? (Clean Retail, Grocery, Luxury Boutique, Artisan, Bakery/Cafe, Electronics)
2. Main color? (Blue, Saffron Orange, Green, Navy, or Crimson)
3. Key extras? (Collection Tabs, Trust Badges, Bento Highlights, FAQ, Quick Order Bar)`
    );
  }

  const promptBlock = parts.join('\n\n').trim();
  const economizedTokensEstimate = estimateTokens(promptBlock);
  const tokensSaved = Math.max(0, rawTokensEstimate - economizedTokensEstimate);
  const savingsPct =
    rawTokensEstimate > 0 ? Math.round((tokensSaved / rawTokensEstimate) * 100) : 0;

  return {
    promptBlock,
    recommendedComponents: detailed.map((c) => c.type),
    activeGuides: guideSelection.activeGuides,
    guideFiles: guideSelection.activeGuides.map((k) => GUIDE_FILES[k]).filter(Boolean),
    isRedesign: guideSelection.isRedesign,
    wantsOpenUi: guideSelection.wantsOpenUi,
    loopDetected: loopState.loopDetected,
    loopScore: loopState.loopScore,
    tokenEconomy: {
      engine: 'FeraSetu TokenEconomizer (microsoft/TokenEconomizer pattern)',
      rawTokensEstimate,
      economizedTokensEstimate,
      tokensSaved,
      savingsPct,
      prunedComponents: prunedCount,
      expandedComponents: detailed.length,
      activeMicroSkills: guideSelection.activeGuides,
      loopInterventionApplied: loopState.loopDetected,
    },
  };
}
