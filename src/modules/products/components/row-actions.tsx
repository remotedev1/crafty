import Link from "next/link";

import { archiveProductAction, restoreProductAction } from "@/modules/products/actions";

export function ProductRowActions({
  id,
  archived,
  canManage,
  returnTo = "/admin/products",
}: Readonly<{ id: string; archived: boolean; canManage: boolean; returnTo?: string }>) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Link
        href={`/admin/products/${id}?returnTo=${encodeURIComponent(returnTo)}`}
        className="inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-bold hover:bg-surface-muted"
      >
        View
      </Link>
      {canManage && !archived ? (
        <>
          <Link
            href={`/admin/products/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`}
            className="inline-flex min-h-10 items-center rounded-xl border px-3 text-xs font-bold hover:bg-surface-muted"
          >
            Edit
          </Link>
          <details className="">
            <summary className="inline-flex min-h-10 cursor-pointer items-center rounded-xl px-3 text-xs font-bold text-danger hover:bg-danger-soft">Archive</summary>
            <div className="mt-2 w-60 max-w-full rounded-xl border bg-surface-muted/40 p-3">
              <p className="mb-3 text-xs leading-5">Archive this product? Its existing stock and transaction references will be protected by server rules.</p>
              <form action={archiveProductAction.bind(null, id)}>
                <button type="submit" className="min-h-10 w-full rounded-lg bg-danger px-3 text-xs font-bold text-white">Confirm archive</button>
              </form>
            </div>
          </details>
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
