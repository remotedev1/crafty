import { captureError } from "@/lib/black-box/server";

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
}
