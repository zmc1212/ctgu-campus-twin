(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const crossing={u:159.5,half:1.48};
  const library=window.CAMPUS.buildings.find(b=>b.id==="library");
  const [doorX,doorY]=window.CAMPUS.bioEntrance;
  const door={x:doorX-library.x,z:doorY-library.y,width:2.52};
  const stair={x:84.72,z0:235.95,z1:254.05,run:.31,rise:.074,count:3};
  const hall={front:85.8,back:117.5,north:211.7,south:235.65,bottom:2.88,top:23.85/1.86};
  const sign={x:70.3,z:247.95,yaw:-Math.PI/2-.27};
  const plazaY=(x,z)=>.487+.0073*(x-46)+.0012*(z-250);
  const landingY=plazaY(stair.x,door.z)+stair.rise*stair.count;
  const museum=window.CampusBioHistoryMuseum.create(door,landingY);
  const beds=[
    {lip:.25,points:[[67.7,217.8],[74.3,212.35],[83.75,211.65],[84.3,217.1],[80.94,220.60],[73.75,221.08]]},
    {lip:.31,points:[[56.12,256.05],[61.26,251.29],[68.53,248.57],[78.86,248.63],[80.73,252.95],
      [77.68,257.70],[67.67,261.52],[61.26,261.63],[57.16,259.14]]},
    {lip:.22,points:[[78.15,269.26],[83.67,264.12],[89.85,264.55],[96.05,268.97],[91.33,273.06],[83.02,273.62]]},
  ];
  const masses=[
    {x:91.4,z:196.3,w:25.2,d:17.25,levels:5},
    {x:103.5,z:186.15,w:26.0,d:13.9,levels:5},
    {x:100.65,z:206.45,w:23.8,d:14.0,levels:3},
    {x:82.75,z:254.6,w:35.15,d:17.45,levels:5},
    {x:110.0,z:247.15,w:19.0,d:20.9,levels:5},
  ];
  const stops={
    "bio-forecourt":{place:"生材楼 · 铺装前场",section:"river",hint:"沿灰白石板向前，右手是斜边种植池，铜色格栅下方右侧是玻璃入口",
      x:58.15,z:247.55,look:[87.2,4.2,233.9]},
    "bio-louvers":{place:"生材楼 · 铜色格栅下",section:"river",hint:"抬头看格栅在转角连续包覆，底部斜收后接到下方的通高玻璃",
      x:73.4,z:240.55,look:[86.4,6.65,229.2]},
    "bio-entry":{place:"生材楼 · 玻璃入口",section:"river",hint:"沿石阶走过中间打开的玻璃门，进入校史馆序厅",
      x:82.43,z:door.z+1.31,look:[door.x+.46,1.91,door.z+.04]},
    ...museum.stops,
  };

  function inside(x,z,polygon){
    let hit=false;
    for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
      const [a,b]=polygon[i],[c,d]=polygon[j];
      if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
    }
    return hit;
  }

  function create(road){
    const lip=Array.from({length:94},(_,i)=>{
      const u=lerp(178.8,153.60,i/93),[x,z]=road.lanePoint(u,1,.992);
      return {x,z,y:road.height(x,z)};
    });
    const join=2.35;
    const outline=[...lip.map(p=>[p.x+join,p.z]),[43,268.3],[49.2,272.7],[63.3,275.35],
      [79.8,280.5],[107.9,274.8],[118.5,266.3],[118.5,193.4],[91.8,187.4],[77.3,195.75],[71.9,203.75]];
    function edgeAt(z){
      const i=lip.findIndex(p=>p.z>=z);
      if(i<1)return null;
      const a=lip[i-1],b=lip[i],t=(z-a.z)/(b.z-a.z);
      return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)};
    }
    function surrounds(x,z){
      if(x<36 || x>119 || z<187 || z>281)return false;
      const line=edgeAt(z);
      return Boolean(line && x>=line.x-.001 && x<=line.x+join) || inside(x,z,outline);
    }
    function stepHeight(x,z){
      if(x<stair.x || x>door.x+.07 || z<stair.z0 || z>stair.z1)return null;
      const i=Math.min(stair.count,Math.floor((x-stair.x)/stair.run)+1);
      return plazaY(stair.x,z)+stair.rise*i;
    }
    function height(x,z){
      if(x<36 || x>119 || z<187 || z>281)return null;
      const line=edgeAt(z);
      if(line && x>=line.x-.001 && x<=line.x+join)
        return lerp(line.y,plazaY(line.x+join,z),Math.max(0,(x-line.x)/join));
      if(!inside(x,z,outline))return null;
      return museum.height(x,z) ?? stepHeight(x,z) ?? plazaY(x,z);
    }
    function canWalk(x,z){
      if(museum.contains(x,z))return museum.canWalk(x,z);
      if(height(x,z)===null || beds.some(b=>inside(x,z,b.points)))return false;
      const dx=x-sign.x,dz=z-sign.z,c=Math.cos(sign.yaw),s=Math.sin(sign.yaw);
      if(Math.abs(dx*c-dz*s)<2.69 && Math.abs(dx*s+dz*c)<.27)return false;
      if(masses.some(b=>x>=b.x-.12 && x<=b.x+b.w && z>=b.z-.10 && z<=b.z+b.d+.10))return false;
      if(z>=hall.north && z<hall.south && x>=88.68)return false;
      if(z>=stair.z0 && z<=stair.z1 && x>=door.x-.16)return false;
      return true;
    }
    function region(x,z){
      if(!canWalk(x,z))return null;
      if(museum.contains(x,z))return museum.region(x,z);
      if(x>82.1 && z>236 && z<247.5)return "bio-entry";
      if(x>70.7 && z>217.9 && z<241.8)return "bio-louvers";
      return "bio-forecourt";
    }
    function ground(x,z,original){
      if(!surrounds(x,z))return original;
      return Math.min(original,(height(x,z) ?? plazaY(x,z))-.077);
    }
    return {road,lip,join,outline,surrounds,height,canWalk,region,ground,museum};
  }

  const mat=(name,color,extra={})=>new T.MeshStandardMaterial({name,color,roughness:.86,...extra});
  const shapePoints=points=>points.map(([x,z])=>new T.Vector2(x,-z));
  function mesh(group,name,geometry,material,shadow=false){
    const object=new T.Mesh(geometry,material);
    object.name=name;object.receiveShadow=true;object.castShadow=shadow;group.add(object);return object;
  }
  function shapeFloor(group,name,outline,holes,material,height){
    const shape=new T.Shape(shapePoints(outline));
    shape.holes=holes.map(p=>new T.Path(shapePoints(p)));
    const g=new T.ShapeGeometry(shape);g.rotateX(-Math.PI/2);
    const p=g.attributes.position,uv=g.attributes.uv;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      p.setY(i,height(x,z));uv.setXY(i,x/2.2,z/2.2);
    }
    g.computeVertexNormals();return mesh(group,name,g,material);
  }

  function pavingMaterials(m){
    const stone=mat("生材楼灰白错缝铺石",0x979591,{side:T.DoubleSide});
    stone.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 bioPaving;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nbioPaving=position.xz;");
      s.fragmentShader="varying vec2 bioPaving;\n"+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 t=bioPaving*vec2(1.61,2.94);
        t.x+=.5*mod(floor(t.y),2.);
        vec2 cell=floor(t),local=fract(t),aa=max(fwidth(t),vec2(.0001));
        float seam=1.-smoothstep(.07,1.12,min(min(local.x,1.-local.x)/aa.x,min(local.y,1.-local.y)/aa.y));
        float tone=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
        float chip=fract(sin(dot(floor(bioPaving*167.),vec2(39.17,27.13)))*14245.);
        float mineral=fract(sin(dot(floor(bioPaving*48.),vec2(83.9,22.31)))*20701.);
        float tint=mod(cell.x+3.*floor(cell.y/2.)+floor(cell.y/7.),17.);
        float band=step(3.,tint)*step(tint,4.)*(1.-step(.5,mod(cell.y,4.)));
        float distant=1.-smoothstep(.45,1.30,max(aa.x,aa.y));
        float grit=mix(.88+.17*chip+.075*mineral,1.,smoothstep(.004,.036,length(fwidth(bioPaving))));
        float stains=1.+.041*sin(bioPaving.x*8.+sin(bioPaving.y*5.))+.029*sin(bioPaving.y*2.3+bioPaving.x*1.7);
        diffuseColor.rgb*=(.86+.18*tone)*grit*stains*(1.-distant*(.33*seam+.48*band));`);
    };
    const edge=mat("生材楼浅灰麻石踏面",0xc5bfb0,{map:m.riverCap.map,roughness:.82,side:T.DoubleSide});
    return {stone,edge};
  }

  function buildPaving(group,site,m){
    const {stone,edge}=pavingMaterials(m);
    shapeFloor(group,"生材楼前场灰石铺地",site.outline,[...beds.map(b=>b.points),site.museum.pavingCut],stone,plazaY);
    const positions=[],uv=[],indices=[];
    for(const [i,p] of site.lip.entries()){
      const x=p.x+site.join;
      positions.push(p.x,p.y+.002,p.z,x,plazaY(x,p.z),p.z);uv.push(p.x/2.2,p.z/2.2,x/2.2,p.z/2.2);
      if(i){const n=2*i;indices.push(n-2,n,n-1,n,n+1,n-1);}
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
    mesh(group,"云深路与生材楼前场接缝",g,stone);
    const batch=window.CampusYifuBuilding.batch(group),{box,rod}=batch,curb=mat("种植池浅灰花岗岩收边",0xcdc7b8,{map:m.riverCap.map});
    const soil=mat("种植池草土",0x6e784f,{map:m.grass.map,side:T.DoubleSide});
    for(const bed of beds){
      shapeFloor(group,"生材楼种植池土面",bed.points,[],soil,(x,z)=>plazaY(x,z)+bed.lip-.086);
      for(const [i,[x,z]] of bed.points.entries()){
        const [a,b]=bed.points[(i+1)%bed.points.length],dx=a-x,dz=b-z,l=Math.hypot(dx,dz),xx=(a+x)/2,zz=(b+z)/2;
        box(curb,xx,plazaY(xx,zz)+bed.lip/2-.016,zz,.14,bed.lip+.048,l+.035,Math.atan2(dx,dz));
      }
    }
    const rim=[[63.38,254.54],[68.35,252.43],[74.91,251.15],[77.13,252.00],[73.12,253.05],[67.68,255.68]];
    const recess=mat("种植池内侧浅色斜面",0xc9bfaa,{side:T.DoubleSide});
    shapeFloor(group,"前场斜边种植带",rim,[],recess,(x,z)=>plazaY(x,z)+.14+.15*smoothstep(z,251.1,255.5));
    const tread=plazaY(stair.x,door.z);
    for(let i=0;i<stair.count;i++){
      const x=stair.x+i*stair.run,end=i===stair.count-1?door.x+.04:x+stair.run;
      shapeFloor(group,"生材楼入口石阶踏面",[[x,stair.z0],[end,stair.z0],[end,stair.z1],[x,stair.z1]],[],edge,
        (px,z)=>plazaY(stair.x,z)+(i+1)*stair.rise);
      const [a,b]=[stair.z0,stair.z1].map(z=>plazaY(stair.x,z)+(i+1)*stair.rise);
      const riser=new T.BufferGeometry();
      riser.setAttribute("position",new T.Float32BufferAttribute([x,a,stair.z0,x,b,stair.z1,x,b-stair.rise-.014,stair.z1,
        x,a,stair.z0,x,b-stair.rise-.014,stair.z1,x,a-stair.rise-.014,stair.z0],3));
      riser.setAttribute("uv",new T.Float32BufferAttribute([0,1,12,1,12,0,0,1,12,0,0,0],2));riser.computeVertexNormals();
      mesh(group,"生材楼石阶立板",riser,edge);
    }
    for(const z of [stair.z0,stair.z1])box(curb,(stair.x+door.x)/2,tread+.10,z,door.x-stair.x,.21,.047);
    const grille=mat("前场线性排水槽",0x4a4b46,{roughness:.70,metalness:.36}),cover=mat("石缝排水箅条",0x75776b,{roughness:.68,metalness:.25});
    for(const [x,z,l] of [[68.7,242.9,1.38],[73.45,237.4,.78],[83.86,239.4,5.3]]){
      box(grille,x,plazaY(x,z)+.004,z,.103,.012,l);
      for(let d=-l/2+.035;d<l/2;d+=.081)box(cover,x,plazaY(x,z+d)+.015,z+d,.106,.010,.021);
    }
    const steel=mat("前场护栏拉丝钢",0x969c97,{metalness:.66,roughness:.33});
    const fence=[[63.25,253.05],[67.8,251.14],[72.19,250.23],[76.5,250.12]];
    for(const [i,[x,z]] of fence.entries()){
      const y=plazaY(x,z)+.24;
      rod(steel,[x,y,z],[x,y+.43,z],.028);
      if(i){const [a,b]=fence[i-1],previous=plazaY(a,b)+.67;
        rod(steel,[a,previous,b],[x,y+.43,z],.019);}
    }
    const frame=mat("种植池边矮灯框",0x353a38),lens=mat("矮灯磨砂面",0x8f8872);
    for(const [x,z] of [[60.9,254.0],[74.0,249.43],[75.2,220.0],[81.8,265.62]]){
      const y=plazaY(x,z);
      box(frame,x,y+.22,z,.105,.44,.10);box(lens,x-.058,y+.348,z,.018,.13,.066);
    }
    batch.flush();
    plantBeds(group);
    campusSign(group);
  }

  function plantBeds(group){
    const geometry=new T.IcosahedronGeometry(1,1),items=new T.InstancedMesh(geometry,mat("前场低绿篱",0xffffff),1140);
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),offset=1+.10*Math.sin(17*x+6*z)*Math.cos(12*y);
      p.setXYZ(i,x*offset,y*offset,z*offset);
    }
    geometry.computeVertexNormals();
    const transform=new T.Object3D(),color=new T.Color();let n=0,state=4726381;
    const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32;};
    for(const [i,bed] of beds.entries()){
      const xs=bed.points.map(p=>p[0]),zs=bed.points.map(p=>p[1]);
      const loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
      for(let j=0;j<(i===1?515:285);j++){
        const x=lerp(loX+.3,hiX-.3,random()),z=lerp(loZ+.3,hiZ-.3,random());
        if(!inside(x,z,bed.points) || (i===1 && x>=64 && x<=77 && z<255.7-.315*(x-64) && z>254.7-.37*(x-64)))continue;
        const r=lerp(.13,.33,random()),h=lerp(.069,.206,random())*(i===1?1.11:1);
        transform.position.set(x,plazaY(x,z)+bed.lip-.10+h*.63,z);
        transform.scale.set(r,h,r*lerp(.7,1.34,random()));transform.rotation.set(.13,random()*6.28,-.18);
        transform.updateMatrix();items.setMatrixAt(n,transform.matrix);
        const dye=Math.sin(x*.55+z*.77)+random();color.setHex(i===1 && dye>.74?0x865346:0x4d6230).multiplyScalar(lerp(.74,1.17,random()));
        items.setColorAt(n++,color);
      }
    }
    items.count=n;items.name="生材楼种植池低植被";items.receiveShadow=true;group.add(items);
  }

  function campusSign(group){
    const {x,z,yaw}=sign,base=plazaY(x,z)+.13;
    const display=new T.Group();display.position.set(x,base,z);display.rotation.y=yaw;group.add(display);
    const white=mat("校名雕塑白漆",0xeceae3),red=mat("校名雕塑朱红漆",0xc11f28);
    const poly=p=>new T.Shape(p.map(([x,y])=>new T.Vector2(x,y)));
    const ring=(cx,cy,r,inner)=>{
      const points=[];
      for(const [radius,sign] of [[r,1],[inner,-1]])for(let i=0;i<=28;i++){
        const a=.56+(Math.PI*2-1.12)*(sign>0?i:28-i)/28;
        points.push([cx+radius*Math.cos(a),cy+radius*Math.sin(a)]);
      }
      return points;
    };
    const letter=(outline,x,material=white)=>{
      const g=new T.ExtrudeGeometry(outline,{depth:.040,bevelEnabled:false,curveSegments:14});
      mesh(display,"I ♥ CTGU 校园雕塑",g,material,true).position.x=x;
    };
    function crescent(offset,withBar=false){
      const points=ring(0,.39,.39,.287);
      letter(poly(points),offset);
      if(withBar)letter(poly([[.08,.25],[.34,.25],[.34,.41],[.07,.41],[.07,.33],[.24,.33],[.24,.25]]),offset);
    }
    letter(poly([[-.055,0],[.055,0],[.055,.78],[-.055,.78]]),-2.38);
    const love=new T.Shape();love.moveTo(0,.01);love.bezierCurveTo(-.13,.18,-.48,.35,-.46,.61);
    love.bezierCurveTo(-.44,.87,-.14,.94,0,.69);love.bezierCurveTo(.17,.94,.46,.88,.47,.64);love.bezierCurveTo(.49,.37,.19,.13,0,.01);
    letter(love,-1.62,red);
    crescent(-.66);letter(poly([[-.06,0],[.06,0],[.06,.66],[.30,.66],[.30,.78],[-.30,.78],[-.30,.66],[-.06,.66]]),.14);
    crescent(.98,true);
    const u=new T.Shape();u.moveTo(-.31,.78);u.lineTo(-.19,.78);u.lineTo(-.19,.29);u.quadraticCurveTo(-.18,.10,0,.10);
    u.quadraticCurveTo(.18,.10,.18,.29);u.lineTo(.18,.78);u.lineTo(.30,.78);u.lineTo(.30,.28);u.quadraticCurveTo(.29,0,0,0);
    u.quadraticCurveTo(-.31,0,-.31,.28);u.closePath();letter(u,1.94);
    const batch=window.CampusYifuBuilding.batch(display);batch.box(red,-.08,-.065,.006,5.15,.13,.43);batch.flush();
  }

  function hull(y,rim=0){
    const inset=1-smoothstep(y,hall.bottom,5.23);
    const x=hall.front+3.12*inset-rim,a=hall.north+1.16*inset-rim,b=hall.south-.36*inset+rim;
    return [[x,y,a],[x,y,b],[hall.back+rim,y,b],[hall.back+rim,y,a]];
  }
  function buildHall(group,materials,base){
    const {copper,dark}=materials;
    const shell=[],bands=[],colors=[],uv=[];
    const rows=53;
    function surface(vertices,a,b,shade,row){
      for(let i=0;i<4;i++){
        const j=(i+1)%4,l=Math.hypot(a[j][0]-a[i][0],a[j][2]-a[i][2]);
        for(const [p,d] of [[a[i],0],[b[i],0],[b[j],l],[a[i],0],[b[j],l],[a[j],l]]){
          vertices.push(p[0],p[1]+base,p[2]);
          if(shade!==undefined){colors.push(shade,shade*.984,shade*.969);uv.push(d,row);}
        }
      }
    }
    for(let i=0;i<16;i++)surface(shell,hull(lerp(hall.bottom,hall.top,i/16),-.26),hull(lerp(hall.bottom,hall.top,(i+1)/16),-.26));
    for(let i=0;i<rows;i++){
      const low=lerp(hall.bottom+.025,hall.top-.14,i/rows),depth=.132+.035*Math.cos(i*1.78)+(i%7===3?.019:0);
      const rings=[hull(low,-.16),hull(low+.016,depth),hull(low+.078+(i%5===2?.020:0),depth),
        hull(low+.105+(i%5===2?.018:0),depth-.056),hull(low+.11+(i%5===2?.018:0),-.16)];
      const tint=.87+.075*Math.sin(i*.29+.2)+.08*Math.cos(i*2.29);
      for(let j=1;j<rings.length;j++)surface(bands,rings[j-1],rings[j],tint*(j===2?1.0:j===1?.66:.89),i);
    }
    function geometry(v){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.computeVertexNormals();return g;}
    const g=geometry(bands);
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    mesh(group,"报告厅铜色水平格栅",g,copper,true);
    mesh(group,"铜格栅背后的深色围护",geometry(shell),dark,true);
  }

  function frontageGlass(name,color,opacity,roughness){
    const material=mat(name,color,{roughness,metalness:.12,transparent:true,opacity,depthWrite:false});
    const cube={value:null},ready={value:0};
    material.userData.bioReflection={cube,ready};
    material.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{bioFrontCube:cube,bioFrontReady:ready});
      s.vertexShader="varying vec3 bioGlassPosition;\n"+s.vertexShader.replace("#include <worldpos_vertex>",`
        #include <worldpos_vertex>
        vec4 pane=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pane=instanceMatrix*pane;
        #endif
        bioGlassPosition=(modelMatrix*pane).xyz;
      `);
      s.fragmentShader="varying vec3 bioGlassPosition;uniform samplerCube bioFrontCube;uniform float bioFrontReady;\n"+
        s.fragmentShader.replace("#include <output_fragment>",`
          vec3 eye=normalize(cameraPosition-bioGlassPosition);
          vec3 paneNormal=inverseTransformDirection(normal,viewMatrix);
          vec3 query=reflect(-eye,paneNormal);query.y+=.0035*sin(bioGlassPosition.z*3.3);
          vec3 glassReflection=textureCube(bioFrontCube,query).rgb*vec3(.77,.91,1.02);
          float edge=pow(1.-abs(dot(eye,paneNormal)),2.2);
          float nearInside=smoothstep(${door.x.toFixed(3)},${(door.x+.7).toFixed(3)},cameraPosition.x);
          vec3 reflected=mix(outgoingLight*.61,mix(outgoingLight*.17,glassReflection,.66+.24*edge),bioFrontReady);
          outgoingLight=mix(reflected,outgoingLight,nearInside);
          diffuseColor.a*=mix(1.,.30,nearInside);
          #include <output_fragment>
        `);
    };
    return material;
  }

  function buildFrontage(group){
    const batch=window.CampusYifuBuilding.batch(group),{box,rod}=batch;
    const ivory=mat("生材楼暖灰饰面",0xcfc6b4),course=mat("生材楼檐口分缝",0x91938b),dark=mat("檐底与格栅背板",0x403d36,{side:T.DoubleSide});
    const glass=frontageGlass("门厅与窗带青灰玻璃",0x52747e,.84,.22);
    const hallGlass=frontageGlass("报告厅下玻璃幕墙",0x405e68,.88,.22);
    const shades=[mat("楼层浅色玻璃",0x829396,{roughness:.39,metalness:.15}),mat("楼层阴面玻璃",0x344c58,{roughness:.35,metalness:.18})];
    const frame=mat("入口深灰铝窗梃",0x303b3e,{roughness:.56,metalness:.38});
    const brick=mat("入口米色透空砖",0xbfa774),steel=mat("门扇拉丝不锈钢",0x9a9d95,{roughness:.31,metalness:.68});
    const paneBox=new T.BoxGeometry(1,1,1);
    const copper=mat("铜色格栅",0xb18a6b,{vertexColors:true,side:T.DoubleSide,metalness:.34,roughness:.57,envMapIntensity:.8});
    copper.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 bioSlat;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nbioSlat=uv;");
      s.fragmentShader="varying vec2 bioSlat;\n"+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float seam=1.-smoothstep(.006,.016+fwidth(bioSlat.x),abs(fract(bioSlat.x/2.82+mod(bioSlat.y,3.)*.27)-.5)*2.82);
        float grit=fract(sin(dot(floor(bioSlat*vec2(89.,266.)),vec2(19.17,53.2)))*2197.7);
        diffuseColor.rgb*=(.94+.08*grit)*(1.-.33*seam);
      `);
    };
    // Ground floor stays transparent underneath the auditorium; its back wall sits behind the mullions.
    const slabBase=landingY-.12;
    buildHall(group,{copper,dark},slabBase);
    const hallFace=88.78,hallStart=hall.north+1.05,hallEnd=hall.south-.12,hallHeight=hall.bottom-.06;
    box(dark,hallFace+2.12,slabBase+hallHeight*.5,(hallStart+hallEnd)/2,.13,hallHeight,hallEnd-hallStart);
    const flashing=mat("格栅顶部铜色收边",0xa27c62,{metalness:.27,roughness:.66});
    box(flashing,(hall.front+hall.back)/2,slabBase+hall.top-.061,(hall.north+hall.south)/2,hall.back-hall.front+.12,.122,hall.south-hall.north+.13);
    const count=Math.floor((hallEnd-hallStart)/.82),pitch=(hallEnd-hallStart)/count;
    for(let i=0;i<count;i++){
      const z=hallStart+(i+.5)*pitch;
      box(hallGlass,hallFace,slabBase+hallHeight*.50,z,.058,hallHeight-.115,pitch-.038);
      box(frame,hallFace-.049,slabBase+hallHeight*.51,z-pitch/2,.137,hallHeight,.037);
    }
    box(frame,hallFace-.064,slabBase+1.32,(hallStart+hallEnd)/2,.138,.039,hallEnd-hallStart);

    const gallery=museum.galleryClearance;
    function solid(m,x0,x1,z0,z1,y0,y1) {
      if(x1>x0 && z1>z0 && y1>y0)box(m,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0);
    }
    function aroundGallery(m,x0,x1,z0,z1,y0,y1) {
      const left=Math.max(x0,gallery.x0),right=Math.min(x1,gallery.x1);
      const near=Math.max(z0,gallery.z0),far=Math.min(z1,gallery.z1);
      const top=Math.min(y1,gallery.top);
      if(right<=left || far<=near || top<=y0) {
        solid(m,x0,x1,z0,z1,y0,y1);
        return;
      }
      // The gallery is under the auditorium. Keep the upper storeys above its ceiling.
      solid(m,x0,x1,z0,z1,top,y1);
      solid(m,x0,left,z0,z1,y0,top);
      solid(m,right,x1,z0,z1,y0,top);
      solid(m,left,right,z0,near,y0,top);
      solid(m,left,right,far,z1,y0,top);
    }

    for(const b of masses){
      const floors=b.levels,level=2.13,roof=floors*level+slabBase;
      aroundGallery(course,b.x+.83,b.x+b.w+.09,b.z+.05,b.z+b.d-.05,slabBase,roof);
      box(ivory,b.x+b.w/2,roof+.105,b.z+b.d/2,b.w+.25,.35,b.d+.17);
      for(let i=0;i<floors;i++){
        const y=slabBase+i*level;
        box(ivory,b.x+.23,y+.155,b.z+b.d/2,.73,.30,b.d+.02);
        for(let z=b.z+.50;z<b.z+b.d-.22;z+=.875){
          box(shades[(Math.floor(z*11)+i*3)%5<2?0:1],b.x+.36,y+1.17,z,.054,1.74,.699);
          box(ivory,b.x+.21,y+1.11,z+.40,.54,1.87,.141);
          box(frame,b.x+.319,y+1.19,z+.10,.11,1.71,.027);
        }
      }
      for(const d of [0,b.d]){
        const wall=b.z+d;
        aroundGallery(ivory,b.x,b.x+b.w,wall-.14,wall+.14,.06,roof-.06);
        for(let y=slabBase+1.16;y<roof-.31;y+=2.13)for(let x=b.x+1.12;x<b.x+b.w-1.1;x+=1.12){
          const sign=d===0?-1:1;
          const shadeZ=wall+sign*.143,frameZ=wall+sign*.181;
          aroundGallery(shades[1],x-.365,x+.365,shadeZ-.031,shadeZ+.031,y-.71,y+.71);
          aroundGallery(frame,x-.017,x+.017,frameZ-.0165,frameZ+.0165,y-.715,y+.715);
        }
      }
    }

    function lattice(x,z,y,high,width){
      const rows=Math.floor(high/.136),cell=high/rows;
      for(let i=0;i<=rows;i++)box(brick,x,y+i*cell,z,.19,.047,width);
      for(let i=0;i<rows;i++){
        for(let c=0;c<4;c++){
          const offset=(c-1.5+(i%2?.29:-.18))*width/4.5;
          box(brick,x,y+(i+.5)*cell,z+offset,.184,cell-.045,width*.105);
        }
      }
      for(const side of [-1,1])box(brick,x,y+high/2,z+side*(width/2-.043),.20,high,.075);
    }
    function podium(x,a,b,doors){
      const y=landingY,front=x;
      box(ivory,x+8.1,y+2.94,(a+b)/2,16.95,.41,b-a+.04);
      box(ivory,x+9.7,y+4.54,(a+b)/2,14.4,.30,b-a+.04);
      const [left,right]=museum.frontage;
      for(const [lo,hi] of doors?[[a,left],[right,b]]:[[a,b]])
        if(hi>lo)box(dark,x+6.1,y+1.28,(lo+hi)/2,.27,2.62,hi-lo+.02);
      for(let z=a+.071;z<=b;z+=.21)box(dark,x+1.44,y+2.714,z,3.10,.061,.069);
      const seams=[a+.35,a+6.12,a+11.51,a+16.69,b-.2].filter((z,i,values)=>z<=b+.12 && (!i || z-values[i-1]>.48));
      for(const z of seams)lattice(front+.095,z,y+.018,2.675,.61);
      for(let i=1;i<seams.length;i++){
        const l=seams[i-1]+.306,r=seams[i]-.306,count=Math.ceil((r-l)/.83),pitch=(r-l)/count;
        for(let k=0;k<count;k++){
          const z=l+(k+.5)*pitch;
          if(doors && Math.abs(z-door.z)<door.width*.5+.34){
            box(glass,door.x+.011,y+2.11,z,.034,1.18,pitch-.033);
          }else{
            box(glass,front+.30,y+1.355,z,.055,2.59,pitch-.038);
            const open=(i*3+k)%9===6;
            if(open)batch.put(paneBox,shades[0],[front+.22,y+1.087,z],[.060,.88,pitch-.075],[0,0,.28]);
          }
          if(!doors || Math.abs(z-pitch/2-door.z)>door.width*.5+.08)
            box(frame,front+.247,y+1.36,z-pitch/2,.093,2.64,.033);
        }
        box(frame,front+.236,y+1.55,(l+r)/2,.076,.035,r-l);
      }
      for(let z=a+.30;z<b-.16;z+=1.16){
        box(glass,x+1.77,y+3.59,z,.046,.56,1.10);
        box(steel,x+1.72,y+3.62,z+.53,.071,.60,.020);
      }
      box(steel,x+1.69,y+3.89,(a+b)/2,.059,.036,b-a);
      for(let z=a+.59;z<b-.16;z+=2.34)box(course,x-.364,y+2.94,z,.016,.39,.021);
      if(!doors)return;
      const gate=door.x,gap=door.width/4,red=mat("入口暗红门垫",0x813b36),decal=mat("玻璃门青绿横贴",0x39716c);
      box(red,gate-.34,y+.006,door.z,.52,.013,door.width+.20);
      const latch=mat("玻璃门底槛",0x515954,{metalness:.48,roughness:.55});
      box(latch,gate+.012,y+.001,door.z,.070,.006,door.width+.03);
      for(const sign of [-1,1]){
        const z=door.z+sign*gap*1.5;
        box(glass,gate,y+.768,z,.051,1.430,gap-.057);
        box(frame,gate-.025,y+1.498,z,.091,.063,gap-.009);
        box(frame,gate-.026,y+.045,z,.085,.065,gap-.009);
        box(decal,gate-.032,y+.824,z,.020,.057,gap-.047);
        const pivot=door.z+sign*gap,open=gap-.031;
        box(frame,gate-.015,y+.768,pivot,.082,1.51,.037);
        box(glass,gate+open/2,y+.768,pivot,open-.043,1.43,.034);
        for(const h of [.045,1.49])box(frame,gate+open/2,y+h,pivot,open,.051,.059);
        box(frame,gate+open-.017,y+.77,pivot,.044,1.49,.055);
        box(decal,gate+open/2,y+.823,pivot-sign*.021,open-.053,.055,.012);
        rod(steel,[gate+open-.09,y+.59,pivot-sign*.066],[gate+open-.09,y+1.02,pivot-sign*.066],.014);
        box(frame,gate-.028,y+1.348,door.z+sign*(door.width/2+.024),.117,2.68,.061);
      }
    }
    podium(86.84,235.62,254.25,true);
    podium(88.75,196.75,212.12,false);
    batch.flush();
  }

  function* build(scene,materials,site){
    const group=new T.Group();group.name="生材楼 · 临云深路立面";scene.add(group);
    const facade=new T.Group();facade.name="生材楼门厅与报告厅";group.add(facade);
    buildPaving(group,site,materials);
    yield;
    buildFrontage(facade);
    return group;
  }

  window.CampusBioForecourt={crossing,door,stair,stops,museum,create,build};
})();
