import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getAppSetupStatus, isSetupTokenConfigured } from "@/modules/setup/state";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = {
  title: "First-time setup",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if ((await getAppSetupStatus()).complete) redirect("/sign-in");

  return (
    <main className="min-h-dvh bg-background px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[2rem] border bg-surface shadow-card lg:grid-cols-[0.8fr_1.2fr]">
        <aside className="bg-primary p-7 text-primary-foreground sm:p-10 lg:min-h-[760px]">
          <p className="text-xs font-bold uppercase tracking-[0.22em] opacity-75">
            Crafty installer
          </p>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-tight sm:text-5xl">
            Set up this deployment once.
          </h1>
          <p className="mt-5 max-w-md text-sm leading-7 opacity-80">
            Configure your identity, business defaults and first owner account. When installation
            finishes, this page locks permanently.
          </p>
          <div className="mt-10 space-y-4 text-sm font-semibold">
            <p>✓ PostgreSQL-backed branding</p>
            <p>✓ Better Auth Super Admin bootstrap</p>
            <p>✓ RBAC catalogue initialization</p>
            <p>✓ No runtime filesystem writes</p>
          </div>
        </aside>
        <section className="p-6 sm:p-8 lg:p-10">
          <SetupForm
            tokenConfigured={isSetupTokenConfigured()}
            production={process.env.NODE_ENV === "production"}
          />
        </section>
      </div>
    </main>
  );
}
