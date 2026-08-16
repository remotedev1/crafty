import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const statusPath = path.resolve(
  process.env.CRAFTY_LIVE_TEST_STATUS_PATH ?? ".test-results/live-business-tests.json",
);
const logPath = path.resolve(
  process.env.CRAFTY_LIVE_TEST_LOG_PATH ?? ".test-results/live-business-tests.log",
);
fs.mkdirSync(path.dirname(statusPath), { recursive: true });
fs.mkdirSync(path.dirname(logPath), { recursive: true });
const runId = process.env.CRAFTY_LIVE_TEST_RUN_ID ?? `part12-${Date.now()}`;
const startedAt = new Date().toISOString();
fs.writeFileSync(logPath, "", "utf8");

const phases = [
  [
    "preflight",
    "Schema, generated client, type and lint preflight",
    ["run", "verify:part12:preflight"],
  ],
  ["unit", "Business unit/regression tests", ["run", "test:business"]],
  ["integration", "All database business integration tests", ["run", "test:integration:business"]],
  [
    "integrity",
    "Final database integrity audit",
    ["run", "test:integration:final-integrity-part12"],
  ],
  ["e2e", "Playwright full-system E2E", ["run", "test:e2e:business-part11"]],
];

function readStatus() {
  try {
    return JSON.parse(fs.readFileSync(statusPath, "utf8"));
  } catch {
    return {};
  }
}
function writeStatus(patch) {
  const next = { ...readStatus(), ...patch, updatedAt: new Date().toISOString() };
  fs.writeFileSync(`${statusPath}.tmp`, JSON.stringify(next, null, 2));
  fs.renameSync(`${statusPath}.tmp`, statusPath);
}
function appendLog(text) {
  process.stdout.write(text);
  fs.appendFileSync(logPath, text, "utf8");
}
function phaseResults() {
  return phases.map(([id, name]) => ({ id, name, state: "queued", durationMs: null, errors: [] }));
}
function updatePhase(id, patch) {
  const current = readStatus();
  const tests = (current.tests ?? phaseResults()).map((entry) =>
    entry.id === id ? { ...entry, ...patch } : entry,
  );
  const summary = {
    total: tests.length,
    passed: tests.filter((entry) => entry.state === "pass").length,
    failed: tests.filter((entry) => entry.state === "fail").length,
    skipped: tests.filter((entry) => entry.state === "skip").length,
  };
  writeStatus({ tests, summary });
}
function runCommand(args) {
  return new Promise((resolve) => {
    const common = {
      cwd: process.cwd(),
      env: { ...process.env, RUN_DB_INTEGRATION_TESTS: "true", CRAFTY_LIVE_TEST_LOG_PATH: logPath },
      stdio: ["ignore", "pipe", "pipe"],
    };

    // Node 22 on Windows can throw EINVAL when spawning npm.cmd directly.
    // Route the static npm command through cmd.exe instead.
    const child =
      process.platform === "win32"
        ? spawn(
            process.env.ComSpec || "cmd.exe",
            ["/d", "/s", "/c", `npm ${args.join(" ")}`],
            common,
          )
        : spawn("npm", args, common);

    child.stdout.on("data", (chunk) => appendLog(chunk.toString()));
    child.stderr.on("data", (chunk) => appendLog(chunk.toString()));
    child.on("close", (code) => resolve(code ?? 1));
    child.on("error", (error) => {
      appendLog(`Runner error: ${error.message}\n`);
      resolve(1);
    });
  });
}

writeStatus({
  runId,
  suite: "certification-part12",
  phase: "running",
  startedAt,
  finishedAt: null,
  exitCode: null,
  logs: [],
  tests: phaseResults(),
  summary: { total: phases.length, passed: 0, failed: 0, skipped: 0 },
});

let exitCode = 0;
for (const [id, name, args] of phases) {
  const start = Date.now();
  appendLog(`\n=== Part 12 phase: ${name} ===\n`);
  updatePhase(id, { state: "running", durationMs: null, errors: [] });
  const code = await runCommand(args);
  if (code !== 0) {
    updatePhase(id, {
      state: "fail",
      durationMs: Date.now() - start,
      errors: [`Phase exited with code ${code}. See raw output for details.`],
    });
    exitCode = code;
    break;
  }
  updatePhase(id, { state: "pass", durationMs: Date.now() - start, errors: [] });
}

if (exitCode !== 0) {
  const current = readStatus();
  const tests = (current.tests ?? []).map((entry) =>
    entry.state === "queued" ? { ...entry, state: "skip" } : entry,
  );
  const summary = {
    total: tests.length,
    passed: tests.filter((x) => x.state === "pass").length,
    failed: tests.filter((x) => x.state === "fail").length,
    skipped: tests.filter((x) => x.state === "skip").length,
  };
  writeStatus({ tests, summary });
}

const finishedAt = new Date().toISOString();
writeStatus({ phase: exitCode === 0 ? "passed" : "failed", finishedAt, exitCode });
const finalStatus = readStatus();
const reportPath = path.resolve(".test-results/part12-last-execution.md");
const lines = [
  "# Part 12 — Last Certification Execution",
  "",
  `- Run ID: ${runId}`,
  `- Started: ${startedAt}`,
  `- Finished: ${finishedAt}`,
  `- Result: ${exitCode === 0 ? "PASS" : "FAIL"}`,
  "",
  "| Gate | State | Duration |",
  "|---|---|---:|",
  ...(finalStatus.tests ?? []).map(
    (entry) =>
      `| ${entry.name} | ${String(entry.state).toUpperCase()} | ${entry.durationMs == null ? "—" : `${entry.durationMs} ms`} |`,
  ),
  "",
  exitCode === 0
    ? "Certification evidence is green for this execution. Review unresolved defect/risk registers before release."
    : "Certification failed. Review the live/raw output and resolve the first failing gate before rerunning.",
  "",
];
fs.writeFileSync(reportPath, lines.join("\n"));
appendLog(`\nPart 12 execution report: ${reportPath}\n`);
process.exitCode = exitCode;
