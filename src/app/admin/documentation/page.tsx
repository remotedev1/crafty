import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

import { DocumentationSearch } from "./documentation-search";

const sections = [
  ["System map", "#system-map"],
  ["Catalogue", "#catalogue"],
  ["Inventory", "#inventory"],
  ["Orders & sales", "#commerce"],
  ["Customers", "#customers"],
  ["Access control", "#security"],
  ["Reports", "#reports"],
  ["Settings", "#settings"],
  ["Admin forms", "#admin-form-ux"],
  ["Testing", "#testing"],
  ["12-part assurance", "#assurance-program"],
  ["Part 1 findings", "#part-1-findings"],
  ["Workflows", "#common-workflows"],
  ["Troubleshooting", "#troubleshooting"],
] as const;

const catalogueEntities = [
  "Category",
  "Collection",
  "Material",
  "Color",
  "Tag",
  "ProductLabel",
] as const;

const relationshipGroups = [
  {
    title: "Catalogue",
    accent: "Product is the catalogue root",
    entities: ["Product", "ProductVariant", "ProductMedia", "ProductVariantMedia"],
    detail: "Reusable category and master-data records are assigned through explicit join models.",
  },
  {
    title: "Inventory",
    accent: "Variant owns stock identity",
    entities: ["InventoryItem", "InventoryMovement", "InventoryReservationMovement"],
    detail: "On-hand and reserved quantities are changed through an auditable movement ledger.",
  },
  {
    title: "Commerce",
    accent: "Sales and online orders converge on inventory",
    entities: [
      "Sale",
      "SaleItem",
      "OnlineOrder",
      "OnlineOrderItem",
      "PaymentAttempt",
      "PaymentRefund",
    ],
    detail:
      "Payments and fulfilment drive reservation consumption, release, stock-out, returns, and refunds.",
  },
  {
    title: "Customer",
    accent: "Engagement remains linked to catalogue data",
    entities: ["ProductReview", "Wishlist", "Enquiry", "AnalyticsEvent"],
    detail:
      "Reviews, wishlists, enquiries, and analytics provide the customer-facing feedback loop.",
  },
] as const;

const assuranceParts = [
  {
    number: "01",
    title: "Architecture & business logic discovery",
    purpose: "Build the source-of-truth map before judging correctness.",
    areas: [
      "Prisma schema & relationships",
      "Services/repositories/actions",
      "State machines & invariants",
      "Permissions & transaction boundaries",
    ],
    proves:
      "We know where every important business rule lives, what it changes, and which tests are required before calling an area safe.",
  },
  {
    number: "02",
    title: "Products, categories & catalogue",
    purpose: "Protect the complete catalogue lifecycle and its relationships.",
    areas: [
      "Products & variants",
      "SKU/barcode/slug uniqueness",
      "Category hierarchy",
      "Collections, materials, colors, tags & labels",
    ],
    proves:
      "Catalogue records remain valid through create/update/archive/publish operations, hierarchy changes, stale writes, and conflicting edits.",
  },
  {
    number: "03",
    title: "Inventory & stock ledger",
    purpose: "Prove that physical stock and its movement history never drift apart.",
    areas: [
      "Stock in/out",
      "Adjustments",
      "On-hand/reserved/available",
      "Ledger, audit, rollback & versioning",
    ],
    proves:
      "Every committed stock mutation has a matching persisted explanation and failed transactions leave no partial quantity changes.",
  },
  {
    number: "04",
    title: "Sales & reservations",
    purpose: "Verify that sales reserve, consume, release, and deduct stock exactly once.",
    areas: [
      "Draft/reserved/completed/cancelled",
      "Reservation consume/release",
      "Duplicate completion",
      "Sale vs stock concurrency",
    ],
    proves:
      "Repeated or competing sale operations cannot double-deduct inventory or leave stale reservations.",
  },
  {
    number: "05",
    title: "Checkout & online orders",
    purpose:
      "Validate the customer order lifecycle from checkout through reservation and cancellation.",
    areas: [
      "Multi-line checkout",
      "Checkout idempotency",
      "Order/payment-attempt persistence",
      "Cancellation, expiry & last-unit races",
    ],
    proves:
      "An online checkout either commits as one consistent order or rolls back completely, and scarce stock cannot be promised twice.",
  },
  {
    number: "06",
    title: "Payments & webhooks",
    purpose: "Protect the exact-once boundary between money, order state, sales, and inventory.",
    areas: [
      "Success/failure/pending",
      "Duplicate & concurrent callbacks",
      "Amount/currency validation",
      "Late callbacks & webhook diagnostics",
    ],
    proves:
      "One successful payment causes one logical completion and retries or late provider events cannot duplicate stock or financial effects.",
  },
  {
    number: "07",
    title: "Returns, refunds & reconciliation",
    purpose: "Make reverse transactions as reliable and auditable as the original sale.",
    areas: [
      "Partial/full returns",
      "Partial/full refunds",
      "Over-return/over-refund protection",
      "Stock restoration & reconciliation",
    ],
    proves:
      "Only eligible quantities and amounts are reversed, with payment, sale, order, inventory, and ledger records remaining consistent.",
  },
  {
    number: "08",
    title: "Concurrency, stress & chaos",
    purpose: "Attack the application under simultaneous and failure-heavy conditions.",
    areas: [
      "Sale/stock/checkout/payment races",
      "10/25/50-operation stress rounds",
      "Deadlock/rollback behaviour",
      "Stale versions & injected failures",
    ],
    proves:
      "Correctness does not depend on request ordering and intermittent races cannot silently corrupt persisted business state.",
  },
  {
    number: "09",
    title: "Supporting business modules",
    purpose: "Cover the dashboard areas that support commerce but are easy to overlook.",
    areas: [
      "Imports",
      "Reviews/enquiries/wishlist",
      "Business/commerce/SEO settings",
      "Reports & analytics",
    ],
    proves:
      "Bulk operations, customer workflows, configuration, and reporting obey validation and derive trustworthy results from source records.",
  },
  {
    number: "10",
    title: "Users, roles, authorization & audit",
    purpose: "Prove that every sensitive operation is enforced server-side and traceable.",
    areas: [
      "Users & role assignment",
      "Route/API/server-action authorization",
      "Resource-level access & IDOR",
      "Audit history",
    ],
    proves:
      "UI visibility is never treated as the security boundary and unauthorized actors cannot mutate protected resources directly.",
  },
  {
    number: "11",
    title: "Playwright full-system E2E",
    purpose:
      "Exercise the same workflows a real administrator and customer use through the browser.",
    areas: [
      "Product → stock → sale",
      "Product → checkout → payment",
      "Cancellation → release",
      "Return/refund & permission journeys",
    ],
    proves:
      "The UI, server logic, database, permissions, and side effects work together as one usable system rather than only in isolated tests.",
  },
  {
    number: "12",
    title: "Final regression & certification",
    purpose: "Run one evidence-based release gate across the complete business system.",
    areas: [
      "All test layers",
      "Database integrity audit",
      "Coverage/defect/risk registers",
      "Zero unresolved critical/high defects",
    ],
    proves:
      "Business Logic Testing is marked complete only when the coverage matrix and executed evidence support that conclusion.",
  },
] as const;

