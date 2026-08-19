import { getCurrentAccess, hasPermission, type CurrentAccess } from "@/modules/auth/access";
import { PERMISSIONS, type PermissionKey } from "@/modules/auth/permissions";

export type ApiAccess =
  | Readonly<{ kind: "FRAMEWORK_AUTH" }>
  | Readonly<{ kind: "PUBLIC" }>
  | Readonly<{ kind: "OPTIONAL_AUTH" }>
  | Readonly<{ kind: "SYSTEM_SECRET" }>
  | Readonly<{ kind: "AUTHENTICATED" }>
  | Readonly<{ kind: "PERMISSION"; permission: PermissionKey }>
  | Readonly<{ kind: "ANY_PERMISSION"; permissions: readonly PermissionKey[] }>;

export const API_POLICY_REGISTRY = {
  "GET /api/auth/[...all]": { kind: "FRAMEWORK_AUTH" },
  "POST /api/auth/[...all]": { kind: "FRAMEWORK_AUTH" },

  "GET /api/admin/imports/[id]/errors": { kind: "PERMISSION", permission: PERMISSIONS.importsRead },
  "POST /api/admin/imports/preview": { kind: "PERMISSION", permission: PERMISSIONS.importsManage },
  "GET /api/admin/imports/template": { kind: "PERMISSION", permission: PERMISSIONS.importsRead },
  "DELETE /api/admin/media/[fileId]": { kind: "PERMISSION", permission: PERMISSIONS.mediaManage },
  "GET /api/admin/media": { kind: "PERMISSION", permission: PERMISSIONS.mediaRead },
  "POST /api/admin/media": { kind: "PERMISSION", permission: PERMISSIONS.mediaManage },
  "POST /api/admin/notifications/test": {
    kind: "PERMISSION",
    permission: PERMISSIONS.notificationsManage,
  },
  "POST /api/admin/products/bulk": { kind: "PERMISSION", permission: PERMISSIONS.productsManage },
  "GET /api/admin/reports/analytics.csv": {
    kind: "PERMISSION",
    permission: PERMISSIONS.analyticsRead,
  },
  "GET /api/admin/reports/inventory-aging.csv": {
    kind: "PERMISSION",
    permission: PERMISSIONS.analyticsRead,
  },
  "GET /api/admin/reports/sales.csv": { kind: "PERMISSION", permission: PERMISSIONS.reportsRead },
  "GET /api/admin/session": { kind: "PERMISSION", permission: PERMISSIONS.adminAccess },
  "GET /api/admin/test-runner": { kind: "PERMISSION", permission: PERMISSIONS.adminAccess },
  "POST /api/admin/test-runner": { kind: "PERMISSION", permission: PERMISSIONS.adminAccess },

  "POST /api/analytics/events": { kind: "OPTIONAL_AUTH" },
  "POST /api/analytics/vitals": { kind: "OPTIONAL_AUTH" },
  "POST /api/checkout": { kind: "AUTHENTICATED" },
  "POST /api/commerce/expire-reservations": { kind: "SYSTEM_SECRET" },
  "POST /api/enquiries/reference-upload": { kind: "PUBLIC" },
  "POST /api/errors/capture": { kind: "PUBLIC" },
  "GET /api/health": { kind: "PUBLIC" },
  "GET /api/health/live": { kind: "PUBLIC" },
  "GET /api/health/ready": { kind: "PUBLIC" },
  "GET /api/brand/logo": { kind: "PUBLIC" },
  "GET /api/imagekit/auth": {
    kind: "ANY_PERMISSION",
    permissions: [
      PERMISSIONS.mediaManage,
      PERMISSIONS.productsManage,
      PERMISSIONS.categoriesManage,
      PERMISSIONS.collectionsManage,
      PERMISSIONS.enquiriesManage,
      PERMISSIONS.reviewsManage,
    ],
  },
  "GET /api/payments/dummy/complete": { kind: "PUBLIC" },
  "GET /api/payments/phonepe/diagnostics": {
    kind: "PERMISSION",
    permission: PERMISSIONS.ordersManage,
  },
  "POST /api/payments/phonepe/webhook": { kind: "PUBLIC" },
  "POST /api/reviews/image-upload": { kind: "AUTHENTICATED" },
  "POST /api/storefront/cart/resolve": { kind: "PUBLIC" },
  "POST /api/wishlist/merge": { kind: "AUTHENTICATED" },
  "POST /api/wishlist/resolve": { kind: "PUBLIC" },
  "POST /api/wishlist": { kind: "AUTHENTICATED" },
  "POST /api/wishlist/share": { kind: "AUTHENTICATED" },
} as const satisfies Record<string, ApiAccess>;

export type ApiPolicyKey = keyof typeof API_POLICY_REGISTRY;

export type ApiAuthorizationResult =
  Readonly<{ ok: true; access: CurrentAccess }> | Readonly<{ ok: false; response: Response }>;

export async function authorizeApiPolicy(key: ApiPolicyKey): Promise<ApiAuthorizationResult> {
  const policy = API_POLICY_REGISTRY[key];

  if (
    policy.kind === "FRAMEWORK_AUTH" ||
    policy.kind === "PUBLIC" ||
    policy.kind === "OPTIONAL_AUTH" ||
    policy.kind === "SYSTEM_SECRET"
  ) {
    throw new Error(`authorizeApiPolicy() is not valid for ${policy.kind} policy ${key}`);
  }

  const access = await getCurrentAccess();
  if (!access) {
    return {
      ok: false,
      response: Response.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  if (policy.kind === "AUTHENTICATED") return { ok: true, access };

  if (policy.kind === "PERMISSION" && !hasPermission(access, policy.permission)) {
    return {
      ok: false,
      response: Response.json({ error: "Forbidden." }, { status: 403 }),
    };
  }

  if (
    policy.kind === "ANY_PERMISSION" &&
    !policy.permissions.some((permission) => hasPermission(access, permission))
  ) {
    return {
      ok: false,
      response: Response.json({ error: "Forbidden." }, { status: 403 }),
    };
  }

  return { ok: true, access };
}
