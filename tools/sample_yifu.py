"""Trace the Yifu inscription and sample its glazing from the school's spring photographs."""
import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage.measure import approximate_polygon, find_contours

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "blossom.jpg": "https://univs-news-1256833609.file.myqcloud.com/zmt/f51d6ed5ff7f43eb9c327afef08d358c.jpg",
    "teacher-before.jpg": "https://img.mp.sohu.com/upload/20170329/33705e67ba9c4a7cb8e9d491f0ded103_th.jpeg",
}


def original(name, directory):
    if directory:
        return Image.open(directory / name).convert("RGB")
    request = Request(SOURCES[name], headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=30) as response:
        return Image.open(BytesIO(response.read())).convert("RGB")


def inscription(photo, street):
    # Coordinates enclose the nine brush characters and exclude the out-of-focus plum twigs.
    rect = photo.transform((942, 430), Image.Transform.QUAD,
                           (177, 281, 177, 711, 1119, 641, 1119, 211), Image.Resampling.BICUBIC)
    rgb = np.asarray(rect, dtype=float)
    r, g, b = rgb.transpose(2, 0, 1)
    red = (r-g>45) & (r-b>43) & ((g-b>0) | (r-g>95))
    boxes = [(19,47,188,263),(182,46,319,262),(338,32,511,279),(514,28,660,265),(679,21,886,265),
             (553,313,636,424),(630,319,737,408),(735,318,822,407),(819,313,929,401)]
    mask = np.zeros(red.shape, bool)
    for x0, y0, x1, y1 in boxes:
        mask[y0:y1, x0:x1] = red[y0:y1, x0:x1]
    # Match the exposed ends of strokes across years. Only restore portions
    # covered by out-of-focus petals in the spring photograph.
    matches = [(113,68,337.6,210.4),(32,135,329.4,223.65),(175,236,343.1,237.2),
               (265,77,352.5,210.5),(195,244,344.7,239.5),(306,244,355.2,238.2),
               (458,73,370.8,207.3),(499,262,372.2,239.8),
               (745,56,395.9,204.1),(855,190,404.3,222.8),(797,245,399.1,233.7)]
    rows, dest = [], []
    for x,y,u,v in matches:
        rows.extend([[x,y,1,0,0,0,-x*u,-y*u],[0,0,0,x,y,1,-x*v,-y*v]])
        dest.extend([u,v])
    transform=np.linalg.lstsq(rows,dest,rcond=None)[0]
    aligned=street.transform(rect.size,Image.Transform.PERSPECTIVE,transform,Image.Resampling.BICUBIC)
    rr,gg,bb=np.asarray(aligned,dtype=float).transpose(2,0,1)
    old=(rr-gg>13) & (rr-bb>13) & (gg<151)
    for x0,y0,x1,y1 in [(24,146,145,235),(201,146,266,198),(699,52,868,163)]:
        mask[y0:y1,x0:x1] |= old[y0:y1,x0:x1]
    mask = ndimage.binary_closing(mask, iterations=1)
    labels, _ = ndimage.label(mask, np.ones((3,3)))
    mask = (labels > 0) & (np.bincount(labels.ravel())[labels] >= 16)
    # Retain the colour modulation of the original painted metal. The neutral
    # red beneath a blurred flower belongs to the reconstructed part of the stroke.
    base=np.array([146.,45.,31.])
    weight=np.clip((r-g-43)/75,0,1)[...,None]
    pigment=np.clip(rgb*.73+np.array([22,17,15]),[78,26,18],[187,80,56])
    ink=np.where(mask[...,None],base*(1-weight)+pigment*weight,base)
    ink_image=Image.fromarray(np.uint8(ink))
    mask = np.pad(mask, 2)
    contours=[]
    for ring in find_contours(mask.astype(float), .5):
        path=approximate_polygon(ring, tolerance=.82)
        if len(path)>4:
            contours.append([[round((col-2)/942,4), round((430-row+2)/942,4)] for row,col in path[:-1]])
    return contours,ink_image


