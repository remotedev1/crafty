import { type NextRequest, NextResponse } from "next/server";

import { createContentSecurityPolicy, cspOriginsFromEnvironment } from "@/lib/security/csp";

const environment =
  process.env.NODE_ENV === "production" ? "production" : process.env.NODE_ENV === "test" ? "test" : "development";
const cspOrigins = cspOriginsFromEnvironment(environment);

function createNonce(): string {
  return crypto.randomUUID().replaceAll("-", "");
}

export function proxy(request: NextRequest) {
  const requestId = request.headers.get("x-request-id")?.trim() || crypto.randomUUID();
  const isApiRequest = request.nextUrl.pathname.startsWith("/api/");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);
  requestHeaders.set("x-crafty-pathname", request.nextUrl.pathname);

  if (!isApiRequest) {
    const nonce = createNonce();
    const contentSecurityPolicy = createContentSecurityPolicy(nonce, {
      environment,
      ...cspOrigins,
    });
    requestHeaders.set("x-nonce", nonce);
    requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);

    const response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    response.headers.set("Content-Security-Policy", contentSecurityPolicy);
    response.headers.set("x-request-id", requestId);
    return response;
  }

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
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
