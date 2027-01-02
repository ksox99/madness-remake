// The open map: a mile of desert (1.6 km a side) with rolling ground, dune fields, rocky highlands
// and a dry riverbed; villages, a walled compound, an oasis, a gas station, a hilltop outpost, a crash
// site, ruins, a camp and a road checkpoint, joined by dirt roads. Buildings have insides: rooms,
// doorways, windows, stairs up to a second floor or the roof. A test mode for walking about in;
// some places have a few guards posted, who stay put until they see or hear you.
//
// The ground is a height grid (2 m apart) drawn in 128 m patches; everything solid on top of it is
// still a plain box, filed in the physics grid, and drawn merged into a few meshes per place.
import * as THREE from 'three';
import { Env } from './physics.js';
import { buildTown } from './town.js';
import { addBreakable } from './breakables.js';
import { wreckCar } from './wrecks.js';
import { furnishRoom } from './furnish.js';
import { grassTex, litterTex, canvasTex, grain, blots, tex, sandTex, adobeTex, plankTex, sandbagTex, hescoTex, barkTex, concreteTexture, rockGeo } from './level.js';

// metres from the middle to the edge: a mile across at home, two on a job (set for each world as it's
// made: see generateWorld); the height grid's spacing grows with it, so it's the same number of samples
export let WORLD_HALF = 805;
let CELL = 2;                          // height grid spacing
const GN = Math.round(805 * 2 / 2) + 1;   // samples per side
const CHUNK = 64;                      // cells per drawn patch of ground

// ------------------------------------------------------------------ noise
function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function makeNoise(rng) {
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) perm[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const h = (i, j) => perm[(perm[i & 255] + j) & 255] / 255;
  const vn = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = h(i, j), b = h(i + 1, j), c = h(i, j + 1), d = h(i + 1, j + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
  return (x, z, oct = 4) => { let s = 0, a = 0.5, f = 1, n = 0; for (let o = 0; o < oct; o++) { s += a * vn(x * f, z * f); n += a; a *= 0.5; f *= 2.03; } return s / n; };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));

// ------------------------------------------------------------------ the ground
class Terrain {
  constructor(H) { this.H = H; this._n = new THREE.Vector3(); }
  // height at (x, z), on the same two triangles per cell the ground is drawn with
  heightAt(x, z) {
    let gx = (x + WORLD_HALF) / CELL, gz = (z + WORLD_HALF) / CELL;
    gx = Math.min(GN - 1.0001, Math.max(0, gx)); gz = Math.min(GN - 1.0001, Math.max(0, gz));
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, H = this.H, k = j * GN + i;
    const h00 = H[k], h10 = H[k + 1], h01 = H[k + GN], h11 = H[k + GN + 1];
    if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
    return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  }
  normalAt(x, z) {
    const e = 0.6, dx = this.heightAt(x + e, z) - this.heightAt(x - e, z), dz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    return this._n.set(-dx, 2 * e, -dz).normalize();
  }
}

// ------------------------------------------------------------------ textures made for this map
const tileTex = () => tex('wtile', () => canvasTex(128, 128, (c, w, h) => {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    c.fillStyle = ['#a8664a', '#9c5c42', '#b07052', '#94573f'][(x * 3 + y * 5) % 4]; c.fillRect(x * 32, y * 32, 32, 32);
  }
  c.strokeStyle = 'rgba(60,40,30,0.7)'; c.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.moveTo(0, i); c.lineTo(128, i); c.stroke(); }
  blots(c, w, h, 10, ['#6e4a36', '#c4a080'], 4, 14, 0.25);
  grain(c, w, h, 14);
}));
const corrugTex = () => tex('wcorrug', () => canvasTex(64, 64, (c, w, h) => {
  for (let x = 0; x < w; x++) { const s = Math.sin(x / w * Math.PI * 8); const v = 120 + s * 40; c.fillStyle = `rgb(${v},${v * 0.98},${v * 0.94})`; c.fillRect(x, 0, 1, h); }
  blots(c, w, h, 12, ['#7a4a2a', '#5a3a22', '#8a5a32'], 3, 12, 0.5);   // rust
  grain(c, w, h, 16);
}));
const plasterTex = () => tex('wplaster', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#e4dccd'; c.fillRect(0, 0, w, h);
  blots(c, w, h, 40, ['#d6ccba', '#ece6da', '#cfc3ae'], 8, 40, 0.5);
  blots(c, w, h, 8, ['#b8a888', '#a89878'], 6, 20, 0.35);   // where it's flaked off to the mud brick
  c.strokeStyle = 'rgba(80,64,44,0.25)'; c.lineWidth = 1;
  for (let i = 0; i < 6; i++) { let x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 16; y += rnd() * 12; c.lineTo(x, y); } c.stroke(); }
  const g = c.createLinearGradient(0, h, 0, h * 0.75); g.addColorStop(0, 'rgba(120,96,60,0.35)'); g.addColorStop(1, 'rgba(120,96,60,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);   // dust splashed up the bottom
  grain(c, w, h, 12);
}));
// sandstone: layered bands of buff and rust, pitted
const rockTex = () => tex('wrock', () => canvasTex(256, 256, (c, w, h) => {
  for (let y = 0; y < h; y += 4) { const t = Math.sin(y * 0.11) * 0.5 + Math.sin(y * 0.037 + 1) * 0.5; c.fillStyle = `rgb(${172 + t * 22 | 0},${138 + t * 18 | 0},${104 + t * 12 | 0})`; c.fillRect(0, y, w, 4); }
  blots(c, w, h, 50, ['#9a7452', '#c8a882', '#8a6446', '#b08a64'], 4, 22, 0.45, 0.4);
  for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(60,40,26,0.35)'; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
  grain(c, w, h, 18);
}));
// clapboard: long boards lapped one over the next, shadow under each
const sidingTex = () => tex('wsiding', () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#f4f4f4'); g.addColorStop(0.85, '#d8d8d8'); g.addColorStop(1, '#8a8a8a'); c.fillStyle = g; c.fillRect(0, y, w, 16); }
  blots(c, w, h, 10, ['#c8c8c0', '#b8b4a8'], 3, 10, 0.25);
  grain(c, w, h, 10);
}));
const brickTex = () => tex('wbrick', () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#b8b0a4'; c.fillRect(0, 0, w, h);   // the mortar
  for (let y = 0, row = 0; y < h; y += 10, row++) for (let x = -(row % 2) * 12; x < w; x += 24) {
    const v = 0.8 + rnd() * 0.35; c.fillStyle = `rgb(${150 * v | 0},${68 * v | 0},${50 * v | 0})`; c.fillRect(x + 1, y + 1, 22, 8);
  }
  blots(c, w, h, 12, ['#5a3a30', '#8a6a5a'], 3, 12, 0.2);
  grain(c, w, h, 14);
}));
const shingleTex = () => tex('wshingle', () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#3a3a3c'; c.fillRect(0, 0, w, h);
  for (let y = 0, row = 0; y < h; y += 11, row++) for (let x = -(row % 2) * 8; x < w; x += 16) {
    const v = 0.7 + rnd() * 0.5; c.fillStyle = `rgb(${62 * v | 0},${60 * v | 0},${60 * v | 0})`; c.fillRect(x + 1, y, 14, 10);
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(x, y + 9, 16, 2);
  }
  grain(c, w, h, 16);
}));
const rnd = Math.random;
function sky(horizon, top) {
  // a wide sky with the far mountains painted along its horizon (they're past the fog: nothing out
  // there is real), then the haze below
  const t = canvasTex(2048, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h / 2);
    g.addColorStop(0, top); g.addColorStop(1, horizon);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = horizon; c.fillRect(0, h / 2, w, h / 2);
    const ridge = (amp, base, col, f) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h / 2 + 2);
      let p1 = rnd() * 9, p2 = rnd() * 9, p3 = rnd() * 9;
      for (let x = 0; x <= w; x += 4) {
        const u = x / w * Math.PI * 2;
        const y = base + amp * (0.55 * Math.max(0, Math.sin(u * f + p1)) + 0.3 * Math.abs(Math.sin(u * f * 2.7 + p2)) + 0.15 * Math.abs(Math.sin(u * f * 7.3 + p3)));
        c.lineTo(x, h / 2 - y);
      }
      c.lineTo(w, h / 2 + 2); c.closePath(); c.fill();
    };
    ridge(16, 2, 'rgba(150,146,150,0.55)', 3);
    ridge(10, 0, 'rgba(176,164,150,0.6)', 5);
  }, false);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ------------------------------------------------------------------ merged box building
// Everything built goes through here: a box is a collision box (filed for the physics) and six
// faces in the mesh for its material; the faces are textured by world position, in metres, so
// nothing's stretched. Each place is flushed into its own few meshes (one per material).
class Builder {
  constructor(boxes, group, mats) {
    this.boxes = boxes; this.group = group; this.mats = mats; this.g = new Map();
    this.fx = 0; this.fz = 0; this.rot = 0;
    this.lights = [];   // where a light comes on at night: { x, y, z, c (colour), r (reach) } (see nightlights.js)
  }
  // local frame: (lx, lz) turned by rot quarter-turns and moved to (fx, fz)
  frame(x, z, rot) { this.fx = x; this.fz = z; this.rot = ((rot % 4) + 4) % 4; }
  tx(lx, lz) {
    switch (this.rot) {
      case 0: return [this.fx + lx, this.fz + lz];
      case 1: return [this.fx + lz, this.fz - lx];
      case 2: return [this.fx - lx, this.fz - lz];
      default: return [this.fx - lz, this.fz + lx];
    }
  }
  // a local box's world corners
  world(x0, z0, x1, z1) {
    const [ax, az] = this.tx(x0, z0), [bx, bz] = this.tx(x1, z1);
    return [Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz)];
  }
  geo(key) { let g = this.g.get(key); if (!g) this.g.set(key, g = { p: [], n: [], u: [] }); return g; }
  face(g, ox, oy, oz, ux, uy, uz, vx, vy, vz, nx, ny, nz, s, axis) {
    const P = [[ox, oy, oz], [ox + ux, oy + uy, oz + uz], [ox + ux + vx, oy + uy + vy, oz + uz + vz], [ox + vx, oy + vy, oz + vz]];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z] = P[k];
      g.p.push(x, y, z); g.n.push(nx, ny, nz);
      if (axis === 0) g.u.push(z / s, y / s); else if (axis === 1) g.u.push(x / s, z / s); else g.u.push(x / s, y / s);
    }
  }
  // a drawn box in world coordinates (skip: faces to leave out, bits -y +y -x +x -z +z)
  vboxW(x0, y0, z0, x1, y1, z1, key, skip = 0) {
    const g = this.geo(key), s = this.mats[key].s, dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    if (!(skip & 1)) this.face(g, x0, y0, z0, dx, 0, 0, 0, 0, dz, 0, -1, 0, s, 1);
    if (!(skip & 2)) this.face(g, x0, y1, z1, dx, 0, 0, 0, 0, -dz, 0, 1, 0, s, 1);
    if (!(skip & 4)) this.face(g, x0, y0, z0, 0, 0, dz, 0, dy, 0, -1, 0, 0, s, 0);
    if (!(skip & 8)) this.face(g, x1, y0, z1, 0, 0, -dz, 0, dy, 0, 1, 0, 0, s, 0);
    if (!(skip & 16)) this.face(g, x1, y0, z0, -dx, 0, 0, 0, dy, 0, 0, 0, -1, s, 2);
    if (!(skip & 32)) this.face(g, x0, y0, z1, dx, 0, 0, 0, dy, 0, 0, 0, 1, s, 2);
  }
  ghostW(x0, y0, z0, x1, y1, z1, flags = {}) {
    const b = { min: new THREE.Vector3(x0, y0, z0), max: new THREE.Vector3(x1, y1, z1), ...flags };
    this.boxes.push(b); return b;
  }
  boxW(x0, y0, z0, x1, y1, z1, key, flags = {}, skip = 0) {
    const g = this.geo(key), st = g.p.length / 3;
    this.vboxW(x0, y0, z0, x1, y1, z1, key, skip); const b = this.ghostW(x0, y0, z0, x1, y1, z1, flags); b.vis = !skip; if (b.resist == null) b.resist = RESIST[key] ?? 900; b.mat = key;
    // where its faces are in the material's merged mesh (so it can be swapped for a breakable copy: damage.js)
    if (!skip) { b.vref = { key, st, n: g.p.length / 3 - st, mat: this.mats[key] }; (this.pending || (this.pending = [])).push(b); }
    return b;
  }   // (vis: its sides are drawn, so blood can go on them)
  // the same in the local frame
  // (every face drawn: a floor or a roof seen from the room under it needs its underside)
  box(x0, y0, z0, x1, y1, z1, key, flags, skip = 0) { const [a, b, c, d] = this.world(x0, z0, x1, z1); return this.boxW(a, y0, b, c, y1, d, key, flags, skip); }
  vbox(x0, y0, z0, x1, y1, z1, key, skip = 0) { const [a, b, c, d] = this.world(x0, z0, x1, z1); this.vboxW(a, y0, b, c, y1, d, key, skip); }
  ghost(x0, y0, z0, x1, y1, z1, flags) { const [a, b, c, d] = this.world(x0, z0, x1, z1); return this.ghostW(a, y0, b, c, y1, d, flags); }
  // a flat polygon given by local points [lx, y, lz] (a roof slope, a gable end), both faces drawn
  polyL(pts, key) {
    const W = pts.map(([lx, y, lz]) => { const [x, z] = this.tx(lx, lz); return new THREE.Vector3(x, y, z); });
    const g = this.geo(key), s = this.mats[key].s;
    const n = new THREE.Vector3().subVectors(W[1], W[0]).cross(new THREE.Vector3().subVectors(W[2], W[0])).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    // (uv along the slope: across, and up the fall line, so shingles and boards lie the right way)
    const e1 = new THREE.Vector3().subVectors(W[1], W[0]).normalize(), e2 = new THREE.Vector3().crossVectors(n, e1);
    const uv = (v) => { const d = new THREE.Vector3().subVectors(v, W[0]); return [d.dot(e1) / s, d.dot(e2) / s]; };
    for (const sg of [1, -1]) for (let i = 1; i < W.length - 1; i++) {
      const tri = sg > 0 ? [W[0], W[i], W[i + 1]] : [W[0], W[i + 1], W[i]];
      for (const v of tri) { g.p.push(v.x, v.y, v.z); g.n.push(n.x * sg, n.y * sg, n.z * sg); g.u.push(...uv(v)); }
    }
    void ax; void ay; void az;
  }
  // any geometry, placed (world position, turn about y), merged into the material's mesh
  addGeo(geo, key, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    const g = this.geo(key), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
    const src = geo.index ? geo.toNonIndexed() : geo, P = src.attributes.position, N = src.attributes.normal, U = src.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), n = new THREE.Vector3(), M = this.mats[key];
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); g.p.push(v.x, v.y, v.z);
      n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); g.n.push(n.x, n.y, n.z);
      // (world-textured materials: projected along the face's main axis, in metres, like the boxes)
      if (M.world) { const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); if (ay >= ax && ay >= az) g.u.push(v.x / M.s, v.z / M.s); else if (ax >= az) g.u.push(v.z / M.s, v.y / M.s); else g.u.push(v.x / M.s, v.y / M.s); }
      else if (U) g.u.push(U.getX(i), U.getY(i)); else g.u.push(0, 0);
    }
    if (src !== geo) src.dispose();
  }
  flush() {
    for (const [key, g] of this.g) {
      if (!g.p.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2));
      geo.computeBoundingSphere();
      const M = this.mats[key], m = new THREE.Mesh(geo, M.m);
      m.castShadow = M.shadow !== false; m.receiveShadow = true;
      this.group.add(m);
      if (this.pending) for (const b of this.pending) if (b.vref.key === key) b.vref.mesh = m;
    }
    this.g.clear(); this.pending = [];
  }
}

