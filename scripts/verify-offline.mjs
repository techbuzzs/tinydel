import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext();
const page = await context.newPage();
await page.route("https://stats.004044.xyz/**", (route) =>
  route.fulfill({ status: 204 }),
);
await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5175/", { waitUntil: "networkidle" });
await page.evaluate(() => navigator.serviceWorker.ready);
await page.waitForFunction(() => !!navigator.serviceWorker.controller);
const manifest = await page.evaluate(
  async () => await (await fetch("/manifest.webmanifest")).json(),
);
assert.equal(manifest.name, "Delhi NCR in Miniature");
const starter = await page.evaluate(async () => (await (await fetch("/tiles/starter.json")).json()));
await page.waitForFunction(async (ids) => {
  const found = await Promise.all(ids.map((id) => caches.match(`/tiles/${id}.json`, { ignoreSearch: true })));
  return found.every(Boolean);
}, starter, { timeout: 90000 });
await page.getByRole("button", { name: "Change city" }).click();
await page.getByRole("button", { name: "Saved for offline use" }).waitFor({ timeout: 90000 });
await context.setOffline(true);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector("canvas");
const tiles = await page.evaluate(
  async () => await (await fetch("/tiles/starter.json")).json(),
);
assert.ok(tiles.length > 0);
const tile = await page.evaluate(async (id) => {
  const response = await fetch(`/tiles/${id}.json`);
  return response.ok ? response.json() : null;
}, tiles[0]);
assert.equal(tile?.id, tiles[0]);
assert.ok(tile.buildings.length > 0);
await page.getByLabel("Search Delhi").fill("Rajiv");
await page
  .getByRole("button", { name: /Rajiv Chowk/ })
  .first()
  .waitFor();
await page
  .getByRole("button", { name: /Rajiv Chowk/ })
  .first()
  .click();
await page.getByLabel("Search Delhi").fill("Lajpat Nagar");
await page
  .getByRole("button", { name: /Lajpat Nagar/ })
  .first()
  .waitFor();
const places = await page.evaluate(
  async () => await (await fetch("/data/ncr-places.json")).json(),
);
assert.ok(places.places.length > 1000);
await writeFile(
  "docs/verification/offline.json",
  JSON.stringify(
    {
      serviceWorker: true,
      offlineReload: true,
      starterTiles: tiles.length,
      stationSearch: true,
      gazetteerPlaces: places.places.length,
      manifestIcons: manifest.icons.length,
    },
    null,
    2,
  ),
);
await browser.close();
console.log(
  "Production offline reload, starter tiles, station search and manifest passed.",
);
