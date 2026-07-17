import type { Metadata } from "next";
import Link from "next/link";

import { getCurrentAccess } from "@/modules/auth/access";
import { ENQUIRY_TYPES, type EnquiryTypeValue } from "@/modules/enquiries/constants";
import { PublicEnquiryForm } from "@/modules/enquiries/components/public-enquiry-form";
import { getPublicEnquiryContext } from "@/modules/enquiries/repository";

export const metadata: Metadata = {
  title: "Enquire or request custom jewellery",
  description: "Ask about a Crafty piece or share a custom handmade jewellery brief.",
  robots: { index: true, follow: true },
};

export default async function NewEnquiryPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const params = await searchParams;
  const productId = typeof params.product === "string" ? params.product : undefined;
  const variantId = typeof params.variant === "string" ? params.variant : undefined;
  const rawType = typeof params.type === "string" ? params.type.toUpperCase() : "GENERAL";
  const initialType = ENQUIRY_TYPES.includes(rawType as EnquiryTypeValue)
    ? (rawType as EnquiryTypeValue)
    : "GENERAL";
  const [context, access] = await Promise.all([
    getPublicEnquiryContext(productId),
    getCurrentAccess(),
  ]);

  return (
    <main className="store-container py-12 sm:py-20">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-20">
        <aside className="lg:sticky lg:top-36 lg:h-fit">
          <p className="store-eyebrow">Personal service</p>
          <h1 className="mt-4 font-serif text-5xl leading-[0.98] sm:text-7xl">
            Let’s create something meaningful.
          </h1>
          <p className="mt-7 max-w-lg text-sm leading-7 text-black/60">
            Ask about an existing piece or share a custom design brief. We will review the details
            and contact you before any work or payment begins.
          </p>
          <div className="mt-10 border-t border-black/15 pt-6 text-sm leading-7 text-black/55">
            <p>Reference images are private and used only to understand your request.</p>
            <p className="mt-3">Typical response time: one to two business days.</p>
            <Link href="/shop" className="mt-6 inline-flex border-b border-black pb-1 text-black">
              Return to the catalogue
            </Link>
          </div>
        </aside>
        <div className="border-t border-black pt-8 lg:border-l lg:border-t-0 lg:pl-12">
          <PublicEnquiryForm
            context={context}
            initialType={context && initialType === "GENERAL" ? "PRODUCT" : initialType}
            {...(variantId ? { initialVariantId: variantId } : {})}
            {...(access ? { customer: { name: access.user.name, email: access.user.email } } : {})}
          />
        </div>
      </div>
    </main>
  );
}