// ------------------------------------------------------------------ buildings
// A house in its own frame, centred on (0, 0): w along x, d along z, standing on ground y. Floors
// of 3 m; doorways on the ground floor, windows all round; a dividing wall with a doorway in bigger
// ones; stairs up the west wall to the second floor (two storeys) or, outside, up to the roof.
// Returns the spots inside where someone could stand (for guards) and loot.
const houseFn = (...a) => house(...a);
function house(B, cx, cz, rot, w, d, y, o = {}) {
  B.frame(cx, cz, rot);
  const wall = o.wall || 'plaster', floors = o.floors || 1, H = 3, y0 = y + 0.2, trim = o.trim || 'darkwood';
  // walls of all thicknesses: a cheap plaster house is thin enough to shoot through easily, adobe is
  // thick (and only a big round goes through it)
  const t = wall === 'adobe' ? 0.4 : wall.startsWith('plaster') ? (rnd() < 0.5 ? 0.18 : 0.3) : 0.3;
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  B.solid?.push(B.world(x0 - 0.6, z0 - 0.6, x1 + 0.6, z1 + 0.6));   // (the house itself: no tree put round it later grows inside its walls)
  const posts = [], rooms = [];
  B.box(x0 - 0.15, y - 1.5, z0 - 0.15, x1 + 0.15, y0, z1 + 0.15, 'concrete', { deck: true });   // the footing (sunk into the ground)
  // stairs: inside up the west wall for a second floor; outside up the south wall to the roof
  const inStair = floors > 1, outStair = !inStair && !o.gable && o.roof !== false && w >= 5.2 && rnd() < 0.55;
  const sw = 1.0, sRun = 2.9, sz0 = z1 - t - 1.1 - sRun;   // (inside: the flight runs north, with room at its foot by the south wall)
  // which walls get a door: the front (south, +z) always, the others now and then
  const doorSides = new Set(['s']); if (rnd() < 0.5) doorSides.add(rnd() < 0.5 ? 'n' : (rnd() < 0.5 ? 'e' : 'w'));
  if (outStair) doorSides.delete('n');
  const doors = [], wins = [];
  // glass in the windows: most of a town house's, few of a mud hut's (and anything can be shot out)
  const glassP = wall === 'adobe' ? 0.15 : wall === 'concrete' ? 0.75 : 0.55;
  // the outside of an opening, kept clear of whatever's put round the house later (palms, cars, crates)
  const keepOut = (side, c, half, deep) => {
    const r = side === 's' ? [c - half, z1, c + half, z1 + deep] : side === 'n' ? [c - half, z0 - deep, c + half, z0] : side === 'w' ? [x0 - deep, c - half, x0, c + half] : [x1, c - half, x1 + deep, c + half];
    B.clear?.push(B.world(r[0], r[1], r[2], r[3]));
  };
  for (let k = 0; k < floors; k++) {
    const fy = y0 + k * H, top = fy + H;
    const runOf = (side) => {   // openings along one wall: [centre, width, bottom, top]
      const L = side === 's' || side === 'n' ? w : d, ops = [];
      let slots = Math.max(1, Math.floor((L - 1.2) / 2.6));
      const step = (L - 1.2) / slots;
      for (let i = 0; i < slots; i++) {
        let c = -L / 2 + 0.6 + step * (i + 0.5) + (rnd() - 0.5) * step * 0.25;
        // keep clear of the stairs (inside along the west wall, outside along the south)
        if (outStair && side === 'n' && k === 0) continue;   // (the flight's in front of them)
        ops.push([c, 1.0, fy + 0.8, fy + 2.3]);
      }
      if (k === 0 && doorSides.has(side)) {
        let c = ops.length ? ops[Math.floor(ops.length / 2)][0] : 0;
        if (inStair && side === 'w') return ops;   // (no door behind the flight)
        if (inStair && side === 's') c = Math.max(c, x0 + t + sw + 0.9);
        const i = ops.findIndex(q => Math.abs(q[0] - c) < 1.4);
        if (i >= 0) ops.splice(i, 1);
        ops.push([c, 1.1, fy, fy + 2.2]); doors.push([side, c]);
      }
      return ops.sort((a, b) => a[0] - b[0]);
    };
    const run = (along, f0, f1, a0, a1, ops, side) => {
      let cur = a0;
      const solid = (a, b, ya, yb, fl) => { if (b - a < 0.02 || yb - ya < 0.02) return; if (along === 'x') B.box(a, ya, f0, b, yb, f1, wall, fl); else B.box(f0, ya, a, f1, yb, b, wall, fl); };
      const fm = (f0 + f1) / 2, out = f1 > 0 ? 1 : -1;
      // a local point/direction along the wall (a) and across it (f), to the world
      const L = (a, f) => along === 'x' ? B.tx(a, f) : B.tx(f, a);
      const dirW = (a, f) => { const [p, q] = L(a, f), [o, r] = L(0, 0); return [p - o, q - r]; };
      for (const [c, ow, ob, ot] of ops) {
        const s = Math.max(a0, c - ow / 2), e = Math.min(a1, c + ow / 2), win = ob > fy + 0.1;
        solid(cur, s, fy, top); solid(s, e, fy, ob, win ? { sill: true } : undefined); solid(s, e, ot, top);
        if (win) {
          wins.push([side, c, ow, fy]);
          if (k === 0) keepOut(side, c, ow / 2 + 0.35, 1.6);
          // the pane: a thin sheet in the middle of the wall
          if (rnd() < glassP) {
            const g = along === 'x' ? B.ghost(s, ob, fm - 0.01, e, ot, fm + 0.01, { glass: true, resist: 8, mat: 'glass' }) : B.ghost(fm - 0.01, ob, s, fm + 0.01, ot, e, { glass: true, resist: 8, mat: 'glass' });
            B.panes?.push({ box: g });
          }
        } else if (B.doors) {
          // a door on hinges at one side of the doorway: shut, or standing open in or out
          keepOut(side, c, 1.1, 2.6);
          const hingeAtS = rnd() < 0.5, ha = hingeAtS ? s + 0.03 : e - 0.03, [hx, hz] = L(ha, fm), [ux, uz] = dirW(hingeAtS ? 1 : -1, 0), [nx, nz] = dirW(0, out);
          const r = rnd();
          B.doors.push({ hx, hz, y: fy + 0.005, ux, uz, nx, nz, W: e - s - 0.06, H: ot - fy - 0.05, open: r < 0.5 ? 0 : r < 0.85 ? -1 : 1,
            box: B.ghostW(0, 0, 0, 0, 0, 0, { resist: 60, mat: 'wood' }) });
        }
        // a wooden frame round it, standing proud of the wall outside
        const fr = 0.06;
        if (along === 'x') { const zo = f1 > 0 ? f1 : f0 - fr, zi = f1 > 0 ? f1 + fr : f0; B.vbox(s - 0.08, ot, zo, e + 0.08, ot + 0.1, zi, trim); if (ob > fy + 0.1) B.vbox(s - 0.05, ob - 0.06, zo, e + 0.05, ob, zi, trim); }
        else { const xo = f1 > 0 ? f1 : f0 - fr, xi = f1 > 0 ? f1 + fr : f0; B.vbox(xo, ot, s - 0.08, xi, ot + 0.1, e + 0.08, trim); if (ob > fy + 0.1) B.vbox(xo, ob - 0.06, s - 0.05, xi, ob, e + 0.05, trim); }
        cur = e;
      }
      solid(cur, a1, fy, top);
    };
    const opsS = runOf('s'), opsN = runOf('n');
    run('x', z1 - t, z1, x0, x1, opsS, 's');
    run('x', z0, z0 + t, x0, x1, opsN, 'n');
    run('z', x0, x0 + t, z0 + t, z1 - t, inStair ? runOf('w').filter(q => q[0] < sz0 - 0.6 || q[3] - q[2] < 1.5) : runOf('w'), 'w');
    run('z', x1 - t, x1, z0 + t, z1 - t, runOf('e'), 'e');
    // the floor inside: tiles on the ground floor, boards upstairs
    if (k === 0) B.vbox(x0 + t, y0, z0 + t, x1 - t, y0 + 0.01, z1 - t, o.floorMat || (wall === 'adobe' ? 'stone' : ['tile', 'tile', 'wood', 'wood', 'clothK', 'concrete'][Math.floor(rnd() * 6)]));
    // a dividing wall (with a doorway) across bigger houses
    const iw = x1 - x0 - 2 * t;
    // (it mustn't meet the front or back wall across a window or a doorway: try along a bit)
    let xm = null;
    if (iw > 6.5) {
      const base = x0 + t + (inStair ? Math.max(sw + 1.8, iw * 0.45) : iw * 0.5), lo = x0 + t + (inStair ? sw + 1.8 : 1.6), hi = x1 - t - 1.6;
      for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2]) {
        const x = base + off;
        if (x < lo || x > hi || opsS.concat(opsN).some(q => Math.abs(q[0] - x) < q[1] / 2 + 0.3)) continue;
        xm = x; break;
      }
    }
    if (xm != null) {
      const dc = z0 + t + 1 + rnd() * (d - 2 * t - 2);
      B.box(xm - 0.1, fy, z0 + t, xm + 0.1, top, dc - 0.5, 'plaster'); B.box(xm - 0.1, fy, dc + 0.5, xm + 0.1, top, z1 - t, 'plaster');
      B.box(xm - 0.1, fy + 2.15, dc - 0.5, xm + 0.1, top, dc + 0.5, 'plaster');
      rooms.push([x0 + t, xm - 0.1, fy, xm, dc], [xm + 0.1, x1 - t, fy, xm, dc]);
    } else rooms.push([x0 + t, x1 - t, fy]);
    // the next floor up: boards, with a hole over the flight and a rail along it
    if (k < floors - 1) {
      const sy = top - 0.25, hx1 = x0 + t + sw, hz0 = sz0 - 0.1, hz1 = sz0 + sRun + 0.05;
      B.box(x0 + t, sy, z0 + t, x1 - t, top, hz0, 'wood', { deck: true });
      B.box(x0 + t, sy, hz1, x1 - t, top, z1 - t, 'wood', { deck: true });
      B.box(hx1, sy, hz0, x1 - t, top, hz1, 'wood', { deck: true });
      B.box(hx1, top, hz0, hx1 + 0.06, top + 1.0, hz1, 'darkwood');   // the rail
      const n = 10, rise = H / n, tr = sRun / (n - 1);
      for (let s = 0; s < n - 1; s++) B.box(x0 + t, fy, sz0 + sRun - tr * (s + 1), hx1, fy + rise * (s + 1), sz0 + sRun - tr * s, 'wood', { stair: true });
      B.box(x0 + t, fy, hz0, hx1, sy, sz0, 'wood');   // (the gap between the top step and the floor filled)
    }
  }
  // the roof: a slab with a low parapet (a gap where the outside stairs arrive); or a pitched roof of
  // shingles over gable ends (the American houses)
  const ry = y0 + floors * H;
  B.box(x0, ry, z0, x1, ry + 0.25, z1, o.gable ? 'darkwood' : o.roofMat || wall, { deck: true });
  if (o.gable) {
    const ey = ry + 0.25, ov = 0.4, along = w >= d, half = (along ? d : w) / 2, rh = half * 0.75, yr = ey + rh, rk = o.roofKey || 'shingle';
    if (along) {
      for (const sg of [-1, 1]) B.polyL([[x0 - ov, ey - 0.15, sg * (half + ov)], [x1 + ov, ey - 0.15, sg * (half + ov)], [x1 + ov, yr, 0], [x0 - ov, yr, 0]], rk);
      for (const xe of [x0, x1]) B.polyL([[xe, ey, z0], [xe, ey, z1], [xe, yr - 0.05, 0]], wall);
    } else {
      for (const sg of [-1, 1]) B.polyL([[sg * (half + ov), ey - 0.15, z0 - ov], [sg * (half + ov), ey - 0.15, z1 + ov], [0, yr, z1 + ov], [0, yr, z0 - ov]], rk);
      for (const ze of [z0, z1]) B.polyL([[x0, ey, ze], [x1, ey, ze], [0, yr - 0.05, ze]], wall);
    }
    // (stopping rounds and grenades: the roof's mass in two steps)
    B.ghost(x0, ey, z0, x1, ey + rh * 0.45, z1, { mat: 'wood', resist: 80 });
    if (along) B.ghost(x0, ey + rh * 0.45, -half * 0.5, x1, yr - 0.1, half * 0.5, { mat: 'wood', resist: 80 }); else B.ghost(-half * 0.5, ey + rh * 0.45, z0, half * 0.5, yr - 0.1, z1, { mat: 'wood', resist: 80 });
  } else {
  const py = ry + 0.25, ph = 0.65, pt = 0.2;
  if (outStair) B.box(x0 + 1.2, py, z0, x1, py + ph, z0 + pt, wall); else B.box(x0, py, z0, x1, py + ph, z0 + pt, wall);
  B.box(x0, py, z0 + pt, x0 + pt, py + ph, z1 - pt, wall);
  B.box(x1 - pt, py, z0 + pt, x1, py + ph, z1 - pt, wall);
  B.box(x0, py, z1 - pt, x1, py + ph, z1, wall);
  if (outStair) {   // up the outside of the back (north) wall, climbing west to a landing at the roof's corner
    const n = Math.ceil((py - y) / 0.29), rise = (py - y) / n, tr = Math.min(0.32, (w - 1.3) / (n - 1));
    for (let s = 0; s < n - 1; s++) {
      const xa = x0 + 1.2 + tr * (n - 2 - s);
      B.box(xa, y - 0.5, z0 - 1.1, xa + tr, y + rise * (s + 1), z0 - 0.02, wall, { stair: true });
    }
    B.box(x0, y - 0.5, z0 - 1.1, x0 + 1.2, py, z0 - 0.02, wall, { deck: true });   // the landing, walled on its open sides
    B.box(x0, py, z0 - 1.1, x0 + 0.2, py + ph, z0 - 0.02, wall); B.box(x0 + 0.2, py, z0 - 1.1, x0 + 1.2, py + ph, z0 - 0.9, wall);
  }
  if (o.roof !== false && (outStair || inStair || rnd() < 0.3)) {
    // things on the roof: a water tank, a line of washing, a dish
    if (rnd() < 0.5) { const [tx, tz] = B.tx(x1 - 1.2, z0 + 1.2); B.ghostW(tx - 0.6, py, tz - 0.6, tx + 0.6, py + 1.4, tz + 0.6); B.addGeo(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 12), 'metal', tx, py + 0.8, tz); B.addGeo(new THREE.BoxGeometry(1.0, 0.2, 1.0), 'rust', tx, py + 0.1, tz); }
    if (outStair || inStair) posts.push({ ...xyz(B, 0.5, z0 / 2), y: py, roof: true });
  }
  }
  // furniture along the walls of each room, kept out of the doorways and off the stairs
  const prop = (kind, lx, py, lz, sc = 1) => { const [x, z] = B.tx(lx, lz); B.props?.push({ kind, x, y: py, z, ry: rnd() * 6.3, s: sc }); };
  const litF = new Set();
  // what each room's for (see furnish.js): by the kind of building, then by floor and size
  const rustic = wall === 'adobe' || !!B.candles;
  const ransacked = !!B.theme && !B.inHub && rnd() < 0.25;
  const use = o.use || (o.trim === 'white' ? 'shop' : wall === 'woodR' ? 'storage' : wall === 'concrete' ? (B.theme && !B.inHub ? 'bandit' : 'office')
    : B.theme === 'newyork' && wall.startsWith('brick') && rnd() < 0.4 ? 'office' : null);
  const roleOf = new Map(), ground = rooms.filter(q => q[2] === y0), upper = rooms.filter(q => q[2] !== y0);
  const setR = (q, r) => roleOf.set(q[2] * 1000 + q[0], r);
  if (use) rooms.forEach((q, i) => setR(q, use === 'bandit' && i > 0 && rnd() < 0.4 ? 'storage' : use));
  else {
    if (ground.length === 1 && !upper.length) setR(ground[0], 'studio');
    else if (ground.length === 1) setR(ground[0], rnd() < 0.5 ? 'living' : 'kitchen');
    else ground.forEach((q, i) => setR(q, i === 0 ? 'living' : i === 1 ? 'kitchen' : 'bedroom'));
    if (!upper.length && ground.length === 2 && rnd() < 0.4) setR(ground[1], 'bedroom');
    upper.forEach((q, i) => setR(q, i === 1 && rnd() < 0.6 ? 'bath' : 'bedroom'));
    if (ground.length >= 3 && rnd() < 0.5) setR(ground[2], 'bath');
  }
  for (const [ra, rb, fy, dxm, ddc] of rooms) {
    const keep = [];
    // (the doorway through the dividing wall: clear for a pace and a half either side of it)
    if (dxm != null) keep.push([dxm - 1.6, ddc - 0.95, dxm + 1.6, ddc + 0.95]);
    for (const [side, c] of doors) if (fy === y0) keep.push(side === 's' ? [c - 1, z1 - 1.6, c + 1, z1] : side === 'n' ? [c - 1, z0, c + 1, z0 + 1.6] : side === 'w' ? [x0, c - 1, x0 + 1.6, c + 1] : [x1 - 1.6, c - 1, x1, c + 1]);
    for (const [side, c, ow, wy] of wins) if (wy === fy) { const h = ow / 2 + 0.3; keep.push(side === 's' ? [c - h, z1 - 1.3, c + h, z1] : side === 'n' ? [c - h, z0, c + h, z0 + 1.3] : side === 'w' ? [x0, c - h, x0 + 1.3, c + h] : [x1 - 1.3, c - h, x1, c + h]); }
    if (inStair) keep.push([x0, sz0 - 1.2, x0 + t + sw + 0.8, z1]);
    if (fy > y0) keep.push([x0, sz0 - 1.4, x0 + t + sw + 0.8, sz0 + sRun + 0.4]);
    const free = (a, b, c, e) => !keep.some(k => a < k[2] && c > k[0] && b < k[3] && e > k[1]);
    const placed = [];
    furnishRoom(B, { ra: ra + 0.02, rb: rb - 0.02, zA: z0 + t, zB: z1 - t, fy: fy + (fy === y0 ? 0.01 : 0), free, placed, prop, rnd, role: roleOf.get(fy * 1000 + ra) || 'living', rustic, ransacked });
    // on the floor by a wall: an extinguisher (not in a mud hut), pots
    for (const [kind, pch] of [['ext', wall === 'adobe' ? 0 : 0.35], ['pot', wall === 'adobe' ? 0.7 : 0.15]]) {
      if (rnd() >= pch) continue;
      for (let tries = 0; tries < 10; tries++) {
        const sd = Math.floor(rnd() * 4), m = 0.25;
        const lx = sd === 2 ? ra + m : sd === 3 ? rb - m : ra + 0.4 + rnd() * (rb - ra - 0.8), lz = sd === 0 ? z0 + t + m : sd === 1 ? z1 - t - m : z0 + t + 0.4 + rnd() * (d - 2 * t - 0.8);
        if (!free(lx - 0.3, lz - 0.3, lx + 0.3, lz + 0.3) || placed.some(p => lx > p[0] - 0.3 && lx < p[2] + 0.3 && lz > p[1] - 0.3 && lz < p[3] + 0.3)) continue;
        placed.push([lx - 0.2, lz - 0.2, lx + 0.2, lz + 0.2]);
        prop(kind, lx, fy + 0.01, lz, kind === 'pot' ? 0.8 + rnd() * 0.5 : 1);
        break;
      }
    }
    if (rnd() < 0.6) { const rw = Math.min(2.4, rb - ra - 1), rd = Math.min(1.6, d - 2 * t - 1.5), cx2 = (ra + rb) / 2; if (free(cx2 - rw / 2, -rd / 2, cx2 + rw / 2, rd / 2)) B.vbox(cx2 - rw / 2, fy + 0.012, -rd / 2, cx2 + rw / 2, fy + 0.022, rd / 2, rnd() < 0.5 ? 'clothR' : 'clothB'); }
    posts.push({ ...xyz(B, (ra + rb) / 2 + (rnd() - 0.5), (rnd() - 0.5) * (d - 3)), y: fy + 0.01 });
    // a light in the room for the night: a fixture on the ceiling, or out in the desert and the jungle
    // (and in a mud hut anywhere) a candle or two on a ledge, a dim flicker of orange
    // (some rooms lit, some not: the first on a floor most likely, the rest a toss-up)
    if (B.lights && rnd() < (litF.has(fy) ? 0.45 : 0.8)) {
      litF.add(fy);
      const cx2 = (ra + rb) / 2;
      if (wall === 'adobe' || (B.candles && rnd() < 0.7)) {
        const n = rnd() < 0.5 ? 1 : 2;
        for (let q = 0; q < n; q++) {
          let lx = ra + 0.5 + rnd() * Math.max(0.1, rb - ra - 1), lz = (rnd() < 0.5 ? z0 + t + 0.25 : z1 - t - 0.25);
          if (!free(lx - 0.1, lz - 0.1, lx + 0.1, lz + 0.1) && q === 0) { lx = cx2 + (rnd() - 0.5); lz = (rnd() - 0.5) * 1.2; }
          else if (!free(lx - 0.1, lz - 0.1, lx + 0.1, lz + 0.1)) continue;
          const cy = fy + 0.01;
          B.vbox(lx - 0.035, cy, lz - 0.035, lx + 0.035, cy + 0.16, lz + 0.035, 'clothC');
          const [x, z] = B.tx(lx, lz); B.lights.push({ x, y: cy + 0.3, z, c: 0xff8a30, r: 4.5, candle: true });
        }
      } else {
        B.vbox(cx2 - 0.14, fy + H - 0.08, -0.14, cx2 + 0.14, fy + H - 0.02, 0.14, 'steel');
        const [x, z] = B.tx(cx2, 0); B.lights.push({ x, y: fy + H - 0.25, z, c: wall.startsWith('plaster') ? 0xffd090 : 0xffe2b0, r: 7.5, inside: true });
      }
    }
  }
  // waypoints for getting in and out: a step inside and outside each door, the foot and head of the stairs
  const nav = [];
  for (const [side, c] of doors) for (const o of [-1.0, 1.4]) {
    const [lx, lz] = side === 's' ? [c, z1 + (o > 0 ? o : o - t)] : side === 'n' ? [c, z0 - (o > 0 ? o : o - t)] : side === 'w' ? [x0 - (o > 0 ? o : o - t), c] : [x1 + (o > 0 ? o : o - t), c];
    const [x, z] = B.tx(lx, lz); nav.push({ x, z, y: o > 0 ? y : y0 });
  }
  if (inStair) { const a = B.tx(x0 + t + sw / 2, sz0 + sRun + 0.7), b2 = B.tx(x0 + t + sw / 2, sz0 - 0.7); nav.push({ x: a[0], z: a[1], y: y0 }, { x: b2[0], z: b2[1], y: y0 + H }); }
  B.nav?.push(...nav);
  // a lamp over the front door (most houses), a fixture on the wall to hang it from
  if (B.lights && o.lamp !== false && rnd() < 0.8) for (const [side, c] of doors) {
    if (side !== 's') continue;
    B.box(c - 0.09, y0 + 2.38, z1, c + 0.09, y0 + 2.56, z1 + 0.14, 'steel', {}, 1);
    const [x, z] = B.tx(c, z1 + 0.22); B.lights.push({ x, y: y0 + 2.42, z, c: 0xffc070, r: 9 });
  }
  return { posts, doors, nav };
}
const xyz = (B, lx, lz) => { const [x, z] = B.tx(lx, lz); return { x, z }; };

// ------------------------------------------------------------------ the map
// how hard each material is to shoot through, per metre of it (see Gunfire.trace): a plaster wall
// lets most rounds through, adobe only a big one, brick and concrete next to nothing
const RESIST = { plaster: 75, plasterT: 75, plasterB: 75, adobe: 180, concrete: 900, tile: 300, wood: 60, darkwood: 80, metal: 250, rust: 250,
  sandbag: 500, hesco: 800, rock: 1500, stone: 600, paint: 150, glass: 8, dark: 200, char: 100, bark: 150, clothR: 4, clothB: 4, clothC: 4, clothK: 4,
  sidingW: 70, sidingY: 70, sidingB: 70, sidingG: 70, woodR: 60, brick: 700, brickD: 700, shingle: 60, shingleR: 60, asphalt: 2000, walk: 1500, lineY: 2000, lineW: 2000, lawn: 1500, steel: 400, white: 150, leaf: 3, sign: 100 };
