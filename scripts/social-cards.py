"""Render share previews from TinyDel's bundled OpenStreetMap extracts and original icons."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / "public"
CITY_NAMES = {
    "delhi": "Delhi NCR", "mumbai": "Mumbai", "pune": "Pune", "kolkata": "Kolkata",
    "bhubaneswar": "Bhubaneswar", "chennai": "Chennai", "bengaluru": "Bengaluru", "hyderabad": "Hyderabad",
    "howrah": "Howrah", "secunderabad": "Secunderabad",
    "patna": "Patna", "gaya": "Gaya", "indore": "Indore",
}
PALETTE = {"water": "#90abad", "river": "#70999e", "park": "#a3ad88", "road": "#f2e6c6",
           "coast": "#759ba0", "rail": "#85938b", "building": "#bd9d7f"}
FONT_DIR = Path("/usr/share/fonts/truetype/dejavu")


def features(city):
    if city == "delhi":
        for tile in json.loads((ROOT / "tiles/index.json").read_text()):
            if abs(tile["x"]) > 6000 or abs(tile["z"]) > 6000 or "OpenStreetMap" not in tile["source"]:
                continue
            data = json.loads((ROOT / "tiles" / (tile["id"] + ".json")).read_text())
            for feature in data["polygons"] + data["paths"]:
                kind = feature["kind"]
                if kind in PALETTE:
                    yield kind, [tuple(point) for point in feature["points"]]
        return
    data = json.loads((ROOT / "cities" / city / "starter-v1.json").read_text())
    for kind, rows in data["layers"].items():
        if kind in PALETTE:
            for points in rows:
                yield kind, list(zip(points[::2], points[1::2]))


def render(city):
    scale = 0.125 if city == "delhi" else 0.095
    card = Image.new("RGB", (1200, 630), "#d6ccad")
    draw = ImageDraw.Draw(card)
    order = {"water": 0, "park": 0, "coast": 1, "road": 2, "river": 1, "rail": 3, "building": 4}
    for kind, row in sorted(features(city), key=lambda entry: order[entry[0]]):
        coordinates = [(900 + (x + y * 0.20) * scale, 310 + (y - x * 0.2) * scale * 0.76) for x, y in row]
        if len(coordinates) >= 3 and kind in ("water", "park", "building") and row[0] == row[-1]:
            draw.polygon(coordinates, fill=PALETTE[kind])
        elif len(coordinates) >= 2:
            draw.line(coordinates, fill=PALETTE[kind], width=3 if kind in ("road", "river") else 2)
    draw.polygon([(0, 0), (594, 0), (638, 630), (0, 630)], fill="#263d37")
    icon = Image.open(ROOT / "cities/icons" / (city + "-192.png")).convert("RGBA").resize((128, 128), Image.Resampling.LANCZOS)
    card.paste(icon, (63, 83), icon)
    draw.text((64, 242), CITY_NAMES[city], fill="#fff1cb", font=ImageFont.truetype(str(FONT_DIR / "DejaVuSans-Bold.ttf"), 59))
    draw.text((65, 319), "In Miniature", fill="#f1d4a0", font=ImageFont.truetype(str(FONT_DIR / "DejaVuSans.ttf"), 41))
    draw.text((65, 544), "Map © OpenStreetMap contributors", fill="#dae2cf",
              font=ImageFont.truetype(str(FONT_DIR / "DejaVuSans.ttf"), 18))
    path = ROOT / "social" / (city + "-v1.jpg")
    path.parent.mkdir(exist_ok=True)
    card.save(path, quality=87, optimize=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--city", choices=CITY_NAMES, action="append")
    args = parser.parse_args()
    for city in args.city or CITY_NAMES:
        render(city)
