"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import type { AdminNavigationGroup } from "@/config/admin-navigation";

import { AdminHeader } from "./admin-header";
import { AdminSidebar } from "./admin-sidebar";

const SIDEBAR_STORAGE_KEY = "crafty-admin-sidebar";

export function AdminShell({
  navigation,
  user,
  children,
}: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  user: Readonly<{ name: string; email: string; roles: readonly string[] }>;
  children: ReactNode;
}>) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopNavigation, setDesktopNavigation] = useState(false);
  const [sidebarReady, setSidebarReady] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try { setCollapsed(localStorage.getItem(SIDEBAR_STORAGE_KEY) === "collapsed"); } catch { /* private browsing */ }
      setSidebarReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const frame = requestAnimationFrame(() => setDesktopNavigation(media.matches));
    const handleChange = (event: MediaQueryListEvent) => {
      setDesktopNavigation(event.matches);
      if (event.matches) setMobileOpen(false);
    };
    media.addEventListener("change", handleChange);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    if (!sidebarReady) return;
    try { localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "collapsed" : "expanded"); } catch { /* private browsing */ }
  }, [collapsed, sidebarReady]);

  function toggleCollapsed() {
    setCollapsed((previous) => !previous);
  }

  return (
    <div className="admin-studio min-h-dvh bg-background lg:flex">
      <a href="#admin-content" className="skip-link">Skip to main content</a>
      <AdminSidebar
        navigation={navigation}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCollapse={toggleCollapsed}
        onMobileClose={() => setMobileOpen(false)}
        interactive={desktopNavigation || mobileOpen}
      />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <AdminHeader
          navigation={navigation}
          user={user}
          mobileOpen={mobileOpen}
          onMenuOpen={() => setMobileOpen(true)}
        />
        <main id="admin-content" className="admin-content flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 xl:px-10">
          <div className="mx-auto w-full max-w-[96rem]">{children}</div>
        </main>
        <footer className="admin-studio-footer px-4 py-4 sm:px-6 lg:px-8 xl:px-10" aria-label="Admin footer">
          <div className="mx-auto flex w-full max-w-[96rem] flex-wrap items-center justify-between gap-x-6 gap-y-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2"><span className="admin-studio-footer-mark" aria-hidden="true">✦</span><span>Crafty Studio</span><span aria-hidden="true">·</span><span>Made for thoughtful commerce</span></div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/admin/documentation" className="hover:text-primary">Help &amp; documentation</Link>
              {navigation.some((group) => group.items.some((item) => item.href === "/admin/settings")) ? <Link href="/admin/settings" className="hover:text-primary">Settings</Link> : null}
              <Link href="/" target="_blank" rel="noopener noreferrer" className="hover:text-primary">View storefront ↗</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
