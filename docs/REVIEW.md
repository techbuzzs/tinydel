# TinyDel expansion review · 11 December 2026

Review the functional changes from the Pune and NCR baseline `8d328c9` through `e493b39` on `tinydel-expansion`. Both TinyDel hostnames use Cloudflare Worker `tinydel-z4`. The last recorded deployment was `a8569006-55cf-4eb8-b8dc-3a8d2790d7ae`. [Functional diff](https://github.com/techbuzzs/tinydel/compare/8d328c9...e493b39) · [Original handoff and verification history](EXPANSION-HANDOFF.md)

## What shipped

| Checkpoint | Change to review |
|---|---|
| `f62687b` through `f7a52a5` | Kolkata, Bhubaneswar, Chennai and Bengaluru gained regional maps, on-demand terrain and streamed detail with offline tile storage. Hindi and Bangla added native-script labels and search. |
| `40ee1a2`, `000fa5f`, merged at `0e5d5c1` | Mobile toolbar, sources dialog, icon fallbacks and city-specific social previews. Patna, Gaya and Indore added 2D starters, optional 3D landmarks, search and mapped transport. |
| `c570ce0`, `3ba4aef` | The picker warms shared rendering code and starts the selected map request on click. Regional starter v2 stores coordinate differences and reconstructs the original paths. Compressed starters shrank 47–54%. Existing v1 packs remain readable. |
| `43c289c` | Delhi opens in 2D. An existing camera link requests 3D. Howrah and Secunderabad joined the picker. Punjabi and Tamil joined the on-demand language packs. Missing translations fall back to English. |
| `f34507d`, `e493b39` | Both nearby cities reuse starter geography in optional 3D and load footprint detail on demand. A WebGL2 check on the scene canvas precedes the renderer download. The Worker redirects historical direct entries and the client handles cached app shells. Browser history stores the picked city at the root URL. |

## Slow mobile measurements

Earlier release checks used Chromium at 390 × 844, 500 kb/s downstream, 150 kb/s upstream and 300 ms latency. Times below are individual observations in seconds. Delhi measures navigation to the first map. Bengaluru measures a first city switch in the regional starter comparison.

| Flow | tinydel.004044.xyz before → after | tinydel.0040444.xyz before → after |
|---|---|---|
| Delhi with WebGL | 16.02 → 4.43 | 16.64 → 4.17 |
| Delhi without WebGL | 15.40 → 3.75 | 15.09 → 3.89 |
| Bengaluru first switch | 2.72 → 1.72 | 3.20 → 1.90 |

Patna returned a Cloudflare edge cache hit on both hosts. A fresh browser still transfers and decodes the selected city's starter. Repeat visits can reuse local data on that origin. Earlier Howrah and Secunderabad timings covered direct entry. A fresh picker timing for those two cities remains a review item.

## Reviewer walkthrough

1. Start a fresh browser profile on each host and apply the mobile settings above. Record Delhi navigation and picker selection separately. Capture the first visible map time, transfer bytes and cache status.
2. Select Howrah and Secunderabad through **Change city**. Check zoom, Back, Forward and sharing. The address stays at the homepage and the shared link opens Delhi in a fresh tab.
3. Inspect requests before and after opening 3D. Confirm the first 2D map loads without the 3D engine or footprint pack. Check the landmark models, return to 2D, then repeat with WebGL disabled and verify zoom still works.
4. Try all four language packs from English, reload, and reopen a previously visited map offline. Check script rendering, fallback labels and which geography is available offline. Inspect locale loading in `src/lib/locale.tsx` and caching in `src/sw.ts`.
5. Compare city data labels against the handoff. Regional transit animation uses mapped corridors and simulated movement. Live aircraft coverage and station-specific departures need separate source verification. Physical Safari, native-speaker copy review and real social crawler previews remain open.

The earlier desktop import passed typecheck, production build and the launch, added-city, expansion and language browser scripts. Those results cover their recorded checkpoints. For a local review, run `npm run typecheck`, `npm run build` and `npm run preview`. The verification commands and their scope are in the handoff.
