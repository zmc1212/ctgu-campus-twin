"""Sample the public avenue photographs for offline façade and planting materials."""
import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageEnhance
from science_details import bridge_marker, science_letters

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "science-banner.jpg": "https://lxy.ctgu.edu.cn/new/image/ban3.jpg",
    "ctgu-route-campus-3.jpg": "https://syw.ctgu.edu.cn/__local/5/3C/29/D794BB348A1215CF060F3D95D4C_119D049E_6CA4C.jpg",
    "marker-close.jpg": "https://img.mp.sohu.com/upload/20170329/57ae00c357024690b4603670ce3b7785_th.jpeg",
    "teacher-21.jpg": "https://img.mp.sohu.com/upload/20170329/900cf1367c504a138cca9e914d9e4d52_th.jpeg",
    "admin-west.jpg": "https://img.mp.sohu.com/upload/20170329/0936c9fc8a45421789711fcff6db38a9_th.jpeg",
    "jiuzhang.jpg": "http://www.china-qiao.com/ql10/ycql/pic_yc/ycql076.jpg",
    "jwalk.jpg": "https://www.elic.com.cn/image/catalog/CTGU/2gurj4ix0n.jpg",
    "ctgu-route-campus-4.jpg": "https://syw.ctgu.edu.cn/__local/A/FE/36/05C47E7F5F9D6760CFF34BFB2E1_3C8B3B45_72FE6.jpg",
    "ctgu-route-campus-6.jpg": "https://syw.ctgu.edu.cn/__local/2/A5/1A/B20C9B0C3E30CFA5DE8C4B9E241_DC4DB215_91510.jpg",
    "elect-4.jpg": "https://newee.ctgu.edu.cn/diankelou.jpg",
    "b3-primary.jpg": "https://it.ctgu.edu.cn/__local/F/D1/13/0CD79851E020C4869EF121182DC_0F2AA396_17DE8.jpg",
    "teacher-34.jpg": "https://img.mp.sohu.com/upload/20170329/25e6d24304b3418084079ce102cc7e24_th.jpeg",
    "teacher-39.jpg": "https://img.mp.sohu.com/upload/20170329/566067b2ca9c4faea13967067ee8feab_th.jpeg",
}


