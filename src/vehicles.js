// Vehicles: a four-wheeler and a home-built minicopter. Each is one rigid body (position, velocity,
// orientation, spin) stepped at 240 Hz inside the game's physics: wheels are rays down from the
// suspension mounts with soft springs (the quad leans, squats and bobs the way GTA IV's cars do),
// tyres grip up to a friction circle and slide past it, and points round the frame bump off the
// ground and the level's boxes (so it can roll, land on its side, slide on its roof). The rider is
// the player's own ragdoll, held in a seated pose on the frame.
//
// Frames: a vehicle's own axes are x left, y up, z forward (the same way round as a body's rest
// pose), so the rider's pose can be written in them directly.
import * as THREE from 'three';
import { H } from './physics.js';
import { P } from './body.js';
import { WEAPONS, makeWeaponMesh } from './weapons.js';

const G = 9.81, SUB = 2, h = H / SUB;   // two steps per physics step: 240 a second
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3();
const _vi = new THREE.Vector3(), _v6 = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m3 = new THREE.Matrix3(), _m4 = new THREE.Matrix4(), _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
// off-road, by the lie of the land: grip lost, top speed lost, drag on the wheels
const OFFROAD = { desert: { grip: 0.3, top: 0.55, roll: 0.09 }, jungle: { grip: 0.45, top: 0.65, roll: 0.14 }, forest: { grip: 0.25, top: 0.55, roll: 0.08 }, farm: { grip: 0.12, top: 0.3, roll: 0.04 }, def: { grip: 0.15, top: 0.35, roll: 0.05 } };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const rand = (a, b) => a + Math.random() * (b - a);
const WHEEL_TURN = 2.6;   // (the steering wheel goes round this many times the road wheels' angle)
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const DEAD_IN = { thr: 0, brake: 0.4, steer: 0, hand: 0, pitch: 0, roll: 0, yaw: 0, lift: 0 };
let CHAR = null;
const charMat = () => CHAR || (CHAR = new THREE.MeshStandardMaterial({ color: 0x1c1915, roughness: 0.92, metalness: 0.15 }));

// two machines against each other: the points round each (its hull and its box's corners) pushed out
// of the other's box, with an impulse shared between them by mass and lever
// ---- blood on cars (see bloodSplat)
let _bRay = null, _splatGeo = null, _splatMat = null;
const _bD = new THREE.Vector3(), _bM = new THREE.Matrix4(), _bP = new THREE.Vector3(), _bN = new THREE.Vector3(), _bQ = new THREE.Quaternion(), _bQ2 = new THREE.Quaternion(), _bZ = new THREE.Vector3(0, 0, 1), _bS = new THREE.Vector3(), _bMat = new THREE.Matrix4();
// (a ragged blob, a few drips flung off it: one shape for all, turned and sized each time)
function splatGeo() {
  if (_splatGeo) return _splatGeo;
  const sh = new THREE.Shape(), N = 18;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, r = 0.05 * (0.75 + 0.35 * Math.sin(a * 3 + 1) * Math.sin(a * 5) + (i % 4 === 0 ? 0.25 : 0)); const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const parts = [new THREE.ShapeGeometry(sh)];
  for (let j = 0; j < 4; j++) { const a = j * 1.7 + 0.4, d = 0.07 + j * 0.012, c = new THREE.CircleGeometry(0.008 + 0.004 * (j % 2), 6); c.translate(Math.cos(a) * d, Math.sin(a) * d, 0); parts.push(c); }
  let n = 0; for (const g of parts) n += g.toNonIndexed().attributes.position.count;
  const P = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { const ng = g.toNonIndexed(); P.set(ng.attributes.position.array, o); o += ng.attributes.position.array.length; }
  _splatGeo = new THREE.BufferGeometry(); _splatGeo.setAttribute('position', new THREE.BufferAttribute(P, 3)); _splatGeo.computeVertexNormals();
  return _splatGeo;
}
function splatMat() {
  return _splatMat || (_splatMat = new THREE.MeshStandardMaterial({ color: 0x5a0606, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

export function collideVehicles(A, B) {
  if (A.pos.distanceTo(B.pos) > A.radius + B.radius) return;
  pushPts(A, B); pushPts(B, A);
}
const _cq = new THREE.Quaternion(), _cn = new THREE.Vector3(), _cp = new THREE.Vector3(), _cl = new THREE.Vector3(), _ca = new THREE.Vector3(), _cb = new THREE.Vector3(), _cr = new THREE.Vector3();
function pushPts(A, B) {
  const qi = _cq.copy(B.q).invert(), H3 = B.boxH;
  for (let i = 0; i < A.colPts.length; i++) {
    if (i < A.hull.length && A.hullOff.has(i)) continue;
    const p = A.toWorld(A.colPts[i], _cp);
    const l = _cl.subVectors(p, B.pos).applyQuaternion(qi).sub(B.boxC);
    const px = H3.x - Math.abs(l.x), py = H3.y - Math.abs(l.y), pz = H3.z - Math.abs(l.z);
    if (px <= 0 || py <= 0 || pz <= 0) continue;
    let pen;
    if (px < py && px < pz) { pen = px; _cn.set(Math.sign(l.x), 0, 0); } else if (py < pz) { pen = py; _cn.set(0, Math.sign(l.y), 0); } else { pen = pz; _cn.set(0, 0, Math.sign(l.z)); }
    const n = _cn.applyQuaternion(B.q);
    // apart, by mass
    const mt = A.mass + B.mass, sep = Math.min(pen, 0.15) * 0.5;
    A.pos.addScaledVector(n, sep * B.mass / mt); B.pos.addScaledVector(n, -sep * A.mass / mt);
    const va = A.pointVel(p, _ca), vb = B.pointVel(p, _cb), vr = va.sub(vb), vn = vr.dot(n);
    if (vn >= 0) continue;
    const ra = _cr.subVectors(p, A.pos), ka = _v.crossVectors(ra, n).applyMatrix3(A.Iinv).cross(ra).dot(n);
    const rb = _v2.subVectors(p, B.pos), kb = _v3.crossVectors(rb, n).applyMatrix3(B.Iinv).cross(rb).dot(n);
    const j = -(1.15) * vn / (1 / A.mass + 1 / B.mass + ka + kb);
    const J = _v4.copy(n).multiplyScalar(j);
    // (and a scrape along the faces)
    const vt = vr.addScaledVector(n, -vn), vtl = vt.length();
    if (vtl > 1e-3) J.addScaledVector(vt, -Math.min(0.45 * j, vtl * A.mass * B.mass / mt) / vtl);
    const pc = p.clone();
    A.impulse(J, pc); B.impulse(J.negate(), pc);
    // (how hard it hit: the closing speed there, the lighter machine taking more of it)
    const cs = -vn * 2 / mt;
    A.knock(i < A.hull.length ? i : -1, pc, n, cs * B.mass); B.knock(-1, pc, n.clone().negate(), cs * A.mass);
    A.impact = Math.max(A.impact, j / A.mass); B.impact = Math.max(B.impact, j / B.mass);
  }
}

// ------------------------------------------------------------------ building the models
// parts are gathered per material and merged into one mesh each (a frame of fifty tubes is one draw)
// a door mirror: a stalk out from the body at (x0, y, z), a housing on the end of it turned to face
// back, the glass in its back (s: which side, -1 or 1)
function mirror(K, s, x0, y, z, out = 0.13, mat = 'trim') {
  const xh = s * (Math.abs(x0) + out);
  K.tube([x0, y - 0.03, z + 0.02], [xh - s * 0.05, y - 0.01, z], 0.016, mat);
  K.box(0.17, 0.11, 0.06, mat, xh, y + 0.02, z);
  K.box(0.15, 0.09, 0.006, 'mirror', xh, y + 0.02, z - 0.032);
}
class Kit {
  constructor(mats) { this.mats = mats; this.parts = {}; }
  add(geo, mat, pos, rot, scale) {
    const m = _m4.compose(pos || _v.set(0, 0, 0), rot ? _q.setFromEuler(rot.isEuler ? rot : _e.set(rot[0], rot[1], rot[2])) : _q.identity(), scale || _v2.set(1, 1, 1));
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m); g.deleteAttribute('uv');
    (this.parts[mat] || (this.parts[mat] = [])).push(g);
    return this;
  }
  box(w, hh, d, mat, x, y, z, rot) { return this.add(new THREE.BoxGeometry(w, hh, d), mat, _v3.set(x, y, z), rot); }
  // a tube from a to b ([x, y, z] arrays), radius r
  tube(a, b, r, mat, seg = 7) {
    const A = _v3.set(...a), B = _v4.set(...b), L = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(r, r, L, seg, 1, false);
    _q2.setFromUnitVectors(UP, _v5.subVectors(B, A).normalize());
    const m = _m4.compose(A.clone().add(B).multiplyScalar(0.5), _q2, _v2.set(1, 1, 1));
    const gg = g.toNonIndexed(); gg.applyMatrix4(m); gg.deleteAttribute('uv');
    (this.parts[mat] || (this.parts[mat] = [])).push(gg);
    return this;
  }
  // a run of tubes through the points
  path(pts, r, mat, closed = false) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.tube(pts[i], pts[(i + 1) % pts.length], r, mat); for (const p of pts) this.add(new THREE.SphereGeometry(r * 1.05, 6, 4), mat, _v3.set(...p)); return this; }
  build(group) {
    for (const [k, list] of Object.entries(this.parts)) {
      let n = 0; for (const g of list) n += g.attributes.position.count;
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
      for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; g.dispose(); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, this.mats[k]); m.castShadow = true; m.receiveShadow = true; group.add(m);
    }
    return group;
  }
}
// a side profile ([z, y] points) pushed out w wide across x, edges rounded (fenders, seats, tanks)
function slab(pts, w, bevel = 0.02) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, w - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(w - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);   // (the shape's x becomes forward z, its depth runs across x)
  return g;
}
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.05, ...o });
let MATS = null;
function mats() {
  return MATS || (MATS = {
    plastic: std(0x8c2a1e, { roughness: 0.55 }), plasticD: std(0x5a1a14, { roughness: 0.6 }),
    frame: std(0x1d1e20, { roughness: 0.5, metalness: 0.4 }), steel: std(0x8a8d90, { roughness: 0.35, metalness: 0.7 }),
    rubber: std(0x151515, { roughness: 0.95 }), seat: std(0x262422, { roughness: 0.8 }), rim: std(0x6f6a5c, { roughness: 0.4, metalness: 0.6 }),
    lamp: std(0xffe2b0, { emissive: 0x302810, roughness: 0.2 }), red: std(0x9a1010, { emissive: 0x200000 }),
    tube: std(0x9a5a2a, { roughness: 0.55, metalness: 0.35 }), olive: std(0x5c5a3a, { roughness: 0.65, metalness: 0.2 }),
    blade: std(0x2a2a2a, { roughness: 0.5, metalness: 0.3 }), stripe: std(0xd8b018, { roughness: 0.5 }), glass: new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.35 }),
    disc: new THREE.MeshBasicMaterial({ color: 0x202020, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    mirror: std(0x9aa8b2, { roughness: 0.08, metalness: 0.35, emissive: 0x2c3640 }),
    gauge: std(0xe8e2d0, { roughness: 0.4 }), engine: std(0x3a3b3d, { roughness: 0.45, metalness: 0.6 }),
  });
}
// a chunky tyre on a rim: radius r, width w (axle along x)
function wheelMesh(r, w, M, knobs = true) {
  // (all of a wheel in a few meshes, one per material: tyre and tread, rim, hub, nuts. It was nine
  // draws a wheel, and only the tyre's worth a shadow)
  const g = new THREE.Group(), K = new Kit(M), Z = [0, 0, Math.PI / 2], V = (x, y, z) => new THREE.Vector3(x, y, z);
  K.add(new THREE.CylinderGeometry(r, r, w, 22, 1), 'rubber', V(0, 0, 0), Z);
  if (knobs) {   // tread blocks round the tyre
    const n = 16;
    for (let i = 0; i < n * 2; i++) { const a = (i % n) / n * Math.PI * 2 + (i >= n ? Math.PI / n : 0), sx = i >= n ? -1 : 1; K.add(new THREE.BoxGeometry(w * 0.42, 0.035, 0.05), 'rubber', V(sx * w * 0.24, Math.cos(a) * r, Math.sin(a) * r), [a, 0, 0]); }
  }
  K.add(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w * 1.02, 14, 1), 'rim', V(0, 0, 0), Z);
  K.add(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w * 1.1, 8, 1), 'steel', V(0, 0, 0), Z);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; K.add(new THREE.BoxGeometry(w * 1.05, r * 0.08, r * 0.08), 'frame', V(0, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36)); }
  K.build(g);
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.material === M.rubber; o.receiveShadow = true; } });
  return g;
}

function buildQuad(color = 0x8c2a1e) {
  const c2 = new THREE.Color(color).multiplyScalar(0.62);
  const M = { ...mats(), red: mats().red.clone(), plastic: std(color, { roughness: 0.55 }), plasticD: std(c2.getHex(), { roughness: 0.6 }) }, K = new Kit(M), root = new THREE.Group();
  // frame rails and the cradle
  for (const s of [-1, 1]) {
    K.path([[s * 0.2, -0.22, -0.72], [s * 0.22, -0.24, 0.55], [s * 0.18, -0.02, 0.78], [s * 0.18, 0.18, 0.55]], 0.025, 'frame');
    K.path([[s * 0.2, -0.22, -0.3], [s * 0.2, 0.15, -0.45], [s * 0.2, 0.2, -0.8]], 0.022, 'frame');
    // A-arms out to the wheels (front) and the swingarm (back)
    K.tube([s * 0.2, -0.2, 0.52], [s * 0.4, -0.22, 0.62], 0.018, 'frame').tube([s * 0.2, -0.05, 0.6], [s * 0.4, -0.1, 0.62], 0.018, 'frame');
    K.tube([s * 0.2, -0.2, -0.3], [s * 0.38, -0.2, -0.63], 0.026, 'frame');
    // shocks
    K.tube([s * 0.38, -0.16, 0.62], [s * 0.24, 0.16, 0.5], 0.03, 'steel').tube([s * 0.36, -0.16, -0.6], [s * 0.2, 0.14, -0.42], 0.03, 'steel');
    // footrests
    K.box(0.18, 0.025, 0.36, 'frame', s * 0.32, -0.2, 0.08);
  }
  K.tube([0, -0.22, -0.63], [0, -0.22, -0.63], 0.01, 'frame');
  K.add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), 'steel', _v.set(0, -0.2, -0.63), [0, 0, Math.PI / 2]);   // rear axle
  // engine block and exhaust
  K.box(0.3, 0.3, 0.36, 'engine', 0, -0.06, 0.02).box(0.22, 0.12, 0.2, 'engine', 0, 0.12, 0.08);
  for (let i = 0; i < 4; i++) K.box(0.34, 0.012, 0.3, 'steel', 0, 0.02 + i * 0.05, 0.02);
  K.path([[0.1, 0.05, 0.22], [0.18, -0.1, 0.0], [0.2, 0.0, -0.5], [0.2, 0.08, -0.75]], 0.03, 'steel');
  K.add(new THREE.CylinderGeometry(0.055, 0.055, 0.32, 10), 'steel', _v.set(0.22, 0.1, -0.68), [Math.PI / 2, 0, 0]);
  // fenders: front and back, a long arch over each pair of wheels, with the floorboards under the rider
  const fF = slab([[0.95, 0.05], [0.95, 0.14], [0.8, 0.22], [0.5, 0.26], [0.28, 0.2], [0.18, 0.08], [0.25, 0.04], [0.45, 0.12], [0.7, 0.12], [0.85, 0.05]], 1.05, 0.03);
  K.add(fF, 'plastic');
  const fR = slab([[-0.22, 0.12], [-0.3, 0.22], [-0.5, 0.27], [-0.82, 0.26], [-0.98, 0.18], [-0.98, 0.08], [-0.88, 0.1], [-0.7, 0.16], [-0.45, 0.17], [-0.3, 0.06]], 1.08, 0.03);
  K.add(fR, 'plastic');
  K.box(0.95, 0.03, 0.22, 'plasticD', 0, -0.1, 0.1);
  // the tank and the seat
  K.add(slab([[0.42, 0.18], [0.38, 0.32], [0.2, 0.36], [0.02, 0.32], [0.0, 0.2]], 0.34, 0.04), 'plastic');
  K.add(slab([[0.05, 0.28], [0.02, 0.36], [-0.25, 0.37], [-0.6, 0.36], [-0.72, 0.3], [-0.72, 0.24], [0.05, 0.24]], 0.32, 0.04), 'seat');
  // racks front and back
  for (const [z0, z1, y] of [[0.6, 0.9, 0.3], [-0.55, -0.95, 0.33]]) {
    K.path([[-0.4, y, z0], [-0.4, y, z1], [0.4, y, z1], [0.4, y, z0]], 0.014, 'frame', true);
    for (let i = 1; i < 5; i++) K.tube([-0.4 + i * 0.16, y, z0], [-0.4 + i * 0.16, y, z1], 0.01, 'frame');
  }
  // headlights and the pod
  for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 10), 'lamp', _v.set(s * 0.17, 0.16, 0.95), [Math.PI / 2, 0, 0]);
  K.add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 8), 'red', _v.set(0, 0.24, -0.97), [Math.PI / 2, 0, 0]);
  K.build(root);
  // the handlebar turns with the steering: its own group, pivoting on the steering column
  const bars = new THREE.Group(); bars.position.set(0, 0.42, 0.42); bars.rotation.x = -0.35;
  const BK = new Kit(M);
  BK.tube([0, -0.1, 0], [0, 0.14, 0], 0.022, 'frame').path([[-0.34, 0.2, -0.04], [-0.18, 0.18, 0], [0.18, 0.18, 0], [0.34, 0.2, -0.04]], 0.014, 'steel');
  BK.box(0.16, 0.06, 0.08, 'plasticD', 0, 0.16, 0.02);
  for (const s of [-1, 1]) BK.add(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), 'rubber', _v.set(s * 0.29, 0.195, -0.03), [0, 0, Math.PI / 2]);
  BK.build(bars); root.add(bars);
  return { root, bars, tailLamp: M.red };
}

function buildCopter() {
  const M = mats(), K = new Kit(M), root = new THREE.Group();
  const t = 'tube';
  // the main frame: a welded keel under the seat, up to the mast, forward to the nose wheel
  for (const s of [-1, 1]) {
    K.path([[s * 0.28, -0.32, 0.95], [s * 0.32, -0.34, 0.2], [s * 0.3, -0.34, -0.5], [s * 0.16, -0.12, -0.9]], 0.026, t);
    K.path([[s * 0.28, -0.32, 0.95], [s * 0.2, 0.1, 0.72], [s * 0.18, 0.32, 0.45]], 0.022, t);
    K.tube([s * 0.32, -0.34, 0.2], [s * 0.26, 0.28, 0.1], 0.022, t).tube([s * 0.3, -0.34, -0.5], [s * 0.12, 0.5, -0.32], 0.026, t);
    // the main gear legs out to the wheels
    K.tube([s * 0.3, -0.34, -0.2], [s * 0.72, -0.48, -0.22], 0.03, t).tube([s * 0.3, -0.12, -0.35], [s * 0.7, -0.46, -0.24], 0.022, t);
    // the tail boom: two tubes back to the tail
    K.tube([s * 0.14, -0.12, -0.9], [s * 0.04, 0.05, -2.6], 0.024, t).tube([s * 0.12, 0.45, -0.38], [s * 0.04, 0.1, -2.6], 0.02, t);
  }
  for (const z of [0.95, 0.2, -0.5]) K.tube([-0.3, -0.34, z], [0.3, -0.34, z], 0.022, t);
  for (let i = 0; i < 6; i++) { const z = -1.05 - i * 0.26, w = 0.13 - i * 0.016; K.tube([-w, -0.08 + i * 0.022, z], [w, 0.4 - i * 0.05, z - 0.13], 0.012, t).tube([w, -0.08 + i * 0.022, z], [-w, 0.4 - i * 0.05, z - 0.13], 0.012, t); }
  // the mast up to the rotor head
  K.path([[0, -0.3, -0.42], [0, 0.6, -0.38], [0, 1.57, -0.32]], 0.04, 'steel');
  K.tube([-0.12, 0.5, -0.32], [0, 1.25, -0.33], 0.02, t).tube([0.12, 0.5, -0.32], [0, 1.25, -0.33], 0.02, t);
  // the engine behind the seat, a fuel tank on its back, a belt up the mast
  K.box(0.36, 0.32, 0.34, 'engine', 0, -0.05, -0.62).box(0.42, 0.04, 0.38, 'steel', 0, 0.13, -0.62);
  for (let i = 0; i < 4; i++) K.box(0.44, 0.012, 0.3, 'steel', 0, -0.12 + i * 0.06, -0.62);
  K.add(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 14), 'red', _v.set(0, 0.36, -0.68), [0, 0, Math.PI / 2]);
  K.box(0.07, 0.6, 0.03, 'rubber', 0.1, 0.5, -0.45);
  K.path([[-0.2, -0.05, -0.8], [-0.24, 0.05, -1.0], [-0.24, 0.12, -1.2]], 0.035, 'steel');
  // the seat: a proper bucket on a frame, a harness bar
  K.add(slab([[0.25, -0.12], [0.3, -0.04], [0.05, 0.0], [-0.2, -0.02], [-0.26, -0.1], [0.25, -0.1]], 0.46, 0.04), 'seat');
  K.add(slab([[-0.2, -0.02], [-0.3, 0.55], [-0.24, 0.6], [-0.14, 0.05]], 0.44, 0.04), 'seat');
  K.path([[-0.26, 0.55, -0.32], [-0.26, 0.7, -0.3], [0.26, 0.7, -0.3], [0.26, 0.55, -0.32]], 0.02, t);
  // controls: the cyclic between the knees, a collective lever at the left, pedals
  K.tube([0, -0.32, 0.25], [0, 0.12, 0.34], 0.015, 'steel').add(new THREE.SphereGeometry(0.035, 8, 6), 'rubber', _v.set(0, 0.14, 0.35));
  K.tube([0.28, -0.25, -0.1], [0.3, 0.06, 0.08], 0.015, 'steel').add(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), 'rubber', _v.set(0.3, 0.08, 0.1), [0.6, 0, 0]);
  for (const s of [-1, 1]) K.box(0.08, 0.02, 0.14, 'steel', s * 0.14, -0.3, 0.68, [0.5, 0, 0]);
  // a little instrument pod and a scrap of windscreen
  K.box(0.26, 0.14, 0.08, 'olive', 0, 0.28, 0.6, [-0.3, 0, 0]);
  for (const s of [-1, 1]) K.add(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 12), 'gauge', _v.set(s * 0.06, 0.3, 0.645), [Math.PI / 2 - 0.3, 0, 0]);
  K.add(slab([[0.62, 0.32], [0.58, 0.62], [0.52, 0.66], [0.56, 0.32]], 0.5, 0.005), 'glass');
  // the tail: a fin, and the tail rotor's gearbox
  K.add(slab([[-2.45, 0.05], [-2.62, 0.62], [-2.78, 0.66], [-2.72, 0.05]], 0.03, 0.006), 'olive');
  K.box(0.36, 0.03, 0.18, 'olive', 0, 0.06, -2.55);
  K.add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 8), 'engine', _v.set(-0.06, 0.32, -2.65), [0, 0, Math.PI / 2]);
  K.build(root);
  // the rotor head and blades (spin), the blur disc, the tail rotor
  const rotor = new THREE.Group(); rotor.position.set(0, 1.6, -0.32);   // (tall enough that a man walks under the blades)
  const RK = new Kit(M);
  RK.add(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 10), 'engine').box(0.5, 0.05, 0.1, 'steel', 0, 0.04, 0);
  for (const s of [-1, 1]) { RK.box(3.0, 0.03, 0.2, 'blade', s * 1.75, 0.06, 0, [s * 0.05, 0, 0]); RK.box(0.5, 0.032, 0.205, 'stripe', s * 2.95, 0.061, 0, [s * 0.05, 0, 0]); RK.box(0.3, 0.032, 0.205, 'stripe', s * 2.3, 0.061, 0, [s * 0.05, 0, 0]); }
  RK.build(rotor); root.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3.25, 40), M.disc); disc.rotation.x = -Math.PI / 2; disc.position.set(0, 1.66, -0.32); disc.renderOrder = 2; root.add(disc);
  const tail = new THREE.Group(); tail.position.set(-0.13, 0.32, -2.65);
  const TK = new Kit(M); TK.box(0.02, 0.85, 0.08, 'blade', 0, 0, 0).box(0.022, 0.15, 0.081, 'stripe', 0, 0.36, 0).box(0.022, 0.15, 0.081, 'stripe', 0, -0.36, 0); TK.build(tail); root.add(tail);
  return { root, rotor, disc, tail };
}

