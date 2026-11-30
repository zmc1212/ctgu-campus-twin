// Footprint and stone courses share the same axes in both connected walk scenes.
(() => {
  const T = window.THREE;
  const {maps,load}=window.CampusWalkScenery.textureSet(map=>{
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 4;
  });
  function loadMaterials() {
    return window.CampusSceneAssets.load("plaza").then(()=>load(window.CampusPlazaSamples));
  }

  const west = -77.9, courtEnd = -29.85, courtY = .040, waterY = -.105;
  const road = {west:-68.8, east:-65.5, y:.032};
  const monument = {x:-39.8, z:.7, width:6.85, depth:6.68};
  const approachWidth = x=>2.05+1.60*T.MathUtils.smoothstep(x,west,-70);
  const approachY = x=>road.y+(.085-road.y)*(1-T.MathUtils.smoothstep(x,west,road.west));
  const neck = 4.92;
  // The aerial registers the plaza to the creekside road, the stone, and the stair apron.
  const northTerrace = [[-53.1,-neck],[-50.46,-neck],[-50.46,-5.85],[-48.85,-5.85],
    [-48.85,-6.49],[-45.58,-9.48],[-45.58,-10.32],[-42.21,-10.32],
    [-42.21,-11.26],[-35.44,-11.26],[-35.44,-10.28],[-32.40,-10.28]];
  const reflect = outline=>outline.map(([x,z])=>[x,-z]);
  const side = [[road.east,-neck],...northTerrace,[courtEnd,-10.28]];
  const court = [...side,...reflect(side).reverse()];
  const outer = [[-53.1,-neck],[-51.62,-7.91],[-49.12,-10.83],[-46.36,-12.82],
    [-42.85,-14.24],[-38.70,-14.68],[-35.06,-14.24],[-32.40,-12.95]];
  const northEdge = new T.CatmullRomCurve3(outer.map(([x,z])=>new T.Vector3(x,0,z)),false,"centripetal")
    .getSpacedPoints(48).map(({x,z})=>[x,z]);
  const northPond = [...northTerrace,...northEdge.slice(1).reverse()];
  const outerCoping = northEdge.map(([x,z],i)=>{
    const [a,b]=northEdge[Math.max(0,i-1)],[u,v]=northEdge[Math.min(northEdge.length-1,i+1)];
    const width=.66/Math.hypot(u-a,v-b);
    return [x+(v-b)*width,z-(u-a)*width];
  });
  const outsideWalk = [...northEdge,...outerCoping.slice().reverse()];
  const outsideWalks = [outsideWalk,reflect(outsideWalk)];
  const centreOutline = octagon(monument.x,monument.z,monument.width,monument.depth,.20);
  const centreWater = octagon(monument.x,monument.z,monument.width-.72,monument.depth-.72,.15);
  const ponds = [centreOutline,northPond,reflect(northPond)];
  const beds = [
    [-61.45,0,3.12,1.52],[-56.88,0,3.00,1.52],[-52.05,0,3.31,1.64],
    ...[-1,1].flatMap(side=>[-41.03,-39.19,-37.36].map(x=>[x,side*10.44,.90,.92])),
  ];
  const stairBeds = [-1,1].map(side=>[-29.22,side*8.34,1.17,1.24]);
  const obstacles = [...beds,...stairBeds];
  const zebra = Array.from({length:6},(_,i)=>[-68.59+i*.52,-68.36+i*.52,-1.69,1.72]);

  function inside(loop,x,z) {
    let hit=false;
    for(let i=0,j=loop.length-1;i<loop.length;j=i++) {
      const [a,b]=loop[i],[u,v]=loop[j];
      if((b>z)!==(v>z) && x<(u-a)*(z-b)/(v-b)+a)hit=!hit;
    }
    return hit;
  }
  function inPond(x,z) {
    return x> -53.2 && x< -32.3 && Math.abs(z)<15.1 && ponds.some(loop=>inside(loop,x,z));
  }
  function height(x,z) {
    if(Math.abs(z)>15.65)return null;
    if(x>=west && x<road.west && Math.abs(z)<=approachWidth(x))return approachY(x);
    if(x>=road.west && x<road.east && Math.abs(z)<=neck)return road.y;
    if(x>=road.east && x<=courtEnd && inside(court,x,z) && !inside(centreOutline,x,z))return courtY;
    if(x> -54.0 && x< -31.7 && Math.abs(z)>neck-.15 && outsideWalks.some(loop=>inside(loop,x,z)))return .062;
    return null;
  }

  function granitePaving(bridge) {
    const material = new T.MeshStandardMaterial({color: 0xffffff, roughness: .90});
    material.name = bridge ? "桥面横铺条石" : "求索广场灰石板与浅色框带";
    material.onBeforeCompile = shader => {
      shader.vertexShader = "varying vec2 vSlab;\n" + shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvSlab = position.xz;");
      shader.fragmentShader = `
        varying vec2 vSlab;
        float slabHash(vec2 p) {
          vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
          q += dot(q,q.yzx+33.33);
          return fract((q.x+q.y)*q.z);
        }
        float jointDistance(vec2 coord, vec2 spacing) {
          vec2 d = abs(fract(coord / spacing + .5) - .5) * spacing;
          return min(d.x,d.y);
        }
      ` + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec2 p = vSlab + vec2(40.2, 1.44);
        float aa = max(.003, .57 * max(fwidth(p.x), fwidth(p.y)));
        vec2 cell = ${bridge ? "vec2(.43,1.04)" : "vec2(.53,.42)"};
        vec2 course = p;
        ${bridge ? "course.y += mod(floor(p.x / cell.x),2.) * cell.y * .5;" : ""}
        float tone = slabHash(floor(course/cell));
        vec3 rock = mix(vec3(.139,.144,.140),vec3(.207,.211,.202),tone);
        float margin = ${bridge ? "abs(abs(vSlab.y)-1.77)" : `jointDistance(p,vec2(2.86,2.82));
        vec2 fromStone = vSlab + vec2(39.8,0.);
        float radius = length(fromStone);
        float arc = min(abs(radius-7.95),abs(radius-11.08));
        float spoke = abs(sin(atan(fromStone.y,fromStone.x)*6.))*radius/6.;
        margin = mix(margin,min(arc,spoke),smoothstep(4.82,4.97,abs(vSlab.y))*smoothstep(-52.,-50.,vSlab.x))`};
        float band = 1. - smoothstep(.056-aa,.056+aa,margin);
        rock = mix(rock,vec3(.416,.422,.404) * (.98+.035*tone),band);
        float seam = 1. - smoothstep(.001,.0055 + aa,jointDistance(course,cell));
        rock *= 1.-.33*seam*(1.-smoothstep(.014,.082,aa));
        float grains = slabHash(floor(vSlab*124.));
        rock *= 1.+(grains-.5)*.22*(1.-smoothstep(.002,.015,aa));
        diffuseColor.rgb *= rock;
      `);
    };
    material.customProgramCacheKey = () => bridge ? "bridge-courses-v1" : "court-courses-v2";
    return material;
  }
  function octagon(x,z,w,d,c) {
    const u=w/2,v=d/2;
    return [[x-u+c,z-v],[x+u-c,z-v],[x+u,z-v+c],[x+u,z+v-c],
      [x+u-c,z+v],[x-u+c,z+v],[x-u,z+v-c],[x-u,z-v+c]];
  }
  function ring(group, material, lower, floor, upper, top, closeTop) {
    const verts=[];
    for (let i=0;i<lower.length;i++) {
      const j=(i+1)%lower.length;
      const point=(p,y)=>[p[0],y,p[1]];
      const a=point(lower[i],floor),b=point(lower[j],floor),c=point(upper[j],top),d=point(upper[i],top);
      verts.push(...a,...d,...c,...a,...c,...b);
      if (closeTop && i>0 && j!==0) verts.push(...point(upper[0],top),...c,...d);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(verts,3));
    g.computeVertexNormals();
    const m=new T.Mesh(g,material); m.receiveShadow=m.castShadow=true; group.add(m);
    return m;
  }
  function blocked(x,z) {
    if(x<road.east || x> -28.50 || Math.abs(z)>15.16)return false;
    return inPond(x,z) || obstacles.some(([a,b,w,d])=>
      Math.abs(x-a)<w*.5+.06 && Math.abs(z-b)<d*.5+.06);
  }
  function cutGround(x,z,y) {
    if(x< -54.6 || x> -31.1 || Math.abs(z)>16.35 || y<waterY-.16)return y;
    let nearest=Infinity;
    for(const loop of ponds) {
      if(inside(loop,x,z))return waterY-.16;
      for(let i=0,j=loop.length-1;i<loop.length;j=i++) {
        const [a,b]=loop[j],[u,v]=loop[i],dx=u-a,dz=v-b;
        const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
        nearest=Math.min(nearest,(x-a-t*dx)**2+(z-b-t*dz)**2);
      }
    }
    // Leave room for the terrain grid to interpolate under the coping at the pool edges.
    return T.MathUtils.lerp(waterY-.16,y,T.MathUtils.smoothstep(nearest,.91**2,1.42**2));
  }
  const points=outline=>outline.map(([x,z])=>new T.Vector2(x,-z));
  function paved(group,name,mat,shape,y) {
    const g=new T.ShapeGeometry(shape);
    g.rotateX(-Math.PI/2);
    g.translate(0,y,0);
    const m=new T.Mesh(g,mat);
    m.name=name;m.receiveShadow=true;group.add(m);
    return m;
  }
  function buildBed(group,materials,[x,z,w,d],floor=courtY,lip=floor+.22) {
    const outline=inset=>octagon(x,z,w-2*inset,d-2*inset,.12-inset*.35);
    ring(group,materials.poolRim,outline(0),floor-.06,outline(0),lip,false);
    ring(group,materials.poolRim,outline(0),lip,outline(.105),lip,false);
    ring(group,materials.bridgeStone,outline(.105),lip,outline(.105),lip-.09,false);
    paved(group,"广场花池种植土",materials.soil,new T.Shape(points(outline(.105))),lip-.09);
    return lip-.09;
  }
  function build(group,materials,groundAt) {
    const pos=[], faces=[];
    const sections=[west,-77,-76,-75,-74,-73,-72,-71,-70,road.west];
    sections.forEach((x,i)=>{
      const w=approachWidth(x), y=approachY(x);
      pos.push(x,y,-w,x,y,w);
      if(i){const n=2*i;faces.push(n-2,n-1,n,n-1,n+1,n);}
    });
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setIndex(faces);g.computeVertexNormals();
    const mesh=new T.Mesh(g,materials.courtPavement);
    mesh.name="溪桥至广场过街口";mesh.receiveShadow=true;group.add(mesh);
    const main=new T.Shape(points(court));
    main.holes.push(new T.Path(points(centreOutline)));
    paved(group,"求索广场铺装",materials.courtPavement,main,courtY);
    paved(group,"求索广场西口斑马线",materials.marking,zebra.map(([a,b,c,d])=>
      new T.Shape(points([[a,c],[b,c],[b,d],[a,d]]))),road.y+.009);
    // The deck returns down to the stone kerbs at the roadside.
    for(const side of [-1,1]) {
      const vertices=[],indices=[];
      for(const [i,x] of sections.entries()) {
        const z=side*approachWidth(x),y=approachY(x),outside=z+side*.09;
        vertices.push(x,y,z,x,y-.012,outside,x,Math.min(y-.03,groundAt(x,outside)-.02),outside);
        if(i) {
          const n=i*3;
          indices.push(n-3,n-2,n,n-2,n+1,n,n-2,n-1,n+1,n-1,n+2,n+1);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
      g.setIndex(side===-1?indices.reverse():indices);g.computeVertexNormals();
      const edge=new T.Mesh(g,materials.poolRim);edge.receiveShadow=true;group.add(edge);
    }
    const pools=[centreWater,northPond,reflect(northPond)];
    paved(group,"求索石方池与两侧弧形水池",materials.basin,pools.map(outline=>new T.Shape(points(outline))),waterY);
    ring(group,materials.poolRim,centreOutline,courtY-.02,centreOutline,.18,false);
    ring(group,materials.poolRim,centreOutline,.18,centreWater,.18,false);
    ring(group,materials.basinWall,centreWater,waterY-.08,centreWater,.18,false);
    for(const pond of pools.slice(1))ring(group,materials.basinWall,pond,waterY-.10,pond,courtY,false);
    for(const walk of outsideWalks) {
      paved(group,"弧形池外侧石沿",materials.poolRim,new T.Shape(points(walk)),.062);
      ring(group,materials.poolRim,walk,waterY-.10,walk,.062,false);
    }
    for(const bed of beds)buildBed(group,materials,bed);
  }
  window.CampusPlazaPaving={maps,loadMaterials,build,buildBed,height,blocked,cutGround,
    beds,stairBeds,monument,road,waterY,octagon,ring,granitePaving};
})();
