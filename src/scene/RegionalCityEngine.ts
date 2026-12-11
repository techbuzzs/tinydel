import * as T from "three";
import { predictedFlightDistance, retainedFlightMs, type FlightReport } from "../lib/flightReports";
import { makeMumbaiLandmarks } from "./mumbaiLandmarks";
import { regionalPoint, type RegionalCity, type RegionalLayer, type RegionalRoute, type RegionalScenePack, type RegionalTile, type RegionalView } from "../lib/regionalScene";
import { makeExpansionLandmarks } from "./expansionLandmarks";
import { RegionalTiles } from "./RegionalTiles";
import { regionalTerrain } from "./regionalTerrain";
import { makePuneLandmarks } from "./puneLandmarks";

type Chain = { coordinates: number[]; distances: number[]; length: number };
type Rake = {
  chain: Chain; coaches: T.Group[]; altitude: number; direction: number; phase: number;
  speed: number; spacing: number; stops: number[]; duration: number;
};

const shore: [number, number][] = [
  [72.774, 19.31], [72.773, 19.205], [72.785, 19.163], [72.795, 19.11], [72.804, 19.085],
  [72.818, 19.053], [72.811, 19.038], [72.817, 19.023], [72.815, 19.012], [72.803, 18.988],
  [72.795, 18.967], [72.795, 18.950], [72.800, 18.944], [72.815, 18.958], [72.820, 18.952],
  [72.821, 18.938], [72.814, 18.928], [72.807, 18.901], [72.821, 18.888], [72.831, 18.916],
  [72.8357, 18.9210], [72.8362, 18.9237], [72.844, 18.932], [72.849, 18.949], [72.858, 18.974], [72.869, 18.996],
  [72.889, 19.016], [72.906, 19.035], [72.928, 19.063], [72.956, 19.086], [72.962, 19.118],
  [72.957, 19.171], [72.989, 19.221], [73.025, 19.309],
];

function flatShape(points: number[], height: number, vertices: number[]) {
  const vectors = [];
  for (let i = 0; i < points.length; i += 2) vectors.push(new T.Vector2(points[i], points[i + 1]));
  if (vectors.length < 3) return;
  const triangles = T.ShapeUtils.triangulateShape(vectors, []);
  for (const triangle of triangles) for (const index of triangle) vertices.push(vectors[index].x, height, vectors[index].y);
}

type Ground = (x: number, z: number) => number;
function surface(vertices: number[], colour: number, lit = false, ground?: Ground) {
  if (ground) {
    for (let i = 0; i < vertices.length; i += 3) vertices[i + 1] += ground(vertices[i], vertices[i + 2]);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  if (lit) geometry.computeVertexNormals();
  const options = { color: colour, side: T.DoubleSide };
  return new T.Mesh(geometry, lit ? new T.MeshLambertMaterial(options) : new T.MeshBasicMaterial(options));
}

function paths(rows: number[][], width: number, y: number, colour: number, ground?: Ground) {
  const vertices: number[] = [];
  for (const row of rows) for (let j = 2; j < row.length; j += 2) {
    const ax = row[j - 2], az = row[j - 1], bx = row[j], bz = row[j + 1];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 0.01) continue;
    const x = (az - bz) * width / (2 * length), z = (bx - ax) * width / (2 * length);
    const divisions = ground ? Math.ceil(length / 125) : 1;
    for (let tick = 0; tick < divisions; tick++) {
      const a = tick / divisions, b = (tick + 1) / divisions;
      const px = T.MathUtils.lerp(ax, bx, a), pz = T.MathUtils.lerp(az, bz, a);
      const qx = T.MathUtils.lerp(ax, bx, b), qz = T.MathUtils.lerp(az, bz, b);
      vertices.push(px + x, y, pz + z, qx + x, y, qz + z, px - x, y, pz - z,
        qx + x, y, qz + z, qx - x, y, qz - z, px - x, y, pz - z);
    }
  }
  return surface(vertices, colour, false, ground);
}

