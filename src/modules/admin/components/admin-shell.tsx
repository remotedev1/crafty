"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { AdminNavigationGroup } from "@/config/admin-navigation";

import { AdminHeader } from "./admin-header";
import { AdminSidebar } from "./admin-sidebar";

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

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setCollapsed(localStorage.getItem("crafty-admin-sidebar") === "collapsed");
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      localStorage.setItem("crafty-admin-sidebar", next ? "collapsed" : "expanded");
      return next;
    });
  }

  return (
    <div className="min-h-screen lg:flex">
      <a href="#admin-content" className="skip-link">
        Skip to main content
      </a>
      <AdminSidebar
        navigation={navigation}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCollapse={toggleCollapsed}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="min-w-0 flex-1">
        <AdminHeader navigation={navigation} user={user} onMenuOpen={() => setMobileOpen(true)} />
        <main id="admin-content" className="admin-content px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="mx-auto w-full max-w-[96rem]">{children}</div>
        </main>
      </div>
    </div>
  );
}
