"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const labels: Record<string, string> = {
  admin: "Dashboard",
  products: "Products",
  brands: "Brands",
  sizes: "Sizes",
  "stall-events": "Stall events",
  "online-orders": "Online orders",
  orders: "Online orders",
  enquiries: "Enquiries",
  documentation: "Documentation",
  sales: "Sales",
  reviews: "Reviews",
  "reports": "Reports",
  "roles": "Roles & permissions",
  "seo": "SEO",
  "errors": "Error black box",
  categories: "Categories",
  collections: "Collections",
  imports: "Batch imports",
  inventory: "Inventory",
  "stock-in": "Stock In",
  users: "Users",
  audit: "Audit log",
  settings: "Settings",
};

export function AdminBreadcrumbs() {
  const pathname = usePathname();
  const segments = pathname.split("/").filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="min-w-0 text-xs text-muted-foreground">
      <ol className="flex min-w-0 items-center gap-2">
        {segments.map((segment, index) => {
          const href = `/${segments.slice(0, index + 1).join("/")}`;
          const isLast = index === segments.length - 1;
          const label = labels[segment] ?? (segment.length > 22 ? "Details" : segment.replaceAll("-", " "));

          return (
            <li key={href} className="flex min-w-0 items-center gap-2">
              {index > 0 ? <span aria-hidden="true">/</span> : null}
              {isLast ? (
                <span className="truncate font-semibold text-foreground" aria-current="page">
                  {label}
                </span>
              ) : (
                <Link href={href} className="truncate hover:text-foreground">
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
