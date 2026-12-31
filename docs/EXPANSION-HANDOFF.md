# TinyDel expansion handoff

The [December expansion review](REVIEW.md) covers the released city picker, 2D and optional 3D maps, language packs, mobile measurements and pending verification through `e493b39`.

The December review records the regional city and language milestones and the verified bundle transfer. See the [project archive](context/INDEX.md) for the durable handoff.

## Starting point

Use the reviewed Pune and NCR-airport baseline on the TinyDel expansion branch. Read AGENTS.md, inputs.md and docs/STATUS.md first. The live Pune deployment has passed desktop and mobile Chromium checks on both hostnames. Pune's opening map is about 65 KiB gzip. Its larger 3D scene is fetched on demand, and can be reopened offline once saved. Pune and Mumbai use one viewer-triggered, 60-second flight snapshot. Delhi's airport selector uses one existing NCR snapshot.

Production contact and flight keys and licensed Delhi data stay in their existing deployment. Test with fixtures or permitted public data. Keep production publishing outside this expansion task.

## Milestones in order

1. **Kolkata and Bhubaneswar.** Reach Pune's level with real, attributed map data, original 3D landmarks, station and landmark search, radius discovery, and moving transit along mapped corridors. Include real station names and operator schedule links where available. Represent modes that exist in each city and distinguish simulated motion, scheduled departures and genuine live data. Verify airport coverage before enabling live status. Keep the opening map lightweight and load each city's 3D and offline detail on demand.
2. **Hindi and Bengali.** Add a persistent language selector, lazy-load the selected dictionary and translate the map controls, search, transit status, share and accessibility labels. Test script rendering, layout, fallback copy, and search for selected real names in both scripts. Keep both dictionaries off the default English load.
3. **Chennai and Bengaluru.** Add the same tested regional functionality and preserve the lightweight entry paths.
4. **Delhi-level upgrades.** Improve Kolkata, Bhubaneswar, Chennai and Bengaluru city by city. Use Delhi as the acceptance reference for broad, tile-based map detail, terrain and mapped assets, citywide search, transit and airport fidelity, truthful departure data, offline controls and share links. Record each data or coverage gap explicitly before claiming parity.

## Tests and resume

For each milestone run the TypeScript check, production build, and desktop and mobile Playwright checks. Confirm the opening map does not fetch other cities or heavy detail before it is requested. Verify city deep links, 3D and offline reopening, map and transit controls, and relevant language or source labels. Commit each verified milestone separately and record the commit, commands, outcomes, incomplete items and exact next action here. Use the same cloud task after a quota reset.

Check the five-hour quota gauge between checkpoints wherever the account makes it visible. Stop starting work at 3% remaining, save the checkpoint and end the turn. If the gauge is unavailable, save at every verified checkpoint so a quota cutoff leaves a resumable state.

## Current checkpoint

### Milestone 1 · Kolkata and Bhubaneswar · 6 December 2026 IST

