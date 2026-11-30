"""Rebuild the north gate's offline material samples from the university photograph."""

import argparse
from base64 import b64encode
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely.geometry import Polygon
from skimage.measure import find_contours

from sample_gate_preview import write_preview

SITE = Path(__file__).resolve().parents[1]
PHOTO = "https://xjc.ctgu.edu.cn/__local/0/B7/D7/5D87B9CCF0EB1A35DBE08A36052_3CF90B69_C2480.jpg"
EDGE = [(0,88),(.6,27),(2.9,14),(7.7,6),(13.2,2.8),(40,.9),(92,1.3),(150,1),
        (239,.2),(308,1.3),(362,.5),(396,1.8),(410,3),(417,6.8),(420,14),
        (421,81.9),(419.7,90.5),(375,91),(268,90.8),(192,92),(88,91),(24,90.5)]


def jpeg(image, quality=92):
    stream = BytesIO()
    image.save(stream, "JPEG", quality=quality, subsampling=0, optimize=True)
    return "data:image/jpeg;base64," + b64encode(stream.getvalue()).decode("ascii")


def leaf_sample(photo):
    rgb=np.asarray(photo.convert("RGB")).astype(float)
    r,g,b=rgb.transpose(2,0,1)
    chroma=np.maximum(r,g)-b
    opacity=np.clip((chroma-24)/38,0,1)*np.clip((g*1.21-r+3)/25,0,1)
    opacity*=np.clip((227-np.minimum(r,g))/38,0,1)
    v,u=np.mgrid[-1:1:complex(photo.height),-1:1:complex(photo.width)]
    shape=(u*.88)**2+(v*.94)**2+.14*u*v
    opacity*=np.clip((1-shape)/.25,0,1)
    # Supply colours outside the cutout too. Mip filtering then preserves
    # green edges instead of introducing a blue sky fringe.
    nearest=nd.distance_transform_edt(opacity<.42,return_indices=True,return_distances=False)
    src=rgb[tuple(nearest)]
    luma=src @ np.array([.27,.65,.08])
    # Separate albedo from the bright transmitted sky light in the reference.
    # Scene lights supply the highlights for each newly oriented spray.
    light=np.clip(22+.51*luma+.10*(luma-nd.gaussian_filter(luma,3)),22,118)
    gold=np.clip((src[:,:,0]-src[:,:,2])/190.,0,1)
    rgba=np.dstack((light*(.63+.25*gold),light*1.06,light*(.40-.11*gold),255*opacity))
    stream=BytesIO()
    Image.fromarray(rgba.astype("uint8")).save(stream,"WEBP",quality=90,method=5)
    return "data:image/webp;base64,"+b64encode(stream.getvalue()).decode("ascii")


def crown_sample(photo):
    """Keep the photographed leaf colours and fine edge openings in a reusable spray."""
    rgb=np.asarray(photo.convert("RGB")).astype(float)
    y,x=np.mgrid[-1:1:complex(photo.height),-1:1:complex(photo.width)]
    r,g,b=rgb.transpose(2,0,1)
    light=rgb @ np.array([.27,.64,.09])
    detail=(light-nd.gaussian_filter(light,4))/105
    radius=x*x+(y+.07*x*x)**2
    silhouette=1-radius+.07*np.sin(x*17+3*y)*np.cos(y*14)+.15*detail
    alpha=np.clip(silhouette*8,0,1)*np.clip((g-b+6)/29,0,1)
    albedo=(np.maximum(rgb,0)*np.array([.62,.65,.52])+np.array([8,12,6]))
    out=np.dstack((albedo,255*alpha)).clip(0,255).astype("uint8")
    stream=BytesIO()
    Image.fromarray(out).save(stream,"WEBP",quality=90,method=5)
    return "data:image/webp;base64,"+b64encode(stream.getvalue()).decode("ascii")


def brush_paths(mask):
    # Keep holes, detached horizontals and tapered ends. One unit in the
    # exported array is 1/16 pixel in the published 1024px reference.
    shapes = []
    for curve in find_contours(nd.gaussian_filter(mask.astype(float), 1.1), .5):
        polygon = Polygon(curve[:, ::-1]).simplify(.78, preserve_topology=True)
        if polygon.is_valid and polygon.area > 13:
            shapes.append(polygon)
    shapes.sort(key=lambda shape: -shape.area)
    groups = []
    for shape in shapes:
        coordinates = (np.array(shape.exterior.coords[:-1]) * 4).round().astype(int).ravel().tolist()
        parent = next((rings for outer,rings in groups if outer.contains(shape)), None)
        if parent is None:
            groups.append((shape, [coordinates]))
        else:
            parent.append(coordinates)
    return [rings for _,rings in groups]


