export const themes = {
  "paper-light": "Paper",
  "terminal-dark": "Terminal",
  "tactile-pop": "Pop",
  "editorial-warm": "Warm",
  "midnight-indigo": "Midnight",
} as const;
export type Theme = keyof typeof themes;
export const APP_CONFIG = {
  APP_SLUG: "tinydel",
  APP_NAME: "TinyDel",
  DEFAULT_THEME: "paper-light" as Theme,
};

export function httpsUrl(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    return;
  }
}

function profileUrl(value: string | undefined, allowedHosts: string[]) {
  const href = httpsUrl(value);
  if (!href) return;
  const url = new URL(href);
  if (allowedHosts.includes(url.hostname) && url.pathname !== "/") return href;
}

export const CONTACT = {
  email: "mailto:tilakrajchandan.off@gmail.com",
  x: profileUrl(import.meta.env.VITE_X_URL, ["x.com"]) ?? "https://x.com/tilakrajchandan",
  linkedIn: "https://www.linkedin.com/in/tilakrajchandan/",
  github: profileUrl(import.meta.env.VITE_GITHUB_URL, ["github.com"]) ?? "https://github.com/techbuzzs/tinydel",
  buyMeACoffee: profileUrl(import.meta.env.VITE_BUY_ME_A_COFFEE_URL, ["buymeacoffee.com", "www.buymeacoffee.com"]) ?? "https://buymeacoffee.com/tilak1",
};