- Baseline verified on `tinydel-expansion` at `8d328c9e2c6eb288f2187ae61ec3a434c7088c8b`. The tested city checkpoint is `f62687b6ff40d69bdff4e218690201360903a9ff`.
- Kolkata has a 65 KiB gzip opening pack, 9,137 scene-pack building footprints, five Metro corridors, two mapped tram corridors and the mapped Amta–Howrah rail corridor. Bhubaneswar has a 32 KiB gzip opening pack, 3,839 scene-pack building footprints, three mapped Ama Bus corridors and one regional rail corridor. Both add five original landmark models, an airport and runway view, station and landmark search, radius discovery and 3D share links. The opening view stays 2D and requests only the selected starter. The optional map code and assets are saved when used.
- OpenStreetMap contributors supply the mapped geography under ODbL 1.0. Rebuild with `python pipeline/bake_city_previews.py --city kolkata --city bhubaneswar --refresh` and `python pipeline/bake_expansion_scenes.py --city CITY --refresh`. These scripts keep raw extracts under ignored `data/raw/`. Increment pack URLs and output names when refreshing a published pack. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)
- Timetable links point to operators. The maps show simulated vehicles on mapped sections and do not provide departure predictions. On older OSM route relations with missing stop members, the baker includes named stops near the mapped corridor. CRUT route alignments and stop lists can differ from the latest Ama Bus timetable. Kolkata tram operation can be irregular, and rail/tram geometry has mapped gaps. Kolkata buses and ferries, broader rail and bus coverage, terrain and citywide search are open fidelity items. Kolkata and Bhubaneswar runway geometry exists in OSM. Live ADS-B remains disabled pending a verified scoped feed and confirmed coverage. [Kolkata Metro timetables](https://mtp.indianrailways.gov.in/offerings/schemes-and-services/view/113) · [CRUT timetables](https://linktr.ee/crut_bbsr) · [Indian Railways](https://enquiry.indianrail.gov.in/mntes/) · [WBTC trams](https://transport.wb.gov.in/about-us/department-at-a-glance/corporation/wbtc/ctc/)
- Passed `npm run typecheck`, `npm run build` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-expansion.mjs http://localhost:3000` against Vite preview. The browser check covers both cities at 1280×844 and touch/mobile 390×844, starter request isolation, optional WebGL, transit choices and source labels, stop search, radius, share URL, offline shared-view reopening and horizontal overflow.
- The five-hour quota gauge is unavailable in this Cloud session. The configured GitHub authentication is invalid and the public remote is readable. Keep checkpoint commits on the Cloud expansion branch and export only the changes after the verified baseline for desktop import.

### Milestone 2 · Hindi and Bengali · 6 December 2026 IST

- The city menu includes a persistent language selector. Hindi and Bengali use separate versioned chunks that the service worker fetches and saves on selection. English opens without either dictionary. Search matches curated names in both the current language and English. UI keys and place names with no dictionary entry use their original copy.
- The dictionaries cover shared and regional map, theme, share, route and airport controls, Delhi search, layers, radius discovery, transport and departure states, and matching accessible names. Places outside the curated set, operator-provided content, blog and contact copy, and landmark facts retain their original wording. Broader name coverage depends on authoritative spellings or sufficiently complete OSM language tags.
- Passed `npm run typecheck`, `npm run build` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-languages.mjs http://localhost:3000`. The browser checks cover each language at 1280×844 and touch/mobile 390×844, dictionary isolation, native-script searches in Kolkata and Delhi, accessible controls, fallback copy, layout and offline reload of a saved language and 3D scene.
- The tested language checkpoint is `7da0a735ac4f259a7ac69d6ff8e1f63c4a7cfb13`. The quota gauge remains unavailable.

### Milestone 3 · Chennai and Bengaluru · 6 December 2026 IST

- Chennai adds a 77 KiB gzip 2D starter and on-demand geometry including 12,669 mapped building footprints. The scene includes the Blue, Green, Yellow and Central–Airport inter-corridor Metro services, suburban South and West corridors, MRTS, airport runways, and five original models. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [Chennai Metro schedules](https://chennaimetrorail.org/time-table/) · [Southern Railway schedules](https://sr.indianrailways.gov.in/offerings/schemes-and-services/preview/757)
- Bengaluru keeps its 97 KiB gzip starter and adds a scene pack with 13,621 mapped building footprints, four Metro corridors including the operational elevated Pink Line segment, two selected rail corridors, airport runways and five original models. [BMRCL schedules](https://english.bmrc.co.in/metro-timings/) · [JICA Pink Line opening](https://www.jica.go.jp/english/overseas/india/information/press/2026/1587234_70871.html) · [Indian Railways schedules](https://enquiry.indianrail.gov.in/mntes/)
- Both cities use the common station search, radius discovery, offline detail and share formats. Transit movement is simulated on mapped sections. The operator timetable links are separate from motion. Remaining data gaps include city bus routes, complete metropolitan transit, calibrated underground elevations, airport taxiway and terminal geometry, and authorised live aviation or departure feeds. Chennai’s outer route endpoints and rail branches depend on completeness and bounds of the mapped relations.
- Passed `npm run typecheck`, `npm run build` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-expansion.mjs http://localhost:3000 chennai bengaluru`. Browser coverage includes desktop and mobile starter isolation, 3D, transit, search, radius, airport, share and offline 3D. The quota gauge remains unavailable.
- The tested southern city checkpoint is `45d1fab5ece8bfc364da30c6bb578f688f64ac34`.

### Milestone 4 · Regional fidelity · 6 December 2026 IST

The four opening maps still request only the active city’s starter. Explicitly opening 3D loads the regional overview, search index and elevation grid, then retrieves the nearby 4 km detail tiles. **Save city detail offline** caches every tile in that city’s published set and detects the saved set on reopening. Previously saved v1 scenes remain available as a fallback. The sampled Copernicus grid covers a 36 km square, extended north to Bengaluru’s airport. Footprints use mapped heights or storeys where available and approximate heights elsewhere. Demonstration vehicles follow mapped corridors and terrain. **Scheduled terminal departures** in Chennai quotes the operator’s first and last times for the four included Metro services and links to the effective 24 November timetable. This snapshot gives terminal times only. Live aircraft and departure predictions still require verified coverage and authorised data. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [Copernicus GLO-30](https://doi.org/10.5270/ESA-c5d3d65) · [CMRL terminal timetable](https://chennaimetrorail.org/wp-content/uploads/2026/11/First-and-last-train-timings_terminal_w.e.f.-24.11.2026.pdf)

| City | Detail tiles | Search records | Remaining fidelity gaps |
| --- | ---: | ---: | --- |
| Kolkata | 100 | 2,169 | Unmapped sections of tram and suburban rail, wider bus and ferry operations, river multipolygons, verified departure and aircraft data |
| Bhubaneswar | 91 | 341 | Sparse mapped stops outside selected corridors, current Ama Bus geometry-to-schedule matching, airport terminal interiors, verified departure and aircraft data |
| Chennai | 64 | 2,747 | Outer commuter branches and station entrances, coast and water multipolygons, suburban and intermediate departure schedules, verified live data |
| Bengaluru | 107 | 6,118 | BMTC route and stop matching, fuller regional rail, physical airport stands and calibrated track elevations, verified departure and aircraft data |

Tiles include district-level building coverage rather than complete metropolitan footprints. DEM samples approximate surface relief at 250 m, and transit heights are representative. Layers at some stations and airports still lack surveyed elevations, complete polygons or building interiors. The geographic changes improve fidelity while full Delhi parity remains open.

To reproduce the derived assets, install Rasterio and Shapely in a local Python environment, bake the base with `python pipeline/bake_expansion_scenes.py --city CITY`, then use `python pipeline/bake_regional_detail.py --city CITY`. Raw OSM and DEM inputs stay under ignored `data/raw/`. Advance the scene and tile URLs in `src/lib/regionalScene.ts` and the baker when refreshing a published pack. The five-hour quota gauge remains unavailable.

### Verification and next action

- Passed `npm run typecheck` and `npm run build`. The production build generated its service worker and manifest. No sourcemaps were present.
- Passed `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-expansion.mjs http://localhost:3000` against the production preview for all four cities at desktop 1280×844 and mobile/touch 390×844. This verifies initial request isolation, tile streaming, search, radius, transport, airport views and attribution, Chennai’s scheduled snapshot, sharing, complete tile caching and offline reopening.
- Passed `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-languages.mjs http://localhost:3000` for both languages at both sizes. The final browser run used Chromium 156 and all 12 checks passed.
- From the fidelity checkpoint (`git log -1 --format=%H --grep='stream regional detail'`), start the next parity pass by validating a current regional timetable for each city against its mapped stop IDs and checking the provider’s redisplay terms. Add schedule support city by city and fixture-test absence, staleness and live override before connecting any feed. In parallel with that data dependency, extend Kolkata’s river multipolygons and Kolkata and Bhubaneswar’s thinly mapped outer corridors through versioned OSM imports. Continue the same review for Chennai and Bengaluru. Seek scoped ADS-B coverage evidence for CCU, BBI, MAA and BLR before displaying any live aircraft status.

### Desktop transfer

The Cloud checkout is `/workspace/tinydel` on `tinydel-expansion`. GitHub reports HTTP 401 for the configured credential. The public `origin/tinydel-expansion` still resolves to baseline `8d328c9e2c6eb288f2187ae61ec3a434c7088c8b`. The verified transfer bundle contains the branch commits after that baseline and requires the baseline object on import.

```sh
git bundle verify /path/to/tinydel-expansion.bundle
git switch tinydel-expansion
git fetch /path/to/tinydel-expansion.bundle refs/heads/tinydel-expansion
git merge --ff-only FETCH_HEAD
```

Upload or production deployment requires a separate decision. If the desktop branch has diverged, fetch the bundle and create a temporary branch at `FETCH_HEAD` to inspect the differences before integrating them.

### Desktop import · 7 December 2026 IST

- Recovered the exact cloud bundle through the authenticated Cloud workspace. Its SHA-256 matched `f25b82380b05787e9fe9403809110a880577eb89f9b6f12fe706d41de429e694`. Verified it against the baseline and fast-forwarded the desktop `tinydel-expansion` branch through `f7a52a518f201e7d7f770b87659baacb90cadd0b`.
- The Windows checkout passed `npm run typecheck`, `npm run build`, and both browser verification scripts against a loopback production preview with the installed Chromium executable. All eight city and four language desktop/mobile checks passed. The build contains a service worker and manifest, with no sourcemap files.
- The cloud branch introduced a tracked generated summary where the desktop had an ignored file. Available earlier release notes were recovered from the desktop verification record into the tracked summary. The existing local expansion estimate remains in place.
- The import is local. The earlier verification and fidelity gaps still apply. Begin the next parity pass with the source checks listed above.

### Launch review and additional cities · 7 December 2026 IST

- The launch checkpoint is `40ee1a293e92a85be3d1060290e094bb4b4d7fe5`. It fixes the toolbar overlap, narrow-screen control density, city icon fallbacks, WebGL failure handling and the sources dialog. The share worker sets the title, description and 1,200 × 630 Open Graph JPEG for each city on copy links. Social platforms' live crawler previews and physical Safari devices still need a check against a deployed candidate. The current deployment hostnames are retained.
- Patna, Gaya and Indore initially fetch only their own 2D starters, about 37, 20 and 52 KiB gzip respectively. The existing regional 3D engine opens on demand with five original landmark models per city, station and landmark search, airport runways and offline reuse of the opened scene. Bhubaneswar retains its existing terrain, streamed detail and full detail download. [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Bihar Tourism](https://tourism.bihar.gov.in/) · [Indore district tourism](https://indore.nic.in/en/tourist-place/rajwada/)
- Patna has the mapped Blue Metro alignment and two selected rail corridors. Gaya has two selected rail corridors, and the 3D scene extends to Mahabodhi Temple in Bodh Gaya. Indore has the mapped Yellow Metro alignment. Movement is simulated. Check the Metro operators for sections in service and use the separately linked Indian Railways schedule for Patna and Gaya. The airport panels explicitly mark live aircraft coverage unverified. [Indian Railways](https://enquiry.indianrail.gov.in/mntes/)
- Passed `npm run typecheck`, `npm run build`, `node scripts/verify-added-cities.mjs http://127.0.0.1:4173` and `node scripts/verify-expansion.mjs http://127.0.0.1:4173 bhubaneswar`. Both browser suites used desktop and touch/mobile Chromium. They cover opening requests, 3D, transit, search, radius, airport and offline reopening. The Bhubaneswar regression also downloaded and verified every published detail tile offline. WebKit passed desktop and iPhone-emulated PNG postcard export. The production build emitted its service worker and manifest without sourcemaps.
- Start a future fidelity pass by confirming operating sections and schedules from the Metro operators, checking redisplay terms and matching published stop IDs to mapped stops. Then prepare versioned terrain grids and detail tiles if coverage supports them. The three added cities currently use single on-demand scene packs and lack verified live aircraft and transit feeds. The five-hour quota meter remains unavailable.

### Reviewed bundle desktop import · 7 December 2026 IST

- Verified the reviewed bundle checksum and merged its tip `000fa5ff5b29655a448f8411f68c414ccaa1eaa3` into the Windows `tinydel-expansion` branch, preserving desktop checkpoint `80be90ca2ed08c145a5e174a3e8a210d17273338`. The two documentation conflicts were resolved by retaining both sets of entries.
- Node 24.19.0 passed `npm run typecheck` and `npm run build`. The output includes the service worker and manifest and has zero sourcemaps. Installed Chrome passed `verify-launch.mjs`, `verify-added-cities.mjs`, `verify-expansion.mjs`, and `verify-languages.mjs` on a loopback Vite preview. This covered launch behavior at 1280, 390, and 320 px, copy-link crawler fixtures, forced WebGL failure, seven regional cities and both languages on desktop and emulated mobile. Local Safari, WebKit, and live social previews remain unverified.
