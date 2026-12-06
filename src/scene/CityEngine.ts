import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { places, project, unproject } from "../data/city";
import { landmarks } from "./landmarks";
import { LiveEntities } from "./LiveEntities";
import { Details } from "./Details";
import { Terrain } from "./Terrain";
import { Airport } from "./Airport";
import { TransitStationScene } from "./TransitStationScene";
import { transitScenes, transitSceneZoom, type TransitScene } from "../data/transitScenes";
import { DelhiPulse } from "./DelhiPulse";
import { Gazetteer } from "../data/gazetteer";
import { Timetables, type Station } from "../data/timetables";
import { OcclusionGrid } from "./occlusionGrid";
import { makePostcard } from "../lib/postcard";
type TilePolygon = {
  points: number[][];
  holes?: number[][][];
  landuse?: string;
};
type Tile = {
  id: string;
  x: number;
  z: number;
  source: string;
  buildings: (TilePolygon & { height: number; baseHeight?: number })[];
  paths: {
    points: number[][];
    kind: string;
    width?: number;
    height?: number;
    baseHeight?: number;
    bridge?: boolean;
    underground?: boolean;
  }[];
  polygons?: (TilePolygon & { kind: string })[];
};
type TileIndex = Pick<Tile, "id" | "x" | "z" | "source">;
export type Inspection = { name: string; detail: string; station?: Station; transport?: "flights" | "bus" | "rail"; trainNumber?: string };
export class CityEngine {
  scene = new T.Scene();
  camera = new T.OrthographicCamera();
  renderer: T.WebGLRenderer;
  controls: OrbitControls;
  city = new T.Group();
  heroes = landmarks();
  terrain = new Terrain();
  airport = new Airport(this.terrain);
  stationScenes = transitScenes.map((preset) => new TransitStationScene(this.terrain, preset));
  stationModels = new T.Group();
  activeStationScene?: TransitScene;
  pulse = new DelhiPulse(this.terrain);
  heightGrid = new OcclusionGrid();
  entities = new LiveEntities(this.terrain, this.airport, this.heightGrid);
  gazetteer = new Gazetteer();
  timetables = new Timetables();
  cameraDirection = new T.Vector3();
  details = new Details();
  layers: Record<string, boolean> = {
    buildings: true,
    flights: false,
    metro: true,
    rail: true,
    bus: true,
    landmarks: true,
    pulse: true,
  };
  index: TileIndex[] = [];
  loaded = new Map<string, T.Group>();
  loading = new Set<string>();
  queue: Tile[] = [];
  private openingTiles: Set<string> | undefined;
  private openingRendered = false;
  private openingFrameDrawn = false;
  private terrainReady = false;
  private openingCoverageAt: number | undefined;
  sun = new T.DirectionalLight("#fff3d8", 3);
  ambient = new T.HemisphereLight("#d8eeff", "#9d9873", 2);
  lighting = "auto";
  building = false;
  haze = false;
  dead = false;
  frame = 0;
  lastStream = 0;
  lastStatus = 0;
  flyTarget: T.Vector3 | undefined;
  inspect: (i: Inspection) => void;
  status: (text: string, values?: Record<string, number>, flight?: string) => void;
  resizeObserver: ResizeObserver;
  tileAbort = new AbortController();
  pointerStart = { x: 0, y: 0 };
  constructor(
    public host: HTMLElement,
    inspect: (i: Inspection) => void,
    status: CityEngine["status"],
    private openRadar: (point: [number, number]) => void,
    private onMapReady: () => void,
  ) {
    this.inspect = inspect;
    this.status = status;
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.append(this.renderer.domElement);
    this.scene.background = new T.Color("#c5d8d2");
    this.scene.fog = new T.Fog("#c5d8d2", 18000, 45000);
    this.camera.position.set(6500, 7500, 8500);
    this.camera.zoom = 2.4;
    this.camera.near = 1;
    this.camera.far = 100000;
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minZoom = 0.12;
    this.controls.maxZoom = 35;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.minPolarAngle = 0.25;
    this.controls.mouseButtons = {
      LEFT: T.MOUSE.PAN,
      MIDDLE: T.MOUSE.DOLLY,
      RIGHT: T.MOUSE.ROTATE,
    };
    this.controls.target.set(0, 0, 0);
    this.sun.position.set(-5000, 10000, 4000);
    this.sun.castShadow = true;
    this.sun.shadow.autoUpdate = false;
    this.sun.shadow.needsUpdate = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, {
      left: -5000,
      right: 5000,
      top: 5000,
      bottom: -5000,
      near: 1,
      far: 25000,
    });
    this.sun.shadow.bias = -0.0003;
    this.scene.add(
      this.sun,
      this.sun.target,
      this.ambient,
      this.city,
      this.heroes,
      this.entities.root,
      this.details.root,
      this.terrain.root,
      this.airport.root,
      this.stationModels,
      this.pulse.root,
    );
    void this.terrain.ready.then(() => {
      if (this.dead) return;
      this.terrainReady = true;
      performance.mark("tinydel:terrain-ready");
      for (const hero of this.heroes.children) {
        hero.position.y = this.terrain.height(hero.position.x, hero.position.z);
      }
      this.sun.shadow.needsUpdate = true;
      this.buildNextTile();
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
    this.renderer.domElement.addEventListener("pointerdown", this.down);
    this.renderer.domElement.addEventListener("pointerup", this.click);
    this.readHash();
    void this.load();
    this.animate();
  }
  async load() {
    try {
      const response = await fetch("/tiles/index.json", { signal: this.tileAbort.signal });
      if (!response.ok) throw new Error("Tile index unavailable");
      const index = await response.json() as TileIndex[];
      if (this.dead) return;
      if (!Array.isArray(index) || index.length === 0) throw new Error("Empty tile index");
      performance.mark("tinydel:tile-index-ready");
      this.index = index;
      this.lastStream = Date.now();
      this.stream();
    } catch {
      if (this.dead) return;
      await this.terrain.ready;
      if (this.dead) return;
      this.status("Tile data unavailable · landmark view");
      this.openingTiles = new Set();
    }
  }
  async build(tile: Tile) {
    this.building = true;
    const group = new T.Group();
    group.userData.source = tile.source;
    const geometries = new Map<string, T.BufferGeometry[]>();
    const append = (color: string, geometry: T.BufferGeometry) => {
      const items = geometries.get(color) ?? [];
      items.push(geometry);
      geometries.set(color, items);
    };
    const shapeFrom = (polygon: TilePolygon) => {
      const planar = (ring: number[][]) =>
        ring.map(([x, z]) => new T.Vector2(x, -z));
      const shape = new T.Shape(planar(polygon.points));
      shape.holes = (polygon.holes ?? []).map(
        (ring) => new T.Path(planar(ring)),
      );
      return shape;
    };
    const colors: Record<string, string> = {
      commercial: "#d4c5af",
      residential: "#d5d3bd",
      industrial: "#b9bcb6",
      institutional: "#e1d6bf",
      green: "#8eac83",
    };
    let start = performance.now();
    const yieldFrame = async () => {
      if (performance.now() - start < 6) return;
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      start = performance.now();
    };
    for (const building of tile.buildings) {
      if (this.dead) break;
      const base = (building.baseHeight ?? 0) * this.terrain.exaggeration;
      const geometry = new T.ExtrudeGeometry(shapeFrom(building), {
        depth: building.height,
        bevelEnabled: false,
      });
      geometry.rotateX(-Math.PI / 2).translate(0, base, 0);
      append(colors[building.landuse ?? ""] ?? "#c6c6ad", geometry);
      this.heightGrid.add(tile.id, {
        points: building.points,
        holes: building.holes,
        bottom: base,
        top: base + building.height,
      });
      if (performance.now() - start > 6) await yieldFrame();
    }
    for (const polygon of tile.polygons ?? []) {
      if (this.dead) break;
      const geometry = new T.ShapeGeometry(shapeFrom(polygon)).toNonIndexed();
      geometry.rotateX(-Math.PI / 2);
      const position = geometry.attributes.position;
      for (let i = 0; i < position.count; i++)
        position.setY(
          i,
          this.terrain.height(position.getX(i), position.getZ(i)) + 0.25,
        );
      geometry.computeVertexNormals();
      append(
        polygon.kind === "water"
          ? "#719ea6"
          : (colors[polygon.landuse ?? ""] ?? "#aab797"),
        geometry,
      );
      if (performance.now() - start > 6) await yieldFrame();
    }
    const pathPoints = new Map<string, T.Vector3[]>();
    for (const path of tile.paths) {
      if (this.dead) break;
      if (
        path.underground ||
        ["runway", "taxiway", "apron", "terminal"].includes(path.kind)
      )
        continue;
      const color =
        path.kind === "rail"
          ? "#797c70"
          : path.kind === "water"
            ? "#76adb4"
            : "#e5dec9";
      const lines = pathPoints.get(color) ?? [];
      const deck = (path.height ?? 0) - (path.baseHeight ?? 0);
      for (let i = 1; i < path.points.length; i++) {
        const [ax, az] = path.points[i - 1],
          [bx, bz] = path.points[i];
        const y1 = this.terrain.height(ax, az) + deck + 0.6,
          y2 = this.terrain.height(bx, bz) + deck + 0.6;
        if (path.bridge && Math.hypot(bx - ax, bz - az) > 1) {
          const length = Math.hypot(bx - ax, bz - az),
            width = path.width ?? 12;
          const geometry = new T.BoxGeometry(width, 2, length).toNonIndexed();
          geometry
            .rotateY(Math.atan2(bx - ax, bz - az))
            .translate((ax + bx) / 2, (y1 + y2) / 2, (az + bz) / 2);
          append("#aaa99c", geometry);
          const dx = (((bz - az) / length) * width) / 2,
            dz = ((-(bx - ax) / length) * width) / 2;
          this.heightGrid.add(tile.id, {
            points: [
              [ax + dx, az + dz],
              [bx + dx, bz + dz],
              [bx - dx, bz - dz],
              [ax - dx, az - dz],
            ],
            bottom: (y1 + y2) / 2 - 1,
            top: (y1 + y2) / 2 + 1,
          });
        } else lines.push(new T.Vector3(ax, y1, az), new T.Vector3(bx, y2, bz));
      }
      pathPoints.set(color, lines);
      if (performance.now() - start > 6) await yieldFrame();
    }
    for (const [color, items] of geometries) {
      const merged = this.dead ? null : mergeGeometries(items, false);
      items.forEach((item) => item.dispose());
      if (!merged) continue;
      const mesh = new T.Mesh(
        merged,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.94,
          side: T.DoubleSide,
        }),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (const [color, points] of pathPoints) {
      if (points.length)
        group.add(
          new T.LineSegments(
            new T.BufferGeometry().setFromPoints(points),
            new T.LineBasicMaterial({ color }),
          ),
        );
    }
    if (this.dead) {
      this.release(group);
      this.heightGrid.remove(tile.id);
      return;
    }
    this.city.add(group);
    this.sun.shadow.needsUpdate = true;
    this.loaded.set(tile.id, group);
    this.loading.delete(tile.id);
    this.openingTiles?.delete(tile.id);
    if (!this.openingRendered) {
      performance.mark(`tinydel:tile-built:${tile.id}`);
      if (this.loaded.size === 2) this.openingCoverageAt = performance.now();
    }
  }
  private buildNextTile() {
    if (this.dead || !this.terrainReady || this.building || !this.queue.length) return;
    const tile = this.queue.shift()!;
    void this.build(tile)
      .catch(() => {
        this.loading.delete(tile.id);
        this.openingTiles?.delete(tile.id);
        this.heightGrid.remove(tile.id);
      })
      .finally(() => {
        this.building = false;
        if (!this.openingRendered) this.buildNextTile();
      });
  }
  release(root: T.Object3D) {
    root.traverse((object) => {
      if (object instanceof T.Mesh || object instanceof T.Line) {
        object.geometry.dispose();
        const mats = Array.isArray(object.material)
          ? object.material
          : [object.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }
  stream() {
    if (!this.index.length || (this.openingTiles && !this.openingRendered)) return;
    const target = this.controls.target;
    const radius = Math.min(18000, 10000 / this.camera.zoom);
    const candidates = this.index
      .filter(
        (t) =>
          Math.hypot(t.x + 1000 - target.x, t.z + 1000 - target.z) < radius,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x + 1000 - target.x, a.z + 1000 - target.z) -
          Math.hypot(b.x + 1000 - target.x, b.z + 1000 - target.z),
      )
      .slice(0, this.openingRendered ? 20 : 4);
    if (!this.openingRendered) {
      this.openingTiles = new Set(candidates.map(({ id }) => id));
    }
    for (const t of candidates) {
      if (this.loaded.has(t.id) || this.loading.has(t.id)) continue;
      if (this.loading.size >= 4) break;
      this.loading.add(t.id);
      void fetch(`/tiles/${t.id}.json`, { signal: this.tileAbort.signal })
        .then((r) => {
          if (!r.ok) throw new Error("tile");
          return r.json();
        })
        .then((tile) => {
          if (this.dead) return;
          this.queue.push(tile);
          if (!this.openingRendered) this.buildNextTile();
        })
        .catch(() => {
          this.loading.delete(t.id);
          this.openingTiles?.delete(t.id);
        });
    }
    for (const [id, group] of this.loaded) {
      const t = this.index.find((t) => t.id === id);
      if (t && Math.hypot(t.x - target.x, t.z - target.z) > radius + 6000) {
        this.city.remove(group);
        this.release(group);
        this.loaded.delete(id);
        this.heightGrid.remove(id);
        this.sun.shadow.needsUpdate = true;
      }
    }
  }
  resize() {
    this.openingFrameDrawn = false;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    // Bound the backing buffer on high-density and large screens.
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(2_100_000 / (w * h))),
    );
    this.renderer.setSize(w, h, false);
    const scale = 6200;
    this.camera.left = (-scale * w) / h;
    this.camera.right = (scale * w) / h;
    this.camera.top = scale;
    this.camera.bottom = -scale;
    this.camera.updateProjectionMatrix();
  }
  setLighting(mode: string) {
    this.lighting = mode;
    this.applyLighting();
  }
  applyLighting() {
    this.openingFrameDrawn = false;
    const hour = (new Date().getUTCHours() + 5.5) % 24;
    const mode =
      this.lighting === "auto"
        ? hour < 6 || hour >= 19
          ? "night"
          : hour < 8
            ? "dawn"
            : hour > 16
              ? "golden"
              : "day"
        : this.lighting;
    const night = mode === "night";
    document.documentElement.dataset.lighting = night ? "night" : "day";
    const color = night
      ? "#172c3c"
      : mode === "golden"
        ? "#d7b4a0"
        : mode === "dawn"
          ? "#b9bdca"
          : "#c5d8d2";
    this.scene.background = new T.Color(color);
    this.scene.fog = new T.Fog(
      this.haze ? "#b7aaa1" : color,
      this.haze ? 4000 : 18000,
      this.haze ? 20000 : 45000,
    );
    this.ambient.intensity = night ? 0.65 : 1.8;
    this.sun.intensity = night ? 0.25 : mode === "day" ? 3 : 2;
    this.sun.color.set(mode === "golden" ? "#ffad6b" : "#fff3dd");
  }
  fly(lon: number, lat: number, zoom = 3) {
    const [x, z] = project(lon, lat);
    this.flyTarget = new T.Vector3(x, 0, z);
    this.camera.zoom = zoom;
    this.camera.updateProjectionMatrix();
  }
  reset() {
    this.fly(77.21, 28.63, 1);
    this.north();
  }
  visitTransitStation(station: TransitScene) {
    this.layers.metro = true;
    this.fly(station.lon, station.lat, transitSceneZoom);
  }
  north() {
    const offset = this.camera.position.clone().sub(this.controls.target);
    this.camera.position
      .copy(this.controls.target)
      .add(new T.Vector3(0, offset.length() * 0.7, offset.length() * 0.714));
  }
  share(note = "") {
    const target = this.flyTarget ?? this.controls.target;
    const [lon, lat] = unproject(target.x, target.z);
    const offset = this.camera.position.clone().sub(this.controls.target);
    const yaw = Math.atan2(offset.x, offset.z);
    const pitch = Math.atan2(offset.y, Math.hypot(offset.x, offset.z));
    const hash = new URLSearchParams({
      v: [
        lon.toFixed(6),
        lat.toFixed(6),
        this.camera.zoom.toFixed(4),
        yaw.toFixed(5),
        pitch.toFixed(5),
      ].join(","),
      y: target.y.toFixed(2),
      d: offset.length().toFixed(2),
      t: this.lighting,
      h: this.haze ? "1" : "0",
      p: "overview",
      l: Object.values(this.layers)
        .map((v) => (v ? "1" : "0"))
        .join(""),
      note: note.slice(0, 200),
    });
    const url = new URL(location.href);
    url.searchParams.delete("via");
    url.hash = hash.toString();
    return url.href;
  }
  readHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const v = params.get("v")?.split(",").map((part) =>
      part.trim() ? Number(part) : NaN,
    );
    if (
      v?.length === 5 &&
      v.every(Number.isFinite) &&
      Math.abs(v[0]) <= 180 &&
      Math.abs(v[1]) <= 90
    ) {
      this.flyTarget = undefined;
      const [x, z] = project(v[0], v[1]);
      const height = Number(params.get("y"));
      const distance = Number(params.get("d") ?? 10000);
      const y = Number.isFinite(height)
        ? T.MathUtils.clamp(height, -this.camera.far, this.camera.far)
        : 0;
      const radius =
        Number.isFinite(distance) && distance > 0
          ? T.MathUtils.clamp(distance, 1, this.camera.far)
          : 10000;
      this.controls.target.set(x, y, z);
      const pitch = T.MathUtils.clamp(
        v[4],
        Math.PI / 2 - this.controls.maxPolarAngle,
        Math.PI / 2 - this.controls.minPolarAngle,
      );
      this.camera.position.set(
        x + radius * Math.sin(v[3]) * Math.cos(pitch),
        y + radius * Math.sin(pitch),
        z + radius * Math.cos(v[3]) * Math.cos(pitch),
      );
      this.camera.zoom = T.MathUtils.clamp(
        v[2],
        this.controls.minZoom,
        this.controls.maxZoom,
      );
      this.camera.lookAt(this.controls.target);
      this.camera.updateProjectionMatrix();
    }
    const mode = params.get("t");
    if (mode && ["auto", "dawn", "day", "golden", "night"].includes(mode))
      this.lighting = mode;
    const l = params.get("l");
    if (l && /^[01]{6,7}$/.test(l))
      Object.keys(this.layers).forEach((k, i) => {
        if (i < l.length) this.layers[k] = l[i] === "1";
      });
    this.haze = params.get("h") === "1";
    this.applyLighting();
  }
  down = (e: PointerEvent) => {
    this.pointerStart = { x: e.clientX, y: e.clientY };
    this.flyTarget = undefined;
  };
  click = (e: PointerEvent) => {
    if (e.button !== 0) return;
    if (
      Math.hypot(
        e.clientX - this.pointerStart.x,
        e.clientY - this.pointerStart.y,
      ) > 5
    )
      return;
    const box = this.renderer.domElement.getBoundingClientRect();
    const pointer = new T.Vector2(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      (-(e.clientY - box.top) / box.height) * 2 + 1,
    );
    const ray = new T.Raycaster();
    ray.setFromCamera(pointer, this.camera);
    const hits = ray.intersectObjects(
      [
        this.heroes,
        this.entities.root,
        this.details.root,
        this.airport.root,
        this.stationModels,
        this.pulse.root,
      ],
      true,
    );
    for (const hit of hits) {
      let ancestor: T.Object3D | null = hit.object;
      while (ancestor?.visible) ancestor = ancestor.parent;
      if (ancestor) continue;
      let object: T.Object3D | null = hit.object;
      while (object) {
        if (!object.visible) break;
        if (object.userData.place) {
          const p = object.userData.place;
          this.inspect({ name: p.name, detail: p.fact });
          return;
        }
        if (object.userData.entity) {
          this.inspect(object.userData.entity);
          return;
        }
        object = object.parent;
      }
    }
    const ground =
      ray.intersectObject(this.terrain.root, true)[0]?.point ??
      ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), 0),
        new T.Vector3(),
      );
    if (ground) this.openRadar(unproject(ground.x, ground.z));
  };
  nearby() {
    this.openRadar(unproject(this.controls.target.x, this.controls.target.z));
  }
  panKeys(x: number, z: number) {
    const step = 250 / this.camera.zoom;
    const delta = new T.Vector3(x * step, 0, z * step);
    this.flyTarget = undefined;
    this.camera.position.add(delta);
    this.controls.target.add(delta);
  }
  postcard() {
    // Read synchronously after drawing; the interactive renderer can discard its back buffer.
    this.renderer.render(this.scene, this.camera);
    return makePostcard(this.renderer.domElement, "delhi");
  }
  animate = () => {
    if (this.dead) return;
    this.frame = requestAnimationFrame(this.animate);
    const now = Date.now();
    if (this.flyTarget) {
      const delta = this.flyTarget.clone().sub(this.controls.target);
      if (delta.lengthSq() <= 0.25) this.flyTarget = undefined;
      else delta.multiplyScalar(0.055);
      this.controls.target.add(delta);
      this.camera.position.add(delta);
    }
    const cameraChanged = this.controls.update();
    const visibilityChanged =
      this.city.visible !== this.layers.buildings ||
      this.heroes.visible !== this.layers.landmarks;
    if (visibilityChanged) {
      this.sun.shadow.needsUpdate = true;
    }
    this.city.visible = this.layers.buildings;
    this.heroes.visible = this.layers.landmarks;
    this.camera.getWorldDirection(this.cameraDirection).negate();
    if (this.openingRendered) this.entities.update(now, this.layers, this.cameraDirection);
    this.activeStationScene = undefined;
    for (const scene of this.stationScenes) {
      scene.update(now, this.controls.target, this.camera.zoom, this.layers.metro);
      if (scene.root.visible) {
        if (!scene.root.parent) this.stationModels.add(scene.root);
        this.activeStationScene = scene.preset;
      }
    }
    this.pulse.update(now, this.layers.pulse, this.ambient.intensity < 1);
    this.details.update(now, this.ambient.intensity < 1, this.layers.landmarks);
    if (now - this.lastStream > 1200) {
      this.lastStream = now;
      this.stream();
    }
    if (this.sun.target.position.distanceToSquared(this.controls.target) > 250 ** 2) {
      const { x, y, z } = this.controls.target;
      this.sun.target.position.set(x, y, z);
      this.sun.position.set(x - 5000, y + 10000, z + 4000);
      this.sun.shadow.needsUpdate = true;
    }
    if (this.openingRendered) this.buildNextTile();
    // Give the last tiles a short head start once two tiles can already be drawn.
    const openingUsable = !this.openingRendered && (this.openingTiles?.size === 0 ||
      (this.openingCoverageAt !== undefined && performance.now() - this.openingCoverageAt >= 750));
    if (!this.openingRendered && this.openingFrameDrawn && !openingUsable &&
      !cameraChanged && !visibilityChanged) return;
    this.renderer.render(this.scene, this.camera);
    this.openingFrameDrawn = true;
    if (this.openingRendered && now - this.lastStatus > 3000) {
      this.lastStatus = now;
      this.status(
        "{services} simulated services · {tiles} tiles",
        { services: this.entities.vehicles.length, tiles: this.loaded.size },
        this.layers.flights ? this.entities.mode : undefined,
      );
    }
    if (openingUsable) {
      this.openingRendered = true;
      performance.mark("tinydel:opening-map");
      requestAnimationFrame(() => {
        if (this.dead) return;
        void this.airport.load();
        void this.pulse.load();
        void this.entities.transit.load();
        void this.gazetteer.load(this.tileAbort.signal).catch(() => undefined);
        void this.timetables.load(this.tileAbort.signal).catch(() => undefined);
        this.onMapReady();
      });
    }
  };
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.tileAbort.abort();
    this.entities.dispose();
    this.terrain.dispose();
    this.airport.dispose();
    this.pulse.dispose();
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.domElement.removeEventListener("pointerdown", this.down);
    this.renderer.domElement.removeEventListener("pointerup", this.click);
    this.release(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
