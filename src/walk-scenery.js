(() => {
  const T = window.THREE;
  const beamBatches = new WeakMap();

  function makeRandom(seed) {
    let state = seed;
    return () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function texture(canvas, anisotropy) {
    const tex = new T.CanvasTexture(canvas);
    tex.encoding = T.sRGBEncoding;
    tex.anisotropy = anisotropy;
    return tex;
  }

  function beam(group, material, from, to, radius, taper = 0.76) {
    const start = new T.Vector3(...from);
    const vector = new T.Vector3(...to).sub(start);
    const batches = beamBatches.get(group) ?? new Map();
    beamBatches.set(group, batches);
    const wood = material.name === "树皮";
    const sides = wood ? (radius < .07 ? 4 : radius > .13 ? 9 : 6) : 6;
    const tile = wood ? [Math.floor(from[0]/56), Math.floor(from[2]/56)].join(",") : "";
    const key = [material.uuid,taper,sides,tile].join("/");
    if (!batches.has(key)) batches.set(key, { material, taper, sides, matrices: [], bounds:new T.Box3() });
    const batch = batches.get(key);
    const item = new T.Object3D();
    item.position.copy(start).addScaledVector(vector, 0.5);
    item.scale.set(radius, vector.length(), radius);
    item.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vector.normalize());
    item.updateMatrix();
    batch.matrices.push(item.matrix);
    batch.bounds.expandByPoint(start);
    batch.bounds.expandByPoint(start.fromArray(to));
  }

  function finishBeams(group,woodLod) {
    const batches = beamBatches.get(group);
    if (!batches) return;
    for (const { material, taper, sides, matrices, bounds } of batches.values()) {
      const geometry = new T.CylinderGeometry(taper, 1, 1, sides, 1, taper < .85);
      geometry.boundingSphere = bounds.expandByScalar(.55).getBoundingSphere(new T.Sphere());
      const pieces = new T.InstancedMesh(geometry, material, matrices.length);
      pieces.frustumCulled = true;
      const thin=woodLod && material.name==="树皮" && sides<=6 && matrices.length>=12;
      const spaced=thin?matrices.filter((_,i)=>i%2===0):matrices;
      const ordered=thin?spaced.concat(matrices.filter((_,i)=>i%2===1)):matrices;
      ordered.forEach((matrix, index) => pieces.setMatrixAt(index, matrix));
      pieces.instanceMatrix.needsUpdate = true;
      pieces.castShadow = true;
      if(thin)woodLod.push({mesh:pieces,count:matrices.length,thinned:spaced.length});
      group.add(pieces);
    }
    beamBatches.delete(group);
  }

  function plantFeatherPalms(group, plants, trunk, leaf) {
    const random = makeRandom(101), vertices = [], colors = [];
    for (const [x, y, z, stem, reach] of plants) {
      const crown = y + stem, radius = stem > 2 ? .13 : .105;
      beam(group,trunk,[x,y,z],[x+.035,crown,z],radius,.78);
      for (let h=.12;h<stem-.10;h+=.16+random()*.055) {
        beam(group,trunk,[x,y+h-.024,z],[x,y+h+.038,z],radius*1.09,.84);
      }
      for (let i=0;i<(reach>1.35?20:15);i++) {
        const angle = i*2.39996+random()*.24, u = Math.cos(angle), v = Math.sin(angle);
        const length = reach*(.74+.48*random()), lift = .55+.70*random();
        const spine = t => [x+.035+u*length*t,crown+length*(lift*t-1.04*t*t),z+v*length*t];
        for (let j=0;j<4;j++) beam(group,leaf,spine(j/4),spine((j+1)/4),.012*(1-j*.16),.77);
        const light = .56+random()*.42;
        for (let j=1;j<=17;j++) {
          const t = j/18, base = spine(t), root = spine(t+.020);
          const width = length*(.045+.19*Math.sin(Math.PI*t))*(1-.30*t);
          for (const side of [-1,1]) {
            const tip = [base[0]+u*width*.75-v*side*width,base[1]-width*.45,base[2]+v*width*.75+u*side*width];
            const ridge = [(base[0]+tip[0])*.5,base[1]+.012,(base[2]+tip[2])*.5];
            vertices.push(...base,...ridge,...root,...ridge,...tip,...root);
            for (let k=0;k<6;k++) colors.push(light*.82,light*(k===1?.99:.86),light*.68);
          }
        }
      }
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
    shape.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    shape.computeVertexNormals();
    const material = leaf.clone();
    material.side = T.DoubleSide;
    material.vertexColors = true;
    const fronds = new T.Mesh(shape,material);
    fronds.name = "羽状棕榈叶";
    fronds.castShadow = fronds.receiveShadow = true;
    group.add(fronds);
  }

  function addSky(scene, skyMap, clearDay = false, referenceSky = null) {
    // A panoramic longitude wraps abruptly. Filter at native resolution so that
    // neighbouring longitudes across that seam do not select a coarser mip.
    skyMap.wrapS = T.RepeatWrapping;
    skyMap.wrapT = T.ClampToEdgeWrapping;
    skyMap.anisotropy = 1;
    skyMap.minFilter = T.LinearFilter;
    skyMap.generateMipmaps = false;
    skyMap.needsUpdate = true;
    const sky = new T.Mesh(
      new T.SphereGeometry(205, 32, 24),
      new T.ShaderMaterial({
        side:T.BackSide,depthWrite:false,toneMapped:!clearDay,
        vertexShader:`varying vec3 vWorld;void main(){
          vec3 dir=mat3(modelMatrix)*position;
          vWorld=cameraPosition+dir;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);
          gl_Position.z=gl_Position.w*.999999;
        }`,
        uniforms: { panorama: { value:skyMap }, clearDay: { value:Number(clearDay) },
          surveySky: {value:referenceSky}, heading:{value:0} },
        fragmentShader: `
          varying vec3 vWorld;
          uniform sampler2D panorama;
          uniform float clearDay,heading;
          uniform sampler2D surveySky;
          void main() {
            vec3 ray = normalize(vWorld - cameraPosition);
            ray.xz=mat2(cos(heading),sin(heading),-sin(heading),cos(heading))*ray.xz;
            // Rotate the photographed sun to the scene's directional light.
            vec2 uv = vec2(atan(ray.z,ray.x)/6.2831853+.939014,
              .5+asin(clamp(ray.y,-1.,1.))/3.14159265);
            vec3 daylight = texture2D(panorama,uv).rgb;
            float haze = 1.-smoothstep(-.01,.12,ray.y);
            daylight = mix(daylight,vec3(.55,.65,.70),haze*.58);
            vec3 blue = mix(vec3(.88,.96,.92),vec3(.255,.630,.867),pow(smoothstep(-.035,.46,ray.y),.64));
            vec3 clouds=max(daylight-vec3(.22,.36,.54),vec3(0.));
            vec3 fairSky=blue*(.85+.10*daylight.b)+clouds*.43*smoothstep(.0,.18,ray.y);
            gl_FragColor=vec4(mix(daylight,fairSky,clearDay),1.);
            ${referenceSky ? `vec2 pixel=vec2(512.,347.)+715.*vec2(ray.x,-ray.y)/max(.001,-ray.z);
            vec2 photo=(pixel-vec2(126.,0.))/vec2(664.,242.);
            vec2 border=smoothstep(vec2(0.),vec2(.12,.14),min(photo,1.-photo));
            vec3 recorded=texture2D(surveySky,clamp(vec2(photo.x,1.-photo.y),0.,1.)).rgb;
            gl_FragColor.rgb=mix(gl_FragColor.rgb,recorded,clearDay*border.x*border.y*step(.15,-ray.z));`:""}
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }
        `,
      }),
    );
    sky.frustumCulled=false;
    sky.renderOrder = -10;
    scene.add(sky);
    return sky;
  }

  function* plantAvenue(scene, trees, barkMap, canopyMaps, groundAt) {
    const bark=new T.MeshStandardMaterial({name:"树皮",color:0xe0dabd,map:barkMap,bumpMap:barkMap,bumpScale:.042,roughness:.93});
    const planted=yield* window.CampusWalkPlanting.buildInFrames(scene,{bark},{
      trees,canopyMaps,groundAt,beam,texture,makeRandom,
    });
    const woodLod=[];
    finishBeams(scene,woodLod);
    return {trunks:planted.trunks,updateDetail(x,z,smooth,software){
      planted.updateDetail(x,z,smooth,software);
      for(const {mesh,count,thinned} of woodLod){
        const far=smooth && (software || window.CampusWalkPlanting.distantTile(mesh.geometry.boundingSphere,x,z,mesh.count!==count));
        mesh.count=far?thinned:count;mesh.castShadow=!far;
      }
    }};
  }

  function textureSet(configure) {
    const maps = {};
    const requests = new Map();
    const loader = new T.ImageLoader();

    function load(sources) {
      return Promise.all(Object.entries(sources).map(([name, url]) => {
        const previous = requests.get(name);
        if (previous?.url === url) return previous.promise;
        if (!maps[name]) {
          maps[name] = new T.Texture();
          configure(maps[name], name);
        }
        const promise = new Promise((resolve, reject) => {
          loader.load(url, image => {
            if (requests.get(name)?.url === url) {
              const texture = maps[name], oldImage = texture.image;
              // WebGL2 storage has fixed dimensions. Keep material references and reallocate on resize.
              if (oldImage && (oldImage.width !== image.width || oldImage.height !== image.height)) {
                texture.dispose();
              }
              texture.image = image;
              texture.needsUpdate = true;
            }
            resolve();
          }, undefined, () => reject(new Error(`无法读取贴图 ${name}`)));
        }).catch(error => {
          if (requests.get(name)?.url === url) requests.delete(name);
          throw error;
        });
        requests.set(name, {url, promise});
        return promise;
      }));
    }

    return {maps, load};
  }

  const renderable = object => object.material && object.geometry;

  function* prelinkObjects(warmup, objects, nextFrame) {
    const single = [];
    let end = performance.now()+6;
    for (const object of objects) {
      single[0] = object;
      warmup.enqueue(single);
      if (performance.now() >= end) {
        if (!(yield nextFrame)) return false;
        end = performance.now()+6;
      }
    }
    while (!warmup.ready()) if (!(yield nextFrame)) return false;
    return true;
  }

  async function prepareObjects(renderer, scene, camera, current, objects, reflect) {
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
    for (const linearOutput of reflect ? [false,true] : [false]) {
      if (!current()) return;
      const warmup = renderer.prelinkPrograms?.(scene,camera,linearOutput);
      if (!warmup) return;
      const job = prelinkObjects(warmup,objects);
      while (current() && !job.next(true).done) await frame();
    }
  }

  function preparePrograms(renderer, scene, camera, current, warmReflections = false, additional = []) {
    const objects = [...additional];
    scene.traverseVisible(object => { if (renderable(object)) objects.push(object); });
    const reflect=!camera.userData.softwareWalk && objects.some(object=>
      warmReflections?object.userData.walkReflection:object.userData.walkReflection?.(camera));
    return prepareObjects(renderer,scene,camera,current,objects,reflect);
  }

  async function prepareActor(renderer, scene, camera, actor, current) {
    const objects = [], textures = new Set();
    actor.traverseVisible(object => {
      if (!renderable(object)) return;
      objects.push(object);
      for (const material of [].concat(object.material)) {
        for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      }
    });
    await prepareObjects(renderer,scene,camera,current,objects,!camera.userData.softwareWalk);
    for (const texture of textures) {
      if (!current()) return;
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if (current()) renderer.initTexture(texture);
    }
  }

  function* attachInBatches({group, scene, parent = scene, renderer, camera, requestRender, extra = [], nextFrame}) {
    const batches = new Map();
    const objects = [...extra];
    let newLights = false;
    group.traverseVisible(object => {
      if (object.isLight) newLights = true;
      if (!renderable(object)) return;
      objects.push(object);
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      const key = materials.map(material => material.id).join(",") + "/" + Boolean(object.isInstancedMesh);
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(object);
      object.visible = false;
    });

    let streaming = yield nextFrame;
    if (streaming) {
      let reflections = objects.some(object=>object.userData.walkReflection);
      const previousObjects=[];
      scene.traverseVisible(object => {
        if (object.userData.walkReflection) reflections = true;
        if(renderable(object))previousObjects.push(object);
      });
      if(newLights)objects.push(...previousObjects);
      // Capture the new lighting state without exposing it to ordinary frames before it is ready.
      parent.add(group);
      const warmups = (reflections && !camera.userData.softwareWalk ? [false,true] : [false])
        .map(linearOutput=>renderer.prelinkPrograms?.(scene,camera,linearOutput));
      group.removeFromParent();
      for (const [i,warmup] of warmups.entries()) {
        if (!streaming || !warmup) break;
        // A newly visible lake also reflects the already loaded gate and shopfronts.
        const visible=i===1 && !newLights?objects.concat(previousObjects):objects;
        streaming = yield* prelinkObjects(warmup,visible,nextFrame);
      }
    }
    parent.add(group);

    let revealed=0;
    for (const meshes of batches.values()) {
      for (const mesh of meshes) mesh.visible = true;
      if (streaming && ++revealed===8) {
        requestRender(false);
        streaming = yield nextFrame;
        revealed=0;
      }
    }
    if(streaming && revealed) {
      requestRender(false);
      yield nextFrame;
    }
  }

  window.CampusWalkScenery = { makeRandom, texture, beam, finishBeams, plantFeatherPalms, addSky, plantAvenue, textureSet, preparePrograms, prepareActor, attachInBatches };
})();
