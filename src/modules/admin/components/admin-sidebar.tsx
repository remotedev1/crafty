"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CloseIcon, CollapseIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { AdminNavIcon } from "@/config/iconFix";
import { cn } from "@/lib/cn";

export function AdminSidebar({
  navigation,
  collapsed,
  mobileOpen,
  onCollapse,
  onMobileClose,
  interactive,
}: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  collapsed: boolean;
  mobileOpen: boolean;
  onCollapse: () => void;
  onMobileClose: () => void;
  interactive: boolean;
}>) {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile backdrop */}
      <button
        type="button"
        aria-label="Close navigation"
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        onClick={onMobileClose}
        className={cn(
          "fixed inset-0 z-40 bg-black/45 backdrop-blur-sm transition-opacity duration-200 lg:hidden",
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        id="admin-sidebar"
        aria-label="Administration navigation"
        aria-hidden={!interactive}
        inert={!interactive}
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          /*
           * Mobile:
           * fixed off-canvas drawer.
           *
           * Desktop:
           * sticky sidebar participating in normal flex layout.
           */
          "admin-sidebar fixed inset-y-0 left-0 z-50 flex",
          "w-[min(18rem,88vw)] flex-col",
          "border-r bg-sidebar text-sidebar-foreground shadow-2xl",
          "transition-[width,transform] duration-200 ease-out",

          /*
           * Desktop state completely overrides the mobile transform.
           */
          "lg:sticky lg:top-0 lg:z-20 lg:h-dvh lg:shrink-0 lg:translate-x-0 lg:shadow-none",

          collapsed ? "lg:w-21" : "lg:w-[18rem]",

          /*
           * Off-canvas only applies on smaller screens.
           * On desktop the sidebar should remain visible regardless of the mobile toggle state.
           */
          mobileOpen ? "translate-x-0" : "max-lg:-translate-x-full",
          "lg:translate-x-0",
        )}
      >
        {/* Logo / mobile close */}
        <div
          className={cn(
            "flex min-h-20 shrink-0 items-center gap-3 border-b",
            "px-4 sm:px-5",
            collapsed && "lg:justify-center lg:px-3",
          )}
        >
          <div className={cn("min-w-0 flex-1 overflow-hidden", collapsed && "lg:flex-none")}>
            {/*
             * compact only hides the logo text at lg+.
             * Mobile still receives the full Crafty logo.
             */}
            <Logo compact={collapsed} />
          </div>

          <button
            type="button"
            onClick={onMobileClose}
            className="admin-icon-button lg:hidden"
            aria-label="Close navigation"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Administration"
          className={cn(
            "flex-1 overflow-y-auto overscroll-contain py-4",
            collapsed ? "px-2 lg:px-2" : "px-3",
          )}
        >
          {navigation.map((group) => (
            <section
              key={group.label}
              className={cn("last:mb-0", collapsed ? "mb-2 lg:mb-3" : "mb-5")}
            >
              {/* Group heading */}
              <div
                className={cn(
                  "mb-1.5 px-3",
                  "text-[0.65rem] font-bold uppercase tracking-[0.18em]",
                  "text-muted-foreground",
                  collapsed && "lg:hidden",
                )}
              >
                {group.label}
              </div>

              {/* Small separator for collapsed mode */}
              {collapsed ? (
                <div
                  className="mx-auto mb-2 hidden h-px w-7 bg-border lg:block"
                  aria-hidden="true"
                />
              ) : null}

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
                        title={collapsed ? `${item.title} — ${item.description}` : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex min-h-11 items-center gap-3 rounded-xl",
                          "px-3 text-sm font-semibold",
                          "transition-colors duration-150",

                          active
                            ? "bg-primary text-primary-foreground shadow-sm"
                            : "text-sidebar-foreground hover:bg-sidebar-hover",

                          collapsed && "lg:justify-center lg:px-2",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-8 shrink-0 place-items-center rounded-lg",
                            "transition-colors",

                            active
                              ? "bg-white/10 text-primary-foreground"
                              : "text-muted-foreground group-hover:text-foreground",
                          )}
                        >
                          <AdminNavIcon name={item.icon} className="size-5" />
                        </span>

                        <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:hidden")}>
                          {item.title}
                        </span>

                        {/* Current route indicator */}
                        {active ? (
                          <span
                            className={cn(
                              "absolute right-2 size-1.5 rounded-full bg-current",
                              collapsed && "lg:right-1",
                            )}
                            aria-hidden="true"
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>

        {/* Collapse control - desktop only */}
        <div className={cn("hidden shrink-0 border-t p-3 lg:block", collapsed && "lg:px-2")}>
          <button
            type="button"
            onClick={onCollapse}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-xl",
              "px-3 text-sm font-semibold text-muted-foreground",
              "transition-colors",
              "hover:bg-sidebar-hover hover:text-foreground",

              collapsed && "justify-center px-2",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
          >
            <CollapseIcon
              className={cn(
                "size-5 shrink-0 transition-transform duration-200",
                collapsed && "rotate-180",
              )}
            />

            <span className={cn(collapsed && "hidden")}>Collapse sidebar</span>
          </button>
        </div>
      </aside>
    </>
  );
}
