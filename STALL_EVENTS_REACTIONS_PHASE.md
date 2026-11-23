# Phase: persistent event appreciation

- Anonymous httpOnly SameSite=Lax 256-bit visitor cookie, issued when reading event reaction state. No names, emails or IP addresses are stored in the reactions table. Clearing cookies or using another browser creates a new identity; this is abuse resistance, not proof of a unique human.
- Published events only. GET returns visitor state and live reaction count; POST enforces same-origin, boolean validation, visitor-token check, 20 requests/minute per token in the shared PostgreSQL abuse rate limit, and idempotent toggle-to-state via Prisma.
- A unique constraint on (eventId, visitorHash) protects against duplicates; deleting an event cascades its reactions.
- Storefront cards and detail dialog use server-backed state, explicit loading and errors. Admin event list shows aggregate counts.
- Migration: `20261117120000_stall_event_reactions`. Back up database first, run `npm run db:deploy` and `npm run db:generate`, then typecheck, lint, tests, and build.
- Future enhancements: event analytics history, image management via ImageKit, stronger anti-abuse checks if required.
- This archive has no node_modules or connected database. Full Prisma generation, TypeScript, database tests, and browser verification are not claimed.
