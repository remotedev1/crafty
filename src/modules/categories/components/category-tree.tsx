import { CategoryRowActions } from "@/modules/categories/components/category-row-actions";
import { CategoryStatusBadge } from "@/modules/categories/components/category-status-badge";
import type { CategoryTreeNode } from "@/modules/categories/types";

function CategoryNode({
  category,
  canManage,
}: Readonly<{ category: CategoryTreeNode; canManage: boolean }>) {
  const hasChildren = category.children.length > 0;
  const content = (
    <div className="grid gap-4 rounded-2xl border bg-surface p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border bg-surface-muted text-sm font-bold text-primary">
          {category.imageUrl ? (
            // ImageKit may use a custom endpoint configured after build time.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={category.imageUrl}
              alt={category.imageAlt ?? ""}
              className="size-full object-cover"
            />
          ) : (
            category.name.slice(0, 1).toUpperCase()
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-bold sm:text-base">{category.name}</h3>
            <CategoryStatusBadge status={category.status} />
            {category.isFeatured ? (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.68rem] font-bold text-primary">
                Featured
              </span>
            ) : null}
          </div>
          <p className="mt-1 truncate text-xs text-muted-foreground">{category.path}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Depth {category.depth} · Order {category.sortOrder} · {category.childCount}{" "}
            {category.childCount === 1 ? "child" : "children"}
          </p>
        </div>
      </div>

      {canManage ? (
        <CategoryRowActions
          categoryId={category.id}
          categoryName={category.name}
          isArchived={Boolean(category.deletedAt)}
          canRestore={category.archiveBatchId === category.id}
        />
      ) : null}
    </div>
  );

  if (!hasChildren) return <li>{content}</li>;

  return (
    <li>
      {content}
      <details open className="group/category ml-4 mt-2 sm:ml-6">
        <summary className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-xs font-bold text-muted-foreground hover:bg-surface-muted hover:text-foreground">
          <span className="group-open/category:rotate-90">›</span>
          <span>
            {category.children.length} nested{" "}
            {category.children.length === 1 ? "category" : "categories"}
          </span>
        </summary>
        <ul className="mt-2 space-y-3 border-l pl-4 sm:pl-6">
          {category.children.map((child) => (
            <CategoryNode key={child.id} category={child} canManage={canManage} />
          ))}
        </ul>
      </details>
    </li>
  );
}

export function CategoryTree({
  categories,
  canManage,
}: Readonly<{ categories: readonly CategoryTreeNode[]; canManage: boolean }>) {
  return (
    <ul className="space-y-3">
      {categories.map((category) => (
        <CategoryNode key={category.id} category={category} canManage={canManage} />
      ))}
    </ul>
  );
}
