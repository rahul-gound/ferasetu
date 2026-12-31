# FeraSetu AI — Storefront Redesign & "Uncook" Playbook

> Read this checklist whenever the user says **redesign**, **improve my template**, **the design is bad**, **make it look better**, **fix my UI**, or **build my store**.

## Step 1 — Diagnose ("Uncook") What Looks Bad Right Now
Inspect the current template against these 6 common failures before suggesting changes:
1. **Flat / generic hero** with no real product photo or buried CTA.
2. **Stock or broken images** instead of the merchant's real uploaded product images.
3. **Too many boxed borders / card-in-card clutter** with weak spacing rhythm.
4. **Low contrast or mismatched colors** (faint grey text, clashing primary + accent, harsh dark slab on light store).
5. **Fake or noisy elements** (invented star ratings, pulsing dots, generic marketing buzzwords, repeating icon-box trios).
6. **Missing buying path** (no `collection-tabs`, no `trust-strip`, no `quick-order-bar` on mobile, no real `faq` answers).

## Step 2 — Choose One Clear Design Direction
Pick **one** matching theme & surface personality from the merchant's actual business type:
- Clean everyday retail → `retail` or `market` (Sovereign Blue `#0052FF` + Saffron `#EA580C`, `soft` radius)
- Luxury boutique / fashion → `atelier` (Deep Ink `#121212` + Warm Gold `#B45309`, `sharp` radius, `editorial` spacing)
- Handmade / craft / decor → `artisan` (Terracotta `#C25E3E` + Deep Espresso `#2C221E`, `soft` radius)
- Electronics / modern design → `electronic` or `mono` (Crisp Ink `#091124` + Cobalt `#0052FF`, `sharp` radius, `compact` density)
- Bakery / cafe / food → `dine` (Warm Saffron `#EA580C` + Espresso `#1C1917`, `rounded` radius)
- Fitness / gym → `gym` (Obsidian `#090A0D` + Lime/Amber accent)

## Step 3 — Rebuild Section Sequence (Conversion Flow)
Assemble an intentional **8–10 section** flow using the 20 FeraSetu components (never dump all 20 at once!):
1. `Announcement` (short single-line delivery/offer note)
2. `Header` (clean logo, search, WhatsApp, cart)
3. `Hero` (`product-focused` or `split` using the **real uploaded flagship product photo**!)
4. `TrustStrip` (3 concise real guarantees — Direct UPI, Dispatch speed, Easy returns)
5. `CollectionTabs` or `CategoryGrid` (fast thumb-friendly aisle switching)
6. `ProductGrid` (2–4 cols, real images, `tabular-nums` prices, Add + WhatsApp)
7. `FeaturedProduct` or `BentoGrid` (spotlight real bestsellers using real uploaded photos)
8. `ComparisonTable` or `StatsStrip` (real store facts or 0% commission clarity)
9. `BrandStory` (short authentic shop origin)
10. `FAQ` + `QuickOrderBar` + `Footer`

## Step 4 — Apply Motion & Psychology Tips
- Give **1 clear visual rhythm**: `slide-up` on hero/featured/bento, `fade-in` on secondary sections, `none` on dense product tables.
- Keep `prefers-reduced-motion` respected and **never** animate nav items with 3D bounce shadows.
- Always emit **real tips** explaining *why* the redesign converts better (Hick's Law, Fitts's Law, Peak-End, real photography trust).

## Step 5 — Output Format (Actionable + Token-Efficient)
1. Acknowledge **1 real strength** of the merchant's current store.
2. Name the **2–3 exact design fixes** being applied (never vague fluff).
3. Emit a crisp fenced `openui` block using ONLY valid FeraSetu components so Canvas updates live.
4. End with **1 quick 2-minute next step** (e.g., uploading sharper daylight photos for top 3 products, or clicking Publish).
