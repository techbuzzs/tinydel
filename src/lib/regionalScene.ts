export type RegionalCity = "mumbai" | "pune";
export type RegionalLayer = "city" | "metro" | "rail" | "flights";
export type RegionalView = { x: number; y: number; zoom: number };
export type RegionalRoute = {
  id: number;
  name: string;
  mode: "metro" | "rail";
  colour: string;
  level: "surface" | "elevated" | "underground";
  sections: number[][];
  underground?: number[][];
  stops: [name: string, x: number, z: number][];
};
export type RegionalScenePack = { version: 1; routes: RegionalRoute[]; layers: Record<string, number[][]>; buildings?: number[][] };

type RegionalSceneConfig = {
  centre: [number, number];
  airport: [number, number];
  airportName: string;
  landmarks: [string, number, number][];
};

export const regionalScenes: Record<RegionalCity, RegionalSceneConfig> = {
  mumbai: {
    centre: [72.837, 18.953], airport: [72.8656, 19.0896], airportName: "Mumbai Airport",
    landmarks: [["Gateway of India", 72.83465, 18.92198], ["CSMT", 72.8355, 18.9398],
      ["Marine Drive", 72.823, 18.944], ["Taj Mahal Palace", 72.83316, 18.92177],
      ["Bandra–Worli Sea Link", 72.81525, 19.0229], ["Mumbai Airport", 72.8656, 19.0896]],
  },
  pune: {
    centre: [73.855, 18.523], airport: [73.9197, 18.5821], airportName: "Pune Airport",
    landmarks: [["Shaniwar Wada", 73.8553, 18.5194], ["Saras Baug", 73.8514, 18.5018],
      ["Aga Khan Palace", 73.9015, 18.5523], ["Pune Junction", 73.8740, 18.5286],
      ["Pune Airport", 73.9197, 18.5821]],
  },
};

export function isRegionalCity(city: string): city is RegionalCity {
  return Object.hasOwn(regionalScenes, city);
}

export function regionalPoint(city: RegionalCity, lon: number, lat: number): [number, number] {
  const [originLon, originLat] = regionalScenes[city].centre;
  return [(lon - originLon) * 111320 * Math.cos(originLat * Math.PI / 180), (originLat - lat) * 111320];
}

export async function readRegionalScene(city: RegionalCity, signal: AbortSignal) {
  const path = `/cities/${city}/scene-v1.json`;
  const cache = await globalThis.caches?.open(`${city}-scene-data-v1`).catch(() => undefined);
  const cached = await cache?.match(path, { ignoreVary: true }).catch(() => undefined);
  const response = cached ?? await fetch(path, { signal });
  if (!response.ok) throw new Error("City scene unavailable");
  const copy = cache && !cached ? response.clone() : undefined;
  const pack: RegionalScenePack = await response.json();
  if (pack?.version !== 1 || !Array.isArray(pack.routes) || !pack.routes.length || !pack.layers?.road?.length) {
    throw new Error("Invalid city scene");
  }
  const saved = copy && cache ? await cache.put(path, copy).then(() => true, () => false) : Boolean(cached);
  return { pack, saved };
}
