// Physics-based standing and walking for NPCs (SIMBICON / capture-point style).
//
// Nothing holds the body up from above. Each planted foot pushes the hips up along its leg, and only
// when it's on the ground. A shot or weak leg folds under the weight, so a limp isn't animated.
// Balance comes in three layers, like a person's:
//   ankle  - a planted foot can lean the body back over itself, but only gently (capped);
//   step   - past that, the swing foot goes where the body's momentum says it must land
//            (the capture point), so pushes, hits and shoves produce real catch-steps;
//   fall   - if the steps can't catch the body, it topples. Nothing scripts the fall.
// Walking is the same controller asked for a velocity. The trunk is kept upright and turned by
// internal torques (equal and opposite on chest and hips); the arms and head keep their usual muscles.
import * as THREE from 'three';
import { H } from './physics.js';

const G = 9.81, H2 = H * H;
const clamp = THREE.MathUtils.clamp;
const rand01 = (a, b) => a + Math.random() * (b - a);
const UP = new THREE.Vector3(0, 1, 0);
// accelerations in m/s^2 (applied as Verlet position corrections a*H^2)
const LEG_K = 950, LEG_D = 55, LEG_CAP = 3.4 * G;      // support strut, per planted leg
const ANKLE_K = 26, ANKLE_V = 6, ANKLE_CAP = 1.4;
const ANKLE_CAP_WALK = 3.2;   // walking: hip + ankle drive the body along at the wanted pace (a shove still beats it)      // ankle strategy: ~g * half-foot / height
const TRUNK_K = 300, TRUNK_D = 28, TRUNK_CAP = 60;     // keep the chest over the hips
const YAW_K = 90, YAW_D = 12, YAW_CAP = 30;            // turn the trunk to face the heading
const FT = [11, 14], KN = [10, 13], HP = [9, 12];     // particle indices per leg (left, right)
const NECK = 1, LSH = 2, RSH = 5, PELV = 8, HEAD = 0;
const TRUNK = [1, 2, 5, 8, 9, 12];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

export class Balance {
  constructor(c) {
    this.c = c;
    const p = c.particles;
    this.legLen = [0, 1].map(i => p[HP[i]].p.distanceTo(p[KN[i]].p) + p[KN[i]].p.distanceTo(p[FT[i]].p));
    this.com = new THREE.Vector3(); this.comV = new THREE.Vector3(); this.cp = new THREE.Vector3();
    this.planted = [true, true]; this.strength = [1, 1];
    this.swing = null; this.lastSwing = 1;
    this.vd = new THREE.Vector3(); this.support = new THREE.Vector3();
    this.noSupportT = 0; this.ground = c.rootY;
    this.fwd = new THREE.Vector3(1, 0, 0); this.left = new THREE.Vector3();
    this.lean = 0; this.side = 0; this.tone = 1; this.ctl = 1; this.tripT = 0;
    this.swingT = [new THREE.Vector3(), new THREE.Vector3()]; // swing foot / knee targets
  }

  measure() {
    const p = this.c.particles, com = this.com.set(0, 0, 0), v = this.comV.set(0, 0, 0);
    let m = 0;
    for (const q of p) { if (q.detached) continue; com.addScaledVector(q.p, q.mass); v.x += (q.p.x - q.o.x) * q.mass; v.y += (q.p.y - q.o.y) * q.mass; v.z += (q.p.z - q.o.z) * q.mass; m += q.mass; }
    com.multiplyScalar(1 / m); v.multiplyScalar(1 / (m * H));
  }

