type AuthClientError = Readonly<{
  code?: string | null | undefined;
  status?: number | null | undefined;
}>;

export function getPublicResetPasswordError(error?: AuthClientError | null): string | null {
  if (!error) return null;

  if (error.status === 429 || error.code === "RATE_LIMITED" || error.code === "TOO_MANY_REQUESTS") {
    return "Too many password reset attempts. Try again shortly.";
  }

  if (
    [
      "INVALID_TOKEN",
      "TOKEN_EXPIRED",
      "INVALID_RESET_PASSWORD_TOKEN",
      "RESET_TOKEN_EXPIRED",
    ].includes(error.code ?? "") ||
    (typeof error.status === "number" && [400, 401, 404, 410, 422].includes(error.status))
  ) {
    return "This password reset link is invalid or has expired. Request a new link.";
  }

  return "Unable to reset the password right now. Try again shortly.";
}
