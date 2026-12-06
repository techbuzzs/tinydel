import type { Group, Mesh } from "three";
import { readRegionalTile, type RegionalCity, type RegionalTile, type TileCoordinate } from "../lib/regionalScene";

type Asset = Awaited<ReturnType<typeof readRegionalTile>>;

export class RegionalTiles {
  private readonly controller = new AbortController();
  private readonly meshes = new Map<string, Mesh[]>();
  private readonly pending = new Map<string, Promise<Asset>>();
  private readonly loading = new Set<string>();
  private visible = new Map<string, TileCoordinate>();
  private missed = new Set<string>();

  constructor(private city: RegionalCity, private group: Group, private coordinates: TileCoordinate[],
    private size: number, private makeMeshes: (tile: RegionalTile) => Mesh[]) {}

  private read(coordinate: TileCoordinate) {
    const key = coordinate.join();
    const pending = this.pending.get(key);
    if (pending) return pending;
    const request = readRegionalTile(this.city, coordinate, this.controller.signal)
      .finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }

  show(x: number, z: number, radius: number) {
    const nearby = this.coordinates
      .map((coordinate) => {
        const [tx, tz] = coordinate;
        return { coordinate, distance: Math.hypot((tx + 0.5) * this.size - x, (tz + 0.5) * this.size - z) };
      })
      .filter(({ distance }) => distance < radius + this.size)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 48);
    this.visible = new Map(nearby.map(({ coordinate }) => [coordinate.join(), coordinate]));
    this.missed = new Set();
    for (const [key, meshes] of this.meshes) {
      if (this.visible.has(key)) continue;
      this.group.remove(...meshes);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();
      }
      this.meshes.delete(key);
    }
    this.loadVisible();
  }

  private loadVisible() {
    if (this.controller.signal.aborted) return;
    for (const [key, tile] of this.visible) {
      if (this.loading.size >= 4) break;
      if (this.meshes.has(key) || this.loading.has(key) || this.missed.has(key)) continue;
      this.loading.add(key);
      void this.read(tile).then(({ tile: data }) => {
        if (!this.visible.has(key) || this.controller.signal.aborted) return;
        const meshes = this.makeMeshes(data);
        this.meshes.set(key, meshes);
        this.group.add(...meshes);
      }).catch(() => this.missed.add(key)).finally(() => {
        this.loading.delete(key);
        this.loadVisible();
      });
    }
  }

  async saveAll() {
    const tiles = this.coordinates.values();
    const download = async () => {
      let saved = true;
      for (const tile of tiles) {
        this.controller.signal.throwIfAborted();
        const result = await this.read(tile).catch(() => undefined);
        saved = Boolean(result?.saved) && saved;
      }
      return saved;
    };
    const saved = await Promise.all(Array.from({ length: 4 }, () => download()));
    return saved.every(Boolean);
  }

  dispose() {
    this.controller.abort();
  }
}
