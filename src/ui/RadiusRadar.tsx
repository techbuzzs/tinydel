import { useLocale } from "../lib/locale";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { project, unproject } from "../data/city";
import type { CityEngine, Inspection } from "../scene/CityEngine";

import { DepartureBoard } from "./DepartureBoard";
import { type Mode } from "../data/timetables";

export function RadiusRadar({
  city,
  point,
  onClose,
  inspect,
}: {
  city: CityEngine;
  point: [number, number];
  onClose: () => void;
  inspect: (item: Inspection, lon: number, lat: number) => void;
}) {
  const { t } = useLocale();
  const [radius, setRadius] = useState(1500);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(timer);
  }, []);
  const [x, z] = project(...point);
  const range = (px: number, pz: number) => Math.hypot(px - x, pz - z);
  const visible = (lon: number, lat: number) =>
    range(...project(lon, lat)) <= radius;
  const places = city.gazetteer.nearby(x, z, radius).slice(0, 5);
  const nearbyStations = city.timetables
    .stations(city.entities.transit.routes)
    .filter((station) => visible(station.lon, station.lat))
    .sort(
      (a, b) =>
        range(...project(a.lon, a.lat)) - range(...project(b.lon, b.lat)),
    );
  const stations = (["bus", "metro", "rrts", "rail"] as Mode[]).flatMap(
    (mode) => {
      const nearest = nearbyStations.find((station) => station.mode === mode);
      return nearest ? [nearest] : [];
    },
  );
  const aircraft = [...city.entities.planes.values()]
    .filter((plane) => range(plane.position.x, plane.position.z) <= radius)
    .slice(0, 5);
  const events = city.pulse.venues
    .filter((venue) => visible(venue.lon, venue.lat))
    .flatMap((venue) =>
      venue.events
        .filter(
          (event) =>
            event.sample ||
            (Date.parse(event.end) > now &&
              Date.parse(event.start) < now + 24 * 3600000),
        )
        .map((event) => ({ venue, event })),
    )
    .slice(0, 5);
  return (
    <aside className="inspector radar glass" aria-labelledby="radar-title">
      <button
        className="close"
        aria-label={t("Close radius radar")}
        onClick={onClose}
      >
        <X size={17} />
      </button>
      <h3 id="radar-title">{t("What’s lying here?")}</h3>
      <fieldset>
        <legend className="sr-only">{t("Discovery radius")}</legend>
        {[
          [500, "500 m"],
          [1500, "1.5 km"],
          [3000, "3 km"],
        ].map(([value, label]) => (
          <button
            key={value}
            aria-pressed={radius === value}
            onClick={() => setRadius(Number(value))}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <h4>{t("Nearby places")}</h4>
      <ul>
        {places.map(({ place, distance }) => (
          <li key={`${place.id}-${place.lon}`}>
            <button onClick={() => city.fly(place.lon, place.lat, 4)}>
              {t(place.name)}
            </button>{" "}
            · {Math.round(distance)} m
          </li>
        ))}
      </ul>
      {!places.length && <p>{t("No mapped places in this radius.")}</p>}
      <DepartureBoard city={city} stations={stations} />
      <h4>{t("Aircraft")}</h4>
      <ul>
        {aircraft.map((plane) => {
          const item: Inspection | undefined = plane.userData.entity;
          if (!item) return null;
          return (
            <li key={plane.uuid}>
              <button onClick={() => inspect(item, ...unproject(plane.position.x, plane.position.z))}>
                {item.name}
              </button>{" · "}{item.detail}
            </li>
          );
        })}
      </ul>
      {!aircraft.length && <p>{t("No aircraft in this radius.")}</p>}
      <h4>{t("Events and screenings")}</h4>
      <ul>
        {events.map(({ venue, event }) => (
          <li key={`${venue.id}-${event.start}-${event.title}`}>
            {venue.name} · {event.title}
            {event.sample ? " · " + t("Sample") : ""}
          </li>
        ))}
      </ul>
      {!events.length && <p>{t("No bundled listings in this radius.")}</p>}
      {city.pulse.venues.some(
        (venue) => venue.kind === "cinema" && visible(venue.lon, venue.lat),
      ) &&
        city.pulse.cinemaSpotlight.length > 0 && (
          <>
            <h4>{t("India cinema releases")}</h4>
            <p>
              Film listings from TMDB. Local showtimes appear above when
              available.
            </p>
            <ul>
              {city.pulse.cinemaSpotlight.slice(0, 3).map((film) => (
                <li key={film.sourceUrl}>
                  <a href={film.sourceUrl}>{film.title}</a>
                </li>
              ))}
            </ul>
          </>
        )}
    </aside>
  );
}
