"""Acquire real OSM geometry from a regional PBF or bounded Overpass mirrors.

The PBF is retained only in ignored data/raw. Public output is built separately.
"""
import argparse
import json
import pathlib
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1]
BOUNDS = (28.40, 76.84, 28.88, 77.45)
CENTRES = [(77.2295,28.6129),(77.2167,28.6315),(77.241,28.6562),(77.10,28.5562),(77.0887,28.495),(77.3255,28.5708),(77.1855,28.5244),(77.2588,28.5535),(77.2773,28.6127),(77.226,28.704)]
PBF_URL = 'https://download.geofabrik.de/asia/india/northern-zone-latest.osm.pbf'
MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
KEYS = ('building', 'building:part', 'highway', 'waterway', 'railway', 'aeroway', 'landuse')


def selected(tags):
    return any(key in tags for key in KEYS) or tags.get('natural') in ('water','wood','grassland','scrub') or tags.get('leisure') == 'park'


def download_pbf(destination):
    temporary = destination.with_suffix('.download')
    request = urllib.request.Request(PBF_URL, headers={'User-Agent': 'TinyDelhi/2.0 OSM extract'})
    with urllib.request.urlopen(request, timeout=120) as source, temporary.open('wb') as output:
        while chunk := source.read(1024 * 1024):
            output.write(chunk)
    temporary.replace(destination)


def extract_pbf(source, destination):
    try:
        import osmium
    except ImportError as error:
        raise RuntimeError('PBF input requires python -m pip install osmium') from error
    south, west, north, east = BOUNDS
    temporary = destination.with_suffix('.partial')
    count = 0
    with temporary.open('w', encoding='utf-8') as output:
        class Extractor(osmium.SimpleHandler):
            def way(self, way):
                nonlocal count
                tags = dict(way.tags)
                if not selected(tags):
                    return
                try:
                    coordinates = [(node.lon, node.lat) for node in way.nodes]
                except osmium.InvalidLocationError:
                    return
                if len(coordinates) < 2:
                    return
                xs, ys = zip(*coordinates)
                if max(xs) < west or min(xs) > east or max(ys) < south or min(ys) > north:
                    return
                record = {'type':'way', 'id':way.id, 'tags':tags, 'geometry':[{'lon':lon,'lat':lat} for lon,lat in coordinates]}
                output.write(json.dumps(record, separators=(',', ':')) + '\n')
                count += 1
        Extractor().apply_file(str(source), locations=True, idx='flex_mem')
    if not count:
        temporary.unlink(missing_ok=True)
        raise RuntimeError('PBF extraction produced no features')
    temporary.replace(destination)
    metadata = {'url':PBF_URL,'input':source.name,'license':'ODbL 1.0','attribution':'© OpenStreetMap contributors','fetched_at':time.time(),'bbox':BOUNDS,'features':count,'geometry':'OSM ways; relation multipolygon assembly is not included'}
    destination.with_suffix('.metadata.json').write_text(json.dumps(metadata, indent=2), encoding='utf-8')
    print(f'Extracted {count} real features to {destination}', flush=True)


def fetch_box(box, destination):
    bbox = ','.join(map(str, box))
    selectors = ''.join(f'way[{key}]({bbox});' for key in KEYS)
    query = f'[out:json][timeout:90];({selectors}way[natural=water]({bbox});way[leisure=park]({bbox}););out geom;'
    for endpoint in MIRRORS:
        try:
            request = urllib.request.Request(endpoint, data=urllib.parse.urlencode({'data':query}).encode(), headers={'User-Agent':'TinyDelhi/2.0 OSM extract'})
            with urllib.request.urlopen(request, timeout=110) as response:
                data = json.load(response)
            if 'elements' not in data or data.get('remark'):
                raise ValueError('Incomplete Overpass response')
            data['tinydel_source'] = {'url':endpoint,'license':'ODbL 1.0','attribution':'© OpenStreetMap contributors','fetched_at':time.time(),'bbox':box}
            temporary = destination.with_suffix('.partial')
            temporary.write_text(json.dumps(data), encoding='utf-8')
            temporary.replace(destination)
            print(f'{destination.name}: {len(data["elements"])} features', flush=True)
            return True
        except Exception as error:
            print(f'{endpoint}: {type(error).__name__}: {error}', flush=True)
    return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', choices=['auto','pbf','overpass'], default='auto')
    parser.add_argument('--pbf', type=pathlib.Path, help='Use an existing .osm.pbf file')
    parser.add_argument('--full', action='store_true', help='Fetch all NCR with bounded Overpass cells if PBF fails')
    parser.add_argument('--limit', type=int, default=10)
    parser.add_argument('--refresh', action='store_true')
    args = parser.parse_args()
    target = ROOT / 'data/raw'
    target.mkdir(parents=True, exist_ok=True)
    if args.source != 'overpass':
        try:
            source = args.pbf or target / 'northern-zone-latest.osm.pbf'
            if not source.exists() or (args.refresh and not args.pbf):
                download_pbf(source)
            destination = target / 'ncr-features.jsonl'
            if args.refresh or not destination.exists():
                extract_pbf(source, destination)
            if args.refresh or not (target / 'ncr-areas.jsonl').exists():
                from extract_osm_areas import main as extract_areas
                extract_areas(source)
            return
        except Exception as error:
            if args.source == 'pbf':
                raise
            print(f'PBF unavailable ({error}); trying bounded Overpass mirrors.', flush=True)
    boxes = [(28.515,77.055,28.595,77.145)]
    if args.full:
        boxes += [(round(28.40+y*.04,5), round(76.84+x*.05,5), min(28.88,round(28.44+y*.04,5)), min(77.45,round(76.89+x*.05,5))) for y in range(12) for x in range(13)]
    else:
        boxes += [(lat-.009,lon-.0103,lat+.009,lon+.0103) for lon,lat in CENTRES[:args.limit]]
    failures = 0
    for index, box in enumerate(boxes):
        destination = target / f'osm-phase2-{index}.json'
        if destination.exists() and not args.refresh:
            continue
        if not fetch_box(box, destination):
            failures += 1
    if failures:
        raise SystemExit(f'{failures} extracts unavailable. Successful data is retained; no synthetic geometry is introduced.')


if __name__ == '__main__':
    main()
