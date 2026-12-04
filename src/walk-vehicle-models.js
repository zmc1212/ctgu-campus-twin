(() => {
  const T = window.THREE;
  const {contact,metresPerUnit} = window.CampusWalkActors;
  const sources = {
    bicycle:["city-bike","校园自行车","012a2e49"],
    electric:["electric-bike","校园共享电动车","16e9af60"],
    sedan:["sport-sedan","校园小轿车","0efa9eda"],
  };
  const xAxis = new T.Vector3(1,0,0), yAxis = new T.Vector3(0,1,0), zAxis = new T.Vector3(0,0,1);

  async function load(kind) {
    const [slug,,version] = sources[kind];
    await Promise.all([
      window.loadCampusAsset("vendor/GLTFLoader.js?v=b2edda92"),
      window.loadCampusAsset(`assets/mobility/${slug}.js?v=${version}`),
    ]);
    const raw = atob(window.CampusVehicleGLB[slug]), bytes = new Uint8Array(raw.length);
    for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    const buffer = await new Response(stream).arrayBuffer();
    const gltf = await new T.GLTFLoader().parseAsync(buffer,"");
    delete window.CampusVehicleGLB[slug];
    return gltf.scene;
  }

  function partNamed(group,name) {
    const part = group.getObjectByName(name);
    if (!part) throw new Error("车辆模型部件缺失 "+name);
    return part;
  }

  function materialBox(group,pattern) {
    const frame = group.matrixWorld.clone().invert(), bounds = new T.Box3(), piece = new T.Box3();
    const transform = new T.Matrix4();
    group.traverse(mesh=>{
      if (!mesh.isMesh || !pattern.test(mesh.material.name)) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      transform.multiplyMatrices(frame,mesh.matrixWorld);
      bounds.union(piece.copy(mesh.geometry.boundingBox).applyMatrix4(transform));
    });
    if (bounds.isEmpty()) throw new Error("无法定位车辆接触点 "+pattern);
    return bounds;
  }

  function make(kind,template) {
    const [slug,name] = sources[kind];
    const car = kind==="sedan";
    const shared = kind==="electric";
    const root = new T.Group(), frame = new T.Group(), asset = template.clone(true);
    root.name = name;
    root.userData.asset = slug;
    root.scale.setScalar(1/metresPerUnit);
    root.add(frame);
    frame.add(asset);
    asset.rotation.y = Math.PI;
    if (car) asset.scale.setScalar(.95);
    const shadow = contact(root,car?2.45:.88,car?5.45:2.13);
    root.updateMatrixWorld(true);
    const rotation = new T.Quaternion(), point = new T.Vector3();
    const inFrame = (node,pos) => frame.worldToLocal(node.localToWorld(point.set(...pos))).toArray();
    const couple = {root,shadow,pitch:0,lean:0};
    let spin = 0;

    if (!car) {
      const fork = partNamed(asset,"Fork"), restFork = fork.quaternion.clone();
      const stand = partNamed(asset,"Kickstand");
      const wheelNames = shared ? ["Wheel_Front","Wheel_Rear"] : ["Front_Wheel","Rear_Wheel"];
      const wheels = wheelNames.map(name=>partNamed(asset,name));
      const restWheels = wheels.map(wheel=>wheel.quaternion.clone());
      const saddleBox = materialBox(frame,/^Saddle/);
      const saddle = saddleBox.getCenter(new T.Vector3());
      const wheelRadius = wheels[1].getWorldPosition(point).y*metresPerUnit;
      couple.seat = [0,saddleBox.max.y+.049,saddle.z+(shared?-.021:.019)];
      let movePedals;
      if (shared) {
        const leftGrip = partNamed(fork,"Grip_L"), rightGrip = partNamed(fork,"Grip_R");
        const footboard = partNamed(asset,"Footboard");
        couple.grip = side => inFrame(side<0?leftGrip:rightGrip,[0,0,0]);
        couple.footrest = side => inFrame(footboard,[-side*.103,0,0]);
      } else {
        const crank = partNamed(asset,"Crank"), restCrank = crank.quaternion.clone();
        const pedals = ["Pedal_L","Pedal_R"].map(name=>partNamed(asset,name));
        const restPedals = pedals.map(pedal=>pedal.quaternion.clone());
        const gripBox = materialBox(fork,/^Grip/);
        const gripCenter = gripBox.getCenter(new T.Vector3()), gripWidth = gripBox.max.x-.048;
        let crankPhase = .89;
        couple.grip = side => inFrame(fork,[-side*gripWidth,gripCenter.y,gripCenter.z]);
        couple.pedal = side => inFrame(pedals[side<0?0:1],[0,.022,0]);
        movePedals = distance => {
          crankPhase=(crankPhase+Math.max(0,distance)*metresPerUnit*1.49)%(2*Math.PI);
          crank.quaternion.copy(restCrank).multiply(rotation.setFromAxisAngle(xAxis,crankPhase));
          pedals.forEach((pedal,i)=>pedal.quaternion.copy(restPedals[i]).multiply(rotation.setFromAxisAngle(xAxis,-crankPhase)));
        };
      }
      couple.pose = (distance,steer,pitch,lean,occupied,_inside,vehicle) => {
        couple.pitch=pitch; couple.lean=lean;
        frame.rotation.set(pitch,0,lean);
        stand.visible=!occupied && !vehicle.dropHeight;
        spin=(spin+distance*metresPerUnit/wheelRadius)%(2*Math.PI);
        fork.quaternion.copy(restFork).multiply(rotation.setFromAxisAngle(yAxis,-steer));
        wheels.forEach((wheel,i)=>wheel.quaternion.copy(restWheels[i]).multiply(rotation.setFromAxisAngle(xAxis,spin)));
        movePedals?.(distance);
      };
      return couple;
    }

    const wheels = ["FL","FR","RL","RR"].map(end=>partNamed(asset,"Wheel_"+end));
    const restWheels = wheels.map(wheel=>wheel.quaternion.clone()), roll = new T.Quaternion();
    const steering = partNamed(asset,"Steering_Wheel"), restSteering = steering.quaternion.clone();
    const glass = new Map(), brake = new Set(), changes = new Map();
    asset.traverse(mesh=>{
      if (!mesh.isMesh || !/^(Glass|LED_Red)(\.|$)/.test(mesh.material.name)) return;
      const original = mesh.material;
      if (!changes.has(original)) changes.set(original,original.clone());
      mesh.material = changes.get(original);
      if (original.name.startsWith("Glass")) glass.set(mesh.material,original.opacity);
      else brake.add(mesh.material);
    });
    const driverX = -steering.position.x*asset.scale.x;
    const eye = new T.Object3D();
    eye.position.set(driverX,1.154,.03);
    frame.add(eye);
    couple.eye = eye;
    couple.seat = [driverX,.54,.256];
    couple.grip = side => inFrame(steering,[-side*.133,.067,-.008]);
    couple.pose = (distance,steer,pitch,lean,occupied,inside,vehicle) => {
      couple.pitch=pitch; couple.lean=lean;
      frame.rotation.set(pitch,0,lean);
      spin=(spin+distance*metresPerUnit/(.345*asset.scale.x))%(2*Math.PI);
      steering.quaternion.copy(restSteering).multiply(rotation.setFromAxisAngle(zAxis,steer*2.55));
      roll.setFromAxisAngle(xAxis,spin);
      for (let i=0;i<wheels.length;i++) {
        wheels[i].quaternion.copy(rotation.setFromAxisAngle(yAxis,i<2?-steer:0)).multiply(roll).multiply(restWheels[i]);
      }
      for (const [material,opacity] of glass) material.opacity=inside ? opacity*.67 : opacity;
      for (const material of brake) material.emissiveIntensity=occupied && vehicle.braking ? 2.55 : 1;
    };
    return couple;
  }

  window.CampusWalkVehicleModels = {load,make};
})();
