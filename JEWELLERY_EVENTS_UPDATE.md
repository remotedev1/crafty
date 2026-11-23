# Crafty luxury storefront and stall-events update

- The existing five-scene hero has not been edited.
- Homepage categories/collections, events showcase, arrivals, studio, signup and dark luxury footer.
- Events are illustrative until real published event records are available. Gallery auto-advances for multiple images, pauses after manual navigation, supports swipe, keys, Escape, focus trap and reduced motion.
- Thumbs up is client-side visit-only demo state; no database writes or real totals. `EventReactionsRepository` defines the future persistence boundary.
- Events support optional address, venue, maps URL, dates and stall number. None is invented in showcase samples.
- Use `node scripts/verify-stall-events-static.mjs` for dependency-free source smoke tests.
- Typecheck and browser tests were not completed because the extracted project has incomplete npm dependencies (TS2688 missing type definitions). Run `npm ci`, `npm run typecheck`, `npm run lint` and Playwright locally.
- To apply the patch, extract files into the project root, keeping their relative paths. Back up the project first.
