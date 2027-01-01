import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
if (origins.length === 0) origins.push("http://127.0.0.1:4271");

const browser = await chromium.launch({ channel: "chrome", args: ["--disable-webgl"] });
try {
  for (const origin of origins) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(20_000);
      const map = page.frameLocator('iframe[src="/maps/delhi-2d-v1.html"]')
        .getByRole("img", { name: "Delhi NCR landmarks and Metro lines" });

      await page.goto(origin);
      await map.waitFor();
      await page.waitForFunction(() => navigator.serviceWorker.controller?.state === "activated");
      await context.setOffline(true);
      const offline = await page.reload();
      assert.ok(offline?.ok() && offline.fromServiceWorker(), `${origin} must reopen through the offline worker`);
      await map.waitFor();
      const offlineLink = await page.goto(origin + "/?city=delhi");
      assert.ok(offlineLink?.ok() && offlineLink.fromServiceWorker(), `${origin} must open map links offline`);
      await map.waitFor();
      await context.setOffline(false);

      for (const [path, mime, body] of [
        ["/sitemap.xml", /\b(?:application|text)\/xml\b/i, /<urlset\b/],
        ["/robots.txt", /\btext\/plain\b/i, /^Sitemap: https:\/\/tinydel\.0040444\.xyz\/sitemap\.xml$/m],
      ]) {
        for (const suffix of ["", "?check=1"]) {
          const route = path + suffix;
          const response = await page.goto(origin + route);
          assert.ok(response?.ok(), `${origin}${route} must respond successfully`);
          assert.match(response.headers()["content-type"] ?? "", mime, `${origin}${route} must keep its content type`);
          assert.match(await response.text(), body, `${origin}${route} must serve its discovery document`);
        }
      }
      console.log(`${origin} controlled discovery navigation and offline map reopen passed.`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
