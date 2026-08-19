"use client";

import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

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
  user: Readonly<{
    name: string;
    email: string;
    roles: readonly string[];
  }>;
  children: ReactNode;
}>) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopNavigation, setDesktopNavigation] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const saved = localStorage.getItem(
        SIDEBAR_STORAGE_KEY,
      );

      setCollapsed(saved === "collapsed");
    });

    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    const previousOverflow =
      document.body.style.overflow;

    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown,
    );

    return () => {
      document.body.style.overflow =
        previousOverflow;

      window.removeEventListener(
        "keydown",
        handleKeyDown,
      );
    };
  }, [mobileOpen]);

  useEffect(() => {
    const media = window.matchMedia(
      "(min-width: 1024px)",
    );

    setDesktopNavigation(media.matches);

    function handleDesktopChange(
      event: MediaQueryListEvent,
    ) {
      setDesktopNavigation(event.matches);
      if (event.matches) {
        setMobileOpen(false);
      }
    }

    media.addEventListener(
      "change",
      handleDesktopChange,
    );

    return () => {
      media.removeEventListener(
        "change",
        handleDesktopChange,
      );
    };
  }, []);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;

      localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        next ? "collapsed" : "expanded",
      );

      return next;
    });
  }

  return (
    <div className="min-h-dvh bg-background lg:flex">
      <a
        href="#admin-content"
        className="skip-link"
      >
        Skip to main content
      </a>

      <AdminSidebar
        navigation={navigation}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCollapse={toggleCollapsed}
        onMobileClose={() =>
          setMobileOpen(false)
        }
        interactive={desktopNavigation || mobileOpen}
      />

      <div className="min-w-0 flex-1">
        <AdminHeader
          navigation={navigation}
          user={user}
          mobileOpen={mobileOpen}
          onMenuOpen={() =>
            setMobileOpen(true)
          }
        />

        <main
          id="admin-content"
          className="
            admin-content
            px-3 py-4
            sm:px-5 sm:py-6
            md:px-6
            lg:px-7 lg:py-7
            xl:px-8
            2xl:px-10
          "
        >
          <div className="mx-auto w-full max-w-[100rem]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}