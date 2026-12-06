import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
assert.ok(origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const lines = [
  "Airport Express", "Yellow Line", "Blue Line", "Red Line", "Green Line", "Violet Line",
  "Pink Line", "Magenta Line", "Grey Line", "Gurugram Rapid Metro", "Namo Bharat RRTS",
];

try {
  await mkdir("docs/verification", { recursive: true });
  for (const origin of origins) {
    for (const [size, viewport] of Object.entries({
      desktop: { width: 1440, height: 900 },
      mobile: { width: 390, height: 844 },
    })) {
      const page = await browser.newPage({ viewport });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      assert.equal((await page.goto(origin))?.status(), 200);
      const lighting = page.getByRole("button", { name: "Lighting", exact: true });
      await lighting.click();
      const dusk = page.getByRole("button", { name: "Golden hour / dusk" });
      await dusk.hover();
      await dusk.getByText("Golden hour / dusk").waitFor();
      await page.screenshot({ path: "docs/verification/icon-lighting-" + new URL(origin).hostname + "-" + size + ".png" });
      await dusk.click();
      assert.match(await lighting.getAttribute("title"), /Golden hour/);
      const theme = page.getByRole("button", { name: "Theme", exact: true });
      await theme.click();
      const warm = page.getByRole("button", { name: "Warm", exact: true });
      await warm.focus();
      assert.equal(await page.getByRole("group", { name: "Theme choices" }).getByRole("button").count(), 5);
      await warm.click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === "editorial-warm");
      await lighting.locator("svg").waitFor();
      await theme.locator("svg").waitFor();
      const nav = page.getByRole("navigation", { name: "Site navigation" });
      await nav.waitFor({ state: "hidden" });
      const menu = page.getByRole("button", { name: "Site menu" });
      await menu.click();
      assert.equal(await nav.getByRole("link", { name: "Contact us" }).getAttribute("href"), "/contact/");
      const blog = await nav.getByRole("link", { name: "Blog", exact: true }).boundingBox();
      const contact = await nav.getByRole("link", { name: "Contact us" }).boundingBox();
      assert.ok(contact.y > blog.y && blog.x > viewport.width / 2);
      await menu.click();

      const map = page.getByRole("region", { name: "Delhi overview map" });
      if (size === "mobile") await page.getByRole("button", { name: "Show overview map" }).click();
      await map.waitFor();
      const before = await map.boundingBox();
      const handle = map.getByRole("button", { name: "Move minimap" });
      if (size === "desktop") {
        const box = await handle.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x - 100, box.y - 45, { steps: 5 });
        await page.mouse.up();
      } else {
        await handle.focus();
        await handle.press("ArrowLeft");
      }
      const after = await map.boundingBox();
      assert.ok(after.x < before.x - 10);
      await map.getByRole("button", { name: "Hide minimap" }).click();
      await map.waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Show overview map" }).click();
      assert.equal((await map.boundingBox()).x, after.x);
      await page.getByRole("button", { name: "Hide overview map" }).click();

      await page.waitForFunction(() => performance.getEntriesByName("tinydel:opening-map").length > 0, null, { timeout: 90000 });
      await page.getByRole("button", { name: "Hide transport shortcuts" }).click();
      await page.getByRole("button", { name: "Visit IGI Airport Express" }).waitFor({ state: "hidden" });
      await page.getByRole("button", { name: "Show transport shortcuts" }).click();
      await page.getByRole("button", { name: "Railway details", exact: true }).click();
      const rail = page.getByRole("dialog", { name: "Railway details" });
      assert.equal(await rail.getByRole("link", { name: "Running status on eRail" }).getAttribute("href"), "https://erail.in/train-running-status");
      await page.screenshot({ path: "docs/verification/rail-details-" + new URL(origin).hostname + "-" + size + ".png" });
      await rail.getByRole("button", { name: /New Delhi Railway Station/ }).click();
      await page.getByRole("region", { name: "Next departures" }).getByRole("link", { name: "Official NTES" }).waitFor();
      await page.getByRole("button", { name: "Close inspector" }).click();
      await page.getByRole("button", { name: "Flight details", exact: true }).click();
      const flights = page.getByRole("dialog", { name: "Flight details" });
      assert.equal(await flights.getByRole("link", { name: "Delhi Airport arrivals and departures" }).getAttribute("href"), "https://www.newdelhiairport.in/live-flight-information/");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Bus details", exact: true }).click();
      const bus = page.getByRole("dialog", { name: "Bus details" });
      assert.equal(await bus.getByRole("link", { name: "DTC services and timetables" }).getAttribute("href"), "https://dtc.delhi.gov.in/dtc/services-and-time-table");
      await bus.getByRole("button", { name: /Departures/ }).first().click();
      await page.getByRole("region", { name: "Next departures" }).getByRole("link", { name: "DTC services and timetables" }).waitFor();
      await page.getByRole("button", { name: "Close inspector" }).click();
      await page.getByRole("button", { name: "Metro and RRTS stations" }).click();
      const picker = page.getByRole("dialog", { name: "Metro and RRTS stations" });
      assert.equal(await picker.getByRole("button").count(), lines.length + 1);
      for (const line of lines) await picker.getByRole("button", { name: new RegExp(line) }).waitFor();
      if (size === "desktop") {
        await picker.getByRole("button", { name: /^Yellow Line/ }).click();
        await page.getByText("Underground cutaway · simulated train").waitFor();
        await page.getByRole("button", { name: "Metro and RRTS stations" }).click();
      }
      await picker.getByRole("button", { name: /^Namo Bharat RRTS/ }).click();
      await page.getByText("Elevated station · simulated train").waitFor();
      await page.getByText("New Ashok Nagar", { exact: true }).waitFor();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: "docs/verification/rrts-" + new URL(origin).hostname + "-" + size + ".png" });
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ origin, size, lines: lines.length, rrts: true, minimap: true, nav: true, iconChoices: true, transportDetails: true }));
      await page.close();
    }
  }
} finally {
  await browser.close();
}
