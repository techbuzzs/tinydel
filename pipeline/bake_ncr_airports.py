"""Build the civilian airport scenery used by the Delhi regional flight view."""

import argparse
import json

from bake_city_previews import ROOT
from bake_mumbai_scene import request


QUERY = '''[out:json][timeout:35];(
    way["aeroway"="terminal"](28.704,77.340,28.707,77.345);
    way["aeroway"~"^(runway|terminal|apron|taxiway)$"](28.116,77.555,28.188,77.660);
    way["aeroway"~"^(runway|terminal|apron)$"](28.577,77.196,28.593,77.215);
    );out geom;'''


def bake(refresh):
    data = request('civil-airports', QUERY, refresh, city='ncr')
    runways, surfaces = [], []
    for way in data['elements']:
        tags = way['tags']
        kind = tags['aeroway']
        points = [[round(node['lon'], 6), round(node['lat'], 6)] for node in way.get('geometry', [])]
        if len(points) < 2:
            continue
        airport = 'VIND' if points[0][1] < 28.3 else 'VIDX' if points[0][0] > 77.33 else 'VIDD'
        if airport == 'VIDX' and way['id'] != 1421530358:
            continue  # Draw Hindon's public passenger terminal only.
        if kind == 'runway':
            if way['id'] not in (1382723131, 34989185):
                continue
            runways.append({'id': tags['ref'], 'airport': airport, 'start': points[0], 'end': points[-1],
                            'width': 45, 'elevation': 199 if airport == 'VIND' else 214})
        else:
            surfaces.append({'kind': kind, 'airport': airport, 'points': points, 'name': tags.get('name', '')})
    if {entry['airport'] for entry in surfaces if entry['kind'] == 'terminal'} != {'VIND', 'VIDD', 'VIDX'}:
        raise ValueError('Civil airport terminal coverage is incomplete')
    out = ROOT / 'public/data/ncr-airports.json'
    out.write_text(json.dumps({'source': 'OpenStreetMap contributors / ODbL 1.0', 'runways': runways, 'surfaces': surfaces},
                              separators=(',', ':')), 'utf-8')
    print(len(runways), 'runways and', len(surfaces), 'airport surfaces')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true')
    bake(parser.parse_args().refresh)
