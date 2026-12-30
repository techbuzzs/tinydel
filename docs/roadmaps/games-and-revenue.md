# Games and revenue experiments

[Roadmap](README.md) · [Settings](settings-and-modules.md) · [Loading budgets](loading-and-offline.md) · [Review gates](review-and-release.md)

**Pilot scope.** Only G01 and the hosted team offer are active proposals. The other rows are parked. The [decision sequence](README.md) takes precedence over later implementation suggestions. One fixed set is sufficient for the first test. Keep any second set for a repeat session.

### Manual observation before instrumentation

Record per circle only the invited count, deliberate first answers, unaided completions, link actions, voluntary confirmations of sending, confirmed recipient starts and missing outcomes. In-game hints are allowed. Count each person once per set. Never inspect private chats. Nine of twelve clears 70%. Two sends and one recipient start are directional evidence only. An action is not a confirmed send. Unknown is not zero. Do not extrapolate from respondents to all invitees.

A channel tag is useful context if available. A server request can be a preview or reload, while a cached visit may generate no request. Neither establishes a completion. Keep automated events disabled. Reconsider them only when missing observations block a specific decision, with separate privacy review.

**Product hypothesis.** A familiar local joke and a challenge a specific friend can answer will generate more replies and return visits than a map view alone. Test one small game first. A hosted experience can earn revenue before there is enough recurring traffic to sell exposure.

## Activity catalogue

Each row has a stable ID for Settings, links, test fixtures and optional aggregate counts. All start unreleased. Only G01 is proposed for the first pilot. Release per city and mechanic, with individual visibility controls. An unavailable mode must explain its limitation without downloading it.

| ID and route value | Interaction and payoff | Reuse and dependencies | Acceptance test and reason to continue |
|---|---|---|---|
| G01 · `late` · Bas 5 minute! | Read three fictional texts from late friends. Locate each one. Reveal the longest “five minutes” in kilometres. | Delhi flat artwork, reviewed [place anchors](../../src/data/city.ts), choice viewer. | All three answers work offline after a save. A missed answer earns the joke. A recipient can play the identical set. Continue if players finish and invite others. |
| G02 · `impostor` · Spot the impostor | Find a landmark that travelled to the wrong city overnight. Reveal where it belongs. | Curated stills or icons, choice viewer, explicit play-only illustration. | Exactly one misplaced item. No edits to real map data. Compare newcomer completion with G01. |
| G03 · `auto` · Hide my auto | Pick a public hiding spot and preset clue. A friend gets two guesses and can hide the next one. | Curated scene variants, invitation adapter, no arbitrary pins. | Opening the link reproduces the scene. No name, private address or free text. Count recipients making a new challenge. |
| G04 · `kite` · Kite detective | Find a different kite over the Red Fort, a boat or an extra train. Earn a stamp. | Original [scene details](../../src/scene/Details.ts), static illustrated fallback, optional local progress. | Still and reduced-motion versions are solvable. Record replay across successive weekly hunts. |
| G05 · `river` · Which side of the river? | Compare two public landmarks and reveal their geographic relationship. | Reviewed positions and river geometry, choice viewer. | Reject ambiguous bends, islands and incorrect labels. Test as a classroom or hosted tie-breaker. |
| G06 · `three-pins` · My city in three pins | Choose three approved public places to make a memory card. A friend can make a different one. | Curated place IDs and export adapter. No scoring required. | No home, school or precise personal pin entry. Check attribution on the downloaded file. Measure creation and saves before offering paid artwork. |
| G07 · `duel` · Delhi vs Mumbai | Solve the same mixed-city set and compare team scores for a weekend. | Delhi and Mumbai editions, presenter sheet first. Aggregate reporting requires separate approval. | Both groups get equal questions and scoring. Display denominators. Avoid declaring a winner on sparse or unequal samples. Test whether a second group joins. |
| G08 · `one-stop` · One-stop mystery | Identify a station using static corridor clues and reveal the connection. | Reviewed network snapshot, valid public station labels, [source review](../TRANSIT_SOURCES.md). | No live ETA dependency or simulated departure passed off as real. Withdraw ambiguous or stale clues. Look for repeat transit players. |
| G09 · `photo` · Miniature photographer | Match a sunset view, then make a themed postcard. | Existing camera controls, explicit 3D opt-in. Still comparison for unsupported devices. | No WebGL code before a 3D request. Export works with attribution. Compare creation and sharing against a regular postcard. |
| G10 · `trail` · Venue trail | Solve three public landmarks, then optionally open a host’s offer. | Approved copy and imagery, expiry, external booking link, unbranded fallback. | Play seated without GPS. Expired offers disappear while the free activity still works. Measure distribution and repeat orders. |

