import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://127.0.0.1:4173";
const destinations = {
  patna: { title: "Patna", mode: "Metro", stop: "Zero Mile", landmark: "Golghar" },
  gaya: { title: "Gaya", mode: "Trains", stop: "Manpur Junction", landmark: "Mahabodhi Temple" },
  indore: { title: "Indore", mode: "Metro", stop: "Gandhi Nagar", landmark: "Rajwada" },
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  for (const [city, { title, mode, stop, landmark }] of Object.entries(destinations)) {
    for (const isMobile of [false, true]) {
      const context = await browser.newContext({ viewport: { width: isMobile ? 390 : 1280, height: 844 }, isMobile, hasTouch: isMobile });
      try {
        const page = await context.newPage();
        const paths = new Set();
        const errors = [];
        context.on("request", request => paths.add(new URL(request.url()).pathname));
        page.on("pageerror", error => errors.push(error.message));
        await context.route("**/api/share-events", route => route.fulfill({ status: 204 }));
        await page.goto(`${origin}/?city=${city}&via=copy`);
        await page.getByRole("heading", { name: `${title} in Miniature`, exact: true }).waitFor();
        await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        assert.deepEqual([...paths].filter(path => /^\/cities\/[^/]+\/.+\.json$/.test(path)), [`/cities/${city}/starter-v2.json`]);
        assert.ok(![...paths].some(path => /RegionalCityEngine-|three-/.test(path)));
        await page.getByRole("button", { name: "Explore in 3D" }).click();
        await page.getByLabel(`${title} 3D map`, { exact: true }).waitFor({ timeout: 45_000 });
        const layers = page.getByRole("region", { name: `${title} 3D layers` });
        await layers.getByRole("button", { name: mode, exact: true }).click();
        await layers.getByText(/Simulated trains/).waitFor();
        await page.getByLabel(`${title} stop`).selectOption({ label: stop });
        const input = page.getByLabel(`Search ${title}`, { exact: true });
        await input.fill(stop);
        await page.getByLabel(`${title} search results`).getByRole("button", { name: stop }).first().click();
        await page.getByRole("button", { name: "Nearby places" }).click();
        await page.getByRole("region", { name: `Nearby ${title} places` }).getByRole("button", { name: stop }).first().waitFor();
        await page.getByRole("button", { name: "Nearby places" }).click();
        await input.fill(landmark);
        await page.getByLabel(`${title} search results`).getByRole("button", { name: landmark }).click();
        await layers.getByRole("button", { name: "Airport" }).click();
        await layers.getByText(/Live aircraft coverage unverified/).waitFor();
        assert.ok(!paths.has("/api/flights"));
        await page.getByRole("button", { name: "Share view" }).click();
        const linkedIn = await page.getByRole("link", { name: "LinkedIn" }).getAttribute("href");
        const shared = new URL(new URL(linkedIn).searchParams.get("url"));
        assert.equal(shared.searchParams.get("city"), city);
        assert.equal(new URLSearchParams(shared.hash.slice(1)).get("scene"), "3d");
        await context.setOffline(true);
        shared.searchParams.delete("via");
        await page.goto(shared.href);
        await page.getByRole("button", { name: "Open shared 3D view" }).click();
        await page.getByLabel(`${title} 3D map`, { exact: true }).waitFor({ timeout: 30_000 });
        assert.deepEqual(errors, []);
        console.log(`${title} ${isMobile ? "mobile" : "desktop"} passed: isolated 2D, 3D, transit, search, radius, airport, sharing and offline reopen`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