def crown_sample(street, box, falloff, dense=False):
    """Keep the olive leaves and fine twigs against the neutral wall and sky."""
    photo = street.crop(box)
    rgb = np.array(photo, dtype=float)
    r, g, b = rgb.transpose(2, 0, 1)
    y, x = np.mgrid[-1:1:complex(photo.height), -1:1:complex(photo.width)]
    spread = np.sqrt(x*x + (y*falloff)**2)
    green = np.clip((g-b-9)/19, 0, 1) * np.clip((g-r+11)/14, 0, 1)
    # Subpixel foliage against the white sky must lose coverage, not carry
    # the bright photographic background into a sunlit, three-dimensional crown.
    green *= np.clip((205-b)/115, 0, 1)
    light = np.clip((g-37)/147, 0, 1)
    leaf = np.stack((43+83*light+.14*(r-g), 49+98*light, 29+37*light), axis=2)
    rgb = .18*rgb + .82*leaf
    if dense:
        silhouette = np.clip((1.03-spread)*15, 0, 1)
        outline = [(6,99),(14,73),(29,54),(39,36),(58,23),(67,5),(78,4),(91,9),
                   (99,17),(111,36),(123,56),(136,78),(149,101),(151,119),(140,139),
                   (128,147),(107,155),(64,157),(41,151),(19,143),(6,123)]
        clip = Image.new("L", photo.size)
        ImageDraw.Draw(clip).polygon(outline, fill=255)
        silhouette *= ndimage.gaussian_filter(np.asarray(clip, dtype=float)/255, 1.35)
    else:
        silhouette = np.clip((1.07-spread)*9, 0, 1) * np.clip((1.0-y)*6, 0, 1)
    alpha = green * silhouette
    # Fill transparent RGB from its nearest leaf. Mipmaps then keep clean edges.
    valid = alpha > .43
    nearest = ndimage.distance_transform_edt(~valid, return_distances=False, return_indices=True)
    rgb = np.where(valid[:, :, None], rgb, rgb[tuple(nearest)])
    im = Image.fromarray(np.uint8(np.dstack((np.clip(rgb, 0, 255), alpha*255))))
    out = BytesIO()
    im.save(out, "WEBP", quality=91, method=6)
    return "data:image/webp;base64," + base64.b64encode(out.getvalue()).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Directory containing the two original photo files")
    args=parser.parse_args()
    photo=original("teacher-before.jpg",args.source_dir)
    # A single blue-grey opening light above the sign, rectified to a small material sample.
    pane=photo.transform((54,65), Image.Transform.QUAD, (366,131,366,151,380,149,380,129), Image.Resampling.BICUBIC)
    stream=BytesIO()
    pane.save(stream,"JPEG",quality=90)
    spring=original("blossom.jpg",args.source_dir)
    # One flower on the foreground branch, retaining its petal veins and stamens.
    bounds=(680,1325,766,1411)
    floret=spring.crop(bounds).convert("RGBA")
    outline=[(9,42),(8,32),(15,23),(23,23),(23,14),(32,7),(42,6),(47,12),
             (50,6),(59,7),(68,18),(71,29),(66,36),(74,37),(82,46),(83,57),
             (75,66),(64,69),(56,65),(55,75),(47,82),(38,82),(30,76),(29,68),
             (21,71),(12,67),(7,57)]
    alpha=Image.new("L",floret.size)
    ImageDraw.Draw(alpha).polygon(outline,fill=255)
    floret.putalpha(alpha)
    flower=BytesIO();floret.save(flower,"PNG",optimize=True)
    letters,ink_image=inscription(spring,photo)
    ink=BytesIO()
    ink_image.save(ink,"JPEG",quality=90,optimize=True)
    details={"streetSpray":crown_sample(photo,(55,0,229,153),.97),
             "distantCrown":crown_sample(photo,(400,207,557,369),.91,dense=True),
             "letters":letters,"inkAspect":ink_image.width/ink_image.height,
             "ink":"data:image/jpeg;base64,"+base64.b64encode(ink.getvalue()).decode("ascii"),
             "flower":"data:image/png;base64,"+base64.b64encode(flower.getvalue()).decode("ascii"),
             "glass":"data:image/jpeg;base64,"+base64.b64encode(stream.getvalue()).decode("ascii")}
    (ROOT/"data"/"yifu-details.js").write_text("// Sampled by tools/sample_yifu.py\nwindow.CampusYifuDetails="+
        json.dumps(details,separators=(",",":"))+";\n",encoding="utf-8")


if __name__=="__main__":
    main()
