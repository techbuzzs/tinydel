import type { CityId } from "./cities";
import { shareChannels, type ShareChannel } from "./shareChannels";

export function trackShare(city: CityId, channel: ShareChannel, event: "action" | "open") {
  if (import.meta.env.VITE_DISABLE_TELEMETRY === "1" || navigator.globalPrivacyControl === true ||
    navigator.doNotTrack === "1") return;
  const payload = JSON.stringify({ city, channel, event });
  try {
    if (navigator.sendBeacon?.("/api/share-events", new Blob([payload], { type: "application/json" }))) return;
  } catch { /* Fall back to fetch. */ }
  void fetch("/api/share-events", { method: "POST", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: payload }).catch(() => undefined);
}

const recordedHere = new Set<string>();
let referrerChecked = false;

function referrerChannel(): ShareChannel | undefined {
  try {
    const domain = new URL(document.referrer).hostname.toLowerCase().replace(/^www\./, "");
    if (["x.com", "t.co", "twitter.com"].includes(domain)) return "x";
    if (["linkedin.com", "lnkd.in"].includes(domain)) return "linkedin";
    if (["wa.me", "whatsapp.com", "l.whatsapp.com", "web.whatsapp.com"].includes(domain)) return "whatsapp";
    if (["facebook.com", "m.facebook.com", "l.facebook.com", "fb.com"].includes(domain)) return "facebook";
    if (["t.me", "telegram.org", "web.telegram.org"].includes(domain)) return "telegram";
    if (["reddit.com", "old.reddit.com", "redd.it"].includes(domain)) return "reddit";
  } catch { /* Empty or opaque referrer. */ }
}

export function trackSharedOpening(city: CityId) {
  const url = new URL(location.href);
  const tag = url.searchParams.get("via");
  const channel = shareChannels.find((entry) => entry === tag && entry !== "postcard") ??
    (!referrerChecked ? referrerChannel() : undefined);
  referrerChecked = true;
  if (!channel) return;
  const key = `miniature:shared-open:${city}:${channel}:${url.search}:${url.hash}`;
  if (recordedHere.has(key)) return;
  recordedHere.add(key);
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* The in-memory guard still covers this visit. */ }
  trackShare(city, channel, "open");
}

declare global {
  interface Navigator { readonly globalPrivacyControl?: boolean }
}
