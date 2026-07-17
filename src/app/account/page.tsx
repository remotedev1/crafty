import Link from "next/link";

import { Container } from "@/components/container";
import { Logo } from "@/components/logo";
import { requireSession } from "@/modules/auth/access";
import { SessionControls } from "@/modules/auth/components/session-controls";
import { SignOutButton } from "@/modules/auth/components/sign-out-button";
import { PERMISSIONS } from "@/modules/auth/permissions";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const access = await requireSession("/account");
  const canOpenAdmin =
    access.user.roles.includes("SUPER_ADMIN") ||
    access.user.permissions.includes(PERMISSIONS.adminAccess);

  return (
    <main>
      <Container className="min-h-screen py-8 sm:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-3">
            {canOpenAdmin ? (
              <Link
                href="/admin"
                className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white"
              >
                Admin dashboard
              </Link>
            ) : null}
            <SignOutButton />
          </div>
        </header>

        <section className="mt-12 grid gap-6 lg:grid-cols-[1fr_0.8fr]">
          <div className="rounded-3xl border bg-surface p-6 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary">
              Customer account
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold">Hello, {access.user.name}</h1>
            <dl className="mt-8 grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">Email</dt>
                <dd className="mt-1 font-semibold">{access.user.email}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Email status</dt>
                <dd className="mt-1 font-semibold">
                  {access.user.emailVerified ? "Verified" : "Not verified"}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Account status</dt>
                <dd className="mt-1 font-semibold">{access.user.status}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">Roles</dt>
                <dd className="mt-1 font-semibold">
                  {access.user.roles.length ? access.user.roles.join(", ") : "No role assigned"}
                </dd>
              </div>
            </dl>
          </div>

          <aside className="rounded-3xl border bg-surface p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Your orders</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Track PhonePe payments, preparation, shipping, and delivery status.
            </p>
            <Link
              href="/account/orders"
              className="mt-6 inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
            >
              View orders
            </Link>
          </aside>

          <aside className="rounded-3xl border bg-surface p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Your wishlist</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Your saved jewellery follows you across devices and can be shared through a private
              link.
            </p>
            <Link
              href="/wishlist"
              className="mt-6 inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
            >
              Open wishlist
            </Link>
          </aside>

          <aside className="rounded-3xl border bg-surface p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Your reviews</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Track review approval, moderator feedback, and edit reviews that need revision.
            </p>
            <Link
              href="/account/reviews"
              className="mt-6 inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
            >
              View reviews
            </Link>
          </aside>

          <aside className="rounded-3xl border bg-surface p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Your requests</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Track product enquiries and custom jewellery briefs submitted while signed in.
            </p>
            <Link
              href="/account/requests"
              className="mt-6 inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-bold hover:bg-surface-muted"
            >
              View requests
            </Link>
          </aside>

          <aside className="rounded-3xl border bg-surface p-6 sm:p-8">
            <h2 className="font-display text-2xl font-semibold">Session security</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              End sessions on lost or shared devices. Password resets revoke all active sessions
              automatically.
            </p>
            <div className="mt-6">
              <SessionControls />
            </div>
          </aside>
        </section>
      </Container>
    </main>
  );
}
