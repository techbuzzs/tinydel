"""Bake optional Pune city scenery and mapped Metro and rail corridors from OpenStreetMap."""

import argparse
import json

from bake_city_previews import ROOT, bbox
from bake_mumbai_scene import flat, measured_height, request, shape, vertices


CENTRE = (73.855, 18.523)
BOUNDS = '18.42,73.65,18.70,74.02'
ROUTES = {
    13917123: ('Purple Line · PCMC to Swargate', 'metro', '#8b5495', 'elevated'),
    13916710: ('Aqua Line · Vanaz to Ramwadi', 'metro', '#278fac', 'elevated'),
    21872220: ('Pink Line · Maan to District Court', 'metro', '#ce5084', 'elevated'),
    2309678: ('Pune–Lonavala Local', 'rail', '#85504a', 'surface'),
    18029245: ('Deccan Queen · 12128', 'rail', '#805c40', 'surface'),
}
AREAS = (
    (18.5194, 73.8553, 820), (18.5018, 73.8514, 600), (18.5523, 73.9015, 540),
    (18.5286, 73.8740, 670), (18.5821, 73.9197, 550), (18.533, 73.854, 580),
    (18.509, 73.804, 550), (18.630, 73.798, 620), (18.588, 73.733, 620),
)


def main(refresh):
    ids = ','.join(map(str, ROUTES))
    def fetch(key, query):
        return request(key, query, refresh, city='pune')

    raw = fetch('transit', f'[out:json][timeout:35];rel(id:{ids});out geom;')
    nodes = fetch('transit-stops', f'[out:json][timeout:35];rel(id:{ids});node(r);out tags;')
    ways = fetch('scene-geography', f'''[out:json][timeout:35];(
        way["waterway"~"^(river|canal)$"]({BOUNDS});way["natural"="water"]({BOUNDS});
        way["leisure"="park"]({BOUNDS});way["highway"~"^(motorway|trunk|primary)$"]({BOUNDS});
        way["aeroway"="runway"](18.552,73.887,18.61,73.956);
        way["railway"="subway"]["tunnel"="yes"](18.485,73.82,18.547,73.89);
        );out geom;''')
    detail_query = ''.join(f'way["building"]({area});way["highway"~"^(tertiary|residential|living_street|unclassified)$"]({area});'
                           for area in (bbox(*entry) for entry in AREAS))
    districts = fetch('scene-districts', f'[out:json][timeout:35];({detail_query});out geom;')
    names = {node['id']: node.get('tags', {}).get('name:en', node.get('tags', {}).get('name'))
             for node in nodes['elements']}
    routes = [shape(relation, names, CENTRE, ROUTES, (-51000, -41000, 14500, 14000))
              for relation in raw['elements'] if relation['id'] in ROUTES]
    if len(routes) != len(ROUTES) or any(not route['sections'] for route in routes):
        raise ValueError('Missing Pune route geometry')
    purple_links = {m['ref'] for e in raw['elements'] if e['id'] == 13917123 for m in e['members'] if m['type'] == 'way'}
    routes.sort(key=lambda route: list(ROUTES).index(route['id']))
    layers = {}
    for way in ways['elements']:
        tags = way['tags']
        if 'railway' in tags and way['id'] not in purple_links:
            continue
        kind = ('road' if 'highway' in tags else 'park' if 'leisure' in tags else 'runway'
                if 'aeroway' in tags else 'river' if 'waterway' in tags else 'underground' if 'railway' in tags else 'water')
        points = vertices(way.get('geometry', []), step=4 if kind in ('runway', 'underground') else 16, centre=CENTRE)
        if len(points) >= 2 and not any(max(map(abs, point)) > 90000 for point in points):
            layers.setdefault(kind, []).append(flat(points))
    routes[0]['underground'] = layers.pop('underground', [])
    buildings = []
    for way in districts['elements']:
        tags = way['tags']
        points = vertices(way.get('geometry', []), step=2 if 'building' in tags else 8, centre=CENTRE)
        if 'building' in tags and len(points) >= 4 and points[0] == points[-1]:
            buildings.append([measured_height(tags), *flat(points)])
        elif 'highway' in tags and len(points) >= 2:
            layers.setdefault('street', []).append(flat(points))

    target = ROOT / 'public/cities/pune/scene-v1.json'
    stage = target.with_suffix('.tmp')
    stage.write_text(json.dumps({'version': 1, 'source': 'OpenStreetMap contributors / ODbL 1.0',
                                 'routes': routes, 'layers': layers, 'buildings': buildings},
                                ensure_ascii=False, separators=(',', ':')), 'utf-8')
    stage.replace(target)
    print('Pune', len(buildings), 'buildings;', len(routes), 'routes;', target.stat().st_size, 'bytes', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true')
    main(parser.parse_args().refresh)
