import { Vector3 } from "three";

export type Footprint = {
  points: number[][];
  holes?: number[][][];
  bottom: number;
  top: number;
};
type Volume = Footprint & { owner: string };

function insideRing(points: number[][], x: number, z: number) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i],
      [bx, bz] = points[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax)
      inside = !inside;
  }
  return inside;
}

function contains(volume: Footprint, x: number, z: number) {
  return (
    insideRing(volume.points, x, z) &&
    !(volume.holes ?? []).some((hole) => insideRing(hole, x, z))
  );
}

/** Tile-owned extruded footprints. Flyover decks occupy only their actual height interval. */
export class OcclusionGrid {
  private cells = new Map<string, Set<Volume>>();
  private owners = new Map<string, Set<string>>();
  constructor(readonly cellSize = 50) {}

  add(owner: string, footprint: Footprint) {
    if (footprint.points.length < 3 || footprint.top <= footprint.bottom)
      return;
    const volume = { ...footprint, owner };
    const xs = footprint.points.map((p) => p[0]),
      zs = footprint.points.map((p) => p[1]);
    const keys = this.owners.get(owner) ?? new Set<string>();
    for (
      let x = Math.floor(Math.min(...xs) / this.cellSize);
      x <= Math.floor(Math.max(...xs) / this.cellSize);
      x++
    ) {
      for (
        let z = Math.floor(Math.min(...zs) / this.cellSize);
        z <= Math.floor(Math.max(...zs) / this.cellSize);
        z++
      ) {
        const key = `${x},${z}`,
          cell = this.cells.get(key) ?? new Set<Volume>();
        cell.add(volume);
        this.cells.set(key, cell);
        keys.add(key);
      }
    }
    this.owners.set(owner, keys);
  }

  remove(owner: string) {
    for (const key of this.owners.get(owner) ?? []) {
      const cell = this.cells.get(key)!;
      for (const item of cell) if (item.owner === owner) cell.delete(item);
      if (!cell.size) this.cells.delete(key);
    }
    this.owners.delete(owner);
  }

  heightAt(x: number, z: number) {
    let height = 0;
    for (const volume of this.cells.get(
      `${Math.floor(x / this.cellSize)},${Math.floor(z / this.cellSize)}`,
    ) ?? []) {
      if (contains(volume, x, z)) height = Math.max(height, volume.top);
    }
    return height;
  }

  private intersects(
    volume: Volume,
    point: Vector3,
    direction: Vector3,
    distance: number,
  ) {
    let low = 0.5,
      high = distance;
    if (Math.abs(direction.y) < 1e-9) {
      if (point.y < volume.bottom || point.y > volume.top) return false;
    } else {
      const first = (volume.bottom - point.y) / direction.y;
      const second = (volume.top - point.y) / direction.y;
      low = Math.max(low, Math.min(first, second));
      high = Math.min(high, Math.max(first, second));
    }
    if (high <= low) return false;
    const crossings = [low, high];
    for (const ring of [volume.points, ...(volume.holes ?? [])])
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0],
          dz = b[1] - a[1];
        const determinant = direction.x * dz - direction.z * dx;
        if (Math.abs(determinant) < 1e-9) continue;
        const qx = a[0] - point.x,
          qz = a[1] - point.z;
        const t = (qx * dz - qz * dx) / determinant;
        const u = (qx * direction.z - qz * direction.x) / determinant;
        if (t > low && t < high && u >= 0 && u <= 1) crossings.push(t);
      }
    crossings.sort((a, b) => a - b);
    for (let i = 1; i < crossings.length; i++) {
      const t = (crossings[i - 1] + crossings[i]) / 2;
      if (
        contains(volume, point.x + direction.x * t, point.z + direction.z * t)
      )
        return true;
    }
    return false;
  }

  occluded(point: Vector3, towardCamera: Vector3, distance = 5000) {
    let x = Math.floor(point.x / this.cellSize),
      z = Math.floor(point.z / this.cellSize);
    const sx = Math.sign(towardCamera.x),
      sz = Math.sign(towardCamera.z);
    const deltaX = sx ? this.cellSize / Math.abs(towardCamera.x) : Infinity;
    const deltaZ = sz ? this.cellSize / Math.abs(towardCamera.z) : Infinity;
    let tx = sx
      ? ((x + (sx > 0 ? 1 : 0)) * this.cellSize - point.x) / towardCamera.x
      : Infinity;
    let tz = sz
      ? ((z + (sz > 0 ? 1 : 0)) * this.cellSize - point.z) / towardCamera.z
      : Infinity;
    const visited = new Set<Volume>();
    for (let t = 0; t < distance;) {
      for (const volume of this.cells.get(`${x},${z}`) ?? []) {
        if (visited.has(volume)) continue;
        visited.add(volume);
        if (this.intersects(volume, point, towardCamera, distance)) return true;
      }
      if (!Number.isFinite(Math.min(tx, tz))) break;
      if (tx < tz) {
        t = tx;
        tx += deltaX;
        x += sx;
      } else {
        t = tz;
        tz += deltaZ;
        z += sz;
      }
    }
    return false;
  }
}
