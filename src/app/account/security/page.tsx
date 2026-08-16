import Link from "next/link";

import { Container } from "@/components/container";
import { Logo } from "@/components/logo";
import {
  ACCOUNT_SECURITY_LINKS,
  getSecurityStatus,
  maskSecurityEmail,
} from "@/modules/auth/account-security";
import { requireSession } from "@/modules/auth/access";
import { SessionControls } from "@/modules/auth/components/session-controls";

export const dynamic = "force-dynamic";

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none">
      <path
        d="M4 10h12m-5-5 5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default async function AccountSecurityPage() {
  const access = await requireSession("/account/security");
  const status = getSecurityStatus(access.user);

  return (
    <main className="min-h-screen bg-background">
      <Container className="py-6 sm:py-10 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
          <Logo />
          <Link
            href="/account"
            className="inline-flex min-h-11 items-center rounded-xl border bg-surface px-4 text-sm font-bold hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Back to account
          </Link>
        </header>

        <section
          className="mt-8 overflow-hidden rounded-[2rem] border bg-surface sm:mt-10"
          data-testid="account-security-hero"
        >
          <div className="grid lg:grid-cols-[1.25fr_0.75fr]">
            <div className="p-6 sm:p-9 lg:p-12">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">
                Account security
              </p>
              <h1 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Keep your Crafty account protected.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
                Review your verification state, update your password securely, and end sessions on
                devices you no longer use.
              </p>
            </div>

            <div className="border-t bg-surface-muted p-6 sm:p-8 lg:border-l lg:border-t-0">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Security status
              </p>
              <dl className="mt-5 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-sm text-muted-foreground">Account</dt>
                  <dd className="text-sm font-bold">{status.account}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-sm text-muted-foreground">Email</dt>
                  <dd className="text-right text-sm font-bold">{status.email}</dd>
                </div>
                <div className="border-t pt-5">
                  <dt className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    Signed-in email
                  </dt>
                  <dd className="mt-2 text-sm font-semibold" data-testid="security-masked-email">
                    {maskSecurityEmail(access.user.email)}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section className="mt-10 grid gap-5 lg:grid-cols-2" aria-label="Security options">
          {ACCOUNT_SECURITY_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex min-h-52 flex-col rounded-3xl border bg-surface p-6 transition-transform hover:-translate-y-0.5 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:p-8"
            >
              <h2 className="font-display text-2xl font-semibold">{item.title}</h2>
              <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                {item.description}
              </p>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-primary">
                {item.action}
                <ArrowIcon />
              </span>
            </Link>
          ))}
        </section>

        <section
          id="sessions"
          className="mt-5 scroll-mt-6 rounded-3xl border bg-surface p-6 sm:p-8"
          aria-labelledby="session-security-heading"
        >
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Sessions</p>
          <h2 id="session-security-heading" className="mt-2 font-display text-3xl font-semibold">
            Need to secure the account now?
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Sign out other devices if you still trust this browser, or sign out everywhere if you
            want every active session revoked.
          </p>
          <div className="mt-6">
            <SessionControls />
          </div>
        </section>

        <aside className="mt-5 rounded-3xl border bg-surface-muted p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Password reset protection
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
            Crafty uses a time-limited password-reset link. After a successful password reset, all
            existing sessions are revoked and you must sign in again with the new password.
          </p>
        </aside>
      </Container>
    </main>
  );
}
