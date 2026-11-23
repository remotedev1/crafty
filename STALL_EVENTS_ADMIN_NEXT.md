# Crafty — stall-events admin integration

## New behavior
- `/admin/stall-events` is protected by the existing `settings.manage` permission and the canonical admin route policy.
- Admins with permission can create, edit, publish, cancel or delete a stall event.
- Event data is stored in the new `stall_event` table. Image URLs can be copied from the existing media library, with up to twelve ordered images.
- Publication requires title, meaningful description, start date, venue and at least one image.
- The public homepage reads **only** `PUBLISHED` records and derives past/upcoming from the end date. If nothing is published, it shows a minimal "next market" message.
- The original five-scene hero and footer remain untouched.
- Thumbs-up interaction is **still temporary client-side state**; no visitor identifier or persistent reaction count is created in this phase.

## Applying the patch
1. Back up your existing project and database.
2. Extract patch in the project root, retaining folder structure.
3. Run `npm ci` if dependencies are missing.
4. Run `npm run db:validate`, `npm run db:generate`, and `npm run db:deploy` using your intended database connection. This adds `stall_event` without changing existing tables.
5. Run `npm run typecheck`, `npm run lint`, and `npm run build`.
6. Sign in as a user with `settings.manage`; open **Admin → Stall events**.
7. Create a draft, add image links from Admin Media, venue, and UTC event date/time; publish after confirming details.
8. Verify public page and event dialog across desktop and mobile.

## Validation in this environment
- `node scripts/verify-stall-events-static.mjs`: passed.
- Prisma generation, TypeScript, lint, build, database integration and Playwright: **not run** because the extracted archive has no installed node_modules dependencies or live database connectivity.

## Further work
- Media upload / reordering UI connected directly to ImageKit rather than URL fields.
- Store event appreciation with anonymous visitor protection, server-side deduplication, rate limits and auditable counts.
- Admin confirmations, optimistic update/error states, per-event analytics, time-zone-specific input and end-to-end CRUD tests.
