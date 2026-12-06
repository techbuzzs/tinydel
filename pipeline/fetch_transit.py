"""Build real transit polylines from a Geofabrik PBF or an authorised GTFS ZIP.

OSM geometry is retained vertex-for-vertex. Disconnected member ways become
separate variants so the renderer never draws fictional connecting tracks.
"""
import argparse
import csv
import datetime
import io
import json
import math
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 97800, (a[1] - b[1]) * 111320)


def station_projection(station, points):
    best = (float('inf'), 0)
    travelled = 0
    for a, b in zip(points, points[1:]):
        dx, dz = (b[0]-a[0])*97800, (b[1]-a[1])*111320
        length = math.hypot(dx,dz)
        ratio = max(0,min(1,((station['lon']-a[0])*97800*dx+(station['lat']-a[1])*111320*dz)/(length*length or 1)))
        projected = [a[0]+(b[0]-a[0])*ratio,a[1]+(b[1]-a[1])*ratio]
        distance = metres([station['lon'],station['lat']],projected)
        if distance < best[0]:
            best = distance, travelled+ratio*length
        travelled += length
    return {**station,'distance':round(best[1],2),'trackDistance':round(best[0],2)}


def level(tags):
    if tags.get('tunnel') not in (None,'no') or tags.get('location')=='underground':
        return -12
    if tags.get('bridge') not in (None,'no'):
        return 12
    return 0


def from_pbf(path):
    import osmium
    relations={}
    class Relations(osmium.SimpleHandler):
        def relation(self,r):
            tags=dict(r.tags)
            metro=tags.get('route') in ('subway','light_rail') and tags.get('network') in ('Delhi Metro','RapidX','Rapid Metro Gurgaon','Noida Metro')
            extras=r.id in (2536069,19841040,7460412,7611276,7611290)
            if metro or extras:
                relations[r.id]={'tags':tags,'members':[(m.type,m.ref,m.role) for m in r.members]}
    Relations().apply_file(str(path))
    wanted_ways={ref for r in relations.values() for kind,ref,role in r['members'] if kind=='w'}
    wanted_nodes={ref for r in relations.values() for kind,ref,role in r['members'] if kind=='n'}
    ways={}
    class Ways(osmium.SimpleHandler):
        def way(self,w):
            if w.id in wanted_ways:
                refs=[n.ref for n in w.nodes]
                ways[w.id]={'nodes':refs,'tags':dict(w.tags)}
                wanted_nodes.update(refs)
    Ways().apply_file(str(path))
    nodes={}
    class Nodes(osmium.SimpleHandler):
        def node(self,n):
            if n.id in wanted_nodes:
                nodes[n.id]={'point':[n.location.lon,n.location.lat],'tags':dict(n.tags)}
    Nodes().apply_file(str(path))
    output=[]
    for rid,relation in relations.items():
        tags=relation['tags']
        track=[]
        stations=[]
        for kind,ref,role in relation['members']:
            item=nodes.get(ref) if kind=='n' else ways.get(ref)
            if not item:
                continue
            is_station=role.startswith(('stop','platform'))
            if is_station:
                coordinates=[item['point']] if kind=='n' else [nodes[n]['point'] for n in item['nodes'] if n in nodes]
                name=item['tags'].get('name:en') or item['tags'].get('name')
                if coordinates and name:
                    lon=sum(p[0] for p in coordinates)/len(coordinates)
                    lat=sum(p[1] for p in coordinates)/len(coordinates)
                    stations.append({'id':f'osm-{kind}{ref}','name':name,'lon':lon,'lat':lat})
            elif kind=='w' and len(item['nodes'])>1:
                refs=[n for n in item['nodes'] if n in nodes]
                if len(refs)>1:
                    track.append((refs,level(item['tags'])))
        # Route members are ordered in PTv2. Orient each chain and join exact endpoints.
        chains=[]
        while track:
            refs,height=track.pop(0)
            chain=list(refs)
            heights=[height]*len(refs)
            changed=True
            while changed:
                changed=False
                for index,(refs,height) in enumerate(track):
                    if refs[0]==chain[-1]:
                        chain.extend(refs[1:]);heights.extend([height]*(len(refs)-1))
                    elif refs[-1]==chain[-1]:
                        chain.extend(refs[-2::-1]);heights.extend([height]*(len(refs)-1))
                    elif refs[-1]==chain[0]:
                        chain=refs[:-1]+chain;heights=[height]*(len(refs)-1)+heights
                    elif refs[0]==chain[0]:
                        chain=list(reversed(refs[1:]))+chain;heights=[height]*(len(refs)-1)+heights
                    else:
                        continue
                    track.pop(index);changed=True;break
            chains.append((chain,heights))
        for index,(chain,heights) in enumerate(chains):
            points=[nodes[n]['point'] for n in chain]
            length=sum(metres(a,b) for a,b in zip(points,points[1:]))
            if length<500:
                continue
            projected=[station_projection(s,points) for s in stations]
            projected=sorted((s for s in projected if s['trackDistance']<150),key=lambda s:s['distance'])
            unique=[]
            for station in projected:
                if any(s['name']==station['name'] and abs(s['distance']-station['distance'])<200 for s in unique):
                    continue
                unique.append(station)
            if len(unique)<2:
                continue
            name=tags.get('name:en') or tags.get('name') or tags.get('ref')
            output.append({'id':f'osm-{rid}-{index}','name':name,'type':'bus' if tags.get('route')=='bus' else 'rail' if tags.get('route')=='train' else 'metro','color':tags.get('colour','#719475'),'points':points,'pointLevels':heights,'stations':unique,'source':f'https://www.openstreetmap.org/relation/{rid}','lengthMeters':round(length,2),'geometryGaps':0,'sourceParts':len(chains),'timetable':'simulated','geometry':'OSM track nodes; connected component','osmTimestamp':None})
    return output


