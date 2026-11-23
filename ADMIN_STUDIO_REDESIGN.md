# Crafty Studio — Admin Dashboard + Customer Session Retention

## Scope

This update builds on `Crafty-Auth-and-Account-Redesigned-Source.zip` without replacing Better Auth, Prisma, or existing admin permissions.

### Customer sessions
- Customer accounts keep the five most recently created sessions in the `session` table.
- Older customer sessions are revoked after new sign-ins via `databaseHooks.session.create.after`.
- PostgreSQL advisory transaction locking helps serialize concurrent cleanup requests for a given customer.
- The active sessions page lists at most five non-expired sessions, newest sign-in first, and explains the limit.
- Staff-only accounts (without a CUSTOMER role) are untouched.
- Existing accounts with more than five saved sessions can be trimmed with a one-time, explicit CLI command.

**Before applying the historic cleanup:** confirm you are pointing at the intended database; revocation will sign out older devices.

```bash
npm run auth:trim-customer-sessions
# Review the preview counts. To revoke historic records:
npm run auth:trim-customer-sessions -- --apply
```

The CLI defaults to a read-only preview. New logins enforce the limit automatically without running this command.

### Admin UI changes
- `/admin` is redesigned with a Crafty atelier hero, live summary cards, permission-aware shortcuts, and stock/draft/reservation follow-up signals.
- Sidebar has accessible mobile navigation, persistent collapse state on desktop, grouped navigation, and an active-route indicator.
- Navbar has breadcrumbs, global page search, theme toggle, storefront link, and account menu.
- Search supports title/description/keyword matching, keyboard arrow navigation, Enter, Escape, Ctrl/Cmd+K, and a direct product-catalogue lookup using existing `?q=` filtering. It does **not** search users or online-order records directly.
- Shared admin footer includes documentation, permitted settings, and storefront links.
- Responsive and dark-mode styling is added to `src/app/globals.css`.
- All existing admin routes, RBAC checks, DB schemas, and business actions stay intact.

### Validation
- 15 modified/new TypeScript and TSX files passed syntax/transpilation diagnostics.
- Focused script assertions for search ranking and five-session selection passed (7 checks).
- Added Vitest cases in `tests/unit/admin/` and `tests/unit/auth/` for running in a fully installed local workspace.
- A complete `next build` and database-backed session integration test could not be executed in this environment because the extracted `node_modules` package directories contain no installed dependencies.

After replacing files in your workspace:
```bash
npm install
npm run db:generate
npm run typecheck
npx vitest run tests/unit/admin/admin-search-index.test.ts tests/unit/auth/session-retention-policy.test.ts
npm run build
```

## Important
- No database schema migration required.
- Do not ship `.env`, `.env.test`, login tokens, or connection strings inside shared ZIP files.
- Apply the one-time cleanup deliberately after confirming DB backups and intended deployment database.
