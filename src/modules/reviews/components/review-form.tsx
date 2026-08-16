"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import { trackAnalyticsEvent } from "@/modules/analytics/client";
import { submitReviewAction } from "@/modules/reviews/actions";
import { REVIEW_MAX_IMAGES } from "@/modules/reviews/constants";
import type {
  CustomerReviewRecord,
  ReviewActionState,
  ReviewImageInput,
} from "@/modules/reviews/types";

const initialState: ReviewActionState = { status: "idle" };

export function ReviewForm({
  productId,
  productSlug,
  defaultName,
  existing,
}: Readonly<{
  productId: string;
  productSlug: string;
  defaultName: string;
  existing: CustomerReviewRecord | null;
}>) {
  const action = submitReviewAction.bind(null, productId, productSlug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const [images, setImages] = useState<ReviewImageInput[]>(
    existing?.images.map((image) => ({
      fileId: image.fileId,
      name: image.name,
      url: image.url,
      ...(image.thumbnailUrl ? { thumbnailUrl: image.thumbnailUrl } : {}),
      filePath: image.filePath,
      ...(image.mimeType ? { mimeType: image.mimeType } : {}),
      ...(image.sizeBytes ? { sizeBytes: image.sizeBytes } : {}),
    })) ?? [],
  );
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const trackedSuccess = useRef(false);

  useEffect(() => {
    if (state.status === "success" && !trackedSuccess.current) {
      trackedSuccess.current = true;
      trackAnalyticsEvent("REVIEW_SUBMITTED", { productId });
    }
  }, [productId, state.status]);

  async function upload(file: File) {
    if (images.length >= REVIEW_MAX_IMAGES) {
      setUploadError(`You can upload up to ${REVIEW_MAX_IMAGES} images.`);
      return;
    }
    setUploadError("");
    setUploading(true);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("productId", productId);
      const response = await fetch("/api/reviews/image-upload", { method: "POST", body });
      const result = (await response.json()) as ReviewImageInput & { error?: string };
      if (!response.ok || result.error) throw new Error(result.error ?? "Upload failed.");
      setImages((current) => [...current, result]);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "The image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form action={formAction} className="space-y-5 rounded-2xl border border-black/15 p-5 sm:p-7">
      <input type="hidden" name="imagesJson" value={JSON.stringify(images)} />
      {existing ? <input type="hidden" name="version" value={existing.version} /> : null}
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-black/45">
          {existing ? "Edit your review" : "Share your experience"}
        </p>
        <h3 className="mt-2 font-serif text-2xl">
          {existing ? "Update and resubmit" : "Write a review"}
        </h3>
        {existing ? (
          <p className="mt-2 text-xs leading-5 text-black/55">
            Saving changes sends the review back to pending approval. Current status:{" "}
            {existing.status.toLowerCase()}.
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Rating</legend>
        <div className="mt-2 flex flex-row-reverse justify-end gap-1">
          {[5, 4, 3, 2, 1].map((rating) => (
            <label
              key={rating}
              className="cursor-pointer text-3xl text-black/25 has-[:checked]:text-black hover:text-black"
            >
              <input
                className="peer sr-only"
                type="radio"
                name="rating"
                value={rating}
                defaultChecked={(existing?.rating ?? 5) === rating}
                required
              />
              <span aria-hidden="true">★</span>
              <span className="sr-only">{rating} stars</span>
            </label>
          ))}
        </div>
        {state.fieldErrors?.rating ? (
          <p data-field-error="true" role="alert" aria-live="polite">
            {state.fieldErrors.rating}
          </p>
        ) : null}
      </fieldset>

      <label className="block text-sm font-medium">
        Display name
        <input
          name="displayName"
          defaultValue={existing?.displayName ?? defaultName}
          maxLength={80}
          required
          className="mt-2 min-h-11 w-full border border-black/20 px-3 text-sm outline-none focus:border-black"
        />
        {state.fieldErrors?.displayName ? (
          <span data-field-error="true" role="alert" aria-live="polite">
            {state.fieldErrors.displayName}
          </span>
        ) : null}
      </label>
      <label className="block text-sm font-medium">
        Review title
        <input
          name="title"
          defaultValue={existing?.title ?? ""}
          maxLength={120}
          required
          className="mt-2 min-h-11 w-full border border-black/20 px-3 text-sm outline-none focus:border-black"
          placeholder="Beautifully made and comfortable"
        />
        {state.fieldErrors?.title ? (
          <span data-field-error="true" role="alert" aria-live="polite">
            {state.fieldErrors.title}
          </span>
        ) : null}
      </label>
      <label className="block text-sm font-medium">
        Review
        <textarea
          name="body"
          defaultValue={existing?.body ?? ""}
          minLength={20}
          maxLength={3000}
          required
          rows={6}
          className="mt-2 w-full border border-black/20 px-3 py-3 text-sm leading-6 outline-none focus:border-black"
          placeholder="Tell other customers about the finish, fit, packaging, and your overall experience."
        />
        {state.fieldErrors?.body ? (
          <span data-field-error="true" role="alert" aria-live="polite">
            {state.fieldErrors.body}
          </span>
        ) : null}
      </label>

      <div>
        <p className="text-sm font-medium">Photos (optional)</p>
        <p className="mt-1 text-xs text-black/50">
          JPEG, PNG, WebP, or AVIF. Maximum 4 MB each and {REVIEW_MAX_IMAGES} images.
        </p>
        {images.length ? (
          <div className="mt-3 flex flex-wrap gap-3">
            {images.map((image) => (
              <div
                key={image.fileId}
                className="relative size-24 overflow-hidden border border-black/15 bg-black/5"
              >
                {/* ImageKit hosts vary by account. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.thumbnailUrl ?? image.url}
                  alt="Review upload"
                  className="size-full object-cover"
                />
                <button
                  type="button"
                  onClick={() =>
                    setImages((current) => current.filter((item) => item.fileId !== image.fileId))
                  }
                  className="absolute right-1 top-1 grid size-7 place-items-center bg-white text-sm shadow"
                  aria-label="Remove image"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}
        {images.length < REVIEW_MAX_IMAGES ? (
          <label className="mt-3 inline-flex min-h-10 cursor-pointer items-center border border-black/20 px-4 text-xs font-semibold uppercase tracking-[0.12em] hover:bg-black hover:text-white">
            {uploading ? "Uploading…" : "Add photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.target.value = "";
              }}
            />
          </label>
        ) : null}
        {uploadError || state.fieldErrors?.images ? (
          <p data-field-error="true" role="alert" aria-live="polite">
            {uploadError || state.fieldErrors?.images}
          </p>
        ) : null}
      </div>

      {state.message ? (
        <p
          className={`text-sm ${state.status === "success" ? "text-green-800" : "text-red-700"}`}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      <button
        disabled={pending || uploading}
        className="store-button store-button-dark w-full justify-center disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pending ? "Submitting…" : existing ? "Update review" : "Submit for approval"}
      </button>
    </form>
  );
}
