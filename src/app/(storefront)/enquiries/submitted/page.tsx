import type { Metadata } from "next";
import Link from "next/link";

import { TrackEnquirySubmitted } from "@/modules/analytics/components/track-enquiry-submitted";

export const metadata: Metadata = {
  title: "Request received",
  robots: { index: false, follow: false },
};

export default async function EnquirySubmittedPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const params = await searchParams;
  const reference = typeof params.reference === "string" ? params.reference : "your reference";
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <main className="store-container grid min-h-[65vh] place-items-center py-16 text-center">
      <TrackEnquirySubmitted />
      <section className="max-w-2xl border border-black/15 px-6 py-14 sm:px-12">
        <p className="store-eyebrow">Request received</p>
        <h1 className="mt-4 font-serif text-5xl sm:text-7xl">Thank you.</h1>
        <p className="mx-auto mt-6 max-w-lg text-sm leading-7 text-black/60">
          Your reference is <strong className="text-black">{reference}</strong>. We will review your
          request and contact you using your preferred method.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          {token ? (
            <Link href={`/requests/${token}`} className="store-button store-button-dark">
              Track request
            </Link>
          ) : null}
          <Link href="/shop" className="store-button store-button-light">
            Continue browsing
          </Link>
        </div>
      </section>
    </main>
  );
}
