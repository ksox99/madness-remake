// Things you can drive through: post-and-rail fence panels, round hay bales, park benches. Each one is
// an invisible collision box in the world (the builder's ghost) and an instance in one of a few
// instanced meshes (so hundreds of them cost a draw call a kind). A car into one at speed: its box is
// taken out of the world, its instance hidden, and it comes apart into a few pieces that tumble,
// bounce and lie where they land.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const FENCE_L = 3;

// where one goes, at build time: its box (axis-aligned: the yaw is a quarter turn), and its entry
export function addBreakable(B, kind, x, y, z, yaw = 0, len = FENCE_L) {
  const list = B.breakables || (B.breakables = []);
  const along = Math.abs(Math.sin(yaw)) > 0.5;   // (turned a quarter: it runs along z)
  let hx, hz, y0, y1;
  if (kind === 'fence') { const a = len / 2, t = 0.09; [hx, hz] = along ? [t, a] : [a, t]; y0 = y - 0.3; y1 = y + 1.2; }
  else if (kind === 'bale') { hx = hz = 0.72; y0 = y; y1 = y + 1.45; }
  else { const a = 1, t = 0.28; [hx, hz] = along ? [t, a] : [a, t]; y0 = y - 0.1; y1 = y + 0.55; }   // bench
  const box = B.ghostW(x - hx, y0, z - hz, x + hx, y1, z + hz, { mat: kind === 'bale' ? 'cloth' : 'wood' });
  const it = { kind, x, y, z, yaw, len, box };
  box.brk = it; list.push(it);
  return it;
}

function partsOf(kind) {
  const wood = new THREE.MeshStandardMaterial({ color: 0x8a7a50, roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 });
  if (kind === 'fence') return [
    { g: new THREE.BoxGeometry(0.14, 1.5, 0.14), m: dark, at: [-FENCE_L / 2, 0.45, 0] },   // the post at its one end
    { g: new THREE.BoxGeometry(FENCE_L, 0.1, 0.06), m: wood, at: [0, 0.55, 0] },
    { g: new THREE.BoxGeometry(FENCE_L, 0.1, 0.06), m: wood, at: [0, 1.05, 0] },
  ];
  if (kind === 'bale') { const g = new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14); g.rotateX(Math.PI / 2); return [{ g, m: new THREE.MeshStandardMaterial({ color: 0xc8a85a, roughness: 1 }), at: [0, 0.75, 0] }]; }
  return [
    { g: new THREE.BoxGeometry(2, 0.08, 0.45), m: wood, at: [0, 0.45, 0] },
    { g: new THREE.BoxGeometry(2, 0.35, 0.06), m: wood, at: [0, 0.75, -0.22] },
    { g: new THREE.BoxGeometry(0.08, 0.45, 0.4), m: dark, at: [-0.85, 0.22, 0] },
    { g: new THREE.BoxGeometry(0.08, 0.45, 0.4), m: dark, at: [0.85, 0.22, 0] },
  ];
}

