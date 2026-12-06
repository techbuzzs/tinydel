import * as T from "three";
import { project } from "../data/city";
import type { Terrain } from "./Terrain";
import type { TransitScene } from "../data/transitScenes";

export function stationSceneCaption(scene: TransitScene) {
  return scene.underground ? "Underground cutaway · simulated train" : "Elevated station · simulated train";
}

export class TransitStationScene {
  readonly root = new T.Group();
  private train?: T.Group;
  private started = 0;
  private readonly centre: [number, number];

  constructor(private terrain: Terrain, readonly preset: TransitScene) {
    this.centre = project(preset.lon, preset.lat);
    this.root.visible = false;
  }

  update(now: number, target: T.Vector3, zoom: number, metro: boolean) {
    const [x, z] = this.centre;
    const nearby = metro && zoom >= 10 && Math.hypot(target.x - x, target.z - z) < 220;
    if (nearby && !this.train) this.build();
    this.root.visible = nearby;
    if (!nearby || !this.train) {
      this.started = 0;
      return;
    }
    this.root.position.set(x, this.terrain.height(x, z) + 14, z);
    this.started ||= now;
    const t = ((now - this.started) / 1000) % 26;
    const eased = (fraction: number) => fraction * fraction * (3 - 2 * fraction);
    const arrive = Math.min(1, t / 7);
    const leave = Math.max(0, (t - 14) / 12);
    this.train.position.z = -247 + 247 * eased(arrive) + 247 * leave * leave;
  }

  private build() {
    const station = this.root;
    const preset = this.preset;
    station.rotation.y = preset.heading;
    station.userData.entity = {
      name: preset.station,
      detail: preset.line + " · " + stationSceneCaption(preset),
    };

    const materials = {
      base: new T.MeshStandardMaterial({ color: "#715a4a" }),
      trackBed: new T.MeshStandardMaterial({ color: "#46565b" }),
      paving: new T.MeshStandardMaterial({ color: "#f2e1c3" }),
      safety: new T.MeshStandardMaterial({ color: "#f5bc41" }),
      steel: new T.MeshStandardMaterial({ color: "#b7c4cc", metalness: 0.35 }),
      accent: new T.MeshStandardMaterial({ color: preset.accent }),
      glass: new T.MeshStandardMaterial({
        color: "#5094a0", transparent: true, opacity: 0.52, depthWrite: false,
      }),
      support: new T.MeshStandardMaterial({ color: "#304e55" }),
      ivory: new T.MeshStandardMaterial({ color: "#fcf5e4" }),
      light: new T.MeshBasicMaterial({ color: "#fff7cf" }),
    };
    function box(
      parent: T.Group, width: number, height: number, length: number,
      x: number, y: number, z: number, material: T.Material,
    ) {
      const mesh = new T.Mesh(new T.BoxGeometry(width, height, length), material);
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    }
    if (preset.underground) {
      box(station, 58, 12, 306, 0, -6, 0, materials.base);
    } else {
      box(station, 58, 3, 306, 0, -1.5, 0, materials.base);
      for (const z of [-120, -60, 0, 60, 120]) {
        box(station, 5, 14, 5, 0, -7, z, materials.support);
        box(station, 31, 2, 5, 0, -2, z, materials.base);
      }
    }
    box(station, 55, 1.2, 303, 0, 0.6, 0, materials.trackBed);
    box(station, 19, 4, 172, 0, 2.2, 0, materials.paving);
    for (const side of [-1, 1]) {
      box(station, 1.2, 0.26, 170, side * 8.7, 4.35, 0, materials.safety);
      const track = side * 16;
      box(station, 6.6, 1.1, 303, track, 1.45, 0, materials.support);
      for (const rail of [-1, 1]) {
        box(station, 0.42, 0.5, 303, track + rail * 1.7, 2.1, 0, materials.steel);
      }
    }
    for (const z of [-64, -33, 0, 33, 64]) {
      box(station, 1.5, 12, 1.5, -6.5, 10, z, materials.support);
      box(station, 14, 0.8, 1.3, -4.5, 16.3, z, materials.steel);
    }
    // Leave the near side and part of the roof open for a view into the platform.
    box(station, 10.5, 0.8, 144, -8, 17.4, 0, materials.glass);
    box(station, 1.5, 1.5, 146, -12.6, 17.5, 0, materials.accent);
    box(station, 18, 3, 25, -23, 9.4, -57, materials.paving);
    box(station, 18, 8, 24, -23, 14.2, -57, materials.glass);
    box(station, 20, 1.3, 27, -23, 18.7, -57, materials.accent);
    for (let step = 0; step < 6; step++) {
      box(station, 6, 0.95 * (step + 1), 2, -7 - 2 * step, 4.1 + 0.475 * (step + 1), -57, materials.paving);
    }

    const train = new T.Group();
    train.position.set(16, 2.3, 0);
    const along = new T.Vector3(Math.sin(station.rotation.y), 0, Math.cos(station.rotation.y));
    const stationCentre = new T.Vector3(this.centre[0], 0, this.centre[1]);
    const clipping = [
      new T.Plane().setFromNormalAndCoplanarPoint(along, stationCentre.clone().addScaledVector(along, -149)),
      new T.Plane().setFromNormalAndCoplanarPoint(along.clone().negate(), stationCentre.clone().addScaledVector(along, 149)),
    ];
    const clip = (material: T.Material) => {
      const copy = material.clone();
      copy.clippingPlanes = clipping;
      return copy;
    };
    const car = {
      body: clip(materials.ivory), windows: clip(materials.support),
      stripe: clip(materials.accent), roof: clip(materials.steel), light: clip(materials.light),
    };
    if (preset.underground) {
      for (const end of [-1, 1]) {
        box(station, 9, 2, 14, 16, 11.5, end * 143, materials.support);
        for (const x of [11.5, 20.5]) box(station, 1, 10, 13, x, 5.6, end * 143, materials.base);
      }
    }
    for (let index = 0; index < 6; index++) {
      const z = index * 23 - 57.5;
      box(train, 6.5, 6.1, 21.5, 0, 3.6, z, car.body);
      box(train, 6.65, 1.75, 19.9, 0, 4.5, z, car.windows);
      box(train, 6.72, 0.95, 21.1, 0, 2.55, z, car.stripe);
      box(train, 5.7, 0.9, 19.8, 0, 7, z, car.roof);
      for (const door of [-6, 0, 6]) {
        for (const side of [-1, 1]) {
          box(train, 0.1, 3.2, 0.65, side * 3.37, 3.1, z + door, car.body);
        }
      }
    }
    for (const x of [-2, 2]) box(train, 0.7, 0.55, 0.2, x, 1.85, 68.3, car.light);
    station.add(train);
    this.train = train;
  }
}
