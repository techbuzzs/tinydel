# Functional guide

## V2

The right-side Site menu expands vertically to show Blog and Contact us. The contact form accepts a reply address, subject and message. Send message delivers to the owner's private inbox. Copy message copies the visitor's draft. The blog includes creator and data credits, plus links to Small Hyderabad and Tiny SFO.

Railway station cards include eRail and official NTES links for train-number lookup. The map labels observed aircraft, waiting for fresh reports and demo flights separately. The aircraft count and newest report age appear in the map status, with individual report age in the inspector.

Published and live departures with a public train number link directly to that train's eRail running-status page. Railway Details also accepts a train number and links to the mapped train 64433's route. The mapped service's motion and times in TinyDel are simulated.

Select **Airport Express** to visit the illustrated cutaway at the underground Terminal 3 station. A six-coach train arrives, pauses at the platform and leaves through the tunnel. The train is simulated. The map displays the cutaway when zoomed near the station with the Metro / RRTS layer enabled. Share preserves the location, zoom and layer state. The map dock uses icons and the **Map layers** dialog describes each toggle.

Use **Metro and RRTS stations** beside Airport Express to visit the Yellow, Blue, Red, Green, Violet, Pink, Magenta and Grey lines, Gurugram Rapid Metro, and Namo Bharat's New Ashok Nagar station. Close-ups reflect the mapped elevated or underground alignment and use illustrated platforms and trains.

Lighting and Theme use icon-only choices with labels on hover or keyboard focus. The overview map can be shown or hidden from the side controls. Drag by the grip or move it with the arrow keys while the grip has focus. Its position is kept when hidden and reopened.

Collapse the transport shortcuts to hide Airport Express, Metro and RRTS, Railway, Flights, and Buses. Expand the same button to restore them. Railway and Bus list nearby stations and stops and open their departure boards. Flights opens tracked aircraft details when positions are available. The panels link to eRail and official NTES, Delhi Airport's flight board, and official DTC timetables.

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

Use **Change city** on the right to switch between Delhi NCR, Mumbai, Pune, Bengaluru and Hyderabad. Each city has its own landmark icon, tab title and PNG postcard. Shared views reopen in the selected city and restore that view’s coordinates and zoom.

Mumbai and Pune start with lightweight 2D maps. Choose **Explore in 3D** to open modeled landmarks, mapped transit, animated trains and the Flights view. Mumbai includes four Metro lines and the Western, Central and Harbour suburban corridors. Pune includes five landmark scenes, the Purple, Aqua and Pink Metro alignments, the Pune–Lonavala local and the Deccan Queen corridor. Use **Search Pune** or **Nearby places** to find landmarks and stations. The Purple and Aqua panels show Maha Metro’s published hours and frequencies. On-map train movements are simulated. Underground alignments are drawn at the surface for visibility. Bengaluru and Hyderabad have illustrated previews. [Maha Metro timetable](https://www.punemetrorail.org/time-table?lang=en-US) · [Pune suburban timetable](https://cr.indianrailways.gov.in/offerings/schemes-and-services/preview/1123)

The production map bundles 715 tiles of OSM building polygons, roads, water and land use. IGI surfaces show the mapped runways, aprons, terminals and taxiways. Building heights use OSM height or level tags where available. The bundled gazetteer, venue programmes and opening map area work offline after the service worker installs.

Under **Change city → Map downloads**, choose **After the map opens** to save extra detail in the background, or **On demand** to start the download yourself. Mumbai and Pune start in On demand mode and remember their preferences separately. The other cities use the shared preference in the same browser. The preview cities save their opening maps as you visit. Delhi’s offline starter saves in batches of up to three tiles. A later visit can resume missing tiles. External account links and live telemetry require connectivity.

Open **Flights** in Mumbai or Pune’s 3D view, or turn on **Flights** or open **Flight details** in Delhi. Aircraft updates pause when you leave the flight view or switch to another browser tab. Both hostnames share one 60-second snapshot for Mumbai and Pune together and another for Delhi NCR. Delhi’s airport selector covers IGI, Hindon, Noida International Airport at Jewar and Safdarjung. It shows aircraft reported near the selected airport, using the same NCR response. Safdarjung has no scheduled passenger services. The map gently adjusts to new reports, labels positions based on reports over one minute old as estimates and clears them after two minutes. [Hindon Airport](https://www.aai.aero/en/airports/hindon) · [Noida International Airport](https://www.niairport.in/en/passengers) · [Safdarjung Airport](https://www.aai.aero/en/airports/safdarjung)

## Sharing and requests

Share a map view to X, LinkedIn, WhatsApp, Telegram, the device’s share menu when supported, or the clipboard. The link retains the city, camera and note. A Mumbai or Pune 3D link lets the recipient open the same 3D view on demand. PNG postcards are available in the same menu.

Share statistics count actions on TinyDel and visits from tagged links or recognizable social referrals. Reports group events by hostname, city and channel. TinyDel does not receive impressions, private reposts or completed-post confirmations from those platforms. Links can lose attribution when an app removes both the channel tag and the referrer. The analytics payload contains no share note, coordinates, full URL, or contact details. It respects browser Do Not Track and Global Privacy Control where available.

**Request a city** and **Request a feature** appear in **Change city**. Each opens the contact form with a preset subject and an empty message field. Review and send the request from the form.

## About, contact and blog

Map & sources opens TinyDel's own attribution, provenance, contact, creator links and sponsorship controls. The support and contact page accepts inquiries by email and links to the project's GitHub repository and Buy Me a Coffee page. The blog explains the map, transport data and offline behavior with links to sources and other miniature maps. Both pages are cached with the app.

## Current limits

The map reflects OSM coverage. Some transit segments and features are absent from the extract. Train ETAs and aircraft phases are estimates and terrain uses a resampled Copernicus surface grid. Detailed implementation and pending items are tracked in `STATUS.md`.