def from_gtfs(path):
    with zipfile.ZipFile(path) as archive:
        def rows(filename):
            names=[name for name in archive.namelist() if name.rsplit('/',1)[-1]==filename]
            if not names:
                return []
            return list(csv.DictReader(io.StringIO(archive.read(names[0]).decode('utf-8-sig'))))
        stops={r['stop_id']:r for r in rows('stops.txt')}
        routes={r['route_id']:r for r in rows('routes.txt')}
        shapes={}
        for row in rows('shapes.txt'):
            shapes.setdefault(row['shape_id'],[]).append(row)
        if not shapes:
            raise ValueError('GTFS contains no shapes.txt. Station-only lines would be schematic; supply real shapes or use the PBF importer.')
        times={}
        for row in rows('stop_times.txt'):
            times.setdefault(row['trip_id'],[]).append(row)
        output=[]
        seen=set()
        for trip in rows('trips.txt'):
            shape=trip.get('shape_id')
            key=(trip['route_id'],shape,trip.get('direction_id'))
            if key in seen or shape not in shapes:
                continue
            seen.add(key)
            points=[[float(r['shape_pt_lon']),float(r['shape_pt_lat'])] for r in sorted(shapes[shape],key=lambda r:int(r['shape_pt_sequence']))]
            station_rows=[]
            for stop_time in sorted(times.get(trip['trip_id'],[]),key=lambda r:int(r['stop_sequence'])):
                stop=stops.get(stop_time['stop_id'])
                if stop:
                    station_rows.append(station_projection({'id':stop['stop_id'],'name':stop['stop_name'],'lon':float(stop['stop_lon']),'lat':float(stop['stop_lat']),'arrivalTime':stop_time['arrival_time'],'departureTime':stop_time['departure_time']},points))
            route=routes[trip['route_id']]
            output.append({'id':'gtfs-'+trip['trip_id'],'name':route.get('route_long_name') or route.get('route_short_name'),'type':'bus' if route['route_type']=='3' else 'metro','color':'#'+(route.get('route_color') or '719475'),'points':points,'pointLevels':[0]*len(points),'stations':station_rows,'source':path.name,'lengthMeters':round(sum(metres(a,b) for a,b in zip(points,points[1:])),2),'timetable':'GTFS representative trip; service-calendar activation not applied','geometryGaps':0})
        return output


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    source=parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--pbf',type=Path)
    source.add_argument('--gtfs',type=Path)
    args=parser.parse_args()
    routes=from_pbf(args.pbf) if args.pbf else from_gtfs(args.gtfs)
    if not routes:
        raise SystemExit('No complete routes found; existing bundled transit retained.')
    result={'source':'© OpenStreetMap contributors / ODbL 1.0' if args.pbf else 'Imported GTFS; see supplied feed licence','generatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'routes':routes}
    target=ROOT/'public/data/transit.json'
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(json.dumps(result,separators=(',',':'),ensure_ascii=False),encoding='utf-8')
    print(json.dumps({'routes':len(routes),'points':sum(len(r['points']) for r in routes),'stations':sum(len(r['stations']) for r in routes),'names':[r['name'] for r in routes]},ensure_ascii=True))


if __name__=='__main__':
    main()
