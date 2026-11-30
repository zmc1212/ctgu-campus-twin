(() => {
  const T = window.THREE;
  const box = new T.BoxGeometry(1,1,1);
  const pose = new T.Object3D();

  function finishes(samples) {
    const finish=(color,roughness=.79,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const plaster=finish(0xe2dfd3), chalk=finish(0xeae8df), mosaic=finish(0xd4d4c8);
    function masonry(mat,tiles) {
      mat.onBeforeCompile=s=>{
        s.vertexShader="varying vec3 wallP;\n"+s.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\nwallP=(instanceMatrix*vec4(position,1.)).xyz;");
        s.fragmentShader="varying vec3 wallP;\n"+s.fragmentShader.replace("#include <color_fragment>",
          "#include <color_fragment>\nvec2 p=vec2(wallP.x+wallP.z,wallP.y);"+
          (tiles ? "vec2 q=p/vec2(.058,.031);" : "vec2 q=p/vec2(2.7,1.86);")+
          "vec2 res=fwidth(q), gap=abs(fract(q+.5)-.5);"+
          "vec2 joint=(1.-smoothstep(vec2(.012),.038+res,gap))*(1.-smoothstep(vec2(.18),vec2(.65),res));"+
          "float grain=sin(p.x*5.3+sin(p.y*.42))*sin(p.y*.79+p.x*1.34);"+
          "float drip=pow(.5+.5*sin(p.x*16.8+1.7*sin(p.x*3.2)),5.)*exp(-fract(-p.y/1.86)*5.);"+
          "diffuseColor.rgb*=1.-.105*max(joint.x,joint.y)+.022*grain-.046*drip;");
      };
      mat.customProgramCacheKey=()=>tiles?"avenue-mosaic":"avenue-plaster";
    }
    masonry(plaster,false);masonry(chalk,false);masonry(mosaic,true);
    const glazing=[0x536668,0x697a79,0x88989a,0x425658].map(c=>finish(c,.21,.38));
    const tower=finish(0x456c78,.15,.53), mirror=finish(0x89999a,.15,.61);
    for(const m of [...glazing,tower,mirror]) m.envMapIntensity=1.24;
    const rooms={};
    for(const key of ["galleryRoom","galleryGlass","informationRoom","informationGlass","entryGlass","stairGlass"]) {
      const mat=finish(key==="stairGlass"?0xa6c2c8:0xb6c0bc,key==="stairGlass"?.23:.41,.22);
      mat.map=samples[key];mat.envMapIntensity=.85;mat.userData.courtWindow=true;
      mat.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace("#include <output_fragment>",
          "#ifdef USE_ENVMAP\nvec3 reflectedCourt=getIBLRadiance(normalize(vViewPosition),normal,.12);"+
          "outgoingLight=mix(outgoingLight,reflectedCourt*vec3(.79,.88,.89),.24);\n#endif\n#include <output_fragment>");
      };
      rooms[key]=mat;
    }
    tower.userData.courtWindow=true;
    return {samples,rooms,plaster,chalk,mosaic,glazing,tower,mirror,floor:finish(0xaca99b),
      whiteMetal:finish(0xbac1bd,.48,.34),rail:finish(0x697170,.39,.48),bronze:finish(0x624d43,.50,.32),
      fascia:finish(0x858c86,.53,.26),shadow:finish(0x3f4b4b),roof:finish(0x9c9f94),
      sill:finish(0xd3d2c6),cloth:finish(0xbbbaaa),stone:finish(0xa8a79f),fan:finish(0x59655f,.66)};
  }

  function sign(text,width,height,vertical,color) {
    const cv=document.createElement("canvas"),cell=112,n=[...text].length;
    cv.width=vertical?cell:n*cell;cv.height=vertical?n*cell:cell;
    const ctx=cv.getContext("2d");
    ctx.textBaseline="middle";ctx.textAlign="center";ctx.font='bold 86px KaiTi, STKaiti, "Microsoft YaHei", serif';
    [...text].forEach((ch,i)=>{
      const x=vertical?cell*.5:(i+.5)*cell,y=vertical?(i+.51)*cell:cell*.51;
      ctx.fillStyle="#503b34";ctx.fillText(ch,x+1.9,y+2.7);
      ctx.fillStyle=color;ctx.fillText(ch,x,y);
    });
    const map=new T.CanvasTexture(cv);map.encoding=T.sRGBEncoding;map.anisotropy=8;
    return new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshStandardMaterial({map,alphaTest:.29,
      color:0xffffff,roughness:.57,metalness:.16,side:T.DoubleSide}));
  }

  function facade(scene,site,m) {
    const group=new T.Group(),pieces=new Map();
    group.name=site.name;group.position.set(site.x,site.base,site.z);group.rotation.y=site.yaw;scene.add(group);
    function block(material,u,y,v,w,h,d,tilt=0) {
      pose.position.set(u,y,v);pose.scale.set(w,h,d);pose.rotation.set(tilt,0,0);pose.updateMatrix();
      if(!pieces.has(material)) pieces.set(material,[]);
      pieces.get(material).push(pose.matrix.clone());
    }
    function nameplate(label,u,y,v,w,h,side,vertical=true,color="#9d302c") {
      const key={"电气科学楼":"electricLetters","信息科学楼":"infoLetters","接待中心":"hotelLetters"}[label];
      const photo=vertical || h>1;
      const mesh=photo && key?new T.Mesh(new T.PlaneGeometry(w,h),
        new T.MeshStandardMaterial({map:m.samples[key],alphaTest:.26,roughness:.63,side:T.DoubleSide})):sign(label,w,h,vertical,color);
      mesh.name=label+"题名";mesh.position.set(u,y,v);mesh.rotation.y=side<0?Math.PI:0;group.add(mesh);
    }
    function panes(u,y,v,w,h,side,cols,seed=0) {
      block(m.shadow,u,y,v,w+.07,h+.07,.082);
      const electric=site.id==="electric-science",science=electric || site.id==="information-science";
      const room=cols>=7?m.rooms.entryGlass:electric?[m.rooms.galleryRoom,m.rooms.galleryGlass][seed%2]:
        [m.rooms.informationRoom,m.rooms.informationGlass][seed%2];
      if(science) block(room,u,y,v+side*.055,w-.04,h-.05,.038);
      const panel=w/cols;
      for(let i=0;i<cols;i++){
        const x=u+(i-(cols-1)/2)*panel;
        if(!science) block(m.glazing[(i+seed)%4],x,y,v+side*.045,panel-.038,h-.052,.035);
        block(m.whiteMetal,x-panel*.5+.013,y,v+side*.084,.032,h,.034);
        if((i+seed*3)%11===0) block(m.cloth,x,y+h*.29,v+side*.068,panel-.060,h*.34,.012);
      }
      block(m.whiteMetal,u,y+h*.22,v+side*.085,w,.036,.036);
      block(m.sill,u,y-h*.5-.02,v+side*.065,w+.13,.06,.21);
    }
    function steps(u,v,side,w,reach=1.3) {
      for(let k=0;k<4;k++) {
        const d=reach*(1-k/4),height=.076*(k+1);
        block(m.stone,u,height*.5,v+side*(d*.5),w+(3-k)*.11,height,d);
      }
    }
    function canopy(u,v,side,w,d) {
      block(m.fascia,u,2.04,v+side*d*.5,w,.14,d);
      block(m.sill,u,2.13,v+side*d*.5,w+.13,.065,d+.13);
      for(let i=0;i<4;i++) {
        const x=u+(i/3-.5)*(w-.52);
        block(m.bronze,x,1.05,v+side*(d-.25),.19,1.94,.22);
      }
    }
    function ends(w,d,h,levels) {
      const pitch=h/levels,bays=Math.max(2,Math.floor(d/2.2));
      for(const side of [-1,1]) for(let j=0;j<levels;j++) for(let i=0;i<bays;i++) {
        const v=(i-(bays-1)/2)*(d-.75)/bays,y=(j+.55)*pitch,x=side*(w/2+.04);
        const pane=(d-.75)/bays*.77;
        block(m.shadow,x,y,v,.08,pitch*.66,pane+.08);
        block(m.glazing[(j+i)%4],x+side*.05,y,v,.034,pitch*.59,pane);
        block(m.whiteMetal,x+side*.086,y,v,.029,pitch*.61,.043);
        block(m.sill,x+side*.074,y-pitch*.34,v,.19,.075,pane+.12);
      }
    }
    function finish() {
      for(const [material,matrices] of pieces) {
        const mesh=window.CampusGeometry.instances(box,material,matrices);
        mesh.castShadow=mesh.receiveShadow=true;
        mesh.name=site.name+"外立面";group.add(mesh);
      }
    }
    return {block,nameplate,panes,steps,canopy,ends,finish};
  }

  function electrical(site,f,m) {
    const {w,d,h}=site, {block:b,panes,steps,canopy,nameplate,ends}=f;
    const edge=d/2,pitch=h/6,bays=14,span=w/bays, face=edge-1.14;
    b(m.plaster,0,h/2,-.63,w,h,d-1.26);
    b(m.roof,0,h+.035,-.25,w-.35,.11,d-.68);
    b(m.chalk,0,h-.06,edge-.4,w+.15,.30,.99);
    for(let j=0;j<6;j++) {
      const y=(j+.53)*pitch;
      b(m.sill,0,j*pitch+.12,edge-.54,w,.23,1.42);
      if(j) b(m.floor,w*.13,j*pitch-.021,edge-.59,w*.73,.045,1.10);
      for(let i=0;i<bays;i++) {
        const u=(i+.5)*span-w/2;
        panes(u,y,face,span-.36,pitch*.70,1,3,3*j+i);
        panes(u,y,-edge-.025,span-.50,pitch*.65,-1,3,i+j);
        if(j>0 && i>=4) {
          b(m.plaster,u,j*pitch+.27,edge-.04,span,.30,.105);
          for(const lift of [.48,.63]) b(m.rail,u,j*pitch+lift,edge,span,.027,.034);
          for(const t of [-.38,0,.38]) b(m.rail,u+span*t,j*pitch+.49,edge,.026,.37,.033);
        }
      }
    }
    for(let i=0;i<=bays;i++) b(m.chalk,i*span-w/2,h*.50,edge-.25,.23,h,.63);
    // A solid vertical blade separates the gallery wing from the shorter glazed return.
    const tower=-w*.247;
    b(m.plaster,tower,h*.542,edge+.01,4.05,h*1.084,.56);
    b(m.chalk,tower+2.28,h*.53,edge-.09,.17,h*1.06,.64);
    for(let j=0;j<6;j++) panes(tower+3.0,(j+.53)*pitch,edge-.06,1.17,pitch*.76,1,2,j);
    nameplate("电气科学楼",tower,h*.69,edge+.307,.91,4.22,1);
    const entry=-w*.39;
    b(m.shadow,entry,.96,edge-.66,6.44,1.72,.18);
    panes(entry,1.03,edge-.54,6.27,1.64,1,8);
    steps(entry,edge+1.72,1,7.25);canopy(entry,edge-.38,1,7.8,2.44);
    ends(w,d-1.26,h,6);
  }

  function information(site,f,m) {
    const {w,d,h}=site,{block:b,panes,canopy,steps,nameplate,ends}=f;
    const edge=d/2,pitch=h/6,tower=w*-.12,tw=3.72;
    b(m.chalk,0,h/2,0,w,h,d);b(m.roof,0,h+.035,0,w-.12,.12,d-.12);
    for(const side of [-1,1]) {
      const v=side*(edge+.035);
      for(let j=0;j<6;j++) for(const [a,c] of [[-w/2+.54,tower-tw/2-.21],[tower+tw/2+.21,w/2-.54]]) {
        const n=Math.ceil((c-a)/3.0),span=(c-a)/n,y=(j+.54)*pitch;
        for(let i=0;i<n;i++) {
          const u=a+(i+.5)*span;
          panes(u,y,v,span-.046,pitch*.55,side,4,j+i);
          if(j>0 && (i*5+j*3+(side>0?1:0))%7===0) {
            const x=u+.37;
            b(m.rail,x,y-.61,v+side*.19,.58,.045,.38);
            b(m.sill,x,y-.43,v+side*.22,.51,.32,.28);
            b(m.fan,x+.062,y-.42,v+side*.369,.25,.232,.016);
            for(let k=0;k<5;k++) b(m.whiteMetal,x+.062,y-.513+k*.045,v+side*.385,.245,.014,.017);
          }
        }
        for(const lift of [.60,.76]) b(m.fascia,(a+c)/2,y+lift,v+side*.14,c-a+.10,.074,.31);
      }
    }
    const stairV=-edge-.53;
    b(m.tower,tower,h*.54,stairV,tw,h*1.08,1.38);
    for(let j=0;j<6;j++) {
      const y=(j+.50)*pitch;
      b(m.rooms.stairGlass,tower,y,stairV-.70,tw-.075,pitch-.035,.023);
      for(const s of [-1,1]) b(m.rooms.stairGlass,tower+s*(tw/2+.008),y,stairV,.024,pitch-.04,1.31);
    }
    for(let j=0;j<=12;j++) {
      const y=.22+j*(h*1.05/12);
      b(m.whiteMetal,tower,y,stairV-.708,tw+.04,.038,.054);
      for(const side of [-1,1]) b(m.whiteMetal,tower+side*(tw/2+.014),y,stairV,.042,.038,1.44);
    }
    for(let i=0;i<=4;i++) b(m.whiteMetal,tower+tw*(i/4-.5),h*.54,stairV-.715,.043,h*1.08,.054);
    b(m.sill,tower,h*1.08+.06,stairV,tw+.33,.115,1.67);
    nameplate("信息科学楼",tower,h*.70,stairV-.77,.83,4.10,-1);
    const entrance=tower+4.78;
    b(m.shadow,entrance,.97,-edge-.08,6.04,1.81,.24);
    panes(entrance,1.04,-edge-.25,5.74,1.58,-1,7);
    canopy(entrance,-edge-.13,-1,8.50,2.2);steps(entrance,-edge-2.33,-1,8.28);
    ends(w,d,h,6);
    b(m.sill,0,h,-edge-.12,w+.3,.20,.46);
  }

  function reception(site,f,m) {
    const {w,d,h}=site,{block:b,panes,steps,nameplate}=f;
    const edge=d/2, left=-w*.18, wing=w*.49;
    b(m.mosaic,0,h/2,-1.55,w,h,d-3.10);
    b(m.mosaic,w*.32,h/2,edge-1.07,w*.36,h,2.14);
    b(m.mosaic,-w*.45,h/2,edge-1.10,w*.10,h,2.20);
    b(m.mosaic,left,h-.76,edge-1.03,wing,1.52,2.2);
    for(let j=0;j<5;j++) for(let i=0;i<4;i++) {
      const u=w*.156+i*w*.087,y=1.12+j*1.83;
      panes(u,y,edge+.035,.66,.95,1,2,i+j);
      if((i+j)%3!==0 && j>0 && j<4)
        b(m.glazing[(i+j)%4],u,y+.08,edge+.14,.65,.55,.045,-.34);
    }
    for(const side of [-1,1]) b(m.bronze,left+side*(wing*.5-.19),h*.66,edge-.05,.28,3.36,.37);
    b(m.bronze,left,h*.70,edge-1.48,wing,3.66,.28);
    for(const y of [h*.59,h*.78]) {
      panes(left,y,edge-1.22,wing-.44,.8,1,6,1);
      b(m.bronze,left,y-.47,edge-.35,wing,.39,1.7);
      for(let j=0;j<4;j++) b(m.bronze,left+(j/3-.5)*wing,y+.19,edge-.03,.20,1.30,.29);
    }
    b(m.mirror,left,3.57,edge+.06,wing+.46,2.71,.29);
    for(let i=0;i<=9;i++) b(m.rail,left+((i/9)-.5)*(wing+.46),3.57,edge+.23,.040,2.74,.05);
    for(let i=0;i<4;i++) b(m.rail,left,2.26+i*.87,edge+.235,wing+.5,.036,.056);
    panes(left,1.24,edge-.40,wing-.51,1.88,1,7,4);
    b(m.fascia,left,2.10,edge+1.15,wing+.65,.47,2.65);
    nameplate("接待中心",left,2.11,edge+2.49,4.32,.38,1,false,"#d7bc72");
    for(const side of [-1,1]) b(m.bronze,left+side*wing*.42,1.0,edge+2.12,.28,2.0,.32);
    steps(left,edge+2.49,1,wing);
    for(let i=0;i<7;i++) b(m.rail,(i/6-.5)*w*.64,h+.58,edge-.40,.055,1.17,.060);
    for(const y of [.24,.91]) b(m.rail,0,h+y,edge-.40,w*.69,.048,.072);
    nameplate("接待中心",0,h+.71,edge-.33,w*.56,1.13,1,false);
    for(let j=0;j<5;j++) for(let i=0;i<8;i++)
      panes((i-3.5)*(w/8.5),1.14+j*1.81,-edge-.04,.79,.97,-1,2,i+j);
    f.ends(w,d-3.1,h,5);
  }

  function build(scene,sites,samples) {
    const m=finishes(samples),models={"electric-science":electrical,"information-science":information,reception};
    for(const site of sites) {
      const f=facade(scene,site,m);models[site.id](site,f,m);f.finish();
    }
  }
  window.CampusAvenueFrontages={build};
})();
