import { cityPackPath, type PreviewCity } from "./cities";

export type CityPack = {
  version: 1;
  centre: [number, number];
  extent: number;
  source: string;
  layers: Record<string, number[][]>;
};

const cacheName = "city-miniatures-packs-v1";

export async function loadCityPack(
  city: PreviewCity,
  kind: "starter" | "detail",
  signal?: AbortSignal,
  cacheOnly = false,
): Promise<{ data: CityPack; saved: boolean }> {
  const path = cityPackPath(city, kind);
  const cache = await globalThis.caches?.open(cacheName).catch(() => undefined);
  let saved = await cache?.match(path).catch(() => undefined);
  if (!saved && kind === "starter") {
    saved = await cache?.match(path.replace("starter-v2", "starter-v1")).catch(() => undefined);
  }
  if (cacheOnly && !saved) throw new Error("City detail is not cached");
  const response = saved ?? await fetch(path, { signal });
  if (!response.ok) throw new Error("City map unavailable");
  const copy = cache && !saved ? response.clone() : undefined;
  const data = await response.json() as Omit<CityPack, "version"> & { version: number };
  if (kind === "starter" && data.version === 2) {
    for (const rows of Object.values(data.layers)) {
      for (const row of rows) {
        for (let i = 2; i < row.length; i++) row[i] += row[i - 2];
      }
    }
    data.version = 1;
  }
  if (data?.version !== 1 || !Array.isArray(data.centre) || !Array.isArray(data.layers?.road ?? data.layers?.street))
    throw new Error("Invalid city map");
  const decoded: CityPack = { ...data, version: 1 };
  if (!cache || !copy) return { data: decoded, saved: Boolean(saved) };
  // Read the map before starting the independent offline write.
  const stored = cache.put(path, copy).then(() => true, () => false);
  return kind === "starter" ? { data: decoded, saved: false } : { data: decoded, saved: await stored };
}
