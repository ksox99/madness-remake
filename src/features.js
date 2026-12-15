// Set pieces for the random maps: stairs, escalators, lifts, and the things that kill you
// (a ceiling crusher and a floor saw). Each is built from ordinary collision boxes, plus a
// `step(dt, game)` that runs inside the fixed physics step.
import * as THREE from 'three';

const HEAD = 0;
const _v = new THREE.Vector3(), _d = new THREE.Vector3();

// a weapon-like hit description for traps (applyHit reads these fields)
const CRUSH = { name: 'CRUSHER', dmg: 5000, impulse: 1, sever: 1, blunt: true, blast: true };
const SPIKE = { name: 'SPIKES', dmg: 70, impulse: 1, sever: 0, pen: 1, melee: true };
const SAW = { name: 'SAW BLADE', dmg: 55, impulse: 5, sever: 0.7, pen: 1, melee: true };

// Move a box (and its mesh) up or down by dy, carrying whatever rests on top of it.
function liftBox(b, dy, game) {
  const top0 = b.max.y;
  b.min.y += dy; b.max.y += dy; if (b.mesh) b.mesh.position.y += dy;
  for (const c of game.characters) {
    if (c.removed) continue;
    const over = c.root.x > b.min.x - 0.12 && c.root.x < b.max.x + 0.12;
    if (over && !c.airborne && !c.rappel && Math.abs(c.rootY - top0) < 0.15) c.rootY += dy;
    for (const pt of c.particles) {
      if (pt.detached || pt.p.x < b.min.x - pt.r || pt.p.x > b.max.x + pt.r) continue;
      if (Math.abs(pt.p.y - pt.r - top0) < 0.07) { pt.p.y += dy; pt.o.y += dy; }
    }
  }
  for (const pr of game.props) for (const pt of pr.parts || []) {
    if (pt.p.x < b.min.x || pt.p.x > b.max.x) continue;
    if (Math.abs(pt.p.y - pt.r - top0) < 0.07) { pt.p.y += dy; pt.o.y += dy; }
  }
}

// is any body part in the slab under this box (between y0 and its bottom)?
function anyoneUnder(b, y0, game) {
  for (const c of game.characters) {
    if (c.removed) continue;
    for (const pt of c.particles) if (!pt.detached && pt.p.x > b.min.x - pt.r && pt.p.x < b.max.x + pt.r && pt.p.y + pt.r > y0 && pt.p.y - pt.r < b.min.y + 0.02) return true;
  }
  return false;
}

// ------------------------------------------------------------------ stairs and escalators
// A flight from the floor at x0 climbing in direction dir (±1) to height yTop. Returns the x where
// it ends. conv ≠ 0 makes it an escalator: its treads carry you along at that speed (m/s, +x).
export function stairs(ctx, x0, dir, yTop, conv = 0) {
  const { add, group, D, hz } = ctx;
  const n = Math.max(4, Math.round(yTop / 0.26)), rise = yTop / n, run = 0.34;
  let mat = ctx.mats.block, tex = null;
  if (conv) {
    // ribbed steel treads whose grooves scroll the way the steps go
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8;
    const g = cv.getContext('2d'); g.fillStyle = '#5a5f66'; g.fillRect(0, 0, 64, 8);
    g.fillStyle = '#2c2f33'; for (let i = 0; i < 64; i += 8) g.fillRect(i, 0, 3, 8);
    tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, D * 6);
    tex.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.7 });
  }
  const steps = [];
  for (let i = 1; i <= n; i++) {
    const xa = x0 + dir * (i - 1) * run, cx = xa + dir * run / 2;
    const b = add(cx, 0, run + 0.002, rise * i, D, mat, 0, { full: true, conv: conv || undefined, stair: true });
    steps.push(b);
    // a yellow nosing strip on the front of each tread
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.05), ctx.mats.trim);
    nose.position.set(xa + (dir > 0 ? 0.025 : -0.025), rise * i - 0.008, hz - 0.03); group.add(nose);
  }
  const x1 = x0 + dir * n * run;
  // a sloped handrail along the back wall
  const len = Math.hypot(x1 - x0, yTop), ang = Math.atan2(yTop, x1 - x0);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(len, conv ? 0.06 : 0.04, 0.06), conv ? ctx.mats.rubber : ctx.mats.post);
  rail.position.set((x0 + x1) / 2, yTop / 2 + 0.95, -hz + 0.2); rail.rotation.z = ang; group.add(rail);
  if (conv) {
    const glass = new THREE.Mesh(new THREE.BoxGeometry(len, 0.85, 0.02), ctx.mats.glass);
    glass.position.set((x0 + x1) / 2, yTop / 2 + 0.5, -hz + 0.2); glass.rotation.z = ang; group.add(glass);
  }
  if (tex) ctx.features.push({ step(dt) { tex.offset.x -= conv * dt / (run / 2) * 0.5; } });
  return x1;
}

