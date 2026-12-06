import * as T from "three";
import { project, unproject } from "../data/city";
import { Transit } from "./Transit";
import { flightPose } from "./flightModel";
import type { Terrain } from "./Terrain";
import type { Airport } from "./Airport";
import type {
  BusPosition,
  RailDelay,
  DepartureUpdate,
} from "../../worker/transit";
import type { OcclusionGrid } from "./occlusionGrid";
export type Observation = {
  id: string;
  callsign: string;
  lon: number;
  lat: number;
  altitude: number;
  speed: number;
  heading: number;
  observedAt: number;
  source: string;
  onGround?: boolean;
};
export class LiveEntities {
  root = new T.Group();
  buffers = new Map<string, Observation[]>();
  planes = new Map<string, T.Group>();
  shadows = new Map<string, T.Mesh>();
  transit: Transit;
  buses = new Map<string, T.Mesh>();
  busSource = "simulation";
  railServices: RailDelay[] = [];
  departureUpdates: DepartureUpdate[] = [];
  railReceivedAt = 0;
  mode = "Demonstration flights";
  lastPoll = 0;
  lastUpdate = 0;
  lastOcclusion = 0;
  disposed = false;
  controller: AbortController | undefined;
  get vehicles() {
    return this.transit.vehicles;
  }
  constructor(
    private terrain: Terrain,
    private airport: Airport,
    private grid: OcclusionGrid,
  ) {
    this.transit = new Transit(terrain.height);
    this.root.add(this.transit.root);
  }
  ingest(items: Observation[]) {
    for (const o of items) {
      if (
        ![o.lon, o.lat, o.altitude, o.heading, o.speed, o.observedAt].every(
          Number.isFinite,
        ) ||
        Math.abs(Date.now() - o.observedAt) > 120000
      )
        continue;
      const rows = this.buffers.get(o.id) ?? [];
      if (rows.some((r) => r.observedAt === o.observedAt)) continue;
      const previous = rows.at(-1);
      if (previous && o.observedAt > previous.observedAt) {
        const elapsed = (o.observedAt - previous.observedAt) / 1000;
        const distance = Math.hypot(
          (o.lon - previous.lon) * 97800,
          (o.lat - previous.lat) * 111320,
        );
        if (distance > Math.max(500, elapsed * 350)) continue;
      }
      rows.push(o);
      rows.sort((a, b) => a.observedAt - b.observedAt);
      this.buffers.set(o.id, rows.slice(-12));
    }
  }
  async poll() {
    const endpoint = import.meta.env.VITE_TELEMETRY_URL || "/api/live";
    this.controller = new AbortController();
    const timer = setTimeout(() => this.controller?.abort(), 7000);
    try {
      const response = await fetch(endpoint, {
        signal: this.controller.signal,
      });
      if (!response.ok) throw new Error("offline");
      const data = await response.json();
      if (!this.disposed && Array.isArray(data.aircraft)) {
        this.ingest(data.aircraft);
        this.updateBuses(data.buses?.vehicles ?? []);
        this.busSource =
          typeof data.buses?.source === "string"
            ? data.buses.source
            : "simulation";
        this.railServices = Array.isArray(data.rail?.services)
          ? data.rail.services
          : [];
        this.railReceivedAt = Number.isFinite(data.generatedAt)
          ? data.generatedAt
          : 0;
        this.departureUpdates = Array.isArray(data.departureUpdates)
          ? data.departureUpdates
          : [];
        this.mode =
          data.source === "live"
            ? "Live ADS-B observations"
            : "Demonstration flights";
      }
    } catch {
      if (!this.disposed) {
        this.mode = "Demonstration flights";
        this.busSource = "simulation";
        this.updateBuses([]);
        this.railServices = [];
        this.departureUpdates = [];
      }
    } finally {
      clearTimeout(timer);
    }
  }
  updateBuses(positions: BusPosition[]) {
    const active = new Set<string>();
    for (const position of positions) {
      if (
        !position?.id ||
        ![position.lon, position.lat, position.observedAt].every(
          Number.isFinite,
        ) ||
        Date.now() - position.observedAt > 120000
      )
        continue;
      active.add(position.id);
      let bus = this.buses.get(position.id);
      if (!bus) {
        bus = new T.Mesh(
          new T.BoxGeometry(9, 10, 22),
          new T.MeshStandardMaterial({
            color: "#619a73",
            emissive: "#406949",
            emissiveIntensity: 0.2,
          }),
        );
        this.buses.set(position.id, bus);
        this.root.add(bus);
      }
      const [x, z] = project(position.lon, position.lat);
      const target = new T.Vector3(x, this.terrain.height(x, z) + 6, z);
      if (!bus.userData.target || bus.position.distanceTo(target) > 1000)
        bus.position.copy(target);
      bus.userData = {
        layer: "bus",
        target,
        entity: {
          name: `DTC / Cluster ${position.routeId || position.id}`,
          detail: "Live Delhi OTD observation",
        },
      };
      if (position.bearing != null)
        bus.rotation.y = (-position.bearing * Math.PI) / 180;
    }
    for (const [id, bus] of this.buses)
      if (!active.has(id)) {
        this.root.remove(bus);
        bus.geometry.dispose();
        (bus.material as T.Material).dispose();
        this.buses.delete(id);
      }
  }
  plane(id: string, color: string) {
    let group = this.planes.get(id);
    if (group) return group;
    group = new T.Group();
    const mat = new T.MeshStandardMaterial({ color });
    const body = new T.Mesh(new T.CapsuleGeometry(7, 45, 4, 8), mat);
    body.rotation.x = Math.PI / 2;
    group.add(body);
    const wing = new T.Mesh(new T.BoxGeometry(65, 3, 10), mat);
    group.add(wing);
    const tail = new T.Mesh(new T.BoxGeometry(22, 3, 6), mat);
    tail.position.z = 22;
    group.add(tail);
    const beacon = new T.Mesh(
      new T.SphereGeometry(3, 6, 4),
      new T.MeshBasicMaterial({ color: "#ff715d" }),
    );
    beacon.position.set(-32, 2, 0);
    group.add(beacon);
    group.userData.layer = "flights";
    this.root.add(group);
    this.planes.set(id, group);
    const shadow = new T.Mesh(
      new T.CircleGeometry(35, 16),
      new T.MeshBasicMaterial({
        color: "#273b32",
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    this.shadows.set(id, shadow);
    this.root.add(shadow);
    return group;
  }
  update(
    now: number,
    layers: Record<string, boolean>,
    towardCamera: T.Vector3,
  ) {
    const elapsed = Math.min(
      0.1,
      Math.max(0.001, (now - this.lastUpdate) / 1000),
    );
    this.lastUpdate = now;
    const blend = 1 - Math.exp(-elapsed * 6);
    if (now - this.lastPoll > 15000) {
      this.lastPoll = now;
      void this.poll();
    }
    const checkOcclusion = now - this.lastOcclusion > 160;
    if (checkOcclusion) this.lastOcclusion = now;
    this.transit.update(
      now,
      { ...layers, bus: layers.bus && this.busSource === "simulation" },
      this.grid,
      towardCamera,
      checkOcclusion,
    );
    for (const child of this.root.children)
      if (child.userData.layer) child.visible = layers[child.userData.layer];
    for (const bus of this.buses.values()) {
      bus.position.lerp(bus.userData.target, blend);
      if (checkOcclusion)
        bus.userData.occluded =
          layers.buildings && this.grid.occluded(bus.position, towardCamera);
      bus.visible = layers.bus && !bus.userData.occluded;
    }
    const active = new Set<string>();
    for (const [id, rows] of this.buffers) {
      const newest = rows.at(-1)!;
      if (now - newest.observedAt > 60000) {
        this.buffers.delete(id);
        continue;
      }
      const target = now - 5000;
      const next = rows.find((r) => r.observedAt >= target) ?? newest;
      const prev =
        [...rows].reverse().find((r) => r.observedAt <= target) ?? rows[0];
      const span = next.observedAt - prev.observedAt;
      const ratio =
        span > 0
          ? T.MathUtils.clamp((target - prev.observedAt) / span, 0, 1)
          : 0;
      let lon = T.MathUtils.lerp(prev.lon, next.lon, ratio),
        lat = T.MathUtils.lerp(prev.lat, next.lat, ratio);
      // Extrapolate for at most three seconds, with a tighter ground speed bound.
      if (target > newest.observedAt) {
        const seconds = Math.min(3, (target - newest.observedAt) / 1000);
        const speed = Math.min(newest.altitude < 100 ? 20 : 280, newest.speed);
        lon +=
          (Math.sin((newest.heading * Math.PI) / 180) * speed * seconds) /
          97800;
        lat +=
          (Math.cos((newest.heading * Math.PI) / 180) * speed * seconds) /
          111320;
      }
      const [x, z] = project(lon, lat);
      const plane = this.plane(
        id,
        newest.callsign.startsWith("IGO")
          ? "#4767be"
          : newest.callsign.startsWith("SEJ")
            ? "#e35747"
            : "#e4d9c3",
      );
      const pose = flightPose(
        { ...newest, lon, lat },
        rows.length > 1 ? rows[rows.length - 2] : undefined,
        this.airport.data?.runways ?? [],
      );
      pose.position.y += this.terrain.height(x, z);
      if (pose.phase === "taxi") {
        const taxi = this.airport.nearestTaxi(
          pose.position,
          (newest.heading * Math.PI) / 180,
        );
        if (taxi) {
          pose.position.lerp(taxi.position, 0.65);
          pose.yaw = taxi.heading;
        }
      }
      plane.position.copy(pose.position);
      plane.rotation.y +=
        Math.atan2(
          Math.sin(pose.yaw - plane.rotation.y),
          Math.cos(pose.yaw - plane.rotation.y),
        ) * blend;
      plane.rotation.x = T.MathUtils.lerp(plane.rotation.x, pose.pitch, blend);
      if (checkOcclusion)
        plane.userData.occluded =
          layers.buildings &&
          this.grid.occluded(
            pose.position.clone().add(new T.Vector3(0, 10, 0)),
            towardCamera,
          );
      plane.visible = layers.flights && !plane.userData.occluded;
      plane.userData.entity = {
        name: newest.callsign || id,
        detail: `${newest.source} � ${pose.phase}${pose.runway ? " � RWY " + pose.runway : ""} � ${Math.round(newest.altitude)} m MSL � ${Math.round(newest.speed * 3.6)} km/h`,
      };
      active.add(id);
    }
    if (this.mode !== "Live ADS-B observations") {
      const runways = this.airport.data?.runways ?? [];
      for (let i = 0; i < Math.min(6, runways.length * 2); i++) {
        const runway = runways[i % runways.length];
        const [ax, az] = project(...runway.start),
          [bx, bz] = project(...runway.end);
        const direction = new T.Vector3(bx - ax, 0, bz - az).normalize();
        const length = Math.hypot(bx - ax, bz - az);
        const t = (now / 240000 + i / 6) % 1;
        const along = -7000 + t * (length + 10000);
        const landing = i % 2 === 0;
        const distance = landing ? along : along + 7000;
        const point = new T.Vector3(ax, 0, az).addScaledVector(
          direction,
          distance,
        );
        const altitude = landing
          ? Math.max(0, -distance) * Math.tan(Math.PI / 60)
          : Math.max(0, distance - length * 0.65) * 0.09;
        const [lon, lat] = unproject(point.x, point.z);
        const sample = {
          lon,
          lat,
          altitude: runway.elevation + altitude,
          speed: altitude < 5 ? 25 : 75,
          heading:
            ((Math.atan2(direction.x, -direction.z) * 180) / Math.PI + 360) %
            360,
          observedAt: now,
        };
        const previous = {
          ...sample,
          altitude: sample.altitude + (landing ? 3 : -5),
          observedAt: now - 1000,
        };
        const pose = flightPose(sample, previous, runways);
        const id = `demo-${i}`,
          p = this.plane(id, ["#4767be", "#d85e46", "#b19a75"][i % 3]);
        p.position.copy(pose.position);
        p.position.y += this.terrain.height(point.x, point.z);
        p.rotation.y = pose.yaw;
        p.rotation.x = T.MathUtils.lerp(p.rotation.x, pose.pitch, blend);
        p.userData.entity = {
          name: ["IndiGo", "Air India", "Akasa"][i % 3] + " demo",
          detail: `Simulated ${pose.phase} � RWY ${runway.id}`,
        };
        if (checkOcclusion)
          p.userData.occluded =
            layers.buildings &&
            this.grid.occluded(
              p.position.clone().add(new T.Vector3(0, 10, 0)),
              towardCamera,
            );
        p.visible = layers.flights && !p.userData.occluded;
        active.add(id);
      }
    }
    for (const [id, p] of this.planes) {
      const shadow = this.shadows.get(id)!;
      shadow.position.set(
        p.position.x,
        this.terrain.height(p.position.x, p.position.z) + 2,
        p.position.z,
      );
      shadow.visible = p.visible;
      if (p.children[3]) p.children[3].visible = now % 1400 < 160;
      if (!active.has(id)) {
        this.root.remove(shadow);
        shadow.geometry.dispose();
        (shadow.material as T.Material).dispose();
        this.shadows.delete(id);
        this.root.remove(p);
        p.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            (o.material as T.Material).dispose();
          }
        });
        this.planes.delete(id);
      }
    }
  }
  dispose() {
    this.disposed = true;
    this.transit.dispose();
    this.controller?.abort();
  }
}
