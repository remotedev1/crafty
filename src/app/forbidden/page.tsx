import Link from "next/link";

import { Container } from "@/components/container";
import { Logo } from "@/components/logo";

export default function ForbiddenPage() {
  return (
    <main data-testid="forbidden-page">
      <Container className="grid min-h-screen place-items-center py-12">
        <section className="w-full max-w-xl rounded-3xl border bg-surface p-8 text-center">
          <div className="flex justify-center">
            <Logo />
          </div>
          <p className="mt-8 text-sm font-bold uppercase tracking-[0.2em] text-primary">403</p>
          <h1 className="mt-3 font-display text-4xl font-semibold">Access denied</h1>
          <p className="mt-4 leading-7 text-muted-foreground">
            Your account is authenticated, but it does not have permission to open this area.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link
              href="/account"
              className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-white"
            >
              Go to account
            </Link>
            <Link href="/" className="rounded-xl border px-5 py-3 text-sm font-bold">
              Home
            </Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
