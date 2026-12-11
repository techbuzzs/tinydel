# Implementation status, assumptions and blockers

The [December expansion review](REVIEW.md) covers the released city picker, 2D and optional 3D maps, language packs, mobile measurements and pending verification through `e493b39`.

## Pune 3D and the Delhi airport selector · 6 December 2026 IST

Pune uses the existing 65 KiB gzip 2D starter. Its on-demand pack adds 8,419 building footprints across nine focus areas, mapped streets and rivers, five original landmark models, three Metro alignments, two rail corridors and a station and landmark radar. Heights come from OSM tags where available and use placeholders elsewhere. The Purple and Aqua panels show published service hours and headways. The Pink Line is displayed as a mapped alignment with phased service. Rail and metro movement is simulated. Delhi still has a broader terrain and transport data stack. Pune-wide terrain relief, full metropolitan building coverage and station-by-station live departure feeds remain pending. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [Maha Metro timetable](https://www.punemetrorail.org/time-table?lang=en-US) · [PMRDA Pink Line](https://www.pmrda.gov.in/en/pune-metro-line-3/maan-hinjawadi-shivajinagar-metro-line/)

Mumbai and Pune share a single 135 km FlyItalyADSB query and 60-second snapshot. Delhi continues to use its existing 80 km query. Hindon’s passenger terminal, Jewar and Safdarjung are shown on the map and selectable in Flight details. Airport filters are geographic and run on the same response in the browser. Flight reports do not identify origins or destinations. [Provider query limits](https://flyitalyadsb.com/data/api/docs/limits-and-errors/)

## On-demand aircraft updates · 6 December 2026 IST

Mumbai and Delhi each share a 60-second Durable Object aircraft snapshot across both hostnames. The edge cache uses the remaining lifetime of the underlying snapshot. `/api/flights?city=delhi` and `/api/flights?city=mumbai` refresh the matching region when requested. Delhi’s `/api/live?view=transit` leaves flight data out, and the original combined `/api/live` can return a saved aircraft snapshot without refreshing the provider. There is no background provider polling while a region has no active viewers.

Flight layers pause their requests in hidden tabs. Models use recent heading and speed for bounded estimated motion and ease toward new fixes. Ground estimates settle quickly. Reports one to two minutes old render as estimates, and two-minute-old positions expire. Mumbai 3D Landmarks and Delhi’s default map open with aircraft polling off. A Delhi share link that explicitly enables the Flights layer opens that view.

## Mumbai 3D and sharing · 6 December 2026 IST

Mumbai uses its existing 44 KiB gzip starter while a separate, on-demand WebGL chunk draws original Gateway of India, Taj Mahal Palace, CSMT, Bandra–Worli Sea Link and airport models. The scene has simplified shoreline and building heights. The mapped geography comes from OSM, and the routes include the Blue, Yellow, Red and Aqua lines plus Western, Central and Harbour suburban corridors. Coaches have simulated schedules. Official timetable integration, full metropolitan building coverage and additional Mumbai transit corridors remain pending, along with 3D environments for Pune, Bengaluru and Hyderabad. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [MMRDA Metro Line 1](https://www.mmrda.maharashtra.gov.in/en/projects/transport/metro-line-1/overview) · [Western Railway timetable](https://wr.indianrailways.gov.in/wr-view/HQ/Head%20Quarter/1777701192855-UP%20PTT%20W.E.F%2001.05.2026.pdf)

`/api/flights?city=mumbai` shares a Mumbai-specific Durable Object and edge cache across the two domains. It is independent of Delhi’s aircraft and transit cache. The aircraft layer clears expired reports and identifies when the feed is unavailable. Both regions use the authorized FlyItalyADSB credential with adsb.lol as a fallback. Fresh Mumbai aircraft were verified in Chromium on both hostnames. Delhi’s authenticated feed returned zero fresh aircraft at verification and showed the awaiting state. [Provider coverage and limits](https://flyitalyadsb.com/data/api/#piani) · [Credential setup](../inputs.md#contact-form-and-live-aircraft)

`/api/share-events` records only hostname, city, channel and action or attributed opening in the account’s private `miniature_share_events` Analytics Engine dataset. The endpoint validates the event, checks the request origin, and rate limits writes. Reloading the same attributed URL in a browser tab does not recount the opening. [Owner report instructions](../inputs.md#share-statistics)

## City miniatures · 6 December 2026 IST

Delhi NCR in Miniature uses an original India Gate mark. The four additional destinations have illustrated OpenStreetMap central-area views, city-specific title and postcard marks, and separate geography bundles. Vite preloads the active city’s opening data. The four new city views lazy-load a Canvas renderer and skip Delhi’s WebGL renderer and geography. The service worker caches the common shell once the map is usable. Delhi’s renderer, resources and starter tiles use a separate offline download. Preview city packs use versioned Cache Storage. All share URLs keep the current hostname and encode city and view coordinates.

| Map | Starter / detail, gzip KiB | Central building footprints |
| --- | --- | ---: |
| Mumbai | 44 / 47 | 1,719 |
| Pune | 65 / 112 | 5,281 |
| Bengaluru | 96 / 122 | 4,274 |
| Hyderabad | 89 / 107 | 4,403 |

The starter extract spans roughly 12 km across each central area and the building detail spans roughly 2.3 km. The expansion assumes that small starter maps take priority over full metropolitan coverage. Additional city transit schedules, live feeds, 3D landmark models, broader regional coverage and complete multipolygon handling remain pending. [OpenStreetMap data and licensing](https://www.openstreetmap.org/copyright)

## V2 · 6 December 2026 IST

V2 has an IGI Terminal 3 underground-station cutaway, an icon-led map dock, visible homepage navigation, an in-page contact form, creator and data credits, aircraft report ages and feed states, improved coach spacing and materials, and running-status links from station boards.

Direct contact delivery uses Cloudflare Email Sending and a private verified destination. In-app live rail delays require licensed provider access. ADS-B is best-effort without an API key. The 11 Metro and RRTS close-ups use original illustrated station geometry anchored to mapped station coordinates, and close-up train movement is simulated. [Configuration](../inputs.md)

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
