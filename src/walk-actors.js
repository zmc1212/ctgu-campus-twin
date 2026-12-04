(() => {
  const T = window.THREE;
  const metresPerUnit = 1.86;
  const tau = 2 * Math.PI;
  const vertical = new T.Vector3(0, 1, 0);
  const direction = new T.Vector3();
  const material = color => new T.MeshStandardMaterial({color, roughness: .78});
  let sphere, cube, tube, shade, shadeMaterial;

  function prepare() {
    if (sphere) return;
    sphere = new T.SphereGeometry(1, 14, 10);
    cube = new T.BoxGeometry(1, 1, 1);
    tube = new T.CylinderGeometry(1, 1, 1, 10);
    shade = new T.PlaneGeometry(1, 1);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
    gradient.addColorStop(0, "rgba(22,27,22,0.37)");
    gradient.addColorStop(.53, "rgba(22,27,22,0.22)");
    gradient.addColorStop(1, "rgba(22,27,22,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    shadeMaterial = new T.MeshBasicMaterial({map: new T.CanvasTexture(canvas), transparent: true,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, toneMapped: false});
  }

  function part(parent, geometry, surface, at, scale) {
    const mesh = new T.Mesh(geometry, surface);
    mesh.position.set(...at);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }

  const ball = (parent, surface, at, radii) => part(parent, sphere, surface, at, radii);
  const box = (parent, surface, at, dimensions) => part(parent, cube, surface, at, dimensions);

  function aim(mesh, from, to, width) {
    direction.subVectors(to, from);
    mesh.scale.set(width, Math.max(.001, direction.length()), width);
    mesh.quaternion.setFromUnitVectors(vertical, direction.normalize());
    mesh.position.copy(from).lerp(to, .5);
  }

  function link(parent, surface, from, to, width) {
    const mesh = part(parent, tube, surface, [0, 0, 0], [1, 1, 1]);
    aim(mesh, new T.Vector3(...from), new T.Vector3(...to), width);
    return mesh;
  }

  function contact(parent, width, length) {
    prepare();
    const shadow = part(parent, shade, shadeMaterial, [0, .014, 0], [width, length, 1]);
    shadow.rotation.x = -Math.PI / 2;
    return shadow;
  }

  function bicycle(electric) {
    prepare();
    const root = new T.Group(), frame = new T.Group(), steering = new T.Group();
    root.name = electric ? "校园共享电动车" : "校园自行车";
    root.scale.setScalar(1 / metresPerUnit);
    root.add(frame);
    const radius = electric ? .196 : .342, front = -.55, rear = .55, crank = [0, .348, .059];
    steering.position.z = front;
    frame.add(steering);
    const shadow = contact(root, .82, 2.14);
    const enamel = new T.MeshStandardMaterial({color: electric ? 0x43bc9d : 0x4b9ca3, roughness: .41, metalness: .23});
    const rubber = material(0x282a28), black = material(0x272f30);
    const alloy = new T.MeshStandardMaterial({color: 0xafbdbe, metalness: .56, roughness: .44});
    const lamp = new T.MeshStandardMaterial({color: 0xe4e9d6, emissive: 0xa7bba9, emissiveIntensity: .32});
    const reflector = new T.MeshStandardMaterial({color: 0xb14431, emissive: 0x832315, emissiveIntensity: .40});
    const wheelRubber = electric ? .035 : .023;
    const tire = new T.TorusGeometry(radius - wheelRubber, wheelRubber, 9, 36);
    const rim = new T.TorusGeometry(radius - 2 * wheelRubber, .009, 6, 36);
    const spokes = [];
    for (let i = 0; i < 18; i++) {
      const angle = i * tau / 18;
      const ring = radius - 2 * wheelRubber;
      spokes.push(.023 * (i % 2 ? 1 : -1), 0, 0, 0, Math.cos(angle) * ring, Math.sin(angle) * ring);
    }
    const spokeGeometry = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(spokes, 3));
    const spokeMaterial = new T.LineBasicMaterial({color: 0x8c9290});
    function wheel(parent, z) {
      const group = new T.Group();
      group.position.set(0, radius, z);
      parent.add(group);
      for (const [geometry, surface] of [[tire, rubber], [rim, alloy]]) {
        part(group, geometry, surface, [0, 0, 0], [1, 1, 1]).rotation.y = Math.PI / 2;
      }
      group.add(new T.LineSegments(spokeGeometry, spokeMaterial));
      link(group, black, [-.061, 0, 0], [.061, 0, 0], electric ? .048 : .024);
      return group;
    }
    const frontWheel = wheel(steering, 0), rearWheel = wheel(frame, rear);
    const seat = [0, .894, .196], head = [0, .844, -.408], hub = [0, radius, rear];
    if (electric) {
      box(frame, enamel, [0,.238,-.061], [.30,.094,.53]);
      box(frame, black, [0,.285,-.058], [.286,.020,.40]);
      ball(frame, enamel, [0,.476,.394], [.163,.243,.333]);
      ball(frame, black, [0,.693,.333], [.128,.045,.178]);
      box(frame, reflector, [0,.561,.691], [.114,.041,.028]);
      ball(frame, alloy, [0,.478,-.311], [.133,.209,.098]).rotation.x = -.26;
      const basket = new T.Group();
      basket.position.set(0,.646,-.542);
      frame.add(basket);
      box(basket, black, [0,-.068,0], [.305,.022,.236]);
      for (const side of [-1,1]) {
        box(basket, enamel, [side*.151,0,0], [.017,.132,.236]);
        box(basket, enamel, [0,0,side*.110], [.305,.132,.016]);
      }
      link(steering, alloy, [0,radius,0], [0,.838,.240], .028);
      ball(steering, lamp, [0,.823,.168], [.055,.034,.029]);
      for (const side of [-1,1]) {
        link(steering, alloy, [0,.833,.240], [side*.225,.839,.353], .018);
        link(steering, black, [side*.203,.839,.351], [side*.285,.839,.373], .021);
      }
    } else {
      link(frame, enamel, crank, head, .031);
      link(frame, enamel, seat, crank, .027);
      link(frame, enamel, [0,.758,.169], [0,head[1]-.065,head[2]+.021], .023);
      for (const side of [-1, 1]) {
        const x = side * .053;
        link(frame, enamel, [x, hub[1], hub[2]], [x * .54, seat[1] - .08, seat[2]], .014);
        link(frame, enamel, [x, hub[1], hub[2]], [x * 1.16, crank[1], crank[2]], .018);
        link(steering, enamel, [x, radius, 0], [x * .59, .836, .146], .021);
      }
      link(steering, alloy, [0, .794, .118], [0, 1.088, .114], .021);
      ball(frame, black, [0, .919, .208], [.109, .026, .146]);
      box(frame, reflector, [0, .809, .305], [.070, .037, .026]);
      ball(steering, lamp, [0, .909, .032], [.035, .038, .025]);
      for (const side of [-1, 1]) {
        link(steering, alloy, [0, 1.086, .114], [side * .237, 1.115, .157], .014);
        link(steering, black, [side * .215, 1.115, .155], [side * .316, 1.115, .184], .019);
        link(steering, alloy, [side * .196, 1.110, .147], [side * .284, 1.095, .098], .008);
      }
    }
    const stand = link(frame, black, [.052, .294, .202], [.215, .011, .298], .008);
    const pedals = (electric ? [] : [-1, 1]).map(side => ({side,
      lever: part(frame, tube, alloy, [0, 0, 0], [1, 1, 1]),
      platform: box(frame, black, [0, 0, 0], [.094, .021, .076]),
    }));
    const axle = new T.Vector3(), tread = new T.Vector3(), grip = new T.Vector3();
    let crankAngle = Math.PI * .31;

    const model = {
      root, shadow, pitch: 0, lean: 0,
      grip(side) {
        if (electric) grip.set(side*.25,.839,.361);
        else grip.set(side*.271,1.115,.169);
        grip.applyAxisAngle(vertical, steering.rotation.y);
        return [grip.x, grip.y, grip.z + front];
      },
      pedal(side) {
        const angle = crankAngle + (side < 0 ? Math.PI : 0);
        return [side * .124, crank[1] + .165 * Math.cos(angle) + .076, crank[2] + .165 * Math.sin(angle)];
      },
      pose(distance, steer, pitch, lean, occupied) {
        model.pitch = pitch;
        model.lean = lean;
        frame.rotation.set(pitch, 0, lean);
        steering.rotation.y = -steer;
        stand.visible = !occupied;
        frontWheel.rotation.x -= distance * metresPerUnit / radius;
        rearWheel.rotation.x = frontWheel.rotation.x;
        if (!electric) crankAngle = (crankAngle - distance * metresPerUnit * 1.47) % tau;
        for (const {side, lever, platform} of pedals) {
          const [x, y, z] = model.pedal(side);
          platform.position.set(x, y - .076, z);
          axle.set(side * .064, crank[1], crank[2]);
          tread.set(side * .082, y - .076, z);
          aim(lever, axle, tread, .011);
        }
      },
    };
    if (electric) {
      model.seat = [0,.776,.294];
      model.footrest = side => [side*.089,.295,-.054];
    }
    model.pose(0, 0, 0, 0, false);
    return model;
  }

  window.CampusWalkActors = {bicycle, contact, box, link, part, metresPerUnit};
})();
