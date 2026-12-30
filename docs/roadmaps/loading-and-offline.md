# Loading and offline reliability

[Roadmap](README.md) · [Settings](settings-and-modules.md) · [Review tests](review-and-release.md)

## Immediate G01 isolation gate

The existing standalone sample measured 14,528 gzip bytes in one request. In 20 fresh localhost trials under the cold profile below, a scripted first answer verified on the next frame took 596 ms p50 and 621 ms p95. This is a different endpoint from map zoom. It excludes human reading and messaging latency. The 74,499-byte vendor chunk contained React, React DOM, Scheduler, Lucide and bundler helpers. The initial static graph contained no Three.js or scene code. Leave that split alone.

- P0 stays outside public assets and app imports. For P1 prefer a directly served static path such as `/play/late/d01/`. The root query format in later design notes is deferred. An unlisted address is public.
- The current worker-controlled shell returned the map for both the root query and a locally served pilot path. A test-only exclusion for `/play/` in the browser service worker restored direct access after activation and preserved offline root zoom. Also exclude the pilot from the build precache globs. Neither change alone is sufficient. Verify older controlled tabs before inviting anyone.
- Proposed standalone limit at the same profile: one self-contained HTML response, ≤20 KiB gzip through first answer, p95 ≤1 s and p95 minus p50 ≤250 ms over 20 runs. Report every failure. Measure real WhatsApp opens separately. No optional bytes on map launch, idle, worker install or update. Do not loosen the map gates below.
- Check [Cloudflare static asset billing](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) and actual routing. No extra paid execution or hosting. Keep the pilot online-only if necessary. Retain normal offline maps. If isolation fails, withhold the link and keep the local demo.

**Acceptance principle.** The same route, preferences, cache state and connection should do the same work each time. Compare the slow end of the distribution and failed attempts along with the median. A faster average cannot excuse a blank screen, background feature download or broken offline map.

## Control measurement · 31 December 2026 IST

This measurement used an isolated production build of `1c99896` with no application changes. It covers Delhi 2D only. It is a planning baseline, not production service quality or a measurement of any future game.

| Route and operation | Runs | Minimum | p50 | p95 | Maximum | p95 minus p50 |
|---|---:|---:|---:|---:|---:|---:|
| Fresh browser, Delhi root to verified zoom | 20 | 2,710 ms | 2,790 ms | 2,919 ms | 2,958 ms | 129 ms |
| Same profile, offline Delhi reopen to verified zoom | 20 | 156 ms | 175 ms | 275 ms | 277 ms | 100 ms |

All 20 fresh profiles requested **97,000 gzip body bytes** apiece through the readiness sample. In the first run these were the HTML (1,018), entry JS (5,946), theme CSS (982), shared theme JS (1,089), vendor JS (74,499), entry CSS (4,524), flat map HTML (8,696) and city icon (246). Response headers, connection overhead and later offline work are excluded. The vendor file alone accounts for about 77% of the total. Keep optional libraries out of it.

**How to reproduce the control**

1. Build the production app. Serve the static output on loopback over HTTP with gzip level 6. Use one headless Chrome process (159.0.8154.113 in this run), WebGL disabled, no CPU throttle, 390 × 844 CSS px, device scale factor 1, mobile and touch enabled. No proxy, external provider or production access required.
2. Launch 20 sequential fresh contexts. Use Chromium network emulation with 300 ms latency, 62,500 bytes/s down and 18,750 bytes/s up. Begin at navigation start. Record every asset requested and the compressed body size. Do not substitute an uncompressed preview for this byte comparison.
3. In the top frame, sample on animation frames until the flat iframe document is complete, eight SVG text labels exist and the zoom-in handler is bound. Click zoom-in on the next frame. On the following frame verify SVG width is 150% and record the top document’s elapsed time. On a changed map, keep an equivalent user-visible assertion and document the difference.
4. Remove network throttling after the cold sample, wait for service worker control, then set that context offline. Reopen the root and repeat the zoom check. Close the context before the next pair. This intentionally excludes install latency. Measure background interference separately below.
5. Use nearest-rank percentiles on unrounded observations, then round to milliseconds. For 20 samples use the 10th and 19th sorted values. Report maximum and failures as well. Record timeouts explicitly. Never drop failed runs or compare different hosts, profiles, or endpoints as one series.