  // per frame: plan steps, set targets, keep the controller's bookkeeping (root, heading) in sync
  update(dt, spd) {
    const c = this.c, p = c.particles, env = c.game.env, sc = c.sc;
    this.measure();
    const com = this.com, v = this.comV;
    // heading: turn toward what the brain wants
    let dh = c.wantHeading - c.heading; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    c.heading += dh * Math.min(1, dt * 7);
    this.fwd.set(Math.sin(c.heading), 0, Math.cos(c.heading));
    this.left.set(this.fwd.z, 0, -this.fwd.x);
    // leg strength: health, blood, the moment of a hit
    this.tone = c.bloodFactor() * (1 - 0.72 * clamp(c.hitStun / 0.25, 0, 1));
    this.ctl = clamp(c.control ?? 1, 0, 1);
    if (this.tripT > 0) this.tripT -= dt;
    for (let i = 0; i < 2; i++) {
      const hp = c.health[i === 0 ? 'lleg' : 'rleg'] / (70 * c.style.hp);
      this.strength[i] = (c.legOut[i] ? 0.12 : 0.4 + 0.6 * clamp(hp, 0, 1)) * this.tone;
      if (p[FT[i]].detached || p[KN[i]].detached) this.strength[i] = 0;
      // rattled (just hit or shoved: see Character.control): the legs are slow and unsure under it
      this.strength[i] *= 0.62 + 0.38 * this.ctl;
      if (this.tripT > 0 && i === this.tripLeg) this.strength[i] *= 0.35;
    }
    // contact
    let gsum = 0, gn = 0;
    for (let i = 0; i < 2; i++) {
      const f = p[FT[i]];
      const g = env.groundAt(f.p.x, f.p.z, f.p.y + 0.3);
      const on = !f.detached && f.p.y - g < f.r + 0.035 && !(this.swing && this.swing.i === i);
      this.planted[i] = on;
      if (on) { gsum += g; gn++; }
    }
    if (gn) this.ground = gsum / gn;
    const h = Math.max(0.5, com.y - this.ground);
    const w = Math.sqrt(G / h);
    // where the body would come to rest if a foot were put there now
    this.cp.set(com.x + v.x / w, 0, com.z + v.z / w);
    // desired velocity: where the brain wants to go, at a pace the legs can manage
    const lame = 1 - 0.55 * (1 - Math.min(this.strength[0], this.strength[1]) / Math.max(0.05, this.tone));
    const mi = c.moveIntent, ml = Math.hypot(mi.x, mi.z);
    this.vd.set(mi.x, 0, mi.z).multiplyScalar(ml > 1 ? Math.min(spd, 1.8) * lame / ml : Math.min(spd, 1.8) * lame);
    this.vds = Math.hypot(this.vd.x, this.vd.z);
    this.dir = this.vds > 1e-3 ? (this.dir || new THREE.Vector3()).set(this.vd.x / this.vds, 0, this.vd.z / this.vds) : (this.dir || new THREE.Vector3()).copy(this.fwd);
    // carried along faster than it wants for a while (a shove it is running out): the hips and ankles
    // get properly into braking, not just the gentle standing sway
    this.runT = Math.hypot(v.x - this.vd.x, v.z - this.vd.z) > 0.7 ? (this.runT || 0) + dt : Math.max(0, (this.runT || 0) - dt * 2);

    // hunch from a hit (upper body only; the legs react through physics)
    const st = c.stumble;
    if (st) { st.t -= dt; st.phase += dt; st.hunch = Math.max(0, st.hunch - dt * 0.2); st.str *= Math.exp(-dt * 1.6); if (st.t <= 0 || st.str < 0.15) c.stumble = null; }   // (the legs do the recovering: the shock to the aim wears off fast)
    // lean into the walk (toward the direction of travel; sign relative to the facing)
    const travel = (this.vd.x * this.fwd.x + this.vd.z * this.fwd.z) / 2.5;
    this.lean = 0.05 + clamp(travel, -1, 1) * 0.12 + (st ? st.hunch * 0.32 : 0);
    this.side = st ? st.side * st.hunch * 0.15 : 0;

    this.planSteps(dt, h);

    // support point: planted feet
    this.support.set(0, 0, 0); let ns = 0;
    for (let i = 0; i < 2; i++) if (this.planted[i]) { this.support.add(p[FT[i]].p); ns++; }
    if (ns) this.support.multiplyScalar(1 / ns);

    // no feet under the body for a while and a drop below: hand over to the airborne controller
    this.noSupportT = ns ? 0 : this.noSupportT + dt;
    const below = env.groundAt(com.x, com.z, com.y);
    // (at once when walking off an edge: nothing planted and the floor's gone from under the body)
    if ((this.noSupportT > 0.15 && com.y - below > 1.35) || (!ns && com.y - below > 1.2 * sc && this.ground - below > 0.35) || this.dropOff) {
      this.dropOff = false;
      c.rootY = com.y - 0.95 * sc; c.airborne = true; c.vy = v.y; c.peakY = c.rootY; c.airJumps = 1;
      c.rootVel.set(v.x, 0, v.z); c.leftAt = { x: com.x - Math.sign(v.x || 1) * 0.3, z: com.z, y: this.ground, t: 0.8 };
      this.swing = null;
    }

    // bookkeeping the rest of the game reads
    c.root.x = com.x; c.root.z = com.z;
    if (!c.airborne) c.rootY += (this.ground - c.rootY) * Math.min(1, dt * 10);
    c.rootVel.set(v.x, 0, v.z); c.gaitVel.copy(c.rootVel); c.rootPrev.copy(c.root);
    c.vy = 0; c.crouchAmt = 0;
    c.staggerTime = Math.max(c.staggerTime, this.urgency > 0.5 ? 0.25 : 0);   // the free arm out when it's going badly

    // upper body targets: the arms and head keep their muscles, relative to where the chest really is
    for (const i of TRUNK) { p[i].t.copy(p[i].p); p[i].k = 0; }
    for (let i = 0; i < 2; i++) { p[FT[i]].k = 0; p[KN[i]].k = 0; p[FT[i]].friction = this.planted[i] ? 1 : 0.05; }
    const f = c.frame();
    p[HEAD].t.copy(p[NECK].p).addScaledVector(f.up, 0.23 * sc).addScaledVector(this.fwd, (0.02 + (st ? st.hunch * 0.08 : 0)) * sc);
    p[HEAD].k = 0.1;
    const gs = Math.hypot(v.x, v.z);
    c.phase += dt * gs / 0.5 * Math.PI;
    c.computeArms(dt, this.fwd, gs, 0.2 * Math.min(1, gs));
    for (const i of [3, 4, 6, 7]) p[i].k = [0.07, 0.08][i === 3 || i === 6 ? 0 : 1];
    if (c.armTargetsK) for (const [i, k] of c.armTargetsK) p[i].k = k;
  }

