import * as T from "three";
import { project, unproject } from "../data/city";
type ElevationGrid = {
  origin: [number, number];
  step: [number, number];
  width: number;
  height: number;
  elevations: number[];
  baseline?: number;
  source: string;
};
export class Terrain {
  root = new T.Group();
  grid: ElevationGrid | undefined;
  ready: Promise<void>;
  controller = new AbortController();
  readonly exaggeration = 1.5;
  constructor() {
    this.ready = this.load();
  }
  async load() {
    try {
      const response = await fetch("/data/terrain.json", {
        signal: this.controller.signal,
      });
      if (!response.ok) throw new Error("terrain");
      const grid: ElevationGrid = await response.json();
      if (
        grid.elevations.length !== grid.width * grid.height ||
        !grid.step.every((v) => Number.isFinite(v) && v !== 0)
      )
        throw new Error("Invalid elevation grid");
      this.grid = grid;
      const points: number[] = [],
        indices: number[] = [];
      for (let row = 0; row < grid.height; row++)
        for (let col = 0; col < grid.width; col++) {
          const [x, z] = project(
            grid.origin[0] + col * grid.step[0],
            grid.origin[1] + row * grid.step[1],
          );
          points.push(
            x,
            (grid.elevations[row * grid.width + col] - (grid.baseline ?? 200)) *
              this.exaggeration -
              1,
            z,
          );
          if (row < grid.height - 1 && col < grid.width - 1) {
            const a = row * grid.width + col,
              b = a + 1,
              c = a + grid.width,
              d = c + 1;
            indices.push(a, c, b, b, c, d);
          }
        }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute(
        "position",
        new T.Float32BufferAttribute(points, 3),
      );
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const mesh = new T.Mesh(
        geometry,
        new T.MeshStandardMaterial({
          color: "#afbfa2",
          side: T.DoubleSide,
          roughness: 1,
        }),
      );
      mesh.receiveShadow = true;
      this.root.add(mesh);
    } catch {
      if (!this.controller.signal.aborted) {
        const plane = new T.Mesh(
          new T.PlaneGeometry(70000, 70000),
          new T.MeshStandardMaterial({ color: "#afbfa2", side: T.DoubleSide }),
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.y = -1;
        this.root.add(plane);
      }
    }
  }
  msl(x: number, z: number) {
    const grid = this.grid;
    if (!grid) return 200;
    const [lon, lat] = unproject(x, z);
    const col = T.MathUtils.clamp(
        (lon - grid.origin[0]) / grid.step[0],
        0,
        grid.width - 1,
      ),
      row = T.MathUtils.clamp(
        (lat - grid.origin[1]) / grid.step[1],
        0,
        grid.height - 1,
      );
    const x0 = Math.floor(col),
      z0 = Math.floor(row),
      x1 = Math.min(x0 + 1, grid.width - 1),
      z1 = Math.min(z0 + 1, grid.height - 1);
    return T.MathUtils.lerp(
      T.MathUtils.lerp(
        grid.elevations[z0 * grid.width + x0],
        grid.elevations[z0 * grid.width + x1],
        col - x0,
      ),
      T.MathUtils.lerp(
        grid.elevations[z1 * grid.width + x0],
        grid.elevations[z1 * grid.width + x1],
        col - x0,
      ),
      row - z0,
    );
  }
  height = (x: number, z: number) =>
    (this.msl(x, z) - (this.grid?.baseline ?? 200)) * this.exaggeration;
  dispose() {
    this.controller.abort();
  }
}
