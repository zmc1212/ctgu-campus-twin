(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const {patch,makeCorridor,strip}=window.CampusGeometry;
  const {northGrade}=window.CampusNorthGateFrontages;
  const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  const material=(name,color,map)=>new T.MeshStandardMaterial({name,color,map,roughness:.87,side:T.DoubleSide});
  const avenueEdge=11.71,roadTop=-.023,plazaTop=.062;
  const yellowRiver=makeCorridor([[-125,42],[-67,43.7],[-34,45.3],[-9,46.0],[20,47.35],
    [46,50.5],[75,55.0],[114,60.3]],()=>roadTop,1.18);
  const northRoad=makeCorridor([[.6,52],[.89,65],[.49,85],[.40,105],[.62,127],[-.38,151],[-.76,174]],(_x,z)=>northGrade(z),.93);
  const junction=[[-16.9,36.8],[-17.2,53.3],[-12.05,56.2],[-8.8,60.65],[10.7,60.62],
    [12.45,56.7],[17.3,54.7],[22.35,53.4],[22.15,39.8],[16.2,37.55],[12.5,34.65],[10.7,32.36],[-11.7,32.36]];
  const westCourt=[[11.69,11.2],[18.18,12.8],[24.58,15.67],[29.82,21.97],[33.16,30.66],
    [32.55,36.18],[26.6,36.35],[21.08,36.38],[17.0,32.5],[11.72,27.43]];
  const westRibbon=[[11.71,-17.98],[13.52,-17.98],[14.57,.4],[14.09,11.9],[12.88,21.3],
    [12.45,28.0],[14.6,30.9],[15.76,33.7],[13.67,35.3],[10.93,32.34],[9.82,31.34],[10.64,12.03],[11.71,8.14]];
  const shopYard=[[-44.7,33.43],[-40.75,22.55],[-29.82,15.5],[-18.91,-1.82],[-12.17,1.09],
    [-11.67,4.58],[-10.58,17.52],[-11.25,32.37],[-15.62,35.58],[-25.62,36.52],[-44.15,35.72]];
  const shopWalk=[[-46.2,37.64],[-18.04,38.11],[-16.38,36.5],[-12.77,34.22],[-10.9,32.27],
    [-12.0,32.06],[-17.0,35.04],[-28.05,35.83],[-46.2,35.62]];
  const parkingTop=.026;
  const northWestPaved=[[11.25,59.25],[16.2,56.27],[23.7,56.4],[32.2,55.75],[33.15,61.78],
    [28.74,67.56],[22.37,69.91],[12.33,76.52],[11.06,73.74]];
  const southLanding=[[16.33,35.74],[20.72,37.45],[22.13,40.83],[18.29,41.16],[16.69,38.81]];
  const northLanding=[[18.23,53.17],[21.06,52.96],[22.91,56.42],[23.9,57.38],[18.85,57.67],[16.91,56.69]];
  // Trace the two light kerbs against the calibrated school photograph.
  const wingKerbs=[
    [[-8.88,-13.50],[-8.81,-9.10],[-8.72,-5.80],[-8.47,-1.10],[-8.57,2.75],[-9.27,5.35],[-10.27,7.08]],
    [[8.10,-13.50],[8.27,-9.40],[8.61,-5.75],[8.81,-1.35],[8.94,2.82],[9.43,5.27],[10.26,7.08]],
  ];
  const wingWalks=wingKerbs.map((edge,i)=>{
    const x=i===0?-13.03:11.71;
    return [...edge,[x,edge.at(-1)[1]],[x,edge[0][1]]];
  });
  const wingWalkTop=.061;
  const landingHeight=(x,z)=>{
    const depth=z<46?41.08-z:z-53.08;
    return roadTop+Math.max(0,northGrade(z))+.082*smoothstep(depth,-.12,1.36);
  };
  const junctionKerbs=[
    [[13.70,35.37],[15.49,36.02],[16.37,37.23],[16.73,38.66],[17.51,39.88],[18.55,40.96]],
    [[20.60,40.68],[21.91,40.49],[23.45,40.58],[25.54,41.04],[29.10,41.92]],
    [[18.54,53.15],[17.20,53.50],[15.82,54.48],[14.64,55.81],[13.36,57.62],[12.03,60.15]],
    [[20.55,53.12],[22.09,53.39],[23.61,53.65],[26.09,54.06],[29.21,54.75]],
  ];
  const hoarding=[[-66.9,54.58],[-20.3,53.69],[-16.2,55.52],[-12.68,59.21],[-11.29,64.85],[-11.35,80.4],[-16.8,92.2],[-66.9,88.1]];
  const westRail=[[[11.84,27.55],[13.3,30.72],[16.26,33.33],[18.50,35.65]],[[21.76,37.22],[25.45,38.02],[30.76,38.22]]];
  // The three narrow islands sit just beyond the short yellow taper in the entrance.
  const trafficIslands=[[-3.12,-18.65,.72,4.18],[.01,-18.70,.76,4.23],[3.10,-18.68,.72,4.16]];

  function contains(outline,x,z){
    let inside=false;
    for(let i=0,j=outline.length-1;i<outline.length;j=i++){
      const [a,b]=outline[i],[u,v]=outline[j];
      if((b>z)!==(v>z) && x<(u-a)*(z-b)/(v-b)+a)inside=!inside;
    }
    return inside;
  }
  const on=(x,z,shape)=>contains(shape,x,z);
  function threshold(x,z){
    return plazaTop*smoothstep(z,-18,-13)*smoothstep(Math.abs(x)-avenueEdge,0,.48);
  }
  const onWestFront=(x,z)=>x>9 && x<34 && z> -18 && z<38 && (on(x,z,westCourt)||on(x,z,westRibbon));
  const onShopFront=(x,z)=>x< -10.55 && x> -46.2 && z> -2 && z<38.5 && (on(x,z,shopYard)||on(x,z,shopWalk));
  const nearNorthWalk=(x,z)=>x>10.4 && x<33.25 && z>55.55 && z<76.5 && on(x,z,northWestPaved);
  const westCrossing=(x,z)=>x>18.78 && x<20.35 && z>=40.63 && z<53.18;
  const southCrossing=(x,z)=>x> -15.95 && x<18.95 && z>32.7 && z<36.35;
  const onLanding=(x,z)=>z>35.5 && z<58 && x>16 && x<24 && (on(x,z,southLanding)||on(x,z,northLanding));
  function floor(x,z){
    if(z> -13.5 && z<7.08 && Math.abs(x)>8 && wingWalks.some(walk=>on(x,z,walk)))return wingWalkTop;
    if(onWestFront(x,z))return on(x,z,westCourt)?plazaTop:threshold(x,z);
    if(onShopFront(x,z))return on(x,z,shopWalk)?plazaTop:parkingTop;
    if(nearNorthWalk(x,z))return northGrade(z)+plazaTop+.017;
    if(onLanding(x,z))return landingHeight(x,z);
    if(z>30)return roadTop;
    return 0;
  }
  function terrain(x,z,prior){
    if(z< -18 || z>176 || x< -127 || x>116)return prior;
    if(z>57 && Math.abs(x)<79)prior=Math.max(prior,northGrade(z)*lerp(.70,1,1-smoothstep(Math.abs(x),14,37))-.15);
    const pave=(z<36 && Math.abs(x)<13.5) || (z<39 && x> -47 && x<34 && (onShopFront(x,z)||onWestFront(x,z))) ||
      (z>30 && z<62 && x> -20 && x<25 && on(x,z,junction)) || nearNorthWalk(x,z) || onLanding(x,z);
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
    return onWestFront(x,z)||onShopFront(x,z)||southCrossing(x,z)||westCrossing(x,z)||nearNorthWalk(x,z)||onLanding(x,z);
  }
  function region(x,z){
    if(z>31.8)return "huanghe-junction";
    if(z>9.8 && onWestFront(x,z))return "north-gate-west-plaza";
    if(z>8 && onShopFront(x,z))return "north-gate-shops";
    if(x< -8.8 && x> -13 && z> -11.4 && z<1.9)return "north-gate-shop-terrace";
    if(z< -8.8 && z> -22.5 && Math.abs(x)<10.8)return "north-gate-entry";
    return null;
  }
  const stops={
    "north-gate-entry":{x:5.35,z:-9.72,look:[.2,1.34,-21.8],place:"北大门 · 门翼通行口",
      hint:"从两侧门廊通向大学路，转身可隔着导流线回看校名石"},
    "north-gate-west-plaza":{x:19.85,z:23.45,look:[-.5,1.4,1.1],place:"北大门 · 西侧树阵广场",
      hint:"沿浅灰石砖走到树下，可转身看北大门和黄河路口"},
    "north-gate-shops":{x:-13.82,z:26.45,look:[-19.15,3.60,12.65],place:"北大门 · 凝聚新天地门前",
      hint:"经过沿街店面和停车前场，沿人行道走向黄河路口"},
    "north-gate-shop-terrace":{x:-8.86,z:-.94,look:[-11.85,1.35,-7.62],place:"北大门 · 临街露台",
      hint:"沿凝聚新天地的路缘，可近看玻璃栏板和店前非机动车停放带"},
    "huanghe-junction":{x:18.88,z:39.14,look:[19.60,.36,52.70],place:"北大门外 · 黄河路口",
      hint:"从路缘坡口走过街带，回头可看校名石和两侧广场"},
  };

  function planters(){
    return [[18.6,16.0,4.25,1.67],[21.42,17.81,4.15,1.64],[24.05,20.32,4.63,1.85],
      [27.01,23.02,4.92,2.05],[29.05,26.63,6.15,2.55],[30.04,32.84,6.82,2.66],
      [25.19,26.57,5.52,2.0],[23.11,30.64,6.0,2.22],[27.12,33.3,4.15,1.64],
      [20.57,26.66,6.34,2.57],[17.15,23.05,5.77,2.35]];
  }
  function trees(){
    return [...planters(),[15.85,9.7,8.8,3.65],[17.13,13.1,9.08,3.66],[21.7,5.25,9.15,4.17],
      [26.4,2.27,9.65,4.67],[25.6,11.02,8.04,3.44],[30.17,10.93,9.81,4.38],[32.15,18.5,8.85,4.58],
      [34.18,25.8,10.19,4.45],[37.7,33.6,9.5,4.24],[45.57,34.8,11.2,4.7],[51.6,37.65,9.81,4.15],
      [57.2,39.49,10.17,5.2],[70.1,42.5,9.68,4.91],[37.91,14.6,11.57,5.30],[44.83,9.14,10.15,4.92],
      [31.0,-1.04,10.4,4.85],[35.2,-8.7,9.45,4.43],[44.11,-12.6,9.75,4.37],[52.24,3.45,11.0,4.77],
      [32.3,64.05,6.09,2.79],[39.75,62.35,7.11,3.02],[43.71,66.5,8.6,3.55],[30.8,72.48,7.4,3.45],
      [26.39,78.95,7.21,3.56],[49.95,67.2,8.3,3.31],[58.61,64.11,8.76,3.62],[12.88,81.35,6.49,2.43],
      [39.25,53.39,6.42,2.61],[55.64,59.5,7.16,2.86],[-12.30,5.99,5.65,1.69],[-12.28,12.45,6.25,1.83],
      [-12.51,17.91,5.68,1.81],[-17.1,27.5,4.55,1.73],[-24.53,38.87,4.96,1.87],[-31.3,38.97,5.28,2.01],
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

  function gradedPavement(group,name,outline,level,m){
    const points=outline.map(([x,z])=>new T.Vector2(x,-z)),positions=[],uv=[];
    for(const ids of T.ShapeUtils.triangulateShape(points,[])){
      const [a,b,c]=ids.map(i=>points[i]),divisions=Math.ceil(Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))/.91);
      const add=(i,j)=>{
        const s=i/divisions,t=j/divisions,x=a.x+(b.x-a.x)*s+(c.x-a.x)*t,z=-(a.y+(b.y-a.y)*s+(c.y-a.y)*t);
        positions.push(x,level(x,z),z);uv.push(x/2.55,z/2.55);
      };
      for(let i=0;i<divisions;i++)for(let j=0;j<divisions-i;j++){
        add(i,j);add(i+1,j);add(i,j+1);
        if(i+j+1<divisions){add(i+1,j);add(i+1,j+1);add(i,j+1);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const item=new T.Mesh(g,m);item.name=name;item.receiveShadow=true;group.add(item);
  }

  function buildSurfaces(group,maps,materials){
    const {asphalt,pavingStone,roadSample}=materials;
    const stone=paving(maps.slabs,[2.7,2.05],0xc8c2b1,"校门两侧步道浅灰小砖");
    const apron=paving(maps.slabs,[.92,.92],0xd1d0c8,"西侧树阵广场方形花岗岩",true);
    const granite=material("灰白路缘石",0xa8a99c,maps.slabs);
    const darkWalk=paving(maps.slabs,[3.6,3.6],0x898782,"西侧广场外深灰步道");
    const taxi=material("停车前场深灰铺面",0x89908f,maps.quay),turf=material("校名石环岛草地",0x758651,maps.lawn);
    const wingWalkMaterial=material("门翼步带灰色沥青",0xb2b5b0,roadSample);
    const yellow=material("大学路黄色禁停标线",0xc0a052,null),white=material("黄河路口旧标线",0xd2cfc1,null);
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
      paint(name,[[a[0]+u,a[1]+v],[a[0]-u,a[1]-v],[b[0]-u,b[1]-v],[b[0]+u,b[1]+v]],y,m);
    };
    const road=(name,path,half)=>strip(group,name,path.samples,()=>-half,()=>half,p=>p.y,asphalt);
    road("黄河路双向主路",yellowRiver,5.68);
    road("路口北向道路",northRoad,9.78);
    ground("黄河路与大学路交叉口",junction,roadTop-.001,asphalt);
    ground("凝聚新天地停车前场",shopYard,parkingTop,taxi);
    ground("凝聚新天地外缘人行道",shopWalk,plazaTop,stone);
    for(const walk of wingWalks)ground("北门翼墙前的沿街步带",walk,wingWalkTop,wingWalkMaterial);
    gradedPavement(group,"沿校门西侧的灰砖人行道",westRibbon,threshold,darkWalk);
    ground("北大门西侧树阵广场铺装",westCourt,plazaTop,apron);
    gradedPavement(group,"黄河路北侧坡脚人行道",northWestPaved,(_x,z)=>northGrade(z)+plazaTop+.017,stone);
    for(const landing of [southLanding,northLanding])
      gradedPavement(group,"黄河路西侧过街坡口",landing,landingHeight,taxi);
    for(const side of [-1,1]) {
      const apron=northRoad.samples.filter(p=>p.z>59.5);
      const curb=(p)=>p.y+plazaTop+.035;
      strip(group,"西湖路两侧连续人行道",apron,()=>9.78*side,()=>12.29*side,curb,stone);
      strip(group,"西湖路人行道灰色路缘",apron,()=>9.72*side,()=>9.92*side,curb,granite);
    }
    const halfIsland=4.5, island=[];
    for(const [start,cz] of [[0,10.02],[Math.PI,-2.36]]) {
      for(let i=0;i<=32;i++){
        const a=start+i*Math.PI/32;
        island.push([halfIsland*Math.cos(a),cz+halfIsland*Math.sin(a)]);
      }
    }
    ground("门前广场铺装",island,-.006,pavingStone);
    const cap=(at,north)=>{
      const outline=[];
      for(let i=0;i<=24;i++){
        const a=i*Math.PI/24;
        outline.push([4.10*Math.cos(a),at+north*4.11*Math.sin(a)]);
      }
      ground("校名石环岛弧形草地",outline,.012,turf);
    };
    cap(10.11,1);cap(-2.39,-1);
    for(let i=0;i<island.length;i++){
      const a=island[i],b=island[(i+1)%island.length];
      line(a,b,.14,granite,.018);
    }

    function crossings(x0,x1,z0,z1,across,height=roadTop+.009,chevrons=0){
      const span=across?x1-x0:z1-z0, n=Math.ceil(span/.54);
      const name="黄河路白色过街带";
      if(chevrons){
        if(across)for(const z of [z0,z1])line([x0,z],[x1,z],.044,crossing,height,name);
        else for(const x of [x0,x1])line([x,z0],[x,z1],.044,crossing,height,name);
      }
      for(let i=0;i<n;i++){
        if(chevrons){
          const station=(i+.5)*span/n;
          const tip=T.MathUtils.clamp(station+chevrons*.31,.018,span-.018);
          const [a,b,c]=across
            ?[[x0+station,z0],[x0+tip,(z0+z1)/2],[x0+station,z1]]
            :[[x0,z0+station],[(x0+x1)/2,z0+tip],[x1,z0+station]];
          const d1=new T.Vector2(b[0]-a[0],b[1]-a[1]).normalize();
          const d2=new T.Vector2(c[0]-b[0],c[1]-b[1]).normalize();
          const n1=new T.Vector2(-d1.y,d1.x),n2=new T.Vector2(-d2.y,d2.x);
          const join=n1.clone().add(n2).normalize();
          const shift=join.multiplyScalar(.037/join.dot(n1));
          paint(name,[[a[0]+.037*n1.x,a[1]+.037*n1.y],[b[0]+shift.x,b[1]+shift.y],
            [c[0]+.037*n2.x,c[1]+.037*n2.y],[c[0]-.037*n2.x,c[1]-.037*n2.y],
            [b[0]-shift.x,b[1]-shift.y],[a[0]-.037*n1.x,a[1]-.037*n1.y]],height,crossing);
          continue;
        }
        const d=i*span/n, w=.27;
        const outline=across?rect(x0+d,z0,x0+d+w,z1):rect(x0,z0+d,x1,z0+d+w);
        paint(name,outline,height,crossing);
      }
    }
    crossings(-10.85,11.13,33.12,35.07,true,roadTop+.009,-1);
    crossings(-8.62,10.18,57.84,59.88,true,z=>northGrade(z)+.009,1);
    crossings(18.65,20.50,40.76,53.0,false,roadTop+.009,1);
    crossings(-17.4,-15.65,38.49,52.12,false,roadTop+.009,-1);
    crossings(4.65,10.26,7.08,8.62,true);
    crossings(-10.27,-4.65,7.08,8.62,true,roadTop+.009,1);
    // The small taper on the campus side of the stone is visible between the gate wings.
    const tip=-14.05,tail=-6.74;
    const taper=z=>.21+1.11*(z-tip)/(tail-tip);
    for(const side of [-1,1])line([side*taper(tip),tip],[side*taper(tail),tail],.085,yellow);
    for(let z=tip+.61;z<tail-.52;z+=.73) {
      line([-taper(z),z],[taper(z+.64),z+.64],.066,yellow);
      line([taper(z),z],[-taper(z+.64),z+.64],.066,yellow);
    }
    const xmin=-4.9,xmax=4.1,zmin=15.75,zmax=32.12;
    for(const [a,b] of [[[xmin,zmin],[xmax,zmin]],[[xmin,zmax],[xmax,zmax]],[[xmin,zmin],[xmin,zmax]],[[xmax,zmin],[xmax,zmax]]])line(a,b,.13,yellow);
    for(const side of [-1,1])for(let c=-8.2;c<17.5;c+=.82) {
      const from=Math.max(0,-c),to=Math.min(xmax-xmin,zmax-zmin-c);
      if(to>from+.05)line([side>0?xmin+from:xmax-from,zmin+c+from],[side>0?xmin+to:xmax-to,zmin+c+to],.081,yellow);
    }
    for(const side of [-1,1]){
      for(let z=11.3;z<31;z+=5.0)line([side*7.66,z],[side*7.66,z+1.77],.071);
      line([side*11.23,14.7],[side*10.79,31.9],.067);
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
    const curbPaint=shopWalk.slice(5);
    for(let i=1;i<curbPaint.length;i++)line(curbPaint[i-1],curbPaint[i],.070,yellow,plazaTop+.006);
    for(const [a,b] of [[[16.63,36.12],[20.34,37.75]],[[17.99,55.30],[21.80,54.57]]]) {
      const height=z=>landingHeight(0,z)+.006;
      line(a,b,.058,yellow,height,"黄河路坡口边线");
    }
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
    for(const edge of wingKerbs)layKerbs(edge,()=>wingWalkTop+.008,.094,.110);
    for(const edge of junctionKerbs)layKerbs(edge,(x,z)=>landingHeight(x,z)+.017,.084,.136);

    const lidRim=material("黄河路圆井盖旧铁边",0x56564f,null),lidFace=material("黄河路圆井盖面",0x3b3d3a,null);
    const lids=[[17.87,43.26,.16],[13.32,42.53,.17],[9.74,43.42,.17],[6.50,44.19,.18],
      [2.32,45.04,.16],[-3.55,46.6,.18],[-8.08,47.78,.17],[-12.77,49.10,.18],
      [13.61,50.71,.16],[11.22,52.36,.17],[8.91,54.26,.17],[4.78,55.70,.15]];
    for(const [x,z,r] of lids){
      put(cylinder,lidRim,[x,roadTop+.002,z],[r,.010,r],[0,0,0]);
      put(cylinder,lidFace,[x,roadTop+.007,z],[r*.85,.008,r*.85],[0,0,0]);
    }
    for(const [x,z] of planters()) {
      const r=.53,y=floor(x,z);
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
    const elevation=z=>z< -18?road.grade(z):roadTop;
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
    for(const [z,paint] of [[-14.62,false],[-23.62,true]]) {
      const y=elevation(z);
      for(let x=-10.72;x<10.74;x+=.46)
        put(hump,paint&&Math.round((x+10.72)/.46)%2===0?marker:rubber,[x,y,z],[1,1,1],[0,0,0]);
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
    sign.position.set(.01,1.36,-19.18);group.add(sign);
  }

  const blocksTraffic=(x,z)=>trafficIslands.some(([u,v,w,d])=>
    Math.abs(x-u)<w*.5+.09 && Math.abs(z-v)<d*.5+.10);

  function build(scene,maps,materials){
    const group=new T.Group();group.name="北大门外黄河路与两侧广场";scene.add(group);
    buildSurfaces(group,maps,materials);
    const fixtures=buildFurniture(group,maps);
    buildGateTraffic(group,maps);
    window.CampusNorthGateFrontages.build(group,maps,{hoarding});
    return {trees:trees(),fixtures};
  }

  window.CampusNorthGateStreet={build,floor,terrain,treeGround,canWalk,region,stops,blocksTraffic};
})();
