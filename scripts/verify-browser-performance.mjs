import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const [phase, ...origins] = process.argv.slice(2);
assert.ok(["before", "after", "offline"].includes(phase) && origins.length && process.env.CHROMIUM_PATH,
  "Set CHROMIUM_PATH and pass before, after, or offline, followed by the site origins.");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const results = [];
const label = process.env.TINYDEL_VERIFICATION_LABEL || "";
assert.match(label, /^[a-z0-9-]*$/);
const previewKey = process.env.TINYDEL_PREVIEW_KEY_FILE
  ? (await readFile(process.env.TINYDEL_PREVIEW_KEY_FILE, "utf8")).trim()
  : undefined;

async function openMap(page, origin) {
  const response = await page.goto(origin, { waitUntil: "commit", timeout: 90000 });
  assert.equal(response?.status(), 200);
  await page.waitForFunction(() => {
    const status = document.querySelector(".status")?.textContent;
    return Number(status?.match(/(\d+) tiles/)?.[1]) >= 4;
  }, undefined, { timeout: 90000 });
}

async function measure(page) {
  return page.evaluate(async () => {
    const firstFourTilesMs = Math.round(performance.now());
    const frames = [];
    let previous = await new Promise(requestAnimationFrame);
    for (let i = 0; i < 25; i++) {
      const current = await new Promise(requestAnimationFrame);
      frames.push(current - previous);
      previous = current;
    }
    frames.sort((a, b) => a - b);
    const canvas = document.querySelector("canvas");
    const resources = performance.getEntriesByType("resource");
    return {
      firstFourTilesMs,
      medianFrameMs: Math.round(frames[12]),
      canvasPixels: canvas.width * canvas.height,
      starterRequested: resources.some((entry) => new URL(entry.name).pathname === "/tiles/starter.json"),
      appAsset: new URL(document.querySelector('script[type="module"][src*="/assets/index-"]').src).pathname,
    };
  });
}

async function checkOffline(page, context, origin) {
  const tile = "/tiles/-2_0.json";
  assert.equal((await page.goto(origin, { waitUntil: "commit", timeout: 90000 }))?.status(), 200);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 90000 });
  const starter = await page.evaluate(async () => (await (await fetch("/tiles/starter.json")).json()));
  await page.waitForFunction(async (ids) => {
    const stored = await Promise.all(ids.map((id) => caches.match(`/tiles/${id}.json`, { ignoreSearch: true })));
    return stored.every(Boolean);
  }, starter, { timeout: 90000 });
  const cache = await page.evaluate(async (visitedTile) => {
    const cached = async (path) => Boolean(await caches.match(path, { ignoreSearch: true }));
    const starter = await (await fetch("/tiles/starter.json")).json();
    const starterResults = await Promise.all(starter.map((id) => cached(`/tiles/${id}.json`)));
    // This tile is outside the precache. Fetch it through the installed worker.
    const visited = await fetch(visitedTile);
    await visited.arrayBuffer();
    return {
      starterTiles: starterResults.filter(Boolean).length,
      visitedTileFetched: visited.ok,
      starterManifest: starter,
    };
  }, tile);
  assert.equal(cache.starterTiles, 9);
  assert.ok(!cache.starterManifest.includes("-2_0"));
  assert.ok(cache.visitedTileFetched);
  await page.waitForFunction(async (path) =>
    Boolean(await caches.match(path, { ignoreVary: true })),
    tile, { timeout: 45000 });

  const search = page.getByLabel("Search Delhi");
  const board = page.getByRole("region", { name: "Next departures", exact: true });
  async function checkDeparture() {
    await search.fill("6CC9EDE3");
    await page.getByRole("button", { name: /Super Bazar/ }).waitFor();
    await search.press("Enter");
    await board.getByText("Scheduled", { exact: true }).first().waitFor();
  }
  await checkDeparture();
  const schedule = "/data/schedule/bus-0734c69e546b83ccf384.json";
  await page.waitForFunction(async (path) =>
    Boolean(await caches.match(path, { ignoreVary: true })), schedule);
  await context.setOffline(true);
  await openMap(page, origin);
  const offline = await page.evaluate(async ([visitedTile, schedulePath]) => {
    const [tileResponse, scheduleResponse] = await Promise.all([fetch(visitedTile), fetch(schedulePath)]);
    return { visitedTile: tileResponse.ok, boardShard: scheduleResponse.ok };
  }, [tile, schedule]);
  assert.ok(offline.visitedTile && offline.boardShard);
  await checkDeparture();
  return { starterTiles: cache.starterTiles, ...offline, scheduledBoard: true };
}

try {
  for (const origin of origins) {
    if (phase === "offline") {
      const context = await browser.newContext({
        viewport: { width: 760, height: 540 },
        httpCredentials: previewKey ? {
          username: "tinydel", password: previewKey, origin: new URL(origin).origin,
        } : undefined,
      });
      try {
        const api = [];
        if (process.env.TINYDEL_VERIFY_HOSTING) {
          for (const path of ["/api/live", "/api/telemetry"]) {
            const response = await context.request.get(new URL(path, origin).href);
            assert.equal(response.status(), 200);
            assert.equal(response.headers()["x-tinydel-hosting"], process.env.TINYDEL_VERIFY_HOSTING);
            const live = await response.json();
            assert.ok(Number.isFinite(live.generatedAt) && Array.isArray(live.aircraft));
            assert.ok(Array.isArray(live.departureUpdates) && live.buses && live.rail);
            api.push({ path, status: response.status(), source: live.source, departureUpdates: live.departureUpdates.length });
            console.log(JSON.stringify({ origin, path, source: live.source, departureUpdates: live.departureUpdates.length }));
          }
        }
        const offline = await checkOffline(await context.newPage(), context, origin);
        results.push(api.length ? { origin, api, ...offline } : { origin, ...offline });
        console.log(JSON.stringify({ origin, offline }));
      } finally {
        await context.close();
      }
      continue;
    }
    const settings = { viewport: { width: 1000, height: 720 }, deviceScaleFactor: 2 };
    const cold = await browser.newContext({ ...settings, serviceWorkers: "block" });
    const page = await cold.newPage();
    await openMap(page, origin);
    const browserTiming = await measure(page);
    await cold.close();
    console.log(JSON.stringify({ phase, origin, ...browserTiming }));
    if (phase === "after") {
      assert.equal(browserTiming.starterRequested, false);
    }
    results.push({ origin, ...browserTiming });
  }
  await mkdir("docs/verification", { recursive: true });
  await writeFile(`docs/verification/browser-performance-${phase}${label && "-" + label}.json`, JSON.stringify(results, null, 2) + "\n");
} finally {
  await browser.close();
}
