import {
  fetchBuses,
  fetchRail,
  fetchDepartureUpdates,
  type TransitEnv,
  type DepartureUpdate,
} from "./transit";
import { flightRefreshMs, freshFlightMs, retainedFlightMs, type FlightFeed } from "../src/lib/flightReports";
type Env = TransitEnv & {
  ASSETS?: { fetch(request: Request): Promise<Response> };
  AIRLABS_API_KEY?: string;
  ADSB_LOL_API_KEY?: string;
  FLYITALY_ADSB_API_KEY?: string;
  MUMBAI_FLYITALY_ADSB_API_KEY?: string;
  FLIGHT_SNAPSHOT?: {
    getByName(name: string): { fetch(url: string): Promise<Response> };
  };
};
type Context = { waitUntil(promise: Promise<unknown>): void };
type TransitData = {
  buses: Awaited<ReturnType<typeof fetchBuses>>;
  rail: Awaited<ReturnType<typeof fetchRail>>;
  departureUpdates: DepartureUpdate[];
};
let pending: Promise<TransitData> | undefined;
let snapshot: { time: number; data: TransitData } | undefined;
const retryAt = new Map<string, number>();
const flightRegions = {
  delhi: { name: "delhi-ncr", lat: 28.5562, lon: 77.1000, radius: 43 },
  mumbai: { name: "mumbai-pune", lat: 18.835, lon: 73.393, radius: 73 },
} as const;
type FlightRegion = keyof typeof flightRegions;
type FlightData = FlightFeed & { flightIssue?: string };
type SavedFlightData = { fetchedAt: number; data: FlightData };
type FlightStorage = {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
};

export class FlightSnapshot {
  private current?: Promise<SavedFlightData>;

  constructor(private state: { storage: FlightStorage }, private env: Env) {}

  private async refresh(region: FlightRegion) {
    const saved = await this.state.storage.get<SavedFlightData>("latest");
    if (saved && Date.now() - saved.fetchedAt < flightRefreshMs) return saved;
    const next = await observations(this.env, region);
    const data = next.source === "simulation" && saved?.data.aircraft.length
      ? { ...next, aircraft: saved.data.aircraft, flightProvider: saved.data.flightProvider } : next;
    const entry = { fetchedAt: Date.now(), data };
    await this.state.storage.put("latest", entry);
    return entry;
  }

  async fetch(request?: Request) {
    const path = request ? new URL(request.url).pathname : "/latest/delhi";
    if (path.startsWith("/cached/")) {
      const saved = await this.state.storage.get<SavedFlightData>("latest");
      return Response.json(saved ? { ...saved.data, refreshAt: saved.fetchedAt + flightRefreshMs } : { source: "awaiting", aircraft: [] });
    }
    const region = path.endsWith("/mumbai") ? "mumbai" : "delhi";
    this.current ??= this.refresh(region).finally(() => { this.current = undefined; });
    const { data, fetchedAt } = await this.current;
    return Response.json({ ...data, refreshAt: fetchedAt + flightRefreshMs });
  }
}

async function collect(env: Env): Promise<TransitData> {
  const [buses, rail, departureUpdates] = await Promise.all([
    fetchBuses(env.DELHI_OTD_API_KEY),
    fetchRail(env),
    fetchDepartureUpdates(env),
  ]);
  return { buses, rail, departureUpdates };
}

function readableFlights(data: FlightData, now: number): FlightData {
  const aircraft = data.aircraft.filter((plane) => now - plane.observedAt < retainedFlightMs);
  const source = aircraft.some((plane) => now - plane.observedAt < freshFlightMs) ? "live"
    : aircraft.length ? "stale" : data.source === "simulation" ? "unavailable" : "awaiting";
  return { ...data, aircraft, source };
}

async function cachedObservations(env: Env, cache: Cache, context: Context, region: FlightRegion, refresh: boolean): Promise<FlightData> {
  const usesFlyItaly = region === "mumbai" ? Boolean(env.MUMBAI_FLYITALY_ADSB_API_KEY || env.FLYITALY_ADSB_API_KEY)
    : Boolean(env.FLYITALY_ADSB_API_KEY);
  const providerSuffix = usesFlyItaly ? "-flyitaly" : "";
  const snapshotName = flightRegions[region].name + providerSuffix;
  const flightCacheKey = new Request(`https://tinydel.0040444.xyz/api/live/aircraft-v4-${snapshotName}`);
  const cached = await cache.match(flightCacheKey);
  if (cached) return cached.json();
  let data: FlightData;
  if (env.FLIGHT_SNAPSHOT) {
    try {
      const response = await env.FLIGHT_SNAPSHOT.getByName(snapshotName).fetch(`https://aircraft.internal/${refresh ? "latest" : "cached"}/${region}`);
      if (!response.ok) throw new Error("Flight snapshot unavailable");
      data = await response.json();
    } catch {
      data = { source: "simulation", aircraft: [], flightIssue: "snapshot-unavailable" };
    }
  } else if (refresh) {
    data = { ...await observations(env, region), refreshAt: Date.now() + flightRefreshMs };
  } else {
    return { source: "awaiting", aircraft: [] };
  }
  const ttl = Math.max(0, Math.floor(((data.refreshAt ?? 0) - Date.now()) / 1000));
  if (ttl > 0) context.waitUntil(cache.put(flightCacheKey, Response.json(data, {
    headers: { "Cache-Control": "public, max-age=" + ttl },
  })));
  return data;
}

