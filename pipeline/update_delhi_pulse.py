"""Validate and atomically import an owner-curated Delhi Pulse JSON programme."""
import argparse
import datetime
import json
import os
import pathlib
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]


def download(url, headers=None):
    if urllib.parse.urlsplit(url).scheme != 'https':
        raise ValueError('Feed must use HTTPS')
    request = urllib.request.Request(url, headers={'User-Agent': 'TinyDelhi/3.0', **(headers or {})})
    with urllib.request.urlopen(request, timeout=15) as response:
        if urllib.parse.urlsplit(response.geturl()).scheme != 'https':
            raise ValueError('Feed redirected outside HTTPS')
        data = response.read(2_000_001)
    if len(data) > 2_000_000:
        raise ValueError('Feed exceeds 2 MB')
    return data


def read_venue_feed(url, format):
    data = download(url)
    if format == 'json':
        result = json.loads(data)
        return result['events'] if isinstance(result, dict) else result
    if format != 'rss':
        raise ValueError('Use json or rss')
    items = ET.fromstring(data).findall('./channel/item')
    # Use explicit event times. RSS publication dates do not describe venue schedules.
    events = []
    for item in items:
        fields = {child.tag.split('}')[-1].lower(): child.text for child in item}
        start = fields.get('start') or fields.get('startdate')
        end = fields.get('end') or fields.get('enddate')
        if start and end and fields.get('title'):
            events.append({'title': fields['title'], 'start': start, 'end': end, 'sourceUrl': fields.get('link') or url})
    return events


def refresh(programme):
    updated = False
    tmdb_key = os.environ.get('TMDB_API_KEY')
    if tmdb_key:
        url = 'https://api.themoviedb.org/3/movie/now_playing?region=IN&language=en-IN&page=1'
        if tmdb_key.startswith('eyJ'):
            headers = {'Authorization': f'Bearer {tmdb_key}'}
        else:
            url += '&' + urllib.parse.urlencode({'api_key': tmdb_key})
            headers = {}
        try:
            rows = json.loads(download(url, headers))['results']
            programme['cinemaSpotlight'] = [
                {'title': row['title'], 'releaseDate': row.get('release_date'), 'sourceUrl': f"https://www.themoviedb.org/movie/{row['id']}"}
                for row in rows[:12] if isinstance(row.get('id'), int) and isinstance(row.get('title'), str)
            ]
            updated = True
        except (OSError, ValueError, KeyError, TypeError):
            print('TMDB unavailable; kept the previous spotlight.')
    venues = {venue['id']: venue for venue in programme['venues']}
    for source in json.loads((os.environ.get('DELHI_VENUE_FEEDS') or '[]')):
        venue = venues.get(source['venueId'])
        if not venue:
            continue
        try:
            events = []
            for event in read_venue_feed(source['url'], source.get('format', 'json'))[:50]:
                events.append({'title': event['title'][:200], 'start': event['start'], 'end': event['end'],
                               'sourceUrl': event.get('sourceUrl') or source['url'], 'sample': False})
            candidate = {**venue, 'events': events or [event for event in venue['events'] if event['sample']]}
            validate({'venues': [candidate]})
            venue.update(candidate)
            updated = True
        except (OSError, ValueError, KeyError, TypeError, AssertionError, ET.ParseError):
            print(f"Schedule unavailable for {venue['id']}; kept the previous listings.")
    return updated

def validate(data):
    assert isinstance(data.get('venues'), list), 'venues must be a list'
    ids = set()
    for venue in data['venues']:
        assert venue['id'] not in ids, 'duplicate venue id'
        ids.add(venue['id'])
        assert venue['kind'] in ('stadium', 'event', 'cinema')
        assert 76.84 <= venue['lon'] <= 77.45 and 28.4 <= venue['lat'] <= 28.88
        assert isinstance(venue['name'], str) and venue['name']
        for event in venue['events']:
            start = datetime.datetime.fromisoformat(event['start'].replace('Z', '+00:00'))
            end = datetime.datetime.fromisoformat(event['end'].replace('Z', '+00:00'))
            assert start.tzinfo and end.tzinfo and end > start, 'event times require offsets and positive duration'
            assert isinstance(event['sample'], bool)
            assert event.get('sample') or event.get('sourceUrl', '').startswith('https://'), 'real events require a source'
    return data

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=pathlib.Path, help='Curated programme JSON; omit to validate bundled data')
    parser.add_argument('--refresh', action='store_true', help='Refresh from configured TMDB and venue feeds')
    args = parser.parse_args()
    target = ROOT / 'public/data/delhi-pulse.json'
    data = validate(json.loads((args.input or target).read_text(encoding='utf-8')))
    changed = refresh(data) if args.refresh else False
    if args.input or changed:
        validate(data)
        data['updatedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
        temporary = target.with_suffix('.json.tmp')
        temporary.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding='utf-8')
        temporary.replace(target)
    print(f"Validated {len(data['venues'])} Delhi Pulse venues")

if __name__ == '__main__':
    main()
