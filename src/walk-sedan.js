(() => {
  const T = window.THREE;
  const { contact, box, link, part, metresPerUnit } = window.CampusWalkActors;
  const halfLength = 2.29 / metresPerUnit;
  const halfWidth = .91 / metresPerUnit;
  const axle = 1.34 / metresPerUnit;
  const paint = new T.MeshStandardMaterial({ color: 0x3c5e72, roughness: .34, metalness: .36 });
  const trim = new T.MeshStandardMaterial({ color: 0x20292d, roughness: .61 });
  const interior = new T.MeshLambertMaterial({ color: 0x283331 });
  const leather = new T.MeshStandardMaterial({ color: 0x383831, roughness: .86 });
  const alloy = new T.MeshStandardMaterial({ color: 0xb2bcc2, roughness: .34, metalness: .62 });
  const rubber = new T.MeshStandardMaterial({ color: 0x232526, roughness: .92 });
  const headlamp = new T.MeshStandardMaterial({ color: 0xe6f3ee, emissive: 0xd4eafa, emissiveIntensity: .27 });
  let shell, tire, rim, hub, steeringRim;

  function prepare() {
    if (shell) return;
    const outline = [
      [-2.23,.32],[-2.22,.52],[-2.05,.65],[-1.76,.72],[-1.11,.80],
      [-.65,.83],[.68,.82],[1.25,.83],[1.81,.78],[2.21,.71],[2.23,.37],[2.10,.26],
    ];
    for (const z of [1.34,-1.34]) {
      outline.push([z+.407,.25]);
      for (let i=0;i<=14;i++) {
        const a = i*Math.PI/14;
        outline.push([z+.407*Math.cos(a), .35+.407*Math.sin(a)]);
      }
      outline.push([z-.407,.25]);
    }
    const shape = new T.Shape(outline.map(([z,y])=>new T.Vector2(-z,y)));
    shell = new T.ExtrudeGeometry(shape,{depth:1.70,steps:1,bevelEnabled:true,
      bevelThickness:.055,bevelSize:.048,bevelSegments:3});
    shell.translate(0,0,-.85);
    shell.rotateY(Math.PI/2);
    tire = new T.CylinderGeometry(.347,.347,.206,26).rotateZ(Math.PI/2);
    rim = new T.CylinderGeometry(.224,.224,.018,24).rotateZ(Math.PI/2);
    hub = new T.CylinderGeometry(.067,.067,.039,14).rotateZ(Math.PI/2);
    steeringRim = new T.TorusGeometry(.148,.019,10,26);
  }

  function panel(parent, surface, a,b,c,d) {
    const g = new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute([...a,...b,...c,...d],3));
    g.setIndex([0,1,2,0,2,3]);
    g.computeVertexNormals();
    return part(parent,g,surface,[0,0,0],[1,1,1]);
  }

  function sedan() {
    prepare();
    const root = new T.Group(), body = new T.Group();
    root.name = "校园小轿车";
    root.scale.setScalar(1/metresPerUnit);
    root.add(body);
    const shadow = contact(root,2.55,5.55);
    const coachwork = part(body,shell,paint,[0,0,0],[1,1,1]);
    coachwork.name = "轿车车身";
    const glass = new T.MeshStandardMaterial({color:0x405763,transparent:true,opacity:.52,
      depthWrite:false,side:T.DoubleSide,roughness:.23,metalness:.16});
    const roof = paint.clone();
    roof.side = T.DoubleSide;
    const tail = new T.MeshStandardMaterial({color:0x9c252b,emissive:0xee1b16,emissiveIntensity:.20});
    const rearWhite = headlamp.clone();
    rearWhite.emissiveIntensity = .03;
    const windshield = [[-.81,.823,-1.15],[.81,.823,-1.15],[.681,1.451,-.47],[-.681,1.451,-.47]];
    const rearWindow = [[.795,.84,1.23],[-.795,.84,1.23],[-.658,1.427,.61],[.658,1.427,.61]];
    panel(body,glass,...windshield).name = "前挡风玻璃";
    panel(body,glass,...rearWindow).name = "后挡风玻璃";
    panel(body,roof,[-.683,1.451,-.49],[.683,1.451,-.49],[.665,1.430,.63],[-.665,1.430,.63]);
    panel(body,roof,[-.62,1.454,-.47],[.62,1.454,-.47],[.61,1.472,-.28],[-.61,1.472,-.28]);
    box(body,trim,[0,.474,-2.222],[1.34,.145,.09]);
    box(body,alloy,[0,.515,-2.269],[.90,.016,.016]);
    box(body,trim,[0,.366,2.247],[1.56,.134,.105]);
    box(body,trim,[0,.544,2.288],[.42,.122,.022]);
    box(body,alloy,[0,.545,2.304],[.35,.088,.014]);
    box(body,interior,[0,.84,-.973],[1.59,.134,.27]).name = "驾驶仪表台";
    box(body,interior,[-.422,.908,-.867],[.392,.139,.13]);
    box(body,alloy,[.137,.861,-.823],[.86,.015,.021]);
    box(body,interior,[0,.745,-.26],[.195,.14,1.11]);
    box(body,leather,[0,.79,.845],[1.42,.18,.37]);
    box(body,leather,[0,1.000,1.026],[1.42,.28,.112]);

    const wheels = [];
    for (const side of [-1,1]) {
      const front = windshield[side < 0 ? 0 : 1], frontTop = windshield[side < 0 ? 3 : 2];
      const back = rearWindow[side < 0 ? 1 : 0], backTop = rearWindow[side < 0 ? 2 : 3];
      panel(body,glass,front,back,backTop,frontTop);
      link(body,paint,front,frontTop,.028);
      link(body,paint,back,backTop,.038);
      link(body,trim,[side*.814,.828,.23],[side*.671,1.45,.12],.024);
      link(body,alloy,front,back,.013);
      box(body,alloy,[side*.894,.724,.25],[.021,.024,.13]);
      box(body,alloy,[side*.894,.731,.98],[.021,.024,.12]);
      box(body,paint,[side*.936, .925,-.84],[.224,.104,.166]);
      box(body,alloy,[side*.946,.929,-.749],[.132,.061,.014]);
      box(body,headlamp,[side*.658,.632,-2.165],[.43,.090,.117]).rotation.y=side*.20;
      box(body,tail,[side*.638,.655,2.268],[.444,.088,.057]).rotation.y=-side*.09;
      box(body,rearWhite,[side*.443,.645,2.30],[.106,.027,.016]);
      box(body,leather,[side*.419,.867,.288],[.457,.656,.136]).rotation.x=.12;
      box(body,leather,[side*.419,1.187,.314],[.240,.205,.139]);
      for(const z of [-1.34,1.34]) {
        const swivel = new T.Group(), spin = new T.Group();
        swivel.position.set(side*.775,.350,z);
        swivel.add(spin);
        root.add(swivel);
        part(spin,tire,rubber,[0,0,0],[1,1,1]);
        part(spin,rim,trim,[side*.104,0,0],[1,1,1]);
        part(spin,hub,alloy,[side*.123,0,0],[1,1,1]);
        for(let i=0;i<5;i++) {
          const a=i*2*Math.PI/5;
          box(spin,alloy,[side*.121,.137*Math.cos(a),.137*Math.sin(a)],[.016,.138,.035]).rotation.x=a;
        }
        wheels.push({swivel,spin,front:z<0});
      }
    }
    const wheel = new T.Group();
    wheel.position.set(-.417,1.008,-.602);
    wheel.rotation.x = -.34;
    body.add(wheel);
    const ring = new T.Group();
    wheel.add(ring);
    part(ring,steeringRim,interior,[0,0,0],[1,1,1]);
    box(ring,interior,[0,0,0],[.270,.040,.039]);
    box(ring,alloy,[0,0,.008],[.078,.051,.040]);
    const eye = new T.Object3D();
    eye.position.set(-.417,1.243,-.26);
    body.add(eye);
    const grasp = new T.Vector3();
    const model = {
      root, shadow, eye, pitch:0, lean:0,
      grip(side) {
        grasp.set(side*.131,.062,.018).applyEuler(ring.rotation).applyEuler(wheel.rotation).add(wheel.position);
        return grasp.toArray();
      },
      pose(distance,steer,pitch,lean,occupied,inside=false,vehicle) {
        model.pitch=pitch; model.lean=lean;
        root.rotation.x=pitch;
        body.rotation.z=lean;
        ring.rotation.z=-2.25*steer;
        glass.opacity=inside ? .20 : .52;
        tail.emissiveIntensity=occupied && vehicle.braking ? 1.25 : .20;
        rearWhite.emissiveIntensity=occupied && vehicle.speed<-.04 ? .76 : .03;
        for (const {swivel,spin,front} of wheels) {
          swivel.rotation.y=front ? -steer : 0;
          spin.rotation.x-=distance*metresPerUnit/.347;
        }
      },
    };
    return model;
  }

  window.CampusWalkSedan = { sedan, halfLength, halfWidth, axle };
})();
