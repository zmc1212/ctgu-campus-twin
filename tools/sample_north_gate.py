"""Rebuild the north gate's offline material samples from the university photograph."""

import argparse
from base64 import b64encode
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from PIL import Image, ImageDraw, ImageOps
from scipy import ndimage as nd
from shapely.geometry import Polygon
from skimage.measure import find_contours

from sample_gate_preview import write_preview

SITE = Path(__file__).resolve().parents[1]
PHOTO = "https://xjc.ctgu.edu.cn/__local/0/B7/D7/5D87B9CCF0EB1A35DBE08A36052_3CF90B69_C2480.jpg"
PORTRAIT = "https://www.ctgu.edu.cn/__local/E/A2/D7/558B7449D2779BA56A78183824A_E39BAEC7_52254.jpg"
PAVING_CLOSEUP = "https://p.statickksmg.com/cont/2025/10/31/image_1761912407_EviG3v0z_w1280.jpg"
WING_CLOSEUP = "https://hbrbapp.hubeidaily.net/6f09b06f-b0ad-49b9-96b5-d3b9950016a1"
GUIDE = "https://eng.ctgu.edu.cn/__local/E/82/E5/516BEB6CCEFEBA7FF53B400F73D_DA8F2976_19254F7.pdf"
EDGE = [(0,88),(.6,27),(2.9,14),(7.7,6),(13.2,2.8),(40,.9),(92,1.3),(150,1),
        (239,.2),(308,1.3),(362,.5),(396,1.8),(410,3),(417,6.8),(420,14),
        (421,81.9),(419.7,90.5),(375,91),(268,90.8),(192,92),(88,91),(24,90.5)]


def jpeg(image, quality=92):
    stream = BytesIO()
    image.save(stream, "JPEG", quality=quality, subsampling=0, optimize=True)
    return "data:image/jpeg;base64," + b64encode(stream.getvalue()).decode("ascii")


def sample_topiary(source):
    photo = Image.open(source).convert("RGB")
    if photo.size != (2048, 1152):
        raise ValueError("Use the university's 2048 × 1152 gate portrait")
    # Leaf-only interiors of the west tree's top, middle and lower branches.
    bands = []
    for box in [(1923, 723, 1966, 737), (1915, 766, 1955, 780), (1904, 839, 1931, 848)]:
        crop = np.asarray(photo.crop(box).resize((48, 16), Image.Resampling.BICUBIC), dtype=float)
        light = np.log1p(crop @ [.24, .62, .14])
        detail = light - nd.gaussian_filter(light, 3)
        green = crop[:, :, 1] - crop[:, :, 0]
        bands.append(np.array([68, 83, 65]) + np.clip(detail, -.85, .65)[:, :, None] * [46, 52, 44]
                     + (green - np.median(green))[:, :, None] * [-.10, .20, -.12])
    tile = Image.fromarray(np.uint8(np.clip(np.concatenate(bands), 0, 255))).resize((64, 64), Image.Resampling.LANCZOS)
    output = "// West-wing foliage grain, sampled from the university gate portrait.\n"
    (SITE / "data" / "north-gate-foliage.js").write_text(
        output + "window.CampusGateClippedFoliage = " + json.dumps(jpeg(tile, 95)) + ";\n", encoding="utf-8")


def sample_wing_stone(photo):
    # A clear piece between two panel joints, above the gate equipment. Trace six
    # courses across the oblique wall and remove the broad lighting gradient.
    image = np.asarray(Image.open(photo).convert("L").resize((1080,719)), dtype=float)
    u, v = np.meshgrid((np.arange(128)+.5)/128, (np.arange(96)+.5)/96)
    x = 773 + 100*u
    top = 90.7 - 8.7*u
    bottom = 159.3 - 2.0*u
    scan = nd.map_coordinates(image, [top + v*(bottom-top), x], order=1)
    detail = scan - nd.gaussian_filter(scan, (12,21))
    luma = np.clip(128 + 2.6*detail, 0, 255)
    # The row median isolates the cut from the grain. Relief amplitude is an estimate.
    profile = np.median(detail, axis=1, keepdims=True)
    depth = np.broadcast_to(np.clip(228+7.1*profile, 25, 242), scan.shape)
    tile = Image.fromarray(np.stack((luma,depth,luma),axis=-1).astype("uint8"))
    output = "// Rectified from the gate wall close-up. Rebuild with tools/sample_north_gate.py --wing-closeup.\n"
    output += "window.CampusGateWingStone = " + json.dumps(jpeg(tile,94)) + ";\n"
    (SITE/"data"/"north-gate-wing.js").write_text(output,encoding="utf-8")


