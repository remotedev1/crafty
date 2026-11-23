"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CloseIcon, CollapseIcon, DashboardIcon } from "@/components/icons";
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
  const links = navigation.flatMap((group) => group.items);
  const activeHref = links
    .filter((item) => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      <button
        type="button"
        aria-label="Close navigation overlay"
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        onClick={onMobileClose}
        className={cn("fixed inset-0 z-40 bg-black/55 backdrop-blur-[3px] transition-opacity duration-200 lg:hidden", mobileOpen ? "opacity-100" : "pointer-events-none opacity-0")}
      />
      <aside
        id="admin-sidebar"
        aria-label="Administration navigation"
        aria-hidden={!interactive}
        inert={!interactive}
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          "admin-studio-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(18.5rem,90vw)] flex-col overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-2xl transition-[width,transform] duration-200 ease-out",
          "lg:sticky lg:top-0 lg:z-20 lg:h-dvh lg:shrink-0 lg:translate-x-0 lg:shadow-none",
          collapsed ? "lg:w-[5.25rem]" : "lg:w-[18.5rem]",
          mobileOpen ? "translate-x-0" : "max-lg:-translate-x-full",
        )}
      >
        <div className={cn("admin-studio-brand flex h-[4.65rem] shrink-0 items-center gap-2 border-b px-3.5", collapsed && "lg:justify-center lg:px-2")}>
          <Link href="/admin" onClick={onMobileClose} title="Crafty dashboard" className={cn("flex min-w-0 flex-1 items-center gap-2.5", collapsed && "lg:hidden")}>
            <span className="admin-studio-logo grid size-10 shrink-0 place-items-center rounded-xl text-xl" aria-hidden="true">✦</span>
            <span className="min-w-0">
              <span className="block font-display text-[1.5rem] font-semibold leading-none tracking-tight">Crafty<span className="text-primary">.</span></span>
              <span className="mt-1 block truncate text-[0.59rem] font-bold uppercase tracking-[0.18em] text-muted-foreground">Studio administration</span>
            </span>
          </Link>
          <button type="button" onClick={onMobileClose} className="admin-icon-button ml-auto lg:hidden" aria-label="Close navigation"><CloseIcon /></button>
          <button
            type="button"
            onClick={onCollapse}
            className={cn("admin-studio-collapse hidden size-10 shrink-0 items-center justify-center rounded-xl lg:inline-flex", collapsed && "lg:mx-auto")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-controls="admin-sidebar"
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <CollapseIcon className={cn("size-5 transition-transform duration-200", collapsed && "rotate-180")} />
          </button>
        </div>

        <nav aria-label="Administration" className={cn("admin-studio-nav min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-5", collapsed && "lg:px-2")}>
          {navigation.map((group) => (
            <section key={group.label} className="mb-5 last:mb-0">
              <p className={cn("mb-2 px-3 text-[0.63rem] font-bold uppercase tracking-[0.19em] text-muted-foreground", collapsed && "lg:sr-only")}>
                {group.label}
              </p>
              {collapsed ? <div className="mx-auto mb-3 hidden h-px w-8 bg-border lg:block" aria-hidden="true" /> : null}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = activeHref === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onMobileClose}
                        title={collapsed ? item.title : undefined}
                        aria-label={collapsed ? item.title : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn("admin-studio-nav-link group relative flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-[0.85rem] font-semibold transition-colors", active ? "is-active" : "hover:bg-sidebar-hover", collapsed && "lg:justify-center lg:gap-0 lg:px-2")}
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg"><AdminNavIcon name={item.icon} className="size-[1.15rem]" /></span>
                        <span className={cn("min-w-0 flex-1 truncate", collapsed && "lg:sr-only")}>{item.title}</span>
                        {active ? <span className={cn("size-1.5 shrink-0 rounded-full bg-current", collapsed && "lg:hidden")} aria-hidden="true" /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>

        <div className="shrink-0 border-t px-3 py-3">
          {links.some((item) => item.href === "/admin") ? (
            <Link href="/admin" onClick={onMobileClose} title="Dashboard" className={cn("admin-studio-sidebar-home flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold", collapsed && "lg:justify-center lg:px-2")}>
              <DashboardIcon className="size-5 shrink-0" /><span className={cn(collapsed && "lg:sr-only")}>Workspace home</span>
            </Link>
          ) : null}
        </div>
      </aside>
    </>
  );
}
