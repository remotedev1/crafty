# Crafty — Once-per-visit hero introduction and Unsplash editorial imagery

## Behaviour

- The artisan photograph captioned “Every masterpiece begins by hand.” is shown only on the **first hero presentation per browser-tab visit**. React's development Strict Mode effect replay cannot re-claim it, and the carousel can still repeat all five jewellery scenes every nine seconds per slide.
- The artisan image is **not replayed** by carousel loops, manual slide selection, or the hero replay button. Slide 1 subsequently displays the finished earring.
- This uses `sessionStorage` key `crafty:artisan-intro-seen:v1`. Closing the tab ends the visit. When storage access is disabled, the hero gracefully falls back to the introductory presentation.
- Typographic heading, original hero button copy and 9s slideshow configuration are unchanged.

## Unsplash images

- New `src/modules/storefront/editorial-images.ts` contains six curated Unsplash photographs for earrings, necklaces, rings, bracelets, ceremonial and everyday jewellery.
- Empty category/collection image cards and detail-page banners now use relevant Unsplash photography.
- Product cards, product galleries, and recently-viewed products missing photographs use a category-sensitive editorial image, **clearly marked “Illustrative photo”**. Images uploaded by staff remain authoritative; none are overwritten.
- Existing artisan footage, hero jewellery images, event photographs and admin image settings remain unchanged.
- The references are direct `images.unsplash.com` HTTPS URLs and require an internet connection. If you need guaranteed offline imagery, download and self-host the licensed Unsplash images before release.

## Checks

Added Vitest unit tests for the once-per-session helper and curated image matching. These tests can be run in the working project with installed dependencies:

```bash
npx vitest run tests/unit/storefront
npm run typecheck
npm run lint
npm run build
```

Do not interpret source-level smoke checks as a full Next.js build or actual browser confirmation.
