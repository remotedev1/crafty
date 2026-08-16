export const FORGOT_PASSWORD_SUCCESS_MESSAGE =
  "If that address is registered, a password reset link has been sent.";

type AuthClientError = Readonly<{
  code?: string | null | undefined;
  status?: number | null | undefined;
}>;

type ForgotPasswordResult = Readonly<{
  tone: "success" | "error";
  message: string;
}>;

const MASKED_ACCOUNT_CODES = new Set([
  "USER_NOT_FOUND",
  "INVALID_EMAIL",
  "INVALID_EMAIL_OR_PASSWORD",
  "ACCOUNT_NOT_FOUND",
]);

export function getPublicForgotPasswordResult(
  error?: AuthClientError | null,
): ForgotPasswordResult {
  if (!error) {
    return { tone: "success", message: FORGOT_PASSWORD_SUCCESS_MESSAGE };
  }

  if (error.status === 429 || error.code === "RATE_LIMITED" || error.code === "TOO_MANY_REQUESTS") {
    return {
      tone: "error",
      message: "Too many password reset attempts. Try again shortly.",
    };
  }

  // Do not let provider account-discovery responses reveal whether an email
  // belongs to a Crafty account. Better Auth remains the server authority.
  if (
    MASKED_ACCOUNT_CODES.has(error.code ?? "") ||
    (typeof error.status === "number" && [400, 401, 404, 409, 422].includes(error.status))
  ) {
    return { tone: "success", message: FORGOT_PASSWORD_SUCCESS_MESSAGE };
  }

  return {
    tone: "error",
    message: "Unable to process password reset right now. Try again shortly.",
  };
}
