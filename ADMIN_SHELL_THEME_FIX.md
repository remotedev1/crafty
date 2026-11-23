# Crafty Studio — Sidebar, Header, and Theme Corrections

This patch builds directly on **Crafty-Complete-Admin-Redesigned-Source.zip**.

## Changes

- **Sidebar collapse:** A dedicated always-visible-on-desktop toggle sits at the top of the sidebar. The compact state is 5.25rem wide, keeps icons centred, retains accessible names and native link titles, and persists the desktop state across navigation using the `crafty-admin-sidebar` localStorage key. The mobile drawer continues to use its full-width labels regardless of the desktop collapse preference. The existing Escape-to-close and scroll-lock behaviour remain.
- **Simplified header:** Removed decorative breadcrumb kicker, redundant storefront shortcut, theme glyph, and account-chevron icon. Kept breadcrumbs, global search with Ctrl/Cmd+K, the mobile menu, a compact text-based Appearance selector, and the account menu (security / storefront / sign out).
- **Theme synchronisation:** The initial HTML head script and the interactive selector now share `crafty-theme` with `system`, `light`, and `dark` values, and update `data-theme`, `data-theme-preference`, `.dark`, and `color-scheme` together. The initial script runs before hydration, preventing unwanted theme flashes on reload/navigation; older `theme` values are read as a fallback.
- **Light/dark styling:** The sidebar, header, footer, forms, global search, dashboard panels, and stall-event admin screens use the existing theme tokens. Admin primary actions now use `text-primary-foreground` so light text on dark primary and dark text on light primary both have readable contrast.
- No changes to authentication, permissions, database tables, customer session retention, or business actions.

## Manual checks after applying

1. Start the app and sign in as an administrator. At `/admin`, collapse the desktop sidebar. Its icons should remain centred and clickable; expand it again and confirm labels return. Refresh the page while collapsed to confirm persistence.
2. Resize below 1024px. The desktop sidebar should be replaced by a mobile menu overlay with **full labels**. Open and close the drawer, press Escape, follow a link, and check that body scrolling resumes.
3. Use Appearance → Dark, reload, and navigate between `/admin`, `/admin/products`, `/admin/stall-events`, and `/admin/settings`. Repeat with Light and System. There should be no unintended white backgrounds or low-contrast text in the updated shell and event modules.
4. Check search, account menu, sign out and sidebar links to ensure functionality remains unchanged.
5. Run your usual local verification:
   ```bash
   npm run db:generate
   npm run typecheck
   npm run build
   ```

## Validation already performed in this environment

- All modified TSX/TS files transpiled without syntax diagnostics with TypeScript's `transpileModule`.
- The initial theme script was evaluated against light, dark, system (both OS modes), legacy and invalid stored preferences; all checked cases passed.
- Sidebar/header static checks passed, and global CSS parsed without syntax errors.
- **Not verified here:** Full Next.js build, live authenticated browser interaction, or database-backed tests, because the archived environment does not have a complete installed `node_modules` tree and runtime configuration.
