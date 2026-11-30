"""Prepare the offline bridge textures from Poly Haven's Wood Floor Deck scan."""

import argparse
import base64
import json
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen

from PIL import Image, ImageEnhance


SITE = Path(__file__).resolve().parents[1]
DOWNLOADS = "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/wood_floor_deck"


def load_texture(kind, source_dir):
    if source_dir:
        source = (source_dir / f"wood_floor_deck_{kind}_1k.jpg").read_bytes()
    else:
        with urlopen(f"{DOWNLOADS}/wood_floor_deck_{kind}_1k.jpg", timeout=25) as response:
            source = response.read()
    with Image.open(BytesIO(source)) as image:
        return image.convert("RGB")


def data_uri(image, quality):
    target = BytesIO()
    image.save(target, "WEBP", quality=quality, method=6)
    return "data:image/webp;base64," + base64.b64encode(target.getvalue()).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Use local copies of the two 1K JPEGs.")
    args = parser.parse_args()
    diffuse = ImageEnhance.Color(load_texture("diff", args.source_dir)).enhance(.62)
    diffuse = Image.blend(diffuse, Image.new("RGB", diffuse.size, (175, 166, 147)), .26)
    normal = load_texture("nor_gl", args.source_dir).resize((512, 512), Image.Resampling.LANCZOS)
    textures = {"wensiDeck": data_uri(diffuse, 83), "wensiDeckNormal": data_uri(normal, 88)}
    output = SITE / "data" / "wensi-timber.js"
    output.write_text(
        "// Poly Haven Wood Floor Deck by Dimitrios Savva (CC0).\n"
        "// Rebuild with python tools/sample_wensi_timber.py.\n"
        "window.CampusWensiTimber = " + json.dumps(textures, indent=2) + ";\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