def step_profiles(luma):
    # Trace the two visible front faces and the tread between them. The
    # coordinates follow the photographed arc, rather than stretching a rectangle across it.
    anchors = [32, 240, 400, 600, 800, 1000, 1180]
    x = np.linspace(32, 1180, 1024)
    upper = np.interp(x, anchors, [505, 507, 512, 521, 534, 548, 560])
    first_toe = np.interp(x, anchors, [542, 546, 550, 558, 574, 589, 603])
    lower = np.interp(x, anchors, [584, 587, 599, 609, 620, 637, 651])
    second_toe = np.interp(x, anchors, [625, 632, 640, 654, 665, 684, 704])

    def strip(start, end):
        t = np.linspace(0, 1, 64)[:, None]
        y = start + (end-start)*t
        value = nd.map_coordinates(luma, [y, np.broadcast_to(x, y.shape)], order=1)
        # Suppress broad exposure changes. Keep the local aggregate, joints and vertical marks.
        value -= nd.gaussian_filter1d(np.median(value, axis=0), 95)
        value -= .65*nd.gaussian_filter1d(np.median(value, axis=1), 5)[:, None]
        return np.clip(128 + 2.8*value, 16, 240)

    # The image loader flips V. In the shader the bands start with the upper riser at V=0.
    bands = [strip(upper-7, upper-2), strip(first_toe+2, lower-3),
             strip(lower+2, second_toe-2), strip(upper+2, first_toe-2)]
    # Isolate the small irregularities of each lip from its much larger plan curvature.
    dark_edge = -np.gradient(nd.gaussian_filter(luma, (.8, 1.6)), axis=0)
    def lip_profile(curve):
        search_y = curve + np.arange(-7, 8)[:, None]
        strength = nd.map_coordinates(dark_edge, [search_y, np.broadcast_to(x,search_y.shape)], order=1)
        peak = strength.argmax(axis=0)
        found = search_y[peak,np.arange(x.size)]
        valid = strength.max(axis=0)>5
        found = np.interp(x, x[valid], found[valid])
        found = nd.median_filter(found, size=9)
        height = np.clip(nd.gaussian_filter1d(found,34)-found, -2.5, 2.5)
        return np.interp(np.linspace(x[0],x[-1],129),x,height).round(2).tolist()

    return Image.fromarray(np.vstack(bands).astype("uint8")), [lip_profile(upper),lip_profile(lower)]


def inscription_grass(photo):
    # Lamp-free, support-free patches immediately in front of the inscription.
    quads = [(318,411, 308,430, 478,433, 480,415),
             (548,411, 541,434, 696,438, 700,415),
             (791,422, 782,441, 1025,446, 1017,424)]
    patches = [np.asarray(photo.transform((144,64), Image.Transform.QUAD, q,
                                          Image.Resampling.BICUBIC), dtype=float) for q in quads]
    patch = patches[0]
    blend = np.linspace(0, 1, 24)[None, :, None]
    for following in patches[1:]:
        overlap = patch[:, -24:]*(1-blend) + following[:, :24]*blend
        patch = np.concatenate([patch[:, :-24], overlap, following[:, 24:]], axis=1)
    luma = patch @ np.array([.25,.60,.15])
    exposure = nd.gaussian_filter1d(np.median(luma, axis=1), 5)
    patch *= np.clip(np.median(exposure)/exposure, .86, 1.14)[:, None, None]
    return Image.fromarray(patch.clip(0,255).astype("uint8")).resize((256,64),Image.Resampling.LANCZOS)


