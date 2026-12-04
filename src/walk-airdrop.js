(() => {
  const T = window.THREE;
  const height = 6.2;
  const skySampleHeight = 27;
  const fallTime = 1120, settleTime = 1430;
  const corners = [[0,0],[-.79,-.78],[.79,-.78],[-.79,.78],[.79,.78]];

  function skyProbe(scene) {
    const ray = new T.Raycaster(), down = new T.Vector3(0,-1,0), origin = new T.Vector3();
    const hits = [], obstacles = [];
    scene.updateMatrixWorld(true);
    scene.traverseVisible(mesh=>{
      if (!mesh.isMesh || !mesh.layers.test(ray.layers)) return;
      const geometry = mesh.geometry;
      if (!mesh.boundingSphere && !geometry.boundingSphere) geometry.computeBoundingSphere();
      const bounds = (mesh.boundingSphere ?? geometry.boundingSphere).clone().applyMatrix4(mesh.matrixWorld);
      obstacles.push({mesh,bounds});
    });
    return (x,z,floor,heading,vehicle) => {
      const sin = Math.sin(heading), cos = Math.cos(heading);
      for (const [side,along] of corners) {
        const u = side*vehicle.halfWidth, v = along*vehicle.halfLength;
        const px = x+u*cos+v*sin, pz = z+u*sin-v*cos;
        origin.set(px,floor+skySampleHeight,pz);
        ray.set(origin,down);
        ray.far = skySampleHeight-.28;
        for (const {mesh,bounds} of obstacles) {
          if (Math.abs(px-bounds.center.x)>bounds.radius || Math.abs(pz-bounds.center.z)>bounds.radius ||
              bounds.center.y+bounds.radius<floor+.28 || bounds.center.y-bounds.radius>origin.y) continue;
          hits.length = 0;
          ray.intersectObject(mesh,false,hits);
          if (hits.length) return false;
        }
      }
      return true;
    };
  }

  function marker() {
    const root = new T.Group();
    root.name = "车辆空投落点";
    root.rotation.x = -Math.PI/2;
    const outer = new T.MeshBasicMaterial({color:0x83e9cc,transparent:true,depthWrite:false});
    const inner = outer.clone();
    root.add(new T.Mesh(new T.RingGeometry(.935,.98,48,1),outer));
    root.add(new T.Mesh(new T.RingGeometry(.60,.624,48,1),inner));
    return {root, update(seconds,radius,fade) {
      root.scale.setScalar(radius*(1+.10*Math.sin(seconds*7)));
      outer.opacity=.72*fade;
      inner.opacity=.34*fade;
    }};
  }

  function create() {
    let active, cue;

    function launch(vehicle, scene, floor, time) {
      cue ??= marker();
      scene.add(cue.root);
      cue.root.position.set(vehicle.x,floor+.024,vehicle.z);
      cue.update(0,vehicle.profile.halfLength+.32,1);
      vehicle.dropHeight=height;
      active={vehicle,time};
    }

    function advance(time, onLand) {
      if (!active) return false;
      const {vehicle,time:from} = active;
      const elapsed = Math.max(0,time-from);
      const t = Math.min(1,elapsed/fallTime);
      const after = T.MathUtils.clamp((elapsed-fallTime)/(settleTime-fallTime),0,1);
      vehicle.dropHeight=height*(1-t*t)+.105*Math.sin(Math.PI*after)*(1-after);
      cue.update(elapsed/1000,vehicle.profile.halfLength+.32,1-after);
      if (elapsed>=fallTime && !active.landed) {
        active.landed = true;
        onLand?.(vehicle);
      }
      if (elapsed>=settleTime) {
        vehicle.dropHeight=0;
        vehicle.settled=false;
        cue.root.removeFromParent();
        active=null;
      }
      return true;
    }

    return {launch,advance,get active(){return active?.vehicle;}};
  }

  window.CampusWalkAirdrop = {create, skyProbe};
})();
