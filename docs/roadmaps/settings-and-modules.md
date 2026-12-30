# Settings and module boundaries

[Roadmap](README.md) · [Loading guarantees](loading-and-offline.md) · [Activity IDs](games-and-revenue.md) · [Test matrix](review-and-release.md)

**Deferred until P4.** The standalone G01 test has no map shortcut, migration, registry or persistent preferences. Keep hints, sharing and saving user-initiated. If the pilot passes, add one Settings row first. The full design below is a reference for later approvals.

**Proposed interaction.** A single Settings control belongs to TinyDel’s shell, reachable from Delhi 2D, Delhi 3D, regional maps, a direct challenge and the results screen. Reuse the existing icon language and accessible labels. A failed optional panel must leave the current screen and its navigation usable.

## First visit and returning visits

1. Keep the initial map, city selection, existing download policy and camera links. Reserve space for Settings in the initial layout. On narrow screens use a labelled icon with an accessible name. Do not insert promotional controls after paint.
2. Open Settings as a lightweight sheet over the current view. Show Games, Sharing, Display, Downloads, Privacy, and Support when applicable. List available games as text with a **Play once** action, a **Show in Play** switch and an accurate availability explanation. Opening the list fetches no game.
3. A player can pin Play to the map. With the shortcut hidden, Settings remains the library. A visibility preference is separate from starting or downloading a game. No automatic game on a later normal visit.
4. Keep direct invitations usable for first-time recipients. A hidden tile stays hidden after play. **Block game invitations** is a separate, explicit preference. When blocked, fall back to the map with a short explanation and a Settings link. Do not load the game or change the preference.
5. On exit restore city, map mode, camera, selected layers, zoom and focus when available. Preserve a map snapshot as plain values. Avoid two running renderers. Direct entries return to the corresponding lightweight city map. Back must not trap a visitor in a loop.

## Proposed preferences and defaults

Defaults below apply to new functionality only. Preserve valid saved choices for all existing controls. Device preferences are local to one browser and origin.

| Section | Controls | Initial behavior | Effect and limits |
|---|---|---|---|
| Display | Theme, language, reduced motion | Existing theme and language. Follow device motion preference. | Reuse the five semantic themes. Load only the selected non-English dictionary. Applying a theme never reopens the city. Respect reduced motion even if the game requests animation. |
| Map and downloads | Current city, 2D/3D action where supported, existing automatic/manual choice, save starter, saved status | Preserve current map rules, global and per-city choices. | CityPicker and Settings must share one source of truth. Keep on-demand-only cities on demand. Saving a map never opts into a game or vice versa. |
| Games | One row per released G01–G10, Play once, individual visibility, pin Play, block invitations | Shortcut off, invitations allowed, no auto-start. Only approved games in the library. | The pinned menu contains the visitor’s visible, eligible games. If none are visible, offer “Choose games” in Settings. A disabled release cannot be enabled locally. |
| Game options | Hints, practice/replay, local progress, streaks, stamps, weekend challenges | Hints available, untimed practice. Progress, streaks and collections off. | Hints are accessible in every mode. Streaks/stamps require local progress. Explain that dependency before enabling it. No notifications. |
| Game downloads | Save this edition, remove edition, clear saved games, optional light mode | Runtime only, no speculative downloads. Light mode uses stills and skips optional reveals. | A save is per edition and locale. Show size before download and actual status after verification. Never claim a whole city is offline because a puzzle is saved. |
| Results and sharing | Preferred action, text or picture, optional 3D reveal, hide game sharing | Copy link first where available, manual text fallback. No automatic reveal, posting or share prompt. | Offer existing networks, system sharing and downloadable PNG on demand. Never put notes, exact coordinates or answers in a game URL. Ordinary map sharing is independent. |
| Privacy | Optional game counts, local progress, clear history, clear cached editions separately | Game counts off. Session-only scores without permission to save. | Honour the global build disable switch, GPC and Do Not Track. Show why unavailable. Turning counts off cancels unsent events. Clearing progress leaves saved geography and appearance intact. |
| Support and offers | Support links, show partner editions, show optional offers, keepsakes | Retain existing support destinations when configured. New promotional surfaces off. | Public visitors may hide suggestions. A direct partner edition identifies the sponsor even when promotions are hidden. If sponsorship is inseparable, offer the free edition instead. No control can remove required disclosure or credits. |
| Reset | Reset optional settings, clear progress, remove downloads | Explicit actions only | Preview scope and confirm destructive actions. Reset preferences is distinct from deletion. Never erase maps, language packs, unrelated browser data or open notes. |

**Do not expose operational switches as user settings.** Pricing, distribution dates, release state, per-city permissions, commercial rights, provider credentials, analytics destinations and rate limits belong to the owner or Worker. The player chooses whether to see, save or open a permitted feature. No owner dashboard is required for the pilot.

## Proposed module contracts

Paths in this table are design targets. Start with functions and typed data. Avoid a plugin framework or a dependency for each toggle.

