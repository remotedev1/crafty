"use client";

import { useId, useState } from "react";

import {
  ENQUIRY_ATTACHMENT_MAX_BYTES,
  ENQUIRY_MAX_ATTACHMENTS,
} from "@/modules/enquiries/constants";
import type { EnquiryAttachmentInput } from "@/modules/enquiries/types";

export function ReferenceImageUpload() {
  const inputId = useId();
  const [items, setItems] = useState<readonly EnquiryAttachmentInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    setError(null);
    if (items.length >= ENQUIRY_MAX_ATTACHMENTS) {
      setError(`You can attach up to ${ENQUIRY_MAX_ATTACHMENTS} reference images.`);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file.");
      return;
    }
    if (file.size > ENQUIRY_ATTACHMENT_MAX_BYTES) {
      setError("Each reference image must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const data = new FormData();
      data.set("file", file);
      const response = await fetch("/api/enquiries/reference-upload", {
        method: "POST",
        body: data,
      });
      const body = (await response.json()) as EnquiryAttachmentInput & { error?: string };
      if (!response.ok || !body.fileId) throw new Error(body.error || "Upload failed.");
      setItems((current) => [...current, body]);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "The image could not be uploaded.",
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <input type="hidden" name="attachments" value={JSON.stringify(items)} />
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-black">Reference images</p>
          <p className="mt-1 text-xs leading-5 text-black/50">
            Add up to {ENQUIRY_MAX_ATTACHMENTS} JPEG, PNG, WebP, or AVIF images. Maximum 5 MB each.
          </p>
        </div>
        <label
          htmlFor={inputId}
          className="store-button store-button-light shrink-0 cursor-pointer"
        >
          {uploading ? "Uploading…" : "Add image"}
        </label>
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          disabled={uploading || items.length >= ENQUIRY_MAX_ATTACHMENTS}
          className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void upload(file);
            event.currentTarget.value = "";
          }}
        />
      </div>
      {items.length ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item) => (
            <div key={item.fileId} className="relative aspect-square overflow-hidden bg-black/5">
              {/* ImageKit domains are configured at runtime. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.thumbnailUrl || item.url}
                alt="Reference upload"
                className="size-full object-cover"
              />
              <button
                type="button"
                aria-label={`Remove ${item.name}`}
                className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-white/90 text-lg text-black"
                onClick={() =>
                  setItems((current) => current.filter((entry) => entry.fileId !== item.fileId))
                }
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ) : null}
      {error ? <p className="mt-2 text-xs font-medium text-red-700">{error}</p> : null}
    </div>
  );
}