// ------------------------------------------------------------------ lift
// A platform w wide at x that rides between the floor and yTop, waiting a few seconds at each end.
// It won't come down on top of anyone.
export function lift(ctx, x, w, yTop) {
  const { add, group, D, hz, height } = ctx;
  const T = 0.2;
  const b = add(x + w / 2, 0, w, T, D, ctx.mats.lift, 0, { full: true, mover: true });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.04), ctx.mats.trim); stripe.position.set(0, T / 2 - 0.03, D / 2 - 0.01); b.mesh.add(stripe);
  // guide rails at the back, and the cable up to the head gear
  for (const rx of [x + 0.08, x + w - 0.08]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, yTop + 1.6, 0.08), ctx.mats.post); r.position.set(rx, (yTop + 1.6) / 2, -hz + 0.1); group.add(r);
  }
  const head = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.3, 0.5), ctx.mats.post); head.position.set(x + w / 2, yTop + 1.75, -hz + 0.3); group.add(head);
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1, 0.03), ctx.mats.post); group.add(cable);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x40ff60 }));
  lamp.position.set(x + w / 2, yTop + 1.55, -hz + 0.58); group.add(lamp);
  const top = yTop - T;
  const s = { y: 0, dir: 1, wait: 2.5 };
  const place = () => { cable.position.set(x + w / 2, (b.max.y + yTop + 1.6) / 2, -hz + 0.3); cable.scale.y = Math.max(0.01, yTop + 1.6 - b.max.y); };
  place();
  ctx.features.push({
    step(dt, game) {
      if (s.wait > 0) { s.wait -= dt; lamp.material.color.setHex(0x40ff60); return; }
      lamp.material.color.setHex(0xffb020);
      if (s.dir < 0 && anyoneUnder(b, b.min.y - 1.9, game)) return;   // somebody's underneath: hold
      const speed = 1.4, dy = Math.max(-s.y, Math.min(top - s.y, s.dir * speed * dt));
      s.y += dy; liftBox(b, dy, game); place();
      if ((s.dir > 0 && s.y >= top - 1e-4) || (s.dir < 0 && s.y <= 1e-4)) {
        s.dir = -s.dir; s.wait = 2.5 + Math.random() * 1.5;
        game.audio.play('beep', 0.4, _v.set(x + w / 2, s.y, 0));
      }
    },
  });
  return b;
}

