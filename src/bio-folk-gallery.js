(() => {
  const T=window.THREE;

  function create(relief) {
    const passage={start:26.36,end:relief.end,left:-22.23,right:relief.left,ceiling:2.50};
    const gallery={start:21.08,end:relief.end,left:-25.67,right:passage.left,ceiling:2.53};
    const entry={from:27.18,to:29.72,z:relief.left,head:2.25};
    const cases=[
      {from:21.74,to:24.28,front:gallery.left+.88},
      {from:24.42,to:27.71,front:gallery.left+.88},
    ];
    const clearance={start:gallery.start-.15,end:gallery.end+.13,left:gallery.left-.13,right:entry.z+.17,ceiling:2.64};
    const outerEdge=[[passage.start,passage.right],[passage.start,passage.left],[gallery.start,gallery.right],
      [gallery.start,gallery.left],[gallery.end,gallery.left]];

    const inRect=(u,v,r)=>u>=r.start && u<=r.end && v>=r.left && v<=r.right;
    const contains=(u,v)=>inRect(u,v,passage) || inRect(u,v,gallery);
    function canWalk(u,v) {
      if(v>gallery.right-.19 && u<=passage.start+.20)return false;
      if(v>=passage.left)return u>passage.start+.20 && u<passage.end-.19;
      return u>gallery.start+.19 && u<gallery.end-.19 && v>gallery.left+.20 &&
        !cases.some(c=>u>c.from-.15 && u<c.to+.15 && v<c.front+.18);
    }

    function stop(at) {
      return at("生材楼 · 三峡民俗展廊","沿玻璃展柜看农作器具与中堡岛遗址展品，回到转角可沿原展线返回浮雕厅",
        29.12,-23.19,23.76,1.33,-24.74);
    }

    function build(kit) {
      const {box,mat,wallX,wallZ,deck}=kit;
      const white=mat("展廊暖白墙体",0xe2e0d6);
      const flax=mat("民俗柜米白展台",0xe3dac8,{roughness:.65});
      const gray=mat("民俗馆入口浅灰挂板",0x97968e);
      const wood=mat("展柜浅木边框",0xa36c49,{roughness:.49});
      const charcoal=mat("展廊黑色吊顶格栅",0x272725);
      const blue=mat("校地展廊暗蓝饰板",0x607d91);
      const {start,end,left,right,ceiling}=gallery;
      deck("生材楼校史馆后续展线地坪",passage);
      deck("生材楼三峡民俗展廊地坪",gallery);
      wallX(white,passage.start-.031,passage.left,passage.right,passage.ceiling);
      wallX(white,start-.036,left,right,ceiling);
      wallX(white,end+.032,left,passage.right,ceiling);
      wallZ(white,right+.038,start,passage.start,ceiling);
      wallZ(white,left-.042,start,end,ceiling);
      for(const room of [passage,gallery]) {
        box(white,(room.start+room.end)/2,room.ceiling+.037,(room.left+room.right)/2,
          room.end-room.start,.076,room.right-room.left);
      }
      buildLobby(kit,passage,gallery,white,gray,wood,charcoal,blue);
      for(const [i,c] of cases.entries())buildCase(kit,c,left,i===1,flax,wood);
    }

    return {entry,outerEdge,clearance,contains,canWalk,stop,build};
  }

  function paintInk(ctx,w,h) {
    const paper=ctx.createLinearGradient(0,0,w,h);
    paper.addColorStop(0,"#eee9dc");paper.addColorStop(.53,"#faf7ee");paper.addColorStop(1,"#e2dcce");
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.save();ctx.translate(27,16);ctx.scale((w-54)/1000,(h-33)/405);
    const ridges=[
      {ink:"#a8a69a",foot:270,peaks:[[0,216],[128,140],[220,179],[285,110],[410,84],[516,132],[650,193],[745,104],[871,151],[1020,188]]},
      {ink:"#8e9184",foot:294,peaks:[[-10,244],[113,170],[195,112],[285,177],[365,219],[465,150],[553,159],[724,190],[837,135],[952,163],[1020,173]]},
      {ink:"#737a6c",foot:341,peaks:[[-10,252],[75,159],[153,211],[192,260],[273,234],[438,270],[552,236],[683,187],[749,214],[859,142],[941,133],[1020,194]]},
      {ink:"#4b574e",foot:408,peaks:[[-8,327],[88,290],[141,330],[249,317],[516,383],[640,341],[730,370],[859,311],[944,254],[1020,280]]},
    ];
    ridges.forEach(({ink,foot,peaks},layer)=>{
      const wash=ctx.createLinearGradient(0,100,0,foot);
      wash.addColorStop(0,ink);wash.addColorStop(.80,ink+"85");wash.addColorStop(1,ink+"01");
      ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(peaks[0][0],foot);
      peaks.forEach(([x,y],i)=>{
        if(i>0) {
          const [a,b]=peaks[i-1];
          for(let q=1;q<16;q++)ctx.lineTo(a+(x-a)*q/16,b+(y-b)*q/16+Math.sin(q*2.9+i)*5+Math.sin(q*.65)*9);
        }
        ctx.lineTo(x,y);
      });
      ctx.lineTo(peaks[peaks.length-1][0],foot);ctx.fill();
      for(let i=0;i<peaks.length;i++) {
        const [x,y]=peaks[i];
        ctx.strokeStyle=ink+"61";
        for(let j=0;j<13;j++) {
          const p=(j-6)*6;
          ctx.lineWidth=.8+(j%4)*.4;ctx.beginPath();ctx.moveTo(x+p,y+6+Math.abs(p)*.49);
          ctx.bezierCurveTo(x+p*1.15,y+19,x+p*1.38+12,y+34,x+p*1.45+13+(j%4)*2,Math.min(foot-11,y+56+((i+j)*7)%45));ctx.stroke();
        }
      }
      for(let i=0;i<270;i++) {
        const x=(i*113+i*i*19)%1017,y=foot-44-((i*73)%37);
        ctx.fillStyle=layer>1?"#56605332":"#85877724";ctx.fillRect(x,y,1+i%3,1+i%2);
      }
    });
    ctx.strokeStyle="#6e756943";ctx.lineWidth=1.2;
    for(let i=0;i<17;i++) {
      const y=308+i*3.4;
      ctx.beginPath();ctx.moveTo(168+i*12,y);ctx.bezierCurveTo(437,y-44,599,y+35,780-i*8,y-7);ctx.stroke();
    }
    for(const [x,y,s] of [[38,334,1.1],[62,356,.77],[192,365,.76],[808,354,.67],[926,322,1.00],[970,323,1.22]]) {
      ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.strokeStyle="#434d43c9";ctx.lineWidth=2.4;
      ctx.beginPath();ctx.moveTo(0,2);ctx.quadraticCurveTo(-7,-22,7,-48);ctx.moveTo(-4,-16);ctx.lineTo(-18,-27);
      ctx.moveTo(-3,-27);ctx.lineTo(17,-39);ctx.stroke();
      ctx.fillStyle="#5460509e";
      [[-20,-28,17,5],[15,-40,14,4],[7,-50,12,4],[-10,-36,17,5]].forEach(([a,b,rx,ry])=>{
        ctx.beginPath();ctx.ellipse(a,b,rx,ry,-.14,0,Math.PI*2);ctx.fill();
      });
      ctx.restore();
    }
    ctx.fillStyle="#a946388c";ctx.fillRect(913,79,17,18);ctx.fillRect(888,82,13,14);
    ctx.restore();
  }

  function buildLobby(kit,passage,room,white,gray,wood,dark,blue) {
    const {box,wallX,wallZ,display,point,texture,photoTexture,text,drawPhoto,lamp}=kit;
    const service=photoTexture(920,780,(ctx,w,h)=>{
      ctx.fillStyle="#e6e8e6";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#6d8098";ctx.fillRect(0,0,396,h);
      text(ctx,"服务地方",37,62,49,"#f1f4f3",700);
      text(ctx,"校地合作与流域研究",39,122,25,"#e0e5e6",570);
      text(ctx,"水利教育与实践",433,66,36,"#344757",690);
      const labels=["水工系 7811 班合影","葛洲坝水电工程学院实习纪实","水工系毕业设计答辩"];
      for(const [i,id] of [9,6,15].entries()) {
        const x=i===0?38:434,y=i===2?418:182,width=i===0?326:441;
        ctx.fillStyle=i===0?"#3c526b":"#99a9ba";ctx.fillRect(x-6,y-6,width+12,213);
        drawPhoto(ctx,id,x,y,width,178,true);
        text(ctx,labels[i],x+3,y+195,21,i===0?"#f2f2e9":"#263947",530);
      }
      ctx.fillStyle="#c37769";ctx.fillRect(38,438,142,163);
      ctx.fillStyle="#dad7c2";ctx.fillRect(196,438,170,163);
      text(ctx,"校地合作",109,468,22,"#f5ece1",630,"center");
      text(ctx,"流域研究",281,468,22,"#536273",630,"center");
      for(let i=0;i<5;i++) {
        ctx.fillStyle="#f4dbcc91";ctx.fillRect(57,495+i*13,101-i%3*12,2);
        ctx.fillStyle="#83939f91";ctx.fillRect(221,495+i*13,118-i%2*22,2);
      }
      text(ctx,"三峡大学校史资料",432,714,23,"#51636a",550);
    });
    box(blue,passage.end-.026,1.222,-20.59,.062,1.95,2.42);
    display("浮雕厅后段服务地方图文墙",service,passage.end-.060,1.222,-20.59,2.38,1.90,-Math.PI/2);
    const lintel=texture(880,130,(ctx,w,h)=>{
      ctx.fillStyle="#d6c3a8";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#3c352b";ctx.font='680 67px "KaiTi", "STKaiti", serif';
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("三峡民俗文化馆",w/2,h/2+3);
    });
    wallX(gray,passage.start+.013,passage.left+.07,passage.right-1.14,2.42,0,.045);
    for(const v of [-21.95,-21.37,-20.79,-20.32])box(gray,passage.start+.048,1.35,v,.028,1.95,.345);
    box(wood,passage.start+.068,1.55,-21.04,.047,.392,1.76);
    display("三峡民俗文化馆入口横匾",lintel,passage.start+.093,1.55,-21.04,1.70,.36,Math.PI/2);
    wallZ(wood,room.right-.016,passage.start,room.end,.095,2.364,.094);

    const ink=texture(1320,505,paintInk);
    const paintingZ=(room.left+room.right)/2;
    box(dark,room.end-.041,1.283,paintingZ,.072,1.217,3.019);
    box(white,room.end-.080,1.283,paintingZ,.008,1.150,2.934);
    display("民俗展廊峡江山水挂画",ink,room.end-.085,1.283,paintingZ,2.88,1.10,-Math.PI/2);
    const lines=texture(750,585,(ctx,w,h)=>{
      ctx.fillStyle="#e8e2d6";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#443b32";ctx.font='540 57px "KaiTi", "STKaiti", serif';
      ctx.textAlign="center";ctx.textBaseline="middle";
      for(const [i,s] of ["峽江山水長","古道接雲天","鄉音留歲月"].entries()) {
        Array.from(s).forEach((ch,j)=>ctx.fillText(ch,560-i*180,105+j*91));
      }
      ctx.fillStyle="#a44e40";ctx.fillRect(123,458,48,49);
    });
    box(dark,24.57,1.38,room.right-.043,1.31,1.072,.060);
    display("民俗展廊书法装裱",lines,24.57,1.38,room.right-.075,1.23,1.00,Math.PI);
    for(const [i,column] of ["遙望峽江遠", "古渡對青山"].entries()) {
      const scroll=texture(285,600,(ctx,w,h)=>{
        ctx.fillStyle="#eeeae0";ctx.fillRect(0,0,w,h);
        ctx.strokeStyle="#ded9c8";ctx.lineWidth=3;ctx.strokeRect(22,23,w-44,h-46);
        ctx.fillStyle="#524943";ctx.font='530 71px "KaiTi", "STKaiti", serif';ctx.textAlign="center";ctx.textBaseline="middle";
        Array.from(column).forEach((ch,j)=>ctx.fillText(ch,w*.55,92+j*87));
        ctx.fillStyle="#a75749";ctx.fillRect(69,h-96,24,27);
      });
      const z=paintingZ+(i-.5)*.66;
      box(dark,room.start+.043,1.42,z,.062,1.21,.589);
      display("民俗展廊尽端书法挂轴",scroll,room.start+.075,1.42,z,.543,1.158,Math.PI/2);
    }

    const lightBay={from:27.06,to:room.end-.16,left:room.left+.14,right:room.right-.09};
    const columns=5,rows=5,dx=(lightBay.to-lightBay.from)/columns,dz=(lightBay.right-lightBay.left)/rows;
    const calligraphy=Array.from("三峽山水長江民俗",symbol=>texture(154,154,(ctx,w,h)=>{
      ctx.fillStyle="#f5f2e8";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#4b5148";ctx.font='550 110px "KaiTi", "STKaiti", serif';ctx.textAlign="center";
      ctx.textBaseline="middle";ctx.fillText(symbol,w/2,h/2+4);
    }));
    for(let x=0;x<columns;x++)for(let z=0;z<rows;z++) {
      const panel=display("民俗入口书法灯格",calligraphy[(x*3+z)%calligraphy.length],
        lightBay.from+(x+.5)*dx,2.476,lightBay.left+(z+.5)*dz,dx-.037,dz-.037);
      panel.rotation.x=Math.PI/2;
    }
    for(let i=0;i<=columns;i++)box(dark,lightBay.from+i*dx,2.471,(lightBay.left+lightBay.right)/2,.035,.060,lightBay.right-lightBay.left+.036);
    for(let i=0;i<=rows;i++)box(dark,(lightBay.from+lightBay.to)/2,2.471,lightBay.left+i*dz,lightBay.to-lightBay.from+.036,.060,.035);

    box(dark,(room.start+lightBay.from)/2,2.531,(room.left+room.right)/2,lightBay.from-room.start,.032,room.right-room.left);
    for(let v=room.left+.09;v<room.right;v+=.122)box(dark,(room.start+lightBay.from)/2,2.49,v,lightBay.from-room.start,.070,.049);
    for(const x of [22.03,23.49,25.06,26.42]) {
      box(dark,x,2.447,room.left+.72,.21,.078,.126);
      box(lamp,x,2.400,room.left+.72,.145,.014,.082);
    }
    point(28.22,2.36,-20.22,1.14,0xe4f1ff,4.5);
    point(28.30,2.30,-23.82,1.35,0xfff4db,5.8);
    point(25.54,2.35,-24.16,1.32,0xffead2,5.2);
    point(22.91,2.23,-24.41,.96,0xffe6c7,4.8);
  }

  function buildCase(kit,c,back,farm,flax,wood) {
    const {box,mesh,display,mat,texture,text,lamp,glass}=kit;
    const w=c.to-c.from,x=(c.from+c.to)/2,depth=c.front-back;
    const red=mat("民俗柜赭红展板",0xa5554e,{roughness:.68});
    const shadow=mat("展柜缝隙与背光",0x583c33);
    const glazing=glass.clone();glazing.name="民俗展柜通高玻璃";glazing.color.setHex(0xcfe4da);glazing.opacity=.13;
    box(red,x,1.27,back+.027,w,.99,.047);
    box(flax,x,2.084,back+.026,w,.63,.042);
    box(flax,x,.121,back+depth*.50,w,.242,depth);
    box(wood,x,2.451,c.front-.011,w+.102,.098,.084);
    box(lamp,x,2.406,back+depth*.40,w-.075,.009,.035);
    for(const u of [c.from,c.to])box(wood,u,1.28,c.front-.017,.069,2.39,.090);
    box(glazing,x,1.306,c.front,w-.053,2.265,.012);
    box(shadow,x,.252,c.front,w-.052,.018,.024);
    box(shadow,x+.18,1.308,c.front+.005,.007,2.25,.008);

    const board=texture(1050,620,(ctx,w,h)=>{
      ctx.fillStyle="#c49680";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#f0e6d6";ctx.fillRect(25,25,w-50,h-50);
      text(ctx,farm?"农作器具":"中堡岛遗址",65,100,66,"#733b35",720);
      const rows=farm?["三峡地区的耕作和日常生产工具。","从木作农具、耙齿和竹篾编器","可以看到山地农事对材料的利用。"]:
        ["中堡岛位于宜昌三斗坪一带。","考古发掘揭示了这里多期文化遗存，","出土物包括石器与陶器。"];
      rows.forEach((s,i)=>text(ctx,s,67,181+i*46,28,"#65544a",530));
      if(farm) {
        ctx.strokeStyle="#9b7a65";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(386,522);ctx.lineTo(831,345);
        ctx.moveTo(496,455);ctx.lineTo(711,533);ctx.stroke();
        for(let i=0;i<8;i++) {
          ctx.beginPath();ctx.moveTo(497+i*31,456+i*11);ctx.lineTo(470+i*31,496+i*11);ctx.stroke();
        }
      } else {
        const inset=document.createElement("canvas");inset.width=620;inset.height=234;
        paintInk(inset.getContext("2d"),620,234);
        ctx.drawImage(inset,335,325,620,234);
      }
    });
    display(farm?"三峡农作器具图文牌":"中堡岛遗址展柜题牌",board,x,1.66,back+.055,w-.205,.92);

    if(farm) {
      farmTools(kit,x,back+.46,w);
    } else {
      box(flax,x,.474,back+.418,w-.25,.43,.61);
      const apron=new T.Shape();
      apron.moveTo(-.31,0);apron.lineTo(.28,0);apron.lineTo(.32,.080);apron.lineTo(.24,.147);apron.lineTo(-.31,.147);apron.closePath();
      const platform=new T.ExtrudeGeometry(apron,{depth:w-.18,bevelEnabled:false});
      platform.rotateY(-Math.PI/2);platform.translate(x+(w-.18)/2,.676,back+.439);
      mesh("中堡岛遗址浅色斜边陈列台",platform,flax);
      const stones=[0x8a806d,0xa4947d,0x6c6c61,0xb0957e,0x927968].map((color)=>mat("石器与陶片陈列模型",color,{roughness:.91}));
      for(const [i,[u,v,a,b]] of [[-.88,.10,.060,.053],[-.64,-.10,.092,.071],[-.43,.18,.065,.058],[-.26,-.10,.095,.069],
        [-.04,.15,.056,.063],[.06,-.085,.118,.081],[.29,.16,.071,.053],[.46,-.07,.102,.070],[.66,.10,.078,.061],[.87,-.08,.117,.069]].entries()) {
        const g=new T.DodecahedronGeometry(1,0);g.scale(a,.025+(i%3)*.016,b);
        const stone=mesh("中堡岛遗址石器与陶片",g,stones[i%stones.length],true);
        stone.position.set(x+u,.846,back+.44+v);stone.rotation.y=i*.94;
        box(flax,x+u,.827,back+.53+v,.064,.004,.036);
      }
    }
  }

  function farmTools({box,rod,mesh,mat,texture},x,z,w) {
    const oak=mat("农具旧木",0x78634c,{roughness:.86});
    const dark=mat("农具深色旧木",0x5b5242);
    const iron=mat("农具深灰铁件",0x4c4b43,{metalness:.24,roughness:.65});
    const weave=texture(336,236,(ctx,w,h)=>{
      ctx.fillStyle="#b3a17f";ctx.fillRect(0,0,w,h);
      for(let y=1;y<h;y+=7)for(let u=-3;u<w;u+=8) {
        const j=(u+y)%5;
        ctx.fillStyle=j<2?"#898062":"#ccb995";
        ctx.fillRect(u+(y%2)*3,y,5,6);
        ctx.fillStyle="#75634cbb";ctx.fillRect(u+(y%2)*3,y+5,6,.8);
      }
    });
    const basket=mat("编器竹篾",0xb39d75,{roughness:.83,map:weave.map});
    const a=x-w*.36;
    box(oak,a+.68,.642,z+.09,1.34,.047,.074,0,-.225);
    box(dark,a+.45,.315,z+.13,.79,.065,.338,0,.12);
    rod(oak,[a+.21,.31,z+.14],[a+.52,.71,z+.12],.041);
    rod(oak,[a+.46,.30,z+.12],[a+.79,.90,z+.02],.030);
    rod(iron,[a+.10,.279,z+.10],[a+.27,.416,z+.10],.044);
    box(oak,a+.70,.48,z-.22,1.62,.052,.038);
    for(let i=0;i<16;i++)box(dark,a-.062+i*.101,.366,z-.212,.023,.206,.026,0,-.17);
    const body=new T.LatheGeometry([[.155,0],[.188,.03],[.231,.36],[.210,.442],[.190,.463]].map(p=>new T.Vector2(...p)),34);
    const basketMesh=mesh("农具展柜三脚竹篾编器",body,basket);
    const bx=x+w*.293,bz=z+.01,by=.385;
    basketMesh.position.set(bx,by,bz);
    for(let i=0;i<28;i++) {
      const a=i*Math.PI/14,cs=Math.cos(a),sn=Math.sin(a);
      const weaveRib=i%4===0?oak:dark;
      rod(weaveRib,[bx+.194*cs,by+.04,bz+.194*sn],[bx+.234*cs,by+.36,bz+.234*sn],.0038);
      rod(weaveRib,[bx+.234*cs,by+.36,bz+.234*sn],[bx+.216*cs,by+.445,bz+.216*sn],.0038);
    }
    for(const [r,y] of [[.181,.092],[.219,.32],[.207,.439]]) {
      const rib=mesh("竹篾编器横箍",new T.TorusGeometry(r,.012,8,42),dark);
      rib.rotation.x=Math.PI/2;rib.position.set(bx,by+y,bz);
    }
    for(let i=0;i<3;i++) {
      const a=i*Math.PI*2/3,cs=Math.cos(a),sn=Math.sin(a);
      rod(oak,[bx+.24*cs,.25,bz+.24*sn],[bx+.14*cs,by+.10,bz+.14*sn],.026);
    }
    rod(oak,[x+.12,.56,z-.21],[x+.87,.98,z-.22],.026);
    rod(oak,[x+.10,.47,z-.14],[x+.38,.91,z-.20],.024);
  }

  window.CampusBioFolkGallery={create};
})();
