// Travel is along library-local X. The treads and the walk controller use the same profiles.
(() => {
  const T = window.THREE;
  const speed = .39, treadHalf = .35, guard = .46;
  const lanes = {up: .55, down: -.64};
  const second = 3.44, third = 6.88;
  const flights = [
    {from:"ground", to:"upper", fromY:0, toY:second, up:"up", down:"down",
      bottom:-6.18, slopeStart:-5.31, slopeEnd:-1.02, top:-.14, stop:"library-escalator", mesh:"图书馆扶梯移动踏板"},
    {from:"upper", to:"third", fromY:second, toY:third, up:"to-third", down:"from-third",
      bottom:2.24, slopeStart:3.11, slopeEnd:7.40, top:8.28, stop:"library-upper-escalator", mesh:"图书馆二楼至三楼扶梯移动踏板"},
  ];
  const rides = Object.fromEntries(flights.flatMap(flight => [
    [flight.up,{flight,lane:"up",direction:1}], [flight.down,{flight,lane:"down",direction:-1}],
  ]));
  const laneAt = z => Math.abs(z-lanes.up)<treadHalf-.08 ? "up" : Math.abs(z-lanes.down)<treadHalf-.08 ? "down" : null;

  function profile(flight,x) {
    const t = T.MathUtils.clamp((x-flight.slopeStart)/(flight.slopeEnd-flight.slopeStart),0,1);
    return T.MathUtils.lerp(flight.fromY,flight.toY,t*T.MathUtils.smoothstep(x,flight.slopeStart-.11,flight.slopeStart+.11));
  }

  function inside(x,z,floor) {
    const ride = rides[floor];
    return !!ride && x>=ride.flight.bottom && x<=ride.flight.top && laneAt(z)===ride.lane;
  }

  function nextFloor(floor,fromX,x,z) {
    const ride = rides[floor], lane = laneAt(z);
    if (ride) {
      if (x<ride.flight.bottom) return ride.flight.from;
      if (x>=ride.flight.top) return ride.flight.to;
      return lane===ride.lane ? floor : null;
    }
    if (lane) for (const flight of flights) {
      if (floor===flight.from && fromX<=flight.bottom && x>=flight.bottom) return flight[lane];
      if (floor===flight.to && fromX>=flight.top && x<flight.top) return flight[lane];
    }
    return floor;
  }

  function height(x,floor) {
    const ride = rides[floor];
    if (ride) return profile(ride.flight,x);
    if (floor==="third") return third;
    return floor==="upper" ? second : 0;
  }

  function build(group,kit) {
    const {box,panel,nameplate,black,glass,silver} = kit;
    const standard = (color,roughness,metalness=0) => new T.MeshStandardMaterial({color,roughness,metalness});
    const metal = standard(0xb6b9ae,.55,.29), rubber = standard(0x282b2a,.58), brass = standard(0xbb9e4c,.53,.27);
    const directionMarks = {
      up:nameplate("↑","#2c6b57"), down:nameplate("↓","#59626a"),
    };
    const tread = standard(0x4e514d,.62,.30);
    tread.onBeforeCompile = shader => {
      shader.vertexShader="varying vec3 stepUv;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nstepUv=position;");
      shader.fragmentShader="varying vec3 stepUv;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        float groove=abs(fract(stepUv.z*31.+.5)-.5);
        float edge=smoothstep(.46,.488,abs(stepUv.z));
        diffuseColor.rgb*=.66+.34*smoothstep(.13,.31+fwidth(groove),groove);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.33,.09),edge*.69);
      `);
    };
    tread.customProgramCacheKey = () => "library-escalator-tread";
    const cube = new T.BoxGeometry(), capShape = new T.CylinderGeometry(.105,.105,.066,16,1);
    const dummy = new T.Object3D();

    function pair(flight) {
      const floorY=x=>profile(flight,x);
      const bends=[flight.bottom+.09,flight.slopeStart,flight.slopeEnd,flight.top-.075];
      function along(mat,a,b,z,y,w,h) {
        const rise=floorY(b)-floorY(a), run=b-a;
        box(mat,(a+b)/2,y+(floorY(a)+floorY(b))/2,z,w,h,Math.hypot(run,rise)+.018,Math.PI/2,-Math.atan2(rise,run));
      }
      for (const [lane,z] of Object.entries(lanes)) {
        for (let i=1;i<bends.length;i++) {
          const a=bends[i-1], b=bends[i];
          along(black,a,b,z,-.19,.84,.23);
          for (const side of [-1,1]) {
            const edge=z+side*.400;
            along(metal,a,b,edge,.04,.077,.31);
            along(glass,a,b,edge,.416,.032,.484);
            along(silver,a,b,edge,.657,.064,.053);
            along(rubber,a,b,edge,.737,.073,.066);
          }
        }
        for (const [x,sign] of [[flight.bottom,1],[flight.top,-1]]) {
          const y=floorY(x);
          box(metal,x,y-.018,z,.26,.035,.91);
          box(brass,x+sign*.086,y+.003,z,.029,.008,.75);
          for (const side of [-1,1]) {
            const end=x+sign*.17, edge=z+side*.4;
            const cap=new T.Mesh(capShape,rubber);
            cap.rotation.x=Math.PI/2; cap.position.set(end,y+.635,edge);
            cap.castShadow=true; group.add(cap);
            box(metal,end,y+.287,edge,.192,.56,.084);
          }
          panel(flight.mesh+"标志",directionMarks[lane],x+sign*.070,y+.47,z+sign*.4,.087,.087,-sign*Math.PI/2);
        }
      }
      const count=31, start=flight.bottom+.054, end=flight.top-.054, pitch=(end-start)/count;
      const stairs=new T.InstancedMesh(cube,tread,(count+2)*2);
      stairs.name=flight.mesh;
      stairs.castShadow=stairs.receiveShadow=true;
      stairs.frustumCulled=false;
      group.add(stairs);
      return travel => {
        let index=0;
        for (const [lane,z] of Object.entries(lanes)) {
          const phase=T.MathUtils.euclideanModulo(lane==="up"?travel:-travel,pitch);
          for (let i=-1;i<=count;i++) {
            const x=start+i*pitch+phase, from=Math.max(start,x-pitch/2), to=Math.min(end,x+pitch/2);
            const center=T.MathUtils.clamp(x,start,end), y=floorY(center), width=to-from;
            dummy.position.set(Math.max(start,Math.min(end,(from+to)/2)),y-.104,z);
            dummy.scale.set(width>0?width+.0018:.0001,.208,treadHalf*2);
            dummy.updateMatrix(); stairs.setMatrixAt(index++,dummy.matrix);
          }
        }
        stairs.instanceMatrix.needsUpdate=true;
      };
    }
    const animations=flights.map(pair);
    const animate=travel=>animations.forEach(update=>update(travel));
    animate(0);
    return animate;
  }

  window.CampusLibraryEscalators = {flights,lanes,guard,speed,second,third,laneAt,rides,inside,nextFloor,height,build};
})();
