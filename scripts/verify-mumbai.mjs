import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
assert.ok(origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const directory = "docs/verification";
await mkdir(directory, { recursive: true });
const evidence = [];
const scenePath = "/cities/mumbai/scene-v1.json";
const statisticsPath = "/api/share-events";
const timings = (page, name) => page.evaluate((mark) => performance.getEntriesByName(mark)[0]?.startTime, name);
const isOptional = (path) => /\/cities\/mumbai\/(?:detail|scene)|\/assets\/(?:three-|RegionalCityEngine-)|\/api\/flights/.test(path);

try {
  for (const origin of origins) {
    const host = new URL(origin).hostname;
    const local = origin.startsWith("http:");
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 840 },
      permissions: ["clipboard-read", "clipboard-write"] });
    const page = await desktop.newPage();
    const paths = [];
    const events = [];
    const responses = [];
    desktop.on("request", (request) => {
      const path = new URL(request.url()).pathname;
      paths.push(path);
      if (path === statisticsPath) events.push(request.postDataJSON());
    });
    desktop.on("response", (response) => {
      if (new URL(response.url()).pathname === statisticsPath) responses.push(response.status());
    });
    await desktop.route(/^https:\/\/(?:twitter\.com|www\.linkedin\.com|wa\.me|t\.me)\//, (route) => route.fulfill({ body: "Share intent verified" }));
    if (local) {
      await desktop.route("**/api/share-events", (route) => route.fulfill({ status: 204 }));
      await desktop.route("**/api/flights?city=mumbai", (route) => route.fulfill({ json: { source: "live", flightProvider: "FlyItalyADSB",
        aircraft: [{ id: "demo", lon: 72.86, lat: 19.08, heading: 90, altitude: 1200, speed: 110, observedAt: Date.now(), callsign: "TEST123", source: "FlyItalyADSB" }] } }));
    }

    assert.equal((await page.goto(`${origin}/?city=mumbai`))?.status(), 200);
    await page.waitForFunction(() => performance.getEntriesByName("miniature:mumbai:opening-map").length);
    const openingMs = await timings(page, "miniature:mumbai:opening-map");
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
    assert.deepEqual(paths.filter(isOptional), []);
    await page.getByRole("button", { name: "Change city" }).click();
    assert.ok(await page.getByRole("radio", { name: "On demand" }).isChecked());
    const requestCity = await page.getByRole("link", { name: "Request a city" }).getAttribute("href");
    const requestFeature = await page.getByRole("link", { name: "Request a feature" }).getAttribute("href");
    for (const [url, heading, subject] of [[requestCity, "Request a city", "City request"],
      [requestFeature, "Request a feature", "Feature request · Mumbai"]]) {
      const form = await desktop.newPage();
      assert.equal((await form.goto(new URL(url, origin).href))?.status(), 200);
      await form.getByRole("heading", { name: heading }).waitFor();
      assert.equal(await form.getByLabel("Subject").inputValue(), subject);
      assert.equal(await form.getByLabel("Message").inputValue(), "");
      await form.close();
    }
    await page.getByRole("button", { name: "Change city" }).click();
    assert.deepEqual(paths.filter(isOptional), []);
    await page.getByRole("button", { name: "Explore in 3D" }).click();
    await page.getByLabel("Mumbai 3D map").waitFor({ timeout: 45000 });
    await page.waitForFunction(() => performance.getEntriesByName("miniature:mumbai:3d-ready").length);
    const layers = page.getByRole("region", { name: "Mumbai 3D layers" });
    assert.ok(paths.includes(scenePath));
    assert.ok(!paths.includes("/api/flights"));

    await page.getByRole("button", { name: "Gateway of India", exact: true }).click();
    await page.screenshot({ path: `${directory}/${host}-mumbai-gateway.png` });
    await layers.getByRole("button", { name: "Metro" }).click();
    const routes = page.getByLabel("Mumbai route");
    assert.equal(await routes.locator("option").count(), 4);
    await page.getByLabel("Mumbai stop").selectOption({ label: "Versova" });
    await layers.getByText(/Simulated trains/).waitFor();
    await page.screenshot({ path: `${directory}/${host}-mumbai-metro.png` });
    await layers.getByRole("button", { name: "Trains" }).click();
    assert.equal(await routes.locator("option").count(), 3);
    await routes.selectOption({ label: "Western Line" });
    const flightPending = page.waitForResponse((response) => response.url().endsWith("/api/flights?city=mumbai"));
    await layers.getByRole("button", { name: "Flights" }).click();
    const flightData = await (await flightPending).json();
    if (local || process.env.REQUIRE_LIVE_MUMBAI === "1") assert.equal(flightData.source, "live", "Mumbai should have fresh ADS-B observations");
    if (process.env.REQUIRE_LIVE_MUMBAI === "1") assert.equal(flightData.flightProvider, "FlyItalyADSB");
    assert.ok(["live", "stale", "awaiting", "unavailable"].includes(flightData.source));
    assert.ok(flightData.aircraft.every((plane) => Math.abs(plane.lon - 72.8656) < 1 && Math.abs(plane.lat - 19.0896) < 1));
    if (flightData.source === "live") await page.getByLabel("Live Mumbai aircraft").waitFor({ timeout: 45000 });
    else await layers.getByRole("status").filter({ hasText: /unavailable|Awaiting|live/ }).waitFor();
    if (flightData.flightProvider === "FlyItalyADSB") {
      assert.equal(await layers.getByRole("link", { name: "FlyItalyADSB · CC BY-SA 4.0" }).getAttribute("href"), "https://flyitalyadsb.com/");
    }
    await page.screenshot({ path: `${directory}/${host}-mumbai-flights.png` });

    await page.getByRole("button", { name: "Share view" }).click();
    await page.getByLabel("Share note").fill("Gateway and the sea");
    const share = page.getByRole("dialog", { name: "Share this view" });
    const shareUrls = {};
    for (const [name, via] of [["X", "x"], ["LinkedIn", "linkedin"], ["WhatsApp", "whatsapp"], ["Telegram", "telegram"]]) {
      const link = share.getByRole("link", { name, exact: true });
      const target = new URL(await link.getAttribute("href"));
      const outbound = new URL(target.searchParams.get(via === "whatsapp" ? "text" : "url").split("\n").at(-1));
      assert.equal(outbound.searchParams.get("via"), via);
      assert.equal(outbound.searchParams.get("city"), "mumbai");
      assert.equal(new URLSearchParams(outbound.hash.slice(1)).get("scene"), "3d");
      shareUrls[via] = outbound.href;
      const popup = page.waitForEvent("popup");
      await link.click();
      await (await popup).close();
    }
    await share.getByRole("button", { name: "Copy view link" }).click();
    assert.equal(new URL(await page.evaluate(() => navigator.clipboard.readText())).searchParams.get("via"), "copy");
    const downloading = page.waitForEvent("download");
    await share.getByRole("button", { name: "PNG postcard" }).click();
    const download = await downloading;
    assert.equal(download.suggestedFilename(), "mumbai-in-miniature-postcard.png");
    assert.equal((await readFile(await download.path())).subarray(1, 4).toString(), "PNG");
    const arrival = await desktop.newPage();
    const opened = arrival.waitForResponse((response) => new URL(response.url()).pathname === statisticsPath);
    await arrival.goto(shareUrls.x);
    await arrival.getByRole("button", { name: "Open shared 3D view" }).waitFor();
    await opened;
    await arrival.reload();
    await arrival.getByRole("button", { name: "Open shared 3D view" }).waitFor();
    await arrival.close();
    assert.deepEqual(events.map(({ channel, event }) => `${channel}:${event}`).sort(),
      ["copy:action", "linkedin:action", "postcard:action", "telegram:action", "whatsapp:action", "x:action", "x:open"]);
    assert.equal(responses.length, 7);
    assert.ok(responses.every((status) => status === 204));
    await desktop.setOffline(true);
    await page.reload();
    await page.getByRole("button", { name: "Open shared 3D view" }).click();
    await page.getByLabel("Mumbai 3D map").waitFor({ timeout: 20000 });
    await desktop.close();

    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const phone = await mobile.newPage();
    await phone.goto(`${origin}/?city=mumbai`);
    await phone.getByRole("button", { name: "Explore in 3D" }).click();
    await phone.getByLabel("Mumbai 3D map").waitFor({ timeout: 45000 });
    await phone.getByRole("button", { name: "CSMT", exact: true }).click();
    await phone.screenshot({ path: `${directory}/${host}-mumbai-mobile.png` });
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.close();
    evidence.push({ origin, openingMs: Math.round(openingMs), liveAircraft: flightData.aircraft.length,
      flightProvider: flightData.flightProvider, flightState: flightData.source, flightIssue: flightData.flightIssue,
      requestForms: true, onDemand: true, offline3D: true,
      metroRoutes: 4, suburbanRoutes: 3, shareEvents: events.length, verified: true });
    console.log(JSON.stringify(evidence.at(-1)));
  }
  await writeFile(`${directory}/mumbai-${origins[0].startsWith("http:") ? "local" : "production"}.json`, JSON.stringify(evidence, null, 2) + "\n");
} finally { await browser.close(); }
