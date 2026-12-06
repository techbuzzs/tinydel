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

void self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
for (const page of ["blog", "contact"]) {
  registerRoute(new NavigationRoute(createHandlerBoundToURL(`${page}/index.html`), {
    allowlist: [new RegExp(`^/${page}/?(?:\\?|$)`)],
  }));
}
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html"), {
  denylist: [/^\/api\//],
}));
registerRoute(
  ({ url, sameOrigin }) => sameOrigin && starterPaths.includes(url.pathname),
  new CacheFirst({ cacheName }),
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

let warming: Promise<void> | undefined;
self.addEventListener("message", (event) => {
  if (event.data !== "TINYDEL_SAVE_STARTER") return;
  warming ??= saveStarter().finally(() => { warming = undefined; });
  event.waitUntil(warming);
});

async function saveStarter() {
  const cache = await caches.open(cacheName);
  const batchSize = 3;
  for (let start = 0; start < starterPaths.length; start += batchSize) {
    await Promise.allSettled(starterPaths.slice(start, start + batchSize).map(async (path) => {
      if (await cache.match(path)) return;
      const response = await fetch(path, {
        headers: { "X-TinyDel-Offline-Batch": String(start / batchSize + 1) },
        signal: AbortSignal.timeout(20000),
      });
      if (response.ok) await cache.put(path, response);
    }));
  }
  const saved = await Promise.all(starterPaths.map((path) => cache.match(path)));
  if (saved.every(Boolean)) {
    const older = (await caches.keys()).filter((name) => name.startsWith("tinydel-starter-") && name !== cacheName);
    await Promise.all(older.map((name) => caches.delete(name)));
  }
}