// ------------------------------------------------------------------ the rider's seated pose
// limb lengths (rest pose) for the two-bone reach
const LIM = { ua: 0.283, fa: 0.266, th: 0.432, sh: 0.437 };
const TORSO = { [P.HEAD]: [0, 0.70, 0.02], [P.NECK]: [0, 0.47, 0], [P.LSH]: [0.19, 0.43, 0], [P.RSH]: [-0.19, 0.43, 0], [P.LHIP]: [0.1, -0.07, 0], [P.RHIP]: [-0.1, -0.07, 0], [P.PELV]: [0, 0, 0] };
// the middle joint of a limb from a to c, bending toward pole
function reach(a, c, l1, l2, pole, out) {
  const d0 = _v.subVectors(c, a), d = Math.min(d0.length(), l1 + l2 - 1e-3), dir = d0.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const perp = _v2.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, along).addScaledVector(perp, hh);
}

// ------------------------------------------------------------------ the rigid body
// the cars' windows: a dark tint that lamps don't light up (lit glass turned milky white under a street
// lamp, and you couldn't see out of it), a touch of the sky in it, and see-through
const carGlass = () => new THREE.MeshBasicMaterial({ color: 0x2a3640, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: true });
const _bc = { c: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), f: new THREE.Vector3(), n: new THREE.Vector3(), p: new THREE.Vector3() };
const _bal = [0, 0, 0, 0, 0, 0].map(() => new THREE.Vector3());
export class Vehicle {
  constructor(game, kind, x, y, z, yaw) {
    this.game = game; this.kind = kind; this.id = `veh${Vehicle.n = (Vehicle.n || 0) + 1}`;
    const car = !!CAR_DEFS[kind], truck = kind === 'truck' || kind === 'technical' || car;
    const D = this.def = kind === 'heli' ? HELI : car ? CAR_DEFS[kind] : truck ? TRUCK : kind === 'tuktuk' ? TUK : kind === 'scooter' ? SCOOT : QUAD;
    this.bike = kind === 'quad' || kind === 'tuktuk' || kind === 'scooter';
    this.car = car;
    this.truck = truck;
    // (a technical: which gun's on the post, where it's pointing (in the truck's frame), how hot it's run)
    if (kind === 'technical') { this.gunKey = TECH_GUN.guns[Math.floor(Math.random() * TECH_GUN.guns.length)]; this.tYaw = 0; this.tPitch = 0; this.gunCd = 0; this.heat = 0; this.gunner = null; }
    this.mass = D.mass;
    this.Ib = new THREE.Vector3(...D.inertia);
    this.pos = new THREE.Vector3(x, y + D.spawnH, z); this.vel = new THREE.Vector3(); this.w = new THREE.Vector3();
    this.q = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
    this.pp = this.pos.clone(); this.pq = this.q.clone();   // (last step's: drawing blends between)
    this.wheels = D.wheels.map(w => ({ ...w, m: new THREE.Vector3(...w.at), comp: 0, prevComp: 0, contact: false, spin: 0, steerA: 0, n: new THREE.Vector3(0, 1, 0), cp: new THREE.Vector3(), load: 0, slip: 0, last: null }));
    this.hull = D.hull.map(a => new THREE.Vector3(...a));
    this.input = { thr: 0, brake: 0, steer: 0, hand: 0, pitch: 0, roll: 0, yaw: 0, lift: 0 };
    this.steer = 0; this.rider = null; this.rotor = 0; this.col = 0; this.airT = 0; this.rpm = 0; this.upsideT = 0;
    this.impact = 0;
    // the tank: found anywhere from near dry to full; five minutes of hard driving on a full one
    this.fuel = 0.12 + Math.random() * 0.88;
    // damage: hit points, the knocks to be worked off this frame (dents, damage), burning, wrecked
    this.hp = D.hp; this.hits = []; this.burnT = 0; this.dead = false; this.rotorBroken = false; this.hullOff = new Set();
    this.boxC = new THREE.Vector3(...D.box.c); this.boxH = new THREE.Vector3(...D.box.h);
    this.colPts = this.hull.slice();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) this.colPts.push(new THREE.Vector3(sx * this.boxH.x, sy * this.boxH.y, sz * this.boxH.z).add(this.boxC));
    // (and the middles of its edges and faces: a corner alone let one car's side swallow another's nose
    // when no corner of either ended up inside the other)
    for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
      const nz = (sx !== 0) + (sy !== 0) + (sz !== 0); if (nz === 3 || nz === 0) continue;
      this.colPts.push(new THREE.Vector3(sx * this.boxH.x, sy * this.boxH.y * 0.6, sz * this.boxH.z).add(this.boxC));
    }
    // (two more along each side, low, at the doors)
    for (const sx of [-1, 1]) for (const sz of [-0.5, 0.5]) this.colPts.push(new THREE.Vector3(sx * this.boxH.x, -this.boxH.y * 0.3, sz * this.boxH.z).add(this.boxC));
    this.radius = this.boxH.length() + this.boxC.length();
    this.paint = this.paint ?? game.nextPaint ?? (this.bike ? BIKE_PAINT[Math.floor(Math.random() * BIKE_PAINT.length)] : car ? CAR_PAINT[Math.floor(Math.random() * CAR_PAINT.length)] : truck ? TRUCK_PAINT[Math.floor(Math.random() * TRUCK_PAINT.length)] : null);
    const built = kind === 'heli' ? buildCopter() : car ? buildCar(this.paint, kind) : truck ? buildTruck(this.paint, this.gunKey, k => makeWeaponMesh(WEAPONS[k])) : kind === 'tuktuk' ? buildTuk(this.paint) : kind === 'scooter' ? buildScooter(this.paint) : buildQuad(this.paint);
    this.mesh = built.root; this.parts = built; this.lightBar = built.bar || null;
    // headlamps of its own (lit with the headlights on), and where the beams start: the front of the
    // body, low; the back for the glow of the tail lamps
    {
      const base = mats().lamp, own = base.clone(); this.headMat = own;
      this.mesh.traverse(o => { if (!o.isMesh) return; if (o.material === base) o.material = own; else if (Array.isArray(o.material)) o.material = o.material.map(m => m === base ? own : m); });
      const bb = new THREE.Box3().setFromObject(this.mesh), h = bb.max.y - bb.min.y;
      this.lampF = new THREE.Vector3(0, bb.min.y + h * (this.bike ? 0.45 : 0.36), bb.max.z + 0.05); this.lampW = Math.min(0.75, (bb.max.x - bb.min.x) * 0.32);
      this.lampR = new THREE.Vector3(0, bb.min.y + h * 0.3, bb.min.z - 0.55);   // (well back of the tail, so it washes the back and the road evenly instead of lighting up a spare wheel hung there)
      this.lightsSet = null;   // (null: on by themselves after dark; true / false: switched with H)
    }
    this.wheelMeshes = this.wheels.map(w => { const m = wheelMesh(w.r, w.w, mats(), kind === 'quad'); this.mesh.add(m); return m; });
    game.scene.add(this.mesh);
    // the panels that crumple: the merged meshes of the body itself (each keeps where its points
    // started, so no dent goes deeper than dentMax)
    this.skin = this.mesh.children.filter(o => o.isMesh && o !== built.disc);
    // (the details over the body, the grille, the trim, the badges, the lamps, drawn a hair nearer in the
    // depth test: laid flat on a panel they flickered through it. The body's the material with the most of it)
    { const cnt = new Map(); for (const o of this.skin) { const m = o.material; if (m && !Array.isArray(m)) cnt.set(m, (cnt.get(m) || 0) + o.geometry.attributes.position.count); }
      let body = null, bn = 0; for (const [m, n] of cnt) if (n > bn) { bn = n; body = m; }
      this.mesh.traverse(o => { const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || m === body || m.transparent) return; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }); }
    for (const m of this.skin) m.userData.p0 = m.geometry.attributes.position.array.slice();
    this.Iinv = new THREE.Matrix3();
    this.updateInertia();
    this.sync(1);
  }
  // blood on the paint: a drop (or a body) meeting the car leaves a splat right on its skin, where a ray
  // along the way it was going meets it, turned flat to the panel. All of a car's splats are one
  // instanced mesh (one draw), the oldest painted over once there are 90
  bloodSplat(from, dir, size = 0.06) {
    if (!this.skin?.length || this.dead && this.burnt) return false;
    const fr = (performance.now() / 16) | 0;
    if ((this._bsF || 0) === fr && (this._bsN = (this._bsN || 0) + 1) > 6) return false;   // (a few rays a frame, per car)
    if (this._bsF !== fr) { this._bsF = fr; this._bsN = 1; }
    const rc = _bRay || (_bRay = new THREE.Raycaster());
    rc.set(from, _bD.copy(dir).normalize()); rc.far = 1.6;
    const hit = rc.intersectObjects(this.skin, false)[0]; if (!hit || !hit.face) return false;
    let M = this.bloodM;
    if (!M) {
      M = this.bloodM = new THREE.InstancedMesh(splatGeo(), splatMat(), 90); M.count = 0; M.frustumCulled = false; M.renderOrder = 2;
      this.bloodN = 0; this.mesh.add(M);
    }
    // (in the car's own frame: it rides along with it)
    const inv = _bM.copy(this.mesh.matrixWorld).invert();
    const p = _bP.copy(hit.point).applyMatrix4(inv), n = _bN.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).transformDirection(inv);
    p.addScaledVector(n, 0.006);
    _bQ.setFromUnitVectors(_bZ, n); _bQ.multiply(_bQ2.setFromAxisAngle(_bZ, Math.random() * 6.28));
    const k = size * (0.7 + Math.random() * 0.8) * 9;
    const i = this.bloodN++ % 90;
    M.setMatrixAt(i, _bMat.compose(p, _bQ, _bS.set(k * (0.8 + Math.random() * 0.5), k, k))); M.count = Math.min(90, this.bloodN); M.instanceMatrix.needsUpdate = true;
    return true;
  }
  dispose() { this.game.scene.remove(this.mesh); this.game.audio.engineStop?.(this.id); this.game.audio.scrape?.(this.id, 0); this.game.audio.tiresStop?.(this.id); }
  // the solid parts of it, for small things (cases) to land on and bounce off: a local point r from
  // inside one of them gives the way out (local normal) and how far; null if it's clear
  solidAt(l, r, out, prevY = -1e9) {
    const S = this.def.solids || (this.def.solids = [[...this.def.box.c, ...this.def.box.h]]);
    let best = null;
    for (const b of S) {
      const dx = b[3] + r - Math.abs(l.x - b[0]), dy = b[4] + r - Math.abs(l.y - b[1]), dz = b[5] + r - Math.abs(l.z - b[2]);
      if (dx <= 0 || dy <= 0 || dz <= 0) continue;
      let pen = dy, ax = 1; if (dx < pen) { pen = dx; ax = 0; } if (dz < pen) { pen = dz; ax = 2; }
      // (from above, a top wins unless it's well into the side)
      if (l.y > b[1] && (dy < 0.06 || prevY >= b[1] + b[4] + r - 0.01)) { pen = dy; ax = 1; }   // (it came down onto it)
      if (!best || pen < best.pen) best = { pen, ax, sg: Math.sign([l.x - b[0], l.y - b[1], l.z - b[2]][ax]) || 1 };
    }
    if (!best) return null;
    out.set(0, 0, 0).setComponent(best.ax, best.sg);
    return best.pen;
  }
  get name() { return this.kind === 'technical' ? 'TECHNICAL' : this.def.name; }
  // axes of the body, in the world
  axis(i, out) { return out.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0).applyQuaternion(this.q); }
  toWorld(l, out) { return out.copy(l).applyQuaternion(this.q).add(this.pos); }
  yaw() { const f = this.axis(2, _v5); return Math.atan2(f.x, f.z); }
  upright() { return this.axis(1, _v5).y; }
  updateInertia() {
    const R = _m3.setFromMatrix4(_m4.makeRotationFromQuaternion(this.q)), I = this.Ib;
    const D = (this._D || (this._D = new THREE.Matrix3())).set(1 / I.x, 0, 0, 0, 1 / I.y, 0, 0, 0, 1 / I.z);
    const Rt = (this._Rt || (this._Rt = new THREE.Matrix3())).copy(R).transpose();
    this.Iinv.copy(R).multiply(D).multiply(Rt);
  }
  // a push F (N) at world point p over dt: changes velocity and spin
  impulse(J, p) {
    this.vel.addScaledVector(J, 1 / this.mass);
    const r = _vi.subVectors(p, this.pos), tq = r.cross(J);
    this.w.add(tq.applyMatrix3(this.Iinv));
  }
  pointVel(p, out) { return out.subVectors(p, this.pos).crossVectors(this.w, out).add(this.vel); }

  // ---- one physics step (H), in SUB smaller ones
  step() {
    this.pp.copy(this.pos); this.pq.copy(this.q);
    // (traffic far from you isn't simulated: it slides along its lane on rails, see DriverBrain.glideStep)
    if (this.glide) { this.glide(H); return; }
    // (a scooter keeps itself up: a hand on the bars, leaning into the turn, till it's down for good)
    if (this.def.balance && !this.dead) {
      const up = this.axis(1, _bal[0]), f = this.axis(2, _bal[1]), rt = this.axis(0, _bal[2]);
      if (up.y > 0.3) {
        const sp = this.vel.dot(f), lean = clamp((this.input.steer || 0) * Math.min(1, Math.abs(sp) / 9) * 0.42, -0.42, 0.42);
        const rh = _bal[3].set(rt.x, 0, rt.z).normalize(), tgt = _bal[4].set(0, Math.cos(lean), 0).addScaledVector(rh, Math.sin(lean));
        const k = _bal[5].crossVectors(up, tgt).dot(f), wf = this.w.dot(f);
        this.w.addScaledVector(f, (k * 45 - wf * 8) * H);
      }
    }
    // parked and settled: nobody in it, nothing moving it, a second and more without stirring, so it
    // sleeps (the town's parked cars cost nothing). A knock (another car, a shot, a blast) changes its
    // speed, which wakes it
    const idle = !this.rider && !this.gunner && !this.ai && !this.hits.length && this.vel.lengthSq() < 0.0081 && this.w.lengthSq() < 0.0036 && this.impact < 0.5;
    this.restT = idle ? (this.restT || 0) + H : 0;
    if (this.restT > 1.5) { this.vel.set(0, 0, 0); this.w.set(0, 0, 0); return; }
    for (let s = 0; s < SUB; s++) this.sub();
  }
  sub() {
    const env = this.game.env, D = this.def, m = this.mass, I = this.dead ? DEAD_IN : this.input;
    this.updateInertia();
    // burning fuel while someone's at the wheel: hard on the throttle fifteen minutes a tank, idling a trickle
    if (this.rider && this.rider === this.game.player && !this.dead && this.fuel > 0) {
      const work = this.kind === 'heli' ? 0.35 + 0.65 * this.rotor : 0.07 + 0.93 * Math.abs(I.thr);
      this.fuel = Math.max(0, this.fuel - work * h / 900);
    }
    // gravity and air
    this.vel.y -= G * h;
    const sp = this.vel.length();
    if (sp > 0.01) this.vel.multiplyScalar(Math.max(0, 1 - D.drag * sp * h / m));
    this.w.multiplyScalar(Math.max(0, 1 - D.angDamp * h));
    // in the water: dragged, half held up, and an engine under it drowns
    const wat = env.waterAt?.(this.pos.x, this.pos.z);
    if (wat && this.pos.y < wat.y + 0.3) {
      const k = clamp((wat.y + 0.3 - this.pos.y) / 0.8, 0, 1);
      // (a pond: you plough through it, slowed, throwing water; a river's too deep and the engine drowns)
      const dk = wat.pond ? 0.55 : 1.8;
      this.vel.multiplyScalar(1 - Math.min(1, dk * k * h)); this.w.multiplyScalar(1 - Math.min(1, 2 * k * h));
      this.vel.y += G * (wat.pond ? 0.25 : 0.55) * k * h;
      if (k > 0.75 && this.kind !== 'heli' && !wat.pond) this.drowned = true;
    }
    const up = this.axis(1, new THREE.Vector3()), fwd = this.axis(2, new THREE.Vector3()), left = this.axis(0, new THREE.Vector3());
    // ---- wheels
    let onGround = 0;
    const steerMax = D.steer * (1 - (D.steerFade ?? 0.72) * clamp(sp / 20, 0, 1));
    this.steer += (I.steer * steerMax - this.steer) * Math.min(1, h * 5);
    for (const w of this.wheels) {
      if (w.gone) { w.contact = false; continue; }
      const mount = this.toWorld(w.m, _v3.clone()), down = _v.copy(up).negate();
      const L = w.rest + w.r;
      const hit = env.raycast(mount, down.clone(), L + 0.02);
      w.prevComp = w.comp; const was = w.contact;
      if (!hit || hit.t > L) { w.contact = false; w.comp = Math.max(0, w.comp - h * 3); w.spin += (w.drive ? I.thr * 30 : -w.spin * 0.5) * h; continue; }
      w.contact = true; onGround++;
      const x = L - hit.t; w.comp = x;
      const n = w.n.copy(hit.normal || UP); if (n.y < 0.3) n.set(0, 1, 0);
      const cp = w.cp.copy(mount).addScaledVector(down, hit.t);
      // (coming down onto it after a while in the air: how hard, for the thump of landing (see main))
      if (!was && this.airT > 0.15) this.landV = Math.max(this.landV || 0, -this.pointVel(cp, _v6).dot(n));
      let Fs = w.k * x + w.c * (x - w.prevComp) / h;
      if (x > w.travel) Fs += w.k * 10 * (x - w.travel);   // (the bump stop)
      Fs = Math.max(0, Fs) * Math.max(0, up.dot(n));
      w.load = Fs;
      // the tyre: the way it's pointing, across it, both in the ground's plane
      const wa = (w.steer ? this.steer : 0) + (w.bent || 0) * 0.5; w.steerA = wa;
      const wf = _v2.copy(fwd).multiplyScalar(Math.cos(wa)).addScaledVector(left, Math.sin(wa));
      wf.addScaledVector(n, -wf.dot(n)).normalize();
      const ws = _v4.crossVectors(n, wf).normalize();   // (points left)
      const vp = this.pointVel(cp, _v5);
      const vL = vp.dot(wf), vS = vp.dot(ws);
      // off the road the going's hard: sand that bogs you down, a swamp that sucks at the wheels,
      // forest floor all roots and ruts. A quad copes better than a car, a car better than a truck
      const off = env.offroad ? (w._offT = (w._offT || 0) - 1) <= 0 ? (w._offT = 6, w._off = env.offroad(cp.x, cp.z)) : w._off : 0;
      const OF = OFFROAD[env.themeT?.veg] || OFFROAD.def, ok = this.bike ? 0.35 : this.truck && !this.car ? 1.15 : 1;
      const mu = w.grip * (env.terrain ? 0.95 : 1.05) * (1 - off * OF.grip * ok);
      // drive and brakes along the tyre
      let Fl = 0;
      const dir = Math.sign(I.thr);
      if (w.drive && I.thr !== 0 && !(I.hand && w.hand)) {
        const P = D.power * Math.abs(I.thr) * (this.hp < D.hp * 0.25 ? 0.55 : 1) * (this.drowned ? 0 : 1) * (this.fuel > 0 ? 1 : 0), f = Math.min(D.maxForce, P / Math.max(2, Math.abs(vL)));
        const vmax = dir > 0 ? D.vmax : D.vrev;   // (no top-speed cap off the road: the ground's grip and drag are enough)
        if (!this.manual) Fl += dir * f * w.drive * (vL * dir > vmax ? 0 : 1);
        else if (this.gear) {
          // (the manual box: the throttle pushes the way the gear goes, hard in the low ones; each gear
          // tops out at its own speed (the limiter), and a high gear from too slow just bogs)
          const g = this.gear, gd = g < 0 ? -1 : 1, top = this.gearTop(g), vr = vL * gd;
          let fg = Math.min(D.maxForce * (g < 0 ? 1 : GEAR_PULL[g - 1]), P / Math.max(2, Math.abs(vL)));
          if (g > 1 && vr < top * 0.3) fg *= Math.max(0.15, vr / (top * 0.3));
          Fl += gd * fg * w.drive * (vr > top ? 0 : 1);
        }
      }
      if (I.brake > 0) Fl += -clamp(vL * m * 0.25 / h / this.wheels.length, -1, 1) * D.brakeF * I.brake / this.wheels.length * 4;
      if (I.hand && w.hand) Fl = -clamp(vL * 4, -1, 1) * mu * Fs * 0.9;
      Fl += -clamp(vL * 3, -1, 1) * Fs * (D.roll + off * OF.roll * ok);   // (rolling resistance; heavy off the road)
      if (D.coast && w.drive && I.thr === 0 && !(I.brake > 0)) Fl += -clamp(vL / 5, -1, 1) * Fs * D.coast * 2;   // (off the gas: the engine holding it back, so it slows, even downhill)
      // grip across the tyre: whatever stops the slide, up to what the tyre can take
      const mS = m / this.wheels.length;
      let Fsd = -vS * mS / h * 0.35;
      const latMu = mu * (I.hand && w.hand ? 0.45 : 1);
      // the friction circle: drive, brake and grip share what the tyre has
      const cap = latMu * Fs, tot = Math.hypot(Fl, Fsd);
      if (tot > cap) { const k = cap / tot; Fl *= k; Fsd *= k; w.slip = 1 - k; } else w.slip = 0;
      w.Fl = Fl; w.Fs = Fsd; w.vS = vS; w.vL = vL;
      // (applied a little above the ground, toward the hub: less of a tipping lever than at the
      // contact patch, so the body leans into corners without flipping at the first one)
      // (the weight on the spring at the contact patch; drive and grip applied part way up toward the
      // height of the centre of mass: less of a lever than down at the ground, so it squats, dives
      // and leans into corners without wheelieing over or flipping at the first bend)
      const toCom = _v3.subVectors(this.pos, cp).dot(up);
      this.impulse(_v.copy(n).multiplyScalar(Fs * h), cp);
      this.impulse(_v.copy(wf).multiplyScalar(Fl * h), _v3.copy(cp).addScaledVector(up, toCom * D.leverL));
      this.impulse(_v.copy(ws).multiplyScalar(Fsd * h), _v3.copy(cp).addScaledVector(up, toCom * D.leverK));
      w.spin = vL / w.r;
    }
    // anti-roll bars: a wheel pressed further in than its partner across the axle lifts that side
    // and lets the other down, so it leans in a corner but doesn't fall over
    if (D.arb) for (const [a, b] of D.axles) {
      const A = this.wheels[a], B = this.wheels[b];
      if (!A.contact && !B.contact) continue;
      const F = D.arb * ((A.contact ? A.comp : 0) - (B.contact ? B.comp : 0)) * h;
      this.impulse(_v.copy(up).multiplyScalar(F), this.toWorld(A.m, _v3));
      this.impulse(_v.copy(up).multiplyScalar(-F), this.toWorld(B.m, _v3));
    }
    this.onGround = onGround;
    this.airT = onGround ? 0 : this.airT + h;
    // ---- flying (the minicopter) or a touch of control in the air (the quad)
    if (this.kind === 'heli') this.fly(up, fwd, left, onGround, I);
    else if (!onGround && this.rider && this.airT < 1) {
      // (a little lean of the body to tip the nose, for the first second off the ground only, and
      // slow: gravity's doing most of the work. It used to nosedive the moment it left a ramp)
      const k = 1 - this.airT;
      const tq = _v.copy(left).multiplyScalar(I.pitch * 0.32 * k * this.Ib.x).addScaledVector(up, I.steer * 0.5 * k * this.Ib.y).multiplyScalar(h);
      this.w.add(tq.applyMatrix3(this.Iinv));
    }
    // ---- integrate
    this.pos.addScaledVector(this.vel, h);
    const wl = this.w.length();
    if (wl > 1e-6) { _q.setFromAxisAngle(_v.copy(this.w).multiplyScalar(1 / wl), wl * h); this.q.premultiply(_q).normalize(); }
    // ---- the frame against the ground and the boxes
    this.contacts(env);
    if (!Number.isFinite(this.pos.x + this.pos.y + this.pos.z + this.vel.x + this.vel.y + this.vel.z + this.w.x + this.w.y + this.w.z)) {
      this.pos.copy(this.pp); this.pos.y += 0.5; this.vel.set(0, 0, 0); this.w.set(0, 0, 0); this.q.set(0, 0, 0, 1);
    }
  }
  fly(up, fwd, left, onGround, I) {
    const D = this.def, m = this.mass;
    const on = !!this.rider && !this.dead && !this.rotorBroken && this.fuel > 0;
    this.rotor = this.rotorBroken ? 0 : clamp(this.rotor + (on ? h / 3.5 : -h / 9), 0, 1);
    if (this.rotorBroken || this.dead) { this.col = 0; this.load = 0; return; }
    // the collective: W/Space up, S/Ctrl down; let go and it holds its height (it works the lever
    // against any climb or sink); on the ground it settles low, so the machine sits
    const vy = this.vel.y;
    // (set down: it stays down, through any bounce, until you lift again)
    if (I.lift > 0) this.parked = false; else if (onGround && (I.lift < 0 || this.col < 0.9)) this.parked = true;
    const want = I.lift > 0 ? 1.55 : I.lift < 0 ? 0.12 : this.parked ? 0.45 : clamp(1 - vy * 0.14, 0.55, 1.4);
    this.col += (want - this.col) * Math.min(1, h * (I.lift ? 2.5 : 4));
    const s = this.rotor * this.rotor;
    // (holding height, it puts on a little more lift as it tips, but not without limit: a steep dive sinks)
    const hold = !I.lift ? 1 / Math.max(0.78, up.y) : 1;
    const T = s * m * G * this.col * hold;
    this.vel.addScaledVector(up, T / m * h);
    // the air: a drag on climbing and sinking (it no longer takes an age to come down)
    this.vel.y -= this.vel.y * Math.min(1, 0.45 * s * h);
    // attitude. The mouse turns the machine itself (nose down, roll), as far as you move it, smoothed
    // over a quarter second; nothing stops it at an angle, so it'll loop or go into the ground if you
    // make it. A/D are the pedals; banked and moving, it swings round into the turn. Leave the mouse
    // alone half a second and it eases itself level (unless it's well over: that's on you); holding
    // the right button keeps it just as it is
    if (this.rotor > 0.25) {
      const C = this.cmd || (this.cmd = { p: 0, r: 0, idle: 9, lock: false });
      const rp = C.p * 4.5, rr = C.r * 4.5; C.p -= rp * h; C.r -= rr * h;
      const fsp = this.vel.dot(fwd), roll = Math.asin(clamp(left.y, -1, 1));
      const yawRate = C.lock ? 0 : -I.yaw * 1.1 - roll * 0.55 * clamp(fsp / 14, 0, 1);
      const wd = _v.copy(left).multiplyScalar(rp).addScaledVector(fwd, rr).addScaledVector(up, yawRate);
      const tilt = Math.acos(clamp(up.y, -1, 1));
      if (!C.lock && tilt < 1.1) {
        // (back toward level: the bank soon, the nose only slowly and after a while, so a dive you've
        // set holds long enough to fly on it; sat on the ground, both at once)
        const pitch = Math.asin(clamp(fwd.y, -1, 1));
        const gr = onGround ? 2.5 : C.idle > 0.8 ? 0.9 : 0, gp = onGround ? 2.5 : C.idle > 2.5 ? 0.3 : 0;
        wd.addScaledVector(fwd, -roll * gr).addScaledVector(left, pitch * gp);
      }
      // (the spin it wants, eased toward: loose in the air, firmer sat on the ground)
      const err = wd.sub(this.w), k = Math.min(1, (onGround ? 8 : 3.2) * h) * this.rotor;
      this.w.addScaledVector(err, k);
      C.idle += h;
    }
    this.load = clamp((this.col - 0.5) / 1.1, 0, 1);
  }
  // points round the frame: pushed out of the ground and the boxes, with a bounce and friction
  contacts(env) {
    const D = this.def;
    let big = 0;
    for (let hi = 0; hi < this.hull.length; hi++) {
      if (this.hullOff.has(hi)) continue;
      const l = this.hull[hi], p = this.toWorld(l, _v3.clone());
      let pen = 0; const n = _v2;
      const gy = env.floorAt(p.x, p.z);
      if (p.y < gy) { pen = gy - p.y; if (env.terrain) n.copy(env.terrain.normalAt(p.x, p.z)); else n.set(0, 1, 0); pen *= n.y; }
      for (const b of env.near(p.x, p.z, 0.05)) { if (b.car) continue;
        if (p.x < b.min.x || p.x > b.max.x || p.y < b.min.y || p.y > b.max.y || p.z < b.min.z || p.z > b.max.z) continue;
        // (a street lamp met at speed: snapped off, not a wall)
        if (b.lamp && env.breakLamp && this.kind !== 'heli' && this.vel.length() > 3.5) { env.breakLamp(b, this, p); continue; }
        if (b.tl && env.breakTL && this.kind !== 'heli' && this.vel.length() > 3.5) { env.breakTL(b, this, p); continue; }
        if (b.brk && env.breakThing && this.kind !== 'heli' && this.vel.length() > 2.5) { env.breakThing(b, this, p); continue; }   // (a fence, a bale, a bench: through it)
        const d = [p.x - b.min.x, b.max.x - p.x, p.y - b.min.y, b.max.y - p.y, p.z - b.min.z, b.max.z - p.z];
        let mi = 0; for (let i = 1; i < 6; i++) if (d[i] < d[mi]) mi = i;
        if (d[mi] > pen) { pen = d[mi]; n.set(mi === 0 ? -1 : mi === 1 ? 1 : 0, mi === 2 ? -1 : mi === 3 ? 1 : 0, mi === 4 ? -1 : mi === 5 ? 1 : 0); }
      }
      const lx = env.hx - 0.05, lz = env.hz - 0.05;
      if (Math.abs(p.x) > lx && Math.abs(p.x) - lx > pen) { pen = Math.abs(p.x) - lx; n.set(-Math.sign(p.x), 0, 0); }
      if (Math.abs(p.z) > lz && Math.abs(p.z) - lz > pen) { pen = Math.abs(p.z) - lz; n.set(0, 0, -Math.sign(p.z)); }
      if (pen <= 0) continue;
      // (a blade tip into anything at all, spinning: that's the rotor gone)
      if (this.def.tips != null && hi >= this.def.tips && hi < this.def.tips + this.def.tipsN && this.rotor > 0.35 && !this.rotorBroken) this.rotorStrike = p.clone();
      const r = _v.subVectors(p, this.pos), vp = this.pointVel(p, _v4.clone()), vn = vp.dot(n);
      // push it back out (part of the way each step: no jolt)
      this.pos.addScaledVector(n, Math.min(pen, 0.2) * 0.35);
      if (vn >= 0) continue;
      const rn = _v5.crossVectors(r, n).applyMatrix3(this.Iinv).cross(r);
      const kN = 1 / this.mass + n.dot(rn);
      const j = -(1 + D.bounce) * vn / kN;
      big = Math.max(big, j / this.mass);
      this.knock(hi, p, n, j / this.mass);
      const J = n.clone().multiplyScalar(j);
      // sliding: friction against it, no more than stops it
      const vt = vp.addScaledVector(n, -vn), vtl = vt.length();
      // the frame dragged along the ground or a wall: a trail of sparks off it
      this.scrapeV = Math.max(this.scrapeV || 0, vtl);   // (for the grinding sound: see main)
      if (vtl > 2.5 && this.kind !== 'heli') { const now = performance.now(); if (now - (this._scrT || 0) > 45) { this._scrT = now; this.game.gunfire?.spark(p, n, Math.round(3 + Math.min(10, vtl)), 0.5 + Math.min(1, vtl * 0.08)); } }
      if (vtl > 1e-4) {
        const t = vt.multiplyScalar(1 / vtl);
        const rt = _v5.crossVectors(r, t).applyMatrix3(this.Iinv).cross(r), kT = 1 / this.mass + t.dot(rt);
        J.addScaledVector(t, -Math.min(D.scrape * j, vtl / kT));
      }
      this.impulse(J, p); this.nHull = (this.nHull || 0) + 1;
    }
    big = Math.max(big, this.bodyContacts(env));
    this.impact = Math.max(this.impact, big);
  }
  // the body as a whole box against the world's boxes. The hull points alone miss anything that
  // lands between them (a post or a pole met square in the middle of the bumper or a door: it went
  // through until a corner caught it), so the body's box is tried against every box near it too:
  // overlap found on the ground plane (the four sides of each), pushed out the shallowest way, and
  // hit at the corner that went in deepest. Floors and kerbs low enough to drive up onto are left to
  // the wheels and hull points
  bodyContacts(env) {
    const D = this.def; if (!D.box || this.kind === 'heli') return 0;
    const C = this.toWorld(this.boxC, _bc.c), R = this.axis(0, _bc.r), U = this.axis(1, _bc.u), F = this.axis(2, _bc.f);
    if (U.y < 0.5) return 0;   // (on its side or roof: the hull points have it)
    const hx = this.boxH.x, hy = this.boxH.y, hz = this.boxH.z;
    const ey = Math.abs(R.y) * hx + Math.abs(U.y) * hy + Math.abs(F.y) * hz, yLo = C.y - ey, yHi = C.y + ey;
    // the footprint's axes on the ground plane
    const rl = Math.hypot(R.x, R.z) || 1, fl = Math.hypot(F.x, F.z) || 1;
    const ax = [[1, 0], [0, 1], [R.x / rl, R.z / rl], [F.x / fl, F.z / fl]];
    const Rx = R.x * hx, Rz = R.z * hx, Fx = F.x * hz, Fz = F.z * hz;
    const mvx = this.pos.x - this.pp.x, mvz = this.pos.z - this.pp.z;   // (how far it's come this step)
    let big = 0;
    for (const b of env.near(C.x, C.z, Math.hypot(hx, hz) + 0.3)) { if (b.car) continue;
      if (b.max.y < yLo + 0.38 || b.min.y > yHi || b.noVeh) continue;
      if (b.lamp && env.breakLamp && this.vel.length() > 3.5) { const bxc = (b.min.x + b.max.x) / 2, bzc = (b.min.z + b.max.z) / 2; if (Math.abs((bxc - C.x) * R.x + (bzc - C.z) * R.z) < hx + 0.1 && Math.abs((bxc - C.x) * F.x + (bzc - C.z) * F.z) < hz + 0.1) env.breakLamp(b, this, new THREE.Vector3(bxc, C.y, bzc)); continue; }
      const bx = (b.min.x + b.max.x) / 2, bz = (b.min.z + b.max.z) / 2, wx = (b.max.x - b.min.x) / 2, wz = (b.max.z - b.min.z) / 2;
      // (which way it came in from matters: at speed a thin post is well inside by the time it's found,
      // and its shallowest way out is then sideways or straight on through. So the sides it was still
      // clear of a step ago are the ones it's pushed back out of; the shallowest of all only failing that)
      let pen = Infinity, ai = -1, sg = 1, penC = Infinity, aiC = -1, sgC = 1, sep = false;
      for (let i = 0; i < 4; i++) {
        const [a0, a1] = ax[i];
        const rA = Math.abs(Rx * a0 + Rz * a1) + Math.abs(Fx * a0 + Fz * a1), rB = wx * Math.abs(a0) + wz * Math.abs(a1);
        const d = (C.x - bx) * a0 + (C.z - bz) * a1, o = rA + rB - Math.abs(d);
        if (o <= 0) { ai = -2; break; }
        const dp = d - (mvx * a0 + mvz * a1), op = rA + rB - Math.abs(dp);
        if (op <= 0.02) { sep = true; if (o < penC) { penC = o; aiC = i; sgC = dp >= 0 ? 1 : -1; } }
        if (o < pen) { pen = o; ai = i; sg = d >= 0 ? 1 : -1; }
      }
      if (ai < 0) continue;
      if (sep) { pen = penC; ai = aiC; sg = sgC; }
      const n = _bc.n.set(ax[ai][0] * sg, 0, ax[ai][1] * sg);
      // where it went in: a corner of the body into a side of the box, or a corner of the box into
      // a side of the body
      const p = _bc.p;
      if (ai < 2) {
        let best = Infinity;
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = C.x + sx * Rx + sz * Fx, z = C.z + sx * Rz + sz * Fz, d = x * n.x + z * n.z; if (d < best) { best = d; p.set(x, 0, z); } }
      } else {
        let best = -Infinity;
        for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) { const d = x * n.x + z * n.z; if (d > best) { best = d; p.set(x, 0, z); } }
      }
      p.y = Math.min(C.y, (Math.max(yLo, b.min.y) + Math.min(yHi, b.max.y)) / 2);
      big = Math.max(big, this.hitAt(-1, p, n, pen, 0.8));
    }
    return big;
  }
  // a point of the frame in something: pushed back out along n, and an impulse there that stops it
  // going further in (with a little bounce), and friction along the surface
  hitAt(hi, p, n, pen, push = 0.35) {
    const D = this.def;
    const r = _v.subVectors(p, this.pos), vp = this.pointVel(p, _v4.clone()), vn = vp.dot(n);
    this.pos.addScaledVector(n, Math.min(pen, 0.3) * push);
    if (vn >= 0) return 0;
    const rn = _v5.crossVectors(r, n).applyMatrix3(this.Iinv).cross(r);
    const j = -(1 + D.bounce) * vn / (1 / this.mass + n.dot(rn));
    this.knock(hi, p, n, j / this.mass);
    const J = n.clone().multiplyScalar(j);
    const vt = vp.addScaledVector(n, -vn), vtl = vt.length();
    this.scrapeV = Math.max(this.scrapeV || 0, vtl);
    if (vtl > 2.5) { const now = performance.now(); if (now - (this._scrT || 0) > 45) { this._scrT = now; this.game.gunfire?.spark(p, n, Math.round(3 + Math.min(10, vtl)), 0.6); } }
    if (vtl > 1e-4) {
      const t = vt.multiplyScalar(1 / vtl);
      const rt = _v5.crossVectors(r, t).applyMatrix3(this.Iinv).cross(r), kT = 1 / this.mass + t.dot(rt);
      J.addScaledVector(t, -Math.min(D.scrape * j, vtl / kT));
    }
    this.impulse(J, p); this.nHull = (this.nHull || 0) + 1;
    return j / this.mass;
  }
  // a knock at world point p, pushing along n (out of whatever it hit), changing the speed there by dv:
  // kept to be turned into damage and a dent (see takeHits); the blades hitting anything snap
  knock(hi, p, n, dv) {
    if (this.def.tips != null && hi >= this.def.tips && hi < this.def.tips + this.def.tipsN && this.rotor > 0.35 && !this.rotorBroken) this.rotorStrike = p.clone();
    if (dv > 4 && this.hits.length < 12) this.hits.push({ p: p.clone(), n: n.clone(), dv });
  }
  // damage to the machine: smoke at half, a fire at nothing, and then it goes up (see main)
  hurt(amount) {
    if (this.dead || !(amount > 0)) return;
    this.hp -= amount;
    if (this.hp <= 0 && !this.burnT) { this.hp = 0; this.burnT = 0.001; }
  }
  // crumple the panels round world point p, pushed along dir (into the machine), up to depth
  // (the body's panels, the first time it's dented, cut into small triangles, so a dent has points
  // to push in and folds the panel instead of nudging a corner; until then it stays cheap)
  tessellate() {
    if (this._tess) return; this._tess = true;
    for (const m of this.skin) {
      const g0 = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, names = Object.keys(g0.attributes).filter(n => n !== 'normal');
      const src = names.map(n => g0.attributes[n]), out = names.map(() => []), MAX2 = 0.17 * 0.17;
      const P = g0.attributes.position, tri = (a, b, c, dep) => {
        // (split the longest edge in two until every edge is short)
        const L = (u, v) => (u.p[0] - v.p[0]) ** 2 + (u.p[1] - v.p[1]) ** 2 + (u.p[2] - v.p[2]) ** 2;
        const ab = L(a, b), bc = L(b, c), ca = L(c, a), mx = Math.max(ab, bc, ca);
        if (mx < MAX2 || dep > 9) { for (const v of [a, b, c]) v.vals.forEach((arr, k) => out[k].push(...arr)); return; }
        const mid = (u, v) => ({ p: u.p.map((x, k) => (x + v.p[k]) / 2), vals: u.vals.map((arr, k) => arr.map((x, j) => (x + v.vals[k][j]) / 2)) });
        if (mx === ab) { const d = mid(a, b); tri(a, d, c, dep + 1); tri(d, b, c, dep + 1); }
        else if (mx === bc) { const d = mid(b, c); tri(a, b, d, dep + 1); tri(a, d, c, dep + 1); }
        else { const d = mid(c, a); tri(a, b, d, dep + 1); tri(d, b, c, dep + 1); }
      };
      const vert = (i) => { const vals = src.map(A => { const r = []; for (let j = 0; j < A.itemSize; j++) r.push(A.array[i * A.itemSize + j]); return r; }); return { i, p: vals[names.indexOf('position')], vals }; };
      for (let i = 0; i < P.count; i += 3) tri(vert(i), vert(i + 1), vert(i + 2), 0);
      const g = new THREE.BufferGeometry();
      names.forEach((n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[k], src[k].itemSize)));
      g.computeVertexNormals(); g.computeBoundingSphere();
      m.geometry.dispose(); m.geometry = g; m.userData.p0 = g.attributes.position.array.slice();
    }
  }
  dent(p, dir, depth, R = 0.45) {
    this.tessellate();
    const L = _v.subVectors(p, this.pos).applyQuaternion(_q.copy(this.q).invert()), Ld = _v2.copy(dir).applyQuaternion(_q).normalize();
    // (pulled in toward the middle a little, so a knock on a wheel still finds the body above it)
    L.lerp(_v3.copy(this.boxC), 0.15);
    const R2 = R * R, mx = this.def.dentMax * 2;
    for (const m of this.skin) {
      const A = m.geometry.attributes.position, a = A.array, p0 = m.userData.p0;
      let any = false;
      for (let i = 0; i < a.length; i += 3) {
        const dx = a[i] - L.x, dy = a[i + 1] - L.y, dz = a[i + 2] - L.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R2) continue;
        // (crumpled, not a smooth bowl)
        // (smooth ripples ~10 cm across, so the layers of one panel move together and fold as one sheet, not poke through each other)
        const hn = 0.5 + 0.25 * (Math.sin(p0[i] * 13 + p0[i + 2] * 7) + Math.sin(p0[i + 1] * 17 - p0[i + 2] * 9)); const k = (1 - Math.sqrt(d2) / R) ** 2 * depth * (0.7 + 0.6 * hn);
        let x = a[i] + Ld.x * k, y = a[i + 1] + Ld.y * k, z = a[i + 2] + Ld.z * k;
        const ox = x - p0[i], oy = y - p0[i + 1], oz = z - p0[i + 2], ol = Math.hypot(ox, oy, oz);
        if (ol > mx) { const f = mx / ol; x = p0[i] + ox * f; y = p0[i + 1] + oy * f; z = p0[i + 2] + oz * f; }
        a[i] = x; a[i + 1] = y; a[i + 2] = z; any = true;
      }
      if (any) { A.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); }
    }
    // a hard knock by a wheel bends it (the machine pulls that way) or, harder still, tears it off
    for (const w of this.wheels) {
      if (w.gone) continue;
      const d = _v3.copy(w.m).sub(L).length();
      if (d < 0.5 && depth > 0.06) { w.bent = (w.bent || 0) + depth * (Math.random() < 0.5 ? -0.8 : 0.8); if (depth > 0.16 && Math.random() < 0.35) this.loseWheel(w, Ld); }
    }
  }
  gearTop(g) { return g < 0 ? this.def.vrev : g > 0 ? this.def.vmax * GEAR_TOP[g - 1] : 0; }
  // the knocks since last frame: damage (and the rider feels it) and dents
  takeHits() {
    let worst = 0;
    for (const k of this.hits) {
      worst = Math.max(worst, k.dv);
      this.hurt((k.dv - 4.5) * 7);
      this.crashFx(k.p, k.n, k.dv);
      this.dent(k.p, k.n, clamp((k.dv - 3.5) * 0.04, 0, 0.38), 0.4 + clamp(k.dv * 0.03, 0, 0.45));
    }
    this.hits.length = 0;
    return worst;
  }
  // a knock hard enough to dent: sparks off the metal, bits of panel and frame thrown off, a puff of
  // dust and grit (and glass, on a really big one), more the harder it hit
  crashFx(p, n, dv) {
    const G = this.game, s = clamp((dv - 4) / 8, 0.2, 2.5), D = G.debris;
    const now = performance.now(); if (now - (this._fxT || 0) < 60 && s < 1) return; this._fxT = now;
    G.gunfire?.spark(p, n, Math.round(6 + 10 * s), 0.8 + 0.4 * s, 1 + 0.3 * s);
    const cols = this.skin.map(m => m.material?.color).filter(Boolean);
    for (let i = 0, N = Math.round(4 + 16 * s); i < N; i++) {
      const v = n.clone().multiplyScalar(rand(1, 4.5) * (0.6 + 0.5 * s)).add(new THREE.Vector3(rand(-2, 2), rand(0.5, 3.5), rand(-2, 2)));
      v.addScaledVector(this.vel, 0.6);
      const c = cols.length ? cols[Math.floor(Math.random() * cols.length)] : 0x555555;
      const q = Math.random();
      D?.add(q < 0.55 ? 'metal' : q < 0.8 ? 'chunk' : 'splinter', p, v, rand(0.03, 0.1) * (0.8 + 0.4 * s), q < 0.8 ? c : 0x1c1c1e);
    }
    // a big one: real pieces of it, torn panel and trim and lamp, out on their own, tumbling and lying
    // in the road after
    if (dv > 7.5 && this.kind !== 'heli') {
      const M = this._bitMats || (this._bitMats = { body: new THREE.MeshStandardMaterial({ color: cols[0] || 0x777777, roughness: 0.45, metalness: 0.5 }), trim: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.8 }), lamp: new THREE.MeshStandardMaterial({ color: 0xd84a2a, roughness: 0.3, transparent: true, opacity: 0.85 }), chrome: new THREE.MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.2, metalness: 0.9 }) });
      const N = Math.min(8, Math.round(1 + (dv - 7.5) * 0.6));
      for (let i = 0; i < N; i++) {
        const k = Math.random(), mat = k < 0.55 ? M.body : k < 0.8 ? M.trim : k < 0.92 ? M.lamp : M.chrome;
        const w = rand(0.12, 0.45), d = rand(0.08, 0.35), t = k < 0.55 ? 0.012 : rand(0.02, 0.06);
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, t, d), mat); m.castShadow = true;
        const h = new THREE.Group(); h.add(m); h.position.copy(p).addScaledVector(n, 0.1).add(new THREE.Vector3(rand(-0.2, 0.2), rand(0, 0.25), rand(-0.2, 0.2)));
        h.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); G.scene.add(h);
        const v = n.clone().multiplyScalar(rand(1.5, 5)).addScaledVector(this.vel, rand(0.4, 0.9)).add(new THREE.Vector3(rand(-2, 2), rand(1.5, 4.5), rand(-2, 2)));
        G.addLoose?.(h, v, Math.max(0.05, Math.min(w, d) * 0.4), { bounce: 0.3, fric: 0.7 });
      }
    }
    // a window near where it hit goes; a hard knock on either end tears the bumper off
    const l = this.toLocal(p, new THREE.Vector3());
    if (s > 0.7) for (const pn of this.parts.panes || []) if (!pn.userData.broken && pn.userData.box.distanceToPoint(l) < 0.15 + 0.25 * s) { this.breakPane(pn, p, n.clone().negate()); break; }
    if (dv > 9) for (const B of this.parts.bumpers || []) if (B.parent === this.mesh && l.z * B.userData.end > 1.9 && Math.random() < 0.7) this.dropPart(B, n);
    if (s > 1.2) for (let i = 0; i < Math.round(3 * s); i++) D?.add('glass', p, n.clone().multiplyScalar(rand(1, 3)).add(new THREE.Vector3(rand(-1, 1), rand(0.5, 2), rand(-1, 1))), rand(0.02, 0.05), 0xd8e8ec);
    for (let i = 0; i < Math.round(1 + 2 * s); i++) G.fx?.dustAt?.(p.clone().addScaledVector(n, 0.1), n.clone().multiplyScalar(0.8).add(new THREE.Vector3(rand(-0.4, 0.4), 0.4, rand(-0.4, 0.4))), rand(0.7, 1.3), 0.2 + 0.15 * s, 0x8a8478, 0.4);
  }
  toLocal(p, out) { return out.subVectors(p, this.pos).applyQuaternion(_q.copy(this.q).invert()); }
  // a round at world point p: if it's on a window, the window goes (if it hasn't), and it's through
  // into the cab (true)
  hitGlass(p, d) {
    const P = this.parts.panes; if (!P) return false;
    const l = this.toLocal(p, new THREE.Vector3());
    for (const pn of P) if (pn.userData.box.containsPoint(l)) { if (!pn.userData.broken) this.breakPane(pn, p, d); return true; }
    return false;
  }
  // a window shattering: gone from the frame in a shower of little cubes (safety glass), and the sound
  breakPane(pn, p, d) {
    pn.userData.broken = true; pn.visible = false;
    const G = this.game, D = G.debris, b = pn.userData.box, c = new THREE.Vector3();
    for (let i = 0; i < 26; i++) {
      c.set(rand(b.min.x, b.max.x), rand(b.min.y, b.max.y), rand(b.min.z, b.max.z));
      const w = this.toWorld(c, new THREE.Vector3());
      const v = (d ? d.clone().multiplyScalar(rand(0.5, 2.5)) : new THREE.Vector3()).add(new THREE.Vector3(rand(-1, 1), rand(-0.5, 1.2), rand(-1, 1))).addScaledVector(this.vel, 0.8);
      D?.add('glass', w, v, rand(0.012, 0.03), 0xcfe0e4);
    }
    G.audio?.play('shatter', 0.75, p.clone());
  }
  // a piece torn off (a bumper): out into the world on its own, tumbling
  dropPart(obj, n) {
    const G = this.game;
    obj.updateWorldMatrix(true, false);
    const m = obj.matrixWorld.clone(); this.mesh.remove(obj);
    m.decompose(obj.position, obj.quaternion, obj.scale);
    // (its pivot to the middle of it, so it tumbles about itself)
    const bb = new THREE.Box3().setFromObject(obj), mid = bb.getCenter(new THREE.Vector3());
    const holder = new THREE.Group(); holder.position.copy(mid); G.scene.add(holder);
    obj.position.sub(mid); holder.add(obj);
    G.addLoose?.(holder, this.vel.clone().multiplyScalar(0.7).addScaledVector(n, 2.5).add(new THREE.Vector3(0, 1.5, 0)), 0.12, { bounce: 0.25, fric: 0.6 });
    G.audio?.play('crash', 0.5, mid, { tier: 'l' });
  }
  // a wheel torn off: it bounces away on its own
  loseWheel(w, dir) {
    if (w.gone) return;
    w.gone = true; w.contact = false;
    const i = this.wheels.indexOf(w), wm = this.wheelMeshes[i];
    wm.updateWorldMatrix(true, false);
    const pos = new THREE.Vector3().setFromMatrixPosition(wm.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(wm.matrixWorld);
    this.mesh.remove(wm); this.game.scene.add(wm); wm.position.copy(pos); wm.quaternion.copy(q);
    const v = this.pointVel(pos, new THREE.Vector3()).addScaledVector(dir || UP, -3).add(new THREE.Vector3((Math.random() - 0.5) * 3, 2.5, (Math.random() - 0.5) * 3));
    this.game.addLoose?.(wm, v, w.r, { bounce: 0.35, fric: 0.8 });
    (this.debris || (this.debris = [])).push(wm);
  }
  // the blades hit something: they're gone, and it drops
  breakRotor() {
    if (this.rotorBroken || !this.parts.rotor) return;
    this.rotorBroken = true; this.rotor = 0;
    for (let i = this.def.tips; i < this.hull.length && i < this.def.tips + 4; i++) this.hullOff.add(i);
    const R = this.parts.rotor; R.updateWorldMatrix(true, false);
    const hub = new THREE.Vector3().setFromMatrixPosition(R.matrixWorld), M = mats();
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.2), M.blade); b.castShadow = true;
      const a = (this.rotA || 0) + (s > 0 ? 0 : Math.PI), dir = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)).applyQuaternion(this.q);
      b.position.copy(hub).addScaledVector(dir, 1.2); b.quaternion.copy(this.q); this.game.scene.add(b);
      this.game.addLoose?.(b, dir.multiplyScalar(14).add(new THREE.Vector3(0, 4, 0)), 0.1, { bounce: 0.3, fric: 0.6 });
      (this.debris || (this.debris = [])).push(b);
    }
    // (stubs left on the head)
    R.clear(); const RK = new Kit(M); RK.add(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 10), 'engine').box(0.9, 0.05, 0.12, 'steel', 0, 0.04, 0); RK.build(R);
    this.parts.disc.visible = false;
  }
  // gone up: blackened, burnt out, wheels and blades off
  wreck() {
    if (this.dead) return;
    this.dead = true; this.hp = 0;
    const C = charMat();
    for (const pn of this.parts.panes || []) { pn.userData.broken = true; pn.visible = false; }
    this.mesh.traverse(o => { if (o.isMesh && o !== this.parts.disc && !o.userData.box) o.material = C; if (o.isInstancedMesh) o.material = C; });
    if (this.parts.disc) this.parts.disc.visible = false;
    if (this.parts.rotor && !this.rotorBroken) this.breakRotor();
    const up = this.axis(1, new THREE.Vector3());
    for (const w of this.wheels) if (Math.random() < 0.5) this.loseWheel(w, up.clone().negate());
    // a heave up and a twist
    this.vel.addScaledVector(UP, 4.5 + Math.random() * 2); this.w.add(new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4));
    this.dent(this.toWorld(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.5, (Math.random() - 0.5) * 1.2), new THREE.Vector3()), up.clone().negate(), 0.12, 0.6);
  }
  // a ray against the frame's box: { t, point, normal } or null
  rayHit(o, d, maxT) {
    const a = this.boxRay(o, d, maxT, this.boxC, this.boxH);
    if (!this.def.box2) return a;
    const b = this.boxRay(o, d, a ? a.t : maxT, this.boxC2 || (this.boxC2 = new THREE.Vector3(...this.def.box2.c)), this.boxH2 || (this.boxH2 = new THREE.Vector3(...this.def.box2.h)));
    return b || a;
  }
  boxRay(o, d, maxT, C, H3) {
    const qi = _q.copy(this.q).invert();
    const lo = _v.subVectors(o, this.pos).applyQuaternion(qi).sub(C), ld = _v2.copy(d).applyQuaternion(qi);
    let t0 = 0, t1 = maxT, ax = -1, sg = 0;
    for (let i = 0; i < 3; i++) {
      const oi = lo.getComponent(i), di = ld.getComponent(i), hi = H3.getComponent(i);
      if (Math.abs(di) < 1e-9) { if (Math.abs(oi) > hi) return null; continue; }
      let a = (-hi - oi) / di, b = (hi - oi) / di, s = -1;
      if (a > b) { const t = a; a = b; b = t; s = 1; }
      if (a > t0) { t0 = a; ax = i; sg = s; }
      if (b < t1) t1 = b;
      if (t0 > t1) return null;
    }
    if (ax < 0) return null;   // (starts inside it)
    const n = new THREE.Vector3(); n.setComponent(ax, sg); n.applyQuaternion(this.q);
    return { t: t0, point: o.clone().addScaledVector(d, t0), normal: n, veh: this };
  }
  // ---- the rider: where each part of the body goes, sitting on it (world, from this transform)
  riderPose(c, out) {
    if (c === this.gunner) return this.gunnerPose(c, out);
    const S = this.def.seat, sc = c.sc, Q = c.seatSlot, pass = Q && !Q.driver;   // (Q: somebody else's crew, where they sit)
    const loc = (a, o) => o.set(a[0], a[1], a[2]);
    const lean = S.lean + (c.slump ? 0.55 : 0), cl = Math.cos(lean), sl = Math.sin(lean);
    const pel = loc(S.pelvis, new THREE.Vector3());
    const dx = pass ? Q.side * Math.abs(S.pelvis[0]) - S.pelvis[0] : 0, dz = pass ? Q.z - S.pelvis[2] : 0, dy = pass && Q.bed ? 0.3 : 0;
    pel.x += dx; pel.y += dy; pel.z += dz;
    // (the torso: the rest pose's, tipped forward by lean)
    for (const [k, a] of Object.entries(TORSO)) {
      const y = a[1] * sc, z = a[2] * sc;
      out[k].set(pel.x + a[0] * sc, pel.y + y * cl - z * sl, pel.z + y * sl + z * cl);
    }
    // leaning out of the window to shoot: the body tipped out over the sill, the gun arm out along the aim
    const lo = c.isPlayer ? this.leanOut || 0 : Q?.driver && !c.slump ? (c.crewOf?.lean || 0) * 0.8 : 0, wside = Math.sign(S.pelvis[0]) || 1, gh = wside > 0 ? 0 : 1;
    if (lo > 0.01) for (const k of Object.keys(TORSO)) { const o = out[k], h = Math.max(0, o.y - pel.y); o.x += wside * lo * 0.36 * h; o.y += lo * 0.04 * h; }
    // hands on the grips (the handlebar turns with the steering), feet on the pegs
    const st = this.kind === 'heli' ? 0 : this.steer;
    for (const s of [0, 1]) {
      const g = S.hands[s], f = S.feet[s];
      const hp = new THREE.Vector3(g[0], g[1], g[2]);
      if (S.bar) { hp.sub(_v.set(...S.bar)); hp.applyAxisAngle(_v2.set(0, Math.cos(0.35), -Math.sin(0.35)), st); hp.add(_v.set(...S.bar)); }
      // (a steering wheel: the hands at ten to two on the rim, going round with it)
      if (S.wheel) { hp.applyAxisAngle(_v2.set(0, 0, 1), -st * WHEEL_TURN).applyAxisAngle(_v2.set(1, 0, 0), S.wheel.tilt).add(_v.set(...S.wheel.c)); }
      if (this.kind === 'heli' && s === 1) { hp.z += this.input.pitch * 0.05; hp.x -= this.input.roll * 0.05; }
      // (working the gear stick: the right hand off the wheel and down beside the seat, on the knob,
      // moving with it through the gate)
      if (s === 1 && S.wheel && c.isPlayer) {
        const sf = c.game?.shifter, on = sf?.v === this;
        this._shB = (this._shB || 0) + ((on ? 1 : 0) - (this._shB || 0)) * 0.25;
        if (this._shB > 0.01) {
          const kx = on ? sf.kx + (sf.ox || 0) : 0, ky = on ? sf.ky + (sf.oy || 0) : 0;
          const knob = _v.set(S.pelvis[0] - 0.42 - kx * 0.09, S.pelvis[1] + 0.2 - Math.abs(ky) * 0.03, S.pelvis[2] + 0.38 - ky * 0.13);
          hp.lerp(knob, Math.min(1, this._shB));
        }
        // (the handbrake: the same hand down to the lever between the seats, a little behind the gear
        // stick, and pulling it up while it's held)
        const hb = !on && this.input.hand > 0 && !this.dead;
        this._hbB = (this._hbB || 0) + ((hb ? 1 : 0) - (this._hbB || 0)) * 0.25;
        if (this._hbB > 0.01) {
          const pull = Math.min(1, this._hbB * 1.2);
          const lever = _v.set(S.pelvis[0] - 0.3, S.pelvis[1] + 0.06 + pull * 0.12, S.pelvis[2] + 0.12 - pull * 0.05);
          hp.lerp(lever, Math.min(1, this._hbB));
        }
      }
      const sh = out[s ? P.RSH : P.LSH], el = out[s ? P.REL : P.LEL], ha = out[s ? P.RHA : P.LHA];
      ha.copy(hp);
      if (pass || c.slump) ha.set(pel.x + (s ? -0.14 : 0.14) * sc + (c.slump ? (s ? -0.1 : 0.1) : 0), pel.y + 0.05, pel.z + 0.34 * sc);   // (a passenger, or slumped dead: hands down in the lap)
      if (lo > 0.01 && s === gh && this.leanAim) { const t = _v.copy(sh).addScaledVector(this.leanAim, (LIM.ua + LIM.fa) * sc * 0.92); ha.lerp(t, lo); }
      reach(sh, ha, LIM.ua * sc, LIM.fa * sc, _v3.set(s ? -0.7 : 0.7, -0.6, -0.2), el);
      const hip = out[s ? P.RHIP : P.LHIP], kn = out[s ? P.RKN : P.LKN], ft = out[s ? P.RFT : P.LFT];
      ft.set(f[0] + dx, f[1] + dy, f[2] + dz);
      reach(hip, ft, LIM.th * sc, LIM.sh * sc, _v3.set(s ? -0.35 : 0.35, 0.5, 1), kn);
    }
    for (const o of out) this.toWorld(o, o);
    if (lo > 0.01) (this.handW || (this.handW = new THREE.Vector3())).copy(out[gh ? P.RHA : P.LHA]);
    return out;
  }
  // the technical's gunner: stood in the bed behind the gun, turned the way it points, a hand on the
  // grip and one up on the feed cover, leaning into it
  gunLocal(l, out) {   // a point in the gun's frame (its pitch group) to the truck's
    const pv = TECH_GUN.pivot;
    return out.copy(l).add(_v6.set(0, 0.1, 0)).applyAxisAngle(_v5.set(1, 0, 0), -this.tPitch).applyAxisAngle(UP, this.tYaw).add(_v6.set(pv[0], pv[1], pv[2]));
  }
  gunDir(out) { return out.set(0, 0, 1).applyAxisAngle(_v5.set(1, 0, 0), -this.tPitch).applyAxisAngle(UP, this.tYaw).applyQuaternion(this.q); }
  // where the gunner looks from, and where the gun points, as drawn (blended, for the camera)
  gunView(eye, dir) {
    const M = this.mesh;
    this.gunLocal(_v4.set(...TECH_GUN.eye), eye).applyQuaternion(M.quaternion).add(M.position);
    dir.set(0, 0, 1).applyAxisAngle(_v5.set(1, 0, 0), -this.tPitch).applyAxisAngle(UP, this.tYaw).applyQuaternion(M.quaternion);
  }
  gunMuzzle(out) { return this.toWorld(this.gunLocal(_v4.set(0, 0.006, this.parts.muzzleZ || 0.6), out), out); }
  // the gun swung round (dYaw, dPitch radians): it goes right round on its post, but not down into the
  // cab roof when it's pointing forward
  aimGun(dy, dp) {
    this.tYaw = wrapA(this.tYaw + dy);
    const lo = Math.abs(this.tYaw) < 0.8 ? -0.06 : -0.45;
    this.tPitch = clamp(this.tPitch + dp, lo, 0.85);
  }
  gunnerPose(c, out) {
    const sc = c.sc, ya = this.tYaw, cy = Math.cos(ya), sy = Math.sin(ya);
    const pv = TECH_GUN.pivot;
    // (the pelvis behind the post the way the gun faces, kept inside the bed)
    const px = clamp(pv[0] - sy * 0.72, -0.5, 0.5), pz = clamp(pv[2] - cy * 0.72, -2.25, -0.98), py = 0.03 + 0.86 * sc;
    const lean = 0.22 + clamp(this.tPitch, -0.4, 0.4) * -0.4, cl = Math.cos(lean), sl = Math.sin(lean);
    const rot = (x, y, z, o) => o.set(px + x * cy + z * sy, y, pz - x * sy + z * cy);
    for (const [k, a] of Object.entries(TORSO)) {
      const y = a[1] * sc, z = a[2] * sc;
      rot(a[0] * sc, py + y * cl - z * sl, y * sl + z * cl, out[k]);
    }
    for (const s of [0, 1]) {
      const sh = out[s ? P.RSH : P.LSH], el = out[s ? P.REL : P.LEL], ha = out[s ? P.RHA : P.LHA];
      this.gunLocal(_v4.set(...(s ? TECH_GUN.rh : TECH_GUN.lh)), ha);
      reach(sh, ha, LIM.ua * sc, LIM.fa * sc, _v3.set((s ? -0.8 : 0.8) * cy, -0.6, -(s ? -0.8 : 0.8) * sy), el);
      const hip = out[s ? P.RHIP : P.LHIP], kn = out[s ? P.RKN : P.LKN], ft = out[s ? P.RFT : P.LFT];
      rot((s ? -0.17 : 0.17) * sc, 0.03, s ? -0.12 : 0.1, ft);
      reach(hip, ft, LIM.th * sc, LIM.sh * sc, _v3.set(sy, 0.3, cy), kn);
    }
    for (const o of out) this.toWorld(o, o);
    return out;
  }
  // sets the rider's body to the seat (for a physics step: last place kept as where it was, so the
  // body carries the speed if it comes off)
  seatRider(c) {
    const out = this._pose || (this._pose = c.particles.map(() => new THREE.Vector3()));
    this.riderPose(c, out);
    c.particles.forEach((pt, i) => { if (pt.detached) return; pt.o.copy(pt.p); pt.p.copy(out[i]); pt.t.copy(out[i]); });
    const pv = c.particles[P.PELV].p;
    c.root.set(pv.x, 0, pv.z); c.rootPrev.copy(c.root); c.rootY = pv.y - 1.0 * c.sc; c.rootVel.copy(this.vel);
    c.heading = this.yaw();
  }
  // ---- drawing: blended between the last two physics steps (a: how far into the next one)
  sync(a) {
    const M = this.mesh;
    // (a cruiser's bar: red and blue taking turns)
    if (this.lightBar) { const ph = Math.floor(performance.now() / 260) % 2; this.lightBar[0].emissiveIntensity = ph ? 4 : 0.4; this.lightBar[1].emissiveIntensity = ph ? 0.4 : 4; }
    M.position.lerpVectors(this.pp, this.pos, a); M.quaternion.slerpQuaternions(this.pq, this.q, a);
    this.wheels.forEach((w, i) => {
      const wm = this.wheelMeshes[i];
      const ext = w.contact ? w.rest - w.comp : w.rest;
      wm.position.set(w.m.x, w.m.y - Math.min(w.rest, Math.max(w.rest - w.travel, ext)), w.m.z);
      w.rot = ((w.rot || 0) + w.spin * (this.game._realDt || 0.016)) % (Math.PI * 2);
      wm.rotation.set(w.rot, (w.steer ? this.steer : 0) + (w.bent || 0) * 0.5, 0, 'YXZ');
    });
    if (this.parts.bars) this.parts.bars.rotation.set(-0.35, 0, 0), this.parts.bars.rotateOnAxis(UP, this.steer);
    if (this.parts.wheel) { const W = this.parts.wheel; W.rotation.set(this.def.seat.wheel.tilt, 0, 0); W.rotateZ(-this.steer * WHEEL_TURN); }
    // brake lights with the brake on (or the handbrake), the reversing lamps going backward
    if (this.parts.tailLamp) {
      const drv = !!this.rider && !this.dead, vf = this.vel.dot(this.axis(2, _v5));
      const br = drv && ((this.input.brake > 0.5 && Math.abs(vf) > 0.15) || this.input.hand > 0);
      if (this._br !== br) { this._br = br; this.parts.tailLamp.emissive.setHex(br ? 0xff2412 : 0x300000); this.parts.tailLamp.emissiveIntensity = br ? 2.2 : 1; }
      const rv = drv && this.input.thr < 0 && vf < 0.3;
      if (this.parts.rev && this._rv !== rv) { this._rv = rv; this.parts.rev.emissive.setHex(rv ? 0xffffff : 0x101010); this.parts.rev.emissiveIntensity = rv ? 1.6 : 1; }
    }
    if (this.parts.yawG) { this.parts.yawG.rotation.y = this.tYaw; this.parts.pitchG.rotation.x = -this.tPitch; }
    if (this.parts.rotor) {
      const dt = this.game._realDt || 0.016;
      this.rotA = ((this.rotA || 0) + this.rotor * 42 * dt) % (Math.PI * 2);
      this.parts.rotor.rotation.y = this.rotA;
      this.parts.tail.rotation.x = (this.parts.tail.rotation.x + this.rotor * 90 * dt) % (Math.PI * 2);
      this.parts.disc.material.opacity = clamp((this.rotor - 0.45) * 0.5, 0, 0.22);
    }
  }
}

