// The L-building's walk, window walls and planting share its survey frame.
(() => {
  const T=window.THREE;
  const campus=window.CAMPUS.buildings,site=campus.find(b=>b.id==="science"),library=campus.find(b=>b.id==="library");
  const faceX=site.x-library.x+site.w/2,centerZ=site.y-library.y;
  const portal=[-6.10,4.83],walls=[-6.55,8.65],linkDepth=4.87,back=site.w-7.47;
  const world=(u,d)=>[faceX-d,centerZ+u];
  // A planted strip with round ends, slightly oblique to the walls in the campus plan.
  const start=[.86,14.39],end=[2.36,28.76],radius=2.63;
  const du=end[0]-start[0],dd=end[1]-start[1],length=Math.hypot(du,dd);
  function gardenDistance(u,d) {
    const t=T.MathUtils.clamp(((u-start[0])*du+(d-start[1])*dd)/(length*length),0,1);
    return Math.hypot(u-start[0]-du*t,d-start[1]-dd*t)-radius;
  }
  const trees=[
    {u:.20,d:14.46,h:5.96,r:2.25,lean:[.36,-.18],airy:false},
    {u:2.84,d:18.20,h:4.38,r:1.75,lean:[-.13,.36],airy:true},
    {u:.47,d:22.90,h:6.88,r:3.16,lean:[-.55,-.28],airy:false},
    {u:3.07,d:26.24,h:4.65,r:1.78,lean:[.30,.30],airy:false},
    {u:1.94,d:29.04,h:6.03,r:2.36,lean:[.35,.19],airy:true},
  ];
  const mirrorPosition=world(-2.75,19.35);
  const soilY=.239,level=d=>.12+.025*T.MathUtils.clamp((d-linkDepth)/31,0,1);
  function height(x,z) {
    const d=faceX-x,u=z-centerZ,bounds=d<linkDepth+.30?portal:walls;
    return d>=-1.64 && d<=back && u>=bounds[0] && u<=bounds[1]?level(d):null;
  }
  function canWalk(x,z) {
    const d=faceX-x,u=z-centerZ,bounds=d<linkDepth+.39?portal:walls;
    return d>=-1.64 && d<back-.34 && u>bounds[0]+.43 && u<bounds[1]-.43 && gardenDistance(u,d)>.21;
  }
  function region(x,z) {
    const d=faceX-x,u=z-centerZ;
    if(d>=-.04 && canWalk(x,z))return d<linkDepth+.24?"science-underpass":"science-courtyard";
    if(d> -8.7 && d<0 && u> -2.92 && u<6.82)return "science-forecourt";
    return null;
  }
  function stop(place,hint,u,d,targetU,targetY,targetD) {
    const [x,z]=world(u,d),[tx,tz]=world(targetU,targetD);
    return {place,hint,section:"teaching",x,z,look:[tx,targetY,tz]};
  }
  const stops={
    "science-forecourt":stop("理科楼 · 花池之间","从两座花池间朝玻璃连廊走，穿过前方柱间的开口可进内院",1.20,-7.09,-.04,2.92,7.64),
    "science-underpass":stop("理科楼 · 连廊下","抬头可看廊底和边梁，继续向前出廊，沿中央绿地两侧都能走",2.42,.72,-.90,4.41,7.20),
    "science-courtyard":stop("理科楼 · 内院","沿树池绕行可近看教室窗带，回身可从连廊下望见前场", -3.95,11.64,2.72,3.29,22.70),
  };

  function build(science,m,street) {
    const block=(mat,u,y,d,w,h,span,tilt=0,roll=0)=>science.block(mat,u,y,street+d,w,h,span,tilt,roll);
    const surface=(name,hex,roughness=.86,extra={})=>{
      const mat=new T.MeshStandardMaterial({name,color:hex,roughness,envMapIntensity:.39,...extra});
      return mat;
    };
    // Coordinates stay fixed across a whole bay (including instanced mouldings and tilted sashes).
    function finish(mat,tag,code,uniforms={},light="") {
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniforms);
        shader.vertexShader="varying vec3 vCourt; varying vec2 vCourtUv;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
          #include <begin_vertex>
          vec4 courtVertex=vec4(position,1.);
          #ifdef USE_INSTANCING
            courtVertex=instanceMatrix*courtVertex;
          #endif
          vCourt=courtVertex.xyz;vCourt.z-=${street.toFixed(3)};vCourtUv=uv;`);
        const declarations=Object.keys(uniforms).map(key=>{
          const type=key==="courtMirror"?"samplerCube":key==="mirrorReady"?"float":"sampler2D";
          return "uniform "+type+" "+key+";";
        }).join("\n");
        shader.fragmentShader="varying vec3 vCourt; varying vec2 vCourtUv;\n"+declarations+"\n"+shader.fragmentShader
          .replace("#include <color_fragment>","#include <color_fragment>\n"+code)
          .replace("#include <output_fragment>",light+"\n#include <output_fragment>");
      };
      mat.customProgramCacheKey=()=>tag;
      return mat;
    }
    const paving=finish(surface("理科楼庭院石板",0xa5a295),"science-court-ground",`
      vec2 p=vCourt.xz, cell=vec2(p.y/.69,p.x/.45);cell.x+=.5*mod(floor(cell.y),2.);
      vec2 dist=abs(fract(cell+.5)-.5)*vec2(.69,.45);
      float aa=max(fwidth(p.x),fwidth(p.y)), joint=(1.-smoothstep(.002,.006+aa*.48,min(dist.x,dist.y)))*(1.-smoothstep(.030,.18,aa));
      float tone=fract(sin(dot(floor(cell),vec2(21.47,73.13)))*1328.3);
      float grain=fract(sin(dot(floor(p*106.),vec2(17.61,38.71)))*1873.1);
      float shade=smoothstep(-.35,1.75,p.y)*(1.-smoothstep(3.40,6.50,p.y));
      float wall=min(p.x+6.55,8.65-p.x);
      float ao=.11*exp(-max(0.,wall))+.34*shade+.08*exp(-abs(p.y-4.73)*1.75);
      float edge=1.-smoothstep(.20,.26,wall);
      float fleck=dot(texture2D(stonePhoto,p*vec2(.71,.89)).rgb,vec3(.3,.55,.15));
      diffuseColor.rgb*=(.80+.15*tone+.18*fleck+.052*grain*(1.-smoothstep(.01,.04,aa)))*(1.-.44*joint)*(1.-ao)*(1.-.18*edge);
    `,{stonePhoto:{value:m.samples.flags}},`
      float cover=smoothstep(.23,1.99,vCourt.z)*(1.-smoothstep(3.59,6.36,vCourt.z));
      outgoingLight*=1.-.21*cover;
    `);
    function mesh(name,mat,pos,indices,uv) {
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      if(uv)g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setIndex(indices);g.computeVertexNormals();science.part(name,g,mat);
    }
    const p=[],indices=[];
    for(const [a,b,l,r] of [[.46,linkDepth,portal[0]-.05,portal[1]+.04],[linkDepth,back,walls[0]-.02,walls[1]+.02]]) {
      const i=p.length/3;
      for(const [u,d] of [[l,a],[l,b],[r,b],[r,a]])p.push(u,level(d),street+d);
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    mesh("理科楼内院铺地",paving,p,indices);
    const coping=finish(surface("内院绿地浅石边",0xa6a49a),"science-court-coping",`
      float joint=abs(fract(vCourtUv.x+.5)-.5);
      diffuseColor.rgb*=.98-.28*(1.-smoothstep(.005,.018+fwidth(vCourtUv.x),joint))-.06*exp(-vCourtUv.y*9.);
    `);
    const lawn=finish(surface("树下疏草与种植土",0x879059),"science-court-grass",`
      vec2 p=vCourt.xz;
      float moss=.53+.24*sin(p.x*2.8+sin(p.y*1.1))+.13*sin(p.y*4.2-p.x*3.8);
      float turf=smoothstep(.22,.72,moss);
      float bark=1.; ${trees.map(t=>"bark=min(bark,smoothstep(.25,1.81,distance(p,vec2("+t.u.toFixed(2)+","+t.d.toFixed(2)+"))));").join("\n")}
      vec3 grassPhoto=texture2D(grassSample,p*vec2(.69,.83)+.051*vec2(sin(p.y),cos(p.x))).rgb;
      float grain=fract(sin(dot(floor(p*89.),vec2(29.17,54.21)))*2931.9);
      vec3 earth=vec3(.114,.078,.044)*(.66+.43*grain+.18*sin(p.y*18.+p.x*9.));
      vec3 turfColor=vec3(.19,.225,.101)*(.48+dot(grassPhoto,vec3(.46,.79,.23))*.98)*(.88+.17*grain);
      diffuseColor.rgb=mix(earth,turfColor,smoothstep(.05,.92,bark)*(.83+.16*turf));
    `,{grassSample:{value:m.samples.turf}});
    // Sample the same offset segment used for walking clearance. UV follows its perimeter.
    const garden=[],sod=[],rimUV=[],rimIndices=[],sodIndices=[];
    const bearing=Math.atan2(dd,du);
    for(const [j,[u,d]] of [end,start].entries()) {
      for(let k=0;k<=32;k++){
        const a=bearing-Math.PI/2+Math.PI*(j+k/32);
        garden.push([u,d,Math.cos(a),Math.sin(a)]);
      }
    }
    garden.push(garden[0]);
    const rim=[];let lengthAlong=0,prev=null;
    for(const [i,[u,d,c,s]] of garden.entries()){
      const px=u+radius*c,pd=d+radius*s;
      if(prev)lengthAlong+=Math.hypot(px-prev[0],pd-prev[1]);prev=[px,pd];
      for(const [offset,y,v] of [[0,level(pd)-.014,0],[0,.253,.48],[-.023,.273,.55],[-.146,.273,.93],[-.16,soilY,.99]]){
        rim.push(px+offset*c,y,street+pd+offset*s);rimUV.push(lengthAlong/.83,v);
      }
      sod.push(px-.153*c,soilY,street+pd-.153*s);
      if(i){const n=i*5;for(let k=0;k<4;k++)rimIndices.push(n-5+k,n+k+1,n+k,n-5+k,n-4+k,n+k+1);
        sodIndices.push(garden.length,i,i-1);}
    }
    sod.push((start[0]+end[0])/2,soilY,street+(start[1]+end[1])/2);
    coping.side=T.DoubleSide;mesh("内院绿地石边",coping,rim,rimIndices,rimUV);
    mesh("内院树下种植地",lawn,sod,sodIndices);

    // At walking height the bed breaks into grass tufts, exposed soil at the
    // stems, and a little dry litter. Keep every blade inside the stone edge.
    let state=173241;
    const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
    const green=[],greenColors=[],greenFaces=[],litter=[],litterColors=[],litterFaces=[];
    function coloredPlant(name,points,colors,faces){
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(points,3));
      g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.setIndex(faces);g.computeVertexNormals();
      science.part(name,g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    }
    for(let i=0;i<2850;i++){
      const u=-2.06+random()*7.12,d=11.58+random()*20.08,dist=gardenDistance(u,d);
      if(dist>-.24)continue;
      const rootDistance=Math.min(...trees.map(t=>Math.hypot(u-t.u,d-t.d)));
      const theta=random()*Math.PI*2;
      if(rootDistance<1.96 && random()<.52){
        const l=.039+.062*random(),w=l*(.26+.19*random()),c=Math.cos(theta),s=Math.sin(theta),k=litter.length/3;
        const tint=new T.Color([0xb6a57e,0x99836b,0x968861,0xb1a066][i%4]).convertSRGBToLinear();
        for(const [along,across,up,value] of [[-l,0,.009,.65],[-.1*l,-w,.005,.71],[.08*l,0,.018,.86],[0,w,.008,.95],[l,0,.009,.82]]){
          litter.push(u+along*c-across*s,soilY+up,street+d+along*s+across*c);
          litterColors.push(tint.r*value,tint.g*value,tint.b*value);
        }
        litterFaces.push(k,k+2,k+1,k,k+3,k+2,k+1,k+2,k+4,k+2,k+3,k+4);
      }
      const patch=.55+.30*Math.sin(u*3.4+d*.8)+.15*Math.sin(d*3.1-u);
      if(rootDistance<.42 || random()>.22+.69*patch)continue;
      const high=(.023+random()*.047)*(.63+.49*patch),base=new T.Color([0x89945b,0xa2a76a,0x969a60,0x889052][i%4]);
      for(let j=0;j<5;j++){
        const a=theta+j*2.4+(random()-.5)*.89,c=Math.cos(a),s=Math.sin(a),w=.004+random()*.0065;
        const y=soilY+.001,bx=u+c*.024,bz=street+d+s*.024,h=high*(.74+.6*random()),k=green.length/3;
        green.push(bx-w*s,y,bz+w*c,bx+w*s,y,bz-w*c,
          bx+c*h*.40-w*s*.55,y+h*.69,bz+s*h*.40+w*c*.55,bx+c*h*.4+w*s*.55,y+h*.69,bz+s*h*.4-w*c*.55,
          bx+c*h*1.04,y+h,bz+s*h*1.04);
        for(const tint of [.49,.57,.79,.85,1.01])greenColors.push(base.r*tint,base.g*tint,base.b*tint);
        greenFaces.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
      }
    }
    coloredPlant("理科楼树池丛草",green,greenColors,greenFaces);
    coloredPlant("内院根部落叶",litter,litterColors,litterFaces);

    const render=finish(surface("庭院教学翼浅色墙砖",0xc4c3b9),"science-court-lime",`
      vec2 p=vec2(vCourt.z,vCourt.y);
      float joint=abs(fract(p.y/.155+.5)-.5)*.155;
      float wet=exp(-fract((p.y+.42)/2.27)*7.)*(.5+.5*sin(p.x*9.+sin(p.x*3.)));
      float pilaster=abs(fract((p.x-4.97)/3.656+.5)-.5)*3.656;
      float age=.035*(.5+.5*sin(p.x*19.+sin(p.y*.8)))*exp(-mod(p.y+.55,2.27)*4.);
      float returnShade=1.-smoothstep(.19,2.74,abs(p.x-4.79));
      diffuseColor.rgb*=.953-.081*(1.-smoothstep(.001,.005+fwidth(p.y),joint))-.10*wet-age
        -.047*exp(-pilaster*9.)-.13*exp(-max(0.,p.y-.15)*2.1)-.10*returnShade;

    `);
    const aluminum=surface("庭院窗框银白铝材",0xc8c9c1,.49,{metalness:.27});
    const gasket=surface("窗框橡胶与滴水槽",0x484d48,.88);
    const sill=surface("庭院窗台石",0xb0b1a7);
    const reveal=surface("内凹窗洞阴面",0x797f76);
    const grilles=finish(surface("实拍窗下花格",0xd4c9ae),"science-court-grille",`
      vec2 p=vCourt.zy;
      vec3 panel=texture2D(grilleSample,vec2(vCourtUv.x,.05+.90*vCourtUv.y)).rgb;
      vec2 gr=vec2(p.x*14.5+p.y*16.,p.x*14.5-p.y*16.);
      vec2 dist=abs(fract(gr+.5)-.5);
      float fade=1.-smoothstep(.09,.68,max(fwidth(gr.x),fwidth(gr.y)));
      float slot=smoothstep(.09,.27,min(dist.x,dist.y));
      diffuseColor.rgb*=(.71+.34*panel)*(.99-.24*slot*fade);
    `,{grilleSample:{value:m.samples.courtGrille}});
    const mirror={value:null},ready={value:0};
    const [mirrorX,mirrorZ]=mirrorPosition;
    // Intersect the reflected view ray with this courtyard's walls. Looking along a bay
    // moves the opposite windows, sky opening and tree silhouettes across its lites.
    const reflection=`
      vec3 surfacePoint=vec3(${faceX.toFixed(2)}-vCourt.z,vCourt.y,${centerZ.toFixed(2)}+vCourt.x);
      vec3 view=normalize(cameraPosition-surfacePoint);
      vec3 wallNormal=inverseTransformDirection(normal,viewMatrix);
      vec3 reflectedRay=reflect(-view,wallNormal);
      reflectedRay.x+=.005*sin(vCourt.y*2.8+vCourt.z*3.7);
      reflectedRay.z+=.007*cos(vCourt.y*2.4+vCourt.x*3.6);
      vec3 lo=vec3(${(faceX-back-.58).toFixed(2)},.06,${(centerZ+walls[0]-.64).toFixed(2)});
      vec3 hi=vec3(${(faceX-linkDepth+.43).toFixed(2)},12.9,${(centerZ+walls[1]+.64).toFixed(2)});
      vec3 rsign=mix(vec3(-1.),vec3(1.),step(vec3(0.),reflectedRay));
      vec3 depth=(mix(lo,hi,step(vec3(0.),reflectedRay))-surfacePoint)*rsign/max(abs(reflectedRay),vec3(.001));
      vec3 hit=surfacePoint+max(.015,min(depth.x,min(depth.y,depth.z)))*reflectedRay;
      vec3 reflected=textureCube(courtMirror,hit-vec3(${mirrorX.toFixed(2)},3.45,${mirrorZ.toFixed(2)})).rgb;
      float facing=clamp(abs(dot(view,wallNormal)),0.,1.);
    `;
    const panes=[0x647b72,0x4f655f,0x77867a,0x536b68].map(hex=>{
      const pane=finish(surface("内院教室玻璃",hex,.18,{metalness:.46,envMapIntensity:.84}),"science-court-window",`
        float bay=fract(sin(floor(vCourt.z/3.5)*76.1+floor(vCourt.y/2.27)*23.3)*641.9);
        vec3 panePhoto=texture2D(roomSample,vec2(vCourtUv.x*.78+.09,vCourtUv.y*.91+.04)).rgb;
        float curtain=(1.-smoothstep(.03,.16,abs(vCourtUv.x-.17-.51*bay)))*step(.46,bay);
        diffuseColor.rgb*=.76+.31*panePhoto;
        diffuseColor.rgb+=vec3(.033,.029,.022)*curtain;
      `,{roomSample:{value:m.samples.courtPane},courtMirror:mirror,mirrorReady:ready},reflection+`
        vec2 slope=vec2(abs(wallNormal.z)>.7?-view.x:view.z,view.y)/max(.22,facing);
        vec2 behind=vCourtUv-.12*clamp(slope,vec2(-2.),vec2(2.));
        float id=fract(sin(floor(vCourt.z*1.09+vCourt.x*.34)*51.4+floor((vCourt.y+.14)/2.27)*7.51)*781.3);
        float curtainWidth=mix(-.29,.68,fract(id*6.13));
        float drape=(1.-smoothstep(curtainWidth-.04,curtainWidth+.023,behind.x))*step(.32,id);
        float fold=.62+.38*cos((behind.x+.15*id)*29.);
        float transmittance=.73+.27*smoothstep(.012,.074,min(min(vCourtUv.x,1.-vCourtUv.x),min(vCourtUv.y,1.-vCourtUv.y)));
        vec3 room=vec3(.036,.050,.047)*(.51+.80*id)+.052*texture2D(roomSample,clamp(behind,.02,.98)).rgb;
        room+=drape*(.16+.15*id)*fold*vec3(1.,.98,.83);
        room+=smoothstep(.79,1.06,behind.y)*vec3(.036,.033,.026);
        float weight=.21+.28*pow(1.-facing,1.9)+.064*id;
        outgoingLight=mix(outgoingLight,mix(room*transmittance,reflected*vec3(.68,.82,.80),weight),mirrorReady);
      `);
      pane.userData.scienceCourtGlazing=true;pane.userData.courtMirror=mirror;pane.userData.mirrorReady=ready;
      return pane;
    });
    const linkGlass=[0x244249,0x294b55,0x365b62].map(hex=>{
      const mat=surface("内院连廊反光玻璃",hex,.16,{metalness:.60,envMapIntensity:1.00});
      finish(mat,"science-court-link","",{courtMirror:mirror,mirrorReady:ready},reflection+`
        vec3 glass=mix(vec3(.020,.048,.057),reflected*vec3(.47,.69,.77),.59+.17*(1.-facing));
        outgoingLight=mix(outgoingLight,glass,mirrorReady);
      `);
      mat.userData.scienceCourtGlazing=true;mat.userData.courtMirror=mirror;mat.userData.mirrorReady=ready;
      return mat;
    });
    const soffit=finish(surface("连廊底板灰白面层",0xacb0af),"science-court-soffit",`
      vec2 p=vCourt.xz;
      vec2 joint=abs(fract((p-vec2(-6.1,.36))/vec2(1.55,1.42)+.5)-.5)*vec2(1.55,1.42);
      float seam=(1.-smoothstep(.002,.012+max(fwidth(p.x),fwidth(p.y))*.5,min(joint.x,joint.y)));
      float approach=min(p.y,4.87-p.y);
      float ambient=.14*smoothstep(-.02,1.67,approach)+.13*exp(-max(0.,min(p.x+6.10,4.83-p.x))*1.13);
      float aggregate=fract(sin(dot(floor(p*125.),vec2(43.29,23.7)))*2173.3);
      float edgeTrace=exp(-abs(p.y-.34)*1.83)+.75*exp(-abs(p.y-4.66)*2.03);
      float wash=.034*edgeTrace*(.48+.52*cos(p.x*8.11+sin(p.x*4.29)));
      float panel=fract(sin(dot(floor((p-vec2(-6.1,.36))/vec2(1.55,1.42)),vec2(8.7,36.4)))*723.8);
      diffuseColor.rgb*=(.916+.038*panel+.040*aggregate-ambient-wash)*(1.-.32*seam);
    `);
    const steel=surface("连廊边框与泛水",0x8c9390,.49,{metalness:.37});
    const shadow=surface("连廊板缝暗面",0x606863);
    const middle=(portal[0]+portal[1])/2,span=portal[1]-portal[0];
    block(soffit,middle,6.53,linkDepth/2,span+.12,.25,linkDepth);
    for(const d of [.34,linkDepth-.17]){
      block(render,middle,6.43,d,span+.15,.36,.29);
      block(shadow,middle,6.286,d+(d<1?-.10:.10),span+.04,.018,.016);
    }
    for(const [i,side] of portal.entries()){
      const inward=i?-1:1;
      block(render,side,3.16,linkDepth*.5,.42,6.32,linkDepth+.03);
      block(sill,side,.28,linkDepth*.5,.47,.31,linkDepth+.04);
      block(soffit,side+inward*.17,6.29,linkDepth*.5,.30,.32,linkDepth-.31);
      const innerFace=side+inward*.218;
      for(const d of [.97,2.10,3.23,4.36]){
        block(shadow,innerFace,3.36,d,.009,5.72,.014);
        block(sill,innerFace,.374,d,.014,.33,.016);
      }
      block(sill,innerFace,3.29,linkDepth*.5,.011,.016,linkDepth-.12);
      const sideWall=walls[i],returnSpan=Math.abs(sideWall-side);
      block(render,(sideWall+side)/2,3.32,linkDepth-.035,returnSpan+.33,6.64,.32);
      block(render,sideWall,9.19,linkDepth-.09,.37,5.14,.37);
    }
    // The court looks back at a glazed elevation above an open passage. Its roof,
    // floor edge, gaskets and opening vents all have a return visible at an angle.
    const rearWidth=walls[1]-walls[0]+.20,nLights=13,paneW=rearWidth/nLights;
    for(const [row,[bottom,top]] of [[6.72,8.80],[9.10,11.41]].entries()){
      block(shadow,(walls[0]+walls[1])/2,bottom-.10,linkDepth-.09,rearWidth,.22,.29);
      block(steel,(walls[0]+walls[1])/2,top+.017,linkDepth+.01,rearWidth,.075,.17);
      for(let j=0;j<nLights;j++){
        const u=walls[0]-.10+(j+.5)*paneW,inner=linkDepth-.089,high=top-.06,transom=bottom+(top-bottom)*.69;
        block(linkGlass[(j+2*row)%3],u,(high+transom)/2,inner,paneW-.031,high-transom,.056);
        const open=(j+row*4)%7===2,angle=open?-.115:0,paneH=transom-bottom-.06;
        block(linkGlass[(j+row)%3],u,transom-.036-paneH/2*Math.cos(angle),inner-Math.sin(angle)*paneH/2,paneW-.046,paneH,.056,angle);
        block(steel,u-paneW/2,(bottom+top)/2,linkDepth-.018,.042,top-bottom,.12);
        block(steel,u,transom,linkDepth-.022,paneW,.038,.10);
        if(open)block(steel,u,transom-paneH,inner-Math.sin(angle)*paneH,paneW-.04,.043,.079,angle);
      }
    }
    block(render,(walls[0]+walls[1])/2,11.69,linkDepth-.11,rearWidth+.13,.37,.48);
    block(steel,(walls[0]+walls[1])/2,11.91,linkDepth-.06,rearWidth+.19,.066,.55);
    block(render,middle,6.63,linkDepth-.07,span+.25,.43,.28);
    // Across both sides the wall stands in front of the classroom glazing. The
    // window heads, individual mullions and reveals keep their depth when viewed along the walk.
    const n=10,from=linkDepth+.10,spacing=(back-from)/n,opening=spacing-.53;
    for(const [i,u] of walls.entries()){
      const facing=i?-1:1,outer=u-facing*.12;
      block(sill,outer,.32,(from+back)/2,.27,.64,back-from);
      for(let floor=0;floor<5;floor++){
        const base=.23+2.27*floor,low=base+.47,top=base+1.95,transom=top-.36;
        block(render,outer,base+.21,(from+back)/2,.34,.48,back-from);
        block(render,outer,top+.151,(from+back)/2,.36,.32,back-from);
        for(let j=0;j<n;j++){
          const d=from+(j+.5)*spacing,sashU=u-facing*.219;
          block(render,outer,(low+top)/2,d-spacing*.5+.02,.38,top-low+.015,.53);
          block(reveal,u-facing*.355,(low+top)/2,d,.24,top-low+.024,opening+.06);
          block(grilles,u+facing*.067,low-.233,d,.039,.253,opening-.10);
          block(aluminum,u+facing*.081,low-.092,d,.088,.039,opening+.018);
          block(sill,u-facing*.041,low-.018,d,.48,.075,opening+.14);
          block(gasket,sashU,(low+top)/2,d,.073,top-low,opening+.015);
          const lights=(j===3 || j===7)?5:4,w=opening/lights;
          for(let k=0;k<lights;k++){
            const v=d+(k+.5-lights/2)*w,ajar=(j*5+floor*7+k*3+i)%19===1;
            const tilt=ajar?facing*.23:0,ht=top-transom-.045;
            block(panes[(j+floor+k+i)%4],sashU+facing*.048,(low+transom)/2,v,.045,transom-low-.043,w-.053);
            block(panes[(j+floor+2*k+1)%4],sashU+facing*.047+Math.sin(tilt)*ht/2,
              top-.026-Math.cos(tilt)*ht/2,v,.04,ht,w-.056,0,tilt);
            block(aluminum,sashU+facing*.083,(low+top)/2,v-w/2,.075,top-low,.040);
            if(ajar)block(aluminum,sashU+facing*.057+Math.sin(tilt)*ht,top-.026-Math.cos(tilt)*ht,v,.05,.035,w-.034,0,tilt);
          }
          block(aluminum,sashU+facing*.083,(low+top)/2,d+opening/2,.075,top-low,.045);
          block(aluminum,sashU+facing*.086,transom,d,.079,.045,opening);
          block(aluminum,sashU+facing*.069,top-.022,d,.067,.044,opening+.035);
        }
      }
    }
    const rearSpan=walls[1]-walls[0]+.28,rearBay=rearSpan/4,rearMiddle=(walls[0]+walls[1])/2;
    for(let floor=0;floor<5;floor++){
      const base=.23+2.27*floor,low=base+.47,top=base+1.95;
      block(render,rearMiddle,base+.21,back+.07,rearSpan,.48,.32);
      block(render,rearMiddle,top+.151,back+.07,rearSpan,.32,.32);
      for(let j=0;j<4;j++){
        const w=rearBay-.54,u=rearMiddle+(j-1.5)*rearBay;
        block(render,u-rearBay/2+.02,(top+low)/2,back+.07,.54,top-low,.38);
        block(reveal,u,(top+low)/2,back+.34,w+.04,top-low+.01,.11);
        block(grilles,u,low-.233,back-.105,w-.11,.253,.049);
        block(sill,u,low-.018,back+.010,w+.10,.075,.47);
        for(let k=0;k<4;k++){
          const px=u+(k-1.5)*w/4;
          block(panes[(k+j+floor)%4],px,(low+top)/2,back+.217,w/4-.04,top-low-.041,.053);
          block(aluminum,px-w/8,(top+low)/2,back+.168,.040,top-low,.074);
        }
        block(aluminum,u,top-.36,back+.166,w,.048,.08);
        block(aluminum,u+w/2,(top+low)/2,back+.168,.042,top-low,.074);
      }
    }
    for(const wall of walls) block(render,wall,11.68,(from+back)/2,.54,.38,back-from+.02);
  }
  window.CampusScienceCourt={world,mirrorPosition,portal,walls,linkDepth,back,soilY,trees,gardenDistance,canWalk,height,region,stops,build};
})();
