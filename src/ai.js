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

  // Vertical pathing: if the target is up a level, pick a surface to get onto (walk out from
  // under a catwalk to its end, or run at a block's edge, jump, double-jump and mantle). If they're
  // below, just head their way and drop off whatever we're standing on.
  navigate(target, move, eager) {
    const c = this.c, env = this.game.env;
    if (c.state !== 'active' || c.mantle) return false;
    if (!c.rappel) c.rappelWant = false;
    const ty = target.state === 'active'
      ? (target.airborne || target.rappel ? env.groundAt(target.root.x, target.root.z, target.rootY + 0.05) : target.rootY)
      : env.groundAt(target.pelvis.x, target.pelvis.z, target.pelvis.y);
    const dy = ty - c.rootY;
    if (dy > 0.8) {
      let best = null, bs = Infinity;
      for (const b of env.boxes) {
        if (!b.full) continue;
        const top = b.max.y;
        if (top <= c.rootY + 0.4 || top > c.rootY + 3.0 || top > ty + 0.3) continue;
        const under = c.root.x > b.min.x - 0.1 && c.root.x < b.max.x + 0.1;
        if (under && !b.oneWay) continue;
        const edge = under ? c.root.x : (c.root.x < b.min.x ? b.min.x : b.max.x);
        const score = Math.abs(edge - c.root.x) + Math.abs((b.min.x + b.max.x) / 2 - target.root.x) * 0.4 - top * 0.3;
        if (score < bs) { bs = score; best = { b, edge, under }; }
      }
      if (!best) return false;
      const { b, edge, under } = best;
      if (under) {
        // catwalks are solid from below: walk out past the nearer end, then climb the edge
        if (!c.airborne) {
          // the nearer end with room to stand and climb (not flush against a wall or a block)
          const open = (x) => Math.abs(x) < env.hx - 0.5 && env.groundAt(x, c.root.z, c.rootY + 0.5) < c.rootY + 0.4;
          const lo = b.min.x - 0.7, hi = b.max.x + 0.7;
          const okLo = open(lo), okHi = open(hi);
          const end = okLo && okHi ? (c.root.x - b.min.x < b.max.x - c.root.x ? lo : hi) : okLo ? lo : hi;
          move.x = Math.sign(end - c.root.x);
        }
        return true;
      }
      {
        const d = Math.abs(edge - c.root.x);
        move.x = Math.sign(edge - c.root.x);
        const high = b.max.y > c.rootY + 2.0;
        if (!c.airborne && d < (high ? 0.7 : 1.2) && b.max.y > c.rootY + 1.15) c.jump();          // low blocks get vaulted instead
        else if (c.airborne && c.vy < 1 && c.airJumps > 0 && b.max.y > c.rootY + 1.5) c.jump();
        // a high ledge: don't drift in under it before you're up high enough to grab it
        if (c.airborne && b.max.y > c.rootY + 1.55 && d < 0.9) move.x *= 0.1;
      }
      return true;
    }
    if (dy < -0.8 && eager) {
      move.x = Math.sign(target.root.x - c.root.x) || 1;
      // a long way down: rope down, and let go once the rest of the drop is safe
      const below = env.groundAt(c.root.x + (c.rappel ? 0 : move.x * 0.9), c.root.z, c.rootY - 0.3);
      c.rappelWant = c.rootY - below > 3.2;
      if (c.rappel) move.x = 0;
      return true;
    }
    return false;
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
    // a pit ahead: jump it (and again in the air if it's falling short)
    const env = game.env;
    if (env.holes.length && c.moveIntent.x) {
      const s = Math.sign(c.moveIntent.x);
      if (!c.airborne && !env.holeAt(c.root.x) && env.holeAt(c.root.x + s * 0.6)) c.jump();
      else if (c.airborne && c.vy < -0.5 && c.airJumps > 0 && c.rootY > -0.3 && env.holeAt(c.root.x + s * 0.3)) c.jump();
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
      this.navigate(target, move, true);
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
      if (!los) { this.noLos = (this.noLos || 0) + dt; if (this.noLos > 1.2) this.navigate(target, move, true); } else this.noLos = 0;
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
