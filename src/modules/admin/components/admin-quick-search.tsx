"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { CloseIcon, SearchIcon } from "@/components/icons";
import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { AdminNavIcon } from "@/config/iconFix";

type SearchItem = AdminNavigationGroup["items"][number] & { group: string };

export function AdminQuickSearch({
  navigation,
}: Readonly<{ navigation: readonly AdminNavigationGroup[] }>) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  const items = useMemo<SearchItem[]>(
    () =>
      navigation.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))),
    [navigation],
  );

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items;

    return items.filter((item) =>
      [item.title, item.description, item.group, ...(item.keywords ?? [])]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [items, query]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openDialog();
      }
    }

    document.addEventListener("keydown", handleShortcut);
    return () => document.removeEventListener("keydown", handleShortcut);
  }, []);

  function openDialog() {
    dialogRef.current?.showModal();
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function closeDialog() {
    dialogRef.current?.close();
    setQuery("");
  }

  function navigate(href: string) {
    closeDialog();
    router.push(href);
  }

  return (
    <>
      <button type="button" onClick={openDialog} className="admin-search-trigger">
        <SearchIcon />
        <span className="hidden sm:inline">Search administration</span>
        <kbd className="hidden rounded-md border bg-surface px-1.5 py-0.5 text-[0.65rem] md:inline">
          Ctrl K
        </kbd>
      </button>

      <dialog ref={dialogRef} className="admin-command-dialog" onClose={() => setQuery("")}>
        <div className="admin-command-panel">
          <header className="flex items-center gap-3 border-b px-4 py-3">
            <SearchIcon className="text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && results[0]) navigate(results[0].href);
              }}
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
              placeholder="Search pages and tools…"
              aria-label="Search administration"
            />
            <button type="button" onClick={closeDialog} className="admin-icon-button size-8">
              <CloseIcon className="size-4" />
              <span className="sr-only">Close search</span>
            </button>
          </header>

          <div className="max-h-[60vh] overflow-y-auto p-2">
            {results.length ? (
              <ul className="space-y-1">
                {results.map((item) => {
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={closeDialog}
                        className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-surface-muted"
                      >
                        <span className="grid size-9 place-items-center rounded-xl bg-primary-soft text-primary">
                          <AdminNavIcon name={item.icon} className="size-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold">{item.title}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.group} · {item.description}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No matching administration pages.
              </p>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
