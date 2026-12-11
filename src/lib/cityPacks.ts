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
  const saved = await cache?.match(path).catch(() => undefined);
  if (cacheOnly && !saved) throw new Error("City detail is not cached");
  const response = saved ?? await fetch(path, { signal });
  if (!response.ok) throw new Error("City map unavailable");
  const copy = cache && !saved ? response.clone() : undefined;
  const data: CityPack = await response.json();
  if (data?.version !== 1 || !Array.isArray(data.centre) || !Array.isArray(data.layers?.road ?? data.layers?.street))
    throw new Error("Invalid city map");
  if (!cache || !copy) return { data, saved: Boolean(saved) };
  // Read the map before starting the independent offline write.
  const stored = cache.put(path, copy).then(() => true, () => false);
  return kind === "starter" ? { data, saved: false } : { data, saved: await stored };
}