The [release review](../REVIEW.md) records individual historical slow-mobile first-map times of 4.17–4.43 seconds with WebGL available. It used real hosts and a different endpoint. Do not interpret the local numbers above as a production speedup. Capture new matched samples for regional switches, 3D, languages, service worker installs and target phones in R0.

## Proposed budgets for approval

Measure on a clean control and candidate on the same machine, interleaving builds. For each gating route run at least 20 trials **per build and state**. Recheck borderline or noisy results with another 20, retaining both batches. Gate the candidate against the matched control and the absolute limits below. If the control already misses a target, record it and agree a remediation or scoped exception before release.

| Operation | Start → stop | Proposed gate |
|---|---|---|
| Cold map, Delhi and each tested regional starter | Navigation → usable local map action verified | Each p50 and p95 within 5% of matched control. Delhi local cold p95 ≤3.2 s. Cold p95−p50 ≤400 ms for Delhi and ≤control spread +150 ms for other cities. |
| Warm offline map | Offline navigation → same verified action | Delhi local p95 ≤500 ms and spread ≤250 ms. Other saved maps p95 ≤control +100 ms. Zero failed reopens for verified saves. |
| Picker switch | City click → selected map responds to zoom | p95 ≤control +150 ms and spread ≤control +150 ms. No stale labels, wrong-city frames or unselected city data. Measure picker warm-up separately. |
| Settings | Trigger → first actionable control and keyboard focus | p95 ≤150 ms for the shell. No network dependency for existing controls. Deferred optional details may show inline progress. No game bytes. |
| Cold invitation | Navigation → first valid clue, map and a working answer control | Target p50 ≤3 s, p95 ≤4 s and spread ≤750 ms on the lab profile. Total ≤135 KiB compressed through first interaction. Verify before promising this publicly. |
| Local replay or saved offline edition | Replay/open → first answer enabled | p95 ≤500 ms. A cache miss shows an actionable unavailable state rather than a spinner. |
| Input and stability | Tap → immediate local feedback, layout through later loading | p95 ≤100 ms for a tap acknowledgement. Cumulative layout shift ≤0.05 per screen. No new main-thread task over 50 ms from optional work during map interaction. |

**Hard limits independent of timing**

- Delhi map-only total increase ≤4 KiB gzip through readiness, with no new blocking round trip. Use the same compressor and inspect actual chunks. A preference to show Play permits a label and icon only.
- **Zero** game implementations, game styles, editions, partner graphics, export libraries or campaign requests on ordinary map load, idle, service worker install/update and opening Settings. No inactive city geography or unselected dictionary. Existing recognised camera links remain a separate 3D scenario.
- No WebGL, aircraft, transit, public geocoding, analytics, ads, account API or checkout requirement before the first clue. No optional telemetry delays a transition. Direct play must not load the underlying regional starter as a side effect.
- No new unhandled exceptions, permanent loaders, map flicker, duplicate activation, stale city, forced reload, horizontal overflow or automatic switch to 3D. Track failures even where recovery is possible.

## Why lazy imports alone are insufficient

