# Technical guide

The [December expansion review](REVIEW.md) covers the released city picker, 2D and optional 3D maps, language packs, mobile measurements and pending verification through `e493b39`.

## Phase 2 data and rendering

The regional bake reads Geofabrik Northern Zone OpenStreetMap data and assembled multipolygons. It clips features to 2 km tiles and preserves building height provenance, land-use classes, flyover decks and land/water rings. The airport payload preserves separate runway, taxiway, apron and terminal geometry. The renderer uses the Airport Authority of India threshold coordinates and headings for visual flight estimation. [Geofabrik Northern Zone](https://download.geofabrik.de/asia/india/northern-zone.html) · [AAI VIDP AD 2.12](https://aim-india.aai.aero.in/eAIP_Archive/22-01-2026/eAIP/IN-AD%202.1VIDP-en-GB.html)

The bundled Copernicus GLO-30 elevation grid uses roughly 250 m sample spacing. The renderer samples between grid points and exaggerates elevation by 1.5× relative to the terrain baseline. Loaded tiles own their occlusion volumes and remove them on eviction. Flyovers occupy a narrow vertical interval, so a camera ray can pass below the deck.

Track animation uses distance along connected source polylines. Each coach samples its own position and tangent. The stops and track alignment come from mapped features, while vehicle departure times, dwell and ETAs are simulated. [Transit sources and coverage](TRANSIT_SOURCES.md)

## Runtime architecture

Vite builds a static React/TypeScript app. `HudOverlay.tsx` owns UI state and instantiates `CityEngine.ts`. The engine owns Three.js resources, OrbitControls, camera state, tile streaming, lights, picking and animation. Cleanup cancels animation, disconnects resize observation, aborts requests and disposes scene geometry and materials.

`landmarks.ts` builds ten original procedural models. `Details.ts` uses instanced trees and windows and adds animated Easter eggs. `LiveEntities.ts` maintains aircraft observations and mapped-track transport animation.

The Python pipeline runs offline. Its output is served as static files. The Cloudflare Worker handles telemetry with no dependency on Z4.

## Coordinates and tiles

The local projection uses longitude 77.21 and latitude 28.63 as its origin, with 97,800 metres per longitude degree and 111,320 metres per latitude degree. This local planar approximation is adequate for a miniature and is not a survey projection.

Each tile has a 2,000-metre grid origin, source label, building polygons with heights, and classified line paths. Fetching covers ten approximately 2-km landmark extracts or the full requested bounding box with `--full`. The raw data is ignored by Git. Successful extracts are reusable across retries.

The baker clips OSM ways and multipolygons and estimates missing heights from level tags or a three-level default. Startup preloads terrain, the tile index and, for the default view, four nearby tiles from the HTML. Shared camera links request their own nearby tiles while terrain is still loading. If some tiles are late, the first usable view can render 750 ms after two tiles are built. The renderer then streams the rest of the visible area and starts loading airport, transit, events, search and live data. Up to four tiles can be in flight or queued for mesh creation.

## Rendering and resource use

An orthographic WebGL renderer uses damped controls, capped pixel ratio, directional shadows and depth testing. Radius-based streaming selects nearby tiles. Three.js frustum culling handles loaded meshes. The queue builds one tile at a time, yielding after approximately 6 ms of polygon construction. The merge/upload step is not independently time sliced, so the 6 ms value is a cooperative target rather than a guaranteed maximum frame duration.

Building polygons are merged per tile. Trees and lit windows use `InstancedMesh`. Tiles outside the view neighbourhood are released. A coarse building-height lookup is populated at footprint vertices. The tile-owned spatial grid tests ray intersections with building volumes and flyover decks. GPU depth testing handles pixel-level overlap. Canopies are outside the grid.

## Aircraft observations

The edge endpoint polls public ADS-B providers within approximately 80 km of IGI. It validates numeric fields, normalises altitude to metres, speed to metres per second and observation time to epoch milliseconds. Source ages above 60 seconds are rejected.

The browser deduplicates observations by identity and timestamp, sorts out-of-order samples and retains twelve per aircraft. Rendering uses a five-second interpolation delay and at most three seconds of bounded extrapolation. Ground speed uses a tighter bound. Implausible positional jumps are discarded. Stale aircraft are removed after sixty seconds. The visual phase engine estimates takeoff, climb, cruise, approach, landing and taxi. It applies bounded centreline corrections near published thresholds and matches nearby mapped taxiways.

## Worker caching

`/api/live` and compatibility aliases accept GET and OPTIONS. The Worker normalises every query to one fixed cache key per origin, sets a 15-second HTTP cache lifetime and coalesces concurrent upstream fetches within an isolate. The Cloudflare Cache API stores responses. Public provider failure yields a simulation status and empty observation list, allowing client demonstration flights.

Cache API entries are regional and isolate memory is local. This design reduces polling but does not guarantee a global upper request rate under viral traffic. A Durable Object or scheduled shared snapshot would be needed for globally coordinated polling. Optional Delhi OTD protobuf and licensed rail JSON inputs are documented in `inputs.md`. Missing or unavailable feeds produce labelled simulations.

## URL and storage

`#v=lon,lat,zoom,yaw,pitch&y=0&d=10000&t=auto&h=0&p=overview&l=1111111&note=` encodes view state. The camera target height and orbit distance use metres. Coordinates and camera values are validated on load. Older links keep the default camera target height, orbit distance and haze. Older six-bit layer links keep the Delhi Pulse default. The share note field accepts up to 200 characters. The URL fragment carries the entire share state.

After drawing the opening map, the app registers the service worker. The worker precaches the shell and shared data, about 2.9 MiB before HTTP compression. It then downloads the nine Central Delhi starter tiles in batches of up to three. Successful tiles are saved immediately, and subsequent visits or an online event retry missing tiles. The starter cache version follows the tile contents. Other visited tiles and timetable shards use bounded weekly caches. `VITE_*` values are public and must never contain secrets.

## Verification

```sh
npm run typecheck
npm run build
node scripts/verify.mjs
```

The browser script uses `PREVIEW_URL` when provided, otherwise localhost port 5174. Set `CHROMIUM_PATH` if using an existing browser installation instead of Playwright's expected binary. It checks WebGL canvas creation, console errors, search, navigation, layer toggles, lighting, haze and mobile overflow. Screenshots and JSON results live in `docs/verification/`.

Software-rendered Chromium is useful for functional checks. It does not establish a 60 FPS result on mobile GPUs or 1.5-million-building scalability.

## Release

The root `wrangler.jsonc` deploys the Vite build through Cloudflare Workers Static Assets and invokes telemetry on `/api/*`. Both public hostnames retain their same-origin service worker, API and share URLs. [Cloudflare release](CLOUDFLARE-RELEASE.md)
