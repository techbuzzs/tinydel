import { APP_CONFIG, httpsUrl } from "./appConfig";

type EventName = "view" | "activate" | "share" | "pwa";

const endpoint = httpsUrl(import.meta.env.VITE_ANALYTICS_URL);
let viewed = false;

function referrer() {
  const value = (
    new URLSearchParams(window.location.search).get("ref") || document.referrer
  ).trim();
  if (/^[a-z0-9._-]{1,64}$/i.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "http:" || url.protocol === "https:")
      return url.hostname;
  } catch {
    return "";
  }
  return "";
}

export function trackEvent(event: EventName) {
  if (!endpoint || !import.meta.env.PROD || import.meta.env.VITE_DISABLE_TELEMETRY === "1")
    return;
  const payload = JSON.stringify({
    app: APP_CONFIG.APP_SLUG,
    event,
    ref: referrer(),
  });
  try {
    if (
      navigator.sendBeacon?.(
        endpoint,
        new Blob([payload], { type: "text/plain;charset=UTF-8" }),
      )
    )
      return;
  } catch {
    // Some browsers restrict Beacon. A keepalive fetch can still deliver it.
  }
  void fetch(endpoint, {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: payload,
  }).catch(() => undefined);
}

export function installTracking() {
  if (!viewed) {
    viewed = true;
    trackEvent("view");
  }
  const installed = () => trackEvent("pwa");
  window.addEventListener("appinstalled", installed);
  return () => window.removeEventListener("appinstalled", installed);
}
