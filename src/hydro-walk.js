(() => {
  const T=window.THREE,{lerp,smoothstep}=T.MathUtils;
  const campus=window.CAMPUS,{makeCorridor,strip}=window.CampusSouthApproach;

  function weathered(material,strength) {
    material.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec3 concretePoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec4 concreteVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          concreteVertex=instanceMatrix*concreteVertex;
        #endif
        concretePoint=(modelMatrix*concreteVertex).xyz;
      `);
      shader.fragmentShader="varying vec3 concretePoint;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        vec3 p=concretePoint;
        float gutter=sin(p.x*9.21+sin(p.x*2.7))*sin(p.x*14.3+p.z*.7);
        float verticalRun=smoothstep(.37,.89,gutter)*(.36+.64*pow(fract(p.y/1.565+.17),2.));
        float speckle=sin(p.x*55.1+p.z*18.2)*sin(p.y*47.4+p.x*35.2);
        float broad=sin(p.x*.94+p.z*1.9)*sin(p.y*2.01+p.x*.84);
        diffuseColor.rgb*=1.+(broad*.082+speckle*.030-verticalRun*.27)*${strength.toFixed(2)};
      `);
    };
    material.customProgramCacheKey=()=>"hydro-concrete-"+strength;
    return material;
  }

  function create({local,plan,grade}){
    const {x:bx,y:bz}=campus.buildings.find(building=>building.id==="hydro");
    const front=bz-5.57,storey=1.565,groundBand=.96;
    const [rx,rz]=campus.hydroCourt;
    const origin=local(bx,bz),east=local(bx+1,bz),yaw=Math.atan2(origin[1]-east[1],east[0]-origin[0]);
    const level=(x,z)=>grade(z)+.064;
    const frontRoad={west:647.2,east:710.6,north:362.04,south:364.875};
    const surroundings=window.CampusHydroSurroundings.create({local,plan,level,frontRoad});
    const northY=level(...local(bx,front)),upperWindowY=northY+groundBand+storey;
    const court=window.CampusHydroCourt.create(campus.hydroCourt,local,surroundings.courtLevel,yaw);
    const pathHeight=(x,z)=>{
      const [u]=plan(x,z);
      const outside=level(x,z)-.049*smoothstep(u,703.4,707);
      return lerp(surroundings.frontageTop(u),outside,smoothstep(u,669.24,672.0));
    };
    const approach=campus.roads.find(road=>road.id==="hydro-approach").points;
    const path=makeCorridor(approach.map(p=>local(...p)),pathHeight,.48);
    const pathHalf=p=>lerp(.30,1.23,smoothstep(path.length-p.s,0,2.45));
    const porch={front:front-2.84,half:9.23};
    const steps=4,run=.43,rise=.089,stairNorth=porch.front-steps*run;
    const porchBase=level(...local(bx,stairNorth));
    const stairHeight=count=>porchBase+.038+count*rise;
    const interior=window.CampusHydroInterior.create({bx,front,floor:stairHeight(steps),storey,windowY:upperWindowY,local,yaw});
    const columns=[-8.07,-5.14,5.14,8.07],columnZ=porch.front+.62;
    const within=(x,y,x0,x1,y0,y1)=>x>x0 && x<x1 && y>y0 && y<y1;
    const frontRoadHeight=(x,z)=>level(x,z)-.022;
    const apronStart=stairNorth-.42;
    const apronLevel=(x,z,v)=>lerp(frontRoadHeight(x,z),stairHeight(0),smoothstep(v,apronStart,stairNorth));
    const platform=(x,y)=>within(x,y,bx-porch.half,bx+porch.half,apronStart,stairNorth+.004);
    function height(x,z,margin=0){
      const [u,v]=plan(x,z);
      const roomFloor=interior.height(u,v);
      if(roomFloor!==null)return roomFloor;
      if(!within(u,v,646,729,331,369))return surroundings.floor(x,z,u,v,margin);
      const stepsHeight=court.height(u,v);
      if(stepsHeight!==null)return stepsHeight;
      if(within(u,v,bx-porch.half+margin,bx+porch.half-margin,stairNorth,front)) {
        const count=T.MathUtils.clamp(Math.floor((v-stairNorth)/run)+1,1,steps);
        return stairHeight(count);
      }
      if(platform(u,v))return apronLevel(x,z,v);
      const frontage=surroundings.floor(x,z,u,v,margin);
      if(frontage!==null)return frontage;
      const p=path.nearest(x,z);
      if(p && Math.abs(p.d)<pathHalf(p)-margin)return pathHeight(x,z);
      if(u>=frontRoad.west && u<=frontRoad.east-margin && v>frontRoad.north+margin && v<frontRoad.south-margin)
        return frontRoadHeight(x,z);
      return null;
    }
    function canWalk(x,z){
      const [u,v]=plan(x,z);
      if(court.blocked(u,v) || surroundings.blocked(u,v))return false;
      if(Math.abs(v-columnZ)<.52 && columns.some(offset=>Math.abs(u-bx-offset)<.58))return false;
      if(within(u,v,bx-35.95,bx+35.95,interior.gateStart,383.8))return interior.canWalk(u,v);
      return height(x,z,.073)!==null?true:null;
    }
    function region(x,z){
      if(!canWalk(x,z))return null;
      const [u,v]=plan(x,z);
      const room=interior.region(u,v);
      if(room)return room;
      if(u>710.2)return null;
      if(v>porch.front+.10 && Math.abs(u-bx)<porch.half)return "hydro-porch";
      if(u>668.8 && v<365.4)return "hydro-approach";
      if(Math.abs(u-rx)<3.95 && v>rz-5.6 && v<rz+3.55)return "hydro-cores";
      return v>354.2 && Math.abs(u-bx)<5.6?"hydro-entry":"hydro";
    }
    function ground(x,z,prior){
      const [u,v]=plan(x,z);
      let floor=surroundings.ground(x,z,u,v,prior);
      if(!within(u,v,bx-38,733,329,391))return floor;
      const d=path.nearest(x,z)?.error;
      if(d!=null)floor=Math.min(floor,lerp(level(x,z)-.11,floor,smoothstep(Math.sqrt(d),1.72,4.3)));
      if(platform(u,v) || within(u,v,frontRoad.west-.96,frontRoad.east+.96,frontRoad.north-.84,frontRoad.south+.84) ||
        v>stairNorth-.05 && v<384 && Math.abs(u-bx)<36)
        floor=Math.min(floor,level(x,z)-.086);
      return floor;
    }
    function stop(p,q,place,hint,aim,datum=level){
      const [x,z]=local(...p),[a,b]=local(...q);
      return {x,z,look:[a,datum(a,b)+aim,b],place,hint,section:"hydro"};
    }
    const stops={
      "hydro-approach":stop([702,358.87],[669,361.2],"水电楼 · 楼前林荫路",
        "沿人行道走向水电基石广场，可绕到水电楼正门",1.24),
      hydro:stop([rx,332.9],[bx,front],"水电楼 · 水电基石广场",
        "沿铺装走近四块岩芯，转身到车行口两侧的人行道可过云林路",11.8),
      "hydro-cores":stop([rx-.45,rz-4.17],[rx+.03,rz],"水电基石广场 · 岩芯近看",
        "四块岩芯来自葛洲坝和三峡工程坝基，可沿方形石阶绕到侧面看横放岩芯的断面",1.00,surroundings.courtLevel),
      "hydro-entry":stop([bx-.73,358.77],[interior.entranceX,368.22],"水电楼 · 正门外",
        "沿花池之间的横阶上到院路，再登正门踏步进入水电楼",2.42),
      "hydro-porch":stop([bx+7.28,366.11],[bx-1.50,366.88],"水电楼 · 檐下柱廊",
        "沿柱廊走到开启的玻璃门，从门洞进入一楼门厅",1.49),
      ...interior.stops,
    };
    const trees=[[646,345,6.8,2.97],[670.9,345.1,7.1,2.95],
      [bx-19.3,367.15,5.44,2.61],[bx+18.85,368.25,5.38,2.50],
    ].map(([x,z,h,r])=>[...local(x,z),h,r,"broadleaf"]);
    const material=(name,color,map)=>new T.MeshStandardMaterial({name,color,map,roughness:.85,side:T.DoubleSide});

    function build(scene,maps,asphalt){
      const group=new T.Group();group.name="水电楼与水电基石广场";scene.add(group);
      const stone=material("水电基石广场暖灰石板",0xbab8a8,maps.slabs);
      const stair=material("水电楼前浅灰踏步",0x9c9d91,maps.slabs);
      const road=material("水电楼车行侧深灰铺面",0x757771,maps.quay);
      surroundings.build(group,road,stone,asphalt);
      strip(group,"水电楼前连续人行道",path.samples,p=>-pathHalf(p),pathHalf,(_row,_d,_side,x,z)=>pathHeight(x,z),stone);
      function paved(name,u,v,w,d,mat,height,flat=false) {
        const geometry=new T.PlaneGeometry(w,d,flat?1:Math.ceil(w/.68),flat?1:Math.ceil(d/.36));
        geometry.rotateX(-Math.PI/2);
        const position=geometry.attributes.position,uv=geometry.attributes.uv;
        for(let i=0;i<position.count;i++) {
          const row=v+position.getZ(i),[x,z]=local(u+position.getX(i),row);
          position.setXYZ(i,x,height(x,z,row),z);uv.setXY(i,x/2.55,z/2.55);
        }
        geometry.computeVertexNormals();
        const surface=new T.Mesh(geometry,mat);surface.name=name;surface.receiveShadow=true;group.add(surface);
      }
      paved("水电楼前车道",(frontRoad.west+frontRoad.east)/2,(frontRoad.north+frontRoad.south)/2,
        frontRoad.east-frontRoad.west,frontRoad.south-frontRoad.north,asphalt,frontRoadHeight);
      paved("水电楼正门前平台",bx,(apronStart+stairNorth)/2,porch.half*2,stairNorth-apronStart,stone,apronLevel);
      for(let i=0;i<steps;i++)
        paved("水电楼正门踏步面",bx,stairNorth+(i+.5)*run,porch.half*2,run,stair,()=>stairHeight(i+1),true);
      paved("水电楼一层檐下平台",bx,(porch.front+front)/2,porch.half*2,front-porch.front,stair,()=>stairHeight(steps),true);
      const batch=window.CampusYifuBuilding.batch(group),{put,rod}=batch;
      const box=(mat,x,y,z,w,h,d,angle=0)=>{
        const [u,v]=local(x,z);batch.box(mat,u,y,v,w,h,d,yaw+angle);
      };
      for(let i=0;i<steps;i++) {
        const v=stairNorth+i*run,y=stairHeight(i)+rise/2;
        box(stair,bx,y,v,porch.half*2,rise,.044);
      }
      court.build(group,maps,box);
      const tone=weathered(material("水电楼浅灰旧混凝土",0xbab6a6,null),1.36);
      const ribs=weathered(material("水电楼白色竖肋和挑檐",0xdad6c9,null),.74);
      const grooves=material("水电楼窗带阴影",0x505958,null);
      const glazing=[0x607579,0x78898b,0x536064,0x89918b,0x9ca8a8,0x596e75].map(color=>
        new T.MeshStandardMaterial({name:"水电楼灰蓝窗扇",color,roughness:.43,metalness:.13}));
      const upperGlass=new T.MeshStandardMaterial({name:"二楼北侧窗带透光玻璃",color:0x839a96,roughness:.24,
        metalness:.18,transparent:true,opacity:.30,depthWrite:false});
      const ac=material("空调外机米白外壳",0xa9a392,null),fans=material("外机圆形通风网",0x505555,null);
      const fan=new T.CylinderGeometry(1,1,1,16);fan.rotateX(Math.PI/2);
      // Four separate window bays sit between the two full-height ribs. The three short
      // concrete piers have pointed ends at each floor, visible in the frontal photographs.
      const pier=new T.Shape();
      pier.moveTo(0,.78);pier.lineTo(.35,.59);pier.lineTo(.35,-.60);
      pier.lineTo(0,-.78);pier.lineTo(-.35,-.60);pier.lineTo(-.35,.59);pier.closePath();
      const pierGeometry=new T.ExtrudeGeometry(pier,{depth:.11,bevelEnabled:false});
      const pierStone=weathered(material("水电楼正面中央窗间短柱",0xcac7ba,null),.85);
      // The frontal photograph resolves ten rows of four windows above the entrance.
      const firstCentralBand=groundBand+2*storey,centralRows=10;
      const facadePitch=(21.88-firstCentralBand)/(centralRows-1);
      function centralWindows(lo,hi,y,f) {
        const pitch=(hi-lo)/4,ys=facadePitch/storey;
        for(let j=0;j<4;j++) {
          const u=bx+lo+(j+.5)*pitch,w=pitch-.72;
          box(grooves,u,y,front-.055,w+.08,1.23*ys,.10);
          box(glazing[(f+2*j)%glazing.length],u,y,front-.113,w,1.16*ys,.03);
          for(const fraction of [-.5,-1/6,1/6,.5])box(ribs,u+w*fraction,y,front-.144,.048,1.18*ys,.04);
          for(const h of [-.56,-.35,.31,.57])box(ribs,u,y+h*ys,front-.145,w+.04,.044*ys,.04);
          if(j<3) {
            const [x,z]=local(u+pitch/2,front-.106);
            put(pierGeometry,pierStone,[x,y,z],[1,ys,1],[0,yaw+Math.PI,0]);
          }
        }
      }
      const roof=northY+22.84;
      box(tone,bx,(roof+interior.bodyBase)/2,bz,40.40,roof-interior.bodyBase,11.18);
      interior.fillLowerShell(box,tone,20.20,northY+.04,bz+5.59);
      box(ribs,bx,northY+22.86,bz,40.55,.165,11.37);
      for(const side of [-1,1])box(tone,bx+side*28.05,northY+4.25,bz+.62,15.75,8.4,10.65);
      const ribCap=new T.Shape();
      ribCap.moveTo(-.62,0);ribCap.lineTo(.62,0);ribCap.lineTo(.62,.105);ribCap.lineTo(.18,.446);
      ribCap.lineTo(-.12,.502);ribCap.lineTo(-.62,.205);ribCap.closePath();
      const capMesh=new T.ExtrudeGeometry(ribCap,{depth:.37,bevelEnabled:false});
      for(const u of [-13.67,-5.50,5.5,13.67]){
        box(ribs,bx+u,northY+11.67,front-.09,1.24,22.88,.37);
        const [x,z]=local(bx+u,front+.095);
        put(capMesh,ribs,[x,northY+23.05,z],[1,1,1],[0,yaw+Math.PI,0]);
      }
      for(const side of [-1,1])for(let f=0;f<(side<0?centralRows+2:14);f++){
        const z=side<0?front:bz+5.60;
        const y=northY+(side<0 && f>=2?firstCentralBand+(f-2)*facadePitch:groundBand+f*storey);
        for(const [lo,hi] of [[-19.99,-14.32],[-12.99,-6.17],[-4.82,4.82],[6.17,12.99],[14.32,19.99]]){
          const center=lo>=-4.82 && hi<=4.82,w=hi-lo;
          if(side<0 && center) {
            if(f>=2)centralWindows(lo,hi,y,f);
            continue;
          }
          const upperRibbon=side<0 && f===1 && Math.abs(bx+lo-interior.windows.lo)<.001;
          if(upperRibbon) {
            for(const lip of [-.324,.324])box(ribs,bx+(lo+hi)/2,y+lip,z-.04,w,.036,.135);
          }else box(grooves,bx+(lo+hi)/2,y,z+side*.047,w-.16,.69,.09);
          const count=Math.floor(w/(center?1.52:.70)),step=w/count;
          for(let j=0;j<count;j++){
            const u=lo+step*(j+.5),paneW=step*(center?.59:.82);
            const glass=upperRibbon?upperGlass:glazing[Math.abs(f*13+j*7+Math.round(lo))%glazing.length];
            box(glass,bx+u+.012,y,z+side*.102,paneW,upperRibbon?.647:.612,.030);
            if(upperRibbon)for(const edge of [-1,1]) {
              box(ribs,bx+u+edge*(paneW+step)/4,y,z-.022,(step-paneW)/2+.024,.675,.13);
            }
            box(ribs,bx+u-paneW/2,y,z+side*.124,.026,.60,.032);
            box(ribs,bx+u,y-.020,z+side*.138,.027,.591,.034);
            if(center)box(ribs,bx+u,y-.15,z+side*.140,paneW,.022,.034);
            if(!center && Math.abs(f*7+j*3+Math.round(lo))%7===0){
              const acX=bx+u+.17,acY=y-.281;
              box(ac,acX,acY,z+side*.214,.346,.257,.277);
              const [x,v]=local(acX-.020,z+side*.359);
              put(fan,fans,[x,acY+.008,v],[.080,.080,.015],[0,yaw,0]);
              box(fans,acX,.002+acY-.142,z+side*.195,.36,.022,.31);
            }
          }
        }
        if(side<0) {
          for(const d of [-1,1])box(ribs,bx+d*12.63,y-.43,z-.04,15.20,.125,.21);
        }else box(ribs,bx,y-.43,z+side*.04,40.46,.125,.21);
      }
      for(const side of [-1,1])for(let i=0;i<5;i++){
        const y=northY+1.19+i*1.47;
        for(let u=20.88;u<35.15;u+=.72){
          box(glazing[(i+Math.floor(u*3))%glazing.length],bx+side*u,y,bz-4.71,.54,.61,.058);
          box(ribs,bx+side*u+.31,y,bz-4.745,.04,.64,.092);
        }
      }
      buildPorch(group,maps,box);
      interior.build(group);
      const tower=new T.CylinderGeometry(1,1,1,8,1),towerFront=front+2.44;
      tower.rotateY(Math.PI/8);
      const [towerX,towerZ]=local(bx,towerFront);
      for(const [mat,y,w,h,d] of [[tone,23.26,5.09,.91,2.40],[ribs,24.09,6.17,1.02,2.99],
        [grooves,24.79,6.17,.39,2.99],[ribs,25.10,6.38,.24,3.13]])
        put(tower,mat,[towerX,northY+y,towerZ],[w,h,d],[0,yaw,0]);
      const roofLine=material("水电楼塔顶天线",0x535c59,null);
      const parapet=Array.from({length:8},(_,i)=>{
        const theta=Math.PI/8+i*Math.PI/4;
        return local(bx+5.96*Math.cos(theta),towerFront+2.79*Math.sin(theta));
      });
      const rimY=northY+25.20;
      for(const [i,[x,z]] of parapet.entries()) {
        const [nextX,nextZ]=parapet[(i+1)%parapet.length];
        rod(roofLine,[x,rimY,z],[x,rimY+.31,z],.023);
        rod(roofLine,[x,rimY+.31,z],[nextX,rimY+.31,nextZ],.025);
      }
      rod(roofLine,[towerX,northY+25.12,towerZ],[towerX,northY+28.81,towerZ],.105);
      for(let i=0;i<4;i++){
        const [u,v]=local(bx+.7*Math.cos(i*1.57),towerFront+.7*Math.sin(i*1.57));
        rod(roofLine,[u,northY+25.55,v],[towerX,northY+27.72,towerZ],.027);
        box(roofLine,bx,northY+26.17+i*.39,towerFront,1.36-i*.10,.058,.065,i*.53);
      }
      batch.flush();
    }

    function buildPorch(group,maps,box) {
      const floor=stairHeight(steps);
      const ceiling=floor+2.96,top=ceiling+.53;
      const canopy=weathered(material("水电楼米白挑檐",0xdcd8cd,null),.24);
      const soffit=material("柱廊炭灰色檐底",0x33383a,null);
      const granite=material("柱廊柱身灰黑花岗岩",0x747372,maps.slabs);
      const upperStone=material("柱廊上段深灰石材",0x383d3d,maps.slabs);
      const frame=material("水电楼入口深铜窗框",0x4c4d46,null);
      const cream=material("石柱壁灯薄面",0xcdbe9d,null);
      const lamps=new T.MeshBasicMaterial({name:"柱廊嵌入式乳白灯片",color:0xe7dbc0,toneMapped:false});
      box(canopy,bx,(ceiling+top)/2,front-2.45,19.39,top-ceiling,4.83);
      box(soffit,bx,ceiling-.036,front-2.45,19.20,.072,4.71);
      box(canopy,bx,top-.083,front-4.874,19.44,.142,.114);
      for(const dx of columns){
        box(granite,bx+dx,floor+.628,columnZ,.704,1.256,.655);
        box(upperStone,bx+dx,floor+(1.256+2.96)/2,columnZ,.678,2.96-1.256,.633);
        box(cream,bx+dx,floor+.886,columnZ-.334,.108,.161,.029);
        box(soffit,bx+dx,floor+1.249,columnZ,.713,.023,.662);
      }
      for(const z of [front-4.13,front-2.24])for(const dx of [-7.1,-3.61,0,3.61,7.1]){
        box(frame,bx+dx,ceiling-.071,z,.275,.033,.151);
        box(lamps,bx+dx,ceiling-.091,z,.214,.009,.106);
      }

      interior.doors(group,box,{stone:granite,frame,metal:cream});

      const frames=material("水电楼楼名钢支架",0x414344,null);
      const vermilion=material("水电楼旧漆立体红字",0xa13e2e,null);
      const label=new T.Group();label.name="水电楼门楣红字";group.add(label);
      const signZ=front-4.21;
      for(const [i,letter] of window.CampusHydroSign.entries()) {
        const u=bx+(1-i)*4.22,scale=[1.08,1.04,1.18][i];
        for(const dx of [-.31,.31])box(frames,u+dx,top+.26,signZ+.10,.038,.52,.054);
        box(frames,u,top+.132,signZ+.10,.72,.034,.042);
        const shapes=letter.map(([outer,...holes])=>{
          const loop=points=>points.map(([x,y])=>new T.Vector2(x*scale,y*scale));
          const shape=new T.Shape(loop(outer));
          shape.holes=holes.map(points=>new T.Path(loop(points)));
          return shape;
        });
        const geometry=new T.ExtrudeGeometry(shapes,{depth:.052,bevelEnabled:true,bevelSize:.009,bevelThickness:.006,bevelSegments:1});
        const sign=new T.Mesh(geometry,vermilion);sign.name=["水","电","楼"][i];
        const [x,z]=local(u,signZ);sign.position.set(x,top+.166,z);sign.rotation.y=yaw+Math.PI;
        sign.castShadow=true;sign.receiveShadow=true;label.add(sign);
      }
    }
    return {build,ground,height,canWalk,region,stops,trees:[...trees,...surroundings.trees],path,frontRoadHeight,plant:surroundings.plant};
  }
  window.CampusHydroWalk={create};
})();
