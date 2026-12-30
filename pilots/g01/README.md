# Bas 5 minute! · Offline sample and P1 invitations

[Roadmap and decision rules](../../docs/roadmaps/README.md) · [Loading controls](../../docs/roadmaps/loading-and-offline.md)

Download [index.html](index.html) and open the local file in a browser. GitHub displays source code. No install, account, live service, location permission or internet connection is needed. In file mode Copy result copies text only. Save card creates a local PNG.

## P1 · Static browser links

After `npm run build`, run `npm run preview -- --host 127.0.0.1 --port 4271 --strictPort`. In another terminal run `node scripts/verify-g01.mjs` with Chrome installed. The test inspects WhatsApp URLs without sending a message. Open [set one](http://127.0.0.1:4271/api/play/late/d01/) or [set two](http://127.0.0.1:4271/api/play/late/d02/). These are local preview addresses.

Vite emits the two fixed editions as standalone HTML. Keep their answers stable. A new challenge needs a new ID. Links use the current origin, strip arbitrary parameters and include only the edition path and channel. Preview metadata points to the primary TinyDel host and existing Delhi art. No new backend, SDK, external font, payment or event collection. The map exit is explicit. The hosted edition requires network access.

Keep pilot files out of the shell precache and navigation fallback. Before distribution, allow the worker update to activate on returning devices. A first visit under the previous worker can still show the map. Reopen the original link after activation. Verify both hosts, static asset routing and billing, physical phones and actual WhatsApp previews separately before advertising links. A Git push does not publish a working game URL.

Local 390 px [lab profile](../../docs/roadmaps/loading-and-offline.md), 20 trials each, 31 December 2026. The map requested 97,000 gzip body bytes with no game fetch during installation. Cold zoom p50/p95 was 2,758/2,794 ms and offline zoom was 154/186 ms. The first edition used one 15,095-byte gzip response. A scripted answer including feedback took 654/795 ms p50/p95. These timings exclude human reading time.

## Run the first observation

Give the player the file without explaining the pins. Use set 1 for everyone. Keep set 2 for voluntary replay. The fictional messages start at India Gate. Distances are approximate straight lines to public anchors, never travel times.

| Circle | Invited | First answers | Unaided finishes | Voluntary replays | Unclear clue or control |
|---|---|---|---|---|---|
| A | | | | | |
| B | | | | | |
| C | | | | | |

Record totals only. Built-in hints are allowed. A completion means reaching the score without coaching. Do not count copies, downloads or requests as actual forwards. Leave recipient metrics pending until P1.

## Reviewer checks

- Disable networking. Tap a pin and try a direction button using Enter. Both should reveal the place once. Check the hint, wrong answer, focus order and score.
- Try all four scores, both sets and replay. Check narrow screens and zoom. Save a card and inspect the source credit and absence of answers. Deny clipboard permission and check the fallback.
- Verify the ordinary map entry and precache contain no pilot code or artwork. Check both hosted paths separately.

For maintainers, the SVG network comes from the [flat Delhi map](../../public/maps/delhi-2d-v1.html) and the locations from [Delhi anchors](../../src/data/city.ts). Metro geography © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Keep these credits in the view and exported image. The sample is frozen for review. Do not refresh geography during a test.
