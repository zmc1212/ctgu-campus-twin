(() => {
  const T = window.THREE;
  const ground = window.CampusNorthApproachGround;
  const duration = 15;
  const signCenter = new T.Vector3(-.032,.985,.358);
  // The flight stays in the north gate scene. Positive X is the lake side of the avenue.
  function surveyTarget(x,y,height) {
    const [u,v]=ground.local(x,y);
    return [u,ground.grade(v)+height,v];
  }
  const hydro=surveyTarget(657.62,371,11), track=surveyTarget(718,493,1);
  const library=surveyTarget(861,557,8), bridge=surveyTarget(769,267,1);
  // Seconds, camera position, point of interest and vertical field of view.
  // The approach passes west of the avenue, the return passes east of it. The
  // library recedes while the camera rises and retraces the avenue toward the lake.
  const keys = [
    [1.55, [1.5,3.3,9],       [0,1.8,-11],       51],
    [2.18, [1.7,8.5,8],       [2,2,-26],         53],
    [2.87, [6,26,-2],         [14,4,-66],        55],
    [3.56, [39,42,-34],       [44,7,-122],       53],
    [4.36, [102,37,-86],      [120,10,-156],     47],
    [4.92, [133,26,-113],     hydro,              42],
    [5.50, [125,35,-133],     [105,9,-185],      50],
    [6.18, [78,52,-153],      [58,6,-227],       55],
    [6.90, [38,54,-167],      track,              48],
    [7.43, [22,53,-177],      [14,3,-251],       48],
    [8.12, [-12,51,-194],     [-53,7,-263],      55],
    [8.83, [-61,35,-241],     [-125,10,-256],    48],
    [9.42, [-84,23,-264],     library,            44],
    [9.93, [-87,36,-243],     [-136,8,-253],     50],
    [10.48,[-74,57,-193],     [-102,7,-242],     56],
    [11.08,[-61,65,-138],     [-63,6,-202],      56],
    [11.72,[-48,66,-81],      [-19,4,-143],      55],
    [12.28,[-27,57,-23],      [14,4,-85],        53],
    [12.87,[7,43,12],         [45,2,-42],        47],
    [13.38,[24,33,17],        bridge,             39],
    [13.78,[22,34,26],        [48,1,-26],        44],
    [14.18,[5,26,39],         [17,2,-12],        46],
    [14.65,[-1,10,30],        [3,1,-3],          30],
    [duration,[0,3.65,27.36], [-.03,1,.36],      18],
  ];
  const places=[
    [0,"北门"],[2.35,"大学路"],[3.92,"水电楼"],[6.05,"中心体育场"],
    [8.46,"图书馆"],[10.82,"大学路"],[12.55,"文思湖折桥"],[14.38,"北门"],
  ];
  function routePose(seconds) {
    let i=0;
    while(i<keys.length-2 && seconds>keys[i+1][0]) i++;
    const a=keys[i], b=keys[i+1], p=keys[Math.max(0,i-1)], n=keys[Math.min(keys.length-1,i+2)];
    const span=b[0]-a[0], t=T.MathUtils.clamp((seconds-a[0])/span,0,1), t2=t*t, t3=t2*t;
    function interpolate(av,bv,pv,nv) {
      const left=(bv-pv)*span/(b[0]-p[0])*(i===0?.32:1);
      const right=(nv-av)*span/(n[0]-a[0])*(i===keys.length-2?.28:1);
      return (2*t3-3*t2+1)*av+(t3-2*t2+t)*left+(-2*t3+3*t2)*bv+(t3-t2)*right;
    }
    const vector=k=>a[k].map((v,j)=>interpolate(v,b[k][j],p[k][j],n[k][j]));
    return {eye:vector(1),look:vector(2),fov:interpolate(a[3],b[3],p[3],n[3])};
  }

  const sight=new T.Vector3(), gateEye=new T.Vector3(), gateSight=new T.Vector3();
  function frameOpening(camera,seconds,weight) {
    const align=1-T.MathUtils.smootherstep(seconds,0,.53);
    const reveal=T.MathUtils.smootherstep(seconds,.55,2.84);
    const arc=T.MathUtils.smootherstep(seconds,2.54,4.37);
    const yaw=T.MathUtils.degToRad(15.5*arc-11*align);
    const distance=27*Math.pow(8.15/27,reveal);
    const halfHeight=14.6*Math.cos(yaw)/(2*camera.aspect);
    const eyeHeight=3.65-.92*reveal+.57*arc;
    gateSight.set(-Math.sin(yaw),0,-Math.cos(yaw));
    gateEye.copy(signCenter).addScaledVector(gateSight,-distance);
    gateEye.y=eyeHeight;
    camera.position.lerp(gateEye,weight);
    sight.lerp(gateSight,weight).normalize();
    const gateFov=T.MathUtils.radToDeg(2*Math.atan(halfHeight/distance));
    camera.fov=T.MathUtils.lerp(camera.fov,gateFov,weight);
    camera.updateProjectionMatrix();

    // On the inscription plane clip W stays equal to distance as the lens opens.
    // Nearby paving and the far gate wings can then separate without scaling the stone.
    const slope=1-weight*.57*(1-reveal), offset=(1-slope)*distance;
    const nearW=offset+slope*camera.near, farW=offset+slope*camera.far;
    const depth=(nearW+farW)/(camera.far-camera.near);
    const m=camera.projectionMatrix.elements;
    m[8]=-.21*align*slope*weight; m[12]=.21*align*offset;
    const signScreenY=-.067; // Normalized device coordinates, just below the frame centre.
    m[9]=weight*((signCenter.y-eyeHeight)/halfHeight-signScreenY*slope);
    m[13]=signScreenY*offset;
    m[10]=-depth; m[14]=-nearW-depth*camera.near;
    m[11]=-slope; m[15]=offset;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function placeCamera(camera,seconds,aspect) {
    camera.aspect=aspect;
    const route=routePose(seconds);
    camera.position.fromArray(route.eye);
    sight.fromArray(route.look).sub(camera.position).normalize();
    camera.fov=route.fov;
    const opening=1-T.MathUtils.smootherstep(seconds,1.48,2.78);
    const arrival=T.MathUtils.smootherstep(seconds,14.39,14.97);
    if(opening>0) frameOpening(camera,seconds*1.79,opening);
    else if(arrival>0) frameOpening(camera,.53,arrival);
    else camera.updateProjectionMatrix();
    camera.up.set(0,1,0);
    camera.lookAt(sight.add(camera.position));
    camera.updateMatrixWorld();
  }

  const noise=`
    float rainHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);}
    float rainNoise(vec2 p){
      vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(rainHash(i),rainHash(i+vec2(1.,0.)),f.x),
                 mix(rainHash(i+vec2(0.,1.)),rainHash(i+1.),f.x),f.y);
    }`;
  const cloudColor=`
    vec3 cloudColor(vec3 d,float seconds) {
      float up=max(d.y,0.);
      vec2 p=d.xz/(up+.28)*1.6+vec2(seconds*.004,0.);
      float cloud=.55*rainNoise(p)+.28*rainNoise(p*2.03)+.17*rainNoise(p*4.07);
      vec3 sky=mix(vec3(.013,.023,.054),vec3(.070,.102,.150),exp(-3.8*up));
      return sky*(.72+.45*cloud)+vec3(.008,.009,.011)*smoothstep(.55,.78,cloud);
    }`;
  function nightSky(scene,time) {
    let sky;
    scene.traverse(o=>{if(o.material?.uniforms?.surveySky) sky=o;});
    sky.material=new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{rainTime:time},
      vertexShader:`varying vec3 ray;void main(){
        ray=mat3(modelMatrix)*position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);gl_Position.z=gl_Position.w*.999999;}`,
      fragmentShader:`varying vec3 ray;uniform float rainTime;${noise}${cloudColor}
        void main(){
          gl_FragColor=vec4(cloudColor(normalize(ray),rainTime),1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    });
  }

  const lampGlass="灯下玻璃", stoneLens="朝向题字的地灯镜面";
  function emitters(scene) {
    const road=[], stone=[], matrix=new T.Matrix4(), v=new T.Vector3();
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(!o.isInstancedMesh || ![lampGlass,stoneLens,"黄河路灯罩"].includes(o.name)) return;
      for(let i=0;i<o.count;i++) {
        o.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix).applyMatrix4(o.matrixWorld);
        (o.name===stoneLens?stone:road).push(v.clone());
      }
      o.material=new T.MeshBasicMaterial({color:o.name===stoneLens?0xffe3b2:0xffe5bf,toneMapped:false});
    });
    return {road,stone};
  }
  function irradiance(lamps) {
    const width=320,height=384, data=new Uint8Array(width*height*4);
    // A map of the light cast by actual lamp heads on the road and under the trees.
    for(const p of lamps) {
      const cx=(p.x+90)*width/220,cy=(p.z+175)*height/245;
      for(let y=Math.max(0,Math.floor(cy-18));y<Math.min(height,cy+19);y++) {
        for(let x=Math.max(0,Math.floor(cx-18));x<Math.min(width,cx+19);x++) {
          const dx=(x-cx)*220/width,dz=(y-cy)*245/height,d=dx*dx+dz*dz;
          const light=Math.exp(-d/10)*.82+Math.exp(-d/43)*.18, k=(y*width+x)*4;
          for(const [i,f] of [1,.68,.38].entries()) data[k+i]=Math.min(255,data[k+i]+Math.round(245*light*f));
          data[k+3]=255;
        }
      }
    }
    const map=new T.DataTexture(data,width,height,T.RGBAFormat);
    map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
    return map;
  }
  function lensGlow(scene,lamps) {
    const c=document.createElement("canvas");c.width=c.height=64;
    const context=c.getContext("2d"),g=context.createRadialGradient(32,32,0,32,32,32);
    for(const [at,alpha] of [[0,1],[.035,.95],[.09,.42],[.22,.13],[.48,.05],[.75,.016],[1,0]])
      g.addColorStop(at,`rgba(255,255,255,${alpha})`);
    context.fillStyle=g;context.fillRect(0,0,64,64);
    const texture=new T.CanvasTexture(c);
    const mat=new T.SpriteMaterial({map:texture,color:0xffd59e,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,toneMapped:false,opacity:1});
    for(const p of lamps.road) {
      if(p.z< -135 || p.z>66) continue;
      const sprite=new T.Sprite(mat);sprite.position.copy(p);sprite.scale.setScalar(3.05);scene.add(sprite);
    }
    for(const p of lamps.stone) {
      // Aim on the inscription face. Keep the lit patch the same size across the four setbacks.
      const target=new T.Vector3(p.x*1.1,.92,.37);
      const angle=Math.atan2(.70,p.distanceTo(target));
      const light=new T.SpotLight(0xffcf94,2.02,3.3,angle,.86,1);
      light.position.copy(p);
      light.target.position.copy(target);
      scene.add(light,light.target);
    }
  }
  function reflectionTarget(width,height) {
    const target=new T.WebGLRenderTarget(width,height,{minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    return {target,matrix:{value:new T.Matrix4()},map:{value:null}};
  }
  function roughStoneReflection(renderer, roadTarget) {
    // Filter linear radiance before the stone shader samples it. This small pass
    // reuses the road reflection and has a consistent footprint on phone and desktop.
    const target=new T.WebGLRenderTarget(64,36,{depthBuffer:false,magFilter:T.LinearFilter,minFilter:T.LinearFilter});
    const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      depthTest:false,depthWrite:false,uniforms:{source:{value:roadTarget.texture}},
      vertexShader:`varying vec2 sampleUV;
        void main(){sampleUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 sampleUV;uniform sampler2D source;
        void main(){
          vec3 sum=vec3(0.);float mass=0.;
          for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){
            vec2 tap=vec2(float(i),float(j));
            float weight=exp(-.5*dot(tap,tap));
            sum+=weight*texture2D(source,sampleUV+tap*vec2(.0125,.024)).rgb;
            mass+=weight;
          }
          gl_FragColor=vec4(sum/mass,1.);
        }`,
    }));
    screen.frustumCulled=false;
    const camera=new T.Camera();
    return {
      texture:target.texture,
      update() {
        const previous=renderer.getRenderTarget();
        try {renderer.setRenderTarget(target);renderer.render(screen,camera);}
        finally {renderer.setRenderTarget(previous);}
      },
    };
  }
  function mirrorRenderer(renderer,scene) {
    const mirror=new T.PerspectiveCamera(),normal=new T.Vector3(0,1,0),dir=new T.Vector3();
    const plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4();
    const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
    return function drawMirror(buffer,source,level) {
      mirror.position.copy(source.position);mirror.position.y=2*level-source.position.y;
      source.getWorldDirection(dir);dir.y=-dir.y;
      mirror.up.setFromMatrixColumn(source.matrixWorld,1);mirror.up.y=-mirror.up.y;
      mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
      const proj=mirror.projectionMatrix.copy(source.projectionMatrix);
      buffer.matrix.value.copy(bias).multiply(proj).multiply(mirror.matrixWorldInverse);
      plane.set(normal,-level).applyMatrix4(mirror.matrixWorldInverse);
      clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
      const m=proj.elements;
      // Oblique clipping must use the same off-axis projection as the main view.
      corner.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(source.projectionMatrixInverse);
      clip.multiplyScalar(2/clip.dot(corner));
      [m[2],m[6],m[10],m[14]]=[clip.x-m[3],clip.y-m[7],clip.z-.999*m[11],clip.w-m[15]];
      const previous=renderer.getRenderTarget();
      try {renderer.setRenderTarget(buffer.target);renderer.clear();renderer.render(scene,mirror);}
      finally {renderer.setRenderTarget(previous);}
    };
  }

  const coordinates=`
    vec4 rainWorld=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      rainWorld=instanceMatrix*rainWorld;
      nightWindow=fract(sin(dot(instanceMatrix[3].xyz,vec3(21.41,41.78,57.82)))*1821.47);
    #else
      nightWindow=0.;
    #endif
    flightWorld=(modelMatrix*rainWorld).xyz;`;
  const streetLighting=`
    vec2 lightUV=(flightWorld.xz+vec2(90.,175.))/vec2(220.,245.);
    vec3 lamp=texture2D(lightField,clamp(lightUV,vec2(0.),vec2(1.))).rgb;
    float under=1.-smoothstep(4.0,6.4,flightWorld.y);
    float foliage=smoothstep(.012,.13,diffuseColor.g-max(diffuseColor.r*.96,diffuseColor.b));
    float luma=dot(outgoingLight,vec3(.23,.67,.10));
    outgoingLight=mix(outgoingLight,mix(vec3(luma),outgoingLight,.35)*vec3(.42,.58,.74),foliage*.91);
    vec3 litAlbedo=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.24,.66,.10))),foliage*.77);
    outgoingLight+=litAlbedo*lamp*under*mix(.93,.35,foliage);`;
  const lampGlints=`
    vec3 glint=vec3(0.);
    for(int k=0;k<10;k++){
      vec3 e=wetLamps[k];float eye=max(cameraPosition.y-flightWorld.y,.08), h=max(e.y-flightWorld.y,.13);
      vec2 axis=e.xz-cameraPosition.xz;float span=max(length(axis),.001);axis/=span;
      vec2 center=mix(cameraPosition.xz,e.xz,eye/(eye+h));
      vec2 delta=p-center;
      float side=dot(delta,vec2(-axis.y,axis.x)),along=dot(delta,axis);
      float w=.065+.011*min(span,39.),len=.30+span*(.042+.15/(eye+.9));
      glint+=vec3(1.0,.70,.40)*exp(-1.6*side*side/(w*w)-along*along/(len*len))
        *(1.-smoothstep(68.,115.,span));
    }`;
  const wetLighting=`
    vec2 p=flightWorld.xz;
    float waterFilm=.50+.42*rainNoise(p*vec2(1.5,.8))+.08*rainNoise(p*16.);
    vec4 clip=roadMatrix*vec4(flightWorld,1.);
    vec2 uv=clip.xy/max(clip.w,.001);
    float grain=rainNoise(p*vec2(41.,69.)+rainTime*.18);
    float rip=(rainNoise(p*vec2(7.,19.)+rainTime*.10)-.5)*.005;
    vec3 refl=texture2D(roadMirror,clamp(uv+vec2(rip*.38,rip),.002,.998)).rgb;
    float horizontal=abs(normalize(cross(dFdx(flightWorld),dFdy(flightWorld))).y);
    float seen=step(.0,clip.w)*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
    vec3 viewDir=normalize(cameraPosition-flightWorld);
    float sheen=(.25+.53*pow(1.-abs(viewDir.y),2.))*waterFilm*horizontal;
    outgoingLight*=mix(1.,.39,waterFilm*horizontal);
    outgoingLight=mix(outgoingLight,outgoingLight*.34+refl*.90,roadEnabled*seen*sheen);
    ${lampGlints}
    outgoingLight+=glint*(.17+.56*grain)*waterFilm*horizontal;`;
  function wetGateStone(onPlaza) {
    return `
      vec2 p=flightWorld.xz;
      vec3 eyeDir=normalize(cameraPosition-flightWorld);
      vec3 faceNormal=normalize(cross(dFdx(flightWorld),dFdy(flightWorld)));
      float horizontal=abs(faceNormal.y);
      vec3 skyRay=reflect(-eyeDir,faceNormal);
      vec3 reflection=cloudColor(normalize(vec3(skyRay.x,abs(skyRay.y),skyRay.z)),rainTime);
      ${onPlaza?`
      vec4 clip=roadMatrix*vec4(flightWorld,1.);
      vec2 uv=clip.xy/max(clip.w,.001);
      float valid=step(.001,clip.w)*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
      reflection=mix(reflection,texture2D(stoneMirror,clamp(uv,.001,.999)).rgb,roadEnabled*valid);`:""}
      float damp=rainNoise(p*vec2(1.9,1.1))*.66+rainNoise(p*7.3)*.34;
      float film=smoothstep(.23,.78,damp)*(1.-gatePavingJoint);
      float fresnel=.020+.980*pow(1.-abs(dot(faceNormal,eyeDir)),5.);
      float coating=film*(1.-.62*roughnessFactor)*horizontal;
      outgoingLight*=mix(1.,.61,(.42+.58*damp)*horizontal);
      outgoingLight=mix(outgoingLight,reflection,fresnel*coating);
      ${lampGlints}
      float grit=rainNoise(p*vec2(41.,69.));
      outgoingLight+=glint*(.11+.37*grit)*coating;`;
  }
  // Wet wood catches the overcast sky on the upward bevels and along the deck.
  const wetTimber=`
    vec3 woodView=normalize(cameraPosition-flightWorld);
    float skyFacing=abs(normalize(cross(dFdx(flightWorld),dFdy(flightWorld))).y);
    vec3 wetSky=cloudColor(normalize(vec3(-woodView.x,abs(woodView.y),-woodView.z)),rainTime);
    float wetGrain=.37+.57*rainNoise(flightWorld.xz*vec2(11.,4.));
    float grazing=.32+.45*pow(1.-abs(woodView.y),3.);
    outgoingLight+=wetSky*wetGrain*skyFacing*grazing;`;
  const distanceHaze=`
    #include <fog_fragment>
    #ifdef USE_FOG
    if(vFogDepth>94.) {
      vec3 haze=cloudColor(normalize(flightWorld-cameraPosition),rainTime);
      #ifdef TONE_MAPPING
        haze=toneMapping(haze);
      #endif
      haze=linearToOutputTexel(vec4(haze,1.)).rgb;
      gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,smoothstep(94.,285.,vFogDepth));
    }
    #endif`;
  function surfaces(scene,common) {
    const wetNames=/大学路街景|大学路北段路面|门内大学路车行面|门廊后灰色步道|绿岛外侧灰色转角|大学路与云林路路口铺面|大学路第一处横向路口|黄河路双向主路|黄河路与大学路交叉口|路口北向道路|门前广场铺装|北门弧形踏步|黄河路沥青|环岛石路缘立面|折桥桥面|临湖园路|街侧铺装|广场铺装/;
    const windows=/文思湖低楼内退窗玻璃|^窗格玻璃$|院内附楼窗扇|^侧窗$|^附楼侧窗$|水电楼灰蓝窗扇|水科学楼灰蓝玻璃|学术交流中心后退窗面|街边住楼灰蓝玻璃|沿街橱窗玻璃/;
    const cache=new Map();
    scene.traverse(o=>{
      if(!o.isMesh) return;
      function grade(original) {
        if(!original?.isMeshStandardMaterial && !original?.isMeshLambertMaterial && !original?.isMeshPhongMaterial) return original;
        const wet=wetNames.test(o.name),windowPane=windows.test(o.name)||windows.test(original.name);
        const timber=/折桥桥面|折桥扶手|折桥下横木|折桥栏柱$/.test(o.name);
        const isPlaza=o.name==="门前广场铺装";
        const gateStone=isPlaza || /^北门弧形踏步\d+$/.test(o.name);
        const variant=[wet,windowPane,timber,gateStone,isPlaza].map(Number).join("");
        const key=original.uuid+variant;
        if(cache.has(key)) return cache.get(key);
        const m=original.clone(),compile=original.onBeforeCompile.bind(original);
        if(original.userData.ningjuGlazing)m.defines={...m.defines,NINGJU_NIGHT:1};
        const previousKey=original.customProgramCacheKey();
        m.envMap=null;if(m.envMapIntensity!==undefined) m.envMapIntensity=0;
        if(wet && m.roughness!==undefined) m.roughness=gateStone?original.roughness*.88:.34;
        m.onBeforeCompile=shader=>{
          compile(shader);
          Object.assign(shader.uniforms,common);
          shader.vertexShader="varying vec3 flightWorld;varying float nightWindow;\n"+shader.vertexShader
            .replace("#include <project_vertex>","#include <project_vertex>\n"+coordinates);
          shader.fragmentShader="varying vec3 flightWorld;varying float nightWindow;uniform sampler2D lightField;uniform float rainTime;\n"+
            noise+cloudColor+"\n"+(wet?"uniform sampler2D roadMirror;uniform mat4 roadMatrix;uniform float roadEnabled;uniform vec3 wetLamps[10];\n":"")+
            (isPlaza?"uniform sampler2D stoneMirror;\n":"")+
            shader.fragmentShader.replace("#include <output_fragment>","{\n"+streetLighting+
              (gateStone?wetGateStone(isPlaza):wet?wetLighting:"")+(timber?wetTimber:"")+(windowPane?`
              float lit=smoothstep(.73,.79,nightWindow);
              vec3 glow=mix(vec3(.65,.72,.61),vec3(1.15,.60,.23),smoothstep(.77,.94,nightWindow));
              outgoingLight+=glow*lit*(.49+.77*nightWindow);`:"")+"\n}\n#include <output_fragment>")
              .replace("#include <fog_fragment>",distanceHaze);
        };
        m.customProgramCacheKey=()=>previousKey+"-north-rain-"+variant;
        cache.set(key,m);return m;
      }
      o.material=Array.isArray(o.material)?o.material.map(grade):grade(o.material);
    });
  }
  function lakeSurface(lake,buffer,time) {
    lake.onBeforeRender=()=>{};
    lake.material=new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:{lakeMirror:buffer.map,lakeMatrix:buffer.matrix,rainTime:time},
      vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader:`varying vec3 wp;uniform sampler2D lakeMirror;uniform mat4 lakeMatrix;uniform float rainTime;${noise}
        void main(){
          vec2 p=wp.xz;vec2 cell=floor(p*2.9);vec2 v=fract(p*2.9)-.5;
          v-=.34*vec2(rainHash(cell)-.5,rainHash(cell+17.)-.5);
          float age=fract(rainTime*.85+rainHash(cell+5.));float radius=length(v);
          float ring=sin(65.*(radius-age*.64))*exp(-28.*abs(radius-age*.64))*(1.-age);
          vec2 wind=p*vec2(1.1,2.4)+vec2(-.25,.39)*rainTime;
          float wave=rainNoise(wind)*1.2+rainNoise(wind*2.91+rainTime*.19)*.6-.90;
          float crossWind=rainNoise(p.yx*vec2(3.2,1.8)-rainTime*.31)-.5;
          vec4 q=lakeMatrix*vec4(wp,1.);
          vec2 uv=q.xy/q.w+vec2(crossWind*.0037+ring*.0011,wave*.007+ring*.003);
          vec3 refl=texture2D(lakeMirror,clamp(uv,.002,.998)).rgb;
          float f=pow(1.-abs(normalize(cameraPosition-wp).y),2.);
          vec3 color=mix(vec3(.018,.030,.039),refl,.72+.21*f);
          color+=(.0021*wave+.0045*max(ring,0.))*vec3(.67,.84,1.);
          gl_FragColor=vec4(max(color,vec3(.002)),1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
    });
  }
  function fallingRain(scene,time,field) {
    const random=window.CampusWalkScenery.makeRandom(21129),seeds=[],ends=[];
    for(let i=0;i<3900;i++){
      const a=random()*52,b=random()*23,c=random()*52;
      seeds.push(a,b,c,a,b,c);ends.push(0,.064+random()*.16);
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(seeds,3));
    g.setAttribute("tip",new T.Float32BufferAttribute(ends,1));
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{rainTime:time,lightField:field},
      vertexShader:`uniform float rainTime;uniform sampler2D lightField;attribute float tip;varying float power;
        void main(){
          vec3 box=vec3(52.,23.,52.);float speed=7.+2.*fract(position.x*.71);
          vec3 fall=vec3(.95,-speed,.34);
          vec3 p=cameraPosition+mod(position+fall*rainTime-cameraPosition+box*.5,box)-box*.5;
          p+=tip*normalize(fall);float dist=length(p-cameraPosition);
          float lamp=texture2D(lightField,clamp((p.xz+vec2(90.,175.))/vec2(220.,245.),.0,1.)).r;
          power=(.20+.53*lamp)*(1.-smoothstep(12.,29.,dist))*smoothstep(.45,2.1,dist)*smoothstep(-.8,.2,p.y);
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`varying float power;void main(){gl_FragColor=vec4(.58,.74,.91,power*.44);}`,
    });
    const rain=new T.LineSegments(g,material);rain.frustumCulled=false;rain.renderOrder=10;
    scene.add(rain);return rain;
  }

  function createRainPass(renderer,scene) {
    const time={value:0}, road=reflectionTarget(768,432),lakeBuffer=reflectionTarget(896,504);
    const stoneReflection=roughStoneReflection(renderer,road.target);
    const empty=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1);empty.needsUpdate=true;
    const day={background:scene.background,environment:scene.environment,fog:scene.fog};
    const night={background:new T.Color(0x37495c),environment:null,fog:new T.FogExp2(0x37495c,.0063)};
    const meshes=[],lights=[];
    scene.traverse(o=>{
      if(o.isMesh) meshes.push({o,dayMaterial:o.material,dayBefore:o.onBeforeRender});
      if(o.isHemisphereLight || o.isDirectionalLight) lights.push({
        o,color:o.color.clone(),groundColor:o.groundColor?.clone(),intensity:o.intensity,castShadow:o.castShadow,
      });
      if(o.userData.walkReflection) o.onBeforeRender=()=>{};
    });
    nightSky(scene,time);
    const lamps=emitters(scene),field={value:irradiance(lamps.road)};
    const common={lightField:field,roadMatrix:road.matrix,roadMirror:road.map,rainTime:time,stoneMirror:{value:empty},
      roadEnabled:{value:1},wetLamps:{value:Array.from({length:10},()=>new T.Vector3(999,0,999))}};
    surfaces(scene,common);
    const effects=new T.Group();
    scene.add(effects);
    lensGlow(effects,lamps);
    const lake=scene.getObjectByName("文思湖东端水面");
    lakeSurface(lake,lakeBuffer,time);
    const rain=fallingRain(effects,time,field), mirror=mirrorRenderer(renderer,scene);
    const changed=meshes.filter(({o,dayMaterial,dayBefore})=>o.material!==dayMaterial || o.onBeforeRender!==dayBefore);
    for(const item of changed) {item.nightMaterial=item.o.material;item.nightBefore=item.o.onBeforeRender;}
    function setActive(active) {
      Object.assign(scene,active?night:day);
      effects.visible=active;
      for(const {o,dayMaterial,nightMaterial,dayBefore,nightBefore} of changed) {
        o.material=active?nightMaterial:dayMaterial;
        o.onBeforeRender=active?nightBefore:dayBefore;
      }
      for(const {o,color,groundColor,intensity,castShadow} of lights) {
        if(active) {
          o.color.set(o.isHemisphereLight?0x95baff:0x9cbfff);
          if(groundColor) o.groundColor.set(0x384655);
          o.intensity=o.isHemisphereLight ? .23 : .21;
          o.castShadow=false;
        } else {
          o.color.copy(color);
          if(groundColor) o.groundColor.copy(groundColor);
          o.intensity=intensity;o.castShadow=castShadow;
        }
      }
    }
    const frustum=new T.Frustum(),clip=new T.Matrix4();
    function render(camera,t) {
      time.value=t;
      const nearest=lamps.road.slice().sort((a,b)=>a.distanceToSquared(camera.position)-b.distanceToSquared(camera.position));
      nearest.slice(0,10).forEach((v,i)=>common.wetLamps.value[i].copy(v));
      road.map.value=lakeBuffer.map.value=common.stoneMirror.value=empty;
      common.roadEnabled.value=0;rain.visible=false;lake.visible=false;
      const gateWeight=T.MathUtils.smoothstep(camera.position.z,-4.,0.);
      const {x,z}=camera.position;
      const roadDistance=Math.hypot(Math.max(0,Math.abs(x)-16),Math.max(0,-160-z,z-60));
      const roadWeight=1-T.MathUtils.smoothstep(roadDistance,35,100);
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const lakeInView=frustum.intersectsObject(lake);
      if(roadWeight>0) {
        const level=T.MathUtils.lerp(ground.grade(z)+.04,window.CampusNorthGateStreet.islandTop,gateWeight);
        mirror(road,camera,level);
        if(gateWeight>0) stoneReflection.update();
      }
      if(lakeInView) mirror(lakeBuffer,camera,ground.waterLevel);
      road.map.value=roadWeight>0?road.target.texture:empty;
      lakeBuffer.map.value=lakeInView?lakeBuffer.target.texture:empty;
      common.stoneMirror.value=roadWeight>0 && gateWeight>0?stoneReflection.texture:empty;
      common.roadEnabled.value=roadWeight;
      lake.visible=true;rain.visible=true;
      renderer.render(scene,camera);
    }
    return {setActive,render};
  }

  function createLocationTitle(renderer) {
    const canvas=document.createElement("canvas");canvas.width=320;canvas.height=72;
    const ctx=canvas.getContext("2d");
    const texture=new T.CanvasTexture(canvas);
    texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;texture.encoding=T.sRGBEncoding;
    const scene=new T.Scene(), camera=new T.OrthographicCamera(0,1920,1080,0,.1,10);
    camera.position.z=1;
    const card=new T.Mesh(new T.PlaneGeometry(320,72),new T.MeshBasicMaterial({
      map:texture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    }));
    card.position.set(218,108,0);scene.add(card);
    let last;
    return seconds=>{
      const i=places.findLastIndex(([start])=>seconds>=start);
      const [start,name]=places[i],end=places[i+1]?.[0];
      const enter=i?T.MathUtils.smoothstep(seconds,start,start+.18):1;
      const leave=end===undefined?1:1-T.MathUtils.smoothstep(seconds,end-.18,end);
      card.material.opacity=enter*leave;
      if(last!==name) {
        ctx.clearRect(0,0,320,72);
        ctx.font='500 28px "Microsoft YaHei", sans-serif';
        ctx.fillStyle="rgba(15,24,27,.69)";
        ctx.fillRect(0,12,Math.ceil(ctx.measureText(name).width)+34,48);
        ctx.fillStyle="#fffdf6";ctx.textBaseline="middle";ctx.fillText(name,17,36);
        texture.needsUpdate=true;last=name;
      }
      const clear=renderer.autoClear;renderer.autoClear=false;
      renderer.render(scene,camera);renderer.autoClear=clear;
      return name;
    };
  }

  function create(renderer,gate,camera,software,initialMode) {
    const capture=new URLSearchParams(location.search).has("capture");
    const lowDetail=software && !capture,maxWidth=lowDetail?960:1920,size=new T.Vector2();
    const title=createLocationTitle(renderer),dayExposure=renderer.toneMappingExposure;
    const gatePhotoHorizon=gate.scene.getObjectByName("北门轴线远处的格构塔与树脊");
    const dayShadows=!lowDetail;
    const sun=gate.scene.children.find(o=>o.isDirectionalLight),direction=new T.Vector3();
    renderer.setPixelRatio(1);
    camera.name="校园航拍";camera.near=.08;camera.far=375;
    camera.userData.smoothWalk=lowDetail;camera.userData.softwareWalk=lowDetail;
    let mode,rainPass;
    function setMode(next) {
      if(next===mode) return;
      mode=next;
      if(mode==="rain" && !rainPass) rainPass=createRainPass(renderer,gate.scene);
      rainPass?.setActive(mode==="rain");
      renderer.shadowMap.enabled=mode==="day" && dayShadows;
      renderer.shadowMap.needsUpdate=true;
      renderer.toneMappingExposure=mode==="rain"?1.02:dayExposure;
      renderer.domElement.setAttribute("aria-label",mode==="day"?"三峡大学白天航拍":"三峡大学雨夜航拍");
    }
    function aimDayShadows() {
      const p=camera.position, altitude=p.y-ground.grade(p.z);
      const lift=T.MathUtils.smoothstep(altitude,6,42);
      camera.getWorldDirection(direction);
      const reach=Math.min(145,altitude/Math.max(.1,-direction.y));
      const x=T.MathUtils.lerp(0,p.x+direction.x*reach,lift);
      const z=T.MathUtils.lerp(-7,p.z+direction.z*reach,lift);
      const span=T.MathUtils.lerp(1,3.1,lift);
      sun.target.position.set(x,.5,z);
      sun.position.set(x-10*span,.5+42.5*span,z+33*span);
      Object.assign(sun.shadow.camera,{left:-27*span,right:27*span,top:26*span,bottom:-26*span,far:110*span});
      sun.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate=true;
    }
    setMode(initialMode==="rain"?"rain":"day");
    function render(t) {
      const width=Math.max(1,Math.min(innerWidth,Math.floor(innerHeight*16/9),maxWidth));
      const height=Math.max(1,Math.round(width*9/16));
      renderer.getSize(size);
      if(size.x!==width || size.y!==height) renderer.setSize(width,height,false);
      placeCamera(camera,t,width/height);
      gate.followSun(renderer,camera);
      if(gatePhotoHorizon) gatePhotoHorizon.visible=false;
      if(mode==="rain") {
        renderer.toneMappingExposure=1.02+.24*T.MathUtils.smoothstep(camera.position.y,9,43);
        rainPass.render(camera,t);
      } else {
        if(dayShadows) aimDayShadows();
        gate.updateWater(t);
        renderer.render(gate.scene,camera);
      }
      return title(t);
    }
    async function mount() {
      document.documentElement.classList.add("rain-flight");
      const player=document.getElementById("flight-controller"),button=player.querySelector("[data-flight-play]");
      const light=player.querySelector("[data-flight-light]"),back=player.querySelector("a");
      const slider=player.querySelector("input");
      let current=0,lastTick=0,playing=false,frameId;
      function paint(t) {
        current=T.MathUtils.clamp(t,0,duration);player.dataset.place=render(current);slider.value=current;
      }
      function syncMode() {
        player.dataset.mode=mode;light.textContent=mode==="day"?"切到雨夜":"切到白天";
        back.href=mode==="day"?"rain-flight.html":"rain-flight.html?flight=rain";
      }
      function pause() {playing=false;cancelAnimationFrame(frameId);button.textContent="播放";}
      function tick(now) {
        // A slow GPU frame or a resumed tab must still travel through the next view.
        const elapsed=T.MathUtils.clamp((now-lastTick)/1000,0,2/30);
        lastTick=now;
        paint(current+elapsed);
        if(current>=duration) pause();
        else frameId=requestAnimationFrame(tick);
      }
      function play() {
        if(current>=duration) current=0;
        lastTick=performance.now();playing=true;button.textContent="暂停";
        frameId=requestAnimationFrame(tick);
      }
      button.addEventListener("click",()=>playing?pause():play());
      light.addEventListener("click",()=>{
        const resume=playing;
        pause();setMode(mode==="day"?"rain":"day");syncMode();paint(current);
        // Rendering the first frame can compile shaders. Restart the clock after that draw.
        if(resume) play();
      });
      slider.addEventListener("input",()=>{pause();paint(Number(slider.value));});
      document.addEventListener("visibilitychange",()=>{lastTick=performance.now();});
      window.addEventListener("resize",()=>{if(!playing) paint(current);});
      // Compile each section's visible shaders while the loading panel is still on screen.
      for(const t of [0,2.8,4.92,6.9,9.42,11.72,13.38,14.7]) {
        render(t);
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      paint(0);syncMode();player.hidden=capture;
      window.CampusRainFlightPlayer={duration,render:paint};
      if(!capture && !matchMedia("(prefers-reduced-motion: reduce)").matches) play();
    }
    return {mount};
  }
  window.CampusRainFlight={create};
})();
