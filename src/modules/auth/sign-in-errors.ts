type AuthErrorLike = Readonly<{
  code?: string | null | undefined;
  status?: number | null | undefined;
}>;

const RATE_LIMIT_CODES = new Set([
  "TOO_MANY_REQUESTS",
  "RATE_LIMITED",
  "RATE_LIMIT_EXCEEDED",
]);

/**
 * Convert provider/internal authentication errors into stable public copy.
 * Detailed failure reasons belong in server-side audit/security telemetry,
 * not in the credential form where they may leak account state.
 */
export function getPublicSignInError(error: AuthErrorLike | null | undefined): string {
  if (error?.status === 429 || (error?.code && RATE_LIMIT_CODES.has(error.code))) {
    return "Too many sign-in attempts. Try again shortly.";
  }

  return "Unable to sign in with those credentials.";
}
