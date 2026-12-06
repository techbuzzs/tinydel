# Functional guide

## Experience

Tiny Delhi presents a full-screen, orthographic miniature of Delhi NCR. The opening view centres on Central Delhi. The user can pan, zoom and orbit without page scrolling.

Phase 2 adds mapped buildings, land use, river polygons, IGI Airport surfaces and 1.5× terrain relief. The transit layer follows connected OpenStreetMap tracks and shows mapped station names with simulated next-stop ETAs. Estimated aircraft phases and runway labels appear in the aircraft inspector. Delhi Pulse highlights seven venues with sample programmes, rings and stadium lights.

Phase 3 adds offline search across 2,309 named places and a radar that opens when you click the map or choose **What’s around here?**. Select 500 m, 1.5 km, or 3 km to see nearby places, approaching simulated metro services, aircraft, rail observations and programme listings. Focus the map and use the arrow keys to pan. Enter opens the radar at the view centre. The Share panel accepts a short note and offers a PNG postcard. Theme selection also works on mobile.

## Explore

Choose a bus stop, metro station, Namo Bharat station or railway station in search to open **Next departures**. The radius radar shows the nearest stop or station in each mode within the selected radius. Times use IST. **Scheduled** comes from a timetable, **Live** from a recent provider update, and **Simulated** from TinyDel's demo service. Delhi Transport Stack v32 provides approximate scheduled times at 6,664 DTC/Cluster boarding stops. Six bundled NCRTC stations show published first and last trains only.

| Control | Behaviour |
| --- | --- |
| Drag / touch | Pan the map |
| Mouse wheel / pinch | Zoom |
| Right drag / two-finger gesture | Orbit through OrbitControls |
| Search | Mapped localities, markets, stations, landmarks, aircraft callsigns, or latitude and longitude |
| Surprise me / R | Visit one of ten landmark districts |
| H | Return to Central Delhi overview |
| N / compass | Orient the view north |
| What’s around here? | Open the radius radar at the view centre |
| Share | Copy the map coordinates, camera, lighting, haze, layers and note, or save a PNG postcard. After selecting a stop, the link uses the destination coordinates immediately. |
| Minimap marker | Visit its landmark |
| Entity or landmark click | Open the information card |

The miniature includes India Gate, Connaught Place, Red Fort, IGI Airport, Cyber Hub, Noida Sector 18, Qutub Minar, Lotus Temple, Akshardham and Signature Bridge. Each has an original, simplified 3D model and a short factual description.

## Lighting and appearance

Auto uses the current IST hour to select a time-of-day preset. Dawn, Day, Golden Hour and Night are available manually. These presets approximate the atmosphere. They do not calculate astronomical solar position. Night includes warm window details, airport markers and stadium lights. Optional haze is an illustration and has no live AQI input.

Five themes are supplied by the shared shell. Theme preference is stored locally. The theme selector is available on desktop and mobile.

## Movement and layers

Visitors can toggle buildings, flights, Metro/RRTS, railways, buses, landmarks and Delhi Pulse. The 40 mapped route variants include the seven requested DMRC lines, connected Delhi portions of Namo Bharat and selected rail and bus routes. Transit movement and ETAs are simulated. Public or licensed providers supply live observations where configured.

Public ADS-B observations can drive aircraft through the edge Worker. An unavailable endpoint produces clearly labelled demonstration flights. Flight and transit inspector cards identify their source or simulation state. Airline colours are simplified liveries.

The landmarks layer includes Old Delhi kites, Yamuna boats and a miniature ceremonial flypast. Delhi Pulse adds the stadium lights. These animated details run independently of real events.

## Data and offline behaviour

The production map bundles 715 tiles of OSM building polygons, roads, water and land use. IGI surfaces show the mapped runways, aprons, terminals and taxiways. Building heights use OSM height or level tags where available. The bundled gazetteer, venue programmes and opening map area work offline after the service worker installs.

Once the opening map is usable, TinyDel saves the app and downloads the Central Delhi starter map in batches of up to three tiles. A later visit resumes missing tiles if the first download was interrupted. Other districts become available offline after visiting them. External account links and live telemetry require connectivity.

## About, contact and blog

Map & sources opens TinyDel's own attribution, provenance, contact, creator links and sponsorship controls. The support and contact page accepts inquiries by email and links to the project's GitHub repository and Buy Me a Coffee page. The blog explains the map, transport data and offline behavior with links to sources and other miniature maps. Both pages are cached with the app.

## Current limits

The map reflects OSM coverage. Some transit segments and features are absent from the extract. Train ETAs and aircraft phases are estimates and terrain uses a resampled Copernicus surface grid. Detailed implementation and pending items are tracked in `STATUS.md`.
