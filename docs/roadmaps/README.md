# TinyDel roadmap · Optional play, sharing and revenue

## Implementation update · 31 December 2026

The owner expanded the pilot to include playable G02–G10 prototypes. This supersedes the freeze below for static samples only. Keep the 12-person test focused on G01. Count starts, completions and voluntary shares manually by edition. Keep other games out of that denominator. Payment, sponsor outreach, partner content and analytics remain separate decisions.

- Share [edition one](https://tinydel.0040444.xyz/api/play/late/d01/?via=whatsapp) or [edition two](https://tinydel.0040444.xyz/api/play/late/d02/?via=whatsapp) on the TinyDel host. Pre-P1 service workers already exclude /api/ from navigation fallback. Cloudflare serves /api/play/* as static assets. Preserve that exception and keep the original /play/ URLs for compatibility. Old invitations may open the cached map until the new worker activates.
- The homepage Games link opens /play/ online. Each map city has a landmark quiz and the game library has local visibility settings. The owner can read played, completed and share action totals in the existing private Cloudflare Analytics Engine dataset. See [the report instructions](../../inputs.md#game-statistics). Game visibility is local to this browser. A direct invitation still works when hidden. No games enter map precache. No paid service, registration or prize pool.
- G02–G05 cover geography, a friend’s hidden auto, visual search and river banks. G06–G10 cover a postcard, pass-and-play duel, station quiz, illustrated photo and sample trail. These test the mechanics in English. The illustrated photo uses SVG. No camera, live multiplayer, 3D scene or sponsor is required.
- Build and preview on port 4271. Run node scripts/verify-g01.mjs and node scripts/verify-games.mjs. Also retest both invitations with a pre-P1 controller, offline map zoom and cold map requests. Reject a build if a map visit downloads game assets. For rollback restore the previous Worker version and stop distributing the new paths until restored.

**Review draft · 31 December 2026 IST · Baseline `1c99896` on `tinydel-expansion`**

TinyDel should still open as a map. The pilot starts through a direct invitation. Settings integration comes later. For someone who never plays, the app should download no game assets, show no promotions and retain the same offline map. Every optional feature needs an independent off switch.

This is a design and delivery plan. This change ships documentation only. It enables no features, analytics, payments, outreach or deployment. Dates below are proposed windows after approval. A failed gate moves the dates.

## Review in this order

| Reviewer | Document | Decision requested |
|---|---|---|
| Product, UX, accessibility | [Settings and module boundaries](settings-and-modules.md) | Are existing controls preserved? Can a player discover, use once, hide or clear each feature without disturbing the map? |
| Frontend, platform, performance | [Loading and offline reliability](loading-and-offline.md) | Are optional bytes excluded from both startup and service worker install? Are tail latency, races and failures measurable? |
| Game design, editorial, partnerships | [Games and revenue experiments](games-and-revenue.md) | Does the first three-tap game justify a second? Are the ten ideas and paid offers independently testable? |
| QA, privacy, release owner | [Review and release checklist](review-and-release.md) | What evidence blocks a merge or rollout? Can an older client and a saved city survive a rollback? |

**First approval covers P0 only.** Review one item at a time. See the G01 sequence below.

## Existing behavior to protect

- [App](../../src/App.tsx) opens Delhi in a flat SVG iframe. A camera hash requests the richer view. [Regional maps](../../src/ui/CityPreview.tsx) open from starter data, with different detail support by [city](../../src/lib/cities.ts). Opening a game must not initialise a hidden map engine.
- [Change city](../../src/components/CityPicker.tsx) currently includes language and download options. Keep those routes into the same preferences. Preserve five themes, English and the four optional language packs.
- [Main entry](../../src/main.tsx) and the [edge entry](../../deploy/cloudflare/worker.ts) both enforce picker-only navigation. Howrah and Secunderabad stay at the root. A shared homepage link opens Delhi in a fresh tab.
- [Current share actions](../../src/components/ShareView.tsx) and [private aggregate counts](../../worker/shareEvents.ts) are map features. Keep map links, postcards and their reporting semantics intact. A new game does not silently inherit permission to collect events.
- Keep existing [expansion priorities](../EXPANSION-HANDOFF.md), [transit limitations](../TRANSIT_SOURCES.md), [review walkthrough](../REVIEW.md) and [release inputs](../../inputs.md). Independent city coverage work can continue. No new feed, blanket 3D expansion or remote API is a prerequisite for play.

## G01 first · ₹0 incremental spending

**Approve one experiment, not a platform build.** These phases supersede the previous R0–R7 dependencies. Retain the detailed engineering documents as conditional specifications. Existing map and offline safeguards apply immediately. No accounts, new domains, paid services, ads, prizes, feed refreshes, checkout or new analytics. Track owner hours separately. Cap initial engineering at one day. If a public link needs paid infrastructure or a platform rewrite, keep the demo local.

| Order | Deliverable | Gate and stop condition |
|---|---|---|
| P0 · First | One self-contained Delhi G01 sample outside the app build. Three fictional messages, three pin choices per message, hints, distance, score and a spoiler-free card. | Verify a complete round without network, WebGL, tracking or map changes. Use for observed sessions and buyer demos immediately. |
| P1 · Second | After P0, add an immutable invitation to one edition, explicit WhatsApp and copy actions, preview metadata and a map exit. Keep ordinary map startup identical. | Follow the [isolation checks](loading-and-offline.md). Never send a file URL. No public test before release approval and real preview checks. |
| P2 · First week | Observe 12 first-time starters across three unrelated circles. Use WhatsApp as the entry channel. Assume no traffic from Settings. | Nine unaided finishes, two voluntary senders and one confirmed recipient start justify a second cohort. If only a local demo is available, forwarding remains untested. |
| Commercial test · In parallel with P0 | Demonstrate one hosted Delhi team round to five office organisers in the same segment. Use existing meetings and A/B/C chat answers. Test one fixed quote and a dated paid commitment. | One paid booking justifies preparing a 15-minute session. Count all preparation and selling time. No platform or custom artwork before demand. Obtain outreach approval separately. |
| P3 · Repeat | Repeat with independent groups. Change one issue per run. Use the [measurement rules](games-and-revenue.md). | After at least 100 observed starts and 100 observed finishes, require ≥70% completion and ≥15% link-action rate on their respective denominators before map integration. Report unknown outcomes separately. |
| P4 · Conditional integration | Only after P3 and evidence of repeat demand, add one Settings entry with an independent off switch. Preserve previous preferences and default map behavior. | Require the full [review matrix](review-and-release.md). Introduce a registry only when a second approved activity needs it. |

## Decisions after the pilot

- Low completion → observe the first confusing tap, simplify one clue or label and repeat. Good completion but few sends → change the result or invitation. Sends without starts → test previews, old service workers and the landing path before judging the game.
- Paid demand without forwarding → deliver the hosted round without a consumer platform. Sharing without buyers → continue only free, time-boxed tests. Neither signal after one focused retest → park the experiment.
- Freeze G02–G10, other revenue models, new cities for play, broad vendor optimisation, daily schedules, R5 analytics and shared Settings migration. Reopen one item per review with evidence, cost, owner and rollback. No automatic 30/60/90-day expansion.

## Decisions for reviewers to record

| Question | Proposed default | Evidence that would change it |
|---|---|---|
| After P3, how visible should Play be? | Settings lists released activities. An optional pinned shortcut is off initially. Opening an invitation once does not pin it. | Poor discovery in first-use sessions may justify a tested, fixed-size entry. No automatic pop-up. |
| Which takes priority, the map or a saved activity? | Normal navigation always opens the chosen map. Explicit valid invitations get a light standalone entry. | A repeat-use cohort requests a dedicated launch shortcut. Keep the normal root stable. |
| Do we need a server for game state? | Curated static editions, local scoring and optional local saves. | A paid requirement for verified results or synchronised play needs a separate design and abuse review. |
| What funds the work? | A host pays for a prepared experience. Free maps, standard postcards and basic play stay available. | Proven demand for a repeat order, local sponsor or optional keepsake. No paid search ranking. |
| What is outside this plan? | Accounts, public leaderboards, real-time multiplayer, cash prizes, user location, new live-data contracts, an ad SDK and a public data API. | Separate evidence, ownership, privacy and operating-cost review. |

Reviewers can approve individual rows and leave later rows pending. Record dissent, owner, evidence and follow-up with the [decision template](review-and-release.md#decision-record).
