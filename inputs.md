# Optional inputs and release checklist

The application runs with bundled geography and simulated services without credentials. Cloudflare Workers Static Assets serves both Tiny Delhi hostnames and their same-origin API.

## Provider inputs

| Input | Obtain from | Configure in | Feature and present state |
| --- | --- | --- | --- |
| `DELHI_OTD_API_KEY` | Delhi Open Transit Data access process | Worker secret or ignored `.dev.vars` | Decodes authorised `VehiclePositions.pb` bus data. Simulated buses appear when the key or provider is unavailable. |
| `RAIL_API_KEY` | A licensed rail-data provider or your normalising proxy | Worker secret or ignored `.dev.vars` | Adds live delays. The included demonstration timetable covers NDLS, DLI, NZM and ANVT. |
| `RAIL_API_URL` | The licensed provider's HTTPS JSON adapter URL | Worker secret or ignored `.dev.vars` | `GET` with `stations=NDLS,DLI,NZM,ANVT` and a bearer key. Returns `{"services":[{"trainId":"run-id","trainNumber":"12002","station":"NDLS","scheduledAt":1796550000000,"delayMinutes":8}]}` with UTC milliseconds. Supply the public five-digit `trainNumber` separately from opaque run IDs. |
| `TRANSIT_DEPARTURES_URL` | Your licensed provider adapter for stop-level departure updates | Worker secret or ignored `.dev.vars` | HTTPS endpoint returning `{"updates":[...]}`. Bus GPS remains a separate feed. |
| `TRANSIT_DEPARTURES_KEY` | Bearer credential for the optional departure adapter | Worker secret or ignored `.dev.vars` | Sent only to the configured adapter. Leave unset for a provider that allows unauthenticated access. |
| `TMDB_API_KEY` | An authorised TMDB API key or read-access token | GitHub Actions repository secret | Refreshes an India cinema release spotlight. Local screenings come from venue schedules. |
| `DELHI_VENUE_FEEDS` | The owner's verified public venue feed URLs | GitHub Actions repository secret | JSON array of `{ "venueId":"jln", "format":"rss", "url":"https://…" }`. JSON feeds supply `events` with `title`, `start`, `end`, and optional `sourceUrl`. RSS items need explicit ISO event start/end fields. |
| `AIRLABS_API_KEY` | AirLabs account dashboard | Worker secret or ignored `.dev.vars` | Optional commercial aircraft feed. Adapter is pending. Confirm current plan limits and commercial permissions directly with the provider. |
| `ADSB_LOL_API_KEY` | adsb.lol API account | Worker secret | Authenticates the Delhi NCR and Mumbai–Pune point feeds. |
| `FLYITALY_ADSB_API_KEY` | FlyItalyADSB API account | Worker secret | Primary source within 80 km of IGI. Mumbai–Pune can use it when the western credential is unset. |
| `MUMBAI_FLYITALY_ADSB_API_KEY` | FlyItalyADSB API account | Worker secret | Preferred western credential. Mumbai and Pune share one 135 km query and one 60-second Durable Object snapshot. |
| `VITE_TELEMETRY_URL` | Your deployed telemetry Worker URL ending in `/api/telemetry` | Local ignored `.env` or hosting build environment | Active. Enables a separate telemetry origin on Pages. Leave unset for root Worker hosting. |
| `VITE_UPI_ID` | Owner's public payment address | Frontend build environment | Active. Enables UPI payment link. |
| `VITE_UPI_QR_URL` | Owner's QR asset in `public/` or an HTTPS URL | Frontend build environment | Active. Shows the payment QR. |
| `VITE_SUPPORT_URL` | Owner's public Ko-fi or support URL | Frontend build environment | Active. Enables international support link. |
| `VITE_BUY_ME_A_COFFEE_URL` | Owner's published Buy Me a Coffee page | Frontend build environment | Optional override. Defaults to the supplied `tilak1` page. |
| `VITE_GITHUB_URL` | Public TinyDel source repository URL | Frontend build environment | Optional override. Defaults to `techbuzzs/tinydel`. Cloudflare Direct Upload continues to host the live build. |
| `VITE_X_URL` | Public TinyDel or creator profile on X | Frontend build environment | Optional. Defaults to the supplied creator profile. |
| `VITE_ANALYTICS_URL` | An approved TinyDel event endpoint | Frontend build environment | Optional. Site usage events are disabled when this is unset. |
| `VITE_DISABLE_TELEMETRY=1` | Local preference | Frontend build environment | Disables usage events when an analytics endpoint is configured. |

