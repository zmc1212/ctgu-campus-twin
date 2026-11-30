(() => {
  const T=window.THREE;
  const matte=(name,color,roughness=.82)=>new T.MeshStandardMaterial({name,color,roughness});

  function floorTiles() {
    const canvas=document.createElement("canvas");canvas.width=canvas.height=384;
    const ctx=canvas.getContext("2d"),tile=128;
    const colors=["#bfbfb3","#b9b9ae","#b8bbaf","#c0bdb1","#bbbaad","#c2c0b6","#bdbeb1","#b5b7ad","#bebcb0"];
    ctx.fillStyle="#7e8076";ctx.fillRect(0,0,384,384);
    for(let i=0;i<colors.length;i++) {
      const x=i%3*tile,y=Math.floor(i/3)*tile;
      ctx.fillStyle=colors[i];ctx.fillRect(x+1,y+1,tile-1,tile-1);
      ctx.fillStyle="rgba(248,246,226,.35)";ctx.fillRect(x+1,y+1,tile-1,1);
    }
    let seed=44172;
    const random=()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
    for(let i=0;i<6100;i++) {
      const x=random()*384,y=random()*384,r=.24+random()*.85;
      ctx.fillStyle=i%3===0?"rgba(241,235,210,.31)":"rgba(76,77,69,.16)";
      ctx.fillRect(x,y,r,r);
    }
    const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;
    return new T.MeshStandardMaterial({name:"水电楼浅灰磨石地砖",map,roughness:.61,envMapIntensity:.38});
  }

  function create({bx,front,floor,storey,windowY,local,yaw}) {
    const bay=.785,doorZ=front-.275,doorLo=bx-6*bay;
    const gates=[2,8].map(i=>({i,lo:doorLo+i*bay,hi:doorLo+(i+2)*bay}));
    const entranceX=(gates[0].lo+gates[0].hi)/2,gateStart=doorZ-.18;
    const lobby={lo:bx-4.82,hi:bx+4.82,end:front+5.18,ceiling:floor+2.46};
    const corridor={lo:bx-13.6,hi:lobby.lo,start:front+2.89,ceiling:floor+1.94};
    const corridorZ=(corridor.start+lobby.end)/2;
    const upper=window.CampusHydroUpper.create({bx,front,floor,storey,entryX:corridor.lo,local,yaw});
    const bodyBase=upper.ceiling+.16;
    function height(u,v) {
      if(v<gateStart)return null;
      const stair=upper.surface(u,v);
      if(stair!==null)return stair;
      if(v<doorZ+bay+.15)return gates.some(gate=>u>gate.lo+.18 && u<gate.hi-.18)?floor:null;
      if(v>=lobby.end-.14 || u>=lobby.hi-.14)return null;
      return u>lobby.lo+.14 || (v>corridor.start+.14 && u>corridor.lo+.16)?floor:null;
    }
    const canWalk=(u,v)=>height(u,v)!==null;
    function region(u,v) {
      if(v<front+.10 || !canWalk(u,v))return null;
      return upper.region(u,v) || (u<corridor.hi-.04?"hydro-corridor":"hydro-lobby");
    }
    function stop(u,v,lookU,lookV,place,hint) {
      const [x,z]=local(u,v),[a,b]=local(lookU,lookV);
      return {x,z,look:[a,floor+1.04,b],place,hint,section:"hydro"};
    }
    const stops={
      "hydro-lobby":stop(bx-1.18,front+4.05,bx-1.75,doorZ,
        "水电楼 · 一楼门厅","透过玻璃门可以回望基石广场，从门厅西侧开口可进入一楼走廊"),
      "hydro-corridor":stop(corridor.hi-1.02,corridorZ,corridor.lo+.40,corridorZ,
        "水电楼 · 一楼首段走廊","走到尽头进入楼梯间，可沿折返楼梯上二楼"),
      ...upper.stops,
    };

    function fillLowerShell(box,material,half,minY,back) {
      const bottom=Math.min(minY,floor-.06);
      const holes=[
        {lo:lobby.lo-.10,hi:lobby.hi+.10,start:front,end:lobby.end+.10,bottom,top:lobby.ceiling+.09},
        {lo:corridor.lo-.10,hi:corridor.hi+.13,start:corridor.start-.10,end:lobby.end+.10,bottom,top:corridor.ceiling+.14},
        ...upper.voids(bottom,windowY),
      ];
      const edges=(values)=>[...new Set(values)].sort((a,b)=>a-b);
      const levels=edges([bottom,bodyBase,...holes.flatMap(hole=>[hole.bottom,hole.top])]);
      for(let i=1;i<levels.length;i++) {
        const by=levels[i-1],ty=levels[i],midY=(by+ty)/2;
        const openings=holes.filter(hole=>hole.bottom<midY && midY<hole.top).sort((a,b)=>a.start-b.start);
        const cuts=edges([bx-half,bx+half,...openings.flatMap(hole=>[hole.lo,hole.hi])]);
        for(let j=1;j<cuts.length;j++) {
          const lo=cuts[j-1],hi=cuts[j],u=(lo+hi)/2;
          let v=front;
          for(const hole of openings) {
            if(u<=hole.lo || u>=hole.hi)continue;
            if(hole.start>v)box(material,u,midY,(v+hole.start)/2,hi-lo,ty-by,hole.start-v);
            v=Math.max(v,hole.end);
          }
          if(v<back)box(material,u,midY,(v+back)/2,hi-lo,ty-by,back-v);
        }
      }
    }

    function doors(group,box,{stone,frame,metal}) {
      const facade=new T.Group();facade.name="水电楼透空玻璃门";group.add(facade);
      const colors=[0x4f6565,0x536767,0x646f65];
      const glass=colors.map(color=>new T.MeshStandardMaterial({name:"深铜门框内的透光玻璃",color,
        side:T.DoubleSide,transparent:true,opacity:.44,depthWrite:false,metalness:.29,roughness:.21}));
      const decal=new T.MeshBasicMaterial({color:0x618986,side:T.DoubleSide,transparent:true,opacity:.76,depthWrite:false});
      const decalCenter=new T.MeshBasicMaterial({color:0xa5b5a6,side:T.DoubleSide,transparent:true,opacity:.78,depthWrite:false});
      function pane(u,y,v,w,h,mat,angle=0) {
        const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat),[x,z]=local(u,v);
        mesh.position.set(x,floor+y,z);mesh.rotation.y=yaw+angle;facade.add(mesh);
      }
      function label(u,v,angle=0) {
        const [x,z]=local(u,v);
        for(const [shape,material] of [[new T.RingGeometry(.048,.085,30),decal],[new T.CircleGeometry(.031,20),decalCenter]]) {
          const mesh=new T.Mesh(shape,material);
          mesh.position.set(x,floor+1.04,z);mesh.rotation.y=yaw+angle;mesh.renderOrder=2;facade.add(mesh);
        }
      }
      const gateBays=new Set(gates.flatMap(({i})=>[i,i+1]));
      const throat=6*bay;
      box(stone,bx,floor+1.974,doorZ,2*throat+.43,.326,.15);
      for(const dx of [-throat-.20,throat+.20])box(stone,bx+dx,floor+1.378,doorZ,.39,2.76,.33);
      for(let i=0;i<=12;i++) {
        const edge=doorLo+i*bay;
        if(!gates.some(gate=>gate.i+1===i))box(frame,edge,floor+.788,doorZ,.045,1.566,.070);
        box(frame,edge,floor+1.657,doorZ,.037,.226,.053);
        box(frame,edge,floor+2.346,doorZ,.037,.308,.051);
        if(i===12)continue;
        const u=edge+bay/2,mat=glass[i%glass.length];
        if(!gateBays.has(i)) {
          pane(u,.794,doorZ,bay-.045,1.493,mat);
          box(frame,u,floor+.031,doorZ,bay,.051,.065);
          label(u,doorZ-.005);
        }
        pane(u,1.657,doorZ,bay-.038,.204,glass[(i+1)%glass.length]);
        pane(u,2.346,doorZ,bay-.038,.302,mat);
      }
      for(const y of [1.558,1.767,2.178,2.507])box(frame,bx,floor+y,doorZ,2*throat+.06,.038,.061);
      for(const gate of gates)for(const [x,sign] of [[gate.lo,1],[gate.hi,-1]]) {
        const u=x+sign*.026,mid=doorZ+bay/2;
        for(const v of [doorZ+.04,doorZ+bay-.035])box(frame,u,floor+.784,v,.045,1.51,.043);
        for(const y of [.048,1.539])box(frame,u,floor+y,mid,.045,.042,bay-.044);
        pane(u,.794,mid,bay-.114,1.446,glass[0],Math.PI/2);
        box(metal,u+sign*.034,floor+.814,doorZ+bay-.095,.032,.195,.028);
        label(u+sign*.008,mid,Math.PI/2);
      }
      const paper=matte("玻璃门上的浅色通告",0xcbd1c4);
      box(paper,bx-.52,floor+1.13,doorZ-.014,.13,.165,.007);
      for(let i=0;i<4;i++)box(frame,bx-.52,floor+1.169-i*.024,doorZ-.019,.093,.006,.003);
    }

    function build(parent) {
      const group=new T.Group();group.name="水电楼一楼门厅与首段走廊";parent.add(group);
      const batch=window.CampusYifuBuilding.batch(group);
      const box=(mat,u,y,v,w,h,d)=>batch.box(mat,...world(u,y,v),w,h,d,yaw);
      function world(u,y,v) { const [x,z]=local(u,v);return [x,y,z]; }
      const [originX,originZ]=local(bx,front);
      const roomOrigin=new T.Vector3(originX,floor,originZ),axes=new T.Vector2(Math.cos(yaw),Math.sin(yaw));
      function roomFinish(material,seams=0) {
        material.onBeforeCompile=shader=>{
          shader.uniforms.hydroRoomOrigin={value:roomOrigin};
          shader.uniforms.hydroRoomAxes={value:axes};
          shader.uniforms.hydroDadoSeams={value:seams};
          shader.vertexShader="varying vec3 hydroRoomPoint;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
            #include <begin_vertex>
            vec4 vertex=vec4(transformed,1.);
            #ifdef USE_INSTANCING
              vertex=instanceMatrix*vertex;
            #endif
            hydroRoomPoint=(modelMatrix*vertex).xyz;
          `);
          shader.fragmentShader=`varying vec3 hydroRoomPoint;
            uniform vec3 hydroRoomOrigin;
            uniform vec2 hydroRoomAxes;
            uniform float hydroDadoSeams;\n`+shader.fragmentShader.replace("#include <output_fragment>",`
            vec3 p=hydroRoomPoint-hydroRoomOrigin;
            float u=dot(p.xz,vec2(hydroRoomAxes.x,-hydroRoomAxes.y));
            float v=dot(p.xz,hydroRoomAxes.yx);
            float westWing=1.-smoothstep(-5.4,-4.7,u);
            float gateLight=exp(-max(v,0.)*.64)*(.74+.26*cos(abs(u)-2.355));
            float lampLight=.13+.043*cos(v*4.2);
            float hallLight=.18+.09*cos((u+6.18)*2.14);
            float windowLight=smoothstep(1.44,1.56,p.y)*smoothstep(-13.1,-12.7,u)*
              (1.-smoothstep(-6.46,-6.10,u))*exp(-max(v,0.)*.75);
            float dimmer=.44+.40*gateLight*(1.-westWing)+mix(lampLight,hallLight,westWing)+.31*windowLight;
            float trimShadow=.83+.17*smoothstep(0.,.34,p.y);
            float speck=sin(p.x*106.+p.y*139.)*sin(p.z*152.+p.y*69.);
            float grainFade=1.-smoothstep(.004,.018,max(length(dFdx(p)),length(dFdy(p))));
            float stain=sin(u*7.3+p.y*9.1)*sin(v*4.3+p.y*5.9);
            float joint=1.-smoothstep(.006,.025,abs(fract((u+v)*1.62+.5)-.5));
            outgoingLight*=trimShadow*dimmer*(1.+speck*.018*grainFade+stain*.044-joint*hydroDadoSeams);
            #include <output_fragment>`);
        };
        material.customProgramCacheKey=()=>"ctgu-hydro-room-daylight";
        return material;
      }
      const tile=roomFinish(floorTiles());
      function deck(name,lo,hi,start,end) {
        const mesh=new T.Mesh(new T.PlaneGeometry(hi-lo,end-start),tile);
        mesh.geometry.rotateX(-Math.PI/2);
        const position=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv;
        for(let i=0;i<position.count;i++) {
          const u=(lo+hi)/2+position.getX(i),v=(start+end)/2+position.getZ(i);
          position.setXYZ(i,...world(u,0,v));uv.setXY(i,(u-bx)/1.26,(v-front)/1.26);
        }
        mesh.name=name;mesh.position.y=floor;mesh.receiveShadow=true;group.add(mesh);
      }
      deck("水电楼一楼门厅地坪",lobby.lo-.07,lobby.hi+.07,front,lobby.end+.07);
      deck("水电楼首段走廊地坪",corridor.lo-.07,corridor.hi-.07,corridor.start-.07,lobby.end+.07);
      const plaster=roomFinish(matte("门厅旧米白抹灰",0xcac8b9));
      const ceiling=roomFinish(matte("门厅哑光顶面",0xd4d2c6));
      const dado=roomFinish(matte("水电楼灰绿石质墙裙",0x81857d,.66),.17);
      const skirt=roomFinish(matte("门厅深灰踢脚",0x444844,.51),.12);
      const casing=roomFinish(matte("走廊旧木门套",0x605a4c));
      const panel=roomFinish(matte("走廊灰绿门扇",0x728078,.59));
      const dark=roomFinish(matte("走廊门洞暗边",0x3b4140));
      const frosted=roomFinish(matte("走廊门上方的磨砂玻璃",0x99a49c,.29));
      const lightBox=roomFinish(matte("水电楼矩形日光灯底座",0xabb0a5));
      const light=new T.MeshBasicMaterial({name:"矩形日光灯乳白灯罩",color:0xe7ebd4,toneMapped:false});

      function wall(ua,va,ub,vb,height) {
        const u=(ua+ub)/2,v=(va+vb)/2,w=Math.abs(ub-ua),d=Math.abs(vb-va);
        box(plaster,u,floor+height/2,v,w+.18,height,d+.18);
        box(dado,u,floor+.35,v,w+.213,.70,d+.213);
        box(skirt,u,floor+.048,v,w+.228,.096,d+.228);
      }
      function fixture(u,v,y,alongHall) {
        const w=alongHall?.198:.85,d=alongHall?.85:.198;
        box(lightBox,u,y-.038,v,w+.024,.070,d+.024);
        box(light,u,y-.075,v,w,.015,d);
      }
      const lobbyWall=lobby.ceiling-floor,corridorWall=corridor.ceiling-floor;
      wall(lobby.hi+.09,front,lobby.hi+.09,lobby.end+.09,lobbyWall);
      wall(lobby.lo-.09,front,lobby.lo-.09,corridor.start-.09,lobbyWall);
      wall(corridor.lo-.09,lobby.end+.09,lobby.hi+.09,lobby.end+.09,lobbyWall);
      wall(corridor.lo-.09,corridor.start-.09,lobby.lo-.09,corridor.start-.09,corridorWall);
      wall(corridor.lo-.09,corridor.start-.09,corridor.lo-.09,upper.low.lo-.10,corridorWall);
      wall(corridor.lo-.09,upper.low.hi+.10,corridor.lo-.09,lobby.end+.09,corridorWall);
      box(plaster,corridor.lo-.08,floor+1.829,(upper.low.lo+upper.low.hi)/2,.19,.222,upper.low.hi-upper.low.lo+.06);
      box(ceiling,bx,lobby.ceiling+.043,(doorZ+lobby.end)/2,lobby.hi-lobby.lo+.18,.086,lobby.end-doorZ+.102);
      box(ceiling,(corridor.lo+corridor.hi)/2,corridor.ceiling+.062,corridorZ,
        corridor.hi-corridor.lo+.12,.124,lobby.end-corridor.start+.18);
      box(plaster,lobby.lo-.043,(corridor.ceiling+lobby.ceiling)/2,corridorZ,
        .145,lobby.ceiling-corridor.ceiling,lobby.end-corridor.start+.08);
      for(const u of [entranceX,bx+2.35])for(const v of [front+.84,front+2.08,front+3.33])
        fixture(u,v,lobby.ceiling,true);
      for(const u of [corridor.hi-1.36,corridor.hi-4.08,corridor.lo+1.60])fixture(u,corridorZ,corridor.ceiling,false);

      const doorHeight=1.46;
      function hallDoor(u,v,side,width=.98) {
        box(dark,u,floor+.816,v,width+.12,1.632,.054);
        box(panel,u,floor+doorHeight/2,v+side*.038,width-.043,doorHeight,.055);
        box(frosted,u,floor+1.540,v+side*.033,width-.043,.134,.062);
        for(const x of [u-width/2,u+width/2])box(casing,x,floor+.82,v+side*.040,.054,1.64,.078);
        for(const y of [doorHeight,1.64])box(casing,u,floor+y,v+side*.040,width+.06,.051,.078);
        box(lightBox,u+width*.31,floor+.784,v+side*.085,.071,.025,.031);
      }
      for(const u of [corridor.hi-2.23,corridor.lo+2.22])hallDoor(u,corridor.start+.029,1);
      hallDoor(corridor.hi-3.90,lobby.end-.029,-1,1.11);
      batch.flush();
      upper.build(parent,{tile,plaster,ceilingMaterial:ceiling,dado,skirt,casing,panel,frosted,lightBox,light,finish:roomFinish},windowY);
    }
    return {entranceX,gateStart,bodyBase,height,canWalk,region,stops,fillLowerShell,doors,build,windows:upper.windows};
  }
  window.CampusHydroInterior={create};
})();
