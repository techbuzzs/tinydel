export type TransitStation = {
  id: string;
  name: string;
  lon: number;
  lat: number;
  distance: number;
  trackDistance?: number;
};
export type TransitRoute = {
  id: string;
  name: string;
  type: "metro" | "rail" | "bus";
  color: string;
  points: [number, number][];
  pointLevels: number[];
  stations: TransitStation[];
  source: string;
  lengthMeters: number;
};
export async function loadTransit(
  signal: AbortSignal,
): Promise<TransitRoute[]> {
  const response = await fetch("/data/transit.json", { signal });
  if (!response.ok) throw new Error("Transit geometry unavailable");
  const data = await response.json();
  if (!Array.isArray(data.routes)) throw new Error("Invalid transit geometry");
  return data.routes.filter(
    (route: TransitRoute) =>
      route.points?.length > 1 &&
      route.stations?.length > 1 &&
      route.points.every((p) => p.length === 2 && p.every(Number.isFinite)),
  );
}
