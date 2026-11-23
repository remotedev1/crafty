"use client";

import Link from "next/link";
import { useState } from "react";

const actionClass =
  "inline-flex min-h-9 items-center justify-center rounded-lg border bg-surface px-2.5 text-xs font-bold hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60";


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
  const [pending, setPending] = useState(false);

  async function runMutation(path: string, fallbackPath: string) {
    setPending(true);
    try {
      const response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
      });
      const payload = (await response.json().catch(() => null)) as
        | { redirectTo?: string }
        | null;
      window.location.assign(payload?.redirectTo || fallbackPath);
    } catch {
      window.location.assign(fallbackPath);
    }
  }

  if (isArchived) {
    return canRestore ? (
      <button
        type="button"
        className={`${actionClass} text-success`}
        disabled={pending}
        onClick={() =>
          runMutation(
            `/admin/categories/${categoryId}/restore`,
            "/admin/categories?archived=1&operation=restore-error",
          )
        }
      >
        Restore branch
      </button>
    ) : (
      <span className="text-xs text-muted-foreground">Restore with parent branch</span>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        className={actionClass}
        aria-label={`Move ${categoryName} up`}
        disabled={pending}
        onClick={() =>
          runMutation(
            `/admin/categories/${categoryId}/reorder?direction=up`,
            "/admin/categories?operation=reorder-error",
          )
        }
      >
        {"\u2191"}
      </button>
      <button
        type="button"
        className={actionClass}
        aria-label={`Move ${categoryName} down`}
        disabled={pending}
        onClick={() =>
          runMutation(
            `/admin/categories/${categoryId}/reorder?direction=down`,
            "/admin/categories?operation=reorder-error",
          )
        }
      >
        {"\u2193"}
      </button>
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
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="inline-flex min-h-9 flex-1 items-center justify-center rounded-lg bg-danger px-3 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
              disabled={pending}
              onClick={() =>
                runMutation(
                  `/admin/categories/${categoryId}/archive`,
                  "/admin/categories?operation=archive-error",
                )
              }
            >
              Confirm archive
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
