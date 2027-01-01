# Change summary

- 1 January 2027. Added the archival handoff and Account5 sprint wrap-up with deferred work and existing safety locks.

- 1 January 2027. Scoped the service worker's map shell to map entries and added browser checks for discovery files and offline reopening.

- 1 January 2027. Added the Q1 audit, ranked engineering backlog and growth experiment roadmap.

- 1 January 2027. Cancelled unfinished city starter fetches on another selection or browser navigation so they do not compete with the next map.

- 1 January 2027. Focused and selected the manual share link on clipboard denial, gave dialogs distinct accessible labels, and added a keyboard regression check.

- 1 January 2027. Added a generated sitemap and crawler discovery for canonical maps, guides, contact and the game hub.

- 1 January 2027. Made the CI game checks stop promptly when the production preview exits or never becomes ready.

- 1 January 2027. Unified map canonical URLs across both public domains, kept the manual share link in sync with note edits, and added PR validation for the Worker, PWA, and games.

- 31 December 2026. Archived TinyDel product, architecture, operating history and backlog for main.

- 31 December 2026. Added a private game dashboard and two local games for each city outside Delhi.

- 31 December 2026. Made the homepage Games link clickable over the map.

- 31 December 2026. Added the homepage games link, city landmark quizzes and private game statistics.

- 31 December 2026. Explicitly exclude the normalized games directory from API handling.

- 31 December 2026. Added first-click game invitations and nine new activities with local settings.

- 31 December 2026. Added [G01 static invitations](../../pilots/g01/README.md), isolated them from the offline map and verified both edition links.

- 31 December 2026. Added the [G01 offline pilot](../../pilots/g01/README.md) outside the map build with an observation sheet.

- 31 December 2026. Reordered the [roadmap](../roadmaps/README.md) around a zero-spend G01 pilot and repeatable loading checks.

- 31 December 2026. Added the [modular TinyDel roadmap](../roadmaps/README.md) for Settings, predictable loading, optional games, sharing and revenue experiments. Includes a Delhi 2D control measurement and reviewer gates. No runtime changes.

- 19 December 2026. Added the [TinyDel handover](../START-HERE.md) and linked it from AGENTS.md.

- 19 December 2026. Git now ignores local research notes under `docs/earn/`.

The [December expansion review](../REVIEW.md) covers the released city picker, 2D and optional 3D maps, language packs, mobile measurements and pending verification through `e493b39`.

- Howrah and Secunderabad open through Change city. Old city links return to the TinyDel homepage. Picker selections use browser history so Back and Forward work without publishing a city URL.

- Howrah and Secunderabad now open optional 3D scenes from their existing street maps and on-demand building footprints. Buildings use illustrative heights. The scenes include station models, Howrah Bridge and Secunderabad Clock Tower. With WebGL unavailable, selecting 3D keeps the 2D map interactive and skips the renderer and building downloads.

- Delhi opens with a lightweight, zoomable 2D Metro and landmark map. The 3D viewer opens on request or from an existing shared camera link. Added Howrah and Secunderabad 2D maps with attributed OpenStreetMap streets, railways, water and building detail. Added on-demand Punjabi and Tamil dictionaries alongside English, Hindi and Bangla, including translated Delhi map labels.

- 11 December 2026 IST. All ten regional 2D starters now encode successive coordinates as differences. Decoding reproduces the original geometry exactly and existing offline v1 packs remain readable. Delhi can display an on-demand 2D Metro and landmark map when the 3D view fails. The fallback supports zoom and city switching.

- 11 December 2026 IST. The city picker warms the regional renderer on opening and starts the selected map on click. Delhi startup defers regional landmarks and schedules. In a controlled Chrome comparison, the first Delhi-to-Patna switch fell from 2.37 s to 1.57 s. Both builds fetched the Patna starter exactly once after selection.

- 6 December 2026 IST. Added Kolkata and Bhubaneswar opening maps and optional 3D scenes, original landmark illustrations, mapped transit simulation, station search and radius discovery, airport views, operator timetable links, and browser regression coverage. See the [expansion handoff](../EXPANSION-HANDOFF.md) for source and verification details.
- 6 December 2026 IST. Added persistent Hindi and Bengali maps with on-demand dictionaries, script-aware search, localized transit and accessibility controls, and browser coverage for language caching and offline reopening.
- 6 December 2026 IST. Added Chennai’s opening map and Chennai and Bengaluru regional 3D scenes, mapped Metro and rail simulation, native-script landmark labels, operator timetable links, and mobile and desktop offline verification.
- 6 December 2026 IST. Streamed regional detail for all four expansion cities, adding sampled terrain, broader place search, mapped airport surfaces, full supplemental offline downloads, and a sourced Chennai terminal schedule. Remaining Delhi-parity gaps are recorded in the handoff.
- 7 December 2026 IST. Addressed the launch review. The city selector now shares the utility row, city icons have a fallback, and the Delhi map reports WebGL failure with disabled map controls. Transport tools distinguish details and navigation from map-layer toggles. The sources dialog explains illustrative haze and uses the correct relief multiplier. City-specific 1,200 × 630 Open Graph images use attributed map data and are emitted server-side for links including `?via=copy`. The existing hostnames are retained. If choosing a launch domain for all cities, favor a geography-neutral name such as `inminiature.in`, subject to availability and ownership checks.
  Verified with TypeScript, the production PWA build, Chromium at 1280, 390 and 320 px, forced WebGL failure, WebKit desktop and iPhone emulation for PNG downloads, and crawler-response fixtures against both configured hostnames. Live social platform rendering and physical Safari remain to be verified after deployment.
