(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const campus=window.CAMPUS,south=window.CampusSouthApproach;
  const {beside,makeCorridor,strip}=south;
  const library=campus.buildings.find(building=>building.id==="library");
  const point=([x,y])=>[x-library.x,y-library.y];
  const surveyAt=window.CampusModel.elevationAt;
  const datum=surveyAt(library.x-45,library.y);
  const survey=(x,z)=>(surveyAt(x+library.x,z+library.y)-datum)/1.86;
  const [junctionX,junctionZ]=point([647.05,1206.2]);
  const cityGrade=(x,z)=>16.61+.012*(x-junctionX)+.012*(z-junctionZ);
  const grade=(x,z)=>lerp(south.mainGrade(z),cityGrade(x,z),smoothstep(z,595,649));
  const deckHeight=(x,z)=>cityGrade(x,z)+4.10;
  const placeRoad=(id,include,floor=grade)=>makeCorridor(campus.roads.find(road=>road.id===id).points
    .filter(include).map(point),floor);
  const city=placeRoad("new-university-road",([,y])=>y>=1068);
  const north=placeRoad("xiling-north-road",([x])=>x<=818.53);
  const southRoad=placeRoad("xiling-south-road",()=>true);
  const raised=placeRoad("xiling-expressway",([x])=>x<801,deckHeight);
  const slip=placeRoad("campus-south-slip",()=>true);
  const neighborhood=placeRoad("xiling-neighborhood-road",()=>true);
  const sidewalk=makeCorridor([[659.12,1125.94],[657.9,1131.3],[655.9,1138],[652.1,1150],
    [648.65,1162.8],[649.3,1172.1],[650.55,1182.4],[651.1,1187.25],[653.25,1192.3],
    [655.5,1196.4],[660.0,1199.2],[665.0,1198.6],[676.4,1195.5],[687.05,1193.15],
    [698.05,1190.95],[713.55,1187.0]].map(point),grade,.34);
  const southWalk=makeCorridor([[667.7,1246.0],[663.9,1239.6],[661.2,1233.4],[661.9,1228.5],
    [664.15,1224.60],[666.55,1222.35],campus.xilingSouth,[682.0,1219.03],
    [696.0,1216.10],[709.8,1213.33],[720.6,1211.42]].map(point),grade,.34);
  const frontageHalf=3.02;
  const landRoads=[
    {path:city,half:6.18,name:"新大学路六车道"},
    {path:north,half:frontageHalf,name:"西陵二路地面北辅道"},
    {path:southRoad,half:frontageHalf,name:"西陵二路地面南辅道"},
    {path:slip,half:1.87,name:"旧大学路转入新大学路的支口"},
    {path:neighborhood,half:2.04,name:"蓝顶楼南侧的居民支路"},
  ];
  const islandSections=[[1125.16,649.22,649.27],[1125.62,647.7,649.18],[1126.1,635.75,649.08],
    [1129.2,636.47,648.36],[1134.8,637.64,646.88],[1140.3,638.99,645.38],
    [1142.9,639.64,644.70],[1151.2,641.42,642.55],[1152.22,642.27,642.29]];
  const islandOutline=[...islandSections.map(([y,left])=>point([left,y])),
    ...islandSections.slice().reverse().map(([y,,right])=>point([right,y]))];
  // The two zebra crossings share the line visible east of the junction in the satellite image.
  const [crossX,crossZ]=point(campus.xilingCrossing);
  const {tx:alongX,tz:alongZ}=raised.nearest(crossX,crossZ);
  const across=(u,v)=>[crossX+u*alongX-v*alongZ,crossZ+u*alongZ+v*alongX];
  const crossLocal=(x,z)=>{
    const dx=x-crossX,dz=z-crossZ;
    return [dx*alongX+dz*alongZ,dz*alongX-dx*alongZ];
  };
  function frontageEdge(path,offset){
    let v=0;
    for(let step=0;step<4;step++){
      const p=path.nearest(...across(0,v));
      v+=(p.d-offset)/(p.tx*alongX+p.tz*alongZ);
    }
    return v;
  }
  const northLip=frontageEdge(north,frontageHalf),northInner=frontageEdge(north,-frontageHalf);
  const southInner=frontageEdge(southRoad,frontageHalf),southLip=frontageEdge(southRoad,-frontageHalf);
  const crossingHalf=1.02;
  const crossing={point:across,local:crossLocal,northLip,northInner,southInner,southLip,half:crossingHalf};
  const walkHalf=p=>lerp(1.25,1.58,smoothstep(p.s,61,83));
  const southHalf=1.31;
  const turnS=sidewalk.nearest(...point([659.8,1199.1])).s;
  const northRoadside=p=>{
    const d=-walkHalf(p);
    if(p.s<=turnS-3.1)return d;
    const lane=north.nearest(p.x,p.z);
    if(!lane)return d;
    const offset=(frontageHalf-lane.d)/(lane.tx*p.tx+lane.tz*p.tz);
    return Math.max(d,lerp(d,Math.min(.14,offset),smoothstep(p.s,turnS-3.1,turnS+1.8)));
  };
  const southRoadside=p=>{
    if(p.x<crossX+.9)return southHalf;
    const lane=southRoad.nearest(p.x,p.z);
    const alignment=lane?lane.tx*p.tx+lane.tz*p.tz:0;
    if(alignment<.5)return southHalf;
    const offset=(-frontageHalf-lane.d)/alignment;
    return Math.min(southHalf,Math.max(0,offset));
  };
  const driveway=(x,z)=>{
    if(z<625 || z>641 || x< -225 || x> -209)return 0;
    const lane=neighborhood.nearest(x,z);
    return lane?1-smoothstep(Math.abs(lane.d),1.33,2.52):0;
  };
  const curbRise=.105;
  const sideFlare=u=>1-smoothstep(Math.abs(u),crossingHalf-.07,crossingHalf+.62);
  const northDrop=(u,v)=>sideFlare(u)*smoothstep(v,northLip-1.52,northLip-.035);
  const southDrop=(u,v)=>sideFlare(u)*(1-smoothstep(v,southLip+.035,southLip+1.62));
  const pavement=(x,z)=>{
    const [u,v]=crossLocal(x,z);
    const drop=Math.max(driveway(x,z),v<northLip+.65?northDrop(u,v):0);
    return grade(x,z)+curbRise-.101*drop;
  };
  const southPavement=(x,z)=>{
    const [u,v]=crossLocal(x,z);
    const drop=v>southLip-.65?southDrop(u,v):0;
    return grade(x,z)+curbRise-.101*drop;
  };
  const medianRise=v=>.061*smoothstep(v,northInner,northInner+.94)*
    (1-smoothstep(v,southInner-.94,southInner));
  const crossingFloor=(x,z,v)=>grade(x,z)+medianRise(v);

  function walkPart(x,z,margin){
    if(z<568.35 || z>693 || x< -226 || x> -144)return null;
    const [u,v]=crossLocal(x,z);
    if(Math.abs(u)<crossingHalf-margin && v>=northLip-.24 && v<=southLip+.55){
      const y=v<northLip?pavement(x,z):v>southLip?southPavement(x,z):crossingFloor(x,z,v);
      return {y,id:v<northInner-.3?"xiling-second-road":v<southLip+.22?"xiling-underpass":"xiling-south-walk"};
    }
    const p=z<650?sidewalk.nearest(x,z):null;
    if(p && p.d>northRoadside(p)+margin && p.d<walkHalf(p)-margin && p.s<sidewalk.length-3*margin){
      const id=p.s>turnS-4.0?"xiling-second-road":p.s>36?"university-road-merge":"south-gate-outbound";
      return {y:pavement(x,z),id};
    }
    const q=z>652?southWalk.nearest(x,z):null;
    if(q && q.d> -southHalf+margin && q.d<southRoadside(q)-margin &&
       q.s>2*margin && q.s<southWalk.length-3*margin)return {y:southPavement(x,z),id:"xiling-south-walk"};
    return null;
  }

  function height(x,z){
    return walkPart(x,z,-.015)?.y??null;
  }
  function canWalk(x,z){
    return walkPart(x,z,.095)!==null;
  }
  function region(x,z){
    return walkPart(x,z,.095)?.id??null;
  }

  function stop(where,look,place,hint,aim=1.18){
    const [x,z]=point(where),[tx,tz]=point(look);
    return {x,z,look:[tx,grade(tx,tz)+aim,tz],place,hint,section:"river"};
  }
  const stops={
    "south-gate-outbound":stop([655.65,1139.0],[649.6,1157.1],"南门外 · 蓝顶楼人行道",
      "沿蓝顶楼前的灰砖人行道继续向南，到新旧大学路汇合处"),
    "university-road-merge":stop([649.81,1176.3],[634.4,1143.1],"南门外 · 新旧大学路汇合处",
      "隔着旧大学路可看见三角导流岛、白色斜线和新大学路的分隔绿带"),
    "xiling-second-road":stop(campus.xilingCorner,[662.58,1202.83],"西陵二路 · 北侧人行道",
      "对着坡口直走，沿两段斑马线穿过高架桥下",.035),
    "xiling-underpass":stop(campus.xilingCrossing,[666.60,1223.17],"西陵二路 · 高架桥下",
      "继续过南辅道斑马线，从对面的低路缘上到南侧人行道",.55),
    "xiling-south-walk":stop(campus.xilingSouth,[696.0,1216.10],"西陵二路 · 南侧人行道",
      "沿灰砖人行道向东，回到转角坡口可原路穿过桥下",.76),
  };

  function cut(x,z,raw,extra=0){
    if(z<554 || z>724 || x< -365 || x> -92)return raw;
    const active=smoothstep(z,554,575)*(1-smoothstep(z,636,657));
    const east=x-(-207.0-.21*(z-570));
    const west=x-(-234.9+.23*(z-580));
    const eastLots=smoothstep(east,1.0,6.0)*(1-smoothstep(east,33,66));
    const westVerge=(1-smoothstep(west,-15,-8))*(smoothstep(west,-72,-36));
    const garden=grade(x,z)+.42+.032*Math.max(0,east-7);
    const berm=grade(x,z)+1.56+.032*Math.max(0,-west-12);
    const trimmed=Math.min(raw,lerp(raw,garden,eastLots*active),lerp(raw,berm,westVerge*active));
    const reduce=(result,probe,width)=>{
      if(!probe)return result;
      const gap=Math.sqrt(probe.error)-width;
      const edge=smoothstep(gap,2.35+extra,10.8+extra);
      return Math.min(result,lerp(probe.y-.22,trimmed,edge));
    };
    let level=trimmed;
    for(const road of landRoads)level=reduce(level,road.path.nearest(x,z),road.half);
    let foot=sidewalk.nearest(x,z);
    if(!foot){
      const end=sidewalk.samples.at(-1),error=(x-end.x)**2+(z-end.z)**2;
      if(error<(20+extra)**2)foot={...end,error};
    }
    level=reduce(level,foot,foot?walkHalf(foot):0);
    if(z>646){
      level=reduce(level,southWalk.nearest(x,z),southHalf);
      const [u,v]=crossLocal(x,z);
      const gap=Math.hypot(u,Math.max(northLip-v,0,v-southLip));
      level=Math.min(level,lerp(grade(x,z)-.22,trimmed,smoothstep(gap,2.09+extra,7.2+extra)));
    }
    return level;
  }

  function terrainAt(x,z){
    const base=lerp(survey(x,z)-.13,grade(x,z)-.44,smoothstep(z,635,678)*.78);
    const calibrated=lerp(grade(x,z)-.27,base,smoothstep(Math.abs(x-junctionX),23,56));
    return cut(x,z,calibrated);
  }
  const southGround=(x,z)=>z>=653 && z<=711 && x>=-246 && x<=-129?terrainAt(x,z):null;

  const material=(name,color,extra={})=>new T.MeshStandardMaterial({name,color,roughness:.88,side:T.DoubleSide,...extra});

  function ground(group,m){
    const geometry=new T.PlaneGeometry(282,165,79,49);
    geometry.rotateX(-Math.PI/2);
    const pos=geometry.attributes.position,uv=geometry.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)-230,z=pos.getZ(i)+646.5;
      pos.setXYZ(i,x,terrainAt(x,z),z);uv.setXY(i,x/2.6,z/2.6);
    }
    geometry.computeVertexNormals();
    const mesh=new T.Mesh(geometry,material("西陵二路路肩与坡地",0x717942,{map:m.grass.map}));
    mesh.name="西陵二路路肩与坡地";mesh.receiveShadow=true;group.add(mesh);
  }

  function paint(group,name,polygons,floor,mat){
    const position=[],uv=[];
    for(const polygon of polygons){
      const outline=polygon.map(([x,z])=>new T.Vector2(x,-z));
      for(const face of T.ShapeUtils.triangulateShape(outline,[]))for(const i of face){
        const [x,z]=polygon[i];position.push(x,floor(x,z),z);uv.push(x/2.55,z/2.55);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(position,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;group.add(m);return m;
  }
  const quad=(path,a,b,d,w)=>[beside(path.row(a),d),beside(path.row(a),d+w),
    beside(path.row(b),d+w),beside(path.row(b),d)];
  const crossingQuad=(u0,v0,u1,v1)=>[across(u0,v0),across(u1,v0),across(u1,v1),across(u0,v1)];
  const sectionQuads=sections=>sections.slice(1).map(([y,left,right],i)=>{
    const [previousY,previousLeft,previousRight]=sections[i];
    return [[previousLeft,previousY],[previousRight,previousY],[right,y],[left,y]].map(point);
  });

  function carriageways(group,m){
    const asphalt=m.asphalt.clone();asphalt.color.setHex(0xa9aaa7);asphalt.side=T.DoubleSide;
    const dark=asphalt.clone();dark.color.setHex(0x838985);
    const stone=material("西陵二路浅灰石质边缘",0xb6b7af,{map:m.stone.map});
    const asphaltEdge=material("新大学路新设慢行道",0x424944,{map:m.asphalt.map});
    const marker=material("新大学路白色标线",0xedeae0),yellow=material("新大学路黄色分隔线",0xd6ad4a);
    const median=material("新大学路绿化窄带",0x83865b,{map:m.grass.map});
    const island=material("三角导流岛覆土和短草",0x868069,{map:m.grass.map});
    const center=(p,d)=>p.y-.009*Math.abs(d)/6;
    const atGrade=(x,z)=>grade(x,z)+.014;
    for(const {path,half,name} of landRoads){
      const frontage=path===north || path===southRoad;
      const roadway=(p,d,i,x,z)=>frontage?grade(x,z):center(p,d)+(path===city?.014:path===slip?.022:0);
      strip(group,name,path.samples,()=>-half,()=>half,roadway,path===city?dark:asphalt);
      if(path===neighborhood || path===slip)continue;
      const lines=[];
      for(let s=1.9;s<path.length-2;s+=3.25){
        const p=path.row(s);
        if(Math.abs(p.x-junctionX)<8 && Math.abs(p.z-junctionZ)<5.8)continue;
        if(frontage && Math.abs(crossLocal(p.x,p.z)[0])<2.9)continue;
        const offsets=path===city?[-4.34,-2.27,2.27,4.34]:[-1.03,1.03];
        for(const d of offsets)lines.push(quad(path,s,s+1.52,d-.035,.07));
      }
      if(path===city){
        const green=path.samples.filter(p=>p.z<=638.2 || p.z>=681.0);
        for(const section of [green.filter(p=>p.z<=638.2),green.filter(p=>p.z>=681)]){
          strip(group,"新大学路窄绿化分隔带",section,()=>-.34,()=>.34,(p)=>p.y+.087,median);
          for(const side of [-1,1]){
            strip(group,"绿化分隔带侧石",section,()=>side*.34,()=>side*.46,p=>p.y+.101,stone);
            strip(group,"绿化分隔带立面",section,()=>side*.46,()=>side*.46,(p,d,i)=>i?p.y+.101:p.y-.026,stone);
          }
        }
        for(const side of [-1,1]){
          const before=city.samples.filter(p=>p.z<(side>0?554:642.8));
          const after=city.samples.filter(p=>p.z>672.2);
          const sections=side>0?[before,city.samples.filter(p=>p.z>604 && p.z<642.8),after]:[before,after];
          for(const section of sections){
            strip(group,"新大学路连续白色边线",section,()=>side*5.94,()=>side*6.008,(p,d)=>roadway(p,d)+.015,marker);
          }
        }
        const near=city.nearest(...point([648.3,1189.0]));
        for(const d of [-5.14,-3.04,-1.10,1.13,3.25,5.30]){
          const sign=d>0?-1:1;
          const dirs=[[-.046,-.58],[.046,-.58],[.046,.07],[.155,.07],[0,.39],[-.155,.07],[-.046,.07]];
          const arrow=dirs.map(([x,z])=>beside(city.row(near.s+sign*z),d+x));
          paint(group,"新大学路接线车向箭头",[arrow],(x,z)=>grade(x,z)+.032,marker);
        }
      }
      paint(group,name+"分道线",lines,(x,z)=>atGrade(x,z)+(path===city?.017:.004),marker);
    }
    const ramp=north.nearest(junctionX,junctionZ);
    const stopLines=[quad(north,ramp.s-9.85,ramp.s-9.06,-3,6),
      crossingQuad(1.46,northLip+.045,1.63,northInner-.045),
      crossingQuad(-1.57,southInner+.045,-1.40,southLip-.045)];
    paint(group,"西陵二路辅道停止线",stopLines,(x,z)=>grade(x,z)+.012,marker);
    const zebra=material("桥下暖白色过街标线",0xe2d8ab);
    zebra.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 stripeXZ;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nstripeXZ=position.xz;");
      s.fragmentShader="varying vec2 stripeXZ;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float wear=fract(sin(dot(floor(stripeXZ*67.),vec2(71.33,26.89)))*41753.6);
        diffuseColor.rgb*=.83+.19*wear;`);
    };
    for(const [name,first,last] of [["西陵二路北辅道斑马线",northLip,northInner],
      ["西陵二路南辅道斑马线",southInner,southLip]]){
      const bands=[];
      for(let v=first+.17;v+.21<last-.12;v+=.425)bands.push(crossingQuad(-crossingHalf,v,crossingHalf,v+.25));
      paint(group,name,bands,(x,z)=>grade(x,z)+.011,zebra);
    }
    const axis=city.nearest(...point([646.8,1201.4]));
    const lines=[quad(city,axis.s-2.25,axis.s-1.45,-5.92,11.84)];
    for(let d=-5.6;d<5.78;d+=.44)lines.push(quad(city,axis.s-.1,axis.s+2.15,d,.24));
    paint(group,"新大学路接西陵二路过街标线",lines,(x,z)=>grade(x,z)+.038,marker);
    paint(group,"新大学路进入路口的实线",[quad(city,axis.s-10,axis.s-3.0,-.047,.094)],
      (x,z)=>grade(x,z)+.038,yellow);

    const apronSections=[[1125.5,633.50,650.38],[1129,634.25,649.95],[1135,635.85,648.65],
      [1141,637.35,647.03],[1152,639.65,644.82],[1159.4,641.17,644.41]];
    paint(group,"新旧大学路合流口沥青面",sectionQuads(apronSections),(x,z)=>grade(x,z)+.019,dark);
    paint(group,"新旧大学路三角导流岛",sectionQuads(islandSections),(x,z)=>grade(x,z)+.12,island);
    const rim=makeCorridor([...islandOutline,islandOutline[0]],grade);
    strip(group,"三角导流岛浅色路缘",rim.samples,()=>-.095,()=>.095,p=>p.y+.155,stone);
    const hatch=[];
    for(let y=1127.4;y<1152.1;y+=1.12){
      const left=lerp(635.94,641.51,(y-1127.4)/24.7);
      const right=lerp(648.71,642.22,(y-1127.4)/24.7);
      const l0=point([left-.08,y]),l1=point([left-1.53,y-.90]);
      const r0=point([right-.09,y]),r1=point([right+1.25,y+.86]);
      for(const [a,b] of [[l0,l1],[r0,r1]])hatch.push([a,b,[b[0],b[1]+.20],[a[0],a[1]+.20]]);
    }
    for(let y=1152.25;y<1159;y+=1.12){
      const progress=(y-1152.25)/6.75,x=lerp(642.16,643.43,progress),w=lerp(1.52,.07,progress);
      hatch.push([[x-w/2,y-.57],[x,y],[x+w/2,y-.57],[x+w/2,y-.36],
        [x,y+.21],[x-w/2,y-.36]].map(point));
    }
    paint(group,"三角导流岛两侧的白色斜纹",hatch,(x,z)=>grade(x,z)+.043,marker);
    const westVerge=city.samples.filter(p=>p.z<630),eastVerge=city.samples.filter(p=>p.z<553);
    const eastCorner=city.samples.filter(p=>p.z>606.5 && p.z<631);
    for(const [side,section] of [[-1,westVerge],[1,eastVerge],[1,eastCorner]]){
      strip(group,"新大学路行道树绿带",section,()=>side*6.21,()=>side*7.24,p=>p.y+.073,median);
      strip(group,"新大学路路侧白石路缘",section,()=>side*6.16,()=>side*6.28,p=>p.y+.094,stone);
      if(section!==eastCorner)strip(group,"新大学路路侧慢行道",section,()=>side*7.24,()=>side*9.19,p=>p.y+.094,asphaltEdge);
    }
    return {asphalt,stone};
  }

  function sidewalkPanels(path,start,end){
    const panels=[],rows=path.samples.map(p=>{
      const left=start(p),right=end(p);
      return [0,.22,.45,.68,.86,1].map(t=>beside(p,lerp(left,right,t)));
    });
    for(let i=1;i<rows.length;i++)for(let j=1;j<rows[i].length;j++){
      const a=rows[i-1],b=rows[i];
      panels.push([a[j-1],a[j],b[j],b[j-1]]);
    }
    return panels;
  }

  function walkSurface(group,m,stone){
    const paving=material("南门外灰色透水铺砖",0xa8a79a,{map:m.stone.map});
    paving.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 cornerPaving;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ncornerPaving=position.xz;");
      s.fragmentShader="varying vec2 cornerPaving;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 t=vec2(cornerPaving.x+cornerPaving.y*.32,cornerPaving.y-cornerPaving.x*.16)*vec2(2.42,3.13);
        float course=floor(t.y);t.x+=.5*mod(course,2.);
        vec2 cell=floor(t),f=fract(t),d=max(fwidth(t),vec2(.00015));
        float joint=1.-smoothstep(.08,1.06,min(min(f.x,1.-f.x)/d.x,min(f.y,1.-f.y)/d.y));
        float tint=fract(sin(dot(cell,vec2(47.29,93.21)))*43758.3);
        float fade=1.-smoothstep(.31,1.48,max(d.x,d.y));
        diffuseColor.rgb*=.96+fade*(.15*tint-.24*joint);`);
    };
    const southPaving=material("西陵二路南侧浅灰拼砖",0xa29e91,{map:m.stone.map});
    southPaving.onBeforeCompile=paving.onBeforeCompile;
    const tactile=material("门外深灰导向盲道",0x797a6a,{map:m.stone.map});
    const stud=material("人行道转角止步砖",0xb4a06b);
    const rows=sidewalk.samples,floor=(p,d,i,x,z)=>pavement(x,z);
    paint(group,"南门外与西陵二路北侧连续铺砖",sidewalkPanels(sidewalk,northRoadside,walkHalf),pavement,paving);
    paint(group,"西陵二路南侧连续铺砖",sidewalkPanels(southWalk,()=>-southHalf,southRoadside),southPavement,southPaving);
    const straight=rows.filter(p=>p.s>4 && (p.s<turnS-14.5 || p.s>turnS+6));
    for(const section of [straight.filter(p=>p.s<turnS-14.5),straight.filter(p=>p.s>turnS+6)]){
      strip(group,"南门外人行道导向砖",section,()=>-.32,()=>-.02,(p,d,i,x,z)=>pavement(x,z)+.011,tactile);
    }
    for(const [path,limits,level,label] of [[sidewalk,[northRoadside,walkHalf],pavement,"门外"],
      [southWalk,[()=>-southHalf,southRoadside],southPavement,"南侧"]]){
      for(const [i,edge] of limits.entries()){
        const side=i?1:-1;
        strip(group,`${label}路缘石压顶`,path.samples,edge,p=>edge(p)+side*.105,(p,d,j,x,z)=>level(x,z),stone);
        strip(group,`${label}路缘石立板`,path.samples,edge,edge,(p,d,j,x,z)=>j?level(x,z):grade(x,z)-.030,stone);
      }
    }
    const southGuide=southWalk.samples.filter(p=>p.x>crossX+6.3 && p.x<crossX+51);
    strip(group,"南侧人行道导向砖",southGuide,()=>-.55,()=>-.29,(p,d,i,x,z)=>southPavement(x,z)+.009,tactile);
    const verge=southWalk.samples.filter(p=>p.s>1.2 && p.s<southWalk.length-1.25);
    const green=material("南侧转角的绿化带",0x646c41,{map:m.grass.map});
    strip(group,"南侧人行道转角绿化带",verge,()=>-3.41,()=>-1.412,
      (p,d,i,x,z)=>i?grade(x,z)+.084:Math.max(terrainAt(x,z)+.021,grade(x,z)+.15),green);
    const batch=window.CampusYifuBuilding.batch(group),drain=material("辅道雨水箅子",0x444b49);
    for(const s of [6.5,17.5,31.8,49.5,turnS-1.9,turnS+10.8,turnS+21.5]){
      const p=sidewalk.row(s),side=s<turnS?-1:1;
      const edge=side<0?northRoadside(p):walkHalf(p);
      const [x,z]=beside(p,edge+side*.215),y=grade(x,z)+.026,angle=Math.atan2(p.tx,p.tz);
      if(Math.abs(crossLocal(x,z)[0])<1.72)continue;
      batch.box(drain,x,y,z,.28,.018,.62,angle);
      for(let i=0;i<6;i++){
        const offset=(i-2.5)*.089;
        batch.box(stone,x+p.tx*offset,y+.012,z+p.tz*offset,.232,.009,.020,angle);
      }
    }
    for(const delta of [-9.0,-3.2]){
      const p=sidewalk.row(turnS+delta),angle=Math.atan2(p.tx,p.tz);
      for(let i=-4;i<=4;i++)for(let j=-1;j<=1;j++){
        const [x,z]=beside(p,i*.22);
        const a=x+p.tx*j*.122,b=z+p.tz*j*.122;
        batch.box(stud,a,pavement(a,b)+.016,b,.107,.013,.070,angle);
      }
    }
    for(const s of [southWalk.length*.64,southWalk.length*.86]){
      const p=southWalk.row(s),[x,z]=beside(p,southRoadside(p)+.23),y=grade(x,z)+.016;
      const angle=Math.atan2(p.tx,p.tz);
      batch.box(drain,x,y,z,.27,.015,.67,angle);
      for(let i=-3;i<=3;i++)batch.box(stone,x+p.tx*i*.078,y+.011,z+p.tz*i*.078,.224,.008,.018,angle);
    }
    batch.flush();
    crossingSurface(group,m,stone,stud);
  }

  function crossingSurface(group,m,stone,stud){
    const concrete=material("桥下磨砂混凝土",0x8b8b80,{map:m.stone.map});
    const rampConcrete=material("路缘坡口浅灰混凝土",0xa7a69c,{map:m.stone.map});
    const tiles=material("桥下坡口止步砖",0xbda15a,{map:m.stone.map});
    const passage=[];
    for(let i=0;i<24;i++){
      const a=lerp(northInner-.05,southInner+.05,i/24),b=lerp(northInner-.05,southInner+.05,(i+1)/24);
      passage.push(crossingQuad(-1.18,a,1.18,b));
    }
    paint(group,"高架桥下步行接带",passage,(x,z)=>crossingFloor(x,z,crossLocal(x,z)[1])+.001,concrete);
    const batch=window.CampusYifuBuilding.batch(group),angle=Math.atan2(-alongZ,alongX);
    for(let v=northInner+1.18;v<southInner-1.1;v+=.55){
      for(const side of [-1,1]){
        const [x,z]=across(side*1.124,v);
        batch.box(stone,x,crossingFloor(x,z,v)+.022,z,.095,.048,.535,angle);
      }
    }
    for(const [side,lip,level,label] of [[-1,northLip,pavement,"北侧"],[1,southLip,southPavement,"南侧"]]){
      const ramp=[];
      for(let i=0;i<7;i++)for(let j=-3;j<3;j++){
        ramp.push(crossingQuad(j*.33,lip+side*i*.20,(j+1)*.33,lip+side*(i+1)*.20));
      }
      paint(group,`${label}过街坡口`,ramp,(x,z)=>level(x,z)+.005,rampConcrete);
      paint(group,`${label}坡口止步砖`,[crossingQuad(-.97,lip+side*.29,.97,lip+side*.73)],(x,z)=>level(x,z)+.009,tiles);
      for(let i=-8;i<=8;i++)for(let j=0;j<3;j++){
        const [x,z]=across(i*.108,lip+side*(.365+j*.135)),y=level(x,z)+.014;
        batch.rod(stud,[x,y-.003,z],[x,y+.014,z],.019);
      }
    }
    batch.flush();
  }

  function bridge(group,materials){
    const concrete=material("西陵二路高架混凝土梁",0x9b9e97);
    const soffit=material("西陵二路桥下纵梁",0x777d7b);
    const rail=material("西陵二路防撞护栏",0xb3b8b0,{roughness:.70});
    const deck=materials.asphalt.clone();deck.side=T.DoubleSide;
    const marking=material("西陵二路桥面分道线",0xdfded3),rows=raised.samples;
    const batch=window.CampusYifuBuilding.batch(group),{box,rod}=batch;
    strip(group,"西陵二路高架沥青桥面",rows,()=>-6.12,()=>6.12,p=>p.y,deck);
    strip(group,"西陵二路高架梁底",rows,()=>-6.07,()=>6.07,p=>p.y-.56,soffit);
    strip(group,"西陵二路桥面中缝",rows,()=>-.17,()=>.17,p=>p.y+.134,concrete);
    for(const side of [-1,1]){
      strip(group,"西陵二路桥梁外侧板",rows,()=>side*6.12,()=>side*6.12,(p,d,i)=>p.y+(i?.152:-.56),concrete);
      strip(group,"西陵二路高架混凝土护栏",rows,()=>side*5.93,()=>side*6.12,p=>p.y+.385,rail);
      for(const d of [5.93,6.12])strip(group,"桥侧护栏立面",rows,()=>side*d,()=>side*d,(p,u,i)=>p.y+(i?.385:.126),rail);
      strip(group,"西陵二路桥底纵向箱梁",rows,()=>side*4.22,()=>side*2.30,p=>p.y-.71,soffit);
      for(const d of [2.30,4.22])strip(group,"西陵二路纵梁腹板",rows,()=>side*d,()=>side*d,
        (p,u,i)=>p.y+(i?-.56:-.71),concrete);
    }
    const marks=[];
    for(let s=2;s<raised.length-4;s+=4.2)for(const d of [-4.10,-2.08,2.08,4.10])
      marks.push(quad(raised,s,s+1.8,d-.034,.068));
    paint(group,"西陵二路高架六车道标线",marks,(x,z)=>deckHeight(x,z)+.018,marking);
    for(const planX of [532,554,577,599,622,668,692,716,739,765,787]){
      const localX=planX-library.x;
      const r=raised.samples.reduce((a,b)=>Math.abs(a.x-localX)<Math.abs(b.x-localX)?a:b);
      const rotation=Math.atan2(r.tx,r.tz);
      for(const d of [-2.28,2.28]){
        const [x,z]=beside(r,d),base=Math.min(grade(x,z)-.06,terrainAt(x,z)),y=r.y-.66;
        box(concrete,x,(base+y)/2,z,1.18,y-base,1.13,rotation);
        box(soffit,x,y+.028,z,2.30,.172,1.54,rotation);
        box(concrete,x,base+.092,z,1.65,.183,1.54,rotation);
      }
      const [x,z]=beside(r,0);
      box(concrete,x,r.y-.74,z,8.92,.24,1.24,rotation);
    }
    for(let s=5;s<raised.length-3;s+=3.8){
      const p=raised.row(s),q=raised.row(s+3.8);
      for(const sign of [-1,1]){
        const [x,z]=beside(p,sign*6.001),[a,b]=beside(q,sign*6.001);
        rod(rail,[x,p.y+.393,z],[a,q.y+.393,b],.028);
      }
    }
    batch.flush();
  }

  const trees=[
    [665.5,1129.0,7.7,3.25],[662.8,1138.9,7.8,3.32],[658.2,1149.7,8.2,3.72],
    [654.95,1161.2,8.9,3.89],[654.8,1171.6,7.3,3.15],[658.4,1181.2,6.3,3.08],
    [673.4,1191.2,7.4,3.55],[689.3,1189.0,6.6,2.96],[702.4,1185.8,7.8,3.61],
    [606.9,1147.6,7.5,3.9],[600.1,1173.4,8.5,4.0],[618.9,1194.3,7.0,3.8],
    [622.5,1137.9,4.35,1.77],[614.8,1106.5,4.4,1.40],[621.7,1193.3,5.1,2.4],
    [665.5,1233.6,5.3,2.71],[670.3,1228.5,6.5,3.1],[679.9,1225.3,7.1,3.52],
    [691.2,1223.0,7.0,3.25],[703.8,1220.1,7.8,3.68],[710.8,1226.5,8.4,4.05],
  ].map(([x,y,h,r],i)=>[...point([x,y]),h,r,i===3 || i===6?"ginkgo":"broadleaf"]);

  function facades(group){
    const m=(name,color,extra={})=>material(name,color,extra),batch=window.CampusYifuBuilding.batch(group);
    const {box,put}=batch,cube=new T.BoxGeometry(1,1,1);
    const pale=m("蓝顶楼浅米色灰泥",0xd2c8b9),shadow=m("阳台内退墙面",0xa19f92);
    const cream=m("蓝顶楼山墙和横带",0xe3d4b6),roof=m("蓝色坡屋面板",0x507da0,{roughness:.69});
    const roofRim=m("蓝色屋面深色收边",0x3d5970),glass=m("蓝顶楼窗玻璃",0x53666a,{roughness:.43});
    const frame=m("蓝顶楼浅灰窗框",0xbfc0b5),service=m("外墙设备浅灰罩",0xa3a6a0);
    const red=m("西陵二路居住楼砖红墙",0x9a574c),factory=m("西侧低楼暖米墙",0xb0a087);
    const metal=m("近地小构件",0x737e7d);
    const towers=[
      [696.0,1092.5,30.0,10.5,9.9,17],[691.5,1110.1,31.7,10.5,10.1,16],
      [688.7,1128.4,36.2,11.6,10.2,16],[681.0,1146.3,34.5,10.9,11.1,16.0],
      [674.9,1164.2,29.8,10.8,10.35,17.2],
    ];
    for(const [planX,planY,w,d,h,degrees] of towers){
      const [x,z]=point([planX,planY]),angle=-T.MathUtils.degToRad(degrees),c=Math.cos(angle),s=Math.sin(angle);
      const base=Math.min(grade(x,z)+.23,terrainAt(x,z)+.52);
      const at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
      const set=(m,u,y,v,a,b,c)=>{const [x,z]=at(u,v);box(m,x,base+y,z,a,b,c,angle);};
      set(pale,0,(h-.18)/2,0,w,h+.14,d);
      set(cream,0,h+.015,0,w+.30,.14,d+.42);
      for(const side of [-1,1]){
        const tilt=.255,[u,v]=at(0,side*d*.255);
        put(cube,roof,[u,base+h+.76,v],[w+.60,.16,d*.545],[side*tilt,angle,0]);
        set(roofRim,0,h+.087,side*d*.532,w+.50,.135,.105);
        const zFront=side*(d*.52+.025);
        for(let i=-1;i<=1;i++){
          const u=i*w*.292,vertices=[at(u-1.91,zFront),at(u+1.91,zFront),at(u,zFront)];
          const pos=[];
          for(const [j,[a,b]] of vertices.entries())pos.push(a,base+h+.107+(j===2?1.24:0),b);
          const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();
          const mesh=new T.Mesh(g,cream);mesh.name="蓝顶楼白色小山墙";mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
          set(roofRim,u-.96,h+.743,zFront+side*.016,2.02,.076,.115);
          set(glass,u-.41,h+.429,zFront+side*.028,.23,.34,.048);
          set(glass,u+.12,h+.429,zFront+side*.028,.23,.34,.048);
        }
      }
      set(roofRim,0,h+1.45,0,w+.49,.141,.14);
      const floors=Math.floor((h-.91)/1.54);
      for(let i=0;i<floors;i++){
        const y=1.23+i*1.54;
        for(const side of [-1,1]){
          set(cream,0,y-.62,side*(d/2+.062),w,.12,.133);
          for(let u=-w/2+1.41,j=0;u<w/2-1.09;u+=2.22,j++){
            const v=side*(d/2+.071),wide=(i+j)%3!==1;
            set(wide?shadow:frame,u,y,v,wide?1.77:1.09,1.135,.10);
            set(glass,u,y+.034,v+side*.064,wide?1.51:.94,.831,.04);
            set(frame,u+.078,y+.033,v+side*.089,.035,.846,.043);
            if(wide){
              set(cream,u,y-.48,v+side*.28,1.74,.11,.68);
              set(frame,u,y-.24,v+side*.55,1.66,.053,.052);
              for(const offset of [-.66,-.33,0,.33,.66])set(metal,u+offset,y-.336,v+side*.55,.031,.246,.031);
            }
            if((i*5+j)%4===1)set(service,u+.74,y-.25,v+side*.28,.28,.256,.219);
          }
          for(let v=-d/2+1.4;v<d/2-1;v+=2.55){
            set(frame,side*(w/2+.023),y,v,.066,.92,1.08);
            set(glass,side*(w/2+.062),y+.024,v,.039,.75,.885);
          }
        }
      }
    }
    for(const [x0,y0,w,d,h,tone] of [[606,1199,20,28,5.1,factory],[598.9,1180.5,24,9.57,5.3,pale],
      [706,1190,17,14,10.5,red],[727,1185,14,15,13.2,red],[656,1259,16.5,13,20.8,pale],
      [628,1263,21,15,10.3,pale],[699,1240,28,12,12.4,cream]]){
      const [x,z]=point([x0,y0]),y=Math.min(terrainAt(x,z),grade(x,z)+2.2);
      box(tone,x,y+h/2,z,w,h,d);box(roofRim,x,y+h+.09,z,w+.25,.25,d+.25);
      for(let level=1.5;level<h-.6;level+=1.59)for(let u=-w/2+1.29;u<w/2-.75;u+=2.02){
        box(frame,x+u,y+level,z-d/2-.024,1.27,1.04,.071);
        box(glass,x+u,y+level+.025,z-d/2-.062,1.13,.84,.033);
      }
    }
    batch.flush();
  }

  function signMaterial(name,text,arrow){
    const mat=material(name,0x1f6095,{roughness:.63});
    if(typeof document==="undefined")return mat;
    const canvas=document.createElement("canvas");canvas.width=384;canvas.height=150;
    const ctx=canvas.getContext("2d");ctx.fillStyle="#205d91";ctx.fillRect(0,0,384,150);
    ctx.strokeStyle="#d1e2ec";ctx.lineWidth=5;ctx.strokeRect(8,8,368,134);
    ctx.font="bold 47px Microsoft YaHei, sans-serif";ctx.fillStyle="#f8faf9";ctx.textBaseline="middle";
    ctx.fillText(text,29,80);ctx.fillText(arrow,299,77);
    const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;
    mat.map=map;mat.color.setHex(0xf0f1ed);return mat;
  }

  function details(group){
    const batch=window.CampusYifuBuilding.batch(group),{box,rod}=batch;
    const dark=material("街道深灰钢构件",0x374441,{metalness:.31});
    const trim=material("街道镀锌路灯与立杆",0x9ea5a3,{metalness:.24});
    const kerb=material("新大学路西侧浅灰挡墙",0x9fa4a0);
    const earth=material("路树根部覆土",0x7d7160),white=material("路树白色基部",0xb5b4a7);
    const leaf=material("蓝顶楼前修剪绿篱",0x4b662e),leafG=new T.IcosahedronGeometry(1,1);
    const green=material("路口信号灯",0x407f58,{emissive:0x286242,emissiveIntensity:.21});
    for(const [x,z,h] of trees){
      const y=terrainAt(x,z);
      box(earth,x,y+.014,z,1.02,.047,.92);
      rod(white,[x,y-.07,z],[x,y+.56,z],Math.max(.073,h*.015));
    }
    for(let y=1132;y<1182;y+=1.1){
      const [x,z]=point([lerp(663.3,655.95,(y-1132)/50),y]);
      const h=.50+.16*Math.sin(y*1.45);
      batch.put(leafG,leaf,[x,terrainAt(x,z)+h*.52,z],[.72,h,.60],[.09,y*.95,.11]);
    }
    for(let z=547.8;z<630;z+=3.16){
      const p=city.samples.reduce((a,b)=>Math.abs(a.z-z)<Math.abs(b.z-z)?a:b);
      const [x,gz]=beside(p,-10.01),base=terrainAt(x,gz),h=lerp(1.45,.48,smoothstep(z,595,630));
      box(kerb,x,base+h*.52,gz,.42,h+.21,3.21,Math.atan2(p.tx,p.tz));
      box(kerb,x,base+h+.108,gz,.58,.112,3.21,Math.atan2(p.tx,p.tz));
      if(z<608){
        box(dark,x,base+h+.25,gz,.074,.42,.074);
        const q=city.row(p.s+3.16),[qx,qz]=beside(q,-10);
        rod(dark,[x,base+h+.44,gz],[qx,terrainAt(qx,qz)+h+.44,qz],.026);
      }
    }
    for(let s=6;s<city.length-26;s+=12.9){
      const p=city.row(s);
      for(const side of [-1,1]){
        let [x,z]=beside(p,side*8.77),[a,b]=beside(p,side*7.18);
        const foot=sidewalk.nearest(x,z);
        if(foot && Math.abs(foot.d)<walkHalf(foot)+.88){
          [x,z]=beside(foot,walkHalf(foot)+1.04);
          [a,b]=beside(foot,walkHalf(foot)-.87);
        }
        const y=terrainAt(x,z)+.073;
        rod(dark,[x,y-.09,z],[x,y+4.59,z],.044);
        rod(dark,[x,y+4.59,z],[a,y+5.12,b],.035);
        box(dark,a,y+5.12,b,.33,.105,.149,Math.atan2(p.tx,p.tz));
      }
    }
    for(let s=3;s<city.length-30;s+=7.8){
      const p=city.row(s);
      if(p.z>638)break;
      const [x,z]=beside(p,.02),y=p.y+.11;
      rod(earth,[x,y,z],[x,y+1.9,z],.033);
      for(const side of [-1,1]){
        rod(earth,[x+side*.21,y,z-.15],[x+side*.11,y+.96,z-.05],.026);
        rod(dark,[x,y+.73,z],[x+side*.14,y+.76,z-.08],.018);
        rod(earth,[x,y+1.28,z],[x+side*.29,y+1.79,z+.12],.019);
      }
    }
    for(const [x0,y0,word,arrow] of [[640.50,1146.1,"新大学路","↑"],[642.72,1146.1,"大学路","↗"]]){
      const [x,z]=point([x0,y0]),y=grade(x,z);
      rod(trim,[x,y+.10,z],[x,y+1.93,z],.047);
      const sign=new T.Mesh(new T.PlaneGeometry(1.91,.73),signMaterial(`导流岛${word}指引牌`,word,arrow));
      sign.position.set(x,y+1.78,z+.064);sign.rotation.y=.18;sign.receiveShadow=true;group.add(sign);
    }
    for(const [x0,y0,dir] of [[655.4,1201.3,-1],[638.0,1210.8,1],[669.05,1223.53,1]]){
      const [x,z]=point([x0,y0]),y=grade(x,z),a=x+dir*4.75;
      rod(trim,[x,y-.05,z],[x,y+3.44,z],.068);rod(trim,[x,y+3.35,z],[a,y+3.37,z],.033);
      for(const x of [a,a-dir*1.52]){
        box(dark,x,y+3.23,z,.57,.163,.13);
        for(const dx of [-.167,0,.167])box(dx===.167?green:dark,x+dx,y+3.23,z-.076,.108,.103,.028);
      }
    }
    for(const [u,v,side] of [[1.35,northLip-1.77,-1],[-1.58,southLip+1.84,1]]){
      const [x,z]=across(u,v),y=(side<0?pavement:southPavement)(x,z);
      const angle=Math.atan2(-alongZ,alongX);
      rod(trim,[x,y-.08,z],[x,y+1.95,z],.043);
      box(dark,x,y+1.76,z,.21,.46,.18,angle);
      const [fx,fz]=across(u,v-side*.107);
      box(dark,fx,y+1.847,fz,.108,.117,.034,angle);
      box(green,fx,y+1.691,fz,.088,.101,.039,angle);
    }
    batch.flush();
  }

  function* build(scene,materials){
    const group=new T.Group();group.name="南门外与西陵二路接线";scene.add(group);
    ground(group,materials);
    yield;
    const road=carriageways(group,materials);
    walkSurface(group,materials,road.stone);
    yield;
    bridge(group,{...materials,asphalt:road.asphalt});
    yield;
    facades(group);
    details(group);
  }
  window.CampusXilingJunction={height,canWalk,region,stops,cut,build,sidewalk,southWalk,southGround,crossing,trees,deckHeight,grade};
})();
