// Weapon definitions, hitscan firing, tracers and muzzle flashes.
import * as THREE from 'three';

export const WEAPONS = {
  pistol:  { name: 'PISTOL',  bash: 14, bashImpulse: 8, dmg: 34, pellets: 1, spread: 0.012, cd: 0.2,  auto: false, impulse: 5,   pen: 0, sever: 0.12, range: 60, mesh: [0.045, 0.09, 0.21], color: 0x222326, shake: 0.12, sound: 'pistol' },
  shotgun: { name: 'SHOTGUN', bash: 24, bashImpulse: 13, dmg: 14, pellets: 9, spread: 0.075, cd: 0.75, auto: false, impulse: 3.2, pen: 0, sever: 0.55, range: 30, mesh: [0.055, 0.08, 0.72], color: 0x3a2e24, shake: 0.35, twoHanded: true, sound: 'shotgun' },
  rifle:   { name: 'RIFLE',   bash: 22, bashImpulse: 12, dmg: 30, pellets: 1, spread: 0.018, cd: 0.1,  auto: true,  impulse: 5.5, pen: 1, sever: 0.2,  range: 80, mesh: [0.05, 0.09, 0.78], color: 0x1d1f21, shake: 0.16, twoHanded: true, sound: 'rifle' },
  machete: { name: 'MACHETE', dmg: 30, melee: true, cd: 0, impulse: 5, sever: 0.45, pen: 0, mesh: [0.025, 0.1, 0.72], color: 0xa9b0b6, sound: 'swing' },
  bat:     { name: 'BAT',     dmg: 26, melee: true, blunt: true, cd: 0, impulse: 13, sever: 0, pen: 0, mesh: [0.065, 0.065, 0.88], color: 0x7a5a3a, sound: 'swing' },
  fists:   { name: 'FISTS',   dmg: 11, melee: true, blunt: true, invisible: true, cd: 0, impulse: 7, sever: 0, pen: 0, mesh: [0.05, 0.05, 0.1], color: 0 },
  // enemy-only
  epistol: { name: 'PISTOL',  dmg: 15, pellets: 1, spread: 0.05,  cd: 1.0,  auto: false, impulse: 3.5, pen: 0, sever: 0,    range: 50, mesh: [0.045, 0.09, 0.21], color: 0x222326, shake: 0, sound: 'pistol' },
  cleaver: { name: 'CLEAVER', dmg: 22, melee: true, cd: 1.0, impulse: 4, sever: 0.3, pen: 0, mesh: [0.025, 0.12, 0.5], color: 0x8f969c, sound: 'swing' },
  smg:     { name: 'SMG',     bash: 16, bashImpulse: 9,     dmg: 9,  pellets: 1, spread: 0.07,  cd: 0.11, auto: true,  impulse: 2.8, pen: 0, sever: 0,    range: 40, mesh: [0.05, 0.1, 0.42],  color: 0x26292c, shake: 0, twoHanded: true, burst: 5, sound: 'smg' },
  pipe:    { name: 'PIPE',    dmg: 24, melee: true, blunt: true, cd: 1.1, impulse: 12, sever: 0, pen: 0, mesh: [0.045, 0.045, 0.95], color: 0x6b6156, sound: 'swing' },
};
// everything a player can hold (experimental mode wheel / number keys)
export const ALL_WEAPONS = ['pistol', 'shotgun', 'rifle', 'smg', 'machete', 'cleaver', 'bat', 'pipe', 'fists'];
export const PLAYER_ARSENAL = ['pistol', 'shotgun', 'rifle', 'machete', 'bat'];
// what a weapon picked up off the floor becomes in the player's hands
export function pickupKey(def) {
  const key = Object.keys(WEAPONS).find(k => WEAPONS[k] === def);
  return key === 'epistol' ? 'pistol' : key;
}

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _end = new THREE.Vector3();