// ------------------------------------------------------------------ crusher
// A steel block on a piston. It hangs up near the ceiling, flashes, then slams to the floor and
// flattens whatever is under it.
export function crusher(ctx, x, w) {
  const { add, group, D, hz, height } = ctx;
  const hi = 3.3, H = 1.1;
  const b = add(x + w / 2, 0, w, H, D - 0.1, ctx.mats.crusher, hi, { full: true, crusher: true });
  for (let i = 0; i < 4; i++) {   // hazard chevrons on its face
    const st = new THREE.Mesh(new THREE.BoxGeometry(w / 8, H * 0.9, 0.02), ctx.mats.trim);
    st.position.set(-w / 2 + w / 8 + i * w / 4, 0, (D - 0.1) / 2 + 0.005); st.rotation.z = 0.5; b.mesh.add(st);
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 12), ctx.mats.rod); group.add(rod);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x401010 }));
  lamp.position.set(0, H / 2 + 0.1, (D - 0.1) / 2 - 0.05); b.mesh.add(lamp);
  const place = () => { rod.position.set(x + w / 2, (b.max.y + height) / 2, 0); rod.scale.y = Math.max(0.01, height - b.max.y); };
  place();
  const s = { phase: 'up', t: 1 + Math.random() * 3, id: 0 };
  ctx.features.push({
    step(dt, game) {
      s.t -= dt;
      const y = b.min.y;
      if (s.phase === 'up') { lamp.material.color.setHex(0x401010); if (s.t <= 0) { s.phase = 'warn'; s.t = 0.8; } }
      else if (s.phase === 'warn') {
        const on = Math.floor(s.t * 8) % 2 === 0;
        lamp.material.color.setHex(on ? 0xff2020 : 0x401010);
        if (on && !s.beeped) { s.beeped = true; game.audio.play('beep', 0.6, _v.set(x + w / 2, y, 0)); } else if (!on) s.beeped = false;
        if (s.t <= 0) { s.phase = 'down'; s.v = 0; s.id++; }
      } else if (s.phase === 'down') {
        s.v = Math.min(16, s.v + 60 * dt);
        const dy = -Math.min(y, s.v * dt);
        liftBox(b, dy, game);
        this.squash(game);
        if (b.min.y <= 1e-4) {
          s.phase = 'hold'; s.t = 1.1;
          game.audio.play('slam', 1, _v.set(x + w / 2, 0, 0));
          const pl = game.player; if (pl && Math.abs(pl.root.x - x - w / 2) < 14) game.shake = Math.min(0.8, game.shake + 0.45 * (1 - Math.abs(pl.root.x - x - w / 2) / 14));
          game.fx?.dust?.(_v.set(x + w / 2, 0.05, 0), w);
        }
      } else if (s.phase === 'hold') { if (s.t <= 0) s.phase = 'rise'; }
      else if (s.phase === 'rise') {
        const dy = Math.min(hi - y, 1.3 * dt);
        liftBox(b, dy, game);
        if (b.min.y >= hi - 1e-4) { s.phase = 'up'; s.t = 2.2 + Math.random() * 2.5; }
      }
      place();
    },
    // anything caught under the falling block is pushed down with it, and once it's too low to
    // fit a body, crushed
    squash(game) {
      const bottom = b.min.y;
      for (const c of game.characters) {
        if (c.removed) continue;
        let caught = false;
        for (const pt of c.particles) {
          if (pt.detached || pt.p.x < b.min.x - pt.r * 0.5 || pt.p.x > b.max.x + pt.r * 0.5 || pt.p.y - pt.r > bottom + 0.02) continue;
          const ny = Math.max(pt.r * 0.6, bottom - pt.r);
          if (pt.p.y > ny) { pt.p.y = ny; pt.o.y = Math.max(pt.o.y, ny); caught = true; }
          // squeezed out the sides once it's flat
          if (bottom < pt.r * 2) { const side = pt.p.x < (b.min.x + b.max.x) / 2 ? -1 : 1; pt.o.x -= side * 0.03; }
        }
        if (caught && bottom < 0.9 && c._crushed !== s.id) {
          c._crushed = s.id;
          const torso = c.boneByName.torso;
          _d.set(0, -1, 0);
          c.applyHit({ bone: torso, s: 0.5, point: torso.a.p.clone().lerp(torso.b.p, 0.5), char: c }, _d, CRUSH, 1);
          if (c.alive) c.kill?.('blast');
          const head = c.boneByName.head;
          if (!head.a.detached && head.a.p.x > b.min.x && head.a.p.x < b.max.x) c.applyHit({ bone: head, s: 0, point: head.a.p.clone(), char: c }, _d, CRUSH, 1);
          for (const sx of [-1, 1]) game.blood.spray(_v.set(sx < 0 ? b.min.x : b.max.x, 0.12, c.root.z), _d.set(sx, 0.35, 0).normalize(), 90, 5.5, 0.5, 0.03);
          game.audio.play('gib', 1, c.pelvis);
        }
      }
    },
  });
  return b;
}

