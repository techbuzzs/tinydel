import { Check, ChevronDown, CloudDownload, Lightbulb, MapPin, MapPinned, Settings2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cities, cityIcon, cityTitle, type CityId, type DetailState, type DownloadMode } from "../lib/cities";

export function CityBrand({ city }: { city: CityId }) {
  return (
    <header className="brand">
      <img className="city-brand-icon" src={cityIcon(city)} width={42} height={42} alt="" />
      <div><h1 aria-label={cityTitle(city)}>{cities[city].name}</h1><p>In Miniature</p></div>
    </header>
  );
}

export function CityPicker({ city, choose, mode, setMode, state, ready, detailOnDemand, download }: {
  city: CityId;
  choose: (city: CityId) => void;
  mode: DownloadMode;
  setMode: (mode: DownloadMode) => void;
  state: DetailState;
  ready: boolean;
  detailOnDemand: boolean;
  download: () => void;
}) {
  const [open, setOpen] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !shell.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  return (
    <div className="city-picker" ref={shell} onKeyDown={(event) => {
      if (event.key !== "Escape" || !open) return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    }}>
      <button ref={trigger} type="button" className="city-picker-trigger glass" aria-label="Change city"
        title="Change city" aria-expanded={open} aria-controls="city-picker-panel" onClick={() => setOpen(!open)}>
        <MapPin size={17} aria-hidden="true" /><span>Change city</span><ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && (
        <section className="city-picker-panel glass" id="city-picker-panel" aria-label="Cities and downloads">
          <div className="city-picker-list">
            {(Object.keys(cities) as CityId[]).map((id) => (
              <button type="button" key={id} aria-pressed={id === city} onClick={() => {
                choose(id);
                setOpen(false);
                trigger.current?.focus();
              }}>
                <img src={cityIcon(id)} width={29} height={29} alt="" />
                <span>{cities[id].name}<small>{cities[id].landmark}</small></span>
                {id === city && <Check size={17} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <fieldset className="city-download-settings">
            <legend><Settings2 size={15} aria-hidden="true" /> Map downloads</legend>
            {!detailOnDemand && <><label><input type="radio" name="map-downloads" checked={mode === "automatic"}
              onChange={() => setMode("automatic")} /> After the map opens</label>
            <label><input type="radio" name="map-downloads" checked={mode === "manual"}
              onChange={() => setMode("manual")} /> On demand</label></>}
            <button type="button" className="city-download-action" disabled={!ready || state === "loading" || state === "ready"}
              onClick={download}>
              <CloudDownload size={16} aria-hidden="true" />
              {state === "ready" ? "Saved for offline use" : state === "loading" ? "Downloading…" :
                city === "delhi" ? "Save Delhi offline starter" : "Download map detail"}
            </button>
            {state === "error" && <p role="status">Download unavailable. Try again when online.</p>}
          </fieldset>
          <nav className="city-request-links" aria-label="Request additions">
            <a href={`/contact/?request=city&fromCity=${city}#message`}><MapPinned size={15} aria-hidden="true" />Request a city</a>
            <a href={`/contact/?request=feature&fromCity=${city}#message`}><Lightbulb size={15} aria-hidden="true" />Request a feature</a>
          </nav>
        </section>
      )}
    </div>
  );
}
