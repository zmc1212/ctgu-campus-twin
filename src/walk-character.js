(() => {
  const T = window.THREE;
  const {contact, metresPerUnit} = window.CampusWalkActors;
  let loading;

  function avatar() {
    loading ??= Promise.all([
      window.loadCampusAsset("vendor/GLTFLoader.js?v=b2edda92"),
      window.loadCampusAsset("assets/mobility/remy.js?v=46014f72"),
    ]).then(async () => {
      const decoded = atob(window.CampusRemyGLB);
      const bytes = new Uint8Array(decoded.length);
      for (let i=0; i<bytes.length; i++) bytes[i] = decoded.charCodeAt(i);
      const gltf = await new T.GLTFLoader().parseAsync(bytes.buffer, "");
      const result = rig(gltf.scene, gltf.animations);
      delete window.CampusRemyGLB;
      return result;
    }).catch(error => {
      loading = null;
      throw error;
    });
    return loading;
  }

  function rig(model, clips) {
    const root = new T.Group(), pivot = new T.Group();
    root.name = "校园漫游角色";
    root.userData.character = "Remy";
    root.scale.setScalar(1 / metresPerUnit);
    root.add(pivot);
    pivot.add(model);

    // Mixamo's source rig faces +Z. Campus motion and the bicycle both use -Z.
    model.rotation.y = Math.PI;
    root.updateMatrixWorld(true);
    const bounds = new T.Box3(), vertex = new T.Vector3();
    model.traverse(object => {
      if (!object.isSkinnedMesh) return;
      // The FBX armature imports with its centimetre scale and axis rotation. The
      // unskinned mesh bounds are in a different frame from the standing figure.
      const positions = object.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i++) {
        object.boneTransform(i,vertex.fromBufferAttribute(positions,i));
        bounds.expandByPoint(vertex.applyMatrix4(object.matrixWorld));
      }
    });
    if (bounds.isEmpty()) throw new Error("Remy 缺少蒙皮网格");
    const scale = 1.73 / ((bounds.max.y - bounds.min.y) * metresPerUnit);
    model.scale.setScalar(scale);
    model.position.y = -bounds.min.y * scale * metresPerUnit;
    model.updateMatrixWorld(true);
    const bones = [];
    model.traverse(object => {
      if (object.isBone) bones.push(object);
      // Current animated skin bounds are wider than the bind pose in turns and on the bicycle.
      if (object.isSkinnedMesh) object.frustumCulled = false;
    });
    const bone = name => bones.find(part => part.name.endsWith(name));
    const hips = bone("Hips"), spine = bone("Spine");
    const left = {arm: [bone("LeftArm"), bone("LeftForeArm"), bone("LeftHand")],
      leg: [bone("LeftUpLeg"), bone("LeftLeg"), bone("LeftFoot")]};
    const right = {arm: [bone("RightArm"), bone("RightForeArm"), bone("RightHand")],
      leg: [bone("RightUpLeg"), bone("RightLeg"), bone("RightFoot")]};
    if (![hips, spine, ...left.arm, ...left.leg, ...right.arm, ...right.leg].every(Boolean)) throw new Error("Remy 骨骼不完整");
    const shadow = contact(root,.94,.72);
    const rest = bones.map(part => [part, part.position.clone(), part.quaternion.clone(), part.scale.clone()]);
    const pivotRotation = pivot.getWorldQuaternion(new T.Quaternion()).invert();
    const ankle = new T.Vector3();
    const palmBasis = new T.Matrix4(), palmNormal = new T.Vector3();
    function palmFrame(forward, thumb) {
      palmNormal.crossVectors(forward,thumb).normalize();
      return palmBasis.makeBasis(forward,thumb.crossVectors(palmNormal,forward),palmNormal);
    }
    for (const [side,prefix,sign] of [[left,"Left",-1],[right,"Right",1]]) {
      side.shoe = pivotRotation.clone().multiply(side.leg[2].getWorldQuaternion(new T.Quaternion()));
      side.ankleHeight = pivot.worldToLocal(side.leg[2].getWorldPosition(ankle)).y;
      const wrist = side.arm[2];
      const fingers = name => wrist.worldToLocal(bone(prefix+"Hand"+name+"1").getWorldPosition(new T.Vector3()));
      const forward = fingers("Middle").normalize();
      const thumb = fingers("Index").sub(fingers("Pinky")).normalize();
      side.palm = new T.Quaternion().setFromRotationMatrix(palmFrame(forward,thumb)).invert();
      const curl = thumb.multiplyScalar(sign).applyQuaternion(wrist.getWorldQuaternion(new T.Quaternion()));
      side.fingers = ["Index","Middle","Ring","Pinky"].flatMap(name=>[.44,.84,.65].map((angle,i)=>{
        const joint = bone(prefix+"Hand"+name+(i+1));
        const axis = curl.clone().applyQuaternion(joint.getWorldQuaternion(new T.Quaternion()).invert());
        return {joint,axis,angle};
      }));
    }

    const mixer = new T.AnimationMixer(model);
    const actions = new Map(clips.map(clip=>[clip.name,mixer.clipAction(clip)]));
    if (!actions.has("Walk") || !actions.has("Run")) throw new Error("Remy 缺少行走或奔跑动画");
    let motion, mode;
    const start = new T.Vector3(), joint = new T.Vector3(), end = new T.Vector3();
    const goal = new T.Vector3(), axis = new T.Vector3(), bend = new T.Vector3();
    const current = new T.Vector3(), desired = new T.Vector3(), point = new T.Vector3();
    const frame = new T.Quaternion(), world = new T.Quaternion(), correction = new T.Quaternion();
    const handlebar = new T.Vector3(), handForward = new T.Vector3(), handThumb = new T.Vector3();
    const wristTarget = new T.Vector3();

    function aim(part, child, target) {
      part.getWorldPosition(point);
      child.getWorldPosition(current).sub(point).normalize();
      desired.copy(target).sub(point).normalize();
      correction.setFromUnitVectors(current,desired).multiply(part.getWorldQuaternion(world));
      part.parent.getWorldQuaternion(world).invert();
      part.quaternion.copy(world).multiply(correction);
      part.updateMatrixWorld(true);
    }

    function reach([base,hinge,tip], target, pole) {
      base.getWorldPosition(start);
      hinge.getWorldPosition(joint);
      tip.getWorldPosition(end);
      goal.set(...target);
      pivot.localToWorld(goal);
      const upper = start.distanceTo(joint), lower = joint.distanceTo(end);
      axis.subVectors(goal,start);
      const span = T.MathUtils.clamp(axis.length(),Math.abs(upper-lower)+.0005,upper+lower-.0005);
      axis.normalize();
      bend.set(...pole).applyQuaternion(frame).addScaledVector(axis,-bend.dot(axis)).normalize();
      const along = (span*span + upper*upper - lower*lower)/(2*span);
      joint.copy(start).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-along*along)));
      aim(base,hinge,joint);
      aim(hinge,tip,goal);
    }

    function resetPose(pitch = 0, lean = 0) {
      for (const [part,position,rotation,dimensions] of rest) {
        part.position.copy(position);
        part.quaternion.copy(rotation);
        part.scale.copy(dimensions);
      }
      pivot.rotation.set(pitch,0,lean);
      root.updateMatrixWorld(true);
      pivot.getWorldQuaternion(frame);
    }

    function setMode(next) {
      if (mode === next) return false;
      mode = next;
      root.userData.pose = next;
      if (next !== "walk" && next !== "run") {
        mixer.stopAllAction();
        motion = null;
      }
      shadow.visible = next !== "ride" && next !== "drive";
      return true;
    }

    function idle() {
      if (!setMode("idle")) return;
      resetPose();
      reach(left.arm,[-.238,.77,-.06],[-.36,.1,.8]);
      reach(right.arm,[.242,.784,-.079],[.4,.1,.8]);
    }

    function seat(x,y,z) {
      hips.position.copy(hips.parent.worldToLocal(pivot.localToWorld(goal.set(x,y,z))));
      hips.updateMatrixWorld(true);
    }

    return {
      root,
      walk(travel, running, dt) {
        if (travel < .0006) { idle(); return; }
        const next = running ? "run" : "walk";
        if (setMode(next)) {
          pivot.rotation.set(0,0,0);
          const action = actions.get(running ? "Run" : "Walk").reset().play();
          if (motion) motion.crossFadeTo(action,.16,false);
          motion = action;
        }
        const metresPerSecond = travel * metresPerUnit / Math.max(dt,.016);
        const pace = metresPerSecond / (running ? 3.72 : 1.57);
        motion.setEffectiveTimeScale(T.MathUtils.clamp(pace,.51,2.05));
        mixer.update(Math.max(dt,.016));
      },
      ride(bike) {
        setMode("ride");
        resetPose(bike.pitch,bike.lean);
        seat(...(bike.seat ?? [0,.973,.21]));
        const footrest = bike.footrest;
        // Pitch the chest towards the handlebars while keeping the pelvis over the seat.
        axis.set(1,0,0).applyQuaternion(frame);
        correction.setFromAxisAngle(axis,footrest?-.12:-.36).multiply(spine.getWorldQuaternion(world));
        spine.quaternion.copy(spine.parent.getWorldQuaternion(world).invert()).multiply(correction);
        spine.updateMatrixWorld(true);
        const grips = [-1,1].map(sign=>bike.grip(sign));
        if (footrest) {
          handlebar.fromArray(grips[1]).sub(handThumb.fromArray(grips[0])).normalize();
          handForward.set(0,1,0).cross(handlebar).normalize();
        }
        for (const [i,side] of [left,right].entries()) {
          const sign = i*2-1;
          const [px,py,pz] = footrest ? footrest(sign) : bike.pedal(sign);
          const [hx,hy,hz] = grips[i];
          reach(side.leg,[px,py+(footrest?side.ankleHeight:.036),pz+.074],[sign*(footrest?.43:.17),0,-1]);
          const shoe = side.leg[2];
          correction.copy(frame).multiply(side.shoe);
          shoe.quaternion.copy(shoe.parent.getWorldQuaternion(world).invert()).multiply(correction);
          if (footrest) {
            wristTarget.set(hx,hy+.025,hz).addScaledVector(handForward,-.063);
            reach(side.arm,wristTarget.toArray(),[sign*.65,-.62,.22]);
            const wrist = side.arm[2];
            correction.setFromRotationMatrix(palmFrame(handForward,handThumb.copy(handlebar).multiplyScalar(-sign)));
            wrist.quaternion.copy(wrist.parent.getWorldQuaternion(world).invert())
              .multiply(frame).multiply(correction).multiply(side.palm);
            for (const {joint,axis,angle} of side.fingers) joint.rotateOnAxis(axis,angle);
          } else {
            reach(side.arm,[hx,hy+.014,hz+.041],[sign*.65,-.62,.22]);
          }
        }
      },
      drive(car) {
        setMode("drive");
        resetPose(car.pitch,car.lean);
        const driver = car.seat ?? [-.417,.60,-.022];
        seat(...driver);
        for (const [side,sign] of [[left,-1],[right,1]]) {
          reach(side.leg,[driver[0]+sign*.125,.276,-.66],[sign*.27,.85,-.38]);
          reach(side.arm,car.grip(sign),[sign*.55,-.68,.30]);
        }
      },
    };
  }

  window.CampusWalkCharacter = {avatar};
})();