// ------------------------------------------------------------------ floor saw
// A spinning blade that runs back and forth along a slot in the floor between x0 and x1.
export function floorSaw(ctx, x0, x1) {
  const { group, hz } = ctx;
  const R = 0.5, cy = 0.12;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 2 * R, 0.012, 0.12), ctx.mats.slot);
  slot.position.set((x0 + x1) / 2, 0.006, 0); group.add(slot);
  const saw = new THREE.Group(); group.add(saw);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.86, 0.025, 32), ctx.mats.blade); disc.rotation.x = Math.PI / 2; saw.add(disc);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), ctx.mats.post); hub.rotation.x = Math.PI / 2; saw.add(hub);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.02), ctx.mats.blade);
    t.position.set(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, 0); t.rotation.z = a + 0.5; saw.add(t);
  }
  // a stain down the blade so the spin reads
  const mark = new THREE.Mesh(new THREE.BoxGeometry(R * 0.8, 0.04, 0.03), ctx.mats.slot); mark.position.set(R * 0.4, 0, 0); saw.add(mark);
  const s = { x: x0 + Math.random() * (x1 - x0), dir: 1, spin: 0, cool: new Map() };
  saw.position.set(s.x, cy, 0);
  ctx.features.push({
    step(dt, game) {
      s.x += s.dir * 2.2 * dt;
      if (s.x > x1) { s.x = x1; s.dir = -1; } else if (s.x < x0) { s.x = x0; s.dir = 1; }
      s.spin -= 40 * dt * (s.dir > 0 ? 1 : -1);
      saw.position.x = s.x; saw.rotation.z = s.spin;
      for (const [c, t] of s.cool) if (t - dt <= 0) s.cool.delete(c); else s.cool.set(c, t - dt);
      for (const c of game.characters) {
        if (c.removed || s.cool.has(c) || Math.abs(c.pelvis.x - s.x) > 2.5) continue;
        let best = null, bd = R * R;
        for (const bone of c.bones) {
          for (const pt of bone.a === bone.b ? [bone.a] : [bone.a, bone.b]) {
            if (pt.detached) continue;
            const dx = pt.p.x - s.x, dy = pt.p.y - cy, d2 = dx * dx + dy * dy;
            if (dy > -0.05 && d2 < bd) { bd = d2; best = { bone, pt }; }
          }
        }
        if (!best) continue;
        s.cool.set(c, 0.18);
        const pt = best.pt.p, dx = pt.x - s.x;
        // the blade's edge moves up on its leading side: it bites and flings the part up and on
        _d.set(s.dir * 0.6 + Math.sign(dx) * 0.4, 0.9, 0).normalize();
        c.applyHit({ bone: best.bone, s: best.pt === best.bone.a ? 0 : 1, point: pt.clone(), char: c }, _d, SAW, 1);
        best.pt.addVel(_d.x * 4, 3.5, 0);
        game.blood.spray(pt, _d, 40, 4.5, 0.6, 0.022);
        game.audio.play('slash', 1, pt); game.audio.play('grind', 0.8, pt);
      }
    },
  });
}

// ------------------------------------------------------------------ pits
// A hole in the floor from x0 to x1, `depth` deep, with concrete sides.
function hole(ctx, x0, x1, depth) {
  const { add, group, D, hz } = ctx;
  ctx.holes.push({ x0, x1, bottom: -depth });
  add(x0 - 0.3, 0, 0.6, depth, D, ctx.mats.block, -depth, { full: true, pitWall: true });
  add(x1 + 0.3, 0, 0.6, depth, D, ctx.mats.block, -depth, { full: true, pitWall: true });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.1, D), ctx.mats.slot); bed.position.set((x0 + x1) / 2, -depth - 0.05, 0); group.add(bed);
  // the back of the shaft, and hazard paint round the rim
  const back = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, depth, 0.1), ctx.mats.slot); back.position.set((x0 + x1) / 2, -depth / 2, -hz - 0.05); group.add(back);
  for (const ex of [x0, x1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, D), ctx.mats.trim); t.position.set(ex + (ex === x0 ? -0.04 : 0.04), 0.006, 0); group.add(t); }
}

