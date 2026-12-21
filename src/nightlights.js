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
      const m = this.lit.length, geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
      this.discMat = new THREE.ShaderMaterial({
        uniforms: { uOn: { value: 0 } },
        vertexShader: /* glsl */`
          attribute vec3 dcol; attribute float dk; varying vec2 vU; varying vec3 vC; varying float vK;
          void main() { vU = uv * 2.0 - 1.0; vC = dcol; vK = dk; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_Position.z -= 0.0006 * gl_Position.w; }`,
        fragmentShader: /* glsl */`
          uniform float uOn; varying vec2 vU; varying vec3 vC; varying float vK;
          void main() { float r = dot(vU, vU); if (r > 1.0) discard; float a = (exp(-r * 3.2) - 0.04) * uOn * vK; gl_FragColor = vec4(vC * max(a, 0.0) * 0.55, 1.0); }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      });
      const D = this.discs = new THREE.InstancedMesh(geo, this.discMat, Math.max(1, m)), o = new THREE.Object3D();
      const dc = new Float32Array(Math.max(1, m) * 3), dk = new Float32Array(Math.max(1, m)), col = new THREE.Color();
      this.lit.forEach((L, i) => {
        const gy = groundAt ? groundAt(L.x, L.z, L.y - 0.3) : L.y - 3;
        const hgt = Math.max(0.5, L.y - gy), r = Math.min((L.r || 10) * 1.1, hgt * 3 + 3);
        o.position.set(L.x, gy + 0.06, L.z); o.scale.set(r * 2, 1, r * 2); o.updateMatrix(); D.setMatrixAt(i, o.matrix);
        col.set(L.c ?? 0xffc070); dc[i * 3] = col.r; dc[i * 3 + 1] = col.g; dc[i * 3 + 2] = col.b; dk[i] = 1; L.di = i;
      });
      D.count = m;
      geo.setAttribute('dcol', new THREE.InstancedBufferAttribute(dc, 3)); geo.setAttribute('dk', this.dk = new THREE.InstancedBufferAttribute(dk, 1));
      D.frustumCulled = false; D.renderOrder = 4; D.visible = false;
      if (m) scene.add(D);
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
    this.points.visible = on > 0.01; this.discs.visible = on > 0.01; this.discMat.uniforms.uOn.value = on;
    // the nearest few (sorted now and then: they don't move, and the camera doesn't jump)
    if (on > 0.01 && (this.t > (this.sortT || 0) || !this.near.length)) {
      this.sortT = this.t + 0.5;
      const p = cam.position;
      this.near = this.lit.filter(L => L.on).map(L => [L, (L.x - p.x) ** 2 + (L.y - p.y) ** 2 * 2 + (L.z - p.z) ** 2]).filter(a => a[1] < 70 * 70).sort((a, b) => a[1] - b[1]).slice(0, POOL).map(a => a[0]);
      // (where a real light's doing the work, its disc is turned down so the two don't add up)
      const A = this.dk.array; for (const L of this.lit) A[L.di] = L.on ? 1 : 0; for (const L of this.near) A[L.di] = 0.3; this.dk.needsUpdate = true;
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
    if (L.di != null) { this.dk.array[L.di] = 0; this.dk.needsUpdate = true; }
    this.sortT = 0; this.near = this.near.filter(n => n !== L);
  }
  dispose() {
    this.scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose();
    this.scene.remove(this.discs); this.discs.geometry.dispose(); this.discMat.dispose();
    for (const l of this.pool) { this.scene.remove(l); this.scene.remove(l.target); l.shadow.map?.dispose(); }
  }
}