def main(photo, scan_dir):
    source = Image.open(photo).convert("RGB")
    sx, sy = source.width/1024, source.height/682
    if source.width < 3000:
        raise ValueError("Use the original 4096-pixel photograph linked by the campus planning office.")
    def rect(box):
        return source.crop(tuple(round(v*(sx if i%2==0 else sy)) for i,v in enumerate(box)))
    def quad(vertices, size):
        return source.transform(size, Image.Transform.QUAD,
            tuple(v*(sx if i%2==0 else sy) for i,v in enumerate(vertices)), Image.Resampling.BICUBIC)

    # Exclude the narrow background fringe at the silhouette. The actual
    # painted pixels go only on the recessed floor of each letter.
    sample = rect((299,370,720,462)).resize((1684,368), Image.Resampling.LANCZOS)
    rgb = np.asarray(sample).astype(np.float32)
    r,g,b = rgb.transpose(2,0,1)
    yy,xx = np.mgrid[:368,:1684]
    paint = (r-np.maximum(g,b)>45) & (xx>325) & (xx<1355) & (yy>20) & (yy<321)
    paths = brush_paths(paint)
    mask = Image.new("1",sample.size)
    ImageDraw.Draw(mask).polygon([(round(x*4),round(y*4)) for x,y in EDGE], fill=1)
    bad = ~nd.binary_erosion(np.asarray(mask), iterations=13)
    unpainted = ~(bad | nd.binary_dilation(paint, iterations=8))
    nearest = nd.distance_transform_edt(~unpainted, return_distances=False, return_indices=True)
    cleaned = rgb.copy()
    cleaned[~unpainted] = rgb[tuple(nearest)][~unpainted]
    weights = nd.gaussian_filter(unpainted.astype(np.float32), 14)
    for c in range(3):
        smooth = nd.gaussian_filter(rgb[:,:,c]*unpainted, 14)/np.maximum(weights,.0001)
        blend = np.clip(weights*8,0,1)*(~unpainted)
        cleaned[:,:,c] += blend*(smooth-cleaned[:,:,c])
    def rgb_image(array):
        return Image.fromarray(np.clip(array,0,255).astype("uint8"))
    stone = rgb_image((cleaned-178)*.88 + np.array([141,145,141]))
    light = cleaned @ np.array([.299,.587,.114])
    relief = 128 + (light-nd.gaussian_filter(light,14))*.68 + (light-nd.gaussian_filter(light,2))*.82
    grooves = rgb.copy()
    ink_nearest = nd.distance_transform_edt(~paint,return_distances=False,return_indices=True)
    grooves[~paint]=rgb[tuple(ink_nearest)][~paint]
    ink = rgb_image(grooves*.85).resize((800,176),Image.Resampling.LANCZOS)

    def projected(x,y,z):
        return (512+715*x/(9.55-z))*sx, (347+715*(1.87-y)/(9.55-z))*sy
    def surface_sample(w,h,surface):
        v,u=np.mgrid[0:1:complex(h),0:1:complex(w)]
        col,row=projected(*surface(u,v))
        pix=np.asarray(source)
        return rgb_image(np.stack([nd.map_coordinates(pix[:,:,c],[row,col],order=1,mode="nearest")
                                  for c in range(3)],axis=2))
    paving=surface_sample(1408,352,lambda u,v: ((u-.5)*5.10,0,4.18+v*1.27))
    flags=np.asarray(paving).astype(float)
    paving=rgb_image(170+(flags-np.median(flags,axis=(0,1)))*1.75)
    # Trace the middle of the dark face independently for each image column.
    # This avoids baking a neighbouring white tread into the vertical finish.
    pix=np.asarray(source).astype(np.float32)
    cols=np.linspace(220*sx,796*sx,1024)
    xref=cols/sx
    center=(557.7+.000105*(xref-503)**2)*sy
    for k,x in enumerate(cols):
        i,mid=int(x),round(center[k]); s=pix[mid-20:mid+21,i-1:i+2].mean(axis=(1,2))
        pick=np.argsort(s)[:14]
        center[k]=mid-20+np.median(pick)
    center=nd.gaussian_filter1d(center,7)
    rr,cc=np.broadcast_arrays(center+np.linspace(-5.8,5.8,48)[:,None],cols[None,:])
    nose=rgb_image(np.stack([nd.map_coordinates(pix[:,:,c],[rr,cc],order=1) for c in range(3)],axis=2))
    center=np.polyval(np.polyfit([220,365,505,674,796],[555,548,545.5,550,559.3],2),xref)*sy
    rr,cc=np.broadcast_arrays(center+np.linspace(-3.8,3.8,96)[:,None]*sy,cols[None,:])
    tread=np.stack([nd.map_coordinates(pix[:,:,c],[rr,cc],order=1) for c in range(3)],axis=2)
    turf=quad((264,462,253,470,295,471,294,456),(248,104))
    def asphalt_map(key,size):
        filename=f"clean_asphalt_{key}_1k.jpg"
        if scan_dir:
            source=Image.open(Path(scan_dir)/filename)
        else:
            url="https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/clean_asphalt/"+filename
            with urlopen(Request(url,headers={"User-Agent":"CTGU-campus-texture-sampler/1.0"}),timeout=30) as result:
                source=Image.open(BytesIO(result.read()))
        return source.convert("RGB").resize((size,size),Image.Resampling.LANCZOS)
    asphalt=np.asarray(asphalt_map("diff",768)).astype(float)
    road=rgb_image(95+(asphalt-np.median(asphalt,axis=(0,1)))*.77)
    # Sample the same rock beyond the writing for the weathered returns.
    side=stone.crop((int(339*4),int(22*4),int(391*4),int(78*4)))
    frontage = Image.new("RGB",(384,384))
    panels=[(0,145,0,176,84,199,84,171),(0,181,0,217,83,239,83,205),
            (4,247,4,282,86,296,86,262),(0,304,0,326,85,334,85,312)]
    for i,vertices in enumerate(panels):
        frontage.paste(quad(vertices,(384,96)),(0,96*i))
    values = {
        "rock":jpeg(stone,95), "height":jpeg(rgb_image(relief),91), "paint":jpeg(ink),"rockSide":jpeg(side,95),
        "flags":jpeg(paving,94), "risers":jpeg(nose,94), "tread":jpeg(rgb_image(tread*.81),94), "turf":jpeg(turf),
        "shop":jpeg(frontage,93), "road":jpeg(road), "roadNormal":jpeg(asphalt_map("nor_gl",512),88),
        "banner":jpeg(quad((456.6,349.8,456.6,354.1,540.3,354.5,540.3,350.1),(336,18)),94),
        "sky":jpeg(rect((126,0,790,242)).resize((1328,484)),92),
        "sprig":leaf_sample(rect((817,156,865,208))),"sunleaf":leaf_sample(rect((837,111,904,159))),
        "coolShrub":crown_sample(rect((836,275,908,342))),"warmShrub":crown_sample(rect((553,294,625,345)))
    }
    output = "// Campus photograph and Poly Haven Clean Asphalt (CC0). See tools/sample_north_gate.py.\n"
    output += "window.CampusGateInscription = [\n" + ",\n".join("  "+json.dumps(rings,separators=(",",":")) for rings in paths) + "\n];\n"
    output += "window.CampusGateSamples = {\n" + ",\n".join("  "+k+": "+json.dumps(v) for k,v in values.items()) + "\n};\n"
    (SITE/"data"/"north-gate-reference.js").write_text(output,encoding="utf-8")
    print(f"{source.size}, {len(paths)} brush shapes, {len(output)//1024} KiB embedded")
    write_preview()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("photo",nargs="?",help="Optional local copy of the original photograph")
    parser.add_argument("--asphalt-dir",help="Directory containing Poly Haven's clean_asphalt_{diff,nor_gl}_1k.jpg")
    args=parser.parse_args()
    if args.photo:
        main(args.photo,args.asphalt_dir)
    else:
        with urlopen(PHOTO,timeout=30) as response:
            main(BytesIO(response.read()),args.asphalt_dir)
