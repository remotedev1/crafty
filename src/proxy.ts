import { type NextRequest, NextResponse } from "next/server";

const isProduction = process.env.NODE_ENV === "production";

function createNonce(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

function createContentSecurityPolicy(nonce: string): string {
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(isProduction ? [] : ["'unsafe-eval'"]),
  ];

  const connectSources = [
    "'self'",
    "https://api.imagekit.io",
    ...(isProduction ? ["https://api.phonepe.com"] : ["https://api-preprod.phonepe.com"]),
  ];

  const frameSources = isProduction
    ? ["https://mercury.phonepe.com"]
    : ["https://mercury-uat.phonepe.com"];

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob: https://ik.imagekit.io",
    "font-src 'self' data:",

    // Tailwind-generated styles are external, but React or component
    // libraries may still emit inline style attributes.
    // Tighten this later after testing style-src-attr 'none'.
    "style-src 'self' 'unsafe-inline'",

    `script-src ${scriptSources.join(" ")}`,
    `connect-src ${connectSources.join(" ")}`,
    `frame-src ${frameSources.join(" ")}`,

    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = createNonce();
  const contentSecurityPolicy = createContentSecurityPolicy(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-crafty-pathname", request.nextUrl.pathname);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set("Content-Security-Policy", contentSecurityPolicy);

  return response;
}

export const config = {
  matcher: [
    /*
     * Exclude static files, optimized images, metadata files,
     * and API routes that do not return HTML.
     */
    {
      source:
        "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
      missing: [
        {
          type: "header",
          key: "next-router-prefetch",
        },
        {
          type: "header",
          key: "purpose",
          value: "prefetch",
        },
      ],
    },
  ],
};
