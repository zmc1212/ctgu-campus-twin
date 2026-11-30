(() => {
  const loading = window.CampusLoading;
  if (loading.failed) return;
  const T = window.THREE;
  T.ColorManagement.legacyMode = false;
  const campus = window.CAMPUS;
  const model = window.CampusModel;
  const get = (id) => document.getElementById(id);
  const viewport = get("viewport");
  const labels = get("labels");
  const locate = new Map(campus.landmarks.map((place) => [place.id, place]));
  const walkEntries = new Map([
    ["north-gate", ["步行看北大门", "north-gate"]],
    ["hydro", ["步行看水电楼", "hydro"]],
    ["library", ["步行到图书馆", "library"]],
    ["xinyuan", ["步行去欣苑公寓", "xinyuan"]],
    ["qiusuo", ["沿求索溪看桃花", "qiusuo-blossom"]],
    ["humanities", ["步行到文科楼群", "humanities"]],
    ["gymnasium", ["步行进大学生体育馆", "gym-front"]],
    ["bio-materials", ["步行到生材楼入口", "bio-entry"]],
    ["south-gate", ["步行看南门", "south-gate"]],
    ["west-second-gate", ["沿求学路步行", "qiuxue-road"]],
    ["xiling-second-road", ["步行到西陵二路", "xiling-second-road"]],
  ]);
  const categories = {
    all: ["全部", ""],
    academic: ["教学科研", "学"],
    landscape: ["山水景观", "水"],
    sport: ["运动设施", "体"],
    life: ["学生生活", "住"],
    gate: ["校园入口", "门"],
  };
  const map = get("minimap");
  const mapContext = map.getContext("2d");
  const mapBase = document.createElement("canvas");
  [mapBase.width, mapBase.height] = [map.width, map.height];
  const [left, top, right, bottom] = campus.bounds;
  const mapScale = Math.min((map.width - 18) / (right - left), (map.height - 16) / (bottom - top));
  const mapOffsetX = (map.width - (right - left) * mapScale) / 2;
  const mapOffsetY = (map.height - (bottom - top) * mapScale) / 2;
  const mapPoint = (x, y) => [mapOffsetX + (x - left) * mapScale, mapOffsetY + (y - top) * mapScale];
  const midpoint = [(left + right) / 2, (top + bottom) / 2];
  const layerButtons = [...document.querySelectorAll("button[data-layer]")];
  const routeToggle = get("route-toggle");
  const routeStatus = get("route-status");
  const routePrev = get("route-prev");
  const routeNext = get("route-next");
  const search = get("poi-search");
  const poiFilters = get("poi-filters");
  const poiList = get("poi-list");
  const poiDetail = get("poi-detail");
  const topView = get("top-view");
  const overview = get("overview");
  const walkView = get("walk-view");
  const walkHud = get("walk-hud");
  const stationNames = new Map([...walkHud.querySelectorAll("#gate-station option, #south-station option")]
    .map(option => [option.value, option.textContent]));
  const sources = get("sources");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let minimapDirty = true;

  let selected = locate.get("library") || campus.landmarks[0];
  let category = "all";
  let mode = "overview";
  let routeStep = -1;
  let playing = false;
  let lastStopAt = 0;
  let travel;
  let renderer;
  let scene;
  let camera;
  let controls;
  let campusScene;
  let walk;
  let routeLine;
  let raycaster;
  let needsRender = true;
  let sceneChange = 0;
  const afterPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const markers = new Map();
  const renderSize = new T.Vector2();
  const boundsCenter = new T.Vector3(0, 22, 0);
  const overviewOffset = new T.Vector3(590, 980, 1370);
  const cameraDistance = overviewOffset.length();
  const track = campus.route.map((stop) => locate.get(stop.id));

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    return element;
  }

  function describe(place) {
    poiDetail.replaceChildren(
      make("span", "detail-kind", categories[place.category][0]),
      make("h2", "detail-title", place.name),
      make("p", "detail-subtitle", place.subtitle),
      make("p", "detail-description", place.description),
    );
    const walkLink=walkEntries.get(place.id);
    if (walkLink) {
      const [label,stop]=walkLink,enter=make("button","detail-walk",label);
      enter.type="button";
      enter.addEventListener("click",()=>enterWalkAt(stop));
      poiDetail.append(enter);
    }
    poiDetail.dataset.category = place.category;
  }

  function listPlaces() {
    const query = search.value.toLocaleLowerCase().trim();
    const places = campus.landmarks.filter((place) =>
      (category === "all" || place.category === category) &&
      [place.name, place.short, place.subtitle].some((word) => word?.toLocaleLowerCase().includes(query)),
    );
    poiList.replaceChildren();
    if (!places.length) {
      poiList.append(make("p", "poi-empty", "没有找到匹配的地标"));
      return;
    }
    for (const place of places) {
      const button = make("button", "poi-row");
      button.type = "button";
      button.dataset.category = place.category;
      button.dataset.poi = place.id;
      button.setAttribute("aria-pressed", String(place === selected));
      const icon = make("span", "poi-icon", categories[place.category][1]);
      icon.setAttribute("aria-hidden", "true");
      const label = make("span", "poi-text");
      label.append(make("strong", "", place.name), make("small", "", place.subtitle));
      button.append(icon, label, make("span", "poi-arrow", "↗"));
      button.addEventListener("click", () => choose(place, true));
      poiList.append(button);
    }
  }

  function buildUI() {
    poiFilters.replaceChildren();
    for (const [key, [name]] of Object.entries(categories)) {
      const button = make("button", "filter-button", key === "all" ? name : name.replace(/科研|景观|设施|校园/g, ""));
      button.type = "button";
      button.setAttribute("aria-label", name);
      button.setAttribute("aria-pressed", String(key === category));
      button.addEventListener("click", () => {
        category = key;
        for (const item of poiFilters.children) item.setAttribute("aria-pressed", String(item === button));
        listPlaces();
      });
      poiFilters.append(button);
    }
    search.addEventListener("input", listPlaces);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || sources.open ||
          event.target.matches("input, textarea, [contenteditable]")) return;
      event.preventDefault();
      search.focus();
    });
    get("open-sources").addEventListener("click", () => sources.showModal());
    sources.addEventListener("click", (event) => {
      if (event.target === sources) sources.close();
    });

    for (const place of campus.landmarks) {
      const button = make("button", "map-pin");
      button.type = "button";
      button.dataset.category = place.category;
      button.dataset.poi = place.id;
      button.setAttribute("aria-label", "定位" + place.name);
      button.setAttribute("aria-pressed", String(place === selected));
      button.append(make("span", "", place.short || place.name));
      button.addEventListener("click", () => choose(place, true));
      markers.set(place.id, button);
      labels.append(button);
    }

    describe(selected);
    const total = get("poi-count");
    if (total) total.textContent = campus.landmarks.length;
    listPlaces();
    updateRouteControls();
    overview.addEventListener("click", () => changeScene("正在打开校园沙盘", () => showMode("overview"), loadOverview));
    topView.addEventListener("click", () => changeScene("正在打开校园俯视图", () => showMode("top"), loadOverview));
    walkView.addEventListener("click", () => {
      if(mode!=="walk" && walkEntries.has(selected.id)) enterWalkAt(walkEntries.get(selected.id)[1]);
      else if(mode!=="walk") changeScene("正在打开地面漫游", () => showMode("walk"));
    });
    const exitButton = get("walk-exit");
    async function exitWalk() {
      if (mode !== "walk" || loading.active) return;
      const switched = await changeScene("正在打开校园沙盘", () => {
        showMode("overview", false);
        const stop=walk?.stop??"";
        if(stop==="hydro" || stop.startsWith("hydro-")) choose(locate.get("hydro"),true);
        else if(["gym-front","gym-entry","gym-court"].includes(stop)) choose(locate.get("gymnasium"),true);
        else if(walk?.atNorthGate) choose(locate.get("north-gate"),true);
        else if(Object.hasOwn(window.CampusLibraryLobby.stops,stop)) choose(locate.get("library"),true);
        else if(Object.hasOwn(window.CampusBioForecourt.stops,stop)) choose(locate.get("bio-materials"),true);
        else if(["qiusuo-blossom","qiusuo-blossom-path"].includes(stop)) choose(locate.get("qiusuo"),true);
        else if(Object.hasOwn(window.CampusWalkLandscape.humanities.stops,stop)) choose(locate.get("humanities"),true);
        else if(Object.hasOwn(window.CampusWalkLandscape.xinyuan.stops,stop)) choose(locate.get("xinyuan"),true);
        else if(["south-gate","south-gate-outside"].includes(stop)) choose(locate.get("south-gate"),true);
        else if(Object.hasOwn(window.CampusSouthApproach.westGate.stops,stop)) choose(locate.get("west-second-gate"),true);
        else if(Object.hasOwn(window.CampusXilingJunction.stops,stop)) choose(locate.get("xiling-second-road"),true);
      }, loadOverview);
      if (switched) walkView.focus({ preventScroll: true });
    }
    exitButton.addEventListener("click", exitWalk);
    // Some touch browsers suppress the compatibility click immediately after a canvas drag.
    let exitTouch;
    exitButton.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "touch" && event.isPrimary) exitTouch = event;
    });
    exitButton.addEventListener("pointercancel", () => { exitTouch = null; });
    exitButton.addEventListener("pointerup", (event) => {
      const start = exitTouch;
      exitTouch = null;
      if (start?.pointerId === event.pointerId && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < 9) {
        event.preventDefault();
        exitWalk();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (mode === "walk" && event.key === "Escape" && !sources.open && !event.defaultPrevented) {
        exitWalk();
      }
    });
    get("reset-view").addEventListener("click", () => {
      routeStep = -1;
      pauseRoute();
      changeScene("正在打开校园沙盘", () => showMode("overview"), loadOverview);
    });
    for (const button of layerButtons) {
      button.addEventListener("click", () => {
        const key = button.dataset.layer;
        const visible = button.getAttribute("aria-pressed") !== "true";
        button.setAttribute("aria-pressed", String(visible));
        if (key === "labels") {
          labels.hidden = !visible;
        } else if (campusScene) {
          campusScene.layers[key].visible = visible;
          campusScene.mark(selected);
          renderer.shadowMap.needsUpdate = true;
        }
        needsRender = true;
      });
    }
    routeToggle.addEventListener("click", () => {
      if (playing) return pauseRoute();
      playing = true;
      startRouteStep(routeStep < 0 || routeStep === track.length - 1 ? 0 : routeStep);
    });
    routePrev.addEventListener("click", () => {
      pauseRoute();
      startRouteStep(Math.max(0, routeStep - 1));
    });
    routeNext.addEventListener("click", () => {
      pauseRoute();
      startRouteStep(Math.min(track.length - 1, routeStep + 1));
    });
    map.addEventListener("click", (event) => {
      if (!controls || mode === "walk") return;
      const rect = map.getBoundingClientRect();
      const x = left + ((event.clientX - rect.left) * map.width / rect.width - mapOffsetX) / mapScale;
      const y = top + ((event.clientY - rect.top) * map.height / rect.height - mapOffsetY) / mapScale;
      if (x >= left && x <= right && y >= top && y <= bottom) focusPoint(x, y, Math.max(camera.zoom, 1.25));
    });
  }

  function choose(place, focus = false, fromRoute = false) {
    if (!fromRoute) pauseRoute();
    selected = place;
    describe(place);
    for (const row of poiList.querySelectorAll(".poi-row")) row.setAttribute("aria-pressed", String(row.dataset.poi === place.id));
    for (const [id, marker] of markers) marker.setAttribute("aria-pressed", String(id === place.id));
    campusScene?.mark(place);
    minimapDirty = true;
    needsRender = true;
    if (focus && mode === "walk") {
      if (!fromRoute && ["library","qiusuo","north-gate"].includes(place.id)) {
        enterWalkAt(place.id === "qiusuo" ? "river" : place.id);
        return;
      }
      showMode("overview", false);
    }
    if (focus) focusPoint(place.x, place.y, mode === "top" ? 1.9 : 2.25);
  }

  function updateRouteControls() {
    const at = track[routeStep];
    routeToggle.setAttribute("aria-pressed", String(playing));
    const action = routeToggle.querySelector("[data-route-label]") || routeToggle;
    action.textContent = playing ? "暂停路线" : "播放路线";
    routeStatus.textContent = at ? `${routeStep + 1}/${track.length} · ${at.name}` : `${track.length} 站 · 校园导览`;
    routePrev.disabled = routeStep <= 0;
    routeNext.disabled = routeStep >= track.length - 1;
    if (routeLine) routeLine.visible = routeStep >= 0;
  }

  function pauseRoute() {
    playing = false;
    updateRouteControls();
  }

  function startRouteStep(index) {
    routeStep = index;
    lastStopAt = performance.now();
    choose(track[index], true, true);
    updateRouteControls();
  }

  function resize() {
    if (!renderer) return;
    const bounds = viewport.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    renderer.getSize(renderSize);
    if (bounds.width === renderSize.x && bounds.height === renderSize.y) return;
    const ratio = bounds.width / bounds.height;
    const height = Math.max(1020, (ratio < 1 ? 1460 : 1420) / ratio);
    camera.left = -height * ratio / 2;
    camera.right = height * ratio / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(bounds.width, bounds.height);
    walk?.size(bounds.width, bounds.height);
    needsRender = true;
  }

  function moveCamera(target, offset, zoom, animate = true) {
    if (!controls) return;
    const destination = target.clone().add(offset);
    if (!animate || reduceMotion.matches) {
      travel = null;
      controls.target.copy(target);
      camera.position.copy(destination);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      controls.update();
    } else {
      travel = {
        time: performance.now(), target, destination, zoom,
        old: camera.position.clone(), pivot: controls.target.clone(), oldZoom: camera.zoom,
      };
    }
    needsRender = true;
  }

  function focusPoint(x, y, zoom) {
    if (!controls) return;
    const offset = camera.position.clone().sub(controls.target).setLength(cameraDistance);
    const target = model.world(x, y, model.terrainHeight(x, y) + 12);
    moveCamera(target, offset, zoom);
  }

  function reportSceneFailure(failure) {
    loading.fail("三维场景暂时无法显示，请重新加载。");
    console.error(failure);
  }

  async function changeScene(message, update, prepare, build) {
    if (loading.failed) return false;
    const request = ++sceneChange;
    const current = () => request === sceneChange;
    const focused = document.activeElement;
    walk.cancelPending();
    loading.stage(message, true);
    try {
      if (prepare) {
        await prepare((loaded,total) => {
          if (current()) loading.progress(loaded,total);
        });
        if (!current()) return false;
      }
      loading.stage("正在生成场景模型", true);
      await afterPaint();
      if (!current()) return false;
      if (build) await build(current);
      if (!current()) return false;
      update();
      resize();
      await drawPreparedScene(current, true);
      if (!current()) return false;
      loading.ready();
      focused?.focus({ preventScroll: true });
      return true;
    } catch (failure) {
      if (request === sceneChange) reportSceneFailure(failure);
      return false;
    }
  }

  async function drawPreparedScene(current, switching = false) {
    loading.stage("正在准备场景材质", switching);
    await afterPaint();
    if (!current()) return;
    if (mode === "walk") await walk.prepareDrawing(current);
    else await window.CampusWalkScenery.preparePrograms(renderer,scene,camera,current);
    if (!current()) return;
    loading.stage("正在绘制场景", switching);
    await afterPaint();
    if (!current()) return;
    const time = performance.now();
    if (travel) travel.time = time;
    paintFrame(time);
    await afterPaint();
  }

  function enterWalkAt(stop) {
    const name = window.CampusWalk.stopName(stop) ?? stationNames.get(stop);
    if (name) changeScene(`正在前往 ${name}`, () => showWalkAt(stop), progress => prepareWalkStop(stop, progress),
      current => walk.prepareStop(stop,current,message=>loading.stage(message,true)));
  }

  function prepareWalkStop(stop, progress) {
    return Promise.all([
      walk.gateReady,
      window.CampusWalk.needsCampus(stop) ? walk.loadCampus(progress) : undefined,
    ]);
  }

  function showWalkAt(stop) {
    showMode("walk",false);
    walk.jump(stop);
  }

  function showMode(next, animate = true) {
    if (next !== "walk") prepareOverview();
    mode = next;
    const walking = mode === "walk";
    for (const [key, button] of [["overview", overview], ["top", topView], ["walk", walkView]]) {
      button.setAttribute("aria-pressed", String(mode === key));
      button.classList.toggle("is-active", mode === key);
    }
    walkHud.hidden = !walking;
    viewport.dataset.walk = String(walking);
    viewport.closest(".workspace").dataset.walk = String(walking);
    walk?.setActive(walking);
    if (controls) {
      controls.enabled = !walking;
      controls.enableRotate = mode !== "top";
      controls.mouseButtons.LEFT = mode === "top" ? T.MOUSE.PAN : T.MOUSE.ROTATE;
      controls.touches.ONE = mode === "top" ? T.TOUCH.PAN : T.TOUCH.ROTATE;
    }
    if (renderer) {
      renderer.shadowMap.needsUpdate = true;
      renderer.toneMappingExposure = walking ? 0.94 : 1;
    }
    if (walking) {
      pauseRoute();
      travel = null;
      return;
    }
    if (mode === "top") {
      moveCamera(boundsCenter, new T.Vector3(0, cameraDistance, 0.08), 0.96, animate);
    } else {
      moveCamera(boundsCenter, overviewOffset, 1, animate);
    }
  }

  function advanceCamera(time) {
    if (!travel) return;
    const progress = Math.min((time - travel.time) / 800, 1);
    const ease = 1 - ((1 - progress) ** 3);
    camera.position.lerpVectors(travel.old, travel.destination, ease);
    controls.target.lerpVectors(travel.pivot, travel.target, ease);
    camera.zoom = T.MathUtils.lerp(travel.oldZoom, travel.zoom, ease);
    camera.updateProjectionMatrix();
    if (progress === 1) travel = null;
    needsRender = true;
  }

  function placeLabels() {
    if (labels.hidden) return;
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    const placed = [];
    const order = [selected, ...campus.landmarks.filter((place) => place !== selected)];
    for (const place of order) {
      const marker = markers.get(place.id);
      const projected = campusScene.anchor(place).project(camera);
      const x = (projected.x + 1) * width / 2;
      const y = (1 - projected.y) * height / 2;
      const mixed = place.short || place.name;
      const half = T.MathUtils.clamp(mixed.length * 6.8 + 10, 25, 58);
      const bounds = [x - half, y - 36, x + half, y - 8];
      const cramped = placed.some(([a, b, c, d]) => bounds[0] < c && bounds[2] > a && bounds[1] < d && bounds[3] > b);
      const inFrame = x > half + 6 && x < width - half - 6 && y > 34 && y < height - 18;
      marker.hidden = !inFrame || projected.z < -1 || projected.z > 1 || cramped;
      if (marker.hidden) continue;
      marker.style.left = `${x.toFixed(1)}px`;
      marker.style.top = `${y.toFixed(1)}px`;
      placed.push(bounds);
    }
  }

  function minimapBase() {
    const ctx = mapBase.getContext("2d");
    const path = (points, close = false) => {
      ctx.beginPath();
      points.forEach((p, index) => index ? ctx.lineTo(...mapPoint(...p)) : ctx.moveTo(...mapPoint(...p)));
      if (close) ctx.closePath();
    };
    ctx.fillStyle = "#102328";
    ctx.fillRect(0, 0, map.width, map.height);
    ctx.strokeStyle = "#1f3839";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let x = 10; x < map.width; x += 14) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, map.height);
    }
    for (let y = 10; y < map.height; y += 14) {
      ctx.moveTo(0, y);
      ctx.lineTo(map.width, y);
    }
    ctx.stroke();

    path(campus.boundary, true);
    ctx.fillStyle = "#224f46";
    ctx.fill();
    ctx.strokeStyle = "#609083";
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#71897d";
    for (const road of campus.roads.filter((item) => item.kind !== "path")) {
      path(road.points);
      ctx.stroke();
    }
    ctx.fillStyle = "#438d9c";
    ctx.strokeStyle = "#438d9c";
    for (const water of campus.waters) {
      path(water.points, !water.width);
      if (water.width) ctx.stroke();
      else ctx.fill();
    }
    ctx.fillStyle = "#a8b6a2";
    for (const building of campus.buildings) {
      const [x, y] = mapPoint(building.x, building.y);
      ctx.fillRect(x - 0.9, y - 0.75, 1.8, 1.5);
    }
    ctx.fillStyle = "#a4c4b8";
    ctx.font = "10px sans-serif";
    ctx.fillText("N", 13, 19);
  }

  function drawMinimap() {
    mapContext.drawImage(mapBase, 0, 0);
    const x = controls ? controls.target.x + midpoint[0] : midpoint[0];
    const y = controls ? controls.target.z + midpoint[1] : midpoint[1];
    const [u, v] = mapPoint(x, y);
    if (u >= 3 && u <= map.width - 3 && v >= 3 && v <= map.height - 3) {
      mapContext.lineWidth = 1;
      mapContext.strokeStyle = "#8ae7d9";
      mapContext.strokeRect(u - 8, v - 6, 16, 12);
    }
    if (selected) {
      const [a, b] = mapPoint(selected.x, selected.y);
      mapContext.beginPath();
      mapContext.arc(a, b, 3.5, 0, Math.PI * 2);
      mapContext.fillStyle = "#f7ce8e";
      mapContext.fill();
    }
    minimapDirty = false;
  }

  function connectPick() {
    raycaster = new T.Raycaster();
    const pointer = new T.Vector2();
    let start;
    renderer.domElement.addEventListener("pointerdown", (event) => {
      start = event.button === 0 ? [event.clientX, event.clientY] : null;
    });
    renderer.domElement.addEventListener("pointerup", (event) => {
      if (mode === "walk" || !start || Math.hypot(start[0] - event.clientX, start[1] - event.clientY) > 5 || !campusScene.layers.buildings.visible) return;
      const box = viewport.getBoundingClientRect();
      pointer.set((event.clientX - box.left) / box.width * 2 - 1, -(event.clientY - box.top) / box.height * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(campusScene.layers.buildings.children, true);
      const surface = hits.find((hit) => hit.object.isMesh);
      const place = locate.get(surface?.object.userData.landmark);
      if (place) choose(place);
    });
  }

  function render(time) {
    if (loading.failed) return;
    if (!loading.active) paintFrame(time);
    requestAnimationFrame(render);
  }

  function paintFrame(time) {
    if (mode === "walk") {
      walk.tick(time);
      return;
    }
    if (playing && time - lastStopAt > 4100) {
      if (routeStep < track.length - 1) startRouteStep(routeStep + 1);
      else pauseRoute();
    }
    advanceCamera(time);
    controls.update();
    if (!needsRender) return;
    renderer.render(scene, camera);
    placeLabels();
    const offset = camera.position.clone().sub(controls.target);
    get("compass-needle").style.transform = `rotate(${Math.atan2(offset.x, offset.z) * 180 / Math.PI}deg)`;
    if (minimapDirty) drawMinimap();
    needsRender = false;
  }

  function prepareOverview() {
    if (campusScene) return;
    scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xe1f4ed, 0x4f6564, 1.24));
    const key = new T.DirectionalLight(0xffecd1, 1.70);
    key.position.set(-470, 990, 310);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -780, right: 780, top: 780, bottom: -780, near: 10, far: 2380 });
    key.shadow.normalBias = 0.40;
    key.shadow.bias = -0.00016;
    scene.add(key);
    const fill = new T.DirectionalLight(0x84b8c9, 0.62);
    fill.position.set(420, 260, -700);
    scene.add(fill);

    const grid = new T.GridHelper(3000, 60, 0x436165, 0x284349);
    grid.position.y = -22;
    grid.material.transparent = true;
    grid.material.opacity = 0.19;
    scene.add(grid);
    campusScene = model.createCampusScene(scene);
    for (const button of layerButtons) {
      const layer = campusScene.layers[button.dataset.layer];
      if (layer) layer.visible = button.getAttribute("aria-pressed") === "true";
    }
    campusScene.mark(selected);
    const points = campus.route.flatMap((stop) => stop.points);
    routeLine = model.ribbon(scene, points, 4.1, new T.MeshBasicMaterial({
      color: 0xffd28c, side: T.DoubleSide, toneMapped: false,
    }), 2.65);
    routeLine.visible = routeStep >= 0;
    window.CampusNorthGate.refineMaterials().then(() => { needsRender = true; }, () => {});
  }

  async function loadOverview(progress) {
    if (campusScene) return;
    await window.CampusSceneAssets.load("overview", progress);
    await window.CampusNorthGate.loadYifuSamples();
  }

  async function boot() {
    loading.stage("正在初始化三维引擎");
    await afterPaint();
    buildUI();
    minimapBase();
    drawMinimap();
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      loading.fail("无法启动三维场景。请重新加载，或使用支持 WebGL 的浏览器。");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.classList.add("campus-canvas");
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute("aria-label", "三峡大学校园三维模型");
    viewport.prepend(renderer.domElement);
    camera = new T.OrthographicCamera(-700, 700, 500, -500, 1, 4300);
    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.listenToKeyEvents(renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.115;
    controls.rotateSpeed = 0.66;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI * 0.448;
    controls.minZoom = 0.61;
    controls.maxZoom = 6.5;
    controls.addEventListener("start", () => {
      travel = null;
      pauseRoute();
    });
    controls.addEventListener("change", () => {
      needsRender = true;
      minimapDirty = true;
    });

    walk = window.CampusWalk.create(renderer, enterWalkAt);
    moveCamera(boundsCenter, overviewOffset, 1, false);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    connectPick();
    const walkStopFromHash = () => location.hash.slice(1);
    const requestedStop = walkStopFromHash() || "north-gate";
    if (window.CampusWalk.needsCampus(requestedStop)) loading.stage("正在加载校内漫游");
    await prepareWalkStop(requestedStop, loading.progress);
    loading.stage("正在生成入口场景");
    await afterPaint();
    const initialStop = window.CampusWalk.hasStop(requestedStop) ? requestedStop : "north-gate";
    await walk.prepareStop(initialStop, () => true, loading.stage);
    showWalkAt(initialStop);
    await drawPreparedScene(() => true);
    if (renderer.getContext().isContextLost()) throw new Error("WebGL context lost before the first campus frame");
    window.addEventListener("hashchange",()=>{const stop=walkStopFromHash();if(stop) enterWalkAt(stop);});
    viewport.dataset.ready = "true";
    loading.ready();
    requestAnimationFrame(render);
    const latestStop = walkStopFromHash() || "north-gate";
    if (latestStop !== requestedStop) enterWalkAt(latestStop);
  }

  boot().catch(reportSceneFailure);
})();