export class Gunfire {
  constructor(game) {
    this.game = game;
    const max = 256;
    this.tracerPos = new Float32Array(max * 6);
    this.tracerCol = new Float32Array(max * 6);
    this.tracers = [];
    this.max = max;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.tracerPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.tracerCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false;
    game.scene.add(this.lines);
    this.flashes = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.PointLight(0xffc46b, 0, 7, 2);
      game.scene.add(l);
      this.flashes.push({ l, t: 0 });
    }
    this.flashIdx = 0;
    const flashGeo = new THREE.SphereGeometry(0.07, 8, 6);
    this.flashMeshes = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.scale.set(1, 1, 2.6);
      game.scene.add(m);
      this.flashMeshes.push({ m, t: 0 });
    }
    this.fmIdx = 0;
    // sparks for environment hits (tiny additive points)
    this.sparks = [];
    const sg = new THREE.BufferGeometry();
    this.sparkPos = new Float32Array(300 * 3);
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffd38a, size: 0.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparkPts.frustumCulled = false;
    game.scene.add(this.sparkPts);
  }

  flash(pos, dir) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.l.position.copy(pos); f.l.intensity = 6; f.t = 0.06;
    const fm = this.flashMeshes[this.fmIdx++ % this.flashMeshes.length];
    fm.m.position.copy(pos).addScaledVector(dir, 0.08);
    fm.m.lookAt(_end.copy(pos).add(dir));
    fm.m.material.opacity = 1; fm.t = 0.05;
  }

  // Fire `wpn` from shooter along direction `dir` from `origin`
  fire(shooter, origin, dir, wpn) {
    const game = this.game;
    game.audio.play(wpn.sound, shooter.isPlayer ? 1 : 0.55, origin);
    this.flash(origin, dir);
    for (let k = 0; k < wpn.pellets; k++) {
      _d.copy(dir);
      _d.x += (Math.random() - 0.5) * 2 * wpn.spread;
      _d.y += (Math.random() - 0.5) * 2 * wpn.spread * 0.6;
      _d.z += (Math.random() - 0.5) * 2 * wpn.spread;
      _d.normalize();
      this.trace(shooter, origin, _d.clone(), wpn);
    }
  }

  trace(shooter, origin, d, wpn) {
    const game = this.game;
    let o = origin.clone(), remaining = wpn.range, pen = wpn.pen, dmgScale = 1;
    const ignore = new Set([shooter]);
    for (let hop = 0; hop < 3; hop++) {
      const envHit = game.env.raycast(o, d, remaining);
      const maxT = envHit ? envHit.t : remaining;
      let best = null;
      for (const c of game.characters) {
        if (ignore.has(c) || c.removed) continue;
        // quick reject by distance from ray to pelvis
        _o.subVectors(c.pelvis, o);
        const along = _o.dot(d);
        if (along < -1.5 || along > maxT + 1.5) continue;
        if (_o.lengthSq() - along * along > 4) {
          // detached pieces can be far from the pelvis; check them only if severed
          if (!c.severed.size) continue;
        }
        const h = c.raycast(o, d, maxT);
        if (h && (!best || h.t < best.t)) best = h;
      }
      if (best) {
        this.addTracer(o, best.point, shooter.isPlayer);
        // close range shotgun pellets hit harder
        const dist = best.point.distanceTo(origin);
        const falloff = wpn.pellets > 1 ? Math.max(0.35, 1.25 - dist / 14) : 1;
        const res = best.char.applyHit(best, d, wpn, dmgScale * falloff);
        game.onHit?.(shooter, best.char, best, res);
        game.audio.play('impact', 0.5, best.point);
        if (pen > 0) { pen--; dmgScale *= 0.6; ignore.add(best.char); remaining -= best.t; o = best.point.clone().addScaledVector(d, 0.05); continue; }
        return;
      }
      _end.copy(o).addScaledVector(d, maxT);
      this.addTracer(o, _end, shooter.isPlayer);
      if (envHit) {
        game.blood.bulletHole(envHit, _end);
        this.spark(_end, envHit.normal);
        game.audio.play('ric', 0.25, _end);
      }
      return;
    }
  }

  addTracer(a, b, player) {
    if (this.tracers.length >= this.max) this.tracers.shift();
    this.tracers.push({ a: a.clone(), b: b.clone(), t: 0.07, c: player ? [1, 0.85, 0.55] : [1, 0.45, 0.25] });
  }

  spark(p, n) {
    for (let i = 0; i < 6; i++) {
      if (this.sparks.length > 99) this.sparks.shift();
      this.sparks.push({ p: p.clone(), v: new THREE.Vector3(n.x + (Math.random() - 0.5) * 1.5, n.y + Math.random(), n.z + (Math.random() - 0.5) * 1.5).multiplyScalar(3 + Math.random() * 3), t: 0.25 });
    }
  }

  update(dt) {
    let n = 0;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.t -= dt;
      if (t.t <= 0) { this.tracers.splice(i, 1); continue; }
    }
    for (const t of this.tracers) {
      const k = n * 6, f = t.t / 0.07;
      // tracer is a short streak travelling down the line
      const s0 = 1 - f, s1 = Math.min(1, s0 + 0.5);
      this.tracerPos[k] = t.a.x + (t.b.x - t.a.x) * s0; this.tracerPos[k + 1] = t.a.y + (t.b.y - t.a.y) * s0; this.tracerPos[k + 2] = t.a.z + (t.b.z - t.a.z) * s0;
      this.tracerPos[k + 3] = t.a.x + (t.b.x - t.a.x) * s1; this.tracerPos[k + 4] = t.a.y + (t.b.y - t.a.y) * s1; this.tracerPos[k + 5] = t.a.z + (t.b.z - t.a.z) * s1;
      for (let j = 0; j < 2; j++) { this.tracerCol[k + j * 3] = t.c[0] * f; this.tracerCol[k + j * 3 + 1] = t.c[1] * f; this.tracerCol[k + j * 3 + 2] = t.c[2] * f; }
      n++;
    }
    this.lines.geometry.setDrawRange(0, n * 2);
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.geometry.attributes.color.needsUpdate = true;
    for (const f of this.flashes) { if (f.t > 0) { f.t -= dt; f.l.intensity = f.t > 0 ? 6 * f.t / 0.06 : 0; } }
    for (const f of this.flashMeshes) { if (f.t > 0) { f.t -= dt; f.m.material.opacity = Math.max(0, f.t / 0.05); } }
    let s = 0;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.t -= dt; if (sp.t <= 0) { this.sparks.splice(i, 1); continue; }
      sp.v.y -= 9.8 * dt; sp.p.addScaledVector(sp.v, dt);
    }
    for (const sp of this.sparks) { this.sparkPos[s * 3] = sp.p.x; this.sparkPos[s * 3 + 1] = sp.p.y; this.sparkPos[s * 3 + 2] = sp.p.z; s++; }
    this.sparkPts.geometry.setDrawRange(0, s);
    this.sparkPts.geometry.attributes.position.needsUpdate = true;
  }
}
