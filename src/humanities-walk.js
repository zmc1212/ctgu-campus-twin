window.CampusHumanities={create(approachGround){
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const campus=window.CAMPUS,{makeCorridor,strip,patch}=window.CampusSouthApproach;
  const library=campus.buildings.find(b=>b.id==="library");
  const point=([x,y])=>[x-library.x,y-library.y];
  const [cx,cz]=point(campus.humanitiesCenter);
  const radius=(x,z)=>Math.hypot(x-cx,z-cz);
  const ring=(r,a)=>[cx+r*Math.cos(a),cz+r*Math.sin(a)];
  const survey=window.CampusModel.elevationAt,datum=survey(library.x-45,library.y);
  const plaza=(x,z)=>7.10-.016*(z-cz)+.002*(x-cx);
  const econ=window.CampusEconMagnolias.create(point,plaza);
  const joinX=30.5,joinY=approachGround(joinX,36.1)+.047;
  const atJoin=x=>1-smoothstep(x,joinX,joinX+4.3);
  const trail=makeCorridor(campus.humanitiesTrail.map(point),(x,z)=>{
    const run=T.MathUtils.clamp((x-joinX)/(944-library.x-joinX),0,1);
    const uphill=lerp(joinY,5.9,1-(1-run)**4);
    const grade=lerp(uphill,approachGround(x,z)+.047,atJoin(x));
    return lerp(grade,plaza(x,z),smoothstep(x+library.x,944,984));
  },.57);
  const trailLevel=(p,x,z)=>p.y+atJoin(x)*(approachGround(x,z)-approachGround(p.x,p.z));
  const half=1.18;
  const axisWidth=5.1,centerRing=[9.8,16.55],hallNorth=513-library.y;
  const wideAxis=(dx,z)=>Math.abs(dx)<axisWidth && z>hallNorth && z<cz+65;
  const pool=(dx,z)=>Math.abs(dx)<2.12 && ((z>cz-34 && z<cz-20) || (z>cz+24 && z<cz+32) || (z>cz+34 && z<cz+58));
  const hallRun=2.64,hallTreads=6,hallRise=.091;
  const stepHeight=z=>z>=hallNorth+hallRun?0:hallRise*Math.min(hallTreads,Math.ceil((hallNorth+hallRun-z)/(hallRun/hallTreads)));

  function court(x,z,margin=0){
    const dx=x-cx,dz=z-cz,d=radius(x,z);
    if(wideAxis(dx,z) && !pool(dx,z) && Math.abs(dx)<axisWidth-margin)return plaza(x,z)+(z<cz-38?stepHeight(z):0);
    if(d>centerRing[0]+margin && d<centerRing[1]-margin)return plaza(x,z);
    if(d<9.86 && (d<2.88 || Math.min(Math.abs(dx),Math.abs(dz))<1.35-margin))return plaza(x,z);
    if(d>15 && d<23.2 && Math.abs(Math.abs(dx)-Math.abs(dz))<2.45-margin)return plaza(x,z);
    return null;
  }
  function surface(x,z,margin=0){
    const annex=econ.surface(x,z,margin);
    if(annex!==null)return annex;
    if(x< -24 || x>151 || z< -48 || z>66)return null;
    const p=trail.nearest(x,z);
    if(p && Math.abs(p.d)<half-margin && p.s<trail.length-.12)return trailLevel(p,x,z);
    return court(x,z,margin);
  }
  const height=(x,z)=>surface(x,z);
  const canWalk=(x,z)=>surface(x,z,.075)!==null;
  function region(x,z){
    const magnolias=econ.region(x,z);
    if(magnolias)return magnolias;
    if(!canWalk(x,z))return null;
    if(x<cx-17 || (z>cz+24 && Math.abs(x-cx)>=axisWidth))return "humanities-trail";
    return z<cz-33?"humanities-hall":"humanities";
  }
  function cut(x,z,raw,pad=0){
    if(x< -26 || x>193 || z< -69 || z>86)return econ.cut(x,z,raw,pad);
    const p=trail.nearest(x,z);
    if(p)raw=Math.min(raw,lerp(p.y-.14,raw,smoothstep(Math.sqrt(p.error),half+.36+pad,half+5.1+pad)));
    const [u,v]=[Math.abs(x-cx),z-cz];
    const edge=Math.min(radius(x,z)-32,Math.max(u-7.0,-44-v,v-66));
    // Coarser terrain faces can cut through the planted slopes between their samples.
    const clearance=pad*.19*(1-smoothstep(edge,5,23));
    return econ.cut(x,z,Math.min(raw,lerp(plaza(x,z)-.16,raw,smoothstep(edge,0,11+pad)))-clearance,pad);
  }
  function stop(where,look,place,hint,aim){
    const [x,z]=point(where),[tx,tz]=point(look);
    return {x,z,look:[tx,plaza(tx,tz)+aim,tz],place,hint,section:"humanities"};
  }
  const stops={
    "humanities-trail":stop([908.4,588.08],[933,584.4],"图书馆东侧 · 翠屏山步道",
      "沿林间步道翻过翠屏山，从西南侧进入文科楼群圆形广场",-.1),
    humanities:stop([1002.47,596.24],[1002.1,508.5],"文科楼群 · 圆形广场",
      "沿中轴花坛旁走进圆形广场，继续向北可登阶到玻璃门厅",4.72),
    "humanities-hall":stop([999.10,522.4],[1001.7,512.0],"文科楼群 · 北侧门厅外",
      "沿正前方台阶到玻璃门厅，按右侧导向牌可去经管楼玉兰花径",1.71),
    ...econ.stops,
  };
  const trees=[[885,597.4,5.7,2.5],[896,585.1,7.9,3.1],[908,594.6,9.05,3.55],[918,579.1,9.7,3.9],
    [925,589.4,7.8,3.46],[936.4,581.1,6.9,2.85],[939.4,594.4,7.9,3.55],[951.3,589.8,5.5,2.18],
    [972.1,588.8,4.5,1.8],[978.6,572.7,4.1,1.83],[979.0,543.7,4.55,1.85],[985.55,531,5.0,2.43],
    [1016.2,530,4.57,2.10],[1019.4,579.4,6.0,2.66],[983.7,611.5,7.4,2.95],[1016.3,608.0,7.8,3.15],
    [986.8,598.5,3.56,1.43],[987.2,578.9,3.70,1.62],[1011.7,589.8,3.95,1.65],[1015.5,574.5,3.72,1.44],
  ].map(([x,z,h,r])=>[...point([x,z]),h,r,"broadleaf"]);
  const material=(name,color,map)=>new T.MeshStandardMaterial({name,color,map,roughness:.89,side:T.DoubleSide});
  const sweep=(group,name,a,b,start,end,y,mat,n=50)=>{
    const rows=Array.from({length:n+1},(_,i)=>[ring(a,lerp(start,end,i/n)),ring(b,lerp(start,end,i/n))]);
    const pos=[],uv=[];
    for(let i=1;i<rows.length;i++)for(const [x,z] of [rows[i-1][0],rows[i][1],rows[i-1][1],rows[i-1][0],rows[i][0],rows[i][1]]){
      pos.push(x,y(x,z),z);uv.push(x/1.67,z/1.67);
    }
    const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
    const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;group.add(m);
  };
  const rectangle=(x,z,w,d)=>[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]];
  const poly=(group,name,coords,y,m)=>patch(group,name,coords,y,m);

  function ground(group,m,neighbor,trim){
    const g=new T.PlaneGeometry(219,192,111,107);g.rotateX(-Math.PI/2);g.translate(90,0,1.9);
    const pos=g.attributes.position,uv=g.attributes.uv;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i);
      const raw=(survey(x+library.x,z+library.y)-datum)/1.86-.24;
      const prior=neighbor(x,z);
      const sceneHeight=lerp(prior-.045,raw,smoothstep(x,0,41));
      pos.setY(i,trim(x,z,cut(x,z,sceneHeight)));uv.setXY(i,x/2.7,z/2.7);
    }
    g.computeVertexNormals();const soil=new T.Mesh(g,material("翠屏山草坡",0x65784c,m.grass.map));
    soil.name="文科楼群与翠屏山地面";soil.receiveShadow=true;group.add(soil);
  }

  function courtyard(group,m){
    const slab=material("文科楼群浅灰石板",0xbac0bf,m.stone.map);
    const trim=material("广场浅灰弧形花岗岩",0xc3c8c2,m.stone.map);
    const dark=material("中轴线拼接深条",0x777e7d,m.stone.map);
    const grass=material("四块扇形绿地",0x647c42,m.grass.map);
    const planting=material("中轴紫叶地被",0xb5a2a4,m.hedge.map);
    planting.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`
        #ifdef USE_MAP
          vec3 source=texture2D(map,vUv).rgb;
          float leaf=smoothstep(.023,.185,dot(source,vec3(.2126,.7152,.0722)));
          diffuseColor.rgb*=mix(vec3(.08,.030,.032),vec3(.23,.112,.125),leaf);
        #endif`);
    };
    const trailMat=material("林间步道混凝土",0x9b9b86,m.stone.map);
    const road=material("文科楼群环路细粒沥青",0x949492,m.asphalt.map);
    slab.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 stoneXZ;\n"+s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nstoneXZ=position.xz;");
      s.fragmentShader="varying vec2 stoneXZ;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 p=stoneXZ*vec2(1.63,.91);vec2 edge=abs(fract(p+.5)-.5);
        float line=smoothstep(.006,.025+max(fwidth(p.x),fwidth(p.y))*.17,min(edge.x,edge.y));
        diffuseColor.rgb*=.78+.24*line;`);
    };
    strip(group,"翠屏山林间的连续铺面",trail.samples,()=>-half,()=>half,(p,_d,_i,x,z)=>trailLevel(p,x,z),trailMat);
    for(const side of [-1,1])strip(group,"林间步道石质压边",trail.samples,()=>side*half,()=>side*(half+.105),
      (p,_d,_i,x,z)=>trailLevel(p,x,z)+.026,trim);
    sweep(group,"圆形广场外环路",17.95,25.7,0,Math.PI*2,(x,z)=>plaza(x,z)-.035,road,106);
    sweep(group,"文科楼群圆形广场铺砖",9.80,16.56,0,Math.PI*2,plaza,slab,116);
    for(const r of [10.08,11.9,15.8,16.34])sweep(group,"广场同心石分格",r,r+.106,0,Math.PI*2,(x,z)=>plaza(x,z)+.008,r===11.9?dark:trim,108);
    sweep(group,"广场中心圆盘",0,3.0,0,Math.PI*2,plaza,slab,32);
    for(let a=0;a<8;a++){
      const angle=Math.PI*a/4;
      poly(group,"广场中心八向分格",[ring(.32,angle),ring(2.97,angle-.033),ring(2.97,angle+.033)],
        (x,z)=>plaza(x,z)+.008,dark);
    }
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      const arms=[ring(2.73,a-.44),ring(10.1,a-.126),ring(10.1,a+.126),ring(2.73,a+.44)];
      poly(group,"中心十字步道",arms,plaza,slab);
      const dir=a+Math.PI/4;
      poly(group,"外环斜向石道",[ring(15.2,dir-.107),ring(23.25,dir-.075),ring(23.25,dir+.075),ring(15.2,dir+.107)],plaza,slab);
      sweep(group,"广场扇形绿地",3.36,9.8,a+.158,a+Math.PI/2-.158,(x,z)=>plaza(x,z)+.09,grass,22);
      sweep(group,"扇形花池低压边",9.68,9.84,a+.158,a+Math.PI/2-.158,(x,z)=>plaza(x,z)+.12,trim,22);
    }
    for(const [za,zb] of [[hallNorth+hallRun,cz-33.96],[cz-33.96,cz-19.97],[cz-19.97,cz-10],
      [cz+10,cz+23.97],[cz+23.97,cz+32.03],[cz+32.03,cz+34],[cz+34,cz+58],[cz+58,cz+65]]){
      const length=zb-za;
      if(pool(0,(za+zb)/2)){
        for(const side of [-1,1])poly(group,"文科楼群南北林池侧道",rectangle(cx+side*3.62,(za+zb)/2,2.96,length),plaza,slab);
        poly(group,"中轴长条种植池",rectangle(cx,(za+zb)/2,4.22,length-.12),(x,z)=>plaza(x,z)+.14,planting);
        for (const side of [-1,1]) {
          poly(group,"中轴花坛花岗岩压边",rectangle(cx+side*2.08,(za+zb)/2,.105,length-.07),
            (x,z)=>plaza(x,z)+.17,trim);
        }
      }else poly(group,"文科楼群中轴铺砖",rectangle(cx,(za+zb)/2,axisWidth*2,length),plaza,slab);
    }
    const batch=window.CampusYifuBuilding.batch(group),{box,rod,put}=batch;
    const hedge=new T.IcosahedronGeometry(1,2),leaf=material("文科楼群低灌木",0x546943,m.grass.map);
    const timber=material("广场深木坐凳",0x6f4d37,null),metal=material("广场路灯与座椅脚",0x545c56,null);
    const newLeaf=material("中轴花坛的椭圆绿植",0x88a271,m.hedge.map);
    for(let i=0;i<hallTreads;i++){
      const back=hallNorth+hallRun-i*hallRun/hallTreads,front=back-hallRun/hallTreads;
      poly(group,"文科楼群门厅踏步面",rectangle(cx,(front+back)/2,axisWidth*2,back-front),
        (x,z)=>plaza(x,z)+hallRise*(i+1),trim);
      box(trim,cx,plaza(cx,back)+hallRise*(i+.5),back,axisWidth*2,hallRise,.07);
    }
    for(let i=0;i<48;i++){
      const a=Math.PI*2*i/48;
      if(Math.abs(Math.sin(2*a))<.26)continue;
      const [x,z]=ring(i%3===0?7.92:8.7,a),h=.29+.13*Math.sin(i*1.83);
      put(hedge,leaf,[x,plaza(x,z)+h*.51,z],[.60,h,.54],[0,a,0]);
    }
    const palms=[];
    for(const [a,b] of [[-33.2,-20.8],[24.6,31.4],[34.6,57.4]]) {
      for(let z=cz+a+.8;z<cz+b-.55;z+=1.55) {
        for(const side of [-1,1]) {
          const x=cx+side*(1.28+.09*Math.sin(z*1.61)),h=.062+.018*Math.sin(z*2+side);
          put(hedge,planting,[x,plaza(x,z)+.16,z],[.70,h,.85],[0,z,0]);
        }
      }
      for(let z=cz+a+1.32;z<cz+b-.9;z+=3.68) {
        put(hedge,newLeaf,[cx,plaza(cx,z)+.196,z],[1.30,.085,1.08],[0,0,0]);
        for(const side of [-1,1]) {
          const x=cx+side*1.44;
          palms.push([x,plaza(x,z)+.15,z+.88*side,.19,.78+.09*Math.sin(z*1.7+side)]);
        }
      }
    }
    for(const a of [.72,2.42,3.83,5.54]){
      const [x,z]=ring(17.05,a),y=plaza(x,z);
      rod(metal,[x,y,z],[x,y+2.65,z],.033);
      box(trim,x,y+2.68,z,.25,.12,.19);
      const [bx,bz]=ring(15.13,a+.11);
      box(timber,bx,y+.23,bz,1.18,.066,.29,-a-Math.PI/2);
      for(const u of [-.40,.40])box(metal,bx+u*Math.sin(a),y+.115,bz-u*Math.cos(a),.10,.21,.22,-a-Math.PI/2);
    }
    for(const side of [-1,1])for(const distance of [29.3,42.45,55.4]) {
      const x=cx+side*5.27,z=cz+distance,y=plaza(x,z);
      rod(metal,[x,y,z],[x,y+2.48,z],.039);
      box(trim,x-side*.10,y+2.50,z,.29,.095,.15);
    }
    batch.flush();
    const scenery=window.CampusWalkScenery;
    scenery.plantFeatherPalms(group,palms,m.palmTrunk,m.palmLeaf);
    scenery.finishBeams(group);
  }

  function buildings(group){
    const wall=material("文科楼暖白立面",0xc5c2b1,null),edge=material("文科楼混凝土分层挑板",0xd8d3c5,null);
    const shaded=material("楼廊进深与窗洞",0x686c62,null),frame=material("米白窗框",0xe0ded2,null);
    const glass=new T.MeshStandardMaterial({name:"文科楼群灰蓝玻璃",color:0x5e737c,roughness:.37,metalness:.20});
    const tallGlass=new T.MeshStandardMaterial({name:"文科楼群北楼蓝色竖向玻璃",color:0x638795,roughness:.31,metalness:.23});
    const roof=material("文科楼群灰色屋面",0x6c7068,null),red=material("文科楼入口红色标牌底",0x954239,null);
    const {box,flush}=window.CampusYifuBuilding.batch(group);
    const top=plaza(cx,hallNorth)+.53;
    function block(x,z,w,d,h,front=1){
      const floor=plaza(x,z)-.62,levels=Math.max(3,Math.round(h/1.66)),step=h/levels;
      box(wall,x,floor+h/2,z,w,h,d);
      box(roof,x,floor+h+.04,z,w-.24,.12,d-.25);
      for(const side of [-1,1]){
        for(let level=0;level<levels;level++){
          const y=floor+(level+.56)*step,face=z+side*d/2;
          box(edge,x,y-step*.47,face,w+.12,.106,.21);
          for(let u=-w/2+1.27;u<w/2-.76;u+=1.53){
            box(shaded,x+u,y,face+side*.025,1.22,.96,.053);
            box(glass,x+u,y,face+side*.061,1.08,.86,.019);
            box(frame,x+u-.17,y,face+side*.081,.030,.88,.028);
          }
          const flank=x+side*w/2;
          box(edge,flank,y-step*.47,z,.21,.106,d+.12);
          for(let v=-d/2+1.25;v<d/2-1.04;v+=1.88) {
            box(shaded,flank+side*.026,y,z+v,.053,.96,1.30);
            box(glass,flank+side*.060,y,z+v,.019,.86,1.20);
            box(frame,flank+side*.081,y,z+v+.10,.028,.89,.034);
          }
        }
      }
      box(edge,x,floor+h+.17,z+front*d/2,w+.31,.26,.34);
    }
    for(const [planX,planZ,w,d,h] of [[952,527,23.05,12.1,9.2],[952.8,551.7,24.43,12.4,8.4],
      [953.8,578.0,24.06,11.6,9.15],
      [1043.7,553.6,23.7,12.45,8.55],[1043.6,577.4,24.2,12.5,9.55]])block(...point([planX,planZ]),w,d,h);
    for(const side of [-1,1]){
      const a0=side>0?-.875:Math.PI-.875,a1=a0+1.75;
      for(let i=0;i<27;i++){
        const a=lerp(a0,a1,(i+.5)/27),[x,z]=ring(27.93,a),base=plaza(x,z)-.23;
        const yaw=Math.PI/2-a;
        box(wall,x,base+4.14,z,1.91,8.28,7.0,yaw);
        const [fx,fz]=ring(24.38,a);
        for(let level=0;level<5;level++){
          const y=base+1.41+level*1.52;
          box(shaded,fx,y,fz,1.43,.97,.10,yaw);
          box(glass,fx-.057*Math.cos(a),y,fz-.057*Math.sin(a),1.23,.86,.04,yaw);
          box(frame,fx-.085*Math.cos(a),y,fz-.085*Math.sin(a),.036,.91,.041,yaw);
          box(edge,fx,y-.57,fz,1.71,.12,.39,yaw);
        }
        if(i===0 || i===26) {
          const sideWall=i===0?1:-1;
          const offset=sideWall*.99;
          for(let level=0;level<5;level++) {
            const y=base+1.41+level*1.52;
            for(const depth of [-2.12,-.75,.75,2.15]) {
              const px=x+offset*Math.cos(yaw)+depth*Math.sin(yaw);
              const pz=z-offset*Math.sin(yaw)+depth*Math.cos(yaw);
              box(shaded,px,y,pz,.100,.96,1.14,yaw);
              box(glass,px+sideWall*.058*Math.cos(yaw),y,pz-sideWall*.058*Math.sin(yaw),.041,.82,.98,yaw);
            }
          }
        }
        box(edge,fx,base+8.32,fz,1.87,.16,.69,yaw);
        box(roof,x,base+8.34,z,1.94,.13,6.61,yaw);
        const [ax,az]=ring(25.98,a);
        box(edge,ax,base+9.44,az,1.88,.14,3.78,yaw);
        if(i%3===0) {
          box(shaded,ax,base+9.28,az,.18,.18,3.61,yaw);
          box(edge,fx,base+8.86,fz,.23,1.06,.25,yaw);
        }
        if(i===2 || i===24){
          box(wall,fx,base+6.35,fz,.62,3.6,.62,yaw);
          box(edge,fx,base+9.75,fz,2.72,.28,2.84,yaw);
          for(const k of [-1,1])box(frame,fx+k*.73*Math.sin(a),base+9.25,fz-k*.73*Math.cos(a),.17,.91,.30,yaw);
        }
      }
    }
    for(const side of [-1,1])block(cx+side*14.11,hallNorth-6.35,20.0,11.9,10.58);
    box(wall,cx,top+5.62,hallNorth-5.62,10.16,11.30,10.7);
    box(tallGlass,cx,top+6.66,hallNorth-.22,7.29,8.76,.20);
    for(let i=-3;i<=3;i++)box(frame,cx+i*1.12,top+6.66,hallNorth-.087,.055,8.78,.059);
    for(let i=0;i<9;i++)box(frame,cx,top+2.66+i*.98,hallNorth-.074,7.42,.059,.059);
    for(const side of [-1,1]){
      box(edge,cx+side*4.40,top+6.38,hallNorth-.088,.67,10.0,.30);
      box(edge,cx+side*3.18,top+1.22,hallNorth+.35,.53,2.49,.49);
    }
    for(const side of [-1,1]) {
      box(edge,cx+side*2.78,top+11.55,hallNorth-1.63,5.15,.20,6.48);
      box(shaded,cx+side*2.78,top+11.17,hallNorth-2.91,.51,.51,4.92);
    }
    box(shaded,cx,top+1.04,hallNorth-.144,5.85,2.08,.127);
    box(tallGlass,cx,top+.94,hallNorth-.007,5.39,1.86,.079);
    for(let i=-2;i<=2;i++)box(frame,cx+i*.96,top+1.04,hallNorth+.05,.061,1.93,.062);
    box(red,cx,top+2.33,hallNorth+.20,6.39,.18,.083);
    box(edge,cx,top+2.15,hallNorth+.48,7.16,.164,1.54);
    flush();
  }

  function hallWayfinding(group){
    const x=cx+5.92,z=hallNorth+2.87,y=plaza(x,z);
    const canvas=document.createElement("canvas");canvas.width=640;canvas.height=244;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="#4c645a";ctx.fillRect(0,0,640,244);
    ctx.strokeStyle="#cad1be";ctx.lineWidth=2;ctx.strokeRect(11,11,618,222);
    ctx.beginPath();ctx.moveTo(29,122);ctx.lineTo(611,122);ctx.stroke();
    ctx.fillStyle="#f5f3e9";ctx.font="bold 58px 'Microsoft YaHei','Noto Sans SC',sans-serif";
    ctx.textBaseline="middle";ctx.fillText("↑  文科楼群门厅",34,65,568);
    ctx.fillText("经管楼  →",34,179,568);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const paint=new T.MeshStandardMaterial({map,color:0xe8e8df,roughness:.92});
    const face=new T.Mesh(new T.PlaneGeometry(1.51,.59),paint);
    face.position.set(x,y+1.15,z+.043);face.name="文科楼群门厅外步行导向";group.add(face);
    const stand=new T.MeshStandardMaterial({name:"文科楼群步行指引支架",color:0x58665e,roughness:.86});
    const {box:put,flush}=window.CampusYifuBuilding.batch(group);
    put(stand,x,y+1.15,z,1.53,.61,.075);
    for(const side of [-1,1])put(stand,x+side*.54,y+.345,z,.058,1.06,.055);
    flush();
  }
  function* build(scene,materials,neighbor,trim){
    const group=new T.Group();group.name="翠屏山步道与文科楼群";scene.add(group);
    ground(group,materials,neighbor,trim);
    yield;
    courtyard(group,materials);
    yield;
    buildings(group);
    yield;
    hallWayfinding(group);
    econ.build(group,materials);
  }
  return {stops,height,canWalk,region,cut,build,trail,trees};
}};
