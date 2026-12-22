(() => {
  const T = window.THREE;
  const {bicycle, metresPerUnit} = window.CampusWalkActors;
  const sedan = window.CampusWalkSedan;
  const modelLibrary = window.CampusWalkVehicleModels;
  const bikeReach = 2.04;
  const wheelOffset = .55 / metresPerUnit;
  const twoWheels = {halfLength:.29,halfWidth:.158,axle:wheelOffset,reverse:1.05,brake:8.4,coast:1.38};
  const profiles = {
    bicycle:{...twoWheels,name:"自行车",board:"骑自行车",max:3.05,acceleration:2.16},
    electric:{...twoWheels,name:"共享电动车",board:"骑共享电动车",max:3.70,acceleration:2.78,boost:5.55},
    sedan:{name:"小轿车",board:"驾驶小轿车",halfLength:sedan.halfLength,halfWidth:sedan.halfWidth,
      axle:sedan.axle,max:6.2,acceleration:4.0,boost:9.4,reverse:1.85,brake:11.4,coast:1.65},
  };
  const bikesAtStart = [
    {electric: false, north: true, x: 1.10, z: 9.05, heading: Math.PI * .5},
    {electric: true, north: true, x: -1.37, z: 9.05, heading: -Math.PI * .5},
    {electric: true, north: true, x: 10.50, z: 3.15, heading: 0},
    {electric: false, north: false, x: -62.05, z: 3.81, heading: -Math.PI * .5},
  ];
  const carsAtStart = [{kind:"sedan",north:true,x:21.28,z:38.32,heading:-Math.PI/3}];

  function newVehicle(station) {
    const kind = station.kind ?? (station.electric ? "electric" : "bicycle");
    return {...station, kind, profile:profiles[kind], model:null, speed:0, steer:0, dropHeight:0};
  }

  function signedClearance(px,pz,parked,mover,heading) {
    const dx = px-parked.x, dz = pz-parked.z, direction = parked.heading;
    const cos = Math.cos(direction), sin = Math.sin(direction);
    const lateral = Math.abs(dx*cos+dz*sin), axial = Math.abs(dx*sin-dz*cos);
    const width = parked.kind==="sedan" ? parked.profile.halfWidth : .12;
    const length = parked.kind==="sedan" ? parked.profile.halfLength : wheelOffset;
    if (mover?.kind==="sedan") {
      // Test both sets of axes for the two oriented vehicle footprints.
      const {halfWidth:w,halfLength:l} = mover.profile;
      const c = Math.abs(Math.cos(heading-direction)), s = Math.abs(Math.sin(heading-direction));
      return Math.max(lateral-width-w*c-l*s, axial-length-w*s-l*c,
        Math.abs(dx*Math.cos(heading)+dz*Math.sin(heading))-w-width*c-length*s,
        Math.abs(dx*Math.sin(heading)-dz*Math.cos(heading))-l-width*s-length*c)-.065;
    }
    const u = lateral-(parked.kind==="sedan"?width:0), v = axial-length;
    return Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v))-(mover ? .41 : .223);
  }

  function create(camera, viewport) {
    const perspective = document.getElementById("walk-perspective");
    const perspectiveText = perspective.querySelector("span");
    const sprint = document.getElementById("walk-sprint");
    const sprintText = sprint.querySelector("span");
    const board = document.getElementById("walk-bike");
    const boardText = document.getElementById("walk-bike-label");
    const speedLabel = document.getElementById("walk-speed");
    const speedValue = document.getElementById("walk-speed-value");
    const reversing = document.getElementById("walk-reversing");
    const recovery = document.getElementById("walk-bike-recover");
    const recoveryHelp = document.getElementById("walk-bike-help");
    const notice = document.getElementById("walk-bike-notice");
    const chase = new T.PerspectiveCamera(60, 1, .043, camera.far);
    chase.name = "跟随视角";
    chase.userData = camera.userData;
    const cabin = new T.PerspectiveCamera(66,1,.025,camera.far);
    cabin.name = "驾驶视角";
    cabin.userData = camera.userData;
    const target = new T.Vector3();
    const vehicles = [...bikesAtStart,...carsAtStart].map(newVehicle);
    const drops = window.CampusWalkAirdrop.create();
    const visuals = new Map(), pending = new Map(), retryAt = new Map();
    let person, mounted, third = false, sprinting = false, facing = 0, wishFacing = 0;
    let cameraDistance = 0, settling = false, noticeTimer;

    function prepareVisual(kind,warm,onChange) {
      if (visuals.has(kind)) return Promise.resolve();
      if (pending.has(kind)) return pending.get(kind);
      const worker = modelLibrary.load(kind).then(async template=>{
        const model = modelLibrary.make(kind,template);
        await warm(model.root);
        visuals.set(kind,{template,model});
        retryAt.delete(kind);
        onChange();
      }).catch(error=>{
        retryAt.set(kind,performance.now()+8000);
        onChange();
        throw error;
      }).finally(()=>pending.delete(kind));
      pending.set(kind,worker);
      return worker;
    }

    function prepareNearby(north,position,prepare) {
      if (pending.size) return;
      let closest = 15, kind;
      for (const vehicle of vehicles) {
        if (vehicle.north!==north || visuals.has(vehicle.kind) || performance.now()<(retryAt.get(vehicle.kind)??0)) continue;
        const distance = Math.hypot(position.x-vehicle.x,position.z-vehicle.z);
        if (distance<closest) { kind=vehicle.kind; closest=distance; }
      }
      if (kind) prepare(kind).catch(()=>{});
    }

    function nearest(north, position, floorAt, openAt) {
      if (mounted) return mounted;
      let best, limit = Infinity;
      const ground = floorAt(position.x, position.z);
      for (const vehicle of vehicles) {
        if (vehicle.north !== north || vehicle===drops.active) continue;
        const distance = Math.hypot(vehicle.x-position.x,vehicle.z-position.z);
        const reach = vehicle.kind==="sedan" ? 2.50 : bikeReach;
        if (distance>=limit || distance>=reach || Math.abs(floorAt(vehicle.x,vehicle.z)-ground)>.32) continue;
        if (![.38,.72,1].every(t=>openAt(T.MathUtils.lerp(position.x,vehicle.x,t),T.MathUtils.lerp(position.z,vehicle.z,t)))) continue;
        best = vehicle;
        limit = distance;
      }
      return best;
    }

    function display(near, running, boosting) {
      const label = mounted ? "下车" : near?.profile.board ?? "上车";
      if (boardText.textContent !== label) boardText.textContent = label;
      board.hidden = !near && !mounted;
      speedLabel.hidden = !mounted;
      recovery.hidden = recoveryHelp.hidden = !mounted?.blocked;
      const canBoost = Boolean(mounted?.profile.boost);
      sprint.hidden = Boolean(mounted) && !canBoost;
      const intent = canBoost ? "加速" : "奔跑";
      if (sprintText.textContent!==intent) sprintText.textContent=intent;
      const pressed = String(Boolean(sprinting || boosting || running));
      if (sprint.getAttribute("aria-pressed")!==pressed) sprint.setAttribute("aria-pressed",pressed);
      const travel = mounted ? (mounted.kind==="sedan"?"car":"bike") : running ? "run" : "walk";
      if (viewport.dataset.travel !== travel) viewport.dataset.travel = travel;
      const vehicle = mounted?.kind ?? "";
      if (viewport.dataset.vehicle!==vehicle) viewport.dataset.vehicle=vehicle;
      if (mounted) {
        reversing.hidden = mounted.speed >= -.04;
        const kmh = String(Math.round(Math.abs(mounted.speed) * metresPerUnit * 3.6));
        if (speedValue.textContent !== kmh) speedValue.textContent = kmh;
      }
    }

    function notify(message) {
      clearTimeout(noticeTimer);
      notice.textContent = message;
      notice.hidden = false;
      const hide = () => {
        if (notice.textContent===message) notice.hidden=true;
      };
      noticeTimer = setTimeout(hide,2200);
      return hide;
    }

    function showPerspective(next) {
      third = next;
      cameraDistance = 0;
      settling = false;
      viewport.dataset.perspective = third ? "third" : "first";
      perspective.setAttribute("aria-pressed", String(third));
      perspective.setAttribute("aria-label","第三人称视角");
      perspectiveText.textContent = third ? "第三人称" : "第一人称";
    }

    async function togglePerspective(prepare, onChange) {
      if (perspective.disabled) return;
      if (person) {
        showPerspective(!third);
        onChange();
        return true;
      }
      perspective.disabled = true;
      perspective.setAttribute("aria-busy","true");
      perspectiveText.textContent = "载入人物…";
      try {
        const actor = await window.CampusWalkCharacter.avatar();
        if (viewport.dataset.walk === "true") await prepare(actor.root);
        person = actor;
        showPerspective(viewport.dataset.walk === "true");
        onChange();
        return true;
      } catch (error) {
        perspectiveText.textContent = "重试加载人物";
        perspective.setAttribute("aria-label","人物加载失败，点击重试");
        console.warn("校园角色未能加载",error);
      } finally {
        perspective.disabled = false;
        perspective.removeAttribute("aria-busy");
      }
    }

    function setSprint(value) {
      sprinting = value;
      sprint.setAttribute("aria-pressed", String(value));
    }

    function mount(bike) {
      mounted = bike;
      bike.speed = bike.steer = 0;
      bike.blocked = bike.braking = false;
      bike.reverseHold = bike.reverseBlocked = 0;
      setSprint(false);
    }

    function park(north, position) {
      if (!mounted) return;
      Object.assign(mounted, {north,x:position.x,z:position.z,speed:0,steer:0,braking:false,settled:false});
      mounted = null;
      setSprint(false);
    }

    function conflicts(north, position, x, z, floorAt, mover=mounted, heading=mover?.heading) {
      for (const vehicle of vehicles) {
        if (vehicle===mover || vehicle.north!==north) continue;
        if (position && !vehicle.model && vehicle!==drops.active) continue;
        const range = vehicle.profile.halfLength+(mover?.profile.halfLength??0)+.48;
        if (Math.abs(x-vehicle.x)>range || Math.abs(z-vehicle.z)>range) continue;
        if (Math.abs(floorAt(x,z)-floorAt(vehicle.x,vehicle.z))>.27) continue;
        const next = signedClearance(x,z,vehicle,mover,heading);
        if (next<0 && (!position || next<signedClearance(position.x,position.z,vehicle,mover,mover?.heading)-.001)) return true;
      }
      return false;
    }

    function launch(kind,site,scene,floor,time) {
      let vehicle = vehicles.find(item=>item.summoned && item.kind===kind && item!==mounted);
      if (!vehicle) {
        vehicle = newVehicle({kind,summoned:true});
        vehicles.push(vehicle);
      }
      Object.assign(vehicle,site,{speed:0,steer:0,settled:false});
      drops.launch(vehicle,scene,floor,time);
    }

    function follow(position, floor, yaw, pitch, openAt, floorAt, dt, airdropTarget) {
      chase.layers.mask = camera.layers.mask;
      const aspect = camera.aspect;
      const narrow = aspect < .78;
      const fov = narrow ? 70 : 58;
      if (chase.aspect !== aspect || chase.fov !== fov) {
        chase.aspect = aspect;
        chase.fov = fov;
        chase.updateProjectionMatrix();
      }
      const fx = Math.sin(yaw), fz = -Math.cos(yaw);
      const elevation = T.MathUtils.clamp(.285 - pitch * .64, .02, .98);
      const car = mounted?.kind==="sedan";
      const length = ((car ? 4.30 : mounted ? 3.02 : 2.64) + (narrow ? .57 : 0)) * Math.cos(elevation);
      const shoulder = narrow ? .21 : .39;
      const dx = -fx * length - fz * shoulder, dz = -fz * length + fx * shoulder;
      let clear = 1;
      for (let part = 1; part <= 12; part++) {
        if (openAt(position.x + dx * part / 12, position.z + dz * part / 12)) continue;
        clear = Math.max(.03, (part - 1.6) / 12);
        break;
      }
      // Shorten at a wall immediately. Extend gradually once there is room behind the player.
      cameraDistance = !cameraDistance || clear < cameraDistance ? clear :
        T.MathUtils.lerp(cameraDistance, clear, 1 - Math.exp(-12 * dt));
      settling = clear - cameraDistance > .011;
      const x = position.x + dx * cameraDistance, z = position.z + dz * cameraDistance;
      const lift = (car ? .97 : .72) + 2.32 * Math.sin(elevation) + .39 * (1 - cameraDistance);
      chase.position.set(x, Math.max(floor + lift, floorAt(x, z) + .46), z);
      if (airdropTarget) target.copy(airdropTarget);
      else target.set(position.x + fx * (1.12 * cameraDistance), floor + .68 + .62 * Math.sin(pitch),
        position.z + fz * (1.12 * cameraDistance));
      chase.lookAt(target);
      return chase;
    }

    function draw(scene, north, position, yaw, pitch, floorAt, openAt, travel, running, dt, airdropTarget) {
      const floor = floorAt(position.x, position.z);
      let riderFloor = floor;
      for (const vehicle of vehicles) {
        const occupied = mounted===vehicle;
        const visible = occupied || (vehicle.north===north && Math.hypot(vehicle.x-position.x,vehicle.z-position.z)<30);
        if (!visible) {
          if (vehicle.model) vehicle.model.root.visible=false;
          continue;
        }
        const car = vehicle.kind==="sedan";
        const detail = visuals.get(vehicle.kind);
        if (detail && !vehicle.model?.root.userData.asset) {
          vehicle.model?.root.removeFromParent();
          vehicle.model = detail.model ?? modelLibrary.make(vehicle.kind,detail.template);
          detail.model = null;
          vehicle.settled = false;
        }
        if (!vehicle.model && (occupied || retryAt.has(vehicle.kind))) {
          vehicle.model = car ? sedan.sedan() : bicycle(vehicle.kind==="electric");
        }
        const model = vehicle.model;
        if (!model) continue;
        model.root.visible = true;
        if (model.root.parent !== scene) scene.add(model.root);
        if (!occupied && vehicle.settled) continue;
        const x = occupied ? position.x : vehicle.x, z = occupied ? position.z : vehicle.z;
        const sin = Math.sin(vehicle.heading), cos = Math.cos(vehicle.heading);
        const {axle,halfWidth} = vehicle.profile;
        const dx = sin*axle, dz = -cos*axle, wx = cos*halfWidth*.84, wz = sin*halfWidth*.84;
        const axleHeight = (a,b) => car ? (floorAt(a+wx,b+wz)+floorAt(a-wx,b-wz))/2 : floorAt(a,b);
        const front = axleHeight(x+dx,z+dz), rear = axleHeight(x-dx,z-dz);
        const elevation = (front + rear) * .5;
        model.root.position.set(x,elevation+vehicle.dropHeight,z);
        model.root.rotation.order = "YXZ";
        model.root.rotation.y = -vehicle.heading;
        model.shadow.visible = vehicle!==drops.active;
        const lean = occupied ? -vehicle.steer*Math.min(car ? .11 : .38,Math.abs(vehicle.speed)*(car ? .019 : .13)) : 0;
        model.pose(occupied?travel:0,vehicle.steer,Math.atan2(front-rear,2*axle),lean,occupied,occupied&&!third,vehicle);
        vehicle.settled = !occupied && vehicle!==drops.active;
        if (occupied) riderFloor = elevation;
      }

      if (!third) {
        if (person) person.root.visible = false;
        if (mounted?.kind==="sedan") {
          const aspect=camera.aspect;
          if (cabin.aspect!==aspect) {
            cabin.aspect=aspect;
            cabin.fov=aspect<.78?73:66;
            cabin.updateProjectionMatrix();
          }
          cabin.layers.mask=camera.layers.mask;
          mounted.model.eye.getWorldPosition(cabin.position);
          cabin.quaternion.copy(camera.quaternion);
          return cabin;
        }
        return camera;
      }
      if (person.root.parent !== scene) scene.add(person.root);
      person.root.visible = true;
      person.root.position.set(position.x, riderFloor, position.z);
      const angle = wishFacing - facing;
      facing += Math.atan2(Math.sin(angle), Math.cos(angle)) * (dt ? 1 - Math.exp(-19 * dt) : 1);
      person.root.rotation.y = -(mounted?.heading ?? facing);
      if (mounted?.kind==="sedan") person.drive(mounted.model);
      else if (mounted) person.ride(mounted.model);
      else person.walk(travel, running, dt);
      return follow(position, riderFloor, yaw, pitch, openAt, floorAt, dt, airdropTarget);
    }

    function hide() {
      if (person) person.root.visible = false;
      for (const vehicle of vehicles) if (vehicle.model) vehicle.model.root.visible = false;
    }

    return {nearest, display, notify, togglePerspective, setSprint, mount, park, conflicts, launch, drops, draw, hide,
      prepareVisual,prepareNearby,hasVisual:kind=>visuals.has(kind),
      face(heading, snap = false) {
        wishFacing = heading;
        if (snap) { facing = heading; cameraDistance = 0; }
      },
      get mounted() { return mounted; },
      get sprinting() { return sprinting; },
      get third() { return third; },
      get settling() { return settling; },
    };
  }

  window.CampusWalkMobility = {create,profiles};
})();
