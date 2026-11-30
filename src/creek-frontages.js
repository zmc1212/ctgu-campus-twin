// Buildings visible between J's south wing and 九章桥. Each has its own façade and footprint.
(() => {
  function build(builder,sites,lib,groundAt,m,id) {
    const b=sites.get(id),x=b.x-lib.x-b.w/2,z=b.y-lib.y;
    const building=builder(id==="administration"?"行政楼":"理科楼",x,groundAt(x,z),z);
    if(id==="science") {
      window.CampusScienceFront.build(building,b,m);
      return;
    }
    const admin=building,south=b.d/2,north=-south-2.55,depth=b.w,pitch=2.03;
    const pier=3.68,recessEnd=south-pier,center=(north+recessEnd)*.5,field=recessEnd-north;
    const T=window.THREE,floors=5,h=b.h;
    const rooms=new T.MeshStandardMaterial({map:m.samples.adminWindow,color:0xb0afa4,roughness:.81});
    const glazing=m.glass.map((material,i)=>{
      const pane=material.clone();pane.onBeforeCompile=material.onBeforeCompile;
      Object.assign(pane,{transparent:true,opacity:.36+i*.055,depthWrite:false});
      return pane;
    });
    const blades=[],tones=[];
    function ledge(y,projection,thickness) {
      const s=[[y+.07,-.23],[y+.067,projection-.042],[y+.052,projection],[y+.021,projection+.005],
        [y-.018,projection-.023],[y-thickness,projection-.18],[y-thickness-.028,-.23]];
      for(let i=0;i<s.length;i++){
        const a=s[i],b=s[(i+1)%s.length],value=[.95,1,.90,.81,.71,.59,.75][i];
        for(const p of [[north,...a],[recessEnd,...a],[recessEnd,...b],[recessEnd,...b],[north,...b],[north,...a]]){
          blades.push(...p);tones.push(value,value*.991,value*.965);
        }
      }
    }
    // The west end extends north of the long classroom block. Its south pier carries the name.
    admin.block(m.plaster,0,h*.50,-depth*.51,b.d-.92,h,depth-.94);
    admin.block(m.plaster,north+1.54,h*.5,-4.08,3.08,h,7.02);
    admin.block(m.cream,south-pier*.5,h*.50,-.18,pier,h,.56);
    admin.block(m.cream,north+.23,h*.49,-.14,.46,h*.99,.54);
    admin.block(m.roof,0,h-.09,-depth/2,b.d+.09,.18,depth+.16);
    admin.block(m.roof,north+1.36,h-.08,-4.06,2.84,.19,8.2);
    for(let level=0;level<floors;level++) {
      const base=.22+level*pitch,windowY=base+1.06;
      admin.block(m.reveal,center,windowY,-.47,field-.29,1.57,.12);
      for(let j=0;j<9;j++) {
        const pane=field/9,u=north+(j+.5)*pane;
        admin.block(rooms,u,windowY-.015,-.393,pane-.06,1.38,.054);
        const k=(j+2*level)%4,open=(j+level*3)%10===6;
        for(let s=0;s<2;s++){
          const at=u+(s-.5)*pane*.50;
          admin.block(glazing[(k+s)%4],at,windowY-.21,-.30,pane*.5-.035,1.01,.038);
          admin.block(glazing[(k+s+1)%4],at,windowY+.49,open&&s===1?-.21:-.30,pane*.5-.042,.35,.035,open&&s===1?-.35:0);
          admin.block(m.aluminum,at-pane*.248,windowY,-.25,.026,1.38,.080);
        }
        admin.block(m.aluminum,u,windowY+.29,-.24,pane-.033,.046,.082);
        admin.block(m.sandstone,u,windowY-.72,-.19,pane-.025,.087,.52);
      }
      // In the bridgehead photograph the paired cream ledges wrap onto the short return.
      for(const [dy,projection,thickness] of [[.14,.61,.16],[1.18,.45,.13]]) {
        ledge(base+dy,projection,thickness);
        admin.block(m.cream,north+.035,base+dy,-1.07,.21,thickness,2.85);
      }
      const band=base-.06;
      admin.block(m.cream,center,band+.10,-.17,field,.53,.48);
      admin.block(m.stripe,(south+north)*.5,band+.20,.124,south-north,.147,.042);
      admin.block(m.stripe,north+.012,band+.20,-3.98,.059,.147,8.14);
      for(const side of [-1,1]) {
        const wall=side*south,vStart=side===1?.1:-7.92;
        const length=depth+vStart,interval=length/11;
        for(let i=0;i<11;i++) {
          const v=vStart-(i+.5)*interval;
          // The paired tall stair lights, immediately behind the inscribed corner, span the belts.
          const stairwell=side===1 && i<2,short=stairwell?.48:interval-.39;
          const y=stairwell?base+.95:base+1.10,height=stairwell?1.71:.96;
          admin.block(m.cream,wall-side*.25,base+pitch*.5,v,.43,pitch,interval+.02);
          admin.block(m.reveal,wall-side*.023,y,v,.052,height+.09,short+.10);
          for(let j=0;j<(stairwell?1:4);j++) {
            const n=stairwell?1:4,step=short/n,pv=v+(j+.5-n*.5)*step;
            admin.block(m.glass[(j+i+level)%4],wall+side*.023,y,pv,.045,height,step-.053);
            admin.block(m.aluminum,wall+side*.046,y+.24,pv,.058,.032,step);
          }
          admin.block(m.cream,wall+side*.039,y-height*.50-.032,v,.17,.079,short+.19);
        }
        admin.block(m.stripe,wall+side*.009,band+.20,vStart-length/2,.062,.15,length);
      }
    }
    const fins=new T.BufferGeometry();fins.setAttribute("position",new T.Float32BufferAttribute(blades,3));
    fins.setAttribute("color",new T.Float32BufferAttribute(tones,3));fins.computeVertexNormals();
    const concrete=new T.MeshStandardMaterial({color:0xdad2c0,side:T.DoubleSide,roughness:.91,vertexColors:true});
    admin.part("行政楼西面挑檐",fins,concrete);
    admin.sign("行政楼",south-pier*.51,h*.687,.182,1.73,5.60,m.samples.adminLetters);
    // Low roof parapet around an open concrete frame, with daylight visible through its bays.
    admin.block(m.cream,(south+north)*.5,h-.02,0,south-north+.08,.48,.41);
    for(const side of [-1,1]) admin.block(m.cream,side*south,h-.025,-depth/2,.30,.45,depth+.16);
    admin.block(m.cream,0,h+.61,-depth*.65,b.d*.62,1.48,3.13);
    for(const u of [north+.30,-1.22,south-.29]){
      for(const v of [-.11,-5.78])admin.block(m.cream,u,h+.97,v,.38,2.05,.40);
      admin.block(m.cream,u,h+1.99,-2.96,.34,.34,6.18);
    }
    for(const v of [-.11,-5.78])admin.block(m.cream,(north+south)*.5,h+1.99,v,south-north+.15,.36,.41);
    admin.finish();

  }
  window.CampusCreekFrontages={build};
})();
