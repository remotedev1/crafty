import { spawn } from "node:child_process";
import path from "node:path";

const playwrightBin = path.resolve("node_modules/@playwright/test/cli.js");
const args = [
  playwrightBin,
  "test",
  "tests/e2e/specs/business",
  "--project=chromium",
  ...process.argv.slice(2),
];
const child = spawn(process.execPath, args, {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PLAYWRIGHT_BUSINESS_E2E: "1",
    PAYMENT_DUMMY_ENABLED: "1",
    PAYMENT_DUMMY_SECRET: process.env.PAYMENT_DUMMY_SECRET ?? "crafty-e2e-dummy-secret-32-chars",
    PAYMENT_DUMMY_OUTCOME: "COMPLETED",
    PAYMENT_DUMMY_REFUND_OUTCOME: "COMPLETED",
  },
  stdio: "inherit",
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
