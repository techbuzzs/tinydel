import { placeMatches, useLocale } from "../lib/locale";
import { Landmark, Radar, Search, TrainFront } from "lucide-react";
import { useMemo, useState } from "react";
import { cities } from "../lib/cities";
import { regionalPoint, regionalScenes, type RegionalCity, type RegionalPlace, type RegionalRoute, type RegionalView } from "../lib/regionalScene";

type Place = { name: string; point: [number, number]; labels: string[]; transit: boolean; aliases?: string[] };

function indexPlaces(city: RegionalCity, routes: RegionalRoute[], mapped: RegionalPlace[] | undefined) {
  const places = new Map<string, Place>();
  for (const [name, lon, lat] of regionalScenes[city].landmarks) {
    places.set(name, { name, point: regionalPoint(city, lon, lat), labels: ["Landmark"], transit: false });
  }
  for (const route of routes) {
    for (const [name, x, z] of route.stops) {
      const existing = places.get(name);
      if (existing && Math.hypot(x - existing.point[0], z - existing.point[1]) < 500) {
        if (!existing.labels.includes(route.name)) existing.labels.push(route.name);
      } else {
        places.set(existing ? `${name}:${route.id}` : name, { name, point: [x, z], labels: [route.name], transit: true });
      }
    }
  }
  for (const [name, x, z, kind, aliases] of mapped ?? []) {
    const place = places.get(name);
    if (place && Math.hypot(x - place.point[0], z - place.point[1]) < 500) {
      place.aliases = [...new Set([...(place.aliases ?? []), ...aliases])];
    } else {
      places.set(`${name}:${x}:${z}`, { name, point: [x, z], labels: [kind], transit: kind !== "Place", aliases });
    }
  }
  return [...places.values()];
}

export function RegionalExplorer({ city, routes, mapped, view, focus }: {
  city: RegionalCity; routes: RegionalRoute[]; mapped?: RegionalPlace[]; view: RegionalView;
  focus: (x: number, z: number, zoom: number, name: string) => void;
}) {
  const { t } = useLocale();
  const cityName = t(cities[city].name);
  const places = useMemo(() => indexPlaces(city, routes, mapped), [city, routes, mapped]);
  const [query, setQuery] = useState("");
  const [nearby, setNearby] = useState(false);
  const [radius, setRadius] = useState(1500);
  const needle = query.trim().toLowerCase();
  const matches = needle ? places.filter((place) => placeMatches(place.name, needle, t, place.aliases)).slice(0, 7) : [];
  const around = nearby ? places.map((place) => ({ place, distance: Math.hypot(place.point[0] - view.x, place.point[1] - view.y) }))
    .filter((entry) => entry.distance <= radius).sort((a, b) => a.distance - b.distance).slice(0, 7) : [];

  function visit(place: Place) {
    focus(...place.point, place.transit ? 6.2 : 16, place.name);
    setQuery("");
  }

  function result(place: Place, distance?: number) {
    const Icon = place.transit ? TrainFront : Landmark;
    return <button type="button" key={`${place.name}:${place.point.join()}`} onClick={() => visit(place)}>
      <Icon size={16} aria-hidden="true" /><span>{t(place.name)}<small>{place.labels.map((label) => t(label)).join(" · ")}</small></span>
      {distance !== undefined && <small>{distance < 1000 ? `${Math.round(distance)} m` : `${(distance / 1000).toFixed(1)} km`}</small>}
    </button>;
  }

  return <div className="regional-explorer" aria-label={t("Explore {city}", { city: cityName })}>
    <form className="regional-explorer-bar glass" onSubmit={(event) => { event.preventDefault(); if (matches[0]) visit(matches[0]); }}>
      <label><Search size={17} aria-hidden="true" /><input aria-label={t("Search {city}", { city: cityName })} placeholder={t("Search {city}", { city: cityName })} value={query}
        onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }} /></label>
      <button type="button" title={t("Nearby places")} aria-label={t("Nearby places")} aria-expanded={nearby} onClick={() => setNearby(!nearby)}>
        <Radar size={18} aria-hidden="true" />
      </button>
    </form>
    {needle ? <div className="regional-explorer-results glass" aria-label={t("{city} search results", { city: cityName })}>
      {matches.length ? matches.map((place) => result(place)) : <p>{t("No mapped station or landmark found.")}</p>}
    </div> : nearby && <section className="regional-explorer-results glass" aria-label={t("Nearby {city} places", { city: cityName })}>
      <label>{t("Radius")} <select aria-label={t("{city} radius", { city: cityName })} value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
        <option value={500}>500 m</option><option value={1500}>1.5 km</option><option value={3000}>3 km</option>
      </select></label>
      {around.length ? around.map(({ place, distance }) => result(place, distance)) : <p>{t("Pan toward {city} or increase the radius.", { city: cityName })}</p>}
    </section>}
  </div>;
}
