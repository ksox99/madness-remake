// Enemy decision making for the side-on stage. Brains only set intents (move, aim point, fire);
// the body does the rest. Melee enemies swing by sweeping their aim point through an arc —
// the same hand-follows-aim system the player's mouse drives — so the blow is fully physical.
import * as THREE from 'three';

const _to = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3();
const rand = (a, b) => a + Math.random() * (b - a);

export class Brain {
  constructor(char, game) {
    this.c = char; this.game = game;
    this.aimErr = new THREE.Vector3(rand(-0.6, 0.6), rand(-0.4, 0.6), 0);
    this.reaction = rand(0.7, 1.5);
    this.burstLeft = 0;
    const r = char.weapon?.ai || [4.5, 9];
    this.range = rand(r[0], r[1]);
    this.panicT = 0; this.panicDir = 1;
    this.seen = false;
    this.swing = -1; this.swingStyle = 0;
    this.hold = rand(0, 1);
    char.laneZ = rand(-0.5, 0.4);
  }

  hasLOS(from, to) {
    _d.subVectors(to, from); const dist = _d.length(); _d.multiplyScalar(1 / dist);
    return !this.game.env.raycast(from, _d, dist);
  }

  update(dt) {
    const c = this.c, game = this.game, pl = game.player;
    if (!c.alive || !c.conscious || !pl || c.shockT > 0) { c.moveIntent.set(0, 0, 0); return; }
    // on fire: blind panic, running and flailing
    if (c.burn > 0.25 && c.standing) {
      this.panicT -= dt;
      if (this.panicT <= 0) { this.panicT = rand(0.35, 0.9); this.panicDir = Math.random() < 0.5 ? -1 : 1; }
      c.moveIntent.set(this.panicDir, 0, 0); c.speed = 3.8; c.aiming = false;
      c.wantHeading = this.panicDir * Math.PI / 2;
      c.staggerTime = Math.max(c.staggerTime, 0.1);
      return;
    }
    const target = pl.alive ? pl : null;
    if (c.state === 'down') {
      if (c.downPlan === 'shoot' && target && c.canFire() && !c.weapon.melee) {
        if (this.hasLOS(_v.copy(c.particles[1].p), target.chest) && Math.random() < dt * 1.2) { game.fireWeapon(c); c.cooldown = rand(1.2, 2.4); }
      }
      return;
    }
    if (!c.standing) return;
    const move = c.moveIntent.set(0, 0, 0);
    if (!target) { c.aiming = false; return; }
    const dx = target.pelvis.x - c.root.x, adx = Math.abs(dx), face = Math.sign(dx) || 1;
    c.wantHeading = face * Math.PI / 2;
    const w = c.weapon;
    const sh = c.particles[5].p; // right shoulder

    if (!c.hasGun) {
      move.x = -face; c.speed = 2.4; c.aiming = false; // disarmed: back away
    } else if (w.melee) {
      c.speed = c.kind === 'brute' ? 3.6 : 3.2;
      c.aiming = true;
      if (adx > 1.05) move.x = face;
      else if (adx < 0.6) move.x = -face * 0.6;
      if (this.swing < 0) {
        // guard: weapon raised in front
        c.aimPoint.set(sh.x + face * 0.4, sh.y + 0.15, sh.z);
        this.hold -= dt;
        if (adx < 1.6 && this.hold <= 0 && c.cooldown <= 0) {
          this.swing = 0; this.swingStyle = Math.random() < 0.6 ? 0 : 1;
          c.cooldown = w.cd; this.hold = rand(0.2, 0.8);
        }
      } else {
        this.swing += dt;
        const t = this.swing;
        if (t < 0.32) {
          // wind up: overhead and back, or low and back for an uppercut
          if (this.swingStyle === 0) c.aimPoint.set(sh.x - face * 0.25, sh.y + 0.6, sh.z);
          else c.aimPoint.set(sh.x - face * 0.45, sh.y - 0.35, sh.z);
        } else if (t < 0.55) {
          // strike: drive through the target's head/chest
          const tgt = this.swingStyle === 0 ? target.particles[0].p : target.chest;
          c.aimPoint.set(tgt.x + face * 0.6, tgt.y - (this.swingStyle === 0 ? 0.5 : -0.3), sh.z);
          if (t - dt < 0.32) game.audio.play('swing', 0.6, c.root);
        } else if (t > 0.9) this.swing = -1;
      }
    } else {
      c.speed = 2.2 / Math.max(1, w.weight * 0.8);
      c.aiming = this.seen;
      if (adx > this.range + 1.5) move.x = face;
      else if (adx < this.range - 2) move.x = -face * 0.8;
      const eye = _v.copy(c.particles[1].p);
      const los = this.hasLOS(eye, target.chest);
      if (los && adx < 16) this.seen = true;
      // aim: error shrinks while tracking, grows when the target moves fast
      const tv = target.rootVel.length();
      this.aimErr.multiplyScalar(Math.exp(-dt * 0.5));
      if (tv > 2) this.aimErr.add(_v.set(rand(-1, 1), rand(-0.5, 0.5), 0).multiplyScalar(dt * 0.7));
      c.aimPoint.copy(target.chest).add(this.aimErr).addScaledVector(target.rootVel, 0.08);
      if (los && this.seen && adx < 16) this.reaction -= dt; else this.reaction = Math.min(this.reaction + dt, 1.2);
      const inRange = adx < (w.maxFire || 16) && adx > (w.minFire || 0);
      if (los && this.reaction <= 0 && inRange && w.spinup) c.spinHeld = 0.2;
      if (los && this.reaction <= 0 && inRange && c.canFire()) {
        game.fireWeapon(c);
        if (w.burst) {
          if (this.burstLeft <= 0) this.burstLeft = w.burst;
          this.burstLeft--;
          c.cooldown = this.burstLeft > 0 ? w.cd : rand(1.0, 2.0);
        } else c.cooldown = w.cd * rand(1, 1.8);
      }
    }
    // don't bunch up on the same spot
    for (const o of game.characters) {
      if (o === c || o.isPlayer || !o.standing) continue;
      const ox = c.root.x - o.root.x;
      if (Math.abs(ox) < 0.7 && Math.abs(c.root.z - o.root.z) < 0.5) move.x += Math.sign(ox || Math.random() - 0.5) * 0.5;
    }
    if (move.lengthSq() > 1) move.normalize();
  }
}
