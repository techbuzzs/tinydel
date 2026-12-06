import { project } from "./city";
import type { TransitRoute } from "./delhiTransit";
import type { RailDelay, DepartureUpdate } from "../../worker/transit";
import { publicTrainNumber } from "../lib/railLinks";

export type Mode = "bus" | "metro" | "rrts" | "rail";
export type Station = {
  id: string;
  name: string;
  lon: number;
  lat: number;
  mode: Mode;
  stopId?: string;
  code?: string;
};
type Service = {
  start?: string;
  end?: string;
  days: number;
  exceptions: Record<string, boolean>;
};
type Headway = [start: number, end: number, interval: number, exact: boolean];
type Trip = [
  line: string,
  service: string,
  destination: string,
  frequencies?: Headway[] | null,
  trainNumber?: string,
];
type FeedStop = {
  name: string;
  lon: number;
  lat: number;
  code: string;
  sourceUrl?: string;
  times?: [trip: string, offset: number][];
  shard?: string;
};
export type Feed = {
  mode: Mode;
  source: string;
  sourceUrl?: string;
  note?: string;
  stops: Record<string, FeedStop>;
  services: Record<string, Service>;
  trips: Record<string, Trip>;
};
export type Departure = {
  id: string;
  at: number;
  line: string;
  trainNumber?: string;
  destination?: string;
  source: string;
  sourceUrl?: string;
  note?: string;
  status: "Scheduled" | "Live" | "Simulated";
  headway?: number;
  until?: number;
};

export const modeLabels: Record<Mode, string> = {
  bus: "DTC / Cluster bus",
  metro: "DMRC Metro",
  rrts: "Namo Bharat",
  rail: "Indian Railways",
};
const railStops: Station[] = [
  {
    id: "rail-NDLS",
    code: "NDLS",
    name: "New Delhi Railway Station",
    lon: 77.2198,
    lat: 28.6429,
    mode: "rail",
  },
  {
    id: "rail-DLI",
    code: "DLI",
    name: "Old Delhi Railway Station",
    lon: 77.2283,
    lat: 28.6617,
    mode: "rail",
  },
  {
    id: "rail-NZM",
    code: "NZM",
    name: "Hazrat Nizamuddin Railway Station",
    lon: 77.2536,
    lat: 28.5888,
    mode: "rail",
  },
  {
    id: "rail-ANVT",
    code: "ANVT",
    name: "Anand Vihar Terminal",
    lon: 77.3161,
    lat: 28.6494,
    mode: "rail",
  },
];

const day = 86400000;
const ist = 19800000;
const horizon = 24 * 3600000;
export const stationDistance = (
  a: Pick<Station, "lon" | "lat">,
  b: Pick<Station, "lon" | "lat">,
) => {
  const [x, z] = project(a.lon, a.lat),
    [otherX, otherZ] = project(b.lon, b.lat);
  return Math.hypot(x - otherX, z - otherZ);
};

function active(service: Service, date: string, weekday: number) {
  return (
    service.exceptions[date] ??
    (service.start !== undefined &&
      service.end !== undefined &&
      date >= service.start &&
      date <= service.end &&
      Boolean(service.days & (1 << weekday)))
  );
}

