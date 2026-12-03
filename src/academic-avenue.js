(() => {
  const T=window.THREE;
  const {clamp,lerp,smoothstep}=T.MathUtils;
  function create({local,plan,bearing,grade,streetCenter,halfRoad,spline,crossZ,secondCrossZ,nearBuilding,plazaWestRoad}) {
    const records=window.CAMPUS.buildings;
    const hydro=window.CampusHydroWalk.create({local,plan,grade});
    function site(id,name,angle,w,d) {
      const b=records.find(v=>v.id===id),[x,z]=local(b.x,b.y);
      const yaw=-bearing-T.MathUtils.degToRad(angle??b.angle??0),cs=Math.cos(yaw),sn=Math.sin(yaw);
      const toWorld=(u,v)=>[x+cs*u+sn*v,z-sn*u+cs*v];
      const toBuilding=(px,pz)=>[cs*(px-x)-sn*(pz-z),sn*(px-x)+cs*(pz-z)];
      return {id,name,x,z,w:w??b.w,d:d??b.d,h:b.h,base:grade(z),yaw,toWorld,toBuilding};
    }
    const electric=site("electric-science","电气科学楼"),info=site("information-science","信息科学楼");
    const reception=site("reception","接待中心",90,26,30), sites=[electric,info,reception];
    const padFront=[4.6,4.3,4.8], fronts=[1,-1,1];
    const entries=[-electric.w*.39,-info.w*.12+4.78,-reception.w*.18];
    const stepsStart=[1.72,2.33,2.49], stepsWidth=[7.58,8.61,reception.w*.49+.33];
    const frames=sites.map((s,i)=>{
      const halfW=s.w/2+1.03, lo=-s.d/2-(fronts[i]<0?padFront[i]:.84),
        hi=s.d/2+(fronts[i]>0?padFront[i]:.84);
      return {s,i,halfW,lo,hi};
    });
    function frameAt(x,z,margin=0) {
      for(const f of frames) {
        const {s,halfW,lo,hi}=f;
        if(Math.abs(x-s.x)>34+margin || Math.abs(z-s.z)>34+margin) continue;
        const [u,v]=s.toBuilding(x,z);
        const distance=Math.max(Math.abs(u)-halfW,lo-v,v-hi);
        if(distance<=margin) return {s,i:f.i,u,v,distance};
      }
      return null;
    }
    const clearBuilding=(x,z)=>!frameAt(x,z,1.30);
    // Paving between the two wings follows both façades' bearings and meets their aprons.
    function courtEdges(px) {
      const a=T.MathUtils.degToRad(-2.8),b=T.MathUtils.degToRad(-11);
      return [341+(px-739)*Math.tan(a)+(electric.d/2+4.55)/Math.cos(a),
        364+(px-741)*Math.tan(b)-(info.d/2+4.25)/Math.cos(b)];
    }
    const courtWest=708.5,courtEast=759.5;
    // Ease out of Yunlin Road, then share the Hydro driveway grade at the overlap.
    const westRoadHeight=(x,z)=>hydro.frontRoadHeight(x,z)+lerp(-.030,.012,smoothstep(plan(x,z)[1],329,335.5));
    function courtLevel(x,z,px,py,n,s) {
      const inner=lerp(electric.base,info.base,clamp((py-n)/(s-n),0,1))+.014;
      return lerp(westRoadHeight(x,z)-.021,inner,smoothstep(px,711.2,715));
    }
    function courtAt(x,z,margin=0) {
      if(x<29-margin || x>93+margin || z> -82+margin || z< -146-margin) return;
      const [px,py]=plan(x,z);
      if(px<courtWest-margin || px>courtEast+margin) return;
      const [n,s]=courtEdges(px);
      const edge=Math.max(courtWest-px,px-courtEast,n-py,py-s);
      if(edge>margin) return;
      return {edge,height:courtLevel(x,z,px,py,n,s)};
    }
    const courtHeight=(x,z)=>courtAt(x,z)?.height;
    // Intersect the plan polygon with the far end of this model before rounding the banks.
    const north=window.CAMPUS.waters.find(w=>w.id==="qiusuo-north").points;
    const middle=window.CAMPUS.waters.find(w=>w.id==="qiusuo-center").points;
    const joint=north.findIndex(p=>p[1]===565);
    const waterPlan=[...north.slice(0,joint+1),...middle.slice(1,-1),...north.slice(joint+1)];
    const outline=[];
    waterPlan.forEach((p,i)=>{
      const q=waterPlan[(i+1)%waterPlan.length];
      if(p[1]<=592) outline.push(local(...p));
      if((p[1]>592)!==(q[1]>592)) outline.push(local(lerp(p[0],q[0],(592-p[1])/(q[1]-p[1])),592));
    });
    const shore=spline(outline,410,true);
    const segments=shore.map(([x,z],i)=>{
      const [u,v]=shore[(i+1)%shore.length],dx=u-x,dz=v-z;
      return {x,z,u,v,dx,dz,l:dx*dx+dz*dz};
    });
    const bounds=new T.Box2().setFromPoints(shore.map(p=>new T.Vector2(...p))).expandByScalar(5);
    const level=Math.min(...shore.map(p=>grade(p[1])))-.60;
    const sports=window.CampusSportsReach.create({local,plan,bearing,grade,shore,level,spline,westRoad:plazaWestRoad});
    function creekDistance(x,z) {
      if(x<bounds.min.x || x>bounds.max.x || z<bounds.min.y || z>bounds.max.y) return 12;
      let near=80,inside=false;
      for(const {x:a,z:b,u,v,dx,dz,l} of segments) {
        if((b>z)!==(v>z) && x<a+(z-b)*dx/dz) inside=!inside;
        if(Math.abs(z-b)>10 && Math.abs(z-v)>10) continue;
        const t=clamp(((x-a)*dx+(z-b)*dz)/l,0,1);
        near=Math.min(near,(x-a-t*dx)**2+(z-b-t*dz)**2);
      }
      return Math.sqrt(near)*(inside?-1:1);
    }
    const bridge=(x,z)=>Math.abs(z-secondCrossZ(x))<4.13 && x> -39 && x< -16;
    function ground(x,z,land) {
      if(z> -41) return land;
      const dist=creekDistance(x,z);
      let y=dist<0?level-.18-Math.min(-dist*.55,1.12):
        lerp(level-.18,land,smoothstep(dist,0,2.95));
      const courtyard=frameAt(x,z,3.65);
      if(courtyard) y=lerp(courtyard.s.base-.09,y,smoothstep(courtyard.distance,0,3.65));
      const court=courtAt(x,z,1.62);
      if(court)y=lerp(Math.min(y,court.height-.10),y,smoothstep(court.edge,.92,1.62));
      return hydro.ground(x,z,sports.ground(x,z,y));
    }

    const mouthZ=local(799.5,356.2)[1];
    const frontLane=spline([[streetCenter(mouthZ)+halfRoad(mouthZ)+2.41,mouthZ],
      ...[[781,349.3],[772,346.4],[760,349],[757.5,350.2]].map(p=>local(...p))],63);
    const alley=window.CAMPUS.roads.find(road=>road.id==="science-west-lane");
    const westRoad={p:spline(alley.points.map(p=>local(...p)),72),r:alley.width*.5,name:"科学楼西侧院路",
      material:"asphalt",height:westRoadHeight};
    const eastBank=spline([[823.4,338.9],[826.9,350],[827.0,360],[823,372],[825.1,384],[826,389],
      [822.8,399],[816.1,411],[807.8,424],[804.5,430]].map(p=>local(...p)),104);
    const arrival=spline([[826.0,354.0],[832.6,354.4],[839,355.6],[847,355.8]].map(p=>local(...p)),32);
    const paths=[westRoad,{p:frontLane,r:1.48,name:"两栋科学楼之间的院路"},
      {p:eastBank,r:.95,name:"求索溪北段岸道"},{p:arrival,r:1.4,name:"接待中心入口步道"},...sports.paths];
    function nearest(path,x,z) {
      let best=Infinity, height=0;
      for(const e of path.edges) {
        const a=x-e.x,b=z-e.z,t=clamp((a*e.dx+b*e.dz)/e.l,0,1);
        const d=(a-t*e.dx)**2+(b-t*e.dz)**2;
        if(d<best){best=d;height=lerp(e.y,e.y1,t);}
      }
      return {d:Math.sqrt(best),height};
    }
    for(const path of paths) {
      path.bounds=new T.Box2().setFromPoints(path.p.map(p=>new T.Vector2(...p))).expandByScalar(path.r+1.65);
      path.heights=path.p.map(([x,z],i)=>{
        if(path.height) return path.height(x,z,i);
        const base=grade(z)-.064;
        const rise=smoothstep(Math.abs(x-streetCenter(z))-halfRoad(z),2.7,9)*smoothstep(Math.abs(z-crossZ(x)),4.2,9.1);
        const y=ground(x,z,base+rise*(.13+.13*Math.sin(x*.26+z*.08)+.12*Math.cos(z*.21)));
        const pad=frameAt(x,z,1.20);
        const court=courtHeight(x,z);
        const ty=court!==undefined?court-.021:pad?lerp(pad.s.base+.018,y+.067,smoothstep(pad.distance,0,1.2)):y+.067;
        return path.p===frontLane?lerp(grade(z)+.105,ty,smoothstep(i,0,6)):ty;
      });
      path.edges=path.p.slice(1).map(([u,v],i)=>{
        const [x,z]=path.p[i],dx=u-x,dz=v-z;
        return {x,z,dx,dz,l:dx*dx+dz*dz,y:path.heights[i],y1:path.heights[i+1]};
      });
    }
    function pathAt(x,z,margin=0,roadMargin=margin) {
      for(const p of paths) {
        const b=p.bounds;
        if(x<b.min.x || x>b.max.x || z<b.min.y || z>b.max.y) continue;
        const near=nearest(p,x,z);
        const road=p===westRoad;
        if(near.d<p.r+(road?roadMargin:margin))
          return {...near,r:p.r,road,height:road?westRoadHeight(x,z):near.height};
      }
      return null;
    }
    function pathBed(x,z,y) {
      const p=pathAt(x,z,.70,1.65);
      if(!p)return y;
      if(p.road)return lerp(Math.min(y,p.height-.11),y,smoothstep(p.d,p.r+.92,p.r+1.65));
      return lerp(Math.min(y,p.height-.075),y,smoothstep(p.d,p.r,p.r+.70));
    }
    function walkingSurface(x,z) {
      const hydroFloor=hydro.height(x,z);
      const path=pathAt(x,z);
      if(hydroFloor!==null)return path?.road?Math.max(hydroFloor,path.height):hydroFloor;
      const athletics=sports.floor(x,z);
      if(athletics!==undefined) return athletics;
      const pad=frameAt(x,z);
      if(pad) {
        const {s,i,u,v}=pad,depth=fronts[i]*v-s.d/2-stepsStart[i];
        if(Math.abs(u-entries[i])<=stepsWidth[i]/2 && depth>=0 && depth<=1.3)
          return s.base+.076*Math.max(1,4-Math.floor(depth/1.3*4));
        return s.base+.018;
      }
      const court=courtHeight(x,z);
      return path?Math.max(path.height,court??-Infinity):court;
    }
    function canWalk(x,z) {
      const hydroPath=hydro.canWalk(x,z);
      if(hydroPath!==null)return hydroPath;
      const [px,py]=plan(x,z);
      if(py<327.6) return null;
      if(px<707.8)return px>=703 && py<383 && Boolean(pathAt(x,z));
      if(px>879 || !sports.publicLand(px,py)) return false;
      if(sports.deck(x,z)) return sports.bridgeClear(x,z);
      if(creekDistance(x,z)<.32 && !bridge(x,z)) return false;
      const f=frameAt(x,z);
      if(f && Math.abs(f.u)<f.s.w/2+.13 && Math.abs(f.v)<f.s.d/2+.13) return false;
      if(f?.s===electric && f.u> -3.78 && f.u<18.88 && f.v>electric.d/2+2.18 && f.v<electric.d/2+3.96) return false;
      return !nearBuilding(x,z,.17);
    }
    function openPlanting(x,z) {
      if(hydro.height(x,z,-.84)!==null)return false;
      if(z< -135 && !sports.clear(x,z) || !clearBuilding(x,z) || courtHeight(x,z)!==undefined || pathAt(x,z,1.05) || creekDistance(x,z)<.80 ||
        Math.abs(z-secondCrossZ(x))<4.95) return false;
      return !nearBuilding(x,z,1.4);
    }
    function stop(place,hint,p,q,height) {
      return {place,hint,x:p[0],z:p[1],look:[q[0],height,q[1]]};
    }
    const streetZ=-83.5, streetX=streetCenter(streetZ)+halfRoad(streetZ)+1.04;
    const stops={
      ...hydro.stops,
      "engineering-avenue":stop("云林路口南","顺大学路向校内走，右手的院路通向两栋科学楼",
        [streetX,streetZ],[streetCenter(-110)+13.5,-110],grade(-110)+1.69),
      "electrical-court":stop("电气科学楼前","看白色题名墙与开敞窗廊，沿楼前院路可走到信息科学楼",
        local(717.9,359.8),electric.toWorld(-5.4,4.55),electric.base+5.05),
      "information-court":stop("信息科学楼前","沿成排的窄窗可看到玻璃楼梯塔和挑出的入口雨棚",
        local(756.2,349.1),info.toWorld(-3.6,-5.4),info.base+5.3),
      "creek-avenue":stop("求索溪北段","沿水面望向接待中心，回到彩色人行道可继续向南",
        local(797.5,392.0),local(846.8,351.6),reception.base+3.48),
      "avenue-crossing":stop("综合训练馆北路口","沿大学路向南经过两座场馆，沿横路向西可到中心体育场北看台",
        local(776.7,429.1),local(824.5,442.2),grade(-171)+2.18),
      ...sports.stops
    };
    function region(x,z) {
      const hydroPlace=hydro.region(x,z);
      if(hydroPlace)return hydroPlace;
      const reach=sports.region(x,z);
      if(reach) return reach;
      const [px,py]=plan(x,z);
      if(py<337) return null;
      if(py>424.5) return "avenue-crossing";
      if(px<780 && py<382) {
        for(const key of ["electrical-court","information-court"])
          if(Math.hypot(x-stops[key].x,z-stops[key].z)<2.65) return key;
        const [u,v]=info.toBuilding(x,z);
        return Math.abs(v)<17.5 && Math.abs(u)<23?"information-court":"electrical-court";
      }
      return x<streetCenter(z)-halfRoad(z)-.12?"creek-avenue":"engineering-avenue";
    }

    function* build(scene,maps,samples,{surface,ribbon,strips,beside,terrain,asphalt}) {
      window.CampusAvenueFrontages.build(scene,sites,samples);
      yield;
      hydro.build(scene,maps,asphalt);
      yield;
      const attachPlaza=sports.build(scene,maps,{surface,ribbon,strips,terrain});
      yield;
      const quay=new T.MeshStandardMaterial({color:0xe5daca,map:maps.quay,roughness:.85,side:T.DoubleSide});
      const paving=new T.MeshStandardMaterial({color:0xbebbb0,map:maps.slabs,roughness:.91,side:T.DoubleSide});
      const courtPavers=new T.MeshStandardMaterial({color:0x9e9690,map:maps.slabs,roughness:.96,side:T.DoubleSide});
      const edging=new T.MeshStandardMaterial({color:0x9c9d90,roughness:.86,side:T.DoubleSide});
      const court=new T.PlaneGeometry(1,1,68,13);
      court.rotateX(-Math.PI/2);
      const {position,uv}=court.attributes;
      for(let i=0;i<position.count;i++) {
        const px=lerp(courtWest,courtEast,position.getX(i)+.5),[n,s]=courtEdges(px);
        const py=lerp(n,s,position.getZ(i)+.5),[x,z]=local(px,py);
        position.setXYZ(i,x,courtLevel(x,z,px,py,n,s),z);uv.setXY(i,x/1.72,z/1.72);
      }
      court.computeVertexNormals();
      surface(scene,"科学楼院内铺地",court,courtPavers);
      for(const {s,halfW,lo,hi} of frames) {
        const rows=[lo,hi].map(v=>[-halfW,halfW].map(u=>{const [x,z]=s.toWorld(u,v);return [x,s.base+.018,z];}));
        ribbon(scene,s.name+"前场铺地",paving,rows,1.20);
      }
      const apronBorder=new T.MeshStandardMaterial({color:0xa87862,map:maps.slabs,roughness:.95,side:T.DoubleSide});
      const apronWest=-electric.w/2-.62,apronFront=electric.d/2+4.56,apronHeight=electric.base+.023;
      const apronPoint=(u,v)=>{
        const [x,z]=electric.toWorld(u,v);
        return [x,apronHeight,z];
      };
      strips(scene,"电气科学楼前浅红铺装收边",apronBorder,[
        [apronWest,-9.75].map(u=>[apronFront-.48,apronFront].map(v=>apronPoint(u,v))),
        [electric.d/2+.38,apronFront-.48].map(v=>[apronWest,apronWest+.39].map(u=>apronPoint(u,v))),
      ],1.20);
      const bedSoil=new T.MeshStandardMaterial({color:0x655d4d,map:maps.leafFloor,roughness:.97,side:T.DoubleSide});
      const hedgeRows=[-3.7,18.8].map(u=>[2.24,3.91].map(d=>{
        const [x,z]=electric.toWorld(u,electric.d/2+d);return [x,electric.base+.040,z];
      }));
      ribbon(scene,"电气科学楼前种植带",bedSoil,hedgeRows,.74);
      for(const side of [0,1]) {
        const edge=hedgeRows.map(row=>{const [x,y,z]=row[side];return [[x,y+.036,z],[x,y-.012,z]];});
        ribbon(scene,"种植带侧石",edging,edge,.77);
      }
      for(const path of paths) {
        const rows=beside(path.p,path.r,(x,z,i)=>path===westRoad?westRoadHeight(x,z):path.heights[i]);
        ribbon(scene,path.name,path.material==="quay"?quay:path.material==="asphalt"?asphalt:paving,rows,1.16);
        if(path.material==="asphalt")continue;
        for(const side of [0,1]) ribbon(scene,"院路石边",edging,rows.map(row=>{
          const [x,y,z]=row[side];return [[x,y+.008,z],[x,y-.095,z]];
        }),.76);
      }
      const water=window.CampusWalkLandscape.waterMaterial();
      const g=new T.ShapeGeometry(new T.Shape(shore.map(([x,z])=>new T.Vector2(x,-z))));
      g.rotateX(-Math.PI/2);g.translate(0,level,0);
      const creek=surface(scene,"求索溪北段水面",g,water);
      const seesCreek=cam=>cam.name==="校园航拍" || (cam.name==="步行视角" &&
        cam.position.z< -65 && cam.position.x<streetCenter(cam.position.z)+3);
      window.CampusWalkLandscape.reflectWater(creek,water.uniforms,level,seesCreek,
        cam=>seesCreek(cam) && creekDistance(cam.position.x,cam.position.z)<10);
      // Low masonry follows the waterline in short reaches, with grass slopes between.
      const stone=new T.MeshStandardMaterial({color:0x969a86,map:maps.slabs,roughness:.94,side:T.DoubleSide});
      for(const [a,b] of [[15,42],[71,91],[135,151]]) {
        const rows=shore.slice(a,b+1).filter(([x,z])=>plan(x,z)[1]<432).map(([x,z],i)=>{
          const h=level+.20+.10*Math.sin(i*.14);return [[x,h,z],[x,level-.18,z]];
        });
        if(rows.length>1) ribbon(scene,"溪岸低石驳",stone,rows,.67);
      }
      const steel=new T.MeshStandardMaterial({color:0x909895,metalness:.46,roughness:.48});
      const cap=new T.MeshStandardMaterial({color:0xc7c7b7,roughness:.77});
      const rails=[],posts=[];
      for(const side of [-1,1]){
        const deck=[];
        for(let j=0;j<=24;j++) {
          const p=lerp(788.3,803.4,j/24),[x,z]=local(p,432.6+side*3.48),top=grade(z)+.031;
          const [u,v]=local(p,432.6+side*4.11);
          deck.push([[x,top,z],[u,grade(v)+.031,v]]);
          if(j%4===0) posts.push([[u,grade(v)+.02,v],[u,grade(v)+.68,v]]);
          if(j<24) {
            const [x1,z1]=local(lerp(788.3,803.4,(j+1)/24),432.6+side*4.11);
            for(const lift of [.35,.67]) rails.push([[u,grade(v)+lift,v],[x1,grade(z1)+lift,z1]]);
          }
        }
        ribbon(scene,"路桥侧石",cap,deck,.72);
        ribbon(scene,"过溪桥边梁",edging,deck.map(row=>{const [x,y,z]=row[1];return [[x,y,z],[x,y-.53,z]];}),.86);
      }
      for(const [items,mat,r,name] of [[rails,steel,.038,"溪桥横栏"],[posts,cap,.105,"溪桥方柱"]]) {
        const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,items.length),pose=new T.Object3D();
        const up=new T.Vector3(0,1,0);
        items.forEach(([a,b],i)=>{
          const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
          pose.position.set(...a).addScaledVector(delta,.5);pose.scale.set(r*2,delta.length()+.012,r*2);
          pose.quaternion.setFromUnitVectors(up,delta.normalize());pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
        });
        mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
      }
      return {water,attachPlaza};
    }

    function plant({trees,shrub,tussock,treePit,range,scene,terrain,samples}) {
      const blossoms=[],sprays=[[],[]];
      function tree(x,z,h,r,kind="broadleaf") {
        if(!openPlanting(x,z) || Math.abs(z-crossZ(x))<4.7 ||
          trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<3.25)) return;
        trees.push([x,z,h,r,kind]);
      }
      for(const side of [-1,1]) for(let z=-76+(side<0?2:0);z> -325;z-=range(6.0,9.2)) {
        const x=streetCenter(z)+side*(halfRoad(z)+1.99);
        const count=trees.length;
        tree(x,z,range(6.1,8.8),range(2.65,3.72));
        if(trees.length>count) treePit(x,z,.41);
      }
      for(const [px,py,h,r,k] of [[811,361,5.15,2.7,"willow"],[817,373,5.4,2.6,"willow"],
        [820.7,373.3,5.9,3.1,"willow"],[823.1,392.5,6.5,3.1,"willow"],[811.8,415,5.9,3.1,"willow"],
        [792,422,5.15,2.55,"willow"],[807,397,5.4,2.4,"willow"],
        [829,362,5.9,2.75],[835,340,6.1,3.0],[828,401,7.1,3.4],
        [783,344,6.2,2.65],[777,368,6.5,3.1],[751,376,6,3.3],[720,375,6.6,3.0]]) {
        tree(...local(px,py),h,r,k);
      }
      for(let i=0;i<108;i++) {
        const p=local(range(710,864),range(338,436)),[x,z]=p;
        if(Math.abs(x-streetCenter(z))<11.3 || creekDistance(x,z)<3.8 ||
          plan(x,z)[0]<780 && plan(x,z)[1]<373) continue;
        tree(x,z,range(3.9,8.2),range(1.8,3.54));
      }
      function bed(x,z,r,h,flowers) {
        if(!openPlanting(x,z) || Math.abs(z-crossZ(x))<4.15) return;
        shrub(x,z,r,h);
        if(!flowers) return;
        const ground=terrain(x,z),turn=range(0,6.28);
        for(let j=0;j<32;j++) {
          const a=turn+j*2.40+range(-.18,.18),s=r*range(.23,.95);
          const lift=.79-.43*(s/r)**2+range(-.09,.08);
          sprays[j%2].push([x+s*Math.sin(a),ground+h*lift,z+s*Math.cos(a),
            r*range(.22,.50),h*range(.21,.45),a,-range(.39,1.19)]);
        }
        for(let j=0;j<17;j++) {
          const a=range(0,2*Math.PI),s=r*Math.sqrt(range(.02,.81));
          blossoms.push([x+s*Math.cos(a),terrain(x,z)+h*(.87-.38*(s/r)**2)+range(-.055,.055),z+s*Math.sin(a),range(.065,.119)]);
        }
      }
      sports.plant({trees,tree,bed,tussock,terrain,range});
      for(let z=-77;z> -177;z-=range(.81,1.59)) for(const side of [-1,1]) {
        const x=streetCenter(z)+side*(halfRoad(z)+range(3.68,5.2));
        if(Math.sin(z*.20+side)>.07) bed(x,z,range(.67,1.27),range(.41,.81),Math.cos(z*.146+side*.61)>.30);
      }
      for(const s of [electric,info]) for(let i=0;i<31;i++) {
        const u=range(-s.w*.51,s.w*.50),v=(s===electric?1:-1)*(s.d/2+range(5.95,7.49)),[x,z]=s.toWorld(u,v);
        if(Math.abs(u-(s===electric?entries[0]:entries[1]))>4.6)
          bed(x,z,range(.78,1.48),range(.54,1.05),i%5===1);
      }
      for(let u=-3.41;u<18.64;u+=.66) for(const v of [2.72,3.43]) {
        const [x,z]=electric.toWorld(u+range(-.15,.15),electric.d/2+v);
        shrub(x,z,range(.71,1.12),range(.96,1.42));
      }
      for(let i=0;i<shore.length;i++){
        const [x,z]=shore[i],[u,v]=shore[(i+1)%shore.length],len=Math.hypot(u-x,v-z);
        if(plan(x,z)[1]>436) continue;
        let nx=(v-z)/len,nz=(x-u)/len;
        if(creekDistance(x+nx*.55,z+nz*.55)<0){nx=-nx;nz=-nz;}
        for(let j=0;j<4;j++){
          const r=range(-.18,1.72),px=x+nx*r+range(-.21,.21),pz=z+nz*r;
          if(Math.abs(pz-secondCrossZ(px))>4.42) tussock(px,terrain(px,pz)-.03,pz,range(.27,.73),Math.floor(range(7,17)));
        }
        if(i%3===0) bed(x+nx*2.8,z+nz*2.8,range(.85,1.55),range(.55,1.15),i>17 && i<70 && i%15<10);
      }
      const petals=new T.PlaneGeometry(1,1,5,3),pos=petals.attributes.position;
      for(let i=0;i<pos.count;i++) pos.setZ(i,.13-.56*pos.getX(i)**2-.31*pos.getY(i)**2);
      petals.computeVertexNormals();
      sprays.forEach((items,i)=>{
        const mat=new T.MeshLambertMaterial({map:i?samples.azaleaLight:samples.azaleaSpray,color:0xc7aab3,
          alphaTest:.29,side:T.DoubleSide});
        const pose=new T.Object3D();
        const matrices=items.map(([x,y,z,w,h,a,tilt],j)=>{
          pose.position.set(x,y,z);pose.rotation.set(tilt,a,.11*Math.sin(j),"YXZ");pose.scale.set(w,h,w*.63);
          pose.updateMatrix();return pose.matrix.clone();
        });
        const mesh=window.CampusGeometry.instances(petals,mat,matrices);
        mesh.name="杜鹃花簇";mesh.receiveShadow=true;scene.add(mesh);
      });
      if(blossoms.length) {
        const flower=new T.Shape();
        for(let i=0;i<=40;i++){
          const a=i/40*Math.PI*2,r=.34+.15*Math.cos(5*a);
          if(i) flower.lineTo(r*Math.cos(a),r*Math.sin(a));else flower.moveTo(r,0);
        }
        const geom=new T.ShapeGeometry(flower),mat=new T.MeshLambertMaterial({side:T.DoubleSide});
        const pose=new T.Object3D(),palette=[0xa14f64,0xb75770,0xc87380,0xa94766,0xd38c93];
        const matrices=blossoms.map(([x,y,z,r])=>{
          pose.position.set(x,y,z);pose.rotation.set(-range(.42,1.57),range(-1.8,1.8),range(0,6.28));pose.scale.setScalar(r);
          pose.updateMatrix();return pose.matrix.clone();
        });
        const mesh=window.CampusGeometry.instances(geom,mat,matrices),tint=new T.Color();
        for(let i=0;i<matrices.length;i++)mesh.setColorAt(i,tint.setHex(palette[i%5]));
        mesh.name="树下杜鹃花丛";mesh.receiveShadow=true;scene.add(mesh);
      }
    }
    return {sites,stops,region,sports,hydro,creekDistance,bridge,ground,pathBed,walkingSurface,canWalk,openPlanting,build,plant};
  }
  window.CampusAcademicAvenue={create};
})();
