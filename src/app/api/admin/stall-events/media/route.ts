import { getServerEnvironment } from "@/config/env";
import { prisma } from "@/lib/db";
import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { imageKitRequest, verifyImageKitAsset } from "@/modules/media/imagekit";

export const dynamic = "force-dynamic";
const EVENT_FOLDER = "/crafty/stall-events";

async function authenticate() {
  const access = await getCurrentAccess();
  if (!access) return { error: Response.json({ message: "Sign in required." }, { status: 401 }) };
  if (!hasPermission(access, PERMISSIONS.settingsManage))
    return { error: Response.json({ message: "Event management permission required." }, { status: 403 }) };
  return { access };
}

/** List only this event editor's ImageKit folder, not the entire media library. */
export async function GET() {
  const auth = await authenticate();
  if ("error" in auth) return auth.error;
  if (!getServerEnvironment().imageKitPrivateKey)
    return Response.json({ assets: [], configured: false, message: "Configure ImageKit to browse event images." });
  try {
    const response = await imageKitRequest(`/v1/files?limit=100&skip=0&sort=DESC_CREATED&path=${encodeURIComponent(EVENT_FOLDER)}`);
    if (!response.ok) return Response.json({ message: "Unable to load event images from ImageKit." }, { status: 502 });
    const data = (await response.json()) as unknown;
    const raw = Array.isArray(data) ? data : [];
    const assets = raw.flatMap((item: unknown) => {
      if (!item || typeof item !== "object") return [];
      const asset = item as Record<string, unknown>;
      if (typeof asset.fileId !== "string" || typeof asset.url !== "string" || typeof asset.name !== "string" ||
          typeof asset.filePath !== "string" || !asset.filePath.startsWith(`${EVENT_FOLDER}/`) ||
          !(asset.fileType === "image" || typeof asset.mime === "string" && asset.mime.startsWith("image/"))) return [];
      return [{ fileId: asset.fileId, url: asset.url, name: asset.name,
        thumbnailUrl: typeof asset.thumbnailUrl === "string" ? asset.thumbnailUrl : asset.url }];
    });
    return Response.json({ assets, configured: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ message: "Unable to reach ImageKit." }, { status: 502 });
  }
}

/** After upload, verify the file exists in the correct ImageKit folder before recording it. */
export async function POST(request: Request) {
  const auth = await authenticate();
  if ("error" in auth) return auth.error;
  if (!isSameOriginMutation(request))
    return Response.json({ message: "Cross-origin request rejected." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch {
    return Response.json({ message: "Invalid JSON body." }, { status: 400 });
  }
  const fileId = body && typeof body === "object" && "fileId" in body ? (body as { fileId?: unknown }).fileId : null;
  if (typeof fileId !== "string") return Response.json({ message: "File ID is required." }, { status: 400 });
  try {
    const remote = await verifyImageKitAsset(fileId, {
      pathPrefix: `${EVENT_FOLDER}/`, requiredTag: "crafty-stall-event",
    });
    if (!remote.mimeType || (!remote.mimeType.startsWith("image/") && remote.mimeType !== "image"))
      return Response.json({ message: "Only images are supported." }, { status: 400 });
    const asset = await prisma.mediaAsset.upsert({
      where: { fileId },
      update: { name: remote.name, url: remote.url, filePath: remote.filePath,
        thumbnailUrl: remote.thumbnailUrl ?? null, mimeType: remote.mimeType ?? null,
        width: remote.width ?? null, height: remote.height ?? null,
        sizeBytes: remote.sizeBytes ?? null, tags: [...remote.tags] },
      create: { fileId, name: remote.name, url: remote.url, filePath: remote.filePath,
        thumbnailUrl: remote.thumbnailUrl ?? null, mimeType: remote.mimeType ?? null,
        width: remote.width ?? null, height: remote.height ?? null,
        sizeBytes: remote.sizeBytes ?? null, tags: [...remote.tags], uploadedById: auth.access!.user.id },
      select: { id: true },
    });
    await prisma.auditLog.create({ data: { action: "CREATE", entity: "media-asset", entityId: asset.id,
      userId: auth.access!.user.id, metadata: { fileId, eventGallery: true } } });
    return Response.json({ url: remote.url, name: remote.name }, { status: 201 });
  } catch {
    return Response.json({ message: "ImageKit could not verify this event image." }, { status: 400 });
  }
}
