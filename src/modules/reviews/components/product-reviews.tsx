import Link from "next/link";

import { ReviewForm } from "@/modules/reviews/components/review-form";
import { ReviewStars } from "@/modules/reviews/components/stars";
import type { CustomerReviewRecord, PublicReviewData } from "@/modules/reviews/types";

function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(value);
}

export function ProductReviews({
  data,
  productId,
  productSlug,
  customer,
  existingReview,
}: Readonly<{
  data: PublicReviewData;
  productId: string;
  productSlug: string;
  customer: Readonly<{ name: string }> | null;
  existingReview: CustomerReviewRecord | null;
}>) {
  const { summary, reviews } = data;
  return (
    <section id="reviews" className="store-section border-t border-black/10">
      <div className="store-container grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div>
          <p className="store-eyebrow">Customer feedback</p>
          <h2 className="mt-3 font-serif text-4xl sm:text-5xl">Reviews</h2>
          {summary.reviewCount ? (
            <div className="mt-6">
              <div className="flex items-center gap-3">
                <span className="font-serif text-5xl">{summary.averageRating.toFixed(1)}</span>
                <div>
                  <ReviewStars rating={summary.averageRating} className="text-lg" />
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-black/50">
                    {summary.reviewCount} approved{" "}
                    {summary.reviewCount === 1 ? "review" : "reviews"}
                  </p>
                </div>
              </div>
              <div className="mt-7 space-y-2">
                {[5, 4, 3, 2, 1].map((rating) => {
                  const count = summary.distribution[rating as 1 | 2 | 3 | 4 | 5];
                  const width = summary.reviewCount ? (count / summary.reviewCount) * 100 : 0;
                  return (
                    <div
                      key={rating}
                      className="grid grid-cols-[2rem_1fr_2rem] items-center gap-3 text-xs"
                    >
                      <span>{rating}★</span>
                      <span className="h-1.5 bg-black/10">
                        <span className="block h-full bg-black" style={{ width: `${width}%` }} />
                      </span>
                      <span className="text-right text-black/50">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="mt-5 max-w-md text-sm leading-7 text-black/55">
              No approved reviews yet. Be the first customer to share an experience with this piece.
            </p>
          )}
          <div className="mt-9">
            {customer ? (
              <ReviewForm
                productId={productId}
                productSlug={productSlug}
                defaultName={customer.name}
                existing={existingReview}
              />
            ) : (
              <div className="rounded-2xl border border-black/15 p-6">
                <p className="font-serif text-2xl">Purchased or tried this piece?</p>
                <p className="mt-2 text-sm leading-6 text-black/55">
                  Sign in to submit one review per product. Every review is checked by an
                  administrator before publication.
                </p>
                <Link
                  href={`/sign-in?callbackUrl=${encodeURIComponent(`/products/${productSlug}#reviews`)}`}
                  className="store-button store-button-dark mt-5"
                >
                  Sign in to review
                </Link>
              </div>
            )}
          </div>
        </div>

        <div>
          {reviews.length ? (
            <div className="divide-y divide-black/10 border-t border-black/10">
              {reviews.map((review) => (
                <article key={review.id} className="py-7 sm:py-9">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <ReviewStars rating={review.rating} />
                      {review.verifiedPurchase ? (
                        <span className="border border-black/20 px-2 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em]">
                          Verified purchase
                        </span>
                      ) : null}
                    </div>
                    <time className="text-xs text-black/45">{date(review.publishedAt)}</time>
                  </div>
                  <h3 className="mt-4 font-serif text-2xl">{review.title}</h3>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-black/65">
                    {review.body}
                  </p>
                  {review.images.length ? (
                    <div className="mt-5 flex flex-wrap gap-3">
                      {review.images.map((image) => (
                        <a
                          key={image.id}
                          href={image.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block size-24 overflow-hidden bg-black/5 sm:size-28"
                        >
                          {/* ImageKit account host is configurable. */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={image.thumbnailUrl ?? image.url}
                            alt="Customer review"
                            className="size-full object-cover transition hover:scale-[1.02]"
                          />
                        </a>
                      ))}
                    </div>
                  ) : null}
                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-black/50">
                    {review.displayName}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid min-h-72 place-items-center border border-dashed border-black/20 p-8 text-center text-sm text-black/50">
              Approved customer reviews will appear here.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
