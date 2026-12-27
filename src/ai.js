// Enemy decision making. Brains only set intents (move, aim point, fire); the body does the rest.
// Melee enemies swing by sweeping their aim point through an arc, so the blow is fully physical.
import * as THREE from 'three';

// a tent's cloth: a ridge prism (along its length u, across it v, from the ground up to the ridge).
// It hides anything the line of sight crosses on its way through it, unless one end's inside (looking
// out of the open front, or in at someone standing in it)
function inTent(T, x, y, z) {
  const dx = x - T.x, dz = z - T.z, u = dx * T.ca - dz * T.sa, v = dx * T.sa + dz * T.ca, k = (y - T.y) / T.h;
  return k > 0 && k < 1 && Math.abs(u) < T.L / 2 && Math.abs(v) < T.W / 2 * (1 - k);
}
function tentBlocks(tents, a, b) {
  if (!tents?.length) return false;
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L2 = dx * dx + dz * dz;
  for (const T of tents) {
    // (only near enough the line to matter)
    const t0 = L2 > 1e-6 ? Math.max(0, Math.min(1, ((T.x - a.x) * dx + (T.z - a.z) * dz) / L2)) : 0;
    if (Math.hypot(a.x + dx * t0 - T.x, a.z + dz * t0 - T.z) > 3.2) continue;
    if (inTent(T, a.x, a.y, a.z) || inTent(T, b.x, b.y, b.z)) continue;
    const n = Math.max(8, Math.ceil(Math.sqrt(L2 + dy * dy) / 0.2));
    for (let i = 1; i < n; i++) { const t = i / n; if (inTent(T, a.x + dx * t, a.y + dy * t, a.z + dz * t)) return true; }
  }
  return false;
}

