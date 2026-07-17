import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { deleteSeoRedirectAction } from "@/modules/seo/actions";
import { SeoRedirectForm } from "@/modules/seo/components/redirect-form";
import { listSeoRedirects } from "@/modules/seo/repository";

export default async function SeoRedirectsPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ q?: string; operation?: string }> }>) {
  await requirePermission(PERMISSIONS.seoManage, "/admin/seo/redirects");
  const params = await searchParams;
  const redirects = await listSeoRedirects(params.q ?? "");
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="URL migrations"
        title="Managed redirects"
        description="Redirect retired public URLs without adding static application configuration. Existing real routes always take precedence."
      />
      {params.operation === "deleted" ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Redirect deleted.
        </p>
      ) : null}
      <SeoRedirectForm />
      <form className="flex max-w-xl gap-3" method="get">
        <input
          className="min-h-11 flex-1 rounded-xl border bg-background px-4 text-sm"
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search source or destination"
        />
        <button className="rounded-xl border px-5 text-sm font-bold">Search</button>
      </form>
      <div className="space-y-4">
        {redirects.length ? (
          redirects.map((item) => (
            <article key={item.id} className="rounded-3xl border bg-surface p-5 shadow-card">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>
                  {item.isActive ? "Active" : "Inactive"} · {item.hitCount} hits · {item.statusCode}
                </span>
                <span>Updated {item.updatedAt.toLocaleString("en-IN")}</span>
              </div>
              <SeoRedirectForm redirect={item} />
              <form
                action={deleteSeoRedirectAction.bind(null, item.id)}
                className="mt-3 text-right"
              >
                <button className="text-xs font-bold uppercase tracking-wide text-red-700 underline underline-offset-4">
                  Delete redirect
                </button>
              </form>
            </article>
          ))
        ) : (
          <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No redirects found.
          </p>
        )}
      </div>
    </div>
  );
}
