import { PERMISSIONS, type PermissionKey } from "@/modules/auth/permissions";

export type AdminIconName =
  | "dashboard"
  | "documentation"
  | "products"
  | "categories"
  | "collections"
  | "materials"
  | "colors"
  | "tags"
  | "labels"
  | "imports"
  | "inventory"
  | "enquiries"
  | "orders"
  | "sales"
  | "reviews"
  | "reports"
  | "analytics"
  | "users"
  | "audit"
  | "seo"
  | "settings"
  | "media";

export type AdminNavigationItem = Readonly<{
  title: string;
  href: string;
  description: string;
  permission?: PermissionKey;
  icon: AdminIconName;
  keywords?: readonly string[];
}>;

export type AdminNavigationGroup = Readonly<{
  label: string;
  items: readonly AdminNavigationItem[];
}>;

export const adminNavigation: readonly AdminNavigationGroup[] = [
  {
    label: "Overview",
    items: [
      {
        title: "Dashboard",
        href: "/admin",
        description: "Operational overview and shortcuts",
        permission: PERMISSIONS.adminAccess,
        icon: "dashboard",
        keywords: ["home", "overview"],
      },
      {
        title: "Stall events",
        href: "/admin/stall-events",
        description: "Public markets, venues, and event galleries",
        permission: PERMISSIONS.settingsManage,
        icon: "collections",
        keywords: ["exhibition", "market", "stall", "jewellery"],
      },
      {
        title: "Documentation",
        href: "/admin/documentation",
        description: "System architecture, data model, and business workflows",
        permission: PERMISSIONS.adminAccess,
        icon: "documentation",
        keywords: ["docs", "guide", "architecture", "relationships", "workflow"],
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        title: "Products",
        href: "/admin/products",
        description: "Jewellery products and variants",
        permission: PERMISSIONS.productsRead,
        icon: "products",
        keywords: ["sku", "jewellery", "variants"],
      },
      {
        title: "Categories",
        href: "/admin/categories",
        description: "Nested catalog category tree",
        permission: PERMISSIONS.categoriesRead,
        icon: "categories",
        keywords: ["nested", "taxonomy", "tree"],
      },
      {
        title: "Sizes",
        href: "/admin/sizes",
        description: "Product variation sizes and measurements",
        permission: PERMISSIONS.productsRead,
        icon: "products",
        keywords: ["size", "ring", "chain", "bracelet", "measurements"],
      },
      {
        title: "Collections",
        href: "/admin/collections",
        description: "Curated product collections",
        permission: PERMISSIONS.collectionsRead,
        icon: "collections",
        keywords: ["featured", "seasonal"],
      },
      {
        title: "Brands",
        href: "/admin/brands",
        description: "Product brands and manufacturer details",
        permission: PERMISSIONS.catalogRead,
        icon: "collections",
        keywords: ["manufacturer", "brand", "supplier"],
      },
      {
        title: "Materials",
        href: "/admin/materials",
        description: "Jewellery materials and care",
        permission: PERMISSIONS.materialsRead,
        icon: "materials",
        keywords: ["resin", "beads", "metal", "composition"],
      },
      {
        title: "Colours",
        href: "/admin/colors",
        description: "Reusable product colour swatches",
        permission: PERMISSIONS.colorsRead,
        icon: "colors",
        keywords: ["hex", "swatch", "variants"],
      },
      {
        title: "Tags",
        href: "/admin/tags",
        description: "Searchable catalog concepts",
        permission: PERMISSIONS.tagsRead,
        icon: "tags",
        keywords: ["keywords", "filters"],
      },
      {
        title: "Product labels",
        href: "/admin/labels",
        description: "Badges and promotional labels",
        permission: PERMISSIONS.labelsRead,
        icon: "labels",
        keywords: ["new", "limited", "featured", "badge"],
      },
      {
        title: "Batch imports",
        href: "/admin/imports",
        description: "Validate and import product batches",
        permission: PERMISSIONS.importsRead,
        icon: "imports",
        keywords: ["csv", "xlsx", "upload", "bulk"],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        title: "Inventory",
        href: "/admin/inventory",
        description: "Single-location stock operations",
        permission: PERMISSIONS.inventoryRead,
        icon: "inventory",
        keywords: ["stock", "adjustments", "low stock"],
      },
      {
        title: "Stock In",
        href: "/admin/inventory/stock-in",
        description: "Receive several variants in one goods receipt",
        permission: PERMISSIONS.inventoryManage,
        icon: "inventory",
        keywords: ["receive stock", "goods receipt", "supplier", "stock in", "purchase delivery"],
      },
      {
        title: "Enquiries",
        href: "/admin/enquiries",
        description: "Product questions and custom requests",
        permission: PERMISSIONS.enquiriesRead,
        icon: "enquiries",
        keywords: ["customers", "custom", "quote", "whatsapp", "requests"],
      },
      {
        title: "Online orders",
        href: "/admin/orders",
        description: "PhonePe orders and fulfilment",
        permission: PERMISSIONS.ordersRead,
        icon: "orders",
        keywords: ["checkout", "phonepe", "shipping", "payments"],
      },
      {
        title: "Sales",
        href: "/admin/sales",
        description: "Drafts, reservations, completed sales, and returns",
        permission: PERMISSIONS.salesRead,
        icon: "sales",
        keywords: ["orders", "customers", "payments", "returns", "reservations"],
      },
      {
        title: "Reviews",
        href: "/admin/reviews",
        description: "Customer ratings and approval moderation",
        permission: PERMISSIONS.reviewsRead,
        icon: "reviews",
        keywords: ["ratings", "approval", "moderation", "feedback"],
      },
      {
        title: "Reports",
        href: "/admin/reports",
        description: "Sales and inventory reporting",
        permission: PERMISSIONS.reportsRead,
        icon: "reports",
        keywords: ["sales", "analytics", "export"],
      },
      {
        title: "Analytics",
        href: "/admin/reports/analytics",
        description: "Storefront traffic and conversion intelligence",
        permission: PERMISSIONS.analyticsRead,
        icon: "analytics",
        keywords: ["traffic", "views", "searches", "web vitals", "conversion"],
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        title: "Users",
        href: "/admin/users",
        description: "Customer and staff accounts",
        permission: PERMISSIONS.usersRead,
        icon: "users",
        keywords: ["customers", "staff", "roles"],
      },
      {
        title: "Roles & permissions",
        href: "/admin/roles",
        description: "Role access and permission catalogue",
        permission: PERMISSIONS.rolesRead,
        icon: "users",
        keywords: ["roles", "permissions", "access", "rbac"],
      },
      {
        title: "Error black box",
        href: "/admin/errors",
        description: "Grouped and redacted application failures",
        permission: PERMISSIONS.auditRead,
        icon: "audit",
        keywords: ["errors", "exceptions", "debugging", "correlation"],
      },
      {
        title: "Audit log",
        href: "/admin/audit",
        description: "Security and operational activity",
        permission: PERMISSIONS.auditRead,
        icon: "audit",
        keywords: ["events", "security", "history"],
      },
      {
        title: "SEO",
        href: "/admin/seo",
        description: "Search visibility, structured data, and redirects",
        permission: PERMISSIONS.seoRead,
        icon: "seo",
        keywords: ["metadata", "sitemap", "robots", "redirects", "schema"],
      },
      {
        title: "Settings",
        href: "/admin/settings",
        description: "Business and application configuration",
        permission: PERMISSIONS.settingsManage,
        icon: "settings",
        keywords: ["configuration", "business", "seo"],
      },
    ],
  },
] as const;