  // a walk starts with the body tipping forward over the feet; only then is a step worth taking
  urgeAhead(fL, fR) {
    const d = this.dir, lead = Math.max(fL.x * d.x + fL.z * d.z, fR.x * d.x + fR.z * d.z);
    return this.cp.x * d.x + this.cp.z * d.z - lead > -0.03 || this.comV.x * d.x + this.comV.z * d.z > 0.5;
  }
  planSteps(dt, h) {
    const c = this.c, p = c.particles, env = c.game.env, sc = c.sc;
    const cp = this.cp, vd = this.vd;
    const fL = p[FT[0]].p, fR = p[FT[1]].p;
    // how far the capture point is from what the feet can hold (the strip between them, a foot wide)
    const sx = fR.x - fL.x, sz = fR.z - fL.z, sl2 = sx * sx + sz * sz;
    const tt = sl2 > 1e-6 ? clamp(((cp.x - fL.x) * sx + (cp.z - fL.z) * sz) / sl2, 0, 1) : 0;
    this.urgency = Math.max(0, Math.hypot(cp.x - fL.x - sx * tt, cp.z - fL.z - sz * tt) - 0.1);
    const offLane = false;
    const walking = this.vds > 0.25;
    if (!this.swing) {
      const anyUp = !this.planted[0] || !this.planted[1];
      // feet on top of each other, or on the wrong sides after turning round: re-set the stance
      const crossed = (Math.abs(fL.z - fR.z) < 0.04 && Math.abs(fL.x - fR.x) < 0.06) ||
        ((fL.x - fR.x) * this.left.x + (fL.z - fR.z) * this.left.z) < 0.05 * sc;
      // caught, but in a lunge: bring the back foot in under the body
      const wide = !walking && this.urgency < 0.02 && Math.sqrt(sl2) > 0.4 * sc && Math.hypot(this.comV.x, this.comV.z) < 0.35;
      if (wide && !anyUp) {
        const i = fL.distanceToSquared(this.com) > fR.distanceToSquared(this.com) ? 0 : 1;
        this.swing = { i, t: 0, T: 0.42, from: p[FT[i]].p.clone(), to: new THREE.Vector3(), tidy: true };
        this.lastSwing = i; this.planted[i] = false;
      } else if (((walking && this.urgeAhead(fL, fR)) || this.urgency > 0.03 || anyUp || crossed || offLane)
        && (this.waitT = (this.waitT || 0) + dt) > (1 - this.ctl) * 0.2) {
        this.waitT = 0;
        // step with the foot that's further from where the next foothold needs to be
        const tgt = _a.copy(cp).addScaledVector(vd, 0.22);
        let i = fL.distanceToSquared(tgt) > fR.distanceToSquared(tgt) ? 0 : 1;
        if (!this.planted[0] && this.planted[1]) i = 0; else if (!this.planted[1] && this.planted[0]) i = 1;
        else if (walking && this.urgency < 0.1) i = 1 - this.lastSwing;               // alternate when just walking
        if (this.strength[1 - i] < 0.05 && this.strength[i] > 0.05 && this.planted[i]) i = 1 - i; // can't stand on a dead leg
        // off a weak leg quickly: a short, hurried step (that's the limp)
        const weakStance = this.strength[1 - i] < 0.9 * this.tone;
        const T = walking && this.urgency < 0.15 ? clamp(0.42 - this.vds * 0.05, 0.3, 0.4) * (weakStance ? 0.75 : 1)
          : clamp(0.38 - this.urgency * 0.4, 0.26, 0.4) * (weakStance ? 0.72 : 1);
        // rattled: slower steps that land off the mark (sometimes badly), and can't reach as far
        // (and often in toward the other leg: the feet cross and tangle)
        const miss = (1 - this.ctl) * 0.26 * sc * Math.random(), ma = Math.random() * Math.PI * 2;
        const err = new THREE.Vector3(Math.cos(ma) * miss, 0, Math.sin(ma) * miss);
        if (Math.random() < 0.6 * (1 - this.ctl)) err.addScaledVector(this.left, (i === 0 ? -1 : 1) * rand01(0.08, 0.2) * sc);
        this.swing = { i, t: 0, T: T * (1 + (1 - this.ctl) * 0.45), from: p[FT[i]].p.clone(), to: new THREE.Vector3(), err };
        this.lastSwing = i;
        this.planted[i] = false;
      }
    }
    const s = this.swing;
    if (!s) return;
    s.t += dt;
    const u = s.t / s.T, i = s.i;
    // aim the foothold (re-aimed through most of the swing): the capture point, nudged ahead when walking
    if (s.tidy && this.urgency > 0.06) s.tidy = false;          // shoved again mid-tidy: it's a real step now
    if (u < 0.75) {
      const stance = p[FT[1 - i]].p;
      // the capture point keeps running away from the stance foot while this foot is in the air:
      // aim at where it will be at touchdown
      const grow = this.planted[1 - i] ? Math.min(2, Math.exp(Math.sqrt(G / h) * Math.max(0, s.T - s.t))) : 1;
      const cpx = stance.x + (cp.x - stance.x) * grow, cpz = stance.z + (cp.z - stance.z) * grow;
      // (the step goes down to the stepping leg's side of the body's line of travel)
      const d = this.dir, latx = d.z, latz = -d.x, lat = (i === 0 ? 1 : -1) * 0.1 * sc;   // (lat: to the leg's own side of the body)
      // walking is controlled falling: land a little short of the capture point so the body keeps
      // going at the wanted speed (offset from the linear inverted pendulum), and further out when
      // it's going too fast / shorter when too slow
      let fx = cpx, fz = cpz;
      if (walking && !s.tidy) {
        const w = Math.sqrt(G / h), T = s.T;
        // (the offset is small and bounded: when it's already going too fast the step lands past the
        // capture point to brake)
        const off = clamp(this.vds * T / (Math.exp(w * T) - 1), -0.14 * sc, 0.14 * sc);
        const va = this.comV.x * d.x + this.comV.z * d.z, over = va - this.vds;
        const da = -off + over * (over > 0 ? 0.45 : 0.3);
        fx += d.x * da; fz += d.z * da;
        // the sideways drift is caught too
        const vl = this.comV.x * latx + this.comV.z * latz;
        fx += latx * vl * 0.3; fz += latz * vl * 0.3;
        // never behind the body in the direction of travel (that's how a walk starts from standing)
        if (va > 0) { const ahead = (fx - this.com.x) * d.x + (fz - this.com.z) * d.z, need = 0.04 * sc - ahead; if (need > 0) { fx += d.x * need; fz += d.z * need; } }
      }
      if (s.tidy) { fx = this.com.x; fz = this.com.z; }
      s.to.set(fx, 0, fz).addScaledVector(this.left, lat);
      if (s.err) s.to.add(s.err);
      // a leg only reaches so far
      _b.subVectors(s.to, stance); _b.y = 0;
      const maxStep = s.rescue ? 0.7 * sc : 0.62 * sc * (0.62 + 0.38 * this.ctl);   // (a reflex step reaches as far as it can)
      if (_b.length() > maxStep) s.to.copy(stance).addScaledVector(_b.normalize(), maxStep);
      s.to.y = env.groundAt(s.to.x, s.to.z, p[FT[i]].p.y + 0.6);
      // a foothold well below the one it's standing on: that's a drop, not a step (hop down)
      if (s.to.y < this.ground - 0.42 * sc) this.dropOff = true;
      // ...and only as far from the hip as the leg can reach at the hip's height (the hips dip a
      // little into a long step: the strut is shortened while walking or recovering)
      const hip = p[HP[i]].p, hh = hip.y - s.to.y - p[FT[i]].r;
      const reach = Math.sqrt(Math.max(0, (this.legLen[i] * 0.99) ** 2 - (hh - 0.07 * sc) ** 2));
      _b.subVectors(s.to, hip); _b.y = 0;
      if (_b.length() > reach) { const y = s.to.y; s.to.copy(hip).addScaledVector(_b.normalize(), reach); s.to.y = y; }
    }
    const e = u < 1 ? u * u * (3 - 2 * u) : 1;
    const ft = this.swingT[0];
    ft.lerpVectors(s.from, s.to, e);
    ft.y = Math.max(s.from.y, s.to.y) + p[FT[i]].r + (s.rescue ? 0.06 : 0.14 * (0.35 + 0.65 * this.ctl)) * sc * Math.sin(Math.PI * Math.min(1, u)) + (s.to.y - Math.max(s.from.y, s.to.y)) * e;
    if (u >= 1) ft.y = s.to.y + p[FT[i]].r - 0.01;
    const hip = p[HP[i]].p;
    this.swingT[1].copy(hip).add(ft).multiplyScalar(0.5).addScaledVector(this.fwd, 0.16 * sc).y += 0.04 * sc;
    // tripping over their own feet: rattled, the swinging foot drags low past the standing one and
    // catches on it. It's stuck there, the leg it was meant to save them with is tangled, and no
    // new step comes for a moment: they go over it unless the other leg happens to hold them
    const sf = p[FT[i]], of = p[FT[1 - i]];
    if (!s.tidy && !s.rescue && this.ctl < 0.8 && u > 0.12 && u < 0.85 && Math.hypot(sf.p.x - of.p.x, sf.p.z - of.p.z) < 0.2 * sc
      && sf.p.y - sf.r - env.groundAt(sf.p.x, sf.p.z, sf.p.y + 0.2) < 0.16 * sc && Math.random() < (0.8 - this.ctl) * 4 * dt * 10) {
      this.planted[i] = true; sf.o.copy(sf.p);
      this.tripT = 0.55; this.tripLeg = i; c.control = Math.max(0, (c.control ?? 1) - 0.3);
      // ...and the other foot is flung out at once to where the body will need it (a quick, low,
      // stamping step: reflex, not a plan; it may land short, and they go over anyway)
      const j = 1 - i;
      if (this.strength[j] > 0.05 && !p[FT[j]].detached) {
        this.swing = { i: j, t: 0, T: 0.2, from: p[FT[j]].p.clone(), to: new THREE.Vector3(), rescue: true, err: new THREE.Vector3((Math.random() - 0.5) * 0.12 * sc, 0, (Math.random() - 0.5) * 0.12 * sc) };
        this.lastSwing = j; this.planted[j] = false;
      } else this.swing = null;
      return;
    }
    // touchdown
    const f = p[FT[i]];
    const g = env.groundAt(f.p.x, f.p.z, f.p.y + 0.3);
    if ((u > 0.55 && f.p.y - g < f.r + 0.02) || u > 1.4) { this.swing = null; this.planted[i] = f.p.y - g < f.r + 0.05; if (this.planted[i]) f.o.copy(f.p); }
  }

