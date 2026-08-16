"use client";

import { useMemo, useState } from "react";

const DOCUMENTATION_INDEX = [
  {
    category: "Getting started",
    title: "System overview",
    href: "#system-map",
    description:
      "Understand how catalogue, inventory, orders, payments, customers, and security connect.",
    keywords: "architecture relationship data model flow overview",
  },
  {
    category: "Catalogue",
    title: "Products",
    href: "#products",
    description: "Product lifecycle, publishing, archival, SEO, media, and classifications.",
    keywords: "product create edit archive restore publish draft active seo",
  },
  {
    category: "Catalogue",
    title: "Product variants",
    href: "#variants",
    description: "SKU-level sellable units, pricing, media, and inventory identity.",
    keywords: "variant sku barcode price compare at media stock",
  },
  {
    category: "Catalogue",
    title: "Categories",
    href: "#categories",
    description: "Category hierarchy, parent/child relationships, and circular-tree protection.",
    keywords: "category categories tree parent child hierarchy slug",
  },
  {
    category: "Catalogue",
    title: "Collections",
    href: "#classifications",
    description: "Reusable merchandising groups attached to products.",
    keywords: "collection merchandising classification master data",
  },
  {
    category: "Catalogue",
    title: "Materials, colors, tags & labels",
    href: "#classifications",
    description: "Reusable product classification records and their assignments.",
    keywords: "material materials color colors tag tags label labels master data",
  },
  {
    category: "Inventory",
    title: "Inventory balance",
    href: "#inventory-balance",
    description: "How on-hand, reserved, and available stock are represented.",
    keywords: "inventory stock balance on hand reserved available quantity",
  },
  {
    category: "Inventory",
    title: "Stock in",
    href: "#stock-in",
    description: "Receive physical stock and create an auditable inventory movement.",
    keywords: "stock in receive receiving increase inventory movement",
  },
  {
    category: "Inventory",
    title: "Stock reservation",
    href: "#reservation",
    description: "Hold available stock for checkout or a sale before final consumption.",
    keywords: "reserve reservation hold checkout available stock",
  },
  {
    category: "Inventory",
    title: "Stock out",
    href: "#stock-out",
    description: "Consume reserved or available quantity when a transaction completes.",
    keywords: "stock out sale out deduct consume movement",
  },
  {
    category: "Inventory",
    title: "Returns & stock restoration",
    href: "#stock-return",
    description: "Restore inventory through the supported return/refund workflow.",
    keywords: "return stock restore refund restock",
  },
  {
    category: "Inventory",
    title: "Concurrency protection",
    href: "#inventory-concurrency",
    description:
      "Row locking, serializable transactions, and version checks protect the last unit.",
    keywords: "concurrency race condition lock serializable version last item negative stock",
  },
  {
    category: "Commerce",
    title: "Admin sales",
    href: "#admin-sales",
    description:
      "Draft, reservation, completion, stock-out, return, and refund flow for dashboard sales.",
    keywords: "sale sales admin draft complete return refund",
  },
  {
    category: "Commerce",
    title: "Online orders",
    href: "#online-orders",
    description: "Checkout, order creation, payment, fulfilment, cancellation, and order events.",
    keywords:
      "online order checkout fulfillment fulfilment cancel paid processing shipped delivered",
  },
  {
    category: "Commerce",
    title: "Payments",
    href: "#payments",
    description: "Payment attempts, success/failure state, webhook callbacks, and idempotency.",
    keywords: "payment attempt webhook callback success failure idempotent duplicate",
  },
  {
    category: "Commerce",
    title: "Refunds",
    href: "#refunds",
    description: "Partial/full payment refunds and their relationship with returns and inventory.",
    keywords: "refund payment refund partial full return",
  },
  {
    category: "Commerce",
    title: "Pricing & totals",
    href: "#pricing",
    description:
      "SKU pricing, compare-at values, order totals, tax, discounts, and rounding responsibilities.",
    keywords: "price pricing total tax discount rounding compare at",
  },
  {
    category: "Customers",
    title: "Reviews",
    href: "#reviews",
    description: "Product ratings, images, moderation state, and publishing control.",
    keywords: "review rating approve reject moderation image",
  },
  {
    category: "Customers",
    title: "Enquiries",
    href: "#enquiries",
    description: "Customer questions, attachments, ownership, and status-event history.",
    keywords: "enquiry inquiry support question attachment event status",
  },
  {
    category: "Customers",
    title: "Wishlists",
    href: "#wishlists",
    description: "Customer product intent without inventory side effects.",
    keywords: "wishlist favorite saved product customer",
  },
  {
    category: "Customers",
    title: "Analytics",
    href: "#analytics",
    description: "Storefront analytics events and web-vital measurements used by reports.",
    keywords: "analytics event web vital storefront metrics",
  },
  {
    category: "Security",
    title: "Users",
    href: "#users",
    description:
      "Operational user records and their relationship to authentication accounts and sessions.",
    keywords: "user account session identity active deactivate",
  },
  {
    category: "Security",
    title: "Roles & permissions",
    href: "#rbac",
    description: "Role-based access control using user-role and role-permission assignments.",
    keywords: "role permission rbac access authorization admin",
  },
  {
    category: "Security",
    title: "Route authorization",
    href: "#route-security",
    description: "Fail-closed dashboard route policy and local server-side permission guards.",
    keywords: "route guard authorization permission fail closed policy",
  },
  {
    category: "Security",
    title: "Audit log",
    href: "#audit",
    description: "Trace security-sensitive and business-sensitive administrative actions.",
    keywords: "audit history log trace action admin security",
  },
  {
    category: "Operations",
    title: "Product imports",
    href: "#imports",
    description: "Bulk product import jobs, per-row validation, failure details, and retries.",
    keywords: "import csv bulk product row error retry",
  },
  {
    category: "Operations",
    title: "Business settings",
    href: "#business-settings",
    description: "Brand, region, contact, and storefront identity configuration.",
    keywords: "business settings brand region contact identity",
  },
  {
    category: "Operations",
    title: "Commerce settings",
    href: "#commerce-settings",
    description: "Checkout, payment, shipping, tax, and stock reservation configuration.",
    keywords: "commerce settings checkout payment shipping tax reservation",
  },
  {
    category: "Operations",
    title: "SEO & redirects",
    href: "#seo",
    description: "Site SEO defaults and redirect records for controlled URL changes.",
    keywords: "seo redirect search engine url metadata",
  },
  {
    category: "Reports",
    title: "Sales reports",
    href: "#sales-reports",
    description: "Revenue reporting derived from valid sales/orders and returns/refunds.",
    keywords: "sales report revenue refund net sales total",
  },
  {
    category: "Reports",
    title: "Inventory reports",
    href: "#inventory-reports",
    description: "Current balance, low-stock, movement, and inventory-aging reporting.",
    keywords: "inventory report aging low stock movement balance",
  },
  {
    category: "Reports",
    title: "Customer reports",
    href: "#engagement-reports",
    description: "Analytics, reviews, and wishlist aggregation without mutating source data.",
    keywords: "customer engagement analytics reviews wishlist report",
  },
  {
    category: "Admin UX",
    title: "Responsive admin forms",
    href: "#admin-form-ux",
    description:
      "Touch-friendly responsive controls, consistent validation messages, typography, spacing and accessibility standards for dashboard forms.",
    keywords: "admin form responsive mobile validation error typography spacing aria invalid touch",
  },
  {
    category: "Testing",
    title: "Business unit tests",
    href: "#unit-tests",
    description: "Rules, calculations, validation, state transitions, and policy tests.",
    keywords: "test unit business validation state transition",
  },
  {
    category: "Testing",
    title: "Database integration tests",
    href: "#integration-tests",
    description: "Real Prisma transactions, locks, uniqueness, stock, and payment persistence.",
    keywords: "integration prisma database transaction lock concurrency",
  },
  {
    category: "Testing",
    title: "Playwright workflows",
    href: "#e2e-tests",
    description: "End-to-end dashboard journeys through the browser.",
    keywords: "playwright e2e browser dashboard workflow",
  },
  {
    category: "Assurance",
    title: "Part 1 · Architecture & business logic discovery",
    href: "#assurance-part-01",
    description:
      "Map source-of-truth business rules, invariants, transactions, permissions, and risks.",
    keywords:
      "part 1 architecture discovery prisma relationships business logic register invariants",
  },
  {
    category: "Part 1 findings",
    title: "Part 1 · Actual architecture findings",
    href: "#part-1-findings",
    description:
      "The completed source analysis: model/module/API counts, architecture boundaries, risks, and assurance baseline.",
    keywords: "part 1 findings complete architecture 62 models 19 modules 59 admin 31 api",
  },
  {
    category: "Part 1 findings",
    title: "Inventory invariant",
    href: "#part-1-inventory-invariant",
    description:
      "Why on-hand, reserved, available, locking, movement ledger, versions, and audit are the central stock invariant.",
    keywords: "inventory invariant reserved on hand available serializable for update ledger audit",
  },
  {
    category: "Part 1 findings",
    title: "Commerce exact-once boundary",
    href: "#part-1-commerce-boundary",
    description: "How checkout/order/payment state crosses into committed Sale and stock effects.",
    keywords: "commerce payment exact once online order sale callback stock deduction",
  },
  {
    category: "Part 1 findings",
    title: "Authorization architecture",
    href: "#part-1-auth-boundary",
    description:
      "Canonical admin route policies and the current inline API authorization boundary.",
    keywords: "authorization api policy registry permissions inline drift",
  },
  {
    category: "Part 1 findings",
    title: "Part 1 risk baseline",
    href: "#part-1-risks",
    description: "Critical/high risks that Parts 2–12 must prove or close.",
    keywords: "risk critical high inventory payment refund authorization e2e",
  },
  {
    category: "Assurance Evidence",
    title: "Part 3 · Inventory implemented evidence",
    href: "#part3-inventory-evidence",
    description:
      "Ledger reconciliation, rollback, idempotency races, integer boundaries, concurrency and stress coverage for inventory.",
    keywords:
      "part 3 inventory evidence ledger reconciliation stock in stock out stress 10 25 50 idempotency rollback postgres integer retry",
  },
  {
    category: "Assurance",
    title: "Part 2 · Products, categories & catalogue",
    href: "#assurance-part-02",
    description:
      "Validate product, variant, category hierarchy, classification, uniqueness, and catalogue lifecycle.",
    keywords:
      "part 2 products variants categories catalogue sku barcode slug hierarchy master data",
  },
  {
    category: "Assurance",
    title: "Part 2 evidence · Catalogue database tests",
    href: "#part2-catalogue-evidence",
    description:
      "Implemented database tests for product/variant creation, identifiers, category hierarchy, taxonomy relations, stale versions, archive/restore, and races.",
    keywords:
      "part 2 evidence catalogue database product variant category taxonomy relation race uniqueness archive restore",
  },
  {
    category: "Assurance",
    title: "Part 3 · Inventory & stock ledger",
    href: "#assurance-part-03",
    description:
      "Prove stock-in/out, adjustments, ledger integrity, rollback, reservations, and versions.",
    keywords:
      "part 3 inventory stock in stock out ledger movement rollback on hand reserved available",
  },
  {
    category: "Assurance",
    title: "Part 4 · Sales & reservations",
    href: "#assurance-part-04",
    description:
      "Test sale lifecycle, stock reservations, exact-once completion, cancellation, and races.",
    keywords: "part 4 sales reservation reserve consume release complete cancel concurrency",
  },
  {
    category: "Evidence",
    title: "Part 4 evidence · Sales exact-once & reservation contention",
    href: "#part4-sales-evidence",
    description:
      "Implemented DB suites for multi-line sales, rollback, duplicate completion and concurrent reservations.",
    keywords:
      "part 4 evidence sales reservation exact once rollback concurrent 25 multi line sale out consume release",
  },
  {
    category: "Assurance",
    title: "Part 5 · Checkout & online orders",
    href: "#assurance-part-05",
    description:
      "Test checkout idempotency, order persistence, cancellation, expiry, and last-unit races.",
    keywords: "part 5 checkout online order idempotency cancellation expiry last item race",
  },
  {
    category: "Evidence",
    title: "Part 5 checkout implemented evidence",
    href: "#part5-checkout-evidence",
    description:
      "See the implemented demo-DB checkout, cancellation, idempotency, rollback and contention assurance.",
    keywords:
      "part 5 evidence checkout order reserve rollback 10 simultaneous oversell serializable retry",
  },
  {
    category: "Assurance",
    title: "Part 6 · Payments & webhooks",
    href: "#assurance-part-06",
    description:
      "Protect exact-once payment finalization, callbacks, amount validation, and late events.",
    keywords: "part 6 payment webhook callback duplicate amount currency late idempotency",
  },
  {
    category: "Assurance",
    title: "Part 7 · Returns, refunds & reconciliation",
    href: "#assurance-part-07",
    description:
      "Validate partial/full reversals, stock restoration, over-refund protection, and reconciliation.",
    keywords: "part 7 return refund reconciliation partial full restore inventory",
  },
  {
    category: "Assurance",
    title: "Part 7 · Implemented refund evidence",
    href: "#part7-evidence",
    description:
      "Manual returns, provider refund recovery, concurrency, exact-once stock restoration, and ledger reconciliation.",
    keywords:
      "part 7 evidence provider refund failed pending retry concurrent return damaged restock exact once",
  },
  {
    category: "Assurance",
    title: "Part 8 · Concurrency, stress & chaos",
    href: "#assurance-part-08",
    description:
      "Attack stock, sales, checkout, payment, return, and refund workflows simultaneously.",
    keywords: "part 8 concurrency stress chaos race deadlock 10 25 50 simultaneous",
  },
  {
    category: "Assurance",
    title: "Part 8 · Implemented concurrency evidence",
    href: "#part8-evidence",
    description:
      "Cross-domain races and 50-operation stress tests with persisted inventory/order/payment invariants.",
    keywords:
      "part 8 evidence sale checkout payment cancel expiry stock in 50 stress idempotency orphan",
  },
  {
    category: "Assurance evidence",
    title: "Part 9 · Implemented supporting-module evidence",
    href: "#part9-evidence",
    description:
      "Database-backed evidence for imports, engagement, settings/SEO, reports and analytics.",
    keywords:
      "part 9 evidence import review enquiry wishlist settings seo analytics reports stale version integer boundary",
  },
  {
    category: "Assurance",
    title: "Part 9 · Supporting business modules",
    href: "#assurance-part-09",
    description:
      "Cover imports, reviews, enquiries, wishlists, settings, SEO, reports, and analytics.",
    keywords: "part 9 imports reviews enquiries wishlist settings seo reports analytics",
  },
  {
    category: "Assurance evidence",
    title: "Part 10 · Implemented authorization evidence",
    href: "#part10-evidence",
    description:
      "Persisted user/role governance, session revocation, fail-closed routes, IDOR ownership checks and audit evidence.",
    keywords:
      "part 10 evidence users roles permissions authorization audit session revocation idor super admin",
  },
  {
    category: "Assurance",
    title: "Part 10 · Users, roles, authorization & audit",
    href: "#assurance-part-10",
    description:
      "Prove server-side permissions, resource authorization, IDOR resistance, and auditability.",
    keywords: "part 10 users roles permissions authorization audit idor security",
  },
  {
    category: "Assurance",
    title: "Part 11 evidence · Browser + database proof",
    href: "#part11-e2e-evidence",
    description:
      "Five real Playwright journeys prove stock, sale, checkout, payment, cancellation, return and access effects against persisted data.",
    keywords:
      "part 11 evidence playwright e2e stock sale checkout payment cancel return database browser",
  },
  {
    category: "Assurance",
    title: "Part 11 · Playwright full-system E2E",
    href: "#assurance-part-11",
    description:
      "Exercise complete real-browser product, stock, sale, checkout, payment, return, and access journeys.",
    keywords: "part 11 playwright e2e browser workflow product stock sale checkout payment",
  },
  {
    category: "Assurance",
    title: "Part 12 · Final regression & certification",
    href: "#assurance-part-12",
    description:
      "Run the release gate, database integrity audit, coverage matrix, and defect gate.",
    keywords: "part 12 final regression certification coverage defect risk integrity complete",
  },
  {
    category: "Assurance evidence",
    title: "Part 12 · Final certification evidence",
    href: "#part12-certification-evidence",
    description:
      "Five-gate fail-fast certification plus 12 database-wide integrity assertions and exact completion criteria.",
    keywords:
      "part 12 evidence certification final integrity audit exact once stale reservation coverage defect pass fail",
  },
  {
    category: "Assurance",
    title: "Mandatory assurance gate",
    href: "#assurance-gate",
    description: "The ten checks required after every assurance part before recording PASS.",
    keywords: "gate pass fail rerun regression database inspect defect coverage",
  },
  {
    category: "Help",
    title: "Common workflows",
    href: "#common-workflows",
    description: "Quick operational paths for common day-to-day dashboard tasks.",
    keywords: "how to workflow create product stock sale order return",
  },
  {
    category: "Help",
    title: "Troubleshooting",
    href: "#troubleshooting",
    description:
      "What to check when stock, payments, access, imports, or reports do not look correct.",
    keywords: "help troubleshooting issue stock payment permission import report",
  },
] as const;

