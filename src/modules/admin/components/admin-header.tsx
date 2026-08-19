import Link from "next/link";

import {
  BellIcon,
  ChevronDownIcon,
  MenuIcon,
} from "@/components/icons";

import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { SignOutButton } from "@/modules/auth/components/sign-out-button";

import { AdminBreadcrumbs } from "./admin-breadcrumbs";
import { AdminQuickSearch } from "./admin-quick-search";
import { ThemeToggle } from "./theme-toggle";

export function AdminHeader({
  navigation,
  user,
  mobileOpen,
  onMenuOpen,
}: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  user: Readonly<{
    name: string;
    email: string;
    roles: readonly string[];
  }>;
  mobileOpen: boolean;
  onMenuOpen: () => void;
}>) {
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header
      className="
        admin-header
        sticky top-0 z-30
        border-b
        bg-background/90
        backdrop-blur-xl
      "
    >
      <div
        className="
          flex min-h-16 items-center gap-2
          px-3
          sm:min-h-18 sm:gap-3 sm:px-5
          lg:px-7
          xl:px-8
          2xl:px-10
        "
      >
        {/* Mobile sidebar trigger */}
        <button
          type="button"
          onClick={onMenuOpen}
          className="admin-icon-button lg:hidden"
          aria-controls="admin-sidebar"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Navigation open" : "Open navigation"}
        >
          <MenuIcon />
        </button>

        {/* Breadcrumb */}
        <div className="min-w-0 flex-1 overflow-hidden">
          <AdminBreadcrumbs />
        </div>

        {/* Header actions */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <AdminQuickSearch navigation={navigation} />

          <ThemeToggle />

          {/* Hide notifications on very small screens */}
          <details className="relative hidden sm:block">
            <summary className="admin-icon-button cursor-pointer list-none">
              <BellIcon />

              <span className="sr-only">
                Notifications
              </span>
            </summary>

            <div className="admin-popover right-0 w-[min(22rem,calc(100vw-2rem))]">
              <div className="border-b px-4 py-3">
                <p className="text-sm font-bold">
                  Notifications
                </p>
              </div>

              <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                No new notifications. Low-stock and import
                alerts arrive in a later milestone.
              </p>
            </div>
          </details>

          {/* User menu */}
          <details className="relative">
            <summary
              className="
                flex min-h-11 cursor-pointer list-none
                items-center gap-2 rounded-xl p-1
                transition-colors
                hover:bg-surface-muted
                sm:p-1.5
              "
            >
              <span
                className="
                  grid size-9 shrink-0 place-items-center
                  rounded-xl bg-primary
                  font-display text-sm font-bold
                  text-primary-foreground shadow-sm
                "
              >
                {initials || "C"}
              </span>

              <span className="hidden max-w-36 text-left xl:block">
                <span className="block truncate text-sm font-bold">
                  {user.name}
                </span>

                <span className="block truncate text-xs text-muted-foreground">
                  {user.roles[0]?.replaceAll("_", " ") ??
                    "Account"}
                </span>
              </span>

              <ChevronDownIcon className="hidden size-4 text-muted-foreground xl:block" />
            </summary>

            <div className="admin-popover right-0 w-[min(18rem,calc(100vw-1.5rem))]">
              <div className="border-b px-4 py-3">
                <p className="truncate text-sm font-bold">
                  {user.name}
                </p>

                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {user.email}
                </p>
              </div>

              <div className="p-2">
                <Link
                  href="/account"
                  className="admin-popover-link"
                >
                  Account and sessions
                </Link>

                <Link
                  href="/"
                  className="admin-popover-link"
                >
                  View public website
                </Link>

                <div className="mt-1 border-t pt-2">
                  <SignOutButton compact />
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}