import * as THREE from 'three';
import { H, collideBodies } from './physics.js';
import { Character, P } from './body.js';
import { BloodSystem } from './blood.js';
import { buildLevel } from './level.js';
import { Gunfire, WEAPONS, PLAYER_ARSENAL, ALL_WEAPONS, pickupKey } from './weapons.js';
import { Brain } from './ai.js';
import { ICONS } from './icons.js';
import { Audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _dir = new THREE.Vector3();

class Game {
  constructor() {
    const canvas = $('c');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    this.env = buildLevel(this.scene);
    this.blood = new BloodSystem(this.scene, this.env);
    this.audio = new Audio();
    this.gunfire = new Gunfire(this);
    this.characters = [];
    this.brains = [];
    this.keys = {};
    this.mouse = new THREE.Vector2();
    this.mouseDown = false; this.firedThisPress = false;
    this.raycaster = new THREE.Raycaster();
    this.timeScale = 1; this.slowmo = 5; this.slowHeld = false;
    this.shake = 0; this.hurt = 0;
    this.acc = 0;
    this.camTarget = new THREE.Vector3();
    this.zoom = 1;
    this.messages = [];
    this.running = false; this.paused = false;
    this.mode = 'waves';
    this.wheel = null; this.mousePx = new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2);
    this.ecg = new Float32Array(160); this.ecgI = 0; this.lastBeat = 0;
    this.stats = { kills: 0, headshots: 0, severed: 0 };

    // laser sight
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.laser = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.laser.frustumCulled = false;
    this.scene.add(this.laser);
    this.aimDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
    this.scene.add(this.aimDot);

    this.bindInput();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.reset();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.blood.points.material.uniforms.scale.value = h * 0.9;
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'shift', 'e', 'b', 'g', 'f', 'tab', 'q', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!this.keys[k]) this.onKeyDown(k);
      this.keys[k] = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = false;
      if ((k === 'tab' || k === 'q') && this.wheel) this.closeWheel();
    });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseDown = false; });
    const c = $('c');
    window.addEventListener('mousemove', (e) => { this.mousePx.set(e.clientX, e.clientY); if (this.wheel) this.updateWheel(); });
    c.addEventListener('mousemove', (e) => {
      this.mouse.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    });
    c.addEventListener('mousedown', (e) => { if (e.button === 0) { this.mouseDown = true; this.firedThisPress = false; } if (e.button === 2) this.onKeyDown('e'); if (e.button === 1) { e.preventDefault(); this.onKeyDown('g'); } });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => { const n = this.inventory.length; if (n) this.switchWeapon(((this.weaponIdx < 0 ? 0 : this.weaponIdx) + (e.deltaY > 0 ? 1 : n - 1)) % n); });
    $('start').addEventListener('click', () => this.begin('waves'));
    $('sandbox').addEventListener('click', () => this.begin('sandbox'));
  }

  begin(mode) {
    this.audio.init();
    $('title').style.display = 'none';
    this.running = true;
    this.mode = mode;
    this.reset();
    this.announce(mode === 'sandbox' ? 'EXPERIMENTAL' : `WAVE ${this.wave}`);
    $('sandboxhint').style.display = mode === 'sandbox' ? 'block' : 'none';
  }

  onKeyDown(k) {
    if (!this.running) { if (k === 'enter') this.begin('waves'); return; }
    const pl = this.player;
    if (k === 'r' && (this.over || this.mode === 'sandbox')) { this.reset(); this.announce(this.mode === 'sandbox' ? 'EXPERIMENTAL' : `WAVE ${this.wave}`); return; }
    if (k === 'escape' || k === 'p') { this.paused = !this.paused; $('paused').style.display = this.paused ? 'flex' : 'none'; return; }
    if (this.mode === 'sandbox') {
      if (k === ' ') { this.spawnRandomEnemy(); return; }
    }
    if (!pl || !pl.alive) return;
    if (this.mode !== 'sandbox' && k.length === 1 && k >= '1' && k <= '9') this.switchWeapon(+k - 1);
    if ((k === 'tab' || k === 'q') && !this.wheel) this.openWheel();
    if (k === 'w') pl.jump();
    if (k === 'g') this.throwPlayerWeapon();
    if ((k === 'f' || (k === ' ' && this.mode !== 'sandbox')) && pl.state === 'active' && pl.kickTime < 0) { pl.kickTime = 0; this.kickDone = false; this.audio.play('swing', 0.5); }
    if (k === 'e') this.toggleGrab();
  }

  switchWeapon(i) {
    const pl = this.player;
    if (!pl || !pl.alive || i === this.weaponIdx || i >= this.inventory.length) return;
    this.weaponIdx = i;
    pl.setWeapon(WEAPONS[this.inventory[i]]);
    this.audio.play('switch', 1);
    this.updateWeaponHud();
  }

  // ------------------------------------------------------------ game state
  reset() {
    for (const c of this.characters) c.dispose();
    this.characters = []; this.brains = [];
    for (const l of this.loose || []) this.scene.remove(l.obj);
    this.loose = [];
    for (const pr of this.props || []) this.scene.remove(pr.mesh);
    this.props = [];
    this.inventory = [...PLAYER_ARSENAL];
    this.blood.reset();
    this.grab = null;
    this.over = false; this.overTime = 0;
    this.wave = 1; this.spawnQueue = []; this.spawnTimer = 0; this.waveClearT = 0;
    this.stats = { kills: 0, headshots: 0, severed: 0 };
    this.weaponIdx = 0;
    this.player = new Character(this, 'player', -4, 0, Math.PI / 2, WEAPONS.pistol);
    this.player.speed = 4.2;
    this.player.laneZ = 0.15;
    this.characters.push(this.player);
    this.slowmo = 5;
    $('gameover').style.display = 'none';
    if (this.mode !== 'sandbox') this.queueWave(1);
    this.updateWeaponHud();
  }

  queueWave(n) {
    const count = Math.min(14, 2 + n * 2);
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let kind = 'drone';
      if (n >= 2 && r < 0.3) kind = 'enforcer';
      if (n >= 3 && r > 0.8) kind = 'brute';
      if (n >= 2 && i === 0) kind = 'brute';
      this.spawnQueue.push(kind);
    }
    this.spawnTimer = 0.5;
  }

  spawnRandomEnemy() {
    const kinds = ['drone', 'drone', 'enforcer', 'brute'];
    const keys = ALL_WEAPONS.filter(k => k !== 'fists' || Math.random() < 0.3);
    this.spawn(kinds[Math.floor(Math.random() * kinds.length)], WEAPONS[keys[Math.floor(Math.random() * keys.length)]]);
  }

  // ---- weapon wheel: hold Tab/Q, point, release. Time nearly stops while it's open.
  wheelItems() { return this.mode === 'sandbox' ? ALL_WEAPONS : [...this.inventory, 'fists']; }
  openWheel() {
    const items = this.wheelItems();
    const n = items.length, R0 = 92, R1 = 215, C = 230, gap = 0.012;
    const pt = (r, a) => `${(C + Math.cos(a) * r).toFixed(1)} ${(C + Math.sin(a) * r).toFixed(1)}`;
    const segs = items.map((k, i) => {
      const a0 = (i - 0.5) / n * Math.PI * 2 - Math.PI / 2 + gap, a1 = (i + 0.5) / n * Math.PI * 2 - Math.PI / 2 - gap;
      const am = (a0 + a1) / 2, large = a1 - a0 > Math.PI ? 1 : 0;
      const d = `M${pt(R0, a0)} L${pt(R1, a0)} A${R1} ${R1} 0 ${large} 1 ${pt(R1, a1)} L${pt(R0, a1)} A${R0} ${R0} 0 ${large} 0 ${pt(R0, a0)}Z`;
      const ix = C + Math.cos(am) * (R0 + R1) / 2, iy = C + Math.sin(am) * (R0 + R1) / 2;
      const held = this.player.weapon === WEAPONS[k];
      return `<g class="seg${held ? ' held' : ''}" data-i="${i}"><path class="slice" d="${d}"/>` +
        `<g class="icon" transform="translate(${(ix - 43).toFixed(1)} ${(iy - 17).toFixed(1)}) scale(0.86)">${ICONS[k] || ''}</g></g>`;
    }).join('');
    $('wheel').innerHTML = `<svg width="${C * 2}" height="${C * 2}" viewBox="0 0 ${C * 2} ${C * 2}">` +
      `<circle cx="${C}" cy="${C}" r="${R1 + 8}" class="rim"/>${segs}<circle cx="${C}" cy="${C}" r="${R0 - 8}" class="hub"/></svg>` +
      `<div id="wheelname"></div><div id="wheelsub"></div>`;
    $('wheel').style.display = 'block';
    this.wheel = { items, sel: -1, cx: window.innerWidth / 2, cy: window.innerHeight / 2 };
    this.updateWheel();
  }
  updateWheel() {
    const w = this.wheel, dx = this.mousePx.x - w.cx, dy = this.mousePx.y - w.cy;
    if (Math.hypot(dx, dy) > 45) {
      let a = Math.atan2(dy, dx) + Math.PI / 2; if (a < 0) a += Math.PI * 2;
      w.sel = Math.round(a / (Math.PI * 2) * w.items.length) % w.items.length;
    }
    $('wheel').querySelectorAll('.seg').forEach((n, i) => n.classList.toggle('on', i === w.sel));
    const key = w.sel >= 0 ? w.items[w.sel] : null;
    $('wheelname').textContent = key ? WEAPONS[key].name : this.player.weapon.name;
    $('wheelsub').textContent = key ? (WEAPONS[key].melee ? (WEAPONS[key].blunt ? 'BLUNT' : 'BLADE') : WEAPONS[key].auto ? 'AUTOMATIC' : WEAPONS[key].pellets > 1 ? 'SCATTER' : 'SEMI-AUTO') : 'HOLDING';
  }
  closeWheel() {
    const w = this.wheel; this.wheel = null;
    $('wheel').style.display = 'none';
    const pl = this.player;
    if (!w || w.sel < 0 || !pl.alive) return;
    const key = w.items[w.sel];
    if (key === 'fists') { if (pl.hasGun && pl.weapon !== WEAPONS.fists) { pl.setWeapon(WEAPONS.fists); this.weaponIdx = -1; } }
    else {
      let i = this.inventory.indexOf(key);
      if (i < 0) { this.inventory.push(key); i = this.inventory.length - 1; }
      this.weaponIdx = -2; this.switchWeapon(i);
    }
    this.updateWeaponHud();
  }

  spawn(kind, wpnOverride) {
    // enemies come through the doors at either end, more often the far one
    const pl = this.player;
    const [a, b] = this.env.spawns;
    const far = Math.abs(a.x - pl.root.x) > Math.abs(b.x - pl.root.x) ? a : b, near = far === a ? b : a;
    const best = Math.random() < 0.7 ? far : near;
    const x = best.x + rand(-0.3, 0.3), z = best.z + rand(-0.2, 0.2);
    const heading = pl.root.x > x ? Math.PI / 2 : -Math.PI / 2;
    const wpn = wpnOverride || (kind === 'drone' ? (Math.random() < 0.3 ? WEAPONS.cleaver : WEAPONS.epistol) : kind === 'enforcer' ? WEAPONS.smg : WEAPONS.pipe);
    const c = new Character(this, kind, x, z, heading, wpn);
    c.speed = 2.3;
    this.characters.push(c);
    this.brains.push(new Brain(c, this));
    // limit how many corpses stay physically simulated
    const dead = this.characters.filter(o => !o.isPlayer && !o.alive);
    if (dead.length > 22) {
      const old = dead[0];
      old.dispose();
      this.characters.splice(this.characters.indexOf(old), 1);
      this.brains = this.brains.filter(b => b.c !== old);
    }
  }

  threats() {
    let n = 0;
    for (const c of this.characters) {
      if (c.isPlayer || !c.alive || !c.conscious) continue;
      const canGetUp = !c.legOut[0] && !c.legOut[1] && c.blood > 0.7 * c.bloodMax && !c.severed.size;
      if (c.standing || c.state === 'falling' || (c.state === 'down' && (c.downPlan === 'shoot' && c.hasGun || canGetUp))) n++;
    }
    return n + this.spawnQueue.length;
  }

  // ------------------------------------------------------------ knocked-off hats & glasses
  addLoose(obj, v, r) {
    this.loose.push({ obj, v, w: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(rand(6, 16)), r, rest: 0 });
    if (this.loose.length > 50) this.scene.remove(this.loose.shift().obj);
  }
  updateLoose(dt) {
    const env = this.env, q = new THREE.Quaternion(), ax = new THREE.Vector3();
    for (const l of this.loose) {
      if (l.rest > 1) continue;
      l.v.y -= 9.81 * dt;
      l.obj.position.addScaledVector(l.v, dt);
      const sp = l.w.length();
      if (sp > 1e-3) { q.setFromAxisAngle(ax.copy(l.w).multiplyScalar(1 / sp), sp * dt); l.obj.quaternion.premultiply(q); }
      const p = l.obj.position;
      if (p.y < l.r) {
        p.y = l.r;
        if (l.v.y < 0) l.v.y *= -0.3;
        l.v.x *= 0.75; l.v.z *= 0.75; l.w.multiplyScalar(0.6);
        // settle flat-ish: ease toward upright (or upside down) when slow
        if (l.v.lengthSq() < 0.3) {
          const up = ax.set(0, 1, 0).applyQuaternion(l.obj.quaternion);
          const target = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0, up.y >= 0 ? 1 : -1, 0)).multiply(l.obj.quaternion);
          l.obj.quaternion.slerp(target, Math.min(1, dt * 6));
          l.w.multiplyScalar(0.8);
          if (l.v.lengthSq() < 0.02) l.rest += dt;
        }
      }
      const lx = env.hx - l.r, lz = env.hz - l.r;
      if (Math.abs(p.x) > lx) { p.x = Math.sign(p.x) * lx; l.v.x *= -0.4; }
      if (Math.abs(p.z) > lz) { p.z = Math.sign(p.z) * lz; l.v.z *= -0.4; }
      if (env.insideBox(p.x, p.y, p.z)) { l.v.multiplyScalar(-0.3); p.addScaledVector(l.v, dt * 2); }
    }
  }

  // ------------------------------------------------------------ combat hooks
  fireWeapon(c) {
    const w = c.weapon;
    if (!w || w.melee) return;
    c.cooldown = w.cd;
    const pos = _v.set(0, 0, 0), dir = _dir.set(0, 0, 1);
    c.muzzle(pos, dir);
    if (c.isPlayer) {
      const want = _v2.subVectors(c.aimPoint, pos);
      if (want.lengthSq() > 0.04) { want.normalize(); if (want.dot(dir) > 0.6) dir.copy(want); }
    }
    this.gunfire.fire(c, pos.clone(), dir.clone(), w);
    // recoil kicks the arm and rocks the body a little
    const k = w.pellets > 1 ? 3.5 : w.auto ? 1.2 : 1.8;
    c.particles[P.RHA].addVel(-dir.x * k, 1.2 * k, -dir.z * k);
    c.particles[P.REL].addVel(-dir.x * k * 0.4, 0.4 * k, -dir.z * k * 0.4);
    if (c.isPlayer) this.shake = Math.min(0.5, this.shake + w.shake);
  }

  meleeHit(attacker, victim, dir) {
    const bone = Math.random() < 0.4 ? victim.boneByName.head : victim.boneByName.torso;
    const point = bone.a.p.clone().lerp(bone.b.p, 0.6);
    victim.applyHit({ bone, s: 0.6, point, char: victim }, _v.set(dir.x, 0.15, dir.z).normalize().clone(), attacker.weapon);
    this.audio.play('thud', 1, point);
    if (victim.isPlayer) { this.shake = 0.6; this.hurt = 1; }
  }

  doKick() {
    const pl = this.player, foot = pl.particles[P.RFT].p;
    const fwd = _v2.set(Math.sin(pl.heading), 0, Math.cos(pl.heading));
    for (const c of this.characters) {
      if (c === pl) continue;
      let near = null, nd = 0.75;
      for (const pt of c.particles) { const d = pt.p.distanceTo(foot); if (d < nd) { nd = d; near = pt; } }
      if (!near) continue;
      this.audio.play('thud', 1, foot);
      if (c.standing) {
        const bone = c.boneByName.torso;
        c.applyHit({ bone, s: 0.4, point: near.p.clone(), char: c }, _v.set(fwd.x, 0.25, fwd.z).normalize().clone(), { dmg: 6, impulse: 26, blunt: true, sever: 0, pen: 0 });
        c.fall(fwd, 'kick');
      }
      for (const pt of c.particles) { const f = Math.max(0, 1 - pt.p.distanceTo(foot) / 1.2); pt.addVel(fwd.x * 6 * f, 2 * f, fwd.z * 6 * f); }
      this.shake = Math.max(this.shake, 0.25);
    }
  }

  throwPlayerWeapon() {
    const pl = this.player;
    if (!pl.alive || this.weaponIdx < 0 || !pl.hasGun) return;
    const prop = pl.throwWeapon();
    if (!prop) return;
    this.inventory.splice(this.weaponIdx, 1);
    this.weaponIdx = -1;
    pl.setWeapon(WEAPONS.fists);
    this.audio.play('swing', 0.8);
    this.updateWeaponHud();
  }

  addProp(p) {
    this.props.push(p);
    if (this.props.length > 40) { const old = this.props.shift(); this.scene.remove(old.mesh); }
  }

  // pick up the nearest loose weapon (on the floor, stuck in a wall, or stuck in a body)
  tryPickup() {
    const pl = this.player, hand = pl.particles[P.RHA].p;
    let best = null, bd = 1.3;
    for (const pr of this.props) {
      const d = Math.min(pr.a.p.distanceTo(hand), pr.b.p.distanceTo(hand), Math.hypot(pr.a.p.x - pl.root.x, pr.a.p.z - pl.root.z) + 0.2);
      if (d < bd) { bd = d; best = pr; }
    }
    if (!best) return false;
    best.release();
    this.props.splice(this.props.indexOf(best), 1);
    this.scene.remove(best.mesh);
    const key = pickupKey(best.weapon);
    let i = this.inventory.indexOf(key);
    if (i < 0) { this.inventory.push(key); i = this.inventory.length - 1; }
    this.weaponIdx = -2; // force the switch
    this.switchWeapon(i);
    this.msg(`PICKED UP ${WEAPONS[key].name}`);
    return true;
  }

  toggleGrab() {
    const pl = this.player;
    if (this.grab) { this.grab.char.grabbedBy = null; this.grab = null; return; }
    if (this.tryPickup()) return;
    let best = null, bd = 1.4;
    const hand = pl.particles[P.LHA].p;
    for (const c of this.characters) {
      if (c === pl || c.standing) continue;
      for (const pt of c.particles) {
        const d = Math.hypot(pt.p.x - pl.root.x, pt.p.z - pl.root.z) + Math.abs(pt.p.y - hand.y) * 0.3;
        if (d < bd) { bd = d; best = { char: c, pt }; }
      }
    }
    if (best) { this.grab = { by: pl, ...best }; best.char.grabbedBy = pl; this.audio.play('impact', 0.4); }
  }

  onHit(shooter, victim, hit, res) {
    if (victim.isPlayer) { this.hurt = Math.min(1, this.hurt + 0.5); this.shake = Math.max(this.shake, 0.2); }
    if (shooter.isPlayer && hit.bone.region === 'head' && res.killed) { this.stats.headshots++; this.msg('HEADSHOT'); }
  }
  onSever(c, name) {
    if (!c.isPlayer) { this.stats.severed++; this.msg(name === 'neck' || name === 'head' ? 'DECAPITATED' : 'DISMEMBERED'); }
    this.audio.play('splat', 1, c.pelvis);
  }
  onDeath(c, cause) {
    if (c.isPlayer) {
      this.over = true; this.overTime = 0;
      $('cause').textContent = cause === 'blood loss' ? 'YOU BLED OUT' : cause === 'head' ? 'HEADSHOT' : 'YOU DIED';
      return;
    }
    this.stats.kills++;
    if (cause === 'blood loss') this.msg('BLED OUT');
    if (this.grab && this.grab.char === c && false) this.grab = null;
  }
  onFall(c, why) { if (!c.isPlayer && why === 'kick') this.msg('KICKED DOWN'); }

  msg(text) {
    this.messages.push({ text, t: 2.2 });
    if (this.messages.length > 5) this.messages.shift();
  }
  announce(text) { const el = $('announce'); el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }

  // ------------------------------------------------------------ per-frame
  playerInput(dt) {
    const pl = this.player;
    if (!pl.alive) { pl.moveIntent.set(0, 0, 0); return; }
    const k = this.keys;
    const mv = pl.moveIntent.set((k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0), 0, 0);
    if (mv.lengthSq() > 1) mv.normalize();
    pl.speed = this.grab ? 2.2 : k.s ? 2.0 : 4.2;
    pl.crouchWant = !!k.s; pl.fastFall = !!k.s;
    // aim: the cursor projected onto the player's lane plane. Guns snap to bodies under the cursor;
    // melee weapons follow the cursor itself so the hand traces the mouse.
    if (this.wheel) { pl.moveIntent.set(0, 0, 0); return; }
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const ray = this.raycaster.ray;
    const zPlane = pl.root.z;
    if (Math.abs(ray.direction.z) > 1e-4) {
      const t = (zPlane - ray.origin.z) / ray.direction.z;
      pl.aimPoint.copy(ray.origin).addScaledVector(ray.direction, t);
      pl.aimPoint.y = Math.max(0.02, pl.aimPoint.y);
    }
    if (!pl.weapon.melee) {
      let best = null;
      for (const c of this.characters) {
        if (c === pl) continue;
        const h = c.raycast(ray.origin, ray.direction, 100);
        if (h && (!best || h.t < best.t)) best = h;
      }
      if (best) pl.aimPoint.copy(best.point);
    }
    // face the cursor's side (with a little dead zone so it doesn't flicker)
    const dx = pl.aimPoint.x - pl.particles[P.NECK].p.x;
    if (dx > 0.15) pl.wantHeading = Math.PI / 2; else if (dx < -0.15) pl.wantHeading = -Math.PI / 2;
    pl.aiming = true;
    // bandage
    if (k.b && pl.standing && pl.worstWound()) {
      pl.bandaging += dt;
      if (pl.bandaging > 1.6) {
        const w = pl.worstWound();
        w.bandaged = true; w.rate = 0;
        if (w.mesh) w.mesh.material = new THREE.MeshStandardMaterial({ color: 0xe8e2d0, roughness: 0.9 });
        if (w.mesh) w.mesh.scale.multiplyScalar(1.8);
        pl.bandaging = 0.001;
        this.msg('BANDAGED');
      }
    } else pl.bandaging = 0;
    // fire
    const w = pl.weapon;
    if (this.mouseDown && !this.wheel && pl.canFire() && pl.state === 'active' && !w.melee && (w.auto || !this.firedThisPress)) {
      this.fireWeapon(pl);
      this.firedThisPress = true;
    }
    // kick impact
    if (pl.kickTime > 0.14 && !this.kickDone) { this.kickDone = true; this.doKick(); }
  }

  physics(dt) {
    this.acc += dt;
    let steps = 0;
    const chars = this.characters;
    while (this.acc >= H && steps < 5) {
      for (const c of chars) c.substep(this.env);
      for (const pr of this.props) pr.substep(this.env);
      // body vs body
      for (let i = 0; i < chars.length; i++) for (let j = i + 1; j < chars.length; j++) {
        const a = chars[i], b = chars[j];
        if (a.pelvis.distanceToSquared(b.pelvis) > 9 && !a.severed.size && !b.severed.size) continue;
        collideBodies(a.particles, b.particles);
      }
      // dragging
      if (this.grab) {
        const g = this.grab, hand = g.by.particles[P.LHA].p;
        _v.subVectors(hand, g.pt.p);
        const d = _v.length();
        if (d > 2.2 || !g.by.alive) { g.char.grabbedBy = null; this.grab = null; }
        else {
          g.pt.p.addScaledVector(_v, 0.45);
          g.by.particles[P.LHA].p.addScaledVector(_v, -0.05);
        }
      }
      this.acc -= H; steps++;
    }
    if (steps === 5) this.acc = 0;
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.running || this.paused) { this.render(real); return; }
    // slow motion
    const pl = this.player;
    const wantSlow = (this.keys.shift && this.slowmo > 0.1 && pl.alive) || (this.over && this.overTime < 2.5);
    const target = this.wheel ? 0.05 : wantSlow ? 0.28 : 1;
    this.timeScale += (target - this.timeScale) * Math.min(1, real * (this.wheel ? 14 : 8));
    if (this.keys.shift && pl.alive && this.slowmo > 0) this.slowmo = Math.max(0, this.slowmo - real);
    else this.slowmo = Math.min(5, this.slowmo + real * 0.35);
    this.audio.setRate(0.6 + 0.4 * this.timeScale);
    const dt = real * this.timeScale;

    this.playerInput(dt);
    for (const b of this.brains) b.update(dt);
    for (const c of this.characters) c.update(dt);
    // standing characters don't overlap
    for (let i = 0; i < this.characters.length; i++) for (let j = i + 1; j < this.characters.length; j++) {
      const a = this.characters[i], b = this.characters[j];
      if (!a.standing || !b.standing) continue;
      const dx = b.root.x - a.root.x, dz = b.root.z - a.root.z, d = Math.hypot(dx, dz), m = 0.55;
      if (d < m && d > 1e-5) { const f = (m - d) / d * 0.5; a.root.x -= dx * f; a.root.z -= dz * f; b.root.x += dx * f; b.root.z += dz * f; }
    }
    this.physics(dt);
    for (const c of this.characters) c.postPhysics(dt);
    this.blood.update(dt);
    this.gunfire.update(dt);
    this.updateLoose(dt);
    for (const pr of this.props) pr.update(dt);

    // waves
    if (this.mode === 'sandbox') { /* no waves in experimental mode */ }
    else if (this.spawnQueue.length) {
      this.spawnTimer -= dt;
      const alive = this.characters.filter(c => !c.isPlayer && c.alive && c.conscious).length;
      if (this.spawnTimer <= 0 && alive < 9) { this.spawn(this.spawnQueue.shift()); this.spawnTimer = rand(0.8, 1.8); }
    } else if (pl.alive && this.threats() === 0) {
      this.waveClearT += dt;
      if (this.waveClearT > 3) {
        this.wave++; this.waveClearT = 0;
        pl.blood = Math.min(pl.bloodMax, pl.blood + 1.0);
        this.queueWave(this.wave);
        this.announce(`WAVE ${this.wave}`);
        this.msg('+1.0 L TRANSFUSION');
      }
    }
    if (this.over) { this.overTime += real; if (this.overTime > 2.2) { $('gameover').style.display = 'flex'; $('final').textContent = `wave ${this.wave} · ${this.stats.kills} kills · ${this.stats.headshots} headshots · ${this.stats.severed} limbs`; } }

    // heartbeat audio when the player is losing blood
    if (pl.alive) {
      const beat = Math.floor(pl.heartPhase);
      if (beat !== this.lastBeat) { this.lastBeat = beat; const loss = 1 - pl.blood / pl.bloodMax; if (loss > 0.2) this.audio.play('heart', Math.min(1, (loss - 0.2) * 3)); }
    }
    this.audio.listener = pl.root;
    this.render(real);
  }

  render(real) {
    const pl = this.player;
    for (const c of this.characters) c.sync();
    for (const pr of this.props) pr.sync();
    for (const l of this.env.lamps) if (l.flick) l.l.intensity = l.base * (Math.random() < 0.03 ? 0.2 : 1);
    // camera: side-on, follows the player and leads toward the cursor
    const focus = pl.pelvis;
    const lead = THREE.MathUtils.clamp((pl.aimPoint.x - focus.x) * 0.25, -2.5, 2.5);
    const lim = this.env.hx - 5;
    _v2.set(THREE.MathUtils.clamp(focus.x + lead, -lim, lim), 1.35, 0);
    this.camTarget.lerp(_v2, Math.min(1, real * 5));
    const zoom = this.zoom * (this.over ? 0.75 : 1);
    this.camera.position.copy(this.camTarget).add(_v.set(0, 1.1 * zoom, 9.5 * zoom));
    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.4;
      this.shake = Math.max(0, this.shake - real * 2.5);
    }
    this.camera.lookAt(this.camTarget);
    // laser sight
    if (pl.alive && pl.hasGun && pl.state === 'active' && !pl.weapon.melee) {
      const pos = this.laser.geometry.attributes.position;
      const m = pl.muzzle(_v, _dir);
      pos.setXYZ(0, m.x, m.y, m.z); pos.setXYZ(1, pl.aimPoint.x, pl.aimPoint.y, pl.aimPoint.z); pos.needsUpdate = true;
      this.laser.visible = true; this.aimDot.visible = true; this.aimDot.position.copy(pl.aimPoint);
    } else { this.laser.visible = false; this.aimDot.visible = pl.alive; this.aimDot.position.copy(pl.aimPoint); }
    this.renderer.render(this.scene, this.camera);
    this.hud(real);
  }

  // ------------------------------------------------------------ HUD
  updateWeaponHud() {
    const rows = this.inventory.map((k, i) => `<div class="${i === this.weaponIdx ? 'sel' : ''}"><b>${i + 1}</b> ${WEAPONS[k].name}</div>`);
    if (this.weaponIdx < 0) rows.push('<div class="sel"><b>·</b> FISTS</div>');
    $('weapons').innerHTML = rows.join('');
  }

  hud(real) {
    const pl = this.player;
    if (!pl) return;
    const frac = pl.blood / pl.bloodMax;
    $('bloodbar').style.width = `${(frac * 100).toFixed(1)}%`;
    $('bloodbar').style.background = frac > 0.7 ? '#b3121e' : frac > 0.5 ? '#d8571a' : '#f0d020';
    $('bloodval').textContent = `${pl.blood.toFixed(2)} L`;
    $('hr').textContent = pl.alive ? Math.round(pl.hr) : '--';
    const rate = pl.totalBleedRate() * 1000;
    $('bleed').textContent = rate > 1 ? `BLEEDING ${rate.toFixed(0)} mL/s` : '';
    $('bleed').className = rate > 60 ? 'crit' : '';
    $('bandage').style.display = pl.bandaging > 0 ? 'block' : 'none';
    $('bandagebar').style.width = `${Math.min(100, pl.bandaging / 1.6 * 100)}%`;
    $('slowbar').style.width = `${this.slowmo / 5 * 100}%`;
    $('wave').textContent = this.mode === 'sandbox' ? 'EXPERIMENTAL' : `WAVE ${this.wave}`;
    $('kills').textContent = `${this.stats.kills} KILLS`;
    $('threats').textContent = `${this.threats()} HOSTILE`;
    $('state').textContent = pl.alive ? (pl.state === 'active' ? (this.grab ? 'DRAGGING' : '') : pl.state === 'down' || pl.state === 'falling' ? 'DOWN' : pl.state === 'getup' ? 'GETTING UP' : '') : '';
    // ECG trace
    const cv = $('ecg'), ctx = cv.getContext('2d');
    const ph = pl.heartPhase % 1;
    const qrs = pl.alive ? (ph < 0.04 ? Math.sin(ph / 0.04 * Math.PI) * 1 : ph < 0.07 ? -Math.sin((ph - 0.04) / 0.03 * Math.PI) * 0.35 : ph > 0.25 && ph < 0.4 ? Math.sin((ph - 0.25) / 0.15 * Math.PI) * 0.2 : 0) : 0;
    for (let i = 0; i < 2; i++) { this.ecg[this.ecgI] = qrs + (Math.random() - 0.5) * 0.03; this.ecgI = (this.ecgI + 1) % this.ecg.length; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = pl.alive ? (frac > 0.6 ? '#7dff9a' : '#ffcf4a') : '#ff4040'; ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i < this.ecg.length; i++) {
      const v = this.ecg[(this.ecgI + i) % this.ecg.length];
      const x = i / this.ecg.length * cv.width, y = cv.height * 0.6 - v * cv.height * 0.5;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    // damage vignette and blood-loss desaturation
    this.hurt = Math.max(0, this.hurt - real * 1.5);
    const loss = 1 - frac;
    $('vignette').style.opacity = Math.min(1, this.hurt * 0.8 + Math.max(0, loss - 0.2) * 1.4);
    $('c').style.filter = loss > 0.25 ? `saturate(${Math.max(0.15, 1 - (loss - 0.25) * 2.4)}) brightness(${Math.max(0.55, 1 - (loss - 0.25) * 0.9)})` : 'none';
    // messages
    for (const m of this.messages) m.t -= real;
    this.messages = this.messages.filter(m => m.t > 0);
    $('msgs').innerHTML = this.messages.map(m => `<div style="opacity:${Math.min(1, m.t)}">${m.text}</div>`).join('');
  }
}

window.game = new Game();
