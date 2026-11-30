// 逸夫教学楼. The long east elevation folds around the planted forecourt.
(() => {
  const T=window.THREE,site=CAMPUS.buildings.find(b=>b.id==="yifu"),lib=CAMPUS.buildings.find(b=>b.id==="library");
  const {batch}=window.CampusGeometry;
  const stations=site.front.map(([x,y])=>[y-lib.y,x-lib.x]);
  function front(z) {
    if(z<=stations[0][0])return stations[0][1];
    const i=stations.findIndex(p=>p[0]>=z);
    if(i<0)return stations[stations.length-1][1];
    const [a,x]=stations[i-1],[b,y]=stations[i],t=(z-a)/(b-a),k=b-a;
    const prev=stations[Math.max(0,i-2)],next=stations[Math.min(stations.length-1,i+1)];
    const m=(y-prev[1])/(b-prev[0]),n=(next[1]-x)/(next[0]-a);
    return (1-t)*(1-t)*((1+2*t)*x+t*k*m)+t*t*((3-2*t)*y+(t-1)*k*n);
  }
  const crown=z=>10.87+.00069*(z-239)*(z-239);
  const stepZ=265.65,stepWidth=4.55,landingDepth=1.04,steps=15,run=2.70/steps,rise=1.386/steps;
  const stepFaceAt=z=>front(z)+landingDepth,stepFace=stepFaceAt(stepZ);
  function stairHeight(x,z){
    const face=stepFaceAt(z);
    if(Math.abs(z-stepZ)>stepWidth/2 || x<front(z)+.084 || x>face+steps*run)return null;
    return .12+rise*Math.max(1,Math.min(steps,Math.ceil((face+steps*run-x)/run)));
  }
  const mat=(name,hex,roughness=.79,metalness=.035)=>new T.MeshStandardMaterial({
    name,color:hex,roughness,metalness,envMapIntensity:.55,side:T.DoubleSide
  });
  function glazed(name,hex,photo) {
    const m=mat(name,hex,.19,.37),mirror={value:null},ready={value:0};
    m.userData.yifuMirror={mirror,ready};
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{artReflection:mirror,artReady:ready,artPhoto:{value:photo}});
      s.vertexShader="varying vec3 artPos;varying vec2 artUV;\n"+s.vertexShader.replace("#include <worldpos_vertex>",`
        #include <worldpos_vertex>
        vec4 at=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          at=instanceMatrix*at;
        #endif
        artPos=(modelMatrix*at).xyz;artUV=uv;`);
      s.fragmentShader="varying vec3 artPos;varying vec2 artUV;uniform samplerCube artReflection;uniform float artReady;uniform sampler2D artPhoto;\n"+s.fragmentShader.replace("#include <output_fragment>",`
        vec3 view=normalize(cameraPosition-artPos),wall=inverseTransformDirection(normal,viewMatrix);
        vec3 reflected=reflect(-view,wall);reflected.y+=.008*sin(artPos.z*2.7);
        float cell=fract(sin(dot(floor(vec2(artPos.z*.89,artPos.y*.48)),vec2(43.13,19.71)))*457.3);
        vec2 roomUV=clamp(artUV+vec2(view.z,-view.y)*.10,.02,.98);
        vec3 original=texture2D(artPhoto,roomUV).rgb;
        float drape=(1.-smoothstep(.13+.24*cell,.18+.24*cell,roomUV.x))*step(.58,cell);
        vec3 room=diffuseColor.rgb*.22+original*.078+vec3(.115,.106,.083)*drape*(.7+.3*cos(roomUV.x*32.));
        vec3 env=textureCube(artReflection,reflected).rgb*vec3(.54,.64,.71);
        float fresnel=1.-abs(dot(view,wall));
        outgoingLight=mix(outgoingLight,mix(room,env,.27+.25*fresnel),artReady);
        #include <output_fragment>`);
    };
    return m;
  }

  function build(){
    const group=new T.Group();group.name="逸夫教学楼";
    const b=batch(group),{box,rod}=b,samples=window.CampusNorthGate.surfaceMaps();
    const cream=mat("逸夫楼浅暖色面砖",0xc9beaa),band=mat("窗带灰色外沿",0x687073,.65,.18);
    const soffit=mat("檐下背阴面",0x8c8d87),black=mat("深色窗缝",0x38454a),rim=mat("铝窗梃",0xa4aba7,.41,.34);
    const metal=mat("屋面银灰格架",0xadb4b5,.50,.38),joint=mat("屋顶格架底边",0x868f92,.57,.23);
    const post=mat("柱廊圆柱",0xb1ada6,.83),plinth=mat("外阶石材",0xadaaa2,.91);
    plinth.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 stairCoord;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec4 pt=vec4(position,1.);
        #ifdef USE_INSTANCING
          pt=instanceMatrix*pt;
        #endif
        stairCoord=pt.xyz;`);
      s.fragmentShader="varying vec3 stairCoord;\n"+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 p=vec2(stairCoord.z,stairCoord.x+stairCoord.y);
        float aa=max(fwidth(p.x),fwidth(p.y)),grain=fract(sin(dot(floor(p*116.),vec2(19.31,37.97)))*5503.);
        float joint=abs(fract((p.x+.52)/1.52+.5)-.5)*1.52;
        diffuseColor.rgb*=(.81+.17*grain*(1.-smoothstep(.005,.044,aa)))*(1.-.29*(1.-smoothstep(.0015,.006+aa*.35,joint)));
      `);
    };
    const glass=[0x456172,0x596e72,0x536a7a,0x3e555e].map(c=>glazed("逸夫楼玻璃",c,samples.yifuGlass));
    const foyerGlass=[0x405861,0x52656b,0x465c68,0x384c55].map(c=>{
      const m=glazed("音乐厅门厅玻璃",c,samples.yifuGlass);m.userData.yifuMirror.foyer=true;return m;
    });
    cream.onBeforeCompile=s=>{
      s.vertexShader="varying vec3 artWall;\n"+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        artWall=p.xyz;`);
      s.fragmentShader="varying vec3 artWall;\n"+s.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float along=artWall.z+artWall.x*.37;
        float seam=abs(fract(artWall.y/.176+.5)-.5)*.176;
        float wet=.085*exp(-mod(artWall.y+.37,2.16)*4.3)*(.55+.45*cos(along*10.4+sin(along*2.6)));
        float grain=fract(sin(dot(floor(artWall.zy*96.),vec2(24.81,13.03)))*2467.);
        diffuseColor.rgb*=.954+.040*grain*(1.-smoothstep(.005,.035,fwidth(artWall.y)))-.067*(1.-smoothstep(.001,.005+fwidth(artWall.y),seam))-wet-.08*exp(-artWall.y*2.8);
      `);
    };
    function part(name,g,m){
      g.computeVertexNormals();const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;
    }
    // A closed strip following the surveyed sweep. The two lips keep a real soffit in oblique views.
    function sweep(name,m,start,end,out,inside,lo,hi){
      const points=[],indices=[],uv=[],count=Math.ceil((end-start)/.47);
      for(let i=0;i<=count;i++){
        const z=T.MathUtils.lerp(start,end,i/count),x=front(z),y0=typeof lo==="function"?lo(z):lo,y1=typeof hi==="function"?hi(z):hi;
        const cross=[[x+out,y0],[x+out,y1],[x+inside,y1],[x+inside,y0]];
        for(let j=0;j<4;j++)for(const [u,y] of [cross[j],cross[(j+1)%4]]){
          points.push(u,y,z);uv.push(z/1.3,y/1.3);
        }
        if(i)for(let j=0;j<8;j+=2){const k=i*8+j;indices.push(k-8,k-7,k+1,k-8,k+1,k);}
      }
      for(const [base,reverse] of [[0,true],[8*count,false]]){
        const seq=[base,base+2,base+4,base,base+4,base+6];indices.push(...(reverse?seq.reverse():seq));
      }
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(points,3));g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.setIndex(indices);part(name,g,m);
    }
    function panel(m,a,c,out,y,h,thick,tilt=0){
      const x=front(a),X=front(c),yaw=Math.atan2(X-x,c-a),length=Math.hypot(X-x,c-a);
      box(m,(X+x)/2+out,y,(a+c)/2,thick,h,length,yaw,tilt);
    }
    function straightWing(west,east,north,south,height){
      const w=east-west,d=south-north,cx=(east+west)/2,cz=(south+north)/2;
      box(cream,cx,height/2,cz,w,height,d);
      box(band,cx,height+.04,cz,w+.19,.14,d+.20);
      const n=Math.round(w/3.15),span=w/n;
      for(const side of [-1,1]){
        const edge=side>0?south:north;
        for(let j=0;j<n;j++)for(let level=0;level<4;level++){
          const x=west+(j+.5)*span,y=1.35+2.12*level,sash=span-.52;
          box(black,x,y,edge+side*.026,sash,1.35,.06);
          for(let k=0;k<3;k++)box(glass[(j+k+level)%4],x+(k-1)*sash/3,y,edge+side*.066,sash/3-.044,1.25,.055);
          box(rim,x,y+.30,edge+side*.11,sash,.038,.044);
          box(soffit,x,y-.70,edge+side*.07,sash+.12,.083,.29);
        }
      }
      const bays=Math.max(3,Math.round(d/2.67)),bw=d/bays;
      for(let i=0;i<bays;i++)for(let l=0;l<4;l++){
        const z=north+(i+.5)*bw,y=1.38+l*2.12;
        box(black,east+.022,y,z,.068,1.33,bw-.28);
        for(const side of [-1,1])box(glass[(i+l+(side+1)/2)%4],east+.066,y,z+side*(bw-.34)*.25,.085,1.25,(bw-.40)*.5);
        box(rim,east+.126,y+.33,z,.072,.042,bw-.28);
        box(band,east+.076,y-.71,z,.27,.12,bw-.18);
      }
    }
    straightWing(-162.7,-131.3,200.0,209.6,9.06);
    straightWing(-177.7,-146.7,223.1,233.0,9.07);
    sweep("中翼连接段",cream,223.1,233.0,-3.97,-11.00,0,9.05);
    straightWing(-185.9,-152.2,247.5,257.0,9.07);
    sweep("南翼连接段",cream,249.77,257.0,-3.97,-9.38,0,9.05);
    const titleA=229.65,titleB=239.55,galleryEnd=249.75;
    function ribbonWing(a,c,n){
      sweep("逸夫楼弧形教学翼",cream,a,c,-.66,-4.73,0,9.08);
      for(let l=0;l<4;l++){
        const base=.17+2.17*l,low=base+.43,high=base+1.89,trans=low+.93;
        sweep("灰色横向窗带",band,a,c,.10,-.74,base+.014,low);
        sweep("窗带滴水边",soffit,a,c,.155,-.44,high,high+.126);
        for(let i=0;i<n;i++){
          const start=T.MathUtils.lerp(a,c,i/n),end=T.MathUtils.lerp(a,c,(i+1)/n);
          panel(black,start,end,-.29,(low+high)/2,high-low,.12);
          for(let j=0;j<3;j++){
            const left=T.MathUtils.lerp(start,end,j/3),right=T.MathUtils.lerp(start,end,(j+1)/3);
            const ajar=(i*5+l*3+j*2)%13===2,angle=ajar?.238:0,h=high-trans-.055;
            panel(glass[(l+i+j)%4],left+.017,right-.017,-.183,(low+trans)/2,trans-low-.033,.058);
            panel(glass[(l+i+j+1)%4],left+.022,right-.022,-.184+Math.sin(angle)*h*.5,high-.03-Math.cos(angle)*h/2,h,.051,angle);
            if(ajar)panel(rim,left+.016,right-.016,-.157+Math.sin(angle)*h,high-.03-Math.cos(angle)*h,.037,.063,angle);
            panel(rim,left,left+.026,-.123,(low+high)/2,high-low,.069);
          }
          panel(rim,start,end,-.118,trans,.045,.086);
        }
      }
      sweep("教学翼女儿墙",cream,a,c,.08,-.74,8.92,9.48);
    }
    ribbonWing(207.8,titleA,8);ribbonWing(galleryEnd,263.02,5);
    sweep("逸夫教学楼题字墙",cream,titleA,titleB,.17,-4.81,0,9.86);
    // Top glazing extends across the sign bay. Individual flush frames and a few opening lights sit over the lettering.
    for(let i=0;i<6;i++){
      const a=T.MathUtils.lerp(titleA+.18,titleB-.17,i/6),c=T.MathUtils.lerp(titleA+.18,titleB-.17,(i+1)/6);
      for(let j=0;j<2;j++)panel(glass[(i+j)%4],a+.021,c-.019,.226,7.49+j*.89,.86,.064);
      panel(black,a,a+.024,.260,7.94,1.81,.060);
      if(i===1 || i===4)panel(rim,a+.026,c-.03,.299,7.19,.036,.088);
      if(i%2===0){
        panel(black,a+.12,c-.16,.192,2.02,1.73,.073);
        panel(glass[(i+1)%4],a+.16,c-.20,.243,2.02,1.64,.066);
        panel(rim,a+.14,c-.18,.288,2.46,.047,.062);
        panel(soffit,a+.07,c-.10,.268,1.115,.072,.284);
      }
    }
    // End windows face the open gallery on both wings. Deep sills and
    // side reveals are visible on foot below the two connecting slabs.
    for(const [edge,face] of [[titleB,1],[galleryEnd,-1]]){
      const outer=front(edge),z=edge+face*.045;
      for(let l=0;l<4;l++){
        const y=1.47+l*2.09;
        box(black,outer-1.78,y,z,3.06,1.35,.095);
        for(let j=0;j<4;j++){
          const x=outer-2.91+j*.761;
          box(glass[(j+l)%4],x,y,z+face*.050,.720,1.25,.058);
          box(rim,x+.366,y,z+face*.083,.036,1.28,.079);
        }
        box(rim,outer-1.77,y+.35,z+face*.091,3.01,.038,.091);
        box(soffit,outer-1.76,y-.705,z+face*.082,3.18,.1,.247);
      }
    }
    for(let l=0;l<4;l++){
      const low=.48+2.16*l;
      panel(black,titleB-.63,titleB-.015,.225,low+.77,1.54,.069);
      panel(glass[(l+1)%4],titleB-.603,titleB-.043,.273,low+.79,1.42,.052);
      panel(rim,titleB-.62,titleB-.032,.319,low+1.13,.035,.068);
    }
    sweep("题字墙顶压边",soffit,titleA,titleB,.228,-.10,9.84,9.91);
    const paths=new T.ShapePath();
    for(const loop of CampusYifuDetails.letters){
      paths.moveTo(...loop[0]);for(const xy of loop.slice(1))paths.lineTo(...xy);paths.currentPath.closePath();
    }
    const letters=new T.ExtrudeGeometry(paths.toShapes(false),{depth:.005,bevelEnabled:true,bevelSize:.0008,bevelThickness:.0008,bevelSegments:2,curveSegments:4});
    const v=letters.attributes.position,textureUV=letters.attributes.uv,scale=8.65;
    for(let i=0;i<v.count;i++){
      const z=titleB-.54-v.getX(i)*scale;
      textureUV.setXY(i,v.getX(i),v.getY(i)*CampusYifuDetails.inkAspect);
      v.setXYZ(i,front(z)+.186+v.getZ(i)*scale,3.012+v.getY(i)*scale,z);
    }
    const enamel=mat("楼名绛红烤漆",0xffffff,.49,.20);enamel.map=samples.yifuInk;
    part("逸夫教学楼题字与落款",letters,enamel);
    // Raised open galleries: real slabs and separate round columns leave sightlines under both bridges.
    for(const y of [3.05,6.02]){
      sweep("逸夫楼架空连廊板",soffit,titleB,galleryEnd,.24,-3.48,y-.25,y);
      sweep("廊板浅色封边",cream,titleB,galleryEnd,.31,.17,y-.39,y+.045);
      sweep("柱廊下纵梁",soffit,titleB,galleryEnd,-2.89,-3.26,y-.47,y-.23);
      sweep("廊板下缘滴水槽",band,titleB,galleryEnd,.23,.12,y-.402,y-.38);
      for(let j=0;j<5;j++){
        const z=titleB+.36+j*2.30;
        box(soffit,front(z)-1.59,y-.355,z,3.62,.23,.20);
        box(band,front(z)-1.60,y-.252,z+.58,3.54,.012,.025);
      }
      for(const off of [-.03,-3.25]){
        for(const dh of [.31,.65,.73])sweep("外廊金属栏杆",rim,titleB,galleryEnd,off+.035,off-.035,y+dh-.026,y+dh+.026);
        for(let z=titleB+.08;z<galleryEnd;z+=.68)rod(rim,[front(z)+off,y,z],[front(z)+off,y+.73,z],.020);
      }
    }
    for(const z of [titleB+.38,243.22,246.76,galleryEnd-.22]){
      for(const off of [.02,-3.15]){
        rod(post,[front(z)+off,.13,z],[front(z)+off,crown(z)-.22,z],off>0?.20:.165);
        rod(plinth,[front(z)+off,.124,z],[front(z)+off,.345,z],off>0?.237:.20);
      }
    }
    // A continuous overhead steel trellis casts individual strips of shade on the plaster and forecourt.
    for(const slide of [-3.57,-2.12,-.57,1.02]){
      sweep("逸夫楼顺弧屋面边梁",slide===1.02?metal:joint,207.35,269.25,slide+.083,slide-.083,
        z=>crown(z)-(slide===1.02?.45:.28),z=>crown(z)+.022);
    }
    sweep("屋顶格架深色折边",joint,207.35,269.25,1.12,.77,z=>crown(z)-.47,z=>crown(z)-.38);
    for(let z=207.36;z<269.28;z+=.82){
      const x=front(z),y=crown(z);
      box(metal,x-1.25,y-.068,z,4.76,.115,.140);
      if(Math.round((z-207.36)/.82)%5===0 && (z<titleB || z>galleryEnd))
        rod(post,[x-1.01,9.15,z],[x-1.01,y-.17,z],.118);
    }
    // Glass foyer and outside approach at the south end; the hall's shallow barrel turns away behind it.
    const hallX=-148.9,hallZ=267.6,hallR=8.65,hallD=15.05;
    const northEnd=hallZ-hallD*.5,westEnd=hallX-hallR,eastEnd=hallX+hallR;
    const outline=[[westEnd,272.04],[-156.79,273.43],[-155.42,274.59],[-153.67,275.32],
      [-151.92,275.54],[-150.45,275.33],[-148.86,274.77],[-146.26,273.45],[-142.9,271.71],
      [eastEnd,270.29],[front(269.06),269.06]];
    const edgeAt=x=>{
      const i=outline.findIndex(p=>p[0]>=x);
      if(i<1)return i===0?outline[0][1]:outline.at(-1)[1];
      const [a,z]=outline[i-1],[c,w]=outline[i];
      return T.MathUtils.lerp(z,w,(x-a)/(c-a));
    };
    const crest=x=>5.70+2.86*Math.sqrt(Math.max(0,1-((x-hallX)/hallR)**2));
    const hood=[],huv=[],hi=[],rows=16,cols=80;
    for(let l=0;l<=rows;l++)for(let k=0;k<=cols;k++){
      const a=Math.PI*k/cols,across=hallR*Math.cos(a),y=5.70+2.86*Math.sin(a);
      const z=T.MathUtils.lerp(northEnd,edgeAt(hallX+across)+.075,l/rows);
      hood.push(hallX+across,y,z);huv.push(k/cols,l/rows);
      if(l && k){const n=l*(cols+1)+k;hi.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);}
    }
    const roof=new T.BufferGeometry();roof.setAttribute("position",new T.Float32BufferAttribute(hood,3));
    roof.setAttribute("uv",new T.Float32BufferAttribute(huv,2));roof.setIndex(hi);
    const zinc=mat("音乐厅弧形金属屋面",0xa4adb0,.51,.28);
    zinc.onBeforeCompile=s=>{s.vertexShader="varying vec2 barrelUV;\n"+s.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\nbarrelUV=uv;");
      s.fragmentShader="varying vec2 barrelUV;\n"+s.fragmentShader.replace("#include <color_fragment>","#include <color_fragment>\nfloat line=abs(fract(barrelUV.y*33.+.5)-.5);diffuseColor.rgb*=.98-.15*(1.-smoothstep(.014,.045+fwidth(line),line));");};
    part("橘颂音乐厅拱顶",roof,zinc);
    const core=new T.Shape([[westEnd,northEnd],[eastEnd,northEnd],...outline.slice(0,-1).reverse().map(([x,z])=>[x,z-.48])]
      .map(([x,z])=>new T.Vector2(x,-z)));
    const shell=new T.ExtrudeGeometry(core,{depth:5.70,bevelEnabled:false});shell.rotateX(-Math.PI/2);
    part("音乐厅南翼厅体",shell,cream);
    // The bowed auditorium has an oblique return. The glass and shadow boxes sit
    // inside the projecting cladding, so its thickness reads from the far crossing.
    function returnPanel(m,a,c,off,y,h,d){
      const z=edgeAt(a),w=edgeAt(c),dx=c-a,dz=w-z,len=Math.hypot(dx,dz);
      box(m,(a+c)/2-dz*off/len,y,(z+w)/2+dx*off/len,len,h,d,-Math.atan2(dz,dx));
    }
    const roofFace=[],roofUv=[],roofIx=[];
    for(let i=0;i<=80;i++){
      const x=hallX-hallR*Math.cos(Math.PI*i/80),z=edgeAt(x),top=crest(x);
      for(const y of [5.59,top]){roofFace.push(x,y,z-.18);roofUv.push(x*.84,y*.84);}
      if(i){const k=i*2;roofIx.push(k-2,k-1,k+1,k-2,k+1,k);}
      if(i>0){const a=hallX-hallR*Math.cos(Math.PI*(i-1)/80);
        rod(joint,[a,crest(a)-.008,edgeAt(a)+.05],[x,top-.008,z+.05],.054);}
    }
    const endWall=new T.BufferGeometry();endWall.setAttribute("position",new T.Float32BufferAttribute(roofFace,3));
    endWall.setAttribute("uv",new T.Float32BufferAttribute(roofUv,2));endWall.setIndex(roofIx);
    part("音乐厅南侧曲面檐墙",endWall,cream);
    const drip=mat("音乐厅折边水槽",0x858d8d,.66,.32);
    for(let j=1;j<outline.length;j++){
      const a=outline[j-1][0],c=outline[j][0],bayCount=Math.max(1,Math.round(Math.hypot(c-a,edgeAt(c)-edgeAt(a))/1.28));
      const foyer=j>=6;
      returnPanel(cream,a,c,-.30,2.88,5.76,.13);
      returnPanel(plinth,a,c,.019,.27,.50,.20);
      returnPanel(cream,a,c,-.023,foyer?5.38:5.14,foyer?.56:1.05,.20);
      returnPanel(soffit,a,c,.090,5.70,.11,.39);
      returnPanel(drip,a,c,.261,5.715,.094,.055);
      if(!foyer){
        returnPanel(cream,a,c,.012,1.46,2.26,.16);
        returnPanel(band,a,c,.042,2.65,.15,.22);
      }
      const lo=foyer?.62:2.77,hi=foyer?5.10:4.60;
      for(let k=0;k<bayCount;k++){
        const p=T.MathUtils.lerp(a,c,k/bayCount),q=T.MathUtils.lerp(a,c,(k+1)/bayCount);
        returnPanel(black,p,q,-.13,(lo+hi)/2,hi-lo+.08,.087);
        const levels=foyer?3:2,pane=(hi-lo)/levels;
        for(let l=0;l<levels;l++){
          const y=lo+(l+.5)*pane;
          returnPanel(foyerGlass[(j+k+l)%4],p+.017,q-.017,-.092,y,pane-.043,.044);
          returnPanel(rim,p,q,-.046,y+.5*pane,.040,.070);
        }
        returnPanel(rim,p,p+Math.min(.036,(q-p)*.3),-.04,(lo+hi)/2,hi-lo,.082);
        returnPanel(soffit,p,q,.018,lo-.053,.11,.32);
        if(foyer && (k+j)%3===1){
          rod(rim,[p,3.47,edgeAt(p)+.020],[q,5.07,edgeAt(q)+.020],.022);
          rod(rim,[q,3.47,edgeAt(q)+.020],[p,5.07,edgeAt(p)+.020],.015);
        }
      }
      if(j===3 || j===8){
        const x=a+.09,z=edgeAt(x)+.22;
        rod(drip,[x,5.69,z],[x,5.51,z],.061);rod(drip,[x,5.51,z],[x,5.34,z-.094],.059);
        rod(drip,[x,5.34,z-.094],[x,.24,z-.094],.056);
        for(const y of [.73,2.46,4.35])rod(band,[x,y,z-.074],[x,y+.043,z-.074],.068);
      }
    }
    // Shallow standing seams run over the arch and end at the curved eave.
    for(let j=1;j<16;j++)for(let i=0;i<32;i++){
      const p=k=>{const x=hallX-hallR*Math.cos(Math.PI*k/32);return [x,crest(x)+.019,T.MathUtils.lerp(northEnd,edgeAt(x)+.052,j/16)];};
      rod(metal,p(i),p(i+1),.016);
    }
    const endGable=new T.Shape();endGable.moveTo(-hallR,0);
    for(let i=0;i<=54;i++){const a=Math.PI*(1-i/54);endGable.lineTo(hallR*Math.cos(a),2.86*Math.sin(a));}
    endGable.closePath();
    const gable=new T.ShapeGeometry(endGable);gable.translate(hallX,5.70,northEnd);part("音乐厅北山墙",gable,cream);
    sweep("音乐厅入口玻璃门厅背墙",soffit,262.94,269.06,-.39,-3.55,.12,8.25);
    for(let i=0;i<5;i++)for(let j=0;j<4;j++){
      const a=262.94+i*1.22,y=1.45+(j+.5)*1.67;
      panel(foyerGlass[(i+j)%4],a+.027,a+1.198,.065,y,1.62,.085);
      panel(rim,a,a+.058,.113,y,1.68,.13);
      panel(rim,a,a+1.22,.12,y+.814,.052,.13);
    }
    // Paired mullions and diagonal tension rods on the high glazed foyer.
    for(let i=0;i<3;i++){
      const a=263.00+i*1.96,c=a+1.91;
      for(const h of [3.42,5.07]){
        rod(rim,[front(a)+.172,h,a],[front(c)+.172,h+1.63,c],.019);
        rod(rim,[front(a)+.172,h+1.63,a],[front(c)+.172,h,c],.014);
      }
    }
    const doorBase=.12+steps*rise,doorHigh=doorBase+1.26;
    panel(black,stepZ-1.38,stepZ+1.38,.18,doorBase+.68,1.39,.108);
    for(const dir of [-1,1]){
      const z=stepZ+dir*.61;
      panel(glass[dir<0?0:2],z-.57,z+.57,.261,doorBase+.647,1.235,.064);
      for(const d of [-.59,.59])panel(rim,z+d-.015,z+d+.015,.309,doorBase+.65,1.27,.08);
      const handle=z-dir*.43,x=front(handle)+.388;
      rod(rim,[x,doorBase+.38,handle],[x,doorBase+.92,handle],.016);
      for(const h of [.42,.88])rod(rim,[x-.071,doorBase+h,handle],[x,doorBase+h,handle],.012);
      panel(band,z-.59,z+.59,.314,doorBase+.070,.095,.035);
    }
    panel(rim,stepZ-1.34,stepZ+1.34,.321,doorHigh+.048,.079,.105);
    const zn=stepZ-stepWidth/2,zs=stepZ+stepWidth/2;
    sweep("音乐厅阶顶平台",plinth,zn,zs,landingDepth+.001,.084,.12,.12+steps*rise);
    for(let i=0;i<steps;i++){
      const outer=landingDepth+(i+1)*run,top=.12+rise*(steps-i);
      sweep("音乐厅石阶踏面",plinth,zn,zs,outer,outer-run-.001,.12,top);
      sweep("音乐厅踏步止滑条",band,zn+.013,zs-.013,outer-.014,outer-.046,top,top+.004);
    }
    for(const side of [-1,1]){
      const z=stepZ+side*(stepWidth/2-.06);
      for(const i of [0,Math.floor(steps/2),steps-1]){
        const x=stepFaceAt(z)+(i+.52)*run,h=stairHeight(x,z);
        rod(rim,[x,h,z],[x,h+.62,z],.025);
      }
      rod(rim,[stepFaceAt(z)+.52*run,.12+steps*rise+.62,z],[stepFaceAt(z)+(steps-.48)*run,.12+rise+.62,z],.035);
    }
    b.flush();return group;
  }
  window.CampusYifuBuilding={front,build,batch,stairHeight,stepZ,stepFace,stepFaceAt,stepWidth,steps,run,rise};
})();
