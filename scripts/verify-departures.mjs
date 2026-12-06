import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

const bundle = await build({
  entryPoints: ["src/data/timetables.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  write: false,
});
const { scheduledDepartures } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
const time = Date.parse("2026-12-07T00:15:00+05:30");
const reference = {
  mode: "metro",
  source: "Test operator",
  stops: {
    S: {
      name: "Test stop",
      lon: 77.21,
      lat: 28.63,
      code: "S",
      times: [
        ["night", 88200],
        ["holiday", 88200],
        ["headway", 0],
      ],
    },
  },
  trips: {
    night: ["Yellow", "sun", "North"],
    holiday: ["Cancelled", "closed", "North"],
    headway: ["Blue", "mon", "East", [[0, 3600, 600, false]]],
  },
  services: {
    sun: { start: "2026-12-01", end: "2026-12-31", days: 64, exceptions: {} },
    closed: {
      start: "2026-12-01",
      end: "2026-12-31",
      days: 64,
      exceptions: { "2026-12-06": false },
    },
    mon: { days: 0, exceptions: { "2026-12-07": true } },
  },
};
const scheduledAt = Date.parse("2026-12-07T00:30:00+05:30");
const update = {
  mode: "metro",
  stopId: "S",
  tripId: "night",
  serviceDate: "2026-12-06",
  scheduledAt,
  expectedAt: scheduledAt + 300000,
  observedAt: time,
};
const rows = scheduledDepartures(reference, "S", time, [update]);
assert.deepEqual(
  rows.map((row) => row.status),
  ["Scheduled", "Live"],
);
assert.equal(rows[0].headway, 600);
assert.equal(rows[1].at, scheduledAt + 300000);
assert.equal(
  scheduledDepartures(reference, "S", time, [{ ...update, cancelled: true }])
    .length,
  1,
);
assert.equal(
  scheduledDepartures(reference, "S", time, [
    { ...update, observedAt: time - 180000 },
  ])[1].at,
  scheduledAt,
);

const now = Date.now();
const day = new Date(now + 19800000).toISOString().slice(0, 10);
const istMidnight = Date.parse(day + "T00:00:00+05:30");
const at =
  istMidnight + Math.ceil((now - istMidnight) / 60000) * 60000 + 300000;
const names = {
  bus: "Fixture Bus Stop",
  metro: "Fixture Metro Station",
  rrts: "Fixture Namo Bharat Station",
  rail: "Fixture Railway Station",
};
const feeds = Object.entries(names).map(([mode, name]) => ({
  mode,
  source: "Verification fixture",
  stops: {
    S: {
      name,
      lon: 77.21,
      lat: 28.63,
      code: "",
      times: [["T", (at - istMidnight) / 1000]],
    },
  },
  trips: { T: mode === "rail" ? ["Test rail", "daily", "Test terminal", null, "12002"] : ["Test " + mode, "daily", "Test terminal"] },
  services: { daily: { days: 0, exceptions: { [day]: true } } },
}));
const bus = feeds.find((feed) => feed.mode === "bus");
const busShard = "bus-00000000000000000001.json";
const busFragment = { times: { S: bus.stops.S.times }, trips: bus.trips };
delete bus.stops.S.times;
bus.stops.S.shard = busShard;
bus.trips = {};
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 1366, height: 900 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/live", (route) =>
    route.fulfill({
      json: {
        aircraft: [],
        source: "simulation",
        generatedAt: now,
        rail: {
          services: [{ status: "live", trainId: "fixture-run", trainNumber: "12001", station: "DLI", scheduledAt: at, delayMinutes: 8 }],
        },
        departureUpdates: [
          {
            mode: "bus",
            stopId: "S",
            tripId: "T",
            serviceDate: day,
            scheduledAt: at,
            expectedAt: at + 120000,
            observedAt: now,
          },
        ],
      },
    }),
  );
  await page.route("**/data/timetables.json", (route) =>
    route.fulfill({ json: { version: 1, feeds } }),
  );
  await page.route("**/data/schedule/" + busShard, (route) =>
    route.fulfill({ json: busFragment }),
  );
  await page.route("https://stats.004044.xyz/**", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5175/", {
    waitUntil: "domcontentloaded",
  });
  await page.locator("canvas").waitFor();
  await page.getByRole("button", { name: "What’s around here?" }).click();
  const board = page.getByRole("region", {
    name: "Next departures",
    exact: true,
  });
  for (const name of Object.values(names))
    await board.getByRole("heading", { name: new RegExp(name) }).waitFor();
  assert.equal(await board.getByText("Scheduled", { exact: true }).count(), 3);
  assert.equal(await board.getByRole("link", { name: "Train 12002 on eRail" }).getAttribute("href"), "https://erail.in/train-running-status/12002");
  await board.getByText("Live", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Close radius radar" }).click();
  for (const [mode, name] of Object.entries(names)) {
    await page.getByLabel("Search Delhi").fill(name);
    await page.getByLabel("Search Delhi").press("Enter");
    await board
      .getByText(mode === "bus" ? "Live" : "Scheduled", { exact: true })
      .waitFor();
    await page.getByRole("button", { name: "Close inspector" }).click();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Search Delhi").fill("NDLS");
  await page.getByLabel("Search Delhi").press("Enter");
  await board.getByText("Simulated", { exact: true }).first().waitFor();
  assert.equal(await board.getByRole("link", { name: /^Train \d{5} on eRail$/ }).count(), 0);
  assert.equal(
    await board.getByRole("link", { name: "Running status on eRail" }).getAttribute("href"),
    "https://erail.in/train-running-status",
  );
  assert.equal(
    await board.getByRole("link", { name: "Official NTES" }).getAttribute("href"),
    "https://enquiry.indianrail.gov.in/mntes/",
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.deepEqual(errors, []);
  await mkdir("docs/verification", { recursive: true });
  await page.screenshot({ path: "docs/verification/departures-mobile.png" });
  await page.getByRole("button", { name: "Close inspector" }).click();
  await page.getByLabel("Search Delhi").fill("Old Delhi Railway Station");
  await page.getByLabel("Search Delhi").press("Enter");
  await board.getByText("Live", { exact: true }).first().waitFor();
  assert.equal(await board.getByRole("link", { name: "Train 12001 on eRail" }).getAttribute("href"), "https://erail.in/train-running-status/12001");
  await page.getByRole("button", { name: "Close inspector" }).click();
  await page.getByRole("button", { name: "Railway details" }).click();
  const rail = page.getByRole("dialog", { name: "Railway details" });
  assert.equal(await rail.getByRole("link", { name: /Train 64433/ }).getAttribute("href"), "https://erail.in/train-enquiry/64433");
  await rail.getByLabel("Train number").fill("123");
  assert.equal(await rail.getByRole("link", { name: "Open train on eRail" }).count(), 0);
  await rail.getByLabel("Train number").fill("04001");
  assert.equal(await rail.getByRole("link", { name: "Open train on eRail" }).getAttribute("href"), "https://erail.in/train-running-status/04001");
  console.log(
    "Departures verified: four station modes, radius board, live/scheduled/simulated labels, service exceptions, overnight times, and mobile layout.",
  );
} finally {
  await browser.close();
}
