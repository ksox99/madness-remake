// The moving and breaking parts of buildings: glass in the windows (one shot, a kick or a body
// through it and it's gone in a shower of shards) and doors on hinges (walk into one and it swings
// open away from you; F shuts it or kicks it open). The level lays them out (env.panes, env.doors:
// see world.js house()); this makes their meshes and runs them.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const DOOR_T = 0.05;   // a door's thickness

export class Fixtures {
  constructor(game, env) {
    this.game = game; this.env = env;
    this.panes = env.panes || []; this.doors = env.doors || [];
    const grp = env.group;
    // ---- the glass: every pane one instance of a unit box, scaled to it
    if (this.panes.length) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.04, metalness: 0.5, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
      const mesh = this.paneMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.panes.length);
      mesh.renderOrder = 2;
      this.panes.forEach((pn, i) => {
        const b = pn.box; pn.i = i;
        _m.compose(_p.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2), _q.identity(), _s.set(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z));
        mesh.setMatrixAt(i, _m);
        b.pane = pn;
      });
      mesh.computeBoundingSphere();
      grp.add(mesh);
    }
    // ---- the doors: a slab of planks on a pivot at its hinge, a knob
    if (this.doors.length) {
      const dm = env.doorMat || new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 0.8 });
      const km = new THREE.MeshStandardMaterial({ color: 0x8a7a50, roughness: 0.35, metalness: 0.8 });
      for (const D of this.doors) {
        const piv = new THREE.Group(), slab = new THREE.Mesh(new THREE.BoxGeometry(D.W, D.H, DOOR_T), dm);
        slab.position.set(D.W / 2, D.H / 2, 0); slab.castShadow = true; slab.receiveShadow = true; piv.add(slab);
        // two cross rails, a knob each side
        for (const y of [0.45, D.H - 0.45]) { const r = new THREE.Mesh(new THREE.BoxGeometry(D.W - 0.1, 0.12, DOOR_T + 0.02), dm); r.position.set(D.W / 2, y, 0); piv.add(r); }
        for (const z of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), km); k.position.set(D.W - 0.09, 1.0, z * (DOOR_T / 2 + 0.03)); piv.add(k); }
        piv.position.set(D.hx, D.y, D.hz);
        D.piv = piv; grp.add(piv);
        // the turn of the slab shut (along u), and the quarter turn from there to open outward (along n)
        D.yaw0 = Math.atan2(-D.uz, D.ux);
        let q = Math.atan2(-D.nz, D.nx) - D.yaw0; q = Math.atan2(Math.sin(q), Math.cos(q)); D.q = q;
        D.a = D.open || 0; D.target = D.a;
        D.box.door = D;
        this.place(D, true);
      }
    }
  }

  // ---------------------------------------------------------------- glass
  // break a pane (its box: from a bullet, a kick, a body): it's gone, in pieces, falling mostly the
  // way the blow went
  shatter(box, at, dir, force = 1) {
    const pn = box.pane; if (!pn || pn.broken) return;
    pn.broken = true;
    const game = this.game, b = box;
    const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z, alongX = sx > sz;
    const L = alongX ? sx : sz, nx = alongX ? 0 : 1, nz = alongX ? 1 : 0;
    // the blow's side: which way through the pane
    const sg = dir ? Math.sign(dir.x * nx + dir.z * nz) || 1 : 1;
    // out of the world: no more collision, no more drawing
    this.env.unfile(b); b.min.set(cx, -1e4, cz); b.max.set(cx, -1e4, cz); b.glass = false;
    _m.compose(_p.set(0, -1e4, 0), _q.identity(), _s.set(0, 0, 0)); this.paneMesh.setMatrixAt(pn.i, _m); this.paneMesh.instanceMatrix.needsUpdate = true;
    // the shards: all over the pane, flying out through it (fast near where it was hit), some just dropping
    const n = Math.min(70, Math.round(18 + L * sy * 22)), D = game.debris;
    for (let i = 0; i < n; i++) {
      const u = rand(-0.5, 0.5) * L, y = cy + rand(-0.5, 0.5) * sy;
      _p.set(alongX ? cx + u : cx, y, alongX ? cz : cz + u);
      const near = at ? Math.max(0, 1 - _p.distanceTo(at) / 0.8) : 0.5;
      const sp = (0.6 + 3.5 * near * Math.random()) * force;
      _v.set(nx * sg * sp + rand(-0.5, 0.5), rand(-0.6, 0.8) * (0.5 + near), nz * sg * sp + rand(-0.5, 0.5));
      if (dir) _v.addScaledVector(dir, sp * 0.4);
      D?.add('glass', _p, _v, rand(0.03, 0.12) * (Math.random() < 0.15 ? 2 : 1), 0xd8e8ec);
    }
    // the glitter of it: a few hot little glints, a puff of fine dust
    if (at) game.gunfire?.spark?.(at, _v.set(nx * sg, 0, nz * sg), 4, 0.6);
    for (let i = 0; i < 4; i++) game.fx?.smokeAt(_p.set(cx + rand(-0.3, 0.3) * (alongX ? L : 0), cy + rand(-0.4, 0.4) * sy, cz + rand(-0.3, 0.3) * (alongX ? 0 : L)), _v.set(nx * sg * 0.4, 0.1, nz * sg * 0.4), rand(0.5, 0.9), 0.25, 0.9);
    game.audio?.play('shatter', 1, _p.set(cx, cy, cz).clone());
    game.onNoise?.(_p, 18);
  }
  // the pane (whole) nearest p within r, ahead along dir if given
  paneNear(p, r, dir) {
    let best = null, bd = r;
    for (const pn of this.panes) {
      if (pn.broken) continue;
      const b = pn.box, x = Math.max(b.min.x, Math.min(p.x, b.max.x)), y = Math.max(b.min.y, Math.min(p.y, b.max.y)), z = Math.max(b.min.z, Math.min(p.z, b.max.z));
      const d = Math.hypot(x - p.x, y - p.y, z - p.z);
      if (d >= bd) continue;
      if (dir && d > 0.05 && ((x - p.x) * dir.x + (z - p.z) * dir.z) / d < 0.3) continue;
      best = pn; bd = d;
    }
    return best;
  }

  // ---------------------------------------------------------------- doors
  // its box where the slab is, shut (in the doorway) or open (standing out square from the hinge)
  place(D, force = false) {
    const side = Math.abs(D.target) > 0.01 ? Math.sign(D.target) : 0;
    if (!force && side === D.side) return;
    D.side = side;
    const h = DOOR_T / 2 + 0.01;
    let x0, z0, x1, z1;
    if (!side) { const ex = D.hx + D.ux * D.W, ez = D.hz + D.uz * D.W; x0 = Math.min(D.hx, ex) - Math.abs(D.nx) * h; x1 = Math.max(D.hx, ex) + Math.abs(D.nx) * h; z0 = Math.min(D.hz, ez) - Math.abs(D.nz) * h; z1 = Math.max(D.hz, ez) + Math.abs(D.nz) * h; }
    else {
      const ox = D.hx + D.ux * 0.04, oz = D.hz + D.uz * 0.04, ex = ox + D.nx * side * D.W, ez = oz + D.nz * side * D.W;
      x0 = Math.min(ox, ex) - Math.abs(D.ux) * h; x1 = Math.max(ox, ex) + Math.abs(D.ux) * h; z0 = Math.min(oz, ez) - Math.abs(D.uz) * h; z1 = Math.max(oz, ez) + Math.abs(D.uz) * h;
    }
    this.env.move(D.box, x0, D.y, z0, x1, D.y + D.H, z1);
  }
  // swing it: toward side (+1 out, -1 in, 0 shut)
  swing(D, side, loud = 0.35) {
    if (D.target === side) return;
    D.target = side; this.place(D);
    const at = _p.set(D.hx + D.ux * D.W / 2, D.y + 1, D.hz + D.uz * D.W / 2).clone();
    this.game.audio?.play(side ? 'thud' : 'slam', side ? loud : 0.35, at);
  }
  // which side of door D a point is on (+1 out, -1 in), and how far along and off it
  rel(D, x, z) { const dx = x - D.hx, dz = z - D.hz; return { along: dx * D.ux + dz * D.uz, off: dx * D.nx + dz * D.nz }; }
  // the door nearest p within r (by its middle), ahead along dir if given
  doorNear(p, r, dir) {
    let best = null, bd = r;
    for (const D of this.doors) {
      if (Math.abs(p.y - D.y - 1) > 1.6) continue;
      const mx = D.hx + D.ux * D.W / 2, mz = D.hz + D.uz * D.W / 2, d = Math.hypot(mx - p.x, mz - p.z);
      if (d >= bd) continue;
      if (dir && d > 0.1 && ((mx - p.x) * dir.x + (mz - p.z) * dir.z) / d < 0.25) continue;
      best = D; bd = d;
    }
    return best;
  }
  // F at a door: shut an open one, kick a shut one open away from you
  use(D, from) {
    if (D.target) { this.swing(D, 0); return; }
    const r = this.rel(D, from.x, from.z);
    this.swing(D, r.off > 0 ? -1 : 1, 0.9);
    this.game.audio?.play('smack', 0.5, _p.set(D.hx, D.y + 1, D.hz).clone());
  }

  // a blast at p reaching r: windows near it blown in, doors near it thrown open
  blast(p, r) {
    for (const pn of this.panes) {
      if (pn.broken) continue;
      const b = pn.box, c = _v.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2), d = c.distanceTo(p);
      if (d < r * 2.2) { const dir = c.clone().sub(p).normalize(); this.shatter(b, c.clone(), dir, 1 + 1.5 * Math.max(0, 1 - d / (r * 2.2))); }
    }
    for (const D of this.doors) {
      const mx = D.hx + D.ux * D.W / 2, mz = D.hz + D.uz * D.W / 2;
      if (Math.hypot(mx - p.x, mz - p.z) > r * 1.2 || Math.abs(p.y - D.y - 1) > r) continue;
      const side = -Math.sign(this.rel(D, p.x, p.z).off) || 1;
      if (D.target !== side) { D.target = side; this.place(D); D.a = D.a * 0.3 + side * 0.7; }
    }
  }

  update(dt) {
    if (!this.doors.length) return;
    const chars = this.game.characters;
    for (const D of this.doors) {
      // anyone walking into a shut one pushes it open, away from them
      if (!D.target) {
        for (const c of chars) {
          if (!c.alive || c.state !== 'active' || Math.abs(c.rootY - D.y) > 1.2) continue;
          const r = this.rel(D, c.root.x, c.root.z);
          if (r.along < -0.15 || r.along > D.W + 0.15 || Math.abs(r.off) > 0.6) continue;
          const mi = c.moveIntent, into = -(mi.x * D.nx + mi.z * D.nz) * Math.sign(r.off);
          if (into < 0.3) continue;
          this.swing(D, -Math.sign(r.off) || 1);
          break;
        }
      }
      // the slab swings to where it's going (quick, slowing into the end of its travel)
      if (D.a !== D.target) { const d = D.target - D.a, st = Math.sign(d) * Math.min(Math.abs(d), dt * (1.5 + 5 * Math.abs(d))); D.a += st; }
      D.piv.rotation.y = D.yaw0 + D.q * D.a;
    }
  }
}
