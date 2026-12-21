// ---- weather on the open maps: it drifts between clear, overcast, rain and storms (the jungle wet,
// the forest often grey, home now and then; the desert dry, but with dust blowing up into a storm).
// It greys the sky and the light, closes the fog in, and fills the air around the camera with rain
// (or blown sand); storms flash and rumble
import * as THREE from 'three';
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// per land: how likely each kind of weather is (clear, overcast, rain, storm), and whether it's dust
const CLIMATE = {
  jungle: [0.25, 0.25, 0.3, 0.2], forest: [0.35, 0.3, 0.25, 0.1], farm: [0.5, 0.25, 0.18, 0.07], desert: [0.7, 0.15, 0, 0.15],
};
const N = 2600, BOX = 34;
export class Weather {
  constructor(scene, env) {
    this.scene = scene; this.env = env;
    const veg = env.themeT?.veg || 'farm';
    this.P = CLIMATE[veg] || CLIMATE.farm; this.dust = veg === 'desert';
    this.cur = { over: 0, rain: 0 }; this.want = { over: 0, rain: 0 }; this.t = 0; this.next = 0;
    this.fog0 = scene.fog ? { near: scene.fog.near, far: scene.fog.far } : null;
    // the drops: short streaks, each a line from its head back along its fall
    const P = new Float32Array(N * 6), g = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * BOX * 2, y = Math.random() * BOX, z = (Math.random() - 0.5) * BOX * 2; P.set([x, y, z, x, y + 0.5, z], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    this.mat = new THREE.LineBasicMaterial({ color: this.dust ? 0xc8a878 : 0xaab8c4, transparent: true, opacity: 0, depthWrite: false, fog: true });
    this.lines = new THREE.LineSegments(g, this.mat); this.lines.frustumCulled = false; this.lines.renderOrder = 6;
    scene.add(this.lines);
    this.flash = 0; this.roll(true);
  }
  // the next weather, and how long till the one after
  roll(first) {
    const r = Math.random(), P = this.P; let k = 0, a = P[0];
    while (k < 3 && r > a) { k++; a += P[k]; }
    if (first && Math.random() < 0.5) k = Math.min(k, 1);   // (mostly start the job dry)
    this.kind = ['clear', 'overcast', 'rain', 'storm'][k];
    this.want = { over: [0, 0.65, 0.85, 1][k], rain: [0, 0, 0.6, 1][k] };
    if (this.dust && k === 2) this.want.rain = 0;   // (no rain in the desert; a dust storm, if it blows)
    this.next = this.t + 150 + Math.random() * 240;
  }
  update(dt, cam, game) {
    this.t += dt;
    if (this.t > this.next) this.roll();
    const C = this.cur, W = this.want, k = Math.min(1, dt / 25);   // (it comes on over half a minute or so)
    C.over = lerp(C.over, W.over, k); C.rain = lerp(C.rain, W.rain, k);
    const indoor = (game._encl ?? 1) < 0.9;
    // the air: the drops (or the sand) round the camera, falling and blown
    const vis = C.rain > 0.02 && !indoor;
    this.lines.visible = vis;
    if (vis) {
      const pos = this.lines.geometry.attributes.position, A = pos.array, n = Math.floor(N * C.rain);
      const fall = (this.dust ? 4 : 17) * dt, wx = (this.dust ? 14 : 2.5) * dt * C.rain, len = this.dust ? 0.15 : 0.45 + C.rain * 0.3;
      const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
      for (let i = 0; i < N; i++) {
        const o = i * 6;
        if (i >= n) { A[o + 1] = A[o + 4] = -1e4; continue; }
        let x = A[o] + wx, y = A[o + 1] - fall, z = A[o + 2];
        if (this.dust) y += Math.sin(this.t * 3 + i) * dt * 2;
        // (kept in a box round the camera: what falls out of it comes back in at the top)
        if (y < cy - 8 || y < -9000) { y = cy + BOX * (0.4 + Math.random() * 0.6); x = cx + (Math.random() - 0.5) * BOX * 2; z = cz + (Math.random() - 0.5) * BOX * 2; }
        if (x - cx > BOX) x -= BOX * 2; else if (cx - x > BOX) x += BOX * 2;
        if (z - cz > BOX) z -= BOX * 2; else if (cz - z > BOX) z += BOX * 2;
        A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = x - wx * 3; A[o + 4] = y + len; A[o + 5] = z;
      }
      pos.needsUpdate = true;
      this.mat.opacity = (this.dust ? 0.35 : 0.45) * Math.min(1, C.rain * 1.5);
    }
    // the sky and the light: grey, dim, the fog closing in (thick in a dust storm)
    const env = this.env, f = this.scene.fog, o = C.over, dz = this.dust ? C.over * (this.kind === 'storm' ? 1 : 0.3) : 0;
    if (f && this.fog0) {
      const shrink = this.dust ? 1 - 0.85 * dz : 1 - 0.55 * o - 0.15 * C.rain;
      f.near = this.fog0.near * shrink; f.far = this.fog0.far * shrink;
      f.color.lerp(this.dust ? new THREE.Color(0xb89a70) : new THREE.Color(0x6a7078), this.dust ? dz * 0.8 : o * 0.6);
    }
    if (env.sunLight) env.sunLight.intensity *= 1 - 0.7 * o;
    if (env.hemiLight) env.hemiLight.intensity *= 1 - 0.3 * o;
    const U = game.dayNight?.uni;
    if (U) { const grey = this.dust ? new THREE.Color(0xb8a080) : new THREE.Color(0x707880); U.uTop.value.lerp(grey, o * 0.7); U.uHorizon.value.lerp(grey, o * 0.6); U.uHaze.value.lerp(grey, o * 0.6); U.uSunUp.value *= 1 - 0.8 * o; }
    // storms: lightning (not in the desert), and the thunder after
    if (this.kind === 'storm' && !this.dust && C.rain > 0.6 && Math.random() < dt / 12) {
      this.flash = 1; const far = 300 + Math.random() * 2000;
      setTimeout(() => game.audio?.thunder?.(1 - far / 2600), far / 343 * 1000);
    }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 5); if (env.hemiLight) env.hemiLight.intensity += this.flash * (Math.random() < 0.5 ? 2.5 : 1); }
    return { rain: this.dust ? 0 : C.rain, wind: this.dust ? dz : C.over * 0.5 + C.rain * 0.3 };
  }
  dispose() { this.scene.remove(this.lines); this.lines.geometry.dispose(); this.mat.dispose(); }
}
