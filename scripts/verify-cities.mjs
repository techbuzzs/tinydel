import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
assert.ok(origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const names = { delhi: "Delhi NCR", mumbai: "Mumbai", pune: "Pune", bengaluru: "Bengaluru", hyderabad: "Hyderabad" };
const output = "docs/verification";
await mkdir(output, { recursive: true });

async function checkMap(page, city) {
  const label = names[city] + " in Miniature";
  const mark = city === "delhi" ? "tinydel:opening-map" : `miniature:${city}:opening-map`;
  await page.getByRole("heading", { name: label, exact: true }).waitFor({ timeout: 45000 });
  await page.waitForFunction((name) => performance.getEntriesByName(name).length, mark, { timeout: 60000 });
  assert.equal(await page.title(), label);
  assert.equal(await page.locator('link[rel="icon"]').getAttribute("href"), `/cities/icons/${city}.svg`);
  assert.equal(await page.locator("img.city-brand-icon").getAttribute("src"), `/cities/icons/${city}.svg`);
  return page.evaluate((name) => performance.getEntriesByName(name).at(-1).startTime, mark);
}

async function postcard(page, city) {
  await page.getByRole("button", { name: /^Share(?: view)?$/ }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG postcard" }).click();
  const download = await downloading;
  assert.equal(download.suggestedFilename(), `${city}-in-miniature-postcard.png`);
  const image = await readFile(await download.path());
  assert.equal(image.subarray(1, 4).toString(), "PNG");
  assert.ok(image.readUInt32BE(16) >= 320 && image.readUInt32BE(20) >= 300);
}

const results = [];
try {
  for (const origin of origins) {
    const host = new URL(origin).hostname;
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true,
      deviceScaleFactor: 1, hasTouch: true, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    await page.addInitScript(() => localStorage.setItem("tinydel:map-downloads", "manual"));
    const requested = [];
    context.on("request", (request) => requested.push(new URL(request.url()).pathname));
    assert.equal((await page.goto(`${origin}/?city=pune`, { waitUntil: "domcontentloaded" }))?.status(), 200);
    const manualMs = await checkMap(page, "pune");
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 30000 });
    assert.ok(requested.includes("/cities/pune/starter-v1.json"));
    assert.deepEqual(requested.filter((path) => /\/tiles\/|\/data\/|\/assets\/(?:HudOverlay|three-)|\/cities\/(?!icons|pune)/.test(path)), []);
    assert.ok(!requested.includes("/cities/pune/detail-v1.json"));
    const picker = page.getByRole("button", { name: "Change city" });
    await picker.click();
    assert.ok(await page.getByRole("radio", { name: "On demand" }).isChecked());
    await page.screenshot({ path: `${output}/${host}-city-picker-mobile.png` });
    await page.getByRole("button", { name: "Download map detail" }).click();
    await page.getByRole("button", { name: "Saved for offline use" }).waitFor();
    assert.ok(requested.includes("/cities/pune/detail-v1.json"));
    await picker.click();
    await postcard(page, "pune");
    await page.getByRole("textbox", { name: "Share note" }).fill("Pune in miniature");
    await page.getByRole("button", { name: "Copy view link" }).click();
    const link = new URL(page.url());
    const shared = new URLSearchParams(link.hash.slice(1));
    assert.equal(link.searchParams.get("city"), "pune");
    assert.equal(shared.get("note"), "Pune in miniature");
    assert.match(shared.get("v"), /^73\.\d+,18\.\d+,\d+\.\d+$/);
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await checkMap(page, "pune");
    await picker.click();
    await page.getByRole("button", { name: "Saved for offline use" }).waitFor();
    await context.setOffline(false);

    for (const city of ["mumbai", "bengaluru", "hyderabad", "delhi"]) {
      await page.getByRole("button", { name: new RegExp(`^${names[city]}`) }).click();
      await checkMap(page, city);
      await postcard(page, city);
      await page.keyboard.press("Escape");
      if (city !== "delhi") await picker.click();
    }
    const timetable = await context.request.get(`${origin}/data/timetables.json`);
    const bus = (await timetable.json()).feeds.find((feed) => feed.mode === "bus");
    assert.equal(Object.keys(bus.stops).length, 6664);
    await page.clock.setFixedTime(new Date("2026-12-06T13:30:00+05:30"));
    await page.getByLabel("Search Delhi").fill(bus.stops["367"].code);
    await page.getByRole("button", { name: /Super Bazar.*6CC9EDE3/ }).click();
    const board = page.getByRole("region", { name: "Next departures", exact: true });
    await board.getByText("Scheduled", { exact: true }).first().waitFor();
    await context.close();

    const automatic = await browser.newContext({ viewport: { width: 1360, height: 840 } });
    const desktop = await automatic.newPage();
    await desktop.addInitScript(() => localStorage.setItem("tinydel:map-downloads:mumbai", "automatic"));
    assert.equal((await desktop.goto(`${origin}/?city=mumbai`, { waitUntil: "domcontentloaded" }))?.status(), 200);
    const automaticMs = await checkMap(desktop, "mumbai");
    await desktop.waitForFunction(() => performance.getEntriesByName(`${location.origin}/cities/mumbai/detail-v1.json`).length);
    const detailMs = await desktop.evaluate(() => performance.getEntriesByName(`${location.origin}/cities/mumbai/detail-v1.json`)[0].startTime);
    assert.ok(detailMs > automaticMs + 500);
    await desktop.getByRole("button", { name: "Change city" }).click();
    assert.ok(await desktop.getByRole("radio", { name: "After the map opens" }).isChecked());
    await desktop.getByRole("button", { name: "Saved for offline use" }).waitFor();
    await desktop.getByRole("button", { name: "Change city" }).click();
    await desktop.screenshot({ path: `${output}/${host}-city-overview-desktop.png` });
    const live = await automatic.request.get(`${origin}/api/live`, { timeout: 20000 });
    const https = new URL(origin).protocol === "https:";
    if (https) {
      assert.equal(live.status(), 200);
      const contact = await automatic.request.get(`${origin}/api/contact`);
      assert.deepEqual(await contact.json(), { available: true });
    }
    results.push({ origin, coldPuneMapMs: Math.round(manualMs), coldMumbaiMapMs: Math.round(automaticMs),
      mumbaiDetailAfterMapMs: Math.round(detailMs - automaticMs), manualNoExtraGeography: true,
      offlineReload: true, cityTitlesIconsAndPostcards: Object.keys(names), shareLink: link.href,
      delhiScheduledBusStops: Object.keys(bus.stops).length, liveApi: live.status() });
    console.log(JSON.stringify(results.at(-1)));
    await automatic.close();
  }
  await writeFile(`${output}/city-switcher-${origins.every((origin) => origin.startsWith("https:")) ? "production" : "local"}.json`,
    JSON.stringify(results, null, 2) + "\n");
} finally {
  await browser.close();
}
