type LogContext = Readonly<Record<string, unknown>>;

function normalizeContext(context: unknown): LogContext | undefined {
  if (context === undefined) {
    return undefined;
  }

  if (context instanceof Error) {
    return {
      name: context.name,
      message: context.message,
      stack: context.stack,
    };
  }

  if (typeof context === "object" && context !== null) {
    return context as LogContext;
  }

  return { value: context };
}

function write(level: "info" | "warn" | "error", message: string, context?: LogContext) {
  const payload = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(context ? { context } : {}),
  };

  const serialized = JSON.stringify(payload);

  if (level === "error") {
    console.error(serialized);
    return;
  }

  if (level === "warn") {
    console.warn(serialized);
    return;
  }

  console.info(serialized);
}

export const logger = {
  info(message: string, context?: LogContext) {
    write("info", message, context);
  },
  warn(message: string, context?: LogContext) {
    write("warn", message, context);
  },
  error(message: string, context?: unknown) {
    write("error", message, normalizeContext(context));
  },
} as const;
