(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;

  function create({inPlan,link,beside,widthLink,makeCorridor,strip,patch,mesh,field}){
    const plan=(x,z)=>inPlan([x,z]);
    const foodJoin=link.nearest(...plan(907.2,866.8)).s;
    const sportJoin=link.nearest(...plan(851.8,966.0)).s;
    const campusRow=link.row(foodJoin),sportsRow=link.row(sportJoin);
    const mouth=(row,side)=>beside(row,side*(widthLink(row)+1.12));
    const aimAt=(y,x,z)=>{const [u,v]=plan(x,z);return [u,y,v];};
    const foodDoor=plan(876.6,875.7),dormDoor=plan(928.9,876.10);
    const apron=[[852.35,854.8],[899.8,854.7],[901.7,860.2],[901.4,872.95],
      [896.9,875.65],[856.6,875.7],[851.5,872.8]].map(inPlan);
    const rectangle={left:plan(787.25,0)[0],right:plan(845.4,0)[0],
      north:plan(0,853.7)[1],south:plan(0,962.15)[1]};
    const gateZ=plan(0,956.15)[1],gateHalf=1.52;
    const fieldY=field.y;
    const foodFloor=(x,z)=>campusRow.y+.021+.0060*(x-campusRow.x)+.0075*(z-campusRow.z);
    const dormFloor=2.13;

    const forecourt=makeCorridor([mouth(campusRow,-1),...[[902,865.8],[898,865],[894,864.7]].map(inPlan)],
      (x,z,t)=>lerp(campusRow.y+.010,foodFloor(x,z),smoothstep(t,.12,.82)),.34);
    const dorm=makeCorridor([mouth(campusRow,1),...[[914.8,867.7],[918.1,870.4],[919.6,876.0],
      [923.3,879.6],[927.2,880.35],[928.65,880.25]].map(inPlan)],
      (x,z,t)=>lerp(campusRow.y+.018,dormFloor,smoothstep(t,.08,.89)),.30);
    const sport=makeCorridor([mouth(sportsRow,-1),...[[849.3,957.40],[848.35,956.49],
      [845.40,956.15],[842.74,956.08],[840.6,954.15],[838.25,949.40],[835.5,945.9]].map(inPlan)],
      (x,z,t)=>lerp(sportsRow.y+.012,fieldY+.024,smoothstep(t,.06,.62)),.30);
    const paths=[{path:forecourt,w:1.58,id:"qinyuan-canteen"},{path:dorm,w:1.07,id:"qinyuan-dorm"},
      {path:sport,w:1.13,id:"qinyuan-track-gate"}];

    function inPolygon(x,z,points){
      let inside=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const [a,b]=points[i],[c,d]=points[j];
        if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
      }
      return inside;
    }
    const inField=(x,z,pad=0)=>x>rectangle.left+pad && x<rectangle.right-pad &&
      z>rectangle.north+pad && z<rectangle.south-pad;
    const inDoorApron=(x,z)=>Math.abs(x-dormDoor[0])<2.2 && z>dormDoor[1]-.04 && z<dormDoor[1]+5.29;
    function sample(x,z,margin){
      for(const {path,w,id} of paths){
        const p=path.nearest(x,z);
        if(p && Math.abs(p.d)<w-margin)return {id,y:p.y};
      }
      if(inPolygon(x,z,apron))return {id:"qinyuan-canteen",y:foodFloor(x,z)};
      if(inDoorApron(x,z))return {id:"qinyuan-dorm",y:dormFloor};
      if(inField(x,z,margin+.19)){
        const nearGate=x>rectangle.right-4.1 && Math.abs(z-gateZ)<3.0;
        return {id:nearGate?"qinyuan-track-gate":"qinyuan-running-track",y:fieldY+.019};
      }
      return null;
    }
    const height=(x,z)=>sample(x,z,0)?.y??null;
    const region=(x,z)=>sample(x,z,.105)?.id??null;
    const isCrossing=p=>Math.abs(p.s-foodJoin)<1.40 || Math.abs(p.s-sportJoin)<1.12;
    const crossingStations=[foodJoin,sportJoin];

    function cut(x,z,raw,outer){
      if(x<rectangle.left-32 || x>78 || z<278 || z>437)return raw;
      for(const {path,w} of paths){
        const p=path.nearest(x,z);
        if(!p)continue;
        const reach=w+(outer?14.1:1.14),drop=outer?.92:.19;
        const amount=1-smoothstep(Math.sqrt(p.error),reach,reach+(outer?9.6:4.8));
        raw=lerp(raw,outer?Math.min(raw,p.y-drop):p.y-drop,amount);
      }
      const foodGap=Math.max(plan(851.8,0)[0]-x,x-plan(899.8,0)[0],plan(0,854.7)[1]-z,z-plan(0,875.7)[1]);
      const sportGap=Math.max(rectangle.left-x,x-rectangle.right,rectangle.north-z,z-rectangle.south);
      const dormGap=Math.max(Math.abs(x-dormDoor[0])-2.19,dormDoor[1]-z,z-dormDoor[1]-5.29);
      for(const [gap,floor] of [[foodGap,foodFloor(x,z)],[sportGap,fieldY],[dormGap,dormFloor]]){
        const spread=outer?14.1:1.22;
        if(gap>spread+8.3)continue;
        const target=outer?Math.min(raw,floor-.97):floor-.19;
        raw=lerp(raw,target,1-smoothstep(gap,spread,spread+8.3));
      }
      return raw;
    }

    const station=(pose,target,place,hint)=>({x:pose[0],z:pose[1],look:target,place,hint,section:"river"});
    const gateView=sport.row(sport.length*.179);
    const trackView=plan(837.15,936.3),trackAim=plan(837.5,908.8);
    const stops={
      "qinyuan-canteen":station(plan(880.7,867.1),aimAt(2.12,876.6,878.3),"沁苑 · 食堂北侧前场",
        "沿浅灰铺装可到食堂门前，回到路口可去学生公寓"),
      "qinyuan-dorm":station(plan(928.7,880.5),aimAt(dormFloor+1.02,928.9,875.9),"沁苑 · 学生公寓门前",
        "沿院路折返回到沁苑人行道，可过路去食堂"),
      "qinyuan-track-gate":station([gateView.x,gateView.z],aimAt(fieldY+.99,839.3,955.38),
        "沁苑运动场 · 东南入口","沿入口坡道下到跑道，可顺着白色分道线绕场一圈"),
      "qinyuan-running-track":station(trackView,[trackAim[0],fieldY+1.05,trackAim[1]],
        "沁苑运动场 · 跑道","沿红色跑道绕场，从东南侧入口可回到沁苑人行道"),
    };

    const material=(name,color,opt={})=>new T.MeshStandardMaterial({name,color,roughness:.86,...opt});
    function sign(group,words,x,y,z,width,h,side,colors){
      const [background,ink]=colors;
      let face=material(words.join(" "),background);
      if(typeof document!=="undefined"){
        const bitmap=document.createElement("canvas");bitmap.width=512;bitmap.height=words.length>1?160:110;
        const ctx=bitmap.getContext("2d");
        ctx.fillStyle="#"+background.toString(16).padStart(6,"0");ctx.fillRect(0,0,bitmap.width,bitmap.height);
        ctx.fillStyle="#"+ink.toString(16).padStart(6,"0");ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.font=`bold ${words.length>1?46:65}px 'Microsoft YaHei','Noto Sans SC',sans-serif`;
        words.forEach((word,i)=>ctx.fillText(word,256,bitmap.height*(i+.5)/words.length,466));
        const map=new T.CanvasTexture(bitmap);map.colorSpace=T.SRGBColorSpace;
        face=material(words.join(" "),0xf2f2ec,{map});
      }
      const board=new T.Mesh(new T.PlaneGeometry(width,h),face);
      board.position.set(x,y,z);board.rotation.y=side;board.name=face.name;
      group.add(board);
      return board;
    }

    function buildings(group){
      const b=window.CampusYifuBuilding.batch(group),{box}=b;
      const wall=material("沁苑食堂浅色灰墙",0xb0aa9b),base=material("沁苑食堂灰色墙裙",0x777971);
      const pale=material("沁苑食堂檐板",0xc3beb1),roof=material("沁苑食堂深灰屋顶",0x595952);
      const plate=material("沁苑食堂灰色柱",0xa3a297),glass=material("沁苑食堂深框玻璃",0x4b6267,{roughness:.38});
      const doorFrame=material("沁苑食堂深色门框",0x525e59);
      const doorGlass=material("沁苑食堂入口侧玻璃",0x6e8c86,{roughness:.28,transparent:true,opacity:.27,depthWrite:false});
      const inside=material("沁苑食堂室内墙",0xc6c5bb),counter=material("沁苑食堂不锈钢台",0x85908d,{metalness:.29});
      const light=material("沁苑食堂顶灯",0xe2e5dc,{emissive:0xaba997,emissiveIntensity:.5});
      const dormWall=material("沁苑公寓米灰立面",0xc1b7a6),roofline=material("沁苑公寓遮檐",0x6b6b5f);
      const [fx,fz]=foodDoor,fy=foodFloor(fx,fz);
      const set=(m,x,z,y,w,h,d)=>box(m,x,fy+y,z,w,h,d);
      const front=fz+.16;
      set(wall,fx,fz+15.1,3.5,47.0,7.25,27.1);
      set(wall,fx-20.1,fz+24.6,2.55,10.7,5.2,20.1);
      set(wall,fx+21.2,fz+24.3,2.61,10.5,5.31,20.7);
      set(roof,fx,fz+15.35,7.18,47.3,.34,27.6);
      set(roof,fx-20.1,fz+24.6,5.21,10.9,.24,20.4);
      set(roof,fx+21.2,fz+24.3,5.34,10.74,.26,21.0);
      set(pale,fx,front,4.94,47.0,3.89,.68);
      for(const side of [-1,1]){
        set(wall,fx+side*13.23,front,1.57,20.54,3.22,.62);
        set(base,fx+side*13.23,front-.362,.265,20.54,.52,.113);
      }
      for(let i=-11;i<=11;i++){
        const x=fx+i*1.925;
        set(plate,x,front-.371,4.52,1.63,1.20,.11);
        set(glass,x,front-.44,4.55,1.40,.99,.061);
        set(pale,x,front-.48,4.55,.049,1.0,.058);
        if(Math.abs(i)<3)continue;
        set(plate,x,front-.342,1.61,1.70,1.53,.10);
        set(glass,x,front-.414,1.62,1.45,1.30,.065);
        set(pale,x,front-.466,1.63,.05,1.31,.065);
      }
      for(const dx of [-2.94,-1.02,1.02,2.94])set(plate,fx+dx,front-.18,1.45,.078,2.84,.18);
      for(const side of [-1,1]){
        set(doorGlass,fx+side*1.96,front-.225,1.16,1.78,2.25,.035);
        for(const u of [1.08,2.85])set(doorFrame,fx+side*u,front-.253,1.19,.067,2.32,.098);
        for(const h of [.095,2.279])set(doorFrame,fx+side*1.96,front-.253,h,1.86,.067,.098);
        set(counter,fx+side*1.25,front-.333,1.19,.066,.344,.057);
      }
      set(inside,fx,front+1.01,1.45,5.61,2.89,.09);
      set(counter,fx,front+.77,.51,4.77,.99,.38);
      for(const dx of [-1.5,1.5])set(light,fx+dx,front+.72,2.68,1.20,.045,.18);
      set(pale,fx,front-1.02,2.91,7.60,.217,2.59);
      set(base,fx,front-2.352,3.11,5.69,.47,.114);
      set(base,fx,front-.09,2.39,6.72,.114,.12);
      set(pale,fx,front-.80,.032,6.9,.12,1.35);
      sign(group,["沁 苑 食 堂"],fx,fy+3.11,front-2.414,5.58,.43,Math.PI,[0x51534e,0xf8f3e3]);
      const [dx,dz]=dormDoor,dy=dormFloor,dormZ=dz-5.36;
      box(dormWall,dx,dy+3.77,dormZ,29.0,7.86,10.5);
      box(roofline,dx,dy+7.78,dormZ,29.36,.297,10.75);
      for(const side of [-1,1])for(let level=0;level<5;level++){
        const y=dy+.96+level*1.43,z=dormZ+side*5.28;
        for(let u=-12.5;u<=12.5;u+=1.56){
          if(side===1 && level===0 && Math.abs(u)<1.3)continue;
          box(plate,dx+u,y,z,1.11,.910,.080);
          box(glass,dx+u,y+.017,z+side*.047,.969,.776,.045);
          box(pale,dx+u+.130,y+.020,z+side*.076,.041,.789,.041);
          box(pale,dx+u,y-.47,z+side*.108,1.18,.095,.27);
        }
        box(pale,dx,y-.63,z,29.05,.11,.21);
      }
      box(base,dx,dy+1.02,dz-.095,2.58,2.07,.187);
      box(glass,dx,dy+.987,dz+.012,2.18,1.87,.081);
      for(const u of [-.73,0,.73])box(pale,dx+u,dy+.984,dz+.063,.046,1.88,.091);
      box(pale,dx,dy+2.19,dz+.77,3.57,.205,1.58);
      box(base,dx,dy+2.36,dz+1.58,3.23,.36,.091);
      sign(group,["沁苑学生公寓"],dx,dy+2.36,dz+1.63,3.15,.326,0,[0x656b64,0xf1ecd9]);
      b.flush();
    }

    function fieldModel(group,materials){
      const outside=material("沁苑运动场场边草地",0x6c754b,{map:materials.grass.map,side:T.DoubleSide});
      const surfaceBias=(priority)=>({side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-priority,polygonOffsetUnits:-priority});
      const rubber=material("沁苑运动场砖红塑胶",0xad574c,{map:materials.asphalt.map,...surfaceBias(1)});
      const turf=material("沁苑运动场深浅草带",0x668657,{map:materials.grass.map,vertexColors:true,...surfaceBias(2)});
      const sand=material("沁苑运动场浅色沙面",0xb0a486,{map:materials.grass.map,...surfaceBias(2)});
      const white=material("沁苑运动场白色分道线",0xddd9cb,surfaceBias(3));
      const {left,right,north,south}=rectangle;
      patch(group,"沁苑运动场外缘草面",[[left,north],[right,north],[right,south],[left,south]],()=>fieldY-.012,outside);
      const ring=r=>Array.from({length:82},(_,j)=>{
        const start=j<41,i=start?j:j-41,a=(start?0:Math.PI)+i*Math.PI/40;
        return [field.x+Math.cos(a)*r,field.z+(start?-field.straight:field.straight)-Math.sin(a)*r];
      });
      patch(group,"沁苑运动场红色环道",ring(field.rx),()=>fieldY+.010,rubber);
      const halfW=18.4,halfZ=29.8,fx=field.x,fz=field.z;
      const bands=[],bandUV=[],bandColors=[];
      for(let i=0;i<12;i++){
        const a=fz-halfZ+i*halfZ/6,b=a+halfZ/6,left=fx-halfW,right=fx+halfW;
        const shade=i%2===0?1:.70;
        for(const [x,z] of [[left,a],[left,b],[right,a],[left,b],[right,b],[right,a]]) {
          bands.push(x,fieldY+.021,z);
          bandUV.push(x/2.55,z/2.55);
          bandColors.push(shade,shade,shade);
        }
      }
      const pitch=mesh(group,"沁苑运动场绿地",bands,bandUV,turf);
      pitch.geometry.setAttribute("color",new T.Float32BufferAttribute(bandColors,3));
      for(const side of [-1,1])patch(group,"沁苑运动场南弯浅色扇区",
        [[3.2,30.2],[17.2,30.2],[11.2,38.3],[5.2,40.2]].map(([x,z])=>[fx+side*x,fz+z]),()=>fieldY+.019,sand);
      patch(group,"沁苑运动场北侧直道",[[fx-20.8,fz-50.6],[fx+16.0,fz-50.6],
        [fx+16.0,fz-49.02],[fx-20.8,fz-49.02]],()=>fieldY+.010,rubber);
      patch(group,"沁苑运动场北侧沙坑",[[fx+15.7,fz-50.75],[fx+20.2,fz-50.75],
        [fx+20.2,fz-48.92],[fx+15.7,fz-48.92]],()=>fieldY+.017,sand);
      const markings=[],uv=[];
      function mark(points){
        for(const [x,z] of points){markings.push(x,fieldY+.036,z);uv.push(x/2.5,z/2.5);}
      }
      for(let i=0;i<=8;i++){
        const a=ring(19.88+i*.692),b=ring(19.91+i*.692);
        for(let j=0;j<a.length;j++){
          const k=(j+1)%a.length;mark([a[j],b[k],b[j],a[j],a[k],b[k]]);
        }
      }
      function line(x,z,X,Z,w=.044){
        const d=Math.hypot(X-x,Z-z),a=-(Z-z)/d*w,b=(X-x)/d*w;
        const p=[x+a,z+b],q=[X+a,Z+b],r=[X-a,Z-b],s=[x-a,z-b];mark([p,q,r,p,r,s]);
      }
      for(const side of [-1,1]){
        line(fx-halfW,fz+side*halfZ,fx+halfW,fz+side*halfZ);
        line(fx+side*halfW,fz-halfZ,fx+side*halfW,fz+halfZ);
        line(fx-7.4,fz+side*halfZ,fx-7.4,fz+side*(halfZ-7.6));
        line(fx+7.4,fz+side*halfZ,fx+7.4,fz+side*(halfZ-7.6));
        line(fx-7.4,fz+side*(halfZ-7.6),fx+7.4,fz+side*(halfZ-7.6));
      }
      line(fx-halfW,fz,fx+halfW,fz);
      for(let i=0;i<48;i++){
        const a=i*Math.PI/24,b=(i+1)*Math.PI/24;
        line(fx+4.85*Math.cos(a),fz+4.85*Math.sin(a),fx+4.85*Math.cos(b),fz+4.85*Math.sin(b));
      }
      mesh(group,"沁苑运动场跑道和球场白线",markings,uv,white);

      const b=window.CampusYifuBuilding.batch(group),{box,rod}=b;
      const rail=material("沁苑运动场细钢网围栏",0x748173),stone=material("沁苑运动场围栏基础",0x9a9a89);
      function fence(x,z,X,Z){
        const run=Math.hypot(X-x,Z-z),dx=(X-x)/run,dz=(Z-z)/run,y=fieldY-.037;
        const rows=Math.ceil(run/2.28),span=run/rows,angle=Math.atan2(dx,dz);
        box(stone,(x+X)*.5,y-.005,(z+Z)*.5,.22,.12,run,angle);
        for(let i=0;i<=rows;i++){
          const a=x+dx*i*span,c=z+dz*i*span;
          box(rail,a,y+.757,c,.062,1.51,.069);
          if(i===rows)continue;
          for(const h of [.18,.81,1.49])box(rail,a+dx*span/2,y+h,c+dz*span/2,.027,.021,span,angle);
          for(let j=1;j<11;j++)box(rail,a+dx*span*j/11,y+.821,c+dz*span*j/11,.012,1.355,.013);
        }
      }
      fence(left,north,right,north);fence(left,north,left,south);fence(left,south,right,south);
      fence(right,north,right,gateZ-gateHalf);fence(right,gateZ+gateHalf,right,south);
      for(const side of [-1,1]){
        const z=fz+side*(halfZ-.35);
        for(const x of [fx-1.95,fx+1.95])rod(white,[x,fieldY+.021,z],[x,fieldY+1.35,z],.036);
        rod(white,[fx-1.95,fieldY+1.35,z],[fx+1.95,fieldY+1.35,z],.036);
        for(const x of [fx-1.95,fx+1.95])rod(rail,[x,fieldY+1.35,z],[x,fieldY+.064,z+side*.97],.019);
      }
      box(stone,right-.055,fieldY+.106,gateZ-gateHalf-.16,.34,.34,.36);
      box(rail,right-.055,fieldY+.94,gateZ-gateHalf-.16,.071,1.74,.063);
      sign(group,["沁苑运动场"],right+.025,fieldY+1.51,gateZ-gateHalf-.66,1.34,.30,Math.PI/2,[0x4a6760,0xeeeede]);
      b.flush();
    }

    function build(parent,materials){
      const group=new T.Group();group.name="沁苑学生生活区";parent.add(group);
      const paving=material("沁苑院路浅灰铺地",0xaba696,{map:materials.stone.map,side:T.DoubleSide});
      const curb=material("沁苑院路浅色路缘",0xb4b1a1,{side:T.DoubleSide});
      patch(group,"沁苑食堂北侧前场铺地",apron,foodFloor,paving);
      const [dx,dz]=dormDoor;
      patch(group,"沁苑公寓门前平台",[[dx-2.2,dz],[dx+2.2,dz],[dx+2.2,dz+5.29],[dx-2.2,dz+5.29]],()=>dormFloor,paving);
      for(const {path,w,id} of paths){
        const label={"qinyuan-canteen":"沁苑食堂接入步道","qinyuan-dorm":"沁苑学生公寓院路",
          "qinyuan-track-gate":"沁苑运动场入口坡道"}[id];
        strip(group,label,path.samples,()=>-w,()=>w,p=>p.y,paving);
        for(const side of [-1,1]){
          strip(group,label+"路缘",path.samples,()=>side*w,()=>side*(w+.11),p=>p.y+.005,curb);
          strip(group,label+"侧石",path.samples,()=>side*(w+.11),()=>side*(w+.11),(p,d,i)=>p.y-(i?0:.135),curb);
        }
      }
      const board=plan(902.9,860.8),pY=foodFloor(...board);
      const face=sign(group,["沁苑食堂 →","← 学生公寓"],board[0],pY+1.48,board[1],1.37,.63,Math.PI,[0x52625c,0xf0ede1]);
      const b=window.CampusYifuBuilding.batch(group),pole=material("沁苑步行导视支架",0x686f66);
      b.box(pole,face.position.x,pY+.73,face.position.z+.026,.076,1.54,.079);
      b.flush();
      fieldModel(group,materials);buildings(group);
    }

    return {height,region,cut,isCrossing,crossingStations,stops,build,paths,rectangle,gateZ};
  }

  window.CampusQinyuanLife={create};
})();
