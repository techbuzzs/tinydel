import { cities, cityTitle, type CityId } from "../src/lib/cities";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

export async function withSharePreview(url: URL, asset: Response, restricted: boolean) {
  if (!asset.ok || !asset.headers.get("Content-Type")?.includes("text/html")) return asset;

  const requested = url.searchParams.get("city") ?? "delhi";
  const city = Object.hasOwn(cities, requested) ? requested as CityId : "delhi";
  const { name, landmark } = cities[city];
  const title = cityTitle(city);
  const description = city === "delhi"
    ? "Explore Delhi NCR in miniature, from the Yamuna to the runways at IGI."
    : `Explore ${name} in miniature, from its streets and waterways to ${landmark}.`;
  const canonical = new URL("https://tinydel.0040444.xyz/");
  if (city !== "delhi") canonical.searchParams.set("city", city);
  const image = new URL(`/social/${city}-v1.jpg`, url.origin);
  const alt = `Illustrated map of ${name} in Miniature`;
  const meta = [
    ["name", "description", description],
    ["property", "og:type", "website"],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", canonical.href],
    ["property", "og:image", image.href],
    ["property", "og:image:width", "1200"],
    ["property", "og:image:height", "630"],
    ["property", "og:image:alt", alt],
    ["name", "twitter:card", "summary_large_image"],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
    ["name", "twitter:image", image.href],
    ["name", "twitter:image:alt", alt],
  ].map(([attribute, key, value]) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`);
  const shareHead = [`<title>${escapeHtml(title)}</title>`, ...meta,
    `<link rel="canonical" href="${escapeHtml(canonical.href)}">`].join("\n");
  const html = (await asset.text()).replace(/<!-- share-preview:start -->[\s\S]*?<!-- share-preview:end -->/, () => shareHead);
  const headers = new Headers(asset.headers);
  for (const name of ["Content-Length", "Content-Encoding", "ETag", "Last-Modified"]) headers.delete(name);
  headers.set("Cache-Control", restricted ? "private, no-store" : "no-cache");
  return new Response(html, { status: asset.status, headers });
}