// ---- the two machines
const QUAD = {
  name: 'QUAD', mass: 320, inertia: [95, 120, 62], spawnH: 0.62, drag: 0.55, angDamp: 0.6, bounce: 0.1, scrape: 0.55,
  power: 16000, maxForce: 2600, vmax: 24, vrev: 6, brakeF: 3600, roll: 0.012, steer: 0.62, leverK: 0.72, leverL: 0.75, arb: 9000, axles: [[0, 1], [2, 3]],
  // (soft, lightly damped springs: it leans and bobs)
  wheels: [
    { at: [0.46, -0.08, 0.62], r: 0.29, w: 0.22, rest: 0.34, travel: 0.25, k: 6200, c: 240, grip: 1.0, steer: true, drive: 0.2, hand: false },
    { at: [-0.46, -0.08, 0.62], r: 0.29, w: 0.22, rest: 0.34, travel: 0.25, k: 6200, c: 240, grip: 1.0, steer: true, drive: 0.2, hand: false },
    { at: [0.47, -0.08, -0.63], r: 0.3, w: 0.26, rest: 0.34, travel: 0.25, k: 6600, c: 250, grip: 1.05, steer: false, drive: 0.3, hand: true },
    { at: [-0.47, -0.08, -0.63], r: 0.3, w: 0.26, rest: 0.34, travel: 0.25, k: 6600, c: 250, grip: 1.05, steer: false, drive: 0.3, hand: true },
  ],
  hull: [[0.55, -0.25, 0.95], [-0.55, -0.25, 0.95], [0.55, -0.25, -0.98], [-0.55, -0.25, -0.98], [0.55, 0.3, 0.9], [-0.55, 0.3, 0.9], [0.55, 0.3, -0.95], [-0.55, 0.3, -0.95], [0, 0.62, 0.42], [0.35, 0.62, 0.38], [-0.35, 0.62, 0.38], [0, -0.28, 0]],
  seat: { pelvis: [0, 0.47, -0.24], lean: 0.32, hands: [[0.29, 0.62, 0.4], [-0.29, 0.62, 0.4]], feet: [[0.3, -0.16, 0.1], [-0.3, -0.16, 0.1]], bar: [0, 0.42, 0.42] },
  eye: [0, 1.13, 0.06], exit: [1.25, 0, -0.1], pivot: 0.9,
  box: { c: [0, -0.12, 0], h: [0.6, 0.45, 1.0] }, hp: 150, engine: [0, 0.1, 0.05], dentMax: 0.2,
};
// ---- the little ones: a tuk-tuk (one wheel up front, two behind, a canvas roof over a bench) and a
// step-through scooter. Ridden like the quad: astride, hands on the bars
const TUK = {
  ...QUAD, name: 'TUK-TUK', mass: 420, inertia: [210, 250, 120], power: 15000, maxForce: 2600, vmax: 19, steer: 0.68, arb: 12000,
  wheels: [
    { at: [0.07, -0.1, 0.92], r: 0.22, w: 0.11, rest: 0.3, travel: 0.2, k: 7000, c: 300, grip: 1.0, steer: true, drive: 0, hand: false },
    { at: [-0.07, -0.1, 0.92], r: 0.22, w: 0.11, rest: 0.3, travel: 0.2, k: 7000, c: 300, grip: 1.0, steer: true, drive: 0, hand: false },
    { at: [0.62, -0.1, -0.6], r: 0.24, w: 0.16, rest: 0.3, travel: 0.2, k: 8000, c: 320, grip: 1.05, steer: false, drive: 0.5, hand: true },
    { at: [-0.62, -0.1, -0.6], r: 0.24, w: 0.16, rest: 0.3, travel: 0.2, k: 8000, c: 320, grip: 1.05, steer: false, drive: 0.5, hand: true },
  ],
  hull: [[0.25, -0.2, 1.2], [-0.25, -0.2, 1.2], [0.7, -0.2, -1.0], [-0.7, -0.2, -1.0], [0.7, 1.5, -1.0], [-0.7, 1.5, -1.0], [0.5, 1.5, 0.75], [-0.5, 1.5, 0.75], [0, 0.6, 1.15]],
  seat: { pelvis: [0, 0.42, 0.28], lean: 0.08, hands: [[0.3, 0.74, 0.78], [-0.3, 0.74, 0.78]], feet: [[0.16, -0.08, 0.62], [-0.16, -0.08, 0.62]], bar: [0, 0.62, 0.74] },
  eye: [0, 1.12, 0.36], exit: [1.15, 0, 0.1], box: { c: [0, 0.45, -0.05], h: [0.72, 0.75, 1.2] }, hp: 220, engine: [0, 0.05, -0.65],
};
const SCOOT = {
  ...QUAD, name: 'SCOOTER', mass: 130, inertia: [42, 52, 18], power: 6500, maxForce: 1400, vmax: 22, steer: 0.55, arb: 0, balance: true,
  wheels: [
    { at: [0.045, -0.1, 0.62], r: 0.22, w: 0.08, rest: 0.28, travel: 0.15, k: 2600, c: 120, grip: 1.0, steer: true, drive: 0, hand: false },
    { at: [-0.045, -0.1, 0.62], r: 0.22, w: 0.08, rest: 0.28, travel: 0.15, k: 2600, c: 120, grip: 1.0, steer: true, drive: 0, hand: false },
    { at: [0.05, -0.1, -0.55], r: 0.22, w: 0.09, rest: 0.28, travel: 0.15, k: 2800, c: 130, grip: 1.05, steer: false, drive: 0.5, hand: true },
    { at: [-0.05, -0.1, -0.55], r: 0.22, w: 0.09, rest: 0.28, travel: 0.15, k: 2800, c: 130, grip: 1.05, steer: false, drive: 0.5, hand: true },
  ],
  hull: [[0.2, -0.2, 0.85], [-0.2, -0.2, 0.85], [0.2, -0.2, -0.85], [-0.2, -0.2, -0.85], [0.2, 0.5, -0.6], [-0.2, 0.5, -0.6], [0.3, 0.75, 0.45], [-0.3, 0.75, 0.45]],
  seat: { pelvis: [0, 0.4, -0.22], lean: 0.04, hands: [[0.3, 0.74, 0.42], [-0.3, 0.74, 0.42]], feet: [[0.12, -0.06, 0.16], [-0.12, -0.06, 0.16]], bar: [0, 0.62, 0.44] },
  eye: [0, 1.1, -0.08], exit: [0.9, 0, 0], box: { c: [0, 0.15, 0], h: [0.3, 0.4, 0.85] }, hp: 100, engine: [0, 0.05, -0.4],
};
const BIKE_PAINT = [0x8c2a1e, 0x8c2a1e, 0x2a4a2a, 0x1e3a6a, 0xd8a018, 0x3a3c40, 0x2e8a5a, 0xd8b018, 0x2a6aa8, 0xb83a2a, 0xe8e2d0, 0x8ab8c8, 0xd87a9a, 0x3a3c40];
function buildTuk(color) {
  const M = { ...mats(), paint: std(color, { roughness: 0.4, metalness: 0.3 }), canvas: std(0x1a1c1e, { roughness: 0.95 }) }, K = new Kit(M), root = new THREE.Group();
  K.box(1.2, 0.06, 1.7, 'frame', 0, -0.05, -0.15);                                   // the floor pan
  K.add(slab([[1.15, -0.05], [1.12, 0.55], [0.95, 0.7], [0.75, 0.7], [0.75, -0.05]], 0.7, 0.03), 'paint');   // the nose cowl
  K.box(0.7, 0.55, 0.04, 'paint', 0, 0.25, 0.75);                                   // the dash wall
  K.add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), 'lamp', _v.set(0, 0.62, 1.16), [Math.PI / 2, 0, 0]);
  for (const s2 of [-1, 1]) {
    K.box(0.04, 0.55, 1.3, 'paint', s2 * 0.66, 0.25, -0.4);                          // the low sides round the back
    K.tube([s2 * 0.4, 0.7, 0.85], [s2 * 0.55, 1.5, 0.7], 0.025, 'frame');            // the posts up to the roof
    K.tube([s2 * 0.66, 0.5, -1.0], [s2 * 0.66, 1.5, -1.0], 0.025, 'frame');
    K.box(0.12, 0.08, 0.05, 'red', s2 * 0.5, 0.35, -1.06);
  }
  K.box(1.4, 0.06, 1.9, 'canvas', 0, 1.53, -0.15).box(1.3, 0.25, 0.03, 'canvas', 0, 1.38, -1.08);   // the canvas roof and its back flap
  K.add(new THREE.PlaneGeometry(1.0, 0.65).rotateX(-0.2).translate(0, 1.15, 0.8), 'glass');          // the windscreen
  K.box(1.15, 0.12, 0.45, 'seat', 0, 0.28, -0.55).box(1.15, 0.5, 0.08, 'seat', 0, 0.55, -0.82);     // the bench
  K.box(0.36, 0.1, 0.38, 'seat', 0, 0.35, 0.28);                                     // the driver's saddle
  K.box(0.5, 0.3, 0.4, 'engine', 0, 0.05, -0.65);
  K.build(root);
  const bars = new THREE.Group(); bars.position.set(...TUK.seat.bar);
  new Kit(M).tube([-0.3, 0.12, 0.04], [0.3, 0.12, 0.04], 0.018, 'frame').tube([0, -0.25, 0], [0, 0.12, 0.04], 0.025, 'frame').build(bars); root.add(bars);
  return { root, bars, tailLamp: M.red };
}
function buildScooter(color) {
  const M = { ...mats(), paint: std(color, { roughness: 0.35, metalness: 0.3 }) }, K = new Kit(M), root = new THREE.Group();
  K.box(0.28, 0.05, 0.6, 'frame', 0, -0.02, 0.05);                                   // the floorboard
  K.add(slab([[0.55, -0.02], [0.62, 0.55], [0.48, 0.62], [0.38, 0.05], [0.3, -0.02]], 0.34, 0.03), 'paint');   // the leg shield
  K.add(slab([[-0.2, -0.02], [-0.2, 0.3], [-0.35, 0.4], [-0.8, 0.38], [-0.85, 0.15], [-0.7, -0.02]], 0.36, 0.05), 'paint');   // the body over the engine
  K.box(0.3, 0.1, 0.55, 'seat', 0, 0.45, -0.42);
  K.add(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 14), 'lamp', _v.set(0, 0.66, 0.6), [Math.PI / 2 - 0.2, 0, 0]);
  K.box(0.1, 0.06, 0.04, 'red', 0, 0.36, -0.86);
  for (const s2 of [-1, 1]) K.box(0.14, 0.28, 0.42, 'seat', s2 * 0.26, 0.2, -0.6).box(0.15, 0.06, 0.43, 'frame', s2 * 0.26, 0.33, -0.6);   // the saddlebags
  K.add(slab([[0.62, 0.15], [0.7, 0.05], [0.55, -0.05]], 0.12, 0.02), 'paint');     // the front mudguard
  K.build(root);
  const bars = new THREE.Group(); bars.position.set(...SCOOT.seat.bar);
  new Kit(M).tube([-0.3, 0.12, 0], [0.3, 0.12, 0], 0.016, 'frame').tube([0, -0.55, 0.14], [0, 0.12, 0], 0.025, 'frame').box(0.22, 0.1, 0.1, 'paint', 0, 0.1, 0.02).build(bars); root.add(bars);
  return { root, bars, tailLamp: M.red };
}
const HELI = {
  name: 'MINICOPTER', mass: 280, inertia: [160, 150, 110], spawnH: 0.72, drag: 0.9, angDamp: 1.6, bounce: 0.12, scrape: 0.6,
  power: 0, maxForce: 0, vmax: 0, vrev: 0, brakeF: 600, roll: 0.05, steer: 0, leverK: 0.3, leverL: 0.5, arb: 0, axles: [],
  wheels: [
    { at: [0, -0.28, 0.95], r: 0.15, w: 0.08, rest: 0.18, travel: 0.12, k: 9000, c: 700, grip: 0.8, steer: false, drive: 0, hand: false },
    { at: [0.72, -0.3, -0.23], r: 0.2, w: 0.1, rest: 0.2, travel: 0.13, k: 11000, c: 900, grip: 0.8, steer: false, drive: 0, hand: false },
    { at: [-0.72, -0.3, -0.23], r: 0.2, w: 0.1, rest: 0.2, travel: 0.13, k: 11000, c: 900, grip: 0.8, steer: false, drive: 0, hand: false },
  ],
  hull: [[0.3, -0.38, 1.0], [-0.3, -0.38, 1.0], [0.34, -0.38, -0.5], [-0.34, -0.38, -0.5], [0, -0.15, -2.65], [0, 0.66, -2.75], [0.2, 0.55, 0.6], [-0.2, 0.55, 0.6], [0, 1.65, -0.32], [3.2, 1.66, -0.32], [-3.2, 1.66, -0.32], [0, 1.66, 2.88], [0, 1.66, -3.52], [0.3, 0.7, -0.3], [-0.3, 0.7, -0.3]],
  seat: { pelvis: [0, 0.1, -0.08], lean: -0.08, hands: [[0.29, 0.1, 0.12], [-0.02, 0.16, 0.33]], feet: [[0.14, -0.28, 0.66], [-0.14, -0.28, 0.66]] },
  eye: [0, 0.84, -0.04], exit: [0.95, 0, 0.1], pivot: 1.1,
  box: { c: [0, 0.12, -0.85], h: [0.42, 0.52, 1.9] }, hp: 120, engine: [0, 0.05, -0.62], dentMax: 0.16, tips: 9, tipsN: 4,
};

