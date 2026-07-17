import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export function StatCard({
  label,
  value,
  detail,
  icon,
  className,
}: Readonly<{
  label: string;
  value: string;
  detail: string;
  icon?: ReactNode;
  className?: string;
}>) {
  return (
    <article className={cn("rounded-3xl border bg-surface p-5 shadow-card", className)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{label}</p>
          <p className="mt-3 font-display text-3xl font-semibold">{value}</p>
        </div>
        {icon ? (
          <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary">
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">{detail}</p>
    </article>
  );
}
