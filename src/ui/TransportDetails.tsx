import { useLocale } from "../lib/locale";
import { ArrowUpRight, BusFront, Plane, TrainFront } from "lucide-react";
import { useState } from "react";
import { stationDistance, type Station } from "../data/timetables";
import { unproject } from "../data/city";
import { delhiAirports } from "../data/delhiAirports";
import type { CityEngine, Inspection } from "../scene/CityEngine";
import { erailRouteUrl, erailTrainUrl, mappedRailTrain } from "../lib/railLinks";

export type TransportDetailMode = "rail" | "flights" | "bus";

const sources = {
  rail: [
    ["Running status on eRail", "https://erail.in/train-running-status"],
    ["Official NTES", "https://enquiry.indianrail.gov.in/mntes/"],
  ],
  flights: [
    ["Delhi Airport arrivals and departures", "https://www.newdelhiairport.in/live-flight-information/"],
    ["FlyItalyADSB · CC BY-SA 4.0", "https://flyitalyadsb.com/"],
  ],
  bus: [["DTC services and timetables", "https://dtc.delhi.gov.in/dtc/services-and-time-table"]],
};

export function TransportLinks({ mode }: { mode: TransportDetailMode }) {
  const { t } = useLocale();
  return (
    <div className="transport-links">
      {sources[mode].map(([name, url]) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {t(name)}<ArrowUpRight size={13} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

function TrainLookup() {
  const { t } = useLocale();
  const [number, setNumber] = useState("");
  const href = erailTrainUrl(number);
  return (
    <div className="train-lookup">
      <label>
        {t("Train number")}
        <input value={number} onChange={(event) => setNumber(event.target.value)}
          type="text" inputMode="numeric" maxLength={5} />
      </label>
      {href && <a href={href} target="_blank" rel="noreferrer">{t("Open train on eRail")}</a>}
    </div>
  );
}

export function TransportDetails({ city, mode, centre, inspect }: {
  city: CityEngine;
  mode: TransportDetailMode;
  centre: [number, number];
  inspect: (item: Inspection, lon: number, lat: number) => void;
}) {
  const { t } = useLocale();
  const [airportCode, setAirportCode] = useState("");
  const airport = delhiAirports.find((entry) => entry.code === airportCode);
  const location = airport ?? { lon: centre[0], lat: centre[1] };
  if (mode === "flights") {
    const flights = [...city.entities.planes.entries()]
      .flatMap(([id, mesh]) => {
        const item: Inspection | undefined = mesh.userData.entity;
        if (!item) return [];
        const [lon, lat] = unproject(mesh.position.x, mesh.position.z);
        return [{ id, item, lon, lat, distance: stationDistance(location, { lon, lat }) }];
      })
      .filter(({ id, distance }) => !airport || (distance <= airport.radius &&
        (airport.code === "DEL" || !id.startsWith("demo-"))))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 12);
    return (
      <>
        <p>{t(city.entities.mode)}</p>
        <label className="train-lookup">{t("Airport")}
          <select aria-label={t("NCR airport")} value={airportCode} onChange={(event) => setAirportCode(event.target.value)}>
            <option value="">{t("All Delhi NCR")}</option>
            {delhiAirports.map((entry) => <option key={entry.code} value={entry.code}>{entry.name} · {entry.code}</option>)}
          </select>
        </label>
        {airport && <>
          <p>{airport.detail}. The list shows aircraft reported nearby.</p>
          <div className="transport-links">
            <button onClick={() => inspect({ name: airport.name, detail: airport.detail, transport: "flights" }, airport.lon, airport.lat)}>
              <Plane size={17} aria-hidden="true" /> {t("View {place} on the map", { place: t(airport.name) })}
            </button>
            <a href={airport.url} target="_blank" rel="noreferrer">{t("Airport information")} <ArrowUpRight size={13} aria-hidden="true" /></a>
          </div>
        </>}
        <TransportLinks mode={mode} />
        <div className="station-scenes">
          {flights.map(({ id, item, lon, lat }) => (
            <button key={id} onClick={() => inspect(item, lon, lat)}>
              <Plane size={19} aria-hidden="true" />
              <span><strong>{item.name}</strong><small>{item.detail}</small></span>
            </button>
          ))}
        </div>
        {!flights.length && <p>{t("No aircraft positions to show. The airport board has flight-number lookup.")}</p>}
      </>
    );
  }

  const Icon = mode === "rail" ? TrainFront : BusFront;
  const named = new Set<string>();
  const nearby = city.timetables.stations(city.entities.transit.routes)
    .filter((station) => station.mode === mode && (mode === "bus" || station.code))
    .map((station) => ({ station, distance: stationDistance(location, station) }))
    .sort((a, b) => a.distance - b.distance)
    .filter(({ station }) => {
      const name = station.code || station.name;
      if (named.has(name)) return false;
      named.add(name);
      return true;
    })
    .slice(0, 8);
  function visit(station: Station) {
    inspect({
      name: station.name,
      detail: mode === "rail" ? "Railway station" : "DTC / Cluster bus stop",
      station,
    }, station.lon, station.lat);
  }
  return (
    <>
      <TransportLinks mode={mode} />
      {mode === "rail" && (
        <>
          <TrainLookup />
          <p><a href={erailRouteUrl(mappedRailTrain.number)} target="_blank" rel="noreferrer">
            Train 64433 · Ghaziabad–New Delhi route on eRail
          </a></p>
        </>
      )}
      <div className="station-scenes">
        {nearby.map(({ station, distance }) => (
          <button key={station.id} onClick={() => visit(station)}>
            <Icon size={19} aria-hidden="true" />
            <span>
              <strong>{t(station.name)}</strong>
              <small>{station.code ? station.code + " · " : ""}{(distance / 1000).toFixed(1)} km · {t("Departures")}</small>
            </span>
          </button>
        ))}
      </div>
      {!nearby.length && <p>{t(mode === "bus" ? "Bus stops are loading or unavailable." : "No railway stations available.")}</p>}
    </>
  );
}
