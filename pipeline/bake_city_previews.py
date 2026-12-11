"""Bake small ODbL starter and detail map packs from OpenStreetMap ways."""

import argparse
import json
import math
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CITIES = {
    "howrah": (22.5851, 88.3426),
    "secunderabad": (17.4331, 78.5010),
    "mumbai": (18.953, 72.837),
    "pune": (18.523, 73.855),
    "bengaluru": (12.980, 77.597),
    "hyderabad": (17.403, 78.475),
    "patna": (25.611, 85.141),
    "gaya": (24.791, 85.006),
    "indore": (22.719, 75.855),
    "chennai": (13.065, 80.256),
    "kolkata": (22.557, 88.351),
    "bhubaneswar": (20.277, 85.836),
}
ROOT = Path(__file__).resolve().parents[1]
SOURCES = (
    "https://overpass.private.coffee/api/interpreter",
    "https://ovp.dresel.systems/api-as/interpreter",
)


def bbox(lat, lon, distance):
    dy = distance / 111320
    dx = dy / math.cos(math.radians(lat))
    return ",".join(f"{value:.6f}" for value in (lat - dy, lon - dx, lat + dy, lon + dx))


def extent(city):
    return 4800 if city == "kolkata" else 6100


def query(city, lat, lon, detail):
    area = bbox(lat, lon, extent(city))
    centre = bbox(lat, lon, 1150)
    if detail:
        return (f'[out:json][timeout:32];('
                f'way["building"]({centre});'
                f'way["highway"~"^(tertiary|tertiary_link)$"]({area});'
                f');out geom;')
    return (f'[out:json][timeout:32];('
            f'way["highway"~"^(motorway|trunk|primary|secondary)(_link)?$"]({area});'
            f'way["railway"~"^(rail|subway|light_rail)$"]["service"!~"."]({area});'
            f'way["waterway"~"^(river|canal)$"]({area});'
            f'way["natural"~"^(water|coastline)$"]({area});'
            f'way["leisure"="park"]({area});'
            f');out geom;')


def fetch(key, lat, lon, detail, refresh):
    part = "detail" if detail else "starter"
    raw = ROOT / "data/raw/cities" / f"{key}-{part}.json"
    raw.parent.mkdir(parents=True, exist_ok=True)
    if raw.exists() and not refresh:
        return json.loads(raw.read_bytes())
    for host in SOURCES:
        try:
            url = host + "?" + urllib.parse.urlencode({"data": query(key, lat, lon, detail)})
            request = urllib.request.Request(url, headers={"User-Agent": "CityMiniatures (https://tinydel.0040444.xyz/)", "Accept": "application/json"})
            with urllib.request.urlopen(request, timeout=46) as response:
                payload = json.load(response)
            if not payload.get("elements") or payload.get("remark"):
                raise ValueError(payload.get("remark", "No features"))
            raw.write_text(json.dumps(payload, separators=(",", ":")), "utf-8")
            return payload
        except (OSError, ValueError) as error:
            print(key, part, host, str(error), flush=True)
    raise RuntimeError(f"No source available for {key} {part}")


def write_compact_starter(original):
    payload = json.loads(original.read_bytes())
    for rows in payload["layers"].values():
        for row in rows:
            for i in range(len(row) - 1, 1, -1):
                row[i] -= row[i - 2]
    payload["version"] = 2
    original.with_name("starter-v2.json").write_text(json.dumps(payload, separators=(",", ":")), "utf-8")


def bake(key, detail, refresh):
    lat, lon = CITIES[key]
    data = fetch(key, lat, lon, detail, refresh)
    items = {}
    scale = 111320 * math.cos(math.radians(lat))
    for way in data["elements"]:
        tags = way.get("tags", {})
        geom = way.get("geometry", [])
        kind = (
            "building" if "building" in tags else
            "rail" if "railway" in tags else
            "coast" if tags.get("natural") == "coastline" else
            "water" if "waterway" in tags or tags.get("natural") == "water" else
            "park" if tags.get("leisure") == "park" else
            "street" if detail else "road"
        )
        step = 2 if kind == "building" else 12
        points = []
        for point in geom:
            x = round((point["lon"] - lon) * scale / step) * step
            y = round((lat - point["lat"]) * 111320 / step) * step
            if not points or (x, y) != tuple(points[-2:]):
                points.extend((x, y))
        if len(points) < 4 or all(abs(n) > 18000 for n in points):
            continue
        if key == "kolkata" and not detail and kind in ("water", "park"):
            # Leave small parks and ponds to the on-demand map.
            if sum(math.hypot(x - px, y - py) for px, py, x, y in
                   zip(points[::2], points[1::2], points[2::2], points[3::2])) < 275:
                continue
        items.setdefault(kind, []).append(points)
    part = "detail" if detail else "starter"
    if not items.get("street" if detail else "road"):
        raise RuntimeError(f"Missing roads for {key} {part}")
    out = ROOT / "public/cities" / key / f"{part}-v1.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "version": 1,
        "centre": [lon, lat],
        "extent": extent(key),
        "source": "OpenStreetMap contributors / ODbL 1.0",
        "observed": data.get("osm3s", {}).get("timestamp_osm_base"),
        "layers": items,
    }
    temporary = out.with_suffix(".tmp")
    temporary.write_text(json.dumps(payload, separators=(",", ":")), "utf-8")
    temporary.replace(out)
    if not detail:
        write_compact_starter(out)
    print(key, part, out.stat().st_size, {name: len(rows) for name, rows in items.items()}, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--city", choices=CITIES, action="append")
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()
    with ThreadPoolExecutor(max_workers=2) as workers:
        results = [workers.submit(bake, city, detail, args.refresh)
                   for city in (args.city or CITIES) for detail in (False, True)]
        for result in results:
            result.result()
