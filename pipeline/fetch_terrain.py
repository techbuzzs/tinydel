"""Download Copernicus GLO-30 COGs and bake a bounded NCR terrain grid."""
import json
import pathlib
import urllib.request
from fetch_delhi_geodata import ROOT, BOUNDS


def main():
    import rasterio
    raw = ROOT / 'data/raw'
    raw.mkdir(parents=True, exist_ok=True)
    sources = {}
    urls = []
    for longitude in [76,77]:
        name = f'Copernicus_DSM_COG_10_N28_00_E{longitude:03d}_00_DEM'
        url = f'https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif'
        path = raw / f'{name}.tif'
        if not path.exists():
            temporary = path.with_suffix('.download')
            urllib.request.urlretrieve(url, temporary)
            temporary.replace(path)
        sources[longitude] = rasterio.open(path)
        urls.append(url)
    south,west,north,east=BOUNDS
    width,height=245,193
    dx,dy=(east-west)/(width-1),(north-south)/(height-1)
    elevations=[0.0]*(width*height)
    for longitude,dataset in sources.items():
        indices=[]
        coordinates=[]
        for row in range(height):
            lat=south+row*dy
            for col in range(width):
                lon=west+col*dx
                if int(lon)==longitude:
                    indices.append(row*width+col)
                    coordinates.append((lon,lat))
        for index,value in zip(indices,dataset.sample(coordinates)):
            height_value=float(value[0])
            if not 0<height_value<2000:
                raise ValueError(f'Invalid terrain sample {height_value}')
            elevations[index]=round(height_value,1)
        dataset.close()
    output={'source':'Copernicus DEM GLO-30 public COG, sampled at ~250 m','sourceUrls':urls,'license':'Copernicus DEM License, ESA','attribution':'Copernicus DEM © DLR e.V. 2010-2014; © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA','origin':[west,south],'step':[dx,dy],'width':width,'height':height,'elevations':elevations,'datum':'MSL','baseline':200,'nativeResolutionMetres':30,'sampleSpacingMetres':250}
    target=ROOT/'public/data/terrain.json'
    target.parent.mkdir(parents=True,exist_ok=True)
    target.write_text(json.dumps(output,separators=(',',':')),encoding='utf-8')
    print(f'Terrain {width}x{height}: {min(elevations)}–{max(elevations)} m MSL')


if __name__=='__main__':
    main()
