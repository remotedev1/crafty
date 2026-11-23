# Fix: /admin/stall-events crashes on `findMany`

## Root cause

The project archive contained an older `src/generated/prisma` client that did not include the `StallEvent` / `StallEventReaction` delegates, even though both models exist in `prisma/schema.prisma`. Calling `prisma.stallEvent.findMany()` on that client crashes with `Cannot read properties of undefined (reading 'findMany')`.

## Fix on your Windows project

1. Stop the Next.js development server.
2. From `D:\2026\projects\crafty` run `npm run db:generate`.
3. Run `npm run prisma:check:events` and ensure it reports both models present.
4. If the new migrations have not been applied, take a DB backup, confirm `DATABASE_URL`, then run `npm run db:deploy`.
5. Restart with `npm run dev:clean`.

With this patch `npm run dev`, `npm run dev:clean`, `npm run typecheck`, and both production build variants now regenerate/verify the Prisma client automatically.

**Do not run `prisma db push` as a substitute for reviewed migrations in production.**

## Verification in patch environment

The source schema includes both models; existing archived generated files do not. The verification script intentionally flags the old client. Installing Prisma dependencies and running `prisma generate` or live migrations is not possible in this offline archive environment, so production runtime remains unverified.
