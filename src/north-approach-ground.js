(() => {
  const T = window.THREE;
  const {clamp, lerp, smoothstep} = T.MathUtils;
  const campus = window.CAMPUS;
  const gate = campus.buildings.find(b => b.id === "north-gate");
  const bearing = Math.PI - T.MathUtils.degToRad(gate.angle);
  const cs = Math.cos(bearing), sn = Math.sin(bearing);
  const stoneOffset = 6.9; // Mount offset also used when placing the gate in the overview.
  const waterLevel = -.84;
  const [landingX,landingZ]=local(790.0,274.9);
  const terrace = {x:landingX, z:landingZ, rx:3.35, rz:2.85, top:-.115};

  function local(x, y) {
    const u=x-gate.x, v=y-gate.y;
    return [cs*u-sn*v, sn*u+cs*v-stoneOffset];
  }
  function plan(x,z) {
    return [gate.x+cs*x+sn*(z+stoneOffset), gate.y-sn*x+cs*(z+stoneOffset)];
  }
  const axis = campus.roads.find(r=>r.id==="university-road").points.map(p=>local(...p));
  function center(z) {
    const i=axis.findIndex(p=>p[1]<z);
    if(i<1) return i===0?axis[0][0]:axis[axis.length-1][0];
    const [x0,z0]=axis[i-1], [x1,z1]=axis[i];
    const prev=axis[Math.max(0,i-2)], next=axis[Math.min(axis.length-1,i+1)];
    const t=(z-z0)/(z1-z0), u=1-t;
    const m0=(x1-prev[0])/(z1-prev[1])*(z1-z0), m1=(next[0]-x0)/(next[1]-z0)*(z1-z0);
    return u*u*(1+2*t)*x0+u*u*t*m0+t*t*(3-2*t)*x1-t*t*u*m1;
  }
  const halfRoad=z=>lerp(11.7,5.65,smoothstep(-z,20,44));
  const streetCenter=z=>center(z)*smoothstep(-z,18,32);
  const crossZ=x=>-64.3-.424*(x+.50);
  const secondCrossZ=x=>(432.6-gate.y+sn*x)/cs-stoneOffset;
  const secondHalf=3.48/Math.abs(cs);
  const plazaCrossZ=x=>(557-gate.y+sn*x)/cs-stoneOffset;
  const junctionDistance=(x,z)=>Math.min(Math.abs(z-crossZ(x))-3.25,Math.abs(z-secondCrossZ(x))-secondHalf,
    x>=streetCenter(z)-halfRoad(z)-2.52?Math.abs(z-plazaCrossZ(x))-2.48:Infinity);
  const atCross=(x,z)=>junctionDistance(x,z)<0;
  const vergeTop=(x,z)=>.105*smoothstep(junctionDistance(x,z),0,1.3)*smoothstep(-z,18,23);
  const westEdge=z=>streetCenter(z)+halfRoad(z);
  const datum=window.CampusModel.elevationAt(...plan(0,-18));
  const elevations=[];
  for(let s=0;s<=380;s++) {
    const ground=window.CampusModel.elevationAt(...plan(center(-s),-s));
    elevations.push(clamp((ground-datum)/1.86,-2.1,1.25)*smoothstep(s,18,42));
  }
  // The surveyed elevation grid is coarser than the stream. Ease the road onto the shared plaza datum.
  const southDatum=Math.min(...elevations.slice(80,216))+.41;
  function grade(z) {
    const s=clamp(-z,0,elevations.length-1);
    const y=lerp(elevations[Math.floor(s)],elevations[Math.ceil(s)],s%1);
    return lerp(y,southDatum,smoothstep(s,178,273));
  }
  // The four returns use the same offsets for asphalt, kerbs and the walking surface.
  const yunlin={mainHalf:halfRoad(crossZ(0)),crossHalf:3.25,radius:3.45};
  yunlin.mainEnd=yunlin.mainHalf+yunlin.radius;
  yunlin.crossEnd=yunlin.crossHalf+yunlin.radius;
  yunlin.point=(a,b)=>{
    let z=crossZ(a)+b;
    for(let i=0;i<4;i++)z=crossZ(streetCenter(z)+a)+b;
    return [streetCenter(z)+a,z];
  };
  yunlin.corner=(side,approach,inset=0)=>Array.from({length:13},(_,i)=>{
    const angle=i*Math.PI/24,r=yunlin.radius-inset;
    return yunlin.point(side*(yunlin.mainEnd-r*Math.cos(angle)),approach*(yunlin.crossEnd-r*Math.sin(angle)));
  });
  yunlin.clearance=(x,z)=>{
    if(z< -80 || z> -49 || Math.abs(x)>17)return null;
    const a=Math.abs(x-streetCenter(z)),b=Math.abs(z-crossZ(x));
    if(a>yunlin.mainEnd+3.9 || b>yunlin.crossEnd+.04)return null;
    if(a>=yunlin.mainEnd)return b-yunlin.crossHalf;
    if(b>=yunlin.crossEnd)return a-yunlin.mainHalf;
    return yunlin.radius-Math.hypot(yunlin.mainEnd-a,yunlin.crossEnd-b);
  };
  function spline(points, count, loop=false) {
    const path=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),loop,"centripetal");
    const coords=path.getSpacedPoints(count).map(p=>[p.x,p.z]);
    return loop?coords.slice(0,-1):coords;
  }
  let inner;
  const waterOutline=campus.waters.find(w=>w.id==="north-water").points.map(p=>local(...p));
  const shore=spline(waterOutline,160,true);
  const segments=shore.map(([x,z],i)=>{
    const [x1,z1]=shore[(i+1)%shore.length], dx=x1-x, dz=z1-z;
    return {x,z,x1,z1,dx,dz,len:dx*dx+dz*dz};
  });
  function shoreDistance(x,z) {
    if(x<17 || z>1 || z< -73 || x>134) return 20;
    let nearest=Infinity, inside=false;
    for(const s of segments) {
      if ((s.z>z)!==(s.z1>z) && x<s.x+(z-s.z)*s.dx/s.dz) inside=!inside;
      const t=clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)/s.len,0,1);
      nearest=Math.min(nearest,(x-s.x-t*s.dx)**2+(z-s.z-t*s.dz)**2);
    }
    return (inside?-1:1)*Math.sqrt(nearest);
  }
  const onTerrace=(x,z)=>((x-terrace.x)/terrace.rx)**2+((z-terrace.z)/terrace.rz)**2<=1;
  const streetBuildings=[];
  function attachAcademicAvenue() {
    if(inner)return inner;
    inner=window.CampusAcademicAvenue.create({local,plan,bearing,grade,streetCenter,halfRoad,spline,crossZ,secondCrossZ,nearBuilding});
    for(const item of campus.buildings) {
      if(item.id==="north-gate" || inner.sites.some(s=>s.id===item.id) || ["hydro","water-science","training-hall","gymnasium","library"].includes(item.id)) continue;
      const [x,z]=local(item.x,item.y);
      const beyondField=item.y>438 && item.y<606 && item.x<744 && item.x>618;
      const westernTeaching=item.x>562 && item.x<716 && item.y>279 && item.y<442;
      if(z> -18 || z< -174 && !beyondField && !westernTeaching || Math.abs(x)>(westernTeaching?230:135) || Math.abs(x-streetCenter(z))<18 ||
        shoreDistance(x,z)<3 || inner.creekDistance(x,z)<3) continue;
      const yaw=-bearing-T.MathUtils.degToRad(item.angle||0);
      streetBuildings.push({item,x,z,yaw,c:Math.cos(yaw),s:Math.sin(yaw)});
    }
    return inner;
  }
  function nearBuilding(x,z,margin) {
    return streetBuildings.some(b=>{
      const dx=x-b.x,dz=z-b.z;
      return Math.abs(dx*b.c-dz*b.s)<b.item.w*.5+margin && Math.abs(dx*b.s+dz*b.c)<b.item.d*.5+margin;
    });
  }
  function soil(x,z) {
    const base=grade(z)-.064;
    if(z> -16 && x<19) return -.045;
    const setback=Math.abs(x-streetCenter(z))-halfRoad(z);
    const rise=smoothstep(setback,2.7,9)*smoothstep(junctionDistance(x,z),.95,5.85);
    const land=base+rise*(.13+.13*Math.sin(x*.26+z*.08)+.12*Math.cos(z*.21));
    const bank=shoreDistance(x,z);
    if(bank<0) return waterLevel-.10-Math.min(1.45,-bank*.46);
    let result=lerp(waterLevel-.10,land,smoothstep(bank,0,3.15));
    const rim=Math.hypot((x-terrace.x)/terrace.rx,(z-terrace.z)/terrace.rz);
    if(rim<1.50) result=lerp(Math.min(result,terrace.top-.13),result,smoothstep(rim,.82,1.5));
    const edge=yunlin.clearance(x,z);
    if(edge!==null) result=lerp(Math.min(result,base),result,smoothstep(edge,2.6,3.25));
    return inner?.ground(x,z,result) ?? result;
  }

  // The approach branches off the rose-coloured public footway. Both garden
  // paths meet the planted, rounded landing on the east shore of the lake.
  const returnPathJoin=[21.8,-54.3];
  const gardenPaths=[
    {half:1.03,roadEnd:0,points:spline([[westEdge(-31)+2.44,-31],[14.2,-31.2],[17.6,-32.1],[21.4,-31.5],[25.7,-30.2],
      [29,-27],[33,-24.5],[36.9,-23.4],[terrace.x-.8,terrace.z]],86)},
    {half:1.03,roadEnd:-1,points:spline([[terrace.x-.75,terrace.z-.75],[35.3,-26.8],[31.2,-31.3],[27.5,-35.5],
      [24.1,-41],[22.1,-47],returnPathJoin,[19.8,-59.2],[16.7,-60.1],
      [13.9,-57.5],[11.4,-55.2],[westEdge(-55)+2.44,-55]],128)}
  ];
  const bridgePlan=[[790,274.9],[784.3,272.2],[766.8,265.9],[761.8,269.7],[758.2,267.0],[753.5,271.8]];
  const bridgeCourse=spline(bridgePlan.map(p=>local(...p)),130);
  const firstOutside=bridgeCourse.findIndex(p=>!onTerrace(...p));
  const bridge=bridgeCourse.slice(firstOutside-1);
  const end=bridge[bridge.length-1];
  const landingHeight=soil(...end)+.07;
  const bridgeHeight=(x,z)=>lerp(terrace.top-.014,landingHeight,
    1-smoothstep(Math.hypot(x-end[0],z-end[1]),0,2.6));
  // Follow the dry side of the southern shoreline and rejoin the east garden path.
  const bankTrail={half:.84,points:spline([end,[74.6,-37.4],[71.9,-41.5],[66.8,-46.7],
    [61.2,-51.8],[55.2,-57.4],[48.7,-63.5],[41.5,-68.6],[34.4,-71.25],[27.2,-70.9],
    [22.6,-67.5],[19.8,-62.8],[19.45,-58],returnPathJoin],176)};
  function pathHeight(x,z) {
    const offset=Math.abs(x-streetCenter(z))-halfRoad(z), bank=soil(x,z);
    const verge=grade(z)+vergeTop(x,z);
    const join=1-smoothstep(offset,2.57,4.25);
    let y=lerp(bank+.078,verge+.005,join);
    const radius=Math.hypot((x-terrace.x)/terrace.rx,(z-terrace.z)/terrace.rz);
    return lerp(terrace.top-.002,y,smoothstep(radius,1.02,1.47));
  }
  function distanceToPaths(x,z,paths) {
    let best=Infinity;
    for(const path of paths) for(let i=1;i<path.length;i++) {
      const [u,v]=path[i-1], dx=path[i][0]-u, dz=path[i][1]-v;
      const t=clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
      best=Math.min(best,(x-u-dx*t)**2+(z-v-dz*t)**2);
    }
    return Math.sqrt(best);
  }
  function bankTrailHeight(x,z) {
    const y=soil(x,z)+.07;
    const start=smoothstep(Math.hypot(x-end[0],z-end[1]),0,2.7);
    const finish=smoothstep(Math.hypot(x-returnPathJoin[0],z-returnPathJoin[1]),0,2.1);
    return lerp(pathHeight(...returnPathJoin)-.012,lerp(landingHeight,y,start),finish);
  }
  const gardenSurfaces=[...gardenPaths,bankTrail].map(path=>{
    const {points,half}=path;
    const level=path===bankTrail?bankTrailHeight:pathHeight;
    const levels=points.map(([x,z])=>level(x,z));
    const bounds=new T.Box2().setFromPoints(points.map(p=>new T.Vector2(...p))).expandByScalar(half+1.05);
    const sections=points.slice(1).map(([x1,z1],i)=>{
      const [x,z]=points[i],dx=x1-x,dz=z1-z;
      return {x,z,y:levels[i],dx,dz,dy:levels[i+1]-levels[i],lengthSq:dx*dx+dz*dz};
    });
    return {...path,levels,bounds,sections,isBank:path===bankTrail};
  });
  function gardenSurface(x,z) {
    let closest=null,best=Infinity;
    for(const path of gardenSurfaces) {
      const box=path.bounds;
      if(x<box.min.x || x>box.max.x || z<box.min.y || z>box.max.y) continue;
      for(const segment of path.sections) {
        const {dx,dz}=segment,u=x-segment.x,v=z-segment.z;
        const t=clamp((u*dx+v*dz)/segment.lengthSq,0,1);
        const d=(u-t*dx)**2+(v-t*dz)**2;
        if(d<best){
          best=d;
          closest={height:segment.y+t*segment.dy,half:path.half,isBank:path.isBank};
        }
      }
    }
    if(closest) closest.distance=Math.sqrt(best);
    return closest;
  }
  const pathDistance=(x,z)=>gardenSurface(x,z)?.distance??Infinity;
  const bridgeDistance=(x,z)=>x<terrace.x-1 || x>end[0]+2 || z> -17 || z< -38?Infinity:distanceToPaths(x,z,[bridge]);
  function terrain(x,z) {
    const land=soil(x,z), y=inner?.pathBed(x,z,land) ?? land, path=gardenSurface(x,z);
    if(!path || path.distance>=path.half+.93) return window.CampusNorthGateStreet.terrain(x,z,y);
    return lerp(Math.min(y,path.height-.11),y,smoothstep(path.distance,path.half,path.half+.93));
  }
  function walkHeight(x,z) {
    if(onTerrace(x,z)) return terrace.top;
    if(bridgeDistance(x,z)<.72) return bridgeHeight(x,z);
    const offset=Math.abs(x-streetCenter(z))-halfRoad(z);
    if(inner?.bridge(x,z)) return grade(z)+.022;
    const corner=yunlin.clearance(x,z);
    if(corner!==null && corner<=2.44)return grade(z)+(corner<=0?0:vergeTop(x,z));
    if(offset<=0 || atCross(x,z)) return grade(z);
    if(offset<2.44) return grade(z)+vergeTop(x,z);
    const yard=inner?.walkingSurface(x,z);
    if(yard!==undefined) return yard;
    const path=gardenSurface(x,z);
    if(path && path.distance<path.half+.01) return path.height;
    return terrain(x,z);
  }
  function canWalk(x,z) {
    const corner=yunlin.clearance(x,z);
    if(corner!==null && corner<=2.44)return true;
    const campusSide=inner.canWalk(x,z);
    if(campusSide!==null) return campusSide;
    if(Math.abs(z-crossZ(x))<3.25 && x> -67 && x<107) return true;
    if(z< -84 || x<streetCenter(z)-20) return false;
    if(onTerrace(x,z) || bridgeDistance(x,z)<.63) return true;
    const path=gardenSurface(x,z);
    if(path?.isBank && path.distance<path.half+.16) return shoreDistance(x,z)>.18;
    if(nearBuilding(x,z,.17)) return false;
    if(x>terrace.x+2 && Math.hypot(x-end[0],z-end[1])>5) return false;
    return shoreDistance(x,z)>.18;
  }
  const [bridgeX,bridgeZ]=bridge[Math.floor(bridge.length*.38)];
  const [bankX,bankZ]=bankTrail.points[16];
  const [bankLookX,bankLookZ]=bankTrail.points[45];
  const [southX,southZ]=bankTrail.points[124];
  const stops={
    "north-avenue":{place:"大学路北段", hint:"沿树下的彩色步道向前，右侧园路通向文思湖", x:westEdge(-29)+1.18,z:-29,
      look:[westEdge(-45)+1.05,1.14,-45]},
    "wensi-shore":{place:"文思湖畔",hint:"从休息平台上折桥，过桥后可沿湖岸绕回大学路",
      x:terrace.x-2,z:terrace.z-.55,look:[62,.43,-25]},
    "wensi-bridge":{place:"文思湖 · 折桥上",hint:"沿木桥走到对岸，再顺着岸边小路前行",
      x:bridgeX,z:bridgeZ,look:[bridgeX+15,.28,bridgeZ-.75]},
    "wensi-west-bank":{place:"文思湖 · 西岸小径",hint:"沿林下小径绕向湖尾，右手可看西岸低楼",
      x:bankX,z:bankZ,look:[bankLookX,.39,bankLookZ]},
    "wensi-south-bank":{place:"文思湖 · 南岸湖弯",hint:"向湖面可回望折桥，沿小路上坡可回大学路",
      x:southX,z:southZ,look:[southX+9,.41,southZ+32]}
  };
  function region(x,z) {
    if(onTerrace(x,z)) return "wensi-shore";
    if(bridgeDistance(x,z)<.72) return "wensi-bridge";
    const path=gardenSurface(x,z);
    if(path?.isBank && path.distance<path.half+.16)
      return z<-57 || x<42?"wensi-south-bank":"wensi-west-bank";
    return inner?.region(x,z) || (x>23 && z> -66 && z< -16 && (x>37 || shoreDistance(x,z)<7)?"wensi-shore":null);
  }

  window.CampusNorthApproachGround = {
    gate, cs, waterLevel, terrace, local, halfRoad, streetCenter,
    crossZ, secondCrossZ, secondHalf, junctionDistance, vergeTop, westEdge, elevations,yunlin,
    grade, shore, shoreDistance, onTerrace, streetBuildings, nearBuilding, soil,
    gardenPaths, bridge, end, bridgeHeight, bankTrail, gardenSurfaces, pathDistance,
    bridgeDistance, terrain, walkHeight,
    attachAcademicAvenue, plan, bearing, canWalk, region, stops, stoneOffset,
  };
})();