def sample_platform(closeup):
    """Recover tile-face variation from the 1280 × 720 close-up, without baking in its daylight."""
    photo = Image.open(closeup).convert("RGB")
    if photo.size != (1280, 720):
        raise ValueError("Expected the 1280 × 720 front view of the inscription and steps")
    # Leading edges of the grey setts at each end of four bays and five tile courses.
    corners = [(472, 446.7), (1003, 459.2), (1071, 527.8), (350, 502.2)]
    equations, values = [], []
    for (u, v), (x, y) in zip([(0, 0), (4, 0), (4, 5), (0, 5)], corners):
        equations.extend([[u,v,1,0,0,0,-u*x,-v*x], [0,0,0,u,v,1,-u*y,-v*y]])
        values.extend([x, y])
    homography = np.append(np.linalg.solve(equations, values), 1).reshape(3, 3)
    size = 64
    v, u = (np.indices((size, size))+.5)/size
    pixels = np.asarray(photo.convert("L"), dtype=float)

    def sample(bay, course):
        q = homography @ np.stack((bay, course, np.ones_like(bay))).reshape(3, -1)
        return nd.map_coordinates(pixels, [q[1]/q[2], q[0]/q[2]], order=1).reshape(u.shape)

    def residual(tile):
        # A few pixels can still catch a neighbouring joint in this foreshortened
        # view. Keep the photographed grain and exclude that second, baked-in grid.
        median=np.median(tile)
        sound=np.abs(tile-median)<17
        nearest=nd.distance_transform_edt(~sound,return_distances=False,return_indices=True)
        face=tile[tuple(nearest)]
        low=nd.gaussian_filter(face,7)
        variation=face-low+.34*(low-np.median(low))
        return 128+2.3*np.clip(variation,-17,17)

    atlas = np.empty((4*size, 4*size, 3), dtype=np.uint8)
    for row in range(4):
        for col in range(4):
            pale = sample(col+.38+.46*u, row+.22+.55*v)
            grey = sample(col+.052+.10*u, row+.21+.56*v)
            # The tread follows the shallow curve of the upper nosing in the photograph.
            x = 36+col*266+225*u
            y = 552+.000055*(x-180)**2+(row+.18+.64*v)*6.2
            tread = nd.map_coordinates(pixels, [y, x], order=1)
            atlas[row*size:(row+1)*size,col*size:(col+1)*size] = np.dstack(
                [residual(tile) for tile in (pale, grey, tread)]
            )
    asset = jpeg(Image.fromarray(atlas), 91)
    profiles,lip_heights=step_profiles(pixels)
    (SITE/"data"/"north-gate-paving.js").write_text(
        "// Photograph-derived surface detail. Rebuild with tools/sample_north_gate.py --paving-closeup.\n"
        + "window.CampusGatePavingDetail = " + json.dumps(asset) + ";\n"
        + "window.CampusGateStepProfiles = " + json.dumps(jpeg(profiles,90)) + ";\n"
        + "window.CampusGateLipHeights = " + json.dumps(lip_heights,separators=(",",":")) + ";\n"
        + "window.CampusGateBedGrass = " + json.dumps(jpeg(inscription_grass(photo),92)) + ";\n", encoding="utf-8"
    )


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


def wing_seal(guide):
    import pymupdf

    with pymupdf.open(stream=guide, filetype="pdf") as document:
        # The outer ring of the vector crest on the cover, in PDF points.
        clip = pymupdf.Rect(645.2, 58.4, 696.8, 110.0)
        pix = document[0].get_pixmap(matrix=pymupdf.Matrix(14, 14), clip=clip, alpha=False)
    mask = Image.frombytes("RGB", (pix.width, pix.height), pix.samples).getchannel("R")
    mask = mask.resize((512, 512), Image.Resampling.LANCZOS)
    enamel = ImageOps.colorize(mask, black=(18, 77, 68), white=(212, 222, 220))
    return jpeg(enamel, 97)


