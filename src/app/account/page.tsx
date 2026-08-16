import Link from "next/link";

import { Container } from "@/components/container";
import { Logo } from "@/components/logo";
import {
  ACCOUNT_DESTINATIONS,
  canAccessAdmin,
  getAccountFirstName,
  getAccountInitials,
  getEmailVerificationLabel,
} from "@/modules/auth/account-overview";
import { requireSession } from "@/modules/auth/access";
import { SessionControls } from "@/modules/auth/components/session-controls";
import { SignOutButton } from "@/modules/auth/components/sign-out-button";

export const dynamic = "force-dynamic";

function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4" fill="none">
      <path d="M4 10h12m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function AccountPage() {
  const access = await requireSession("/account");
  const canOpenAdmin = canAccessAdmin(access.user);
  const firstName = getAccountFirstName(access.user.name);
  const initials = getAccountInitials(access.user.name);

  return (
    <main className="min-h-screen bg-background">
      <Container className="py-6 sm:py-10 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            {canOpenAdmin ? (
              <Link
                href="/admin"
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Admin dashboard
              </Link>
            ) : null}
            <SignOutButton />
          </div>
        </header>

        <section className="mt-8 overflow-hidden rounded-[2rem] border bg-surface sm:mt-10" data-testid="account-hero">
          <div className="grid gap-0 lg:grid-cols-[1.35fr_0.65fr]">
            <div className="p-6 sm:p-9 lg:p-12">
              <div className="flex items-center gap-4">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-black tracking-[0.08em] text-white sm:size-16">
                  {initials}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Your Crafty account</p>
                  <p className="mt-1 text-sm text-muted-foreground">{access.user.email}</p>
                </div>
              </div>

              <h1 className="mt-7 max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">
                Welcome back, {firstName}.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
                Keep track of your jewellery journey in one place—from saved pieces and enquiries to orders and reviews.
              </p>
            </div>

            <div className="border-t bg-surface-muted p-6 sm:p-8 lg:border-l lg:border-t-0">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Account status</p>
              <dl className="mt-5 space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-sm text-muted-foreground">Profile</dt>
                  <dd className="rounded-full border bg-surface px-3 py-1 text-xs font-bold">{access.user.status === "ACTIVE" ? "Active" : access.user.status}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-sm text-muted-foreground">Email</dt>
                  <dd className="text-right text-sm font-semibold">{getEmailVerificationLabel(access.user.emailVerified)}</dd>
                </div>
                <div className="border-t pt-5">
                  <p className="text-xs leading-5 text-muted-foreground">
                    We keep internal roles and permissions out of the customer profile. Access is still enforced server-side.
                  </p>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section className="mt-10" aria-labelledby="account-destinations-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Account</p>
              <h2 id="account-destinations-heading" className="mt-2 font-display text-3xl font-semibold">
                Everything in one place
              </h2>
            </div>
            <Link href="/shop" className="text-sm font-bold text-primary underline-offset-4 hover:underline">
              Continue shopping
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {ACCOUNT_DESTINATIONS.map((item, index) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex min-h-56 flex-col rounded-3xl border bg-surface p-6 transition-transform hover:-translate-y-0.5 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                data-testid={`account-destination-${index + 1}`}
              >
                <span className="text-xs font-bold tabular-nums text-muted-foreground">0{index + 1}</span>
                <h3 className="mt-8 font-display text-2xl font-semibold">{item.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{item.description}</p>
                <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-primary">
                  {item.action}
                  <ArrowIcon />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-10 grid gap-5 lg:grid-cols-[1fr_0.8fr]" aria-labelledby="security-heading">
          <div className="rounded-3xl border bg-surface p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Security</p>
            <h2 id="security-heading" className="mt-2 font-display text-3xl font-semibold">Protect your account</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
              End sessions on devices you no longer use. Password resets already revoke every active session automatically.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/account/security"
                className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Security settings
              </Link>
            </div>
            <div className="mt-5 border-t pt-5">
              <SessionControls />
            </div>
          </div>

          <aside className="rounded-3xl border bg-surface-muted p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Privacy by design</p>
            <h2 className="mt-2 font-display text-2xl font-semibold">Your access stays server-enforced.</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Customer pages require an active server-validated session. Administrative access is granted by permissions, not by links being visible in the interface.
            </p>
          </aside>
        </section>
      </Container>
    </main>
  );
}
