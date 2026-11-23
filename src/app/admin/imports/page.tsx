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
          <div className="overflow-x-auto rounded-2xl border bg-surface shadow-card">
            <table className="w-full min-w-[52rem] text-left text-sm">
              <thead className="border-b bg-surface-muted/50 text-xs uppercase tracking-wider text-muted-foreground"><tr>
                <th scope="col" className="px-5 py-3">File</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Validation</th><th scope="col" className="px-4 py-3">Imported</th><th scope="col" className="px-4 py-3">Uploaded</th><th scope="col" className="px-4 py-3">Review</th>
              </tr></thead>
              <tbody className="divide-y">{jobs.map((job) => (
                <tr key={job.id} className="hover:bg-surface-muted/35">
                  <td className="max-w-72 px-5 py-3"><span className="block truncate font-semibold" title={job.filename}>{job.filename}</span><span className="block text-xs text-muted-foreground">{job.totalSourceRows} source rows · {job.totalProducts} products</span></td>
                  <td className="px-4 py-3"><ImportStatusBadge status={job.status}/></td>
                  <td className="px-4 py-3"><span className="block text-xs font-semibold text-success">{job.validProducts} valid</span><span className={`block text-xs ${job.invalidProducts ? "text-danger" : "text-muted-foreground"}`}>{job.invalidProducts} invalid</span></td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{job.importedProducts}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{job.createdAt.toLocaleDateString("en-IN")}<span className="block">{job.createdByName}</span></td>
                  <td className="px-4 py-3"><Link href={`/admin/imports/${job.id}`} className="inline-flex min-h-9 items-center rounded-lg border px-3 text-xs font-semibold text-primary hover:bg-primary-soft">Review details</Link></td>
                </tr>
              ))}</tbody>
            </table>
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