**Avoid a launch catalogue.** If G01 is too dependent on local knowledge, compare G02 using the same city and invitation channel. If people finish but seldom share, try G03. If they share but rarely return, try G04 with weekly scenes. Expand G07 only after each city has reviewed content. G08–G10 require their own data, device or commercial gates.

## G01 specification for the first review

**Setup.** You are meeting friends at India Gate. Each claims to be five minutes away. One writes, “I’m at the gate. They just changed it to 32B. Do you have a boarding pass?” The correct public anchor is IGI Airport, about 14.2 km away in a straight line. This is a fictional message, never a travel-time estimate.

- Two fixed sets of three questions for testing. Each question has three distinct labelled positions and equivalent text choices. A hint never changes the answer. No countdown, login, live location or account requirement.
- Use the first valid tap, click or keyboard submission exactly once. Lock the choices during reveal. A correct first choice earns one point. A wrong choice still shows the correct place and punchline. Keep the tally between zero and three. Going Back, rotating the screen or changing language cannot award a second point.
- Compute a straight-line distance consistently from reviewed anchors, round to 0.1 km and use the same value in the reveal and result. Do not call a routing service. Test rounding boundaries, equal distances and invalid coordinates.
- After the third reveal, show score, longest distance and one short line. For example, “Three found. Nobody’s on time.” Offer Challenge a friend, Copy, Save card, Replay and Explore this place as supported. No automatic 3D download or sponsored interruption.
- A new practice attempt resets choices and hints. Retain first-attempt results separately only when progress is enabled. A streak is based on completed distinct edition days in Asia/Kolkata. Replays, saved old editions, device clock changes and a mid-round midnight cannot manufacture extra days. Keep play informal with no cash prizes.

### Edition production and localisation

| Record | Validation before publishing |
|---|---|
| Identity | Schema version, stable edition ID, city, activity, content revision, public availability window and optional preset variant. Use an immutable path. No user-supplied fetch path. |
| Scene | Public anchor IDs, simplified artwork, projection, source revision and attribution. Confirm marker spacing and touch targets at 320 px. Exclude real labels and SVG titles that disclose answers. |
| Question | Stable ID, exact choice IDs, correct ID, clue, optional hint, reveal, accessible equivalent and explanation. Validate that each solution is among the candidates and unique. |
| Languages | Identical IDs, choices, locations and meaning across translations. Native-speaker review of humour and script layout. Fall back to the complete default clue if a translation is incomplete. |
| Distribution | Spoiler-free title and preview, social image, edition checksum, offline eligibility, rights owner and withdrawal procedure. Store review notes and commercial contracts outside public assets. |

Create seven sets before committing to a daily schedule. That means 21 checked clues per week. Track authoring and localisation time. Reduce frequency if quality or verification slips. Rotate meeting points and candidate combinations. A bad edition can be withdrawn with a clear message. Never silently change the answer under an old ID.

## Invitation and return journey

A proposed invitation looks like `/?city=delhi&play=late&set=d01&via=whatsapp`. This format is not live.

| Case | Expected behavior |
|---|---|
| Ordinary map, legacy camera or place link | Existing map and hash behavior wins on legacy links. An ambiguous link containing both an activity and camera state opens the map, discarding the activity parameters. |
| Valid edition | Validate a single allowed city, activity, edition and optional bounded variant. Start on the first clue. Resolve “today” once in IST and share the exact edition even across midnight. |
| Malformed, duplicated, unsupported, withdrawn or unpublished parameters | No arbitrary import or remote lookup. Offer an explanation and a safe return to the eligible city map. Never record a false start. |
| Howrah or Secunderabad | Retain picker-only handling in the Worker and cached shell. Do not advertise shareable city challenges until their link policy changes in a separate review. |
| Private or unavailable partner content | Do not expose a gated pack, sponsor offer or private route in public metadata. Use an approved public version or the plain map. |
| Back, Forward, refresh, same-city switch | Restore the exact activity or map destination. Remove play, set, variant, partner and attribution parameters when leaving. Keep each host’s existing origin. |

- [Worker metadata](../../worker/sharePreview.ts) should preserve edition identity in the canonical link, strip tracking tags, escape text and use versioned 1200 × 630 spoiler-free artwork. Test both configured hosts and the actual link preview in supported messaging apps before launch.
- The shared text might read “Delhi 2/3. Someone’s five minutes away was 14.2 km. Beat me before the chai gets cold.” Include the edition link. Never put the solution, identities or coordinates in query parameters. Do not treat a client-supplied score as verified.
- Follow a deliberate gesture. Use the existing channel choices and graceful copy fallback. A cancelled native share is not a send. A 1080 × 1350 PNG is an optional separate action. Credit map sources inside the file itself. A saved image alone cannot prove an invitation was opened.
- Progress and stamps remain local. No contact access, public profile, notifications, autoplay, full-screen ad or forced account creation.

