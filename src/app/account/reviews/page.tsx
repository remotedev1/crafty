import Link from "next/link";

import { requireSession } from "@/modules/auth/access";
import { AccountEmptyState, AccountIcon, AccountPageHeading } from "@/modules/auth/components/account-ui";
import { withdrawReviewAction } from "@/modules/reviews/actions";
import { ReviewStars } from "@/modules/reviews/components/stars";
import { ReviewStatusBadge } from "@/modules/reviews/components/status-badge";
import { listCustomerReviews } from "@/modules/reviews/repository";

export const dynamic = "force-dynamic";

function date(value: Date) { return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(value); }

export default async function AccountReviewsPage() {
  const access = await requireSession("/account/reviews");
  const reviews = await listCustomerReviews(access.user.id);

  return (
    <>
      <AccountPageHeading eyebrow="YOUR VOICE MATTERS" title="Your reviews." description="Every piece has a story. Revisit your reviews, check their approval status and see any feedback from the Crafty team." action={<Link href="/shop" className="account-button">Browse pieces <AccountIcon name="arrow" /></Link>} />
      {reviews.length ? (
        <section className="account-record-list" aria-label="Your product reviews">
          {reviews.map((review) => (
            <article key={review.id} className="account-record">
              <div className="account-record-head">
                <div>
                  <span className="account-mini-label">YOUR EXPERIENCE</span>
                  <h2 className="account-record-title mt-2"><Link href={`/products/${review.productSlug}#reviews`} className="hover:underline">{review.productName}</Link></h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <ReviewStatusBadge status={review.status} />
                  {review.verifiedPurchase ? <span className="account-tag account-tag-success"><AccountIcon name="check" /> Verified purchase</span> : null}
                </div>
              </div>
              <div className="account-review-stars"><ReviewStars rating={review.rating} /><strong className="text-sm">{review.title}</strong></div>
              <p className="account-review-text">{review.body}</p>
              {review.moderationNote ? <div className="account-moderator-note"><strong>Message from our team:</strong> {review.moderationNote}</div> : null}
              <div className="account-record-foot"><span>UPDATED {date(review.updatedAt)}</span><span>{review.status === "APPROVED" ? "PUBLISHED REVIEW" : "REVIEW DETAILS"}</span></div>
              <div className="account-review-actions">
                <Link href={`/products/${review.productSlug}#reviews`} className="account-button">{review.status === "APPROVED" ? "View review" : "Edit review"} <AccountIcon name="arrow" /></Link>
                <form action={withdrawReviewAction.bind(null, review.id, review.productSlug)}>
                  <input type="hidden" name="version" value={review.version} />
                  <button type="submit" className="account-button account-button-danger">Withdraw review</button>
                </form>
              </div>
            </article>
          ))}
        </section>
      ) : <AccountEmptyState icon="reviews" title="Your words, your story." description="When you review a piece you've discovered, you'll be able to see and manage that review here." href="/shop" action="Discover a favourite" />}
    </>
  );
}
