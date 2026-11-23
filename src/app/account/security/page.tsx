import Link from "next/link";

import { ACCOUNT_SECURITY_LINKS, getSecurityStatus, maskSecurityEmail } from "@/modules/auth/account-security";
import { requireSession } from "@/modules/auth/access";
import { AccountIcon } from "@/modules/auth/components/account-ui";
import { SessionControls } from "@/modules/auth/components/session-controls";

export const dynamic = "force-dynamic";

export default async function AccountSecurityPage() {
  const access = await requireSession("/account/security");
  const status = getSecurityStatus(access.user);

  return (
    <>
      <section className="account-security-hero" data-testid="account-security-hero" aria-labelledby="account-security-title">
        <div className="account-security-copy">
          <p className="account-eyebrow"><span aria-hidden="true" />A PRIVATE SPACE</p>
          <h1 id="account-security-title">Your peace of mind comes first.</h1>
          <p className="account-lead">Every treasured piece deserves care. So does your account. Review your verification status, protect your password and manage your signed-in devices.</p>
        </div>
        <div className="account-security-summary">
          <span className="account-mini-label">SECURITY AT A GLANCE</span>
          <dl className="mt-4">
            <div className="account-security-stat"><dt>Account</dt><dd><strong>{status.account}</strong></dd></div>
            <div className="account-security-stat"><dt>Email status</dt><dd><strong>{status.email}</strong></dd></div>
            <div className="account-security-stat"><dt>Signed-in email</dt><dd><strong data-testid="security-masked-email">{maskSecurityEmail(access.user.email)}</strong></dd></div>
          </dl>
        </div>
      </section>
      <section className="account-security-grid" aria-label="Security options">
        {ACCOUNT_SECURITY_LINKS.map((item, index) => (
          <Link key={item.href} href={item.href} className="account-security-option">
            <AccountIcon name={index === 0 ? "lock" : "device"} />
            <h2>{item.title}</h2>
            <p>{item.description}</p>
            <span>{item.action} <AccountIcon name="arrow" /></span>
          </Link>
        ))}
      </section>
      <section id="sessions" className="account-panel account-session-panel scroll-mt-6" aria-labelledby="session-security-heading">
        <span className="account-mini-label">SIGNED-IN DEVICES</span>
        <h2 id="session-security-heading">Take control of your sessions.</h2>
        <p>Sign out other devices while keeping this browser open, or sign out everywhere if you need to secure your account.</p>
        <div className="mt-6"><SessionControls /></div>
      </section>
      <aside className="account-security-note"><AccountIcon name="shield" /><p><strong>Password reset protection.</strong> Crafty uses a time-limited password-reset link. After a successful reset, every existing session is revoked and you need to sign in again with your new password.</p></aside>
    </>
  );
}
