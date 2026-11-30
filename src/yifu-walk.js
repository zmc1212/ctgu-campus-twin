// University Road, from the science building to the planted east forecourt of 逸夫教学楼.
(() => {
  const T=window.THREE,B=window.CampusYifuBuilding,{lerp}=T.MathUtils,tau=2*Math.PI;
  const crossStart=192.12,crossEnd=195.64,start=crossEnd,end=269.30,level=.12;
  const stops={
    "yifu-approach":{place:"大学路 · 理科楼南侧路口",section:"teaching",hint:"过路口后沿人行道向南，右手的银灰色屋顶格架顺着逸夫楼弯向梅树前场"},
    "yifu-plum":{place:"逸夫教学楼 · 梅树前场",section:"teaching",hint:"透过梅枝看红色楼名和落款，沿墙向左走可到架空连廊"},
    "yifu-gallery":{place:"逸夫教学楼 · 架空连廊",section:"teaching",hint:"从两排圆柱之间穿行，抬头看廊板与栏杆，南侧玻璃门厅前有一段外阶"},
    "yifu-hall":{place:"橘颂音乐厅 · 外阶",section:"teaching",hint:"向前登阶到玻璃门厅，在平台上回身下阶，沿大学路西侧树荫向南可到沿溪支路口"},
  };
  const beds=[[-123.35,214.1,.91,3.86],[-133.45,228.85,1.34,3.37],[-138.72,247.8,.94,2.48],[-131.68,260.5,1.12,2.92]];
  const streetTrees=[[209.7,7.2,3.05],[222.4,7.8,3.35],[235.8,7.0,2.94],[251.3,8.1,3.43]];
  const galleryStart=239.55,galleryEnd=249.75,columns=[239.93,243.22,246.76,249.53];
  const pondCenter=[-129.26,243.85];
  const pond=new T.CatmullRomCurve3([[-124.66,232.63],[-124.19,235.21],[-124.84,244.51],[-125.93,253.61],
    [-127.13,255.15],[-130.27,253.37],[-133.82,248.1],[-134.55,242.81],[-133.23,238.57],[-129.61,234.45]]
    .map(([x,z])=>new T.Vector3(x,0,z)),true).getSpacedPoints(100).slice(0,-1).map(p=>[p.x,p.z]);
  const expand=(outline,c,d)=>outline.map(([x,z])=>{const l=Math.hypot(x-c[0],z-c[1]);return [x+d*(x-c[0])/l,z+d*(z-c[1])/l];});
  const pondEdge=expand(pond,pondCenter,.79),pondLimit=expand(pond,pondCenter,.97);
  function inside(x,z,outline){
    let hit=false;
    for(let i=0,j=outline.length-1;i<outline.length;j=i++){
      const [ax,az]=outline[i],[bx,bz]=outline[j];
      if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;
    }
    return hit;
  }
  function capsule([x,z,r,total],inset=0){
    const points=[];
    for(let k=0;k<2;k++)for(let j=0;j<=24;j++){
      const a=Math.PI*(k+j/24);
      points.push([x+(r-inset)*Math.cos(a),z+(1-2*k)*(total-r)+(r-inset)*Math.sin(a)]);
    }
    return points;
  }
  function left(z){
    if(z<200)return lerp(-127.6,-131.06,(z-start)/(200-start));
    if(z<207.8)return -131.06;
    return B.front(z)+.18;
  }
  const inGallery=z=>z>galleryStart+.22 && z<galleryEnd-.22;
  function roadsideTrees(avenueX){
    const out=[];
    for(const [i,[z,h,r]] of streetTrees.entries()){
      out.push([avenueX(z)-5.46,z,h,r,i===2?"ginkgo":"broadleaf"]);
      const far=z+3.63;
      out.push([avenueX(far)+6.28,far,h+.4,r+.22,i%3===1?"ginkgo":"broadleaf"]);
    }
    for(const [x,z,h,r] of [[-123.32,212.24,6.15,2.53],[-138.70,246.43,4.74,1.59],[-131.62,258.71,5.20,2.19],[-150.50,241.9,4.96,1.98],[-155.19,239.0,6.02,2.55],[-161,215,6.9,3.1],[-167,218,7.7,3.3],[-173,239.8,6.9,2.7],[-180,242.1,8,3.2],
      [-167,262.6,8.1,3.5],[-173,270,6.7,3],[-163.4,281.3,6.9,3.1],[-172.5,279.6,7.6,3.2]])out.push([x,z,h,r,"broadleaf"]);
    return out;
  }
  // One cut polygon for the paving. The pool and soil sit below the coping.
  function surface(group,name,mat,line,y,holes=[]){
    const path=(p,points)=>{
      points.forEach(([x,z],i)=>i?p.lineTo(x,-z):p.moveTo(x,-z));p.closePath();return p;
    };
    const outer=path(new T.Shape(),line);
    for(const hole of holes)outer.holes.push(path(new T.Path(),hole));
    const g=new T.ShapeGeometry(outer);g.rotateX(-Math.PI/2);g.translate(0,y,0);
    const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.receiveShadow=true;group.add(mesh);return mesh;
  }
  function rim(group,name,mat,loops){
    const p=[],uv=[],ix=[];let length=0;const count=loops[0][0].length,wide=loops.length;
    for(let i=0;i<=count;i++){
      const k=i%count;
      if(i)length+=Math.hypot(...loops[0][0][k].map((v,j)=>v-loops[0][0][i-1][j]));
      for(const [line,y] of loops){const [x,z]=line[k];p.push(x,y,z);uv.push(length,y);}
      if(i)for(let j=1;j<wide;j++){const n=i*wide+j;ix.push(n-wide-1,n,n-1,n-wide-1,n-wide,n);}
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();
    const mesh=new T.Mesh(g,mat);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
  function plazaStone(){
    const mat=new T.MeshStandardMaterial({color:0x9e958a,roughness:.90,side:T.DoubleSide});
    const edgeProfile=[200,207,211,214,218,223,229,235,240,246,251,256,261,265,269,277]
      .map(z=>new T.Vector2(z,z<207.8?-131.06:B.front(z)));
    mat.onBeforeCompile=s=>{
      s.uniforms.yifuEdge={value:edgeProfile};
      s.vertexShader="varying vec2 artFloor;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nartFloor=position.xz;");
      s.fragmentShader="varying vec2 artFloor;uniform vec2 yifuEdge[16];\n"+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 p=artFloor;float aa=max(fwidth(p.x),fwidth(p.y));
        vec2 cell=p*vec2(1.93,3.07);cell.x+=.5*mod(floor(cell.y),2.);
        float seed=fract(sin(dot(floor(cell),vec2(31.35,24.63)))*4815.);
        vec2 edge=abs(fract(cell+.5)-.5)/vec2(1.93,3.07);
        float joint=(1.-smoothstep(.001,.007+aa*.6,min(edge.x,edge.y)))*(1.-smoothstep(.035,.13,aa));
        vec2 grid=abs(fract((p+vec2(.45,.38))/vec2(5.18,5.87)+.5)-.5)*vec2(5.18,5.87);
        float band=1.-smoothstep(.105,.12+aa,min(grid.x,grid.y));
        float sand=fract(sin(dot(floor(p*140.),vec2(14.11,39.47)))*5831.);
        float facade=yifuEdge[0].y;
        for(int i=1;i<16;i++)facade+=(yifuEdge[i].y-yifuEdge[i-1].y)*clamp((p.y-yifuEdge[i-1].x)/(yifuEdge[i].x-yifuEdge[i-1].x),0.,1.);
        float contact=.74+.26*smoothstep(-.9,3.6,p.x-facade);
        float col=length(vec2(p.x-facade,mod(p.y-239.93+1.67,3.34)-1.67));
        float porch=smoothstep(239.1,240.1,p.y)*(1.-smoothstep(249.4,250.3,p.y));
        contact*=1.-.21*porch*(1.-smoothstep(.20,.99,col));
        diffuseColor.rgb*=contact*mix(vec3(.96,.98,.99),vec3(.69,.54,.48),band)*(.90+.13*seed+.07*sand*(1.-smoothstep(.004,.026,aa)))*(1.-.47*joint);
      `);
    };
    return mat;
  }
  function waterMaterial(){
    const m=new T.MeshStandardMaterial({color:0x536d66,roughness:.31,metalness:.22,side:T.DoubleSide});
    const mirror={value:null},ready={value:0};m.userData.yifuMirror={mirror,ready};
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{poolMirror:mirror,poolReady:ready});
      s.vertexShader="varying vec3 poolPos;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\npoolPos=position;");
      s.fragmentShader="uniform samplerCube poolMirror;uniform float poolReady;varying vec3 poolPos;\n"+s.fragmentShader.replace("#include <output_fragment>",`
        vec2 p=poolPos.xz;
        vec3 ripple=normalize(vec3(.012*sin(p.x*8.+p.y*4.)+.006*sin(p.y*13.),1.,.010*cos(p.y*9.-p.x*3.2)));
        vec3 view=normalize(cameraPosition-poolPos);float fres=pow(1.-max(0.,view.y),2.);
        vec3 sky=textureCube(poolMirror,reflect(-view,ripple)).rgb;
        outgoingLight=mix(outgoingLight,mix(vec3(.064,.111,.091),sky*vec3(.86,.91,.86),.23+.58*fres),poolReady);
        #include <output_fragment>`);
    };
    return m;
  }
  function planting(group,materials,samples){
    const b=B.batch(group);
    let seed=53087;
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),rnd=(a,c)=>lerp(a,c,rng());
    const trunk=new T.MeshStandardMaterial({name:"梅树灰褐老枝",color:0xccb8ae,map:materials.bark.map,roughness:1});
    const twig=new T.MeshLambertMaterial({name:"梅树红褐花枝",color:0x664f46});
    const sprig=new T.CylinderGeometry(.62,1,1,9),tipWood=new T.CylinderGeometry(.085,1,1,7),up=new T.Vector3(0,1,0);
    const petal=new T.PlaneGeometry(1,1,2,2),verts=petal.attributes.position;
    for(let i=0;i<verts.count;i++)verts.setZ(i,.18*(verts.getX(i)**2+verts.getY(i)**2));
    petal.computeVertexNormals();
    const blossoms=[0xfff9f4,0xefced6].map(color=>new T.MeshLambertMaterial({name:"实拍取样梅花",color,
      map:samples.yifuFlower,emissive:0x5d4446,emissiveMap:samples.yifuFlower,alphaTest:.25,side:T.DoubleSide}));
    const buds=new T.MeshLambertMaterial({name:"梅枝花苞",color:0xc88994}),bud=new T.SphereGeometry(1,6,3);
    function shoot(from,to,width,mat,tip=false){
      const d=to.clone().sub(from),n=d.length(),q=new T.Quaternion().setFromUnitVectors(up,d.normalize());
      b.put(tip?tipWood:sprig,mat,from.clone().lerp(to,.5).toArray(),[width,n,width],q);
    }
    function offset(p,angle,r,y){
      return p.clone().add(new T.Vector3(Math.cos(angle)*r,y,Math.sin(angle)*r));
    }
    function plum(x,z,h,rad,turn){
      const base=new T.Vector3(x,.227,z),root=offset(base,turn,.12,h*.18);
      const leader=offset(root,turn+.53,.16,h*.18);
      shoot(base,root,h*.032,trunk);shoot(root,leader,h*.023,trunk);
      for(let j=0;j<6;j++){const a=j*tau/6+turn,t=offset(base,a,h*.09,.001);shoot(base.clone().addScaledVector(up,.12),t,h*.014,trunk);}
      for(let arm=0;arm<7;arm++){
        const a=turn+arm*tau/7+rnd(-.36,.36),crotch=root.clone().lerp(leader,rng()),fork=offset(crotch,a,rad*rnd(.13,.36),h*rnd(.10,.21));
        const elbow=offset(fork,a+rnd(-.51,.51),rad*rnd(.22,.39),h*rnd(.11,.25));
        shoot(crotch,fork,h*rnd(.015,.021),trunk);shoot(fork,elbow,h*.011,trunk);
        for(let k=0;k<6;k++){
          const angle=a+rnd(-1.42,1.42),from=fork.clone().lerp(elbow,rnd(.10,1.0));
          const knuckle=offset(from,angle,rad*rnd(.16,.31),h*rnd(.05,.18)),tip=offset(knuckle,angle+rnd(-.49,.49),rad*rnd(.18,.41),h*rnd(.06,.19));
          shoot(from,knuckle,h*.0064,trunk);shoot(knuckle,tip,h*.0049,twig,true);
          for(let j=0;j<7;j++){
            const e=knuckle.clone().lerp(tip,(j+rng())/7),az=angle+rnd(-1.58,1.58);
            const w=offset(e,az,rad*rnd(.105,.235),h*rnd(.042,.13));
            const mid=e.clone().lerp(w,.47);mid.x+=.037*Math.cos(az+.97);mid.z+=.040*Math.sin(az+.97);
            const narrow=h*rnd(.0015,.0024);
            shoot(e,mid,narrow,twig);shoot(mid,w,narrow*.70,twig,true);
            for(let n=0;n<8;n++){
              const at=(n+rng())/8,node=at<.47?e.clone().lerp(mid,at/.47):mid.clone().lerp(w,(at-.47)/.53);
              const side=rng()*tau,florets=rng()<.54?3:2;
              for(let f=0;f<florets;f++){
                const yaw=side+f*tau/florets+.24*rng(),u=offset(node,yaw,rnd(.019,.044),rnd(-.012,.034));
                const size=rnd(.044,.086)*Math.min(1,h/3.3);
                if(rng()<.13)b.put(bud,buds,u.toArray(),[size*.22,size*.30,size*.22]);
                else b.put(petal,blossoms[n%5===0?1:0],u.toArray(),[size,size,size],[rnd(-1.2,1.25),yaw,rng()*tau]);
              }
            }
          }
        }
      }
    }
    plum(-133.60,229.37,4.52,2.28,1.17);plum(-133.34,226.83,3.16,1.79,3.02);
    plum(-138.74,248.15,3.48,1.90,4.21);plum(-131.64,261.14,3.63,1.82,2.18);
    const hedge=new T.MeshStandardMaterial({name:"前场绿篱",color:0xbdc99b,map:samples.scienceHedge,roughness:.94,side:T.DoubleSide});
    const sprays=[samples.azaleaSpray,samples.azaleaLight].map(map=>new T.MeshLambertMaterial({
      name:"前场杜鹃花梢",map,color:0xdfbbc4,alphaTest:.38,side:T.DoubleSide
    }));
    const leaf=new T.IcosahedronGeometry(1,2);
    for(const [i,bed] of beds.entries()){
      const [x,z,r,l]=bed;
      // Trimmed outer rim with a lower bed of flowering azaleas in the centre.
      const hedgeEdge=capsule(bed,.13),hedgeIn=capsule(bed,.39),inner=surface(group,"逸夫前场绿篱顶",hedge,hedgeEdge,.485,[hedgeIn]);
      const uv=inner.geometry.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*2.4,uv.getY(j)*2.4);
      rim(group,"绿篱外侧叶面",hedge,[[hedgeEdge,.237],[hedgeEdge,.485]]);
      rim(group,"绿篱内侧叶面",hedge,[[hedgeIn,.255],[hedgeIn,.485]]);
      for(let j=0;j<Math.ceil(l*150);j++){
        const dz=rnd(-l+.38,l-.38),span=Math.sqrt(Math.max(0,(r-.38)**2-Math.max(0,Math.abs(dz)-(l-r))**2));
        const dx=rnd(-1,1)*span;
        if(i>0 && Math.abs(dz)<l-.81 && Math.abs(dx)<.20)continue;
        const size=rnd(.124,.243),crest=.075*Math.sin(dz*2.77+dx)+.075*(1-Math.abs(dx)/r);
        b.put(petal,sprays[j%4?0:1],[x+dx,.427+crest+rnd(-.038,.040),z+dz],[size*1.51,size,size],
          [rnd(-1.44,-.25),rnd(0,tau),rnd(-.46,.46)]);
      }
      const mats=[0xe0ddae,0xdaecc1,0xbccd99].map(color=>new T.MeshLambertMaterial({name:"逸夫楼前修剪灌木",color,map:samples.scienceHedge}));
      for(let k=0;k<Math.ceil(l*10);k++){
        const u=rnd(-l+.42,l-.42),span=Math.sqrt(Math.max(0,(r-.18)**2-Math.max(0,Math.abs(u)-(l-r))**2));
        const v=rnd(-.70,.70)*span;
        if(i>0 && Math.abs(v)<.53 && Math.abs(u)<l-.90)continue;
        const sz=rnd(.19,.32),ht=rnd(.12,.19);
        b.put(leaf,mats[k%3],[x+v,.25+ht*.44,z+u],[sz,ht,sz*rnd(.79,1.32)],[0,rng()*tau,.12*rng()]);
      }
    }
    b.flush();
  }
  function create(avenueX){
    const right=z=>avenueX(z)-8.82,sideX=z=>avenueX(z)-7.27;
    const onSide=(x,z)=>z>=188.9 && z<=end && x>=right(z)+.10 && x<avenueX(z)-4.94;
    const onApron=(x,z)=>z>=start && z<=end && x>=left(z)+(inGallery(z)?-3.51:.085) && x<=right(z)+.22;
    function canWalk(x,z){
      if(!onSide(x,z) && !onApron(x,z))return false;
      if((z>229 && z<257 && inside(x,z,pondLimit)) ||
         beds.some(([bx,bz,r,l])=>Math.hypot(x-bx,Math.max(0,Math.abs(z-bz)-(l-r)))<r+.18))return false;
      if([...streetTrees,[188.8],[198.4]].some(([v])=>Math.abs(z-v)<.80 && Math.abs(x-avenueX(v)+5.46)<.69))return false;
      if(inGallery(z) && columns.some(v=>[.02,-3.15].some(d=>Math.hypot(x-B.front(v)-d,z-v)<.43)))return false;
      if(Math.abs(z-B.stepZ)<B.stepWidth/2 && x<B.front(z)+.50)return false;
      if(Math.abs(z-B.stepZ)<B.stepWidth/2+.15 && Math.abs(z-B.stepZ)>B.stepWidth/2-.16 &&
         x<B.stepFaceAt(z)+B.steps*B.run+.12 && x>B.front(z)+.10)return false;
      return true;
    }
    function height(x,z){
      if(z<188.9 || z>end+.1)return null;
      if(z>=start && x>=left(z)-(inGallery(z)?3.55:0)-.15 && x<=avenueX(z)-4.7)return B.stairHeight(x,z)??level;
      if(x>=right(z)-.1 && x<=avenueX(z)-4.7)return level;
      return null;
    }
    function canCross(ox,oz,x,z){
      if(Math.min(oz,z)>B.stepZ+B.stepWidth/2+.6 || Math.max(oz,z)<B.stepZ-B.stepWidth/2-.6)return true;

      for(const edge of [-1,1].map(sign=>B.stepZ+sign*(B.stepWidth/2-.14))){
        if(oz!==z && (z-edge)*(oz-edge)<=0 && lerp(ox,x,(edge-oz)/(z-oz))<=B.stepFaceAt(edge)+B.steps*B.run+.12)return false;
      }
      return true;
    }
    function region(x,z){
      if(z<190 || !canWalk(x,z))return null;
      if(z<221)return "yifu-approach";
      if(z>=258)return "yifu-hall";
      return z>239.37 && x<-135.7?"yifu-gallery":"yifu-plum";
    }
    Object.assign(stops["yifu-approach"],{x:sideX(191.3),z:191.3,look:[-125.0,2.85,209.2]});
    Object.assign(stops["yifu-plum"],{x:-130.50,z:230.72,look:[B.front(235),4.56,235.24]});
    Object.assign(stops["yifu-gallery"],{x:B.front(246.05)-1.19,z:246.05,look:[B.front(241.0)+1.32,2.20,241.0]});
    Object.assign(stops["yifu-hall"],{x:B.stepFace+B.steps*B.run+.86,z:B.stepZ,look:[B.stepFace-.92,1.93,B.stepZ]});
    function build(group,m,crossSection,samples){
      const fore=plazaStone(),stone=new T.MeshStandardMaterial({color:0xadaca1,roughness:.84,side:T.DoubleSide});
      const soil=new T.MeshStandardMaterial({color:0x635942,roughness:1,side:T.DoubleSide});
      const lawn=new T.MeshStandardMaterial({color:0x92a067,map:samples.turf,roughness:1,side:T.DoubleSide});
      const allZ=[start,199.99,200.00,207.790,207.8,...Array.from({length:125},(_,i)=>207.9+i*.55).filter(z=>z<end),end];
      const outer=allZ.map(z=>[left(z),z]).concat(allZ.slice().reverse().map(z=>[right(z),z]));
      surface(group,"逸夫楼弧形前场铺装",fore,outer,level,[pondEdge,...beds.map(b=>capsule(b))]);
      const profile=z=>[[B.front(z)-3.55,level],[B.front(z)+.181,level]];profile.width=2;
      crossSection(group,fore,galleryStart,galleryEnd,.23,.78,profile).name="逸夫楼柱廊下铺装";
      function strip(name,mat,a,c,lo,hi,y){
        const profile=z=>[[lo(z),y],[hi(z),y]];profile.width=2;
        crossSection(group,mat,a,c,.33,.83,profile).name=name;
      }
      strip("理科楼南侧横向支路",m.asphalt,crossStart,crossEnd,()=>-174,z=>avenueX(z)-4.7,.038);
      strip("南侧路口抬升过街面",fore,crossStart,crossEnd,right,z=>avenueX(z)-4.70,level);
      strip("大学路东侧路口铺装",fore,crossStart,crossEnd,z=>avenueX(z)+4.7,z=>avenueX(z)+6.14,level);
      const b=B.batch(group),paint=new T.MeshStandardMaterial({name:"支路过街标线",color:0xd3d1c1,roughness:.95});
      for(let z=crossStart+.31;z<crossEnd;z+=.65)b.box(paint,sideX(z),level+.002,z,1.97,.004,.23);
      for(const bed of beds){
        rim(group,"逸夫前场花池压边",stone,[[capsule(bed),level],[capsule(bed),.247],[capsule(bed,.12),.247],[capsule(bed,.12),.213]]);
        surface(group,"逸夫楼前种植土",soil,capsule(bed,.118),.217);
      }
      const coping=expand(pond,pondCenter,.158);
      surface(group,"前场小池水面",waterMaterial(),pond,.078);
      rim(group,"小池弧形驳岸",stone,[[pond,.032],[pond,.216],[coping,.216],[coping,.186]]);
      surface(group,"前场池边草带",lawn,pondEdge,.188,[coping]);
      rim(group,"前场草边侧石",stone,[[pondEdge,level],[pondEdge,.210],[expand(pondEdge,pondCenter,-.07),.210]]);
      for(const [z] of streetTrees){
        const x=avenueX(z)-5.46,mat=soil;
        b.box(mat,x,.125,z,1.14,.013,1.46);
        for(const s of [-1,1]){
          b.box(stone,x+s*.606,.141,z,.075,.041,1.62);
          b.box(stone,x,.141,z+s*.766,1.28,.041,.075);
        }
      }
      b.flush();planting(group,m,samples);
    }
    return {end,crossStart,crossEnd,canWalk,canCross,height,region,build};
  }
  window.CampusYifuWalk={create,stops,roadsideTrees};
})();
