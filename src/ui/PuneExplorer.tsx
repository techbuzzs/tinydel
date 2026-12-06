import { Landmark, Radar, Search, TrainFront } from "lucide-react";
import { useMemo, useState } from "react";
import { regionalPoint, regionalScenes, type RegionalRoute, type RegionalView } from "../lib/regionalScene";

type Place = { name: string; point: [number, number]; labels: string[]; transit: boolean };

function indexPlaces(routes: RegionalRoute[]) {
  const places = new Map<string, Place>();
  for (const [name, lon, lat] of regionalScenes.pune.landmarks) {
    places.set(name, { name, point: regionalPoint("pune", lon, lat), labels: ["Landmark"], transit: false });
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
  return [...places.values()];
}

export function PuneExplorer({ routes, view, focus }: {
  routes: RegionalRoute[]; view: RegionalView;
  focus: (x: number, z: number, zoom: number, name: string) => void;
}) {
  const places = useMemo(() => indexPlaces(routes), [routes]);
  const [query, setQuery] = useState("");
  const [nearby, setNearby] = useState(false);
  const [radius, setRadius] = useState(1500);
  const needle = query.trim().toLowerCase();
  const matches = needle ? places.filter((place) => place.name.toLowerCase().includes(needle)).slice(0, 7) : [];
  const around = nearby ? places.map((place) => ({ place, distance: Math.hypot(place.point[0] - view.x, place.point[1] - view.y) }))
    .filter((entry) => entry.distance <= radius).sort((a, b) => a.distance - b.distance).slice(0, 7) : [];

  function visit(place: Place) {
    focus(...place.point, place.transit ? 6.2 : 16, place.name);
    setQuery("");
  }

  function result(place: Place, distance?: number) {
    const Icon = place.transit ? TrainFront : Landmark;
    return <button type="button" key={`${place.name}:${place.point.join()}`} onClick={() => visit(place)}>
      <Icon size={16} aria-hidden="true" /><span>{place.name}<small>{place.labels.join(" · ")}</small></span>
      {distance !== undefined && <small>{distance < 1000 ? `${Math.round(distance)} m` : `${(distance / 1000).toFixed(1)} km`}</small>}
    </button>;
  }

  return <div className="pune-explorer" aria-label="Explore Pune">
    <form className="pune-explorer-bar glass" onSubmit={(event) => { event.preventDefault(); if (matches[0]) visit(matches[0]); }}>
      <label><Search size={17} aria-hidden="true" /><input aria-label="Search Pune" placeholder="Search Pune" value={query}
        onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setQuery(""); }} /></label>
      <button type="button" title="Nearby places" aria-label="Nearby places" aria-expanded={nearby} onClick={() => setNearby(!nearby)}>
        <Radar size={18} aria-hidden="true" />
      </button>
    </form>
    {needle ? <div className="pune-explorer-results glass" aria-label="Pune search results">
      {matches.length ? matches.map((place) => result(place)) : <p>No mapped station or landmark found.</p>}
    </div> : nearby && <section className="pune-explorer-results glass" aria-label="Nearby Pune places">
      <label>Radius <select aria-label="Pune radius" value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
        <option value={500}>500 m</option><option value={1500}>1.5 km</option><option value={3000}>3 km</option>
      </select></label>
      {around.length ? around.map(({ place, distance }) => result(place, distance)) : <p>Pan toward Pune or increase the radius.</p>}
    </section>}
  </div>;
}
