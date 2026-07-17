import Link from "next/link";

import { Container } from "@/components/container";
import { requireSession } from "@/modules/auth/access";
import { withdrawReviewAction } from "@/modules/reviews/actions";
import { ReviewStars } from "@/modules/reviews/components/stars";
import { ReviewStatusBadge } from "@/modules/reviews/components/status-badge";
import { listCustomerReviews } from "@/modules/reviews/repository";

export const dynamic = "force-dynamic";

function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(value);
}

export default async function AccountReviewsPage() {
  const access = await requireSession("/account/reviews");
  const reviews = await listCustomerReviews(access.user.id);

  return (
    <main>
      <Container className="min-h-screen py-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">
              Customer account
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold">Your reviews</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Review statuses and administrator feedback are visible here. Editing an approved
              review sends it back for approval.
            </p>
          </div>
          <Link
            href="/account"
            className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
          >
            Back to account
          </Link>
        </div>

        <section className="mt-10 overflow-hidden rounded-3xl border bg-surface shadow-card">
          {reviews.length ? (
            <div className="divide-y">
              {reviews.map((review) => (
                <article
                  key={review.id}
                  className="grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/products/${review.productSlug}#reviews`}
                        className="font-display text-2xl font-semibold hover:underline"
                      >
                        {review.productName}
                      </Link>
                      <ReviewStatusBadge status={review.status} />
                      {review.verifiedPurchase ? (
                        <span className="rounded-full border px-3 py-1 text-xs font-bold">
                          Verified purchase
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <ReviewStars rating={review.rating} />
                      <span className="text-sm font-bold">{review.title}</span>
                    </div>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                      {review.body}
                    </p>
                    {review.moderationNote ? (
                      <p className="mt-3 rounded-xl bg-surface-muted p-3 text-sm">
                        <strong>Moderator note:</strong> {review.moderationNote}
                      </p>
                    ) : null}
                    <p className="mt-3 text-xs text-muted-foreground">
                      Updated {date(review.updatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 lg:flex-col">
                    <Link
                      href={`/products/${review.productSlug}#reviews`}
                      className="rounded-xl border px-4 py-2 text-center text-sm font-bold hover:bg-surface-muted"
                    >
                      {review.status === "APPROVED" ? "View review" : "Edit review"}
                    </Link>
                    <form action={withdrawReviewAction.bind(null, review.id, review.productSlug)}>
                      <input type="hidden" name="version" value={review.version} />
                      <button className="w-full rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50">
                        Withdraw
                      </button>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center">
              <h2 className="font-display text-2xl font-semibold">No reviews yet</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Open a product page to share your experience.
              </p>
              <Link
                href="/shop"
                className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
              >
                Browse products
              </Link>
            </div>
          )}
        </section>
      </Container>
    </main>
  );
}
