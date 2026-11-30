"""Build the first-frame textures from the original offline campus assets."""

import base64
from io import BytesIO
import json
from pathlib import Path
import re

from PIL import Image


SITE = Path(__file__).resolve().parents[1]
DATA_URLS = re.compile(r'\b(\w+)"?:\s*"data:image/[^;]+;base64,([\w+/=]+)"')
GATE_SIZES = {"rock": 896, "height": 896, "paint": 896, "flags": 640, "shop": 320, "sky": 640}
WALK_SIZES = {"lawn": 320, "slabs": 320, "quay": 320, "wall": 320, "bark": 320, "sky": 640}


def thumbnail(encoded, size):
    with Image.open(BytesIO(base64.b64decode(encoded))) as original:
        image = original.convert("RGBA" if "A" in original.getbands() else "RGB")
        image.thumbnail((size, size), Image.Resampling.LANCZOS)
        result = BytesIO()
        image.save(result, "WEBP", quality=84, method=6)
    return "data:image/webp;base64," + base64.b64encode(result.getvalue()).decode("ascii")


def write_preview(site=SITE):
    data = site / "data"
    reference = (data / "north-gate-reference.js").read_text(encoding="utf-8")
    inscription, sources = reference.split("window.CampusGateSamples = ", 1)
    gate = {name: thumbnail(url, GATE_SIZES.get(name, 448)) for name, url in DATA_URLS.findall(sources)}
    scans = dict(DATA_URLS.findall((data / "walk-surfaces.js").read_text(encoding="utf-8")))
    walk = {name: thumbnail(scans[name], size) for name, size in WALK_SIZES.items()}
    output = data / "north-gate-initial.js"
    output.write_text(
        "// Rebuild with python tools/sample_gate_preview.py.\n"
        + inscription
        + f"window.CampusGatePreview = {json.dumps(gate, separators=(',', ':'))};\n"
        + f"window.CampusGateSurfacePreview = {json.dumps(walk, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(f"{output.name}: {output.stat().st_size // 1024} KiB")


if __name__ == "__main__":
    write_preview()
