# FeraSetu AI — Motion & Interaction Physics Guide (Motion AI Kit Aligned)

> Internal AI playbook governing storefront motion, CSS `linear()` springs, transitions, micro-interactions, and MotionScore performance budgets. Synthesized from Motion AI Kit (`npx motion-ai` / `motiondivision/ai-kit`) for zero-bundle-bloat storefront templates.

## 1. Purposeful Motion Principle
- Motion must **clarify hierarchy, confirm user action, or orient navigation** — never distract or slow down a shopper trying to buy.
- Target **<400ms feedback** (Doherty Threshold) for taps, cart additions, quantity steppers, and filter switches.
- **Zero-JS CSS First:** Prefer GPU-accelerated CSS transitions, keyframes, and `linear()` spring curves over heavy JS runtime libraries on merchant storefronts.

## 2. Approved Storefront Motion Presets (Including CSS `linear()` Springs)
| Preset | CSS / Behavior | Best Used For | Duration & Curve |
| :--- | :--- | :--- | :--- |
| `none` | Static, instant paint | Dense electronics tables, fast kirana catalogs | `0ms` |
| `fade-in` | Opacity `0 → 1` | Announcement bars, story quotes, footers | `320ms cubic-bezier(0.22, 1, 0.36, 1)` |
| `slide-up` | `translate3d(0, 14px, 0) → 0` + opacity | Hero content, featured product, bento highlights | `420ms cubic-bezier(0.16, 1, 0.3, 1)` |
| `scale-up` | `scale(0.97) → 1` + opacity | Promo banners, spotlight product cards | `360ms cubic-bezier(0.16, 1, 0.3, 1)` |
| `spring-snappy` | `translate3d(0, 10px, 0) scale(0.98) → 0` | Action callouts, featured badges, promo cards (`bounce: 0.25`) | `360ms linear(...)` CSS spring |
| `spring-smooth` | `translate3d(0, 14px, 0) → 0` + opacity | Hero text, bento cards, editorial reveals (`bounce: 0.12`) | `460ms linear(...)` CSS spring |
| `spring-gentle` | `scale(0.975) translate3d(0, 8px, 0) → 0` | Warm boutique, artisan, & cafe sections (`bounce: 0.05`) | `540ms linear(...)` CSS spring |
| `float` | Gentle vertical `4px` ambient drift | Single hero badge/spotlight only (never whole grid) | `4.5s ease-in-out infinite` |
| `pulse` | Subtle opacity breathing | Single live indicator only (never large surfaces) | `2.4s ease-in-out infinite` |
| `ticker` | Linear horizontal GPU `translate3d` marquee | Announcement / promise ticker bar (pauses on hover) | `24–36s linear infinite` |

## 3. CSS Spring Generation (`linear()` Physics)
- Inspired by Motion AI Kit's CSS spring generator: express feel via `visualDuration` and `bounce` (e.g., snappy `0.36s / 0.25`, smooth `0.46s / 0.12`, gentle `0.54s / 0.05`).
- Always provide a `cubic-bezier(0.16, 1, 0.3, 1)` fallback declaration immediately before `linear(...)` for older mobile WebViews.
- Never load heavy spring JS physics loops on static merchant storefront sections when a CSS `linear()` curve achieves 60fps natively.

## 4. MotionScore Performance Doctor Rules (S-Grade Target)
- **Compositor-Only Properties:** Animate **only** `transform`, `opacity`, and `clip-path`. Never animate `width`, `height`, `top`, `left`, `margin`, `padding`, or `filter: blur()` continuously (triggers layout/paint jank, dropping MotionScore to D/F).
- **LCP Hero Protection:** Above-the-fold hero product image paints immediately (`loading="eager"`, `fetchPriority="high"`, `opacity: 1`) with zero fade-in delay hiding it.
- **Loop Budget:** Limit infinite ambient loops (`float` / `pulse`) to **at most 1 section** per page. Never apply `float` or `scale-up` across an entire dense `product-grid`.
- **Stagger Restraint:** Keep reveal stagger tight (`40–80ms` between siblings, max 4–6 items).
- **Reduced Motion:** Always guard animations with `@media (prefers-reduced-motion: reduce)`.
- **No Heavy 3D:** Never load Three.js, WebGL shaders, or heavy particle scripts on transactional merchant storefronts or checkout pages.

## 5. Tactile Press Physics (Buttons Only)
- Hover lift: `translateY(-1px)` + soft shadow deepening (`180ms ease-out`).
- Active press: `translateY(1.5px) scale(0.985)` + tight inset shadow (`120ms ease-out`).
- Never apply tactile press shelves or spring bounce physics to navbar links, tabs, or category filters (`nav-rule.md`).

## 6. Disclosure & Accordion Fluidity
- FAQ accordions, product detail sheets, and cart drawers should expand smoothly using `duration-500` to `duration-700` with `ease-[cubic-bezier(0.16,1,0.3,1)]` so they feel calm and intentional instead of snapping.

## 7. Product Image Motion
- Subtle hover zoom on product cards: `scale(1.04)` over `450ms ease-out` clipped inside `overflow-hidden`.
