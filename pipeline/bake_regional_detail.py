"""Build streamed OSM detail, a place index and free Copernicus GLO-30 terrain for a regional city."""

import argparse
import json
import math
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlretrieve

from bake_city_previews import CITIES, ROOT, bbox
from bake_expansion_scenes import CITIES_SCENES
from bake_mumbai_scene import flat, project, request, vertices

TILE_SIZE = 4000
DEM_NOTICE = ("produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 "
              "provided under COPERNICUS by the European Union and ESA; all rights reserved.")


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), "utf-8")
    temporary.replace(path)


def acquire_dem(lat, lon):
    prefix = "N" if lat >= 0 else "S"
    hemisphere = "E" if lon >= 0 else "W"
    name = f"Copernicus_DSM_COG_10_{prefix}{abs(lat):02d}_00_{hemisphere}{abs(lon):03d}_00_DEM"
    url = f"https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif"
    path = ROOT / "data/raw/terrain" / (name + ".tif")
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        temporary = path.with_suffix(".download")
        urlretrieve(url, temporary)
        temporary.replace(path)
    return path, url


def terrain(centre, bounds):
    import rasterio
    from contextlib import ExitStack

    lon, lat = centre
    west, north, east, south = bounds
    step = 250
    width, height = (east - west) // step + 1, (south - north) // step + 1
    cells = {}
    scale = 111320 * math.cos(math.radians(lat))
    for row in range(height):
        for col in range(width):
            point = lon + (west + col * step) / scale, lat - (north + row * step) / 111320
            key = math.floor(point[1]), math.floor(point[0])
            cells.setdefault(key, []).append((row * width + col, point))
    with ThreadPoolExecutor(max_workers=4) as workers:
        rasters = list(workers.map(lambda key: acquire_dem(*key), cells))
    # Coalesce the point sampling into windows instead of reading one raster block per point.
    from rasterio.vrt import WarpedVRT
    from rasterio.transform import from_origin
    transform = from_origin(lon + (west - step / 2) / scale, lat - (north - step / 2) / 111320,
                            step / scale, step / 111320)
    values = [0] * (width * height)
    with ExitStack() as stack:
        for ((_, points), (path, _)) in zip(cells.items(), rasters):
            dataset = stack.enter_context(rasterio.open(path))
            virtual = stack.enter_context(WarpedVRT(dataset, crs="EPSG:4326", transform=transform,
                                                     width=width, height=height))
            grid = virtual.read(1, masked=True).filled(0).ravel()
            for index, _ in points:
                value = float(grid[index])
                if not math.isfinite(value) or not -100 < value < 3000:
                    raise ValueError(f"Unexpected elevation sample {value} in {path.name}")
                values[index] = round(value)
    return {"origin": [west, north], "step": step, "width": width, "height": height,
            "elevations": values, "baseline": min(values), "source": DEM_NOTICE,
            "sourceUrls": [url for _, url in rasters]}


