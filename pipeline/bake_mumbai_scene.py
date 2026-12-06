"""Bundle mapped Mumbai rail corridors, coast, roads and airport from OpenStreetMap."""

import argparse
import json
import math
import re
import urllib.parse
import urllib.request

from bake_city_previews import ROOT, SOURCES, bbox


CENTRE = (72.837, 18.953)
BOUNDS = '18.88,72.75,19.27,73.04'
ROUTES = {
    3808111: ('Blue Line · Line 1', 'metro', '#328ac8', 'elevated'),
    13989912: ('Yellow Line · Line 2A', 'metro', '#c69213', 'elevated'),
    13989914: ('Red Line · Line 7', 'metro', '#bd4f42', 'elevated'),
    17876723: ('Aqua Line · Line 3', 'metro', '#23877e', 'underground'),
    11511060: ('Western Line', 'rail', '#7f448f', 'surface'),
    11491271: ('Central Line', 'rail', '#994e42', 'surface'),
    8130328: ('Harbour Line', 'rail', '#4e607b', 'surface'),
}
DETAIL_AREAS = (
    (18.9218, 72.8340, 610), (18.9408, 72.8360, 680), (18.944, 72.823, 520),
    (19.0159, 72.8445, 520), (19.0516, 72.8322, 630), (19.1301, 72.8217, 500),
    (19.1199, 72.8479, 480), (19.0871, 72.8743, 620), (19.0852, 72.9090, 450),
)


def request(key, query, refresh, city='mumbai'):
    raw = ROOT / 'data/raw/cities' / (city + '-' + key + '.json')
    if raw.exists() and not refresh:
        data = json.loads(raw.read_bytes())
        if data.get('elements') and not data.get('remark'):
            return data
    for source in reversed(SOURCES):
        try:
            url = source + '?' + urllib.parse.urlencode({'data': query})
            req = urllib.request.Request(url, headers={'User-Agent': 'TinyDel (https://tinydel.0040444.xyz)'})
            with urllib.request.urlopen(req, timeout=48) as response:
                data = json.load(response)
            if not data.get('elements') or data.get('remark'):
                raise ValueError(data.get('remark', 'No elements'))
            raw.parent.mkdir(parents=True, exist_ok=True)
            raw.write_text(json.dumps(data, separators=(',', ':')), 'utf-8')
            return data
        except (ValueError, OSError) as exc:
            print(source, exc, flush=True)
    raise RuntimeError(f'Could not fetch {city} {key}')


def project(point, centre=CENTRE):
    lon, lat = centre
    return (round((point['lon'] - lon) * 111320 * math.cos(math.radians(lat))),
            round((lat - point['lat']) * 111320))


def vertices(geometry, step=5, centre=CENTRE):
    points = []
    for item in geometry:
        if item is None:
            continue
        x, y = project(item, centre)
        point = (round(x / step) * step, round(y / step) * step)
        if not points or points[-1] != point:
            points.append(point)
    return points


def flat(points):
    return [value for point in points for value in point]


def measured_height(tags):
    metres = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*', tags.get('height', ''))
    if metres:
        return max(3, min(270, round(float(metres[1]))))
    levels = re.fullmatch(r'\s*(\d+(?:\.\d+)?)\s*', tags.get('building:levels', ''))
    return max(3, min(270, round(float(levels[1]) * 3.15))) if levels else 0


