import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { cancelProductImportAction, commitProductImportAction } from "@/modules/imports/actions";
import { ImportStatusBadge } from "@/modules/imports/components/status-badge";
import { getImportJob } from "@/modules/imports/repository";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default async function ImportDetailPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.importsRead, `/admin/imports/${id}`);
  const [job, access, query] = await Promise.all([
    getImportJob(id),
    getCurrentAccess(),
    searchParams,
  ]);
  if (!job) notFound();
  const canManage = access ? hasPermission(access, PERMISSIONS.importsManage) : false;
  const operation = typeof query.operation === "string" ? query.operation : "";
  const canCommit = canManage && job.status === "VALIDATED" && job.invalidProducts === 0;
  const canCancel = canManage && ["VALIDATED", "INVALID", "FAILED"].includes(job.status);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Import preview"
        title={job.filename}
        description={`Uploaded by ${job.createdByName} on ${job.createdAt.toLocaleString("en-IN")}. Review every product before committing the atomic import.`}
        action={
          <Link
            href="/admin/imports"
            className="inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
          >
            Back to imports
          </Link>
        }
      />

      <div className="rounded-xl border bg-surface-muted/30 px-4 py-3 text-sm text-muted-foreground">
        <span className="font-semibold text-primary">{job.status === "COMPLETED" ? "Step 3 · Results" : "Step 2 · Review"}</span>
        <span className="mx-2" aria-hidden="true">·</span>
        {job.status === "COMPLETED" ? "Import completed. Review the actual outcome below." : "Check row validation and confirm the batch only after reviewing its contents."}
      </div>
      {operation ? (
        <div
          className={`rounded-2xl border p-4 text-sm ${operation.endsWith("error") ? "border-danger/25 bg-danger-soft text-danger" : "border-success/25 bg-success-soft text-success"}`}
        >
          {operation === "committed"
            ? "The complete batch was imported successfully."
            : operation === "cancelled"
              ? "The import was cancelled."
              : "The operation could not be completed. Review the status and try again."}
        </div>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Status</p>
          <div className="mt-3">
            <ImportStatusBadge status={job.status} />
          </div>
        </div>
        <div className="rounded-2xl border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Products
          </p>
          <p className="mt-2 text-2xl font-bold">{job.totalProducts}</p>
          <p className="text-xs text-muted-foreground">{job.totalSourceRows} source rows</p>
        </div>
        <div className="rounded-2xl border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Validation
          </p>
          <p className="mt-2 text-2xl font-bold">
            {job.validProducts} / {job.totalProducts}
          </p>
          <p className="text-xs text-muted-foreground">{job.invalidProducts} need correction</p>
        </div>
        <div className="rounded-2xl border bg-surface p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">File</p>
          <p className="mt-2 text-lg font-bold">{formatBytes(job.sizeBytes)}</p>
          <p className="truncate text-xs text-muted-foreground" title={job.checksum}>
            SHA-256 {job.checksum.slice(0, 12)}…
          </p>
        </div>
      </section>

      {job.failureMessage ? (
        <div className="rounded-2xl border border-danger/25 bg-danger-soft p-4 text-sm text-danger">
          <p className="font-bold">Import failure</p>
          <p className="mt-1 break-words">{job.failureMessage}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {canCommit ? (
          <details className="rounded-xl border bg-surface p-3">
            <summary className="cursor-pointer text-sm font-semibold text-primary">Confirm import of {job.validProducts} products</summary>
            <p className="my-3 max-w-lg text-xs leading-5 text-muted-foreground">This writes the validated batch to your catalog. Product and variant rules are checked on the server. Verify the preview before confirming.</p>
            <form action={commitProductImportAction.bind(null, job.id)}>
              <button type="submit" className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground">Import all {job.validProducts} products</button>
            </form>
          </details>
        ) : null}
        {job.invalidProducts ? (
          <a
            href={`/api/admin/imports/${job.id}/errors`}
            className="inline-flex min-h-11 items-center rounded-xl border px-4 text-sm font-bold hover:bg-surface-muted"
          >
            Download error report
          </a>
        ) : null}
        {canCancel ? (
          <form action={cancelProductImportAction.bind(null, job.id)}>
            <button className="min-h-11 rounded-xl px-4 text-sm font-bold text-danger hover:bg-danger-soft">
              Cancel import
            </button>
          </form>
        ) : null}
      </div>

      <section className="space-y-3" aria-labelledby="preview-products-title">
        <h2 id="preview-products-title" className="font-display text-2xl font-semibold">
          Validated products
        </h2>
        {job.rows.map((row) => (
          <article key={row.id} className="rounded-2xl border bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{row.productName}</h3>
                  <span
                    className={`rounded-full px-2 py-1 text-[0.7rem] font-bold ${row.status === "IMPORTED" || row.status === "VALID" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}
                  >
                    {row.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {row.baseSku} · source rows {row.sourceRowNumbers.join(", ")}
                </p>
              </div>
              {row.productId ? (
                <Link
                  href={`/admin/products/${row.productId}`}
                  className="text-sm font-bold text-primary hover:underline"
                >
                  View product
                </Link>
              ) : null}
            </div>
            {row.errors.length ? (
              <ul className="mt-3 space-y-1 rounded-xl bg-danger-soft p-3 text-sm text-danger">
                {row.errors.map((error) => (
                  <li key={error}>• {error}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                Ready for an all-or-nothing database import.
              </p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
