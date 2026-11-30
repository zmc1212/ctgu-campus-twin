(() => {
  const T = window.THREE;
  // Local +Z faces the photographer. Survey coordinates use a 1024 × 682
  // reference frame of the 4096px original. Distances in depth are estimates.
  const photo = { focal:715, horizon:347, x:512, eye:1.87, z:9.55 };
  const stone = { x:-.032, width:5.4, height:1.16, base:.405, front:.37 };
  const treads = [
    { half:4.42, front:3.36, bow:.91, top:.086 },
    { half:3.88, front:2.91, bow:.75, top:.174 },
    { half:3.51, front:2.37, bow:.70, top:.262 },
  ];
  const bed = { half:3.78, back:-1.62, front:1.44 };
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
        "#include <color_fragment>", "#include <color_fragment>\n"+fragment);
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
      map.encoding = ["height","roadNormal","markerNormal","wensiDeckNormal"].includes(name) ? T.LinearEncoding : T.sRGBEncoding;
      map.anisotropy = 8;
      if (["flags","risers","tread","turf","rockSide","road","gymGranite","gymCladding","hallRoof","bridgeRubble","bridgeCap","bridgeGranite","markerGrain","scienceFlowers","scienceHedge"].includes(name)) map.wrapS = map.wrapT = T.MirroredRepeatWrapping;
      if (["road","roadNormal","wensiDeck","wensiDeckNormal"].includes(name)) map.wrapS=map.wrapT=T.RepeatWrapping;
  });
  const materialsReady = samples.load(window.CampusGatePreview);
  const sampleMaps = () => samples.maps;

  let refinement;
  function refineLighting() {
    const layers=window.bakeCampusGateVisibility(template);
    return new Promise(resolve=>{
      function schedule() {
        if(window.requestIdleCallback)window.requestIdleCallback(advance,{timeout:120});
        else requestAnimationFrame(()=>setTimeout(advance,0));
      }
      function advance(deadline) {
        const end=performance.now()+Math.min(deadline?.timeRemaining()??6,6);
        let layer;
        do { layer=layers.next(); } while(!layer.done && performance.now()<end);
        if(layer.done) {
          ambientAtlas.value.dispose();
          ambientAtlas.value=layer.value;
          resolve();
        } else schedule();
      }
      schedule();
    });
  }

  function refineMaterials() {
    return refinement ??= Promise.all([
      window.loadCampusAsset("data/north-gate-reference.js?v=2489d75a")
        .then(() => samples.load(window.CampusGateSamples)),
      refineLighting(),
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
    // The original photograph resolves a rectangular joint every six fine courses.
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
      float surfaceLift=.00078*groove*(1.-n.y)-.0018*joint+.00039*pit;`,
      null,{ambient:architectural?"gateP":null,bump:true});
  }

  function paving(dark=false) {
    const maps=sampleMaps();
    const material=matte(dark?0xe0e1e0:0xfbfcff,{
      map:dark?maps.risers:maps.flags,roughness:dark?.49:.73,
    });
    return finish(material,dark?"north-riser-finish":"north-flagstone-finish",`
      vec2 p=gateP.xz;
      float grain=grainField((abs(gateN.y)>.72?p:gateP.xy)*128.);
      float worn=grainField(p*vec2(.97,2.6));
      diffuseColor.rgb*=(.966+.071*grain)*(.94+.11*worn);
      float surfaceLift=.00055*grain;`,null,{
        uv:dark?"vec2(position.x/5.60+.50+position.z*.06,position.y/.087)"
               :"vec2(position.x/5.10+.50,1.-(position.z-4.18)/1.27)",
        ambient:"gateP",bump:true
      });
  }

  function grassMaterial() {
    const turf=sampleMaps().turf;
    return finish(matte(0xd3ceaa,{map:turf,roughness:.98,envMapIntensity:.08}),"north-island-turf",`
      vec2 p=gateP.xz;
      float variation=grainField(p*1.26)*.56+grainField(p*3.7)*.44;
      vec3 shoots=texture2D(gateScan,p/.83).rgb;
      float cover=smoothstep(.26,.72,variation);
      vec3 grass=mix(vec3(.088,.198,.023),vec3(.275,.269,.052),cover*.81);
      float fibers=clamp(.56+.97*dot(shoots,vec3(.28,.58,.14)),.61,1.33);
      diffuseColor.rgb=mix(diffuseColor.rgb,grass,.78)*mix(1.,fibers,scanReady)*(.89+.23*cover);`,
      "lawn",{uv:"vec2(position.x/1.82+position.z*.31,position.z/1.36)",ambient:"gateP"});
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
    const depth=.015;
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
          for(const [t,d,light] of [[0,0,.89],[.27,.16,.74],[.82,.72,.58],[1,1,.68]]) {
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
    const footing=matte(0x959e9e,{roughness:.71});
    for (const x of [-1.72,0,1.71]) {
      const plate=block(rock,"石前浅灰压块",footing,x,.014,.411,.67,.034,.17);
      plate.rotation.x=.026;
    }
  }

  function walkHeight(x,z) {
    if(z< -18) return ground.walkHeight(x,z);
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
      const half=T.MathUtils.lerp(broad,step.half,T.MathUtils.clamp((z-1.5)/(step.front+step.bow-1.5),0,1));
      if(Math.abs(x)<=half && z>=-2.0 && z<=step.front+step.bow*(x/step.half)**2) return step.top;
    }
    return window.CampusNorthGateStreet.floor(x,z);
  }

  function steps(group) {
    const flags=paving(),riser=paving(true), radius=.006;
    for(const [i,step] of treads.entries()) {
      const broad=Math.max(step.half,bed.half+.17);
      const outline=[point(-broad,-1.5),point(-broad,2),point(broad,2),point(broad,-1.5)];
      for(let j=0;j<=112;j++) {
        const t=1-j/56;
        outline.push(point(t*step.half,-(step.front+step.bow*t*t)));
      }
      const base=i?treads[i-1].top:0;
      const g=new T.ExtrudeGeometry(new T.Shape(outline),{depth:step.top-base-radius*2,
        bevelEnabled:true,bevelSegments:5,bevelSize:radius,bevelThickness:radius});
      g.rotateX(-Math.PI/2);g.translate(0,base+radius,0);
      let cap=flags;
      if(i<2) {
        const side=step.bow/(step.half*step.half);
        cap=finish(matte(0xf4f5f3,{map:sampleMaps().tread,roughness:.46,envMapIntensity:.48}),
          "north-honed-tread-"+i,"",null,{ambient:"gateP",
            uv:`vec2(position.x/5.60+.50,(position.z-${step.front}-${side}*position.x*position.x)/.49+1.)`});
      }
      mesh(group,"北门弧形踏步"+(i+1),smoothSeams(g),[cap,riser]);
    }
    const curb=finish(matte(0xafb6b2,{roughness:.66}),"north-curb",`
      vec2 p=vec2(gateP.x+gateP.z,gateP.y);
      float line=1.-smoothstep(.002,.009+fwidth(p.x),abs(fract(p.x/.61+.5)-.5));
      diffuseColor.rgb*=.92+.18*grainField(p*27.)-.32*line;`);
    const curbShape=new T.Shape([point(-bed.half,-bed.front),point(-bed.half,-bed.back),
      point(bed.half,-bed.back),point(bed.half,-bed.front)]);
    const edging=new T.ExtrudeGeometry(curbShape,{depth:.135,bevelSize:.008,bevelThickness:.006,bevelSegments:4});
    edging.rotateX(-Math.PI/2);edging.translate(0,.261,0);mesh(group,"种植池石边",smoothSeams(edging),curb);
    const turf=new T.PlaneGeometry(bed.half*2-.10,bed.front-bed.back-.10);
    turf.rotateX(-Math.PI/2);turf.translate(0,stone.base,(bed.front+bed.back)/2);
    mesh(group,"校名石草台",turf,grassMaterial());
    const tips=[], tones=[], indices=[], shade=new T.Color();
    const greens=[0x869147,0x849745,0x92964b,0x999848,0x839046,0xa3a354];
    const rng=T.MathUtils.seededRandom;
    rng(38495);
    for(let i=0;i<3350;i++) {
      const x=(rng()-.5)*(bed.half*2-.14), z=bed.back+.07+rng()*(bed.front-bed.back-.14);
      if(Math.abs(x-stone.x)<stone.width*.49 && Math.abs(z)<.30) continue;
      shade.setHex(greens[Math.floor(rng()*greens.length)]);
      for(let j=0;j<4;j++) {
        const a=rng()*Math.PI*2, dx=Math.cos(a), dz=Math.sin(a), w=.0016+rng()*.0017;
        const h=.009+rng()*.016, y=stone.base-.002, k=tips.length/3;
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
    const limestone=panelMaterial(0xd2b789), light=panelMaterial(0xe2c9a2), warm=panelMaterial(0xd0ac76);
    const cutFace=panelMaterial(0xd3bab0), portico=panelMaterial(0xe3c6a4), lowWall=panelMaterial(0xe7ceb0);
    const soffit=panelMaterial(0xbba27c), reveal=panelMaterial(0xffebc4);
    const leftReturn=panelMaterial(0xe3c69c), rightReturn=panelMaterial(0xe4bd83), jamb=panelMaterial(0xc29c69);
    reveal.emissive.setHex(0x96805c);reveal.emissiveIntensity=.16;
    const occupied=[];
    const project=(u,z)=>(u-photo.x)*(photo.z-z)/photo.focal;
    const height=(v,z)=>v==null?0:photo.eye+(photo.horizon-v)*(photo.z-z)/photo.focal;
    // The low walls run back towards campus. Solve the photo ray against their
    // vertical planes, so both their real width and their receding bases agree.
    function rakedWall(name,points,anchors,thickness,material,foot) {
      const [[u0,z0],[u1,z1]]=anchors.sort((a,b)=>a[0]-b[0]);
      const origin=new T.Vector3(project(u0,z0),0,z0);
      const along=new T.Vector3(project(u1,z1)-origin.x,0,z1-z0).normalize();
      const normal=new T.Vector3(-along.z,0,along.x);
      const transform=new T.Matrix4().makeBasis(along,new T.Vector3(0,1,0),normal).setPosition(origin);
      const metric=u=>{const k=(u-photo.x)/photo.focal;return (k*(photo.z-z0)-origin.x)/(along.x+k*along.z);};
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
      [-16.5,318,374,284,392,light],[-15.3,311,355,297,379,limestone],[-14.2,303,344,311,365,warm]]],
      [1,[[-16.5,734,630,286,648,warm],[-15.3,735,636,285,662,limestone],[-14.2,737,647,284,679,cutFace]]]]) {
      const name=side<0?"东翼":"西翼", opening=-side;
      for(const [i,[z,outer,top,v,foot,mat]] of blades.entries()) {
        const baseX=project(outer,z), end=point(project(foot,z),0);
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
        anchors.map(([u,z])=>[reflect(u),z]),d,material,foot.map(reflect));
      const low=[[123,null],[123,374],[224,342],[224,null]];
      for(const x of [211,200,189,178,166])
        low.push([x+4.1,null],[x+4.1,371+(207-x)*.21],[x,371.5+(207-x)*.21],[x,null]);
      wall(" · 外侧斜墙",low,[[123,side<0?-10.7:-9.25],[224,-15.15]],.44,lowWall,[123,224]);
      wall(" · 折面门廊",[[218,null],[218,330],[225,318.5],[266,320],[283,330],[304,331],
        [304,345],[255,345],[255,null]],[[218,-14.16],[304,-15.34]],1.87,portico,[218,255]);
      const inner=[[249,null],[249,345],[307,345],[307,null]];
      for(const x of [299,292,285,278,266,260]) inner.push([x+2.8,null],[x+2.8,360],[x,360],[x,null]);
      wall(" · 廊下石墙",inner,[[249,-16.25],[307,-19.35]],.86,soffit,[249,307]);
    }
    return occupied;
  }

  function model() {
    if(!template) {
      template=new T.Group();template.name="北大门 · 峡尽天开";
      steps(template);inscription(template);
      template.userData.walls=wingGeometry(template);
      template.traverse(part=>{part.userData.landmark="north-gate";});
    }
    return template.clone(true);
  }

  function groundStrip(group,name,material,x1,x2,z1,z2,y=0,tile=2) {
    const g=new T.PlaneGeometry(x2-x1,z2-z1);
    g.rotateX(-Math.PI/2);g.translate((x1+x2)/2,y,(z1+z2)/2);
    const pos=g.attributes.position, uv=g.attributes.uv;
    for(let i=0;i<pos.count;i++) uv.setXY(i,pos.getX(i)/tile,pos.getZ(i)/tile);
    const slab=mesh(group,name,g,material);slab.castShadow=false;return slab;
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

  function streetFront(scene) {
    const brick=panelMaterial(0xc49c84,false), offwhite=matte(0xe8ded2);
    const shadeBrick=brick.onBeforeCompile;
    brick.onBeforeCompile=shader=>{
      shadeBrick.call(brick,shader);
      shader.vertexShader=shader.vertexShader.replace("gateP=position;",`
        #ifdef USE_INSTANCING
          gateP=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          gateP=position;
        #endif
      `);
    };
    const frontage=new T.Group();frontage.name="北门邻街商铺与遮阳篷";scene.add(frontage);
    const {box,flush}=window.CampusGeometry.batch(frontage);
    const boards=[0xc07a63,0x98625c,0xd2a489,0xab7475,0xb08965].map(c=>matte(c));
    const glass=matte(0x686e66,{roughness:.15,metalness:.53,envMapIntensity:.95});
    const rail=matte(0x756e60,{roughness:.49,metalness:.32});
    const trim=matte(0xb2aea2), shade=matte(0x645345), pale=matte(0xdacfba);
    const awning=[0xcbbca6,0xa24c46].map(color=>matte(color,{side:T.DoubleSide}));
    const cloth=[[],[]];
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
    // The street frontage is cropped by the left edge of the selected photo.
    // Deep window openings and the ground-floor shop fronts remain visible on turning.
    const facade=-12.15;
    box(brick,facade-2.91,4.18,-5.4,4.70,8.36,12.2);
    for(let level=0;level<4;level++) {
      const y=1.05+level*2.04;
      box(offwhite,facade-.12,y+.97,-5.4,.97,.14,12.45);
      box(shade,facade+.22,y+.86,-5.4,.18,.055,12.36);
      for(let j=0;j<6;j++) {
        const z=-10.45+j*2.03;
        box(shade,facade-.46,y,z,.23,1.49,1.84);
        box(glass,facade-.33,y+.03,z,.03,1.25,1.62);
        box(trim,facade-.30,y+.03,z,.038,1.25,.035);
        box(pale,facade-.20,y-.61,z,.42,.068,1.80);
        box(brick,facade-.24,y,z-.98,.65,2.03,.13);
        if(j%2===0)box(offwhite,facade+.14,y,z-.97,.19,2.05,.16);
        if(level>0) {
          if(j<3)box(boards[level],facade+.12,y-.69,z,.21,.56,1.99);
          else {
            box(brick,facade+.11,y-.78,z,.18,.33,2.03);
            for(const off of [-.78,0,.78])box(rail,facade+.13,y-.44,z+off,.029,.37,.029);
            for(const dy of [-.51,-.29])box(rail,facade+.13,y+dy,z,.038,.034,2.03);
          }
          for(let k=0;k<3;k++)box(trim,facade-.18,y+.45+k*.083,z,.13,.024,1.72);
        } else {
          for(let k=0;k<6;k++) {
            const left=k/6,right=(k+1)/6;
            const a=z-1.01+left*2.01,b=z-1.01+right*2.01;
            const fold=t=>.074*(1-Math.abs(t-.5)*2);
            const front=facade+1.02,back=facade+.018;
            const c=y+.134+fold(left),d=y+.134+fold(right),v=cloth[k%2];
            v.push(back,y+.306,a,back,y+.306,b,front,c,a,front,c,a,back,y+.306,b,front,d,b,
              front,c,a,front,d,b,front,c-.068,a,front,c-.068,a,front,d,b,front,d-.068,b);
          }
        }
      }
    }
    for(let i=0;i<cloth.length;i++) {
      const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(cloth[i],3));
      g.computeVertexNormals();mesh(frontage,"临街红白条纹遮阳篷",g,awning[i]);
    }
    const finishBoard=matte(0xddd5ca,{map:sampleMaps().shop});
    const signRows=[[6.77,1.17],[5.21,.96],[3.55,1.24],[2.14,.60]];
    for(const [i,[y,h]] of signRows.entries()) {
      const panel=new T.PlaneGeometry(6.13,h), uv=panel.attributes.uv;
      for(let j=0;j<uv.count;j++) uv.setY(j,(3-i+.025+.95*uv.getY(j))/4);
      box(boards[i],facade+.21,y,-8.32,.15,h+.055,6.2);
      const sign=mesh(frontage,"商铺沿街饰面",panel,finishBoard);
      sign.rotation.y=Math.PI/2;sign.position.set(facade+.289,y,-8.32);
    }
    const endZ=.84;
    box(offwhite,facade-2.65,4.25,endZ,5.5,8.50,.19);
    for(let i=0;i<3;i++) {
      const y=1.43+i*1.78;
      box(shade,facade-2.65,y,endZ+.11,4.85,1.48,.12);
      box(i===1?boards[1]:glass,facade-2.65,y+.13,endZ+.19,4.6,.91,.06);
      for(let x=-1.8;x<2.3;x+=.93)box(trim,facade-2.65+x,y+.13,endZ+.24,.035,.92,.04);
    }
    box(offwhite,facade-2.6,.98,endZ+.49,5.62,.14,1.12);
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

  function addGateSightline(scene, asphalt, lawn, line, samples) {
    const view = new T.Group();
    view.name = "北门门洞内的大学路远景";
    scene.add(view);
    const rows = [-18, -23, -30, -39, -51, -65, -84, -107, -135, -167, -204, -248, -288, -324, -343];
    function ribbon(name, material, edges, offset) {
      const positions = [], uv = [], indices = [];
      for (const [i,z] of rows.entries()) {
        const center = ground.streetCenter(z), half = ground.halfRoad(z);
        for (const x of edges(center,half)) {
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
    ribbon("门内大学路铺面",asphalt,(x,w)=>[x-w,x+w],-.024);
    ribbon("门内左侧绿带",lawn,(x,w)=>[x-w-13,x-w],-.017);
    ribbon("门内右侧绿带",lawn,(x,w)=>[x+w,x+w+13],-.017);
    for (const side of [-1,1]) {
      ribbon("路缘漆线",line,(x,w)=>[x+side*(w-.45)-.041,x+side*(w-.45)+.041],-.018);
    }

    const foliage = matte(0xe1e5c3,{map:samples.sunleaf,alphaTest:.44,side:T.DoubleSide});
    const crowns = new T.InstancedMesh(new T.PlaneGeometry(1,1),foliage,144);
    crowns.name = "门翼之间的行道树冠";
    const stems=new T.InstancedMesh(new T.CylinderGeometry(.56,1,1,6),matte(0x78664f),24);
    stems.name="门翼之间的行道树干";stems.receiveShadow=true;
    const transform = new T.Object3D(), color = new T.Color(), random = scenery.makeRandom(17198);
    let index = 0,stem = 0;
    for (const side of [-1,1]) {
      for (let i=0;i<12;i++) {
        const z = -32-i*7.6+(random()-.5)*3.4;
        const x = ground.streetCenter(z)+side*(ground.halfRoad(z)+1.8+random()*2.5);
        const size = 2.5+1.9*random(), height = ground.grade(z)+size*.82;
        transform.position.set(x,ground.grade(z)+size*.36-.036,z);
        transform.rotation.set(0,0,side*.045);
        transform.scale.set(size*.038,size*.76,size*.038);
        transform.updateMatrix();stems.setMatrixAt(stem++,transform.matrix);
        for (let j=0;j<6;j++) {
          const angle = j*2.39996+random()*.33;
          transform.position.set(x+Math.cos(angle)*size*.36,height+(random()-.25)*size*.64,z+Math.sin(angle)*size*.32);
          transform.rotation.set((random()-.5)*.42,(random()-.5)*1.31,(random()-.5)*1.17);
          transform.scale.set(size*(.68+.30*random()),size*(.70+.58*random()),1);
          transform.updateMatrix();
          const shade = .60+.31*random();
          crowns.setMatrixAt(index,transform.matrix);
          crowns.setColorAt(index++,color.setRGB(shade,shade*.98,shade*.84));
        }
      }
    }
    view.add(stems,crowns);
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
    const pavingStone=paving(), line=matte(0xc4c9ba),street=window.CampusNorthGateStreet;
    groundStrip(scene,"大学路街景",asphalt,-11.7,11.7,-18.02,35.48,-.023);
    for(const side of [-1,1]) {
      const x=11.73*side;
      groundStrip(scene,"街侧铺装",pavingStone,Math.min(x,x+side*1.31),Math.max(x,x+side*1.31),-18,side<0?4.64:-13,-.005);
      groundStrip(scene,"路缘白边",line,x-.047,x+.047,-18,12.2,-.014);
      for(let z=-15;z<7;z+=7.5) groundStrip(scene,"路面划线",line,side*6.53-.036,side*6.53+.036,z,z+2.05,-.013);
    }
    const forecourtGround=gateForecourtGround(scene,maps);
    streetFront(scene);
    const parkedCycles=streetCycles(scene);
    const outside=street.build(scene,maps,{asphalt,pavingStone,roadSample:samples.road});
    distantRidge(scene);
    const gateSightline=addGateSightline(scene,asphalt,lawn,line,samples);
    const trees=[[12.05,-8.2,10.9,4.28],[17.5,-13.1,6.0,3.2],[15.4,-20,5.8,3.3],
      [-17,-18.7,4.1,2.9],[-19,-32,5.1,3.4],[17,4,7.1,3.3],...outside.trees,
      [13.9,-23,3.0,2.0],[16.8,-22,2.1,1.6],[20.2,-24,2.8,2.2],
      [-15.5,-29,2.2,1.5],[-20,-26,1.8,1.4],[-23,-32,2.3,2.1]];
    const rng=T.MathUtils.seededRandom;
    rng(2381);
    for(let j=0;j<12;j++) {
      const side=j<8?-1:1, index=j%8;
      trees.push([side*(13.9+index*1.44),-33.5+Math.sin(j*2.9)*2.8,5.1+rng()*1.64,1.05+rng()*.35,"spire"]);
    }
    const shade=shadeAvenueFloor();
    [asphalt,lawn,line].forEach(shade.apply);
    shade.addTrees(trees);
    const treeGround=(x,z)=>z< -18?ground.walkHeight(x,z):street.treeGround(x,z,ground.terrain(x,z));
    const groundTrees=land.plantAvenue(scene,trees,maps.bark,samples,treeGround);
    let step=groundTrees.next();
    while(!step.done)step=groundTrees.next();
    const trunks=step.value.trunks,treeDetails=[step.value.updateDetail];
    const fixtures=[...outside.fixtures,...parkedCycles];
    let inside, approachJob, stagedRoute;
    function* buildApproach() {
      const group=stagedRoute=new T.Group();
      group.name="北门沿线";
      const treeCount=trees.length;
      const route=yield* window.CampusNorthApproach.build(group,maps,samples,asphalt,lawn,trees);
      const added=trees.slice(treeCount);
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
    const facadeLimit=-11.89;
    function canWalk(x,z) {
      if(z>=-18 ? !street.canWalk(x,z) || window.CampusNorthGateFrontages.blocks(x,z) : !inside || !window.CampusNorthApproach.canWalk(x,z)) return false;
      if(street.blocksTraffic(x,z)) return false;
      if(Math.abs(x-stone.x)<stone.width/2+.16 && z>-.55 && z<stone.front+.16) return false;
      if(x<facadeLimit && z> -11.6 && z<1.24) return false;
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
      for(const update of treeDetails)update(p.x,p.z,camera.userData.smoothWalk);
      const size=camera.userData.smoothWalk && p.z< -72?1024:2048;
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
