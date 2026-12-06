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

- Pune and NCR airport baseline was already built, deployed and verified locally and on both production hostnames. No city expansion or translation milestone is complete.
- First implementation step is to inspect the Pune scene and preview pipeline, verify current Kolkata and Bhubaneswar map and transit sources, then reuse the lightweight starter and on-demand scene boundary.