def gate_skyline(portrait, ridge):
    # Only the upper lattice is exposed in the portrait. Remove the sky by
    # comparing each row with the adjacent sky at the same elevation.
    tower = np.asarray(portrait.crop((668, 236, 745, 558))).astype(float)
    yy, xx = np.indices(tower.shape[:2])
    value = tower @ np.array([.25, .64, .11])
    sky = np.percentile(value, 84, axis=1)[:, None]
    radius = np.interp(yy, [0, 38, 96, 151, 206, 269, 321], [2, 3, 7, 10, 15, 25, 35])
    mask = np.clip((sky-value-2)/135, 0, .78)*np.clip(radius+1-abs(xx-38), 0, 1)
    rgba = np.empty((*value.shape, 4), dtype=np.uint8)
    rgba[:, :, :3] = (115, 126, 134)
    rgba[:, :, 3] = np.rint(255*mask)
    tower_image = Image.fromarray(rgba).resize((82, 347), Image.Resampling.LANCZOS)

    # The wider view shows the tree-covered horizon beneath the tower. Both
    # pieces are registered to its 1024px frame (u=438..508, v=252..329).
    horizon = ridge.resize((420, 138), Image.Resampling.LANCZOS).convert('RGBA')
    rgb = np.asarray(horizon)[:, :, :3].astype(float)
    yy, xx = np.indices(rgb.shape[:2])
    green = np.clip((rgb[:, :, 1]-rgb[:, :, 2]+5)/31, 0, 1)
    edge = np.clip(np.minimum(xx, 419-xx)/36, 0, 1)*np.clip((137-yy)/22, 0, 1)
    horizon.putalpha(Image.fromarray(np.uint8(255*green*edge)))
    view = Image.new('RGBA', (420, 462))
    view.alpha_composite(tower_image, (106, 28))
    view.alpha_composite(horizon, (0, 324))
    stream = BytesIO()
    view.save(stream, 'WEBP', quality=92, method=6)
    return 'data:image/webp;base64,'+b64encode(stream.getvalue()).decode('ascii')


