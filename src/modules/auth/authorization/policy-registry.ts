import {
  PERMISSIONS,
  ROLE_KEYS,
  type PermissionKey,
  type RoleKey,
} from "@/modules/auth/permissions";

export type AuthorizationSubject = Readonly<{
  roles?: readonly string[] | null;
  permissions?: readonly string[] | null;
}>;

export type AccessRule = Readonly<{
  authenticated?: true;
  permission?: PermissionKey;
  anyOf?: readonly PermissionKey[];
  allOf?: readonly PermissionKey[];
  role?: RoleKey;
}>;

/**
 * Canonical policy catalogue for protected application boundaries.
 *
 * Route keys may use Next.js-style dynamic segments such as `[id]`.
 * The server-side route-policy evaluator resolves the most-specific match.
 */
export const POLICY_REGISTRY = {
  routes: {
    "/account": { authenticated: true },
    "/account/orders": { authenticated: true },
    "/account/orders/[id]": { authenticated: true },
    "/account/requests": { authenticated: true },
    "/account/reviews": { authenticated: true },
    "/account/security": { authenticated: true },
    "/account/security/sessions": { authenticated: true },

    "/admin": { permission: PERMISSIONS.adminAccess },
    "/admin/[...path]": { permission: PERMISSIONS.adminAccess },
    "/admin/documentation": { permission: PERMISSIONS.adminAccess },
    "/admin/audit": { permission: PERMISSIONS.auditRead },

    "/admin/categories": { permission: PERMISSIONS.categoriesRead },
    "/admin/categories/new": { permission: PERMISSIONS.categoriesManage },
    "/admin/categories/[id]/edit": { permission: PERMISSIONS.categoriesManage },

    "/admin/collections": { permission: PERMISSIONS.collectionsRead },
    "/admin/collections/new": { permission: PERMISSIONS.collectionsManage },
    "/admin/collections/[id]/edit": { permission: PERMISSIONS.collectionsManage },

    "/admin/brands": { permission: PERMISSIONS.catalogRead },
    "/admin/brands/new": { permission: PERMISSIONS.catalogManage },
    "/admin/brands/[id]/edit": { permission: PERMISSIONS.catalogManage },

    "/admin/colors": { permission: PERMISSIONS.colorsRead },
    "/admin/colors/new": { permission: PERMISSIONS.colorsManage },
    "/admin/colors/[id]/edit": { permission: PERMISSIONS.colorsManage },

    "/admin/enquiries": { permission: PERMISSIONS.enquiriesRead },
    "/admin/enquiries/[id]": { permission: PERMISSIONS.enquiriesRead },

    "/admin/errors": { permission: PERMISSIONS.auditRead },

    "/admin/imports": { permission: PERMISSIONS.importsRead },
    "/admin/imports/[id]": { permission: PERMISSIONS.importsRead },

    "/admin/inventory": { permission: PERMISSIONS.inventoryRead },
    "/admin/inventory/movements": { permission: PERMISSIONS.inventoryRead },
    "/admin/inventory/stock-in": { permission: PERMISSIONS.inventoryManage },
    "/admin/inventory/[variantId]": { permission: PERMISSIONS.inventoryRead },

    "/admin/labels": { permission: PERMISSIONS.labelsRead },
    "/admin/labels/new": { permission: PERMISSIONS.labelsManage },
    "/admin/labels/[id]/edit": { permission: PERMISSIONS.labelsManage },

    "/admin/materials": { permission: PERMISSIONS.materialsRead },
    "/admin/materials/new": { permission: PERMISSIONS.materialsManage },
    "/admin/materials/[id]/edit": { permission: PERMISSIONS.materialsManage },

    "/admin/media": { permission: PERMISSIONS.mediaRead },

    "/admin/orders": { permission: PERMISSIONS.ordersRead },
    "/admin/orders/[id]": { permission: PERMISSIONS.ordersRead },

    "/admin/products": { permission: PERMISSIONS.productsRead },
    "/admin/sizes": { permission: PERMISSIONS.productsRead },
    "/admin/products/new": { permission: PERMISSIONS.productsManage },
    "/admin/products/[id]": { permission: PERMISSIONS.productsRead },
    "/admin/products/[id]/edit": { permission: PERMISSIONS.productsManage },
    "/admin/products/variants/[variantId]/media": { permission: PERMISSIONS.productsManage },

    "/admin/reports": { permission: PERMISSIONS.reportsRead },
    "/admin/reports/analytics": { permission: PERMISSIONS.analyticsRead },
    "/admin/reports/inventory-aging": { permission: PERMISSIONS.analyticsRead },
    "/admin/reports/reviews": { permission: PERMISSIONS.reportsRead },
    "/admin/reports/sales": { permission: PERMISSIONS.reportsRead },
    "/admin/reports/wishlists": { permission: PERMISSIONS.reportsRead },

    "/admin/reviews": { permission: PERMISSIONS.reviewsRead },
    "/admin/reviews/[id]": { permission: PERMISSIONS.reviewsRead },

    "/admin/roles": { permission: PERMISSIONS.rolesRead },

    "/admin/sales": { permission: PERMISSIONS.salesRead },
    "/admin/sales/new": { permission: PERMISSIONS.salesManage },
    "/admin/sales/[id]": { permission: PERMISSIONS.salesRead },

    "/admin/seo": { permission: PERMISSIONS.seoRead },
    "/admin/seo/redirects": { permission: PERMISSIONS.seoManage },
    "/admin/seo/settings": { permission: PERMISSIONS.seoManage },

    "/admin/settings": { permission: PERMISSIONS.settingsManage },
    "/admin/stall-events": { permission: PERMISSIONS.settingsManage },
    "/admin/settings/business": { permission: PERMISSIONS.settingsManage },
    "/admin/settings/commerce": { permission: PERMISSIONS.settingsManage },
    "/admin/settings/maintenance": { permission: PERMISSIONS.maintenanceManage },
    "/admin/settings/notifications": { permission: PERMISSIONS.notificationsManage },

    "/admin/tags": { permission: PERMISSIONS.tagsRead },
    "/admin/tags/new": { permission: PERMISSIONS.tagsManage },
    "/admin/tags/[id]/edit": { permission: PERMISSIONS.tagsManage },

    "/admin/testing": { permission: PERMISSIONS.adminAccess },
    "/admin/users": { permission: PERMISSIONS.usersRead },
  },
  actions: {
    "admin.users.change-status": { permission: PERMISSIONS.usersManage },
    "admin.users.assign-role": { permission: PERMISSIONS.rolesManage },
    "admin.users.remove-role": { permission: PERMISSIONS.rolesManage },
    "admin.roles.replace-permissions": { permission: PERMISSIONS.rolesManage },
  },
  api: {},
} as const satisfies {
  routes: Record<string, AccessRule>;
  actions: Record<string, AccessRule>;
  api: Record<string, AccessRule>;
};

export function evaluateAccessRule(
  subject: AuthorizationSubject | null | undefined,
  rule: AccessRule,
): boolean {
  const roles = subject?.roles ?? [];
  const permissions = subject?.permissions ?? [];
  const isSuperAdmin = roles.includes(ROLE_KEYS.superAdmin);

  if (rule.authenticated && !subject) return false;
  if (isSuperAdmin) return true;

  if (rule.role && !roles.includes(rule.role)) return false;
  if (rule.permission && !permissions.includes(rule.permission)) return false;
  if (rule.anyOf && !rule.anyOf.some((permission) => permissions.includes(permission)))
    return false;
  if (rule.allOf && !rule.allOf.every((permission) => permissions.includes(permission)))
    return false;

  if ((rule.role || rule.permission || rule.anyOf || rule.allOf) && !subject) return false;

  return true;
}
