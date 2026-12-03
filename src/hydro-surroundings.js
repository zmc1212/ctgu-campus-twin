(() => {
  const T=window.THREE,{clamp,lerp,smoothstep}=T.MathUtils;
  const {makeCorridor,strip,mesh,batch}=window.CampusGeometry;

  function create({local,plan,level,frontRoad}) {
    const slab=(x,z)=>level(x,z)+.038;
    const lane=(x,z)=>level(x,z)-.022;
    const carriageway=(x,z)=>level(x,z)-.052;
    // Both crossings flank the driveway in the 2024 aerial tour and satellite imagery.
    const crossings=[
      {name:"云林路西斑马线",u:647.2,half:1.35,first:326.38,last:331.42},
      {name:"云林路东斑马线",u:668.53,half:1.36,first:326.24,last:331.25},
    ];
    const atCrossing=(u,v)=>v>=325.84 && v<=332.15 && crossings.some(c=>Math.abs(u-c.u)<c.half);
    const footway=(x,z,u,v)=>{
      const along=Math.min(...crossings.map(c=>Math.abs(u-c.u)-c.half));
      const back=v<329?(325.99-v)/1.98:(v-331.88)/1.94;
      return lerp(carriageway(x,z),slab(x,z),lerp(clamp(back,0,1),1,smoothstep(along,0,.65)));
    };
    const southDrive=(x,z,_u,v)=>lerp(carriageway(x,z),slab(x,z),smoothstep(v,332.05,334.8));
    const northDrive=(x,z,_u,v)=>lerp(slab(x,z),carriageway(x,z),smoothstep(v,324.55,326.13));
    const apronTop=(x,z,u,v)=>footway(x,z,u,v)-.004;
    // North to south, traced from the two Yunlin crossings and the centre of the cores.
    // Each row spans the asphalt including the parking strips. The last two columns
    // describe the pale island only where it separates the two arms of the driveway.
    const entryEnd=[658.25,344.5],entryHalf=3.17,entryShoulder=1.57;
    const forecourt=[
      [entryEnd[1],entryEnd[0]-entryHalf-entryShoulder,entryEnd[0]+entryHalf+entryShoulder],
      [345.5,651.08,665.10],[346.6,647.89,667.72],[347.70,646.46,668.87],
      [349.10,645.87,669.40,654.05,661.63],[349.36,645.77,669.45,653.08,662.61],
      [349.85,645.70,669.48,652.28,663.38],[350.45,645.67,669.49,651.60,663.89],
      [351.22,645.64,669.49,651.26,664.13],[351.96,645.60,669.48,651.16,664.17],
      [360.18,645.26,669.12,650.61,663.57],[frontRoad.north,645.20,669.08],
    ];
    const island=forecourt.filter(row=>row.length===5);
    const islandStart=island[0][0],rearPaving=island.at(-1)[0];
    // The low oblique view shows the steps rising toward the building. The aerial view
    // resolves eight nosings and two planting beds between the three openings.
    const stepCount=8,stepRun=.15,stepRise=.068,stepEnd=rearPaving+stepCount*stepRun;
    const courtDrop=stepCount*stepRise;
    const frontageTop=u=>slab(...local(u,frontRoad.north));
    const courtPaving=(x,z,u,v)=>lerp(slab(x,z),frontageTop(u),smoothstep(v,rearPaving-2.4,rearPaving))-courtDrop;
    const courtLevel=(x,z)=>courtPaving(x,z,...plan(x,z))-.038;
    const courtLane=(x,z,u,v)=>lerp(slab(x,z),courtPaving(x,z,u,v)-.060,smoothstep(v,entryEnd[1],islandStart));
    const stairTop=(u,i)=>frontageTop(u)-(stepCount-i)*stepRise;
    const beds=[650.95,663.33],bedHalf=.61,bedNorth=rearPaving-.035,bedSouth=stepEnd+.055;
    const bedRow=(bedNorth+bedSouth)/2;
    function blocked(u,v) {
      return v>bedNorth-.08 && v<bedSouth+.08 && beds.some(center=>Math.abs(u-center)<bedHalf+.08);
    }
    function betweenEdges(station,across,sections,edge,margin=0) {
      if(station<sections[0][0] || station>sections.at(-1)[0])return false;
      const i=Math.max(1,sections.findIndex(row=>row[0]>=station));
      const a=sections[i-1],b=sections[i],f=(station-a[0])/(b[0]-a[0]);
      return across>=lerp(a[edge],b[edge],f)+margin && across<=lerp(a[edge+1],b[edge+1],f)-margin;
    }
    function forecourtFloor(x,z,u,v,margin=0) {
      if(!betweenEdges(v,u,forecourt,1,margin))return null;
      if(v>=rearPaving)return stairTop(u,Math.min(stepCount,Math.floor((v-rearPaving)/stepRun)+1));
      return betweenEdges(v,u,island,3)?courtPaving(x,z,u,v):courtLane(x,z,u,v);
    }
    // Each section gives the north and south edges of the visible paving.
    const aprons=[
      ["云林路西斑马线北侧接带",[[638.1,319.9,322.62],[639.5,318.15,323.63],[642,317.8,324.21],
        [648.9,317.55,324.24],[650.2,319.5,323.35],[650.7,320.35,321.9]]],
      ["水科学楼前铺面",[[657.1,313.25,321.0],[658.0,310.64,322.88],[659.8,310.14,323.93],
        [662.1,310.14,324.18],[685.15,310.14,324.04],[688.55,304.1,324.05],
        [704.25,304.3,323.69],[705.5,305.4,322.97],[706.02,306.1,321.11]]],
    ].map(([name,sections])=>({name,sections}));
    const onApron=(u,v,margin=0)=>aprons.some(({sections})=>
      u>=sections[0][0]+margin && u<=sections.at(-1)[0]-margin &&
      betweenEdges(clamp(u,sections[0][0],sections.at(-1)[0]),v,sections,1,margin));
    const trails=[
      ["云林路南侧西人行道",[[616,332.85],[636,332.85],[647.2,332.85],[652.2,332.85]],.97,footway],
      ["云林路南侧东人行道",[[658.3,332.85],[668.53,332.85],[691,332.85],[705.13,332.85]],.97,footway],
      ["云林路北侧西人行道",[[619,325.0],[636,325.0],[647.2,325.0],[650.9,325.0]],.99,footway],
      ["云林路北侧东人行道",[[657.03,325.0],[668.53,325.0],[690,325.0],[708,325.0]],.99,footway],
      ["水电楼西侧人行道",[[620.1,333],[620.2,348],[619.6,365.5],[618.2,383],[615.3,401]],1.04,slab],
    ].map(([name,points,half,top])=>({name,half,top,path:makeCorridor(points.map(p=>local(...p)),slab,.63)}));
    const entries=[
      ["水电基石广场北侧车行口",[[656.15,331.91],[656.21,333.04],[656.48,336.07],[657.19,338.3],[entryEnd[0],343.60],entryEnd],
        v=>lerp(5.65,entryHalf,smoothstep(v,332.15,338.8)),entryShoulder,southDrive],
      ["水科学楼西侧车行口",[[653.38,307.6],[653.24,316.8],[653.68,322.1],[653.91,324.92],[653.91,326.06]],
        v=>lerp(2.75,4.05,smoothstep(v,321.8,325.92)),.64,northDrive],
    ].map(([name,points,half,shoulder,top])=>({name,half,shoulder,top,path:makeCorridor(points.map(p=>local(...p)),slab,.48)}));
    const frontRow=(frontRoad.north+frontRoad.south)/2;
    const drives=[
      ["水电楼西侧院路",[[616.5,329],[616.3,349],[615.7,369],[614.5,387],[611.4,409],[609.9,429]],1.88],
      ["水电楼前车道西段",[[616.0,364.4],[627,363.9],[639,363.28],[645.7,frontRow],[frontRoad.west,frontRow]],
        (frontRoad.south-frontRoad.north)/2,true],
      ["水电楼后侧院路",[[614.55,387],[637,388],[661,388],[685,388.2],[707,386.6]],1.7],
    ].map(([name,points,half,frontage])=>({name,half,frontage,top:lane,path:makeCorridor(points.map(p=>local(...p)),lane,.88)}));
    const walkable=[...trails,...entries,...drives.filter(d=>d.frontage)];
    const surfaces=[...trails,...entries,...drives];
    const widthAt=(surface,v)=>typeof surface.half==="function"?surface.half(v):surface.half;

    function floor(x,z,u,v,margin=0) {
      if(u<615 || u>711 || v<303 || v>402)return null;
      const court=forecourtFloor(x,z,u,v,margin);
      if(court!==null)return court;
      let height=atCrossing(u,v)?carriageway(x,z):null;
      if(onApron(u,v,margin))height=apronTop(x,z,u,v);
      for(const trail of walkable) {
        const p=trail.path.nearest(x,z);
        if(p && Math.abs(p.d)<widthAt(trail,v)+(trail.shoulder??0)-margin)
          height=Math.max(height??-Infinity,trail.top(x,z,u,v));
      }
      return height;
    }

    function ground(x,z,u,v,land) {
      if(u<600 || u>717 || v<300 || v>432)return land;
      let y=onApron(u,v,-.44)?Math.min(land,apronTop(x,z,u,v)-.096):land;
      if(betweenEdges(v,u,forecourt,1,-1.12))y=Math.min(y,courtLane(x,z,u,v)-.12);
      for(const path of surfaces) {
        const p=path.path.nearest(x,z);
        if(!p)continue;
        const edge=widthAt(path,v)+(path.shoulder??0);
        const weight=1-smoothstep(Math.abs(p.d),edge+.28,edge+1.45);
        y=lerp(y,Math.min(y,path.top(x,z,u,v)-.096),weight);
      }
      return y;
    }

    // The imagery shows belts of crowns, with their individual trunks obscured.
    const trees=[
      [625.2,335.5,6.3,3.7],[631.0,334.9,6.8,3.4],[637.1,334.7,6.3,3.4],[642.3,335.1,6.8,3.4],
      [625.2,342.2,6.9,3.7],[632,343.1,6.4,3.1],[639.3,341.5,6.5,3.9],[645.8,347.25,6.2,3.25],
      [673.2,334.4,6.7,3.5],[679.7,334.45,6.2,3.6],[686.2,334.2,6.65,3.55],[693.3,334.3,6.8,3.6],
      [677.9,342,6.5,3.6],[685.7,342.5,6.8,3.9],[693.7,343.0,6.7,3.9],[700.2,343.7,6.4,3.55],
      [680.6,348.8,5.4,2.92],[686.9,349.4,5.75,3.05],[694.1,350.0,6.35,3.2],[700.0,349.7,6,3.2],
      [637.8,311.0,6.0,3.1],[642.1,309.8,6.4,3.4],[646.5,308.3,6.2,3.0],[646.3,313.2,5.7,2.8],
      [663.3,321.6,5.65,2.8],[678.5,323.6,5.95,2.95],[685.4,323.1,5.75,2.76],[692.5,321.3,6.2,3.1],
    ].map(([u,v,h,r])=>[...local(u,v),h,r,"broadleaf"]);

    function build(group,road,stone,asphalt) {
      const frontage=new T.Group();frontage.name="水电楼外围院路与水科学楼";group.add(frontage);
      const drawing=batch(frontage);
      const [ox,oz]=local(0,0),[ex,ez]=local(1,0),yaw=Math.atan2(oz-ez,ex-ox);
      const box=(material,u,y,v,w,h,d)=>{
        const [x,z]=local(u,v);drawing.box(material,x,y,z,w,h,d,yaw);
      };
      const matte=(name,color,parameters={})=>new T.MeshStandardMaterial({name,color,roughness:.87,...parameters});
      const curb=matte("广场灰石路缘",0xa6a49b,{side:T.DoubleSide});
      const white=matte("云林路人行道标线",0xdad9c9,{side:T.DoubleSide});
      const courtAsphalt=matte("基石广场院内细粒沥青",0x969697,{map:asphalt.map,roughness:.96,envMapIntensity:.18,side:T.DoubleSide});
      const alongSurface=top=>(_row,_offset,_side,x,z)=>top(x,z,...plan(x,z));
      const paving=stone.clone();
      paving.name="水科学楼前浅灰铺砖";
      paving.color.set(0xc8c7bf);
      const courtStone=paving.clone();courtStone.name="水电基石广场浅灰铺地";courtStone.color.set(0xe4e7eb);
      function surface(name,sections,top,mat,alongV=false) {
        const columns=[];
        const depth=Math.ceil(Math.max(...sections.map(([,low,high])=>high-low))/.75);
        for(let i=1;i<sections.length;i++) {
          const [start,low,high]=sections[i-1],[end,nextLow,nextHigh]=sections[i];
          const count=Math.ceil((end-start)/.7);
          for(let j=i===1?0:1;j<=count;j++) {
            const f=j/count,u=lerp(start,end,f),a=lerp(low,nextLow,f),b=lerp(high,nextHigh,f);
            columns.push(Array.from({length:depth+1},(_,k)=>{
              const v=lerp(a,b,k/depth);
              const px=alongV?v:u,py=alongV?u:v,[x,z]=local(px,py);
              return [x,top(x,z,px,py),z];
            }));
          }
        }
        const positions=[],uv=[];
        for(let i=1;i<columns.length;i++) {
          const a=columns[alongV?i:i-1],b=columns[alongV?i-1:i];
          for(let j=1;j<=depth;j++)for(const [x,y,z] of [a[j-1],a[j],b[j-1],a[j],b[j],b[j-1]]) {
            positions.push(x,y,z);
            uv.push(x/2.55,z/2.55);
          }
        }
        mesh(frontage,name,positions,uv,mat);
      }
      for(const {name,sections} of aprons)surface(name,sections,apronTop,paving);
      surface("水电基石广场车道分流处",forecourt.filter(row=>row[0]<=islandStart),courtLane,courtAsphalt,true);
      surface("水电基石广场西侧车道及停车带",island.map(([v,w,,left])=>[v,w,left]),courtLane,courtAsphalt,true);
      surface("水电基石广场东侧车道及停车带",island.map(([v,,e,,right])=>[v,right,e]),courtLane,courtAsphalt,true);
      surface("水电基石广场圆角石铺地",island.map(([v,,,w,e])=>[v,w,e]),courtPaving,courtStone,true);
      const [,lowWest,lowEast]=forecourt.at(-2),[roadRow,highWest,highEast]=forecourt.at(-1);
      const edgeAt=(v,low,high)=>lerp(low,high,(v-rearPaving)/(roadRow-rearPaving));
      const spans=v=>[[edgeAt(v,lowWest,highWest),beds[0]-bedHalf],
        [beds[0]+bedHalf,beds[1]-bedHalf],[beds[1]+bedHalf,edgeAt(v,lowEast,highEast)]];
      surface("水电楼前横阶上平台",[[stepEnd,edgeAt(stepEnd,lowWest,highWest),edgeAt(stepEnd,lowEast,highEast)],
        [roadRow,highWest,highEast]],(_x,_z,u)=>frontageTop(u),courtStone,true);

      const tread=[],treadUV=[],faces=[],faceUV=[];
      const riserStone=matte("水电楼前横阶立石",0x999b98,{map:stone.map,side:T.DoubleSide});
      const treadStone=matte("水电楼前横阶踏石",0xc7c9c5,{map:stone.map,side:T.DoubleSide});
      const treadPoint=(v,u,i)=>{
        const [x,z]=local(u,v);
        return [x,stairTop(u,i),z];
      };
      function quad(positions,uv,a,b,c,d,vertical=false) {
        for(const [x,y,z] of [a,b,c,b,d,c]) {
          positions.push(x,y,z);uv.push(x/2.55,(vertical?y:z)/2.55);
        }
      }
      for(let i=0;i<stepCount;i++) {
        const v=rearPaving+i*stepRun,next=v+stepRun;
        const near=spans(v),far=spans(next);
        for(let span=0;span<near.length;span++) {
          const [a,b]=near[span],[c,d]=far[span];
          const subdivisions=Math.ceil((b-a)/.72);
          for(let j=0;j<subdivisions;j++) {
            const start=j/subdivisions,end=(j+1)/subdivisions;
            const l=lerp(a,b,start),r=lerp(a,b,end);
            const left=treadPoint(v,l,i+1),right=treadPoint(v,r,i+1);
            quad(tread,treadUV,left,treadPoint(next,lerp(c,d,start),i+1),right,treadPoint(next,lerp(c,d,end),i+1));
            quad(faces,faceUV,treadPoint(v,l,i),left,treadPoint(v,r,i),right,true);
          }
        }
      }
      mesh(frontage,"水电楼前横阶踏面",tread,treadUV,treadStone);
      mesh(frontage,"水电楼前横阶立面",faces,faceUV,riserStone);

      const walls=[],wallUV=[];
      for(const [side,low,high] of [[-1,lowWest,highWest],[1,lowEast,highEast]]) {
        const shoulder=edgeAt(stepEnd,low,high);
        const rows=[[rearPaving-.22,low,stairTop(low,0)+.13],[stepEnd,shoulder,frontageTop(shoulder)+.13],
          [roadRow,high,frontageTop(high)+.13]];
        const edges=rows.map(([v,u,top])=>{
          const [x,z]=local(u,v),[outerX,outerZ]=local(u+side*.18,v);
          const bottom=stairTop(u,0)-.055;
          return {inside:[x,bottom,z],insideTop:[x,top,z],outside:[outerX,bottom,outerZ],outsideTop:[outerX,top,outerZ]};
        });
        for(let i=1;i<edges.length;i++) {
          const a=edges[i-1],b=edges[i];
          quad(walls,wallUV,a.inside,a.insideTop,b.inside,b.insideTop,true);
          quad(walls,wallUV,b.outside,b.outsideTop,a.outside,a.outsideTop,true);
          quad(walls,wallUV,a.insideTop,a.outsideTop,b.insideTop,b.outsideTop);
        }
        for(const end of [edges[0],edges.at(-1)])
          quad(walls,wallUV,end.inside,end.insideTop,end.outside,end.outsideTop,true);
      }
      mesh(frontage,"水电楼前横阶两侧矮墙",walls,wallUV,courtStone);

      const soil=matte("水电楼前花池种植面",0x616344);
      const planterDepth=bedSouth-bedNorth,lip=.062;
      for(const u of beds) {
        const top=frontageTop(u)+.11,bottom=stairTop(u,0)-.038;
        box(curb,u,(top+bottom-lip)/2,bedRow,bedHalf*2,top-bottom-lip,planterDepth);
        box(soil,u,top-lip+.006,bedRow,bedHalf*2-lip*2,.012,planterDepth-lip*2);
        for(const sign of [-1,1]) {
          box(courtStone,u+sign*(bedHalf-lip/2),top-lip/2,bedRow,lip,lip,planterDepth);
          box(courtStone,u,top-lip/2,bedRow+sign*(planterDepth-lip)/2,bedHalf*2-2*lip,lip,lip);
        }
      }
      // Visible aisle edges and exposed dividers in the aerial view. The cars hide other paint.
      const markings=[],markUV=[];
      function parkingLine(a,b) {
        const dx=b[0]-a[0],dz=b[1]-a[1],half=.034/Math.hypot(dx,dz);
        const steps=Math.ceil(Math.hypot(dx,dz)/.65);
        for(let i=0;i<steps;i++)for(const [end,side] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]]) {
          const t=(i+end)/steps,[x,z]=local(a[0]+t*dx+side*dz*half,a[1]+t*dz-side*dx*half);
          markings.push(x,courtLane(x,z,...plan(x,z))+.007,z);markUV.push(0,0);
        }
      }
      for(const [north,south,outer,dividers] of [
        [[648.49,350.56],[648.14,360.12],-2.60,[354.09,357.94]],
        [[667.00,350.69],[666.75,360.12],2.30,[357.50,358.82]],
      ]) {
        parkingLine(north,south);
        for(const v of [north[1],...dividers,south[1]]) {
          const u=lerp(north[0],south[0],(v-north[1])/(south[1]-north[1]));
          parkingLine([u,v],[u+outer,v]);
        }
      }
      mesh(frontage,"基石广场停车带可辨白线",markings,markUV,white);
      const rim=[],rimUV=[];
      function riser(a,b,upper=courtPaving,lower=courtLane) {
        for(const [point,top] of [[a,false],[a,true],[b,false],[b,false],[a,true],[b,true]]) {
          const [x,z]=local(...point);
          rim.push(x,(top?upper:lower)(x,z,...point),z);rimUV.push(x/2.55,z/2.55);
        }
      }
      // The raised stone meets the asphalt at its north end and along both sides.
      riser([island[0][3],islandStart],[island[0][4],islandStart]);
      for(let i=1;i<island.length;i++)for(const side of [3,4])
        riser([island[i-1][side],island[i-1][0]],[island[i][side],island[i][0]]);
      const [back,w,e,left,right]=island.at(-1);
      riser([w,back],[left,back]);riser([right,back],[e,back]);
      riser([highEast,roadRow],[highWest,roadRow],slab,lane);
      mesh(frontage,"水电基石广场铺地收边",rim,rimUV,curb);
      for(const trail of trails) {
        const {path,half,top}=trail;
        const height=alongSurface(top);
        strip(frontage,trail.name,path.samples,()=>-half,()=>half,height,stone);
        for(const side of [-1,1]) {
          strip(frontage,"广场灰石路缘侧面",path.samples,()=>side*half,()=>side*half,
            (...args)=>height(...args)-(args[2]===0?.125:0),curb);
        }
      }
      for(const {name,path,half,shoulder,top} of entries) {
        const height=alongSurface(top);
        const width=p=>half(plan(p.x,p.z)[1]);
        const south=top===southDrive;
        strip(frontage,name,path.samples,p=>-width(p),width,height,south?courtAsphalt:asphalt);
        for(const sign of [-1,1])strip(frontage,"车行口两侧接边",path.samples,
          p=>sign*width(p),p=>sign*(width(p)+shoulder),height,south?courtAsphalt:stone);
      }
      for(const drive of drives)
        strip(frontage,drive.name,drive.path.samples,()=>-drive.half,()=>drive.half,
          (_row,_offset,_side,x,z)=>lane(x,z),drive.frontage?asphalt:road);
      const paint=(x,z)=>carriageway(x,z)+.008;
      for(const {name,u,half,first,last} of crossings) {
        const positions=[],uv=[];
        for(let i=0;i<8;i++) {
          const v=lerp(first,last,i/7);
          const a=local(u-half,v-.169),b=local(u+half,v-.169);
          const c=local(u+half,v+.169),d=local(u-half,v+.169);
          for(const [x,z] of [a,c,b,a,d,c]) {
            positions.push(x,paint(x,z),z);
            uv.push(x/2.55,z/2.55);
          }
        }
        mesh(frontage,name,positions,uv,white);
      }

      // The 2022 and 2024 oblique photographs show a glazed podium and a recessed lower wing.
      const building=window.CAMPUS.buildings.find(item=>item.id==="water-science");
      const base=level(...local(building.x,building.y))-.086;
      const wall=matte("水科学楼浅色板墙",0xd0d3cf),cap=matte("水科学楼浅灰檐口",0xc1c7c4);
      const baseStone=matte("水科学楼裙房深灰石",0x525b59);
      const glazing=matte("水科学楼灰蓝玻璃",0x3d535e,{roughness:.39,metalness:.13});
      const roofSheet=matte("水科学楼东翼蓝灰屋面",0x597f80);
      const towerWidth=27.4,towerDepth=15.2,towerX=673.1,towerFront=309.15;
      const towerZ=towerFront-towerDepth/2,podiumFront=310.05;
      const roof=base+building.h;
      box(wall,towerX,(base+roof)/2-.24,towerZ,towerWidth,building.h+.48,towerDepth);
      box(cap,towerX,roof+.11,towerZ,towerWidth+.32,.24,towerDepth+.35);
      const podiumBottom=Math.min(base-.52,level(...local(towerX,podiumFront))-.15),podiumTop=base+3.71;
      box(baseStone,towerX,(podiumBottom+podiumTop)/2,podiumFront-.65,towerWidth,podiumTop-podiumBottom,1.32);
      box(glazing,towerX,base+1.89,podiumFront+.03,towerWidth-.48,3.54,.09);
      for(let i=0;i<=21;i++)
        box(baseStone,towerX+(i-10.5)*1.254,base+1.89,podiumFront+.09,.074,3.55,.11);
      for(const y of [.14,1.67,2.91,3.67])
        box(baseStone,towerX,base+y,podiumFront+.09,towerWidth-.29,.09,.16);

      const canopyX=671.3,canopyY=base+2.45,canopyWidth=9.0,canopyTip=312.8;
      box(cap,canopyX,canopyY,(podiumFront+canopyTip)/2,canopyWidth,.13,canopyTip-podiumFront);
      box(wall,canopyX,canopyY,canopyTip,canopyWidth,.185,.13);
      for(let i=0;i<=6;i++) {
        const u=canopyX+(i-3)*(canopyWidth-.24)/6;
        box(wall,u,canopyY-.095,(podiumFront+canopyTip)/2,.08,.09,canopyTip-podiumFront);
        const [backX,backZ]=local(u,podiumFront+.11),[tipX,tipZ]=local(u,canopyTip-.16);
        drawing.rod(cap,[backX,base+3.38,backZ],[tipX,canopyY+.034,tipZ],.038);
      }

      const wingX=695.55,wingFront=303.8,wingDepth=22.2,wingWidth=17.1,wingTop=8.5;
      box(wall,wingX,base+wingTop/2-.15,wingFront-wingDepth/2,wingWidth,wingTop+.30,wingDepth);
      box(cap,wingX,base+wingTop,wingFront-wingDepth/2,wingWidth+.20,.19,wingDepth+.18);
      box(baseStone,wingX,base+.69,wingFront+.06,wingWidth-.20,1.80,.14);
      for(let i=0;i<5;i++)box(glazing,wingX,base+2.16+i*1.28,wingFront+.05,wingWidth-.66,.61,.10);
      box(roofSheet,wingX,base+wingTop+.25,286.2,16.3,.22,12.5);

      // Long window bays alternate with shorter runs on the tower's white front.
      const windowRuns=[[0,13],[0,12],[3,13],[0,13],[1,10],[0,13],[0,11],
        [2,13],[0,13],[0,10],[2,13],[0,12],[0,13]];
      for(let i=0;i<windowRuns.length;i++) {
        const u=664.32+i*1.66,[first,last]=windowRuns[i];
        const spacing=1.72,bottom=base+4.10;
        box(glazing,u,bottom+(first+last)*spacing/2,towerFront+.035,.79,(last-first)*spacing,.085);
        for(let row=first+1;row<last;row++)
          box(baseStone,u,bottom+row*spacing,towerFront+.09,.80,.185,.08);
      }
      drawing.flush();
    }

    function plant(tussock) {
      for(const u of beds) {
        const y=frontageTop(u)+.057;
        for(const [du,dv,size] of [[-.22,-.33,.28],[.17,-.28,.34],[-.15,.04,.30],[.20,.13,.38],[-.11,.36,.31]]) {
          const [x,z]=local(u+du,bedRow+dv);
          tussock(x,y,z,size,35);
        }
      }
    }

    return {floor,ground,blocked,trees,build,plant,courtLevel,frontageTop};
  }

  window.CampusHydroSurroundings={create};
})();
