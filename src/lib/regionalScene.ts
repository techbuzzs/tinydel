export type RegionalCity = "mumbai" | "pune" | "kolkata" | "bhubaneswar" | "chennai" | "bengaluru" | "patna" | "gaya" | "indore";
export type RegionalLayer = "city" | "metro" | "rail" | "bus" | "tram" | "airport" | "flights";
export type RegionalView = { x: number; y: number; zoom: number };
export type RegionalRoute = {
  id: number;
  name: string;
  mode: "metro" | "rail" | "bus" | "tram";
  colour: string;
  level: "surface" | "elevated" | "underground";
  sections: number[][];
  underground?: number[][];
  stops: [name: string, x: number, z: number][];
};
export type RegionalPlace = [name: string, x: number, z: number, kind: string, aliases: string[]];
export type RegionalTile = { layers: Record<string, number[][]>; buildings: number[][] };
export type TileCoordinate = [x: number, z: number];
export type RegionalElevation = {
  origin: [number, number]; width: number; height: number; step: number;
  elevations: number[]; baseline: number; source: string;
};
export type RegionalScenePack = {
  version: 1; routes: RegionalRoute[]; layers: RegionalTile["layers"]; buildings?: number[][];
  tiles?: TileCoordinate[]; tileSize?: number; terrain?: RegionalElevation; places?: RegionalPlace[];
};

type RegionalSceneConfig = {
  centre: [number, number];
  airport: [number, number];
  airportName: string;
  flightFeed?: "mumbai" | "pune";
  explorePlaces?: boolean;
  detailOnDemand?: boolean;
  tiledDetail?: boolean;
  schedules?: Partial<Record<RegionalRoute["mode"], { url: string; label: string }>>;
  landmarks: [string, number, number][];
};

