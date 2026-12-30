# Review and release checklist

[Roadmap](README.md) · [Module contracts](settings-and-modules.md) · [Loading budgets](loading-and-offline.md) · [Activity catalogue](games-and-revenue.md)

## First review · P0 to P3

Use the [revised sequence](README.md). Legacy R labels describe deferred engineering work. Record the following separately from the full matrix.

| Slice | Evidence required | Stop or rollback |
|---|---|---|
| P0 | T01, A01, English copy review, map credit, standalone offline file, no requests or personal data, no app bundle change | Withdraw the sample. No deployed state to change. |
| P1 | L01–L06 as applicable, N01–N02, H01–H02, P01, old worker upgrade, map-only network parity and zero added cost | Disable invitations and revert only pilot routing. Retest ordinary map and saved cities. |
| P2–P3 | Per-circle anonymous counts with missing outcomes, separate host decisions and owner hours | Repeat one correction or stop. Never infer demand from clicks alone. |
| Hosted test | C02 with no live payment integration, owner approval for external activity | No order means no custom build. |

Keep full project release checks for any public change. Record deferred Settings, metrics and commercial features as out of scope with reasons.

This is a set of proposed **future acceptance tests**. None of the new settings, activities, event endpoints or commercial modules is live as a result of this roadmap. Only the control observations in the [loading document](loading-and-offline.md) describe the present experiment.

## How to review a change

1. Identify the smallest R0–R7 slice, affected game IDs, release switches, cities and settings. List the unchanged paths and how regressions would surface.
2. Test against the same base revision, browser version, cache state, network profile and data fixture. Save detailed traces outside the application repository. Share summaries and sanitised captures only.
3. Run the cases applicable to the slice below. Include the normal map and all-features-off path in every change. Keep existing project checks. Record unavailable equipment, external approvals and untested claims explicitly.
4. Assign an owner to each failed or deferred case. Mark a gate **Pass**, **Fail**, **Blocked** or **N/A with reason**. A blank box is pending. Record the rollback route and test it before exposure.
5. Separate code review from production approval. A merged roadmap, successful build, scheduled date or passing lab test does not authorise a public release, outreach, payment collection or live-provider access.

## Acceptance matrix

| ID | Exercise | Required observation | Evidence |
|---|---|---|---|
| S01 | Fresh root with all new features disabled, then with all eligible games visible | Same opening map and dimensions. No optional feature downloads, promotion, consent prompt or new tracking. | Filmstrip, entry graph and request list |
| S02 | Open Settings from flat Delhi, Delhi 3D, a regional starter, a direct invitation and results | Consistent controls, Escape/Back and focus return. Current screen survives open/close. No hidden renderer or active modal behind it. | Phone and keyboard recording |
| S03 | Change language, theme and map download preference from both entry points | Both reflect the same state. Reload preserves the selection. Legacy keys work. No extra dictionary or map reload. | Before/after state assertions |
| S04 | Hide one game, pin Play, open it once through a link, then block invitations | Visibility, pin, permission and launch remain independent. No forced enable, save or tracking. Disabled releases remain unavailable. | Preference and route tests |
| S05 | Deny storage, supply malformed, old and future preferences, then change a setting in another tab | No crash or clobbered future version. Session-only fallback, accurate status and immediate privacy withdrawal. | Unit tests and two-tab trace |
| S06 | Reset optional preferences, erase progress and remove one saved edition separately | Each operation affects only its documented keys and caches. Saved maps, credits, locale and unrelated tabs still work. | Cache inventory comparison |
| L01 | Measure root, regional switch, direct play, Settings and offline with the [timing protocol](loading-and-offline.md) | p50, p95, spread, maxima, body bytes and failures satisfy the agreed gates. | Matched table per route |
| L02 | Watch an idle page and first worker install/update. Switch city and open Settings mid-install. | No optional asset in shared vendor, CSS, preload or precache. No stalled foreground controls. | Network log through install and chunk report |
| L03 | Delay the first city or game by 10 s. Select a second city, switch language twice and press Back. | Latest destination wins. No late frame, repeated request storm, duplicate timer, focus theft or wrong attribution. | Deterministic delayed fixture |
| L04 | Fail a chunk, stall JSON, return HTML for a missing asset, introduce a bad schema and interrupt saving | Retry/exit visible on time, no wrong score, no false saved indicator, previous complete save remains usable. | Per-failure assertions |
| L05 | Upgrade worker with two tabs open, reopen offline, exhaust storage, remove an asset and roll back | No deleted city data. Compatible saved sets reopen. Actual misses explain recovery without a loop. | Old/new application pair and cache assertions |
| L06 | Disable WebGL, simulate context loss and slow or unavailable optional providers | 2D map and eligible puzzles remain usable. Camera links fall back safely. No fabricated live status or forced renderer fetch. | Request list and fallback capture |
| N01 | Test all 13 picker entries, direct regional links, old camera links, history and fresh-tab sharing | No game parameter leakage. Howrah and Secunderabad remain picker-only. Cached and Worker navigation agree. | Route fixture matrix |
| N02 | Open an edition after midnight in India, with query reordering, duplicates, unsafe text, unknown ID and withdrawn content | Valid links preserve city, variant and edition. Invalid links cannot import unapproved files or generate arbitrary metadata. | URL round-trip and Worker HTML tests |
| T01 | Exercise each question, all scores from 0 to 3, double taps, hint, replay, keyboard, refresh and mid-round language change | One answer per question. Stable distance, explanation, score and accessible alternatives. Only permitted local progress persists. | Reducer tests and recorded playthrough |
| T02 | For each later catalogue row, verify its specific acceptance test and unsupported-city behavior | One mechanic can fail or be disabled while another plays. No global dependency on a city engine or paid service. | Per-activity fixture and capability matrix |
| H01 | Copy link, clipboard denial, native cancel, WhatsApp handoff, offline PNG, ordinary map sharing | Exact edition in text. No answer in preview. Cancel is not a send. Visible map credit in final PNG. Ordinary postcards still work. | Redacted link and actual downloaded files |
| H02 | Inspect both hostnames in Worker fixtures and then approved real previews with a fresh URL | Correct title, canonical URL, no private tags and fetchable image. A local HTML fixture alone cannot prove a crawler renders it. | Fixture results and real preview capture |
| A01 | 320, 390 and 1280 px, portrait and landscape, 200% text, all five themes, keyboard, screen reader, reduced motion | No clipping or inaccessible action. Focus remains visible. Equivalent non-visual game. Labels never disclose solutions. | Accessibility checklist and screenshots |
| A02 | English plus Hindi, Bangla, Punjabi and Tamil, missing translations and offline selected packs | Stable choices and script rendering, graceful fallback and reviewed jokes. No inactive dictionary request. | Language tests and native review |
| P01 | Default, consent, opt-out, GPC, Do Not Track, build disable, retries and offline | No unauthorised event. No note, coordinates, contacts or persistent identifier. Existing map and new game reporting remain distinct. | Sanitised payload assertions |
| P02 | Invalid event, missing binding, oversized request, cross-origin write, throttling and failed analytics | Worker rejects invalid data. No gameplay interruption. No retry flood. | Worker fixture results |
| C01 | Sponsor hidden, expired, withdrawn, unknown, missing logo, offline and unsafe or broken destination | No stale promotion, misleading badge, paid search treatment or automatic redirect. Free path always works. | Offer fixtures and rights checklist |
| C02 | Run one complete hosted session with mock participants and payments disabled | Works from a single presenter, no attendee identity needed, fallback scoring usable. Time, staff effort and fulfilment responsibilities are documented. | Host checklist and dry-run notes |

