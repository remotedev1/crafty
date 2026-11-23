import { afterEach, describe, expect, it } from "vitest";

import { getServerEnvironment } from "@/config/env";

const originalDatabaseUrl = process.env.DATABASE_URL;
const originalAuthSecret = process.env.BETTER_AUTH_SECRET;

afterEach(() => {
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;

  if (originalAuthSecret === undefined) delete process.env.BETTER_AUTH_SECRET;
  else process.env.BETTER_AUTH_SECRET = originalAuthSecret;
});

describe("server auth environment", () => {
  it("rejects Better Auth secrets shorter than 32 characters", () => {
    process.env.DATABASE_URL = "postgresql://localhost/crafty";
    process.env.BETTER_AUTH_SECRET = "x".repeat(31);

    expect(() => getServerEnvironment()).toThrow(
      "BETTER_AUTH_SECRET must be at least 32 characters",
    );
  });

  it("accepts a Better Auth secret with at least 32 characters", () => {
    const secret = "x".repeat(32);
    process.env.DATABASE_URL = "postgresql://localhost/crafty";
    process.env.BETTER_AUTH_SECRET = secret;

    expect(getServerEnvironment().authSecret).toBe(secret);
  });
});
