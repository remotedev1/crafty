import type { PaymentProviderAdapter } from "@/modules/commerce/providers/types";
import { phonePeProvider } from "@/modules/commerce/providers/phonepe";

const providers = new Map<string, PaymentProviderAdapter>([[phonePeProvider.key, phonePeProvider]]);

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
