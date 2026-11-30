// Library-local coordinates. The entrance faces +Z and the loans room is on the visitor's right.
(() => {
  const T = window.THREE;
  const upper = window.CampusLibraryUpper, third = window.CampusLibraryThird;
  const escalators = window.CampusLibraryEscalators;
  const layout = {
    doorZ: 14.4, doors: [-3.5, 3.5], vestibuleHalf: 5.85, hallHalf: 9.74,
    hallFront: 10.66, hallBack: 2.00, atriumBack: -2.85, atriumHeight: 9.05,
    loansRight: 20.20, loansBack: 3.12, loansFront: 10.40, loansHeight: 2.79,
    passage: [6.42, 9.30],
  };
  const stops = {
    ...upper.stops,
    ...third.stops,
    "library-doors": {place: "图书馆 · 门外平台", hint: "从打开的玻璃门进去，穿过门厅到一楼大厅", section: "library",
      x: -16.05, z: 3.5, look: [-8.2, 3.43, 3.5]},
    "library-lobby": {place: "图书馆 · 一楼大厅", hint: "从书展左侧绕到扶梯可上二、三楼，右侧通往借阅服务区", section: "library",
      x: -10.22, z: .63, look: [-3.08, 4.06, -.11]},
    "library-loans": {place: "图书馆 · 借阅服务区", hint: "这里有弧形服务台和自助借还机，沿左侧开口可回到大厅", section: "library",
      x: -7.49, z: 11.88, look: [-6.35, 3.36, 17.9]},
  };

  function inside(x, z, floor = "ground") {
    if (floor === "upper") return upper.inside(x,z,floor);
    if (floor === "third") return third.inside(x,z);
    if (floor !== "ground") return escalators.inside(x,z,floor);
    if (upper.inside(x,z,"ground")) return true;
    const p = Math.abs(x);
    if (z >= layout.hallFront) return z <= layout.doorZ + .29 && p < layout.vestibuleHalf - .16;
    if (z > layout.hallBack + .13 && p < layout.hallHalf - .13) return true;
    return x >= layout.hallHalf - .13 && x < layout.loansRight - .15 &&
      z > layout.loansBack + .14 && z < layout.loansFront - .12;
  }

  function region(x, z, floor = "ground") {
    if (floor === "third") return third.region(x,z);
    const ride=escalators.rides[floor];
    if (ride) return ride.flight.stop;
    const upstairs = upper.region(x,z,floor);
    if (upstairs) return upstairs;
    if (x >= layout.hallHalf + .25 && inside(x, z)) return "library-loans";
    if (z < layout.doorZ - .13 && inside(x, z)) return "library-lobby";
    return null;
  }

  const standard = (color, roughness, metalness = 0) => new T.MeshStandardMaterial({color, roughness, metalness});

  function texturedMaterial(color, finish = "wall") {
    const mat = standard(color, {wall: .83, floor: .34, wood: .56}[finish]);
    mat.envMapIntensity = finish === "floor" ? .25 : .12;
    mat.onBeforeCompile = shader => {
      shader.vertexShader = "varying vec3 vLibraryStone;\n" + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        vec4 stone = vec4(position, 1.);
        #ifdef USE_INSTANCING
          stone = instanceMatrix * stone;
        #endif
        vLibraryStone = stone.xyz;`);
      shader.fragmentShader = `
        varying vec3 vLibraryStone;
        float libraryGrain(vec3 p) {
          p = fract(p * vec3(.1031, .1030, .0973));
          p += dot(p, p.yxz + 33.33);
          return fract((p.x+p.y)*p.z);
        }
        float libraryJoint(float t, float size) {
          return abs(fract(t/size+.5)-.5)*size;
        }
        float libraryMottle(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f*f*(3.-2.*f);
          return mix(mix(libraryGrain(vec3(i,5.)),libraryGrain(vec3(i+vec2(1,0),5.)),u.x),
                     mix(libraryGrain(vec3(i+vec2(0,1),5.)),libraryGrain(vec3(i+1.,5.)),u.x),u.y);
        }
        ` + shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec3 p = vLibraryStone;
        float grain = (libraryGrain(floor(p * 213.)) - .5) * (1. - smoothstep(.46, 1.4, length(fwidth(p * 213.))));
        ${finish === "floor" ? `
          float joint = min(libraryJoint(p.x+.017,.51), libraryJoint(p.z+.03,.53));
          float seam = smoothstep(.0005, .005 + .32*max(fwidth(p.x),fwidth(p.z)), joint);
          float runner = 1.-smoothstep(.47,.49,abs(p.x));
          float border = 1.-smoothstep(.74,.76,abs(p.x));
          float rule = min(abs(abs(p.x)-3.18),libraryJoint(p.z-3.24,2.12));
          float bands = max(max(runner*.68,border*.31),.64*(1.-smoothstep(.022,.037,rule)));
          float dark = bands*smoothstep(1.8,2.2,p.z)*(1.-smoothstep(8.9,10.5,p.z))*(1.-smoothstep(9.5,9.71,abs(p.x)));
          float light = 1. + .15*exp(-dot((p.xz-vec2(3.1,12.6))*vec2(.33,.48),(p.xz-vec2(3.1,12.6))*vec2(.33,.48)));
          float flecks = libraryGrain(floor(p*81.))-.5;
          float tile = libraryGrain(vec3(floor((p.x+.272)/.51),0.,floor((p.z+.295)/.53)));
          diffuseColor.rgb *= (1.+grain*.66+flecks*.15) * (.94 + tile*.12) * (.72+.28*seam) * (1.-dark) * light;` : finish === "wood" ? `
          vec2 along = vec2(p.x+p.z*.8,p.y);
          float knots = libraryMottle(along*vec2(6.,1.5));
          float wood = libraryMottle(along*vec2(81.,7.)+knots*2.1);
          diffuseColor.rgb *= .82 + .30*knots + .16*wood + grain*.15;` : `
          vec2 across = vec2(p.x-p.z,p.y);
          float wash = libraryMottle(across*vec2(5.8,2.2));
          float vein = libraryMottle(across*vec2(34.,7.5)+wash*3.3);
          float panel = smoothstep(.001,.010,libraryJoint(p.y+.04,.81));
          diffuseColor.rgb *= (.86+.14*panel) * (.83+grain*.22+wash*.22+vein*.115);`}
        `);
    };
    mat.customProgramCacheKey = () => "library-surface-" + finish;
    return mat;
  }

  function signMaterial(width, height, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ink = canvas.getContext("2d");
    paint(ink, width, height);
    const map = new T.CanvasTexture(canvas);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({map, toneMapped: false});
  }

  function build(parent, floorY) {
    const group = new T.Group();
    group.name = "图书馆一楼门厅与借阅区";
    group.position.y = floorY;
    parent.add(group);
    const {doorZ, doors, vestibuleHalf, hallHalf, hallFront, hallBack, atriumBack, atriumHeight,
      loansRight, loansBack, loansFront, loansHeight, passage} = layout;
    const obstacles = [], batches = new Map();
    const dummy = new T.Object3D();
    const cube = new T.BoxGeometry();
    const plaster = standard(0xd7d9d1, .88), ceiling = standard(0xdfdfda, .83);
    ceiling.emissive.setHex(0x777d81); ceiling.emissiveIntensity = .36;
    const rose = texturedMaterial(0xb18576), deepRose = texturedMaterial(0x865f56), gray = texturedMaterial(0xa9a8a3);
    const floor = texturedMaterial(0xaeaead, "floor");
    const wood = texturedMaterial(0x5b392e, "wood"), edgeWood = texturedMaterial(0x814d35, "wood");
    const black = standard(0x252a2a, .57), silver = standard(0xb4bcb9, .37, .55);
    const deskMetal = standard(0xaeb4ae, .43, .36), deskPanel = standard(0xc2c7c0,.59,.22);
    const grayTrim = standard(0x9b9f98,.83);
    const green = standard(0x31664c, .55), blue = standard(0x3c6f91, .62), white = standard(0xe1e0da, .52);
    const glass = standard(0x9fbdba, .19, .17);
    Object.assign(glass, {transparent: true, opacity: .20, depthWrite: false});
    const lamp = new T.MeshBasicMaterial({color: 0xf4f2e7, toneMapped: false});

    function box(mat, x, y, z, w, h, d, yaw = 0, tilt = 0) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(tilt, yaw, 0, "YXZ");
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      if (!batches.has(mat)) batches.set(mat, []);
      batches.get(mat).push(dummy.matrix.clone());
    }
    function solid(mat, x, y, z, w, h, d, yaw = 0) {
      box(mat, x, y, z, w, h, d, yaw);
      obstacles.push({x, z, halfW: w / 2 + .125, halfD: d / 2 + .125, c: Math.cos(yaw), s: Math.sin(yaw)});
    }
    function wall(mat, x0, x1, z0, z1, top) {
      solid(mat, (x0 + x1) / 2, top / 2, (z0 + z1) / 2, x1 - x0, top, z1 - z0);
    }
    function panel(name, mat, x, y, z, w, h, yaw = 0) {
      const part = new T.Mesh(new T.PlaneGeometry(w, h), mat);
      part.position.set(x, y, z); part.rotation.y = yaw; part.name = name;
      group.add(part);
    }
    function slab(name, mat, x0, x1, z0, z1, y) {
      const geom = new T.PlaneGeometry(x1 - x0, z1 - z0);
      geom.rotateX(-Math.PI / 2); geom.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
      const mesh = new T.Mesh(geom, mat);
      mesh.name = name; mesh.receiveShadow = true;
      group.add(mesh);
    }
    function nameplate(text, matColor = "#275345", inkColor = "#eff1e4") {
      return signMaterial(512, 144, (ctx, w, h) => {
        ctx.fillStyle = matColor; ctx.fillRect(0, 0, w, h);
        ctx.font = 'bold 75px "Microsoft YaHei", sans-serif';
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = inkColor; ctx.fillText(text, w / 2, h / 2 + 3, w - 46);
      });
    }
    function fixture(x, y, z, w, d) {
      box(grayTrim, x, y, z, w+.037, .068, d+.027);
      box(white, x, y-.030, z, w, .038, d);
      box(lamp, x, y-.050, z, w-.026, .010, d-.016);
    }
    function planter(x, z, size, phase) {
      const pot = new T.Mesh(new T.CylinderGeometry(.18*size,.136*size,.33*size,8), white);
      pot.position.set(x,.165*size,z); pot.castShadow = pot.receiveShadow = true; group.add(pot);
      obstacles.push({x,z,halfW:.17*size+.125,halfD:.17*size+.125,c:1,s:0});
      const verts = [], colors = [];
      const tint = new T.Color();
      for (let i = 0; i < 53; i++) {
        const a = i*2.39996 + phase, c = Math.cos(a), s = Math.sin(a);
        const radius = (.10 + .31 * Math.sqrt((i+.5)/53)) * size;
        const y = (.62 + .44*(.5+.5*Math.sin(i*1.11+phase)) - radius*.38) * size;
        const len = (.083 + .070*(.5+.5*Math.cos(i*2.9))) * size;
        const w = len*.34, cx = x+c*radius, cz = z+s*radius;
        const base = [cx-c*len*.3,y-.05*size,cz-s*len*.3];
        const ridge = [cx+c*len*.26,y+.024*size,cz+s*len*.26];
        const tip = [cx+c*len,y-.069*size,cz+s*len];
        const left = [ridge[0]-s*w,y-.013*size,ridge[2]+c*w];
        const right = [ridge[0]+s*w,y-.019*size,ridge[2]-c*w];
        verts.push(...base,...left,...ridge,...left,...tip,...ridge,...base,...ridge,...right,...right,...ridge,...tip);
        tint.setHex([0x3a523a,0x506749,0x4a6137,0x63764a,0x718451][i%5]);
        for (let k = 0; k < 12; k++) colors.push(tint.r,tint.g,tint.b);
      }
      const shape = new T.BufferGeometry();
      shape.setAttribute("position",new T.Float32BufferAttribute(verts,3));
      shape.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      shape.computeVertexNormals();
      const foliage = new T.Mesh(shape,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
      foliage.castShadow = foliage.receiveShadow = true; group.add(foliage);
      box(wood,x,.45*size,z,.045*size,.29*size,.049*size);
      box(deepRose,x,.315*size,z,.245*size,.022*size,.245*size);
    }

    // The same floor and opening dimensions drive both the meshes and the walking boundary.
    slab("图书馆门厅石地坪", floor, -vestibuleHalf, vestibuleHalf, hallFront, 14.26, 0);
    slab("图书馆大厅花岗岩地坪", floor, -hallHalf, hallHalf, atriumBack, hallFront, 0);
    slab("借阅服务区地坪", floor, hallHalf, loansRight, loansBack, loansFront, 0);
    box(black, 0, .005, 13.94, 10.38, .016, .48);
    for (let i = 0; i < 11; i++) box(silver, 0, .014, 13.73 + i * .044, 10.37, .004, .006);
    for (const side of [-1, 1]) {
      wall(plaster, side * vestibuleHalf - .09, side * vestibuleHalf + .09, hallFront, 14.25, 2.75);
      wall(gray, side < 0 ? -hallHalf : vestibuleHalf, side < 0 ? -vestibuleHalf : hallHalf,
        hallFront - .09, hallFront + .08, 2.75);
      box(gray, side * vestibuleHalf, .078, (hallFront + 14.25) / 2, .21, .156, 14.25 - hallFront);
    }
    box(ceiling, 0, 2.74, (hallFront + 14.25) / 2, 11.9, .19, 14.25 - hallFront);
    for (const x of [-4.68, -2.36, 0, 2.36, 4.68]) fixture(x, 2.619, 12.15, .84, .19);
    for (let i = 0; i < 10; i++) {
      const x = (i - 4.5) * 1.16;
      solid(silver, x, .37, 11.52, .17, .74, .69);
      box(black, x, .748, 11.52, .181, .044, .70);
      box(green, x, .778, 11.77, .085, .007, .083);
      box(black, x, .073, 11.52, .218, .075, .72);
      box(glass, x, .53, 11.48, .035, .37, .247);
      box(white, x, .593, 11.871, .075, .043, .006);
    }

    const thirdGallery=third.layout.gallery, thirdLevel=third.layout.level;
    wall(gray,-hallHalf-.16,-hallHalf,atriumBack,thirdGallery.back,atriumHeight);
    wall(gray,-hallHalf-.16,-hallHalf,thirdGallery.front,hallFront,atriumHeight);
    wall(gray,-hallHalf-.16,-hallHalf,thirdGallery.back,thirdGallery.front,thirdLevel-.13);
    const {gallery,level: upperLevel,ceiling: upperCeiling,foot} = upper.layout;
    wall(gray, hallHalf, hallHalf + .16, atriumBack, gallery.back, atriumHeight);
    wall(gray, hallHalf, hallHalf + .16, gallery.front, passage[0], atriumHeight);
    wall(gray, hallHalf, hallHalf + .16, gallery.back, gallery.front, upperLevel-.13);
    box(gray, hallHalf+.08, (upperCeiling+atriumHeight)/2, (gallery.back+gallery.front)/2,
      .16, atriumHeight-upperCeiling, gallery.front-gallery.back);
    wall(gray, hallHalf, hallHalf + .16, passage[1], hallFront, atriumHeight);
    box(gray, hallHalf + .08, (loansHeight + atriumHeight) / 2, (passage[0] + passage[1]) / 2,
      .16, atriumHeight - loansHeight, passage[1] - passage[0]);
    for (const z of passage) wall(rose, hallHalf - .16, hallHalf + .19, z - .10, z + .10, loansHeight);
    panel("借阅入口指示", nameplate("借阅服务"), hallHalf - .13, loansHeight + .22, (passage[0] + passage[1]) / 2,
      1.58, .32, -Math.PI / 2);
    box(ceiling, 0, atriumHeight+.03, (atriumBack + hallFront) / 2, 19.6, .18, hallFront - atriumBack);
    box(plaster, 0, atriumHeight / 2, atriumBack-.05, 19.5, atriumHeight, .14);
    box(gray, 0, (loansHeight + atriumHeight) / 2, hallFront + .09, 11.7, atriumHeight - loansHeight, .16);

    // The salmon-colored frame and upper rail sit behind the exhibit wall in the hall photos.
    for (const x of [-8.72, -5.90, -2.61, 2.61, 5.90, 8.72]) {
      solid(rose, x, atriumHeight / 2, 3.43, .47, atriumHeight, .47);
      box(deepRose, x, .075, 3.43, .51, .15, .51);
    }
    for (const y of [3.00,6.43]) box(rose,0,y,3.43,17.95,.72,.51);
    // Leave the opening at the north end of the screen clear for the lower landing.
    for (let i = -7; i <= 7; i++) {
      const x = i * 1.27;
      const from = Math.max(x-.622,foot.right);
      if (from >= x+.622) continue;
      box(glass,(from+x+.622)/2,1.27,hallBack,x+.622-from,2.54,.022);
      box(silver,from,1.27,hallBack,.029,2.54,.035);
    }
    box(silver,(foot.right+hallHalf)/2,2.55,hallBack,hallHalf-foot.right,.055,.056);
    box(silver,(foot.right+hallHalf)/2,.86,hallBack,hallHalf-foot.right,.032,.044);
    box(glass,(foot.left+foot.right)/2,.67,foot.back,foot.right-foot.left,1.15,.024);
    box(silver,(foot.left+foot.right)/2,1.25,foot.back,foot.right-foot.left,.042,.041);
    for (const x of [-9.51,-8.42,-7.29,-6.18]) box(silver,x,.64,foot.back,.035,1.28,.045);

    for (const x of [-7.4, 7.4]) {
      for (const z of [4.65, 8.51]) {
        solid(gray, x, atriumHeight/2, z, .46, atriumHeight, .51);
        box(deepRose, x, .078, z, .49, .155, .54);
      }
    }
    for (const x of [-7.25, -3.65, 0, 3.65, 7.25]) fixture(x, atriumHeight - .11, 6.8, .15, 1.82);

    const display = signMaterial(1024, 570, (ctx, w, h) => {
      const fade = ctx.createLinearGradient(0, 0, w, h);
      fade.addColorStop(0, "#10214b"); fade.addColorStop(1, "#21587e");
      ctx.fillStyle = fade; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#102c47"; ctx.fillRect(0, 375, w, h-375);
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        ctx.beginPath(); ctx.strokeStyle = `rgba(134,211,229,${.10+i*.012})`;
        ctx.moveTo(0, 260 + i * 10);
        ctx.bezierCurveTo(325, 327 + i*12, 570, 110 + i*21, 1024, 206 + i*9); ctx.stroke();
      }
      ctx.textAlign = "center"; ctx.fillStyle = "#fff2d4";
      ctx.font = 'bold 92px STKaiti, KaiTi, "Microsoft YaHei", serif'; ctx.fillText("扬帆索源", 512, 202);
      ctx.font = '32px "Microsoft YaHei", sans-serif'; ctx.fillText("阅见江河", 512, 261);
      ctx.fillStyle = "#b9d3db"; ctx.font = '24px "Microsoft YaHei", sans-serif';
      for (const [i, label] of ["座位使用情况", "近一个月借还情况", "新书通报"].entries()) {
        const x = 172 + i * 340;
        ctx.fillText(label, x, 466);
        ctx.fillStyle = "#5385a0"; ctx.fillRect(x - 40, 492, 80, 3); ctx.fillStyle = "#b9d3db";
      }
      ctx.fillStyle = "#0b1c2b";
      for (let i = 1; i < 4; i++) ctx.fillRect(i*w/4, 0, 1.5, h);
      for (let i = 1; i < 3; i++) ctx.fillRect(0, i*h/3, w, 1.5);
    });
    solid(rose, 0, 1.62, 3.45, 4.61, 3.24, .41);
    // The screen stands in front of the stone lintel and spans part of the gallery opening above it.
    box(black, 0, 2.65, 3.704, 4.91, 2.82, .086);
    panel("一楼大厅拼接屏", display, 0, 2.65, 3.750, 4.83, 2.74);

    const bookColors = [0x28436c, 0x668998, 0x345656, 0x9e382e, 0xcdc0a4, 0x6c5637, 0x49666f, 0xb4c1c2, 0x6e312b];
    const covers = bookColors.map(color => standard(color, .76));
    const paper = standard(0xe4dcca, .85);
    solid(wood, -.30, .334, 5.53, 4.12, .668, .72);
    box(edgeWood, -.30, .683, 5.53, 4.18, .060, .77);
    for (let i = 0; i < 9; i++) {
      const x = -2.13 + i * .46;
      box(edgeWood, x, .35, 5.90, .424, .56, .024);
      box(black, x + (i % 2 ? -.15 : .15), .497, 5.917, .020, .088, .021);
    }
    for (let row = 0; row < 2; row++) for (let i = 0; i < 19; i++) {
      const n = row * 19 + i, x = -2.25 + i*.215 + .011 * Math.sin(n*4.19);
      const z = 5.78 - row * .31, h = .162 + .108 * (.5 + .5*Math.sin(n*3.1));
      const y = .726 + h / 2 + row * .085, w = .13 + .041 * (.5 + .5*Math.sin(n*2.35));
      const cover = covers[(i*3 + row*5 + Math.floor(i/3)) % covers.length];
      box(paper, x, y, z, w*.92, h*.96, .025, 0, -.20);
      box(cover, x, y, z + .017, w, h, .008, 0, -.20);
      box(paper, x, y + h*.191, z + .036, w*.69, .012, .002, 0, -.20);
      box(paper, x, y + h*.103, z + .033, w*.43, .005, .002, 0, -.20);
      if (i % 3 === 1) box(edgeWood, x - w*.27, y - h*.14, z + .022, .022, .047, .003, 0, -.20);
      box(cover, x, y - h*.05, z - .021, w, h, .008, 0, -.20);
    }
    box(edgeWood, -.30, .731, 5.46, 4.07, .051, .24);
    const titleBoard=signMaterial(344,464,(ctx,w,h)=>{
      ctx.fillStyle="#e9f1e5";ctx.fillRect(0,0,w,h);
      ctx.fillStyle="#178d9d";ctx.fillRect(0,h-55,w,55);
      ctx.textAlign="center";
      ctx.font='bold 51px "Microsoft YaHei", sans-serif';ctx.fillStyle="#176577";
      ctx.fillText("峡江学脉",w/2,94);ctx.fillText("求索书香",w/2,156);
      ctx.font='24px "Microsoft YaHei", sans-serif';ctx.fillStyle="#534638";
      ctx.fillText("三峡大学教职工著作",w/2,228);
      ctx.font='bold 43px "Microsoft YaHei", sans-serif';ctx.fillStyle="#98493c";
      ctx.fillText("主题书展",w/2,286);
      ctx.font='25px "Microsoft YaHei", sans-serif';ctx.fillStyle="#534638";
      ctx.fillText("水利水电类",w/2,330);ctx.fillText("4月16日—4月30日",w/2,372);
    });
    solid(black,-2.23,.021,5.99,.39,.042,.28);
    box(black,-2.23,.49,5.99,.041,.96,.039);
    box(black,-2.23,1.15,5.99,.62,.82,.036);
    panel("峡江学脉求索书香书展立牌",titleBoard,-2.23,1.15,6.010,.607,.805);

    for (const x of [-4.36, 4.36]) {
      solid(wood, x, .66, 3.75, 1.98, 1.32, .44);
      for (const y of [.24, .56, .88, 1.20]) {
        box(edgeWood, x, y, 4.024, 1.96, .047, .29);
        for (let i = 0; i < 9; i++) box(covers[(i*4 + Math.round(y*91)) % covers.length],
          x - .81 + i*.20, y + .104, 3.999, .157, .182, .048, 0, -.23);
      }
    }
    planter(-6.76, 3.99, 1.04, .2);
    planter(6.82, 3.99, .96, 2.5);

    wall(plaster, hallHalf, loansRight, loansBack - .10, loansBack, loansHeight);
    wall(plaster, hallHalf, loansRight, loansFront, loansFront + .12, loansHeight);
    wall(white, loansRight, loansRight + .12, loansBack, loansFront, loansHeight);
    box(ceiling, (hallHalf + loansRight + .10) / 2, loansHeight + .03, (loansBack + loansFront) / 2,
      loansRight - hallHalf - .10, .16, loansFront - loansBack);
    for (const z of [loansBack+.016,loansFront-.016]) {
      box(grayTrim, (hallHalf + loansRight) / 2, .071, z, loansRight-hallHalf, .142, .056);
      box(white, (hallHalf + loansRight) / 2, 2.43, z, loansRight-hallHalf, .32, .078);
    }
    const daylight = new T.MeshBasicMaterial({color:0xd3dfdf,toneMapped:false});
    const lightwell = new T.MeshBasicMaterial({color:0xb9c5bc,toneMapped:false});
    for (let i = 0; i < 9; i++) {
      const z = 3.53 + i * .805;
      box(daylight, loansRight-.028, 1.69, z, .019, 1.55, .781);
      box(lightwell, loansRight-.044, 1.23, z, .018, .51, .755);
      box(daylight, loansRight-.056, 1.27, z+.159, .010, .42, .18);
      box(daylight, loansRight-.056, 1.27, z-.176, .010, .42, .24);
      box(glass, loansRight-.089, 1.69, z, .020, 1.55, .781);
      box(silver, loansRight-.125, 1.72, z-.398, .067, 1.67, .041);
      box(silver, loansRight-.129, 1.90, z, .068, .033, .79);
      box(gray, loansRight-.17, .93, z, .23, .063, .79);
    }
    for (const z of [4.29, 6.77, 9.28]) {
      fixture(14.96, loansHeight-.106, z, 2.01, .122);
      fixture(18.57, loansHeight-.106, z, 1.14, .122);
    }
    for (const x of [12.06, 14.86, 17.66]) box(ceiling, x, loansHeight-.092, 6.76, .25, .29, 7.27);

    for (let bay = 0; bay < 13; bay++) {
      const at = (bay - 6) * .123, c = Math.cos(at), s = Math.sin(at);
      const x = 17.92 - 2.12*c, z = 6.69 + 2.12*s;
      solid(deskMetal, x, .32, z, .43, .64, .283, at);
      box(black, x + .017, .034, z, .444, .067, .284, at);
      box(gray, x, .667, z, .548, .076, .285, at);
      box(deskPanel, x-.225*c, .345, z+.225*s, .010, .49, .263, at);
      for (let i=0;i<6;i++) box(grayTrim, x-.232*c, .152+i*.052, z+.232*s, .005, .004, .186, at);
      if (bay % 3 === 1) {
        box(black, x + .13, .825, z, .038, .204, .243, at);
        box(blue, x + .099, .829, z, .024, .138, .200, at);
        box(black, x + .14, .725, z, .12, .027, .075, at);
        box(paper, x + .016, .711, z+.084, .103, .010, .055, at);
      }
    }
    for (const [text, z] of [["借书处", 5.70], ["还书处", 7.71]]) {
      box(silver, 16.09, 2.36, z, .025, .54, .024);
      panel(text, nameplate(text, "#deddd1", "#34483c"), 16.05, 2.04, z, .675, .22, -Math.PI / 2);
    }
    for (const z of [8.45, 9.29]) {
      solid(blue, 19.59, .352, z, .48, .704, .58);
      box(black, 19.59, .73, z, .53, .057, .59);
      box(black, 19.61, .915, z, .052, .232, .30);
      box(blue, 19.577, .921, z, .010, .155, .246);
      solid(white, 19.59, .251, z + .355, .48, .502, .183);
      box(black, 19.35, .523, z+.352, .044, .024, .11);
      box(silver, 19.346, .253, z, .018, .36, .44);
    }
    panel("图书自助借还指示", nameplate("图书自助借还"), 20.001, 2.16, 8.88, 1.63, .28, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const x = 11.85 + i*.55, z = 3.74;
      solid(white, x, .318, z, .31, .636, .31);
      box(green, x, .740, z, .343, .23, .15, 0, -.26);
      box(black, x, .761, z+.082, .282, .153, .012, 0, -.26);
      box(blue, x, .776, z+.093, .245, .103, .007, 0, -.26);
      box(green, x, .477, z+.163, .082, .095, .008);
    }
    panel("书目检索指示", nameplate("书目检索"), 12.95, 1.58, 3.192, 1.52, .29);
    planter(19.53, 4.16, .78, 1.6);

    const kit={box,slab,panel,nameplate,fixture,plaster,ceilingMaterial:ceiling,gray,silver,black,glass,white,wood,edgeWood,lamp};
    const secondFloor=upper.build(group,kit), thirdFloor=third.build(group,kit);
    const animate=escalators.build(group,kit);

    for (const [name, x, z] of [["大厅漫射灯", .2, 6.8], ["借阅区漫射灯", 16.70, 7.24]]) {
      const loan = x > hallHalf;
      const light = new T.PointLight(loan ? 0xf8f5ea : 0xfff1dd, loan ? 1.27 : 1.12, loan ? 7.7 : 11.4, 1.5);
      light.name = name; light.position.set(x, loan ? 2.23 : 4.92, z);
      group.add(light);
    }

    for (const [mat, matrices] of batches) {
      const batch = new T.InstancedMesh(cube, mat, matrices.length);
      matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
      batch.castShadow = !mat.transparent && mat !== lamp;
      batch.receiveShadow = !mat.transparent && mat !== lamp;
      group.add(batch);
    }

    return {
      animate,
      canWalk(x, z, floor) {
        if (!inside(x,z,floor)) return false;
        if (floor === "upper") return secondFloor.canWalk(x,z);
        if (floor === "third") return thirdFloor.canWalk(x,z);
        if (floor !== "ground") return true;
        if (Math.abs(z - doorZ) <= .26 && !doors.some(cx => Math.abs(x - cx) < .64)) return false;
        if (z > doorZ - .91 && z < doorZ + .16 && doors.some(cx => Math.abs(Math.abs(x - cx) - .817) < .16)) return false;
        return !obstacles.some(({x: u, z: v, halfW, halfD, c, s}) => {
          const dx = x-u, dz = z-v;
          return Math.abs(c*dx-s*dz) < halfW && Math.abs(s*dx+c*dz) < halfD;
        });
      },
    };
  }

  window.CampusLibraryLobby = {layout,stops,inside,region,build,upper,third,escalators};
})();
