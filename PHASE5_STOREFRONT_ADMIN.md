# Crafty — Phase 5: Jewellery storefront & stall-event admin

Source of truth: `crafty-event-reactions-project.zip` (latest Phase 4 archive), not the older `craftyy.zip`.

## Storefront updates
- Home page under the five-slide hero: refined category, curated collection, arrivals, maker story, and closing sections. The hero source and imagery have not been changed.
- Shared, accessible catalogue design with arched category images, editorial collection cards, mobile-visible product actions, product labels, wishlist positioning, pricing and swatches, and a styled empty state.
- Responsive espresso-and-champagne footer, retaining business-configured brand, contact and social links.
- CSS is scoped into `jewellery-home.module.css`, `jewellery-catalogue.module.css`, and `jewellery-footer.module.css` to avoid altering the cinematic hero.

## Admin work begun
- `/admin/stall-events` now has a two-column event editor, image previews, alt-text editing, image reordering, direct ImageKit upload, selection of existing event-folder media, URL fallback, and a 12-image limit.
- Editor lets admins enter times in their device timezone and serializes them as UTC before submission.
- Publication requires a start time, venue, and at least one image. New publishing requests require an explicit confirmation. Deleting requires confirmation.
- Event dashboard shows published events, drafts and total appreciation reactions (up to the most recent 100 listed).
- New `/api/admin/stall-events/media` endpoint checks `settingsManage`, enforces origin validation on POST, and verifies uploads from the `/crafty/stall-events/` folder with the `crafty-stall-event` tag before synchronizing media metadata.
- Event gallery input is validated server-side; audit log changes to events are written transactionally.
- Added `tests/unit/stall-events/validation.test.ts`.

## Important setup
- No new Prisma migration is required by this phase; it relies on Phase 3 and 4 migrations already being applied.
- Configure the existing ImageKit account variables to enable event gallery uploads and browsing. Uploaded images remain in ImageKit when an event is deleted (they may be used elsewhere).
- The event management route remains permission-protected by the existing admin policy registry.

## Checks performed in this environment
- TypeScript syntax parsing passed for all 14 changed/new TS/TSX files inspected.
- Relative and @-alias source imports resolved for the updated components (43 references).
- Pure event validation logic passed 9 runtime assertions (valid/duplicate/unsafe images, date and map validation).
- New CSS modules passed stylesheet syntax parsing.
- The prior hero files were left byte-for-byte unchanged.

## Checks not performed
- Full `npm run typecheck`, `npm run lint`, `npm run build`, Vitest and Playwright suites were not runnable: dependencies are absent from the extracted source archive, and offline `npm ci` cannot fetch uncached `zod-validation-error@4.0.2`.
- No live ImageKit account or PostgreSQL database was connected. Direct uploads and saving edits require verification in the user's configured environment.

## After applying patch
```bash
npm ci
npm run db:generate
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm run dev
```
Check product/collection cards, footer, and the admin event page at `/admin/stall-events`. For gallery uploads, ensure ImageKit keys are configured and verify a full upload -> save draft -> publish -> visitor gallery flow.

## Scope notes
- This phase focuses on existing catalogue UI and event administration; it does **not** change checkout, stock, inventory, or the cinematic hero.
- Admin media drag-and-drop and in-place calendar/map picker are not part of this patch; accessible reorder buttons are available.
