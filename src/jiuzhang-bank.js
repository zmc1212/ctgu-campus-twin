// East bank beside the administration building. All dimensions are in campus-map units.
(() => {
  const T=window.THREE, mix=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;
  const library=CAMPUS.buildings.find(b=>b.id==="library");
  const sections=CAMPUS.jiuzhangBanks.map(([y,w,e])=>[y-library.y,w-library.x,e-library.x]);
  const slope=(i,k)=>{
    const a=sections[i-1],b=sections[i],c=sections[i+1];
    if(!a) return (c[k]-b[k])/(c[0]-b[0]);
    if(!c) return (b[k]-a[k])/(b[0]-a[0]);
    const left=(b[k]-a[k])/(b[0]-a[0]),right=(c[k]-b[k])/(c[0]-b[0]);
    return left*right>0?2*left*right/(left+right):0;
  };
  const tangents=sections.map((_,i)=>[0,slope(i,1),slope(i,2)]);
  function bankLine(z,k) {
    if(z<=sections[0][0]) return sections[0][k];
    const i=sections.findIndex(row=>row[0]>=z);
    if(i<0) return sections[sections.length-1][k];
    const a=sections[i-1],b=sections[i],span=b[0]-a[0],t=(z-a[0])/span,s=1-t;
    return s*s*(1+2*t)*a[k]+t*s*s*span*tangents[i-1][k]+t*t*(3-2*t)*b[k]-s*t*t*span*tangents[i][k];
  }

  const stops={
    "admin-reach":{place:"行政楼 · 东岸溪弯",section:"teaching",hint:"从坡上树木之间看行政楼的竖排楼名，右转沿水可以走到九章桥"},
    "bridge-approach":{place:"求索溪 · 九章桥北岸道",section:"river",hint:"顺着收窄的水面向前，桥墙前的东岸石阶通往路面"},
    "jiuzhang-foot":{place:"九章桥 · 东岸阶下",section:"river",hint:"面前石阶横向上岸，登顶后向右接桥头人行道"},
    "jiuzhang-landing":{place:"九章桥 · 东岸上岸路口",section:"river",hint:"正前方是桥北人行道，直走过溪，到西桥头可向右看九章桥名石"},
    "jiuzhang-marker":{place:"九章桥 · 西桥头",section:"river",hint:"桥名石立在西岸阶顶，向左转回到桥头路口，过街后沿大学路向南可到理科楼"},
  };
  function create({channel,halfWater,quayPath,upperPath,naturalGround}) {
    const road=CAMPUS.roads.find(r=>r.id==="jiuzhang-road");
    const avenue=CAMPUS.roads.find(r=>r.id==="university-road").points;
    const zRoad=road.points.find(([x])=>x===775)[1]-library.y;
    const face=zRoad-road.width/2,back=zRoad+road.width/2,stairsZ=face-1.16;
    const shore=(z,sign)=>channel(z)+sign*halfWater(z);
    const curbWidth=1.02,halfStair=1.05,top=.47;
    const near=2.70,far=7.30,count=12,run=(far-near)/count;
    function flight(side) {
      const waterX=shore(stairsZ,side),low=side===1?naturalGround(quayPath(stairsZ),stairsZ)+.024:-.35;
      return {side,waterX,low,first:waterX+side*near,last:waterX+side*far};
    }
    const east=flight(1),west=flight(-1),ends=[west,east];
    const edge=z=>shore(z,1);
    const roadLevel=x=>top-.36*Math.max(1-smooth(x,west.last-50,west.last-21),smooth(x,east.last+2,east.last+17));
    const walkZ=face+curbWidth*.52;
    const northRoad={start:-114,end:92};
    const street=window.CampusScienceAvenue.create({avenueX,roadLevel,face,back,walkZ,west});
    const avenueHalf=z=>z<northRoad.end?mix(5.65,3.65,smooth(z,43,northRoad.end)):
      mix(3.65,4.7,smooth(z,northRoad.end,street.walkStart));
    const onApproachRoad=(x,z)=>z>=northRoad.start && z<face && Math.abs(x-avenueX(z))<=avenueHalf(z);
    const atBridgeRail=x=>x>=west.last-.13 && x<=east.last+.13;
    function tread(f,d) { return mix(f.low,top,Math.min(count,Math.floor((d-near)/run)+1)/count); }
    function upperFloor(x,z) {
      return mix(naturalGround(x,z)+.024,top,smooth(z,stairsZ-6.0,stairsZ-halfStair));
    }
    function height(x,z) {
      const alongRoad=street.height(x,z);
      if(alongRoad!==null)return alongRoad;
      if(onApproachRoad(x,z))return street.grade(z);
      if(z>=stairsZ-6.0 && z<stairsZ-halfStair && Math.abs(x-upperPath(z))<.91) return upperFloor(x,z);
      if(z<stairsZ-halfStair-.02 || z>back+.01) return null;
      if(z>=face && z<=back && x>=-151 && x<=-49) {
        const road=roadLevel(x);
        return (z<=face+curbWidth || z>=back-curbWidth)?street.branchY(x,z):road-.082;
      }
      for(const f of ends) {
        const d=(x-f.waterX)*f.side;
        if(d>=far && d<=far+2.50 && z>=stairsZ-halfStair && z<=face+.01) return roadLevel(x);
        if(Math.abs(z-stairsZ)>halfStair+.001 || d<.31 || d>far) continue;
        return d<near?f.low:tread(f,d);
      }
      return null;
    }
    function ground(x,z,natural) {
      if(z>=window.CampusSouthBank.terrainStart)natural=street.junction.ground(x,z,natural);
      if(z>188.5 && z<street.art.end+1 && x<avenueX(z)-4.7 && x> -187)natural=Math.min(natural,.016);
      if(z<stairsZ-6.0 || z>back+3.5) return natural;
      if(z<=stairsZ+halfStair) {
        const lane=Math.abs(x-upperPath(z));
        natural=mix(upperFloor(x,z)-.024,natural,smooth(lane,.96,1.65));
        const verge=Math.hypot((x-west.last+.25)/2.6,(z-stairsZ+1.75)/2.0);
        natural=mix(top-.055,natural,smooth(verge,.35,1.50));
      }
      // Cut the bank before laying real treads. Blend the shoulders outside the retaining cheeks.
      for(const f of ends) {
        const d=(x-f.waterX)*f.side,away=Math.abs(z-stairsZ)-halfStair;
        if(d>.20 && d<far+3.25 && away<1.05) {
          const floor=d<near?f.low:d<far?tread(f,d):roadLevel(x);
          natural=mix(Math.min(natural,floor-.12),natural,Math.max(smooth(away,.06,1.05),smooth(d,far+2.50,far+3.25)));
        }
      }
      if(x>=-152 && x<=-48) {
        const outside=Math.max(face-z,z-back);
        natural=mix(Math.min(natural,roadLevel(x)-.18),natural,smooth(outside,.02,1.10));
      }
      return natural;
    }
    function canWalk(x,z) {
      if(street.canWalk(x,z) || onApproachRoad(x,z))return true;
      if(z>=face+.14 && z<=face+curbWidth-.13 && x>=west.last-4.1 && x<=-60.2) return true;
      if(z>=back-curbWidth && z<=back-(atBridgeRail(x)?.31:0) && x>=street.crossX-1.18 && x<=-60.2 &&
        (x<=street.westEdge || x>=street.eastEdge))return true;
      const f=x>(east.waterX+west.waterX)*.5?east:west;
      const d=(x-f.waterX)*f.side,dz=z-stairsZ;
      if(d>=far+.02 && d<far+2.26 && dz>=-halfStair+.13 && z<=walkZ+.15) return true;
      if(Math.abs(dz)<halfStair-.12 && d>=.53 && d<far+.30) return true;
      if(z>=face-.14 || z<91.6) return false;
      if(f.side<0) return false;
      if(x>=edge(z)+.53 && x<=edge(z)+2.65) return true;
      // At the stone cheek the upper lane leads onto the landing, without stepping over it.
      return Math.abs(x-upperPath(z))<.77 && (z<stairsZ-halfStair-.12 || d>far+.13);
    }
    function canCross(ox,oz,x,z) {
      if(!street.art.canCross(ox,oz,x,z))return false;
      return oz===z || [face,back].every(edge=>{
        if((oz-edge)*(z-edge)>0)return true;
        return !atBridgeRail(mix(ox,x,(edge-oz)/(z-oz)));
      });
    }
    function region(x,z) {
      const alongRoad=street.region(x,z);
      if(alongRoad)return alongRoad;
      if(onApproachRoad(x,z))return z>=street.walkStart?"science-crossing":"river";
      if(z<=94.5 || z>back+.10) return null;
      if(z>stairsZ-1.45 && x<channel(stairsZ)) return "jiuzhang-marker";
      if(z>=face+.01 || (z>stairsZ-1.5 && x>=east.last-.3)) return "jiuzhang-landing";
      if(z>=stairsZ-2.5) return "jiuzhang-foot";
      return z<112.3?"admin-reach":"bridge-approach";
    }
    const admin=CAMPUS.buildings.find(b=>b.id==="administration"),gable=admin.x-library.x-admin.w/2;
    Object.assign(stops["admin-reach"],{x:quayPath(106.8)-.38,z:106.8,look:[gable,5.24,admin.y-library.y+.8]});
    Object.assign(stops["bridge-approach"],{x:quayPath(117.5)-.16,z:117.5,look:[east.waterX+.35,.32,face]});
    Object.assign(stops["jiuzhang-foot"],{x:east.waterX+1.46,z:stairsZ,look:[east.last+.8,top+1.03,stairsZ]});
    Object.assign(stops["jiuzhang-landing"],{x:east.last+1.35,z:walkZ,look:[west.last-.5,top+.96,walkZ]});
    Object.assign(stops["jiuzhang-marker"],{x:west.last-1.48,z:face-.34,look:[west.last-.23,1.17,stairsZ-1.55]});
    function rawAvenueX(z) {
      const y=z+library.y,i=avenue.findIndex(p=>p[1]>=y);
      if(i<1) return -101.35;
      const a=avenue[i-1],b=avenue[i];
      const surveyed=mix(a[0],b[0],(y-a[1])/(b[1]-a[1]))-library.x;
      const blend=z<northRoad.end?1-smooth(z,49,northRoad.end):smooth(z,northRoad.end,117);
      return mix(-101.35,surveyed,blend);
    }

    function avenueX(z){
      return mix(rawAvenueX(zRoad),rawAvenueX(z),smooth(Math.abs(z-zRoad),4.1,11));
    }

    function build(scene,m,crossSection) {
      const group=new T.Group();group.name="九章桥与两岸石阶";scene.add(group);
      function mesh(name,g,material) {
        const item=new T.Mesh(g,material);item.name=name;item.castShadow=item.receiveShadow=true;group.add(item);return item;
      }
      // Build faces in world space so the quarry courses and cap joints keep their scale.
      const batches=new Map();
      function quad(name,mat,a,b,c,d,tile=1.4) {
        if(!batches.has(name))batches.set(name,{mat,p:[],uv:[]});
        const {p,uv}=batches.get(name),normal=new T.Vector3(...c).sub(new T.Vector3(...b))
          .cross(new T.Vector3(...a).sub(new T.Vector3(...b)));
        const ax=Math.abs(normal.x),ay=Math.abs(normal.y),az=Math.abs(normal.z);
        for(const point of [a,b,c,a,c,d]){
          p.push(...point);
          uv.push((ax>az && ax>ay?point[2]:point[0])/tile,(ay>ax && ay>az?point[2]:point[1])/tile);
        }
      }
      function slab(name,mat,x1,x2,z1,z2,hi,lo,tile) {
        const l=Math.min(x1,x2),r=Math.max(x1,x2),a=[l,hi,z1],b=[l,hi,z2],c=[r,hi,z2],d=[r,hi,z1];
        quad(name,mat,a,b,c,d,tile);
        const under=p=>[p[0],lo,p[2]];
        for(const [u,v] of [[a,d],[d,c],[c,b],[b,a]])quad(name,mat,u,v,under(v),under(u),tile);
      }
      const samples=window.CampusNorthGate.surfaceMaps();
      const quarry=(map,color,bumpScale)=>new T.MeshStandardMaterial({map,bumpMap:map,bumpScale,
        color,side:T.DoubleSide,roughness:.94,envMapIntensity:.33});
      // Real stone samples carry the mineral colour. Lay the joints in world units to avoid
      // mirroring an entire photographed block, including its original shadow, on every tread.
      function dressedStone(pattern,map) {
        const mat=quarry(map,0xffffff,.011);
        mat.onBeforeCompile=s=>{
          s.vertexShader="varying vec3 vQuarryP; varying vec3 vQuarryN;\n"+s.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\nvQuarryP=position; vQuarryN=normal;");
          s.fragmentShader=`varying vec3 vQuarryP; varying vec3 vQuarryN;
            float jiHash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
            float jiNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(jiHash(i),jiHash(i+vec2(1,0)),f.x),mix(jiHash(i+vec2(0,1)),jiHash(i+1.),f.x),f.y);}
          `+s.fragmentShader.replace("#include <map_fragment>",`
            vec3 p=vQuarryP,n=abs(vQuarryN);
            vec2 uv=n.y>.68?p.xz:n.x>.68?p.zy:p.xy;
            float aa=max(fwidth(uv.x),fwidth(uv.y)),grit=(jiHash(floor(uv*126.))-.5)*(1.-smoothstep(.003,.017,aa));
            float recorded=dot(texture2D(map,uv*.62+vec2(.23,.45)).rgb,vec3(.25,.56,.19));
            float weather=jiNoise(uv*1.73+.19)+.40*jiNoise(uv*5.67-.43);
            ${pattern==="wall"?`
              vec2 st=uv*vec2(3.27,4.75)+.42*vec2(jiNoise(uv*5.24),jiNoise(uv*4.71+.30))
                +.109*vec2(jiNoise(uv*16.4+.83),jiNoise(uv*13.71));
              vec2 cell=floor(st),f=fract(st);float first=8.,next=9.,chosen=0.;
              for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
                vec2 off=vec2(float(i),float(j)),s0=cell+off;
                vec2 v=off+.15+.70*vec2(jiHash(s0),jiHash(s0+vec2(17.,39.)))-f;
                float d=dot(v,v);
                if(d<first){next=first;first=d;chosen=jiHash(s0+9.);}
                else next=min(next,d);
              }
              float gap=next-first,inside=smoothstep(.022,.13+min(aa,.07),gap);
              vec3 rock=mix(vec3(.142,.144,.128),vec3(.299,.28,.247),chosen);
              vec2 shard=vec2(uv.x*.46+uv.y*.21,uv.y*.61-uv.x*.17)+vec2(chosen*.89,chosen*.68);
              float faceGrain=dot(texture2D(map,shard).rgb,vec3(.27,.54,.19));
              float fissure=jiNoise(uv*vec2(9.,4.2)+.43)+.35*jiNoise(uv*22.);
              vec3 mortar=vec3(.105,.105,.093)*(.72+.37*weather);
              vec3 colour=mix(mortar,rock*(.50+.20*weather+.50*faceGrain+.165*fissure+.26*grit),inside);
              float rain=jiNoise(uv*vec2(9.4,1.6))*.68+.32*jiNoise(uv*vec2(21.,3.4));
              colour*=1.-(.12+.25*(1.-smoothstep(-.88,-.23,p.y)))*rain;
              float stoneRelief=.013*inside+.005*faceGrain+.005*fissure;
            `:pattern==="sidewalk"?`
              vec2 grid=uv/.187,edge=abs(fract(grid+.5)-.5)*.187;
              float seam=1.-smoothstep(.001,.0036+aa*.52,min(edge.x,edge.y));
              float variation=jiHash(floor(grid));
              vec3 colour=vec3(.52,.515,.47)*(.93+.12*variation+.07*weather+.05*grit)*(1.-.42*seam*(1.-smoothstep(.03,.12,aa)));
            `:`
              float joint=abs(fract(p.z/1.69+.48*floor(p.x/.3833)+.5)-.5)*1.69;
              float seam=(1.-smoothstep(.002,.007+aa*.58,joint))*(1.-smoothstep(.018,.075,aa));
              vec3 base=${pattern==="cap"?"vec3(.232,.235,.217)":"vec3(.40,.395,.368)"};
              vec3 colour=base*(.80+.15*weather+.25*recorded+.14*grit)*(1.-.19*seam);
            `}
            diffuseColor.rgb*=colour;`);
          if(pattern==="wall")s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>",`
            #include <normal_fragment_maps>
            vec3 dpX=dFdx(-vViewPosition),dpY=dFdy(-vViewPosition);
            vec3 tX=cross(dpY,normal),tY=cross(normal,dpX);
            float det=dot(tX,dpX);
            normal=normalize(normal-sign(det)*(dFdx(stoneRelief)*tX+dFdy(stoneRelief)*tY)/max(abs(det),.0000001));`);
        };
        mat.customProgramCacheKey=()=>"jiuzhang-"+pattern;
        return mat;
      }
      const treadMat=dressedStone("step",samples.bridgeGranite);
      const shoulder=dressedStone("cap",samples.bridgeCap);
      const wall=dressedStone("wall",samples.bridgeRubble);
      const topRail=m.screen.clone();topRail.color.setHex(0x302c31);
      const yellow=m.bridgeRail.clone();yellow.color.setHex(0xbb8f43);
      const white=m.curbstone.clone();white.color.setHex(0xddd6c6);
      const paving=dressedStone("sidewalk",samples.bridgeGranite);
      const pastJunction=x=>5*(1-smooth(x,-156,-118));
      // Leave the opening through both bridge pavements at University Road. Ramps on its
      // two corners share the same profile as the walking surface and the road's crown.
      const spans=[];
      for(const [from,to] of [[-210,street.westEdge],[street.eastEdge,-49]]){
        for(let x=from;x<to-.0001;){
          const end=Math.min(to,x+(Math.abs(x-street.axis)<13?.16:1));
          spans.push([x,end]);x=end;
        }
      }
      function roadBand(name,mat,z1,z2,down,sidewalk=false){
        const n=sidewalk?8:1;
        for(const [x,end] of spans)for(let j=0;j<n;j++){
          const near=mix(z1,z2,j/n),far=mix(z1,z2,(j+1)/n);
          const point=(v,z)=>[v,sidewalk?street.branchY(v,z):roadLevel(v)-down,z+pastJunction(v)];
          quad(name,mat,point(x,near),point(x,far),point(end,far),point(end,near),1.85);
        }
      }
      roadBand("九章桥北侧人行道",paving,face,face+curbWidth,0,true);
      roadBand("九章桥南侧人行道",paving,back-curbWidth,back,0,true);
      roadBand("九章桥车行道",m.asphalt,face+curbWidth,back-curbWidth,.082);
      for(const z of [face+curbWidth,back-curbWidth])for(const [x,end] of spans) {
        const a=street.branchY(x,z),b=street.branchY(end,z),za=z+pastJunction(x),zb=z+pastJunction(end);
        quad("路缘石",m.riverCap,[x,a,za],[end,b,zb],[end,roadLevel(end)-.089,zb],[x,roadLevel(x)-.089,za],1.2);
      }
      const spanL=west.waterX-.44,spanR=east.waterX+.38;
      for(const [wallZ,dir] of [[face,-1],[back,1]]) {
        // Short flat span. The abutments retain each flight; the stream remains open below the soffit.
        slab("九章桥砌石侧墙",wall,west.last-2.3,spanL,wallZ-.15,wallZ+.15,top-.11,-1.57,1.35);
        slab("九章桥砌石侧墙",wall,spanR,east.last+2.3,wallZ-.15,wallZ+.15,top-.11,-1.57,1.35);
        slab("九章桥过水孔顶梁",wall,spanL,spanR,wallZ-.15,wallZ+.15,top-.11,-.22,1.35);
        slab("桥侧压顶",shoulder,west.last-2.35,east.last+2.35,wallZ-.18,wallZ+.18,top+.028,top-.12);
        const rz=wallZ-dir*.13,lo=west.last-.03,hi=east.last+.03;
        const panels=Math.round((hi-lo)/1.42),pitch=(hi-lo)/panels;
        for(let j=0;j<=panels;j++) {
          const x=lo+j*pitch;
          slab(j%2?"桥栏黄立柱":"桥栏黑立柱",j%2?yellow:topRail,x-.043,x+.043,rz-.04,rz+.04,top+.64,top+.016);
          slab("桥栏底脚",topRail,x-.069,x+.069,rz-.062,rz+.062,top+.066,top+.018);
        }
        for(const [h,t,material] of [[.62,.059,topRail],[.368,.028,yellow],[.156,.027,yellow]])
          slab(h>.5?"黑色桥栏扶手":"赭黄栏杆横档",material,lo-.06,hi+.06,rz-.033,rz+.033,top+h+t*.5,top+h-t*.5);
      }
      quad("九章桥梁底",wall,[spanL,-.20,face],[spanR,-.20,face],[spanR,-.20,back],[spanL,-.20,back],1.85);
      for(const f of ends) {
        const sx=d=>f.waterX+f.side*d,z1=stairsZ-halfStair,z2=stairsZ+halfStair;
        // Apron overlaps the longitudinal quay only on the west, which has its own elevation.
        const apronStart=f.side===1?2.50:.31;
        slab("九章桥阶下平台",treadMat,sx(apronStart),sx(near),z1,z2,f.low+.002,f.low-.16);
        for(let i=0;i<count;i++){
          const a=near+i*run,b=near+(i+1)*run,y=mix(f.low,top,(i+1)/count);
          slab("九章桥石阶踏面",treadMat,sx(a),sx(b),z1,z2,y,y-(top-f.low)/count-.09,1.55);
          slab("石阶前沿",white,sx(a+.006),sx(a+.036),z1+.009,z2-.009,y+.002,y-.024);
          slab("阶侧挡土矮墙",shoulder,sx(a),sx(b),z1-.15,z1-.025,y+.115,f.low-.22);
        }
        slab("九章桥上岸平台",paving,sx(far),sx(far+2.48),z1,face+.004,top,Math.min(-.20,f.low),1.85);
      }
      // A slate marker on the west verge, beside the top of the steps.
      const stoneX=west.last-.23,stoneZ=stairsZ-1.55;
      const sides=96,rings=49,profile=[
        [-.12,.527,.272,-.034],[.10,.522,.284,-.031],[.43,.481,.274,-.022],[.71,.428,.249,-.005],
        [1.01,.375,.229,.024],[1.24,.345,.205,.043],[1.39,.305,.181,.049],[1.49,.230,.139,.035],
        [1.565,.125,.091,.012],[1.59,.045,.036,-.004]
      ];
      const radii=new T.CatmullRomCurve3(profile.map(([y,x,z])=>new T.Vector3(x,y,z)),false,"catmullrom",.46);
      const positions=[],uv=[],indices=[],stoneGeo=new T.BufferGeometry();
      const cutFace=new T.MeshStandardMaterial({map:samples.jiuzhangFace,normalMap:samples.markerNormal,
        normalScale:new T.Vector2(.93,.93),color:0xf8f7f4,roughness:.80,envMapIntensity:.28});
      const edgeStone=quarry(samples.markerGrain,0xd7d9d3,.009);
      for(let i=0;i<=rings;i++){
        const t=i/rings,{x:rx,y,z:rz}=radii.getPoint(t),step=t*(profile.length-1),k=Math.min(profile.length-2,Math.floor(step));
        const off=mix(profile[k][3],profile[k+1][3],step-k);
        for(let j=0;j<=sides;j++){
          const angle=j*2*Math.PI/sides,c=Math.cos(angle),s=Math.sin(angle);
          const worn=1+.034*Math.sin(3*angle+.73+y)+.019*Math.sin(5*angle-.45-y*1.38)+.008*Math.sin(10*angle+y*4.1);
          const x=off+rx*Math.sign(c)*Math.pow(Math.abs(c),.71)*worn;
          const inset=.027*(1-smooth(y,.28,.76))*Math.exp(-(((x+.26)/.105)**2));
          const z=(rz*Math.sign(s)*Math.pow(Math.abs(s),.49)-inset)*worn;
          positions.push(x,y,z);uv.push((x+.518)/1.047,(y+.068)/1.69);
        }
      }
      for(let material=0;material<2;material++){
        const first=indices.length;
        for(let i=0;i<rings;i++)for(let j=0;j<sides;j++){
          if((Math.sin((j+.5)*2*Math.PI/sides)>.32)!==(material===0)) continue;
          const a=i*(sides+1)+j,b=a+sides+1;
          indices.push(a,b,b+1,a,b+1,a+1);
        }
        stoneGeo.addGroup(first,indices.length-first,material);
      }
      const crown=positions.length/3,last=rings*(sides+1),start=indices.length;
      positions.push(-.006,1.593,0);uv.push(.49,.998);
      for(let j=0;j<sides;j++)indices.push(last+j,crown,last+j+1);
      stoneGeo.addGroup(start,indices.length-start,1);
      stoneGeo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      stoneGeo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));stoneGeo.setIndex(indices);stoneGeo.computeVertexNormals();
      const stone=mesh("九章桥桥名石",stoneGeo,[cutFace,edgeStone]);
      stone.position.set(stoneX,top-.037,stoneZ);stone.rotation.y=-.77;
      // The west-bank ball courts sit behind the avenue and below the trees framing 理科楼.
      const field=CAMPUS.fields.find(f=>f.name==="西苑篮球场"),cx=field.x-library.x,cz=field.y-library.y;
      const fx=cx+field.w*.5,fz=cz+field.d*.5;
      const court=m.asphalt.clone();court.color.setHex(0x788a75);
      const meshGreen=new T.MeshStandardMaterial({color:0x486550,roughness:.78});
      const line=m.marking.clone();line.color.setHex(0xe2e1cb);
      slab("西苑篮球场地面",court,cx-field.w*.5,fx,cz-field.d*.5,fz,.041,.006,4.5);
      for(let n=0;n<5;n++){
        const z=fz-8.25-n*15.4;
        for(const x of [fx-1.83,fx-16.88]) {
          slab("篮球场边线",line,x-.025,x+.025,z-6.9,z+6.9,.046,.042);
          const pole=x+(x>fx-6?.62:-.62);
          slab("场边球架",meshGreen,pole-.056,pole+.056,z-.056,z+.056,1.86,.046);
          slab("球框支架",meshGreen,Math.min(pole,x),Math.max(pole,x),z-.042,z+.042,1.84,1.77);
          slab("篮板",m.curbstone,x-.04,x+.04,z-.48,z+.48,2.13,1.57);
        }
        for(const zz of [z-6.9,z+6.9])slab("篮球场边线",line,fx-16.88,fx-1.83,zz-.025,zz+.025,.046,.042);
      }
      for(let z=cz-field.d*.5;z<=fz;z+=2.76)
        slab("球场围网立柱",meshGreen,fx-.04,fx+.04,z-.04,z+.04,1.95,.02);
      const fenceCanvas=document.createElement("canvas");fenceCanvas.width=fenceCanvas.height=96;
      const pen=fenceCanvas.getContext("2d");pen.strokeStyle="#415c49";pen.lineWidth=2.9;
      for(const shift of [-96,0,96]){
        pen.beginPath();pen.moveTo(shift,0);pen.lineTo(shift+96,96);pen.moveTo(shift+96,0);pen.lineTo(shift,96);pen.stroke();
      }
      const chain=new T.CanvasTexture(fenceCanvas);chain.wrapS=chain.wrapT=T.RepeatWrapping;chain.encoding=T.sRGBEncoding;
      const weave=new T.MeshStandardMaterial({map:chain,side:T.DoubleSide,alphaTest:.14,roughness:.90});
      quad("大学路西侧球场围网",weave,[fx,.05,cz-field.d*.5],[fx,1.9,cz-field.d*.5],[fx,1.9,fz],[fx,.05,fz],.164);
      for(const [name,{mat,p,uv}] of batches) {
        const geom=new T.BufferGeometry();
        geom.setAttribute("position",new T.Float32BufferAttribute(p,3));geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
        geom.computeVertexNormals();mesh(name,geom,mat);
      }
      function avenueBand(name,material,offset1,offset2,lift) {
        const profile=z=>{
          const axis=avenueX(z),half=avenueHalf(z);
          const level=street.grade(z);
          return [offset1,offset2].map(o=>[axis+o*half,level+lift]);
        };
        profile.width=2;crossSection(group,material,northRoad.end,street.junction.sceneryEnd,.65,2.9,profile).name=name;
      }
      avenueBand("大学路南段",m.asphalt,-1,1,0);
      street.build(group,m,crossSection,paving,samples);
    }
    return {height,ground,canWalk,canCross,upperFloor,region,build,street,face,back,stairsZ,walkZ,east,west,top,near,far,run,count,
      avenueX,avenueHalf,northRoad,onApproachRoad};
  }
  window.CampusJiuzhang={bankLine,create,stops,southTip:sections.at(-1)[0]};
})();
