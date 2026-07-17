import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { enquiryTypeLabels } from "@/modules/enquiries/constants";
import { EnquiryStatusBadge } from "@/modules/enquiries/components/status-badge";
import { getEnquiryDetailByTrackingToken } from "@/modules/enquiries/repository";
import { normalizeEnquiryTrackingToken } from "@/modules/enquiries/validation";

export const metadata: Metadata = {
  title: "Track your request",
  robots: { index: false, follow: false },
};

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    value,
  );
}

export default async function RequestTrackingPage({
  params,
}: Readonly<{ params: Promise<{ token: string }> }>) {
  const { token: rawToken } = await params;
  const token = normalizeEnquiryTrackingToken(rawToken);
  if (!token) notFound();
  const enquiry = await getEnquiryDetailByTrackingToken(token);
  if (!enquiry) notFound();

  return (
    <main className="store-container py-12 sm:py-20">
      <div className="mx-auto max-w-4xl">
        <p className="store-eyebrow">Request tracking</p>
        <div className="mt-4 flex flex-col justify-between gap-4 border-b border-black pb-7 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-serif text-5xl sm:text-7xl">{enquiry.referenceNo}</h1>
            <p className="mt-3 text-sm text-black/50">
              Submitted {formatDate(enquiry.createdAt)} · {enquiryTypeLabels[enquiry.type]}
            </p>
          </div>
          <EnquiryStatusBadge status={enquiry.status} />
        </div>
        <div className="grid gap-10 py-10 md:grid-cols-[1fr_0.7fr]">
          <section>
            <h2 className="font-serif text-3xl">Current status</h2>
            <p className="mt-4 text-sm leading-7 text-black/60">
              {enquiry.status === "NEW"
                ? "Your request is in our queue and has not yet been reviewed."
                : enquiry.status === "IN_REVIEW"
                  ? "We are reviewing the details and reference images."
                  : enquiry.status === "CONTACTED"
                    ? "We have contacted you using the details supplied with the request."
                    : enquiry.status === "QUOTED"
                      ? "A quotation or proposal has been prepared and shared with you."
                      : enquiry.status === "APPROVED"
                        ? "The request has been approved and is ready for the next agreed step."
                        : enquiry.status === "CLOSED"
                          ? "This request has been completed or closed."
                          : "This request has been cancelled."}
            </p>
            <h2 className="mt-10 font-serif text-3xl">Your request</h2>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-black/60">
              {enquiry.message}
            </p>
          </section>
          <aside className="border border-black/15 p-6 text-sm">
            <dl className="space-y-5">
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-black/45">Request type</dt>
                <dd className="mt-1">{enquiryTypeLabels[enquiry.type]}</dd>
              </div>
              {enquiry.productName ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-black/45">Product</dt>
                  <dd className="mt-1">
                    {enquiry.productSlug ? (
                      <Link href={`/products/${enquiry.productSlug}`} className="underline">
                        {enquiry.productName}
                      </Link>
                    ) : (
                      enquiry.productName
                    )}
                  </dd>
                </div>
              ) : null}
              {enquiry.variantName ? (
                <div>
                  <dt className="text-xs uppercase tracking-[0.14em] text-black/45">Variant</dt>
                  <dd className="mt-1">{enquiry.variantName}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs uppercase tracking-[0.14em] text-black/45">Last updated</dt>
                <dd className="mt-1">{formatDate(enquiry.updatedAt)}</dd>
              </div>
            </dl>
          </aside>
        </div>
        <div className="border-t border-black/15 pt-7">
          <Link href="/enquiries/new" className="store-button store-button-light">
            Send another request
          </Link>
        </div>
      </div>
    </main>
  );
}
