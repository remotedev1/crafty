import type { ReactNode } from "react";
import Link from "next/link";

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
  return (
    <main className="auth-experience">
      <div className="auth-container">
        <header className="auth-topbar">
          <Logo />
          <Link href="/" className="auth-back-link">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="m14 6-6 6 6 6M8 12h13" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="auth-back-desktop">Back to the boutique</span>
            <span className="auth-back-mobile">Shop</span>
          </Link>
        </header>

        <section className="auth-frame" aria-labelledby="auth-page-title">
          <aside className="auth-editorial" aria-label="Crafty craftsmanship">
            <div className="auth-editorial-top">
              <span>Crafted to be cherished</span>
              <span className="auth-editorial-emblem" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
                  <path d="M12 1.5 15.6 8.4 22.5 12l-6.9 3.6L12 22.5l-3.6-6.9L1.5 12l6.9-3.6L12 1.5Z" />
                  <circle cx="12" cy="12" r="2.7" />
                </svg>
              </span>
            </div>
            {visual ? (
              <div className="auth-editorial-body">
                <p className="auth-editorial-kicker">{visual.eyebrow}</p>
                <h2>{visual.title}</h2>
                <p className="auth-editorial-description">{visual.description}</p>
              </div>
            ) : (
              <div className="auth-editorial-body">
                <p className="auth-editorial-kicker">The Crafty experience</p>
                <h2>Every piece tells a story.</h2>
                <p className="auth-editorial-description">A place for meaningful pieces and the moments they hold.</p>
              </div>
            )}
            <div className="auth-editorial-footer">
              <p>{visual?.points?.join(" · ") ?? "Timeless design · Thoughtful details"}</p>
              <span className="auth-editorial-index">CRAFTY / 01</span>
            </div>
          </aside>

          <div className="auth-form-panel">
            <div className="auth-form-inner">
              <p className="auth-form-kicker">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
                  <path d="M12 2 15 9l7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" />
                </svg>
                Your Crafty account
              </p>
              <div className="auth-form-rule" aria-hidden="true" />
              <h1 className="auth-form-title" id="auth-page-title">{title}</h1>
              <p className="auth-form-description">{description}</p>
              <div className="auth-form-body">{children}</div>
              {footer ? <div className="auth-form-footer">{footer}</div> : null}
            </div>
          </div>
        </section>
        <div className="auth-bottomline">
          <span>© {new Date().getFullYear()} Crafty · Made for the moments that matter</span>
          <span>Handcrafted with intention</span>
        </div>
      </div>
    </main>
  );
}
