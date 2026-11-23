# Jewellery hero — five unique scenes

This update preserves the existing typography, CTA layout, and first craftsmanship-to-earring experience. Four further scenes use a necklace, handcrafted bracelet, engraved bangles, and gemstone ring. The last three have new locally bundled campaign artwork at `public/storefront/kodagu/{bracelet,bangles,ring}-hero.webp`; they do not depend on a remote image host. These new pictures are illustrative and are not catalogue product photos.

Each scene runs for **9 seconds** (45 seconds per full loop). The sketch draws during approximately the first 3 seconds, the jewellery materialises over the first 5.2 seconds, and the finished image stays in view for several seconds. Slide-to-slide palette opacity transitions run for 1.35 seconds. The Heirloom uses a soft antique-gold / taupe colour palette. Existing pause, replay, keyboard-accessible manual slide selectors, and reduced-motion safeguards are preserved.

Files changed:
- `src/modules/storefront/components/jewellery-hero/hero-scene-carousel.tsx`
- `src/modules/storefront/components/jewellery-hero/hero-scene-carousel.module.css`
- `src/modules/storefront/components/jewellery-hero/jewellery-hero.tsx` (comment only; typography unchanged)
- `public/storefront/kodagu/bracelet-hero.webp`
- `public/storefront/kodagu/bangles-hero.webp`
- `public/storefront/kodagu/ring-hero.webp`
- `scripts/verify-hero-scenes.mjs`

Smoke check: `node scripts/verify-hero-scenes.mjs`.

Validation note: this environment has incomplete npm dependencies, so `tsc --noEmit` cannot load its type libraries. A browser test of the 45-second carousel is still recommended on the normal development workstation (`npm ci`, `npm run typecheck`, `npm run dev`).
