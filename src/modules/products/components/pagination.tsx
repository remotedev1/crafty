import Link from "next/link";

function href(page: number, values: Readonly<Record<string, string | boolean>>) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  for (const [key, value] of Object.entries(values)) {
    if (value && value !== "ALL") params.set(key, value === true ? "1" : String(value));
  }
  return `/admin/products?${params.toString()}`;
}

export function ProductPagination({
  page,
  pageCount,
  total,
  query,
  status,
  categoryId,
  brandId,
  stock,
  archived,
  sort,
}: Readonly<{
  page: number;
  pageCount: number;
  total: number;
  query: string;
  status: string;
  categoryId: string;
  brandId: string;
  stock: string;
  archived: boolean;
  sort: string;
}>) {
  if (pageCount <= 1) return null;
  const values = { q: query, status, category: categoryId, brand: brandId, stock: stock === "ALL" ? "" : stock, archived, sort: sort === "latest" ? "" : sort };
  return (
    <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Product pages">
      <p className="text-muted-foreground">
        {total} products · Page {page} of {pageCount}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link
            className="rounded-xl border bg-surface px-4 py-2 font-bold"
            href={href(page - 1, values)}
          >
            Previous
          </Link>
        ) : null}
        {page < pageCount ? (
          <Link
            className="rounded-xl border bg-surface px-4 py-2 font-bold"
            href={href(page + 1, values)}
          >
            Next
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
