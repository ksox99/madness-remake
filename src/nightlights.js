// Lights that come on at night: every porch lamp, street lamp and pole lamp the world put down
// (env.nightLights). Each one is a glow (one draw for all of them: points, sized by distance but
// never smaller than a few pixels, so a town reads as a scatter of lights from across the valley),
// and the few nearest the camera are real lights that throw a pool on the ground. Those real lights
// are in the scene all the time (adding or removing one recompiles every shader); by day they're dark.
import * as THREE from 'three';

const POOL = 4;

export class NightLights {
  constructor(scene, list, groundAt) {
    this.scene = scene; this.list = list || [];
    const n = this.list.length, P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n), col = new THREE.Color();
    this.list.forEach((L, i) => {
      P[i * 3] = L.x; P[i * 3 + 1] = L.y; P[i * 3 + 2] = L.z;
      col.set(L.c ?? 0xffc070); C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b;
      S[i] = 0.9 + (L.r || 10) / 22 + Math.random() * 0.2;   // (a big floodlight glows bigger)
      L.phase = Math.random() * 100; L.on = Math.random() < 0.93;   // (a few bulbs are out)
      if (!L.on) S[i] = 0;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('size', new THREE.BufferAttribute(S, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 0 }, uScale: { value: 500 } },
      vertexShader: /* glsl */`
        attribute float size; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale; uniform float uOn;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float d = -mv.z, px = size * 1.5 * uScale / max(d, 0.1);
          gl_PointSize = size > 0.0 ? clamp(px, 4.0, 120.0) : 0.0;
          vA = uOn * clamp(px / 4.0, 0.5, 1.0) * clamp(2.2 - d / 650.0, 0.0, 1.0);   // (far ones fade toward the haze)
          vC = color;
          gl_Position.z -= 0.0004 * gl_Position.w;   // (just in front of its own fixture)
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC; varying float vA;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard;
          float core = exp(-r * 22.0), halo = exp(-r * 4.0) * 0.45;
          gl_FragColor = vec4(vC * (core * 3.0 + halo) * vA, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    if (n) scene.add(this.points);
    // the pool of light each one throws on the ground, faked for all of them (a soft disc laid on the
    // ground under it, one draw), so a street reads lit from far off; the real lights near you add
    // the shading on walls and bodies
    this.lit = this.list.filter(L => L.on);
    {
      // (laid over the ground itself, not a flat disc: a grid draped on the ground and the steps and
      // kerbs under the lamp, so on a slope it neither floats nor sinks in; and faded out close to the
      // camera, where the real lights do the work)
      const m = this.lit.length, G = 14, NV = (G + 1) * (G + 1);
      const pos = new Float32Array(Math.max(1, m) * NV * 3), duv = new Float32Array(Math.max(1, m) * NV * 2), dc = new Float32Array(Math.max(1, m) * NV * 3), dk = new Float32Array(Math.max(1, m) * NV);
      const idx = [], col = new THREE.Color();
      this.lit.forEach((L, i) => {
        const gy = groundAt ? groundAt(L.x, L.z, L.y - 0.3) : L.y - 3;
        const hgt = Math.max(0.5, L.y - gy), r = Math.min((L.r || 10) * 1.1, hgt * 3 + 3);
        col.set(L.c ?? 0xffc070);
        const v0 = i * NV; L.di = i; L.dv = v0;
        for (let b = 0; b <= G; b++) for (let a = 0; a <= G; a++) {
          const u = a / G * 2 - 1, w = b / G * 2 - 1, x = L.x + u * r, z = L.z + w * r, k = v0 + b * (G + 1) + a;
          // (what's under it, up to a little above the lamp's own footing: kerbs and steps, not wall tops)
          const y = groundAt ? groundAt(x, z, gy + 0.6) : gy;
          pos[k * 3] = x; pos[k * 3 + 1] = y + 0.05; pos[k * 3 + 2] = z;
          duv[k * 2] = u; duv[k * 2 + 1] = w;
          dc[k * 3] = col.r; dc[k * 3 + 1] = col.g; dc[k * 3 + 2] = col.b; dk[k] = 1;
        }
        for (let b = 0; b < G; b++) for (let a = 0; a < G; a++) { const q = v0 + b * (G + 1) + a; idx.push(q, q + G + 1, q + 1, q + 1, q + G + 1, q + G + 2); }
      });
      this.NV = NV;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('duv', new THREE.BufferAttribute(duv, 2));
      geo.setAttribute('dcol', new THREE.BufferAttribute(dc, 3));
      geo.setAttribute('dk', this.dk = new THREE.BufferAttribute(dk, 1));
      geo.setIndex(idx);
      this.discMat = new THREE.ShaderMaterial({
        uniforms: { uOn: { value: 0 } },
        vertexShader: /* glsl */`
          attribute vec3 dcol; attribute float dk; attribute vec2 duv; varying vec2 vU; varying vec3 vC; varying float vK; varying float vD;
          void main() { vU = duv; vC = dcol; vK = dk; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: /* glsl */`
          uniform float uOn; varying vec2 vU; varying vec3 vC; varying float vK; varying float vD;
          void main() { float r = dot(vU, vU); if (r > 1.0) discard; float a = (exp(-r * 3.2) - 0.04) * uOn * vK * smoothstep(14.0, 32.0, vD); if (a <= 0.0) discard; gl_FragColor = vec4(vC * a * 0.55, 1.0); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      });
      const D = this.discs = new THREE.Mesh(geo, this.discMat);
      D.frustumCulled = false; D.renderOrder = 4; D.visible = false;
      if (m) scene.add(D);
    }
    // the lit lens of each fixture: a small bright plate just under the glow, so the light reads as
    // hanging off something (at night the pole or bracket under it is all but black against the sky)
    {
      const m = this.lit.length, geo = new THREE.BoxGeometry(0.34, 0.05, 0.24);
      this.lensMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
      const Lm = this.lens = new THREE.InstancedMesh(geo, this.lensMat, Math.max(1, m)), o = new THREE.Object3D(), col = new THREE.Color();
      this.lit.forEach((L, i) => { o.position.set(L.x, L.y + 0.03, L.z); o.updateMatrix(); Lm.setMatrixAt(i, o.matrix); Lm.setColorAt(i, col.set(L.c ?? 0xffc070)); L.lensI = i; });
      Lm.count = m; Lm.frustumCulled = false; Lm.visible = false;
      if (m) scene.add(Lm);
    }
    // the real ones, moved each frame to the lamps nearest the camera
    this.pool = [];
    // (cones pointed down, casting shadows, so a lamp outside doesn't light a room through its wall;
    // the lamps don't move, so a shadow map is drawn only when a light's moved to another lamp)
    for (let i = 0; i < POOL; i++) {
      const l = new THREE.SpotLight(0xffc070, 0, 14, 1.25, 0.6, 1.3);
      l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.0015; l.shadow.normalBias = 0.04; l.shadow.camera.near = 0.2;
      l.shadow.autoUpdate = false; l.lamp = null;
      scene.add(l); scene.add(l.target); this.pool.push(l);
    }
    this.t = 0; this.near = [];
  }
  update(dt, night, cam, renderer, movers) {
    this.t += dt; this.rr = ((this.rr || 0) + 1) % POOL;
    const on = Math.min(1, Math.max(0, (night - 0.25) / 0.35));   // (they come on as dusk deepens)
    this.mat.uniforms.uOn.value = on;
    this.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
    this.points.visible = on > 0.01; this.discs.visible = on > 0.01; this.lens.visible = on > 0.01; this.lensMat.color.setScalar(0.4 + 2.2 * on); this.discMat.uniforms.uOn.value = on;
    // the nearest few (sorted now and then: they don't move, and the camera doesn't jump)
    if (on > 0.01 && (this.t > (this.sortT || 0) || !this.near.length)) {
      this.sortT = this.t + 0.5;
      const p = cam.position;
      this.near = this.lit.filter(L => L.on).map(L => [L, (L.x - p.x) ** 2 + (L.y - p.y) ** 2 * 2 + (L.z - p.z) ** 2]).filter(a => a[1] < 70 * 70).sort((a, b) => a[1] - b[1]).slice(0, POOL).map(a => a[0]);
      // (where a real light's doing the work, its disc is turned down so the two don't add up)
      const A = this.dk.array, NV = this.NV; for (const L of this.lit) A.fill(L.on ? 1 : 0, L.dv, L.dv + NV); for (const L of this.near) A.fill(0.3, L.dv, L.dv + NV); this.dk.needsUpdate = true;
    }
    this.pool.forEach((l, i) => {
      const L = on > 0.01 ? this.near[i] : null;
      if (!L) { l.intensity = 0; l.lamp = null; return; }
      if (l.lamp !== L) {
        l.lamp = L;
        l.position.set(L.x, L.y - 0.15, L.z); l.color.set(L.c ?? 0xffc070); l.distance = (L.r || 10) * 1.6;
        l.target.position.set(L.x, L.y - 5, L.z); l.target.updateMatrixWorld();
        l.shadow.camera.far = l.distance; l.shadow.needsUpdate = true;
      }
      l.intensity = on * (L.r || 10) * 14;
      // (its shadows drawn again: every frame while anything moving is under it (a car, someone walking:
      // otherwise its shadow's left lying where it was), and now and then anyway, one light a frame)
      if (i === this.rr) l.shadow.needsUpdate = true;
      else if (movers) for (const m of movers) if ((m.x - L.x) ** 2 + (m.z - L.z) ** 2 < (l.distance + 3) ** 2) { l.shadow.needsUpdate = true; break; }
    });
  }
  // a lamp knocked down (or shot out): dark from now on
  kill(i) {
    const L = this.list[i]; if (!L || !L.on) return;
    L.on = false;
    const S = this.points.geometry.attributes.size; S.array[i] = 0; S.needsUpdate = true;
    if (L.dv != null) { this.dk.array.fill(0, L.dv, L.dv + this.NV); this.dk.needsUpdate = true; }
    if (L.lensI != null) { this.lens.setMatrixAt(L.lensI, new THREE.Matrix4().makeScale(0, 0, 0)); this.lens.instanceMatrix.needsUpdate = true; }
    this.sortT = 0; this.near = this.near.filter(n => n !== L);
  }
  dispose() {
    this.scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose();
    this.scene.remove(this.discs); this.discs.geometry.dispose(); this.discMat.dispose();
    this.scene.remove(this.lens); this.lens.geometry.dispose(); this.lensMat.dispose();
    for (const l of this.pool) { this.scene.remove(l); this.scene.remove(l.target); l.shadow.map?.dispose(); }
  }
}
