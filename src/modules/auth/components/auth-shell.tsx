import type { ReactNode } from "react";

import { Logo } from "@/components/logo";

type AuthVisual = Readonly<{
  eyebrow: string;
  title: string;
  description: string;
  points?: readonly string[];
}>;

type AuthShellProps = Readonly<{
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  visual?: AuthVisual;
}>;

export function AuthShell({ title, description, children, footer, visual }: AuthShellProps) {
  if (visual) {
    return (
      <main className="min-h-screen px-4 py-6 sm:px-6 lg:grid lg:place-items-center lg:py-10">
        <section className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border bg-surface shadow-[0_24px_80px_rgb(74_38_52/0.10)] lg:grid-cols-[1.05fr_0.95fr]">
          <aside className="hidden min-h-[650px] flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] opacity-75">
                {visual.eyebrow}
              </p>
              <h2 className="mt-5 max-w-md font-display text-4xl font-semibold leading-tight">
                {visual.title}
              </h2>
              <p className="mt-5 max-w-md text-sm leading-7 opacity-80">{visual.description}</p>
            </div>
            {visual.points?.length ? (
              <div className="space-y-3 text-sm font-semibold">
                {visual.points.map((point) => (
                  <p key={point} className="flex items-center gap-3">
                    <span aria-hidden="true" className="text-base">
                      ✓
                    </span>
                    {point}
                  </p>
                ))}
              </div>
            ) : null}
          </aside>

          <div className="p-6 sm:p-8 lg:p-10">
            <Logo />
            <div className="mt-8">
              <h1 className="font-display text-3xl font-semibold">{title}</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            </div>
            <div className="mt-8">{children}</div>
            {footer ? <div className="mt-6 border-t pt-6 text-sm">{footer}</div> : null}
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <section className="w-full max-w-md rounded-3xl border bg-surface p-6 shadow-[0_24px_80px_rgb(74_38_52/0.10)] sm:p-8">
        <Logo />
        <div className="mt-8">
          <h1 className="font-display text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
        <div className="mt-8">{children}</div>
        {footer ? <div className="mt-6 border-t pt-6 text-sm">{footer}</div> : null}
      </section>
    </main>
  );
}
