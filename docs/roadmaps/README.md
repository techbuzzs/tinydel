# TinyDel roadmap · Optional play, sharing and revenue

**Review draft · 31 December 2026 IST · Baseline `1c99896` on `tinydel-expansion`**

TinyDel should still open as a map. A visitor can turn on games in Settings or choose to play an invitation once. For someone who never plays, the app should download no game assets, show no promotions and retain the same offline map. Every optional feature needs an independent off switch.

This is a design and delivery plan. This change ships documentation only. It enables no features, analytics, payments, outreach or deployment. Dates below are proposed windows after approval. A failed gate moves the dates.

## Review in this order

| Reviewer | Document | Decision requested |
|---|---|---|
| Product, UX, accessibility | [Settings and module boundaries](settings-and-modules.md) | Are existing controls preserved? Can a player discover, use once, hide or clear each feature without disturbing the map? |
| Frontend, platform, performance | [Loading and offline reliability](loading-and-offline.md) | Are optional bytes excluded from both startup and service worker install? Are tail latency, races and failures measurable? |
| Game design, editorial, partnerships | [Games and revenue experiments](games-and-revenue.md) | Does the first three-tap game justify a second? Are the ten ideas and paid offers independently testable? |
| QA, privacy, release owner | [Review and release checklist](review-and-release.md) | What evidence blocks a merge or rollout? Can an older client and a saved city survive a rollback? |

**For the first approval**, review baseline instrumentation for tests, a single shared Settings surface and a Delhi-only private pilot of *Bas 5 minute!* behind a disabled release flag. Keep public rollout, new data collection, paid placements and subsequent games as separate decisions.

## Existing behavior to protect

- [App](../../src/App.tsx) opens Delhi in a flat SVG iframe. A camera hash requests the richer view. [Regional maps](../../src/ui/CityPreview.tsx) open from starter data, with different detail support by [city](../../src/lib/cities.ts). Opening a game must not initialise a hidden map engine.
- [Change city](../../src/components/CityPicker.tsx) currently includes language and download options. Keep those routes into the same preferences. Preserve five themes, English and the four optional language packs.
- [Main entry](../../src/main.tsx) and the [edge entry](../../deploy/cloudflare/worker.ts) both enforce picker-only navigation. Howrah and Secunderabad stay at the root. A shared homepage link opens Delhi in a fresh tab.
- [Current share actions](../../src/components/ShareView.tsx) and [private aggregate counts](../../worker/shareEvents.ts) are map features. Keep map links, postcards and their reporting semantics intact. A new game does not silently inherit permission to collect events.
- Keep existing [expansion priorities](../EXPANSION-HANDOFF.md), [transit limitations](../TRANSIT_SOURCES.md), [review walkthrough](../REVIEW.md) and [release inputs](../../inputs.md). Independent city coverage work can continue. No new feed, blanket 3D expansion or remote API is a prerequisite for play.

## Proposed delivery sequence

Each row is independently reviewable. Keep shared infrastructure small enough to test with the next consumer. Do not merge all games into a common bundle.

| Change | Scope and dependency | Exit evidence | Fallback |
|---|---|---|---|
| R0 · Measure | Before UI changes, extend local browser fixtures with usable-screen marks, byte accounting and failures. | Repeatable control report for map, picker, offline and camera cases. Agree budgets before coding R1. | Keep existing tests and publish the missing baseline as a blocker. |
| R1 · Settings | R0. Consolidate current controls, add preference migration and a small typed feature registry. No game code. | Legacy preferences round-trip. All new features off. Keyboard, small screens, blocked storage and five themes pass. | Restore legacy entry points and read old keys. |
| R2 · Isolation | R1. Introduce one lazy activity slot, route parsing, cache exclusions and a disposable test fixture. | Zero optional requests on map paths through install. Failed import, stale response, old service worker and Back tests pass. | Disable the slot. Preserve ordinary links and caches. |
| R3 · Delhi private pilot | R2. One game, two fixed sets, six reviewed clues, optional hints, result and replay. No tracking or campaign. | Twelve observed testers across three circles. At least eight finish unaided and four request sharing or replay voluntarily. Loading gates pass. | Retain the map. Test one visual alternative if the geography is confusing. |
| R4 · Invitations | R3. Stable edition links, preview metadata, copy, native share, WhatsApp and a spoiler-free export. | Cross-day replay, both hosts in fixtures, real crawler and phone evidence before public distribution. No answer leaks in previews. | Suppress invitation controls independently. Preserve local play. |
| R5 · Return visits | R4. Curated schedule, optional local progress, cached editions and **separately reviewed** aggregate measurement. | Seven editions ready, opt-out and deletion pass, ongoing authoring cost recorded. Review the first eligible cohorts. | Drop to weekly sets, disable collection or resume session-only play. |
| R6 · Paid pilot | After R3. An organiser-led round can run without public analytics. Partner cards, offers or hosted campaigns require R4 and separate commercial review. | Demonstrated buyer demand, approved rights, agreed scope, distribution owner and positive contribution. | Remove the partner element. Keep free play and the unbranded card. |
| R7 · Expand | After evidence from R4–R6. Add one mechanic or one city at a time. | Per-city anchor, locale, performance and offline checks. Repeat play or a committed buyer justifies each increment. | Turn off only the failed edition, mechanic or city. |

## 90-day decision points

| Window | Focus | Decision |
|---|---|---|
| Days 1–7 | R0–R1 and test the concept privately. Start with Delhi friends, colleagues and alumni. | Do testers understand the first tap? Can Settings stay out of the map’s critical path? |
| Days 8–30 | R2–R4 in sequence. If approved, invite three independent communities. Qualify hosts for R6. | Inspect finishes and referred starts. Compare an ordinary map invitation with a direct game link. Avoid changing the city and the game in the same test. |
| Days 31–60 | R5 if cohorts return, R6 if organisers commit. | If people only play at events, invest in a repeatable host kit. If players share but recipients bounce, fix previews and entry speed before adding content. |
| Days 61–90 | R7 only for the winning path. Mumbai is the proposed second city because the landmark set already exists. | Choose a sustained game, a paid service, both if independently viable, or a single occasional challenge. No automatic expansion. |

## Decisions for reviewers to record

| Question | Proposed default | Evidence that would change it |
|---|---|---|
| How visible should Play be? | Settings lists released activities. An optional pinned shortcut is off initially. Opening an invitation once does not pin it. | Poor discovery in first-use sessions may justify a tested, fixed-size entry. No automatic pop-up. |
| Which takes priority, the map or a saved activity? | Normal navigation always opens the chosen map. Explicit valid invitations get a light standalone entry. | A repeat-use cohort requests a dedicated launch shortcut. Keep the normal root stable. |
| Do we need a server for game state? | Curated static editions, local scoring and optional local saves. | A paid requirement for verified results or synchronised play needs a separate design and abuse review. |
| What funds the work? | A host pays for a prepared experience. Free maps, standard postcards and basic play stay available. | Proven demand for a repeat order, local sponsor or optional keepsake. No paid search ranking. |
| What is outside this plan? | Accounts, public leaderboards, real-time multiplayer, cash prizes, user location, new live-data contracts, an ad SDK and a public data API. | Separate evidence, ownership, privacy and operating-cost review. |

Reviewers can approve individual rows and leave later rows pending. Record dissent, owner, evidence and follow-up with the [decision template](review-and-release.md#decision-record).
