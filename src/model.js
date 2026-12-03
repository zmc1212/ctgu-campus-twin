(() => {
  const T = window.THREE;
  const { bounds, boundary, buildings, fields, plazas, roads, waters, woods } = window.CAMPUS;
  const [left, top, right, bottom] = bounds;
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const STOP_COLORS = { academic: 0x8ee8d5, landscape: 0x79cee9, sport: 0xfac98e, gate: 0xf7d683 };
  const elevation = window.CAMPUS_ELEVATION.rows;
  const elevations = elevation.flat();
  const baseElevation = Math.min(...elevations);

  function elevationAt(x, y) {
    const cols = elevation[0].length;
    const rows = elevation.length;
    const u = T.MathUtils.clamp((x - left) / (right - left), 0, 1) * (cols - 1);
    const v = T.MathUtils.clamp((y - top) / (bottom - top), 0, 1) * (rows - 1);
    const c = Math.min(Math.floor(u), cols - 2);
    const r = Math.min(Math.floor(v), rows - 2);
    const upper = T.MathUtils.lerp(elevation[r][c], elevation[r][c + 1], u - c);
    const lower = T.MathUtils.lerp(elevation[r + 1][c], elevation[r + 1][c + 1], u - c);
    return T.MathUtils.lerp(upper, lower, v - r);
  }

  function terrainHeight(x, y) {
    return (elevationAt(x, y) - baseElevation) * 0.74 + 2;
  }

  function world(x, y, height = terrainHeight(x, y)) {
    return new T.Vector3(x - centerX, height, y - centerY);
  }

  function inside(x, y, points) {
    let result = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[i];
      const [c, d] = points[j];
      if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) result = !result;
    }
    return result;
  }

  function rectangle(x, y, w, d, degrees = 0) {
    const angle = T.MathUtils.degToRad(degrees);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]
      .map(([a, b]) => [x + a * cos - b * sin, y + a * sin + b * cos]);
  }

  function line(group, points, material, segment = false) {
    const geometry = new T.BufferGeometry().setFromPoints(points);
    const mesh = segment ? new T.LineSegments(geometry, material) : new T.Line(geometry, material);
    group.add(mesh);
    return mesh;
  }

  function surface(group, points, material, height, spacing=18) {
    const triangles = T.ShapeUtils.triangulateShape(points.map(([x, y]) => new T.Vector2(x, y)), []);
    const vertices = [];
    function subdivide(a, b, c) {
      const ab = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const bc = Math.hypot(c[0] - b[0], c[1] - b[1]);
      const ca = Math.hypot(a[0] - c[0], a[1] - c[1]);
      if (Math.max(ab, bc, ca) <= spacing) {
        for (const [x, y] of [a, c, b]) world(x, y, height(x, y)).toArray(vertices, vertices.length);
        return;
      }
      const midpoint = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (ab >= bc && ab >= ca) {
        const m = midpoint(a, b);
        subdivide(a, m, c);
        subdivide(m, b, c);
      } else if (bc >= ca) {
        const m = midpoint(b, c);
        subdivide(a, b, m);
        subdivide(a, m, c);
      } else {
        const m = midpoint(c, a);
        subdivide(a, b, m);
        subdivide(m, b, c);
      }
    }
    triangles.forEach(([a, b, c]) => subdivide(points[a], points[b], points[c]));
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  }

  function densify(points, gap = 7) {
    const result = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1];
      const [c, d] = points[i];
      const steps = Math.ceil(Math.hypot(c - a, d - b) / gap);
      for (let step = 1; step <= steps; step++) {
        result.push([T.MathUtils.lerp(a, c, step / steps), T.MathUtils.lerp(b, d, step / steps)]);
      }
    }
    return result;
  }

  function ribbon(group, points, width, material, raise) {
    const path = densify(points);
    const widthAt = typeof width === "function" ? index=>width(...path[index])
      : typeof width === "number" ? () => width
      : (index) => (width[0] + (width.at(-1) - width[0]) * index / (path.length - 1));
    const positions = [];
    const faces = [];
    path.forEach(([x, y], i) => {
      const start = path[Math.max(i - 1, 0)];
      const end = path[Math.min(i + 1, path.length - 1)];
      const dx = end[0] - start[0];
      const dy = end[1] - start[1];
      const scale = widthAt(i) / (2 * (Math.hypot(dx, dy) || 1));
      const a = [x - dy * scale, y + dx * scale];
      const b = [x + dy * scale, y - dx * scale];
      world(...a, terrainHeight(...a) + raise).toArray(positions, positions.length);
      world(...b, terrainHeight(...b) + raise).toArray(positions, positions.length);
      if (i > 0) faces.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geometry.setIndex(faces);
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  }

  function ground(group) {
    const width = right - left;
    const depth = bottom - top;
    const geometry = new T.PlaneGeometry(width, depth, 112, 120);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.getAttribute("position");
    const low = new T.Color(0x477361);
    const high = new T.Color(0x224b3d);
    const outside = new T.Color(0x284745);
    const color = new T.Color();
    const colors = [];
    const surveyed = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + centerX;
      const y = position.getZ(i) + centerY;
      const height = terrainHeight(x, y);
      position.setY(i, height);
      surveyed[i] = elevationAt(x, y);
      color.copy(low).lerp(high, T.MathUtils.clamp((height - 6) / 58, 0, 1));
      if (!inside(x, y, boundary)) color.lerp(outside, 0.72);
      const edge = Math.min(x - left, right - x, y - top, bottom - y);
      color.lerp(outside, (1 - T.MathUtils.smoothstep(edge, 0, 88)) * 0.48);
      color.multiplyScalar(0.95 + 0.044 * Math.sin(x / 13) * Math.sin(y / 8));
      color.toArray(colors, i * 3);
    }
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    group.add(mesh);
    mesh.receiveShadow = true;

    const contours = [];
    const indices = geometry.index.array;
    for (let i = 0; i < indices.length; i += 3) {
      const set = [indices[i], indices[i + 1], indices[i + 2]];
      const min = Math.min(...set.map((index) => surveyed[index]));
      const max = Math.max(...set.map((index) => surveyed[index]));
      for (let level = Math.ceil(min / 8) * 8; level < max; level += 8) {
        for (let edge = 0; edge < 3; edge++) {
          const p = set[edge];
          const q = set[(edge + 1) % 3];
          if ((surveyed[p] > level) === (surveyed[q] > level)) continue;
          const t = (level - surveyed[p]) / (surveyed[q] - surveyed[p]);
          contours.push(new T.Vector3(
            T.MathUtils.lerp(position.getX(p), position.getX(q), t),
            T.MathUtils.lerp(position.getY(p), position.getY(q), t) + 0.36,
            T.MathUtils.lerp(position.getZ(p), position.getZ(q), t),
          ));
        }
      }
    }
    line(group, contours, new T.LineBasicMaterial({ color: 0x9ad2a9, transparent: true, opacity: 0.20 }), true);

    const rim = [[left, top], [right, top], [right, bottom], [left, bottom], [left, top]];
    const side = [];
    const perimeter = densify(rim, 10);
    for (let i = 1; i < perimeter.length; i++) {
      const p = perimeter[i - 1];
      const q = perimeter[i];
      const a = world(...p);
      const b = world(...q);
      const c = world(...q, -17);
      const d = world(...p, -17);
      for (const v of [a, b, d, b, c, d]) v.toArray(side, side.length);
    }
    const rimGeometry = new T.BufferGeometry();
    rimGeometry.setAttribute("position", new T.Float32BufferAttribute(side, 3));
    rimGeometry.computeVertexNormals();
    group.add(new T.Mesh(rimGeometry, new T.MeshStandardMaterial({ color: 0x192e2d, side: T.DoubleSide })));
    line(group, rim.map((p) => world(...p, -16.8)), new T.LineBasicMaterial({ color: 0x456c63 }));
    const border = densify([...boundary, boundary[0]], 6).map((p) => world(...p, terrainHeight(...p) + 1.9));
    const outline = line(group, border, new T.LineDashedMaterial({
      color: 0xa6e3bb, transparent: true, opacity: 0.7, dashSize: 9, gapSize: 4,
    }));
    outline.computeLineDistances();
  }

  const matte = (color) => new T.MeshStandardMaterial({ color, roughness: 0.85, side: T.DoubleSide });
  const flat = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  const ink = (color, opacity = 1) => new T.LineBasicMaterial({ color, transparent: opacity < 1, opacity });

  function drawRoads(group,northGate) {
    const palette = { major: 0x809696, campus: 0xa3b3a5, path: 0x9d9b75 };
    const material = Object.fromEntries(Object.entries(palette).map(([key, value]) => [key, flat(value)]));
    const curb = flat(0x364b45);
    for (const road of roads) {
      const tier=road.elevated??0;
      const survey=window.CAMPUS.northStreets;
      const width=road.id==="huanghe-road"?(x,y)=>{
        const [u]=survey.local(x,y),outside=Math.max(survey.huanghe[0][0]-u,u-survey.huanghe.at(-1)[0]);
        return T.MathUtils.lerp(survey.huangheWidth,road.width,T.MathUtils.smoothstep(outside,0,16));
      }:road.width;
      for(const run of northGate.runs[road.id]??[road.points]){
        ribbon(group,run,typeof width==="function"?(x,y)=>width(x,y)+2.8:width+2.8,curb,.86+tier);
        ribbon(group,run,width,material[road.kind],1.02+tier);
        if(road.kind==="major"){
          const centerLine=line(group,densify(run).map(p=>world(...p,terrainHeight(...p)+1.4+tier)),
            new T.LineDashedMaterial({color:0xd7d7b2,dashSize:6,gapSize:8,transparent:true,opacity:.7}));
          centerLine.computeLineDistances();
        }
      }
    }
    const gateMaterials={asphalt:material.campus,pavement:flat(0x89998f),stone:flat(0xc3c3b7),grass:flat(0x698961),soil:flat(0x695c46)};
    const lift={asphalt:1.02,pavement:1.10,stone:1.20,grass:1.32,soil:1.26};
    for(const part of northGate.patches){
      const mesh=surface(group,part.points,gateMaterials[part.surface],(x,y)=>terrainHeight(x,y)+lift[part.surface],2.6);
      mesh.name=part.name;
    }
    const tiles = [flat(0x657e66), flat(0xab9877), flat(0x778e70), flat(0xb6b19a)];
    plazas.forEach(({ x, y, radius }) => {
      [1, 0.82, 0.60, 0.32].forEach((fraction, index) => {
        const ring = Array.from({ length: 36 }, (_, i) => {
          const a = i * Math.PI / 18;
          return [x + Math.cos(a) * radius * fraction, y + Math.sin(a) * radius * fraction];
        });
        surface(group, ring, tiles[index], (a, b) => terrainHeight(a, b) + 1.35 + index * 0.14);
      });
    });
  }

  function drawWater(group) {
    const waterSurface = flat(0x398fa4);
    const waterBed = flat(0x23595e);
    const shore = ink(0x9de2da, 0.66);
    for (const water of waters) {
      if (water.width) {
        const width = Array.isArray(water.width) ? water.width : [water.width];
        ribbon(group, water.points, width.map((value) => value + 4), waterBed, 0.96);
        ribbon(group, water.points, width, waterSurface, 1.18);
        line(group, densify(water.points).map((p) => world(...p, terrainHeight(...p) + 1.72)), ink(0x79becc, 0.65));
        continue;
      }
      surface(group, water.points, waterSurface, (x, y) => terrainHeight(x, y) + 1.35);
      line(group, densify([...water.points, water.points[0]]).map((p) => world(...p, terrainHeight(...p) + 1.65)), shore);
    }
  }

  function prism(group, points, base, height, materials) {
    const path = new T.Shape(points.map(([x, y]) => new T.Vector2(x - centerX, centerY - y)));
    const geometry = new T.ExtrudeGeometry(path, { depth: height, bevelEnabled: false, steps: 1 });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geometry, materials);
    mesh.position.y = base;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  function stadiumShape(width, depth) {
    const radius = width / 2;
    const straight = depth / 2 - radius;
    const path = [];
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 28; i++) {
        const angle = (i / 28 + (sign === -1 ? 1 : 0)) * Math.PI;
        path.push([Math.cos(angle) * radius, sign * straight + Math.sin(angle) * radius]);
      }
    }
    return path;
  }

  function sports(group) {
    const grass = flat(0x568d6a);
    const track = flat(0x9b6256);
    const courts = flat(0x426e68);
    const lines = ink(0xe3dfba, 0.76);
    for (const field of fields) {
      const angle = T.MathUtils.degToRad(field.angle || 0);
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const local = ([a, b]) => [field.x + a * cos - b * sin, field.y + a * sin + b * cos];
      const height = (x, y) => terrainHeight(x, y) + 1.52;
      const drawLine = (coords, closed = false) => {
        const points = coords.map(local);
        if (closed) points.push(points[0]);
        line(group, densify(points, 4).map((p) => world(...p, height(...p) + 0.58)), lines);
      };
      if (field.kind === "courts") {
        surface(group, rectangle(field.x, field.y, field.w, field.d, field.angle), courts, height);
        const count = Math.max(1, Math.round(field.w / 13));
        for (let i = 0; i < count; i++) {
          const a = -field.w / 2 + i * field.w / count + 2;
          const b = a + field.w / count - 4;
          drawLine([[a, -field.d / 2 + 2], [b, -field.d / 2 + 2], [b, field.d / 2 - 2], [a, field.d / 2 - 2]], true);
          drawLine([[a, 0], [b, 0]]);
        }
        continue;
      }
      surface(group, stadiumShape(field.w, field.d).map(local), track, height);
      surface(group, stadiumShape(field.w - 12, field.d - 12).map(local), grass, (x, y) => height(x, y) + 0.14);
      for (const inset of [1.8, 4.5, 7.1, 9.7]) drawLine(stadiumShape(field.w - inset, field.d - inset), true);
      const width = field.w * 0.27;
      const half = field.d * 0.29;
      drawLine([[-width, -half], [width, -half], [width, half], [-width, half]], true);
      drawLine([[-width, 0], [width, 0]]);
      drawLine(Array.from({ length: 28 }, (_, i) => {
        const a = i * 2 * Math.PI / 28;
        return [Math.cos(a) * width * 0.29, Math.sin(a) * width * 0.29];
      }), true);
      for (const s of [-1, 1]) drawLine([[-width / 2, half * s], [-width / 2, (half - 5) * s], [width / 2, (half - 5) * s], [width / 2, half * s]]);
      if (field.name === "中心体育场") {
        const stand = window.CampusStadiumStand.build();
        stand.position.copy(world(field.x, field.y, height(field.x - 25.4, field.y)));
        group.add(stand);
      }
    }
  }

  function drawBuildings(group) {
    const accents = {
      academic: [0xd8d6bd, 0x929d95],
      facility: [0xb3c4b8, 0x738c86],
      housing: [0xabc1ad, 0x839c91],
      library: [0xe3d8b6, 0xb5b1a0],
      gym: [0xc4ccc7, 0x879a9d],
      bio: [0xd6d8cf, 0x9eaaa3],
      hydro: [0xc1c7be, 0x899ba2],
      gate: [0xd1c4a3, 0x9a997a],
    };
    const colors = Object.fromEntries(Object.entries(accents).map(([key, values]) => [key, values.map(matte)]));
    const roofGlass = [matte(0x668b8e), matte(0x526f77)];
    const facadeGlazing = new T.MeshStandardMaterial({ color: 0x477583, roughness: 0.36, metalness: 0.12, side: T.DoubleSide });
    const facadeFrame = new T.MeshBasicMaterial({ color: 0xbfc9b9, side: T.DoubleSide });
    const roofRim = ink(0xf1ead3, 0.52);
    const wallBands = ink(0x3e5c61, 0.28);
    const footprints = [];
    const keyed = new Map();

    for (const item of buildings) {
      const { x, y, w, d, h, angle = 0, shape } = item;
      const shapeKey = shape in colors ? shape : item.kind;
      const materials = colors[shapeKey] || colors.facility;
      const area = item.polygon || rectangle(x, y, w, d, angle);
      const surfaceLevels = area.map((point) => terrainHeight(...point));
      const floor = Math.min(terrainHeight(x, y), ...surfaceLevels) - 0.25;
      const radius = Math.max(...area.map(([a, b]) => Math.hypot(a - x, b - y)));
      footprints.push({ area, x, y, radius });

      if (item.id === "north-gate") {
        const landmark = window.CampusNorthGate.model();
        const mount = new T.Group();
        const grade = terrainHeight(x, y) + 1.11;
        const east = (terrainHeight(x + 8, y) - terrainHeight(x - 8, y)) / 16;
        const south = (terrainHeight(x, y + 8) - terrainHeight(x, y - 8)) / 16;
        // Fit the coarse map's road grade while keeping vertical faces plumb.
        mount.matrix.set(1,0,0,0, east,1,south,0, 0,0,1,0, 0,0,0,1);
        mount.matrix.multiply(new T.Matrix4().makeRotationY(Math.PI - T.MathUtils.degToRad(angle)));
        mount.matrix.setPosition(world(x, y, grade));
        mount.matrixAutoUpdate = false;
        landmark.position.z = window.CampusNorthApproachGround.stoneOffset;
        for (const polygon of landmark.userData.walls) {
          const shape = new T.Shape(polygon.map(([a,b]) => new T.Vector2(a,-b)));
          const support = new T.ExtrudeGeometry(shape,{depth:1.58,bevelEnabled:false});
          support.rotateX(-Math.PI/2);
          const base = new T.Mesh(support,materials[1]);
          base.position.y = -1.58;
          base.userData.landmark = item.id;
          landmark.add(base);
        }
        mount.add(landmark);
        group.add(mount);
        keyed.set(item.id, { height:grade+h, area, x, y });
        continue;
      }

      if(item.id==="south-gate"){
        const grade=terrainHeight(x,y)+.48;
        const gate=window.CampusSouthGate.model({overview:true,level:(u,s)=>{
          const c=Math.cos(window.CampusSouthGate.bearing),v=Math.sin(window.CampusSouthGate.bearing);
          return terrainHeight(x+u*c+s*v,y-u*v+s*c)-terrainHeight(x,y);
        }});
        gate.position.copy(world(x,y,grade));gate.rotation.y=window.CampusSouthGate.bearing;
        gate.userData.landmark=item.id;group.add(gate);
        keyed.set(item.id,{height:grade+h,area,x,y});continue;
      }

      if(item.id==="yifu" || item.id==="engineering"){
        const grade=Math.max(...surfaceLevels)+.08;
        prism(group,area,floor,grade-floor,materials).userData.landmark=item.id;
        const model=item.id==="yifu"?window.CampusYifuBuilding.build():window.CampusMusicJunction.buildEngineering();
        const library=buildings.find(b=>b.id==="library");
        model.position.copy(world(library.x,library.y,grade));
        model.userData.landmark=item.id;group.add(model);
        keyed.set(item.id,{height:grade+h,area,x,y});continue;
      }

      // 漫游模型已经按实拍做了双弧翼、退后中厅、格栅雨棚和入口台阶。
      // 沙盘复用同一组局部几何，避免再挤出一块方楼体遮住真实前脸。
      if (shape === "library" && typeof window.CampusWalkBuildings?.buildLibrary === "function") {
        const entranceGrade = terrainHeight(x - w / 2, y) + 0.15;
        const library = window.CampusWalkBuildings.buildLibrary(new T.Group());
        prism(group, area, floor, entranceGrade - floor, materials).userData.landmark = item.id;
        library.position.copy(world(x, y, entranceGrade));
        library.userData.landmark = item.id;
        group.add(library);
        keyed.set(item.id, { height: entranceGrade + h, area, x, y });
        continue;
      }

      const roof = Math.max(...surfaceLevels, floor) + h;
      const walls = prism(group, area, floor, roof - floor, materials);
      walls.userData.landmark = item.id;
      if (item.id) keyed.set(item.id, { height: roof, area, x, y });
      const outline = [...area, area[0]];
      line(group, outline.map((p) => world(...p, roof + 0.12)), roofRim);
      if (h > 6) {
        const wallPoints = [];
        for (let level = floor + 4.5; level < roof - 1.2; level += 3.2) {
          for (let i = 1; i < outline.length; i++) {
            wallPoints.push(world(...outline[i - 1], level), world(...outline[i], level));
          }
        }
        line(group, wallPoints, wallBands, true);
      }
      if (["library", "hydro", "gym"].includes(shape)) {
        const glass = [];
        const frames = [];
        const centroid = area.reduce(([a, b], [p, q]) => [a + p / area.length, b + q / area.length], [0, 0]);
        const quad = (buffer, a, b, low, high) => {
          const corners = [world(...a, low), world(...b, low), world(...b, high), world(...a, high)];
          for (const index of [0, 1, 2, 0, 2, 3]) corners[index].toArray(buffer, buffer.length);
        };
        for (let i = 1; i < outline.length; i++) {
          const a = outline[i - 1];
          const b = outline[i];
          const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (width < 6) continue;
          const dx = (a[0] + b[0]) / 2 - centroid[0];
          const dz = (a[1] + b[1]) / 2 - centroid[1];
          const normal = Math.hypot(dx, dz) || 1;
          const offset = (fraction) => [
            T.MathUtils.lerp(a[0], b[0], fraction) + dx / normal * 0.16,
            T.MathUtils.lerp(a[1], b[1], fraction) + dz / normal * 0.16,
          ];
          const clear = roof - Math.max(terrainHeight(...a), terrainHeight(...b));
          const levels = shape === "gym" ? 2 : Math.max(3, Math.round(h / 3.7));
          const spacing = (clear - 2.2) / levels;
          for (let level = 0; level < levels; level++) {
            const low = roof - clear + 1.5 + level * spacing;
            quad(glass, offset(0.065), offset(0.935), low, low + spacing * 0.62);
          }
          if (width >= 15) {
            const count = Math.max(2, Math.floor(width / 6.6));
            for (let index = 1; index < count; index++) {
              const u = index / count;
              quad(frames, offset(u - 0.008), offset(u + 0.008), roof - clear + 1.5, roof - 1);
            }
          }
        }
        for (const [vertices, material] of [[glass, facadeGlazing], [frames, facadeFrame]]) {
          const geometry = new T.BufferGeometry();
          geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
          geometry.computeVertexNormals();
          const facade = new T.Mesh(geometry, material);
          facade.userData.landmark = item.id;
          group.add(facade);
        }
      }
      if (shape === "hydro") {
        const cap = prism(group, rectangle(x + 1, y - 1, w * 0.36, d * 0.54, angle), roof, 3.2, roofGlass);
        cap.userData.landmark = item.id;
        prism(group, rectangle(x + 1, y - 1, w * 0.39, d * 0.58, angle), roof + 3.2, 1.4, materials).userData.landmark = item.id;
      }
      if (shape === "gym" || shape === "bio") {
        const cap = prism(group, rectangle(x, y, w * 0.64, d * 0.66, angle), roof, shape === "gym" ? 2.1 : 2.4, roofGlass);
        cap.userData.landmark = item.id;
      }
    }
    return { footprints, keyed };
  }

  function plant(group, footprints, northGate) {
    let state = 12695;
    const random = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const trees = [];
    const waterPolygons = waters.filter((water) => !water.width).map((water) => water.points);
    const streetEdges=[];
    for(const road of roads.filter(r=>northGate.runs[r.id] || r.id==="yunlin-road")){
      const half=(road.id==="huanghe-road"?window.CAMPUS.northStreets.huangheWidth:road.width)*.5+.4;
      for(const points of northGate.runs[road.id]??[road.points]){
        for(let i=1;i<points.length;i++){
          const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y;
          if(dx||dy)streetEdges.push({x,y,dx,dy,length:dx*dx+dy*dy,half});
        }
      }
    }
    function onNorthStreet(x,y){
      const [u,v]=window.CAMPUS.northStreets.local(x,y);
      if(Math.abs(u)>50 || v< -74 || v>78)return false;
      return northGate.patches.some(part=>inside(x,y,part.points)) || streetEdges.some(edge=>{
        const t=T.MathUtils.clamp(((x-edge.x)*edge.dx+(y-edge.y)*edge.dy)/edge.length,0,1);
        return Math.hypot(x-edge.x-t*edge.dx,y-edge.y-t*edge.dy)<edge.half;
      });
    }
    for (const wood of woods) {
      for (let i = 0; i < wood.count; i++) {
        const a = random() * Math.PI * 2;
        const distance = Math.sqrt(random());
        const x = wood.x + Math.cos(a) * distance * wood.rx;
        const y = wood.y + Math.sin(a) * distance * wood.ry;
        if (!inside(x, y, boundary) || waterPolygons.some((polygon) => inside(x, y, polygon)) ||
            footprints.some((item) => Math.hypot(x - item.x, y - item.y) < item.radius && inside(x, y, item.area))) continue;
        const tree={x,y,size:.58+random()*.92,angle:random()*Math.PI,batch:random()};
        if(!onNorthStreet(x,y))trees.push(tree);
      }
    }
    for(const [x,y,height] of northGate.trees)trees.push({x,y,size:height/9,angle:random()*Math.PI,batch:random()});
    const crown = new T.DodecahedronGeometry(3.05, 0);
    crown.scale(1, 1.24, 1);
    const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.35, 0.49, 5.2, 5), matte(0x54594a), trees.length);
    const canopy = new T.InstancedMesh(crown, matte(0xffffff), trees.length);
    const treeColors = [0x244e3f, 0x336551, 0x4d7950, 0x5f8a59, 0x3f6d54, 0x718e57].map((color) => new T.Color(color));
    const dummy = new T.Object3D();
    trees.forEach(({ x, y, size, angle, batch }, i) => {
      dummy.scale.setScalar(size);
      dummy.rotation.y = angle;
      dummy.position.copy(world(x, y, terrainHeight(x, y) + 2.5 * size));
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.y += 3 * size;
      dummy.updateMatrix();
      canopy.setMatrixAt(i, dummy.matrix);
      canopy.setColorAt(i, treeColors[Math.floor(batch * treeColors.length)]);
    });
    canopy.castShadow = true;
    group.add(trunks, canopy);
  }

  function createCampusScene(scene) {
    const layers = Object.fromEntries(["terrain", "water", "roads", "buildings"].map((key) => [key, new T.Group()]));
    scene.add(...Object.values(layers));
    ground(layers.terrain);
    drawWater(layers.water);
    const northGate=window.CampusNorthGateStreet.overview();
    drawRoads(layers.roads,northGate);
    sports(layers.terrain);
    const { footprints, keyed } = drawBuildings(layers.buildings);
    plant(layers.terrain, footprints,northGate);

    const selection = new T.Group();
    const locator = new T.Mesh(new T.RingGeometry(12, 13.6, 48), flat(0xfbd28e));
    locator.rotation.x = -Math.PI / 2;
    selection.add(locator);
    selection.visible = false;
    scene.add(selection);

    const mark = (point) => {
      selection.children.slice(1).forEach((child) => {
        child.geometry.dispose();
        child.material.dispose();
        selection.remove(child);
      });
      selection.visible = Boolean(point);
      if (!point) return;
      const building = keyed.get(point.id);
      const position = world(point.x, point.y, (building?.height ?? terrainHeight(point.x, point.y)) + 1.3);
      selection.position.copy(position);
      locator.visible = !building || !layers.buildings.visible;
      if (building && layers.buildings.visible) {
        const outline = [...building.area, building.area[0]].map((p) => world(...p, position.y).sub(position));
        line(selection, outline, ink(STOP_COLORS[point.category]));
      }
    };

    function anchor(point) {
      const building = layers.buildings.visible ? keyed.get(point.id) : null;
      return world(point.x, point.y, (building?.height ?? terrainHeight(point.x, point.y)) + 8);
    }
    return { layers, mark, anchor };
  }

  window.CampusModel = { createCampusScene, world, terrainHeight, elevationAt, densify, ribbon, STOP_COLORS };
})();
