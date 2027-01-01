import { useLocale } from "./lib/locale";
import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { CityBrand, CityPicker } from "./components/CityPicker";
import { cities, cityFromUrl, cityIcon, isPickerOnlyCity, isRegionalCity, regionalMapModes, type CityId, type DetailState, type DownloadMode, type RegionalCity } from "./lib/cities";
import { loadCityPack, type CityPack } from "./lib/cityPacks";
import { trackSharedOpening } from "./lib/shareAnalytics";

const DelhiMap = lazy(() => import("./ui/HudOverlay"));
const loadCityPreview = () => import("./ui/CityPreview");
const CityPreview = lazy(loadCityPreview);
const preference = "tinydel:map-downloads";

class MapBoundary extends Component<{ city: CityId; cityPicker: ReactNode; message: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed && this.props.city === "delhi") return (
      <main>
        <FlatDelhi />
        <div className="top-controls">{this.props.cityPicker}</div>
      </main>
    );
    return this.state.failed ? (
      <main className="city-opening"><CityBrand city={this.props.city} /><div className="top-controls">{this.props.cityPicker}</div><p role="alert">{this.props.message}</p></main>
    ) : this.props.children;
  }
}

function FlatDelhi({ onReady }: { onReady?: () => void }) {
  const { t, language } = useLocale();
  const frame = useRef<HTMLIFrameElement>(null);
  const translateMap = useCallback(() => {
    const doc = frame.current?.contentDocument;
    if (!doc?.querySelector("svg")) return;
    doc.documentElement.lang = language;
    for (const [selector, phrase] of [["h1", "Delhi NCR · 2D map"], ["header p", "Landmarks and mapped Metro lines"]]) {
      const el = doc.querySelector(selector);
      if (el) el.textContent = t(phrase);
    }
    doc.querySelector("#larger")?.setAttribute("aria-label", t("Zoom in"));
    doc.querySelector("#smaller")?.setAttribute("aria-label", t("Zoom out"));
    for (const label of doc.querySelectorAll("svg text")) {
      const key = label.getAttribute("data-label") ?? label.textContent ?? "";
      label.setAttribute("data-label", key);
      label.textContent = t(key);
    }
  }, [language, t]);
  useEffect(translateMap, [translateMap]);
  return <iframe ref={frame} title={t("Delhi NCR · 2D map")} src="/maps/delhi-2d-v1.html"
    style={{ width: "100%", height: "100dvh", border: 0 }} onLoad={() => { translateMap(); onReady?.(); }} />;
}

