import Link from "next/link";

import type { BusinessSettings, MaintenanceSettings } from "@/modules/settings/types";

export function MaintenanceView({
  settings,
  business,
}: Readonly<{ settings: MaintenanceSettings; business: BusinessSettings }>) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f3f0ea] px-6 py-16 text-[#111]">
      <div className="w-full max-w-3xl text-center">
        <p className="text-xs font-bold uppercase tracking-[0.36em]">{business.brandName}</p>
        <h1 className="mt-8 font-display text-5xl leading-tight sm:text-7xl">{settings.title}</h1>
        <p className="mx-auto mt-7 max-w-2xl text-base leading-8 text-black/65 sm:text-lg">
          {settings.message}
        </p>
        {settings.endsAt ? (
          <p className="mt-5 text-xs uppercase tracking-[0.2em] text-black/50">
            Expected back{" "}
            {settings.endsAt.toLocaleString(business.locale, { timeZone: business.timezone })}
          </p>
        ) : null}
        {settings.showContactDetails &&
        (business.contactEmail || business.contactPhone || business.whatsappNumber) ? (
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            {business.contactEmail ? (
              <a
                className="rounded-full border border-black px-6 py-3 text-xs font-bold uppercase tracking-[0.16em]"
                href={`mailto:${business.contactEmail}`}
              >
                Email us
              </a>
            ) : null}
            {business.whatsappNumber ? (
              <a
                className="rounded-full bg-black px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-white"
                href={`https://wa.me/${business.whatsappNumber.replace(/\D/g, "")}`}
              >
                WhatsApp
              </a>
            ) : null}
            {!business.whatsappNumber && business.contactPhone ? (
              <a
                className="rounded-full bg-black px-6 py-3 text-xs font-bold uppercase tracking-[0.16em] text-white"
                href={`tel:${business.contactPhone}`}
              >
                Call us
              </a>
            ) : null}
          </div>
        ) : null}
        <p className="mt-14 text-xs text-black/45">
          Staff can continue through the{" "}
          <Link className="underline" href="/sign-in">
            secure sign-in
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
