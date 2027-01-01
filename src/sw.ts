/// <reference lib="webworker" />
import { clientsClaim } from "workbox-core";
import { ExpirationPlugin } from "workbox-expiration";
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
  type PrecacheEntry,
} from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst } from "workbox-strategies";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: PrecacheEntry[] };
declare const __TINYDEL_STARTER_IDS__: string[];
declare const __TINYDEL_STARTER_CACHE__: string;

const starterPaths = __TINYDEL_STARTER_IDS__.map((id) => `/tiles/${id}.json`);
const cacheName = __TINYDEL_STARTER_CACHE__;
const isDelhiResource = (path: string) => /^(?:\/?data\/[^/]+\.json$|\/?tiles\/(?:index|starter)\.json$|\/?assets\/(?:HudOverlay-|three-).+\.js$)/.test(path);
const isRegionalModule = (path: string) => /^\/?assets\/RegionalCityEngine-.+\.js$/.test(path);
const isLocaleModule = (path: string) => /^\/?assets\/locale-(?:hi|bn|pa|ta)-.+\.js$/.test(path);
const manifest = self.__WB_MANIFEST;
const entryPath = (entry: string | PrecacheEntry) => typeof entry === "string" ? entry : entry.url;
const delhiFiles = manifest.filter((entry) => isDelhiResource(entryPath(entry)));
const delhiRevision = JSON.stringify(delhiFiles).split("").reduce((hash, char) =>
  Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261);
const delhiCache = `miniature-delhi-${(delhiRevision >>> 0).toString(16)}`;

void self.skipWaiting();
clientsClaim();
// A pre-P1 worker can answer an old invitation with the cached map shell.
// Recover that tab once on upgrade. Leave actual games and map tabs alone.
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(
    clients => Promise.allSettled(clients.map(async client => {
      const url = new URL(client.url);
      if (!/^\/play\/(?:[a-z0-9-]+\/|late\/d0[12]\/)?$/.test(url.pathname)) return;
      const channel = new MessageChannel();
      const playing = await new Promise<boolean>(resolve => {
        const timer = setTimeout(() => resolve(false), 1200);
        channel.port1.onmessage = () => { clearTimeout(timer); resolve(true); };
        client.postMessage("tinydel:game-check", [channel.port2]);
      });
      channel.port1.close();
      if (playing || (await self.clients.get(client.id))?.url !== url.href) return;
      url.pathname = "/api" + url.pathname;
      // Navigation waits for activation, so it cannot extend this event.
      void client.navigate(url.href).catch(() => undefined);
    }))
  ));
});
cleanupOutdatedCaches();
precacheAndRoute(manifest.filter((entry) => !isDelhiResource(entryPath(entry)) && !isRegionalModule(entryPath(entry)) && !isLocaleModule(entryPath(entry))));
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys
    .filter((name) => name.startsWith("miniature-delhi-") && name !== delhiCache)
    .map((name) => caches.delete(name)))));
});
for (const page of ["blog", "contact"]) {
  registerRoute(new NavigationRoute(createHandlerBoundToURL(`${page}/index.html`), {
    allowlist: [new RegExp(`^/${page}/?(?:\\?|$)`)],
  }));
}
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html"), {
  allowlist: [/^\/(?:index\.html)?(?:\?|$)/],
}));
// These versioned, same-origin assets have the same content for navigation preloads and normal fetches.
const staticMatch = { ignoreVary: true };
registerRoute(({ url, sameOrigin }) => sameOrigin && isDelhiResource(url.pathname), new CacheFirst({ cacheName: delhiCache, matchOptions: staticMatch }));
registerRoute(({ url, sameOrigin }) => sameOrigin && isRegionalModule(url.pathname), new CacheFirst({
  cacheName: "miniature-regional-code", matchOptions: staticMatch,
  plugins: [new ExpirationPlugin({ maxEntries: 6 })],
}));
registerRoute(({ url, sameOrigin }) => sameOrigin && isLocaleModule(url.pathname), new CacheFirst({
  cacheName: "miniature-locale-code", matchOptions: staticMatch,
  plugins: [new ExpirationPlugin({ maxEntries: 4 })],
}));
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && starterPaths.includes(url.pathname),
  new CacheFirst({ cacheName, matchOptions: staticMatch }),
);
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/data/schedule/"),
  new CacheFirst({
    cacheName: "tinydel-timetables-v1",
    plugins: [new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 604800 })],
  }),
);
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/tiles/"),
  new CacheFirst({
    cacheName: "tinydel-tiles-v2",
    plugins: [new ExpirationPlugin({ maxEntries: 160, maxAgeSeconds: 604800 })],
  }),
);

let warming: Promise<boolean> | undefined;
self.addEventListener("message", (event) => {
  if (event.data !== "TINYDEL_SAVE_STARTER") return;
  warming ??= saveStarter().finally(() => { warming = undefined; });
  event.waitUntil(warming.then(
    (saved) => event.ports[0]?.postMessage({ saved }),
    () => event.ports[0]?.postMessage({ saved: false }),
  ));
});

async function saveStarter() {
  const cache = await caches.open(cacheName);
  const resources = await caches.open(delhiCache);
  const metadata = delhiFiles.map((entry) => "/" + entryPath(entry).replace(/^\//, ""));
  const savedResources = Promise.allSettled(metadata.map(async (path) => {
    if (await resources.match(path, staticMatch)) return true;
    const response = await fetch(path, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) return false;
    await resources.put(path, response);
    return true;
  }));
  const batchSize = 3;
  for (let start = 0; start < starterPaths.length; start += batchSize) {
    await Promise.allSettled(starterPaths.slice(start, start + batchSize).map(async (path) => {
      if (await cache.match(path, staticMatch)) return;
      const response = await fetch(path, {
        headers: { "X-TinyDel-Offline-Batch": String(start / batchSize + 1) },
        signal: AbortSignal.timeout(20000),
      });
      if (response.ok) await cache.put(path, response);
    }));
  }
  const saved = (await Promise.all(starterPaths.map((path) => cache.match(path, staticMatch)))).every(Boolean);
  if (saved) {
    const older = (await caches.keys()).filter((name) => name.startsWith("tinydel-starter-") && name !== cacheName);
    await Promise.all(older.map((name) => caches.delete(name)));
  }
  return (await savedResources).every((result) => result.status === "fulfilled" && result.value) && saved;
}
