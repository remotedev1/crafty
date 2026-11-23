"use client";

import { useId, useState } from "react";

import { PRODUCT_IMAGE_MAX_BYTES, PRODUCT_MAX_MEDIA } from "@/modules/products/constants";
import type { ProductMediaInput, ProductMediaRole } from "@/modules/products/types";

type UploadAuth = Readonly<{ token: string; expire: number; signature: string; publicKey: string }>;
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

const roles: readonly { value: ProductMediaRole; label: string }[] = [
  { value: "COVER", label: "Cover" },
  { value: "HOVER", label: "Hover" },
  { value: "GALLERY", label: "Gallery" },
  { value: "DETAIL", label: "Detail" },
];

function normalized(items: readonly ProductMediaInput[]): ProductMediaInput[] {
  return items.map((item, position) => ({ ...item, position }));
}

export function ProductMediaEditor({
  initialMedia,
  onDirty,
}: Readonly<{ initialMedia: readonly ProductMediaInput[]; onDirty?: () => void }>) {
  const inputId = useId();
  const [media, setMedia] = useState<ProductMediaInput[]>(normalized(initialMedia));
  const [error, setError] = useState<string>();
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    setError(undefined);
    if (!file.type.startsWith("image/")) {
      setError("Choose a PNG, JPEG, WebP, AVIF, or GIF image.");
      return;
    }
    if (file.size > PRODUCT_IMAGE_MAX_BYTES) {
      setError(`Images must be ${PRODUCT_IMAGE_MAX_BYTES / (1024 * 1024)} MB or smaller.`);
      return;
    }
    if (media.length >= PRODUCT_MAX_MEDIA) {
      setError(`A product can contain at most ${PRODUCT_MAX_MEDIA} media files.`);
      return;
    }
    setUploading(true);
    try {
      const authResponse = await fetch("/api/imagekit/auth", { cache: "no-store" });
      const authBody = (await authResponse.json()) as UploadAuth | { error?: string };
      if (!authResponse.ok || !("token" in authBody)) {
        throw new Error("error" in authBody ? authBody.error : "ImageKit authentication failed.");
      }
      const data = new FormData();
      data.set("file", file);
      data.set("fileName", file.name);
      data.set("token", authBody.token);
      data.set("expire", String(authBody.expire));
      data.set("signature", authBody.signature);
      data.set("publicKey", authBody.publicKey);
      data.set("folder", "/crafty/products");
      data.set("useUniqueFileName", "true");
      data.set("tags", "crafty,product");
      const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        body: data,
      });
      const body = (await response.json()) as ImageKitUploadResponse & { message?: string };
      if (!response.ok) throw new Error(body.message || "ImageKit upload failed.");
      const role: ProductMediaRole = media.some((item) => item.role === "COVER")
        ? "GALLERY"
        : "COVER";
      onDirty?.();
      setMedia((current) =>
        normalized([
          ...current,
          {
            fileId: body.fileId,
            name: body.name,
            url: body.url,
            filePath: body.filePath,
            mimeType: file.type,
            sizeBytes: body.size ?? file.size,
            role,
            position: current.length,
            ...(body.thumbnailUrl ? { thumbnailUrl: body.thumbnailUrl } : {}),
            ...(body.width !== undefined ? { width: body.width } : {}),
            ...(body.height !== undefined ? { height: body.height } : {}),
          },
        ]),
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "The image could not be uploaded.",
      );
    } finally {
      setUploading(false);
    }
  }

  function updateRole(fileId: string, role: ProductMediaRole) {
    onDirty?.();
    setMedia((current) =>
      normalized(
        current.map((item) => {
          if (role === "COVER" && item.role === "COVER" && item.fileId !== fileId) {
            return { ...item, role: "GALLERY" as const };
          }
          return item.fileId === fileId ? { ...item, role } : item;
        }),
      ),
    );
  }

  function move(index: number, delta: -1 | 1) {
    onDirty?.();
    setMedia((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      const item = copy[index];
      const swap = copy[target];
      if (!item || !swap) return current;
      copy[index] = swap;
      copy[target] = item;
      return normalized(copy);
    });
  }

  return (
    <div className="space-y-4">
      <input type="hidden" name="mediaJson" value={JSON.stringify(media)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold">Product gallery</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Upload directly to ImageKit, select one cover, add descriptive alt text, and control
            ordering.
          </p>
        </div>
        <label
          htmlFor={inputId}
          className="inline-flex min-h-10 cursor-pointer items-center rounded-xl border bg-surface px-4 text-xs font-bold hover:bg-surface-muted"
        >
          {uploading ? "Uploading…" : "Add image"}
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          disabled={uploading}
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void upload(file);
            event.currentTarget.value = "";
          }}
        />
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {media.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {media.map((item, index) => (
            <article key={item.fileId} className="rounded-2xl border bg-surface-muted/35 p-3">
              <div className="flex gap-3">
                <div className="size-24 shrink-0 overflow-hidden rounded-xl border bg-surface">
                  {/* ImageKit domains can be custom and are configured at runtime. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnailUrl || item.url}
                    alt=""
                    className="size-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="truncate text-xs font-bold" title={item.filePath}>
                    {item.name}
                  </p>
                  <select
                    value={item.role}
                    onChange={(event) =>
                      updateRole(item.fileId, event.currentTarget.value as ProductMediaRole)
                    }
                    className="min-h-9 w-full rounded-lg border bg-surface px-2 text-xs"
                  >
                    {roles.map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={item.altText ?? ""}
                    maxLength={180}
                    placeholder="Descriptive alt text"
                    className="min-h-9 w-full rounded-lg border bg-surface px-2 text-xs"
                    onChange={(event) =>
                      setMedia((current) =>
                        normalized(
                          current.map((candidate) =>
                            candidate.fileId === item.fileId
                              ? { ...candidate, altText: event.currentTarget.value }
                              : candidate,
                          ),
                        ),
                      )
                    }
                  />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-bold disabled:opacity-40"
                >
                  Up
                </button>
                <button
                  type="button"
                  disabled={index === media.length - 1}
                  onClick={() => move(index, 1)}
                  className="rounded-lg border px-2.5 py-1.5 text-xs font-bold disabled:opacity-40"
                >
                  Down
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDirty?.();
                    setMedia((current) =>
                      normalized(current.filter((candidate) => candidate.fileId !== item.fileId)),
                    );
                  }}
                  className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-danger hover:bg-danger-soft"
                >
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No product images uploaded. Draft products can be saved without media.
        </div>
      )}
    </div>
  );
}
