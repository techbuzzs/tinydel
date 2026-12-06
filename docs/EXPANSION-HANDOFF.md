# TinyDel expansion handoff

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

### Milestone 1 · Kolkata and Bhubaneswar · 7 December 2026 IST

- Baseline verified on `tinydel-expansion` at `8d328c9e2c6eb288f2187ae61ec3a434c7088c8b`. The tested city checkpoint is `f62687b6ff40d69bdff4e218690201360903a9ff`.
- Kolkata has a 65 KiB gzip opening pack, 9,137 scene-pack building footprints, five Metro corridors, two mapped tram corridors and the mapped Amta–Howrah rail corridor. Bhubaneswar has a 32 KiB gzip opening pack, 3,839 scene-pack building footprints, three mapped Ama Bus corridors and one regional rail corridor. Both add five original landmark models, an airport and runway view, station and landmark search, radius discovery and 3D share links. The opening view stays 2D and requests only the selected starter. The optional map code and assets are saved when used.
- OpenStreetMap contributors supply the mapped geography under ODbL 1.0. Rebuild with `python pipeline/bake_city_previews.py --city kolkata --city bhubaneswar --refresh` and `python pipeline/bake_expansion_scenes.py --city CITY --refresh`. These scripts keep raw extracts under ignored `data/raw/`. Increment pack URLs and output names when refreshing a published pack. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright)
- Timetable links point to operators. The maps show simulated vehicles on mapped sections and do not provide departure predictions. On older OSM route relations with missing stop members, the baker includes named stops near the mapped corridor. CRUT route alignments and stop lists can differ from the latest Ama Bus timetable. Kolkata tram operation can be irregular, and rail/tram geometry has mapped gaps. Kolkata buses and ferries, broader rail and bus coverage, terrain and citywide search are open fidelity items. Kolkata and Bhubaneswar runway geometry exists in OSM. Live ADS-B remains disabled pending a verified scoped feed and confirmed coverage. [Kolkata Metro timetables](https://mtp.indianrailways.gov.in/offerings/schemes-and-services/view/113) · [CRUT timetables](https://linktr.ee/crut_bbsr) · [Indian Railways](https://enquiry.indianrail.gov.in/mntes/) · [WBTC trams](https://transport.wb.gov.in/about-us/department-at-a-glance/corporation/wbtc/ctc/)
- Passed `npm run typecheck`, `npm run build` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-expansion.mjs http://localhost:3000` against Vite preview. The browser check covers both cities at 1280×844 and touch/mobile 390×844, starter request isolation, optional WebGL, transit choices and source labels, stop search, radius, share URL, offline shared-view reopening and horizontal overflow.
- The five-hour quota gauge is unavailable in this Cloud session. The configured GitHub authentication is invalid and the public remote is readable. Keep checkpoint commits on the Cloud expansion branch and export only the changes after the verified baseline for desktop import.

### Milestone 2 · Hindi and Bengali · 7 December 2026 IST

- The city menu includes a persistent language selector. Hindi and Bengali use separate versioned chunks that the service worker fetches and saves on selection. English opens without either dictionary. Search matches curated names in both the current language and English. UI keys and place names with no dictionary entry use their original copy.
- The dictionaries cover shared and regional map, theme, share, route and airport controls, Delhi search, layers, radius discovery, transport and departure states, and matching accessible names. Places outside the curated set, operator-provided content, blog and contact copy, and landmark facts retain their original wording. Broader name coverage depends on authoritative spellings or sufficiently complete OSM language tags.
- Passed `npm run typecheck`, `npm run build` and `CHROMIUM_PATH=/usr/bin/chromium node scripts/verify-languages.mjs http://localhost:3000`. The browser checks cover each language at 1280×844 and touch/mobile 390×844, dictionary isolation, native-script searches in Kolkata and Delhi, accessible controls, fallback copy, layout and offline reload of a saved language and 3D scene.
- The language checkpoint is the commit introducing this section (`git log -1 --format=%H --grep='Hindi and Bengali'`). The quota gauge remains unavailable.

### Next action

Add Chennai and upgrade the existing Bengaluru preview. Verify the mapped Metro, suburban or regional rail, airport and bus sources before picking corridors. Extend the existing OSM scene baker, optional regional resource boundary, original landmark renderer and city configuration. Test both cities using the regional regression script and rerun the language checks for the shared controls. Commit the tested milestone before beginning Delhi-level tile and terrain work.
