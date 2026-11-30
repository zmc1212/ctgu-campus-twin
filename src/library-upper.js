// X runs across the library and Z points towards the entrance. Heights are above the lobby floor.
(() => {
  const T = window.THREE, escalators = window.CampusLibraryEscalators;
  const room = {left: 9.74, right: 22.92, back: -2.57, front: 7.66};
  const gallery = {left: -9.59, right: room.left, back: 1.58, front: 3.16};
  const [flight, nextFlight] = escalators.flights;
  const foot = {left: -9.59, right: flight.bottom, back: -1.51, front: 2.22};
  const landing = {left: flight.top, right: nextFlight.bottom, back: -1.51, front: gallery.back};
  const {lanes,guard,laneAt} = escalators;
  const level = escalators.second, ceiling = 6.33;
  const layout = {room, gallery, level, ceiling, foot, flight, lanes};

  const stops = {
    "library-escalator": {place: "图书馆 · 一楼扶梯口", hint: "向前上扶梯。到二楼可继续上三楼，也可右转去现刊阅览区", section: "library",
      x: -lanes.up, z: -7.74, look: [-lanes.up, 5.22, 1.7]},
    "library-upper-gallery": {place: "图书馆 · 二楼走廊", hint: "沿中庭栏杆去现刊阅览区，回到扶梯平台可继续上三楼", section: "library", floor: "upper",
      x: -2.34, z: 2.10, look: [-2.22, 5.69, 10.4]},
    "library-upper-escalator": {place: "图书馆 · 二楼扶梯口", hint: "向前踏上上行梯，到三楼后从平台右侧进入中庭走廊", section: "library", floor: "upper",
      x: -lanes.up, z: 1.32, look: [-lanes.up, 7.65, 8.28]},
    "library-reading-room": {place: "图书馆 · 二楼现刊阅览区", hint: "可沿期刊架之间的通道走到窗边阅览桌，回头可返回中庭走廊", section: "library", floor: "upper",
      x: -3.11, z: 11.89, look: [-3.68, 5.79, 20.95]},
  };

  const inFoot = (x, z) => x > foot.left+.14 && x <= foot.right && z > foot.back+.15 && z < foot.front;
  function inside(x, z, floor) {
    if (floor === "ground") return inFoot(x,z);
    if (x >= room.left+.14 && x < room.right-.17 && z > room.back+.16 && z < room.front-.16) return true;
    if (x > gallery.left+.15 && x < room.left+.14 && z > gallery.back+.13 && z < gallery.front-.14) return true;
    return x >= landing.left && x <= landing.right && z > landing.back+.13 && z <= gallery.back+.13 &&
      ((x > landing.left+.13 && x < landing.right-.13) || !!laneAt(z));
  }

  function region(x, z, floor) {
    if (floor === "upper") {
      if (x > room.left+.35) return "library-reading-room";
      return x>1.18 && x<=landing.right && z<gallery.back ? "library-upper-escalator" : "library-upper-gallery";
    }
    if (inFoot(x,z)) return "library-escalator";
    return null;
  }

  function build(group, kit) {
    const {box, slab, panel, nameplate, fixture, plaster, ceilingMaterial, gray, silver, black, glass, white, wood, edgeWood, lamp} = kit;
    const local = new T.Group();
    local.name = "图书馆扶梯与二楼阅览区";
    group.add(local);
    const blocks = [];
    function furnishing(mat,x,y,z,w,h,d) {
      box(mat,x,y,z,w,h,d);
      blocks.push({x,z,rx:w/2+.13,rz:d/2+.13});
    }
    const standard = (color,roughness,metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
    const roomFloor = standard(0xb0aaa0,.39);
    const grayMetal = standard(0xb6b9ae,.55,.29);
    const green = standard(0x51785a,.68);
    const paper = standard(0xdad6c7,.86);
    const purple = standard(0x686075,.62);
    const tiles = new T.MeshStandardMaterial({color:0xb1a99d,roughness:.57,envMapIntensity:.18});
    tiles.onBeforeCompile = shader => {
      shader.vertexShader = "varying vec2 upperTile;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nupperTile=position.xz;");
      shader.fragmentShader = "varying vec2 upperTile;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 tiles=upperTile/.43;
        vec2 joint=abs(fract(tiles+.5)-.5)*.43;
        vec2 grain=floor(upperTile*141.);
        float fleck=fract(sin(dot(grain,vec2(83.54,27.61)))*17813.38);
        float shade=fract(sin(dot(floor(tiles+.5),vec2(51.04,12.68)))*3267.50);
        diffuseColor.rgb *= (.92+shade*.12+(fleck-.5)*.21)
          *(.79+.21*smoothstep(.001,.004+length(fwidth(upperTile))*.34,min(joint.x,joint.y)));
      `);
    };
    tiles.customProgramCacheKey = () => "library-upper-tile";

    function deck(name, rect, finish) {
      const {left,right,back,front} = rect;
      box(roomFloor,(left+right)/2,level-.116,(back+front)/2,right-left,.194,front-back);
      slab(name,finish,left,right,back,front,level);
    }
    deck("图书馆二楼回廊地坪",gallery,tiles);
    deck("图书馆二楼扶梯平台",landing,tiles);
    deck("图书馆二楼阅览区地坪",room,tiles);

    function railing(from, to, z) {
      const span=to-from;
      box(silver,(from+to)/2,level+.76,z,span,.052,.049);
      box(silver,(from+to)/2,level+.28,z,span,.031,.031);
      box(glass,(from+to)/2,level+.503,z,span,.435,.037);
      const posts=Math.ceil(span/.80);
      for (let i=0;i<=posts;i++) box(silver,from+i*span/posts,level+.39,z,.042,.78,.047);
    }
    railing(gallery.left,gallery.right,gallery.front-.025);
    railing(gallery.left,landing.left,gallery.back+.018);
    railing(landing.right,gallery.right,gallery.back+.018);
    railing(landing.left,landing.right,landing.back+.02);
    for (const x of [landing.left+.02,landing.right-.02]) {
      for (const [a,b] of [[landing.back+.04,lanes.down-guard],[lanes.down+guard,lanes.up-guard],[lanes.up+guard,gallery.back-.10]]) {
        box(silver,x,level+.76,(a+b)/2,.05,.05,b-a);
        box(glass,x,level+.45,(a+b)/2,.03,.55,b-a);
      }
    }
    box(gray,gallery.left-.05,level+.52,(gallery.back+gallery.front)/2,.16,1.04,gallery.front-gallery.back);

    box(silver,-6.28,2.12,2.73,.031,.70,.038);
    box(black,-6.28,1.70,2.733,1.36,.343,.046);
    panel("图书馆扶梯指引",nameplate("↑  二楼、三楼"),-6.28,1.70,2.758,1.32,.32);
    for (const x of [6.53,7.43]) box(silver,x,level+2.35,2.91,.024,.33,.027);
    box(black,6.98,level+2.08,2.916,1.88,.366,.044);
    panel("图书馆二楼走廊指引",nameplate("2F  现刊阅览区 →"),6.98,level+2.08,2.94,1.85,.344);
    box(gray,.88,level+1.53,landing.back+.03,1.30,.29,.049);
    panel("图书馆二楼下行指引",nameplate("← 一楼大厅"),.88,level+1.53,landing.back+.057,1.24,.25);
    box(silver,2.90,level+2.48,lanes.up,.029,.60,.029);
    box(black,2.90,level+2.14,lanes.up,.041,.31,1.25);
    panel("图书馆通往三楼指引",nameplate("↑  三楼书库"),2.876,level+2.14,lanes.up,1.21,.275,-Math.PI/2);
    panel("图书馆二楼阅览区门牌",nameplate("现刊阅览区"),room.left-.095,level+2.20,2.36,1.39,.295,-Math.PI/2);

    const midX=(room.left+room.right)/2, midZ=(room.back+room.front)/2;
    const roomHeight=ceiling-level;
    box(ceilingMaterial,midX,ceiling+.035,midZ,room.right-room.left,.115,room.front-room.back);
    box(plaster,midX+.055,level+roomHeight/2,room.back-.065,room.right-room.left-.11,roomHeight,.13);
    box(plaster,midX+.055,level+roomHeight/2,room.front+.065,room.right-room.left-.11,roomHeight,.13);
    box(plaster,room.right+.059,level+roomHeight/2,midZ,.119,roomHeight,room.front-room.back);
    for (const z of [room.back+.016,room.front-.016]) {
      box(gray,midX,level+.063,z,room.right-room.left,.126,.052);
      box(black,midX,level+.013,z,room.right-room.left,.02,.053);
    }
    const daylight=new T.MeshBasicMaterial({color:0xe9eeec,toneMapped:false});
    const skyGlass=new T.MeshBasicMaterial({color:0xc7d4d7,toneMapped:false});
    const mutedTrees=new T.MeshBasicMaterial({color:0xb4c6b7,toneMapped:false});
    for (let i=0;i<10;i++) {
      const z=room.back+.53+i*.993;
      box(daylight,room.right-.039,level+1.56,z,.022,1.67,.950);
      box(skyGlass,room.right-.060,level+1.82,z,.018,1.10,.910);
      box(mutedTrees,room.right-.074,level+1.08,z+.09*Math.sin(i*3.6),.015,.49+.21*Math.cos(i*3.1),.73);
      box(glass,room.right-.102,level+1.58,z,.023,1.63,.934);
      box(silver,room.right-.133,level+1.58,z-.466,.087,1.75,.047);
      box(silver,room.right-.148,level+1.46,z,.086,.034,.951);
      box(gray,room.right-.174,level+.720,z,.305,.074,.961);
    }
    for (const z of [-.95,2.71,6.15]) {
      box(ceilingMaterial,midX,ceiling-.094,z,room.right-room.left,.299,.264);
      for (const x of [11.92,16.33,20.14]) fixture(x,ceiling-.274,z-.62,1.645,.148);
    }
    for (const x of [12.98,17.20,21.15]) {
      box(ceilingMaterial,x,ceiling-.072,midZ,.247,.243,room.front-room.back);
      box(grayMetal,x+.457,ceiling-.183,midZ,.044,.047,room.front-room.back-.11);
      for (const z of [.12,4.74]) {
        furnishing(plaster,x,level+roomHeight/2,z,.439,roomHeight,.444);
        box(gray,x,level+.073,z,.464,.144,.467);
        box(ceilingMaterial,x,ceiling-.33,z,.70,.094,.71);
      }
    }

    const bookSpines=[0xa5ab91,0x6f8893,0x5a666d,0xada189,0x8d7668,0x837e64,0x8e5552,0xc6beac,0xa2b5b1]
      .map(color=>standard(color,.77));
    const rackBacking = standard(0x777969,.71,.18);
    function rack(x,z,row) {
      const w=1.78,d=.57,h=.97;
      const shelfWidth=w-.114;
      box(rackBacking,x,level+.46,z,shelfWidth,.89,.062);
      for (const side of [-1,1]) box(white,x+side*(w/2-.028),level+h/2,z,.056,h,d+.036);
      box(black,x,level+.057,z,shelfWidth,.093,d-.06);
      box(white,x,level+.954,z,w+.012,.062,d);
      blocks.push({x,z,rx:w/2+.13,rz:d/2+.13});
      for (const f of [-1,1]) for (let shelf=0;shelf<3;shelf++) {
        const y=level+.233+shelf*.241;
        box(grayMetal,x,y,z+f*.179,shelfWidth,.034,.262);
        box(white,x,y+.017,z+f*.307,shelfWidth,.063,.026);
        box(purple,x-w*.34,y+.033,z+f*.322,.26,.022,.006);
        for (let i=0;i<8;i++) {
          const id=i+row*11+shelf*5, sx=x-.72+i*.206;
          if (id%11===3) continue;
          const thickness=.024+.025*(.5+.5*Math.sin(id*1.95));
          const mat=bookSpines[id%bookSpines.length];
          box(paper,sx,y+.027+thickness/2,z+f*.187,.159,thickness,.189);
          box(mat,sx,y+.029+thickness,z+f*.188,.166,.006,.195);
          if (id%4!==1) box(bookSpines[(id+3)%bookSpines.length],sx+.008,y+.038+thickness,z+f*.184,.148,.008,.175);
        }
      }
    }
    for (let i=0;i<4;i++) {
      const x=13.32+i*1.88;
      rack(x,-1.58+i*.025,i);
      rack(x,6.63-i*.03,i+4);
    }
    for (let i=0;i<3;i++) rack(15.13+i*1.88,4.36,i+8);

    function chair(x,z,side) {
      furnishing(green,x,level+.315,z,.315,.044,.296);
      box(edgeWood,x,level+.536,z+side*.131,.325,.254,.047);
      for (const a of [-1,1]) for (const b of [-1,1]) box(grayMetal,x+a*.131,level+.160,z+b*.110,.027,.321,.026);
    }
    for (const [index,z] of [-1.10,1.08,3.24,5.92].entries()) {
      const x=21.54;
      furnishing(edgeWood,x,level+.536,z,1.21,.074,.84);
      box(wood,x,level+.454,z,1.13,.09,.769);
      for (const a of [-1,1]) for (const b of [-1,1])
        box(wood,x+a*.502,level+.252,z+b*.306,.039,.505,.035);
      for (const side of [-1,1]) {
        chair(x-.296,z+side*.626,side); chair(x+.296,z+side*.626,side);
      }
      box(grayMetal,x+.20,level+.716,z,.039,.289,.037);
      box(green,x,level+.858,z,.445,.075,.13);
      box(lamp,x,level+.818,z,.425,.012,.096);
      if (index%2===0) {
        box(paper,x-.268,level+.578,z+.218,.23,.016,.153);
        box(bookSpines[index+2],x-.376,level+.587,z+.206,.105,.016,.160, .16);
      }
      box(white,x+.41,level+.579,z-.18,.081,.016,.060);
    }
    panel("图书馆二楼阅览区分区牌",nameplate("现刊阅览区", "#424f4b"),room.right-.20,level+2.46,2.42,1.51,.27,-Math.PI/2);
    for (const [x,z,strength] of [[.85,.42,.78],[16.00,2.64,1.12],[21.23,2.66,.80]]) {
      const light=new T.PointLight(0xf5f1e5,strength,8.3,1.5);
      light.position.set(x,level+2.16,z); local.add(light);
    }

    return {
      canWalk(x,z) {
        return !blocks.some(({x:a,z:b,rx,rz})=>Math.abs(x-a)<rx && Math.abs(z-b)<rz);
      },
    };
  }

  window.CampusLibraryUpper = {layout,stops,inside,region,build};
})();
