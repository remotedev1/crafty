import type { PaymentProviderAdapter } from "@/modules/commerce/providers/types";
import { dummyPaymentProvider } from "@/modules/commerce/providers/dummy";
import { phonePeProvider } from "@/modules/commerce/providers/phonepe";

const providers = new Map<string, PaymentProviderAdapter>([[phonePeProvider.key, phonePeProvider]]);
if (
  (process.env.NODE_ENV !== "production" || process.env.PLAYWRIGHT_TEST === "true") &&
  process.env.PAYMENT_DUMMY_ENABLED === "1"
) {
  providers.set(dummyPaymentProvider.key, dummyPaymentProvider);
}

export function getPaymentProvider(key: string): PaymentProviderAdapter {
  const provider = providers.get(key.toLowerCase());
  if (!provider) throw new Error(`Payment provider '${key}' is not installed.`);
  return provider;
}

export function listPaymentProviders() {
  return [...providers.values()].map((provider) => ({
    key: provider.key,
    displayName: provider.displayName,
    configured: provider.isConfigured(),
  }));
}
