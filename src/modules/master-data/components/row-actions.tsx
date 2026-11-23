import Link from "next/link";

import {
  archiveMasterDataAction,
  reorderMasterDataAction,
  restoreMasterDataAction,
} from "@/modules/master-data/actions";
import type { MasterDataDefinition } from "@/modules/master-data/definitions";

const actionClass =
  "inline-flex min-h-9 items-center justify-center rounded-lg border bg-surface px-2.5 text-xs font-bold hover:bg-surface-muted";

export function MasterDataRowActions({
  definition,
  id,
  name,
  archived,
}: Readonly<{ definition: MasterDataDefinition; id: string; name: string; archived: boolean }>) {
  if (archived) {
    return (
      <form action={restoreMasterDataAction.bind(null, definition.kind, id)}>
        <button type="submit" className={`${actionClass} text-success`}>
          Restore
        </button>
      </form>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <form action={reorderMasterDataAction.bind(null, definition.kind, id, "up")}>
        <button type="submit" className={actionClass} aria-label={`Move ${name} up`}>
          ↑
        </button>
      </form>
      <form action={reorderMasterDataAction.bind(null, definition.kind, id, "down")}>
        <button type="submit" className={actionClass} aria-label={`Move ${name} down`}>
          ↓
        </button>
      </form>
      <Link href={`${definition.route}/${id}/edit`} className={actionClass}>
        Edit
      </Link>
      <details className="">
        <summary className={`${actionClass} cursor-pointer text-danger`}>Archive</summary>
        <div className="mt-2 w-72 max-w-full rounded-xl border bg-surface-muted/40 p-4">
          <p className="text-sm font-bold">Archive {name}?</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            It will be removed from active catalog choices and can be restored later.
          </p>
          <form action={archiveMasterDataAction.bind(null, definition.kind, id)} className="mt-3">
            <button
              type="submit"
              className="inline-flex min-h-9 w-full items-center justify-center rounded-lg bg-danger px-3 text-xs font-bold text-white"
            >
              Confirm archive
            </button>
          </form>
        </div>
      </details>
    </div>
  );
}