  // per physics substep: forces from the legs, ankles and trunk
  substep() {
    const c = this.c, p = c.particles, sc = c.sc, tone = this.tone;
    // a planted foot is held by static friction: infinite mass to the constraint solver, so the leg
    // pushes the body around over it instead of sliding it
    for (let i = 0; i < 2; i++) {
      const f = p[FT[i]], pin = this.planted[i] && !f.detached;
      f.w = pin ? 0 : 1 / f.mass;
      if (pin) { f.o.x = f.p.x; f.o.z = f.p.z; }     // static friction: a planted foot doesn't skate
    }
    if (tone <= 0) return;
    const dbg = this.dbg || {};
    // 1. planted legs hold the hips up (push only, capped by the leg's strength)
    for (let i = 0; i < 2; i++) {
      if (!this.planted[i] || this.strength[i] <= 0 || dbg.noStrut) continue;
      const hip = p[HP[i]], ft = p[FT[i]];
      const d = _a.subVectors(hip.p, ft.p), L = d.length();
      if (L < 1e-4) continue;
      d.multiplyScalar(1 / L);
      const walkish = this.swing || this.vds > 0.25;
      // hold the hip at a height over the foot (not a leg length: a long stride would then let the
      // hips sink); a leg can't push past nearly straight
      // a hurt leg gives under the weight: the hips dip each time it takes the load (the limp)
      const Hd = this.legLen[i] * ((walkish ? 0.9 : 0.955) - 0.16 * (1 - Math.min(1, this.strength[i] / Math.max(0.05, this.tone))));
      const vy = (hip.p.y - hip.o.y - (ft.p.y - ft.o.y)) / H;
      let ay = LEG_K * (ft.p.y + Hd - hip.p.y) - LEG_D * vy;
      if (L > this.legLen[i] * 0.995 || d.y < 0.2) ay = 0;
      ay = clamp(ay, 0, LEG_CAP * this.strength[i]);
      // the horizontal part is the inverted pendulum's: along foot -> centre of mass, in proportion
      // to how far the body is out over the foot (capped: a raked-back trailing leg mustn't
      // catapult the body forward)
      const cm = this.com, hh = Math.max(0.3, cm.y - ft.p.y);
      let hx = ay * (cm.x - ft.p.x) / hh, hz = ay * (cm.z - ft.p.z) / hh;
      const hmag = Math.hypot(hx, hz), hm = 0.3 * ay;
      if (hmag > hm) { hx *= hm / hmag; hz *= hm / hmag; }
      for (const k of TRUNK) { p[k].p.x += hx * H2; p[k].p.y += ay * H2; p[k].p.z += hz * H2; }
    }
    const anyPlanted = this.planted[0] || this.planted[1];
    // 2. ankles: lean the body back over the feet / toward the wanted speed (gentle, capped)
    if (anyPlanted && !dbg.noAnkle) {
      const pv = p[PELV];
      const vx = (pv.p.x - pv.o.x) / H, vz = (pv.p.z - pv.o.z) / H;
      const standing = this.vds < 0.25;
      // along the hall and in depth have their own budgets (depth/lane is mostly fixed by foot placement)
      let ax = ANKLE_V * (this.vd.x - vx), az = ANKLE_V * (this.vd.z - vz) + (standing ? ANKLE_K * (this.support.z - this.com.z) : 0);
      if (standing) ax += ANKLE_K * (this.support.x - this.com.x);
      const cap = (standing ? ANKLE_CAP + (ANKLE_CAP_WALK - ANKLE_CAP) * clamp(this.runT / 0.5, 0, 1) : ANKLE_CAP_WALK) * Math.max(this.strength[0] * +this.planted[0], this.strength[1] * +this.planted[1]);
      const cc = cap * (0.5 + 0.5 * (this.ctl ?? 1));
      ax = clamp(ax, -cc, cc); az = clamp(az, -cc * 0.8, cc * 0.8);
      for (const k of TRUNK) { p[k].p.x += ax * H2; p[k].p.z += az * H2; }
    }
    // 3. trunk: chest upright over the hips (leaning into the walk or hunched over a wound), turned to the heading
    const nk = p[NECK], pv = p[PELV];
    const len = _b.subVectors(nk.p, pv.p).length();
    const want = _c.copy(UP).multiplyScalar(Math.cos(this.lean)).addScaledVector(this.fwd, Math.sin(this.lean)).addScaledVector(this.left, this.side).normalize().multiplyScalar(len);
    const ex = want.x - _b.x, ey = want.y - _b.y, ez = want.z - _b.z;
    const rvx = (nk.p.x - nk.o.x - (pv.p.x - pv.o.x)) / H, rvy = (nk.p.y - nk.o.y - (pv.p.y - pv.o.y)) / H, rvz = (nk.p.z - nk.o.z - (pv.p.z - pv.o.z)) / H;
    let tx = TRUNK_K * ex - TRUNK_D * rvx, ty = TRUNK_K * ey - TRUNK_D * rvy, tz = TRUNK_K * ez - TRUNK_D * rvz;
    const tm = Math.hypot(tx, ty, tz), tcap = TRUNK_CAP * (0.3 + 0.7 * tone) * (anyPlanted ? 1 : 0.4) * (0.45 + 0.55 * (this.ctl ?? 1));
    if (tm > tcap) { tx *= tcap / tm; ty *= tcap / tm; tz *= tcap / tm; }
    if (dbg.noTrunk) { tx = ty = tz = 0; }
    for (const k of [NECK, LSH, RSH, HEAD]) { p[k].p.x += tx * H2 * 0.5; p[k].p.y += ty * H2 * 0.5; p[k].p.z += tz * H2 * 0.5; }
    for (const k of [PELV, 9, 12]) { p[k].p.x -= tx * H2 * 0.5; p[k].p.y -= ty * H2 * 0.5; p[k].p.z -= tz * H2 * 0.5; }
    // yaw: turn the trunk about the vertical toward the heading (a real twist, so it can turn right round)
    if (!dbg.noYaw) {
      const sl = _d.subVectors(p[LSH].p, p[RSH].p); sl.y = 0;
      const hl2 = Math.hypot(p[9].p.x - p[12].p.x, p[9].p.z - p[12].p.z);
      const sln = sl.length();
      if (sln > 1e-3) {
        let err = Math.atan2(this.left.z, this.left.x) - Math.atan2(sl.z, sl.x);
        err = Math.atan2(Math.sin(err), Math.cos(err));
        const tx = -sl.z / sln, tz = sl.x / sln;              // the way LSH moves for a positive turn
        const svx = (p[LSH].p.x - p[LSH].o.x - (p[RSH].p.x - p[RSH].o.x)) / H, svz = (p[LSH].p.z - p[LSH].o.z - (p[RSH].p.z - p[RSH].o.z)) / H;
        const om = (svx * tx + svz * tz) / sln;
        const f = clamp(YAW_K * err * 0.25 - YAW_D * om * 0.25, -YAW_CAP, YAW_CAP) * (anyPlanted ? 1 : 0.3);
        for (const [k, sg, r] of [[LSH, 0.5, 1], [RSH, -0.5, 1], [9, 0.5, hl2 / sln], [12, -0.5, hl2 / sln]]) {
          p[k].p.x += tx * f * H2 * sg * r; p[k].p.z += tz * f * H2 * sg * r;
        }
      }
    }
    // 4. swing leg: foot and knee pulled to the step (internal: the hip takes the reaction)
    if (this.swing) {
      const i = this.swing.i;
      this.pull(p[FT[i]], p[HP[i]], this.swingT[0], 0.3 * (0.4 + 0.6 * tone), 0.35);
      this.pull(p[KN[i]], p[HP[i]], this.swingT[1], 0.1 * (0.4 + 0.6 * tone), 0.2);
    }
  }
  pull(pt, par, t, k, kd) {
    if (pt.detached || par.detached) return;
    const p = pt.p, o = pt.o, q = par.p, qo = par.o;
    const dx = (t.x - p.x) * k - ((p.x - o.x) - (q.x - qo.x)) * kd;
    const dy = (t.y - p.y) * k - ((p.y - o.y) - (q.y - qo.y)) * kd;
    const dz = (t.z - p.z) * k - ((p.z - o.z) - (q.z - qo.z)) * kd;
    const m = pt.mass + par.mass, wi = par.mass / m, wq = pt.mass / m;
    p.x += dx * wi; p.y += dy * wi; p.z += dz * wi;
    q.x -= dx * wq; q.y -= dy * wq; q.z -= dz * wq;
  }
}
