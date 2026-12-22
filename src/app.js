(() => {
  const loading = window.CampusLoading;
  if (loading.failed) return;
  const T = window.THREE;
  T.ColorManagement.legacyMode = false;
  const campus = window.CAMPUS;
  const model = window.CampusModel;
  const get = (id) => document.getElementById(id);
  const shell = document.querySelector(".app-shell");
  const viewport = get("viewport");
  const pageOptions = new URLSearchParams(location.search);
  const flightMode = pageOptions.get("flight");
  const filming = flightMode === "day" || flightMode === "rain";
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
  const mapPoint = (x, y) => [(x - left) / (right - left) * map.width, (y - top) / (bottom - top) * map.height];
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
  const mapHud = get("map-hud");
  const fullscreen = get("walk-fullscreen");
  const walkToolbar = fullscreen.parentElement;
  const mapTools = get("map-tools");
  const touchScreen = matchMedia("(pointer: coarse)");
  const places = get("places-panel");
  const controlsGuide = get("controls-guide");
  const tray = get("landmark-tray");
  const trayTrigger = get("landmark-trigger");
  const toolsTrigger = get("open-tools");
  const thumbnails = [...tray.querySelectorAll("img[data-src]")];
  const previews = new Map(thumbnails.map((image) => [image.closest("[data-walk-stop]").dataset.walkStop, image.dataset.src]));
  const waterPins = new Map();
  const insetMedia = matchMedia("(min-width: 1031px) and (min-height: 560px)");
  const stationNames = new Map([...walkHud.querySelectorAll("#gate-station option, #south-station option")]
    .map(option => [option.value, option.textContent]));
  const sources = get("sources");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let minimapStarted = false;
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
  let activeToolOptions;
  const rotated = () => document.documentElement.hasAttribute("data-roam-rotated");
  function placeFullscreenControl() {
    const toolbar = mode === "walk" || !touchScreen.matches ? walkToolbar : mapTools;
    if (fullscreen.parentElement !== toolbar) toolbar.append(fullscreen);
  }

  function canvasPoint(element, event) {
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    return rotated() ? [y, 1 - x] : [x, y];
  }
  const afterPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const markers = new Map();
  const renderSize = new T.Vector2();
  const boundsCenter = new T.Vector3(0, 22, 0);
  const overviewOffset = new T.Vector3(590, 980, 1370);
  const cameraDistance = overviewOffset.length();
  const track = campus.route.map((stop) => locate.get(stop.id));

  function openPlaces(focusTarget = search) {
    if (loading.active) return;
    closeToolOptions();
    if (!places.open) places.showModal();
    focusTarget.focus();
  }

  function updateWalkHeading(place, stop) {
    const [title, subtitle] = place.split(" · ", 2);
    const heading = get("walk-title");
    heading.textContent = title;
    heading.classList.toggle("long-title", title.length > 5);
    const note = get("walk-subtitle");
    note.textContent = stop === "north-gate" ? "门外校名石" : (subtitle ?? "");
    note.hidden = !note.textContent;
    get("compact-place").textContent = title;
  }

  function setTools(open, moveFocus = false) {
    if (!open) closeToolOptions();
    shell.dataset.tools = open ? "open" : "closed";
    get("scene-tools").hidden = !open;
    toolsTrigger.hidden = open;
    toolsTrigger.setAttribute("aria-expanded", String(open));
    if (open && mode !== "walk") {
      updateMapSelection();
      refreshMapInset();
    }
    if (moveFocus) (open ? (mode === "walk" ? walkView : overview) : toolsTrigger).focus({ preventScroll: true });
  }

  function onTap(button, activate) {
    let touchStart;
    button.addEventListener("touchstart", (event) => {
      touchStart = event.targetTouches.length === 1 ? event.targetTouches[0] : null;
    }, { passive: true });
    button.addEventListener("touchcancel", () => { touchStart = null; });
    // A tap immediately after panning the scene can lose its synthesized click.
    button.addEventListener("touchend", (event) => {
      const start = touchStart;
      touchStart = null;
      if (!start || button.disabled) return;
      const end = Array.from(event.changedTouches).find(touch => touch.identifier === start.identifier);
      if (!end || Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > 9) return;
      event.preventDefault();
      activate(event);
    }, { passive: false });
    button.addEventListener("click", activate);
  }

  function closeToolOptions(restoreFocus = false) {
    if (!activeToolOptions) return;
    const { trigger, popup } = activeToolOptions;
    activeToolOptions = undefined;
    popup.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  function positionToolOptions() {
    if (!activeToolOptions) return;
    const { trigger, popup, station } = activeToolOptions;
    const verticalBounds = (element) => {
      const box = element.getBoundingClientRect();
      return rotated() ? {top: -box.right, bottom: -box.left} : box;
    };
    const view = verticalBounds(viewport);
    const anchor = verticalBounds(trigger);
    const above = anchor.top - Math.max(view.top, verticalBounds(get("scene-tools")).bottom);
    const below = (tray.hidden ? view.bottom : Math.min(view.bottom, verticalBounds(tray).top)) - anchor.bottom;
    const opensAbove = station ? above >= 152 || above >= below : below < 152 && above > below;
    popup.dataset.side = opensAbove ? "above" : "below";
    popup.style.maxHeight = `${Math.max(0, Math.min(station ? 392 : 220, (opensAbove ? above : below) - 16))}px`;
  }

  function toolOptionRows(select, popup) {
    const rows = [];
    for (const section of select.children) {
      const grouped = section.tagName === "OPTGROUP";
      const group = grouped ? make("div", "tool-option-group") : popup;
      if (grouped) {
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", section.label);
        const heading = make("p", "tool-option-heading", section.label);
        heading.setAttribute("aria-hidden", "true");
        group.append(heading);
      }
      for (const option of grouped ? section.children : [section]) {
        if (option.disabled) continue;
        const row = make("button", "tool-option");
        row.type = "button";
        row.tabIndex = -1;
        row.dataset.value = option.value;
        row.setAttribute("role", "option");
        const text = make("span");
        text.append(make("strong", "", option.label));
        if (option.dataset.description) text.append(make("small", "", option.dataset.description));
        row.append(text);
        group.append(row);
        rows.push(row);
      }
      if (grouped) popup.append(group);
    }
    return rows;
  }

  function setupToolOptions() {
    for (const wrapper of walkHud.querySelectorAll(".tool-select")) {
      const trigger = wrapper.querySelector(".tool-trigger");
      const popup = wrapper.querySelector(".tool-options");
      const select = wrapper.querySelector("select");
      const station = wrapper.classList.contains("station-select");
      let rows;

      function focusRow(row) {
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: "nearest", inline: "nearest" });
      }

      function open(direction = 1) {
        if (loading.active) return;
        closeToolOptions();
        rows ??= toolOptionRows(select, popup);
        const selectedRow = rows.find((row) => row.dataset.value === select.value);
        for (const row of rows) row.setAttribute("aria-selected", String(row === selectedRow));
        activeToolOptions = { trigger, popup, station };
        positionToolOptions();
        popup.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        focusRow(selectedRow ?? (direction < 0 ? rows.at(-1) : rows[0]));
      }

      onTap(trigger, () => popup.hidden ? open() : closeToolOptions(true));
      trigger.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        open(event.key === "ArrowUp" ? -1 : 1);
      });
      onTap(popup, (event) => {
        const row = event.target.closest(".tool-option");
        if (!row) return;
        closeToolOptions(true);
        if (!station && select.value === row.dataset.value) return;
        select.value = row.dataset.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      popup.addEventListener("keydown", (event) => {
        const index = rows.indexOf(document.activeElement);
        const next = ({ ArrowDown: Math.min(rows.length - 1, index + 1), ArrowUp: Math.max(0, index - 1), Home: 0, End: rows.length - 1 })[event.key];
        if (next === undefined) return;
        event.preventDefault();
        focusRow(rows[next]);
      });
      wrapper.addEventListener("focusout", (event) => {
        if (!popup.hidden && event.relatedTarget && !wrapper.contains(event.relatedTarget)) closeToolOptions();
      });

      if (!station) {
        const updateQualityLabel = () => {
          const value = select.selectedOptions[0].label;
          get("quality-label").textContent = value;
          trigger.setAttribute("aria-label", `漫游画质，${value}`);
        };
        updateQualityLabel();
        select.addEventListener("change", updateQualityLabel);
      }
    }

    document.addEventListener("pointerdown", (event) => {
      if (activeToolOptions && !activeToolOptions.trigger.parentElement.contains(event.target)) closeToolOptions();
    });
    window.addEventListener("resize", positionToolOptions);
  }

  function setupPanels(openOverview) {
    const hover = matchMedia("(min-width: 801px) and (hover: hover) and (pointer: fine)");
    const pin = get("pin-landmarks");
    const close = get("close-landmarks");
    const dock = tray.closest(".landmark-dock");
    const observeThumbnails = "IntersectionObserver" in window;
    const requestThumbnail = (image) => { image.src = image.dataset.src; };
    let closeTimer;
    let returningFocus = false;

    function setTray(state, focusTarget) {
      clearTimeout(closeTimer);
      if (state !== shell.dataset.landmarks) closeToolOptions();
      shell.dataset.landmarks = state;
      tray.hidden = state === "closed";
      trayTrigger.hidden = state === "pinned";
      trayTrigger.setAttribute("aria-expanded", String(state !== "closed"));
      pin.hidden = state !== "preview";
      close.hidden = state === "preview";
      if (!observeThumbnails && state !== "closed") thumbnails.filter((image) => !image.hasAttribute("src")).forEach(requestThumbnail);
      returningFocus = focusTarget === trayTrigger;
      focusTarget?.focus({ preventScroll: true });
      returningFocus = false;
    }

    function openPreview() {
      if (hover.matches && !loading.active && shell.dataset.landmarks === "closed") setTray("preview");
    }

    function queueClose() {
      if (shell.dataset.landmarks !== "preview") return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        const focused = document.activeElement;
        if (!trayTrigger.matches(":hover") && !tray.matches(":hover") &&
            !(dock.contains(focused) && focused.matches(":focus-visible"))) setTray("closed");
      }, 170);
    }

    trayTrigger.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "touch") openPreview();
    });
    trayTrigger.addEventListener("focus", () => {
      if (!returningFocus && trayTrigger.matches(":focus-visible")) openPreview();
    });
    onTap(trayTrigger, () => setTray("pinned", close));
    pin.addEventListener("click", () => setTray("pinned", close));
    onTap(close, () => setTray("closed", trayTrigger));
    for (const surface of [trayTrigger, tray]) {
      surface.addEventListener("pointerenter", () => clearTimeout(closeTimer));
      surface.addEventListener("pointerleave", queueClose);
      surface.addEventListener("focusout", queueClose);
    }
    hover.addEventListener("change", () => {
      if (shell.dataset.landmarks === "preview") setTray("closed");
    });

    if (observeThumbnails) {
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          requestThumbnail(entry.target);
          observer.unobserve(entry.target);
        }
      }, { root: tray.querySelector(".filmstrip"), rootMargin: "0px 40px" });
      thumbnails.forEach((image) => observer.observe(image));
    }

    onTap(toolsTrigger, () => setTools(true, true));
    onTap(get("close-tools"), () => setTools(false, true));
    onTap(get("open-places"), () => openPlaces());
    onTap(get("open-tour"), () => openPlaces(routeToggle));
    for (const id of ["open-controls", "open-controls-touch"]) {
      onTap(get(id), () => {
        if (!loading.active && !controlsGuide.open) controlsGuide.showModal();
      });
    }
    for (const button of tray.querySelectorAll("[data-walk-stop]")) {
      onTap(button, () => enterWalkAt(button.dataset.walkStop));
    }
    get("close-places").addEventListener("click", () => places.close());
    places.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        places.close();
      }
    });
    places.addEventListener("click", (event) => {
      if (event.target === places) {
        const { left: x, right, top: y, bottom } = places.getBoundingClientRect();
        if (event.clientX < x || event.clientX > right || event.clientY < y || event.clientY > bottom) places.close();
      }
    });

    const fullscreenLabel = get("walk-fullscreen-label");
    const board = get("walk-bike");
    const touchVehicle = get("walk-touch-vehicle");
    const speed = get("walk-speed");
    const landscape = matchMedia("(orientation: landscape)");
    // The page can rotate on entry. Native fullscreen still requires a user gesture.
    let landscapeRequested = touchScreen.matches && !filming && pageOptions.get("orientation") !== "portrait";
    let fullscreenPending = false;
    function syncFullscreen() {
      const entered = Boolean(document.fullscreenElement);
      const active = landscapeRequested || entered;
      const label = landscapeRequested ? "退出横屏" : entered ? "退出全屏" :
        touchScreen.matches ? "横屏漫游" : "切换全屏";
      const rotatePage = landscapeRequested && !landscape.matches;
      if (rotated() !== rotatePage) {
        closeToolOptions();
        document.documentElement.toggleAttribute("data-roam-rotated", rotatePage);
      }
      document.documentElement.toggleAttribute("data-roam-landscape", rotatePage || (touchScreen.matches && landscape.matches));
      fullscreen.hidden = !active && !document.fullscreenEnabled && !touchScreen.matches;
      fullscreen.title = label;
      fullscreen.setAttribute("aria-label", label);
      fullscreen.setAttribute("aria-pressed", String(active));
      fullscreenLabel.textContent = active ? "退出" : "横屏";
    }
    function leaveLandscape() {
      if (!landscapeRequested) return;
      landscapeRequested = false;
      syncFullscreen();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
    fullscreen.addEventListener("click", async () => {
      if (landscapeRequested) {
        leaveLandscape();
        return;
      }
      if (fullscreenPending) return;
      const mobile = touchScreen.matches;
      if (mobile && !document.fullscreenElement) {
        landscapeRequested = true;
        syncFullscreen();
      }
      if (!document.fullscreenEnabled) return;
      fullscreenPending = true;
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
          return;
        }
        await document.documentElement.requestFullscreen();
        if (landscapeRequested) screen.orientation?.lock?.("landscape").catch(() => {});
        else if (mobile) await document.exitFullscreen();
      } catch {
        if (!landscapeRequested) fullscreen.title = "当前浏览器无法切换全屏";
      } finally {
        fullscreenPending = false;
      }
    });
    document.addEventListener("fullscreenchange", () => {
      if (!document.fullscreenElement) landscapeRequested = false;
      syncFullscreen();
    });
    function syncTouchControls() {
      if (touchScreen.matches) touchVehicle.append(board);
      else speed.before(board);
      placeFullscreenControl();
      syncFullscreen();
    }
    touchScreen.addEventListener("change", syncTouchControls);
    landscape.addEventListener("change", syncFullscreen);
    syncTouchControls();

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || loading.active || document.querySelector("dialog[open]") ||
          document.fullscreenElement || event.target.closest?.("select, input, textarea, [contenteditable]")) return;
      if (activeToolOptions) closeToolOptions(true);
      else if (shell.dataset.landmarks !== "closed") setTray("closed", trayTrigger);
      else if (shell.dataset.tools === "open") setTools(false, true);
      else if (mode === "walk") openOverview();
      else return;
      event.preventDefault();
    });

    return function closeTransientPanels() {
      closeToolOptions();
      if (places.open) places.close();
      if (controlsGuide.open) controlsGuide.close();
      if (shell.dataset.landmarks === "preview" || !hover.matches) setTray("closed");
    };
  }

  let closeTransientPanels;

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
    closeTransientPanels = setupPanels(openOverview);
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
      if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || document.querySelector("dialog[open]") || loading.active ||
          event.target.closest?.("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      openPlaces();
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

    const waterLabels = new Map([
      ["wensi-lake", "文思湖"], ["north-gate", "北大门"], ["hydro", "水电基石广场"],
      ["qiusuo", "求索溪"], ["lianxin-lake", "莲心湖"],
    ]);
    for (const [id, name] of waterLabels) {
      const place = locate.get(id);
      if (!place) continue;
      const [x, y] = id === "hydro" ? campus.hydroCourt : [place.x, place.y];
      const [px, py] = mapPoint(x, y);
      const pin = make("button", "water-map-pin", name);
      pin.type = "button";
      pin.dataset.poi = id;
      pin.style.left = `${px / map.width * 100}%`;
      pin.style.top = `${py / map.height * 100}%`;
      pin.setAttribute("aria-pressed", String(place === selected));
      pin.addEventListener("click", () => choose(place, true));
      waterPins.set(id, pin);
      get("mini-map-labels").append(pin);
    }

    describe(selected);
    const total = get("poi-count");
    if (total) total.textContent = campus.landmarks.length;
    listPlaces();
    updateRouteControls();
    topView.addEventListener("click", () => {
      const next = mode === "top" ? "overview" : "top";
      changeScene(next === "top" ? "正在打开校园俯视图" : "正在打开校园沙盘", () => showMode(next), loadOverview);
    });
    walkView.addEventListener("click", () => {
      if(mode!=="walk" && walkEntries.has(selected.id)) enterWalkAt(walkEntries.get(selected.id)[1]);
      else if(mode!=="walk") changeScene("正在打开地面漫游", () => showMode("walk"));
    });
    async function openOverview() {
      if (mode === "overview" || loading.active) return;
      if (mode === "top") {
        await changeScene("正在打开校园沙盘", () => showMode("overview"), loadOverview);
        return;
      }
      await changeScene("正在打开校园沙盘", () => {
        showMode("overview", false);
        const stop=walk?.stop??"";
        if (stop === "hydro" || stop.startsWith("hydro-")) choose(locate.get("hydro"));
        else if (["gym-front", "gym-entry", "gym-court"].includes(stop)) choose(locate.get("gymnasium"));
        else if (walk.atNorthGate) choose(locate.get("north-gate"));
        else if (Object.hasOwn(window.CampusLibraryLobby.stops, stop)) choose(locate.get("library"));
        else if (Object.hasOwn(window.CampusBioForecourt.stops, stop)) choose(locate.get("bio-materials"));
        else if (["qiusuo-blossom", "qiusuo-blossom-path"].includes(stop)) choose(locate.get("qiusuo"));
        else if (Object.hasOwn(window.CampusWalkLandscape.humanities.stops, stop)) choose(locate.get("humanities"));
        else if (Object.hasOwn(window.CampusWalkLandscape.xinyuan.stops, stop)) choose(locate.get("xinyuan"));
        else if (["south-gate", "south-gate-outside"].includes(stop)) choose(locate.get("south-gate"));
        else if (Object.hasOwn(window.CampusSouthApproach.westGate.stops, stop)) choose(locate.get("west-second-gate"));
        else if (Object.hasOwn(window.CampusXilingJunction.stops, stop)) choose(locate.get("xiling-second-road"));
      }, loadOverview);
    }
    onTap(overview, openOverview);
    get("reset-view").addEventListener("click", () => {
      routeStep = -1;
      pauseRoute();
      changeScene("正在打开校园沙盘", () => showMode("overview"), loadOverview);
    });
    get("zoom-in").addEventListener("click", () => zoomMap(1.25));
    get("zoom-out").addEventListener("click", () => zoomMap(1 / 1.25));
    get("map-selection").addEventListener("click", () => {
      const entry = walkEntries.get(selected.id);
      if (entry) enterWalkAt(entry[1]);
      else openPlaces(get("close-places"));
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
    function withTourScene(action) {
      if (loading.active) return;
      if (mode === "walk") {
        changeScene("正在打开校园沙盘", () => showMode("overview", false), loadOverview)
          .then((ready) => { if (ready) action(); });
      } else {
        if (places.open) places.close();
        action();
      }
    }
    routeToggle.addEventListener("click", () => {
      if (playing) return pauseRoute();
      withTourScene(() => {
        playing = true;
        startRouteStep(routeStep < 0 || routeStep === track.length - 1 ? 0 : routeStep);
      });
    });
    routePrev.addEventListener("click", () => {
      pauseRoute();
      withTourScene(() => startRouteStep(Math.max(0, routeStep - 1)));
    });
    routeNext.addEventListener("click", () => {
      pauseRoute();
      withTourScene(() => startRouteStep(Math.min(track.length - 1, routeStep + 1)));
    });
    get("pause-tour").addEventListener("click", pauseRoute);
    map.addEventListener("click", (event) => {
      if (!controls || mode === "walk") return;
      const [u, v] = canvasPoint(map, event);
      const x = left + u * (right - left);
      const y = top + v * (bottom - top);
      if (x >= left && x <= right && y >= top && y <= bottom) focusPoint(x, y, Math.max(camera.zoom, 1.25));
    });
    insetMedia.addEventListener("change", refreshMapInset);
  }

  function choose(place, focus = false, fromRoute = false) {
    if (!fromRoute) pauseRoute();
    selected = place;
    describe(place);
    for (const row of poiList.querySelectorAll(".poi-row")) row.setAttribute("aria-pressed", String(row.dataset.poi === place.id));
    for (const [id, marker] of markers) marker.setAttribute("aria-pressed", String(id === place.id));
    for (const [id, marker] of waterPins) marker.setAttribute("aria-pressed", String(id === place.id));
    campusScene?.mark(place);
    minimapDirty = true;
    needsRender = true;
    if (focus && mode === "walk") {
      const entry = walkEntries.get(place.id);
      if (entry && !fromRoute) enterWalkAt(place.id === "qiusuo" ? "river" : entry[1]);
      else changeScene("正在打开校园沙盘", () => {
        showMode("overview", false);
        focusPoint(place.x, place.y, 2.25);
      }, loadOverview);
      return;
    }
    if (mode !== "walk") updateMapSelection();
    if (focus) focusPoint(place.x, place.y, mode === "top" ? 1.9 : 2.25);
  }

  function updateMapSelection() {
    const entry = walkEntries.get(selected.id);
    const photo = get("map-selection-image");
    const source = entry && previews.get(entry[1]);
    get("map-selection-name").textContent = selected.name;
    get("map-selection-action").textContent = entry ? "进入漫游" : "查看地点";
    if (source && shell.dataset.tools === "open") {
      photo.src = source;
      photo.hidden = false;
    } else photo.hidden = true;
    for (const button of tray.querySelectorAll("[data-walk-stop]")) {
      button.setAttribute("aria-pressed", String(button.dataset.walkStop === entry?.[1]));
    }
  }

  function updateRouteControls() {
    const at = track[routeStep];
    routeToggle.setAttribute("aria-pressed", String(playing));
    const action = routeToggle.querySelector("[data-route-label]") || routeToggle;
    action.textContent = playing ? "暂停路线" : "播放路线";
    routeStatus.textContent = at ? `${routeStep + 1}/${track.length} · ${at.name}` : `${track.length} 站 · 校园导览`;
    get("map-tour").hidden = !playing || mode === "walk";
    mapHud.dataset.touring = String(playing && mode !== "walk");
    get("map-tour-stop").textContent = routeStatus.textContent;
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
    const bounds = {width: viewport.clientWidth, height: viewport.clientHeight};
    if (!bounds.width || !bounds.height) return;
    renderer.getSize(renderSize);
    if (bounds.width === renderSize.x && bounds.height === renderSize.y) return;
    const ratio = bounds.width / bounds.height;
    const height = Math.max(1020, (ratio < 1 ? 1460 : 1420) / ratio);
    camera.left = -height * ratio / 2;
    camera.right = height * ratio / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    if (insetMedia.matches) {
      camera.setViewOffset(bounds.width, bounds.height, -Math.round(bounds.width * .12), 20, bounds.width, bounds.height);
    } else camera.clearViewOffset();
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

  function zoomMap(scale) {
    if (!controls || mode === "walk") return;
    const target = controls.target.clone();
    const offset = camera.position.clone().sub(target);
    const zoom = T.MathUtils.clamp(camera.zoom * scale, controls.minZoom, controls.maxZoom);
    moveCamera(target, offset, zoom);
  }

  function reportSceneFailure(failure) {
    loading.fail("三维场景暂时无法显示，请重新加载。");
    console.error(failure);
  }

  async function changeScene(message, update, prepare, build, destination = "") {
    if (loading.failed) return false;
    const request = ++sceneChange;
    const current = () => request === sceneChange;
    const focused = document.activeElement;
    closeTransientPanels();
    walk.cancelPending();
    loading.stage(message, true, destination);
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
      const fallback = toolsTrigger.hidden ? (mode === "walk" ? walkView : overview) : toolsTrigger;
      const nextFocus = focused?.getClientRects().length && !focused.closest("[hidden], [inert]") &&
        focused !== document.body ? focused : fallback;
      nextFocus.focus({ preventScroll: true });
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
      current => walk.prepareStop(stop,current,message=>loading.stage(message,true)), name);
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
    placeFullscreenControl();
    const walking = mode === "walk";
    for (const [key, button] of [["overview", overview], ["top", topView], ["walk", walkView]]) {
      button.setAttribute("aria-pressed", String(mode === key || (key === "overview" && mode === "top")));
    }
    walkHud.hidden = !walking;
    mapHud.hidden = walking;
    viewport.dataset.walk = String(walking);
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
    const viewName = mode === "top" ? "校园俯视图" : "校园沙盘";
    get("map-title").textContent = get("compact-place").textContent = viewName;
    updateMapSelection();
    refreshMapInset();
    if (mode === "top") {
      moveCamera(boundsCenter, new T.Vector3(0, cameraDistance, 0.08), insetMedia.matches ? .82 : .95, animate);
    } else {
      moveCamera(boundsCenter, overviewOffset, insetMedia.matches ? .81 : 1, animate);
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
    ctx.fillStyle = "#e0e5ce";
    ctx.fillRect(0, 0, map.width, map.height);

    path(campus.boundary, true);
    ctx.fillStyle = "#d6dfc1";
    ctx.fill();
    ctx.strokeStyle = "#809c89";
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#f1ebd8";
    for (const road of campus.roads.filter((item) => item.kind !== "path")) {
      path(road.points);
      ctx.stroke();
    }
    ctx.fillStyle = "#377c80";
    ctx.strokeStyle = "#377c80";
    for (const water of campus.waters) {
      path(water.points, !water.width);
      if (water.width) ctx.stroke();
      else ctx.fill();
    }
    ctx.fillStyle = "#9ea88f";
    for (const building of campus.buildings) {
      const [x, y] = mapPoint(building.x, building.y);
      ctx.fillRect(x - 3, y - 2, 6, 4);
    }
  }

  function refreshMapInset() {
    if (!insetMedia.matches || mode === "walk" || shell.dataset.tools !== "open") return;
    if (!minimapStarted) {
      minimapStarted = true;
      minimapBase();
      const artwork = new Image();
      artwork.onload = () => {
        mapBase.getContext("2d").drawImage(artwork, 0, 0, map.width, map.height);
        minimapDirty = true;
        refreshMapInset();
      };
      artwork.src = "assets/interface/campus-water-map.webp";
    }
    if (minimapDirty) drawMinimap();
  }

  function drawMinimap() {
    mapContext.drawImage(mapBase, 0, 0);
    const x = controls ? controls.target.x + midpoint[0] : midpoint[0];
    const y = controls ? controls.target.z + midpoint[1] : midpoint[1];
    const [u, v] = mapPoint(x, y);
    if (u >= 3 && u <= map.width - 3 && v >= 3 && v <= map.height - 3) {
      mapContext.lineWidth = 2;
      mapContext.strokeStyle = "#32594b";
      mapContext.strokeRect(u - 12, v - 9, 24, 18);
    }
    if (selected) {
      const [a, b] = mapPoint(selected.x, selected.y);
      mapContext.beginPath();
      mapContext.arc(a, b, 6, 0, Math.PI * 2);
      mapContext.fillStyle = "#9a463e";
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
      const [x, y] = canvasPoint(viewport, event);
      pointer.set(x * 2 - 1, 1 - y * 2);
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
    refreshMapInset();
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
    const rendering={antialias:true,alpha:true,powerPreference:"high-performance"};
    try {
      renderer = new T.WebGLRenderer(rendering);
    } catch {
      loading.fail("无法启动三维场景。请重新加载，或使用支持 WebGL 的浏览器。");
      return;
    }
    const gl=renderer.getContext(),info=gl.getExtension("WEBGL_debug_renderer_info");
    const softwareRenderer=Boolean(info && /swiftshader|llvmpipe|lavapipe|\bwarp\b|basic render driver|software rasterizer/i
      .test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
    if(softwareRenderer && gl.getContextAttributes()?.antialias) {
      // Multisampling is fixed when creating the WebGL context and is expensive in software.
      let simplerRenderer;
      try { simplerRenderer=new T.WebGLRenderer({...rendering,antialias:false}); } catch {}
      if(simplerRenderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer=simplerRenderer;
      }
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
    controls = new T.OrbitControls(camera, renderer.domElement,
      event => rotated() ? {x: event.clientY, y: -event.clientX} : null);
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

    walk = window.CampusWalk.create(renderer, enterWalkAt, updateWalkHeading, softwareRenderer, onTap);
    setupToolOptions();
    moveCamera(boundsCenter, overviewOffset, 1, false);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    connectPick();
    const walkStopFromHash = () => location.hash.slice(1);
    const requestedStop = filming ? "north-avenue" : (walkStopFromHash() || "north-gate");
    if (window.CampusWalk.needsCampus(requestedStop)) {
      loading.stage("正在加载校内漫游", false, stationNames.get(requestedStop));
    }
    await prepareWalkStop(requestedStop, loading.progress);
    const initialStop = window.CampusWalk.hasStop(requestedStop) ? requestedStop : "north-gate";
    const initialName = window.CampusWalk.stopName(initialStop);
    loading.stage("正在生成入口场景", false, initialName);
    await afterPaint();
    await walk.prepareStop(initialStop, () => true, loading.stage);
    showWalkAt(initialStop);
    if (filming) {
      loading.stage("正在准备校园航拍");
      observer.disconnect();
      walk.setActive(false);
      await window.loadCampusAsset("src/north-rain-flight.js?v=8691353a");
      const flight = await walk.createRainFlight(flightMode,loading.stage);
      await flight.mount();
      viewport.dataset.ready = "true";
      loading.ready();
      return;
    }
    await walk.preparePerspective(() => loading.stage("正在加载漫游角色"));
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
