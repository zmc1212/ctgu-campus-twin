(() => {
  const T = window.THREE;
  const {makeRandom,texture,beam,finishBeams,plantFeatherPalms,addSky}=window.CampusWalkScenery;
  const plaza=window.CampusPlazaPaving;
  const southBank=window.CampusSouthBank;
  const {bankLine,southTip}=window.CampusJiuzhang;
  const blendBank=z=>T.MathUtils.smoothstep(z,91.7,102.0);
  const channel=z=>{
    const north=-87-.054*z+1.05*Math.sin(z/13);
    return z<=91.7?north:T.MathUtils.lerp(north,(bankLine(z,1)+bankLine(z,2))*.5,blendBank(z));
  };
  const halfWater=z=>{
    if(z>southTip)return 0;
    const north=3.3+.48*Math.sin(z/20+1.4);
    return z<=91.7?north:T.MathUtils.lerp(north,(bankLine(z,2)-bankLine(z,1))*.5,blendBank(z));
  };
  const lowWater = -1.01;
  const smooth = T.MathUtils.smoothstep;
  const bridgeHalf = 9.1;
  const railZ = 2.05;
  const quayOffset = z => .38 + 5.8 * (1 - smooth(Math.abs(z), 2.3, 13));
  const quayLevel = z => .015 - .72 * smooth(Math.abs(z), 2.3, 13);
  const deckLevel = x => .085 + .91 * Math.max(0, 1 - ((x - channel(0)) / bridgeHalf) ** 2);
  const upperBank = z => quayOffset(z) + 8.30 + .22 * Math.sin(z / 12);
  const upperPath = z => channel(z) + halfWater(z) + upperBank(z);
  const quayPath = z => channel(z) + halfWater(z) + quayOffset(z) + 1.23;
  const westVerge = z => channel(z) - halfWater(z) - .98;

  function naturalGround(x, z) {
    const offset = x - channel(z), bank = Math.abs(offset) - halfWater(z);
    const approach = smooth(Math.abs(z), 2.3, 13);
    const inner = offset > 0 ? quayLevel(z) : -.09;
    const toe = offset > 0 ? quayOffset(z) + 2.45 : 1.0;
    const rise = offset > 0 ? (.78 + .22 * Math.sin(z * .19)) * approach : .25;
    let creek = T.MathUtils.lerp(-1.72, inner, smooth(bank, -.43, .27)) +
      (rise - inner) * smooth(bank, toe, toe + 3.7) - rise * smooth(bank, toe + 4.1, toe + 8.0);
    if (offset > 0) {
      const center = upperBank(z), distance = Math.abs(bank - center);
      if (distance < 1.65) {
        const level = rise * (1 - smooth(center, toe + 4.1, toe + 8.0));
        creek = T.MathUtils.lerp(level, creek, smooth(distance,.96,1.65));
      }
    }
    const northHill = 12 * Math.exp(-((x - 63) ** 2 / 2100 + (z + 79) ** 2 / 2100));
    const southHill = 14 * Math.exp(-((x - 55) ** 2 / 2300 + (z - 73) ** 2 / 2900));
    const edge = T.MathUtils.smoothstep(x, 13, 54);
    return creek + (northHill + southHill) * edge;
  }

  const southWalk=window.CampusSouthWalk.create({groundAt:naturalGround,quayPath,upperPath});
  const eastQuay=window.CampusEastQuay.create({channel,halfWater,quayPath,upperPath,naturalGround});
  const jiuzhang=window.CampusJiuzhang.create({channel,halfWater,quayPath,upperPath,naturalGround});
  const {avenueX,avenueHalf,northRoad,onApproachRoad}=jiuzhang;
  const xinyuan=window.CampusXinyuanWalk.create(jiuzhang);
  const bio=window.CampusBioForecourt.create(jiuzhang.street.junction);
  const southApproach=window.CampusSouthApproach.create(bio);
  const xiling=window.CampusXilingJunction;
  const humanities=window.CampusHumanities.create(naturalGround);
  const shuttle=window.CampusShuttleWalk.create({junction:jiuzhang.street.junction,bio,humanities});
  function groundAt(x,z) {
    const city=xiling.southGround(x,z);
    if(city!==null)return city;
    const base=T.MathUtils.lerp(naturalGround(x,z),0,smooth(z,southTip-.10,southTip+2.8));
    const natural=southBank.ground(x,z,base,lowWater);
    let ground=z>94.5?southApproach.ground(x,z,bio.ground(x,z,jiuzhang.ground(x,z,natural))):
      eastQuay.bankHeight(x,z,southWalk.bankHeight(x,z,natural));
    if(x< -84 && z>=northRoad.start && z<=jiuzhang.street.junction.sceneryEnd) {
      const shoulder=Math.abs(x-avenueX(z))-avenueHalf(z);
      ground=T.MathUtils.lerp(Math.min(ground,jiuzhang.street.grade(z)-.066),ground,smooth(shoulder,.06,.81));
    }
    return xinyuan.lowerGround(x,z,plaza.cutGround(x,z,shuttle.cut(x,z,humanities.cut(x,z,ground))));
  }

  function canWalk(x,z,above=false) {
    if(above) return eastQuay.onDeck(x,z);
    if(bio.museum.contains(x,z)) return bio.museum.canWalk(x,z);
    if(shuttle.canWalk(x,z) || humanities.canWalk(x,z) || xinyuan.canWalk(x,z))
      return !window.CampusWalkPlanting.blocks(x,z);
    if(z>eastQuay.end) return (bio.canWalk(x,z) || southApproach.canWalk(x,z) || xiling.canWalk(x,z) ||
      jiuzhang.canWalk(x,z)) &&
      !window.CampusWalkPlanting.blocks(x,z);
    const southLane=(z>28.55 && z<46.45 && x<=-8.1) || (z>34.0 && z<38.85 && x<30.2);
    const onSouthernBank=z<=eastQuay.end && x>=channel(z)+halfWater(z)+.48 && x<=upperPath(z)+3.8;
    const westLimit=T.MathUtils.lerp(-122,-101,smooth(z,46,78));
    if (z < -46 || (x > -14.7 && !southLane) ||
        (!onApproachRoad(x,z) && (x<westLimit || (z>78 && !onSouthernBank)))) return false;
    if(eastQuay.blocks(x,z)) return false;
    const bank = Math.abs(x - channel(z)) - halfWater(z);
    const alongDeck = Math.abs(x - channel(0)) < bridgeHalf + .16;
    if (bank < .50 && Math.abs(z) > railZ - .23) return false;
    if (alongDeck && Math.abs(Math.abs(z) - railZ) < .25) return false;
    if (window.CampusWalkNeighbors.contains(x,z) || window.CampusWalkPlanting.blocks(x,z)) return false;
    if (plaza.blocked(x,z) || southWalk.blocked(x,z)) return false;
    if (x > -31.8 && z < -15.8 && z > -33) return false;
    return true;
  }

  function walkHeight(x,z,above=false) {
    const plazaHeight=humanities.height(x,z);
    if(plazaHeight!==null)return southWalk.height(x,z)??plazaHeight;
    const shuttleHeight=shuttle.height(x,z);
    if(shuttleHeight!==null)return shuttleHeight;
    const landing=bio.height(x,z) ?? xiling.height(x,z) ?? southApproach.height(x,z) ?? xinyuan.height(x,z) ?? jiuzhang.height(x,z);
    if(landing!=null) return landing;
    if(above && eastQuay.onDeck(x,z)) return eastQuay.deckY(x);
    const deck = Math.abs(z) <= railZ && Math.abs(x - channel(0)) <= bridgeHalf;
    if (deck) return deckLevel(x);
    if (Math.abs(z)<=2.05 && x>=-97.8 && x<channel(0)-bridgeHalf) return .085;
    const paved=plaza.height(x,z) ?? southWalk.height(x,z) ?? eastQuay.terrace(x,z);
    if(paved!=null) return paved;
    const shore=channel(z)+halfWater(z);
    if(Math.abs(x-upperPath(z))<=.88 || (x>=shore+.32 && x<=shore+quayOffset(z)+2.45))
      return naturalGround(x,z)+.024;
    return groundAt(x,z)+.024;
  }

  function asphaltTexture(anisotropy) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d"), rng = makeRandom(779);
    const pixels = ctx.createImageData(128, 128);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const grey = 87 + (rng() - .5) * 22;
      pixels.data.set([grey, grey + 1, grey, 255], i);
    }
    ctx.putImageData(pixels, 0, 0);
    const map = texture(canvas, anisotropy);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  }

  function rectangle(group, material, x1, x2, z1, z2, y, tiling = 1) {
    const geometry = new T.PlaneGeometry(x2 - x1, z2 - z1);
    geometry.rotateX(-Math.PI / 2).translate((x1 + x2) / 2, y, (z1 + z2) / 2);
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x2 - x1) / tiling, uv.getY(i) * (z2 - z1) / tiling);
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function box(group, material, x, y, z, width, height, depth, shade = true) {
    const mesh = new T.Mesh(new T.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = shade;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function crossSection(group, material, from, to, interval, uvScale, profile) {
    const points = [];
    const indices = [];
    const uv = [];
    const sections = Math.ceil((to - from) / interval);
    for (let i = 0; i <= sections; i++) {
      const z = T.MathUtils.lerp(from, to, i / sections);
      profile(z).forEach(([x, y, u, v], j) => {
        const n = profile.width;
        points.push(x, y, z);
        uv.push(u ?? x / uvScale, v ?? z / uvScale);
        if (i && j) {
          const d = i * n + j;
          indices.push(d - n - 1, d - 1, d, d - n - 1, d, d - n);
        }
      });
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function bankColumns(z, east, detailed) {
    const cx = channel(z), half = halfWater(z), toe = quayOffset(z) + 2.45;
    // Keep vertices on both lips and on the towpath so grass stays below the paving.
    const left = cx - half, right = cx + half;
    const inset=.27*(1-smooth(z,southTip-.4,southTip));
    const square = !detailed && east ? 1-smooth(Math.abs(z),16.7,27) : 0;
    const beyondBank = i=>{
      const start=right+17, ordinary=start+4*i;
      if(square===0)return ordinary;
      // Redistribute the existing columns around the three basins so the grass cannot cross the coping.
      const nearStart=-55.7,nearEnd=-30.2;
      const dense=i<=8?T.MathUtils.lerp(start,nearStart,i/8):
        i<=43?T.MathUtils.lerp(nearStart,nearEnd,(i-8)/35):
          T.MathUtils.lerp(nearEnd,start+260,(i-43)/22);
      return T.MathUtils.lerp(ordinary,dense,square);
    };
    const xs = east ? [right+inset, right+quayOffset(z), right+toe, right+toe+1.7,
      right+toe+3.7, upperPath(z)-.96, upperPath(z)+.96, right+toe+8,
      ...Array.from({length:66},(_,i)=>beyondBank(i))] :
      [...Array.from({length: 57}, (_, i) => left - 230 + 4*i), left-4.8, left-2.7, left-1, left-inset];
    if(east) {
      const low=quayPath(z),high=upperPath(z)+3.8;
      for(let i=0;i<=18;i++)xs.push(T.MathUtils.lerp(low,high,i/18));
      if(detailed)for(let i=0;i<231;i++)xs.push(right+.37+i*.77);
    }else {
      for(let i=0;i<=18;i++)xs.push(left-.32-i*.57);
      if(detailed)for(let i=0;i<24;i++)xs.push(left-.24-i*.71);
      const roadX=jiuzhang.avenueX(z);
      for(const d of [-5.54,-4.75,0,4.75,5.54])xs.push(roadX+d);
    }
    return xs.sort((a,b)=>a-b);
  }

  function terrainIndices(width,start,end,step) {
    const count=Math.ceil((end-start)/step)*(width-1)*6;
    const indices=(end+1)*width>65535?new Uint32Array(count):new Uint16Array(count);
    let i=0;
    for(let row=start;row<end;row+=step){
      const next=Math.min(row+step,end);
      for(let j=0;j<width-1;j++){
        const a=row*width+j,b=next*width+j;
        indices[i++]=a;indices[i++]=b;indices[i++]=b+1;
        indices[i++]=a;indices[i++]=b+1;indices[i++]=a+1;
      }
    }
    return new T.BufferAttribute(indices,1);
  }

  function* buildTerrain(scene, materials, from, to, band, terrainLod) {
    const {plazaStadiumGround}=window.CampusNorthApproach.connection;
    const sections=Math.ceil((to-from)/.49),detailed=Boolean(band);
    const first=band?.first??0,last=band?.last??sections;
    const minRow=Math.max(0,first-1),maxRow=Math.min(sections,last+1);
    const getZ=row=>T.MathUtils.lerp(from,to,row/sections);
    const meshes=[];
    for (const east of [true,false]) {
      const name=east?"求索溪东岸地形":"求索溪西岸地形";
      const width=bankColumns(from,east,detailed).length,n=(maxRow-minRow+1)*width;
      const positions=new Float32Array(n*3),uv=new Float32Array(n*2),cover=new Float32Array(n);
      let i=0;
      for(let row=minRow;row<=maxRow;row++){
        const z=getZ(row),centre=channel(z),half=halfWater(z),toe=quayOffset(z)+2.45;
        const lit=smooth(Math.abs(z),2.7,9);
        for(const x of bankColumns(z,east,detailed)){
          const d=Math.abs(x-centre)-half;
          const height=groundAt(x,z);
          positions[i*3]=x;positions[i*3+1]=east?height:plazaStadiumGround(x,z,height);positions[i*3+2]=z;
          uv[i*2]=x/2.9;uv[i*2+1]=z/2.9;
          cover[i++]=east?smooth(d,toe-.55,toe+.9)*(1-smooth(d,7.4,12.8))*lit:.20*(1-smooth(d,1.6,5.8));
        }
        if(detailed || row%4===0)yield;
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute("position",new T.BufferAttribute(positions,3));
      geometry.setAttribute("uv",new T.BufferAttribute(uv,2));
      geometry.setAttribute("litterCover",new T.BufferAttribute(cover,1));
      const padded=terrainIndices(width,0,maxRow-minRow,1);
      geometry.setIndex(padded);
      // Adjacent bands use the same edge row and one neighbour for matching lighting.
      geometry.computeVertexNormals();
      const start=first-minRow,end=last-minRow,faceWidth=(width-1)*6;
      const fine=detailed?new T.BufferAttribute(padded.array.subarray(start*faceWidth,end*faceWidth),1):padded;
      geometry.setIndex(fine);
      geometry.computeBoundingSphere();
      const mesh=new T.Mesh(geometry,materials.grass);
      mesh.receiveShadow=true;
      if(detailed)terrainLod.push({geometry,fine,coarse:terrainIndices(width,start,end,3),centre:band.centre});
      meshes.push([name,mesh]);
      if(detailed)yield;
    }
    for(const [name,mesh] of meshes){
      let bankGroup=scene.getObjectByName(name);
      if(!bankGroup){bankGroup=new T.Group();bankGroup.name=name;scene.add(bankGroup);}
      bankGroup.add(mesh);
    }
  }

  function buildPlazaGround(scene,materials,landmarks) {
    plaza.build(landmarks,materials,groundAt);

    const shore = z => channel(z) + halfWater(z);
    const strip = (material, left, right, scale, height=.024, base=naturalGround, end=jiuzhang.face-.01) => {
      const profile = z => [left(z),right(z)].map(x => {
        const paved=plaza.height(x,z),level=base(x,z)+height;
        return [x,paved==null?level:Math.min(level,paved-.009),x/scale,z/scale];
      });
      profile.width = 2;
      return crossSection(scene, material, -104, end, .35, scale, profile);
    };
    const inner = z => shore(z) + quayOffset(z);
    const quayEdge=z=>southWalk.quayEdge(z,inner(z)+2.45);
    const quayFloor=(x,z)=>naturalGround(Math.min(x,inner(z)+2.45),z);
    const quay=strip(materials.quayPavers,z=>shore(z)+.32,quayEdge,2.8,.024,quayFloor);
    quay.name="贴水石步道";eastQuay.courseUV(quay);
    const lip=strip(materials.quayLip,z=>shore(z)+.28,z=>shore(z)+.49,1.2,.035);
    lip.name="东岸临水压顶";eastQuay.courseUV(lip);
    const kerb=strip(materials.quayLip,z=>quayEdge(z)-.15,z=>quayEdge(z)+.03,1.2,.035,quayFloor);
    eastQuay.courseUV(kerb);
    strip(materials.stone, z=>upperPath(z)-.88, z=>upperPath(z)+.88, 2.1, 0, jiuzhang.upperFloor, jiuzhang.stairsZ-1.05).name = "林荫上径";
    for (const [toX,fromZ,toZ] of [[-63.0,51.4,53.2]]) {
      const link = z => Array.from({length:43}, (_,i) => {
        const x=T.MathUtils.lerp(upperPath(z),toX,i/42);
        return [x,groundAt(x,z)+.044,x/2.35,z/2.35];
      });
      link.width=43;
      crossSection(scene,materials.stone,fromZ,toZ,.4,2.35,link);
    }
    const {west,east,y}=plaza.road;
    rectangle(scene,materials.asphalt,west,east,-99,107,y,2.2).name="求索广场西侧沿溪路";
    const northWing=window.CAMPUS.buildings.find(b=>b.id==="it-north");
    const southWing=window.CAMPUS.buildings.find(b=>b.id==="it-south");
    const lib=window.CAMPUS.buildings.find(b=>b.id==="library");
    const gable=northWing.x-lib.x-northWing.w/2;
    const firstZ=northWing.y-lib.y-northWing.d/2, lastZ=southWing.y-lib.y+southWing.d/2;
    rectangle(scene,materials.stone,-65.5,gable+1,firstZ-1.8,lastZ+1.8,.050,2.35);
    for (const wing of [northWing,southWing]) {
      const z=wing.y-lib.y;
      rectangle(scene,materials.stone,gable+.95,gable+wing.w+1.1,z-wing.d/2-1.6,z+wing.d/2+1.6,.044,2.35);
    }
    rectangle(scene,materials.brick,gable+.9,gable+9.5,firstZ+northWing.d+1.6,lastZ-southWing.d-1.6,.044,2.8);
    rectangle(scene,materials.stone,gable+.95,gable+northWing.w+1.05,firstZ-2.02,firstZ-1.59,.044,2.35);
    box(scene,materials.riverCap,gable+21.5,.099,lastZ+1.7,43,.12,.19);
    rectangle(landmarks, materials.bridgeDeck, -97.8,channel(0)-bridgeHalf+.001,-2.05,2.05,.085,2.35);
    function avenueStrip(name,material,start,end,left,right,lift) {
      const profile=z=>[left,right].map(offset=>[avenueX(z)+offset*avenueHalf(z),jiuzhang.street.grade(z)+lift]);
      profile.width=2;
      crossSection(scene,material,start,end,1.0,2.9,profile).name=name;
    }
    avenueStrip("大学路求索溪西段",materials.asphalt,northRoad.start,northRoad.end,-1,1,0);
    for (const offset of [-.75,.71])
      avenueStrip("大学路路缘标线",materials.marking,northRoad.start,northRoad.end,offset,offset+.01,.007);
    for (let z=northRoad.start+4;z+2.7<=northRoad.end;z+=5.5)
      avenueStrip("大学路中心虚线",materials.marking,z,z+2.7,-.014,0,.006);
    for (const [x, z] of [[-72.5,-22.2],[-73.8,21.6]]) {
      const y = groundAt(x,z);
      for (const offset of [-.63,.63]) box(scene, materials.curbstone, x, y+.10, z+offset, .32,.20,.16);
      for (const offset of [-0.13, 0, 0.13]) box(scene, materials.wood, x + offset, y+.23, z, .116,.052,1.68);
    }
  }

  function buildPlazaDetails(scene, materials, library) {
    const clippedCrown=new T.SphereGeometry(1,32,20), crownPos=clippedCrown.attributes.position;
    for(let i=0;i<crownPos.count;i++) {
      // Clipped shrubs retain broad faces and rounded corners, with an uneven edge of leaves.
      const x=crownPos.getX(i),y=crownPos.getY(i),z=crownPos.getZ(i);
      const leafEdge=1+.015*Math.sin(17*x+3*z)*Math.cos(13*y-10*z);
      const clipped=n=>Math.sign(n)*Math.pow(Math.abs(n),.66)*leafEdge;
      crownPos.setXYZ(i,clipped(x),clipped(y),clipped(z));
    }
    clippedCrown.computeVertexNormals();
    const topiary = materials.hedge.clone();
    topiary.color.setHex(0x94a084);
    for(const bed of plaza.stairBeds) {
      const [x,z,w]=bed;
      const floor=library.walkHeight(z,-x+w*.5),top=library.walkHeight(z,-x-w*.5)+.28;
      const soil=plaza.buildBed(scene,materials,bed,floor,top);
      const crown=new T.Mesh(clippedCrown,topiary);
      crown.position.set(x,soil+.21,z);
      crown.scale.set(.44,.29,.46);
      crown.castShadow=crown.receiveShadow=true;scene.add(crown);
    }
    for (const z of [-6.8, 6.8]) {
      for (const x of [-23.1, -21.1, -19.1, -17.1]) {
        const soilY = library.walkHeight(2.8, -x) + 0.19;
        box(scene, materials.bridgeStone, x, soilY / 2, z, 2.0, soilY, 1.50);
        box(scene, materials.poolRim, x, soilY-.045, z, 2.0, .09, 1.56);
        box(scene, materials.soil, x, soilY+.01, z, 1.91, .025, 1.33, false);
        const crown = new T.Mesh(clippedCrown,topiary);
        crown.position.set(x,soilY+.37,z);
        crown.scale.set(.89,.48,.61);
        crown.castShadow=crown.receiveShadow=true;
        scene.add(crown);
      }
    }
  }

  function buildBanks(scene, materials, landmarks) {
    for (const sign of [-1,1]) {
      const edge = z => channel(z) + sign * halfWater(z);
      const upper = z => groundAt(edge(z)+sign*.28,z);
      const wall = z => [
        [edge(z)-sign*.25, lowWater-.30, z/2.5, 0],
        [edge(z)+sign*.28, upper(z)+.012, z/2.5, (upper(z)-lowWater+.30)/2.5]
      ];
      wall.width = 2;
      crossSection(scene,materials.riverWall,-110,southBank.seam,.6,1,wall);
      const coping = z => [[edge(z)+sign*.18,upper(z)+.018],[edge(z)+sign*.42,upper(z)+.025]];
      coping.width=2;
      crossSection(scene,materials.riverCap,-110,southBank.seam,.6,1.65,coping);
    }

    const cx=channel(0), arch=new T.Shape();
    for (let i=0;i<=38;i++) {
      const u=bridgeHalf*(i/19-1), y=deckLevel(cx+u)-.10;
      if (i===0) arch.moveTo(u,y); else arch.lineTo(u,y);
    }
    for (let i=38;i>=0;i--) {
      const u=bridgeHalf*(i/19-1);
      arch.lineTo(u,lowWater-.17+1.72*Math.max(0,1-(u/(bridgeHalf*.80))**2));
    }
    const ribs=new T.ExtrudeGeometry(arch,{depth:.27,bevelEnabled:false});
    for (const side of [-1,1]) {
      const mesh=new T.Mesh(ribs,materials.bridgeStone);
      mesh.position.set(cx,0,side*1.85-.135);
      mesh.castShadow=mesh.receiveShadow=true;
      landmarks.add(mesh);
    }
    const verts=[], uv=[], idx=[];
    for (let i=0;i<=42;i++) {
      const x=cx+bridgeHalf*(i/21-1), y=deckLevel(x);
      for (const z of [-railZ,railZ]) {verts.push(x,y,z); uv.push((x-cx)/2.2,z/2.2);}
      if (i) {const n=i*2;idx.push(n-2,n-1,n,n-1,n+1,n);}
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(verts,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const deck=new T.Mesh(g,materials.bridgeDeck);deck.name="跨溪桥面";deck.castShadow=deck.receiveShadow=true;landmarks.add(deck);
    for (const z of [-railZ,railZ]) {
      for (let i=0;i<=14;i++) {
        const x=cx+bridgeHalf*(i/7-1), y=deckLevel(x);
        beam(landmarks,materials.bridgePost,[x,y-.04,z],[x,y+.60,z],.031,1);
        if (i===14) continue;
        const next=x+bridgeHalf/7, nextY=deckLevel(next);
        for (const h of [.21,.39,.60]) beam(landmarks,materials.bridgeRail,[x,y+h,z],[next,nextY+h,z],h===.60?.035:.017,1);
        beam(landmarks,materials.bridgeStone,[x,y-.038,z],[next,nextY-.038,z],.093,1);
      }
    }
    for (const z of [-59,-34,-17,19,40,63,83]) {
      const x=upperPath(z)+1.10, y=groundAt(x,z);
      beam(scene,materials.bridgeRail,[x,y,z],[x,y+2.85,z],.044,.69);
      beam(scene,materials.bridgeRail,[x,y+2.85,z],[x-.44,y+2.96,z],.029,.79);
      box(scene,materials.lantern,x-.47,y+2.92,z,.29,.073,.14);
    }
  }

  function buildMottoStone(scene, materials, anisotropy, requestRender) {
    const {x,z}=plaza.monument;
    // 实拍中的窄框略高于石体，背后的馆舍可透过金属花纹看到。
    const displayScale = 0.7;
    const screen = materials.screen;
    const screenX = x + 0.34 * displayScale;
    const screenHalf = 2.40 * displayScale;
    const screenTop = 6.28 * displayScale;
    const frameDepth = 0.12 * displayScale;
    box(scene, screen, screenX, screenTop / 2, z - screenHalf, frameDepth, screenTop, 0.14 * displayScale);
    box(scene, screen, screenX, screenTop / 2, z + screenHalf, frameDepth, screenTop, 0.14 * displayScale);
    box(scene, screen, screenX, screenTop - 0.08 * displayScale, z, frameDepth, 0.14 * displayScale, screenHalf * 2);
    box(scene, screen, screenX, 0.12 * displayScale, z, frameDepth, 0.14 * displayScale, screenHalf * 2);
    for (const offset of [-1.18 * displayScale, 0, 1.18 * displayScale]) {
      beam(scene, screen, [screenX, 0.32 * displayScale, z + offset], [screenX, screenTop - 0.35 * displayScale, z + offset], 0.035 * displayScale, 1);
    }
    const trace=points=>points.map(([u,v])=>new T.Vector2(
      (u/336-.5)*screenHalf*2,(1-v/440)*screenTop));
    const panels=window.CampusMonumentFretwork.map(([outer,...cutouts])=>{
      const form=new T.Shape(trace(outer));
      for(const hole of cutouts) form.holes.push(new T.Path(trace(hole)));
      return form;
    });
    const cast=new T.ExtrudeGeometry(panels,{depth:.045,bevelEnabled:false,curveSegments:1});
    const ornament=new T.Mesh(cast,screen);
    ornament.name="求索石透雕屏";ornament.rotation.y=-Math.PI/2;
    ornament.position.set(screenX+.02,0,z);
    ornament.castShadow=ornament.receiveShadow=true;scene.add(ornament);

    const foot=(w,d,c)=>plaza.octagon(x-.06,z,w,d,c);
    const plinth=plaza.ring;
    plinth(scene,materials.plinth,foot(1.96,3.86,.24),plaza.waterY-.04,foot(1.96,3.86,.24),.165,false);
    plinth(scene,materials.plinth,foot(1.96,3.86,.24),.165,foot(1.56,3.52,.21),.32,true);

    // 当前场景一单位约 1.86 m。岩体缩放后约高 4.0 单位、宽 2.2
    // 单位、厚 0.9 单位，屏框高 4.4 单位，只比石体高约 10%。
    // Each level records the left and right edges of the stone as seen from the plaza.
    // The blunt base, left shoulder and broken upper-right corner follow the cover photograph.
    const profile = [
      [0.18,-0.85,0.79], [0.34,-0.93,0.86], [0.72,-0.90,0.97], [1.16,-1.06,1.03],
      [1.58,-1.16,1.04], [2.04,-1.06,0.98], [2.43,-0.88,1.01], [2.78,-0.74,0.83],
      [3.04,-0.65,0.94], [3.20,-0.52,0.87], [3.31,-0.45,0.56], [3.46,-0.46,0.67],
      [3.65,-0.32,0.43], [3.84,-0.24,0.48], [3.98,-0.05,0.28],
    ];
    const coords = [], uvs = [], faceUv = [], faces = [];
    const sides = 64;
    for (const [level, left, right] of profile) {
      const middle = (left + right) / 2, radius = (right - left) / 2;
      for (let j = 0; j <= sides; j++) {
        const angle = (j % sides) * Math.PI * 2 / sides;
        const c = Math.cos(angle), v = Math.sin(angle);
        const irregular = Math.sin(4 * angle + level * 2.4) * 0.035 + Math.cos(7 * angle - level) * 0.018;
        coords.push(Math.sign(c) * Math.pow(Math.abs(c), 0.59) * (0.52 * Math.min(1,radius + .22) + irregular) - .11,
          level + irregular * 0.52, middle + radius * Math.sign(v) * Math.pow(Math.abs(v), 0.79));
        uvs.push(j / sides, level / 4);
        faceUv.push(.5 + .5*Math.sign(v)*Math.pow(Math.abs(v),.79), (level-.18)/3.80);
        if (j > 0 && coords.length / 3 > sides + 1) {
          const d = coords.length / 3 - 1, a = d - sides - 2;
          faces.push(a, d - 1, d, a, d, a + 1);
        }
      }
    }
    const last = coords.length / 3 - sides - 1;
    for (let j = 1; j < sides - 1; j++) faces.push(last, last + j + 1, last + j);
    const rock = new T.BufferGeometry();
    rock.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    rock.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
    rock.setAttribute("frontUV",new T.Float32BufferAttribute(faceUv,2));
    rock.setIndex(faces);
    rock.computeVertexNormals();
    const rockMaterial = new T.MeshStandardMaterial({
      color: 0xcfc9c6,
      bumpScale: 0.008,
      roughness: 0.93,
      metalness: 0.01,
      flatShading: false,
    });
    window.loadCampusAsset("src/rock-texture.js").then(() => {
      return new T.TextureLoader().loadAsync(window.CTGU_ROCK_TEXTURES.diffuse);
    }).then(rockDiffuse => {
      rockDiffuse.wrapS = rockDiffuse.wrapT = T.RepeatWrapping;
      rockDiffuse.repeat.set(1.14, 1.08);
      rockDiffuse.anisotropy = anisotropy;
      rockDiffuse.encoding = T.sRGBEncoding;
      rockMaterial.map = rockMaterial.bumpMap = rockDiffuse;
      rockMaterial.needsUpdate = true;
      requestRender?.();
    }).catch(() => {
      // The stone's base material remains visible if the scan cannot load.
    });
    rockMaterial.onBeforeCompile = shader => {
      shader.uniforms.monumentFace={value:window.CampusPlazaPaving.maps.monumentFace};
      shader.vertexShader="attribute vec2 frontUV; varying vec2 vFaceUV; varying float vFront;\n"+
        shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nvFaceUV=frontUV; vFront=smoothstep(.20,.82,-normal.x);");
      shader.fragmentShader="uniform sampler2D monumentFace; varying vec2 vFaceUV; varying float vFront;\n"+
        shader.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          vec3 faceColor=texture2D(monumentFace,vFaceUV).rgb;
          diffuseColor.rgb=mix(diffuseColor.rgb,faceColor*.88,vFront*.94);`);
    };
    const rockMesh = new T.Mesh(rock, rockMaterial);
    rockMesh.name = "求索石";
    rockMesh.position.set(x, 0, z);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    scene.add(rockMesh);

    rockMesh.updateMatrixWorld(true);
    const ray = new T.Raycaster();
    // Four small square signature plates below and to the left of the motto read 欧阳中石.
    const plaques = [["求", 2.62, 0.02, 0.51], ["索", 1.74, -0.04, 0.55],
      ...[..."欧阳中石"].map((glyph, i) => [glyph, 1.35 - i * 0.208, -0.46, 0.157])];
    const photoKey={"求":"qiu","索":"suo","欧":"ou","阳":"yang","中":"zhong","石":"shi"};
    for (const [glyph, y, offset, size] of plaques) {
      ray.set(new T.Vector3(x - 3, y, z + offset), new T.Vector3(1, 0, 0));
      const contact = ray.intersectObject(rockMesh)[0];
      if (!contact) continue;
      const depth = size * 0.10;
      // The inset square plates follow the local tilt of the rock face.
      const mount = new T.Group();
      mount.position.copy(contact.point);
      mount.lookAt(contact.point.clone().add(contact.face.normal));
      const edge = new T.Mesh(new T.BoxGeometry(size, size, depth), materials.plaque);
      edge.castShadow = edge.receiveShadow = true;
      mount.add(edge);
      const plaque = new T.Mesh(new T.PlaneGeometry(size * .97, size * .97), new T.MeshStandardMaterial({
        map: window.CampusPlazaPaving.maps[photoKey[glyph]], roughness: 0.77, metalness: 0.12,
      }));
      plaque.position.z = depth * 0.52;
      mount.add(plaque);
      scene.add(mount);
    }
  }

  function hedgeMaterial(anisotropy) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const rng = makeRandom(1984);
    ctx.fillStyle = "#263923";
    ctx.fillRect(0, 0, 256, 256);
    const colors = ["#354a25", "#4c6030", "#536533", "#485929", "#617541", "#637c46"];
    for (let i = 0; i < 9200; i++) {
      const x = rng() * 268 - 6;
      const y = rng() * 268 - 6;
      const angle = rng() * Math.PI * 2;
      const length = 2.2 + rng() * 4.4;
      ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
      ctx.beginPath();
      ctx.ellipse(x, y, length, length * 0.43, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(178,181,106,0.28)";
      ctx.lineWidth = 0.57;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
    const map = texture(canvas, anisotropy);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(3, 1.3);
    return new T.MeshStandardMaterial({ map, roughness: 0.96, bumpMap: map, bumpScale: 0.018 });
  }

  function buildPlazaShrubs(scene, material, rng) {
    // Trimmed planting on either side of the central walk, with a slightly uneven leaf edge.
    const shape = new T.SphereGeometry(1, 22, 12);
    const pos = shape.attributes.position;
    const colors = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const irregularity = 1 + 0.039 * Math.sin(x * 17 + y * 9) * Math.cos(z * 12 - y * 5);
      pos.setXYZ(i, x * irregularity, y * irregularity, z * irregularity);
      const shade = 0.49 + 0.51 * T.MathUtils.smoothstep(y, -0.55, 0.85);
      colors.push(shade, shade, shade);
    }
    shape.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    shape.computeVertexNormals();
    const foliage = material.clone();
    foliage.vertexColors = true;
    const centres=plaza.beds.flatMap(([x,z,w,d])=>w<2?[[x,z,.36]]:[
      [x-w*.30,z,.41],[x+w*.30,z,.41],
    ]);
    const shrubs = new T.InstancedMesh(shape, foliage, centres.length);
    const transform = new T.Object3D();
    const tint = new T.Color();
    for (const [i,[x,z,radius]] of centres.entries()) {
      transform.position.set(x,.28,z);
      transform.scale.set(radius,.15+rng()*.08,radius*.86);
      transform.rotation.y = rng() * 2.4;
      transform.updateMatrix();
      shrubs.setMatrixAt(i, transform.matrix);
      tint.setRGB(.80+rng()*.22,.87+rng()*.16,.68+rng()*.16);
      shrubs.setColorAt(i, tint);
    }
    shrubs.castShadow = shrubs.receiveShadow = true;
    scene.add(shrubs);
  }

  function buildPlazaPalms(scene, materials) {
    const palms=[[-30.2,.18,-9,1.22,1.30],[-30.2,.18,10,1.22,1.22],
      [-40,.05,18,2.82,1.61],[-40,.05,-18,2.74,1.64]];
    for(const [x,z,w] of plaza.beds)if(w>=2)palms.push([x,.17,z,.88,1.15]);
    plantFeatherPalms(scene,palms,materials.palmTrunk,materials.palmLeaf);
  }

  function buildContext(scene, materials) {
    const batches = new Map();
    const origin = new T.Object3D();
    const piece = new T.Object3D();
    const add = (material, x, y, z, w, h, d) => {
      piece.position.set(x, y, z);
      piece.scale.set(w, h, d);
      piece.updateMatrix();
      if (!batches.has(material)) batches.set(material, []);
      batches.get(material).push(piece.matrix.clone().premultiply(origin.matrix));
    };
    const mask = ({x,y}) => (Math.hypot((x-825)*.89,y-557)<135 && (y<508 || y>595 || x<758 || x>918)) ||
      (Math.abs(x-718)<73 && y>677 && y<792) || (x>886 && x<933 && y>710 && y<743);
    for (const b of window.CAMPUS.buildings.filter(mask)) {
      if (window.CampusWalkNeighbors.ids.has(b.id) || window.CampusXinyuanWalk.ids.has(b.id)) continue;
      const x = b.x - 867;
      const z = b.y - 557;
      const floor = groundAt(x, z);
      const h = b.h * 0.77;
      const angle = -T.MathUtils.degToRad(b.angle || 0);
      origin.position.set(x, floor, z);
      origin.rotation.y = angle;
      origin.updateMatrix();
      add(materials.contextWall, 0, h / 2, 0, b.w, h, b.d);
      add(materials.contextRoof, 0, h + 0.21, 0, b.w + 0.36, 0.43, b.d + 0.45);
      const trim = materials.contextTrim || materials.contextWall;
      for (const sign of [-1, 1]) {
        add(trim, 0, h + 0.45, sign * (b.d / 2 + 0.27), b.w + 0.48, 0.08, 0.12);
        add(trim, sign * (b.w / 2 + 0.27), h + 0.45, 0, 0.12, 0.08, b.d + 0.48);
      }
      for (let level = 1.35; level < h - 0.64; level += 1.82) {
        for (const sign of [-1, 1]) {
          const frontSpan = Math.max(2.8, b.w * 0.82);
          const frontCount = Math.max(2, Math.min(10, Math.floor(frontSpan / 5.4)));
          const frontGap = Math.min(0.74, frontSpan / (frontCount * 4.4));
          const frontWidth = (frontSpan - frontGap * (frontCount - 1)) / frontCount;
          for (let index = 0; index < frontCount; index++) {
            const localX = -frontSpan / 2 + frontWidth / 2 + index * (frontWidth + frontGap);
            add(materials.contextWindows, localX, level, sign * (b.d / 2 + 0.028), frontWidth, 0.70, 0.052);
          }

          const sideSpan = Math.max(2.6, b.d * 0.76);
          const sideCount = Math.max(2, Math.min(6, Math.floor(sideSpan / 5.6)));
          const sideGap = Math.min(0.68, sideSpan / (sideCount * 4.2));
          const sideWidth = (sideSpan - sideGap * (sideCount - 1)) / sideCount;
          for (let index = 0; index < sideCount; index++) {
            const localZ = -sideSpan / 2 + sideWidth / 2 + index * (sideWidth + sideGap);
            add(materials.contextWindows, sign * (b.w / 2 + 0.028), level, localZ, 0.052, 0.70, sideWidth);
          }

          // 窄层间线脚用来收住窗带，突出楼层节奏并产生细小自遮蔽。
          add(trim, 0, level - 0.43, sign * (b.d / 2 + 0.056), b.w * 0.88, 0.065, 0.07);
          add(trim, sign * (b.w / 2 + 0.056), level - 0.43, 0, 0.07, 0.065, b.d * 0.80);
        }
      }
    }
    const cube = new T.BoxGeometry(1, 1, 1);
    for (const [material, matrices] of batches) {
      const mesh = new T.InstancedMesh(cube, material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  const worldVertex = `
    varying vec3 vWorld;
    void main() {
      vec4 p = modelMatrix * vec4(position, 1.0);
      vWorld = p.xyz;
      gl_Position = projectionMatrix * viewMatrix * p;
    }
  `;
  const noiseGLSL = `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
    }
  `;

  function reflectWater(mesh, uniforms, level = lowWater, visibleFrom = camera => camera.position.x < -71, nearby = visibleFrom) {
    const mirror = new T.PerspectiveCamera();
    const target = new T.WebGLRenderTarget(384, 216, { depthBuffer: true });
    const resolution = new T.Vector2();
    const plane = new T.Plane(new T.Vector3(0, 1, 0), -level);
    const eyePlane = new T.Plane();
    const clip = new T.Vector4();
    const corner = new T.Vector4();
    const direction = new T.Vector3();
    const lastCamera = new T.Matrix4();
    const lastProjection = new T.Matrix4();
    let captured = false, lastEnvironment, capturedAt=-Infinity;
    uniforms.reflection.value = target.texture;
    const seesReflection=camera=>!camera.userData.softwareWalk &&
      (camera.userData.smoothWalk?nearby:visibleFrom)(camera) && camera.position.y>level;
    mesh.userData.walkReflection = seesReflection;

    mesh.onBeforeRender = (renderer, scene, camera) => {
      if(renderer.getRenderTarget())return;
      const smooth=camera.userData.smoothWalk;
      uniforms.reflectivity.value = Number(seesReflection(camera));
      if (!uniforms.reflectivity.value) return;
      renderer.getDrawingBufferSize(resolution);
      resolution.multiplyScalar(smooth?Math.min(.38,420/resolution.x,336/resolution.y):
        Math.min(.60,768/resolution.x,720/resolution.y)).floor();
      const resized = target.width !== resolution.x || target.height !== resolution.y;
      const now=performance.now();
      if(!resized && captured && lastEnvironment===scene.environment && lastProjection.equals(camera.projectionMatrix)){
        if(lastCamera.equals(camera.matrixWorld))return;
        if(smooth && now-capturedAt<135){
          const a=lastCamera.elements,b=camera.matrixWorld.elements;
          const sameDirection=a[8]*b[8]+a[9]*b[9]+a[10]*b[10]>.985;
          if(sameDirection && (a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2<4)return;
        }
      }
      if (resized) target.setSize(resolution.x,resolution.y);
      captured = true;
      capturedAt=now;
      lastEnvironment = scene.environment;
      lastCamera.copy(camera.matrixWorld);
      lastProjection.copy(camera.projectionMatrix);
      mirror.position.copy(camera.position);
      mirror.position.y = 2 * level - mirror.position.y;
      camera.getWorldDirection(direction);
      direction.y *= -1;
      mirror.up.setFromMatrixColumn(camera.matrixWorld, 1);
      mirror.up.y *= -1;
      mirror.lookAt(direction.add(mirror.position));
      mirror.far = smooth?Math.min(150,camera.far):camera.far;
      mirror.updateMatrixWorld();
      const projection = mirror.projectionMatrix.copy(camera.projectionMatrix);
      if(mirror.far!==camera.far) {
        const near=camera.near,far=mirror.far;
        projection.elements[10]=-(far+near)/(far-near);
        projection.elements[14]=-2*far*near/(far-near);
      }
      uniforms.reflectionMatrix.value.set(0.5,0,0,0.5, 0,0.5,0,0.5, 0,0,0.5,0.5, 0,0,0,1)
        .multiply(projection).multiply(mirror.matrixWorldInverse);

      // Clip geometry below the reflective plane in the reflected camera.
      eyePlane.copy(plane).applyMatrix4(mirror.matrixWorldInverse);
      clip.set(eyePlane.normal.x, eyePlane.normal.y, eyePlane.normal.z, eyePlane.constant);
      const m = projection.elements;
      corner.set((Math.sign(clip.x) + m[8]) / m[0], (Math.sign(clip.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
      clip.multiplyScalar(2 / clip.dot(corner));
      [m[2], m[6], m[10], m[14]] = [clip.x, clip.y, clip.z + 0.999, clip.w];
      const previousTarget = renderer.getRenderTarget();
      mesh.visible = false;
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, mirror);
      } finally {
        renderer.setRenderTarget(previousTarget);
        mesh.visible = true;
      }
    };
  }

  function waterMaterial({reflectionWeight=1,rippleStrength=1}={}) {
    const uniforms = {
      seconds: { value: 0 }, reflection: { value: null }, reflectivity: { value: 0 },
      reflectionMatrix: { value: new T.Matrix4() },
      reflectionWeight: { value: reflectionWeight }, rippleStrength: { value: rippleStrength },
    };
    return new T.ShaderMaterial({
      side: T.DoubleSide, uniforms, vertexShader: worldVertex,
      fragmentShader: `
        varying vec3 vWorld;
        uniform float seconds;
        uniform float reflectivity;
        uniform float reflectionWeight, rippleStrength;
        uniform sampler2D reflection;
        uniform mat4 reflectionMatrix;
        ${noiseGLSL}
        void main() {
          vec3 ray = normalize(cameraPosition-vWorld);
          vec2 point = vWorld.xz;
          float broad = noise(point*vec2(.49,1.7)+vec2(0.,seconds*.033));
          float ripple = sin(point.y*9.3+point.x*2.2-seconds*.92+broad*4.)*.48
                        +sin(point.y*5.8-point.x*3.8+seconds*.66)*.35
                        +sin(point.y*17.0+point.x*7.0+seconds*.53)*.17;
          float fresnel = pow(1.-abs(ray.y),3.0);
          vec3 base = mix(vec3(.026,.052,.041),vec3(.081,.104,.068),broad);
          base = mix(base,vec3(.21,.27,.24),fresnel*.21);
          if (reflectivity > 0.) {
            vec4 view = reflectionMatrix*vec4(vWorld,1.);
            vec2 uv = view.xy/view.w + vec2(ripple,-ripple)*vec2(.0021,.0043)*rippleStrength;
            vec3 mirrored = texture2D(reflection,clamp(uv,vec2(.002),vec2(.998))).rgb;
            base = mix(base,mirrored*vec3(.81,.86,.78),(.45+.44*fresnel)*reflectivity*reflectionWeight);
          }
          float glint = smoothstep(.68,.96,ripple)*smoothstep(.42,.75,broad)*(.023+.04*fresnel);
          gl_FragColor = vec4(base+glint,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }
      `,
    });
  }

  function buildAtmosphere(scene, skyMap) {
    const sky=addSky(scene,skyMap,false,window.CampusNorthGate.surfaceMaps().sky);
    const water=waterMaterial();
    const flow = (z) => [[channel(z) - halfWater(z) - 0.25, lowWater], [channel(z) + halfWater(z) + 0.25, lowWater]];
    flow.width = 2;
    const surface = crossSection(scene, water, -108, southBank.seam, 0.48, 1, flow);
    surface.geometry=southBank.addWater(surface.geometry,lowWater);
    surface.name="求索溪连接水面";
    const seenFrom=({position:{x,z}})=>x< -71 || (x<74 && z>210);
    const nearShore=camera=>{
      const {x,z}=camera.position;
      return seenFrom(camera) && (z<southBank.seam?
        Math.abs(x-channel(z))<halfWater(z)+13:Math.abs(southBank.waterDistance(x,z,13))<13);
    };
    reflectWater(surface,water.uniforms,lowWater,seenFrom,nearShore);
    return {animate(seconds){water.uniforms.seconds.value=seconds;},setSpring(spring){
      const m=sky.material;
      m.uniforms.clearDay.value=Number(spring);
      m.uniforms.heading.value=spring?window.CampusNorthApproach.connection.bearing:0;
      if(m.toneMapped===spring){m.toneMapped=!spring;m.needsUpdate=true;}
    }};
  }

  function* build(scene, renderer, requestRender, maps, camera) {
    const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const matte = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: 0.89, ...extra });
    const materials = {
      grass: matte(0xd6ddb0, { map: maps.lawn, side: T.DoubleSide }),
      stone: matte(0xfff9ee, { map: maps.slabs, side: T.DoubleSide }),
      brick: matte(0xfff6e2, { map: maps.quay, bumpMap: maps.quay, bumpScale: .023, side: T.DoubleSide }),
      riverWall: matte(0xd1cdbb, { map: maps.wall, bumpMap: maps.wall, bumpScale: .085, side: T.DoubleSide }),
      riverCap: matte(0xe6deca, { map: maps.slabs, side:T.DoubleSide }),
      bridgeStone: matte(0xa19d8c),
      poolRim: matte(0xd8d7ce,{side:T.DoubleSide}), basinWall: matte(0xa7aaa6,{side:T.DoubleSide}),
      basin: matte(0x365749,{roughness:.23,metalness:.24,envMapIntensity:.44}),
      plinth: matte(0x65747d,{roughness:.76}),
      courtPavement: plaza.granitePaving(false),
      bridgeDeck: plaza.granitePaving(true),
      asphalt: matte(0xd0d2cf, { map: asphaltTexture(anisotropy) }),
      curbstone: matte(0xe6dfd1, { map: maps.slabs }),
      bridgeRail: matte(0xa2b1a8, { metalness: 0.36, roughness:.43 }),
      bridgePost: matte(0x778f73, { metalness: 0.25, roughness:.56 }),
      screen: matte(0x1d2422, { roughness: 0.7, metalness: 0.46 }),
      plaque: matte(0x111715, { roughness: 0.56, metalness: 0.22 }),
      hedge: hedgeMaterial(anisotropy),
      marking: matte(0xc0c3b4),
      bark: matte(0xfff4df, { name:"树皮", map:maps.bark, bumpMap:maps.bark, bumpScale:.038 }),
      soil: matte(0x696149),
      wood: matte(0x786051),
      palmTrunk: matte(0x756853),
      palmLeaf: matte(0x4f6638),
      lantern: matte(0xece6ca),
      contextWall: matte(0xd6d2c4),
      contextRoof: matte(0x68736e),
      contextTrim: matte(0xb2b2a7),
      contextWindows: matte(0x3f5b64, { roughness: 0.48, metalness: 0.22 }),
    };
    materials.quayPavers=eastQuay.paving(materials.brick,maps.slabs);
    materials.quayLip=eastQuay.paving(materials.riverCap,maps.slabs,true);
    materials.riverWall.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 vWall;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvWall=position;");
      s.fragmentShader="varying vec3 vWall;\n"+s.fragmentShader.replace("#include <map_fragment>",`
        #include <map_fragment>
        float waterMark=-.65+.044*sin(vWall.z*3.1)+.022*sin(vWall.z*8.7);
        float wet=(1.-smoothstep(waterMark-.12,waterMark+.09,vWall.y))*smoothstep(39.,50.,vWall.z);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.59,.46),wet);`);
    };
    const litterAmount={value:1};
    materials.grass.onBeforeCompile = s => {
      s.uniforms.litterAmount=litterAmount;
      s.uniforms.leafFloor = { value: maps.leafFloor };
      s.vertexShader = "attribute float litterCover; varying float vLitter; varying vec2 vGrassPos;\n" +
        s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLitter = litterCover; vGrassPos=position.xz;");
      s.fragmentShader = "uniform sampler2D leafFloor; uniform float litterAmount; varying float vLitter; varying vec2 vGrassPos;\n" +
        s.fragmentShader.replace("#include <map_fragment>", `
          #include <map_fragment>
          float mottling = sin(vUv.x * 1.48 + cos(vUv.y * 1.3)) * cos(vUv.y * 1.88);
          vec3 fall = texture2D(leafFloor, vUv * 1.72).rgb * vec3(1.60, .94, .39);
          diffuseColor.rgb = mix(diffuseColor.rgb * (.96 + .07*mottling), fall,
            clamp(vLitter * litterAmount * (.88 + .19*mottling), 0., .96));
          float spring=(1.-litterAmount)*smoothstep(41.,48.,vGrassPos.y)*smoothstep(-96.,-89.,vGrassPos.x)*
            (1.-smoothstep(-79.,-69.,vGrassPos.x));
          float turf=dot(diffuseColor.rgb,vec3(.25,.60,.15));
          diffuseColor.rgb=mix(diffuseColor.rgb,turf*vec3(.51,.78,.32)*(.95+.16*mottling),spring);
          float bend=smoothstep(189.,215.,vGrassPos.y)*(1.-smoothstep(315.,351.,vGrassPos.y))*
            smoothstep(-112.,-100.,vGrassPos.x)*(1.-smoothstep(118.,151.,vGrassPos.x));
          float shade=1.+.086*sin(vGrassPos.x*1.33+cos(vGrassPos.y*.89))+.078*sin(vGrassPos.y*.54-vGrassPos.x*.34);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.64,.85,.64)*shade,bend);`);
    };
    const landmarks=new T.Group();
    landmarks.name="求索广场轴线与拱桥";
    yield;
    const {plazaStadiumClearance}=window.CampusNorthApproach.connection;
    const cover = yield* window.CampusWalkPlanting.buildInFrames(scene,materials,{ groundAt, channel, halfWater, quayOffset, beam, texture, makeRandom, landmarks, southWalk, eastQuay, jiuzhang, bio, humanities, shuttle, plazaStadiumClearance });
    for (const [key,amount] of [["grass",1],["brick",.52],["quayPavers",.38],["quayLip",.22],["stone",.17],["courtPavement",.14],["bridgeDeck",.20],["asphalt",.12],["riverCap",.5]]) {
      const material = materials[key], previous = material.onBeforeCompile;
      material.onBeforeCompile = s => {
        previous.call(material,s);
        s.uniforms.canopyField = { value:cover.field };
        s.uniforms.fallenLeaves = { value:cover.leaves };
        s.uniforms.leafDensity = { value:amount };
        s.uniforms.canopyLitter = litterAmount;
        s.vertexShader = "varying vec2 walkingXZ;\n" + s.vertexShader.replace("#include <worldpos_vertex>", `
          #include <worldpos_vertex>
          vec4 groundPoint = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            groundPoint = instanceMatrix * groundPoint;
          #endif
          walkingXZ = ${key==="courtPavement" || key==="bridgeDeck" ? "groundPoint.xz" : "(modelMatrix * groundPoint).xz"};`);
        s.fragmentShader = "varying vec2 walkingXZ; uniform sampler2D canopyField,fallenLeaves; uniform float leafDensity,canopyLitter;\n" +
          s.fragmentShader.replace("#include <color_fragment>", `
            #include <color_fragment>
            vec2 cover = texture2D(canopyField,(walkingXZ+vec2(194.,120.))/vec2(336.,256.)).rg;
            vec4 leaves = texture2D(fallenLeaves,walkingXZ/1.42);
            diffuseColor.rgb = mix(diffuseColor.rgb, leaves.rgb, leaves.a*cover.g*leafDensity*canopyLitter) * cover.r;`);
      };
      material.customProgramCacheKey = () => "bank-cover-"+key;
    }
    yield;
    const woodLod=[];
    finishBeams(scene,woodLod);
    const atmosphere=buildAtmosphere(scene,maps.sky);
    let library,bioGroup,queue=[];
    const junction=jiuzhang.street.junction,ready=new Set(),jobs=new Map(),terrainLod=[];
    const nextFrame=Symbol();
    const terrainStart=southBank.terrainStart,terrainEnd=junction.sceneryEnd+3;
    const rows=Math.ceil((terrainEnd-terrainStart)/.49),rowsPerBand=28;
    const bands=Array.from({length:Math.ceil(rows/rowsPerBand)},(_,i)=>{
      const first=i*rowsPerBand,last=Math.min(first+rowsPerBand,rows);
      return {name:"lowerTerrain"+i,first,last,centre:T.MathUtils.lerp(terrainStart,terrainEnd,(first+last)*.5/rows)};
    });
    const areaLabels={upperTerrain:"溪岸地形",plaza:"求索广场与图书馆",stadium:"中心体育场",avenue:"大学路沿线",context:"周边建筑",
      lowerCreek:"求索溪南段",humanities:"文科楼群与云深路",bio:"生材楼前场",bioInterior:"校史馆",
      south:"校园南段",city:"大学路与西陵二路",xinyuan:"欣苑公寓与院路"};
    const areas={
      upperTerrain:()=>buildTerrain(scene,materials,-117,terrainStart),
      *plaza(group){
        library=window.CampusWalkBuildings.buildLibrary(new T.Group(),{walkable:true});
        group.add(library,landmarks);
        yield;
        buildPlazaGround(group,materials,landmarks);
        yield;
        southWalk.build(group,materials);
        eastQuay.build(group,materials,beam);
        yield;
        buildPlazaDetails(landmarks,materials,library);
        buildBanks(group,materials,landmarks);
        buildMottoStone(landmarks,materials,anisotropy,requestRender);
        yield;
        buildPlazaShrubs(landmarks,materials.hedge,makeRandom(418));
        buildPlazaPalms(landmarks,materials);
        window.CampusWalkNeighbors.build(group,groundAt);
      },
      *stadium(group){group.add(window.CampusNorthApproach.plazaStadium(maps));},
      *avenue(group){
        jiuzhang.build(group,materials,crossSection);
        yield;
        window.CampusWalkNeighbors.buildAvenue(group,groundAt);
      },
      *context(group){buildContext(group,materials);},
      *xinyuan(group){yield* xinyuan.build(group,materials,groundAt);},
      *lowerCreek(group){
        const street=new T.Group();
        junction.build(street,materials,window.CampusNorthGate.surfaceMaps());
        yield;
        const shore=new T.Group();
        yield* southBank.build(shore,materials,groundAt,lowWater);
        group.add(street,shore);
      },
      *humanities(group){
        yield* humanities.build(group,materials,groundAt,shuttle.cut);
        yield;
        junction.build(group,materials,window.CampusNorthGate.surfaceMaps(),true);
        yield;
        shuttle.build(group,materials,groundAt);
      },
      *bio(group){bioGroup=yield* window.CampusBioForecourt.build(group,materials,bio);},
      *bioInterior(group){yield* bio.museum.build(group,requestRender);},
      *south(group){yield* window.CampusSouthApproach.build(group,materials,southApproach);},
      *city(group){yield* xiling.build(group,materials);},
    };
    for(const band of bands)areas[band.name]=()=>buildTerrain(scene,materials,terrainStart,terrainEnd,band,terrainLod);

    function* buildArea(name) {
      if(name==="upperTerrain" || name.startsWith("lowerTerrain")) {
        yield* areas[name]();
        return;
      }
      const group=new T.Group();
      yield* areas[name](group);
      finishBeams(group,woodLod);
      finishBeams(landmarks,woodLod);
      const parent=name==="bioInterior"?bioGroup:scene;
      if(yield nextFrame) yield* window.CampusWalkScenery.attachInBatches({
        group,scene,parent,renderer,camera,requestRender,nextFrame,extra:[cover.courtyardWood],
      });
      parent.add(...group.children.slice());
      group.removeFromParent();
    }

    function advance(name,streaming=false) {
      if(ready.has(name))return true;
      let job=jobs.get(name);
      if(!job){job=buildArea(name);jobs.set(name,job);}
      const step=job.next(streaming);
      if(!step.done)return step.value;
      jobs.delete(name);
      ready.add(name);
      finishBeams(scene,woodLod);finishBeams(landmarks,woodLod);
      requestRender(!name.startsWith("lowerTerrain") && name!=="upperTerrain");
      return true;
    }
    function needed(x,z) {
      const offset=junction.offset(x,z);
      const nearUpperRoad=x>52 && z<230 && offset>junction.seam-10;
      const atPlaza=z<144 && x<50,atAvenue=z>91 && z<365 && x<18;
      const {door}=window.CampusBioForecourt;
      const nearMuseum=(Math.abs(x-door.x)<10 && Math.abs(z-door.z)<10) || bio.museum.contains(x,z);
      const nearXinyuan=(x< -145 && z>81 && z<226) || (x< -100 && z>123 && z<146);
      return [
        z<terrainStart+9 && "upperTerrain",
        ...(z>terrainStart-9 && z<375?bands.filter(b=>Math.abs(z-b.centre)<19).map(b=>b.name):[]),
        atPlaza && "plaza",
        x< -58 && z<58 && "stadium",
        atAvenue && "avenue",
        (atPlaza || atAvenue) && "context",
        nearXinyuan && "xinyuan",
        z>174 && z<363 && x> -175 && offset<junction.seam+7 && "lowerCreek",
        ((x>17 && z<93) || nearUpperRoad || shuttle.region(x,z)==="bio-shuttle-stop") && "humanities",
        ((x>27 && z>199 && z<295) || nearMuseum) && "bio",
        nearMuseum && "bioInterior",
        z>=265 && "south",
        z>=564 && "city",
      ].filter(Boolean);
    }
    return {animate:atmosphere.animate,landmarks,get library(){return library;},
      prepareAt(x,z){
        for(const name of needed(x,z)){
          while(advance(name)!==true) {}
        }
      },
      readyAt(x,z){return needed(x,z).every(name=>ready.has(name));},
      *prepareAtInFrames(x,z,streaming=true){
        let end=performance.now()+7;
        for(const name of needed(x,z)){
          let step;
          do {
            step=advance(name,streaming);
            if(step===nextFrame || performance.now()>=end) {
              yield;
              end=performance.now()+7;
            }
          } while(step!==true);
        }
      },
      prepareAhead(x,z,dx,dz){
        const requested=new Set();
        for(const distance of [0,12,24,36])
          for(const name of needed(x+dx*distance,z+dz*distance))requested.add(name);
        queue=[...requested].filter(name=>!ready.has(name));
      },
      prioritize(x,z){queue=[...new Set([...needed(x,z),...queue])].filter(name=>!ready.has(name));},
      get nextArea(){return areaLabels[queue[0]] ?? "前方溪岸";},
      get hasPending(){return queue.length>0;},
      stopStreaming(){queue=[];},
      advanceStreaming(budget){
        const end=performance.now()+budget;
        while(queue.length){
          const result=advance(queue[0],true);
          if(result===true)queue.shift();
          if(result===nextFrame || performance.now()>=end)break;
        }
      },
      updateDetail(x,z,smooth,software){
        cover.updateDetail(x,z,smooth,software);
        for(const {mesh,count,thinned} of woodLod){
          const far=smooth && (software || window.CampusWalkPlanting.distantTile(mesh.geometry.boundingSphere,x,z,mesh.count!==count));
          mesh.count=far?thinned:count;mesh.castShadow=!far;
        }
        for(const {geometry,fine,coarse,centre} of terrainLod){
          const limit=geometry.index===coarse?41:48;
          const next=smooth && Math.abs(z-centre)>limit?coarse:fine;
          if(geometry.index!==next)geometry.setIndex(next);
        }
      },
      setAvenueSeason(spring,blossoms) {
      atmosphere.setSpring(spring);cover.setSpring(spring);litterAmount.value=spring?.16:1;
      cover.setBlossoms(blossoms);
    } };
  }

  window.CampusWalkLandscape = {build,canWalk,walkHeight,quayPath,upperPath,eastQuay,jiuzhang,xinyuan,bio,southApproach,humanities,shuttle,westVerge,waterMaterial,reflectWater};
})();
