/** Apply the saved theme before React hydration to prevent a light-mode flash. */
export function ThemeScript({ nonce }: Readonly<{ nonce?: string }>) {
  const themeScript = `
    (() => {
      try {
        const root = document.documentElement;
        const saved = localStorage.getItem("crafty-theme");
        const legacy = localStorage.getItem("theme");
        const preference = saved === "dark" || saved === "light" || saved === "system"
          ? saved
          : legacy === "dark" || legacy === "light" ? legacy : "system";
        const dark = preference === "dark" ||
          (preference === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
        root.dataset.themePreference = preference;
        root.dataset.theme = dark ? "dark" : "light";
        root.classList.toggle("dark", dark);
        root.style.colorScheme = dark ? "dark" : "light";
      } catch {
        document.documentElement.dataset.theme = "light";
      }
    })();
  `;

  return (
    <script
      {...(nonce ? { nonce } : {})}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
}
