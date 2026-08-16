import Link from "next/link";

import { Container } from "@/components/container";
import { Logo } from "@/components/logo";
import { prisma } from "@/lib/db";
import { requireSession } from "@/modules/auth/access";
import { buildSessionViewModel } from "@/modules/auth/account-sessions";
import { SessionControls } from "@/modules/auth/components/session-controls";

import { revokeAccountSession } from "./actions";

export const dynamic = "force-dynamic";

type SessionsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function formatSessionDate(value: Date) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

export default async function AccountSessionsPage({ searchParams }: SessionsPageProps) {
  const access = await requireSession("/account/security/sessions");
  const params = (await searchParams) ?? {};

  const records = await prisma.session.findMany({
    where: {
      userId: access.user.id,
      expiresAt: { gt: new Date() },
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      updatedAt: true,
      expiresAt: true,
      ipAddress: true,
      userAgent: true,
    },
  });

  const sessions = buildSessionViewModel(records, access.sessionId);
  const revoked = params.revoked === "1";
  const error = typeof params.error === "string" ? params.error : null;

  return (
    <main className="min-h-screen bg-background">
      <Container className="py-6 sm:py-10 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
          <Logo />
          <Link
            href="/account/security"
            className="inline-flex min-h-11 items-center rounded-xl border bg-surface px-4 text-sm font-bold hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Back to security
          </Link>
        </header>

        <section
          className="mt-8 rounded-[2rem] border bg-surface p-6 sm:mt-10 sm:p-9 lg:p-12"
          data-testid="active-sessions-hero"
        >
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">
            Active sessions
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Devices signed in to Crafty.
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">
            Review active sessions and remove access from a browser or device you no longer
            recognize. Crafty never displays session tokens here.
          </p>
        </section>

        {revoked ? (
          <p
            role="status"
            className="mt-5 rounded-2xl border bg-surface px-5 py-4 text-sm font-semibold"
          >
            The selected session has been revoked.
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-800"
          >
            Unable to revoke that session. Refresh this page and try again.
          </p>
        ) : null}

        <section className="mt-8 space-y-4" aria-label="Signed-in devices">
          {sessions.length === 0 ? (
            <div className="rounded-3xl border bg-surface p-6 text-sm text-muted-foreground">
              No active sessions were found.
            </div>
          ) : (
            sessions.map((session) => (
              <article
                key={session.id}
                className="rounded-3xl border bg-surface p-6 sm:p-8"
                data-testid={session.isCurrent ? "current-session" : "other-session"}
              >
                <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="font-display text-2xl font-semibold">{session.device}</h2>
                      {session.isCurrent ? (
                        <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-white">
                          Current session
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm font-semibold">{session.browser}</p>

                    <dl className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
                      <div>
                        <dt className="text-muted-foreground">IP address</dt>
                        <dd className="mt-1 font-semibold">{session.ipAddress}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Signed in</dt>
                        <dd className="mt-1 font-semibold">
                          {formatSessionDate(session.createdAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Last refreshed</dt>
                        <dd className="mt-1 font-semibold">
                          {formatSessionDate(session.updatedAt)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Expires</dt>
                        <dd className="mt-1 font-semibold">
                          {formatSessionDate(session.expiresAt)}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {!session.isCurrent ? (
                    <form action={revokeAccountSession}>
                      <input type="hidden" name="sessionId" value={session.id} />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-bold text-red-800 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
                      >
                        Sign out this device
                      </button>
                    </form>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </section>

        <section
          className="mt-8 rounded-3xl border bg-surface-muted p-6 sm:p-8"
          aria-labelledby="bulk-session-actions"
        >
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Bulk actions
          </p>
          <h2 id="bulk-session-actions" className="mt-2 font-display text-2xl font-semibold">
            Secure multiple devices.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Keep this session and end every other one, or revoke every session and sign in again.
          </p>
          <div className="mt-6">
            <SessionControls />
          </div>
        </section>
      </Container>
    </main>
  );
}
