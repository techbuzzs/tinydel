import { LanguageSelector, useLocale } from "../lib/locale";
import { Check, ChevronDown, CloudDownload, Lightbulb, MapPin, MapPinned, Settings2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cities, cityIcon, type CityId, type DetailState, type DownloadMode } from "../lib/cities";

function CityIcon({ city, size }: { city: CityId; size: number }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <MapPin className="city-brand-icon" width={size} height={size} aria-hidden="true" />
    : <img className="city-brand-icon" src={cityIcon(city)} width={size} height={size} alt="" onError={() => setFailed(true)} />;
}

export function CityBrand({ city }: { city: CityId }) {
  const { t } = useLocale();
  return (
    <header className="brand">
      <CityIcon key={city} city={city} size={42} />
      <div><h1 aria-label={t("{city} in Miniature", { city: t(cities[city].name) })}>{t(cities[city].name)}</h1><p>{t("In Miniature")}</p></div>
    </header>
  );
}

export function CityPicker({ city, choose, mode, setMode, state, ready, detailOnDemand, tiledDetail, download, onOpen }: {
  city: CityId;
  choose: (city: CityId) => void;
  mode: DownloadMode;
  setMode: (mode: DownloadMode) => void;
  state: DetailState;
  ready: boolean;
  detailOnDemand: boolean;
  tiledDetail: boolean;
  download: () => void;
  onOpen?: () => void;
}) {
  const { t } = useLocale();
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
      <a className="city-picker-trigger glass" href={city === "delhi" ? "/play/" : `/play/#${city}`}>{t("Games")}</a>
      <button ref={trigger} type="button" className="city-picker-trigger glass" aria-label={t("Change city")}
        title={t("Change city")} aria-expanded={open} aria-controls="city-picker-panel" onClick={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}>
        <MapPin size={17} aria-hidden="true" /><span>{t("Change city")}</span><ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && (
        <section className="city-picker-panel glass" id="city-picker-panel" aria-label={t("Cities and downloads")}>
          <LanguageSelector />
          <div className="city-picker-list">
            {(Object.keys(cities) as CityId[]).map((id) => (
              <button type="button" key={id} aria-pressed={id === city} onClick={() => {
                choose(id);
                setOpen(false);
                trigger.current?.focus();
              }}>
                <CityIcon city={id} size={29} />
                <span>{t(cities[id].name)}<small>{t(cities[id].landmark)}</small></span>
                {id === city && <Check size={17} aria-hidden="true" />}
              </button>
            ))}
          </div>
          <fieldset className="city-download-settings">
            <legend><Settings2 size={15} aria-hidden="true" /> {t("Map downloads")}</legend>
            {!detailOnDemand && <><label><input type="radio" name="map-downloads" checked={mode === "automatic"}
              onChange={() => setMode("automatic")} /> {t("After the map opens")}</label>
            <label><input type="radio" name="map-downloads" checked={mode === "manual"}
              onChange={() => setMode("manual")} /> {t("On demand")}</label></>}
            <button type="button" className="city-download-action" disabled={!ready || state === "loading" || state === "ready"}
              onClick={download}>
              <CloudDownload size={16} aria-hidden="true" />
              {t(state === "ready" ? tiledDetail ? "3D starter saved offline" : "Saved for offline use" : state === "loading" ? "Downloading…" :
                city === "delhi" ? "Save Delhi offline starter" : "Download map detail")}
            </button>
            {state === "error" && <p role="status">{t("Download unavailable. Try again when online.")}</p>}
          </fieldset>
          <a href="/play/#settings" className="city-picker-trigger">{t("Games & settings")}</a>
          <nav className="city-request-links" aria-label={t("Request additions")}>
            <a href={`/contact/?request=city&fromCity=${city}#message`}><MapPinned size={15} aria-hidden="true" />{t("Request a city")}</a>
            <a href={`/contact/?request=feature&fromCity=${city}#message`}><Lightbulb size={15} aria-hidden="true" />{t("Request a feature")}</a>
          </nav>
        </section>
      )}
    </div>
  );
}
