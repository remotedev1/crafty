import Link from "next/link";

export function SalesPagination({
  page,
  pageCount,
  total,
  query,
  status,
}: Readonly<{ page: number; pageCount: number; total: number; query: string; status: string }>) {
  if (pageCount <= 1)
    return (
      <p className="text-sm text-muted-foreground">
        {total} sales record{total === 1 ? "" : "s"}
      </p>
    );
  const href = (next: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (status !== "ALL") params.set("status", status);
    params.set("page", String(next));
    return `/admin/sales?${params.toString()}`;
  };
  return (
    <nav
      aria-label="Sales pages"
      className="flex flex-wrap items-center justify-between gap-3 text-sm"
    >
      <p className="text-muted-foreground">
        {total} records · Page {page} of {pageCount}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link
            href={href(page - 1)}
            className="rounded-xl border px-4 py-2 font-bold hover:bg-surface-muted"
          >
            Previous
          </Link>
        ) : null}
        {page < pageCount ? (
          <Link
            href={href(page + 1)}
            className="rounded-xl border px-4 py-2 font-bold hover:bg-surface-muted"
          >
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
