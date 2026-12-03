(() => {
  const T=window.THREE, {clamp,lerp,smoothstep}=T.MathUtils;
  const ground=window.CampusNorthApproachGround;
  const {
    gate, cs, waterLevel, terrace, local, halfRoad, streetCenter,
    crossZ, secondCrossZ, secondHalf, junctionDistance, vergeTop, westEdge, elevations, plan,yunlin,
    grade, shore, shoreDistance, onTerrace, streetBuildings, nearBuilding, soil, entryWalk, gardenEdge,
    gardenPaths, bridge, end, bridgeHeight, bankTrail, gardenSurfaces, pathDistance,
    bridgeDistance, terrain, walkHeight, plazaWestRoad, plazaWestEdge,
  }=ground;
  const inner=ground.attachAcademicAvenue();

  function surface(scene,name,geometry,material,casts=false) {
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;mesh.castShadow=casts;mesh.receiveShadow=true;scene.add(mesh);
    return mesh;
  }
  const {strips}=window.CampusGeometry;
  const ribbon=(scene,name,material,rows,tile)=>strips(scene,name,material,[rows],tile);
  function beside(path,width,level) {
    return path.map(([x,z],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
      const dx=b[0]-a[0], dz=b[1]-a[1], scale=width/Math.hypot(dx,dz);
      return [[x+dz*scale,z-dx*scale],[x-dz*scale,z+dx*scale]].map(([u,v])=>[u,level(u,v,i),v]);
    });
  }
  function roadRows(start,end,fn,spacing=1) {
    const steps=Math.ceil(Math.abs(end-start)/spacing);
    return Array.from({length:steps+1},(_,i)=>fn(lerp(start,end,i/steps)));
  }

  function* buildGround(scene,material) {
    // Share the grid across the entire view. Keep path and bank details on a fine grid,
    // then space out the vertices on terrain that is only seen from a distance.
    function stations(start, spans) {
      const points=[start];
      for(const [end,spacing] of spans) {
        const steps=Math.ceil((end-start)/spacing);
        for(let i=1;i<=steps;i++)points.push(lerp(start,end,i/steps));
        start=end;
      }
      return points;
    }
    const columns=stations(-635,[[-145,12],[172,1.02],[253,2.7],[660,15]]);
    const rows=stations(-655,[[-334,12],[-215,2.8],[-13,1.02],[112,2.75],[560,15]]);
    const samples=new Float32Array(columns.length*rows.length);
    const sample=(col,row)=>samples[row*columns.length+col];
    const tint=new T.Color(),dampSoil=new T.Color(.36,.33,.21);
    const elevation=window.CampusModel.elevationAt;
    const datum=elevation(...plan(0,-18));
    yield;
    let end=performance.now()+8;
    for(let i=0;i<samples.length;i++) {
      const x=columns[i%columns.length],z=rows[Math.floor(i/columns.length)];
      const distant=Math.max(smoothstep(x,252,375),1-smoothstep(x,-318,-153),
        smoothstep(z,113,240),1-smoothstep(z,-515,-357));
      const near=distant<1?inner.sports.meshFloor(x,z,terrain(x,z)):0;
      const far=distant>0?(elevation(...plan(x,z))-datum)/1.86-.62:0;
      samples[i]=lerp(near,far,distant);
      if(i%512===511 && performance.now()>=end) {
        yield;
        end=performance.now()+8;
      }
    }
    const terrainGroup=new T.Group();terrainGroup.name="北门园地与临水草坡";scene.add(terrainGroup);
    material.vertexColors=true;
    const tile=42,n=new T.Vector3(),lastX=columns.length-1,lastZ=rows.length-1;
    for(let row=0;row<lastZ;row+=tile)for(let col=0;col<lastX;col+=tile) {
      const w=Math.min(tile,lastX-col),d=Math.min(tile,lastZ-row);
      const geometry=new T.PlaneGeometry(1,1,w,d);
      const {position,uv,normal}=geometry.attributes,colors=new Float32Array(position.count*3);
      for(let i=0;i<position.count;i++) {
        const u=col+i%(w+1),v=row+Math.floor(i/(w+1)),x=columns[u],z=rows[v];
        position.setXYZ(i,x,sample(u,v),z);uv.setXY(i,x/1.85,z/1.85);
        // Both tiles read gradients from the same samples at their shared rim.
        const l=Math.max(0,u-1),r=Math.min(lastX,u+1),a=Math.max(0,v-1),b=Math.min(lastZ,v+1);
        n.set((sample(l,v)-sample(r,v))/(columns[r]-columns[l]),1,
          (sample(u,a)-sample(u,b))/(rows[b]-rows[a])).normalize();
        normal.setXYZ(i,n.x,n.y,n.z);
        const m=.5+.22*Math.sin(x*.64+z*.18)+.18*Math.cos(x*.19-z*.32)+.10*Math.sin(x*.95-z*.73);
        tint.setRGB(.43+.26*m,.70+.26*m,.39+.21*m);
        const bank=shoreDistance(x,z);
        tint.lerp(dampSoil,smoothstep(bank,-.65,.03)*(1-smoothstep(bank,.46,2.08))*.80);
        tint.toArray(colors,i*3);
      }
      geometry.setAttribute("color",new T.BufferAttribute(colors,3));
      geometry.computeBoundingSphere();
      surface(terrainGroup,"北区地形",geometry,material);
      if(performance.now()>=end){yield;end=performance.now()+8;}
    }
  }
  function roadAndFootways(scene,asphalt,samples) {
    const sidewalk=new T.MeshStandardMaterial({color:0xb97570,map:samples.road,normalMap:samples.roadNormal,
      normalScale:new T.Vector2(.22,.22),roughness:.91,side:T.DoubleSide});
    // Keep the aggregate visible while giving the wearing course its own pigment.
    sidewalk.color.setRGB(2.06,.67,.55);
    sidewalk.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 walkPaving;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nwalkPaving=position.xz;");
      s.fragmentShader="varying vec2 walkPaving;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        vec2 grainCell=walkPaving*181.;
        float grain=fract(sin(dot(floor(grainCell),vec2(48.7,28.3)))*4375.);
        float nearGrain=1.-smoothstep(.45,1.3,max(fwidth(grainCell.x),fwidth(grainCell.y)));
        float faded=sin(walkPaving.y*.63+.6*sin(walkPaving.x*.71))*sin(walkPaving.x*1.53+walkPaving.y*.18);
        diffuseColor.rgb*=1.+.060*faded+nearGrain*(.27*grain-.20*step(grain,.19)-.098);`);
    };
    const curb=new T.MeshStandardMaterial({color:0xbcbbb0,roughness:.81,side:T.DoubleSide});
    curb.onBeforeCompile=s=>{
      s.vertexShader="varying float alongCurb;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nalongCurb=uv.y;");
      s.fragmentShader="varying float alongCurb;\n"+s.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
          float joint=abs(fract(alongCurb+.5)-.5);
          diffuseColor.rgb*=.72+.28*smoothstep(.003,.013+fwidth(alongCurb)*.48,joint);`);
    };
    const white=new T.MeshStandardMaterial({color:0xe4e0cf,roughness:.80,side:T.DoubleSide});
    const yellow=white.clone();yellow.color.setHex(0xd5ac58);
    const dashes=[],crossing=[];
    const make=(z,off,y)=>[streetCenter(z)+off,y,z];
    const at=(a,b,lift=0)=>{const [x,z]=yunlin.point(a,b);return [x,grade(z)+lift,z];};
    const northLip=yunlin.point(0,yunlin.crossEnd)[1],southLip=yunlin.point(0,-yunlin.crossEnd)[1];
    const streetRows=(z)=>[-1,1].map(side=>make(z,side*halfRoad(z),grade(z)));
    // Carry the oblique lip into the straight section on both edges. Moving only the
    // first row folds the west sidewalk back over the corner and exposes red triangles.
    function meetSouthLip(rows,levels){
      const merge=southLip-8;
      for(const row of rows){
        const z=row[0][2];
        if(z<=merge)break;
        for(const [i,p] of row.entries()){
          const offset=p[0]-streetCenter(z),end=yunlin.point(offset,-yunlin.crossEnd)[1];
          const station=lerp(end,merge,(southLip-z)/(southLip-merge)),x=streetCenter(station)+offset;
          row[i]=[x,levels[i](x,station),station];
        }
      }
    }
    const plazaNorth=plazaWestRoad.z-plazaWestRoad.half,plazaSouth=plazaWestRoad.z+plazaWestRoad.half;
    const [,mouthNorth]=plazaWestEdge(plazaNorth),[,mouthSouth]=plazaWestEdge(plazaSouth);
    const mouth=roadRows(mouthNorth,mouthSouth,streetRows);
    const southStreet=[...roadRows(southLip,mouthNorth,streetRows).slice(0,-1),
      ...mouth,...roadRows(mouthSouth,-343,streetRows).slice(1)];
    const roadLevel=(_x,z)=>grade(z);
    meetSouthLip(southStreet,[roadLevel,roadLevel]);
    strips(scene,"大学路北段路面",asphalt,[southStreet],1.72);
    const corners=[[1,1],[1,-1],[-1,-1],[-1,1]];
    const outline=corners.flatMap(([side,end],i)=>{
      const points=yunlin.corner(side,end);
      return i%2?points.reverse():points;
    });
    // The gate-side lip changes bearing at the avenue centre line.
    outline.push(yunlin.point(0,yunlin.crossEnd));
    window.CampusGeometry.gradedPatch(scene,"大学路与云林路路口铺面",outline,(_x,z)=>grade(z),asphalt,.68);
    const inboundSolidStart=-36.6;
    for(const side of [-1,1]) {
      const curbTop=(x,z)=>grade(z)+vergeTop(x,z);
      const bottom=(_x,z)=>grade(z)+.003;
      function band(name,mat,inside,outside,heightA,heightB,tile,spans=[[southLip,-343]]) {
        const runs=[],pads=[inside,outside];
        const vertex=([x,z],i)=>[x,(i?heightB:heightA)(x,z),z];
        const rowsBetween=(from,to)=>roadRows(from,to,z=>pads.map((pad,i)=>
          vertex([streetCenter(z)+side*(halfRoad(z)+pad),z],i)));
        const plazaRow=py=>pads.map((pad,i)=>vertex(plazaWestEdge(py,pad),i));
        for(const [first,to] of spans) {
          const from=Math.min(first,southLip);
          if(from<=to)continue;
          const sections=[];
          if(side>0 && from>mouthNorth && to<mouthSouth) {
            const northRamp=roadRows(plazaNorth-plazaWestRoad.ramp,plazaNorth,plazaRow,.24);
            const southRamp=roadRows(plazaSouth,plazaSouth+plazaWestRoad.ramp,plazaRow,.24);
            const north=rowsBetween(from,Math.max(northRamp[0][0][2],northRamp[0][1][2]));
            const outer=southRamp.at(-1);
            const south=rowsBetween(Math.min(outer[0][2],outer[1][2]),to);
            sections.push([...north.slice(0,-1),...northRamp],[...southRamp,...south.slice(1)]);
          } else sections.push(rowsBetween(from,to));
          if(from===southLip)meetSouthLip(sections[0],[heightA,heightB]);
          runs.push(...sections);
        }
        return strips(scene,name,mat,runs,tile);
      }
      band("大学路彩色人行道",sidewalk,.14,2.44,curbTop,curbTop,1.26);
      band("人行道花岗岩路缘",curb,-.012,.018,bottom,curbTop,.67);
      band("路缘压顶",curb,.018,.15,curbTop,curbTop,.67);
      const courtEntrance=local(799.5,356.2)[1];
      const curbRuns=side<0?[[southLip,-343]]:[[southLip,courtEntrance+1.46],[courtEntrance-1.46,-343]];
      band("人行道外缘",curb,2.44,2.56,curbTop,curbTop,.67,curbRuns);
      // The double yellow line and dashed lane divisions stop at the junction.
      for(const [start,end] of [[-33,northLip+2.1],[southLip-2.1,-165.5],[-180.2,-287.45],[-301.1,-338]]) {
        ribbon(scene,"道路中心标线",yellow,roadRows(start,end,z=>
          [make(z,side*.050,grade(z)+.009),make(z,side*.112,grade(z)+.009)]));
        for(let z=start;z>end+2.25;z-=5.35){
          if(side>0 && z>northLip && z<inboundSolidStart)continue;
          dashes.push([z,z-2.20].map(v=>{
            const half=entryWalk.contains(v)?entryWalk.road(v):halfRoad(v);
            return [make(v,side*half*.5-.032,grade(v)+.012),make(v,side*half*.5+.032,grade(v)+.012)];
          }));
        }
      }
    }
    const inboundEnd=yunlin.crossingPoint(true,1,yunlin.mainHalf/2,1.675)[1];
    dashes.push(roadRows(inboundSolidStart,inboundEnd,z=>[-.029,.029].map(d=>make(z,entryWalk.road(z)*.5+d,grade(z)+.012))));
    const arrows=[];
    function laneArrow(side,fraction,z,turn){
      const v=(u,a)=>{const atZ=z-side*a,width=side>0?entryWalk.road(atZ):halfRoad(atZ);
        return make(atZ,side*(fraction*width+u),grade(atZ)+.014);};
      const stem=(width,along)=>[v(-width,along),v(width,along)];
      arrows.push([stem(.044,-.76),stem(.044,.31)],[stem(.17,.31),stem(0,.77)]);
      if(turn){
        const fork=(reach,back,front)=>[v(turn*reach,back),v(turn*reach,front)];
        arrows.push([fork(.035,-.35,-.21),fork(.26,-.04,.06)],[fork(.255,-.15,.19),fork(.44,.02,.02)]);
      }
    }
    for(const z of [-34.8,inboundEnd+3.24]){
      laneArrow(1,.25,z,-1);laneArrow(1,.75,z,1);
    }
    const outwardZ=yunlin.crossingPoint(true,-1,-yunlin.mainHalf/2,-4.42)[1];
    laneArrow(-1,.25,outwardZ,0);laneArrow(-1,.75,outwardZ,0);
    strips(scene,"云林路口车道导向箭头",white,arrows);
    function turnPaths(ends,inside,outside,bottom=false) {
      const widths=Math.max(1,Math.ceil((outside-inside)/.25));
      return ends.flatMap(([side,end])=>Array.from({length:widths},(_,n)=>{
        const lo=lerp(inside,outside,n/widths),hi=lerp(inside,outside,(n+1)/widths);
        const outer=yunlin.corner(side,end,hi);
        const rise=([x,z],kerb=false)=>[x,grade(z)+(kerb?.002:vergeTop(x,z)),z];
        const curve=yunlin.corner(side,end,lo).map((point,i)=>[rise(point,bottom),rise(outer[i])]);
        const leg=roadRows(0,3.6,d=>[lo,hi].map((width,i)=>
          rise(yunlin.point(side*(yunlin.mainEnd+d),end*(yunlin.crossHalf+width)),bottom && i===0)),.62);
        // Adjacent quadrants wind in opposite directions; the asphalt has a single visible face.
        for(const rows of [curve,leg]){
          const [a,b]=rows[0],c=rows[1][0];
          if((b[2]-a[2])*(c[0]-a[0])<(b[0]-a[0])*(c[2]-a[2]))rows.forEach(pair=>pair.reverse());
        }
        return [curve,leg];
      }).flat());
    }
    const nearTurns=corners.filter(([,end])=>end>0),farTurns=corners.filter(([,end])=>end<0);
    strips(scene,"绿岛外侧灰色转角",asphalt,turnPaths(nearTurns,0,2.44),1.72);
    strips(scene,"云林路口转角人行道",asphalt,turnPaths(farTurns,.14,2.44),1.72);
    strips(scene,"云林路口弧形缘石",curb,turnPaths(farTurns,-.012,.14,true),.67);
    const yunlinRoad=window.CAMPUS.roads.find(road=>road.id==="yunlin-road");
    const sideRows=x=>[-3.25,3.25].map(d=>{
      const z=crossZ(x)+d,lift=.012*smoothstep(Math.abs(x-streetCenter(z)),9,14);
      return [x,grade(z)+lift,z];
    });
    const left=roadRows(-96,yunlin.point(-yunlin.mainEnd,0)[0],sideRows);
    const right=roadRows(yunlin.point(yunlin.mainEnd,0)[0],local(...yunlinRoad.points[0])[0],sideRows);
    left[left.length-1]=[-yunlin.crossHalf,yunlin.crossHalf].map(b=>at(-yunlin.mainEnd,b));
    right[0]=[-yunlin.crossHalf,yunlin.crossHalf].map(b=>at(yunlin.mainEnd,b));
    strips(scene,"大学路第一处横向路口",asphalt,[left,right],1.72);
    ribbon(scene,"综合训练馆北侧横路与过溪桥",asphalt,roadRows(-113,92,x=>
      [-secondHalf,secondHalf].map(d=>[x,grade(secondCrossZ(x)+d)+.018,secondCrossZ(x)+d])),1.72);
    // The first vertex of each branch row is the same vertex on the main carriageway.
    ribbon(scene,"大学路广场西口",asphalt,mouth.map(([,edge])=>{
      const py=plan(edge[0],edge[2])[1];
      const [x,z]=local(plazaWestRoad.start,py);
      return [edge,[x,grade(z),z]];
    }),1.72);
    for(const py of [552.5,561.4]) for(let px=755.3;px<765.4;px+=.59) {
      crossing.push([px,px+.30].map(a=>[-.99,.99].map(d=>{
        const [x,z]=local(a,py+d);return [x,grade(z)+.032,z];
      })));
    }
    const endX=local(777,432.6)[0];
    for(const offset of [-5.25,5.25]) for(let x=endX-4.94;x<endX+4.94;x+=.59)
      crossing.push([x,x+.30].map(u=>[-1.02,1.02].map(v=>{
        const z=secondCrossZ(u)+offset+v;return [u,grade(z)+.032,z];
      })));
    // The asphalt shows through the four bands. Opposite arms carry opposite-facing chevrons.
    const paint=new T.MeshStandardMaterial({roughness:.94,side:T.DoubleSide,transparent:true,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    paint.onBeforeCompile=s=>{
      s.vertexShader="attribute vec3 stripeUV; varying vec3 crossUV; varying vec2 paintGround;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\ncrossUV=stripeUV; paintGround=position.xz;");
      s.fragmentShader="varying vec3 crossUV; varying vec2 paintGround;\n"+s.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
        float phase=crossUV.y-abs(crossUV.x-.18)*1.28;
        float aa=clamp(fwidth(phase)*.60,.009,.49);
        float stroke=1.-smoothstep(.105-aa,.105+aa,abs(fract(phase+.5)-.5));
        stroke=mix(stroke,.21,smoothstep(.48,1.23,fwidth(phase)));
        float amber=step(3.,mod(floor(phase+.5),7.));
        diffuseColor.rgb=mix(vec3(.80,.81,.78),vec3(.83,.49,.17),amber);
        float fleck=fract(sin(dot(floor(paintGround*103.),vec2(19.4,73.9)))*4375.);
        float close=1.-smoothstep(.30,.93,103.*max(fwidth(paintGround.x),fwidth(paintGround.y)));
        float wear=.75+.068*sin(crossUV.y*1.82+crossUV.x*4.)-close*.23*step(.90,fleck);
        float opening1=(1.-smoothstep(.022,.042,abs(crossUV.z-.27)))*smoothstep(-.1,.45,-crossUV.x);
        float opening2=(1.-smoothstep(.027,.045,abs(crossUV.z-.61)))*smoothstep(-.2,.46,crossUV.x);
        diffuseColor.a*=stroke*wear*(1.-max(opening1,opening2))*(1.-smoothstep(.91,.98,abs(crossUV.x)));`);
    };
    const bands=[],stripeUV=[],borders=[],stops=[];
    for(const side of [-1,1])for(const main of [true,false]) {
      // The gate-side band spans the flared apron beyond the islands. The south one meets the narrower footways.
      const span=(main?yunlin.mainHalf+(side>0?2.03:0):yunlin.crossHalf)-.05,half=main?.90:.80;
      const vertex=(u,v,lift)=>{const [x,z]=yunlin.crossingPoint(main,side,u,v);return [x,grade(z)+lift,z];};
      const pair=(low,high,lift)=>roadRows(-span,span,u=>[low,high].map(v=>
        vertex(u,v,lift)),.48);
      const rows=pair(-half,half,.012),count=main?(side>0?23:18):13;
      bands.push(rows);
      rows.forEach((_,i)=>{
        const u=i/(rows.length-1),t=(main?side:-side)*count*u;
        stripeUV.push(-1,t,u,1,t,u);
      });
      borders.push(pair(-half,-half+.041,.014),pair(half-.041,half,.014));
      if(main) stops.push(roadRows(.12,yunlin.mainHalf-.05,a=>[.70,.85].map(gap=>vertex(side*a,side*(half+gap),.015)),.48));
    }
    const marking=strips(scene,"云林路口四侧浅色过街带",paint,bands);
    marking.geometry.setAttribute("stripeUV",new T.Float32BufferAttribute(stripeUV,3));
    strips(scene,"云林路口过街带边线",white,borders);
    strips(scene,"大学路云林路口停止线",white,stops);
    strips(scene,"路面分道线",white,dashes);strips(scene,"路口人行横道",white,crossing);
    return sidewalk;
  }

  function lakeAndGarden(scene,maps,samples) {
    const land=window.CampusWalkLandscape;
    const paving=new T.MeshStandardMaterial({color:0xd2caba,map:maps.slabs,roughness:.87,side:T.DoubleSide});
    const mortar=new T.MeshStandardMaterial({color:0xb0afa3,map:maps.slabs,roughness:.88,side:T.DoubleSide});
    const gravel=new T.MeshStandardMaterial({color:0xc6ad8c,map:samples.road,
      normalMap:samples.roadNormal,normalScale:new T.Vector2(.34,.34),
      roughness:.96,envMapIntensity:.34,side:T.DoubleSide});
    gravel.color.multiplyScalar(1.68);
    gravel.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec3 trailPoint;\n"+shader.vertexShader.replace("#include <uv_vertex>",
        "#include <uv_vertex>\ntrailPoint=vec3(position.xz,uv.x);\nvUv=position.xz/.86;");
      shader.fragmentShader="varying vec3 trailPoint;\n"+shader.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
        vec2 cell=trailPoint.xy*126.;
        float pebble=fract(sin(dot(floor(cell),vec2(39.28,14.56)))*4375.6);
        float closePebble=1.-smoothstep(.4,1.4,max(fwidth(cell.x),fwidth(cell.y)));
        float damp=sin(trailPoint.x*.94+sin(trailPoint.y*1.4))*sin(trailPoint.y*1.08);
        vec2 fleck=trailPoint.xy*47.,tile=floor(fleck);
        float shape=fract(sin(dot(tile,vec2(61.19,44.75)))*3774.13);
        float offset=fract(sin(dot(tile,vec2(18.81,73.22)))*3172.96);
        vec2 centre=vec2(.29+.42*shape,.29+.42*offset);
        vec2 delta=(fract(fleck)-centre)*vec2(1.+offset*.55,.82+shape*.65);
        float radius=.09+.21*offset;
        float chip=(1.-smoothstep(radius*.48,radius,max(abs(delta.x),abs(delta.y))+.27*length(delta)))*
          step(.58,shape)*(1.-smoothstep(.35,1.18,max(fwidth(fleck.x),fwidth(fleck.y))));
        float crossTrail=abs(trailPoint.z/.30-1.);
        float ragged=sin(trailPoint.x*9.3+trailPoint.y*3.7)*sin(trailPoint.y*14.9)*.12;
        float edge=smoothstep(.63,1.03,crossTrail+.15*damp+ragged);
        diffuseColor.rgb*=(1.02+.14*damp+closePebble*(.39*pebble-.17));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.73,.79,.60),edge*.76);
        diffuseColor.rgb*=1.+chip*(.21+.31*edge);`);
    };
    for(const {points,half,levels,roadEnd,isBank} of gardenSurfaces) {
      const edges=beside(points,half,(_x,_z,j)=>levels[j]);
      if(roadEnd!==undefined) {
        const mouth=points.at(roadEnd);
        for(let j=0;j<points.length;j++){
          const [x,z]=points[j],d=Math.max(0,x-gardenEdge(z));
          if(Math.abs(z-mouth[1])>3 || d>1.8)continue;
          const blend=1-smoothstep(d,0,1.8);
          for(const p of edges[j]){
            const verge=gardenEdge(p[2]);
            p[0]=Math.max(verge,lerp(p[0],verge+d,blend));
            p[1]=lerp(p[1],grade(p[2]),blend);
          }
        }
      }
      if(isBank) {
        edges.forEach((row,i)=>{
          const [x,z]=points[i],taper=lerp(.72/half,1,smoothstep(i,0,6));
          row.forEach((p,side)=>{
            const wear=.037*Math.sin(i*.48+side*1.39)+.019*Math.sin(i*1.14+side*.38);
            const width=taper+wear*smoothstep(i,0,5);
            p[0]=x+(p[0]-x)*width;p[2]=z+(p[2]-z)*width;
          });
        });
      }
      ribbon(scene,isBank?"文思湖西南岸小径":"临湖园路",isBank?gravel:paving,edges,isBank?2.8:1.28);
      for(const side of [0,1]) {
        const skirt=edges.map(row=>{
          const [x,y,z]=row[side];return [[x,y,z],[x,y-(isBank?.083:.115),z]];
        });
        ribbon(scene,isBank?"岸径浅石收边":"园路侧石",mortar,skirt,.72);
      }
    }
    const shape=new T.Shape(shore.map(([x,z])=>new T.Vector2(x,-z)));
    const geometry=new T.ShapeGeometry(shape);
    geometry.rotateX(-Math.PI/2);geometry.translate(0,waterLevel,0);
    const water=land.waterMaterial({reflectionWeight:.93,rippleStrength:.76});
    const lake=surface(scene,"文思湖东端水面",geometry,water);
    const lakeReach=camera=>camera.name==="校园航拍" || (camera.name==="步行视角" &&
      camera.position.z< -16 && camera.position.z> -78 && camera.position.x>Math.min(9,gardenEdge(camera.position.z)-1.35));
    const facingLake=new T.Vector3();
    land.reflectWater(lake,water.uniforms,waterLevel,lakeReach,camera=>{
      if(camera.name==="校园航拍")return true;
      if(!lakeReach(camera))return false;
      // The planted bank screens the water when walking along the road. A turn
      // towards the lake opens that sightline before the visitor reaches its shore.
      const {x,z}=camera.position;
      if(x>=22)return true;
      camera.getWorldDirection(facingLake);
      if(facingLake.x<=.55)return false;
      const verge=gardenEdge(z);
      if(x>=verge)return true;
      const opening=z+(verge-x)*facingLake.z/facingLake.x;
      return Math.abs(opening+55)<1.65;
    });
    const platform=new T.CylinderGeometry(1,1,1,84);
    const {position,normal,uv}=platform.attributes;
    for(let i=0;i<position.count;i++) {
      if(normal.getY(i)>.9) uv.setXY(i,position.getX(i)*terrace.rx/1.28,position.getZ(i)*terrace.rz/1.28);
      else if(Math.abs(normal.getY(i))<.01) uv.setX(i,uv.getX(i)*Math.PI*(terrace.rx+terrace.rz)/1.28);
    }
    const deck=surface(scene,"临湖休息平台",platform,[mortar,paving,mortar],true);
    deck.scale.set(terrace.rx,terrace.top-waterLevel+.28,terrace.rz);
    deck.position.set(terrace.x,terrace.top-deck.scale.y/2,terrace.z);
    const cap=[];
    for(let i=0;i<=100;i++) {
      const a=i*Math.PI/50;
      cap.push([1,.92].map(f=>[terrace.x+terrace.rx*f*Math.cos(a),terrace.top+.004,terrace.z+terrace.rz*f*Math.sin(a)]));
    }
    ribbon(scene,"临水压顶",mortar,cap,.69);
    const timber=new T.MeshStandardMaterial({map:samples.wensiDeck,normalMap:samples.wensiDeckNormal,
      normalScale:new T.Vector2(.44,.46),roughness:.78,envMapIntensity:.34,side:T.DoubleSide});
    timber.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 deckUV;\n"+s.vertexShader.replace("#include <uv_vertex>",
        "#include <uv_vertex>\ndeckUV=uv;\nvUv=uv*vec2(.72,.78);");
      s.fragmentShader="varying vec2 deckUV;\n"+s.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
          float edge=1.-smoothstep(.025,.17,min(deckUV.x,1.44-deckUV.x));
          float wear=sin(deckUV.y*.59+sin(deckUV.x*4.6))*sin(deckUV.x*2.9);
          diffuseColor.rgb*=(.95+.15*wear)*(1.-.14*edge);`);
    };
    const deckEdges=beside(bridge,.72,bridgeHeight);
    ribbon(scene,"文思湖折桥桥面",timber,deckEdges);
    const fascia=new T.MeshStandardMaterial({color:0x755c46,roughness:.83,side:T.DoubleSide});
    for(const side of [0,1]) {
      const skirt=deckEdges.map(row=>{const [x,y,z]=row[side];return [[x,y,z],[x,y-.13,z]];});
      ribbon(scene,"折桥侧梁",fascia,skirt);
    }
    return water;
  }

  // Furniture and façade pieces share instance batches across the entire reach.
  function furnishings(scene,maps,samples) {
    const box=new T.BoxGeometry(1,1,1), round=new T.CylinderGeometry(1,1,1,14);
    const oval=new T.SphereGeometry(1,18,10);
    const batches=new Map(), pose=new T.Object3D(), centerPoint=new T.Vector3(), axisY=new T.Vector3(0,1,0);
    const fixtures=[];
    function instance(name,geo,material,tile="") {
      const key=name+tile;
      let batch=batches.get(key);
      if(!batch) {batch={name,geo,material,matrices:[]};batches.set(key,batch);}
      pose.updateMatrix();batch.matrices.push(pose.matrix.clone());
    }
    function part(name,geo,material,x,y,z,w,h,d,yaw=0,pitch=0,tile="") {
      pose.position.set(x,y,z);pose.rotation.set(0,yaw,0);pose.scale.set(w,h,d);
      if(pitch) pose.rotateX(pitch);
      instance(name,geo,material,tile);
    }
    function roundPost(name,material,a,b,r) {
      const start=new T.Vector3(...a),delta=new T.Vector3(...b).sub(start);
      centerPoint.copy(start).addScaledVector(delta,.5);
      pose.position.copy(centerPoint);pose.scale.set(r,delta.length(),r);
      pose.quaternion.setFromUnitVectors(axisY,delta.normalize());instance(name,round,material);
    }
    const metal=new T.MeshStandardMaterial({color:0xaaaead,roughness:.48,metalness:.5});
    const base=new T.MeshStandardMaterial({color:0x838783,roughness:.80});
    const fixture=new T.MeshStandardMaterial({color:0x9d9f97,roughness:.39,metalness:.47});
    const glass=new T.MeshStandardMaterial({color:0xd4d5c5,roughness:.30});
    // Seven low, round stones can be counted on the sunlit southeast corner of the aerial.
    const stoneLine=yunlin.corner(-1,-1,.53);
    for(let i=0;i<=12;i+=2){
      const [x,z]=stoneLine[i],y=grade(z)+vergeTop(x,z);
      part("云林路东南街角石墩",oval,base,x,y+.093,z,.126,.123,.126);
      fixtures.push([x,z,.20]);
    }
    const lightCurve=new T.CatmullRomCurve3([[0,0,0],[.05,.28,0],[.29,.50,0],[.82,.69,0],[1.56,.79,0]]
      .map(p=>new T.Vector3(...p)));
    const arm=new T.TubeGeometry(lightCurve,24,.032,8,false);
    for(const side of [-1,1]) {
      for(let z=-25+(side<0?5:0);z> -328;z-=17.6) {
        if(junctionDistance(streetCenter(z)+side*halfRoad(z),z)<1.8) continue;
        const half=entryWalk.half(side,z);
        // Keep the island and junction mouth clear of the post that would fall on the through path.
        if(half<=.42 && Math.abs(z-crossZ(streetCenter(z)+side*halfRoad(z)))<yunlin.crossEnd+1)continue;
        const x=half>.42?entryWalk.mid(side,z)-side*(half-.32):streetCenter(z)+side*(halfRoad(z)+2.61);
        const y=entryWalk.surface(x,z)??terrain(x,z);
        const yaw=side>0?Math.PI:0, height=4.37;
        part("路灯石座",round,base,x,y+.10,z,.17,.20,.17);
        roundPost("路灯下节",metal,[x,y+.13,z],[x,y+.74,z],.086);
        roundPost("大学路灯柱",metal,[x,y+.72,z],[x,y+height,z],.052);
        part("路灯弯臂",arm,metal,x,y+height-.03,z,1,1,1,yaw);
        part("灯罩",oval,fixture,x-side*1.61,y+height+.76,z,.265,.061,.115);
        part("灯下玻璃",oval,glass,x-side*1.63,y+height+.725,z,.223,.036,.083);
        fixtures.push([x,z,.15]);
      }
    }
    const slat=new T.MeshStandardMaterial({color:0x986442,roughness:.70});
    slat.onBeforeCompile=s=>{
      s.vertexShader="varying vec2 slatUV;\n"+s.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nslatUV=position.xz;");
      s.fragmentShader="varying vec2 slatUV;\n"+s.fragmentShader.replace("#include <color_fragment>",
        `#include <color_fragment>
         float ring=sin(slatUV.y*82.+2.1*sin(slatUV.x*4.3)+.64*sin(slatUV.x*13.+slatUV.y*12.));
         diffuseColor.rgb*=.87+.15*ring+.11*sin(slatUV.y*215.+ring);`);
    };
    const frame=new T.MeshStandardMaterial({color:0x505a58,metalness:.46,roughness:.57});
    function bench(x,z,yaw,y) {
      const cs=Math.cos(yaw),sn=Math.sin(yaw);
      const p=(u,v)=>[x+cs*u+sn*v,z-sn*u+cs*v];
      const append=(name,material,u,h,v,w,thick,d)=>{
        const [px,pz]=p(u,v);part(name,box,material,px,y+h,pz,w,thick,d,yaw);
      };
      for(const u of [-.39,.39]) {
        append("座椅支脚",frame,u,.118,0,.055,.235,.21);
        append("座椅地脚",frame,u,.016,0,.115,.032,.29);
        append("靠背支架",frame,u,.32,-.108,.033,.31,.033);
      }
      for(const v of [-.11,-.037,.037,.11]) append("木座条",slat,0,.235,v,1.10,.044,.062);
      for(const h of [.342,.429]) append("靠背木条",slat,0,h,-.119,1.10,.064,.038);
      fixtures.push([x,z,.43]);
    }
    bench(terrace.x-.10,terrace.z-2.05,-.25,terrace.top);
    bench(terrace.x+1.51,terrace.z-1.82,-.55,terrace.top);
    function woodMember(color,vertical=false) {
      const material=new T.MeshStandardMaterial({color,map:samples.wensiDeck,roughness:.81,envMapIntensity:.29});
      const long=vertical?"position.y":"position.z", width=vertical?"position.z":"position.y";
      material.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",
          `#include <uv_vertex>
          float offset=0.14;
          #ifdef USE_INSTANCING
            offset+=.16*fract(dot(instanceMatrix[3].xz,vec2(.631,.482)));
          #endif
          vUv=vec2(offset+.62*(${long}+.5),.46+.044*(abs(normal.x)>.5?${width}:position.x));`);
      };
      material.customProgramCacheKey=()=>vertical?"wensi-post-grain":"wensi-rail-grain";
      return material;
    }
    const railWood=woodMember(0xd1bfaa),postWood=woodMember(0xcab69f,true);
    const joistWood=new T.MeshStandardMaterial({color:0x5a4b3c,roughness:.91});
    const fitting=new T.MeshStandardMaterial({color:0x55504b,roughness:.5,metalness:.42});
    const section=new T.Shape([[-.5,-.37],[-.37,-.5],[.37,-.5],[.5,-.37],
      [.5,.37],[.37,.5],[-.37,.5],[-.5,.37]].map(p=>new T.Vector2(...p)));
    const railProfile=new T.ExtrudeGeometry(section,{depth:1,bevelEnabled:false});
    railProfile.translate(0,0,-.5);
    const postProfile=railProfile.clone().rotateX(-Math.PI/2);
    const railStart=new T.Vector3(),railEnd=new T.Vector3(),basis=new T.Matrix4();
    function beamBetween(name,material,a,b,width,height) {
      railStart.set(...a);railEnd.set(...b);
      pose.position.copy(railStart).lerp(railEnd,.5);
      pose.quaternion.setFromRotationMatrix(basis.lookAt(railEnd,railStart,axisY));
      pose.scale.set(width,height,railStart.distanceTo(railEnd)+.016);
      instance(name,railProfile,material);
    }
    const rails=beside(bridge,.67,bridgeHeight);
    for(const side of [0,1]) {
      const posts=rails.map(row=>row[side]).filter(p=>!onTerrace(p[0],p[2]))
        .filter((_,i,run)=>i%4===0 || i===run.length-1);
      for(const [i,p] of posts.entries()) {
        const prev=posts[Math.max(0,i-1)],next=posts[Math.min(posts.length-1,i+1)];
        const dx=next[0]-prev[0],dz=next[2]-prev[2],length=Math.hypot(dx,dz);
        const yaw=Math.atan2(dx,dz),inward=side===0?-1:1;
        const nx=inward*dz/length,nz=-inward*dx/length;
        part("折桥栏柱",postProfile,postWood,p[0],p[1]+.24,p[2],.082,.69,.09,yaw);
        for(const height of [.25,.525]) {
          const y=p[1]+height;
          roundPost("折桥栏柱紧固件",fitting,
            [p[0]+nx*.041,y,p[2]+nz*.041],[p[0]+nx*.054,y,p[2]+nz*.054],.0105);
        }
        if(i>0) {
          const last=posts[i-1];
          beamBetween("折桥扶手",railWood,[last[0],last[1]+.525,last[2]],[p[0],p[1]+.525,p[2]],.067,.064);
          beamBetween("折桥下横木",railWood,[last[0],last[1]+.25,last[2]],[p[0],p[1]+.25,p[2]],.046,.049);
        }
      }
    }
    for(let i=5;i<rails.length-3;i+=12) {
      const pair=rails[i];
      if(pair.some(([x,,z])=>onTerrace(x,z))) continue;
      const [left,right]=pair.map(([x,y,z])=>[x,y-.156,z]);
      beamBetween("折桥横托梁",joistWood,left,right,.119,.104);
      for(const [x,y,z] of pair) {
        const foot=waterLevel-.55,top=y-.19;
        part("折桥桥脚",box,base,x,(top+foot)/2,z,.125,top-foot,.125);
      }
    }
    const stone=new T.MeshStandardMaterial({color:0xc0b9a3,map:maps.slabs,roughness:.80});
    const soil=new T.MeshLambertMaterial({color:0x716753,map:maps.leafFloor});
    function treePit(x,z,r) {
      const y=grade(z)+.107, d=r*2;
      part("树池种植土",box,soil,x,y-.005,z,d,.014,d);
      for(const side of [-1,1]) {
        part("树池石框",box,stone,x+side*(r+.04),y+.01,z,.075,.044,d+.15);
        part("树池石框",box,stone,x,y+.01,z+side*(r+.04),d,.044,.075);
      }
    }

    const wall=new T.MeshStandardMaterial({color:0xd6d2c2,roughness:.89});
    const band=new T.MeshStandardMaterial({color:0xb9ad98,roughness:.82});
    const pane=new T.MeshStandardMaterial({color:0x4c6062,roughness:.24,metalness:.39});
    const reveal=new T.MeshStandardMaterial({color:0x686e66,roughness:.89});
    const sill=new T.MeshStandardMaterial({color:0xdedbd0,roughness:.70});
    const screen=new T.MeshStandardMaterial({color:0xb4aea0,roughness:.85});
    const render=new T.MeshStandardMaterial({color:0xd3c2a9,roughness:.87});
    const eaves=new T.MeshStandardMaterial({color:0x71695e,roughness:.77});
    const annexGlass=new T.MeshStandardMaterial({color:0xa7b1aa,map:samples.galleryRoom,roughness:.41,metalness:.19});
    function weatheredFinish(color,roof=false) {
      const material=new T.MeshStandardMaterial({color,roughness:.91,envMapIntensity:.22});
      material.onBeforeCompile=shader=>{
        shader.vertexShader="varying vec3 weatherPoint; varying vec2 roofCourse;\n"+
          shader.vertexShader.replace("#include <begin_vertex>",`#include <begin_vertex>
          weatherPoint=(instanceMatrix*vec4(position,1.)).xyz;
          roofCourse=position.xz*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));`);
        shader.fragmentShader=`
          varying vec3 weatherPoint; varying vec2 roofCourse;
          float finishHash(vec2 p){return fract(sin(dot(p,vec2(36.91,78.51)))*4261.93);}
          float finishNoise(vec2 p){
            vec2 k=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(finishHash(k),finishHash(k+vec2(1.,0.)),f.x),
              mix(finishHash(k+vec2(0.,1.)),finishHash(k+1.),f.x),f.y);
          }
        `+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
          vec2 p=vec2(weatherPoint.x+weatherPoint.z*.73,weatherPoint.y+weatherPoint.z*.38);
          vec2 grit=p*172.;
          float grain=finishHash(floor(grit));
          float closeGrain=1.-smoothstep(.38,1.3,max(fwidth(grit.x),fwidth(grit.y)));
          float shade=finishNoise(p*1.12),rain=finishNoise(p*vec2(7.2,.46));
          diffuseColor.rgb*=(.79+.24*shade+.13*rain+closeGrain*(.23*grain-.11));
          ${roof?`
          float ribs=abs(fract(roofCourse.x/.38)-.5);
          float joint=1.-smoothstep(.012,.041+fwidth(roofCourse.x)*.5,ribs);
          diffuseColor.rgb*=1.-.18*joint;
          `:""}`);
      };
      material.customProgramCacheKey=()=>roof?"wensi-roof":"wensi-render";
      return material;
    }
    const lakeRoofs=[0x777770,0x6d7471,0x78756c,0x696d69].map(color=>weatheredFinish(color,true));
    const lakeWalls=[0xc9bdab,0xc4bba8,0xc7bfad,0xbcb39f].map(color=>weatheredFinish(color));
    const lakePlinth=weatheredFinish(0x827e6f);
    const windowFrame=new T.MeshStandardMaterial({color:0xaca89a,roughness:.61,metalness:.23});
    const windowSill=weatheredFinish(0xb5afa0);
    const lakeGlass=[0x3f4c47,0x616c64,0x726f62].map(color=>
      new T.MeshStandardMaterial({color,roughness:.29,metalness:.18,envMapIntensity:.44}));
    const gable=new T.ExtrudeGeometry(new T.Shape([
      new T.Vector2(-.5,0),new T.Vector2(.5,0),new T.Vector2(0,1)
    ]),{depth:1,bevelEnabled:false});
    gable.translate(0,0,-.5);gable.rotateY(Math.PI/2);
    function lakesideBuilding(at,w,d,h,index) {
      const levelCount=Math.max(3,Math.round(h/1.76)),pitch=h/levelCount;
      const wallSkin=lakeWalls[index],thick=.26,rise=.49,half=d*.5+.25;
      const wallName=`文思湖西岸低楼墙体 ${index+1}`;
      const angle=Math.atan2(rise,half);
      at("文思湖西岸低楼山墙",render,0,h,0,w,rise,d,0,gable);
      at("文思湖西岸低楼屋脊",eaves,0,h+rise+.04,0,w+.53,.072,.10);
      at("文思湖西岸低楼石基",lakePlinth,0,.09,0,w+.08,.39,d+.08);
      at("文思湖低楼檐口压边",windowSill,0,h-.028,0,w+.26,.103,d+.27);
      at("文思湖低楼内墙",reveal,0,h*.5,0,w-.54,h,d-.54);
      for(const side of [-1,1]) {
        at(`文思湖西岸低楼屋面 ${index+1}`,lakeRoofs[index],0,h+rise*.5,side*half*.5,
          w+.52,.055,Math.hypot(half,rise),side*angle);
        at("文思湖西岸低楼檐沟",eaves,0,h-.035,side*half,w+.54,.087,.13);
        at("文思湖西岸低楼落水管",windowFrame,w*.5-.39,h*.50,side*(d*.5+.067),.034,h*.97,.034,0,round);
        at("文思湖低楼檐沟接管",windowFrame,w*.5-.39,h-.15,side*(d*.5+.14),.075,.075,.17);
        buildFace(side,false);
        buildFace(side,true);
      }
      function buildFace(side,end) {
        const span=end?d-2*thick:w,out=end?w*.5:d*.5;
        const bays=Math.max(3,Math.round(span/(end?2.42:1.71))),step=(span-.40)/bays;
        const opening=step*(end?.62:.70),bottom=pitch*.335,top=pitch*.875;
        const height=top-bottom,roughEdge=(step-opening)*.5;
        const put=end?
          (name,mat,u,y,offset,width,high,depth)=>at(name,mat,side*(out+offset),y,u,depth,high,width):
          (name,mat,u,y,offset,width,high,depth)=>at(name,mat,u,y,side*(out+offset),width,high,depth);
        for(let floor=0;floor<levelCount;floor++) {
          const floorY=floor*pitch,y=floorY+(bottom+top)*.5,inner=-thick*.5;
          put(wallName,wallSkin,0,floorY+bottom*.5,inner,span,bottom,thick);
          put(wallName,wallSkin,0,floorY+(top+pitch)*.5,inner,span,pitch-top,thick);
          put("文思湖低楼薄腰线",windowSill,0,floorY+.067,.021,span,.038,.060);
          for(let j=0;j<=bays;j++) {
            const u=(j-bays*.5)*step;
            const cut=j===0 || j===bays;
            const offset=j===0?-(.20-roughEdge)*.5:j===bays?(.20-roughEdge)*.5:0;
            put(wallName,wallSkin,u+offset,y,inner,cut?.20+roughEdge:2*roughEdge,height,thick);
          }
          for(let j=0;j<bays;j++) {
            const u=(j+.5-bays*.5)*step;
            const paneStyle=(j*5+floor*7+index*3+(end?1:0)+(side>0?2:0))%11;
            const glass=paneStyle<2?2:paneStyle<6?1:0;
            const paneName=`文思湖低楼内退窗玻璃 ${glass+1}`;
            put(paneName,lakeGlass[glass],u,y,-.194,opening-.060,height-.059,.025);
            for(const edge of [-1,1]) {
              put("文思湖低楼窗侧框",windowFrame,u+edge*(opening*.5-.023),y,-.162,.044,height,.062);
              put("文思湖低楼窗横框",windowFrame,u,y+edge*(height*.5-.021),-.163,opening-.072,.044,.060);
            }
            put("文思湖低楼窗中梃",windowFrame,u+(paneStyle===4?.07:0),y,-.158,.034,height-.065,.048);
            put("文思湖低楼上亮",windowFrame,u,y+height*.215,-.159,opening-.079,.031,.050);
            put("文思湖低楼石窗台",windowSill,u,floorY+bottom-.022,-.023,opening+.14,.064,.348);
          }
        }
      }
    }
    function building(x,z,w,d,h,yaw,{arch=false,housing=false,annex=false,lakeRoof}={}) {
      const cs=Math.cos(yaw),sn=Math.sin(yaw),g=terrain(x,z);
      const tile=lakeRoof===undefined?`/${Math.floor(x/55)}/${Math.floor(z/55)}`:"/wensi";
      function at(name,m,u,y,v,a,b,c,pitch=0,geometry=box) {
        part(name,geometry,m,x+cs*u+sn*v,g+y,z-sn*u+cs*v,a,b,c,yaw,pitch,tile);
      }
      if(lakeRoof!==undefined) {
        lakesideBuilding(at,w,d,h,lakeRoof);
        return;
      }
      at(housing?"湖岸楼身":"临路楼身",housing?render:wall,0,h/2,0,w,h,d);
      const levels=Math.max(3,Math.round(h/1.76)),pitch=h/levels;
      const bays=Math.max(5,Math.round(w/1.58)),step=(w-.65)/bays;
      at("屋面浅檐",sill,0,h+.06,0,w+.20,.13,d+.21);
      if(housing) {
        at("屋檐阴口",eaves,0,h-.10,0,w+.31,.12,d+.24);
        at("屋顶楼梯间",render,-w*.18,h+.40,-d*.12,w*.15,.80,d*.50);
        at("楼梯间檐帽",sill,-w*.18,h+.84,-d*.12,w*.16,.10,d*.53);
      }
      for(let i=0;i<levels;i++) {
        at("楼层腰线",band,0,pitch*(i+.10),0,w+.06,.085,d+.09);
        for(const side of [-1,1]) for(let j=0;j<bays;j++) {
          const u=(j+.5-bays/2)*step,y=pitch*(i+.54);
          if(arch && side===1 && j===2 && i>=levels-2) continue;
          at("窗洞阴边",reveal,u,y,side*(d*.5+.035),step*.69,pitch*.65,.08);
          at(annex?"院内附楼窗扇":"窗格玻璃",annex?annexGlass:pane,u,y,side*(d*.5+.082),step*.60,pitch*.56,.024);
          at("白色窗中梃",sill,u,y,side*(d*.5+.11),.028,pitch*.57,.027);
          at("窗上亮横框",sill,u,y+pitch*.131,side*(d*.5+.11),step*.60,.035,.026);
          if((i*5+j*7+Math.round(x))%6===0)
            at("半落遮阳帘",screen,u-step*.15,y+pitch*.167,side*(d*.5+.099),step*.26,pitch*.212,.010);
          at("窗台挑边",sill,u,y-pitch*.321,side*(d*.5+.11),step*.71,.059,.19);
          if(housing && j%3===1) {
            at("阳台板",band,u,y-pitch*.30,side*(d*.5+.30),step*.88,.105,.67);
            at("阳台实体栏板",wall,u,y-pitch*.16,side*(d*.5+.62),step*.85,.31,.075);
            at("阳台上缘",sill,u,y-pitch*.16+.18,side*(d*.5+.62),step*.88,.04,.10);
          }
        }
      }
      for(const side of [-1,1]) for(let j=0;j<Math.max(2,Math.floor(d/2.4));j++) {
        const v=(j+.5)*2.15-d/2+.31;
        for(let k=0;k<levels;k++) {
          const y=pitch*(k+.54);
          at("侧窗洞口",reveal,side*(w*.5+.027),y,v,.055,pitch*.62,1.31);
          at(annex?"附楼侧窗":"侧窗",annex?annexGlass:pane,side*(w*.5+.068),y,v,.027,pitch*.55,1.20);
          at("侧窗中梃",sill,side*(w*.5+.093),y,v,.027,pitch*.56,.035);
          at("侧窗上亮",sill,side*(w*.5+.093),y+pitch*.13,v,.027,.034,1.21);
          at("侧窗台",sill,side*(w*.5+.10),y-pitch*.31,v,.18,.057,1.35);
        }
      }
      if(annex) {
        at("院门灰砖门套",reveal,w/2+.065,.80,-.53,.14,1.62,1.52);
        at("附楼玻璃门",annexGlass,w/2+.15,.79,-.53,.04,1.47,1.29);
        at("附楼门中梃",sill,w/2+.178,.78,-.53,.044,1.48,.039);
        at("附楼雨棚",band,w/2+.55,1.67,-.53,1.19,.11,2.51);
        at("附楼入口踏面",sill,w/2+.37,.063,-.53,.78,.125,2.25);
        for(const u of [-w/2+.18,w/2-.22]) at("外墙落水管",band,u,h*.48,d/2+.17,.086,h*.95,.083);
      }
      if(arch) {
        const u=(2.5-bays/2)*step,rad=step*.41, baseY=h-pitch*1.97;
        const outline=new T.Shape();
        outline.moveTo(-rad,0);outline.lineTo(rad,0);outline.lineTo(rad,pitch*1.48);
        outline.absarc(0,pitch*1.48,rad,0,Math.PI,false);outline.closePath();
        const recess=surface(scene,"远景白楼拱窗",new T.ShapeGeometry(outline,24),reveal);
        recess.rotation.y=yaw;recess.position.set(x+cs*u+sn*(d/2+.08),g+baseY,z-sn*u+cs*(d/2+.08));
        at("拱窗中梃",sill,u,baseY+pitch*.72,d*.5+.11,.041,pitch*1.45,.045);
        at("拱窗横梃",sill,u,baseY+pitch*.93,d*.5+.11,rad*2,.055,.055);
      }
    }
    // The principal white building on the sightline is identifiable by its
    // tall arched window in the university photo. Other elevations are approximate.
    building(-48,-350,15.2,5.4,7.25,.037,{arch:true});
    for(const {item,x,z,yaw} of streetBuildings)
      building(x,z,item.w,item.d,item.h*.76,yaw,{housing:item.kind==="housing",annex:item.annex,lakeRoof:item.lakeRoof});

    const bannerZ=yunlin.point(0,-yunlin.crossEnd-8.9)[1],mid=streetCenter(bannerZ),half=halfRoad(bannerZ)+.30;
    const bannerY=grade(bannerZ)+3.20;
    const clothGeo=new T.PlaneGeometry(2*half,.49,66,5),pos=clothGeo.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),f=1-(x/half)**2;
      pos.setXYZ(i,x,pos.getY(i)-.085*f,.037*Math.sin(x*2.9+pos.getY(i)*1.6)*f);
    }
    clothGeo.computeVertexNormals();
    const cloth=new T.MeshStandardMaterial({map:samples.banner,color:0xe3d5ce,roughness:.96,side:T.DoubleSide});
    surface(scene,"北门实拍中的横幅",clothGeo,cloth).position.set(mid,bannerY,bannerZ);
    for(const x of [mid-half-.16,mid+half+.16]) {
      roundPost("横幅立杆",metal,[x,grade(bannerZ),bannerZ],[x,bannerY+.34,bannerZ],.036);
      roundPost("横幅系绳",frame,[x,bannerY+.25,bannerZ],[x+Math.sign(mid-x)*.17,bannerY+.23,bannerZ],.009);
      fixtures.push([x,bannerZ,.12]);
    }

    function finish() {
      for(const {name,geo,material,matrices} of batches.values()) {
        const batch=window.CampusGeometry.instances(geo,material,matrices);
        batch.name=name;batch.castShadow=batch.receiveShadow=true;scene.add(batch);
      }
    }
    return {fixtures, treePit, finish};
  }

  function* planting(scene,samples,props,trees) {
    let seed=23651;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    const range=(a,b)=>lerp(a,b,random());
    function openPlanting(x,z) {
      const corner=yunlin.clearance(x,z);
      if(corner!==null && corner<2.72)return false;
      if(entryWalk.contains(z)){
        const dx=x-streetCenter(z);
        if(Math.abs(dx)<entryWalk.outer(dx<0?-1:1,z)+.83)return false;
      }
      return inner.openPlanting(x,z) && shoreDistance(x,z)>1.65 && pathDistance(x,z)>1.75 && bridgeDistance(x,z)>2.0 && !onTerrace(x,z) &&
        (z> -19 || Math.abs(z-crossZ(x))>4.15 && Math.abs(x-streetCenter(z))>halfRoad(z)+1.70);
    }
    for(let i=trees.length-1;i>=0;i--)
      if(!openPlanting(trees[i][0],trees[i][1])) trees.splice(i,1);
    for(const side of [-1,1]) {
      for(let z=-24;z> -74;z-=range(4.5,7.15)) {
        if(entryWalk.contains(z))continue;
        const x=streetCenter(z)+side*(halfRoad(z)+1.99+range(-.13,.13));
        if(!openPlanting(x,z))continue;
        const h=window.CampusNorthApproachGround.gateTreeHeight(side,z)*range(.94,1.06);
        trees.push([x,z,h,range(2.56,3.87)]);
        props.treePit(x,z,.40);
      }
      for(let z=-26;z> -74;z-=range(4.7,7.7)) {
        const x=streetCenter(z)+side*range(12.4,18.9);
        if(openPlanting(x,z)) trees.push([x,z,side<0?range(4.8,6.6):range(5.3,8.2),range(2.6,4.5)]);
      }
    }
    for(let i=0;i<84;i++) {
      const x=range(-36,70),z=range(-100,9);
      if(Math.abs(x-streetCenter(z))<15.5 || !openPlanting(x,z) || trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<3.85)) continue;
      const spire=x<0 && z> -49 && i%3===0;
      trees.push([x,z,range(4.0,8.1),spire?range(.96,1.44):range(2.0,3.8),spire?"spire":"broadleaf"]);
    }
    // The aerial shows mature crowns reaching over both west corners and the opposite north tip.
    for(const [x,z,h,r,lean] of [[11.1,-62.5,7.35,4.08,[-1.12,-.32]],
      [10.9,-77.1,8.12,4.35,[-.87,.74]],[-11.5,-53.1,6.47,3.44,[.75,-.39]]]){
      if(!openPlanting(x,z))continue;
      for(let i=trees.length-1;i>=0;i--)if(Math.hypot(trees[i][0]-x,trees[i][1]-z)<2.6)trees.splice(i,1);
      trees.push([x,z,h,r,"broadleaf",lean]);
    }
    // Leave sight gaps between trees at the water; the lake appears as a
    // sequence of glimpses from the garden path before the full open view.
    for(const [x,z,h,r] of [[29,-18,6.3,2.7],[34,-69,5.65,2.85],[46,-61,6.1,3.25],
      [62,-49,7.1,3.45],[77.7,-34.7,6.3,2.95],[88,-22,7.2,3.5],[79,1.3,6.9,3.1]]) {
      if(shoreDistance(x,z)>.5 && pathDistance(x,z)>1.7) trees.push([x,z,h,r,"lakeWillow"]);
    }
    function shorelinePoint(i,offset) {
      const n=shore.length,[x,z]=shore[i],before=shore[(i+n-1)%n],after=shore[(i+1)%n];
      let nx=after[1]-before[1],nz=before[0]-after[0];
      const length=Math.hypot(nx,nz);nx/=length;nz/=length;
      if(shoreDistance(x+nx*.65,z+nz*.65)<0) {nx=-nx;nz=-nz;}
      return [x+nx*offset,z+nz*offset];
    }
    const bankTrees=[];
    for(let i=1;i<shore.length;i+=3) {
      for(const depth of [range(2.4,4.5),range(9.1,15.4)]) {
        const [x,z]=shorelinePoint(i,depth);
        if(x<29 || !openPlanting(x,z) || Math.abs(z-crossZ(x))<4.3 ||
          trees.some(p=>Math.hypot(p[0]-x,p[1]-z)<3.65)) continue;
        const h=depth<5?range(4.1,7.05):range(6.5,10.75), r=range(2.25,4.15);
        const kind=depth<5 && i%5===0?"lakeWillow":depth>8 && i%4===0?"spire":"broadleaf";
        trees.push([x,z,h,kind==="spire"?r*.61:r,kind]);
        bankTrees.push([x,z,h,r]);
      }
    }
    // Several overlapping, bent sprays form a shrub. The leaf colour and
    // openings are cut from two separate stands in the confirmed original.
    const photoLeaves=new T.PlaneGeometry(1,1,5,4);
    const pos=photoLeaves.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i),y=pos.getY(i);
      pos.setZ(i,.23-.81*x*x-.45*y*y+.12*y);
    }
    photoLeaves.computeVertexNormals();
    const twigMap=new T.CanvasTexture(window.CampusWalkPlanting.branchImage("broadleaf",random));
    twigMap.encoding=T.sRGBEncoding;twigMap.anisotropy=4;
    const sheets=[new Map(),new Map(),new Map()], shadows=[], poseLeaf=new T.Object3D();
    const tileKey=(x,z)=>`${Math.floor(x/32)},${Math.floor(z/32)}`;
    function shrub(x,z,r,h) {
      const y=terrain(x,z)-.025;
      const turn=random()*Math.PI*2;
      const tile=tileKey(x,z);
      // A shaded photographic core carries the overall colour. Individually
      // silhouetted terminal twigs wrap its perimeter and break up the outline.
      for(let j=0;j<25;j++) {
        const core=j<4, ring=core?range(.09,.24):[.76,.56,.28][j%3]*range(.91,1.09);
        const a=turn+j*2.39996+range(-.19,.19),reach=ring*r;
        const lift=core?.41:.85-.55*ring+range(-.065,.065);
        poseLeaf.position.set(x+Math.sin(a)*reach,y+h*lift,z+Math.cos(a)*reach);
        poseLeaf.rotation.set(core?range(-.3,.08):range(.31,1.03),a,range(-.4,.4),"YXZ");
        poseLeaf.scale.set(r*(core?.99:range(.58,.85)),h*(core?.69:range(.58,.89)),r*(core?.55:.34));
        poseLeaf.updateMatrix();
        const light=core?range(.40,.53):range(.73,1.12)*(.81+.32*lift);
        const layer=sheets[core?j%2:2];
        if(!layer.has(tile))layer.set(tile,[]);
        layer.get(tile).push([poseLeaf.matrix.clone(),new T.Color(light,light*range(.93,1.04),light*.91)]);
      }
      shadows.push([x,z,h,r]);
    }
    for(let i=0;i<shore.length;i+=2) {
      const [x,z]=shorelinePoint(i,range(1.12,3.1));
      if(x<24 || !openPlanting(x,z)) continue;
      shrub(x,z,range(.90,2.14),range(.62,1.44));
    }
    for(const [x,z,,r] of bankTrees) {
      const dx=range(-r,r),dz=range(-r,r);
      if(openPlanting(x+dx,z+dz)) shrub(x+dx,z+dz,range(1.3,2.64),range(.88,2.25));
    }
    for(let i=0;i<210;i++) {
      const z=range(-80,-23),side=i%3===0?-1:1;
      const x=streetCenter(z)+side*(halfRoad(z)+range(2.78,8.0));
      if(!openPlanting(x,z) || Math.sin(z*.28+x*.44)<-.07) continue;
      if(entryWalk.contains(z) && pathDistance(x,z)<2.7)continue;
      shrub(x,z,range(.40,1.04),range(.35,.82));
    }
    for(const {points} of gardenPaths) for(let i=3;i<points.length-4;i+=3) {
      const [x,z]=points[i],off=range(1.6,2.9)*(i%2===0?-1:1);
      if(openPlanting(x+off,z) && Math.cos(z*.32)>.05) shrub(x+off,z,range(.45,1.05),range(.29,.68));
    }
    const grass=new Map(),tint=new T.Color();
    const palette=[0x526c42,0x758749,0x8c994d,0x526f50,0x697b45,0x938b53];
    yield;
    inner.plant({trees,shrub,tussock,treePit:props.treePit,range,scene,terrain,samples});
    yield;
    for(let i=10;i<bankTrail.points.length-11;i+=7) {
      const [x,z]=bankTrail.points[i],offset=range(1.4,2.2)*(i%2===0?-1:1);
      if(openPlanting(x+offset,z)) shrub(x+offset,z,range(.45,1.0),range(.29,.70));
    }
    const twigGeometry=new T.PlaneGeometry(1,1,2,2);
    const twigPos=twigGeometry.attributes.position;
    for(let i=0;i<twigPos.count;i++) {
      const x=twigPos.getX(i),y=twigPos.getY(i);
      twigPos.setZ(i,.18-.6*x*x+.19*y*y);
    }
    twigGeometry.computeVertexNormals();
    const foliageMaps=[samples.coolShrub,samples.warmShrub,twigMap];
    for(const [i,tiles] of sheets.entries()) {
      const mat=new T.MeshLambertMaterial({map:foliageMaps[i],alphaTest:.29,side:T.DoubleSide});
      mat.onBeforeCompile=s=>{
        s.vertexShader=s.vertexShader.replace("#include <defaultnormal_vertex>",`#include <defaultnormal_vertex>
          vec3 crownSide=normalize(instanceMatrix[2].xyz);
          transformedNormal=normalMatrix*normalize(vec3(crownSide.x*.58,.71+position.y*.30,crownSide.z*.58));`);
        s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
          diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.82);`)
          .replace("#include <normal_fragment_begin>",
          T.ShaderChunk.normal_fragment_begin.replace("normal = normal * faceDirection;",""));
      };
      for(const items of tiles.values()) {
        const mesh=window.CampusGeometry.instances(i===2?twigGeometry:photoLeaves,mat,items.map(([matrix])=>matrix));
        items.forEach(([,color],j)=>mesh.setColorAt(j,color));
        mesh.name="湖园林下灌丛";mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
      }
      yield;
    }
    function tussock(x,y,z,size,count) {
      const tile=tileKey(x,z);
      if(!grass.has(tile))grass.set(tile,{positions:[],colors:[],indices:[]});
      const {positions,colors,indices}=grass.get(tile);
      for(let j=0;j<count;j++) {
        const a=range(0,Math.PI*2),dx=Math.cos(a),dz=Math.sin(a),h=size*range(.40,1.06);
        const ox=x+dx*range(0,.08),oz=z+dz*range(0,.08);
        const reach=h*range(.38,.85),width=h*range(.023,.050),k=positions.length/3;
        for(const [t,bend,w] of [[0,0,1],[.62,.22,.77],[.94,.65,.37]]) {
          const px=ox+dx*reach*bend,pz=oz+dz*reach*bend;
          positions.push(px-width*w*dz,y+t*h,pz+width*w*dx,px+width*w*dz,y+t*h,pz-width*w*dx);
        }
        positions.push(ox+dx*reach,y+h*range(.76,.99),oz+dz*reach);
        indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4,k+3,k+5,k+4,k+4,k+5,k+6);
        tint.setHex(palette[Math.floor(random()*palette.length)]);
        for(const l of [.62,.68,.89,.91,1.02,1.08,1.13]) colors.push(tint.r*l,tint.g*l,tint.b*l);
      }
    }
    // Short turf in these narrow beds still shows grass between the trunks.
    // A separate seed keeps the established planting on the lake and southern reach stable.
    const landscapeSeed=seed,bedRandom=window.CampusWalkScenery.makeRandom(70413);
    for(const side of [-1,1]){
      for(let i=0;i<270;i++){
        const z=lerp(entryWalk.tip(side)+.35,entryWalk.start-.35,bedRandom());
        const half=entryWalk.half(side,z,entryWalk.kerb+.10);
        if(half<=0)continue;
        const x=entryWalk.mid(side,z)+(bedRandom()*2-1)*half;
        if(Math.sin(x*3.1+z*1.1)+Math.cos(z*.91)<-.48)continue;
        tussock(x,grade(z)+entryWalk.turfLift-.009,z,.042+bedRandom()*.096,5);
      }
    }
    seed=landscapeSeed;
    for(let i=0;i<2400;i++) {
      if(i && i%600===0)yield;
      const x=range(13,61),z=range(-68,-15),d=shoreDistance(x,z);
      if(d<-.32 || d>1.38 || onTerrace(x,z) || pathDistance(x,z)<1.30 ||
        Math.sin(z*.71+x*.24)+Math.cos(x*.53-z*.12)<-.6) continue;
      tussock(x,terrain(x,z)-.035,z,range(.23,.74),Math.floor(range(9,22)));
    }
    for(let i=0;i<shore.length;i++) {
      if(i%13<4) continue;
      for(let j=0;j<4;j++){
        const [x,z]=shorelinePoint(i,range(-.24,1.1));
        if(!onTerrace(x,z) && bridgeDistance(x,z)>1.05 && pathDistance(x,z)>1.2)
          tussock(x+range(-.20,.20),terrain(x,z)-.03,z,range(.23,.77),Math.floor(range(10,22)));
      }
    }
    for(let i=0;i<240;i++) {
      const z=range(-81,-24),side=i%3===0?-1:1;
      const x=streetCenter(z)+side*(halfRoad(z)+range(2.70,4.68));
      if(openPlanting(x,z)) tussock(x,terrain(x,z)-.02,z,range(.16,.39),Math.floor(range(7,15)));
    }
    yield;

    const stones=[];
    for(let i=0;i<shore.length;i++) {
      if(shore[i][1]>-31 || Math.sin(i*.26)<.02) continue;
      const [x,z]=shorelinePoint(i,range(.10,.83));
      if(pathDistance(x,z)<1.25 || bridgeDistance(x,z)<1.35) continue;
      stones.push([x,z,range(.13,.35),range(.065,.17)]);
    }
    const stoneMesh=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),
      new T.MeshStandardMaterial({color:0xc7c4b2,roughness:.95}),stones.length);
    const stonePose=new T.Object3D();
    stones.forEach(([x,z,w,h],i)=>{
      stonePose.position.set(x,terrain(x,z)+h*.42,z);
      stonePose.rotation.set(range(-.3,.3),range(0,Math.PI),range(-.14,.14));
      stonePose.scale.set(w,h,w*range(.57,.93));stonePose.updateMatrix();
      stoneMesh.setMatrixAt(i,stonePose.matrix);
      stoneMesh.setColorAt(i,tint.setScalar(range(.56,.85)));
    });
    stoneMesh.name="文思湖近岸散石";stoneMesh.castShadow=stoneMesh.receiveShadow=true;scene.add(stoneMesh);

    // Scattered leaves have local contact shadows and lie on the path grade.
    const leaf=new T.Shape();
    leaf.moveTo(0,-.48);leaf.quadraticCurveTo(-.45,-.08,-.13,.34);leaf.lineTo(0,.59);
    leaf.quadraticCurveTo(.48,.03,0,-.48);
    const geom=new T.ShapeGeometry(leaf,5);geom.rotateX(-Math.PI/2);
    const litter=new T.InstancedMesh(geom,new T.MeshLambertMaterial({side:T.DoubleSide}),480);
    const pose=new T.Object3D();
    const fallen=[0x99805b,0xa88c55,0x786c46,0xb29259,0x858442,0x785c40];
    for(let i=0;i<litter.count;i++) {
      const z=range(-79,-26),side=i%4===0?-1:1;
      const x=streetCenter(z)+side*(halfRoad(z)+range(.12,2.59));
      pose.position.set(x,walkHeight(x,z)+.010,z);pose.rotation.y=range(0,Math.PI*2);
      pose.scale.set(range(.023,.041),1,range(.04,.068));pose.updateMatrix();litter.setMatrixAt(i,pose.matrix);
      litter.setColorAt(i,tint.setHex(fallen[i%fallen.length]));
    }
    litter.name="彩色步道零星落叶";litter.receiveShadow=true;scene.add(litter);

    const grit=[],bankLeaves=[];
    for(let i=5;i<bankTrail.points.length-8;i+=3) {
      const [x,z]=bankTrail.points[i],[u,v]=bankTrail.points[i+1];
      const len=Math.hypot(u-x,v-z),tx=(u-x)/len,tz=(v-z)/len;
      for(const side of [-1,1]) {
        if(random()<.26) continue;
        for(let j=0;j<6;j++) {
          const offset=bankTrail.half*side*range(.68,1.16),spread=range(-.33,.42);
          const px=x+offset*tz+spread*tx,pz=z-offset*tx+spread*tz;
          const floor=walkHeight(px,pz);
          const speck=[px,floor,pz,random()];
          (j<2?grit:bankLeaves).push(speck);
        }
      }
    }
    const looseStones=new T.InstancedMesh(stoneMesh.geometry,stoneMesh.material,grit.length);
    const stoneColors=[0x837968,0x948b77,0x9c9985,0xad9d81];
    for(const [i,[x,y,z,grain]] of grit.entries()) {
      const size=.018+grain*.020;
      pose.position.set(x,y-.003,z);
      pose.rotation.set(range(-.26,.26),range(0,Math.PI),range(-.2,.2));
      pose.scale.set(size,size*range(.36,.57),size*range(.63,1.1));pose.updateMatrix();
      looseStones.setMatrixAt(i,pose.matrix);
      looseStones.setColorAt(i,tint.setHex(stoneColors[i%stoneColors.length]));
    }
    looseStones.name="文思湖岸径路肩碎石";looseStones.receiveShadow=true;scene.add(looseStones);
    const trailLeaves=new T.InstancedMesh(geom,litter.material,bankLeaves.length);
    for(const [i,[x,y,z,grain]] of bankLeaves.entries()) {
      pose.position.set(x,y+.009,z);pose.rotation.set(0,range(0,Math.PI*2),0);
      pose.scale.set(.020+grain*.023,1,.034+grain*.049);pose.updateMatrix();
      trailLeaves.setMatrixAt(i,pose.matrix);
      trailLeaves.setColorAt(i,tint.setHex(fallen[(i+3)%fallen.length]));
    }
    trailLeaves.name="文思湖岸径落叶";trailLeaves.receiveShadow=true;scene.add(trailLeaves);

    inner.hydro.plant(tussock);
    const grassMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    for(const {positions,colors,indices} of grass.values()) {
      const blades=new T.BufferGeometry();
      blades.setAttribute("position",new T.Float32BufferAttribute(positions,3));
      blades.setAttribute("color",new T.Float32BufferAttribute(colors,3));
      blades.setIndex(indices);blades.computeVertexNormals();
      surface(scene,"园路地被与湖岸水草",blades,grassMaterial,true);
    }
    return shadows;
  }

  function* build(scene,maps,samples,asphalt,lawn,trees) {
    yield* buildGround(scene,lawn);
    yield;
    const footway=roadAndFootways(scene,asphalt,samples);
    yield;
    const water=lakeAndGarden(scene,maps,samples);
    yield;
    const {water:creek,attachPlaza}=yield* inner.build(scene,maps,samples,{surface,ribbon,strips,beside,terrain,asphalt});
    const props=furnishings(scene,maps,samples);
    yield;
    const shrubShadows=yield* planting(scene,samples,props,trees);
    yield;
    trees.push(...inner.hydro.trees);
    // Set the distant crowns back from the lake end so they frame the water.
    for(const tree of [[127.8,9.3,5.5,2.9],[131.9,6.4,7.35,3.5],[137.8,5.1,8.45,3.65],
      [136.8,10.9,6.32,3.21],[138.9,-2.9,6.72,2.92],[136.0,-8.2,4.85,2.77],[131.2,-13.9,6.43,3.08]]) {
      const [x,z]=tree;
      if(shoreDistance(x,z)>2.4 && !nearBuilding(x,z,1.5) && !trees.some(([u,v])=>Math.hypot(x-u,z-v)<3.2))
        trees.push(tree);
    }
    props.finish();
    return {footway,fixtures:props.fixtures,shrubShadows,attachPlaza,
      updateWater:seconds=>{water.uniforms.seconds.value=seconds;creek.uniforms.seconds.value=seconds;}};
  }
  window.CampusNorthApproach={build,terrain,grade,walkHeight,canWalk:ground.canWalk,shoreDistance,local,plan:ground.plan,
    plazaStadium:maps=>inner.sports.plazaStadium(maps,{surface,ribbon,strips}),
    connection:inner.sports,region:ground.region,stops:{...inner.stops,...ground.stops},stoneOffset:ground.stoneOffset};
})();


