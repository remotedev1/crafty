import Link from "next/link";

function href(base: string, page: number, query: string, status: string, archived: boolean) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status !== "ALL") params.set("status", status);
  if (archived) params.set("archived", "1");
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${base}?${search}` : base;
}

export function MasterDataPagination({
  base,
  page,
  pageCount,
  total,
  query,
  status,
  archived,
}: Readonly<{
  base: string;
  page: number;
  pageCount: number;
  total: number;
  query: string;
  status: string;
  archived: boolean;
}>) {
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col gap-3 rounded-2xl border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-muted-foreground">
        Page {page} of {pageCount} · {total} records
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link
            href={href(base, page - 1, query, status, archived)}
            className="inline-flex min-h-10 items-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
          >
            Previous
          </Link>
        ) : null}
        {page < pageCount ? (
          <Link
            href={href(base, page + 1, query, status, archived)}
            className="inline-flex min-h-10 items-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
          >
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
