// Lights that come on at night: every porch lamp, street lamp and pole lamp the world put down
// (env.nightLights). Each one is a glow (one draw for all of them: points, sized by distance but
// never smaller than a few pixels, so a town reads as a scatter of lights from across the valley),
// and the few nearest the camera are real lights that throw a pool on the ground. Those real lights
// are in the scene all the time (adding or removing one recompiles every shader); by day they're dark.
import * as THREE from 'three';

const POOL = 8, REACH = 700, FULL = 60;   // (real lights: how many, how far off they start fading in, and where they're full)

export class NightLights {
  constructor(scene, list) {
    this.scene = scene; this.list = list || [];
    const n = this.list.length, P = new Float32Array(n * 3), C = new Float32Array(n * 3), S = new Float32Array(n), col = new THREE.Color();
    this.list.forEach((L, i) => {
      P[i * 3] = L.x; P[i * 3 + 1] = L.y; P[i * 3 + 2] = L.z;
      col.set(L.c ?? 0xffc070); C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b;
      S[i] = L.candle ? 0.35 : L.inside ? 0.7 : 0.9 + (L.r || 10) / 22 + Math.random() * 0.2;   // (a big floodlight glows bigger)
      L.phase = Math.random() * 100; L.on = Math.random() < 0.93;   // (a few bulbs are out)
      if (!L.on) S[i] = 0;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('size', new THREE.BufferAttribute(S, 1));
    g.setAttribute('inside', new THREE.BufferAttribute(new Float32Array(this.list.map(L => L.inside || L.candle ? 1 : 0)), 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 0 }, uScale: { value: 500 } },
      vertexShader: /* glsl */`
        attribute float size; attribute float inside; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale; uniform float uOn;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float d = -mv.z;
          mv.xyz *= max(0.0, d - 0.18) / max(d, 0.01);   // (just in front of its own fixture: 18 cm toward you, in metres, not depth units, so it can't show through a wall far off)
          gl_Position = projectionMatrix * mv;
          float px = size * 1.5 * uScale / max(d, 0.1);
          gl_PointSize = size > 0.0 ? clamp(px, 4.0, 120.0) : 0.0;
          vA = uOn * clamp(px / 4.0, 0.5, 1.0) * clamp(2.2 - d / 650.0, 0.0, 1.0) * (1.0 - inside * smoothstep(50.0, 90.0, d));   // (a bulb indoors only from near: far off the depth buffer's too coarse to keep it behind its wall)   // (far ones fade toward the haze)
          vC = color;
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
    // the real ones, moved each frame to the lamps nearest the camera
    this.pool = [];
    for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffc070, 0, 14, 1.3); scene.add(l); this.pool.push(l); }
    this.lit = this.list.filter(L => L.on);
    this.t = 0; this.near = [];
  }
  update(dt, night, cam, renderer) {
    this.t += dt;
    const on = Math.min(1, Math.max(0, (night - 0.25) / 0.35));   // (they come on as dusk deepens)
    this.mat.uniforms.uOn.value = on;
    this.mat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
    this.points.visible = on > 0.01;
    // the nearest few (sorted now and then: they don't move, and the camera doesn't jump). A lamp keeps
    // the light it has while it's still among them; a light let go of fades out before it's moved, and
    // fades in at its new lamp: nothing snaps on
    const ever = on > 0.01 || (this.hasAlways ??= this.list.some(L => L.always));
    if (ever && (this.t > (this.sortT || 0) || !this.near.length)) {
      this.sortT = this.t + 0.25;
      const p = cam.position;
      // (ranked by how far off they are for how big a light they throw: a street lamp down the road comes
      // before the porch lamp of the house beside you; a porch lamp's only lit up close)
      this.near = this.lit.filter(L => on > 0.01 || L.always).map(L => { const d2 = (L.x - p.x) ** 2 + (L.y - p.y) ** 2 * 2 + (L.z - p.z) ** 2, big = (L.r || 10) >= 13 || L.always; return [L, d2, d2 / ((L.r || 10) / 10) ** 1.2 * (this.pool.some(l => l.lamp === L && l.goal) ? 0.8 : 1), big]; })
        .filter(a => a[1] < (a[3] ? REACH * REACH : 160 * 160)).sort((a, b) => a[2] - b[2]).slice(0, POOL).map(a => a[0]);
    }
    const want = ever ? this.near : [];
    for (const l of this.pool) if (l.lamp && !want.includes(l.lamp)) l.goal = 0; else if (l.lamp) l.goal = 1;
    for (const L of want) {
      if (this.pool.some(l => l.lamp === L)) continue;
      const l = this.pool.find(l => !l.lamp || (l.goal === 0 && (l.f || 0) < 0.02));
      if (l) { l.lamp = L; l.f = 0; l.goal = 1; l.position.set(L.x, L.y - 0.15, L.z); l.color.set(L.c ?? 0xffc070); l.distance = (L.r || 10) * (L.inside || L.candle ? 1.15 : 1.6); }
    }
    const p = cam.position, k = Math.min(1, dt / 0.4);
    for (const l of this.pool) {
      const L = l.lamp;
      if (!L) { l.intensity = 0; continue; }
      l.f = (l.f || 0) + ((l.goal || 0) - (l.f || 0)) * (l.goal ? k : Math.min(1, k * 4));   // (let go of quickly, so it's free for the lamp that wants it)
      if (l.goal === 0 && l.f < 0.02) { l.lamp = null; l.intensity = 0; continue; }
      const big = (L.r || 10) >= 13 || L.always, R0 = big ? REACH : 160, R1 = big ? FULL : 20, d = Math.hypot(L.x - p.x, L.z - p.z), fd = Math.min(1, Math.max(0, (R0 - d) / (R0 - R1)));
      l.intensity = (L.always ? 1 : on) * (L.k ?? 1) * (L.r || 10) * (L.candle ? 5 : L.inside ? 7 : 9) * l.f * fd * fd * (3 - 2 * fd);
      // (a candle wavers)
      if (L.candle) l.intensity *= 0.82 + 0.1 * Math.sin(this.t * 9 + L.phase) + 0.08 * Math.sin(this.t * 23.7 + L.phase * 3);
    }
  }
  // a lamp knocked down: dark from now on
  kill(i) {
    const L = this.list[i]; if (!L || !L.on) return;
    L.on = false; this.lit = this.lit.filter(q => q !== L); this.near = this.near.filter(q => q !== L); this.sortT = 0; for (const l of this.pool) if (l.lamp === L) { l.lamp = null; l.intensity = 0; }
    const S = this.points.geometry.attributes.size; S.array[i] = 0; S.needsUpdate = true;
  }
  dispose() {
    this.scene.remove(this.points); this.points.geometry.dispose(); this.mat.dispose();
    for (const l of this.pool) this.scene.remove(l);
  }
}
