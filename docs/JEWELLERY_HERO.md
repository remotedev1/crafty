# Jewellery hero

All hero-specific source code is in `src/modules/storefront/components/jewellery-hero/`.
`kodagu-hero.tsx` remains the public-facing wrapper.

The hero has five slides and a five-second clock; slides 2–5 animate a stroke-drawn sketch into a jewellery image. Slide 1 retains the original artisan → jewellery intro. Backgrounds are subtle dark variations to keep the existing ivory typography readable. Pause and document visibility suspend the clock; selecting a slide or replay resets it. Reduced-motion users get a still hero without auto-advancing.

**Image note:** The source ZIP contained only two transparent jewellery photography assets (`kodagu/earring.webp` and `kodagu/necklace.webp`). Slides 2–5 intentionally reuse these reliable local assets instead of remote Unsplash URLs or opaque rectangular placeholder illustrations. Replace each scene's `image` in `hero-scene-carousel.tsx` with your own transparent cut-outs to give all scenes unique jewellery. Their SVG sketches are stylistic guides, not traced drawings of the photographs.

Checks in this package are limited by the original ZIP excluding its test files and the sandbox's dependency installation availability. In your project folder run `npm ci`, `npm run typecheck`, `npm run lint`, and `npm run test:e2e` with your usual local environment. Verify the five distinct slide labels over 25 seconds in a browser, plus pause/manual navigation/replay and `prefers-reduced-motion`.
