import Link from "next/link";

import { FolderIcon } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { getCurrentAccess, hasPermission, requirePermission } from "@/modules/auth/access";
import { ALL_MASTER_DATA_STATUSES, type MasterDataStatus } from "@/modules/master-data/constants";
import { MasterDataFilters } from "@/modules/master-data/components/filters";
import { MasterDataPagination } from "@/modules/master-data/components/pagination";
import { MasterDataRecordPreview } from "@/modules/master-data/components/record-preview";
import { MasterDataRowActions } from "@/modules/master-data/components/row-actions";
import { MasterDataStatusBadge } from "@/modules/master-data/components/status-badge";
import { getMasterDataDefinition, type MasterDataKind } from "@/modules/master-data/definitions";
import { getMasterDataCounts, listMasterData } from "@/modules/master-data/repository";

function parseStatus(value: string | undefined): MasterDataStatus | "ALL" {
  return value && ALL_MASTER_DATA_STATUSES.includes(value as MasterDataStatus)
    ? (value as MasterDataStatus)
    : "ALL";
}

function parsePage(value: string | undefined): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export async function MasterDataAdminPage({
  kind,
  searchParams,
}: Readonly<{
  kind: MasterDataKind;
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  const definition = getMasterDataDefinition(kind);
  await requirePermission(definition.readPermission, definition.route);
  const access = await getCurrentAccess();
  const canManage = access ? hasPermission(access, definition.managePermission) : false;
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const status = parseStatus(typeof params.status === "string" ? params.status : undefined);
  const includeArchived = params.archived === "1";
  const page = parsePage(typeof params.page === "string" ? params.page : undefined);
  const operation = typeof params.operation === "string" ? params.operation : "";
  const [records, counts] = await Promise.all([
    listMasterData(kind, { query, status, includeArchived, page, pageSize: 20 }),
    getMasterDataCounts(kind),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog master data"
        title={definition.plural}
        description={definition.description}
        action={
          canManage ? (
            <Link
              href={`${definition.route}/new`}
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-95"
            >
              Add {definition.singular.toLowerCase()}
            </Link>
          ) : undefined
        }
      />
      {operation ? (
        <div
          role="status"
          className={`rounded-2xl border p-4 text-sm ${operation.endsWith("error") || operation === "archive-linked" ? "border-danger/25 bg-danger-soft text-danger" : "border-success/25 bg-success-soft text-success"}`}
        >
          <p className="font-bold">
            {operation === "archived"
              ? "Record archived"
              : operation === "archive-linked"
                ? "Remove this brand from active products before archiving it."
                : operation === "restored"
                  ? "Record restored"
                  : operation === "reordered"
                    ? "Display order updated"
                    : "The operation could not be completed"}
          </p>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Current records"
          value={String(counts.total)}
          detail="All non-archived records."
        />
        <StatCard
          label="Active"
          value={String(counts.active)}
          detail="Available to future product workflows."
        />
        <StatCard
          label="Draft and hidden"
          value={String(counts.draft + counts.hidden)}
          detail={`${counts.draft} draft · ${counts.hidden} hidden`}
        />
        <StatCard
          label="Archived"
          value={String(counts.archived)}
          detail="Restorable records outside active choices."
        />
      </div>
      <MasterDataFilters
        definition={definition}
        query={query}
        status={status}
        includeArchived={includeArchived}
      />
      {records.items.length ? (
        <>
          <section className="space-y-3" aria-label={definition.plural}>
            <div className="space-y-3 md:hidden">
            {records.items.map((record) => (
              <article
                key={record.id}
                className="grid gap-4 rounded-2xl border bg-surface p-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border bg-surface-muted text-sm font-bold text-primary">
                    <MasterDataRecordPreview record={record} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-sm font-bold sm:text-base">{record.name}</h2>
                      <MasterDataStatusBadge status={record.status} />
                      {record.isFeatured ? (
                        <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.68rem] font-bold text-primary">
                          Featured
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">/{record.slug}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {definition.orderLabel} {record.order} · Updated{" "}
                      {record.updatedAt.toLocaleDateString("en-IN")}
                    </p>
                  </div>
                </div>
                {canManage ? (
                  <MasterDataRowActions
                    definition={definition}
                    id={record.id}
                    name={record.name}
                    archived={Boolean(record.deletedAt)}
                  />
                ) : null}
              </article>
            ))}
            </div>
            <div className="hidden overflow-x-auto rounded-2xl border bg-surface shadow-card md:block">
              <table className="w-full min-w-[52rem] text-left text-sm">
                <thead className="border-b bg-surface-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr><th scope="col" className="px-5 py-3">{definition.singular}</th><th scope="col" className="px-4 py-3">Status</th><th scope="col" className="px-4 py-3">Display order</th><th scope="col" className="px-4 py-3">Last updated</th><th scope="col" className="px-4 py-3 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y">
                  {records.items.map((record) => (
                    <tr key={record.id} className="align-middle hover:bg-surface-muted/35">
                      <td className="px-5 py-3"><div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border bg-surface-muted text-primary"><MasterDataRecordPreview record={record}/></span>
                        <span className="min-w-0"><span className="block max-w-64 truncate font-semibold" title={record.name}>{record.name}</span><span className="block max-w-64 truncate text-xs text-muted-foreground">/{record.slug}</span></span>
                      </div></td>
                      <td className="px-4 py-3"><MasterDataStatusBadge status={record.status}/></td>
                      <td className="px-4 py-3 tabular-nums">{record.order}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{record.updatedAt.toLocaleDateString("en-IN")}</td>
                      <td className="px-4 py-3">{canManage ? <MasterDataRowActions definition={definition} id={record.id} name={record.name} archived={Boolean(record.deletedAt)} /> : <span className="text-xs text-muted-foreground">View only</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <MasterDataPagination
            base={definition.route}
            page={records.page}
            pageCount={records.pageCount}
            total={records.total}
            query={query}
            status={status}
            archived={includeArchived}
          />
        </>
      ) : (
        <EmptyState
          icon={<FolderIcon />}
          title={
            query
              ? `No matching ${definition.plural.toLowerCase()}`
              : `Create your first ${definition.singular.toLowerCase()}`
          }
          description={
            query ? "Try a broader search or change the status filter." : definition.description
          }
          action={
            canManage ? (
              <Link
                href={`${definition.route}/new`}
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
              >
                Add {definition.singular.toLowerCase()}
              </Link>
            ) : undefined
          }
        />
      )}
    </div>
  );
}
