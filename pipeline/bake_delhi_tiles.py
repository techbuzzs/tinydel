"""Bake clipped 2 km real OSM tiles, terrain-relative heights and IGI surfaces.

Requires Shapely. No procedural buildings or streets are generated.
"""
import json
import math
import re
from collections import Counter
from shapely.geometry import Polygon, LineString, Point, box
from shapely import make_valid
from shapely.strtree import STRtree
from fetch_delhi_geodata import ROOT, BOUNDS


def project(lon,lat):
    return [(lon-77.21)*97800,(28.63-lat)*111320]


def unproject(x,z):
    return [77.21+x/97800,28.63-z/111320]


def number(value,fallback):
    match=re.match(r'^\s*([\d.]+)',str(value or ''))
    try:
        result=float(match.group(1)) if match else fallback
        if match and ('ft' in str(value) or "'" in str(value)):
            result*=.3048
        return max(0,min(400,result))
    except ValueError:
        return fallback


def records():
    full=ROOT/'data/raw/ncr-features.jsonl'
    if full.exists():
        for source_path in [full, ROOT/'data/raw/ncr-areas.jsonl']:
            if source_path.exists():
                with source_path.open(encoding='utf-8') as source:
                    for line in source:
                        yield json.loads(line)
        return
    seen=set()
    for path in sorted((ROOT/'data/raw').glob('osm-*.json')):
        for item in json.loads(path.read_text(encoding='utf-8')).get('elements',[]):
            if item['id'] not in seen:
                seen.add(item['id'])
                yield item


def classify(tags):
    landuse=tags.get('landuse','')
    building=tags.get('building','')
    if landuse in ('commercial','retail') or building in ('commercial','retail','office','hotel'):
        return 'commercial'
    if landuse in ('industrial','railway') or building in ('industrial','warehouse'):
        return 'industrial'
    if tags.get('leisure') in ('park','garden','nature_reserve') or landuse in ('grass','forest','recreation_ground','meadow','village_green','cemetery') or tags.get('natural') in ('wood','grassland','scrub'):
        return 'green'
    if landuse in ('institutional','education','military') or building in ('school','university','college','hospital','civic','government','temple','church','mosque'):
        return 'institutional'
    if landuse=='residential' or building in ('residential','apartments','house','detached','terrace','semidetached_house','hut'):
        return 'residential'
    return 'unknown'


def parts(geometry,kind):
    if geometry.is_empty:
        return
    if geometry.geom_type==kind:
        yield geometry
    elif hasattr(geometry,'geoms'):
        for child in geometry.geoms:
            yield from parts(child,kind)


def coordinates(ring):
    return [[round(x,1),round(z,1)] for x,z in ring.coords]


