/** Allow only the Products index as a return destination; never trust arbitrary redirects. */
export function safeProductListReturnTo(value: unknown): string {
  if (typeof value !== "string" || value.length > 1500 || !value.startsWith("/admin/products?")) {
    return "/admin/products";
  }
  const query = value.slice("/admin/products?".length);
  if (/[\r\n\\#]/.test(query) || query.startsWith("/") || query.includes("//")) {
    return "/admin/products";
  }
  const allowed = new Set(["q", "status", "category", "archived", "page", "sort"]);
  const params = new URLSearchParams(query);
  for (const name of params.keys()) if (!allowed.has(name)) return "/admin/products";
  return `/admin/products?${params.toString()}`;
}
