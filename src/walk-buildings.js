// Local +Z faces Qiusuo Square. A plan unit is approximately 1.86 m.
(() => {
  const T = window.THREE;
  const verticalScale = 0.72;
  const terrace = {front:30.4, depth:.285, rise:.114, count:9, halfWidth:16};
  const stair = {front:24.15, depth:.283, rise:.103, count:13, halfWidth:5.85};
  const backOf = flight => flight.front - flight.depth * flight.count;
  const upper = {front:backOf(stair)-.85, depth:.325, rise:.106, count:10, halfWidth:stair.halfWidth};
  const terraceY = terrace.rise * terrace.count;
  const middleY = terraceY + stair.rise * stair.count;
  const landingY = middleY + upper.rise * upper.count;
  const median = 1.22, doorZ = window.CampusLibraryLobby.layout.doorZ;

  function finish(color, roughness, metalness = 0) {
    return new T.MeshStandardMaterial({
      color, roughness, metalness,
    });
  }

  function dressedStone(color, jointed) {
    const mat = finish(color, 0.93);
    // Sample in world units so joints and fine grain keep their scale on long stair treads.
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = "varying vec3 vStone;\n" + shader.vertexShader.replace("#include <worldpos_vertex>", `
        #include <worldpos_vertex>
        vec4 stonePoint = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          stonePoint = instanceMatrix * stonePoint;
        #endif
        vStone = stonePoint.xyz;`);
      shader.fragmentShader = "varying vec3 vStone;\n" + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec3 q = vStone * 152.;
        vec3 bits=fract(floor(q)*vec3(.1031,.1030,.0973));
        bits+=dot(bits,bits.yzx+33.33);
        float grit=fract((bits.x+bits.y)*bits.z);
        float visibility = 1. - smoothstep(.35, 1.8, length(fwidth(q)));
        diffuseColor.rgb *= 1. + (grit - .5) * .20 * visibility;
        ${jointed ? `float offsetRow = mod(floor((vStone.y+.01)*1.87),3.) * .51;
          float line = abs(fract((vStone.x+offsetRow) / 1.46 + .5) - .5) * 1.46;
          float block = fract(sin(floor((vStone.x+offsetRow)/1.46)*48.39+floor(vStone.y*7.)*21.22)*341.643);
          diffuseColor.rgb *= (.95+.09*block) * (.73 + .27*smoothstep(.002,.009 + fwidth(vStone.x)*.5,line));` : ""}`);
    };
    mat.customProgramCacheKey = () => jointed ? "granite-treads" : "facade-stone";
    return mat;
  }

  function verticalSign() {
    const canvas = document.createElement("canvas");
    canvas.width = 200;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    ctx.font = 'bold 160px KaiTi, STKaiti, "Microsoft YaHei", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#75202a";
    ctx.lineWidth = 4.2;
    ctx.fillStyle = "#a52735";
    [..."圖書館"].forEach((glyph, i) => {
      const y = 100 + 250*i;
      ctx.strokeText(glyph,102,y+2);
      ctx.fillText(glyph,100,y);
    });
    const map = new T.CanvasTexture(canvas);
    map.encoding = T.sRGBEncoding;
    return new T.Mesh(new T.PlaneGeometry(1.6, 7.4), new T.MeshBasicMaterial({
      map, transparent: true, alphaTest: 0.2, depthWrite: false, toneMapped: false,
    }));
  }

  function buildLibrary(group, {walkable = false} = {}) {
    group.name = "三峡大学图书馆";
    group.rotation.y = -Math.PI / 2;
    group.scale.y = verticalScale;
    group.userData.plan = { x: 867, y: 557, front: "west" };
    const limestone = dressedStone(0xe0dcd2, false);
    const coping = finish(0xdadbd5, 0.86);
    const joint = finish(0x998f82, 0.92);
    const granite = dressedStone(0xbab9b4, true);
    const terraceFinish = finish(0x9e9b91, 0.93);
    const roofMembrane = finish(0x5f5d55, 0.91);
    const nosing = finish(0xb9bcb9, 0.83);
    const louver = finish(0x748080, 0.54, 0.42);
    const aluminum = finish(0x939c9c, 0.43, 0.49);
    const steel = finish(0x687272, 0.49, 0.45);
    const windowPane = finish(0x526a77, 0.22, 0.31);
    const reflectedPane = finish(0x6f8590, 0.22, 0.27);
    const sashGlass = finish(0x8c9ba1, 0.34, 0.23);
    const dark = finish(0x24383c, 0.49);
    const inside = finish(0x776f63, 0.86);
    const curtain = finish(0x93a9b0, 0.16, 0.46);
    Object.assign(curtain, { transparent: true, opacity: 0.40, depthWrite: false, envMapIntensity: 1.2 });
    const boxes = new Map();
    const faces = new Map();
    const transform = new T.Object3D();
    const lobby = walkable ? window.CampusLibraryLobby : null;

    // Batch static members by material. Box sizes below are in the building's local coordinates.
    function box(mat, x, y, z, w, h, d, yaw = 0, pitch = 0) {
      transform.position.set(x, y, z);
      transform.rotation.set(pitch, yaw, 0, "YXZ");
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      if (!boxes.has(mat)) boxes.set(mat, []);
      boxes.get(mat).push(transform.matrix.clone());
    }
    function fill(mat, x0, x1, y0, y1, z0, z1) {
      box(mat, (x0+x1)/2, (y0+y1)/2, (z0+z1)/2, x1-x0, y1-y0, z1-z0);
    }
    function triangle(mat, a, b, c) {
      if (!faces.has(mat)) faces.set(mat, []);
      faces.get(mat).push(...a, ...b, ...c);
    }
    function quad(mat, a, b, c, d) {
      triangle(mat,a,b,c);
      triangle(mat,a,c,d);
    }
    function mesh(geometry, mat) {
      const part = new T.Mesh(geometry, mat);
      part.castShadow = true;
      part.receiveShadow = true;
      group.add(part);
      return part;
    }

    // The four curved banks of windows wrap continuously around each wing.
    const wingZ = 8.5;
    const radiusX = 9.15;
    const radiusZ = 13.5;
    const segments = 36;
    for (const sign of [-1, 1]) {
      const cx = sign * 19.0;
      const point = (angle, y, outset) => [
        cx + (radiusX + outset) * Math.cos(angle), y, wingZ + (radiusZ + outset) * Math.sin(angle),
      ];
      function band(mat, y, height, outset = 0, depth = 0, start = 0, end = segments) {
        for (let i = start; i < end; i++) {
          const a = Math.PI * i / segments;
          const b = Math.PI * (i + 1) / segments;
          const p = point(a, y, outset), q = point(b, y, outset);
          const r = point(a, y + height, outset), s = point(b, y + height, outset);
          quad(mat, p, r, s, q);
          if (depth > 0) {
            quad(mat, r, point(a, y + height, outset - depth), point(b, y + height, outset - depth), s);
            quad(mat, p, q, point(b, y, outset - depth), point(a, y, outset - depth));
          }
        }
      }
      const crown = 20.62;
      if (lobby) {
        const {loansRight, loansBack, loansHeight} = lobby.layout;
        const {room,level,ceiling} = lobby.upper.layout;
        const {stacks,level:thirdLevel,ceiling:thirdCeiling} = lobby.third.layout;
        const left = cx-radiusX, right = cx+radiusX, rear = -18.38;
        const full = (y0,y1) => fill(limestone,left,right,y0,y1,rear,wingZ);
        // Keep the floors and the outside envelope while opening the modeled rooms.
        const rooms = sign>0 ? [
          [landingY-.06,landingY+loansHeight,left,loansRight,loansBack,wingZ],
          [landingY+level-.22,landingY+ceiling+.10,left,room.right+.13,room.back-.13,room.front+.13],
        ] : [
          [landingY+thirdLevel-.22,landingY+thirdCeiling+.10,stacks.left-.13,right,stacks.back-.13,stacks.front+.13],
        ];
        let base=0;
        for (const [y0,y1,x0,x1,back,front] of rooms) {
          full(base,y0);
          fill(limestone,left,right,y0,y1,rear,back);
          if (x0>left) fill(limestone,left,x0,y0,y1,back,front);
          if (x1<right) fill(limestone,x1,right,y0,y1,back,front);
          if (front<wingZ) fill(limestone,left,right,y0,y1,front,wingZ);
          base=y1;
        }
        full(base,crown);
      } else box(limestone, cx, crown / 2, -4.94, 2 * radiusX, crown, 26.88);
      box(terraceFinish, cx, crown + 0.05, -4.94, 2 * radiusX + 0.16, 0.1, 26.88);
      // Behind each curved terrace the roof rises twice toward the rear of the building.
      for(const [front,baseY,roofY] of [[-4.35,crown,23.4],[-12.1,23.4,25.7]]) {
        fill(limestone,cx-radiusX,cx+radiusX,baseY,roofY,-18.38,front);
        fill(roofMembrane,cx-radiusX-.03,cx+radiusX+.03,roofY,roofY+.12,-18.43,front+.05);
        box(steel,cx,roofY+.17,front,2*radiusX+.08,.15,.14);
      }
      // Shadowed ground-floor colonnade beneath the projecting wings.
      band(dark, 0.24, 3.4, -1.2);
      if(sign>0) {
        band(granite,.03,.43,-1.13,.12);
        band(windowPane,.52,2.19,-1.17,0,2,segments-2);
        band(steel,2.30,.057,-1.10,.13,2,segments-2);
        band(joint,3.29,.12,-.39,.88);
        for(let i=2;i<segments-1;i+=2){
          const a=i*Math.PI/segments,[x,,z]=point(a,0,-1.115);
          box(aluminum,x,1.66,z,.064,2.32,.051,Math.PI/2-a);
        }
      }
      for (const i of [2, 8, 15, 21, 28, 34]) {
        const [x,,z] = point(i * Math.PI / segments, 0, -0.41);
        box(coping, x, 1.76, z, 0.55, 3.52, 0.60);
      }
      for (let floor = 0; floor < 4; floor++) {
        const base = 3.5 + floor * 3.8;
        band(limestone, base, 1.08, 0.05, 0.68);
        band(joint, base + 0.07, 0.038, 0.063);
        for (let begin=0;begin<segments;begin+=4) {
          const pane = (begin/4+floor*3+sign+1)%5<2 ? reflectedPane : windowPane;
          band(pane,base+1.08,2.72,-.16,0,begin,Math.min(begin+4,segments));
        }
        for (let blade = 0; blade < 4; blade++) {
          band(louver, base + 1.23 + 0.65 * blade, 0.11, 0.38, 0.57, 2, segments - 2);
        }
        for (let bay = 2; bay <= segments - 2; bay += 4) {
          const a = bay * Math.PI / segments;
          const [x,,z] = point(a, 0, -0.04);
          box(aluminum, x, base + 2.42, z, 0.09, 2.7, 0.11, Math.PI / 2 - a);
          const [sx,,sz] = point(a, 0, 0.17);
          box(steel, sx, base + 2.34, sz, 0.065, 2.22, 0.075);
          if (floor>0 && (bay+floor*2+sign)%7===0) {
            const [vx,,vz] = point(a+.035,0,-.018);
            const yaw = Math.PI/2-a-.035;
            box(aluminum,vx,base+2.88,vz,.53,.63,.054,yaw,-.36);
            box(sashGlass,vx + Math.sin(yaw)*.032,base+2.88,vz + Math.cos(yaw)*.032,.446,.532,.045,yaw,-.36);
          }
        }
        // Piers close the ends of the glazing at each return.
        band(limestone, base + 1.08, 2.72, 0.04, 0, 0, 2);
        band(limestone, base + 1.08, 2.72, 0.04, 0, segments - 2, segments);
      }
      band(limestone, 18.7, crown - 18.7, 0.05, 0.60);
      band(coping, crown - 0.10, 0.16, 0.12, 0.74);
      // The aerial view shows the raised rim around the open wing terraces.
      band(steel,crown+.06,.28,.095,.18);
      for(const side of [-1,1])
        box(steel,cx+side*(radiusX-.01),crown+.20,(wingZ-18.38)/2,.15,.28,wingZ+18.38);
      for (let i = 0; i < segments; i++) {
        const a = point(i * Math.PI / segments, crown, 0);
        const b = point((i + 1) * Math.PI / segments, crown, 0);
        const center = [cx, crown, wingZ];
        triangle(terraceFinish,center,b,a);
      }
      // Return windows on the straight side walls continue at each floor level.
      for (let floor = 0; floor < 4; floor++) {
        for (let bay = 0; bay < 7; bay++) {
          const z = 6.4 - bay * 3.6;
          box(windowPane, cx + sign * (radiusX + 0.02), 5.96 + 3.8 * floor, z, 0.07, 1.86, 2.85);
          box(aluminum, cx + sign * (radiusX + 0.07), 5.96 + 3.8 * floor, z, 0.09, 1.90, 0.06);
          if(sign>0) {
            const edge=cx+radiusX, y=5.96+3.8*floor;
            box(steel,edge+.077,y+.47,z,.12,.062,2.83);
            for(const side of [-1,1]) {
              box(limestone,edge+.11,y,z+side*1.45,.26,2.02,.13);
              box(steel,edge+.083,y-.20,z+side*.69,.098,1.39,.045);
            }
            box(coping,edge+.13,y-.98,z,.39,.105,3.02);
            box(joint,edge+.19,y-1.06,z,.16,.032,3.00);
            if(!floor) {
              box(dark,edge+.014,1.82,z,.060,2.06,2.56);
              box(windowPane,edge+.048,1.77,z,.049,1.81,2.36);
              box(aluminum,edge+.080,1.77,z,.058,1.86,.050);
              box(coping,edge+.088,.805,z,.20,.10,2.68);
            }
          }
        }
      }
    }

    // Recessed, west-facing atrium. The structural grid is behind the outer glass.
    if (lobby) {
      const {atriumBack, hallHalf, atriumHeight, loansBack} = lobby.layout;
      const {level:thirdLevel,ceiling:thirdCeiling} = lobby.third.layout;
      fill(limestone, -15.2, 15.2, 0, 19.1, -20, atriumBack);
      fill(limestone, -hallHalf-.16, 15.2, landingY + atriumHeight, 19.1, atriumBack, 4);
      fill(limestone, -15.2,-hallHalf-.16,landingY+thirdCeiling+.10,19.1,atriumBack,4);
      fill(limestone, -15.2, 15.2, 0, landingY-.06, atriumBack, 4);
      fill(limestone, -15.2,-hallHalf-.16,landingY-.06,landingY+thirdLevel-.22,atriumBack,4);
      const {level,ceiling} = lobby.upper.layout;
      fill(limestone,hallHalf+.16,15.2,landingY-.06,landingY+level-.22,atriumBack,loansBack);
      fill(limestone,hallHalf+.16,15.2,landingY+ceiling+.10,landingY+atriumHeight,atriumBack,loansBack);
    } else box(limestone, 0, 9.55, -8, 30.4, 19.1, 24);
    box(coping, 0, 19.23, -8, 30.6, 0.26, 24.2);
    for(const sign of [-1,1]) {
      box(limestone,sign*6.0,23.31,-15.67,8.78,8.12,7.69);
      box(roofMembrane,sign*6.0,27.42,-15.67,9.0,.14,7.84);
      for(const y of [21.03,23.30,25.61]) {
        box(windowPane,sign*6.0,y,-11.78,8.15,1.02,.16);
        for(let bay=-2;bay<=2;bay++)
          box(coping,sign*6.0+bay*1.33,y,-11.68,.065,1.06,.075);
      }
    }
    box(dark,0,23.0,-18.74,3.30,7.54,1.48);
    // The blue hipped skylight sits behind the open west entrance pergola.
    const rim=[[-5.60,19.36,-2.9],[5.60,19.36,-2.9],[5.60,19.36,3.9],[-5.60,19.36,3.9]];
    const leftRidge=[-3.42,20.53,.5],rightRidge=[3.42,20.53,.5];
    box(coping,0,19.35,.5,11.58,.20,7.12);
    quad(reflectedPane,rim[0],leftRidge,rightRidge,rim[1]);
    quad(reflectedPane,rim[3],rim[2],rightRidge,leftRidge);
    triangle(windowPane,rim[0],rim[3],leftRidge);
    triangle(windowPane,rim[1],rightRidge,rim[2]);
    box(steel,0,20.55,.5,6.90,.075,.085);
    const glassZ = 14.25;
    const atriumWidth = 19.8;
    const wallFoot = lobby ? landingY + lobby.layout.loansHeight : 3.61;
    const upperGlassFoot = lobby ? landingY + 2.60 : 4.15;
    fill(dark, -10.125, 10.125, wallFoot, 20.21, lobby ? 10.83 : 7.28, lobby ? 11.07 : 7.52);
    for (let level = lobby ? 1 : 0; level < 4; level++) {
      const sill = 4.2 + level * 3.72;
      fill(inside, -atriumWidth/2, atriumWidth/2, sill-.04, sill+.16, lobby ? 10.89 : 7.6, 13.5);
      box(coping, 0, sill + 0.25, 12.99, atriumWidth, 0.62, 0.62);
      for (let bay = 0; bay < 5; bay++) {
        const x = (bay - 2) * 3.84;
        const windowZ = lobby ? 11.20 : 8.5;
        box(windowPane, x, sill + 1.98, windowZ, 3.61, 2.8, 0.08);
        box(aluminum, x, sill + 2.07, windowZ+.08, 0.09, 2.9, 0.09);
      }
    }
    const columnFoot = lobby ? wallFoot : 4.015;
    for (let col = 0; col <= 5; col++) {
      box(coping, (col - 2.5) * 3.84, (columnFoot+19.845)/2, 12.96, 0.46, 19.845-columnFoot, 0.68);
    }
    box(coping, 0, 19.32, 9.65, atriumWidth, 0.3, 6.88);
    const glass = mesh(new T.PlaneGeometry(atriumWidth, 19.85-upperGlassFoot), curtain);
    glass.position.set(0, (upperGlassFoot+19.85)/2, glassZ);
    glass.castShadow = false;
    glass.renderOrder = 1;
    for (let i = 0; i <= 16; i++) {
      box(aluminum, -atriumWidth / 2 + i * atriumWidth / 16, (upperGlassFoot+19.85)/2, glassZ + 0.035,
        0.045, 19.91-upperGlassFoot, 0.08);
    }
    for (let i = lobby ? 1 : 0; i <= 8; i++) {
      box(aluminum, 0, 4.15 + i * 1.96, glassZ + 0.035, atriumWidth, 0.052, 0.085);
    }
    const sign = verticalSign();
    sign.position.set(0, 12.77, glassZ + 0.115);
    sign.renderOrder = 2;
    group.add(sign);

    // Open roof pergola. The front beam and the individual projecting ribs frame visible sky.
    for (const x of [-9.7, -4.86, 0, 4.86, 9.7]) {
      box(steel, x, 19.22, 13.55, 0.23, 2.05, 0.25);
    }
    box(steel, 0, 20.39, 12.2, 22.05, 0.28, 0.27);
    box(aluminum, 0, 20.39, 18.16, 22.05, 0.44, 0.36);
    for (let i = 0; i <= 9; i++) box(steel, -10.79 + i * 21.58 / 9, 20.4, 15.18, 0.19, 0.27, 5.98);

    // Glazed entrance with paired leaves and fixed sidelights. The setback keeps the lobby visible
    // through the glass right up to the door. Its dimensions are inferred from the exterior views.
    const doorGlass=finish(0x94b4b2,.15,.39);
    Object.assign(doorGlass,{transparent:true,opacity:.40,depthWrite:false,envMapIntensity:1.28});
    const glazing=doorGlass.clone();
    glazing.color.setHex(0x8ca9a2);glazing.opacity=.55;
    const jamb=finish(0x536362,.42,.60), handle=finish(0xc7c9c1,.26,.72);
    const lobbyWall=finish(0x5c6059,.93);
    if (!lobby) {
      const lobbyFloor=dressedStone(0x757a75,true);
      box(lobbyWall,0,landingY+1.42,10.12,11.9,2.84,.16);
      box(lobbyFloor,0,landingY-.04,12.14,11.92,.08,4.36);
      box(lobbyWall,0,landingY+2.76,12.16,11.92,.18,4.37);
      for(let i=0;i<8;i++){
        const x=(i-3.5)*1.26;
        box(windowPane,x,landingY+1.19,10.24,1.19,2.28,.038);
        box(jamb,x-.616,landingY+1.21,10.28,.033,2.37,.062);
      }
    }
    for(const side of [-1,1]) {
      if(!lobby) box(lobbyWall,side*5.85,landingY+1.35,12.18,.17,2.7,4.3);
      box(jamb,side*5.27,landingY+1.34,14.38,.09,2.68,.20);
    }
    for(let i=0;i<3;i++) {
      const center=(i-1)*3.5;
      const open=lobby?.layout.doors.includes(center);
      for(const side of [-1,1]) {
        const x=center+side*.414, jambX=center+side*.847;
        box(jamb,jambX,landingY+1.32,14.40,.043,2.65,.12);
        box(doorGlass,center+side*1.30,landingY+.99,14.377,.841,1.91,.027);
        if (open) {
          const leafX=jambX-side*.03, tipZ=doorZ-.80;
          box(doorGlass,leafX,landingY+.99,doorZ-.40,.025,1.92,.791);
          box(jamb,leafX,landingY+.99,tipZ,.074,1.91,.023);
          box(jamb,leafX,landingY+.094,doorZ-.40,.075,.11,.798);
          box(jamb,leafX,landingY+1.947,doorZ-.40,.075,.063,.798);
          for(const y of [.65,1.10]) box(handle,leafX,landingY+y,tipZ+.10,.124,.033,.031);
          box(handle,leafX-side*.064,landingY+.875,tipZ+.10,.035,.496,.039);
        } else {
          box(doorGlass,x,landingY+.99,14.39,.791,1.92,.025);
          box(jamb,center+side*.019,landingY+.99,14.404,.023,1.91,.074);
          box(jamb,x,landingY+.094,14.411,.798,.11,.075);
          box(jamb,x,landingY+1.947,14.411,.798,.063,.075);
          const pull=center+side*.12;
          for(const y of [.65,1.10]) box(handle,pull,landingY+y,14.465,.031,.033,.124);
          box(handle,pull,landingY+.875,14.529,.039,.496,.035);
        }
      }
      box(jamb,center-1.73,landingY+1.31,14.402,.055,2.62,.113);
      box(glazing,center,landingY+2.33,14.38,3.43,.56,.028);
    }
    box(jamb,0,landingY+2.00,14.42,10.52,.073,.13);
    // Recessed stone skirting and foot-worn door threshold.
    for(const sign of [-1,1]) box(dark,sign*5.62,landingY+1.32,14.19,.57,2.65,.22);
    const rail=finish(0xabb3b3,.30,.66);
    const basalt=dressedStone(0x4c5355,true);
    const stairGranite=dressedStone(0x839092,true);
    stairGranite.color.multiplyScalar(.52);
    granite.color.multiplyScalar(.60);
    nosing.color.multiplyScalar(.59);
    basalt.color.multiplyScalar(.44);
    const innerNose=stairGranite.clone();
    innerNose.color.multiplyScalar(1.08);
    innerNose.onBeforeCompile=stairGranite.onBeforeCompile;
    innerNose.customProgramCacheKey=stairGranite.customProgramCacheKey;
    stairGranite.name="正门主阶踏面";granite.name="广场外阶踏面";
    nosing.name="石阶斜磨边";
    // Individual glass lights, transom and brackets under the shallow entrance canopy.
    for(let i=0;i<8;i++) {
      box(glazing,(i-3.5)*1.65,landingY+2.94,15.91,1.62,.065,3.37);
      box(steel,(i-4)*1.65,landingY+2.88,15.92,.058,.12,3.50);
    }
    box(steel,0,landingY+2.90,17.62,13.55,.17,.18);
    for(const x of [-6.52,6.52]) box(steel,x,landingY+1.45,17.50,.12,2.90,.12);
    box(granite,0,landingY-.027,doorZ,10.60,.054,.36);

    const pipes=[];
    function tube(a,b,radius) {
      const start=new T.Vector3(...a), end=new T.Vector3(...b), axis=end.clone().sub(start);
      const length=axis.length();
      const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
      pipes.push(new T.Matrix4().compose(start.add(end).multiplyScalar(.5),rot,new T.Vector3(radius,length,radius)));
    }
    const stepBase=(flight,i,base)=>base+(i+1)*flight.rise;
    function landing(mat,l,r,back,front,top) {
      box(mat,(l+r)/2,top/2,(front+back)/2,r-l,top,front-back);
    }
    function steps(flight,base,runs,markings,stone) {
      for(let i=0;i<flight.count;i++) {
        const front=flight.front-i*flight.depth, back=front-flight.depth, top=stepBase(flight,i,base);
        for(const [l,r] of runs) {
          // Vertical dressed riser below a small projecting toe, with a continuous bevel on the nose.
          box(stone,(l+r)/2,(top-.020)/2,front-flight.depth/2,r-l,top-.020,flight.depth);
          quad(stone,[l,top,front-.018],[r,top,front-.018],[r,top,back],[l,top,back]);
          quad(flight===terrace?nosing:innerNose,[l,top-.018,front+.005],[r,top-.018,front+.005],[r,top,front-.018],[l,top,front-.018]);
          quad(stone,[l,top-.035,front+.005],[r,top-.035,front+.005],[r,top-.018,front+.005],[l,top-.018,front+.005]);
        }
        for(const [x,w] of markings) {
          box(basalt,x,top-.004,front-flight.depth/2,w,.014,flight.depth-.003);
          box(basalt,x,top-flight.rise/2,front+.007,w,flight.rise-.001,.009);
        }
      }
    }
    const full=[[-stair.halfWidth,stair.halfWidth]];
    const split=[[-upper.halfWidth,-median],[median,upper.halfWidth]];
    const stripes=[[-5.51,.21],[5.51,.21]];
    steps(terrace,0,[[-terrace.halfWidth,terrace.halfWidth]],[],granite);
    landing(granite,-terrace.halfWidth,terrace.halfWidth,14.2,backOf(terrace),terraceY);
    steps(stair,terraceY,full,[[0,.40],...stripes],stairGranite);
    landing(stairGranite,-stair.halfWidth,stair.halfWidth,upper.front,backOf(stair),middleY);
    steps(upper,middleY,split,[...stripes,[-median-.12,.16],[median+.12,.16]],stairGranite);
    landing(stairGranite,-upper.halfWidth,upper.halfWidth,14.2,backOf(upper),landingY);

    for(const side of [-1,1]) {
      const x=side*5.77;
      const breaks=[[stair.front+.26,terraceY],[stair.front,terraceY+stair.rise],
        [backOf(stair),middleY],[upper.front,middleY],[backOf(upper),landingY],[backOf(upper)-.53,landingY]];
      for(const h of [.54,.79]) for(let i=1;i<breaks.length;i++) {
        const [z0,y0]=breaks[i-1],[z1,y1]=breaks[i];
        tube([x,y0+h,z0],[x,y1+h,z1],h>.7?.032:.019);
      }
      for(const f of [stair,upper]) for(let i=0;i<f.count;i+=4) {
        const z=f.front-(i+.52)*f.depth, base=f===stair?terraceY:middleY, top=stepBase(f,i,base);
        tube([x,top,z],[x,top+.79,z],.025);
        box(rail,x,top+.013,z,.11,.026,.095);
      }
      for(const [z,y] of [breaks[0],breaks.at(-1)]) tube([x,y,z],[x,y+.79,z],.025);
    }
    const rails=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,10),rail,pipes.length);
    pipes.forEach((matrix,i)=>rails.setMatrixAt(i,matrix));rails.castShadow=rails.receiveShadow=true;
    group.add(rails);

    // The raised central planting bed divides the upper stairs. Its walls and soil follow the climb.
    const soil=finish(0x474236,.97), leaf=finish(0x42603d,.90), leafTop=finish(0x69834e,.84);
    leaf.side=leafTop.side=T.DoubleSide;
    const front=upper.front+.33, back=backOf(upper)+.02;
    const bedY=z=>middleY+.33+(landingY-middleY)*T.MathUtils.clamp((front-z)/(front-back),0,1);
    const yf=bedY(front),yb=bedY(back);
    box(granite,0,(middleY+yf)/2,front,median*2,yf-middleY,.15);
    quad(soil,[-median+.13,yf-.075,front],[median-.13,yf-.075,front],
      [median-.13,yb-.075,back],[-median+.13,yb-.075,back]);
    for(const sign of [-1,1]) {
      const xo=sign*median,xi=sign*(median-.13), l=Math.min(xo,xi),r=Math.max(xo,xi);
      const a=[xo,middleY-.05,front],b=[xo,middleY-.05,back],c=[xo,yb,back],d=[xo,yf,front];
      if(sign>0) quad(granite,a,b,c,d);else quad(granite,d,c,b,a);
      quad(nosing,[l,yf,front],[r,yf,front],[r,yb,back],[l,yb,back]);
    }
    box(nosing,0,yf+.008,front,median*2+.025,.048,.16);
    for(const [cx,cz,radius] of [[.06,front-.52,.99],[-.32,front-1.24,.83],[.32,back+.94,1.04],[-.20,back+.42,.80]]) {
      const base=bedY(cz)-.04;
      box(soil,cx,base+.08,cz,.19,.16,.19);
      for(let i=0;i<26;i++) {
        const angle=i*2.39996+cz, co=Math.cos(angle),si=Math.sin(angle);
        const len=radius*(.64+.36*(.5+.5*Math.sin(i*4.4+cx))), lift=(i%4)*.09+.44;
        const at=t=>[cx+co*len*t,base+.18+len*(lift*3.8*t-(lift+.18)*2.12*t*t),cz+si*len*t];
        for(let j=1;j<=14;j++) {
          const t=j/15,p=at(t),n=at(t+.042),s=len*(.09+.21*Math.sin(t*Math.PI));
          for(const side of [-1,1]) {
            const tip=[p[0]+co*s*.7-si*s*side,p[1]+.025-s*.32,p[2]+si*s*.7+co*s*side];
            const fold=[(p[0]+tip[0])/2,(p[1]+tip[1])/2+.035,(p[2]+tip[2])/2];
            quad(i%5===1?leafTop:leaf,p,fold,tip,n);
          }
        }
      }
    }

    const cube = new T.BoxGeometry();
    for (const [mat, matrices] of boxes) {
      const instances = new T.InstancedMesh(cube, mat, matrices.length);
      matrices.forEach((m, i) => instances.setMatrixAt(i, m));
      instances.castShadow = instances.receiveShadow = true;
      instances.name=mat.name;group.add(instances);
    }
    for (const [mat, vertices] of faces) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      geometry.computeVertexNormals();
      mesh(geometry, mat).name=mat.name;
    }
    const interior = lobby?.build(group, landingY);
    group.hasInteriorFloor = (x,z,floor="ground") => !!lobby?.inside(x,z,floor);
    group.interiorFloorAfterMove = (floor,fromX,x,z) => lobby ? lobby.escalators.nextFloor(floor,fromX,x,z) : "ground";
    group.animateEscalators = travel => interior?.animate(travel);
    group.traverse((part) => { if (part.isMesh) part.userData.landmark = "library"; });

    function stepY(flight, z) {
      const i = T.MathUtils.clamp(Math.floor((flight.front - z) / flight.depth) + 1, 0, flight.count);
      return i * flight.rise;
    }
    group.walkHeight = (x,z,floor="ground") => {
      if (group.hasInteriorFloor(x,z,floor)) return (landingY + lobby.escalators.height(x,floor)) * verticalScale;
      if (Math.abs(x) > terrace.halfWidth || z > terrace.front || z < 14.2) return 0;
      const inner=Math.abs(x)<=stair.halfWidth ? stepY(stair,z)+stepY(upper,z) : 0;
      return (stepY(terrace,z)+inner)*verticalScale;
    };
    group.canWalk=(x,z,floor="ground")=>{
      if (group.hasInteriorFloor(x,z,floor)) return interior.canWalk(x,z,floor);
      if (floor!=="ground") return false;
      // The terrace collision ends behind the central block, before the east-side trail and courts.
      if(z < -20.25) return true;
      // Once past the south end of the terrace, collision follows the curved wing itself.
      if(x>terrace.halfWidth) {
        if(x>19+radiusX+.25) return true;
        if(z<wingZ) return z< -18.68;
        return ((x-19)/(radiusX+.25))**2+((z-wingZ)/(radiusZ+.25))**2>1;
      }
      if(z>stair.front+.12) return true;
      if(z<doorZ+.16 || Math.abs(x)>stair.halfWidth-.20) return false;
      return Math.abs(x)>median+.12 || z>upper.front+.49 || z<backOf(upper)-.12;
    };
    return group;
  }

  window.CampusWalkBuildings = { buildLibrary };
})();
