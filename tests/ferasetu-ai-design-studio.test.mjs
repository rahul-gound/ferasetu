import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  STOREFRONT_DESIGN_LIBRARY,
  isWebsiteDesignIntent,
  isVagueWebsiteRequest,
  buildEconomizedDesignPrompt,
} from '../worker/ai/designLibrary.js';
import {
  estimateTokens,
  detectFailureLoop,
  pruneComponentsForIntent,
} from '../worker/ai/tokenEconomizer.js';
import { selectActiveGuides, GUIDE_FILES } from '../worker/ai/designPlaybooks.js';
import { FeraRouter } from '../worker/ai/router.js';
import {
  FERASETU_20_COMPONENTS,
  createSectionFromComponent,
} from '../frontend/src/storefront/library/ferasetuComponents.ts';
import {
  sectionsToOpenUiLang,
  parseOpenUiLang,
  extractOpenUiBlockFromReply,
} from '../frontend/src/storefront/library/openUiLang.ts';
import {
  resolveProductImageUrl,
  pickRealSlotImage,
  getOptimizedImageProps,
} from '../frontend/src/storefront/utilities/imageOptimizer.ts';
import {
  applyPromptPatchToStore,
  applyOpenUiBlockToStore,
} from '../frontend/src/components/ai/storePromptPatcher.ts';
import {
  generateCssSpringLinear,
  MOTION_AI_PRESETS,
  auditTemplateMotionScore,
  getRecommendedPresetForSection,
} from '../frontend/src/storefront/utilities/motionAi.ts';

const REPO_ROOT = process.cwd();

test('1. All 5 AI-readable .md playbooks exist with substantive guidance and zero Sarvam leaks', () => {
  for (const [key, relPath] of Object.entries(GUIDE_FILES)) {
    const abs = path.join(REPO_ROOT, relPath);
    assert.ok(fs.existsSync(abs), `Missing playbook file for ${key}: ${relPath}`);
    const content = fs.readFileSync(abs, 'utf8');
    assert.ok(content.length > 500, `Playbook ${relPath} should contain substantive instructions`);
    assert.ok(!/sarvam|savram/i.test(content), `Playbook ${relPath} must never mention Sarvam`);
  }
});

test('2. Exactly 20 customizable FeraSetu storefront UI components are registered in backend & frontend', () => {
  assert.equal(STOREFRONT_DESIGN_LIBRARY.sections.length, 20, 'Worker designLibrary must define 20 components');
  assert.equal(FERASETU_20_COMPONENTS.length, 20, 'Frontend library must define 20 components');

  const workerTypes = new Set(STOREFRONT_DESIGN_LIBRARY.sections.map((s) => s.type));
  const frontendTypes = new Set(FERASETU_20_COMPONENTS.map((c) => c.type));
  assert.deepEqual(frontendTypes, workerTypes, 'Frontend & Worker component types must match 1:1');

  for (const comp of FERASETU_20_COMPONENTS) {
    assert.ok(comp.openUiName, `${comp.type} must have openUiName`);
    assert.ok(comp.variants.length >= 1, `${comp.type} must have at least 1 variant`);
    assert.ok(comp.customizableProps.length >= 1, `${comp.type} must have customizableProps`);
    const created = createSectionFromComponent(comp.type);
    assert.ok(created && created.type === comp.type, `createSectionFromComponent failed for ${comp.type}`);
  }
});

test('3. TokenEconomizer cuts prompt tokens, prunes unused components, and triggers failure-loop intervention', () => {
  const econSimple = buildEconomizedDesignPrompt({
    message: 'Add an FAQ section with rounded corners',
    conversationHistory: [],
    vagueRequest: false,
  });
  assert.ok(econSimple.tokenEconomy.prunedComponents >= 8, 'Should prune unused components');
  assert.ok(econSimple.tokenEconomy.economizedTokensEstimate < econSimple.tokenEconomy.rawTokensEstimate);
  assert.ok(econSimple.tokenEconomy.savingsPct > 15, `Expected meaningful savings, got ${econSimple.tokenEconomy.savingsPct}%`);
  assert.equal(econSimple.loopDetected, false);

  const econLoop = detectFailureLoop('The template is still bad and looks generic, fix it', [
    { role: 'user', content: 'Redesign my storefront template' },
    { role: 'assistant', content: 'Updated your template.' },
    { role: 'user', content: 'Still ugly and plain, try again' },
  ]);
  assert.equal(econLoop.loopDetected, true, 'Repeated redesign dissatisfaction must trigger failure-loop intervention');
  assert.ok(econLoop.directive.includes('FAILURE-LOOP INTERVENTION'));
  assert.ok(estimateTokens('hello world') >= 2);

  const pruned = pruneComponentsForIntent(STOREFRONT_DESIGN_LIBRARY.sections, 'show comparison table and quick order bar', {
    maxDetailed: 5,
  });
  assert.equal(pruned.detailed.length, 5);
  assert.equal(pruned.prunedCount, 15);
  assert.ok(pruned.detailed.some((c) => c.type === 'comparison-table'));
});

