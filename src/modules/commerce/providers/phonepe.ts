import { createHash, timingSafeEqual } from "node:crypto";

import { normalizeWebhookAuthorization } from "@/modules/commerce/validation";
import type {
  CreatePaymentInput,
  CreatePaymentResult,
  PaymentProviderAdapter,
  PaymentStatusResult,
  VerifiedWebhook,
} from "@/modules/commerce/providers/types";

type TokenCache = { token: string; expiresAtSeconds: number } | null;
let tokenCache: TokenCache = null;

function environment() {
  const mode = process.env.PHONEPE_ENVIRONMENT === "production" ? "production" : "sandbox";
  return {
    mode,
    clientId: process.env.PHONEPE_CLIENT_ID?.trim(),
    clientVersion: process.env.PHONEPE_CLIENT_VERSION?.trim(),
    clientSecret: process.env.PHONEPE_CLIENT_SECRET?.trim(),
    webhookUsername: process.env.PHONEPE_WEBHOOK_USERNAME?.trim(),
    webhookPassword: process.env.PHONEPE_WEBHOOK_PASSWORD?.trim(),
    tokenUrl:
      mode === "production"
        ? "https://api.phonepe.com/apis/identity-manager/v1/oauth/token"
        : "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token",
    payUrl:
      mode === "production"
        ? "https://api.phonepe.com/apis/pg/checkout/v2/pay"
        : "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay",
    statusBaseUrl:
      mode === "production"
        ? "https://api.phonepe.com/apis/pg/checkout/v2/order"
        : "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order",
  } as const;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function mapState(value: unknown): "PENDING" | "COMPLETED" | "FAILED" {
  const state = String(value ?? "").toUpperCase();
  if (state === "COMPLETED") return "COMPLETED";
  if (state === "FAILED") return "FAILED";
  return "PENDING";
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { message: text };
  }
}

async function getAccessToken(): Promise<string> {
  const config = environment();
  if (!config.clientId || !config.clientVersion || !config.clientSecret) {
    throw new Error("PhonePe credentials are not configured.");
  }
  const now = Math.floor(Date.now() / 1000);
  if (tokenCache && tokenCache.expiresAtSeconds - 60 > now) return tokenCache.token;

  const body = new URLSearchParams({
    client_id: config.clientId,
    client_version: config.clientVersion,
    client_secret: config.clientSecret,
    grant_type: "client_credentials",
  });
  const response = await fetch(config.tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  const payload = asRecord(await parseJson(response));
  if (!response.ok || typeof payload.access_token !== "string") {
    throw new Error(`PhonePe authorization failed (${response.status}).`);
  }
  const expiresAtSeconds = Number(payload.expires_at) || now + 300;
  tokenCache = { token: payload.access_token, expiresAtSeconds };
  return tokenCache.token;
}

export const phonePeProvider: PaymentProviderAdapter = {
  key: "phonepe",
  displayName: "PhonePe",
  isConfigured() {
    const config = environment();
    return Boolean(config.clientId && config.clientVersion && config.clientSecret);
  },
  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const config = environment();
    const token = await getAccessToken();
    const response = await fetch(config.payUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `O-Bearer ${token}`,
      },
      body: JSON.stringify({
        merchantOrderId: input.merchantReference,
        amount: input.amountInPaise,
        expireAfter: 1200,
        paymentFlow: {
          type: "PG_CHECKOUT",
          message: input.message.slice(0, 200),
          merchantUrls: { redirectUrl: input.redirectUrl },
        },
        metaInfo: Object.fromEntries(
          Object.entries(input.metadata)
            .slice(0, 10)
            .map(([key, value], index) => [`udf${index + 1}`, `${key}:${value}`.slice(0, 256)]),
        ),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const raw = await parseJson(response);
    const payload = asRecord(raw);
    if (!response.ok || typeof payload.redirectUrl !== "string") {
      throw new Error(`PhonePe payment creation failed (${response.status}).`);
    }
    return {
      providerOrderId: typeof payload.orderId === "string" ? payload.orderId : null,
      state: mapState(payload.state),
      redirectUrl: payload.redirectUrl,
      expiresAt: Number.isFinite(Number(payload.expireAt))
        ? new Date(Number(payload.expireAt))
        : null,
      raw,
    };
  },
  async getPaymentStatus(merchantReference: string): Promise<PaymentStatusResult> {
    const config = environment();
    const token = await getAccessToken();
    const url = `${config.statusBaseUrl}/${encodeURIComponent(merchantReference)}/status?details=false&errorContext=true`;
    const response = await fetch(url, {
      headers: { "content-type": "application/json", authorization: `O-Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const raw = await parseJson(response);
    const payload = asRecord(raw);
    if (!response.ok) throw new Error(`PhonePe status check failed (${response.status}).`);
    return {
      providerOrderId: typeof payload.orderId === "string" ? payload.orderId : null,
      state: mapState(payload.state),
      amountInPaise: Number.isFinite(Number(payload.amount)) ? Number(payload.amount) : null,
      raw,
    };
  },
  async verifyWebhook(request: Request, rawBody: string): Promise<VerifiedWebhook> {
    const config = environment();
    if (!config.webhookUsername || !config.webhookPassword) {
      throw new Error("PhonePe webhook credentials are not configured.");
    }
    const expected = createHash("sha256")
      .update(`${config.webhookUsername}:${config.webhookPassword}`)
      .digest("hex");
    const received = normalizeWebhookAuthorization(request.headers.get("authorization"));
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(received);
    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      throw new Error("Invalid PhonePe webhook authorization.");
    }
    const raw = JSON.parse(rawBody) as unknown;
    const root = asRecord(raw);
    const payload = asRecord(root.payload);
    const merchantReference = String(payload.merchantOrderId ?? "");
    if (!merchantReference) throw new Error("PhonePe webhook is missing merchantOrderId.");
    return {
      eventType: String(root.event ?? "unknown"),
      merchantReference,
      state: mapState(payload.state),
      amountInPaise: Number.isFinite(Number(payload.amount)) ? Number(payload.amount) : null,
      providerOrderId: typeof payload.orderId === "string" ? payload.orderId : null,
      raw,
    };
  },
};
