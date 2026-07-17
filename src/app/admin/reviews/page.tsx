import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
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
  const query = one(params.q).trim();
  const statusValue = one(params.status);
  const status = REVIEW_STATUSES.includes(statusValue as ReviewStatusValue)
    ? (statusValue as ReviewStatusValue)
    : "ALL";
  const ratingValue = Number(one(params.rating));
  const rating =
    Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5 ? ratingValue : "ALL";
  const verifiedValue = one(params.verified);
  const verified = verifiedValue === "YES" || verifiedValue === "NO" ? verifiedValue : "ALL";
  const page = Math.max(1, Number(one(params.page)) || 1);
  const [result, summary] = await Promise.all([
    listAdminReviews({ query, status, rating, verified, page }),
    getReviewAdminSummary(),
  ]);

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
      <form className="grid gap-3 rounded-3xl border bg-surface p-4 shadow-card md:grid-cols-[minmax(14rem,1fr)_repeat(3,minmax(9rem,auto))_auto]">
        <input
          name="q"
          defaultValue={query}
          placeholder="Product, customer, title…"
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        />
        <select
          name="status"
          defaultValue={status}
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        >
          <option value="ALL">All statuses</option>
          {REVIEW_STATUSES.map((value) => (
            <option key={value} value={value}>
              {reviewStatusLabels[value]}
            </option>
          ))}
        </select>
        <select
          name="rating"
          defaultValue={rating}
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        >
          <option value="ALL">All ratings</option>
          {[5, 4, 3, 2, 1].map((value) => (
            <option key={value} value={value}>
              {value} stars
            </option>
          ))}
        </select>
        <select
          name="verified"
          defaultValue={verified}
          className="min-h-11 rounded-xl border bg-surface px-3 text-sm"
        >
          <option value="ALL">All purchases</option>
          <option value="YES">Verified purchase</option>
          <option value="NO">Not verified</option>
        </select>
        <button className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
          Filter
        </button>
      </form>
      <section className="overflow-hidden rounded-3xl border bg-surface shadow-card">
        {result.items.length ? (
          <div className="divide-y">
            {result.items.map((review) => (
              <article
                key={review.id}
                className="grid gap-4 p-5 sm:p-6 md:grid-cols-[1fr_auto] md:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Link
                      href={`/admin/reviews/${review.id}`}
                      className="font-display text-xl font-semibold hover:underline"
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
                  href={`/admin/reviews/${review.id}`}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  Moderate review
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="p-10 text-center text-sm text-muted-foreground">
            No reviews match these filters.
          </p>
        )}
      </section>
      {result.pageCount > 1 ? (
        <nav className="flex justify-between text-sm">
          <Link
            aria-disabled={page <= 1}
            href={`/admin/reviews?page=${Math.max(1, page - 1)}`}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Previous
          </Link>
          <span>
            Page {page} of {result.pageCount}
          </span>
          <Link
            aria-disabled={page >= result.pageCount}
            href={`/admin/reviews?page=${Math.min(result.pageCount, page + 1)}`}
            className="rounded-xl border px-4 py-2 font-bold aria-disabled:pointer-events-none aria-disabled:opacity-40"
          >
            Next
          </Link>
        </nav>
      ) : null}
    </div>
  );
}
