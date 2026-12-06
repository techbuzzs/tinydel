import assert from "node:assert/strict";
import { build } from "esbuild";
import bindings from "gtfs-realtime-bindings";
const { transit_realtime } = bindings;

const result = await build({
  entryPoints: ["worker/index.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "browser",
  target: "es2022",
});
const compiled = result.outputFiles[0].text;
const load = async (suffix) =>
  (
    await import(
      `data:text/javascript;base64,${Buffer.from(compiled + "\n//" + suffix).toString("base64")}`
    )
  ).default;
const entries = new Map();
globalThis.caches = {
  default: {
    match: async (request) => entries.get(request.url)?.clone(),
    put: async (request, response) => entries.set(request.url, response),
  },
};
let requests = 0;
globalThis.fetch = async () => {
  requests++;
  await new Promise((resolve) => setTimeout(resolve, 15));
  return Response.json({
    ac: [
      {
        hex: "abc123",
        flight: "IGO101",
        lat: 28.55,
        lon: 77.1,
        alt_baro: 1000,
        gs: 100,
        track: 90,
        seen_pos: 1,
      },
      { hex: "stale", lat: 28.5, lon: 77.1, seen_pos: 100 },
    ],
  });
};
const worker = await load("live");
const pending = [];
const context = { waitUntil: (promise) => pending.push(promise) };
const results = await Promise.all(
  Array.from({ length: 10 }, (_, i) =>
    worker.fetch(
      new Request(`https://example.test/api/telemetry?q=${i}`),
      {},
      context,
    ),
  ),
);
await Promise.all(pending);
assert.equal(requests, 1, "Concurrent requests should share one upstream poll");
const data = await results[0].json();
assert.equal(data.source, "live");
assert.equal(data.aircraft.length, 1);
assert.equal(data.aircraft[0].altitude, 304.8);
assert.equal(
  (
    await worker.fetch(
      new Request("https://example.test/api/telemetry?q=cache"),
      {},
      context,
    )
  ).status,
  200,
);
assert.equal(requests, 1, "Query strings must not bypass the cache");
entries.clear();
globalThis.fetch = async () => {
  throw new Error("Provider unavailable");
};
const fallback = await load("fallback");
const response = await fallback.fetch(
  new Request("https://example.test/api/telemetry"),
  {},
  context,
);
const fallbackData = await response.json();
assert.equal(fallbackData.source, "simulation");
assert.equal(fallbackData.buses.source, "simulation");
assert.deepEqual(
  fallbackData.rail.services.map((service) => service.station),
  ["NDLS", "DLI", "NZM", "ANVT"],
);
assert.equal(response.headers.get("Cache-Control"), "public, max-age=15");
assert.equal(
  (
    await fallback.fetch(
      new Request("https://example.test/api/telemetry", { method: "POST" }),
      {},
      context,
    )
  ).status,
  405,
);
console.log(
  "Worker checks passed: concurrency, cache key, stale filtering, units, outage fallback, methods.",
);

entries.clear();
const seconds = Math.floor(Date.now() / 1000);
const feed = transit_realtime.FeedMessage.encode({
  header: { gtfsRealtimeVersion: "2.0", timestamp: seconds },
  entity: [
    {
      id: "live-bus",
      vehicle: {
        trip: { routeId: "620" },
        position: { latitude: 28.6, longitude: 77.2, bearing: 92 },
        timestamp: seconds,
      },
    },
    {
      id: "stale-bus",
      vehicle: {
        position: { latitude: 28.61, longitude: 77.21 },
        timestamp: seconds - 180,
      },
    },
  ],
}).finish();
globalThis.fetch = async (input) => {
  const host = new URL(input).hostname;
  if (host === "otd.delhi.gov.in") return new Response(feed);
  if (host === "rail.example.test")
    return Response.json({
      services: [
        {
          trainId: "123",
          station: "NDLS",
          scheduledAt: Date.now() + 3600000,
          delayMinutes: 8,
        },
      ],
    });
  return Response.json({ ac: [] });
};
const withFeeds = await load("feeds");
const live = await (
  await withFeeds.fetch(
    new Request("https://example.test/api/live"),
    {
      DELHI_OTD_API_KEY: "fixture",
      RAIL_API_KEY: "fixture",
      RAIL_API_URL: "https://rail.example.test/arrivals",
    },
    context,
  )
).json();
assert.deepEqual(
  live.buses.vehicles.map(({ id, routeId, bearing }) => ({
    id,
    routeId,
    bearing,
  })),
  [{ id: "live-bus", routeId: "620", bearing: 92 }],
);
assert.equal(
  live.rail.services.find((service) => service.station === "NDLS").delayMinutes,
  8,
);
assert.equal(
  live.rail.services.find((service) => service.station === "DLI").status,
  "scheduled",
);
console.log(
  "Phase 3 checks passed: protobuf, stale bus filtering, rail delays, and station fallback.",
);
