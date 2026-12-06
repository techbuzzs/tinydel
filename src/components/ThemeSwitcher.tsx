import { useEffect, useState } from "react";
import { Palette } from "lucide-react";
import { themes } from "../lib/appConfig";
import type { Theme } from "../lib/appConfig";

const key = "tinydel:theme";

export default function ThemeSwitcher({
  defaultTheme,
}: {
  defaultTheme: Theme;
}) {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(key) ?? localStorage.getItem("solo-theme");
      if (saved && Object.hasOwn(themes, saved)) return saved as Theme;
    } catch {
      // The default still works without local storage.
    }
    return defaultTheme;
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const color = getComputedStyle(document.documentElement)
      .getPropertyValue("--bg-canvas")
      .trim();
    if (color)
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", color);
    try {
      localStorage.setItem(key, theme);
    } catch {
      // Applying the theme and remembering it are independent.
    }
  }, [theme]);

  return (
    <label className="theme-switch">
      <Palette size={17} aria-hidden="true" />
      <span className="sr-only">Theme</span>
      <select
        aria-label="Theme"
        value={theme}
        onChange={(event) => setTheme(event.target.value as Theme)}
      >
        {Object.entries(themes).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
