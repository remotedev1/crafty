import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { ImportUploader } from "@/modules/imports/components/import-uploader";
import { ImportStatusBadge } from "@/modules/imports/components/status-badge";
import { listImportJobs } from "@/modules/imports/repository";

export default async function ImportsPage() {
  await requirePermission(PERMISSIONS.importsRead, "/admin/imports");
  const access = await getCurrentAccess();
  const canManage = access ? hasPermission(access, PERMISSIONS.importsManage) : false;
  const jobs = await listImportJobs();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Bulk product management"
        title="Product imports"
        description="Upload an Excel-compatible CSV, validate every grouped product and variant, review row-level errors, and commit the entire batch atomically."
        action={
          <Link
            href="/api/admin/imports/template"
            prefetch={false}
            className="inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
          >
            Download CSV template
          </Link>
        }
      />

      {canManage ? (
        <ImportUploader />
      ) : (
        <div className="rounded-2xl border bg-surface p-5 text-sm text-muted-foreground">
          You can review import history, but your role cannot create or commit product imports.
        </div>
      )}

      <section className="space-y-3" aria-labelledby="import-history-title">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Audit trail</p>
          <h2 id="import-history-title" className="mt-1 font-display text-2xl font-semibold">
            Recent imports
          </h2>
        </div>
        {jobs.length ? (
          <div className="space-y-3">
            {jobs.map((job) => (
              <Link
                key={job.id}
                href={`/admin/imports/${job.id}`}
                className="grid gap-4 rounded-2xl border bg-surface p-4 shadow-card transition hover:border-primary/35 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-semibold">{job.filename}</h3>
                    <ImportStatusBadge status={job.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {job.totalProducts} products from {job.totalSourceRows} rows ·{" "}
                    {job.validProducts} valid · {job.invalidProducts} invalid
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Uploaded by {job.createdByName} on {job.createdAt.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="text-right text-sm font-bold text-primary">
                  {job.importedProducts ? `${job.importedProducts} imported` : "Open preview"}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No product imports yet"
            description="Download the current template, prepare your product rows, and upload the CSV for validation."
          />
        )}
      </section>
    </div>
  );
}
