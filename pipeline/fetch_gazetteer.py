"""Build the offline search and radius index from named OSM features and stations."""
import argparse
import json
import math
import unicodedata
from pathlib import Path

import osmium

from fetch_delhi_geodata import BOUNDS, ROOT

LOCALITIES = {'city', 'town', 'village', 'suburb', 'neighbourhood', 'quarter', 'hamlet', 'locality', 'borough'}


def kind(tags):
    if tags.get('place') in LOCALITIES:
        return 'Locality'
    if tags.get('railway') in ('station', 'halt') or tags.get('public_transport') == 'station':
        return 'Station'
    if tags.get('amenity') == 'marketplace' or tags.get('shop') in ('mall', 'department_store'):
        return 'Market'
    if tags.get('tourism') in ('attraction', 'museum', 'artwork') or tags.get('historic') in ('monument', 'fort', 'memorial', 'archaeological_site'):
        return 'Landmark'
    return None


def normalise(name):
    text = unicodedata.normalize('NFKD', name).lower()
    return ' '.join(''.join(char if char.isalnum() else ' ' for char in text if not unicodedata.combining(char)).split())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pbf', type=Path, required=True)
    args = parser.parse_args()
    south, west, north, east = BOUNDS
    items = []

    def add(identifier, name, aliases, category, lon, lat):
        if not west <= lon <= east or not south <= lat <= north or not name:
            return
        items.append({'id': identifier, 'name': name, 'kind': category, 'lon': round(lon, 6), 'lat': round(lat, 6),
                      'search': ' '.join(dict.fromkeys(normalise(value) for value in [name, *aliases] if value))})

    class Places(osmium.SimpleHandler):
        def node(self, node):
            if not node.location.valid() or not west <= node.location.lon <= east or not south <= node.location.lat <= north:
                return
            category = kind(node.tags)
            if category:
                add(f'n{node.id}', node.tags.get('name:en') or node.tags.get('name'), [node.tags.get('name'), node.tags.get('alt_name')], category, node.location.lon, node.location.lat)

    Places().apply_file(str(args.pbf))
    for source in ('ncr-features.jsonl', 'ncr-areas.jsonl'):
        path = ROOT / 'data/raw' / source
        if not path.is_file():
            continue
        with path.open(encoding='utf-8') as file:
            for line in file:
                item = json.loads(line)
                tags = item.get('tags', {})
                category = kind(tags)
                points = item.get('geometry', [])
                name = tags.get('name:en') or tags.get('name')
                if category and name and points:
                    add(f"w{item['id']}", name, [tags.get('name'), tags.get('alt_name')], category,
                        sum(p['lon'] for p in points) / len(points), sum(p['lat'] for p in points) / len(points))
    transit = json.loads((ROOT / 'public/data/transit.json').read_text(encoding='utf-8'))
    for route in transit['routes']:
        if route['type'] != 'bus':
            for stop in route['stations']:
                add(stop['id'], stop['name'], [], 'Station', stop['lon'], stop['lat'])

    unique = {}
    for item in items:
        key = (normalise(item['name']), item['kind'], round(item['lon'], 3), round(item['lat'], 3))
        unique.setdefault(key, item)
    places = sorted(unique.values(), key=lambda item: (item['name'].casefold(), item['id']))
    cells = {}
    for index, item in enumerate(places):
        cell = (math.floor((item['lon'] - 77.21) * 97.8), math.floor((28.63 - item['lat']) * 111.32))
        cells.setdefault(f'{cell[0]},{cell[1]}', []).append(index)
    target = ROOT / 'public/data/ncr-places.json'
    temporary = target.with_suffix('.partial')
    temporary.write_text(json.dumps({'source': '© OpenStreetMap contributors / ODbL 1.0', 'cellMetres': 1000, 'places': places, 'cells': cells}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    temporary.replace(target)
    print(f'Indexed {len(places)} named places in {len(cells)} cells')


if __name__ == '__main__':
    main()
