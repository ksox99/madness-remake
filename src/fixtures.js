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
    this.panes = env.panes || []; this.doors = env.doors || []; this.props = [];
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
    if (env.props?.length) this.buildProps(env.props);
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

  // ---------------------------------------------------------------- props
  // things that burst when shot: a stack of paper (a cloud of sheets), a clay pot (shards), a fire
  // extinguisher (it vents, then goes off)
  buildProps(defs) {
    const env = this.env, grp = env.group;
    const M = this.pm = {
      paper: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.9 }), band: new THREE.MeshStandardMaterial({ color: 0x3a6aa0, roughness: 0.8 }),
      red: new THREE.MeshStandardMaterial({ color: 0xb4161a, roughness: 0.35, metalness: 0.3 }), black: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.6 }),
      clay: new THREE.MeshStandardMaterial({ color: 0xa8603c, roughness: 0.95 }),
    };
    const potGeo = new THREE.LatheGeometry([[0.001, 0], [0.12, 0.01], [0.2, 0.12], [0.21, 0.22], [0.16, 0.36], [0.09, 0.42], [0.1, 0.46], [0.085, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    for (const d of defs) {
      const g = new THREE.Group(); g.position.set(d.x, d.y, d.z); g.rotation.y = d.ry || 0;
      let hw, hh, hd;
      if (d.kind === 'paper') {
        const n = d.n || 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const r = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.215), M.paper); r.position.set(rand(-0.01, 0.01), 0.0275 + i * 0.056, rand(-0.01, 0.01)); r.rotation.y = rand(-0.08, 0.08); r.castShadow = true; g.add(r);
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.302, 0.03, 0.06), M.band); b.position.copy(r.position); b.rotation.y = r.rotation.y; g.add(b);
        }
        d.n = n; hw = 0.17; hh = n * 0.056; hd = 0.13;
      } else if (d.kind === 'ext') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 12), M.red); body.position.y = 0.23; body.castShadow = true; g.add(body);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.red); top.position.y = 0.46; g.add(top);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.12), M.black); head.position.set(0, 0.55, 0.02); g.add(head);
        const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), M.black); hose.position.set(0, 0.38, 0.09); hose.rotation.x = 0.2; g.add(hose);
        hw = 0.09; hh = 0.6; hd = 0.09;
      } else {   // pot
        const m = new THREE.Mesh(potGeo, M.clay); m.castShadow = true; m.scale.setScalar(d.s || 1); g.add(m);
        hw = hd = 0.21 * (d.s || 1); hh = 0.46 * (d.s || 1);
      }
      grp.add(g);
      const box = { min: new THREE.Vector3(d.x - hw, d.y, d.z - hd), max: new THREE.Vector3(d.x + hw, d.y + hh, d.z + hd), resist: 5, prop: d, mat: d.kind === 'ext' ? 'metal' : 'cloth' };
      env.boxes.push(box); if (env.grid) env.file(box);
      d.box = box; d.mesh = g; this.props.push(d);
    }
  }
  // a round (or a blast) into a prop. Returns true if it stopped the round
  hitProp(box, at, dir, shooter, force = 1) {
    const P = box.prop; if (!P || P.broken) return false;
    const game = this.game, D = game.debris, fx = game.fx, c = _p.set(P.x, P.y + (box.max.y - box.min.y) / 2, P.z);
    if (P.kind === 'ext') {
      if (P.vent == null) {
        // punctured: it screams out a jet of white for a moment, kicking about, then bursts
        P.vent = rand(0.25, 0.45); P.ventAt = (at || c).clone(); P.ventDir = dir ? dir.clone().negate().setY(0.2).normalize() : new THREE.Vector3(0, 1, 0); P.shooter = shooter;
        game.audio?.play('jet', 0.7, c.clone()); game.audio?.play('ping', 0.6, c.clone());
      }
      return true;
    }
    this.breakProp(P);
    if (P.kind === 'paper') {
      // a blizzard of sheets, flung the way the round went and up, fluttering down for seconds
      const n = 30 + P.n * 25;
      for (let i = 0; i < n; i++) {
        _v.set(rand(-1, 1), rand(0.3, 1.6), rand(-1, 1)).multiplyScalar(rand(1, 3.2) * force);
        if (dir) _v.addScaledVector(dir, rand(0.5, 4) * force);
        D?.add('paper', _s.set(P.x + rand(-0.12, 0.12), P.y + rand(0, P.n * 0.056), P.z + rand(-0.1, 0.1)), _v, rand(0.13, 0.18), Math.random() < 0.85 ? 0xf2f0ea : 0xe8e0c8);
      }
      for (let i = 0; i < 5; i++) fx?.dustAt(c, _v.set(rand(-1, 1), rand(0.2, 1.2), rand(-1, 1)), rand(0.5, 1), 0.18, 0xf0eee8, 0.45);
      game.audio?.play('swing', 0.6, c.clone()); game.audio?.play('chip', 0.4, c.clone());
    } else {
      D?.burst('chunk', c, null, dir, 22, 0.05, 0xa8603c, 3.5 * force);
      D?.burst('chunk', c, null, dir, 14, 0.02, 0x7a4028, 4.5 * force);
      for (let i = 0; i < 6; i++) fx?.dustAt(c, _v.set(rand(-1.5, 1.5), rand(0.2, 1.5), rand(-1.5, 1.5)), rand(0.8, 1.6), 0.25, 0xb88a64, 0.5);
      game.audio?.play('shatter', 0.55, c.clone());
    }
    return false;
  }
  breakProp(P) {
    P.broken = true; P.mesh.visible = false;
    const b = P.box; this.env.unfile(b); b.min.set(P.x, -1e4, P.z); b.max.set(P.x, -1e4, P.z);
  }
  updateProps(dt) {
    const game = this.game, fx = game.fx;
    for (const P of this.props) {
      if (P.broken || P.vent == null) continue;
      P.vent -= dt;
      // the jet of powder, and the cylinder skittering about on it
      for (let i = 0; i < 3; i++) fx?.dustAt(P.ventAt, _v.copy(P.ventDir).multiplyScalar(rand(4, 9)).add(_s.set(rand(-0.6, 0.6), rand(-0.3, 0.6), rand(-0.6, 0.6))), rand(0.8, 1.6), rand(0.15, 0.3), 0xf4f4f2, 0.6);
      P.mesh.rotation.z = rand(-0.12, 0.12); P.mesh.rotation.x = rand(-0.12, 0.12);
      if (P.vent > 0) continue;
      // and it goes: a bang, a shock of white, red shrapnel
      this.breakProp(P);
      const c = _p.set(P.x, P.y + 0.3, P.z).clone();
      fx?.explode(c, 0.45, P.shooter || null);
      for (let i = 0; i < 26; i++) fx?.dustAt(c, _v.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(2, 7)), rand(2.5, 4.5), rand(0.5, 1.0), 0xf2f2f0, 0.7);
      game.debris?.burst('metal', c, null, null, 7, 0.08, 0xb4161a, 9);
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
    for (const P of this.props) {
      if (P.broken) continue;
      const d = Math.hypot(P.x - p.x, P.y + 0.2 - p.y, P.z - p.z);
      if (d < r * 1.3 && d > 0.3) this.hitProp(P.box, null, _v.set(P.x - p.x, P.y + 0.2 - p.y, P.z - p.z).normalize().clone(), null, 1 + Math.max(0, 1 - d / r));
    }
    for (const D of this.doors) {
      const mx = D.hx + D.ux * D.W / 2, mz = D.hz + D.uz * D.W / 2;
      if (Math.hypot(mx - p.x, mz - p.z) > r * 1.2 || Math.abs(p.y - D.y - 1) > r) continue;
      const side = -Math.sign(this.rel(D, p.x, p.z).off) || 1;
      if (D.target !== side) { D.target = side; this.place(D); D.a = D.a * 0.3 + side * 0.7; }
    }
  }

  update(dt) {
    if (this.props.length) this.updateProps(dt);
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
