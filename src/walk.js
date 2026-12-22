(() => {
  const T = window.THREE;
  const northGate = window.CampusNorthGate;
  const gateStreet=window.CampusNorthGateStreet;
  const {profiles}=window.CampusWalkMobility;
  const carFootprint = [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]];
  const portrait={x:540,focal:2282,eye:.655,z:17.13};
  const stepPhoto={x:640,focal:1318.3,eye:.860,z:5.838,roll:.0044};
  const walkGateSpan=.99;
  const gateStops = {
    ...gateStreet.stops,
    "north-gate": { place:"北大门 · 峡尽天开", hint:"面向校名石，沿右手边校徽旁的步道穿过门廊，就是大学路", x:0, z:northGate.photo.z, lens:northGate.photo,
      look:[0,northGate.photo.eye+(northGate.photo.horizon-341)*northGate.photo.z/northGate.photo.focal,0] },
    "north-gate-portrait": {place:"北大门 · 校名石合影位",hint:"从草坪前看校名石与西翼校徽，向前走可登上弧形石阶",
      x:-.073,z:portrait.z,look:[.057,1.51,0],lens:portrait},
    "north-gate-steps": {place:"北大门 · 校名石阶前近景",hint:"从石阶前看石板拼缝、四盏投光灯和西翼校徽",
      x:1.354,z:stepPhoto.z,look:[.769,.601,.37],lens:stepPhoto},
  };
  let campusStops = {};
  const needsCampus = id => !Object.hasOwn(gateStops,id);
  const getStop = id => Object.hasOwn(gateStops, id) ? gateStops[id] :
    Object.hasOwn(campusStops,id)?campusStops[id]:
    Object.hasOwn(window.CampusNorthApproachGround.stops,id)?window.CampusNorthApproachGround.stops[id]:undefined;
  const keys = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
  const gateLoadingLine = -17.8;
  const alongShopfront=(x,z)=>x< -8.55 && z> -5.5;

  function* buildDistantTerrain(scene) {
    const {southApproach,shuttle,humanities,xinyuan}=window.CampusWalkLandscape;
    const {plazaStadiumGround}=window.CampusNorthApproach.connection;
    const xiling=window.CampusXilingJunction;
    const { bounds: [left, top, right, bottom], rows } = window.CAMPUS_ELEVATION;
    const library = window.CAMPUS.buildings.find((place) => place.id === "library");
    const datum = window.CampusModel.elevationAt(library.x - 45, library.y);
    const geometry = new T.PlaneGeometry(right - left, bottom - top, rows[0].length - 1, rows.length - 1);
    geometry.rotateX(-Math.PI / 2);
    const attributes = geometry.getAttribute("position");
    let end = performance.now()+8;
    for (let row = 0; row < rows.length; row++) {
      for (let col = 0; col < rows[row].length; col++) {
        const i = row * rows[row].length + col;
        const x = attributes.getX(i) + (left + right) / 2 - library.x;
        const z = attributes.getZ(i) + (top + bottom) / 2 - library.y;
        // Keep the coarser survey below the locally modelled banks and blend at their edge.
        const distance = Math.max(Math.abs((x + 40) / 141), Math.abs(z / 113));
        const relief = (rows[row][col] - datum) / 1.86;
        const bend=T.MathUtils.smoothstep(z,89,105)*(1-T.MathUtils.smoothstep(z,354,399))*
          (1-T.MathUtils.smoothstep(Math.abs(x+66),104,161));
        const southBank=T.MathUtils.smoothstep(z,153,178)*(1-T.MathUtils.smoothstep(z,309,365))*
          T.MathUtils.smoothstep(x,-131,-105)*(1-T.MathUtils.smoothstep(x,115,151));
        const outside=T.MathUtils.lerp(-4.5,relief,T.MathUtils.smoothstep(distance,.75,1.15)*(1-Math.max(bend,southBank)));
        const trimmed=southApproach.verge(x,z,outside,true);
        const surface=shuttle.cut(x,z,humanities.cut(x,z,xiling.cut(x,z,trimmed,12.0),5.5),true);
        const height=xinyuan.lowerGround(x,z,surface,true);
        attributes.setXYZ(i,x,Math.min(height,plazaStadiumGround(x,z,height)),z);
      }
      if(performance.now()>=end) {
        yield;
        end=performance.now()+8;
      }
    }
    geometry.computeVertexNormals();
    const hills = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: 0x50664d }));
    hills.name = "校园外围高程";
    scene.add(hills);
  }

  function create(renderer, visitStop, onPlaceChange, softwareRenderer) {
    let landscape,libraryLobby,humanities,shuttle,xiling,connection;
    let springStops={},southStops={},northStops={};
    let dirty = true;
    let scene,grounds,hemisphere,sun;
    const requestRender=(shadows=true)=>{dirty=true;if(shadows)renderer.shadowMap.needsUpdate=true;};
    const reflections=window.CampusWalkReflections.create(()=>{dirty=true;});
    const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const surfaces=window.CampusWalkScenery.textureSet(map=>{
      map.encoding=T.sRGBEncoding;
      map.wrapS=map.wrapT=T.RepeatWrapping;
      map.anisotropy=anisotropy;
    });
    const maps=surfaces.maps;
    const gateReady=Promise.all([northGate.materialsReady,surfaces.load(window.CampusGateSurfacePreview)]);
    let campusReady=false,campusMaterials,gateRefining=false;

    async function loadCampus(progress) {
      if(campusReady)return;
      await window.CampusSceneAssets.load("walk",progress);
      campusMaterials ??= Promise.all([
        gateReady,
        surfaces.load(window.CampusWalkSurfaces),
        northGate.loadAvenueSamples(),
      ]).then(() => {
        landscape=window.CampusWalkLandscape;
        libraryLobby=window.CampusLibraryLobby;
        ({humanities,shuttle}=landscape);
        xiling=window.CampusXilingJunction;
        const approach=window.CampusNorthApproach;
        connection=approach.connection;
        northStops=approach.stops;
        springStops=window.CampusCreekBlossoms.stops(landscape);
        southStops={
          ...window.CampusSouthWalk.stops,...window.CampusEastQuay.stops,...window.CampusJiuzhang.stops,
          ...window.CampusScienceAvenue.stops,...window.CampusScienceCourt.stops,...window.CampusYifuWalk.stops,
          ...window.CampusMusicJunction.stops,...window.CampusBioForecourt.stops,...window.CampusSouthApproach.stops,
          ...xiling.stops,...humanities.stops,...shuttle.stops,...landscape.xinyuan.stops,...springStops,
        };
        campusStops={
          ...northStops,...southStops,...libraryLobby.stops,
          square:{place:"求索广场",hint:"从花池旁走向求索石，转身过斑马线可回溪桥",x:-61,z:2.6,look:[-14,6.45,0]},
          stone:{place:"求索石",hint:"沿方池任意一侧绕行，前方石阶通往图书馆正门",x:-48.2,z:2.9,look:[-14,5.25,0.2]},
          library:{place:"图书馆正门",hint:"沿石阶上平台，穿过打开的玻璃门可进一楼大厅",x:-32.9,z:2.85,look:[-14.5,6.2,3.5]},
          teaching:{place:"信息技术中心溪侧",hint:"从坡上林荫路看两翼窗带与架空连廊",x:landscape.upperPath(70)-.55,z:70,look:[-62.5,4.95,65]},
          river:{place:"求索溪畔",hint:"向北可回到广场溪桥，贴水步道在东岸",x:landscape.westVerge(29),z:29,look:[-77.25,4.0,4.8]},
        };
        campusReady=true;
        requestRender();
      }).catch(error=>{
        campusMaterials=null;
        throw error;
      });
      await campusMaterials;
    }

    let campusBuild;
    function* buildCampusScene() {
      scene=new T.Scene();
      scene.background=new T.Color(0x9ebfdf);
      scene.fog=new T.FogExp2(0xb0c4d1,0.0042);
      scene.environment=reflections.shared;
      yield* buildDistantTerrain(scene);
      hemisphere=new T.HemisphereLight(0xc2defa,0x8e816b,0.69);
      sun=new T.DirectionalLight(0xffebcf,1.52);
      sun.position.set(-91,66,-45);
      sun.target.position.set(-56,1,7);
      sun.castShadow=true;
      sun.shadow.mapSize.set(2048,2048);
      Object.assign(sun.shadow.camera,{left:-70,right:70,top:68,bottom:-68,near:1.5,far:180});
      sun.shadow.normalBias=0.029;
      sun.shadow.bias=-0.0002;
      scene.add(sun,sun.target,hemisphere);
      grounds=yield* landscape.build(scene,renderer,requestRender,maps,camera);
    }

    function* prepareCampusScene() {
      while(!grounds) {
        campusBuild ??= buildCampusScene();
        if(campusBuild.next().done)campusBuild=null;
        else yield;
      }
    }

    function prepareCampus(x,z) {
      const job=prepareCampusScene();
      while(!job.next().done) {}
      grounds.prepareAt(x,z);
    }
    const camera = new T.PerspectiveCamera(56, 1, 0.043, 950);
    camera.name = "步行视角";
    const drawingSize=new T.Vector2();
    const canvas = renderer.domElement;
    const viewport = document.getElementById("viewport");
    const mobility = window.CampusWalkMobility.create(camera, viewport);
    const sound = window.CampusWalkAudio.create(document.getElementById("walk-sound"));
    const cheats = window.CampusWalkCheats.create(summonVehicle,sound.key);
    const loadingPanel = document.getElementById("walk-loading");
    const loadingMessage = document.getElementById("walk-loading-message");
    const loadingProgress = document.getElementById("walk-progress");
    const loadingCount = document.getElementById("walk-progress-count");
    const loadingMeter = document.getElementById("walk-loading-progress");
    const loadingHint = document.getElementById("walk-loading-hint");
    const loadingRetry = document.getElementById("walk-loading-retry");
    loadingRetry.addEventListener("click",()=>{
      if(!mapLoad?.retry){location.reload();return;}
      const retry=mapLoad.retry,blocking=loadingPanel.dataset.blocking==="true";
      finishMapLoad();
      retry(blocking);
    });
    const quality = document.getElementById("walk-quality");
    const placeLabel = document.getElementById("walk-place");
    const hintLabel = document.getElementById("walk-hint");
    const stations = document.getElementById("gate-stations");
    const southStations=document.getElementById("south-stations");
    const southSelect=document.getElementById("south-station");
    const stationSelect = document.getElementById("gate-station");
    const stopButtons = [...document.querySelectorAll("#landmark-tray [data-walk-stop]")];
    const movementButtons = [...document.querySelectorAll("#viewport [data-walk-move]")];
    const joystick = document.getElementById("walk-joystick");
    const rotated = () => document.documentElement.hasAttribute("data-roam-rotated");
    const touchMode = document.getElementById("touch-move-mode");
    const touchModeKey = "campus-touch-move";
    const stick = new T.Vector2();
    let stickPointer = null;
    try {
      if (localStorage.getItem(touchModeKey) === "buttons") {
        viewport.dataset.touchMove = "buttons";
        touchMode.setAttribute("aria-pressed", "true");
      }
    } catch {}
    const keyDown = new Set();
    const held = new Map();
    const vector = new T.Vector3();
    const dropFocus = new T.Vector3();
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const boundary = window.CampusWalkBoundary.create(camera, reducedMotion);
    const motion = new T.Vector2();
    const wish = new T.Vector2();
    const eye = 1.66 / 1.86;
    let active = false;
    let previousTime;
    let lastFrame = 0;
    let yaw = 0;
    let pitch = 0;
    let roll = 0;
    let stride = 0;
    let actorTravel = 0;
    let watchDrop = false;
    let mounting = false;
    const rideTrail = [];
    let drag = null;
    let focusStop = "square", placePending = false;
    let gateVisit, atGate=false, photoPose, photoEyeLift=0, gateSpan=walkGateSpan, onCreekBridge=false;
    let photoDeparture;
    let creekSpring=false,plazaBackdropReady=false,plazaProgramsReady=false;
    let interactiveSince=Infinity,mapLoad;
    const lastPreload=new T.Vector2();
    const qualityKey="ctgu-walk-quality";
    try { quality.value=localStorage.getItem(qualityKey)==="detail"?"detail":"smooth"; } catch {}
    camera.userData.smoothWalk=quality.value==="smooth";
    quality.addEventListener("change",()=>{
      camera.userData.smoothWalk=quality.value==="smooth";
      updateRenderBudget();
      try { localStorage.setItem(qualityKey,quality.value); } catch {}
      if(!atGate && grounds)aimBankShadows(camera.position.x,camera.position.z);
      requestRender();
      quality.blur();
    });
    let libraryFloor="ground", escalatorTravel=0;

    function updateRenderBudget() {
      const smooth=active && camera.userData.smoothWalk;
      camera.userData.softwareWalk=Boolean(smooth && softwareRenderer);
      renderer.getSize(drawingSize);
      const limit=camera.userData.softwareWalk?540000:2160000;
      const ratio=Math.min(window.devicePixelRatio || 1,1.65,
        smooth?Math.sqrt(limit/Math.max(1,drawingSize.x*drawingSize.y)):Infinity);
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
      const shadows=!camera.userData.softwareWalk;
      if(renderer.shadowMap.enabled!==shadows) {
        renderer.shadowMap.enabled=shadows;
        plazaProgramsReady=false;
        const materials=new Set();
        for(const view of [scene,gateVisit?.scene])view?.traverse(({material})=>{
          if(Array.isArray(material))material.filter(Boolean).forEach(surface=>materials.add(surface));
          else if(material)materials.add(material);
        });
        for(const material of materials)material.needsUpdate=true;
      }
    }

    function floorHeight(x, z) {
      if (atGate) return northGate.walkHeight(x,z);
      const stairs = grounds.library?.walkHeight(z,-x,libraryFloor)??0;
      return stairs > 0 ? stairs : landscape.walkHeight(x,z,onCreekBridge);
    }

    function openForActor(x,z) {
      if (atGate) return gateVisit.canWalk(x,z);
      const library = grounds.library;
      if (library?.hasInteriorFloor(z,-x,libraryFloor)) return library.canWalk(z,-x,libraryFloor);
      return landscape.canWalk(x,z,onCreekBridge) && (!library || library.canWalk(z,-x,libraryFloor));
    }

    function currentScene() {
      return atGate ? gateVisit.scene : scene;
    }

    function waitsForEntranceGround(x,z) {
      return atGate && !gateVisit.approachReady && z < -18 &&
        window.CampusNorthApproachGround.entryWalk.surface(x,z) === null;
    }

    function hitBoundary(x,z,a,b,riding) {
      if (waitsForEntranceGround(a,b)) return;
      if (boundary.hit(currentScene(),x,z,a,b,openForActor,floorHeight,riding)) {
        const vehicle = mobility.mounted;
        sound.contact(true,vehicle?.kind,Math.abs(vehicle?.speed??0));
        dirty = true;
      }
    }

    function eyeHeight(x, z) {
      return floorHeight(x,z) + eye + (atGate ? photoEyeLift : 0);
    }

    function orient() {
      const horizontal = Math.cos(pitch);
      vector.set(Math.sin(yaw) * horizontal, Math.sin(pitch), -Math.cos(yaw) * horizontal).add(camera.position);
      camera.lookAt(vector);
      if(roll)camera.rotateZ(roll);
    }

    function readPlace(id) {
      const current = getStop(id);
      const ride = libraryLobby?.escalators.rides[libraryFloor];
      const rideHints = {
        up: "到二楼后可继续向前上三楼，或右转去现刊阅览区",
        down: "离开扶梯后沿开口回到一楼大厅",
        "to-third": "到三楼后沿中庭走廊前往外文书架区和共享自习区",
        "from-third": "到二楼后可换乘下行扶梯回一楼",
      };
      const place = ride ? `图书馆 · ${ride.direction>0?"上行":"下行"}扶梯` : current.place;
      if (placeLabel) placeLabel.textContent = place;
      if (hintLabel) hintLabel.textContent = ride ? rideHints[libraryFloor] : current.hint;
      onPlaceChange?.(place, id);
      const section=current.section||(atGate?"north-gate":id);
      stopButtons.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.walkStop===section)));
      southStations.hidden=atGate;
      if(!atGate) southSelect.value=Array.from(southSelect.options).some(option=>option.value===id)?id:"";
      stations.hidden=!atGate;
      if(atGate) stationSelect.value=id;
    }

    function gateScene() {
      return gateVisit ||= northGate.createScene(maps,reflections.shared,requestRender,renderer,camera);
    }

    function needsPlazaBackdrop(x,z) {
      if((plazaBackdropReady && plazaProgramsReady) || !connection)return false;
      const [u,v]=connection.squarePos(x,z);
      return u> -126 && u< -50 && v> -43 && (v<10 || (u< -89 && v<43));
    }

    function attachPlazaBackdrop() {
      if(plazaBackdropReady)return;
      plazaSeason(true);
      gateScene().attachPlaza({landmarks:grounds.landmarks,library:grounds.library});
      plazaBackdropReady=true;
      requestRender();
    }

    function prepareGateAt(x,z) {
      const north=gateScene();
      if(!campusReady)return;
      if(z< -13.5)north.prepareApproach();
      if(!plazaBackdropReady && needsPlazaBackdrop(x,z)) {
        prepareCampus(-67,0);
        attachPlazaBackdrop();
      }
    }

    function finishMapLoad() {
      gateVisit?.pauseApproach();
      clearTimeout(mapLoad?.timer);
      mapLoad=null;
      loadingPanel.hidden=true;
      delete loadingPanel.dataset.blocking;
      delete loadingPanel.dataset.failed;
    }

    const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const afterPaint=async()=>{await nextFrame();await nextFrame();};

    async function runInFrames(advance, current, stage, budgetMs=0) {
      while(current()) {
        const deadline=performance.now()+budgetMs;
        do {
          const step=advance();
          if(step.done)return;
          if(step.value)stage(step.value);
        } while(performance.now()<deadline && current());
        await nextFrame();
      }
    }

    async function prepareStop(id,current,stage) {
      const stop=getStop(id);
      if(!stop)return;
      if(Object.hasOwn(gateStops,id) || Object.hasOwn(northStops,id)) {
        const north=gateScene();
        if(campusReady && stop.z< -13.5)await runInFrames(()=>north.advanceApproach(false),current,stage,8);
        if(!current() || plazaBackdropReady || !needsPlazaBackdrop(stop.x,stop.z))return;
        await prepareGround(-67,0,false,current,stage);
        if(current())attachPlazaBackdrop();
      } else await prepareGround(stop.x,stop.z,false,current,stage);
    }

    async function prepareGround(x,z,streaming,current,stage) {
      if(!grounds) {
        stage("正在加载南段漫游贴图");
        await Promise.all([northGate.loadYifuSamples(),window.CampusPlazaPaving.loadMaterials()]);
        if(!current())return;
      }
      const setup=prepareCampusScene();
      await runInFrames(()=>setup.next(),current,stage);
      if(!current())return;
      const ground=grounds.prepareAtInFrames(x,z,streaming);
      await runInFrames(()=>ground.next(),current,stage);
    }

    async function loadWalkArea(message, prepare, blocking = false, revealDelay = 0) {
      if(blocking) {
        loadingPanel.dataset.blocking="true";
        if(loadingRetry.hidden)loadingHint.hidden=false;
        mapLoad?.show();
      }
      if(mapLoad)return;
      const job={show:()=>{ if(current())loadingPanel.hidden=false; }};
      mapLoad=job;
      const current=()=>mapLoad===job;
      const stage=text=>{
        if(!current())return;
        if(loadingMessage.textContent===text && !loadingProgress.hasAttribute("value"))return;
        loadingMessage.textContent=text;
        loadingProgress.removeAttribute("value");
        loadingCount.hidden=true;
      };
      const files=(loaded,total)=>{
        if(!current())return;
        loadingProgress.max=total;
        loadingProgress.value=loaded;
        loadingCount.textContent=`${loaded} / ${total} 个文件`;
        loadingCount.hidden=false;
      };
      stage(message);
      loadingHint.hidden=!blocking;
      loadingRetry.hidden=true;
      loadingMeter.hidden=false;
      if(blocking || revealDelay===0)job.show();
      else if(revealDelay!=null)job.timer=setTimeout(job.show,revealDelay);
      try {
        // Commit the HUD to the screen before any model or GPU setup can take over.
        await afterPaint();
        if(!current())return;
        await prepare({current,stage,files});
        await afterPaint();
        if(current())finishMapLoad();
      } catch(error) {
        if(!current())return;
        gateVisit?.pauseApproach();
        clearTimeout(job.timer);
        job.show();
        loadingMessage.textContent="前方路段加载失败";
        loadingHint.hidden=loadingMeter.hidden=true;
        loadingRetry.hidden=false;
        loadingPanel.dataset.failed="true";
        console.error(error);
      }
    }

    function loadNorthApproach(blocking) {
      loadWalkArea("正在加载北门沿线",async ({current,stage,files})=>{
        mapLoad.retry=loadNorthApproach;
        await loadCampus(files);
        if(!current())return;
        delete mapLoad.retry;
        stage("正在生成北门沿线");
        await afterPaint();
        if(!current())return;
        const north=gateScene();
        await runInFrames(()=>north.advanceApproach(true),current,stage);
      },blocking,null);
    }

    function exploreGate() {
      viewport.toggleAttribute("data-on-foot",true);
    }

    function loadPlazaBackdrop(x,z,blocking) {
      loadWalkArea("正在准备求索广场",async ({current,stage})=>{
        await prepareGround(x,z,true,current,stage);
        if(!current())return;
        attachPlazaBackdrop();
        if(plazaProgramsReady)return;
        stage("正在准备求索广场材质");
        const software=camera.userData.softwareWalk;
        await window.CampusWalkScenery.preparePrograms(renderer,scene,camera,current,true);
        if(current() && camera.userData.softwareWalk===software)plazaProgramsReady=true;
      },blocking,240);
    }

    function cancelPending() {
      finishMapLoad();
      grounds?.stopStreaming();
    }

    function beginView() {
      cancelPending();
      boundary.hide();
      watchDrop = false;
      interactiveSince=Infinity;
      lastPreload.set(camera.position.x,camera.position.z);
    }

    function streamCampus(blocking=false) {
      if(!active || atGate || !grounds?.hasPending)return;
      const progress=()=>`正在准备${grounds.nextArea}`;
      loadWalkArea(progress(),async ({current,stage})=>{
        while(current() && grounds.hasPending) {
          stage(progress());
          grounds.advanceStreaming(6);
          await nextFrame();
        }
      },blocking,160);
    }

    function prepareAhead(x,z,dx,dz) {
      const length=Math.hypot(dx,dz);
      if(length<.001 || lastPreload.distanceToSquared({x,y:z})<4)return;
      lastPreload.set(x,z);
      if(!atGate){
        grounds.prepareAhead(x,z,dx/length,dz/length);
        streamCampus();
        if(!gateVisit?.approachReady && connection.westHandoff(x+dx*9/length,z+dz*9/length,false))loadNorthApproach(false);
        return;
      }
      if(!gateVisit.approachReady && !alongShopfront(x,z) && Math.abs(x)<22 && dz<0 && z+dz*26/length<gateLoadingLine)
        loadNorthApproach(false);
      else {
        const lead = mobility.mounted ? 16 : 9;
        if(needsPlazaBackdrop(x+dx*lead/length,z+dz*lead/length))loadPlazaBackdrop(-67,0,false);
      }
    }

    function plazaSeason(spring) {
      if(!grounds)return;
      grounds.setAvenueSeason(spring,creekSpring);
      scene.fog.color.setHex(spring?0xc8dbd8:0xb0c4d1);
      scene.fog.density=spring?.0062:.0042;
      hemisphere.color.setHex(spring?0xe3efff:0xc2defa);
      hemisphere.groundColor.setHex(spring?0xb0a994:0x8e816b);
      hemisphere.intensity=spring?.94:.69;
      sun.color.setHex(spring?0xfff0d4:0xffebcf);
      sun.intensity=spring?1.46:1.52;
      sun.target.position.set(-56,1,7);
      if(spring){
        const a=connection.bearing, dx=-10*Math.cos(a)+33*Math.sin(a), dz=10*Math.sin(a)+33*Math.cos(a);
        sun.position.set(-56+dx*1.54,66,7+dz*1.54);
      }else sun.position.set(-91,66,-45);
      renderer.shadowMap.needsUpdate=true;
    }

    function aimBankShadows(x,z) {
      const target=sun.target.position;
      const alongBank=z>54 || (z>43 && target.z>7);
      const atLanding=z>101 || (z>96 && target.z>100);
      const atScience=z>144 || (z>140 && target.z>150);
      const atYifu=z>203 || (z>197 && target.z>205);
      const atMusic=z>262 || (z>257 && target.z>265);
      const atSouthBank=z>227 && z<293 && (x>-88 || (x>-93 && target.x>=-63));
      const atBend=atSouthBank && (x>-21 || (x>-25 && target.x===29));
      const atBio=(x>58 || (x>53 && target.x===77)) && z>190 && z<281;
      const east=humanities.region(x,z)||shuttle.region(x,z);
      const shadowStep=camera.userData.smoothWalk?36:24,shadowHeight=camera.userData.smoothWalk?4:2;
      const approach=xiling.height(x,z)!=null?[Math.round(x/24)*24,Math.round(z/24)*24]:window.CampusSouthApproach.shadowTarget(x,z);
      const nextX=east?Math.round(x/shadowStep)*shadowStep:approach?.[0]??(atBio?77:atBend?29:atSouthBank?-63:atMusic?-120:atYifu?-136:atScience?-122:atLanding?-87:alongBank?-75:-56);
      const nextZ=east?Math.round(z/shadowStep)*shadowStep:approach?.[1]??(atBio?235:atBend?257:atSouthBank?280:atMusic?278:atYifu?242:atScience?170:atLanding?120:alongBank?66:7);
      const nextY=approach || east?Math.round(landscape.walkHeight(x,z)/shadowHeight)*shadowHeight:1;
      if(target.x===nextX && target.y===nextY && target.z===nextZ) return;
      sun.position.x+=nextX-target.x;sun.position.y+=nextY-target.y;sun.position.z+=nextZ-target.z;
      target.set(nextX,nextY,nextZ);renderer.shadowMap.needsUpdate=true;
    }

    function jump(id) {
      const stop = getStop(id);
      if (!stop) return;
      sound.reset();
      mobility.park(atGate, camera.position);
      const wasAtGate=atGate;
      onCreekBridge=false;
      libraryFloor=stop.floor??"ground";
      creekSpring=Object.hasOwn(springStops,id);
      photoPose=stop.lens;
      roll=photoPose?.roll??0;
      atGate=Object.hasOwn(gateStops,id) || Object.hasOwn(northStops,id);
      photoEyeLift=photoPose ? photoPose.eye-eye-northGate.walkHeight(stop.x,stop.z) : 0;
      gateSpan=photoPose ? photoPose.x/photoPose.focal : walkGateSpan;
      photoDeparture=photoPose?{distance:0,lift:photoEyeLift,span:gateSpan,roll}:null;
      viewport.toggleAttribute("data-on-foot",id==="north-gate-walk-in" || id==="yunlin-crossing");
      if(atGate)prepareGateAt(stop.x,stop.z);
      else prepareCampus(stop.x,stop.z);
      plazaSeason(atGate || Object.hasOwn(southStops,id));
      if(!atGate) aimBankShadows(stop.x,stop.z);
      if(wasAtGate!==atGate) renderer.shadowMap.needsUpdate=true;
      clearInput();
      focusStop = id;
      updateLens(stop.x,stop.z);
      camera.position.set(stop.x, eyeHeight(stop.x, stop.z), photoPose ? photoDistance() : stop.z);
      vector.set(...stop.look).sub(camera.position).normalize();
      yaw = Math.atan2(vector.x, -vector.z);
      pitch = Math.asin(vector.y);
      mobility.face(yaw, true);
      actorTravel = 0;
      motion.set(0, 0);
      stride = 0;
      orient();
      placePending = true;
      beginView();
      dirty = true;
    }

    function move(forward, across, distance, beltSpeed=0, heading=yaw) {
      const x = camera.position.x;
      const z = camera.position.z;
      const sin = Math.sin(heading), cos = Math.cos(heading);
      const dx = (sin * forward + cos * across) * distance;
      // Library-local X becomes campus Z after rotating the building.
      const dz = (-cos * forward + sin * across + beltSpeed) * distance;
      // Keep a stretch of the rendered entrance road in view while the next section loads.
      if(waitsForEntranceGround(x+dx,z+dz)) {
        loadNorthApproach(true);
        return false;
      }
      const nextLayer=(a,b)=>landscape.eastQuay.bridgeLayer(onCreekBridge,x,z,a,b);
      const library=grounds?.library;
      const inLibrary = !atGate && library?.hasInteriorFloor(z,-x,libraryFloor);
      const previousLibraryFloor = libraryFloor;
      let nextLibraryFloor = libraryFloor;
      const valid=atGate?gateVisit.canWalk:(a,b)=>{
        const layer=nextLayer(a,b);
        const floor=library?library.interiorFloorAfterMove(libraryFloor,z,b,-a):"ground";
        if (layer===null || floor===null || !landscape.jiuzhang.canCross(x,z,a,b) || (library && !library.canWalk(b,-a,floor))) return false;
        const inside=library?.hasInteriorFloor(b,-a,floor);
        if (!inside && !landscape.canWalk(a,b,layer)) return false;
        if (inside || inLibrary) {
          const middleX=(z+b)/2,middleZ=-(x+a)/2;
          const middleFloor=library.interiorFloorAfterMove(libraryFloor,z,middleX,middleZ);
          if (middleFloor===null || !library.canWalk(middleX,middleZ,middleFloor)) return false;
        }
        nextLibraryFloor=floor;
        return true;
      };
      const squarePosition=(a,b)=>atGate && connection?connection.squarePos(a,b):[a,b];
      const [,oldV]=squarePosition(x,z);
      let nextX=x,nextZ=z,u=x,v=z,enterPlaza=false,leavePlaza=false;
      const vehicle = mobility.mounted;
      let contact;
      const rememberContact=(a,b)=>{contact=[a,b];};
      function tryStep(a,b,onBoundary) {
        if(!valid(a,b)) {
          onBoundary?.(a,b);
          return false;
        }
        if(mobility.conflicts(atGate,camera.position,a,b,floorHeight))return false;
        if(vehicle && !vehicleFootprint(vehicle,x,z,a,b,heading,0,onBoundary))return false;
        const [squareX,squareZ]=squarePosition(a,b);
        const eastBank=squareX> -83 && squareX< -60;
        const toPlaza=atGate && connection && (
          connection.westHandoff(squareX,squareZ,true) || (eastBank && oldV< -2.7 && squareZ>=-2.7)) &&
          landscape.canWalk(squareX,squareZ);
        const toNorth=!atGate && (connection.westHandoff(squareX,squareZ,false) ||
          (eastBank && oldV> -3.15 && squareZ<=-3.15));
        if(toNorth && gateVisit?.approachReady && !gateVisit.canWalk(...connection.fromSquare(squareX,squareZ)))return false;
        nextX=a; nextZ=b; u=squareX; v=squareZ; enterPlaza=toPlaza; leavePlaza=toNorth;
        return true;
      }
      if(!tryStep(x+dx,z+dz,forward || across ? rememberContact : undefined) && !vehicle && !tryStep(x+dx,z))tryStep(x,z+dz);
      if(nextX===x && nextZ===z) {
        if (contact) hitBoundary(x,z,...contact,Boolean(vehicle));
        return false;
      }
      if(enterPlaza && (!plazaBackdropReady || !plazaProgramsReady || !grounds?.readyAt(u,v))) {
        loadPlazaBackdrop(u,v,true);
        return false;
      }
      if(leavePlaza && !gateVisit?.approachReady) {
        loadNorthApproach(true);
        return false;
      }
      if(!atGate && !grounds.readyAt(nextX,nextZ)) {
        grounds.prioritize(nextX,nextZ);
        streamCampus(true);
        return false;
      }
      if (contact && !enterPlaza && !leavePlaza) hitBoundary(x,z,...contact,Boolean(vehicle));
      const p=camera.position;
      p.set(nextX,p.y,nextZ);
      if (forward || across) {
        actorTravel += Math.hypot(p.x-x,p.z-z) * (vehicle && forward < 0 ? -1 : 1);
        if (!vehicle) mobility.face(Math.atan2(p.x-x,z-p.z));
      }
      if(!atGate) {
        libraryFloor=nextLibraryFloor;onCreekBridge=nextLayer(p.x,p.z);aimBankShadows(p.x,p.z);
      }
      if(enterPlaza || leavePlaza) {
        const destination=enterPlaza?[u,v]:connection.fromSquare(u,v);
        p.set(destination[0],p.y+(enterPlaza?-connection.level:connection.level),destination[1]);
        const rotation = enterPlaza ? -connection.bearing : connection.bearing;
        yaw += rotation;
        if (vehicle) vehicle.heading += rotation;
        mobility.face(yaw,true);
        if(leavePlaza && !plazaBackdropReady)attachPlazaBackdrop();
        else plazaSeason(true);
        atGate=leavePlaza;photoPose=null;photoEyeLift=0;gateSpan=walkGateSpan;libraryFloor="ground";
        photoDeparture=null;
        viewport.toggleAttribute("data-on-foot",atGate);
        focusStop=atGate?"square-bridge":"river";
        updateLens();orient();readPlace(focusStop);
        beginView();
        renderer.shadowMap.needsUpdate=true;dirty=true;
        return true;
      }
      prepareAhead(p.x,p.z,p.x-x,p.z-z);
      if(atGate) {
        if(v> -144 && v< -101) updateLens();
        const moved=camera.position.x!==x || camera.position.z!==z;
        if(moved) {
          photoPose=null;
          exploreGate();
          if(photoDeparture) {
            photoDeparture.distance+=Math.hypot(p.x-x,p.z-z);
            const blend=T.MathUtils.smoothstep(photoDeparture.distance,0,6.6);
            photoEyeLift=photoDeparture.lift*(1-blend);
            roll=photoDeparture.roll*(1-blend);
            gateSpan=T.MathUtils.lerp(photoDeparture.span,walkGateSpan,blend);
            updateLens();
            if(blend===1)photoDeparture=null;
          }
          const next=gateStreet.region(p.x,p.z) || (campusReady && window.CampusNorthApproach.region(p.x,p.z)) ||
            (p.z> -20?"north-gate":"north-avenue");
          if(next!==focusStop) { focusStop=next;readPlace(next); }
        }
        return moved;
      }
      const besideStone = Math.hypot(camera.position.x + 39.8, camera.position.z - 0.7) < 9.3;
      const byClassrooms = camera.position.z > 46 && camera.position.x > landscape.quayPath(camera.position.z) - 1.1;
      const springPlace=creekSpring?window.CampusCreekBlossoms.region(p.x,p.z):null;
      const alongSouth=humanities.region(p.x,p.z) || shuttle.region(p.x,p.z) || springPlace || landscape.bio.region(p.x,p.z) ||
        xiling.region(p.x,p.z) || landscape.southApproach.region(p.x,p.z) || landscape.xinyuan.region(p.x,p.z) ||
        landscape.jiuzhang.region(p.x,p.z) || landscape.eastQuay.region(p.x,p.z) || window.CampusSouthWalk.region(p.x,p.z);
      const current = libraryLobby.region(p.z,-p.x,libraryFloor) || alongSouth || (byClassrooms ? "teaching" : camera.position.x < -71 ? "river" :
        camera.position.x > -37 ? "library" : besideStone ? "stone" : "square");
      if (focusStop !== current || libraryFloor!==previousLibraryFloor) {
        focusStop = current;
        readPlace(current);
      }
      return camera.position.x !== x || camera.position.z !== z;
    }

    function vehicleFootprint(vehicle,x,z,a,b,heading,padding=0,onBoundary) {
      const sin = Math.sin(heading), cos = Math.cos(heading);
      const length = vehicle.profile.halfLength+padding, width = vehicle.profile.halfWidth+padding;
      function open(dx,dz) {
        if (openForActor(a+dx,b+dz)) return true;
        onBoundary?.(a+dx,b+dz);
        return false;
      }
      if (vehicle.kind==="sedan") {
        const level = floorHeight(a,b);
        for (const [side,end] of carFootprint) {
          const dx = side*width*cos+end*length*sin, dz = side*width*sin-end*length*cos;
          if (!open(dx,dz)) return false;
          const ground = floorHeight(a+dx,b+dz);
          if (Math.abs(ground-level)>.25 || Math.abs(ground-floorHeight(x+dx,z+dz))>.132) return false;
        }
        return true;
      }
      for (const offset of [-length,length]) {
        const dx = sin * offset, dz = -cos * offset;
        if (!open(dx,dz) || Math.abs(floorHeight(a+dx,b+dz)-floorHeight(x+dx,z+dz)) > .13) return false;
      }
      return open(width*cos,width*sin) && open(-width*cos,-width*sin);
    }

    function clearRidePose(vehicle,x,z,heading) {
      return openForActor(x,z) && vehicleFootprint(vehicle,x,z,x,z,heading,.085) &&
        !mobility.conflicts(atGate,null,x,z,floorHeight,vehicle,heading);
    }

    function rememberRidePose(vehicle) {
      const {x,z} = camera.position, last = rideTrail.at(-1);
      if (last?.north === atGate && Math.hypot(x-last.x,z-last.z) < .43) return;
      if (!clearRidePose(vehicle,x,z,vehicle.heading)) return;
      rideTrail.push({x,z,heading:vehicle.heading,north:atGate});
      if (rideTrail.length > 12) rideTrail.shift();
    }

    function clearStepTo(x,z) {
      const p = camera.position;
      const steps = Math.max(1,Math.ceil(Math.hypot(x-p.x,z-p.z)/.14));
      let floor = floorHeight(p.x,p.z);
      for (let i=1;i<=steps;i++) {
        const a = T.MathUtils.lerp(p.x,x,i/steps), b = T.MathUtils.lerp(p.z,z,i/steps);
        const next = floorHeight(a,b);
        if (!openForActor(a,b) || Math.abs(next-floor) > .18) return false;
        floor = next;
      }
      return true;
    }

    function resetRideInput() {
      actorTravel = 0;
      sound.reset();
      boundary.hide();
      clearInput();
      orient();
      dirty = true;
    }

    function dismount(vehicle) {
      const p = camera.position;
      mobility.park(atGate,p);
      rideTrail.length = 0;
      let exit;
      const car = vehicle.kind==="sedan";
      for (const side of car ? [6,2,5,3,7,1,4,0] : [2,6,3,5,4,1,7,0]) {
        const angle = vehicle.heading + side*Math.PI/4;
        const clearance = car ? (side%4===0 ? 1.63 : .97) : .53;
        const x = p.x + clearance*Math.sin(angle), z = p.z - clearance*Math.cos(angle);
        if (clearStepTo(x,z) && !mobility.conflicts(atGate,car?null:p,x,z,floorHeight)) { exit=[x,z]; break; }
      }
      if (exit) p.set(exit[0],eyeHeight(...exit),exit[1]);
      mobility.face(vehicle.heading,true);
      resetRideInput();
      sound.board(vehicle.kind,false);
      if (!exit) (visitStop ?? jump)(focusStop);
    }

    function recoveryPose(vehicle) {
      const p = camera.position;
      for (let i=rideTrail.length-1;i>=0;i--) {
        const pose = rideTrail[i], distance = Math.hypot(pose.x-p.x,pose.z-p.z);
        if (pose.north === atGate && distance > .40 && distance < 2.5 && clearStepTo(pose.x,pose.z) &&
            clearRidePose(vehicle,pose.x,pose.z,pose.heading)) return pose;
      }
      // A bike can be mounted already very close to a post, before it has any trail.
      for (const radius of [.62,1.06,1.57,2.05]) {
        for (const offset of [4,3,5,2,6,1,7,0]) {
          const direction = vehicle.heading + offset*Math.PI/4;
          const x = p.x+radius*Math.sin(direction), z = p.z-radius*Math.cos(direction);
          if (!clearStepTo(x,z)) continue;
          for (const heading of [vehicle.heading,direction]) {
            if (clearRidePose(vehicle,x,z,heading)) return {x,z,heading};
          }
        }
      }
    }

    function recoverVehicle() {
      const vehicle = mobility.mounted;
      if (!active || !vehicle || window.CampusLoading.active) return;
      const pose = recoveryPose(vehicle), p = camera.position;
      if (!pose) {
        dismount(vehicle);
        mobility.notify("已下车，可步行离开");
        return;
      }
      yaw += pose.heading-vehicle.heading;
      vehicle.heading = pose.heading;
      vehicle.speed = vehicle.steer = 0;
      vehicle.blocked = false;
      p.set(pose.x,eyeHeight(pose.x,pose.z),pose.z);
      rideTrail.length = 0;
      rememberRidePose(vehicle);
      mobility.face(vehicle.heading,true);
      mobility.notify("已退回可通行处");
      resetRideInput();
      sound.recover();
    }

    const perspectiveKey = "campus-walk-perspective";
    function changePerspective() {
      return mobility.togglePerspective(root=>{
        const world = currentScene();
        return window.CampusWalkScenery.prepareActor(renderer,world,camera,root,()=>active && world===currentScene());
      },()=>{dirty=true;});
    }

    async function togglePerspective() {
      if (!active || window.CampusLoading.active || !await changePerspective()) return;
      try { localStorage.setItem(perspectiveKey, mobility.third ? "third" : "first"); } catch {}
    }

    function preparePerspective(stage) {
      try { if (localStorage.getItem(perspectiveKey) === "first") return; } catch {}
      stage();
      return changePerspective();
    }

    function prepareVehicle(kind) {
      const world = currentScene();
      return mobility.prepareVisual(kind,root=>window.CampusWalkScenery.prepareActor(
        renderer,world,camera,root,()=>active && world===currentScene()),()=>requestRender(false));
    }

    async function toggleVehicle() {
      if (!active || window.CampusLoading.active || mounting) return;
      const p = camera.position, vehicle = mobility.mounted;
      if (vehicle) {
        sound.unlock();
        dismount(vehicle);
        return;
      }
      const nearby = mobility.nearest(atGate,p,floorHeight,openForActor);
      if (!nearby) return;
      sound.unlock();
      if (!mobility.hasVisual(nearby.kind)) {
        const world = currentScene();
        mounting = true;
        const dismiss = mobility.notify("正在准备"+nearby.profile.name);
        try { await prepareVehicle(nearby.kind); }
        catch (error) { console.warn("车辆模型未能加载",error); }
        finally { mounting = false; dismiss(); }
        if (!active || window.CampusLoading.active || world!==currentScene() || document.querySelector("dialog[open]") ||
            mobility.nearest(atGate,p,floorHeight,openForActor)!==nearby) return;
      }
      mobility.mount(nearby);
      yaw = nearby.heading;
      pitch = roll = 0;
      photoPose = photoDeparture = null;
      photoEyeLift = 0;
      gateSpan = walkGateSpan;
      p.set(nearby.x,eyeHeight(nearby.x,nearby.z),nearby.z);
      rideTrail.length = 0;
      rememberRidePose(nearby);
      if(atGate)exploreGate();
      updateLens();
      resetRideInput();
      sound.board(nearby.kind,true);
    }

    function steerVehicle(vehicle, turn, dt) {
      const car = vehicle.kind==="sedan";
      const speed = vehicle.speed;
      const rotation = car ? Math.tan(vehicle.steer)*speed*dt/(2*vehicle.profile.axle) :
        turn*dt*(1.87-.66*Math.min(1,Math.abs(speed)/4));
      if (Math.abs(rotation)<.00005) return false;
      const p = camera.position;
      const heading = vehicle.heading+rotation;
      if (!vehicleFootprint(vehicle,p.x,p.z,p.x,p.z,heading,0,(a,b)=>hitBoundary(p.x,p.z,a,b,true)) ||
          (car && mobility.conflicts(atGate,p,p.x,p.z,floorHeight,vehicle,heading))) return false;
      vehicle.heading = heading;
      yaw += rotation;
      return true;
    }

    function drive(vehicle, input, turn, dt, boost=false) {
      const {profile} = vehicle;
      const before = vehicle.speed, previousSteer = vehicle.steer, wasBlocked = vehicle.blocked;
      const wasBraking = vehicle.braking;
      const max = boost && profile.boost ? profile.boost : profile.max;
      const acceleration = profile.acceleration*(boost && profile.boost ? 1.48 : 1);
      vehicle.braking = input<0 && before>.035;
      if (vehicle.braking && !wasBraking) sound.brake(before);
      if (input < 0 && before <= 0) {
        vehicle.reverseHold += dt;
        if (vehicle.reverseHold>=.22) vehicle.speed = Math.max(-profile.reverse,before-2.2*dt);
      } else {
        vehicle.reverseHold = 0;
        if (input > 0) vehicle.speed = before<0 ? Math.min(0,before+7.7*dt) :
          before>max ? Math.max(max,before-3.5*dt) : Math.min(max,before+acceleration*dt);
        else if (input < 0) vehicle.speed = Math.max(0,before-profile.brake*dt);
        else vehicle.speed = Math.sign(before)*Math.max(0,Math.abs(before)-profile.coast*dt);
      }
      if (input >= 0) vehicle.reverseBlocked = 0;
      const lock = vehicle.kind==="sedan" ? .54/(1+Math.abs(vehicle.speed)*.16) : .44;
      vehicle.steer = T.MathUtils.lerp(previousSteer,lock*turn,1-Math.exp(-13*dt));
      if (Math.abs(vehicle.steer)<.006) vehicle.steer=0;
      const turning = steerVehicle(vehicle,turn,dt);
      const distance = (vehicle.speed+before)*.5*dt;
      const steps = Math.ceil(Math.abs(distance)/.14);
      let moved = false;
      for (let i=0;i<steps;i++) {
        if (move(Math.sign(distance),0,Math.abs(distance)/steps,0,vehicle.heading)) {
          vehicle.blocked = false;
          vehicle.reverseBlocked = 0;
          moved = true;
          continue;
        }
        vehicle.speed = 0;
        if (!(loadingPanel.dataset.blocking === "true" && loadingRetry.hidden)) {
          if (!vehicle.blocked) sound.contact(false,vehicle.kind,Math.abs(before));
          vehicle.blocked = true;
          if (input < 0 && distance < 0) vehicle.reverseBlocked += dt;
        }
        break;
      }
      if (moved) rememberRidePose(vehicle);
      if (vehicle.reverseBlocked >= .31) {
        recoverVehicle();
        return true;
      }
      return turning || vehicle.speed!==before || vehicle.steer!==previousSteer ||
        vehicle.blocked!==wasBlocked || vehicle.braking!==wasBraking;
    }

    function clearInput() {
      keyDown.clear();
      held.clear();
      resetJoystick();
      motion.set(0, 0);
      if (mobility.mounted) {
        mobility.mounted.speed = mobility.mounted.reverseHold = mobility.mounted.reverseBlocked = 0;
        mobility.mounted.braking = false;
        dirty = true;
      }
      drag = null;
      for (const button of movementButtons) button.classList.remove("is-held");
    }

    function openCheats() {
      if (!active || window.CampusLoading.active || document.querySelector("dialog[open]")) return;
      sound.unlock();
      clearInput();
      cheats.open();
    }

    function landingSite(kind) {
      const vehicle = {kind,profile:profiles[kind]};
      const {x,z} = camera.position, floor = floorHeight(x,z);
      let skyIsClear;
      for (const range of [4.2,5.8,3.2,7.4]) {
        for (const turn of [0,.41,-.41,.78,-.78,1.28,-1.28,Math.PI]) {
          const ray = yaw+turn;
          const px = x+Math.sin(ray)*range, pz = z-Math.cos(ray)*range;
          if (waitsForEntranceGround(px,pz) || (!atGate && !grounds.readyAt(px,pz))) continue;
          const height = floorHeight(px,pz);
          if (Math.abs(height-floor)>.53 || !clearStepTo(px,pz)) continue;
          for (const angle of [0,Math.PI/2,-Math.PI/2,Math.PI]) {
            const heading = yaw+angle;
            if (!clearRidePose(vehicle,px,pz,heading)) continue;
            const rollout = kind==="sedan" ? [1.14,2.35] : [1.2];
            if (!rollout.every(step=>clearRidePose(vehicle,px+Math.sin(heading)*step,pz-Math.cos(heading)*step,heading))) continue;
            skyIsClear ??= window.CampusWalkAirdrop.skyProbe(currentScene());
            if (skyIsClear(px,pz,height,heading,vehicle.profile)) return {x:px,z:pz,heading,north:atGate};
          }
        }
      }
    }

    async function summonVehicle(kind,current) {
      if (!active || window.CampusLoading.active) return "路段就绪后可以空投。";
      if (mobility.drops.active) return "上一辆车正在落地。";
      const site = landingSite(kind);
      if (!site) return "附近没有空投落点。走到开阔处再试。";
      try { await prepareVehicle(kind); }
      catch (error) {
        console.warn("空投车辆模型未能加载",error);
        return "车辆模型加载失败，可以重新输入重试。";
      }
      if (!current() || !active || window.CampusLoading.active) return "路段就绪后可以空投。";
      yaw = Math.atan2(site.x-camera.position.x,camera.position.z-site.z);
      pitch = .13;
      roll = 0;
      watchDrop = !reducedMotion.matches;
      if (atGate) exploreGate();
      orient();
      mobility.launch(kind,site,currentScene(),floorHeight(site.x,site.z),performance.now());
      sound.drop();
      mobility.notify(profiles[kind].name+"正在空投");
      dirty = true;
    }

    function playDropLanding(vehicle) {
      if (vehicle.north===atGate) sound.land(vehicle.kind);
    }

    function isUsableKey(event) {
      const target = event.target;
      return active && !event.defaultPrevented && !window.CampusLoading.active && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !target.closest?.("input, textarea, select, [contenteditable], dialog, .landmark-tray, .tool-options") &&
        !document.querySelector("dialog[open]");
    }

    window.addEventListener("keydown", (event) => {
      if (!isUsableKey(event)) return;
      if (event.code === "KeyV" || event.code === "KeyE" || event.code === "KeyC") {
        event.preventDefault();
        if (!event.repeat) {
          if (event.code==="KeyC") openCheats();
          else if (event.code==="KeyV") togglePerspective();
          else toggleVehicle();
        }
        return;
      }
      if (!keys.has(event.code)) return;
      event.preventDefault();
      if (!event.repeat) sound.unlock();
      keyDown.add(event.code);
    });
    document.getElementById("walk-cheats").addEventListener("click",openCheats);
    document.getElementById("walk-perspective").addEventListener("click",togglePerspective);
    document.getElementById("walk-bike").addEventListener("click",toggleVehicle);
    document.getElementById("walk-bike-recover").addEventListener("click",recoverVehicle);
    document.getElementById("walk-sprint").addEventListener("click",()=>{
      sound.unlock();
      mobility.setSprint(!mobility.sprinting);
      dirty = true;
    });
    window.addEventListener("keyup", (event) => keyDown.delete(event.code));
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearInput();
    });
    canvas.addEventListener("pointerdown", (event) => {
      if (!active || drag || event.button !== 0) return;
      drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, rotated: rotated() };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      const gain = event.pointerType === "touch" ? 0.0066 : 0.0049;
      const turned = rotated();
      const dx = turned === drag.rotated ? event.clientX - drag.x : 0;
      const dy = turned === drag.rotated ? event.clientY - drag.y : 0;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.rotated = turned;
      if (!dx && !dy) return;
      if(atGate)exploreGate();
      yaw += (turned ? dy : dx) * gain;
      pitch = T.MathUtils.clamp(pitch - (turned ? -dx : dy) * gain, -1.25, 1.29);
      orient();
      dirty = true;
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(name, (event) => {
        if (drag?.pointer === event.pointerId) drag = null;
      });
    }

    const vectors = { forward: [1, 0], back: [-1, 0], left: [0, -1], right: [0, 1] };
    function resetJoystick() {
      if (stickPointer === null) return;
      const pointer = stickPointer;
      stickPointer = null;
      stick.set(0, 0);
      joystick.classList.remove("is-held");
      joystick.style.removeProperty("--stick-x");
      joystick.style.removeProperty("--stick-y");
      if (joystick.hasPointerCapture(pointer)) joystick.releasePointerCapture(pointer);
    }

    function positionJoystick(event) {
      const box = joystick.getBoundingClientRect();
      const radius = joystick.clientWidth * .32;
      if (!radius) {
        resetJoystick();
        return;
      }
      const dx = (event.clientX - (box.left + box.width / 2)) / radius;
      const dy = (event.clientY - (box.top + box.height / 2)) / radius;
      const turned = rotated();
      const x = turned ? dy : dx;
      const y = turned ? -dx : dy;
      const length = Math.hypot(x, y);
      const cap = Math.max(1, length);
      joystick.style.setProperty("--stick-x", `${x / cap * radius}px`);
      joystick.style.setProperty("--stick-y", `${y / cap * radius}px`);
      const power = T.MathUtils.clamp((length - .14) / .86, 0, 1);
      stick.set(x, -y).setLength(power);
    }

    joystick.addEventListener("pointerdown", (event) => {
      if (!active || window.CampusLoading.active || stickPointer !== null || event.button !== 0) return;
      event.preventDefault();
      stickPointer = event.pointerId;
      joystick.setPointerCapture(stickPointer);
      joystick.classList.add("is-held");
      positionJoystick(event);
    });
    joystick.addEventListener("pointermove", (event) => {
      if (event.pointerId === stickPointer) positionJoystick(event);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      joystick.addEventListener(type, (event) => {
        if (event.pointerId !== stickPointer) return;
        if (type === "pointerup") sound.unlock();
        resetJoystick();
      });
    }
    touchMode.addEventListener("click", () => {
      clearInput();
      const buttons = viewport.dataset.touchMove !== "buttons";
      viewport.dataset.touchMove = buttons ? "buttons" : "joystick";
      touchMode.setAttribute("aria-pressed", String(buttons));
      try { localStorage.setItem(touchModeKey, viewport.dataset.touchMove); } catch {}
    });

    function tapMove(key, step) {
      const vehicle = mobility.mounted;
      if (!vehicle) {
        const before = actorTravel;
        move(...vectors[key],step * (mobility.sprinting ? 1.44 : 1));
        sound.step(actorTravel-before,mobility.sprinting);
      } else if (key === "back") {
        if (Math.abs(vehicle.speed)>.08) {
          sound.brake(vehicle.speed);
          vehicle.speed=0;
        }
        else {
          vehicle.reverseHold=.22;
          drive(vehicle,-1,0,.25);
        }
      }
      else if (key === "forward") drive(vehicle,1,0,.12,mobility.sprinting);
      else if (vehicle.kind==="sedan") drive(vehicle,0,vectors[key][1],.04);
      else steerVehicle(vehicle,vectors[key][1],.04);
      dirty = true;
    }
    for (const button of movementButtons) {
      const key = button.dataset.walkMove;
      button.addEventListener("pointerdown", (event) => {
        if (!active || event.button !== 0) return;
        if (event.pointerType==="mouse") sound.unlock();
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        held.set(event.pointerId, { key, since: performance.now(), walking: false });
        button.classList.add("is-held");
      });
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        button.addEventListener(type, (event) => {
          const hold = held.get(event.pointerId);
          if (hold && type === "pointerup") {
            sound.unlock();
            if (!hold.walking) tapMove(key,.46);
          }
          held.delete(event.pointerId);
          button.classList.remove("is-held");
        });
      }
      button.addEventListener("click", (event) => {
        // Keyboard and assistive clicks have no pointer. A Chrome touch tap can also report detail=0.
        if (active && event.detail===0 && !event.pointerType && !event.sourceCapabilities?.firesTouchEvents) {
          sound.unlock();
          tapMove(key,.52);
        }
      });
    }
    const selectStop = visitStop ?? jump;
    for (const menu of [southSelect, stationSelect]) {
      menu.addEventListener("change", () => {
        const stop = menu.value;
        menu.blur();
        selectStop(stop);
      });
    }
    function entranceDetailIdle() {
      return !active || (!window.CampusLoading.active && !drag && !keyDown.size && !held.size && stickPointer === null);
    }

    function tick(time) {
      const interactive=!window.CampusLoading.active;
      if(interactive && interactiveSince===Infinity)interactiveSince=time;
      if(interactive && !mapLoad && connection) {
        const {x,z}=camera.position;
        if(atGate && needsPlazaBackdrop(x,z))loadPlazaBackdrop(-67,0,false);
        else if(!atGate && !gateVisit?.approachReady && connection.westHandoff(x-8,z,false))loadNorthApproach(false);
      }
      if(interactive && time-interactiveSince>450) {
        const entrance=atGate && camera.position.z> -25;
        // Looking around the entrance only changes the camera. Walking toward the loading line prefetches the route.
        if(!entrance || entranceDetailIdle()) {
          if(entrance && focusStop==="north-gate-walk-in" && !gateVisit.approachReady && !mapLoad)
            loadNorthApproach(false);
          if(entrance && !gateRefining) {
            gateRefining=true;
            northGate.refineMaterials(entranceDetailIdle).then(()=>requestRender(false),()=>{});
          }
          reflections.nearby(atGate?gateVisit.scene:scene,camera.position.x,camera.position.z,atGate);
        }
      }
      if (interactive && time-interactiveSince>670 && !mapLoad && entranceDetailIdle()) {
        mobility.prepareNearby(atGate,camera.position,prepareVehicle);
      }
      const elapsed = previousTime == null ? 0 : (time - previousTime) / 1000;
      const dt = Math.min(.24,elapsed);
      const beltTime = Math.min(2,elapsed);
      previousTime = time;
      const has = (...codes) => codes.some((code) => keyDown.has(code));
      const heldDirections = new Set();
      for (const hold of held.values()) {
        // A short tap takes one step on release. Start continuous travel only after the hold threshold.
        if (time - hold.since >= 160) {
          hold.walking = true;
          heldDirections.add(hold.key);
        }
      }
      const forward = T.MathUtils.clamp(stick.y + Number(has("KeyW", "ArrowUp") || heldDirections.has("forward")) -
        Number(has("KeyS", "ArrowDown") || heldDirections.has("back")), -1, 1);
      const across = T.MathUtils.clamp(stick.x + Number(has("KeyD") || heldDirections.has("right")) -
        Number(has("KeyA") || heldDirections.has("left")), -1, 1);
      const turn = Number(has("ArrowRight")) - Number(has("ArrowLeft"));
      const vehicle = mobility.mounted;
      const speedUp = mobility.sprinting || has("ShiftLeft", "ShiftRight");
      const running = !vehicle && speedUp;
      const boosting = Boolean(vehicle?.profile.boost && speedUp && forward>0);
      const factor = 1 - Math.exp(-13 * dt);
      let byEntrance=0;
      if(atGate){
        const {x,z}=camera.position, smooth=T.MathUtils.smoothstep;
        const roadside=1-smooth(Math.abs(x-window.CampusNorthApproachGround.streetCenter(z)),12.8,17);
        byEntrance=Math.max(smooth(z,-56,-30),smooth(z,-94,-82)*roadside);
      }
      // The gate model uses 1.86 metres per world unit, including the visitor's eye height.
      const speed = running ? 2.6 : T.MathUtils.lerp(1.62,.84,byEntrance);
      wish.set(across, forward);
      if (wish.lengthSq() > 1) wish.normalize();
      if (!vehicle) motion.lerp(wish.multiplyScalar(speed), factor);
      let carried = false;
      const ridingFloor = libraryFloor;
      const ride = libraryLobby?.escalators.rides[ridingFloor];
      if (!vehicle && ride && !reducedMotion.matches) {
        const beltSpeed = ride.direction*libraryLobby.escalators.speed;
        const steps = Math.ceil(beltTime*Math.abs(beltSpeed)/.24);
        // Catch up after a slow frame in short moves, so the landing still stops the ride.
        for (let i=0;i<steps && libraryFloor===ridingFloor;i++) {
          if (!move(0,0,beltTime/steps,beltSpeed)) break;
          carried=true;
        }
      }
      let walking=false;
      const beforeX=camera.position.x,beforeZ=camera.position.z,startedAtGate=atGate;
      if (vehicle) {
        if (drive(vehicle,forward,T.MathUtils.clamp(turn+across,-1,1),dt,boosting)) {
          orient();
          dirty = true;
        }
        if (actorTravel) dirty = true;
      } else if(motion.lengthSq()>.0008){
        // Catch up part of a slow frame without skipping a collision or a scene boundary.
        const steps=Math.ceil(dt/.08);
        for(let i=0;i<steps && move(motion.y,motion.x,dt/steps);i++)walking=true;
      }
      if (walking) {
        const travel=startedAtGate===atGate?Math.hypot(camera.position.x-beforeX,camera.position.z-beforeZ):0;
        stride+=T.MathUtils.lerp(dt*7.6,travel*1.86*2*Math.PI/.79,byEntrance);
        sound.step(travel,running);
      }
      sound.drive(interactive?mobility.mounted:null,forward,boosting);
      const bob = !reducedMotion.matches && !mobility.third && walking ? T.MathUtils.lerp(.018,.012,byEntrance)*Math.sin(stride) : 0;
      const elevation = eyeHeight(camera.position.x, camera.position.z) + bob;
      const rise = Math.abs(camera.position.y - elevation) > 0.002;
      if (rise) camera.position.y = T.MathUtils.lerp(camera.position.y, elevation, reducedMotion.matches ? 1 : factor);
      if (turn && !vehicle) {
        yaw += turn * dt * 1.38;
        if(atGate)exploreGate();
      }
      if (walking || carried || rise || turn) {
        orient();
        dirty = true;
      }
      const creekInView = camera.position.x < -70 || Math.sin(yaw) < 0.15;
      const animateWater=!camera.userData.softwareWalk && !reducedMotion.matches;
      const animateCreek = !atGate && creekInView && animateWater;
      const animateLake=atGate && animateWater && (focusStop.startsWith("wensi-") ||
        ["creek-avenue","avenue-crossing","training-bank","gym-front","sports-quay","square-bridge"].includes(focusStop));
      const animateEscalator=!atGate && !reducedMotion.matches && Math.abs(camera.position.z)<9.8 &&
        camera.position.x> -9.2 && camera.position.x<4;
      if (animateEscalator) escalatorTravel+=beltTime*libraryLobby.escalators.speed;
      if (boundary.update(time)) dirty = true;
      let airdropTarget;
      const falling = mobility.drops.active;
      if (mobility.drops.advance(time,playDropLanding)) {
        dirty = true;
        if (drag || forward || across || turn || falling.north!==atGate) watchDrop = false;
        if (watchDrop) {
          const p = camera.position;
          const distance = Math.hypot(falling.x-p.x,falling.z-p.z);
          const height = floorHeight(falling.x,falling.z)+falling.dropHeight+.43;
          const targetPitch = T.MathUtils.clamp(Math.atan2(height-p.y,distance),-.26,.96);
          pitch += (targetPitch-pitch)*factor;
          if (mobility.third) airdropTarget=dropFocus.set(falling.x,height,falling.z);
          orient();
        }
        if (!mobility.drops.active) {
          watchDrop = false;
          if (falling.north===atGate) mobility.notify(falling.profile.name+"已落地，靠近即可上车");
        }
      }
      if (dirty || mobility.settling || ((animateCreek || animateLake || animateEscalator) && time - lastFrame >= 90)) {
        if(atGate) { gateVisit.followSun(renderer,camera);gateVisit.updateWater(time/1000); }
        else {
          const {smoothWalk,softwareWalk}=camera.userData;
          grounds.updateDetail(camera.position.x,camera.position.z,smoothWalk,softwareWalk);
          if (animateEscalator) grounds.library?.animateEscalators(escalatorTravel);
          grounds.animate(time / 1000);
        }
        const current = currentScene();
        const view = mobility.draw(current,atGate,camera.position,yaw,pitch,floorHeight,openForActor,
          actorTravel,running,dt,airdropTarget);
        actorTravel = 0;
        mobility.display(mobility.nearest(atGate,camera.position,floorHeight,openForActor),running,boosting);
        renderer.render(current, view);
        if(placePending) {
          readPlace(focusStop);
          placePending=false;
        }
        lastFrame = time;
        dirty = false;
      }
    }

    function updateLens(x=camera.position.x,z=camera.position.z) {
      const plazaFov=camera.aspect<.78?68:56;
      const gateFov=T.MathUtils.radToDeg(2*Math.atan(Math.min(.85,gateSpan/camera.aspect)));
      const fov=atGate?(connection?T.MathUtils.lerp(gateFov,plazaFov,T.MathUtils.smoothstep(connection.squarePos(x,z)[1],-144,-103)):gateFov):plazaFov;
      if(camera.fov!==fov) camera.fov=fov;
      camera.updateProjectionMatrix();
    }

    function photoDistance() {
      const span=Math.tan(T.MathUtils.degToRad(camera.fov/2))*camera.aspect;
      const pullback=camera.aspect<.64
        ? T.MathUtils.lerp(1.1,5.3,T.MathUtils.smoothstep(camera.aspect,.46,.64))
        : 12;
      return photoPose.z+Math.min(pullback,12*Math.max(0,gateSpan/span-1));
    }

    function size(width, height) {
      camera.aspect = width / height;
      updateLens();
      updateRenderBudget();
      if(atGate && photoPose && !mobility.third) camera.position.z=photoDistance();
      dirty = true;
    }

    function setActive(next) {
      active = next;
      sound.setActive(next);
      updateRenderBudget();
      if(!next) {
        cancelPending();
        boundary.hide();
        mobility.park(atGate,camera.position);
        mobility.hide();
      }
      previousTime = null;
      dirty = true;
      clearInput();
    }

    return { tick, size, jump, setActive, gateReady, loadCampus, prepareStop, preparePerspective, cancelPending,
      async createRainFlight(mode,stage) {
        const gate=gateScene();
        await Promise.all([northGate.refineMaterials(),reflections.prepareNingju(gate.scene)]);
        if(!plazaBackdropReady) {
          await prepareGround(-67,0,false,()=>true,stage);
          attachPlazaBackdrop();
        }
        return window.CampusRainFlight.create(renderer,gate,camera,softwareRenderer,mode);
      },
      prepareDrawing:current=>window.CampusWalkScenery.preparePrograms(renderer,currentScene(),camera,current,false,[boundary.mesh]),
      get stop() { return focusStop; }, get atNorthGate() { return atGate; } };
  }

  window.CampusWalk = {create,needsCampus,hasStop:id=>Boolean(getStop(id)),stopName:id=>getStop(id)?.place};
})();
