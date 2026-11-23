import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { operationReturnHref } from "@/modules/admin/operations/query";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { moderateReviewAction } from "@/modules/reviews/actions";
import { MODERATION_STATUSES, reviewStatusLabels } from "@/modules/reviews/constants";
import { ReviewStars } from "@/modules/reviews/components/stars";
import { ReviewStatusBadge } from "@/modules/reviews/components/status-badge";
import { getAdminReview } from "@/modules/reviews/repository";

export const dynamic = "force-dynamic";

function dateTime(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(
    value,
  );
}

export default async function AdminReviewDetailPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<{ operation?: string; returnTo?: string }> }>) {
  await requirePermission(PERMISSIONS.reviewsRead, "/admin/reviews");
  const { id } = await params;
  const { operation, returnTo } = await searchParams;
  const review = await getAdminReview(id);
  if (!review) notFound();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Review moderation"
        title={review.productName}
        description={`Submitted by ${review.reviewerName} (${review.reviewerEmail}). Only approved reviews appear publicly and contribute to ratings.`}
        action={
          <Link
            href={operationReturnHref(returnTo, "/admin/reviews")}
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Back to reviews
          </Link>
        }
      />
      {operation === "saved" ? (
        <p className="rounded-xl border border-success/30 bg-success-soft p-4 text-sm text-success">
          The moderation decision was saved.
        </p>
      ) : null}
      {operation === "error" ? (
        <p className="rounded-xl border border-danger/30 bg-danger-soft p-4 text-sm text-danger">
          The review could not be updated. Refresh and try again.
        </p>
      ) : null}
      <div className="grid gap-7 xl:grid-cols-[minmax(0,1.35fr)_minmax(21rem,0.65fr)]">
        <div className="space-y-7">
          <section className="rounded-3xl border bg-surface p-6 shadow-card sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <ReviewStatusBadge status={review.status} />
              <ReviewStars rating={review.rating} className="text-lg" />
              {review.verifiedPurchase ? (
                <span className="rounded-full border px-3 py-1 text-xs font-bold">
                  Verified purchase
                </span>
              ) : null}
            </div>
            <h2 className="mt-5 font-display text-3xl font-semibold">{review.title}</h2>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-muted-foreground">
              {review.body}
            </p>
            <dl className="mt-6 grid gap-4 border-t pt-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Public display name</dt>
                <dd className="mt-1 font-bold">{review.displayName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Submitted</dt>
                <dd className="mt-1 font-bold">{dateTime(review.createdAt)}</dd>
              </div>
            </dl>
            {review.images.length ? (
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {review.images.map((image) => (
                  <a
                    key={image.id}
                    href={image.url}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-2xl border bg-surface-muted"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.thumbnailUrl ?? image.url}
                      alt="Customer review"
                      className="aspect-square w-full object-cover"
                    />
                  </a>
                ))}
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={`/products/${review.productSlug}#reviews`}
                target="_blank"
                className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
              >
                Open product
              </Link>
              <a
                href={`mailto:${review.reviewerEmail}`}
                className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
              >
                Email customer
              </a>
            </div>
          </section>
          <section className="rounded-3xl border bg-surface p-6 shadow-card sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Moderation history</h2>
            <div className="mt-6 divide-y">
              {review.events.map((event) => (
                <article key={event.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap justify-between gap-2">
                    <p className="font-bold">{event.type.replaceAll("_", " ").toLowerCase()}</p>
                    <time className="text-xs text-muted-foreground">
                      {dateTime(event.createdAt)}
                    </time>
                  </div>
                  {event.previousStatus && event.newStatus ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {reviewStatusLabels[event.previousStatus]} →{" "}
                      {reviewStatusLabels[event.newStatus]}
                    </p>
                  ) : null}
                  {event.note ? <p className="mt-2 text-sm leading-6">{event.note}</p> : null}
                  {event.actorName ? (
                    <p className="mt-1 text-xs text-muted-foreground">By {event.actorName}</p>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        </div>
        <aside className="xl:sticky xl:top-24 xl:h-fit">
          <form
            action={moderateReviewAction.bind(null, review.id)}
            className="rounded-3xl border bg-surface p-6 shadow-card sm:p-8"
          >
            <input type="hidden" name="version" value={review.version} />
            <h2 className="font-display text-2xl font-semibold">Moderation decision</h2>
            <label className="mt-6 block text-sm font-bold">
              Status
              <select
                name="status"
                defaultValue={review.status}
                className="mt-2 min-h-11 w-full rounded-xl border bg-surface px-3 text-sm"
              >
                {MODERATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {reviewStatusLabels[status]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-5 block text-sm font-bold">
              Customer-visible note
              <textarea
                name="note"
                defaultValue={review.moderationNote ?? ""}
                maxLength={1000}
                rows={5}
                className="mt-2 w-full rounded-xl border bg-surface px-3 py-3 text-sm leading-6"
                placeholder="Explain what needs revision, or record why the review was hidden."
              />
            </label>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">
              Approving publishes immediately. Rejecting lets the customer edit and resubmit. Hidden
              reviews remain invisible until another moderation decision.
            </p>
            <button className="mt-6 min-h-11 w-full rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
              Save decision
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