const categories = [
  "All",
  ...Array.from(new Set(DOCUMENTATION_INDEX.map((item) => item.category))),
] as const;

function normalize(value: string) {
  return value.trim().toLowerCase();
}

export function DocumentationSearch() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const results = useMemo(() => {
    const needle = normalize(query);
    return DOCUMENTATION_INDEX.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (!needle) return true;
      const haystack = normalize(
        `${item.title} ${item.description} ${item.category} ${item.keywords}`,
      );
      return needle.split(/\s+/).every((term) => haystack.includes(term));
    });
  }, [category, query]);

  return (
    <section
      className="rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
      aria-labelledby="documentation-search-title"
    >
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
          Search the handbook
        </p>
        <h2 id="documentation-search-title" className="mt-2 font-display text-2xl font-semibold">
          Find an answer quickly
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Search by task, business term, model, or problem. Try “stock in”, “last item”, “refund”,
          “category”, “permissions”, “CSV import”, or “sales report”.
        </p>
      </div>

      <div className="mt-5">
        <label htmlFor="documentation-search" className="sr-only">
          Search documentation
        </label>
        <input
          id="documentation-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search documentation…"
          autoComplete="off"
          className="h-12 w-full rounded-2xl border bg-background px-4 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Documentation categories">
        {categories.map((item) => {
          const active = category === item;
          return (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={active}
              className={`min-w-max rounded-xl border px-3 py-2 text-xs font-bold transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {results.length} {results.length === 1 ? "topic" : "topics"} found
        </p>
        {(query || category !== "All") && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("All");
            }}
            className="text-xs font-bold text-primary hover:underline"
          >
            Clear search
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {results.slice(0, 18).map((item) => (
            <a
              key={`${item.category}-${item.title}`}
              href={item.href}
              className="group rounded-2xl border bg-background p-4 transition hover:border-primary/50 hover:shadow-card"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                {item.category}
              </p>
              <h3 className="mt-1 font-display text-base font-semibold group-hover:text-primary">
                {item.title}
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.description}</p>
            </a>
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed bg-background p-6 text-center">
          <p className="font-bold">No documentation topic matched “{query}”.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a broader term such as product, inventory, order, payment, permission, report, or
            settings.
          </p>
        </div>
      )}

      {results.length > 18 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Showing the first 18 matching topics. Narrow your search to find a specific task.
        </p>
      )}
    </section>
  );
}
