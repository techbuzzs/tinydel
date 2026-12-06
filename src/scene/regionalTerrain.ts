import * as T from "three";
import type { RegionalElevation } from "../lib/regionalScene";

export function regionalTerrain(grid: RegionalElevation) {
  const { width, height, elevations, step, baseline, origin: [left, top] } = grid;
  const at = (col: number, row: number) => elevations[row * width + col] - baseline;
  const sample = (x: number, z: number) => {
    if (x < left || z < top || x > left + (width - 1) * step || z > top + (height - 1) * step) return 0;
    const col = (x - left) / step;
    const row = (z - top) / step;
    const a = Math.min(width - 2, Math.floor(col));
    const b = Math.min(height - 2, Math.floor(row));
    return T.MathUtils.lerp(
      T.MathUtils.lerp(at(a, b), at(a + 1, b), col - a),
      T.MathUtils.lerp(at(a, b + 1), at(a + 1, b + 1), col - a),
      row - b,
    );
  };
  const points: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      points.push(left + col * step, at(col, row) - 1, top + row * step);
      if (row >= height - 1 || col >= width - 1) continue;
      const i = row * width + col;
      indices.push(i, i + width, i + 1, i + 1, i + width, i + width + 1);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new T.MeshLambertMaterial({ color: 0x969281, side: T.DoubleSide });
  return { ground: new T.Mesh(geometry, material), sample };
}
