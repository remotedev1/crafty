import { spawn } from "node:child_process";
import path from "node:path";

const vitestBin = path.resolve("node_modules/vitest/vitest.mjs");
const args = process.argv.slice(2);
const targets = args.length ? args : ["tests/integration"];
const child = spawn(process.execPath, [vitestBin, "run", "--no-file-parallelism", "--maxWorkers=1", ...targets], {
  cwd: process.cwd(),
  env: { ...process.env, RUN_DB_INTEGRATION_TESTS: "true" },
  stdio: "inherit",
});
child.on("error", (error) => {
  console.error("Unable to start DB integration tests.", error);
  process.exitCode = 1;
});
child.on("close", (code) => {
  process.exitCode = code ?? 1;
});
