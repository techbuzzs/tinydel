import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
assert.ok(origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const directory = "docs/verification";
await mkdir(directory, { recursive: true });
const results = [];

try {
  for (const origin of origins) {
    const local = origin.startsWith("http:");
    const host = new URL(origin).hostname;
    const context = await browser.newContext({ viewport: { width: 1280, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    const requests = [];
    context.on("request", (request) => requests.push(request.url()));
    if (local) await context.route("**/api/flights?*", (route) => {
      const city = new URL(route.request().url()).searchParams.get("city");
      const [lat, lon] = city === "pune" ? [18.584, 73.92] : [28.17, 77.60];
      return route.fulfill({ json: { source: "live", flightProvider: "FlyItalyADSB", refreshAt: Date.now() + 60000,
        coverageRegion: city === "pune" ? "mumbai-pune" : "delhi-ncr",
        aircraft: [{ id: "fixture", callsign: "TEST323", lat, lon, altitude: 1800,
          speed: 95, heading: 90, observedAt: Date.now(), source: "FlyItalyADSB" }] } });
    });
    assert.equal((await page.goto(`${origin}/?city=pune`))?.status(), 200);
    await page.waitForFunction(() => performance.getEntriesByName("miniature:pune:opening-map").length > 0);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 35000 });
    const openingMs = await page.evaluate(() => performance.getEntriesByName("miniature:pune:opening-map")[0].startTime);
    assert.deepEqual(requests.filter((url) => /\/cities\/pune\/(?:detail|scene)|\/assets\/(?:RegionalCityEngine-|three-)|\/api\/flights/.test(url)), []);
    await page.getByRole("button", { name: "Explore in 3D" }).click();
    await page.getByLabel("Pune 3D map").waitFor({ timeout: 45000 });
    const layers = page.getByRole("region", { name: "Pune 3D layers" });
    await page.getByRole("button", { name: "Shaniwar Wada", exact: true }).click();
    await page.screenshot({ path: `${directory}/${host}-pune-shaniwar-wada.png` });
    await page.getByLabel("Search Pune", { exact: true }).fill("Swargate");
    await page.getByLabel("Pune search results").getByRole("button", { name: /Swargate.*Purple/ }).click();
    await page.getByRole("button", { name: "Nearby places" }).click();
    const radar = page.getByRole("region", { name: "Nearby Pune places" });
    await radar.getByRole("combobox", { name: "Pune radius" }).selectOption("500");
    await radar.getByRole("button", { name: /Swargate/ }).waitFor();
    await page.getByRole("button", { name: "Nearby places" }).click();
    await layers.getByRole("button", { name: "Metro" }).click();
    assert.equal(await page.getByLabel("Pune route").locator("option").count(), 3);
    await page.getByLabel("Pune route").selectOption({ label: "Purple Line · PCMC to Swargate" });
    await layers.getByText(/Underground alignment shown at surface/).waitFor();
    await layers.getByText(/Published service 06:00–23:00 IST/).waitFor();
    await page.getByLabel("Pune stop").selectOption({ label: "Swargate" });
    await page.screenshot({ path: `${directory}/${host}-pune-metro.png` });
    await layers.getByRole("button", { name: "Trains" }).click();
    assert.equal(await page.getByLabel("Pune route").locator("option").count(), 2);
    await page.getByLabel("Pune route").selectOption({ label: "Deccan Queen · 12128" });
    assert.equal(await layers.getByRole("link", { name: "12128 running status" }).getAttribute("href"), "https://erail.in/train-running-status/12128");
    assert.ok(requests.every((url) => !url.includes("/api/flights")));

    const flightResponse = page.waitForResponse((response) => response.url().endsWith("/api/flights?city=pune"));
    await layers.getByRole("button", { name: "Flights" }).click();
    const puneFlights = await (await flightResponse).json();
    assert.equal(puneFlights.coverageRegion, "mumbai-pune");
    assert.ok(Number.isFinite(puneFlights.refreshAt));
    if (puneFlights.aircraft.length) await page.getByLabel("Live Pune aircraft").waitFor();
    if (!local) {
      const mumbai = await context.request.get(`${origin}/api/flights?city=mumbai`);
      assert.equal(mumbai.status(), 200);
      const west = await mumbai.json();
      assert.equal(west.coverageRegion, "mumbai-pune");
      assert.equal(west.refreshAt, puneFlights.refreshAt);
    }
    await page.screenshot({ path: `${directory}/${host}-pune-flights.png` });
    await page.getByRole("button", { name: "Share view" }).click();
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("button", { name: "PNG postcard" }).click();
    const postcard = await downloadEvent;
    assert.equal(postcard.suggestedFilename(), "pune-in-miniature-postcard.png");
    assert.equal((await readFile(await postcard.path())).subarray(1, 4).toString(), "PNG");
    await context.setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: "Explore in 3D" }).click();
    await page.getByLabel("Pune 3D map").waitFor({ timeout: 20000 });
    await context.setOffline(false);

    await page.goto(origin);
    const airportData = await context.request.get(`${origin}/data/ncr-airports.json`);
    assert.equal(airportData.status(), 200);
    const airports = await airportData.json();
    assert.deepEqual([...new Set(airports.surfaces.map((surface) => surface.airport))].sort(), ["VIDD", "VIDX", "VIND"]);
    const delhiResponse = page.waitForResponse((response) => response.url().endsWith("/api/flights?city=delhi"));
    await page.getByRole("button", { name: "Flight details" }).click();
    const delhiFlights = await (await delhiResponse).json();
    assert.equal(delhiFlights.coverageRegion, "delhi-ncr");
    const before = requests.filter((url) => url.includes("/api/flights?city=delhi")).length;
    const selector = page.getByLabel("NCR airport");
    for (const code of ["HDO", "VIDD", "DXN"]) {
      await selector.selectOption(code);
      await page.getByRole("link", { name: "Airport information" }).waitFor();
    }
    if (local) await page.getByRole("button", { name: /TEST323/ }).waitFor();
    assert.equal(requests.filter((url) => url.includes("/api/flights?city=delhi")).length, before);
    await page.screenshot({ path: `${directory}/${host}-delhi-airport-selector.png` });
    await page.getByRole("button", { name: "View Noida International Airport (Jewar) on the map" }).click();
    await page.getByRole("heading", { name: "Noida International Airport (Jewar)", level: 3 }).waitFor();
    await context.close();
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.goto(`${origin}/?city=pune`);
    await phone.getByRole("button", { name: "Explore in 3D" }).click();
    await phone.getByLabel("Pune 3D map").waitFor({ timeout: 45000 });
    await phone.getByRole("button", { name: "Aga Khan Palace", exact: true }).click();
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await phone.screenshot({ path: `${directory}/${host}-pune-mobile.png` });
    await phone.close();
    results.push({ origin, puneOpeningMs: Math.round(openingMs), puneFlightState: puneFlights.source,
      puneAircraft: puneFlights.aircraft.length, metroCorridors: 3, railCorridors: 2, puneOffline3D: true,
      puneMobile3D: true, sharedMumbaiSnapshot: !local, delhiAirports: ["DEL", "HDO", "DXN", "VIDD"], airportChangesTriggeredNoFlightRequests: true });
    console.log(JSON.stringify(results.at(-1)));
  }
  await writeFile(`${directory}/pune-ncr-${origins[0].startsWith("http:") ? "local" : "production"}.json`, JSON.stringify(results, null, 2) + "\n");
} finally { await browser.close(); }
