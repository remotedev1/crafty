import { prisma } from "@/lib/db";
import { requireSession } from "@/modules/auth/access";
import { buildSessionViewModel } from "@/modules/auth/account-sessions";
import { CUSTOMER_SESSION_LIMIT } from "@/modules/auth/customer-session-limit";
import { AccountBackLink, AccountIcon, AccountPageHeading } from "@/modules/auth/components/account-ui";
import { SessionControls } from "@/modules/auth/components/session-controls";

import { revokeAccountSession } from "./actions";

export const dynamic = "force-dynamic";

type SessionsPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };
function formatSessionDate(value: Date) { return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(value); }

export default async function AccountSessionsPage({ searchParams }: SessionsPageProps) {
  const access = await requireSession("/account/security/sessions");
  const params = (await searchParams) ?? {};
  const records = await prisma.session.findMany({
    where: { userId: access.user.id, expiresAt: { gt: new Date() } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: CUSTOMER_SESSION_LIMIT,
    select: { id: true, createdAt: true, updatedAt: true, expiresAt: true, ipAddress: true, userAgent: true },
  });
  const sessions = buildSessionViewModel(records, access.sessionId);
  const revoked = params.revoked === "1";
  const error = typeof params.error === "string" ? params.error : null;

  return (
    <>
      <AccountBackLink href="/account/security">Back to security</AccountBackLink>
      <section data-testid="active-sessions-hero">
        <AccountPageHeading eyebrow="ACTIVE SESSIONS" title="Signed-in devices." description={`Your ${CUSTOMER_SESSION_LIMIT} most recent sign-ins can stay active. Older customer sessions are automatically signed out on the next login. Session tokens are never displayed.`} />
      </section>
      {revoked ? <p role="status" className="account-session-feedback">The selected session has been revoked.</p> : null}
      {error ? <p role="alert" className="account-session-feedback is-error">Unable to revoke that session. Refresh this page and try again.</p> : null}
      <section className="account-session-list" aria-label="Signed-in devices">
        {sessions.length === 0 ? (
          <div className="account-panel"><p className="account-subtitle">No active sessions were found.</p></div>
        ) : sessions.map((session) => (
          <article key={session.id} className="account-session-card" data-testid={session.isCurrent ? "current-session" : "other-session"}>
            <div className="account-session-card-top">
              <div>
                <div className="account-session-title">
                  <AccountIcon name="device" className="text-[color:var(--account-wine)]" />
                  <h2>{session.device}</h2>
                  {session.isCurrent ? <span className="account-tag account-tag-success"><AccountIcon name="check" />Current session</span> : null}
                </div>
                <p className="account-session-card-browser">{session.browser}</p>
              </div>
              {!session.isCurrent ? <form action={revokeAccountSession}><input type="hidden" name="sessionId" value={session.id} /><button type="submit" className="account-button account-button-danger">Sign out this device</button></form> : null}
            </div>
            <dl className="account-session-facts">
              <div><dt className="account-label">IP address</dt><dd>{session.ipAddress}</dd></div>
              <div><dt className="account-label">Signed in</dt><dd>{formatSessionDate(session.createdAt)}</dd></div>
              <div><dt className="account-label">Last refreshed</dt><dd>{formatSessionDate(session.updatedAt)}</dd></div>
              <div><dt className="account-label">Expires</dt><dd>{formatSessionDate(session.expiresAt)}</dd></div>
            </dl>
          </article>
        ))}
      </section>
      <section className="account-panel account-session-panel" aria-labelledby="bulk-session-actions">
        <span className="account-mini-label">ALL DEVICES</span>
        <h2 id="bulk-session-actions">Secure your account at once.</h2>
        <p>Keep this session and end every other one, or revoke all active sessions and sign in again.</p>
        <div className="mt-6"><SessionControls /></div>
      </section>
    </>
  );
}
