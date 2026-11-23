import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { OperationsFilterPanel } from "@/modules/admin/components/operations-filter-panel";
import { operationListingUrl, operationPageValue, operationSearchValue } from "@/modules/admin/operations/query";
import { StatCard } from "@/components/ui/stat-card";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  REVIEW_STATUSES,
  reviewStatusLabels,
  type ReviewStatusValue,
} from "@/modules/reviews/constants";
import { ReviewStars } from "@/modules/reviews/components/stars";
import { ReviewStatusBadge } from "@/modules/reviews/components/status-badge";
import { getReviewAdminSummary, listAdminReviews } from "@/modules/reviews/repository";

export const dynamic = "force-dynamic";

function one(value: string | string[] | undefined) {
  return typeof value === "string" ? value : "";
}
function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(value);
}

export default async function AdminReviewsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requirePermission(PERMISSIONS.reviewsRead, "/admin/reviews");
  const params = await searchParams;
  const query = operationSearchValue(params.q);
  const statusValue = one(params.status);
  const status = REVIEW_STATUSES.includes(statusValue as ReviewStatusValue)
    ? (statusValue as ReviewStatusValue)
    : "ALL";
  const ratingValue = Number(one(params.rating));
  const rating =
    Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5 ? ratingValue : "ALL";
  const verifiedValue = one(params.verified);
  const verified = verifiedValue === "YES" || verifiedValue === "NO" ? verifiedValue : "ALL";
  const page = operationPageValue(params.page);
  const [result, summary] = await Promise.all([
    listAdminReviews({ query, status, rating, verified, page }),
    getReviewAdminSummary(),
  ]);

  const pageHref = (target: number) => operationListingUrl("/admin/reviews", {
    q: query, status, rating: String(rating), verified,
  }, target);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer trust"
        title="Product reviews"
        description="Approve, reject, hide, and audit customer reviews before they appear on public product pages or in structured data."
        action={
          <Link
            href="/admin/reports/reviews"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Review analytics
          </Link>
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard label="All" value={String(summary.total)} detail="Active submissions" />
        <StatCard label="Pending" value={String(summary.pending)} detail="Needs moderation" />
        <StatCard label="Approved" value={String(summary.approved)} detail="Visible publicly" />
        <StatCard
          label="Needs revision"
          value={String(summary.rejected)}
          detail="Customer can edit"
        />
        <StatCard label="Verified" value={String(summary.verified)} detail="Matched sales" />
        <StatCard
          label="Average"
          value={summary.averageRating ? summary.averageRating.toFixed(1) : "—"}
          detail="Approved ratings"
        />
      </section>
<OperationsFilterPanel label="Search and filter reviews" resetHref="/admin/reviews" className="xl:grid-cols-[minmax(12rem,1fr)_repeat(3,minmax(8rem,1fr))_auto_auto]">
        <label className="block text-sm font-semibold">Search
          <input type="search" name="q" defaultValue={query} maxLength={120} placeholder="Product, reviewer or title"
            className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        </label>
        <label className="block text-sm font-semibold">Status
          <select name="status" defaultValue={status} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All statuses</option>
            {REVIEW_STATUSES.map((value) => <option key={value} value={value}>{reviewStatusLabels[value]}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Rating
          <select name="rating" defaultValue={rating} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All ratings</option>
            {[5,4,3,2,1].map((value) => <option key={value} value={value}>{value} stars</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">Purchase
          <select name="verified" defaultValue={verified} className="mt-2 min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">
            <option value="ALL">All purchases</option>
            <option value="YES">Verified purchase</option><option value="NO">Not verified</option>
          </select>
        </label>
      </OperationsFilterPanel>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status" className="font-semibold">{result.total.toLocaleString("en-IN")} matching reviews</p>
        <p className="text-muted-foreground">Use the filters to narrow the queue</p>
      </div>
      <section className="overflow-hidden rounded-2xl border bg-surface shadow-card">
        {result.items.length ? (
          <div className="divide-y">
            {result.items.map((review) => (
              <article
                key={review.id}
                className="grid gap-4 p-4 transition-colors hover:bg-surface-muted/40 sm:p-5 md:grid-cols-[1fr_auto] md:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/admin/reviews/${review.id}?returnTo=${encodeURIComponent(pageHref(result.page))}`}
                      className="font-display text-lg font-semibold underline-offset-4 hover:text-primary hover:underline"
                    >
                      {review.productName}
                    </Link>
                    <ReviewStatusBadge status={review.status} />
                    {review.verifiedPurchase ? (
                      <span className="rounded-full border px-2.5 py-1 text-xs font-bold">
                        Verified
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <ReviewStars rating={review.rating} />
                    <span className="font-bold">{review.title}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {review.reviewerName} · {review.reviewerEmail} · Updated{" "}
                    {date(review.updatedAt)}
                  </p>
                </div>
                <Link
                  href={`/admin/reviews/${review.id}?returnTo=${encodeURIComponent(pageHref(result.page))}`}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  Moderate review
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No reviews match these filters. Adjust your search or clear the filters.
          </p>
        )}
      </section>
      {result.pageCount > 1 ? (
        <nav aria-label="Review pages" className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <Link
            aria-disabled={result.page <= 1}
            tabIndex={result.page <= 1 ? -1 : undefined}
            href={pageHref(Math.max(1, result.page - 1))}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Previous
          </Link>
          <span>
            Page {result.page} of {result.pageCount} · {result.total} reviews
          </span>
          <Link
            aria-disabled={result.page >= result.pageCount}
            tabIndex={result.page >= result.pageCount ? -1 : undefined}
            href={pageHref(Math.min(result.pageCount, result.page + 1))}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Next
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