export function scheduledDepartures(
  feed: Feed,
  stopId: string,
  now: number,
  updates: DepartureUpdate[],
): Departure[] {
  const stop = feed.stops[stopId];
  if (!stop) return [];
  const midnight = Math.floor((now + ist) / day) * day;
  const liveByTrip = new Map(
    updates
      .filter(
        (update) =>
          update.mode === feed.mode &&
          update.stopId === stopId &&
          now - update.observedAt < 120000,
      )
      .map((update) => [
        `${update.tripId}:${update.serviceDate}:${update.scheduledAt}`,
        update,
      ]),
  );
  const results: Departure[] = [];
  for (let dateOffset = -2; dateOffset <= 1; dateOffset++) {
    const localDay = midnight + dateOffset * day;
    const date = new Date(localDay);
    const serviceDate = date.toISOString().slice(0, 10);
    const weekday = (date.getUTCDay() + 6) % 7;
    const base = localDay - ist;
    for (const [tripId, offset] of stop.times ?? []) {
      const [line, service, destination, frequencies, publishedNumber] = feed.trips[tripId];
      const trainNumber = feed.mode === "rail" ? publicTrainNumber(publishedNumber) : undefined;
      if (!active(feed.services[service], serviceDate, weekday)) continue;
      function add(seconds: number) {
        const scheduledAt = base + seconds * 1000;
        const key = `${tripId}:${serviceDate}:${scheduledAt}`;
        const update = liveByTrip.get(key);
        const at = update?.expectedAt ?? scheduledAt;
        if (!update?.cancelled && at >= now && at < now + horizon)
          results.push({
            id: key,
            at,
            line,
            trainNumber,
            destination,
            source: feed.source,
            status: update ? "Live" : "Scheduled",
          });
      }
      if (!frequencies) {
        add(offset);
        continue;
      }
      for (const [start, end, interval, exact] of frequencies) {
        if (!exact) {
          const at = base + (start + offset) * 1000,
            until = base + (end + offset) * 1000;
          if (until > now && at < now + horizon)
            results.push({
              id: `${tripId}:${serviceDate}:${start}:frequency`,
              at: Math.max(at, now),
              until,
              headway: interval,
              line,
              trainNumber,
              destination,
              source: feed.source,
              status: "Scheduled",
            });
          continue;
        }
        const first = Math.max(
          0,
          Math.ceil(
            (now - 3 * 3600000 - base - (start + offset) * 1000) /
              (interval * 1000),
          ),
        );
        for (
          let i = first, count = 0;
          start + i * interval < end && count < 12;
          i++
        ) {
          const seconds = start + i * interval + offset;
          if (base + seconds * 1000 > now + horizon) break;
          const before = results.length;
          add(seconds);
          if (results.length > before) count++;
        }
      }
    }
  }
  return results
    .sort((a, b) => a.at - b.at)
    .map((row) => ({
      ...row,
      sourceUrl: stop.sourceUrl ?? feed.sourceUrl,
      note: feed.note,
    }));
}

export class Timetables {
  feeds: Feed[] = [];
  private feedStations: Station[] = [];
  private mappedRoutes: TransitRoute[] | undefined;
  private mappedStations: Station[] = [];
  private signal?: AbortSignal;
  private unavailable = new Set<string>();
  private pending = new Map<string, Promise<void>>();

  async load(signal: AbortSignal) {
    this.signal = signal;
    const load = async (path: string): Promise<Feed[]> => {
      const response = await fetch(path, { signal });
      if (!response.ok) return [];
      const data = await response.json();
      return data.version === 1 && Array.isArray(data.feeds) ? data.feeds : [];
    };
    const [imported, published] = await Promise.all([
      load("/data/timetables.json").catch(() => []),
      load("/data/namo-departures.json").catch(() => []),
    ]);
    this.feeds = [
      ...imported,
      ...published.filter(
        (feed) => !imported.some((other) => other.mode === feed.mode),
      ),
    ];
    this.feedStations = this.feeds.flatMap((feed) =>
      Object.entries(feed.stops).map(([stopId, stop]) => ({
        id: `${feed.mode}:${stopId}`,
        stopId,
        mode: feed.mode,
        name: stop.name,
        lon: stop.lon,
        lat: stop.lat,
        code: stop.code,
      })),
    );
  }

  private matching(station: Station) {
    const name = normalName(station.name);
    return this.feedStations.filter(
      (candidate) =>
        candidate.mode === station.mode &&
        (candidate.id === station.id ||
          (station.code && candidate.code === station.code) ||
          (normalName(candidate.name) === name &&
            stationDistance(station, candidate) < 450)),
    );
  }

  status(station: Station) {
    const feed = this.feeds.find(
      (candidate) => candidate.mode === station.mode,
    );
    const missing = this.matching(station).flatMap((stop) => {
      const data = feed?.stops[stop.stopId!];
      return data?.shard && !data.times ? [data.shard] : [];
    });
    return missing.some((shard) => !this.unavailable.has(shard))
      ? "loading"
      : missing.length
        ? "unavailable"
        : "ready";
  }

