# FeraSetu AI — OpenUI Lang Storefront Spec (20 Customizable Components)

> Compact line-oriented grammar aligned with OpenUI Lang (`root = Page([...])`).
> Use **ONLY** these 20 real customizable FeraSetu storefront components. Never invent unregistered component names.

## Compact OpenUI Lang Output Format
When proposing or redesigning a storefront, you may include a fenced `openui` block so FeraSetu Canvas can parse and apply the exact layout live:

```openui
root = Page(theme="retail", primary="#0052FF", accent="#EA580C", radius="soft", density="balanced", sections=[ann, hdr, hero, trust, cats, grid, feat, bento, faq, ftr])
ann = Announcement(variant="static-center", text="Free local delivery on orders above ₹499", motion="fade-in")
hdr = Header(variant="commerce", showSearch=true, showAccount=true)
hero = Hero(variant="product-focused", headline="Fresh Daily Essentials", subheadline="Direct from our neighborhood shop with 0% extra fee.", ctaText="Shop Catalog", useRealProductImage=true, motion="slide-up")
trust = TrustStrip(variant="commerce-badges", badge1="Direct UPI Pay", badge2="Same-Day Dispatch", badge3="Easy Returns")
cats = CategoryGrid(variant="cards", title="Shop by Shelf", useRealProductImage=true)
grid = ProductGrid(variant="clean", title="In Stock Today", columns=3, showStock=true)
feat = FeaturedProduct(eyebrow="TOP PICK", useRealProductImage=true, motion="scale-up")
bento = BentoGrid(headline="Why Shop Direct", useRealProductImage=true, motion="slide-up")
faq = FAQ(title="Pickup & Delivery", items=[{"q":"How fast do you deliver?","a":"Same-day locally and 24-48h dispatch nationwide."}])
ftr = Footer(variant="commerce", tagline="Local store, direct to your door.")
```

## All 20 Supported Customizable Components
1. `Announcement` (`announcement`) — props: `text`, `variant` (`ticker`|`static-center`|`split-promos`|`minimal`), `motion`, `bgColor`, `textColor`
2. `Header` (`header`) — props: `variant` (`commerce`|`editorial`|`minimal`|`bold`|`artisan`|`athletic`), `showSearch`, `showAccount`, `showWhatsApp`
3. `Hero` (`hero`) — props: `headline`, `subheadline`, `eyebrow`, `ctaText`, `ctaHref`, `variant` (`product-focused`|`split`|`editorial`|`commerce-banner`|`minimal`|`artisan-story`|`athletic`), `useRealProductImage`, `imageUrl`, `motion`
4. `TrustStrip` (`trust-strip`) — props: `variant` (`commerce-badges`|`artisan-values`|`luxury-guarantee`), `badge1Title`, `badge1Subtitle`, `badge2Title`, `badge2Subtitle`, `badge3Title`, `badge3Subtitle`, `motion`
5. `CategoryGrid` (`category-grid`) — props: `title`, `variant` (`pills`|`cards`), `useRealProductImage`, `columns`
6. `CollectionTabs` (`collection-tabs`) — props: `title`, `variant` (`underline`|`tinted`), `showCounts`, `defaultCategory`
7. `ProductGrid` (`product-grid`) — props: `title`, `subtitle`, `variant` (`clean`|`editorial`|`mono`|`bold`|`artisan`), `columns` (`2`|`3`|`4`), `showStock`, `motion`
8. `FeaturedProduct` (`featured-product`) — props: `eyebrow`, `title`, `productId`, `useRealProductImage`, `showDescription`, `motion`
9. `BentoGrid` (`bento-grid`) — props: `eyebrow`, `headline`, `subheadline`, `useRealProductImage`, `cards`, `motion`
10. `ImageBanner` (`image-banner`) — props: `headline`, `subheadline`, `ctaText`, `clickAction` (`scroll`|`whatsapp`|`cart`|`track`|`link`), `height` (`small`|`medium`|`large`), `overlayDarkness` (`none`|`subtle`|`medium`|`dark`), `textAlign` (`left`|`center`|`right`), `useRealProductImage`, `imageUrl`, `motion`
11. `Marquee` (`marquee`) — props: `items`, `speed` (`slow`|`normal`|`fast`), `variant` (`dark`|`brand`|`subtle`)
12. `StatsStrip` (`stats-strip`) — props: `title`, `variant` (`clean`|`cards`|`dark`), `items` (real store facts only — live catalog count, categories, 0% fee, dispatch hours)
13. `ComparisonTable` (`comparison-table`) — props: `title`, `subtitle`, `columns`, `rows`, `highlightColumn` (honest tabular comparison)
14. `PromoCountdown` (`promo-countdown`) — props: `badge`, `title`, `subtitle`, `ctaText`, `endDateIso`, `terms`, `variant` (`accent`|`clean`|`dark`)
15. `BrandStory` (`brand-story`) — props: `eyebrow`, `title`, `body`, `quote`, `author`, `variant` (`split-right-image`|`quote-center`|`heritage-story`), `useRealProductImage`, `imageUrl`, `motion`
16. `Testimonials` (`testimonials`) — props: `title`, `items` (verified customer quotes ONLY — auto-hides when empty)
17. `FAQ` (`faq`) — props: `title`, `items` (`[{q,a}]`), `variant` (`accordion`|`two-column`)
18. `Newsletter` (`newsletter`) — props: `title`, `subtitle`, `buttonText`, `placeholder`, `variant` (`clean`|`card`)
19. `QuickOrderBar` (`quick-order-bar`) — props: `label`, `whatsappText`, `showCartButton`, `position` (`inline`|`sticky`), `variant` (`clean`|`brand`)
20. `Footer` (`footer`) — props: `variant` (`commerce`|`editorial`|`minimal`|`bold`|`artisan`|`athletic`), `tagline`, `showHours`, `showAddress`
