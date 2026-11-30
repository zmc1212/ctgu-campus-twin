(() => {
  const T=window.THREE;

  function create(photos) {
    const room={start:19.74,end:30.19,left:-19.13,right:photos.left,ceiling:2.61};
    const doorway={x:(photos.start+photos.end)/2+.11,z:photos.left,y:1.164,radius:1.104,jamb:.34};
    doorway.half=Math.sqrt(doorway.radius**2-(doorway.y-doorway.jamb)**2);
    doorway.clearHalf=doorway.half-.14;
    const reliefX=25.30;
    const fixtures=[
      {x:21.20,z:-15.92,w:1.07,d:.81},
      {x:21.01,z:-17.26,w:1.31,d:.71},
    ];

    function canWalk(u,v) {
      const rear=v-room.left,side=Math.min(u-room.start,room.end-u),curve=.93;
      return rear>.39 && side>.23 && v<room.right-.17 &&
        Math.hypot(Math.max(0,curve-side),Math.max(0,curve-rear))<curve-.19 &&
        !fixtures.some(c=>Math.abs(u-c.x)<c.w/2+.15 && Math.abs(v-c.z)<c.d/2+.15);
    }

    function stop(at) {
      return at("生材楼 · 大国重器浮雕展厅","看正面的铜色浮雕，沿右侧「服务地方」展墙穿过宽门，进入民俗展廊",
        reliefX,-15.43,reliefX,1.35,-18.91);
    }

    function build(kit,pale,exit) {
      const {box,deck,mat,wallX,wallZ}=kit;
      const blue=mat("浮雕厅浅蓝墙面",0x79a7b3,{side:T.DoubleSide});
      const fascia=mat("浮雕厅深灰导向带",0x363a35,{side:T.DoubleSide});
      const white=mat("浮雕厅暖白吊顶",0xefeee9,{side:T.DoubleSide});
      const dark=mat("浮雕厅深色展框",0x313136,{roughness:.57,side:T.DoubleSide});
      const {start,end,left,right,ceiling}=room;
      deck("生材楼校史馆浮雕展厅地坪",room);
      wallX(blue,start-.035,left,right,ceiling);
      wallX(blue,end+.035,left,right,ceiling);
      wallZ(blue,left-.050,start,exit.from,ceiling);
      wallZ(blue,left-.050,exit.to,end,ceiling);
      wallZ(blue,left-.050,exit.from,exit.to,ceiling-exit.head,exit.head);
      wallZ(blue,right+.022,start,photos.start,ceiling);
      wallZ(blue,right+.022,photos.end,end,ceiling);
      box(white,(start+end)/2,ceiling+.025,(left+right)/2,end-start,.09,right-left);
      buildDoorway(kit,photos,doorway,pale,dark);
      buildWrap(kit,room,reliefX,blue,fascia,white,dark,exit);
      buildFixtures(kit,fixtures,white,dark);
      const panel={x:reliefX,z:left+.18,y:1.238,w:3.17,h:2.32};
      box(dark,panel.x,panel.y,panel.z-.029,panel.w+.102,panel.h+.110,.117);
      window.CampusCopperRelief.build(kit,panel);
    }

    return {room,doorway,canWalk,stop,build};
  }

  function buildDoorway(kit,photos,door,pale,dark) {
    const {box,mesh,mat,coldLamp,point}=kit;
    const {x,y,z,radius,jamb,half}=door;
    const angle=Math.asin((jamb-y)/radius);
    const profile=[[x-half,0]];
    for(let i=0;i<=80;i++) {
      const a=T.MathUtils.lerp(Math.PI-angle,angle,i/80);
      profile.push([x+Math.cos(a)*radius,y+Math.sin(a)*radius]);
    }
    profile.push([x+half,0]);
    const front=new T.Shape();
    front.moveTo(photos.start,0);
    for(const [u,v] of profile) front.lineTo(u,v);
    front.lineTo(photos.end,0);
    front.lineTo(photos.end,photos.ceiling);
    front.lineTo(photos.start,photos.ceiling);
    front.closePath();
    const reveal=new T.ExtrudeGeometry(front,{depth:.29,bevelEnabled:false});
    reveal.translate(0,0,z-.145);
    mesh("照片廊圆门贯通门洞",reveal,[pale,dark]);

    for(const side of [1,-1]) {
      const trimPath=new T.CatmullRomCurve3(profile.map(([u,v])=>new T.Vector3(u,v,z+side*.151)));
      mesh(side>0?"照片廊圆形灯门":"浮雕展厅回廊灯门",
        new T.TubeGeometry(trimPath,112,.022,8,false),coldLamp);
    }
    const sill=mat("照片廊圆门石材门槛",0x5c6063,{roughness:.60});
    box(sill,x,.002,z,half*2-.07,.008,.292);
    point(x,1.42,z-.52,.62,0xe5eff5,3.7);
  }

  function galleryCurve(a,b,c,d,corner) {
    const curve=new T.CurvePath();
    const point=([x,z])=>new T.Vector2(x,z);
    curve.add(new T.LineCurve(point(a),point(b)));
    curve.add(new T.QuadraticBezierCurve(point(b),point(corner),point(c)));
    curve.add(new T.LineCurve(point(c),point(d)));
    return curve.getPoints(16).map(p=>[p.x,p.y]);
  }

  function ribbon(kit,name,path,y0,y1,material,inset=0) {
    const positions=[],uv=[],indices=[];
    const distance=[0];
    for(let i=1;i<path.length;i++) {
      distance.push(distance[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    }
    for(const [i,[x,z]] of path.entries()) {
      const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
      const u=x-dz/d*inset,v=z+dx/d*inset;
      positions.push(u,y0,v,u,y1,v);
      const s=distance[i]/distance[distance.length-1];
      uv.push(s,0,s,1);
      if(i>0) {
        const j=i*2;
        indices.push(j-2,j,j-1,j-1,j,j+1);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return kit.mesh(name,geometry,material);
  }

  function roundRect(Path,x0,x1,z0,z1,r) {
    const p=new Path(),y0=-z1,y1=-z0;
    p.moveTo(x0+r,y0);p.lineTo(x1-r,y0);p.quadraticCurveTo(x1,y0,x1,y0+r);
    p.lineTo(x1,y1-r);p.quadraticCurveTo(x1,y1,x1-r,y1);
    p.lineTo(x0+r,y1);p.quadraticCurveTo(x0,y1,x0,y1-r);
    p.lineTo(x0,y0+r);p.quadraticCurveTo(x0,y0,x0+r,y0);p.closePath();
    return p;
  }

  function drawRiver(ctx,x,y,w,h) {
    ctx.save();ctx.translate(x,y);ctx.scale(w/500,h/240);
    ctx.fillStyle="#596f60";ctx.fillRect(0,0,500,240);
    for(let i=0;i<13;i++) {
      ctx.strokeStyle=i%3===0?"#87967b":"#6f826e";
      ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(-10,23+i*18);
      ctx.bezierCurveTo(154,2+i*17,260,255-i*13,510,25+i*18);ctx.stroke();
    }
    const river=new Path2D("M -8,193 C 112,192 138,226 237,185 C 289,165 271,109 325,89 C 378,64 409,75 455,56 L 516,32 L 516,61 C 419,114 385,94 344,120 C 308,144 306,186 249,208 C 140,255 85,215 -8,224 Z");
    ctx.fillStyle="#507e87";ctx.fill(river);
    ctx.strokeStyle="#dbcc9e";ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(284,127);ctx.lineTo(328,160);ctx.stroke();
    ctx.restore();
  }

  function wallPrint(kit,right) {
    const {photoTexture,text,drawPhoto}=kit;
    return photoTexture(1620,465,(ctx,w,h)=>{
      ctx.fillStyle="#eeeee9";ctx.fillRect(0,0,w,h);
      const heading=right?"服务地方":"服务电力";
      const detail=right?"水利教育、工程科研与地方建设":"从葛洲坝到三峡工程";
      text(ctx,heading,43,51,41,"#32434c",730);
      text(ctx,detail,44,104,22,"#526570",540);
      ctx.fillStyle="#c5d2d3";ctx.fillRect(44,128,w-88,3);

      const photos=right?[14,15,7]:[5,6,4];
      for(const [i,id] of photos.entries()) {
        const x=(right?45:538)+i*338;
        ctx.fillStyle=i===0?"#657d98":"#71899d";ctx.fillRect(x,159,302,206);
        const caption=drawPhoto(ctx,id,x+8,168,286,165,true);
        text(ctx,caption,x+11,348,17,"#f4f4ee",530);
      }
      const mapX=right?1091:44;
      ctx.fillStyle="#355768";ctx.fillRect(mapX,147,475,226);
      const first=right?1:0;
      drawAerial(ctx,first,mapX+5,152,465,193);
      text(ctx,right?"2004 年三峡坝区 · Landsat":"2006 年三峡坝区 · Landsat",mapX+12,359,17,"#f4f4ee",580);
      text(ctx,right?"水工系校友实习与答辩资料":"葛洲坝水电工程学院实习资料",44,417,22,"#536068",550);
      text(ctx,"三峡大学校史资料",w-44,417,19,"#61717a",540,"right");
    });
  }

  const aerials=new Map();
  function drawAerial(ctx,index,x,y,w,h) {
    const photo=window.CampusBioReliefImagery?.[index];
    if(!photo)return;
    let image=aerials.get(index);
    if(!image) {
      image=document.createElement("canvas");image.width=photo.w;image.height=photo.h;
      const buffer=image.getContext("2d"),pixels=buffer.createImageData(photo.w,photo.h),data=atob(photo.rgb);
      for(let i=0;i<data.length;i+=2) {
        const rgb=data.charCodeAt(i) | data.charCodeAt(i+1)<<8,k=i*2;
        pixels.data[k]=((rgb>>11)&31)*255/31;
        pixels.data[k+1]=((rgb>>5)&63)*255/63;
        pixels.data[k+2]=(rgb&31)*255/31;
        pixels.data[k+3]=255;
      }
      buffer.putImageData(pixels,0,0);
      aerials.set(index,image);
    }
    ctx.drawImage(image,x,y,w,h);
  }

  function buildWrap(kit,room,center,blue,fascia,white,dark,exit) {
    const {box,texture,text,horizontal,point,lamp}=kit;
    const {start,end,left,right,ceiling}=room;
    const near=right-.43,back=left+.027,a=start+.027,b=end-.027,r=.935;
    const west=galleryCurve([a,near],[a,back+r],[a+r,back],[center-1.65,back],[a,back]);
    const east=galleryCurve([exit.to+.029,back],[exit.to+.066,back],[b,back+.62],[b,near],[b,back]);
    const westRear=[...west,[exit.from,back]];
    for(const perimeter of [westRear,east]) {
      ribbon(kit,"浮雕展厅浅蓝弧形围墙",perimeter,0,2.29,blue);
      ribbon(kit,"浮雕展厅深灰导向带",perimeter,2.20,2.57,fascia,.021);
      ribbon(kit,"浮雕展厅暖白檐带",perimeter,2.16,2.255,white,.050);
      ribbon(kit,"浮雕展厅顶部线灯",perimeter,2.371,2.386,lamp,.060);
    }
    ribbon(kit,"浮雕展厅出口上沿",[[exit.from,back],[exit.to,back]],2.315,2.53,fascia);
    ribbon(kit,"浮雕展厅出口线灯",[[exit.from,back],[exit.to,back]],2.368,2.385,lamp,.052);
    const exitLabel=texture(800,56,(ctx,w,h)=>text(ctx,"三峡民俗展廊",w/2,h/2,28,"#f7f2e6",680,"center"),true);
    ribbon(kit,"浮雕展厅通往民俗展廊导向",[[exit.from,back],[exit.to,back]],2.391,2.522,exitLabel,.040);

    const woodTexture=texture(768,164,(ctx,w,h)=>{
      ctx.fillStyle="#634b41";ctx.fillRect(0,0,w,h);
      for(let i=0;i<25;i++) {
        ctx.strokeStyle=i%4===0?"#ad7861":"#896050";
        ctx.lineWidth=i%4===0?2.2:1;
        ctx.beginPath();ctx.moveTo(0,i*7-12);
        ctx.bezierCurveTo(w*.31,i*7+45,w*.68,i*7-72,w,i*7+9);ctx.stroke();
      }
    });
    woodTexture.side=T.DoubleSide;
    for(const perimeter of [westRear,east]) {
      ribbon(kit,"浮雕厅木纹展墙地台",perimeter,.026,.235,woodTexture,.125);
      ribbon(kit,"浮雕厅地台顶部收边",perimeter,.232,.248,fascia,.127);
    }

    for(const [i,path] of [west,east].entries()) {
      const print=wallPrint(kit,i===1);
      print.side=T.DoubleSide;
      ribbon(kit,"浮雕厅弧形展板边框",path,.49,1.881,dark,.036);
      ribbon(kit,i===1?"服务地方弧形图文展墙":"服务电力弧形图文展墙",path,.521,1.849,print,.043);
      const sign=texture(1600,50,(ctx,w)=>{
        text(ctx,i===1?"服务地方":"服务电力",w*(i===1?.20:.77),20,30,"#f9f6e9",690,"center");
      },true);
      ribbon(kit,"浮雕厅上沿导向字",path,2.35,2.49,sign,.078);
    }

    const overhead=roundRect(T.Shape,start,end,left,right,.12);
    overhead.holes.push(roundRect(T.Path,start+.58,end-.58,left+.51,right-.47,.64));
    horizontal("浮雕展厅弧角白色吊顶",overhead,2.47,white);
    const recess=roundRect(T.Shape,start+.58,end-.58,left+.51,right-.47,.64);
    horizontal("浮雕展厅吊顶暗槽",recess,ceiling-.012,fascia);
    const recessEdge=recess.getPoints(16).map(p=>[p.x,-p.y]);
    ribbon(kit,"浮雕展厅灯槽圆角内壁",recessEdge,2.478,2.563,fascia);
    ribbon(kit,"浮雕展厅灯槽线灯",recessEdge,2.545,2.553,lamp,.009);
    horizontal("浮雕展厅内侧吊顶",roundRect(T.Shape,start+.78,end-.78,left+.69,right-.68,.56),ceiling-.026,white);

    for(const x of [center-.99,center,center+.99]) {
      box(dark,x,2.463,left+.66,.154,.059,.103);
      box(lamp,x,2.431,left+.657,.107,.009,.067);
      point(x,2.36,left+.48,.77,0xffdebd,2.20);
    }
    point(22.28,2.48,-16.84,1.22,0xfff3df,5.3);
    point(28.22,2.50,-16.74,1.10,0xf5f5ef,5.1);
  }

  function buildFixtures(kit,[console,casework],white,dark) {
    const {box,mesh,display,mat,texture,photoTexture,text,drawPhoto,lamp,glass}=kit;
    const base=mat("浮雕厅展台象牙白金属",0xebe7df,{roughness:.52});
    const paper=mat("浮雕厅浅色实物内衬",0xf1dfbb);
    const screen=texture(680,430,(ctx,w,h)=>{
      ctx.fillStyle="#294557";ctx.fillRect(0,0,w,h);
      drawRiver(ctx,13,71,w-26,h-130);
      text(ctx,"水电特色 · 三峡大学",24,38,32,"#e7f3f7",700);
      text(ctx,"三峡工程与长江水电",25,h-31,24,"#c7e2e7",570);
    });
    const pedestal=new T.CylinderGeometry(.47,.40,.65,36);
    pedestal.scale(1,1,.82);
    const podium=mesh("展厅斜面导览屏白色台座",pedestal,base);
    podium.position.set(console.x,.327,console.z);
    box(dark,console.x,.701,console.z,console.w,.089,console.d,0,-.28);
    const panel=display("浮雕展厅斜面水电导览屏",screen,console.x+.012,.752,console.z,console.d-.051,console.w-.053);
    panel.rotation.z=-.28;
    panel.rotateX(-Math.PI/2);
    panel.rotateZ(Math.PI/2);

    const c=casework;
    for(const x of [-.56,.56]) for(const z of [-.27,.27])box(white,c.x+x,.302,c.z+z,.069,.60,.069);
    box(white,c.x,.09,c.z,c.w-.15,.059,c.d-.12);
    box(white,c.x,.545,c.z,c.w,.091,c.d);
    box(paper,c.x,.602,c.z,c.w-.082,.037,c.d-.081);
    box(lamp,c.x,.631,c.z-.32,c.w-.095,.012,.016);
    box(glass,c.x,.826,c.z,c.w,.011,c.d);
    for(const z of [-c.d/2,c.d/2])box(glass,c.x,.719,c.z+z,c.w,.21,.012);
    for(const x of [-c.w/2,c.w/2])box(glass,c.x+x,.719,c.z,.012,.21,c.d);
    const forms=photoTexture(650,260,(ctx,w,h)=>{
      ctx.fillStyle="#c7b797";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#e8ddc4";ctx.fillRect(16,22,w-32,h-44);
      const caption=drawPhoto(ctx,15,31,42,252,154,true);
      text(ctx,caption,305,97,25,"#655342",680);
      text(ctx,"葛洲坝水电工程学院",305,148,19,"#6b6353");
    });
    const document=display("浮雕展厅玻璃柜档案",forms,c.x,.625,c.z,c.w-.12,c.d-.14);
    document.rotation.x=-Math.PI/2;
  }

  window.CampusBioReliefHall={create};
})();