export const regionalScenes: Record<RegionalCity, RegionalSceneConfig> = {
  mumbai: {
    flightFeed: "mumbai",
    centre: [72.837, 18.953], airport: [72.8656, 19.0896], airportName: "Mumbai Airport",
    landmarks: [["Gateway of India", 72.83465, 18.92198], ["CSMT", 72.8355, 18.9398],
      ["Marine Drive", 72.823, 18.944], ["Taj Mahal Palace", 72.83316, 18.92177],
      ["Bandra–Worli Sea Link", 72.81525, 19.0229], ["Mumbai Airport", 72.8656, 19.0896]],
  },
  pune: {
    flightFeed: "pune", explorePlaces: true,
    centre: [73.855, 18.523], airport: [73.9197, 18.5821], airportName: "Pune Airport",
    landmarks: [["Shaniwar Wada", 73.8553, 18.5194], ["Saras Baug", 73.8514, 18.5018],
      ["Aga Khan Palace", 73.9015, 18.5523], ["Pune Junction", 73.8740, 18.5286],
      ["Pune Airport", 73.9197, 18.5821]],
  },
  kolkata: {
    explorePlaces: true, detailOnDemand: true, tiledDetail: true, centre: [88.351, 22.557], airport: [88.4467, 22.6505],
    airportName: "Kolkata Airport",
    landmarks: [["Victoria Memorial", 88.3426, 22.5449], ["Howrah Bridge", 88.3476, 22.5851],
      ["Indian Museum", 88.3511, 22.5581], ["Howrah Junction", 88.3427, 22.5839], ["Kolkata Airport", 88.4467, 22.6505]],
    schedules: {
      metro: { url: "https://mtp.indianrailways.gov.in/offerings/schemes-and-services/view/113", label: "Metro Railway Kolkata published timetables" },
      rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" },
    },
  },
  bhubaneswar: {
    explorePlaces: true, detailOnDemand: true, tiledDetail: true, centre: [85.836, 20.277], airport: [85.8175, 20.2532],
    airportName: "Biju Patnaik International Airport",
    landmarks: [["Lingaraj Temple", 85.8334, 20.2382], ["Mukteshwar Temple", 85.8403, 20.2426],
      ["Odisha State Museum", 85.8407, 20.2563], ["Bhubaneswar Railway Station", 85.8439, 20.2661],
      ["Biju Patnaik International Airport", 85.8175, 20.2532]],
    schedules: {
      bus: { url: "https://linktr.ee/crut_bbsr", label: "CRUT’s published Ama Bus timetables" },
      rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" },
    },
  },
  chennai: {
    explorePlaces: true, detailOnDemand: true, tiledDetail: true, centre: [80.256, 13.065], airport: [80.1735, 12.9849],
    airportName: "Chennai International Airport",
    landmarks: [["Chennai Central", 80.2757, 13.0825], ["Kapaleeshwarar Temple", 80.2697, 13.0337],
      ["Fort St George", 80.2878, 13.0802], ["Marina Lighthouse", 80.2792, 13.0393],
      ["Chennai International Airport", 80.1735, 12.9849]],
    schedules: {
      metro: { url: "https://chennaimetrorail.org/time-table/", label: "Chennai Metro Rail published timetables" },
      rail: { url: "https://sr.indianrailways.gov.in/offerings/schemes-and-services/preview/757", label: "Southern Railway suburban timetables" },
    },
  },
  bengaluru: {
    explorePlaces: true, detailOnDemand: true, tiledDetail: true, centre: [77.597, 12.980], airport: [77.7064, 13.1987],
    airportName: "Kempegowda International Airport",
    landmarks: [["Vidhana Soudha", 77.5912, 12.9795], ["Cubbon Park", 77.5929, 12.9763],
      ["Lalbagh", 77.5848, 12.9507], ["KSR Bengaluru", 77.5699, 12.9783],
      ["Kempegowda International Airport", 77.7064, 13.1987]],
    schedules: {
      metro: { url: "https://english.bmrc.co.in/metro-timings/", label: "BMRCL published timetables" },
      rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" },
    },
  },
  patna: {
    explorePlaces: true, detailOnDemand: true, centre: [85.141, 25.611], airport: [85.0915, 25.5935],
    airportName: "Jay Prakash Narayan International Airport",
    landmarks: [["Golghar", 85.1440, 25.6195], ["Bihar Museum", 85.1180, 25.6100],
      ["Gandhi Maidan", 85.1453, 25.6170], ["Patna Junction", 85.1373, 25.6034],
      ["Jay Prakash Narayan International Airport", 85.0915, 25.5935]],
    schedules: { rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" } },
  },
  gaya: {
    explorePlaces: true, detailOnDemand: true, centre: [85.006, 24.791], airport: [84.9478, 24.7470],
    airportName: "Gaya Airport",
    landmarks: [["Mahabodhi Temple", 84.9912, 24.6959], ["Vishnupad Temple", 85.0159, 24.7784],
      ["Surya Kund", 85.0149, 24.7787], ["Gaya Junction", 84.9988, 24.8040],
      ["Gaya Airport", 84.9478, 24.7470]],
    schedules: { rail: { url: "https://enquiry.indianrail.gov.in/mntes/", label: "Indian Railways schedules" } },
  },
  indore: {
    explorePlaces: true, detailOnDemand: true, centre: [75.855, 22.719], airport: [75.8017, 22.7276],
    airportName: "Devi Ahilya Bai Holkar Airport",
    landmarks: [["Rajwada", 75.8566, 22.7197], ["Lal Bagh Palace", 75.8455, 22.7052],
      ["Holkar Stadium", 75.8797, 22.7240], ["Indore Junction", 75.8675, 22.7170],
      ["Devi Ahilya Bai Holkar Airport", 75.8017, 22.7276]],
  },
};

export function isRegionalCity(city: string): city is RegionalCity {
  return Object.hasOwn(regionalScenes, city);
}

export function regionalPoint(city: RegionalCity, lon: number, lat: number): [number, number] {
  const [originLon, originLat] = regionalScenes[city].centre;
  return [(lon - originLon) * 111320 * Math.cos(originLat * Math.PI / 180), (originLat - lat) * 111320];
}

const tileAsset = ([x, z]: TileCoordinate) => `tiles-v1/${x}_${z}.json`;

export async function regionalTilesSaved(city: RegionalCity, tiles: TileCoordinate[]) {
  try {
    const cache = await globalThis.caches?.open(`${city}-scene-data-v1`);
    const entries = new Set((await cache?.keys() ?? []).map(({ url }) => new URL(url).pathname));
    return tiles.length > 0 && tiles.every((tile) => entries.has(`/cities/${city}/${tileAsset(tile)}`));
  } catch {
    return false;
  }
}

async function readSceneAsset(city: RegionalCity, asset: string, signal: AbortSignal) {
  const path = `/cities/${city}/${asset}`;
  const cache = await globalThis.caches?.open(`${city}-scene-data-v1`).catch(() => undefined);
  const cached = await cache?.match(path, { ignoreVary: true }).catch(() => undefined);
  const response = cached ?? await fetch(path, { signal });
  if (!response.ok) throw new Error("City scene unavailable");
  const copy = cache && !cached ? response.clone() : undefined;
  return {
    parse: () => response.json() as Promise<unknown>,
    save: () => copy && cache ? cache.put(path, copy).then(() => true, () => false) : Promise.resolve(Boolean(cached)),
  };
}

export async function readRegionalScene(city: RegionalCity, signal: AbortSignal) {
  const { tiledDetail } = regionalScenes[city];
  let file: Awaited<ReturnType<typeof readSceneAsset>>;
  try {
    file = await readSceneAsset(city, tiledDetail ? "scene-v2.json" : "scene-v1.json", signal);
  } catch (error) {
    signal.throwIfAborted();
    if (!tiledDetail) throw error;
    // Retain offline access for previously saved regional scenes.
    file = await readSceneAsset(city, "scene-v1.json", signal);
  }
  const pack = await file.parse() as RegionalScenePack;
  if (pack?.version !== 1 || !Array.isArray(pack.routes) || !pack.routes.length || !pack.layers?.road?.length) {
    throw new Error("Invalid city scene");
  }
  const saved = await file.save();
  return { pack, saved };
}

export async function readRegionalTile(city: RegionalCity, coordinate: TileCoordinate, signal: AbortSignal) {
  const file = await readSceneAsset(city, tileAsset(coordinate), signal);
  const tile = await file.parse() as RegionalTile;
  if (!tile?.layers || !Array.isArray(tile.buildings)) throw new Error("Invalid detail tile");
  return { tile, saved: await file.save() };
}
