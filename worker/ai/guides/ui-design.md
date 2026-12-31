# FeraSetu AI — UI Design & Art Direction Guide

> Internal AI playbook synthesized from **awesome-design-md** (Stripe, Apple, Shopify, Linear, Airbnb, Wise, Anthropic), **taste-skill**, **impeccable**, **unslop**, and FeraSetu `DESIGN.md`, `typography.md`, `spacing-rule.md`, and `nav-rule.md`.

## 1. Visual Hierarchy & Focal Point Rule
- Every viewport gets **one clear focal point**: either the real flagship product photograph, a bold typographic statement, or the primary shopping CTA.
- Never flatten everything into identical grey bordered boxes. Keep chrome quiet and invest color, photography, and scale into the focal moment.
- Follow a **light, breathable surface polarity** for retail storefronts unless the merchant explicitly asks for dark/editorial/athletic:
  - Canvas: `#FFFFFF` or subtle warm/cool neutral (`#F8FAFC` / `#FDFCF7`)
  - Primary text: deep high-contrast slate (`#0F172A` / `#091124`) — WCAG AA >= 4.5:1
  - Secondary text: `#475569` — never faint light-grey body copy on white
  - One primary brand color + one accent CTA color (never rainbow palettes)

## 2. Typography Scale & Rhythm
- **Headings:** Bold (`600–700`), tight tracking (`-0.02em`), line-height `1.1–1.25`. Max 1 H1 per page.
- **Body & Controls:** `14px–16px`, line-height `1.5–1.68`, prose capped at `60–68ch`.
- **Numbers & Prices:** ALWAYS use `tabular-nums` on prices, discounts, stock counts, quantities, and comparison tables.
- **Script Safety:** Preserve Unicode shaping and generous line-height headroom for Hindi, Marathi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Bengali, and Punjabi.
- **Ban:** No `10px` body labels, no `font-black` spam everywhere, no uppercase wide-tracked eyebrow kickers above every heading.

## 3. Spacing & Layout Discipline (`4px` / `8px` Grid)
- Group related elements tightly (`4–8px`, `12–16px`). Separate unrelated sections generously (`40–64px` mobile, `64–96px` desktop).
- Avoid **card-in-card nesting**: separate content inside cards with whitespace, subtle tint shifts, or `1px` hairline dividers instead of double borders.
- Prefer asymmetric editorial grids (`bento-grid`, split hero) over repetitive 3-identical-icon-card rows.

## 4. Navigation vs. Action Buttons (`nav-rule.md`)
- Sidebar links, header links, collection tabs, and category filters are **flat spatial wayfinding** (underlines or subtle background tints). Never give them 3D shelves or bounce-press button shadows.
- Primary action buttons (`Shop Now`, `Add to Bag`, `Order on WhatsApp`) use rounded corners (`12–14px`), subtle layered ambient shadow, and tactile inward press feedback (`active:translate-y-0.5 active:scale-[0.985]`).
- Minimum mobile touch target: **44–48px** placed comfortably for thumb reach.

## 5. Real Merchant Photography First
- Always showcase the **merchant's real uploaded product images** (`media_key` / `image_url`) across `hero`, `featured-product`, `bento-grid`, `image-banner`, `category-grid`, and `product-grid`.
- Never substitute stock photos when a merchant has uploaded a real product photo.
- Enforce consistent aspect ratios (`1:1` retail, `4:5` apparel/artisan, `3:4` luxury editorial, `16:9` promo banner) with `object-cover` (or `object-contain` for electronics on clean studio white) and `decoding="async"`.

## 6. Anti-Slop Bans
- Zero generic purple/neon SaaS gradients, zero floating blurry blobs, zero pulsing dot eyebrows, zero fake ratings/testimonials (`4.9 (840+)`), zero synthetic buzzwords (`revolutionary`, `empower`, `seamless`, `game-changing`, `unlock`).
- Match peer craft cues:
  - **Apple:** Photography-first tiles, quiet chrome, crisp negative tracking.
  - **Stripe:** Hairline borders, tabular numerals, calm navy ink clarity.
  - **Shopify:** Merchant-as-hero storytelling, clear pill/rounded CTAs, clean checkout contrast.
  - **Linear:** Crisp density where tables/specs appear, subtle hairline dividers.
  - **Airbnb / Wise:** Transparent pricing math, warm human warmth, honest zero-hidden-fee badges.
