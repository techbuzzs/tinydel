# Map expansion estimates · 6 December 2026

The current Delhi bundle contains 715 tiles at 2 km per side. I measured the tile files directly. They total 153.7 MB as JSON and 28.2 MB when compressed individually with gzip. Four opening tiles total 0.43 MB gzip. The nine-tile offline starter totals 0.94 MB gzip and starts downloading after the opening map is usable. These figures exclude the app and other data. Gzip estimates network transfer, while browser storage usage depends on its cache implementation and quota. [Tile provenance](../public/tiles/provenance.json) · [Starter manifest](../public/tiles/starter.json)

| Added area | Assumed new tiles | Added map JSON | Added gzip download if all new tiles are saved |
| --- | ---: | ---: | ---: |
| Noida, Greater Noida, Gurugram and Ghaziabad | 250–600 | 20–130 MB | 4–24 MB |
| Mumbai core and main corridors | 120–180 | 26–61 MB | 5–13 MB |
| Pune core and main corridors | 120–180 | 26–61 MB | 5–13 MB |
| Bengaluru core and main corridors | 180–250 | 39–85 MB | 7–18 MB |
| Three new cities combined | 420–610 | 90–207 MB | 17–43 MB |

The NCR estimate adds missing urban areas and connecting corridors while retaining the current tiles. The current map already contains three named Noida sectors and parts of Gurugram. These are planning footprints for the map detail and do not represent administrative boundaries. I used the current NCR median to mean tile size for the expansion and the mean to upper-quartile raw size for the new urban packs, with a 40–70 kB compressed budget per tile for the urban packs. I did not bake the candidate cities. Transit feeds, new textures, high-detail station models, and terrain at higher resolution would have their own budgets.

With the same Delhi opening tiles and only the selected city's manifest and terrain loaded, the expansion adds no geometry download to Delhi's first paint. Opening a different city would load its own starter view. Budget about 0.3–0.8 MB gzip for its first four dense tiles, or 0.24–0.64 seconds of pure transfer at 10 Mbps. This excludes connection latency, terrain, JavaScript, and building the 3D meshes. Saving all additional NCR tiles would add roughly 3–19 seconds of pure transfer at that speed. Saving all three urban packs would add about 14–35 seconds. Treat those as bandwidth calculations. The additional dense tiles may take longer to render and need testing on mobile.

The current projection, opening terrain, and tile index are specific to Delhi. Use separate city manifests, starter tiles, terrain and search indexes, and put the city ID in shared links. Keep optional offline packs per city. The service worker currently warms the nine starter tiles in batches of three after the initial render. The visited-tile cache has a 160-entry limit, so a full-city offline download needs separate storage and quota handling. [Map streaming](../src/scene/CityEngine.ts) · [Offline cache](../src/sw.ts)
