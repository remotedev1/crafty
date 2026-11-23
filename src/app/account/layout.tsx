import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Logo } from "@/components/logo";
import { AccountNavigation } from "@/modules/auth/components/account-navigation";
import { AccountIcon } from "@/modules/auth/components/account-ui";
import { SignOutButton } from "@/modules/auth/components/sign-out-button";

import "./account-experience.css";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AccountLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="account-experience">
      <div className="account-frame">
        <a className="account-skip" href="#account-content">Skip to account content</a>
        <header className="account-topbar">
          <Logo />
          <div className="account-topbar-right">
            <span className="account-topbar-note">THE CRAFTY ATELIER</span>
            <Link href="/shop" className="account-store-link"><AccountIcon name="shop" />Back to boutique<AccountIcon name="arrow" /></Link>
            <div className="account-topbar-signout"><SignOutButton /></div>
          </div>
        </header>
        <div className="account-workspace">
          <aside className="account-sidebar">
            <div className="account-sidebar-intro">
              <span className="account-overline">YOUR PERSONAL SPACE</span>
              <h2>The Atelier <em>Club.</em></h2>
              <p>A little corner of Crafty, just for you.</p>
            </div>
            <div className="account-sidebar-nav-label">YOUR ACCOUNT</div>
            <AccountNavigation />
            <div className="account-sidebar-bottom">
              <div className="account-sidebar-note">
                <AccountIcon name="sparkle" />
                <p>Made with care. Kept for you.</p>
              </div>
              <SignOutButton compact />
            </div>
          </aside>
          <main id="account-content" className="account-main">{children}</main>
        </div>
        <footer className="account-footer"><span>CRAFTY · HANDCRAFTED WITH INTENTION</span><span>YOUR JOURNEY, BEAUTIFULLY KEPT</span></footer>
      </div>
    </div>
  );
}
