"use client";

import { useEffect } from "react";

function serialize(error: unknown) {
  if (error instanceof Error)
    return { name: error.name, message: error.message, stack: error.stack };
  return { name: "ClientError", message: String(error) };
}

async function send(payload: Record<string, unknown>) {
  try {
    await fetch("/api/errors/capture", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    /* Never create a reporting loop. */
  }
}

export function ErrorBlackBox() {
  useEffect(() => {
    const onError = (event: ErrorEvent) =>
      void send({
        error: serialize(event.error ?? event.message),
        source: "CLIENT",
        route: location.pathname,
        component: "window.error",
        metadata: { filename: event.filename, line: event.lineno, column: event.colno },
      });
    const onRejection = (event: PromiseRejectionEvent) =>
      void send({
        error: serialize(event.reason),
        source: "CLIENT",
        route: location.pathname,
        component: "unhandledrejection",
      });
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
