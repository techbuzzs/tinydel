import * as T from "three";
import { mappedRailTrain } from "../lib/railLinks";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { project } from "../data/city";
import { loadTransit, type TransitRoute } from "../data/delhiTransit";
import type { OcclusionGrid } from "./occlusionGrid";
import {
  stationDistance,
  normalName,
  type Departure,
  type Station,
} from "../data/timetables";

export class Track {
  points: T.Vector3[];
  distances = [0];
  length: number;
  constructor(route: TransitRoute, ground: (x: number, z: number) => number) {
    this.points = route.points.map(([lon, lat], i) => {
      const [x, z] = project(lon, lat);
      return new T.Vector3(
        x,
        ground(x, z) + (route.pointLevels?.[i] ?? 0) + 6,
        z,
      );
    });
    for (let i = 1; i < this.points.length; i++)
      this.distances.push(
        this.distances[i - 1] +
          Math.hypot(
            this.points[i].x - this.points[i - 1].x,
            this.points[i].z - this.points[i - 1].z,
          ),
      );
    this.length = this.distances.at(-1)!;
  }
  sample(distance: number) {
    const d = T.MathUtils.clamp(distance, 0, this.length);
    let low = 0,
      high = this.distances.length - 1;
    while (low + 1 < high) {
      const middle = (low + high) >> 1;
      if (this.distances[middle] <= d) low = middle;
      else high = middle;
    }
    const t =
      (d - this.distances[low]) /
      Math.max(0.001, this.distances[high] - this.distances[low]);
    const position = this.points[low].clone().lerp(this.points[high], t);
    const ahead = this.points[high].clone().sub(this.points[low]).normalize();
    return { position, tangent: ahead };
  }
}

type Stop = { distance: number; name: string };
const carriageMaterial = new T.MeshStandardMaterial({ vertexColors: true });

function coloredBox(width: number, height: number, length: number, y: number, color: string) {
  const geometry = new T.BoxGeometry(width, height, length).translate(0, y, 0);
  const tint = new T.Color(color);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geometry;
}
type Leg = {
  start: number;
  end: number;
  from: Stop;
  to: Stop;
  direction: number;
};
export function serviceLegs(stops: Stop[], speed: number, dwell = 25) {
  const legs: Leg[] = [];
  let time = 0;
  for (const direction of [1, -1]) {
    const ordered = direction === 1 ? stops : [...stops].reverse();
    for (let i = 0; i < ordered.length - 1; i++) {
      const from = ordered[i],
        to = ordered[i + 1];
      legs.push({ start: time, end: time + dwell, from, to: from, direction });
      time += dwell;
      const duration = Math.max(
        15,
        Math.abs(to.distance - from.distance) / speed,
      );
      legs.push({ start: time, end: time + duration, from, to, direction });
      time += duration;
    }
  }
  return { legs, duration: time };
}

