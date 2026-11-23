export const EMAIL_VERIFICATION_SECURITY = {
  autoSignInAfterVerification: false,
  expiresIn: 60 * 60 * 24,
} as const;

export const PASSWORD_RESET_SECURITY = {
  revokeSessionsOnPasswordReset: true,
  resetPasswordTokenExpiresIn: 60 * 60,
} as const;

export function isAuthRateLimitEnabled(
  nodeEnvironment: string | undefined,
  playwrightTest: string | undefined,
): boolean {
  return nodeEnvironment === "production" || playwrightTest !== "true";
}

export const AUTH_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  passwordMin: 12,
  passwordMax: 128,
} as const;

export function normalizeAuthEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function normalizeDisplayName(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function isPasswordLengthValid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= AUTH_LIMITS.passwordMin &&
    value.length <= AUTH_LIMITS.passwordMax
  );
}

export function validatePasswordConfirmation(
  password: unknown,
  confirmation: unknown,
): string | null {
  if (!isPasswordLengthValid(password)) {
    return `Use between ${AUTH_LIMITS.passwordMin} and ${AUTH_LIMITS.passwordMax} characters.`;
  }

  if (password !== confirmation) {
    return "The passwords do not match.";
  }

  return null;
}

export function isDisplayNameValid(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const normalized = normalizeDisplayName(value);
  return normalized.length >= AUTH_LIMITS.nameMin && normalized.length <= AUTH_LIMITS.nameMax;
}

export function isAuthEmailValid(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const normalized = normalizeAuthEmail(value);
  if (!normalized || normalized.length > 254) return false;

  // This intentionally performs only boundary validation. Better Auth remains
  // the canonical server-side email validator.
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function validateSignUpInput(
  input: Readonly<{
    name: unknown;
    email: unknown;
    password: unknown;
    confirmPassword: unknown;
  }>,
): string | null {
  if (!isDisplayNameValid(input.name)) {
    return `Use between ${AUTH_LIMITS.nameMin} and ${AUTH_LIMITS.nameMax} characters for your name.`;
  }

  if (!isAuthEmailValid(input.email)) {
    return "Enter a valid email address.";
  }

  return validatePasswordConfirmation(input.password, input.confirmPassword);
}
export function validatePasswordResetRequest(email: unknown): string | null {
  return isAuthEmailValid(email) ? null : "Enter a valid email address.";
}
