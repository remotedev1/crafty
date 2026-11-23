"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ImageKitAsset, MediaListResponse } from "@/modules/media/types";

type AuthPayload = Readonly<{
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
}>;

type UploadPayload = Readonly<{
  fileId: string;
  name: string;
  url: string;
  thumbnailUrl?: string;
  filePath: string;
  fileType?: string;
  width?: number;
  height?: number;
  size?: number;
  tags?: string[];
}>;

function sizeLabel(size: number | undefined): string {
  if (!size) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function MediaLibrary() {
  const [assets, setAssets] = useState<readonly ImageKitAsset[]>([]);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("/crafty");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/media?folder=${encodeURIComponent(folder)}`, {
        cache: "no-store",
      });
      const body = (await response.json()) as MediaListResponse;
      if (!response.ok) throw new Error(body.message ?? "Unable to load ImageKit assets.");
      setAssets(body.assets);
      if (!body.configured) setMessage(body.message ?? "ImageKit is not configured.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load media.");
    } finally {
      setLoading(false);
    }
  }, [folder]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return assets;
    return assets.filter((asset) =>
      `${asset.name} ${asset.filePath} ${(asset.tags ?? []).join(" ")}`
        .toLowerCase()
        .includes(needle),
    );
  }, [assets, query]);

  async function synchronize(asset: UploadPayload) {
    const response = await fetch("/api/admin/media", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(asset),
    });
    if (!response.ok)
      throw new Error("The asset uploaded but could not be synchronized with Crafty.");
  }

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setMessage(null);
    try {
      if (files.length > 20) throw new Error("Upload no more than 20 files at once.");
      for (const file of Array.from(files)) {
        if (file.size > 15 * 1024 * 1024) throw new Error(`${file.name} is larger than 15 MB.`);
        const authResponse = await fetch("/api/imagekit/auth", { cache: "no-store" });
        const auth = (await authResponse.json()) as AuthPayload & { error?: string };
        if (!authResponse.ok) throw new Error(auth.error ?? "ImageKit authentication failed.");
        const data = new FormData();
        data.set("file", file);
        data.set("fileName", file.name);
        data.set("publicKey", auth.publicKey);
        data.set("signature", auth.signature);
        data.set("expire", String(auth.expire));
        data.set("token", auth.token);
        data.set("folder", folder);
        data.set("useUniqueFileName", "true");
        data.set("tags", "crafty,media-library");
        const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
          method: "POST",
          body: data,
        });
        const uploaded = (await response.json()) as UploadPayload & { message?: string };
        if (!response.ok) throw new Error(uploaded.message ?? `Upload failed for ${file.name}.`);
        await synchronize(uploaded);
      }
      setMessage(
        `${files.length} asset${files.length === 1 ? "" : "s"} uploaded and synchronized.`,
      );
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The upload failed.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function remove(asset: ImageKitAsset) {
    if (!window.confirm(`Permanently delete ${asset.name} from ImageKit? This cannot be undone.`))
      return;
    setMessage(null);
    const response = await fetch(`/api/admin/media/${encodeURIComponent(asset.fileId)}`, {
      method: "DELETE",
    });
    const body = (await response.json()) as { message?: string };
    if (!response.ok) {
      setMessage(body.message ?? "The asset could not be deleted.");
      return;
    }
    setMessage(body.message ?? "Asset deleted.");
    await load();
  }

  async function copy(value: string, label: string) {
    await navigator.clipboard.writeText(value);
    setMessage(`${label} copied.`);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border bg-surface p-5 shadow-card">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
          <label className="text-sm font-semibold">
            Search loaded assets
            <input
              className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3 text-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Name, path, or tag"
            />
          </label>
          <label className="text-sm font-semibold">
            ImageKit folder
            <input
              className="mt-2 min-h-11 w-full rounded-xl border bg-background px-3 text-sm"
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
              placeholder="/crafty"
            />
          </label>
          <button
            type="button"
            onClick={() => void load()}
            className="min-h-11 rounded-xl border bg-background px-5 text-sm font-bold"
          >
            Refresh
          </button>
          <label className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">
            {uploading ? "Uploading…" : "Upload files"}
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/*,video/*,.pdf"
              disabled={uploading}
              onChange={(event) => void uploadFiles(event.target.files)}
              className="sr-only"
            />
          </label>
        </div>
        {message ? (
          <p role="status" className="mt-4 rounded-xl bg-surface-muted px-4 py-3 text-sm">
            {message}
          </p>
        ) : null}
      </section>

      {loading ? (
        <div className="rounded-3xl border bg-surface p-10 text-center text-sm text-muted-foreground">
          Loading ImageKit assets…
        </div>
      ) : null}
      {!loading && !visible.length ? (
        <div className="rounded-3xl border bg-surface p-10 text-center text-sm text-muted-foreground">
          No assets were found in this folder.
        </div>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {visible.map((asset) => (
          <article
            key={asset.fileId}
            className="overflow-hidden rounded-3xl border bg-surface shadow-card"
          >
            <div className="aspect-[4/3] bg-surface-muted">
              {asset.fileType === "image" ||
              asset.mime?.startsWith("image/") ||
              asset.url.match(/\.(jpg|jpeg|png|webp|avif|gif)(\?|$)/i) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={asset.thumbnailUrl ?? asset.url}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center text-sm font-bold uppercase text-muted-foreground">
                  {asset.fileType ?? "file"}
                </div>
              )}
            </div>
            <div className="space-y-3 p-4">
              <div>
                <h2 className="truncate text-sm font-bold" title={asset.name}>
                  {asset.name}
                </h2>
                <p className="mt-1 truncate text-xs text-muted-foreground" title={asset.filePath}>
                  {asset.filePath}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span>{sizeLabel(asset.size)}</span>
                {asset.width && asset.height ? (
                  <span>
                    {asset.width}×{asset.height}
                  </span>
                ) : null}
                <span>{asset.synced ? "Synced" : "Remote only"}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void copy(asset.url, "URL")}
                  className="min-h-9 rounded-lg border text-xs font-bold"
                >
                  Copy URL
                </button>
                <button
                  type="button"
                  onClick={() => void copy(asset.fileId, "File ID")}
                  className="min-h-9 rounded-lg border text-xs font-bold"
                >
                  Copy file ID
                </button>
                <a
                  href={asset.url}
                  target="_blank"
                  rel="noreferrer"
                  className="grid min-h-9 place-items-center rounded-lg border text-xs font-bold"
                >
                  Open
                </a>
                <button
                  type="button"
                  onClick={() => void remove(asset)}
                  className="min-h-9 rounded-lg border border-danger/30 text-xs font-bold text-danger"
                >
                  Delete
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