function blocks(footprints: number[][], mapped: number[][], ground?: Ground) {
  const tops: number[] = [], walls: number[] = [];
  const known = new Set(mapped.map((row) => `${row[1]},${row[2]}`));
  const rows = [...mapped, ...footprints.filter((row) => !known.has(`${row[0]},${row[1]}`)).map((row) => [0, ...row])];
  for (const [height, ...points] of rows) {
    if (points.length < 8) continue;
    const roof = height || 8 + Math.abs(points[0] * 7 + points[1] * 11) % 13;
    flatShape(points, roof, tops);
    for (let j = 2; j < points.length; j += 2) {
      const ax = points[j - 2], az = points[j - 1], bx = points[j], bz = points[j + 1];
      walls.push(ax, 0, az, bx, 0, bz, ax, roof, az, bx, 0, bz, bx, roof, bz, ax, roof, az);
    }
  }
  return [surface(walls, 0xbbab94, true, ground), surface(tops, 0xdfc9aa, false, ground)];
}

function geography(layers: RegionalTile["layers"], ground?: Ground) {
  const meshes: T.Mesh[] = [];
  for (const [kind, y, colour] of [["water", 0.3, 0x8cb2b4], ["park", 0.7, 0xa5b294],
    ["apron", 1.9, 0x8a9290], ["terminal", 2.3, 0xb6b4a2]] as const) {
    const vertices: number[] = [];
    for (const row of layers[kind] ?? []) {
      if (row[0] === row.at(-2) && row[1] === row.at(-1)) flatShape(row, y, vertices);
    }
    if (vertices.length) meshes.push(surface(vertices, colour, false, ground));
  }
  for (const [kind, width, y, colour] of [["coast", 6, 1, 0x6a9398], ["river", 24, 0.5, 0x79a4a3],
    ["rail", 5, 1.85, 0x776d63], ["street", 5.5, 1.1, 0xeee3cc], ["secondary", 8, 1.4, 0xe9dbbe], ["road", 14, 1.7, 0xf2e1c4],
    ["taxiway", 18, 2.6, 0x646d6d], ["runway", 56, 3, 0x596a6a], ["runway", 4, 3.3, 0xd3d3c2]] as const) {
    if (layers[kind]?.length) meshes.push(paths(layers[kind], width, y, colour, ground));
  }
  return meshes;
}

function chainFor(coordinates: number[]): Chain {
  const distances = [0];
  for (let j = 2; j < coordinates.length; j += 2) distances.push(distances.at(-1)! +
    Math.hypot(coordinates[j] - coordinates[j - 2], coordinates[j + 1] - coordinates[j - 1]));
  return { coordinates, distances, length: distances.at(-1)! };
}

function sample(chain: Chain, distance: number) {
  const { coordinates, distances } = chain;
  const d = T.MathUtils.clamp(distance, 0, chain.length);
  let low = 1, high = distances.length - 1;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (distances[middle] < d) low = middle + 1;
    else high = middle;
  }
  const j = low * 2;
  const ax = coordinates[j - 2], az = coordinates[j - 1], dx = coordinates[j] - ax, dz = coordinates[j + 1] - az;
  const t = (d - distances[low - 1]) / (distances[low] - distances[low - 1] || 1);
  return { x: ax + dx * t, z: az + dz * t, yaw: Math.atan2(dx, dz) };
}

function stationDistances(chain: Chain, route: RegionalRoute) {
  return route.stops.flatMap(([, x, z]) => {
    let best = 180;
    let stop = -1;
    for (let j = 2; j < chain.coordinates.length; j += 2) {
      const [ax, az, bx, bz] = chain.coordinates.slice(j - 2, j + 2);
      const length = chain.distances[j / 2] - chain.distances[j / 2 - 1];
      if (length <= 0) continue;
      const t = T.MathUtils.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (length * length), 0, 1);
      const error = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
      if (error >= best) continue;
      best = error;
      stop = chain.distances[j / 2 - 1] + length * t;
    }
    return stop > 180 && stop < chain.length - 180 ? [stop] : [];
  }).sort((a, b) => a - b);
}

