// A pane breaking into real pieces of itself: cracks run out from where it was hit (spokes, crossed
// by rings), the cells between them become slabs of glass the pane's own thickness that fall, tumble,
// knock off walls, land, break again if they land hard, and lie flat where they stop. Some up at the
// frame hang on a moment (or for good) before they drop. The fine glitter is still Debris 'glass'.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix3();
const MAX = 260;   // pieces about at once (the oldest lying ones go first)

// a convex polygon ([[x, y], ...]) cut by the half-plane n·p <= d
function clip(poly, nx, ny, d) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * ny - d, db = b[0] * nx + b[1] * ny - d;
    if (da <= 0) out.push(a);
    if ((da < 0) !== (db < 0) && da !== db) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function centroid(poly) {
  let cx = 0, cy = 0, A = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], c = a[0] * b[1] - b[0] * a[1]; A += c; cx += (a[0] + b[0]) * c; cy += (a[1] + b[1]) * c; }
  if (Math.abs(A) < 1e-9) { const n = poly.length; return [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n]; }
  return [cx / (3 * A), cy / (3 * A)];
}
// a slab: the polygon (about its own centre) top and bottom, its edges round the sides
function slabGeo(poly, th) {
  const h = th / 2, v = [], n = poly.length;
  if (area(poly) < 0) poly = poly.slice().reverse();
  for (let i = 1; i < n - 1; i++) {
    const a = poly[0], b = poly[i], c = poly[i + 1];
    v.push(a[0], a[1], h, b[0], b[1], h, c[0], c[1], h);
    v.push(a[0], a[1], -h, c[0], c[1], -h, b[0], b[1], -h);
  }
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    v.push(a[0], a[1], h, a[0], a[1], -h, b[0], b[1], -h, a[0], a[1], h, b[0], b[1], -h, b[0], b[1], h);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return g;
}

