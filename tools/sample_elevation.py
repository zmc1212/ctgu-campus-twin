"""Sample the public Mapzen Terrarium tiles into the offline scene grid."""

import io
import json
import math
from functools import lru_cache
from pathlib import Path
from urllib.request import urlopen

from PIL import Image


BOUNDS = (440, 100, 1490, 1210)
COLS, ROWS = 57, 61
ZOOM = 14
# Approximate alignment to the 2021 campus plan, anchored at the indoor gym.
ANCHOR = (837, 498, 111.30913, 30.72755)
METERS_PER_UNIT = 1.86
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"


@lru_cache(maxsize=16)
def tile(x, y):
    with urlopen(f"{TILES}/{ZOOM}/{x}/{y}.png", timeout=30) as response:
        return Image.open(io.BytesIO(response.read())).convert("RGB")


def elevation_at(x, y):
    tile_x, pixel_x = divmod(x, 256)
    tile_y, pixel_y = divmod(y, 256)
    red, green, blue = tile(tile_x, tile_y).getpixel((pixel_x, pixel_y))
    return red * 256 + green + blue / 256 - 32768


def sample(plan_x, plan_y):
    x, y, lng, lat = ANCHOR
    lng += (plan_x - x) * METERS_PER_UNIT / (111320 * math.cos(math.radians(lat)))
    lat -= (plan_y - y) * METERS_PER_UNIT / 111320
    size = (2 ** ZOOM) * 256
    u = (lng + 180) / 360 * size - 0.5
    v = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * size - 0.5
    i, j = math.floor(u), math.floor(v)
    fx, fy = u - i, v - j
    north = elevation_at(i, j) * (1 - fx) + elevation_at(i + 1, j) * fx
    south = elevation_at(i, j + 1) * (1 - fx) + elevation_at(i + 1, j + 1) * fx
    return round(north * (1 - fy) + south * fy, 1)


def main():
    left, top, right, bottom = BOUNDS
    values = [
        [sample(left + col * (right - left) / (COLS - 1), top + row * (bottom - top) / (ROWS - 1))
         for col in range(COLS)]
        for row in range(ROWS)
    ]
    output = Path(__file__).resolve().parents[1] / "data" / "elevation.js"
    rows = ",\n".join("    " + json.dumps(row, separators=(",", ":")) for row in values)
    output.write_text(
        "// Mapzen Terrain Tiles, sampled on the campus diagram grid.\n"
        f"window.CAMPUS_ELEVATION = {{bounds: {list(BOUNDS)}, rows: [\n{rows}\n]}};\n",
        encoding="utf-8",
    )
    print(f"{COLS} x {ROWS} samples, {min(map(min, values))}–{max(map(max, values))} m")


if __name__ == "__main__":
    main()