test('4. Redesign & motion requests automatically activate UI, motion, psychology, redesign, and OpenUI guides', () => {
  assert.equal(isWebsiteDesignIntent('redesign my storefront template it is bad'), true);
  assert.equal(isVagueWebsiteRequest('the template is bad, fix it'), false);

  const selection = selectActiveGuides('Redesign my store template with smooth motion and better UX psychology', []);
  assert.equal(selection.isRedesign, true);
  assert.equal(selection.isMotion, true);
  assert.equal(selection.isPsychology, true);
  assert.equal(selection.wantsOpenUi, true);
  assert.ok(selection.activeGuides.includes('uiDesign'));
  assert.ok(selection.activeGuides.includes('motion'));
  assert.ok(selection.activeGuides.includes('psychology'));
  assert.ok(selection.activeGuides.includes('redesign'));
  assert.ok(selection.activeGuides.includes('openUi'));

  const router = new FeraRouter();
  const prompt = router.buildSystemPrompt('en', ['business_coach'], 'IN', {
    designIntent: true,
    vagueWebsiteRequest: false,
    designPromptBlock: buildEconomizedDesignPrompt({
      message: 'Redesign my template with smooth motion and real product photos',
      vagueRequest: false,
    }).promptBlock,
  });
  assert.ok(prompt.includes('UI DESIGN & ART DIRECTION'));
  assert.ok(prompt.includes('MOTION AI KIT & INTERACTION PHYSICS'));
  assert.ok(prompt.includes('UI/UX CONVERSION PSYCHOLOGY'));
  assert.ok(prompt.includes('REDESIGN / "UNCOOK" PROTOCOL'));
  assert.ok(prompt.includes('OPENUI LANG OUTPUT FORMAT'));
  assert.ok(!/sarvam|savram/i.test(prompt));

  // Creating a regular storefront template MUST also activate Motion AI playbook automatically
  const buildSelection = selectActiveGuides('Build a clean bakery website template', []);
  assert.equal(buildSelection.isDesign, true);
  assert.equal(buildSelection.isMotion, true);
  assert.ok(buildSelection.activeGuides.includes('motion'));
});

test('5. OpenUI Lang round-trip serializes and parses FeraSetu storefront layouts safely', () => {
  const sections = [
    createSectionFromComponent('announcement', { text: 'Free local pickup' }, 'static-center'),
    createSectionFromComponent('hero', { headline: 'Fresh Spices Daily', useRealProductImage: true }, 'product-focused'),
    createSectionFromComponent('collection-tabs', { title: 'Browse', showCounts: true }, 'underline'),
    createSectionFromComponent('product-grid', { columns: 3, showStock: true }, 'clean'),
    createSectionFromComponent('faq', {
      title: 'Delivery FAQ',
      items: [{ q: 'Same day?', a: 'Yes within 6 hours.' }],
    }),
    createSectionFromComponent('quick-order-bar', { label: 'Need help?' }, 'clean'),
    createSectionFromComponent('footer', { tagline: 'Local spice shop' }, 'commerce'),
  ].filter(Boolean);

  const openUi = sectionsToOpenUiLang({
    themeId: 'retail',
    overrides: { primaryColor: '#0052FF', accentColor: '#EA580C', radiusStyle: 'soft', density: 'balanced' },
    sections,
  });

  assert.ok(openUi.startsWith('root = Page('));
  const parsed = parseOpenUiLang(openUi);
  assert.ok(parsed);
  assert.equal(parsed.themeId, 'retail');
  assert.equal(parsed.overrides.primaryColor, '#0052FF');
  assert.equal(parsed.sections.length, sections.length);
  assert.equal(parsed.sections[1].config.headline, 'Fresh Spices Daily');

  const extracted = extractOpenUiBlockFromReply(`Here is your upgraded store:\n\n\`\`\`openui\n${openUi}\n\`\`\`\n\nClick Publish when ready.`);
  assert.ok(extracted);
  assert.equal(extracted.sections.length, sections.length);
});

