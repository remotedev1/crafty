"use client";

import { useId, useState } from "react";

import { CATEGORY_IMAGE_MAX_BYTES } from "@/modules/categories/constants";
import type { MediaAssetInput } from "@/modules/categories/types";

type UploadAuth = Readonly<{
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
}>;

type ImageKitUploadResponse = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  width?: number;
  height?: number;
  size?: number;
}>;

function hiddenValue(value: string | number | undefined): string {
  return value === undefined ? "" : String(value);
}

export function ImageKitUpload({
  label,
  prefix,
  initialValue,
  helpText,
  folder = "/crafty/categories",
  tags = "crafty,category",
  maxBytes = CATEGORY_IMAGE_MAX_BYTES,
}: Readonly<{
  label: string;
  prefix: "image" | "banner";
  initialValue: MediaAssetInput | null;
  helpText: string;
  folder?: string;
  tags?: string;
  maxBytes?: number;
}>) {
  const inputId = useId();
  const [asset, setAsset] = useState<MediaAssetInput | null>(initialValue);
  const [error, setError] = useState<string>();
  const [isUploading, setIsUploading] = useState(false);

  async function uploadFile(file: File) {
    setError(undefined);

    if (!file.type.startsWith("image/")) {
      setError("Choose a PNG, JPEG, WebP, AVIF, or GIF image.");
      return;
    }
    if (file.size > maxBytes) {
      setError(`Images must be ${Math.floor(maxBytes / (1024 * 1024))} MB or smaller.`);
      return;
    }

    setIsUploading(true);
    try {
      const authResponse = await fetch("/api/imagekit/auth", { cache: "no-store" });
      const authBody = (await authResponse.json()) as UploadAuth | { error?: string };
      if (!authResponse.ok || !("token" in authBody)) {
        throw new Error("error" in authBody ? authBody.error : "ImageKit authentication failed.");
      }

      const uploadData = new FormData();
      uploadData.set("file", file);
      uploadData.set("fileName", file.name);
      uploadData.set("token", authBody.token);
      uploadData.set("expire", String(authBody.expire));
      uploadData.set("signature", authBody.signature);
      uploadData.set("publicKey", authBody.publicKey);
      uploadData.set("folder", folder);
      uploadData.set("useUniqueFileName", "true");
      uploadData.set("tags", tags);

      const uploadResponse = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        body: uploadData,
      });
      const uploadBody = (await uploadResponse.json()) as ImageKitUploadResponse & {
        message?: string;
      };
      if (!uploadResponse.ok) {
        throw new Error(uploadBody.message || "ImageKit upload failed.");
      }

      setAsset({
        fileId: uploadBody.fileId,
        name: uploadBody.name,
        url: uploadBody.url,
        filePath: uploadBody.filePath,
        mimeType: file.type,
        sizeBytes: uploadBody.size ?? file.size,
        ...(uploadBody.thumbnailUrl ? { thumbnailUrl: uploadBody.thumbnailUrl } : {}),
        ...(uploadBody.width !== undefined ? { width: uploadBody.width } : {}),
        ...(uploadBody.height !== undefined ? { height: uploadBody.height } : {}),
      });
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "The image could not be uploaded.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="rounded-2xl border bg-surface-muted/40 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="grid aspect-square w-full max-w-28 place-items-center overflow-hidden rounded-xl border bg-surface text-xs text-muted-foreground">
          {asset ? (
            // ImageKit URLs can use a custom endpoint that is not known at build time.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset.thumbnailUrl || asset.url} alt="" className="size-full object-cover" />
          ) : (
            <span>No image</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{label}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{helpText}</p>
          {asset ? (
            <p className="mt-2 truncate text-xs text-muted-foreground" title={asset.filePath}>
              {asset.filePath}
            </p>
          ) : null}
          {error ? <p className="mt-2 text-xs font-semibold text-danger">{error}</p> : null}

          <div className="mt-3 flex flex-wrap gap-2">
            <label
              htmlFor={inputId}
              className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border bg-surface px-4 text-xs font-bold hover:bg-surface-muted"
            >
              {isUploading ? "Uploading…" : asset ? "Replace image" : "Upload image"}
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
              disabled={isUploading}
              className="sr-only"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                if (file) void uploadFile(file);
                event.currentTarget.value = "";
              }}
            />
            {asset ? (
              <button
                type="button"
                onClick={() => setAsset(null)}
                className="inline-flex min-h-10 items-center rounded-xl px-3 text-xs font-bold text-danger hover:bg-danger-soft"
              >
                Remove
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <input type="hidden" name={`${prefix}FileId`} value={asset?.fileId ?? ""} />
      <input type="hidden" name={`${prefix}Name`} value={asset?.name ?? ""} />
      <input type="hidden" name={`${prefix}Url`} value={asset?.url ?? ""} />
      <input type="hidden" name={`${prefix}ThumbnailUrl`} value={asset?.thumbnailUrl ?? ""} />
      <input type="hidden" name={`${prefix}FilePath`} value={asset?.filePath ?? ""} />
      <input type="hidden" name={`${prefix}MimeType`} value={asset?.mimeType ?? ""} />
      <input type="hidden" name={`${prefix}Width`} value={hiddenValue(asset?.width)} />
      <input type="hidden" name={`${prefix}Height`} value={hiddenValue(asset?.height)} />
      <input type="hidden" name={`${prefix}SizeBytes`} value={hiddenValue(asset?.sizeBytes)} />
    </div>
  );
}
