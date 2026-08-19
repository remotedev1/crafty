import { getServerEnvironment } from "@/config/env";

export function imageKitAuthorization(): string {
  const { imageKitPrivateKey } = getServerEnvironment();
  if (!imageKitPrivateKey) throw new Error("ImageKit is not configured.");
  return `Basic ${Buffer.from(`${imageKitPrivateKey}:`).toString("base64")}`;
}

export async function imageKitRequest(path: string, init?: RequestInit): Promise<Response> {
  return fetch(`https://api.imagekit.io${path}`, {
    ...init,
    headers: {
      authorization: imageKitAuthorization(),
      accept: "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
    signal: init?.signal ?? AbortSignal.timeout(15_000),
  });
}

export function safeMediaFolder(value: string | null): string {
  if (!value) return "/crafty";
  const normalized = `/${value}`.replaceAll(/\/{2,}/g, "/").replace(/\/$/, "");
  if (!/^\/[a-zA-Z0-9/_-]{1,160}$/.test(normalized)) return "/crafty";
  return normalized;
}

export function isImageKitFileId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{8,200}$/.test(value);
}


export type AuthoritativeImageKitAsset = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  mimeType?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  tags: readonly string[];
}>;

function remoteString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function remoteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export async function getAuthoritativeImageKitAsset(fileId: string): Promise<AuthoritativeImageKitAsset> {
  if (!isImageKitFileId(fileId)) throw new Error("Invalid ImageKit file identifier.");
  const response = await imageKitRequest(`/v1/files/${encodeURIComponent(fileId)}/details`);
  if (!response.ok) throw new Error("The uploaded ImageKit asset could not be verified.");
  const body = (await response.json()) as Record<string, unknown>;
  const actualId = remoteString(body.fileId);
  const name = remoteString(body.name);
  const url = remoteString(body.url);
  const filePath = remoteString(body.filePath);
  if (actualId !== fileId || !name || !url || !filePath) {
    throw new Error("The uploaded ImageKit asset metadata is incomplete.");
  }
  const thumbnailUrl = remoteString(body.thumbnailUrl);
  const mimeType = remoteString(body.mime) ?? remoteString(body.fileType);
  const width = remoteNumber(body.width);
  const height = remoteNumber(body.height);
  const sizeBytes = remoteNumber(body.size);
  const tags = Array.isArray(body.tags) ? body.tags.filter((tag): tag is string => typeof tag === "string") : [];
  return { fileId, name, url, filePath, tags, ...(thumbnailUrl ? { thumbnailUrl } : {}), ...(mimeType ? { mimeType } : {}), ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}), ...(sizeBytes !== undefined ? { sizeBytes } : {}) };
}

export async function verifyImageKitAsset(
  fileId: string,
  options: Readonly<{ pathPrefix?: string; requiredTag?: string }> = {},
): Promise<AuthoritativeImageKitAsset> {
  const asset = await getAuthoritativeImageKitAsset(fileId);
  if (options.pathPrefix && !asset.filePath.startsWith(options.pathPrefix)) {
    throw new Error("The uploaded ImageKit asset is outside the expected folder.");
  }
  if (options.requiredTag && !asset.tags.includes(options.requiredTag)) {
    throw new Error("The uploaded ImageKit asset is missing the expected ownership tag.");
  }
  return asset;
}
