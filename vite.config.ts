import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { regionalGames } from "./pilots/games/regional";
import { cities, cityPackPath, isPickerOnlyCity } from "./src/lib/cities";

const starterTiles: string[] = JSON.parse(
  readFileSync(new URL("./public/tiles/starter.json", import.meta.url), "utf8"),
);
const starterHash = createHash("sha256");
for (const id of starterTiles) {
  starterHash.update(id).update(readFileSync(new URL(`./public/tiles/${id}.json`, import.meta.url)));
}

export default defineConfig({
  define: {
    __TINYDEL_STARTER_IDS__: JSON.stringify(starterTiles),
    __TINYDEL_STARTER_CACHE__: JSON.stringify(`tinydel-starter-${starterHash.digest("hex").slice(0, 16)}`),
  },
  plugins: [
    {
      name: "tinydel-search-discovery",
      apply: "build",
      generateBundle() {
        const origin = "https://tinydel.0040444.xyz";
        const pages = ["/", "/blog/", "/contact/", "/api/play/"];
        for (const city of Object.keys(cities)) {
          if (city !== "delhi" && !isPickerOnlyCity(city)) {
            pages.push(`/?city=${city}`);
          }
        }
        const entries = pages.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join("\n");
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`,
        });
        this.emitFile({
          type: "asset",
          fileName: "robots.txt",
          source: `User-agent: *\nSitemap: ${origin}/sitemap.xml\n`,
        });
      },
    },
    {
      name: "tinydel-static-late-editions",
      apply: "build",
      generateBundle() {
        const template = readFileSync(new URL("./pilots/g01/index.html", import.meta.url), "utf8");
        const tracking = readFileSync(new URL("./pilots/games/events.js", import.meta.url), "utf8");
        for (const edition of ["d01", "d02"]) {
          const path = `play/late/${edition}/`;
          const canonical = "https://tinydel.0040444.xyz/api/" + path;
          const title = `Bas 5 minute! · Delhi #${edition.slice(1)} · TinyDel`;
          const description = "Three friends claim they are five minutes from India Gate. Can you find them?";
          const source = template.replace("/* GAME_EVENTS */", () => tracking).replace(/<title>.*?<\/title>/, `<title>${title}</title>
<link rel="canonical" href="${canonical}">
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="https://tinydel.0040444.xyz/social/delhi-v1.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">`);
          this.emitFile({ type: "asset", fileName: path + "index.html", source });
          this.emitFile({ type: "asset", fileName: "api/" + path + "index.html", source });
        }
        const hub = readFileSync(new URL("./pilots/games/index.html", import.meta.url), "utf8");
        const map = template.match(/<g class="network".*?<\/g>/s)?.[0];
        if (!map) throw new Error("Delhi network unavailable");
        const catalog = JSON.parse(readFileSync(new URL("./pilots/games/catalog.json", import.meta.url), "utf8")) as Record<string, string>;
        const cityData = Object.entries(cities);
        for (const [city, entry] of cityData) catalog["city-" + city] = entry.name + " landmark quiz";
        for (const game of regionalGames) catalog[game.id] = game.title;
        for (const [id, title] of Object.entries(catalog)) {
          if (id === "late") continue;
          const folder = "api/play/" + (id === "home" ? "" : id + "/");
          const source = hub.replace("/* GAME_EVENTS */", () => tracking)
            .replaceAll("__TITLE__", title).replaceAll("__PATH__", folder)
            .replace("__CITIES__", () => JSON.stringify(cities))
            .replace("__REGIONAL__", () => JSON.stringify(regionalGames.find(game => game.id === id)?.deck ?? null))
            .replace("__GAMES__", JSON.stringify(catalog)).replace("__MAP__", map);
          this.emitFile({type:"asset", fileName: folder + "index.html", source});
          this.emitFile({type:"asset", fileName: folder.slice(4) + "index.html", source});
        }
      },
    },
    {
      name: "tinydel-default-tile-preloads",
      transformIndexHtml(_html, context) {
        if (context.path !== "/index.html" && context.path !== "/") return;

        const previews = Object.fromEntries((Object.keys(cities) as (keyof typeof cities)[])
          .filter((city) => city !== "delhi" && !isPickerOnlyCity(city)).map((city) => [city, cityPackPath(city, "starter")]));
        return [{
          tag: "script",
          injectTo: "head",
          children: `{
  const previews = ${JSON.stringify(previews)};
  const city = new URLSearchParams(location.search).get("city");
  const preview = Object.hasOwn(previews, city);
  const paths = preview ? [previews[city]] : [];
  for (const path of paths) {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "fetch";
    link.crossOrigin = "anonymous";
    if (!preview && !path.endsWith("index.json") && !path.endsWith("terrain.json")) link.fetchPriority = "low";
    link.href = path;
    document.head.append(link);
  }
}`,
        }];
      },
    },
    react(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: null,
      includeAssets: [
        "icon.svg",
        "icon-192.png",
        "icon-512.png",
        "icon-maskable.png",
      ],
      manifest: {
        id: "/",
        name: "Delhi NCR in Miniature",
        short_name: "Delhi NCR",
        description: "An interactive miniature of Delhi NCR.",
        theme_color: "#e8e4ca",
        background_color: "#e8e4ca",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "icon-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      injectManifest: {
        globIgnores: ["api/play/**", "play/**", "**/node_modules/**", "sw.js", "sw.js.map"],
        maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
        globPatterns: [
          "**/*.{js,css,html,png,svg}",
          "tiles/index.json",
          "data/*.json",
          "tiles/starter.json",
        ],
      },
    }),
  ],
  build: {
    sourcemap: false,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        blog: fileURLToPath(new URL("./blog/index.html", import.meta.url)),
        contact: fileURLToPath(new URL("./contact/index.html", import.meta.url)),
      },
      output: {
        manualChunks(id) {
          if (id.includes("/three/") || id.includes("\\three\\")) {
            if (id.includes("examples")) return "three-addons";
            return id.includes("three.module.js") || id.includes("renderers")
              ? "three-renderer"
              : "three-core";
          }
          if (id.includes("node_modules")) return "vendor";
        },
      },
    },
  },
});
