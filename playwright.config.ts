import dotenv from "dotenv";
import { defineConfig, devices } from "@playwright/test";
import type { PlaywrightTestConfig } from "@playwright/test";
import "dotenv/config";

// Load local E2E credentials and configuration.
// Existing terminal/CI variables remain higher priority.
dotenv.config({
  path: ".env",
  override: false,
});

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
const businessE2E = process.env.PLAYWRIGHT_BUSINESS_E2E === "1";

const config: PlaywrightTestConfig = {
  testDir: "./tests/e2e/specs",

  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,

  workers: process.env.CI ? 2 : 1,

  timeout: 30_000,

  expect: {
    timeout: 8_000,
  },

  reporter: process.env.CRAFTY_LIVE_TEST_STATUS_PATH
    ? [["line"], ["./scripts/live-playwright-reporter.mjs"]]
    : process.env.CI
      ? [
          ["line"],
          ["html", { open: "never" }],
          [
            "junit",
            {
              outputFile: "test-results/e2e.xml",
            },
          ],
        ]
      : [["list"], ["html", { open: "never" }]],

  use: {
    baseURL,

    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",

    actionTimeout: 10_000,
    navigationTimeout: 30_000,
  },

  outputDir: "test-results/playwright",

  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
      },
    },
    {
      name: "webkit",
      use: {
        ...devices["Desktop Safari"],
      },
    },
    {
      name: "mobile-chrome",
      use: {
        ...devices["Pixel 7"],
      },
    },
  ],
};

if (process.env.PLAYWRIGHT_SKIP_WEBSERVER !== "1") {
  config.webServer = {
    command: businessE2E ? "npm run dev" : "npm run build && npm run start",
    url: baseURL,

    // Always start the build created for this test run.
    reuseExistingServer: false,

    timeout: 180_000,
    stdout: "pipe",
    stderr: "pipe",

    env: {
      ...process.env,

      ...(businessE2E ? {} : { NODE_ENV: "production" }),
      ...(businessE2E
        ? {
            PAYMENT_DUMMY_ENABLED: "1",
            PAYMENT_DUMMY_SECRET:
              process.env.PAYMENT_DUMMY_SECRET ?? "crafty-e2e-dummy-secret-32-chars",
            PAYMENT_DUMMY_OUTCOME: "COMPLETED",
            PAYMENT_DUMMY_REFUND_OUTCOME: "COMPLETED",
          }
        : {}),

      NEXT_PUBLIC_APP_URL: baseURL,
      APP_URL: baseURL,
      BETTER_AUTH_URL: baseURL,
    },
  };
}

export default defineConfig(config);
