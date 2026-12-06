import { DepartureBoard } from "./DepartureBoard";
import { modeLabels, stationDistance, type Station } from "../data/timetables";
import { useEffect, useRef, useState } from "react";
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
  Camera,
} from "lucide-react";
import { CityEngine, type Inspection } from "../scene/CityEngine";
import { places, unproject } from "../data/city";
import { RadiusRadar } from "./RadiusRadar";
import SupportModal, { Modal } from "../components/SupportModal";
import ThemeSwitcher from "../components/ThemeSwitcher";
import { APP_CONFIG, CONTACT } from "../lib/appConfig";
import { installTracking, trackEvent } from "../lib/track";

export default function HudOverlay() {
  const host = useRef<HTMLDivElement>(null),
    engine = useRef<CityEngine | undefined>(undefined);
  const [query, setQuery] = useState(""),
    [status, setStatus] = useState("Preparing your miniature…"),
    [selected, setSelected] = useState<Inspection | null>(null),
    [lighting, setLighting] = useState("auto"),
    [layers, setLayers] = useState<Record<string, boolean>>({
      buildings: true,
      flights: true,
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
    let offlineTimer: number | undefined;
    const warmOfflineMap = () =>
      navigator.serviceWorker.controller?.postMessage("TINYDEL_SAVE_STARTER");
    try {
      city = new CityEngine(
        host.current,
        (item) => {
          setRadar(null);
          setSelected(item);
        },
        setStatus,
        (point) => {
          setSelected(null);
          setRadar(point);
        },
        () => {
          untrack = installTracking();
          if (import.meta.env.PROD && "serviceWorker" in navigator) {
            offlineTimer = window.setTimeout(() => {
              const controller = navigator.serviceWorker.controller;
              navigator.serviceWorker.addEventListener("controllerchange", warmOfflineMap);
              window.addEventListener("online", warmOfflineMap);
              void navigator.serviceWorker.register("/sw.js").then(() => {
                if (controller && navigator.serviceWorker.controller === controller) {
                  warmOfflineMap();
                }
              }).catch(() => undefined);
            }, 600);
          }
        },
      );
      engine.current = city;
      setLighting(city.lighting);
      setLayers({ ...city.layers });
      setHaze(city.haze);
    } catch {
      setError(
        "This device could not start WebGL. Enable hardware acceleration and reload to explore the 3D map.",
      );
      return;
    }
    const timer = setInterval(
      () =>
        setCentre(unproject(city.controls.target.x, city.controls.target.z)),
      500,
    );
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
        document
          .querySelector<HTMLInputElement>('input[aria-label="Search Delhi"]')
          ?.focus();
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
      window.clearTimeout(offlineTimer);
      navigator.serviceWorker?.removeEventListener("controllerchange", warmOfflineMap);
      window.removeEventListener("online", warmOfflineMap);
      untrack?.();
    };
  }, []);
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
    (place) => ({ ...place, fact: `${place.kind} � OpenStreetMap` }),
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
    ...stations,
    ...venues,
    ...aircraft,
    ...mapped,
  ];
  const results: SearchResult[] = [];
  if (needle)
    for (const candidate of candidates) {
      if (!candidate.name.toLowerCase().includes(needle)) continue;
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
    setSelected({ name: p.name, detail: p.fact, station: p.station });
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
    try {
      const blob = await engine.current?.postcard();
      if (!blob) throw new Error("Image unavailable");
      const url = URL.createObjectURL(blob),
        link = document.createElement("a");
      link.href = url;
      link.download = "tinydel-postcard.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      trackEvent("share");
      setToast("Postcard saved");
    } catch {
      setToast("Could not save the postcard");
    }
  };
  return (
    <main>
      <div
        className="viewport"
        ref={host}
        aria-label="Interactive 3D miniature of Delhi NCR. Arrow keys pan. Enter opens the radius radar."
        tabIndex={0}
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
        <div role="alert" className="error glass">
          {error}
        </div>
      )}
      <header className="brand">
        <span className="brand-mark">
          td<span>•</span>
        </span>
        <div>
          <h1>{APP_CONFIG.APP_NAME}</h1>
          <p>A little city. A lot of life.</p>
        </div>
      </header>
      <div className="search-panel glass">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <Search size={18} />
          <input
            aria-label="Search Delhi"
            placeholder="Where in Delhi?"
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
                {p.name}
                {p.station && <small>{p.fact}</small>}
                <ArrowUpRight size={14} />
              </button>
            ))}
            <button onClick={search}>Search coordinates or flight</button>
          </div>
        )}
        <button className="nearby" onClick={() => engine.current?.nearby()}>
          <MapPin size={14} /> What’s around here?
        </button>
      </div>
      <div className="top-controls">
        <div className="light-switch glass">
          <span className="sun-icon">☀</span>
          <select
            aria-label="Lighting"
            value={lighting}
            onChange={(e) => {
              setLighting(e.target.value);
              engine.current?.setLighting(e.target.value);
            }}
          >
            {[
              ["auto", "Auto · IST"],
              ["dawn", "Dawn"],
              ["day", "Day"],
              ["golden", "Golden hour"],
              ["night", "Night"],
            ].map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="theme glass">
          <ThemeSwitcher defaultTheme={APP_CONFIG.DEFAULT_THEME} />
        </div>
        <button
          className="glass share"
          aria-label="Share view"
          onClick={() => setShareOpen(true)}
        >
          <Share2 size={16} />
          Share
        </button>
      </div>
      <section className="location-label">
        <span>DELHI NATIONAL CAPITAL REGION</span>
        <h2>{selected?.name ?? "Meet Delhi, in miniature."}</h2>
        <p>
          {centre[1].toFixed(3)}° N &nbsp; {centre[0].toFixed(3)}° E
        </p>
      </section>
      <div className="side-controls glass">
        <button
          aria-label="Zoom in"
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
          aria-label="Zoom out"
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
          aria-label="Reset north"
          title="North · N"
          onClick={() => engine.current?.north()}
        >
          <Compass />
        </button>
        <button
          aria-label="Home overview"
          title="Home · H"
          onClick={() => {
            engine.current?.reset();
            setSelected(null);
          }}
        >
          H
        </button>
      </div>
      {radar && engine.current && (
        <RadiusRadar
          city={engine.current}
          point={radar}
          onClose={() => setRadar(null)}
        />
      )}
      {selected && (
        <aside
          className={`inspector glass${selected.station ? " station-inspector" : ""}`}
        >
          <button
            aria-label="Close inspector"
            className="close"
            onClick={() => setSelected(null)}
          >
            <X size={17} />
          </button>
          <span className="eyebrow">A CLOSER LOOK</span>
          <h3>{selected.name}</h3>
          <p>{selected.detail}</p>
          {selected.station && engine.current && (
            <DepartureBoard
              city={engine.current}
              stations={[selected.station]}
            />
          )}
        </aside>
      )}
      <div className="minimap glass" aria-label="Delhi overview map">
        <span>N ↑</span>
        <svg
          viewBox="0 0 180 125"
          role="img"
          aria-label="Click a landmark to visit it"
        >
          <path
            d="M98 0 Q70 30 108 65 T132 125"
            fill="none"
            stroke="#75a9b1"
            strokeWidth="8"
          />
          {places.map((p) => (
            <g
              key={p.name}
              role="button"
              tabIndex={0}
              aria-label={`Visit ${p.name}`}
              onClick={() => choose(p)}
              onKeyDown={(e) => {
                if (e.key === "Enter") choose(p);
              }}
            >
              <circle
                cx={(p.lon - 77.03) * 470}
                cy={(28.74 - p.lat) * 430}
                r="5"
              />
              <title>{p.name}</title>
            </g>
          ))}
          <circle
            cx={(centre[0] - 77.03) * 470}
            cy={(28.74 - centre[1]) * 430}
            r="8"
            fill="none"
            stroke="#d67b45"
            strokeWidth="2"
          />
        </svg>
        <span>DELHI NCR</span>
      </div>
      <div className="bottom">
        <div className="dock glass">
          <span className="dock-label">
            <Layers size={16} /> Explore
          </span>
          {Object.entries(layers).map(([key, on]) => (
            <button
              key={key}
              aria-pressed={on}
              onClick={() => {
                const next = { ...layers, [key]: !on };
                setLayers(next);
                if (engine.current) engine.current.layers = next;
              }}
            >
              {
                (
                  {
                    buildings: "Buildings",
                    flights: "Flights",
                    metro: "Metro / RRTS",
                    rail: "Railways",
                    bus: "Buses",
                    landmarks: "Landmarks",
                    pulse: "Delhi Pulse",
                  } as Record<string, string>
                )[key]
              }
            </button>
          ))}
          <button
            className="surprise"
            onClick={() =>
              choose(places[Math.floor(Math.random() * places.length)])
            }
          >
            <Shuffle size={16} />
            Surprise me <kbd>R</kbd>
          </button>
        </div>
        <div className="status">
          <span>
            <i />
            {status}
          </span>
          <span>Drag to pan · Scroll to zoom · Right-drag to orbit</span>
          <button onClick={() => setAbout(true)}>
            <Info size={13} /> Map & sources
          </button>
        </div>
      </div>
      {shareOpen && (
        <Modal title="Share this view" onClose={() => setShareOpen(false)}>
          <label className="share-note">
            Share note
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={200}
              rows={3}
            />
          </label>
          <div className="share-actions">
            <button
              className="ui-btn-primary"
              onClick={async () => {
                const url = engine.current?.share(note) ?? location.href;
                try {
                  await navigator.clipboard.writeText(url);
                  trackEvent("share");
                  setToast("View link copied");
                } catch {
                  setToast("Copy the view URL from your address bar");
                }
                setShareOpen(false);
              }}
            >
              Copy view link
            </button>
            <button onClick={savePostcard}>
              <Camera size={16} /> PNG postcard
            </button>
          </div>
        </Modal>
      )}
      {sponsorOpen && (
        <Modal
          title="Sponsor or claim a 3D pin"
          onClose={() => setSponsorOpen(false)}
        >
          <p>
            Support TinyDel or get in touch about a sponsored map pin.
          </p>
          <div className="share-actions">
            <button
              onClick={() => {
                setSponsorOpen(false);
                setSupportOpen(true);
              }}
            >
              Support TinyDel
            </button>
            <a href={CONTACT.email}>Email about sponsorship</a>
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
            aria-label="About TinyDel"
            className="about glass"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close"
              aria-label="Close about"
              onClick={() => setAbout(false)}
            >
              <X />
            </button>
            <h2>A small love letter to Delhi.</h2>
            <p>
              Explore ten landmark districts, real OpenStreetMap extracts where
              available. Building heights are estimated where tags are absent.
              Terrain uses Copernicus GLO-30, with 1.5� relief. Transit uses
              mapped routes and simulated services. Delhi Pulse includes
              labelled sample programmes.
            </p>
            <p>
              Flight observations come from public ADS-B when available.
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
                onChange={(e) => {
                  setHaze(e.target.checked);
                  if (engine.current) {
                    engine.current.haze = e.target.checked;
                    engine.current.applyLighting();
                  }
                }}
              />{" "}
              Illustrative haze
            </label>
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
            <nav className="tinydel-links" aria-label="TinyDel links">
              <a href="/blog/">Blog</a>
              <a href="/contact/">Support &amp; contact</a>
              <a href={CONTACT.x}>X</a>
              <a href={CONTACT.linkedIn}>LinkedIn</a>
              {CONTACT.github && <a href={CONTACT.github}>GitHub</a>}
              {CONTACT.buyMeACoffee && <a href={CONTACT.buyMeACoffee}>Buy Me a Coffee</a>}
              <a href={CONTACT.email}>Email</a>
            </nav>
          </section>
        </div>
      )}
    </main>
  );
}
