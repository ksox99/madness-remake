// What rounds and blasts do to the world itself: every hit on a wall throws dust and bits of whatever
// it's made of (sparks only off metal), and a wall that keeps being hit in one place is chewed out,
// the hole getting wider and deeper as the chips come away, until a sustained burst or a blast leaves
// a crater you could put your fist in. (Glass, doors and props: fixtures.js.)
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _c = new THREE.Color();

// what things are made of, as far as the bits that come off go: colour, and how it breaks
//   kind: stone (chips and grey dust), wood (splinters, little dust), metal (sparks), soft (dust only)
const MATS = {
  plaster: [0xd8d0c0, 'stone'], plasterT: [0xd8bc94, 'stone'], plasterB: [0xb8c8cc, 'stone'], adobe: [0xc8a878, 'stone'],
  concrete: [0x9a9890, 'stone'], tile: [0xb0a898, 'stone'], stone: [0xc0b090, 'stone'], rock: [0x8a7a68, 'stone'],
  wood: [0x9a7650, 'wood'], darkwood: [0x5a4232, 'wood'], bark: [0x5a4030, 'wood'],
  metal: [0x8a8e92, 'metal'], rust: [0x6e4a30, 'metal'], paint: [0x8a8d90, 'metal'], glass: [0x9fb4b8, 'metal'],
  sandbag: [0xb8a47c, 'soft'], hesco: [0xa89870, 'soft'], cloth: [0x8a2c24, 'soft'], clothR: [0x8a2c24, 'soft'], clothB: [0x2c4a6a, 'soft'], clothC: [0xcdbf9e, 'soft'], clothK: [0x4a3c30, 'soft'],
  dark: [0x333333, 'stone'], char: [0x2a2624, 'stone'],
};
// an arena box: by its material (metal shines; wood's brown and soft), else the map's walls
const THEME = { facility: 0x8c8c88, backrooms: 0xc8b878, forest: 0x6a5038, jungle: 0x5a4a30, desert: 0xc8a878, street: 0x8a6a5a };
function surface(B, env) {
  if (!B) return env.terrain || env.softGround ? [env.terrain ? 0xc8ac80 : 0xc8a878, 'sand'] : [THEME[env.theme] ?? 0x8c8c88, 'stone'];
  if (B.mat && MATS[B.mat]) return MATS[B.mat];
  const m = B.mesh?.material, mm = Array.isArray(m) ? m[0] : m;
  if (mm) {
    if (mm.metalness > 0.3) return [mm.color?.getHex?.() ?? 0x888888, 'metal'];
    if (B.resist != null && B.resist <= 80) return [0x8a6a48, 'wood'];
    if (mm.userData?.dust) return [mm.userData.dust, 'stone'];
    if (mm.map?.image) { const c = texAvg(mm.map.image, mm.color); if (c != null) return [c, B.resist != null && B.resist <= 80 ? 'wood' : 'stone']; }
    const c = mm.color; if (c && !mm.map && (c.r + c.g + c.b) < 2.9) return [c.getHex(), 'stone'];
  }
  return [THEME[env.theme] ?? 0x8c8c88, 'stone'];
}