function travelled(rake: Rake, elapsed: number) {
  let time = (elapsed + rake.phase) % rake.duration;
  const start = rake.spacing * rake.coaches.length;
  for (const stop of rake.stops) {
    const travel = (stop - start) / rake.speed;
    if (time < travel) break;
    if (time < travel + 13) return stop;
    time -= 13;
  }
  return start + time * rake.speed;
}

export default class RegionalCityEngine {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 120000);
  private rail = new T.Group();
  private metro = new T.Group();
  private trams = new T.Group();
  private buses = new T.Group();
  private aircraft = new T.Group();
  private rakes: Rake[] = [];
  private flights = new Map<string, { mesh: T.Group; sample: FlightReport }>();
  private flightTarget = new T.Vector3();
  private frame = 0;
  private lastFrame = 0;
  private active = true;
  private motion = matchMedia("(prefers-reduced-motion: reduce)");
  private width = 0;
  private height = 0;
  private planeParts: T.Mesh[];
  private detail?: RegionalTiles;
  private ground?: Ground;

  constructor(canvas: HTMLCanvasElement, private city: RegionalCity, pack: RegionalScenePack, footprints: number[][]) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.scene.background = new T.Color(city === "mumbai" ? 0x8cb2b4 : 0xd7cfb8);
    this.scene.add(new T.HemisphereLight(0xffefd3, 0x8a9d93, 2.3));
    const sun = new T.DirectionalLight(0xffdbaf, 1.9);
    sun.position.set(-5000, 9000, -3400);
    this.scene.add(sun);
    const land: number[] = [];
    if (city === "mumbai") {
      flatShape(shore.flatMap(([lon, lat]) => regionalPoint(city, lon, lat)), -1, land);
      this.scene.add(surface(land, 0xd7cfb8));
    } else {
      const inland = new T.Mesh(new T.PlaneGeometry(145000, 145000), new T.MeshBasicMaterial({ color: 0xd7cfb8 }));
      inland.rotation.x = -Math.PI / 2;
      inland.position.y = -1;
      this.scene.add(inland);
    }
    if (pack.terrain) {
      const terrain = regionalTerrain(pack.terrain);
      this.ground = terrain.sample;
      this.scene.add(terrain.ground);
    }
    const models = city === "mumbai" ? makeMumbaiLandmarks() : city === "pune" ? makePuneLandmarks() : makeExpansionLandmarks(city);
    for (const model of models.children) model.position.y += this.ground?.(model.position.x, model.position.z) ?? 0;
    this.scene.add(...geography(pack.layers, this.ground),
      ...blocks(pack.tiles ? [] : footprints, pack.buildings ?? [], this.ground), models,
      this.metro, this.rail, this.buses, this.trams, this.aircraft);
    if (pack.tiles && pack.tileSize) {
      const tiles = new T.Group();
      this.scene.add(tiles);
      this.detail = new RegionalTiles(city, tiles, pack.tiles, pack.tileSize,
        ({ layers, buildings }) => [...geography(layers, this.ground), ...blocks([], buildings, this.ground)]);
    }
    this.populateTrains(pack.routes);
    const planeMaterial = new T.MeshLambertMaterial({ color: 0xf7f2e6 });
    const fuselage = new T.Mesh(new T.CapsuleGeometry(12, 78, 5, 8), planeMaterial);
    fuselage.rotateX(Math.PI / 2);
    const wing = new T.Mesh(new T.BoxGeometry(116, 5, 24), planeMaterial);
    const tail = new T.Mesh(new T.BoxGeometry(43, 6, 14), planeMaterial);
    tail.position.z = 41;
    this.planeParts = [fuselage, wing, tail];
    this.frame = requestAnimationFrame(this.animate);
  }

  private populateTrains(routes: RegionalRoute[]) {
    const busBody = new T.BoxGeometry(8, 9, 22);
    const body = new T.BoxGeometry(11, 12, 29);
    const top = new T.BoxGeometry(11, 3, 26);
    const stripe = new T.BoxGeometry(11.3, 3.3, 21);
    const window = new T.MeshBasicMaterial({ color: 0x30454d });
    const roof = new T.MeshLambertMaterial({ color: 0xe9e6d7 });
    const stationGeometry = new T.BoxGeometry(21, 5, 31);
    for (const route of routes) {
      const bus = route.mode === "bus";
      const tram = route.mode === "tram";
      const group = tram ? this.trams : bus ? this.buses : route.mode === "metro" ? this.metro : this.rail;
      const colour = Number.parseInt(route.colour.slice(1), 16);
      const height = route.level === "elevated" ? 30 : route.level === "underground" ? 7 : 3;
      const bed = route.level === "underground" ? 0x73a59a : 0x647578;
      group.add(paths(route.sections, bus || tram ? 8 : route.level === "underground" ? 15 : 23, height, bed, this.ground),
        paths(route.sections, 6, height + 0.25, colour, this.ground));
      if (route.underground?.length) group.add(paths(route.underground, 10, height + 0.5, 0x5b4b78, this.ground));
      const livery = new T.MeshLambertMaterial({ color: colour });
      const stationMaterial = new T.MeshBasicMaterial({ color: colour });
      for (const [, x, z] of route.stops) {
        const platform = new T.Mesh(stationGeometry, stationMaterial);
        platform.position.set(x, height + 2.5 + (this.ground?.(x, z) ?? 0), z);
        group.add(platform);
      }
      for (const row of route.sections) {
        const chain = chainFor(row);
        if (chain.length < 520) continue;
        const coachCount = bus || tram ? 1 : route.mode === "metro" ? 4 : 7;
        const spacing = 32;
        const speed = bus || tram ? 12 : route.mode === "metro" ? 20 : 25;
        const dwell = stationDistances(chain, route);
        for (let n = 0; n < (chain.length > 7000 ? 6 : 2); n++) {
          const direction = n % 2 === 0 ? 1 : -1;
          const stops = (direction === 1 ? dwell : dwell.map((stop) => chain.length - stop).reverse())
            .filter((stop) => stop > coachCount * spacing && stop < chain.length - 18);
          const duration = (chain.length - coachCount * spacing - 18) / speed + stops.length * 13;
          const coaches = Array.from({ length: coachCount }, () => {
            const coach = new T.Group();
            const deck = new T.Mesh(bus ? busBody : body, livery);
            const caps = new T.Mesh(top, roof);
            caps.position.y = 7;
            const glass = new T.Mesh(stripe, window);
            glass.position.y = 1.4;
            if (bus) { caps.scale.setScalar(0.74); caps.position.y = 5; glass.scale.x = 0.74; }
            coach.add(deck, caps, glass);
            group.add(coach);
            return coach;
          });
          this.rakes.push({ chain, coaches, altitude: height + 7, direction,
            phase: duration * ((0.12 + n * 0.144 + route.id % 100 / 200) % 1), speed, spacing, stops, duration });
        }
      }
    }
  }

  setLayer(layer: RegionalLayer) {
    this.metro.visible = layer === "city" || layer === "metro";
    this.trams.visible = layer === "city" || layer === "tram";
    this.buses.visible = layer === "city" || layer === "bus";
    this.rail.visible = layer === "city" || layer === "rail";
    this.aircraft.visible = layer === "flights";
  }

  setActive(active: boolean) {
    this.active = active;
  }

  setFlights(next: FlightReport[]) {
    const ids = new Set(next.map((plane) => plane.id));
    for (const [id, plane] of this.flights) if (!ids.has(id)) {
      plane.mesh.removeFromParent();
      this.flights.delete(id);
    }
    for (const flight of next) {
      const previous = this.flights.get(flight.id);
      if (previous) previous.sample = flight;
      else {
        const mesh = new T.Group();
        mesh.add(...this.planeParts.map((part) => part.clone()));
        this.flights.set(flight.id, { mesh, sample: flight });
        this.aircraft.add(mesh);
      }
    }
  }

  setView(view: RegionalView, width: number, height: number) {
    if (!width || !height) return;
    if (this.width !== width || this.height !== height) {
      this.renderer.setSize(width, height, false);
      this.width = width;
      this.height = height;
    }
    const scale = Math.min(width / 15300, height / 11800) * view.zoom;
    this.camera.left = -width / (2 * scale);
    this.camera.right = -this.camera.left;
    this.camera.top = height / (2 * scale);
    this.camera.bottom = -this.camera.top;
    this.camera.position.set(view.x - 4800, 14800, view.y + 13700);
    this.camera.lookAt(view.x, this.ground?.(view.x, view.y) ?? 0, view.y);
    this.detail?.show(view.x, view.y, Math.max(width, height) / (1.4 * scale));
    this.camera.updateProjectionMatrix();
  }

  private animate = (now: number) => {
    this.frame = requestAnimationFrame(this.animate);
    if (!this.active || document.hidden || !this.width || now - this.lastFrame < 1000 / 30) return;
    const flightBlend = 1 - Math.exp(-Math.min(0.1, (now - this.lastFrame) / 1000) * 1.5);
    this.lastFrame = now;
    const elapsed = this.motion.matches ? 0 : now / 1000;
    for (const rake of this.rakes) {
      const start = travelled(rake, elapsed);
      for (const [index, coach] of rake.coaches.entries()) {
        const offset = start - index * rake.spacing;
        const p = sample(rake.chain, rake.direction === 1 ? offset : rake.chain.length - offset);
        const side = rake.direction * 7;
        const height = rake.altitude + (this.ground?.(p.x, p.z) ?? 0);
        coach.position.set(p.x + Math.cos(p.yaw) * side, height, p.z - Math.sin(p.yaw) * side);
        coach.rotation.y = p.yaw + (rake.direction === 1 ? 0 : Math.PI);
      }
    }
    const wallTime = Date.now();
    for (const { mesh, sample: plane } of this.flights.values()) {
      mesh.visible = wallTime - plane.observedAt <= retainedFlightMs;
      if (!mesh.visible) continue;
      const [x, z] = regionalPoint(this.city, plane.lon, plane.lat);
      const distance = this.motion.matches ? 0 : predictedFlightDistance(plane, wallTime);
      const heading = T.MathUtils.degToRad(plane.heading);
      this.flightTarget.set(x + Math.sin(heading) * distance, plane.onGround ? 8 : Math.max(25, plane.altitude * 0.46), z - Math.cos(heading) * distance);
      if (mesh.userData.positioned && !this.motion.matches) {
        mesh.position.lerp(this.flightTarget, flightBlend);
        mesh.rotation.y += Math.atan2(Math.sin(-heading - mesh.rotation.y), Math.cos(-heading - mesh.rotation.y)) * flightBlend;
      } else {
        mesh.position.copy(this.flightTarget);
        mesh.rotation.y = -heading;
        mesh.userData.positioned = true;
      }
    }
    this.renderer.render(this.scene, this.camera);
  };

  snapshot() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  saveOfflineDetails() {
    return this.detail?.saveAll() ?? Promise.resolve(false);
  }

  dispose() {
    this.detail?.dispose();
    cancelAnimationFrame(this.frame);
    const geometries = new Set<T.BufferGeometry>();
    const materials = new Set<T.Material>();
    for (const root of [this.scene, ...this.planeParts]) root.traverse((object) => {
      if (!(object instanceof T.Mesh || object instanceof T.Line)) return;
      geometries.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    this.renderer.dispose();
  }
}
