/** Pure event input validation. Shared by server actions and unit tests. */
export const MAX_EVENT_IMAGES = 12;

export type EventGalleryImage = Readonly<{ src: string; alt: string }>;

function validateImageSource(value: string): boolean {
  if (value.length > 2048 || !value || value.startsWith("//") || value.includes("\\")) return false;
  if (value.startsWith("/")) return !/[\s<>]/.test(value);
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

export function parseEventGallery(value: string): EventGalleryImage[] {
  if (value.length > 26000) throw new Error("Event gallery data is too large");
  let raw: unknown;
  try { raw = JSON.parse(value || "[]"); }
  catch { throw new Error("Invalid event image data"); }
  if (!Array.isArray(raw) || raw.length > MAX_EVENT_IMAGES)
    throw new Error(`Maximum ${MAX_EVENT_IMAGES} images per event`);
  const seen = new Set<string>();
  return raw.map((item: unknown, index) => {
    if (typeof item !== "object" || item === null || !("src" in item) || !("alt" in item))
      throw new Error(`Invalid image ${index + 1}`);
    const src = typeof item.src === "string" ? item.src.trim() : "";
    const alt = typeof item.alt === "string" ? item.alt.trim() : "";
    if (!validateImageSource(src)) throw new Error(`Image ${index + 1} must be a local path or HTTPS URL`);
    if (!alt || alt.length > 180) throw new Error(`Image ${index + 1} needs a description (max 180 characters)`);
    if (seen.has(src)) throw new Error("Duplicate event images are not allowed");
    seen.add(src);
    return { src, alt };
  });
}

export function parseEventDate(value: string): Date | null {
  if (!value) return null;
  const date = new Date(/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value : `${value}Z`);
  if (Number.isNaN(date.valueOf())) throw new Error("Invalid event date");
  return date;
}

export function validateEventMapUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password ||
        !["google.com", "maps.google.com", "www.google.com", "maps.app.goo.gl"].includes(url.hostname))
      throw new Error();
    return url.href;
  } catch { throw new Error("Use a valid HTTPS Google Maps URL"); }
}