test('6. Real Product Image Optimizer prioritizes merchant media_key and never overrides with stock photos', () => {
  const products = [
    {
      id: 'p1',
      name: 'Cotton Saree',
      category: 'Sarees',
      price: 1299,
      stock_quantity: 5,
      is_active: 1,
      media_key: 'shops/shop-123/products/saree-real.webp',
      image_url: 'https://example.com/fallback.jpg',
    },
    {
      id: 'p2',
      name: 'Brass Diya',
      category: 'Decor',
      price: 450,
      stock_quantity: 12,
      is_active: 1,
      image_url: 'https://cdn.ferasetu.com/shops/shop-123/products/diya.webp',
    },
  ];

  const resolved1 = resolveProductImageUrl(products[0]);
  assert.equal(resolved1, 'https://cdn.ferasetu.com/shops/shop-123/products/saree-real.webp');

  const slotHero = pickRealSlotImage(products, { slotIndex: 0 });
  assert.equal(slotHero.isRealProduct, true);
  assert.equal(slotHero.url, 'https://cdn.ferasetu.com/shops/shop-123/products/saree-real.webp');

  const slotCat = pickRealSlotImage(products, { preferredCategory: 'Decor' });
  assert.equal(slotCat.isRealProduct, true);
  assert.equal(slotCat.product?.id, 'p2');

  const heroProps = getOptimizedImageProps(slotHero.url, 'hero', 'Cotton Saree');
  assert.equal(heroProps.loading, 'eager');
  assert.equal(heroProps.fetchPriority, 'high');

  const cardProps = getOptimizedImageProps(resolved1, 'card', 'Cotton Saree');
  assert.equal(cardProps.loading, 'lazy');
  assert.equal(cardProps.decoding, 'async');

  const unsplashProps = getOptimizedImageProps('https://images.unsplash.com/photo-1578749556568-bc2c40e68b61', 'card', 'Demo');
  assert.ok(unsplashProps.src.includes('auto=format'));
  assert.ok(unsplashProps.srcSet && unsplashProps.srcSet.includes('640w'));

  // Empty products -> honest SVG placeholder, never stock Unsplash photo
  const emptySlot = pickRealSlotImage([], { fallbackLabel: 'Tea' });
  assert.equal(emptySlot.isRealProduct, false);
  assert.ok(emptySlot.url.startsWith('data:image/svg+xml'));
});

test('7. Prompt patcher executes smart redesign and applies AI OpenUI blocks live', () => {
  const initialState = {
    shopName: 'Kiran Mart',
    shopPhone: '919876543210',
    logoUrl: '',
    themeId: 'retail',
    overrides: {},
    sections: [createSectionFromComponent('hero', { headline: 'Old' })].filter(Boolean),
  };

  const redesignPatch = applyPromptPatchToStore('Redesign my store template, it looks bad', initialState);
  assert.equal(redesignPatch.matched, true);
  assert.equal(redesignPatch.shouldOpenCanvas, true);
  assert.ok(redesignPatch.nextState.sections.length >= 10);
  assert.ok(redesignPatch.tips.length >= 2);
  assert.ok(redesignPatch.nextState.sections.some((s) => s.type === 'collection-tabs'));
  assert.ok(redesignPatch.nextState.sections.some((s) => s.type === 'quick-order-bar'));

  const addComponentPatch = applyPromptPatchToStore('Add comparison table and stats strip', redesignPatch.nextState);
  assert.equal(addComponentPatch.matched, true);
  assert.ok(addComponentPatch.nextState.sections.some((s) => s.type === 'comparison-table'));
  assert.ok(addComponentPatch.nextState.sections.some((s) => s.type === 'stats-strip'));

  const aiReply = `Here is a crisp redesign:
\`\`\`openui
root = Page(theme="atelier", primary="#121212", accent="#B45309", radius="sharp", sections=[h, g, f])
h = Hero(variant="editorial", headline="Handloom Heritage", useRealProductImage=true, motion="slide-up")
g = ProductGrid(variant="editorial", columns=2, showStock=true)
f = Footer(variant="editorial", tagline="Crafted directly for you.")
\`\`\``;
  const openUiPatch = applyOpenUiBlockToStore(aiReply, initialState);
  assert.ok(openUiPatch);
  assert.equal(openUiPatch.nextState.themeId, 'atelier');
  assert.equal(openUiPatch.nextState.sections.length, 3);
  assert.equal(openUiPatch.nextState.sections[0].config.headline, 'Handloom Heritage');
});

test('8. RetailStorefrontTemplate contains zero fake ratings and uses real image resolver', () => {
  const retailPath = path.join(REPO_ROOT, 'frontend/src/storefront/templates/retail/RetailStorefrontTemplate.tsx');
  const src = fs.readFileSync(retailPath, 'utf8');
  assert.ok(!src.includes('4.9 (840+)'), 'Fake rating 4.9 (840+) must be removed');
  assert.ok(!src.includes('4.9 (128 reviews)'), 'Fake rating 4.9 (128 reviews) must be removed');
  assert.ok(src.includes('resolveProductImageUrl'), 'RetailStorefrontTemplate must resolve real uploaded product images');
  assert.ok(src.includes('getOptimizedImageProps'), 'RetailStorefrontTemplate must optimize images');
});

