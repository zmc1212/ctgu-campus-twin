(() => {
  const T = window.THREE;
  const north={
    left:-17.15,right:25.6,front:-51.85,rows:8,pitch:.86,rise:.255,
    treads:[.185,.205,.47],seatRow:4,view:[-10.7,8.9],
    aisles:[{u:-12.55,half:.52},{u:-2.85,half:1.04},{u:10.7,half:.51},{u:21.05,half:.52}],
  };
  north.back=north.front-north.rows*north.pitch;
  north.top=north.rows*north.rise;
  north.stepY=north.rise/north.treads.length;
  north.landingDepth=1.46;
  north.apronDepth=1.73;
  const rows=Array.from({length:north.rows},(_,i)=>{
    const front=north.front-i*north.pitch;
    let edge=front;
    const steps=north.treads.map((width,j)=>{
      const tread={front:edge,back:edge-width,y:i*north.rise+(j+1)*north.stepY};
      edge=tread.back;return tread;
    });
    return {front,back:edge,y:(i+1)*north.rise,steps};
  });
  const layout = {
    west: {left:-32.3,right:-25.4,back:-33.5,front:32.4},
    north,
    roof: {left:-32.05,right:-25.65,back:-14.2,front:11.9,bays:4},
  };

  function distance(x,z,field) {
    const u=x-field.x, v=z-field.y;
    const to=r=>Math.max(r.left-u,u-r.right,r.back-v,v-r.front);
    return Math.min(to(layout.west),to(layout.north));
  }
  function northFloor(u,v,margin=0){
    if(u<north.left+margin || u>north.right-margin)return null;
    if(v>north.front && v<north.front+north.apronDepth-margin)return .022;
    if(v<north.back && v>north.back-north.landingDepth+margin)return north.top;
    if(v<north.back || v>north.front)return null;
    const row=rows[Math.min(rows.length-1,Math.floor((north.front-v)/north.pitch))];
    if(north.aisles.some(a=>Math.abs(u-a.u)<a.half-margin)){
      return row.steps.find(s=>v>=s.back-1e-8)?.y??row.y;
    }
    const viewing=rows[north.seatRow],last=viewing.steps.at(-1);
    if(last.back+margin<v && v<last.front-margin && north.view[0]+margin<u && u<north.view[1]-margin)
      return viewing.y;
    return null;
  }

  function build() {
    const group = new T.Group();
    group.name = "中心体育场看台";
    const {west,north,roof} = layout;
    const finish=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const concrete=finish(0xb1b0a6), tread=finish(0xcdc9bb,.88), edge=finish(0xeee7d4,.8);
    const skirting=finish(0x96978c,.93), shadow=finish(0x5d6661,.84);
    const seatTones=[0x337795,0x3d85ac,0x5397b7,0x6ca6c2].map(color=>finish(color,.51));
    const blue=finish(0x347e9f,.65), galvanized=finish(0xbfc7c3,.43,.45), railing=finish(0xd1d6d3,.34,.5);
    const cloth=new T.MeshStandardMaterial({color:0xe9e7db,roughness:.88,side:T.DoubleSide});
    const stitching=finish(0xc7c7b9,.92);
    const soil=finish(0x6d7855,.96);
    const cube=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(1,1,1,8);
    const boxes=new Map(), tubes=new Map(), pose=new T.Object3D(), up=new T.Vector3(0,1,0);
    const coord=(a)=>new T.Vector3(...a);

    function save(batches,material) {
      if (!batches.has(material)) batches.set(material,[]);
      pose.updateMatrix();
      batches.get(material).push(pose.matrix.clone());
    }
    function box(mat,x,y,z,w,h,d) {
      pose.position.set(x,y,z);
      pose.rotation.set(0,0,0);
      pose.scale.set(w,h,d);
      save(boxes,mat);
    }
    function tube(mat,a,b,r) {
      const from=coord(a), end=coord(b), delta=end.clone().sub(from);
      pose.position.copy(from).lerp(end,.5);
      pose.scale.set(r,delta.length(),r);
      pose.quaternion.setFromUnitVectors(up,delta.normalize());
      save(tubes,mat);
    }
    function block(mat,x0,x1,z0,z1,y0,y1) {
      box(mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0);
    }
    function beam(a,b,drop=.28) {
      const low=p=>[p[0],p[1]-drop,p[2]];
      tube(galvanized,a,b,.048);
      tube(galvanized,low(a),low(b),.042);
      const div=Math.ceil(coord(a).distanceTo(coord(b))/.56), at=i=>a.map((v,k)=>T.MathUtils.lerp(v,b[k],i/div));
      for(let i=0;i<div;i++) {
        let p=at(i),q=at(i+1);
        if(i%2) p=low(p); else q=low(q);
        tube(galvanized,p,q,.025);
      }
    }
    function guard(a,b,height=.49) {
      const at=(y,i)=>[T.MathUtils.lerp(a[0],b[0],i),T.MathUtils.lerp(a[1],b[1],i)+y,T.MathUtils.lerp(a[2],b[2],i)];
      const count=Math.max(1,Math.ceil(coord(a).distanceTo(coord(b))/.95));
      for(const y of [height,.19]) tube(railing,at(y,0),at(y,1),y===height?.023:.017);
      for(let i=0;i<=count;i++) tube(galvanized,at(0,i/count),at(height,i/count),.019);
    }

    // The blue seating blocks sit west of the track, with stairs between sections.
    const platform=.41, rise=.217, pitch=.53, seatRows=9;
    const first=west.right-.85;
    const divisions=[west.back,-23.7,-13.6,-4.85,4.45,13.15,22.75,west.front];
    for(let section=0;section<divisions.length-1;section++){
      const a=divisions[section]+.48,b=divisions[section+1]-.48, dais=section===3;
      const pit=dais?4:0;
      block(shadow,west.left,first+.24,a,b,-.23,platform-.04);
      for(let row=0;row<seatRows;row++){
        const x=first-row*pitch, y=platform+row*rise;
        block(concrete,x-pitch-.024,x,a,b,-.32,y-.015);
        block(tread,x-pitch-.024,x+.014,a,b,y-.022,y+.003);
        block(row===0?blue:edge,x-.027,x+.002,a,b,y-.041,y+.007);
        if(row<pit) continue;
        const count=Math.floor((b-a-.19)/.277), interval=(b-a)/count;
        for(let i=0;i<count;i++){
          const z=a+(i+.5)*interval;
          const mat=seatTones[(Math.floor((i+3*section)/7)+Math.floor(row/3))%seatTones.length];
          box(mat,x-.262,y+.049,z,.184,.049,.223);
          box(mat,x-.357,y+.111,z,.048,.165,.217);
          box(skirting,x-.289,y+.023,z,.117,.043,.076);
        }
      }
      if(dais) {
        const y=platform+(pit-1)*rise+.016;
        block(tread,first-pit*pitch,first+.34,a,b,-.08,y);
        block(blue,first+.29,first+.35,a,b,.09,y-.04);
        guard([first+.32,y,a],[first+.32,y,b]);
      } else guard([first+.12,platform-.04,a],[first+.12,platform-.04,b]);
    }
    for(const z of divisions){
      for(let i=0;i<3;i++){
        const x=first+.20+i*.22,y=(platform-.032)*(2-i)/3;
        block(tread,x,x+.227,z-.482,z+.482,-.18,y);
      }
      for(let i=0;i<seatRows*2;i++){
        const x=first+.20-i*pitch/2, y=platform-.032+i*rise/2;
        block(i%2?concrete:tread,x-pitch/2-.015,x,z-.485,z+.485,-.24,y);
        block(edge,x-.035,x+.004,z-.473,z+.473,y-.023,y+.004);
      }
      const a=[first+.11,platform,z-.45], b=[first-(seatRows-1)*pitch,platform+(seatRows-1)*rise,z-.45];
      guard(a,b);
      guard([a[0],a[1],z+.45],[b[0],b[1],z+.45]);
    }
    const backWalk=platform+(seatRows-1)*rise;
    block(tread,west.left,first-seatRows*pitch+.06,west.back-.40,west.front+.40,-.32,backWalk);
    guard([west.left+.14,backWalk,west.back],[west.left+.14,backWalk,west.front]);

    // Four stitched tensile panels, supported by the open steel trusses and posts.
    const bayLength=(roof.front-roof.back)/roof.bays, eave=4.97;
    const roofWidth=roof.right-roof.left, midX=(roof.left+roof.right)/2;
    for(let i=0;i<=roof.bays;i++){
      const v=roof.back+i*bayLength;
      for(const x of [roof.left+.22,roof.right-.22]){
        const footing=x>midX?-.10:backWalk;
        box(concrete,x,footing+.06,v,.31,.19,.31);
        tube(galvanized,[x,footing+.10,v],[x,eave+.12,v],.067);
        tube(galvanized,[x,eave-.59,v],[x+(x>midX?-.7:.7),eave-.12,v],.036);
      }
      beam([roof.left,eave,v],[roof.right,eave,v],.25);
    }
    for(let b=0;b<roof.bays;b++){
      const start=roof.back+b*bayLength, end=start+bayLength, middle=(start+end)/2;
      for(const x of [roof.left,roof.right]) beam([x,eave,start],[x,eave,end]);
      const perimeter=[];
      for(let side=0;side<4;side++) for(let i=0;i<10;i++){
        const s=i/10, sweep=Math.sin(Math.PI*s), x=roof.left+s*roofWidth, z=start+s*bayLength;
        if(side===0) perimeter.push([x,eave+.09-.23*sweep,start+.24*sweep]);
        if(side===1) perimeter.push([roof.right-.27*sweep,eave+.09-.25*sweep,z]);
        if(side===2) perimeter.push([roof.right-s*roofWidth,eave+.09-.23*sweep,end-.24*sweep]);
        if(side===3) perimeter.push([roof.left+.27*sweep,eave+.09-.25*sweep,end-s*bayLength]);
      }
      const ringX=midX-.31, peak=eave+.91, segments=8;
      function membranePoint(border,t) {
        const dx=border[0]-ringX, dz=border[2]-middle, length=Math.hypot(dx,dz);
        const fold=Math.pow(1-t,1.72);
        return [
          ringX+T.MathUtils.lerp(dx/length*.22,dx,t),
          T.MathUtils.lerp(border[1],peak,fold),
          middle+T.MathUtils.lerp(dz/length*.22,dz,t),
        ];
      }
      const vertices=[], indices=[];
      perimeter.forEach((border,i)=>{
        const next=perimeter[(i+1)%perimeter.length];
        for(let j=0;j<=segments;j++){
          const point=membranePoint(border,j/segments);
          vertices.push(...point);
          if(j<segments){
            const a=i*(segments+1)+j,b=((i+1)%perimeter.length)*(segments+1)+j;
            indices.push(a,b,a+1,b,b+1,a+1);
          }
          if(j<segments && i%2===0){
            const q=membranePoint(border,(j+1)/segments);
            tube(stitching,[point[0],point[1]-.011,point[2]],[q[0],q[1]-.011,q[2]],.005);
          }
        }
        tube(galvanized,border,next,.023);
        tube(railing,membranePoint(border,0),membranePoint(next,0),.025);
      });
      const shape=new T.BufferGeometry();
      shape.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
      shape.setIndex(indices);shape.computeVertexNormals();
      const cover=new T.Mesh(shape,cloth);
      cover.name="中心体育场白色膜棚";
      cover.castShadow=cover.receiveShadow=true;
      group.add(cover);
    }

    // The broad central aisle in the open north stand divides each seating tier into three treads.
    const stepStone=finish(0xaeb1aa,.89),seatStone=finish(0xb8b9b0,.93),joint=finish(0x8d948b,.94);
    stepStone.name="北看台石阶踏面";seatStone.name="北看台侧向过道";
    for(const stone of [stepStone,seatStone])stone.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec3 terraceStone;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec4 slabAt=vec4(position,1.);
        #ifdef USE_INSTANCING
          slabAt=instanceMatrix*slabAt;
        #endif
        terraceStone=slabAt.xyz;`);
      shader.fragmentShader="varying vec3 terraceStone;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float grain=fract(sin(dot(floor(terraceStone*47.),vec3(13.1,64.7,31.5)))*43758.54);
        float variation=.98+.10*grain-.065*sin(terraceStone.z*2.81+sin(terraceStone.x*1.37));
        diffuseColor.rgb*=variation;`);
    };
    const bays=[north.left,...north.aisles.flatMap(a=>[a.u-a.half,a.u+a.half]),north.right];
    block(seatStone,north.left,north.right,north.back-north.landingDepth,north.back,-.26,north.top);
    block(stepStone,north.left,north.right,north.front,north.front+north.apronDepth,-.19,.022);
    for(const [i,row] of rows.entries()){
      const {front,back,y}=row;
      for(let j=0;j<bays.length;j+=2){
        const a=bays[j],b=bays[j+1];
        block(concrete,a,b,back,front,-.26,y-.052);
        block(seatStone,a,b,back,front,y-.052,y);
        for(let u=a+1.1;u<b-.22;u+=1.08)block(joint,u,u+.012,back+.008,front-.008,y+.001,y+.003);
        if(i%2===0 && b-a>1.7){
          block(seatStone,a+.32,b-.28,front-.39,front-.085,y,y+.209);
          block(stepStone,a+.31,b-.27,front-.40,front-.07,y+.196,y+.224);
          block(joint,a+.34,b-.30,front-.075,front-.063,y+.025,y+.052);
          if(i===0 || i===6){
            const planter=Math.min(a+2.36,b-.39);
            block(soil,a+.42,planter,front-.348,front-.139,y+.225,y+.229);
          }
        }
      }
      for(const {u,half} of north.aisles)for(const step of row.steps){
        const {back,front,y}=step;
        block(stepStone,u-half,u+half,back,front,-.27,y);
        block(joint,u-half+.024,u+half-.024,front-.038,front-.024,y+.0005,y+.003);
      }
    }
    const a=north.aisles[1];
    for(const side of [-1,1]){
      const u=a.u+side*(a.half-.045);
      // Break the rail at the seating row so visitors can leave the aisle.
      const gap=rows[north.seatRow];
      const before=gap.steps[1].back+.018,after=gap.back-.051;
      guard([u,.026,north.front+.055],[u,rows[north.seatRow-1].y+.152,before],.53);
      guard([u,gap.y,after],[u,north.top,north.back-.04],.53);
    }
    for(const u of [north.left+.085,north.right-.085])
      guard([u,.055,north.front],[u,north.top,north.back],.57);
    const fence=north.front+north.apronDepth;
    guard([north.left+.02,.022,fence],[north.right-.02,.022,fence],.60);
    for(const [left,right] of [[north.left+.12,a.u-1.94],[a.u+1.94,north.right-.12]]){
      block(concrete,left,right,north.back-north.landingDepth-.13,north.back-north.landingDepth+.10,
        north.top-.52,north.top+.13);
      guard([left,north.top+.13,north.back-north.landingDepth-.012],
        [right,north.top+.13,north.back-north.landingDepth-.012],.42);
    }
    for(const [batches,geometry] of [[boxes,cube],[tubes,cylinder]]) {
      for(const [mat,matrices] of batches){
        const instances=new T.InstancedMesh(geometry,mat,matrices.length);
        matrices.forEach((matrix,i)=>instances.setMatrixAt(i,matrix));
        instances.castShadow=!seatTones.includes(mat) && mat!==stitching;
        instances.receiveShadow=true;
        group.add(instances);
      }
    }
    return group;
  }

  window.CampusStadiumStand={layout,distance,northFloor,northRows:rows,build};
})();

