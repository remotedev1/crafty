type CspEnvironment = "production" | "development" | "test";

function normalizeOrigin(value: string, environment: CspEnvironment): string | null {
  try {
    const url = new URL(value.trim());
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (url.protocol === "https:") return url.origin;
    if (environment !== "production" && url.protocol === "http:") return url.origin;
  } catch {
    return null;
  }
  return null;
}

export function parseCspOriginList(
  value: string | undefined,
  environment: CspEnvironment,
): string[] {
  if (!value?.trim()) return [];
  return Array.from(
    new Set(
      value
        .split(",")
        .map((entry) => normalizeOrigin(entry, environment))
        .filter((entry): entry is string => Boolean(entry)),
    ),
  );
}

export function createContentSecurityPolicy(
  nonce: string,
  options?: Readonly<{
    environment?: CspEnvironment;
    extraImageOrigins?: string[];
    extraConnectOrigins?: string[];
    extraFrameOrigins?: string[];
  }>,
): string {
  const environment = options?.environment ??
    (process.env.NODE_ENV === "production" ? "production" : process.env.NODE_ENV === "test" ? "test" : "development");
  const production = environment === "production";

  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(production ? [] : ["'unsafe-eval'"]),
  ];

  const imageSources = [
    "'self'",
    "data:",
    "blob:",
    "https://ik.imagekit.io",
    "https://images.pexels.com",
    "https://images.unsplash.com",
    ...(options?.extraImageOrigins ?? []),
  ];

  const connectSources = [
    "'self'",
    "https://api.imagekit.io",
    "https://upload.imagekit.io",
    ...(options?.extraConnectOrigins ?? []),
  ];

  const frameSources = [
    ...(production ? ["https://mercury.phonepe.com"] : ["https://mercury-uat.phonepe.com"]),
    ...(options?.extraFrameOrigins ?? []),
  ];

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    `img-src ${imageSources.join(" ")}`,
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `script-src ${scriptSources.join(" ")}`,
    "script-src-attr 'none'",
    `connect-src ${connectSources.join(" ")}`,
    `frame-src ${frameSources.join(" ")}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self'",
    ...(production ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function cspOriginsFromEnvironment(environment: CspEnvironment) {
  return {
    extraImageOrigins: parseCspOriginList(process.env.CRAFTY_CSP_IMAGE_ORIGINS, environment),
    extraConnectOrigins: parseCspOriginList(process.env.CRAFTY_CSP_CONNECT_ORIGINS, environment),
    extraFrameOrigins: parseCspOriginList(process.env.CRAFTY_CSP_FRAME_ORIGINS, environment),
  } as const;
}
