"use client";

import { useEffect, useState, type ChangeEvent } from "react";

type ThemePreference = "system" | "light" | "dark";

function isThemePreference(value: string | undefined | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function applyTheme(preference: ThemePreference) {
  const dark = preference === "dark" ||
    (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const root = document.documentElement;
  root.dataset.themePreference = preference;
  root.dataset.theme = dark ? "dark" : "light";
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
}

/** One text-based appearance selector; no redundant header icons. */
export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    // The head script already selected the correct colours before hydration.
    const initial = document.documentElement.dataset.themePreference;
    const stored = (() => {
      try { return localStorage.getItem("crafty-theme"); } catch { return null; }
    })();
    const resolved = isThemePreference(initial) ? initial : isThemePreference(stored) ? stored : "system";
    const frame = requestAnimationFrame(() => {
      setPreference(resolved);
      applyTheme(resolved);
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      if (document.documentElement.dataset.themePreference === "system") applyTheme("system");
    };
    media.addEventListener("change", onSystemChange);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", onSystemChange);
    };
  }, []);

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.target.value;
    if (!isThemePreference(next)) return;
    setPreference(next);
    applyTheme(next);
    try { localStorage.setItem("crafty-theme", next); } catch { /* storage disabled */ }
  }

  return (
    <label className="admin-appearance-control inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border px-2 sm:px-3">
      <span className="hidden text-xs font-medium text-muted-foreground xl:inline">Appearance</span>
      <select
        aria-label="Appearance theme"
        title="Choose light, dark, or system appearance"
        value={preference}
        onChange={onChange}
        className="min-w-0 cursor-pointer bg-transparent text-xs font-semibold text-foreground outline-none focus-visible:outline-2 focus-visible:outline-focus"
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
