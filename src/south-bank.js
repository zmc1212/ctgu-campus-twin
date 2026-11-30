(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const campus=window.CAMPUS,library=campus.buildings.find(b=>b.id==="library");
  const plan=campus.southBankShore;
  const seam=plan.south[0][1]-library.y;
  const terrainStart=171;
  const shores=[plan.south,plan.north].map(points=>{
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x-library.x,0,z-library.y)));
    return curve.getSpacedPoints(Math.ceil(curve.getLength()/1.6)).map(p=>[p.x,p.z]);
  });
  const outline=[...shores[0],...shores[1].slice(0,-1).reverse()];
  const edges=outline.map(([x,z],i)=>{
    const [endX,endZ]=outline[(i+1)%outline.length],dx=endX-x,dz=endZ-z;
    return {x,z,endX,endZ,dx,dz,len2:dx*dx+dz*dz,lo:Math.min(z,endZ),hi:Math.max(z,endZ),seam:i===outline.length-1};
  });
  const near=(x,z)=>x>-108 && x<77 && z>terrainStart && z<288 && (z>=seam || x>-87);
  const defaultLimit=2.4,edgeGrid=new Map(),bandSize=4;
  for(const e of edges) {
    for(let band=Math.floor((e.lo-defaultLimit)/bandSize);band<=Math.floor((e.hi+defaultLimit)/bandSize);band++){
      if(!edgeGrid.has(band))edgeGrid.set(band,[]);
      edgeGrid.get(band).push(e);
    }
  }

  function waterDistance(x,z,limit=defaultLimit){
    if(!near(x,z))return limit;
    let wet=false,d2=limit*limit;
    const candidates=limit<=defaultLimit?edgeGrid.get(Math.floor(z/bandSize))??[]:edges;
    for(const e of candidates){
      if(e.lo>z+limit || e.hi<z-limit)continue;
      if((e.z>z)!==(e.endZ>z) && x<e.x+e.dx*(z-e.z)/e.dz)wet=!wet;
      if(e.seam || x<Math.min(e.x,e.endX)-limit || x>Math.max(e.x,e.endX)+limit)continue;
      const t=T.MathUtils.clamp(((x-e.x)*e.dx+(z-e.z)*e.dz)/e.len2,0,1);
      const dx=x-e.x-t*e.dx,dz=z-e.z-t*e.dz;
      d2=Math.min(d2,dx*dx+dz*dz);
    }
    return Math.sqrt(d2)*(wet?-1:1);
  }

  function garden(x,z){
    const outerSlope=3.1*Math.exp(-(((x+61)/29)**2+((z-239)/24)**2));
    const terrace=3.4*Math.exp(-(((x+20)/28)**2+((z-221)/32)**2));
    return (outerSlope+terrace)*smoothstep(x,-100,-78)*(1-smoothstep(z,261,277));
  }
  const crest=(x,z)=>.15+.065*Math.sin(x*.131+z*.105);

  function ground(x,z,original,waterLevel){
    if(x<-104 || x>102 || z<terrainStart || z>295 || (z<seam && x< -83))return original;
    const distance=waterDistance(x,z),relief=Math.max(original,garden(x,z));
    const bank=lerp(crest(x,z)-.066,relief,smoothstep(distance,.91,2.25));
    return lerp(waterLevel-.48,bank,smoothstep(distance,.66,1.21));
  }

  function addWater(upstream,level){
    const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
    const bend=new T.ShapeGeometry(shape);
    bend.rotateX(-Math.PI/2).translate(0,level,0);
    const old=upstream.attributes.position,local=bend.attributes.position;
    const positions=new Float32Array((old.count+local.count)*3);
    positions.set(old.array);positions.set(local.array,old.array.length);
    const indices=[...upstream.index.array,...Array.from(bend.index.array,i=>i+old.count)];
    const merged=new T.BufferGeometry();
    merged.setAttribute("position",new T.BufferAttribute(positions,3));merged.setIndex(indices);
    upstream.dispose();bend.dispose();return merged;
  }

  function strip(group,name,material,sections,reverse=false){
    const points=[],uv=[],faces=[];
    const width=sections[0].length;
    for(const [i,line] of sections.entries())for(const [j,[x,y,z,u,v]] of line.entries()){
      points.push(x,y,z);uv.push(u ?? x/2.4,v ?? z/2.4);
      if(i && j){const n=i*width+j,a=n-width-1,b=n-1,c=n-width;
        if(reverse)faces.push(a,n,b,a,c,n);else faces.push(a,b,n,a,n,c);}
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(faces);geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);
    mesh.name=name;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }

  function buildShore(group,m,groundAt,waterLevel){
    const wall=m.riverWall.clone();wall.color.setHex(0xc0b8a4);
    wall.onBeforeCompile=m.riverWall.onBeforeCompile;
    for(const [s,shore] of shores.entries()){
      let run=0;
      const sections=shore.map(([x,z],i)=>{
        if(i)run+=Math.hypot(x-shore[i-1][0],z-shore[i-1][1]);
        const a=shore[Math.max(i-1,0)],b=shore[Math.min(i+1,shore.length-1)];
        const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),sign=s===0?1:-1;
        const top=crest(x,z),point=(o,y,v)=>[x-sign*dz*o/l,y,z+sign*dx*o/l,run/2.05,v];
        const shoulder=[.34,.67,1.03,1.36,1.73].map(offset=>{
          const [px,,pz]=point(offset,0,0),h=lerp(top-.022,groundAt(px,pz)+.009,smoothstep(offset,.38,1.65));
          return [px,h,pz,px/2.9,pz/2.9];
        });
        return {wall:[point(-.18,waterLevel-.26,0),point(.05,top-.054,(top-waterLevel+.2)/2.05)],
          lip:[point(-.019,top-.060,0),point(.046,top,.035),point(.36,top-.009,.20)],shoulder};
      });
      strip(group,s===0?"溪弯南岸石驳":"溪弯对岸石驳",wall,sections.map(v=>v.wall),s===0);
      strip(group,"溪弯浅灰压顶",m.riverCap,sections.map(v=>v.lip),s===0);
      const grass=strip(group,"石岸压顶后的草坡",m.grass,sections.map(v=>v.shoulder),s===0);
      grass.geometry.setAttribute("litterCover",new T.BufferAttribute(new Float32Array(grass.geometry.attributes.position.count),1));
    }
  }

  function buildCrossing(group,m,groundAt){
    // The narrow path lines up with the opening in the tree belt beside the sports field.
    const x=-19.35,nearEnd=280.4,farEnd=269.9,h=.23;
    const batch=window.CampusYifuBuilding.batch(group),{box}=batch;
    box(m.bridgeStone,x,h-.13,(nearEnd+farEnd)/2,1.85,.23,nearEnd-farEnd);
    box(m.riverWall,x,-.52,(nearEnd+farEnd)/2,1.72,1.12,.66);
    for(const side of [-1,1]){
      box(m.riverCap,x+side*.82,h-.023,(nearEnd+farEnd)/2,.21,.13,nearEnd-farEnd+.15);
      box(m.riverWall,x+side*.84,-.62,nearEnd-.08,.29,1.34,.52);
      box(m.riverWall,x+side*.84,-.62,farEnd+.08,.29,1.34,.52);
    }
    batch.flush();
    const path=Array.from({length:77},(_,i)=>{
      const z=lerp(256,282.7,i/76),u=x+.013*(z-269)**2;
      const blend=smoothstep(z,farEnd-1.8,farEnd)*(1-smoothstep(z,nearEnd,nearEnd+1.8));
      return [-.78,0,.78].map(d=>[u+d,lerp(groundAt(u+d,z)+.033,h,blend),z]);
    });
    strip(group,"两岸小径与石桥面",m.stone,path);
  }

  function buildField(group,m,groundAt){
    const field=campus.fields.find(f=>f.name==="沁苑运动场");
    const x=field.x-library.x,z=field.y-library.y;
    const turf=new T.MeshStandardMaterial({color:0x586343,roughness:.94,map:m.grass.map,side:T.DoubleSide});
    const track=new T.MeshStandardMaterial({color:0x875953,roughness:.94,map:m.asphalt.map,side:T.DoubleSide});
    const point=(x,z,lift)=>[x,groundAt(x,z)+lift,z];
    const grass=Array.from({length:38},(_,i)=>[-1,0,1].map(side=>point(x+side*23,z-50+i*1.95,.029)));
    strip(group,"运动场北侧绿地",turf,grass);
    const rim=Array.from({length:49},(_,i)=>{
      const theta=Math.PI*i/48;
      return [Math.cos(theta),-Math.sin(theta)];
    });
    const path=(radius,lift)=>rim.map(([dx,dz])=>point(x+dx*radius,z-24+dz*radius,lift));
    function markedArc(name,mat,inner,outer,lift){
      const a=path(inner,lift),b=path(outer,lift);
      strip(group,name,mat,a.map((p,i)=>[p,b[i]]),true);
    }
    markedArc("沁苑运动场红色跑道",track,16.7,21.4,.043);
    const white=m.marking.clone();white.side=T.DoubleSide;
    for(let i=0;i<=6;i++)markedArc("跑道北弯分道线",white,16.75+i*.76,16.785+i*.76,.048);
  }

  function buildOppositeBank(scene,groundAt){
    const model=(name,id)=>{
      const site=campus.buildings.find(b=>b.id===id),group=new T.Group();
      const x=site.x-library.x,z=site.y-library.y;
      group.name=name;group.position.set(x,groundAt(x,z),z);scene.add(group);
      return {site,group,...window.CampusYifuBuilding.batch(group)};
    };
    const mat=(name,color,roughness=.84,metalness=.04)=>new T.MeshStandardMaterial({name,color,roughness,metalness});
    const plaster=mat("溪侧浅灰面砖",0xbebbb0),soffit=mat("窗洞背阴",0x53605d),roof=mat("老楼混凝土屋面",0x837f73);
    const frame=mat("深灰窗梃",0x465759,.61,.14),glass=mat("隔溪玻璃",0x527181,.29,.37);
    const lab=model("对岸林中实验动物楼","creek-lab");
    const {w,d,h,angle}=lab.site;lab.group.rotation.y=-T.MathUtils.degToRad(angle);
    lab.box(plaster,0,h/2,0,w,h,d);
    lab.box(roof,0,h+.13,0,w+.29,.25,d+.30);
    lab.box(plaster,-3.36,h+.57,-.94,8.21,.61,3.5);
    lab.box(roof,5.63,h+.49,-1.58,3.20,.41,2.84);
    for(const y of [1.24,3.15]){
      lab.box(plaster,0,y-.51,d*.5+.12,w+.19,.09,.40);
      for(let x=-w/2+1.37;x<w/2-.88;x+=1.79){
        lab.box(soffit,x,y,d*.5+.012,1.18,.84,.071);
        lab.box(glass,x,y,d*.5+.058,.98,.69,.041);
        lab.box(frame,x+.17,y,d*.5+.079,.041,.72,.026);
      }
    }
    lab.flush();
  }

  function trees(road){
    const row=[[15.7,.72,6.6,2.6],[22.4,.60,6.2,2.35],[29.1,.79,7.3,3.12],[38.2,.62,6.8,2.65],
      [46.8,.79,7.4,3.03],[54.1,.53,7.8,3.18],[60.5,1.10,5.45,2.35,"willow"],[69.3,.89,7.7,3.29],
      [78.6,.61,6.7,2.95],[86.5,.84,7.15,3.21],[110.1,.58,7.9,3.55],[118.4,.56,6.52,3.01],
      [125.7,1.12,6.75,2.75,"willow"],[132.8,.62,7.75,3.8],[141.3,.66,6.6,2.6],[148.6,.79,7.1,3.3],
      [160.5,.82,7.65,3.45],[168.7,1.09,7.0,3.03],[178.4,1.46,7.5,3.16]];
    const grassSide=[[65.7,5.6,5.9,2.4],[75.2,6.8,6.5,2.72],[89.8,7.2,4.6,1.89],
      [108.5,8.15,6.6,2.82],[119.5,8.4,5.6,2.26],[135.2,6.2,7.32,3.07],[144,7.4,6.2,2.55],
      [153.4,5.6,6.85,2.93],[170.2,6.1,7.5,3.28]];
    return [
      ...row.map(([u,v,h,r,k="broadleaf"])=>{
        const [x,z]=road.world(u,road.lip(u,-1)-road.sideWidth(u,-1)-v);
        return [x,z,h,r,k,[.46*Math.sin(u),k==="willow"?-1.12:-.27+.33*Math.cos(u)],true];
      }),
      ...grassSide.map(([u,v,h,r])=>[...road.world(u,road.lip(u,1)+v),h,r,"broadleaf",[.42*Math.sin(u),.36*Math.cos(u)],true]),
      [-82.4,253.5,6.1,2.7,"willow",[.40,.96]],[-63.8,258.9,7.0,3.6,"broadleaf",[.22,.41]],
      [-51.4,265,6.1,2.4,"broadleaf",[.23,.44]],[-37.9,266.2,5.8,2.8,"willow",[.58,.79]],
      [-29.0,262.6,8.1,2.65,"cedar",[.14,.42]],[-7.6,257.1,6.7,3.14,"broadleaf",[.35,.41]],
      [3.5,248.0,7.5,3.19,"cedar",[.13,.16]],[11.4,241.2,7.0,2.94,"broadleaf",[.48,.68]],
      [21.9,231.0,6.45,2.93,"willow",[1.10,.54]],[33.0,216.1,8.75,3.65,"broadleaf",[.37,.28]],
      [44.0,203.1,8.2,3.6,"broadleaf",[.56,.29]],
    ].filter(([x,z])=>waterDistance(x,z,.6)>.28);
  }

  function* build(scene,materials,groundAt,level){
    const group=new T.Group();group.name="求索溪南岸与沁苑弯道";scene.add(group);
    buildShore(group,materials,groundAt,level);
    yield;
    buildCrossing(group,materials,groundAt);
    buildField(group,materials,groundAt);
    yield;
    buildOppositeBank(group,groundAt);
  }

  window.CampusSouthBank={seam,terrainStart,ground,waterDistance,addWater,trees,build};
})();