// Bottomless (as far as anyone can tell): fall in and you're gone.
export function pit(ctx, x0, x1) {
  hole(ctx, x0, x1, 14);
  ctx.features.push({
    step(dt, game) {
      for (const c of game.characters) {
        if (c.removed || !c.alive || c.pelvis.x < x0 - 0.5 || c.pelvis.x > x1 + 0.5) continue;
        if (c.pelvis.y < -3) { c.kill('fall'); game.audio.play('thud', 0.3, c.pelvis); }
      }
    },
  });
}

// ------------------------------------------------------------------ spike pit
// A pit in the floor with a bed of steel spikes in it. Fall in and you're run through and pinned
// there; walking about down in it chews up your legs.
export function spikePit(ctx, x0, x1) {
  const { group, hz, D } = ctx;
  const depth = 2.1;
  hole(ctx, x0, x1, depth);
  const base = -depth, tip = base + 0.55;
  const spikeGeo = new THREE.ConeGeometry(0.05, tip, 6);
  for (let x = x0 + 0.12; x < x1 - 0.05; x += 0.22) {
    for (const z of [-hz + 0.5, -0.9, -0.3, 0.3, 0.9, hz - 0.5]) {
      const m = new THREE.Mesh(spikeGeo, ctx.mats.spike);
      m.position.set(x + (Math.random() - 0.5) * 0.06, base + 0.275, z + (Math.random() - 0.5) * 0.1);
      m.rotation.z = (Math.random() - 0.5) * 0.15; m.castShadow = true; group.add(m);
    }
  }
  const pins = [];   // {pt, x, y, z, t}
  const cool = new Map();
  ctx.features.push({
    step(dt, game) {
      for (const [c, t] of cool) if (t - dt <= 0) cool.delete(c); else cool.set(c, t - dt);
      // pinned parts stay on their spike
      for (let i = pins.length - 1; i >= 0; i--) {
        const q = pins[i];
        if (q.pt.detached || (q.t -= dt) <= 0) { pins.splice(i, 1); continue; }
        q.pt.p.x += (q.x - q.pt.p.x) * 0.5; q.pt.p.y += (q.y - q.pt.p.y) * 0.5;
        q.pt.o.x = q.pt.p.x; q.pt.o.y = Math.min(q.pt.o.y, q.pt.p.y + 0.002);
      }
      for (const c of game.characters) {
        if (c.removed || c.pelvis.x < x0 - 1.5 || c.pelvis.x > x1 + 1.5) continue;
        for (const bone of c.bones) {
          const pt = bone.kind === 'head' ? bone.a : bone.b;
          if (pt.detached || pt.p.x < x0 || pt.p.x > x1 || pt.p.y - pt.r > tip) continue;
          const vy = (pt.p.y - pt.o.y) / (1 / 120);
          const falling = vy < -3.5 || (c.airborne && c.vy < -4);
          if (!falling && cool.has(c)) continue;
          if (pins.some(q => q.pt === pt)) continue;
          cool.set(c, falling ? 0.05 : 0.6);
          _d.set(0, 1, 0);   // the spike comes up through it
          // (the player, with a far bigger health pool, gets run through but usually lives)
          c.applyHit({ bone, s: bone.a === bone.b ? 0 : 1, point: pt.p.clone(), char: c }, _d, SPIKE, (falling ? Math.min(3, -vy / 5) : 0.4) * (c.isPlayer ? 0.35 : 1));
          game.blood.spray(_v.set(pt.p.x, tip, pt.p.z), _d, falling ? 45 : 12, 3.2, 0.5, 0.022);
          if (falling) {
            pins.push({ pt, x: pt.p.x, y: base + Math.max(pt.r, 0.55 * (0.35 + Math.random() * 0.4)), t: c.isPlayer ? 1.2 : 30 });
            game.audio.play('stab', 1, pt.p); game.audio.play('bone', 0.6, pt.p);
          } else game.audio.play('stab', 0.5, pt.p);
        }
      }
    },
  });
}
