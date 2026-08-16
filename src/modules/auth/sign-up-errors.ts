type SignUpErrorLike = Readonly<{
  code?: string | null | undefined;
  status?: number | null | undefined;
}>;

/**
 * Convert provider-specific registration failures into stable public copy.
 * Detailed Better Auth errors should stay in server/security logs rather than
 * being exposed as an account-enumeration signal in the browser.
 */
export function getPublicSignUpError(error: SignUpErrorLike | null | undefined): string {
  if (error?.status === 429 || error?.code === "RATE_LIMITED") {
    return "Too many account creation attempts. Try again shortly.";
  }

  return "Unable to create an account with those details.";
}
