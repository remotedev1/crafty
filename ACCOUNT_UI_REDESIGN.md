# Crafty — Account Atelier UI Redesign

## Scope

This source update continues the existing public authentication redesign and gives customer account pages one cohesive, responsive visual language.

### Redesigned screens

| Route | Updated elements |
| --- | --- |
| `/account` | Jewellery editorial welcome, account status, destination cards, security and custom-request sections |
| `/account/orders` | Order-history rows, status badges, order summaries, empty state |
| `/account/orders/[id]` | Itemized order details, delivery address, payment summary |
| `/account/requests` | Customer enquiries, tracking links, new request action, empty state |
| `/account/reviews` | Review summaries, ratings, moderation notes, existing edit/withdraw flows |
| `/account/security` | Verification/account status, password-reset and session links, session management |
| `/account/security/sessions` | Active-device list, revoke actions, session metadata and bulk session controls |
| `/wishlist` | Storefront-compatible saved-pieces presentation, sharing controls and empty state |

### Shared building blocks

- `src/app/account/layout.tsx` — one account topbar, sidebar/navigation, sign out, and page content slot.
- `src/app/account/account-experience.css` — scoped editorial design system in ivory, wine, muted gold and warm beige; tablet and mobile breakpoints.
- `src/modules/auth/components/account-navigation.tsx` — active-route navigation without additional dependencies.
- `src/modules/auth/components/account-ui.tsx` — reusable icons, page headings, empty states, and back link.

## Preserved functionality

Customer data is still loaded by the existing server-side `requireSession` and per-user repository queries. Existing order status, payment refresh, review withdrawal server action, enquiry tracking token links, email verification status, per-device session revocation, other-device revocation, global sign-out and wishlist share/persistence are unchanged.

No schema migrations, auth-provider changes, API contract changes, or new runtime dependencies are introduced.

## Validation performed

- Parsed the updated TSX files with the TypeScript transpiler: no syntax errors.
- Rendered a **static mock-data visual preview** of the shared dashboard CSS at 1440px and 390px; no horizontal page overflow detected.
- **Not verified:** full `next build`, React rendering connected to the actual API/database, and automated integration/e2e tests. The supplied source copy contains an empty `node_modules`, and the archive does not include a `tests/` directory. Run the commands below on your development machine with dependencies installed and the normal test environment.

## Local verification

```bash
npm ci
npm run db:generate
npm run typecheck
npm run lint
npm run build
```

Also browse the account routes while signed in, with empty and populated data, and verify order ownership, review withdrawal, wishlist sharing, and session actions. Do not use a production database for destructive testing.
