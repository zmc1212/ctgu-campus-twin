(() => {
  const T = window.THREE, escalators = window.CampusLibraryEscalators;
  const {lanes,guard,laneAt} = escalators;
  const level = escalators.third, ceiling = 9.61, studyCeiling = 9.02;
  const stacks = {left:-22.87,right:-9.74,back:-2.56,front:8.03};
  const gallery = {left:stacks.right,right:9.59,back:1.58,front:3.16};
  const landing = {left:escalators.flights[1].top,right:gallery.right,back:-1.51,front:gallery.back};
  const study = {left:-6.27,right:6.27,back:gallery.front,front:10.42};
  const doorHalf = 1.02;
  const layout = {level,ceiling,stacks,gallery,landing,study};
  const stops = {
    "library-third-gallery": {place:"图书馆 · 三楼走廊",hint:"三楼平台右侧接中庭走廊，沿栏杆去外文书库，中途可转入共享自习区",section:"library",floor:"third",
      x:-2.36,z:7.36,look:[-2.34,8.08,-7.4]},
    "library-third-stacks": {place:"图书馆 · 三楼外文书架区",hint:"沿书架之间的通道向里走，或返回走廊前往共享自习区",section:"library",floor:"third",
      x:-2.36,z:-12.75,look:[-2.30,8.09,-21.2]},
    "library-third-study": {place:"图书馆 · 三楼共享自习区",hint:"沿中间过道走到窗边阅览桌，回头可经中庭走廊返回下行扶梯",section:"library",floor:"third",
      x:-4.63,z:.66,look:[-8.96,7.72,4.28]},
  };

  function inside(x,z) {
    if (x > stacks.left+.16 && x < stacks.right-.14 && z > stacks.back+.15 && z < stacks.front-.15) return true;
    if (x >= gallery.left-.14 && x < gallery.right-.14 && z > gallery.back+.13 && z < gallery.front-.14) return true;
    if (x >= landing.left && x < landing.right-.14 && z > landing.back+.13 && z <= landing.front+.13 &&
        (x>landing.left+.13 || !!laneAt(z))) return true;
    if (Math.abs(x)<doorHalf-.14 && z>=gallery.front-.14 && z<=study.back+.14) return true;
    return x>study.left+.15 && x<study.right-.15 && z>study.back+.14 && z<study.front-.16;
  }

  function region(x,z) {
    if (x<stacks.right-.30) return "library-third-stacks";
    return z>study.back+.25 ? "library-third-study" : "library-third-gallery";
  }

  function build(group,kit) {
    const {box,slab,panel,nameplate,fixture,plaster,ceilingMaterial,gray,silver,black,glass,white,wood,edgeWood,lamp} = kit;
    const solid=[];
    const finish=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const skirting=finish(0x474740,.71), floorStone=finish(0xb4ab95,.51), steel=finish(0xa9a99b,.58,.21);
    const shelved=finish(0x696d61,.78), paper=finish(0xd8cfb5,.84), label=finish(0x24584c,.68);
    const shade=finish(0xb8c7ad,.85), transom=finish(0x5a6e65,.53,.21);
    const track=finish(0x8b8d81,.64,.27);
    const chairTone=[edgeWood,finish(0x56644b,.72),finish(0x854e47,.76)];
    const spines=[0x4c5868,0x715851,0x9f8f65,0x2f4857,0x526a59,0xada58c,0x836852,0x285267,0x8a7660]
      .map(color=>finish(color,.79));
    const daylight=new T.MeshBasicMaterial({color:0xe6e9df,toneMapped:false});
    const distantWall=new T.MeshBasicMaterial({color:0xced4c9,toneMapped:false});
    const softGreen=new T.MeshBasicMaterial({color:0xb5c3ab,toneMapped:false});
    const stone=new T.MeshStandardMaterial({color:0xc2b5a0,roughness:.49,envMapIntensity:.17});
    stone.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 thirdSlab;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nthirdSlab=position.xz;");
      shader.fragmentShader="varying vec2 thirdSlab;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec2 q=thirdSlab/.485;
        vec2 joint=abs(fract(q+.5)-.5)*.485;
        float cell=fract(sin(dot(floor(q+.5),vec2(14.07,62.91)))*17423.39);
        float fleck=fract(sin(dot(floor(thirdSlab*119.),vec2(83.54,27.61)))*17813.38);
        float seam=smoothstep(.001,.005+length(fwidth(thirdSlab))*.31,min(joint.x,joint.y));
        diffuseColor.rgb*= (.94+cell*.13+(fleck-.5)*.145)*(.80+.20*seam);
      `);
    };
    stone.customProgramCacheKey=()=>"library-third-floor-stone";

    function occupy(x,z,w,d) { solid.push({x,z,w:w/2+.13,d:d/2+.13}); }
    function deck(name,r) {
      box(floorStone,(r.left+r.right)/2,level-.117,(r.back+r.front)/2,r.right-r.left,.198,r.front-r.back);
      slab(name,stone,r.left,r.right,r.back,r.front,level);
    }
    deck("图书馆三楼走廊地坪",gallery);
    deck("图书馆三楼扶梯平台",landing);
    deck("图书馆三楼书架区地坪",stacks);
    deck("图书馆三楼自习区地坪",study);

    function rail(a,b,z) {
      const length=b-a,x=(a+b)/2;
      box(silver,x,level+.774,z,length,.051,.053);
      box(silver,x,level+.201,z,length,.033,.032);
      box(glass,x,level+.483,z,length,.532,.029);
      const posts=Math.ceil(length/.76);
      for (let i=0;i<=posts;i++) box(silver,a+i*length/posts,level+.391,z,.033,.788,.040);
    }
    rail(gallery.left,landing.left,gallery.back+.019);
    rail(landing.left,landing.right,landing.back+.020);
    for (const [a,b] of [[gallery.left,study.left],[study.right,gallery.right]]) rail(a,b,gallery.front-.023);
    for (const [a,b] of [[landing.back+.04,lanes.down-guard],[lanes.down+guard,lanes.up-guard],[lanes.up+guard,gallery.back-.10]]) {
      box(silver,landing.left+.027,level+.765,(a+b)/2,.049,.044,b-a);
      box(glass,landing.left+.027,level+.45,(a+b)/2,.03,.55,b-a);
    }
    box(gray,gallery.right+.032,level+.42,(landing.back+gallery.front)/2,.13,.84,gallery.front-landing.back);
    box(silver,gallery.right+.032,level+.845,(landing.back+gallery.front)/2,.165,.044,gallery.front-landing.back);
    for (const z of [-.61,.51]) box(silver,gallery.right,level+1.087,z,.041,.458,.041);
    box(label,gallery.right,level+1.424,-.05,.053,.324,1.47);
    panel("三楼扶梯口导向",nameplate("3F  书库、自习区 →"),gallery.right-.03,level+1.424,-.05,1.42,.29,-Math.PI/2);
    for (const z of [1.96,2.79]) box(silver,gallery.right,level+1.075,z,.041,.434,.041);
    box(label,gallery.right,level+1.398,2.37,.052,.30,1.31);
    panel("三楼下行扶梯指引",nameplate("←  下行扶梯"),gallery.right-.03,level+1.398,2.37,1.27,.266,-Math.PI/2);
    for (const z of [1.97,2.77]) box(silver,4.87,level+2.017,z,.029,.29,.029);
    box(label,4.87,level+1.827,2.37,.049,.304,1.31);
    panel("三楼中庭方向牌",nameplate("外文书库  ↑"),4.901,level+1.827,2.37,1.27,.272,Math.PI/2);
    for (const x of [-8.56,-5.15,-1.85,1.82,5.39,8.29]) fixture(x,level+2.077,2.22,.79,.144);

    function roomShell(r,top) {
      const x=(r.left+r.right)/2,z=(r.back+r.front)/2,h=top-level;
      box(ceilingMaterial,x,top+.024,z,r.right-r.left,.105,r.front-r.back);
      for (const edge of [[r.back-.056,1],[r.front+.056,-1]]) {
        box(plaster,x,level+h/2,edge[0],r.right-r.left-.06,h,.112);
        box(skirting,x,level+.078,edge[0]+edge[1]*.062,r.right-r.left-.08,.156,.036);
      }
    }
    roomShell(stacks,ceiling);
    const stackZ=(stacks.back+stacks.front)/2;
    box(plaster,stacks.left-.06,(ceiling+level)/2,stackZ,.12,ceiling-level,stacks.front-stacks.back);
    box(skirting,stacks.left+.015,level+.078,stackZ,.04,.156,stacks.front-stacks.back);
    const entrySpan=gallery.front-gallery.back;
    for (const z of [gallery.back,gallery.front]) {
      box(gray,stacks.right+.006,level+1.13,z,.19,2.26,.104);
      box(silver,stacks.right+.09,level+1.04,z+Math.sign(2.35-z)*.066,.065,2.07,.053);
      box(glass,stacks.right-.33,level+1.02,z+Math.sign(2.35-z)*.09,.61,1.98,.036);
    }
    box(silver,stacks.right+.054,level+1.91,2.37,.12,.071,entrySpan);
    const index=nameplate("3F  外文图书书库");
    box(label,stacks.right+.068,level+2.037,2.37,.045,.232,1.47);
    panel("三楼外文书库门牌",index,stacks.right+.094,level+2.037,2.37,1.42,.215,Math.PI/2);

    // Tall painted-steel cases, paper labels and dense vertical book spines.
    const rackW=2.13,rackD=.64,rackH=1.62;
    function rack(x,z,seed) {
      occupy(x,z,rackW,rackD);
      box(shelved,x,level+.81,z,rackW-.104,1.54,.047);
      for (const edge of [-1,1]) box(steel,x+edge*(rackW/2-.026),level+rackH/2,z,.052,rackH,rackD);
      box(white,x,level+1.60,z,rackW+.013,.044,rackD+.015);
      box(skirting,x,level+.047,z,rackW-.106,.093,rackD-.04);
      for (const face of [-1,1]) for (let shelf=0;shelf<5;shelf++) {
        const y=level+.127+shelf*.278;
        box(steel,x,y,z+face*.17,rackW-.106,.032,.296);
        box(white,x,y+.009,z+face*.324,rackW-.104,.036,.021);
        for (let i=0;i<20;i++) {
          const id=i+seed*29+shelf*13+face*9;
          if (id%13===2 || (seed+shelf)%7===4 && i>16) continue;
          const w=.034+.048*(.5+.5*Math.sin(id*2.761)), h=.134+.111*(.5+.5*Math.cos(id*1.429));
          const at=x-.96+i*.102, depth=.149+.073*(.5+.5*Math.cos(id*2.093));
          const mat=spines[((id%spines.length)+spines.length)%spines.length];
          box(mat,at,y+.018+h/2,z+face*(.087+depth*.49),w,h,depth);
          if (id%4!==0) box(paper,at,y+.037+h*.21,z+face*(.09+depth),w*.72,.019,.006);
        }
      }
      box(white,x+rackW/2+.006,level+1.19,z,.011,.333,.43);
      box(label,x+rackW/2+.014,level+1.17,z,.008,.263,.417);
      for (let i=0;i<5;i++) box(paper,x+rackW/2+.019,level+1.238-i*.041,z+.02,.004,.006,.28-i*.018);
    }
    for (const [row,z] of [-.78,1.12,3.61,5.54,7.30].entries()) {
      for (let i=0;i<4;i++) rack(-13.27-i*2.52,z,row*4+i);
    }
    for (const z of [-1.96,.12,2.97,4.82,7.14]) {
      box(ceilingMaterial,(stacks.left+stacks.right)/2,ceiling-.112,z,stacks.right-stacks.left,.258,.208);
      for (const x of [-12.78,-16.11,-19.45,-21.75]) fixture(x,ceiling-.23,z+.16,1.49,.112);
    }
    for (const z of [2.51,6.16]) {
      box(track,(stacks.left+stacks.right)/2,ceiling-.14,z,stacks.right-stacks.left-.17,.041,.050);
      for (const x of [-11.54,-14.58,-17.74,-21.11]) box(track,x,ceiling-.072,z,.024,.15,.026);
    }
    for (const x of [-12.02,-17.16,-21.83]) for (const z of [-1.52,5.08]) {
      box(plaster,x,(ceiling+level)/2,z,.395,ceiling-level,.413);
      box(skirting,x,level+.07,z,.415,.128,.433);
      occupy(x,z,.395,.413);
    }
    for (const x of [-12.01,-14.52,-17.04,-19.56,-22.08])
      slab("三楼书库地坪横向分格",skirting,x-.025,x+.025,stacks.back+.12,stacks.front-.12,level+.002);

    // Shared study tables sit behind the glazed wall on the entrance side of the atrium.
    box(ceilingMaterial,0,studyCeiling+.044,(study.back+study.front)/2,study.right-study.left,.092,study.front-study.back);
    for (const x of [study.left-.062,study.right+.062]) {
      box(plaster,x,(studyCeiling+level)/2,(study.back+study.front)/2,.124,studyCeiling-level,study.front-study.back);
      box(skirting,x+Math.sign(-x)*.074,level+.071,(study.back+study.front)/2,.038,.142,study.front-study.back);
    }
    for (const [a,b] of [[study.left,-doorHalf],[doorHalf,study.right]]) {
      const divisions=4, gap=(b-a)/divisions;
      for (let i=0;i<divisions;i++) {
        const x=a+(i+.5)*gap;
        box(glass,x,level+1.117,study.back,gap-.037,2.18,.031);
        box(transom,x-gap/2,level+1.132,study.back,.039,2.26,.052);
        box(gray,x,level+.076,study.back,gap,.151,.086);
      }
      box(transom,(a+b)/2,level+.892,study.back,b-a,.041,.055);
    }
    for (const x of [-doorHalf,doorHalf]) {
      box(transom,x,level+1.117,study.back,.058,2.23,.091);
      box(glass,x+Math.sign(x)*.042,level+1.03,study.back+.38,.041,2.05,.76);
      box(silver,x+Math.sign(x)*.060,level+.885,study.back+.63,.099,.239,.033);
    }
    box(transom,0,level+2.148,study.back,2.09,.075,.091);
    panel("三楼共享自习区门牌",nameplate("共享自习区"),0,level+1.965,study.back-.062,1.64,.29,Math.PI);

    box(plaster,0,level+.21,study.front+.014,study.right-study.left,.42,.17);
    box(skirting,0,level+.068,study.front-.082,study.right-study.left,.136,.031);
    box(white,0,level+2.105,study.front-.034,study.right-study.left,.072,.184);
    for (let i=0;i<9;i++) {
      const x=(i-4)*1.376,z=study.front-.052;
      box(daylight,x,level+1.27,z,1.34,1.64,.034);
      box(distantWall,x,level+.995,z-.026,1.30,.80,.016);
      box(softGreen,x+.11*Math.sin(i*2.8),level+.70,z-.046,1.17,.35+.16*Math.cos(i*2.1),.011);
      box(glass,x,level+1.27,z-.068,1.33,1.63,.023);
      box(silver,x-.674,level+1.28,z-.08,.053,1.67,.072);
      box(silver,x,level+1.39,z-.084,1.35,.043,.058);
      const cover=[.81,1.22,1.02,.65,0,.95,1.18,.72,.97][i];
      if (cover>0) {
        box(shade,x,level+2.09-cover/2,z-.128,1.287,cover,.027);
        box(transom,x,level+2.076-cover,z-.133,1.30,.032,.042);
      }
      box(white,x,level+2.107,z-.128,1.32,.055,.074);
      box(gray,x,level+.463,z-.093,1.37,.069,.24);
    }
    for (const z of [4.38,6.62,8.85]) {
      box(ceilingMaterial,0,studyCeiling-.099,z,study.right-study.left,.25,.231);
      for (const x of [-4.47,-1.20,1.20,4.47]) fixture(x,studyCeiling-.234,z+.52,1.38,.132);
    }
    for (const x of [-3.79,3.79]) {
      box(track,x,studyCeiling-.16,(study.front+study.back)/2,.039,.045,study.front-study.back-.15);
      for (const z of [4.95,7.25,9.18]) box(track,x,studyCeiling-.083,z,.024,.167,.026);
    }

    function chair(x,z,direction,tone) {
      occupy(x,z,.342,.376);
      box(tone,x,level+.317,z,.345,.050,.331);
      for (const a of [-1,1]) for (const b of [-1,1]) box(wood,x+a*.137,level+.153,z+b*.132,.037,.308,.039);
      for (const a of [-1,1]) box(edgeWood,x+a*.142,level+.493,z+direction*.165,.037,.364,.043);
      for (const y of [.435,.505,.581]) box(edgeWood,x,level+y,z+direction*.168,.284,.039,.035);
    }
    for (const x of [-3.15,3.15]) for (const [row,z] of [5.10,7.16,9.17].entries()) {
      const width=2.79,depth=.89;
      occupy(x,z,width,depth);
      box(edgeWood,x,level+.531,z,width,.069,depth);
      box(wood,x,level+.459,z,width-.094,.092,depth-.069);
      for (const a of [-1,1]) for (const b of [-1,1]) box(wood,x+a*1.273,level+.257,z+b*.367,.065,.516,.067);
      for (const a of [-1,0,1]) box(edgeWood,x+a*1.22,level+.706,z,.062,.29,.069);
      box(edgeWood,x,level+.851,z,2.71,.15,.176);
      box(lamp,x,level+.778,z,2.35,.011,.082);
      for (const a of [-1,0,1]) {
        box(black,x+a*.84,level+.602,z,.108,.044,.072);
        for (const off of [-.022,.022]) box(silver,x+a*.84+off,level+.625,z,.014,.004,.024);
        for (const side of [-1,1]) chair(x+a*.831,z+side*.616,side,chairTone[(row+a+2)%chairTone.length]);
      }
      box(paper,x-.79,level+.581,z-.263,.283,.017,.178,.08);
      box(spines[3+row],x-.72,level+.594,z-.237,.192,.018,.142,-.10);
      box(white,x+.77,level+.621,z-.29,.063,.119,.066);
      box(paper,x+.42,level+.578,z+.252,.192,.012,.145,-.18);
    }

    for (const [x,y,z,strength,color] of [[-14.12,9.18,2.61,1.09,0xfff4df],[-20.25,9.18,4.58,.86,0xfff4df],
      [1.04,8.82,9.59,1.36,0xf6f8e9]]) {
      const light=new T.PointLight(color,strength,8.4,1.5);
      light.position.set(x,y,z);
      group.add(light);
    }

    return {canWalk:(x,z)=>!solid.some(b=>Math.abs(x-b.x)<b.w && Math.abs(z-b.z)<b.d)};
  }

  window.CampusLibraryThird = {layout,stops,inside,region,build};
})();