## Distribution and evidence

After separate publication approval, test a short “wrong gate” teaser, a friend-to-friend message and an organiser-led group. Keep the same game for all three. Change one factor at a time. Use aggregate channel/edition labels. Host posts, paid campaigns and player invitations must be distinguishable.

**Suggested stop/go rules, not historical results**

| Question | Proposed signal | Response if weak |
|---|---|---|
| Can the first-time player finish? | ≥70 finishes per 100 first starts. Segment by language and screen class only where appropriate and sample sizes permit. | Simplify the first choice and test mobile first. |
| Will players invite someone? | ≥15 finishers with a link action per 100 finishers. Report PNG saves separately. | Test the line and recipient prompt. Check native cancellation and clipboard recovery. |
| Does an invitation create play? | ≥10 invited starts per 100 sending-edition finishes within 72 hours across three unrelated groups. | Separate the preview, landing and first-answer problems. Compare to ordinary map links. |
| Do people return? | ≥15 day-seven returns per 100 eligible consenting first-play browsers with a full observation window. | Try weekly content or hosted sessions before maintaining a daily schedule. |
| Will organisers pay? | Test 20 qualified hosts, five substantive conversations, two paid pilots and a paid repeat or dated repeat commitment. | Review distribution, buyer fit, effort and pricing. A compliment is not an order. |

Report counts and cohort exclusions alongside percentages, including the result without the largest group. Mark insufficient samples inconclusive. Referred starts divided by all starts is a useful proxy. It includes repeat visits and cannot prove sustainable viral growth.

### Measurement proposed for R5

Keep the existing [map share endpoint](../../worker/shareEvents.ts) unchanged. A separate optional Worker accepts a narrow versioned event schema with allowlisted host, city, activity, edition, source class, channel where applicable and event. Count interactive landing, first deliberate answer, completion, first link action, postcard save, referred start, first eligible play and day-seven return. Track partner impressions and outbound choices only under a separate offer review.

Deduplicate locally per session and edition. Distinguish replay from first completion. For eligible day-seven reporting store the first local day and the return flag on-device with permission. Send aggregate events without an identifier. A day-seven event belongs to the eligible cohort seven days earlier. Report storage clearing, multiple devices, opt-outs and dropped offline events as limitations. Never fabricate historical events on opt-in.

Require same-origin checks, payload size limits, request rate limits, schema rejection tests, owner-only reporting and a documented retention period before enabling counts. No raw URLs, location, notes, user or device IDs, IPs in event data, free text or clipboard contents. Use transient request metadata only as needed for existing protection. Drop failed game events without delaying play or replaying a backlog.

## Commercial modules and guardrails

All offers are proposals. Keep customer lists, pricing assumptions, individual margins and negotiations private. Settings controls visitor-facing options. The owner controls commercial release and rights.

| Module | Smallest deliverable | Evidence required before expanding |
|---|---|---|
| Hosted team game | 15-minute round in an existing event. Three three-question sets, tie-breaker, host sheet, one approved local joke. Teams can answer in their own chat. | Record delivery, headcount, staff hours including failed pitches, direct costs, paid orders and renewal. No multiplayer backend needed. |
| Hotel or tour guide | Three South Mumbai sights, illustrated card, QR and booking action owned by the operator. Optional single clue. | Compare completed bookings per 100 eligible guests against the usual message. Do not infer bookings from clicks. |
| Publisher, event or campus edition | Four weekly puzzles or a fixed venue edition with an approved sponsor credit and aggregate report. | A signed scope, distribution commitment, expiry and actual repeat demand before custom embeds or dashboards. |
| Support and digital keepsakes | Retain ordinary free cards and existing configured support links. Test optional artwork or supporter packs after saves recur. | Verify fulfilment, payment destination, fees, refunds, rights and demand before checkout development. No payment data in the client. |
| Sponsored result or local offer | One clearly labelled, optional post-result action with fixed end date. No change to a public place, map ranking or free score. | Confirm eligible exposure, clicks, cost per outcome and renewal. Never sell location history or imply endorsement. |
| Custom map, lobby display or licensed embed | Quote only for a defined customer request. Separate original artwork, upkeep and distribution rights. | Repeat buyer requirements, commercial rights and support economics before investing in a reusable API or subscription. |

Pause any paid module with expired rights, broken external destination or unknown disclosure. Always retain attribution and the free unbranded path. Check the [OSM licence](https://www.openstreetmap.org/copyright), [attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines), [tile policy](https://operations.osmfoundation.org/policies/tiles/) and [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) with the release owner. Serve prepared geography. Review derived database obligations separately. Exclude live feeds from commercial games and recheck any monetised site's provider permissions, including fallbacks, before a commercial launch.
