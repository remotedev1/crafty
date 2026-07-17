import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { getWishlistAnalytics } from "@/modules/wishlist/repository";

export const dynamic = "force-dynamic";

export default async function WishlistAnalyticsPage() {
  await requirePermission(PERMISSIONS.reportsRead, "/admin/reports/wishlists");
  const analytics = await getWishlistAnalytics();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Customer intent"
        title="Wishlist analytics"
        description="Understand which published products customers save before they enquire or purchase."
        action={
          <Link
            href="/admin/products"
            className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
          >
            Open products
          </Link>
        }
      />
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Customer wishlists"
          value={String(analytics.wishlistCount)}
          detail="Persistent signed-in wishlists"
        />
        <StatCard
          label="Saved products"
          value={String(analytics.itemCount)}
          detail="Current wishlist entries"
        />
        <StatCard
          label="Shared wishlists"
          value={String(analytics.publicWishlistCount)}
          detail="Public links currently enabled"
        />
        <StatCard
          label="Average list size"
          value={analytics.averageItemsPerWishlist.toFixed(1)}
          detail="Saved products per wishlist"
        />
      </section>
      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
        <h2 className="font-display text-2xl font-semibold">Most wishlisted products</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          A demand signal that can guide promotion, stock, and collection planning.
        </p>
        {analytics.topProducts.length ? (
          <div className="mt-6 divide-y">
            {analytics.topProducts.map(({ product, wishlistCount }, index) => (
              <div
                key={product.id}
                className="grid gap-2 py-4 first:pt-0 last:pb-0 sm:grid-cols-[3rem_1fr_9rem_auto] sm:items-center"
              >
                <span className="font-display text-xl font-semibold">#{index + 1}</span>
                <div>
                  <p className="font-bold">{product.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {product.categoryName ?? "Uncategorised"}
                  </p>
                </div>
                <p>
                  {wishlistCount} {wishlistCount === 1 ? "save" : "saves"}
                </p>
                <Link
                  href={`/admin/products/${product.id}`}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  View product
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
            No wishlist activity has been recorded yet.
          </p>
        )}
      </section>
    </div>
  );
}