| Owner and suggested location | Owns | Must stay out |
|---|---|---|
| Shell · [App](../../src/App.tsx), [main](../../src/main.tsx), `src/lib/navigation.ts` | One validated destination, history, focus restoration, shell readiness and service worker registration | Individual game rules, map generation and campaign fetches |
| Settings · `src/features/settings/`, `src/lib/preferences.ts` | Validated defaults, selectors, small local snapshot, migrations, reset and accessible panel | Importing game packages, account data or two-way copies of legacy state |
| Availability · `src/lib/activities.ts` | Tiny typed descriptors with stable ID, label key, release state, supported cities, requirements and explicit import function | Eager components, thumbnails, dictionaries, remote flag request or side effects on import |
| Play · `src/features/play/` | Common three-step viewer, accessible choices, score reducer, replay, optional local record, exit and bounds checks | Direct access to the map engine, network feeds, commercial UI or untrusted HTML |
| Mechanics · `src/features/play/modes/<id>/` | One lazy family per distinct interaction. Share the multiple-choice viewer across games with identical rules. | Copying React, Three.js, palettes or routing logic into every game |
| Edition data · `pipeline/` and `public/play/v1/` | Build-time validation, curated anchors, immutable copy, artwork and credit records | Pulling all cities, full place indexes, contact lists or private notes into the browser |
| Sharing · [ShareView](../../src/components/ShareView.tsx), [postcard](../../src/lib/postcard.ts), [preview Worker](../../worker/sharePreview.ts) | Separate map and game adapters, spoiler-free output, safe links, attribution | Triggering the renderer for a result card or exposing private share text to a crawler |
| Offline · [Vite](../../vite.config.ts), [service worker](../../src/sw.ts), proposed `src/lib/editionCache.ts` | Runtime cache partitions, explicit saves, bounded updates, availability probes and removal | New games in the core precache or deleting existing city packs |
| Measurement · proposed `worker/gameEvents.ts` and optional client | Consent checks, bounded enums, same-origin aggregate counts and rate limits | Gameplay dependency, free text, precise coordinates, direct user identifiers or conflating map and game actions |
| Commercial · optional `src/features/partners/` | Approved, expiring end cards, support, external handoff and plain unbranded fallback | Payment credentials, ranking changes, automatic navigation, ads in transit controls or an SDK at startup |

**Dependency rule.** The shell selects a destination. The destination may request its mechanic and edition in parallel. The mechanic consumes immutable inputs and returns an answer or completion. Results may invoke sharing, optional storage or a permitted offer. No feature imports another feature’s internal state. A test must fail if the default bundle or its vendor chunk contains an optional implementation.

### Proposed data shapes

```ts
type ActivityId = "late" | "impostor" | "auto" | "kite" | "river"
  | "three-pins" | "duel" | "one-stop" | "photo" | "trail"

type ActivityDescriptor = {
  id: ActivityId
  titleKey: string
  cities: readonly CityId[]
  release: "off" | "pilot" | "public"
  needs: readonly ("webgl2" | "saved-edition" | "online-offer")[]
  load: () => Promise<ActivityModule>
}

type PlayDestination = {
  kind: "play"
  city: CityId
  activity: ActivityId
  edition: string
  variant?: string
}

type StoredPlayPreferencesV1 = {
  version: 1
  pinned: boolean
  hidden: ActivityId[]
  blockInvites: boolean
  progress: boolean
  streaks: boolean
  stamps: boolean
  counts: boolean
  light: boolean
  hideShare: boolean
  preferredShare: "copy" | "native" | "whatsapp" | "choose"
  resultFormat: "text" | "picture"
  offer3DReveal: boolean
  motion: "device" | "reduced"
  weekendChallenges: boolean
  showPartners: boolean
  showOffers: boolean
}
```

These are illustrative interfaces, not final API declarations. `ActivityModule` supplies a mountable accessible view, disposal and a controlled result callback. Treat capability requirements as specific to the action, e.g. requesting a 3D photo. Basic play must work without WebGL or an online offer. Use discriminated unions for scored choices, creative postcards and hosted activities. Do not force a creative mode to manufacture a score.

### Precedence, migration and reset

1. Restrict release first. Check approved build, edition validity, city support, audience eligibility and required capabilities. Pilot access belongs in a private preview environment. A public query parameter cannot unlock an unreleased module. Exclude private content from public output entirely.
2. Check explicit user blocks and privacy restrictions. A direct approved link can request a hidden activity once. It cannot force saving, tracking, paid content, downloads or a different language preference. Use bundled availability data. No launch-blocking remote configuration.
3. Read the legacy [theme](../../src/components/ThemeSwitcher.tsx) keys `tinydel:theme` and fallback `solo-theme`, [language](../../src/lib/locale.tsx) key `tinydel:language`, and `tinydel:map-downloads` with existing city suffixes. Preserve exact key semantics. Refactor both old and new controls to consume one store before exposing duplicate UI.
4. Use a separate versioned `tinydel:play:v1` record for the small preferences. Bound reads, validate enums, deduplicate IDs and ignore unknown fields. No synchronous score history or cache scans. Never overwrite a record from a future schema with old defaults. Migrate once on successful write and test downgrade.
5. If local storage is unavailable, continue in memory, keep optional counting off and label changes as session-only. Store optional progress separately by edition, never raw guesses or notes. Cross-tab changes update preferences without resetting the active map or current question. Privacy withdrawal takes effect immediately.
6. Clear optional records by exact namespace. On denial, quota failure or interrupted removal show the actual status and a retry. A game reset must leave the [map pack cache](../../src/lib/cityPacks.ts), Delhi starter, timetable shards, active city, locale and theme intact.

## Accessibility and continuity checks

- One Settings surface at a time. Opening it closes conflicting menus. Trap focus only while modal, support Escape and platform Back, then return focus to the trigger. Preserve unsaved share text and in-progress answers. Avoid hidden controls behind the iframe.
- Test at 320, 390 and 1280 px, 200% text zoom, both phone orientations, keyboard only, reduced motion, high contrast and all five themes. Use labelled touch targets at least 44 CSS px where feasible. No essential distinction by colour alone.
- Check English, Hindi, Bangla, Punjabi and Tamil. Never show blank controls while loading a dictionary. Fall back to complete English copy for a missing puzzle translation. Review place names and humour with speakers before release.
- A person must be able to solve the same puzzle without seeing a map. Supply equivalent textual position clues, accessible confirmation, announced result and remaining choices. Do not reveal the correct answer in hidden labels.
