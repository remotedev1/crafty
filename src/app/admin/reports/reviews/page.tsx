import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { ReviewStars } from "@/modules/reviews/components/stars";
import { getReviewAnalytics } from "@/modules/reviews/repository";

export const dynamic = "force-dynamic";

export default async function ReviewAnalyticsPage() {
  await requirePermission(PERMISSIONS.reportsRead, "/admin/reports/reviews");
  const data = await getReviewAnalytics();
  const maximum = Math.max(1, ...data.distribution.map((item) => item.count));
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer sentiment"
        title="Review analytics"
        description="Approved ratings, moderation workload, verified purchases, and the products generating the strongest customer feedback."
        action={
          <Link
            href="/admin/reviews"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Moderate reviews
          </Link>
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Approved"
          value={String(data.summary.approved)}
          detail="Published reviews"
        />
        <StatCard label="Pending" value={String(data.summary.pending)} detail="Needs moderation" />
        <StatCard
          label="Average rating"
          value={data.summary.averageRating ? data.summary.averageRating.toFixed(1) : "—"}
          detail="Approved reviews"
        />
        <StatCard
          label="Verified"
          value={String(data.summary.verified)}
          detail="Matched completed sales"
        />
        <StatCard
          label="Hidden/rejected"
          value={String(data.summary.hidden + data.summary.rejected)}
          detail="Not public"
        />
      </section>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="rounded-3xl border bg-surface p-6 shadow-card">
          <h2 className="font-display text-2xl font-semibold">Rating distribution</h2>
          <div className="mt-6 space-y-4">
            {[5, 4, 3, 2, 1].map((rating) => {
              const count = data.distribution.find((item) => item.rating === rating)?.count ?? 0;
              return (
                <div key={rating} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-3">
                  <ReviewStars rating={rating} />
                  <div className="h-3 rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(count / maximum) * 100}%` }}
                    />
                  </div>
                  <span className="text-right text-sm font-bold">{count}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="overflow-hidden rounded-3xl border bg-surface shadow-card">
          <div className="p-6">
            <h2 className="font-display text-2xl font-semibold">Most-reviewed products</h2>
          </div>
          {data.products.length ? (
            <div className="divide-y">
              {data.products.map((product, index) => (
                <article
                  key={product.productSlug}
                  className="grid grid-cols-[2rem_1fr_auto] items-center gap-3 p-5"
                >
                  <span className="font-display text-xl text-muted-foreground">{index + 1}</span>
                  <div>
                    <Link
                      href={`/products/${product.productSlug}#reviews`}
                      className="font-bold hover:underline"
                    >
                      {product.productName}
                    </Link>
                    <div className="mt-1 flex items-center gap-2">
                      <ReviewStars rating={product.averageRating} />
                      <span className="text-xs text-muted-foreground">
                        {product.averageRating.toFixed(1)}
                      </span>
                    </div>
                  </div>
                  <span className="text-sm font-bold">{product.reviewCount}</span>
                </article>
              ))}
            </div>
          ) : (
            <p className="p-8 text-sm text-muted-foreground">No approved reviews yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
