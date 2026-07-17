import { getPublicEnvironment, getServerEnvironment } from "@/config/env";
import { prisma } from "@/lib/db";
import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { imageKitRequest, safeMediaFolder } from "@/modules/media/imagekit";
import type { ImageKitAsset } from "@/modules/media/types";

export const dynamic = "force-dynamic";

type RemoteAsset = Readonly<{
  fileId?: unknown;
  name?: unknown;
  url?: unknown;
  thumbnailUrl?: unknown;
  filePath?: unknown;
  fileType?: unknown;
  mime?: unknown;
  width?: unknown;
  height?: unknown;
  size?: unknown;
  createdAt?: unknown;
  tags?: unknown;
}>;

async function requireMediaAccess(manage = false) {
  const access = await getCurrentAccess();
  if (!access)
    return { response: Response.json({ message: "Authentication required." }, { status: 401 }) };
  const permission = manage ? PERMISSIONS.mediaManage : PERMISSIONS.mediaRead;
  if (!hasPermission(access, permission))
    return { response: Response.json({ message: "Media permission required." }, { status: 403 }) };
  return { access };
}

function string(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function number(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function mapRemote(item: RemoteAsset, synced: ReadonlySet<string>): ImageKitAsset | null {
  const fileId = string(item.fileId);
  const name = string(item.name);
  const url = string(item.url);
  const filePath = string(item.filePath);
  if (!fileId || !name || !url || !filePath) return null;
  const thumbnailUrl = string(item.thumbnailUrl);
  const fileType = string(item.fileType);
  const mime = string(item.mime);
  const width = number(item.width);
  const height = number(item.height);
  const size = number(item.size);
  const createdAt = string(item.createdAt);
  const tags = Array.isArray(item.tags)
    ? item.tags.filter((tag): tag is string => typeof tag === "string")
    : undefined;
  return {
    fileId,
    name,
    url,
    filePath,
    synced: synced.has(fileId),
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    ...(fileType ? { fileType } : {}),
    ...(mime ? { mime } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(height !== undefined ? { height } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(tags ? { tags } : {}),
  };
}

export async function GET(request: Request) {
  const auth = await requireMediaAccess();
  if ("response" in auth) return auth.response;
  if (!getServerEnvironment().imageKitPrivateKey) {
    return Response.json({
      assets: [],
      configured: false,
      message: "Add ImageKit keys to load the media library.",
    });
  }
  const folder = safeMediaFolder(new URL(request.url).searchParams.get("folder"));
  const response = await imageKitRequest(
    `/v1/files?limit=100&skip=0&sort=DESC_CREATED&path=${encodeURIComponent(folder)}`,
  );
  if (!response.ok) {
    return Response.json(
      { message: `ImageKit returned HTTP ${response.status}.` },
      { status: 502 },
    );
  }
  const remote = (await response.json()) as unknown;
  const items = Array.isArray(remote) ? (remote as RemoteAsset[]) : [];
  const ids = items
    .map((item) => string(item.fileId))
    .filter((value): value is string => Boolean(value));
  const local = ids.length
    ? await prisma.mediaAsset.findMany({ where: { fileId: { in: ids } }, select: { fileId: true } })
    : [];
  const synced = new Set(local.map((item) => item.fileId));
  return Response.json({
    assets: items.map((item) => mapRemote(item, synced)).filter(Boolean),
    configured: true,
  });
}

export async function POST(request: Request) {
  const auth = await requireMediaAccess(true);
  if ("response" in auth) return auth.response;
  if (!isSameOriginMutation(request))
    return Response.json({ message: "Cross-origin request rejected." }, { status: 403 });
  const body = (await request.json()) as RemoteAsset;
  const fileId = string(body.fileId);
  const name = string(body.name);
  const url = string(body.url);
  const filePath = string(body.filePath);
  if (!fileId || !name || !url || !filePath)
    return Response.json({ message: "Incomplete asset metadata." }, { status: 400 });
  const endpoint = getPublicEnvironment().imageKitUrlEndpoint;
  if (endpoint && new URL(url).host !== new URL(endpoint).host)
    return Response.json(
      { message: "Asset URL is not from the configured ImageKit account." },
      { status: 400 },
    );
  const thumbnailUrl = string(body.thumbnailUrl) ?? null;
  const mimeType = string(body.mime) ?? null;
  const width = number(body.width) ?? null;
  const height = number(body.height) ?? null;
  const sizeBytes = number(body.size) ?? null;
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((tag): tag is string => typeof tag === "string")
    : [];
  const asset = await prisma.mediaAsset.upsert({
    where: { fileId },
    update: {
      name,
      url,
      filePath,
      thumbnailUrl,
      mimeType,
      width,
      height,
      sizeBytes,
      tags,
    },
    create: {
      fileId,
      name,
      url,
      filePath,
      thumbnailUrl,
      mimeType,
      width,
      height,
      sizeBytes,
      tags,
      uploadedById: auth.access.user.id,
    },
    select: { id: true, fileId: true },
  });
  await prisma.auditLog.create({
    data: {
      action: "CREATE",
      entity: "media-asset",
      entityId: asset.id,
      userId: auth.access.user.id,
      metadata: { fileId, filePath },
    },
  });
  return Response.json({ asset }, { status: 201 });
}
