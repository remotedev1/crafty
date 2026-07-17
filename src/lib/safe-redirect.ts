export function getSafeRedirect(
  value: string | string[] | undefined,
  fallback = "/account",
): string {
  const candidate = Array.isArray(value) ? value[0] : value;

  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return fallback;
  }

  return candidate;
}
