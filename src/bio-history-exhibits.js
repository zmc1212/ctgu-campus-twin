(() => {
  const T=window.THREE;

  function create(start,entry) {
    const hydro={start,end:30.06,left:-2.65,right:7.24,ceiling:2.57};
    const photos={start:25.56,end:29.68,left:-14.70,right:hydro.left,ceiling:2.49};
    const opening={from:26.09,to:29.25,head:2.26};
    const engineeringCase={front:28.17,left:-1.99,right:6.55};
    const photoCases=[-4.82,-7.42,-10.08,-12.60].map(z=>({x:photos.start+.68,z,depth:.91,width:1.46}));
    const relief=window.CampusBioReliefHall.create(photos);
    const {room:reliefRoom,doorway}=relief;
    const folk=window.CampusBioFolkGallery.create(reliefRoom);
    const inRect=(u,v,r)=>u>=r.start && u<=r.end && v>=r.left && v<=r.right;
    const contains=(u,v)=>inRect(u,v,hydro) || inRect(u,v,photos) || inRect(u,v,reliefRoom) || folk.contains(u,v);
    const cut=[[hydro.start,hydro.left],[photos.start,hydro.left],[photos.start,photos.left],
      [reliefRoom.start,reliefRoom.right],[reliefRoom.start,reliefRoom.left],
      ...folk.outerEdge,[reliefRoom.end,reliefRoom.right],
      [photos.end,photos.left],[photos.end,hydro.left],[hydro.end,hydro.left],
      [hydro.end,hydro.right],[hydro.start,hydro.right]];

    function canWalk(u,v) {
      if (!contains(u,v)) return false;
      if (Math.abs(v-hydro.left)<.33) return u>opening.from+.16 && u<opening.to-.16;
      if (Math.abs(v-doorway.z)<.36) return Math.abs(u-doorway.x)<doorway.clearHalf;
      if (Math.abs(v-folk.entry.z)<.47) return u>folk.entry.from+.16 && u<folk.entry.to-.16;
      if (v<folk.entry.z) return folk.canWalk(u,v);
      if (v<photos.left) return relief.canWalk(u,v);
      if (v<photos.right) {
        return u>photos.start+.55 && u<photos.end-.18 &&
          !photoCases.some(c=>Math.abs(u-c.x)<c.depth/2+.16 && Math.abs(v-c.z)<c.width/2+.14);
      }
      return u>hydro.start+.14 && u<hydro.end-.19 && v<hydro.right-.17 &&
        !(u>engineeringCase.front-.14 && v>engineeringCase.left-.14 && v<engineeringCase.right+.14);
    }

    function stops(stop) {
      return {
        "bio-museum-hydro":stop("生材楼 · 水电工程展区","靠近护栏看葛洲坝与三峡工程展面，再从左侧宽门进入照片廊",
          23.52,5.23,29.37,1.37,2.61),
        "bio-museum-photos":stop("生材楼 · 校史照片廊","沿左侧弧形灯箱看校友旧照，穿过圆形灯门进入浮雕展厅",
          28.27,-3.82,doorway.x,1.27,doorway.z),
        "bio-museum-relief":relief.stop(stop),
        "bio-museum-folk":folk.stop(stop),
      };
    }

    function* build(kit) {
      const {box,wallX,wallZ,deck,mat}=kit;
      const wall=mat("水电展区暖灰墙板",0xc0bdbc);
      const dark=mat("水电展柜与照片灯箱深蓝框",0x1d3441,{metalness:.29,roughness:.44});
      const pale=mat("照片廊暖灰分缝墙板",0xb1ada5);
      const dropCeiling=mat("照片廊灰色吊顶",0x858991);
      deck("生材楼校史馆水电展区地坪",hydro);
      deck("生材楼校史馆照片廊地坪",photos);
      for(const room of [hydro,photos]) {
        box(room===photos?dropCeiling:wall,(room.start+room.end)/2,room.ceiling+.045,(room.left+room.right)/2,
          room.end-room.start,.10,room.right-room.left);
      }
      wallX(wall,hydro.start+.081,hydro.left,entry.center-entry.half,hydro.ceiling);
      wallX(wall,hydro.start+.081,entry.center+entry.half,hydro.right,hydro.ceiling);
      wallX(wall,hydro.start+.081,entry.center-entry.half,entry.center+entry.half,hydro.ceiling-entry.head,entry.head);
      wallX(wall,hydro.end+.04,hydro.left,hydro.right,hydro.ceiling);
      wallZ(wall,hydro.right+.042,hydro.start,hydro.end,hydro.ceiling);
      wallZ(wall,hydro.left-.012,hydro.start,opening.from,hydro.ceiling);
      wallZ(wall,hydro.left-.012,opening.to,hydro.end,hydro.ceiling);
      wallZ(wall,hydro.left-.012,opening.from,opening.to,hydro.ceiling-opening.head,opening.head);
      wallX(dark,photos.start-.038,photos.left,photos.right,photos.ceiling);
      wallX(pale,photos.end+.038,photos.left,photos.right,photos.ceiling);
      buildHydro(kit,hydro,opening,engineeringCase,dark);
      yield;
      buildPhotos(kit,photos,photoCases,dark,pale,doorway.x);
      yield;
      relief.build(kit,pale,folk.entry);
      yield;
      folk.build(kit);
    }

    function region(v) {
      if(v<folk.entry.z) return "bio-museum-folk";
      if(v<photos.left) return "bio-museum-relief";
      return v<photos.right?"bio-museum-photos":"bio-museum-hydro";
    }
    return {contains,canWalk,cut,region,stops,build,galleryClearance:folk.clearance};
  }

  function angledDisplay(display,name,art,x,y,z,w,d,tilt) {
    const print=display(name,art,x,y,z,w,d);
    print.rotation.z=tilt;
    print.rotateX(-Math.PI/2);
    print.rotateZ(tilt>0?-Math.PI/2:Math.PI/2);
  }

  function paintSky(ctx,w,h) {
    const sky=ctx.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,"#236290");sky.addColorStop(.52,"#6aa6bb");
    sky.addColorStop(.73,"#c5d1c8");sky.addColorStop(1,"#777c65");
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    for(let i=0;i<14;i++) {
      const x=(83+i*237)%w,y=44+(i*97)%279,rx=90+(i*91)%175,ry=22+(i*17)%46;
      ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
      const cloud=ctx.createRadialGradient(.10,-.15,.04,0,0,1);
      cloud.addColorStop(0,"rgba(238,242,222,.49)");cloud.addColorStop(1,"rgba(221,238,232,0)");
      ctx.fillStyle=cloud;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    for(let layer=0;layer<3;layer++) {
      ctx.fillStyle=["#658185","#5e7471","#626f54"][layer];
      ctx.beginPath();ctx.moveTo(0,h);
      for(let x=0;x<=w;x+=14) {
        const ridge=Math.sin(x*.0049+layer)*37+Math.sin(x*.017+layer*.71)*14+Math.sin(x*.052)*4;
        ctx.lineTo(x,h*(.69+layer*.053)+ridge);
      }
      ctx.lineTo(w,h);ctx.closePath();ctx.fill();
    }
  }

  function buildHydro(kit,room,opening,cabinet,dark) {
    const {box,rod,mesh,wallX,wallZ,display,point,texture,photoTexture,text,drawPhoto,mat,lamp,glass,rubber}=kit;
    const concrete=[0x969188,0x8b867d,0x9f9a8d].map(c=>mat("工程展面混凝土闸墩",c));
    const joints=mat("闸墩清水混凝土分层缝",0x77746c);
    const steel=mat("工程展面钢构架",0x555c5d,{metalness:.47,roughness:.55});
    const yellow=mat("工程展面黄色护栏",0xd2a83b,{metalness:.19,roughness:.52});
    const chinaRed=mat("工程展面暗红说明牌",0x843a39);
    const bright=mat("工程展面暖白边框",0xe3dccf);
    const {left,right,front}=cabinet,center=(left+right)/2,width=right-left;

    const sky=texture(1540,680,paintSky);
    display("长江水电工程展面 · 天幕",sky,29.95,1.34,center,width,2.13,-Math.PI/2);
    box(dark,29.07,.154,center,1.85,.285,width);
    box(bright,28.99,.085,center,1.76,.136,width+.16);
    for(const z of [left-.066,right+.066]) {
      wallX(bright,29.1,z-.057,z+.057,2.40,.07,1.73);
    }
    box(bright,29.08,2.437,center,1.79,.103,width+.246);
    box(lamp,29.44,2.38,center,.024,.009,width-.10);
    wallX(concrete[1],29.71,left,right,.63,.24,.28);

    function pier(x,z,w,d,h,index) {
      const footprint=new T.Shape();
      footprint.moveTo(d/2,-w/2);footprint.lineTo(-d*.30,-w/2);
      footprint.quadraticCurveTo(-d*.60,-w/2,-d*.60,0);
      footprint.quadraticCurveTo(-d*.60,w/2,-d*.30,w/2);
      footprint.lineTo(d/2,w/2);footprint.closePath();
      const stem=new T.ExtrudeGeometry(footprint,{depth:h,bevelEnabled:false,curveSegments:10});
      stem.rotateX(-Math.PI/2);stem.translate(x,.26,z);
      mesh("水电工地混凝土闸墩",stem,concrete[index%concrete.length]);
      box(concrete[(index+1)%concrete.length],x+.022,h+.26,z,d+.12,.16,w+.12);
      for(let y=.52;y<h+.13;y+=.28)box(joints,x-d*.60-.002,y,z,.006,.008,w*.22);
    }
    const piers=[
      [29.15,-1.04,1.43,.91,1.77],[29.25,.39,1.08,.82,1.55],[29.34,1.52,.84,.73,1.33],
      [29.45,2.47,.70,.63,1.18],[29.55,3.26,.60,.57,1.05],[29.61,3.94,.49,.46,.88],
      [29.67,4.52,.39,.40,.77],[29.71,5.01,.32,.35,.68],
    ];
    piers.forEach((dimensions,index)=>pier(...dimensions,index));
    for(const [z,y,len] of [[-.59,1.93,1.16],[1.27,1.63,1.64],[3.16,1.24,.86]]) {
      const x=29.66,top=Math.min(2.35,y+.43),foot=y-.15;
      for(const dz of [-.047,.047])rod(steel,[x,foot,z+dz],[x,top,z+dz],.009);
      for(let k=0;k<6;k++) {
        const y0=foot+(top-foot)*k/6,y1=foot+(top-foot)*(k+1)/6;
        rod(steel,[x,y0,z-.047],[x,y1,z+.047],.006);
      }
      rod(steel,[x,top-.13,z-.26],[x-.15,top-.204,z+len],.013);
      rod(steel,[x,top-.066,z],[x-.15,top-.204,z+len],.006);
      rod(steel,[x-.15,top-.204,z+len],[x-.15,top-.35,z+len],.004);
    }

    const panels=[
      ["葛洲坝水利枢纽","1970 年，葛洲坝工程在宜昌开工。",5,6],
      ["从工地到课堂","1978 年，葛洲坝水电工程学院成立。",10,7],
      ["长江三峡工程","1994 年，三峡工程正式开工。",13,8],
    ];
    const panelWidth=width/panels.length;
    panels.forEach(([title,summary,p1,p2],i)=>{
      const z=left+panelWidth*(i+.5),x=front+.40,angle=.25;
      box(dark,x,.715,z,.69,.085,panelWidth-.058,0,angle);
      const plate=photoTexture(810,220,(ctx,w,h)=>{
        ctx.fillStyle="#d6d9d6";ctx.fillRect(0,0,w,h);
        ctx.fillStyle="#e8edf0";ctx.fillRect(10,10,w-20,h-20);
        text(ctx,title,26,57,35,"#244563",720);
        text(ctx,summary,26,108,18,"#354856");
        text(ctx,"水电建设与学校办学",26,178,18,"#526570",570);
        drawPhoto(ctx,p1,376,26,185,165,true);
        drawPhoto(ctx,p2,572,26,212,165,true);
      });
      angledDisplay(display,"水电工程斜面展签 · "+title,plate,x-.012,.765,z,panelWidth-.092,.64,angle);
      box(glass,x-.014,.779,z,.645,.008,panelWidth-.077,0,angle);
      for(const side of [-1,1]) box(steel,x,.445,z+side*(panelWidth*.37),.055,.45,.053);
    });
    const railX=front+.055;
    rod(steel,[railX,.497,left],[railX,.497,right],.032);
    rod(yellow,[railX,.268,left],[railX,.268,right],.021);
    for(let i=0;i<=13;i++) {
      const z=left+i*width/13;
      rod(i%3===0?steel:yellow,[railX,.144,z],[railX,.497,z],.025);
    }

    const panel=photoTexture(1050,520,(ctx,w,h)=>{
      ctx.fillStyle="#ece8dd";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#1d4960";ctx.fillRect(0,0,w,116);
      text(ctx,"长江水电与水电人才培养",40,62,50,"#eef4f1",710);
      drawPhoto(ctx,5,40,154,453,266,true);
      drawPhoto(ctx,15,512,154,497,266,true);
      text(ctx,"1982 年，葛洲坝留影",42,455,29,"#35454b",580);
      text(ctx,"水工系毕业设计答辩",512,455,29,"#35454b",580);
    });
    box(chinaRed,25.19,1.334,room.right-.055,4.47,1.72,.052);
    display("水电工程校史展板",panel,25.19,1.334,room.right-.086,4.37,1.62,Math.PI);
    const next=texture(840,75,(ctx,w,h)=>{
      ctx.fillStyle="#36556b";ctx.fillRect(0,0,w,h);
      text(ctx,"校史照片廊",w/2,h/2,43,"#f4f2e8",660,"center");
    });
    display("水电展区通往照片廊导向",next,(opening.from+opening.to)/2,2.402,room.left+.057,
      opening.to-opening.from,.221);
    wallZ(rubber,room.right-.035,room.start+.11,room.end-.11,.079,0,.026);
    wallZ(rubber,room.left+.035,room.start+.11,opening.from,.079,0,.026);
    wallZ(rubber,room.left+.035,opening.to,room.end-.11,.079,0,.026);
    for(const x of [22.54,25.06,27.15]) {
      box(dark,x,2.507,2.09,.064,.045,8.45);
      for(const z of [-.87,2.07,5.14])box(lamp,x,2.48,z,.041,.016,.23);
    }
    point(25.99,2.32,3.18,1.85,0xffeee0,6.4);
    point(26.47,2.33,-.62,1.36,0xfff3dc,5.5);
  }

  function buildPhotos(kit,room,cases,dark,pale,doorCenter) {
    const {box,rod,mesh,display,point,texture,photoTexture,text,drawPhoto,mat,lamp,coldLamp,glass}=kit;
    const paleLine=mat("照片廊金属细缝",0x626968,{metalness:.19,roughness:.46});
    const slate=mat("照片廊斜面展柜石墨色底座",0x464852,{roughness:.42});
    const near=room.right-.054,far=room.left+.074,rows=8;
    const section=new T.CatmullRomCurve3([
      [.63,.073],[.34,.33],[.12,.63],[.047,.95],[.075,1.30],
      [.26,1.66],[.61,1.98],[1.07,2.26],[1.55,2.46],
    ].map(([x,y])=>new T.Vector3(room.start+x,y,0)));

    const layout=[
      [3,1,null,2,11,8,null,0,4,13,1,5],
      [null,5,10,6,8,null,16,9,12,13,4,0],
      [11,0,7,"水电兴学",1,17,null,15,9,6,"师生留影",8],
      [2,"求索",12,5,16,8,14,null,15,4,13,3],
      [6,13,1,11,null,7,"校园记忆",3,12,5,16,10],
      [4,null,16,9,14,2,5,17,"往日课堂",0,8,6],
      [3,10,"实习与课堂",6,2,null,12,14,1,7,null,11],
      [null,1,3,7,0,"三峡大学",10,null,5,12,2,null],
    ];
    const archive=photoTexture(2048,1024,(ctx,w,h)=>{
      ctx.fillStyle="#102839";ctx.fillRect(0,0,w,h);
      layout.forEach((row,r)=>{
        const height=h/rows,y=r*height+4;
        const widths=row.map((_,i)=>.67+((i*3+r*7)%8)*.10);
        const total=widths.reduce((a,b)=>a+b,0);
        let x=0;
        row.forEach((tile,i)=>{
          const span=w*widths[i]/total;
          if(typeof tile==="number") {
            drawPhoto(ctx,tile,x+3,y,span-6,height-8,true);
          } else {
            const tint=ctx.createLinearGradient(x,y,x+span,y+height);
            tint.addColorStop(0,tile?"#0d3555":"#338fb5");
            tint.addColorStop(1,tile?"#17374c":"#77cbde");
            ctx.fillStyle=tint;ctx.fillRect(x+3,y,span-6,height-8);
            if(tile)text(ctx,tile,x+span/2,y+height/2,22,"#ebd69b",660,"center");
          }
          x+=span;
        });
      });
    });
    const positions=[],uv=[],indices=[],segments=rows*6;
    for(let i=0;i<=segments;i++) {
      const t=i/segments,{x,y}=section.getPointAt(t);
      positions.push(x,y,near,x,y,far);uv.push(0,t,1,t);
      if(i<segments) {
        const j=i*2;
        indices.push(j,j+1,j+2,j+1,j+3,j+2);
      }
    }
    const surface=new T.BufferGeometry();
    surface.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    surface.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    surface.setIndex(indices);surface.computeVertexNormals();
    mesh("校史照片廊弧形档案灯箱",surface,archive);
    for(let row=0;row<=rows;row++) {
      const {x,y}=section.getPointAt(row/rows);
      rod(dark,[x+.005,y,near],[x+.005,y,far],.016);
      rod(lamp,[x+.018,y+.003,near],[x+.018,y+.003,far],.0045);
    }
    for(const v of [near,far]) {
      mesh("照片灯箱弧形端框",new T.TubeGeometry(new T.CatmullRomCurve3(
        section.points.map(p=>new T.Vector3(p.x,p.y,v))),42,.033,8,false),dark);
    }

    cases.forEach((c,i)=>{
      const y=.79,tilt=-.26;
      box(slate,c.x,y,c.z,c.depth,.125,c.width,0,tilt);
      box(dark,c.x-.22,.67,c.z,.39,.087,c.width-.26);
      const documents=photoTexture(640,300,(ctx,w,h)=>{
        ctx.fillStyle="#b6b0a2";ctx.fillRect(0,0,w,h);
        ctx.fillStyle="#f0e8d5";ctx.fillRect(16,21,w-32,h-42);
        const caption=drawPhoto(ctx,8+i,34,35,341,210,true);
        text(ctx,caption,395,83,19,"#36434d",690);
        text(ctx,"葛洲坝水电工程学院",397,130,18,"#47525c");
        text(ctx,"水工系校友旧照",397,159,18,"#47525c");
      });
      angledDisplay(display,"照片廊斜面校友档案展柜",documents,c.x+.014,y+.072,c.z,c.width-.061,c.depth-.063,tilt);
      box(glass,c.x+.018,y+.097,c.z,c.depth-.046,.010,c.width-.034,0,tilt);
      rod(lamp,[c.x+.419,y-.002,c.z-c.width*.47],[c.x+.419,y-.002,c.z+c.width*.47],.006);
    });

    const labels=["葛洲坝水电工程学院","武汉水利电力大学（宜昌）","湖北三峡学院","三峡大学"];
    const wallX=room.end-.064,gap=(near-far)/labels.length;
    const gold=texture(930,620,(ctx,w,h)=>{
      ctx.fillStyle="#a8a299";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#85827e";ctx.fillRect(0,415,w,8);
      ctx.fillStyle="#d4c5a0";ctx.fillRect(37,448,224,9);
    });
    labels.forEach((label,i)=>{
      const z=near-gap*(i+.5);
      box(pale,wallX,1.19,z,.089,2.39,gap-.034);
      display("照片廊侧墙饰板",gold,wallX-.046,1.18,z,gap-.066,2.30,-Math.PI/2);
      const sign=texture(650,112,(ctx,w,h)=>{
        text(ctx,label,28,h/2+2,34,"#6a5134",730);
        text(ctx,label,26,h/2,34,"#e5cb8b",730);
      },true);
      display("照片廊金色校名 · "+label,sign,wallX-.051,1.44,z,gap-.30,.47,-Math.PI/2);
      box(paleLine,wallX-.05,.63,z,.015,.015,gap-.061);
      box(coldLamp,wallX-.06,.643,z+.60,.014,.011,.74);
    });
    for(const z of [-3.52,-6.67,-9.80,-12.93]) {
      rod(coldLamp,[room.start+1.55,2.445,z],[room.end-.10,2.445,z],.009);
      rod(coldLamp,[room.end-.10,2.445,z],[room.end-.10,.067,z],.009);
    }
    point(room.start+2.12,2.26,-4.87,1.45,0xd6f1fd,5.9);
    point(room.start+2.14,2.28,-9.03,1.1,0xd8efff,6.1);
    point(doorCenter,1.74,-13.87,.56,0xc2eafe,5.1);
  }

  window.CampusBioHistoryExhibits={create};
})();
