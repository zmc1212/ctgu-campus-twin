(() => {
  const T=window.THREE;
  const lobby={start:.045,end:11.48,left:-3.88,right:7.46,ceiling:2.62};
  const gallery={start:lobby.end,end:21.25,left:2.88,right:7.28,ceiling:2.42};
  const portal={center:5.16,half:1.16,head:2.28};
  const exhibitEntry={center:5.18,half:1.16,head:2.10};
  const exhibits=window.CampusBioHistoryExhibits.create(gallery.end,exhibitEntry);
  const pillar={x:5.61,z:.20,depth:.56,width:1.99};
  const stair={front:6.16,back:7.99,left:-3.49,right:1.68};
  const cases=[
    {x:14.55,z:gallery.right-.39,w:1.85,d:.58},
    {x:17.15,z:gallery.right-.39,w:1.85,d:.58},
    {x:19.07,z:gallery.left+.39,w:1.78,d:.59},
  ];

  function create(door,base) {
    const clearDoor=door.width/4-.10;
    const inRect=(u,v,r)=>u>=r.start && u<=r.end && v>=r.left && v<=r.right;
    const threshold=(u,v)=>u>=-.19 && u<.74 && Math.abs(v)<door.width/2+.25;
    const occupies=(u,v,x,z,w,d)=>Math.abs(u-x)<w/2+.12 && Math.abs(v-z)<d/2+.12;
    const point=(u,v)=>[door.x+u,door.z+v];
    const interior=(u,v)=>inRect(u,v,lobby) || inRect(u,v,gallery) || exhibits.contains(u,v);

    function contains(x,z) {
      const u=x-door.x,v=z-door.z;
      return threshold(u,v) || interior(u,v);
    }
    function height(x,z) {
      const u=x-door.x,v=z-door.z;
      return interior(u,v) ? base : null;
    }
    function canWalk(x,z) {
      const u=x-door.x,v=z-door.z;
      if (u<.74) return u>=-.19 && Math.abs(v)<clearDoor;
      if (u>=lobby.end-.36 && u<=lobby.end+.26) return Math.abs(v-portal.center)<portal.half-.13;
      if (Math.abs(u-gallery.end)<=.31 && v>=lobby.left && v<=lobby.right)
        return Math.abs(v-exhibitEntry.center)<exhibitEntry.half-.16;
      if (u>gallery.end || exhibits.contains(u,v)) return exhibits.canWalk(u,v);
      if (u>=gallery.start) {
        return v>gallery.left+.16 && v<gallery.right-.16 &&
          !cases.some(c=>occupies(u,v,c.x,c.z,c.w,c.d));
      }
      return v>lobby.left+.17 && v<lobby.right-.17 &&
        !occupies(u,v,pillar.x,pillar.z,pillar.depth,pillar.width) &&
        !occupies(u,v,(stair.front+stair.back)/2,(stair.left+stair.right)/2,stair.back-stair.front,stair.right-stair.left) &&
        !occupies(u,v,10.84,-2.0,.64,.91) &&
        !occupies(u,v,9.89,2.7,.54,1.42);
    }
    function region(x,z) {
      const u=x-door.x,v=z-door.z;
      if (u<.74) return "bio-entry";
      if (exhibits.contains(u,v)) return exhibits.region(v);
      return u<gallery.start ? "bio-museum-lobby" : "bio-museum-gallery";
    }
    function stop(place,hint,u,v,lookU,lookY,lookV) {
      const [x,z]=point(u,v);
      return {place,hint,x,z,section:"river",look:[door.x+lookU,base+lookY,door.z+lookV]};
    }

    const stops={
      "bio-museum-lobby":stop("生材楼 · 校史馆序厅","绕过「求索 1923」立柱右侧，穿过亮框门洞进入第一段展廊",
        1.46,.16,8.31,1.32,.84),
      "bio-museum-gallery":stop("生材楼 · 校史馆第一展廊","沿展墙向前，经通道进入长江水电工程展区",
        11.91,5.11,18.28,1.16,4.78),
      ...exhibits.stops(stop),
    };
    const clearance=exhibits.galleryClearance;
    const galleryClearance={x0:door.x+clearance.start,x1:door.x+clearance.end,
      z0:door.z+clearance.left,z1:door.z+clearance.right,top:base+clearance.ceiling};
    return {contains,height,canWalk,region,stops,galleryClearance,pavingCut:exhibits.cut.map(([u,v])=>point(u,v)),
      frontage:[door.z+lobby.left,door.z+lobby.right],
      build:(parent,requestRender)=>build(parent,door,base,requestRender)};
  }

  function* build(parent,door,base,requestRender) {
    const group=new T.Group();
    group.name="生材楼校史馆 · 序厅与第一展廊";
    group.position.set(door.x,base,door.z);
    parent.add(group);
    const {box,rod,flush}=window.CampusYifuBuilding.batch(group);
    const mat=(name,color,options={})=>new T.MeshStandardMaterial({name,color,roughness:.79,...options});
    const white=mat("序厅白色吊顶与柱面",0xece8e0,{roughness:.68,side:T.DoubleSide});
    const plaster=mat("首段展廊米灰墙面",0xc9c3b8);
    const wallWood=mat("序厅暖灰浅木装饰墙",0xaf9678);
    const slatWood=[0x7e6148,0x9f8263,0x8d6e53].map(c=>mat("序厅吸声木格栅",c));
    const metallic=mat("展厅银色窄边金属",0xa9afa9,{metalness:.53,roughness:.42});
    const rubber=mat("校史馆深灰踢脚",0x333b44,{roughness:.56});
    const black=mat("展廊黑色顶栅",0x1d252b);
    const darkSoffit=mat("木格栅上方暗槽",0x37332e,{side:T.DoubleSide});
    const windowFrame=mat("序厅落地窗深色窗梃",0x424747,{metalness:.25,roughness:.52});
    const cyan=mat("展廊蓝色导入墙",0x145178,{roughness:.47});
    const blue=mat("序厅深蓝色楼梯侧板",0x1e3e6b,{roughness:.48,metalness:.16});
    const blueTrim=mat("蓝楼梯铝板分缝",0x172f53,{roughness:.55});
    const stone=mat("蓝楼梯灰色踏面",0x53575b,{roughness:.67});
    const glass=mat("展柜与梯边低铁玻璃",0xb8dcdd,{transparent:true,opacity:.19,roughness:.12,depthWrite:false});
    const lamp=new T.MeshBasicMaterial({name:"校史馆暖白线型灯",color:0xffeed2,toneMapped:false});
    const coldLamp=new T.MeshBasicMaterial({name:"蓝色导入墙内嵌线型灯",color:0xb8f4ff,toneMapped:false});
    const wood=mat("玻璃展柜橡木底座",0x8c6445,{roughness:.53});
    const page=mat("纸质档案",0xe5d6b6);
    const floor=mat("校史馆深灰水磨石",0x696561,{roughness:.32,envMapIntensity:.31,side:T.DoubleSide});
    floor.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 museumPaving;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nmuseumPaving=position.xz;");
      shader.fragmentShader="varying vec2 museumPaving;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 grid=museumPaving*vec2(1.03,1.23);
        vec2 joints=abs(fract(grid+.5)-.5);
        float seam=smoothstep(.002,.007+length(fwidth(grid))*.34,min(joints.x,joints.y));
        float block=fract(sin(dot(floor(grid+.5),vec2(42.13,13.22)))*14769.13);
        float chip=fract(sin(dot(floor(museumPaving*157.),vec2(52.19,66.71)))*17323.15);
        float swirl=sin(museumPaving.x*5.17+sin(museumPaving.y*3.7))+sin(museumPaving.y*9.2+museumPaving.x*2.1);
        diffuseColor.rgb*=(.94+block*.105+(chip-.5)*.18+swirl*.037)*(.85+.15*seam);
      `);
    };
    floor.customProgramCacheKey=()=>"ctgu-museum-terrazzo";

    function mesh(name,geometry,material,shadow=false) {
      const item=new T.Mesh(geometry,material);
      item.name=name;item.receiveShadow=true;item.castShadow=shadow;group.add(item);
      return item;
    }
    function rect(path,x0,x1,z0,z1) {
      path.moveTo(x0,-z0);path.lineTo(x1,-z0);path.lineTo(x1,-z1);path.lineTo(x0,-z1);path.closePath();
      return path;
    }
    function horizontal(name,shape,y,material) {
      const g=new T.ShapeGeometry(shape,32);g.rotateX(-Math.PI/2);g.translate(0,y,0);
      return mesh(name,g,material);
    }
    function deck(name,r) {
      horizontal(name,rect(new T.Shape(),r.start,r.end,r.left,r.right),0,floor);
      box(rubber,(r.start+r.end)/2,-.074,(r.left+r.right)/2,r.end-r.start,.142,r.right-r.left);
    }
    function wallX(mat,x,z0,z1,h,y=0,w=.13) {
      box(mat,x,y+h/2,(z0+z1)/2,w,h,z1-z0);
    }
    function wallZ(mat,z,x0,x1,h,y=0,d=.13) {
      box(mat,(x0+x1)/2,y+h/2,z,x1-x0,h,d);
    }
    function texture(w,h,paint,cutout=false) {
      const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
      paint(canvas.getContext("2d"),w,h);
      const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;tex.anisotropy=8;
      return new T.MeshBasicMaterial({map:tex,toneMapped:false,...(cutout?{alphaTest:.29,side:T.DoubleSide}:{})});
    }
    const archiveReady = Promise.allSettled([
      window.loadCampusAsset("data/bio-history-photos.js?v=7c77c211"),
      window.loadCampusAsset("data/bio-relief-imagery.js?v=963a1485"),
    ]);
    const repaintQueue=[];
    function repaintArchive() {
      const end=performance.now()+6;
      do repaintQueue.shift()();
      while(repaintQueue.length && performance.now()<end);
      requestRender(false);
      if(repaintQueue.length)requestAnimationFrame(repaintArchive);
    }
    function photoTexture(w,h,paint) {
      const material = texture(w,h,paint);
      archiveReady.then(() => {
        if(!repaintQueue.length)requestAnimationFrame(repaintArchive);
        repaintQueue.push(()=>{
          const ctx = material.map.image.getContext("2d");
          ctx.clearRect(0,0,w,h);
          paint(ctx,w,h);
          material.map.needsUpdate = true;
        });
      });
      return material;
    }
    const font='"Microsoft YaHei", "Noto Sans SC", sans-serif';
    function text(ctx,value,x,y,size,color,weight=500,align="left") {
      ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillStyle=color;ctx.font=weight+" "+size+"px "+font;
      ctx.fillText(value,x,y);
    }
    function vertical(ctx,value,x,y,step,size,color,weight=600) {
      Array.from(value).forEach((c,i)=>text(ctx,c,x,y+i*step,size,color,weight,"center"));
    }
    function display(name,finish,x,y,z,w,h,rot=0) {
      const plane=mesh(name,new T.PlaneGeometry(w,h),finish);
      plane.position.set(x,y,z);plane.rotation.y=rot;
      return plane;
    }
    function point(x,y,z,intensity,color,range) {
      const light=new T.PointLight(color,intensity,range,1.5);
      light.position.set(x,y,z);group.add(light);
    }

    deck("生材楼校史馆序厅地坪",lobby);
    deck("生材楼校史馆第一展廊地坪",gallery);
    wallZ(plaster,lobby.left-.033,.03,.74,lobby.ceiling);
    wallZ(wallWood,lobby.left-.033,8.31,lobby.end,lobby.ceiling);
    const sideGlass=glass.clone();sideGlass.opacity=.26;
    for(let i=0;i<8;i++) {
      const x=.74+i*.947;
      box(sideGlass,x+.474,1.312,lobby.left-.017,.919,2.51,.041);
      box(windowFrame,x,1.322,lobby.left+.013,.045,2.58,.081);
    }
    for(const y of [.065,1.52,2.59])box(windowFrame,4.527,y,lobby.left+.015,7.574,.044,.084);
    box(windowFrame,8.316,1.322,lobby.left+.015,.046,2.58,.081);
    wallZ(wallWood,lobby.right+.035,.03,lobby.end,lobby.ceiling);
    wallZ(rubber,lobby.left+.045,.12,lobby.end,.095,0,.042);
    wallZ(rubber,lobby.right-.045,.12,lobby.end,.095,0,.042);
    wallX(wallWood,lobby.end+.026,lobby.left,portal.center-portal.half,lobby.ceiling);
    wallX(wallWood,lobby.end+.026,portal.center+portal.half,lobby.right,lobby.ceiling);
    wallX(wallWood,lobby.end+.026,portal.center-portal.half,portal.center+portal.half,lobby.ceiling-portal.head,portal.head);
    wallX(rubber,lobby.end-.047,lobby.left,portal.center-portal.half,.093,0,.037);
    wallZ(plaster,gallery.left-.054,gallery.start,gallery.end,gallery.ceiling);
    wallZ(plaster,gallery.right+.053,gallery.start,gallery.end,gallery.ceiling);
    const entryLeft=exhibitEntry.center-exhibitEntry.half,entryRight=exhibitEntry.center+exhibitEntry.half;
    wallX(plaster,gallery.end+.045,gallery.left,entryLeft,gallery.ceiling);
    wallX(plaster,gallery.end+.045,entryRight,gallery.right,gallery.ceiling);
    wallX(plaster,gallery.end+.045,entryLeft,entryRight,gallery.ceiling-exhibitEntry.head,exhibitEntry.head);
    for (const v of [entryLeft,entryRight]) box(cyan,gallery.end-.007,exhibitEntry.head/2,v,.152,exhibitEntry.head,.045);
    box(cyan,gallery.end-.007,exhibitEntry.head-.016,exhibitEntry.center,.152,.038,exhibitEntry.half*2);
    box(lamp,gallery.end-.079,exhibitEntry.head-.042,exhibitEntry.center,.011,.012,exhibitEntry.half*2-.09);
    wallZ(rubber,gallery.left+.018,gallery.start,gallery.end,.080,0,.031);
    wallZ(rubber,gallery.right-.018,gallery.start,gallery.end,.080,0,.031);
    box(black,(gallery.start+gallery.end)/2,gallery.ceiling+.04,(gallery.left+gallery.right)/2,gallery.end-gallery.start,.11,gallery.right-gallery.left);

    yield;
    // White curved soffit and the suspended timber baffles over the atrium.
    const soffit=rect(new T.Shape(),lobby.start,lobby.end,lobby.left,lobby.right);
    const wells=[
      {x:3.07,z:-1.36,rx:2.91,rz:2.19},
      {x:7.35,z:4.81,rx:3.86,rz:2.30},
    ];
    for(const w of wells) {
      const cut=new T.Path();
      cut.absellipse(w.x,-w.z,w.rx,w.rz,0,Math.PI*2,true);
      soffit.holes.push(cut);
      const backing=new T.Shape();
      backing.absellipse(w.x,-w.z,w.rx,w.rz,0,Math.PI*2);
      horizontal("序厅木格栅暗底",backing,lobby.ceiling+.093,darkSoffit);
      for(let z=w.z-w.rz+.068,i=0;z<w.z+w.rz;z+=.136,i++) {
        const half=w.rx*Math.sqrt(1-((z-w.z)/w.rz)**2);
        box(slatWood[i%3],w.x,lobby.ceiling+.046,z,half*2,.075,.078);
        if(i%8===4 && half>.68) box(lamp,w.x+.24,lobby.ceiling+.006,z,.115,.009,.049);
      }
      const curve=new T.EllipseCurve(w.x,w.z,w.rx,w.rz,0,Math.PI*2);
      const ring=curve.getPoints(92);
      for(let i=1;i<ring.length;i++) rod(white,[ring[i-1].x,lobby.ceiling-.008,ring[i-1].y],[ring[i].x,lobby.ceiling-.008,ring[i].y],.044);
    }
    horizontal("校史馆弧形白色吊顶",soffit,lobby.ceiling,white);
    for(const [x,z] of [[1.24,1.65],[3.89,1.26],[5.46,3.10],[8.36,.61],[10.30,2.65],[10.92,5.16]])
      box(lamp,x,lobby.ceiling-.009,z,.086,.013,.086);

    // Staggered vertical lighting on the timber wall behind the column and staircase.
    for(let i=0;i<47;i++){
      const z=lobby.left+.21+i*.155;
      if(z>portal.center-portal.half-.34 && z<portal.center+portal.half+.25)continue;
      const len=.25+.94*(.5+.5*Math.sin(i*2.389));
      const mid=i%4===0?.62:i%3===0?1.44:2.51-len/2;
      box(lamp,lobby.end-.043,mid,z,.009,len,.017);
      box(slatWood[0],lobby.end-.039,1.30,z+.067,.012,2.56,.006);
    }
    for(let i=0;i<23;i++) {
      const x=8.39+i*.135,len=.22+.58*(.5+.5*Math.sin(i*2.12));
      box(lamp,x,2.5-len/2,lobby.left+.042,.015,len,.009);
    }
    const welcome=texture(700,268,ctx=>{
      text(ctx,"三峡大学欢迎您",350,153,67,"#285642",720,"center");
      text(ctx,"WELCOME TO CHINA THREE GORGES UNIVERSITY",350,213,18,"#2b5a43",620,"center");
      ctx.strokeStyle="#285642";ctx.lineWidth=6;ctx.beginPath();ctx.arc(350,55,43,0,Math.PI*2);ctx.stroke();
      text(ctx,"求索",350,57,28,"#285642",760,"center");
    },true);
    display("序厅欢迎标识",welcome,lobby.end-.052,1.79,3.03,1.81,.70,-Math.PI/2);

    // Two blue flights with a short middle landing, and the original glass guard at the foot.
    const flightStart=[stair.left,-.86],steps=[8,8],run=.256,rise=.106;
    const heights=[0,steps[0]*rise], stairWidth=stair.back-stair.front;
    function fascia(a,b,ay,by) {
      const path=new T.Shape();
      path.moveTo(-a,ay);path.lineTo(-b,by);path.lineTo(-b,by+.97);path.lineTo(-a,ay+.97);path.closePath();
      const g=new T.ExtrudeGeometry(path,{depth:.062,bevelEnabled:false,steps:1});
      g.rotateY(Math.PI/2);g.translate(stair.front-.072,0,0);
      mesh("序厅蓝色折跑楼梯",g,blue,true);
      for(let i=0;i<6;i++){
        const t=(i+.5)/6,z=T.MathUtils.lerp(a,b,t),y=T.MathUtils.lerp(ay,by,t);
        box(blueTrim,stair.front-.076,y+.488,z,.009,.953,.005);
      }
    }
    for(let f=0;f<flightStart.length;f++){
      const start=flightStart[f], finish=start+steps[f]*run;
      for(let i=0;i<steps[f];i++) {
        const z=start+(i+.5)*run,y=heights[f]+(i+1)*rise;
        box(stone,(stair.front+stair.back)/2,y-.095,z,stairWidth,.19,run+.006);
        box(metallic,(stair.front+stair.back)/2,y-.008,z-run/2+.019,stairWidth-.06,.012,.028);
      }
      fascia(start+.64,finish,Math.max(0,heights[f]+.64/run*rise-.48),heights[f]+steps[f]*rise-.48);
      if(f===0) {
        const z0=finish,z1=flightStart[1],y=heights[1];
        box(stone,(stair.front+stair.back)/2,y-.096,(z0+z1)/2,stairWidth,.192,z1-z0+.02);
        fascia(z0,z1,y-.48,y-.48);
      }
    }
    const top=steps.reduce((a,b)=>a+b,0)*rise;
    box(stone,7.55,top-.079,1.44,2.78,.158,.54);
    box(white,8.51,top-.136,1.44,1.06,.17,.54);
    fascia(1.188,1.71,top-.48,top-.48);
    box(white,10.13,top-.092,1.38,2.72,.19,1.21);
    rod(metallic,[8.96,top+.48,1.989],[11.44,top+.48,1.989],.022);
    for(const x of [9.0,9.69,10.48,11.42])rod(metallic,[x,top,1.989],[x,top+.48,1.989],.017);
    for(const x of [stair.front+.025,stair.back-.025]){
      rod(metallic,[x,.56,stair.left],[x,.92,stair.left+.87],.019);
      for(const [z,y] of [[stair.left,.56],[stair.left+.87,.92]])rod(metallic,[x,y-.54,z],[x,y,z],.019);
      const points=[x,.035,stair.left,x,.56,stair.left,x,.92,stair.left+.87,x,.035,stair.left,
        x,.92,stair.left+.87,x,.375,stair.left+.87];
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(points,3));g.computeVertexNormals();
      const pane=glass.clone();pane.side=T.DoubleSide;mesh("蓝楼梯下口玻璃护栏",g,pane);
    }
    for(let i=0;i<13;i++){
      const z=-1.75+i*.228,y=.44+i*.075;
      box(lamp,stair.front+.134,y,z,.097,.014,.036);
    }
    box(white,9.19,2.27,1.47,.16,1.07,.71);
    box(metallic,8.14,top+.47,1.72,1.09,.031,.047);

    yield;
    // The left leaf is a cutout sign and the right leaf is the tall, solid wayfinding pillar.
    const left=pillar.z-pillar.width/2, right=pillar.z+pillar.width/2, foot=pillar.x;
    const face=foot-pillar.depth/2-.008, cutEnd=left+1.04;
    box(white,foot,.099,pillar.z,pillar.depth+.027,.19,pillar.width);
    box(rubber,foot,.019,pillar.z,pillar.depth+.034,.038,pillar.width+.012);
    box(white,foot,1.406,(cutEnd+right)/2,pillar.depth,2.472,right-cutEnd);
    for(const z of [left+.014,cutEnd-.014])box(white,face+.029,1.411,z,.083,2.45,.031);
    for(const y of [.19,.37,.83,1.31,1.79,2.41,2.63])box(white,face+.025,y,(left+cutEnd)/2,.085,.016,1.04);
    for(const z of [left+.492,left+.761])box(white,face+.031,1.095,z,.084,1.45,.013);
    const cut=texture(460,1100,ctx=>{
      text(ctx,"QIUSUO",230,48,85,"#ffffff",850,"center");
      text(ctx,"求",230,210,323,"#ffffff",850,"center");
      text(ctx,"索",113,405,194,"#ffffff",850,"center");
      ctx.save();ctx.translate(118,773);ctx.rotate(-Math.PI/2);
      text(ctx,"1923",0,0,167,"#ffffff",850,"center");ctx.restore();
      vertical(ctx,"面向全国走向世界",275,631,46,46,"#ffffff",760);
      vertical(ctx,"立足宜昌融入三峡服务湖北",389,414,48,49,"#ffffff",760);
      text(ctx,"Pursue and Persevere",230,1034,36,"#ffffff",800,"center");
    },true);
    display("校史馆求索1923立柱镂空字",cut,face-.003,1.407,(left+cutEnd)/2,1.01,2.43,-Math.PI/2);
    const title=texture(465,1200,ctx=>{
      vertical(ctx,"三峡大学校史馆",166,139,133,129,"#43638e",680);
      ctx.save();ctx.translate(350,111);ctx.rotate(Math.PI/2);
      text(ctx,"Museum of China Three Gorges University",0,0,39,"#43638e",690);ctx.restore();
      ctx.fillStyle="#43638e";ctx.beginPath();ctx.moveTo(305,962);ctx.lineTo(421,1039);ctx.lineTo(305,1117);ctx.closePath();ctx.fill();
    },true);
    display("三峡大学校史馆竖排导向",title,face-.009,1.377,(cutEnd+right)/2,.91,2.39,-Math.PI/2);

    // Right-hand museum entrance, set into the timber wall with layered light reveals.
    for(let i=0;i<3;i++){
      const w=portal.half+.086+i*.079,h=portal.head+.055+i*.071,x=lobby.end-.067-i*.006;
      for(const side of [-1,1]) box(i===0?metallic:lamp,x,h/2,portal.center+side*w,.036,h,.028);
      box(i===0?metallic:lamp,x,h,portal.center,.037,.028,w*2+.031);
    }
    for(const z of [portal.center-portal.half-.08,portal.center+portal.half+.081]){
      for(let i=0;i<31;i++)for(let k=0;k<3;k++)
        box(slatWood[(i+k)%3],gallery.start+.106+k*.097+(i%2?.024:0),.044+i*.075,z,.088,.065,.213);
    }
    const thresholdMat=mat("展廊门槛深色压条",0x4b565e,{metalness:.23,roughness:.54});
    box(thresholdMat,gallery.start,.001,portal.center,.062,.004,2.26);

    const blueArtwork=texture(1200,880,(ctx,w,h)=>{
      const fill=ctx.createLinearGradient(0,h,w,0);
      fill.addColorStop(0,"#153959");fill.addColorStop(.43,"#0b6799");fill.addColorStop(1,"#268ab2");
      ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#10759e";ctx.beginPath();ctx.moveTo(5,h);ctx.lineTo(511,52);ctx.lineTo(641,52);
      ctx.lineTo(513,h);ctx.closePath();ctx.fill();
      ctx.fillStyle="#174775";ctx.beginPath();ctx.moveTo(807,0);ctx.lineTo(1200,0);ctx.lineTo(1200,880);
      ctx.lineTo(831,771);ctx.lineTo(618,458);ctx.closePath();ctx.fill();
      for(let i=0;i<33;i++){
        ctx.strokeStyle=i%5===0?"#8ed9e2":"#3e9abc";
        ctx.lineWidth=i%5===0?2.1:1;
        ctx.beginPath();ctx.moveTo(76+i*19,785);ctx.quadraticCurveTo(440+i*17,698,973+i*4,390+i*8);ctx.stroke();
      }
      text(ctx,"求索",699,201,141,"#edf7fb",740,"center");
      text(ctx,"攀登者之歌",704,333,81,"#edf7fb",650,"center");
      text(ctx,"三峡大学校史展",710,407,31,"#c5e3ee",580,"center");
    });
    box(cyan,13.35,1.18,gallery.left+.096,3.62,2.34,.18);
    display("第一展廊蓝色导入墙",blueArtwork,13.35,1.18,gallery.left+.19,3.62,2.34);
    for(let i=0;i<3;i++){
      const z=gallery.left+.218,u=i*.127;
      const curve=new T.CatmullRomCurve3([
        [11.82+u,.146,z],[11.90+u,1.12,z],[12.18+u,1.94-i*.11,z],
        [12.58+u,2.01-i*.11,z],[12.91+u,1.44-i*.11,z],[13.21+u,.56,z],[13.55+u,.146,z],
      ].map(p=>new T.Vector3(...p)));
      mesh("蓝色导入墙弧光灯带",new T.TubeGeometry(curve,32,.012,7,false),coldLamp);
    }
    for(let i=0,z=gallery.left+.04;z<gallery.right;z+=.105,i++){
      const len=gallery.end-gallery.start;
      box(black,(gallery.start+gallery.end)/2,gallery.ceiling-.045,z,len,.086,.046);
      if(i%11===3) for(const x of [12.45,15.08,17.91,19.88])
        box(lamp,x,gallery.ceiling-.101,z,.126,.025,.042);
    }

    const whiteCase=mat("校史馆展柜暖白内衬",0xeae3d5,{roughness:.49});
    const papers=[
      {x:-.49,z:-.07,w:.30,d:.25,yaw:.13},{x:-.13,z:.04,w:.25,d:.24,yaw:-.12},
      {x:.25,z:-.044,w:.33,d:.216,yaw:.081},{x:.59,z:.062,w:.23,d:.18,yaw:.13},
    ];
    function archiveCase(c) {
      box(wood,c.x,.284,c.z,c.w,.563,c.d-.04);
      box(whiteCase,c.x,.576,c.z,c.w-.035,.046,c.d);
      box(glass,c.x,.752,c.z,c.w,.011,c.d);
      for(const x of [c.x-c.w/2,c.x+c.w/2])box(glass,x,.672,c.z,.010,.158,c.d);
      for(const z of [c.z-c.d/2,c.z+c.d/2])box(glass,c.x,.672,z,c.w,.160,.011);
      box(lamp,c.x,.606,c.z-.217,c.w-.18,.011,.026);
      for(const p of papers) {
        box(page,c.x+p.x,.612,c.z+p.z,p.w,.011,p.d,p.yaw);
        box(wood,c.x+p.x,.619,c.z+p.z+.028,p.w*.83,.004,.021,p.yaw);
      }
    }
    cases.forEach(archiveCase);

    // Dated captions accompany school archive photographs in the opening exhibition.
    yield;
    const archiveCanvases=new Map();
    function drawPhoto(ctx,index,x,y,w,h,cover=false) {
      const photo=window.CampusBioHistoryPhotos?.[index];
      if(!photo)return "";
      let canvas=archiveCanvases.get(index);
      if (!canvas) {
        canvas=document.createElement("canvas");canvas.width=photo.w;canvas.height=photo.h;
        const dest=canvas.getContext("2d"),source=atob(photo.gray),pixels=dest.createImageData(photo.w,photo.h);
        for(let i=0;i<source.length;i++) {
          const gray=source.charCodeAt(i),k=i*4;
          pixels.data[k]=Math.min(255,gray+7);pixels.data[k+1]=gray;
          pixels.data[k+2]=Math.max(0,gray-10);pixels.data[k+3]=255;
        }
        dest.putImageData(pixels,0,0);
        archiveCanvases.set(index,canvas);
      }
      const scale=cover ? Math.max(w/photo.w,h/photo.h) : 0;
      const sw=cover ? w/scale : photo.w,sh=cover ? h/scale : photo.h;
      ctx.drawImage(canvas,(photo.w-sw)/2,(photo.h-sh)/2,sw,sh,x,y,w,h);
      return photo.caption;
    }
    function printPhoto(ctx,index,x,y,w,h) {
      const caption=drawPhoto(ctx,index,x,y,w,h);
      if(!caption)return;
      ctx.strokeStyle="#65594f";ctx.lineWidth=4;ctx.strokeRect(x,y,w,h);
      text(ctx,caption,x,y+h+27,23,"#493e34",520);
    }
    function archiveWall(year,heading,summary,photos,color) {
      return photoTexture(1040,850,(ctx,w,h)=>{
        ctx.fillStyle="#e0d8c9";ctx.fillRect(0,0,w,h);
        ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(w,0);ctx.lineTo(w,166);
        ctx.lineTo(655,220);ctx.lineTo(0,174);ctx.closePath();ctx.fill();
        text(ctx,year,51,75,112,"#fff6e5",740);
        text(ctx,heading,52,257,61,"#272524",740);
        summary.forEach((line,i)=>text(ctx,line,56,339+i*40,29,"#4b4540"));
        photos.forEach((n,i)=>printPhoto(ctx,n,57+i*466,446,433,272));
        ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(55,784);ctx.lineTo(w-55,784);ctx.stroke();
        text(ctx,"三峡大学校史资料",56,814,22,"#665b50");
      });
    }
    const labels=[
      [14.48,"1923","办学发端",["学校办学源头可追溯至安徽安庆的","中国博医会医药技士专门学校。"],[2,3],"#836e62"],
      [17.12,"1978","水电兴学",["葛洲坝水电工程学院在宜昌创办，","学校由此开启本科教育。"],[0,1],"#82605b"],
      [19.76,"2000","合流成校",["湖北三峡学院与武汉水利电力大学（宜昌）","合并组建三峡大学。"],[3,2],"#526778"],
    ];
    for(const [x,year,heading,summary,photos,color] of labels) {
      box(wallWood,x,1.479,gallery.right-.095,2.48,1.74,.110);
      display("校史展墙 · "+heading,archiveWall(year,heading,summary,photos,color),x,1.479,gallery.right-.154,2.42,1.682,Math.PI);
    }
    const photoWall=photoTexture(1250,680,ctx=>{
      ctx.fillStyle="#cbbf9e";ctx.fillRect(0,0,1250,680);
      ctx.fillStyle="#ddd2b8";ctx.beginPath();ctx.moveTo(12,81);ctx.lineTo(1140,22);ctx.lineTo(1117,641);ctx.lineTo(73,643);ctx.closePath();ctx.fill();
      text(ctx,"校园印记",69,88,64,"#3c342d",690);
      text(ctx,"三峡大学校友档案照片",72,157,31,"#5c5144");
      for(let i=0;i<3;i++)printPhoto(ctx,i,72+i*387,205,355,260);
    });
    box(wallWood,17.95,1.493,gallery.left+.083,5.08,1.56,.13);
    display("首段展廊校园印记照片墙",photoWall,17.95,1.493,gallery.left+.151,5.02,1.50);
    wallZ(wood,gallery.left+.047,15.33,15.52,2.38);
    wallZ(wood,gallery.left+.047,20.45,20.65,2.38);
    const endTitle=texture(850,90,ctx=>{
      ctx.fillStyle="#29445c";ctx.fillRect(0,0,850,90);
      text(ctx,"水电工程展区",425,45,51,"#edf3f5",640,"center");
    });
    display("第一展廊通往水电展区导向",endTitle,gallery.end-.024,2.268,exhibitEntry.center,2.32,.246,-Math.PI/2);

    const brass=mat("序厅展架黄铜",0x9d774f,{metalness:.36,roughness:.49});
    for(let i=0;i<3;i++){
      const z=2.22+i*.47,x=9.86;
      for(const e of [-1,1])rod(brass,[x-.21,.008,z+e*.18],[x+.116,.877,z+e*.118],.015);
      rod(brass,[x+.37,.008,z],[x+.124,.79,z],.016);
      box(wood,x-.033,.53,z,.35,.023,.413);
      box(whiteCase,x-.029,.681,z,.029,.372,.382,0,-.28);
      const card=photoTexture(340,310,(ctx,w,h)=>{
        ctx.fillStyle="#e7e0d2";ctx.fillRect(0,0,w,h);
        printPhoto(ctx,i,20,36,299,188);
      });
      const stand=display("序厅历史照展架",card,x-.055,.681,z,.34,.338,-Math.PI/2);
      stand.rotateX(-.28);
    }
    const drum=new T.CylinderGeometry(.36,.36,.19,40);
    const drumHead=mesh("序厅老鼓",drum,wood,true);
    drumHead.rotation.z=Math.PI/2;drumHead.position.set(10.86,.56,-2.0);
    box(rubber,10.86,.116,-2.0,.58,.23,.77);
    for(const z of [-2.30,-1.70])box(wood,10.86,.255,z,.32,.42,.077);
    point(3.95,2.28,.52,1.18,0xffe8c5,7.4);
    point(9.14,2.28,3.58,1.36,0xffead2,6.8);
    point(14.77,2.11,6.44,1.64,0xffefdf,5.9);
    point(18.94,2.16,5.71,1.42,0xfff4e6,5.6);
    yield;
    yield* exhibits.build({box,rod,mesh,deck,horizontal,wallX,wallZ,display,point,texture,photoTexture,text,drawPhoto,mat,lamp,coldLamp,glass,rubber});
    yield;
    flush();
  }

  window.CampusBioHistoryMuseum={create};
})();

