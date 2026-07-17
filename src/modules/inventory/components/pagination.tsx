import Link from "next/link";

function href(page: number, query: string, filter: string) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (filter !== "ALL") params.set("filter", filter);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return `/admin/inventory${suffix ? `?${suffix}` : ""}`;
}

export function InventoryPagination({
  page,
  pageCount,
  total,
  query,
  filter,
}: Readonly<{
  page: number;
  pageCount: number;
  total: number;
  query: string;
  filter: string;
}>) {
  if (pageCount <= 1) return <p className="text-sm text-muted-foreground">{total} variants</p>;
  return (
    <nav className="flex items-center justify-between gap-3" aria-label="Inventory pages">
      <p className="text-sm text-muted-foreground">
        Page {page} of {pageCount} · {total} variants
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link
            href={href(page - 1, query, filter)}
            className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
          >
            Previous
          </Link>
        ) : null}
        {page < pageCount ? (
          <Link
            href={href(page + 1, query, filter)}
            className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-surface-muted"
          >
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
