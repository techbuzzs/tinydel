import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

const cities = {
  kolkata: { name: "Kolkata", stop: "Esplanade (Line 2)", mode: "Metro", route: "Green Line", status: "Simulated trains" },
  bhubaneswar: { name: "Bhubaneswar", stop: "Master Canteen", mode: "Buses",
    route: "Bus 27 · Railway Station–AIIMS corridor", status: "Simulated buses" },
  chennai: { name: "Chennai", stop: "Egmore Metro", mode: "Metro", route: "Green Line", status: "Simulated trains" },
  bengaluru: { name: "Bengaluru", stop: "Indiranagar", mode: "Metro", route: "Purple Line", status: "Simulated trains" },
};

async function checkCity(city, { name, stop, mode, route, status }, mobile) {
  const context = await browser.newContext({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 844 },
    isMobile: mobile,
    hasTouch: mobile,
  });
  try {
    const page = await context.newPage();
    const errors = [];
    const requests = [];
    context.on("request", (request) => requests.push(new URL(request.url()).pathname));
    page.on("pageerror", (error) => errors.push(error.message));
    await context.route("**/api/share-events", (request) => request.fulfill({ status: 204 }));
    const url = new URL(`/?city=${city}#scene=3d`, origin);
    assert.equal((await page.goto(url.href))?.status(), 200);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 35_000 });
    await page.getByRole("button", { name: "Open shared 3D view" }).waitFor();
    assert.deepEqual([...new Set(requests.filter((path) => /^\/cities\/[^/]+\/[^/]+\.json$/.test(path)))],
      [`/cities/${city}/starter-v1.json`]);
    assert.ok(!requests.some((path) => /RegionalCityEngine-|\/three-|\/api\/flights/.test(path)));
    const map = page.getByLabel(`${name} 3D map`, { exact: true });
    await page.getByRole("button", { name: "Open shared 3D view" }).click();
    await map.waitFor({ timeout: 45_000 });
    const controls = page.getByRole("region", { name: `${name} 3D layers` });
    await controls.getByRole("button", { name: mode, exact: true }).click();
    await page.getByLabel(`${name} route`).selectOption({ label: route });
    await page.getByLabel(`${name} stop`).selectOption({ label: stop });
    await controls.getByText(status, { exact: false }).waitFor();
    assert.ok(await controls.getByRole("link").count());
    const search = page.getByLabel(`Search ${name}`, { exact: true });
    await search.fill(stop);
    await page.getByLabel(`${name} search results`).getByRole("button", { name: stop }).click();
    await page.getByRole("button", { name: "Nearby places" }).click();
    const nearby = page.getByRole("region", { name: `Nearby ${name} places` });
    await nearby.getByRole("combobox").selectOption("500");
    await nearby.getByRole("button", { name: stop }).waitFor();
    await page.getByRole("button", { name: "Nearby places" }).click();
    await controls.getByRole("button", { name: "Trains" }).click();
    await controls.getByText("Simulated trains").waitFor();
    if (city === "kolkata") {
      await controls.getByRole("button", { name: "Trams" }).click();
      await controls.getByText(/Simulated trams/).waitFor();
    }
    await controls.getByRole("button", { name: "Airport" }).click();
    await controls.getByText(/Live aircraft coverage unverified/).waitFor();
    assert.ok(!requests.includes("/api/flights"));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("button", { name: "Share view" }).click();
    const shared = await page.getByRole("link", { name: "LinkedIn" }).getAttribute("href");
    const target = new URL(new URL(shared).searchParams.get("url"));
    assert.equal(target.searchParams.get("city"), city);
    const hash = new URLSearchParams(target.hash.slice(1));
    assert.equal(hash.get("scene"), "3d");
    assert.equal(hash.get("v").split(",").length, 3);
    await context.setOffline(true);
    await page.goto(target.href);
    await page.getByRole("button", { name: "Open shared 3D view" }).click();
    await map.waitFor({ timeout: 25_000 });
    await page.getByRole("button", { name: "2D map" }).click();
    await page.getByRole("button", { name: "Explore in 3D" }).waitFor();
    assert.deepEqual(errors, []);
    console.log(`${city} ${mobile ? "mobile" : "desktop"} passed: starter isolation, 3D, transit, search, radius, airport, share, offline 3D`);
  } finally {
    await context.close();
  }
}

try {
  const selectedCities = process.argv.slice(3);
  for (const [city, spec] of Object.entries(cities)) {
    if (selectedCities.length && !selectedCities.includes(city)) continue;
    for (const mobile of [false, true]) await checkCity(city, spec, mobile);
  }
} finally {
  await browser.close();
}
