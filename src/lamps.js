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
  get len() { return POLE; }
  hide(L) {
    this.poles.setMatrixAt(L.i, ZERO); this.heads.setMatrixAt(L.i, ZERO);
    this.poles.instanceMatrix.needsUpdate = true; this.heads.instanceMatrix.needsUpdate = true;
  }
  fallMesh() {
    const mesh = new THREE.Group();
    const pm = new THREE.Mesh(this.poleGeo, this.poleMat); pm.castShadow = true; mesh.add(pm);
    const hm = new THREE.Mesh(this.headGeo, this.headMat); hm.position.y = POLE - 0.1; hm.castShadow = true; mesh.add(hm);
    return mesh;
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
    this.hide(L); const len = this.len;
    if (L.li >= 0) g.nightLights?.kill(L.li);
    const vel = v.vel, sp = vel.length();
    const hitY = Math.max(L.y + 0.2, Math.min(L.y + 1.4, p?.y ?? L.y + 0.7));
    const at = _v.set(L.x, hitY, L.z);
    const back = _w.copy(vel).setY(0).normalize().negate();
    // the crunch and the sparks: off the bumper, and a shower down out of the head as the wiring goes
    g.gunfire?.spark(at, back, 22, 1.6, 1.2);
    g.gunfire?.spark(new THREE.Vector3(L.x, L.y + len - 0.4, L.z), new THREE.Vector3(0, -1, 0), 16, 0.9, 1.6);
    g.audio?.play('slam', Math.min(1, sp / 14), at);
    g.audio?.play('gear', 0.8, at);
    // the car: slowed, and dented where it struck
    v.knock?.(-1, at.clone(), back.clone(), Math.min(6, sp * 0.25));
    vel.multiplyScalar(0.82);
        const h = 1 / 240;
    // (from the ground up: the buried foot left behind, or the ground would shove it up every step)
    const y0 = Math.max(L.y - 0.3, this.env.groundAt(L.x, L.z, L.y + 0.5) + 0.09);
    const A = { p: new THREE.Vector3(L.x, y0, L.z), o: new THREE.Vector3() };
    const B = { p: new THREE.Vector3(L.x, y0 + len, L.z), o: new THREE.Vector3() };
    const k = (hitY - (L.y - 0.3)) / len;
    // (snapped at the foot and shoved: it goes over ahead of the car, the foot skidding on a little)
    const vA = vel.clone().multiplyScalar(0.5).add(_s.set(0, 1.2, 0));
    const vB = vel.clone().multiplyScalar(0.75 + 0.3 * k).add(_s.set((Math.random() - 0.5) * 1.5, 0, (Math.random() - 0.5) * 1.5));
    A.o.copy(A.p).addScaledVector(vA, -h); B.o.copy(B.p).addScaledVector(vB, -h);
    const mesh = this.fallMesh(L);
    g.scene.add(mesh);
    L.downAt = performance.now();
    this.down.push({ A, B, mesh, rest: 0, smashed: false, h, len, L });
    if (this.down.length > 40) { const d = this.down.shift(); g.scene.remove(d.mesh); }
    this.place(this.down[this.down.length - 1]);
  }
  // a car into a downed pole: the points along it inside the car's box pushed out of it, the pole
  // taking up the car's speed there (so it's shoved, rolled, swung round, not driven through)
  carPush(d, h) {
    let hit = false;
    const mx = (d.A.p.x + d.B.p.x) / 2, mz = (d.A.p.z + d.B.p.z) / 2;
    for (const v of this.game.vehicles || []) {
      if (v.dead && !v.vel) continue;
      if (Math.hypot(v.pos.x - mx, v.pos.z - mz) > v.radius + d.len / 2 + 0.5) continue;
      const qi = _q.copy(v.q).invert(), H = v.boxH;
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        _s.lerpVectors(d.A.p, d.B.p, t);
        const l = _v.subVectors(_s, v.pos).applyQuaternion(qi).sub(v.boxC);
        const px = H.x + 0.1 - Math.abs(l.x), pz = H.z + 0.1 - Math.abs(l.z), py = H.y + 0.25 - Math.abs(l.y);
        if (px <= 0 || pz <= 0 || py <= 0) continue;
        const n = px < pz ? _w.set(Math.sign(l.x), 0, 0) : _w.set(0, 0, Math.sign(l.z)), pen = Math.min(px, pz);
        n.applyQuaternion(v.q); n.y = 0; n.normalize();
        const cv = Math.max(0, v.vel.dot(n)) * 1.1 + 0.3;
        for (const [P, wt] of [[d.A, 1 - t], [d.B, t]]) {
          if (wt < 0.05) continue;
          P.p.addScaledVector(n, pen * wt); P.o.addScaledVector(n, pen * wt);
          const vn = (P.p.x - P.o.x) * n.x / h + (P.p.z - P.o.z) * n.z / h;
          if (vn < cv) { P.o.addScaledVector(n, -(cv - vn) * h * wt); P.o.y = Math.min(P.o.y, P.p.y - 0.4 * h * wt * cv); }
        }
        if (!hit && cv > 3 && (this._bumpT || 0) < performance.now()) { this._bumpT = performance.now() + 250; this.game.audio?.play('gear', Math.min(0.7, cv / 15), _s); }
        hit = true;
      }
    }
    return hit;
  }
  place(d) {
    const dir = _v.subVectors(d.B.p, d.A.p).normalize();
    d.mesh.position.copy(d.A.p);
    d.mesh.quaternion.setFromUnitVectors(_up, dir);
  }
  update(dt) {
    // after dark: the head lit and a little of its light down the pole (or the pole's lost against the sky)
    if (this.nightGlow !== false) { const on = Math.min(1, Math.max(0, ((this.game.dayNight?.night ?? 0) - 0.25) / 0.35));
    if (on !== this._on) { this._on = on; this.headMat.emissive.setHex(0xffd9a0).multiplyScalar(0.9 * on); this.poleMat.emissive.setScalar(0.07 * on); } }
    this.regrow?.();
    if (!this.down.length) return;
    const env = this.env, g = this.game, h = 1 / 240, n = Math.min(24, Math.ceil(dt / h));
    for (const d of this.down) {
      if (this.carPush(d, h)) d.rest = 0;
      if (d.rest > 1.5) continue;
      for (let s = 0; s < n; s++) {
        for (const P of [d.A, d.B]) {
          const vx = P.p.x - P.o.x, vy = P.p.y - P.o.y, vz = P.p.z - P.o.z;
          P.o.copy(P.p);
          P.p.x += vx * 0.9995; P.p.y += vy * 0.9995 - 9.8 * h * h; P.p.z += vz * 0.9995;
        }
        // held their length apart
        const dx = d.B.p.x - d.A.p.x, dy = d.B.p.y - d.A.p.y, dz = d.B.p.z - d.A.p.z, l = Math.hypot(dx, dy, dz) || 1, e = (l - d.len) / l * 0.5;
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

// The traffic lights at the crossings: a pole, its head, its three lamps (the lamps' materials are the
// town's, lit on the cycle by the hub), all instanced. Knocked down like a lamp post; a minute and a
// half later, once nobody's near it or looking, it's back up (the town fixes it)
const TL_H = 4.3;
export class TrafficLights extends StreetLamps {
  constructor(game, env) {
    const save = env.streetLamps, prevBL = env.breakLamp; env.streetLamps = env.trafficLights; super(game, env); env.streetLamps = save; env.breakLamp = prevBL;
    this.nightGlow = false;
    this.list = env.trafficLights;
    for (const m of [this.poles, this.heads]) { game.scene.remove(m); m.dispose(); }
    this.poleGeo.dispose(); this.headGeo.dispose();
    this.poleMat.color.setHex(0x8a8d90); this.poleMat.roughness = 0.5; this.poleMat.metalness = 0.3;
    this.headMat = new THREE.MeshStandardMaterial({ color: 0x151412, roughness: 0.9 });
    this.poleGeo = new THREE.BoxGeometry(0.14, 3.4, 0.14); this.poleGeo.translate(0, 1.7, 0);
    this.headGeo = new THREE.BoxGeometry(0.36, 1.0, 0.36); this.headGeo.translate(0, 3.8, 0);
    // (each lamp a round lens facing its own street, in a hood: a tube open underneath, standing out
    // in front of it, so from the side or the street across you see the hood and not the light)
    this.lampGeo = new THREE.CircleGeometry(0.1, 18); this.lampGeo.translate(0, 0, 0.005);
    this.hoodGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.24, 18, 1, true, 0.7, Math.PI * 2 - 1.4); this.hoodGeo.rotateX(Math.PI / 2); this.hoodGeo.translate(0, 0, 0.12);
    this.hoodMat = new THREE.MeshStandardMaterial({ color: 0x1c1d1a, roughness: 0.85, side: THREE.DoubleSide });
    this.darkLamp = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4 });
    const n = Math.max(1, this.list.length);
    this.poles = new THREE.InstancedMesh(this.poleGeo, this.poleMat, n);
    this.heads = new THREE.InstancedMesh(this.headGeo, this.headMat, n);
    this.lamps = {};
    for (const k of ['RA', 'YA', 'GA', 'RB', 'YB', 'GB']) this.lamps[k] = new THREE.InstancedMesh(this.lampGeo, env.tlMats?.[k] || this.darkLamp, n);
    this.hoods = new THREE.InstancedMesh(this.hoodGeo, this.hoodMat, n * 3);
    this.list.forEach((L, i) => { L.i = i; L.min0 = L.box.min.clone(); L.max0 = L.box.max.clone(); });
    for (const k in this.lamps) for (let i = 0; i < n; i++) this.lamps[k].setMatrixAt(i, ZERO);
    this.list.forEach(L => this.show(L));
    for (const m of [this.poles, this.heads, this.hoods, ...Object.values(this.lamps)]) { m.castShadow = m === this.poles || m === this.heads; m.receiveShadow = true; m.computeBoundingSphere(); game.scene.add(m); }
    // the glow each throws on the road in front of it: an additive disc, the colour of the lamp that's lit
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    this.glowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    // (all of them one mesh, each a little grid laid over the ground under it, so it follows a slope or
    // a camber instead of cutting into it; its colour in the vertices, black when out)
    const G = 7, S = 5, per = G * G, pos = new Float32Array(this.list.length * per * 3), uv = new Float32Array(this.list.length * per * 2), idx = [];
    const lift = (x, z) => env.surfLift?.(x, z) || 0;
    this.list.forEach((L, li) => {
      const cx = L.x + L.ux * 2, cz = L.z + L.uz * 2; L.gv = li * per;
      for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
        const x = cx + (a / (G - 1) - 0.5) * S, z = cz + (b / (G - 1) - 0.5) * S, k = L.gv + a * G + b;
        pos.set([x, env.groundAt(x, z, L.y + 1) + lift(x, z) + 0.06, z], k * 3); uv.set([a / (G - 1), b / (G - 1)], k * 2);
        if (a < G - 1 && b < G - 1) idx.push(k, k + 1, k + G, k + 1, k + G + 1, k + G);
      }
    });
    this.glowGeo = new THREE.BufferGeometry();
    this.glowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.glowGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.glowGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.length), 3)); this.glowGeo.setIndex(idx); this.glowGeo.computeBoundingSphere();
    this.glow = new THREE.Mesh(this.glowGeo, this.glowMat); this.glow.renderOrder = 3; game.scene.add(this.glow);
    this.state = {}; this.col = {};
    env.breakTL = (b, v, p) => this.knock(b.tl, v, p);
  }
  get len() { return TL_H; }
  show(L) {
    _q.setFromAxisAngle(_up, Math.atan2(L.ux, L.uz));
    this.poles.setMatrixAt(L.i, _m.compose(_s.set(L.x, L.y, L.z), _q, _w.set(1, 1, 1)));
    this.heads.setMatrixAt(L.i, _m.compose(_s.set(L.x, L.y, L.z), _q, _w.set(1, 1, 1)));
    ['R', 'Y', 'G'].forEach((c, k) => { _m.compose(_s.set(L.x + L.ux * 0.185, L.y + 4.12 - k * 0.32, L.z + L.uz * 0.185), _q, _w.set(1, 1, 1)); this.lamps[c + L.ax].setMatrixAt(L.i, _m); this.hoods.setMatrixAt(L.i * 3 + k, _m); });
    this.hoods.instanceMatrix.needsUpdate = true;
    if (this.glow) this.tint(L);
    for (const m of [this.poles, this.heads, ...Object.values(this.lamps)]) m.instanceMatrix.needsUpdate = true;
  }
  hide(L) {
    if (this.glow) this.tint(L, true);
    this.poles.setMatrixAt(L.i, ZERO); this.heads.setMatrixAt(L.i, ZERO);
    for (const c of ['R', 'Y', 'G']) this.lamps[c + L.ax].setMatrixAt(L.i, ZERO);
    for (let k = 0; k < 3; k++) this.hoods.setMatrixAt(L.i * 3 + k, ZERO); this.hoods.instanceMatrix.needsUpdate = true;
    for (const m of [this.poles, this.heads, ...Object.values(this.lamps)]) m.instanceMatrix.needsUpdate = true;
  }
  fallMesh(L) {
    const mesh = new THREE.Group();
    const pm = new THREE.Mesh(this.poleGeo, this.poleMat); pm.castShadow = true; mesh.add(pm);
    const hm = new THREE.Mesh(this.headGeo, this.headMat); hm.castShadow = true; mesh.add(hm);
    ['R', 'Y', 'G'].forEach((c, k) => { const lm = new THREE.Mesh(this.lampGeo, this.darkLamp); lm.position.set(0, 4.12 - k * 0.32, 0.185); mesh.add(lm); const hd = new THREE.Mesh(this.hoodGeo, this.hoodMat); hd.position.copy(lm.position); mesh.add(hd); });
    return mesh;
  }
  update(dt) {
    super.update(dt);
    if (!this.glow) return;
    // (brighter after dark; follows whichever lamp of each set is lit)
    const night = this.game.dayNight?.night ?? 0;
    this.glowMat.opacity = 0.1 + 0.45 * Math.min(1, Math.max(0, (night - 0.2) / 0.5));
    const M = this.env.tlMats; if (!M) return;
    let ch = false;
    for (const a of ['A', 'B']) {
      const st = ['R', 'Y', 'G'].find(c => M[c + a].emissiveIntensity > 1) || '';
      if (this.state[a] === st) continue; this.state[a] = st; ch = true;
      const col = new THREE.Color(st === 'R' ? 0xff2a1a : st === 'Y' ? 0xffa020 : st === 'G' ? 0x30ff70 : 0);
      this.col[a] = col; for (const L of this.list) if (L.ax === a && !L.down) this.tint(L);
    }
  }
  tint(L, off) {
    const c = off ? null : this.col?.[L.ax], A = this.glowGeo.getAttribute('color');
    for (let k = 0; k < 49; k++) A.setXYZ(L.gv + k, c ? c.r : 0, c ? c.g : 0, c ? c.b : 0);
    A.needsUpdate = true;
  }
  // back up: 90 s on, with the player 40 m off (or 15 m off and looking the other way)
  regrow() {
    const now = performance.now(); if ((this._rgT || 0) > now) return; this._rgT = now + 1000;
    const g = this.game, cam = g.camera; if (!cam) return;
    const fwd = cam.getWorldDirection(_v);
    for (const L of this.list) {
      if (!L.down || now - L.downAt < 90000) continue;
      const dx = L.x - cam.position.x, dz = L.z - cam.position.z, dd = Math.hypot(dx, dz);
      if (dd < 15 || (dd < 40 && (dx * fwd.x + dz * fwd.z) / dd > -0.2)) continue;
      if ((g.vehicles || []).some(v => Math.hypot(v.pos.x - L.x, v.pos.z - L.z) < v.radius + 0.5)) continue;
      L.down = false; L.box.min.copy(L.min0); L.box.max.copy(L.max0);
      this.show(L);
      const i = this.down.findIndex(d => d.L === L); if (i >= 0) { g.scene.remove(this.down[i].mesh); this.down.splice(i, 1); }
    }
  }
  dispose() {
    for (const m of [this.poles, this.heads, this.glow, this.hoods, ...Object.values(this.lamps)]) { this.game.scene.remove(m); m.dispose(); }
    this.hoodGeo.dispose(); this.hoodMat.dispose();
    for (const d of this.down) this.game.scene.remove(d.mesh);
    this.poleGeo.dispose(); this.headGeo.dispose(); this.lampGeo.dispose(); this.glowGeo.dispose(); this.glowMat.map.dispose(); this.glowMat.dispose();
    this.env.breakTL = null;
  }
}
