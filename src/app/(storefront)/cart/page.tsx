import type { Metadata } from "next";
import { requireSession } from "@/modules/auth/access";
import { CartPageClient } from "@/modules/commerce/components/cart-page";
import { getSafeCommerceSettings } from "@/modules/commerce/repository";
export const metadata: Metadata = {
  title: "Shopping bag",
  robots: { index: false, follow: false },
};
export default async function CartPage() {
  await requireSession("/cart");
  const settings = await getSafeCommerceSettings();
  return <CartPageClient checkoutEnabled={settings.onlineStoreEnabled} />;
}