function EntityPill({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <span className="inline-flex min-h-9 items-center rounded-xl border bg-background px-3 text-xs font-bold shadow-sm">
      {children}
    </span>
  );
}

function FlowArrow() {
  return (
    <span className="text-lg font-black text-primary" aria-hidden="true">
      →
    </span>
  );
}

function DocSection({
  id,
  eyebrow,
  title,
  description,
  children,
}: Readonly<{
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}>) {
  return (
    <section id={id} className="scroll-mt-28 space-y-5 border-t pt-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
        <h2 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{title}</h2>
        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">{description}</p>
      </div>
      {children}
    </section>
  );
}

function InfoCard({
  id,
  title,
  children,
}: Readonly<{ id?: string; title: string; children: React.ReactNode }>) {
  return (
    <article id={id} className="scroll-mt-28 rounded-2xl border bg-surface p-5 shadow-card">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      <div className="mt-3 text-sm leading-6 text-muted-foreground">{children}</div>
    </article>
  );
}

const dashboardLinks = {
  products: "/admin/products",
  categories: "/admin/categories",
  inventory: "/admin/inventory",
  orders: "/admin/orders",
  sales: "/admin/sales",
  enquiries: "/admin/enquiries",
  reviews: "/admin/reviews",
  imports: "/admin/imports",
  users: "/admin/users",
  roles: "/admin/roles",
  reports: "/admin/reports",
  testing: "/admin/testing",
  seo: "/admin/seo",
  settings: "/admin/settings",
} as const;

function DashboardLink({ href, children }: Readonly<{ href: string; children: React.ReactNode }>) {
  return (
    <Link href={href} className="font-bold text-primary underline-offset-4 hover:underline">
      {children} →
    </Link>
  );
}

