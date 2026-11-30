(() => {
  const T = window.THREE;
  const sites = new Map(window.CAMPUS.buildings.filter(b => b.id).map(b => [b.id, b]));
  const ids = new Set(["it-north", "it-south", "gymnasium", "training-hall", "administration", "science", "yifu"]);
  const library = sites.get("library");
  const parts = new T.BoxGeometry(1, 1, 1);

  function inscription(text, width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 96 * text.length;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#923726";
    ctx.font = 'bold 74px KaiTi, STKaiti, "Microsoft YaHei", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [...text].forEach((letter, i) => ctx.fillText(letter, 48, 96 * i + 49));
    const map = new T.CanvasTexture(canvas);
    map.encoding = T.sRGBEncoding;
    return new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({
      map, alphaTest: 0.36, side: T.FrontSide,
    }));
  }

  // On the creek end of the north wing the open galleries turn out towards the library.
  // Curved slabs, freestanding columns and balustrades all share the same plan section.
  const gallery={span:2.80,projection:1.52,frontOffset:.132,posts:[.20,.80],postInset:.16,postRadius:.148};
  function roundedGalleries(it,m,wall,v0,h) {
    const {span,projection}=gallery;
    const rim=t=>[wall-projection*Math.sin(t*Math.PI),v0+span*Math.cos(t*Math.PI)];
    function ribbon(y0,y1,inset,top,name,material) {
      const xyz=[], underside=[];
      for(let i=0;i<36;i++) {
        const a=rim(i/36),b=rim((i+1)/36);
        const point=(p,y)=>[p[0]+inset,y,p[1]];
        const A=point(a,y0),B=point(b,y0),C=point(b,y1),D=point(a,y1);
        xyz.push(...A,...C,...B,...A,...D,...C);
        if(top) {
          xyz.push(wall+.04,y1,a[1],...C,...D,wall+.04,y1,a[1],wall+.04,y1,b[1],...C);
          underside.push(wall+.04,y0,b[1],...A,...B,wall+.04,y0,b[1],wall+.04,y0,a[1],...A);
        }
      }
      const geom=new T.BufferGeometry();geom.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
      geom.computeVertexNormals();it.part(name,geom,material);
      if(underside.length){
        const soffit=new T.BufferGeometry(),light=[];
        for(let i=0;i<underside.length;i+=3) {
          const daylight=.54+.46*T.MathUtils.smoothstep(wall-underside[i],0,projection);
          light.push(daylight,daylight*.985,daylight*.96);
        }
        soffit.setAttribute("position",new T.Float32BufferAttribute(underside,3));
        soffit.setAttribute("color",new T.Float32BufferAttribute(light,3));
        soffit.computeVertexNormals();it.part("北翼外廊板底",soffit,m.soffit);
      }
    }
    const levels=[.14,2.21,4.27,6.33,8.39,10.45];
    for(const [level,y] of levels.entries()) {
      ribbon(y-.22,y,0,true,"北翼外廊弧形挑板",m.cream);
      ribbon(y-.171,y-.050,-.018,false,"外廊砖红饰带",m.galleryBand);
      if(level===0 || level===levels.length-1) continue;
      for(let j=0;j<=30;j++) {
        const a=rim(j/30);
        it.tube(m.frame,[a[0]+.056,y+.025,a[1]],[a[0]+.056,y+.55,a[1]],j%5===0?.021:.011);
        if(j===30)break;
        const b=rim((j+1)/30);
        for(const dy of [.14,.51,.58]) it.tube(m.aluminum,[a[0]+.056,y+dy,a[1]],
          [b[0]+.056,y+dy,b[1]],dy>.55?.024:.013);
      }
    }
    for(const t of gallery.posts) {
      const [u,v]=rim(t),postU=u+gallery.postInset;
      it.tube(m.cream,[postU,.02,v],[postU,10.46,v],gallery.postRadius);
      it.block(m.cream,postU,h-.07,v,.25,2.72,.28);
    }
    it.block(m.cream,wall-.91,h+1.18,v0,.26,.24,span*1.72);
    for(const e of [-1,1]) it.block(m.cream,wall-.38,h+1.18,v0+e*span*.86,1.30,.24,.27);
  }

  function teachingSide(it,m,u,face,w,d,h,first,side) {
    const wall=u+side*w/2,bays=Math.round(d/2.74),pitch=d/bays,balconyV=face-d*gallery.frontOffset;
    const facesLibrary=first && side===-1;
    // The sill, returns and high opening lights sit in front of a darker room plane.
    for(let level=0;level<5;level++){
      const y=1.26+level*2.06;
      it.block(m.cream,wall-side*.15,y-.83,face-d/2,.36,.79,d);
      it.block(m.stripe,wall+side*.025,y+1.1,face-d/2,.044,.075,d);
      for(let i=0;i<bays;i++){
        const z=face-(i+.5)*pitch;
        const jamb=z+pitch/2-.14;
        const awning=(i*3+level*5+(first?2:1))%11===0;
        it.block(m.cream,wall-side*.15,y+.17,jamb,.38,1.40,.30);
        it.block(m.cream,wall-side*.14,y+.843,z,.34,.19,pitch);
        it.block(m.reveal,wall-side*.39,y+.14,z,.115,1.35,pitch-.26);
        const backing=(level*7+i*3)%9<3?m.curtains:m.room;
        it.block(backing,wall-side*.30,y+.13,z,.058,1.24,pitch-.41);
        const paneWidth=(pitch-.46)/3;
        for(let k=0;k<3;k++) {
          const vz=z+(k-1)*paneWidth;
          it.block(m.glass[(i+2*level+k)%4],wall-side*.23,y-.04,vz,.044,.79,paneWidth-.038);
          it.block(m.frame,wall-side*.16,y+.14,vz+paneWidth*.49,.092,1.23,.027);
          const open=awning && k===1;
          it.block(m.glass[(i+level+2)%4],wall-side*(open?.10:.23),y+.555,vz,.040,.32,paneWidth-.040,0,open?side*.37:0);
        }
        it.block(m.aluminum,wall-side*.15,y+.383,z,.093,.038,pitch-.39);
        it.block(m.sandstone,wall+side*.018,y-.50,z,.40,.078,pitch-.21);
        if(facesLibrary && Math.abs(z-balconyV)<2.55)
          it.block(m.frame,wall-side*.08,y-.27,z-.40,.055,1.51,.048);
      }
    }
    it.block(m.cream,wall-side*.14,h-.37,face-d/2,.37,.76,d);
    it.block(m.sandstone,wall-side*.11,.15,face-d/2,.38,.28,d);
    if(facesLibrary) roundedGalleries(it,m,wall,balconyV,h);
  }

  function southGable(it,m,u,face,w,field,center) {
    const xyz=[],colors=[];
    const quad=(a,b,c,d,light)=>{for(const p of [a,b,c,c,d,a]){xyz.push(...p);colors.push(light,light*.992,light*.978);}};
    const edge=center-field/2, end=center+field/2;
    function blade(start,stop,y,reach) {
      const back=face-.22,nose=face+reach;
      const section=[[y+.058,back],[y+.027,nose-.034],[y+.008,nose],[y-.026,nose-.008],[y-.039,nose-.055],[y-.028,back]];
      for(let i=0;i<section.length;i++){
        const a=section[i],b=section[(i+1)%section.length];
        quad([start,...a],[stop,...a],[stop,...b],[start,...b],[.96,1.0,.88,.64,.54,.50][i]);
      }
      for(const side of [start,stop])for(let i=1;i<section.length-1;i++)
        quad([side,...section[0]],[side,...section[i]],[side,...section[i+1]],[side,...section[0]],.72);
    }
    for(let l=0;l<5;l++){
      const y=1.23+l*2.06;
      it.block(m.reveal,center,y,face-.38,field,1.64,.09);
      it.block(m.room,center,y,face-.295,field-.08,1.56,.04);
      for(let j=0;j<9;j++){
        const pitch=field/9,at=edge+pitch*(j+.5),opened=(j+3*l)%13===2;
        it.block(m.panes[(j+2*l)%4],at,y-.15,face-.18,pitch-.044,1.04,.038);
        it.block(m.panes[(l+j+1)%4],at,y+.59,face-(opened?.09:.18),pitch-.049,.37,.033,opened?-.29:0);
        it.block(m.frame,at-pitch*.49,y+.05,face-.135,.031,1.55,.075);
        it.block(m.frame,at,y+.405,face-.138,pitch,.031,.075);
        if(j===1 || j===4 || j===7){
          it.block(m.frame,at,y+.08,face+.012,.038,1.49,.048);
          for(const h of [-.56,.02,.59])it.rod(m.frame,[at,y+h-.20,face-.02],[at,y+h,face+.39],.018);
        }
      }
      // On the photographed elevation, two of the blades stop short of the north jamb.
      blade(edge+field*.15,end+.04,y-.59,.48);
      blade(edge-.05,end+.07,y-.01,.56);
      blade(edge+field*.15,end+.04,y+.55,.48);
      blade(edge-.045,end+.068,y+.88,.40);
      it.block(m.cream,u,y+1.01,face-.015,w,.29,.38);
      it.block(m.stripe,u,y+1.118,face+.182,w+.008,.073,.032);
      it.block(m.coping,center-.19,y+.86,face+.015,.66,.17,.34);
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    it.part("南翼临溪长短遮阳叶片",g,m.fins);
  }

  function build(scene, groundAt, area="plaza") {
    const mat = (hex, roughness = 0.82, metalness = 0) => new T.MeshStandardMaterial({
      color: hex, roughness, metalness,
    });
    const plaster = mat(0xd5d2c8), cream = mat(0xe4e1d6), sandstone = mat(0xb0a394);
    const stripe = mat(0xa57561), galleryBand=mat(0x8a3930), soffit=mat(0x948d7e,.93), aluminum = mat(0xb4bebc, 0.46, 0.27);
    const frame = mat(0x596765, 0.51, 0.32), reveal = mat(0x555c58);
    const roof = mat(0x858782);
    soffit.vertexColors=true;
    const glass = [0x526874, 0x687b7c, 0x465d68, 0x798581].map(hex => mat(hex, 0.20, 0.27));
    const samples=window.CampusNorthGate.surfaceMaps();
    const coolGlass = mat(0x425d66, 0.19, 0.31);
    const linkGlass = mat(0x495b60, .17, .25);
    Object.assign(linkGlass, {transparent:true, opacity:.67, depthWrite:false});
    const spandrel = mat(0x354346,.38,.32), corridor = mat(0x8d8473);
    for (const glazing of [...glass,coolGlass,linkGlass]) {
      glazing.userData.creekGlazing = glazing !== coolGlass;
      glazing.envMapIntensity=1.12;
      glazing.onBeforeCompile = s => {
        s.vertexShader = "varying vec3 panePosition;\n" + s.vertexShader.replace("#include <worldpos_vertex>", `
          #include <worldpos_vertex>
          panePosition = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;`);
        s.fragmentShader = "varying vec3 panePosition;\n" + s.fragmentShader.replace("#include <output_fragment>", `
          vec2 pane = vec2(panePosition.x + panePosition.z, panePosition.y);
          float room = fract(sin(dot(floor(pane / vec2(1.35,2.06)),vec2(29.3,17.7))) * 4375.4);
          float blind = step(.72,room) * smoothstep(.56,.60,fract(pane.y/2.06 + room*.27));
          #ifdef USE_ENVMAP
            vec3 waviness = .008 * vec3(sin(pane.x*2.5), cos(pane.y*2.2+room), 0.);
            vec3 outside = getIBLRadiance(normalize(vViewPosition), normalize(normal+waviness), .10);
            outgoingLight = mix(outgoingLight, outside*vec3(.74,.83,.86), .23-.09*blind);
          #endif
          outgoingLight += blind * (.030+.013*cos(pane.y*37.)) * vec3(1.,.97,.85);
          #include <output_fragment>`);
      };
    }
    const sideGlass=glass.map((source,i)=>{
      const pane=source.clone();
      pane.onBeforeCompile=source.onBeforeCompile;
      Object.assign(pane,{transparent:true,opacity:.43+i*.070,depthWrite:false});
      return pane;
    });
    const southPanes=sideGlass.map(pane=>{
      const g=pane.clone();g.onBeforeCompile=pane.onBeforeCompile;g.userData.southCreek=true;return g;
    });
    const southRoom=mat(0xbabeb8,.63,.07);southRoom.map=samples.jSouthGlass;
    const fins=mat(0xa5afb0,.58,.19);fins.side=T.DoubleSide;fins.vertexColors=true;
    const room=mat(0xc3beb4,.77,.04);room.map=samples.jWindow;
    const curtains=mat(0xc1bdac,.94);curtains.map=samples.jLink;
    const floorGlass=mat(0x748987,.40,.14);floorGlass.map=samples.jLink;
    const painted = mat(0xd8d9d1);
    // Joints and rain marks follow the metres of cladding even on a tapered panel.
    painted.onBeforeCompile = s => {
      s.vertexShader = "varying vec3 panelPoint;\n" + s.vertexShader.replace("#include <worldpos_vertex>", `
        #include <worldpos_vertex>
        vec4 q = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        panelPoint = (modelMatrix * q).xyz;`);
      s.fragmentShader = "varying vec3 panelPoint;\n" + s.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec2 q = vec2(panelPoint.z + panelPoint.x, panelPoint.y) / vec2(1.02, 1.65);
        vec2 seam = abs(fract(q + .5) - .5);
        vec2 edge = 1. - smoothstep(vec2(.005), vec2(.013) + fwidth(q), seam);
        float streak = sin(q.x * 17.0 + sin(q.x * 4.3));
        diffuseColor.rgb *= 1. - .22 * max(edge.x, edge.y) -
          .07 * exp(-fract(q.y) * 12.) * (.5 + .5 * streak);`);
    };
    const northSite=sites.get("it-north");
    const balconyX=northSite.x-library.x+(gallery.frontOffset-.5)*northSite.w;
    const northWall=northSite.y-library.y-northSite.d/2;
    for (const finish of [plaster,cream]) {
      finish.onBeforeCompile = s => {
        s.vertexShader = "varying vec3 wallPoint;\n" + s.vertexShader.replace("#include <worldpos_vertex>", `
          #include <worldpos_vertex>
          vec4 localWall = vec4(transformed,1.);
          #ifdef USE_INSTANCING
            localWall=instanceMatrix*localWall;
          #endif
          wallPoint=(modelMatrix*localWall).xyz;`);
        s.fragmentShader = "varying vec3 wallPoint;\n" + s.fragmentShader.replace("#include <color_fragment>", `
          #include <color_fragment>
          float along = wallPoint.x + wallPoint.z;
          float trace = sin(along*5.4+sin(along*3.2))*.5+.5;
          float rain = .095*pow(trace,3.)*exp(-fract((11.8-wallPoint.y)/2.06)*4.2);
          float seam = abs(fract(along/1.45+.5)-.5);
          float joint = (1.-smoothstep(.002,.006+fwidth(along/1.45),seam))*.045;
          float shelter=(1.-smoothstep(1.8,3.0,abs(wallPoint.x-(${balconyX.toFixed(3)})))) *
            (1.-smoothstep(.10,1.45,abs(wallPoint.z-${northWall.toFixed(3)}))) * step(wallPoint.y,10.4);
          float ceiling=smoothstep(.45,.97,fract((wallPoint.y-.14)/2.06));
          diffuseColor.rgb *= (1.-rain-joint)*(1.-shelter*(.18+.19*ceiling));`);
      };
    }

    // In each façade's frame, U runs south and +V looks out towards the creek.
    function builder(name, x, y, z) {
      const group = new T.Group();
      group.name = name;
      group.position.set(x, y, z);
      group.rotation.y = -Math.PI / 2;
      scene.add(group);
      const batches = new Map(), tubes=new Map(), transform = new T.Object3D();
      function block(material, u, height, v, w, h, d, pitch=0, roll=0) {
        transform.position.set(u, height, v);
        transform.rotation.set(pitch,0,roll);
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        if (!batches.has(material)) batches.set(material, []);
        batches.get(material).push(transform.matrix.clone());
      }
      function profile(material, outline, v, depth, hole) {
        const shape = new T.Shape(outline.map(([u, h]) => new T.Vector2(u, h)));
        if (hole) {
          const cut = new T.Path();
          cut.absarc(hole[0], hole[1], hole[2], 0, Math.PI * 2, true);
          shape.holes.push(cut);
        }
        const mesh = new T.Mesh(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments:48 }), material);
        mesh.position.z = v;
        mesh.receiveShadow = mesh.castShadow = true;
        group.add(mesh);
      }
      function rod(material,a,b,r) {
        const delta=new T.Vector3(...b).sub(new T.Vector3(...a));
        transform.position.set(...a).addScaledVector(delta,.5);
        transform.scale.set(r*2,delta.length()+.008,r*2);
        transform.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
        transform.updateMatrix();
        if(!batches.has(material)) batches.set(material,[]);
        batches.get(material).push(transform.matrix.clone());
      }
      function sign(text, u, h, v, w, height, map, bearing=0) {
        const mesh = map?new T.Mesh(new T.PlaneGeometry(w,height),new T.MeshStandardMaterial({map,alphaTest:.25,roughness:.66})):
          inscription(text,w,height);
        mesh.name=text+"题名";
        mesh.position.set(u, h, v);mesh.rotation.y=bearing;
        group.add(mesh);
      }
      function tube(material,a,b,r) {
        const start=new T.Vector3(...a),axis=new T.Vector3(...b).sub(start),len=axis.length();
        transform.position.copy(start).addScaledVector(axis,.5);
        transform.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
        transform.scale.set(r,len,r);transform.updateMatrix();
        if(!tubes.has(material)) tubes.set(material,[]);
        tubes.get(material).push(transform.matrix.clone());
      }
      function part(name,geometry,material) {
        const mesh=new T.Mesh(geometry,material);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
      }
      function finish() {
        const cylinder=tubes.size?new T.CylinderGeometry(1,1,1,16):null;
        for (const [material, matrices] of [...batches,...tubes]) {
          const round=tubes.get(material)===matrices;
          const mesh = new T.InstancedMesh(round?cylinder:parts, material, matrices.length);
          matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
          mesh.castShadow=!material.transparent;
          mesh.receiveShadow=true;group.add(mesh);
        }
      }
      return { block, profile, sign, rod, tube, part, finish };
    }

    const frontages={plaster,cream,sandstone,stripe,frame,reveal,aluminum,roof,glass,coolGlass,samples};
    if(area==="avenue") {
      scene.add(window.CampusYifuBuilding.build(),window.CampusMusicJunction.buildEngineering());
      window.CampusCreekFrontages.build(builder,sites,library,groundAt,frontages,"science");
      return;
    }
    const sportsPosition=b=>{
      const x=b.x-library.x,z=b.y-library.y;
      return [x,groundAt(x,z),z];
    };
    window.CampusSportsBuildings.build(builder,{plaster,sandstone,aluminum,frame,glass,coolGlass,reveal,spandrel},sportsPosition,
      {walkableGym:area==="sports"});
    if(area==="sports") return;
    window.CampusCreekFrontages.build(builder,sites,library,groundAt,frontages,"administration");
    const west = b => b.x - library.x - b.w / 2;
    const north = sites.get("it-north"), south = sites.get("it-south");
    const front = west(north);
    const middleZ = (north.y + south.y) / 2 - library.y;
    const it = builder("信息技术中心", front, groundAt(front, middleZ), middleZ);
    for (const wing of [north, south]) {
      const u = wing.y - library.y - middleZ, face = front - west(wing);
      const w = wing.d, d = wing.w, h = 11.75, floor = 2.06;
      const first = wing === north;
      it.block(plaster, u, h / 2, face - d / 2 - .35, w - 1.10, h, d - .70);
      it.block(roof, u, h - .02, face - d / 2, w + .18, .20, d + .20);
      it.block(cream, u, h - .23, face - .11, w, .60, .36);
      it.block(cream, u, h + .84, face - d * .68, w * .80, 2.0, d * .27);
      const field = first ? w * .58 : w * .87;
      const center = u + (first ? w * .19 : -w*.031);
      // Projecting end piers enclose a recessed stack of louvered windows.
      for (const side of [-1, 1]) {
        const boundary = u + side * w / 2;
        const edge = center + side * field / 2;
        it.block(cream, (edge + boundary) / 2, h / 2, face - .04, Math.abs(boundary - edge), h, .47);
      }
      if (first) {
        for (const offset of [-.382, -.318]) it.block(coolGlass, u + offset * w, h * .52, face + .201, .27, h * .88, .045);
        it.sign("信息技术中心", u - .151 * w, h * .58, face + .25, 1.03, 5.18,samples.jLetters);
      }
      if(!first) southGable(it,{reveal,room:southRoom,panes:southPanes,frame,cream,stripe,coping:sandstone,fins},u,face,w,field,center);
      else for (let level = 0; level < 5; level++) {
        const y = 1.26 + floor * level;
        it.block(reveal, center, y, face - .37, field, 1.61, .17);
        for (let bay = 0; bay < 5; bay++) {
          const a = center + field * ((bay + .5) / 5 - .5);
          it.block(glass[(bay + level) % 4], a, y, face - .23, field / 5 - .05, 1.53, .055);
          for (const side of [-1,1]) it.block(frame,a+side*field/30,y,face-.17,.031,1.52,.065);
          if ((level*7 + bay + (first?1:3)) % 5 === 1) {
            it.block(glass[(bay+2)%4], a, y+.28, face-.10, field/5-.12, .56, .047, -.31);
            it.block(aluminum, a, y+.015, face-.01, field/5-.12, .036, .045);
          }
        }
        // The three deep horizontal fins cast bands of shade over each glazed bay.
        for (const off of [-.55, .04, .63]) it.block(aluminum, center, y + off, face + .085, field + .06, .065, .40,.15);
        it.block(cream, u, y + .95, face - .015, w, .37, .40);
        it.block(stripe, u, y + 1.09, face + .194, w + .015, .073, .036);
      }
      for(const side of [-1,1]) {
        teachingSide(it,{cream,stripe,galleryBand,soffit,frame,aluminum,glass:sideGlass,room,curtains,reveal,sandstone},
          u,face,w,d,h,first,side);
      }
    }
    const gap = south.y - north.y - (south.d + north.d) / 2;
    for (const y of [3.09,5.01,6.93,8.88]) {
      it.block(y === 3.09 ? plaster : corridor, 0, y, -2.14, gap+.13, .17, 3.87);
      it.block(frame, 0, y+.51, -3.43, gap, .063, .067);
    }
    for (const y of [3.17,5.09,7.01]) {
      it.block(spandrel, 0, y+.27, -.13, gap, .53, .036);
      for (let i=0;i<7;i++) {
        const u=gap*((i+.5)/7-.5);
        if ((i+Math.floor(y))%3!==1) it.block(floorGlass,u,y+.84,-3.98,gap/7-.10,1.24,.11);
      }
    }
    for (const v of [-.16,-3.83]) it.block(linkGlass, 0,5.98,v,gap,5.70,.031);
    for (const u of [-gap*.30,gap*.02,gap*.32]) it.block(aluminum,u,5.98,-3.50,.11,5.70,.14);
    for (let i = 0; i <= 14; i++) it.block(frame, (i / 14 - .5) * gap, 5.99, -.105, .042, 5.76, .08);
    for (const y of [3.13, 4.94, 6.86, 8.89]) it.block(aluminum, 0, y, -.09, gap, .08, .13);
    for (const u of [-gap * .37, gap * .37]) it.block(cream, u, 1.51, -2, .48, 3.04, 2.0);
    it.block(cream, 0, 12.97, -2.4, gap + 11.0, .45, 1.20);
    for (let u=-gap/2-5; u<gap/2+5;u+=1.05) it.block(aluminum,u,12.97,-1.78,.026,.41,.038);
    for (const side of [-1, 1]) it.block(cream, side * (gap / 2 + 3.1), 12.24, -2.4, .43, 1.4, .67);
    it.block(cream,0,12.97,-6.85,gap+11,.36,.43);
    for(let u=-gap/2-5.1;u<=gap/2+5.1;u+=1.04) it.block(aluminum,u,13.01,-4.63,.14,.24,4.48);
    for(const s of [-1,1]) it.block(cream,s*(gap/2+3.1),12.24,-6.85,.39,1.4,.48);
    it.finish();

  }
  function contains(x, z) {
    for (const id of ids) {
      const b = sites.get(id);
      if (Math.abs(x - (b.x - library.x)) < b.w / 2 + .5 &&
          Math.abs(z - (b.y - library.y)) < b.d / 2 + .5) return true;
    }
    const north=sites.get("it-north"),wall=north.y-library.y-north.d/2;
    const galleryX=north.x-library.x-north.w/2+north.w*gallery.frontOffset;
    if(Math.abs(x-galleryX)>gallery.span+.3 || Math.abs(z-wall)>gallery.projection+.3) return false;
    // The low stone threshold and columns stand in front of the glazed doors.
    const offset=(x-galleryX)/gallery.span, lip=gallery.projection*Math.sqrt(Math.max(0,1-offset*offset));
    if(Math.abs(offset)<1 && z>=wall-lip-.13 && z<=wall) return true;
    return gallery.posts.some(t=>Math.hypot(x-galleryX+gallery.span*Math.cos(t*Math.PI),
      z-wall+gallery.projection*Math.sin(t*Math.PI)-gallery.postInset)<gallery.postRadius+.15);
  }

  window.CampusWalkNeighbors = {
    build, buildSports:(scene,groundAt)=>build(scene,groundAt,"sports"),
    buildAvenue:(scene,groundAt)=>build(scene,groundAt,"avenue"), contains, ids,
  };
})();
