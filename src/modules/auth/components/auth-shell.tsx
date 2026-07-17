import type { ReactNode } from "react";
import Link from "next/link";

import { Logo } from "@/components/logo";

type AuthShellProps = Readonly<{
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}>;

export function AuthShell({ title, description, children, footer }: AuthShellProps) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <section className="w-full max-w-md rounded-3xl border bg-surface p-6 shadow-[0_24px_80px_rgb(74_38_52_/_0.10)] sm:p-8">
        <Link href="/" className="inline-flex">
          <Logo />
        </Link>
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
