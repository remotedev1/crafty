import Link from "next/link";

import { requireSession } from "@/modules/auth/access";
import { AccountEmptyState, AccountIcon, AccountPageHeading } from "@/modules/auth/components/account-ui";
import { enquiryStatusLabels, enquiryTypeLabels } from "@/modules/enquiries/constants";
import { EnquiryStatusBadge } from "@/modules/enquiries/components/status-badge";
import { listCustomerEnquiries } from "@/modules/enquiries/repository";

export const dynamic = "force-dynamic";

function date(value: Date) { return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(value); }

export default async function AccountRequestsPage() {
  const access = await requireSession("/account/requests");
  const enquiries = await listCustomerEnquiries(access.user.id);

  return (
    <>
      <AccountPageHeading eyebrow="PERSONAL ENQUIRIES" title="Your requests." description="Something caught your eye? Follow your product enquiries and custom jewellery conversations, all in one thoughtful space." action={<Link href="/enquiries/new" className="account-button account-button-primary">New request <AccountIcon name="arrow" /></Link>} />
      {enquiries.length ? (
        <section className="account-record-list" aria-label="Your enquiries">
          {enquiries.map((enquiry) => (
            <article key={enquiry.id} className="account-record">
              <div className="account-record-head">
                <div>
                  <span className="account-mini-label">ENQUIRY {enquiry.referenceNo}</span>
                  <h2 className="account-record-title mt-2"><Link href={`/requests/${enquiry.trackingToken}`} className="hover:underline">{enquiryTypeLabels[enquiry.type]}</Link></h2>
                  <p className="account-record-meta">{enquiry.productName ? `${enquiry.productName} · ` : ""}Submitted {date(enquiry.createdAt)}</p>
                </div>
                <EnquiryStatusBadge status={enquiry.status} />
              </div>
              <div className="account-record-foot"><span>{enquiryStatusLabels[enquiry.status]}</span><Link href={`/requests/${enquiry.trackingToken}`} className="account-subtle-link">Track request <AccountIcon name="arrow" /></Link></div>
            </article>
          ))}
        </section>
      ) : <AccountEmptyState icon="requests" title="Something on your mind?" description="Ask about a favourite piece or share a custom jewellery idea. Every request you send while signed in will appear here." href="/enquiries/new" action="Start a request" />}
    </>
  );
}
