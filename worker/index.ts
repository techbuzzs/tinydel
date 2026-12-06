import {
  fetchBuses,
  fetchRail,
  fetchDepartureUpdates,
  type TransitEnv,
  type DepartureUpdate,
} from "./transit";
type Aircraft = {
  id: string;
  callsign: string;
  lon: number;
  lat: number;
  altitude: number;
  onGround?: boolean;
  speed: number;
  heading: number;
  observedAt: number;
  source: string;
};
type Env = TransitEnv & {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  AIRLABS_API_KEY?: string;
};
type Context = { waitUntil(promise: Promise<unknown>): void };
type LiveData = {
  source: string;
  aircraft: Aircraft[];
  buses: Awaited<ReturnType<typeof fetchBuses>>;
  rail: Awaited<ReturnType<typeof fetchRail>>;
  departureUpdates: DepartureUpdate[];
};
let pending: Promise<LiveData> | undefined;
let snapshot: { time: number; data: LiveData } | undefined;
async function collect(env: Env): Promise<LiveData> {
  const [air, buses, rail, departureUpdates] = await Promise.all([
    observations(),
    fetchBuses(env.DELHI_OTD_API_KEY),
    fetchRail(env),
    fetchDepartureUpdates(env),
  ]);
  return { ...air, buses, rail, departureUpdates };
}

async function observations() {
  for (const host of ["https://api.adsb.lol", "https://opendata.adsb.fi"]) {
    try {
      const response = await fetch(`${host}/v2/point/28.5562/77.1000/43`, {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) continue;
      const payload = (await response.json()) as {
        ac?: Record<string, unknown>[];
        aircraft?: Record<string, unknown>[];
        now?: number;
      };
      const rows = payload.ac ?? payload.aircraft;
      if (!Array.isArray(rows)) continue;
      const aircraft = rows.flatMap((row) => {
        const lon = Number(row.lon),
          lat = Number(row.lat),
          age = Number(row.seen_pos ?? row.seen ?? 0);
        if (
          !Number.isFinite(lon) ||
          !Number.isFinite(lat) ||
          !Number.isFinite(age) ||
          age > 60 ||
          typeof row.hex !== "string"
        )
          return [];
        const altitude =
          row.alt_baro === "ground"
            ? 0
            : Number(row.alt_geom ?? row.alt_baro ?? 0) * 0.3048;
        const speed = Number(row.gs ?? 0) * 0.514444,
          heading = Number(row.track ?? 0);
        if (![altitude, speed, heading].every(Number.isFinite)) return [];
        return [
          {
            id: row.hex,
            callsign: String(row.flight ?? row.hex).trim(),
            lon,
            lat,
            altitude,
            onGround: row.alt_baro === "ground",
            speed,
            heading,
            observedAt: Date.now() - age * 1000,
            source: host.includes("lol") ? "adsb.lol" : "adsb.fi",
          },
        ];
      });
      return { source: "live", aircraft };
    } catch {
      /* Try the independent public provider before returning a labelled fallback. */
    }
  }
  return { source: "simulation", aircraft: [] };
}

export default {
  async fetch(request: Request, env: Env, context: Context) {
    const url = new URL(request.url);
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=15",
    };
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: { ...headers, "Access-Control-Allow-Methods": "GET, OPTIONS" },
      });
    if (!["/api/live", "/api/telemetry", "/telemetry"].includes(url.pathname))
      return env.ASSETS
        ? env.ASSETS.fetch(request)
        : new Response("Not found", { status: 404 });
    if (request.method !== "GET")
      return new Response("Method not allowed", { status: 405 });
    // One fixed key prevents query-string cache busting and shares snapshots across visitors.
    const key = new Request(`${url.origin}/api/live`);
    const cache = (caches as CacheStorage & { default: Cache }).default;
    const cached = await cache.match(key);
    if (cached) return cached;
    if (!snapshot || Date.now() - snapshot.time > 15000) {
      pending ??= collect(env).finally(() => {
        pending = undefined;
      });
      const data = await pending;
      snapshot = { time: Date.now(), data };
    }
    const response = new Response(
      JSON.stringify({
        ...snapshot.data,
        generatedAt: snapshot.time,
        transit: { source: "illustrative simulation", live: false },
      }),
      { headers },
    );
    context.waitUntil(cache.put(key, response.clone()));
    return response;
  },
};