### Required checks for implementation

- Use `npm run typecheck`, `npm run build` and `npm run preview` for code changes. Check the generated manifest, icons and service worker, absence of production sourcemaps, bundle graph, install requests and offline reopening. Verify that unreleased content is absent from public artifacts.
- Start from [launch](../../scripts/verify-launch.mjs), [added cities](../../scripts/verify-added-cities.mjs), [regional expansion](../../scripts/verify-expansion.mjs) and [language](../../scripts/verify-languages.mjs) checks. Supply the intended local preview and available browser executable. Confirm each script’s assumptions and expected output paths before running. Add dedicated fixture tests for Settings, game lifecycle, share routing and Worker rejection cases.
- [Startup](../../scripts/verify-startup.mjs) and [performance](../../scripts/verify-browser-performance.mjs) scripts have specific phase, origin and hosting assumptions. Do not point a production-only case at a local preview and treat the result as equivalent. Extend coverage for flat Delhi and standalone play. Preserve old camera and offline cases.
- Follow the [existing reviewer walkthrough](../REVIEW.md#reviewer-walkthrough). Check representative optional, tiled, on-demand and preview-only cities. Use physical Android and Safari devices for launch-sensitive paths. Emulator or WebKit simulation alone is insufficient evidence for a physical device claim.
- Use synthetic or approved public fixtures and no production credentials in builds. Do not run feed refreshes, remote administration, live payments or publishing as discovery steps. Keep confidential partner records, raw telemetry and debugging logs outside public Git.

## Staged rollout and recovery

| Phase | Allow | Hold or reverse when |
|---|---|---|
| Local | Existing map plus the smallest private fixture. No new tracking or public previews. | Map-only baseline regresses, user choices are lost or game code enters the initial bundle. |
| Private preview | Approved testers, selected city and two immutable sets. Real payment disabled. Test old links against the new shell. | Testers cannot recover from failures or ownership, language, rights or privacy checks are unresolved for the proposed audience. |
| Limited public edition | Separately approved one-city release. Measure through permitted aggregates or observed tests. Keep partner and measurement switches independent. | Credible privacy, attribution, routing, data-loss or blank-screen regression. Pause rollout for a budget breach or unavailable recovery. |
| Wider release | Increase only one of city count, mechanic, language coverage or commercial scope at a time. | New segment fails its own gates. Preserve the previous working combination. |

**Recovery order**

1. Disable the narrowest affected edition, offer, event endpoint or mechanic in the approved release configuration. For a map-shell regression use the previous known-good shell and Worker pair. No remote flag service on the critical path.
2. Keep legacy map routing, old compatible assets and verified offline resources. Route withdrawn editions to an explanatory fallback. No mass cache purge or automatic reload cycle. A fully offline client can only receive a change after reconnecting.
3. Recheck root 2D, picker, camera link, same-city Back, offline reopen, previous invitation and telemetry opt-out. Confirm the partner action and unapproved requests are absent. Document which users or old clients may still be affected.
4. Fix the failing test before re-enabling. Record the build, issue, evidence, owner and a separate approval for any production operation.

## Decision record

Copy this block into each implementation review. Reference a sanitised summary of evidence, never secrets or private sales notes.

| Field | Reviewer entry |
|---|---|
| Slice, baseline and candidate revisions | Pending |
| Cities, editions, user controls, feature flags and defaults | Pending |
| Design, accessibility and native-language reviewers | Pending |
| Performance run counts, p50, p95, spread, maximum and failures | Pending |
| Foreground bytes, vendor delta, install bytes and unexpected requests | Pending |
| Test IDs passed, failed, blocked and N/A with reason | Pending |
| Privacy, data, rights and commercial sign-off where required | Pending |
| Recovery rehearsal, rollback owner and known limitations | Pending |
| Product decision, alternatives considered and follow-up date | Pending |
| Merge decision and separate release approval | Pending |
