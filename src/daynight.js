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
    float mw = band * (0.35 + 0.65 * fbm(vec2(atan(d.z, d.x) * 6.0, d.y * 9.0)));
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
  float ridge = 0.012 + 0.03 * (0.55 * max(0.0, sin(az * 3.0 + 1.3)) + 0.3 * abs(sin(az * 8.1 + 0.4)) + 0.15 * abs(sin(az * 21.9 + 2.0)));
  float ridge2 = 0.006 + 0.018 * (0.6 * max(0.0, sin(az * 5.0 + 4.1)) + 0.4 * abs(sin(az * 13.3 + 1.1)));
  if (h < ridge) col = mix(col, uRidge, 0.55);
  if (h < ridge2) col = mix(col, mix(uRidge, uHaze, 0.35), 0.75);
  // below the horizon: the haze
  col = mix(col, uHaze, smoothstep(0.004, -0.03, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const C = (h) => new THREE.Color(h);
const mixC = (a, b, t) => a.clone().lerp(b, Math.max(0, Math.min(1, t)));
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class DayNight {
  // theme: the map's day colours (sky [horizon, top], fog [col, near, far], hemi [sky, ground, k], sun [col, k])
  constructor(scene, env, theme, t0 = 0.08) {
    this.scene = scene; this.env = env; this.t = t0; this.time = 0;
    this.T = theme;
    this.dayTop = mixC(C(theme.sky[1]), C('#2e5f9e'), 0.45);
    this.dayHorizon = mixC(C(theme.fog[0]), C('#8fa6b8'), 0.35);
    this.uni = {
      uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() },
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uRidge: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() }, uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
      uNight: { value: 0 }, uTime: { value: 0 }, uSunUp: { value: 1 }, uCover: { value: 0.5 + Math.random() * 0.12 },
    };
    const mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), mat);
    this.dome.frustumCulled = false; this.dome.renderOrder = -10;
    scene.add(this.dome);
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
    if (cam) this.dome.position.copy(cam.position);
    // the fog takes the horizon's colour
    if (this.scene.fog) this.scene.fog.color.copy(haze);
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