// ---- the pickup: an early-2000s compact truck (extra cab, short bed), any of a few colours; the
// technical has a sports bar and a pintle in the bed with a machine gun on it (a man stands at it)
const TRUCK_PAINT = [0xe6e3dc, 0xa9adb1, 0x8a1c17, 0x2d4a37, 0xb7a37b, 0x284b7c, 0x1a1b1d, 0x5c1d24, 0x9c8a55, 0xd9d2bd];
const arch = (zc, yc, r, yb) => { const t0 = Math.asin(clamp((yb - yc) / r, -1, 1)), out = []; for (let i = 0; i <= 10; i++) { const t = Math.PI - t0 - (Math.PI - 2 * t0) * i / 10; out.push([zc + r * Math.cos(t), yc + r * Math.sin(t)]); } return out; };
function buildTruck(color, gunKey, makeGun) {
  const base = mats(), paint = std(color, { roughness: 0.38, metalness: 0.3 });
  const M = { ...base, paint, tail: std(0x9a1010, { emissive: 0x300000 }), rev: std(0xdcdcdc, { emissive: 0x101010, roughness: 0.2 }), chrome: std(0xc8ccd0, { roughness: 0.22, metalness: 0.9 }), trim: std(0x1b1c1e, { roughness: 0.6, metalness: 0.1 }), liner: std(0x202020, { roughness: 0.9 }), amber: std(0xd88a20, { emissive: 0x301800 }) };
  const K = new Kit(M), root = new THREE.Group();
  const WY = -0.28, WR = 0.47, ZF = 1.45, ZR = -1.4, YB = -0.2;
  // the sides: one long panel each (front wing, door, bed side) with the two wheel arches cut in
  const side = [[2.26, YB], [2.31, 0.26], [2.22, 0.38], [1.4, 0.41], [0.8, 0.43], [-0.78, 0.44], [-0.84, 0.45], [-2.42, 0.45], [-2.46, 0.4], [-2.46, YB], ...arch(ZR, WY, WR, YB), [-0.93, YB + 0.0], ...arch(ZF, WY, WR, YB)];
  for (const s of [-1, 1]) {
    K.add(slab(side, 0.27, 0.03), 'paint', _v.set(s * 0.735, 0, 0));
    // the flares round the arches, the door seams and handle, a mirror, the tail lamp, the rocker
    K.path(arch(ZF, WY, WR + 0.03, YB).map(([z, y]) => [s * 0.875, y, z]), 0.028, 'trim');
    K.path(arch(ZR, WY, WR + 0.03, YB).map(([z, y]) => [s * 0.875, y, z]), 0.028, 'trim');
    K.box(0.01, 0.6, 0.012, 'trim', s * 0.872, 0.12, 0.79).box(0.01, 0.6, 0.012, 'trim', s * 0.872, 0.12, -0.62);
    K.box(0.02, 0.035, 0.13, 'chrome', s * 0.875, 0.3, -0.5);
    mirror(K, s, s * 0.86, 0.58, 0.66, 0.15);
    K.box(0.12, 0.19, 0.04, 'tail', s * 0.79, 0.265, -2.5).box(0.12, 0.07, 0.041, 'rev', s * 0.79, 0.13, -2.5).box(0.12, 0.05, 0.041, 'amber', s * 0.79, 0.055, -2.5);
    K.box(0.04, 0.06, 1.58, 'trim', s * 0.86, -0.19, -0.07);
    // headlamps and indicators in the front of the wings
    K.box(0.3, 0.13, 0.05, 'lamp', s * 0.6, 0.27, 2.385).box(0.1, 0.13, 0.05, 'amber', s * 0.81, 0.26, 2.335);   // (proud of the panels)
  }
  // the engine bay and bonnet between the wings
  K.add(slab([[2.34, YB], [2.38, 0.24], [2.27, 0.37], [1.9, 0.42], [0.82, 0.46], [0.74, 0.46], [0.74, YB]], 1.22, 0.03), 'paint');
  // the grille, the bumpers, the number plate
  K.box(0.82, 0.2, 0.04, 'trim', 0, 0.2, 2.385);
  for (let i = 0; i < 4; i++) K.box(0.8, 0.012, 0.045, 'chrome', 0, 0.12 + i * 0.05, 2.39);
  K.box(0.86, 0.025, 0.05, 'chrome', 0, 0.31, 2.39).box(0.86, 0.025, 0.05, 'chrome', 0, 0.09, 2.39);
  // (the bumpers: their own pieces, so a hard enough knock tears one off)
  const bumpF = new THREE.Group(), bumpR = new THREE.Group();
  new Kit(M).add(slab([[2.36, -0.25], [2.48, -0.22], [2.5, -0.06], [2.44, 0.03], [2.3, 0.03]], 1.8, 0.03), 'chrome').build(bumpF);
  new Kit(M).box(1.62, 0.2, 0.16, 'chrome', 0, -0.13, -2.53).box(1.0, 0.03, 0.2, 'trim', 0, -0.03, -2.53).box(0.32, 0.15, 0.012, 'gauge', 0, -0.12, -2.615).build(bumpR);
  bumpF.userData.end = 1; bumpR.userData.end = -1;
  // the cab: a floor, the bulkhead behind the seats, the greenhouse (tinted glass all round), roof and pillars
  K.box(1.24, 0.05, 1.56, 'trim', 0, -0.18, 0.0);
  K.box(1.24, 0.66, 0.05, 'paint', 0, 0.12, -0.8);
  K.add(slab([[0.23, 1.0], [0.17, 1.09], [-0.7, 1.1], [-0.81, 1.03], [-0.81, 0.98], [0.23, 0.98]], 1.56, 0.03), 'paint');
  for (const s of [-1, 1]) {
    K.tube([s * 0.79, 0.43, 0.81], [s * 0.75, 1.03, 0.2], 0.035, 'paint');
    K.box(0.07, 0.6, 0.12, 'paint', s * 0.775, 0.73, -0.3);
    K.box(0.07, 0.56, 0.1, 'paint', s * 0.77, 0.72, -0.76);
    K.box(0.06, 0.03, 0.95, 'paint', s * 0.78, 0.45, -0.0);
  }
  K.box(0.5, 0.06, 0.05, 'paint', 0, 0.96, -0.79).box(1.5, 0.05, 0.05, 'paint', 0, 0.47, -0.8);
  // inside: two seats, the dash with its dials, the gear stick
  for (const s of [-1, 1]) {
    K.add(slab([[0.12, -0.16], [0.16, 0.07], [0.1, 0.12], [-0.36, 0.11], [-0.42, -0.16]], 0.5, 0.04), 'seat', _v.set(s * 0.36, 0, 0));
    K.add(slab([[-0.32, 0.08], [-0.47, 0.7], [-0.39, 0.74], [-0.22, 0.1]], 0.48, 0.04), 'seat', _v.set(s * 0.36, 0, 0));
    K.box(0.26, 0.12, 0.08, 'seat', s * 0.36, 0.8, -0.44);
  }
  K.add(slab([[0.8, 0.42], [0.76, 0.53], [0.52, 0.56], [0.4, 0.5], [0.42, 0.22], [0.7, 0.08]], 1.5, 0.02), 'trim');
  for (const x of [0.29, 0.43]) K.add(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12), 'gauge', _v.set(x, 0.52, 0.45), [Math.PI / 2 - 0.5, 0, 0]);
  K.tube([0, -0.15, 0.2], [0, 0.12, 0.12], 0.012, 'steel').add(new THREE.SphereGeometry(0.03, 8, 6), 'trim', _v.set(0, 0.13, 0.12));
  // the bed: a liner floor, wheel tubs, the tailgate
  K.box(1.22, 0.04, 1.6, 'liner', 0, 0.0, -1.63);
  for (const s of [-1, 1]) K.add(slab(arch(ZR, WY, WR - 0.02, 0.0).concat([[ZR - 0.45, 0.0]]), 0.14, 0.02), 'liner', _v.set(s * 0.54, 0, 0));
  K.box(1.22, 0.44, 0.05, 'paint', 0, 0.22, -2.43).box(0.24, 0.03, 0.02, 'trim', 0, 0.36, -2.46);
  // underneath: the ladder frame, axles and diff, the exhaust, the spare
  for (const s of [-1, 1]) K.tube([s * 0.42, -0.3, 2.2], [s * 0.42, -0.32, -2.35], 0.045, 'frame');
  for (const z of [2.0, 0.6, -0.8, -2.2]) K.tube([-0.42, -0.3, z], [0.42, -0.3, z], 0.035, 'frame');
  K.tube([-0.62, WY, ZR], [0.62, WY, ZR], 0.045, 'frame').add(new THREE.SphereGeometry(0.13, 10, 8), 'frame', _v.set(0, WY, ZR));
  K.tube([-0.62, WY, ZF], [0.62, WY, ZF], 0.04, 'frame');
  K.path([[-0.2, -0.33, 1.6], [-0.3, -0.36, 0.5], [-0.3, -0.36, -1.0], [-0.62, -0.34, -1.9], [-0.62, -0.34, -2.45]], 0.028, 'steel');
  K.add(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14), 'rubber', _v.set(0, -0.32, -1.95), [0, 0, 0]);
  K.box(0.5, 0.22, 0.6, 'frame', 0.32, -0.26, -0.1);
  if (gunKey) {
    // the technical: a sports bar behind the cab, the pintle and its braces, an ammo can or two
    K.path([[0.68, 0.45, -0.95], [0.63, 1.2, -0.98], [-0.63, 1.2, -0.98], [-0.68, 0.45, -0.95]], 0.035, 'steel');
    K.tube([0.63, 1.2, -0.98], [0.6, 0.45, -1.5], 0.025, 'steel').tube([-0.63, 1.2, -0.98], [-0.6, 0.45, -1.5], 0.025, 'steel');
    K.tube([0, 0.02, -1.3], [0, 1.24, -1.3], 0.045, 'frame');
    for (const [x, z] of [[0.55, -1.0], [-0.55, -1.0], [0.0, -2.1]]) K.tube([x, 0.03, z], [0, 0.75, -1.3], 0.025, 'frame');
    K.box(0.12, 0.2, 0.3, 'olive', 0.38, 0.12, -2.0).box(0.12, 0.2, 0.3, 'olive', 0.38, 0.12, -1.68).box(0.12, 0.2, 0.3, 'olive', -0.4, 0.12, -2.1);
  }
  K.build(root);
  root.add(bumpF, bumpR);
  // the glass: a pane each (windscreen, back window, the two doors), each one breakable
  const GM = carGlass();
  const panes = [];
  const pane = (g, name) => { const m = new THREE.Mesh(g, GM); m.name = name; m.renderOrder = 3; g.computeBoundingBox(); m.userData.box = g.boundingBox.clone().expandByScalar(0.08); root.add(m); panes.push(m); };
  pane(new THREE.PlaneGeometry(1.46, 0.85).rotateX(-Math.PI / 4).translate(0, 0.73, 0.5), 'windscreen');
  pane(new THREE.PlaneGeometry(1.3, 0.46).translate(0, 0.73, -0.79), 'backlight');
  for (const sx of [-1, 1]) {
    const sh = new THREE.Shape(); [[0.77, 0.46], [0.21, 1.0], [-0.7, 1.0], [-0.7, 0.47]].forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
    pane(new THREE.ShapeGeometry(sh).rotateY(-Math.PI / 2).translate(sx * 0.805, 0, 0), sx > 0 ? 'door L' : 'door R');
  }
  // the steering wheel: its own group, turning about its column
  const wheel = new THREE.Group(); wheel.position.set(...TRUCK.seat.wheel.c); wheel.rotation.x = TRUCK.seat.wheel.tilt;
  const SK = new Kit(M);
  SK.add(new THREE.TorusGeometry(0.17, 0.016, 6, 22), 'trim').box(0.32, 0.025, 0.02, 'trim', 0, 0, 0).box(0.025, 0.16, 0.02, 'trim', 0, -0.08, 0);
  SK.add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), 'trim', _v.set(0, 0, 0.02), [Math.PI / 2, 0, 0]);
  SK.add(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 8), 'trim', _v.set(0, 0, 0.17), [Math.PI / 2, 0, 0]);
  SK.build(wheel); root.add(wheel);
  const out = { root, wheel, panes, bumpers: [bumpF, bumpR], tailLamp: M.tail, rev: M.rev };
  if (gunKey) {
    // the gun: swings round on the post (yaw), and up and down in its cradle (pitch)
    const yawG = new THREE.Group(); yawG.position.set(...TECH_GUN.pivot); root.add(yawG);
    const YK = new Kit(M);
    YK.add(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), 'frame').box(0.16, 0.12, 0.05, 'frame', 0, 0.07, 0);
    YK.build(yawG);
    const pitchG = new THREE.Group(); pitchG.position.set(0, 0.1, 0); yawG.add(pitchG);
    const PK = new Kit(M);
    PK.box(0.12, 0.05, 0.3, 'frame', 0, -0.06, 0.0).box(0.14, 0.16, 0.24, 'olive', 0.13, -0.07, 0.02);
    PK.build(pitchG);
    const gun = makeGun(gunKey); gun.position.set(0, -0.05, -0.17);
    out.muzzleZ = new THREE.Box3().setFromObject(gun).max.z - 0.17; pitchG.add(gun);
    gun.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.noDent = true; } });
    out.yawG = yawG; out.pitchG = pitchG; out.gun = gun;
  }
  return out;
}
const TRUCK = {
  name: 'PICKUP', mass: 1500, inertia: [2500, 2900, 760], spawnH: 0.7, drag: 1.0, angDamp: 0.5, bounce: 0.08, scrape: 0.5,
  power: 78000, maxForce: 9800, vmax: 34, vrev: 8, brakeF: 17000, roll: 0.012, steer: 0.56, leverK: 0.6, leverL: 0.7, arb: 42000, axles: [[0, 1], [2, 3]],
  wheels: [
    { at: [0.72, -0.06, 1.45], r: 0.37, w: 0.26, rest: 0.3, travel: 0.22, k: 31300, c: 1400, grip: 1.0, steer: true, drive: 0.12, hand: false },
    { at: [-0.72, -0.06, 1.45], r: 0.37, w: 0.26, rest: 0.3, travel: 0.22, k: 31300, c: 1400, grip: 1.0, steer: true, drive: 0.12, hand: false },
    { at: [0.72, -0.06, -1.4], r: 0.37, w: 0.26, rest: 0.3, travel: 0.22, k: 29900, c: 1350, grip: 1.05, steer: false, drive: 0.38, hand: true },
    { at: [-0.72, -0.06, -1.4], r: 0.37, w: 0.26, rest: 0.3, travel: 0.22, k: 29900, c: 1350, grip: 1.05, steer: false, drive: 0.38, hand: true },
  ],
  hull: [[0.85, -0.25, 2.4], [-0.85, -0.25, 2.4], [0.85, -0.25, -2.5], [-0.85, -0.25, -2.5], [0.85, 0.4, 2.3], [-0.85, 0.4, 2.3], [0.85, 0.44, -2.45], [-0.85, 0.44, -2.45],
    [0.76, 1.08, 0.15], [-0.76, 1.08, 0.15], [0.76, 1.08, -0.75], [-0.76, 1.08, -0.75], [0, 1.1, -0.3], [0.86, 0.43, 0.8], [-0.86, 0.43, 0.8], [0, -0.32, 0], [0, -0.32, 1.5], [0, -0.32, -1.5], [0, 0.46, 2.0]],
  seat: { pelvis: [0.36, 0.2, -0.28], lean: -0.1, hands: [[0.16, 0.05, 0], [-0.16, 0.05, 0]], feet: [[0.45, -0.12, 0.5], [0.27, -0.12, 0.52]], wheel: { c: [0.36, 0.53, 0.14], tilt: 0.45 } },
  eye: [0.36, 0.84, -0.22], exit: [1.45, 0, 0.05], exit2: [1.35, 0, -1.7], pivot: 1.0, pbox: [0.9, 1.15, 2.5],
  // (for cases and such: the bonnet, the cab, the bed's floor, its sides and the tailgate)
  solids: [[0, 0.12, 1.6, 0.87, 0.34, 0.82], [0, 0.44, 0.0, 0.85, 0.66, 0.8], [0, -0.1, -1.63, 0.6, 0.12, 0.82], [0.735, 0.12, -1.63, 0.135, 0.34, 0.83], [-0.735, 0.12, -1.63, 0.135, 0.34, 0.83], [0, 0.12, -2.43, 0.6, 0.34, 0.03]],
  box: { c: [0, 0.1, -0.02], h: [0.87, 0.36, 2.48] }, box2: { c: [0, 0.76, 0.0], h: [0.8, 0.32, 0.8] }, hp: 420, engine: [0, 0.2, 1.6], dentMax: 0.22,
};
// ---- road cars: a boxy compact SUV (yours: the early-2000s kind with the spare on the back door) and
// a plain four-door sedan for traffic. Same running gear as the pickup, a closed body over it
const CAR_PAINT = [0x6a1a1e, 0x1e3a5a, 0x2e4a32, 0xb8b8b0, 0x3a3c40, 0xd8d4c8, 0x7a6a4a, 0x14161a, 0x4a5a6a, 0x8a2a14];
// the body styles: overall length (bumper to bumper, zF..zR), the beltline, the roof's height and where it
// runs from and to, the axles, and what the back end is (a boot, a hatch or tailgate, the SUV's spare)
export const CAR_STYLES = {
  sedan: { zF: 2.3, zR: -2.3, belt: 0.42, roofY: 1.08, r0: 0.3, r1: -0.95, back: 'boot', chromeB: true },
  suv: { zF: 2.12, zR: -2.12, belt: 0.47, roofY: 1.14, r0: 0.42, r1: -2.04, back: 'spare', clad: true, rails: true, nose: 'tall', w: 1.03 },
  hatch: { zF: 1.95, zR: -1.8, belt: 0.44, roofY: 1.12, r0: 0.45, r1: -1.66, back: 'hatch', ZF: 1.2, ZR: -1.15, ws: 1.15, nose: 'round', w: 0.94, wr: 0.3 },
  wagon: { zF: 2.3, zR: -2.45, belt: 0.42, roofY: 1.1, r0: 0.3, r1: -2.35, back: 'hatch', rails: true, wood: true, chromeB: true, w: 1.02 },
  coupe: { zF: 2.3, zR: -2.2, belt: 0.4, roofY: 0.96, r0: 0.0, r1: -0.85, back: 'boot', nose: 'wedge', ws: 0.85, tone: 0x1b1c1e },
  muscle: { zF: 2.55, zR: -2.3, belt: 0.44, roofY: 0.96, r0: -0.1, r1: -0.95, back: 'boot', scoop: true, chromeB: true, ws: 0.7, nose: 'tall', w: 1.08, wr: 0.35, tone: 0x14161a },
  van: { zF: 2.2, zR: -2.5, belt: 0.55, roofY: 1.42, r0: 1.1, r1: -2.42, back: 'hatch', ws: 1.65, nose: 'round', w: 1.05, tone: 0xd8d4c8 },
  taxi: { zF: 2.3, zR: -2.3, belt: 0.42, roofY: 1.08, r0: 0.3, r1: -0.95, back: 'boot', sign: true, paint: 0xe8b41a, chromeB: true },
  police: { zF: 2.35, zR: -2.35, belt: 0.42, roofY: 1.08, r0: 0.3, r1: -0.95, back: 'boot', bar: true, paint: 0x101214, doors: 0xe8e8e4, w: 1.03, wr: 0.34 },
  convert: { zF: 2.3, zR: -2.2, belt: 0.42, roofY: 0.98, r0: 0.25, r1: -0.85, back: 'boot', open: true, nose: 'wedge', chromeB: true },
  jeep: { zF: 1.95, zR: -1.85, belt: 0.5, roofY: 1.3, r0: 0.78, r1: -1.6, back: 'spare', open: true, rollbar: true, ws: 0.82, nose: 'tall', clad: true, ZF: 1.25, ZR: -1.2, wr: 0.4 },
  box: { zF: 2.2, zR: -3.4, belt: 0.55, roofY: 1.4, r0: 1.0, r1: -0.55, back: 'box', ws: 1.55, nose: 'tall', cargo: 2.3, ZR: -2.4, w: 1.1, wr: 0.38, paint2: 0xe6e3dc },
  micro: { zF: 1.5, zR: -1.4, belt: 0.48, roofY: 1.18, r0: 0.55, r1: -1.28, back: 'hatch', ws: 1.05, nose: 'round', ZF: 0.95, ZR: -0.95, w: 0.86, wr: 0.27, small: true, tone: 0xe8e6e0 },
  cruiser: { zF: 2.2, zR: -2.3, belt: 0.52, roofY: 1.32, r0: 0.55, r1: -2.2, back: 'spare', clad: true, rack: 'cans', nose: 'tall', ws: 0.95, w: 1.06, wr: 0.38, paint: 0xcab48a, tone: 0xe6e3dc },
  oldsedan: { zF: 2.35, zR: -2.35, belt: 0.44, roofY: 1.1, r0: 0.25, r1: -1.0, back: 'boot', chromeB: true, rust: true, nose: 'tall' },
  minibus: { zF: 2.0, zR: -3.2, belt: 0.6, roofY: 1.6, r0: 1.4, r1: -3.1, back: 'hatch', ws: 1.75, nose: 'tall', ZF: 1.15, ZR: -2.25, w: 1.08, wr: 0.36, rack: 'bags', long: true, tone: 0xe8e6e0, rust: true },
  ranger: { zF: 2.15, zR: -2.2, belt: 0.5, roofY: 1.28, r0: 0.5, r1: -2.1, back: 'spare', clad: true, rails: true, nose: 'tall', w: 1.05, wr: 0.37, paint: 0x2e4a2a, doors: 0xd8d4c4, bar: 'amber' },
  hauler: { zF: 2.3, zR: -4.2, belt: 0.6, roofY: 1.5, r0: 1.1, r1: -0.5, back: 'logs', ws: 1.6, nose: 'tall', ZR: -3.0, w: 1.12, wr: 0.42, cargo: 1.25, chromeB: true },
  sports: { zF: 2.25, zR: -2.1, belt: 0.38, roofY: 0.97, r0: 0.0, r1: -0.85, back: 'boot', nose: 'wedge', ws: 0.7, w: 1.06, wr: 0.34, scoop: true, paint: 0xb81a14, tone: 0x14161a },
  ambulance: { zF: 2.2, zR: -3.4, belt: 0.55, roofY: 1.45, r0: 1.0, r1: -0.55, back: 'box', ws: 1.55, nose: 'tall', cargo: 2.4, ZR: -2.4, w: 1.1, wr: 0.38, paint: 0xe8e8e4, paint2: 0xe8e8e4, bar: true },
  hearse: { zF: 2.35, zR: -3.2, belt: 0.44, roofY: 1.14, r0: 0.3, r1: -3.1, back: 'hatch', ZR: -2.25, long: true, chromeB: true, paint: 0x0c0d0f, w: 1.03 },
  rally: { zF: 1.95, zR: -1.8, belt: 0.44, roofY: 1.1, r0: 0.45, r1: -1.66, back: 'hatch', ZF: 1.2, ZR: -1.15, ws: 1.1, nose: 'round', w: 0.98, wr: 0.32, scoop: true, rack: 'cans', paint: 0x1e4ab8 },
  lowrider: { zF: 2.4, zR: -2.4, belt: 0.4, roofY: 1.0, r0: 0.25, r1: -1.0, back: 'boot', chromeB: true, nose: 'tall', paint: 0x5a1a6a, w: 1.04 },
  icecream: { zF: 2.0, zR: -3.0, belt: 0.58, roofY: 1.55, r0: 1.2, r1: -0.5, back: 'box', ws: 1.6, nose: 'round', cargo: 2.0, ZR: -2.1, w: 1.06, wr: 0.36, paint: 0xf0d8e0, paint2: 0xf4f0e8 },
  swat: { zF: 2.3, zR: -3.2, belt: 0.62, roofY: 1.5, r0: 0.9, r1: -3.1, back: 'hatch', ws: 1.2, nose: 'tall', ZF: 1.3, ZR: -2.3, w: 1.14, wr: 0.42, clad: true, bar: true, paint: 0x14161a, tone: 0x14161a },
  safari: { zF: 2.2, zR: -2.3, belt: 0.52, roofY: 1.32, r0: 0.55, r1: -2.2, back: 'spare', clad: true, rack: 'bags', nose: 'tall', ws: 0.95, w: 1.06, wr: 0.38, paint: 0xa8946a, tone: 0x3a3226, rust: true },
  keivan: { zF: 1.45, zR: -1.55, belt: 0.5, roofY: 1.32, r0: 0.95, r1: -1.45, back: 'hatch', ws: 1.3, nose: 'round', ZF: 0.95, ZR: -1.0, w: 0.88, wr: 0.27, small: true, paint: 0xd8d4c8 },
  limo: { zF: 2.35, zR: -3.7, belt: 0.42, roofY: 1.08, r0: 0.3, r1: -2.3, back: 'boot', ZR: -2.65, paint: 0x0c0d0f, chromeB: true, long: true, w: 1.02 },
};
function buildCar(color, style) {
  const S = CAR_STYLES[style] || CAR_STYLES.sedan, suv = S.back === 'spare', boot = S.back === 'boot', boxy = S.back === 'box' || S.back === 'logs', hatchy = !boot && !boxy;
  if (S.paint) color = S.paint;
  if (S.rust) color = [0x8a4a2a, 0x6a5a3a, 0x4a5a5a, 0x9a8a6a, 0x5a3a2a, 0x7a2a1a][Math.floor(Math.random() * 6)];
  const base = mats(), paint = std(color, S.rust ? { roughness: 0.85, metalness: 0.1 } : { roughness: 0.38, metalness: 0.3 });
  const M = { ...base, paint, bark: std(0x5a3f28, { roughness: 0.95 }), logEnd: std(0xc8a070, { roughness: 0.9 }), can: std(0x3a5a2a, { roughness: 0.6 }), bag: std(0x6a4a8a, { roughness: 0.9 }), bag2: std(0x2a6a7a, { roughness: 0.9 }), roof: S.tone != null ? std(S.tone, { roughness: 0.45, metalness: 0.2 }) : paint, doorP: std(S.doors ?? color, { roughness: 0.38, metalness: 0.3 }),
    wood: std(0x6a4426, { roughness: 0.7 }), cargo: std(S.paint2 ?? 0xe6e3dc, { roughness: 0.6 }), red: std(0xd01818, { emissive: 0x600000 }), blue: std(0x1840e0, { emissive: 0x000a60 }),
    tail: std(0x9a1010, { emissive: 0x300000 }), rev: std(0xdcdcdc, { emissive: 0x101010, roughness: 0.2 }), chrome: std(0xc8ccd0, { roughness: 0.22, metalness: 0.9 }), trim: std(0x1b1c1e, { roughness: 0.6, metalness: 0.1 }), clad: std(S.clad ? 0x55585c : 0x1b1c1e, { roughness: 0.8 }), amber: std(0xd88a20, { emissive: 0x301800 }) };
  const K = new Kit(M), root = new THREE.Group();
  const WR = (S.wr ?? 0.32) + 0.11, WY = -0.28, ZF = S.ZF ?? 1.32, ZR = S.ZR ?? -1.3, YB = -0.18;
  const zF = S.zF, zR = S.zR, belt = S.belt, roofY = S.roofY, ws = S.ws ?? 0.95, roofZ0 = S.r0, roofZ1 = S.r1;
  const bz = roofZ1 - 0.5;   // (where a boot's lid starts, behind the back window)
  // the nose: how the front comes up from the bumper to the bonnet (a tall flat grille, a low wedge, a round one)
  const nose = S.nose === 'tall' ? [[zF, belt - 0.06], [zF - 0.06, belt - 0.02]] : S.nose === 'wedge' ? [[zF, 0.12], [zF - 0.25, 0.3]] : S.nose === 'round' ? [[zF, 0.18], [zF - 0.08, 0.32], [zF - 0.25, belt - 0.06]] : [[zF, 0.2], [zF - 0.1, 0.36]];
  // sides: one panel each, front to back, with the arches cut in; cladding along the bottom
  const backTop = boxy ? belt : belt;
  const side = [[zF - 0.04, YB], ...nose, [Math.min(zF - 0.3, ws + 0.25), belt - 0.02], [zR + 0.12, backTop], [zR + 0.02, backTop - 0.1], [zR, YB + 0.05], [zR + 0.04, YB], ...arch(ZR, WY, WR, YB), [(ZF + ZR) / 2, YB], ...arch(ZF, WY, WR, YB)];
  for (const s of [-1, 1]) {
    K.add(slab(side, 0.2, 0.03), 'paint', _v.set(s * 0.77, 0, 0));
    K.path(arch(ZF, WY, WR + 0.03, YB).map(([z, y]) => [s * 0.875, y, z]), 0.03, 'clad');
    K.path(arch(ZR, WY, WR + 0.03, YB).map(([z, y]) => [s * 0.875, y, z]), 0.03, 'clad');
    if (S.clad) K.box(0.03, 0.12, ZF - ZR - 2 * WR - 0.1, 'clad', s * 0.875, -0.1, (ZF + ZR) / 2);
    if (S.wood) K.box(0.012, belt - 0.05, ZF - ZR - 2 * WR - 0.1, 'wood', s * 0.878, belt / 2 - 0.03, (ZF + ZR) / 2).box(0.016, 0.03, zF - zR - 0.7, 'chrome', s * 0.879, belt - 0.05, (zF + zR) / 2 - 0.1);
    if (S.doors) K.box(0.012, belt + 0.12, 1.75, 'doorP', s * 0.878, (belt + YB) / 2 + 0.02, 0.05);
    if (!S.small) K.box(0.01, 0.55, 0.012, 'trim', s * 0.872, 0.15, ws - 0.13).box(0.01, 0.55, 0.012, 'trim', s * 0.872, 0.15, -0.3);
    if (!boxy && !S.small) K.box(0.01, 0.5, 0.012, 'trim', s * 0.872, 0.17, -1.2);
    K.box(0.02, 0.03, 0.12, 'chrome', s * 0.878, 0.33, ws - 0.4);
    mirror(K, s, s * 0.86, belt + 0.12, ws - 0.1, 0.13);
    // lamps: tall ones up the back corners (a hatch or tailgate), low ones on a boot
    if (S.open && suv) K.box(0.16, 0.13, 0.05, 'tail', s * 0.7, belt - 0.14, zR - 0.03).box(0.16, 0.06, 0.051, 'rev', s * 0.7, belt - 0.255, zR - 0.03);   // (an open jeep: small square lamps set low in the back corners)
    else if (hatchy) K.box(0.1, 0.42, 0.05, 'tail', s * 0.72, belt + 0.2, zR - 0.03).box(0.1, 0.08, 0.051, 'rev', s * 0.72, belt - 0.06, zR - 0.03);
    else if (boxy) K.box(0.14, 0.3, 0.05, 'tail', s * 0.85, 0.35, zR - 0.03).box(0.1, 0.08, 0.051, 'rev', s * 0.85, 0.12, zR - 0.03);
    else K.box(0.3, 0.12, 0.05, 'tail', s * 0.6, 0.34, zR - 0.03).box(0.12, 0.06, 0.051, 'rev', s * 0.33, 0.34, zR - 0.03);
    const ly = S.nose === 'tall' ? belt - 0.2 : S.nose === 'wedge' ? 0.12 : 0.26;
    if (S.nose === 'round' || S.small) K.add(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), 'lamp', _v.set(s * 0.55, ly, zF + 0.012), [Math.PI / 2, 0, 0]);
    else K.box(S.long || S.bar ? 0.38 : 0.32, S.nose === 'wedge' ? 0.08 : 0.13, 0.05, 'lamp', s * 0.56, ly, zF + 0.012);
    K.box(0.1, 0.08, 0.05, 'amber', s * 0.78, ly - 0.02, zF - 0.04);
  }
  // the bonnet, the front end, the bumpers (their own pieces)
  const noseTop = nose[nose.length - 1];
  K.add(slab([[zF + 0.02, YB], ...nose.map(([z, y]) => [z + 0.02, y]), [Math.min(noseTop[0] - 0.1, ws + 0.4), belt - 0.01], [ws, belt + 0.01], [ws, YB]], 1.28, 0.03), 'paint');
  const gy = S.nose === 'tall' ? (belt + 0.1) / 2 : S.nose === 'wedge' ? 0.02 : 0.2;
  K.box(S.nose === 'tall' ? 1.0 : 0.7, S.nose === 'tall' ? belt - 0.1 : 0.12, 0.04, S.chromeB ? 'chrome' : 'trim', 0, gy, zF + 0.03);
  const bumpF = new THREE.Group(), bumpR = new THREE.Group(), bm = S.chromeB ? 'chrome' : 'clad';
  new Kit(M).box(1.66, S.chromeB ? 0.12 : 0.2, 0.14, bm, 0, -0.07, zF + 0.06).build(bumpF);
  new Kit(M).box(1.66, S.chromeB ? 0.12 : 0.2, 0.14, bm, 0, -0.07, zR - 0.06).box(0.32, 0.15, 0.012, 'gauge', 0, hatchy ? 0.12 : -0.05, zR - 0.135).build(bumpR);
  bumpF.userData.end = 1; bumpR.userData.end = -1;
  // the cabin: floor, roof, pillars; the back (a tailgate, a boot, a box)
  K.box(1.4, 0.05, Math.max(1, zF - zR - 1.4), 'trim', 0, -0.16, (zF + zR) / 2 - 0.2);
  if (!S.open) K.add(slab([[roofZ0 + 0.06, roofY - 0.06], [roofZ0, roofY], [roofZ1 + 0.05, roofY + 0.01], [roofZ1, roofY - 0.06]], 1.48, 0.03), 'roof');
  if (S.rails) for (const x of [-0.45, 0.45]) K.box(0.04, 0.04, roofZ0 - roofZ1 - 0.3, 'trim', x, roofY + 0.04, (roofZ0 + roofZ1) / 2);
  for (const s of [-1, 1]) {
    K.tube([s * 0.8, belt, ws], [s * 0.74, roofY - 0.02, roofZ0], 0.035, S.open ? 'chrome' : 'paint');   // A
    if (S.open) continue;
    K.tube([s * 0.79, belt, -0.33], [s * 0.75, roofY - 0.02, -0.33], 0.045, 'trim');   // B
    if (S.long) K.tube([s * 0.79, belt, -1.5], [s * 0.75, roofY - 0.02, -1.5], 0.05, 'paint');
    if (hatchy) { const cz = Math.max(zR + 0.5, -1.25); if (!S.small) K.tube([s * 0.79, belt, cz], [s * 0.75, roofY - 0.02, cz], 0.05, 'paint'); K.box(0.08, roofY - belt, 0.14, 'paint', s * 0.76, (belt + roofY) / 2, zR + 0.1); }   // C, D
    else if (boot) K.tube([s * 0.79, belt, bz], [s * 0.74, roofY - 0.02, roofZ1], 0.06, 'paint');   // C, sloping to the boot
    else K.box(0.08, roofY - belt, 0.14, 'paint', s * 0.76, (belt + roofY) / 2, roofZ1 + 0.07);
  }
  if (S.open) K.box(1.5, 0.04, 0.05, 'chrome', 0, roofY - 0.02, roofZ0);   // (the windscreen's frame along the top)
  if (S.rollbar) for (const z of [-0.6]) { for (const s of [-1, 1]) K.tube([s * 0.72, belt, z], [s * 0.66, roofY - 0.05, z], 0.045, 'trim'); K.tube([-0.66, roofY - 0.05, z], [0.66, roofY - 0.05, z], 0.045, 'trim'); }
  if (hatchy) {
    K.box(1.4, belt + 0.12, 0.05, 'paint', 0, (belt + YB) / 2 + 0.05, zR + 0.03);   // the tailgate's lower half
    if (suv) K.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 16), 'rubber', _v.set(0, 0.42, zR - 0.15), [Math.PI / 2, 0, 0]);   // the spare, on the back door
    if (suv) K.add(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16), 'clad', _v.set(0, 0.42, zR - 0.27), [Math.PI / 2, 0, 0]);
  } else if (boot) {
    K.add(slab([[bz, belt], [bz - 0.15, belt + 0.06], [zR + 0.05, belt + 0.06], [zR, belt - 0.05], [zR, YB], [bz, YB]], 1.48, 0.03), 'paint');   // the boot
    if (S.open) K.add(slab([[roofZ1 + 0.1, belt + 0.02], [roofZ1 - 0.1, belt + 0.16], [bz + 0.05, belt + 0.12], [bz, belt + 0.02]], 1.3, 0.02), 'trim');   // (the top, folded)
  } else {
    if (S.back === 'logs') {
      // a flatbed with stakes up the sides, logs chained down on it
      const z0 = roofZ1 - 0.15, dy = 0.42;
      K.box(2.0, 0.12, z0 - zR, 'frame', 0, dy, (z0 + zR) / 2).box(1.9, 0.9, 0.08, 'frame', 0, dy + 0.5, z0 - 0.04);
      for (const s2 of [-1, 1]) for (let z = z0 - 0.4; z > zR + 0.1; z -= 1.1) K.box(0.08, 1.0, 0.08, 'steel', s2 * 0.95, dy + 0.55, z);
      const lz = (z0 + zR) / 2, ll = z0 - zR + 0.6;
      [[-0.55, 0.28], [0, 0.3], [0.55, 0.27], [-0.28, 0.75], [0.28, 0.76], [0, 1.18]].forEach(([x, y]) => {
        const rr = 0.26 + Math.random() * 0.05;
        K.add(new THREE.CylinderGeometry(rr, rr, ll, 9), 'bark', _v.set(x, dy + y, lz - 0.3), [Math.PI / 2, 0, 0]);
        K.add(new THREE.CylinderGeometry(rr - 0.03, rr - 0.03, ll + 0.02, 9), 'logEnd', _v.set(x, dy + y, lz - 0.3), [Math.PI / 2, 0, 0]);
      });
      for (const z of [lz + 1, lz - 1.4]) K.box(1.96, 0.03, 0.04, 'steel', 0, dy + 1.45, z);
    } else {
    // the box on the back: tall, pale, roller door at the end
    const z0 = roofZ1 + 0.05, h = S.cargo;
    K.box(1.95, h - YB, z0 - zR, 'cargo', 0, (h + YB) / 2, (z0 + zR) / 2);
    K.box(1.7, h - YB - 0.3, 0.02, 'steel', 0, (h + YB) / 2 - 0.05, zR - 0.01);
    for (let y = YB + 0.25; y < h - 0.2; y += 0.2) K.box(1.7, 0.012, 0.025, 'frame', 0, y, zR - 0.02);
    }
  }
  // a roof rack: jerry cans strapped on, or a pile of bags and bundles under a rope
  if (S.rack) {
    const cz = (roofZ0 + roofZ1) / 2, L = roofZ0 - roofZ1 - 0.3;
    for (const x of [-0.6, 0.6]) K.box(0.04, 0.05, L, 'steel', x, roofY + 0.1, cz);
    for (let z = roofZ1 + 0.3; z < roofZ0 - 0.1; z += 0.5) K.box(1.24, 0.04, 0.04, 'steel', 0, roofY + 0.1, z);
    if (S.rack === 'cans') for (let i = 0; i < 4; i++) K.box(0.18, 0.4, 0.3, 'can', -0.36 + i * 0.24, roofY + 0.32, roofZ1 + 0.45);
    else for (let i = 0; i < 9; i++) { const w2 = 0.3 + Math.random() * 0.3; K.box(w2, 0.2 + Math.random() * 0.25, 0.3 + Math.random() * 0.4, i % 3 ? 'bag' : 'bag2', -0.4 + (i % 3) * 0.4, roofY + 0.25 + Math.floor(i / 6) * 0.2, cz - L / 2 + 0.4 + (i % 6) * (L - 0.8) / 6); }
  }
  // inside: two front seats, the back bench(es), the dash
  for (const s of [-1, 1]) {
    K.add(slab([[0.12, -0.14], [0.16, 0.08], [0.1, 0.13], [-0.36, 0.12], [-0.42, -0.14]], 0.5, 0.04), 'seat', _v.set(s * 0.38, 0, 0));
    K.add(slab([[-0.32, 0.08], [-0.47, 0.72], [-0.39, 0.76], [-0.22, 0.1]], 0.48, 0.04), 'seat', _v.set(s * 0.38, 0, 0));
  }
  if (!S.small && !boxy) for (const dz of S.long ? [0, -1.1] : [0]) K.add(slab([[-0.75 + dz, -0.14], [-0.75 + dz, 0.12], [-1.2 + dz, 0.12], [-1.25 + dz, -0.14]], 1.3, 0.04), 'seat').add(slab([[-1.15 + dz, 0.08], [-1.3 + dz, 0.7], [-1.22 + dz, 0.74], [-1.05 + dz, 0.1]], 1.3, 0.04), 'seat');
  K.add(slab([[0.9, 0.42], [0.86, 0.53], [0.6, 0.56], [0.48, 0.5], [0.5, 0.22], [0.78, 0.08]], 1.5, 0.02), 'trim');
  for (const x of [0.31, 0.45]) K.add(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 12), 'gauge', _v.set(x, 0.52, 0.53), [Math.PI / 2 - 0.5, 0, 0]);
  // (the muscle car's scoop and stripes; the cab's roof light; the cruiser's light bar and push bar)
  if (S.scoop) { K.box(0.5, 0.08, 0.6, 'paint', 0, belt + 0.03, ws + 0.6).box(0.4, 0.05, 0.02, 'trim', 0, belt + 0.05, ws + 0.91); for (const x of [-0.18, 0.18]) { K.box(0.16, 0.006, zF - ws, 'chrome', x, belt + 0.012, (zF + ws) / 2); K.box(0.16, 0.006, roofZ0 - roofZ1, 'chrome', x, roofY + 0.012, (roofZ0 + roofZ1) / 2); } }
  if (S.sign) { K.box(0.62, 0.2, 0.26, 'amber', 0, roofY + 0.12, (roofZ0 + roofZ1) / 2).box(0.66, 0.03, 0.3, 'trim', 0, roofY + 0.015, (roofZ0 + roofZ1) / 2);
    for (const sd of [-1, 1]) K.box(0.012, 0.08, zF - zR - 0.6, 'trim', sd * 0.876, 0.26, 0); }
  if (S.bar === 'amber') { const cz = roofZ0 - 0.3; K.box(1.2, 0.05, 0.26, 'trim', 0, roofY + 0.04, cz).box(1.1, 0.12, 0.22, 'amber', 0, roofY + 0.12, cz); }
  else if (S.bar) { const cz = (roofZ0 + roofZ1) / 2 + 0.15; K.box(1.2, 0.05, 0.26, 'trim', 0, roofY + 0.04, cz).box(0.52, 0.12, 0.22, 'red', -0.3, roofY + 0.12, cz).box(0.52, 0.12, 0.22, 'blue', 0.3, roofY + 0.12, cz);
    K.tube([-0.5, 0.05, zF + 0.25], [0.5, 0.05, zF + 0.25], 0.04, 'trim').tube([-0.5, -0.12, zF + 0.25], [-0.5, 0.35, zF + 0.25], 0.04, 'trim').tube([0.5, -0.12, zF + 0.25], [0.5, 0.35, zF + 0.25], 0.04, 'trim').tube([-0.5, 0.35, zF + 0.25], [0.5, 0.35, zF + 0.25], 0.04, 'trim'); }
  // underneath
  for (const z of [ZF, ZR]) K.tube([-0.6, WY, z], [0.6, WY, z], 0.04, 'frame');
  K.path([[-0.3, -0.3, 1.2], [-0.35, -0.33, -1.0], [-0.55, -0.31, zR + 0.05]], 0.028, 'steel');
  K.build(root);
  root.add(bumpF, bumpR);
  // the glass
  const GM = carGlass();
  const panes = [];
  const pane = (g, name) => { const m = new THREE.Mesh(g, GM); m.name = name; m.renderOrder = 3; g.computeBoundingBox(); m.userData.box = g.boundingBox.clone().expandByScalar(0.08); root.add(m); panes.push(m); };
  const wsH = Math.hypot(ws - roofZ0, roofY - belt);
  pane(new THREE.PlaneGeometry(1.46, wsH).rotateX(-Math.atan2(ws - roofZ0, roofY - belt)).translate(0, (belt + roofY) / 2, (ws + roofZ0) / 2), 'windscreen');
  if (!S.open) {
    if (hatchy) pane(new THREE.PlaneGeometry(1.3, roofY - belt - 0.12).translate(0, (belt + roofY) / 2 + 0.02, zR + 0.04), 'backlight');
    else if (boot) { const bk = bz - 0.15, h2 = Math.hypot(roofZ1 - bk, roofY - belt - 0.06); pane(new THREE.PlaneGeometry(1.3, h2).rotateX(Math.atan2(roofZ1 - bk, roofY - belt - 0.06)).translate(0, (belt + 0.06 + roofY) / 2, (roofZ1 + bk) / 2), 'backlight'); }
    for (const sx of [-1, 1]) {
      const sh = new THREE.Shape(); [[ws - 0.02, belt + 0.01], [roofZ0 + 0.03, roofY - 0.04], [-0.33, roofY - 0.04], [-0.33, belt + 0.01]].forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
      pane(new THREE.ShapeGeometry(sh).rotateY(-Math.PI / 2).translate(sx * 0.79, 0, 0), sx > 0 ? 'door L' : 'door R');
      if (boxy) continue;
      const sh2 = new THREE.Shape(); (hatchy ? [[-0.36, belt + 0.01], [-0.36, roofY - 0.04], [zR + 0.18, roofY - 0.04], [zR + 0.18, belt + 0.01]] : [[-0.36, belt + 0.01], [-0.36, roofY - 0.04], [roofZ1 + 0.05, roofY - 0.05], [bz + 0.03, belt + 0.03]]).forEach(([z, y], i) => i ? sh2.lineTo(z, y) : sh2.moveTo(z, y));
      pane(new THREE.ShapeGeometry(sh2).rotateY(-Math.PI / 2).translate(sx * 0.785, 0, 0), sx > 0 ? 'rear L' : 'rear R');
    }
  }
  const wheel = new THREE.Group(); wheel.position.set(...CAR.seat.wheel.c); wheel.rotation.x = CAR.seat.wheel.tilt;
  const SK = new Kit(M);
  SK.add(new THREE.TorusGeometry(0.17, 0.016, 6, 22), 'trim').box(0.32, 0.025, 0.02, 'trim', 0, 0, 0).box(0.025, 0.16, 0.02, 'trim', 0, -0.08, 0);
  SK.add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 10), 'trim', _v.set(0, 0, 0.02), [Math.PI / 2, 0, 0]);
  SK.build(wheel); root.add(wheel);
  // (wider or narrower than the rest: the whole body, the seats and wheel kept where the crew sit)
  if (S.w && S.w !== 1) for (const c of root.children) if (c !== wheel) c.scale.x = S.w;
  return { root, wheel, panes, bumpers: [bumpF, bumpR], tailLamp: M.tail, rev: M.rev, bar: S.bar && S.bar !== 'amber' ? [M.red, M.blue] : null };
}

