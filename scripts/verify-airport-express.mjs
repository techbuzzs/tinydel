import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
assert.ok(origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  await mkdir("docs/verification", { recursive: true });
  for (const origin of origins) {
    for (const [size, viewport] of Object.entries({
      desktop: { width: 1440, height: 900 },
      mobile: { width: 390, height: 844 },
    })) {
      const context = await browser.newContext({
        viewport,
        permissions: ["clipboard-read", "clipboard-write"],
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      assert.equal((await page.goto(origin))?.status(), 200);
      await page.waitForFunction(() => performance.getEntriesByName("tinydel:opening-map").length > 0, null, { timeout: 90000 });
      await page.getByRole("button", { name: "Visit IGI Airport Express" }).click();
      const caption = page.getByText("Underground cutaway · simulated train");
      await caption.waitFor();
      const tag = new URL(origin).hostname;
      // Let the labelled simulation finish its arrival before the capture.
      await page.waitForTimeout(7500);
      await page.screenshot({ path: "docs/verification/airport-express-" + tag + "-" + size + ".png" });
      await page.getByRole("button", { name: "Map layers", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Map layers" });
      await dialog.getByRole("checkbox", { name: "Metro / RRTS" }).uncheck();
      await caption.waitFor({ state: "hidden" });
      await dialog.getByRole("checkbox", { name: "Metro / RRTS" }).check();
      await page.keyboard.press("Escape");
      await caption.waitFor();
      await page.getByRole("button", { name: "Share view" }).click();
      await page.getByRole("button", { name: "Copy view link" }).click();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      const share = new URL(copied);
      assert.equal(share.origin, new URL(origin).origin);
      const shared = await context.newPage();
      await shared.goto(copied);
      await shared.getByText("Underground cutaway · simulated train").waitFor();
      await shared.close();
      await page.getByRole("button", { name: "Site menu" }).click();
      await page.getByRole("link", { name: "Contact us" }).click();
      await page.getByLabel("From", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Copy message" }).waitFor();
      assert.equal(await page.locator('a[href^="mailto:"]').count(), 0);
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ origin, size, airportExpress: true, layerControls: true, sharedAirportView: true, contactForm: true }));
      await context.close();
    }
  }
} finally {
  await browser.close();
}