def main():
    target=ROOT/'public/tiles'
    target.mkdir(parents=True,exist_ok=True)
    terrain_path=ROOT/'public/data/terrain.json'
    terrain=json.loads(terrain_path.read_text()) if terrain_path.exists() else None
    def elevation(lon,lat):
        if not terrain:
            return 0
        col=max(0,min(terrain['width']-1,round((lon-terrain['origin'][0])/terrain['step'][0])))
        row=max(0,min(terrain['height']-1,round((lat-terrain['origin'][1])/terrain['step'][1])))
        return round(terrain['elevations'][row*terrain['width']+col]-terrain['baseline'],1)
    south,west,north,east=BOUNDS
    xmin,zmax=project(west,south)
    xmax,zmin=project(east,north)
    boundary=box(xmin,zmin,xmax,zmax)
    land_polygons=[]
    land_labels=[]
    for item in records():
        tags=item.get('tags',{})
        label=classify(tags)
        geometry=item.get('geometry',[])
        if label=='unknown' or 'building' in tags or len(geometry)<4:
            continue
        if geometry[0]!=geometry[-1]:
            continue
        polygon=make_valid(Polygon([project(p['lon'],p['lat']) for p in geometry], [[project(p['lon'],p['lat']) for p in ring] for ring in item.get('holes',[])]))
        for part in parts(polygon,'Polygon'):
            land_polygons.append(part)
            land_labels.append(label)
    land_tree=STRtree(land_polygons)
    tiles={}
    def tile(tx,tz):
        key=f'{tx}_{tz}'
        if key not in tiles:
            tiles[key]={'id':key,'x':tx*2000,'z':tz*2000,'buildings':[],'paths':[],'polygons':[],'source':'OpenStreetMap / ODbL 1.0'}
        return tiles[key]
    runways=[]
    surfaces=[]
    count=0
    land_counts=Counter()
    for item in records():
        raw=item.get('geometry',[])
        if len(raw)<2:
            continue
        tags=item.get('tags',{})
        points=[project(p['lon'],p['lat']) for p in raw]
        is_building='building' in tags or 'building:part' in tags
        closed=points[0]==points[-1] and len(points)>3
        is_area=closed and (is_building or 'landuse' in tags or tags.get('natural') in ('water','wood','grassland','scrub') or tags.get('leisure')=='park' or tags.get('aeroway') in ('apron','terminal'))
        shape=make_valid(Polygon(points, [[project(p['lon'],p['lat']) for p in ring] for ring in item.get('holes',[])])) if is_area else LineString(points)
        shape=shape.intersection(boundary)
        if shape.is_empty:
            continue
        centre=shape.representative_point()
        lon,lat=unproject(centre.x,centre.y)
        base=elevation(lon,lat)
        label=classify(tags)
        if label=='unknown' and is_building:
            matches=land_tree.query(centre,predicate='within')
            if len(matches):
                best=min(matches,key=lambda i:land_polygons[i].area)
                label=land_labels[best]
        height=number(tags.get('height'),number(tags.get('building:levels'),3)*3.2)
        minimum=number(tags.get('min_height'),number(tags.get('building:min_level'),0)*3.2)
        bridge=tags.get('bridge') not in (None,'no','false')
        underground=tags.get('tunnel') not in (None,'no','false') or int(tags.get('layer','0').split(';')[0])<0 if re.match(r'^-?\d+(;|$)',tags.get('layer','0')) else tags.get('tunnel') not in (None,'no','false')
        kind=tags.get('aeroway') or ('water' if 'waterway' in tags or tags.get('natural')=='water' else 'park' if label=='green' else 'rail' if 'railway' in tags else 'landuse' if 'landuse' in tags else 'road')
        width=number(tags.get('width'),6 if kind=='rail' else 10 if kind=='taxiway' else 45 if kind=='runway' else 12 if bridge else 5)
        deck_height=number(tags.get('height'),8 if bridge else 0)
        # IGI-specific full geometry is preserved for runway/taxiway routing.
        if 77.055<=lon<=77.145 and 28.515<=lat<=28.595 and tags.get('aeroway'):
            geo_points=[[p['lon'],p['lat']] for p in raw]
            if kind=='runway' and not closed and tags.get('ref') in ('09/27','10/28','11L/29R','11R/29L'):
                runways.append({'id':tags.get('ref',str(item['id'])),'start':geo_points[0],'end':geo_points[-1],'width':width,'elevation':237,'osmId':item['id']})
            if kind in ('runway','taxiway','apron','terminal','hangar'):
                surfaces.append({'kind':kind,'name':tags.get('name') or ('Terminal 2' if item['id']==35261858 else tags.get('ref','')),'points':geo_points,'width':width,'closed':closed,'height':height if is_building else 0,'osmId':item['id']})
        if is_building:
            land_counts[label]+=1
        minx,minz,maxx,maxz=shape.bounds
        for tx in range(math.floor(minx/2000),math.floor(maxx/2000)+1):
            for tz in range(math.floor(minz/2000),math.floor(maxz/2000)+1):
                clipped=shape.intersection(box(tx*2000,tz*2000,(tx+1)*2000,(tz+1)*2000))
                geometry_type='Polygon' if is_area else 'LineString'
                for part in parts(clipped,geometry_type):
                    if part.is_empty or (is_area and part.area<1):
                        continue
                    t=tile(tx,tz)
                    record={'points':coordinates(part.exterior if is_area else part),'osmId':item['id']}
                    if is_area and len(part.interiors):
                        record['holes']=[coordinates(ring) for ring in part.interiors]
                    if is_building:
                        record.update(height=round(max(1,height-minimum),1),baseHeight=round(base+minimum,1),estimated=not bool(tags.get('height')),landuse=label)
                        t['buildings'].append(record)
                    elif is_area:
                        record.update(kind=kind,landuse=label,height=base)
                        t['polygons'].append(record)
                    else:
                        record.update(kind=kind,width=width,height=round(base+deck_height,1),baseHeight=base,bridge=bridge,underground=underground,name=tags.get('name',''))
                        t['paths'].append(record)
        count+=1
        if count%50000==0:
            print(f'Baked {count} features',flush=True)
    index=[]
    expected=set()
    for key,t in sorted(tiles.items()):
        path=target/f'{key}.json'
        temporary=path.with_suffix('.partial')
        temporary.write_text(json.dumps(t,separators=(',',':')),encoding='utf-8')
        temporary.replace(path)
        expected.add(path.name)
        index.append({k:t[k] for k in ('id','x','z','source')})
    # Delete only old generated tile files inside the verified public/tiles directory.
    assert target.resolve().is_relative_to((ROOT/'public').resolve())
    for path in target.glob('*_*.json'):
        if path.name not in expected:
            path.unlink()
    (target/'index.json').write_text(json.dumps(index,separators=(',',':')),encoding='utf-8')
    starter=[t['id'] for t in sorted(tiles.values(),key=lambda t:(t['x']+1000)**2+(t['z']+1000)**2)[:9]]
    (target/'starter.json').write_text(json.dumps(starter,separators=(',',':')),encoding='utf-8')
    manifest={'tiles':len(tiles),'buildings':sum(len(t['buildings']) for t in tiles.values()),'osm_tiles':len(tiles),'features':count,'landuse':dict(land_counts),'terrain':'Copernicus GLO-30 sampled at ~250m' if terrain else 'Missing DEM; zero base height','fallback':'None: all bundled geometry derives from OSM','bbox':BOUNDS,'source':'https://download.geofabrik.de/asia/india/northern-zone.html','license':'ODbL 1.0','limitations':['OSM way and relation polygons are included where available; coverage reflects mapped data.','Heights without tags use estimates. Unknown building landuse remains unknown.']}
    (target/'provenance.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    airport={'icao':'VIDP','source':'OpenStreetMap via Geofabrik Northern Zone','license':'ODbL 1.0','elevation':237,'runways':runways,'surfaces':surfaces}
    (ROOT/'public/data').mkdir(parents=True,exist_ok=True)
    (ROOT/'public/data/airport.json').write_text(json.dumps(airport,separators=(',',':')),encoding='utf-8')
    print(json.dumps(manifest),flush=True)
    print(f'Airport {len(runways)} runways and {len(surfaces)} surfaces',flush=True)


if __name__=='__main__':
    main()