export class Transit {
  root = new T.Group();
  routes: TransitRoute[] = [];
  controller = new AbortController();
  disposed = false;
  vehicles: {
    mesh: T.Group;
    track: Track;
    route: TransitRoute;
    legs: Leg[];
    duration: number;
    offset: number;
    distance: number;
    nextStop: string;
    eta: number;
  }[] = [];
  constructor(private ground: (x: number, z: number) => number) {}
  async load() {
    try {
      const routes = await loadTransit(this.controller.signal);
      if (this.disposed) return;
      this.routes = routes;
      for (const route of routes) this.add(route);
    } catch {
      this.routes = [];
    }
  }
  add(route: TransitRoute) {
    const track = new Track(route, this.ground);
    const color = /^#[0-9a-f]{6}$/i.test(route.color) ? route.color : "#71969d";
    const railGeometry = new T.BufferGeometry().setFromPoints(track.points);
    const line = new T.Line(
      railGeometry,
      new T.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }),
    );
    line.userData.layer = route.type;
    this.root.add(line);
    // Render below-grade geometry independently, preserving mapped segment transitions.
    const tunnelPoints: T.Vector3[] = [];
    for (let i = 1; i < track.points.length; i++)
      if ((route.pointLevels[i] ?? 0) < 0)
        tunnelPoints.push(track.points[i - 1], track.points[i]);
    if (tunnelPoints.length) {
      const tunnel = new T.LineSegments(
        new T.BufferGeometry().setFromPoints(tunnelPoints),
        new T.LineBasicMaterial({ color, transparent: true, opacity: 0.35 }),
      );
      tunnel.userData.layer = route.type;
      this.root.add(tunnel);
    }
    const stops = route.stations
      .map((s) => ({
        name: s.name,
        distance: T.MathUtils.clamp(s.distance, 0, track.length),
      }))
      .sort((a, b) => a.distance - b.distance)
      .filter((s, i, a) => !i || s.distance - a[i - 1].distance > 10);
    if (stops.length < 2) return;
    for (const stop of stops) {
      const marker = new T.Mesh(
        new T.BoxGeometry(8, 2, 85),
        new T.MeshStandardMaterial({ color: "#ede7d8" }),
      );
      const pose = track.sample(stop.distance);
      marker.position.copy(pose.position);
      marker.rotation.y = Math.atan2(pose.tangent.x, pose.tangent.z);
      marker.translateX(12);
      marker.userData = {
        layer: route.type,
        entity: {
          name: stop.name,
          detail: `${route.name} · mapped station · simulated service`,
          trainNumber: route.name === mappedRailTrain.routeName ? mappedRailTrain.number : undefined,
        },
      };
      this.root.add(marker);
    }
    const service = serviceLegs(
      stops,
      route.type === "bus"
        ? 9
        : route.name.toLowerCase().includes("namo")
          ? 28
          : 18,
    );
    const parts = [
      coloredBox(8, 7, 21, 3.5, route.type === "bus" ? color : "#eeeae1"),
      coloredBox(8.2, 2.5, 18.5, 4.8, "#34505d"),
      coloredBox(7, 1.2, 20, 7.5, color),
    ];
    const carriage = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    for (let i = 0; i < 2; i++) {
      const mesh = new T.Group();
      mesh.userData.layer = route.type;
      for (let coach = 0; coach < (route.type === "bus" ? 1 : 6); coach++) {
        mesh.add(new T.Mesh(carriage, carriageMaterial));
      }
      this.root.add(mesh);
      this.vehicles.push({
        mesh,
        track,
        route,
        ...service,
        offset: i * 0.5,
        distance: 0,
        nextStop: stops[0].name,
        eta: 0,
      });
    }
  }
  update(
    now: number,
    layers: Record<string, boolean>,
    grid: OcclusionGrid,
    towardCamera: T.Vector3,
    checkOcclusion: boolean,
  ) {
    for (const child of this.root.children)
      child.visible = layers[child.userData.layer] ?? true;
    for (const vehicle of this.vehicles) {
      const time =
        (now / 1000 + vehicle.offset * vehicle.duration) % vehicle.duration;
      const leg =
        vehicle.legs.find((leg) => time < leg.end) ?? vehicle.legs.at(-1)!;
      const fraction = T.MathUtils.clamp(
        (time - leg.start) / (leg.end - leg.start),
        0,
        1,
      );
      // Smooth acceleration/deceleration with zero velocity at station dwell boundaries.
      const progress = fraction * fraction * (3 - 2 * fraction);
      vehicle.distance = T.MathUtils.lerp(
        leg.from.distance,
        leg.to.distance,
        progress,
      );
      vehicle.nextStop = leg.to.name;
      vehicle.eta = Math.ceil(leg.end - time);
      vehicle.mesh.userData.entity = {
        transport: vehicle.route.type === "metro" ? undefined : vehicle.route.type,
        trainNumber: vehicle.route.name === mappedRailTrain.routeName ? mappedRailTrain.number : undefined,
        name: vehicle.route.name,
        detail: `Simulated service · ${leg.from === leg.to ? "At" : "Next"} ${leg.to.name} · ${vehicle.eta}s · ${vehicle.route.source}`,
      };
      const halfLength = Math.min(vehicle.track.length / 2, (vehicle.mesh.children.length - 1) * 12);
      const centre = T.MathUtils.clamp(vehicle.distance, halfLength, vehicle.track.length - halfLength);
      vehicle.mesh.children.forEach((coach, index) => {
        const offset = vehicle.mesh.children.length > 1
          ? halfLength * (1 - 2 * index / (vehicle.mesh.children.length - 1))
          : 0;
        const distance = centre + offset * leg.direction;
        const pose = vehicle.track.sample(distance);
        const ahead = vehicle.track.sample(distance + 9).position;
        const behind = vehicle.track.sample(distance - 9).position;
        const tangent = ahead.sub(behind);
        coach.position.copy(pose.position);
        coach.rotation.y =
          Math.atan2(tangent.x, tangent.z) +
          (leg.direction < 0 ? Math.PI : 0);
        if (checkOcclusion) {
          const top = pose.position.clone().add(new T.Vector3(0, 6, 0));
          coach.visible =
            !layers.buildings || !grid.occluded(top, towardCamera);
        }
      });
    }
  }
  departures(station: Station, now: number): Departure[] {
    const matching = this.routes.filter((route) => {
      const mode =
        route.type === "metro" && /RRTS|RapidX|Namo Bharat/i.test(route.name)
          ? "rrts"
          : route.type;
      return mode === station.mode;
    });
    const services = new Map(
      matching.flatMap((route) => {
        const stop = route.stations.find(
          (candidate) =>
            normalName(candidate.name) === normalName(station.name) &&
            stationDistance(candidate, station) < 450,
        );
        return stop ? [[route.id, stop.name] as const] : [];
      }),
    );
    return this.vehicles.flatMap((vehicle, index) => {
      const stationName = services.get(vehicle.route.id);
      if (!stationName) return [];
      const time =
        (now / 1000 + vehicle.offset * vehicle.duration) % vehicle.duration;
      return vehicle.legs
        .filter((leg) => leg.from === leg.to && leg.from.name === stationName)
        .map((leg) => {
          const seconds =
            (leg.end - time + vehicle.duration) % vehicle.duration;
          return {
            id: `${index}:${leg.end}`,
            at: now + seconds * 1000,
            line: vehicle.route.name.split(" (")[0],
            trainNumber: vehicle.route.name === mappedRailTrain.routeName ? mappedRailTrain.number : undefined,
            destination:
              leg.direction === 1
                ? vehicle.legs[vehicle.legs.length / 2 - 1].to.name
                : vehicle.legs.at(-1)?.to.name,
            source: "TinyDel demo service",
            status: "Simulated" as const,
          };
        });
    });
  }
  dispose() {
    this.disposed = true;
    this.controller.abort();
  }
}