async function observations(env: Env, region: FlightRegion): Promise<FlightData> {
  const { lat, lon, radius } = flightRegions[region];
  const providers = [
    { name: "adsb.lol", url: `https://api.adsb.lol/v2/point/${lat.toFixed(4)}/${lon.toFixed(4)}/${radius}`, key: env.ADSB_LOL_API_KEY },
  ];
  const flyItalyKey = region === "mumbai" ? env.MUMBAI_FLYITALY_ADSB_API_KEY ?? env.FLYITALY_ADSB_API_KEY : env.FLYITALY_ADSB_API_KEY;
  if (flyItalyKey) {
    providers.unshift({
      name: "FlyItalyADSB",
      url: `https://api.flyitalyadsb.com/v2/lat/${lat}/lon/${lon}/dist/${region === "mumbai" ? 135 : 80}`,
      key: flyItalyKey,
    });
  }
  let respondingProvider: string | undefined;
  let issue = "upstream-unavailable";
  for (const provider of providers) {
    if ((retryAt.get(provider.name) ?? 0) > Date.now()) {
      issue = "rate-limited";
      continue;
    }
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
        "User-Agent": "TinyDel/2.0 (https://tinydel.0040444.xyz)",
      };
      if (provider.key) headers["X-Api-Key"] = provider.key;
      const response = await fetch(provider.url, {
        signal: AbortSignal.timeout(4200),
        headers,
      });
      if (response.status === 429) {
        const retry = response.headers.get("Retry-After");
        const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry ?? "") - Date.now();
        retryAt.set(provider.name, Date.now() + (Number.isFinite(delay) ? Math.max(15_000, delay) : 60_000));
      }
      if (!response.ok) {
        issue = response.status === 429 ? "rate-limited" : "upstream-http-" + response.status;
        continue;
      }
      const payload = (await response.json()) as {
        ac?: Record<string, unknown>[];
        aircraft?: Record<string, unknown>[];
        now?: number;
      };
      const rows = payload.ac ?? payload.aircraft;
      if (!Array.isArray(rows)) continue;
      const receivedAt = Date.now();
      const stamp = payload.now;
      const generatedAt = typeof stamp === "number" && Number.isFinite(stamp)
        ? (stamp < 1e12 ? stamp * 1000 : stamp)
        : receivedAt;
      if (generatedAt < receivedAt - 60_000 || generatedAt > receivedAt + 10_000) continue;
      respondingProvider ??= provider.name;
      const aircraft = rows.flatMap((row) => {
        const aircraftLon = Number(row.lon),
          aircraftLat = Number(row.lat),
          age = row.seen_pos ?? row.seen;
        if (
          typeof row.lon !== "number" || !Number.isFinite(aircraftLon) || Math.abs(aircraftLon) > 180 ||
          typeof row.lat !== "number" || !Number.isFinite(aircraftLat) || Math.abs(aircraftLat) > 90 ||
          typeof age !== "number" || !Number.isFinite(age) ||
          age < 0 || receivedAt - (generatedAt - age * 1000) > 60_000 ||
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
            lon: aircraftLon,
            lat: aircraftLat,
            altitude,
            onGround: row.alt_baro === "ground",
            speed,
            heading,
            observedAt: Math.min(receivedAt, generatedAt - age * 1000),
            source: provider.name,
          },
        ];
      });
      if (aircraft.length) return { source: "live", aircraft, flightProvider: provider.name };
    } catch {
      /* Try the independent public provider before returning a labelled fallback. */
    }
  }
  return respondingProvider
    ? { source: "awaiting", aircraft: [], flightProvider: respondingProvider }
    : { source: "simulation", aircraft: [], flightIssue: issue };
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
    const cache = (caches as CacheStorage & { default: Cache }).default;
    if (url.pathname === "/api/flights") {
      if (request.method !== "GET") return new Response("Method not allowed", { status: 405 });
      const region = url.searchParams.get("city");
      if (region !== "mumbai" && region !== "pune" && region !== "delhi") return new Response("Unknown flight region", { status: 400 });
      const shared = region === "delhi" ? "delhi" : "mumbai";
      const data = await cachedObservations(env, cache, context, shared, true);
      const around = region === "pune" ? { lat: 18.582, lon: 73.92 } : { lat: 19.0896, lon: 72.8656 };
      const aircraft = region === "delhi" ? data.aircraft : data.aircraft.filter((plane) =>
        Math.hypot((plane.lon - around.lon) * 105, (plane.lat - around.lat) * 111) <= 65);
      return Response.json({ ...readableFlights({ ...data, aircraft }, Date.now()),
        coverageRegion: flightRegions[shared].name }, { headers: { ...headers, "Cache-Control": "no-store" } });
    }
    if (!["/api/live", "/api/telemetry", "/telemetry"].includes(url.pathname))
      return env.ASSETS
        ? env.ASSETS.fetch(request)
        : new Response("Not found", { status: 404 });
    if (request.method !== "GET")
      return new Response("Method not allowed", { status: 405 });
    const transitOnly = url.searchParams.get("view") === "transit";
    // Both legacy and transit-only views share the transit snapshot. The legacy view reads stored flights only.
    const key = new Request(`${url.origin}/api/live/v4/${transitOnly ? "transit" : "combined"}`);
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
        ...(!transitOnly ? readableFlights(await cachedObservations(env, cache, context, "delhi", false), Date.now()) : {}),
        generatedAt: snapshot.time,
        transit: { source: "illustrative simulation", live: false },
      }),
      { headers },
    );
    context.waitUntil(cache.put(key, response.clone()));
    return response;
  },
};
