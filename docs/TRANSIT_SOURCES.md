# Phase 2 transit sources

## Official timetable availability · 6 December 2026

| Mode | Access and publication status |
| --- | --- |
| DTC / Cluster | Delhi Transport Stack GTFS v32 includes the DTC and DIMTS agencies. The feed calendar runs from 2025-01-01 through 2040-01-01. TinyDel publishes 6,664 boarding stops in 70 on-demand stop-time files on both registered domains with attribution. Times are approximate and marked Scheduled. Delhi Transport Stack describes Cluster GPS separately from departure predictions. [Data catalogue](https://delhi.transportstack.in/data-services) · [Dataset license](https://dts-backend.transportstack.in/api/document/download/5/02fde801-a396-4463-a7ba-3dab62638f68) |
| DMRC | The official Transport Stack ZIP was reviewed. Its service calendar ends on 2025-12-31. Supply a current authorised DMRC timetable export plus a stop-prediction endpoint and credential if available. [DMRC data catalogue](https://delhi.transportstack.in/data-services/datadetails/2) |
| Namo Bharat | The official 2024 ZIP has a nominally active calendar but contains zero departure rows for Sarai Kale Khan, New Ashok Nagar and Anand Vihar. Its coverage reflects an earlier operating section. TinyDel bundles the operator’s current public first and last trains at six in-map stations, including Sahibabad, Ghaziabad and Guldhar. The times and source links are part of each station board. Complete intermediate departures and live updates need a current NCRTC feed. [NCRTC station information](https://namobharat.ncrtc.in/web/station-facilities?stationId=1) |
| Indian Railways | The Ministry’s open bulk catalogue was last updated in 2018. Current NTES enquiry pages provide passenger information. Supply a current authorised schedule or documented provider API for NDLS, DLI, NZM and ANVT and an authorised delay/departure feed if available. [Ministry timetable catalogue](https://data.gov.in/catalog/indian-railways-train-time-table) · [CRIS NTES](https://www.cris.org.in/loadpage?page=proNTES) |

For a large authorised feed, use `python pipeline/bake_timetables.py --shard-size 96 --feed bus=data/raw/delhi-transport-stack-bus.zip`, adding any other authorised feeds to the same invocation. The public index contains station metadata. Stop-time files load on demand and cache on the device after opening a board. Before publishing Delhi Transport Stack schedules, include the required attribution and distinguish the generated TinyDel schedule from the source archive.

## Live DTC and Cluster bus departures

Delhi Transport Stack offers an approval-based **ETA Calculator for Buses** subscription for stop-level predictions. The service has its own access process and license. The catalogue describes the separately listed GTFS-Realtime dataset as GPS coverage for Cluster buses, with DTC GPS to be added. Confirm each fleet's coverage with the ETA service approval. The provider's API instructions specify an access URL and an Access-Key sent as `x-api-key`. [ETA service](https://delhi.transportstack.in/data-services/servicedetails/1) · [Data catalogue](https://delhi.transportstack.in/data-services) · [API access instructions](https://dts-backend.transportstack.in/api/document/download/3/7#page=4)

TinyDel currently publishes Scheduled bus times. A Live deployment awaits the approved service endpoint, credential, coverage and response contract. See [provider inputs](../inputs.md#official-live-bus-departures).

## Bundled geometry

`public/data/transit.json` is derived from the Geofabrik Northern Zone OpenStreetMap extract. It includes mapped DMRC, RapidX/Namo Bharat, Noida Metro and Rapid Metro route relations where a connected track component has at least two named stops. Selected mapped Delhi Ring Railway, Ghaziabad–New Delhi EMU and DTC bus routes are also included when they meet that condition.

The geometry retains actual OSM member-way nodes. The importer joins exact shared endpoints and emits separate connected components when relation ways are disconnected. It never inserts a straight connecting segment across a mapping gap. Each route records its OSM relation URL, original component count, length and simulation status.

Map data © OpenStreetMap contributors, ODbL 1.0. Geofabrik distributes the underlying regional extract. [OpenStreetMap attribution](https://www.openstreetmap.org/copyright), [Northern Zone extract](https://download.geofabrik.de/asia/india/northern-zone.html)

## Stations and track elevation

Station coordinates come from named `stop*` and `platform*` relation members. A way platform uses its vertex centroid. The importer projects each coordinate onto the actual track polyline and records `distance` in metres along the route and `trackDistance` in metres from the original station/platform to the track. Stops farther than 150 metres from that connected component are excluded. Nearby duplicate stop/platform names are consolidated.

`pointLevels` aligns one-to-one with `points`. OSM `tunnel` or underground-location tags give a visual offset of −12 metres. Bridge tags give +12 metres. Untagged segments use zero. The classifications come from OSM, while these display heights are estimates. They are not surveyed track elevations.

## DMRC GTFS access

The Delhi Open Transit Data DMRC portal advertises station, route, stop-time and trip tables, last updated 10 August 2023. Downloading requests a name, email, intended use and agreement to provider terms. No identity was fabricated or submitted. The page does not advertise a shapes table. [DMRC static data](https://otd.delhi.gov.in/data/staticDMRC/)

The importer supports an access-authorised local GTFS ZIP containing `shapes.txt`, `stops.txt`, `routes.txt`, `trips.txt` and `stop_times.txt`. It retains each distinct route/shape/direction and station arrival/departure fields. A ZIP without shapes is rejected, preserving the existing bundled file. This prevents station-to-station schematic lines from being represented as actual track geometry.

```sh
python pipeline/fetch_transit.py --pbf data/raw/northern-zone-latest.osm.pbf
python pipeline/fetch_transit.py --gtfs data/raw/authorised-delhi-transit.zip
```

The PBF command requires the Python `osmium` package. The GTFS path uses only Python's standard library.

## Simulation limits

Bundled OSM data has geometry and station metadata, but no verified current operating timetable. Vehicles, service spacing, station dwell and ETAs remain explicitly simulated. GTFS imports retain a representative trip's stop times but do not activate service calendars or exceptions. OSM completeness and route construction tags can lag real operations, so the map does not certify that every mapped segment is currently in passenger service.
