// The town's street lamps: drawn here (two instanced meshes, the poles and the heads) rather than
// merged into the town, so one can be taken away. A car slamming into one at speed snaps it off at
// the base: sparks off the break and off the head, the light goes dark, and the pole comes down as a
// stick of two points (base and top, held their length apart) that falls, bounces and lies there.
import * as THREE from 'three';

const POLE = 6.8, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class StreetLamps {
  constructor(game, env) {
    this.game = game; this.env = env;
    this.list = env.streetLamps || env.town?.lamps || [];
    this.down = [];
    const n = Math.max(1, this.list.length);
    this.poleMat = new THREE.MeshStandardMaterial({ color: 0x55595c, roughness: 0.55, metalness: 0.6 });
    this.headMat = new THREE.MeshStandardMaterial({ color: 0xe8e6dc, roughness: 0.6, emissive: 0x000000 });
    this.poleGeo = new THREE.BoxGeometry(0.16, POLE, 0.16); this.poleGeo.translate(0, POLE / 2, 0);
    this.headGeo = new THREE.BoxGeometry(0.5, 0.18, 0.3);
    this.poles = new THREE.InstancedMesh(this.poleGeo, this.poleMat, n);
    this.heads = new THREE.InstancedMesh(this.headGeo, this.headMat, n);
    this.list.forEach((L, i) => {
      L.i = i;
      _m.makeTranslation(L.x, L.y - 0.3, L.z); this.poles.setMatrixAt(i, _m);
      _m.makeTranslation(L.x, L.y + 6.5, L.z); this.heads.setMatrixAt(i, _m);
    });
    this.poles.count = this.heads.count = this.list.length;
    for (const m of [this.poles, this.heads]) { m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere(); game.scene.add(m); }
    env.breakLamp = (b, v, p) => this.knock(b.lamp, v, p);
  }
  dispose() {
    for (const m of [this.poles, this.heads]) this.game.scene.remove(m);
    for (const d of this.down) this.game.scene.remove(d.mesh);
    this.poleGeo.dispose(); this.headGeo.dispose(); this.poleMat.dispose(); this.headMat.dispose();
    if (this.env.breakLamp) this.env.breakLamp = null;
  }
  // hit by vehicle v at point p
  knock(L, v, p) {
    if (!L || L.down) return;
    const g = this.game;
    L.down = true;
    // (out of the world: its box no longer stops anything)
    L.box.min.set(L.x, -1e5, L.z); L.box.max.set(L.x, -1e5, L.z);
    this.poles.setMatrixAt(L.i, ZERO); this.heads.setMatrixAt(L.i, ZERO);
    this.poles.instanceMatrix.needsUpdate = true; this.heads.instanceMatrix.needsUpdate = true;
    if (L.li >= 0) g.nightLights?.kill(L.li);
    const vel = v.vel, sp = vel.length();
    const hitY = Math.max(L.y + 0.2, Math.min(L.y + 1.4, p?.y ?? L.y + 0.7));
    const at = _v.set(L.x, hitY, L.z);
    const back = _w.copy(vel).setY(0).normalize().negate();
    // the crunch and the sparks: off the bumper, and a shower down out of the head as the wiring goes
    g.gunfire?.spark(at, back, 22, 1.6, 1.2);
    g.gunfire?.spark(new THREE.Vector3(L.x, L.y + 6.4, L.z), new THREE.Vector3(0, -1, 0), 16, 0.9, 1.6);
    g.audio?.play('slam', Math.min(1, sp / 14), at);
    g.audio?.play('gear', 0.8, at);
    // the car: slowed, and dented where it struck
    v.knock?.(-1, at.clone(), back.clone(), Math.min(6, sp * 0.25));
    vel.multiplyScalar(0.82);
        const h = 1 / 240;
    // (from the ground up: the buried foot left behind, or the ground would shove it up every step)
    const y0 = Math.max(L.y - 0.3, this.env.groundAt(L.x, L.z, L.y + 0.5) + 0.09);
    const A = { p: new THREE.Vector3(L.x, y0, L.z), o: new THREE.Vector3() };
    const B = { p: new THREE.Vector3(L.x, y0 + POLE, L.z), o: new THREE.Vector3() };
    const k = (hitY - (L.y - 0.3)) / POLE;
    // (snapped at the foot and shoved: it goes over ahead of the car, the foot skidding on a little)
    const vA = vel.clone().multiplyScalar(0.5).add(_s.set(0, 1.2, 0));
    const vB = vel.clone().multiplyScalar(0.75 + 0.3 * k).add(_s.set((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5));
    A.o.copy(A.p).addScaledVector(vA, -h); B.o.copy(B.p).addScaledVector(vB, -h);
    const mesh = new THREE.Group();
    const pm = new THREE.Mesh(this.poleGeo, this.poleMat); pm.castShadow = true; mesh.add(pm);
    const hm = new THREE.Mesh(this.headGeo, this.headMat); hm.position.y = POLE - 0.1; hm.castShadow = true; mesh.add(hm);
    g.scene.add(mesh);
    this.down.push({ A, B, mesh, rest: 0, smashed: false, h });
    if (this.down.length > 40) { const d = this.down.shift(); g.scene.remove(d.mesh); }
    this.place(this.down[this.down.length - 1]);
  }
  place(d) {
    const dir = _v.subVectors(d.B.p, d.A.p).normalize();
    d.mesh.position.copy(d.A.p);
    d.mesh.quaternion.setFromUnitVectors(_up, dir);
  }
  update(dt) {
    // after dark: the head lit and a little of its light down the pole (or the pole's lost against the sky)
    const on = Math.min(1, Math.max(0, ((this.game.dayNight?.night ?? 0) - 0.25) / 0.35));
    if (on !== this._on) { this._on = on; this.headMat.emissive.setHex(0xffd9a0).multiplyScalar(0.9 * on); this.poleMat.emissive.setScalar(0.07 * on); }
    if (!this.down.length) return;
    const env = this.env, g = this.game, h = 1 / 240, n = Math.min(24, Math.ceil(dt / h));
    for (const d of this.down) {
      if (d.rest > 1.5) continue;
      for (let s = 0; s < n; s++) {
        for (const P of [d.A, d.B]) {
          const vx = P.p.x - P.o.x, vy = P.p.y - P.o.y, vz = P.p.z - P.o.z;
          P.o.copy(P.p);
          P.p.x += vx * 0.9995; P.p.y += vy * 0.9995 - 9.8 * h * h; P.p.z += vz * 0.9995;
        }
        // held their length apart
        const dx = d.B.p.x - d.A.p.x, dy = d.B.p.y - d.A.p.y, dz = d.B.p.z - d.A.p.z, l = Math.hypot(dx, dy, dz) || 1, e = (l - POLE) / l * 0.5;
        d.A.p.x += dx * e; d.A.p.y += dy * e; d.A.p.z += dz * e; d.B.p.x -= dx * e; d.B.p.y -= dy * e; d.B.p.z -= dz * e;
        // the ground: a little bounce, and dragged to a stop along it
        for (const P of [d.A, d.B]) {
          const gy = env.groundAt(P.p.x, P.p.z, P.p.y + 0.6) + 0.08;
          if (P.p.y < gy) {
            const vy = (P.p.y - P.o.y) / h;
            if (P === d.B && !d.smashed && vy < -3) {
              d.smashed = true;
              const at = P.p.clone(); at.y = gy;
              g.gunfire?.spark(at, new THREE.Vector3(0, 1, 0), 14, 1.2, 1);
              g.debris?.burst?.('glass', at, _up, null, 12, 0.06, 0xf0eee0, 3);
              g.audio?.play('slam', Math.min(1, -vy / 10), at); g.audio?.play('glass', 0.7, at);
            } else if (vy < -2.5) g.audio?.play('gear', Math.min(0.7, -vy / 12), P.p);
            P.p.y = gy; P.o.y = P.p.y + vy * h * 0.25;
            P.o.x += (P.p.x - P.o.x) * 0.04; P.o.z += (P.p.z - P.o.z) * 0.04;
          }
        }
      }
      const sp = Math.hypot(d.A.p.x - d.A.o.x, d.A.p.y - d.A.o.y, d.A.p.z - d.A.o.z) + Math.hypot(d.B.p.x - d.B.o.x, d.B.p.y - d.B.o.y, d.B.p.z - d.B.o.z);
      d.rest = sp / h < 0.15 ? d.rest + dt : 0;
      this.place(d);
    }
  }
}
