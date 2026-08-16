import { isAuthEmailValid, normalizeAuthEmail } from "@/modules/auth/policy";

export const VERIFICATION_RESEND_SUCCESS_MESSAGE =
  "If verification is still required for that address, a new verification link has been sent.";

type AuthClientError = Readonly<{
  code?: string | null | undefined;
  status?: number | null | undefined;
}>;

export function getPublicVerificationResendResult(
  error?: AuthClientError | null,
): Readonly<{ tone: "success" | "error"; message: string }> {
  if (!error) return { tone: "success", message: VERIFICATION_RESEND_SUCCESS_MESSAGE };
  if (error.status === 429 || error.code === "RATE_LIMITED" || error.code === "TOO_MANY_REQUESTS") {
    return { tone: "error", message: "Too many verification requests. Try again shortly." };
  }
  if (
    ["USER_NOT_FOUND", "EMAIL_ALREADY_VERIFIED", "INVALID_EMAIL", "ACCOUNT_NOT_FOUND"].includes(
      error.code ?? "",
    ) ||
    (typeof error.status === "number" && [400, 401, 404, 409, 422].includes(error.status))
  ) {
    return { tone: "success", message: VERIFICATION_RESEND_SUCCESS_MESSAGE };
  }
  return {
    tone: "error",
    message: "Unable to send a verification email right now. Try again shortly.",
  };
}

export function normalizeVerificationEmail(value: unknown): string {
  return normalizeAuthEmail(value);
}

export function validateVerificationEmail(value: unknown): string | null {
  return isAuthEmailValid(value) ? null : "Enter a valid email address.";
}

export function maskVerificationEmail(value: unknown): string | null {
  const email = normalizeAuthEmail(value);
  if (!isAuthEmailValid(email)) return null;
  const [local = "", domain = ""] = email.split("@");
  const visible = local.slice(0, 1);
  return `${visible}${local.length > 1 ? "***" : ""}@${domain}`;
}
