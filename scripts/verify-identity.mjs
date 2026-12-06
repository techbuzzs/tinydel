import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origins = process.argv.slice(2);
assert.ok(origins.length && process.env.CHROMIUM_PATH);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const results = [];
try {
  for (const origin of origins) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();
    const networkRequests = [];
    page.on("request", (request) => {
      if (["004044.xyz", "apps.004044.xyz", "stats.004044.xyz"].includes(new URL(request.url()).hostname)) {
        networkRequests.push(request.url());
      }
    });
    await page.goto(origin, { waitUntil: "commit", timeout: 90000 });
    await page.getByRole("heading", { name: "Delhi NCR in Miniature", exact: true }).waitFor();
    await page.getByRole("button", { name: "Site menu" }).click();
    const nav = page.getByRole("navigation", { name: "Site navigation" });
    await nav.getByRole("link", { name: "Blog", exact: true }).waitFor();
    await nav.getByRole("link", { name: "Contact us", exact: true }).waitFor();
    await page.getByRole("button", { name: "Map & sources" }).click();
    const about = page.getByRole("dialog", { name: "About Delhi NCR in Miniature" });
    const links = about.getByRole("navigation", { name: "Project links" });
    const social = {
      X: "https://x.com/tilakrajchandan",
      LinkedIn: "https://www.linkedin.com/in/tilakrajchandan/",
      GitHub: "https://github.com/techbuzzs/tinydel",
      "Buy Me a Coffee": "https://buymeacoffee.com/tilak1",
    };
    for (const [name, href] of Object.entries(social)) {
      assert.equal(await links.getByRole("link", { name, exact: true }).getAttribute("href"), href);
    }
    assert.equal(await about.locator('a[href*="apps.004044"]').count(), 0);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), undefined, { timeout: 90000 });
    assert.equal((await page.goto(new URL("/contact/", origin).href))?.status(), 200);
    await page.getByRole("heading", { name: "Support & contact" }).waitFor();
    await page.getByLabel("From", { exact: true }).waitFor();
    await page.getByLabel("Subject", { exact: true }).waitFor();
    await page.getByLabel("Message", { exact: true }).waitFor();
    assert.equal(await page.locator('a[href^="mailto:"]').count(), 0);
    assert.doesNotMatch(await page.locator("main").innerText(), /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i);
    await page.getByLabel("From", { exact: true }).fill("visitor@example.com");
    await page.getByLabel("Subject", { exact: true }).fill("Station suggestion");
    await page.getByLabel("Message", { exact: true }).fill("Check the platform marker.");
    await page.getByRole("button", { name: "Copy message" }).click();
    await page.getByText("Message copied.", { exact: true }).waitFor();
    assert.equal(
      (await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n"),
      "From: visitor@example.com\nSubject: Station suggestion\n\nCheck the platform marker.",
    );
    for (const [name, href] of Object.entries(social)) {
      await page.waitForFunction(({ name, href }) =>
        [...document.querySelectorAll("a")].some((link) =>
          !link.hidden && link.textContent.trim() === name && link.getAttribute("href") === href),
        { name, href });
    }
    await page.getByRole("link", { name: "Blog", exact: true }).click();
    await page.getByRole("heading", { name: "How we built Delhi NCR in Miniature" }).waitFor();
    assert.equal(await page.getByRole("link", { name: "Small Hyderabad" }).getAttribute("href"), "https://smallhyd.com/");
    assert.equal(await page.getByRole("link", { name: "Tiny SFO" }).getAttribute("href"), "https://tinysfo.com/");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "How we built Delhi NCR in Miniature" }).waitFor();
    await page.getByRole("link", { name: "Contact", exact: true }).click();
    await page.getByRole("heading", { name: "Support & contact" }).waitFor();
    assert.deepEqual(networkRequests, []);
    results.push({ origin, independentNavigation: true, contactLinks: social, privateRecipient: true, blogCitations: true, bothPagesOffline: true });
    console.log(JSON.stringify(results.at(-1)));
    await context.close();
  }
  if (origins.every((origin) => new URL(origin).protocol === "https:")) {
    await writeFile("docs/verification/identity-production.json", JSON.stringify(results, null, 2) + "\n");
  }
} finally {
  await browser.close();
}
