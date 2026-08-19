"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

import { SearchIcon } from "@/components/icons";
import type { AdminNavigationGroup } from "@/config/admin-navigation";

const AdminQuickSearchDialog = dynamic(
  () =>
    import("./admin-quick-search-dialog").then(
      (module) => module.AdminQuickSearchDialog,
    ),
  { ssr: false, loading: () => null },
);

export function AdminQuickSearch({
  navigation,
}: Readonly<{ navigation: readonly AdminNavigationGroup[] }>) {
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
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="admin-search-trigger"
        aria-haspopup="dialog"
      >
        <SearchIcon />
        <span className="hidden sm:inline">Search administration</span>
        <kbd className="hidden rounded-md border bg-surface px-1.5 py-0.5 text-[0.65rem] md:inline">
          Ctrl K
        </kbd>
      </button>

      {open ? (
        <AdminQuickSearchDialog
          navigation={navigation}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
