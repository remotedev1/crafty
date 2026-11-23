# Crafty authentication UI redesign

## Scope

The five public authentication routes now share a premium, responsive editorial layout:

- `/sign-in`
- `/sign-up`
- `/forgot-password`
- `/reset-password`
- `/verify-email`

The design uses the existing local craft photo at `/storefront/cinematic/artisan.webp`, the project's burgundy/cream palette, a simple geometric mark, and consistent input/button components. No third-party UI package was added.

## What changed

- `src/app/(auth)/auth-experience.css`: responsive, reduced-motion-aware editorial layout and form styles, scoped to authentication screens.
- `src/modules/auth/components/auth-shell.tsx`: shared responsive auth shell, page titles, brand/return navigation, visual storytelling panel.
- `src/modules/auth/components/auth-form-elements.tsx`: shared accessible text fields, password show/hide controls, button loading states.
- Five auth form components: updated UI, consistent feedback states, maintained existing auth API calls, validation, and redirect destinations.
- `google-sign-in-button.tsx`: refined optional Google sign-in affordance.
- `form-status.tsx`: visual update with fallback Tailwind styles so other account pages using the component remain styled.
- Five auth route pages: refined presentation copy and shared visual content.

## Preserved behaviour

- Better Auth remains the sole authentication provider.
- Existing sign-in, sign-up, email verification, reset-password, session, and OAuth calls remain intact.
- The sign-in `callbackUrl` redirect flow is unchanged.
- Guest-only checks on public entry pages are unchanged.
- Sign-up client-side validation and password policy are unchanged.
- Password-reset confirmation and session-revocation assumptions follow existing configuration.
- Existing privacy-preserving messages for email recovery/verification are unchanged.

## Local verification

1. Keep your existing `.env` and `.env.test` files private and in your original project. They are not included in the shared source archive.
2. Install dependencies from your local environment: `npm ci`.
3. Run `npm run db:generate` and `npm run typecheck`.
4. Run `npm run lint` and `npm run build`.
5. Open each of the five routes at mobile, tablet, and desktop widths and test the complete authentication flows, including error/success states, keyboard navigation, password visibility, and optional Google OAuth.

**Validation performed in this workspace:** all modified TSX files passed TypeScript transpiler syntax checks. A static HTML/CSS visual preview was rendered and checked at 1440px and 390px with no horizontal overflow. Dependency installation timed out in this environment; a complete Next.js build, database-backed auth tests, and actual route rendering could not be verified here. The submitted source ZIP also does not contain a `tests/` directory, even though its package scripts reference tests.

## Install / merge

The patch ZIP preserves source-relative paths. Unzip it into the root of your original Crafty project and allow the listed files to overwrite their originals. It contains no environment files or databases.
