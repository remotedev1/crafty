export function ThemeScript({ nonce }: Readonly<{ nonce?: string }>) {
  const themeScript = `
    try {
      const stored = localStorage.getItem("theme");
      const theme =
        stored === "dark" || stored === "light"
          ? stored
          : window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light";

      document.documentElement.classList.toggle("dark", theme === "dark");
      document.documentElement.style.colorScheme = theme;
    } catch {}
  `;

  return (
    <script
      {...(nonce ? { nonce } : {})}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: themeScript }}
    />
  );
}