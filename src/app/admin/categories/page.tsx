import Link from "next/link";

import { FolderIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { ALL_CATEGORY_STATUSES, type CategoryStatusValue } from "@/modules/categories/constants";
import { CategoryFilters } from "@/modules/categories/components/category-filters";
import { CategoryTree } from "@/modules/categories/components/category-tree";
import { getCategoryCounts, listCategoryTree } from "@/modules/categories/repository";

function parseStatus(value: string | undefined): CategoryStatusValue | "ALL" {
  return value && ALL_CATEGORY_STATUSES.includes(value as CategoryStatusValue)
    ? (value as CategoryStatusValue)
    : "ALL";
}

export default async function CategoriesPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  await requirePermission(PERMISSIONS.categoriesRead, "/admin/categories");
  const access = await getCurrentAccess();
  const canManage = access ? hasPermission(access, PERMISSIONS.categoriesManage) : false;
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status = parseStatus(typeof params.status === "string" ? params.status : undefined);
  const includeArchived = params.archived === "1";
  const operation = typeof params.operation === "string" ? params.operation : "";
  const [categories, counts] = await Promise.all([
    listCategoryTree({ query, status, includeArchived }),
    getCategoryCounts(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog structure"
        title="Nested categories"
        description="Organize jewellery into an unlimited-depth hierarchy with stable paths, media, publishing controls, safe branch moves, and reversible archiving."
        action={
          canManage ? (
            <Link
              href="/admin/categories/new"
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-95"
            >
              Add category
            </Link>
          ) : undefined
        }
      />

      {operation ? (
        <div
          role="status"
          className={`rounded-2xl border p-4 text-sm ${
            operation.endsWith("error")
              ? "border-danger/25 bg-danger-soft text-danger"
              : "border-success/25 bg-success-soft text-success"
          }`}
        >
          <p className="font-bold">
            {operation === "archived"
              ? "Category branch archived"
              : operation === "restored"
                ? "Category branch restored"
                : operation === "reordered"
                  ? "Category order updated"
                  : "The category operation could not be completed"}
          </p>
          <p className="mt-1">
            {operation.endsWith("error")
              ? "Reload the page and retry. Check parent state and permissions if the problem continues."
              : "The hierarchy and affected catalog pages have been refreshed."}
          </p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current categories"
          value={String(counts.total)}
          detail="All non-archived category records."
        />
        <StatCard
          label="Published"
          value={String(counts.active)}
          detail="Active categories eligible for storefront display."
        />
        <StatCard
          label="Draft and hidden"
          value={String(counts.draft + counts.hidden)}
          detail={`${counts.draft} draft · ${counts.hidden} hidden`}
        />
        <StatCard
          label="Archived"
          value={String(counts.archived)}
          detail={`${counts.featured} current categories are featured.`}
        />
      </div>

      <CategoryFilters query={query} status={status} includeArchived={includeArchived} />

      {categories.length ? (
        <section aria-label="Category hierarchy">
          <CategoryTree categories={categories} canManage={canManage} />
        </section>
      ) : (
        <EmptyState
          icon={<FolderIcon />}
          title={query ? "No matching categories" : "Create your first category"}
          description={
            query
              ? "Try a broader search, change the status filter, or include archived categories."
              : "Start with a broad root such as Earrings, Necklaces, Bracelets, or Rings, then add as many child levels as required."
          }
          action={
            canManage ? (
              <Link
                href="/admin/categories/new"
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
              >
                Add category
              </Link>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
