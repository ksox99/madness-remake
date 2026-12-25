// Fire, smoke, explosions, rockets, grenades, flamethrower streams, taser tethers, railgun beams
// and porcelain shards. Everything moves in the screen plane at the depth it was fired from and
// hits anyone it crosses, whatever lane depth they stand at.
import * as THREE from 'three';
import { P } from './body.js';

const rand = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _d = new THREE.Vector3();

// soft round sprite, shared
function softTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// A pool of camera-facing soft points with per-point colour, size and alpha.
class PointPool {
  constructor(scene, N, additive, tex) {
    this.N = N; this.items = [];
    this.pos = new Float32Array(N * 3); this.col = new Float32Array(N * 4); this.size = new Float32Array(N);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('rgba', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 800 }, nearCut: { value: 1 } },
      vertexShader: `attribute vec4 rgba; attribute float psize; uniform float scale; uniform float nearCut; varying vec4 vC;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vC = rgba; gl_PointSize = clamp(psize*scale*projectionMatrix[1][1]*0.384/ max(-mv.z, nearCut), 0.0, 160.0); gl_Position = projectionMatrix*mv; if (mv.z > -nearCut) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a*t.a); }`,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;   // (after the craters, glass and decals, so dust in front of a pit isn't painted over by it)
    scene.add(this.points);
  }
  add(o) { if (this.items.length >= this.N) this.items.shift(); this.items.push(o); return o; }
  upload(fn) {
    let n = 0;
    for (const it of this.items) {
      if (!Number.isFinite(it.p.x + it.p.y + it.p.z)) continue;   // never draw a broken particle
      const [r, g, b, a, s] = fn(it);
      this.pos[n * 3] = it.p.x; this.pos[n * 3 + 1] = it.p.y; this.pos[n * 3 + 2] = it.p.z;
      this.col[n * 4] = r; this.col[n * 4 + 1] = g; this.col[n * 4 + 2] = b; this.col[n * 4 + 3] = a; this.size[n] = s;
      n++;
    }
    const geo = this.points.geometry;
    geo.setDrawRange(0, n);
    geo.attributes.position.needsUpdate = true; geo.attributes.rgba.needsUpdate = true; geo.attributes.psize.needsUpdate = true;
  }
}

// flame colour over a particle's life: white-yellow core → orange → dull red
function flameCol(f) {
  if (f < 0.25) return [1, 0.95 - f, 0.6 - f * 2];
  if (f < 0.6) return [1, 0.75 - (f - 0.25) * 1.3, 0.1];
  return [0.8 - (f - 0.6), 0.25, 0.05];
}

