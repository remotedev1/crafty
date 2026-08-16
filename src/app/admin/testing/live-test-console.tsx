"use client";

import { useCallback, useEffect, useState } from "react";

type TestResult = {
  id: string;
  name: string;
  state: string;
  durationMs: number | null;
  errors?: string[];
};

type LiveStatus = {
  runId?: string;
  suite?: string | null;
  phase: string;
  startedAt?: string | null;
  finishedAt?: string | null;
  updatedAt?: string | null;
  exitCode?: number | null;
  tests?: TestResult[];
  logs?: string[];
  summary?: { total: number; passed: number; failed: number; skipped: number };
};

const suites = [
  { value: "concurrency-stock", label: "Concurrency · Stock & sales" },
  { value: "catalogue", label: "Part 2 · Products, categories & catalogue" },
  { value: "payments", label: "Part 4 · Payments & webhooks" },
  { value: "checkout-part5", label: "Part 5 · Checkout & online orders" },
  { value: "payments-part6", label: "Part 6 · Payments & webhooks" },
  { value: "returns-part7", label: "Part 7 · Returns, refunds & reconciliation" },
  { value: "concurrency-part8", label: "Part 8 · Concurrency, stress & chaos" },
  { value: "supporting-part9", label: "Part 9 · Supporting business modules" },
  { value: "authorization-part10", label: "Part 10 · Users, roles, authorization & audit" },
  { value: "e2e-part11", label: "Part 11 · Playwright full-system E2E" },
  { value: "certification-part12", label: "Part 12 · Final regression & certification" },
  { value: "checkout", label: "Checkout · Core reservation checks" },
  { value: "inventory-part3", label: "Part 3 · Inventory & stock ledger" },
  { value: "inventory", label: "Inventory · Core transaction checks" },
  { value: "sales-part4", label: "Part 4 · Sales & reservations" },
  { value: "sales", label: "Sales · Core lifecycle checks" },
  { value: "business", label: "All DB business integration tests" },
] as const;

function tone(phase: string) {
  if (phase === "passed" || phase === "pass") return "text-emerald-700 dark:text-emerald-300";
  if (phase === "failed" || phase === "fail") return "text-red-700 dark:text-red-300";
  if (["running", "starting"].includes(phase)) return "text-amber-700 dark:text-amber-300";
  return "text-muted-foreground";
}

export function LiveTestConsole() {
  const [suite, setSuite] = useState("inventory-part3");
  const [status, setStatus] = useState<LiveStatus>({ phase: "idle" });
  const [error, setError] = useState<string | null>(null);
  const running = status.phase === "running" || status.phase === "starting";

  const refresh = useCallback(async () => {
    const response = await fetch("/api/admin/test-runner", { cache: "no-store" });
    if (!response.ok) return;
    setStatus((await response.json()) as LiveStatus);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    if (!running) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 1500);

    return () => window.clearInterval(interval);
  }, [refresh, running]);

  async function run() {
    setError(null);
    const response = await fetch("/api/admin/test-runner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suite }),
    });
    const body = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(body.error ?? "The test run could not be started.");
      return;
    }

    setStatus((current) => ({ ...current, phase: "starting", suite }));
    await refresh();
  }

  const summary = status.summary ?? { total: 0, passed: 0, failed: 0, skipped: 0 };
  const duration = (() => {
    if (!status.startedAt) return null;
    const endTimestamp = status.finishedAt ?? status.updatedAt;
    if (!endTimestamp) return null;
    return Math.max(0, new Date(endTimestamp).getTime() - new Date(status.startedAt).getTime());
  })();

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
              Demo database runner
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold">Live business test output</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
              Runs predefined business assurance suites against the configured demo database and
              streams the current result back to this page. Part 11 launches Playwright against the
              development app; Part 12 chains preflight, unit, all DB integration, final integrity,
              and E2E gates.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="test-suite">
              Test suite
            </label>
            <select
              id="test-suite"
              value={suite}
              onChange={(event) => setSuite(event.target.value)}
              disabled={running}
              className="min-h-11 rounded-xl border bg-background px-3 text-sm font-semibold"
            >
              {suites.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void run()}
              disabled={running}
              className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60"
            >
              {running ? "Tests running…" : "Run selected tests"}
            </button>
          </div>
        </div>
        {error ? (
          <div className="mt-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </div>
        ) : null}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Status" value={status.phase.toUpperCase()} valueClass={tone(status.phase)} />
        <Metric label="Passed" value={String(summary.passed)} />
        <Metric label="Failed" value={String(summary.failed)} />
        <Metric label="Skipped" value={String(summary.skipped)} />
        <Metric
          label="Elapsed"
          value={duration === null ? "—" : `${(duration / 1000).toFixed(1)}s`}
        />
      </section>

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Scenarios</p>
            <h2 className="mt-2 font-display text-xl font-semibold">Per-test results</h2>
          </div>
          <span className={`text-sm font-bold ${tone(status.phase)}`}>
            {status.suite ?? "No run yet"}
          </span>
        </div>
        <div className="mt-4 divide-y rounded-2xl border">
          {(status.tests ?? []).length ? (
            (status.tests ?? []).map((test) => (
              <div key={test.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{test.name}</p>
                  <span
                    className={`text-xs font-black uppercase tracking-wide ${tone(test.state)}`}
                  >
                    {test.state}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {test.durationMs == null ? "Timing pending" : `${test.durationMs.toFixed(0)} ms`}
                </p>
                {test.errors?.length ? (
                  <pre className="mt-3 overflow-auto whitespace-pre-wrap rounded-xl bg-background p-3 text-xs text-red-700 dark:text-red-300">
                    {test.errors.join("\n\n")}
                  </pre>
                ) : null}
              </div>
            ))
          ) : (
            <p className="p-6 text-sm text-muted-foreground">
              Run a suite to see each completed scenario appear here.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-3xl border bg-surface p-5 shadow-card sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
          Test execution stream
        </p>
        <div className="mt-2 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold">Raw live output</h2>
          <span className="text-xs font-semibold text-muted-foreground">
            {(status.logs ?? []).length} lines
          </span>
        </div>
        <pre className="mt-4 max-h-[32rem] overflow-auto rounded-2xl border bg-background p-4 text-xs leading-5">
          {(status.logs ?? []).length ? status.logs!.join("\n") : "No output yet."}
        </pre>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  valueClass = "",
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-2xl border bg-surface p-4 shadow-card">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className={`mt-2 text-xl font-black ${valueClass}`}>{value}</p>
    </div>
  );
}
