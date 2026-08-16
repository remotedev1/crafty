import fs from "node:fs";
import path from "node:path";

const statusPath = process.env.CRAFTY_LIVE_TEST_STATUS_PATH
  ? path.resolve(process.env.CRAFTY_LIVE_TEST_STATUS_PATH)
  : path.resolve(".test-results/live-business-tests.json");

function readStatus() {
  try {
    return JSON.parse(fs.readFileSync(statusPath, "utf8"));
  } catch {
    return {};
  }
}

function writeStatus(patch) {
  fs.mkdirSync(path.dirname(statusPath), { recursive: true });
  const previous = readStatus();
  const next = { ...previous, ...patch, updatedAt: new Date().toISOString() };
  fs.writeFileSync(`${statusPath}.tmp`, JSON.stringify(next, null, 2));
  fs.renameSync(`${statusPath}.tmp`, statusPath);
}

function taskName(task) {
  return task?.fullName || task?.name || task?.id || "Unnamed test";
}

export default class CraftyLiveTestReporter {
  onInit() {
    writeStatus({ phase: "running", startedAt: new Date().toISOString(), tests: [] });
  }

  onTestCaseResult(testCase) {
    const current = readStatus();
    const tests = Array.isArray(current.tests)
      ? current.tests.filter((test) => test.id !== testCase.id)
      : [];
    const result = testCase.result?.();
    const state = result?.state || "unknown";
    tests.push({
      id: testCase.id,
      name: taskName(testCase),
      state,
      durationMs: result?.duration ?? null,
      errors: (result?.errors ?? []).map((error) => error?.message || String(error)).slice(0, 3),
    });
    writeStatus({ tests });
  }

  onTestRunEnd(_testModules, _errors, reason) {
    const current = readStatus();
    const tests = Array.isArray(current.tests) ? current.tests : [];
    const failed = tests.filter((test) => test.state === "fail" || test.state === "failed").length;
    const passed = tests.filter((test) => test.state === "pass" || test.state === "passed").length;
    const skipped = tests.filter(
      (test) => test.state === "skip" || test.state === "skipped",
    ).length;
    writeStatus({
      phase: reason === "passed" ? "passed" : "failed",
      finishedAt: new Date().toISOString(),
      summary: { total: tests.length, passed, failed, skipped },
    });
  }
}
