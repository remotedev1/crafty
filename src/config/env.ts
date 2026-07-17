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

  if (Boolean(googleClientId) !== Boolean(googleClientSecret)) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together");
  }

  if (Boolean(imageKitPublicKey) !== Boolean(imageKitPrivateKey)) {
    throw new Error("IMAGEKIT_PUBLIC_KEY and IMAGEKIT_PRIVATE_KEY must be configured together");
  }

  const requireEmailVerification = parseBoolean(process.env.AUTH_REQUIRE_EMAIL_VERIFICATION, false);

  if (process.env.NODE_ENV === "production" && requireEmailVerification && !emailWebhookUrl) {
    throw new Error(
      "AUTH_EMAIL_WEBHOOK_URL is required in production when email verification is enabled",
    );
  }

  return {
    databaseUrl: requireValue("DATABASE_URL", process.env.DATABASE_URL),
    appUrl,
    authUrl: process.env.BETTER_AUTH_URL ?? appUrl,
    authSecret: requireValue("BETTER_AUTH_SECRET", process.env.BETTER_AUTH_SECRET),
    requireEmailVerification,
    emailFrom: process.env.AUTH_EMAIL_FROM ?? "Crafty <no-reply@localhost>",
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
