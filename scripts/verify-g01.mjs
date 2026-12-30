import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origin = "http://127.0.0.1:4271";
const browser = await chromium.launch({ channel: "chrome", args: ["--disable-webgl"] });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const requests = [];
  const events = [];
  await page.route("**/api/game-events", route => {
    events.push(route.request().postDataJSON());
    return route.fulfill({ status: 204 });
  });
  page.on("request", r => requests.push(r.url()));
  await page.goto(origin);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  assert(!requests.some(s => s.includes("/play/")));
  for (const set of [1, 2]) {
    const path = "/api/play/late/d0" + set + "/";
    requests.length = 0;
    await page.goto(origin + path + "?via=whatsapp&name=discard");
    assert.equal(await page.locator("link[rel=canonical]").getAttribute("href"), "https://tinydel.0040444.xyz" + path);
    assert.equal(await page.locator("meta[property='og:image']").count(), 1);
    assert.match(await page.innerText("#sender"), new RegExp("Set " + set));
    for (const i of set === 1 ? [1,0,2] : [2,1,0]) {
      await page.locator(".pin").nth(i).click();
      await page.click("#next");
    }
    assert.equal(await page.innerText("#progress"), "3 of 3 found");
    const link = new URL(await page.getAttribute("#invite","href"));
    assert.equal(link.hostname, "wa.me");
    assert(link.searchParams.get("text").endsWith(origin + path + "?via=whatsapp"));
    await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await page.click("#copy");
    assert((await page.inputValue("#copyText")).endsWith(origin + path + "?via=copy"));
    assert.equal(requests.filter(url => !url.endsWith("/api/game-events")).length,1);
    assert.deepEqual(events.filter(event => event.game === "late-d0" + set).map(event => event.event), ["played", "completed"]);
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.click("#next");
    await page.waitForURL(origin + "/api/play/late/d0" + (3-set) + "/");
  }
  await page.locator(".edition a[href='/']").click();
  await page.locator("iframe").waitFor();
  console.log("Both editions, isolated requests, share URLs, copy fallback, map exit passed");
} finally {
  await browser.close();
}