export class Breakables {
  constructor(game, env) {
    this.game = game; this.env = env; this.list = env.breakables || []; this.bits = [];
    this.kinds = {};
    for (const kind of ['fence', 'bale', 'bench']) {
      const items = this.list.filter(it => it.kind === kind); if (!items.length) continue;
      const parts = partsOf(kind), meshes = parts.map(P => { const m = new THREE.InstancedMesh(P.g, P.m, items.length); m.castShadow = kind !== 'fence'; m.receiveShadow = true; return m; });
      items.forEach((it, i) => { it.i = i; this.place(parts, meshes, it, i); });
      for (const m of meshes) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); game.scene.add(m); }
      this.kinds[kind] = { parts, meshes };
    }
    env.breakThing = (b, v, p) => this.smash(b.brk, v, p);
  }
  place(parts, meshes, it, i) {
    _q.setFromAxisAngle(_up, it.yaw); const sx = it.kind === 'fence' ? it.len / FENCE_L : 1;
    parts.forEach((P, k) => {
      _p.set(P.at[0] * sx, P.at[1], P.at[2]).applyQuaternion(_q).add(_s.set(it.x, it.y, it.z));
      _m.compose(_p, _q, _s.set(k > 0 && it.kind === 'fence' ? sx : 1, 1, 1)); meshes[k].setMatrixAt(i, _m);
    });
  }
  dispose() {
    for (const K of Object.values(this.kinds)) for (const m of K.meshes) { this.game.scene.remove(m); m.dispose(); }
    for (const b of this.bits) this.game.scene.remove(b.mesh);
    this.bits = [];
  }
  smash(it, v, p) {
    if (!it || it.down) return;
    const g = this.game, K = this.kinds[it.kind]; if (!K) return;
    it.down = true;
    it.box.min.set(it.x, -1e5, it.z); it.box.max.set(it.x, -1e5, it.z);   // (out of the world: it stops nothing now)
    for (const m of K.meshes) { m.setMatrixAt(it.i, ZERO); m.instanceMatrix.needsUpdate = true; }
    const vel = v.vel, sp = vel.length(), at = new THREE.Vector3(it.x, it.y + 0.6, it.z);
    g.audio?.play('slam', Math.min(0.8, sp / 18), at);
    g.audio?.seg?.('crash_l', g.audio.ctx?.currentTime || 0, Math.min(0.7, sp / 20));
    { const n = vel.clone().setY(0).normalize(); if (it.kind === 'bale') g.debris?.burst?.('chunk', at, n, null, 14, 0.12, 0xd8bc6a, 4); else g.debris?.burst?.('splinter', at, n, null, 8, 0.22, 0x8a7a50, 4); }
    // (the car: barely slowed by a fence or a bench, a bale's a thump)
    vel.multiplyScalar(it.kind === 'bale' ? 0.8 : 0.93);
    if (it.kind === 'bale') v.knock?.(-1, at.clone(), vel.clone().normalize().negate(), Math.min(3, sp * 0.12));
    // the pieces, flung ahead of the car and spinning
    _q.setFromAxisAngle(_up, it.yaw); const sx = it.kind === 'fence' ? it.len / FENCE_L : 1;
    for (const P of K.parts) {
      const mesh = new THREE.Mesh(P.g, P.m); mesh.castShadow = true;
      mesh.scale.set(P !== K.parts[0] && it.kind === 'fence' ? sx : 1, 1, 1);
      const pos = new THREE.Vector3(P.at[0] * sx, P.at[1], P.at[2]).applyQuaternion(_q).add(_s.set(it.x, it.y, it.z));
      mesh.position.copy(pos); mesh.quaternion.copy(_q); g.scene.add(mesh);
      const k = it.kind === 'bale' ? 0.85 : 0.55 + Math.random() * 0.5;
      const bv = vel.clone().multiplyScalar(k).add(_s.set((Math.random() - 0.5) * 3, 1.5 + Math.random() * 3 * Math.min(1, sp / 10), (Math.random() - 0.5) * 3));
      const w = new THREE.Vector3((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(it.kind === 'bale' ? 3 : 10 * Math.min(1, sp / 8));
      this.bits.push({ mesh, v: bv, w, r: it.kind === 'bale' ? 0.75 : 0.1, t: 0 });
    }
    while (this.bits.length > 90) { const b = this.bits.shift(); g.scene.remove(b.mesh); }
  }
  update(dt) {
    if (!this.bits.length || dt <= 0) return;
    const env = this.env;
    const cars = this.game.vehicles || [];
    for (const b of this.bits) {
      // (a car into a lying piece: knocked on ahead, not driven through)
      for (const v of cars) {
        const p = b.mesh.position; if (Math.abs(v.pos.x - p.x) > v.radius + 1 || Math.abs(v.pos.z - p.z) > v.radius + 1) continue;
        const l = _p.subVectors(p, v.pos).applyQuaternion(_q.copy(v.q).invert()).sub(v.boxC), H = v.boxH, r = b.r + 0.1;
        if (Math.abs(l.x) < H.x + r && Math.abs(l.z) < H.z + r && Math.abs(l.y) < H.y + r + 0.2 && v.vel.lengthSq() > 1) {
          b.v.copy(v.vel).multiplyScalar(1.1).add(_s.set((Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 2));
          b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8); b.rest = false; b.t = 0;
        }
      }
      if (b.rest) continue;
      b.t += dt;
      b.v.y -= 9.8 * dt;
      b.mesh.position.addScaledVector(b.v, dt);
      const wl = b.w.length(); if (wl > 1e-4) b.mesh.quaternion.premultiply(_q.setFromAxisAngle(_s.copy(b.w).divideScalar(wl), wl * dt));
      const gy = env.groundAt(b.mesh.position.x, b.mesh.position.z, b.mesh.position.y + 1) + b.r;
      if (b.mesh.position.y < gy) {
        b.mesh.position.y = gy;
        if (b.v.y < 0) b.v.y *= -0.3;
        b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.6);
        if (b.v.lengthSq() < 0.3 && b.t > 0.4) {
          // (settled: laid flat on the ground the long way, so a rail doesn't stand on its end)
          b.rest = true;
          if (b.r < 0.5) { _e.setFromQuaternion(b.mesh.quaternion, 'YXZ'); const tall = (b.mesh.geometry.parameters?.height || 0) > 1; b.mesh.rotation.set(tall ? Math.PI / 2 : 0, _e.y, 0); b.mesh.position.y = this.env.groundAt(b.mesh.position.x, b.mesh.position.z, b.mesh.position.y + 1) + (tall ? 0.07 : 0.05); }
        }
      }
    }
  }
}
