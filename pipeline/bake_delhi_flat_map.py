"""Build the standalone, WebGL-free Delhi overview from the bundled Metro alignments."""
import json
import math
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
routes = json.loads((ROOT / "public/data/transit.json").read_bytes())["routes"]
places = [("India Gate", 77.2295, 28.6129), ("Connaught Place", 77.2167, 28.6315),
          ("Red Fort", 77.241, 28.6562), ("IGI Airport", 77.1, 28.5562),
          ("Qutub Minar", 77.1855, 28.5244), ("Noida Sector 18", 77.3255, 28.5708),
          ("Cyber Hub", 77.0887, 28.495), ("Signature Bridge", 77.226, 28.704)]


def project(lon, lat):
    return round(300 + (lon - 77.2) * 1750), round(260 + (28.61 - lat) * 2000)


lines = []
for route in routes:
    if route["type"] != "metro":
        continue
    points = []
    for lon, lat in route["points"]:
        point = project(lon, lat)
        if not points or math.dist(points[-1], point) >= 4:
            points.append(point)
    coords = " ".join(f"{x},{y}" for x, y in points)
    lines.append(f'<polyline points="{coords}" stroke="{escape(route["color"])}"><title>{escape(route["name"])}</title></polyline>')

labels = []
for name, lon, lat in places:
    x, y = project(lon, lat)
    labels.append(f'<circle cx="{x}" cy="{y}" r="4"/><text x="{x+7}" y="{y-5}">{escape(name)}</text>')

html = """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Delhi NCR · 2D map</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f4eedf;color:#243e38;font:16px system-ui;height:100dvh;display:flex;flex-direction:column}header,footer{padding:10px 16px}header{padding-top:65px}h1{margin:0;font-size:1.4rem}p{margin:.3em 0}button{padding:7px 14px;margin-right:6px;color:inherit;border:1px solid #938b79;border-radius:6px;background:#fffaf0}main{flex:1;min-height:0;overflow:auto;background:#e9dfc7}svg{display:block;width:100%;height:100%}text{font:600 13px system-ui;fill:#273e38;paint-order:stroke;stroke:#fff7e5;stroke-width:4px}a{color:inherit}</style>
<header><h1>Delhi NCR · 2D map</h1><p>Landmarks and mapped Metro lines</p><button id="larger" aria-label="Zoom in">+</button><button id="smaller" aria-label="Zoom out">−</button></header>
<main tabindex="0" aria-label="Scrollable map"><svg viewBox="0 0 620 530" role="img" aria-label="Delhi NCR landmarks and Metro lines" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke-width="2.6" stroke-linejoin="round">""" + "".join(lines) + '</g><g fill="#384b3d">' + "".join(labels) + """</g></svg></main>
<footer>Metro geography © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a></footer>
<script>const map=document.querySelector('svg');let zoom=1;function resize(step){zoom=Math.max(1,Math.min(4,zoom+step));map.style.width=map.style.height=(zoom*100)+'%';larger.disabled=zoom===4;smaller.disabled=zoom===1}larger.onclick=()=>resize(.5);smaller.onclick=()=>resize(-.5);resize(0)</script></html>"""
out = ROOT / "public/maps/delhi-2d-v1.html"
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding="utf-8")
