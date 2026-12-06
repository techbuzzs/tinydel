# Implementation status, assumptions and blockers

## Current release · 6 December 2026 IST

Phases 2 and 3 are public through Cloudflare Workers Static Assets and the same-origin telemetry API. The original prototype notes below record the starting state. [Primary app](https://tinydel.0040444.xyz/) · [Secondary app](https://tinydel.004044.xyz/)

Remaining provider inputs are authorised Delhi OTD and rail credentials, and TMDB or venue feed configuration. Connected RRTS geometry in the bundle covers three Delhi stops per direction. The gazetteer covers 2,309 names from the supplied OSM extract. Physical-device performance at larger scales and exhaustive accessibility remain unverified. [Cloudflare release guide](CLOUDFLARE-RELEASE.md) · [Optional inputs](../inputs.md)

Updated 5 December 2026, IST.

## Delivery state

The repository contains a working, locally verified application prototype and deployment configurations. The user subsequently deferred Cloudflare work to focus on development. No public release or GitHub push is claimed.

## Implemented

| Area | Delivered |
| --- | --- |
| Frontend | React, strict TypeScript, Vite, full-screen responsive map HUD |
| Scene | Orthographic Three.js, damped pan/zoom/orbit, shadows, depth testing, tile streaming and cooperative construction |
| Geography | 85 bundled 2-km tiles, 17,892 buildings, 49 tiles containing OSM data, deterministic filler in remaining tiles |
| Pipeline | Cached OSM fetcher, provider retry, complete-NCR fetch option, deduplication, height estimation and JSON baker |
| Landmarks | Ten original simplified procedural models and facts |
| Navigation | Landmark and visible aircraft search, coordinates, R/H/N shortcuts, minimap, radius-based landmark inspector, share hash |
| Lighting | IST-hour presets, manual modes, optional illustrative haze, warm windows and airport/stadium details |
| Transit | Eleven illustrative paths, 33 simulated services, coloured rakes, basic station dwell, underground-style tubes |
| Aircraft | Public edge adapter, sorted sample buffer, duplicate/stale rejection, interpolation, bounded extrapolation, jump rejection, simplified liveries, blinking lights and ground shadows |
| Easter eggs | Kites, boats, flypast and stadium lights |
| Shared shell | Five themes, related tools, network footer, optional UPI/international support, usage tracker |
| Offline | Manifest, original icons, service worker, starter precache, visited-tile cache |
| Edge | Public ADS-B fallback chain, ten-second per-region cache, isolate request coalescing, explicit simulation response |
| Documents | Separate functional and technical guides, optional-input checklist, status and registry proposal |

## Assumptions

- The requested domains refer to the app subdomains `tinydel.004044.xyz` and `tinydel.0040444.xyz`.
- The moved directory `E:\Work\codex_el\tinydel` is the intended repository.
- The explicit solo-account restriction overrides the older workspace deployment account instructions.
- Generated scenery is acceptable as a labelled offline fallback while downloads are unavailable.
- Support destinations remain optional until the owner supplies them.
- Static assets plus edge telemetry satisfy the requirement for zero Z4 runtime load.

## Blockers and external constraints

| Item | Evidence / consequence |
| --- | --- |
| Solo governance | Accessible `solo-chassis` guidance was read. `004044-hq` and `apps-004044-hub` were not found in searched locations. No unverified account owner was invented. |
| Solo identity | No allowed GitHub handle was supplied. Git remote setup and authored commits remain pending. |
| Cloudflare login | OAuth works with an explicit account ID but lacks automatic account discovery. Publishing was subsequently deferred by the user. |
| Vercel login | The authenticated account is on the excluded list. No deployment was made with it. |
| OSM availability | Nine extracts succeeded. Airport extraction returned HTTP 502/invalid responses after retries. Generated airport scenery is bundled. |
| Commercial feeds | No keys or rail provider contract were supplied. The app continues with public aircraft and simulated transit. |
| Browser runtime | Installed Chromium differs from Playwright's default expected version. Tests use its explicit executable path. |

## Pending against the original full specification

- Complete NCR coverage and a demonstrated 1.5M-footprint / 60 FPS performance envelope.
- Surveyed elevation and water polygons, clipped multi-tile geometry, detailed land-use surfaces and canopy/flyover-aware occlusion.
- Official GTFS route polylines, station-accurate coach positioning, service calendars and real timetables. Current vehicles follow schematic curves.
- Live DTC and Indian Railways adapters, plus optional AirLabs and OpenSky adapters.
- Full aircraft flight-phase classification, ILS/runway alignment and altitude-reference reconciliation.
- More detailed landmark architecture, calibrated airline liveries and event-triggered Easter eggs.
- Live AQI, astronomical solar position and citywide night-window generation.
- Globally coordinated telemetry polling. Current Cache API caching is regional, so viral global traffic can cause more than one upstream poll per interval.
- Arbitrary place geocoding, share-note editing and a dedicated mobile theme control.
- Screen-reader-equivalent geographic navigation and broader physical-device accessibility/performance verification.
- Public deployment, hostname binding, HTTPS verification, approved solo Git commits/push and hub publication.

These items are explicit gaps in the original production-ready brief. The current implementation is a functional prototype with offline geography and a tested interaction layer.

## Verification

TypeScript checking passes. Browser automation created a 1440×1000 WebGL canvas, exercised landmark navigation, surprise navigation, lighting, layers, the source dialog and haze, and checked a 390×844 mobile layout. The captured run reported zero console/page errors and no horizontal overflow. Screenshots and exact results are retained under `docs/verification/`.

Final build and edge-test outcomes are recorded in `docs/generated/summary.md` after the last code changes.
