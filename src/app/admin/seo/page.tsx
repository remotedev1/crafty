import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { buildSeoAuditReport } from "@/modules/seo/repository";

function severityClass(severity: "critical" | "warning" | "notice") {
  if (severity === "critical") return "border-red-200 bg-red-50 text-red-900";
  if (severity === "warning") return "border-amber-200 bg-amber-50 text-amber-900";
  return "border-blue-200 bg-blue-50 text-blue-900";
}

export default async function SeoPage() {
  await requirePermission(PERMISSIONS.seoRead, "/admin/seo");
  const report = await buildSeoAuditReport();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Search visibility"
        title="SEO control centre"
        description="Review catalogue metadata, structured-data readiness, crawl controls, social previews, and managed redirects."
      />
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <article className="rounded-3xl border bg-surface p-6 shadow-card xl:col-span-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
            SEO score
          </p>
          <p className="mt-3 font-display text-5xl font-semibold">{report.score}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Generated {report.generatedAt.toLocaleString("en-IN")}
          </p>
        </article>
        {Object.entries(report.totals).map(([label, value]) => (
          <article key={label} className="rounded-3xl border bg-surface p-6 shadow-card">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              {label}
            </p>
            <p className="mt-3 font-display text-4xl font-semibold">{value}</p>
          </article>
        ))}
      </section>
      <section className="grid gap-5 lg:grid-cols-2">
        <Link
          href="/admin/seo/settings"
          className="rounded-3xl border bg-surface p-6 shadow-card hover:border-primary/40"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            Organization & defaults
          </p>
          <h2 className="mt-3 font-display text-2xl font-semibold">SEO settings</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Manage organization schema, contact details, social profiles, default titles,
            descriptions, logo, and social image.
          </p>
        </Link>
        <Link
          href="/admin/seo/redirects"
          className="rounded-3xl border bg-surface p-6 shadow-card hover:border-primary/40"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            URL migrations
          </p>
          <h2 className="mt-3 font-display text-2xl font-semibold">Managed redirects</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Create audited 307 and 308 redirects for changed product, category, collection, and
            campaign URLs.
          </p>
        </Link>
      </section>
      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Automated review
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold">Issues to improve</h2>
          </div>
          <a
            className="text-sm font-bold underline underline-offset-4"
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
          >
            Open sitemap
          </a>
        </div>
        {report.issues.length ? (
          <div className="space-y-3">
            {report.issues.map((item) => (
              <article
                key={item.code}
                className={`rounded-2xl border p-5 ${severityClass(item.severity)}`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em]">
                      {item.severity} · {item.count}
                    </p>
                    <h3 className="mt-2 text-lg font-bold">{item.title}</h3>
                    <p className="mt-1 text-sm leading-6 opacity-80">{item.description}</p>
                  </div>
                  {item.href ? (
                    <Link
                      className="shrink-0 text-sm font-bold underline underline-offset-4"
                      href={item.href}
                    >
                      Resolve
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900">
            No automated SEO issues were found.
          </div>
        )}
      </section>
    </div>
  );
}
