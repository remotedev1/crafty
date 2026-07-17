import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  ENQUIRY_PRIORITIES,
  ENQUIRY_STATUSES,
  ENQUIRY_TYPES,
  enquiryPriorityLabels,
  enquiryStatusLabels,
  enquiryTypeLabels,
  type EnquiryPriorityValue,
  type EnquiryStatusValue,
  type EnquiryTypeValue,
} from "@/modules/enquiries/constants";
import {
  EnquiryPriorityBadge,
  EnquiryStatusBadge,
} from "@/modules/enquiries/components/status-badge";
import { getEnquirySummary, listAdminEnquiries } from "@/modules/enquiries/repository";

export const dynamic = "force-dynamic";

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}

function enumOrAll<T extends readonly string[]>(value: string, values: T): T[number] | "ALL" {
  return values.includes(value) ? (value as T[number]) : "ALL";
}

function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    value,
  );
}

export default async function EnquiriesPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requirePermission(PERMISSIONS.enquiriesRead, "/admin/enquiries");
  const params = await searchParams;
  const query = one(params.q).trim();
  const status = enumOrAll(one(params.status), ENQUIRY_STATUSES) as EnquiryStatusValue | "ALL";
  const type = enumOrAll(one(params.type), ENQUIRY_TYPES) as EnquiryTypeValue | "ALL";
  const priority = enumOrAll(one(params.priority), ENQUIRY_PRIORITIES) as
    EnquiryPriorityValue | "ALL";
  const page = Math.max(1, Number(one(params.page)) || 1);
  const [result, summary] = await Promise.all([
    listAdminEnquiries({ query, status, type, priority, page }),
    getEnquirySummary(),
  ]);
  const search = new URLSearchParams();
  if (query) search.set("q", query);
  if (status !== "ALL") search.set("status", status);
  if (type !== "ALL") search.set("type", type);
  if (priority !== "ALL") search.set("priority", priority);
  const pageHref = (target: number) => {
    const next = new URLSearchParams(search);
    if (target > 1) next.set("page", String(target));
    return `/admin/enquiries${next.size ? `?${next}` : ""}`;
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer requests"
        title="Enquiries & custom orders"
        description="Review product questions and custom jewellery briefs, assign ownership, record contact, and maintain a complete status history."
        action={
          <Link
            href="/enquiries/new"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Open public form
          </Link>
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard
          label="All requests"
          value={String(summary.total)}
          detail="Complete enquiry history"
        />
        <StatCard label="New" value={String(summary.newCount)} detail="Waiting for first review" />
        <StatCard
          label="In progress"
          value={String(summary.inProgress)}
          detail="Reviewing or contacted"
        />
        <StatCard label="Quoted" value={String(summary.quoted)} detail="Proposal sent" />
        <StatCard label="Urgent" value={String(summary.urgent)} detail="Open urgent requests" />
        <StatCard label="Closed" value={String(summary.closed)} detail="Closed or cancelled" />
      </section>
      <form className="grid gap-3 rounded-3xl border bg-surface p-4 shadow-card md:grid-cols-[minmax(14rem,1fr)_repeat(3,minmax(9rem,auto))_auto]">
        <input
          name="q"
          defaultValue={query}
          placeholder="Reference, customer, product…"
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        />
        <select
          name="status"
          defaultValue={status}
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        >
          <option value="ALL">All statuses</option>
          {ENQUIRY_STATUSES.map((value) => (
            <option key={value} value={value}>
              {enquiryStatusLabels[value]}
            </option>
          ))}
        </select>
        <select
          name="type"
          defaultValue={type}
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        >
          <option value="ALL">All types</option>
          {ENQUIRY_TYPES.map((value) => (
            <option key={value} value={value}>
              {enquiryTypeLabels[value]}
            </option>
          ))}
        </select>
        <select
          name="priority"
          defaultValue={priority}
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        >
          <option value="ALL">All priorities</option>
          {ENQUIRY_PRIORITIES.map((value) => (
            <option key={value} value={value}>
              {enquiryPriorityLabels[value]}
            </option>
          ))}
        </select>
        <button className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
          Filter
        </button>
      </form>
      <section className="overflow-hidden rounded-3xl border bg-surface shadow-card">
        {result.items.length ? (
          <div className="divide-y">
            {result.items.map((enquiry) => (
              <article
                key={enquiry.id}
                className="grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center sm:p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/admin/enquiries/${enquiry.id}`}
                      className="font-display text-xl font-semibold hover:underline"
                    >
                      {enquiry.referenceNo}
                    </Link>
                    <EnquiryStatusBadge status={enquiry.status} />
                    <EnquiryPriorityBadge priority={enquiry.priority} />
                  </div>
                  <p className="mt-2 font-bold">{enquiry.customerName}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {enquiryTypeLabels[enquiry.type]}
                    {enquiry.productName ? ` · ${enquiry.productName}` : ""}
                    {enquiry.assignedToName
                      ? ` · Assigned to ${enquiry.assignedToName}`
                      : " · Unassigned"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Created {date(enquiry.createdAt)}
                  </p>
                </div>
                <Link
                  href={`/admin/enquiries/${enquiry.id}`}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  Review request
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No enquiries match these filters.
          </p>
        )}
      </section>
      {result.pageCount > 1 ? (
        <nav className="flex items-center justify-between text-sm" aria-label="Enquiry pages">
          <Link
            href={pageHref(Math.max(1, result.page - 1))}
            aria-disabled={result.page === 1}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Previous
          </Link>
          <span className="text-muted-foreground">
            Page {result.page} of {result.pageCount} · {result.total} requests
          </span>
          <Link
            href={pageHref(Math.min(result.pageCount, result.page + 1))}
            aria-disabled={result.page === result.pageCount}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Next
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