const CAR = {
  ...TRUCK, name: 'SUV', mass: 1400, inertia: [2200, 2500, 700], power: 70000, maxForce: 9000, vmax: 38, steer: 0.58,
  wheels: TRUCK.wheels.map((w, i) => ({ ...w, at: [w.at[0] > 0 ? 0.74 : -0.74, -0.06, i < 2 ? 1.32 : -1.3], r: 0.34, drive: i < 2 ? 0.3 : 0.2, k: 27200, c: 1300 })),
  hull: [[0.85, -0.22, 2.2], [-0.85, -0.22, 2.2], [0.85, -0.22, -2.2], [-0.85, -0.22, -2.2], [0.85, 0.42, 2.1], [-0.85, 0.42, 2.1], [0.85, 0.45, -2.15], [-0.85, 0.45, -2.15],
    [0.76, 1.14, 0.4], [-0.76, 1.14, 0.4], [0.76, 1.14, -2.0], [-0.76, 1.14, -2.0], [0, 1.16, -0.8], [0, -0.3, 0], [0, -0.3, 1.4], [0, -0.3, -1.4]],
  seat: { ...TRUCK.seat, pelvis: [0.38, 0.22, -0.08], feet: [[0.46, -0.1, 0.68], [0.3, -0.1, 0.7]], wheel: { c: [0.38, 0.55, 0.36], tilt: 0.45 } },
  eye: [0.38, 0.88, -0.02], exit: [1.45, 0, 0.1], exit2: [1.45, 0, -0.9], pbox: [0.9, 1.2, 2.3],
  solids: [[0, 0.12, 1.55, 0.87, 0.34, 0.62], [0, 0.6, -0.65, 0.85, 0.56, 1.45]],
  box: { c: [0, 0.12, 0], h: [0.87, 0.36, 2.2] }, box2: { c: [0, 0.82, -0.75], h: [0.8, 0.34, 1.35] }, hp: 380, engine: [0, 0.2, 1.6],
};
// a body style's physics: axles, hull points, solids, boxes and the seat all from its measurements
function carDef(base, S, o) {
  const ZF = S.ZF ?? 1.32, ZR = S.ZR ?? -1.3, W = S.w ?? 1, ws = S.ws ?? 0.95, top = S.cargo ?? S.roofY;
  const cz = S.cargo ? (S.r0 + S.zR) / 2 : (S.r0 + S.r1) / 2, hz = S.cargo ? (S.r0 - S.zR) / 2 : (S.r0 - S.r1) / 2, dy = Math.min(0.3, S.roofY - 1.08);
  const hull = [];
  if (S.cargo) for (const x of [0.95 * W, -0.95 * W]) hull.push([x, S.cargo, S.r1], [x, S.cargo, S.zR + 0.05]);
  for (const x of [0.85 * W, -0.85 * W]) hull.push([x, -0.22, S.zF - 0.1], [x, -0.22, S.zR + 0.1], [x, 0.42, S.zF - 0.2], [x, 0.45, S.zR + 0.05], [x * 0.9, S.roofY, S.r0 + 0.1], [x * 0.9, S.roofY, S.r1]);
  hull.push([0, S.roofY + 0.02, cz], [0, -0.3, 0], [0, -0.3, ZF], [0, -0.3, ZR]);
  const solids = [[0, 0.12, (S.zF + ws) / 2, 0.87 * W, 0.34, (S.zF - ws) / 2], [0, (S.belt + S.roofY) / 2, (S.r0 + S.r1) / 2, 0.85 * W, (S.roofY - S.belt) / 2 + 0.12, (S.r0 - S.r1) / 2]];
  if (S.cargo) solids.push([0, (S.cargo - 0.18) / 2, (S.r1 + S.zR) / 2, 0.97 * W, (S.cargo + 0.18) / 2, (S.r1 - S.zR) / 2]);
  if (S.back === 'boot') solids.push([0, 0.12, (S.r1 - 0.5 + S.zR) / 2, 0.87, 0.34, (S.r1 - 0.5 - S.zR) / 2]);
  return { ...base, ...o, boot: S.back === 'boot',
    wheels: base.wheels.map((w, i) => ({ ...w, at: [w.at[0] * W, w.at[1], i < 2 ? ZF + 0.04 : ZR - 0.04], r: S.wr ?? w.r, k: w.k * (o.mass ?? base.mass) / base.mass, c: w.c * Math.sqrt((o.mass ?? base.mass) / base.mass) })),
    hull, solids, box: { c: [0, 0.1, (S.zF + S.zR) / 2], h: [0.87 * W, 0.34, (S.zF - S.zR) / 2] },
    box2: { c: [0, (S.belt + top) / 2 + 0.02, cz], h: [0.8 * W, (top - S.belt) / 2, hz] },
    pbox: [0.9 * W, 1.2 + dy, (S.zF - S.zR) / 2],
    seat: { ...base.seat, pelvis: [0.38, 0.17 + dy * 0.6, -0.08] }, eye: [0.38, 0.82 + dy * 0.8, -0.02] };
}
const SEDAN = {
  ...CAR, name: 'SEDAN', mass: 1300, vmax: 40, wheels: CAR.wheels.map((w, i) => ({ ...w, at: [w.at[0], -0.08, i < 2 ? 1.38 : -1.36], r: 0.32 })),
  hull: CAR.hull.map(([x, y, z]) => [x, y > 1 ? 1.08 : y, y > 1 ? Math.max(-0.95, Math.min(0.3, z)) : z * 1.05]),
  solids: [[0, 0.12, 1.6, 0.87, 0.34, 0.7], [0, 0.55, -0.35, 0.85, 0.45, 0.85], [0, 0.12, -1.85, 0.87, 0.34, 0.45]],
  box: { c: [0, 0.1, 0], h: [0.87, 0.34, 2.3] }, box2: { c: [0, 0.76, -0.3], h: [0.8, 0.32, 0.8] }, hp: 340,
  seat: { ...CAR.seat, pelvis: [0.38, 0.17, -0.08] }, eye: [0.38, 0.82, -0.02], boot: true,
};
const CAR_DEFS = {
  suv: CAR, sedan: SEDAN,
  hatch: carDef(SEDAN, CAR_STYLES.hatch, { name: 'HATCHBACK', mass: 1050, inertia: [1700, 1900, 560], power: 56000, maxForce: 8000, vmax: 36, steer: 0.62, hp: 300 }),
  wagon: carDef(SEDAN, CAR_STYLES.wagon, { name: 'WAGON', mass: 1450, power: 66000, vmax: 37, hp: 360 }),
  coupe: carDef(SEDAN, CAR_STYLES.coupe, { name: 'COUPE', mass: 1250, power: 88000, maxForce: 9600, vmax: 45, steer: 0.6, hp: 320 }),
  muscle: carDef(SEDAN, CAR_STYLES.muscle, { name: 'MUSCLE CAR', mass: 1550, power: 118000, maxForce: 11000, vmax: 50, hp: 380 }),
  van: carDef(CAR, CAR_STYLES.van, { name: 'MINIVAN', mass: 1800, inertia: [2900, 3300, 950], power: 72000, maxForce: 9600, vmax: 34, steer: 0.54, hp: 420 }),
  taxi: carDef(SEDAN, CAR_STYLES.taxi, { name: 'TAXI', hp: 340 }),
  police: carDef(SEDAN, CAR_STYLES.police, { name: 'POLICE CRUISER', mass: 1500, power: 100000, maxForce: 10500, vmax: 46, hp: 460 }),
  convert: carDef(SEDAN, CAR_STYLES.convert, { name: 'CONVERTIBLE', mass: 1300, power: 84000, vmax: 44, hp: 280 }),
  jeep: carDef(CAR, CAR_STYLES.jeep, { name: 'JEEP', mass: 1350, inertia: [2000, 2300, 650], power: 72000, maxForce: 10500, vmax: 34, steer: 0.62, hp: 360 }),
  box: carDef(CAR, CAR_STYLES.box, { name: 'BOX TRUCK', mass: 3600, inertia: [7000, 8000, 2600], power: 120000, maxForce: 16000, vmax: 28, steer: 0.5, hp: 700 }),
  micro: carDef(SEDAN, CAR_STYLES.micro, { name: 'MICROCAR', mass: 750, inertia: [1000, 1100, 360], power: 36000, maxForce: 6000, vmax: 30, steer: 0.66, hp: 220 }),
  cruiser: carDef(CAR, CAR_STYLES.cruiser, { name: 'LAND CRUISER', mass: 1900, inertia: [3000, 3400, 950], power: 90000, maxForce: 12000, vmax: 36, hp: 520 }),
  oldsedan: carDef(SEDAN, CAR_STYLES.oldsedan, { name: 'OLD SEDAN', mass: 1350, power: 52000, vmax: 33, hp: 300 }),
  minibus: carDef(CAR, CAR_STYLES.minibus, { name: 'MINIBUS', mass: 2400, inertia: [4400, 5200, 1500], power: 82000, maxForce: 11000, vmax: 30, steer: 0.5, hp: 520 }),
  ranger: carDef(CAR, CAR_STYLES.ranger, { name: 'RANGER 4X4', mass: 1800, inertia: [2900, 3300, 950], power: 92000, maxForce: 12000, vmax: 38, hp: 500 }),
  hauler: carDef(CAR, CAR_STYLES.hauler, { name: 'LOG TRUCK', mass: 5200, inertia: [11000, 13000, 3800], power: 160000, maxForce: 22000, vmax: 26, steer: 0.46, hp: 900 }),
  sports: carDef(SEDAN, CAR_STYLES.sports, { name: 'SPORTS CAR', mass: 1300, power: 140000, maxForce: 12000, vmax: 58, steer: 0.6, hp: 300 }),
  ambulance: carDef(CAR, CAR_STYLES.ambulance, { name: 'AMBULANCE', mass: 3400, inertia: [6600, 7600, 2400], power: 125000, maxForce: 15000, vmax: 34, steer: 0.5, hp: 700 }),
  hearse: carDef(SEDAN, CAR_STYLES.hearse, { name: 'HEARSE', mass: 2200, inertia: [4200, 4800, 1050], power: 95000, maxForce: 11000, vmax: 40, steer: 0.5, hp: 440 }),
  rally: carDef(SEDAN, CAR_STYLES.rally, { name: 'RALLY CAR', mass: 1150, inertia: [1800, 2000, 600], power: 105000, maxForce: 11000, vmax: 46, steer: 0.66, hp: 340 }),
  lowrider: carDef(SEDAN, CAR_STYLES.lowrider, { name: 'LOWRIDER', mass: 1700, power: 80000, vmax: 38, hp: 380 }),
  icecream: carDef(CAR, CAR_STYLES.icecream, { name: 'ICE CREAM VAN', mass: 2800, inertia: [5200, 6000, 1900], power: 80000, maxForce: 11000, vmax: 28, steer: 0.52, hp: 560 }),
  swat: carDef(CAR, CAR_STYLES.swat, { name: 'ARMORED VAN', mass: 4200, inertia: [8200, 9400, 3000], power: 150000, maxForce: 18000, vmax: 34, steer: 0.48, hp: 1500 }),
  safari: carDef(CAR, CAR_STYLES.safari, { name: 'SAFARI 4X4', mass: 1950, inertia: [3000, 3400, 950], power: 88000, maxForce: 12000, vmax: 35, hp: 520 }),
  keivan: carDef(SEDAN, CAR_STYLES.keivan, { name: 'KEI VAN', mass: 800, inertia: [1100, 1200, 380], power: 34000, maxForce: 6000, vmax: 29, steer: 0.64, hp: 230 }),
  limo: carDef(SEDAN, CAR_STYLES.limo, { name: 'LIMOUSINE', mass: 2300, inertia: [4600, 5200, 1100], power: 110000, maxForce: 12000, vmax: 40, steer: 0.48, hp: 480 }),
};
// what's on the road: the town's mix (the city's has its cabs)
// what a vehicle's storage is called: a car's trunk, a pickup's bed, the quad's rack, the scooter's saddlebags
// the manual box: each gear's top speed (a share of the vehicle's top speed) and how hard it pulls
const GEAR_TOP = [0.28, 0.47, 0.66, 0.84, 1.0], GEAR_PULL = [1, 0.8, 0.62, 0.5, 0.42];
export const trunkName = (v) => v.kind === 'quad' ? 'RACK' : v.kind === 'scooter' ? 'SADDLEBAGS' : v.kind === 'tuktuk' ? 'LUGGAGE' : v.truck && !v.car ? 'TRUCK BED' : 'TRUNK';
export const TOWN_CARS = ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'hatch', 'hatch', 'wagon', 'wagon', 'coupe', 'muscle', 'van', 'van', 'convert', 'jeep', 'jeep', 'box', 'micro', 'police', 'sports', 'ambulance', 'hearse', 'rally', 'lowrider', 'icecream', 'keivan'];
// and what each part of the world drives besides (the city's cabs, the desert's off-roaders, the jungle's
// minibuses, the woods' rangers and log trucks)
export const THEME_CARS = { newyork: ['taxi', 'taxi', 'taxi', 'taxi', 'limo', 'swat', 'hearse', 'sports'], desert: ['cruiser', 'cruiser', 'oldsedan', 'oldsedan', 'jeep', 'safari', 'safari', 'rally'], jungle: ['minibus', 'minibus', 'oldsedan', 'jeep', 'jeep', 'safari', 'keivan'], forest: ['ranger', 'ranger', 'hauler', 'hauler', 'wagon', 'jeep', 'rally'] };
export const randomCar = (theme) => { const L = THEME_CARS[theme === true ? 'newyork' : theme]; return L && Math.random() < 0.35 ? L[Math.floor(Math.random() * L.length)] : TOWN_CARS[Math.floor(Math.random() * TOWN_CARS.length)]; };
// the road cars (pickup, SUV, sedan) tuned the GTA IV way: soft, barely damped springs with a long
// stroke (ridden a bit higher, so the sag on them doesn't sit them on the bump stops), a weak anti-roll
// bar and more of the weight thrown up toward the body, so they wallow, lean hard into a bend, dive
// under the brakes and squat away, and bob a few times after a bump. Brakes and tyres a bit stronger
// to go with it (it's floaty, not vague), and the engine holding it back when you come off the gas
for (const D of [TRUCK, CAR, SEDAN]) {
  D.arb *= 0.35; D.leverL = 0.3; D.leverK = 0.45; D.brakeF *= 1.35; D.steer *= 1.1; D.steerFade = 0.6; D.coast = 0.09; D.angDamp = 0.35;
  D.wheels = D.wheels.map(w => ({ ...w, k: w.k * 0.58, c: w.c * 0.5, rest: w.rest + 0.08, travel: w.travel + 0.14, grip: w.grip * 1.12 }));
}
export { CAR_PAINT, buildCar };
// the technical's gun: where it pivots, how far it swings, where the gunner's hands and eye go (in the
// gun's own frame: pitch group, barrel along z)
const TECH_GUN = { pivot: [0, 1.26, -1.3], eye: [0, 0.27, -0.78], rh: [0, -0.12, -0.19], lh: [0.07, -0.05, 0.1], muzzle: 0.85, guns: ['m249', 'm60', 'mg42', 'm249'] };

