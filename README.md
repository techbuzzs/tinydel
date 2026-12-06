# TinyDel

An interactive Three.js miniature of Delhi NCR with an offline starting view, ten procedural landmarks, transport animation, and a Cloudflare telemetry worker.

## Run locally

Requires Node 22.12+ or 24+, and npm. The committed tiles work immediately.

```sh
npm ci
npm run dev
npm run typecheck
npm run build
npm run preview
```

Open the local URL printed by Vite. A plain Vite preview uses demonstration flights. Use the Worker preview below for public ADS-B observations.

```sh
npx wrangler dev --config wrangler.jsonc
```

## Documents

- [Functional guide](docs/FUNCTIONAL.md) describes visitor features and controls.
- [Technical guide](docs/TECHNICAL.md) covers architecture, data, telemetry and hosting.
- [Delivery status](docs/STATUS.md) records implementation, assumptions, blockers and pending work.
- [Optional inputs](inputs.md) describes provider access and deployment configuration.
- [Browser verification](docs/verification/results.json) records the automated checks.

## Refresh map data

Python 3.10+ runs the data pipeline with its standard library. Network access is required for fetching.

```sh
python pipeline/fetch_delhi_geodata.py
python pipeline/bake_delhi_tiles.py
```

The fetcher caches successful raw OSM extracts in ignored `data/raw/`. It retries a second provider and returns a nonzero exit code if any extract is unavailable. The baker retains successful extracts and fills surrounding districts with deterministic, explicitly labelled generated blocks. `public/tiles/provenance.json` records the actual result. `--full` on the fetcher requests the complete NCR bounding box and can be substantially slower and larger.

Map data © OpenStreetMap contributors, licensed under ODbL 1.0. Bundled tiles derived from OSM retain this attribution. Generated blocks, terrain, transport paths, airport geometry and landmark models are illustrative. [OpenStreetMap licence](https://www.openstreetmap.org/copyright)

## Hosting

Cloudflare Workers Static Assets serves the static app and same-origin telemetry on both public hostnames. Build with `npm run build` and deploy using the root `wrangler.jsonc`. [Primary app](https://tinydel.0040444.xyz/) · [Secondary app](https://tinydel.004044.xyz/) · [Cloudflare release guide](docs/CLOUDFLARE-RELEASE.md)

## Data in the public repository

Bundled OpenStreetMap-derived geometry is available under the ODbL. See the bundled tile provenance and transit source notes for attribution. [OpenStreetMap licence](https://www.openstreetmap.org/copyright) · [Tile provenance](public/tiles/provenance.json) · [Transit sources](docs/TRANSIT_SOURCES.md)

The licensed Delhi Transport Stack timetable index and stop-time files are supplied separately to the live build. A fresh checkout builds and runs with the bundled map, search data and public Namo Bharat station snapshot. Anyone deploying the Delhi Transport Stack schedule needs provider approval for their own use. [Import and deployment inputs](inputs.md#add-published-timetables)
