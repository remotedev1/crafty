import { createHash, timingSafeEqual } from "node:crypto";

export type PaymentState = "PENDING" | "COMPLETED" | "FAILED";

export class PaymentPolicyError extends Error {}

export function normalizePaymentState(value: unknown): PaymentState {
  const state = String(value ?? "")
    .trim()
    .toUpperCase();
  if (state === "COMPLETED") return "COMPLETED";
  if (state === "FAILED") return "FAILED";
  return "PENDING";
}

export function assertPaymentAmount(expectedInPaise: number, receivedInPaise: number | null): void {
  if (!Number.isSafeInteger(expectedInPaise) || expectedInPaise < 0) {
    throw new PaymentPolicyError("Expected payment amount is invalid.");
  }
  if (receivedInPaise === null) return;
  if (!Number.isSafeInteger(receivedInPaise) || receivedInPaise < 0) {
    throw new PaymentPolicyError("Received payment amount is invalid.");
  }
  if (receivedInPaise !== expectedInPaise) {
    throw new PaymentPolicyError("Payment amount mismatch.");
  }
}

export function createWebhookEventHash(rawBody: string): string {
  return createHash("sha256").update(rawBody).digest("hex");
}

export function createPhonePeAuthorization(username: string, password: string): string {
  return createHash("sha256").update(`${username}:${password}`).digest("hex");
}

export function verifyPhonePeAuthorization(expected: string, received: string): boolean {
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  return (
    expectedBuffer.length === receivedBuffer.length &&
    timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export function shouldFinalizePayment(
  currentPaymentStatus: string,
  incomingState: PaymentState,
): boolean {
  return currentPaymentStatus !== "COMPLETED" && incomingState === "COMPLETED";
}

export function shouldMarkPaymentFailed(
  currentPaymentStatus: string,
  incomingState: PaymentState,
): boolean {
  return currentPaymentStatus !== "COMPLETED" && incomingState === "FAILED";
}
