import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const [phase, ...origins] = process.argv.slice(2);
assert.ok(["before", "after", "cloudflare", "profile", "batched", "stalled"].includes(phase) && origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const results = [];
const failures = [];
const offlineReloads = new Set();
const edge = ["cloudflare", "profile", "batched"].includes(phase);
const visits = edge ? [...origins, ...origins, ...origins] : origins;
try {
  for (const origin of visits) {
    const context = await browser.newContext({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    const errors = [];
    const offlineRequests = [];
    context.on("request", (request) => {
      if (request.serviceWorker() && new URL(request.url()).origin === new URL(origin).origin) {
        offlineRequests.push(request);
      }
    });
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) => {
      if (new URL(request.url()).origin === new URL(origin).origin) {
        errors.push(`${new URL(request.url()).pathname} ${request.failure()?.errorText}`);
      }
    });
    try {
      let stalledUntil = 0;
      let stalled = false;
      let tileReleased;
      if (phase === "stalled") {
        let markRelease;
        tileReleased = new Promise((resolve) => { markRelease = resolve; });
        await page.route("**/tiles/-1_-1.json", async (route) => {
          if (!stalled) {
            stalled = true;
            await new Promise((resolve) => setTimeout(resolve, 8000));
            stalledUntil = Date.now();
            markRelease();
          }
          await route.continue();
        });
      }
      await context.addInitScript(() => {
        window.startupRequests = [];
        const fetch = window.fetch;
        window.fetch = (...args) => {
          const input = args[0];
          const url = new URL(input instanceof Request ? input.url : input, location.href);
          if (url.origin === location.origin) {
            window.startupRequests.push({ path: url.pathname, at: Math.round(performance.now()) });
          }
          return fetch(...args);
        };
        const workers = navigator.serviceWorker;
        const register = workers.register.bind(workers);
        workers.register = (...args) => {
          window.startupRequests.push({ path: "/sw.js", at: Math.round(performance.now()) });
          return register(...args);
        };
      });
      const navigation = await page.goto(origin, { waitUntil: "commit", timeout: 90000 });
      assert.equal(navigation?.status(), 200);
      if (edge && new URL(origin).protocol === "https:") {
        assert.equal(navigation.headers()["x-tinydel-hosting"], "workers-assets");
      }
      await page.waitForFunction(() => {
        const text = document.querySelector(".status")?.textContent ?? "";
        return Number(text.match(/(\d+) tiles/)?.[1]) >= 4;
      }, undefined, { timeout: 90000 });
      const firstFourReportedMs = await page.evaluate(() => Math.round(performance.now()));
      await page.waitForFunction(() =>
        window.startupRequests.some((request) => request.path === "/sw.js"),
        undefined, { timeout: 90000 });
      const result = await page.evaluate(({ origin, firstFourReportedMs }) => {
        const mark = performance.getEntriesByName("tinydel:opening-map")[0];
        const at = Math.round(mark?.startTime ?? firstFourReportedMs);
        const requests = window.startupRequests.filter((request) => request.at < at);
        return {
          origin,
          appAsset: new URL(document.querySelector('script[type="module"][src*="/assets/index-"]').src).pathname,
          firstFourReportedMs,
          openingMapMs: mark ? at : null,
          offlineRegistrationMs: window.startupRequests.find((request) => request.path === "/sw.js").at,
          preOpeningRequests: requests.map((request) => request.path),
        };
      }, { origin, firstFourReportedMs });
      if (phase === "profile" || phase === "batched") {
        result.timing = await page.evaluate(() => ({
          navigation: performance.getEntriesByType("navigation").map(({ domainLookupStart, domainLookupEnd,
            connectStart, connectEnd, responseStart, responseEnd, domInteractive, nextHopProtocol }) =>
            ({ domainLookupStart, domainLookupEnd, connectStart, connectEnd, responseStart, responseEnd,
              domInteractive, nextHopProtocol }))[0],
          resources: performance.getEntriesByType("resource").filter((entry) =>
            entry.startTime <= performance.getEntriesByName("tinydel:opening-map")[0]?.startTime)
            .map(({ name, startTime, responseStart, responseEnd, nextHopProtocol, transferSize, decodedBodySize }) => ({
              path: new URL(name).pathname, startTime, responseStart, responseEnd, nextHopProtocol, transferSize, decodedBodySize,
            })),
          marks: performance.getEntriesByType("mark").filter(({ name }) => name.startsWith("tinydel:"))
            .map(({ name, startTime }) => ({ name, startTime })),
        }));
      }
      if (phase !== "before") {
        assert.ok(result.openingMapMs && result.offlineRegistrationMs > result.openingMapMs);
        assert.ok(!result.preOpeningRequests.some((path) =>
          path === "/sw.js" || path === "/api/live" ||
          (path.startsWith("/data/") && path !== "/data/terrain.json")));
        assert.equal(result.preOpeningRequests.filter((path) =>
          /^\/tiles\/-?\d+_-?\d+\.json$/.test(path)).length, 4);
        await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller),
          undefined, { timeout: 90000 });
      }
      if (phase === "batched" || phase === "stalled") {
        const ids = await page.evaluate(async () => (await fetch("/tiles/starter.json")).json());
        await page.waitForFunction(async (tiles) => {
          const found = await Promise.all(tiles.map((id) => caches.match(`/tiles/${id}.json`)));
          return found.every(Boolean);
        }, ids, { timeout: 90000 });
      }
      if (edge || phase === "stalled") {
        const timeOrigin = await page.evaluate(() => performance.timeOrigin);
        const first = offlineRequests
          .map((request) => request.timing().startTime)
          .filter((time) => time >= timeOrigin)
          .sort((a, b) => a - b)[0];
        result.firstOfflineDownloadMs = Math.round(first - timeOrigin);
        assert.ok(result.firstOfflineDownloadMs > result.openingMapMs);
        if (phase === "stalled") {
          assert.ok(stalled);
          await tileReleased;
          assert.ok(timeOrigin + result.openingMapMs < stalledUntil);
          result.delayedTileReleasedMs = Math.round(stalledUntil - timeOrigin);
        }
        if (phase === "batched" || phase === "stalled") {
          const downloadGroups = [];
          for (const request of offlineRequests) {
            const number = Number(request.headers()["x-tinydel-offline-batch"]);
            if (!number || request.timing().startTime < timeOrigin) continue;
            const latest = downloadGroups.at(-1);
            if (latest?.number === number) latest.requests.push(request);
            else downloadGroups.push({ number, requests: [request] });
          }
          result.offlineBatches = downloadGroups.map(({ number, requests }) => {
            const timings = requests.map((request) => request.timing());
            return {
              number,
              files: new Set(requests.map((request) => request.url())).size,
              startedMs: Math.round(Math.min(...timings.map(({ startTime }) => startTime)) - timeOrigin),
              finishedMs: timings.every(({ responseEnd }) => responseEnd >= 0)
                ? Math.round(Math.max(...timings.map(({ startTime, responseEnd }) => startTime + responseEnd)) - timeOrigin)
                : null,
            };
          });
          assert.ok(result.offlineBatches.length);
          result.offlineBatches.forEach((batch, index) => {
            assert.ok(batch.files <= 3 && batch.startedMs > result.openingMapMs);
            const previousEnd = result.offlineBatches[index - 1]?.finishedMs;
            if (previousEnd != null) assert.ok(batch.startedMs >= previousEnd - 2);
          });
        }
      }
      if (phase !== "before" && !offlineReloads.has(origin)) {
        const search = page.getByLabel("Search Delhi");
        await search.fill("6CC9EDE3");
        await page.getByRole("button", { name: /Super Bazar/ }).waitFor();
        await context.setOffline(true);
        assert.equal((await page.reload({ waitUntil: "commit", timeout: 90000 }))?.status(), 200);
        await page.waitForFunction(() => performance.getEntriesByName("tinydel:opening-map").length > 0,
          undefined, { timeout: 90000 });
        const starterCount = await page.evaluate(async () => {
          const tiles = await (await fetch("/tiles/starter.json")).json();
          const cached = await Promise.all(tiles.map((id) =>
            caches.match(`/tiles/${id}.json`, { ignoreSearch: true })));
          return cached.filter(Boolean).length;
        });
        assert.equal(starterCount, 9);
        result.offlineStarterTiles = starterCount;
        offlineReloads.add(origin);
      }
      results.push(result);
      const { timing, ...metrics } = result;
      console.log(JSON.stringify(metrics));
    } catch (error) {
      failures.push(origin);
      console.error(origin, String(error), errors.slice(0, 15), await page.evaluate(() => ({
        status: document.querySelector(".status")?.textContent,
        mapRendered: Boolean(performance.getEntriesByName("tinydel:opening-map").length),
        requests: window.startupRequests?.slice(0, 20),
      })).catch(() => undefined));
    } finally {
      await context.close();
    }
  }
  const target = origins.every((origin) => new URL(origin).hostname === "127.0.0.1") ? "-local" : "";
  await writeFile(`docs/verification/startup-${phase}${target}.json`, JSON.stringify(results, null, 2) + "\n");
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
