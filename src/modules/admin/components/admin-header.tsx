"use client";

import Link from "next/link";

import { MenuIcon } from "@/components/icons";
import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { SignOutButton } from "@/modules/auth/components/sign-out-button";

import { AdminBreadcrumbs } from "./admin-breadcrumbs";
import { AdminQuickSearch } from "./admin-quick-search";
import { ThemeToggle } from "./theme-toggle";

export function AdminHeader({
  navigation, user, mobileOpen, onMenuOpen,
}: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  user: Readonly<{ name: string; email: string; roles: readonly string[] }>;
  mobileOpen: boolean;
  onMenuOpen: () => void;
}>) {
  const initials = user.name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "C";

  return (
    <header className="admin-studio-header sticky top-0 z-30 border-b bg-background/95 backdrop-blur-xl">
      <div className="flex min-h-[4.65rem] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8 xl:px-10">
        <button type="button" onClick={onMenuOpen} className="admin-icon-button lg:hidden" aria-controls="admin-sidebar" aria-expanded={mobileOpen} aria-label="Open administration navigation"><MenuIcon /></button>
        <div className="min-w-0 flex-1"><AdminBreadcrumbs /></div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <AdminQuickSearch navigation={navigation} />
          <ThemeToggle />
          <details className="admin-studio-profile relative">
            <summary className="flex size-10 cursor-pointer list-none items-center justify-center rounded-xl transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus" aria-label={`Account menu for ${user.name}`}>
              <span className="admin-studio-avatar grid size-9 shrink-0 place-items-center rounded-xl text-xs font-bold">{initials}</span>
            </summary>
            <div className="admin-popover right-0 w-[min(18rem,calc(100vw-1.5rem))]">
              <div className="border-b px-4 py-4"><p className="truncate text-sm font-bold">{user.name}</p><p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p></div>
              <div className="p-2">
                <Link href="/account/security/sessions" className="admin-popover-link">Account security &amp; devices</Link>
                <Link href="/" target="_blank" rel="noopener noreferrer" className="admin-popover-link">View storefront</Link>
                <div className="mt-1 border-t pt-2"><SignOutButton compact /></div>
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
