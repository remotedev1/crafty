import type { Instrumentation } from "next";

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}

function requestIdFrom(
  headers: Readonly<Record<string, string | string[] | undefined>>,
): string | undefined {
  const value = headers["x-request-id"];
  return Array.isArray(value) ? value[0] : value;
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const requestId = requestIdFrom(request.headers);
  const route = request.path.split("?", 1)[0] ?? request.path;
  const release = process.env.CRAFTY_RELEASE ?? process.env.GITHUB_SHA;

  if (process.env.NEXT_RUNTIME !== "nodejs") {
    console.error(
      JSON.stringify({
        level: "error",
        message: "Unhandled Next.js request error",
        timestamp: new Date().toISOString(),
        requestId,
        route,
        method: request.method,
        routeType: context.routeType,
        routerKind: context.routerKind,
        digest: error instanceof Error && "digest" in error ? String(error.digest) : undefined,
      }),
    );
    return;
  }

  const [{ captureError }, { logger }] = await Promise.all([
    import("@/lib/black-box/server"),
    import("@/lib/logger"),
  ]);

  const correlationId = await captureError({
    error,
    source: "SERVER",
    severity: "ERROR",
    route,
    method: request.method,
    operation: `next.${context.routeType}`,
    ...(requestId ? { requestId } : {}),
    ...(release ? { release } : {}),
    metadata: {
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
      renderSource: context.renderSource,
      revalidateReason: context.revalidateReason ?? null,
      digest: error instanceof Error && "digest" in error ? String(error.digest) : null,
    },
  });

  logger.error("Unhandled Next.js request error", {
    correlationId,
    requestId,
    route,
    method: request.method,
    routeType: context.routeType,
    routerKind: context.routerKind,
  });
};