export default async function DocumentationPage() {
  await requirePermission(PERMISSIONS.adminAccess, "/admin/documentation");

  return (
    <div className="space-y-9 pb-16">
      <PageHeader
        eyebrow="System handbook"
        title="Documentation"
        description="A practical map of Crafty’s architecture, data relationships, business rules, and operating workflows. Use this page to understand how dashboard actions affect catalogue, inventory, orders, payments, customers, and security."
      />

      <DocumentationSearch />

      <nav
        className="sticky top-3 z-20 overflow-x-auto rounded-2xl border bg-background/95 p-2 shadow-card backdrop-blur"
        aria-label="Documentation sections"
      >
        <div className="flex min-w-max gap-1">
          {sections.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="rounded-xl px-3 py-2 text-sm font-bold text-muted-foreground transition hover:bg-surface-muted hover:text-foreground"
            >
              {label}
            </a>
          ))}
        </div>
      </nav>

      <section
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Architecture summary"
      >
        {relationshipGroups.map((group) => (
          <article key={group.title} className="rounded-3xl border bg-surface p-5 shadow-card">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              {group.title}
            </p>
            <h2 className="mt-2 font-display text-xl font-semibold">{group.accent}</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{group.detail}</p>
          </article>
        ))}
      </section>

      <DocSection
        id="system-map"
        eyebrow="Architecture"
        title="Core data relationship map"
        description="The system starts with catalogue master data and sellable variants. Inventory attaches to the variant, then sales and online orders create the stock and payment lifecycle around it."
      >
        <div className="overflow-hidden rounded-3xl border bg-surface p-5 shadow-card sm:p-7">
          <div className="flex flex-wrap items-center justify-center gap-2 text-center">
            <EntityPill>Category & master data</EntityPill>
            <FlowArrow />
            <EntityPill>Product</EntityPill>
            <FlowArrow />
            <EntityPill>ProductVariant</EntityPill>
            <FlowArrow />
            <EntityPill>InventoryItem</EntityPill>
            <FlowArrow />
            <EntityPill>Sale / OnlineOrder</EntityPill>
            <FlowArrow />
            <EntityPill>Payment</EntityPill>
            <FlowArrow />
            <EntityPill>Movement / Return / Refund</EntityPill>
          </div>

          <div className="mt-7 grid gap-4 lg:grid-cols-2">
            {relationshipGroups.map((group) => (
              <article key={group.title} className="rounded-2xl border bg-background p-4">
                <h3 className="font-display text-lg font-semibold">{group.title}</h3>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-primary">
                  {group.accent}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {group.entities.map((entity) => (
                    <EntityPill key={entity}>{entity}</EntityPill>
                  ))}
                </div>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">{group.detail}</p>
              </article>
            ))}
          </div>
        </div>
      </DocSection>

      <DocSection
        id="catalogue"
        eyebrow="Catalogue domain"
        title="Products, variants, categories, and reusable classifications"
        description="Products describe the customer-facing item. Product variants represent the actual sellable SKU and are the bridge between catalogue data and inventory."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <InfoCard id="products" title="Product lifecycle">
            <p>
              Create or edit descriptive product data, publishing state, SEO fields, media, and
              reusable classifications. Products can be archived rather than silently disappearing
              from operational history.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.products}>Open products</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="variants" title="Variants">
            <p>
              Each variant owns its SKU, sellable pricing details, and variant-specific media.
              Inventory references the variant, not the parent product, so every stock movement
              resolves to the exact sellable unit.
            </p>
          </InfoCard>
          <InfoCard id="categories" title="Category hierarchy">
            <p>
              Categories form a nested tree. Parent/child changes must preserve a valid hierarchy
              and must not introduce circular ancestry.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.categories}>Open categories</DashboardLink>
            </p>
          </InfoCard>
        </div>
        <div id="classifications" className="scroll-mt-28 rounded-2xl border bg-surface p-5">
          <p className="text-sm font-bold">Reusable product classification</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {catalogueEntities.map((entity) => (
              <EntityPill key={entity}>{entity}</EntityPill>
            ))}
          </div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Products connect to these records through explicit assignment models such as
            ProductCategory, ProductCollection, ProductMaterial, ProductColor, ProductTag, and
            ProductLabelAssignment.
          </p>
        </div>
      </DocSection>

      <DocSection
        id="inventory"
        eyebrow="Inventory domain"
        title="Stock is ledger-driven and reservation-aware"
        description="InventoryItem stores the current balance for a variant. InventoryMovement records the auditable history, while InventoryReservationMovement records stock held for transactions before final consumption."
      >
        <div
          id="inventory-balance"
          className="scroll-mt-28 rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground"
        >
          <strong className="text-foreground">Balance rule:</strong> on-hand stock represents
          physical quantity. Reserved stock represents quantity temporarily committed to an
          unfinished transaction. Available stock is the quantity that can still be promised to
          another sale or checkout.
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <InfoCard id="stock-in" title="Stock in">
            <p>
              Adds physical quantity and creates a movement record. Stock should never be changed by
              an unrelated direct database update.
            </p>
          </InfoCard>
          <InfoCard id="reservation" title="Reservation">
            <p>
              Checkout or a reserved sale can hold available stock without treating it as physically
              sold. Available quantity is effectively on-hand minus reserved.
            </p>
          </InfoCard>
          <InfoCard id="stock-out" title="Stock out">
            <p>
              Completing the business transaction consumes the reservation or deducts stock and
              records the matching movement.
            </p>
          </InfoCard>
          <InfoCard id="stock-return" title="Return">
            <p>
              A valid return/refund path restores inventory when appropriate and preserves the
              original sale/order history.
            </p>
          </InfoCard>
        </div>
        <div
          id="inventory-concurrency"
          className="scroll-mt-28 rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground"
        >
          <strong className="text-foreground">Concurrency rule:</strong> stock-sensitive operations
          use transactional safeguards, row locking, and version checks so two simultaneous
          checkouts cannot both successfully consume the same final unit.
          <p className="mt-3">
            <DashboardLink href={dashboardLinks.inventory}>Open inventory</DashboardLink>
          </p>
        </div>
      </DocSection>

      <DocSection
        id="commerce"
        eyebrow="Commerce domain"
        title="Sales, checkout, orders, payments, returns, and refunds"
        description="Crafty supports operational sales and online commerce as related but distinct workflows. Both ultimately reference product variants and must reconcile their inventory effects."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <InfoCard id="admin-sales" title="Admin sales workflow">
            <p>
              <strong className="text-foreground">Draft</strong> → reserve stock when required →
              complete transaction → record stock-out → optionally process partial/full returns.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.sales}>Open sales</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="online-orders" title="Online order workflow">
            <p>
              Checkout creates the order context and stock reservation. Payment attempts and webhook
              events move the order through payment/fulfilment states. Duplicate or late callbacks
              must remain idempotent.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.orders}>Open online orders</DashboardLink>
            </p>
          </InfoCard>
        </div>
        <div
          id="payments"
          className="scroll-mt-28 flex flex-wrap items-center gap-2 rounded-2xl border bg-surface p-5 text-sm"
        >
          <EntityPill>Cart / checkout</EntityPill>
          <FlowArrow />
          <EntityPill>Order</EntityPill>
          <FlowArrow />
          <EntityPill>Reservation</EntityPill>
          <FlowArrow />
          <EntityPill>PaymentAttempt</EntityPill>
          <FlowArrow />
          <EntityPill>Paid / failed</EntityPill>
          <FlowArrow />
          <EntityPill>Stock effect</EntityPill>
          <FlowArrow />
          <EntityPill>Return / refund</EntityPill>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <InfoCard id="refunds" title="Returns and refunds">
            <p>
              A return describes what came back from the customer; a refund describes the money
              returned. They are related but not identical. Partial returns and partial refunds must
              preserve the original transaction and only reverse the affected quantities or amounts.
            </p>
          </InfoCard>
          <InfoCard id="pricing" title="Pricing and totals">
            <p>
              Product variants provide the sellable price identity. Order and sale totals should be
              calculated on the server from validated line items, discounts, tax, shipping, and
              refund state. Historical transactions must retain their original commercial values
              even if the catalogue price changes later.
            </p>
          </InfoCard>
        </div>
      </DocSection>

      <DocSection
        id="customers"
        eyebrow="Customer operations"
        title="Reviews, enquiries, wishlists, and storefront signals"
        description="Customer engagement is modelled separately from transactional order data so moderation, support, and behavioural analytics can evolve without changing the core sales ledger."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <InfoCard id="reviews" title="Reviews">
            <p>
              Ratings and feedback can include images and moderation events. Approval state controls
              what becomes public.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.reviews}>Open reviews</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="enquiries" title="Enquiries">
            <p>
              Customer product questions and custom requests keep attachments and an event history
              for status changes.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.enquiries}>Open enquiries</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="wishlists" title="Wishlists">
            <p>
              Wishlist and WishlistItem link customer intent back to products without altering
              inventory.
            </p>
          </InfoCard>
          <InfoCard id="analytics" title="Analytics">
            <p>
              AnalyticsEvent and WebVitalMetric capture storefront behaviour and quality signals
              used by reporting.
            </p>
          </InfoCard>
        </div>
      </DocSection>

      <DocSection
        id="security"
        eyebrow="Security domain"
        title="Users, roles, permissions, and auditability"
        description="Dashboard access is fail-closed. Physical admin pages declare a local permission guard and the same route is registered in the canonical authorization policy registry."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <InfoCard id="users" title="Identity">
            <p>
              User connects to authentication Session and Account records. Operational user
              management remains separate from the underlying authentication records.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.users}>Open users</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="rbac" title="RBAC">
            <p>
              UserRole assigns roles to users. RolePermission assigns explicit permission keys to
              roles. Super-admin handling is governed centrally.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.roles}>Open roles & permissions</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="audit" title="Audit">
            <p>
              Security and business-sensitive actions write audit history so administrative changes
              can be traced after the fact.
            </p>
          </InfoCard>
        </div>
        <div
          id="route-security"
          className="scroll-mt-28 rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground"
        >
          <strong className="text-foreground">Route authorization:</strong> every protected
          dashboard route is expected to have a server-side permission guard and a matching
          policy-registry entry. Navigation visibility is convenience only; it is not the security
          boundary.
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-surface p-5 text-sm">
          <EntityPill>User</EntityPill>
          <FlowArrow />
          <EntityPill>UserRole</EntityPill>
          <FlowArrow />
          <EntityPill>Role</EntityPill>
          <FlowArrow />
          <EntityPill>RolePermission</EntityPill>
          <FlowArrow />
          <EntityPill>Permission</EntityPill>
        </div>
      </DocSection>

      <DocSection
        id="reports"
        eyebrow="Reporting domain"
        title="Operational reporting derives from source-of-truth records"
        description="Reports should calculate from sales, returns/refunds, inventory movements, reviews, wishlists, and analytics rather than maintaining independent editable totals."
      >
        <div className="grid gap-4 md:grid-cols-3">
          <InfoCard id="sales-reports" title="Sales">
            <p>
              Revenue reporting must account for transaction state and subtract recorded
              returns/refunds where applicable.
            </p>
          </InfoCard>
          <InfoCard id="inventory-reports" title="Inventory">
            <p>
              Inventory reporting derives from current balances and movement history, including
              aging and low-stock views.
            </p>
          </InfoCard>
          <InfoCard id="engagement-reports" title="Engagement">
            <p>
              Analytics, reviews, and wishlist reports summarize customer behaviour without mutating
              business state.
            </p>
          </InfoCard>
        </div>
        <p className="text-sm">
          <DashboardLink href={dashboardLinks.reports}>Open reports</DashboardLink>
        </p>
      </DocSection>

      <DocSection
        id="settings"
        eyebrow="Platform configuration"
        title="Settings, SEO, imports, and operational controls"
        description="Platform-level records configure how the public storefront and business workflows behave without hard-coding deployment-specific values into application logic."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <InfoCard id="business-settings" title="Business settings">
            <p>Brand, regional defaults, contact information, and storefront identity.</p>
          </InfoCard>
          <InfoCard id="commerce-settings" title="Commerce settings">
            <p>Checkout, payment provider, shipping, tax, and stock-reservation configuration.</p>
          </InfoCard>
          <InfoCard id="seo" title="SEO">
            <p>
              Site-level SEO settings and redirect records support controlled search visibility and
              URL changes.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.seo}>Open SEO</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="imports" title="Imports">
            <p>
              ProductImportJob and ProductImportRow make bulk catalogue ingestion observable,
              validate rows, and preserve failure information.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.imports}>Open imports</DashboardLink>
            </p>
          </InfoCard>
        </div>
        <p className="text-sm">
          <DashboardLink href={dashboardLinks.settings}>Open settings</DashboardLink>
        </p>
      </DocSection>

      <DocSection
        id="admin-form-ux"
        eyebrow="Admin UI/UX"
        title="Responsive form and validation standards"
        description="All dashboard forms share one responsive interaction standard so Products, Categories, Inventory, Sales, Settings, Security and supporting modules behave consistently from phone to desktop."
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <InfoCard title="Mobile ergonomics">
            48 px text controls, 16 px mobile input typography, full-width mobile submit actions,
            and single-column fallback for complex form grids.
          </InfoCard>
          <InfoCard title="Validation">
            Server field errors are live alerts. Their owning control is automatically marked
            aria-invalid and linked to the message with aria-describedby.
          </InfoCard>
          <InfoCard title="Typography & spacing">
            Labels, help text, section headings, card padding, placeholders and focus states now
            follow a consistent dashboard hierarchy while preserving the existing theme.
          </InfoCard>
          <InfoCard title="Regression protection">
            The admin-form Playwright smoke suite checks representative form routes at 390 px for
            horizontal overflow, control height and mobile input font size.
          </InfoCard>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          Run{" "}
          <code className="rounded bg-surface-muted px-1.5 py-0.5 text-foreground">
            npm run test:e2e:admin-forms
          </code>{" "}
          after form or layout changes. Business actions and server validation rules are unchanged;
          this layer standardizes presentation, accessibility and responsive behavior.
        </div>
      </DocSection>

      <DocSection
        id="testing"
        eyebrow="Quality controls"
        title="Business logic test strategy"
        description="The project now separates rule-level tests from the deeper database and browser flows required for complete operational confidence."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <InfoCard id="unit-tests" title="1 · Unit business tests">
            <p>
              Validate calculations, state transitions, catalogue rules, permissions, input
              validation, and deterministic policy functions.
            </p>
          </InfoCard>
          <InfoCard id="integration-tests" title="2 · Prisma integration tests">
            <p>
              Validate real transaction rollback, row locks, concurrency, database uniqueness, stock
              reservations, payment idempotency, and persisted side effects.
            </p>
            <p className="mt-3">
              <DashboardLink href={dashboardLinks.testing}>Open live test console</DashboardLink>
            </p>
          </InfoCard>
          <InfoCard id="e2e-tests" title="3 · Playwright workflows">
            <p>
              Validate that administrators can complete the real dashboard journeys from product
              creation through stock, sale/order, payment, return, and reporting.
            </p>
          </InfoCard>
        </div>
        <div className="rounded-2xl border bg-surface p-5">
          <p className="text-sm font-bold">Focused test commands</p>
          <pre className="mt-3 overflow-x-auto rounded-xl bg-foreground p-4 text-xs text-background">
            <code>{`npm run test:business\nnpm run test:dashboard-business\nnpm run test:coverage\nnpm run typecheck\nnpm run test:e2e`}</code>
          </pre>
        </div>
      </DocSection>

      <DocSection
        id="assurance-program"
        eyebrow="Engineering assurance program"
        title="The 12-part business logic analysis and test program"
        description="This is the structured engineering plan used to analyse Crafty. Each part has a specific business question to answer, a database or application boundary to challenge, and evidence that must exist before the part can be considered complete."
      >
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Completion rule:</strong> writing a test is not
          enough. A part is complete only after the relevant tests execute successfully against the
          demo/test environment, persisted side effects are inspected, legitimate defects are fixed,
          regressions are rerun, and the coverage/defect registers are updated.
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          {assuranceParts.map((part) => (
            <article
              key={part.number}
              id={`assurance-part-${part.number}`}
              className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
            >
              <div className="flex items-start gap-4">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-sm font-black text-primary-foreground">
                  {part.number}
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
                    Assurance part {part.number}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-semibold">{part.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{part.purpose}</p>
                </div>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border bg-background p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                    What is analysed
                  </p>
                  <ul className="mt-3 space-y-2 text-sm leading-5 text-muted-foreground">
                    {part.areas.map((area) => (
                      <li key={area}>• {area}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border bg-background p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                    What this part must prove
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">{part.proves}</p>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div
          id="part7-evidence"
          className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Part 7 implemented evidence
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold">
            Returns, refunds & reconciliation
          </h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The implemented Part 7 suite exercises manual sale returns and online payment refunds
            against persisted data. It verifies partial and full returns, restock versus damaged
            quantities, over-return/over-refund rejection, concurrent duplicate returns, online
            refund exact-once behaviour, provider failure and pending reconciliation, and agreement
            across order, payment refund, sale, sale return, inventory movement, and order-event
            records.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <strong className="text-foreground">Hardening:</strong> online refund initiation and
            finalization now use the same bounded SERIALIZABLE retry wrapper used by
            checkout/payment finalization. The development-only dummy provider supports controlled
            refund outcomes so FAILED and PENDING provider states can be reproduced without an
            external gateway.
          </p>
          <p className="mt-3 text-sm">
            <DashboardLink href={dashboardLinks.testing}>
              Run Part 7 in the live test console
            </DashboardLink>
          </p>
        </div>

        <div
          id="part8-evidence"
          className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Part 8 implemented evidence
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold">Concurrency, stress & chaos</h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Part 8 deliberately combines operations that previously had isolated test coverage. The
            new suites race admin sales against online checkout, payment against cancellation,
            payment against reservation expiry, and stock receipt against checkout on the same
            variant. Assertions are winner-independent: either legal transaction order is accepted,
            but contradictory persisted state is not.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Stress scenarios include 50 retries of one checkout key converging to one logical order,
            50 one-unit checkouts competing for 25 units with exactly 25 successful reservations, 25
            stock receipts mixed with 25 independent checkouts, and an oversubscribed burst that
            must leave no orphan order item or payment attempt for rejected checkouts.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <strong className="text-foreground">Protected invariants:</strong> onHand ≥ reserved ≥
            0, available = onHand − reserved, one logical mutation per idempotency key, no duplicate
            SALE_OUT/CONSUME/RELEASE side effects, and no partially persisted order/payment records
            after rejected transactions.
          </p>
          <p className="mt-3 text-sm">
            <DashboardLink href={dashboardLinks.testing}>
              Run Part 8 in the live test console
            </DashboardLink>
          </p>
        </div>

        <div
          id="part9-evidence"
          className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Part 9 implemented evidence
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold">Supporting business modules</h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Part 9 adds database-backed assurance for imports, reviews, enquiries, wishlist,
            settings, SEO, reports and analytics. The import tests cover validated previews,
            checksum deduplication, atomic commit into product/variant/inventory, and invalid-import
            rejection. Engagement tests cover review moderation history, enquiry optimistic locking
            and event history, wishlist idempotency and public sharing.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Settings and SEO tests prove stale-write protection and redirect hit persistence.
            Analytics tests protect idempotent event/Web Vital ingestion, storefront-only path
            filtering, report-range boundaries, and report math helpers.
          </p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <strong className="text-foreground">Hardening:</strong> import integer fields now reject
            values above PostgreSQL/Prisma Int maximum (2,147,483,647) during CSV validation instead
            of failing later at persistence.
          </p>
          <p className="mt-3 text-sm">
            <DashboardLink href={dashboardLinks.testing}>
              Run Part 9 in the live test console
            </DashboardLink>
          </p>
        </div>

        <div
          id="assurance-gate"
          className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
        >
          <h3 className="font-display text-xl font-semibold">Mandatory gate after every part</h3>
          <ol className="mt-4 grid gap-2 text-sm leading-6 text-muted-foreground sm:grid-cols-2">
            <li>1. Run the new tests.</li>
            <li>2. Run relevant previous regression tests.</li>
            <li>3. Inspect persisted database state.</li>
            <li>4. Record defects with severity and invariant.</li>
            <li>5. Fix legitimate defects without weakening tests.</li>
            <li>6. Rerun until deterministic.</li>
            <li>7. Confirm rollback/idempotency/concurrency where relevant.</li>
            <li>8. Update the coverage matrix and defect register.</li>
            <li>9. Update this handbook when behavior changes.</li>
            <li>10. Record a clear PASS / FAIL result.</li>
          </ol>
        </div>

        <div
          id="assurance-evidence"
          className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
        >
          <h3 className="font-display text-xl font-semibold">Evidence expected at the end</h3>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The final evidence set includes the business-logic register, relationship map, coverage
            matrix, risk and defect registers, unit and database integration suites,
            concurrency/stress tests, authorization tests, Playwright workflows, live test output,
            execution report, remaining-risk report, and production-hardening recommendations.
          </p>
          <p className="mt-3 text-sm">
            <DashboardLink href={dashboardLinks.testing}>Open live test console</DashboardLink>
          </p>
        </div>
      </DocSection>

      <DocSection
        id="part-1-findings"
        eyebrow="Part 1 · Completed discovery"
        title="What the architecture analysis actually found"
        description="Part 1 has now been performed against the current source tree. These findings are the source-of-truth baseline used by Parts 2–12."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            [
              "62",
              "Prisma models",
              "Persisted identity, catalogue, commerce, operations, and telemetry data.",
            ],
            [
              "19",
              "Business modules",
              "Domain code under src/modules, including products, inventory, sales, commerce, auth, and settings.",
            ],
            [
              "59",
              "Admin pages",
              "Dashboard routes spanning catalogue, operations, reporting, administration, documentation, and testing.",
            ],
            [
              "31",
              "API routes",
              "Admin, checkout, payments, analytics, wishlist, media, reviews, enquiries, health, and operational endpoints.",
            ],
          ].map(([value, label, detail]) => (
            <article key={label} className="rounded-3xl border bg-surface p-5 shadow-card">
              <p className="font-display text-3xl font-black text-primary">{value}</p>
              <h3 className="mt-1 font-display text-lg font-semibold">{label}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
            </article>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <article
            id="part-1-core-architecture"
            className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Core architecture
            </p>
            <h3 className="mt-2 font-display text-xl font-semibold">
              Variant → inventory → transaction
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              ProductVariant is the sellable SKU-level entity. Each variant can own one
              InventoryItem. SaleItem and OnlineOrderItem both point back to the variant, so variant
              inventory is the shared consistency boundary for admin sales and customer checkout.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <EntityPill>Product</EntityPill>
              <FlowArrow />
              <EntityPill>ProductVariant</EntityPill>
              <FlowArrow />
              <EntityPill>InventoryItem</EntityPill>
              <FlowArrow />
              <EntityPill>Sale / OnlineOrder</EntityPill>
            </div>
          </article>

          <article
            id="part-1-inventory-invariant"
            className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Critical invariant
            </p>
            <h3 className="mt-2 font-display text-xl font-semibold">
              Inventory is ledger-driven and reservation-aware
            </h3>
            <div className="mt-4 rounded-2xl border bg-background p-4 font-mono text-sm">
              0 ≤ reserved ≤ onHand
              <br />
              available = onHand − reserved
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Manual inventory mutations currently use SERIALIZABLE transactions, retry transaction
              conflicts, lock the inventory row with FOR UPDATE, increment the inventory version,
              insert a movement ledger row, and write an audit record inside the transaction.
            </p>
          </article>

          <article
            id="part-1-commerce-boundary"
            className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Commerce boundary
            </p>
            <h3 className="mt-2 font-display text-xl font-semibold">
              OnlineOrder orchestrates; Sale commits
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Checkout creates online-order state, items, reservations, payment attempts, and
              events. Successful payment crosses the highest-risk boundary: it converts the online
              transaction into committed sale/inventory effects. Duplicate and late provider
              callbacks therefore require exact-once protection.
            </p>
          </article>

          <article
            id="part-1-auth-boundary"
            className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
              Authorization boundary
            </p>
            <h3 className="mt-2 font-display text-xl font-semibold">
              Routes are canonical; APIs are mostly inline
            </h3>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              The canonical policy registry maps admin routes and sensitive user/role actions. Its
              API catalogue is currently empty while API handlers perform their own
              authentication/permission checks. Existing integrity tests reduce risk, but Part 10
              must verify that this does not drift into an authorization gap.
            </p>
          </article>
        </div>

        <div
          id="part-1-risks"
          className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Risk baseline
          </p>
          <h3 className="mt-2 font-display text-xl font-semibold">What later parts must prove</h3>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {[
              [
                "CRITICAL",
                "Inventory consistency",
                "Stock, reservations, movement ledgers, and versions must remain correct under races and rollback.",
              ],
              [
                "CRITICAL",
                "Exact-once sales/payments",
                "Repeated or concurrent completion/callback operations must never deduct stock or commit money effects twice.",
              ],
              [
                "HIGH",
                "Catalogue historical integrity",
                "Archive/update operations must not make historical sale/order snapshots or relationships untrustworthy.",
              ],
              [
                "HIGH",
                "Authorization drift",
                "Every API/server action must remain protected even when navigation or UI changes.",
              ],
              [
                "HIGH",
                "Returns/refunds",
                "Reverse flows still need full persisted reconciliation and concurrency certification.",
              ],
              [
                "HIGH",
                "Browser business workflows",
                "Current Playwright strength is authentication/authorization; complete commerce journeys remain to be proven.",
              ],
            ].map(([severity, title, detail]) => (
              <div key={title} className="rounded-2xl border bg-background p-4">
                <p className="text-xs font-black uppercase tracking-wider text-primary">
                  {severity}
                </p>
                <p className="mt-1 font-semibold">{title}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Documentation drift found:</strong> package metadata
          still describes Crafty as catalogue-only without customer checkout, although the current
          schema and modules include checkout, online orders, PhonePe payments, refunds, and
          reservation expiry. This is tracked as a documentation/architecture risk for final
          hardening.
        </div>
      </DocSection>

      <DocSection
        id="part12-certification-evidence"
        eyebrow="Part 12 · Implemented evidence"
        title="Final regression & certification — one fail-fast release gate"
        description="Part 12 does not add another business domain. It combines the assurance from Parts 1–11, scans the database for impossible cross-domain states, and only permits an overall COMPLETE result when the executed evidence is green."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Five certification phases</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The final runner executes schema/client/type/lint preflight, business unit regression,
              every DB business integration suite, the final database integrity audit, then the Part
              11 Playwright workflows. It stops at the first failing gate and marks later gates
              skipped.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">
              12 database-wide integrity assertions
            </h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The audit rejects negative or over-reserved inventory, broken stock/reservation
              arithmetic, invalid sale/return/order totals, over-returns/refunds, contradictory
              finalized order/payment/sale states, stale reservations, and missing/duplicate
              exact-once online stock effects.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Evidence, not percentages</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The coverage matrix distinguishes implemented tests from executed certification.
              Business Logic Testing is not marked COMPLETE until the demo/test run passes and no
              unresolved CRITICAL/HIGH defect remains.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Run:</strong> execute{" "}
          <code>npm run test:certify:part12</code>, or choose{" "}
          <strong>Part 12 · Final regression & certification</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink>. Live output
          reports each certification phase as queued, running, pass, fail, or skip.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Current status:</strong> implementation is complete,
          but this workspace cannot execute the final gate because dependencies and the active demo
          database are not available here. Certification therefore remains pending rather than being
          reported as a false PASS.
        </div>
      </DocSection>

      <DocSection
        id="part11-e2e-evidence"
        eyebrow="Part 11 · Implemented evidence"
        title="Playwright full-system E2E — browser actions with database proof"
        description="Part 11 validates complete user journeys through the real UI and then queries the demo database to prove the expected business side effects actually persisted. The suite is intentionally Chromium-first for deterministic business certification; broader cross-browser regression remains available through the existing Playwright configuration."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Admin stock → sale</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              A Super Admin receives stock through the inventory form, creates a draft sale in the
              dashboard and completes it. Prisma verification then proves the final on-hand
              quantity, zero reservation balance, completed Sale state and exactly one SALE_OUT
              movement.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Customer checkout → payment</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              A seeded customer loads a real local-storage cart, signs in, completes the checkout
              form and follows the development-only dummy payment flow. Database assertions prove
              CONFIRMED/COMPLETED order state and one exact stock deduction.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Reverse & access workflows</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The browser suite also proves unpaid-order cancellation releases reservations, a
              completed-sale return restores only restocked quantity, and a customer session cannot
              render protected admin product management.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Payment-test boundary:</strong> the Part 11 launcher
          starts Next.js in development mode and explicitly enables the dummy provider only for the
          E2E process. The production dummy-provider guard is not weakened.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Execution:</strong> run{" "}
          <code>npm run test:e2e:business-part11</code>, or choose{" "}
          <strong>Part 11 · Playwright full-system E2E</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink> while the demo
          development server is configured for dummy payments.
        </div>
      </DocSection>

      <DocSection
        id="part6-payments-evidence"
        eyebrow="Part 6 · Implemented evidence"
        title="Payments & webhooks — exact-once finalization, replay resistance and reconciliation"
        description="Part 6 protects the highest-risk commerce boundary: a provider event must move money/order state into sale and inventory effects exactly once. The suite is implemented for the demo database; PASS still requires a successful execution run."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Exact-once payment finalization</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Successful payment must create one website Sale, one SALE_OUT per line, one
              reservation CONSUME per line and one PAYMENT_COMPLETED order event. Repeated or
              ten-way concurrent callbacks must converge on that same persisted result.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Failure & late-event safety</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Provider failure releases reservations once without reducing on-hand stock. A later
              success after failure/cancellation records completed money state for reconciliation
              but must not resurrect the order or silently deduct stock.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Webhook replay & authentication</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              PhonePe webhook bodies are deduplicated by provider/event hash. Ten simultaneous
              copies must persist one webhook event and finalize once; invalid authorization is
              rejected before an event row is written, while valid-but-invalid business payloads
              retain diagnostics.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Race invariant:</strong> success-vs-failure races may
          resolve according to lock order, but the final database must be internally coherent:
          reserved stock is zero, there is at most one sale/SALE_OUT/CONSUME, and a failed-first
          late success cannot create an unauthorized sale.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Hardening found during Part 6:</strong> payment
          failure and payment finalization now use the same bounded SERIALIZABLE retry helper
          already used by hardened checkout flows. Retryable Prisma <code>P2034</code> conflicts get
          up to six attempts with bounded exponential backoff and jitter.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Execution:</strong> run{" "}
          <code>npm run test:integration:payments-part6</code> with{" "}
          <code>RUN_DB_INTEGRATION_TESTS=true</code>, or choose{" "}
          <strong>Part 6 · Payments & webhooks</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink>.
        </div>
      </DocSection>

      <DocSection
        id="part5-checkout-evidence"
        eyebrow="Part 5 · Implemented evidence"
        title="Checkout & online orders — atomic reservation, idempotency and contention assurance"
        description="Part 5 treats checkout as one atomic business transaction across inventory reservations, order headers/items, payment attempts and order events. The suite is implemented for the demo database; PASS still requires a successful execution run."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Atomic checkout persistence</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Single and multi-variant checkouts must persist one coherent OnlineOrder, item
              snapshots, payment attempt, CREATED/PAYMENT_INITIATED events and matching RESERVE
              ledger entries. A later database constraint failure must roll the whole transaction
              back.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Idempotency & lifecycle</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Same-customer retries of one checkout key converge on one order, cross-customer key
              reuse is rejected, cancellation releases stock once, expiry releases abandoned
              reservations, and order-item commercial snapshots remain immutable after catalogue
              edits.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Contention & oversell prevention</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The suite races the final unit, runs ten simultaneous requests against only five
              available units, requires exactly five committed reservations, and separately requires
              ten legitimate independent simultaneous checkouts to all commit with unique order
              numbers.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Hardening found during Part 5:</strong> checkout,
          cancellation and reservation-expiry transactions now use the same bounded SERIALIZABLE
          retry discipline as inventory and sales: up to six attempts for retryable Prisma
          serialization conflicts, with bounded exponential backoff and jitter. Unique checkout-key
          conflicts remain handled by the existing idempotency convergence path.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Execution:</strong> run{" "}
          <code>npm run test:integration:checkout-part5</code> with{" "}
          <code>RUN_DB_INTEGRATION_TESTS=true</code>, or choose{" "}
          <strong>Part 5 · Checkout & online orders</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink>.
        </div>
      </DocSection>

      <DocSection
        id="part4-sales-evidence"
        eyebrow="Part 4 · Implemented evidence"
        title="Sales & reservations — exact-once, rollback and contention assurance"
        description="Part 4 treats a sale as one coordinated transaction across sale state, sale lines, inventory balances, reservation movements, stock movements and audit history. The suites are implemented for the demo database; PASS still requires a successful execution run."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Lifecycle & multi-line atomicity</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Covers DRAFT → RESERVED → COMPLETED and cancellation, with multi-variant
              reconciliation across SaleItem.reservedQuantity, InventoryItem.reserved,
              RESERVE/CONSUME/RELEASE ledgers and one SALE_OUT per fulfilled line.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Exact-once & rollback</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Repeated and concurrent completion requests must produce one terminal mutation only.
              Forced failures during completion/cancellation must restore sale, sale-item, inventory
              and ledger state completely.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Reservation contention</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Oversubscribed sales are raced against the same inventory row, while sufficient-stock
              runs require all legitimate 10/25 concurrent reservations to commit and reconcile
              exactly with the persisted reserved balance.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Historical integrity:</strong> sale-line SKU,
          product-name, variant-name and unit-price snapshots are verified to remain unchanged after
          the live catalogue is renamed or repriced.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Hardening found during Part 4:</strong> sales
          SERIALIZABLE transactions now retry retryable Prisma conflicts up to six times with
          bounded exponential backoff and jitter. Sale/return quantities and persisted monetary
          totals are also bounded to PostgreSQL/Prisma 32-bit <code>Int</code> limits before
          persistence.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Execution:</strong> run{" "}
          <code>npm run test:integration:sales-part4</code> with{" "}
          <code>RUN_DB_INTEGRATION_TESTS=true</code>, or choose{" "}
          <strong>Part 4 · Sales & reservations</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink>.
        </div>
      </DocSection>

      <DocSection
        id="part3-inventory-evidence"
        eyebrow="Part 3 · Implemented evidence"
        title="Inventory & stock ledger — transaction, reconciliation and stress assurance"
        description="Part 3 expands the inventory layer from basic stock movement checks into ledger reconciliation, database-boundary validation, idempotency races, optimistic concurrency, and high-contention stress tests against the demo database."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Ledger integrity</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Every movement must chain balanceBefore → balanceAfter correctly, reconcile back to
              the persisted on-hand balance, increment the inventory version once, and remain
              visible through inventory detail/list/history repository queries.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Failure & idempotency</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The suite protects reserved stock from manual reductions, verifies rollback when later
              writes fail, exercises simultaneous retries using the same idempotency key, and proves
              stale inventory-settings writes cannot overwrite a newer version.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Concurrency & stress</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Real parallel transactions cover stock-in vs stock-in, stock-in vs sale, stock-out vs
              sale, sale vs sale, reservation vs stock-in, plus 10-operation stock-in, 25-operation
              mixed, and 50-request idempotency stress rounds.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Hardening found during Part 3:</strong> inventory
          values were previously bounded only by JavaScript safe-integer rules even though
          Prisma/PostgreSQL <code>Int</code> uses a 32-bit storage range. Part 3 adds an explicit
          2,147,483,647 inventory limit and strengthens serializable retry handling with bounded
          exponential backoff for transaction conflicts and idempotency-key races.
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Execution:</strong> run{" "}
          <code>npm run test:integration:inventory-part3</code> with{" "}
          <code>RUN_DB_INTEGRATION_TESTS=true</code>, or choose{" "}
          <strong>Part 3 · Inventory & stock ledger</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink>.
        </div>
      </DocSection>

      <DocSection
        id="part2-catalogue-evidence"
        eyebrow="Part 2 · Implemented evidence"
        title="Products, categories & catalogue — database assurance"
        description="Part 2 now has dedicated demo-database integration suites. The tests are implemented and wired into the live runner; PASS is recorded only after they execute successfully in the demo environment."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Products & variants</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Verifies atomic product/variant/inventory creation, slug/SKU/barcode conflicts,
              publishability rules, optimistic versions, archive/restore propagation, and concurrent
              duplicate creation.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Category hierarchy</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Verifies root/child paths and depth, branch moves, descendant remapping, cycle
              prevention, stale updates, branch archive/restore, and duplicate-path races.
            </p>
          </article>
          <article className="rounded-3xl border bg-surface p-5 shadow-card">
            <h3 className="font-display text-lg font-semibold">Taxonomy relationships</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Exercises collections, materials, colours, tags and labels plus every product join
              table and variant colour/material reference. Archived references must be rejected
              without partial product persistence.
            </p>
          </article>
        </div>
        <div className="rounded-2xl border bg-surface p-5 text-sm leading-6 text-muted-foreground">
          <strong className="text-foreground">Execution:</strong> run{" "}
          <code>npm run test:integration:catalogue</code> with{" "}
          <code>RUN_DB_INTEGRATION_TESTS=true</code>, or choose{" "}
          <strong>Part 2 · Products, categories & catalogue</strong> in{" "}
          <DashboardLink href={dashboardLinks.testing}>Live tests</DashboardLink>.
        </div>
      </DocSection>

      <div
        id="part10-evidence"
        className="scroll-mt-28 rounded-3xl border bg-surface p-5 shadow-card sm:p-6"
      >
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
          Part 10 implemented evidence
        </p>
        <h3 className="mt-2 font-display text-xl font-semibold">
          Users, roles, authorization & audit
        </h3>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Part 10 adds persisted governance tests for user status changes, session revocation, role
          assignment/removal idempotency, protected Super Admin rules, exact role-permission
          replacement and audit history. Policy tests verify protected admin routes fail closed,
          resource ownership blocks IDOR-style reads, capability tokens are validated, and every
          exported server action remains mapped to a known authorization policy.
        </p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Hardening applied: auth governance transactions now retry bounded Prisma serialization
          conflicts, and the live database test runner is restricted to Super Admin because it
          intentionally mutates demo data.
        </p>
        <p className="mt-3 text-sm">
          <DashboardLink href={dashboardLinks.testing}>
            Run Part 10 in the live test console
          </DashboardLink>
        </p>
      </div>

      <DocSection
        id="common-workflows"
        eyebrow="Quick operations"
        title="Common dashboard workflows"
        description="Use these as short operational guides when you know what you want to accomplish but not which dashboard area controls it."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <InfoCard title="Add a new product and make it sellable">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Create the product and complete its customer-facing information.</li>
              <li>
                Assign categories and any reusable classifications such as materials, colors, tags,
                labels, or collections.
              </li>
              <li>Create at least one sellable variant with its SKU and price.</li>
              <li>Add product or variant media where required.</li>
              <li>Receive stock for the exact variant in Inventory.</li>
              <li>
                Publish/activate the product only when its catalogue and stock setup are ready.
              </li>
            </ol>
          </InfoCard>
          <InfoCard title="Receive stock">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Open Inventory and identify the exact product variant/SKU.</li>
              <li>Use the supported stock-in operation rather than editing a balance directly.</li>
              <li>Enter the quantity and business reference/reason requested by the form.</li>
              <li>Confirm that the balance changed and a movement was recorded.</li>
            </ol>
          </InfoCard>
          <InfoCard title="Process an order safely">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Confirm the order/payment state before fulfilment.</li>
              <li>Do not manually repeat payment callbacks or stock deductions.</li>
              <li>Move the order only through supported state transitions.</li>
              <li>Use return/refund actions for reversals so stock and money remain auditable.</li>
            </ol>
          </InfoCard>
          <InfoCard title="Give a staff member access">
            <ol className="list-decimal space-y-1 pl-5">
              <li>Create or locate the user.</li>
              <li>Assign an appropriate role instead of granting ad-hoc access in the UI.</li>
              <li>Review the role’s permission set before assignment.</li>
              <li>Verify the user can access only the intended dashboard areas.</li>
            </ol>
          </InfoCard>
        </div>
      </DocSection>

      <DocSection
        id="troubleshooting"
        eyebrow="Help"
        title="Troubleshooting guide"
        description="Start here when the dashboard result does not match what you expect. Check source records and business state before attempting manual database changes."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <InfoCard title="Stock looks wrong">
            <p>
              Check the exact variant/SKU, current on-hand quantity, reserved quantity, and recent
              inventory movements. Also check for open orders or sales holding reservations. Avoid
              correcting the balance directly until the movement history explains the difference.
            </p>
          </InfoCard>
          <InfoCard title="Payment succeeded but order state looks wrong">
            <p>
              Review the payment attempt and webhook/event history first. Re-sending or manually
              duplicating callbacks can create new problems if idempotency is bypassed. Confirm
              whether the callback was late, duplicated, or failed validation.
            </p>
          </InfoCard>
          <InfoCard title="User cannot open a dashboard page">
            <p>
              Check that the user is active, has the expected role, and that the role contains the
              required permission. Navigation visibility does not override the server-side route
              guard.
            </p>
          </InfoCard>
          <InfoCard title="Import failed">
            <p>
              Open the import job and inspect the failed rows. Correct row-level validation problems
              such as missing required values, invalid numbers, duplicate identifiers, or
              unsupported relationships before retrying.
            </p>
          </InfoCard>
          <InfoCard title="Report total does not match expectation">
            <p>
              Check the selected date range, timezone boundary, transaction state, cancellations,
              returns, and refunds. Reports derive from operational records; they should not be
              manually edited to force a total.
            </p>
          </InfoCard>
          <InfoCard title="Category or product is missing from the storefront">
            <p>
              Check product/category active or publishing state, assignment relationships, variant
              availability, and any storefront filtering rules. Archived or inactive records may
              remain visible in admin history while intentionally disappearing from the public
              catalogue.
            </p>
          </InfoCard>
        </div>
      </DocSection>

      <footer className="rounded-3xl border bg-surface p-6 shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
          Maintaining this handbook
        </p>
        <h2 className="mt-2 font-display text-2xl font-semibold">
          Keep documentation aligned with implementation
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
          When a new dashboard domain, business state, permission, or database relationship is
          introduced, update this documentation alongside the source and its tests. The Prisma
          schema and server-side business services remain the implementation source of truth.
        </p>
      </footer>
    </div>
  );
}
