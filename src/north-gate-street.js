(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const {patch,gradedPatch,makeCorridor,strip,beside,strips}=window.CampusGeometry;
  const {northGrade}=window.CampusNorthGateFrontages;
  const material=(name,color,map)=>new T.MeshStandardMaterial({name,color,map,roughness:.87,side:T.DoubleSide});
  const roadTop=-.023,plazaTop=.062;
  const roadHeight=z=>roadTop*(1-smoothstep(-z,16.2,18));
  // Ground coordinates are in the name-stone frame (+X towards Wensi Lake).
  // The 720yun north-gate nadir was registered to World Imagery on the paving,
  // kerbs and paint. Keep roof edges and tree crowns out of the ground fit.
  const islandTop=.089, island=[],lawns=[];
  const islandRadius=4.48, islandNorth=10.46, islandSouth=-2.62;
  for(const [angle,cz] of [[0,islandNorth],[Math.PI,islandSouth]]) {
    for(let i=0;i<=32;i++) {
      const a=angle+i*Math.PI/32;
      island.push([islandRadius*Math.cos(a),cz+islandRadius*Math.sin(a)]);
    }
  }
  for(const [cz,side] of [[10.43,1],[-2.14,-1]]) {
    const outline=[];
    for(let i=0;i<=28;i++) {
      const a=i*Math.PI/28;
      outline.push([4.02*Math.cos(a),cz+side*(side>0?4.05:4.51)*Math.sin(a)]);
    }
    lawns.push(outline);
  }
  const survey=window.CAMPUS.northStreets;
  const yellowRiver=makeCorridor(survey.huanghe,()=>roadTop,1.18);
  const northRoad=makeCorridor(survey.xihu,(_x,z)=>northGrade(z),.93);
  // Each section is [Z, east kerb X, west kerb X]. The recess at 20–25
  // is the parking entrance beside Ningju. Sections also bound the two footways.
  const forecourt=[
    [-18,-6.04,6.04],[-14.50,-8.01,7.99],[-11.70,-8.76,8.75],[-8.30,-8.95,9.20],[-5.80,-8.89,9.20],
    [-1.10,-8.47,8.81],[2.75,-8.67,8.94],[7.08,-9.00,9.04],[15.65,-9.18,9.05],
    [19.61,-9.50,9.08],[20.75,-10.30,9.10],[22.24,-11.40,9.12],[23.91,-11.31,9.12],
    [25.21,-9.91,9.10],[27.21,-9.65,9.05],[30.54,-9.65,9.12],
  ];
  const forecourtMouth=forecourt.at(-1);
  function forecourtEdge(side,z){
    const column=side<0?1:2;
    const i=forecourt.findIndex(row=>row[0]>=z);
    if(i<1)return (i===0?forecourt[0]:forecourtMouth)[column];
    const a=forecourt[i-1],b=forecourt[i];
    return lerp(a[column],b[column],(z-a[0])/(b[0]-a[0]));
  }
  const innerCorners=[
    [[-9.65,30.54],[-9.65,31.94],[-9.92,35.04],[-10.61,35.81],[-12.39,37.88],[-14.81,40.17],[-15.64,40.77]],
    [[9.12,30.54],[9.95,32.17],[10.91,33.26],[12.75,35.06],[15.05,36.98],[17.82,38.84],[20.92,39.81],[23.0,40.15]],
  ];
  const halfHuanghe=survey.huangheWidth/2,halfNorth=9.78;
  const eastEnd=yellowRiver.samples.findIndex(p=>p.x>=-29);
  const westStart=yellowRiver.samples.findIndex(p=>p.x>=30);
  const northStart=northRoad.samples.findIndex(p=>p.z>=63.8);
  const eastLip=yellowRiver.samples[eastEnd],westLip=yellowRiver.samples[westStart],northLip=northRoad.samples[northStart];
  const [eastTurn,westTurn]=innerCorners;
  const junction=[...eastTurn,beside(eastLip,halfHuanghe),beside(eastLip,-halfHuanghe),
    [-16.08,49.74],[-13.02,50.53],[-10.46,52.24],[-8.93,54.84],[-8.69,57.9],beside(northLip,-halfNorth),
    beside(northLip,halfNorth),[10.59,57.70],[11.28,55.87],[13.06,53.86],[15.95,52.69],[20.94,52.32],
    beside(westLip,-halfHuanghe),beside(westLip,halfHuanghe),...westTurn.slice().reverse()];
  const westCourt=[[11.69,11.2],[18.18,12.8],[24.58,15.67],[29.82,21.97],[33.16,30.66],
    [32.55,36.18],[26.6,36.35],[21.08,36.38],[17.0,32.5],[11.72,27.43]];
  const eastEdge=forecourt.filter(p=>p[0]>=7.08).map(([z,x])=>[x,z]);
  const westEdge=forecourt.filter(p=>p[0]>=7.08).map(([z,,x])=>[x,z]);
  const westRibbon=[[11.71,-18],[13.52,-18],[14.57,.4],[14.09,10.8],[11.69,11.2],
    [11.72,27.43],[17.0,32.5],...westTurn.slice(0,5).reverse(),...westEdge.slice(0,-1).reverse(),[11.71,7.08]];
  const yardBorder=[[-12.0,32.06],[-17.0,35.04],[-28.05,35.83],[-46.2,35.62]];
  const shopYard=[[-44.7,33.43],[-40.75,22.55],[-29.82,15.5],[-18.91,-1.82],[-13.03,-1.82],
    [-13.03,7.08],...eastEdge,...yardBorder];
  const shopWalk=[[-46.2,37.64],beside(eastLip,halfHuanghe),...eastTurn.slice().reverse(),...yardBorder];
  const parkingTop=.026;
  const northApronJoin=[[10.82,61.08],[16.2,58.31],[23.7,57.52],[30.6,57.65]];
  const northApronEdge=northRoad.samples.slice(northStart).filter(p=>p.z<=76.0).map(p=>beside(p,12.29));
  const northWestPaved=[...northApronJoin,[33.15,61.78],
    [28.74,67.56],[22.37,69.91],...northApronEdge.reverse(),beside(northLip,halfNorth),[10.59,57.70]];
  const southLanding=[[17.0,32.5],[21.08,36.38],[26.6,36.35],[32.55,36.18],
    beside(westLip,halfHuanghe),...westTurn.slice(4).reverse()];
  const outerWestTurn=[[10.59,57.70],[11.28,55.87],[13.06,53.86],[15.95,52.69],[20.94,52.32],beside(westLip,-halfHuanghe)];
  const northLanding=[...outerWestTurn,...northApronJoin.slice().reverse()];
  const wingKerbs=[1,2].map(column=>forecourt.filter(row=>row[0]<=7.08).map(row=>[row[column],row[0]]));
  const wingWalks=wingKerbs.map((edge,i)=>{
    const x=i===0?-13.03:11.71;
    return [...edge,[x,edge.at(-1)[1]],[x,-18]];
  });
  const wingWalkTop=.061;
  const wingWalkHeight=(_x,z)=>wingWalkTop*smoothstep(z,-18,-13.5);
  const junctionHeight=(x,z)=>lerp(northGrade(z),roadTop,smoothstep(Math.abs(x),12,28));
  const northWalkHeight=(x,z)=>junctionHeight(x,z)+.079;
  const landingHeight=(x,z)=>z<46
    ? roadTop+.085*smoothstep(39.90+.14*(x-21)-z,0,1.55)
    : junctionHeight(x,z)+.079*smoothstep(z-52.33-.06*(x-21),0,1.55);
  const junctionKerbs=[
    [...westTurn.slice(0,6),[19.44,39.34]],[[22.62,40.09],westTurn.at(-1),beside(westLip,halfHuanghe)],
    [...outerWestTurn.slice(0,4),[19.02,52.46]],[[22.41,52.59],beside(westLip,-halfHuanghe)],
  ];
  const hoarding=[[-66.9,54.58],[-20.3,53.69],[-16.2,55.52],[-12.68,59.21],[-11.29,64.85],[-11.35,80.4],[-16.8,92.2],[-66.9,88.1]];
  const westRail=[[[11.84,27.55],[13.3,30.72],[16.26,33.33],[18.50,35.65]],[[21.76,37.22],[25.45,38.02],[30.76,38.22]]];
  // The three narrow islands sit just beyond the short yellow taper in the entrance.
  const trafficIslands=[[-2.15,-24.46,.62,4.74],[-.04,-24.53,.64,4.90],[2.11,-24.30,.63,4.72]];
  // The four points of a crossing are its two ends, listed in the direction of travel across the road.
  const crossings={
    campus:[[-9.87,33.39],[-9.78,35.78],[10.91,34.38],[10.15,31.91]],
    north:[[-8.0,57.73],[-8.0,59.66],[10.56,59.15],[10.56,57.23]],
    west:[[19.69,40.08],[22.25,40.67],[22.14,52.51],[19.18,52.28]],
    east:[[-14.78,39.98],[-12.99,39.85],[-12.96,49.79],[-14.71,49.66]],
    stoneEast:[[-8.98,6.70],[-8.98,8.95],[-islandRadius,8.78],[-islandRadius,6.56]],
    stoneWest:[[islandRadius,6.70],[islandRadius,8.97],[9.04,8.98],[9.04,6.53]],
  };

  function contains(outline,x,z){
    let inside=false;
    for(let i=0,j=outline.length-1;i<outline.length;j=i++){
      const [a,b]=outline[i],[u,v]=outline[j];
      if((b>z)!==(v>z) && x<(u-a)*(z-b)/(v-b)+a)inside=!inside;
    }
    return inside;
  }
  const on=(x,z,shape)=>contains(shape,x,z);
  function threshold(_x,z){
    return plazaTop*smoothstep(z,-18,-13.5);
  }
  const onWestFront=(x,z)=>x>8 && x<34 && z>=-18 && z<38 && (on(x,z,westCourt)||on(x,z,westRibbon));
  const onShopFront=(x,z)=>x< -8.9 && x> -46.3 && z> -2 && z<41 && (on(x,z,shopYard)||on(x,z,shopWalk));
  const nearNorthWalk=(x,z)=>x>10.4 && x<33.25 && z>55.55 && z<76.5 && on(x,z,northWestPaved);
  function westCrossing(x,z){
    if(z<39 || z>53.5)return false;
    const [a,b,c,d]=crossings.west,t=T.MathUtils.clamp((z-a[1])/(d[1]-a[1]),0,1);
    return x>=lerp(a[0],d[0],t) && x<=lerp(b[0],c[0],t);
  }
  const southCrossing=(x,z)=>z>31 && z<36 && on(x,z,crossings.campus);
  const onLanding=(x,z)=>x>9 && x<34 && z>32 && z<62 && (on(x,z,southLanding)||on(x,z,northLanding));
  function floor(x,z){
    if(z>=-18 && z< -10.9 && Math.abs(x)>5.6 && Math.abs(x)<9.25){
      const e=window.CampusNorthApproachGround.entryWalk,side=Math.sign(x);
      if(Math.abs(x-e.mid(side,z))<=e.half(side,z))return e.turfLift;
    }
    if(Math.abs(x)<=islandRadius && z>=islandSouth-islandRadius && z<=islandNorth+islandRadius && on(x,z,island))
      return islandTop+(lawns.some(outline=>on(x,z,outline)) ? .008 : 0);
    if(z>=-18 && z<=7.08 && Math.abs(x)>5.8 && wingWalks.some(walk=>on(x,z,walk)))return wingWalkHeight(x,z);
    if(onLanding(x,z))return landingHeight(x,z);
    if(onWestFront(x,z))return on(x,z,westCourt)?plazaTop:threshold(x,z);
    if(onShopFront(x,z))return on(x,z,shopWalk)?plazaTop:parkingTop;
    if(nearNorthWalk(x,z))return northWalkHeight(x,z);
    if(z>54)return junctionHeight(x,z);
    if(z>30 || Math.abs(x)<11.7 && z<35.48)return roadHeight(z);
    return 0;
  }
  function terrain(x,z,prior){
    if(z< -18 || z>176 || x< -127 || x>116)return prior;
    if(z>57 && Math.abs(x)<79)prior=Math.max(prior,northGrade(z)*lerp(.70,1,1-smoothstep(Math.abs(x),14,37))-.15);
    const pave=(z<36 && Math.abs(x)<13.5) || (z<42 && x> -47 && x<34 && (onShopFront(x,z)||onWestFront(x,z))) ||
      (z>29 && z<66 && Math.abs(x)<32 && on(x,z,junction)) || nearNorthWalk(x,z) || onLanding(x,z);
    if(pave)return Math.min(prior,floor(x,z)-.130);
    if(z>36 && (yellowRiver.nearest(x,z)?.error??Infinity)<42.3)return Math.min(prior,-.13);
    if(z>56 && Math.abs(x)<15 && (northRoad.nearest(x,z)?.error??Infinity)<116.5)return Math.min(prior,northGrade(z)-.13);
    return prior;
  }
  function treeGround(x,z,natural){
    if(onWestFront(x,z)||onShopFront(x,z)||nearNorthWalk(x,z))return floor(x,z);
    return Math.max(natural,window.CampusNorthGateFrontages.hillHeight(x,z));
  }

  function canWalk(x,z){
    if(x>11 && x<31.1 && z>27.3 && z<38.5 && westRail.some(points=>points.slice(1).some(([a,b],i)=>{
      const [u,v]=points[i],dx=a-u,dz=b-v;
      const t=T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
      return Math.hypot(x-u-t*dx,z-v-t*dz)<.135;
    })))return false;
    if(z<12 && Math.abs(x)<=21)return true;
    if(z<33.65 && Math.abs(x)<11.64)return true;
    if(z>=30.54 && z<40.1 && on(x,z,junction) && (z<35.9 || x>17.8 && x<22.4))return true;
    return onWestFront(x,z)||onShopFront(x,z)||southCrossing(x,z)||westCrossing(x,z)||nearNorthWalk(x,z)||onLanding(x,z);
  }
  function region(x,z){
    if(z>31.8)return "huanghe-junction";
    if(z>9.8 && onWestFront(x,z))return "north-gate-west-plaza";
    if(z>8 && onShopFront(x,z))return "north-gate-shops";
    if(x< -8.8 && x> -13 && z> -11.4 && z<1.9)return "north-gate-shop-terrace";
    if(z< -8.8 && z> -22.5 && Math.abs(x)<10.8)return "north-gate-entry";
    if(z>=-8.8 && z<7.08 && x>8 && on(x,z,wingWalks[1]))return "north-gate-walk-in";
    return null;
  }
  const stops={
    "north-gate-walk-in":{x:9.56,z:3.05,look:[9.59,.96,-16.7],place:"北大门 · 西侧步行入口",
      hint:"沿灰色步道穿过门廊，走到绿岛圆头后右转，可循园路到文思湖"},
    "north-gate-entry":{x:5.35,z:-9.72,look:[.2,1.34,-21.8],place:"北大门 · 门翼通行口",
      hint:"从两侧门廊通向大学路，转身可隔着导流线回看校名石"},
    "north-gate-west-plaza":{x:19.85,z:23.45,look:[-.5,1.4,1.1],place:"北大门 · 西侧树阵广场",
      hint:"沿浅灰石砖走到树下，可转身看北大门和黄河路口"},
    "north-gate-shop-view":{x:12.24,z:18.65,look:[-13.6,4.86,4.5],place:"北大门 · 凝聚新天地全景",
      hint:"从大学路对面看屋顶店名、转角玻璃门厅和通高柱廊"},
    "north-gate-shops":{x:-13.82,z:26.45,look:[-16.55,4.29,15.53],place:"北大门 · 凝聚新天地门前",
      hint:"沿玻璃转角绕到大学路一面，可以登上门厅台阶"},
    "north-gate-shop-terrace":{x:-8.86,z:-.94,look:[-11.85,1.35,-7.62],place:"北大门 · 临街露台",
      hint:"沿凝聚新天地的路缘，可近看玻璃栏板和店前非机动车停放带"},
    "huanghe-junction":{x:20.85,z:39.02,look:[20.67,.36,52.70],place:"北大门外 · 黄河路口",
      hint:"从路缘坡口走过街带，回头可看校名石和两侧广场"},
  };

  function planters(){
    return [[18.6,16.0,4.25,1.67],[21.42,17.81,4.15,1.64],[24.05,20.32,4.63,1.85],
      [27.01,23.02,4.92,2.05],[29.05,26.63,6.15,2.55],[30.04,32.84,6.82,2.66],
      [25.19,26.57,5.52,2.0],[23.11,30.64,6.0,2.22],[27.12,33.3,4.15,1.64],
      [20.57,26.66,6.34,2.57],[17.15,23.05,5.77,2.35]];
  }
  const pitRadius=.53;
  function trees(){
    return [...planters(),[15.85,9.7,8.8,3.65],[17.13,13.1,9.08,3.66],[21.7,5.25,9.15,4.17],
      [26.4,2.27,9.65,4.67],[25.6,11.02,8.04,3.44],[30.17,10.93,9.81,4.38],[32.15,18.5,8.85,4.58],
      [34.18,25.8,10.19,4.45],[37.7,33.6,9.5,4.24],[45.57,34.8,11.2,4.7],[51.6,37.65,9.81,4.15],
      [57.2,39.49,10.17,5.2],[70.1,42.5,9.68,4.91],[37.91,14.6,11.57,5.30],[44.83,9.14,10.15,4.92],
      [31.0,-1.04,10.4,4.85],[35.2,-8.7,9.45,4.43],[44.11,-12.6,9.75,4.37],[52.24,3.45,11.0,4.77],
      [32.3,64.05,6.09,2.79],[39.75,62.35,7.11,3.02],[43.71,66.5,8.6,3.55],[30.8,72.48,7.4,3.45],
      [26.39,78.95,7.21,3.56],[49.95,67.2,8.3,3.31],[58.61,64.11,8.76,3.62],[12.88,81.35,6.49,2.43],
      [39.25,53.39,6.42,2.61],[55.64,59.5,7.16,2.86],[-10.64,6.75,2.10,.72],[-11.38,14.80,2.27,.78],
      [-11.14,22.26,1.96,.70],[-17.1,27.5,2.48,.91],[-24.53,38.87,4.96,1.87],[-31.3,38.97,5.28,2.01],
      [-38.64,38.9,5.46,2.08],[-44.9,38.41,5.22,2.10],[-31.37,-6.2,6.12,2.7],[-35.25,6.5,6.7,2.9],
      [-49.6,10.8,7.31,2.9],[-52.5,35.8,5.28,2.61],[-69.6,36.6,5.75,2.52],
      [15.85,86.65,6.29,2.91],[17.26,97.13,7.89,3.12],[11.61,102.64,6.99,2.85],[12.72,117.61,7.65,3.30],
      [10.93,130.95,6.62,2.49],[18.20,132.08,7.10,3.06],[32.46,113.91,8.44,3.94],[29.90,77.13,8.31,3.54],
      [38.42,82.42,9.06,4.98],[35.41,92.41,8.96,4.05],[27.18,88.5,7.51,3.60],[44.17,103.75,8.90,4.77],
      [52.57,93.71,8.88,4.27],[55.11,110.37,8.15,3.84],[-11.66,97.31,5.50,2.06],[-13.1,132.9,6.23,2.58],
      [-12.05,142.0,6.33,2.27],[-26.32,110.11,7.06,2.49],[-30.74,124.8,8.57,3.35]];
  }

  function paving(map,tiles,color,label,courtGrid=false){
    const m=material(label,color,map);
    m.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 siteXZ;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nsiteXZ=position.xz;");
      s.fragmentShader="varying vec2 siteXZ;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 p=siteXZ*vec2(${tiles[0].toFixed(2)},${tiles[1].toFixed(2)});
        vec2 c=floor(p),f=abs(fract(p+.5)-.5);
        float tone=fract(sin(dot(c+vec2(13.1,28.7),vec2(127.1,311.7)))*43758.55);
        float edge=smoothstep(.008,.023+.28*max(fwidth(p.x),fwidth(p.y)),min(f.x,f.y));
        diffuseColor.rgb*=.71+.17*edge+.17*tone;
        ${courtGrid?`
          vec2 course=mat2(.94,-.342,.342,.94)*siteXZ;
          vec2 joint=abs(fract(course/3.5+vec2(.21,.38))-.5)*3.5;
          float frame=1.-smoothstep(.028,.058+fwidth(course.x),min(joint.x,joint.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.61,.63),frame*.8);
        `:""}`);
    };
    m.customProgramCacheKey=()=>`north-gate-floor-${tiles.join("-")}-${courtGrid}`;
    return m;
  }

  function buildSurfaces(group,maps,materials){
    const {asphalt,pavingStone}=materials;
    const stone=paving(maps.slabs,[2.7,2.05],0xc8c2b1,"校门两侧步道浅灰小砖");
    const apron=paving(maps.slabs,[.92,.92],0xd1d0c8,"西侧树阵广场方形花岗岩",true);
    const granite=material("灰白路缘石",0xa8a99c,maps.slabs);
    const darkWalk=paving(maps.slabs,[3.6,3.6],0x898782,"西侧广场外深灰步道");
    const taxi=material("停车前场深灰铺面",0x89908f,maps.quay);
    const yellow=material("北门路面黄漆",0xd3a23a,null),white=material("黄河路口旧标线",0xd2cfc1,null);
    const crossing=material("黄河路过街带磨耗漆",0xc6c0ab,null);
    crossing.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 roadPaint;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nroadPaint=position.xz;");
      shader.fragmentShader="varying vec2 roadPaint;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float grit=fract(sin(dot(floor(roadPaint*133.),vec2(37.2,61.8)))*43758.545);
        float scuff=.5+.25*sin(roadPaint.x*9.+roadPaint.y*13.)+.25*cos(roadPaint.x*38.-roadPaint.y*18.);
        float fade=1.-smoothstep(.7,1.8,70.*length(fwidth(roadPaint)));
        diffuseColor.rgb*=.85+.11*scuff+fade*.12*(grit-.5);`);
    };
    crossing.customProgramCacheKey=()=>"north-gate-worn-road-paint";
    const ground=(name,outline,y,m)=>patch(group,name,outline,typeof y==="function"?y:()=>y,m);
    const markings=new Map();
    function paint(name,outline,y,m){
      if(!markings.has(name))markings.set(name,{m,positions:[],uv:[]});
      const {positions,uv}=markings.get(name);
      const contour=outline.map(([x,z])=>new T.Vector2(x,-z));
      for(const indices of T.ShapeUtils.triangulateShape(contour,[]))for(const i of indices){
        const {x,y:v}=contour[i];positions.push(x,typeof y==="function"?y(-v):y,-v);uv.push(x/2.55,-v/2.55);
      }
    }
    const line=(a,b,w,m=white,y=roadTop+.01,name=m.name)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],q=w*.5/Math.hypot(dx,dz),u=-dz*q,v=dx*q;
      const count=typeof y==="function"?Math.max(1,Math.ceil(Math.abs(dz)/.42)):1;
      for(let i=0;i<count;i++){
        const x0=a[0]+dx*i/count,z0=a[1]+dz*i/count,x1=a[0]+dx*(i+1)/count,z1=a[1]+dz*(i+1)/count;
        paint(name,[[x0+u,z0+v],[x0-u,z0-v],[x1-u,z1-v],[x1+u,z1+v]],y,m);
      }
    };
    const road=(name,samples,half)=>strip(group,name,samples,()=>-half,()=>half,p=>p.y,asphalt);
    road("黄河路双向主路",yellowRiver.samples.slice(0,eastEnd+1),halfHuanghe);
    road("黄河路双向主路",yellowRiver.samples.slice(westStart),halfHuanghe);
    road("路口北向道路",northRoad.samples.slice(northStart),halfNorth);
    gradedPatch(group,"黄河路与大学路交叉口",junction,junctionHeight,asphalt);
    // All four road meshes end on the same vertices as the intersection.
    const stations=forecourt.flatMap(([z],i)=>{
      if(!i)return [z];
      const start=forecourt[i-1][0],count=Math.ceil((z-start)/.45);
      return Array.from({length:count},(_,j)=>lerp(start,z,(j+1)/count));
    });
    const carriageway=stations.map(z=>[1,-1].map(side=>[forecourtEdge(side,z),roadHeight(z),z]));
    strips(group,"大学路街景",asphalt,[carriageway],1.72);
    ground("凝聚新天地停车前场",shopYard,parkingTop,taxi);
    ground("凝聚新天地外缘人行道",shopWalk,plazaTop,stone);
    for(const walk of wingWalks)gradedPatch(group,"北门翼墙前的沿街步带",walk,wingWalkHeight,asphalt);
    gradedPatch(group,"沿校门西侧的灰砖人行道",westRibbon,threshold,darkWalk);
    ground("北大门西侧树阵广场铺装",westCourt,plazaTop,apron);
    gradedPatch(group,"黄河路北侧坡脚人行道",northWestPaved,northWalkHeight,stone);
    for(const landing of [southLanding,northLanding])
      gradedPatch(group,"黄河路西侧过街坡口",landing,landingHeight,taxi,.48);
    for(const side of [-1,1]) {
      const apron=northRoad.samples.slice(northStart);
      const curb=(p)=>p.y+.079;
      strip(group,"西湖路两侧连续人行道",apron,()=>(halfNorth+.14)*side,()=>12.29*side,curb,stone);
      strip(group,"西湖路人行道灰色路缘",apron,()=>halfNorth*side,()=>(halfNorth+.14)*side,curb,granite);
    }
    ground("门前广场铺装",island,islandTop,pavingStone);
    for(const outline of lawns)ground("校名石环岛弧形草地",outline,islandTop+.008,materials.islandTurf);
    const bushes=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material("环岛低灌木",0x485a2c,null),4);
    const shrub=new T.Object3D();
    [[-1.35,13.15],[.85,13.10],[-1.30,-4.25],[1.15,-4.20]].forEach(([x,z],i)=>{
      shrub.position.set(x,islandTop+.16,z);shrub.scale.set(.23,.21,.24);
      shrub.rotation.y=i*1.4;shrub.updateMatrix();bushes.setMatrixAt(i,shrub.matrix);
    });
    bushes.name="环岛草坪四株低灌木";bushes.castShadow=true;group.add(bushes);
    const facing=[],facingUV=[];
    for(let i=0;i<island.length;i++){
      const a=island[i],b=island[(i+1)%island.length];
      line(a,b,.14,granite,islandTop+.002);
      for(const [p,y] of [[a,roadTop],[a,islandTop],[b,roadTop],[b,roadTop],[a,islandTop],[b,islandTop]]){
        facing.push(p[0],y,p[1]);facingUV.push((p[0]+p[1])/.7,y/.7);
      }
    }
    window.CampusGeometry.mesh(group,"校名石环岛石路缘立面",facing,facingUV,granite);

    function markCrossing(outline,direction,height=roadTop+.009){
      const [a,b,c,d]=outline;
      const length=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
      const span=(length(a,d)+length(b,c))*.5,n=Math.round(span/.54);
      const point=(t,u)=>[0,1].map(i=>lerp(lerp(a[i],d[i],t),lerp(b[i],c[i],t),u));
      const name="黄河路白色过街带";
      for(const u of [0,1])line(point(0,u),point(1,u),.044,crossing,height,name);
      for(let i=0;i<n;i++){
        const t=(i+.5)/n,tip=T.MathUtils.clamp(t+direction*.31/span,0,1),w=.039/span;
        paint(name,[point(t-w,0),point(tip-w,.5),point(t-w,1),point(t+w,1),point(tip+w,.5),point(t+w,0)],height,crossing);
      }
    }
    for(const [key,direction] of [["campus",-1],["north",1],["west",1],["east",-1],["stoneWest",-1],["stoneEast",1]])
      markCrossing(crossings[key],direction,key==="north"?z=>northGrade(z)+.009:roadTop+.009);
    // Clip both families of diagonal stripes against the traced outline, including its concave arc.
    function hatchedArea(name,outline,pitch){
      const edges=outline.map((p,i)=>[p,outline[(i+1)%outline.length]]);
      const height=outline.some(p=>p[1]<-16.2)?z=>roadHeight(z)+.011:roadTop+.011;
      for(const [a,b] of edges)line(a,b,.090,yellow,height,name);
      for(const sign of [-1,1]){
        const intercept=([x,z])=>z-sign*x,values=outline.map(intercept);
        const first=Math.ceil(Math.min(...values)/pitch),last=Math.floor(Math.max(...values)/pitch);
        for(let k=first;k<=last;k++){
          const level=k*pitch,ends=[];
          for(const [a,b] of edges){
            const va=intercept(a),vb=intercept(b);
            if((va>level)===(vb>level))continue;
            const t=(level-va)/(vb-va);
            ends.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)]);
          }
          ends.sort((a,b)=>a[0]-b[0]);
          for(let i=0;i+1<ends.length;i+=2)
            if(ends[i+1][0]-ends[i][0]>.015)line(ends[i],ends[i+1],.065,yellow,height,name);
        }
      }
    }
    const arc=Array.from({length:33},(_,i)=>{
      const x=lerp(-4.44,4.34,i/32);
      return [x,islandNorth+Math.sqrt(6.58**2-x*x)];
    });
    const boxJunction=[...arc,[4.34,32.31],[-4.44,32.69]];
    const wornPaint=material("网格区旧黄色路面",0x937337,asphalt.map);
    wornPaint.transparent=true;wornPaint.opacity=.46;wornPaint.depthWrite=false;
    ground("黄网格区磨耗底色",boxJunction,roadTop+.003,wornPaint);
    hatchedArea("大学路黄色禁停标线",boxJunction,.97);
    hatchedArea("门内三角导流标线",[[-1.72,-11.91],[1.64,-11.80],[-.06,-17.83]],.94);
    // The short radial and merging strokes can be distinguished individually in the nadir.
    const guideDashes=[
      [-6.25,-5.75,-5.55,-6.75],[-3.75,-8.3,-2.75,-8.85],[-.55,-9.35,.45,-9.35],[2.6,-8.7,3.6,-8.1],
      [5,-6.6,5.6,-5.85],[-6.5,-9.05,-5.65,-9.8],[-3.75,-11.05,-2.7,-11.4],[2.65,-11.3,3.7,-10.85],
      [5.2,-9.85,6.1,-9],[-6.6,-6.05,-6.2,-7.05],[-5.8,-9.25,-5.3,-10.1],[-4.55,-12.1,-4.2,-13.15],
      [-3.35,-15.1,-3,-16.2],[-2.5,-18.4,-2.2,-19.45],[4.55,-11.8,4.2,-12.85],[3.4,-14.9,3.05,-16],
      [2.4,-18.3,2.1,-19.35],[-6.65,4.6,-6.65,3.45],[-6.65,.95,-6.7,-.2],[-6.65,-2.55,-6.6,-3.7],
    ];
    const guideLevel=z=>(z< -18?window.CampusNorthApproachGround.grade(z):roadHeight(z))+.009;
    for(const [x,z,u,v] of guideDashes)line([x,z],[u,v],.064,white,guideLevel,"环岛弯道分道虚线");
    for(const side of [-1,1]){
      for(let z=12.1;z<31;z+=5.0)line([side*6.81,z],[side*6.81,z+1.60],.071);
    }
    const northPaint=z=>northGrade(z)+.011;
    for(let z=65;z<170;z+=5.45){
      for(const x of [-6.20,-2.95,3.78,6.83])line([x,z],[x,z+2.14],.070,white,northPaint);
    }
    for(const x of [.55,.71])for(let z=66.4;z<170;z+=2.25)line([x,z],[x,z+2.25],.068,yellow,northPaint);
    for(let s=4;s<yellowRiver.length-2;s+=4.96){
      const p=yellowRiver.row(s),q=yellowRiver.row(s+1.88);
      if(p.x> -24 && p.x<24)continue;
      for(const d of [-2.72,0,2.73])line([p.x+d*p.tz,p.z-d*p.tx],[q.x+d*q.tz,q.z-d*q.tx],d===0?.096:.075,d===0?yellow:white);
    }
    for(const [x,z,sign] of [[-8.21,28.7,1],[7.7,24.4,-1],[-6.31,68.1,-1],[7.55,70.5,1],[4.35,63.15,1]]){
      const points=[[-.085,-.72],[.085,-.72],[.085,.13],[.265,.13],[0,.79],[-.265,.13],[-.085,.13]];
      paint("大学路车道导向箭头",points.map(([d,n])=>[x+d,z+sign*n]),z>56?northPaint:roadTop+.012,white);
    }
    for(const [x,z,w,d,count] of [[-19.0,29.62,1.40,2.48,5],[-14.72,26.3,1.4,2.48,3],[-17.57,33.36,1.46,2.51,5]]){
      for(let i=0;i<=count;i++)line([x-i*w,z],[x-i*w,z-d],.052,white,parkingTop+.013);
      line([x,z-d],[x-count*w,z-d],.054,white,parkingTop+.013);
    }
    for(let i=1;i<yardBorder.length;i++)line(yardBorder[i-1],yardBorder[i],.070,yellow,plazaTop+.006,"停车场沿街黄边");
    for(const [name,{m,positions,uv}] of markings){
      const g=new T.BufferGeometry(),normals=new Float32Array(positions.length);
      for(let i=1;i<normals.length;i+=3)normals[i]=1;
      g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      g.setAttribute("normal",new T.BufferAttribute(normals,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      const item=new T.Mesh(g,m);item.name=name;item.receiveShadow=true;group.add(item);
    }
  }

  function buildFurniture(group,maps){
    const {box,rod,put,flush}=window.CampusGeometry.batch(group);
    const steel=material("黄河路灰色灯杆和护栏",0x687171,null), iron=material("深灰铸铁盖板",0x545651,null);
    const glass=material("黄河路灯罩",0xd0dad7,null),curb=material("树池与花坛石压边",0x9d9c8b,maps.slabs);
    const soil=material("树阵种植土",0x645d47,maps.lawn),wood=material("西侧广场木座椅",0x836858,null);
    const cylinder=new T.CylinderGeometry(1,1,1,18), fixtures=[];
    const shrub=new T.IcosahedronGeometry(1,1),green=[0x52633a,0x576b3b,0x70804d].map(color=>material("林缘灌木",color,maps.lawn));
    const streetKerb=material("门翼与黄河路转角浅灰石路缘",0xb6b7ad,maps.slabs);
    function layKerbs(points,level,height,width){
      const {samples}=makeCorridor(points,level,.48);
      for(let i=1;i<samples.length;i++) {
        const a=samples[i-1],b=samples[i],dx=b.x-a.x,dz=b.z-a.z;
        box(streetKerb,(a.x+b.x)*.5,(a.y+b.y-height)*.5,(a.z+b.z)*.5,
          Math.hypot(dx,dz)-.009,height,width,Math.atan2(-dz,dx));
      }
    }
    for(const edge of wingKerbs)layKerbs(edge.slice(1),(x,z)=>wingWalkHeight(x,z)+.008,.094,.110);
    for(const edge of junctionKerbs)layKerbs(edge,(x,z)=>Math.max(landingHeight(x,z),junctionHeight(x,z))+.008,.084,.136);

    const lidRim=material("黄河路圆井盖旧铁边",0x56564f,null),lidFace=material("黄河路圆井盖面",0x3b3d3a,null);
    const lids=[[17.87,43.26,.16],[13.32,42.53,.17],[9.74,43.42,.17],[6.50,44.19,.18],
      [2.32,45.04,.16],[-3.55,46.6,.18],[-8.08,47.78,.17],[-12.77,49.10,.18],
      [13.61,50.71,.16],[11.22,52.36,.17],[8.91,54.26,.17],[4.78,55.70,.15]];
    for(const [x,z,r] of lids){
      put(cylinder,lidRim,[x,roadTop+.002,z],[r,.010,r],[0,0,0]);
      put(cylinder,lidFace,[x,roadTop+.007,z],[r*.85,.008,r*.85],[0,0,0]);
    }
    for(const [x,z] of planters()) {
      const r=pitRadius,y=floor(x,z);
      put(cylinder,curb,[x,y+.043,z],[r,.087,r],[0,0,0]);
      put(cylinder,soil,[x,y+.089,z],[r-.044,.014,r-.044],[0,0,0]);
    }
    for(const [a,b,crest] of [[[20.1,3.7],[31.8,14.9],0],[[31.9,15.7],[35.31,32.1],0],
      [[35.7,30],[59.9,39.6],0],[[37,62.97],[50.3,67.3],1],[[14.63,81.83],[17.0,117.9],1]]){
      const n=Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])*2.1);
      for(let i=0;i<n;i++){
        const f=i/n,dx=Math.sin(i*2.44)*.44,dz=Math.cos(i*1.81)*.63,x=lerp(a[0],b[0],f)+dx,z=lerp(a[1],b[1],f)+dz;
        const y=crest?Math.max(northGrade(z)-.13,window.CampusNorthGateFrontages.hillHeight(x,z)):0;
        const h=.35+.20*Math.abs(Math.sin(i*1.94)),r=.38+.29*Math.abs(Math.cos(i*2.81));
        put(shrub,green[i%green.length],[x,y+h*.59,z],[r,h,.69*r],[0,i*2.18,0]);
      }
    }
    for(const [x,from,to] of [[11.70,8.79,11.16],[-11.27,9.16,13.28],[-10.89,14.55,17.28]]){
      for(let z=from;z<to;z+=.65){
        const size=Math.min(.637,to-z);
        box(curb,x,.039,z+size/2,.085,.091,size);
      }
    }
    for(const [x,z,angle] of [[25.83,28.71,-.1],[25.92,18.43,-.62],[30.27,34.98,.14],[16.0,18.13,1.57]]) {
      const y=floor(x,z);
      for(let i=0;i<4;i++)box(wood,x+.073*(i-1.5)*Math.sin(angle),y+.251,z+.073*(i-1.5)*Math.cos(angle),1.27,.040,.067,angle);
      for(const sign of [-1,1])box(steel,x+.47*sign*Math.cos(angle),y+.105,z-.47*sign*Math.sin(angle),.075,.239,.31,angle);
      fixtures.push([x,z,.31]);
    }
    for(const border of westRail)for(let i=1;i<border.length;i++){
      const [a,b]=[border[i-1],border[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.24);
      const y=.045;
      for(let j=0;j<=n;j++) {
        const x=lerp(a[0],b[0],j/n),z=lerp(a[1],b[1],j/n);
        rod(steel,[x,y,z],[x,y+.51,z],.025);fixtures.push([x,z,.125]);
      }
      for(const h of [.19,.48])rod(steel,[a[0],y+h,a[1]],[b[0],y+h,b[1]],.020);
    }
    for(const [x,z,turn] of [[11.73,10.05,1],[12.1,25.75,1],[-12.78,10.1,-1],[-11.66,27.2,-1],
      [20.4,36.6,1],[-19.3,37.13,-1],[14.03,56.5,1],[-13.18,57.78,-1],[13.48,71.44,1],
      [38.52,41.67,-1],[-41.9,37.3,-1],[60.4,45.9,1]]) {
      const y=Math.max(.02,floor(x,z)),height=4.82;
      rod(steel,[x,y,z],[x,y+height-.51,z],.054);
      const a=[x,y+height-.51,z],b=[x-turn*.49,y+height-.12,z],c=[x-turn*1.42,y+height,z];
      rod(steel,a,b,.045);rod(steel,b,c,.032);
      box(steel,c[0],c[1]-.006,c[2],.42,.075,.22);
      box(glass,c[0],c[1]-.053,c[2],.34,.02,.16);
      put(cylinder,iron,[x,y+.028,z],[.122,.056,.122],[0,0,0]);
      fixtures.push([x,z,.16]);
    }
    const signal=material("路口信号灯深铅灰",0x393a34,null);
    const state=[0x843c32,0x806b3a,0x467460].map(color=>material("交通灯透镜",color,null));
    for(const [x,z,turn,arm] of [[17.7,38.33,1,9.15],[-17.2,53.35,-1,8.42],[13.64,58.59,1,7.55]]) {
      const y=3.40,end=x-turn*arm;
      rod(steel,[x,.034,z],[x,y+.31,z],.087);rod(steel,[x,y,z],[end,y,z],.048);
      for(const u of [end+turn*.42,end+turn*2.07]){
        box(signal,u,y-.245,z,.245,.66,.20);
        for(const [i,m] of state.entries())put(cylinder,m,[u,y-.08-i*.177,z+(z>50?-.107:.107)],[.063,.030,.063],[Math.PI/2,0,0]);
      }
      fixtures.push([x,z,.2]);
    }
    for(const [x,z,w] of [[10.38,3.5,.23],[10.11,18.33,.28],[-10.52,11.15,.28],[-10.51,27.04,.31],[17.6,34.63,.31],[-15.7,35.56,.29]]){
      box(iron,x,Math.max(.004,floor(x,z)+.003),z,w,.014,.46);
      for(let j=0;j<6;j++)box(steel,x,Math.max(.013,floor(x,z)+.012),z-.182+j*.071,w-.048,.005,.013);
    }
    const post=[18.35,0,38.25];
    const g=new T.PlaneGeometry(2.05,.39),sign=document.createElement("canvas");sign.width=640;sign.height=144;
    const pen=sign.getContext("2d");pen.fillStyle="#345870";pen.fillRect(0,0,640,144);pen.strokeStyle="#ccd8d8";
    pen.lineWidth=4;pen.strokeRect(6,6,628,132);pen.fillStyle="#f3f1e7";pen.textAlign="center";pen.textBaseline="middle";
    pen.font='bold 72px "Microsoft YaHei", SimHei, sans-serif';pen.fillText("黄河路",320,74);
    const map=new T.CanvasTexture(sign);map.encoding=T.sRGBEncoding;
    const blade=new T.Mesh(g,material("黄河路路名牌",0xffffff,map));blade.name="黄河路路名牌";
    blade.position.set(post[0],2.39,post[2]);group.add(blade);
    rod(steel,post,[post[0],2.64,post[2]],.035);
    fixtures.push([post[0],post[2],.12]);
    flush();return fixtures;
  }

  function buildGateTraffic(group,maps){
    const {box,put,rod,flush}=window.CampusGeometry.batch(group);
    const curb=material("北门分流岛黄漆路缘",0xbfa04b,maps.slabs);
    const concrete=material("北门分流岛浅灰顶面",0xc8c0ac,maps.slabs);
    const equipment=material("北门浅灰喷涂柜体与立杆",0xaeb5b6,null);
    equipment.roughness=.54;
    const rubber=material("北门道口深灰减速带",0x353936,null);
    const inset=material("北门门禁黑色相机罩",0x22282b,null);
    inset.roughness=.38;
    const lens=material("北门抓拍机镜面",0x506c73,null);
    lens.roughness=.23;
    const marker=material("北门道口黄黑警示反光片",0xd2a33b,null);
    const display=document.createElement("canvas");display.width=192;display.height=352;
    const screen=display.getContext("2d"),light=screen.createLinearGradient(0,0,0,352);
    light.addColorStop(0,"#4775ad");light.addColorStop(.18,"#86aac6");light.addColorStop(1,"#a8c6cf");
    screen.fillStyle=light;screen.fillRect(0,0,192,352);screen.strokeStyle="#3b6b9d";
    screen.lineWidth=6;screen.strokeRect(4,4,184,344);
    screen.fillStyle="#4171a0";screen.beginPath();screen.moveTo(96,119);
    screen.bezierCurveTo(80,101,68,89,68,72);screen.arc(96,72,28,Math.PI,0);
    screen.bezierCurveTo(124,90,112,103,96,119);screen.fill();
    screen.fillStyle="#a7c3d7";screen.font='bold 27px Arial';screen.textAlign="center";
    screen.fillText("P",96,81);
    screen.fillStyle="#31547a";screen.font='bold 28px "Microsoft YaHei", SimHei, sans-serif';
    screen.fillText("三峡大学",96,171);screen.fillText("欢迎光临",96,206);
    const displayMap=new T.CanvasTexture(display);displayMap.encoding=T.sRGBEncoding;displayMap.anisotropy=4;
    const displayMat=new T.MeshBasicMaterial({name:"北门柜机欢迎屏",map:displayMap});
    const displayPane=new T.PlaneGeometry(1,1);
    const road=window.CampusNorthApproachGround;
    const elevation=z=>z< -18?road.grade(z):roadHeight(z);
    for(const [index,[x,z,w,d]] of trafficIslands.entries()){
      const y=elevation(z);
      const outline=[[x-w/2+.09,z-d/2],[x+w/2-.09,z-d/2],[x+w/2,z-d/2+.14],
        [x+w/2,z+d/2-.14],[x+w/2-.09,z+d/2],[x-w/2+.09,z+d/2],
        [x-w/2,z+d/2-.14],[x-w/2,z-d/2+.14]];
      patch(group,"北门分流岛顶面",outline,()=>y+.117,concrete);
      for(let i=0;i<outline.length;i++) {
        const [a,b]=[outline[i],outline[(i+1)%outline.length]],dx=b[0]-a[0],dz=b[1]-a[1];
        box(curb,(a[0]+b[0])*.5,y+.041,(a[1]+b[1])*.5,Math.hypot(dx,dz)+.01,.147,.032,Math.atan2(-dz,dx));
      }
      for(const side of [-1,1])for(let v=z-d/2+.37;v<z+d/2-.18;v+=.52)
        box(rubber,x+side*(w/2+.017),y+.052,v,.005,.094,.17);
      const approach=z+d*.23,direction=index===0?-1:1,angle=direction<0?Math.PI:0;
      const cabinetX=x-.057,panelZ=approach+.114*direction;
      box(equipment,cabinetX,y+.667,approach,.28,1.105,.22);
      box(inset,cabinetX,y+.676,panelZ,.235,1.037,.016);
      put(displayPane,displayMat,[cabinetX,y+.781,panelZ+.009*direction],[.169,.309,1],[0,angle,0]);
      box(inset,cabinetX,y+1.092,panelZ+.017*direction,.134,.107,.027);
      box(lens,cabinetX,y+1.087,panelZ+.032*direction,.090,.035,.012);
      for(const position of [-.043,.043])box(lens,cabinetX+position,y+.434,panelZ+.013*direction,.026,.021,.012);
      const readerX=x+.13,readerZ=approach-.30;
      box(equipment,readerX,y+.537,readerZ,.245,.843,.225);
      box(inset,readerX,y+.545,readerZ+.115*direction,.186,.753,.016);
      box(lens,readerX,y+.66,readerZ+.127*direction,.118,.036,.018);
      const mountZ=z-d*.19,poleTop=y+(index===1?3.32:3.85);
      box(concrete,x,y+.136,mountZ,.27,.051,.24);
      rod(equipment,[x,y+.13,mountZ],[x,poleTop,mountZ],.034);
      if(index===1) {
        rod(equipment,[x,poleTop,mountZ],[x+.62,poleTop,mountZ+.055],.020);
        box(equipment,x+.62,poleTop-.034,mountZ+.10,.137,.087,.21);
        box(lens,x+.62,poleTop-.039,mountZ+.215,.078,.054,.024);
      }
      for(const end of [-1,1]){
        const v=z+end*(d/2-.17);
        rod(rubber,[x,y+.111,v],[x,y+.318,v],.043);
        rod(marker,[x,y+.195,v],[x,y+.244,v],.044);
      }
    }
    const profile=new T.Shape([[-.091,-.030],[-.091,0],[-.068,.018],[-.031,.035],
      [.031,.035],[.068,.018],[.091,0],[.091,-.030]]
      .map(([u,v])=>new T.Vector2(u,v)));
    const hump=new T.ExtrudeGeometry(profile,{depth:.446,bevelEnabled:false});
    hump.rotateY(Math.PI/2);hump.translate(-.223,0,0);
    // At the entrance the motor lanes run between the feet of the two blades.
    // Their speed hump ends here, before the separate pedestrian passages.
    const innerZ=-30.7,innerCenter=road.streetCenter(innerZ),innerHalf=road.entryWalk.road(innerZ);
    for(const [a,b,paint] of [[[1.63,-12.05],[7.7,-14.37],false],[[.14,-17.92],[4.54,-19.68],false],
      [[innerCenter-innerHalf+.17,innerZ],[innerCenter-.12,innerZ],true]]) {
      const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),count=Math.ceil(length/.46);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count,x=lerp(a[0],b[0],t),z=lerp(a[1],b[1],t);
        put(hump,paint&&i%2===0?marker:rubber,[x,elevation(z),z],[length/count/.46,1,1],[0,-Math.atan2(dz,dx),0]);
      }
    }
    flush();
    for(const part of group.children)if(part.material===displayMat)part.castShadow=false;
    const canvas=document.createElement("canvas");canvas.width=192;canvas.height=230;
    const pen=canvas.getContext("2d");
    pen.fillStyle="#22548a";pen.fillRect(0,0,192,230);
    pen.strokeStyle="#c4d6e8";pen.lineWidth=4;pen.strokeRect(6,6,180,218);
    pen.fillStyle="#f0f3e8";pen.textAlign="center";pen.textBaseline="middle";
    pen.font='bold 26px "Microsoft YaHei", SimHei, sans-serif';
    pen.fillText("温馨",52,47);pen.fillText("提示",52,73);
    pen.beginPath();pen.moveTo(100,49);pen.lineTo(157,59);pen.lineTo(152,78);pen.lineTo(97,67);
    pen.closePath();pen.fill();pen.fillRect(124,31,6,26);pen.fillRect(111,30,33,5);
    pen.font='bold 21px "Microsoft YaHei", SimHei, sans-serif';
    pen.fillText("您已进入监控区域",96,122);
    pen.fillText("请注意行为规范",96,167);
    const signMap=new T.CanvasTexture(canvas);signMap.encoding=T.sRGBEncoding;signMap.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(.737,.883),material("北门分流岛蓝色提示牌",0xffffff,signMap));
    sign.name="北门分流岛蓝色提示牌";
    const [signX,signZ]=trafficIslands[1];
    sign.position.set(signX,elevation(signZ)+1.36,signZ-.48);group.add(sign);
  }

  const blocksTraffic=(x,z)=>trafficIslands.some(([u,v,w,d])=>
    Math.abs(x-u)<w*.5+.09 && Math.abs(z-v)<d*.5+.10);

  function overview(){
    const toPlan=p=>survey.plan(...p),station=p=>survey.plan(p.x,p.z);
    const huanghe=window.CAMPUS.roads.find(r=>r.id==="huanghe-road").points;
    const west=survey.huanghe.at(-1)[0],east=survey.huanghe[0][0];
    const runs={
      "huanghe-road":[[...huanghe.filter(p=>survey.local(...p)[0]>west+.01),...yellowRiver.samples.slice(westStart).reverse().map(station)],
        [...yellowRiver.samples.slice(0,eastEnd+1).reverse().map(station),...huanghe.filter(p=>survey.local(...p)[0]<east-.01)]],
      "xihu-road":[northRoad.samples.slice(northStart).map(station)],
      "university-road":[window.CAMPUS.roads.find(r=>r.id==="university-road").points.filter(p=>survey.local(...p)[1]<=-17.99)],
    };
    const patches=[];
    function area(name,surface,outline){patches.push({name,surface,points:outline.map(toPlan)});}
    area("北门大学路车道","asphalt",[...forecourt.map(([z,x])=>[x,z]),...forecourt.slice().reverse().map(([z,,x])=>[x,z])]);
    area("北门黄河路口","asphalt",junction);
    for(const outline of [...wingWalks,shopYard,shopWalk,westCourt,westRibbon,southLanding,northLanding,northWestPaved])
      area("北门路侧铺装","pavement",outline);
    area("校名石环岛","stone",island);
    for(const lawn of lawns)area("校名石环岛草坪","grass",lawn);
    for(const [x,z] of planters()){
      const rim=Array.from({length:12},(_,i)=>[x+pitRadius*Math.cos(i*Math.PI/6),z+pitRadius*Math.sin(i*Math.PI/6)]);
      area("西侧树阵树池","soil",rim);
    }
    const g=window.CampusNorthApproachGround,e=g.entryWalk;
    for(const side of [-1,1]){
      const border=[],opposite=[],outer=[],inner=[];
      const last=e.ends[side].outside,lip=g.yunlin.point(side*e.road(last),g.yunlin.crossEnd);
      for(let i=0;i<=96;i++){
        const z=lerp(e.nose(side,0),e.tip(side),i/96),w=Math.max(0,e.half(side,z)),x=e.mid(side,z);
        border.push([x-w,z]);opposite.push([x+w,z]);
        const zo=lerp(e.start,last,i/96),zi=lerp(e.start,lip[1],i/96);
        outer.push([g.streetCenter(zo)+side*e.outer(side,zo),zo]);
        inner.push([g.streetCenter(zi)+side*e.road(zi),zi]);
      }
      area("门内灰色步道","pavement",[...outer,...inner.reverse()]);
      area("门内分隔绿岛","grass",[...border,...opposite.reverse()]);
    }
    const streetTrees=[...planters(),...e.trees].map(([x,z,height])=>[...survey.plan(x,z),height]);
    return {runs,patches,trees:streetTrees};
  }

  function build(scene,maps,materials){
    const group=new T.Group();group.name="北大门外黄河路与两侧广场";scene.add(group);
    buildSurfaces(group,maps,materials);
    const fixtures=buildFurniture(group,maps);
    buildGateTraffic(group,maps);
    const updateFrontage=window.CampusNorthGateFrontages.build(group,maps,{hoarding});
    return {trees:trees(),fixtures,updateFrontage};
  }

  window.CampusNorthGateStreet={build,floor,terrain,treeGround,canWalk,region,stops,blocksTraffic,islandTop,roadHeight,overview};
})();
