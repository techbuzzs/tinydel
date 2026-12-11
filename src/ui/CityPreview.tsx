import { waitForServiceWorker } from "../lib/offline";
import { useLocale } from "../lib/locale";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Box, Compass, Map, Minus, Plus, Share2 } from "lucide-react";
import { CityBrand } from "../components/CityPicker";
import { ShareView } from "../components/ShareView";
import ThemeSwitcher from "../components/ThemeSwitcher";
import { loadCityPack, type CityPack } from "../lib/cityPacks";
import { cities, isPickerOnlyCity, isRegionalCity, type DetailState, type DownloadMode, type PreviewCity } from "../lib/cities";
import { downloadPostcard, makePostcard } from "../lib/postcard";
import { APP_CONFIG } from "../lib/appConfig";
import { readRegionalScene, regionalPoint, regionalScenes, regionalTilesSaved, type RegionalCity, type RegionalLayer, type RegionalScenePack } from "../lib/regionalScene";
import { RegionalCityControls } from "./RegionalCityControls";
import { RegionalExplorer } from "./RegionalExplorer";
import { useFlightFeed } from "./useFlightFeed";
import type RegionalCityEngine from "../scene/RegionalCityEngine";

const markers: Record<PreviewCity, [string, number, number][]> = {
  mumbai: regionalScenes.mumbai.landmarks.slice(0, 3),
  pune: regionalScenes.pune.landmarks.slice(0, 3),
  kolkata: regionalScenes.kolkata.landmarks.slice(0, 3),
  bhubaneswar: regionalScenes.bhubaneswar.landmarks.slice(0, 3),
  chennai: regionalScenes.chennai.landmarks.slice(0, 3),
  bengaluru: regionalScenes.bengaluru.landmarks.slice(0, 3),
  patna: regionalScenes.patna.landmarks.slice(0, 3),
  gaya: regionalScenes.gaya.landmarks.slice(1, 4),
  indore: regionalScenes.indore.landmarks.slice(0, 3),
  howrah: regionalScenes.howrah.landmarks,
  secunderabad: regionalScenes.secunderabad.landmarks,
  hyderabad: [["Charminar", 78.4747, 17.3616], ["Hussain Sagar", 78.4738, 17.4238], ["Salar Jung Museum", 78.4804, 17.3713]],
};
type View = { x: number; y: number; zoom: number };
const home: View = { x: 0, y: 0, zoom: 1 };
const tilt = -0.18;
const flatten = 0.76;
const latitudeScale = 111320;
const longitudeScale = (pack: CityPack) => latitudeScale * Math.cos(pack.centre[1] * Math.PI / 180);
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const position = (pack: CityPack, lon: number, lat: number): [number, number] =>
  [(lon - pack.centre[0]) * longitudeScale(pack), (pack.centre[1] - lat) * latitudeScale];

function bounded(pack: CityPack, view: View, enhanced?: RegionalCity) {
  if (enhanced) return { x: clamp(view.x, enhanced === "pune" ? -52000 : -38000, 38000), y: clamp(view.y, -46000, enhanced === "pune" ? 31000 : 16500), zoom: clamp(view.zoom, 0.55, 30) };
  const edge = pack.extent * 0.86;
  return { x: clamp(view.x, -edge, edge), y: clamp(view.y, -edge, edge), zoom: clamp(view.zoom, 0.8, 14) };
}

function initialView(pack: CityPack, enhanced?: RegionalCity): View {
  const v = new URLSearchParams(location.hash.slice(1)).get("v")?.split(",").map(Number);
  if (v?.length !== 3 || !v.every(Number.isFinite) || Math.abs(v[0] - pack.centre[0]) > (enhanced ? 0.55 : 0.065) ||
    Math.abs(v[1] - pack.centre[1]) > (enhanced ? 0.5 : 0.065)) return home;
  const [x, y] = position(pack, v[0], v[1]);
  return bounded(pack, { x, y, zoom: v[2] }, enhanced);
}

function compile(pack: CityPack) {
  const paths: Record<string, Path2D> = {};
  for (const [layer, rows] of Object.entries(pack.layers)) {
    const path = new Path2D();
    const open = new Path2D();
    for (const ring of rows) {
      const closed = ring.length >= 8 && ring[0] === ring.at(-2) && ring[1] === ring.at(-1);
      const target = layer === "water" && !closed ? open : path;
      target.moveTo(ring[0], ring[1]);
      for (let i = 2; i < ring.length; i += 2) target.lineTo(ring[i], ring[i + 1]);
      if (closed) target.closePath();
    }
    paths[layer] = path;
    if (layer === "water") paths.river = open;
  }
  return paths;
}

