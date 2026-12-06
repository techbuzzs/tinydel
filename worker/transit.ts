import { transit_realtime } from "gtfs-realtime-bindings";
import { publicTrainNumber } from "../src/lib/railLinks";

export type BusPosition = {
  id: string;
  routeId: string;
  lon: number;
  lat: number;
  bearing: number | null;
  observedAt: number;
};
export type RailDelay = {
  trainId: string;
  trainNumber?: string | null;
  station: string;
  scheduledAt: number;
  delayMinutes: number | null;
  status: "live" | "scheduled";
};
export type TransitEnv = {
  DELHI_OTD_API_KEY?: string;
  RAIL_API_KEY?: string;
  RAIL_API_URL?: string;
  TRANSIT_DEPARTURES_URL?: string;
  TRANSIT_DEPARTURES_KEY?: string;
};
export type DepartureUpdate = {
  mode: "bus" | "metro" | "rrts" | "rail";
  stopId: string;
  tripId: string;
  serviceDate: string;
  scheduledAt: number;
  expectedAt: number;
  observedAt: number;
  cancelled?: boolean;
};

export async function fetchDepartureUpdates(
  env: TransitEnv,
  now = Date.now(),
): Promise<DepartureUpdate[]> {
  if (!env.TRANSIT_DEPARTURES_URL) return [];
  try {
    const url = new URL(env.TRANSIT_DEPARTURES_URL);
    if (url.protocol !== "https:" || url.username || url.password) return [];
    const headers = env.TRANSIT_DEPARTURES_KEY
      ? { Authorization: `Bearer ${env.TRANSIT_DEPARTURES_KEY}` }
      : undefined;
    const response = await fetch(url, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return [];
    const payload = await response.text();
    if (payload.length > 1_000_000) return [];
    const { updates } = JSON.parse(payload) as { updates?: DepartureUpdate[] };
    if (!Array.isArray(updates)) return [];
    return updates
      .filter(
        (row) =>
          row &&
          ["bus", "metro", "rrts", "rail"].includes(row.mode) &&
          [row.stopId, row.tripId].every(
            (id) => typeof id === "string" && id.length > 0 && id.length <= 128,
          ) &&
          /^\d{4}-\d{2}-\d{2}$/.test(row.serviceDate) &&
          [row.scheduledAt, row.expectedAt, row.observedAt].every(
            Number.isFinite,
          ) &&
          Math.abs(row.scheduledAt - now) < 86400000 &&
          Math.abs(row.expectedAt - row.scheduledAt) < 3 * 3600000 &&
          row.observedAt >= now - 120000 &&
          row.observedAt <= now + 30000,
      )
      .slice(0, 2000)
      .map((row) => ({
        mode: row.mode,
        stopId: row.stopId,
        tripId: row.tripId,
        serviceDate: row.serviceDate,
        scheduledAt: row.scheduledAt,
        expectedAt: row.expectedAt,
        observedAt: row.observedAt,
        cancelled: row.cancelled === true,
      }));
  } catch {
    return [];
  }
}
const stationOffsets = { NDLS: 0, DLI: 12, NZM: 24, ANVT: 36 };

export function decodeBuses(
  bytes: Uint8Array,
  now = Date.now(),
): BusPosition[] {
  const feed = transit_realtime.FeedMessage.decode(bytes);
  const positions = new Map<string, BusPosition>();
  for (const entity of feed.entity) {
    const vehicle = entity.vehicle;
    const point = vehicle?.position;
    if (
      entity.isDeleted ||
      !vehicle ||
      !point ||
      point.latitude < 28.4 ||
      point.latitude > 28.88 ||
      point.longitude < 76.84 ||
      point.longitude > 77.45
    )
      continue;
    const timestamp =
      Number(vehicle.timestamp ?? feed.header.timestamp ?? 0) * 1000;
    if (
      !Number.isFinite(timestamp) ||
      timestamp < now - 120000 ||
      timestamp > now + 30000
    )
      continue;
    const id = vehicle.vehicle?.id || entity.id;
    if (!id || (positions.get(id)?.observedAt ?? 0) > timestamp) continue;
    const bearing = point.bearing;
    positions.set(id, {
      id,
      routeId: vehicle.trip?.routeId ?? "",
      lon: point.longitude,
      lat: point.latitude,
      bearing:
        bearing != null &&
        Number.isFinite(bearing) &&
        bearing >= 0 &&
        bearing <= 360
          ? bearing
          : null,
      observedAt: timestamp,
    });
  }
  return [...positions.values()];
}

export async function fetchBuses(apiKey?: string) {
  if (!apiKey) return { source: "simulation", vehicles: [] as BusPosition[] };
  try {
    const url = new URL(
      "https://otd.delhi.gov.in/api/realtime/VehiclePositions.pb",
    );
    url.searchParams.set("key", apiKey);
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3500),
      redirect: "error",
    });
    if (!response.ok) throw new Error("Feed unavailable");
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > 8 * 1024 * 1024)
      throw new Error("Feed exceeds size limit");
    return { source: "Delhi OTD GTFS-RT", vehicles: decodeBuses(bytes) };
  } catch {
    return { source: "simulation", vehicles: [] as BusPosition[] };
  }
}

export function railTimetable(now = Date.now()): RailDelay[] {
  // A repeating demonstration timetable, clearly distinct from published Indian Railways times.
  const interval = 60 * 60 * 1000;
  return Object.entries(stationOffsets).map(([station, offset]) => {
    const offsetMs = offset * 60 * 1000;
    return {
      trainId: `demo-${station}`,
      station,
      scheduledAt: Math.ceil((now - offsetMs) / interval) * interval + offsetMs,
      delayMinutes: null,
      status: "scheduled",
    };
  });
}

export async function fetchRail(env: TransitEnv, now = Date.now()) {
  const timetable = railTimetable(now);
  if (!env.RAIL_API_KEY || !env.RAIL_API_URL)
    return { source: "simulated timetable", services: timetable };
  try {
    const url = new URL(env.RAIL_API_URL);
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("Invalid railway provider URL");
    url.searchParams.set("stations", "NDLS,DLI,NZM,ANVT");
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${env.RAIL_API_KEY}` },
      redirect: "error",
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw new Error("Rail feed unavailable");
    const { services } = (await response.json()) as {
      services?: Omit<RailDelay, "status">[];
    };
    if (!Array.isArray(services)) throw new Error("Invalid railway feed");
    const live: RailDelay[] = services
      .filter(
        (service) =>
          service &&
          Object.hasOwn(stationOffsets, service.station) &&
          typeof service.trainId === "string" &&
          service.trainId.length <= 64 &&
          Number.isFinite(service.scheduledAt) &&
          Math.abs(service.scheduledAt - now) < 24 * 3600000 &&
          Number.isFinite(service.delayMinutes) &&
          Math.abs(service.delayMinutes!) <= 1440,
      )
      .map((service) => ({
        trainId: service.trainId,
        trainNumber: publicTrainNumber(service.trainNumber === undefined ? service.trainId : service.trainNumber) ?? null,
        station: service.station,
        scheduledAt: service.scheduledAt,
        delayMinutes: service.delayMinutes,
        status: "live",
      }));
    if (!live.length)
      return { source: "simulated timetable", services: timetable };
    const covered = new Set(live.map((service) => service.station));
    return {
      source: "rail provider with simulated gaps",
      services: [
        ...live,
        ...timetable.filter((service) => !covered.has(service.station)),
      ],
    };
  } catch {
    return { source: "simulated timetable", services: timetable };
  }
}
