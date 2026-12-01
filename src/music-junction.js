// The street leaving the avenue east of the music hall follows the southern shore.
// u is the horizontal offset from the mapped avenue axis. z increases southwards.
(() => {
  const T=window.THREE,B=window.CampusYifuBuilding,{lerp,smoothstep}=T.MathUtils;
  const route=CAMPUS.musicBranchStations;
  const start=259,sceneryEnd=360,kerb=4.70,outer=8.82,apronStart=269.30;
  const asphaltY=.038,walkY=.12,mainCross=280.55,sideCross=10.35,branchEnd=route.at(-1)[0];
  const branchWalkEnd=166,lowerBranchEnd=187;
  const stops={
    "music-descent":{place:"橘颂音乐厅 · 阶顶向南出发",section:"teaching",hint:"沿扶手下到前场，向右转，沿大学路西侧的人行道向南走"},
    "music-south-walk":{place:"大学路 · 音乐厅南侧树荫道",section:"teaching",hint:"沿右手边的楼走到下一排树，前方斑马线通向东侧沿溪支路"},
    "music-junction":{place:"大学路 · 音乐厅南侧路口",section:"teaching",hint:"从降坡处过大学路，对面是沿溪向东弯出的支路，回头可望见音乐厅"},
    "music-creek-corner":{place:"大学路 · 沿溪支路街角",section:"river",hint:"转身沿支路向东走，左侧是求索溪，前方路缘顺着水面转弯"},
    "south-bank-walk":{place:"求索溪南岸 · 沿溪树荫道",section:"river",hint:"沿溪侧人行道向前，刷白的树干外侧是石岸和水面"},
    "south-bank-overlook":{place:"求索溪南岸 · 隔溪望坡",section:"river",hint:"树冠之间可以看见对岸的林坡和低楼，沿灰色侧石继续走到溪弯"},
    "south-bank-bend":{place:"求索溪南岸 · 云深路溪弯",section:"river",hint:"沿溪侧向弯口走几步，从降低的路缘过到生材楼前场"},
  };
  function centre(u){
    const i=route.findIndex(p=>p[0]>=u);
    if(i<=0)return i===0?route[0][1]:route.at(-1)[1];
    const [a,v]=route[i-1],[b,w]=route[i];
    const m=i===1?.41:(w-route[i-2][1])/(b-route[i-2][0]);
    const next=route[Math.min(route.length-1,i+1)],n=(next[1]-v)/(next[0]-a);
    const t=(u-a)/(b-a),s=1-t;
    return s*s*((1+2*t)*v+t*(b-a)*m)+t*t*((3-2*t)*w-s*(b-a)*n);
  }
  function widthScale(u){
    if(u<=110)return 1;
    const a=u-.42,b=Math.min(branchEnd,u+.42);
    return lerp(1,Math.hypot(1,(centre(b)-centre(a))/(b-a)),smoothstep(u,110,140));
  }
  function lip(u,sign){
    const r=2.31,d=Math.max(0,Math.min(r,u-kerb)),flare=r-Math.sqrt(Math.max(0,r*r-(r-d)*(r-d)));
    return centre(u)+sign*(2.01+flare)*widthScale(u);
  }
  const westRows=[[265.8,5.56,8.1,3.64],[273.9,5.64,7.2,3.15],[285.2,5.66,8.6,3.91],
    [294.6,5.60,7.7,3.6],[304.8,5.69,8.4,3.77],[316.5,5.73,7.7,3.4],[327.2,5.61,8.1,3.65],[341.1,5.65,7.7,3.4],[351.2,5.65,7.8,3.2]];
  const eastRows=[[263.3,6.10,7.3,3.11],[284.75,5.95,7.8,3.38],[293.1,6.02,7.4,3.41],
    [304.2,6.16,8.5,3.83],[316.1,6.15,7.9,3.5],[328,6.26,8.4,3.8],[341.8,6.22,7.55,3.37],[354.1,6.04,8.0,3.5]];
  const branchRows=[[17.9,5.65,2.23],[26.8,6.64,2.82],[36.5,6.22,2.52],[48.6,6.63,2.85],[59.8,5.8,2.2]];
  const courtyard=[[-157.7,277.8,6.7,2.9],[-161.7,281.7,7.4,3.15],[-151.2,286.5,7.2,3.06],[-148,289.7,6.0,2.48],
    [-146.9,295.7,7.4,3.5],[-153.8,305.1,7.9,3.29],[-160.4,309.9,6.57,2.54],[-164.7,314.4,7.1,3.16],
    [-169.4,318.1,7.65,3.14],[-178.3,321.3,7.30,3.3],[-190.8,317.1,8.0,3.6],[-207.4,310.4,7.55,3.4]];
  function create(axis){
    const bioAccess=window.CampusBioForecourt.crossing;
    const world=(u,z)=>[axis(z)+u,z];
    const pits=[...westRows.map(([z,d,h,r])=>[...world(-d,z),h,r,"broadleaf"]),...eastRows.map(([z,d,h,r])=>[...world(d,z),h,r,"broadleaf"])];
    const trees=[...pits,...branchRows.map(([u,h,r])=>[...world(u,lip(u,1)+2.3),h,r,"broadleaf"]),
      ...courtyard.map(([x,z,h,r],i)=>[x,z,h,r,i===5 || i===9?"cedar":"broadleaf"])];
    for(const [u,z,h,r,kind] of [[13,261.2,7.8,3.5,"willow"],[11.8,267.3,6.0,2.43,"broadleaf"],
      [15.8,290.9,6.15,2.47,"cedar"],[18.7,295.1,7.9,2.67,"cedar"],[24.2,297.7,7.4,3.5,"broadleaf"],
      [14.0,304.1,8.2,3.4,"broadleaf"],[15.7,314.7,7.0,2.4,"cedar"],[20.2,323.4,7.7,3.4,"broadleaf"],
      [-12.5,292.1,6.83,2.87,"broadleaf"],[-13.8,303.9,7.3,3.3,"broadleaf"],[-15.8,315.9,8.5,3.55,"broadleaf"]])
      trees.push([...world(u,z),h,r,kind]);
    const oldLeft=B.front(apronStart)+.18;
    // Forecourt in plan: narrow at the end of the foyer, wider around the bowed end wall.
    const apron=[[oldLeft,apronStart],[B.front(apronStart)-.83,269.15],[-141.15,270.61],[-147.38,273.90],
      [-151.22,275.52],[-154.35,275.22],[-156.22,276.15],[-157.81,274.21],[-159.5,277.23],
      [-157.45,279.83],[-152.05,281.65],[-145.62,280.94],[-140.65,278.15],[-136.60,278.42],
      [-133.22,280.60],[-132.12,282.80],world(-outer,283.2),world(-outer,280.0),world(-outer,276.8),world(-outer,apronStart)];
    function inApron(x,z){
      let inside=false;
      for(let i=0,j=apron.length-1;i<apron.length;j=i++){
        const [a,b]=apron[i],[c,d]=apron[j];
        if((b>z)!==(d>z) && x<a+(z-b)*(c-a)/(d-b))inside=!inside;
      }
      return inside;
    }
    const eastWidth=3.34;
    const sideWidth=(u,sign)=>(1.48+(sign<0?.32*smoothstep(u,17,31)+.38*Math.exp(-(((u-102)/9)**2)):0))*widthScale(u);
    const branchRise=u=>.42*smoothstep(u,62,lowerBranchEnd)+4.32*smoothstep(u,lowerBranchEnd,242)+.54*smoothstep(u,244,286);
    const lanePoint=(u,sign=-1,v=.55)=>world(u,lip(u,sign)+sign*sideWidth(u,sign)*v);
    const eastOuter=u=>u<=kerb+eastWidth;
    const approach=(distance,half,skirt)=>1-smoothstep(Math.abs(distance),half,half+skirt);
    function pavement(u,z){
      if(u< -kerb)return u>=-outer;
      if(u<kerb || u>branchEnd)return false;
      const n=lip(u,-1),s=lip(u,1);
      return z<=n?(eastOuter(u) || z>=n-sideWidth(u,-1)):z>=s && (eastOuter(u) || z<=s+sideWidth(u,1));
    }
    const onBranch=(u,z)=>u>=kerb+eastWidth && u<=branchEnd &&
      z>=lip(u,-1)-sideWidth(u,-1) && z<=lip(u,1)+sideWidth(u,1);
    function sidewalkHeight(u,z){
      const primary=(1-smoothstep(Math.abs(u)-kerb,.13,1.31))*approach(z-mainCross,1.03,.44);
      const sign=z<centre(u)?-1:1;
      const toLip=sign*(z-lip(u,sign));
      const side=u>=kerb?(1-smoothstep(toLip,.09,1.17))*approach(u-sideCross,.76,.48):0;
      const bio=(1-smoothstep(toLip,.06,1.37))*approach(u-bioAccess.u,bioAccess.half,.58);
      const plaza=u>220?(1-smoothstep(toLip,.11,1.6))*approach(window.CampusShuttleWalk.crossingDistance(...world(u,z)),1.25,.7):0;
      return lerp(walkY,asphaltY+.004,Math.max(primary,side,bio,plaza))+branchRise(u);
    }
    function covers(x,z){
      const u=x-axis(z);
      if(onBranch(u,z))return true;
      if(z<start)return false;
      return u>=-outer-.002 || (z>=apronStart && inApron(x,z));
    }
    function height(x,z){
      const u=x-axis(z);
      if(onBranch(u,z))return pavement(u,z)?sidewalkHeight(u,z):asphaltY+branchRise(u);
      if(z<start || z>sceneryEnd)return null;
      if(pavement(u,z))return sidewalkHeight(u,z);
      if(Math.abs(u)<=kerb || (u>=kerb && u<=branchEnd && z>=lip(u,-1) && z<=lip(u,1)))return asphaltY;
      return z>=apronStart && inApron(x,z)?walkY:null;
    }
    function canWalk(x,z){
      const u=x-axis(z);
      if(pits.some(([tx,tz])=>Math.abs(x-tx)<.66 && Math.abs(z-tz)<.77))return false;
      if(Math.abs(u)<=kerb+.17 && Math.abs(z-mainCross)<1.02)return true;
      if(u>sideCross-.74 && u<sideCross+.74 && z>=lip(u,-1)-.25 && z<=lip(u,1)+.25)return true;
      if(Math.abs(u-bioAccess.u)<bioAccess.half && z>=lip(u,-1)-.36 && z<=lip(u,1)+.36)return true;
      if(u>220 && onBranch(u,z) && window.CampusShuttleWalk.crossingDistance(x,z)<1.23)return true;
      if(u>=kerb+eastWidth && u<=branchWalkEnd && onBranch(u,z) && pavement(u,z)){
        const sign=z<centre(u)?-1:1,dist=sign*(z-lip(u,sign));
        if(sign>0 && u>=153.6)return dist>.12;
        return dist>.12 && dist<sideWidth(u,sign)-.12;
      }
      if(u>branchWalkEnd && u<=branchEnd && z>=lip(u,1)+.12 && z<=lip(u,1)+sideWidth(u,1))return true;
      if(z<start || z>sceneryEnd)return false;
      if(u< -outer)return z>=apronStart && inApron(x,z);
      if(u< -kerb-.15)return true;
      if(u<kerb+.15 || u>16.75 || !pavement(u,z))return false;
      const sign=z<centre(u)?-1:1,dist=sign*(z-lip(u,sign));
      return dist>.13 && (u<=kerb+eastWidth-.13 || dist<sideWidth(u,sign)-.13);
    }
    function region(x,z){
      if(!canWalk(x,z))return null;
      const u=x-axis(z);
      if(u>=136)return "south-bank-bend";
      if(u>=77)return "south-bank-overlook";
      if(u>=14.5)return "south-bank-walk";
      if(u>=kerb+.15 && z>267)return "music-creek-corner";
      if(z>=277.9 && u>=-outer-.18)return "music-junction";
      return z>=269.47?"music-south-walk":null;
    }
    function ground(x,z,original){
      const u=x-axis(z);
      const street=u>=-outer-1 && u<=kerb+eastWidth+1;
      const at=Math.min(u,branchEnd);
      const nearBranch=u>=kerb && u<=branchEnd+1 && Math.abs(z-centre(at))<5.8*widthScale(at);
      if(nearBranch)return Math.min(original,.013+branchRise(u));
      if(z<start)return original;
      return street || (x<axis(z) && x>-226)?Math.min(original,.013):original;
    }
    Object.assign(stops["music-descent"],{x:B.stepFace-.30,z:B.stepZ,look:[B.stepFace+5.6,.61,B.stepZ+.29]});
    Object.assign(stops["music-south-walk"],{x:axis(270.5)-7.47,z:270.5,look:[axis(284.8)-6.25,1.49,284.8]});
    Object.assign(stops["music-junction"],{x:axis(mainCross)-7.40,z:mainCross,look:[axis(mainCross)+15.3,1.2,mainCross-.10]});
    Object.assign(stops["music-creek-corner"],{x:axis(281.15)+7.60,z:281.15,look:[B.front(265.0)-2.3,4.16,265.0]});
    const station=(u,[lx,lz],y)=>{const [x,z]=lanePoint(u);return {x,z,look:[lx,y,lz]};};
    Object.assign(stops["south-bank-walk"],station(19,lanePoint(63),1.41));
    Object.assign(stops["south-bank-overlook"],station(95,[-13,214],4.6));
    Object.assign(stops["south-bank-bend"],station(157,[88,225],4.6));
    function build(group,m,samples,upper=false){
      buildStreet(group,m,samples,{axis,world,apron,pits,sidewalkHeight,sideWidth,eastWidth,branchRise},upper);
    }
    const offset=(x,z)=>x-axis(z);
    return {start,sceneryEnd,mainCross,sideCross,branchEnd,centre,lip,world,lanePoint,sideWidth,height,
      onBranch:(x,z)=>onBranch(offset(x,z),z),
      onRoad:(x,z)=>{const u=offset(x,z);return u>=kerb+eastWidth && u<=branchEnd && z>lip(u,-1) && z<lip(u,1);},
      offset,covers,canWalk,region,ground,build,trees,pits,seam:lowerBranchEnd};
  }

  function material(name,color,roughness=.91,metalness=0){
    return new T.MeshStandardMaterial({name,color,roughness,metalness,side:T.DoubleSide});
  }
  // The surface is sampled in street coordinates, including the crossfall at each dropped kerb.
  function grid(group,name,mat,along,across,position,reverse=false,uvAt=null){
    const points=[],uv=[],faces=[],stride=across.length;
    for(const [i,a] of along.entries())for(const [j,b] of across.entries()){
      const p=position(a,b);
      points.push(...p);uv.push(...(uvAt?uvAt(a,b,p):[p[0]*.87,p[2]*.87]));
      if(i && j){const n=i*stride+j;
        if(reverse)faces.push(n-stride-1,n,n-1,n-stride-1,n-stride,n);else faces.push(n-stride-1,n-1,n,n-stride-1,n,n-stride);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(points,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(faces);g.computeVertexNormals();
    const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  const samplesBetween=(a,b,step)=>Array.from({length:Math.ceil((b-a)/step)+1},(_,i)=>lerp(a,b,i/Math.ceil((b-a)/step)));
  function stone(name,hex,kind){
    const mat=material(name,hex);
    mat.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 streetPoint; varying vec2 streetUV;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nstreetPoint=position;streetUV=uv;");
      const pattern=kind==="fan"?
        "vec2 radial=p-vec2(-152.7,270.1);float r=length(radial);vec2 cell=vec2(atan(radial.y,radial.x)*max(3.,floor(r*2.4)),r*2.47); float ribbon=1.-smoothstep(.05,.083+aa,abs(mod(r+.3,2.12)-1.06));":
        kind==="shore"?"vec2 cell=streetUV*vec2(2.20,3.52);float ribbon=.41*(1.-smoothstep(.075,.16,streetUV.y));":
          "vec2 cell=vec2((p.x+.31*p.y)*2.08,(p.y-.30*p.x)*3.34);float ribbon=0.;";
      s.fragmentShader="varying vec3 streetPoint; varying vec2 streetUV;\n"+s.fragmentShader.replace("#include <color_fragment>",[
        "#include <color_fragment>","vec2 p=streetPoint.xz;float aa=max(fwidth(p.x),fwidth(p.y));",pattern,
        "cell.x+=.5*mod(floor(cell.y),2.);vec2 edge=abs(fract(cell+.5)-.5)/max(fwidth(cell),vec2(.0001));",
        "float seam=(1.-smoothstep(.12,1.13,min(edge.x,edge.y)))*(1.-smoothstep(.034,.115,aa));",
        "float slab=fract(sin(dot(floor(cell),vec2(17.73,53.41)))*3217.);float grit=fract(sin(dot(floor(p*123.),vec2(35.08,17.53)))*1334.);",
        "diffuseColor.rgb*=(.84+.17*slab+.11*grit*(1.-smoothstep(.004,.024,aa)))*(1.-.49*seam)*mix(vec3(1.),vec3(.66,.60,.57),ribbon);"
      ].join("\n"));
    };
    mat.customProgramCacheKey=()=>kind;return mat;
  }
  function buildStreet(group,m,samples,site,upper){
    const {world,axis,apron,pits,sidewalkHeight,sideWidth,eastWidth,branchRise}=site;
    const street=new T.Group();street.name=upper?"云深路上段":"音乐厅南侧大学路与沿溪支路";group.add(street);
    const point=(u,z,y)=>[axis(z)+u,y,z];
    const paving=stone("大学路灰色错缝石板",0xb2ada3,"walk"),fan=stone("厅南弧带石砖",0xb39a86,"fan");
    const shorePaving=stone("云深路沿溪灰砖",0x979187,"shore");
    const creekAsphalt=new T.MeshStandardMaterial({name:"云深路细粒沥青",color:0xd1cbc1,map:samples.road,
      normalMap:samples.roadNormal,normalScale:new T.Vector2(.29,.29),roughness:.90,side:T.DoubleSide});
    const kerbStone=material("分节花岗岩侧石",0xb3b3aa,.90);
    kerbStone.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 kerbUV;\n"+s.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\nkerbUV=uv;");
      s.fragmentShader="varying vec2 kerbUV;\n"+s.fragmentShader.replace("#include <color_fragment>",
        "#include <color_fragment>\nfloat a=fwidth(kerbUV.x);float cut=abs(fract(kerbUV.x+.5)-.5);float j=(1.-smoothstep(.003,.014+a*.4,cut))*(1.-smoothstep(.10,.50,a));float grain=fract(sin(dot(floor(kerbUV*vec2(91.,104.)),vec2(7.49,21.41)))*7745.);diffuseColor.rgb*=.88+.09*grain-.39*j+.045*sin(floor(kerbUV.x)*13.);");
    };
    const az=samplesBetween(start,sceneryEnd,.27),ratio=[0,.07,.15,.26,.39,.52,.73,1];
    const west=[outer,7.55,6.31,6.01,5.84,5.67,5.50,5.33,5.17,5.00,4.83,kerb];
    if(!upper)grid(street,"大学路西侧人行道",paving,az,west,(z,d)=>point(-d,z,sidewalkHeight(-d,z)));
    const changePaving=18.6;
    const fullBranch=[kerb,...samplesBetween(.055,Math.sqrt(2.31),.067).map(v=>kerb+v*v),
      ...samplesBetween(kerb+2.37,kerb+eastWidth,.11),...samplesBetween(kerb+eastWidth+.12,changePaving,.28),
      ...samplesBetween(changePaving+.26,lowerBranchEnd,.35),...samplesBetween(lowerBranchEnd,branchEnd,.35).slice(1)];
    const belongs=u=>upper?u>=lowerBranchEnd:u<=lowerBranchEnd;
    const bx=fullBranch.filter(belongs);
    const close=bx.filter(u=>u<=kerb+eastWidth+.00001),far=bx.filter(u=>u>=kerb+eastWidth-.00001);
    for(const sign of [-1,1]){
      const from=sign<0?start:sceneryEnd;
      // Equal offsets along the mouth keep the ramp's five centimetre lip continuous on both corners.
      const distances=[0,.085,.18,.32,.48,.68,.89,1.16,1.5,...samplesBetween(1.79,sceneryEnd-start,.47)];
      if(!upper)grid(street,"沿溪街角人行道",paving,close,distances,(u,d)=>{
        const edge=lip(u,sign),z=edge+sign*Math.min(d,Math.abs(from-edge));return point(u,z,sidewalkHeight(u,z));
      },sign>0);
      const position=(u,t)=>{
        const z=lip(u,sign)+sign*t*sideWidth(u,sign);return point(u,z,sidewalkHeight(u,z));
      };
      if(!upper)grid(street,"沿溪支路石板人行道",paving,far.filter(u=>u<=changePaving),ratio,position,sign>0);
      const shore=fullBranch.filter(u=>u>=changePaving);
      let distance=0;
      const chainage=new Map(shore.map((u,i)=>{
        if(i){const a=position(shore[i-1],0),b=position(u,0);distance+=Math.hypot(b[0]-a[0],b[2]-a[2]);}
        return [u,distance];
      }));
      grid(street,"临溪弯道铺砖",shorePaving,shore.filter(belongs),ratio,position,sign>0,
        (u,t)=>[chainage.get(u),t*sideWidth(u,sign)/widthScale(u)]);
    }
    grid(street,"沿溪支路沥青",creekAsphalt,bx,[0,.25,.50,.75,1],(u,t)=>point(u,lerp(lip(u,-1),lip(u,1),t),asphaltY+branchRise(u)),true,
      (u,t,p)=>[p[0]/3.8,p[2]/3.8]);
    if(!upper){
      const shape=new T.Shape(apron.map(([x,z])=>new T.Vector2(x,-z))),g=new T.ShapeGeometry(shape);
      g.rotateX(-Math.PI/2);g.translate(0,walkY,0);
      const f=new T.Mesh(g,fan);f.name="音乐厅南转角扇形铺地";f.receiveShadow=true;street.add(f);
    }
    function edging(name,coords){
      let length=0;const edges=coords.map(([u,z,du,dz],i)=>{
        const x=axis(z)+u,h=sidewalkHeight(u,z);
        if(i){const [ou,oz]=coords[i-1];length+=Math.hypot(x-axis(oz)-ou,z-oz);}
        return [[x,h+.002,z],[x+du*.125,h+.002,z+dz*.125],[x+du*.142,asphaltY+branchRise(u)-.006,z+dz*.142],length/.62];
      });
      grid(street,name,kerbStone,edges,[0,1,2],(e,j)=>e[j],false,(e,j)=>[e[3],j*.12]);
    }
    // Kerbstone sits inside the pavement; its vertical face is at the asphalt edge.
    const mainLip=(z,s)=>[s*(kerb+.137),z,-s,0];
    if(!upper)edging("西侧降坡侧石",az.map(z=>mainLip(z,-1)));
    for(const sign of [-1,1]){
      if(!upper){
        const za=lip(kerb,sign);
        const zs=sign<0?samplesBetween(start,za,.23):samplesBetween(za,sceneryEnd,.23);
        edging("东侧降坡侧石",zs.map(z=>mainLip(z,1)));
      }
      const path=fullBranch.map(u=>world(u,lip(u,sign)));
      const corner=path.map(([x,z],i)=>{
        const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const dx=-sign*(b[1]-a[1])/l,dz=sign*(b[0]-a[0])/l;
        const vz=z+.133*dz;return [x+.133*dx-axis(vz),vz,-dx,-dz];
      });
      edging("沿溪弧形转角侧石",corner.filter((_,i)=>belongs(fullBranch[i])));
    }
    if(upper)return;
    const batch=B.batch(street),{box,rod}=batch;
    const drain=material("沿溪侧石集水格栅",0x353937,.86,.22),rib=material("雨水格栅横肋",0x666661,.71,.28);
    for(const u of [29.5,57.4,97.3,134.6,157.8]){
      const z=lip(u,-1)+.19,b=world(u+.12,lip(u+.12,-1)),a=world(u-.12,lip(u-.12,-1));
      const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]),[x]=world(u,z),y=asphaltY+branchRise(u)+.001;
      box(drain,x,y,z,.21,.008,.41,yaw);
      for(let j=-3;j<=3;j++)box(rib,x+Math.sin(yaw)*j*.047,y+.006,z+Math.cos(yaw)*j*.047,.189,.007,.013,yaw);
    }
    const cream=material("磨耗的过街白线",0xdcd9c6),yellow=material("大学路双黄线",0xc4a25d);
    for(const p of [cream,yellow]){
      p.onBeforeCompile=s=>{
        s.vertexShader="varying vec2 paintPos;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nvec4 q=vec4(position,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\npaintPos=q.xz;");
        s.fragmentShader="varying vec2 paintPos;\n"+s.fragmentShader.replace("#include <color_fragment>",
          "#include <color_fragment>\nfloat grit=fract(sin(dot(floor(paintPos*92.),vec2(31.931,45.731)))*9281.);diffuseColor.rgb*=.88+.12*grit;if(grit<.017 && max(fwidth(paintPos.x),fwidth(paintPos.y))<.023)discard;");
      };
    }
    function stripe(mat,a,c,w,level=asphaltY+.005){
      const dx=c[0]-a[0],dz=c[1]-a[1];
      box(mat,(a[0]+c[0])*.5,level,(a[1]+c[1])*.5,w,.004,Math.hypot(dx,dz),Math.atan2(dx,dz));
    }
    for(let u=-4.36;u<4.51;u+=.50)stripe(cream,world(u,mainCross-.94),world(u,mainCross+.94),.255);
    for(let k=0;k<8;k++){
      const dz=(k-3.5)*.48;
      stripe(cream,world(sideCross-.74,centre(sideCross-.74)+dz),world(sideCross+.74,centre(sideCross+.74)+dz),.237);
    }
    for(const u of [-.083,.083])for(const [a,c] of [[start,268.35],[282.50,sceneryEnd]]){
      const zs=samplesBetween(a,c,1.2);for(let i=1;i<zs.length;i++)stripe(yellow,world(u,zs[i-1]),world(u,zs[i]),.057);
    }
    for(const side of [-1,1])for(let z=start+.43;z<sceneryEnd-2;z+=4.15)
      if(z<266 || z>283)stripe(cream,world(side*2.35,z),world(side*2.35,z+1.55),.063);
    const tactile=material("街口浅赭色提示石",0xada28a),stud=material("提示石防滑圆点",0xc1b298),cap=new T.CylinderGeometry(1,1.09,1,10);
    function pad(x,z,yaw){
      const sn=Math.sin(yaw),cs=Math.cos(yaw);
      const pos=(dx,dz)=>[x+cs*dx+sn*dz,z-sn*dx+cs*dz];
      for(let i=-2;i<=2;i++){
        const [px,pz]=pos(0,i*.33),u=px-axis(pz),h=sidewalkHeight(u,pz)+.003;
        box(tactile,px,h,pz,.318,.007,.320,yaw);
        for(let a=-1;a<=1;a++)for(let k=-1;k<=1;k++){const [tx,tz]=pos(a*.096,i*.33+k*.096);
          batch.put(cap,stud,[tx,sidewalkHeight(tx-axis(tz),tz)+.009,tz],[.020,.011,.020]);}
      }
    }
    for(const sign of [-1,1]){const [x,z]=world(sign*(kerb+.28),mainCross);pad(x,z,-.32);}
    for(const sign of [-1,1]){const z=lip(sideCross,sign)+sign*.30;pad(axis(z)+sideCross,z,1.25);}
    const iron=material("路缘雨水箅铸铁",0x434a46,.76,.20),edge=material("雨水箅压框",0x626861,.75,.16);
    for(const [u,z] of [[-4.35,275.75],[4.36,282.3],[4.36,265.6]]){
      const [x]=world(u,z),yaw=-.315;
      box(iron,x,asphaltY+.007,z,.25,.012,.56,yaw);
      for(const side of [-1,1])box(edge,x+side*.122*Math.cos(yaw),asphaltY+.016,z-side*.122*Math.sin(yaw),.021,.014,.57,yaw);
      for(let k=-4;k<=4;k++)box(edge,x+Math.sin(yaw)*k*.054,asphaltY+.015,z+Math.cos(yaw)*k*.054,.235,.013,.024,yaw);
    }
    // The ring of paving around the little basin is visible through the far-bank crowns.
    const ringStone=stone("对岸园路花岗岩",0xa59d8d,"walk"),water=material("对岸浅池水",0x67847f,.30,.18);
    const cx=-72.5,cz=249.4,theta=samplesBetween(0,2*Math.PI,.073);
    function ring(name,mat,inner,outer,y){
      grid(street,name,mat,theta,[inner,outer],(a,r)=>[cx+r*Math.cos(a),y,cz+r*Math.sin(a)]);
    }
    ring("对岸园路外圈",fan,5.75,9.28,.11);ring("环形池边石",ringStone,2.62,5.75,.18);ring("圆池水面",water,0,2.64,.19);
    const farWall=material("远处校园楼浅色粉刷",0xc3bdae),ledge=material("远处校园灰色窗台",0x8f938b);
    const windows=material("远处校园玻璃",0x637a83,.55,.13);
    function elevation(x,z,w,d,levels){
      const y=levels*1.93;
      box(farWall,x,y*.5,z,w,y,d);box(ledge,x,y+.06,z,w+.17,.14,d+.18);
      for(let f=0;f<levels;f++){
        for(let k=0;k<Math.floor(w/2.04);k++){
          const v=x-w*.5+1.21+k*2.04;
          box(windows,v,.91+f*1.93,z-d*.5-.04,1.21,1.07,.11);
          box(windows,v,.91+f*1.93,z+d*.5+.04,1.21,1.07,.11);
        }
        for(let k=0;k<Math.floor(d/2.18);k++)box(windows,x-w/2-.05,1.03+f*1.93,z-d/2+1.15+k*2.18,.12,1.26,1.40);
      }
    }
    elevation(-6.9,210.2,17.4,6.65,3);elevation(-4.0,215.12,11.7,3.19,2);
    for(const item of CAMPUS.buildings){
      const x=item.x-867,z=item.y-557;
      if(item.kind==="housing" && x>52 && x<148 && z>306 && z<365)elevation(x,z,item.w,item.d,Math.round(item.h/2.1));
    }
    // The west side of the track is stepped; only its shaded upper edge peeps through the roadside trees.
    const standWall=material("看台浅暖色侧墙",0xb9a996),seat=material("看台素混凝土层板",0x96988b);
    for(let k=0;k<8;k++)box(seat,-82.1+k*.87,.25+.25*(7-k),339.45,.88,.49+.50*(7-k),42.1);
    box(standWall,-83.1,2.12,339.45,1.14,4.22,42.4);
    box(ledge,-80.12,5.69,339.45,6.50,.15,42.55);
    for(let k=0;k<9;k++)rod(ledge,[-82.5,3.95,318.6+k*5.19],[-82.5,5.68,318.6+k*5.19],.085);
    plantDetails(street,batch,pits,samples);
    batch.flush();
  }

  function plantDetails(group,b,pits,samples){
    const soil=material("树穴泥土与碎屑",0x6e6148,1),stoneLip=material("树池花岗岩围边",0xacaa9f);
    const bark=material("树穴露根",0x685e50),leaves=[0x897248,0x766342,0xa18350].map(c=>material("树池落叶",c,1));
    let seed=54231;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const leaf=new T.BufferGeometry();
    leaf.setAttribute("position",new T.Float32BufferAttribute([-.48,0,0,-.11,.09,-.22,.17,.13,0,.11,.03,.19,.5,.13,0],3));
    leaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);leaf.computeVertexNormals();
    soil.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <color_fragment>",
      "#include <color_fragment>\nfloat speck=fract(sin(dot(gl_FragCoord.xy,vec2(13.2,51.43)))*7803.);diffuseColor.rgb*=.79+.31*speck;");};
    for(const [i,[x,z,h]] of pits.entries()){
      const yaw=-.31,cs=Math.cos(yaw),sn=Math.sin(yaw),pt=(a,c)=>[x+cs*a+sn*c,z-sn*a+cs*c];
      const box=(m,a,c,y,w,d,t)=>{const [px,pz]=pt(a,c);b.box(m,px,y,pz,w,t,d,yaw);};
      box(soil,0,0,walkY+.002,1.055,1.32,.008);
      for(const side of [-1,1]){
        for(const k of [-1,1])box(stoneLip,side*.556,k*.355,walkY+.018,.081,.70,.042);
        box(stoneLip,0,side*.701,walkY+.018,1.19,.083,.042);
      }
      for(let k=0;k<5;k++){
        const angle=rand()*6.28,dx=Math.sin(angle),dz=Math.cos(angle),reach=.24+rand()*.17;
        b.rod(bark,[x+.07*dx,walkY+.060,z+.07*dz],[x+dx*reach,walkY+.015,z+dz*reach],.018+(h-6)*.003);
      }
      for(let k=0;k<65;k++){
        const a=(rand()-.5)*.99,c=(rand()-.5)*1.26,[px,pz]=pt(a,c),r=.021+rand()*.075;
        b.put(leaf,leaves[(i+k)%3],[px,walkY+.010+rand()*.006,pz],[r,r,r],[0,rand()*6.28,.08*rand()]);
      }
    }
    // Clipped hedges follow the planted wedges beside the curved apron and on the far corner.
    const hedge=new T.MeshStandardMaterial({name:"音乐厅路边常绿篱",map:samples.scienceHedge,color:0xb2b88e,roughness:1,side:T.DoubleSide});
    const foliage=new T.MeshLambertMaterial({name:"篱顶向光叶梢",map:samples.scienceHedge,color:0xc1c4a0,side:T.DoubleSide});
    const spray=new T.IcosahedronGeometry(1,1);
    for(const [points,width,height] of [
      [[[-157.3,280.9],[-152.3,282.7],[-147.5,282.7],[-142.1,279.9]],.89,.43],
      [[[-139.2,280.0],[-136.6,280.2],[-134.7,281.6],[-133.2,284.3],[-134.6,288.4]],.67,.52],
      [[[-109.5,286.5],[-106.1,283.7],[-103.7,283.7],[-99.0,285.2]],.63,.46],
      [[[-146.9,302.0],[-150.8,313.7],[-152.6,319.1]],.68,.55]
    ]){
      const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,"catmullrom",.33);
      const length=curve.getLength(),ts=samplesBetween(0,1,1/Math.ceil(length*3.6)),cross=[0,.036,.12,.31,.55,.78,.91,.968,1];
      grid(group,"树下修剪绿篱",hedge,ts,cross,(t,q)=>{
        const p=curve.getPointAt(t),v=curve.getTangentAt(t),offset=(2*q-1)*width;
        const taper=.20+.80*smoothstep(Math.sin(Math.PI*t),0,.24),lift=Math.min(1,.18+Math.min(q,1-q)*12);
        return [p.x+v.z*offset*taper,.062+taper*lift*(height+.043*Math.sin(29*t)+.042*Math.sin(t*67+q*5)),p.z-v.x*offset*taper];
      },false,(t,q,p)=>[length*t*3.2+q*.27,(q*width*2+p[1])*3.2]);
      for(let i=0;i<ts.length*4;i++){
        const t=.02+.96*rand(),p=curve.getPointAt(t),v=curve.getTangentAt(t),o=(rand()-.5)*1.79*width;
        const r=.060+.068*rand(),tip=.2+.8*smoothstep(Math.sin(Math.PI*t),0,.24);
        b.put(spray,foliage,[p.x+v.z*o*tip,.058+height*tip+.034*Math.sin(t*46)+rand()*.053,p.z-v.x*o*tip],
          [r*1.33,r*.60,r],[rand()*.3,6.28*rand(),rand()*.34]);
      }
    }
    // A tree-lined paved yard lies between the hall and the engineering teaching wing.
    const parking=stone("楼后场地灰色铺面",0x808481,"yard"),mark=material("场地分位淡线",0xb6b6a8);
    const north=[-196.4,272.3],east=[-164.2,282.2],south=[-174.4,314.8],west=[-206.6,304.9];
    const lot=(i,j)=>[lerp(lerp(north[0],west[0],i),lerp(east[0],south[0],i),j),.055,lerp(lerp(north[1],west[1],i),lerp(east[1],south[1],i),j)];
    grid(group,"工程训练中心北侧铺地",parking,[0,1],[0,1],lot);
    for(const j of [.08,.33,.69,.94])for(let i=.10;i<.93;i+=.071){
      const [x,y,z]=lot(i,j);
      b.box(mark,x,y+.002,z,2.53,.003,.035,-.30);
    }
  }

  // Engineering training centre seen beyond the trees farther south. In plan the
  // gable and the adjoining teaching block share the same oblique building grid.
  function buildEngineering(){
    const group=new T.Group();group.name="工程训练中心";
    const b=B.batch(group),yaw=-.302,cs=Math.cos(yaw),sn=Math.sin(yaw),origin=[-214.9,320.1];
    const point=(u,v)=>[origin[0]+cs*u+sn*v,origin[1]-sn*u+cs*v];
    const concrete=material("工程楼浅灰墙板",0xc5c2b6),cheek=material("工程楼浅色挑板",0xd3d1c5);
    const shade=material("工程楼窗洞内壁",0x5d635f),glass=material("工程楼深蓝窗玻璃",0x476174,.39,.27);
    const frame=material("工程楼窗梃",0xa9aaa0,.57,.24),joint=material("工程楼板缝",0x9d9d94);
    const part=(m,u,y,v,w,h,d)=>{const [x,z]=point(u,v);b.box(m,x,y,z,w,h,d,yaw);};
    function block(u,v,w,d,h,levels){
      part(concrete,u,h*.5,v,w,h,d);part(cheek,u,h+.065,v,w+.19,.15,d+.20);
      const bays=Math.round(w/2.8),span=w/bays;
      for(const side of [-1,1])for(let l=0;l<levels;l++)for(let i=0;i<bays;i++){
        const x=u-w/2+(i+.5)*span,z=v+side*d/2,y=1.30+2.19*l;
        part(shade,x,y,z+side*.016,span-.48,1.40,.059);
        for(let k=0;k<3;k++)part(glass,x+(k-1)*(span-.54)/3,y,z+side*.055,(span-.63)/3,1.28,.061);
        part(frame,x,y+.31,z+side*.105,span-.49,.041,.044);
        part(cheek,x,y-.748,z+side*.115,span-.28,.096,.35);
      }
    }
    block(13.7,10.08,27.4,19.7,9.23,4);
    block(18.9,25.4,28.0,11.9,9.33,4);
    block(38.45,16.8,28.1,8.60,11.20,5);
    block(45.65,32.15,7.3,22.20,9.40,4);
    // The east end projects past the window bays. It has one narrow continuous stair light.
    const u=52.69,v=16.8;
    part(concrete,u,6.13,v,1.12,12.26,8.95);part(cheek,u,12.33,v,1.16,.15,9.02);
    for(let l=1;l<=5;l++)part(joint,u+.563,l*2.06,v,.016,.026,8.91);
    part(shade,u+.57,6.31,v+.33,.06,10.49,1.33);
    for(let l=0;l<10;l++)part(glass,u+.615,1.58+l*1.058,v+.33,.067,1.012,1.16);
    for(const side of [-1,1])part(frame,u+.65,6.34,v+.33+side*.636,.10,10.58,.041);
    // Keep the vertical lettering readable through gaps in the nearer crowns.
    const canvas=document.createElement("canvas");canvas.width=100;canvas.height=674;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#883c38";ctx.font='bold 77px "KaiTi","STKaiti","Microsoft YaHei",serif';
    ctx.textAlign="center";ctx.textBaseline="middle";
    Array.from("工程训练中心").forEach((ch,i)=>ctx.fillText(ch,50,58+i*110));
    const signMap=new T.CanvasTexture(canvas);signMap.encoding=T.sRGBEncoding;
    const sign=new T.Mesh(new T.PlaneGeometry(.63,4.55),new T.MeshLambertMaterial({map:signMap,transparent:true,depthWrite:false}));
    const [x,z]=point(u+.65,v+2.36);sign.position.set(x,6.77,z);sign.rotation.y=yaw+Math.PI/2;sign.name="工程训练中心竖排楼名";group.add(sign);
    b.flush();return group;
  }
  // Mature avenue trees have a few scaffold limbs below many smaller sprays.
  // Bent, tapered bark tubes share one mesh; the crowns use the campus leaf atlases.
  function plantAvenue(group,locations,groundAt,bark,card,trunks,random){
    const positions=[],uv=[],indices=[];
    const range=(a,b)=>lerp(a,b,random());
    const turn=(p,a,r,y)=>new T.Vector3(p.x+r*Math.cos(a),p.y+y,p.z+r*Math.sin(a));
    function wood(points,radii,sides){
      const curve=new T.CatmullRomCurve3(points,false,"catmullrom",.38),steps=points.length*2-1;
      const frame=curve.computeFrenetFrames(steps,false),base=positions.length/3,length=curve.getLength();
      for(let k=0;k<=steps;k++){
        const t=k/steps,p=curve.getPointAt(t),s=t*(radii.length-1),j=Math.min(radii.length-2,Math.floor(s)),r=lerp(radii[j],radii[j+1],s-j);
        for(let i=0;i<=sides;i++){
          const a=i*Math.PI*2/sides,size=r*(1+.057*Math.cos(3*a+p.z*.58)+.031*Math.sin(5*a+.32*p.y));
          const v=p.clone().addScaledVector(frame.normals[k],size*Math.cos(a)).addScaledVector(frame.binormals[k],size*Math.sin(a));
          positions.push(v.x,v.y,v.z);uv.push(i/sides,length*.54*t);
          if(k && i){const n=k*(sides+1)+i+base;indices.push(n-sides-2,n,n-1,n-sides-2,n-sides-1,n);}
        }
      }
    }
    const near=locations.filter(t=>t[1]<=307 && t[1]>=259);
    for(const [i,[x,z,h,r]] of near.entries()){
      const origin=new T.Vector3(x,groundAt(x,z)-.035,z),a=range(0,6.28),rad=h*range(.0175,.028);
      trunks.push([x,z,rad+.18,r,"broadleaf"]);
      const lean=range(.16,.53),base=turn(origin,a,.035,.17),middle=turn(origin,a,lean*.37,h*.19);
      const crotch=turn(origin,a,lean,h*range(.30,.40)),high=turn(crotch,a+.65,rad*.9,h*.17);
      wood([origin,base,middle,crotch,high],[rad*1.43,rad*1.06,rad*.91,rad*.78,rad*.49],16);
      for(let k=0;k<7;k++){
        const d=a+k*.90+range(-.18,.18),foot=turn(origin,d,rad*1.9,.10);
        wood([turn(base,d,rad*.67,.16),foot,turn(origin,d,Math.min(.53,rad*2.9),.08)],[rad*.38,rad*.24,.010],7);
      }
      const leaders=4+i%3,phase=range(0,6.28),sunny=.86+.15*Math.cos(z*1.71),leafGreen=.91+.22*random();
      const open=i%3===1,spread=open?1.10:1.0;
      for(let k=0;k<leaders;k++){
        const th=phase+2*Math.PI*k/leaders+range(-.21,.21),reach=r*spread*range(.68,1.03);
        const foot=crotch.clone().lerp(high,(k+.3)/leaders);
        const elbow=turn(foot,th-.23,reach*.32,h*range(.102,.158));
        const fork=turn(elbow,th+.18,reach*.34,h*range(.088,.17));
        const end=turn(fork,th+.32,reach*.24,h*.095);
        wood([foot,elbow,fork,end],[rad*.62,rad*.46,rad*.30,rad*.085],11);
        for(let s=0;s<4;s++){
          const angle=th+range(-1.13,1.13),from=elbow.clone().lerp(fork,(s+.35)/4);
          const tip=turn(from,angle,r*range(.19,.38),h*range(.096,.169));
          const crown=turn(tip,angle+range(-.54,.54),r*range(.12,.33),h*range(.055,.162));
          wood([from,tip,crown],[rad*.26,rad*.14,rad*.027],7);
          for(let l=0;l<(open?9:11);l++){
            const f=range(.21,1),az=angle+range(-2.10,2.10),pos=tip.clone().lerp(crown,f);
            const bud=turn(pos,az,r*range(.11,.36),h*range(-.056,.079));
            if(l%3===0)wood([pos,turn(pos,az,.12,.054),bud],[rad*.077,rad*.047,.006],5);
            const w=r*range(.33,.53),light=sunny*range(.64,1.03)*(.83+.19*f);
            const leafKind=l%3===0?"musicSpray":l%3===1?"streetleaf":"courtOlive",size=leafKind==="musicSpray"?w*.85:w;
            card(leafKind,bud.x,bud.y,bud.z,size*1.11,size,az,range(-1.14,.48),range(-.64,.71),light,leafGreen,az);
            const edge=turn(bud,az,w*.33,.13);
            card("shadeleaf",edge.x,edge.y,edge.z,w*.58,w*.69,az+1.21,-.42,.24,light*1.08,leafGreen,az);
          }
        }
      }
      // A leader rises above the forks; a slight lean and smaller terminal sprays keep the skyline porous.
      const stem=turn(high,a-.67,r*.16,h*.19),tip=turn(stem,a+.52,r*.23,h*.135);
      wood([high,stem,tip],[rad*.51,rad*.26,rad*.051],10);
      for(let j=0;j<34;j++){
        const t=random(),y=stem.clone().lerp(tip,t),az=a+j*2.39,rise=h*range(.031,.077);
        const bud=turn(y,az,r*(1-t*.52)*range(.16,.49),rise),w=r*range(.28,.46);
        if(j%2===0)wood([y,bud],[rad*.12,.012],6);
        card(j%3?"streetleaf":"musicSpray",bud.x,bud.y,bud.z,w,w*.93,az,-.62+.73*random(),range(-.73,.71),sunny*range(.86,1.12),leafGreen,az);
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
    const woodMat=bark.clone();woodMat.name="音乐厅路口树皮与涂白";
    woodMat.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 trunkPos;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ntrunkPos=position;");
      s.fragmentShader="varying vec3 trunkPos;\n"+s.fragmentShader.replace("#include <map_fragment>",
        "#include <map_fragment>\nfloat wear=sin(trunkPos.z*43.+trunkPos.x*19.)*.014+cos(trunkPos.x*6.-trunkPos.z*5.)*.025;float wash=(1.-smoothstep(.70,.75,trunkPos.y+wear+.082*sin(trunkPos.z*.81)))*smoothstep(.04,.16,trunkPos.y);vec3 lime=vec3(.71,.716,.65)*(.69+.44*diffuseColor.r);diffuseColor.rgb=mix(diffuseColor.rgb*.91,lime,wash*.94);");
    };
    const mesh=new T.Mesh(geo,woodMat);mesh.name="音乐厅南侧分杈行道树";mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
    return new Set(near);
  }
  window.CampusMusicJunction={create,stops,buildEngineering,plantAvenue};
})();