- 7 December 2026 IST. Added Patna, Gaya and Indore with their own 2D opening maps, optional offline-capable 3D scenes, original landmark models, Hindi and Bengali search aliases, mapped airport runways and simulated movement on selected transit corridors. Bhubaneswar remains available with its earlier terrain and downloadable detail. See the [expansion handoff](../EXPANSION-HANDOFF.md) for coverage and source gaps.

- 7 December 2026 IST. Merged the reviewed Cloud bundle into the Windows expansion branch while preserving the earlier desktop import record. TypeScript, the production PWA build, and all four local Chrome verification suites passed.

## Earlier desktop release notes

Recovered from the desktop verification record after the cloud branch introduced this file as a tracked summary. The Z4 section documents an earlier deployment.

### 6 December 2026 · Phase 2

Bundled 40 mapped transit variants.They include the seven requested DMRC lines and connected Namo Bharat segments. An authorised GTFS archive can supply shapes. The included RRTS geometry covers Sarai Kale Khan, New Ashok Nagar and Anand Vihar. Service timing and ETAs are simulated. Seven Delhi Pulse venues include labelled offline sample programmes.

TypeScript, Vite, desktop/mobile Chromium and offline reload passed. Browser checks rendered a 1440×1000 canvas with zero console/page errors and no 390×844 overflow. Screenshots and verification JSON are under docs/verification.

## 6 December 2026 · Phase 3

Added the 15-second `/api/live` edge response with public aircraft data, Delhi OTD GTFS-RT bus decoding and an optional rail-delay adapter. The rail adapter merges delays for the four NCR corridor stations and fills gaps with a labelled repeating simulation. Added the six-hour Delhi Pulse refresh workflow for optional TMDB India releases and public venue schedules.

Bundled 2,309 OSM-derived names in 883 spatial cells. The map can search localities, markets, stations, landmarks and current aircraft callsigns. The click radar uses 500 m, 1.5 km and 3 km radii to surface nearby places, simulated trains, aircraft, rail delays and venue listings. Share notes, watermarked PNG postcards, mobile theme selection and the sponsor/support flow are available.

`npx tsc --noEmit`, `npm run build`, protobuf and rail fixtures, Chromium desktop/mobile and offline checks passed. The browser run reported zero errors and no horizontal overflow. The static 6.4 MiB precache includes nine starter tiles and the gazetteer. Remaining city tiles are fetched as visitors explore and cached on first visit. Exact checks and captures are in `docs/verification/`.

### Z4 release

- Primary [tinydel.0040444.xyz](https://tinydel.0040444.xyz/) and secondary [tinydel.004044.xyz](https://tinydel.004044.xyz/) return HTTPS 200 for the app, manifest, JavaScript entry, gazetteer, tile provenance, and live API.
- Cloudflare and Google public DNS returned A records. Production Chromium loaded both sites and created WebGL canvases with zero page errors using Google-resolved addresses and normal certificate verification. The workstation's default DNS resolver still returned its earlier negative answer immediately after release. [Production browser results](../verification/production.json)
- Z4 serves the verified production bundle from `/opt/apps/tinydel` through the existing `nginx-proxy` and tunnel VPC service. Cloudflare Worker `tinydel-z4` serves edge telemetry and binds both custom domains. Version `13a7fc86-62cd-48b3-b51f-b5eea5812749`.
- The public API verification saw five live aircraft from the public ADS-B providers. Bus and rail provider inputs are unset and those adapters returned their labelled fallbacks. The scheduled Delhi Pulse workflow awaits an approved solo repository and optional feed secrets.
- `docs/registry-entry.json` contains the verified primary and secondary URLs. Hub publication and GitHub remote setup remain pending.

## 6 December 2026 · Pune and Delhi NCR airport release

Cloudflare Worker version `134a1745-8aa5-431e-b9fb-48b67d325970` serves both TinyDel hostnames. Pune opens with a lightweight map and loads detailed 3D on demand. The optional pack includes 8,419 mapped building footprints, five modeled landmarks, three metro corridors and two railway corridors. Metro and railway animation is simulated. Published Maha Metro service hours are shown for Purple and Aqua. The Deccan Queen links directly to eRail train 12128. Exact station departures and full Delhi-style citywide detail remain pending.

Mumbai and Pune share the same 60-second, viewer-triggered western aircraft snapshot on both hostnames. The production aircraft check returned live positions for Pune and Mumbai. The Delhi airport selector covers IGI, Hindon, Jewar and Safdarjung using Delhi's existing 80 km flight query. Changing airports made zero additional flight API requests. The Delhi provider returned no fresh aircraft during the production API check.

TypeScript, Vite build, Worker fixtures and Chromium desktop and mobile passed. The production browser run verified on-demand loading, the offline 3D reload, metro and rail controls, radar, postcard export, airport selection and the common Mumbai–Pune refresh timestamp on both domains. Opening map times were 2.15 s and 0.86 s in one fresh run per hostname. Screenshots and measurements are in docs/verification/pune-ncr-production.json and the adjoining PNG files.