export class GlassShards {
  constructor(game) {
    this.game = game;
    this.items = [];
    this.mat = new THREE.MeshStandardMaterial({ color: 0xa9c2c6, roughness: 0.03, metalness: 0.55, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    this.stepT = 0;
  }
  reset() { for (const o of this.items) this.drop(o); this.items.length = 0; }
  drop(o) { this.game.scene.remove(o.mesh); o.mesh.geometry.dispose(); }

  // the pane broken: its box (already gone from the world: pass its bounds), the hit point, the
  // blow's way, how hard. Returns how many pieces it made.
  shatter(min, max, at, dir, force = 1) {
    const sx = max.x - min.x, sy = max.y - min.y, sz = max.z - min.z, alongX = sx > sz;
    const L = alongX ? sx : sz, th = Math.max(0.006, Math.min(0.018, alongX ? sz : sx));
    const cx = (min.x + max.x) / 2, cy = (min.y + max.y) / 2, cz = (min.z + max.z) / 2;
    // the pane's frame: e1 along it, e2 up, en through it
    const e1 = new THREE.Vector3(alongX ? 1 : 0, 0, alongX ? 0 : 1), e2 = new THREE.Vector3(0, 1, 0), en = new THREE.Vector3().crossVectors(e1, e2);
    const basis = new THREE.Matrix4().makeBasis(e1, e2, en), qP = new THREE.Quaternion().setFromRotationMatrix(basis);
    const hu = L / 2, hv = sy / 2;
    // where it broke, in the pane's own (u, v)
    let iu = rand(-0.2, 0.2) * L, iv = rand(-0.2, 0.2) * sy;
    if (at) { iu = (at.x - cx) * e1.x + (at.z - cz) * e1.z; iv = at.y - cy; }
    iu = Math.max(-hu * 0.95, Math.min(hu * 0.95, iu)); iv = Math.max(-hv * 0.95, Math.min(hv * 0.95, iv));
    const sg = dir ? Math.sign(dir.x * en.x + dir.z * en.z) || 1 : 1;
    // the cracks: spokes out from the hit, rings across them (closer in at the middle, more with a
    // harder blow), every crossing nudged so no two cells are alike
    const nS = Math.round(Math.min(14, 7 + force * 2.2 + rand(0, 2))), span = Math.hypot(Math.max(hu - iu, hu + iu), Math.max(hv - iv, hv + iv)) * 1.05;
    const ang = []; for (let i = 0; i < nS; i++) ang.push((i + rand(-0.3, 0.3)) / nS * Math.PI * 2);
    const rings = [0]; { let r = rand(0.03, 0.06) / Math.sqrt(force); while (r < span) { rings.push(r); r *= rand(1.6, 2.2); } rings.push(span * 1.6); }
    const R = ang.map(() => rings.map((r, k) => (k === 0 ? 0 : r * rand(0.82, 1.18))));
    const rect = (p) => { p = clip(p, 1, 0, hu); p = clip(p, -1, 0, hu); p = clip(p, 0, 1, hv); return clip(p, 0, -1, hv); };
    let made = 0;
    for (let i = 0; i < nS; i++) {
      const j = (i + 1) % nS, a0 = ang[i], a1 = ang[j] + (j === 0 ? Math.PI * 2 : 0);
      for (let k = 0; k < rings.length - 1; k++) {
        const P = (a, r) => [iu + Math.cos(a) * r, iv + Math.sin(a) * r];
        let poly = k === 0 ? [P(a0, 0), P(a0, R[i][1]), P(a1, R[j][1])]
          : [P(a0, R[i][k]), P(a0, R[i][k + 1]), P(a1, R[j][k + 1]), P(a1, R[j][k])];
        // a wide outer cell: split down the middle (a long sliver of glass is rare)
        const polys = [];
        if (k > 1 && (a1 - a0) * R[i][k] > 0.35) {
          const am = (a0 + a1) / 2, rm = (R[i][k] + R[j][k]) / 2 * rand(0.95, 1.05), rm2 = (R[i][k + 1] + R[j][k + 1]) / 2;
          polys.push([P(a0, R[i][k]), P(a0, R[i][k + 1]), P(am, rm2), P(am, rm)], [P(am, rm), P(am, rm2), P(a1, R[j][k + 1]), P(a1, R[j][k])]);
        } else polys.push(poly);
        for (let p of polys) {
          p = rect(p);
          if (p.length < 3) continue;
          const A = Math.abs(area(p)); if (A < 1e-5) continue;
          const [ccu, ccv] = centroid(p), dist = Math.hypot(ccu - iu, ccv - iv);
          const wp = new THREE.Vector3(cx, cy, cz).addScaledVector(e1, ccu).addScaledVector(e2, ccv);
          const near = Math.max(0, 1 - dist / 0.9);
          // the tiniest bits by the hit are just glitter
          if (A < 0.0012) {
            if (Math.random() < 0.6) this.game.debris?.add('glass', wp, _v.copy(en).multiplyScalar(sg * rand(1, 4) * force).add(_a.set(rand(-0.6, 0.6), rand(-0.3, 0.8), rand(-0.6, 0.6))), Math.sqrt(A) * 1.3, 0xd8e8ec);
            continue;
          }
          // out through the pane, fast near the hit, the far ones mostly just let go
          const sp = (0.25 + 3.2 * near * near * rand(0.6, 1.2)) * force;
          const v = en.clone().multiplyScalar(sg * sp).add(_a.set(rand(-0.3, 0.3), rand(-0.2, 0.5) * near, rand(-0.3, 0.3)));
          if (dir) v.addScaledVector(dir, sp * 0.3);
          // up at the frame, far from the hit: some hang on in it a while, a few for good
          const edge = p.some(q => Math.abs(Math.abs(q[0]) - hu) < 1e-4 || Math.abs(Math.abs(q[1]) - hv) < 1e-4);
          let hold = 0;
          if (edge && dist > 0.3 && force < 2.2 && Math.random() < 0.55) hold = Math.random() < 0.3 ? Infinity : rand(0.3, 6);
          if (hold) v.set(0, 0, 0);
          this.add(p.map(q => [q[0] - ccu, q[1] - ccv]), th, wp, qP, v, hold, 0);
          made++;
        }
      }
    }
    return made;
  }

  // one piece: its outline (about its centre, in its own plane), thickness, where, which way it
  // faces, its velocity; hold: seconds it stays put first; gen: how many times it's broken already
  add(poly, th, p, q, v, hold = 0, gen = 0) {
    if (this.items.length >= MAX) { const i = this.items.findIndex(o => o.rest > 1 || o.hold === Infinity); this.drop(this.items.splice(Math.max(0, i), 1)[0]); }
    const mesh = new THREE.Mesh(slabGeo(poly, th), this.mat);
    mesh.position.copy(p); mesh.quaternion.copy(q); mesh.renderOrder = 3;
    this.game.scene.add(mesh);
    let r = 0; for (const c of poly) r = Math.max(r, Math.hypot(c[0], c[1]));
    const A = Math.abs(area(poly)), spin = hold ? 0 : rand(2, 9) / Math.max(0.4, Math.sqrt(A) * 6);
    const o = { mesh, poly, th, r, A, v: v.clone(), w: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(spin), hold, gen, rest: 0, t: 0, T: rand(45, 70) };
    this.items.push(o);
    return o;
  }

  // a piece that's hit the floor too hard: in two along a crack across it, each its own way
  split(o, n) {
    const a = rand(0, Math.PI), nx = Math.cos(a), ny = Math.sin(a), d = rand(-0.2, 0.2) * o.r;
    const halves = [clip(o.poly, nx, ny, d), clip(o.poly, -nx, -ny, -d)];
    const sp = o.v.length();
    for (const h of halves) {
      if (h.length < 3 || Math.abs(area(h)) < 4e-4) {
        if (h.length >= 3) { const c = centroid(h); this.game.debris?.add('glass', o.mesh.localToWorld(_a.set(c[0], c[1], 0)), _v.set(rand(-1, 1), rand(0.5, 1.5), rand(-1, 1)), 0.03, 0xd8e8ec); }
        continue;
      }
      const c = centroid(h), wp = o.mesh.localToWorld(new THREE.Vector3(c[0], c[1], 0));
      const out = wp.clone().sub(o.mesh.position).setY(0).normalize();
      const v = new THREE.Vector3(o.v.x * 0.4, Math.abs(o.v.y) * rand(0.15, 0.3), o.v.z * 0.4).addScaledVector(out, rand(0.3, 1.0) * Math.min(2, sp * 0.3));
      this.add(h.map(q => [q[0] - c[0], q[1] - c[1]]), o.th, wp, o.mesh.quaternion, v, 0, o.gen + 1);
    }
    // the crumbs off the break
    for (let i = 0; i < 3; i++) this.game.debris?.add('glass', o.mesh.position, _v.set(rand(-1.2, 1.2), rand(0.4, 1.6), rand(-1.2, 1.2)), rand(0.015, 0.04), 0xd8e8ec);
  }

  update(dt) {
    const env = this.game.env; if (!env || !this.items.length) { this.steps(dt); return; }
    const keep = [], au = this.game.audio;
    let tinks = 0;
    for (const o of this.items) {
      o.t += dt;
      const M = o.mesh;
      if (o.t > o.T) { this.drop(o); continue; }
      if (o.t > o.T - 2) M.scale.setScalar(Math.max(0.01, (o.T - o.t) / 2));
      if (o.hold) { o.hold -= dt; if (o.hold > 0) { keep.push(o); continue; } o.hold = 0; o.w.set(rand(-1, 1), rand(-0.3, 0.3), rand(-1, 1)).multiplyScalar(rand(1, 3)); }
      if (o.rest > 0.6) { keep.push(o); continue; }
      o.v.y -= 9.81 * dt; o.v.multiplyScalar(Math.exp(-0.25 * dt));
      // a flat piece glides a little: it slips sideways as it falls edge-on and flat-on
      M.position.addScaledVector(o.v, dt);
      const ws = o.w.length();
      if (ws > 1e-3) { _q.setFromAxisAngle(_a.copy(o.w).multiplyScalar(1 / ws), ws * dt); M.quaternion.premultiply(_q); }
      // the floor: under its lowest corner
      const P = M.position, fl = env.groundAt ? env.groundAt(P.x, P.z, P.y + 0.2) : env.floorAt(P.x, P.z);
      let low = Infinity;
      for (const c of o.poly) for (const z of [o.th / 2, -o.th / 2]) { _v.set(c[0], c[1], z).applyQuaternion(M.quaternion); if (_v.y < low) low = _v.y; }
      if (P.y + low < fl) {
        P.y = fl - low;
        const vin = -o.v.y;
        if (vin > 0) {
          // a hard landing breaks a big enough piece again
          if (vin > 3.2 && o.A > 0.004 && o.gen < 2 && Math.random() < 0.75) {
            this.split(o, 2); this.drop(o);
            if (tinks++ < 3) au?.play('glassbits', Math.min(1, 0.4 + vin * 0.1) * Math.min(1, o.r * 5), P.clone());
            continue;
          }
          if (vin > 0.8 && tinks++ < 3) au?.play('glassbits', Math.min(0.8, vin * 0.12) * Math.min(1, o.r * 4), P.clone());
          o.v.y = vin * 0.18;
        }
        o.v.x *= 0.6; o.v.z *= 0.6; o.w.multiplyScalar(0.5);
        // settling: laid flat, face up or down
        if (o.v.lengthSq() < 0.5) {
          const nrm = _a.set(0, 0, 1).applyQuaternion(M.quaternion);
          _q2.setFromUnitVectors(nrm, _v.set(0, nrm.y >= 0 ? 1 : -1, 0)).multiply(M.quaternion);
          M.quaternion.slerp(_q2, Math.min(1, dt * 12)); o.w.multiplyScalar(0.6);
          if (o.v.lengthSq() < 0.04) o.rest += dt;
        }
      }
      // walls: out the near face, knocked back
      if (env.near) for (const b of env.near(P.x, P.z, 0.05)) {
        if (b.pane || P.x <= b.min.x || P.x >= b.max.x || P.y <= b.min.y || P.y >= b.max.y || P.z <= b.min.z || P.z >= b.max.z) continue;
        const d = [P.x - b.min.x, b.max.x - P.x, P.y - b.min.y, b.max.y - P.y, P.z - b.min.z, b.max.z - P.z];
        let mi = 0; for (let j = 1; j < 6; j++) if (d[j] < d[mi]) mi = j;
        const key = ['x', 'x', 'y', 'y', 'z', 'z'][mi], s = mi & 1 ? 1 : -1;
        P[key] += s * (d[mi] + 0.002);
        if (o.v[key] * s < 0) { if (Math.abs(o.v[key]) > 1.5 && tinks++ < 3) au?.play('glassbits', 0.35, P.clone()); o.v[key] *= -0.25; }
        break;
      }
      if (P.y < -50) { this.drop(o); continue; }
      keep.push(o);
    }
    this.items = keep;
    this.steps(dt);
  }
  // walking over broken glass: a crunch underfoot
  steps(dt) {
    const pl = this.game.player; this.stepT -= dt;
    if (!pl || this.stepT > 0 || !this.items.length) return;
    this.stepT = 0.12;
    const sp = Math.hypot(pl.rootVel?.x || 0, pl.rootVel?.z || 0); if (sp < 0.8 || pl.airborne) return;
    const x = pl.root.x, z = pl.root.z, y = pl.rootY;
    for (const o of this.items) {
      if (o.rest <= 0.6 && o.v.lengthSq() > 0.1) continue;
      const P = o.mesh.position;
      if (Math.abs(P.y - y) < 0.25 && (P.x - x) ** 2 + (P.z - z) ** 2 < 0.16) {
        this.game.audio?.play('glassstep', Math.min(1, 0.35 + sp * 0.1)); this.stepT = 0.32 + Math.random() * 0.15;
        // and kicked along a little
        o.rest = 0; o.v.set((P.x - x) * 2 + rand(-0.3, 0.3), 0.3, (P.z - z) * 2 + rand(-0.3, 0.3)); o.w.set(0, rand(-6, 6), 0);
        return;
      }
    }
  }
}