test('9. Motion AI Kit CSS linear() springs, MotionScore audit, and CSS keyframes are wired cleanly', () => {
  const snappy = generateCssSpringLinear({ visualDuration: 0.32, bounce: 0.25, samples: 14 });
  assert.ok(snappy.easing.startsWith('linear(') && snappy.easing.endsWith(')'));
  assert.ok(snappy.durationMs > 250 && snappy.durationMs < 600);
  // Bouncy spring should slightly overshoot 1.0 before settling
  const snappyStops = snappy.easing
    .slice('linear('.length, -1)
    .split(',')
    .map((n) => Number(n.trim()));
  assert.ok(Math.max(...snappyStops) > 1.0, 'Bouncy spring must overshoot 1.0');

  const gentle = generateCssSpringLinear({ visualDuration: 0.52, bounce: 0, samples: 14 });
  const gentleStops = gentle.easing
    .slice('linear('.length, -1)
    .split(',')
    .map((n) => Number(n.trim()));
  assert.ok(Math.max(...gentleStops) <= 1.001, 'Zero-bounce critically damped spring must not overshoot');

  // Good template -> S grade
  const cleanSections = [
    createSectionFromComponent('hero', { animation: getRecommendedPresetForSection('hero', 'retail') }),
    createSectionFromComponent('featured-product', { animation: getRecommendedPresetForSection('featured-product', 'bold') }),
    createSectionFromComponent('product-grid', { animation: getRecommendedPresetForSection('product-grid', 'retail') }),
    createSectionFromComponent('header', { animation: 'none' }),
  ].filter(Boolean);
  const cleanAudit = auditTemplateMotionScore(cleanSections);
  assert.equal(cleanAudit.grade, 'S');
  assert.equal(cleanAudit.issues.length, 0);

  // Bad template -> catches hero loop, grid jank risk, and ambient loop budget
  const noisySections = [
    createSectionFromComponent('hero', { animation: 'float' }),
    createSectionFromComponent('product-grid', { animation: 'spring-snappy' }),
    createSectionFromComponent('bento-grid', { animation: 'pulse' }),
    createSectionFromComponent('header', { animation: 'spring-snappy' }),
  ].filter(Boolean);
  const noisyAudit = auditTemplateMotionScore(noisySections);
  assert.ok(noisyAudit.score < 60, `Expected low MotionScore for noisy template, got ${noisyAudit.score}`);
  assert.ok(noisyAudit.issues.some((i) => i.code === 'HERO_LCP_LOOP'));
  assert.ok(noisyAudit.issues.some((i) => i.code === 'GRID_JANK_RISK'));
  assert.ok(noisyAudit.issues.some((i) => i.code === 'AMBIENT_LOOP_BUDGET'));
  assert.ok(noisyAudit.issues.some((i) => i.code === 'NAV_BOUNCE'));

  // All CSS animate-fera-* classes referenced by MOTION_AI_PRESETS exist in frontend/src/index.css
  const cssPath = path.join(REPO_ROOT, 'frontend/src/index.css');
  const css = fs.readFileSync(cssPath, 'utf8');
  for (const spec of Object.values(MOTION_AI_PRESETS)) {
    if (!spec.className) continue;
    assert.ok(css.includes(`.${spec.className}`), `Missing CSS rule .${spec.className} in index.css`);
  }
  assert.ok(css.includes('.animate-fera-marquee'), 'Missing .animate-fera-marquee in index.css');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Missing reduced-motion guard in index.css');

  // Prompt patcher applies CSS linear() springs via natural language
  const baseState = {
    shopName: 'Kiran Mart',
    shopPhone: '919876543210',
    logoUrl: '',
    themeId: 'retail',
    overrides: {},
    sections: [
      createSectionFromComponent('hero', { animation: 'none' }),
      createSectionFromComponent('product-grid', { animation: 'slide-up' }),
    ].filter(Boolean),
  };
  const springPatch = applyPromptPatchToStore('Make the template bouncy with spring motion', baseState);
  assert.equal(springPatch.matched, true);
  assert.equal(springPatch.nextState.sections[0].config.animation, 'spring-snappy');
  assert.equal(springPatch.nextState.sections[1].config.animation, 'none');
  assert.ok(springPatch.tips.some((t) => t.includes('MotionScore S')));
});
