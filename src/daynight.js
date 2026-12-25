// Day and night on the open maps: twenty minutes round, ten of daylight and ten of dark. The sky is a
// dome drawn by a shader round the camera: blue overhead, hazy at the horizon (the same colour as the
// fog, so the land fades into it), the far ridges along it, clouds drifting over, the sun, and at night
// the moon, the stars and the Milky Way. The sun (or the moon) and the sky light are turned and
// coloured to match, and the fog darkens with them.
import * as THREE from 'three';

export const CYCLE = 1200;          // seconds for a whole day
// t: 0 sunrise, 0.25 noon, 0.5 sunset, 0.75 midnight
export const clockOf = (t) => { const h = (6 + t * 24) % 24; return [Math.floor(h), Math.floor((h % 1) * 60)]; };

const VERT = `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; gl_Position.z *= 0.99999;   // (always at the far plane: drawn behind everything)
}`;
const FRAG = `
uniform float uFogK; uniform vec3 uFogCol;
uniform vec3 uSun, uMoon, uTop, uHorizon, uHaze, uSunCol, uCloudLit, uCloudDark, uRidge;
uniform float uNight, uTime, uSunUp, uCover;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  // the sky's gradient, and the haze along the horizon
  vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.45));
  // the low sun warms the sky round it
  float sd = max(dot(d, uSun), 0.0);
  col += uSunCol * (pow(sd, 6.0) * 0.18 + pow(sd, 60.0) * 0.35) * uSunUp;
  // stars and the Milky Way (a band of faint glow and thicker stars), at night only
  if (uNight > 0.01 && h > -0.02) {
    vec3 bandN = normalize(vec3(0.35, 0.4, 0.85));
    float band = exp(-pow(dot(d, bandN) / 0.22, 2.0));
    float mw = band * (0.35 + 0.65 * fbm(d.xz * 7.0 + vec2(d.y * 4.0, -d.y * 3.0)));
    col += vec3(0.05, 0.055, 0.075) * mw * uNight;
    vec3 p = d * 260.0, c = floor(p);
    float r = hash(c);
    float thresh = 0.965 - band * 0.03;
    if (r > thresh) {
      vec3 sp = c + 0.5 + (vec3(hash(c + 1.3), hash(c + 7.1), hash(c + 3.7)) - 0.5) * 0.6;
      float dist = length(p - sp);
      float b = smoothstep(0.32, 0.0, dist) * pow((r - thresh) / (1.0 - thresh), 1.6);
      float tw = 0.75 + 0.25 * sin(uTime * (2.0 + r * 5.0) + r * 60.0);
      vec3 tint = mix(vec3(0.8, 0.88, 1.0), vec3(1.0, 0.9, 0.75), hash(c + 9.9));
      col += tint * b * tw * 2.2 * uNight * smoothstep(-0.02, 0.15, h);
    }
  }
  // the sun's disc; the moon's, a little shaded on one side
  col += uSunCol * smoothstep(0.99965, 0.99985, sd) * 6.0 * uSunUp;
  float md = dot(d, uMoon);
  if (md > 0.9993) { float lit = 0.75 + 0.25 * dot(normalize(d - uMoon * md), normalize(cross(uMoon, vec3(0, 1, 0)))); col = mix(col, vec3(0.92, 0.94, 1.0) * lit * 1.4, smoothstep(0.9993, 0.99955, md) * uNight); }
  col += vec3(0.5, 0.55, 0.7) * pow(max(md, 0.0), 300.0) * 0.25 * uNight;
  // clouds: a drifting layer overhead, thinning to the horizon
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(uTime * 0.006, uTime * 0.0025);
    float n = fbm(uv);
    float cov = smoothstep(uCover, uCover + 0.28, n) * smoothstep(0.0, 0.18, h);
    float shade = fbm(uv * 1.7 + 4.0);
    vec3 cc = mix(uCloudDark, uCloudLit, 0.55 + 0.45 * shade);
    cc += uSunCol * pow(sd, 4.0) * 0.25 * uSunUp;
    col = mix(col, cc, cov * 0.92);
  }
  // the far ridges along the horizon, hazed into the fog's colour
  float az = atan(d.z, d.x);
  float ridge = 0.012 + 0.03 * (0.55 * max(0.0, sin(az * 3.0 + 1.3)) + 0.3 * abs(sin(az * 8.0 + 0.4)) + 0.15 * abs(sin(az * 22.0 + 2.0)));
  float ridge2 = 0.006 + 0.018 * (0.6 * max(0.0, sin(az * 5.0 + 4.1)) + 0.4 * abs(sin(az * 13.0 + 1.1)));
  if (h < ridge) col = mix(col, uRidge, 0.55);
  if (h < ridge2) col = mix(col, mix(uRidge, uHaze, 0.35), 0.75);
  // the fog over the sky too, as thick as it is on the land: up from the horizon (higher the thicker it
  // is), and in heavy weather a veil over all of it, the stars and the clouds dimmed behind it
  col = mix(col, uFogCol, uFogK * (1.0 - smoothstep(-0.01, 0.05 + 0.45 * uFogK, h)));
  col = mix(col, uFogCol, 0.35 * uFogK * uFogK);
  // below the horizon: the haze
  col = mix(col, uHaze, smoothstep(0.004, -0.03, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const C = (h) => new THREE.Color(h);
const mixC = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// things crossing the sky, drawn out at the far plane like the dome (behind everything, the hills in
// front): now and then an airliner high over, a contrail behind it by day and its winking lights by
// night; and, very rarely in the dark, a shooting star
const SKY_V = `attribute vec4 col; attribute float sz; varying vec4 vC;
  void main() { vC = col; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z *= 0.99999; gl_PointSize = sz; }`;
const SKY_F = `varying vec4 vC; uniform float uPt;
  void main() { float a = vC.a; if (uPt > 0.5) { vec2 d = gl_PointCoord - 0.5; a *= smoothstep(0.5, 0.15, length(d)); } if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb, a); }`;
class SkyTraffic {
  constructor(parent) {
    const mk = (n, pts) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
      g.setAttribute('sz', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
      g.setDrawRange(0, 0);
      const m = new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: { uPt: { value: pts ? 1 : 0 } }, transparent: true, depthWrite: false, blending: pts ? THREE.AdditiveBlending : THREE.NormalBlending });
      const o = pts ? new THREE.Points(g, m) : new THREE.LineSegments(g, m);
      o.frustumCulled = false; o.renderOrder = -9; parent.add(o); return o;
    };
    this.lines = mk(96, false); this.pts = mk(40, true);
    this.planes = []; this.nextPlane = 20 + Math.random() * 60; this.nextHeli = 60 + Math.random() * 120; this.star = null; this.t = 0;
    this.sounds = [];   // (what's up there to be heard: { id, kind, g, pan }, for the audio)
  }
  update(dt, night, dpr, cam) {
    this.t += dt;
    // a light plane: a little Cessna droning over, lower than the airliners
    if ((this.nextCessna = (this.nextCessna ?? 40 + Math.random() * 100) - dt) <= 0 && !this.planes.some(q => q.cessna)) {
      this.nextCessna = 110 + Math.random() * 200;
      const h = Math.random() * 6.28, off = (Math.random() - 0.5) * 900, d = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), side = new THREE.Vector3(-d.z, 0, d.x);
      this.planes.push({ cessna: true, id: 'c' + Math.random(), p: d.clone().multiplyScalar(-1050).addScaledVector(side, off).setY(110 + Math.random() * 70), d, v: 20 + Math.random() * 6, t: 0, ph: Math.random() * 6 });
    }
    // a helicopter: low, and closer, chopping across on its way somewhere
    if ((this.nextHeli -= dt) <= 0 && !this.planes.some(q => q.heli)) {
      this.nextHeli = 120 + Math.random() * 200;
      const h = Math.random() * 6.28, off = (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 380), d = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), side = new THREE.Vector3(-d.z, 0, d.x);
      this.planes.push({ heli: true, id: 'h' + Math.random(), p: d.clone().multiplyScalar(-1000).addScaledVector(side, off).setY(55 + Math.random() * 60), d, v: 32 + Math.random() * 12, t: 0, ph: Math.random() * 6 });
    }
    // an airliner now and then (one or two up at once at most), crossing the whole sky in a couple of minutes
    if ((this.nextPlane -= dt) <= 0 && this.planes.length < 2) {
      this.nextPlane = 70 + Math.random() * 150;
      const h = Math.random() * 6.28, off = (Math.random() - 0.5) * 500, d = new THREE.Vector3(Math.cos(h), 0, Math.sin(h)), side = new THREE.Vector3(-d.z, 0, d.x);
      this.planes.push({ id: 'j' + Math.random(), p: d.clone().multiplyScalar(-1100).addScaledVector(side, off).setY(240 + Math.random() * 120), d, v: 9 + Math.random() * 5, t: 0, ph: Math.random() * 6 });
    }
    // a shooting star: very rare, and only well after dark
    if (!this.star && night > 0.85 && Math.random() < dt / 900) {
      const az = Math.random() * 6.28, el = 0.5 + Math.random() * 0.6, p = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(400);
      const v = new THREE.Vector3().randomDirection(); v.addScaledVector(p.clone().normalize(), -v.dot(p.clone().normalize())); v.y -= 0.4 * v.length(); v.setLength(260 + Math.random() * 200);
      this.star = { p, v, t: 0, T: 0.5 + Math.random() * 0.6 };
    }
    const L = this.lines.geometry, P = this.pts.geometry, lp = L.attributes.position.array, lc = L.attributes.col.array, pp = P.attributes.position.array, pc = P.attributes.col.array, ps = P.attributes.sz.array;
    let nl = 0, np = 0;
    const line = (a, b, ca, cb) => { lp.set([a.x, a.y, a.z, b.x, b.y, b.z], nl * 3); lc.set(ca, nl * 4); lc.set(cb, nl * 4 + 4); nl += 2; };
    const pt = (a, c, s) => { pp.set([a.x, a.y, a.z], np * 3); pc.set(c, np * 4); ps[np] = s * dpr; np++; };
    const day = 1 - night, _a = new THREE.Vector3(), _b = new THREE.Vector3();
    for (let i = this.planes.length - 1; i >= 0; i--) {
      const q = this.planes[i]; q.t += dt; q.p.addScaledVector(q.d, q.v * dt);
      if (q.p.dot(q.d) > 1100) { this.planes.splice(i, 1); continue; }
      if (q.heli) {
        // (a dark body, the rotor a blur over it; a red beacon by night)
        const el = q.p.y / q.p.length(), vis = Math.min(1, Math.max(0, (el - 0.03) / 0.06)), side = (this._hs || (this._hs = new THREE.Vector3())).set(-q.d.z, 0, q.d.x);   // (its own vector: _b is a line's end below)
        const c0 = [0.12, 0.13, 0.14, 0.9 * day * vis];
        line(_a.copy(q.p).addScaledVector(q.d, 1.1), _b.copy(q.p).addScaledVector(q.d, -1.4), c0, c0);
        const rs = Math.sin(this.t * 40) * 1.6; side.set(-q.d.z, 0, q.d.x);
        const c1 = [0.12, 0.13, 0.14, 0.4 * day * vis];
        line(_a.copy(q.p).addScaledVector(side, rs).setY(q.p.y + 0.45), _b.copy(q.p).addScaledVector(side, -rs).setY(q.p.y + 0.45), c1, c1);
        if (night > 0.2) {
          const n = night * vis; side.set(-q.d.z, 0, q.d.x);
          pt(_a.copy(q.p).addScaledVector(side, 0.5), [1, 0.15, 0.1, n * 0.8], 2.6); pt(_a.copy(q.p).addScaledVector(side, -0.5), [0.2, 1, 0.3, n * 0.8], 2.6);   // (port red, starboard green: steady)
          if (((this.t + q.ph) % 1.1) < 0.15) pt(_a.copy(q.p).setY(q.p.y - 0.3), [1, 0.1, 0.05, n], 3.8);   // (the red beacon under it, flashing)
        }
        continue;
      }
      if (q.cessna) {
        // (a small dark cross: fuselage and wing)
        const el = q.p.y / q.p.length(), vis = Math.min(1, Math.max(0, (el - 0.05) / 0.08)), side = _b.set(-q.d.z, 0, q.d.x).clone();
        const c0 = [0.16, 0.17, 0.19, 0.85 * day * vis];
        line(_a.copy(q.p).addScaledVector(q.d, 0.8), _b.copy(q.p).addScaledVector(q.d, -0.9), c0, c0);
        line(_a.copy(q.p).addScaledVector(side, 1.1), _b.copy(q.p).addScaledVector(side, -1.1), c0, c0);
        if (night > 0.2) {
          const n = night * vis, cyc = (this.t + q.ph) % 1.4;
          pt(_a.copy(q.p).addScaledVector(side, 1.1), [1, 0.15, 0.1, n * 0.8], 2.6); pt(_a.copy(q.p).addScaledVector(side, -1.1), [0.2, 1, 0.3, n * 0.8], 2.6);   // (nav lights, steady)
          if (cyc < 0.06) { pt(_a.copy(q.p).addScaledVector(side, 1.1), [1, 1, 1, n], 4); pt(_a.copy(q.p).addScaledVector(side, -1.1), [1, 1, 1, n], 4); }   // (wingtip strobes)
        }
        continue;
      }
      // (fading in and out near the horizon, where the haze has it)
      const el = q.p.y / q.p.length(), vis = Math.min(1, Math.max(0, (el - 0.08) / 0.12));
      // the plane itself: a dark speck by day
      _a.copy(q.p).addScaledVector(q.d, 1.6); _b.copy(q.p).addScaledVector(q.d, -1.6);
      line(_a, _b, [0.2, 0.21, 0.24, 0.85 * day * vis], [0.2, 0.21, 0.24, 0.85 * day * vis]);
      // its contrail: white, thin, a long way back, fading
      for (let k = 0; k < 6; k++) {
        _a.copy(q.p).addScaledVector(q.d, -3 - k * 14); _b.copy(q.p).addScaledVector(q.d, -3 - (k + 1) * 14);
        const al = 0.55 * day * vis * Math.min(1, q.t / 8);
        line(_a, _b, [0.96, 0.96, 0.98, al * (1 - k / 6)], [0.96, 0.96, 0.98, al * (1 - (k + 1) / 6)]);
      }
      // by night: red and green at the wingtips, a white strobe
      if (night > 0.2) {
        // (nav lights steady, red port and green starboard; the red beacon on the belly flashing; the
        // white wingtip strobes in a double flash)
        const side = _b.set(-q.d.z, 0, q.d.x).clone(), n = night * vis, cyc = (this.t + q.ph) % 1.2;
        pt(_a.copy(q.p).addScaledVector(side, 1.4), [1, 0.15, 0.1, n * 0.85], 3);
        pt(_a.copy(q.p).addScaledVector(side, -1.4), [0.2, 1, 0.3, n * 0.85], 3);
        if (((this.t + q.ph + 0.5) % 1) < 0.12) pt(_a.copy(q.p).setY(q.p.y - 0.2), [1, 0.1, 0.05, n], 3.8);
        if (cyc < 0.05 || (cyc > 0.15 && cyc < 0.2)) { pt(_a.copy(q.p).addScaledVector(side, 1.4), [1, 1, 1, n], 4.5); pt(_a.copy(q.p).addScaledVector(side, -1.4), [1, 1, 1, n], 4.5); }
      }
    }
    if (this.star) {
      const S = this.star; S.t += dt; S.p.addScaledVector(S.v, dt);
      const k = S.t / S.T, al = Math.sin(Math.min(1, k) * Math.PI) * night;
      if (k >= 1) this.star = null;
      else {
        _a.copy(S.p).addScaledVector(S.v, -0.12);
        line(S.p, _a, [0.95, 0.97, 1, al], [0.7, 0.8, 1, 0]);
        pt(S.p, [1, 1, 1, al], 3);
      }
    }
    // what can be heard: jets a far rumble that swells overhead, helis a thudding chop that comes and goes with distance
    this.sounds.length = 0;
    const R = cam ? _b.set(1, 0, 0).applyQuaternion(cam.quaternion) : null;
    for (const q of this.planes) {
      const d = q.p.length(), el = q.p.y / d, pan = R ? Math.max(-1, Math.min(1, (q.p.x * R.x + q.p.z * R.z) / d * 1.2)) : 0;
      const g = q.heli ? Math.max(0, 1 - (d - 120) / 950) ** 2 : Math.max(0, (el - 0.05) / 0.5) ** 1.5 * Math.min(1, q.t / 10);
      this.sounds.push({ id: q.id, kind: q.heli ? 'heli' : q.cessna ? 'prop' : 'jet', g: q.cessna ? Math.max(0, 1 - (d - 150) / 1000) ** 2 : g, pan });
    }
    for (const g of [L, P]) for (const k of ['position', 'col', 'sz']) g.attributes[k].needsUpdate = true;
    L.setDrawRange(0, nl); P.setDrawRange(0, np);
  }
}

export class DayNight {
  // theme: the map's day colours (sky [horizon, top], fog [col, near, far], hemi [sky, ground, k], sun [col, k])
  constructor(scene, env, theme, t0 = 0.08) {
    this.scene = scene; this.env = env; this.t = t0; this.time = 0;
    this.T = theme;
    this.dayTop = mixC(C(theme.sky[1]), C('#2e5f9e'), 0.45);
    this.dayHorizon = mixC(C(theme.fog[0]), C('#8fa6b8'), 0.35);
    this.uni = {
      uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() },
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uFogK: { value: 0.3 }, uFogCol: { value: new THREE.Color() }, uRidge: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
      uNight: { value: 0 }, uTime: { value: 0 }, uSunUp: { value: 1 }, uCover: { value: 0.5 + Math.random() * 0.12 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);
    this.traffic = new SkyTraffic(this.dome);
    scene.background = null;
    this.sunDir = new THREE.Vector3(); this.lightDir = new THREE.Vector3(0.4, 0.8, 0.4);
    this.update(0, null);
  }
  dispose() { this.scene.remove(this.dome); this.dome.geometry.dispose(); this.dome.material.dispose(); }
  // the sun's height: up through the first half of the cycle, down through the second
  get elev() { return Math.sin(this.t * Math.PI * 2); }
  get night() { return ss(0.05, -0.12, this.elev); }   // 0 by day, 1 in the dark
  update(dt, cam) {
    this.t = (this.t + dt / CYCLE) % 1; this.time += dt;
    const a = this.t * Math.PI * 2, e = Math.sin(a), T = this.T;
    // the sun crosses from the east (+x) over the south to the west, a little tilted
    this.sunDir.set(Math.cos(a), Math.sin(a) * 0.92, 0.38).normalize();
    const moon = new THREE.Vector3(-this.sunDir.x, -this.sunDir.y, 0.25).normalize();
    const night = this.night, gold = ss(0.35, 0.04, e) * ss(-0.12, 0.02, e);   // low sun, either end of the day
    const dusk = ss(0.08, -0.06, e) * ss(-0.3, -0.06, e);
    // the sky's colours through the day
    let top = mixC(this.dayTop, C('#3e5f8c'), gold * 0.6), hor = mixC(this.dayHorizon, C('#e0a070'), gold * 0.75);
    top = mixC(top, C('#1c2340'), dusk); hor = mixC(hor, C('#5a4458'), dusk);
    top = mixC(top, C('#02040a'), night * (1 - dusk * 0.5)); hor = mixC(hor, C('#0a0f1c'), night * (1 - dusk * 0.4));
    const sunCol = mixC(C(T.sun[0]), C('#ff9a50'), gold);
    const U = this.uni;
    U.uSun.value.copy(this.sunDir); U.uMoon.value.copy(moon);
    U.uTop.value.copy(top); U.uHorizon.value.copy(hor);
    const haze = mixC(hor, C('#05070c'), night * 0.3);
    U.uHaze.value.copy(haze); U.uRidge.value.copy(mixC(haze, C('#3a3e48'), 0.35 * (1 - night)));
    U.uSunCol.value.copy(sunCol); U.uSunUp.value = ss(-0.06, 0.04, e);
    U.uCloudLit.value.copy(mixC(mixC(C('#f4f2ee'), C('#f0b080'), gold), C('#2a3040'), night));
    U.uCloudDark.value.copy(mixC(mixC(C('#9aa4b0'), C('#7a5a6a'), gold), C('#0c1018'), night));
    U.uNight.value = night; U.uTime.value = this.time;
    this.traffic.update(dt, night, Math.min(2, window.devicePixelRatio || 1), cam);
    if (cam) this.dome.position.copy(cam.position);
    // the fog takes the horizon's colour
    if (this.scene.fog) this.scene.fog.color.copy(haze);
    // (how thick: the sky's band of it from how close the fog comes in, rain and dust closing it)
    if (this.scene.fog) U.uFogCol.value = this.scene.fog.color;   // (the same colour object: whatever the weather's made of it by the time it's drawn)
    U.uFogK.value = this.scene.fog ? Math.max(0.15, Math.min(1, Math.pow(300 / Math.max(1, this.scene.fog.far), 1.5))) : 0.15;
    // the light: the sun by day, the moon by night (cross-faded through the horizon)
    const env = this.env, key = env.sunLight, hemi = env.hemiLight;
    if (key) {
      const sunK = ss(-0.06, 0.22, e), moonK = 0.65 + 0.35 * ss(-0.04, -0.25, e);
      if (e > -0.04) { this.lightDir.copy(this.sunDir); this.lightDir.y = Math.max(this.lightDir.y, 0.12); key.color.copy(sunCol); key.intensity = T.sun[1] * 0.85 * sunK; }
      else { this.lightDir.copy(moon); this.lightDir.y = Math.max(this.lightDir.y, 0.25); key.color.set(0x8ea4d8); key.intensity = 0.75 * moonK; }
      this.lightDir.normalize();
    }
    if (hemi) {
      hemi.intensity = T.hemi[2] * (1 - night * 0.72) * (1 - gold * 0.25);
      hemi.color.copy(mixC(mixC(C(T.hemi[0]), C('#f0c8a0'), gold), C('#4a5a88'), night));
      hemi.groundColor.copy(mixC(C(T.hemi[1]), C('#0c0c10'), night));
    }
  }
  clock() { return clockOf(this.t); }
}
