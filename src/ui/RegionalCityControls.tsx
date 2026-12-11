import { useLocale } from "../lib/locale";
import { Building2, BusFront, Plane, TrainFront, TramFront } from "lucide-react";
import { useState } from "react";
import { regionalPoint, regionalScenes, type RegionalCity, type RegionalLayer, type RegionalRoute } from "../lib/regionalScene";
import { chennaiTerminalSchedules } from "../lib/regionalSchedules";
import { cities } from "../lib/cities";
import { freshFlightMs } from "../lib/flightReports";
import { erailTrainUrl } from "../lib/railLinks";
import type { useFlightFeed } from "./useFlightFeed";

const modes = [
  { id: "city", label: "Landmarks", Icon: Building2 },
  { id: "metro", label: "Metro", Icon: TramFront },
  { id: "rail", label: "Trains", Icon: TrainFront },
  { id: "bus", label: "Buses", Icon: BusFront },
  { id: "tram", label: "Trams", Icon: TramFront },
  { id: "airport", label: "Airport", Icon: Plane },
  { id: "flights", label: "Flights", Icon: Plane },
] as const;

export function RegionalCityControls({ city, layer, setLayer, routes, mapSurfaces, flights, focus }: {
  city: RegionalCity; layer: RegionalLayer; setLayer: (layer: RegionalLayer) => void; routes: RegionalRoute[]; mapSurfaces: boolean;
  flights: ReturnType<typeof useFlightFeed>;
  focus: (x: number, y: number, zoom: number, name: string) => void;
}) {
  const { t } = useLocale();
  const modeRoutes = routes.filter((route) => route.mode === layer);
  const [routeId, setRouteId] = useState<number>();
  const [flightId, setFlightId] = useState("");
  const route = modeRoutes.find((entry) => entry.id === routeId) ?? modeRoutes[0];
  const { flightFeed, airport, airportName, schedules } = regionalScenes[city];
  const published = route && schedules?.[route.mode];
  const terminals = city === "chennai" && route ? chennaiTerminalSchedules[route.id] : undefined;
  const available = new Set<RegionalLayer>(["city", ...routes.map(({ mode }) => mode)]);
  if (airport) available.add(flightFeed ? "flights" : "airport");
  const cityMotion = available.has("bus") ? "Simulated buses and trains"
    : available.has("tram") ? "Simulated metro, trains and trams"
    : !available.has("metro") ? "Simulated trains"
    : !available.has("rail") ? "Simulated metro services"
    : "Simulated metro and trains";
  const cityName = t(cities[city].name);
  const inRegion = (plane: { lon: number; lat: number }) => regionalPoint(city, plane.lon, plane.lat).every((x) => Math.abs(x) < 52000);
  const aircraft = flights.visible.filter(inRegion);
  const fresh = flights.fresh.filter(inRegion).length;
  const flight = aircraft.find((item) => item.id === flightId);
  const publishedMetro = city === "pune" && route && [13917123, 13916710].includes(route.id);
  const flyItaly = (flights.feed.flightProvider ?? aircraft[0]?.source) === "FlyItalyADSB";
  const status = fresh ? t("{count} live · {provider}", { count: fresh, provider: flights.feed.flightProvider ?? "ADS-B" }) : aircraft.length
    ? t("Estimated positions · awaiting fresh ADS-B reports")
    : flights.feed.source === "unavailable" ? t("Live ADS-B unavailable") : t("Awaiting fresh ADS-B reports");
  const credit = flyItaly ? <a href="https://flyitalyadsb.com/" target="_blank" rel="noreferrer">FlyItalyADSB · CC BY-SA 4.0</a>
    : <a href="https://www.adsb.lol/docs/open-data/api" target="_blank" rel="noreferrer">ADS-B coverage and credits</a>;

  function openRoute(next: RegionalRoute) {
    setRouteId(next.id);
    const stop = next.stops[Math.floor(next.stops.length / 3)];
    if (stop) focus(stop[1], stop[2], 2.4, stop[0]);
  }

  return <section className="regional-controls glass" aria-label={t("{city} 3D layers", { city: cityName })}>
    <div className="regional-modes">
      {modes.filter(({ id }) => available.has(id)).map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={layer === id}
        onClick={() => {
          setLayer(id);
          if (id === "metro" || id === "rail" || id === "bus" || id === "tram") {
            const item = routes.find((entry) => entry.mode === id);
            if (item) openRoute(item);
          } else if (airport && airportName && (id === "flights" || id === "airport")) focus(...regionalPoint(city, ...airport), flightFeed ? 0.7 : 4, airportName);
        }} title={t(label)}><Icon size={17} aria-hidden="true" /><span>{t(label)}</span></button>)}
    </div>
    {route && <>
      <div className="regional-selects">
        <select aria-label={t("{city} route", { city: cityName })} value={route.id} onChange={(event) => {
          const next = modeRoutes.find((entry) => entry.id === Number(event.target.value));
          if (next) openRoute(next);
        }}>
          {modeRoutes.map((entry) => <option key={entry.id} value={entry.id}>{t(entry.name)}</option>)}
        </select>
        <select aria-label={t("{city} stop", { city: cityName })} value="" onChange={(event) => {
          const stop = route.stops[Number(event.target.value)];
          if (stop) focus(stop[1], stop[2], 6.2, stop[0]);
        }}>
          <option value="" disabled>{t("Find a station")}</option>
          {route.stops.map(([name, x, z], index) => <option key={`${name}:${x}:${z}`} value={index}>{t(name)}</option>)}
        </select>
      </div>
      <p>{t(route.mode === "bus" ? "Simulated buses · mapped corridor" : route.mode === "tram" ? "Simulated trams · check local service" : "Simulated trains")}{route.level === "underground" || route.underground?.length ? " · " + t("Underground alignment shown at surface") : ""}</p>
      {published && <p><a href={published.url} target="_blank" rel="noreferrer">{t(published.label)}</a></p>}
      {city === "pune" && <p>{route.mode === "rail" ? (
        <><a href="https://cr.indianrailways.gov.in/offerings/schemes-and-services/preview/1123" target="_blank" rel="noreferrer">{t("Pune local timetables")}</a>
          {route.name.includes("12128") && <> · <a href={erailTrainUrl("12128")} target="_blank" rel="noreferrer">12128 running status</a></>}</>
      ) : route.name.startsWith("Pink") ? <a href="https://www.pmrda.gov.in/en/pune-metro-line-3/maan-hinjawadi-shivajinagar-metro-line/" target="_blank" rel="noreferrer">{t("Pink Line alignment · phased service")}</a>
        : <a href="https://www.punemetrorail.org/time-table?lang=en-US" target="_blank" rel="noreferrer">{t("Maha Metro published timetable")}</a>}</p>}
      {terminals && <details className="regional-schedule">
        <summary>{t("Scheduled terminal departures")}</summary>
        <ul>
          {terminals.terminals.map(({ name, regular, holidays }) => <li key={name}>
            {t(name)} · {t(holidays ? "Mon–Sat" : "Daily")} {regular.join("–")} IST
            {holidays && <> · {t("Sun/holidays")} {holidays.join("–")} IST</>}
          </li>)}
        </ul>
        <a href={terminals.source} target="_blank" rel="noreferrer">{t("CMRL terminal timetable and exceptions")}</a>
      </details>}
      {publishedMetro && <p>{t("Published service 06:00–23:00 IST · every 6 min at peak, 10 min off-peak")}</p>}
    </>}
    {route?.name.endsWith("mapped alignment") && <p>{t("Check the operator for the sections currently in service.")}</p>}
    {layer === "tram" && <p><a href="https://transport.wb.gov.in/about-us/department-at-a-glance/corporation/wbtc/ctc/" target="_blank" rel="noreferrer">{t("West Bengal Transport Corporation")}</a></p>}
    {layer === "city" && routes.length > 0 && <p>{t(cityMotion)}</p>}
    {layer === "airport" && airportName && <p>{t(airportName)} · {t(mapSurfaces ? "Mapped runway and ground surfaces" : "Mapped runway")} · {t("Live aircraft coverage unverified")}</p>}
    {layer === "flights" && <>
      {aircraft.length > 0 && <select aria-label={t("Live {city} aircraft", { city: cityName })} value={flight?.id ?? ""} onChange={(event) => {
        const plane = aircraft.find((item) => item.id === event.target.value);
        if (!plane) return;
        setFlightId(plane.id);
        focus(...regionalPoint(city, plane.lon, plane.lat), 0.85, plane.callsign);
      }}>
        <option value="" disabled>{t("Find a flight")}</option>
        {aircraft.map((plane) => <option key={plane.id} value={plane.id}>{plane.callsign}{flights.now - plane.observedAt >= freshFlightMs ? " · estimated" : ""}</option>)}
      </select>}
      <p role="status">{status}{flight ? ` · ${Math.round(flight.altitude)} m · report ${Math.max(0, Math.floor((flights.now - flight.observedAt) / 1000))} s ago` : ""}</p>
      <p>{credit}</p>
    </>}
  </section>;
}
