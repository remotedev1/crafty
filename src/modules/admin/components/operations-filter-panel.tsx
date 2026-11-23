import Link from "next/link";
import type { ReactNode } from "react";

type OperationsFilterPanelProps = Readonly<{
  label: string;
  resetHref: string;
  children: ReactNode;
  className?: string;
}>;

/** GET search/filter controls that preserve their state through the URL. */
export function OperationsFilterPanel({ label, resetHref, children, className = "" }: OperationsFilterPanelProps) {
  return (
    <section aria-label={label} className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
      <form method="get" role="search" className={`grid gap-3 sm:grid-cols-2 xl:items-end ${className}`}>
        {children}
        <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Apply filters</button>
        <Link href={resetHref} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Clear</Link>
      </form>
    </section>
  );
}
