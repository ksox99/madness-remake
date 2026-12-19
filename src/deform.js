// Soft ground: sand (and later snow) that takes an imprint. Boots leave prints, tyres cut ruts, a
// body dragged through it leaves a furrow, rounds and blasts dig holes. The dents live in a height
// field 64 m across that travels with you (wrapped round, so moving on only clears the strip coming
// into reach); the ground's shader reads it to shade the dents (their slopes light and shadow like
// real ones, the bottoms a little darker) and fades it out toward the edge of the patch.
import * as THREE from 'three';

const N = 1024, MASK = N - 1, TX = 1 / 24, SPAN = N * TX;   // 1024 texels of 4.2 cm: 43 m
const DEPTH = 0.12;                                          // the deepest dent the field holds (m)
const Q = 127 / DEPTH;                                       // texel units per metre of depth

export class Deform {
  constructor() {
    this.data = new Uint8Array(N * N).fill(128);
    const t = this.tex = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    this.u = { defMap: { value: t }, defC: { value: new THREE.Vector2() }, defSpan: { value: SPAN }, defDepth: { value: DEPTH }, defTint: { value: 6 }, defBump: { value: 1.2 }, defSun: { value: new THREE.Vector2(-0.38, 0.43) } };
    this.cx = 0; this.cz = 0;   // the middle of the patch, in texels
    this.dirty = false; this.lastUp = 0; this.mats = new Set(); this.on = false;
    this.env = null;
  }
  // the ground meshes of a new level (the ones marked userData.deform): their material gets the dents.
  // soft: how readily it gives (sand 1, snow later deeper)
  setLevel(env) {
    this.env = env; this.on = false; this.soft = env.softGround || 1;
    this.data.fill(128); this.dirty = true;
    if (!env.softGround) return;
    env.group.traverse((o) => { if (o.isMesh && o.userData.deform && o.material) this.attach(o.material); });
    this.on = true;
    const s = env.start || { x: 0, z: 0 };
    this.cx = Math.round(s.x / TX); this.cz = Math.round(s.z / TX);
    this.u.defC.value.set(this.cx * TX, this.cz * TX);
  }
  attach(mat) {
    if (this.mats.has(mat)) return;
    this.mats.add(mat);
    const u = this.u;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDefW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvDefW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vDefW;
uniform sampler2D defMap; uniform vec2 defC, defSun; uniform float defSpan, defDepth, defTint, defBump;
float defH(vec2 p) { return (texture2D(defMap, p / defSpan).r - 0.50196) * (defDepth / 0.498); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
vec2 dP = vDefW.xz;
float dFe = 1.0 - smoothstep(defSpan * 0.5 - 7.0, defSpan * 0.5 - 1.5, max(abs(dP.x - defC.x), abs(dP.y - defC.y)));
float dE = defSpan / 1024.0;
float dH = defH(dP) * dFe;
float dHx = (defH(dP + vec2(dE, 0.0)) - defH(dP - vec2(dE, 0.0))) * dFe / (2.0 * dE);
float dHz = (defH(dP + vec2(0.0, dE)) - defH(dP - vec2(0.0, dE))) * dFe / (2.0 * dE);
// (darker down in a dent; its walls lit on the sun's side and shadowed on the other, which is what
// makes a print read in sand)
diffuseColor.rgb *= (1.0 + clamp(dH * defTint, -0.3, 0.08)) * (1.0 + clamp((-dHx * defSun.x - dHz * defSun.y) * 1.5, -0.45, 0.32));`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize(normal + (viewMatrix * vec4(-dHx * defBump, 0.0, -dHz * defBump, 0.0)).xyz);`);
    };
    mat.customProgramCacheKey = () => 'deform1';
    mat.needsUpdate = true;
  }
  // the patch moves with you (x, z: where you are)
  follow(x, z, now) {
    if (!this.on) return;
    const nx = Math.round(x / TX), nz = Math.round(z / TX);
    if (Math.abs(nx - this.cx) > 120 || Math.abs(nz - this.cz) > 120) {   // (5 m off the middle)
      const d = this.data;
      if (Math.abs(nx - this.cx) >= N || Math.abs(nz - this.cz) >= N) d.fill(128);
      else {
        // the columns and rows coming into the patch are cleared (they held what was on the far side)
        const ax = nx > this.cx ? this.cx + N / 2 : nx - N / 2, bx = nx > this.cx ? nx + N / 2 : this.cx - N / 2;
        for (let i = ax; i < bx; i++) { const c = i & MASK; for (let j = 0; j < N; j++) d[j * N + c] = 128; }
        const az = nz > this.cz ? this.cz + N / 2 : nz - N / 2, bz = nz > this.cz ? nz + N / 2 : this.cz - N / 2;
        for (let j = az; j < bz; j++) d.fill(128, (j & MASK) * N, (j & MASK) * N + N);
      }
      this.cx = nx; this.cz = nz; this.dirty = true;
      this.u.defC.value.set(nx * TX, nz * TX);
    }
    // (sent to the GPU at most 25 times a second)
    if (this.dirty && now - this.lastUp > 40) { this.tex.needsUpdate = true; this.dirty = false; this.lastUp = now; }
  }
  // is (x, y, z) down on the soft ground (not on a floor, a deck or a rock)?
  onGround(x, y, z, slack = 0.15) {
    if (!this.on) return false;
    const e = this.env, g = e.floorAt(x, z);
    if (y > g + slack) return false;
    for (const b of e.near(x, z, 0)) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y > g - 0.05 && b.min.y < g + 0.4) return false;
    return true;
  }
  inPatch(x, z) { return Math.abs(x / TX - this.cx) < N / 2 - 8 && Math.abs(z / TX - this.cz) < N / 2 - 8; }
  // press a shape in: fn(u, v) gives the depth (m, positive down) at texel offset (u, v) metres from
  // (x, z), or a negative number for a raised rim; only ever deepens a dent, rims only build on flat
  press(x, z, R, fn) {
    if (!this.on || !this.inPatch(x, z)) return;
    const d = this.data, k = Q * this.soft;
    const i0 = Math.floor((x - R) / TX), i1 = Math.ceil((x + R) / TX), j0 = Math.floor((z - R) / TX), j1 = Math.ceil((z + R) / TX);
    for (let j = j0; j <= j1; j++) {
      const v = j * TX - z, row = (j & MASK) * N;
      for (let i = i0; i <= i1; i++) {
        const h = fn(i * TX - x, v); if (h === 0) continue;
        const idx = row + (i & MASK), old = d[idx];
        if (h > 0) { const t = Math.max(1, Math.round(128 - h * k)); if (t < old) d[idx] = t; }
        else if (old >= 126) { const t = Math.min(160, Math.round(old - h * k * 0.5)); if (t > old) d[idx] = t; }
      }
    }
    this.dirty = true;
  }
  // a boot: an oval, deeper at the heel and toe, with a little sand pushed up round it
  foot(x, z, ang, depth = 0.03) {
    const c = Math.cos(ang), s = Math.sin(ang);
    this.press(x, z, 0.26, (u, v) => {
      const a = (u * c + v * s) / 0.17, b = (-u * s + v * c) / (0.068 * (1 - 0.18 * Math.abs(a)));   // (a along the foot, b across)
      const r = a * a + b * b;
      if (r < 1) return depth * (0.75 + 0.25 * Math.abs(a)) * (1 - r * r * 0.5);
      if (r < 1.9) return -depth * 0.25 * (1 - Math.abs(r - 1.4) / 0.5);
      return 0;
    });
  }
  // a round dent (a knee, a body, a hole): r the radius, a soft edge
  dent(x, z, r, depth, rim = 0.3) {
    this.press(x, z, r * 1.5, (u, v) => {
      const q = Math.sqrt(u * u + v * v) / r;
      if (q < 1) return depth * (1 - q * q);
      if (q < 1.5 && rim) return -depth * rim * (1 - Math.abs(q - 1.22) / 0.28);
      return 0;
    });
  }
  // a stroke from (x0, z0) to (x1, z1), w wide (a tyre, a dragged limb): a flat-bottomed rut with
  // its sides pushed up
  rut(x0, z0, x1, z1, w, depth, rim = 0.35) {
    const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz, hw = w / 2;
    if (L2 > 4) return;   // (a jump: don't draw a line across the gap)
    this.press((x0 + x1) / 2, (z0 + z1) / 2, Math.sqrt(L2) / 2 + hw * 1.6, (u, v) => {
      // u, v are from the stroke's middle
      const px = u + (x1 - x0) / 2, pz = v + (z1 - z0) / 2;   // from (x0, z0)
      const t = L2 > 1e-8 ? Math.max(0, Math.min(1, (px * dx + pz * dz) / L2)) : 0;
      const q = Math.hypot(px - dx * t, pz - dz * t) / hw;
      if (q < 1) return depth * (1 - Math.pow(q, 6));
      if (q < 1.6 && rim) return -depth * rim * (1 - Math.abs(q - 1.3) / 0.3);
      return 0;
    });
  }
}
