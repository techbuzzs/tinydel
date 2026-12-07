import { placeMatches, useLocale } from "../lib/locale";
import { DepartureBoard } from "./DepartureBoard";
import { modeLabels, stationDistance, type Station } from "../data/timetables";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Search,
  Shuffle,
  Share2,
  X,
  Plus,
  Minus,
  Compass,
  MapPin,
  Info,
  Layers,
  ArrowUpRight,
  BookOpen,
  MessageSquare,
  Building2,
  Plane,
  TramFront,
  TrainFront,
  BusFront,
  Landmark,
  Radio,
  House,
  Clock,
  Sun,
  Sunrise,
  Sunset,
  Moon,
  Menu,
  Map,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { CityEngine, type Inspection } from "../scene/CityEngine";
import { places, unproject } from "../data/city";
import { delhiAirports } from "../data/delhiAirports";
import { RadiusRadar } from "./RadiusRadar";
import SupportModal, { Modal } from "../components/SupportModal";
import ThemeSwitcher from "../components/ThemeSwitcher";
import { IconChoices } from "../components/IconChoices";
import { useFlightFeed } from "./useFlightFeed";
import { ShareView } from "../components/ShareView";
import { CityBrand } from "../components/CityPicker";
import { downloadPostcard } from "../lib/postcard";
import { erailRouteUrl } from "../lib/railLinks";
import { TransportDetails, TransportLinks, type TransportDetailMode } from "./TransportDetails";
import { APP_CONFIG, CONTACT } from "../lib/appConfig";
import { installTracking } from "../lib/track";
import { Minimap } from "./Minimap";
import { transitScenes, type TransitScene } from "../data/transitScenes";
import { stationSceneCaption } from "../scene/TransitStationScene";

const lightingChoices = [
  { value: "auto", label: "Auto · IST", Icon: Clock },
  { value: "dawn", label: "Dawn", Icon: Sunrise },
  { value: "day", label: "Day", Icon: Sun },
  { value: "golden", label: "Golden hour / dusk", Icon: Sunset },
  { value: "night", label: "Night", Icon: Moon },
];
const transportShortcuts = [
  { mode: "rail", label: "Railway details", Icon: TrainFront },
  { mode: "flights", label: "Flight details", Icon: Plane },
  { mode: "bus", label: "Bus details", Icon: BusFront },
] as const;
const layerControls = [
  { value: "buildings", label: "Buildings", Icon: Building2 },
  { value: "flights", label: "Flights", Icon: Plane },
  { value: "metro", label: "Metro / RRTS", Icon: TramFront },
  { value: "rail", label: "Railways", Icon: TrainFront },
  { value: "bus", label: "Buses", Icon: BusFront },
  { value: "landmarks", label: "Landmarks", Icon: Landmark },
  { value: "pulse", label: "Delhi Pulse", Icon: Radio },
];

