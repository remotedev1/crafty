import type { ReactNode } from "react";

export function EmptyState({
  icon,
  title,
  description,
  action,
}: Readonly<{
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}>) {
  return (
    <section className="grid min-h-72 place-items-center rounded-3xl border border-dashed bg-surface p-8 text-center">
      <div className="max-w-md">
        {icon ? (
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
            {icon}
          </span>
        ) : null}
        <h2 className="mt-4 font-display text-2xl font-semibold">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        {action ? <div className="mt-6">{action}</div> : null}
      </div>
    </section>
  );
}
