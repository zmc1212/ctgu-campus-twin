(() => {
  const T = window.THREE;
  const northGate = window.CampusNorthGate;
  const gateStreet=window.CampusNorthGateStreet;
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
    const keyDown = new Set();
    const held = new Map();
    const vector = new T.Vector3();
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = new T.Vector2();
    const eye = 1.66 / 1.86;
    let active = false;
    let previousTime;
    let lastFrame = 0;
    let yaw = 0;
    let pitch = 0;
    let roll = 0;
    let stride = 0;
    let drag = null;
    let focusStop = "square", placePending = false;
    let gateVisit, atGate=false, photoPose, photoEyeLift=0, gateSpan=walkGateSpan, onCreekBridge=false;
    let photoDeparture;
    let creekSpring=false,plazaBackdropReady=false,plazaProgramsReady=false;
    let firstFrameAt=Infinity,mapLoad;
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

    function eyeHeight(x, z) {
      if (atGate) return northGate.walkHeight(x,z)+eye+photoEyeLift;
      const stairs = grounds.library?.walkHeight(z,-x,libraryFloor)??0;
      return (stairs > 0 ? stairs : landscape.walkHeight(x,z,onCreekBridge)) + eye;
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
      const {x,z}=camera.position;
      // Circling the inscription brings the inner avenue into view before the visitor faces down it.
      if(!gateVisit.approachReady && !mapLoad && !alongShopfront(x,z) && Math.abs(x)<17 && z<21 && z>gateLoadingLine)
        loadNorthApproach(false);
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
      firstFrameAt=Infinity;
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
      else if(needsPlazaBackdrop(x+dx*9/length,z+dz*9/length))loadPlazaBackdrop(-67,0,false);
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
      motion.set(0, 0);
      stride = 0;
      orient();
      placePending = true;
      beginView();
      dirty = true;
    }

    function move(forward, across, distance, beltSpeed=0) {
      const x = camera.position.x;
      const z = camera.position.z;
      const dx = (Math.sin(yaw) * forward + Math.cos(yaw) * across) * distance;
      // Library-local X becomes campus Z after rotating the building.
      const dz = (-Math.cos(yaw) * forward + Math.sin(yaw) * across + beltSpeed) * distance;
      // Keep a stretch of the rendered entrance road in view while the next section loads.
      if(atGate && !gateVisit.approachReady && z+dz< -18 && window.CampusNorthApproachGround.entryWalk.surface(x+dx,z+dz)===null) {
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
      function tryStep(a,b) {
        if(!valid(a,b))return false;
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
      if(!tryStep(x+dx,z+dz) && !tryStep(x+dx,z))tryStep(x,z+dz);
      if(nextX===x && nextZ===z) return false;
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
      const p=camera.position;
      p.set(nextX,p.y,nextZ);
      if(!atGate) {
        libraryFloor=nextLibraryFloor;onCreekBridge=nextLayer(p.x,p.z);aimBankShadows(p.x,p.z);
      }
      if(enterPlaza || leavePlaza) {
        const destination=enterPlaza?[u,v]:connection.fromSquare(u,v);
        p.set(destination[0],p.y+(enterPlaza?-connection.level:connection.level),destination[1]);
        yaw+=enterPlaza?-connection.bearing:connection.bearing;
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

    function clearInput() {
      keyDown.clear();
      held.clear();
      motion.set(0, 0);
      drag = null;
      for (const button of movementButtons) button.classList.remove("is-held");
    }

    function isUsableKey(event) {
      const target = event.target;
      return active && !event.defaultPrevented && !window.CampusLoading.active && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !target.closest?.("input, textarea, select, [contenteditable], dialog, .landmark-tray, .tool-options") &&
        !document.querySelector("dialog[open]");
    }

    window.addEventListener("keydown", (event) => {
      if (!isUsableKey(event) || !keys.has(event.code)) return;
      event.preventDefault();
      keyDown.add(event.code);
    });
    window.addEventListener("keyup", (event) => keyDown.delete(event.code));
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) clearInput();
    });
    canvas.addEventListener("pointerdown", (event) => {
      if (!active || drag || event.button !== 0) return;
      drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      if(atGate && (event.clientX!==drag.x || event.clientY!==drag.y))exploreGate();
      const gain = event.pointerType === "touch" ? 0.0066 : 0.0049;
      yaw += (event.clientX - drag.x) * gain;
      pitch = T.MathUtils.clamp(pitch - (event.clientY - drag.y) * gain, -1.25, 1.29);
      drag.x = event.clientX;
      drag.y = event.clientY;
      orient();
      dirty = true;
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(name, (event) => {
        if (drag?.pointer === event.pointerId) drag = null;
      });
    }

    const vectors = { forward: [1, 0], back: [-1, 0], left: [0, -1], right: [0, 1] };
    for (const button of movementButtons) {
      const key = button.dataset.walkMove;
      button.addEventListener("pointerdown", (event) => {
        if (!active || event.button !== 0) return;
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        held.set(event.pointerId, { key, since: performance.now(), walking: false });
        button.classList.add("is-held");
      });
      for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
        button.addEventListener(type, (event) => {
          const hold = held.get(event.pointerId);
          if (hold && type === "pointerup" && !hold.walking) {
            move(...vectors[key], 0.46);
            dirty = true;
          }
          held.delete(event.pointerId);
          button.classList.remove("is-held");
        });
      }
      button.addEventListener("click", (event) => {
        // Keyboard and assistive clicks have no pointer. A Chrome touch tap can also report detail=0.
        if (active && event.detail===0 && !event.pointerType && !event.sourceCapabilities?.firesTouchEvents) {
          move(...vectors[key], 0.52);
          dirty = true;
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
    function tick(time) {
      if(firstFrameAt!==Infinity && !mapLoad && connection) {
        const {x,z}=camera.position;
        if(atGate && needsPlazaBackdrop(x,z))loadPlazaBackdrop(-67,0,false);
        else if(!atGate && !gateVisit?.approachReady && connection.westHandoff(x-8,z,false))loadNorthApproach(false);
      }
      if(time-firstFrameAt>450) {
        if(atGate && focusStop==="north-gate-walk-in" && !gateVisit.approachReady && !mapLoad)
          loadNorthApproach(false);
        if(atGate && camera.position.z> -25 && !gateRefining) {
          gateRefining=true;
          northGate.refineMaterials().then(()=>requestRender(false),()=>{});
        }
        reflections.nearby(atGate?gateVisit.scene:scene,camera.position.x,camera.position.z,atGate);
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
      const forward = Number(has("KeyW", "ArrowUp") || heldDirections.has("forward")) - Number(has("KeyS", "ArrowDown") || heldDirections.has("back"));
      const across = Number(has("KeyD") || heldDirections.has("right")) - Number(has("KeyA") || heldDirections.has("left"));
      const turn = Number(has("ArrowRight")) - Number(has("ArrowLeft"));
      const factor = 1 - Math.exp(-13 * dt);
      let byEntrance=0;
      if(atGate){
        const {x,z}=camera.position, smooth=T.MathUtils.smoothstep;
        const roadside=1-smooth(Math.abs(x-window.CampusNorthApproachGround.streetCenter(z)),12.8,17);
        byEntrance=Math.max(smooth(z,-56,-30),smooth(z,-94,-82)*roadside);
      }
      // The gate model uses 1.86 metres per world unit, including the visitor's eye height.
      const speed = has("ShiftLeft", "ShiftRight") ? 2.6 : T.MathUtils.lerp(1.62,.84,byEntrance);
      const wish = new T.Vector2(across, forward);
      if (wish.lengthSq() > 1) wish.normalize();
      motion.lerp(wish.multiplyScalar(speed), factor);
      let carried = false;
      const ridingFloor = libraryFloor;
      const ride = libraryLobby?.escalators.rides[ridingFloor];
      if (ride && !reducedMotion.matches) {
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
      if(motion.lengthSq()>.0008){
        // Catch up part of a slow frame without skipping a collision or a scene boundary.
        const steps=Math.ceil(dt/.08);
        for(let i=0;i<steps && move(motion.y,motion.x,dt/steps);i++)walking=true;
      }
      if (walking) {
        const travel=startedAtGate===atGate?Math.hypot(camera.position.x-beforeX,camera.position.z-beforeZ):0;
        stride+=T.MathUtils.lerp(dt*7.6,travel*1.86*2*Math.PI/.79,byEntrance);
      }
      const bob = !reducedMotion.matches && walking ? T.MathUtils.lerp(.018,.012,byEntrance)*Math.sin(stride) : 0;
      const elevation = eyeHeight(camera.position.x, camera.position.z) + bob;
      const rise = Math.abs(camera.position.y - elevation) > 0.002;
      if (rise) camera.position.y = T.MathUtils.lerp(camera.position.y, elevation, reducedMotion.matches ? 1 : factor);
      if (turn) {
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
      if (dirty || ((animateCreek || animateLake || animateEscalator) && time - lastFrame >= 90)) {
        if(atGate) { gateVisit.followSun(renderer,camera);gateVisit.updateWater(time/1000); }
        else {
          const {smoothWalk,softwareWalk}=camera.userData;
          grounds.updateDetail(camera.position.x,camera.position.z,smoothWalk,softwareWalk);
          if (animateEscalator) grounds.library?.animateEscalators(escalatorTravel);
          grounds.animate(time / 1000);
        }
        renderer.render(atGate ? gateVisit.scene : scene, camera);
        if(placePending) {
          readPlace(focusStop);
          placePending=false;
        }
        if(firstFrameAt===Infinity)firstFrameAt=performance.now();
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
      if(atGate && photoPose) camera.position.z=photoDistance();
      dirty = true;
    }

    function setActive(next) {
      active = next;
      updateRenderBudget();
      if(!next)cancelPending();
      previousTime = null;
      dirty = true;
      clearInput();
    }

    return { tick, size, jump, setActive, gateReady, loadCampus, prepareStop, cancelPending,
      async createRainFlight(mode,stage) {
        const gate=gateScene();
        await Promise.all([northGate.refineMaterials(),reflections.prepareNingju(gate.scene)]);
        if(!plazaBackdropReady) {
          await prepareGround(-67,0,false,()=>true,stage);
          attachPlazaBackdrop();
        }
        return window.CampusRainFlight.create(renderer,gate,camera,softwareRenderer,mode);
      },
      prepareDrawing:current=>window.CampusWalkScenery.preparePrograms(renderer,atGate?gateVisit.scene:scene,camera,current),
      get stop() { return focusStop; }, get atNorthGate() { return atGate; } };
  }

  window.CampusWalk = {create,needsCampus,hasStop:id=>Boolean(getStop(id)),stopName:id=>getStop(id)?.place};
})();
