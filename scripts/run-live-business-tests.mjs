import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const suites = {
  inventory: "tests/integration/business/inventory.integration.test.ts",
  "inventory-part3": [
    "tests/integration/business/inventory.integration.test.ts",
    "tests/integration/business/inventory-ledger.integration.test.ts",
    "tests/integration/business/inventory-stress.integration.test.ts",
    "tests/integration/business/concurrency-stock.integration.test.ts",
  ],
  sales: "tests/integration/business/sales.integration.test.ts",
  "sales-part4": [
    "tests/integration/business/sales.integration.test.ts",
    "tests/integration/business/sales-multiline.integration.test.ts",
    "tests/integration/business/sales-rollback-idempotency.integration.test.ts",
    "tests/integration/business/sales-reservation-concurrency.integration.test.ts",
  ],
  checkout: "tests/integration/business/commerce-checkout.integration.test.ts",
  "checkout-part5": "tests/integration/business/commerce-checkout.integration.test.ts",
  payments: "tests/integration/business/payments.integration.test.ts",
  "payments-part6": "tests/integration/business/payments.integration.test.ts",
  "returns-part7": "tests/integration/business/returns-refunds.integration.test.ts",
  "concurrency-part8": [
    "tests/integration/business/part8-cross-domain-concurrency.integration.test.ts",
    "tests/integration/business/part8-stress-chaos.integration.test.ts",
  ],
  "supporting-part9": [
    "tests/integration/business/part9-imports.integration.test.ts",
    "tests/integration/business/part9-engagement.integration.test.ts",
    "tests/integration/business/part9-settings-seo.integration.test.ts",
    "tests/integration/business/part9-reports-analytics.integration.test.ts",
  ],
  "authorization-part10": [
    "tests/integration/business/part10-auth-governance.integration.test.ts",
    "tests/integration/business/part10-authorization-policy.integration.test.ts",
  ],
  "e2e-part11": "tests/e2e/specs/business",
  "concurrency-stock": "tests/integration/business/concurrency-stock.integration.test.ts",
  catalogue: "tests/integration/business/catalogue-*.integration.test.ts",
  business: "tests/integration/business",
};

const suite = process.argv[2] ?? "business";
const target = suites[suite];
if (!target) {
  console.error(`Unknown test suite: ${suite}`);
  process.exit(2);
}

const statusPath = path.resolve(
  process.env.CRAFTY_LIVE_TEST_STATUS_PATH ?? ".test-results/live-business-tests.json",
);
const logPath = path.resolve(
  process.env.CRAFTY_LIVE_TEST_LOG_PATH ?? ".test-results/live-business-tests.log",
);
fs.mkdirSync(path.dirname(statusPath), { recursive: true });
fs.mkdirSync(path.dirname(logPath), { recursive: true });
const runId = process.env.CRAFTY_LIVE_TEST_RUN_ID ?? `manual-${Date.now()}`;
const startedAt = new Date().toISOString();
fs.writeFileSync(logPath, "", "utf8");

function readStatus() {
  try {
    return JSON.parse(fs.readFileSync(statusPath, "utf8"));
  } catch {
    return {};
  }
}
function writeStatus(patch) {
  const previous = readStatus();
  const next = { ...previous, ...patch, updatedAt: new Date().toISOString() };
  fs.writeFileSync(`${statusPath}.tmp`, JSON.stringify(next, null, 2));
  fs.renameSync(`${statusPath}.tmp`, statusPath);
}
function appendLog(stream, chunk) {
  const text = chunk.toString();
  process[stream === "stderr" ? "stderr" : "stdout"].write(text);
  // Raw output is append-only and intentionally stored separately from the
  // structured JSON status. Vitest reporters and this runner are separate
  // processes; sharing one read/modify/write JSON file can lose log chunks.
  fs.appendFileSync(logPath, text, "utf8");
}

writeStatus({
  runId,
  suite,
  target,
  phase: "starting",
  startedAt,
  finishedAt: null,
  exitCode: null,
  logs: [],
  tests: [],
  summary: { total: 0, passed: 0, failed: 0, skipped: 0 },
});

const isE2E = suite === "e2e-part11";
const vitestBin = path.resolve("node_modules/vitest/vitest.mjs");
const playwrightBin = path.resolve("node_modules/@playwright/test/cli.js");
const targetArgs = Array.isArray(target) ? target : [target];
const commandArgs = isE2E
  ? [playwrightBin, "test", "tests/e2e/specs/business", "--project=chromium"]
  : [
      vitestBin,
      "run",
      ...targetArgs,
      "--reporter=default",
      "--reporter=./scripts/live-test-reporter.mjs",
    ];
const child = spawn(process.execPath, commandArgs, {
  cwd: process.cwd(),
  env: {
    ...process.env,
    RUN_DB_INTEGRATION_TESTS: "true",
    CRAFTY_LIVE_TEST_STATUS_PATH: statusPath,
    CRAFTY_LIVE_TEST_LOG_PATH: logPath,
    CRAFTY_LIVE_TEST_RUN_ID: runId,
    ...(isE2E
      ? {
          PLAYWRIGHT_BUSINESS_E2E: "1",
          PLAYWRIGHT_SKIP_WEBSERVER: "1",
          PAYMENT_DUMMY_ENABLED: "1",
          PAYMENT_DUMMY_SECRET:
            process.env.PAYMENT_DUMMY_SECRET ?? "crafty-e2e-dummy-secret-32-chars",
        }
      : {}),
  },
  stdio: ["ignore", "pipe", "pipe"],
});

writeStatus({ pid: child.pid, phase: "running" });
child.stdout.on("data", (chunk) => appendLog("stdout", chunk));
child.stderr.on("data", (chunk) => appendLog("stderr", chunk));
child.on("error", (error) => {
  appendLog("stderr", Buffer.from(`Runner error: ${error.message}\n`));
  writeStatus({ phase: "failed", finishedAt: new Date().toISOString(), exitCode: -1 });
});
child.on("close", (code) => {
  const current = readStatus();
  writeStatus({
    phase: code === 0 ? "passed" : "failed",
    finishedAt: new Date().toISOString(),
    exitCode: code,
    summary: current.summary ?? { total: 0, passed: 0, failed: code === 0 ? 0 : 1, skipped: 0 },
  });
  process.exitCode = code ?? 1;
});
