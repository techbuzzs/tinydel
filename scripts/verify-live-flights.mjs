import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const [city, ...origins] = process.argv.slice(2);
assert.ok(["mumbai", "delhi"].includes(city) && origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const results = [];
const apiPath = `/api/flights?city=${city}`;

try {
  for (const origin of origins) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 840 } });
    const requests = [];
    let latest;
    page.on("request", (request) => { if (request.url() === origin + apiPath) requests.push(request); });
    page.on("response", async (response) => {
      if (response.ok() && response.url() === origin + apiPath) latest = await response.json().catch(() => latest);
    });
    assert.equal((await page.goto(origin + (city === "mumbai" ? "/?city=mumbai" : "/")))?.status(), 200);
    const openMap = city === "mumbai" ? "miniature:mumbai:opening-map" : "tinydel:opening-map";
    await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, openMap, { timeout: 60000 });
    if (city === "mumbai") {
      await page.getByRole("button", { name: "Explore in 3D" }).click();
      await page.getByRole("region", { name: "Mumbai 3D layers" }).waitFor();
    }
    await page.waitForTimeout(1800);
    assert.equal(requests.length, 0, "Opening either map does not request aircraft");
    const open = page.waitForResponse((response) => response.ok() && response.url() === origin + apiPath);
    await page.getByRole("button", { name: city === "mumbai" ? "Flights" : "Flight details", exact: true }).click();
    latest = await (await open).json();
    assert.ok(Number.isFinite(latest.refreshAt) && latest.refreshAt - Date.now() <= 60000);
    if (city === "mumbai" && latest.aircraft.length) await page.getByRole("combobox", { name: "Live Mumbai aircraft" }).waitFor();
    const panel = page.getByRole(city === "mumbai" ? "region" : "dialog", { name: city === "mumbai" ? "Mumbai 3D layers" : "Flight details" });
    const credit = page.getByRole("link", { name: "FlyItalyADSB · CC BY-SA 4.0" });
    if (latest.flightProvider === "FlyItalyADSB") assert.equal(await credit.getAttribute("href"), "https://flyitalyadsb.com/");
    if (city === "mumbai") await panel.getByRole("status").waitFor();
    else await panel.getByText(/estim|aircraft|fresh|unavailable|live/i).first().waitFor();
    assert.ok(["live", "stale", "awaiting", "unavailable"].includes(latest.source));
    const now = Date.now();
    const freshestSeconds = latest.aircraft.length ? Math.floor((now - Math.max(...latest.aircraft.map((plane) => plane.observedAt))) / 1000) : null;
    if (latest.source === "live") assert.ok(freshestSeconds !== null && freshestSeconds >= -1 && freshestSeconds < 60,
      "The public browser received a flight report under one minute old");
    const host = new URL(origin).hostname;
    await page.screenshot({ path: `docs/verification/${host}-${city}-flyitaly.png` });
    if (city === "mumbai") await page.getByRole("button", { name: "Landmarks" }).click();
    else await panel.getByRole("button", { name: "Close dialog" }).click();
    const afterClose = requests.length;
    await page.waitForTimeout(Math.max(2500, latest.refreshAt - Date.now() + 1600));
    assert.equal(requests.length, afterClose, "Leaving the aircraft view stops scheduled flight requests");
    results.push({ origin, city, provider: latest.flightProvider, status: latest.source, aircraft: latest.aircraft.length,
      freshestSeconds, idleFlightRequests: 0, refreshStopsOnExit: true });
    console.log(JSON.stringify(results.at(-1)));
    await page.close();
  }
  await writeFile(`docs/verification/${city}-flyitaly-production.json`, JSON.stringify(results, null, 2) + "\n");
} finally { await browser.close(); }
