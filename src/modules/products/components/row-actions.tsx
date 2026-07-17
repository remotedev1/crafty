import Link from "next/link";

import { archiveProductAction, restoreProductAction } from "@/modules/products/actions";

export function ProductRowActions({
  id,
  archived,
  canManage,
}: Readonly<{ id: string; archived: boolean; canManage: boolean }>) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Link
        href={`/admin/products/${id}`}
        className="inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-bold hover:bg-surface-muted"
      >
        View
      </Link>
      {canManage && !archived ? (
        <>
          <Link
            href={`/admin/products/${id}/edit`}
            className="inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-bold hover:bg-surface-muted"
          >
            Edit
          </Link>
          <form action={archiveProductAction.bind(null, id)}>
            <button className="min-h-10 rounded-xl px-3 text-xs font-bold text-danger hover:bg-danger-soft">
              Archive
            </button>
          </form>
        </>
      ) : null}
      {canManage && archived ? (
        <form action={restoreProductAction.bind(null, id)}>
          <button className="min-h-10 rounded-xl bg-primary-soft px-3 text-xs font-bold text-primary">
            Restore
          </button>
        </form>
      ) : null}
    </div>
  );
}