// a texture's average colour (times the material's), worked out once per image
const _avg = new WeakMap();
function texAvg(img, tint) {
  if (_avg.has(img)) return _avg.get(img);
  let out = null;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, 8, 8);
    const d = x.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0;
    for (let i = 0; i < 256; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const k = (tint ? 1 : 1) / 64, tr = tint?.r ?? 1, tg = tint?.g ?? 1, tb = tint?.b ?? 1;
    out = (Math.min(255, r * k * tr) << 16) | (Math.min(255, g * k * tg) << 8) | Math.min(255, b * k * tb);
  } catch (e) { out = null; }
  _avg.set(img, out);
  return out;
}
// the crater decals: an atlas of four broken-edged pits (2x2), each with its depth (height: the wall's
// face is 1, the bottom of the pit 0), its colour (grey, tinted per crater: crushed and dusty at the
// rim, dark down in it) and its footprint (alpha: jagged, with a halo of crushed face round it). The
// depth is drawn by parallax: each pixel looks down into the pit along the line of sight (see craterMat)
function craterMaps() {
  const S = 256, W = S * 2;
  const hc = document.createElement('canvas'), cc = document.createElement('canvas');
  hc.width = hc.height = cc.width = cc.height = W;
  const H = new Float32Array(W * W), A = new Float32Array(W * W);
  for (let t = 0; t < 4; t++) {
    const ox = (t % 2) * S, oy = (t >> 1) * S, cx = S / 2, R0 = S * 0.33;
    // (value noise on a fresh random lattice per tile: lumps with no pattern to them)
    const NL = 64, lat = new Float32Array(NL * NL).map(() => Math.random());
    const L = (i, j) => lat[((j % NL + NL) % NL) * NL + ((i % NL + NL) % NL)];
    const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      return (L(i, j) * (1 - sx) + L(i + 1, j) * sx) * (1 - sy) + (L(i, j + 1) * (1 - sx) + L(i + 1, j + 1) * sx) * sy; };
    // the pit: several bowls knocked out round the strike, each with its own lumpy, jagged outline
    // (a few big waves round it and fine teeth), overlapping into one irregular hole
    const bowls = [];
    const nb = 3 + Math.floor(Math.random() * 4);
    for (let k = 0; k < nb; k++) {
      const a = Math.random() * 6.28, d = k === 0 ? 0 : R0 * (0.3 + Math.random() * 0.45);
      const harm = []; for (let q = 2; q <= 6; q++) harm.push([q, (0.28 / q * 2) * Math.random(), Math.random() * 6.28]);
      bowls.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, s: R0 * (k === 0 ? 0.7 + Math.random() * 0.25 : 0.35 + Math.random() * 0.35), harm, teeth: Math.random() * 6.28 });
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - cx, dy = y - cx;
      let depth = 0, rmin = Infinity;
      for (const bw of bowls) {
        const ex = dx - bw.x, ey = dy - bw.y, ang = Math.atan2(ey, ex);
        let f = 1; for (const [q, amp, ph] of bw.harm) f += amp * Math.cos(q * ang + ph);
        f += 0.035 * Math.sin(ang * 11 + bw.teeth) + 0.02 * Math.sin(ang * 19 + bw.teeth * 2);
        const r = Math.hypot(ex, ey) / (bw.s * Math.max(0.4, f));
        rmin = Math.min(rmin, r);
        if (r < 1) depth = Math.max(depth, Math.pow(1 - r * r, 0.6) * (0.5 + 0.5 * bw.s / R0));
      }
      // broken facets: the floor of it isn't smooth
      depth *= 0.78 + 0.22 * (vn(x / 9, y / 9) * 0.65 + vn(x / 4, y / 4) * 0.35) + (Math.random() - 0.5) * 0.04;
      const k = (oy + y) * W + ox + x;
      H[k] = 1 - Math.min(1, depth);
      // footprint: solid inside, a faint crushed halo just beyond the edge (speckled)
      A[k] = rmin < 1 ? 1 : Math.max(0, 1 - (rmin - 1) / 0.15) * 0.3;
    }
  }
  const hx = hc.getContext('2d'), cx2 = cc.getContext('2d'), hi = hx.createImageData(W, W), ci = cx2.createImageData(W, W);
  for (let k = 0; k < W * W; k++) {
    const h = H[k], deep = 1 - h;
    hi.data[k * 4] = hi.data[k * 4 + 1] = hi.data[k * 4 + 2] = h * 255; hi.data[k * 4 + 3] = 255;
    // colour: the face (pale, dusty) to the floor (dark, shadowed), with grit
    const g = (0.95 - deep * 0.55) * (0.82 + Math.random() * 0.36);
    const v = Math.max(0, Math.min(255, (A[k] < 1 && h > 0.99 ? 0.88 + Math.random() * 0.14 : g) * 255));
    ci.data[k * 4] = ci.data[k * 4 + 1] = ci.data[k * 4 + 2] = v; ci.data[k * 4 + 3] = A[k] * 255;
  }
  hx.putImageData(hi, 0, 0); cx2.putImageData(ci, 0, 0);
  const ht = new THREE.CanvasTexture(hc), ct = new THREE.CanvasTexture(cc);
  ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 4; ht.anisotropy = 4;
  return { ht, ct };
}
// a lit material (standard) whose colour is looked up through the parallax: in the vertex shader the
// eye's direction is turned into the decal's own frame; in the fragment shader it steps down into the
// height map along it until it meets the pit's floor, and the colour's read from there (the
// footprint, so the outline stays put, from where the pixel really is). Shading: the normal comes from
// the depth's slope at that point
function craterMat() {
  const { ht, ct } = craterMaps();
  const m = new THREE.MeshStandardMaterial({ map: ct, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.hMap = { value: ht }; sh.uniforms.uDepth = { value: 0.24 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aOff;\nvarying vec3 vViewTS;\nvarying vec2 vOff;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { mat4 mi = modelMatrix * instanceMatrix; vec4 wp = mi * vec4(transformed, 1.0); vec3 V = cameraPosition - wp.xyz;
          vViewTS = vec3(dot(V, normalize(mi[0].xyz)), dot(V, normalize(mi[1].xyz)), dot(V, normalize(mi[2].xyz))); vOff = aOff; }`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv * 0.5 + aOff;\n#endif');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D hMap; uniform float uDepth; varying vec3 vViewTS; varying vec2 vOff;
        float hAt(vec2 uv) { return texture2D(hMap, clamp(uv, vOff + 0.004, vOff + 0.496)).r; }
        vec2 pomUv(vec2 uv) {
          vec3 V = normalize(vViewTS);
          float layers = mix(28.0, 10.0, clamp(V.z, 0.0, 1.0)), dl = 1.0 / layers;
          vec2 dUv = V.xy / max(V.z, 0.25) * uDepth * 0.5 * dl;   // (0.5: a tile's half the atlas)
          float cur = 1.0; vec2 c = uv; float h = hAt(c);
          for (int i = 0; i < 28; i++) { if (h >= cur) break; c -= dUv; cur -= dl; h = hAt(c); }
          vec2 p = c + dUv; float a = h - cur, b = hAt(p) - (cur + dl);
          return mix(c, p, clamp(a / (a - b + 1e-5), 0.0, 1.0));
        }`)
      .replace('#include <map_fragment>', `
        vec2 puv = pomUv(vMapUv);
        vec4 sampledDiffuseColor = texture2D(map, puv);
        float foot = texture2D(map, vMapUv).a;
        diffuseColor *= vec4(sampledDiffuseColor.rgb, foot);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 1.0 / 512.0, hx = hAt(puv + vec2(e, 0.0)) - hAt(puv - vec2(e, 0.0)), hy = hAt(puv + vec2(0.0, e)) - hAt(puv - vec2(0.0, e));
          vec3 nT = normalize(vec3(-hx * 6.0, -hy * 6.0, 1.0));
          vec3 T = normalize(dFdx(vViewPosition)), Bt = normalize(dFdy(vViewPosition));
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vMapUv), st1 = dFdy(vMapUv);
          vec3 N0 = normal; vec3 q1p = cross(q1, N0), q0p = cross(N0, q0);
          vec3 Tg = q1p * st0.x + q0p * st1.x, Bg = q1p * st0.y + q0p * st1.y;
          float det = max(dot(Tg, Tg), dot(Bg, Bg)), sc = det == 0.0 ? 0.0 : inversesqrt(det);
          normal = normalize(mat3(Tg * sc, Bg * sc, N0) * nT); }`);
  };
  m.customProgramCacheKey = () => 'crater-pom';
  return m;
}

export class Damage {
  constructor(game) {
    this.game = game;
    this.cells = new Map();   // chewed places: box + spot → {e, stage}
    const N = this.N = 700;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.aOff = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.setAttribute('aOff', this.aOff);
    this.craters = new THREE.InstancedMesh(geo, craterMat(), N);
    this.craters.setColorAt(0, _c.set(1, 1, 1));
    this.craters.count = 0; this.craters.frustumCulled = false; this.craters.receiveShadow = true; this.craters.renderOrder = 2;   // (over the painted soot and blood: a pit isn't stained over flat)
    game.scene.add(this.craters);
    this.cn = 0;
  }
  reset() { this.cells.clear(); this.cn = 0; this.craters.count = 0; this.panels = []; this.cAt = []; }

  // can this box be broken up (see Panel): an upright wall or block of something that crumbles or
  // splinters, drawn as a plain box, not too many of them already
  breakable(B, kind) {
    if (!B || B.panel) return !!B?.panel;
    if (!B.breakable) return false;   // (only walls built to be broken up: none of the maps' walls, for now)
    if (kind !== 'stone' && kind !== 'wood') return false;
    if (B.deck || B.stair || B.oneWay || B.glass || B.prop || B.door || B.full || !(B.resist < 1600)) return false;
    if (B.vref) { if (!B.vref.mesh || !B.vis) return false; }
    else if (!B.mesh || !B.mesh.visible || B.mesh.geometry?.type !== 'BoxGeometry' || Array.isArray(B.mesh.material)) return false;
    const sx = B.max.x - B.min.x, sy = B.max.y - B.min.y, sz = B.max.z - B.min.z, th = Math.min(sx, sz);
    if (th > 0.65 || sy < 0.4 || Math.max(sx, sz) < 0.3) return false;
    if ((this.panels || (this.panels = [])).length >= 48) return false;
    return true;
  }
  panelFor(B, p) { if (B.panel) return B.panel; const P = new Panel(this.game, B, p); this.panels.push(P); return P; }

  // a round into the world at p (hit: the env raycast's answer), going along d
  // the wall's colour (bullet holes are tinted to it)
  tintOf(B) { const [c, k] = surface(B, this.game.env); return k === 'metal' ? 0x9a9a9a : _c.setHex(c).multiplyScalar(1.1).getHex(); }
  // is p inside a crater already (within most of its radius)
  // can a flat decal (a crater, a bullet hole) sit on this box's face? Only if the box is what's drawn:
  // an invisible collision box round something round or lumpy (a column, a palm, a rock, a drum) would
  // have it hanging in the air off the real surface
  flat(B) { return !!B && !B.door && !B.prop && !B.tree && (B.vis ?? (B.mesh ? B.mesh.visible !== false : false)); }
  inCrater(p) {
    const L = this.cAt; if (!L) return false;
    for (let i = 0; i < L.length; i++) { const c = L[i]; if (c && p.distanceToSquared(c) < c.r2) return true; }
    return false;
  }
  impact(hit, p, d, wpn, dist = 20, shooter = null) {
    const game = this.game, env = game.env, fx = game.fx, D = game.debris, B = hit.box;
    const n = _n.copy(hit.normal || _v.set(0, 1, 0));
    const [col, kind] = surface(B, env);
    const blast = wpn.pellets > 1, e = wpn.dmg * (1 + 0.5 * (wpn.pen || 0)) * (blast ? 0.3 : 1), big = Math.min(2, e / 30);
    // the round's weight against an AK's (a .45 ~1, a deer rifle ~4): everything the face throws back
    // (the plume, the chips, how far they go) goes with it
    const cs = Math.max(0.4, Math.min(4.5, wpn.dmg * (1 + 0.3 * (wpn.pen || 0)) / 35 * (blast ? 0.6 : 1))), sq = Math.sqrt(cs);
    // the round's bounce off the face, for the way bits fly (mostly back out, a bit along)
    const rf = _s.copy(d).addScaledVector(n, -2 * d.dot(n)).normalize();
    if (kind === 'metal') {
      game.gunfire.spark(p, n, Math.round(6 * cs), 0.8 + 0.25 * sq);
      if (Math.random() < 0.5 * sq) D?.burst('metal', p, n, rf, Math.round(1 + cs), 0.025, col, 3 * sq);
      for (let i = 0; i < Math.round(cs); i++) fx?.dustAt(_v.copy(p).addScaledVector(n, 0.03), n.clone().multiplyScalar(0.6 * sq), rand(0.3, 0.5) * sq, 0.12 * sq, 0x9a9a98, 0.35);
      return;
    }
    if (kind === 'sand') {
      // a spurt of sand and a hanging puff
      for (let i = 0; i < Math.round(3 + cs * 4); i++) fx?.dustAt(p, _v.set(rand(-0.6, 0.6) * sq, rand(1.2, 3.2) * (0.5 + sq * 0.5), rand(-0.6, 0.6) * sq).addScaledVector(rf, 0.8), rand(0.5, 1.1) * (0.6 + 0.4 * sq), rand(0.12, 0.25) * sq, col, 0.6);
      D?.burst('chunk', p, n, rf, Math.round(2 + cs * 3), 0.012 * (0.8 + 0.2 * sq), col, 3.2 * sq);
      return;
    }
    // stone, plaster, wood: a burst of dust out of the hole and chips flying off it, now and then a
    // spark struck off grit (stone only)
    // the plume: more of it, bigger, faster out and hanging longer the heavier the round
    const dustN = Math.round((kind === 'wood' ? 2 : kind === 'soft' ? 4 : 3) * (0.5 + cs * 0.8));
    for (let i = 0; i < dustN; i++) {
      const v = _v.copy(n).multiplyScalar(rand(1.5, 4) * (0.6 + sq * 0.4)).addScaledVector(rf, rand(0, 1.5)).add(_s.set(rand(-0.5, 0.5), rand(-0.3, 0.5), rand(-0.5, 0.5)).multiplyScalar(sq));
      fx?.dustAt(_v2.copy(p).addScaledVector(n, 0.02), v, rand(0.6, 1.3) * (0.6 + 0.4 * sq), rand(0.1, 0.2) * (0.5 + 0.5 * cs), col, kind === 'wood' ? 0.35 : 0.6);
    }
    if (kind === 'wood') D?.burst('splinter', p, n, rf, Math.round(2 + cs * 3), 0.05 * (0.8 + 0.2 * sq), col, 3.5 * sq);
    else if (kind !== 'soft') {
      D?.burst('chunk', p, n, rf, Math.round(3 + cs * 4), 0.016 * (0.7 + 0.3 * sq), col, 4.5 * sq);
      if (Math.random() < 0.3) game.gunfire.spark(p, n, Math.round(2 * cs), 0.45 * sq);
    }
    if (B && this.breakable(B, kind)) this.panelFor(B, p).hit(p, d, n, e * (kind === 'wood' ? 1.3 : 1), 0.05 + 0.05 * big, col);
    else if (kind !== 'soft' && (B ? this.flat(B) : !env.terrain)) {
      // a heavy round can knock a crater out by itself (the heavier the likelier, and bigger); and
      // wherever rounds keep landing the spot's chewed out into craters (see chew)
      const near = Math.max(0, 1 - dist / 8);
      if (blast) {
        // a shotgun up close: the whole charge lands together and blows one big hole (the first pellet
        // of a blast to land makes it; the rest of the blast lands in it)
        const now = performance.now(), L = this._blast;
        if (dist < 7 && !(L && now - L.t < 60 && L.p.distanceTo(p) < 1.2)) {
          this._blast = { t: now, p: p.clone() };
          const sz = Math.max(0.22, 0.95 - dist * 0.1) * rand(0.9, 1.2);
          this.crater(p, n, sz, col, B); this.bigBurst(p, n, sz * 0.8, col, kind);
        }
      } else if (Math.random() < Math.min(0.9, Math.max(0, (e - 26) / 55) + near * 0.3)) {
        // a heavy round knocks one out by itself: bigger the heavier it is, and bigger close up
        const sz = (0.1 + Math.min(0.3, e * 0.0028)) * (1 + 1.1 * near * Math.min(1, e / 90)) * rand(0.85, 1.2);
        this.crater(p, n, sz, col, B);
        if (sz > 0.25) this.bigBurst(p, n, sz * 0.7, col, kind);
      }
      this.chew(B, p, n, e * (kind === 'wood' ? 1.4 : 1), col, kind);
    }
  }

  // the spot's wear: past each mark it's chewed out bigger (a crater that grows), throwing out a
  // proper chunk of wall and a cloud of dust each time it does
  chew(B, p, n, e, col, kind) {
    // a soft wall gives way quicker, a hard one slower
    const k = Math.max(0.4, Math.min(3, 400 / (B?.resist || 400)));
    const q = 0.35, ax = Math.abs(n.x) > 0.5 ? 0 : Math.abs(n.y) > 0.5 ? 1 : 2;
    const key = `${B ? `${B.min.x.toFixed(2)},${B.min.z.toFixed(2)},${B.min.y.toFixed(2)}` : 'floor'}|${ax}${Math.sign(n.x + n.y + n.z)}|${Math.round(p.x / q)},${Math.round(p.y / q)},${Math.round(p.z / q)}`;
    let c = this.cells.get(key);
    if (!c) { if (this.cells.size > 3000) this.cells.delete(this.cells.keys().next().value); this.cells.set(key, c = { e: 0, stage: 0, p: p.clone() }); }
    c.e += e * k;
    const marks = [80, 190, 340, 600];
    while (c.stage < marks.length && c.e > marks[c.stage]) {
      c.stage++;
      const size = [0.14, 0.22, 0.32, 0.45][c.stage - 1] * rand(0.85, 1.15);
      c.p.lerp(p, 0.3);
      this.crater(c.p, n, size, col, B);
      this.bigBurst(c.p, n, size, col, kind);
    }
  }
  // one crater decal on a face (a bigger one in the same place replaces the smaller under it visually:
  // they're drawn on top of each other, the newest on top)
  crater(p, n, size, col, B = null) {
    if (B) {
      // not hanging off the face's edge: no wider than twice the way to the nearest edge (and none
      // at all off the face)
      let m = Infinity;
      for (const ax of ['x', 'y', 'z']) if (Math.abs(n[ax]) < 0.5) { const lo = p[ax] - B.min[ax], hi = B.max[ax] - p[ax]; if (lo < -0.01 || hi < -0.01) return; m = Math.min(m, lo, hi); }
      size = Math.min(size, 2 * m + 0.06); if (size < 0.06) return;
    }
    // no pit floating in a bigger pit: one landing inside a bigger crater is already part of it; a
    // bigger one swallows the smaller ones it covers (they're taken out, not left as layers on top)
    const C = this.cAt || (this.cAt = []), rr = size * 0.45;
    for (let k = 0; k < C.length; k++) {
      const c = C[k]; if (!c || c.dead) continue;
      const d2 = p.distanceToSquared(c);
      if (c.sz >= size * 0.9 && d2 < (c.sz * 0.4) ** 2) return;
      if (c.sz < size && Math.sqrt(d2) + c.sz * 0.35 < rr) { c.dead = true; _m.makeScale(0, 0, 0); this.craters.setMatrixAt(k, _m); }
    }
    _q.setFromUnitVectors(_z, n).multiply(_q2.setFromAxisAngle(_z, Math.random() * Math.PI * 2));
    _m.compose(_v.copy(p).addScaledVector(n, 0.006 + this.cn % 7 * 0.0004), _q, _s.set(size * rand(0.8, 1.25), size * rand(0.8, 1.25), size));
    const i = this.cn % this.N; this.cn++;
    this.craters.setMatrixAt(i, _m);
    // where it is (for inCrater), and the bullet holes it swallows
    const r = size * 0.4; C[i] = Object.assign(p.clone(), { r2: r * r, sz: size });
    this.game.blood?.clearHoles?.(p, r);
    const tile = Math.floor(Math.random() * 4); this.aOff.setXY(i, (tile % 2) * 0.5, (tile >> 1) * 0.5); this.aOff.needsUpdate = true;
    this.craters.setColorAt(i, _c.setHex(col).multiplyScalar(B ? 1.12 : 0.8));
    this.craters.count = Math.min(this.N, this.cn);
    this.craters.instanceMatrix.needsUpdate = true; this.craters.instanceColor.needsUpdate = true;
  }
  bigBurst(p, n, size, col, kind) {
    const fx = this.game.fx, D = this.game.debris;
    const pieces = Math.round(4 + size * 22);
    if (kind === 'wood') D?.burst('splinter', p, n, null, pieces, 0.08 + size * 0.15, col, 4);
    else { D?.burst('chunk', p, n, null, pieces, 0.03 + size * 0.06, col, 3.5); D?.burst('chunk', p, n, null, pieces, 0.015, col, 5); }
    for (let i = 0; i < 4 + size * 10; i++) fx?.dustAt(_v.copy(p).addScaledVector(n, 0.05), _v2.copy(n).multiplyScalar(rand(0.8, 3)).add(_s.set(rand(-1, 1), rand(-0.6, 0.8), rand(-1, 1))), rand(1.2, 2.6), rand(0.25, 0.45) * (0.7 + size), col, 0.5);
    this.game.audio?.play('chip', 0.6 + size, p.clone());
  }

  // a blast: every face in reach has a crater blown in it (the nearer, the bigger), dust everywhere
  blast(pos, R) {
    const env = this.game.env, fx = this.game.fx;
    // a blast pocks everything round it: lines out in every direction (a golden-angle spiral round a
    // sphere, jittered), a big crater where each meets a wall, floor or ceiling, the nearer the
    // bigger, and smaller ones scattered round it (the fragments)
    const dirs = 40;
    let bursts = 0;
    for (let i = 0; i < dirs; i++) {
      const y = 1 - (i + 0.5) / dirs * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + Math.random() * 0.4;
      const d = _d.set(Math.cos(a) * r, y + rand(-0.05, 0.05), Math.sin(a) * r).normalize();
      const h = env.raycast(pos, d, R * 1.6);
      if (!h) continue;
      const p = pos.clone().addScaledVector(d, h.t), n = h.normal.clone(), [col, kind] = surface(h.box, env), close = 1 - h.t / (R * 1.6);
      if (kind === 'metal') { this.game.gunfire.spark(p, n, 10, 1.3); continue; }
      if (kind === 'sand' || (!h.box && env.terrain)) { for (let k = 0; k < 4; k++) fx?.dustAt(p, _v.set(rand(-2, 2), rand(1, 4), rand(-2, 2)), rand(1.5, 3), rand(0.4, 0.8), col, 0.5); continue; }
      if (h.box && !this.flat(h.box)) { for (let k = 0; k < 3; k++) fx?.dustAt(p, _v.copy(n).multiplyScalar(rand(1, 3)), rand(1, 2), rand(0.3, 0.6), col, 0.5); continue; }
      if (this.breakable(h.box, kind)) { this.panelFor(h.box, p).hit(p, d, n, 60 + 260 * close, 0.25 + close * 0.75, col, true); this.bigBurst(p, n, 0.4, col, kind); continue; }
      const size = (0.45 + close * close * 1.5) * rand(0.85, 1.15);
      this.crater(p, n, size, col, h.box);
      // the fragments' pocks round it
      const t1 = _v.set(1, 0, 0); if (Math.abs(n.x) > 0.9) t1.set(0, 1, 0); const u = t1.clone().cross(n).normalize(), w = n.clone().cross(u);
      for (let k = 0, m = Math.round(2 + close * 4); k < m; k++) {
        const q = p.clone().addScaledVector(u, rand(-1, 1) * size * 1.4).addScaledVector(w, rand(-1, 1) * size * 1.4);
        this.crater(q, n, size * rand(0.2, 0.45), col, h.box);
      }
      if (bursts++ < 10) this.bigBurst(p, n, size * 0.6, col, kind);
    }
  }
}
const _v2 = new THREE.Vector3(), _c2 = new THREE.Color(), _d = new THREE.Vector3();

// ------------------------------------------------------------------ breakable walls
// A wall box, once it's shot, is swapped for a copy cut into irregular pieces (a jittered grid, each
// cell a prism through the wall; a thick wall in two layers, front and back). Every round wears down
// the pieces round where it hits (they darken as they crack) and knocks out the ones that give,
// each falling out as a chunk; a thick wall is eaten into a pit before it's holed, and once both
// layers of a spot are gone rounds and eyes go through. (It still stops you walking through.)
const CS = 0.21;   // a piece's size, about
const _pa = new THREE.Vector3();
export class Panel {
  constructor(game, B, hitP) {
    this.game = game; this.B = B;
    const sx = B.max.x - B.min.x, sz = B.max.z - B.min.z;
    const A = this.A = sx < sz ? 'x' : 'z', U = this.U = A === 'x' ? 'z' : 'x';
    // the part that's cut up: all of a short wall, 5 m of a long one round the hit (and 4.5 m of height)
    const u0 = B.min[U], u1 = B.max[U], v0 = B.min.y, v1 = B.max.y;
    const RU = 5, RV = 4.5;
    let r0 = u0, r1 = u1, s0 = v0, s1 = v1;
    if (u1 - u0 > RU) { r0 = Math.max(u0, Math.min(u1 - RU, hitP[U] - RU / 2)); r1 = r0 + RU; }
    if (v1 - v0 > RV) { s0 = Math.max(v0, Math.min(v1 - RV, hitP.y - RV / 2)); s1 = s0 + RV; }
    const nu = this.nu = Math.max(1, Math.round((r1 - r0) / CS)), nv = this.nv = Math.max(1, Math.round((s1 - s0) / CS));
    Object.assign(this, { r0, r1, s0, s1, cu: (r1 - r0) / nu, cv: (s1 - s0) / nv });
    const a0 = B.min[A], a1 = B.max[A], thick = a1 - a0, L = this.L = thick > 0.22 ? 2 : 1, am = (a0 + a1) / 2;
    this.a = L === 2 ? [a0, am, a1] : [a0, a1];
    this.hp0 = 8 + 0.12 * (B.resist ?? 400);
    // the grid's corners, nudged about so the pieces are irregular (the edge ones only along the edge)
    const P = [];
    for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) {
      let u = r0 + i * this.cu, v = s0 + j * this.cv;
      if (i > 0 && i < nu) u += (Math.random() - 0.5) * this.cu * 0.7;
      if (j > 0 && j < nv) v += (Math.random() - 0.5) * this.cv * 0.7;
      P[i].push([u, v]);
    } }
    // ---- the geometry
    const pos = [], nor = [], uv = [], col = [];
    const world = !!B.vref, s = B.vref?.mat?.s || 1;
    const sxB = B.max.x - B.min.x, syB = B.max.y - B.min.y, szB = B.max.z - B.min.z;
    const toV = (u, v, a, out) => A === 'x' ? out.set(a, v, u) : out.set(u, v, a);
    const uvOf = (p, n) => {
      const ax = Math.abs(n.x), ay = Math.abs(n.y);
      if (world) return ax > 0.5 ? [p.z / s, p.y / s] : ay > 0.5 ? [p.x / s, p.z / s] : [p.x / s, p.y / s];
      return ax > 0.5 ? [(p.z - B.min.z) / szB, (p.y - B.min.y) / syB] : ay > 0.5 ? [(p.x - B.min.x) / sxB, (p.z - B.min.z) / szB] : [(p.x - B.min.x) / sxB, (p.y - B.min.y) / syB];
    };
    const q0 = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3(), q3 = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const tri = (a, b, c, n, k) => { for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); const t = uvOf(p, n); uv.push(t[0], t[1]); col.push(k, k, k); } };
    const quad = (a, b, c, d, n, k) => {
      e1.subVectors(b, a); e2.subVectors(c, a);
      if (e1.cross(e2).dot(n) >= 0) { tri(a, b, c, n, k); tri(a, c, d, n, k); } else { tri(a, c, b, n, k); tri(a, d, c, n, k); }
    };
    const nA = (sg) => A === 'x' ? new THREE.Vector3(sg, 0, 0) : new THREE.Vector3(0, 0, sg);
    // a prism: corners c (4 [u, v]) between depths aa and ab; inner faces darker
    const prism = (c, aa, ab, kA, kB) => {
      quad(toV(c[0][0], c[0][1], aa, q0), toV(c[1][0], c[1][1], aa, q1), toV(c[2][0], c[2][1], aa, q2), toV(c[3][0], c[3][1], aa, q3), nA(-1), kA);
      quad(toV(c[0][0], c[0][1], ab, q0), toV(c[1][0], c[1][1], ab, q1), toV(c[2][0], c[2][1], ab, q2), toV(c[3][0], c[3][1], ab, q3), nA(1), kB);
      const mu = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, mv = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4;
      for (let e = 0; e < 4; e++) {
        const p = c[e], r = c[(e + 1) % 4];
        let du = r[0] - p[0], dv = r[1] - p[1], nu2 = dv, nv2 = -du; const l = Math.hypot(nu2, nv2) || 1; nu2 /= l; nv2 /= l;
        if (nu2 * ((p[0] + r[0]) / 2 - mu) + nv2 * ((p[1] + r[1]) / 2 - mv) < 0) { nu2 = -nu2; nv2 = -nv2; }
        const n = A === 'x' ? new THREE.Vector3(0, nv2, nu2) : new THREE.Vector3(nu2, nv2, 0);
        quad(toV(p[0], p[1], aa, q0), toV(r[0], r[1], aa, q1), toV(r[0], r[1], ab, q2), toV(p[0], p[1], ab, q3), n, 0.72);
      }
    };
    // the plain rest of a long or tall wall, as whole boxes
    const plain = (ua, ub, va, vb) => { if (ub - ua > 0.005 && vb - va > 0.005) prism([[ua, va], [ub, va], [ub, vb], [ua, vb]], a0, a1, 1, 1); };
    plain(u0, r0, v0, v1); plain(r1, u1, v0, v1); plain(r0, r1, v0, s0); plain(r0, r1, s1, v1);
    this.cells = [];
    for (let k = 0; k < L; k++) for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const st = pos.length / 3;
      // (the faces that were the wall's own surface are full bright; the cut through the middle is dark)
      prism([P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]], this.a[k], this.a[k + 1], k === 0 ? 1 : 0.5, k === L - 1 ? 1 : 0.5);
      this.cells.push({ st, n: pos.length / 3 - st, hp: this.hp0, k, i, j, u: (P[i][j][0] + P[i + 1][j + 1][0]) / 2, v: (P[i][j][1] + P[i + 1][j + 1][1]) / 2 });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.base = new Float32Array(col);
    g.computeBoundingSphere();
    // the wall's own look, with the pieces' shading on top
    let m0 = world ? B.vref.mesh?.material : B.mesh?.material;
    if (Array.isArray(m0)) m0 = m0[4] || m0[0];
    const mat = m0 ? m0.clone() : new THREE.MeshLambertMaterial({ color: 0x8c8c88 });
    mat.vertexColors = true;
    const mesh = this.mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    (game.env.group || game.scene).add(mesh);
    // and the original hidden
    if (world && B.vref.mesh) {
      const pa = B.vref.mesh.geometry.attributes.position, { st, n } = B.vref;
      const x = pa.getX(st), y = pa.getY(st), z = pa.getZ(st);
      for (let i = st; i < st + n; i++) pa.setXYZ(i, x, y, z);
      pa.needsUpdate = true;
    } else if (B.mesh) B.mesh.visible = false;
    B.vis = false;   // (blood isn't painted onto it any more: it'd hang in the air over a hole)
    B.panel = this;
  }
  // the piece at (u, v) in layer k (null: outside the cut-up part)
  cell(k, u, v) {
    if (u < this.r0 || u > this.r1 || v < this.s0 || v > this.s1) return null;
    const i = Math.min(this.nu - 1, Math.max(0, Math.floor((u - this.r0) / this.cu))), j = Math.min(this.nv - 1, Math.max(0, Math.floor((v - this.s0) / this.cv)));
    return this.cells[(k * this.nu + i) * this.nv + j];
  }
  // is there a gap through the wall at u, from y0 to y1 (a body's height), r either side: every piece
  // there knocked out, in every layer
  open(u, y0, y1, r) {
    const v0 = Math.max(y0 + 0.3, this.B.min.y), v1 = Math.min(y1 - 0.1, this.B.max.y);
    if (v1 <= v0) return false;
    for (let uu = u - r; uu <= u + r + 1e-6; uu += Math.min(this.cu, r)) for (let v = v0; v <= v1 + 1e-6; v += this.cv * 0.9) for (let k = 0; k < this.L; k++) {
      const c = this.cell(k, uu, v);
      if (!c || !c.gone) return false;
    }
    return true;
  }
  // a ray through the box between tmin and tmax: where it really stops ({t, n: an override normal}),
  // or null if it goes clean through a hole
  ray(o, d, tmin, tmax) {
    const A = this.A, U = this.U, dA = d[A], at = (t) => _pa.copy(o).addScaledVector(d, t);
    const order = this.L === 1 ? [0] : dA >= 0 ? [0, 1] : [1, 0];
    for (let n = 0; n < order.length; n++) {
      const k = order[n];
      // into this layer, and out of it
      let tin = tmin, tout = tmax;
      if (Math.abs(dA) > 1e-6) {
        const ta = (this.a[k] - o[A]) / dA, tb = (this.a[k + 1] - o[A]) / dA;
        tin = Math.max(tmin, Math.min(ta, tb)); tout = Math.min(tmax, Math.max(ta, tb));
      }
      if (tin > tout) continue;
      for (const t of [tin + 1e-4, tout - 1e-4]) {
        const p = at(t), c = this.cell(k, p[U], p.y);
        if (!c || !c.gone) return { t: tin, n: tin > tmin + 1e-5 ? (A === 'x' ? [-Math.sign(dA), 0, 0] : [0, 0, -Math.sign(dA)]) : null };
      }
    }
    return null;
  }
  // a round (or a blast) into it at p, going along d (into the wall), worth e, spread over radius r;
  // both: through every layer (a blast)
  hit(p, d, n, e, r, col, both = false) {
    const A = this.A, U = this.U, fx = this.game.fx, D = this.game.debris;
    let k = 0;
    if (this.L === 2) k = (p[A] + d[A] * 0.01) < this.a[1] ? 0 : 1;
    const pu = p[U], pv = p.y, colA = this.mesh.geometry.attributes.color, posA = this.mesh.geometry.attributes.position;
    let lost = 0, touched = false;
    const i0 = Math.floor((pu - r - this.r0) / this.cu), i1 = Math.floor((pu + r - this.r0) / this.cu), j0 = Math.floor((pv - r - this.s0) / this.cv), j1 = Math.floor((pv + r - this.s0) / this.cv);
    for (let kk = 0; kk < this.L; kk++) {
      if (!both && kk !== k) continue;
      for (let i = Math.max(0, i0); i <= Math.min(this.nu - 1, i1); i++) for (let j = Math.max(0, j0); j <= Math.min(this.nv - 1, j1); j++) {
        const c = this.cells[(kk * this.nu + i) * this.nv + j];
        if (c.gone) continue;
        const dist = Math.hypot(c.u - pu, c.v - pv);
        if (dist > r + Math.max(this.cu, this.cv) * 0.5) continue;
        c.hp -= e * (1 - 0.6 * Math.min(1, dist / (r + 0.1)));
        touched = true;
        if (c.hp > 0) {
          // cracked: darker the more it's taken
          const f = 0.45 + 0.55 * c.hp / this.hp0;
          for (let q = c.st; q < c.st + c.n; q++) { const b = this.base[q * 3] * f; colA.setXYZ(q, b, b, b); }
          colA.addUpdateRange(c.st * 3, c.n * 3);
          continue;
        }
        // knocked out: it falls out of the wall as a chunk, with crumbs and dust
        c.gone = true; lost++;
        const cp = new THREE.Vector3(); if (A === 'x') cp.set((this.a[kk] + this.a[kk + 1]) / 2, c.v, c.u); else cp.set(c.u, c.v, (this.a[kk] + this.a[kk + 1]) / 2);
        for (let q = c.st; q < c.st + c.n; q++) posA.setXYZ(q, cp.x, cp.y, cp.z);
        posA.addUpdateRange(c.st * 3, c.n * 3);
        const out = _v.copy(n).multiplyScalar(rand(1, 3)).add(_s.set(rand(-0.8, 0.8), rand(-0.3, 1), rand(-0.8, 0.8)));
        D?.add('chunk', cp, out, Math.min(this.cu, this.cv) * rand(0.55, 0.8) * Math.min(1, (this.a[kk + 1] - this.a[kk]) / 0.15 + 0.4), col);
        if (Math.random() < 0.6) D?.burst('chunk', cp, n, null, 2, 0.03, col, 3);
        if (lost < 6 && Math.random() < 0.5) fx?.dustAt(cp, _v.copy(n).multiplyScalar(rand(0.5, 1.5)), rand(1, 2), rand(0.25, 0.4), col, 0.45);
        this.game.blood?.clearHoles?.(cp, Math.max(this.cu, this.cv) * 0.75);
      }
    }
    if (touched) colA.needsUpdate = true;
    if (lost) posA.needsUpdate = true;
    return lost;
  }
}