  async loadDepartures(station: Station) {
    const feed = this.feeds.find(
      (candidate) => candidate.mode === station.mode,
    );
    if (!feed) return;
    const shards = new Set(
      this.matching(station).flatMap((stop) => {
        const data = feed.stops[stop.stopId!];
        return data.shard && !data.times ? [data.shard] : [];
      }),
    );
    await Promise.all(
      [...shards].map((shard) => {
        const existing = this.pending.get(shard);
        if (existing) return existing;
        if (!/^[a-z]+-[a-f0-9]{20}\.json$/.test(shard)) {
          this.unavailable.add(shard);
          return;
        }
        this.unavailable.delete(shard);
        const request = fetch("/data/schedule/" + shard, {
          signal: this.signal,
        })
          .then(async (response) => {
            if (!response.ok) throw new Error("Unable to load departures");
            const fragment = (await response.json()) as {
              times: Record<string, FeedStop["times"]>;
              trips: Feed["trips"];
            };
            for (const [stopId, times] of Object.entries(fragment.times)) {
              if (feed.stops[stopId]?.shard === shard)
                feed.stops[stopId].times = times;
            }
            Object.assign(feed.trips, fragment.trips);
          })
          .catch(() => {
            this.unavailable.add(shard);
          })
          .finally(() => {
            this.pending.delete(shard);
          });
        this.pending.set(shard, request);
        return request;
      }),
    );
  }

  stations(routes: TransitRoute[]) {
    if (this.mappedRoutes !== routes) {
      this.mappedRoutes = routes;
      this.mappedStations = routes.flatMap((route) => {
        const mode =
          route.type === "metro" && /RRTS|RapidX|Namo Bharat/i.test(route.name)
            ? "rrts"
            : route.type;
        return route.stations.map((stop) => ({
          id: `${route.id}:${stop.id}`,
          name: stop.name,
          lon: stop.lon,
          lat: stop.lat,
          mode,
        }));
      });
    }
    return [...railStops, ...this.feedStations, ...this.mappedStations];
  }

  departures(
    station: Station,
    now: number,
    delays: RailDelay[],
    updates: DepartureUpdate[],
    simulated: () => Departure[],
  ): Departure[] {
    const feed = this.feeds.find(
      (candidate) => candidate.mode === station.mode,
    );
    const matching = this.matching(station);
    const scheduled = matching.flatMap((stop) =>
      feed && stop.stopId
        ? scheduledDepartures(feed, stop.stopId, now, updates)
        : [],
    );
    const liveRail =
      station.mode === "rail"
        ? delays
            .filter(
              (delay) =>
                delay.status === "live" &&
                delay.station ===
                  (station.code ||
                    railStops.find(
                      (rail) =>
                        stationDistance(rail, station) < 450 &&
                        normalName(rail.name) === normalName(station.name),
                    )?.code),
            )
            .flatMap((delay) => {
              const at = delay.scheduledAt + (delay.delayMinutes ?? 0) * 60000;
              const trainNumber = publicTrainNumber(delay.trainNumber === undefined ? delay.trainId : delay.trainNumber);
              return at >= now && at < now + horizon
                ? [
                    {
                      id: `rail:${delay.trainId}:${delay.scheduledAt}`,
                      at,
                      line: `Train ${trainNumber ?? delay.trainId}`,
                      trainNumber,
                      source: "Rail provider",
                      status: "Live" as const,
                    },
                  ]
                : [];
            })
        : [];
    const combined = [
      ...liveRail,
      ...scheduled.filter(
        (departure) =>
          !liveRail.some(
            (live) =>
              ((live.trainNumber && live.trainNumber === departure.trainNumber) ||
                live.line.replace(/^Train /, "") === departure.line.replace(/^Train /, "")) &&
              Math.abs(live.at - departure.at) < 6 * 3600000,
          ),
      ),
    ];
    const rows = combined.length || matching.length ? combined : simulated();
    return rows
      .sort((a, b) => a.at - b.at)
      .filter(
        (row, i, all) => all.findIndex((other) => other.id === row.id) === i,
      )
      .slice(0, 5);
  }
}

export function normalName(name: string) {
  return name
    .toLowerCase()
    .replace(/\b(?:railway station|metro station|bus stop)\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
