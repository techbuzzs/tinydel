import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cities, isPickerOnlyCity } from "../src/lib/cities.ts";

const origin = "https://tinydel.0040444.xyz";
const readAsset = (path) => readFile(new URL(`../dist/${path}`, import.meta.url), "utf8");
const [sitemap, robots] = await Promise.all([readAsset("sitemap.xml"), readAsset("robots.txt")]);
assert.ok(robots.split("\n").includes(`Sitemap: ${origin}/sitemap.xml`));
assert.ok(sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'));

const pages = ["/", "/blog/", "/contact/", "/api/play/"];
const cityPages = Object.keys(cities)
  .filter((city) => city !== "delhi" && !isPickerOnlyCity(city))
  .map((city) => `/?city=${city}`);
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), ([, loc]) => loc);
assert.deepEqual(urls.sort(), [...pages, ...cityPages].map((path) => origin + path).sort());
for (const page of pages) {
  const html = await readAsset(page.slice(1) + "index.html");
  assert.ok(html.includes(`<link rel="canonical" href="${origin}${page}">`), page);
}
console.log("Crawler discovery and canonical routes passed.");
