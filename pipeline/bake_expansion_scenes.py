"""Bake on-demand city scenes from OSM and retain only the mapped corridors in view."""

import argparse
import json
import math
from concurrent.futures import ThreadPoolExecutor

from bake_city_previews import CITIES, ROOT, bbox
from bake_mumbai_scene import flat, measured_height, project, request, shape, vertices

# Each route is one mapped direction. Simulated vehicles use the mapped sections.
CITIES_SCENES = {
    "kolkata": {
        "routes": {
            8034180: ("Blue Line", "metro", "#3679ac", "underground"),
            11720071: ("Green Line", "metro", "#22866c", "underground"),
            15068962: ("Purple Line", "metro", "#89539d", "elevated"),
            17320237: ("Orange Line", "metro", "#bd672f", "elevated"),
            19508978: ("Yellow Line", "metro", "#b5871a", "elevated"),
            2575608: ("Tram 5 · Shyambazar–Esplanade", "tram", "#8c5935", "surface"),
            2753154: ("Tram 25 · Gariahat–Esplanade", "tram", "#677c45", "surface"),
            5696709: ("Amta–Howrah local corridor", "rail", "#945c42", "surface"),
        },
        "airport": (22.649, 88.446),
        "districts": [(22.544, 88.343, 620), (22.559, 88.351, 650), (22.584, 88.343, 600),
                      (22.567, 88.371, 620), (22.585, 88.416, 600), (22.521, 88.362, 580),
                      (22.605, 88.398, 560), (22.528, 88.325, 570), (22.649, 88.446, 620)],
    },
    "bhubaneswar": {
        "routes": {
            16344735: ("Bus 10 · Airport–Cuttack corridor", "bus", "#1f7d71", "surface"),
            16367151: ("Bus 27 · Railway Station–AIIMS corridor", "bus", "#a86822", "surface"),
            16367298: ("Bus 32 · Baramunda–Lingaraj corridor", "bus", "#92568c", "surface"),
            13010811: ("Bhubaneswar–Cuttack rail corridor", "rail", "#8d5845", "surface"),
        },
        "airport": (20.250, 85.814),
        "districts": [(20.277, 85.836, 740), (20.238, 85.833, 630), (20.250, 85.814, 620),
                      (20.262, 85.786, 670), (20.299, 85.803, 630), (20.310, 85.819, 650),
                      (20.324, 85.808, 680), (20.280, 85.876, 680), (20.346, 85.820, 650)],
    },
    "chennai": {
        "routes": {
            8037595: ("Blue Line", "metro", "#3679ac", "elevated"),
            8037605: ("Green Line", "metro", "#22866c", "elevated"),
            12940680: ("Yellow Line · Poonamallee Bypass–Vadapalani", "metro", "#b5871a", "elevated"),
            18214853: ("Central–Airport inter-corridor", "metro", "#5f8c83", "elevated"),
            1289050: ("South Line · Chennai Beach–Tambaram", "rail", "#965b47", "surface"),
            7849319: ("MRTS · Chennai Beach–St Thomas Mount", "rail", "#8060a4", "elevated"),
            1289122: ("West Line · Chennai Central–Arakkonam corridor", "rail", "#a07335", "surface"),
        },
        "airport": (12.994, 80.171),
        "districts": [(13.082, 80.275, 680), (13.070, 80.260, 660), (13.053, 80.279, 670),
                      (13.033, 80.270, 650), (13.042, 80.235, 680), (12.994, 80.171, 680),
                      (13.085, 80.215, 700), (13.121, 80.290, 640), (12.983, 80.220, 670)],
    },
    "bengaluru": {
        "routes": {
            7841331: ("Purple Line", "metro", "#89539d", "elevated"),
            1798772: ("Green Line", "metro", "#278268", "elevated"),
            19421944: ("Yellow Line", "metro", "#b5871a", "elevated"),
            21817260: ("Pink Line · Kalena Agrahara–S.G. Palya", "metro", "#bf6386", "elevated"),
            19877842: ("KSR Bengaluru–Kolar rail corridor", "rail", "#98664a", "surface"),
            19877890: ("Yesvantpur–Hosur rail corridor", "rail", "#607787", "surface"),
        },
        "airport": (13.199, 77.710),
        "districts": [(12.979, 77.591, 700), (12.978, 77.571, 700), (12.950, 77.584, 640),
                      (12.998, 77.592, 670), (12.978, 77.640, 700), (12.914, 77.637, 620),
                      (13.028, 77.540, 650), (12.995, 77.756, 650), (13.199, 77.706, 750)],
    },
}


def near_corridor(nodes, route, centre):
    """Discover nearby OSM stops on relations that lack stop members."""
    segments = []
    distance = 0
    for row in route["sections"]:
        points = list(zip(row[::2], row[1::2]))
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            length = math.hypot(bx - ax, by - ay)
            if length:
                segments.append((ax, ay, bx - ax, by - ay, length, distance))
                distance += length
    matches = []
    mode = route["mode"]
    for node in nodes:
        tags = node["tags"]
        is_bus = tags.get("highway") == "bus_stop"
        is_tram = tags.get("railway") == "tram_stop"
        if is_bus != (mode == "bus") or is_tram != (mode == "tram") or tags.get("station") == "subway":
            continue
        x, z = project(node, centre)
        nearest = (125 if mode == "rail" else 65, 0)
        for ax, ay, dx, dy, length, start in segments:
            t = min(1, max(0, ((x - ax) * dx + (z - ay) * dy) / length ** 2))
            offset = math.hypot(x - ax - t * dx, z - ay - t * dy)
            nearest = min(nearest, (offset, start + length * t))
        if nearest[1]:
            matches.append((nearest[1], [tags.get("name:en", tags["name"]), x, z]))
    return [stop for _, stop in sorted(matches)]


