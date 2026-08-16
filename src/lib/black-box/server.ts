import "server-only";

import { createHash, randomUUID } from "node:crypto";

import type { Prisma } from "@/generated/prisma/client";
import type { ErrorSeverity, ErrorSource } from "@/generated/prisma/enums";
import { redactText, redactValue } from "@/lib/black-box/redact";
import { prisma } from "@/lib/db";

type CaptureInput = Readonly<{
  error: unknown;
  source: ErrorSource;
  severity?: ErrorSeverity;
  route?: string;
  method?: string;
  operation?: string;
  component?: string;
  userId?: string;
  sessionId?: string;
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  release?: string;
  metadata?: Record<string, unknown>;
}>;

type NormalizedError = Readonly<{
  name: string;
  message: string;
  stack?: string;
}>;

function normalize(error: unknown): NormalizedError {
  if (error instanceof Error) {
    return {
      name: error.name || "Error",
      message: redactText(error.message || "Unknown error", 4000),
      ...(error.stack ? { stack: redactText(error.stack, 16000) } : {}),
    };
  }

  if (typeof error === "string") {
    return {
      name: "Error",
      message: redactText(error, 4000),
    };
  }

  const redacted = redactValue(error);
  const serialized = JSON.stringify(redacted);

  return {
    name: "UnknownError",
    message: redactText(serialized ?? "Unknown error", 4000),
  };
}

function fingerprintOf(input: CaptureInput, name: string, message: string): string {
  const normalizedMessage = message
    .replace(/\b[0-9a-f]{8,}\b/gi, "<id>")
    .replace(/\b\d+\b/g, "<n>")
    .slice(0, 1000);

  return createHash("sha256")
    .update(
      [input.source, input.operation ?? "", input.route ?? "", name, normalizedMessage].join("|"),
    )
    .digest("hex")
    .slice(0, 40);
}

export async function captureError(input: CaptureInput): Promise<string> {
  const correlationId = randomUUID();

  try {
    const now = new Date();
    const normalized = normalize(input.error);
    const message = normalized.message;
    const stack = normalized.stack ?? null;

    const fingerprint = fingerprintOf(input, normalized.name, message);

    const existing = await prisma.errorEvent.findFirst({
      where: {
        fingerprint,
        status: {
          in: ["OPEN", "INVESTIGATING"],
        },
      },
      orderBy: {
        lastSeenAt: "desc",
      },
      select: {
        id: true,
      },
    });

    const common: Prisma.ErrorEventUncheckedCreateInput = {
      fingerprint,
      correlationId,
      source: input.source,
      severity: input.severity ?? "ERROR",
      message,
      stack,
      metadata: redactValue(input.metadata ?? {}) as Prisma.InputJsonValue,
      environment: process.env.NODE_ENV ?? "development",
      occurrences: 1,
      firstSeenAt: now,
      lastSeenAt: now,

      ...(input.route !== undefined ? { route: input.route } : {}),
      ...(input.method !== undefined ? { method: input.method } : {}),
      ...(input.operation !== undefined ? { operation: input.operation } : {}),
      ...(input.component !== undefined ? { component: input.component } : {}),
      ...(input.userId !== undefined ? { userId: input.userId } : {}),
      ...(input.sessionId !== undefined ? { sessionId: input.sessionId } : {}),
      ...(input.ipAddress !== undefined ? { ipAddress: input.ipAddress } : {}),
      ...(input.userAgent !== undefined ? { userAgent: input.userAgent } : {}),
      ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
      ...(input.release !== undefined ? { release: input.release } : {}),
    };

    if (existing) {
      const updateData: Prisma.ErrorEventUncheckedUpdateInput = {
        fingerprint,
        correlationId,
        source: input.source,
        severity: input.severity ?? "ERROR",
        message,
        stack,
        metadata: redactValue(input.metadata ?? {}) as Prisma.InputJsonValue,
        environment: process.env.NODE_ENV ?? "development",
        occurrences: {
          increment: 1,
        },
        lastSeenAt: now,

        ...(input.route !== undefined ? { route: input.route } : {}),
        ...(input.method !== undefined ? { method: input.method } : {}),
        ...(input.operation !== undefined ? { operation: input.operation } : {}),
        ...(input.component !== undefined ? { component: input.component } : {}),
        ...(input.userId !== undefined ? { userId: input.userId } : {}),
        ...(input.sessionId !== undefined ? { sessionId: input.sessionId } : {}),
        ...(input.ipAddress !== undefined ? { ipAddress: input.ipAddress } : {}),
        ...(input.userAgent !== undefined ? { userAgent: input.userAgent } : {}),
        ...(input.requestId !== undefined ? { requestId: input.requestId } : {}),
        ...(input.release !== undefined ? { release: input.release } : {}),
      };

      await prisma.errorEvent.update({
        where: {
          id: existing.id,
        },
        data: updateData,
      });
    } else {
      await prisma.errorEvent.create({
        data: common,
      });
    }
  } catch (storageError) {
    console.error(
      JSON.stringify({
        level: "error",
        message: "Black-box persistence failed",
        correlationId,
        original: redactValue(normalize(input.error)),
        storage: redactValue(normalize(storageError)),
        timestamp: new Date().toISOString(),
      }),
    );
  }

  return correlationId;
}

export async function withErrorCapture<T>(
  operation: string,
  source: ErrorSource,
  run: () => Promise<T>,
  context: Omit<CaptureInput, "error" | "operation" | "source"> = {},
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    await captureError({
      ...context,
      error,
      operation,
      source,
    });

    throw error;
  }
}
