import { useEffect, useState } from "react";
import { FileText, Terminal, PartyPopper, Flame, MoonStar } from "lucide-react";
import { IconChoices } from "./IconChoices";
import { themes } from "../lib/appConfig";
import type { Theme } from "../lib/appConfig";

const key = "tinydel:theme";
const icons = { "paper-light": FileText, "terminal-dark": Terminal, "tactile-pop": PartyPopper, "editorial-warm": Flame, "midnight-indigo": MoonStar };
const choices = (Object.keys(themes) as Theme[]).map((value) => ({ value, label: themes[value], Icon: icons[value] }));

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
    <IconChoices label="Theme" choices={choices} value={theme} onChange={setTheme} />
  );
}
