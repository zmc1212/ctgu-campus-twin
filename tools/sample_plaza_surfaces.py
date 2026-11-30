"""Extract the Qiusuo monument faces and ginkgo spray from the university's photographs."""
from argparse import ArgumentParser
from base64 import b64encode
from io import BytesIO
import json
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from rasterio.features import shapes
from shapely.geometry import Polygon, shape
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "monument.jpg": "https://www.ctgu.edu.cn/__local/1/CD/2E/8319D833CE3A732233E1E295491_17E953D5_1FA5F.jpg",
    "creek.jpg": "https://eng.ctgu.edu.cn/__local/9/00/6C/940DD0F7AC680FAF0F4F153A47D_B172C7CF_23E4F.jpg",
}


def photograph(name, folder):
    if folder:
        return Image.open(folder / name).convert("RGB")
    req = Request(SOURCES[name], headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(req, timeout=30) as response:
        return Image.open(BytesIO(response.read())).convert("RGB")


def rock_face(photo):
    # Each row follows the exposed rock inside the iron screen. The two square
    # inscriptions and four seals are mounted separately on the mesh.
    outline = np.array([(133,387,425),(150,370,450),(175,350,465),(202,337,452),
                        (229,321,469),(249,308,496),(272,298,506),(302,287,514),
                        (339,273,523),(375,266,541),(412,269,538),(466,279,551),
                        (502,270,552),(535,269,549),(565,275,528),(592,279,519),(613,288,508)])
    stone = photo.copy()
    for box, source in [((366,218,447,298),(282,332,363,412)),
                        ((359,340,445,429),(444,420,530,509)),
                        ((315,410,350,535),(281,420,316,545))]:
        x,y,r,b = box
        patch=photo.crop(source)
        mask=Image.new("L",patch.size)
        ImageDraw.Draw(mask).rectangle((3,3,patch.width-4,patch.height-4),fill=255)
        stone.paste(patch,(x,y),mask.filter(ImageFilter.GaussianBlur(1.5)))
    data=np.asarray(stone)
    yy=np.linspace(133,613,512)
    left=np.interp(yy,*outline[:,[0,1]].T); right=np.interp(yy,*outline[:,[0,2]].T)
    xx=left[:,None]+(right-left)[:,None]*np.linspace(0,1,320)[None,:]
    return Image.fromarray(data[np.round(yy).astype(int)[:,None],np.round(xx).astype(int)])


def ironwork(photo):
    # Rectify the visible iron screen, remove the rock occlusion, and retain the open holes.
    # The hidden middle has no image evidence and is covered by the freestanding stone.
    w,h=336,440
    corners=[(239,102),(612,59),(621,625),(203,612)]
    equations=[]; values=[]
    for (u,v),(x,y) in zip([(0,0),(w,0),(w,h),(0,h)],corners):
        equations.extend([[u,v,1,0,0,0,-u*x,-v*x],[0,0,0,u,v,1,-u*y,-v*y]])
        values.extend([x,y])
    coeff=np.linalg.solve(equations,values)
    stone=Image.new("L",photo.size)
    poly=[(385,128),(423,131),(461,151),(481,174),(465,191),(474,209),(502,230),
          (510,251),(530,277),(543,310),(554,350),(558,400),(556,461),(567,499),
          (562,544),(540,594),(516,630),(276,628),(274,582),(271,543),(279,510),
          (263,473),(253,439),(260,399),(263,359),(269,322),(288,278),(298,251),
          (316,224),(330,194),(346,168),(361,145)]
    ImageDraw.Draw(stone).polygon(poly,fill=255)
    r,g,b=np.asarray(photo,dtype=float).transpose(2,0,1)
    metal=((r*.36+g*.48+b*.16)<92) & (g-r<12) & (b-r<19) & (np.asarray(stone)==0)
    mono=Image.fromarray(np.uint8(metal)*255).transform((w,h),Image.Transform.PERSPECTIVE,
        coeff,Image.Resampling.BILINEAR)
    mask=np.array(mono)>110
    mask[:6,:]=False;mask[-6:,:]=False;mask[:,:4]=False;mask[:,-4:]=False
    result=[]
    for geo,_ in shapes(mask.astype("uint8"),mask=mask):
        region=shape(geo).buffer(0).simplify(.86,preserve_topology=True)
        for p in getattr(region,"geoms",[region]):
            if p.area<9: continue
            rings=[p.exterior]+[inner for inner in p.interiors if Polygon(inner).area>7]
            result.append([[[round(x),round(y)] for x,y in ring.coords[:-1]] for ring in rings])
    return result


def spray(photo):
    # An exposed side of the real crown against the sky, with the fine silhouette preserved.
    tile=photo.crop((541,73,596,155)).resize((128,176),Image.Resampling.LANCZOS)
    rgb=np.asarray(tile,dtype=float); r,g,b=rgb.transpose(2,0,1)
    yy,xx=np.mgrid[-1:1:176j,-1:1:128j]
    silhouette=np.clip((r-b-22)/42,0,1)*np.clip((g-b-10)/28,0,1)
    fringe=np.clip((1-.82*xx**2-.63*yy**2)*7,0,1)*np.clip((1-np.abs(xx))*8,0,1)*np.clip((1-np.abs(yy))*8,0,1)
    alpha=Image.fromarray(np.uint8(255*fringe*silhouette))
    light=np.clip((.45*r+.47*g+.08*b-48)/177,0,1)
    out={}
    for key,low,high in [("greenTips",[50,71,36],[157,177,84]),("goldTips",[119,86,37],[237,183,66])]:
        rgb=np.asarray(low)+(np.asarray(high)-low)*light[:,:,None]
        leaf=Image.fromarray(np.uint8(rgb));leaf.putalpha(alpha);out[key]=leaf
    return out


def encode(im):
    stream=BytesIO(); fmt="PNG" if im.mode=="RGBA" else "JPEG"
    im.save(stream,fmt,optimize=True,**({"quality":91} if fmt=="JPEG" else {}))
    return "data:image/"+fmt.lower()+";base64,"+b64encode(stream.getvalue()).decode("ascii")


def main():
    args=ArgumentParser(description=__doc__)
    args.add_argument("--source-dir",type=Path,help="directory containing monument.jpg and creek.jpg")
    directory=args.parse_args().source_dir
    stone=photograph("monument.jpg",directory)
    plates={"qiu":(375,224,438,287),"suo":(367,348,434,416),"ou":(325,422,342,439),
            "yang":(323,450,340,467),"zhong":(323,480,339,497),"shi":(322,508,339,526)}
    details={key:stone.crop(box) for key,box in plates.items()}
    details["monumentFace"]=rock_face(stone)
    details.update(spray(photograph("creek.jpg",directory)))
    target=ROOT/"data"/"plaza-surfaces.js"
    encoded=json.dumps({key:encode(im) for key,im in details.items()},separators=(",",":"))
    fretwork=json.dumps(ironwork(stone),separators=(",",":"))
    target.write_text("// Detail samples from the photographs in tools/sample_plaza_surfaces.py\n"
                      +"window.CampusPlazaSamples="+encoded+";\n"
                      +"window.CampusMonumentFretwork="+fretwork+";\n",encoding="utf-8")


if __name__=="__main__":
    main()
