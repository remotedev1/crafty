import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { OperationsFilterPanel } from "@/modules/admin/components/operations-filter-panel";
import { operationListingUrl, operationPageValue, operationSearchValue } from "@/modules/admin/operations/query";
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
  const query = operationSearchValue(params.q);
  const status = enumOrAll(one(params.status), ENQUIRY_STATUSES) as EnquiryStatusValue | "ALL";
  const type = enumOrAll(one(params.type), ENQUIRY_TYPES) as EnquiryTypeValue | "ALL";
  const priority = enumOrAll(one(params.priority), ENQUIRY_PRIORITIES) as
    EnquiryPriorityValue | "ALL";
  const page = operationPageValue(params.page);
  const [result, summary] = await Promise.all([
    listAdminEnquiries({ query, status, type, priority, page }),
    getEnquirySummary(),
  ]);
  const pageHref = (target: number) => operationListingUrl("/admin/enquiries", {
    q: query, status, type, priority,
  }, target);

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
<OperationsFilterPanel label="Search and filter enquiries" resetHref="/admin/enquiries" className="xl:grid-cols-[minmax(12rem,1fr)_repeat(3,minmax(8rem,1fr))_auto_auto]">
        <label className="block text-sm font-semibold">Search
          <input type="search" name="q" defaultValue={query} maxLength={120} placeholder="Reference, customer or product"
            className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        </label>
        <label className="block text-sm font-semibold">Status
          <select name="status" defaultValue={status} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All statuses</option>
            {ENQUIRY_STATUSES.map((value) => <option key={value} value={value}>{enquiryStatusLabels[value]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Type
          <select name="type" defaultValue={type} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All types</option>
            {ENQUIRY_TYPES.map((value) => <option key={value} value={value}>{enquiryTypeLabels[value]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Priority
          <select name="priority" defaultValue={priority} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All priorities</option>
            {ENQUIRY_PRIORITIES.map((value) => <option key={value} value={value}>{enquiryPriorityLabels[value]}</option>)}
          </select>
        </label>
      </OperationsFilterPanel>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="font-semibold">{result.total.toLocaleString("en-IN")} matching enquiries</p>
        <p className="text-muted-foreground">Use the filters to narrow the queue</p>
      </div>
      <section className="overflow-hidden rounded-2xl border bg-surface shadow-card">
        {result.items.length ? (
          <div className="divide-y">
            {result.items.map((enquiry) => (
              <article
                key={enquiry.id}
                className="grid gap-4 p-4 transition-colors hover:bg-surface-muted/40 sm:p-5 md:grid-cols-[1fr_auto] md:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/admin/enquiries/${enquiry.id}?returnTo=${encodeURIComponent(pageHref(result.page))}`}
                      className="font-display text-lg font-semibold underline-offset-4 hover:text-primary hover:underline"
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
                  href={`/admin/enquiries/${enquiry.id}?returnTo=${encodeURIComponent(pageHref(result.page))}`}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  Review request
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No enquiries match these filters. Adjust your search or clear the filters.
          </p>
        )}
      </section>
      {result.pageCount > 1 ? (
        <nav className="flex items-center justify-between text-sm" aria-label="Enquiry pages">
          <Link
            href={pageHref(Math.max(1, result.page - 1))}
            aria-disabled={result.page === 1}
            tabIndex={result.page === 1 ? -1 : undefined}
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
            tabIndex={result.page === result.pageCount ? -1 : undefined}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Next
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
