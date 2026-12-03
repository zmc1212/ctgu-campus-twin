// The north-gate podium. +X points out of the shops, +Z towards Huanghe Road.
(() => {
  const T=window.THREE, {batch}=window.CampusGeometry;
  const corner=[[-22.85,12.05],[-20.84,21.48],[-24.96,25.51],[-29.23,25.68],
    [-34.31,22.56],[-35.25,16.22],[-31.95,12.08],[-28.45,10.60]];
  const body=[[-20.84,21.48],[-16.84,19.64],[-14.25,17.53],[-14.25,10.49],
    [-13.49,10.49],[-13.49,-11.54],[-21.0,-11.54],[-27.6,10.82],[-24.9,15.72]];
  const shopDoorX=-12.67, north=17.65, wallX=-13.44;
  const gallery=[[-13.49,.40],[-11.29,.40],[-11.29,8.55],[-11.36,9.10],
    [-11.62,9.66],[-12.10,10.09],[-12.70,10.35],[-13.49,10.39]];
  const curvedRail=gallery.slice(2).map(([x,z])=>[x-.04,z-.04]);
  const planters=[9.04,12.47,15.95],cafeTables=[24.42,27.42];
  const front=[[wallX,north],[wallX,-11.54]];
  const inner=[[-21.40,20.23],[-17.32,18.91],[-14.55,16.72],[-14.55,-11.58]];
  const outer=[[-20.72,22.12],[-16.24,21.03],[-11.83,17.92],[-11.83,-11.58]];
  const columns=[[-19.55,21.48],[-16.41,20.53],[-12.08,17.45],
    ...[4.02,8.0,12.03,16.08,25.65,28.94].map(u=>[-12.04,north-u])];
  const squarePosts=[17.32,19.87,22.42];
  const landing=edge(body[2],body[3]);
  const steps=Array.from({length:4},(_,i)=>({depth:.79-i*.192,top:.10+i*.073}));
  function stairHeight(x,z) {
    const u=(x-landing.a)*landing.dx+(z-landing.b)*landing.dz;
    const d=(x-landing.a)*landing.nx+(z-landing.b)*landing.nz-.105;
    if(Math.abs(u-3.48)<=3.25 && d>=-.105)
      for(let i=steps.length-1;i>=0;i--)if(d<=steps[i].depth)return steps[i].top;
    return inside(gallery,x,z) ? .361 : null;
  }
  function inside(poly,x,z) {
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
    }
    return hit;
  }
  function blocks(x,z) {
    if(x> -11.1 || x< -35.4 || z< -11.69 || z>25.8)return false;
    if(inside(corner,x,z)||inside(body,x,z))return true;
    if(Math.abs(x-wallX-2.10)<.17 && z>north-16.98 && z<north-8.81)return true;
    if(z>8.38 && z<10.53 && curvedRail.slice(1).some(([a,b],i)=>{
      const [u,v]=curvedRail[i],dx=a-u,dz=b-v;
      const t=T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1);
      return Math.hypot(x-u-t*dx,z-v-t*dz)<.14;
    }))return true;
    if(Math.abs(x-wallX-1.84)<.30 && planters.some(u=>Math.abs(z-north+u)<.46))return true;
    if(Math.abs(x-wallX-1.39)<.28 && cafeTables.some(u=>Math.abs(z-north+u)<.58))return true;
    if(z<0 && z> -11.54 && x<shopDoorX+.10 && x>wallX-.1)return true;
    return columns.some(([a,b])=>(x-a)**2+(z-b)**2<.255**2)||
      squarePosts.some(u=>Math.abs(x+12.10)<.22 && Math.abs(z-north+u)<.22);
  }
  function edge([a,b],[c,d]) {
    const w=Math.hypot(c-a,d-b),dx=(c-a)/w,dz=(d-b)/w;
    return {a,b,w,dx,dz,nx:-dz,nz:dx,yaw:Math.atan2(-dz,dx)};
  }
  const street=edge(...front);
  const at=(e,u,y,d)=>[e.a+u*e.dx+d*e.nx,y,e.b+u*e.dz+d*e.nz];
  const mat=(name,color,more={})=>new T.MeshStandardMaterial({name,color,roughness:.80,...more});
  function skin() {
    const finish=mat("凝聚新天地深棕分格饰面",0x785545,{roughness:.66});
    finish.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 mallSurface;\n"+s.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
        vec4 v=vec4(position,1.);
        #ifdef USE_INSTANCING
          v=instanceMatrix*v;
        #endif
        mallSurface=(modelMatrix*v).xyz;`);
      s.fragmentShader="varying vec3 mallSurface;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec3 span=abs(dFdx(mallSurface))+abs(dFdy(mallSurface));
        vec2 uv=vec2(span.x>span.z?mallSurface.x:mallSurface.z,mallSurface.y)/vec2(.53,.57);
        vec2 tile=floor(uv),d=.5-abs(fract(uv)-.5),aa=max(fwidth(uv),vec2(.003));
        vec2 joint=smoothstep(vec2(.006)-aa*.55,vec2(.012)+aa*.55,d);
        float shade=fract(sin(dot(tile,vec2(12.41,31.72)))*15268.3);
        float cloud=sin(1.8*uv.x+.5*cos(uv.y*.76))*cos(uv.y*.7+uv.x*.56);
        float patina=.018*cloud+.014*sin(8.*uv.x+cos(3.*uv.y));
        diffuseColor.rgb*=(.89+.12*shade+patina)*mix(.63,1.,min(joint.x,joint.y));`);
    };
    finish.customProgramCacheKey=()=>"ningju-rectangular-panels";
    return finish;
  }
  function glazed(name,color) {
    const m=mat(name,color,{metalness:.32,roughness:.22,envMapIntensity:.62});
    const mirror={value:null},ready={value:0};m.userData.ningjuGlazing=true;
    // The probe was rendered from the glazing, looking back at this gate and its forecourt.
    m.onBeforeCompile=s=>{
      s.uniforms.mallMirror=mirror;s.uniforms.mallMirrorReady=ready;
      s.vertexShader="varying vec3 lobbyPoint;\n"+s.vertexShader.replace("#include <project_vertex>",`
        #include <project_vertex>
        vec4 pos=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pos=instanceMatrix*pos;
        #endif
        lobbyPoint=(modelMatrix*pos).xyz;`);
      s.fragmentShader="varying vec3 lobbyPoint; uniform samplerCube mallMirror; uniform float mallMirrorReady;\n"+
        s.fragmentShader.replace("#include <output_fragment>",`
          #ifndef NINGJU_NIGHT
            vec3 toEye=normalize(cameraPosition-lobbyPoint);
            vec3 n=inverseTransformDirection(normal,viewMatrix);
            vec3 reflected=reflect(-toEye,n);
            vec3 bounds=mix(vec3(-39.,-.18,-24.),vec3(26.,22.,43.),step(vec3(0.),reflected));
            vec3 travel=(bounds-lobbyPoint)*sign(reflected)/max(abs(reflected),vec3(.001));
            float depth=max(.5,min(travel.x,min(travel.y,travel.z)));
            vec3 lookup=lobbyPoint+reflected*depth-vec3(-13.45,2.7,13.1);
            vec3 outside=textureCube(mallMirror,lookup).rgb;
            float fresnel=1.-abs(dot(toEye,n));
            float underEave=smoothstep(3.,7.6,lobbyPoint.y);
            vec3 glassTint=outside*vec3(.42,.53,.55);
            outgoingLight=mix(outgoingLight,outgoingLight*.56+glassTint*(.52+.46*fresnel)*(1.-.25*underEave),mallMirrorReady);
          #endif
          #include <output_fragment>`);
    };
    m.customProgramCacheKey=()=>"ningju-glazing";
    m.setNingjuMirror=cube=>{mirror.value=cube;ready.value=1;m.userData.ningjuProbeReady=true;};
    return m;
  }
  function prism(parent,name,ring,lo,hi,material) {
    const shape=new T.Shape(ring.map(([x,z])=>new T.Vector2(x,-z)));
    const g=new T.ExtrudeGeometry(shape,{depth:hi-lo,bevelEnabled:false});
    g.rotateX(-Math.PI/2);g.translate(0,lo,0);
    const m=new T.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  function facets(parent,name,triangles,material) {
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(triangles.flat(),3));g.computeVertexNormals();
    const m=new T.Mesh(g,material);m.name=name;m.castShadow=m.receiveShadow=true;parent.add(m);return m;
  }
  // The dated street survey and the gate-side photographic sign faces use separate atlases.
  function shopLettering() {
    const canvas=document.createElement("canvas");canvas.width=2048;canvas.height=512;
    const c=canvas.getContext("2d"), regions={};
    function row(key,y,h,paint) {
      c.save();c.translate(0,y);paint();c.restore();regions[key]=[0,y,2048,h];
    }
    function text(value,x,y,font,color,align="left") {
      c.font=font;c.fillStyle=color;c.textAlign=align;c.textBaseline="middle";c.fillText(value,x,y);
    }
    function fit(value,x,y,w,font,color) {
      c.save();c.font=font;c.translate(x,0);c.scale(w/c.measureText(value).width,1);text(value,0,y,font,color);c.restore();
    }
    row("roof",0,204,()=>{
      // Outline of the red emblem on the west-facing roof rack, including the two descending tips.
      c.save();c.translate(80,1);c.scale(2.53,1.57);c.fillStyle="#a13548";c.strokeStyle="#623239";c.lineWidth=2.2;
      c.beginPath();c.moveTo(1,122);c.bezierCurveTo(-1,91,15,64,30,49);
      c.bezierCurveTo(17,47,11,31,16,18);c.quadraticCurveTo(23,26,32,24);
      c.lineTo(37,13);c.lineTo(48,19);c.lineTo(54,2);c.quadraticCurveTo(69,19,83,18);
      c.lineTo(87,13);c.lineTo(85,27);c.quadraticCurveTo(98,37,107,29);c.lineTo(115,15);
      c.quadraticCurveTo(133,38,153,29);c.quadraticCurveTo(171,27,188,14);c.lineTo(179,34);
      c.lineTo(192,32);c.lineTo(180,48);c.lineTo(193,45);c.lineTo(180,61);
      c.quadraticCurveTo(204,79,207,124);c.quadraticCurveTo(193,98,168,84);
      c.lineTo(158,89);c.lineTo(149,84);c.quadraticCurveTo(135,93,128,83);
      c.quadraticCurveTo(114,93,108,82);c.lineTo(95,85);c.lineTo(90,73);
      c.quadraticCurveTo(80,75,61,91);c.lineTo(56,87);c.lineTo(63,74);
      c.quadraticCurveTo(52,68,44,70);c.lineTo(32,78);c.lineTo(36,64);
      c.quadraticCurveTo(15,81,5,121);c.closePath();c.fill();c.stroke();c.clip();
      // The original lettering has dark bevels and folded, overlapping red strokes.
      c.lineCap="round";c.lineJoin="round";
      for(const [x,y,dx,dy] of [[7,91,49,-64],[33,93,31,-46],[36,55,36,-38],[67,71,30,-45],
        [81,68,29,-39],[111,70,31,-40],[128,67,27,-35],[148,69,33,-32],[161,67,33,26]]) {
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+.38*dx,y+.66*dy,x+dx,y+dy);
        c.strokeStyle="#692f40";c.lineWidth=7;c.stroke();c.translate(-1.1,-1.4);
        c.strokeStyle="#ba5264";c.lineWidth=3;c.stroke();c.translate(1.1,1.4);
      }
      c.restore();
      c.save();c.translate(755,0);c.scale(2.63,1);text("新天地",0,79,'bold 143px "Microsoft YaHei",sans-serif',"#dfdfd7");c.restore();
      c.save();c.translate(780,0);c.scale(1.74,1);text("NEW WORLD CITY",0,167,"600 69px Arial,sans-serif","#c9cbd0");c.restore();
    });
    // Three positions on each rail are legible in the dated street survey.
    row("upper",216,73,()=>{
      for(const [u,w,label,ink] of [[29,514,"忠诚堂健身","#a24843"],[711,485,"新东方","#4d989a"],[1425,526,"语通外语","#e6e2db"]])
        fit(label,u,37,w,'bold 60px "Microsoft YaHei",sans-serif',ink);
    });
    row("lower",294,84,()=>{
      for(const [u,w,label] of [[45,551,"国际英语"],[732,515,"文都教育"],[1425,536,"奕诚教育"]])
        fit(label,u,42,w,'bold 69px "Microsoft YaHei",sans-serif',"#e3dfd3");
    });
    row("shops",386,106,()=>{
      for(const [u,w,label,ink] of [[20,195,"百货便利","#50746d"],[267,196,"非常食客","#eee3d5"],[510,204,"凡仔汉堡","#e0d6c2"],
        [1046,203,"熹社喜茶","#49443d"],[1306,168,"披萨","#e8c994"]])
        fit(label,u,51,w,'600 67px "Microsoft YaHei",sans-serif',ink);
      fit("精 品 烟 酒",1580,52,438,'600 72px "Microsoft YaHei",sans-serif',"#d3cfc7");
    });
    regions.shops[2]=1536;regions.cornerShop=[1540,386,508,106];
    const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;
    const material=new T.MeshLambertMaterial({name:"商场镂空标识字面",map:tex,alphaTest:.42,side:T.DoubleSide});
    return function(parent,name,key,e,u,y,d,w,h) {
      const [x,v,sw,sh]=regions[key],g=new T.PlaneGeometry(w,h),uv=g.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setXY(i,(x+2+(sw-4)*uv.getX(i))/canvas.width,
        1-(v+2+(sh-4)*(1-uv.getY(i)))/canvas.height);
      const m=new T.Mesh(g,material);m.name=name;m.rotation.y=e.yaw;m.position.set(...at(e,u,y,d));
      m.receiveShadow=true;parent.add(m);
    };
  }
  function gateSideSigns(group) {
    // The same rectified four storefront samples are available in the first-frame and full campus textures.
    const photo=window.CampusNorthGate.surfaceMaps().shop;
    const board=new T.MeshLambertMaterial({name:"校方近照沿街招牌",map:photo,color:0xe2dbd4});
    const cutout=board.clone();cutout.name="校方近照优畅镂空字";
    cutout.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
        vec3 pigment=pow(max(diffuseColor.rgb,vec3(0.)),vec3(.4545));
        float pink=min(pigment.r-pigment.g,pigment.b-pigment.g+.05);
        float green=min(pigment.g-pigment.r,pigment.g-pigment.b);
        if(max(pink,green)<.062)discard;`);
    };
    const rows=[["海文考研",6.82,1.03,1.74],["海伦司三楼",5.15,.95,1.74],
      ["优畅Party",3.28,1.10,1.71],["露台店招",2.05,.66,1.64]];
    for(const [i,[name,y,h,d]] of rows.entries()){
      const g=new T.PlaneGeometry(6.17,h),uv=g.attributes.uv;
      for(let j=0;j<uv.count;j++)uv.setY(j,(3-i+.023+.954*uv.getY(j))/4);
      const sign=new T.Mesh(g,i===2?cutout:board);sign.name=name;sign.rotation.y=street.yaw;
      sign.position.set(...at(street,26.27,y,d));sign.receiveShadow=true;group.add(sign);
    }
  }
  function build(parent,maps) {
    const group=new T.Group();group.name="凝聚新天地";parent.add(group);
    const b=batch(group), innerWall=skin();
    const metal=mat("挑檐银灰铝板",0xc5c6c0,{metalness:.27,roughness:.53,side:T.DoubleSide});
    const column=mat("凝聚柱廊拉丝铝包柱",0xb5b8b6,{metalness:.46,roughness:.41});
    const soffit=mat("挑檐下的灰色板底",0xaaa69b,{side:T.DoubleSide});
    const roof=mat("商场蓝灰金属屋面",0x8096a7,{roughness:.54,metalness:.22,side:T.DoubleSide});
    const joint=mat("幕墙深色分格",0x313b3b), rail=mat("商场牌架暗色金属",0x524c45,{metalness:.31});
    const slat=mat("深铜色遮阳格栅",0x684f43),slatDark=mat("格栅背后暗部",0x443a35);
    const reveal=mat("临街窗口深棕色侧壁",0x443b36),plinth=mat("入口台基灰石",0x929189,{map:maps.slabs});
    const panes=[0x475b5d,0x4e6061,0x54646a].map((color,i)=>glazed("凝聚新天地幕墙玻璃 "+i,color));
    const spandrel=glazed("玻璃幕墙层间青灰背板",0x84908c),door=glazed("檐下店面玻璃",0x354344);
    function panel(batch,e,m,u,y,d,w,h,depth) {batch.box(m,...at(e,u,y,d),w,h,depth,e.yaw);}
    function span(batch,e,m,a,c,y,d,h,thick) {panel(batch,e,m,(a+c)/2,y,d,c-a,h,thick);}
    function glazing(batch,e,lo,hi,bays,base,top) {
      const step=(hi-lo)/bays, rows=[base,1.76,2.79,3.19,4.66,5.92,6.37,top];
      for(let k=0;k<bays;k++)for(let j=0;j<rows.length-1;j++) {
        const a=rows[j],c=rows[j+1];
        panel(batch,e,j===2||j===5?spandrel:panes[(k+Math.floor(j/4))%3],
          lo+(k+.5)*step,(a+c)/2,.055,step-.025,c-a-.027,.065);
      }
      for(let k=0;k<=bays;k++)panel(batch,e,joint,lo+k*step,(base+top)/2,.07,.026,top-base,.09);
      for(const y of rows)span(batch,e,joint,lo,hi,y,.085,.028,.084);
    }
    prism(group,"凝聚新天地沿街转角裙楼",corner,0,8.34,innerWall);
    prism(group,"凝聚新天地退进的连续沿街墙",body,0,7.94,innerWall);
    prism(group,"转角楼屋面收边",corner,8.32,8.41,metal);
    const mid=[-27.81,18.77],ribs=[];
    for(let i=0;i<corner.length;i++) {
      const a=corner[i],c=corner[(i+1)%corner.length],tip=[mid[0],9.76,mid[1]];
      const eave=p=>[p[0],8.40,p[1]];ribs.push(eave(a),eave(c),tip);
      b.rod(rail,eave(a),tip,.029);
      const e=edge(c,a),bays=i===1?4:Math.max(2,Math.round(e.w/1.43));
      for(let k=0;k<bays;k++) {
        const u=(k+.5)*e.w/bays,w=e.w/bays*.52;
        panel(b,e,reveal,u,4.21,.032,w+.095,5.44,.105);
        for(let r=0;r<7;r++) {
          panel(b,e,panes[(r+Math.floor(k/2))%3],u,1.94+r*.746,.096,w,.719,.032);
          panel(b,e,joint,u,1.94+r*.746,.119,.027,.72,.041);
        }
        panel(b,e,door,u,.86,.08,e.w/bays-.18,1.41,.063);
      }
      if(i<4){
        span(b,e,slatDark,0,e.w,7.84,.04,.71,.12);
        for(let j=0;j<6;j++)span(b,e,metal,0,e.w,7.53+j*.115,.13,.042,.13);
      }
    }
    facets(group,"凝聚新天地多折面蓝灰金属屋面",ribs,roof);
    const top=[],bottom=[],rim=[],v=(p,y)=>[p[0],y,p[1]];
    function quad(list,a,c,d,f){list.push(a,c,d,a,d,f);}
    for(let i=1;i<outer.length;i++) {
      let a=outer[i-1],c=outer[i],d=inner[i],f=inner[i-1];
      quad(top,v(a,8.11),v(c,8.11),v(d,8.24),v(f,8.24));
      quad(bottom,v(f,7.89),v(d,7.89),v(c,7.89),v(a,7.89));
      quad(rim,v(a,7.88),v(c,7.88),v(c,8.12),v(a,8.12));
    }
    for(const i of [0,outer.length-1])quad(rim,v(outer[i],7.88),v(inner[i],7.88),v(inner[i],8.24),v(outer[i],8.12));
    facets(group,"国际学术交流中心连续蓝色雨棚",top,roof);
    facets(group,"凝聚新天地通高廊檐底",bottom,soffit);
    facets(group,"凝聚新天地银白挑檐",rim,metal);
    for(const [x,z] of columns) {
      b.rod(column,[x,.035,z],[x,7.08,z],.155);
      b.rod(column,[x,7.075,z],[x,7.89,z],.088);
    }
    for(const u of squarePosts)panel(b,street,metal,u,2.26,1.34,.28,4.51,.33);
    const lobby=[edge(body[0],body[1]),edge(body[1],body[2]),edge(body[2],body[3])];
    for(const e of lobby)glazing(b,e,0,e.w,Math.max(2,Math.round(e.w/.92)),.34,7.33);
    const mainDoor=lobby[2],entrance=3.30;
    panel(b,mainDoor,reveal,entrance,1.28,.135,2.53,1.98,.092);
    for(const off of [-.56,.56])panel(b,mainDoor,door,entrance+off,1.26,.204,1.07,1.87,.041);
    span(b,mainDoor,metal,entrance-1.34,entrance+1.34,2.31,.40,.085,.70);
    for(const off of [-1.14,0,1.14])panel(b,mainDoor,metal,entrance+off,1.28,.225,.052,1.95,.072);
    prism(group,"凝聚沿街铺面外的弧边平台",gallery,.015,.361,plinth);
    // Shallow stone steps lead up to the glazed lobby. More of the corner is exposed when walking around it.
    for(const {depth,top} of steps)panel(b,landing,plinth,3.48,top*.5,depth*.5+.105,6.50,top,depth);
    panel(b,landing,plinth,3.48,steps[3].top*.5,.0525,6.50,steps[3].top,.105);
    const windows=[8.33,9.93,11.53,13.13,14.73,16.25,18.53,20.80,23.65,25.40,27.20];
    for(const u of windows) {
      panel(b,street,reveal,u,3.08,.006,.76,1.58,.15);
      for(let j=0;j<3;j++)panel(b,street,panes[j%2],u,2.58+j*.51,.089,.656,.466,.04);
      panel(b,street,joint,u,3.08,.118,.027,1.50,.045);
    }
    // Projecting bronze screen and the darker backing behind the two rows of sign rails.
    span(b,street,slatDark,16.87,23.02,6.14,.87,3.53,.96);
    for(let j=0;j<40;j++)span(b,street,slat,16.89,23.00,4.43+j*.087,1.405,.044,.14);
    for(const [a,c,y,h] of [[7.34,16.66,5.58,.76],[7.34,16.66,7.22,.70],[23.12,29.37,6.82,1.02],[23.12,29.37,5.15,.92]]) {
      const offset=a>23?1.52:0;
      span(b,street,slatDark,a,c,y,offset-.01,h,.13);
      for(let j=0;j<9;j++)span(b,street,slat,a,c,y-h*.47+j*h*.118,offset+.11,.043,.16);
    }
    const shopPanels=[0xd5d2be,0x8f414e,0x474643,0x706459,0xc8bca3,0x714637,0x837e75,0x685b64].map((c,i)=>mat("沿街店牌底 "+i,c));
    const greenCanvas=mat("沿街店面墨绿色遮阳篷",0x355e50,{side:T.DoubleSide});
    const shopAwnings=[];
    const ends=[7.28,9.17,10.93,12.71,14.43,16.43,18.70,20.86,23.08];
    for(let i=0;i<ends.length-1;i++){
      const a=ends[i],c=ends[i+1],u=(a+c)*.5,w=c-a;
      panel(b,street,door,u,1.11,.09,w-.13,1.48,.10);
      panel(b,street,shopPanels[i],u,2.03,.15,w-.09,.58,.135);
      panel(b,street,joint,u,.98,.15,.047,1.53,.055);
      if(i<6) {
        quad(shopAwnings,at(street,a,1.77,.24),at(street,c-.05,1.77,.24),at(street,c-.05,1.60,.94),at(street,a,1.60,.94));
        quad(shopAwnings,at(street,a,1.60,.94),at(street,c-.05,1.60,.94),at(street,c-.05,1.51,.94),at(street,a,1.51,.94));
      }
    }
    facets(group,"沿街铺面的短挑帆布篷",shopAwnings,greenCanvas);
    const rails=mat("临街平台木护栏",0x805034);
    for(const y of [.58,.78,.97])span(b,street,rails,8.85,16.94,y,2.10,.063,.049);
    for(let u=8.85;u<17;u+=1.34)panel(b,street,rails,u,.691,2.08,.07,.65,.075);
    for(let i=1;i<curvedRail.length;i++){
      const [x,z]=curvedRail[i],[a,c]=curvedRail[i-1],e=edge([a,c],[x,z]);
      for(const y of [.58,.78,.97])span(b,e,rails,0,e.w,y,0,.063,.049);
      b.box(rails,x,.691,z,.07,.65,.075,e.yaw);
    }
    const southFaces=edge([shopDoorX,.58],[shopDoorX,-11.53]);
    for(let k=0;k<7;k++){
      const w=southFaces.w/7;panel(b,southFaces,door,(k+.5)*w,.99,-.04,w-.074,1.40,.09);
      panel(b,southFaces,metal,k*w,1.04,.038,.052,1.43,.051);
    }
    const signs=shopLettering();
    signs(group,"上层沿街牌架字面","upper",street,12.0,7.22,.214,9.14,.49);
    signs(group,"中层沿街牌架字面","lower",street,12.0,5.58,.215,9.14,.56);
    signs(group,"沿街一层铺面字面","shops",street,13.17,2.03,.229,11.81,.36);
    const huanghe=edge(corner[2],corner[1]);
    span(b,huanghe,slatDark,.04,huanghe.w-.04,1.48,.127,.70,.14);
    signs(group,"黄河路转角一层店招","cornerShop",huanghe,huanghe.w*.74,1.46,.211,huanghe.w*.43,.30);
    signs(group,"玻璃门厅上方的新天地标志","roof",mainDoor,entrance,3.03,.14,2.68,.53);
    const signU=10.10,signWidth=10.65,signY=9.12;
    const roofFace=edge([outer[2][0],north],[outer[2][0],-11.58]);
    for(const y of [8.28,8.78,9.40,9.92])span(b,roofFace,rail,signU-signWidth*.46,signU+signWidth*.45,y,-.081,.027,.043);
    for(let j=0;j<8;j++) {
      const u=signU-signWidth*.45+j*signWidth*.128;
      b.rod(rail,at(roofFace,u,8.11,-.105),at(roofFace,u,9.92,-.105),.024);
      b.rod(rail,at(roofFace,u,9.58,-.11),at(roofFace,u,8.15,-.71),.023);
    }
    signs(group,"凝聚新天地屋顶镂空中英文标识","roof",roofFace,signU,signY,.015,signWidth,1.87);
    gateSideSigns(group);
    span(b,street,metal,22.98,29.45,2.05,1.54,.70,.13);
    // The gate photograph shows striped fabric and a red end canopy on this part of the terrace.
    const canvasRed=mat("遮阳篷红帆布",0xa75049,{side:T.DoubleSide});
    const canvasCream=mat("遮阳篷本白帆布",0xd2c9b4,{side:T.DoubleSide});
    const cloth=[[],[]];
    for(let bay=0;bay<4;bay++){
      const start=23.10+bay*1.55,w=1.50,peak=t=>1-Math.abs(2*t-1);
      for(let j=0;j<10;j++){
        const a=j/10,c=(j+1)/10,arr=cloth[bay===3?0:j%2];
        const point=(u,front,hem=0)=>at(street,start+u*w,(front?1.50:1.71)+.28*peak(u)-hem,front?2.04:.54);
        quad(arr,point(a,false),point(c,false),point(c,true),point(a,true));
        quad(arr,point(a,true),point(c,true),point(c,true,.069),point(a,true,.069));
      }
    }
    facets(group,"临街红白条纹遮阳篷",cloth[0],canvasRed);
    facets(group,"露台帆布浅色拼幅",cloth[1],canvasCream);
    b.flush();
    let detail;
    function closeDetails() {
      const g=new T.Group();g.name="凝聚新天地近处构件";group.add(g);const near=batch(g);
      // The street-level photographs show a fine diagonal screen in front of the projecting box.
      const grille=mat("转角凸窗交叉铜网",0x796254,{metalness:.24,roughness:.59});
      const width=6.06,height=3.48;
      for(let start=-height+.08;start<width;start+=.138){
        const a=Math.max(0,-start),c=Math.min(height,width-start);
        for(const reverse of [false,true]){
          const point=t=>at(street,16.91+start+t,4.43+(reverse?height-t:t),1.494);
          near.rod(grille,point(a),point(c),.016);
        }
      }
      const wood=mat("露台木花箱",0x74523c),leaf=mat("沿街花箱枝叶",0x40543a);
      for(const [i,u] of planters.entries()){
        panel(near,street,wood,u,.61,1.84,.72,.51,.41);
        for(let j=0;j<7;j++)panel(near,street,rails,u+(j-3)*.095,.61,2.05,.080,.45,.034);
        for(let j=0;j<43;j++){
          const t=j*2.399+i,r=Math.sqrt((j+.5)/43),p=u+.32*r*Math.cos(t),d=1.84+.14*r*Math.sin(t);
          near.rod(leaf,at(street,p,.84,d),at(street,p+.094*Math.cos(t),.91+.25*(1-.52*r)+.085*Math.sin(t*6),d+.071*Math.sin(t)),.015);
        }
      }
      const cafe=mat("露台深色桌椅",0x504e43,{metalness:.25,roughness:.66});
      const disc=new T.CylinderGeometry(1,1,1,16);
      for(const u of cafeTables){
        near.put(disc,cafe,at(street,u,.77,1.39),[.205,.032,.205]);
        near.rod(cafe,at(street,u,.37,1.39),at(street,u,.764,1.39),.024);
        for(const side of [-1,1]){
          const p=u+side*.36;
          near.put(disc,cafe,at(street,p,.59,1.40),[.12,.024,.12]);
          for(const dz of [-.084,.084])for(const du of [-.074,.074]){
            const back=du*side>0;
            near.rod(cafe,at(street,p+du*1.3,.36,1.40+dz*1.2),at(street,p+du,back?.79:.59,1.40+dz),.012);
          }
          panel(near,street,cafe,p+.078*side,.755,1.40,.021,.079,.173);
        }
      }
      for(const [x,z] of columns) {
        for(let y=1.05;y<7.07;y+=1.03)near.rod(joint,[x,y,z],[x,y+.010,z],.156);
        near.rod(metal,[x,.010,z],[x,.067,z],.185);
      }
      const shape=new T.BoxGeometry(.657,.435,.039);
      const pane=new T.Quaternion().setFromEuler(new T.Euler(-.19,street.yaw,0,"YXZ"));
      for(const u of windows) {
        // The street survey shows outward-tilted lower awning sashes in several of the tall slots.
        if(Math.round(u*3)%3!==0)continue;
        near.put(shape,panes[0],at(street,u,2.83,.143),[1,1,1],pane);
      }
      for(const off of [-.59,-.49,.49,.59])near.rod(metal,at(mainDoor,entrance+off,1.03,.26),at(mainDoor,entrance+off,1.48,.26),.015);
      for(let u=.12;u<29.35;u+=.73)panel(near,roofFace,joint,u,8.001,.002,.008,.21,.007);
      for(let j=0;j<=6;j++)panel(near,street,rail,23.10+j*1.015,3.25,1.64,.034,.92,.035);
      for(const yy of [3.00,3.52])span(near,street,rail,23.10,29.27,yy,1.64,.033,.045);
      near.flush();return g;
    }
    // One entrance block, kept for a return visit. All destination views lie inside its prefetch radius.
    return function update(x,z) {
      const d=Math.hypot(Math.max(0,x+12,-35-x),Math.max(0,z-25,-12-z));
      if(!detail && d<34)detail=closeDetails();
      if(detail)detail.visible=d<(detail.visible?43:34);
    };
  }
  window.CampusNingju={build,blocks,stairHeight,shopDoorX};
})();
