import * as T from "three";
import { project } from "../data/city";
import type { Runway } from "./flightModel";
import type { Terrain } from "./Terrain";
export type AirportData = {
  runways: Runway[];
  surfaces: {
    kind: string;
    airport?: string;
    name?: string;
    points: [number, number][];
    width?: number;
  }[];
  source: string;
};
export class Airport {
  root = new T.Group();
  data: AirportData | undefined;
  controller = new AbortController();
  constructor(private terrain: Terrain) {}
  async load() {
    try {
      await this.terrain.ready;
      const request = { signal: this.controller.signal };
      const [response, thresholdResponse, regional] = await Promise.all([
        fetch("/data/airport.json", request),
        fetch("/data/vidp-thresholds.json", request),
        fetch("/data/ncr-airports.json", request)
          .then((result) => result.ok ? result.json() as Promise<AirportData> : undefined).catch(() => undefined),
      ]);
      if (!response.ok) throw new Error("airport");
      const data: AirportData = await response.json();
      if (!Array.isArray(data.runways) || !Array.isArray(data.surfaces))
        throw new Error("Invalid airport");
      if (thresholdResponse.ok) {
        const chart = await thresholdResponse.json();
        for (const runway of data.runways) runway.thresholds = chart.thresholds;
      }
      if (regional) {
        data.runways.push(...regional.runways);
        data.surfaces.push(...regional.surfaces);
      }
      this.data = data;
      for (const surface of data.surfaces) {
        if (surface.points.length < 2) continue;
        const points = surface.points.map((p) => project(...p));
        if (surface.kind === "taxiway") {
          const line = new T.Line(
            new T.BufferGeometry().setFromPoints(
              points.map(
                ([x, z]) =>
                  new T.Vector3(x, this.terrain.height(x, z) + 1.2, z),
              ),
            ),
            new T.LineBasicMaterial({ color: "#e1bf5f" }),
          );
          this.root.add(line);
          continue;
        }
        if (surface.kind === "terminal" && !surface.airport) continue; // IGI terminals come from the building tiles.
        const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
        const geometry = surface.kind === "terminal"
          ? new T.ExtrudeGeometry(shape, { depth: 14, bevelEnabled: false }) : new T.ShapeGeometry(shape);
        geometry.rotateX(-Math.PI / 2);
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++)
          positions.setY(
            i,
            this.terrain.height(positions.getX(i), positions.getZ(i)) + positions.getY(i) + 1,
          );
        const mesh = new T.Mesh(
          geometry,
          new T.MeshStandardMaterial({
            color: surface.kind === "apron" ? "#b1b2a5" : surface.kind === "terminal" ? "#d1c6ae" : "#737e7d",
            side: T.DoubleSide,
          }),
        );
        mesh.receiveShadow = true;
        if (surface.kind === "terminal" && surface.airport) mesh.userData.entity = {
          name: surface.name || `${surface.airport} passenger terminal`, detail: `${surface.airport} · OpenStreetMap footprint`,
          transport: "flights",
        };
        this.root.add(mesh);
      }
      for (const runway of data.runways) {
        const [ax, az] = project(...runway.start),
          [bx, bz] = project(...runway.end);
        const length = Math.hypot(bx - ax, bz - az);
        const strip = new T.Mesh(
          new T.BoxGeometry(runway.width || 45, 1, length),
          new T.MeshStandardMaterial({ color: "#66716f" }),
        );
        strip.position.set(
          (ax + bx) / 2,
          this.terrain.height((ax + bx) / 2, (az + bz) / 2) + 2,
          (az + bz) / 2,
        );
        strip.rotation.y = Math.atan2(bx - ax, bz - az);
        strip.receiveShadow = true;
        strip.userData.entity = {
          name: `${runway.airport ?? "VIDP"} ${runway.id}`,
          detail: `Mapped runway · ${Math.round(length)} m · ${data.source}`,
        };
        this.root.add(strip);
        for (let distance = 50; distance < length; distance += 120) {
          const marking = new T.Mesh(
            new T.BoxGeometry(2, 1, 35),
            new T.MeshBasicMaterial({ color: "#eee8d6" }),
          );
          marking.position.set(
            ax + ((bx - ax) * distance) / length,
            strip.position.y + 1,
            az + ((bz - az) * distance) / length,
          );
          marking.rotation.y = strip.rotation.y;
          this.root.add(marking);
        }
      }
    } catch {
      /* Existing landmark remains available until mapped airport data loads. */
    }
  }
  nearestTaxi(position: T.Vector3, heading: number) {
    let best:
      { position: T.Vector3; heading: number; distance: number } | undefined;
    const forward = new T.Vector2(Math.sin(heading), -Math.cos(heading));
    for (const surface of this.data?.surfaces ?? []) {
      if (surface.kind !== "taxiway") continue;
      for (let i = 1; i < surface.points.length; i++) {
        const [ax, az] = project(...surface.points[i - 1]),
          [bx, bz] = project(...surface.points[i]);
        const dx = bx - ax,
          dz = bz - az,
          len2 = dx * dx + dz * dz;
        if (len2 < 1) continue;
        const t = T.MathUtils.clamp(
          ((position.x - ax) * dx + (position.z - az) * dz) / len2,
          0,
          1,
        );
        const x = ax + t * dx,
          z = az + t * dz,
          distance = Math.hypot(position.x - x, position.z - z);
        const direction = new T.Vector2(dx, dz).normalize();
        if (direction.dot(forward) < 0) direction.negate();
        if (direction.dot(forward) < 0.7) continue;
        if (distance < 20 && (!best || distance < best.distance))
          best = {
            position: new T.Vector3(x, this.terrain.height(x, z) + 7, z),
            heading: Math.atan2(-direction.x, -direction.y),
            distance,
          };
      }
    }
    return best;
  }
  dispose() {
    this.controller.abort();
  }
}
