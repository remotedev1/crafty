"use client";

import { useEffect, useState } from "react";

import { MoonIcon, SunIcon, SystemIcon } from "@/components/icons";

const themes = ["system", "light", "dark"] as const;
type ThemePreference = (typeof themes)[number];

function applyTheme(preference: ThemePreference) {
  const dark =
    preference === "dark" ||
    (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themePreference = preference;
  localStorage.setItem("crafty-theme", preference);
}

export function ThemeToggle() {
  const [preference, setPreference] = useState<ThemePreference>("system");

  useEffect(() => {
    const stored = localStorage.getItem("crafty-theme");
    const initial = themes.includes(stored as ThemePreference)
      ? (stored as ThemePreference)
      : "system";

    const frame = requestAnimationFrame(() => {
      setPreference(initial);
      applyTheme(initial);
    });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = () => {
      if ((localStorage.getItem("crafty-theme") ?? "system") === "system") {
        applyTheme("system");
      }
    };

    media.addEventListener("change", syncSystemTheme);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", syncSystemTheme);
    };
  }, []);

  function cycleTheme() {
    const next = themes[(themes.indexOf(preference) + 1) % themes.length] ?? "system";
    setPreference(next);
    applyTheme(next);
  }

  const Icon = preference === "light" ? SunIcon : preference === "dark" ? MoonIcon : SystemIcon;

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className="admin-icon-button"
      title={`Theme: ${preference}. Click to change.`}
      aria-label={`Theme preference is ${preference}. Change theme.`}
    >
      <Icon />
    </button>
  );
}