def main(photo, scan_dir, portrait, guide):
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
    # Register the same brush tips and mineral veins in the newer, lower view.
    # PIL QUAD expects upper left, lower left, lower right, upper right.
    newer = Image.open(portrait).convert("RGB")
    if newer.size != (2048, 1152):
        raise ValueError("Use the 2048 × 1152 north-gate portrait from the university homepage.")
    corners = (302.93,557.80,304.58,859.36,1701.94,854.35,1709.01,551.20)
    recent = np.asarray(newer.transform(sample.size, Image.Transform.QUAD, corners,
                                        Image.Resampling.BICUBIC)).astype(np.float32)
    rr, gg, bb = recent.transpose(2,0,1)
    recent_paint = (rr-np.maximum(gg,bb)>35) & (xx>325) & (xx<1355) & (yy>20) & (yy<321)
    mask = Image.new("1",sample.size)
    ImageDraw.Draw(mask).polygon([(round(x*4),round(y*4)) for x,y in EDGE], fill=1)
    bad = ~nd.binary_erosion(np.asarray(mask), iterations=13)
    unpainted = ~(bad | nd.binary_dilation(paint | recent_paint, iterations=8))
    unpainted &= (yy < 353) & (gg < rr*1.15+12)
    nearest = nd.distance_transform_edt(~unpainted, return_distances=False, return_indices=True)
    cleaned = recent.copy()
    cleaned[~unpainted] = recent[tuple(nearest)][~unpainted]
    weights = nd.gaussian_filter(unpainted.astype(np.float32), 14)
    for c in range(3):
        smooth = nd.gaussian_filter(recent[:,:,c]*unpainted, 14)/np.maximum(weights,.0001)
        blend = np.clip(weights*8,0,1)*(~unpainted)
        cleaned[:,:,c] += blend*(smooth-cleaned[:,:,c])
    def rgb_image(array):
        return Image.fromarray(np.clip(array,0,255).astype("uint8"))
    # Remove daylight exposure before the scene lights the granite again.
    stone = rgb_image(cleaned*np.array([.744,.768,.824]))
    light = cleaned @ np.array([.299,.587,.114])
    relief = 128 + (light-nd.gaussian_filter(light,14))*.68 + (light-nd.gaussian_filter(light,2))*.82
    ink_mask = nd.binary_erosion(recent_paint, iterations=1)
    ink_nearest = nd.distance_transform_edt(~ink_mask,return_distances=False,return_indices=True)
    ink = rgb_image(recent[tuple(ink_nearest)]*np.array([.82,.84,.88])).resize((800,176),Image.Resampling.LANCZOS)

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
    # Follow the photographed arc when taking a sample of the horizontal tread.
    pix=np.asarray(source).astype(np.float32)
    cols=np.linspace(220*sx,796*sx,1024)
    xref=cols/sx
    center=np.polyval(np.polyfit([220,365,505,674,796],[555,548,545.5,550,559.3],2),xref)*sy
    rr,cc=np.broadcast_arrays(center+np.linspace(-3.8,3.8,96)[:,None]*sy,cols[None,:])
    tread=np.stack([nd.map_coordinates(pix[:,:,c],[rr,cc],order=1) for c in range(3)],axis=2)
    turf=quad((264,462,253,470,295,471,294,456),(248,104))
    # Both patches are planar. Use the closer photograph for the foreground
    # lawn colour and the dry, blue-grey granite of the three vertical risers.
    fore_lawn = newer.transform((384,256), Image.Transform.QUAD,
        (704,1054,629,1123,1448,1123,1368,1054), Image.Resampling.BICUBIC)
    lawn_rgb = np.asarray(fore_lawn).astype(float)
    fore_lawn = rgb_image((lawn_rgb-nd.gaussian_filter(lawn_rgb,(20,20,0))*.45
                           +np.median(lawn_rgb,axis=(0,1))*.45)*[.83,.84,.85])
    slate = newer.transform((1024,48), Image.Transform.QUAD,
        (378,885,378,902,1660,900,1660,883), Image.Resampling.BICUBIC)
    slate_rgb = np.asarray(slate).astype(float)
    slate_median = np.median(slate_rgb, axis=(0, 1))
    slate = rgb_image((slate_median+.68*(slate_rgb-slate_median))*[.94,.93,.91])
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
        "wingSeal":wing_seal(guide),
        "gateSkyline":gate_skyline(newer, rect((438,306,508,329))),
        "gateSunCrown":crown_sample(newer.crop((1845,223,1944,317))),
        "gateShadeCrown":crown_sample(newer.crop((410,442,487,532))),
        "flags":jpeg(paving,94), "risers":jpeg(slate,94), "tread":jpeg(rgb_image(tread*.81),94), "turf":jpeg(turf),
        "foreLawn":jpeg(fore_lawn,90),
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
    parser.add_argument("--paving-closeup",nargs="?",const="",metavar="PHOTO",
                        help="Rebuild the gate paving, step profiles and grass from the published close-up or a local copy")
    parser.add_argument("--wing-closeup",nargs="?",const="",metavar="PHOTO",
                        help="Rebuild the portico stone from the March 2026 article or a local copy of its photo")
    parser.add_argument("--topiary",nargs="?",const="",metavar="PHOTO",
                        help="Rebuild the clipped tree foliage from the university gate portrait or a local copy")
    parser.add_argument("photo",nargs="?",help="Optional local copy of the original photograph")
    parser.add_argument("--asphalt-dir",help="Directory containing Poly Haven's clean_asphalt_{diff,nor_gl}_1k.jpg")
    parser.add_argument("--portrait",help="Local copy of the university's 2048-pixel gate portrait")
    parser.add_argument("--guide",help="Local copy of the university's 2025/2026 scholarship guide PDF")
    args=parser.parse_args()
    def source_bytes(path, url):
        if path:
            return Path(path).read_bytes()
        with urlopen(Request(url,headers={"User-Agent":"CTGU-campus-texture-sampler/1.0"}),timeout=30) as response:
            return response.read()

    if args.topiary is not None:
        sample_topiary(BytesIO(source_bytes(args.topiary,PORTRAIT)))
    elif args.wing_closeup is not None:
        sample_wing_stone(BytesIO(source_bytes(args.wing_closeup,WING_CLOSEUP)))
    elif args.paving_closeup is not None:
        sample_platform(BytesIO(source_bytes(args.paving_closeup,PAVING_CLOSEUP)))
    else:
        main(BytesIO(source_bytes(args.photo, PHOTO)), args.asphalt_dir,
             BytesIO(source_bytes(args.portrait, PORTRAIT)), source_bytes(args.guide, GUIDE))
