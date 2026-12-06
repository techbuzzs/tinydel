import * as T from "three";
import { project } from "../data/city";
import type { Terrain } from "./Terrain";
export type PulseEvent = {
  title: string;
  start: string;
  end: string;
  sample: boolean;
  sourceUrl?: string;
};
export type PulseVenue = {
  id: string;
  name: string;
  kind: "stadium" | "event" | "cinema";
  lon: number;
  lat: number;
  events: PulseEvent[];
};
export class DelhiPulse {
  cinemaSpotlight: { title: string; sourceUrl: string }[] = [];
  root = new T.Group();
  venues: PulseVenue[] = [];
  markers: {
    group: T.Group;
    ring: T.Mesh;
    light: T.Group;
    venue: PulseVenue;
  }[] = [];
  controller = new AbortController();
  constructor(private terrain: Terrain) {}
  async load() {
    try {
      await this.terrain.ready;
      const response = await fetch("/data/delhi-pulse.json", {
        signal: this.controller.signal,
      });
      if (!response.ok) throw new Error("pulse");
      const data = await response.json();
      if (!Array.isArray(data.venues)) throw new Error("pulse");
      this.cinemaSpotlight = Array.isArray(data.cinemaSpotlight)
        ? data.cinemaSpotlight
        : [];
      this.venues = data.venues.filter(
        (v: PulseVenue) =>
          Number.isFinite(v.lon) &&
          Number.isFinite(v.lat) &&
          Array.isArray(v.events),
      );
      for (const venue of this.venues) {
        const group = new T.Group(),
          [x, z] = project(venue.lon, venue.lat);
        group.position.set(x, this.terrain.height(x, z), z);
        const color =
          venue.kind === "stadium"
            ? "#91ebc1"
            : venue.kind === "cinema"
              ? "#ed9add"
              : "#ffc678";
        const beam = new T.Mesh(
          new T.CylinderGeometry(10, 30, 220, 16, 1, true),
          new T.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
            side: T.DoubleSide,
          }),
        );
        beam.position.y = 110;
        group.add(beam);
        const ring = new T.Mesh(
          new T.TorusGeometry(65, 3, 6, 48),
          new T.MeshBasicMaterial({ color }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 10;
        group.add(ring);
        const light = new T.Group();
        if (venue.kind === "stadium")
          for (const dx of [-90, 90])
            for (const dz of [-65, 65]) {
              const mast = new T.Mesh(
                new T.CylinderGeometry(2, 3, 60, 5),
                new T.MeshStandardMaterial({ color: "#657269" }),
              );
              mast.position.set(dx, 30, dz);
              light.add(mast);
              const panel = new T.Mesh(
                new T.BoxGeometry(18, 9, 6),
                new T.MeshBasicMaterial({ color: "#fff4b7" }),
              );
              panel.position.set(dx, 65, dz);
              light.add(panel);
              const pool = new T.Mesh(
                new T.CircleGeometry(45, 20),
                new T.MeshBasicMaterial({
                  color: "#fff6bc",
                  transparent: true,
                  opacity: 0.15,
                  depthWrite: false,
                }),
              );
              pool.rotation.x = -Math.PI / 2;
              pool.position.set(dx * 0.5, 3, dz * 0.5);
              light.add(pool);
            }
        group.add(light);
        group.userData.entity = {
          name: venue.name,
          detail: this.description(venue),
        };
        this.root.add(group);
        this.markers.push({ group, ring, light, venue });
      }
    } catch {
      /* Offline starter is precached; errors leave the rest of the map usable. */
    }
  }
  description(venue: PulseVenue) {
    return venue.events
      .map(
        (event) =>
          `${event.sample ? "Sample programme" : "Scheduled"} · ${event.title} · ${new Date(event.start).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })} IST`,
      )
      .join(" / ");
  }
  update(now: number, visible: boolean, night: boolean) {
    this.root.visible = visible;
    for (const [index, marker] of this.markers.entries()) {
      const active = marker.venue.events.some(
        (e) =>
          e.sample || (Date.parse(e.start) <= now && Date.parse(e.end) > now),
      );
      marker.group.visible = true;
      const pulse = 1 + Math.sin(now / 700 + index) * 0.12;
      marker.ring.scale.setScalar(active ? pulse : 1);
      marker.light.visible = night && active;
    }
  }
  dispose() {
    this.controller.abort();
  }
}
