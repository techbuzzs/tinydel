"""Preserve OSM multipolygon water/landuse/building relations from the PBF."""
import json
import osmium
from shapely import wkb
from fetch_delhi_geodata import ROOT, BOUNDS, selected


def main(source=None):
    factory=osmium.geom.WKBFactory()
    target=ROOT/'data/raw/ncr-areas.jsonl'
    temporary=target.with_suffix('.partial')
    south,west,north,east=BOUNDS
    count=0
    with temporary.open('w',encoding='utf-8') as output:
        class Areas(osmium.SimpleHandler):
            def area(self,area):
                nonlocal count
                if area.from_way():
                    return
                tags=dict(area.tags)
                if not selected(tags):
                    return
                try:
                    geometry=wkb.loads(factory.create_multipolygon(area),hex=True)
                except Exception:
                    return
                minx,miny,maxx,maxy=geometry.bounds
                if maxx<west or minx>east or maxy<south or miny>north:
                    return
                for index,polygon in enumerate(geometry.geoms):
                    item={'type':'area','id':f'relation-{area.orig_id()}-{index}','tags':tags,'geometry':[{'lon':lon,'lat':lat} for lon,lat in polygon.exterior.coords],'holes':[[{'lon':lon,'lat':lat} for lon,lat in ring.coords] for ring in polygon.interiors]}
                    output.write(json.dumps(item,separators=(',',':'))+'\n')
                    count+=1
        Areas().apply_file(str(source or ROOT/'data/raw/northern-zone-latest.osm.pbf'),locations=True,idx='flex_mem')
    temporary.replace(target)
    print(f'Extracted {count} relation polygon parts',flush=True)


if __name__=='__main__':
    main()
