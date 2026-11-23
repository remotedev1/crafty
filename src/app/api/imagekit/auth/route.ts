import { createHmac, randomUUID } from "node:crypto";

import { getServerEnvironment } from "@/config/env";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS, type PermissionKey } from "@/modules/auth/permissions";

export const dynamic = "force-dynamic";

const uploadPermissions: readonly PermissionKey[] = [
  PERMISSIONS.mediaManage,
  PERMISSIONS.productsManage,
  PERMISSIONS.categoriesManage,
  PERMISSIONS.collectionsManage,
  PERMISSIONS.enquiriesManage,
  PERMISSIONS.reviewsManage,
  PERMISSIONS.settingsManage,
];

export async function GET() {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!uploadPermissions.some((permission) => hasPermission(access, permission))) {
    return Response.json({ error: "Media upload permission required." }, { status: 403 });
  }

  const environment = getServerEnvironment();
  if (!environment.imageKitPrivateKey || !environment.imageKitPublicKey) {
    return Response.json({ error: "ImageKit is not configured." }, { status: 503 });
  }

  const token = randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 20 * 60;
  const signature = createHmac("sha1", environment.imageKitPrivateKey)
    .update(`${token}${expire}`)
    .digest("hex");

  return Response.json(
    { token, expire, signature, publicKey: environment.imageKitPublicKey },
    { headers: { "Cache-Control": "no-store" } },
  );
}
