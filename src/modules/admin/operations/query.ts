/** Safe, predictable URL parameters for admin operation listings. */
export function operationSearchValue(value: string | string[] | undefined, max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function operationPageValue(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return 1;
  const page = Number(value);
  return Number.isSafeInteger(page) && page <= 100_000 ? page : 1;
}

export function operationListingUrl(path: string, filters: Record<string, string>, page: number) {
  if (!/^\/admin\/[a-zA-Z0-9/-]+$/.test(path) || path.includes("//") || path.includes("/../") || path.includes("/./")) {
    throw new Error("Invalid operations list path");
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(key) && value && value !== "ALL") {
      params.set(key, value);
    }
  }
  if (page > 1 && Number.isSafeInteger(page)) params.set("page", String(page));
  return `${path}${params.size ? `?${params.toString()}` : ""}`;
}

/** Only allow returning to the exact admin listing that linked to a detail page. */
export function operationReturnHref(value: string | string[] | undefined, listPath: string) {
  if (typeof value !== "string" || value.length > 512 || !listPath.startsWith("/admin/")) return listPath;
  const [pathname, search, extra] = value.split("?");
  if (pathname !== listPath || extra !== undefined || !search) return listPath;
  const params = new URLSearchParams(search);
  const allowed = new Set(["q", "status", "type", "priority", "verified", "rating", "payment", "filter", "page"]);
  for (const [key, val] of params) {
    if (!allowed.has(key) || val.length > 120 || key === "page" && operationPageValue(val) === 1 && val !== "1") return listPath;
  }
  return `${listPath}?${params.toString()}`;
}
