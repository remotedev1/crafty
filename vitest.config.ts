import nextEnv from "@next/env";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const isDatabaseIntegrationRun = process.env.RUN_DB_INTEGRATION_TESTS === "true";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    globals: false,
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    exclude: ["tests/e2e/**", "node_modules/**", ".next/**"],
    setupFiles: ["./tests/setup/vitest.setup.ts"],
    testTimeout: isDatabaseIntegrationRun ? 60_000 : 10_000,
    hookTimeout: isDatabaseIntegrationRun ? 60_000 : 20_000,
    // Integration suites intentionally create their own Promise.all contention inside a
    // test. Running separate DB-mutating files in parallel against the same demo database
    // creates artificial cross-suite locks, cleanup races, and document-sequence conflicts.
    // Keep files serial for DB integration runs while preserving Vitest parallelism for unit tests.
    fileParallelism: !isDatabaseIntegrationRun,
    ...(isDatabaseIntegrationRun ? { maxWorkers: 1, minWorkers: 1 } : {}),
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html", "lcov"],
      reportsDirectory: "coverage",
      include: ["src/lib/**/*.ts", "src/modules/**/*.ts"],
      exclude: [
        "src/**/*.d.ts",
        "src/**/index.ts",
        // Database and framework orchestration require integration tests. These
        // filenames are directory segments, not suffixes (the old globs never matched).
        "src/**/repository.ts",
        "src/**/actions.ts",
        "src/**/action.ts",
        "src/**/service.ts",
        "src/**/*-service.ts",
        // Runtime adapters are covered by auth/API/E2E or provider contract tests,
        // rather than the pure-business-logic unit coverage gate.
        "src/lib/auth-client.ts",
        "src/lib/auth.ts",
        "src/lib/db.ts",
        "src/lib/email.ts",
        "src/lib/logger.ts",
        "src/lib/black-box/server.ts",
        "src/modules/analytics/client.ts",
        "src/modules/auth/access.ts",
        "src/modules/auth/bootstrap.ts",
        "src/modules/media/imagekit.ts",
        "src/modules/storefront/demo.ts",
        "src/**/*.tsx",
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 65,
        statements: 70,
      },
    },
  },
});
