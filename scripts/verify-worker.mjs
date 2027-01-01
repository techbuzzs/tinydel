import assert from "node:assert/strict";
import { build } from "esbuild";
import bindings from "gtfs-realtime-bindings";
import { contact } from "../worker/contact.ts";
import { predictedFlightDistance } from "../src/lib/flightReports.ts";
import { delhiAirports } from "../src/data/delhiAirports.ts";
const { transit_realtime } = bindings;

const previewBundle = await build({ entryPoints: ["worker/sharePreview.ts"], bundle: true, write: false, format: "esm" });
const { withSharePreview } = await import(`data:text/javascript;base64,${Buffer.from(previewBundle.outputFiles[0].text).toString("base64")}`);
for (const host of ["tinydel.0040444.xyz", "tinydel.004044.xyz"]) {
  const url = new URL(`https://${host}/?city=pune&via=copy#note=private`);
  const shell = new Response("<!-- share-preview:start -->old<!-- share-preview:end -->", {
    headers: { "Content-Type": "text/html" },
  });
  const html = await (await withSharePreview(url, shell, false)).text();
  const canonical = "https://tinydel.0040444.xyz/?city=pune";
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`));
  assert.ok(html.includes(`<meta property="og:url" content="${canonical}">`));
  assert.ok(!html.includes("via=copy") && !html.includes("note=private"));
}

const formUrl = "https://tinydel.0040444.xyz/api/contact";
const formOrigin = new URL(formUrl).origin;
const draft = { from: "rider@example.com", subject: "Metro platform", message: "Please check the station pin." };
const sendForm = (fields, origin = formOrigin) => new Request(formUrl, {
  method: "POST",
  headers: { Origin: origin, "Content-Type": "application/json" },
  body: JSON.stringify(fields),
});
const mail = [];
const contactEnv = {
  CONTACT_FROM: "contact@example.com",
  CONTACT_TO: "inbox@example.com",
  CONTACT_LIMIT: { limit: async () => ({ success: true }) },
  CONTACT_MAIL: { send: async (message) => mail.push(message) },
};
assert.deepEqual(await (await contact(new Request(formUrl), {})).json(), { available: false });
assert.equal((await contact(sendForm(draft), {})).status, 503);
assert.equal((await contact(sendForm(draft, "https://another.example"), contactEnv)).status, 403);
assert.equal((await contact(sendForm({ ...draft, subject: "one\ntwo" }), contactEnv)).status, 400);
assert.equal((await contact(sendForm(draft), {
  ...contactEnv,
  CONTACT_LIMIT: { limit: async () => ({ success: false }) },
})).status, 429);
assert.equal((await contact(sendForm(draft), contactEnv)).status, 200);
assert.deepEqual(mail, [{ from: "contact@example.com", to: "inbox@example.com", replyTo: draft.from, subject: draft.subject, text: draft.message }]);

const shareBundle = await build({ entryPoints: ["worker/shareEvents.ts"], bundle: true, write: false, format: "esm" });
const { shareEvents } = await import(`data:text/javascript;base64,${Buffer.from(shareBundle.outputFiles[0].text).toString("base64")}`);
const shares = [];
const shareEnv = {
  SHARE_LIMIT: { limit: async () => ({ success: true }) },
  SHARE_EVENTS: { writeDataPoint: (event) => shares.push(event) },
};
const shareRequest = (body, origin = formOrigin) => new Request(`${formOrigin}/api/share-events`, {
  method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.1" },
  body: JSON.stringify(body),
});
assert.equal((await shareEvents(shareRequest({ city: "mumbai", channel: "x", event: "action", note: "private" }), shareEnv)).status, 204);
assert.equal((await shareEvents(shareRequest({ city: "mumbai", channel: "x", event: "open" }), shareEnv)).status, 204);
assert.equal((await shareEvents(shareRequest({ city: "mumbai", channel: "invalid", event: "open" }), shareEnv)).status, 400);
assert.equal((await shareEvents(shareRequest({ city: "mumbai", channel: "x", event: "open" }, "https://example.test"), shareEnv)).status, 403);
assert.equal((await shareEvents(shareRequest({ city: "mumbai", channel: "x", event: "action", note: "w".repeat(256) }), shareEnv)).status, 413);
assert.deepEqual(shares, [
  { indexes: ["mumbai"], blobs: ["tinydel.0040444.xyz", "mumbai", "x", "action"] },
  { indexes: ["mumbai"], blobs: ["tinydel.0040444.xyz", "mumbai", "x", "open"] },
]);

const result = await build({
  entryPoints: ["worker/index.ts"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "browser",
  target: "es2022",
});
const compiled = result.outputFiles[0].text;
const loadModule = (suffix) => import(
  `data:text/javascript;base64,${Buffer.from(compiled + "\n//" + suffix).toString("base64")}`
);
const load = async (suffix) => (await loadModule(suffix)).default;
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
assert.equal(requests, 0, "Transit and legacy reads must not refresh flights");
const data = await results[0].json();
assert.equal(data.source, "awaiting");
assert.equal(data.aircraft.length, 0);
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
assert.equal(requests, 0, "Query strings must not start a flight refresh");
const { FlightSnapshot } = await loadModule("shared-flight-snapshot");
const stored = new Map();
const flightCache = new FlightSnapshot({ storage: {
  get: async (key) => stored.get(key),
  put: async (key, value) => { stored.set(key, value); },
} }, {});
const flightEnv = { FLIGHT_SNAPSHOT: { getByName: () => ({ fetch: (url) => flightCache.fetch(new Request(url)) }) } };
const delhiUrl = "https://example.test/api/flights?city=delhi";
const realNow = Date.now;
let now = realNow();
Date.now = () => now;
try {
  const shared = await Promise.all([worker.fetch(new Request(delhiUrl), flightEnv, context),
    worker.fetch(new Request(delhiUrl.replace("example.test", "second.test")), flightEnv, context)]);
  assert.equal(requests, 1, "Both hosts share one upstream poll");
  const first = await shared[0].json();
  assert.deepEqual(first, await shared[1].json());
  assert.equal(first.refreshAt, now + 60_000);
  assert.equal(first.aircraft.length, 1);
  assert.equal(first.aircraft[0].altitude, 304.8);
  const report = first.aircraft[0];
  assert.ok(predictedFlightDistance(report, now + 55_000) > predictedFlightDistance(report, now + 30_000), "Airborne motion continues between snapshots");
  assert.equal(predictedFlightDistance(report, now + 90_000), predictedFlightDistance(report, now + 70_000), "Predicted travel has a finite horizon");
  const grounded = { ...report, onGround: true };
  assert.equal(predictedFlightDistance(grounded, now + 12_000), predictedFlightDistance(grounded, now + 55_000), "Ground motion settles quickly");
  now += 59_500;
  entries.clear();
  const late = await (await worker.fetch(new Request(delhiUrl), flightEnv, context)).json();
  assert.equal(late.source, "stale");
  assert.equal(late.aircraft.length, 1);
  assert.equal(requests, 1, "A client before the 60-second boundary reuses the same snapshot");
  now += 501;
  entries.clear();
  await worker.fetch(new Request("https://example.test/api/live"), flightEnv, context);
  assert.equal(requests, 1, "An expired snapshot remains read-only for transit requests");
  await worker.fetch(new Request(delhiUrl), flightEnv, context);
  assert.equal(requests, 2, "An active viewer refreshes the snapshot after 60 seconds");
} finally { Date.now = realNow; }
entries.clear();
const mumbaiUpstream = [];
globalThis.fetch = async (url) => {
  mumbaiUpstream.push(url);
  return Response.json({ ac: [
    { hex: "live", lat: 19.09, lon: 72.86, seen_pos: 1, alt_baro: 2000, flight: "IGO406" },
    { hex: "pune", lat: 18.58, lon: 73.92, seen_pos: 1, alt_baro: 2000, flight: "IGO952" },
    { hex: "stale", lat: 19.07, lon: 72.88, seen_pos: 70 },
  ] });
};
const mumbaiWorker = await load("mumbai-flights");
const mumbaiUrl = "https://example.test/api/flights?city=mumbai";
const mumbaiResponse = await mumbaiWorker.fetch(new Request(mumbaiUrl), {}, context);
const mumbaiData = await mumbaiResponse.json();
assert.deepEqual(mumbaiData.aircraft.map((plane) => plane.callsign), ["IGO406"]);
const puneResponse = await mumbaiWorker.fetch(new Request("https://second.test/api/flights?city=pune"), {}, context);
const puneData = await puneResponse.json();
assert.deepEqual(puneData.aircraft.map((plane) => plane.callsign), ["IGO952"]);
assert.equal(puneData.refreshAt, mumbaiData.refreshAt);
assert.equal(puneData.coverageRegion, "mumbai-pune");
assert.equal(mumbaiUpstream.length, 1);
assert.match(mumbaiUpstream[0], /\/18\.8350\/73\.3930\/73$/);
assert.equal((await mumbaiWorker.fetch(new Request("https://example.test/api/flights?city=hyderabad"), {}, context)).status, 400);
const [igi, ...ncrAirports] = delhiAirports;
for (const airport of ncrAirports) {
  assert.ok(Math.hypot((airport.lon - igi.lon) * 98, (airport.lat - igi.lat) * 111) < 80,
    `${airport.code} is within the existing 80 km Delhi feed`);
}
const keyedRequests = [];
globalThis.fetch = async (url, options) => {
  keyedRequests.push([url, options.headers["X-Api-Key"]]);
  return Response.json({ ac: [{ hex: "live", lat: 19.09, lon: 72.86, seen_pos: 1, alt_baro: 2000, flight: "IGO406" }] });
};
const keyedMumbai = await mumbaiWorker.fetch(new Request(mumbaiUrl), { MUMBAI_FLYITALY_ADSB_API_KEY: "test-mumbai" }, context);
assert.equal((await keyedMumbai.json()).flightProvider, "FlyItalyADSB");
assert.deepEqual(keyedRequests, [["https://api.flyitalyadsb.com/v2/lat/18.835/lon/73.393/dist/135", "test-mumbai"]]);
await Promise.all(pending);
entries.clear();
const delhiWithMumbaiKey = await (await load("delhi-with-mumbai-key")).fetch(new Request(delhiUrl),
  { MUMBAI_FLYITALY_ADSB_API_KEY: "test-mumbai" }, context);
assert.equal((await delhiWithMumbaiKey.json()).flightProvider, "adsb.lol");
assert.equal(keyedRequests.at(-1)[1], undefined);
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
assert.equal(fallbackData.source, "awaiting");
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
          trainNumber: "12002",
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
assert.equal(live.rail.services.find((service) => service.station === "NDLS").trainNumber, "12002");
assert.equal(
  live.rail.services.find((service) => service.station === "DLI").status,
  "scheduled",
);
console.log(
  "Phase 3 checks passed: protobuf, stale bus filtering, rail delays, and station fallback.",
);