def original(name, directory):
    if directory:
        with Image.open(directory / name) as im:
            return im.convert("RGB")
    req = Request(SOURCES[name], headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(req, timeout=30) as response:
        return Image.open(BytesIO(response.read())).convert("RGB")


def sample(im, corners, size):
    # Pillow QUAD visits top left, bottom left, bottom right, then top right.
    return im.transform(size, Image.Transform.QUAD, corners, Image.Resampling.BICUBIC)


def red_letters(im, box, size, blue_background=False):
    tile = im.crop(box)
    a = np.asarray(tile, dtype=float)
    excess = a[:, :, 0] - np.maximum(a[:, :, 1], a[:, :, 2])
    if blue_background:
        excess = a[:, :, 0] - .60*a[:, :, 1] - .40*a[:, :, 2]
        alpha = np.clip((excess + 22) * 8.3, 0, 255)
    else:
        alpha = np.clip((excess - 12) * 8.5, 0, 255)
    color = np.empty_like(a)
    color[:, :, 0] = np.clip(109 + excess * .75, 94, 187)
    color[:, :, 1] = np.clip(61 - excess * .11, 40, 69)
    color[:, :, 2] = np.clip(64 - excess * .12, 42, 69)
    return Image.fromarray(np.dstack((color, alpha)).astype("uint8")).resize(size, Image.Resampling.LANCZOS)


def flowering_spray(photo, box):
    im = photo.crop(box).resize((160, 96), Image.Resampling.LANCZOS)
    a = np.asarray(im, dtype=float)
    y, x = np.mgrid[-1:1:96j, -1:1:160j]
    pink = np.clip((a[:, :, 0] - a[:, :, 1] - 7) / 45, 0, 1)
    contour = 1 - x*x - y*y + .10*np.sin(x*11 + y*13) + .07*np.sin(x*28-y*17)
    mask = np.uint8(255* pink * np.clip(contour*4.8,0,1))
    # Slightly desaturate sunlit petals before lighting them again in the scene.
    im = ImageEnhance.Color(im).enhance(.78)
    im.putalpha(Image.fromarray(mask))
    return im


def encode(im):
    stream = BytesIO()
    fmt = "PNG" if im.mode == "RGBA" else "JPEG"
    im.save(stream, fmt, optimize=True, **({"quality": 88} if fmt == "JPEG" else {}))
    return "data:image/" + fmt.lower() + ";base64," + base64.b64encode(stream.getvalue()).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path)
    parser.add_argument("--letter-font", type=Path, default=Path("C:/Windows/Fonts/simkai.ttf"),
                        help="Kai-style Chinese font for the partially obscured tower inscription")
    args = parser.parse_args()
    electric = original("elect-4.jpg", args.source_dir).crop((840, 0, 1870, 488)).resize((1000,474), Image.Resampling.LANCZOS)
    info = original("b3-primary.jpg", args.source_dir)
    flowers = original("teacher-34.jpg", args.source_dir)
    hotel = original("teacher-39.jpg", args.source_dir)
    gym = original("ctgu-route-campus-4.jpg", args.source_dir)
    training = original("ctgu-route-campus-6.jpg", args.source_dir)
    jfront = original("ctgu-route-campus-3.jpg", args.source_dir)
    jside = original("jwalk.jpg", args.source_dir)
    # Adjacent wall strips provide a per-row estimate of the red masonry band behind the letters.
    field = np.array(jfront.crop((484,427,518,586)), dtype=float)
    side = np.array(jfront.crop((522,427,529,586)), dtype=float)
    chroma = field[:,:,0]-field[:,:,1]
    band = np.median(side[:,:,0]-side[:,:,1],axis=1)[:,None]
    alpha = np.uint8(np.clip((chroma-band-8)*5.2,0,255))
    lettering = Image.fromarray(np.uint8(field)); lettering.putalpha(Image.fromarray(alpha))
    admin = original("admin-west.jpg", args.source_dir)
    title = Image.new("RGBA", (76, 273))
    for index, bounds in enumerate([(257,118,325,188),(255,223,332,294),(256,324,330,403)]):
        field = np.asarray(admin.crop(bounds),dtype=float)
        excess = field[:,:,0]-field[:,:,1]
        alpha = np.uint8(np.clip((excess-45)*8.2,0,255))
        # Preserve the orange-lit stroke and its darker edge. Warm wall and cast shadows fall below the threshold.
        color = np.clip(field*[.90,.90,.87],0,255).astype("uint8")
        glyph = Image.fromarray(np.dstack((color,alpha))).resize((68,70),Image.Resampling.LANCZOS)
        title.alpha_composite(glyph, (4,index*99+2))
    bridge = original("jiuzhang.jpg", args.source_dir)
    marker = bridge_marker(original("marker-close.jpg", args.source_dir), bridge)
    tower = original("teacher-21.jpg", args.source_dir)
    science = original("science-banner.jpg", args.source_dir)
    outlines = science_letters(tower, args.letter_font)
    maps = {
        "bridgeRubble": sample(bridge,(223,218,225,286,360,385,356,295),(168,95)),
        "bridgeCap": sample(bridge,(212,182,212,198,467,345,467,318),(180,28)),
        "bridgeGranite": sample(bridge,(464,548,465,568,583,548,577,533),(100,64)),
        **marker,
        # Rectified close crops of a recessed sash and its patterned under-window panel on L.
        "courtGrille": sample(science,(1237,341,1237,349,1262,355,1262,347),(90,28)),
        "courtPane": sample(science,(1241,271,1241,285,1248,287,1248,272),(28,44)),
        "scienceFlowers": tower.crop((255,926,369,954)).resize((128,36),Image.Resampling.LANCZOS),
        "scienceHedge": tower.crop((321,761,376,807)).resize((80,67),Image.Resampling.LANCZOS),
        "adminWindow": sample(admin,(536,161,536,184,613,208,613,181),(128,52)),
        "adminLetters": title,
        "jLetters": lettering,
        # Glass visible between the projecting blades of the south gable in the campus photograph.
        "jSouthGlass": jfront.crop((1173,440,1395,449)).resize((160,12),Image.Resampling.LANCZOS),
        "jWindow": sample(jside,(179,368,179,382,194,379,194,365),(48,56)),
        "jLink": sample(jfront,(838,548,838,571,876,571,876,548),(68,44)),
        "electricLetters": red_letters(electric,(352,96,399,254),(70,224)),
        "infoLetters": red_letters(info,(287,115,305,231),(44,232),blue_background=True),
        "hotelLetters": red_letters(hotel,(278,222,539,283),(320,76)),
        "galleryRoom": sample(electric,(239,170,239,196,278,200,278,176),(74,50)),
        "galleryGlass": sample(electric,(249,282,249,305,279,304,279,282),(56,52)),
        "informationRoom": sample(info,(389,195,389,210,425,199,425,184),(82,52)),
        "informationGlass": sample(info,(451,283,451,297,485,290,485,277),(80,44)),
        "stairGlass": sample(info,(312,235,312,268,339,259,339,227),(60,68)),
        "entryGlass": sample(electric,(141,388,141,417,183,419,183,387),(64,54)),
        "azaleaSpray": flowering_spray(flowers,(166,345,353,456)),
        "azaleaLight": flowering_spray(flowers,(256,397,455,490)),
        "trainingTitle": red_letters(training,(1057,350,1098,507),(64,246)),
        "hallGlass": training.crop((722,437,809,472)).resize((128,52),Image.Resampling.LANCZOS),
        "gymCladding": gym.crop((279,369,385,448)).resize((128,96),Image.Resampling.LANCZOS),
        "gymGranite": gym.crop((626,388,675,468)).resize((74,120),Image.Resampling.LANCZOS),
        "hallRoof": training.crop((828,198,997,207)).resize((160,16),Image.Resampling.LANCZOS),
    }
    encoded = {key: encode(im) for key, im in maps.items()}
    target = ROOT / "data" / "avenue-surfaces.js"
    target.write_text("// Exterior details sampled by tools/sample_avenue_surfaces.py\nwindow.CampusAvenueSamples=" +
                      json.dumps(encoded,separators=(",",":")) + ";\nwindow.CampusScienceLetters=" +
                      json.dumps(outlines,separators=(",",":")) + ";\n",encoding="utf-8")


if __name__ == "__main__":
    main()