| Existing code | Risk | Required design and test |
|---|---|---|
| [Vite entry preloads](../../vite.config.ts) derive a starter from `city` before React runs. | A Mumbai invitation can download a map before the challenge route is resolved. | Use a small, shared route policy for preload, Worker and client. Validate against route fixtures. Skip the city starter only on accepted direct play paths. |
| Vite assigns dependencies in `node_modules` to a shared vendor chunk, with special handling for Three.js. [main](../../src/main.tsx) imports global styles. | A lazy game dependency or CSS import can still inflate the ordinary map. | Prefer existing browser primitives. Inspect the built dependency graph, import preloads and CSS. Enforce a feature boundary in chunk allocation if needed. |
| Wide Workbox globs include JS, CSS, HTML, PNG and SVG. [sw.ts](../../src/sw.ts) filters only selected resources before precaching. | Unopened games may download on install, consume storage and contend with the second tap. | Give optional assets an explicit build namespace including their transitive chunks and CSS. Exclude those assets from the injected precache. Check both the manifest and the actual network until install settles. Fail CI if an optional asset leaks. |
| [App](../../src/App.tsx) registers the service worker after map readiness and coordinates starter downloads. | A direct challenge may never register, or registering it too early may contend with the first clue. | Share a destination-ready signal. Defer registration until the active map or challenge is usable. Keep automatic Delhi starter work tied to its existing map eligibility. |
| [Locale provider](../../src/lib/locale.tsx) and [offline helper](../../src/lib/offline.ts) can wait for worker control. | Reusing that wait for all settings or clues adds a variable delay. | Render with bundled fallback copy. Resolve only selected language packs independently. Preserve answer IDs, layout and focus on completion. |
| [App history](../../src/App.tsx) currently skips same-city popstate work and builds the next URL from the current one. | Back from an edition may do nothing, or the next city may inherit stale game parameters. | Compare the complete destination. Explicitly remove game parameters on exit, never transplant a camera hash, and test Back/Forward in the same city. |

## Predictable execution

1. **Resolve first.** Parse the destination once per navigation, read only bounded preferences and render a stable shell. Reserve the final map, question and toolbar dimensions. Acknowledge the action immediately. Never impose a minimum spinner duration.
2. **Fetch by intent.** Begin only the chosen starter or the chosen game code and edition in parallel. Deduplicate in-flight reads by immutable resource key. Keep the first three clues in one small edition. Avoid a configuration request followed by a catalogue request followed by the clue.
3. **Commit only the latest view.** Assign a monotonically increasing navigation generation. Abort abandoned fetches, detach handlers and ignore late imports, image decodes and cache results. Shared downloads continue only if another consumer needs them. Pause or dispose old renderers, timers, polling and animation frames. Do not drop a stable map while a replacement is still unusable.
4. **Recover visibly.** At 2 s show a short status in reserved space. At 8 s offer Retry and Return to map. At 15 s stop pending foreground fetches, retain any usable previous screen and report an error. No repeat navigation or retry storm. Explicit retry starts a fresh generation. Fail a known offline miss immediately.
5. **Separate background work.** First interaction outranks optional caching. No game prefetch on hover, idle, Settings open or city switch. After readiness, cap new game-save transfers at two concurrent files, pause dispatch for a new foreground action or a hidden tab and respect data-saving preferences. Never start a second automatic map cache job.
6. **Verify degraded states.** A stalled analytics request, unavailable offer or failed PNG generation leaves score, copy and map exit usable. Unsupported WebGL retains 2D. A missing optional translation uses fallback copy. A corrupt edition cannot produce a score.

## Offline and update contract

- Keep optional code and editions outside the map shell cache. Use versioned same-origin paths and a dedicated namespace such as `tinydel-play-v1`. Never store API responses, URL notes, partner redirects or remote scripts there.
- Distinguish transient use from **Saved offline**. For an explicit save, stage the required runtime, edition, assets, requested copy and credits. Check every response, type, schema and content revision. Commit a ready marker last. Revalidate the marker against actual files when reopening offline.
- Proposed initial cap is seven explicitly saved editions or 5 MiB per origin, whichever comes first, including shared dependencies counted once. Evict incomplete and unpinned transient content first. Ask which saved edition to remove if full. Never evict map data to meet a game budget.
- Preserve the last complete set when an update fails. A newer shell must read the previous supported schema or explain incompatibility. Test an old tab after worker activation, a new tab on the same origin and an older offline shell. Retain compatible immutable files during rollout. Remove obsolete assets only after the replacement is verified and active readers are safe.
- A release disable stops new online starts. An already offline device cannot receive an immediate revocation. Keep private, time-sensitive and licensed promotional material out of durable offline packs. On reconnect recheck eligibility without interrupting the map.
- Compare default, all visible, all hidden and previously saved states for at least 30 seconds after readiness and until install completes. During install open Settings, switch city, answer a clue and return. Report foreground delay, background bytes and request overlap separately.
