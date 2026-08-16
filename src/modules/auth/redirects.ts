import { getSafeRedirect } from "@/lib/safe-redirect";

const AUTH_ENTRY_PATHS = new Set([
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
]);

/**
 * Resolve where a successful sign-in should land.
 *
 * We keep Crafty's existing same-origin redirect protection and additionally
 * avoid redirecting an authenticated user back into an authentication entry
 * page, which would otherwise create a redirect loop once guest-only handling
 * is enabled.
 */
export function getPostSignInRedirect(
  value: string | string[] | undefined,
  fallback = "/account",
): string {
  const target = getSafeRedirect(value, fallback);
  const pathname = new URL(target, "http://crafty.local").pathname;

  return AUTH_ENTRY_PATHS.has(pathname) ? fallback : target;
}
