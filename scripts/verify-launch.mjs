import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
import { chromium, devices, webkit } from "@playwright/test";

const server = process.argv[2] ?? "http://127.0.0.1:4173";
const knownCities = ["Delhi NCR", "Mumbai", "Pune", "Kolkata", "Bhubaneswar", "Chennai", "Bengaluru", "Patna", "Gaya", "Indore", "Hyderabad", "Howrah", "Secunderabad"];
const bundle = await build({ entryPoints: ["deploy/cloudflare/worker.ts"], bundle: true, write: false, format: "esm" });
const { default: worker } = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`);
const shell = await readFile("dist/index.html");
const assets = { fetch: async (request) => {
  const path = new URL(request.url).pathname;
  if (path === "/") return new Response(shell, { headers: { "Content-Type": "text/html", ETag: "shell" } });
  return new Response(await readFile(`dist${path}`), { headers: { "Content-Type": "image/jpeg" } });
} };
for (const host of ["tinydel.004044.xyz", "tinydel.0040444.xyz"]) {
  for (const city of ["delhi", "kolkata", "bhubaneswar", "mumbai", "patna", "gaya", "indore"]) {
    const url = new URL(`https://${host}/?via=copy`);
    if (city !== "delhi") url.searchParams.set("city", city);
    const response = await worker.fetch(new Request(url, { headers: { "User-Agent": "facebookexternalhit/1.1" } }),
      { ASSETS: assets }, { waitUntil() {} });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("ETag"), null);
    const html = await response.text();
    const title = { delhi: "Delhi NCR", mumbai: "Mumbai", kolkata: "Kolkata", bhubaneswar: "Bhubaneswar", patna: "Patna", gaya: "Gaya", indore: "Indore" }[city] + " in Miniature";
    assert.ok(html.includes(`<title>${title}</title>`));
    assert.ok(html.includes(`<meta property="og:title" content="${title}">`));
    assert.match(html, /<meta name="description" content="Explore /);
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
    assert.ok(!canonical.includes("via="));
    const image = html.match(/<meta property="og:image" content="([^"]+)"/)[1];
    assert.equal(image, `https://${host}/social/${city}-v1.jpg`);
    assert.match(html, /og:image:width" content="1200"/);
    assert.match(html, /og:image:height" content="630"/);
    const card = await worker.fetch(new Request(image), { ASSETS: assets }, { waitUntil() {} });
    assert.equal(card.headers.get("Content-Type"), "image/jpeg");
    assert.ok((await card.arrayBuffer()).byteLength > 20_000);
  }
}
console.log("Copy-link crawler HTML and downloadable OG image verified on both configured hostnames");

async function postcard(page) {
  await page.getByRole("button", { name: "Share view" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "PNG postcard" }).click();
  const file = await download;
  assert.match(file.suggestedFilename(), /-in-miniature-postcard\.png$/);
  const png = await readFile(await file.path());
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.ok(png.readUInt32BE(16) >= 320);
  assert.ok(png.readUInt32BE(20) >= 300);
  await page.getByRole("button", { name: "Close dialog" }).click();
}

if (!process.env.ONLY_WEBKIT) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    for (const [width, height, mobile] of [[1280, 844, false], [390, 844, true], [320, 740, true]]) {
      const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
      try {
        const page = await context.newPage();
        await page.goto(server);
        await page.frameLocator("iframe").getByRole("img").waitFor();
        assert.ok(await page.evaluate(() => !performance.getEntriesByType("resource").some(r => /HudOverlay-|three-renderer-|\/tiles\/|\/terrain.json/.test(r.name))));
        await page.getByRole("button", { name: "Explore in 3D" }).click();
        await page.waitForFunction(() => performance.getEntriesByName("tinydel:opening-map").length);
        if (mobile) await page.getByRole("button", { name: "Show overview map" }).waitFor();
        assert.equal(await page.getByRole("button", { name: "Change city" }).evaluate((el) => el.closest(".top-controls") !== null), true);
        for (const [choice, finalButton] of [["Lighting", "Golden hour / dusk"], ["Theme", "Pop"]]) {
          await page.getByRole("button", { name: choice, exact: true }).click();
          const menu = page.getByRole("group", { name: `${choice} choices` });
          const buttons = await menu.getByRole("button").all();
          assert.equal(buttons.length, 5);
          for (const button of buttons) await button.click({ trial: true });
          await menu.getByRole("button", { name: finalButton, exact: true }).click();
        }
        await page.getByRole("button", { name: "Change city" }).click();
        const cities = page.getByRole("region", { name: "Cities and downloads" });
        for (const name of knownCities) {
          const icon = cities.getByRole("button", { name: new RegExp(`^${name} `) }).locator("img");
          await icon.evaluate((image) => image.decode());
          assert.ok(await icon.evaluate((image) => image.naturalWidth > 0));
        }
        await page.getByRole("button", { name: "Change city" }).click();
        await page.getByRole("button", { name: "Map & sources" }).click();
        await page.getByText(/1\.5× relief/).waitFor();
        await page.getByText(/independent of Delhi’s air quality/).waitFor();
        await page.getByRole("button", { name: "Close about" }).click();
        if (width !== 320) await postcard(page);
        console.log(`Chromium ${width}×${height} toolbar, city icons and source labels passed`);
      } finally {
        await context.close();
      }
    }
    const context = await browser.newContext();
    await context.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (type.includes("webgl")) return null;
        return getContext.call(this, type, ...args);
      };
    });
    const page = await context.newPage();
    await page.goto(server);
    await page.getByRole("button", { name: "Explore in 3D" }).click();
    await page.getByRole("button", {name: "Explore in 3D"}).waitFor({state:"detached"});
    const map = page.frameLocator("iframe");
    await map.getByRole("img", { name: "Delhi NCR landmarks and Metro lines" }).waitFor();
    await map.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Change city" }).click();
    await page.getByRole("button", { name: /^Patna / }).click();
    await page.waitForFunction(() => performance.getEntriesByName("miniature:patna:opening-map").length);
    console.log("WebGL fallback, zoom and city switching passed");
  } finally {
    await browser.close();
  }
}

if (process.env.TEST_WEBKIT || process.env.ONLY_WEBKIT) {
  const browser = await webkit.launch();
  try {
    for (const options of [{ viewport: { width: 1280, height: 844 } }, devices["iPhone 13"]]) {
      const context = await browser.newContext(options);
      try {
        const page = await context.newPage();
        await page.goto(`${server}/?city=kolkata&via=copy`);
        await page.waitForFunction(() => performance.getEntriesByName("miniature:kolkata:opening-map").length);
        await postcard(page);
        console.log(`WebKit ${options.isMobile ? "iPhone emulation" : "desktop"} PNG postcard passed`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
