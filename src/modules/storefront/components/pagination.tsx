import Link from "next/link";

import {
  buildStorefrontQueryString,
  type StorefrontSearchParams,
} from "@/modules/storefront/query";

export function StorefrontPagination({
  page,
  pageCount,
  params,
  pathname,
}: Readonly<{
  page: number;
  pageCount: number;
  params: StorefrontSearchParams;
  pathname: string;
}>) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (item) => item === 1 || item === pageCount || Math.abs(item - page) <= 2,
  );

  return (
    <nav
      aria-label="Product pages"
      className="mt-14 flex flex-wrap items-center justify-center gap-2"
    >
      {page > 1 ? (
        <Link
          href={`${pathname}${buildStorefrontQueryString(params, { page: page - 1 })}`}
          className="store-page-link"
        >
          Previous
        </Link>
      ) : null}
      {pages.map((item, index) => {
        const previous = pages[index - 1];
        return (
          <span key={item} className="contents">
            {previous && item - previous > 1 ? <span className="px-1 text-black/40">…</span> : null}
            <Link
              href={`${pathname}${buildStorefrontQueryString(params, { page: item })}`}
              aria-current={item === page ? "page" : undefined}
              className="store-page-link"
            >
              {item}
            </Link>
          </span>
        );
      })}
      {page < pageCount ? (
        <Link
          href={`${pathname}${buildStorefrontQueryString(params, { page: page + 1 })}`}
          className="store-page-link"
        >
          Next
        </Link>
      ) : null}
    </nav>
  );
}