// the mile-wide maps, one per theme: the lie of the land, what grows on it, what's built on it, the sky
export const WORLD_THEMES = {
  desert: { townChance: 0.5, name: 'DESERT', relief: 1, dunes: true, mesas: true, rocky: 1, wadi: true, rocks: 1, veg: 'desert', tex: 'sand', soft: 1,
    kinds: ['village', 'village', 'compound', 'oasis', 'gas', 'outpost', 'crash', 'ruins', 'camp', 'checkpoint', 'junkyard', 'bunker', 'tower', 'graveyard', 'motel', 'bunker', 'market', 'base', 'quarry', 'warehouse'], walls: ['plaster', 'plasterT', 'plasterB', 'adobe'],
    sky: ['#e6dac6', '#5a8ec4'], fog: [0xdcd0bb, 90, 680], hemi: [0xe6eef6, 0x9a7a52, 1.45], sun: [0xfff0d0, 3.3], rockCol: [0.7, 0.6, 0.52], roadCol: [0.8, 0.72, 0.64], poiCol: [0.84, 0.78, 0.7] },
  forest: { townChance: 0.5, name: 'FOREST', relief: 1.3, dunes: false, rocky: 1.3, wadi: true, river: true, rocks: 0.6, veg: 'forest', tex: 'grass', soft: 0,
    kinds: ['farm', 'farm', 'cabins', 'cabins', 'compound', 'outpost', 'camp', 'checkpoint', 'crash', 'oasis', 'tower', 'graveyard', 'watertower', 'junkyard', 'bunker', 'motel', 'sawmill', 'sawmill', 'trailerpark', 'quarry', 'base'], walls: ['wood', 'sidingW', 'woodR'],
    sky: ['#c2cbc6', '#6f8eaa'], fog: [0xb4beb9, 70, 600], hemi: [0xc4d4e2, 0x3a3a20, 1.35], sun: [0xfff0d8, 2.6], rockCol: [0.62, 0.62, 0.6], roadCol: [0.72, 0.62, 0.5], poiCol: [0.7, 0.62, 0.5] },
  jungle: { townChance: 0.5, name: 'JUNGLE', relief: 1.1, dunes: false, rocky: 0.9, wadi: true, river: true, rocks: 0.4, veg: 'jungle', tex: 'litter', soft: 0,
    kinds: ['village', 'village', 'camp', 'camp', 'compound', 'ruins', 'outpost', 'crash', 'checkpoint', 'oasis', 'bunker', 'graveyard', 'tower', 'junkyard', 'bunker', 'watertower', 'market', 'market', 'sawmill', 'base'], walls: ['wood', 'adobe', 'plasterT'],
    sky: ['#a6b49c', '#86a090'], fog: [0x8c9a80, 40, 420], hemi: [0xbcd6ac, 0x28301a, 1.15], sun: [0xfff2c8, 2.1], rockCol: [0.55, 0.56, 0.5], roadCol: [0.62, 0.5, 0.38], poiCol: [0.6, 0.5, 0.38] },
  smalltown: { name: 'SMALL TOWN', relief: 0.35, dunes: false, rocky: 0, wadi: false, rocks: 0.15, veg: 'farm', tex: 'grass', soft: 0, town: { R: 230 },
    kinds: ['farm', 'farm', 'farm', 'gas', 'camp', 'checkpoint', 'compound', 'cabins', 'junkyard', 'graveyard', 'watertower', 'motel', 'tower', 'trailerpark', 'warehouse', 'warehouse', 'quarry'], walls: ['sidingW', 'sidingY', 'sidingB', 'brick'],
    sky: ['#d8dcd8', '#6a96c8'], fog: [0xc8d0d0, 100, 700], hemi: [0xdde8f0, 0x4a5030, 1.4], sun: [0xfff0d8, 3.0], rockCol: [0.62, 0.62, 0.6], roadCol: [0.7, 0.62, 0.52], poiCol: [0.72, 0.64, 0.52] },
  // upstate, and the city: towers and brick rows in the middle, the suburbs round them, then farms and
  // woods out to the edge, a river through the country
  newyork: { name: 'THE BIG SHITTY', relief: 0.8, dunes: false, rocky: 0.6, wadi: true, river: true, rocks: 0.3, veg: 'forest', tex: 'grass', soft: 0, town: { R: 380, city: true },
    kinds: ['farm', 'farm', 'cabins', 'cabins', 'gas', 'compound', 'camp', 'checkpoint', 'outpost', 'crash', 'junkyard', 'tower', 'graveyard', 'motel', 'watertower', 'sawmill', 'trailerpark', 'warehouse', 'base'], walls: ['sidingW', 'sidingB', 'brick', 'wood'],
    sky: ['#c8ccd0', '#6c88a8'], fog: [0xb8c0c6, 80, 640], hemi: [0xd0dae4, 0x40442e, 1.3], sun: [0xfff2e0, 2.7], rockCol: [0.6, 0.6, 0.6], roadCol: [0.66, 0.6, 0.54], poiCol: [0.62, 0.6, 0.56] },
  hub: { name: 'HOME', relief: 1.0, hills: 14, dunes: false, rocky: 0, wadi: false, rocks: 0.1, veg: 'farm', tex: 'grass', soft: 0, town: { R: 300, hub: true },
    kinds: ['farm', 'farm', 'farm', 'gas', 'cabins'], walls: ['sidingW', 'sidingY', 'sidingB', 'brick'],
    sky: ['#d8dcd8', '#6a96c8'], fog: [0xc8d0d0, 110, 760], hemi: [0xdde8f0, 0x4a5030, 1.4], sun: [0xfff0d8, 3.0], rockCol: [0.62, 0.62, 0.6], roadCol: [0.7, 0.62, 0.52], poiCol: [0.72, 0.64, 0.52] },
};
// a surface turned to face the other way (the inside of a tube): winding reversed, normals flipped
function insideOut(g) {
  const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position, N = n.attributes.normal, U = n.attributes.uv;
  for (let i = 0; i < P.count; i += 3) for (const A of [P, N, U]) { if (!A) continue; for (let c = 0; c < A.itemSize; c++) { const t = A.array[(i + 1) * A.itemSize + c]; A.array[(i + 1) * A.itemSize + c] = A.array[(i + 2) * A.itemSize + c]; A.array[(i + 2) * A.itemSize + c] = t; } }
  for (let i = 0; i < N.array.length; i++) N.array[i] = -N.array[i];
  return n;
}
export function generateWorld(scene, seed = Math.floor(Math.random() * 1e9), opts = {}) {
  const theme = WORLD_THEMES[opts.theme] ? opts.theme : 'desert', T = WORLD_THEMES[theme];
  // a job's ground is twice the size of home's (four times the land)
  const S = T.town?.hub ? 1 : 2;
  WORLD_HALF = 805 * S; CELL = 2 * S;
  const rng = mulberry(seed);
  // (the desert, the jungle and the woods: a town in the middle of the map on some jobs, not on others;
  // the roll from the seed, so a job's map is the same each time)
  const town = T.town || (T.townChance && mulberry(seed ^ 0x7a3b)() < T.townChance ? { R: 250 } : null);
  const noise = makeNoise(rng);
  const R = (a, b) => a + rng() * (b - a);
  const group = new THREE.Group(); scene.add(group);
  const boxes = [];
  const t0 = performance.now();

  // ---- the ground's shape
  const H = new Float32Array(GN * GN), rocky = new Float32Array(GN * GN), duneM = new Float32Array(GN * GN);
  const dA = R(0, Math.PI), dC = Math.cos(dA), dS = Math.sin(dA);
  // mesas: flat-topped tables of rock with sheer sides, standing up out of the desert floor
  const mesas = [];
  if (T.mesas) for (let k = 0, n = 7 + Math.floor(R(0, 5)); k < 60 && mesas.length < n; k++) {
    const x = R(-0.85, 0.85) * WORLD_HALF, z = R(-0.85, 0.85) * WORLD_HALF, r = R(45, 125);
    if (Math.hypot(x, z) < r + 120 || mesas.some(m => Math.hypot(m.x - x, m.z - z) < m.r + r + 60)) continue;
    mesas.push({ x, z, r, h: R(18, 38) });
  }
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF, k = j * GN + i;
    let h = (24 * noise(x / 460 + 11, z / 460 - 7, 4) + 7 * noise(x / 120 - 5, z / 120 + 13, 3)) * T.relief;
    // dune fields: long crests with a gentle windward side and a steeper slip face
    const m = T.dunes ? clamp01((noise(x / 800 + 40, z / 800 - 20, 3) + 0.05) * 2.4) : 0;
    if (m > 0) {
      const s = (x * dC + z * dS) / 46 + 2.4 * noise(x / 260, z / 260, 2), f = s - Math.floor(s);
      const prof = f < 0.72 ? sstep(0, 1, f / 0.72) : 1 - sstep(0, 1, (f - 0.72) / 0.28);
      h += m * prof * 12 * (0.65 + 0.35 * noise(x / 150 + 3, z / 150, 2));   // (steep enough to stop a car that's not on the road)
    }
    // rocky highlands: ridges and knolls
    const r = T.rocky * clamp01((noise(x / 700 - 30, z / 700 + 50, 3) - 0.12) * 3);
    if (r > 0) { const q = 1 - Math.abs(noise(x / 170 + 9, z / 170 + 4, 4)); h += r * 28 * q * q; }
    // rolling hills (home, in the Ozarks: up and down all the time)
    if (T.hills) h += T.hills * noise(x / 230 + 3, z / 230 - 9, 3) + T.hills * 0.35 * noise(x / 105 - 17, z / 105 + 6, 2);
    h += 0.5 * noise(x / 18, z / 18, 2);   // small lumps
    for (const M of mesas) { const dx = x - M.x, dz = z - M.z; if (Math.abs(dx) > M.r + 30 || Math.abs(dz) > M.r + 30) continue; const d = Math.hypot(dx, dz) * (1 + 0.18 * noise(Math.atan2(dz, dx) * 2 + M.x, M.z / 50, 2)); h += M.h * (1 - sstep(M.r - 9, M.r + 3, d)) + 3 * (1 - sstep(M.r, M.r + 24, d)); }
    H[k] = h; rocky[k] = r; duneM[k] = m;
  }
  const at = (x, z) => { const i = Math.round((x + WORLD_HALF) / CELL), j = Math.round((z + WORLD_HALF) / CELL); return (Math.min(GN - 1, Math.max(0, j))) * GN + Math.min(GN - 1, Math.max(0, i)); };
  const terrain = new Terrain(H);
  // stamp: pull the ground toward target(x, z) within reach of points along a line, by weight w(d)
  const stamp = (pts, reach, wOf, target, mark) => {
    const best = new Map();
    for (const p of pts) {
      const i0 = Math.max(0, Math.floor((p.x - reach + WORLD_HALF) / CELL)), i1 = Math.min(GN - 1, Math.ceil((p.x + reach + WORLD_HALF) / CELL));
      const j0 = Math.max(0, Math.floor((p.z - reach + WORLD_HALF) / CELL)), j1 = Math.min(GN - 1, Math.ceil((p.z + reach + WORLD_HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF, dd = Math.hypot(x - p.x, z - p.z), w = wOf(dd, p);
        if (w <= 0) continue;
        const k = j * GN + i, b = best.get(k);
        if (!b || w > b[0]) best.set(k, [w, target(x, z, p, dd)]);
      }
    }
    for (const [k, [w, t]] of best) { H[k] += (t - H[k]) * w; if (mark) mark[k] = Math.max(mark[k], w); }
  };
  // smooth the ground over a round area (a box blur of radius rad cells, passes times), blended
  // back to the real ground between r and reach
  function smoothArea(cx, cz, reach, r, rad, passes) {
    const i0 = Math.max(0, Math.floor((cx - reach + WORLD_HALF) / CELL)), i1 = Math.min(GN - 1, Math.ceil((cx + reach + WORLD_HALF) / CELL));
    const j0 = Math.max(0, Math.floor((cz - reach + WORLD_HALF) / CELL)), j1 = Math.min(GN - 1, Math.ceil((cz + reach + WORLD_HALF) / CELL));
    const nx = i1 - i0 + 1, nz = j1 - j0 + 1; let A = new Float32Array(nx * nz), Bf = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) A[j * nx + i] = H[(j + j0) * GN + i + i0];
    // (a running box sum along each row, then each column; the edges clamped)
    const S = new Float64Array(Math.max(nx, nz) + 1);
    const blur1 = (src, dst, n, get, set) => { S[0] = 0; for (let t = 0; t < n; t++) S[t + 1] = S[t] + get(src, t); for (let t = 0; t < n; t++) { const lo = Math.max(0, t - rad), hi = Math.min(n - 1, t + rad); set(dst, t, (S[hi + 1] - S[lo]) / (hi - lo + 1)); } };
    for (let ps = 0; ps < passes; ps++) {
      for (let j = 0; j < nz; j++) blur1(A, Bf, nx, (q, t) => q[j * nx + t], (q, t, v) => { q[j * nx + t] = v; });
      for (let i = 0; i < nx; i++) blur1(Bf, A, nz, (q, t) => q[t * nx + i], (q, t, v) => { q[t * nx + i] = v; });
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = (i + i0) * CELL - WORLD_HALF, z = (j + j0) * CELL - WORLD_HALF, w = 1 - sstep(r, reach, Math.hypot(x - cx, z - cz));
      if (w <= 0) continue; const k = (j + j0) * GN + i + i0; H[k] += (A[j * nx + i] - H[k]) * w;
    }
  }
  // level the ground over a rectangle at height y, sloping back to the ground within m round it
  function pad(x0, z0, x1, z1, y, m = 5) {
    const i0 = Math.max(0, Math.floor((x0 - m + WORLD_HALF) / CELL)), i1 = Math.min(GN - 1, Math.ceil((x1 + m + WORLD_HALF) / CELL));
    const j0 = Math.max(0, Math.floor((z0 - m + WORLD_HALF) / CELL)), j1 = Math.min(GN - 1, Math.ceil((z1 + m + WORLD_HALF) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF, dx = Math.max(0, x0 - x, x - x1), dz = Math.max(0, z0 - z, z - z1);
      const w = 1 - sstep(0, m, Math.hypot(dx, dz)); if (w <= 0) continue; const k = j * GN + i; H[k] += (y - H[k]) * w;
    }
  }
  // the dry riverbed: a winding channel right across
  const wadi = [];
  {
    const a = R(0, Math.PI * 2), ca = Math.cos(a), sa = Math.sin(a);
    for (let s = -1000; s <= 1000; s += 4) {
      const off = 140 * noise(s / 500 + 77, 3, 3);
      wadi.push({ x: s * ca - off * sa, z: s * sa + off * ca });
    }
  }
  const wadiM = new Float32Array(GN * GN);
  if (!T.wadi) wadi.length = 0;
  if (wadi.length) {
    // the bed follows the ground's lie, smoothed along its length, cut 4 m into it
    const hs = wadi.map(p => terrain.heightAt(p.x, p.z));
    const sm = hs.map((_, i) => { let s = 0, n = 0; for (let k = -25; k <= 25; k++) { const v = hs[i + k]; if (v != null) { s += v; n++; } } return s / n; });
    wadi.forEach((p, i) => { p.y = Math.min(sm[i], hs[i]) - (T.river ? 5.5 : 4); });   // (a river runs deeper than a dry wash)
    stamp(wadi, 30, (dd) => 1 - sstep(5, 28, dd), (x, z, p, dd) => p.y + 0.004 * dd * dd, wadiM);
  }

  // ---- places: spread out, clear of the riverbed and the edge
  const KINDS = S > 1 ? [...T.kinds, ...T.kinds, ...T.kinds] : [...T.kinds, ...T.kinds.filter(() => rng() < 0.5)];   // (plenty to find: three of every sort on a job's map)
  const pois = [];
  // a town in the middle (the small-town map, and home); home's airfield out past it
  if (town) pois.push({ kind: 'town', x: 0, z: 0, r: town.R, hub: !!town.hub });
  if (town?.hub) {
    let best = null;
    for (let tries = 0; tries < 300; tries++) {
      const a = R(0, Math.PI * 2), d = R(470, 600), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const rough = Math.abs(terrain.heightAt(x + 120, z) - terrain.heightAt(x - 120, z)) + Math.abs(terrain.heightAt(x, z + 120) - terrain.heightAt(x, z - 120));
      if (!best || rough < best.rough) best = { x, z, rough };
    }
    pois.push({ kind: 'airport', x: best.x, z: best.z, r: 170 });
  }
  const nearWadi = (x, z, m) => wadi.some(p => Math.abs(p.x - x) < m && Math.abs(p.z - z) < m && Math.hypot(p.x - x, p.z - z) < m);
  for (const kind of KINDS.sort(() => rng() - 0.5)) {
    let best = null;
    for (let tries = 0; tries < 400; tries++) {
      const x = R(-0.8, 0.8) * WORLD_HALF, z = R(-0.8, 0.8) * WORLD_HALF;
      if (pois.some(p => Math.hypot(p.x - x, p.z - z) < Math.max(170, (p.r || 50) + 110)) || nearWadi(x, z, 70) || mesas.some(m => Math.hypot(m.x - x, m.z - z) < m.r + 90)) continue;
      // the outpost wants a hilltop; the others want flattish ground
      const h = terrain.heightAt(x, z), rough = Math.abs(terrain.heightAt(x + 30, z) - terrain.heightAt(x - 30, z)) + Math.abs(terrain.heightAt(x, z + 30) - terrain.heightAt(x, z - 30));
      const score = kind === 'outpost' ? h - rough * 0.2 : -rough;
      if (!best || score > best.score) best = { x, z, score };
      if (kind !== 'outpost' && tries > 60 && best) break;
    }
    if (best) pois.push({ kind, x: best.x, z: best.z });
  }
  const PAD = { quarry: 40, sawmill: 38, trailerpark: 38, market: 32, warehouse: 38, base: 36, junkyard: 36, tower: 20, bunker: 26, graveyard: 30, watertower: 18, motel: 34, village: 60, compound: 42, oasis: 40, gas: 28, outpost: 22, crash: 26, ruins: 40, camp: 22, checkpoint: 18, farm: 46, cabins: 36 };
  for (const p of pois) { p.r = p.r || PAD[p.kind]; p.y = terrain.heightAt(p.x, p.z); }
  if (theme !== 'desert') for (const p of pois) if (p.kind === 'oasis') p.name = 'POND';
  // the places people live (the main locations: villages, farms, hamlets), named for the land; the
  // rest (camps, posts, wrecks, ruins) are what's out between them
  const nearWater = (p) => pois.some(q => q.kind === 'oasis' && q !== p && Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r + 160);
  // (a village or two by the water: the pond, or the oasis, moved up beside it)
  for (const o of pois.filter(q => q.kind === 'oasis')) {
    const v = pois.find(q => q.kind === 'village' && !nearWater(q)); if (!v || rng() < 0.3) continue;
    for (let k = 0; k < 8; k++) { const a = rng() * 6.28, d = v.r + o.r + 14, x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d; if (Math.abs(x) > WORLD_HALF * 0.85 || Math.abs(z) > WORLD_HALF * 0.85 || pois.some(q => q !== o && q !== v && Math.hypot(q.x - x, q.z - z) < q.r + o.r + 60)) continue; o.x = x; o.z = z; o.y = terrain.heightAt(x, z); break; }
  }
  for (const p of pois) {
    if (!['village', 'farm', 'cabins'].includes(p.kind)) continue;
    p.community = true; p.big = p.kind === 'village' && rng() < 0.45;
    const wet = nearWater(p);
    p.name = p.kind === 'village' ? (theme === 'jungle' ? (wet ? 'FISHING VILLAGE' : 'JUNGLE VILLAGE') : theme === 'desert' ? (p.big ? 'MARKET TOWN' : wet ? 'OASIS VILLAGE' : 'HILL VILLAGE') : wet ? 'FISHING VILLAGE' : p.big ? 'MARKET VILLAGE' : 'VILLAGE')
      : p.kind === 'farm' ? (theme === 'forest' ? 'HOMESTEAD' : 'FARMSTEAD') : theme === 'forest' ? 'LOGGING CAMP' : 'HAMLET';
    p.pop = p.big ? 12 : p.kind === 'village' ? 7 : 4;
    if (p.big) p.r = 78;
  }

  // ---- roads: every place joined to its nearest (a spanning tree), plus a couple of loops
  const roadM = new Float32Array(GN * GN);
  const edges = [];
  // the lie of the land, picked per map (its own roll, so the places stay where they'd be): open
  // country you can drive across, a mix of open ground and mountain ranges, or the old valleys (the
  // roads the only way through). More loops in the roads the more open it is. Home stays as it was
  const LAYOUTS = { open: { loops: 7, mask: [0.25, 0.75], roll: 0.45 }, mixed: { loops: 5, mask: [-0.15, 0.3], roll: 0.25 }, valleys: { loops: 3, mask: null, roll: 0 } };
  const layout = town?.hub ? 'valleys' : (() => { const r = mulberry(seed ^ 0x51a7)(); return r < 0.38 ? 'open' : r < 0.78 ? 'mixed' : 'valleys'; })(), LY = LAYOUTS[layout];
  {
    const inT = [pois[0]], out = pois.slice(1);
    while (out.length) {
      let bi = 0, bj = 0, bd = Infinity;
      out.forEach((p, i) => inT.forEach((q, j) => { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; bi = i; bj = j; } }));
      edges.push([out[bi], inT[bj]]); inT.push(out[bi]); out.splice(bi, 1);
    }
    for (let k = 0; k < LY.loops; k++) { const a = pois[Math.floor(rng() * pois.length)], b = pois.slice().sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z))[2 + Math.floor(rng() * 2)]; if (b && !edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) edges.push([a, b]); }
  }
  const roads = [];
  for (const [a, b] of edges) {
    const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 2), px = -(b.z - a.z) / L, pz = (b.x - a.x) / L, ph = rng() * 50;
    const segs = [[]];
    for (let i = 0; i <= n; i++) {
      const s = i / n, bend = Math.sin(s * Math.PI) * 60 * noise(s * L / 300 + ph, ph, 2);
      const q = { x: a.x + (b.x - a.x) * s + px * bend, z: a.z + (b.z - a.z) * s + pz * bend };
      // (the dirt road stops at the edge of a town or an airfield: their own streets take over)
      if (pois.some(o => (o.kind === 'town' || o.kind === 'airport') && Math.hypot(q.x - o.x, q.z - o.z) < o.r - 6)) { if (segs[segs.length - 1].length) segs.push([]); }
      else segs[segs.length - 1].push(q);
    }
    for (const pts of segs) {
    if (pts.length < 3) continue;
    const hs = pts.map(p => terrain.heightAt(p.x, p.z));
    let sm = hs;
    for (let pass = 0; pass < 2; pass++) sm = sm.map((_, i) => { let s = 0, m = 0; for (let k = -14; k <= 14; k++) { const v = sm[i + k]; if (v != null) { s += v; m++; } } return s / m; });
    pts.forEach((p, i) => { p.y = sm[i]; });
    roads.push(pts);
    stamp(pts, 10, (dd) => 1 - sstep(3.2, 10, dd), (x, z, p) => p.y, roadM);
    }
  }
  // the places themselves: flattened (the oasis sinks into a hollow round its pool)
  for (const p of pois) {
    p.y = terrain.heightAt(p.x, p.z);
    if (p.kind === 'oasis') p.y -= 1.5;
    const bl = p.kind === 'town' || p.kind === 'airport' ? 90 : 34;
    // a town keeps the lie of its hills, only smoothed out (the streets climb and fall with them)
    if (p.kind === 'town') { smoothArea(p.x, p.z, p.r + bl, p.r, 8, 3); continue; }
    stamp([p], p.r + bl, (dd) => 1 - sstep(p.r, p.r + bl, dd), (x, z, q, dd) => p.kind === 'oasis' ? p.y - 3 * (1 - sstep(0, 26, dd)) : p.y);
  }
  // ---- the wild in between: away from the roads, the places, the towns and the river valleys, the
  // land climbs into steep ridges and broken hills, so the way across is the roads (and a car off them
  // soon meets a slope it can't take). Each cell's distance to the nearest kept ground (two chamfer
  // passes over the grid), and the ridges rise over the first 20-70 m beyond it
  {
    const D = new Float32Array(GN * GN).fill(1e9), d1 = CELL, d2 = CELL * Math.SQRT2;
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const k = j * GN + i; if (roadM[k] > 0.05 || wadiM[k] > 0.15) D[k] = 0; }
    for (const p of pois) {
      const R = p.r + (p.kind === 'town' || p.kind === 'airport' ? 60 : 14);
      const i0 = Math.max(0, Math.floor((p.x - R + WORLD_HALF) / CELL)), i1 = Math.min(GN - 1, Math.ceil((p.x + R + WORLD_HALF) / CELL));
      const j0 = Math.max(0, Math.floor((p.z - R + WORLD_HALF) / CELL)), j1 = Math.min(GN - 1, Math.ceil((p.z + R + WORLD_HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(i * CELL - WORLD_HALF - p.x, j * CELL - WORLD_HALF - p.z) < R) D[j * GN + i] = 0;
    }
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const k = j * GN + i; let v = D[k];
      if (i > 0) v = Math.min(v, D[k - 1] + d1); if (j > 0) { v = Math.min(v, D[k - GN] + d1); if (i > 0) v = Math.min(v, D[k - GN - 1] + d2); if (i < GN - 1) v = Math.min(v, D[k - GN + 1] + d2); } D[k] = v; }
    for (let j = GN - 1; j >= 0; j--) for (let i = GN - 1; i >= 0; i--) { const k = j * GN + i; let v = D[k];
      if (i < GN - 1) v = Math.min(v, D[k + 1] + d1); if (j < GN - 1) { v = Math.min(v, D[k + GN] + d1); if (i < GN - 1) v = Math.min(v, D[k + GN + 1] + d2); if (i > 0) v = Math.min(v, D[k + GN - 1] + d2); } D[k] = v; }
    const A = (theme === 'desert' ? 26 : 38) * (T.wildK ?? 1);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i, w = sstep(20, 70, D[k]); if (w <= 0) continue;
      const x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF;
      const hills = Math.max(0, 0.55 + 0.6 * noise(x / 240 + 31, z / 240 - 7, 3));
      const ridge = 1 - Math.abs(noise(x / 150 - 13, z / 150 + 41, 3));
      // (where the mountains are: everywhere in the valleys; in ranges across the mixed land; only
      // here and there in open country, which otherwise just rolls)
      const reg = LY.mask ? sstep(LY.mask[0], LY.mask[1], noise(x / 650 + 7, z / 650 - 3, 2)) : 1;
      H[k] += A * w * reg * (0.55 * Math.pow(hills, 1.4) + 0.75 * ridge * ridge * ridge) + w * (1 + 2 * reg) * noise(x / 18, z / 18, 2)   // (and broken up close: rocks and gullies)
        + A * LY.roll * w * (1 - reg) * hills * 0.35;   // (the open ground's long, low swells)
    }
  }
  // the start: on a road, a little way out of the place nearest the middle
  const home = pois.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  let start = new THREE.Vector3(home.x, 0, home.z + home.r + 30), face = home;
  for (const pts of roads) {
    const i = pts.findIndex(q => Math.hypot(q.x - home.x, q.z - home.z) > home.r + 25 && Math.hypot(q.x - home.x, q.z - home.z) < home.r + 40);
    if (i >= 0) { start.set(pts[i].x, 0, pts[i].z); break; }
  }
  start.y = terrain.heightAt(start.x, start.z);

  // ---- materials
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
  const C = (fn, c) => { const t = fn().clone(); t.needsUpdate = true; return std({ map: t, color: c ?? 0xffffff }); };
  const mats = {
    plaster: { m: C(plasterTex), s: 3 }, plasterT: { m: C(plasterTex, 0xd8bc94), s: 3 }, plasterB: { m: C(plasterTex, 0xb8c8cc), s: 3 },
    adobe: { m: C(adobeTex, 0xe0ccaa), s: 3 }, concrete: { m: std({ map: concreteTexture(256, '#8c8a84', false, 3), color: 0xffffff }), s: 4 },
    tile: { m: C(tileTex), s: 1.6 }, wood: { m: C(plankTex), s: 2 }, darkwood: { m: std({ color: 0x4a3626 }), s: 1 },
    metal: { m: std({ map: corrugTex().clone(), roughness: 0.6, metalness: 0.35 }), s: 1.4 }, rust: { m: std({ color: 0x5e3a26, roughness: 0.95 }), s: 1 },
    sandbag: { m: C(sandbagTex), s: 1.0 }, hesco: { m: C(hescoTex), s: 1.4 }, rock: { m: std({ map: rockTex().clone(), flatShading: true }), s: 4, world: true },
    stone: { m: C(adobeTex, 0xc8b89a), s: 2, world: true },
    clothR: { m: std({ color: 0x8a2c24, roughness: 1, side: THREE.DoubleSide }), s: 1 }, clothB: { m: std({ color: 0x2c4a6a, roughness: 1, side: THREE.DoubleSide }), s: 1 },
    clothC: { m: std({ color: 0xcdbf9e, roughness: 1, side: THREE.DoubleSide }), s: 1 }, clothK: { m: std({ color: 0x4a3c30, roughness: 1, side: THREE.DoubleSide }), s: 1 },
    bark: { m: std({ map: barkTex().clone(), roughness: 1 }), s: 1 }, frond: { m: std({ color: 0x4f6c2c, roughness: 1, side: THREE.DoubleSide, flatShading: true }), s: 1 },
    paint: { m: std({ color: 0x8a8d90, roughness: 0.5, metalness: 0.3 }), s: 1 }, glass: { m: std({ color: 0x16191d, roughness: 0.15, metalness: 0.5 }), s: 1 }, winLit: { m: std({ color: 0x1c1d1e, roughness: 0.3, emissive: 0xffd48a, emissiveIntensity: 0 }), s: 1, shadow: false },
    dark: { m: std({ color: 0x151412, roughness: 0.9 }), s: 1 }, char: { m: std({ color: 0x1c1a18, roughness: 1 }), s: 1 },
    water: { m: new THREE.MeshStandardMaterial({ color: 0x3a6670, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.88 }), s: 1, shadow: false },
    reed: { m: std({ color: 0x6a7a3a, roughness: 1 }), s: 1, shadow: false },
    // the American places: clapboard siding, red brick, shingles, the barn's red boards, asphalt and paint
    sidingW: { m: C(sidingTex, 0xe8e6de), s: 2.4 }, sidingY: { m: C(sidingTex, 0xe0cf98), s: 2.4 }, sidingB: { m: C(sidingTex, 0x9ab0c0), s: 2.4 }, sidingG: { m: C(sidingTex, 0xa8b49a), s: 2.4 },
    woodR: { m: C(plankTex, 0x9a3a2a), s: 2 }, brick: { m: C(brickTex), s: 2.2 }, brickD: { m: C(brickTex, 0x9a8a80), s: 2.2 },
    shingle: { m: C(shingleTex), s: 2.5 }, shingleR: { m: C(shingleTex, 0xb86a5a), s: 2.5 },
    asphalt: { m: std({ map: concreteTexture(256, '#3a3a3c', false, 0), color: 0xffffff, roughness: 0.95 }), s: 6, shadow: false },
    walk: { m: std({ map: concreteTexture(256, '#9a9890', true, 2), color: 0xffffff }), s: 3 },
    lineY: { m: std({ color: 0xd8b030, roughness: 0.8 }), s: 1, shadow: false }, lineW: { m: std({ color: 0xe8e8e0, roughness: 0.8 }), s: 1, shadow: false },
    lawn: { m: std({ map: grassTex().clone(), color: 0xc8d8b0, roughness: 1 }), s: 3, shadow: false },
    steel: { m: std({ color: 0x8a8d90, roughness: 0.4, metalness: 0.6 }), s: 1 }, white: { m: std({ color: 0xe8e8e8, roughness: 0.5 }), s: 1 },
    leaf: { m: std({ color: 0x4a6a2a, roughness: 1, flatShading: true }), s: 1 },
    // traffic light lamps: the A set faces the east-west streets, the B set the north-south (lit by the game)
    ...Object.fromEntries(['A', 'B'].flatMap(a => [['R', 0xff2a1a], ['Y', 0xffb020], ['G', 0x30ff70]].map(([c, col]) => ['tl' + c + a, { m: std({ color: 0x1a1a1a, emissive: col, emissiveIntensity: 0.05, roughness: 0.4 }), s: 1, shadow: false }]))), sign: { m: std({ color: 0x2a5a8a, roughness: 0.6 }), s: 1 },
  };
  for (const k of ['sidingW', 'sidingY', 'sidingB', 'sidingG', 'woodR', 'brick', 'brickD', 'shingle', 'shingleR', 'asphalt', 'walk', 'lawn']) if (mats[k].m.map) mats[k].m.map.needsUpdate = true;
  const B = new Builder(boxes, group, mats);
  B.candles = theme === 'desert' || T.veg === 'jungle'; B.theme = theme;   // (no wiring out there: candles indoors)
  B.nav = []; B.panes = []; B.doors = []; B.clear = []; B.solid = []; B.tents = []; B.props = []; B.trees = []; B.wtrunks = [];
  // somewhere outdoor clutter can go: not in front of a door or a window (see house())
  // is a spot on (or within m of) a dirt road? the yards keep the road through them clear: it runs in through
  // a gap in the fence and across the open middle, the buildings and the clutter set either side of it
  const onRoad = (x, z, m = 6) => roads.some(rd => rd.some(q => Math.abs(q.x - x) < m && Math.abs(q.z - z) < m && Math.hypot(q.x - x, q.z - z) < m));
  const clearAt = (x0, z0, x1, z1) => !B.clear.some(r => x0 < r[2] && x1 > r[0] && z0 < r[3] && z1 > r[1]);
  const treeAt = (x0, z0, x1, z1) => clearAt(x0, z0, x1, z1) && !B.solid.some(r => x0 < r[2] && x1 > r[0] && z0 < r[3] && z1 > r[1]);   // (a tree: nor in a house)
  const posts = [];   // {x, y, z, poi}
  const loot = [], gasPois = [];   // (gasPois: the gas stations among the places, their pumps working)
  // a flat surface laid over the ground (a street, a sidewalk, a painted line), lift above it, on
  // the ground's own grid and triangles so it lies on it exactly
  // a stretch of town road kept clear of the scrub and trees strewn about the country (rect, or points and a reach)
  const markRoad = (x0, z0, x1, z1) => {
    for (let j = Math.max(0, Math.floor((z0 + WORLD_HALF) / CELL)); j <= Math.min(GN - 1, Math.ceil((z1 + WORLD_HALF) / CELL)); j++)
      for (let i = Math.max(0, Math.floor((x0 + WORLD_HALF) / CELL)); i <= Math.min(GN - 1, Math.ceil((x1 + WORLD_HALF) / CELL)); i++) roadM[j * GN + i] = Math.max(roadM[j * GN + i], 0.5);
  };
  // a strip of road along a winding line of points (half-width hw), laid on the ground
  // how far a road, a sidewalk, a lot laid over the ground stands above it, at each terrain sample
  // (blood on open ground is painted on a sheet that follows this surface, not the bare ground under it)
  // (kept a metre apart, in centimetres: finer than the terrain's samples, so a curb's edge stays sharp)
  const LN = Math.ceil(WORLD_HALF * 2) + 2, LIFT = new Uint8Array(LN * LN);
  const liftAt = (x, z, l) => { const i = Math.round(x + WORLD_HALF), j = Math.round(z + WORLD_HALF), c = Math.min(255, Math.round(l * 100)); if (i >= 0 && j >= 0 && i < LN && j < LN && LIFT[j * LN + i] < c) LIFT[j * LN + i] = c; };
  const ribbon = (B, key, pts, hw, lift = 0.06) => {
    const g = B.geo(key), sc = mats[key].s, V = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L; for (let s2 = -hw + 0.3; s2 <= hw - 0.29; s2 += 0.5) liftAt(pts[i].x + nx * s2, pts[i].z + nz * s2, lift); }
    let run = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      if (i) run += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      const side = (s2) => { const x = pts[i].x + nx * hw * s2, z = pts[i].z + nz * hw * s2, n = terrain.normalAt(x, z); return [x, terrain.heightAt(x, z) + lift, z, n.x, n.y, n.z, s2 * hw / sc, run / sc]; };
      V.push([side(-1), side(1)]);
    }
    for (let i = 0; i < V.length - 1; i++) {
      const [a, b] = V[i], [c, d] = V[i + 1];
      for (const q of [a, b, c, b, d, c]) { g.p.push(q[0], q[1], q[2]); g.n.push(q[3], q[4], q[5]); g.u.push(q[6], q[7]); }
    }
  };
  const drape = (B, key, x0, z0, x1, z1, lift = 0.04) => {
    const g = B.geo(key), sc = mats[key].s;
    for (let z = Math.ceil(z0 + WORLD_HALF - 0.2) - WORLD_HALF; z <= z1 + 0.2; z++) for (let x = Math.ceil(x0 + WORLD_HALF - 0.2) - WORLD_HALF; x <= x1 + 0.2; x++) liftAt(x, z, lift);
    const cut = (a, b) => { const o = [a]; for (let v = Math.floor((a + WORLD_HALF) / CELL + 1) * CELL - WORLD_HALF; v < b - 0.05; v += CELL) if (v > a + 0.05) o.push(v); o.push(b); return o; };
    const xs = cut(x0, x1), zs = cut(z0, z1);
    const V = zs.map(z => xs.map(x => { const n = terrain.normalAt(x, z); return [x, terrain.heightAt(x, z) + lift, z, n.x, n.y, n.z]; }));
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
      const a = V[j][i], b = V[j][i + 1], c = V[j + 1][i], d = V[j + 1][i + 1];
      for (const q of [a, c, b, b, c, d]) { g.p.push(q[0], q[1], q[2]); g.n.push(q[3], q[4], q[5]); g.u.push(q[0] / sc, q[2] / sc); }
    }
  };

  // a tree by a house: a palm where palms grow, a broadleaf or a pine elsewhere
  const palm = (x, z, y, k = 1) => theme === 'desert' || theme === 'jungle' ? palmTree(x, z, y, k) : leafTree(x, z, y, k);
  const leafTree = (x, z, y, k = 1) => {
    if (!treeAt(x - 1, z - 1, x + 1, z + 1)) return;
    const h = R(5, 8) * k;
    const gb = B.ghostW(x - 0.22, y, z - 0.22, x + 0.22, y + h * 0.6, z + 0.22, { mat: 'bark', resist: 300 });
    // (the trunk: one of the shared instanced trunks, so gunfire carves it like a tree of the woods)
    B.wtrunks.push({ box: gb, x, y: y - 0.05, z, k: 0.92 * k, th: h * 0.65, ry: R(0, 6) });
    if (theme === 'forest' && rng() < 0.6) for (let i = 0; i < 3; i++) B.addGeo(new THREE.ConeGeometry((2.2 - i * 0.55) * k, 2.6 * k, 8), 'leaf', x, y + h * 0.45 + i * 1.5 * k, z, R(0, 6));
    else for (let i = 0; i < 4; i++) B.addGeo(new THREE.IcosahedronGeometry(R(1.4, 2.2) * k, 0), 'leaf', x + R(-1, 1) * k, y + h * 0.7 + R(0, 1.6) * k, z + R(-1, 1) * k, R(0, 6));
  };
  // a palm: trunk leaning a little, a crown of fronds
  const palmTree = (x, z, y, k = 1) => {
    const lean = R(-0.15, 0.15), ry = R(0, 6);
    if (!treeAt(x - 1, z - 1, x + 1, z + 1)) return;
    const gb = B.ghostW(x - 0.25, y, z - 0.25, x + 0.25, y + 6 * k, z + 0.25, { mat: 'bark', resist: 300 });
    B.wtrunks.push({ box: gb, x, y, z, k, th: 7 * k, ry, lean });
    const top = new THREE.Vector3(0, 7 * k, 0).applyEuler(new THREE.Euler(lean, ry, 0, 'YXZ'));
    const fr = new THREE.BoxGeometry(0.5, 0.04, 2.6); fr.translate(0, 0, 1.3);
    for (let i = 0; i < 8; i++) B.addGeo(fr, 'frond', x + top.x, y + top.y, z + top.z, i * Math.PI / 4 + R(0, 0.3), k, k, k, 0.35 + R(0, 0.25));
  };
  // a car (or the burnt-out shell of one)
  // a car that's going nowhere: up on blocks, rusted out, or burnt (wrecks.js)
  const car = (x, z, y, along, burnt) => {
    const [bw, bd] = along ? [4.5, 1.9] : [1.9, 4.5];
    if (!clearAt(x - bw / 2, z - bd / 2, x + bw / 2, z + bd / 2) || onRoad(x, z, 5)) return;
    wreckCar(group, B, x, y, z, (along ? Math.PI / 2 : 0) + (rng() < 0.5 ? Math.PI : 0), burnt ? 'burnt' : rng() < 0.5 ? 'blocks' : 'rust', rng, Math.abs(terrain.heightAt(x, z) - y) < 0.6 ? (a, b) => terrain.heightAt(a, b) : null);
  };
  const sandbags = (x0, z0, x1, z1, y, h = 1.0) => clearAt(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)) && B.boxW(Math.min(x0, x1), y - 0.3, Math.min(z0, z1), Math.max(x0, x1), y + h, Math.max(z0, z1), 'sandbag', { deck: true }, 1);
  const crates = (x, z, y) => { if (onRoad(x, z, 3)) return; for (let i = 0, n = 1 + Math.floor(rng() * 3); i < n; i++) { const s = R(0.7, 1.1), ox = x + R(-0.8, 0.8), oz = z + R(-0.8, 0.8); if (clearAt(ox - s / 2, oz - s / 2, ox + s / 2, oz + s / 2)) B.boxW(ox - s / 2, y, oz - s / 2, ox + s / 2, y + s, oz + s / 2, 'wood', { deck: true }); } };
  // a guard tower: legs, a deck with a sandbag rim, a flight up to it
  const tower = (x, z, y, hgt = 4.5) => {
    for (const [a, b] of [[-1.4, -1.4], [1.3, -1.4], [-1.4, 1.3], [1.3, 1.3]]) B.boxW(x + a, y - 0.3, z + b, x + a + 0.12, y + hgt, z + b + 0.12, 'darkwood');
    B.boxW(x - 1.5, y + hgt - 0.2, z - 1.5, x + 1.5, y + hgt, z + 1.5, 'wood', { deck: true });
    sandbags(x - 1.5, z - 1.5, x + 1.5, z - 1.2, y + hgt, 0.9); sandbags(x - 1.5, z - 1.2, x - 1.2, z + 1.5, y + hgt, 0.9); sandbags(x + 1.2, z - 1.2, x + 1.5, z + 1.5, y + hgt, 0.9);
    B.addGeo(new THREE.BoxGeometry(3.4, 0.08, 3.4), 'metal', x, y + hgt + 2.3, z);   // a tin roof on posts
    for (const [a, b] of [[-1.5, -1.5], [1.4, -1.5]]) B.boxW(x + a, y + hgt, z + b, x + a + 0.08, y + hgt + 2.3, z + b + 0.08, 'darkwood');
    const n = Math.ceil(hgt / 0.3), rise = hgt / n, tr = 0.3;
    for (let s = 0; s < n - 1; s++) B.boxW(x - 0.6, y - 0.3, z + 1.5 + tr * (n - 2 - s), x + 0.6, y + rise * (s + 1), z + 1.5 + tr * (n - 1 - s), 'wood', { stair: true });
    curPosts.push({ x, y: y + hgt, z });
  };
  let curPosts = posts;

  // ---- build each place
  let townInfo = null, airInfo = null;
  for (const p of pois) {
    const { x: px, z: pz, y: py } = p;
    const here = []; p.posts = here; curPosts = here;
    const post = (o) => { here.push(o); };
    const rot = Math.floor(rng() * 4);
    B.frame(px, pz, rot);
    // every building in a place keeps off the dirt road through it: one that lands on the road shifts to the
    // nearest clear spot (clear of the others too), so the road runs in between the buildings
    const placed = [], dodges = p.kind !== 'gas' && p.kind !== 'checkpoint' && p.kind !== 'town' && p.kind !== 'airport';   // (a town or an airfield lays out its own streets: its buildings stay on their lots)
    const house = (B_, x, z, r, w, d, y, o) => {
      const m = Math.max(w, d) / 2 + 2.5, ok = (qx, qz) => !onRoad(qx, qz, m) && !placed.some(q => Math.hypot(q[0] - qx, q[1] - qz) < q[2] + m - 3);
      let at = [x, z];
      if (dodges && !ok(x, z)) { at = null; for (const k of [6, -6, 10, -10, 15, -15, 20, -20, 26, -26]) { for (const [ox, oz] of [[k, 0], [0, k], [k, k], [k, -k]]) if (!at && ok(x + ox, z + oz) && Math.hypot(x + ox - px, z + oz - pz) < (p.r || 40) + 10) at = [x + ox, z + oz]; if (at) break; } at = at || [x, z]; }
      placed.push([at[0], at[1], m]);
      return houseFn(B_, at[0], at[1], r, w, d, y, o);
    };
      const free = (lx, lz, m) => { const [x, z] = B.tx(lx, lz); return !onRoad(x, z, m); };
    const fence = (a0, b0, a1, b1, h, mat, hesco) => { const L = Math.max(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / 4)); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, la = a0 + (a1 - a0) * (b1 - b0 > a1 - a0 ? 0 : t0), lb = b0 + (b1 - b0) * (b1 - b0 > a1 - a0 ? t0 : 0), lc = b1 - b0 > a1 - a0 ? a1 : a0 + (a1 - a0) * t1, ld = b1 - b0 > a1 - a0 ? b0 + (b1 - b0) * t1 : b1; if (!free((la + lc) / 2, (lb + ld) / 2, 5)) continue; if (hesco) { const [x0, z0, x1, z1] = B.world(la, lb, lc, ld); B.boxW(x0, py - 0.3, z0, x1, py + h, z1, mat, { deck: true }, 1); } else B.box(la, py - 0.3, lb, lc, py + h, ld, mat, {}); } };
    const H = (lx, lz, r, w, d, o) => { const [hx, hz] = B.tx(lx, lz); house(B, hx, hz, r, w, d, py, o).posts.forEach(post); B.frame(px, pz, rot); };
    if (p.kind === 'village') {
      // houses round a square with a well, market stalls, palms, a car or two
      const rects = [[-11, -11, 11, 11]];
      for (let tries = 0, n = 0; tries < (p.big ? 320 : 200) && n < (p.big ? 22 : 13); tries++) {
        const w = Math.round(R(5.5, 10.5) * 2) / 2, d = Math.round(R(5.5, 9.5) * 2) / 2, a = R(0, Math.PI * 2), r = R(14, p.big ? 66 : 50);
        const hx = Math.cos(a) * r, hz = Math.sin(a) * r;
        // face the door (south in the house's frame) toward the square
        const face = ((Math.round(Math.atan2(-hx, -hz) / (Math.PI / 2)) % 4) + 4) % 4, ww = face % 2 ? d : w, dd = face % 2 ? w : d;
        const box = [hx - ww / 2 - 1.8, hz - dd / 2 - 1.8, hx + ww / 2 + 1.8, hz + dd / 2 + 1.8];
        if (rects.some(b => box[0] < b[2] + 1.5 && box[2] > b[0] - 1.5 && box[1] < b[3] + 1.5 && box[3] > b[1] - 1.5)) continue;
        rects.push(box); n++;
        const [wx, wz] = B.tx(hx, hz);
        const res = house(B, wx, wz, (rot + face) % 4, w, d, py, { floors: rng() < 0.3 ? 2 : 1, wall: T.walls[Math.floor(rng() * T.walls.length)], gable: theme !== 'desert' && theme !== 'jungle' && rng() < 0.7 });
        res.posts.forEach(post);
        B.frame(px, pz, rot);
      }
      const [wx, wz] = B.tx(0, 0);
      B.ghostW(wx - 0.9, py, wz - 0.9, wx + 0.9, py + 0.9, wz + 0.9);
      // a wall with some thickness: its outside, the inside facing in, the rim across the top, and a
      // dark floor down inside (not a lid at the top: you can look into it)
      B.addGeo(new THREE.CylinderGeometry(0.9, 0.95, 0.9, 16, 1, true), 'stone', wx, py + 0.45, wz);
      B.addGeo(insideOut(new THREE.CylinderGeometry(0.7, 0.7, 0.9, 16, 1, true)), 'stone', wx, py + 0.45, wz);
      B.addGeo(new THREE.RingGeometry(0.7, 0.9, 16, 1), 'stone', wx, py + 0.9, wz, 0, 1, 1, 1, -Math.PI / 2);
      B.addGeo(new THREE.CircleGeometry(0.71, 16), 'dark', wx, py + 0.03, wz, 0, 1, 1, 1, -Math.PI / 2);
      for (let i = 0; i < 3; i++) {   // market stalls: a counter under a cloth awning
        const a = i * 2.1 + R(0, 0.5), [sx, sz] = B.tx(Math.cos(a) * 7, Math.sin(a) * 7), along = rng() < 0.5;
        const [aw, ad] = along ? [2.4, 1.2] : [1.2, 2.4];
        if (!clearAt(sx - aw / 2 - 0.4, sz - ad / 2 - 0.4, sx + aw / 2 + 0.4, sz + ad / 2 + 0.4)) continue;
        B.boxW(sx - aw / 2, py, sz - ad / 2, sx + aw / 2, py + 0.9, sz + ad / 2, 'wood', { deck: true });
        for (const [a2, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) B.boxW(sx + a2 * (aw / 2 + 0.2) - 0.04, py, sz + b2 * (ad / 2 + 0.2) - 0.04, sx + a2 * (aw / 2 + 0.2) + 0.04, py + 2.3, sz + b2 * (ad / 2 + 0.2) + 0.04, 'darkwood');
        B.vboxW(sx - aw / 2 - 0.3, py + 2.3, sz - ad / 2 - 0.3, sx + aw / 2 + 0.3, py + 2.33, sz + ad / 2 + 0.3, ['clothR', 'clothB', 'clothC'][i], 0);
      }
      for (let i = 0; i < 6; i++) { const a = R(0, 6.3), r = R(9, 55), [x, z] = B.tx(Math.cos(a) * r, Math.sin(a) * r); if (!rects.some(b => { const [lx, lz] = [Math.cos(a) * r, Math.sin(a) * r]; return lx > b[0] - 1 && lx < b[2] + 1 && lz > b[1] - 1 && lz < b[3] + 1; })) palm(x, z, py, R(0.9, 1.2)); }
      for (let i = 0; i < 2; i++) { const [x, z] = B.tx(R(-9, 9), R(-9, 9) > 0 ? 9.5 : -9.5); car(x, z, py, rng() < 0.5, rng() < 0.4); }
      loot.push({ x: px, y: py, z: pz });
    } else if (p.kind === 'compound') {
      // a high wall round a yard with a gate; towers on two corners; a two-storey barracks, a store, hescos
      const W = 30, D = 24, t = 0.5, hh = 3.6, gate = 5;
      B.box(-W, py - 0.5, -D, W, py + hh, -D + t, 'concrete');
      B.box(-W, py - 0.5, -D + t, -W + t, py + hh, D - t, 'concrete');
      B.box(W - t, py - 0.5, -D + t, W, py + hh, D - t, 'concrete');
      B.box(-W, py - 0.5, D - t, -gate / 2, py + hh, D, 'concrete'); B.box(gate / 2, py - 0.5, D - t, W, py + hh, D, 'concrete');
      for (const [a, b] of [[-W + 2.2, -D + 2.2], [W - 2.2, -D + 2.2]]) { const [x, z] = B.tx(a, b); tower(x, z, py, 5.2); }
      const [bx, bz] = B.tx(-8, -10); house(B, bx, bz, rot, 16, 8, py, { floors: 2, wall: 'concrete', floorMat: 'concrete', trim: 'rust' }).posts.forEach(post); B.frame(px, pz, rot);
      const [sx, sz] = B.tx(14, -12); house(B, sx, sz, rot, 9, 7, py, { wall: 'plasterT' }).posts.forEach(post); B.frame(px, pz, rot);
      for (const [a, b, c, e] of [[-6, 8, 2, 9.4], [6, 4, 7.4, 12], [-20, 2, -12, 3.4]]) { const [x0, z0, x1, z1] = B.world(a, b, c, e); B.boxW(x0, py - 0.3, z0, x1, py + 1.4, z1, 'hesco', { deck: true }, 1); }
      for (let i = 0; i < 4; i++) { const [x, z] = B.tx(R(-24, 24), R(0, 18)); crates(x, z, py); }
      { const [x, z] = B.tx(18, 10); car(x, z, py, true, false); }
      loot.push({ ...xyz(B, 0, 0), y: py });
      p.gateOut = xyz(B, 0, D + 8);
    } else if (p.kind === 'oasis') {
      // a pool in the hollow, palms round it, reeds, tents and a mud hut
      const wy = py - 1.2;
      { const a = R(0, 6.3); house(B, px + Math.cos(a) * 33, pz + Math.sin(a) * 33, Math.floor(rng() * 4), 5.5, 5, terrain.heightAt(px + Math.cos(a) * 33, pz + Math.sin(a) * 33), { wall: 'adobe', roof: false }).posts.forEach(post); }
      B.addGeo(new THREE.CircleGeometry(19, 40), 'water', px, wy, pz, 0, 1, 1, 1, -Math.PI / 2);
      for (let i = 0; i < 18; i++) { const a = R(0, 6.3), r = R(20, 34); const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; palm(x, z, terrain.heightAt(x, z) - 0.1, R(0.85, 1.3)); }
      const reed = new THREE.ConeGeometry(0.05, 1, 4);
      for (let i = 0; i < 140; i++) { const a = R(0, 6.3), r = R(12, 17); const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r; B.addGeo(reed, 'reed', x, terrain.heightAt(x, z) + 0.45, z, R(0, 6), 1, R(0.7, 1.6), 1, R(-0.2, 0.2), R(-0.2, 0.2)); }
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(0, 0.6), x = px + Math.cos(a) * 30, z = pz + Math.sin(a) * 30; tent(B, x, z, terrain.heightAt(x, z), rng() * Math.PI); }
      loot.push({ x: px + 24, y: terrain.heightAt(px + 24, pz), z: pz });
    } else if (p.kind === 'gas') {
      // a canopy over the pumps, the shop behind, a sign on a pole
      for (const [a, b] of [[-6, -3.5], [6, -3.5], [-6, 3.5], [6, 3.5]]) B.box(a - 0.2, py, b - 0.2, a + 0.2, py + 4.6, b + 0.2, 'concrete');
      B.box(-8, py + 4.6, -5, 8, py + 5.2, 5, 'paint', { deck: true }, 0);
      const pumps = [];   // (they work: see Hub, the pump)
      for (const a of [-3, 3]) { B.box(a - 1.6, py, -0.5, a + 1.6, py + 0.18, 0.5, 'concrete', { deck: true }); for (const b of [-0.9, 0.9]) { B.box(a + b - 0.3, py + 0.18, -0.25, a + b + 0.3, py + 1.5, 0.25, 'paint'); const [x, z] = B.tx(a + b, 0); pumps.push({ x, z, y: py }); } }
      gasPois.push({ x: px, z: pz, y: py, pumps, name: 'GAS STATION' });
      const [hx, hz] = B.tx(0, -13); house(B, hx, hz, rot, 11, 7, py, { wall: 'plasterB', floorMat: 'concrete' }).posts.forEach(post); B.frame(px, pz, rot);
      const [sx, sz] = B.tx(10, 6); B.boxW(sx - 0.15, py, sz - 0.15, sx + 0.15, py + 7, sz + 0.15, 'metal'); B.vboxW(sx - 1.4, py + 6, sz - 0.1, sx + 1.4, py + 7.6, sz + 0.1, 'clothR', 0);
      { const [x, z] = B.tx(-11, 4); car(x, z, py, rot % 2 === 0, true); }
      loot.push({ ...xyz(B, 0, -9), y: py });
    } else if (p.kind === 'outpost') {
      // a lattice radio mast, a concrete bunker with slits, a ring of sandbags
      // four legs leaning in from a 2.4 m square at the foot to half a metre at the top, every bay
      // braced round with rungs and a zigzag of diagonals that meet the legs
      const mh = 26, wAt = (y) => 1.2 - (1.2 - 0.25) * y / mh, _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
      const pt = (v, sx, sz, y) => { const w = wAt(y), [x, z] = B.tx(sx * w, sz * w); return v.set(x, py + y, z); };
      const rod = (a, b, r) => { const d = _b.copy(b).sub(a), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, 5);
        g.applyQuaternion(_q.setFromUnitVectors(_up, d.normalize())); B.addGeo(g, 'rust', (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); g.dispose(); };
      const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], A = new THREE.Vector3(), Bv = new THREE.Vector3();
      for (const [sx, sz] of C) {
        rod(pt(A, sx, sz, 0), pt(Bv, sx, sz, mh), 0.065);
        const [x, z] = B.tx(sx * 1.2, sz * 1.2); B.ghostW(x - 0.12, py, z - 0.12, x + 0.12, py + 3, z + 0.12);
      }
      const bay = 2.6;
      for (let yy = 0.4, k = 0; yy < mh - 0.5; yy += bay, k++) {
        const y1 = Math.min(mh, yy + bay);
        for (let i = 0; i < 4; i++) {
          const [s0x, s0z] = C[i], [s1x, s1z] = C[(i + 1) % 4];
          rod(pt(A, s0x, s0z, yy), pt(Bv, s1x, s1z, yy), 0.03);                                   // the rung
          if (k % 2) rod(pt(A, s0x, s0z, yy), pt(Bv, s1x, s1z, y1), 0.022); else rod(pt(A, s1x, s1z, yy), pt(Bv, s0x, s0z, y1), 0.022);   // the diagonal
        }
      }
      rod(_a.set(px, py + mh - 0.3, pz), _b.set(px, py + mh + 2.2, pz).clone(), 0.04);   // the aerial on top
      B.addGeo(new THREE.SphereGeometry(0.22, 6, 4), 'clothR', px, py + mh + 2.3, pz);
      const [bx, bz] = B.tx(-9, 2); house(B, bx, bz, rot, 6.5, 5.5, py, { wall: 'concrete', floorMat: 'concrete', trim: 'rust' }).posts.forEach(post); B.frame(px, pz, rot);
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, b2 = a + 0.45, r = 15; const [x0, z0] = B.tx(Math.cos(a) * r, Math.sin(a) * r), [x1, z1] = B.tx(Math.cos(b2) * r, Math.sin(b2) * r); if (i !== 3) sandbags(Math.min(x0, x1) - 0.3, Math.min(z0, z1) - 0.3, Math.max(x0, x1) + 0.3, Math.max(z0, z1) + 0.3, py, 1.0); }
      { const [x, z] = B.tx(7, -6); tower(x, z, py, 4); }
      loot.push({ ...xyz(B, 3, 4), y: py });
    } else if (p.kind === 'crash') {
      // a transport plane come down in two pieces, a wing torn off, wreckage strewn about, scorched ground
      // (laid square to the map so the walk-in hull's colliders match what's drawn)
      const rr = 2.0, a = rng() < 0.5 ? 0 : Math.PI / 2; p.hull = a;
      const ca = Math.cos(a), sa = Math.sin(a);
      // a box given along the hull (s) and across it (l)
      const hb = (cx, cz, s0, s1, l0, l1, y0, y1, key, flags) => {
        const xa = cx + ca * s0 - sa * l0, za = cz + sa * s0 + ca * l0, xb = cx + ca * s1 - sa * l1, zb = cz + sa * s1 + ca * l1;
        const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), z0 = Math.min(za, zb), z1 = Math.max(za, zb);
        return key ? B.boxW(x0, y0, z0, x1, y1, z1, key, flags) : B.ghostW(x0, y0, z0, x1, y1, z1, flags);
      };
      // the same mesh turned inside out (the hull's inner skin)
      const inside = (geo) => {
        const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
        for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; const q = N[i + 3 + k]; N[i + 3 + k] = N[i + 6 + k]; N[i + 6 + k] = q; }
        for (let i = 0; i < U.length; i += 6) for (let k = 0; k < 2; k++) { const t = U[i + 2 + k]; U[i + 2 + k] = U[i + 4 + k]; U[i + 4 + k] = t; }
        for (let i = 0; i < N.length; i++) N[i] = -N[i];
        return g;
      };
      let lootAt = null;
      for (const [o, L, end] of [[-7, 13, -1], [9, 9, 1]]) {
        const cx = px + ca * o, cz = pz + sa * o, g = terrain.heightAt(cx, cz), y = g + rr - 0.6, yf = y - rr + 0.75;
        const rot = -a + Math.PI / 2, roll = o > 0 ? 0.08 : -0.05;
        B.addGeo(new THREE.CylinderGeometry(rr, rr, L, 16, 1, true), 'paint', cx, y, cz, rot, 1, 1, 1, Math.PI / 2, roll);
        B.addGeo(inside(new THREE.CylinderGeometry(rr - 0.07, rr - 0.07, L, 16, 1, true)), 'rust', cx, y, cz, rot, 1, 1, 1, Math.PI / 2, roll);
        // the closed end: the nose cone on the front piece, the tail cone on the back one
        const ce = end * (L / 2 + (end > 0 ? 1.3 : 1.6)), ex = cx + ca * ce, ez = cz + sa * ce;
        B.addGeo(end > 0 ? new THREE.CylinderGeometry(0.5, rr, 2.6, 16) : new THREE.CylinderGeometry(rr, 0.45, 3.2, 16), 'paint', ex, y + (end > 0 ? 0 : 0.5), ez, rot, 1, 1, 1, Math.PI / 2);
        hb(cx, cz, end * L / 2 - (end < 0 ? 0.1 : 0), end * (L / 2 + 0.25), -rr, rr, g - 0.5, y + rr);   // the bulkhead shutting it
        hb(cx, cz, end * (L / 2 + 0.25), end * (L / 2 + 2.6), -1.2, 1.2, g - 0.5, y + 1.0);
        // the deck inside, the curved sides (in three steps), and the roof
        hb(cx, cz, -L / 2, L / 2, -1.5, 1.5, g - 1, yf, 'rust', { deck: true });
        for (const sd of [-1, 1]) {
          hb(cx, cz, -L / 2, L / 2, sd * 1.42, sd * 1.95, g - 1, y - 0.7);
          hb(cx, cz, -L / 2, L / 2, sd * 1.72, sd * 2.02, y - 0.7, y + 1.0);
          hb(cx, cz, -L / 2, L / 2, sd * 1.25, sd * 1.75, y + 1.0, y + 1.6);
        }
        hb(cx, cz, -L / 2, L / 2, -1.3, 1.3, y + 1.6, y + rr);
        if (end < 0) lootAt = { x: cx + ca * -2, y: yf, z: cz + sa * -2 };
      }
      { const cx = px - ca * 15.3, cz = pz - sa * 15.3, y = terrain.heightAt(cx, cz) + rr - 0.6; B.addGeo(new THREE.BoxGeometry(0.3, 4, 3.4), 'paint', cx, y + 2.9, cz, -a, 1, 1, 1, 0.12); B.ghostW(cx - 0.4, y + 1, cz - 0.4, cx + 0.4, y + 4.6, cz + 0.4); }
      // the torn-off wing, flat on the sand across the hull's line
      { const wx = px - sa * 9.5, wz = pz + ca * 9.5, y = terrain.heightAt(wx, wz); hb(wx, wz, -1.6, 1.6, -6, 6, y - 0.2, y + 0.3, 'paint', { deck: true }); }
      for (let i = 0; i < 26; i++) { const x = px + R(-24, 24), z = pz + R(-24, 24), s = R(0.3, 1.4), y = terrain.heightAt(x, z); B.addGeo(new THREE.BoxGeometry(s, s * R(0.1, 0.5), s * R(0.4, 1.2)), rng() < 0.5 ? 'paint' : 'char', x, y + 0.1, z, R(0, 6), 1, 1, 1, R(-0.4, 0.4), R(-0.4, 0.4)); }
      p.scorch = true;
      loot.push(lootAt);
    } else if (p.kind === 'ruins') {
      // old stone: the outlines of rooms with walls broken off at every height, columns (some down), rubble
      for (let i = 0; i < 7; i++) {
        const cx = R(-28, 28), cz = R(-28, 28), w = R(5, 10), d = R(5, 9);
        for (const [x0, z0, x1, z1] of [[cx - w / 2, cz - d / 2, cx + w / 2, cz - d / 2 + 0.6], [cx - w / 2, cz + d / 2 - 0.6, cx + w / 2, cz + d / 2], [cx - w / 2, cz - d / 2, cx - w / 2 + 0.6, cz + d / 2], [cx + w / 2 - 0.6, cz - d / 2, cx + w / 2, cz + d / 2]]) {
          // in pieces: lengths of wall at random heights, gaps between
          const along = x1 - x0 > z1 - z0, L = along ? x1 - x0 : z1 - z0;
          for (let s = 0; s < L;) {
            const l = Math.min(L - s, R(0.8, 3.5)), h = rng() < 0.25 ? 0 : R(0.5, 3.8);
            if (h > 0) along ? B.box(x0 + s, py - 0.3, z0, x0 + s + l, py + h, z1, 'stone', { deck: h < 1.5 }) : B.box(x0, py - 0.3, z0 + s, x1, py + h, z0 + s + l, 'stone', { deck: h < 1.5 });
            s += l + (rng() < 0.4 ? R(0.9, 2) : 0);
          }
        }
      }
      for (let i = 0; i < 10; i++) {
        const [x, z] = B.tx(R(-12, 12) + (i % 2 ? -6 : 6), -18 + i * 3.6);
        if (rng() < 0.7) {
          // a standing column: shot, it's carved like a tree trunk up to head height (see Fixtures.buildTrees), one piece above
          const h = R(1.5, 5.5), CH = Math.min(h, 2.6), rAt = (y) => 0.45 - 0.05 * y / h;
          const gb = B.ghostW(x - 0.4, py, z - 0.4, x + 0.4, py + h, z + 0.4, { mat: 'stone' });
          if (h > CH + 0.01) B.addGeo(new THREE.CylinderGeometry(0.4, rAt(CH), h - CH, 10), 'stone', x, py + CH + (h - CH) / 2, z);
          B.trees.push({ x, z, y0: py, h: CH, r0: 0.45, r1: rAt(CH), box: gb, stone: true });
        }
        else { B.addGeo(new THREE.CylinderGeometry(0.4, 0.4, 4, 10), 'stone', x, py + 0.4, z, R(0, 6), 1, 1, 1, Math.PI / 2); B.ghostW(x - 1.4, py, z - 1.4, x + 1.4, py + 0.8, z + 1.4); }
      }
      for (let i = 0; i < 30; i++) { const [x, z] = B.tx(R(-35, 35), R(-35, 35)), s = R(0.3, 0.9); B.addGeo(rockGeo(s, s * 0.6, s), 'stone', x, py + s * 0.25, z, R(0, 6)); }
      loot.push({ ...xyz(B, 0, 0), y: py });
    } else if (p.kind === 'camp') {
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + R(0, 0.5), [x, z] = B.tx(Math.cos(a) * 10, Math.sin(a) * 10); tent(B, x, z, py, a + Math.PI / 2); }
      B.addGeo(new THREE.TorusGeometry(0.6, 0.15, 5, 10), 'stone', px, py + 0.1, pz, 0, 1, 1, 1, Math.PI / 2);
      B.addGeo(new THREE.CircleGeometry(0.55, 10), 'char', px, py + 0.03, pz, 0, 1, 1, 1, -Math.PI / 2);
      for (let i = 0; i < 3; i++) { const [x, z] = B.tx(R(-6, 6), R(-6, 6)); crates(x, z, py); }
      { const [x, z] = B.tx(14, 3); car(x, z, py, rng() < 0.5, false); }
      loot.push({ x: px + 2, y: py, z: pz });
    } else if (p.kind === 'junkyard') {
      // a tin fence round a yard of dead cars, stacks of tyres, a shack with the owner's stash
      for (const [a0, b0, a1, b1] of [[-26, -18, 26, -17.8], [-26, 17.8, 26, 18], [-26, -18, -25.8, 18], [25.8, -18, 26, -4], [25.8, 4, 26, 18]]) fence(a0, b0, a1, b1, 2.4, rng() < 0.5 ? 'rust' : 'metal');
      for (let i = 0; i < 9; i++) { const [x, z] = B.tx(R(-21, 21), R(-13, 13)); if (clearAt(x - 3, z - 3, x + 3, z + 3)) car(x, z, py, rng() < 0.5, true); }
      for (let i = 0; i < 5; i++) { const [x, z] = B.tx(R(-22, 22), R(-14, 14)), n = 2 + Math.floor(rng() * 4); for (let k = 0; k < n; k++) B.addGeo(new THREE.TorusGeometry(0.42, 0.17, 6, 12), 'dark', x + R(-0.05, 0.05), py + 0.17 + k * 0.32, z + R(-0.05, 0.05), 0, 1, 1, 1, Math.PI / 2); }
      const [hx, hz] = B.tx(-19, -11); house(B, hx, hz, rot, 6, 5, py, { wall: 'rust', floorMat: 'concrete' }).posts.forEach(post); B.frame(px, pz, rot);
      for (let i = 0; i < 3; i++) { const [x, z] = B.tx(R(-18, -10), R(-6, 4)); crates(x, z, py); }
      loot.push({ ...xyz(B, -19, -11), y: py }); loot.push({ ...xyz(B, 12, 8), y: py });
    } else if (p.kind === 'tower') {
      // a lattice radio mast, a red lamp at the top, guy lines, and the hut at its foot
      const H = R(28, 40);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = B.tx(a * 1.1, b * 1.1); B.boxW(x - 0.08, py - 0.3, z - 0.08, x + 0.08, py + H, z + 0.08, 'steel', {}, 0); }
      for (let y = 2; y < H; y += 2.5) { B.vbox(-1.1, py + y, -1.12, 1.1, py + y + 0.06, -1.08, 'steel', 0); B.vbox(-1.1, py + y, 1.08, 1.1, py + y + 0.06, 1.12, 'steel', 0); B.vbox(-1.12, py + y, -1.1, -1.08, py + y + 0.06, 1.1, 'steel', 0); B.vbox(1.08, py + y, -1.1, 1.12, py + y + 0.06, 1.1, 'steel', 0); }
      { const [x, z] = B.tx(0, 0); B.vboxW(x - 0.2, py + H, z - 0.2, x + 0.2, py + H + 0.4, z + 0.2, 'tlR' in mats ? 'tlR' : 'steel'); B.lights.push({ x, y: py + H + 0.2, z, c: 0xff3020, r: 10 }); B.vboxW(x - 0.6, py + H * 0.7, z - 1.2, x + 0.6, py + H * 0.7 + 1.4, z - 1.15, 'white'); }
      const [hx, hz] = B.tx(7, 5); house(B, hx, hz, rot, 6, 4.5, py, { wall: 'concrete', floorMat: 'concrete' }).posts.forEach(post); B.frame(px, pz, rot);
      { const [x0, z0, x1, z1] = B.world(-12, -12, 12, 12); B.ghostW(x0, py, z0, x1, py + 0.01, z1); }
      for (let i = 0; i < 2; i++) { const [x, z] = B.tx(R(3, 11), R(-2, 2)); crates(x, z, py); }
      loot.push({ ...xyz(B, 7, 5), y: py });
    } else if (p.kind === 'bunker') {
      // a squat concrete bunker dug into the ground, sandbags and hesco round it, a firing slit
      const [hx, hz] = B.tx(0, 0); house(B, hx, hz, rot, 11, 8, py - 1.2, { wall: 'concrete', floorMat: 'concrete' }).posts.forEach(post); B.frame(px, pz, rot);
      B.box(-6.2, py - 0.3, -4.8, 6.2, py + 0.6, -4.2, 'concrete', { deck: true }); B.box(-6.2, py + 1.95, -4.6, 6.2, py + 2.5, 4.6, 'concrete', { deck: true });
      { const [x0, z0, x1, z1] = B.world(-10, 7, 10, 7.4); sandbags(x0, z0, x1, z1, py, 1.1); }
      for (const [a, b, c, e] of [[-14, -10, -12, 10], [12, -10, 14, 10]]) { const [x0, z0, x1, z1] = B.world(a, b, c, e); B.boxW(x0, py - 0.3, z0, x1, py + 2.2, z1, 'hesco', { deck: true }, 1); }
      for (let i = 0; i < 3; i++) { const [x, z] = B.tx(R(-4, 4), R(-2, 2)); crates(x, z, py - 1.2); }
      loot.push({ ...xyz(B, 2, 0), y: py - 1.2 }); loot.push({ ...xyz(B, -3, 1), y: py - 1.2 });
    } else if (p.kind === 'graveyard') {
      // rows of headstones inside a low stone wall, a few trees, a little chapel at the end
      for (const [a0, b0, a1, b1] of [[-22, -16, 22, -15.4], [-22, 15.4, 22, 16], [-22, -16, -21.4, 16], [21.4, -16, 22, -3], [21.4, 3, 22, 16]]) fence(a0, b0, a1, b1, 0.9, 'stone');
      for (let a = -17; a <= 8; a += 2.6) for (let b = -12; b <= 12; b += 3) { if (rng() < 0.15) continue; const tall = rng() < 0.2; B.vbox(a - 0.35, py - 0.1, b - 0.08, a + 0.35, py + (tall ? 1.4 : 0.85), b + 0.08, rng() < 0.7 ? 'stone' : 'concrete', 0); if (tall) B.vbox(a - 0.3, py + 0.95, b - 0.09, a + 0.3, py + 1.08, b + 0.09, 'stone', 0); }
      const [hx, hz] = B.tx(16, 0); house(B, hx, hz, (rot + 1) % 4, 6, 9, py, { wall: theme === 'desert' ? 'plaster' : 'stone', gable: theme !== 'desert', floorMat: 'wood' }).posts.forEach(post); B.frame(px, pz, rot);
      for (let i = 0; i < 5; i++) { const [x, z] = B.tx(R(-20, 10), rng() < 0.5 ? -14 : 14); palm(x, z, py, R(0.9, 1.3)); }
      loot.push({ ...xyz(B, 16, 0), y: py });
    } else if (p.kind === 'watertower') {
      // a water tank up on four legs, a ladder, the pump house under it
      const H = R(12, 16);
      for (const [a, b] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) { const [x, z] = B.tx(a, b); B.boxW(x - 0.14, py - 0.3, z - 0.14, x + 0.14, py + H, z + 0.14, 'steel', {}, 0); }
      { const [x, z] = B.tx(0, 0); B.ghostW(x - 3.4, py + H, z - 3.4, x + 3.4, py + H + 5, z + 3.4, { mat: 'metal' }); B.addGeo(new THREE.CylinderGeometry(3.4, 3.4, 5, 20), rng() < 0.5 ? 'rust' : 'white', x, py + H + 2.5, z); B.addGeo(new THREE.ConeGeometry(3.6, 1.6, 20), 'steel', x, py + H + 5.8, z); B.boxW(x - 3.8, py + H - 0.1, z - 3.8, x + 3.8, py + H + 0.05, z + 3.8, 'steel', { deck: true }); }
      for (let y = 0.4; y < H; y += 0.35) B.vbox(2.15, py + y, -0.25, 2.2, py + y + 0.04, 0.25, 'steel', 0);
      const [hx, hz] = B.tx(-7, 4); house(B, hx, hz, rot, 5, 4, py, { wall: 'concrete', floorMat: 'concrete' }).posts.forEach(post); B.frame(px, pz, rot);
      loot.push({ ...xyz(B, -7, 4), y: py });
    } else if (p.kind === 'quarry') {
      // a stone quarry: heaps of rubble, cut blocks stacked in rows, the site office, a dump truck left by the heaps
      for (let i = 0; i < 7; i++) { const [x, z] = B.tx(R(-26, 10), R(-20, 20)), s = R(2.5, 5); if (onRoad(x, z, s + 4)) continue; B.addGeo(rockGeo(s, s * 0.55, s * 1.2), 'stone', x, py + s * 0.2, z, R(0, 6)); B.ghostW(x - s * 0.7, py, z - s * 0.7, x + s * 0.7, py + s * 0.45, z + s * 0.7, { mat: 'stone' }); }
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const [x, z] = B.tx(12 + k * 2.4, -10 + r * 3.2), h = 1.2 * (1 + Math.floor(rng() * 2)); if (onRoad(x, z, 4)) continue; B.boxW(x - 1, py - 0.2, z - 0.6, x + 1, py + h, z + 0.6, 'stone', { deck: true }, 1); }
      H(18, 12, rot, 7, 4.5, { wall: 'metal', floorMat: 'concrete' });
      { const [x, z] = B.tx(-4, 14); if (clearAt(x - 3, z - 3, x + 3, z + 3) && !onRoad(x, z, 5)) car(x, z, py, true, rng() < 0.4); }
      for (let i = 0; i < 2; i++) { const [x, z] = B.tx(R(14, 22), R(4, 8)); if (!onRoad(x, z, 3)) crates(x, z, py); }
      loot.push({ ...xyz(B, 18, 12), y: py });
    } else if (p.kind === 'sawmill') {
      // a sawmill: the long open mill shed, log piles, stacked planks, the foreman's cabin
      H(0, -6, rot, 16, 9, { wall: 'woodR', gable: true, floorMat: 'wood' });
      for (let i = 0; i < 4; i++) { const [x, z] = B.tx(-20 + i * 5, 10); if (onRoad(x, z, 5)) continue; for (let k = 0; k < 6; k++) { const row = k < 3 ? 0 : k < 5 ? 1 : 2, col = k < 3 ? k : k < 5 ? k - 3 : 0; B.addGeo(new THREE.CylinderGeometry(0.4, 0.42, 6, 9), 'bark' in mats ? 'bark' : 'wood', x + (col - (row === 0 ? 1 : row === 1 ? 0.5 : 0)) * 0.84, py + 0.42 + row * 0.72, z, 0, 1, 1, 1, Math.PI / 2); } B.ghostW(x - 1.3, py, z - 3, x + 1.3, py + 2.1, z + 3, { mat: 'wood' }); }
      for (let i = 0; i < 3; i++) { const [x, z] = B.tx(14 + i * 3, 8); if (onRoad(x, z, 4)) continue; B.boxW(x - 1.1, py - 0.2, z - 2.2, x + 1.1, py + R(0.8, 1.8), z + 2.2, 'wood', { deck: true }, 1); }
      H(18, -10, rot, 6, 5, { wall: 'wood', gable: true });
      { const [x, z] = B.tx(-14, 18); if (clearAt(x - 3, z - 3, x + 3, z + 3) && !onRoad(x, z, 5)) car(x, z, py, true, false); }
      loot.push({ ...xyz(B, 18, -10), y: py }); loot.push({ ...xyz(B, 0, -6), y: py });
    } else if (p.kind === 'trailerpark') {
      // a trailer park: tin trailers in two rows, cars nosed in, junk between
      const walls = ['metal', 'white', 'sidingW', 'sidingY', 'rust'].filter(k => k in mats);
      for (let i = 0; i < 8; i++) H(-21 + (i % 4) * 12, i < 4 ? -9 : 9, (rot + 1) % 4, 4, 9, { wall: walls[Math.floor(rng() * walls.length)] || 'metal', floorMat: 'wood' });
      for (let i = 0; i < 4; i++) { const [x, z] = B.tx(R(-22, 22), R(-2, 2)); if (clearAt(x - 3, z - 3, x + 3, z + 3) && !onRoad(x, z, 5)) car(x, z, py, rng() < 0.5, rng() < 0.3); }
      for (let i = 0; i < 3; i++) { const [x, z] = B.tx(R(-20, 20), R(-3, 3)); if (!onRoad(x, z, 3)) crates(x, z, py); }
      loot.push({ ...xyz(B, -21, -9), y: py }); loot.push({ ...xyz(B, 15, 9), y: py });
    } else if (p.kind === 'market') {
      // an open-air market: rows of stalls under cloth, crates and sacks, a well in the middle
      const cloth = ['clothR', 'cloth', 'clothB', 'clothG'].filter(k => k in mats);
      for (let r = -1; r <= 1; r += 2) for (let i = 0; i < 5; i++) {
        const lx = -16 + i * 8, lz = r * 8, [x, z] = B.tx(lx, lz);
        if (onRoad(x, z, 5)) continue;
        for (const [a, b] of [[-1.6, -1.4], [1.6, -1.4], [1.6, 1.4], [-1.6, 1.4]]) { const [qx, qz] = B.tx(lx + a, lz + b); B.vboxW(qx - 0.06, py, qz - 0.06, qx + 0.06, py + 2.3, qz + 0.06, 'wood', 0); }
        { const [x0, z0, x1, z1] = B.world(lx - 1.8, lz - 1.6, lx + 1.8, lz + 1.6); B.vboxW(x0, py + 2.3, z0, x1, py + 2.36, z1, cloth[Math.floor(rng() * cloth.length)] || 'wood', 0); }
        { const [x0, z0, x1, z1] = B.world(lx - 1.4, lz - 0.5, lx + 1.4, lz + 0.5); B.boxW(x0, py - 0.2, z0, x1, py + 0.9, z1, 'wood', { deck: true }, 1); }
        if (rng() < 0.5 && !onRoad(x, z, 4)) crates(x + R(-1, 1), z + R(-1, 1), py);
      }
      { const [x, z] = B.tx(0, 0); if (!onRoad(x, z, 4)) B.addGeo(new THREE.CylinderGeometry(1.2, 1.2, 0.9, 14), 'stone', x, py + 0.45, z); if (!onRoad(x, z, 4)) B.ghostW(x - 1.2, py, z - 1.2, x + 1.2, py + 0.9, z + 1.2, { mat: 'stone' }); }
      loot.push({ ...xyz(B, -8, 8), y: py }); loot.push({ ...xyz(B, 8, -8), y: py });
    } else if (p.kind === 'warehouse') {
      // a pair of big tin warehouses behind a fence, a loading yard of crates and a truck at the dock
      H(-10, -4, rot, 16, 12, { wall: 'metal', floorMat: 'concrete' });
      H(12, -4, rot, 12, 12, { wall: 'rust', floorMat: 'concrete' });
      for (const [a0, b0, a1, b1] of [[-26, 14, 26, 14.2], [-26, -16, 26, -15.8], [-26, -16, -25.8, 14], [25.8, -16, 26, 14]]) fence(a0, b0, a1, b1, 2.4, 'metal');
      for (let i = 0; i < 6; i++) { const [x, z] = B.tx(R(-18, 18), R(5, 11)); if (!onRoad(x, z, 3)) crates(x, z, py); }
      { const [x, z] = B.tx(2, 9); if (clearAt(x - 3, z - 3, x + 3, z + 3) && !onRoad(x, z, 5)) car(x, z, py, true, false); }
      loot.push({ ...xyz(B, -10, -4), y: py }); loot.push({ ...xyz(B, 12, -4), y: py }); loot.push({ ...xyz(B, -8, 8), y: py });
    } else if (p.kind === 'base') {
      // a militia base: a hesco ring, a gap for the gate, tents, a sandbagged gun pit, the command hut
      for (const [a, b, c, e] of [[-24, -20, 24, -18.6], [-24, 18.6, 24, 20], [-24, -20, -22.6, 20], [22.6, -20, 24, 20]]) fence(a, b, c, e, 2.2, 'hesco', true);
      for (let i = 0; i < 4; i++) { const [x, z] = B.tx(-14 + i * 9, -11); if (onRoad(x, z, 5)) continue; tent(B, x, z, py, rot * Math.PI / 2); }
      if (free(0, 1, 6)) { const [x0, z0, x1, z1] = B.world(-4, -2, 4, 4); sandbags(x0, z0, x1, z0 + 0.4, py, 1.1); sandbags(x0, z0, x0 + 0.4, z1, py, 1.1); sandbags(x1 - 0.4, z0, x1, z1, py, 1.1); }
      H(14, 10, rot, 8, 6, { wall: 'concrete', floorMat: 'concrete' });
      for (let i = 0; i < 4; i++) { const [x, z] = B.tx(R(-18, 6), R(6, 14)); if (!onRoad(x, z, 3)) crates(x, z, py); }
      { const [x, z] = B.tx(-14, 10); if (clearAt(x - 3, z - 3, x + 3, z + 3) && !onRoad(x, z, 5)) car(x, z, py, true, false); }
      loot.push({ ...xyz(B, 14, 10), y: py }); loot.push({ ...xyz(B, 0, 1), y: py });
    } else if (p.kind === 'motel') {
      // a roadside motel: a row of rooms under one roof, the office at the end, a sign on a pole, the lot
      const wall = theme === 'desert' ? 'adobe' : theme === 'jungle' ? 'plasterT' : ['sidingY', 'sidingW', 'brick', 'plasterB'][Math.floor(rng() * 4)];
      for (let i = 0; i < 5; i++) { const [hx, hz] = B.tx(-14 + i * 6.4, -8); house(B, hx, hz, rot, 6.2, 7, py, { wall, floorMat: 'tile', trim: 'white' }).posts.forEach(post); B.frame(px, pz, rot); }
      { const [hx, hz] = B.tx(20, -6); house(B, hx, hz, rot, 7, 9, py, { wall, floorMat: 'tile', trim: 'white' }).posts.forEach(post); B.frame(px, pz, rot); }
      B.box(-17.4, py - 0.3, -4.6, 17.4, py + 0.1, -3.2, 'concrete', { deck: true });   // the walk along the doors
      { const [x, z] = B.tx(24, 8); B.boxW(x - 0.12, py - 0.3, z - 0.12, x + 0.12, py + 7, z + 0.12, 'steel', {}, 0); B.vboxW(x - 2.2, py + 5.2, z - 0.15, x + 2.2, py + 7.2, z + 0.15, 'sign'); B.lights.push({ x, y: py + 6, z: z + 0.6, c: 0xff6a4a, r: 8 }); }
      for (let i = 0; i < 3; i++) { const [x, z] = B.tx(R(-12, 12), R(4, 9)); if (clearAt(x - 3, z - 3, x + 3, z + 3)) car(x, z, py, rng() < 0.5, rng() < 0.3); }
      loot.push({ ...xyz(B, -7.6, -8), y: py }); loot.push({ ...xyz(B, 20, -6), y: py });
    } else if (p.kind === 'checkpoint') {
      // a hesco wall with a gap for the road, a sandbagged post, a pole across, a shack
      for (const [a, b, c, e] of [[-14, -1, -3, 0.4], [3, -1, 14, 0.4]]) { const [x0, z0, x1, z1] = B.world(a, b, c, e); B.boxW(x0, py - 0.3, z0, x1, py + 2.2, z1, 'hesco', { deck: true }, 1); }
      { const [x0, z0, x1, z1] = B.world(-3, -0.4, 3, -0.2); B.boxW(x0, py + 1.0, z0, x1, py + 1.1, z1, 'clothR', {}, 0); }
      { const [x0, z0, x1, z1] = B.world(5, 3, 8.5, 6.5); sandbags(x0, z0, x1, z0 + 0.4, py, 1.2); sandbags(x0, z0, x0 + 0.4, z1, py, 1.2); sandbags(x1 - 0.4, z0, x1, z1, py, 1.2); }
      const [hx, hz] = B.tx(-8, 7); house(B, hx, hz, rot, 5.5, 4.5, py, { wall: 'concrete', floorMat: 'concrete' }).posts.forEach(post); B.frame(px, pz, rot);
      for (let i = 0; i < 2; i++) { const [x, z] = B.tx(R(-10, 10), R(4, 10)); crates(x, z, py); }
      loot.push({ ...xyz(B, 6.5, 4.8), y: py });
    } else if (p.kind === 'farm') {
      // a farmhouse with its pitched roof, a red barn, a silo, a fenced yard, round bales, fields round it
      const [hx, hz] = B.tx(-12, -6); house(B, hx, hz, rot, R(9, 12), R(7, 9), py, { floors: rng() < 0.5 ? 2 : 1, wall: ['sidingW', 'sidingY', 'sidingB', 'sidingG'][Math.floor(rng() * 4)], gable: true }).posts.forEach(post); B.frame(px, pz, rot);
      const [bx, bz] = B.tx(14, 4); house(B, bx, bz, (rot + 1) % 4, 14, 10, py, { floors: 2, wall: 'woodR', gable: true, roofKey: 'shingleR', floorMat: 'wood' }).posts.forEach(post); B.frame(px, pz, rot);
      { const [sx, sz] = B.tx(24, -6); B.ghostW(sx - 2.6, py, sz - 2.6, sx + 2.6, py + 12, sz + 2.6, { mat: 'metal' }); B.addGeo(new THREE.CylinderGeometry(2.6, 2.6, 12, 18), 'steel', sx, py + 6, sz); B.addGeo(new THREE.SphereGeometry(2.6, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 'steel', sx, py + 12, sz); }
      // a post and rail fence round the yard, a gate gap in the middle of every side (whichever way the
      // lane comes in, you can drive in), each panel breakable: drive through it if you like
      for (const [a0, b0, a1, b1] of [[-26, -20, 32, -20], [-26, 22, 32, 22], [-26, -20, -26, 22], [32, -20, 32, 22]]) {
        const L = Math.hypot(a1 - a0, b1 - b0), n = Math.ceil(L / 3), sl = L / n, mid = n / 2;
        for (let i = 0; i < n; i++) {
          if (Math.abs(i + 0.5 - mid) < 1.6) continue;   // (the gate: about ten metres open)
          const t = (i + 0.5) / n, [x, z] = B.tx(a0 + (a1 - a0) * t, b0 + (b1 - b0) * t);
          if (roads.some(rd => rd.some(q => Math.abs(q.x - x) < 7 && Math.abs(q.z - z) < 7 && Math.hypot(q.x - x, q.z - z) < 6.5))) continue;   // (no panel across the lane wherever it really comes in)
          const yaw = (Math.abs(a1 - a0) > Math.abs(b1 - b0) ? 0 : Math.PI / 2) + rot * Math.PI / 2;
          addBreakable(B, 'fence', x, terrain.heightAt(x, z), z, yaw, sl);
        }
      }
      for (let i = 0; i < 6; i++) { const [x, z] = B.tx(R(-20, 28), R(10, 19)); if (!clearAt(x - 1, z - 1, x + 1, z + 1)) continue; addBreakable(B, 'bale', x, terrain.heightAt(x, z), z, (rot + (rng() < 0.5 ? 1 : 0)) * Math.PI / 2); }
      for (let i = 0; i < 4; i++) { const [x, z] = B.tx(R(-24, 24), R(-18, 18)); palm(x, z, py, R(0.9, 1.2)); }
      { const [x, z] = B.tx(2, 14); car(x, z, py, rng() < 0.5, false); }
      p.field = true;
      loot.push({ ...xyz(B, 14, 4), y: py });
    } else if (p.kind === 'cabins') {
      // a few log cabins in a clearing, a fire pit, a woodpile, an outhouse
      for (let i = 0, n = 3 + Math.floor(rng() * 3); i < n; i++) {
        const a = i / n * Math.PI * 2 + R(0, 0.5), r = R(12, 22), [x, z] = B.tx(Math.cos(a) * r, Math.sin(a) * r);
        house(B, x, z, (Math.round(-a / (Math.PI / 2)) % 4 + 4) % 4, R(5.5, 7.5), R(5, 6.5), terrain.heightAt(x, z), { wall: 'wood', gable: true, floorMat: 'wood' }).posts.forEach(post); B.frame(px, pz, rot);
      }
      B.addGeo(new THREE.TorusGeometry(0.6, 0.15, 5, 10), 'stone', px, py + 0.1, pz, 0, 1, 1, 1, Math.PI / 2);
      B.addGeo(new THREE.CircleGeometry(0.55, 10), 'char', px, py + 0.03, pz, 0, 1, 1, 1, -Math.PI / 2);
      for (let i = 0; i < 2; i++) { const [x, z] = B.tx(R(-8, 8), R(-8, 8)); crates(x, z, py); }
      { const [x, z] = B.tx(-6, 26); B.box(-6.7, py, 25.3, -5.3, py + 2.3, 26.7, 'wood'); void x; void z; }
      { const [x, z] = B.tx(16, -10); car(x, z, py, rng() < 0.5, false); }
      loot.push({ x: px + 3, y: py, z: pz });
    }
    if (p.kind !== 'town') {
      // a lamp or two on poles: where the place's people are at night (somewhere clear of the buildings)
      const n = p.kind === 'airport' ? 8 : p.kind === 'village' || p.kind === 'compound' || p.kind === 'farm' ? 3 : 2;
      for (let k = 0, tries = 0; k < n && tries < 40; tries++) {
        const a = R(0, Math.PI * 2), d = R(0.2, 0.75) * p.r, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (boxes.some(b => b.max.x > x - 1.4 && b.min.x < x + 1.4 && b.max.z > z - 1.4 && b.min.z < z + 1.4)) continue;
        const y = terrain.heightAt(x, z), hh = p.kind === 'airport' ? 9 : 4.6;
        B.boxW(x - 0.07, y - 0.4, z - 0.07, x + 0.07, y + hh, z + 0.07, p.kind === 'airport' ? 'steel' : 'darkwood', {}, 0);
        B.boxW(x - 0.16, y + hh - 0.05, z - 0.16, x + 0.16, y + hh + 0.12, z + 0.16, 'steel', {}, 1);
        B.lights.push({ x, y: y + hh - 0.12, z, c: p.kind === 'airport' || p.kind === 'outpost' || p.kind === 'checkpoint' ? 0xdfe6ff : 0xffb860, r: p.kind === 'airport' ? 22 : 14 });
        k++;
      }
    }
    if (p.kind === 'town' || p.kind === 'airport') {
      B.inHub = !!p.hub;
      const nL0 = B.lights ? B.lights.length : 0; if (town?.city) B.isCity = true;
      const info = buildTown(p.kind, { city: !!town?.city, B, house, palm, car, crates, clearAt, terrain, p, rng, R, theme, hub: !!p.hub, group, boxes, mats, loot, pad, drape, ribbon, noise, pois, markRoad, half: WORLD_HALF });
      // (lamps close together in a town, their pools overlapping, and lit buildings among them: each one dimmer than a lamp out on a lone road)
      if (B.lights) for (let q = nL0; q < B.lights.length; q++) B.lights[q].k = (B.lights[q].k ?? 1) * (town?.city ? 0.45 : 0.6);
      if (p.kind === 'town') townInfo = info; else airInfo = info;
      B.frame(0, 0, 0);
    }
    B.flush();
  }
  function tent(B, x, z, y, a) {
    if (onRoad(x, z, 4)) return;
    // a ridge tent of dark cloth on poles, open at the front: walk in under it
    const L = 4.5, W = 3.6, h = 2.3, ca = Math.cos(a), sa = Math.sin(a);
    if (B.clear?.some(r => x - 2.6 < r[2] && x + 2.6 > r[0] && z - 2.6 < r[3] && z + 2.6 > r[1])) return;
    // (on a slope: down to the lowest ground under its corners, so no edge hangs in the air)
    if (Math.abs(terrain.heightAt(x, z) - y) < 0.6) for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) y = Math.min(y, terrain.heightAt(x + u * ca * L / 2 + v * sa * W / 2, z - u * sa * L / 2 + v * ca * W / 2) - 0.05);
    const phi = Math.atan2(W / 2, h), panel = new THREE.PlaneGeometry(L, Math.hypot(W / 2, h));
    for (const s of [-1, 1]) B.addGeo(panel, 'clothK', x + s * W / 4 * sa, y + h / 2, z + s * W / 4 * ca, a, 1, 1, 1, -s * phi, 0);
    B.addGeo(new THREE.BoxGeometry(0.06, h, 0.06), 'darkwood', x + ca * L / 2, y + h / 2, z - sa * L / 2);
    B.addGeo(new THREE.BoxGeometry(0.06, h, 0.06), 'darkwood', x - ca * L / 2, y + h / 2, z + sa * L / 2);
    B.ghostW(x - 0.1, y, z - 0.1, x + 0.1, y + h, z + 0.1);
    B.tents.push({ x, y, z, ca, sa, L, W, h });   // (its cloth hides whoever's behind or under it: see AI.hasLOS)
    for (const s of [-1, 1]) { const px = x + s * ca * L / 2, pz = z - s * sa * L / 2; B.ghostW(px - 0.06, y, pz - 0.06, px + 0.06, y + h, pz + 0.06); }   // (the poles)
  }

  // home: you start in your warehouse
  if (townInfo?.start) { start.set(townInfo.start.x, townInfo.start.y, townInfo.start.z); }
  // ---- out in the open: rock outcrops, boulders, scrub, telegraph poles along a road, wrecks
  const awayFromAll = (x, z, m) => !pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r + m) && roadM[at(x, z)] < 0.05 && Math.hypot(x - start.x, z - start.z) > 12;
  const rockBld = new Builder(boxes, group, mats);
  for (let i = 0; i < Math.round(46 * S * T.rocks); i++) {   // outcrops: piles of big blocks you can climb about on
    let x, z, tries = 0;
    do { x = R(-1, 1) * (WORLD_HALF - 45); z = R(-1, 1) * (WORLD_HALF - 45); tries++; } while ((!awayFromAll(x, z, 30) || rocky[at(x, z)] < 0.15 * (i % 3)) && tries < 50);
    if (tries >= 50) continue;
    for (let k = 0, n = 3 + Math.floor(rng() * 6); k < n; k++) {
      const w = R(2, 7), d = R(2, 7), h = R(1.2, 5.5), ox = x + R(-6, 6), oz = z + R(-6, 6);
      const y = Math.min(terrain.heightAt(ox - w / 2, oz - d / 2), terrain.heightAt(ox + w / 2, oz + d / 2), terrain.heightAt(ox, oz)) - 0.4;
      rockBld.addGeo(rockGeo(w, h, d), 'rock', ox, y + h / 2, oz, 0);
      rockBld.ghostW(ox - w * 0.42, y - 1, oz - d * 0.42, ox + w * 0.42, y + h - 0.05, oz + d * 0.42, { deck: true });
    }
    if (i % 8 === 7) rockBld.flush();
  }
  for (let i = 0; i < Math.round(260 * T.rocks); i++) {   // lone boulders
    const x = R(-1, 1) * (WORLD_HALF - 15), z = R(-1, 1) * (WORLD_HALF - 15);
    if (!awayFromAll(x, z, 6)) continue;
    const s = R(0.5, 1.6), y = terrain.heightAt(x, z);
    rockBld.addGeo(rockGeo(s * R(1, 1.6), s, s * R(1, 1.6)), 'rock', x, y + s * 0.35, z, R(0, 6));
    if (s > 0.9) rockBld.ghostW(x - s * 0.5, y - 0.5, z - s * 0.5, x + s * 0.5, y + s * 0.8, z + s * 0.5, { deck: true });
    if (i % 40 === 39) rockBld.flush();
  }
  rockBld.flush();
  // ---- the city's water (New York): a wide channel all round the middle, the roads crossing it on
  // embankments with bridge railings and girders; past it, the outskirts
  let cityRing = null;
  if (town?.city && townInfo) {
    const tp = pois[0], R1 = tp.r - 30, R2 = tp.r + 70, wy = tp.y - 3;
    // (nothing built in it: anything standing keeps its ground)
    const keep = new Uint8Array(GN * GN);
    for (const b of B.boxes) { const i0 = Math.max(0, Math.floor((b.min.x - 8 + WORLD_HALF) / CELL)), i1 = Math.min(GN - 1, Math.ceil((b.max.x + 8 + WORLD_HALF) / CELL)), j0 = Math.max(0, Math.floor((b.min.z - 8 + WORLD_HALF) / CELL)), j1 = Math.min(GN - 1, Math.ceil((b.max.z + 8 + WORLD_HALF) / CELL)); if (i1 - i0 > 60 || j1 - j0 > 60) continue; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) keep[j * GN + i] = 1; }
    // (every road across it keeps an embankment under it, full width, sloping off into the water)
    const paths = [...roads, ...(townInfo.lanes || []), (() => { const e = townInfo.exit, P = []; const EL = townInfo.exitLen || 175; for (let t = 0; t <= EL; t += 4) P.push({ x: e.x - EL + 14 + t, z: e.z - 2.1 }); return P; })()];
    // (the dirt roads stop at the town's edge, short of its streets: each joined on to the nearest
    // corner of them by a paved stretch, so every road over the water leads into the city)
    for (const pts of roads) for (const end of [pts[0], pts[pts.length - 1]]) {
      if (Math.hypot(end.x - tp.x, end.z - tp.z) > tp.r + 12) continue;
      let nb = null, bd = Infinity; for (const o of townInfo.nodes || []) { const dd = Math.hypot(o.x - end.x, o.z - end.z); if (dd < bd) { bd = dd; nb = o; } }
      if (!nb || bd < 8) continue;
      const C = [], n = Math.ceil(bd / 3); for (let t = 0; t <= n; t++) C.push({ x: nb.x + (end.x - nb.x) * t / n, z: nb.z + (end.z - nb.z) * t / n });
      paths.push(C); ribbon(B, 'asphalt', C, 3.2, 0.05); for (const q of C) markRoad(q.x - 5, q.z - 5, q.x + 5, q.z + 5);
    }
    const prot = new Float32Array(GN * GN);
    for (const pts of paths) for (const q of pts) {
      const dq = Math.hypot(q.x - tp.x, q.z - tp.z); if (dq < R1 - 40 || dq > R2 + 40) continue;
      const i0 = Math.max(0, Math.floor((q.x - 16 + WORLD_HALF) / CELL)), i1 = Math.min(GN - 1, Math.ceil((q.x + 16 + WORLD_HALF) / CELL));
      const j0 = Math.max(0, Math.floor((q.z - 16 + WORLD_HALF) / CELL)), j1 = Math.min(GN - 1, Math.ceil((q.z + 16 + WORLD_HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dd = Math.hypot(i * CELL - WORLD_HALF - q.x, j * CELL - WORLD_HALF - q.z), w = 1 - sstep(6, 15, dd), k = j * GN + i; if (w > prot[k]) prot[k] = w; }
    }
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF, d = Math.hypot(x - tp.x, z - tp.z), k = j * GN + i;
      if (d < R1 - 20 || d > R2 + 20) continue;
      // (the road over it built up on its embankment, a metre and a half clear of the water, where the
      // land it crosses lies low: it ran under the surface, and nobody got into the city)
      if (prot[k] > 0) H[k] += (Math.max(H[k], wy + 1.5) - H[k]) * prot[k];
      if (keep[k]) continue;
      const w = sstep(R1 - 20, R1 + 6, d) * (1 - sstep(R2 - 6, R2 + 20, d)) * (1 - prot[k]);
      if (w > 0) H[k] += (Math.min(H[k], wy - 4) - H[k]) * w;
    }
    cityRing = { x: tp.x, z: tp.z, r1: R1 - 8, r2: R2 + 8, y: wy };
    // the bridges: railings and girders along every road where it's over the water
    for (const pts of paths) for (let i = 1; i < pts.length - 1; i++) {
      const q = pts[i], d = Math.hypot(q.x - tp.x, q.z - tp.z); if (d < R1 - 4 || d > R2 + 4) continue;
      if (i % 2) continue;
      const a = pts[i - 1], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      for (const sd of [-1, 1]) {
        const x = q.x + nx * 4.4 * sd, z = q.z + nz * 4.4 * sd, y = terrain.heightAt(q.x, q.z);
        B.boxW(x - 0.12, y, z - 0.12, x + 0.12, y + 1.1, z + 0.12, 'steel', {}, 1);
        // (the rail along to the next post, turned to follow the road; and the truss's uprights and top chord)
        const ry = Math.atan2(b.x - a.x, b.z - a.z), seg = Math.hypot(b.x - a.x, b.z - a.z) / 2 * 2 + 0.1;
        B.addGeo(new THREE.BoxGeometry(0.1, 0.14, seg), 'steel', x + (b.x - a.x) / 2, y + 1.05, z + (b.z - a.z) / 2, ry);
        if (i % 8 === 0) B.vboxW(x - 0.18, y + 1.1, z - 0.18, x + 0.18, y + 6, z + 0.18, 'rust', 0);
        B.addGeo(new THREE.BoxGeometry(0.3, 0.3, seg), 'rust', x + (b.x - a.x) / 2, y + 6, z + (b.z - a.z) / 2, ry);
      }
    }
  }
  const inRing = (x, z) => { if (!cityRing) return false; const d = Math.hypot(x - cityRing.x, z - cityRing.z); return d > cityRing.r1 - 4 && d < cityRing.r2 + 4 && terrain.heightAt(x, z) < cityRing.y + 0.3; };

  // ---- a gas station out along the main road (mission maps; the home town has its own): a levelled
  // forecourt, a canopy over two islands of pumps that work (see Hub.useTarget), the kiosk behind
  const gasSt = gasPois;
  if (!pois.some(p => p.hub) && roads.length) {
    const FW = 11, FD = 9, main = roads.slice().sort((a, b) => b.length - a.length)[0];
    let best = null, bv = Infinity;
    for (let i = 8; i < main.length - 8; i += 3) {
      const q = main[i], q2 = main[i + 2], L = Math.hypot(q2.x - q.x, q2.z - q.z) || 1, nx = -(q2.z - q.z) / L, nz = (q2.x - q.x) / L;
      for (const sd of [-1, 1]) {
        const cx = q.x + nx * sd * (FD + 9), cz = q.z + nz * sd * (FD + 9);
        if (pois.some(o => Math.hypot(o.x - cx, o.z - cz) < o.r + 25) || inRing(cx, cz) || Math.hypot(cx - start.x, cz - start.z) < 30) continue;
        if (!clearAt(cx - FW - 2, cz - FW - 2, cx + FW + 2, cz + FW + 2) || wadiM[at(cx, cz)] > 0.1) continue;
        const hs = []; for (let a = -1; a <= 1; a += 0.5) for (let c = -1; c <= 1; c += 0.5) hs.push(terrain.heightAt(cx + a * FW, cz + c * FW));
        const v = Math.max(...hs) - Math.min(...hs) + Math.abs(i / main.length - 0.4) * 6;   // (flat ground, toward the middle of the road)
        if (v < bv) { bv = v; best = { cx, cz, rx: q.x, rz: q.z }; }
      }
    }
    if (best) {
      const { cx: gx, cz: gz } = best;
      // (turned to face the road: its front, local +z, toward it)
      let rot = 0, bd = -Infinity; for (let r = 0; r < 4; r++) { B.frame(gx, gz, r); const [fx, fz] = B.tx(0, 10); const d = (fx - gx) * (best.rx - gx) + (fz - gz) * (best.rz - gz); if (d > bd) { bd = d; rot = r; } }
      B.frame(gx, gz, rot);
      const hs = []; for (let a = -1; a <= 1; a += 0.5) for (let c = -1; c <= 1; c += 0.5) { const [x, z] = B.tx(a * FW, c * FD); hs.push(terrain.heightAt(x, z)); }
      const gy = hs.reduce((u, w) => u + w, 0) / hs.length + 0.06, lo = Math.min(...hs);
      B.box(-FW, lo - 1.5, -FD, FW, gy, FD + 3, 'concrete', { deck: true });
      { const [ax, az] = B.tx(0, FD + 3), ry = terrain.heightAt(ax, az), dy = gy - ry, n = Math.min(14, Math.ceil(Math.abs(dy) / 0.07));
        if (dy > 0.08) for (let k = 0; k < n; k++) B.box(-7, ry - 1.5, FD + 3 + k * 0.55, 7, gy - (k + 1) * dy / (n + 1), FD + 3 + (k + 1) * 0.55, 'concrete', { deck: true }); }
      for (const [a, b] of [[-7, -1.5], [7, -1.5], [-7, 5.5], [7, 5.5]]) B.box(a - 0.2, gy, b - 0.2, a + 0.2, gy + 4.6, b + 0.2, 'concrete');
      B.box(-9, gy + 4.6, -3, 9, gy + 5.2, 8, 'paint', { deck: true }, 0);
      const pumps = [];
      for (const a of [-3.5, 3.5]) {
        B.box(a - 1.7, gy, 1.5, a + 1.7, gy + 0.18, 2.5, 'concrete', { deck: true });
        for (const b of [-1, 1]) { B.box(a + b - 0.3, gy + 0.18, 1.75, a + b + 0.3, gy + 1.55, 2.25, 'paint'); const [x, z] = B.tx(a + b, 2); pumps.push({ x, z, y: gy }); }
      }
      const [kx, kz] = B.tx(0, -6); house(B, kx, kz, rot, 10, 5, gy, { wall: theme === 'desert' ? 'adobe' : 'brick', floorMat: 'concrete', trim: 'white' });
      B.frame(gx, gz, rot);
      for (const [a, b] of [[-9, -2], [9, -2], [-9, 7.5], [9, 7.5]]) { const [x, z] = B.tx(a, b); B.lights?.push({ x, y: gy + 4.5, z, c: 0xfff0d8, r: 14 }); }
      B.frame(0, 0, 0);
      markRoad(gx - FW - 4, gz - FW - 4, gx + FW + 4, gz + FW + 4);
      B.clear.push([gx - FW - 2, gz - FW - 2, gx + FW + 2, gz + FW + 2]);
      gasSt.push({ x: gx, z: gz, y: gy, pumps, name: 'GAS STATION' });
    }
  }
  {   // telegraph poles down the longest road, and a burnt-out wreck or two along the roads
    const longest = roads.slice().sort((a, b) => b.length - a.length)[0] || [];
    for (let i = 10; i < longest.length - 10; i += 22) {
      const p = longest[i], q = longest[Math.min(longest.length - 1, i + 1)], dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1;
      const x = p.x - dz / L * 5.5, z = p.z + dx / L * 5.5, y = terrain.heightAt(x, z);
      if (pois.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 4)) continue;
      B.boxW(x - 0.12, y - 0.5, z - 0.12, x + 0.12, y + 7, z + 0.12, 'darkwood', {}, 1);
      B.vboxW(x - (Math.abs(dz) > Math.abs(dx) ? 0.9 : 0.06), y + 6.5, z - (Math.abs(dz) > Math.abs(dx) ? 0.06 : 0.9), x + (Math.abs(dz) > Math.abs(dx) ? 0.9 : 0.06), y + 6.62, z + (Math.abs(dz) > Math.abs(dx) ? 0.06 : 0.9), 'darkwood');
      if (i % 220 === 10) B.flush();
    }
    for (const pts of roads) if (pts.length > 120 && rng() < 0.7) {
      const p = pts[Math.floor(R(0.3, 0.7) * pts.length)], q = pts[pts.indexOf(p) + 1];
      if (!pois.some(o => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 8)) car(p.x + 3, p.z, terrain.heightAt(p.x + 3, p.z), Math.abs(q.x - p.x) > Math.abs(q.z - p.z), true);
    }
    B.flush();
  }

  // ---- the ground's colour: dust and gravel, rock on the slopes, the riverbed pale, roads packed
  // dark with ruts, trampled earth round the places, scorched round the crash
  const COL = new Float32Array(GN * GN * 3);
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    const k = j * GN + i, x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF;
    const hx = H[k + (i < GN - 1 ? 1 : 0)] - H[k - (i > 0 ? 1 : 0)], hz = H[k + (j < GN - 1 ? GN : 0)] - H[k - (j > 0 ? GN : 0)];
    const slope = Math.hypot(hx, hz) / (2 * CELL);
    let v = 1 + 0.09 * noise(x / 55, z / 55, 3) + 0.05 * noise(x / 9, z / 9, 2) + clamp01((H[k] + 10) / 50) * 0.08 - 0.05;
    let r = v, g = v, b = v;
    // facing the sun lighter, away from it darker (baked in a little: the haze flattens real shading)
    const lit = (-hx * -0.42 + -hz * 0.5) / (2 * CELL);
    r += lit * 0.25; g += lit * 0.22; b += lit * 0.18;
    const rk = clamp01(sstep(0.25, 0.65, slope) + rocky[k] * 0.45 * (0.5 + 0.5 * noise(x / 25, z / 25, 2)));
    const RC = T.rockCol; r += (RC[0] - r) * rk; g += (RC[1] - g) * rk; b += (RC[2] - b) * rk;
    const dn = duneM[k] * 0.06; r += dn; g += dn * 0.8; b += dn * 0.4;
    const wd = wadiM[k] * sstep(0.6, 1, wadiM[k]); r += (1.1 - r) * wd * 0.6; g += (1.06 - g) * wd * 0.6; b += (1.0 - b) * wd * 0.6;
    const rd = roadM[k], rut = 0.9 + 0.1 * Math.abs(Math.sin((x + z) * 1.3));
    const DC = T.roadCol; r += (DC[0] * rut - r) * rd * 0.8; g += (DC[1] * rut - g) * rd * 0.8; b += (DC[2] * rut - b) * rd * 0.8;
    COL[k * 3] = r; COL[k * 3 + 1] = g; COL[k * 3 + 2] = b;
  }
  for (const p of pois) {
    const rr = p.r + (p.field ? 70 : 10), sc = p.scorch;
    for (let j = Math.max(0, Math.floor((p.z - rr + WORLD_HALF) / CELL)); j <= Math.min(GN - 1, Math.ceil((p.z + rr + WORLD_HALF) / CELL)); j++)
      for (let i = Math.max(0, Math.floor((p.x - rr + WORLD_HALF) / CELL)); i <= Math.min(GN - 1, Math.ceil((p.x + rr + WORLD_HALF) / CELL)); i++) {
        const x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF, d = Math.hypot(x - p.x, z - p.z), k = j * GN + i;
        let w = (1 - sstep(p.r * 0.6, rr, d)) * 0.7, [tr, tg, tb] = T.poiCol;
        if (p.kind === 'town' || p.kind === 'airport') w = 0;   // (they lay their own ground)
        // a farm: ploughed strips and green ones in the fields round the yard
        if (p.field && d > 26) { const st = Math.floor((x * 0.7 + z * 0.3) / 9) % 3; w = (1 - sstep(p.r + 2, rr + 50, d)) * 0.6; [tr, tg, tb] = st === 0 ? [0.62, 0.5, 0.36] : st === 1 ? [0.9, 1.0, 0.6] : [1.0, 0.92, 0.6]; }
        if (sc) { w = (1 - sstep(4, 26, d + 6 * noise(x / 6, z / 6, 2))) * 0.95; tr = 0.32; tg = 0.29; tb = 0.27; }
        if (p.kind === 'oasis') { w = (1 - sstep(16, 40, d)) * 0.8; tr = 0.62; tg = 0.6; tb = 0.42; }
        COL[k * 3] += (tr - COL[k * 3]) * w; COL[k * 3 + 1] += (tg - COL[k * 3 + 1]) * w; COL[k * 3 + 2] += (tb - COL[k * 3 + 2]) * w;
      }
  }

  // ---- lampposts along the dirt roads: one side, every 55 m or so (not inside the places, where
  // they've got their own lights). Drawn and knocked down by lamps.js like the town's
  const roadLamps = [];
  for (const pts of roads) {
    let run = 30 + rng() * 20; const side = rng() < 0.5 ? -1 : 1;
    for (let i = 1; i < pts.length - 1; i++) {
      run -= Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); if (run > 0) continue;
      run = 50 + rng() * 12;
      const a = pts[i - 1], b = pts[i + 1], dl = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / dl * side, nz = (b.x - a.x) / dl * side;
      const lx = pts[i].x + nx * 4.6, lz = pts[i].z + nz * 4.6;
      if (pois.some(o => Math.hypot(lx - o.x, lz - o.z) < o.r + 12) || wadiM[at(lx, lz)] > 0.2 || inRing(lx, lz) || Math.abs(lx) > WORLD_HALF - 10 || Math.abs(lz) > WORLD_HALF - 10) continue;
      if (roadLamps.some(L => Math.abs(L.x - lx) < 25 && Math.abs(L.z - lz) < 25)) continue;   // (where two roads meet)
      const ly = terrain.heightAt(lx, lz) + 0.1;
      const box = B.ghostW(lx - 0.08, ly - 0.3, lz - 0.08, lx + 0.08, ly + 6.5, lz + 0.08, { mat: 'steel', resist: 900 });
      const L = { x: lx, z: lz, y: ly, box, li: B.lights.length, yaw: Math.atan2(-nx, -nz) };
      box.lamp = L; roadLamps.push(L);
      B.lights.push({ x: lx - nx * 0.25, y: ly + 6.36, z: lz - nz * 0.25, c: 0xffd9a0, r: 16 });
    }
  }
  // ---- the ground, in 128 m patches
  const sand = (T.tex === 'grass' ? grassTex : T.tex === 'litter' ? litterTex : sandTex)().clone(); sand.needsUpdate = true;
  const groundMat = new THREE.MeshLambertMaterial({ map: sand, vertexColors: true });
  // the dirt roads: their own packed-earth colour, not the grass (or sand) tinted darker, so they read
  // as tracks from a long way off
  {
    const dirt = new THREE.Color(T.tex === 'grass' ? '#7a5f44' : T.tex === 'litter' ? '#6e6252' : '#a08262');
    groundMat.onBeforeCompile = (sh) => {
      sh.uniforms.uDirt = { value: dirt };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float dirt;\nvarying float vDirt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDirt = dirt;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uDirt;\nvarying float vDirt;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 tx = texture2D(map, vMapUv).rgb; float lu = dot(tx, vec3(0.3, 0.5, 0.2));
          float rut = 1.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, uDirt * (0.55 + 0.9 * lu) * rut * (0.8 + 0.25 * vColor.g), smoothstep(0.08, 0.6, vDirt)); }`);
    };
    groundMat.customProgramCacheKey = () => 'ground-dirt';
  }
  const TILE = 4;   // metres per repeat of the sand texture (the blood soaking into it follows the same weave)
  const nCh = Math.ceil((GN - 1) / CHUNK);
  for (let cj = 0; cj < nCh; cj++) for (let ci = 0; ci < nCh; ci++) {
    const i0 = ci * CHUNK, j0 = cj * CHUNK, i1 = Math.min(GN - 1, i0 + CHUNK), j1 = Math.min(GN - 1, j0 + CHUNK);
    const nx = i1 - i0 + 1, nz = j1 - j0 + 1, P = new Float32Array(nx * nz * 3), N = new Float32Array(nx * nz * 3), U = new Float32Array(nx * nz * 2), Cl = new Float32Array(nx * nz * 3), Dt = new Float32Array(nx * nz);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const v = (j - j0) * nx + (i - i0), k = j * GN + i, x = i * CELL - WORLD_HALF, z = j * CELL - WORLD_HALF;
      P[v * 3] = x; P[v * 3 + 1] = H[k]; P[v * 3 + 2] = z;
      const hx = H[j * GN + Math.min(GN - 1, i + 1)] - H[j * GN + Math.max(0, i - 1)], hz = H[Math.min(GN - 1, j + 1) * GN + i] - H[Math.max(0, j - 1) * GN + i];
      const l = Math.hypot(hx, 2 * CELL, hz); N[v * 3] = -hx / l; N[v * 3 + 1] = 2 * CELL / l; N[v * 3 + 2] = -hz / l;
      U[v * 2] = (x + WORLD_HALF) / TILE; U[v * 2 + 1] = (WORLD_HALF - z) / TILE;
      Cl[v * 3] = COL[k * 3]; Cl[v * 3 + 1] = COL[k * 3 + 1]; Cl[v * 3 + 2] = COL[k * 3 + 2]; Dt[v] = roadM[k];
    }
    const idx = [];
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setAttribute('color', new THREE.BufferAttribute(Cl, 3)); geo.setAttribute('dirt', new THREE.BufferAttribute(Dt, 1));
    geo.setIndex(nx * nz > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, groundMat); m.receiveShadow = true; m.userData.deform = true; group.add(m);
  }
  // past the edge: the ground carried on, coarse (and tucked under the real ground inside), so the
  // world doesn't stop at a cliff
  {
    const SK = WORLD_HALF + 700, n = 100, P = [], idx = [], UV = [], step = SK * 2 / n;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = -SK + i * step, z = -SK + j * step, e = Math.max(Math.abs(x), Math.abs(z));
      const edge = terrain.heightAt(x, z), far = 15 * noise(x / 420 + 11, z / 420 - 7, 4);
      const y = e < WORLD_HALF - 4 ? edge - 8 : edge + (far - edge) * sstep(WORLD_HALF, WORLD_HALF + 260, e);
      P.push(x, y, z); UV.push((x + WORLD_HALF) / TILE, (WORLD_HALF - z) / TILE);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a2 = j * (n + 1) + i, b2 = a2 + 1, c = a2 + n + 1, d = c + 1; idx.push(a2, c, b2, b2, c, d); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(P.length).fill(0.96), 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, groundMat));
  }
  // scrub and dry grass: thousands of little bushes in a few draws
  {
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const scrubMat = std({ color: 0x6e6a4a, roughness: 1, flatShading: true });
    const tuftMat = std({ color: 0x9a8a5a, roughness: 1 });
    const o = new THREE.Object3D();
    const place = (geo, mat, n, sizeFn, yOff) => {
      const list = [];
      for (let i = 0; i < n * 2 && list.length < n; i++) {
        const x = R(-1, 1) * (WORLD_HALF - 5), z = R(-1, 1) * (WORLD_HALF - 5);
        if (roadM[at(x, z)] > 0.2 || pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r * 0.7)) continue;
        list.push([x, terrain.heightAt(x, z), z]);
      }
      // (in 400 m squares, so the ones off screen or out in the haze aren't drawn)
      const reg = new Map();
      for (const it of list) { const k = Math.floor((it[0] + 800) / 400) * 8 + Math.floor((it[2] + 800) / 400); if (!reg.has(k)) reg.set(k, []); reg.get(k).push(it); }
      for (const part of reg.values()) {
        const m = new THREE.InstancedMesh(geo, mat, part.length);
        part.forEach(([x, y, z], i) => { const [sx, sy, sz] = sizeFn(); o.position.set(x, y + yOff * sy, z); o.rotation.set(0, R(0, 6), 0); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.computeBoundingSphere(); m.receiveShadow = true; m.castShadow = false; group.add(m);
      }
    };
    if (T.veg === 'desert') {
      place(ico, scrubMat, 5000, () => { const s = R(0.25, 0.7); return [s, s * R(0.45, 0.7), s]; }, 0.3);
      place(new THREE.ConeGeometry(0.25, 1, 5), tuftMat, 6000, () => [R(0.6, 1.2), R(0.25, 0.6), R(0.6, 1.2)], 0.4);
    } else {
      // bushes and tall grass, greener; then the trees: woods in patches (the forest nearly all
      // woods, the jungle solid with it, farm country a few stands and hedgerows)
      scrubMat.color.set(T.veg === 'jungle' ? 0x2f5226 : 0x4a5a2c); tuftMat.color.set(T.veg === 'jungle' ? 0x3d6a2c : 0x6a7a3a);
      place(ico, scrubMat, (T.veg === 'jungle' ? 9000 : 5000) * S, () => { const s = R(0.3, 0.9); return [s, s * R(0.5, 0.8), s]; }, 0.3);
      place(new THREE.ConeGeometry(0.25, 1, 5), tuftMat, 9000 * S, () => [R(0.6, 1.2), R(0.3, 0.8), R(0.6, 1.2)], 0.4);
      const want = ({ forest: 9000, jungle: 11000, farm: 2600 }[T.veg] || 0) * S, dens = (x, z) => T.veg === 'jungle' ? 0.75 + 0.25 * noise(x / 90, z / 90, 2) : T.veg === 'forest' ? clamp01((noise(x / 260 + 5, z / 260 - 3, 3) + 0.25) * 2.2) : clamp01((noise(x / 160 + 5, z / 160 - 3, 3) - 0.18) * 3);
      const trees = [];
      for (let i = 0; i < want * 3 && trees.length < want; i++) {
        const x = R(-1, 1) * (WORLD_HALF - 10), z = R(-1, 1) * (WORLD_HALF - 10);
        if (rng() > dens(x, z) || roadM[at(x, z)] > 0.05 || pois.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 8) || Math.hypot(x - start.x, z - start.z) < 14 || wadiM[at(x, z)] > 0.2 || inRing(x, z) || !treeAt(x - 1.2, z - 1.2, x + 1.2, z + 1.2)) continue;
        trees.push([x, terrain.heightAt(x, z), z, T.veg === 'jungle' ? R(0.9, 1.5) : R(0.8, 1.3), T.veg === 'forest' ? rng() < 0.65 : false, T.veg === 'jungle' ? {} : null]);
      }
      // trunks stop you and stop rounds (a box each, filed in the physics grid)
      for (const t of trees) { const [x, y, z, k] = t; boxes.push(t.box = { min: new THREE.Vector3(x - 0.22 * k, y - 0.5, z - 0.22 * k), max: new THREE.Vector3(x + 0.22 * k, y + 5 * k, z + 0.22 * k), mat: 'bark', resist: 300 }); }
      const barkM = std({ map: barkTex().clone(), roughness: 1 }); barkM.map.needsUpdate = true; B.barkMat = barkM;
      const leafC = T.veg === 'jungle' ? [0x2f5a24, 0x3b6a2a, 0x27481c] : [0x2c4222, 0x3a5228, 0x46602e];
      const leafMs = leafC.map(c => std({ color: c, roughness: 1, flatShading: true }));
      const trunkG = new THREE.CylinderGeometry(0.16, 0.26, 1, 7); trunkG.translate(0, 0.5, 0);
      const coneG = new THREE.ConeGeometry(1, 1, 8); coneG.translate(0, 0.5, 0);
      const crownG = new THREE.IcosahedronGeometry(1, 1);
      const palmLeafM = std({ color: 0x3e6a26, roughness: 1, side: THREE.DoubleSide, flatShading: true });
      // a palm's crown: a dozen fronds, each a strip bent down in three pieces, all in one mesh
      const palmCrownG = () => {
        const P = [], box = new THREE.BoxGeometry(0.55, 0.04, 1.25).toNonIndexed(), m4 = new THREE.Matrix4(), v = new THREE.Vector3();
        for (let f = 0; f < 12; f++) {
          const ry = f / 12 * Math.PI * 2 + (f % 2) * 0.15;
          let ox = 0, oy = 0, oz = 0, pitch = 0.4 - (f % 3) * 0.15;
          for (let seg = 0; seg < 3; seg++) {
            const e = new THREE.Euler(-pitch, ry, 0, 'YXZ'), dir = new THREE.Vector3(0, 0, 1).applyEuler(e);
            m4.compose(new THREE.Vector3(ox + dir.x * 0.62, oy + dir.y * 0.62, oz + dir.z * 0.62), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1 - seg * 0.22, 1, 1));
            const A = box.attributes.position; for (let i = 0; i < A.count; i++) { v.fromBufferAttribute(A, i).applyMatrix4(m4); P.push(v.x, v.y, v.z); }
            ox += dir.x * 1.2; oy += dir.y * 1.2; oz += dir.z * 1.2; pitch -= 0.5;
          }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
      };
      let crownCache = null; const crownOnce = () => crownCache || (crownCache = palmCrownG());
      const reg = new Map();
      for (const t of trees) { const kk = Math.floor((t[0] + 800) / 400) * 8 + Math.floor((t[2] + 800) / 400); if (!reg.has(kk)) reg.set(kk, []); reg.get(kk).push(t); }
      for (const part of reg.values()) {
        const tall = T.veg === 'jungle' ? 14 : 9;
        const tr = new THREE.InstancedMesh(trunkG, barkM, part.length);
        const pines = part.filter(t => t[4]), broad = part.filter(t => !t[4] && !t[5]), palms = part.filter(t => t[5]);
        part.forEach(([x, y, z, k, pine, palm], i) => {
          if (palm) {
            // (a palm: thin, tall and leaning; its crown goes where the top of the trunk ends up)
            const lean = R(-0.16, 0.16), ry = R(0, 6), hh = tall * R(0.55, 0.85) * k;
            o.rotation.order = 'YXZ'; o.rotation.set(lean, ry, 0); o.position.set(x, y - 0.3, z); o.scale.set(0.62 * k, hh, 0.62 * k); o.updateMatrix(); tr.setMatrixAt(i, o.matrix); o.rotation.order = 'XYZ';
            const top = new THREE.Vector3(0, hh, 0).applyEuler(new THREE.Euler(lean, ry, 0, 'YXZ')); palm.top = [x + top.x, y - 0.3 + top.y, z + top.z, k];
            if (part[i].box) part[i].box.wtree = { mesh: tr, i, x, y: y - 0.3, z, k: 0.62 * k, th: hh, ry, lean };   // (carved like the rest)
            return;
          }
          const th = (pine ? tall * 0.55 : tall * 0.7) * k, ry = R(0, 6);
          o.position.set(x, y - 0.3, z); o.rotation.set(0, ry, 0); o.scale.set(k, th, k); o.updateMatrix(); tr.setMatrixAt(i, o.matrix);
          // (carved by gunfire like the forest's trees, once it's first hit: see Fixtures.chipTree)
          if (part[i].box) part[i].box.wtree = { mesh: tr, i, x, y: y - 0.3, z, k, th, ry };
        });
        tr.castShadow = true; tr.receiveShadow = true; tr.computeBoundingSphere(); group.add(tr);
        if (pines.length) {
          const cm = new THREE.InstancedMesh(coneG, leafMs[0], pines.length * 3);
          pines.forEach(([x, y, z, k], i) => { for (let j = 0; j < 3; j++) { const r = (2.4 - j * 0.6) * k; o.position.set(x, y + (2.2 + j * 2.0) * k, z); o.rotation.set(0, R(0, 6), 0); o.scale.set(r, 3.4 * k, r); o.updateMatrix(); cm.setMatrixAt(i * 3 + j, o.matrix); } });
          cm.castShadow = true; cm.computeBoundingSphere(); group.add(cm);
        }
        if (palms.length) {
          const cm = new THREE.InstancedMesh(crownOnce(), palmLeafM, palms.length);
          palms.forEach((t, i) => { const [x, y, z, k] = t[5].top; o.position.set(x, y, z); o.rotation.set(R(-0.1, 0.1), R(0, 6), R(-0.1, 0.1)); o.scale.setScalar(k * R(1.0, 1.3)); o.updateMatrix(); cm.setMatrixAt(i, o.matrix); });
          cm.castShadow = true; cm.computeBoundingSphere(); group.add(cm);
        }
        if (broad.length) {
          for (let m = 0; m < leafMs.length; m++) {
            const set = broad.filter((_, i) => i % leafMs.length === m); if (!set.length) continue;
            const cm = new THREE.InstancedMesh(crownG, leafMs[m], set.length * 3);
            set.forEach(([x, y, z, k], i) => { for (let j = 0; j < 3; j++) { const r = R(1.8, 2.8) * k * (T.veg === 'jungle' ? 1.4 : 1); o.position.set(x + R(-1.2, 1.2) * k, y + (tall * 0.62 + R(-0.6, 1.6)) * k, z + R(-1.2, 1.2) * k); o.rotation.set(R(0, 3), R(0, 6), 0); o.scale.set(r, r * (T.veg === 'jungle' ? 0.45 : 0.75), r); o.updateMatrix(); cm.setMatrixAt(i * 3 + j, o.matrix); } });
            cm.castShadow = true; cm.computeBoundingSphere(); group.add(cm);
          }
        }
      }
    }
  }

  // ---- sky, haze and the sun (its shadows follow you about: see follow())
  scene.background = sky(T.sky[0], T.sky[1]);
  scene.fog = new THREE.Fog(T.fog[0], T.fog[1], T.fog[2]);
  const hemiL = new THREE.HemisphereLight(T.hemi[0], T.hemi[1], T.hemi[2]); group.add(hemiL);
  const key = new THREE.DirectionalLight(T.sun[0], T.sun[1]);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera; sc.left = -48; sc.right = 48; sc.top = 48; sc.bottom = -48; sc.near = 1; sc.far = 220; sc.updateProjectionMatrix();
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.05;
  group.add(key); group.add(key.target);
  const sunDir = new THREE.Vector3(-14, 30, 16).normalize();

  const env = new Env(WORLD_HALF, WORLD_HALF, 300, boxes);
  env.gas = gasSt;
  env.terrain = terrain;
  env.buildGrid(8);
  env.arena = true; env.open = true;
  env.theme = theme; env.worldTheme = T.name; env.outdoor = true; env.floorTex = sand; env.floorTile = TILE;
  // the builder's trees' trunks (town streets, yards, parks, palms): drawn together, carved when hit
  if (B.wtrunks.length) {
    const tg = new THREE.CylinderGeometry(0.16, 0.26, 1, 7); tg.translate(0, 0.5, 0);
    const tm = new THREE.InstancedMesh(tg, mats.bark.m, B.wtrunks.length), o = new THREE.Object3D(); o.rotation.order = 'YXZ';
    B.wtrunks.forEach((w, i) => { o.position.set(w.x, w.y, w.z); o.rotation.set(w.lean || 0, w.ry, 0); o.scale.set(w.k, w.th, w.k); o.updateMatrix(); tm.setMatrixAt(i, o.matrix); w.box.wtree = { mesh: tm, i, x: w.x, y: w.y, z: w.z, k: w.k, th: w.th, ry: w.ry, lean: w.lean }; });
    tm.castShadow = true; tm.receiveShadow = true; tm.computeBoundingSphere(); group.add(tm);
    if (!B.barkMat) B.barkMat = mats.bark.m;
  }
  env.tents = B.tents; env.panes = B.panes; env.doors = B.doors; env.props = B.props; env.trees = B.trees; env.barkMat = B.barkMat; env.stoneMat = mats.stone.m; env.doorMat = mats.darkwood.m;
  env.spawns = []; env.lamps = []; env.spots = []; env.nav = B.nav.map(n => new THREE.Vector3(n.x, n.y, n.z)); env.features = []; env.stepFeatures = () => {};
  env.layout = 'open'; env.group = group; env.viewFar = 720;
  if (cityRing && inRing(start.x, start.z)) {   // (the start's not to be in the city's water: out along its road to dry ground)
    for (const pts of roads) { const q = pts.find(q => !inRing(q.x, q.z) && Math.hypot(q.x - cityRing.x, q.z - cityRing.z) > cityRing.r2); if (q) { start.set(q.x, 0, q.z); break; } }
  }
  start.y = terrain.heightAt(start.x, start.z);
  env.start = start; env.startFace = face;
  env.pois = pois; env.roads = roads; env.loot = loot; env.stores = B.stores || []; env.streets = townInfo?.streets || [];
  env.seed = seed; env.layout = layout;
  // the oasis pool: wade in the shallows, swim in the middle (see Env.waterAt)
  env.water = pois.filter(p => p.kind === 'oasis').map(p => ({ x: p.x, z: p.z, y: p.y - 1.2, r: 19, pond: true }));
  if (cityRing) {
    const C = cityRing; env.water.push({ x: C.x, z: C.z, y: C.y, r: C.r2, r0: C.r1 });
    const wm = mats.water.m.clone(); const m = new THREE.Mesh(new THREE.RingGeometry(C.r1, C.r2, 160, 1), wm); m.rotation.x = -Math.PI / 2; m.position.set(C.x, C.y, C.z); m.renderOrder = 2; group.add(m);
  }
  // the river (forest and jungle): water down the channel, too deep to drive through; the roads ford
  // it where they cross (their bed raised, dry enough), so they're the way over
  if (T.river && wadi.length) {
    const P = [], I = [], half = 17; let run = -1;
    const fordAt = (p) => { for (let d = -14; d <= 14; d += 7) for (let e = -14; e <= 14; e += 7) if (roadM[at(p.x + d, p.z + e)] > 0.15) return true; return false; };
    for (let i = 0; i < wadi.length; i++) {
      const p = wadi[i], wy = p.y + 2.8;
      if (Math.abs(p.x) > WORLD_HALF - 20 || Math.abs(p.z) > WORLD_HALF - 20 || fordAt(p) || (town && Math.hypot(p.x, p.z) < town.R + (town.city ? 150 : 60))) { run = -1; continue; }
      if (i % 3 === 0) env.water.push({ x: p.x, z: p.z, y: wy, r: 15 });
      const q = wadi[Math.min(wadi.length - 1, i + 1)], o = wadi[Math.max(0, i - 1)], tx = q.x - o.x, tz = q.z - o.z, tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
      const v = P.length / 3; P.push(p.x + nx * half, wy, p.z + nz * half, p.x - nx * half, wy, p.z - nz * half);
      if (run >= 0) I.push(run, run + 1, v, run + 1, v + 1, v);
      run = v;
    }
    if (I.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const wm = mats.water.m.clone(); wm.side = THREE.DoubleSide; const m = new THREE.Mesh(g, wm); m.renderOrder = 2; m.userData.noCull = true; group.add(m); env.river = wadi; }
  }
  env.softGround = T.soft;   // (sand: it takes footprints and ruts, see deform.js)
  env.town = townInfo; env.airport = airInfo;
  env.tlMats = Object.fromEntries(['RA', 'YA', 'GA', 'RB', 'YB', 'GB'].map(k => [k, mats['tl' + k].m]));
  // (how far a drawn surface sits above the ground here: the sidewalks are 13 cm up, so a mark made
  // on them, a bullet hole or a skid, goes on top of them and not under)
  { const W = townInfo?.walks || [];
    env.surfLift = (x, z) => { for (const r of W) if (x >= Math.min(r[0], r[2]) && x <= Math.max(r[0], r[2]) && z >= Math.min(r[1], r[3]) && z <= Math.max(r[1], r[3])) return 0.13; return 0; }; }
  env.nightLights = B.lights; env.winLitMat = mats.winLit.m;   // (the lit windows up the towers: on at dusk, see main)
  env.streetLamps = [...(townInfo?.lamps || []), ...roadLamps];
  env.breakables = B.breakables || [];
  env.trafficLights = townInfo?.tlights || [];
  env.city = !!B.isCity;
  // the surface underfoot outdoors: the ground, or what's laid over it (see LIFT)
  // how far off the road a spot is, for a wheel: 0 on a road or in a settlement, 1 out in the
  // wilds (the dunes' soft sand, the forest's roots and stumps, the jungle's swamp)
  { const inPoi = (x, z) => pois.some(p => p.kind !== 'oasis' && Math.hypot(p.x - x, p.z - z) < (p.r || 40) * 0.85);
    env.offroad = (x, z) => { const r = roadM[at(x, z)]; if (r > 0.35) return 0; return inPoi(x, z) ? 0.1 : 1 - r / 0.35; }; }
  env.surfaceAt = (x, z) => {
    const i = Math.round(x + WORLD_HALF), j = Math.round(z + WORLD_HALF);
    return terrain.heightAt(x, z) + (i >= 0 && j >= 0 && i < LN && j < LN ? LIFT[j * LN + i] * 0.01 : 0);
  };
  env.sunLight = key; env.hemiLight = hemiL; env.themeT = T; env.lightDir = sunDir;   // (day and night turn these: daynight.js)
  // the sun's shadow box goes with the camera, stepped a texel at a time so shadow edges don't crawl
  const texel = 96 / 2048;
  env.follow = (p) => {
    const x = Math.round(p.x / texel) * texel, z = Math.round(p.z / texel) * texel, y = Math.round(p.y / texel) * texel;
    const L = env.lightDir; key.target.position.set(x, y, z); key.position.set(x + L.x * 110, y + L.y * 110, z + L.z * 110);
    key.target.updateMatrixWorld();
  };
  env.follow(start);
  // somewhere clear to stand within reach of `from` (for medkits, dropped things)
  env.randomSpot = (minD = 8, tries = 60, from = start) => {
    for (let i = 0; i < tries; i++) {
      const a = R(0, Math.PI * 2), d = R(minD, minD + 30), x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d;
      if (Math.abs(x) > WORLD_HALF - 2 || Math.abs(z) > WORLD_HALF - 2) continue;
      const y = env.groundAt(x, z, 1e4);
      if (env.waterAt?.(x, z) && i < tries - 1) continue;   // (never in the water: a car, a man, a camp)
      if (env.near(x, z, 0.5).some(b => x > b.min.x - 0.4 && x < b.max.x + 0.4 && z > b.min.z - 0.4 && z < b.max.z + 0.4 && b.min.y < y + 1.8 && b.max.y > y + 0.05)) continue;
      return { x, y, z };
    }
    return { x: from.x, y: env.groundAt(from.x, from.z, 1e4), z: from.z };
  };
  env.buildMs = performance.now() - t0;
  return env;
}
