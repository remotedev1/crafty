"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CloseIcon, CollapseIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { cn } from "@/lib/cn";
import { AdminNavIcon } from "@/config/iconFix";

export function AdminSidebar({
  navigation,
  collapsed,
  mobileOpen,
  onCollapse,
  onMobileClose,
}: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  collapsed: boolean;
  mobileOpen: boolean;
  onCollapse: () => void;
  onMobileClose: () => void;
}>) {
  const pathname = usePathname();

  return (
    <>
      <button
        type="button"
        aria-label="Close navigation"
        onClick={onMobileClose}
        className={cn(
          "fixed inset-0 z-40 bg-black/45 backdrop-blur-sm transition-opacity lg:hidden",
          mobileOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        id="admin-sidebar"
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          "admin-sidebar fixed inset-y-0 left-0 z-50 flex w-[18rem] flex-col border-r bg-sidebar shadow-2xl transition-transform duration-200 lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:translate-x-0 lg:shadow-none",
          collapsed ? "lg:w-[5.25rem]" : "lg:w-[18rem]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-20 items-center justify-between gap-3 border-b px-5">
          <div className={cn("min-w-0 overflow-hidden", collapsed && "lg:w-10")}>
            <Logo compact={collapsed} />
          </div>
          <button type="button" onClick={onMobileClose} className="admin-icon-button lg:hidden">
            <CloseIcon />
            <span className="sr-only">Close navigation</span>
          </button>
        </div>

        <nav aria-label="Administration" className="flex-1 overflow-y-auto px-3 py-5">
          {navigation.map((group) => (
            <section key={group.label} className="mb-6 last:mb-0">
              <h2
                className={cn(
                  "mb-2 px-3 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-muted-foreground transition-opacity",
                  collapsed && "lg:h-0 lg:overflow-hidden lg:opacity-0",
                )}
              >
                {group.label}
              </h2>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const active =
                    item.href === "/admin"
                      ? pathname === item.href
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onMobileClose}
                        title={collapsed ? item.title : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-sidebar-foreground hover:bg-sidebar-hover",
                          collapsed && "lg:justify-center",
                        )}
                      >
                        <AdminNavIcon name={item.icon} className="size-5" />
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate transition-opacity",
                            collapsed && "lg:hidden",
                          )}
                        >
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>

        <div className="hidden border-t p-3 lg:block">
          <button
            type="button"
            onClick={onCollapse}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground hover:bg-sidebar-hover hover:text-foreground",
              collapsed && "justify-center",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <CollapseIcon className={cn("transition-transform", collapsed && "rotate-180")} />
            <span className={cn(collapsed && "hidden")}>Collapse sidebar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
