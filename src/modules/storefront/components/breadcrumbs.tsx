import Link from "next/link";

import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd } from "@/modules/seo/structured-data";

export function StorefrontBreadcrumbs({
  items,
}: Readonly<{
  items: readonly Readonly<{ label: string; href?: string }>[];
}>) {
  const schemaItems = [{ label: "Home", href: "/" }, ...items];
  return (
    <>
      <JsonLd
        id={`breadcrumb-json-ld-${schemaItems
          .map((item) => item.label)
          .join("-")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}`}
        data={breadcrumbJsonLd(schemaItems)}
      />
      <nav
        aria-label="Breadcrumb"
        className="text-[0.68rem] uppercase tracking-[0.18em] text-black/50"
      >
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-black">
              Home
            </Link>
          </li>
          {items.map((item, index) => (
            <li key={`${item.label}-${index}`} className="flex items-center gap-2">
              <span aria-hidden="true">/</span>
              {item.href ? (
                <Link href={item.href} className="hover:text-black">
                  {item.label}
                </Link>
              ) : (
                <span className="text-black">{item.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
