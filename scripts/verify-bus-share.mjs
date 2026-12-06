import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
const executablePath = process.env.CHROMIUM_PATH;
assert.ok(executablePath && origins.length, "Set CHROMIUM_PATH and pass one or more TinyDel origins.");
const browser = await chromium.launch({
  executablePath,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const evidence = [];
const evidenceLabel = process.env.TINYDEL_VERIFICATION_LABEL || "production";
assert.match(evidenceLabel, /^[a-z0-9-]+$/);
const note = "Super Bazar • Pick-up & onward travel";
const time = new Date("2026-12-06T13:30:00+05:30");
const previewKey = process.env.TINYDEL_PREVIEW_KEY_FILE
  ? (await readFile(process.env.TINYDEL_PREVIEW_KEY_FILE, "utf8")).trim()
  : undefined;

try {
  for (const origin of origins) {
    const httpCredentials = previewKey ? {
      username: "tinydel", password: previewKey, origin: new URL(origin).origin,
    } : undefined;
    const desktop = await browser.newContext({
      viewport: { width: 1000, height: 720 },
      permissions: ["clipboard-read", "clipboard-write"],
      httpCredentials,
    });
    const page = await desktop.newPage();
    page.setDefaultTimeout(60000);
    await page.clock.setFixedTime(time);
    assert.equal((await page.goto(origin, { waitUntil: "commit" })).status(), 200);
    const indexResponse = await desktop.request.get(new URL("/data/timetables.json", origin).href);
    assert.equal(indexResponse.status(), 200);
    const bus = (await indexResponse.json()).feeds.find((feed) => feed.mode === "bus");
    assert.equal(bus.source, "Delhi Transport Stack");
    assert.equal(Object.keys(bus.stops).length, 6664);
    const stop = bus.stops["367"];
    assert.equal(stop.name, "Super Bazar");
    const shard = await desktop.request.get(new URL("/data/schedule/" + stop.shard, origin).href);
    assert.equal(shard.status(), 200);
    const search = page.getByLabel("Search Delhi");
    await search.fill(stop.code);
    await page.getByRole("button", { name: /Super Bazar.*6CC9EDE3/ }).click();
    const board = page.getByRole("region", { name: "Next departures", exact: true });
    await board.getByText("Scheduled", { exact: true }).first().waitFor();
    await board.getByText(/Delhi Transport Stack GTFS v32/).waitFor();
    const rendered = (await board.innerText()).trim();
    if (process.env.BUS_SHARE_EVIDENCE) {
      await mkdir("docs/verification", { recursive: true });
      const prefix = evidenceLabel === "production" ? "dtc" : `dtc-${evidenceLabel}`;
      await page.screenshot({ path: `docs/verification/${prefix}-${new URL(origin).hostname}.png` });
    }
    await page.getByLabel("Lighting").selectOption("golden");
    await page.getByRole("button", { name: "Flights", exact: true }).click();
    await page.getByRole("button", { name: "Share view" }).click();
    await page.getByLabel("Share note").fill(note);
    await page.getByRole("button", { name: "Copy view link" }).click();
    await page.getByText("View link copied").waitFor();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    const params = new URLSearchParams(new URL(link).hash.slice(1));
    const view = params.get("v").split(",").map(Number);
    assert.equal(new URL(link).origin, new URL(origin).origin);
    assert.ok(Math.abs(view[0] - stop.lon) < 0.000002);
    assert.ok(Math.abs(view[1] - stop.lat) < 0.000002);
    assert.ok(view[2] > 1);
    assert.equal(params.get("t"), "golden");
    assert.equal(params.get("l")[1], "0");
    assert.equal(params.get("note"), note);
    assert.ok(Number(params.get("d")) > 0);
    await page.getByRole("button", { name: /What.s around here/ }).click();
    const busRadar = page.getByRole("complementary", { name: /What.s lying here/ })
      .locator(".departure-stop").filter({ hasText: "DTC / Cluster bus" });
    await busRadar.getByText("Scheduled", { exact: true }).first().waitFor();
    const radarDepartures = (await busRadar.innerText()).trim();
    await desktop.close();

    const mobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      httpCredentials,
    });
    const fresh = await mobile.newPage();
    fresh.setDefaultTimeout(60000);
    assert.equal((await fresh.goto(link, { waitUntil: "commit" })).status(), 200);
    await fresh.getByText(`${stop.lat.toFixed(3)}° N ${stop.lon.toFixed(3)}° E`, { exact: true }).waitFor({ state: "attached" });
    assert.equal(await fresh.getByLabel("Lighting").inputValue(), "golden");
    assert.equal(await fresh.getByRole("button", { name: "Flights", exact: true }).getAttribute("aria-pressed"), "false");
    await fresh.getByRole("button", { name: "Share view" }).click();
    assert.equal(await fresh.getByLabel("Share note").inputValue(), note);
    await mobile.close();
    evidence.push({ origin, scheduledAsOf: time.toISOString(), stop: stop.name, link, departures: rendered, radarDepartures });
    console.log(`${origin} verified Scheduled station and radius departures and desktop-to-mobile shared map state.`);
  }
  if (process.env.BUS_SHARE_EVIDENCE) {
    await writeFile(`docs/verification/dtc-share-${evidenceLabel}.json`, JSON.stringify(evidence, null, 2) + "\n");
  }
} finally {
  await browser.close();
}