export class Effects {
  constructor(game) {
    this.game = game;
    const scene = game.scene, tex = softTex();
    this.fire = new PointPool(scene, 900, true, tex);
    this.smoke = new PointPool(scene, 500, false, tex);
    // (a cigarette's smoke, drawn in the viewmodel's pass with the cigarette: right at your face)
    this.cig = new PointPool(scene, 240, false, tex); this.cig.points.layers.set(1); this.cig.mat.uniforms.nearCut.value = 0.03;
    this.flames = [];       // damaging flamethrower particles (also drawn through `fire`)
    this.puddles = [];      // burning fuel where the stream landed
    this.projectiles = [];
    this.beams = [];
    this.tethers = [];
    this.lights = [];
    for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffa040, 0, 16, 1.6); scene.add(l); this.lights.push({ l, t: 0, T: 1, I: 0 }); }
    this.lightIdx = 0;
    this.rocketGeo = new THREE.CylinderGeometry(0.03, 0.045, 0.32, 10); this.rocketGeo.rotateX(Math.PI / 2);
    this.grenadeGeo = new THREE.SphereGeometry(0.045, 10, 8); this.grenadeGeo.scale(1, 1, 1.5);
    this.projMat = new THREE.MeshStandardMaterial({ color: 0x4c5638, roughness: 0.5, metalness: 0.4 });
    this.beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true); this.beamGeo.rotateX(Math.PI / 2); this.beamGeo.translate(0, 0, 0.5);
    this.shardMat = new THREE.MeshStandardMaterial({ color: 0xeeede6, roughness: 0.2, metalness: 0.02, flatShading: true });
  }

  reset() {
    for (const p of this.projectiles) this.game.scene.remove(p.mesh);
    for (const b of this.beams) this.game.scene.remove(b.mesh);
    for (const t of this.tethers) this.game.scene.remove(t.line);
    this.projectiles = []; this.beams = []; this.tethers = []; this.flames = []; this.puddles = [];
    this.fire.items = []; this.smoke.items = []; this.cig.items = [];
  }
  resize(h) { this.fire.mat.uniforms.scale.value = h * 0.9; this.smoke.mat.uniforms.scale.value = h * 0.9; this.cig.mat.uniforms.scale.value = h * 0.9; }
  // (iv: the speed it had from you, walking or driving, which the air takes off it at kd per second: it
  // keeps up at first, then falls behind)
  cigPuff(p, v, life, size, col, alpha, iv = null, kd = 1.5) { const c = [(col >> 16 & 255) / 255, (col >> 8 & 255) / 255, (col & 255) / 255]; return this.cig.add({ p: p.clone(), v: v.clone(), t: 0, T: life, s: size, rgb: c, a: alpha, iv: iv ? iv.clone() : null, kd }); }

  light(pos, I, T, color = 0xffa040) {
    const L = this.lights[this.lightIdx++ % this.lights.length];
    L.l.position.copy(pos); L.l.color.setHex(color); L.I = I; L.T = T; L.t = T; L.l.intensity = I;
  }

  // ---------------------------------------------------------------- particles
  flameAt(p, v, life = 0.5, size = 0.22) { return this.fire.add({ p: p.clone(), v: v.clone(), t: 0, T: life, s: size }); }
  smokeAt(p, v, life = 1.6, size = 0.4, dark = 0.18) { return this.smoke.add({ p: p.clone(), v: v.clone(), t: 0, T: life, s: size, c: dark }); }
  // dust off a wall or the ground: tinted, heavier than smoke (it hangs, then settles), thrown hard
  // and stopped quickly by the air
  dustAt(p, v, life, size, col, alpha = 0.55, lit = 0.26) {
    // (unlit points: dimmed to the place's light, or they'd glow in a dark room)
    const env = this.game.env, L = env?.outdoor ? 1 : env?.theme === 'backrooms' ? 0.6 : lit;
    const c = typeof col === 'number' ? [(col >> 16 & 255) / 255 * L, (col >> 8 & 255) / 255 * L, (col & 255) / 255 * L] : col.map(v => v * L);
    return this.smoke.add({ p: p.clone(), v: v.clone(), t: 0, T: life, s: size, c: 0.5, rgb: c, dust: true, a: alpha });
  }

  // ---------------------------------------------------------------- shooting
  fireRocket(owner, pos, dir) {
    const mesh = new THREE.Mesh(this.rocketGeo, this.projMat);
    mesh.position.copy(pos); this.game.scene.add(mesh);
    this.projectiles.push({ kind: 'rocket', owner, p: pos.clone(), v: dir.clone().multiplyScalar(18), t: 0, mesh });
    this.light(pos, 6, 0.12);
    for (let i = 0; i < 8; i++) this.smokeAt(pos, _v.copy(dir).multiplyScalar(-rand(1, 3)).add(_v2.set(rand(-0.5, 0.5), rand(-0.3, 0.5), 0)), 1.2, 0.3, 0.35);
  }
  // (launched at 10.6 m/s: twice the reach of the old 7.5, since a lob's range goes with speed squared)
  fireGrenade(owner, pos, dir) {
    const mesh = new THREE.Mesh(this.grenadeGeo, this.projMat);
    mesh.position.copy(pos); this.game.scene.add(mesh);
    this.projectiles.push({ kind: 'grenade', owner, p: pos.clone(), v: dir.clone().multiplyScalar(10.6).add(_v.set(0, 1.4, 0)), t: 0, mesh });
    for (let i = 0; i < 4; i++) this.smokeAt(pos, _v.copy(dir).multiplyScalar(rand(0.3, 1)), 0.8, 0.2, 0.4);
  }
  // the flamethrower squirts a rod of fuel that lights a hand's width past the nozzle: the
  // droplets fly ballistically (it arcs and droops like a hose), burn as they go, and whatever
  // lands keeps burning as a puddle
  spitFlame(owner, pos, dir, shooterVel) {
    const arena = this.game.env.arena;
    for (let i = 0; i < 3; i++) {
      const sp = rand(15.5, 17);
      let v;
      if (arena) {
        v = new THREE.Vector3(dir.x + rand(-0.025, 0.025), dir.y + rand(-0.025, 0.025), dir.z + rand(-0.025, 0.025)).normalize().multiplyScalar(sp);
        if (shooterVel) { v.x += shooterVel.x * 0.5; v.z += shooterVel.z * 0.5; }
      } else {
        const a = Math.atan2(dir.y, dir.x) + rand(-0.025, 0.025);
        v = new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp, rand(-0.15, 0.15));
        if (shooterVel) v.x += shooterVel.x * 0.5;
      }
      const f = this.flameAt(_v.copy(pos).addScaledVector(dir, rand(0, 0.12)), v, rand(1.0, 1.25), 0.07);
      f.dmg = true; f.fuel = true; f.owner = owner; f.hit = new Set();
      this.flames.push(f);
    }
    if (this.flames.length > 600) this.flames.splice(0, this.flames.length - 600);
    this.light(pos, 3, 0.08, 0xff8030);
  }

  // fuel landing somewhere: a splash of flame, and a puddle that keeps burning
  fuelSplash(p, v, owner, amount) {
    for (let i = 0; i < 2; i++) this.flameAt(p, _v.set(v.x * 0.08 + rand(-0.6, 0.6), rand(0.4, 1.4), rand(-0.3, 0.3)), rand(0.25, 0.45), rand(0.15, 0.25));
    const g = this.game.env.groundAt(p.x, p.z, p.y + 0.05);
    if (p.y - g > 0.25) return;   // hit a wall or a body mid-air: it just flares
    const arena = this.game.env.arena;
    let pd = this.puddles.find(q => Math.abs(q.x - p.x) < q.r + 0.15 && Math.abs(q.y - g) < 0.1 && (!arena || Math.abs(q.z - p.z) < q.r + 0.15));
    if (pd) { pd.fuel = Math.min(6, pd.fuel + amount * 0.25); pd.r = Math.min(0.9, pd.r + 0.012 * amount); pd.t = Math.min(pd.t, 0.5); pd.x += (p.x - pd.x) * 0.05; }
    else {
      if (this.puddles.length > 50) this.puddles.shift();
      pd = { x: p.x, y: g, z: arena ? p.z : rand(-0.4, 0.4), r: 0.22, fuel: 1, t: 0, owner };
      this.puddles.push(pd);
      if (g < 0.05) this.game.blood.scorch?.(_v.set(p.x, 0.01, pd.z), 0.35);
    }
  }
  updatePuddles(dt) {
    const game = this.game;
    for (const pd of this.puddles) {
      pd.t += dt; pd.fuel -= dt * 0.35;
      const k = Math.min(1, pd.fuel);
      // flames dancing over the puddle
      const n = dt * 26 * (0.4 + pd.r) * k;
      for (let i = 0; i < n || Math.random() < n - i; i++) this.flameAt(_v2.set(pd.x + rand(-pd.r, pd.r), pd.y + 0.04, pd.z + rand(-0.3, 0.3)), _v.set(rand(-0.2, 0.2), rand(0.6, 1.6), 0), rand(0.3, 0.6), rand(0.14, 0.26) * (0.6 + k * 0.5));
      if (Math.random() < dt * 3 * k) this.smokeAt(_v2.set(pd.x, pd.y + 0.6, pd.z), _v.set(rand(-0.2, 0.2), 0.9, 0), 2, 0.5, 0.16);
      // anyone standing in it catches
      for (const c of game.characters) {
        if (c.removed) continue;
        for (const fi of [P.LFT, P.RFT, P.PELV, P.HEAD]) {
          const q = c.particles[fi].p;
          if (Math.abs(q.x - pd.x) < pd.r && q.y - pd.y < 0.35 && q.y - pd.y > -0.1 && (!game.env.arena || Math.abs(q.z - pd.z) < pd.r + 0.1)) {
            c.ignite(c === game.player ? 0.6 * dt : 1.2 * dt);
            c.burnDamage((pd.owner?.isPlayer ? 1.2 : 0.6) * dt * 10);
            break;
          }
        }
      }
    }
    this.puddles = this.puddles.filter(pd => pd.fuel > 0);
  }

  // railgun: an instant beam through every body and every obstacle, out to the end of the hall
  rail(owner, origin, dir, wpn) {
    const game = this.game, env = game.env;
    let L = 120;
    if (dir.x > 1e-4) L = Math.min(L, (env.hx - origin.x) / dir.x); else if (dir.x < -1e-4) L = Math.min(L, (-env.hx - origin.x) / dir.x);
    if (dir.y < -1e-4) L = Math.min(L, -origin.y / dir.y); else if (dir.y > 1e-4) L = Math.min(L, (env.height - origin.y) / dir.y);
    if (env.arena && env.hz) { if (dir.z > 1e-4) L = Math.min(L, (env.hz - origin.z) / dir.z); else if (dir.z < -1e-4) L = Math.min(L, (-env.hz - origin.z) / dir.z); }
    const hits = [];
    for (const c of game.characters) {
      if (c === owner || c.removed) continue;
      const h = c.raycast(origin, dir, L, !env.arena);
      if (h) hits.push(h);
    }
    hits.sort((a, b) => a.t - b.t);
    for (const h of hits) {
      const res = h.char.applyHit(h, dir, wpn, owner.isPlayer ? 1 : 0.5);
      game.onHit?.(owner, h.char, h, res);
      // the slug tears through: a second hit on the next bone along gives it a chance to cut clean
      if (!res.severed && Math.random() < 0.5) { const h2 = h.char.raycast(_v.copy(h.point).addScaledVector(dir, 0.08), dir, 0.6, !env.arena); if (h2) h2.char.applyHit(h2, dir, wpn, 0.5); }
      h.char.bloodOut.src = h.char; h.char.bloodOut.jet(h.point, dir, 9, 0.25, 0.036, 0.12);
      h.char.bloodOut.spray(h.point, dir, 22, 9, 0.3, 0.026);
    }
    const end = origin.clone().addScaledVector(dir, L);
    { const eh = env.raycast(origin, dir, L + 0.05); if (eh && eh.normal) { const hp = _v.copy(origin).addScaledVector(dir, eh.t);
      // (the ground under a sidewalk: the hole goes on the sidewalk's top, 13 cm up, where you can see it)
      if (eh.normal.y > 0.7 && env.surfLift && env.groundAt && Math.abs(hp.y - env.groundAt(hp.x, hp.z, hp.y + 0.5)) < 0.06) hp.y += env.surfLift(hp.x, hp.z);
      game.blood.bulletHole(eh, hp); } else if (!env.arena) game.blood.bulletHole({ kind: dir.y < -1e-4 && Math.abs(end.y) < 0.02 ? 'floor' : 'wall', wall: dir.x > 0 ? 3 : 2 }, end); }
    game.gunfire.spark(end, _v.copy(dir).negate(), 14, 1.5);
    // beam visual: bright core + wide glow, fading
    for (const [r, col, op] of [[0.012, 0xe8fbff, 1], [0.05, 0x38d8ff, 0.5], [0.12, 0x1a7cff, 0.18]]) {
      const mesh = new THREE.Mesh(this.beamGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
      mesh.position.copy(origin); mesh.scale.set(r, r, L);
      mesh.lookAt(_v.copy(origin).add(dir));
      game.scene.add(mesh);
      this.beams.push({ mesh, t: 0.45, T: 0.45, op, r });
    }
    for (let s = 0; s < L; s += 0.6) this.smokeAt(_v.copy(origin).addScaledVector(dir, s), _v2.set(rand(-0.1, 0.1), rand(0, 0.3), 0), rand(0.8, 1.4), 0.12, 0.6);
    this.light(origin, 10, 0.2, 0x60d8ff);
  }

  // taser: darts on wires; whoever they hit locks up and convulses
  taser(owner, origin, dir, wpn) {
    const game = this.game;
    const envHit = game.env.raycast(origin, dir, wpn.range);
    const maxT = envHit ? envHit.t : wpn.range;
    const hit = game.gunfire.hitChar(origin, dir, maxT, new Set([owner]));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
    line.frustumCulled = false; game.scene.add(line);
    if (hit) {
      hit.char.applyHit(hit, dir, wpn, 1);
      hit.char.tase(owner.isPlayer ? 3.2 : 2.2, dir);
      game.audio.play('zap', 1, hit.point);
      if (owner.isPlayer) game.msg?.('TASED');
      this.tethers.push({ owner, victim: hit.char, bone: hit.bone, s: hit.s ?? 0.5, line, t: owner.isPlayer ? 3.2 : 2.2, end: hit.point.clone() });
    } else {
      this.tethers.push({ owner, victim: null, line, t: 0.35, end: origin.clone().addScaledVector(dir, maxT) });
    }
  }

  // porcelain shards from a breaking urinal: real little pieces that tumble and settle
  shards(pos, dir, n = 9) {
    const game = this.game;
    for (let i = 0; i < n; i++) {
      const s = rand(0.025, 0.06);
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(s, 0), this.shardMat);
      m.scale.set(rand(0.6, 1.6), rand(0.4, 1), rand(0.6, 1.4));
      m.position.copy(pos).add(_v.set(rand(-0.1, 0.1), rand(-0.1, 0.1), rand(-0.05, 0.05)));
      m.castShadow = true;
      game.scene.add(m);
      const v = new THREE.Vector3(dir.x * rand(1, 4) + rand(-2, 2), rand(1, 4), rand(-0.8, 0.8));
      game.addLoose(m, v, s * 0.5);
    }
    // ceramic dust
    for (let i = 0; i < 10; i++) this.smokeAt(pos, _v.set(rand(-1, 1), rand(0, 1), rand(-0.2, 0.2)), rand(0.5, 1), 0.18, 0.85);
  }

  // ---------------------------------------------------------------- explosions
  explode(pos, power = 1, owner = null) {
    const game = this.game, R = 3.4 * Math.sqrt(power);
    // side-on the blast fills the lane (depth counts for little); in the round it's a sphere
    const zk = game.env.arena ? 1 : 0.35, zd = game.env.arena ? 1 : 0.3;
    game.fixtures?.blast(pos, R); game.damage?.blast(pos, R);
    game.audio.play('explode', 1, pos);
    this.light(pos, 40 * power, 0.35);
    // fireball + smoke + sparks
    for (let i = 0; i < 46 * power; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(1.5, 7) * Math.sqrt(power);
      this.flameAt(pos, game.env.arena ? _v.set(Math.cos(a) * sp, Math.abs(Math.sin(a)) * sp * 0.8 + 1, rand(-1, 1) * sp) : _v.set(Math.cos(a) * sp, Math.abs(Math.sin(a)) * sp * 0.8 + 1, rand(-0.6, 0.6)), rand(0.3, 0.7), rand(0.3, 0.6) * Math.sqrt(power));
    }
    for (let i = 0; i < 26 * power; i++) this.smokeAt(pos, _v.set(rand(-2.5, 2.5), rand(0.5, 3), rand(-0.5, 0.5)), rand(1.8, 3.2), rand(0.5, 0.9) * Math.sqrt(power), rand(0.08, 0.2));
    game.gunfire.spark(pos, _v.set(0, 1, 0), 30, 2);
    game.blood.scorch(pos, 0.7 * R * 0.5);
    if (game.deform?.on && game.deform.onGround(pos.x, pos.y - 0.8, pos.z, 1.4)) game.deform.dent(pos.x, pos.z, 1.1 * Math.sqrt(power), 0.11, 0.25);   // (a crater in soft ground)
    // camera shake by distance to the player
    if (game.player) game.shake = Math.max(game.shake, Math.min(1.2, 1.4 * power / (1 + game.player.pelvis.distanceTo(pos) * 0.35)));
    // bodies: blast damage on the bones nearest the centre, a radial shove on everything, gibs up close
    const limbs = ['lForearm', 'rForearm', 'lShin', 'rShin', 'lUpperArm', 'rUpperArm', 'lThigh', 'rThigh'];
    for (const c of game.characters) {
      if (c.removed) continue;
      // in-plane distance (depth counts for little: the blast fills the lane)
      const dist = (pt) => Math.hypot(pt.x - pos.x, pt.y - pos.y, (pt.z - pos.z) * zk);
      const dc = dist(c.chest);
      if (dc > R + 1) continue;
      const f = Math.max(0, 1 - dc / R);
      c.disturb?.(1.5);
      for (const pt of c.particles) {
        const d = Math.max(0.15, dist(pt.p)), k = Math.max(0, 1 - d / (R * 1.1));
        if (k <= 0) continue;
        _d.subVectors(pt.p, pos); _d.z *= zd; _d.normalize();
        const s = 16 * k * power / Math.sqrt(pt.mass);
        pt.addVel(_d.x * s, _d.y * s + 5 * k * power, _d.z * s * zd);
      }
      if (f <= 0) continue;
      const bones = [...c.bones].filter(b => !b.a.detached || !b.b.detached)
        .map(b => ({ b, d: dist(_v.copy(b.a.p).lerp(b.b.p, 0.5)) })).sort((x, y) => x.d - y.d).slice(0, 3);
      const dmg = 120 * Math.pow(f, 1.3) * power;
      for (const { b } of bones) {
        const pt = _v2.copy(b.a.p).lerp(b.b.p, 0.5);
        const dir = _d.subVectors(pt, pos); dir.z *= zd; dir.normalize();
        const res = c.applyHit({ bone: b, s: 0.5, point: pt.clone(), char: c }, dir.clone(), { name: 'BLAST', dmg: dmg / 2, impulse: 0, sever: 0, pen: 0, blunt: false, blast: true }, 1);
        if (owner) game.onHit?.(owner, c, { bone: b, point: pt }, res);
      }
      // gibbing: limbs nearest the blast tear off, more of them the closer it was
      if (f > 0.45 && (!c.isPlayer || !c.alive)) {   // (the player's health pool takes it; only a blast that kills tears you up)
        const near = limbs.map(n => c.boneByName[n]).filter(Boolean).filter(b => !c.severed.has(b.name))
          .map(b => ({ b, d: dist(_v.copy(b.a.p).lerp(b.b.p, 0.5)) })).sort((x, y) => x.d - y.d);
        for (const { b, d } of near) {
          if (Math.random() < (1 - d / R) * 1.1 * power) c.severBone(b, _d.subVectors(b.b.p, pos).normalize().clone());
        }
        if (f > 0.72 && Math.random() < 0.55 * power && c.boneByName.neck && !c.severed.has('neck')) c.severBone(c.boneByName.neck, _v.set(rand(-1, 1), 1, 0).normalize());
        if (c.alive && f > 0.6) c.kill('blast');
      }
      if (f > 0.25) c.ignite(f * 0.8);
      if (c.alive && c.standing && f > 0.15) c.fall(_d.subVectors(c.pelvis, pos).normalize(), 'blast');
    }
    // loose things fly
    for (const pr of game.props) {
      for (const pt of pr.parts) { const d = Math.max(0.3, pt.p.distanceTo(pos)); if (d < R) { _d.subVectors(pt.p, pos).normalize(); pt.addVel(_d.x * 12 * (1 - d / R), _d.y * 12 * (1 - d / R) + 4, game.env.arena ? _d.z * 12 * (1 - d / R) : 0); } }
      if (pr.stuck && pr.stuck.kind === 'env' && pr.a.p.distanceTo(pos) < R * 0.6) pr.stuck = null;
    }
    for (const l of game.loose) {
      const d = Math.max(0.3, l.obj.position.distanceTo(pos));
      if (d < R) { _d.subVectors(l.obj.position, pos).normalize(); l.v.addScaledVector(_d, 10 * (1 - d / R)); l.v.y += 3; l.rest = 0; }
    }
    // machines: shoved, damaged, crumpled on the side facing it
    for (const v of game.vehicles || []) {
      const d = v.pos.distanceTo(pos);
      if (d > R * 1.4) continue;
      const k = Math.max(0, 1 - d / (R * 1.4));
      _d.subVectors(v.pos, pos); if (_d.lengthSq() < 1e-4) _d.set(0, 1, 0); _d.normalize();
      v.impulse(_v.copy(_d).multiplyScalar(2600 * k * power).addScaledVector(_v2.set(0, 1, 0), 1600 * k * power), _v2.copy(v.pos).addScaledVector(_d, -0.3));
      v.hurt(130 * k * k * power);
      v.dent(_v.copy(v.pos).addScaledVector(_d, -0.6), _d, 0.14 * k * power, 0.7);
    }
    // chain reaction on grenades and rockets in the radius
    for (const pj of this.projectiles) if (!pj.dead && pj.p.distanceTo(pos) < R * 0.5) pj.fuse = 0.05;
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const game = this.game, env = game.env;
    // projectiles
    for (const pj of this.projectiles) {
      if (pj.dead) continue;
      pj.t += dt;
      if (pj.fuse !== undefined) { pj.fuse -= dt; if (pj.fuse <= 0) { this.detonate(pj); continue; } }
      if (pj.kind === 'rocket') {
        pj.v.multiplyScalar(1 + dt * 0.6); if (pj.v.length() > 40) pj.v.setLength(40);
        if (Math.random() < 0.9) this.smokeAt(pj.p, _v.set(rand(-0.3, 0.3), rand(0, 0.4), rand(-0.1, 0.1)), rand(1, 1.8), 0.22, 0.5);
        this.flameAt(pj.p, _v.copy(pj.v).multiplyScalar(-0.08), 0.12, 0.16);
      } else {
        pj.v.y -= 9.81 * dt;
        if (Math.random() < 0.4) this.smokeAt(pj.p, _v.set(0, 0.2, 0), 0.6, 0.1, 0.5);
      }
      const step = pj.v.length() * dt;
      _d.copy(pj.v).normalize();
      // the world
      const eh = env.raycast(pj.p, _d, step + 0.05);
      // bodies, in the projectile's own plane
      let hitC = null;
      for (const c of game.characters) {
        if (c.removed || (c === pj.owner && pj.t < 0.25)) continue;
        const h = c.raycast(pj.p, _d, step + 0.08, !env.arena);
        if (h && (!hitC || h.t < hitC.t)) hitC = h;
      }
      if (hitC && (!eh || hitC.t < eh.t)) { pj.p.addScaledVector(_d, hitC.t); this.detonate(pj, hitC); continue; }
      if (eh) { pj.p.addScaledVector(_d, Math.max(0, eh.t - 0.05)); this.detonate(pj); continue; }
      pj.p.addScaledVector(pj.v, dt);
      if (pj.t > 6 || Math.abs(pj.p.x) > env.hx + 1 || (env.arena && env.hz && Math.abs(pj.p.z) > env.hz + 1)) { this.detonate(pj); continue; }
      pj.mesh.position.copy(pj.p);
      pj.mesh.lookAt(_v.copy(pj.p).add(pj.v));
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);

    // flamethrower particles: they burn whoever they touch, then cling and gutter out
    for (const f of this.flames) {
      if (f.t > f.T * 0.8 || f.stopped) continue;
      for (const c of game.characters) {
        if (c.removed || f.hit.has(c) || (c === f.owner && f.t < 0.3)) continue;
        if (Math.abs(c.pelvis.x - f.p.x) > 1.4) continue;
        const ar = env.arena;
        if (ar && Math.abs(c.pelvis.z - f.p.z) > 1.4) continue;
        for (const b of c.bones) {
          const r = (b.kind === 'torso' ? 0.18 : b.r) + 0.12;
          // distance from the flame to the bone: in the xy plane side-on, in full depth in the round
          const ax = b.a.p.x, ay = b.a.p.y, az = ar ? b.a.p.z : 0, bx = b.b.p.x - ax, by = b.b.p.y - ay, bz = ar ? b.b.p.z - az : 0;
          const fz = ar ? f.p.z : 0;
          const L2 = bx * bx + by * by + bz * bz || 1e-6;
          const t = Math.max(0, Math.min(1, ((f.p.x - ax) * bx + (f.p.y - ay) * by + (fz - az) * bz) / L2));
          const dx = f.p.x - (ax + bx * t), dy = f.p.y - (ay + by * t), dz = fz - (az + bz * t);
          if (dx * dx + dy * dy + dz * dz < r * r) {
            f.hit.add(c);
            c.ignite(c === game.player ? 0.035 : 0.06);
            c.burnDamage(f.owner?.isPlayer ? 1.6 : 0.8);
            if (c.alive && c.state === 'active') { c.particles[P.NECK].addVel(f.v.x * 0.04, 0, 0); }
            f.v.multiplyScalar(0.4); f.stopped = true;
            if (f.fuel) { this.fuelSplash(f.p, f.v, f.owner, 0.5); f.t = f.T; }   // splashes over them
            break;
          }
        }
        if (f.stopped) break;
      }
    }
    this.flames = this.flames.filter(f => f.t < f.T);

    // fire & smoke particle motion
    for (const it of this.fire.items) {
      if (it.fuel) {
        // burning fuel: a heavy liquid, it falls, and splashes on whatever it reaches
        it.t += dt;
        it.v.y -= 9.81 * dt; it.v.multiplyScalar(Math.exp(-dt * 0.25));
        it.p.addScaledVector(it.v, dt);
        const g = env.groundAt(it.p.x, it.p.z, it.p.y + 0.3);
        const box = it.p.y <= g + 0.02 ? null : env.insideBox(it.p.x, it.p.y, it.p.z);
        const wall = Math.abs(it.p.x) > env.hx - 0.05;
        if (it.p.y <= g + 0.02 || box || wall) {
          if (wall) it.p.x = Math.sign(it.p.x) * (env.hx - 0.06);
          if (box) it.p.x -= Math.sign(it.v.x) * 0.06;
          this.fuelSplash(it.p, it.v, it.owner, 1);
          it.t = it.T;
        }
        // the burning rod sheds flame as it goes: billowing, rising, fading behind it
        if (it.t > 0.04 && Math.random() < dt * 30) this.flameAt(it.p, _v.set(it.v.x * 0.12 + rand(-0.3, 0.3), rand(0.3, 0.9), rand(-0.2, 0.2)), rand(0.2, 0.4), rand(0.18, 0.34) * Math.min(1, 0.4 + it.t * 2));
        continue;
      }
      it.t += dt;
      it.v.multiplyScalar(Math.exp(-dt * (it.dmg ? 2.2 : 3)));
      it.v.y += (it.dmg ? 2.5 : 3.5) * dt;
      it.p.addScaledVector(it.v, dt);
      const fl = env.floorAt(it.p.x, it.p.z) + 0.03;
      if (it.p.y < fl) { it.p.y = fl; it.v.y = Math.abs(it.v.y) * 0.2; it.v.x *= 0.6; }
      if (Math.abs(it.p.x) > env.hx - 0.05) { it.p.x = Math.sign(it.p.x) * (env.hx - 0.05); it.v.x *= -0.2; }
      if (it.dmg && it.t > it.T * 0.6 && Math.random() < dt * 6) this.smokeAt(it.p, _v.set(rand(-0.2, 0.2), 0.6, 0), 1.2, 0.3, 0.25);
    }
    this.fire.items = this.fire.items.filter(it => it.t < it.T);
    this.updatePuddles(dt);
    for (const it of this.smoke.items) {
      it.t += dt;
      if (it.dust) { it.v.multiplyScalar(Math.exp(-dt * 4.5)); it.v.y -= 0.12 * dt; }
      else { it.v.multiplyScalar(Math.exp(-dt * 1.6)); it.v.y += 0.6 * dt; }
      it.p.addScaledVector(it.v, dt);
      if (it.p.y > env.height - 0.2) { it.p.y = env.height - 0.2; it.v.y = 0; }
    }
    this.smoke.items = this.smoke.items.filter(it => it.t < it.T);
    this.fire.upload((it) => {
      const f = it.t / it.T;
      if (it.fuel) {
        // the first few centimetres are raw fuel (thin, amber); then it's lit and swells as it burns
        if (it.t < 0.035) return [0.55, 0.42, 0.18, 0.55, 0.05];
        const [r, g, b] = flameCol(0.1 + f * 0.5);
        return [r, g, b, 0.95 - f * 0.35, 0.16 + Math.min(1, it.t * 2.2) * 0.5];
      }
      const [r, g, b] = flameCol(f); return [r, g, b, (1 - f) * 0.9, it.s * (0.6 + f * 1.8)];
    });
    for (const it of this.cig.items) { it.t += dt; it.v.multiplyScalar(Math.exp(-dt * 1.2)); it.v.y += 0.08 * dt; it.v.x += (Math.random() - 0.5) * dt * 0.08; it.v.z += (Math.random() - 0.5) * dt * 0.08; it.p.addScaledVector(it.v, dt); if (it.iv) { it.p.addScaledVector(it.iv, dt); it.iv.multiplyScalar(Math.exp(-dt * it.kd)); } }
    this.cig.items = this.cig.items.filter(it => it.t < it.T);
    this.cig.upload((it) => { const f = it.t / it.T; return [it.rgb[0], it.rgb[1], it.rgb[2], Math.min(1, f * 8) * (1 - f) * (1 - f) * it.a, it.s * (0.35 + Math.sqrt(f) * 2.4)]; });
    this.smoke.upload((it) => {
      const f = it.t / it.T;
      if (it.rgb) return [it.rgb[0], it.rgb[1], it.rgb[2], Math.min(1, f * 10) * (1 - f) * (1 - f) * it.a, it.s * (0.4 + Math.sqrt(f) * 2.2)];   // (dust: puffs out fast, then thins)
      const c = it.c; return [c, c, c * 1.05, Math.min(1, f * 6) * (1 - f) * 0.5, it.s * (0.6 + f * 1.6)];
    });

    // beams fade
    for (const b of this.beams) {
      b.t -= dt;
      const f = Math.max(0, b.t / b.T);
      b.mesh.material.opacity = b.op * f;
      b.mesh.scale.x = b.mesh.scale.y = b.r * (0.5 + f * 0.5);
      if (b.t <= 0) { game.scene.remove(b.mesh); b.mesh.material.dispose(); }
    }
    this.beams = this.beams.filter(b => b.t > 0);

    // taser wires: a jittering line from the gun to the darts, current flowing while it holds
    for (const t of this.tethers) {
      t.t -= dt;
      const pos = t.line.geometry.attributes.position;
      const from = t.owner.removed || !t.owner.hasGun ? t.end : t.owner.muzzle(_v, _d);
      if (t.victim && !t.victim.removed) t.end.copy(t.bone.a.p).lerp(t.bone.b.p, t.s);
      if (t.victim && (t.victim.removed || from.distanceTo(t.end) > 8)) t.t = Math.min(t.t, 0);
      for (let i = 0; i < 16; i++) {
        const s = i / 15;
        _v2.copy(from).lerp(t.end, s);
        const sag = Math.sin(s * Math.PI) * 0.12, j = t.victim ? 0.03 : 0;
        pos.setXYZ(i, _v2.x + rand(-j, j), _v2.y - sag + rand(-j, j), _v2.z);
      }
      pos.needsUpdate = true;
      t.line.material.opacity = t.victim ? 0.5 + Math.random() * 0.5 : 0.6;
      if (t.victim && Math.random() < dt * 10) game.gunfire.spark(t.end, _v.set(0, 1, 0), 1, 0.4);
      if (t.t <= 0) game.scene.remove(t.line);
    }
    this.tethers = this.tethers.filter(t => t.t > 0);

    for (const L of this.lights) if (L.t > 0) { L.t -= dt; L.l.intensity = L.t > 0 ? L.I * (L.t / L.T) * (0.8 + Math.random() * 0.4) : 0; }
  }

  detonate(pj, hit) {
    if (pj.dead) return;
    pj.dead = true;
    this.game.scene.remove(pj.mesh);
    this.explode(pj.p.clone(), pj.kind === 'rocket' ? 1.15 : 0.8, pj.owner);
  }
}
