"use client";

import { useState } from "react";
import type { ChangeEvent } from "react";

type EventImage = { src: string; alt: string };
type LibraryAsset = { fileId: string; name: string; url: string; thumbnailUrl: string };

type ImageKitAuth = { token: string; expire: number; signature: string; publicKey: string; error?: string };

const MAX_IMAGES = 12;
const EVENT_FOLDER = "/crafty/stall-events";

function readableError(error: unknown): string {
  return error instanceof Error ? error.message : "Unable to update the event gallery.";
}

function friendlyAlt(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 180) || "Jewellery stall photograph";
}

export function EventGalleryEditor({ initialImages, onUploadingChange }: Readonly<{ initialImages: EventImage[]; onUploadingChange?: (uploading: boolean) => void }>) {
  const [images, setImages] = useState<EventImage[]>(initialImages);
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [libraryOpen, setLibraryOpen] = useState(false);

  function append(image: EventImage) {
    if (images.length >= MAX_IMAGES) { setMessage("You can add a maximum of 12 images."); return; }
    if (images.some((item) => item.src === image.src)) { setMessage("This image is already in the gallery."); return; }
    setImages((current) => current.length < MAX_IMAGES && !current.some((item) => item.src === image.src) ? [...current, image] : current);
    setMessage("");
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((previous) => {
      const copy = [...previous];
      const moving = copy[index];
      const displaced = copy[target];
      if (!moving || !displaced) return previous;
      copy[index] = displaced;
      copy[target] = moving;
      return copy;
    });
  }

  async function loadLibrary() {
    setLibraryOpen(true);
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/stall-events/media", { cache: "no-store" });
      const payload = (await response.json()) as { assets?: LibraryAsset[]; message?: string };
      if (!response.ok) throw new Error(payload.message ?? "Unable to load images.");
      setAssets(payload.assets ?? []);
      if (payload.message) setMessage(payload.message);
    } catch (error) { setMessage(readableError(error)); }
    finally { setLoading(false); }
  }

  async function uploadFile(event: ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files?.length) return;
    setUploading(true);
    onUploadingChange?.(true);
    setMessage("");
    try {
      if (images.length + files.length > MAX_IMAGES) throw new Error("The gallery supports a maximum of 12 images.");
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) throw new Error("Please choose image files only.");
        if (file.size > 15 * 1024 * 1024) throw new Error(`${file.name} exceeds the 15 MB upload limit.`);
        const authResponse = await fetch("/api/imagekit/auth", { credentials: "same-origin", cache: "no-store" });
        const auth = (await authResponse.json()) as ImageKitAuth;
        if (!authResponse.ok) throw new Error(auth.error ?? "ImageKit authentication failed.");
        const data = new FormData();
        data.set("file", file);
        data.set("fileName", file.name);
        data.set("publicKey", auth.publicKey);
        data.set("signature", auth.signature);
        data.set("expire", String(auth.expire));
        data.set("token", auth.token);
        data.set("folder", EVENT_FOLDER);
        data.set("tags", "crafty,crafty-stall-event");
        data.set("useUniqueFileName", "true");
        const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", { method: "POST", body: data });
        const uploaded = (await response.json()) as { fileId?: string; message?: string };
        if (!response.ok || !uploaded.fileId) throw new Error(uploaded.message ?? `Upload failed: ${file.name}`);
        const syncResponse = await fetch("/api/admin/stall-events/media", {
          method: "POST", headers: { "content-type": "application/json" },
          credentials: "same-origin", body: JSON.stringify({ fileId: uploaded.fileId }),
        });
        const synced = (await syncResponse.json()) as { url?: string; message?: string };
        if (!syncResponse.ok || !synced.url) throw new Error(synced.message ?? "Upload succeeded but verification failed.");
        append({ src: synced.url, alt: friendlyAlt(file.name) });
      }
      setMessage("Images uploaded. Save the event to keep your changes.");
    } catch (error) { setMessage(readableError(error)); }
    finally { setUploading(false); onUploadingChange?.(false); event.target.value = ""; }
  }

  function addUrl() {
    const source = url.trim();
    if (!source || source.startsWith("//") || !(source.startsWith("/") || /^https:\/\//.test(source))) {
      setMessage("Enter a valid HTTPS URL or a local /storefront/... path."); return;
    }
    append({ src: source, alt: alt.trim() || "Stall event photograph" });
    setUrl(""); setAlt("");
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 lg:col-span-2" aria-label="Event image gallery">
      <input type="hidden" name="imagesJson" value={JSON.stringify(images)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-serif text-xl text-foreground">Event gallery</h3><p className="text-xs text-muted-foreground">First image becomes the event cover. Up to 12 photos, in display order.</p></div>
        <span className="text-xs font-semibold text-muted-foreground">{images.length} / {MAX_IMAGES} images</span>
      </div>
      {images.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {images.map((image, index) => <div key={`${image.src}-${index}`} className="overflow-hidden rounded-xl border border-border bg-surface">
          {/* eslint-disable-next-line @next/next/no-img-element -- administrator-selected media URLs. */}
          <img src={image.src} alt={image.alt} loading="lazy" className="aspect-[5/3] w-full object-cover" />
          <div className="space-y-2 p-3">
            <label className="grid gap-1 text-xs font-semibold">Image {index + 1} description
              <input aria-label={`Alternative text for image ${index + 1}`} value={image.alt} maxLength={180}
                onChange={(e) => setImages((old) => old.map((item, i) => i === index ? { ...item, alt: e.target.value } : item))}
                className="min-h-11 rounded-lg border border-border px-2 text-sm" />
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" disabled={index === 0} onClick={() => move(index, -1)} className="min-h-10 rounded-md border px-2 text-xs disabled:opacity-40" aria-label={`Move image ${index + 1} earlier`}>← Earlier</button>
              <button type="button" disabled={index === images.length - 1} onClick={() => move(index, 1)} className="min-h-10 rounded-md border px-2 text-xs disabled:opacity-40" aria-label={`Move image ${index + 1} later`}>Later →</button>
              <button type="button" onClick={() => setImages((old) => old.filter((_, i) => i !== index))} className="min-h-10 rounded-md border border-danger/40 px-2 text-xs text-danger">Remove</button>
            </div>
          </div>
        </div>)}
      </div> : <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">No images yet. Upload photos, choose from ImageKit, or add a URL below.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          {uploading ? "Uploading…" : "Upload images"}
          <input type="file" accept="image/*" multiple disabled={uploading || images.length >= MAX_IMAGES}
            onChange={(event) => { void uploadFile(event); }} className="sr-only" />
        </label>
        <button type="button" onClick={() => { void loadLibrary(); }} className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-semibold">Browse event library</button>
      </div>
      {libraryOpen && <div className="rounded-xl border bg-surface p-3">
        <div className="flex items-center justify-between gap-2"><h4 className="font-semibold">ImageKit event images</h4><button type="button" className="min-h-10 px-2 text-sm underline" onClick={() => setLibraryOpen(false)}>Close</button></div>
        {loading ? <p className="p-3 text-sm">Loading event media…</p> : assets.length === 0 ? <p className="p-3 text-sm text-muted-foreground">No images found in the event folder.</p> :
          <div className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 lg:grid-cols-5">
            {assets.map((asset) => <button type="button" key={asset.fileId}
              disabled={images.some((item) => item.src === asset.url) || images.length >= MAX_IMAGES}
              onClick={() => append({ src: asset.url, alt: friendlyAlt(asset.name) })}
              className="overflow-hidden rounded-lg border text-left disabled:opacity-40" aria-label={`Add ${asset.name} to event`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- ImageKit-managed media. */}
              <img src={asset.thumbnailUrl} alt="" className="aspect-square w-full object-cover" loading="lazy" />
              <span className="block truncate p-2 text-xs">{asset.name}</span>
            </button>)}
          </div>}
      </div>}
      <div className="grid gap-2 md:grid-cols-[2fr_1.5fr_auto] md:items-end">
        <label className="grid gap-1 text-xs font-semibold">Image URL or local path
          <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://… or /storefront/…" className="min-h-11 w-full rounded-lg border px-3 text-sm" />
        </label>
        <label className="grid gap-1 text-xs font-semibold">Image description (alt text)
          <input value={alt} onChange={(event) => setAlt(event.target.value)} placeholder="Gold jewellery on display" maxLength={180} className="min-h-11 w-full rounded-lg border px-3 text-sm" />
        </label>
        <button type="button" onClick={addUrl} disabled={images.length >= MAX_IMAGES} className="min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-40">Add image</button>
      </div>
      {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
    </section>
  );
}
