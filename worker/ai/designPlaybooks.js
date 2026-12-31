// =============================================================================
// FeraSetu AI — Compiled UI, Motion, Psychology, OpenUI & Redesign Playbooks
// Compiled from worker/ai/guides/*.md so Cloudflare Workers can load them in <1ms
// without filesystem access. Managed dynamically by tokenEconomizer.js.
// =============================================================================

export const GUIDE_FILES = {
  uiDesign: 'worker/ai/guides/ui-design.md',
  motion: 'worker/ai/guides/motion-physics.md',
  psychology: 'worker/ai/guides/ux-psychology.md',
  openUi: 'worker/ai/guides/openui-storefront-spec.md',
  redesign: 'worker/ai/guides/redesign-playbook.md',
};

/**
 * Compact micro-skill blocks (TokenEconomizer style: terse, high-signal, zero filler).
 */
export const MICRO_SKILL_BLOCKS = {
  uiDesign: `UI DESIGN & ART DIRECTION (awesome-design-md x taste x impeccable):
- One focal point per screen (real hero product photo, bold headline, or primary CTA). No uniform grey box soup.
- High-contrast light retail polarity by default (#FFFFFF/#F8FAFC canvas, #0F172A text, #475569 muted, >=4.5:1 AA).
- 1 primary + 1 accent color only. Never neon/purple gradients, blurry blobs, pulsing dot eyebrows, or card-in-card nesting.
- Typography: bold 600-700 headings (-0.02em), 14-16px body (1.5-1.68 leading), tabular-nums on ALL prices/counts/tables.
- Flat nav & tabs (underlines/tints, never 3D shelves); tactile press ONLY on action buttons (44-48px mobile height).
- Always bind REAL uploaded merchant product images (media_key/image_url) first; never replace them with stock photos.`,

  motion: `MOTION AI KIT & INTERACTION PHYSICS (MotionScore S-Grade):
- GPU compositor-only motion (transform, opacity, clip-path). NEVER animate width/height/top/left/margin/filter:blur.
- CSS linear() spring presets (zero extra JS): spring-snappy (360ms, bounce 0.25, promo/featured), spring-smooth (460ms, bounce 0.12, hero/bento), spring-gentle (540ms, bounce 0.05, boutique/artisan).
- Standard presets: none (dense product-grid), fade-in (320ms), slide-up (420ms), scale-up (360ms), float (MAX 1 spotlight per page), ticker (pause-on-hover marquee).
- Target <400ms feedback (Doherty). Accordions expand smoothly (500-700ms cubic-bezier(0.16,1,0.3,1)). Respect prefers-reduced-motion.
- LCP hero photo loads eager + fetchPriority=high (opacity:1 immediately). Never put bounce/spring shelves on nav links or tabs. Zero Three.js/WebGL on storefronts.`,

  psychology: `UI/UX CONVERSION PSYCHOLOGY (ethical, zero dark patterns):
- Hick's Law: max 1 primary + 1 quiet secondary CTA above the fold; use collection-tabs instead of cluttered filters.
- Fitts's Law: >=44-48px touch targets; add quick-order-bar for mobile thumb-zone WhatsApp/cart checkout.
- Jakob's Law: familiar WhatsApp order draft, UPI direct pay, clean MRP strike-through, search & bag flow.
- Loss Aversion & Anchoring: show honest sale vs real MRP (% OFF tabular-nums) + trust-strip (Direct UPI, dispatch, 7-day return).
- Peak-End Rule: crisp hero peak + transparent Rs 0 platform-fee checkout summary.
- Honesty: NEVER invent fake star ratings, fake review counts, fake viewer counters, or resetting countdown timers.`,

  redesign: `REDESIGN / "UNCOOK" PROTOCOL:
1. Diagnose what is weak (flat hero, missing real product photos, boxed clutter, weak contrast, fake ratings, missing trust/buy path).
2. Pick ONE fitting theme direction (retail, market, atelier, artisan, mono, electronic, dine, gym, studio, bold, home).
3. Rebuild a crisp 8-10 section conversion sequence using real merchant product images (never dump all 20 at once).
4. Give 2-3 specific UI/motion/psychology tips explaining WHY each change improves trust and sales.
5. Output a valid fenced \`\`\`openui block so FeraStoreCanvas updates live. End with ONE 2-minute merchant next step.`,

  openUi: `OPENUI LANG OUTPUT FORMAT (emit when designing/redesigning a storefront):
Wrap in a fenced \`\`\`openui block using ONLY FeraSetu's 20 real components:
root = Page(theme="retail", primary="#0052FF", accent="#EA580C", radius="soft", density="balanced", sections=[ann, hdr, hero, trust, tabs, grid, feat, faq, ftr])
Each line defines one node: id = Component(key="val", ...). Set useRealProductImage=true on Hero, FeaturedProduct, BentoGrid, CategoryGrid, and ImageBanner.`,
};

/**
 * Determine which compact micro-skills are actually needed for this turn.
 */
export function selectActiveGuides(message = '', conversationHistory = []) {
  const text = String(message || '').trim();
  const isRedesign =
    /\b(redesign|uncook|improve (my |the )?(ui|design|template|store|site)|template is bad|looks? (bad|ugly|boring|generic|plain|cheap|dated)|fix (my |the )?(ui|design|template|layout)|make it (better|modern|premium|cleaner|nicer|professional)|better template)\b/i.test(
      text
    );
  const isDesign =
    isRedesign ||
    /\b(website|storefront|landing page|build (my |a )?(store|shop|site)|design (my |a )?(store|shop|site)|layout|theme|template|hero|headline|banner|section|canvas|color|colour|icon|component|components|button|openui|grid|bento|faq|tabs|footer|header|card)\b/i.test(
      text
    );
  const isMotion =
    isDesign ||
    /\b(motion|animat|transition|scroll|parallax|spring|bouncy|bounce|hover|press|tactile|marquee|ticker|fade|slide|smooth|speed|fps|motionscore|jank|stagger|ease|curve|linear\(\))\b/i.test(
      text
    );
  const isPsychology =
    isRedesign ||
    isDesign ||
    /\b(psycholog|convert|conversion|trust|ux|user experience|tip|tips|advice|sell more|customer|hick|fitts|jakob|checkout|bounce|cart)\b/i.test(
      text
    );
  const wantsOpenUi =
    isRedesign ||
    /\b(build|create|make|design|redesign|template|layout|openui|component|section|switch|update)\b/i.test(
      text
    );

  // Also detect repeated redesign feedback in conversation history
  const recentUserTexts = (Array.isArray(conversationHistory) ? conversationHistory : [])
    .filter((m) => m?.role === 'user' && m?.content)
    .slice(-4)
    .map((m) => String(m.content));

  const repeatedDesignTurn = recentUserTexts.some((t) =>
    /\b(redesign|template|layout|design|bad|ugly|better|generic|still)\b/i.test(t)
  );

  const active = [];
  if (isDesign) active.push('uiDesign');
  if (isMotion) active.push('motion');
  if (isPsychology) active.push('psychology');
  if (isRedesign || (isDesign && repeatedDesignTurn)) active.push('redesign');
  if (wantsOpenUi && isDesign) active.push('openUi');

  return {
    activeGuides: active,
    isRedesign: isRedesign || (isDesign && repeatedDesignTurn),
    isDesign,
    isMotion,
    isPsychology,
    wantsOpenUi: wantsOpenUi && isDesign,
  };
}