// ------------------------------------------------------------------ the camera on a vehicle
// Third person far / middle / close, and first person (V goes round them, starting in the middle).
// The mouse looks round freely; leave it alone three seconds and the camera eases round behind the
// way the vehicle's facing until you touch it again. Everything moves smoothly: changing distance,
// following, going into and out of first person.
const MODES = [{ d: 9, h: 2.4 }, { d: 6, h: 1.8 }, { d: 3.6, h: 1.3 }, { d: 0, h: 0 }];
export class VehicleCam {
  constructor() { this.mode = 1; try { const m = +localStorage.getItem('bleedout.vcam'); if (m >= 0 && m < 4 && localStorage.getItem('bleedout.vcam') !== null) this.mode = m; } catch {} this.d = 6; this.hgt = 1.8; this.fp = 0; this.yaw = 0; this.pitch = -0.18; this.idle = 9; this.follow = 0; this.dEff = 6; this.lastVY = null; }
  start(veh, camYaw) {
    this.yaw = Number.isFinite(camYaw) ? camYaw : Math.atan2(-Math.sin(veh.yaw()), -Math.cos(veh.yaw()));
    this.pitch = -0.18; this.idle = 9; this.follow = 1; this.lastVY = veh.yaw(); this.yawV = 0; this.tP = this.tR = 0; this.pvS = veh.mesh.position.clone(); this.pvL = veh.mesh.position.clone();
    const M = MODES[this.mode]; this.d = this.dEff = M.d || 0.01; this.hgt = M.h; this.fp = this.mode === 3 ? 1 : 0;
  }
  cycle() { this.mode = (this.mode + 1) % 4; try { localStorage.setItem('bleedout.vcam', String(this.mode)); } catch {} }   // (remembered: the next machine you get in, and the next time you play)   // (middle, close, first person, far, middle...)
  // dx, dy: mouse motion this frame; cam: the camera to place; real: seconds
  // chase: the mouse is flying the machine, so the camera stays behind it (no waiting)
  update(real, veh, dx, dy, cam, env, sens, chase = false) {
    const M = MODES[this.mode];
    const kD = 1 - Math.exp(-real * 3.2);
    this.fp += ((this.mode === 3 ? 1 : 0) - this.fp) * (1 - Math.exp(-real * 4.5));
    if (this.mode !== 3) { this.d += (M.d - this.d) * kD; this.hgt += (M.h - this.hgt) * kD; }
    // the vehicle's heading as a camera yaw (the camera looks along -z of its own yaw)
    const vy = veh.yaw(), camVY = Math.atan2(-Math.sin(vy), -Math.cos(vy));
    // first person: the head turns with the machine (the look is kept relative to it)
    if (this.lastVY != null) { const dvy = wrapA(vy - this.lastVY); this.yaw += dvy * this.fp; this.vyRate = (this.vyRate || 0) + (dvy / Math.max(1e-3, real) - (this.vyRate || 0)) * Math.min(1, real * 6); }
    this.lastVY = vy;
    const moved = Math.abs(dx) + Math.abs(dy) > 0.01;
    if (moved) { this.yaw -= dx * sens; this.pitch = clamp(this.pitch - dy * sens, -1.2, 0.9); this.idle = 0; this.follow = 0; }
    else this.idle += real;
    if (chase) this.idle = Math.max(this.idle, 3.01);
    // left alone: after three seconds it starts easing round behind (gently at first)
    if (this.idle > 3) {
      this.follow = Math.min(1, this.follow + real * (chase ? 1.5 : 0.6));
      const k = (1 - Math.exp(-real * 2.2)) * this.follow * this.follow;
      // (going backwards fast: look the way it's going)
      const back = veh.kind !== 'heli' && veh.vel.dot(veh.axis(2, _v)) < -4 && this.fp < 0.5;
      if (veh.kind === 'heli' && this.fp < 0.5) {
        // the minicopter: the camera swings round after it on a soft spring with some weight to it,
        // lagging well behind a quick turn and drifting on a little after the machine has stopped
        const w = this.follow * this.follow, h = Math.min(real, 0.05);
        this.yawV = (this.yawV || 0) + (wrapA(camVY - this.yaw) * 6 * w + ((this.vyRate || 0) * 0.7 * w - this.yawV) * 3.5) * h;   // (matching the machine's own turn: it only lags while the turn changes, then settles dead behind)
        this.yaw += this.yawV * h;
      } else this.yaw += wrapA((back ? camVY + Math.PI : camVY) - this.yaw) * k;
      const pWant = this.fp > 0.5 ? -0.05 : veh.kind === 'heli' ? -0.22 : -0.16;
      this.pitch += (pWant - this.pitch) * k;
    }
    // the minicopter, followed: the camera tips down with its nose (never up with it) and leans
    // with its bank, so the view goes the way the machine does; looking round freely, it doesn't
    let tp = 0, tr = 0;
    if (veh.kind === 'heli') {
      const f = veh.axis(2, _v), l = veh.axis(0, _v2), w = this.follow * this.follow;
      tp = Math.max(-0.16, Math.min(0, Math.asin(clamp(f.y, -1, 1))) * 0.3) * w; tr = clamp(Math.asin(clamp(l.y, -1, 1)) * 0.4, -0.19, 0.19) * w;   // (a share of it only, and hard limits: the horizon stays near level and the view out ahead)   // (a share of it only: the view stays out ahead)
    }
    const kt = 1 - Math.exp(-real * (veh.kind === 'heli' ? 0.7 : 5));   // (the heli's lean comes in slowly)
    this.tP = (this.tP || 0) + (tp - (this.tP || 0)) * kt; this.tR = (this.tR || 0) + (tr - (this.tR || 0)) * kt;
    const P = clamp(this.pitch + this.tP, -1.4, 0.9);
    // third person: on a boom behind a point over the vehicle, pulled in short of anything in the way
    // the minicopter: what the camera watches trails the machine on a spring, so it pulls away as it
    // speeds up or turns and the camera catches up after (part of the speed is led, to keep it near)
    let pv = veh.mesh.position;
    if (veh.kind === 'heli') {
      const S = this.pvS || (this.pvS = pv.clone());
      // (led by how far the machine actually moved, nearly all of it, so it only trails while the
      // speed changes; and only ever along the view, never off to a side or up and down, so the
      // machine stays in the middle of the picture)
      const L = this.pvL || (this.pvL = pv.clone());
      S.addScaledVector(_v3.subVectors(pv, L), 0.9).lerp(pv, 1 - Math.exp(-real * 2.4)); L.copy(pv);
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), off = _v3.subVectors(S, pv);
      const along = clamp(off.x * fx + off.z * fz, -2.5, 2.5);
      S.set(pv.x + fx * along, pv.y, pv.z + fz * along);
      pv = _v6.copy(S).lerp(veh.mesh.position, this.fp);
    }
    const pivot = _v.set(pv.x, pv.y + veh.def.pivot + (this.hgt - 1.8) * 0.4, pv.z);
    const cp = Math.cos(P), dir = _v2.set(-Math.sin(this.yaw) * cp, Math.sin(P), -Math.cos(this.yaw) * cp);
    let want = this.d;
    const hit = env.raycast(pivot, _v3.copy(dir).negate(), want + 0.3);
    if (hit) want = Math.max(0.5, hit.t - 0.3);
    this.dEff = want < this.dEff ? want : this.dEff + (want - this.dEff) * (1 - Math.exp(-real * 2.5));
    const p3 = _v4.copy(pivot).addScaledVector(dir, -this.dEff);
    // (and never under the ground)
    const gy = env.floorAt(p3.x, p3.z) + 0.35; if (p3.y < gy) p3.y = gy;
    _e.set(P, this.yaw, -this.tR, 'YXZ'); const q3 = _q.setFromEuler(_e);
    // first person: at the rider's eyes, turning and tipping with the machine
    const eyeL = _v5.set(...veh.def.eye), eye = eyeL.applyQuaternion(veh.mesh.quaternion).add(pv);
    const rel = wrapA(this.yaw - camVY);
    _e.set(this.pitch, rel + Math.PI, 0, 'YXZ');
    const qF = _q2.copy(veh.mesh.quaternion).multiply(new THREE.Quaternion().setFromEuler(_e));
    const f = this.fp * this.fp * (3 - 2 * this.fp);
    cam.position.lerpVectors(p3, eye, f);
    cam.quaternion.slerpQuaternions(q3, qF, f);
    return f;
  }
}
