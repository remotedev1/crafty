import Link from "next/link";

import { BellIcon, ChevronDownIcon, MenuIcon } from "@/components/icons";
import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { SignOutButton } from "@/modules/auth/components/sign-out-button";

import { AdminBreadcrumbs } from "./admin-breadcrumbs";
import { AdminQuickSearch } from "./admin-quick-search";
import { ThemeToggle } from "./theme-toggle";

export function AdminHeader({
  navigation,
  user,
  onMenuOpen,
}: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  user: Readonly<{ name: string; email: string; roles: readonly string[] }>;
  onMenuOpen: () => void;
}>) {
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="admin-header sticky top-0 z-30 flex h-20 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur-xl sm:px-6">
      <button
        type="button"
        onClick={onMenuOpen}
        className="admin-icon-button lg:hidden"
        aria-controls="admin-sidebar"
        aria-label="Open navigation"
      >
        <MenuIcon />
      </button>

      <div className="min-w-0 flex-1">
        <AdminBreadcrumbs />
      </div>

      <AdminQuickSearch navigation={navigation} />
      <ThemeToggle />

      <details className="relative hidden sm:block">
        <summary className="admin-icon-button cursor-pointer list-none">
          <BellIcon />
          <span className="sr-only">Notifications</span>
        </summary>
        <div className="admin-popover right-0 w-80">
          <div className="border-b px-4 py-3">
            <p className="text-sm font-bold">Notifications</p>
          </div>
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No new notifications. Low-stock and import alerts arrive in a later milestone.
          </p>
        </div>
      </details>

      <details className="relative">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl p-1.5 hover:bg-surface-muted">
          <span className="grid size-9 place-items-center rounded-xl bg-primary font-display text-sm font-bold text-primary-foreground">
            {initials || "C"}
          </span>
          <span className="hidden max-w-36 text-left md:block">
            <span className="block truncate text-sm font-bold">{user.name}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {user.roles[0]?.replaceAll("_", " ") ?? "Account"}
            </span>
          </span>
          <ChevronDownIcon className="hidden size-4 text-muted-foreground md:block" />
        </summary>
        <div className="admin-popover right-0 w-64">
          <div className="border-b px-4 py-3">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <div className="p-2">
            <Link href="/account" className="admin-popover-link">
              Account and sessions
            </Link>
            <Link href="/" className="admin-popover-link">
              View public website
            </Link>
            <div className="mt-1 border-t pt-2">
              <SignOutButton compact />
            </div>
          </div>
        </div>
      </details>
    </header>
  );
}