function initialMode(key: string, fallback: DownloadMode): DownloadMode {
  try {
    const saved = localStorage.getItem(key);
    return saved === "manual" || saved === "automatic" ? saved : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const { t } = useLocale();
  const [{ city, starter }, setDestination] = useState<{ city: CityId; starter?: Promise<CityPack> }>(() => ({ city: cityFromUrl() }));
  const openingRequest = useRef<AbortController | null>(null);
  const [delhi3D, setDelhi3D] = useState(() => new URLSearchParams(location.hash.slice(1)).has("v"));
  const [globalMode, setGlobalMode] = useState(() => initialMode(preference, "automatic"));
  const [regionalModes, setRegionalModes] = useState(() => Object.fromEntries(
    (Object.keys(regionalMapModes) as RegionalCity[]).map((id) => [id, initialMode(`${preference}:${id}`, "manual")]),
  ) as Record<RegionalCity, DownloadMode>);
  const mapMode = isRegionalCity(city) ? regionalMapModes[city] : undefined;
  const detailOnDemand = mapMode === "tiled" || mapMode === "on-demand";
  const mode = isRegionalCity(city) ? detailOnDemand ? "manual" : regionalModes[city] : globalMode;
  const [readyCity, setReadyCity] = useState<CityId>();
  const [requested, setRequested] = useState<CityId>();
  const [detailStates, setDetailStates] = useState<Partial<Record<CityId, DetailState>>>({});
  const ready = readyCity === city;
  const markReady = useCallback(() => setReadyCity(city), [city]);
  const updateDetail = useCallback((state: DetailState) => setDetailStates((saved) => ({ ...saved, [city]: state })), [city]);
  const state = detailStates[city] ?? "idle";

  useEffect(() => () => openingRequest.current?.abort(), []);

  useEffect(() => {
    const update = () => {
      const next = cityFromUrl();
      if (next === city) return;
      openingRequest.current?.abort();
      setDetailStates((saved) => saved[city] === "loading" ? { ...saved, [city]: "idle" } : saved);
      setReadyCity(undefined);
      setRequested(undefined);
      setDelhi3D(next === "delhi" && new URLSearchParams(location.hash.slice(1)).has("v"));
      setDestination({ city: next });
    };
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, [city]);

  useEffect(() => {
    if (ready) trackSharedOpening(city);
  }, [ready, city]);

  useEffect(() => {
    const title = t("{city} in Miniature", { city: t(cities[city].name) });
    document.title = title;
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    document.querySelector('link[rel="icon"]')?.setAttribute("href", cityIcon(city));
    document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute("href", `/cities/icons/${city}-192.png`);
    if (city !== "delhi") delete document.documentElement.dataset.lighting;
  }, [city, t]);

  useEffect(() => {
    if (!ready || !import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const timer = window.setTimeout(() => { void navigator.serviceWorker.register("/sw.js").catch(() => undefined); }, 600);
    return () => window.clearTimeout(timer);
  }, [ready]);

  useEffect(() => {
    if (city !== "delhi" || (!delhi3D && requested !== city) || !ready || state === "ready" || state === "error" ||
      (mode === "manual" && requested !== city)) return;
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let cancelled = false;
    let port: MessagePort | undefined;
    let expiry: number | undefined;
    const timer = window.setTimeout(() => {
      void navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then((registration) => {
        if (cancelled || !registration.active) return;
        const channel = new MessageChannel();
        port = channel.port1;
        updateDetail("loading");
        expiry = window.setTimeout(() => { if (!cancelled) updateDetail("error"); }, 45_000);
        port.onmessage = (event) => {
          window.clearTimeout(expiry);
          if (!cancelled) updateDetail(event.data?.saved ? "ready" : "error");
        };
        registration.active.postMessage("TINYDEL_SAVE_STARTER", [channel.port2]);
      }).catch(() => { if (!cancelled) updateDetail("error"); });
    }, requested === city ? 0 : 650);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearTimeout(expiry);
      port?.close();
    };
    // A loading state must not cancel its own message channel.
  }, [city, delhi3D, ready, mode, requested, updateDetail]);

  function choose(next: CityId) {
    if (next === city) return;
    openingRequest.current?.abort();
    // Start the selected map while its renderer mounts.
    let nextStarter: Promise<CityPack> | undefined;
    if (next !== "delhi") {
      const controller = new AbortController();
      openingRequest.current = controller;
      nextStarter = loadCityPack(next, "starter", controller.signal).then(({ data }) => data).finally(() => {
        if (openingRequest.current === controller) openingRequest.current = null;
      });
      void nextStarter.catch(() => undefined);
    }
    const url = new URL(location.href);
    if (next === "delhi" || isPickerOnlyCity(next)) url.searchParams.delete("city");
    else url.searchParams.set("city", next);
    url.searchParams.delete("via");
    url.hash = "";
    history.pushState(isPickerOnlyCity(next) ? { pickedCity: next } : null, "", url);
    setDetailStates((saved) => saved[city] === "loading" ? { ...saved, [city]: "idle" } : saved);
    setRequested(undefined);
    setReadyCity(undefined);
    setDelhi3D(false);
    setDestination({ city: next, starter: nextStarter });
  }

  function setDownloadMode(next: DownloadMode) {
    if (state === "loading" && next === "manual" && requested !== city) updateDetail("idle");
    if (isRegionalCity(city)) setRegionalModes((saved) => ({ ...saved, [city]: next }));
    else setGlobalMode(next);
    try { localStorage.setItem(preference + (isRegionalCity(city) ? ":" + city : ""), next); } catch { /* Keep the session choice. */ }
  }

  function download() {
    if (state === "error") updateDetail("idle");
    setRequested(undefined);
    window.requestAnimationFrame(() => setRequested(city));
  }

  const cityPicker = <CityPicker city={city} choose={choose} mode={mode} setMode={setDownloadMode}
        state={state} ready={ready} detailOnDemand={detailOnDemand}
        onOpen={city === "delhi" ? () => { void loadCityPreview().catch(() => undefined); } : undefined}
        tiledDetail={mapMode === "tiled"} download={download} />;
  return (
    <MapBoundary key={city} city={city} cityPicker={cityPicker} message={t("Map unavailable. Reload this city when online.")}>
        <Suspense fallback={<main className="city-opening"><CityBrand city={city} /><div className="top-controls">{cityPicker}</div><p role="status">{t("Opening {city}…", { city: t(cities[city].name) })}</p></main>}>
          {city === "delhi" ? (delhi3D ? <DelhiMap cityPicker={<>{cityPicker}<button type="button" className="city-picker-trigger glass"
              onClick={() => { history.replaceState(null, "", location.pathname + location.search); setDelhi3D(false); }}>{t("2D map")}</button></>} onReady={markReady} /> : <main>
            <FlatDelhi onReady={markReady} />
            <div className="top-controls">{cityPicker}<button className="city-picker-trigger glass" type="button"
              onClick={() => { setReadyCity(undefined); setDelhi3D(true); }}>{t("Explore in 3D")}</button></div>
          </main>) : (
            <CityPreview city={city} starter={starter} cityPicker={cityPicker} onReady={markReady} onDetail={updateDetail}
              mode={mode} requested={requested === city} onRequest={download} />
          )}
        </Suspense>
    </MapBoundary>
  );
}
