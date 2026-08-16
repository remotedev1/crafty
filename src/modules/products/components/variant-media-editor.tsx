"use client";

import Image from "next/image";
import { useActionState, useId, useState } from "react";

import type { ProductActionState, VariantMediaInput } from "@/modules/products/types";
import { PRODUCT_IMAGE_MAX_BYTES, PRODUCT_MAX_MEDIA } from "@/modules/products/constants";

type UploadAuth = Readonly<{ token: string; expire: number; signature: string; publicKey: string }>;
type UploadResponse = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  width?: number;
  height?: number;
  size?: number;
  message?: string;
}>;

function normalized(items: readonly VariantMediaInput[]): VariantMediaInput[] {
  return items.map((item, position) => ({ ...item, position }));
}

export function VariantMediaEditor({
  action,
  initialState,
  initialMedia,
}: Readonly<{
  action: (state: ProductActionState, formData: FormData) => Promise<ProductActionState>;
  initialState: ProductActionState;
  initialMedia: readonly VariantMediaInput[];
}>) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [media, setMedia] = useState<VariantMediaInput[]>(normalized(initialMedia));
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();
  const inputId = useId();

  async function upload(file: File) {
    setError(undefined);
    if (
      !file.type.startsWith("image/") ||
      file.size > PRODUCT_IMAGE_MAX_BYTES ||
      media.length >= PRODUCT_MAX_MEDIA
    ) {
      setError("Choose a supported image within the size and gallery limits.");
      return;
    }
    setUploading(true);
    try {
      const authResponse = await fetch("/api/imagekit/auth", { cache: "no-store" });
      const auth = (await authResponse.json()) as UploadAuth | { error?: string };
      if (!authResponse.ok || !("token" in auth))
        throw new Error("ImageKit authentication failed.");
      const data = new FormData();
      data.set("file", file);
      data.set("fileName", file.name);
      data.set("token", auth.token);
      data.set("expire", String(auth.expire));
      data.set("signature", auth.signature);
      data.set("publicKey", auth.publicKey);
      data.set("folder", "/crafty/products/variants");
      data.set("useUniqueFileName", "true");
      data.set("tags", "crafty,product,variant");
      const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        body: data,
      });
      const body = (await response.json()) as UploadResponse;
      if (!response.ok) throw new Error(body.message || "Image upload failed.");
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
            position: current.length,
            ...(body.thumbnailUrl ? { thumbnailUrl: body.thumbnailUrl } : {}),
            ...(body.width !== undefined ? { width: body.width } : {}),
            ...(body.height !== undefined ? { height: body.height } : {}),
          },
        ]),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function move(index: number, delta: -1 | 1) {
    setMedia((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      [copy[index], copy[target]] = [copy[target]!, copy[index]!];
      return normalized(copy);
    });
  }

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="variantMediaJson" value={JSON.stringify(media)} />
      <div className="rounded-2xl border bg-surface p-5">
        <h2 className="text-base font-bold">Variant gallery with product fallback</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          When this gallery contains images, the storefront shows them for this variant. When empty,
          it automatically uses the product gallery.
        </p>
        <label
          htmlFor={inputId}
          className="mt-4 inline-flex min-h-10 cursor-pointer items-center rounded-xl border px-4 text-xs font-bold"
        >
          {uploading ? "Uploading..." : "Add variant image"}
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={uploading}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void upload(file);
            event.currentTarget.value = "";
          }}
        />
      </div>
      {error || state.message ? (
        <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">
          {error ?? state.message}
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {media.map((item, index) => (
          <article key={item.fileId} className="rounded-2xl border p-4">
            <Image
              src={item.thumbnailUrl ?? item.url}
              alt={item.altText ?? "Variant product image"}
              width={800}
              height={800}
              unoptimized
              className="aspect-square w-full rounded-xl object-cover"
            />
            <input
              value={item.altText ?? ""}
              placeholder="Variant image alt text"
              className="mt-3 min-h-10 w-full rounded-lg border px-3 text-xs"
              onChange={(e) =>
                setMedia((current) =>
                  normalized(
                    current.map((candidate) =>
                      candidate.fileId === item.fileId
                        ? { ...candidate, altText: e.currentTarget.value }
                        : candidate,
                    ),
                  ),
                )
              }
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className="rounded-lg border px-3 py-2 text-xs"
              >
                Up
              </button>
              <button
                type="button"
                disabled={index === media.length - 1}
                onClick={() => move(index, 1)}
                className="rounded-lg border px-3 py-2 text-xs"
              >
                Down
              </button>
              <button
                type="button"
                onClick={() =>
                  setMedia((current) =>
                    normalized(current.filter((candidate) => candidate.fileId !== item.fileId)),
                  )
                }
                className="ml-auto rounded-lg px-3 py-2 text-xs text-danger"
              >
                Remove
              </button>
            </div>
          </article>
        ))}
      </div>
      {!media.length ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No variant images. The storefront will use the main product gallery.
        </div>
      ) : null}
      <button
        disabled={pending || uploading}
        className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
      >
        {pending ? "Saving..." : "Save variant gallery"}
      </button>
    </form>
  );
}
