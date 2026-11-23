/**
 * Reject cross-origin browser mutations before processing user-controlled input.
 *
 * Trust sources, in order:
 * - the configured public application URL;
 * - the origin of the actual request URL (important for local/demo hosts and ports);
 * - forwarded host/protocol only when TRUST_PROXY=1.
 *
 * This keeps browser CSRF protection fail-closed while avoiding false rejections
 * when a demo app is opened through localhost/127.0.0.1/a LAN host that differs
 * from NEXT_PUBLIC_APP_URL.
 */
export function isSameOriginMutation(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (fetchSite && !["same-origin", "same-site", "none"].includes(fetchSite)) return false;

  const origin = request.headers.get("origin");
  if (!origin) return fetchSite === "same-origin" || fetchSite === "same-site";

  const normalizeOrigin = (value: string): string | null => {
    try {
      return new URL(value).origin.toLowerCase();
    } catch {
      return null;
    }
  };

  const suppliedOrigin = normalizeOrigin(origin);
  if (!suppliedOrigin) return false;

  const trustedOrigins = new Set<string>();

  const configured = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    const configuredOrigin = normalizeOrigin(configured);
    if (configuredOrigin) trustedOrigins.add(configuredOrigin);
  }

  const requestOrigin = normalizeOrigin(request.url);
  if (requestOrigin) trustedOrigins.add(requestOrigin);

  // Next.js standalone may build request.url from its bind address (for example
  // http://0.0.0.0:3000) even though the browser addressed localhost:3000.
  // The direct Host header is the browser-facing authority for the request and
  // is safe to consider here because it is not a proxy-forwarded header.
  const host = request.headers.get("host")?.trim();
  if (host) {
    try {
      const protocol = new URL(request.url).protocol;
      const hostOrigin = normalizeOrigin(`${protocol}//${host}`);
      if (hostOrigin) trustedOrigins.add(hostOrigin);
    } catch {
      // Malformed request URLs remain fail-closed in the final comparison.
    }
  }

  if (process.env.TRUST_PROXY === "1") {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (forwardedHost && (forwardedProto === "http" || forwardedProto === "https")) {
      const forwardedOrigin = normalizeOrigin(`${forwardedProto}://${forwardedHost}`);
      if (forwardedOrigin) trustedOrigins.add(forwardedOrigin);
    }
  }

  return trustedOrigins.has(suppliedOrigin);
}

export function getTrustedClientIp(request: Request): string | undefined {
  if (process.env.TRUST_PROXY !== "1") return undefined;
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
}
