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
    this.c = char; this.game = game; char.brain = this;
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
  // posted and not yet stirred up: stand about and look round. What they see fills a meter (faster
  // the closer you are, the more of you there is and the more you move; far slower in the dark,
  // crouched or prone, out at the edge of their view; your weapon light gives you away); a quiet shot
  // heard close by, your running steps or a body found fill it too. Past half full they're
  // suspicious: they turn and go to look. Full, or a loud shot in earshot, or hit: the post is up.
  // Returns true while they're still unaware (the rest of update is for a fight)
  perceive(dt, G) {
    const c = this.c, game = this.game, pl = game.player, now = performance.now();
    c.aiming = false;
    this.lookT = (this.lookT || 0) - dt;
    if (this.lookT <= 0) {
      const iv = 0.25; this.lookT = iv;
      const dx = pl.root.x - c.root.x, dz = pl.root.z - c.root.z, d = Math.hypot(dx, dz);
      const S = game.shotAt, loud = S && now - S.t < 700 && Math.hypot(S.x - c.root.x, S.z - c.root.z) < 75;
      let gain = 0, where = null;
      // quiet shots: each one heard adds to it, so a burst gives you away sooner than one careful round
      for (const q of game.quietShots || []) if (q.t > (this.qT || 0)) { const qd = Math.hypot(q.x - c.root.x, q.z - c.root.z); if (qd < q.r) { gain += 0.36 * (1 - 0.5 * qd / q.r); where = q; } }
      this.qT = now;
      // steps: running's heard a way off, walking close by, crouched or prone hardly at all; an engine from further
      const sp = pl.seat ? 0 : Math.hypot(pl.rootVel.x, pl.rootVel.z), low = !pl.seat && (pl.prone || pl.crouchAmt > 0.3);
      const stepR = pl.seat ? 32 : low ? (sp > 1 ? 1.8 : 0) : sp > 4.5 ? 12 : sp > 0.8 ? 4.5 : 0;
      if (pl.alive && d < stepR) { gain += (pl.seat ? 0.12 : 0.09) * (1 - d / stepR); where = pl.root; }
      // sight
      let vis = 0;
      if (pl.alive && d < 120) {
        const cosA = Math.cos(Math.atan2(dx, dz) - c.heading);
        const cone = cosA > 0.6 ? 1 : cosA > 0.15 ? 0.45 : cosA > -0.3 && d < 7 ? 0.3 : d < 2 ? 0.6 : 0;
        if (cone > 0 && this.hasLOS(_v.copy(c.particles[1].p), pl.chest)) {
          const stance = pl.seat ? 1.6 : pl.prone ? 0.3 : low ? 0.55 : 1;
          const moving = pl.seat ? 1 : sp < 0.3 ? 0.7 : sp > 4.5 ? 1.4 : 1;
          const night = game.dayNight?.night || 0, lit = game.lightOn && pl.weapon?.modLight && !pl.seat;
          const dark = lit ? 1.4 : Math.max(1 - 0.6 * night, d < 6 ? 0.85 : 0);   // (close up, the dark hides you far less)
          vis = cone * stance * moving * dark * Math.min(1.7, 14 / Math.max(5, d)) * (G.wary ? 1.5 : 1);
        }
      }
      // a body: somebody of theirs lying in sight (looked for now and then)
      this.bodyT = (this.bodyT || 0) - iv;
      if (this.bodyT <= 0) {
        this.bodyT = 1;
        for (const o of G.chars) if (o !== c && !o.alive && !o.removed && !o.bodyFound) {
          const bd = Math.hypot(o.pelvis.x - c.root.x, o.pelvis.z - c.root.z); if (bd > 28) continue;
          if (Math.cos(Math.atan2(o.pelvis.x - c.root.x, o.pelvis.z - c.root.z) - c.heading) < 0.2 && bd > 4) continue;
          if (!this.hasLOS(_v.copy(c.particles[1].p), o.pelvis)) continue;
          if (bd < 3) { o.bodyFound = true; gain += 1; } else { gain += 0.25; where = o.pelvis; this.body = o; }
          break;
        }
      }
      if (vis > 0) where = pl.root;
      const before = this.spot || 0;
      this.spot = Math.min(1.2, before + vis * 0.22 + gain);
      if (vis <= 0 && gain <= 0) this.spot = Math.max(0, this.spot - (this.spot > 0.5 ? 0.012 : 0.03));
      if (where) { (this.heardAt || (this.heardAt = new THREE.Vector3())).set(where.x, where.y ?? c.rootY, where.z); this.lookAt = now; }
      const hurt = c.wounds.length > (this.wp || 0); this.wp = c.wounds.length;
      if (loud || hurt || this.spot >= 1) {
        G.alert = true; G.wary = false; this.reaction = rand(0.4, 1.0);
        (G.known || (G.known = new THREE.Vector3())).copy(this.spot >= 1 && vis > 0 ? pl.root : loud ? new THREE.Vector3(S.x, pl.rootY, S.z) : (this.heardAt || pl.root));
        G.seenT = now; this.spot = 0; c.moveIntent.set(0, 0, 0);
        return false;
      }
    }
    // suspicious: face it, then walk over (carefully) to see; otherwise stand about and look round
    const H = this.heardAt, sus = (this.spot || 0) > 0.5 && H && now - (this.lookAt || 0) < 20000;
    if (sus) {
      const hx = H.x - c.root.x, hz = H.z - c.root.z, hd = Math.hypot(hx, hz);
      c.wantHeading = Math.atan2(hx, hz);
      this.susT = (this.susT || 0) + dt;
      if (this.susT > 1.2 && hd > 2.5) { c.speed = 1.3; this.steer(_s.set(hx / hd, 0, hz / hd), c.moveIntent); c.aiming = true; }
      else c.moveIntent.set(0, 0, 0);
      if (hd <= 2.5 && this.body) { this.body.bodyFound = true; this.body = null; this.spot = 1.2; }
    } else {
      this.susT = 0; c.moveIntent.set(0, 0, 0);
      this.idleT = (this.idleT ?? rand(1, 4)) - dt;
      if (this.idleT <= 0) { this.idleT = G.wary ? rand(2, 4) : rand(3, 7); c.wantHeading = c.heading + rand(-1.6, 1.6); }
    }
    return true;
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
      if (this.perceive(dt, G)) return;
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
    if (G) {
      // a post that's been stirred up shares what it knows: where you were last seen or heard. Out of
      // sight they go there and search round it, not straight at you through the walls; a good while
      // with no sign of you and they settle back to their posts, on edge
      const now = performance.now();
      if (los) { (G.known || (G.known = new THREE.Vector3())).copy(target.root); G.seenT = now; }
      else if (c.wounds.length > (this.wn || 0)) { (G.known || (G.known = new THREE.Vector3())).copy(target.root); G.seenT = Math.max(G.seenT || 0, now - 20000); }
      this.wn = c.wounds.length;
      if (!los) {
        if (!G.known) { G.known = new THREE.Vector3().copy(this.heardAt || c.root); G.seenT = now; }
        const K = G.known;
        if (!(this.lastSeen && this.noLos < 4)) {
          this.searchT = (this.searchT || 0) - dt;
          if (!this.search || this.searchT <= 0 || Math.hypot(this.search.x - c.root.x, this.search.z - c.root.z) < 1.5) {
            this.searchT = rand(4, 8); const a = rand(0, 6.28), r = Math.hypot(K.x - c.root.x, K.z - c.root.z) > 6 ? rand(0, 3) : rand(4, 12);
            (this.search || (this.search = new THREE.Vector3())).set(K.x + Math.sin(a) * r, K.y, K.z + Math.cos(a) * r);
          }
          goal = this.search;
        }
        if (now - (G.seenT || now) > 45000 && !G.chars.some(o => o.alive && o.brain?.seen && o.brain.noLos < 1)) { G.alert = false; G.wary = true; G.known = null; }
      }
    }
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