export default function HudOverlay({ onReady, cityPicker }: { onReady: () => void; cityPicker: ReactNode }) {
  const { t } = useLocale();
  const searchInput = useRef<HTMLInputElement>(null);
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<CityEngine | undefined>(undefined);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState<{ text: string; values?: Record<string, number>; flight?: string }>({ text: "Preparing your miniature…" }),
    [selected, setSelected] = useState<Inspection | null>(null),
    [lighting, setLighting] = useState("auto"),
    [layers, setLayers] = useState<Record<string, boolean>>({
      buildings: true,
      flights: false,
      metro: true,
      rail: true,
      bus: true,
      landmarks: true,
      pulse: true,
    }),
    [about, setAbout] = useState(false),
    [toast, setToast] = useState(""),
    [haze, setHaze] = useState(false),
    [error, setError] = useState("");
  const [radar, setRadar] = useState<[number, number] | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [stationScene, setStationScene] = useState<TransitScene>();
  const [stationsOpen, setStationsOpen] = useState(false);
  const [showTransport, setShowTransport] = useState(() => !matchMedia("(max-width: 650px)").matches);
  const [transport, setTransport] = useState<TransportDetailMode>();
  const [mapReady, setMapReady] = useState(false);
  const flights = useFlightFeed("delhi", mapReady && (Boolean(layers.flights) || transport === "flights"));
  const [navOpen, setNavOpen] = useState(false);
  const [showMinimap, setShowMinimap] = useState(() => matchMedia("(min-width: 651px)").matches);
  const [note, setNote] = useState(
    () =>
      new URLSearchParams(location.hash.slice(1)).get("note")?.slice(0, 200) ??
      "",
  );
  const [centre, setCentre] = useState<[number, number]>([77.21, 28.63]);
  useEffect(() => {
    if (!host.current) return;
    let city: CityEngine;
    let untrack: (() => void) | undefined;
    try {
      city = new CityEngine(
        host.current,
        (item) => {
          setRadar(null);
          setSelected(item);
        },
        (text, values, flight) => setStatus({ text, values, flight }),
        (point) => {
          setSelected(null);
          setRadar(point);
        },
        () => {
          untrack = installTracking();
          setMapReady(true);
          onReady();
        },
      );
      engine.current = city;
      setLighting(city.lighting);
      setLayers({ ...city.layers });
      setHaze(city.haze);
    } catch {
      setStatus({ text: "3D map unavailable" });
      setError(
        "This device could not start WebGL. Enable hardware acceleration and reload to explore the 3D map.",
      );
      return;
    }
    const timer = setInterval(() => {
      setCentre(unproject(city.controls.target.x, city.controls.target.z));
      setStationScene(city.activeStationScene);
    }, 500);
    const key = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.ctrlKey ||
        event.metaKey
      )
        return;
      if (event.key === "/") {
        event.preventDefault();
        searchInput.current?.focus();
      }
      if (event.key.toLowerCase() === "r") {
        const p = places[Math.floor(Math.random() * places.length)];
        city.fly(p.lon, p.lat);
        setSelected({ name: p.name, detail: p.fact });
      }
      if (event.key.toLowerCase() === "h") city.reset();
      if (event.key.toLowerCase() === "n") city.north();
    };
    const restoreSharedView = () => {
      city.readHash();
      setLighting(city.lighting);
      setLayers({ ...city.layers });
      setHaze(city.haze);
      setNote(
        new URLSearchParams(location.hash.slice(1)).get("note")?.slice(0, 200) ?? "",
      );
    };
    window.addEventListener("hashchange", restoreSharedView);
    window.addEventListener("keydown", key);
    return () => {
      city.dispose();
      engine.current = undefined;
      clearInterval(timer);
      window.removeEventListener("hashchange", restoreSharedView);
      window.removeEventListener("keydown", key);
      untrack?.();
    };
  }, [onReady]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  const needle = query.trim().toLowerCase();
  const stations = needle
    ? (
        engine.current?.timetables.stations(
          engine.current.entities.transit.routes,
        ) ?? []
      ).flatMap((station) => {
        const name = station.code ? `${station.name} (${station.code})` : station.name;
        return name.toLowerCase().includes(needle)
          ? [{ name, lon: station.lon, lat: station.lat, kind: "station", station, fact: modeLabels[station.mode] }]
          : [];
      })
    : [];
  const venues = (engine.current?.pulse.venues ?? []).map((venue) => ({
    ...venue,
    fact: engine.current?.pulse.description(venue) ?? "",
  }));
  const mapped = (engine.current?.gazetteer.search(query) ?? []).map(
    (place) => ({ ...place, fact: `${place.kind} · OpenStreetMap` }),
  );
  const aircraft = [
    ...(engine.current?.entities.planes.values() ?? []),
  ].flatMap((plane) => {
    const name = plane.userData.entity?.name;
    if (!name) return [];
    const [lon, lat] = unproject(plane.position.x, plane.position.z);
    return [
      {
        name,
        lon,
        lat,
        kind: "flight",
        fact: String(plane.userData.entity.detail),
      },
    ];
  });
  type SearchResult = (typeof places)[number] & { station?: Station };
  const candidates: SearchResult[] = [
    ...places,
    ...delhiAirports.slice(1).map((airport) => ({
      name: `${airport.name} · ${airport.code}`, lon: airport.lon, lat: airport.lat, kind: "airport", fact: airport.detail,
    })),
    ...stations,
    ...venues,
    ...aircraft,
    ...mapped,
  ];
  const results: SearchResult[] = [];
  if (needle)
    for (const candidate of candidates) {
      if (!placeMatches(candidate.name, needle, t)) continue;
      if (
        results.some(
          (other) =>
            other.name === candidate.name &&
            other.station?.mode === candidate.station?.mode &&
            (!candidate.station || stationDistance(candidate, other) < 120),
        )
      )
        continue;
      results.push(candidate);
      if (results.length === 12) break;
    }
  const choose = (p: (typeof places)[number] & { station?: Station }) => {
    engine.current?.fly(p.lon, p.lat);
    setRadar(null);
    setSelected({ name: p.name, detail: p.fact, station: p.station, transport: p.kind === "flight" ? "flights" : undefined });
    setQuery("");
  };
  const search = () => {
    const values = query.split(",").map(Number);
    if (
      values.length === 2 &&
      values.every(Number.isFinite) &&
      values[0] >= 28.4 &&
      values[0] <= 28.88 &&
      values[1] >= 76.84 &&
      values[1] <= 77.45
    ) {
      engine.current?.fly(values[1], values[0]);
      setQuery("");
      return;
    }
    const plane = [...(engine.current?.entities.planes.values() ?? [])].find(
      (p) =>
        p.userData.entity?.name.toLowerCase().includes(query.toLowerCase()),
    );
    if (plane) {
      const [lon, lat] = unproject(plane.position.x, plane.position.z);
      engine.current?.fly(lon, lat);
      setSelected(plane.userData.entity);
      setQuery("");
      return;
    }
    if (results[0]) choose(results[0]);
    else
      setToast(
        "Try a landmark, station, visible flight name, or latitude,longitude within NCR.",
      );
  };
  const savePostcard = async () => {
    const blob = await engine.current?.postcard();
    if (!blob) return false;
    downloadPostcard(blob, "delhi");
    return true;
  };
  function visitStation(scene: TransitScene) {
    const city = engine.current;
    if (!city) return;
    city.visitTransitStation(scene);
    setLayers({ ...city.layers });
    setSelected(null);
    setRadar(null);
    setStationsOpen(false);
  }
  function inspectTransport(item: Inspection, lon: number, lat: number) {
    const city = engine.current;
    if (!city) return;
    const layer = item.transport ?? item.station?.mode;
    if (layer === "rail" || layer === "bus" || layer === "flights") {
      city.layers[layer] = true;
      setLayers({ ...city.layers });
    }
    city.fly(lon, lat);
    setSelected(item);
    setRadar(null);
    setTransport(undefined);
  }
  useEffect(() => { engine.current?.entities.setFlightFeed(flights.feed); }, [flights.feed]);
  const trainRoute = erailRouteUrl(selected?.trainNumber);
  return (
    <main>
      <div
        className="viewport"
        ref={host}
        aria-label={t("Interactive 3D miniature of Delhi NCR. Arrow keys pan. Enter opens the radius radar.")}
        tabIndex={error ? -1 : 0}
        aria-disabled={Boolean(error)}
        onKeyDown={(event) => {
          const steps: Record<string, [number, number]> = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          };
          const step = steps[event.key];
          if (step) {
            event.preventDefault();
            engine.current?.panKeys(...step);
          }
          if (event.key === "Enter") engine.current?.nearby();
        }}
      />
      {error && (
        <div role="alert" className="error glass" id="delhi-map-error">
          {t(error)}
        </div>
      )}
      <CityBrand city="delhi" />
      <div className="site-menu">
        <button className="glass utility-icon" type="button" aria-controls="map-site-nav"
          aria-expanded={navOpen} aria-label={t("Site menu")} title={t("Site menu")} onClick={() => setNavOpen(!navOpen)}>
          {navOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
        </button>
        <nav id="map-site-nav" className="home-links glass" aria-label={t("Site navigation")} hidden={!navOpen}>
          <a href="/blog/"><BookOpen size={16} aria-hidden="true" /> {t("Blog")}</a>
          <a href="/contact/"><MessageSquare size={16} aria-hidden="true" /> {t("Contact us")}</a>
        </nav>
      </div>
      <div className="search-panel glass">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <Search size={18} />
          <input
            ref={searchInput}
            disabled={Boolean(error)}
            aria-label={t("Search Delhi")}
            placeholder={t("Where in Delhi?")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>/</kbd>
        </form>
        {query && (
          <div className="search-results">
            {results.map((p) => (
              <button key={p.station?.id ?? p.name} onClick={() => choose(p)}>
                <MapPin size={15} />
                {t(p.name)}
                {p.station && <small>{p.fact}</small>}
                <ArrowUpRight size={14} />
              </button>
            ))}
            <button onClick={search}>{t("Search coordinates or flight")}</button>
          </div>
        )}
        <button className="nearby" disabled={Boolean(error)} aria-describedby={error ? "delhi-map-error" : undefined} onClick={() => engine.current?.nearby()}>
          <MapPin size={14} /> {t("What’s around here?")}
        </button>
      </div>
      <div className="top-controls">
        <IconChoices disabled={Boolean(error)} label={t("Lighting")} choices={lightingChoices} value={lighting} onChange={(value) => {
          setLighting(value);
          engine.current?.setLighting(value);
        }} />
        <ThemeSwitcher defaultTheme={APP_CONFIG.DEFAULT_THEME} />
        <button
          className="glass share"
          aria-label={t("Share view")}
          onClick={() => setShareOpen(true)}
        >
          <Share2 size={16} />
          <span>{t("Share")}</span>
        </button>
        {cityPicker}
      </div>
      {!stationScene && <section className="location-label">
        <span>{t("DELHI NATIONAL CAPITAL REGION")}</span>
        <h2>{t(selected?.name ?? "Meet Delhi, in miniature.")}</h2>
        <p>
          {centre[1].toFixed(3)}° N &nbsp; {centre[0].toFixed(3)}° E
        </p>
      </section>}
      <div className="transit-shortcuts" role="group" aria-label={t("Transport shortcuts")}>
        <button className="glass utility-icon" type="button" disabled={Boolean(error)}
          aria-label={t(showTransport ? "Hide transport shortcuts" : "Show transport shortcuts")}
          title={t(showTransport ? "Hide transport shortcuts" : "Show transport shortcuts")}
          aria-expanded={showTransport} aria-controls="transport-actions"
          onClick={() => setShowTransport(!showTransport)}>
          {showTransport ? <PanelLeftClose size={19} aria-hidden="true" /> : <PanelLeftOpen size={19} aria-hidden="true" />}
        </button>
        <div id="transport-actions" className="transport-actions glass" hidden={!showTransport || Boolean(error)}>
          <button type="button" className="utility-icon airport-express" aria-label={t("Visit IGI Airport Express")} title={t("Visit IGI Airport Express")} onClick={() => visitStation(transitScenes[0])}>
            <TrainFront size={19} aria-hidden="true" />
          </button>
          <button type="button" className="utility-icon" aria-label={t("Metro and RRTS stations")} title={t("Metro and RRTS stations")} onClick={() => setStationsOpen(true)}>
            <TramFront size={20} aria-hidden="true" />
          </button>
          {transportShortcuts.map(({ mode, label, Icon }) => (
            <button key={mode} type="button" className="utility-icon" aria-label={t(label)} title={t(label)} onClick={() => setTransport(mode)}>
              <Icon size={19} aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      {stationScene && !radar && !selected && (
        <div className="airport-caption glass">
          <strong>{stationScene.station}</strong>
          {stationScene.id !== "airport" && <span>{stationScene.line}</span>}
          <span>{stationSceneCaption(stationScene)}</span>
        </div>
      )}
      <div className="side-controls glass">
        <button
          aria-label={t("Zoom in")}
          disabled={Boolean(error)}
          onClick={() => {
            if (engine.current) {
              engine.current.camera.zoom = Math.min(
                35,
                engine.current.camera.zoom * 1.4,
              );
              engine.current.camera.updateProjectionMatrix();
            }
          }}
        >
          <Plus />
        </button>
        <button
          aria-label={t("Zoom out")}
          disabled={Boolean(error)}
          onClick={() => {
            if (engine.current) {
              engine.current.camera.zoom = Math.max(
                0.12,
                engine.current.camera.zoom / 1.4,
              );
              engine.current.camera.updateProjectionMatrix();
            }
          }}
        >
          <Minus />
        </button>
        <button
          aria-label={t("Reset north")}
          disabled={Boolean(error)}
          title={t("North · N")}
          onClick={() => engine.current?.north()}
        >
          <Compass />
        </button>
        <button
          aria-label={t("Home overview")}
          disabled={Boolean(error)}
          title={t("Home · H")}
          onClick={() => {
            engine.current?.reset();
            setSelected(null);
          }}
        >
          <House />
        </button>
        <button type="button" disabled={Boolean(error)} aria-label={t(showMinimap ? "Hide overview map" : "Show overview map")}
          title={t(showMinimap ? "Hide minimap" : "Show minimap")} aria-pressed={showMinimap} aria-controls="delhi-minimap"
          onClick={() => setShowMinimap(!showMinimap)}>
          <Map size={19} aria-hidden="true" />
        </button>
      </div>
      {radar && engine.current && (
        <RadiusRadar
          city={engine.current}
          point={radar}
          onClose={() => setRadar(null)}
          inspect={inspectTransport}
        />
      )}
      {selected && (
        <aside
          className={`inspector glass${selected.station ? " station-inspector" : ""}`}
        >
          <button
            aria-label={t("Close inspector")}
            className="close"
            onClick={() => setSelected(null)}
          >
            <X size={17} />
          </button>
          <span className="eyebrow">{t("A CLOSER LOOK")}</span>
          <h3>{t(selected.name)}</h3>
          <p>{selected.detail}</p>
          {trainRoute && <a href={trainRoute} target="_blank" rel="noreferrer">Train {selected.trainNumber} route on eRail</a>}
          {selected.transport && !selected.station && <TransportLinks mode={selected.transport} />}
          {selected.station && engine.current && (
            <DepartureBoard
              city={engine.current}
              stations={[selected.station]}
            />
          )}
        </aside>
      )}
      <Minimap centre={centre} visible={showMinimap && !error} onVisit={choose} onClose={() => setShowMinimap(false)} />
      <div className="bottom">
        <div className="dock glass" role="group" aria-label={t("Map layers")}>
          <button className="layer-menu-button" disabled={Boolean(error)} aria-label={t("Map layers")} title={t("Map layers")} onClick={() => setLayersOpen(true)}>
            <Layers size={20} aria-hidden="true" />
          </button>
          {layerControls.map(({ value: key, label, Icon }) => (
            <button
              className={"layer-icon " + key}
              key={key}
              aria-pressed={layers[key]}
              disabled={Boolean(error)}
              aria-label={t(label)}
              title={t("Toggle {layer} on the map", { layer: t(label) })}
              onClick={() => {
                const next = { ...layers, [key]: !layers[key] };
                setLayers(next);
                if (engine.current) engine.current.layers = next;
              }}
            ><Icon size={19} aria-hidden="true" /></button>
          ))}
          <button
            className="surprise"
            aria-label={t("Surprise me")}
          disabled={Boolean(error)}
            title={t("Surprise me · R")}
            onClick={() =>
              choose(places[Math.floor(Math.random() * places.length)])
            }
          >
            <Shuffle size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="status">
          <span role={error ? "status" : undefined}>
            {!error && <i />}
            {status.flight && `${t(status.flight)} · `}{t(status.text, status.values)}
          </span>
          {!error && <span>{t("Drag to pan · Scroll to zoom · Right-drag to orbit")}</span>}
          <button onClick={() => setAbout(true)}>
            <Info size={13} /> {t("Map & sources")}
          </button>
        </div>
      </div>
      {layersOpen && (
        <Modal title={t("Map layers")} onClose={() => setLayersOpen(false)}>
          <div className="layer-list">
            {layerControls.map(({ value, label, Icon }) => (
              <label key={value}>
                <Icon size={20} aria-hidden="true" />
                <span>{t(label)}</span>
                <input type="checkbox" checked={layers[value]} onChange={(event) => {
                  const next = { ...layers, [value]: event.target.checked };
                  setLayers(next);
                  if (engine.current) engine.current.layers = next;
                }} />
              </label>
            ))}
          </div>
        </Modal>
      )}
      {stationsOpen && (
        <Modal title={t("Metro and RRTS stations")} onClose={() => setStationsOpen(false)}>
          <div className="station-scenes">
            {transitScenes.map((scene) => (
              <button key={scene.id} type="button" onClick={() => visitStation(scene)}>
                <TrainFront size={20} aria-hidden="true" style={{ color: scene.accent }} />
                <span><strong>{scene.line}</strong><small>{scene.station}</small></span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {transport && engine.current && (
        <Modal title={t(transportShortcuts.find((entry) => entry.mode === transport)!.label)} onClose={() => setTransport(undefined)}>
          <TransportDetails city={engine.current} mode={transport} centre={centre} inspect={inspectTransport} />
        </Modal>
      )}
      {shareOpen && <ShareView city="delhi" note={note} setNote={setNote} savePostcard={error ? undefined : savePostcard}
        makeUrl={(value) => engine.current?.share(value) ?? location.href} close={() => setShareOpen(false)} />}
      {sponsorOpen && (
        <Modal
          title="Sponsor or claim a 3D pin"
          onClose={() => setSponsorOpen(false)}
        >
          <p>
            Support this map or get in touch about a sponsored map pin.
          </p>
          <div className="share-actions">
            <button
              onClick={() => {
                setSponsorOpen(false);
                setSupportOpen(true);
              }}
            >
              Support the map
            </button>
            <a href="/contact/#message">Contact us about sponsorship</a>
          </div>
        </Modal>
      )}
      {supportOpen && <SupportModal onClose={() => setSupportOpen(false)} />}
      {toast && (
        <div role="status" className="toast glass">
          {toast}
        </div>
      )}
      {about && (
        <div className="scrim" onClick={() => setAbout(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t("About Delhi NCR in Miniature")}
            className="about glass"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label={t("Close about")}
              onClick={() => setAbout(false)}
            >
              <X />
            </button>
            <h2>A small love letter to Delhi.</h2>
            <p>
              Explore ten landmark districts, real OpenStreetMap extracts where
              available. Building heights are estimated where tags are absent.
              Terrain uses Copernicus GLO-30, with 1.5× relief. Transit uses
              mapped routes and simulated services. Delhi Pulse includes
              labelled sample programmes.
            </p>
            <p>
              Flight observations come from <a href="https://flyitalyadsb.com/">FlyItalyADSB · CC BY-SA 4.0</a> and <a href="https://www.adsb.lol/docs/open-data/api">adsb.lol · ODbL 1.0</a>.
              Demonstration flights and simulated services are labelled. This
              map is for exploration.
            </p>
            <p>
              Map data © OpenStreetMap contributors, ODbL 1.0.{" "}
              <a href="https://www.openstreetmap.org/copyright">
                Data attribution
              </a>
            </p>
            <label>
              <input
                type="checkbox"
                checked={haze}
                disabled={Boolean(error)}
                aria-describedby="haze-description"
                onChange={(e) => {
                  setHaze(e.target.checked);
                  if (engine.current) {
                    engine.current.haze = e.target.checked;
                    engine.current.applyLighting();
                  }
                }}
              />{" "}
              {t("Illustrative haze")}
            </label>
            <p className="haze-description" id="haze-description">{t("Fades distant buildings for atmospheric depth. The effect is independent of Delhi’s air quality readings.")}</p>
            <p>
              <a href="/tiles/provenance.json">View bundled data provenance</a>
            </p>
            <button
              className="sponsor-link"
              onClick={() => {
                setAbout(false);
                setSponsorOpen(true);
              }}
            >
              Sponsor / Claim a 3D Pin
            </button>
            <nav className="tinydel-links" aria-label={t("Project links")}>
              <a href="/blog/">{t("Blog")}</a>
              <a href="/contact/">Support &amp; contact</a>
              <a href={CONTACT.x}>X</a>
              <a href={CONTACT.linkedIn}>LinkedIn</a>
              {CONTACT.github && <a href={CONTACT.github}>GitHub</a>}
              {CONTACT.buyMeACoffee && <a href={CONTACT.buyMeACoffee}>Buy Me a Coffee</a>}
            </nav>
          </section>
        </div>
      )}
    </main>
  );
}