export default function CityPreview({ city, starter, cityPicker, onReady, onDetail, mode, requested, onRequest }: {
  city: PreviewCity;
  starter?: Promise<CityPack>;
  cityPicker: ReactNode;
  onReady: () => void;
  onDetail: (state: DetailState) => void;
  mode: DownloadMode;
  requested: boolean;
  onRequest: () => void;
}) {
  const { t } = useLocale();
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | undefined>(undefined);
  const firstView = useRef(false);
  const [data, setData] = useState<CityPack>();
  const [starterPaths, setStarterPaths] = useState<ReturnType<typeof compile>>();
  const [detailPaths, setDetailPaths] = useState<ReturnType<typeof compile>>();
  const [view, setView] = useState(home);
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [share, setShare] = useState(false);
  const [note, setNote] = useState(() => new URLSearchParams(location.hash.slice(1)).get("note")?.slice(0, 200) ?? "");
  const scale = data ? Math.min(size.width / 15300, size.height / 11800) * view.zoom : 1;
  const [selected, setSelected] = useState<string>();
  const regionalCanvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<RegionalCityEngine>(null);
  const [scene, setScene] = useState<RegionalScenePack>();
  const [enhanced, setEnhanced] = useState(false);
  const [sceneStatus, setSceneStatus] = useState<"idle" | "loading" | "error">("idle");
  const [offlineTiles, setOfflineTiles] = useState<DetailState>("idle");
  const [layer, setLayer] = useState<RegionalLayer>("city");
  const [sharedScene] = useState(() => new URLSearchParams(location.hash.slice(1)).get("scene") === "3d");
  const regionalCity = isRegionalCity(city) ? city : undefined;
  const enhancedCity = enhanced ? regionalCity : undefined;
  const feedCity = enhancedCity && regionalScenes[enhancedCity].flightFeed;
  const flights = useFlightFeed(feedCity ?? "mumbai", Boolean(feedCity) && layer === "flights");
  const shownMarkers = enhancedCity ? regionalScenes[enhancedCity].landmarks : markers[city];

  useEffect(() => {
    const abort = new AbortController();
    const openingPack = starter ?? loadCityPack(city, "starter", abort.signal).then(({ data }) => data);
    void openingPack.then((pack) => {
      if (abort.signal.aborted) return;
      setView(initialView(pack));
      setStarterPaths(compile(pack));
      setData(pack);
    }).catch(() => { if (!abort.signal.aborted) setError(true); });
    return () => abort.abort();
  }, [city, starter]);

  useEffect(() => {
    if (!data) return;
    const restore = () => {
      setView(initialView(data, enhancedCity));
      setNote(new URLSearchParams(location.hash.slice(1)).get("note")?.slice(0, 200) ?? "");
    };
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, [data, enhancedCity]);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!ready || detailPaths || regionalCity) return;
    const abort = new AbortController();
    const cacheOnly = mode === "manual" && !requested;
    const timer = window.setTimeout(() => {
      if (!cacheOnly) onDetail("loading");
      void loadCityPack(city, "detail", abort.signal, cacheOnly).then(({ data: pack, saved }) => {
        if (abort.signal.aborted) return;
        if (saved) setDetailPaths(compile(pack));
        onDetail(saved ? "ready" : "error");
      }).catch(() => { if (!abort.signal.aborted && !cacheOnly) onDetail("error"); });
    }, requested ? 0 : 800);
    return () => { window.clearTimeout(timer); abort.abort(); };
  }, [city, ready, mode, requested, onDetail, detailPaths, regionalCity]);

  useEffect(() => {
    if (!regionalCity || !ready || !data || scene || (!requested && mode === "manual")) return;
    const abort = new AbortController();
    const timeout = window.setTimeout(() => {
      setSceneStatus("loading");
      onDetail("loading");
      // Probe the actual scene canvas before downloading the renderer and footprints.
      try {
        if (!regionalCanvas.current?.getContext("webgl2", { antialias: true, powerPreference: "low-power" })) {
          throw new Error("WebGL unavailable");
        }
      } catch {
        setSceneStatus("error");
        onDetail("error");
        return;
      }
      const waitForCache = import.meta.env.PROD && "serviceWorker" in navigator && !navigator.serviceWorker.controller
        ? waitForServiceWorker(abort.signal) : Promise.resolve();
      const useCityPacks = regionalScenes[regionalCity].useCityPacks;
      const sceneFile = useCityPacks ? undefined : readRegionalScene(regionalCity, abort.signal);
      void Promise.all([sceneFile, loadCityPack(regionalCity, "detail", abort.signal),
        waitForCache.then(() => {
          abort.signal.throwIfAborted();
          return import("../scene/RegionalCityEngine");
        })]).then(([extra, detail, { default: Engine }]) => {
        if (!regionalCanvas.current || abort.signal.aborted) return;
        const pack: RegionalScenePack = extra?.pack ?? {
          version: 1, routes: [], layers: { ...data.layers, street: detail.data.layers.street ?? [],
            river: (data.layers.water ?? []).filter(row => row[0] !== row.at(-2) || row[1] !== row.at(-1)) },
        };
        engine.current = new Engine(regionalCanvas.current, regionalCity, pack, detail.data.layers.building ?? []);
        setDetailPaths(compile(detail.data));
        setScene(pack);
        if (pack.tiles) {
          void regionalTilesSaved(regionalCity, pack.tiles).then((saved) => {
            if (saved) setOfflineTiles("ready");
          });
        }
        if (sharedScene) setView(initialView(data, regionalCity));
        setEnhanced(true);
        setSceneStatus("idle");
        onDetail((extra?.saved ?? true) && detail.saved ? "ready" : "error");
      }).catch(() => {
        if (abort.signal.aborted) return;
        setSceneStatus("error");
        onDetail("error");
      });
    }, requested ? 0 : 800);
    return () => { window.clearTimeout(timeout); abort.abort(); };
  }, [regionalCity, ready, data, scene, requested, mode, onDetail, sharedScene]);

  useEffect(() => () => engine.current?.dispose(), []);

  useEffect(() => {
    if (regionalCity && !requested && mode === "manual") {
      setSceneStatus((status) => status === "loading" ? "idle" : status);
    }
  }, [regionalCity, requested, mode]);

  useEffect(() => {
    if (!scene || !engine.current) return;
    engine.current.setView(view, size.width, size.height);
    engine.current.setLayer(layer);
    engine.current.setActive(enhanced);
    const mark = `miniature:${city}:3d-ready`;
    if (enhanced && !performance.getEntriesByName(mark).length) {
      engine.current.snapshot();
      performance.mark(mark);
    }
  }, [city, enhanced, layer, scene, size, view]);

  useEffect(() => {
    if (regionalCity) engine.current?.setFlights(flights.feed.aircraft.filter((plane) =>
      regionalPoint(regionalCity, plane.lon, plane.lat).every((coordinate) => Math.abs(coordinate) < 52000)));
  }, [flights.feed.aircraft, scene, regionalCity]);

  useEffect(() => {
    const surface = canvas.current;
    const ctx = surface?.getContext("2d");
    if (!surface || !ctx || !data || !starterPaths || size.width < 2 || size.height < 2) return;
    const dpr = Math.min(devicePixelRatio, 1.5);
    surface.width = Math.round(size.width * dpr);
    surface.height = Math.round(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#e7ddc8";
    ctx.fillRect(0, 0, size.width, size.height);
    const world = new DOMMatrix().translate(size.width / 2, size.height / 2)
      .scale(scale, scale * flatten).rotate(tilt * 180 / Math.PI).translate(-view.x, -view.y);
    ctx.save();
    ctx.transform(world.a, world.b, world.c, world.d, world.e, world.f);
    ctx.fillStyle = "#d9d1b6";
    ctx.fillRect(-data.extent, -data.extent, data.extent * 2, data.extent * 2);
    ctx.beginPath();
    ctx.rect(-data.extent, -data.extent, data.extent * 2, data.extent * 2);
    ctx.clip();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const fill = (path: Path2D | undefined, color: string) => {
      if (path) { ctx.fillStyle = color; ctx.fill(path, "evenodd"); }
    };
    const stroke = (path: Path2D | undefined, color: string, line: number) => {
      if (path) { ctx.strokeStyle = color; ctx.lineWidth = line; ctx.stroke(path); }
    };
    fill(starterPaths.park, "#a7b69a");
    fill(starterPaths.water, "#7fa9a9");
    stroke(starterPaths.river, "#6f9fa6", 22);
    stroke(starterPaths.coast, "#588d99", 22);
    stroke(detailPaths?.street, "#a5a186", 24);
    stroke(detailPaths?.street, "#efe5cc", 14);
    stroke(starterPaths.road, "#91876f", 35);
    stroke(starterPaths.road, "#f3e5c9", 22);
    stroke(starterPaths.rail, "#496266", 16);
    if (detailPaths?.building) {
      ctx.save();
      ctx.translate(12, 20);
      fill(detailPaths.building, "#91816e");
      ctx.restore();
      fill(detailPaths.building, "#e9c6a2");
    }
    ctx.restore();
    for (const [name, lon, lat] of markers[city]) {
      const label = t(name);
      const point = world.transformPoint(new DOMPoint(...position(data, lon, lat)));
      if (point.x < 24 || point.y < 80 || point.x > size.width - 35 || point.y > size.height - 24) continue;
      ctx.font = "600 12px system-ui";
      ctx.textAlign = "center";
      const width = ctx.measureText(label).width + 18;
      ctx.beginPath();
      ctx.roundRect(point.x - width / 2, point.y - 30, width, 21, 6);
      ctx.fillStyle = "#faf3e5";
      ctx.fill();
      ctx.fillStyle = "#273e38";
      ctx.fillText(label, point.x, point.y - 15);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = cities[city].accents;
      ctx.fill();
    }
    if (!firstView.current) {
      const firstFrame = requestAnimationFrame(() => {
        firstView.current = true;
        performance.mark(`miniature:${city}:opening-map`);
        setReady(true);
        onReady();
      });
      return () => cancelAnimationFrame(firstFrame);
    }
  }, [city, data, detailPaths, starterPaths, size, view, scale, onReady, t]);

  function zoom(factor: number) {
    if (data) setView((old) => bounded(data, { ...old, zoom: old.zoom * factor }, enhancedCity));
  }

  function pan(dx: number, dy: number) {
    if (!data) return;
    const px = dx / scale, py = dy / (scale * flatten);
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    setView((old) => bounded(data, {
      ...old, x: old.x - (px * cos + py * sin), y: old.y - (py * cos - px * sin),
    }, enhancedCity));
  }

  function makeShareUrl(value: string) {
    if (isPickerOnlyCity(city)) return new URL("/", location.origin).href;
    if (!data) return location.href;
    const lon = data.centre[0] + view.x / longitudeScale(data);
    const lat = data.centre[1] - view.y / latitudeScale;
    const url = new URL(location.href);
    url.searchParams.set("city", city);
    url.searchParams.delete("via");
    const hash = new URLSearchParams({ v: [lon.toFixed(6), lat.toFixed(6), view.zoom.toFixed(3)].join(","), note: value });
    if (enhanced) hash.set("scene", "3d");
    url.hash = hash.toString();
    return url.href;
  }

  function focus(x: number, y: number, zoom: number, name: string) {
    if (!data) return;
    setView(bounded(data, { x, y, zoom }, enhancedCity));
    setSelected(name);
  }

  async function saveTiles() {
    setOfflineTiles("loading");
    const saved = await engine.current?.saveOfflineDetails().catch(() => false);
    setOfflineTiles(saved ? "ready" : "error");
  }

  function toggle3D() {
    if (!scene) return onRequest();
    if (enhanced && data && (Math.abs(view.x) > data.extent || Math.abs(view.y) > data.extent)) setView(home);
    setEnhanced(!enhanced);
  }

  return (
    <main className={`city-preview city-${city}`}>
      <div className="viewport city-preview-map" ref={frame}>
        <canvas ref={canvas} tabIndex={0} aria-label={t("{city} illustrated map", { city: t(cities[city].name) })} onPointerDown={(e) => {
          if (e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }} onPointerMove={(e) => {
          if (!drag.current) return;
          pan(e.clientX - drag.current.x, e.clientY - drag.current.y);
          drag.current = { x: e.clientX, y: e.clientY };
        }} onLostPointerCapture={() => { drag.current = undefined; }}
          onWheel={(e) => zoom(e.deltaY < 0 ? 1.14 : 0.88)}
          onKeyDown={(event) => {
            const steps: Record<string, [number, number]> = {
              ArrowLeft: [55, 0], ArrowRight: [-55, 0], ArrowUp: [0, 55], ArrowDown: [0, -55],
            };
            const step = steps[event.key];
            if (step) { event.preventDefault(); pan(...step); }
          }} />
        {regionalCity && <canvas ref={regionalCanvas} className="regional-canvas" hidden={!enhanced} aria-label={t("{city} 3D map", { city: t(cities[city].name) })} />}
      </div>
      <CityBrand city={city} />
      {enhancedCity && regionalScenes[enhancedCity].explorePlaces && scene && <RegionalExplorer city={enhancedCity} routes={scene.routes} mapped={scene.places} view={view} focus={focus} />}
      <div className="top-controls preview-controls">
        <ThemeSwitcher defaultTheme={APP_CONFIG.DEFAULT_THEME} />
        <button className="utility-icon glass" aria-label={t("Share view")} title={t("Share view")} onClick={() => setShare(true)}>
          <Share2 size={18} aria-hidden="true" />
        </button>
        {cityPicker}
      </div>
      <div className="side-controls glass">
        <button aria-label={t("Zoom in")} onClick={() => zoom(1.4)}><Plus /></button>
        <button aria-label={t("Zoom out")} onClick={() => zoom(1 / 1.4)}><Minus /></button>
        <button aria-label={t("Home overview")} onClick={() => { setView(home); setSelected(undefined); }}><Compass /></button>
      </div>
      <section className="preview-map-footer">
        {error ? <p role="alert">{t("Map unavailable. Reopen this city when online.")}</p> : !ready ?
          <p role="status">{t("Opening {city}…", { city: t(cities[city].name) })}</p> : (
            <>
              {enhancedCity && scene && <RegionalCityControls city={enhancedCity} layer={layer} setLayer={setLayer} routes={scene.routes} mapSurfaces={Boolean(scene.layers.taxiway?.length || scene.layers.apron?.length)} flights={flights} focus={focus} />}
              {enhanced && scene?.tiles && <div className="regional-download glass">
                <button type="button" onClick={saveTiles} disabled={offlineTiles === "ready" || offlineTiles === "loading"}>
                  {t(offlineTiles === "ready" ? "City detail saved" : offlineTiles === "loading" ? "Saving city detail…" : "Save city detail offline")}
                </button>
                {offlineTiles === "error" && <span role="status">{t("Download unavailable. Try again when online.")}</span>}
                {scene.terrain && <details>
                  <summary>{t("Terrain source")}</summary>
                  <a href="https://doi.org/10.5270/ESA-c5d3d65">{scene.terrain.source}</a>
                </details>}
              </div>}
              <div className="preview-places glass">
                <span>{t(selected ?? "Explore landmarks")}</span>
                {regionalCity && <button type="button" onClick={toggle3D} aria-pressed={enhanced}
                  className="regional-scene-toggle" disabled={sceneStatus === "loading"}>
                  {enhanced ? <Map size={16} aria-hidden="true" /> : <Box size={16} aria-hidden="true" />}
                  {t(enhanced ? "2D map" : sceneStatus === "loading" ? "Opening 3D…" : sharedScene && !scene ? "Open shared 3D view" : "Explore in 3D")}
                </button>}
                {shownMarkers.map(([name, lon, lat]) => (
                <button type="button" key={name} onClick={() => {
                  if (data) focus(...position(data, lon, lat), enhanced ? (name === "Bandra–Worli Sea Link" || name.endsWith("Airport") ? 4 : 18) : 3.2, name);
                }}>{t(name)}</button>
                ))}
              </div>
              {sceneStatus === "error" && <p role="alert">{t("3D map unavailable. Try again online or on a device with WebGL.")}</p>}
            </>
          )}
        <a className="preview-attribution" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a>
      </section>
      {share && <ShareView city={city} note={note} setNote={setNote} makeUrl={makeShareUrl} close={() => setShare(false)}
        savePostcard={ready ? async () => {
          const source = enhanced ? engine.current?.snapshot() : canvas.current;
          if (!source) return false;
          const image = await makePostcard(source, city);
          if (!image) return false;
          downloadPostcard(image, city);
          return true;
        } : undefined} />}
    </main>
  );
}
