type ServerEnvironment = Readonly<{
  databaseUrl: string;
  appUrl: string;
  authUrl: string;
  authSecret: string;
  requireEmailVerification: boolean;
  googleClientId?: string;
  googleClientSecret?: string;
  emailWebhookUrl?: string;
  emailWebhookSecret?: string;
  emailFrom: string;
  imageKitPrivateKey?: string;
  imageKitPublicKey?: string;
  pgPoolMax: number;
  pgPoolMin: number;
  pgPoolIdleTimeoutMs: number;
  pgConnectionTimeoutMs: number;
  pgPoolMaxLifetimeSeconds: number;
  pgQueryTimeoutMs: number;
  pgStatementTimeoutMs: number;
  pgApplicationName: string;
  commerceCronSecret?: string;
  commerceReservationSweepIntervalSeconds: number;
}>;

type PublicEnvironment = Readonly<{
  appUrl: string;
  imageKitUrlEndpoint?: string;
  imageKitPublicKey?: string;
}>;

function requireValue(name: string, value: string | undefined): string {
  if (!value?.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function optionalValue(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

function parseInteger(
  name: string,
  value: string | undefined,
  fallback: number,
  options: Readonly<{ min?: number; max?: number }> = {},
): number {
  if (value === undefined || value.trim() === "") return fallback;
  if (!/^\d+$/.test(value.trim())) {
    throw new Error(`Expected ${name} to be a non-negative integer`);
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new Error(`Expected ${name} to be a safe integer`);
  if (options.min !== undefined && parsed < options.min) {
    throw new Error(`${name} must be at least ${options.min}`);
  }
  if (options.max !== undefined && parsed > options.max) {
    throw new Error(`${name} must be at most ${options.max}`);
  }
  return parsed;
}

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) {
    return fallback;
  }

  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  throw new Error(`Expected a boolean environment value, received: ${value}`);
}

export function getServerEnvironment(): ServerEnvironment {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const googleClientId = optionalValue(process.env.GOOGLE_CLIENT_ID);
  const googleClientSecret = optionalValue(process.env.GOOGLE_CLIENT_SECRET);
  const emailWebhookUrl = optionalValue(process.env.AUTH_EMAIL_WEBHOOK_URL);
  const emailWebhookSecret = optionalValue(process.env.AUTH_EMAIL_WEBHOOK_SECRET);
  const imageKitPublicKey = optionalValue(process.env.IMAGEKIT_PUBLIC_KEY);
  const imageKitPrivateKey = optionalValue(process.env.IMAGEKIT_PRIVATE_KEY);
  const commerceCronSecret = optionalValue(process.env.COMMERCE_CRON_SECRET);
  const authSecret = requireValue("BETTER_AUTH_SECRET", process.env.BETTER_AUTH_SECRET);

  if (authSecret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be at least 32 characters");
  }

  if (Boolean(googleClientId) !== Boolean(googleClientSecret)) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together");
  }

  if (Boolean(imageKitPublicKey) !== Boolean(imageKitPrivateKey)) {
    throw new Error("IMAGEKIT_PUBLIC_KEY and IMAGEKIT_PRIVATE_KEY must be configured together");
  }

  const requireEmailVerification = parseBoolean(process.env.AUTH_REQUIRE_EMAIL_VERIFICATION, false);

  const pgPoolMax = parseInteger("PG_POOL_MAX", process.env.PG_POOL_MAX, 10, { min: 1, max: 100 });
  const pgPoolMin = parseInteger("PG_POOL_MIN", process.env.PG_POOL_MIN, 0, {
    min: 0,
    max: pgPoolMax,
  });
  const pgPoolIdleTimeoutMs = parseInteger(
    "PG_POOL_IDLE_TIMEOUT_MS",
    process.env.PG_POOL_IDLE_TIMEOUT_MS,
    30_000,
    { min: 1_000, max: 600_000 },
  );
  const pgConnectionTimeoutMs = parseInteger(
    "PG_CONNECTION_TIMEOUT_MS",
    process.env.PG_CONNECTION_TIMEOUT_MS,
    5_000,
    { min: 250, max: 60_000 },
  );
  const pgPoolMaxLifetimeSeconds = parseInteger(
    "PG_POOL_MAX_LIFETIME_SECONDS",
    process.env.PG_POOL_MAX_LIFETIME_SECONDS,
    1_800,
    { min: 0, max: 86_400 },
  );
  const pgQueryTimeoutMs = parseInteger(
    "PG_QUERY_TIMEOUT_MS",
    process.env.PG_QUERY_TIMEOUT_MS,
    30_000,
    { min: 1_000, max: 300_000 },
  );
  const pgStatementTimeoutMs = parseInteger(
    "PG_STATEMENT_TIMEOUT_MS",
    process.env.PG_STATEMENT_TIMEOUT_MS,
    30_000,
    { min: 1_000, max: 300_000 },
  );
  const pgApplicationName = optionalValue(process.env.PG_APPLICATION_NAME) ?? "crafty-web";
  const commerceReservationSweepIntervalSeconds = parseInteger(
    "COMMERCE_RESERVATION_SWEEP_INTERVAL_SECONDS",
    process.env.COMMERCE_RESERVATION_SWEEP_INTERVAL_SECONDS,
    60,
    { min: 15, max: 3600 },
  );

  if (process.env.NODE_ENV === "production" && requireEmailVerification && !emailWebhookUrl) {
    throw new Error(
      "AUTH_EMAIL_WEBHOOK_URL is required in production when email verification is enabled",
    );
  }

  if (process.env.NODE_ENV === "production" && !commerceCronSecret) {
    throw new Error("COMMERCE_CRON_SECRET is required in production");
  }

  return {
    databaseUrl: requireValue("DATABASE_URL", process.env.DATABASE_URL),
    appUrl,
    authUrl: process.env.BETTER_AUTH_URL ?? appUrl,
    authSecret,
    requireEmailVerification,
    emailFrom: process.env.AUTH_EMAIL_FROM ?? "Crafty <no-reply@localhost>",
    pgPoolMax,
    pgPoolMin,
    pgPoolIdleTimeoutMs,
    pgConnectionTimeoutMs,
    pgPoolMaxLifetimeSeconds,
    pgQueryTimeoutMs,
    pgStatementTimeoutMs,
    pgApplicationName,
    commerceReservationSweepIntervalSeconds,
    ...(commerceCronSecret ? { commerceCronSecret } : {}),
    ...(googleClientId ? { googleClientId } : {}),
    ...(googleClientSecret ? { googleClientSecret } : {}),
    ...(emailWebhookUrl ? { emailWebhookUrl } : {}),
    ...(emailWebhookSecret ? { emailWebhookSecret } : {}),
    ...(imageKitPrivateKey ? { imageKitPrivateKey } : {}),
    ...(imageKitPublicKey ? { imageKitPublicKey } : {}),
  };
}

export function getPublicEnvironment(): PublicEnvironment {
  return {
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    ...(process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
      ? { imageKitUrlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT }
      : {}),
    ...(process.env.IMAGEKIT_PUBLIC_KEY
      ? { imageKitPublicKey: process.env.IMAGEKIT_PUBLIC_KEY }
      : {}),
  };
}
