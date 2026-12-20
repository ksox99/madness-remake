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
    const c = mm.color; if (c && !mm.map && (c.r + c.g + c.b) < 2.9) return [c.getHex(), 'stone'];
  }
  return [THEME[env.theme] ?? 0x8c8c88, 'stone'];
}

// the crater decal: a broken-edged pit, pale crushed rim, dark rough inside (grey: tinted per crater)
function craterTex() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), cx = S / 2;
  // the outline: jagged, lumpy
  const N = 40, R = [];
  for (let i = 0; i < N; i++) R.push(0.36 + 0.1 * Math.random() + (i % 3 === 0 ? 0.05 * Math.random() : 0));
  const path = (k) => { x.beginPath(); for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, r = R[i % N] * S * k; i ? x.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r) : x.moveTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r); } x.closePath(); };
  // a halo of crushed, lighter surface round it, flecked
  let g = x.createRadialGradient(cx, cx, S * 0.2, cx, cx, S * 0.5);
  g.addColorStop(0, 'rgba(235,235,235,0.9)'); g.addColorStop(0.75, 'rgba(225,225,225,0.35)'); g.addColorStop(1, 'rgba(220,220,220,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) { const a = Math.random() * 6.3, r = S * (0.3 + Math.random() * 0.2); x.fillStyle = `rgba(${Math.random() < 0.5 ? '60,60,60' : '245,245,245'},${0.2 + Math.random() * 0.4})`; x.fillRect(cx + Math.cos(a) * r, cx + Math.sin(a) * r, 2 + Math.random() * 4, 2 + Math.random() * 4); }
  // the pit: dark, deeper toward the middle, lit from above (the top lip in shadow, the bottom catching light)
  path(1); x.save(); x.clip();
  g = x.createRadialGradient(cx, cx + S * 0.06, 0, cx, cx, S * 0.46);
  g.addColorStop(0, 'rgb(28,28,28)'); g.addColorStop(0.55, 'rgb(70,70,70)'); g.addColorStop(1, 'rgb(150,150,150)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  g = x.createLinearGradient(0, cx - S * 0.45, 0, cx + S * 0.45);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,0.25)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  // broken facets: chunky lighter and darker bits
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * 6.3, r = S * Math.random() * 0.4, px = cx + Math.cos(a) * r, py = cx + Math.sin(a) * r, w = 4 + Math.random() * 14;
    x.fillStyle = `rgba(${Math.random() < 0.5 ? '20,20,20' : '200,200,200'},${0.15 + Math.random() * 0.3})`;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + w, py + Math.random() * w); x.lineTo(px + Math.random() * w, py + w); x.fill();
  }
  x.restore();
  // the rim's edge
  path(1); x.strokeStyle = 'rgba(30,30,30,0.7)'; x.lineWidth = 3; x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export class Damage {
  constructor(game) {
    this.game = game;
    this.cells = new Map();   // chewed places: box + spot → {e, stage}
    const N = this.N = 400;
    const mat = new THREE.MeshStandardMaterial({ map: craterTex(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.craters = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, N);
    this.craters.setColorAt(0, _c.set(1, 1, 1));
    this.craters.count = 0; this.craters.frustumCulled = false; this.craters.receiveShadow = true; this.craters.renderOrder = 1;
    game.scene.add(this.craters);
    this.cn = 0;
  }
  reset() { this.cells.clear(); this.cn = 0; this.craters.count = 0; }

  // a round into the world at p (hit: the env raycast's answer), going along d
  impact(hit, p, d, wpn) {
    const game = this.game, env = game.env, fx = game.fx, D = game.debris, B = hit.box;
    const n = _n.copy(hit.normal || _v.set(0, 1, 0));
    const [col, kind] = surface(B, env);
    const blast = wpn.pellets > 1, e = wpn.dmg * (1 + 0.5 * (wpn.pen || 0)) * (blast ? 0.3 : 1), big = Math.min(2, e / 30);
    // the round's bounce off the face, for the way bits fly (mostly back out, a bit along)
    const rf = _s.copy(d).addScaledVector(n, -2 * d.dot(n)).normalize();
    if (kind === 'metal') {
      game.gunfire.spark(p, n);
      if (Math.random() < 0.5) D?.burst('metal', p, n, rf, 1 + (big > 1 ? 1 : 0), 0.025, col, 3);
      fx?.dustAt(_v.copy(p).addScaledVector(n, 0.03), n.clone().multiplyScalar(0.6), rand(0.3, 0.5), 0.12, 0x9a9a98, 0.35);
      return;
    }
    if (kind === 'sand') {
      // a spurt of sand and a hanging puff
      for (let i = 0; i < 3 + big * 3; i++) fx?.dustAt(p, _v.set(rand(-0.6, 0.6), rand(1.2, 3.2) * (0.6 + big * 0.4), rand(-0.6, 0.6)).addScaledVector(rf, 0.8), rand(0.5, 1.1), rand(0.12, 0.25) * (0.8 + big * 0.3), col, 0.6);
      D?.burst('chunk', p, n, rf, Math.round(2 + big * 2), 0.012, col, 3.2);
      return;
    }
    // stone, plaster, wood: a burst of dust out of the hole and chips flying off it, now and then a
    // spark struck off grit (stone only)
    const dustN = kind === 'wood' ? 2 : kind === 'soft' ? 4 : 3 + Math.round(big * 2);
    for (let i = 0; i < dustN; i++) {
      const v = _v.copy(n).multiplyScalar(rand(1.5, 4) * (0.7 + big * 0.3)).addScaledVector(rf, rand(0, 1.5)).add(_s.set(rand(-0.5, 0.5), rand(-0.3, 0.5), rand(-0.5, 0.5)));
      fx?.dustAt(_v2.copy(p).addScaledVector(n, 0.02), v, rand(0.6, 1.3), rand(0.1, 0.2) * (0.8 + big * 0.4), col, kind === 'wood' ? 0.35 : 0.6);
    }
    if (kind === 'wood') D?.burst('splinter', p, n, rf, Math.round(2 + big * 3), 0.05, col, 3.5);
    else if (kind !== 'soft') {
      D?.burst('chunk', p, n, rf, Math.round(3 + big * 4), 0.016 * (0.8 + big * 0.4), col, 4.5);
      if (Math.random() < 0.3) game.gunfire.spark(p, n, 2, 0.45);
    }
    if (B && kind !== 'soft') this.chew(B, p, n, e * (kind === 'wood' ? 1.4 : 1), col, kind);
  }

  // the spot's wear: past each mark it's chewed out bigger (a crater that grows), throwing out a
  // proper chunk of wall and a cloud of dust each time it does
  chew(B, p, n, e, col, kind) {
    // a soft wall gives way quicker, a hard one slower
    const k = Math.max(0.4, Math.min(3, 400 / (B.resist || 400)));
    const q = 0.35, ax = Math.abs(n.x) > 0.5 ? 0 : Math.abs(n.y) > 0.5 ? 1 : 2;
    const key = `${B.min.x.toFixed(2)},${B.min.z.toFixed(2)},${B.min.y.toFixed(2)}|${ax}${Math.sign(n.x + n.y + n.z)}|${Math.round(p.x / q)},${Math.round(p.y / q)},${Math.round(p.z / q)}`;
    let c = this.cells.get(key);
    if (!c) { if (this.cells.size > 3000) this.cells.delete(this.cells.keys().next().value); this.cells.set(key, c = { e: 0, stage: 0, p: p.clone() }); }
    c.e += e * k;
    const marks = [110, 240, 420, 720];
    while (c.stage < marks.length && c.e > marks[c.stage]) {
      c.stage++;
      const size = [0.16, 0.28, 0.42, 0.6][c.stage - 1] * rand(0.85, 1.15);
      c.p.lerp(p, 0.3);
      this.crater(c.p, n, size, col);
      this.bigBurst(c.p, n, size, col, kind);
    }
  }
  // one crater decal on a face (a bigger one in the same place replaces the smaller under it visually:
  // they're drawn on top of each other, the newest on top)
  crater(p, n, size, col) {
    _q.setFromUnitVectors(_z, n).multiply(_q2.setFromAxisAngle(_z, Math.random() * Math.PI * 2));
    _m.compose(_v.copy(p).addScaledVector(n, 0.006 + this.cn % 7 * 0.0004), _q, _s.set(size, size, size));
    const i = this.cn % this.N; this.cn++;
    this.craters.setMatrixAt(i, _m);
    this.craters.setColorAt(i, _c.setHex(col).lerp(_c2.set(1, 1, 1), 0.15));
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
    const dirs = 18;
    for (let i = 0; i < dirs; i++) {
      // spread round a sphere (a golden-angle spiral), a little jitter
      const y = 1 - (i + 0.5) / dirs * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996 + Math.random() * 0.3;
      const d = _d.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const h = env.raycast(pos, d, R * 1.3);
      if (!h) continue;
      const p = pos.clone().addScaledVector(d, h.t), n = h.normal.clone(), [col, kind] = surface(h.box, env), close = 1 - h.t / (R * 1.3);
      if (kind === 'metal') { this.game.gunfire.spark(p, n, 6, 1); continue; }
      if (kind === 'sand' || !h.box) { for (let k = 0; k < 5; k++) fx?.dustAt(p, _v.set(rand(-2, 2), rand(1, 4), rand(-2, 2)), rand(1.5, 3), rand(0.4, 0.8), col, 0.5); continue; }
      const size = 0.35 + close * 0.8;
      this.crater(p, n, size, col);
      this.bigBurst(p, n, size * 0.8, col, kind);
    }
  }
}
const _v2 = new THREE.Vector3(), _c2 = new THREE.Color(), _d = new THREE.Vector3();
