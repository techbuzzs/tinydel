import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
  permissions: ["clipboard-read", "clipboard-write"],
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(message.text());
});
await page.route("https://stats.004044.xyz/**", (route) =>
  route.fulfill({ status: 204 }),
);
await page.goto(process.env.PREVIEW_URL || "http://127.0.0.1:5174/", {
  waitUntil: "networkidle",
});
await page.waitForTimeout(12000);
await mkdir("docs/verification", { recursive: true });
const geography = await page.evaluate(async () => {
  const [tiles, airport, transit, terrain, pulse] = await Promise.all(
    [
      "/tiles/provenance.json",
      "/data/airport.json",
      "/data/transit.json",
      "/data/terrain.json",
      "/data/delhi-pulse.json",
    ].map(async (path) => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`Missing ${path}`);
      return response.json();
    }),
  );
  return {
    tiles: tiles.tiles,
    osmTiles: tiles.osm_tiles,
    runways: airport.runways.map((runway) => runway.id),
    routes: transit.routes.map((route) => route.name),
    elevationSamples: terrain.elevations.length,
    venues: pulse.venues.length,
  };
});
if (
  geography.osmTiles < 85 ||
  geography.osmTiles !== geography.tiles ||
  geography.runways.length !== 4 ||
  geography.elevationSamples < 10000 ||
  geography.venues !== 7
) {
  throw new Error(`Phase 2 geography invalid: ${JSON.stringify(geography)}`);
}
for (const line of [
  "Yellow",
  "Blue",
  "Red",
  "Violet",
  "Magenta",
  "Pink",
  "Airport Express",
  "RRTS",
]) {
  if (!geography.routes.some((route) => route.includes(line)))
    throw new Error(`Missing ${line} geometry`);
}
await page.screenshot({ path: "docs/verification/desktop.png" });
const canvas = await page
  .locator("canvas")
  .evaluate((canvas) => ({ width: canvas.width, height: canvas.height }));
await page.getByRole("button", { name: "Surprise me" }).click();
await page.waitForTimeout(1200);
const inspection = await page.locator(".inspector h3").textContent();
await page.getByLabel("Search Delhi").fill("Lotus");
await page.getByRole("button", { name: "Lotus Temple", exact: true }).click();
if ((await page.locator(".inspector h3").textContent()) !== "Lotus Temple")
  throw new Error("Landmark navigation failed");
await page.getByRole("button", { name: "Lighting", exact: true }).click();
await page.getByRole("button", { name: "Night", exact: true }).click();
await page.getByRole("button", { name: "Buildings", exact: true }).click();
if (
  (await page
    .getByRole("button", { name: "Buildings", exact: true })
    .getAttribute("aria-pressed")) !== "false"
)
  throw new Error("Layer toggle failed");
await page.getByRole("button", { name: "Buildings", exact: true }).click();
const pulseToggle = page.getByRole("button", {
  name: "Delhi Pulse",
  exact: true,
});
await pulseToggle.click();
if ((await pulseToggle.getAttribute("aria-pressed")) !== "false")
  throw new Error("Delhi Pulse toggle failed");
await pulseToggle.click();
await page.getByLabel("Search Delhi").fill("Arun Jaitley");
await page
  .getByRole("button", { name: "Arun Jaitley Stadium", exact: true })
  .click();
await page.getByText(/Sample programme.*Evening cricket/).waitFor();
await page.waitForTimeout(2000);
await page.screenshot({ path: "docs/verification/night.png" });
await page.getByRole("button", { name: "Map & sources" }).click();
await page.getByLabel("Illustrative haze").check();
await page.getByLabel("Close about").click();
await page.getByRole("button", { name: "What’s around here?" }).click();
await page.getByRole("heading", { name: "What’s lying here?" }).waitFor();
await page.getByRole("button", { name: "3 km", exact: true }).click();
if (
  (await page
    .getByRole("button", { name: "3 km", exact: true })
    .getAttribute("aria-pressed")) !== "true"
)
  throw new Error("Radar radius failed");
await page.getByLabel("Close radius radar").click();
await page.getByLabel("Search Delhi").fill("Lajpat Nagar");
await page
  .getByRole("button", { name: /Lajpat Nagar/ })
  .first()
  .waitFor();
await page.getByLabel("Search Delhi").clear();
await page.getByRole("button", { name: "Share view" }).click();
await page.getByLabel("Share note").fill("Delhi from above");
const download = page.waitForEvent("download");
await page.getByRole("button", { name: "PNG postcard" }).click();
const postcard = await download;
if (postcard.suggestedFilename() !== "delhi-in-miniature-postcard.png")
  throw new Error("Postcard filename failed");
await postcard.saveAs("docs/verification/postcard.png");
await page.getByRole("button", { name: "Copy view link" }).click();
if (
  new URLSearchParams(new URL(page.url()).hash.slice(1)).get("note") !==
  "Delhi from above"
)
  throw new Error("Share note failed");
await page.setViewportSize({ width: 390, height: 844 });
if (await page.getByLabel("Close inspector").count())
  await page.getByLabel("Close inspector").click();
await page.getByRole("button", { name: "Theme", exact: true }).click();
await page.getByRole("button", { name: "Midnight", exact: true }).click();
await page.getByRole("button", { name: "Theme", exact: true }).click();
await page.getByRole("button", { name: "Paper", exact: true }).click();
await page.getByRole("button", { name: "Lighting", exact: true }).click();
await page.getByRole("button", { name: "Day", exact: true }).click();
await page.waitForTimeout(1000);
await page.screenshot({ path: "docs/verification/mobile.png" });
const overflow = await page.evaluate(
  () => document.documentElement.scrollWidth > innerWidth,
);
const result = {
  canvas,
  inspection,
  overflow,
  errors,
  geography: { ...geography, routes: geography.routes.length },
  checked: [
    "WebGL canvas",
    "landmark search",
    "surprise navigation",
    "lighting",
    "layer toggle",
    "about dialog",
    "haze",
    "mobile layout",
    "gazetteer search",
    "radius radar",
    "share note and PNG postcard",
    "mobile theme selector",
  ],
};
await writeFile(
  "docs/verification/results.json",
  JSON.stringify(result, null, 2),
);
await browser.close();
console.log(JSON.stringify(result));
if (errors.length || overflow || !canvas.width) process.exitCode = 1;