def shape(relation, names, centre=CENTRE, routes=ROUTES, limits=(-34000, -38000, 34000, 9500)):
    points = []
    distance = 0
    sections = []
    left, north, right, south = limits
    def inside(point):
        return left <= point[0] <= right and north <= point[1] <= south
    ways = [vertices(member['geometry'], centre=centre) for member in relation['members']
            if member['type'] == 'way' and member.get('geometry')
            and member.get('role') in ('', 'forward', 'backward')]
    ways = [way for way in ways if len(way) > 1]
    if len(ways) > 1 and min(math.dist(ways[0][0], ways[1][i]) for i in (0, -1)) < min(
            math.dist(ways[0][-1], ways[1][i]) for i in (0, -1)):
        ways[0].reverse()
    for way in ways:
        if points and math.dist(points[-1], way[-1]) < math.dist(points[-1], way[0]):
            way.reverse()
        for index, point in enumerate(way):
            gap = math.dist(points[-1], point) if points else 0
            if (index == 0 and gap > 105) or not inside(point):
                if distance > 420:
                    sections.append(points)
                points = []
                distance = 0
            if inside(point) and (not points or points[-1] != point):
                distance += gap if points else 0
                points.append(point)
    if distance > 420:
        sections.append(points)
    stops = []
    for member in relation['members']:
        if member['type'] != 'node' or not member.get('role', '').startswith('stop') or 'lon' not in member:
            continue
        name = names.get(member['ref'])
        point = project(member, centre)
        if name and inside(point):
            stops.append([name, *point])
    name, mode, colour, level = routes[relation['id']]
    return {'id': relation['id'], 'name': name, 'mode': mode, 'colour': colour, 'level': level,
            'sections': [flat(section) for section in sections], 'stops': stops}


def main(refresh):
    ids = ','.join(map(str, ROUTES))
    raw = request('transit', f'[out:json][timeout:35];rel(id:{ids});out geom;', refresh)
    stops = request('transit-stops', f'[out:json][timeout:35];rel(id:{ids});node(r);out tags;', refresh)
    map_ways = request('scene-geography', f'''[out:json][timeout:35];(
        way["natural"="coastline"]({BOUNDS});way["natural"="water"]({BOUNDS});
        way["leisure"="park"]({BOUNDS});way["highway"~"^(motorway|trunk|primary)$"]({BOUNDS});
        way["aeroway"="runway"](19.05,72.81,19.12,72.92);
        );out geom;''', refresh)
    detail_query = ''.join(f'way["building"]({area});way["highway"~"^(tertiary|residential|living_street|unclassified)$"]({area});'
                           for area in (bbox(*entry) for entry in DETAIL_AREAS))
    areas = request('scene-districts', f'[out:json][timeout:38];({detail_query});out geom;', refresh)
    names = {node['id']: node.get('tags', {}).get('name:en', node.get('tags', {}).get('name'))
             for node in stops['elements']}
    routes = [shape(relation, names) for relation in raw['elements'] if relation['id'] in ROUTES]
    if len(routes) != len(ROUTES) or any(not route['sections'] for route in routes):
        raise ValueError('Missing route geometry')
    layers = {}
    for way in map_ways['elements']:
        tags = way.get('tags', {})
        kind = ('road' if 'highway' in tags else 'park' if 'leisure' in tags else 'runway'
                if 'aeroway' in tags else 'coast' if tags.get('natural') == 'coastline' else 'water')
        points = vertices(way.get('geometry', []), step=18 if kind != 'runway' else 2)
        if len(points) >= 2 and not any(max(map(abs, point)) > 90000 for point in points):
            layers.setdefault(kind, []).append(flat(points))
    buildings = []
    for way in areas['elements']:
        tags = way['tags']
        points = vertices(way.get('geometry', []), step=2 if 'building' in tags else 8)
        if 'building' in tags and len(points) >= 4 and points[0] == points[-1]:
            buildings.append([measured_height(tags), *flat(points)])
        elif 'highway' in tags and len(points) >= 2:
            layers.setdefault('street', []).append(flat(points))
    out = ROOT / 'public/cities/mumbai/scene-v1.json'
    stage = out.with_suffix('.tmp')
    stage.write_text(json.dumps({'version': 1, 'source': 'OpenStreetMap contributors / ODbL 1.0',
                                 'routes': routes, 'layers': layers, 'buildings': buildings}, ensure_ascii=False, separators=(',', ':')), 'utf-8')
    stage.replace(out)
    for route in routes:
        print(route['name'], len(route['sections']), len(route['stops']))
    print(out.stat().st_size, len(buildings), 'buildings')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true')
    main(parser.parse_args().refresh)
