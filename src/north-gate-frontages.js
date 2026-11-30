(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils,{patch}=window.CampusGeometry;
  const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
  // The blue-roofed corner and the long tower are separate footprints in the aerial view.
  const mall=[[-22.85,12.05],[-20.84,21.48],[-24.96,25.51],[-29.23,25.68],
    [-34.31,22.56],[-35.25,16.22],[-31.95,12.08],[-28.45,10.60]];
  const annex=[[-12.15,.74],[-12.8,10.6],[-16.3,17.43],[-22.7,17.43],[-27.35,13.4],[-28.04,.59]];
  const exchange={front:-14.85,back:-24.43,south:-17.0,north:9.42};
  const buildings=[
    [-39.7,8.2,13.6,7.4,11.2,-.14,0xcbbb9d],[-52.0,24.9,16.7,8.6,15.5,.02,0xbfb3a4],
    [-64.4,26.0,11.2,10.8,16.9,-.05,0xc6b9a7],[-72.9,22.2,8.3,7.8,15.4,-.12,0xc4b6a1],
    [-58.3,1.95,14.6,7.3,9.73,-.12,0xd2c2b0],[-71.5,4.4,12.50,7.6,10.38,-.21,0xc1b59e],
    [-18.5,92.6,8.7,10.2,6.16,.12,0xb7a798],[-30.9,94.1,11.5,8.3,8.42,.19,0xc4b49e],
    [-45.4,93.8,13.2,8.6,7.14,.18,0xb2a190],[-61.4,91.55,12.6,8.8,6.9,.11,0xc8bca9],
    [-49.8,46.9,13.5,5.4,3.21,.05,0xbab1a2],[-74.4,51.1,21.3,8.2,7.6,.12,0xbbaa93],
    [-19.5,135.7,17.64,8.3,7.12,.06,0xc4b6a1],[-39.28,136.8,16.85,7.16,8.45,.12,0xbeab98],
    [20.43,142.0,9.31,11.17,6.15,.035,0xc2b4a0],[35.32,143.05,10.36,10.49,7.7,.038,0xbeb5a6],
    [57.12,131.78,12.4,8.29,7.28,.21,0xb6aa99],[23.85,153.4,11.0,6.14,6.43,.08,0xc9b8a2],
  ];
  const parking=[[-22.84,29.61,.05],[-24.45,29.59,.07],[-26.49,29.6,.03],[-17.04,30.52,.05],
    [-16.51,28.58,Math.PI/2-.07],[-36.2,33.08,Math.PI-.06],[-39.22,33.08,Math.PI-.08],
    [-13.76,15.98,.021],[-6.9,76.25,.085],[5.68,84.24,Math.PI-.045],[-29.5,47.65,1.52]];
  const hillTint=(x,z)=>.5+.30*Math.sin(x*.28+z*.20)+.15*Math.sin(x*.12-z*.31);
  // Relative rise from the campus elevation grid, smoothed through the junction.
  const northGrade=z=>-.023+3.07*smoothstep(z,54,109)-.88*smoothstep(z,111,152);
  function hillHeight(x,z){
    if(x<12 || x>110 || z<60.3 || z>137.1)return -.20;
    const fade=smoothstep(x,17,32)*smoothstep(z,64.1+.10*Math.max(0,x-34),83);
    return northGrade(z)-.094+fade*(3.09+1.18*Math.sin(x*.07+z*.079)+.78*hillTint(x,z))*
      (1-.72*smoothstep(z,112,135));
  }

  function blocks(x,z){
    const inFootprint=outline=>{
      let inside=false;
      for(let i=0,j=outline.length-1;i<outline.length;j=i++){
        const [a,b]=outline[i],[u,v]=outline[j];
        if((b>z)!==(v>z) && x<(u-a)*(z-b)/(v-b)+a)inside=!inside;
      }
      return inside;
    };
    const inExchange=x>exchange.back && x<exchange.front && z>exchange.south && z<exchange.north;
    return inExchange||inFootprint(mall)||inFootprint(annex)||parking.some(([a,b,facing])=>{
      const u=x-a,v=z-b,cs=Math.cos(facing),sn=Math.sin(facing);
      return Math.abs(u*cs-v*sn)<.64 && Math.abs(u*sn+v*cs)<1.38;
    });
  }

  const mat=(name,color,map,extra={})=>new T.MeshStandardMaterial({name,color,map,roughness:.86,...extra});
  function cladding(name,tone,w,h){
    const m=mat(name,tone,null);
    m.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 finishPos;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        vec4 part=vec4(position,1.);
        #ifdef USE_INSTANCING
          part=instanceMatrix*part;
        #endif
        finishPos=(modelMatrix*part).xyz;`);
      s.fragmentShader="varying vec3 finishPos;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec3 slide=abs(dFdx(finishPos))+abs(dFdy(finishPos));
        vec2 p=vec2(slide.x>slide.z?finishPos.x:finishPos.z,finishPos.y)/vec2(${w.toFixed(3)},${h.toFixed(3)});
        p.x+=mod(floor(p.y),2.)*.5;
        vec2 run=fract(p),tile=floor(p);
        float cell=fract(sin(dot(tile,vec2(23.27,55.11)))*36339.65);
        float grain=fract(sin(dot(floor(finishPos*139.),vec3(76.13,13.17,28.91)))*4554.4);
        float edge=min(min(run.x,1.-run.x),min(run.y,1.-run.y));
        float t=smoothstep(.016,.045+.30*length(fwidth(p)),edge);
        float wash=.96+.05*sin(p.x*.23+finishPos.y*.91)+.055*cell+.039*grain;
        diffuseColor.rgb*=mix(.78,1.,t)*wash;`);
    };
    m.customProgramCacheKey=()=>`north-gate-cladding-${w}-${h}`;
    return m;
  }
  function mesh(group,name,g,m){
    const item=new T.Mesh(g,m);item.name=name;item.castShadow=item.receiveShadow=true;group.add(item);return item;
  }
  function solid(group,name,outline,bottom,top,m){
    const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
    const g=new T.ExtrudeGeometry(shape,{depth:top-bottom,steps:1,bevelEnabled:false});
    g.rotateX(-Math.PI/2);g.translate(0,bottom,0);return mesh(group,name,g,m);
  }
  function face(a,b,center){
    const w=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/w,dz=(b[1]-a[1])/w;
    const side=Math.sign(dz*(a[0]-center[0])-dx*(a[1]-center[1]));
    return {w,dx,dz,nx:dz*side,nz:-dx*side,angle:Math.atan2(-dz,dx),a};
  }
  function facadeBlock(box,edge,m,u,y,d,w,h,t){
    box(m,edge.a[0]+u*edge.dx+d*edge.nx,y,edge.a[1]+u*edge.dz+d*edge.nz,w,h,t,edge.angle);
  }
  function fascia(group,edge,u,y,d,w,h,label,background,ink){
    const canvas=document.createElement("canvas");canvas.width=896;canvas.height=176;
    const ctx=canvas.getContext("2d");ctx.fillStyle=background;ctx.fillRect(0,0,896,176);
    ctx.strokeStyle="rgba(255,255,255,.18)";ctx.strokeRect(12,11,872,154);
    ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=ink;
    ctx.font='600 109px "Microsoft YaHei", SimHei, sans-serif';ctx.fillText(label,448,94,845);
    const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;
    const sign=mesh(group,label,new T.PlaneGeometry(w,h),mat(label,0xffffff,tex,{side:T.DoubleSide,roughness:.76}));
    const angle=Math.atan2(edge.nx,edge.nz);
    sign.rotation.y=angle;
    sign.position.set(edge.a[0]+edge.dx*u+edge.nx*d,y,edge.a[1]+edge.dz*u+edge.nz*d);
    sign.castShadow=false;
  }

  function storefront(group,maps){
    const {box,rod,flush}=window.CampusGeometry.batch(group);
    const wall=cladding("凝聚新天地暖褐色面砖",0xbd947b,.36,.135),cream=mat("商场浅米色层间线脚",0xdad0bc,null);
    const deep=mat("店面窗洞和积影",0x514e49,null),plinth=mat("楼前灰色石材基座",0xa19b8b,maps.slabs);
    const glass=[0x384e53,0x475b5c,0x556663,0x4d5653].map((color,i)=>mat("沿街橱窗玻璃 "+i,color,null,{roughness:.24,metalness:.42,envMapIntensity:.61}));
    const grille=mat("楼外浅灰金属格栅",0x6b716f,null),streak=mat("暖灰窗框",0xa9a092,null);
    const metalRoof=mat("拐角蓝灰色折坡屋面",0x6887a1,null,{roughness:.46,metalness:.31});
    const cap=mat("屋面浅色沟口",0xbbc2c0,null);
    const silver=mat("橱窗不锈钢门把手",0x989e95,null,{roughness:.37,metalness:.62});
    const warmSign=mat("便利铺门楣底板",0x925140,null),mallMasonry=mat("门厅白灰色墙板",0xb7af9e,maps.slabs);
    const shutters=mat("部分档口灰白卷帘",0x88918a,null,{metalness:.31,roughness:.62});
    const signBacking=mat("沿街牌匾衬板",0xc5ab93,null);
    solid(group,"凝聚新天地沿街转角裙楼",mall,0,7.18,wall);
    solid(group,"沿街楼接向北侧停车场的连段",annex,0,7.99,wall);
    solid(group,"店面裙楼基脚",mall,-.015,.35,plinth);
    solid(group,"红砖连段屋檐",annex,7.87,8.12,cream);
    solid(group,"转角楼蓝屋顶浅色檐口",mall,7.04,7.29,cap);
    const roofCenter=[-27.78,18.76];
    const outer=mall.map(([x,z])=>[lerp(roofCenter[0],x,1.014),lerp(roofCenter[1],z,1.014)]);
    const ridges=outer.map(([x,z],i)=>[lerp(roofCenter[0],x,i%2===0?.45:.53),lerp(roofCenter[1],z,.41)]);
    const vertices=[];
    for(let i=0;i<outer.length;i++){
      const j=(i+1)%outer.length,[x,z]=outer[i],[a,b]=outer[j],[u,v]=ridges[i],[k,l]=ridges[j];
      vertices.push(x,7.26,z,a,7.26,b,u,8.43,v,a,7.26,b,k,8.43,l,u,8.43,v,
        u,8.43,v,k,8.43,l,roofCenter[0],8.76,roofCenter[1]);
      for(let j=0;j<=1;j++){
        const q=j===0?[x,z]:[a,b],r=j===0?[u,v]:[k,l];
        rod(grille,[q[0],7.30,q[1]],[r[0],8.45,r[1]],.035);
      }
      for(let j=1;j<Math.floor(Math.hypot(a-x,b-z)/.39);j++) {
        const f=j*.39/Math.hypot(a-x,b-z);
        rod(metalRoof,[lerp(x,a,f),7.285,lerp(z,b,f)],[lerp(u,k,f),8.454,lerp(v,l,f)],.012);
      }
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();
    metalRoof.side=T.DoubleSide;mesh(group,"凝聚新天地多折面蓝灰金属屋面",g,metalRoof);
    const signs=[["肯德基 KFC","#a43432","#fff1e3"],
      ["紫云西饼","#746450","#f9eddc"],["绝味鸭脖","#842f2a","#ffdeb0"]];
    for(const [footprint,center,isAnnex] of [[mall,roofCenter,false],[annex,[-20,9],true]])for(let e=0;e<footprint.length;e++){
      if(isAnnex && e===footprint.length-1)continue;
      const edge=face(footprint[e],footprint[(e+1)%footprint.length],center),w=edge.w;
      const bay=Math.ceil(w/1.93),step=w/bay;
      for(const y of [2.48,4.09,5.64,7.01])facadeBlock(box,edge,cream,w/2,y,.098,w+.09,.083,.23);
      if(e<4)facadeBlock(box,edge,plinth,w/2,2.18,.51,w+.19,.10,1.10);
      for(let j=0;j<bay;j++){
        const u=(j+.5)*step;
        const closed=(j*3+e*7+(isAnnex?4:0))%13===5;
        for(let f=0;f<4;f++){
          const y=f===0?1.08:2.99+(f-1)*1.57;
          const h=f===0?1.73:.96,pane=glass[(e+j*3+f)%glass.length];
          facadeBlock(box,edge,deep,u,y,.024,step-.24,h+.12,.108);
          facadeBlock(box,edge,pane,u,y-.027,.092,step-.37,h-.068,.042);
          for(const a of [-.28,.12,.31])facadeBlock(box,edge,streak,u+step*a,y,.127,.040,h,.051);
          facadeBlock(box,edge,cream,u,y-h*.49,.16,step-.19,.047,.34);
          if(f===0){
            facadeBlock(box,edge,plinth,u,.079,.26,step-.23,.098,.43);
            if(closed){
              facadeBlock(box,edge,shutters,u,y-.059,.145,step-.27,1.58,.065);
              for(let k=0;k<17;k++)facadeBlock(box,edge,grille,u,.29+k*.091,.183,step-.32,.011,.027);
            }
            for(const d of [-.11,.11])facadeBlock(box,edge,silver,u+d,y-.18,.177,.025,.166,.065);
            facadeBlock(box,edge,warmSign,u,1.94,.148,step-.22,.25,.112);
          }else if((f*3+j*5+e)%7===1){
            facadeBlock(box,edge,mallMasonry,u+step*.21,y-.48,.229,.29,.23,.30);
            facadeBlock(box,edge,grille,u+step*.21,y-.48,.388,.22,.16,.017);
          }
        }
        if(e<4)facadeBlock(box,edge,cream,j*step+.059,1.02,.37,.13,2.08,.28);
      }
      if(!isAnnex && e>0 && e<=signs.length){
        const [label,bg,fg]=signs[e-1];
        fascia(group,edge,w*.51,2.00,.25,Math.min(3.4,w-.55),.36,label,bg,fg);
      }
      if(isAnnex && e===0){
        facadeBlock(box,edge,signBacking,w*.55,2.37,.16,5.62,.52,.19);
        fascia(group,edge,w*.55,2.38,.272,5.55,.46,"凝聚新天地","#895b48","#f6e7d0");
      }
    }
    // Rooftop service screens are visible on the two wings from the junction.
    for(const [x,z] of [[-18.4,8.35],[-21.45,9.18],[-23.73,9.68],[-25.06,7.21],[-22.2,5.17]]){
      box(mallMasonry,x,8.28,z,.91,.39,.74);
      for(let i=0;i<5;i++)box(grille,x,8.14+i*.056,z+.383,.70,.011,.025);
    }
    flush();
  }

  function exchangeCenter(group,maps){
    const {box,put,rod,flush}=window.CampusGeometry.batch(group);
    const wall=cladding("国际学术交流中心灰褐色外墙",0x937b6c,.43,.21);
    const ribs=mat("国际学术交流中心浅灰竖肋",0xb8bec1,null);
    const sash=mat("学术交流中心窗格与窗台",0xa8a8a4,null);
    const recess=mat("学术交流中心深色洞口",0x413b37,null);
    const glazing=[0x435054,0x4f5b5b,0x596366].map(tone=>mat("学术交流中心后退窗面",tone,null,
      {roughness:.34,metalness:.23,side:T.DoubleSide}));
    const roof=mat("学术交流中心深色屋面",0x4c4d48,maps.slabs);
    const blue=mat("学术交流中心裙楼蓝灰挑檐",0x678fa5,null,{roughness:.52,metalness:.25,side:T.DoubleSide});
    const seams=mat("蓝灰挑檐屋面咬缝",0x557b96,null);
    const {front,back,south,north}=exchange;
    const middle=(south+north)/2,length=north-south,width=front-back,center=(front+back)/2;
    const base=8.15,storey=1.386,floors=16,parapet=base+storey*floors,setback=.285;
    box(wall,center,base*.5-.11,middle,width,base+.22,length);
    box(wall,center-setback*.5,(base+parapet)*.5,middle,width-setback,parapet-base,length-setback*2);
    box(roof,center,parapet+.03,middle,width+.05,.13,length+.03);
    const canopySouth=-16.90,canopyNorth=10.70,canopyWall=-14.95,canopyEdge=-11.88;
    const canopy=new T.PlaneGeometry(1,1);
    const canopyPosition=canopy.attributes.position;
    canopyPosition.setXYZ(0,canopyWall,8.35,canopySouth);
    canopyPosition.setXYZ(1,canopyEdge,7.85,canopySouth);
    canopyPosition.setXYZ(2,canopyWall,8.35,canopyNorth);
    canopyPosition.setXYZ(3,canopyEdge,7.85,canopyNorth);
    canopy.computeVertexNormals();
    mesh(group,"国际学术交流中心连续蓝色雨棚",canopy,blue);
    box(seams,canopyEdge,7.82,(canopySouth+canopyNorth)/2,.11,.12,canopyNorth-canopySouth);
    for(let z=canopySouth+.18;z<canopyNorth;z+=.56)
      rod(seams,[canopyWall,8.36,z],[canopyEdge,7.86,z],.016);
    const pane=new T.PlaneGeometry(1,1);
    const edges=[
      {a:[front,south],b:[front,north],n:[1,0],bays:16,yaw:Math.PI/2},
      {a:[front,north],b:[back,north],n:[0,1],bays:6,yaw:0},
      {a:[back,south],b:[front,south],n:[0,-1],bays:6,yaw:Math.PI},
    ];
    for(const {a,b,n,bays,yaw} of edges){
      const dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz),pitch=span/bays;
      const at=(bay,y,depth=0)=>[a[0]+dx*bay/bays+n[0]*depth,y,a[1]+dz*bay/bays+n[1]*depth];
      for(let bay=0;bay<=bays;bay++) {
        const columnW=bay%4===0?.31:.23;
        box(wall,...at(bay,(base+parapet)*.5,-.12),columnW+.10,parapet-base,.35,yaw);
        box(ribs,...at(bay,(base+parapet)*.5,.061),columnW,parapet-base+.10,.197,yaw);
      }
      for(let level=0;level<floors;level++){
        const y=base+storey*(level+.51);
        box(wall,...at(bays/2,y-.486,-.145),span,.262,.282,yaw);
        for(let bay=0;bay<bays;bay++){
          const station=bay+.5,windowW=pitch*.75,glass=glazing[(bay+level*5)%glazing.length];
          put(pane,recess,at(station,y,-setback+.009),[windowW+.085,.946,1],[0,yaw,0]);
          put(pane,glass,at(station,y+.034,-setback+.019),[windowW,.765,1],[0,yaw,0]);
          for(const u of [-.49,.07,.49])
            put(pane,sash,at(station+u*windowW/pitch,y+.034,-setback+.028),[.028,.785,1],[0,yaw,0]);
          put(pane,sash,at(station,y-.10,-setback+.030),[windowW+.048,.034,1],[0,yaw,0]);
          box(sash,...at(station,y-.398,-.123),windowW+.12,.046,.345,yaw);
        }
      }
      box(ribs,...at(bays/2,parapet+.515,.015),span+.11,.84,.15,yaw);
      box(sash,...at(bays/2,parapet+.96,.019),span+.16,.12,.27,yaw);
    }
    box(ribs,back,parapet+.50,middle,.15,.82,length);
    const skylight=new T.SphereGeometry(1,24,8,0,Math.PI*2,0,Math.PI/2);
    const skylightGlass=mat("交流中心屋面圆形玻璃罩",0x617d83,null,{roughness:.31,metalness:.37});
    put(skylight,skylightGlass,[center-.39,parapet+.20,4.70],[2.15,.85,2.15],[0,0,0]);
    for(let ring=0;ring<3;ring++){
      const h=.10+ring*.20,rad=2.16*Math.sqrt(1-(h/.85)**2);
      for(let j=0;j<24;j++){
        const a=j*Math.PI/12,b=a+Math.PI/12;
        rod(sash,[center-.39+rad*Math.cos(a),parapet+.205+h,4.7+rad*Math.sin(a)],
          [center-.39+rad*Math.cos(b),parapet+.205+h,4.7+rad*Math.sin(b)],.029);
      }
    }
    flush();
    for(const part of group.children)if(part.geometry===pane)part.castShadow=false;

    const canvas=document.createElement("canvas");canvas.width=1728;canvas.height=144;
    const ctx=canvas.getContext("2d");
    ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineJoin="round";
    ctx.font='bold 113px "Microsoft YaHei", SimHei, sans-serif';
    ctx.strokeStyle="#d7dde5";ctx.lineWidth=7;
    ctx.strokeText("三峡大学",302,73);ctx.fillStyle="#b05358";ctx.fillText("三峡大学",302,73);
    ctx.strokeText("国际学术交流中心",1091,73);ctx.fillStyle="#4086ad";ctx.fillText("国际学术交流中心",1091,73);
    const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;map.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(24,1.80),mat("国际学术交流中心楼顶题名",0xffffff,map,
      {side:T.DoubleSide,alphaTest:.34}));
    sign.name="国际学术交流中心楼顶题名";
    sign.rotation.y=Math.PI/2;sign.position.set(front+.19,parapet+.50,middle+.45);
    group.add(sign);
  }

  function backBuildings(group){
    const {box,flush}=window.CampusGeometry.batch(group);
    const frame=mat("街边住楼白色窗框",0xd1c6b5,null),glass=mat("街边住楼灰蓝玻璃",0x596967,null,{roughness:.36,metalness:.27});
    const pane=mat("住楼窗洞",0x5e564d,null),balcony=mat("住楼封阳台栏板",0x989e8d,null);
    const roof=mat("民居灰褐屋顶",0x635f56,null),duct=mat("外墙管道和空调罩",0xa99d8d,null);
    for(const [x,z,w,d,h,angle,color] of buildings){
      const body=cladding("黄河路米褐色楼墙",color,.40,.24), cs=Math.cos(angle),sn=Math.sin(angle),baseY=Math.max(0,northGrade(z));
      const at=(m,u,y,v,a,b,c)=>box(m,x+u*cs+v*sn,baseY+y,z-u*sn+v*cs,a,b,c,angle);
      at(body,0,h/2,0,w,h,d);
      at(roof,0,h+.07,0,w+.18,.15,d+.20);
      at(frame,0,h+.205,0,w+.27,.12,d+.29);
      at(body,w*.19,h+.40,-d*.13,w*.28,.51,d*.49);
      at(roof,w*.19,h+.70,-d*.13,w*.30,.12,d*.52);
      const levels=Math.round(h/1.52),floor=h/levels;
      for(const [wide,depth,turn] of [[w,d,0],[d,w,Math.PI/2]]){
        const bays=Math.max(4,Math.round(wide/1.28)),spacing=wide/bays;
        const place=(m,u,y,v,a,b,c)=>turn===0?at(m,u,y,v,a,b,c):
          box(m,x+v*cs-u*sn,baseY+y,z-v*sn-u*cs,a,b,c,angle+turn);
        for(const side of [-1,1])for(let row=0;row<levels;row++){
          const base=side*depth/2, y=(row+.55)*floor;
          for(let j=0;j<bays;j++){
            const u=(j+.5)*spacing-wide/2,large=(j+2)%3===0;
            place(pane,u,y,base+side*.026,spacing*(large?.86:.71),floor*.61,.065);
            place(glass,u,y,base+side*.070,spacing*(large?.77:.61),floor*.52,.039);
            place(frame,u-.05,y,base+side*.099,.036,floor*.54,.062);
            place(frame,u,y-floor*.295,base+side*.118,spacing*.82,.036,.19);
            if(large && levels>4){
              place(frame,u,y-floor*.36,base+side*.29,spacing*.88,.083,.66);
              place(balcony,u,y-floor*.21,base+side*.575,spacing*.84,.28,.09);
              place(frame,u,y-floor*.108,base+side*.625,spacing*.85,.05,.076);
            }else if((j*3+row*5)%8===0){
              place(duct,u+.18,y-floor*.295,base+side*.213,.27,.24,.25);
            }
          }
        }
      }
    }
    const sheet=mat("西湖路双跨蓝灰弧顶",0x66849a,null,{side:T.DoubleSide,metalness:.25,roughness:.54});
    const shedWall=cladding("西湖路矮楼浅灰墙",0xabaeaa,.43,.18);
    for(const [x,z,width,length] of [[-13.42,118.83,4.02,19.72],[-17.80,119.15,4.17,19.54],[-14.74,104.92,7.21,6.28]]){
      const half=width/2,base=northGrade(z),eave=base+2.22,g=new T.PlaneGeometry(width,length,35,35);
      g.rotateX(-Math.PI/2);g.translate(x,eave,z);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i++)p.setY(i,eave+.73*Math.sqrt(Math.max(0,1-((p.getX(i)-x)/half)**2))+.021*Math.sin(p.getZ(i)*38));
      g.computeVertexNormals();mesh(group,"西湖路沿线路边蓝灰屋顶",g,sheet);
      box(shedWall,x,base+1.04,z,width,2.37,length);
      for(const side of [-1,1]){
        box(frame,x+side*half,eave-.047,z,.078,.082,length+.12);
        for(let v=-length/2+.98;v<length/2-.28;v+=1.73){
          box(pane,x+side*(half+.033),base+1.40,z+v,.052,.85,1.34);
          box(glass,x+side*(half+.071),base+1.40,z+v,.035,.718,1.14);
          box(frame,x+side*(half+.092),base+1.40,z+v,.028,.745,.028);
        }
      }
    }
    flush();
  }

  function streetEdges(group,maps,hoarding){
    const {box,rod,put,flush}=window.CampusGeometry.batch(group);
    const stone=mat("坡脚灰褐挡墙块石",0xa49e89,maps.wall),metal=mat("街对侧蓝灰色工程围挡",0x607775,null);
    const cap=mat("围挡与石墙浅灰压顶",0xb9b5a4,null),earth=mat("黄河路对侧红褐场坪",0x8e7762,maps.quay,{side:T.DoubleSide});
    const grass=mat("黄河路对角的缓坡林地",0x65754b,maps.lawn,{vertexColors:true,side:T.DoubleSide});
    const concrete=mat("对街场地混凝土台座",0xa6a095,maps.slabs),steel=mat("工地塔吊旧黄漆",0xa18b60,null);
    const outline=[[13.2,76.55],[23.25,68.88],[29.10,65.41],[34.35,63.82],[43.21,64.35],[59.0,67.1],[67.0,70.1]];
    for(let i=1;i<outline.length;i++){
      const [a,b]=[outline[i-1],outline[i]],e=face(a,b,[48,90]);
      const landing=northGrade((a[1]+b[1])/2),height=.26+.058*Math.max(0,a[0]-19);
      facadeBlock(box,e,stone,e.w/2,landing+height/2,0,e.w+.05,height+.17,.44);
      facadeBlock(box,e,cap,e.w/2,landing+height+.10,0,e.w+.045,.066,.57);
    }
    const hill=new T.PlaneGeometry(98,77,71,58);hill.rotateX(-Math.PI/2);hill.translate(61,0,98.8);
    const p=hill.attributes.position,uv=hill.attributes.uv,colors=[],color=new T.Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),v=hillTint(x,z);
      p.setY(i,hillHeight(x,z));uv.setXY(i,x/2.6,z/2.6);
      color.setRGB(lerp(.58,.79,v),lerp(.65,.87,v),lerp(.46,.68,v));colors.push(color.r,color.g,color.b);
    }
    hill.setAttribute("color",new T.Float32BufferAttribute(colors,3));hill.computeVertexNormals();
    mesh(group,"黄河路路北层叠林坡",hill,grass).castShadow=false;
    const track=window.CampusGeometry.makeCorridor([[32.2,61.7],[28.8,67.8],[24.7,73.6],[20.75,80],
      [20.38,91.27],[24.12,101],[32.1,109.7],[40.64,117.1],[43.5,125]],hillHeight,.61);
    const trackShade=mat("坡地土色小路",0x95836c,maps.quay,{side:T.DoubleSide});
    window.CampusGeometry.strip(group,"黄河路坡地里蜿蜒的土路",track.samples,()=>-.77,()=>.77,
      (_p,_d,_i,x,z)=>hillHeight(x,z)+.034,trackShade);

    patch(group,"东北角施工场坪",hoarding,zonedHeight,earth);
    function zonedHeight(_x,z){return Math.max(0,northGrade(z))*.72+.006;}
    for(let i=0;i<hoarding.length-1;i++){
      const a=hoarding[i],b=hoarding[i+1],e=face(a,b,[-37,70]);
      const count=Math.ceil(e.w/1.41),bay=e.w/count;
      for(let j=0;j<count;j++){
        const u=(j+.5)*bay,y=zonedHeight(0,a[1]+e.dz*u);
        facadeBlock(box,e,concrete,u,y+.093,0,bay+.045,.26,.22);
        facadeBlock(box,e,metal,u,y+.744,0,bay+.045,1.18,.129);
        facadeBlock(box,e,cap,u,y+1.346,0,bay+.049,.065,.165);
        facadeBlock(box,e,cap,u-bay*.5,y+.754,.071,.037,1.17,.069);
      }
    }
    for(const [x,z,w,d,h] of [[-22,65,6.9,6.2,1.15],[-20.4,70.46,5.5,7.4,1.57],[-27.0,74.9,9.21,4.7,.72],
      [-46.5,67.18,6.93,3.31,.56],[-51.5,69.15,2.53,5.6,1.22],[-39.54,77.07,7.02,5.09,.48]]) {
      const y=zonedHeight(x,z);
      box(concrete,x,y+h/2,z,w,h,d,.14);
      for(const u of [-w*.41,w*.41])for(const v of [-d*.34,d*.34])rod(cap,[x+u,y+h,z+v],[x+u,y+h+.87,z+v],.015);
    }
    const rubble=new T.IcosahedronGeometry(1,1);
    for(let i=0;i<6;i++){
      const x=-46.8-i*1.67,z=82.34+.62*Math.sin(i*1.49),h=.51+.18*i;
      put(rubble,earth,[x,zonedHeight(x,z)+.13,z],[2.6,h,2.3],[0,i*.41,0]);
    }
    const cx=-34.54,cz=75.68,ch=11.30;
    for(const [x,z] of [[cx-.23,cz-.23],[cx+.23,cz-.23],[cx+.23,cz+.23],[cx-.23,cz+.23]]){
      rod(steel,[x,.21,z],[x,ch+.81,z],.036);
      for(let y=.50;y<ch;y+=.67){
        rod(steel,[x,y,z],[2*cx-x,y,2*cz-z],.021);
        rod(steel,[x,y,z],[2*cx-x,y+.63,z],.019);
      }
    }
    rod(steel,[cx-11.3,ch,cz],[cx+5.8,ch,cz],.07);
    rod(steel,[cx-10.2,ch+.62,cz],[cx+5.8,ch+.62,cz],.035);
    for(let x=cx-10.2;x<cx+5.7;x+=.89)rod(steel,[x,ch,cz],[x+.87,ch+.62,cz],.023);
    rod(cap,[cx-8.7,ch,cz],[cx-8.7,ch-3.8,cz],.009);
    flush();
  }

  function parkedCars(group){
    const colors=[0xd6d6ce,0x5b6b70,0xc6bda8,0x652b31,0xb2bac2,0x39434a];
    const body=colors.map(color=>mat("停放车辆车身漆",color,null,{roughness:.42,metalness:.25}));
    const {put,box,flush}=window.CampusGeometry.batch(group);
    const rubber=mat("轮胎",0x30312f,null), hubs=mat("轮毂与车窗饰条",0x898d85,null,{metalness:.38});
    const glass=mat("停车车辆挡风玻璃",0x475153,null,{roughness:.26,metalness:.37}),red=mat("尾灯红罩",0x8f3530,null);
    const lights=mat("车灯透镜",0xcac6ac,null);
    const sideProfile=(points,w)=>{
      const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)));
      const g=new T.ExtrudeGeometry(shape,{depth:w,bevelEnabled:true,bevelSegments:2,steps:1,bevelThickness:.057,bevelSize:.053});
      g.translate(0,0,-w/2);g.rotateY(Math.PI/2);return g;
    };
    const shell=sideProfile([[-1.15,.17],[-1.12,.45],[-.78,.52],[-.55,.51],[.49,.52],[.70,.45],[1.05,.42],[1.15,.19]],.91);
    const cab=sideProfile([[-.63,.52],[-.36,.79],[.34,.81],[.64,.53]],.78);
    const tire=new T.CylinderGeometry(.194,.194,.102,14),rim=new T.CylinderGeometry(.106,.106,.02,10);
    for(const [i,[x,z,theta]] of parking.entries()){
      const sn=Math.sin(theta),cs=Math.cos(theta),car=body[i%body.length],lift=z>58?northGrade(z)+.004:.028;
      const at=(u,y,v)=>[x+u*cs+v*sn,y+lift,z-u*sn+v*cs];
      const scale=.94+.11*Math.sin(i*4.28);
      put(shell,car,at(0,0,0),[scale,1,scale],[0,theta,0]);
      put(cab,glass,at(0,0,0),[scale,1,scale],[0,theta,0]);
      box(car,...at(0,.824,.02),.74*scale,.045,.69*scale,theta);
      for(const side of [-1,1]){
        box(car,...at(side*.443*scale,.608,.02),.044,.268,.065,theta);
        box(red,...at(side*.316,.372,-1.169*scale),.192,.078,.021,theta);
        box(lights,...at(side*.321,.383,1.179*scale),.193,.078,.024,theta);
        for(const ax of [-.735,.735]){
          put(tire,rubber,at(side*.45*scale,.201,ax*scale),[1,1,1],[0,theta,Math.PI/2]);
          put(rim,hubs,at(side*.508*scale,.201,ax*scale),[1,1,1],[0,theta,Math.PI/2]);
        }
      }
    }
    flush();
  }

  function build(parent,maps,{hoarding}){
    const group=new T.Group();group.name="北大门街角建筑与山坡";parent.add(group);
    storefront(group,maps);
    const tower=new T.Group();tower.name="三峡大学国际学术交流中心";group.add(tower);
    exchangeCenter(tower,maps);
    backBuildings(group);
    streetEdges(group,maps,hoarding);
    parkedCars(group);
  }

  window.CampusNorthGateFrontages={build,blocks,hillHeight,northGrade};
})();