def bake(city, refresh):
    from shapely.geometry import LineString, Polygon, box
    from shapely import make_valid

    lat, lon = CITIES[city]
    centre = lon, lat
    config = CITIES_SCENES[city]
    area = bbox(lat, lon, 18000)
    airport = bbox(*config["airport"], 3500)
    queries = {
        "surfaces": f'''[out:json][timeout:45];(
          way["highway"~"^(secondary|tertiary)(_link)?$"]({area});
          way["aeroway"~"^(taxiway|apron|terminal)$"]({airport});
          );out geom;''',
        "gazetteer": f'''[out:json][timeout:40];(
          node["place"~"^(city|town|village|suburb|quarter|neighbourhood)$"]["name"]({area});
          node["railway"~"^(station|halt|tram_stop)$"]["name"]({area});
          node["station"="subway"]["name"]({area});
          node["highway"="bus_stop"]["name"]({area});
          node["amenity"="ferry_terminal"]["name"]({area});
          nwr["amenity"~"^(university|hospital|library|theatre|marketplace)$"]["name"]({area});
          nwr["tourism"~"^(museum|viewpoint|attraction)$"]["name"]({area});
          way["leisure"="park"]["name"]({area});
          );out center;''',
    }
    bounds = (-18000, -28000 if city == "bengaluru" else -18000, 18000, 18000)
    with ThreadPoolExecutor(max_workers=3) as workers:
        raw = {key: workers.submit(request, 'detail-v2-' + key if key == 'gazetteer' else 'detail-' + key, query, refresh, city) for key, query in queries.items()}
        relief = workers.submit(terrain, centre, bounds)
        baked = {key: job.result() for key, job in raw.items()}
        elevation = relief.result()
    folder = ROOT / "public/cities" / city
    scene = json.loads((folder / "scene-v1.json").read_text())
    # A compact regional overview and transit remain usable before the detail tiles arrive.
    layers = {kind: scene["layers"].pop(kind, []) for kind in ("street", "park", "water", "river")}
    layers["secondary"] = []
    airport_layers = {}
    for way in baked["surfaces"]["elements"]:
        tags = way["tags"]
        kind = tags.get("aeroway")
        points = vertices(way.get("geometry", []), step=4 if kind else 10, centre=centre)
        if len(points) >= 2:
            if kind:
                airport_layers.setdefault(kind, []).append(flat(points))
            else:
                layers["secondary"].append(flat(points))
    scene["layers"].update(airport_layers)

    tiles = {}
    for kind, rows in layers.items():
        for row in rows:
            points = list(zip(row[::2], row[1::2]))
            if len(points) < 2:
                continue
            polygon = kind in ("park", "water") and len(points) >= 4 and points[0] == points[-1]
            if kind in ("park", "water") and not polygon:
                continue
            shape = make_valid(Polygon(points)) if polygon else LineString(points)
            if shape.is_empty:
                continue
            x0, z0, x1, z1 = shape.bounds
            for tx in range(max(-5, math.floor(x0 / TILE_SIZE)), min(4, math.floor(x1 / TILE_SIZE)) + 1):
                for tz in range(max(-7 if city == "bengaluru" else -5, math.floor(z0 / TILE_SIZE)),
                                min(4, math.floor(z1 / TILE_SIZE)) + 1):
                    tile_box = box(tx * TILE_SIZE, tz * TILE_SIZE, (tx + 1) * TILE_SIZE, (tz + 1) * TILE_SIZE)
                    geometry = shape.intersection(tile_box)
                    for part in getattr(geometry, "geoms", [geometry]):
                        if (polygon and part.geom_type != "Polygon") or (not polygon and part.geom_type != "LineString") or part.is_empty:
                            continue
                        coordinates = part.exterior.coords if polygon else part.coords
                        tile = tiles.setdefault((tx, tz), {"layers": {}, "buildings": []})
                        tile["layers"].setdefault(kind, []).append([round(n) for xy in coordinates for n in xy])
    for building in scene.pop("buildings", []):
        tx, tz = math.floor(building[1] / TILE_SIZE), math.floor(building[2] / TILE_SIZE)
        tiles.setdefault((tx, tz), {"layers": {}, "buildings": []})["buildings"].append(building)
    for (tx, tz), tile in tiles.items():
        write_json(folder / "tiles-v1" / f"{tx}_{tz}.json", tile)
    search = {}
    for item in baked["gazetteer"]["elements"]:
        tags = item["tags"]
        name = tags.get("name:en") or tags["name"]
        point = item if item["type"] == "node" else item.get("center")
        if not point:
            continue
        x, z = project(point, centre)
        if tags.get("highway") == "bus_stop":
            kind = "Bus stop"
        elif tags.get("amenity") == "ferry_terminal":
            kind = "Ferry terminal"
        elif tags.get("railway") or tags.get("station"):
            kind = "Station"
        else:
            kind = "Place"
        aliases = list(dict.fromkeys(tags.get(key) for key in ("name", "name:hi", "name:bn") if tags.get(key) and tags[key] != name))
        search.setdefault((name, round(x / 100), round(z / 100)), [name, x, z, kind, aliases])
    scene.update({"tiles": [list(key) for key in sorted(tiles)], "tileSize": TILE_SIZE,
                  "terrain": elevation, "places": list(search.values())})
    write_json(folder / "scene-v2.json", scene)
    print(city, len(tiles), "tiles;", len(search), "mapped places;", len(elevation["elevations"]), "elevation samples", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--city", choices=CITIES_SCENES, required=True)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    bake(args.city, args.refresh)
