import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { purgeOldResolvedErrors, updateErrorStatus } from "@/modules/errors/actions";

const statuses = ["OPEN", "INVESTIGATING", "RESOLVED", "IGNORED", "ALL"] as const;

type StatusFilter = (typeof statuses)[number];

export default async function ErrorBlackBoxPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requirePermission(PERMISSIONS.auditRead, "/admin/errors");
  const params = await searchParams;
  const requestedStatus = typeof params.status === "string" ? params.status : "OPEN";
  const status: StatusFilter = statuses.includes(requestedStatus as StatusFilter)
    ? (requestedStatus as StatusFilter)
    : "OPEN";
  const rows = await prisma.errorEvent.findMany({
    where: status === "ALL" ? {} : { status },
    orderBy: { lastSeenAt: "desc" },
    take: 100,
  });

  return (
    <main className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Diagnostics</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">Error black box</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Redacted and grouped application failures for later debugging. Secrets and authentication
          values are not stored.
        </p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Error status filters">
        {statuses.map((value) => (
          <a
            key={value}
            href={`/admin/errors?status=${value}`}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
              status === value ? "bg-primary text-primary-foreground" : "bg-surface"
            }`}
          >
            {value}
          </a>
        ))}
      </nav>

      <section className="space-y-4">
        {rows.length === 0 ? (
          <div className="rounded-2xl border bg-surface p-8 text-center text-muted-foreground">
            No matching error events.
          </div>
        ) : (
          rows.map((row) => (
            <article key={row.id} className="rounded-2xl border bg-surface p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap gap-2 text-xs font-bold">
                    <span className="rounded-full border px-2 py-1">{row.severity}</span>
                    <span className="rounded-full border px-2 py-1">{row.source}</span>
                    <span className="rounded-full border px-2 py-1">{row.status}</span>
                    <span className="rounded-full border px-2 py-1">×{row.occurrences}</span>
                  </div>
                  <h2 className="mt-3 font-semibold">
                    {row.name ?? "Error"}: {row.message}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Last seen {row.lastSeenAt.toLocaleString()} · Correlation {row.correlationId}
                  </p>
                </div>
                <form action={updateErrorStatus} className="flex gap-2">
                  <input type="hidden" name="id" value={row.id} />
                  <select
                    name="status"
                    defaultValue={row.status}
                    className="rounded-lg border bg-background px-2 py-2 text-xs"
                  >
                    <option>OPEN</option>
                    <option>INVESTIGATING</option>
                    <option>RESOLVED</option>
                    <option>IGNORED</option>
                  </select>
                  <button className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">
                    Save
                  </button>
                </form>
              </div>
              <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-bold">Route / operation</dt>
                  <dd className="text-muted-foreground">
                    {row.route ?? "—"} {row.operation ? `· ${row.operation}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="font-bold">Fingerprint</dt>
                  <dd className="break-all text-muted-foreground">{row.fingerprint}</dd>
                </div>
              </dl>
              <details className="mt-4">
                <summary className="cursor-pointer text-xs font-bold">Stack and metadata</summary>
                {row.stack ? (
                  <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-xs">
                    {row.stack}
                  </pre>
                ) : null}
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-background p-4 text-xs">
                  {JSON.stringify(row.metadata, null, 2)}
                </pre>
              </details>
            </article>
          ))
        )}
      </section>

      <form
        action={purgeOldResolvedErrors}
        className="flex flex-wrap items-center gap-3 rounded-2xl border bg-surface p-4"
      >
        <label className="text-sm font-bold">Delete resolved/ignored events older than</label>
        <input
          name="days"
          type="number"
          min="7"
          max="365"
          defaultValue="90"
          className="w-24 rounded-lg border bg-background px-3 py-2"
        />
        <span className="text-sm">days</span>
        <button className="ml-auto rounded-lg border px-3 py-2 text-xs font-bold">
          Run retention cleanup
        </button>
      </form>
    </main>
  );
}