def bake(city, refresh):
    config = CITIES_SCENES[city]
    lat, lon = CITIES[city]
    centre = lon, lat
    area = bbox(lat, lon, 18000)
    airport = bbox(*config["airport"], 2900)
    tunnel_queries = f'way["railway"="subway"]["tunnel"="yes"]({area});' if city in ("chennai", "bengaluru") else ""
    district_queries = ''.join(f'way["building"]({district});way["highway"~"^(tertiary|residential|living_street|unclassified)$"]({district});'
                               for district in (bbox(*row) for row in config["districts"]))
    station_area = bbox(lat, lon, 15000)
    station_query = (f'node["highway"="bus_stop"]["name"]({station_area});' if city == "bhubaneswar"
                     else f'node["railway"="tram_stop"]["name"]({station_area});' if city == "kolkata" else "")
    route_ids = ','.join(map(str, config["routes"]))
    queries = {
        "routes": f'[out:json][timeout:45];rel(id:{route_ids});out geom({area});',
        "stops": f'[out:json][timeout:40];rel(id:{route_ids});node(r)({area});out tags;',
        "stations": f'[out:json][timeout:30];({station_query}node["railway"~"^(station|halt)$"]["name"]({station_area}););out;',
        "geography": f'''[out:json][timeout:35];(
            way["highway"~"^(motorway|trunk|primary)$"]({area});way["natural"="water"]({area});
            way["waterway"~"^(river|canal)$"]({area});way["leisure"="park"]({area});
            way["aeroway"="runway"]({airport});{tunnel_queries});out geom;''',
        "districts": f'[out:json][timeout:35];({district_queries});out geom;',
    }
    with ThreadPoolExecutor(max_workers=5) as pool:
        fetched = {key: pool.submit(request, 'expansion-' + key + ('-' + route_ids if key in ('routes', 'stops') else '-v2' if key in ('stations', 'geography') else ''), query, refresh, city) for key, query in queries.items()}
        raw = {key: job.result() for key, job in fetched.items()}
    names = {node["id"]: node["tags"].get("name:en", node["tags"].get("name"))
             for node in raw["stops"]["elements"] if node.get("tags")}
    tunnels = {way["id"]: way for way in raw["geography"]["elements"] if way["tags"].get("tunnel") == "yes"}
    routes = []
    for relation in raw["routes"]["elements"]:
        if relation["id"] not in config["routes"]:
            continue
        # Bus relations can use named platform nodes instead of stop positions.
        for member in relation["members"]:
            if member.get("role", "").startswith("platform") and member["type"] == "node":
                member["role"] = "stop"
        route = shape(relation, names, centre, config["routes"], (-18000, -18000, 18500, 18000))
        underground = [flat(vertices(tunnels[member["ref"]]["geometry"], centre=centre))
                       for member in relation["members"] if member["type"] == "way" and member["ref"] in tunnels]
        if underground:
            route["underground"] = underground
        if len(route["stops"]) < 4 and route["mode"] in ("rail", "bus", "tram"):
            route["stops"].extend(near_corridor(raw["stations"]["elements"], route, centre))
        route["stops"] = list({stop[0]: stop for stop in route["stops"]}.values())
        print(city, route["id"], len(route["sections"]), len(route["stops"]), flush=True)
        if not route["sections"] or not route["stops"]:
            raise ValueError(f'Missing corridor geometry or stations for {city} {route["id"]}')
        routes.append(route)
    if len(routes) != len(config["routes"]):
        raise ValueError(f'Missing mapped routes for {city}')
    routes.sort(key=lambda route: list(config["routes"]).index(route["id"]))
    layers = {}
    buildings = []
    for key in ("geography", "districts"):
        for way in raw[key]["elements"]:
            tags = way["tags"]
            if "railway" in tags:
                continue
            kind = ("building" if "building" in tags else "street" if key == "districts" else
                    "road" if "highway" in tags else "park" if "leisure" in tags else
                    "runway" if "aeroway" in tags else "river" if "waterway" in tags else "water")
            resolution = {"building": 2, "runway": 4, "street": 8}.get(kind, 16)
            points = vertices(way.get("geometry", []), step=resolution, centre=centre)
            if len(points) < 2 or any(max(map(abs, point)) > 90000 for point in points):
                continue
            if kind == "building":
                if len(points) >= 4 and points[0] == points[-1]:
                    buildings.append([measured_height(tags), *flat(points)])
            else:
                layers.setdefault(kind, []).append(flat(points))
    target = ROOT / "public/cities" / city / "scene-v1.json"
    stage = target.with_suffix(".tmp")
    stage.write_text(json.dumps({"version": 1, "source": "OpenStreetMap contributors / ODbL 1.0",
                                 "observed": raw["geography"].get("osm3s", {}).get("timestamp_osm_base"),
                                 "routes": routes, "layers": layers, "buildings": buildings},
                                ensure_ascii=False, separators=(",", ":")), "utf-8")
    stage.replace(target)
    print(city, len(buildings), "buildings;", target.stat().st_size, "bytes", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--city", required=True, choices=CITIES_SCENES)
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    bake(args.city, args.refresh)
