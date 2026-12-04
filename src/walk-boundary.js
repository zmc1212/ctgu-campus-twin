(() => {
  const T = window.THREE;
  const width = 3.2, height = 1.52;
  const layer = 1;
  const directions = Array.from({ length: 12 }, (_, index) => {
    const angle = index * Math.PI / 6;
    return [Math.cos(angle), Math.sin(angle)];
  });

  function create(camera, reducedMotion) {
    const uniforms = {
      opacity: { value: 0 },
      progress: { value: 1 },
      impactHeight: { value: .68 },
      sides: { value: new T.Vector2(width / 2, width / 2) },
    };
    const geometry = new T.PlaneGeometry(width, height);
    geometry.translate(0, height / 2, 0);
    const material = new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: `
        varying vec2 wallPoint;
        varying float depth;
        void main() {
          wallPoint = position.xy;
          vec4 viewPoint = modelViewMatrix * vec4(position, 1.);
          depth = -viewPoint.z;
          gl_Position = projectionMatrix * viewPoint;
        }`,
      fragmentShader: `
        uniform float opacity, progress, impactHeight;
        uniform vec2 sides;
        varying vec2 wallPoint;
        varying float depth;
        float honeycomb(vec2 p) {
          vec2 spacing = vec2(1., 1.73205);
          vec2 a = mod(p + spacing * .5, spacing) - spacing * .5;
          vec2 b = mod(p, spacing) - spacing * .5;
          vec2 q = abs(dot(a, a) < dot(b, b) ? a : b);
          return smoothstep(.449, .494, max(q.x, dot(q, vec2(.5, .866025))));
        }
        void main() {
          vec2 p = wallPoint;
          float halfWidth = p.x < 0. ? sides.x : sides.y;
          float edgeFade = (1. - smoothstep(.66, 1., abs(p.x) / halfWidth))
            * (1. - smoothstep(.93, 1.52, p.y));
          float base = (1. - smoothstep(.016, .065, p.y)) * smoothstep(0., .016, p.y);
          float radial = length(vec2(p.x, (p.y - impactHeight) * 1.08));
          float sweep = mix(.07, 1.30, 1. - pow(1. - progress, 2.));
          float ring = (1. - smoothstep(.024, .105, abs(radial - sweep))) * (1. - progress);
          float spark = (1. - smoothstep(.04, .48, radial)) * (1. - progress);
          float grid = mix(honeycomb(p * 16.), honeycomb(p * 5.8), smoothstep(.26, .62, depth));
          float nearFade = mix(.57, 1., smoothstep(.12, .74, depth));
          float alpha = edgeFade * nearFade * opacity *
            (.045 + grid * (.26 + .36 * ring) + .44 * ring + .28 * spark + .34 * base);
          vec3 color = mix(vec3(.02, .57, .47), vec3(.72, 1., .93), min(1., ring + spark));
          gl_FragColor = vec4(color, alpha);
          #include <encodings_fragment>
        }`,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = "空气墙碰撞波纹";
    mesh.visible = false;
    mesh.raycast = () => {};
    // The water reflection can reuse its last frame after an impact expires.
    mesh.layers.set(layer);
    camera.layers.enable(layer);
    let lastTouch = -Infinity, lastProbe = -Infinity, started = 0;
    let targetX, targetZ, headingX, headingZ;

    function hit(world, x, z, a, b, openAt, floorAt, riding) {
      const distance = Math.hypot(a - x, b - z);
      if (distance < .001) return false;
      const dx = (a - x) / distance, dz = (b - z) / distance;
      const now = performance.now();
      if (mesh.visible && mesh.parent === world && now - lastTouch < 210 &&
          Math.hypot(a - targetX, b - targetZ) < .46 && dx * headingX + dz * headingZ > .25) {
        lastTouch = now;
        return false;
      }
      if (now - lastProbe < 105) return false;
      lastProbe = now;
      if (openAt(a, b)) return false;

      // Find the edge on the same walkability map that rejected the step.
      let inside = 0, outside = 1;
      for (let step = 0; step < 7; step++) {
        const half = (inside + outside) / 2;
        if (openAt(T.MathUtils.lerp(x, a, half), T.MathUtils.lerp(z, b, half))) inside = half;
        else outside = half;
      }
      const edgeX = T.MathUtils.lerp(x, a, inside), edgeZ = T.MathUtils.lerp(z, b, inside);
      let nx = 0, nz = 0;
      for (const [u, v] of directions) {
        if (!openAt(edgeX + u * .15, edgeZ + v * .15)) { nx += u; nz += v; }
      }
      const normalLength = Math.hypot(nx, nz);
      if (normalLength > .35 && nx * dx + nz * dz > .10) {
        nx /= normalLength;
        nz /= normalLength;
      } else {
        nx = dx;
        nz = dz;
      }
      // Stop the patch where the same edge gives way to a walkable opening.
      function span(tangent) {
        for (let s = .30; s < width / 2; s += .22) {
          const sx = edgeX + nz * tangent * s, sz = edgeZ - nx * tangent * s;
          if (openAt(sx + nx * .24, sz + nz * .24) || !openAt(sx - nx * .28, sz - nz * .28)) return s;
        }
        return width / 2;
      }
      uniforms.sides.value.set(span(-1), span(1));
      // Put the glow just past the edge so it stays in view when the eye reaches the boundary.
      mesh.position.set(edgeX + nx * .19, floorAt(edgeX, edgeZ) + .022, edgeZ + nz * .19);
      mesh.rotation.y = Math.atan2(nx, nz);
      if (mesh.parent !== world) world.add(mesh);
      targetX = a; targetZ = b; headingX = dx; headingZ = dz;
      started = lastTouch = now;
      uniforms.impactHeight.value = riding ? .47 : .68;
      mesh.visible = true;
      return true;
    }

    function hide() {
      mesh.visible = false;
      lastTouch = lastProbe = -Infinity;
    }

    function update(time) {
      if (!mesh.visible) return false;
      const opacity = 1 - T.MathUtils.smoothstep(time - lastTouch, 155, 760);
      if (opacity === 0) {
        hide();
        return true;
      }
      const progress = reducedMotion.matches ? 1 : T.MathUtils.clamp((time - started) / 670, 0, 1);
      if (uniforms.progress.value === progress && uniforms.opacity.value === opacity) return false;
      uniforms.progress.value = progress;
      uniforms.opacity.value = opacity;
      return true;
    }

    return { mesh, hit, hide, update };
  }

  window.CampusWalkBoundary = { create };
})();