const _to = new THREE.Vector3(), _v = new THREE.Vector3(), _d = new THREE.Vector3();
const rand = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ arena (first person)
// The same intents (move, aim point, fire) in the round: walk toward the player around cover,
// hold at range and shoot when there's a line of sight, strafe a little, close in when there
// isn't one. Melee enemies rush and swing through the target the same physical way.
const _f = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3();
const _g = new THREE.Vector3(), _w = new THREE.Vector3();
export class ArenaBrain {
  constructor(char, game) {
    this.c = char; this.game = game;
    this.aimErr = new THREE.Vector3(rand(-0.7, 0.7), rand(-0.4, 0.6), rand(-0.7, 0.7));
    this.reaction = rand(0.8, 1.6);
    this.burstLeft = 0;
    const r = char.weapon?.ai || [5, 11];
    this.range = rand(r[0], r[1]) * 1.3;
    this.seen = false; this.lastSeen = null; this.noLos = 0;
    this.strafe = Math.random() < 0.5 ? -1 : 1; this.strafeT = rand(1, 3);
    this.swing = -1; this.swingStyle = 0; this.hold = rand(0, 1);
    this.detour = 0; this.detourT = 0;
  }
  hasLOS(from, to) {
    _d.subVectors(to, from); const dist = _d.length(); _d.multiplyScalar(1 / dist);
    if (this.game.env.raycast(from, _d, dist, true)) return false;
    return !tentBlocks(this.game.env.tents, from, to);
  }
  // steer toward `want` (xz unit vector), swinging round anything waist-high in the way
  steer(want, out) {
    const c = this.c, env = this.game.env;
    _e.set(c.root.x, c.rootY + 0.7, c.root.z);
    const blocked = (dx, dz) => { _d.set(dx, 0, dz); const h = env.raycast(_e, _d, 1.3); return !!h && !h.box?.door; };   // (a shut door isn't in the way: walked into, it opens)
    if (this.detourT > 0) {
      this.detourT -= 1 / 60;
      const a = Math.atan2(want.x, want.z) + this.detour;
      if (!blocked(Math.sin(a), Math.cos(a))) { out.set(Math.sin(a), 0, Math.cos(a)); return; }
    }
    if (!blocked(want.x, want.z)) { out.copy(want); this.detourT = 0; return; }
    const base = Math.atan2(want.x, want.z);
    for (const off of [0.6, -0.6, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3]) {
      const o = off * (this.strafe > 0 ? 1 : -1), a = base + o;
      if (!blocked(Math.sin(a), Math.cos(a))) { this.detour = o; this.detourT = 0.7; out.set(Math.sin(a), 0, Math.cos(a)); return; }
    }
    out.set(-want.x, 0, -want.z);
  }
  update(dt) {
    const c = this.c, game = this.game, pl = game.player;
    if (!c.alive || !c.conscious || !pl || c.shockT > 0) { c.moveIntent.set(0, 0, 0); return; }
    if (c.burn > 0.25 && c.standing) {   // on fire: blind panic
      this.panicT = (this.panicT || 0) - dt;
      if (this.panicT <= 0) { this.panicT = rand(0.35, 0.9); this.panicA = rand(0, Math.PI * 2); }
      c.moveIntent.set(Math.sin(this.panicA), 0, Math.cos(this.panicA)); c.speed = 3.8; c.aiming = false;
      c.wantHeading = this.panicA; c.staggerTime = Math.max(c.staggerTime, 0.1);
      return;
    }
    const target = pl.alive ? pl : null;
    if (c.state === 'down') {
      if (c.downPlan === 'shoot' && target && c.canFire() && !c.weapon.melee && this.hasLOS(_v.copy(c.particles[1].p), target.chest) && Math.random() < dt * 1.2) {
        c.aimPoint.copy(target.chest); game.fireWeapon(c); c.cooldown = rand(1.2, 2.4);
      }
      return;
    }
    if (!c.standing) return;
    // posted (the open map): stand about and look round until they see you, get hit, or hear a
    // shot close by; then the whole post is stirred up
    const G = this.guard;
    if (G && !G.alert) {
      c.moveIntent.set(0, 0, 0); c.aiming = false;
      this.idleT = (this.idleT ?? rand(1, 4)) - dt;
      if (this.idleT <= 0) { this.idleT = rand(3, 7); c.wantHeading = c.heading + rand(-1.6, 1.6); }
      this.lookT = (this.lookT || 0) - dt;
      if (this.lookT <= 0) {
        this.lookT = 0.25;
        const dx = pl.root.x - c.root.x, dz = pl.root.z - c.root.z, d = Math.hypot(dx, dz);
        const S = game.shotAt, heard = S && performance.now() - S.t < 700 && Math.hypot(S.x - c.root.x, S.z - c.root.z) < 75;
        let saw = false;
        if (pl.alive && d < 110 && (Math.cos(Math.atan2(dx, dz) - c.heading) > 0.25 || d < 14)) saw = this.hasLOS(_v.copy(c.particles[1].p), pl.chest);
        this.spot = saw ? (this.spot || 0) + (d < 35 ? 0.5 : 0.25) : Math.max(0, (this.spot || 0) - 0.05);
        if (heard || c.wounds.length || this.spot >= 0.75) { G.alert = true; this.reaction = rand(0.4, 1.0); }
      }
      if (!G.alert) return;
    }
    const move = c.moveIntent.set(0, 0, 0);
    if (!target) { c.aiming = false; return; }
    _to.set(target.pelvis.x - c.root.x, 0, target.pelvis.z - c.root.z);
    const dist = _to.length(); _f.copy(_to).multiplyScalar(1 / Math.max(1e-3, dist));
    c.wantHeading = Math.atan2(_f.x, _f.z);
    const w = c.weapon, sh = c.particles[5].p;
    const eye = _v.copy(c.particles[1].p);
    const los = this.hasLOS(eye, target.chest);
    if (los) { this.lastSeen = (this.lastSeen || new THREE.Vector3()).copy(target.root).setY(target.rootY); this.noLos = 0; } else this.noLos += dt;
    // where to go: at the player if they're in sight, else where they were last seen, else straight at them
    let goal = !los && this.lastSeen && this.noLos < 6 ? this.lastSeen : target.root;
    // on a leash (a gang holding its block): they fight you there, but don't go chasing you across
    // the town; with you off out of reach they drift back to it and wait
    const HP = G?.leash ? G.poi : null;
    let leashed = false, homeD = 0;
    if (HP) {
      homeD = Math.hypot(c.root.x - HP.x, c.root.z - HP.z);
      if (Math.hypot(target.root.x - HP.x, target.root.z - HP.z) > (HP.r || 30) + 35) {
        leashed = true;
        if (!los || homeD > (HP.r || 30)) goal = (this._home || (this._home = new THREE.Vector3())).set(HP.x, HP.y ?? c.rootY, HP.z);
      }
    }
    // walls in the way (high up: not cover you can step round): head for the waypoint that's in
    // sight and makes the shortest way round
    const env = game.env;
    if (env.nav && env.nav.length) {
      this.navT = (this.navT || 0) - dt;
      if (this.navT <= 0) {
        this.navT = rand(0.35, 0.55); this.wp = null;
        // (the open map's ground rises and falls: everything's looked at from head height over its own floor)
        const open = !!env.terrain, hy = Math.min(env.height - 0.5, 3.1);
        _e.set(c.root.x, open ? c.rootY + 1.4 : hy, c.root.z); _g.set(goal.x, open ? (goal === target.root ? target.rootY : goal.y) + 1.4 : hy, goal.z);
        if (!this.hasLOS(_e, _g)) {
          let best = Infinity;
          for (const w of env.nav) {
            const dc = Math.hypot(w.x - c.root.x, w.z - c.root.z);
            if (dc < 0.9 || (open && dc > 40)) continue;
            _w.set(w.x, open ? w.y + 1.4 : hy, w.z);
            if (!this.hasLOS(_e, _w)) continue;
            const score = dc + Math.hypot(goal.x - w.x, goal.z - w.z) + (this.hasLOS(_w, _g) ? 0 : 8);
            if (score < best) { best = score; this.wp = w; }
          }
        }
      }
      if (this.wp) goal = this.wp;
    }
    _s.set(goal.x - c.root.x, 0, goal.z - c.root.z);
    const gd = _s.length(); if (gd > 1e-3) _s.multiplyScalar(1 / gd);

    if (!c.hasGun) {
      c.speed = 2.4; c.aiming = false; this.steer(_s.set(-_f.x, 0, -_f.z), move);   // disarmed: back off
    } else if (w.melee) {
      c.speed = c.kind === 'brute' ? 3.6 : 3.2;
      c.aiming = true;
      if (leashed) { if (homeD > (HP.r || 30) * 0.7) this.steer(_s, move); }
      else if (dist > 1.05) this.steer(_s, move);
      else if (dist < 0.6) move.set(-_f.x * 0.6, 0, -_f.z * 0.6);
      if (this.swing < 0) {
        c.aimPoint.copy(sh).addScaledVector(_f, 0.4); c.aimPoint.y += 0.15;
        this.hold -= dt;
        if (dist < 1.6 && this.hold <= 0 && c.cooldown <= 0) { this.swing = 0; this.swingStyle = Math.random() < 0.6 ? 0 : 1; c.cooldown = w.cd; this.hold = rand(0.2, 0.8); }
      } else {
        this.swing += dt;
        const t = this.swing;
        if (t < 0.32) {
          c.aimPoint.copy(sh).addScaledVector(_f, this.swingStyle === 0 ? -0.25 : -0.45); c.aimPoint.y += this.swingStyle === 0 ? 0.6 : -0.35;
        } else if (t < 0.55) {
          const tgt = this.swingStyle === 0 ? target.particles[0].p : target.chest;
          c.aimPoint.copy(tgt).addScaledVector(_f, 0.6); c.aimPoint.y += this.swingStyle === 0 ? -0.5 : 0.3;
          if (t - dt < 0.32) game.audio.play('swing', 0.6, c.root);
        } else if (t > 0.9) this.swing = -1;
      }
    } else {
      c.speed = 2.2 / Math.max(1, w.weight * 0.8);
      c.aiming = this.seen;
      if (los && dist < 30) this.seen = true;
      if (leashed) { if (homeD > (HP.r || 30) * 0.7) this.steer(_s, move); }
      else if (!los || dist > this.range + 2) this.steer(_s, move);
      else if (dist < this.range - 3) this.steer(_s.set(-_f.x, 0, -_f.z), move);
      else {
        // in range with a shot: sidestep now and then
        this.strafeT -= dt;
        if (this.strafeT <= 0) { this.strafeT = rand(1.2, 3.2); this.strafe = Math.random() < 0.35 ? 0 : (Math.random() < 0.5 ? -1 : 1); }
        if (this.strafe) this.steer(_s.set(_f.z * this.strafe, 0, -_f.x * this.strafe), move), move.multiplyScalar(0.55);
      }
      // aim: error shrinks while tracking, grows when the target moves fast
      const tv = target.rootVel.length();
      const sharp = c.boss ? 1.4 : 1;   // (a boss settles his aim quicker and is thrown off it less)
      this.aimErr.multiplyScalar(Math.exp(-dt * 0.45 * sharp));
      if (tv > 2) this.aimErr.add(_e.set(rand(-1, 1), rand(-0.5, 0.5), rand(-1, 1)).multiplyScalar(dt * 0.8 / sharp));
      c.aimPoint.copy(target.chest).add(this.aimErr).addScaledVector(target.rootVel, 0.08);
      if (los && this.seen) this.reaction -= dt; else this.reaction = Math.min(this.reaction + dt, 1.4);
      const inRange = dist < (w.maxFire || 22) * 1.3 && dist > (w.minFire || 0);
      // only fire once actually turned to face the target
      const facing = Math.cos(c.heading - c.wantHeading) > 0.85;
      if (los && this.reaction <= 0 && inRange && w.spinup) c.spinHeld = 0.2;
      if (los && facing && this.reaction <= 0 && inRange && c.canFire()) {
        game.fireWeapon(c);
        if (w.burst) {
          if (this.burstLeft <= 0) this.burstLeft = w.burst;
          this.burstLeft--;
          c.cooldown = this.burstLeft > 0 ? w.cd : rand(1.0, 2.0);
        } else c.cooldown = w.cd * rand(1, 1.8);
      }
    }
    // don't bunch up
    for (const o of game.characters) {
      if (o === c || o.isPlayer || !o.standing) continue;
      const ox = c.root.x - o.root.x, oz = c.root.z - o.root.z, od = Math.hypot(ox, oz);
      if (od < 0.9 && od > 1e-4) { move.x += ox / od * 0.5; move.z += oz / od * 0.5; }
    }
    if (move.lengthSq() > 1) move.normalize();
  }
}
