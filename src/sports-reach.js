(() => {
  const T=window.THREE,{clamp,lerp,smoothstep}=T.MathUtils;
  function create({local,plan,bearing,grade,shore,level,spline,westRoad}) {
    const records=window.CAMPUS.buildings,library=records.find(b=>b.id==="library");
    const field=window.CAMPUS.fields.find(f=>f.kind==="track" && f.name==="中心体育场");
    const stadiumStand=window.CampusStadiumStand;
    const locations=["training-hall","gymnasium"].map(id=>{
      const b=records.find(r=>r.id===id),front=b.x-b.w*(id==="training-hall"?.50:.455)+(id==="training-hall"?.66:0);
      return {b,front,y:grade(local(front,b.y)[1]),training:id==="training-hall"};
    });
    const gym=locations[1],gymLayout=window.CampusGymInterior.layout(gym.b);
    const gymFloor=(px,py,margin=0)=>window.CampusGymInterior.floor(gymLayout,py-gym.b.y,gym.b.x-px,margin);
    const fieldBase=grade(local(field.x,field.y)[1]), westFence=748.1;
    const fenceEnds=[field.y-field.d/2-1.5,field.y+field.d/2+1.5];
    const northWalk=window.CampusStadiumNorthWalk.create({field,base:fieldBase,local,grade});
    const plazaY=level+1.01,plazaZ=library.y;
    const westJoinSouth=38;
    const bankLine=shore.map(p=>plan(...p));
    const rows=[];
    for(let j=0;j<=272;j++) {
      const py=429+j*.5,cut=[];
      for(let i=0;i<bankLine.length;i++) {
        const [x,y]=bankLine[i],[u,v]=bankLine[(i+1)%bankLine.length];
        if((y>py)!==(v>py)) cut.push(x+(u-x)*(py-y)/(v-y));
      }
      rows.push([Math.min(...cut),Math.max(...cut)]);
    }
    function banks(py) {
      const t=clamp((py-429)*2,0,rows.length-1),i=Math.floor(t),j=Math.min(i+1,rows.length-1);
      return [lerp(rows[i][0],rows[j][0],t-i),lerp(rows[i][1],rows[j][1],t-i)];
    }
    function squarePos(x,z) {
      const [px,py]=plan(x,z);return [px-library.x,py-library.y];
    }
    const fromSquare=(x,z)=>local(library.x+x,library.y+z);
    // The two scenes overlap at the west bank and on University Road. Leave a small band
    // between the switching thresholds so a short sideways step does not switch back.
    function westHandoff(x,z,toPlaza) {
      if(x>=-89 || z< -46 || z>westJoinSouth+.85)return false;
      return toPlaza ? z>=westJoinSouth+.22 || (z>=-2.70 && x>=-96.04) :
        z<=westJoinSouth-.22 && (z<=-3.15 || x<=-96.42);
    }
    const bridgeDatum=plazaY+.085,abutment=library.x-96.1;
    const trackBounds=(px,py)=>Math.max(Math.abs(px-field.x)-(field.w/2+2.7),Math.abs(py-field.y)-(field.d/2+1.25));
    const stadiumEdge=(px,py)=>Math.min(trackBounds(px,py),stadiumStand.distance(px,py,field));
    function plazaStadiumClearance(x,z) {
      const px=x+library.x,py=z+plazaZ;
      // Open strip south of the oval in the 2025-03-26 imagery. Keep the roadside tree belt to its east.
      const southVerge=Math.max(field.x-30-px,px-(westFence-2),field.y+field.d/2-py,py-(plazaZ-3));
      return Math.min(stadiumEdge(px,py),southVerge);
    }
    function stadiumGround(px,py,height,edge) {
      return northWalk.terrain(px,py,lerp(fieldBase-.13,height,smoothstep(edge,0,3.5)));
    }
    function plazaStadiumGround(x,z,height) {
      const px=x+library.x,py=z+plazaZ,edge=stadiumEdge(px,py);
      if(edge>=3.5) return height;
      return stadiumGround(px,py,height+plazaY,edge)-plazaY;
    }
    function padAt(px,py,margin=0) {
      for(const s of locations) {
        const {b,front}=s;
        const dist=Math.max(front-5.35-px,px-b.x-b.w/2-1.2,Math.abs(py-b.y)-b.d/2-1.1);
        if(dist<margin) return {s,dist};
      }
      return null;
    }
    const plaza=window.CampusWalkLandscape;
    const westTrack=y=>lerp(banks(y)[0]-1.75-.22*Math.sin((y-439)*.11),abutment-.48,smoothstep(y,540,556));
    const eastTrack=y=>lerp(banks(y)[1]+1.79+.16*Math.sin((y-439)*.15),library.x+plaza.quayPath(y-plazaZ),smoothstep(y,539,556));
    const upperTrack=y=>lerp(banks(y)[1]+7.05+1.1*Math.cos((y-445)*.068),library.x+plaza.upperPath(y-plazaZ),smoothstep(y,540,556));
    function westY(py) {
      const base=grade(local(westTrack(py),py)[1])+.025;
      const ledge=level+.57+.07*Math.cos((py-454)*.087);
      return lerp(lerp(base,ledge,smoothstep(py,436,450)),bridgeDatum-.022,smoothstep(py,543,556));
    }
    function eastY(py) {
      const bench=level+.36+.04*Math.sin((py-456)*.1);
      const atNorth=lerp(grade(local(eastTrack(py),py)[1])+.025,bench,smoothstep(py,436,450));
      return lerp(atNorth,plazaY+plaza.walkHeight(eastTrack(py)-library.x,py-plazaZ),smoothstep(py,541,555));
    }
    const upperY=py=>lerp(grade(local(upperTrack(py),py)[1])+.055,plazaY+plaza.walkHeight(upperTrack(py)-library.x,py-plazaZ),smoothstep(py,536,554));
    function ground(x,z,y) {
      if(z> -136) return y;
      const [px,py]=plan(x,z);
      if(py<429 || py>594) return y;
      const fieldEdge=stadiumEdge(px,py);
      if(fieldEdge<3.5)return stadiumGround(px,py,y,fieldEdge);
      const pad=padAt(px,py,3.4);
      if(pad) return lerp(pad.s.y-.11,y,smoothstep(pad.dist,0,3.4));
      if(py>=434 && py<563 && px>759 && px<821) {
        const [west,east]=banks(py),onWest=px<(west+east)/2,t=onWest?west-px:px-east;
        if(t>-.6 && t<13) {
          const top=onWest?westY(py):eastY(py),back=onWest?grade(z)-.064:upperY(py)-.105;
          const ledge=lerp(level-.23,top-.105,smoothstep(t,-.05,.76));
          const rise=lerp(ledge,back,smoothstep(t,onWest?2.68:3.0,onWest?6.7:upperTrack(py)-east-1.1));
          y=lerp(y,lerp(rise,y,smoothstep(t,9.9,13)),smoothstep(py,434,439)*(1-smoothstep(py,557,563)));
        }
      }
      if(py>534 && px>769.7) {
        const [lx,lz]=squarePos(x,z);
        const surface=window.CampusWalkLandscape.walkHeight(lx,lz);
        if(Math.abs(lz)<22 && px>banks(py)[1]+2.2)
          y=lerp(y,plazaY+surface-.092,smoothstep(py,534,549)*smoothstep(px-banks(py)[1],2.2,7));
        if(Math.abs(lz)<2.65) y=Math.min(y,plazaY+surface-.11);
      }
      return northWalk.terrain(px,py,y);
    }
    // The continuous bank strips carry the edging. Recess the coarser terrain underneath
    // so its one-metre cells cannot protrude through the narrow sloping masonry.
    function meshFloor(x,z,y) {
      if(z> -136) return y;
      const [px,py]=plan(x,z);
      if(py<437 || py>555 || px<759 || px>821) return y;
      const [west,east]=banks(py),d=px<(west+east)/2?west-px:px-east;
      if(d< -1.85 || d>12.5) return y;
      const inset=smoothstep(py,437,438.7)*(1-smoothstep(py,552.9,555));
      const lowered=Math.min(y-.27,lerp(level-.35,y-.27,smoothstep(d,1.2,3.1)));
      return lerp(y,lowered,inset*(1-smoothstep(d,9.0,12.5)));
    }
    function line(name,r,cx,cy,from,to,material) {
      const count=Math.ceil((to-from)/.52),p=[];
      for(let i=0;i<=count;i++){const y=lerp(from,to,i/count);p.push(local(cx(y),y));}
      return {name,r,p,material,height:(x,z)=>cy(plan(x,z)[1])};
    }
    const paths=[
      line("体育段溪西树下步道",.82,westTrack,westY,436.25,556.9,"stone"),
      line("体育段溪东贴水步道",1.06,eastTrack,eastY,436.25,556.9,"quay"),
      line("两馆前林荫步道",1.01,upperTrack,upperY,436.25,556.9,"stone")
    ];
    function ramp(name,points,r,startY,endY) {
      const p=spline(points.map(q=>local(...q)),Math.ceil(points.reduce((l,v,i)=>i?l+Math.hypot(v[0]-points[i-1][0],v[1]-points[i-1][1]):0,0)*2.2));
      paths.push({name,r,p,material:"stone",height:(_x,_z,i)=>lerp(startY,endY,smoothstep(i/(p.length-1),0,1))});
    }
    for(const s of locations) {
      const y=s.b.y+.36,turn=upperTrack(y);
      ramp(s.training?"综合训练馆前庭步道":"大学生体育馆前庭步道",[[turn,y],[turn+3.1,y+.3],[s.front-5.18,y]],1.43,upperY(y),s.y+.028);
    }
    for(const [name,py] of [["两馆间溪岸坡道",473.8],["体育馆南侧溪岸坡道",522.8]]) {
      ramp(name,[[eastTrack(py),py],[eastTrack(py)+1.18,py-.42],[upperTrack(py-4)-1.47,py-4.0],[upperTrack(py-7),py-7]],.85,eastY(py),upperY(py-7));
    }
    // The approach leaves the coloured footway on the west bank and meets the original arched deck.
    const approachZ=local(767.9,plazaZ)[1];
    ramp("大学路至广场西桥头",[[767.9,plazaZ],[769.1,plazaZ],[abutment+.13,plazaZ]],2.03,
      grade(approachZ)+.012,bridgeDatum);

    function deck(x,z) {
      const [u,v]=squarePos(x,z);
      return u>=-96.4 && u<=-77.82 && Math.abs(v)<=2.07;
    }
    function floor(x,z) {
      if(z> -135) return;
      const [px,py]=plan(x,z);
      if(py<433) return;
      if(deck(x,z)) return plazaY+window.CampusWalkLandscape.walkHeight(px-library.x,py-plazaZ);
      const seating=northWalk.surface(px,py);
      if(seating!==null)return seating;
      const courtFloor=gymFloor(px,py);
      if(courtFloor!==null)return gym.y+courtFloor;
      const pad=padAt(px,py);
      if(!pad) return;
      const {s}=pad, u=py-s.b.y,v=s.front-px;
      let lift=.028;
      const heights=(d,n)=>d>=-1 && d<=n*.34?.085*(n-Math.min(n-1,Math.max(0,Math.floor(d/.34)))):.028;
      if(s.training && Math.abs(u+.3)<3.75) lift=Math.max(lift,heights(v-.85,5));
      if(!s.training) {
        if(Math.abs(u)<3.0) lift=Math.max(lift,heights(v-.23,4));
        if(Math.abs(Math.abs(u)-s.b.d*.325)<2.57) lift=Math.max(lift,heights(v-.75,8));
      }
      return s.y+lift;
    }
    function obstructed(px,py,r=0) {
      if(px<westFence+r && px>field.x-field.w*.59 && py>field.y-field.d*.5-1.5-r && py<field.y+field.d*.5+1.5+r) return true;
      for(const s of locations) if(px>s.front-.17-r && px<s.b.x+s.b.w/2+r && Math.abs(py-s.b.y)<s.b.d/2+r) return true;
      return false;
    }
    function bridgeClear(x,z) {
      if(!deck(x,z)) return false;
      const [u,v]=squarePos(x,z);
      return Math.abs(v)<1.80 && u<=-77.81;
    }
    function canCrossStadiumRails(x,z,a,b) {
      const [fromX,fromY]=plan(x,z),[toX,toY]=plan(a,b);
      if((fromX-westFence)*(toX-westFence)>=0)return true;
      const crossingY=lerp(fromY,toY,(westFence-fromX)/(toX-fromX));
      return crossingY<fenceEnds[0] || crossingY>fenceEnds[1];
    }
    function publicLand(px,py) {
      if(northWalk.surface(px,py,.073)!==null)return true;
      if(northWalk.occupies(px,py))return false;
      if(py<=437.8) return true;
      if(gymFloor(px,py,.079)!==null)return true;
      if(obstructed(px,py))return false;
      if(px>=westRoad.start+.12 && px<=westRoad.end && Math.abs(py-westRoad.z)<westRoad.half-.12)return true;
      if(py>plazaZ+4.3) {
        const z=py-plazaZ;
        if(z>westJoinSouth+.85 || px<745 || px>library.x+plaza.westVerge(z)+.40)return false;
      }
      if(px<745 || px>877)return false;
      if(py>plazaZ-15 && px>library.x-103 && window.CampusWalkPlanting.blocks(px-library.x,py-plazaZ)) return false;
      if(py>541 && px>789.3 && Math.abs(py-plazaZ)>2.01) return px<807;
      return true;
    }
    function clear(x,z) {
      const [px,py]=plan(x,z);
      return northWalk.surface(px,py,-.62)===null && !obstructed(px,py,1.19) && stadiumStand.distance(px,py,field)>1.19 &&
        !padAt(px,py,.96) &&
        !(Math.abs(py-plazaZ)<4.12 && px>747) && !(py>537 && px>798.6);
    }
    function look(place,hint,xz,target,h){return {place,hint,x:xz[0],z:xz[1],look:[target[0],h,target[1]]};}
    const stops={
      "training-bank":look("综合训练馆溪侧","隔溪可见蓝色挑檐和檐下桁架，沿大学路向南前往大学生体育馆",
        local(westTrack(451.6),451.6),local(locations[0].front,455.8),locations[0].y+5.65),
      "stadium-avenue":look("中心体育场东侧大学路","右手围网内是中心体育场，顺彩色人行道向南可走到求索广场西桥头",
        local(762.8,472),local(755.4,497.3),grade(local(755.4,497.3)[1])+1.65),
      "stadium-stands":look("中心体育场 · 望西看台","隔围网可看西看台的白棚和蓝色座席，向北到路口可走上露天看台",
        local(750.20,field.y+4.7),local(field.x-25.6,field.y),fieldBase+1.71),
      ...northWalk.stops,
      "gym-front":look("大学生体育馆溪侧","沿馆前步道到圆孔正下方，从中央石阶和玻璃门进入主馆",
        local(upperTrack(504.2),504.2),local(locations[1].front,497.7),locations[1].y+4.65),
      "gym-entry":look("大学生体育馆 · 入场通道","穿过看台下的短通道，直走就是蓝色场地",
        local(gym.front+.61,gym.b.y),local(gym.b.x-1.4,gym.b.y),gym.y+.88),
      "gym-court":look("大学生体育馆 · 主馆场地","到蓝色场地看彩色看台、钢屋架和采光带，沿原来的门洞可回到溪侧",
        local(gym.front+6.37,gym.b.y+3.06),local(gym.b.x+4.2,gym.b.y-4.25),gym.y+3.52),
      "sports-quay":look("两馆旁的溪岸步道","沿东岸贴水步道南行，四季常青的树丛间可望见广场溪桥",
        local(eastTrack(481.4),481.4),local(eastTrack(504)-1.8,504),eastY(504)+1.14),
      "square-bridge":look("求索广场西桥头","向东走过拱桥直达求索石，向西回到大学路",local(768.95,plazaZ),local(837,plazaZ+.1),plazaY+4.05)
    };
    function region(x,z) {
      const [px,py]=plan(x,z);
      const seating=northWalk.region(px,py);
      if(seating)return seating;
      if(py<438.4) return;
      if(gymFloor(px,py)!==null && px>gym.front-.12)
        return px<gym.b.x-gymLayout.passage+.30 && Math.abs(py-gym.b.y)<1.34?"gym-entry":"gym-court";
      if(py>540.9) return "square-bridge";
      if(px<751.9 && Math.abs(py-field.y-4.7)<4.0) return "stadium-stands";
      if(py>466 && py<489 && px<779) return "stadium-avenue";
      if(Math.abs(px-eastTrack(py))<2.62) return "sports-quay";
      return py<476.7?"training-bank":"gym-front";
    }
    let stadiumTemplate;
    function stadiumView(maps, helpers) {
      if (!stadiumTemplate) {
        const group = new T.Group();
        group.name = "中心体育场";
        buildStadium(group, maps, helpers);
        stadiumTemplate = group;
      }
      // Both walking scenes share the same geometry and materials. Their groups have different origins.
      return stadiumTemplate.clone(true);
    }
    function plazaStadium(maps, helpers) {
      const group = stadiumView(maps, helpers);
      const [x, z] = squarePos(0, 0);
      group.position.set(x, -plazaY, z);
      group.rotation.y = bearing;
      return group;
    }
    function buildStadium(group, maps, {ribbon, strips, surface}) {
      const size=128, pixels=new Uint8Array(size*size*4);
      for(let i=0;i<size*size;i++) {
        const speckle=216+(Math.imul(i^(i>>>5),0x9e3779b1)>>>26)%34;
        pixels.set([speckle,speckle,speckle,255],i*4);
      }
      const rubber=new T.DataTexture(pixels,size,size);
      rubber.encoding=T.sRGBEncoding;rubber.wrapS=rubber.wrapT=T.RepeatWrapping;
      rubber.repeat.set(2,2);rubber.anisotropy=6;rubber.generateMipmaps=true;
      rubber.magFilter=T.LinearFilter;rubber.minFilter=T.LinearMipmapLinearFilter;rubber.needsUpdate=true;
      const mark=new T.MeshStandardMaterial({color:0xdcd6bc,roughness:.93,side:T.DoubleSide});
      const red=new T.MeshStandardMaterial({color:0x8c4a3e,map:rubber,roughness:.99,side:T.DoubleSide});
      const apron=new T.MeshStandardMaterial({color:0x43755e,map:rubber,roughness:.97,side:T.DoubleSide});
      const pitch=new T.MeshStandardMaterial({color:0x65705b,map:maps.lawn,roughness:.99,side:T.DoubleSide,vertexColors:true});
      const strip=(px,py,h)=>{const [x,z]=local(px,py);return [x,fieldBase+h,z];};
      const radius=field.w/2, straight=field.d/2-radius;
      const loop=r=>{
        const path=[];
        for(const end of [-1,1]) for(let i=0;i<=64;i++){
          const a=(i/64+(end===1?1:0))*Math.PI;
          path.push([field.x-r*Math.cos(a),field.y+end*straight-r*Math.sin(a)]);
        }
        return [...path,path[0]];
      };
      const outer=loop(radius),inner=loop(radius-4.92),runoff=loop(radius+1.67);
      ribbon(group,"中心体育场绿色缓冲带",apron,runoff.map((p,i)=>[strip(...p,.02),strip(...outer[i],.02)]),1.51);
      ribbon(group,"中心体育场跑道",red,outer.map((p,i)=>[strip(...p,.024),strip(...inner[i],.024)]),1.51);
      const laneMarks=[];
      for(let i=0;i<=8;i++) {
        const row=loop(radius-i*.615),inside=loop(radius-i*.615-.044);
        laneMarks.push(row.map((p,j)=>[strip(...p,.039),strip(...inside[j],.039)]));
      }
      strips(group,"中心体育场跑道分道线",mark,laneMarks);
      const shape=new T.Shape(inner.slice(0,-1).map(p=>{const [x,z]=local(...p);return new T.Vector2(x,-z);}));
      const lawn=new T.ShapeGeometry(shape);lawn.rotateX(-Math.PI/2);lawn.translate(0,fieldBase+.026,0);
      const pos=lawn.attributes.position,uv=lawn.attributes.uv,colors=[];
      for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);uv.setXY(i,x/1.64,z/1.64);colors.push(.91,.95,.91);}
      lawn.setAttribute("color",new T.Float32BufferAttribute(colors,3));surface(group,"中心体育场草坪",lawn,pitch);
      for(const r of [-13.7,13.7]) ribbon(group,"草场边线",mark,[field.y-28,field.y+28].map(py=>[strip(field.x+r,py,.041),strip(field.x+r+.055,py,.041)]));
      for(const r of [-28,0,28]) ribbon(group,"草场端线",mark,[-13.7,13.7].map(u=>[strip(field.x+u,field.y+r,.041),strip(field.x+u,field.y+r+.055,.041)]));
      const centerCircle=[];
      for(let j=0;j<=80;j++){
        const a=j*Math.PI/40;
        centerCircle.push([4.91,4.96].map(r=>strip(field.x+r*Math.cos(a),field.y+r*Math.sin(a),.043)));
      }
      ribbon(group,"足球场中圈",mark,centerCircle);
      for(const side of [-1,1]) {
        const end=field.y+side*28;
        const half=1.97,goalY=1.31,bars=[];
        for(const x of [field.x-half,field.x+half]) {
          const foot=strip(x,end,.04),cross=strip(x,end,goalY+.04),rear=strip(x,end+side*1.04,.04);
          bars.push([foot,cross],[cross,rear],[rear,foot]);
        }
        bars.push([strip(field.x-half,end,goalY+.04),strip(field.x+half,end,goalY+.04)]);
        const goal=new T.InstancedMesh(new T.CylinderGeometry(.032,.032,1,9),mark,bars.length),pose=new T.Object3D();
        bars.forEach(([a,b],i)=>{
          const d=new T.Vector3(...b).sub(new T.Vector3(...a));
          pose.position.set(...a).addScaledVector(d,.5);pose.scale.set(1,d.length(),1);
          pose.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());pose.updateMatrix();goal.setMatrixAt(i,pose.matrix);
        });
        goal.name="足球门架";goal.castShadow=true;group.add(goal);
        for(const [w,depth] of [[10.83,8.87],[4.92,2.96]]) {
          const y=end-side*depth;
          for(const u of [-w,w]) ribbon(group,"禁区侧线",mark,[end,y].map(py=>[u,u+.05].map(v=>strip(field.x+v,py,.041))));
          ribbon(group,"禁区前沿",mark,[-w,w].map(v=>[y,y+.05].map(py=>strip(field.x+v,py,.041))));
        }
      }
      // Fine welded wire and blue posts, visible through the roadside planting in the field photograph.
      const fabric=document.createElement("canvas");fabric.width=256;fabric.height=256;
      const g=fabric.getContext("2d");g.strokeStyle="#899c90";g.lineWidth=1.3;
      for(let i=0;i<256;i+=32){g.beginPath();g.moveTo(i+.5,0);g.lineTo(i+.5,256);g.stroke();}
      for(let j=0;j<256;j+=64){g.beginPath();g.moveTo(0,j+.5);g.lineTo(256,j+.5);g.stroke();}
      const map=new T.CanvasTexture(fabric);map.encoding=T.sRGBEncoding;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
      const meshMat=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.66});
      const wire=[],posts=[];
      for(let j=0;j<=36;j++) {
        const py=lerp(...fenceEnds,j/36),[x,z]=local(westFence,py);
        wire.push([[x,fieldBase+.07,z],[x,fieldBase+1.84,z]]);
        posts.push([x,fieldBase+.94,z]);
      }
      const fence=ribbon(group,"中心体育场透空网围栏",meshMat,wire,.81);
      const fenceUV=fence.geometry.attributes.uv;
      for(let j=0;j<wire.length;j++)for(const k of [0,1]) fenceUV.setXY(2*j+k,j/36*(fenceEnds[1]-fenceEnds[0])/.77,k*1.77/.64);
      const upright=new T.InstancedMesh(new T.CylinderGeometry(.039,.049,1.91,8),new T.MeshStandardMaterial({color:0x315e7a,metalness:.38,roughness:.52}),posts.length);
      posts.forEach((p,i)=>upright.setMatrixAt(i,new T.Matrix4().makeTranslation(...p)));
      upright.name="田径场蓝色栏柱";upright.castShadow=true;group.add(upright);

      const stand=stadiumStand.build(),[fx,fz]=local(field.x,field.y);
      stand.position.set(fx,fieldBase,fz);
      stand.rotation.y=-bearing;
      group.add(stand);
    }

    function build(scene,maps,{ribbon,strips,surface,terrain}) {
      const campus=new T.Group(),[lx,lz]=local(library.x,library.y);
      campus.position.set(lx,0,lz);campus.rotation.y=-bearing;scene.add(campus);
      window.CampusWalkNeighbors.buildSports(campus,(_x,z)=>locations[z+library.y===locations[0].b.y?0:1].y);
      const forecourt=new T.MeshStandardMaterial({map:maps.slabs,color:0xc2bfb4,roughness:.89,side:T.DoubleSide});
      for(const s of locations) {
        const {front,b}=s;
        ribbon(scene,s.training?"综合训练馆前铺地":"大学生体育馆前铺地",forecourt,[b.y-b.d/2-1.1,b.y+b.d/2+1.1].map(py=>
          [front-5.35,b.x+b.w/2+1].map(px=>{const [x,z]=local(px,py);return [x,s.y+.028,z];})),1.24);
      }
      const cover=new T.MeshStandardMaterial({map:maps.lawn,color:0x9ca77b,roughness:.97,side:T.DoubleSide});
      for(const [side,i] of [[-1,0],[1,1]]) {
        const offsets=[.78,1.18,2.62,3.14,4.10,5.35,6.55,7.90,9.6,11.1,13.25];
        const strips=offsets.slice(1).map(()=>[]);
        for(let j=0;j<=260;j++) {
          const py=lerp(437.2,554.8,j/260),edge=banks(py)[i];
          const row=offsets.map(d=>{
            const [x,z]=local(edge+side*d,py);
            const h=terrain(x,z)-.026;
            return [x,h,z];
          });
          strips.forEach((strip,k)=>strip.push([row[k],row[k+1]]));
        }
        for(const strip of strips) ribbon(scene,"求索溪植被缓坡",cover,strip,1.85);
      }
      const facing=new T.MeshStandardMaterial({map:maps.wall,bumpMap:maps.wall,bumpScale:.05,color:0xb1afa1,side:T.DoubleSide,roughness:.94});
      const coping=new T.MeshStandardMaterial({map:maps.slabs,color:0xc4c5b9,roughness:.8,side:T.DoubleSide});
      for(const [side,i] of [[-1,0],[1,1]]) {
        const wall=[],caps=[];
        for(let y=437.1;y<=555;y+=.48){
          const px=banks(y)[i], height=(side<0?westY(y):eastY(y))-.083;
          const [x,z]=local(px+side*.66,y),[u,v]=local(px+side*.24,y),[a,c]=local(px+side*.90,y);
          wall.push([[u,level-.21,v],[x,height,z]]);
          caps.push([[x,height+.014,z],[a,height+.014,c]]);
        }
        ribbon(scene,side<0?"体育段西岸石驳":"体育段东岸石驳",facing,wall,1.48);
        ribbon(scene,"体育段溪岸石压顶",coping,caps,.84);
      }
      scene.add(stadiumView(maps,{ribbon,strips,surface}));
      northWalk.build(scene,maps);
      const backdrop=new T.Group();backdrop.name="求索广场溪桥与图书馆";backdrop.position.y=plazaY;
      campus.add(backdrop);
      return ({landmarks,library:building})=>{
        if(!backdrop.children.length)backdrop.add(landmarks.clone(true),building.clone(true));
      };
    }
    function plant({trees,tree,bed,tussock,terrain,range}) {
      for(let py=442.9,j=0;py<553;py+=range(5.5,7.6),j++){
        const [west,east]=banks(py);
        if(!(py>447 && py<458) && !(py>490 && py<503))
          tree(...local(west-range(3.3,4.4),py),range(4.5,6.9),range(2.02,3.07),j%4===0?"willow":"ginkgo");
        if(!(py>450 && py<459) && !(py>496 && py<504))
          tree(...local(east+range(3.65,4.58),py+1.30),range(4.4,6.7),range(2.01,2.79),j%3?"willow":"ginkgo");
        if(j%3!==1 && !(py>449 && py<468) && !(py>495 && py<509)) tree(...local(upperTrack(py)+range(2.8,4.4),py),range(5.8,7.8),range(2.27,3.30),j%4?"ginkgo":"broadleaf");
        if(j%2===0) tree(...local(westFence+range(1.5,2.9),py),range(5.85,7.93),range(2.42,3.44));
      }
      for(let j=0;j<169;j++) {
        const py=range(440,551),[west,east]=banks(py),side=j%3;
        const px=side===0?westFence+range(1.03,2.8):side===1?west-range(3.00,4.85):east+range(3.33,5.40);
        if(Math.sin(py*.23+side)>.06) bed(...local(px,py),range(.65,1.49),range(.43,1.02),Math.sin(py*.137+side)>.47);
      }
      for(const [px,py,h,r] of [[797.6,484.0,5.4,2.55],[801.0,512.4,5.6,2.65],[817.2,484.5,4.9,2.22],
        [819.1,511.7,5.6,2.6],[822.3,472.6,4.2,2.09],[803.9,452.3,3.8,1.53],[798.8,534.4,4.9,2.45]]) {
        tree(...local(px,py),h,r,"broadleaf");
      }
      for(let j=0;j<95;j++) {
        const py=range(440,548),edge=upperTrack(py);
        if(Math.abs(py-455)<2.4 || Math.abs(py-498)<2.4) continue;
        const cluster=Math.sin((py-439)*.29)+.34*Math.cos(py*.73);
        if(cluster>-.10) bed(...local(edge+range(2.45,4.08),py),range(.60,1.24),range(.43,.86),cluster>.71);
      }
      for(let j=0;j<600;j++) {
        const py=range(439,553),[west,east]=banks(py),eastSide=j%7>2;
        const r=eastSide?range(3.1,3.69):-range(2.79,3.67);
        const [x,z]=local((eastSide?east:west)+r,py);
        if(Math.sin(py*.6+r)>.05) tussock(x,terrain(x,z)-.025,z,range(.24,.61),Math.floor(range(8,17)));
      }
      // The photographed grove stands between the road shoulder and the rear rail.
      const northRim=field.y+stadiumStand.layout.north.back;
      for(const [i,u] of [-15.7,-12.0,-8.3,-5.58,0.1,3.75,8.15,12.8,17.5,22.45].entries()){
        const py=northRim-1.88-.048*Math.cos(i*1.2);
        const [x,z]=local(field.x+u,py),h=range(7.6,9.8),r=range(2.58,3.45);
        if(!trees.some(t=>Math.hypot(t[0]-x,t[1]-z)<2.16))trees.push([x,z,h,r,i%4===1?"ginkgo":"broadleaf"]);
      }
      for(const [u,v] of [[-36.2,-31],[-38.6,-27],[-37.3,16],[-35.8,26.3],[-36.6,33.6],[-31.6,39.2]]) {
        tree(...local(field.x+u,field.y+v),range(5.2,7.6),range(2.31,3.16),"broadleaf");
      }
    }
    return {stops,paths,level:plazaY,bearing,fromSquare,squarePos,westHandoff,deck,bridgeClear,publicLand,canCrossStadiumRails,ground,meshFloor,clear,floor,build,plant,region,
      plazaStadium,plazaStadiumClearance,plazaStadiumGround};
  }
  window.CampusSportsReach={create};
})();