Delhi's portal publishes static and real-time transport datasets and links its access documentation. Review those terms before adding an adapter. [Delhi Open Transit Data](https://otd.delhi.gov.in/)

## Contact form and live aircraft

For server-side form delivery, enable Cloudflare Email Sending for the project's sender domain and verify the receiving mailbox in Cloudflare. Set `CONTACT_FROM` to an address on that sender domain and `CONTACT_TO` to the verified receiving address. Bind Email Sending as `CONTACT_MAIL`, restricting it to the configured sender and recipient, and add a Worker rate-limit binding `CONTACT_LIMIT` with an unused account namespace ID, such as three sends per 60 seconds per client IP. The Worker uses the visitor's email as Reply-To. With delivery disabled, the form keeps a copyable draft in the browser. [Cloudflare Email Sending](https://developers.cloudflare.com/email-service/api/send-emails/workers-api/) · [Worker rate limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Both sites use the dedicated sender `contact@forms.0040444.xyz`. Wrangler restricts the mail binding to that sender and applies a three-per-minute limit per client IP. Set the confirmed destination with `npx wrangler secret put CONTACT_TO --config wrangler.jsonc`. The Worker reads it only on the server. The receiving mailbox requires no password or API key in TinyDel. [Onboard a sending domain](https://developers.cloudflare.com/email-service/configuration/domains/) · [Verify a destination](https://developers.cloudflare.com/email-service/configuration/destination-addresses/)

Both hostnames use FlyItalyADSB as the primary flight source with a single Free plan credential stored in the Mumbai and Delhi Worker secrets. Rotate both bindings together if the provider credential changes. Use `npx wrangler secret put ADSB_LOL_API_KEY --config wrangler.jsonc` to authenticate the adsb.lol fallback if a key is available. A responding feed with no fresh aircraft shows an awaiting state. Mumbai clears aircraft when the feed is unavailable. Delhi can show a labelled demo when all flight providers fail. [FlyItalyADSB plan limits](https://flyitalyadsb.com/data/api/#piani) · [adsb.lol quota and credentials](https://www.adsb.lol/docs/open-data/api)

Both domains use one Cloudflare Durable Object named `delhi-ncr` to share aircraft snapshots independently of the transit cache. The production endpoint includes `flightIssue: "rate-limited"` if the public upstream rejects refreshes. Use the provider's project key workflow for a dedicated quota. For continuous load at a 25-second refresh interval, allow up to 3,456 requests/day. [adsb.lol key request](https://www.adsb.lol/request)

### Official live bus departures

Sign in to Delhi Transport Stack and select **Subscribe** on **ETA Calculator for Buses**. Request public display of stop-level predictions for DTC and Cluster buses on `tinydel.0040444.xyz` and `tinydel.004044.xyz`. Ask the provider to confirm coverage for each fleet and whether the service supplies departure times, arrival estimates or both. [Service page](https://delhi.transportstack.in/data-services/servicedetails/1)

For integration, supply the approved production endpoint and integration guide, the granted scope and polling limits, and the provider's Access-Key as a Worker secret. The portal's API instructions show `x-api-key` as the credential header. Request a redacted sample that includes stop and trip or route identifiers and prediction timestamps, plus the matching schedule version or ID mapping if different from Delhi Transport Stack GTFS v32. Keep the key out of chat and source. [Provider API access instructions](https://dts-backend.transportstack.in/api/document/download/3/7#page=4)

The provider-specific adapter is pending access to the approved API. The current `TRANSIT_DEPARTURES_*` settings accept a normalising JSON endpoint using bearer authentication. `DELHI_OTD_API_KEY` enables the separate vehicle-position feed. [Delhi OTD feed documentation](https://otd.delhi.gov.in/documentation/)

AirLabs provides account-issued keys and documents API authentication. A configured key alone does not enable an adapter in this build. [AirLabs documentation](https://airlabs.co/docs/)

Public ADS-B uses adsb.lol and adsb.fi without a bundled key. Provider availability, regional coverage and quotas are external constraints. The current fallback is explicit demonstration flight animation. [adsb.lol API](https://api.adsb.lol/docs)

Configure provider secrets on the production Worker using the commands below. Enter values at the Wrangler prompt and keep them out of `VITE_*`, source, Markdown and command history.

```powershell
npx wrangler secret put DELHI_OTD_API_KEY --config wrangler.jsonc
npx wrangler secret put RAIL_API_KEY --config wrangler.jsonc
npx wrangler secret put RAIL_API_URL --config wrangler.jsonc
npx wrangler secret put TRANSIT_DEPARTURES_URL --config wrangler.jsonc
npx wrangler secret put TRANSIT_DEPARTURES_KEY --config wrangler.jsonc
```

## Add published timetables

Download timetable archives under the provider’s terms and keep raw archives under ignored `data/raw/`. The importer accepts GTFS Schedule feeds in `Asia/Kolkata`, including rail schedules converted to GTFS by an authorised provider. It reads stop times, trips, calendars and frequency windows independently of the route geometry, so a schedule-only archive can work without `shapes.txt`. For rail feeds, put the public five-digit train number in `trips.txt` under `trip_short_name` to enable eRail links. [Official rail access notes](docs/TRANSIT_SOURCES.md#official-live-railway-access)

```powershell
python pipeline/bake_timetables.py --feed bus=data/raw/delhi-bus.zip --feed metro=data/raw/dmrc.zip --feed rrts=data/raw/namo-bharat.zip --feed rail=data/raw/indian-railways.zip
```

Pass the feeds you have and repeat the full set on each import. IDs in an imported feed must match the feed used by its live adapter. For rail, use station codes NDLS, DLI, NZM and ANVT in `stop_code` when available. The bundled NCRTC snapshot covers published first and last trains only at Sarai Kale Khan, New Ashok Nagar, Anand Vihar, Sahibabad, Ghaziabad and Guldhar. Recheck its dates and times monthly. A complete imported RRTS feed supersedes that snapshot. [Sarai Kale Khan](https://namobharat.ncrtc.in/web/station-facilities?stationId=12) · [New Ashok Nagar](https://namobharat.ncrtc.in/web/station-facilities?stationId=10) · [Anand Vihar](https://namobharat.ncrtc.in/web/station-facilities?stationId=11)

The owner confirmed that TinyDel's Delhi Transport Stack registration covers timetable display on both TinyDel hostnames. The original bus archive is stored locally at `data/raw/delhi-transport-stack-bus.zip`. The published v32 derived timetable uses `public/data/timetables.json` and `public/data/schedule/`. It attributes Delhi Transport Stack and labels its approximate times Scheduled. The public DMRC ZIP expired on 2025-12-31. The public NCRTC ZIP lacks departures at the Delhi stops, and the Ministry of Railways bulk catalogue dates to 2018. [Feed availability](docs/TRANSIT_SOURCES.md)

The optional departures endpoint returns one row per stop and trip instance. The adapter should translate GTFS-RT TripUpdates or equivalent provider predictions to this shape. Timestamps are UTC epoch milliseconds. `serviceDate` is the original IST service date, even when a stop time is after midnight. Supply `cancelled: true` to suppress a scheduled departure. Updates older than two minutes are dropped. Rail's existing delay endpoint should provide scheduled departures for this board. A vehicle-position fix by itself does not establish a departure estimate.

```json
{"updates":[{"mode":"bus","stopId":"STOP_ID","tripId":"TRIP_ID","serviceDate":"2026-12-06","scheduledAt":1796550000000,"expectedAt":1796550120000,"observedAt":1796549900000}]}
```

Once an approved solo GitHub remote is configured, the scheduled workflow uses the following repository secrets. It runs every six hours and preserves the previous programme on individual feed failures.

```powershell
gh secret set TMDB_API_KEY --repo <approved-solo-owner>/tinydel
gh secret set DELHI_VENUE_FEEDS --repo <approved-solo-owner>/tinydel
```

Refresh locally with `python pipeline/update_delhi_pulse.py --refresh` and provide feed inputs via the process environment. Rebuild the offline gazetteer with `python pipeline/fetch_gazetteer.py --pbf data/raw/northern-zone-latest.osm.pbf`.

## Deployment inputs

| Input | State / action |
| --- | --- |
| Approved GitHub handle | `techbuzzs` owns the public TinyDel source repository. |
| Git commit author | Use the approved GitHub identity for changes published to `techbuzzs/tinydel`. |
| `CLOUDFLARE_ACCOUNT_ID` | A documented existing account was discovered and its Pages project list was readable. Both release zones were confirmed in that account. |
| `CLOUDFLARE_API_TOKEN` | Optional if using existing OAuth. Otherwise create a token scoped to the intended account and required Pages/Worker operations. Store in the process environment or provider credential store. |
| Cloudflare OAuth | Present. Account-discovery scope is missing, so an explicit account ID is required. |
| Hostnames | The same Cloudflare Worker serves `tinydel.004044.xyz` and `tinydel.0040444.xyz`. Telemetry is same-origin under `/api/live`. |
| Vercel authentication | The available account conflicts with the request's excluded-account list. No project was created or modified there. Use an approved solo account or Cloudflare for both domains. |
| Registry identity | `tinydel` is proposed. Confirm the hub's ID reservation before appending the entry. |

For a production release, set the confirmed `CLOUDFLARE_ACCOUNT_ID` in the environment and use the root Worker configuration.

```sh
npm ci
npm run build
npx wrangler deploy --config wrangler.jsonc
```

The production Worker already owns the two custom domains. Verify both HTTPS URLs after publishing. [Cloudflare release guide](docs/CLOUDFLARE-RELEASE.md)

## Share statistics

Both hostnames write to the private Cloudflare Analytics Engine dataset `miniature_share_events`. For an owner report, set `CLOUDFLARE_ACCOUNT_ID` and set `CLOUDFLARE_ANALYTICS_TOKEN` to an account-scoped Cloudflare API token with **Account Analytics: Read**. Run `node scripts/share-report.mjs 7` for the last seven days. The command accepts a 1–90 day window and reports totals by hostname, city, channel and action or link opening. Reading requires the token. Public share capture works with the Worker binding alone. [Cloudflare Analytics Engine SQL API](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/)

## Game statistics

Open [the private game dashboard](https://tinydel.0040444.xyz/api/game-dashboard) to view counts by game and game city. Enter your Cloudflare account ID and an account-scoped Analytics Read token for each report. The token goes to the TinyDel Worker over HTTPS for the Cloudflare query. The Worker does not store it or include it in the report. City means the game’s geography. It does not represent the player’s location.

Use the same account ID and Analytics Read token described above. Run `node scripts/share-report.mjs 7 --games` to see played, completed and shared counts across both hostnames. G01 editions are listed separately. A missing game has no recorded events in the selected window.

Played means a first game interaction. Completed means reaching the result screen. Shared means tapping WhatsApp or successfully copying a challenge. WhatsApp delivery and unique players are unavailable. Counts are best-effort browser events, deduplicated per page load and event type. Reloading to replay starts a new run. The older games have no historical counts before release. No identifiers, scores, names or answer data are stored. Existing Cloudflare origin and rate checks apply.

## Refresh the city preview maps

Run `python pipeline/bake_city_previews.py --refresh` to fetch current OpenStreetMap ways for Mumbai, Pune, Bengaluru and Hyderabad. Add `--city pune` to refresh just one city. The baker writes separate starter and detail packs under `public/cities/`. When publishing changed pack contents, advance the URL version in `src/lib/cities.ts` and update the output filenames so returning browsers fetch the refreshed maps. The in-file `version` tracks the format. [OpenStreetMap attribution and license](https://www.openstreetmap.org/copyright)

Run `python pipeline/bake_mumbai_scene.py --refresh` to update the optional Mumbai routes and geography from Overpass. When publishing a changed scene pack, advance its URL version in `src/lib/regionalScene.ts` and the bake output filename together.
Run `python pipeline/bake_pune_scene.py --refresh` for Pune routes and district geometry and `python pipeline/bake_ncr_airports.py --refresh` for Delhi’s additional civilian airport geometry. Regional scene paths are defined in `src/lib/regionalScene.ts`.

## Refresh Phase 2 data

- The map pipeline accepts a local OpenStreetMap `.osm.pbf` file with `python pipeline/fetch_delhi_geodata.py --pbf data/raw/northern-zone-latest.osm.pbf`. Run `python pipeline/extract_osm_areas.py` for relation polygons and `python pipeline/bake_delhi_tiles.py` to rebuild the 2 km tiles and airport surfaces. PyOsmium and Shapely are needed for extraction and clipping. See the scripts' help for mirror extraction.
- `python pipeline/fetch_terrain.py` downloads the public Copernicus GLO-30 rasters and builds the bundled elevation grid. Rasterio is needed to resample it. Cloudflare serves the baked files directly.
- [Transit sources](docs/TRANSIT_SOURCES.md) lists the OSM and authorised local GTFS import commands. The map uses real mapped tracks and stations with simulated stop ETAs. Published shapes and physical track elevations depend on the input feed.
- `python pipeline/update_delhi_pulse.py --input path/to/programme.json` imports a curated venue programme. Run without `--input` to validate the bundled sample. Real events need ISO 8601 times with offsets and an HTTPS source. Sample programmes work offline and are labelled in the inspector.
