"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { ArrowUpRightIcon, CloseIcon, ProductIcon, SearchIcon } from "@/components/icons";
import type { AdminNavigationGroup } from "@/config/admin-navigation";
import { AdminNavIcon } from "@/config/iconFix";

import { searchAdminNavigation, type AdminSearchItem } from "./admin-search-index";

export function AdminQuickSearchDialog({ navigation, onClose }: Readonly<{
  navigation: readonly AdminNavigationGroup[];
  onClose: () => void;
}>) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const items = useMemo<AdminSearchItem[]>(() => navigation.flatMap((group) => group.items.map((item) => ({ ...item, group: group.label }))), [navigation]);
  const matches = useMemo(() => searchAdminNavigation(items, query), [items, query]);
  const searching = query.trim().length > 0;
  const matchesToShow = searching ? matches.slice(0, 10) : matches.slice(0, 8);
  const canSearchProducts = items.some((item) => item.href === "/admin/products");
  const productSearchHref = searching && canSearchProducts ? `/admin/products?q=${encodeURIComponent(query.trim())}` : null;
  const choices = [
    ...matchesToShow.map((item) => ({ ...item, kind: "page" as const })),
    ...(productSearchHref ? [{ title: `Search products for “${query.trim()}”`, description: "Find jewellery by product name, SKU or barcode", href: productSearchHref, group: "Catalog search", icon: "products" as const, kind: "product" as const }] : []),
  ];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  function closeDialog() { dialogRef.current?.close(); }
  function navigate(href: string) { closeDialog(); router.push(href); }

  return (
    <dialog
      ref={dialogRef}
      className="admin-command-dialog"
      aria-labelledby="admin-search-title"
      aria-describedby="admin-search-help"
      onClose={onClose}
      onCancel={(event) => { event.preventDefault(); closeDialog(); }}
      onClick={(event) => { if (event.target === dialogRef.current) closeDialog(); }}
    >
      <div className="admin-command-panel">
        <div className="border-b px-4 pb-4 pt-5 sm:px-6">
          <div className="mb-3 flex items-center justify-between">
            <div><p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-primary">Quick navigation</p><h2 id="admin-search-title" className="mt-0.5 font-display text-2xl font-semibold">Where would you like to go?</h2></div>
            <button type="button" onClick={closeDialog} className="admin-icon-button" aria-label="Close search"><CloseIcon className="size-4" /></button>
          </div>
          <p id="admin-search-help" className="mb-3 text-xs text-muted-foreground">Find tools by name or purpose, or look up jewellery by SKU.</p>
          <div className="admin-command-input-wrap flex items-center gap-3 rounded-xl border px-3">
            <SearchIcon className="shrink-0 text-primary" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex((index) => Math.min(index + 1, choices.length - 1)); }
                if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex((index) => Math.max(index - 1, 0)); }
                if (event.key === "Enter" && choices[activeIndex]) { event.preventDefault(); navigate(choices[activeIndex].href); }
              }}
              className="h-12 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
              placeholder="Try ‘orders’, ‘stock’, ‘product SKU’..."
              aria-label="Search administration"
              aria-controls="admin-search-results"
              aria-autocomplete="list"
              role="combobox"
              aria-expanded={true}
              aria-activedescendant={choices[activeIndex] ? `admin-search-option-${activeIndex}` : undefined}
              autoComplete="off"
            />
            {searching ? <button type="button" onClick={() => { setQuery(""); setActiveIndex(0); inputRef.current?.focus(); }} className="text-xs font-semibold text-primary">Clear</button> : null}
          </div>
        </div>
        <div className="admin-command-results max-h-[min(55vh,30rem)] overflow-y-auto p-3 sm:p-4" id="admin-search-results" role="listbox" aria-label="Search destinations">
          <p className="px-2 pb-2 text-[0.65rem] font-bold uppercase tracking-[0.15em] text-muted-foreground">{searching ? `${choices.length} ${choices.length === 1 ? "result" : "results"}` : "Suggested destinations"}</p>
          <p className="sr-only" role="status" aria-live="polite">{choices.length} search results</p>
          {choices.length ? (
            <ul className="space-y-1">
              {choices.map((item, index) => (
                <li key={`${item.kind}-${item.href}`}>
                  <Link
                    id={`admin-search-option-${index}`}
                    role="option"
                    aria-selected={activeIndex === index}
                    href={item.href}
                    onClick={closeDialog}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`admin-command-result flex items-center gap-3 rounded-xl px-3 py-3 ${activeIndex === index ? "is-selected" : ""}`}
                  >
                    <span className="admin-command-result-icon grid size-10 shrink-0 place-items-center rounded-xl"><AdminNavIcon name={item.icon} className="size-5" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.group} · {item.description}</span></span>
                    <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-4 py-12 text-center"><SearchIcon className="mx-auto size-7 text-primary" /><p className="mt-3 font-semibold">Nothing matched that search.</p><p className="mt-1 text-sm text-muted-foreground">Try a shorter word such as “stock”, “users”, or “orders”.</p></div>
          )}
        </div>
        <footer className="admin-command-help flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 text-[0.7rem] text-muted-foreground">
          <span><kbd>↑</kbd> <kbd>↓</kbd> choose <span className="mx-1">·</span> <kbd>↵</kbd> open <span className="mx-1">·</span> <kbd>Esc</kbd> close</span>
          {canSearchProducts ? <Link href="/admin/products" onClick={closeDialog} className="font-semibold text-primary hover:underline"><ProductIcon className="mr-1 inline size-3.5" /> Product catalogue</Link> : null}
        </footer>
      </div>
    </dialog>
  );
}
