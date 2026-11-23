"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { SearchIcon } from "@/components/icons";
import type { AdminNavigationGroup } from "@/config/admin-navigation";

const AdminQuickSearchDialog = dynamic(
  () => import("./admin-quick-search-dialog").then((module) => module.AdminQuickSearchDialog),
  { ssr: false, loading: () => null },
);

export function AdminQuickSearch({ navigation }: Readonly<{ navigation: readonly AdminNavigationGroup[] }>) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="admin-search-trigger" aria-haspopup="dialog" aria-label="Search administration pages and products">
        <SearchIcon className="size-[1.1rem]" />
        <span className="hidden text-left sm:inline">Search pages, products...</span>
        <kbd className="admin-search-shortcut hidden rounded-md px-1.5 py-1 text-[0.64rem] font-semibold md:inline">⌘ / Ctrl K</kbd>
      </button>
      {open ? <AdminQuickSearchDialog navigation={navigation} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
