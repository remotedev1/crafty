import Link from "next/link";

import {
  archiveCategoryAction,
  reorderCategoryAction,
  restoreCategoryAction,
} from "@/modules/categories/actions";

const actionClass =
  "inline-flex min-h-9 items-center justify-center rounded-lg border bg-surface px-2.5 text-xs font-bold hover:bg-surface-muted";

export function CategoryRowActions({
  categoryId,
  categoryName,
  isArchived,
  canRestore,
}: Readonly<{
  categoryId: string;
  categoryName: string;
  isArchived: boolean;
  canRestore: boolean;
}>) {
  if (isArchived) {
    return canRestore ? (
      <form action={restoreCategoryAction.bind(null, categoryId)}>
        <button type="submit" className={`${actionClass} text-success`}>
          Restore branch
        </button>
      </form>
    ) : (
      <span className="text-xs text-muted-foreground">Restore with parent branch</span>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <form action={reorderCategoryAction.bind(null, categoryId, "up")}>
        <button type="submit" className={actionClass} aria-label={`Move ${categoryName} up`}>
          ↑
        </button>
      </form>
      <form action={reorderCategoryAction.bind(null, categoryId, "down")}>
        <button type="submit" className={actionClass} aria-label={`Move ${categoryName} down`}>
          ↓
        </button>
      </form>
      <Link href={`/admin/categories/${categoryId}/edit`} className={actionClass}>
        Edit
      </Link>
      <details className="relative">
        <summary className={`${actionClass} cursor-pointer text-danger`}>Archive</summary>
        <div className="absolute right-0 top-[calc(100%+0.5rem)] z-30 w-72 rounded-2xl border bg-surface p-4 shadow-card">
          <p className="text-sm font-bold">Archive {categoryName}?</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            The complete branch will be hidden. It can be restored later.
          </p>
          <form action={archiveCategoryAction.bind(null, categoryId)} className="mt-3 flex gap-2">
            <button
              type="submit"
              className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-danger px-3 text-xs font-bold text-white"
            >
              Confirm archive
            </button>
          </form>
        </div>
      </details>
    </div>
  );
}
