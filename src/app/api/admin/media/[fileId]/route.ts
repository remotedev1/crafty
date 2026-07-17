import { prisma } from "@/lib/db";
import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { imageKitRequest, isImageKitFileId } from "@/modules/media/imagekit";

export const dynamic = "force-dynamic";

type UsageRow = Readonly<{ usageCount: bigint }>;

export async function DELETE(request: Request, context: { params: Promise<{ fileId: string }> }) {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ message: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.mediaManage))
    return Response.json({ message: "Media management permission required." }, { status: 403 });
  if (!isSameOriginMutation(request))
    return Response.json({ message: "Cross-origin request rejected." }, { status: 403 });
  const { fileId } = await context.params;
  if (!isImageKitFileId(fileId))
    return Response.json({ message: "Invalid ImageKit file ID." }, { status: 400 });
  const local = await prisma.mediaAsset.findUnique({
    where: { fileId },
    select: { id: true, filePath: true },
  });
  if (local) {
    const rows = await prisma.$queryRaw<UsageRow[]>`
      SELECT (
        (SELECT COUNT(*) FROM "category" WHERE "imageAssetId" = ${local.id} OR "bannerAssetId" = ${local.id}) +
        (SELECT COUNT(*) FROM "collection" WHERE "imageAssetId" = ${local.id} OR "bannerAssetId" = ${local.id}) +
        (SELECT COUNT(*) FROM "product_media" WHERE "assetId" = ${local.id}) +
        (SELECT COUNT(*) FROM "product_variant_media" WHERE "assetId" = ${local.id}) +
        (SELECT COUNT(*) FROM "product" WHERE "ogImageAssetId" = ${local.id})
      )::bigint AS "usageCount"
    `;
    if ((rows[0]?.usageCount ?? 0n) > 0n)
      return Response.json(
        {
          message:
            "This asset is in use. Remove it from products, categories, collections, or SEO before deleting it.",
        },
        { status: 409 },
      );
  }
  const response = await imageKitRequest(`/v1/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
  });
  if (!response.ok && response.status !== 404)
    return Response.json(
      { message: `ImageKit delete failed with HTTP ${response.status}.` },
      { status: 502 },
    );
  if (local) await prisma.mediaAsset.delete({ where: { id: local.id } });
  await prisma.auditLog.create({
    data: {
      action: "DELETE",
      entity: "media-asset",
      entityId: local?.id ?? null,
      userId: access.user.id,
      metadata: { fileId, filePath: local?.filePath ?? null },
    },
  });
  return Response.json({ message: "Asset permanently deleted from ImageKit and Crafty." });
}
