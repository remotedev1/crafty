import { captureError } from "@/lib/black-box/server";
import { logger } from "@/lib/logger";
import { markRuntimeDraining } from "@/lib/runtime-state";

const registrationKey = Symbol.for("crafty.node-error-handlers.registered");

type InstrumentationGlobal = typeof globalThis & {
  [registrationKey]?: boolean;
};

const instrumentationGlobal = globalThis as InstrumentationGlobal;

if (!instrumentationGlobal[registrationKey]) {
  instrumentationGlobal[registrationKey] = true;

  process.on("unhandledRejection", (reason) => {
    void captureError({
      error: reason,
      source: "SERVER",
      severity: "CRITICAL",
      operation: "process.unhandledRejection",
    });
  });

  process.on("uncaughtExceptionMonitor", (error: Error) => {
    void captureError({
      error,
      source: "SERVER",
      severity: "CRITICAL",
      operation: "process.uncaughtExceptionMonitor",
    });
  });

  const beginDrain = (signal: NodeJS.Signals) => {
    markRuntimeDraining();
    logger.info("Runtime draining", { signal });
  };

  // Next.js owns the actual SIGTERM/SIGINT shutdown. This listener only flips readiness to 503
  // so an orchestrator can stop routing new work while Next finishes in-flight requests.
  process.on("SIGTERM", () => beginDrain("SIGTERM"));
  process.on("SIGINT", () => beginDrain("SIGINT"));
}
