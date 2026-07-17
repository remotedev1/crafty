import type { Metadata } from "next";
import { requireSession } from "@/modules/auth/access";
import { CheckoutForm } from "@/modules/commerce/components/checkout-form";
import { getCommerceSettings } from "@/modules/commerce/repository";
export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };
export default async function CheckoutPage() {
  const access = await requireSession("/checkout");
  const settings = await getCommerceSettings();
  return (
    <CheckoutForm
      customer={{ name: access.user.name, email: access.user.email }}
      settings={settings}
    />
  );
}
