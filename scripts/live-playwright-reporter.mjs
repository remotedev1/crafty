import fs from "node:fs";
import path from "node:path";

const statusPath = process.env.CRAFTY_LIVE_TEST_STATUS_PATH
  ? path.resolve(process.env.CRAFTY_LIVE_TEST_STATUS_PATH)
  : null;

function read() {
  if (!statusPath) return {};
  try {
    return JSON.parse(fs.readFileSync(statusPath, "utf8"));
  } catch {
    return {};
  }
}
function write(patch) {
  if (!statusPath) return;
  const next = { ...read(), ...patch, updatedAt: new Date().toISOString() };
  fs.mkdirSync(path.dirname(statusPath), { recursive: true });
  fs.writeFileSync(`${statusPath}.tmp`, JSON.stringify(next, null, 2));
  fs.renameSync(`${statusPath}.tmp`, statusPath);
}
function summarize(tests) {
  return {
    total: tests.length,
    passed: tests.filter((t) => t.state === "pass").length,
    failed: tests.filter((t) => t.state === "fail").length,
    skipped: tests.filter((t) => t.state === "skip").length,
  };
}
export default class LivePlaywrightReporter {
  onTestEnd(test, result) {
    const current = read();
    const existing = Array.isArray(current.tests) ? current.tests : [];
    const state =
      result.status === "passed" ? "pass" : result.status === "skipped" ? "skip" : "fail";
    const row = {
      id: test.id,
      name: test.titlePath().slice(1).join(" › "),
      state,
      durationMs: result.duration ?? null,
      errors: result.errors?.map((error) => error.message ?? String(error)) ?? [],
    };
    const tests = [...existing.filter((item) => item.id !== row.id), row];
    write({ tests, summary: summarize(tests) });
  }
  onEnd(result) {
    const current = read();
    write({ phase: result.status === "passed" ? "passed" : "failed", summary: current.summary });
  }
}
