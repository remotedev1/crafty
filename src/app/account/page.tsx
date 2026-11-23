import Link from "next/link";

import {
  ACCOUNT_DESTINATIONS,
  canAccessAdmin,
  getAccountFirstName,
  getAccountInitials,
  getEmailVerificationLabel,
} from "@/modules/auth/account-overview";
import { requireSession } from "@/modules/auth/access";
import { AccountIcon } from "@/modules/auth/components/account-ui";
import { SessionControls } from "@/modules/auth/components/session-controls";

export const dynamic = "force-dynamic";

const destinationIcons = ["orders", "heart", "requests", "reviews"] as const;

export default async function AccountPage() {
  const access = await requireSession("/account");
  const canOpenAdmin = canAccessAdmin(access.user);
  const firstName = getAccountFirstName(access.user.name);
  const initials = getAccountInitials(access.user.name);

  return (
    <>
      <section className="account-welcome" data-testid="account-hero" aria-labelledby="account-welcome-title">
        <div className="account-welcome-copy">
          <span className="account-welcome-overline">WELCOME TO YOUR PERSONAL ATELIER</span>
          <h1 id="account-welcome-title">Welcome back, <em>{firstName}.</em></h1>
          <p>Beautiful things are personal. Your favourites, orders and little moments of inspiration belong together, right here.</p>
          <div className="account-welcome-person">
            <span className="account-avatar" aria-label={`Initials ${initials}`}>{initials}</span>
            <span>{access.user.email}</span>
          </div>
        </div>
        <div className="account-welcome-art" role="img" aria-label="A handcrafted gold ring with a red gemstone">
          <span className="account-welcome-art-label">MADE TO BE TREASURED</span>
        </div>
      </section>

      <dl className="account-overview-status" aria-label="Your account at a glance">
        <div className="account-status-item">
          <dt className="account-label">Account status</dt>
          <dd className="account-value"><AccountIcon name="check" />{access.user.status === "ACTIVE" ? "Active member" : access.user.status}</dd>
        </div>
        <div className="account-status-item">
          <dt className="account-label">Email status</dt>
          <dd className="account-value">{getEmailVerificationLabel(access.user.emailVerified)}</dd>
        </div>
        <div className="account-status-item">
          <dt className="account-label">Your privacy</dt>
          <dd className="account-value">Private &amp; protected</dd>
        </div>
      </dl>

      <section aria-labelledby="account-destinations-heading">
        <div className="account-section-heading">
          <div>
            <p className="account-eyebrow"><span aria-hidden="true" />EXPLORE YOUR ACCOUNT</p>
            <h2 id="account-destinations-heading" className="mt-2">Everything in its place.</h2>
          </div>
          <Link href="/shop" className="account-subtle-link">Explore the collection <AccountIcon name="arrow" /></Link>
        </div>
        <div className="account-overview-grid">
          {ACCOUNT_DESTINATIONS.map((item, index) => (
            <Link href={item.href} key={item.href} className="account-destination" data-testid={`account-destination-${index + 1}`}>
              <div className="account-destination-top"><span className="account-destination-icon"><AccountIcon name={destinationIcons[index] ?? "orders"} /></span><span className="account-destination-index">0{index + 1}</span></div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <span className="account-destination-action">{item.action}<AccountIcon name="arrow" /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="account-bottom-grid" aria-label="Account care and security">
        <div className="account-panel">
          <span className="account-mini-label">PEACE OF MIND</span>
          <h2>Safe. Secure. Always yours.</h2>
          <p>Manage the devices signed in to your account, or choose to sign out everywhere.</p>
          <Link href="/account/security" className="account-subtle-link mt-5">Explore security settings <AccountIcon name="arrow" /></Link>
          <div className="account-session-inline"><SessionControls /></div>
        </div>
        <aside className="account-panel account-care-panel">
          <AccountIcon name="sparkle" />
          <span className="account-mini-label">MADE FOR YOU</span>
          <h2>Every piece has a story.</h2>
          <p>Explore our handcrafted jewellery or share an idea for something uniquely yours.</p>
          <Link href="/enquiries/new" className="account-subtle-link">Start a custom request <AccountIcon name="arrow" /></Link>
          {canOpenAdmin ? <Link href="/admin" className="account-subtle-link mt-4">Admin dashboard <AccountIcon name="arrow" /></Link> : null}
        </aside>
      </section>
    </>
  );
}
