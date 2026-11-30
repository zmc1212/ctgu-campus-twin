"""Derive bridge lettering, stone relief and the science building title from the street photographs."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage.measure import find_contours, approximate_polygon


def bridge_marker(front, side):
    rng = np.random.default_rng(4126)
    height, width = 448, 300
    # Three patches of the same slate, outside the carved area. Overlap feathered
    # samples at varying scales rather than repeating a square of noisy pavement.
    patches = [(157, 198, 198, 250), (277, 219, 313, 270), (130, 307, 170, 364)]
    accum = np.zeros((height, width, 3))
    weights = np.zeros((height, width))
    for y in range(-32, height, 26):
        for x in range(-32, width, 26):
            size = int(rng.integers(45, 67))
            p = front.crop(patches[rng.integers(len(patches))]).resize((size, size), Image.Resampling.BICUBIC)
            if rng.random() < .5:
                p = p.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            sy, sx = np.mgrid[0:size, 0:size]
            w = .003 + np.sin(np.pi*(sx+.5)/size)**2 * np.sin(np.pi*(sy+.5)/size)**2
            a, b, c, d = max(0, x), max(0, y), min(x+size, width), min(y+size, height)
            cut = np.s_[b-y:d-y, a-x:c-x]
            accum[b:d, a:c] += np.asarray(p)[cut] * w[cut][:, :, None]
            weights[b:d, a:c] += w[cut]
    grain = accum / weights[:, :, None]
    detail = np.array(front.crop((155, 205, 191, 248)).resize((96, 96), Image.Resampling.BICUBIC))
    mask = Image.new("L", (width, height))
    def inscription(im, bounds, dest, size, archival=False):
        a = np.asarray(im.crop(bounds), dtype=float)
        r, g, b = a.transpose(2, 0, 1)
        # Warm limestone-coloured cuts stand away from cool granite in both exposures.
        luminance = (r+g+b)/3
        if archival:
            opacity = np.clip((r-g+14)/18,0,1) * np.clip((luminance-50)/43,0,1) * np.clip((r-g+7)/8,0,1)
        else:
            opacity = np.clip((r-b+27)/23,0,1) * np.clip((luminance-151)/42,0,1)
        # Discard the isolated quartz flecks and give the small side inscription finer strokes.
        labels, _ = ndi.label(opacity>.19, structure=np.ones((3,3)))
        keep = (np.bincount(labels.ravel()) >= (5 if size[0]<50 else 19))[labels] & (labels>0)
        opacity *= ndi.binary_dilation(keep)
        alpha = Image.fromarray(np.uint8(255*opacity)).resize(size, Image.Resampling.LANCZOS)
        mask.paste(alpha, dest)
    inscription(front, (198,146,280,266), (115,27), (83,122))
    inscription(front, (176,264,269,384), (103,157), (95,122))
    inscription(side, (198,526,267,620), (106,289), (88,121), True)
    inscription(front, (301,288,337,421), (224,180), (37,140))
    inscription(side, (141,557,178,660), (55,308), (36,108), True)
    alpha = np.asarray(mask)/255
    inside = ndi.distance_transform_edt(alpha>.42)
    groove = np.minimum(inside, 4.5)*.76 + .68*alpha
    grain_y = grain.mean(2)
    gx = .030*(grain_y - ndi.gaussian_filter(grain_y, 1.35)) - groove
    ddy, ddx = np.gradient(ndi.gaussian_filter(gx, .62))
    normal = np.stack((-ddx, ddy, np.ones_like(ddx)), axis=-1)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    tint = np.array([223,215,194]) + .27*(grain_y - grain_y.mean())[:, :, None]
    color = grain*(1-alpha[:, :, None]) + tint*alpha[:, :, None]
    return {"jiuzhangFace": Image.fromarray(np.uint8(np.clip(color,0,255))),
            "markerGrain": Image.fromarray(detail),
            "markerNormal": Image.fromarray(np.uint8(np.clip((normal*.5+.5)*255,0,255)))}


def science_letters(photo, font_path):
    # Observe the projected width and lean of each letter on the tower. Fine strokes on 科
    # and the entire third face are hidden by branches; complete them with brush-script forms.
    first = np.asarray(photo.crop((302,265,350,314)), dtype=float)
    visible = (first[:,:,0]-first[:,:,1]>13) & (first[:,:,0]-first[:,:,2]>7)
    yy, xx = np.nonzero(visible)
    ratio = np.clip((xx.max()-xx.min())/(yy.max()-yy.min()), .91, 1.18)
    font = ImageFont.truetype(str(font_path), 125)
    paths = []
    for index, letter in enumerate("理科楼"):
        canvas = Image.new("L",(200,180))
        ImageDraw.Draw(canvas).text((12,6), letter, font=font, fill=255, stroke_width=1, stroke_fill=255)
        im = canvas.crop(canvas.getbbox())
        im = im.resize((int(im.height*ratio),im.height), Image.Resampling.LANCZOS)
        mask = np.pad(np.asarray(im)>112,2)
        h, w = mask.shape
        loops = []
        for ring in find_contours(mask.astype(float), .5):
            p = approximate_polygon(ring, tolerance=.56)
            if len(p)<4:
                continue
            loops.append([[round((col-(w-1)/2)/(h-4) + .064*((h-1)/2-row)/(h-4),3), round(((h-1)/2-row)/(h-4),3)] for row,col in p[:-1]])
        paths.append(loops)
    return paths
