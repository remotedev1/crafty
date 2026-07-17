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
