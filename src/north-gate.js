(() => {
  const T = window.THREE;
  // Local +Z faces the photographer. Survey coordinates use a 1024 × 682
  // reference frame of the 4096px original. Distances in depth are estimates.
  const photo = { focal:715, horizon:347, x:512, eye:1.87, z:9.55 };
  const stone = { x:-.032, width:5.4, height:1.16, base:.405, front:.37 };
  // The three noses reach their shallowest depth slightly left of the inscription centre.
  const treadAxis = -.20;
  const treads = [
    { half:4.16, front:3.736, bow:.856, top:.193 },
    { half:3.63, front:3.338, bow:.702, top:.282 },
    { half:3.25, front:2.899, bow:.649, top:.379 },
  ];
  function treadFront(step,x) {
    const u=(x-treadAxis)/step.half;
    return step.front+step.bow*u*u;
  }
  const bed = { half:3.78, back:-1.62, front:1.44 };
  // Trunks at the feet of the wings, triangulated from the two ground views.
  const clippedTrees = [[-7.31,-17.34,1.15],[7.52,-16.88,1.08]];
  const shopTerrace={back:-12.67,edge:-11.29,start:-11.18,end:.41,top:.361,stepsEnd:-9.68,tread:.155};
  const scans = { slabs:{value:null}, lawn:{value:null} };
  const scansReady = {value:0};
  const ambientAtlas = {value:new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)};
  ambientAtlas.value.needsUpdate = true;
  const ambientShader = `
    uniform sampler2D gateAmbientAtlas;
    float visibilityLayer(vec2 cell,float y){
      vec2 tile=vec2(mod(y,8.),floor(y/8.));
      return texture2D(gateAmbientAtlas,(tile*vec2(128.,112.)+cell)/vec2(1024.,448.)).r;
    }
    float gateVisibility(vec3 p,vec3 n){
      vec3 coord=(p+n*.27-vec3(-14.,-.18,-19.))/vec3(28.,5.65,25.);
      vec2 cell=clamp(coord.xz*vec2(128.,112.),vec2(.5),vec2(127.5,111.5));
      float y=clamp(coord.y*32.-.5,0.,31.);
      float shade=mix(visibilityLayer(cell,floor(y)),visibilityLayer(cell,min(floor(y)+1.,31.)),fract(y));
      vec2 fade=smoothstep(vec2(0.),vec2(.045),min(coord.xz,1.-coord.xz));
      return mix(1.,shade,fade.x*fade.y);
    }`;
  let template;
  const matte = (color,extra={}) => new T.MeshStandardMaterial({ color, roughness:.86, envMapIntensity:.22, ...extra });
  const point = (x,y) => new T.Vector2(x,y);

  function mesh(group,name,geometry,material) {
    const part=new T.Mesh(geometry,material);
    part.name=name;
    part.castShadow=part.receiveShadow=true;
    group.add(part);
    return part;
  }

  function block(group,name,m,x,y,z,w,h,d) {
    const part=mesh(group,name,new T.BoxGeometry(w,h,d),m);
    part.position.set(x,y,z);
    return part;
  }

  function finish(material,key,fragment,surface,options={}) {
    material.onBeforeCompile = shader => {
      if(options.ambient) shader.uniforms.gateAmbientAtlas=ambientAtlas;
      for(const [name,texture] of Object.entries(options.textures || {}))
        shader.uniforms[name]={value:texture};
      if(surface) {
        shader.uniforms.gateScan=scans[surface];
        shader.uniforms.scanReady=scansReady;
      }
      shader.vertexShader = "varying vec3 gateP, gateN;\n"+shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\ngateP=position; gateN=normal;");
      if(options.uv) shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",
        "#include <uv_vertex>\nvUv="+options.uv+";");
      shader.fragmentShader = `
        varying vec3 gateP, gateN;
        ${options.ambient?ambientShader:""}
        ${Object.keys(options.textures || {}).map(name=>"uniform sampler2D "+name+";").join("\n")}
        ${surface?"uniform sampler2D gateScan; uniform float scanReady;":""}
        float gritHash(vec2 p){return fract(sin(dot(p,vec2(12.97,78.63)))*4375.57);}
        float grainField(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(gritHash(i),gritHash(i+vec2(1.,0.)),f.x),
            mix(gritHash(i+vec2(0.,1.)),gritHash(i+vec2(1.)),f.x),f.y);
        }\n`+shader.fragmentShader.replace(
        "#include <color_fragment>", "#include <color_fragment>\n"+fragment+
          (options.pavingJoint?"\nfloat gatePavingJoint="+options.pavingJoint+";":""));
      if(options.ambient) shader.fragmentShader=shader.fragmentShader.replace("#include <aomap_fragment>",
        `#include <aomap_fragment>
        float skyOpen = gateVisibility(${options.ambient},normalize(gateN));
        reflectedLight.indirectDiffuse *= mix(.18,1.,skyOpen);
        reflectedLight.indirectSpecular *= mix(.36,1.,skyOpen);
        reflectedLight.directDiffuse *= mix(.74,1.,skyOpen);`);
      if(options.bump) shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 tx=cross(dy,normal),ty=cross(normal,dx);
        float det=dot(tx,dx);
        normal=normalize(normal-sign(det)*(dFdx(surfaceLift)*tx+dFdy(surfaceLift)*ty)/max(abs(det),1.e-9));`);
    };
    material.customProgramCacheKey=()=>key;
    return material;
  }

  const scenery = window.CampusWalkScenery;
  const ground = window.CampusNorthApproachGround;
  const samples = scenery.textureSet((map, name) => {
      map.encoding = ["height","roadNormal","markerNormal","wensiDeckNormal","pavingDetail","stepProfiles","wingStone"].includes(name) ? T.LinearEncoding : T.sRGBEncoding;
      map.anisotropy = 8;
      if (["flags","risers","tread","turf","foreLawn","rockSide","road","gymGranite","gymCladding","hallRoof","bridgeRubble","bridgeCap","bridgeGranite","markerGrain","scienceFlowers","scienceHedge"].includes(name)) map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
      if (["road","roadNormal","wensiDeck","wensiDeckNormal"].includes(name)) map.wrapS=map.wrapT=T.RepeatWrapping;
      if (name==="stepProfiles") map.wrapS=T.MirroredRepeatWrapping;
      if (name==="bedGrass") map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
      if (name==="wingStone") { map.wrapS=T.MirroredRepeatWrapping; map.wrapT=T.RepeatWrapping; }
      if (name==="clippedFoliage") map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
  });
  const materialsReady = samples.load({...window.CampusGatePreview,pavingDetail:window.CampusGatePavingDetail,
    stepProfiles:window.CampusGateStepProfiles,bedGrass:window.CampusGateBedGrass,wingStone:window.CampusGateWingStone,
    clippedFoliage:window.CampusGateClippedFoliage});
  const sampleMaps = () => samples.maps;

  let refinement;
  function refineLighting(canRefine) {
    const layers=window.bakeCampusGateVisibility(template);
    return new Promise(resolve=>{
      function schedule() {
        if(window.requestIdleCallback)window.requestIdleCallback(advance,{timeout:120});
        else requestAnimationFrame(()=>setTimeout(advance,0));
      }
      function advance(deadline) {
        if (!canRefine() || (deadline && !deadline.didTimeout && deadline.timeRemaining()<4)) {
          schedule();
          return;
        }
        const layer=layers.next();
        if(layer.done) {
          ambientAtlas.value.dispose();
          ambientAtlas.value=layer.value;
          resolve();
        } else schedule();
      }
      schedule();
    });
  }

  function refineMaterials(canRefine=()=>true) {
    return refinement ??= Promise.all([
      window.loadCampusAsset("data/north-gate-reference.js?v=fb348a68")
        .then(() => samples.load(window.CampusGateSamples)),
      refineLighting(canRefine),
    ]);
  }

  function loadAvenueSamples() {
    return samples.load({...window.CampusAvenueSamples,...window.CampusWensiTimber});
  }

  async function loadYifuSamples() {
    await window.CampusSceneAssets.load("yifu");
    const {ink, glass, flower, streetSpray, distantCrown} = window.CampusYifuDetails;
    return samples.load({
      yifuInk:ink, yifuGlass:glass, yifuFlower:flower, musicSpray:streetSpray, musicCrown:distantCrown,
    });
  }

  // ExtrudeGeometry gives every triangle separate vertices. Average only
  // coincident normals within the same smooth turn, keeping distinct creases.
  function smoothSeams(geometry) {
    const pos = geometry.attributes.position, normals = geometry.attributes.normal;
    const shared = new Map(), keys = [], v = new T.Vector3();
    for (let i=0; i<pos.count; i++) {
      const key = [pos.getX(i),pos.getY(i),pos.getZ(i)].map(n=>Math.round(n*1e5)).join(",");
      keys.push(key);
      if (!shared.has(key)) shared.set(key, []);
      const directions = shared.get(key);
      v.fromBufferAttribute(normals,i);
      if (!directions.some(n=>n.dot(v)>.9998)) directions.push(v.clone());
    }
    const sum = new T.Vector3();
    for (let i=0; i<pos.count; i++) {
      v.fromBufferAttribute(normals,i);
      sum.set(0,0,0);
      for (const n of shared.get(keys[i])) if (n.dot(v)>.67) sum.add(n);
      sum.normalize();
      normals.setXYZ(i,sum.x,sum.y,sum.z);
    }
    return geometry;
  }

  function panelMaterial(color, architectural=true) {
    // Retain the broad tile pattern at a distance. The gate close-up resolves
    // ten fine horizontal cuts between the wider horizontal panel joints.
    const closeStone=architectural?`
      vec2 wall=vec2(n.x>n.z?gateP.z:gateP.x,gateP.y);
      vec2 cut=texture2D(wingStone,wall/vec2(.22,.269*.6)).rg;
      float nearFace=(1.-smoothstep(7.,19.,length(vViewPosition)))*(1.-smoothstep(.64,.84,n.y));
      diffuseColor.rgb*=1.+nearFace*(.82*(cut.r-.5)-.026*groove);
      surfaceLift+=nearFace*(.0016*(cut.g-.86)-.00050*groove);`:"";
    return finish(matte(color,{roughness:.76}),architectural?"gate-dressed-stone":"gate-frontage-stone",`
      vec3 n=abs(normalize(gateN));
      vec2 p=n.y>.78 ? gateP.xz : vec2(gateP.x+.94*gateP.z,gateP.y);
      vec2 tiles=p/vec2(.40,.269);
      vec2 rim=abs(fract(tiles+.5)-.5), aa=max(fwidth(tiles),vec2(.0008));
      vec2 seam=1.-smoothstep(vec2(.002),vec2(.006)+aa*.53,rim);
      float joint=max(seam.x,seam.y);
      float panel=grainField(floor(tiles)+vec2(47.,21.));
      float fine=p.y*6./.269;
      float groove=sin(fine*6.2831853)*exp(-3.5*fwidth(fine)*fwidth(fine));
      float pit=grainField(p*vec2(78.,117.));
      float mineral=grainField(p*vec2(2.6,8.3))*.57+.43*grainField(p*vec2(13.,37.));
      diffuseColor.rgb*=1.-.21*joint+.075*(panel-.5)+.10*(mineral-.5)+.063*(pit-.5)
                          +.026*groove*(1.-n.y);
      diffuseColor.rgb+=vec3(.006,.002,0.)*mineral;
      float surfaceLift=.00050*groove*(1.-n.y)-.0011*joint+.00029*pit;`+closeStone,
      null,{ambient:architectural?"gateP":null,bump:true,textures:architectural?{wingStone:sampleMaps().wingStone}:{}});
  }

  // The two photographed risers, the horizontal tread and the cut edge each occupy
  // one quarter of the profile texture. Sample inside each band to exclude its neighbour.
  function stepRiser(step,base,i) {
    const upper=i===treads.length-1;
    return finish(matte(0xffffff,{roughness:.82,envMapIntensity:.13}),"north-riser-"+i,`
      float along=abs(gateN.x)>.78?gateP.z*sign(gateN.x)+${step.half}:gateP.x;
      float u=along/4.55+${i===0?".73":".40"};
      float height=clamp((gateP.y-${base})/${step.top-base},0.,1.);
      float face=texture2D(stepProfiles,vec2(u,${upper?".002":".252"}+.246*height)).r-.502;
      float edge=texture2D(stepProfiles,vec2(u,.752+.246*height)).r-.502;
      float grit=grainField(vec2(along,gateP.y)*185.)-.5;
      float drop=${step.top}-gateP.y;
      float lipWidth=${upper?".011":".006"}+.003*grainField(vec2(along*19.,${i}.0));
      float rim=1.-smoothstep(lipWidth*.45,lipWidth+.002,drop);
      float under=smoothstep(.001,.008,drop)*(1.-smoothstep(lipWidth,lipWidth+.017,drop));
      vec3 wall=vec3(.028,.041,.076)*exp2(2.35*face+.22*grit)*(1.-.19*under);
      vec3 cutStone=${upper?"vec3(.158,.175,.202)":"vec3(.085,.100,.121)"}*exp2(2.1*edge+.31*grit);
      float joint=smoothstep(.085,.20,-face);
      diffuseColor.rgb=mix(wall,cutStone,rim);
      float surfaceLift=.00055*face+.00026*grit-.00055*joint;`,null,
      {ambient:"gateP",bump:true,pavingJoint:"joint",textures:{stepProfiles:sampleMaps().stepProfiles}});
  }

  let platformFlags;
  function platformPaving() {
    // The close-up resolves the top landing. The group photo shows narrower inlays
    // below the steps. Stone-to-stone joints fade to their area average at a distance.
    const top=treads[treads.length-1],bow=top.bow/(top.half*top.half);
    return platformFlags ??= finish(matte(0xffffff,{map:sampleMaps().flags,roughness:.85,envMapIntensity:.15}),"north-platform-inlays",`
      vec2 p=gateP.xz;
      float arcX=p.x-(${treadAxis});
      float upper=step(.35,gateP.y),lip=${top.front}+${bow}*arcX*arcX;
      float bayWidth=mix(.43,.42,upper),course=mix(.282,.242,upper);
      float bay=p.x/bayWidth,offset=(fract(bay+.5)-.5)*bayWidth;
      float halfInset=mix(.047,.065,upper);
      // Filter grout and inset edges over their projected screen footprint.
      float xFoot=max(.001,1.7*fwidth(p.x)),zFoot=max(.001,1.7*fwidth(p.y));
      float texel=max(xFoot,zFoot);
      float cellDetail=1.-smoothstep(.12,.55,max(xFoot/bayWidth,zFoot/course));
      float edge=abs(offset)-halfInset;
      float band=clamp(.5-edge/xFoot,0.,1.);
      band=mix(band,2.*halfInset/bayWidth,smoothstep(.48,.92,xFoot/bayWidth));
      float slabRow=(p.y-mix(4.18,1.67,upper))/course;
      float settRow=slabRow*.5+.5*mod(floor(bay+.5),2.);
      vec2 row=vec2(slabRow,settRow),pitch=vec2(course,2.*course);
      vec2 seamGrain=(vec2(grainField(vec2(p.x*16.,floor(slabRow+.5))),
                           grainField(vec2(p.x*22.,floor(settRow+.5)+17.)))-.5)*cellDetail;
      vec2 dist=abs((fract(row+.5)-.5)*pitch+.004*seamGrain);
      vec2 halfGap=vec2(.0107,.0070)+.003*seamGrain;
      vec2 shoulder=halfGap+vec2(.0075,.0045);
      vec2 unresolved=smoothstep(vec2(.48),vec2(.92),zFoot/pitch);
      vec2 cuts=clamp((halfGap+.5*zFoot-dist)/zFoot,vec2(0.),min(vec2(1.),2.*halfGap/zFoot));
      vec2 worn=clamp((shoulder+.5*zFoot-dist)/zFoot,vec2(0.),min(vec2(1.),2.*shoulder/zFoot));
      cuts=mix(cuts,2.*halfGap/pitch,unresolved);
      worn=mix(worn,2.*shoulder/pitch,unresolved);
      float jointZ=mix(cuts.x,cuts.y,band);
      float crossDist=mix(dist.x,dist.y,band);
      float jointX=clamp((.0025+.5*xFoot-abs(edge))/xFoot,0.,min(1.,.005/xFoot));
      float edging=upper*max(1.-smoothstep(.064,.074,abs(p.y-${bed.front+.07})),
                              1.-smoothstep(.030,.041,abs(lip-p.y)));
      float copingCut=abs(fract(p.x/.60+.5)-.5)*.60;
      float joint=mix(max(jointX,jointZ),clamp((.003+.5*xFoot-copingCut)/xFoot,0.,min(1.,.006/xFoot)),edging);
      float wornJoint=mix(max(jointX,mix(worn.x,worn.y,band)),joint,edging);
      float slab=gritHash(vec2(floor(bay),floor(slabRow)));
      float sett=gritHash(vec2(floor(bay+.5),floor(settRow)+71.));
      float crystal=(grainField(p*153.)-.5)*exp(-78.*max(xFoot,zFoot));
      float mineral=.50*(grainField(p*8.)-.5)*exp(-8.*texel)
                   +.50*(grainField(p*27.)-.5)*exp(-27.*texel);
      float scan=clamp(dot(diffuseColor.rgb,vec3(.26,.60,.14))-.40,-.23,.30);
      vec2 paleCell=vec2(floor(bay),floor(slabRow)),greyCell=vec2(floor(bay+.5),floor(settRow));
      float inset=halfInset/bayWidth;
      vec2 paleUV=vec2(clamp((fract(bay)-inset)/(1.-2.*inset),0.,1.),fract(slabRow));
      vec2 greyUV=vec2(clamp(offset/(2.*halfInset)+.5,0.,1.),fract(settRow));
      float paleFace=texture2D(pavingDetail,(mod(paleCell,4.)+.013+.974*paleUV)*.25).r-.5;
      float greyFace=texture2D(pavingDetail,(mod(greyCell,4.)+.013+.974*greyUV)*.25).g-.5;
      float faceDetail=1.-smoothstep(.014,.085,texel);
      vec3 pale=vec3(.274,.332,.449)*(1.+cellDetail*.13*(slab-.5)+.22*mineral+.14*scan+faceDetail*2.24*paleFace);
      vec3 grey=vec3(.119,.144,.195)*(1.+cellDetail*.29*(sett-.5)+.33*mineral+.21*scan+faceDetail*2.12*greyFace);
      float edgeWear=cellDetail*(1.-smoothstep(.002,.020,min(abs(edge),crossDist)))*(.32+.68*grainField(p*23.));
      vec3 stoneColor=mix(mix(pale,grey,band),vec3(.197,.217,.247)*(1.+.32*mineral+.80*greyFace),edging);
      float lipBand=upper*(1.-smoothstep(.011,.035,abs(lip-p.y)));
      float cutFace=texture2D(stepProfiles,vec2(.40+p.x/4.55,.875)).r-.502;
      stoneColor=mix(stoneColor,vec3(.193,.213,.244)*exp2(1.9*cutFace+.35*crystal),lipBand);
      diffuseColor.rgb=stoneColor*(1.+.12*crystal)*(1.-.42*joint-.16*wornJoint-.14*edgeWear);
      float surfaceLift=.00042*crystal+.00036*mineral-.0008*joint;`,null,
      {uv:"position.xz/vec2(2.73,1.67)",ambient:"gateP",bump:true,pavingJoint:"joint",
       textures:{pavingDetail:sampleMaps().pavingDetail,stepProfiles:sampleMaps().stepProfiles}});
  }

  function grassMaterial() {
    const turf=sampleMaps().turf;
    return finish(matte(0xd3ceaa,{map:turf,roughness:.98,envMapIntensity:.08}),"north-island-turf",`
      vec2 p=gateP.xz;
      float variation=grainField(p*1.26)*.56+grainField(p*3.7)*.44;
      vec3 shoots=texture2D(gateScan,p/.83).rgb;
      float cover=smoothstep(.26,.72,variation);
      vec3 grass=mix(vec3(.033,.119,.038),vec3(.135,.224,.061),cover*.86);
      float fibers=clamp(.56+.97*dot(shoots,vec3(.28,.58,.14)),.61,1.33);
      diffuseColor.rgb=mix(diffuseColor.rgb,grass,.78)*mix(1.,fibers,scanReady)*(.89+.23*cover);`,
      "lawn",{uv:"vec2(position.x/1.82+position.z*.31,position.z/1.36)",ambient:"gateP"});
  }

  function inscriptionGrass() {
    return finish(matte(0xffffff,{map:sampleMaps().bedGrass,roughness:1,envMapIntensity:.07}),"north-inscription-grass",`
      vec2 p=gateP.xz;
      float blades=texture2D(gateScan,p/.57).g;
      vec2 outside=max(abs(p-vec2(${stone.x},.015))-vec2(${stone.width*.5},.355),0.);
      float besideStone=1.-smoothstep(.02,.30,length(outside));
      float soil=grainField(p*5.7)*.46+.54*grainField(p*2.6+3.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.063,.098,.043),.16);
      diffuseColor.rgb*=vec3(.59,.68,.74)*(.82+.33*soil)*mix(1.,.81+.56*blades,scanReady);
      diffuseColor.rgb*=1.-.15*besideStone;`,"lawn",
      {uv:"vec2(position.x/1.89+.11*sin(position.z*2.1),position.z/.51+.18*sin(position.x*2.3+position.z*.7))",ambient:"gateP"});
  }

  function wingTreeBed() {
    const centers=clippedTrees.map(([x,z])=>`vec2(${x},${z})`);
    return finish(matte(0xabb09d,{map:sampleMaps().bedGrass,roughness:1,envMapIntensity:.05}),"north-wing-tree-bed",`
      vec2 p=gateP.xz,root=p-(p.x<0.?${centers[0]}:${centers[1]});
      float grit=.58*grainField(p*91.)+.42*grainField(p*27.);
      float soil=1.-smoothstep(.075,.29+.10*grainField(p*8.),length(root*vec2(1.,1.2)));
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.73,.79,.67),vec3(.045,.035,.024),soil*.88);
      diffuseColor.rgb*=.74+.46*grit;`,null,{uv:"position.xz/vec2(.57,.29)",ambient:"gateP"});
  }

  function stonePoint(x,y) {
    return point((x/421-.5)*stone.width,(1-y/92)*stone.height);
  }

  function faceUV(geometry) {
    const p=geometry.attributes.position, uv=geometry.attributes.uv;
    for(let i=0;i<p.count;i++) uv.setXY(i,p.getX(i)/stone.width+.5,p.getY(i)/stone.height);
  }

  function roundedLoop(points, radius, divisions) {
    const path = new T.Path();
    for (let i=0; i<points.length; i++) {
      const p=points[i], prev=points[(i+points.length-1)%points.length], next=points[(i+1)%points.length];
      const reach=Math.min(radius,prev.distanceTo(p)*.30,next.distanceTo(p)*.30);
      const a=p.clone().addScaledVector(prev.clone().sub(p).normalize(),reach);
      const b=p.clone().addScaledVector(next.clone().sub(p).normalize(),reach);
      if (!i) path.moveTo(a.x,a.y); else path.lineTo(a.x,a.y);
      path.quadraticCurveTo(p.x,p.y,b.x,b.y);
    }
    path.closePath();
    return divisions ? path.getSpacedPoints(divisions).slice(0,-1) : path.getPoints(3).slice(0,-1);
  }

  function rockShell(rock,material) {
    const anchors=[[0,88],[.6,27],[2.9,14],[7.7,6],[13.2,2.8],[40,.9],[92,1.3],[150,1.0],
      [239,.2],[308,1.3],[362,.5],[396,1.8],[410,3.0],[417,6.8],[420,14],
      [421,81.9],[419.7,90.5],[375,91],[268,90.8],[192,92],[88,91],[24,90.5]];
    const edge=roundedLoop(anchors.map(([x,y])=>stonePoint(x,y)),.18,448);
    const positions=[], texcoords=[], indices=[], front=[], back=[];
    const n=edge.length, rows=35;
    for (let i=0; i<n; i++) {
      const p=edge[i], tangent=edge[(i+1)%n].clone().sub(edge[(i+n-1)%n]).normalize();
      const outward=point(-tangent.y,tangent.x), base=T.MathUtils.smoothstep(p.y,0,.24);
      const s=i/n*Math.PI*2;
      const chipped=.0027*Math.sin(33*s+.7*Math.sin(s*17))+.0011*Math.sin(77*s+1.2);
      const radius=(.022+.052*base)*(1+.20*Math.sin(7*s)+.085*Math.sin(21*s));
      for (let j=0; j<rows; j++) {
        let inset, z, swell=0;
        if (j<=12) {
          const a=j/12*Math.PI/2;
          inset=radius*(1-Math.sin(a));
          z=stone.front-(.10+.045*base)*(1-Math.cos(a));
        } else if (j<23) {
          const t=(j-12)/11;
          inset=0; z=T.MathUtils.lerp(stone.front-.10-.045*base,-.228,t);
          swell=Math.sin(t*Math.PI)*(.014+.008*Math.sin(8*s+1.3*t)+.004*Math.cos(17*s-1.7*t));
        } else {
          const a=(j-23)/11*Math.PI/2;
          inset=radius*1.31*(1-Math.cos(a));
          z=-.228-.112*Math.sin(a);
        }
        const q=p.clone().addScaledVector(outward,chipped-inset+swell);
        positions.push(q.x,q.y,z);
        // Let the photographed grain run continuously from the face onto the shoulder.
        const run=stone.front-z;
        texcoords.push(.5+(q.x-outward.x*run*.84)/stone.width,(q.y-outward.y*run*.75)/stone.height);
        if (!j) front.push(q);
        if (j===rows-1) back.push(q);
        if (j) {
          const k=i*rows+j, next=((i+1)%n)*rows+j;
          indices.push(k-1,next-1,k, k,next-1,next);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(texcoords,2));g.setIndex(indices);g.computeVertexNormals();
    for(let i=0;i<n;i++) {
      g.attributes.normal.setXYZ(i*rows,0,0,1);
      g.attributes.normal.setXYZ(i*rows+rows-1,0,0,-1);
    }
    const shoulder=finish(matte(0xffffff,{map:material.map,roughness:.79}),"north-weathered-shoulder",`
      vec3 w=pow(abs(normalize(gateN)),vec3(3.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 sideStone=texture2D(stoneGrain,gateP.zy/vec2(.59,.62)).rgb*w.x
        +texture2D(stoneGrain,gateP.xz/vec2(.72,.64)+.31).rgb*w.y
        +texture2D(stoneGrain,gateP.xy/vec2(.67,.61)+.16).rgb*w.z;
      float mixSide=1.-smoothstep(.255,.361,gateP.z);
      diffuseColor.rgb=mix(diffuseColor.rgb,sideStone*vec3(.94,.96,.94),mixSide);
      float surfaceLift=.0027*dot(diffuseColor.rgb,vec3(.27,.62,.11));`,null,
      {textures:{stoneGrain:sampleMaps().rockSide},bump:true});
    mesh(rock,"校名石石肩与侧面",g,shoulder);
    const rear=new T.ShapeGeometry(new T.Shape(back));faceUV(rear);
    const backMaterial=material.clone();backMaterial.side=T.DoubleSide;
    mesh(rock,"校名石背面",rear,backMaterial).position.z=-.34;
    return front;
  }

  function inscription(group) {
    const maps=sampleMaps();
    const granite=matte(0xffffff,{map:maps.rock,bumpMap:maps.height,bumpScale:.009,roughness:.74});
    const red=matte(0xffffff,{map:maps.paint,roughness:.53});
    const rock=new T.Group();
    rock.name="北门校名石";rock.position.set(stone.x,stone.base,0);group.add(rock);
    const face=new T.Shape(rockShell(rock,granite)), islands=[], floors=[];
    const walls=[], wallColors=[], wallUV=[], wallIndices=[];
    const depth=.012;
    for (const rings of window.CampusGateInscription) {
      let floor;
      rings.forEach((coords,ringIndex)=>{
        const raw=[];
        for(let i=0;i<coords.length;i+=2) raw.push(stonePoint(coords[i]/16,coords[i+1]/16));
        const loop=roundedLoop(raw,.0065);
        if (T.ShapeUtils.isClockWise(loop)!==(ringIndex===0)) loop.reverse();
        if (!ringIndex) face.holes.push(new T.Path(loop));
        else islands.push(new T.Shape(loop));
        const bottom=[], first=walls.length/3;
        for(let i=0;i<loop.length;i++) {
          const p=loop[i],next=loop[(i+1)%loop.length],prev=loop[(i+loop.length-1)%loop.length];
          const dir=next.clone().sub(prev).normalize(), inward=point(dir.y,-dir.x);
          const width=.0052*(.93+.07*Math.sin(p.x*88+p.y*16));
          const inset=p.clone().addScaledVector(inward,width);
          bottom.push(inset);
          for(const [t,d,light] of [[0,0,.92],[.27,.16,.84],[.82,.72,.72],[1,1,.77]]) {
            const q=p.clone().lerp(inset,t);
            walls.push(q.x,q.y,stone.front-d*depth);
            wallUV.push(q.x/stone.width+.5,q.y/stone.height);
            wallColors.push(light,light*.93,light*.89);
          }
          for(let j=0;j<3;j++) {
            const a=first+i*4+j,b=first+((i+1)%loop.length)*4+j;
            wallIndices.push(a,a+1,b,b,a+1,b+1);
          }
        }
        if (!ringIndex) {floor=new T.Shape(bottom);floors.push(floor);}
        else floor.holes.push(new T.Path(bottom));
      });
    }
    const cap=new T.ShapeGeometry([face,...islands]);faceUV(cap);
    mesh(rock,"刻字石面",cap,granite).position.z=stone.front;
    const grooves=new T.BufferGeometry();
    grooves.setAttribute("position",new T.Float32BufferAttribute(walls,3));
    grooves.setAttribute("uv",new T.Float32BufferAttribute(wallUV,2));
    grooves.setAttribute("color",new T.Float32BufferAttribute(wallColors,3));
    grooves.setIndex(wallIndices);grooves.computeVertexNormals();
    const edgePaint=matte(0xffffff,{map:maps.paint,vertexColors:true,roughness:.60,side:T.DoubleSide});
    mesh(rock,"石刻槽壁",grooves,edgePaint);
    const paint=new T.ShapeGeometry(floors);faceUV(paint);
    mesh(rock,"三峡大学 · 凹刻朱漆",paint,red).position.z=stone.front-depth;
    const footing=finish(matte(0x536275,{roughness:.88,envMapIntensity:.10}),"north-inscription-footing",`
      float weather=grainField(gateP.xz*27.+gateP.y*4.);
      float soil=1.-smoothstep(-.014,.002,gateP.y);
      diffuseColor.rgb*=.76+.20*weather+.17*smoothstep(-.012,.015,gateP.y);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.72,.76,.66),soil);`);
    for (const x of [-1.72,0,1.71]) {
      const plate=block(rock,"石前浅灰压块",footing,x,.014,.411,.67,.034,.17);
      plate.rotation.x=.026;
    }
  }

  function inscriptionLights(group) {
    const fittings=new T.Group();
    fittings.name="校名石前投光灯";group.add(fittings);
    const {box,put,flush}=window.CampusGeometry.batch(fittings);
    const metal=matte(0x283443,{metalness:.27,roughness:.66});
    const grille=matte(0x536477,{metalness:.28,roughness:.58});
    const lens=matte(0x6d807b,{metalness:.29,roughness:.24});
    metal.name="地灯底座与灯壳";grille.name="地灯散热片";lens.name="朝向题字的地灯镜面";
    const housing=new T.LatheGeometry([[0,-.028],[.036,-.028],[.043,-.026],[.046,-.019],
      [.048,.011],[.050,.017],[.050,.022],[.046,.027],[.041,.027]].map(([r,y])=>point(r,y)),32);
    const trim=new T.TorusGeometry(.042,.0025,7,32);trim.rotateX(Math.PI/2);
    const fin=new T.BoxGeometry(1,1,1),glass=new T.CircleGeometry(.041,32);
    const aim=new T.Vector3(0,.51,-.86).normalize();
    const axis=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),aim);
    const face=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),aim);
    for(const [x,z] of [[-1.22,1.20],[-.43,1.25],[.42,1.21],[1.22,1.32]]) {
      const y=stone.base+.084;
      const at=(side,axial,vertical=0)=>[x+side,y+aim.y*axial-aim.z*vertical,z+aim.z*axial+aim.y*vertical];
      box(metal,x,stone.base+.006,z,.080,.012,.059);
      for(const side of [-1,1])box(metal,x+side*.048,y-.038,z,.007,.077,.013);
      put(housing,metal,[x,y,z],[1,1,1],axis);
      put(trim,grille,at(0,-.028),[1,1,1],axis);
      put(trim,grille,at(0,.026),[1.04,1,1.04],axis);
      put(glass,lens,at(0,.028),[1,1,1],face);
      // The public side of each head shows cooling fins either side of a horizontal cover.
      for(let i=-4;i<=4;i++) {
        const side=i*.0084,h=2*Math.sqrt(.041**2-side**2);
        put(fin,grille,at(side,-.033),[.0029,.012,h],axis);
      }
      put(fin,metal,at(0,-.039,-.004),[.066,.011,.029],axis);
    }
    flush();
  }

  function walkHeight(x,z) {
    if(z< -18) return ground.walkHeight(x,z);
    const lobby=window.CampusNingju.stairHeight(x,z);
    if(lobby!==null)return lobby;
    const terrace=shopTerrace;
    if(z>terrace.start && z<terrace.end && x>terrace.back && x<terrace.edge) return terrace.top;
    if(z>terrace.start && z<terrace.stepsEnd && x>=terrace.edge && x<terrace.edge+3*terrace.tread) {
      const step=Math.floor((x-terrace.edge)/terrace.tread);
      return terrace.top-(step+1)*.077;
    }
    if(Math.abs(x)<=bed.half && z>=bed.back && z<=bed.front) return stone.base;
    for(let i=treads.length-1;i>=0;i--) {
      const step=treads[i];
      const broad=Math.max(step.half,bed.half+.17);
      const end=treadFront(step,x<0?-step.half:step.half);
      const half=T.MathUtils.lerp(broad,step.half,T.MathUtils.clamp((z-1.5)/(end-1.5),0,1));
      if(Math.abs(x)<=half && z>=-2.0 && z<=treadFront(step,x)) return step.top;
    }
    return window.CampusNorthGateStreet.floor(x,z);
  }

  function shapeStepLip(geometry,step,i) {
    const profile=window.CampusGateLipHeights[i===2?0:1];
    const points=geometry.attributes.position;
    for(let j=0;j<points.count;j++) {
      const x=points.getX(j),y=points.getY(j),z=points.getZ(j);
      const fromFront=Math.abs(treadFront(step,x)-z);
      if(fromFront>.025 || y<step.top-.025) continue;
      const weight=(1-T.MathUtils.smoothstep(fromFront,.006,.025))*(1-T.MathUtils.smoothstep(step.top-y,.006,.025));
      const u=x/4.55+(i===0?.73:.40);
      const s=(1-Math.abs(1-T.MathUtils.euclideanModulo(u,2)))*(profile.length-1);
      const a=Math.floor(s),wear=T.MathUtils.lerp(profile[a],profile[Math.min(a+1,profile.length-1)],s-a);
      // In this close-up one pixel covers a few millimetres at the front of the steps.
      const nick=Math.min(0,wear-.35)*.0024;
      // The cap triangulation spans the full tread. Keep its walking plane level
      // and limit vertical wear to the outside bevel, where the stone is exposed.
      points.setY(j,y+weight*nick*T.MathUtils.smoothstep(step.top-y,.0004,.0045));
      points.setZ(j,z+weight*(.004+nick));
    }
    geometry.computeVertexNormals();
  }

  function steps(group) {
    const flags=platformPaving(), radius=.006;
    for(const [i,step] of treads.entries()) {
      const broad=Math.max(step.half,bed.half+.17);
      const outline=[point(-broad,-1.5),point(-broad,2),point(broad,2),point(broad,-1.5)];
      for(let j=0;j<=112;j++) {
        const x=(1-j/56)*step.half;
        outline.push(point(x,-treadFront(step,x)));
      }
      const base=i?treads[i-1].top:window.CampusNorthGateStreet.islandTop;
      const g=new T.ExtrudeGeometry(new T.Shape(outline),{depth:step.top-base-radius*2,
        bevelEnabled:true,bevelSegments:5,bevelSize:radius,bevelThickness:radius});
      g.rotateX(-Math.PI/2);g.translate(0,base+radius,0);
      shapeStepLip(g,step,i);
      let cap=flags;
      if(i<2) {
        const side=step.bow/(step.half*step.half);
        const behind=treads[i+1],backBend=behind.bow/(behind.half*behind.half);
        cap=finish(matte(0xffffff,{roughness:.73,envMapIntensity:.20}),
          "north-honed-tread-"+i,`
            float u=.40+gateP.x/4.55+${i===0?".28":".0"};
            float arcX=gateP.x-(${treadAxis});
            float front=${step.front}+${side}*arcX*arcX-gateP.z;
            float span=max(.15,${step.front-behind.front}+(${side-backBend})*arcX*arcX);
            float depth=clamp(front/span,0.,1.);
            float face=texture2D(stepProfiles,vec2(u,.502+.246*depth)).r-.502;
            float edge=texture2D(stepProfiles,vec2(u,.87)).r-.502;
            float grain=grainField(gateP.xz*156.)-.5;
            float width=.008+.011*grainField(vec2(gateP.x*8.,${i}.0));
            float rim=1.-smoothstep(.002,width,front);
            float joint=smoothstep(.075,.19,-face);
            float toe=1.-.24*smoothstep(.58,1.,depth);
            vec3 tread=vec3(.064,.074,.094)*exp2(1.96*face+.19*grain)*toe;
            diffuseColor.rgb=mix(tread,vec3(.094,.107,.130)*exp2(1.7*edge+.33*grain),rim);
            float surfaceLift=.00059*face+.00024*grain-.00052*joint;`,null,
          {ambient:"gateP",bump:true,pavingJoint:"joint",textures:{stepProfiles:sampleMaps().stepProfiles}});
      }
      mesh(group,"北门弧形踏步"+(i+1),smoothSeams(g),[cap,stepRiser(step,base,i)]);
    }
    const curb=finish(matte(0x747c80,{roughness:.83,envMapIntensity:.12}),"north-curb",`
      vec2 p=vec2(gateP.x+gateP.z,gateP.y);
      float line=1.-smoothstep(.002,.009+fwidth(p.x),abs(fract(p.x/.61+.5)-.5));
      diffuseColor.rgb*=.76+.24*grainField(p*27.)-.32*line;`);
    const curbShape=new T.Shape([point(-bed.half,-bed.front),point(-bed.half,-bed.back),
      point(bed.half,-bed.back),point(bed.half,-bed.front)]);
    const deck=treads.at(-1).top;
    const edging=new T.ExtrudeGeometry(curbShape,{depth:stone.base-deck-.019,bevelSize:.008,bevelThickness:.006,bevelSegments:4});
    edging.rotateX(-Math.PI/2);edging.translate(0,deck+.006,0);mesh(group,"种植池石边",smoothSeams(edging),curb);
    const turf=new T.PlaneGeometry(bed.half*2-.10,bed.front-bed.back-.10);
    turf.rotateX(-Math.PI/2);turf.translate(0,stone.base,(bed.front+bed.back)/2);
    mesh(group,"校名石草台",turf,inscriptionGrass());
    const tips=[], tones=[], indices=[], shade=new T.Color();
    const greens=[[.027,.070,.021],[.040,.097,.033],[.053,.104,.035],[.038,.067,.028],[.074,.090,.044]];
    const rng=T.MathUtils.seededRandom;
    rng(38495);
    for(let i=0;i<3350;i++) {
      const x=(rng()-.5)*(bed.half*2-.14);
      const fringe=i%13===0 && Math.sin(x*5.4+1.6*Math.sin(x*2.3))>.18;
      const z=fringe ? bed.front-.052+.013*Math.sin(x*8.3)+.019*(rng()-.5)
                     : bed.back+.06+rng()*(bed.front-bed.back-.12);
      if(Math.abs(x-stone.x)<stone.width*.49 && Math.abs(z)<.30) continue;
      shade.setRGB(...greens[Math.floor(rng()*greens.length)]);
      for(let j=0;j<4;j++) {
        const a=rng()*Math.PI*2, dx=Math.cos(a), dz=Math.sin(a), w=.0015+rng()*.0018;
        const h=.009+rng()*(fringe ? .020 : .025), y=stone.base-.002, k=tips.length/3;
        const mx=x+dx*h*.27,mz=z+dz*h*.27;
        tips.push(x-w*dz,y,z+w*dx, x+w*dz,y,z-w*dx,
          mx-w*.72*dz,y+h*.68,mz+w*.72*dx, mx+w*.72*dz,y+h*.68,mz-w*.72*dx,
          x+dx*h*.90,y+h,z+dz*h*.90);
        indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
        for(const value of [.49,.54,.85,.91,1.03]) tones.push(shade.r*value,shade.g*value,shade.b*value);
      }
    }
    const turfDetail=new T.BufferGeometry();
    turfDetail.setAttribute("position",new T.Float32BufferAttribute(tips,3));
    turfDetail.setAttribute("color",new T.Float32BufferAttribute(tones,3));
    turfDetail.setIndex(indices);turfDetail.computeVertexNormals();
    const normal=turfDetail.attributes.normal, tilted=new T.Vector3();
    for(let i=0;i<normal.count;i++){
      tilted.fromBufferAttribute(normal,i);
      tilted.set(tilted.x*.30,1,tilted.z*.30).normalize();normal.setXYZ(i,tilted.x,tilted.y,tilted.z);
    }
    const bladeMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    bladeMat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_begin>",
        T.ShaderChunk.normal_fragment_begin.replace("normal = normal * faceDirection;",""));
    };
    mesh(group,"草台短叶",turfDetail,bladeMat).castShadow=false;
  }

  function wingGeometry(group) {
    const limestone=panelMaterial(0x968e83), light=panelMaterial(0x978e86), warm=panelMaterial(0x898985);
    const cutFace=panelMaterial(0x939084), portico=panelMaterial(0xdcc8ac), lowWall=panelMaterial(0xdfcdb3);
    const soffit=panelMaterial(0xb0a18c), reveal=panelMaterial(0xc9bca7);
    const leftReturn=panelMaterial(0xc0b19d), rightReturn=panelMaterial(0xcebc9f), jamb=panelMaterial(0xb5a189);
    reveal.emissive.setHex(0x96805c);reveal.emissiveIntensity=.07;
    const occupied=[];
    const project=(u,z)=>(u-photo.x)*(photo.z-z)/photo.focal+(u<photo.x?.64:-.88);
    const height=(v,z)=>v==null?0:photo.eye+(photo.horizon-v)*(photo.z-z)/photo.focal;
    // Ground-plane endpoints come from the registered aerial. Use the ground
    // photograph to distribute the openings and measure heights on each wall.
    function rakedWall(name,points,anchors,thickness,material,foot) {
      const [[u0,x0,z0],[u1,x1,z1]]=anchors.sort((a,b)=>a[0]-b[0]);
      const origin=new T.Vector3(x0,0,z0),length=Math.hypot(x1-x0,z1-z0);
      const along=new T.Vector3((x1-x0)/length,0,(z1-z0)/length);
      const normal=new T.Vector3(-along.z,0,along.x);
      const transform=new T.Matrix4().makeBasis(along,new T.Vector3(0,1,0),normal).setPosition(origin);
      const metric=u=>{const t=(u-u0)/(u1-u0);return length*t*(photo.z-z0)/(photo.z-z1+t*(z1-z0));};
      const shape=new T.Shape(points.map(([u,v])=>{
        const x=metric(u);
        return point(x,height(v,z0+along.z*x));
      }));
      const bevel=.018;
      const g=new T.ExtrudeGeometry(shape,{depth:thickness-2*bevel,bevelEnabled:true,bevelSize:bevel,
        bevelThickness:bevel,bevelSegments:5,curveSegments:20});
      g.translate(0,0,-thickness+bevel);g.applyMatrix4(transform);
      mesh(group,name,smoothSeams(g),[material,material===portico?leftReturn:jamb]);
      const [a,b]=foot.map(metric).sort((x,y)=>x-y);
      occupied.push([[a,0],[b,0],[b,-thickness],[a,-thickness]].map(([x,z])=>{
        const p=new T.Vector3(x,0,z).applyMatrix4(transform);return [p.x,p.z];
      }));
    }
    for(const [side,blades] of [[-1,[
      [-25.70,368,284,392,light],[-23.55,355,297,379,limestone],[-21.55,344,311,365,warm]]],
      [1,[[-25.70,630,286,648,warm],[-23.55,640,285,662,limestone],[-21.55,654,284,679,cutFace]]]]) {
      const name=side<0?"东翼":"西翼", opening=-side;
      for(const [i,[z,top,v,foot,mat]] of blades.entries()) {
        const bed=ground.entryWalk;
        const baseX=bed.mid(side,z)+side*bed.half(side,z),end=point(project(foot,z),0);
        const start=point(project(top,z),height(v,z));
        const curve=new T.CubicBezierCurve(start,point(project(top-.5,z),height(v+24,z)),
          point(project(foot-1.2,z),height(367,z)),end);
        const profile=new T.Shape();
        profile.moveTo(baseX,0);profile.lineTo(baseX,start.y);profile.lineTo(start.x,start.y);
        profile.bezierCurveTo(curve.v1.x,curve.v1.y,curve.v2.x,curve.v2.y,end.x,end.y);profile.closePath();
        const thick=1.38, bevel=.032;
        const g=new T.ExtrudeGeometry(profile,{depth:thick-bevel*2,steps:16,curveSegments:66,
          bevelEnabled:true,bevelSegments:7,bevelSize:bevel,bevelThickness:bevel});
        const pos=g.attributes.position;
        for(let j=0;j<pos.count;j++) {
          const localZ=pos.getZ(j)-thick+bevel, t=T.MathUtils.clamp(-localZ/thick,0,1);
          const influence=T.MathUtils.clamp((pos.getX(j)-baseX)/(start.x-baseX),0,1);
          const curveInPlan=opening*(.16+.20*pos.getY(j)/start.y)*influence*(t*t*(3-2*t));
          pos.setXYZ(j,pos.getX(j)+curveInPlan,pos.getY(j),z+localZ);
        }
        g.computeVertexNormals();mesh(group,name+" · 层叠坝体",smoothSeams(g),[mat,side<0?leftReturn:rightReturn]);
        if(side===1 && i===blades.length-1) {
          // The crest is on the flat front of the outermost west blade.
          // Position and diameter are relative to the panel in the university portrait.
          const center=T.MathUtils.lerp(start.x,baseX,.54);
          const badge=new T.Group();badge.name="北门西翼校徽";
          badge.position.set(center,start.y*.792,z+.004);group.add(badge);
          const radius=.39;
          const profile=[point(0,0),point(radius*.965,0),point(radius,.012),
            point(radius,.042),point(radius*.978,.054),point(0,.054)];
          const rim=new T.LatheGeometry(profile,64);rim.rotateX(Math.PI/2);
          mesh(badge,"校徽金属包边",rim,matte(0x80938e,{metalness:.65,roughness:.36}));
          const enamel=matte(0xffffff,{map:sampleMaps().wingSeal,roughness:.44,metalness:.08});
          mesh(badge,"西翼校徽搪瓷面",new T.CircleGeometry(radius*.975,64),enamel).position.z=.055;
          const metal=matte(0xb8b5a9,{metalness:.51,roughness:.46});
          metal.name="西翼压顶金属细杆";
          const rails=window.CampusGeometry.batch(group);
          const y=start.y+.071, depth=z-.12;
          const posts=[.025,.185,.345,.505,.665,.825,.968].map(t=>T.MathUtils.lerp(start.x,baseX,t));
          for(const x of posts) rails.rod(metal,[x,start.y,depth],[x,y,depth],.005);
          rails.rod(metal,[posts[0],y,depth],[posts.at(-1),y,depth],.0055);
          rails.flush();
        }
        const lo=Math.min(baseX,end.x), hi=Math.max(baseX,end.x);
        occupied.push([[lo,z],[hi,z],[hi+.17*opening,z-thick],[lo+.17*opening,z-thick]]);
        // A dressed return rounds from the cut face into the recessed side.
        // Its highlight moves with the viewer and the narrowest end is at the foot.
        const verts=[],indices=[];
        for(let row=0;row<=80;row++) {
          const t=row/80, v=curve.getPoint(t), width=(side<0?.21:.125)*(.71+.35*Math.sin(Math.PI*t));
          for(let col=0;col<=12;col++) {
            const f=col/12,turn=Math.max(0,(f-.64)/.36);
            verts.push(v.x+opening*width*(f-.66),v.y,
              z+.034+.009*Math.sin(f*Math.PI)-(.082+.014*i)*turn*turn);
            if(row && col) {
              const k=row*13+col;
              if(side<0) indices.push(k-14,k-1,k,k-14,k,k-13);
              else indices.push(k,k-1,k-14,k-13,k,k-14);
            }
          }
        }
        const lip=new T.BufferGeometry();
        lip.setAttribute("position",new T.Float32BufferAttribute(verts,3));lip.setIndex(indices);lip.computeVertexNormals();
        reveal.side=T.DoubleSide;
        mesh(group,name+" · 弧形面板回口",lip,side<0?reveal:rightReturn);
      }
      const reflect=u=>side<0?u:1043-u;
      const wall=(label,points,anchors,d,material,foot)=>rakedWall(name+label,points.map(([u,v])=>[reflect(u),v]),
        anchors.map(([u,offset,z])=>[reflect(u),side*offset,z]),d,material,foot.map(reflect));
      const low=[[123,null],[123,374],[224,342],[224,null]];
      for(const x of [211,200,189,178,166])
        low.push([x+4.1,null],[x+4.1,371+(207-x)*.21],[x,371.5+(207-x)*.21],[x,null]);
      const east=side<0;
      wall(" · 外侧斜墙",low,[[123,east?13.23:12.47,-13.73],[224,east?13.65:12.70,-29.46]],.44,lowWall,[123,224]);
      wall(" · 折面门廊",[[218,null],[218,330],[225,318.5],[266,320],[283,330],[304,331],
        [304,345],[255,345],[255,null]],[[218,east?12.12:11.72,-23.54],[304,east?8.72:9.03,-23.60]],2.18,portico,[218,246]);
      const inner=[[249,null],[249,345],[307,345],[307,null]];
      for(const x of [299,292,285,278,266,260]) inner.push([x+2.8,null],[x+2.8,360],[x,360],[x,null]);
      wall(" · 廊下石墙",inner,[[249,east?12.11:11.54,-19.36],[307,east?12.03:11.61,-35.40]],.63,soffit,[249,307]);
    }
    return occupied;
  }

  function model() {
    if(!template) {
      template=new T.Group();template.name="北大门 · 峡尽天开";
      steps(template);inscription(template);
      template.userData.walls=wingGeometry(template);
      inscriptionLights(template);
      window.plantCampusGateTopiary(template,clippedTrees,wingTreeBed(),sampleMaps().clippedFoliage);
      template.traverse(part=>{part.userData.landmark="north-gate";});
    }
    return template.clone(true);
  }

  function streetCycles(scene) {
    const row=new T.Group();row.name="北门商铺前的电动自行车";scene.add(row);
    const {box,put,rod,flush}=window.CampusGeometry.batch(row);
    const rubber=matte(0x2e3233),steel=matte(0xa6aeaa,{metalness:.58,roughness:.37});
    const headlamp=matte(0xd6ddda,{roughness:.26}),tailLamp=matte(0x8c4b46,{roughness:.4});
    const colors=[0x465358,0xd6d4c1,0x5f7773,0x66615c].map(color=>matte(color,{roughness:.48}));
    const tire=new T.TorusGeometry(.117,.023,6,20),hub=new T.CylinderGeometry(1,1,1,12);
    const rounded=new T.SphereGeometry(1,12,6);
    const shellShape=new T.Shape([[-.45,.23],[-.43,.335],[-.31,.395],[-.13,.392],[-.077,.287],
      [.165,.278],[.224,.418],[.313,.447],[.389,.385],[.395,.287],[.22,.227],[-.34,.205]]
      .map(([u,v])=>point(u,v)));
    const shell=new T.ExtrudeGeometry(shellShape,{depth:.154,bevelThickness:.028,bevelSize:.028,
      bevelSegments:2,bevelEnabled:true});
    shell.translate(0,0,-.077);
    const layout=[[-10.60,-8.82,.38],[-10.32,-8.20,.28],[-10.53,-7.55,.52],[-10.40,-6.93,.40],
      [-10.23,-6.38,.36],[-10.42,-5.72,.57],[-10.27,-4.69,.34],[-10.51,-4.04,.62],
      [-10.36,-3.39,.41],[-10.45,-2.79,.36],[-10.61,-1.35,.65],[-10.59,-.66,.42],
      [-10.63,.06,.39],[-10.68,.70,.46],[-10.63,1.33,.31]];
    for(const [i,[x,z,yaw]] of layout.entries()) {
      const cs=Math.cos(yaw),sn=Math.sin(yaw),y=walkHeight(x,z);
      const at=(u,v,w=0)=>[x+cs*u+sn*w,y+v,z-sn*u+cs*w];
      put(shell,colors[i%colors.length],at(0,0),[1,1,1],[0,yaw,0]);
      for(const u of [-.315,.329]) {
        put(tire,rubber,at(u,.139),[1,1,1],[0,yaw,0]);
        put(hub,steel,at(u,.139),[.087,.035,.087],[Math.PI/2,yaw,0]);
      }
      put(rounded,rubber,at(-.238,.403),[.164,.046,.095],[0,yaw,0]);
      box(rubber,...at(.051,.271),.293,.025,.177,yaw);
      put(rounded,headlamp,at(.345,.446),[.051,.042,.073],[0,yaw,0]);
      box(tailLamp,...at(-.442,.300),.022,.038,.110,yaw);
      rod(steel,at(.304,.194),at(.223,.612),.012);
      rod(rubber,at(.198,.62,-.15),at(.198,.62,.15),.012);
      for(const side of [-1,1]) {
        rod(steel,at(.208,.617,side*.10),at(.246,.735,side*.176),.006);
        put(hub,rubber,at(.249,.74,side*.181),[.032,.012,.032],[Math.PI/2,yaw+Math.PI/2,0]);
      }
    }
    flush();
    return layout.flatMap(([x,z,yaw])=>[-.26,0,.26].map(u=>[x+u*Math.cos(yaw),z-u*Math.sin(yaw),.174]));
  }

  function shopLanding(scene) {
    const frontage=new T.Group();frontage.name="凝聚新天地临街露台";scene.add(frontage);
    const {box,flush}=window.CampusGeometry.batch(frontage);
    const deck=matte(0xb8b2a1,{name:"凝聚新天地灰石露台",map:scans.slabs.value});
    const railing=matte(0x8faaa8,{name:"凝聚新天地露台玻璃栏板",transparent:true,opacity:.30,
      roughness:.27,metalness:.18,side:T.DoubleSide,depthWrite:false});
    const deckRail=matte(0xa1a7a0,{name:"凝聚新天地露台栏杆",roughness:.44,metalness:.56});
    const terrace=shopTerrace;
    box(deck,(terrace.back+terrace.edge)*.5,terrace.top*.5,(terrace.start+terrace.end)*.5,
      terrace.edge-terrace.back,terrace.top,terrace.end-terrace.start);
    for(let i=0;i<3;i++) {
      const top=terrace.top-(i+1)*.077;
      box(deck,terrace.edge+(i+.5)*terrace.tread,top*.5,(terrace.stepsEnd+terrace.start)*.5,
        terrace.tread,top,terrace.stepsEnd-terrace.start);
    }
    const railLength=terrace.end-terrace.stepsEnd,railCount=Math.ceil(railLength/.87);
    const postPitch=railLength/railCount,capY=terrace.top+.454;
    for(let i=0;i<=railCount;i++) {
      const z=terrace.stepsEnd+i*postPitch;
      box(deckRail,terrace.edge-.045,terrace.top+.230,z,.030,.448,.031);
      if(i<railCount)box(railing,terrace.edge-.044,terrace.top+.222,z+postPitch*.5,.014,.335,postPitch-.034);
    }
    box(deckRail,terrace.edge-.045,capY,(terrace.stepsEnd+terrace.end)*.5,.044,.032,railLength+.04);
    box(deckRail,(terrace.back+terrace.edge)*.5,capY,terrace.end-.036,terrace.edge-terrace.back,.032,.043);
    box(railing,(terrace.back+terrace.edge)*.5,terrace.top+.222,terrace.end-.038,
      terrace.edge-terrace.back,.335,.014);
    flush();
  }

  function distantRidge(scene) {
    const landform=new T.PlaneGeometry(1,1,192,14);
    const pos=landform.attributes.position, uv=landform.attributes.uv, colors=[], tone=new T.Color();
    const gate=window.CAMPUS.buildings.find(item=>item.id==="north-gate");
    const direction=Math.PI-T.MathUtils.degToRad(gate.angle), cs=Math.cos(direction), sn=Math.sin(direction);
    const elevation=window.CampusModel.elevationAt, datum=elevation(gate.x,gate.y);
    for(let i=0;i<pos.count;i++) {
      const angle=uv.getX(i)*Math.PI*2, depth=uv.getY(i);
      const radius=(111+63*depth)*(1+2.75*T.MathUtils.smoothstep(Math.cos(angle),-.04,.78));
      const x=Math.sin(angle)*radius,z=-Math.cos(angle)*radius;
      const relief=(elevation(gate.x+cs*x+sn*z,gate.y-sn*x+cs*z)-datum)/1.86;
      const crest=1.7+Math.max(0,Math.min(10,relief))+.94*Math.sin(x*.12+z*.11);
      pos.setXYZ(i,x,-.41+depth*crest+.37*depth*Math.sin(x*.55+z*.39),z);
      tone.setHSL(.243+.036*Math.sin(x*.043),.21,.27+.07*Math.sin(x*.44+z*.13));
      colors.push(tone.r,tone.g,tone.b);
    }
    landform.setAttribute("color",new T.Float32BufferAttribute(colors,3));landform.computeVertexNormals();
    const hills=mesh(scene,"林荫路后的远山",landform,matte(0xffffff,{vertexColors:true}));
    hills.castShadow=false;

    // A distant angular silhouette. The planted ridge and lattice are visible
    // in both ground views. Their hidden base is outside the surveyed walk.
    const z=-370, unit=(photo.z-z)/photo.focal;
    const silhouette=new T.MeshBasicMaterial({map:sampleMaps().gateSkyline,transparent:true,
      depthWrite:false,toneMapped:false,fog:false});
    const skyline=new T.Mesh(new T.PlaneGeometry(70*unit,77*unit),silhouette);
    skyline.name="北门轴线远处的格构塔与树脊";
    skyline.position.set((473-photo.x)*unit,photo.eye+(photo.horizon-290.5)*unit,z);
    scene.add(skyline);
    return skyline;
  }

  function gateForecourtGround(scene,maps) {
    const section=new T.Group();
    section.name="北门近景地面与文思湖";
    const landform=new T.PlaneGeometry(286,312,106,116);
    landform.rotateX(-Math.PI/2);
    landform.translate(2,0,35);
    const {position,uv}=landform.attributes,colors=new Float32Array(position.count*3);
    const color=new T.Color(),soil=new T.Color(.57,.59,.43);
    for(let i=0;i<position.count;i++) {
      const x=position.getX(i),z=position.getZ(i),bank=ground.shoreDistance(x,z);
      position.setY(i,ground.terrain(x,z)-.085);
      uv.setXY(i,x/1.85,z/1.85);
      const shade=.5+.25*Math.sin(x*.39+z*.29)+.15*Math.cos(x*.53-z*.28);
      color.setRGB(.53+.19*shade,.71+.16*shade,.43+.18*shade);
      color.lerp(soil,(1-T.MathUtils.smoothstep(bank,.35,4.1))*.62).toArray(colors,i*3);
    }
    landform.setAttribute("color",new T.BufferAttribute(colors,3));
    landform.computeVertexNormals();
    const soilMesh=mesh(section,"校门两侧连续地形",landform,matte(0xb9c898,{map:maps.lawn,vertexColors:true}));
    soilMesh.castShadow=false;
    window.CampusGeometry.patch(section,"文思湖北岸远水",ground.shore,()=>ground.waterLevel,
      matte(0x42684d,{roughness:.52,metalness:.15,side:T.DoubleSide}));
    scene.add(section);
    return section;
  }

  function shadeAvenueFloor() {
    const canvas=document.createElement("canvas");
    canvas.width=896;canvas.height=1120;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/344,canvas.height/520);ctx.translate(201,361);
    const field=new T.CanvasTexture(canvas);
    function addTrees(trees) {
      // Extend the same shadow field when the inner avenue is built.
      for(const [x,z,,radius] of trees) {
        const r=radius*1.55;
        const gradient=ctx.createRadialGradient(x,z,0,x,z,r);
        gradient.addColorStop(0,"rgba(0,0,0,.71)");
        gradient.addColorStop(.22,"rgba(0,0,0,.48)");
        gradient.addColorStop(.65,"rgba(0,0,0,.20)");
        gradient.addColorStop(1,"rgba(0,0,0,0)");
        ctx.fillStyle=gradient;ctx.fillRect(x-r,z-r,r*2,r*2);
      }
      field.needsUpdate=true;
    }
    function apply(material) {
      const previous=material.onBeforeCompile, originalKey=material.customProgramCacheKey();
      material.onBeforeCompile=shader=>{
        previous.call(material,shader);
        shader.uniforms.avenueShade={value:field};
        shader.vertexShader="varying vec2 avenueUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\navenueUV=vec2((position.x+201.)/344.,1.-(position.z+361.)/520.);");
        shader.fragmentShader="varying vec2 avenueUV; uniform sampler2D avenueShade;\n"+
          shader.fragmentShader.replace("#include <aomap_fragment>",`#include <aomap_fragment>
            float canopy=texture2D(avenueShade,avenueUV).r;
            reflectedLight.indirectDiffuse*=mix(.26,1.,canopy);
            reflectedLight.directDiffuse*=mix(.72,1.,canopy);`);
      };
      material.customProgramCacheKey=()=>originalKey+"-avenue-floor";
    }
    return {addTrees,apply};
  }

  function addAvenueDivider(scene) {
    const group=new T.Group();group.name="大学路中心隔离栏";scene.add(group);
    const batch=window.CampusGeometry.batch(group);
    const enamel=matte(0xc5c8c2,{roughness:.67,metalness:.18});
    const foot=matte(0x4e5351,{roughness:.90}),cap=new T.SphereGeometry(1,8,6);
    for(const [start,end] of ground.medianRuns){
      const bays=Math.ceil((start-end)/1.64);
      const spot=(t,h)=>{const z=T.MathUtils.lerp(start,end,t/bays);return [ground.streetCenter(z),ground.grade(z)+h,z];};
      for(let i=0;i<=bays;i++){
        const [x,y,z]=spot(i,0);
        batch.box(foot,x,y+.034,z,.174,.068,.212);
        batch.rod(enamel,spot(i,.04),spot(i,.53),.026);
        batch.put(cap,enamel,[x,y+.544,z],[.032,.030,.032]);
        if(i===bays)break;
        for(const h of [.094,.463])batch.rod(enamel,spot(i,h),spot(i+1,h),.014);
        for(let j=1;j<10;j++){
          const [px,py,pz]=spot(i+j/10,.279);
          batch.box(enamel,px,py,pz,.014,.364,.015);
        }
      }
    }
    batch.flush();
    for(const m of group.children)m.name=m.material===foot?"大学路隔离栏底座":
      m.geometry===cap?"隔离栏柱帽":m.geometry.type==="BoxGeometry"?"大学路中心栏竖片":"大学路中心栏横杆";
  }

  function addInnerGateWalk(scene,asphalt,samples) {
    const e=ground.entryWalk, {strips}=window.CampusGeometry;
    const group=new T.Group();group.name="北门内绿岛步道";scene.add(group);
    const turf=finish(matte(0xd5d9ad,{map:samples.foreLawn,roughness:1}),"gate-island-grass",`
      float cover=grainField(gateP.xz*1.34),blade=grainField(gateP.xz*vec2(73.,105.));
      vec3 grassTone=mix(vec3(dot(diffuseColor.rgb,vec3(.24,.62,.14))),diffuseColor.rgb,.66);
      diffuseColor.rgb=grassTone*mix(vec3(.48,.56,.45),vec3(.90,.82,.75),cover)*(.88+.22*blade);`,null,
      {uv:"position.xz/vec2(2.13,1.87)"});
    const stone=matte(0x96958b,{roughness:.96,side:T.DoubleSide});
    stone.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 lipUV; varying vec3 lipP;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nlipUV=uv;lipP=position;");
      s.fragmentShader="varying vec2 lipUV; varying vec3 lipP;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float line=abs(fract(lipUV.y+.5)-.5);
        float grain=fract(sin(dot(floor((lipP.xz+lipP.y)*158.),vec2(21.1,53.7)))*4375.1);
        float near=1.-smoothstep(.35,1.05,max(fwidth(lipP.x),fwidth(lipP.z))*158.);
        diffuseColor.rgb*=(.74+.26*smoothstep(.003,.011+fwidth(lipUV.y)*.45,line))*(1.+(grain-.5)*.20*near);`);
    };
    const grade=ground.grade,center=ground.streetCenter;
    const seq=(a,b,n)=>Array.from({length:n+1},(_,i)=>T.MathUtils.lerp(a,b,i/n));
    const lanes=[],grass=[],kerbs=[],outerEdges=[];
    // The last row follows Yunlin Road's oblique mouth. Both edges use its exact vertices.
    const lip=offset=>ground.yunlin.point(offset,ground.yunlin.crossEnd)[1];
    function approachRows(a,b,left,right,toLip=false){
      const offsets=[left,right],ends=offsets.map(f=>toLip?lip(f(e.farZ)):b);
      const correction=offsets.map((f,i)=>toLip?f(e.farZ)-f(ends[i]):0);
      const steps=Math.ceil(Math.max(...ends.map(z=>Math.abs(z-a)))*2);
      return seq(0,1,steps).map(t=>offsets.map((f,i)=>{
        const z=T.MathUtils.lerp(a,ends[i],t);
        const x=center(z)+f(z)+correction[i]*T.MathUtils.smoothstep(t,.6,1);
        return [x,grade(z),z];
      }));
    }
    for(const side of [-1,1]){
      function laneRows(a,b,inner,outer,toLip=false){
        const [left,right]=side<0?[outer,inner]:[inner,outer];
        return approachRows(a,b,z=>side*left(z),z=>side*right(z),toLip);
      }
      const inside=z=>e.road(z),outside=z=>e.outer(side,z);
      lanes.push(laneRows(e.start,e.shoulder,inside,outside));
      // Sample the oblique end across the width, including the change in bearing
      // on the east. Each strip ends at the same offset as the grey corner.
      const edge=f=>z=>T.MathUtils.lerp(inside(z),outside(z),f);
      for(let i=0;i<10;i++)lanes.push(laneRows(e.shoulder,e.farZ,edge(i/10),edge((i+1)/10),true));
      for(const [a,b] of e.edgeRuns(side)){
        const rows=laneRows(a,b,outside,z=>outside(z)+.095,b===e.ends[side].outside);
        outerEdges.push(rows);
      }
      // Trace both semicircles and the straight sides together. The kerb wraps
      // around the nose at constant thickness even where the avenue is bending.
      const front=-31, back=e.tip(side)+e.cap, halfPi=Math.PI/2;
      const lengthStations=seq(front,back,30);
      const wingRows=inset=>[...seq(front,e.nose(side,inset),42),...e.wings[side].slice(1).map(row=>row[0])].sort((a,b)=>a-b);
      function rim(inset,lift){
        const r=e.radius(side)-inset,d=e.cap-inset;
        const ring=[];
        function point(z,dx){ring.push([e.mid(side,z)+dx,grade(z)+lift,z]);}
        const leading=wingRows(inset);
        for(const z of leading)point(z,-Math.max(0,e.half(side,z,inset)));
        for(const z of leading.slice(0,-1).reverse())point(z,Math.max(0,e.half(side,z,inset)));
        for(const z of lengthStations.slice(1))point(z,r);
        for(const a of seq(halfPi,3*halfPi,20).slice(1))point(back+d*Math.cos(a),r*Math.sin(a));
        for(const z of lengthStations.slice().reverse().slice(1))point(z,-r);
        return ring;
      }
      const foot=rim(0,0),shoulder=rim(0,e.turfLift-.013),lip=rim(.013,e.turfLift);
      const soilEdge=rim(e.kerb,e.turfLift);
      for(const [a,b] of [[foot,shoulder],[shoulder,lip],[lip,soilEdge]])kerbs.push(a.map((p,i)=>[p,b[i]]));
      const arc=seq(0,halfPi,10);
      const levels=[...wingRows(e.kerb).reverse(),...lengthStations.slice(1),
        ...arc.slice(1).map(a=>back-(e.cap-e.kerb)*Math.sin(a))];
      grass.push(levels.map(z=>{
        const half=Math.max(0,e.half(side,z,e.kerb)),x=e.mid(side,z),y=grade(z)+e.turfLift;
        return [[x-half,y,z],[x+half,y,z]];
      }));
    }
    const roads=[approachRows(e.start,e.shoulder,z=>-e.road(z),z=>e.road(z)),
      approachRows(e.shoulder,e.farZ,z=>-e.road(z),()=>0,true),
      approachRows(e.shoulder,e.farZ,()=>0,z=>e.road(z),true)];
    strips(group,"门内大学路车行面",asphalt,roads,1.72);
    strips(group,"门廊后灰色步道",asphalt,lanes,1.72);
    strips(group,"门内分隔绿岛草面",turf,grass,1.9);
    strips(group,"门内绿岛花岗岩侧石",stone,kerbs,.65);
    strips(group,"门内步道外侧收边",stone,outerEdges,.65);
    return turf;
  }

  function addGateSightline(scene, asphalt, lawn, line, samples) {
    const view = new T.Group();
    view.name = "北门门洞内的大学路远景";
    scene.add(view);
    const e=ground.entryWalk;
    const rows = [-18, -23, -30, -39, -45, e.shoulder, -54, e.farZ, -65, -84, -107, -135, -167, -204, -248, -288, -324, -343];
    function ribbon(name, material, edges, offset,stations=rows) {
      const positions = [], uv = [], indices = [];
      for (const [i,z] of stations.entries()) {
        const center = ground.streetCenter(z), half = ground.halfRoad(z);
        for (const x of edges(center,half,z)) {
          positions.push(x,ground.grade(z)+offset,z);
          uv.push(x*.46,z*.46);
        }
        if (i) {
          const n = i*2;
          indices.push(n-2,n-1,n,n-1,n+1,n);
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      mesh(view,name,geometry,material).castShadow=false;
    }
    ribbon("门内大学路铺面",asphalt,(x,w)=>[x-w-2.45,x+w+2.45],-.046,rows.filter(z=>z<=e.shoulder));
    ribbon("门内左侧绿带",lawn,(x,w,z)=>[x-w-13,x-(e.contains(z)?e.outer(-1,z):w)],-.017);
    ribbon("门内右侧绿带",lawn,(x,w,z)=>[x+(e.contains(z)?e.outer(1,z):w),x+w+13],-.017);
    for (const side of [-1,1]) {
      ribbon("路缘漆线",line,(x,w)=>[x+side*(w-.45)-.041,x+side*(w-.45)+.041],-.018,rows.filter(z=>z<=e.farZ));
    }

    const stations=[-56,-72,-80,-92,-107,-130,-158,-190,-219,-250,-284,-318];
    const card=new T.PlaneGeometry(1,1), perTree=8;
    const stems=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,6),matte(0x78664f),stations.length*2);
    stems.name="门翼之间的行道树干";stems.receiveShadow=true;
    const transform = new T.Object3D(), color = new T.Color(), random = scenery.makeRandom(17198);
    let stem=0;
    for (const side of [-1,1]) {
      const sunlit=side>0;
      const foliage=new T.MeshBasicMaterial({map:sunlit?samples.gateSunCrown:samples.gateShadeCrown,
        alphaTest:.36,side:T.DoubleSide});
      const crowns=new T.InstancedMesh(card,foliage,stations.length*perTree);
      crowns.name="门翼之间的行道树冠";
      let index=0;
      for (const station of stations) {
        const z=station+(random()-.5)*1.1;
        const x=ground.streetCenter(z)+side*(ground.halfRoad(z)+1.99);
        const base=ground.grade(z),height=ground.gateTreeHeight(side,z)*(.96+.08*random());
        const radius=(sunlit?3.12:2.64)*(.9+.19*random());
        transform.position.set(x,base+height*.29,z);
        transform.rotation.set(0,0,side*.045);
        transform.scale.set(height*.018,height*.58,height*.018);
        transform.updateMatrix();stems.setMatrixAt(stem++,transform.matrix);
        for (let j=0;j<perTree;j++) {
          const angle=j*2.39996+random()*.29;
          const spread=j<5?.62:.31,level=j<5?.63:.82;
          transform.position.set(x+Math.cos(angle)*radius*spread,base+height*(level+.06*random()),
            z+Math.sin(angle)*radius*spread);
          transform.rotation.set((random()-.5)*.33,(random()-.5)*1.4,(random()-.5)*.65);
          transform.scale.set(radius*(1.04+.34*random()),height*(.39+.09*random()),1);
          transform.updateMatrix();
          const shade=(j<5?1.00:1.27)+.19*random();
          crowns.setMatrixAt(index,transform.matrix);
          crowns.setColorAt(index++,color.setRGB(shade,sunlit?shade:shade*1.03,shade*.93));
        }
      }
      view.add(crowns);
    }
    view.add(stems);
    const facade = matte(0xc0c8c1,{fog:false}), recess = matte(0x879a96,{fog:false});
    const x=-48,z=-350,y=ground.grade(z);
    block(view,"大学路尽端的白楼轮廓",facade,x,y+3.6,z,15.2,7.2,5.4).castShadow=false;
    block(view,"白楼中部高窗",recess,x,y+4.8,z+2.72,1.76,3.48,.07).castShadow=false;
    for (const offset of [-5.5,-3.6,3.6,5.5]) {
      for (const height of [2.2,4.0,5.8]) {
        block(view,"白楼横窗",recess,x+offset,y+height,z+2.72,1.10,.79,.07).castShadow=false;
      }
    }
    return view;
  }

  function createScene(maps,environment,requestRender,renderer,camera) {
    for(const key of Object.keys(scans)) scans[key].value=maps[key];
    scansReady.value=1;
    const scene=new T.Scene();scene.name="北大门广场";
    scene.background=new T.Color(0xb9dfea);
    scene.environment=environment;
    scene.fog=new T.FogExp2(0xc8dbd8,.0062);
    const gate=model();scene.add(gate);
    const land=scenery;
    const samples=sampleMaps();
    land.addSky(scene,maps.sky,true,samples.sky).scale.setScalar(2);
    scene.add(new T.HemisphereLight(0xe3efff,0xb0a994,.94));
    const sun=new T.DirectionalLight(0xfff0d4,1.46);
    sun.position.set(-10,43,26);sun.target.position.set(0,.5,-7);
    sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-27,right:27,top:26,bottom:-26,near:1,far:110});
    sun.shadow.normalBias=.014;sun.shadow.bias=-.00015;
    scene.add(sun,sun.target);
    const lawn=matte(0xa6b586,{map:maps.lawn,bumpMap:maps.lawn,bumpScale:.033});
    const asphalt=finish(matte(0xc8cdd0,{map:samples.road,normalMap:samples.roadNormal,
      normalScale:new T.Vector2(.31,.31),roughness:.57,envMapIntensity:.36}),"north-asphalt",`
      float grit=fract(sin(dot(floor(gateP.xz*184.),vec2(12.91,78.21)))*4375.56);
      float track=grainField(gateP.xz*vec2(.91,.12));
      float aggregate=grainField(gateP.xz*vec2(3.6,.50));
      diffuseColor.rgb*=.70+.10*grit+.47*track+.15*aggregate;
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,1.12,.91),smoothstep(.40,.83,track));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.89,.91),smoothstep(20.,40.,gateP.z));
      float surfaceLift=.00023*grit;`,null,{uv:"position.xz/1.72",
        ambient:"gateP",bump:true});
    const line=matte(0xc4c9ba),street=window.CampusNorthGateStreet;
    const forecourtGround=gateForecourtGround(scene,maps);
    shopLanding(scene);
    const parkedCycles=streetCycles(scene);
    const islandTurf=finish(new T.MeshLambertMaterial({map:samples.foreLawn,color:0x9b9067}),"north-front-lawn",`
      float clump=grainField(gateP.xz*4.1);
      float blade=grainField(gateP.xz*vec2(131.,57.));
      diffuseColor.rgb*=.78+.32*clump+.12*blade;`,null,{uv:"position.xz/vec2(2.04,1.87)"});
    const outside=street.build(scene,maps,{asphalt,pavingStone:platformPaving(),islandTurf});
    const entryTurf=addInnerGateWalk(scene,asphalt,samples);
    addAvenueDivider(scene);
    const skyline=distantRidge(scene);
    const gateSightline=addGateSightline(scene,asphalt,lawn,line,samples);
    const trees=[[12.05,-8.2,10.9,4.28],[17.5,-13.1,6.0,3.2],[15.4,-20,5.8,3.3],
      [-17,-18.7,4.1,2.9],[-19,-32,5.1,3.4],[17,4,7.1,3.3],...outside.trees,
      [13.9,-23,3.0,2.0],[16.8,-22,2.1,1.6],[20.2,-24,2.8,2.2],
      [-15.5,-29,2.2,1.5],[-20,-26,1.8,1.4],[-23,-32,2.3,2.1]];
    const rng=T.MathUtils.seededRandom;
    rng(2381);
    for(let j=0;j<12;j++) {
      const side=j<8?-1:1, index=j%8;
      const x=side*(13.9+index*1.44),z=-33.5+Math.sin(j*2.9)*2.8;
      const height=5.1+rng()*1.64,radius=1.05+rng()*.35;
      if(ground.pathDistance(x,z)>1.52)trees.push([x,z,height,radius,"spire"]);
    }
    const shade=shadeAvenueFloor();
    [asphalt,lawn,line,entryTurf].forEach(shade.apply);
    const nearTrees=[...trees,...ground.entryWalk.trees];
    shade.addTrees(nearTrees);
    const treeGround=(x,z)=>z< -18?ground.walkHeight(x,z):street.treeGround(x,z,ground.terrain(x,z));
    const groundTrees=land.plantAvenue(scene,nearTrees,maps.bark,samples,treeGround);
    let step=groundTrees.next();
    while(!step.done)step=groundTrees.next();
    const trunks=step.value.trunks,treeDetails=[step.value.updateDetail];
    const fixtures=[...outside.fixtures,...parkedCycles,...clippedTrees.map(([x,z])=>[x,z,.32])];
    let inside, approachJob, stagedRoute;
    function* buildApproach() {
      const group=stagedRoute=new T.Group();
      group.name="北门沿线";
      const planted=new Set(trees),planned=trees.slice();
      const route=yield* window.CampusNorthApproach.build(group,maps,samples,asphalt,lawn,planned);
      // The landscape removes unsuitable candidates before adding the outer tree row.
      const added=planned.filter(tree=>!planted.has(tree));
      shade.apply(route.footway);
      yield;
      const planting=yield* land.plantAvenue(group,added,maps.bark,samples,treeGround);
      yield "正在准备北门沿线材质";
      yield* land.attachInBatches({group,scene,renderer,camera,requestRender,nextFrame:"正在绘制北门沿线"});
      // Keep the same scene hierarchy for the walk and camera tools.
      scene.add(...group.children.slice());
      group.removeFromParent();
      gateSightline.removeFromParent();
      forecourtGround.removeFromParent();
      for(const surface of forecourtGround.children) {
        surface.geometry.dispose();
        surface.material.dispose();
      }
      stagedRoute=null;
      shade.addTrees([...added,...route.shrubShadows]);
      trunks.push(...planting.trunks);
      treeDetails.push(planting.updateDetail);
      fixtures.push(...route.fixtures);
      inside=route;
      requestRender();
    }

    function advanceApproach(streaming) {
      if(inside)return {done:true};
      if(stagedRoute)stagedRoute.visible=true;
      approachJob ??= buildApproach();
      return approachJob.next(streaming);
    }

    function pauseApproach() {
      if(stagedRoute)stagedRoute.visible=false;
    }

    function prepareApproach() {
      while(!advanceApproach(false).done) {}
      return inside;
    }
    const facadeLimit=window.CampusNingju.shopDoorX;
    function canWalk(x,z) {
      if(z>=-18){
        if(!street.canWalk(x,z) || window.CampusNorthGateFrontages.blocks(x,z))return false;
      }else if(inside ? !window.CampusNorthApproach.canWalk(x,z) :
        ground.entryWalk.surface(x,z)===null || ground.medianBlocks(x,z))return false;
      if(street.blocksTraffic(x,z)) return false;
      if(Math.abs(x-stone.x)<stone.width/2+.16 && z>-.55 && z<stone.front+.16) return false;
      const terrace=shopTerrace;
      if(z>=terrace.stepsEnd-.035 && z<=terrace.end && Math.abs(x-terrace.edge)<.27) return false;
      if(x<terrace.edge && x>facadeLimit && Math.min(Math.abs(z-terrace.start),Math.abs(z-terrace.end))<.27) return false;
      if(gate.userData.walls.some(polygon=>polygon.every(([a,b],i)=>{
        const [c,d]=polygon[(i+1)%polygon.length];
        return (c-a)*(z-b)-(d-b)*(x-a)<.13*Math.hypot(c-a,d-b);
      }))) return false;
      return !trunks.some(([tx,tz,r])=>(x-tx)**2+(z-tz)**2<r*r) &&
        !fixtures.some(([tx,tz,r])=>(x-tx)**2+(z-tz)**2<r*r);
    }
    let shadowX=0,shadowZ=-7;
    function followSun(renderer,camera) {
      const p=camera.position;
      outside.updateFrontage(p.x,p.z);
      skyline.material.opacity=T.MathUtils.smoothstep(p.z,-75,-22);
      skyline.visible=skyline.material.opacity>0;
      const {smoothWalk,softwareWalk}=camera.userData;
      for(const update of treeDetails)update(p.x,p.z,smoothWalk,softwareWalk);
      // Stay at one shadow resolution while crossing Yunlin in either direction.
      const farThreshold=sun.shadow.mapSize.x===1024?-85:-95;
      const size=smoothWalk && p.z<farThreshold?1024:2048;
      if(sun.shadow.mapSize.x!==size) {
        sun.shadow.map?.dispose();sun.shadow.map=null;
        sun.shadow.mapSize.set(size,size);
        renderer.shadowMap.needsUpdate=true;
      }
      const byStone=p.z> -22 && p.z<15, x=byStone?0:Math.round(p.x/8)*8, z=byStone?-7:Math.round((p.z-3)/9)*9;
      if(x===shadowX && z===shadowZ) return;
      shadowX=x;shadowZ=z;
      sun.position.set(x-10,43,z+33);sun.target.position.set(x,.5,z);
      renderer.shadowMap.needsUpdate=true;
    }
    return {scene,canWalk,followSun,prepareApproach,advanceApproach,pauseApproach,get approachReady(){return Boolean(inside);},
      attachPlaza:plaza=>prepareApproach().attachPlaza(plaza),
      updateWater:seconds=>inside?.updateWater(seconds)};
  }

  window.CampusNorthGate = { model, createScene, walkHeight, photo, materialsReady, refineMaterials,
    loadAvenueSamples, loadYifuSamples, surfaceMaps:sampleMaps };
})();
