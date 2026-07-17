import Link from "next/link";

import { Container } from "@/components/container";
import { Logo } from "@/components/logo";
import { requireSession } from "@/modules/auth/access";
import { enquiryStatusLabels, enquiryTypeLabels } from "@/modules/enquiries/constants";
import { EnquiryStatusBadge } from "@/modules/enquiries/components/status-badge";
import { listCustomerEnquiries } from "@/modules/enquiries/repository";

export const dynamic = "force-dynamic";

function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(value);
}

export default async function AccountRequestsPage() {
  const access = await requireSession("/account/requests");
  const enquiries = await listCustomerEnquiries(access.user.id);

  return (
    <main>
      <Container className="min-h-screen py-8 sm:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <div className="flex gap-3">
            <Link href="/account" className="rounded-xl border px-4 py-2 text-sm font-bold">
              Account
            </Link>
            <Link
              href="/enquiries/new"
              className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white"
            >
              New request
            </Link>
          </div>
        </header>
        <section className="mt-12">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">
            Customer service
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold">Your requests</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Track product questions and custom jewellery requests submitted while signed in.
          </p>
          {enquiries.length ? (
            <div className="mt-8 divide-y rounded-3xl border bg-surface px-5 shadow-card sm:px-7">
              {enquiries.map((enquiry) => (
                <article
                  key={enquiry.id}
                  className="grid gap-4 py-6 md:grid-cols-[1fr_auto] md:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/requests/${enquiry.trackingToken}`}
                        className="font-display text-xl font-semibold hover:underline"
                      >
                        {enquiry.referenceNo}
                      </Link>
                      <EnquiryStatusBadge status={enquiry.status} />
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {enquiryTypeLabels[enquiry.type]}
                      {enquiry.productName ? ` · ${enquiry.productName}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Submitted {date(enquiry.createdAt)} · {enquiryStatusLabels[enquiry.status]}
                    </p>
                  </div>
                  <Link
                    href={`/requests/${enquiry.trackingToken}`}
                    className="text-sm font-bold text-primary hover:underline"
                  >
                    Track request
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-3xl border border-dashed p-10 text-center">
              <h2 className="font-display text-2xl font-semibold">No requests yet</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                Ask about a product or send a custom design brief and it will appear here.
              </p>
              <Link
                href="/enquiries/new"
                className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white"
              >
                Start a request
              </Link>
            </div>
          )}
        </section>
      </Container>
    </main>
  );
}
