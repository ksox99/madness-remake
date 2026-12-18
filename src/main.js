import { Music } from './music.js';
import * as THREE from 'three';
import { H, collideBodies } from './physics.js';
import { Character, P, Prop } from './body.js';
import { BloodSystem } from './blood.js';
import { generateArena, disposeLevel, THEMES, THEME_NAMES } from './level.js';
import { FACTIONS, factionsFor } from './factions.js';
import { BUILD } from './version.js';
import { Gunfire, WEAPONS, pickupKey, weaponTag, enemyLoadout, pickupLoadout, makeWeaponMesh } from './weapons.js';
import { Effects } from './effects.js';
import { ArenaBrain } from './ai.js';
const _fr = new THREE.Vector3(), _ff = new THREE.Vector3(), _fd = new THREE.Vector3(), _fp = new THREE.Vector3(), _fu = new THREE.Vector3();
const _rv1 = new THREE.Vector3(), _rv2 = new THREE.Vector3(), _rm = new THREE.Matrix4();
import { Audio } from './audio.js';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const LAMP_POOL = 4;   // real lights kept for the hall's lamps (see poolLamps)
const MEDKIT_HEAL = 0.45, MEDKIT_DROP = 0.15;   // a medkit gives back 45% of your health; 15% of kills drop one
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _dir = new THREE.Vector3();
const _qf = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _ar = new THREE.Vector3(), _au = new THREE.Vector3(), _ad = new THREE.Vector3();
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
// first person (arena): free aim the way Insurgency does it. The mouse moves the gun first, inside
// a deadzone; only when the gun reaches the deadzone's edge does it drag the view round with it.
// edge aim (for when the mouse can't be locked): the cursor's place in the window swings the gun this far
// either way, and past EDGE_Z (of the half-width) the view turns, faster the deeper in
const EDGE_X = 0.42, EDGE_Y = 0.26, EDGE_Z = 0.8, EDGE_YAW = 3.4, EDGE_PITCH = 1.9;
const FP_SENS = 0.0021, FP_DZ_X = 0.08, FP_DZ_Y = 0.05, FP_FOV = 74, FP_FOV_ADS = 52;
const ARENA_ARSENAL = ['pistol', 'shotgun', 'm16'];
const CENSOR_MAX = 24;   // most bodies (and severed pieces) the censor will cover at once
const _v3c = new THREE.Vector3();
// first-person crosshair colours (the pause menu cycles through them)
const XHAIR_COLORS = [['BLACK', '#000000'], ['WHITE', '#ffffff'], ['RED', '#ff2d2d'], ['GREEN', '#3cff3c'], ['CYAN', '#2ee8ff'], ['YELLOW', '#ffe23a'], ['MAGENTA', '#ff3cf0'], ['ORANGE', '#ff8a1e']];

function countLights(scene) { let n = 0; scene.traverse(o => { if (o.isPointLight) n++; }); return n; }

function gpuName(gl) {
  const d = gl.getExtension('WEBGL_debug_renderer_info');
  return String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 80);
}

class Game {
  constructor() {
    const canvas = $('c');
    // No multisampling on the screen buffer: on some machines (another GPU-heavy app open) the browser
    // can't allocate an antialiased screen buffer at full size and silently hands back a smaller one
    // (the picture came out tiny, or only its bottom-left showed). draw() also always fits the
    // picture to whatever buffer we actually got.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    this.env = generateArena(this.scene, 1); this.poolLamps(this.env); this.cheapenLevel(this.env);
    this.blood = new BloodSystem(this.scene, this.env);
    this.audio = new Audio();
    this.music = new Music(this.audio);
    // display toggles (remembered): crosshair, shake, shadows, censor...
    // defaults (until changed in the menu): a white hollow crosshair at half size, an 8 px dot, and a
    // field of view to suit the screen: 65° on an ultrawide, 80° on anything narrower (16:9 and so on)
    const ultra = (screen.width || innerWidth) / (screen.height || innerHeight) > 2.1;
    this.view = Object.assign({ laser: true, reticle: true, shake: true, shadows: true, quality: 1, dot: 8, xcolor: 1, xsize: 0.5, xdyn: true, xhollow: true, censor: false, manualBolt: false, fov: ultra ? 65 : 80, vmfov: 75 }, JSON.parse(localStorage.getItem('bleedout.view') || '{}'));
    for (const key of ['reticle', 'shake', 'shadows']) $('view' + key).addEventListener('click', () => this.toggleView(key));
    $('dotsize').value = this.view.dot;
    $('buildid').textContent = `BUILD ${BUILD}`;
    $('rscale').value = Math.round((this.view.quality ?? 1) * 100);
    $('rscale').addEventListener('input', (e) => { this.view.quality = +e.target.value / 100; localStorage.setItem('bleedout.view', JSON.stringify(this.view)); this.resize(); this.renderView(); });
    $('dotsize').addEventListener('input', (e) => { this.view.dot = +e.target.value; localStorage.setItem('bleedout.view', JSON.stringify(this.view)); this.renderView(); });
    const saveView = () => { localStorage.setItem('bleedout.view', JSON.stringify(this.view)); this._xkey = null; this.renderView(); };
    $('xcolor').addEventListener('click', () => { this.view.xcolor = (this.view.xcolor + 1) % XHAIR_COLORS.length; saveView(); });
    $('xdyn').addEventListener('click', () => { this.view.xdyn = !this.view.xdyn; saveView(); });
    $('xfill').addEventListener('click', () => { this.view.xhollow = !this.view.xhollow; saveView(); });
    $('xsize').value = Math.round(this.view.xsize * 100);
    $('xsize').addEventListener('input', (e) => { this.view.xsize = +e.target.value / 100; saveView(); });
    $('censor').addEventListener('click', () => { this.view.censor = !this.view.censor; saveView(); });
    $('manualbolt').addEventListener('click', () => { this.view.manualBolt = !this.view.manualBolt; saveView(); });
    // the map (title screen only): a picture of each, or random; then the side, where the map has them
    for (const m of ['random', ...THEMES]) {
      const el = document.createElement('div'); el.className = 'mapt'; el.dataset.map = m;
      el.innerHTML = `<img src="assets/maps/${m}.jpg" alt=""><span>${m === 'random' ? 'RANDOM' : THEME_NAMES[m]}</span>`;
      el.addEventListener('click', () => { this.view.map = m; this.view.team = 0; saveView(); });
      $('maps').appendChild(el);
    }
    $('fovcam').value = this.view.fov; $('fovvm').value = this.view.vmfov;
    $('fovcam').addEventListener('input', (e) => { this.view.fov = +e.target.value; saveView(); });
    $('fovvm').addEventListener('input', (e) => { this.view.vmfov = +e.target.value; saveView(); });
    this.renderView();
    this.gunfire = new Gunfire(this);
    this.fx = new Effects(this);
    this.characters = [];
    this.brains = [];
    this.keys = {};
    this.mouse = new THREE.Vector2();
    this.mouseDown = false; this.firedThisPress = false;
    this.raycaster = new THREE.Raycaster();
    this.timeScale = 1; this.slowmo = 5; this.slowHeld = false;
    this.shake = 0; this.hurt = 0; this.medkits = [];
    this.camPunch = new THREE.Vector2(); this.camPunchV = new THREE.Vector2();   // recoil jolt (a stiff spring)
    this.acc = 0;
    this.messages = [];
    this.running = false; this.paused = false;
    this.mode = 'arena';
    this.mousePx = new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2);
    this.ecg = new Float32Array(160); this.ecgI = 0; this.lastBeat = 0;
    this.stats = { kills: 0, headshots: 0, severed: 0 };
    this.fp = true;      // (always: first person is the game)
    this.look = { yaw: 0, pitch: 0, aimYaw: 0, aimPitch: 0 }; this.lookDX = 0; this.lookDY = 0; this.ads = 0;
    this.fpEye = new THREE.Vector3(); this.fpEyeY = null;

    // laser sight
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.laser = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.laser.frustumCulled = false;
    this.scene.add(this.laser);
    this.aimDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
    this.scene.add(this.aimDot);

    this.bindInput();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => { this.resize(); this.renderView(); });
    // the GPU can drop the WebGL context (alt-tabbing, a driver hiccup): pause, then rebuild the
    // drawing buffer when it comes back instead of leaving a grey or frozen screen
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; if (this.running && !this.paused) this.setPaused(true); });
    canvas.addEventListener('webglcontextrestored', () => { this.contextLost = false; this.resize(); });
    this.resize();
    this.reset();
    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    // render resolution: device pixels, but at most ~4K worth (an ultrawide at 150% scaling is far more)
    let pr = Math.min(2, window.devicePixelRatio) * (this.view?.quality ?? 1);
    pr = Math.min(pr, Math.sqrt(8.3e6 / (w * h)));
    // the browser silently clamps a drawing buffer that's too big for the GPU, and three.js would
    // then draw at the requested size into the smaller buffer: only the bottom-left corner shows.
    // Stay inside what the GPU says it can do...
    const gl = this.renderer.getContext(), cv = this.renderer.domElement;
    if (!gl.isContextLost()) {
      const vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS), rb = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), tx = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (vp && rb && tx) pr = Math.min(pr, Math.min(rb, tx, vp[0]) / w, Math.min(rb, tx, vp[1]) / h);
    }
    const size = `${w}x${h}@${window.devicePixelRatio}`;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.renderPR = pr;
    this._size = size;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // point sprites are sized in drawing-buffer pixels, so scale them with the render resolution
    this.blood.points.material.uniforms.scale.value = h * pr * 0.9;
    this.fx.resize(h * pr); this._bw = 0;
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'shift', 'e', 'g', 'f', 'tab', 'q', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!this.keys[k]) this.onKeyDown(k);
      this.keys[k] = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = false;
    });
    window.addEventListener('blur', () => { this.keys = {}; this.mouseDown = false; this.focusHeld = false; });
    const c = $('c');
    document.addEventListener('mouseleave', () => { this.mouseIn = false; });
    window.addEventListener('mousemove', (e) => {
      this.mouseIn = true;
      const locked = document.pointerLockElement === c;
      const mv = this.mv || (this.mv = { n: 0, l: 0, r: 0, u: 0, d: 0, free: 0 });
      mv.n++; if (!locked) mv.free++;
      if (e.movementX < 0) mv.l -= e.movementX; else mv.r += e.movementX;
      if (e.movementY < 0) mv.u -= e.movementY; else mv.d += e.movementY;
      if (this.skipMove > 0) { this.skipMove--; if (locked) return; }   // (the jump of a re-centred pointer)
      if (locked) { this.lookDX += e.movementX; this.lookDY += e.movementY; }
      else this.mousePx.set(e.clientX, e.clientY);
      this.mouse.set(this.mousePx.x / window.innerWidth * 2 - 1, -(this.mousePx.y / window.innerHeight) * 2 + 1);
    });
    // the mouse is captured while playing (it can't wander onto another screen); losing it (Esc) pauses
    document.addEventListener('pointerlockchange', () => {
      const on = document.pointerLockElement === c;
      window.bleedoutWindow?.lockState?.(on);
      if (on) {
        if (this.relocking) { this.relocking = false; clearTimeout(this.relockTimer); this.skipMove = 2; }
        else this.logEvent(`mouse locked (${this.lockKind || '?'})`);
        return;
      }
      if (this.relocking) return;   // the desktop shell is putting the pointer back in the middle
      this.logEvent('mouse released');
      this.lockLostAt = performance.now();
      if (this.running && !this.paused && !this.over) this.setPaused(true);
    });
    document.addEventListener('pointerlockerror', () => this.logEvent('mouse lock refused'));
    // the desktop shell's watchdog: the hidden pointer has crept to the edge of the screen (where the
    // mouse stops reporting motion that way): let go of the lock, then take it again, which re-centres it
    window.__bleedoutUnlock = (x, y) => {
      if (document.pointerLockElement !== c || this.paused || !this.running) return false;
      this.relocks = (this.relocks || 0) + 1;
      if (this.relocks <= 5 || this.relocks % 50 === 0) this.logEvent(`pointer pinned at ${x},${y}: re-centred (${this.relocks})`);
      this.relocking = true;
      clearTimeout(this.relockTimer);
      // if it can't be taken back, fall back to the normal behaviour (pause)
      this.relockTimer = setTimeout(() => { if (this.relocking && document.pointerLockElement !== c) { this.relocking = false; this.logEvent('re-lock failed'); this.lockLostAt = performance.now(); if (this.running && !this.over) this.setPaused(true); } }, 800);
      return new Promise((res) => {
        document.addEventListener('pointerlockchange', () => res(true), { once: true });
        document.exitPointerLock();
      });
    };
    window.__bleedoutRelock = () => { this.lockMouse(); return true; };
    c.addEventListener('mousedown', (e) => {
      if (this.running && !this.paused && !this.edgeAim && document.pointerLockElement !== c) { this.lockMouse(); return; }
      if (e.button === 0) { this.mouseDown = true; this.firedThisPress = false; } if (e.button === 2) this.focusHeld = true; if (e.button === 1) { e.preventDefault(); this.toggleTwoHand(); } });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; if (e.button === 2) this.focusHeld = false; });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (!this.running) return;
      const n = this.inventory.length; if (n) this.switchWeapon(((this.weaponIdx < 0 ? 0 : this.weaponIdx) + (e.deltaY > 0 ? 1 : n - 1)) % n);
    }, { passive: true });
    $('start').addEventListener('click', () => this.begin());
    $('presume').addEventListener('click', () => this.setPaused(false));
    $('pfull').addEventListener('click', () => this.toggleFullscreen());
    $('plog').addEventListener('click', () => this.saveLog());
    this.logT0 = performance.now(); this.perfLog = [];
    window.bleedoutWindow?.info?.().then((i) => {
      this.sysInfo = i;
      // a native Wayland window here gets no real mouse lock (KDE lets the pointer run into the screen
      // edge; the page only sees its position): aim by where the cursor is instead, turning at the edges
      this.edgeAim = i.platform === 'linux' && i.wayland && i.ozone !== 'x11';
      if (this.edgeAim) { this.logEvent('edge aim (no mouse lock on native Wayland)'); if (document.pointerLockElement) document.exitPointerLock(); }
    }).catch(() => {});
    const where = (st) => (st || '').split('\n').slice(1, 7).map(l => l.trim().replace(/\(?(app|https?):\/\/[^/]+\//, '(')).join(' < ');
    window.addEventListener('error', (e) => this.logEvent(`ERROR ${e.message} @ ${(e.filename || '').split('/').pop()}:${e.lineno}  ${where(e.error?.stack)}`));
    window.addEventListener('unhandledrejection', (e) => this.logEvent(`ERROR (promise) ${e.reason?.message || e.reason}`));
    $('viewfull').addEventListener('click', () => this.toggleFullscreen());
    $('ptitle').addEventListener('click', () => this.quitToTitle());
    // clicking out of the window pauses instead of running on unseen
    window.addEventListener('blur', () => { if (this.running && !this.over) this.setPaused(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running && !this.over) this.setPaused(true); });
  }

  setPaused(on) {
    if (!this.running) on = false;
    this.paused = on;
    $('paused').style.display = on ? 'flex' : 'none';
    if (on) document.exitPointerLock?.(); else if (this.running) this.lockMouse();
    if (on) { // display numbers, to diagnose sizing trouble on odd monitors
      const gl = this.renderer.getContext(), cv = this.renderer.domElement;
      $('diag').textContent = `build ${BUILD} · window ${innerWidth}×${innerHeight} @${devicePixelRatio} · canvas ${cv.clientWidth}×${cv.clientHeight} · render ${cv.width}×${cv.height} (×${(this.renderPR || 0).toFixed(2)}, quality ${Math.round((this.view?.quality ?? 1) * 100)}%) · buffer ${gl.drawingBufferWidth}×${gl.drawingBufferHeight} · max ${gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)} · ${gpuName(gl)}`;
    }
    this.keys = {};   // keys held when the window lost focus never get their keyup
  }
  toggleFullscreen() {
    if (window.bleedoutWindow) window.bleedoutWindow.toggleFullscreen().then(() => setTimeout(() => this.resize(), 50));
    else if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  quitToTitle() {
    this.running = false;   // (first, so unpausing doesn't grab the mouse again)
    this.setPaused(false);
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.over = false;
    $('gameover').style.display = 'none';
    this.running = false;
    this.reset();
    $('title').style.display = 'flex';
  }

  begin() {
    this.audio.init();
    // start the music with the game if a folder's been picked and nothing's playing yet
    this.music.connect();
    if (this.music.tracks.length && this.music.el.paused && !this.music.muted) this.music.next();
    $('title').style.display = 'none';
    this.running = true;
    this.setFP(true);
    this.lockMouse();
    this.reset();
    this.announce(this.startLine());
  }
  startLine() { return `${THEME_NAMES[this.env.theme] || ''}${this.factions ? ` · ${this.factions.player.name} vs ${this.factions.enemy.name}` : ''} · WAVE ${this.wave}`; }
  // the next run's map: the one picked in the menu, or a random one that isn't the last one
  pickTheme() {
    if (THEMES.includes(this.view.map)) return this.view.map;
    const opts = THEMES.filter(t => t !== this.env?.theme);
    return opts[Math.floor(Math.random() * opts.length)];
  }
  // into or out of first person: camera lens, captured mouse
  setFP() {
    this.fp = true;
    this.camera.near = 0.04; this.camera.fov = FP_FOV; this.camera.updateProjectionMatrix();
    this.fpEyeY = null; this.ads = 0; this.thirdPerson = false;
  }
  // capture the mouse for play (asked for on a click or key press: browsers only allow it then)
  lockMouse() {
    if (this.edgeAim) return;
    const c = $('c');
    if (document.pointerLockElement === c) return;
    // raw input (unadjustedMovement): the motion comes straight from the mouse, not from an OS cursor
    // that can pin against the edge of the screen (and no Windows pointer acceleration); plain lock
    // where that isn't offered
    const plain = () => { this.lockKind = 'plain'; try { const r = c.requestPointerLock?.(); if (r && r.catch) r.catch((e) => this.logEvent(`mouse lock refused: ${e?.message || e}`)); } catch (e) { this.logEvent(`mouse lock refused: ${e?.message || e}`); } };
    if (this.rawRefused) { plain(); return; }
    try {
      this.lockKind = 'raw';
      const r = c.requestPointerLock?.({ unadjustedMovement: true });
      if (r && r.catch) r.catch((e) => { if (!this.rawRefused) this.logEvent(`raw mouse refused (${e?.name || e}), plain lock instead`); this.rawRefused = true; if (document.pointerLockElement !== c) plain(); });
    } catch { this.rawRefused = true; plain(); }
  }

  onKeyDown(k) {
    if (k === 'f4') { this.saveLog(); return; }
    if (k === 'f3') { this.perfOn = !this.perfOn; $('perf').style.display = this.perfOn ? 'block' : 'none'; return; }
    if (!this.running) { if (k === 'enter') this.begin(); return; }
    const pl = this.player;
    if (k === 'r' && this.over) { this.reset(); this.announce(this.startLine()); return; }
    if (k === 'k') { this.toggleView('reticle'); return; }
    if (k === 'j') { this.toggleView('shake'); return; }
    if (k === 'm') { if (this.music.pos < 0) this.music.play(0); else this.music.next(); return; }
    if (k === 'escape' || k === 'p') {
      if (k === 'escape' && performance.now() - (this.lockLostAt || 0) < 400) return;
      this.setPaused(!this.paused); return;
    }
    if (!pl || !pl.alive) return;
    if (k === 'r') { this.startReload(pl); return; }
    if (k.length === 1 && k >= '1' && k <= '9') this.switchWeapon(+k - 1);
    if (k === ' ') pl.jump();
    if (k === 'e') this.tryPickup();
  }


  switchWeapon(i) {
    const pl = this.player;
    if (!pl || !pl.alive || i === this.weaponIdx || i >= this.inventory.length) return;
    // the gun being put away is topped up on the way (no time's spent: it happens off screen)
    const old = pl.weapon;
    if (old?.magSize && this.inventory.includes(old.key)) { const A = this.ammoOf(old.key), n = Math.min(old.magSize - A.mag, A.res); if (n > 0) { A.mag += n; A.res -= n; } }
    pl.boltNeeded = false; pl.boltA = null;
    this.weaponIdx = i;
    pl.setWeapon(WEAPONS[this.inventory[i]]);   // (drops any reload in progress)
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
    this.clearMedkits();
    this.fx.reset();
    if (this.running) this.setLevel(generateArena(this.scene, 1, this.pickTheme()));
    // forest, jungle and desert have sides: you're on the team picked, they're on the other
    this.factions = this.running ? factionsFor(this.env.theme, this.view.team ?? 0) : null;
    this.inventory = [...(this.factions?.player.start.filter(k => WEAPONS[k]) || ARENA_ARSENAL)];
    this.ammo = {};   // the player's rounds, per weapon: { mag: in the gun, res: spare }
    this.blood.reset();
    this.over = false; this.overTime = 0;
    this.wave = 1; this.spawnQueue = []; this.spawnTimer = 0; this.waveClearT = 0;
    this.stats = { kills: 0, headshots: 0, severed: 0 };
    this.weaponIdx = 0;
    this.player = new Character(this, 'player', this.env.start.x, this.env.start.z, Math.PI, WEAPONS[this.inventory[0]]);
    this.player.speed = 4.2;
    this.player.twoHand = true;   // every gun in both hands by default (middle click lets go)
    this.player.laneZ = this.env.start.z;
    this.look = { yaw: 0, pitch: 0, aimYaw: 0, aimPitch: 0 }; this.fpEyeY = null; this.thirdPerson = false; this.vmKick = null; this.fpSwing = null; this.fpHeat = 0; this.fpPunch = null; this.fpFiring = 0;
    this.characters.push(this.player);
    this.slowmo = 5;
    $('gameover').style.display = 'none';
    if (this.running) { this.queueWave(1); this.placePickups(); }
    this.updateWeaponHud();
  }

  queueWave(n) {
    // they trickle in: a few at a time, arriving over the wave instead of all at once
    const count = Math.min(16, 3 + n * 2);
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let kind = 'drone';
      if (n >= 2 && r < 0.3) kind = 'enforcer';
      if (n >= 3 && r > 0.8) kind = 'brute';
      if (n >= 2 && i === 0) kind = 'brute';
      this.spawnQueue.push(kind);
    }
    // most of the wave is already waiting around the map; the rest arrive through the doors
    const placed = Math.min(2, Math.floor(n / 2));
    for (let i = 0; i < placed; i++) {
      const s = this.env.randomSpot(11, 60, this.player.root);
      this.spawn(this.spawnQueue.shift(), null, s);
    }
    this.spawnTimer = 2.5;
  }

  // Every lit pixel is shaded against every light in the scene, so a hall full of real lamps is slow.
  // Only a few lamps are ever on screen: keep LAMP_POOL real lights and move them, each frame, to the
  // lamps nearest the camera. The other fixtures still glow; they just don't light anything.
  // rough, non-metal surfaces (floor, walls, crates, blocks: most of the screen) have no visible
  // shine, so they get the plain diffuse material, which costs far less per light per pixel
  cheapenLevel(env) {
    const cache = this._lambert || (this._lambert = new Map());
    env.group.traverse((o) => {
      const m = o.material;
      if (!o.isMesh || !m || !m.isMeshStandardMaterial || m.transparent || m.roughness < 0.85 || m.metalness > 0.1) return;
      let L = cache.get(m);
      if (!L) {
        L = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
          side: m.side, flatShading: m.flatShading, vertexColors: m.vertexColors, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
        cache.set(m, L);
      }
      o.material = L;
    });
    if (cache.size > 200) cache.clear();
    this._warmLights = true;
  }
  // muzzle-flash and explosion lights cost every pixel even at zero brightness, so they're only
  // switched on while there's shooting (and stay on for a couple of seconds, so the shaders
  // aren't switched back and forth); both versions are compiled up front
  gateLights() {
    const dyn = this._dynLights || (this._dynLights = [...this.gunfire.flashes.map(f => f.l), ...this.fx.lights.map(L => L.l)]);
    const now = performance.now();
    for (const l of dyn) if (l.intensity > 0) { this._dynT = now; break; }
    const on = now - (this._dynT ?? -1e9) < 2500;
    if (this._warmLights) {
      this._warmLights = false;
      for (const l of dyn) l.visible = !on;
      try { this.renderer.compile(this.scene, this.camera); } catch {}
      this._dynOn = undefined;
    }
    if (on !== this._dynOn) { this._dynOn = on; for (const l of dyn) l.visible = on; }
  }
  poolLamps(env) {
    if (env.lampsPooled) return;
    env.lampsPooled = true;
    for (const L of env.lamps) L.pos = L.l.position.clone();
    env.lampPool = env.lamps.slice(0, LAMP_POOL).map(L => L.l);
    for (const L of env.lamps.slice(LAMP_POOL)) L.l.parent?.remove(L.l);
  }
  placeLamps() {
    const env = this.env;
    if (!env.lampPool) return;
    const cp = this.camera.position, cx = cp.x;
    let near;
    if (env.arena) {
      this.camera.getWorldDirection(_v2);
      const score = (L) => { _v.subVectors(L.pos, cp); const dd = _v.length(); return dd - 0.45 * _v.dot(_v2); };
      near = env.lamps.slice().sort((a, b) => score(a) - score(b));
    } else near = env.lamps.slice().sort((a, b) => Math.abs(a.pos.x - cx) - Math.abs(b.pos.x - cx));
    env.lampPool.forEach((l, i) => {
      const L = near[i];
      if (!L) { l.intensity = 0; return; }
      l.position.copy(L.pos);
      l.intensity = L.flick && Math.random() < 0.03 ? L.base * 0.2 : L.base;
    });
  }

  // swap the stage: old geometry and blood go, a fresh blood system paints the new one
  setLevel(env) {
    if (this.env === env) return;
    this.logEvent?.(`level: ${env.features?.length ?? 0} features, ${env.boxes?.length ?? '?'} boxes, ${env.lamps?.length ?? '?'} lamps`);
    disposeLevel(this.scene, this.env);
    this.blood.dispose();
    this.env = env;
    this.poolLamps(env); this.cheapenLevel(env);
    this.blood = new BloodSystem(this.scene, env);
    this.audio.setRoom(env);
    this.resize();
  }

  // weapons lying around the map (wave mode)
  placePickups() {
    const n = 3 + Math.min(4, Math.floor(this.wave / 2)) + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const s = this.env.randomSpot(4, 60, this.player.root);
      const key = pickupLoadout(this.wave);
      const w = WEAPONS[key];
      const mesh = makeWeaponMesh(w); this.scene.add(mesh);
      const pr = new Prop(this, w, mesh, new THREE.Vector3(s.x - w.len / 2, s.y + 0.08, s.z ?? rand(-0.3, 0.3)), new THREE.Vector3(1, 0, 0));
      // map pickups hover and turn like medkits until something knocks them out of the air
      pr.float = { x: s.x, y: s.y, z: pr.a.p.z, t: Math.random() * 6 };
      this.addProp(pr);
    }
    // and a medkit or two
    const m = 1 + (this.wave >= 3 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < m; i++) { const s = this.env.randomSpot(6, 60, this.player.root); this.addMedkit(s.x, s.y, s.z ?? rand(-0.3, 0.3)); }
  }

  // ---- medkits: walk over one to heal (only picked up when you're hurt)
  addMedkit(x, y, z) {
    if (!this.medkitGeo) {
      this.medkitGeo = {
        box: new THREE.BoxGeometry(0.36, 0.24, 0.2), bar: new THREE.BoxGeometry(0.16, 0.05, 0.01), handle: new THREE.BoxGeometry(0.12, 0.04, 0.04),
        white: new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6 }), red: new THREE.MeshBasicMaterial({ color: 0xc8101c }),
        dark: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.8 }),
      };
    }
    const G = this.medkitGeo, g = new THREE.Group();
    g.add(new THREE.Mesh(G.box, G.white));
    for (const side of [1, -1]) {
      const h = new THREE.Mesh(G.bar, G.red); h.position.z = 0.101 * side; g.add(h);
      const v = new THREE.Mesh(G.bar, G.red); v.rotation.z = Math.PI / 2; v.position.z = 0.101 * side; g.add(v);
    }
    const hd = new THREE.Mesh(G.handle, G.dark); hd.position.y = 0.14; g.add(hd);
    g.position.set(x, y + 0.14, z);
    this.scene.add(g);
    this.medkits.push({ mesh: g, x, y, z, t: Math.random() * 6 });
  }
  clearMedkits() { for (const m of this.medkits || []) this.scene.remove(m.mesh); this.medkits = []; }
  updateMedkits(dt) {
    const pl = this.player;
    for (const m of this.medkits) {
      m.t += dt;
      m.mesh.position.y = m.y + 0.16 + Math.sin(m.t * 2.6) * 0.04;
      m.mesh.rotation.y = Math.sin(m.t * 0.9) * 0.5;
      if (!pl || !pl.alive || !pl.standing || (pl.hp >= pl.hpMax && !pl.wounds.some(w => w.rate > 0))) continue;
      if (Math.abs(pl.root.x - m.x) < 0.5 && Math.abs(pl.rootY - m.y) < 1.0 && (!this.env.arena || Math.abs(pl.root.z - m.z) < 0.6)) {
        const before = pl.hp;
        pl.heal(pl.hpMax * MEDKIT_HEAL); pl.healWounds();
        this.msg(`MEDKIT +${Math.round((pl.hp - before) / pl.hpMax * 100)}%`);
        this.audio.play('switch', 1, pl.root);
        this.scene.remove(m.mesh); m.used = true;
      }
    }
    if (this.medkits.some(m => m.used)) this.medkits = this.medkits.filter(m => !m.used);
  }

  // wave cleared: the arena stays, the next wave pours in through the doors
  nextMap() {
    this.wave++;
    this.logEvent(`wave ${this.wave}`);
    this.queueWave(this.wave); this.placePickups(); this.announce(`WAVE ${this.wave}`);
    // between waves you scrape together a couple of spare loads for whatever you're carrying
    for (const key of this.inventory) { const w = WEAPONS[key]; if (w.magSize) { const A = this.ammoOf(key); A.res = Math.max(A.res, w.magSize * 2); } }
  }

  // ---- ammunition
  ammoOf(key) {
    const m = WEAPONS[key]?.magSize || 0;
    return this.ammo[key] || (this.ammo[key] = { mag: m, res: m * 3 });
  }
  ammoFor(c) {
    if (c.isPlayer) return this.ammoOf(c.weapon.key);
    if (c.mag == null) c.mag = c.weapon.magSize || 0;
    if (c.res == null) c.res = Infinity;
    return c;
  }
  startReload(c) {
    const w = c.weapon;
    if (!c.alive || !c.hasGun || !w?.magSize || c.reload) return false;
    const A = this.ammoFor(c);
    if (A.mag >= w.magSize || A.res <= 0) return false;
    const empty = A.mag <= 0 || !!c.boltNeeded;   // (a spent case to clear: the action's worked at the end)
    c.boltNeeded = false;
    c.reload = { t: 0, key: w.key, kind: w.reloadKind, T: w.reloadT + (empty && w.reloadKind === 'mag' ? 0.35 : 0), empty, next: 0.32, last: -1 };
    c.burstQ = 0; c.spinHeld = 0;
    return true;
  }
  updateReload(c, dt) {
    const R = c.reload, w = c.weapon;
    if (!c.alive || !c.hasGun || !w || w.key !== R.key) { c.reload = null; return; }
    const A = this.ammoFor(c), at = c.root, k = c.isPlayer ? 1 : 0.6;
    R.t += dt;
    if (R.kind === 'mag') {
      if (!R.out && R.t > R.T * 0.18) { R.out = true; this.audio.play('magout', k, at); }
      if (!R.in && R.t > R.T * 0.62) { R.in = true; this.audio.play('magin', k, at); if (c.isPlayer && this.vmKick) this.vmKick.vu += 0.8; }
      if (R.empty && !R.rack && R.t > R.T * 0.86) { R.rack = true; this.audio.play(w.bolt ? 'bolt' : 'rack', k, at); if (c.isPlayer && this.vmKick) this.vmKick.vb += 1.2; }
      if (R.t >= R.T) { const n = Math.min(w.magSize - A.mag, A.res); A.mag += n; A.res -= n; c.reload = null; }
    } else if (R.t >= R.next) {
      // one round at a time; then, if it went in empty, work the action
      if (A.mag < w.magSize && A.res > 0) { A.mag++; A.res--; R.last = R.t; R.next += w.singleT; this.audio.play('shell', k, at); if (c.isPlayer && this.vmKick) this.vmKick.vu += 0.5; }
      else if (R.empty && !R.rack) { R.rack = true; R.next += 0.45; this.audio.play(w.bolt ? 'bolt' : 'rack', k, at); if (c.isPlayer) { c.boltA = 0; if (this.vmKick) this.vmKick.vb += 1.2; } }
      else c.reload = null;
    }
  }


  // ---- weapon wheel: hold Tab/Q, point at a category, scroll (or click) to cycle within it, release.
  // Time nearly stops while it's open. Experimental mode offers everything; waves offer what you own.
  // middle click: hold the weapon in both hands (purely a look: no zoom, handling unchanged)
  toggleTwoHand() {
    const pl = this.player;
    if (!pl || !pl.alive) return;
    // (guns are held in both hands unless you let go; melee weapons in one unless you take hold)
    const k = pl.weapon?.melee ? 'twoHandMelee' : 'twoHand';
    pl[k] = !pl[k];
  }
  onWeaponShatter(oldKey, newKey) {
    const i = this.inventory.indexOf(oldKey);
    if (i >= 0) this.inventory[i] = newKey;
    this.msg(newKey === 'urinal2' ? 'URINAL CRACKED' : 'URINAL SHATTERED');
    this.updateWeaponHud();
  }

  spawn(kind, wpnOverride, at) {
    this.spawnArena(kind, wpnOverride, at);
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
      const fl = this.env.floorY(p.x) + l.r;
      if (p.y < fl) {
        p.y = fl;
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
  // is this character in view? (enemies hold their fire until you can see them)
  onScreen(c, margin = 0.04) {
    _v.copy(c.particles[P.NECK].p).project(this.camera);
    return _v.z < 1 && Math.abs(_v.x) < 1 - margin && Math.abs(_v.y) < 1 - margin;
  }

  // arena: in through a door you're not standing next to (or onto a given spot), facing you
  spawnArena(kind, wpnOverride, at) {
    const pl = this.player;
    let p = at;
    if (!p) {
      const doors = this.env.spawns.filter(s => Math.hypot(s.x - pl.root.x, s.z - pl.root.z) > 9);
      const d = (doors.length ? doors : this.env.spawns)[Math.floor(Math.random() * (doors.length || this.env.spawns.length))];
      p = { x: d.x + rand(-0.3, 0.3), y: 0, z: d.z + rand(-0.3, 0.3) };
    }
    const wpn = wpnOverride || WEAPONS[enemyLoadout(kind, this.wave, this.env.theme, this.factions?.enemy)];
    const c = new Character(this, kind, p.x, p.z, Math.atan2(pl.root.x - p.x, pl.root.z - p.z), wpn);
    if (p.y > 0) c.teleport(p.x, p.y, p.z);
    c.speed = 2.3;
    c.physical = false;   // the balance walker only knows side-on; in the round they walk kinematically
    c.laneZ = p.z;
    this.characters.push(c);
    this.brains.push(new ArenaBrain(c, this));
  }

  fireWeapon(c) {
    // enemies hold fire until they're in range
    if (!c.isPlayer && c.root.distanceTo(this.player.root) > 34) return;
    const w = c.weapon;
    if (!w || w.melee) return;
    if (w.magSize) {
      const A = this.ammoFor(c);
      if (A.mag <= 0) {   // click: empty. Reload if there's anything to reload with
        if (c.isPlayer) { this.audio.play('dry', 1, c.root); if (A.res <= 0) this.msg('OUT OF AMMO'); }
        c.cooldown = 0.25;
        this.startReload(c);
        return;
      }
      A.mag--;
    }
    this.onCombat();
    c.cooldown = w.cd * (c.isPlayer ? 1 : (w.auto ? 1.25 : 1.6));
    // a bolt action: worked by itself a moment after the shot, or (manual bolt) by your next click
    if (w.bolt) { if (c.isPlayer && this.view.manualBolt) { c.boltNeeded = true; c.cooldown = 0.3; } else c.boltT = 0.32; }
    const pos = _v.set(0, 0, 0), dir = _dir.set(0, 0, 1);
    c.muzzle(pos, dir);
    const arena = true;
    if (c.isPlayer && this.fpAimDir) {
      // first person: the round goes from the muzzle to where the crosshair says, however the view
      // model is kicking about
      const want = _v2.subVectors(c.aimPoint, pos);
      if (want.lengthSq() > 0.25) dir.copy(want.normalize()); else dir.copy(this.fpAimDir);
    }
    dir.normalize();
    let k = 1.8;
    const steady = 1 - 0.45 * (c.focus || 0);
    switch (w.kind) {
      case 'bullet':
        this.gunfire.fire(c, pos.clone(), dir.clone(), w);
        if (w.roundBurst && !c.inBurst) { c.burstQ = w.roundBurst - 1; c.burstT = w.burstGap; }
        k = w.pellets > 1 ? 3.5 : w.auto ? (w.weight > 1.5 ? 0.8 : 1.2) : w.dmg > 45 ? 3 : 1.8;
        break;
      case 'beam':
        this.audio.play('rail', 1, pos); this.fx.rail(c, pos.clone(), dir.clone(), w); this.gunfire.flash(pos, dir, 1.6, 0x60d8ff); k = 4; break;
      case 'rocket':
        this.audio.play('rocket', 1, pos); this.fx.fireRocket(c, pos.clone(), dir.clone()); k = 2.5;
        // back-blast out of the tube
        this.fx.smokeAt(_v2.copy(pos).addScaledVector(dir, -1.1), _v2.clone().set(-dir.x * 3, 0.3, 0), 1.2, 0.5, 0.4);
        break;
      case 'grenade': this.audio.play('gl', 1, pos); this.fx.fireGrenade(c, pos.clone(), dir.clone()); k = 2.2; break;
      case 'flame':
        if (Math.random() < 0.35) this.audio.play('flame', c.isPlayer ? 0.7 : 0.4, pos);
        this.fx.spitFlame(c, pos.clone(), dir.clone(), c.rootVel); k = 0.15; break;
      case 'taser': this.audio.play('zap', 1, pos); this.fx.taser(c, pos.clone(), dir.clone(), w); k = 0.6; break;
      case 'bomb':
        if (!(c.bombT > 0)) { c.bombT = 1.0; this.audio.play('beep', 1, pos); if (c.isPlayer) this.msg('...'); }
        return;
      default: return;
    }
    // recoil kicks the arm and rocks the body a little
    // (the player's is big and punchy: the gun snaps up and back, the shoulders take it, the camera jolts)
    k *= steady * (c.isPlayer ? 2.1 : 1);
    const kz = arena ? -dir.z : 0;
    if (c.isPlayer && this.fp) {
      // first person: the muzzle climbs (the sights ride up and settle) and the view jolts a little
      const kick = 0.011 * k * (0.6 + 0.4 * Math.random());
      if (this.edgeAim) this.fpKick = Math.min(0.35, (this.fpKick || 0) + kick); else this.look.aimPitch += kick;
      this.look.aimYaw += (Math.random() - 0.5) * 0.008 * k;
      this.camPunchV.y += 0.8 * k; this.camPunchV.x += (Math.random() - 0.5) * 0.5 * k;
      // the view model takes it hard: slammed back into the shoulder, muzzle flipping up, a twist
      // to one side; a stiff spring snaps it back
      const kk = Math.min(1.8, k / 2.2) * (1 - 0.35 * this.ads), V = this.vmKick || (this.vmKick = { b: 0, u: 0, p: 0, s: 0, vb: 0, vu: 0, vp: 0, vs: 0 });
      // long guns are fought down, from the hip or on the sights: driven straight back into the
      // shoulder, held level, shaking side to side; a pistol's muzzle rides up instead
      const lg = w.twoHanded ? 1 : 0;
      V.vb += 2.6 * kk * (1 + 0.9 * lg); V.vu += kk * (0.7 - 1.1 * lg);
      V.vp += 11 * kk * (0.8 + 0.4 * Math.random()) * (1 - 0.8 * lg) + (Math.random() - 0.5) * 4 * kk * lg;
      V.vs += (Math.random() - 0.5) * 5 * kk * (1 + 0.6 * lg);
      // the camera punch (a sharp snap, not a spring): mostly up, a random flick sideways
      const pu = this.fpPunch || (this.fpPunch = { p: 0, y: 0 }), pk = k * (1 - 0.5 * this.ads);
      pu.p = Math.min(0.12, pu.p + 0.009 * pk * (0.5 + 0.5 * Math.random()));
      pu.y = clampN(pu.y + (Math.random() - 0.5) * 0.008 * pk, -0.06, 0.06);
      this.fpFiring = 1;
      // and sustained fire blooms the spread (the dynamic crosshair opens with it)
      this.fpHeat = Math.min(0.09, (this.fpHeat || 0) + 0.25 * (w.spread || 0) + 0.006 * kk);
      c.particles[P.RHA].addVel(-dir.x * k * 0.35, 0.5 * k, kz * k * 0.35);
      this.shake = Math.min(0.5, this.shake + w.shake * 0.6 * steady);
      return;
    }
    c.particles[P.RHA].addVel(-dir.x * k, -dir.y * k + 1.5 * k, kz * k);
    c.particles[P.REL].addVel(-dir.x * k * 0.5, 0.5 * k, kz * k * 0.5);
    if (c.isPlayer) {
      for (const i of [P.RSH, P.NECK, P.HEAD]) c.particles[i].addVel(-dir.x * k * 0.12, 0.04 * k, 0);
      this.shake = Math.min(0.8, this.shake + w.shake * 1.6 * steady);
      this.camPunch.x -= dir.x * 0.05 * k; this.camPunch.y += (0.03 - dir.y * 0.05) * k;
    }
  }

  // timed things that ride on characters: M16 bursts, a bomb's countdown
  updateTriggers(dt) {
    for (const c of this.characters) {
      if (c.reload) this.updateReload(c, dt);
      // a bolt action is worked after every shot (and only then can it fire again: see its cooldown)
      if (c.boltT > 0 && (c.boltT -= dt) <= 0 && c.alive) {
        this.audio.play('bolt', c.isPlayer ? 0.9 : 0.6, c.root);
        if (c.isPlayer && this.vmKick) { this.vmKick.vs += 4; this.vmKick.vu -= 0.6; this.vmKick.vb += 0.8; }
        if (c.isPlayer) c.boltA = 0;
      }
      if (c.burstQ > 0) {
        c.burstT -= dt;
        if (c.burstT <= 0) {
          const w = c.weapon;
          if (c.alive && c.hasGun && w.roundBurst && c.shockT <= 0 && c.conscious) {
            c.inBurst = true; this.fireWeapon(c); c.inBurst = false;
            c.burstQ--; c.burstT = w.burstGap;
          } else c.burstQ = 0;
        }
      }
      if (c.bombT > 0) {
        const before = c.bombT;
        c.bombT -= dt;
        if (Math.floor(before * 6) !== Math.floor(c.bombT * 6)) this.audio.play('beep', 1, c.pelvis);
        if (c.bombT <= 0) {
          c.bombT = 0;
          if (!c.removed) {
            const at = c.chest.clone();
            if (c.alive) c.kill('blast');
            this.fx.explode(at, 1.7, c);
          }
        }
      }
    }
  }

  meleeHit(attacker, victim, dir) {
    const bone = Math.random() < 0.4 ? victim.boneByName.head : victim.boneByName.torso;
    const point = bone.a.p.clone().lerp(bone.b.p, 0.6);
    victim.applyHit({ bone, s: 0.6, point, char: victim }, _v.set(dir.x, 0.15, dir.z).normalize().clone(), attacker.weapon);
    this.audio.play('thud', 1, point);
    if (victim.isPlayer) { this.shake = 0.6; this.hurt = 1; }
  }



  // a hovering pickup: hold its two points level at a bobbing height, spin is added after sync
  floatProp(pr, real) {
    const f = pr.float;
    // a blast or a hit moved it: drop it and let physics have it
    if (pr.stuck || pr.a.p.distanceTo(pr.a.o) > 0.05 || pr.b.p.distanceTo(pr.b.o) > 0.05) { pr.float = null; return; }
    f.t += real;
    const y = f.y + 0.3 + Math.sin(f.t * 2.6) * 0.05, h = pr.len / 2;
    pr.a.p.set(f.x - h, y, f.z); pr.b.p.set(f.x + h, y, f.z);
    pr.a.o.copy(pr.a.p); pr.b.o.copy(pr.b.p);
    // spin about the middle of the weapon, not the grip
    pr._spinC = (pr._spinC || new THREE.Vector3()).set(f.x, y, f.z);
  }

  addProp(p) {
    this.props.push(p);
    if (this.props.length > 40) { const i = this.props.findIndex(o => !o.float); const old = this.props.splice(i < 0 ? 0 : i, 1)[0]; this.scene.remove(old.mesh); }
  }

  // pick up the nearest loose weapon (on the floor, stuck in a wall, or stuck in a body)
  nearestPickup() {
    const pl = this.player, hand = pl.particles[P.RHA].p;
    if (this.env.arena) {
      // in the round: within reach of your feet, favouring the one you're looking at
      const L = this.look, fx = -Math.sin(L.yaw), fz = -Math.cos(L.yaw);
      let best = null, bd = 1.9;
      for (const pr of this.props) {
        const mx = (pr.a.p.x + pr.b.p.x) / 2, mz = (pr.a.p.z + pr.b.p.z) / 2, my = Math.min(pr.a.p.y, pr.b.p.y);
        const dx = mx - pl.root.x, dz = mz - pl.root.z, h = Math.hypot(dx, dz);
        if (my - pl.rootY > 2 || my - pl.rootY < -1) continue;
        const facing = h > 0.05 ? (dx * fx + dz * fz) / h : 1;
        const d = h + Math.abs(my - pl.rootY) * 0.4 - 0.35 * facing;
        if (d < bd) { bd = d; best = pr; }
      }
      return best;
    }
    let best = null, bd = 1.3;
    for (const pr of this.props) {
      const mx = (pr.a.p.x + pr.b.p.x) / 2;
      const d = Math.min(pr.a.p.distanceTo(hand), pr.b.p.distanceTo(hand), Math.abs(mx - pl.root.x) + Math.abs(Math.min(pr.a.p.y, pr.b.p.y) - pl.rootY) * 0.8 + 0.2);
      if (d < bd) { bd = d; best = pr; }
    }
    return best;
  }
  tryPickup() {
    const pl = this.player;
    const best = this.nearestPickup();
    if (!best) return false;
    best.release();
    this.props.splice(this.props.indexOf(best), 1);
    this.scene.remove(best.mesh);
    const key = pickupKey(best.weapon), w = WEAPONS[key];
    // what's in it: a dropped gun keeps what's left in it; the ones lying about come with spares
    const rounds = w.magSize ? (best.rounds ?? (best.float ? w.magSize * 3 : w.magSize)) : 0;
    let i = this.inventory.indexOf(key);
    if (i >= 0 && w.magSize) {   // one you already carry: take the ammo, keep what's in your hands
      this.ammoOf(key).res += rounds;
      this.audio.play('magin', 0.6, pl.root);
      this.msg(`+${rounds} ${w.name} ROUNDS`);
      this.updateWeaponHud();
      return true;
    }
    if (i < 0) { this.inventory.push(key); i = this.inventory.length - 1; }
    if (w.magSize) this.ammo[key] = { mag: Math.min(rounds, w.magSize), res: Math.max(0, rounds - w.magSize) };
    this.weaponIdx = -2; // force the switch
    this.switchWeapon(i);
    this.msg(`PICKED UP ${w.name}`);
    return true;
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
      $('cause').textContent = { fall: 'FELL TO YOUR DEATH', head: 'HEADSHOT', burned: 'BURNED ALIVE', blast: 'BLOWN APART', decapitated: 'DECAPITATED' }[cause] || 'YOU DIED';
      return;
    }
    this.stats.kills++;
    // now and then they leave a medkit behind (wave mode)
    if (Math.random() < MEDKIT_DROP) this.addMedkit(c.root.x, this.env.groundAt(c.root.x, c.root.z, c.rootY + 0.5), rand(-0.3, 0.3));
    if (cause === 'blood loss') this.msg('BLED OUT');
    if (cause === 'burned') this.msg('BURNED ALIVE');
    if (cause === 'blast') this.msg('BLOWN APART');
  }
  onFallDamage(c, excess) {
    if (c.isPlayer) { this.hurt = Math.min(1, this.hurt + 0.3 + excess * 0.15); this.shake = Math.max(this.shake, 0.3 + excess * 0.1); this.msg(excess > 2.2 ? 'HARD LANDING' : 'FALL DAMAGE'); }
    this.audio.play('impact', 1, c.pelvis);
  }
  onFall(c, why) { if (!c.isPlayer && why === 'kick') this.msg('KICKED DOWN'); }

  toggleView(key) {
    this.view[key] = !this.view[key];
    localStorage.setItem('bleedout.view', JSON.stringify(this.view));
    this.renderView();
    if (this.running) this.msg(`${{ reticle: 'CROSSHAIR', shake: 'SCREEN SHAKE' }[key]} ${this.view[key] ? 'ON' : 'OFF'}`);
  }
  renderView() {
    $('viewreticle').textContent = `CURSOR DOT: ${this.view.reticle ? 'ON' : 'OFF'}`;
    $('viewshake').textContent = `SHAKE: ${this.view.shake ? 'ON' : 'OFF'}`;
    $('viewshadows').textContent = `SHADOWS: ${this.view.shadows ? 'ON' : 'OFF'}`;
    // shadows off: no shadow map pass at all (the biggest single cost after the lights)
    if (this.renderer.shadowMap.enabled !== !!this.view.shadows) {
      this.renderer.shadowMap.enabled = !!this.view.shadows;
      this.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    }
    $('dotsizeval').textContent = `${this.view.dot}px`;
    $('xcolor').textContent = `COLOR: ${XHAIR_COLORS[this.view.xcolor % XHAIR_COLORS.length][0]}`;
    $('xdyn').textContent = `DYNAMIC: ${this.view.xdyn ? 'ON' : 'OFF'}`;
    $('xfill').textContent = `FILL: ${this.view.xhollow ? 'HOLLOW' : 'SOLID'}`;
    $('xsizeval').textContent = `${Math.round(this.view.xsize * 100)}%`;
    $('censor').textContent = `CENSOR BODIES: ${this.view.censor ? 'ON' : 'OFF'}`;
    $('manualbolt').textContent = `MANUAL BOLT: ${this.view.manualBolt ? 'ON' : 'OFF'}`;
    const map = THEMES.includes(this.view.map) ? this.view.map : 'random';
    for (const el of $('maps').children) el.classList.toggle('sel', el.dataset.map === map);
    // the sides: named for the map picked; on a random map it's side A or B of whichever comes up
    const F = FACTIONS[map], tm = (this.view.team ?? 0) % (F?.length || 2), T = $('teams');
    T.innerHTML = '';
    const opts = F ? F.map((f, i) => [i, f.name, f.id]) : map === 'random' ? [[0, 'SIDE A', 'sideA'], [1, 'SIDE B', 'sideB']] : [];
    if (opts.length) {
      const l = document.createElement('div'); l.className = 'lbl2'; l.textContent = 'TEAM'; T.appendChild(l);
      const row = document.createElement('div'); row.className = 'trow'; T.appendChild(row);
      for (const [i, name, img] of opts) {
        const bt = document.createElement('div'); bt.className = 'mapt teamt' + (i === tm ? ' sel' : '');
        bt.innerHTML = `<img src="assets/teams/${img}.jpg" alt=""><span>${name}</span>`;
        bt.addEventListener('click', () => { this.view.team = i; localStorage.setItem('bleedout.view', JSON.stringify(this.view)); this.renderView(); });
        row.appendChild(bt);
      }
      const bl = document.createElement('div'); bl.className = 'blurb';
      const foes = F && (F[tm].vs ? [].concat(F[tm].vs).map(id => F.find(f => f.id === id)) : F.filter(f => f !== F[tm]));
      bl.textContent = F ? `${F[tm].blurb} · against ${foes.map(f => f.name).join(' or ')}` : 'on forest, jungle and desert: the first or second side';
      T.appendChild(bl);
    }
    $('fovcamval').textContent = `${this.view.fov}°`; $('fovvmval').textContent = `${this.view.vmfov}°`;
    $('rscaleval').textContent = `${Math.round((this.view.quality ?? 1) * 100)}%`;
    const d = $('dot'); d.style.width = d.style.height = `${this.view.dot}px`;
  }
  onCombat() { this.lastCombat = performance.now() / 1000; }
  msg(text) {
    this.messages.push({ text, t: 2.2 });
    if (this.messages.length > 5) this.messages.shift();
  }
  announce(text) { const el = $('announce'); el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }


  // First person. Mouse turns the gun (aimYaw/aimPitch); the view (yaw/pitch) follows only once the
  // gun leaves the deadzone. Right click raises the sights: the view swings onto the gun, the lens
  // narrows and the deadzone closes up.
  playerInputFP(dt) {
    const pl = this.player, k = this.keys, L = this.look;
    const ads = this.ads;
    if (pl.alive && this.edgeAim) {
      // edge aim: the gun goes where the cursor is in the window; at the edges the view turns
      const px = this.mouse.x, py = this.mouse.y;
      const turn = (v) => { const a = Math.abs(v); return a > EDGE_Z ? Math.sign(v) * Math.min(1, (a - EDGE_Z) / (1 - EDGE_Z)) : 0; };
      // (a cursor that slips out of the window keeps its last place: pushed out past an edge, the
      // view keeps turning that way until it comes back in)
      {
        const tk = 1 - 0.55 * ads, tx = turn(px), ty = turn(py);
        L.yaw -= tx * Math.abs(tx) * EDGE_YAW * tk * dt;
        L.pitch += ty * Math.abs(ty) * EDGE_PITCH * tk * dt;
      }
      L.pitch = clampN(L.pitch, -1.3, 1.3);
      this.fpKick = (this.fpKick || 0) * Math.exp(-dt * 7);
      const sx = EDGE_X * (1 - 0.6 * ads), sy = EDGE_Y * (1 - 0.6 * ads);
      L.aimYaw = L.yaw - clampN(px / EDGE_Z, -1, 1) * sx;
      L.aimPitch = clampN(L.pitch + clampN(py / EDGE_Z, -1, 1) * sy + this.fpKick, -1.3, 1.3);
    } else if (pl.alive) {
      const sens = FP_SENS * (1 - 0.4 * ads);
      L.aimYaw -= this.lookDX * sens; L.aimPitch -= this.lookDY * sens;
      L.aimPitch = clampN(L.aimPitch, -1.3, 1.3);
      const dzX = FP_DZ_X * (1 - ads), dzY = FP_DZ_Y * (1 - ads);
      const ox = wrapA(L.aimYaw - L.yaw), oy = L.aimPitch - L.pitch;
      // a round deadzone with a soft rim: inside it the view drifts after the gun, slowly near the
      // middle and faster toward the rim; past the rim it's dragged along. No hard square to feel.
      if (dzX > 1e-4 && dzY > 1e-4) {
        const r = Math.hypot(ox / dzX, oy / dzY);
        let k = 1 - Math.exp(-dt * 6 * r * r);          // the soft pull, by how far out the gun is
        if (r > 1) k = Math.max(k, 1 - 1 / r);           // never further out than the rim
        L.yaw += ox * k; L.pitch += oy * k;
      } else { L.yaw += ox; L.pitch += oy; }
      if (ads > 0.01) { const s = 1 - Math.exp(-dt * 18 * ads); L.yaw += wrapA(L.aimYaw - L.yaw) * s; L.pitch += (L.aimPitch - L.pitch) * s; }
      L.pitch = clampN(L.pitch, -1.3, 1.3);
    }
    this.lookDX = this.lookDY = 0;
    if (!pl.alive) { pl.moveIntent.set(0, 0, 0); return; }
    const canAds = this.focusHeld && pl.state === 'active' && pl.hasGun && !pl.weapon.melee && !pl.reload;
    this.ads += ((canAds ? 1 : 0) - this.ads) * Math.min(1, dt * 11);
    pl.focus = this.ads;
    // walk where you look
    const fw = (k.w ? 1 : 0) - (k.s ? 1 : 0), st = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const sy = Math.sin(L.yaw), cy = Math.cos(L.yaw);
    const mv = pl.moveIntent.set(-sy * fw + cy * st, 0, -cy * fw - sy * st);
    if (mv.lengthSq() > 1) mv.normalize();
    const crouch = !!(k.control || k.c);
    pl.crouchWant = crouch; pl.fastFall = false; pl.jetUp = pl.jetDown = false; pl.rappelWant = false; pl.climbWant = false;
    // tased: the current's still running through you: slowed right down, the gun jerking in your hands
    const tz = pl.tasedT > 0 ? Math.min(1, pl.tasedT / 1.2) : 0;   // (eases off over its last second)
    pl.speed = (crouch ? 1.9 : 4.2) * (1 - 0.45 * this.ads) * (1 - 0.55 * tz);
    pl.wantHeading = L.yaw + Math.PI;    // the body faces the view
    pl.aiming = true;
    // the eye: over the feet, at standing (or crouched) height, a little forward of the neck
    const eyeH = 1.62 * pl.sc * (1 - 0.3 * (pl.crouchAmt || 0));
    const ey = pl.rootY + eyeH;
    this.fpEyeY = this.fpEyeY == null || Math.abs(this.fpEyeY - ey) > 1.5 ? ey : this.fpEyeY + (ey - this.fpEyeY) * Math.min(1, dt * 16);
    // looking down, the eye slides forward over the chest (the way RDR2 does it) so you see your
    // legs and feet rather than the inside of your own shoulders
    const fwdOff = 0.1 + 0.15 * Math.max(0, -L.pitch);
    this.fpEye.set(pl.root.x - sy * fwdOff, this.fpEyeY - 0.08 * Math.max(0, -L.pitch), pl.root.z - cy * fwdOff);
    // where the gun points, and what's under it
    // the shakes: an offset the aim keeps snapping toward, a new one every few hundredths of a
    // second, with a hard spasm now and then (an offset, so you can't simply steer against it)
    const Z = this.tzJit || (this.tzJit = { y: 0, p: 0, ty: 0, tp: 0, n: 0 });
    if (tz > 0) {
      if ((Z.n -= dt) <= 0) {
        Z.n = rand(0.03, 0.09);
        const big = Math.random() < 0.12 ? 2.6 : 1;
        Z.ty = (Math.random() - 0.5) * 0.13 * big; Z.tp = (Math.random() - 0.5) * 0.11 * big;
      }
    } else Z.ty = Z.tp = 0;
    { const kz = 1 - Math.exp(-dt * 30); Z.y += (Z.ty * tz - Z.y) * kz; Z.p += (Z.tp * tz - Z.p) * kz; }
    const ay = L.aimYaw + Z.y, ap = L.aimPitch + Z.p;
    const d = _ad.set(-Math.sin(ay) * Math.cos(ap), Math.sin(ap), -Math.cos(ay) * Math.cos(ap));
    const r = _ar.set(Math.cos(ay), 0, -Math.sin(ay)), u = _au.crossVectors(r, d);
    let t = 60;
    const eh = this.env.raycast(this.fpEye, d, t); if (eh) t = eh.t;
    for (const c of this.characters) { if (c === pl) continue; const h = c.raycast(this.fpEye, d, t); if (h && h.t < t) t = h.t; }
    pl.aimPoint.copy(this.fpEye).addScaledVector(d, Math.max(3, t));
    // the view model: the gun hand at the hip of the view, or up on the sights
    const hand = pl.fpHand || (pl.fpHand = new THREE.Vector3());
    const twoH = pl.weapon?.twoHanded;
    hand.copy(this.fpEye)
      // held the way people really carry them: low, and in toward the middle of the chest
      .addScaledVector(d, THREE.MathUtils.lerp(twoH ? 0.38 : 0.44, twoH ? 0.34 : 0.5, ads))
      .addScaledVector(r, THREE.MathUtils.lerp(twoH ? 0.06 : 0.075, 0, ads))
      .addScaledVector(u, THREE.MathUtils.lerp(twoH ? -0.2 : -0.215, -0.1, ads));
    // walking bob
    const bob = Math.min(1, pl.rootVel.length() / 4) * (pl.airborne ? 0 : 1) * (1 - 0.7 * ads);
    this.fpBobT = (this.fpBobT || 0) + dt * pl.rootVel.length() * 2.1;
    hand.addScaledVector(u, Math.abs(Math.sin(this.fpBobT)) * -0.012 * bob).addScaledVector(r, Math.sin(this.fpBobT) * 0.01 * bob);
    if (tz > 0) hand.addScaledVector(r, Z.y * 0.35 + rand(-0.006, 0.006) * tz).addScaledVector(u, Z.p * 0.35 + rand(-0.006, 0.006) * tz);
    (this.fpAimDir || (this.fpAimDir = new THREE.Vector3())).copy(d);
    // recoil: a stiff spring on the view model (back, up, muzzle flip, twist), stepped finely
    const V = this.vmKick || (this.vmKick = { b: 0, u: 0, p: 0, s: 0, vb: 0, vu: 0, vp: 0, vs: 0 });
    for (let n = Math.min(8, Math.ceil(dt / 0.004)), i = 0, h = dt / Math.max(1, n); i < n; i++) {
      for (const [x, v] of [['b', 'vb'], ['u', 'vu'], ['p', 'vp'], ['s', 'vs']]) {
        V[v] += (-340 * V[x] - 24 * V[v]) * h; V[x] += V[v] * h;
      }
    }
    V.b = clampN(V.b, -0.05, 0.2); V.p = clampN(V.p, -0.2, 0.6); V.u = clampN(V.u, -0.06, 0.08); V.s = clampN(V.s, -0.25, 0.25);
    if (!Number.isFinite(V.b + V.p + V.u + V.s + V.vb + V.vp + V.vu + V.vs)) Object.assign(V, { b: 0, u: 0, p: 0, s: 0, vb: 0, vu: 0, vp: 0, vs: 0 });
    hand.addScaledVector(d, -V.b).addScaledVector(u, V.u);
    const va = _v2.copy(d).multiplyScalar(Math.cos(V.p)).addScaledVector(u, Math.sin(V.p)).addScaledVector(r, V.s).normalize();
    // melee in first person: a click swings it (wind up to the right, cut across and down to the left)
    const w = pl.weapon;
    if (this.fpSwing) {
      const S = this.fpSwing; S.t += dt;
      const f = S.t / S.T;
      // the stun gun: at the end of the jab, whoever's right in front of the prongs gets it
      if (S.zap && !S.zapDone && f > 0.5) {
        S.zapDone = true;
        // (a small cone, not one exact line: it only has to touch them)
        let best = null, bd = null;
        for (const [oy, op] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) {
          const rd = d.clone().addScaledVector(r, oy).addScaledVector(u, op).normalize();   // (_v2 holds the weapon aim here)
          for (const c of this.characters) { if (c === pl || !c.alive) continue; const h = c.raycast(this.fpEye, rd, 1.6); if (h && (!best || h.t < best.t)) { best = h; bd = rd; } }
        }
        const eh = best && this.env.raycast(this.fpEye, bd, best.t);
        if (best && !eh && !(pl.stunT > 0)) {
          best.point = this.fpEye.clone().addScaledVector(bd, best.t);
          pl.stunT = w.recharge;
          pl.meleeHits?.set(best.char, 0.5);
          best.char.applyHit(best, bd, w, 0.3);
          best.char.tase(3.2, bd);
          this.audio.play('zap', 1, best.point);
          this.gunfire.spark(best.point, _v.copy(bd).negate(), 16, 1.2);
          this.msg('TASED');
        }
      }
      if (f >= 1) this.fpSwing = null;
      else {
        const stab = S.stab, ease = (x) => x * x * (3 - 2 * x);
        let a, rx, uy, fwd;   // a: 0 rest .. 1 wound up .. 2 follow-through
        if (f < 0.3) a = ease(f / 0.3); else if (f < 0.55) a = 1 + ease((f - 0.3) / 0.25); else a = 2 - 2 * ease((f - 0.55) / 0.45);
        if (stab) { rx = 0.12 - 0.08 * Math.min(a, 1); uy = -0.12 + 0.06 * Math.min(a, 1); fwd = a <= 1 ? -0.14 * a : -0.14 + 0.42 * (a - 1); if (f >= 0.55) fwd = 0.28 * (1 - ease((f - 0.55) / 0.45)); }
        // (kept well out in front: pulled in close, the arm fills the screen)
        else if (a <= 1) { rx = 0.15 + 0.15 * a; uy = -0.17 + 0.15 * a; fwd = 0.04 * a; }
        else { const b = a - 1; rx = 0.3 - 0.6 * b; uy = -0.02 - 0.28 * b; fwd = 0.04 + 0.16 * b; }
        if (f >= 0.55 && !stab) { const b = 1 - ease((f - 0.55) / 0.45); rx = 0.15 + (-0.3 - 0.15) * b; uy = -0.17 + (-0.3 + 0.17) * b; fwd = 0.2 * b; }
        hand.copy(this.fpEye).addScaledVector(d, 0.42 + fwd).addScaledVector(r, rx).addScaledVector(u, uy);
        // the weapon points up and back while wound up, then cuts across
        if (!stab) va.copy(d).addScaledVector(u, 1.6 * (uy + 0.05)).addScaledVector(r, 1.4 * rx).normalize();
      }
    }
    // reloading, and working a bolt: the gun comes down and in and cants over to show its side, and
    // the off hand does the work (see fpPose, which moves it). S.lh says what the hand's doing.
    {
      const RL = pl.reload, S = this.rlAnim || (this.rlAnim = { e: 0, roll: 0 });
      let want = 0, roll = 0;
      S.lh = null;
      if (RL && RL.kind === 'mag') {
        want = Math.min(1, RL.t / 0.2, (RL.T - RL.t) / 0.25); roll = 0.55;
        S.lh = { kind: 'mag', f: RL.t / RL.T, empty: RL.empty };
        // the old magazine falls out as it's pulled (a revolver's are speedloaders: nothing drops)
        if (!RL.dropped && RL.t > RL.T * 0.22 && !w.revolver) { RL.dropped = true; this.dropMag(pl, w); }
      } else if (RL) {
        want = Math.min(1, RL.t / 0.2); roll = 0.7;
        const st = RL.next - w.singleT;
        S.lh = { kind: 'single', p: Math.min(1, Math.max(0, (RL.t - st) / w.singleT)), done: RL.rack };
        if (RL.rack) S.lh = null;   // (the bolt or pump's worked: see boltA)
      }
      if (pl.boltA != null) {   // working the action: a short cant, hand to the handle, back, forward
        pl.boltA += dt / (w.bolt ? 0.55 : 0.4);
        if (pl.boltA >= 1 || !w.magSize) pl.boltA = null;
        else { want = Math.max(want, 0.45 * Math.sin(Math.PI * pl.boltA)); roll = Math.max(roll, 0.3); S.lh = { kind: 'bolt', p: pl.boltA }; }
      }
      S.e += (want - S.e) * Math.min(1, dt * 12);
      S.roll += (roll - S.roll) * Math.min(1, dt * 10);
      const e = S.e;
      pl.fpRoll = S.roll * e;
      if (e > 0.001) {
        // (in toward the middle and out a little, the muzzle swung up and off to the left, so the
        // side of the gun and its magazine well are in view, and both hands with it)
        const one = !w.twoHanded;   // (a handgun comes up higher: its magazine goes in through the grip)
        hand.addScaledVector(u, (one ? 0.03 : -0.02) * e).addScaledVector(r, (one ? -0.08 : -0.12) * e).addScaledVector(d, (one ? 0.12 : 0.1) * e);
        va.addScaledVector(r, -0.45 * e).addScaledVector(u, 0.35 * e).normalize();
      }
    }
    (pl.fpAim || (pl.fpAim = new THREE.Vector3())).copy(va);
    (pl.fpTip || (pl.fpTip = new THREE.Vector3())).copy(hand).addScaledVector(va, 0.6);
    // spread bloom: sustained fire (fading), moving, in the air; aiming down the sights tightens it
    this.fpHeat = (this.fpHeat || 0) * Math.exp(-dt * 4.5);
    this.fpFiring = (this.fpFiring || 0) * Math.exp(-dt * 5);
    // the punch snaps back fast (faster the further out it is)
    if (this.fpPunch) for (const a of ['p', 'y']) { const v = this.fpPunch[a]; this.fpPunch[a] = v - Math.sign(v) * Math.min(Math.abs(v), dt * (0.25 + Math.abs(v) * 9)); }
    pl.extraSpread = (this.fpHeat + Math.min(1, pl.rootVel.length() / 4.2) * 0.022 + (pl.airborne ? 0.035 : 0)) * (1 - 0.6 * ads);
    if (this.mouseDown && pl.state === 'active' && w.melee && !this.firedThisPress && !this.fpSwing && pl.cooldown <= 0 && (document.pointerLockElement || this.edgeAim)) {
      this.firedThisPress = true;
      // (the stun gun jabs straight out, prongs first)
      this.fpSwing = { t: 0, T: w.stun ? 0.34 : w.blunt || (w.len || 0.4) > 0.45 ? 0.46 : 0.34, stab: w.stun || (!w.blunt && (w.len || 0.4) <= 0.35), zap: !!w.stun };
      pl.cooldown = Math.max(pl.cooldown, (w.cd || 0.35) * 0.6);
      this.audio.play('swing', 0.8);
      // charged, it crackles across the prongs whether or not it finds anyone
      if (w.stun) {
        if (!(pl.stunT > 0)) { this.audio.play('zap', 0.55, pl.fpTip); this.gunfire.spark(pl.fpTip, this.fpAimDir, 6, 0.5); }
      }
    }
    // run dry and it reloads by itself once you let go of the trigger (and the action's ready)
    if (w.magSize && !pl.reload && !this.mouseDown && pl.cooldown <= 0 && !(pl.boltT > 0) && pl.state === 'active') { const A = this.ammoOf(w.key); if (A.mag <= 0 && A.res > 0) this.startReload(pl); }
    // manual bolt: with a spent case in the chamber, a click works the bolt instead of firing
    if (w.bolt && pl.boltNeeded && this.mouseDown && !this.firedThisPress && !pl.reload && pl.cooldown <= 0 && pl.state === 'active') {
      pl.boltNeeded = false; this.firedThisPress = true; pl.cooldown = 0.45; pl.boltA = 0;
      this.audio.play('bolt', 0.9, pl.root);
      if (this.vmKick) { this.vmKick.vs += 4; this.vmKick.vu -= 0.6; this.vmKick.vb += 0.8; }
    }
    // a pull of the trigger stops a round-by-round reload (if there's one in)
    if (this.mouseDown && !this.firedThisPress && pl.reload?.kind === 'single' && w.magSize && this.ammoOf(w.key).mag > 0) {
      if (pl.reload.empty && !pl.reload.rack) { this.audio.play(w.bolt ? 'bolt' : 'rack', 1, pl.root); pl.boltA = 0; }
      pl.reload = null; pl.cooldown = Math.max(pl.cooldown, 0.25); this.firedThisPress = true;
    }
    // fire
    if (this.mouseDown && pl.hasGun && w.spinup && pl.state === 'active') pl.spinHeld = 0.12;
    if (pl.spin > 0.05 && Math.random() < pl.spin * 0.5) this.audio.play('spin', 0.3 * pl.spin);
    if (this.mouseDown && (document.pointerLockElement || this.edgeAim) && pl.canFire() && !pl.boltNeeded && pl.state === 'active' && !w.melee && (w.auto || !this.firedThisPress)) {
      this.fireWeapon(pl);
      this.firedThisPress = true;
    }
  }


  physics(dt) {
    this.acc += dt;
    let steps = 0;
    const chars = this.characters;
    while (this.acc >= H && steps < 5) {
      // the pose before this step, so drawing can blend between the last two (see smoothPose)
      for (const c of chars) for (const pt of c.particles) (pt.ip || (pt.ip = new THREE.Vector3())).copy(pt.p);
      for (const pr of this.props) for (const pt of pr.parts || []) (pt.ip || (pt.ip = new THREE.Vector3())).copy(pt.p);
      for (const c of chars) c.substep(this.env);
      for (const pr of this.props) pr.substep(this.env);
      // body vs body
      for (let i = 0; i < chars.length; i++) for (let j = i + 1; j < chars.length; j++) {
        const a = chars[i], b = chars[j];
        if (a.pelvis.distanceToSquared(b.pelvis) > 9 && !a.severed.size && !b.severed.size) continue;
        collideBodies(a.particles, b.particles);
      }
      this.acc -= H; steps++;
    }
    if (steps === 5) this.acc = 0;
    // a blown-up simulation (NaN) would poison the camera and every draw: drop that body instead
    if (steps) for (const c of [...chars]) {
      if (!c.broken()) continue;
      console.warn('physics blew up for', c.isPlayer ? 'the player' : 'an NPC', '- recovering');
      if (c === this.player) { const s = this.lastGood || this.env.start; c.rebuild(s.x, s.y ?? 0, 0.15); }
      else { c.dispose(); this.characters.splice(this.characters.indexOf(c), 1); this.brains = this.brains.filter(b => b.c !== c && b.char !== c && b.body !== c); }
    }
    // too many bodies: clear the oldest, off-screen ones first
    if (steps) {
      const dead = chars.filter(c => !c.isPlayer && !c.alive && c !== this.player?.embed?.victim);
      if (dead.length > 15) {
        dead.sort((a, b) => (this.onScreen(a, 0.1) - this.onScreen(b, 0.1)) || (a.diedAt || 0) - (b.diedAt || 0));
        for (const c of dead.slice(0, dead.length - 15)) { c.dispose(); this.characters.splice(this.characters.indexOf(c), 1); this.brains = this.brains.filter(b => b.c !== c && b.char !== c && b.body !== c); }
      }
    }
    const pl = this.player;
    if (pl && pl.alive && pl.standing && !pl.airborne) (this.lastGood || (this.lastGood = { x: 0, y: 0 })).x = pl.root.x, this.lastGood.y = pl.rootY;
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    // fullscreen / monitor switches don't always fire 'resize' (ultrawide alt+enter): check every frame
    if (this._size !== `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`) this.resize();
    if (this.contextLost) return;
    const tF = performance.now();
    if (!this.perfAcc) this.perfReset(tF);
    { const g = now - this.last, A = this.perfAcc; A.gap += g; if (g > A.worst) A.worst = g; if (g > 1000 / 45) A.spikes++; }
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    $('music').style.display = !this.running || this.paused || $('gameover').style.display === 'flex' ? 'block' : 'none';
    if (!this.running || this.paused) { this.music.setRate(1); this.render(real); this.perfReset(performance.now()); return; }
    // slow motion
    const pl = this.player;
    const wantSlow = (this.keys.shift && this.slowmo > 0.1 && pl.alive) || (this.over && this.overTime < 2.5);
    const target = wantSlow ? 0.28 : 1;
    this.timeScale += (target - this.timeScale) * Math.min(1, real * 8);
    if (this.keys.shift && pl.alive && this.slowmo > 0) this.slowmo = Math.max(0, this.slowmo - real);
    else this.slowmo = Math.min(5, this.slowmo + real * 0.35);
    this.audio.setRate(0.6 + 0.4 * this.timeScale);
    this.music.setRate(0.6 + 0.4 * this.timeScale);
    // music swells on an envelope with the fighting: full in combat, settling back after it
    {
      const since = performance.now() / 1000 - (this.lastCombat ?? -99);
      let near = false;
      if (pl) for (const c of this.characters) if (!c.isPlayer && c.alive && c.conscious && Math.abs(c.root.x - pl.root.x) < 16) { near = true; break; }
      this.music.setIntensity(since < 5 ? 1 : near ? 0.62 : 0.42, real);
    }
    // reverb follows the space around you: low headroom (under a catwalk) is drier and darker
    if (pl) {
      let ceil = this.env.height;
      const hy = pl.rootY + 1.6;
      for (const b of this.env.boxes) if (pl.root.x > b.min.x && pl.root.x < b.max.x && b.min.y > hy && b.min.y < ceil) ceil = b.min.y;
      this.audio.setEnclosure(Math.min(1, Math.max(0, (ceil - hy) / 3.5)));
    }
    const dt = real * this.timeScale;

    this.playerInputFP(dt);
    for (const b of this.brains) b.update(dt);
    for (const c of this.characters) c.update(dt);
    // standing characters don't overlap
    for (let i = 0; i < this.characters.length; i++) for (let j = i + 1; j < this.characters.length; j++) {
      const a = this.characters[i], b = this.characters[j];
      if (!a.standing || !b.standing) continue;
      const dx = b.root.x - a.root.x, dz = b.root.z - a.root.z, d = Math.hypot(dx, dz), m = 0.55;
      if (d < m && d > 1e-5) { const f = (m - d) / d * 0.5; a.root.x -= dx * f; a.root.z -= dz * f; b.root.x += dx * f; b.root.z += dz * f; }
    }
    const tP = performance.now();
    this.physics(dt);
    for (const c of this.characters) c.postPhysics(dt);
    const tB = performance.now();
    this.blood.update(dt, this.camera);
    this.perfAcc.physics += tB - tP; this.perfAcc.blood += performance.now() - tB;
    this.gunfire.update(dt);
    this.fx.update(dt);
    this.updateTriggers(dt);
    this.updateLoose(dt);
    this.updateMedkits(dt);
    for (const pr of this.props) pr.update(dt);

    // waves
    if (this.spawnQueue.length) {
      this.spawnTimer -= dt;
      const alive = this.characters.filter(c => !c.isPlayer && c.alive && c.conscious).length;
      const cap = Math.min(9, 3 + this.wave);
      if (this.spawnTimer <= 0 && alive < cap) { this.spawn(this.spawnQueue.shift()); this.spawnTimer = rand(2.5, 4.5); }
    } else if (pl.alive && this.threats() === 0) {
      this.waveClearT += real;
      if (this.waveClearT > 1 && !this.clearSaid) { this.clearSaid = true; this.announce('CLEAR'); }
      if (this.waveClearT > 4.5) { this.waveClearT = 0; this.clearSaid = false; this.nextMap(); }
    }
    if (this.over) { this.overTime += real; if (this.overTime > 2.2) { $('gameover').style.display = 'flex'; $('final').textContent = `wave ${this.wave} · ${this.stats.kills} kills · ${this.stats.headshots} headshots · ${this.stats.severed} limbs`; } }

    // heartbeat audio when the player is losing blood
    if (pl.alive) {
      const beat = Math.floor(pl.heartPhase);
      if (beat !== this.lastBeat) { this.lastBeat = beat; const loss = 1 - pl.blood / pl.bloodMax; if (loss > 0.2) this.audio.play('heart', Math.min(1, (loss - 0.2) * 3)); }
    }
    this.audio.listener = pl.root;
    this.render(real);
    this.perfAcc.frame += performance.now() - tF; this.perfAcc.n++; this.perfTick(performance.now());
  }

  // Physics runs at a fixed 120 steps a second; the screen refreshes at its own rate (60, 144, 165...),
  // so some frames see a step and some don't. Drawing the raw pose would judder: instead bodies and
  // loose objects are drawn blended between the last two steps by how far we are into the next one.
  // on=true swaps the blended pose in for drawing, on=false puts the real one back.
  smoothPose(on) {
    const a = Math.min(1, Math.max(0, this.acc / H));
    const each = (pt) => {
      if (!pt.ip) return;
      if (on) {
        (pt.sp || (pt.sp = new THREE.Vector3())).copy(pt.p);
        if (pt.ip.distanceToSquared(pt.p) < 1) pt.p.lerpVectors(pt.ip, pt.sp, a);   // (not across a teleport)
      } else pt.p.copy(pt.sp);
    };
    for (const c of this.characters) for (const pt of c.particles) each(pt);
    for (const pr of this.props) if (!pr.float) for (const pt of pr.parts || []) each(pt);
  }

  // first person: the arms are drawn straight from this frame's aim, not from the physics pose
  // (which runs at its own rate and trails the springs pulling it): shoulders fixed under the eye,
  // the gun hand exactly where the view model wants it, the support hand on the fore-end, elbows by
  // two-bone IK. Only the drawn pose changes; smoothPose(false) puts the real one back afterwards.
  fpPose(pl) {
    const p = pl.particles, sc = pl.sc, L = this.look, w = pl.weapon;
    const sev = (n) => pl.severed.has(n);
    const armOk = (s) => !pl.armOut?.[s] && !sev(s ? 'rUpperArm' : 'lUpperArm') && !sev(s ? 'rForearm' : 'lForearm');
    if (!armOk(1) || p[P.RHA].detached || !pl.fpAim) return;
    if (!pl._armLen) {
      const len = (a, b) => { const c = pl.constraints.find(c => (c.a === p[a] && c.b === p[b]) || (c.a === p[b] && c.b === p[a])); return c ? c.rest : 0.27 * sc; };
      pl._armLen = [len(P.RSH, P.REL), len(P.REL, P.RHA), len(P.LSH, P.LEL), len(P.LEL, P.LHA)];
    }
    const sy = Math.sin(L.yaw), cy = Math.cos(L.yaw);
    const right = _fr.set(cy, 0, -sy), fwd = _ff.set(-sy, 0, -cy);
    const shY = (this.fpEyeY ?? pl.rootY + 1.6 * sc) - 0.25 * sc;
    const a = pl.fpAim;
    const ik = (si, ei, hi, l1, l2, side) => {
      const S = p[si].p, Hh = p[hi].p, E = p[ei].p;
      _fd.subVectors(Hh, S);
      let d = _fd.length();
      const max = (l1 + l2) * 0.995;
      if (d > max) { S.addScaledVector(_fd, (d - max) / d); _fd.subVectors(Hh, S); d = max; }
      d = Math.max(d, Math.abs(l1 - l2) + 1e-3, 1e-3);
      _fd.multiplyScalar(1 / d);
      const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
      // elbows hang down and a little out
      _fp.set(0, -1, 0).addScaledVector(right, 0.55 * side).addScaledVector(fwd, -0.2);
      _fp.addScaledVector(_fd, -_fp.dot(_fd));
      if (_fp.lengthSq() < 1e-6) _fp.copy(right).multiplyScalar(side);
      _fp.normalize();
      E.copy(S).addScaledVector(_fd, x).addScaledVector(_fp, h);
    };
    // gun arm
    p[P.RSH].p.set(pl.root.x, shY, pl.root.z).addScaledVector(right, 0.19 * sc).addScaledVector(fwd, -0.02 * sc);
    p[P.RHA].p.copy(pl.fpHand);
    ik(P.RSH, P.REL, P.RHA, pl._armLen[0], pl._armLen[1], 1);
    // off arm
    if (!armOk(0) || p[P.LHA].detached) return;
    p[P.LSH].p.set(pl.root.x, shY, pl.root.z).addScaledVector(right, -0.19 * sc).addScaledVector(fwd, -0.02 * sc);
    const freeL = !pl.clutch;
    const both = freeL && (w.twoHanded || (w.melee ? pl.twoHandMelee : pl.twoHand) || (pl.focus || 0) > 0.3);
    const up = _fu.crossVectors(right, a).normalize();   // the gun's own up
    const LH = p[P.LHA].p;
    if (both && w.melee) LH.copy(pl.fpHand).addScaledVector(a, w.invisible ? -0.04 * sc : -0.1 * sc).addScaledVector(right, -0.04 * sc);
    else if (both && w.twoHanded) LH.copy(pl.fpHand).addScaledVector(a, 0.28 * sc).addScaledVector(up, -0.025 * sc);
    else if (both) LH.copy(pl.fpHand).addScaledVector(a, 0.03 * sc).addScaledVector(up, -0.035 * sc).addScaledVector(right, -0.03 * sc);
    else LH.copy(p[P.LSH].p).addScaledVector(fwd, 0.12 * sc).addScaledVector(right, 0.03 * sc).add(_fd.set(0, -(pl._armLen[2] + pl._armLen[3]) * 0.85, 0));
    this.reloadHand(pl, LH, a, up, right, fwd, sc, freeL);
    ik(P.LSH, P.LEL, P.LHA, pl._armLen[2], pl._armLen[3], -1);
  }
  // the off hand through a reload: to the magazine, down to the pouch, back with a fresh one and up
  // into the well (and over to rack it if it ran dry); or round after round into the gun; or to the
  // bolt and back. Keyframes are points on the gun (along it, its up, its right) or at the belt.
  reloadHand(pl, LH, a, up, right, fwd, sc, freeL) {
    const S = this.rlAnim, w = pl.weapon, props = this.rlProps || (this.rlProps = this.makeReloadProps());
    props.mag.visible = props.round.visible = false;
    if (!S || !S.lh || !freeL || !S.e) return;
    const H = pl.fpHand, upG = _rv1.copy(up).applyAxisAngle(a, pl.fpRoll || 0), rG = _rv2.crossVectors(a, upG).normalize();
    const G = (fa, fu, fr) => new THREE.Vector3().copy(H).addScaledVector(a, fa * sc).addScaledVector(upG, fu * sc).addScaledVector(rG, fr * sc);
    const rest = LH.clone(), twoH = !!w.twoHanded, L = S.lh;
    const pouch = new THREE.Vector3().copy(p0(pl)).addScaledVector(fwd, 0.2 * sc).addScaledVector(right, 0.02 * sc); pouch.y -= 0.42 * sc;
    function p0(pl) { return pl.particles[P.LSH].p; }
    const sm = (x) => x * x * (3 - 2 * x);
    const path = (k, f) => {   // [[f, point], ...] -> the point at f, eased between keys
      if (f <= k[0][0]) return k[0][1];
      for (let i = 1; i < k.length; i++) if (f <= k[i][0]) { const s = sm((f - k[i - 1][0]) / Math.max(1e-4, k[i][0] - k[i - 1][0])); return k[i - 1][1].clone().lerp(k[i][1], s); }
      return k[k.length - 1][1];
    };
    let out, f;
    if (L.kind === 'mag') {
      f = L.f;
      const well = twoH ? G(0.14, -0.1, -0.01) : G(-0.015, -0.13, -0.01), low = well.clone().addScaledVector(upG, -0.06 * sc);
      const handle = w.bolt ? G(-0.02, 0.03, 0.07) : twoH ? G(0.0, 0.06, 0.03) : G(-0.05, 0.06, 0.0);
      const back = handle.clone().addScaledVector(a, -0.09 * sc);
      const k = [[0, rest], [0.1, well], [0.18, well], [0.34, pouch], [0.44, pouch], [0.58, low], [0.64, well]];
      if (L.empty) k.push([0.76, handle], [0.83, handle], [0.88, back], [0.92, handle], [1, rest]); else k.push([0.85, rest], [1, rest]);
      out = path(k, f);
      if (f > 0.12 && f < 0.64 && !w.revolver) {   // the magazine in the hand
        const m = props.mag, big = twoH;
        m.scale.set(big ? 0.032 : 0.024, big ? 0.17 : 0.11, big ? 0.07 : 0.035);
        m.position.copy(out).addScaledVector(upG, (big ? 0.06 : 0.04) * sc);
        _rm.makeBasis(rG, upG, a); m.quaternion.setFromRotationMatrix(_rm); m.visible = true;
      }
    } else if (L.kind === 'single') {
      f = L.p;
      const tube = /shotgun|ithaca|trench97/.test(w.key);
      const port = tube ? G(0.2, -0.07, 0) : G(0.07, 0.06, -0.03), below = tube ? G(0.12, -0.22, -0.1) : G(0.02, -0.12, -0.15);
      out = path([[0, port], [0.35, below], [0.5, below], [0.92, port], [1, port]], f);
      if (f > 0.4) {
        const m = props.round;
        m.material = tube ? props.shellMat : props.brassMat;
        m.scale.set(tube ? 0.022 : 0.008, tube ? 0.07 : 0.06, tube ? 0.022 : 0.008);
        m.position.copy(out).addScaledVector(upG, 0.02 * sc);
        _rm.makeBasis(rG, a, upG.clone().negate()); m.quaternion.setFromRotationMatrix(_rm); m.visible = true;
      }
    } else {
      f = L.p;
      const handle = w.bolt ? G(-0.02, 0.03, 0.07) : twoH ? G(0.0, 0.06, 0.03) : G(-0.05, 0.06, 0.0);
      const back = handle.clone().addScaledVector(a, -0.1 * sc).addScaledVector(upG, (w.bolt ? 0.03 : 0) * sc);
      out = path([[0, rest], [0.28, handle], [0.5, back], [0.7, handle], [1, rest]], f);
    }
    LH.copy(rest).lerp(out, Math.min(1, S.e * 1.4));
  }
  makeReloadProps() {
    const mk = (geo, col) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.4 })); m.layers.set(1); m.visible = false; this.scene.add(m); return m; };
    const mag = mk(new THREE.BoxGeometry(1, 1, 1), 0x1c1d20);
    const round = mk(new THREE.CylinderGeometry(1, 1, 1, 8), 0xb08a3a);
    return { mag, round, brassMat: round.material, shellMat: new THREE.MeshStandardMaterial({ color: 0x9b2018, roughness: 0.5 }) };
  }
  // the spent magazine, let go of: it tumbles to the floor and lies there
  dropMag(pl, w) {
    const twoH = !!w.twoHanded;
    const m = new THREE.Mesh(new THREE.BoxGeometry(twoH ? 0.032 : 0.024, twoH ? 0.17 : 0.11, twoH ? 0.07 : 0.035), new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.6, metalness: 0.4 }));
    m.position.copy(pl.fpHand || pl.root).addScaledVector(pl.fpAim || _v.set(0, 0, 0), twoH ? 0.14 : 0).y -= 0.12;
    m.castShadow = true; this.scene.add(m);
    this.addLoose(m, new THREE.Vector3(rand(-0.4, 0.4), -0.5, rand(-0.4, 0.4)).add(pl.rootVel), 0.03);
  }

  render(real) {
    const pl = this.player;
    this.smoothPose(true);
    if (this.fp && pl.alive && !this.thirdPerson && pl.fpHand && pl.state === 'active' && pl.hasGun) this.fpPose(pl);
    this.blood.trailReset();
    for (const c of this.characters) c.sync();
    this.blood.trailEnd();
    for (const pr of this.props) {
      if (pr.float) this.floatProp(pr, real);
      pr.sync();
      if (pr.float) {
        _qf.setFromAxisAngle(_up, pr.float.t * 1.6);
        pr.mesh.quaternion.premultiply(_qf);
        pr.mesh.position.sub(pr._spinC).applyQuaternion(_qf).add(pr._spinC);
      }
    }
    this.placeLamps();
    if (this.running) { this.renderFP(real); return; }
    // title screen: a slow look round the empty arena from the middle
    const cam = this.camera, t = (this.titleT = (this.titleT || 0) + real * 0.06);
    if (Math.abs(cam.fov - 70) > 0.01) { cam.fov = 70; cam.updateProjectionMatrix(); }
    cam.position.set(Math.sin(t * 0.7) * 2, 1.7, Math.cos(t * 0.5) * 2);
    cam.rotation.set(-0.06, t, 0, 'YXZ');
    for (const id of ['dot', 'xhair', 'bodycamosd']) $(id).style.display = 'none';
    document.body.classList.remove('ingame');
    this.laser.visible = false; this.aimDot.visible = false;
    this.vmLayers(false);
    this.bodycamTick(real);
    this.draw();
    this.hud(real);
    this.smoothPose(false);
  }

  // first person: your arms and gun go on layer 1 and are drawn in a second pass over the world,
  // with their own field of view (and never poking into walls). Lights must shine on layer 1 too.
  vmLayers(on) {
    const pl = this.player;
    const set = (o) => o.traverse(c => { if (on) c.layers.set(1); else c.layers.set(0); });
    if (on) {
      for (const e of pl.meshes) set(e.m);
      if (pl.gunMesh) set(pl.gunMesh);
      if ((this._lightT = (this._lightT || 0) - 1) <= 0) { this._lightT = 60; this.scene.traverse(o => { if (o.isLight) o.layers.enable(1); }); }
      this._vmOn = true;
    } else if (this._vmOn) {
      this._vmOn = false;
      for (const c of this.characters) { for (const e of c.meshes) set(e.m); if (c.gunMesh) set(c.gunMesh); }
    }
  }

  // first-person camera, the crosshair where the barrel really points, and a death cam
  // the first-person crosshair: a centre dot between two curved brackets ( · ), each with a thin
  // contrasting outline; gap = how far the brackets stand off the dot for the current spread (px)
  drawXhair(gap, melee) {
    const v = this.view, S = (v.xsize || 1) * Math.max(1, window.innerHeight / 1080), col = XHAIR_COLORS[v.xcolor % XHAIR_COLORS.length][1];
    const R = Math.round((17 * S + Math.min(160, gap)) * 2) / 2;
    const hollow = !!v.xhollow;
    const key = `${R}|${S}|${col}|${melee ? 1 : 0}|${hollow ? 1 : 0}`;
    if (key === this._xkey) return;
    this._xkey = key;
    const n = parseInt(col.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    const out = lum > 0.6 ? '#000' : '#fff', ow = (v.xsize < 1 ? 1.1 : 1.3) * S;
    // each bracket is a thick curved stroke with round ends (like a parenthesis), drawn twice:
    // the outline colour a little wider underneath, the colour on top
    // (short and stubby, and they stay that way: as the gap opens the arc keeps its length rather
    // than its angle. Small crosshairs get proportionally thinner strokes.)
    const t = S * (5.2 + 1.8 * Math.min(1, Math.max(0, (v.xsize || 1) - 0.5) / 0.7)), a = Math.min(0.6, 10.2 * S / R);
    const ex = R * Math.cos(a), ey = R * Math.sin(a);
    const arc = `M${ex.toFixed(2)} ${(-ey).toFixed(2)} A${R} ${R} 0 0 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
    const H = Math.ceil(R + t + ow * 2 + 2);
    const st = `fill="${col}" stroke="${out}" stroke-width="${(ow * 2).toFixed(2)}" paint-order="stroke"`;
    const under = `fill="none" stroke="${out}" stroke-width="${(t + ow * 2).toFixed(2)}" stroke-linecap="round"`;
    const over = `fill="none" stroke="${col}" stroke-width="${t.toFixed(2)}" stroke-linecap="round"`;
    const x = $('xhair');
    x.setAttribute('width', 2 * H); x.setAttribute('height', 2 * H); x.setAttribute('viewBox', `${-H} ${-H} ${2 * H} ${2 * H}`);
    if (hollow) {
      // hollow: only the outline, in the chosen colour, with see-through insides (cut out with a
      // mask: the wide stroke shows, the narrow one inside it is erased), and a thin dark edge
      // either side so it still reads on bright walls
      const ring = (w, c, m) => `<path d="${arc}" fill="none" stroke="${c}" stroke-width="${w.toFixed(2)}" stroke-linecap="round"${m}/>`;
      const both = (w, c) => ring(w, c, '') + ring(w, c, ' transform="scale(-1,1)"');
      const lw = Math.max(1.4, 1.5 * S), dr = 3.2 * S;
      const shape = (w, c) => (melee ? '' : both(w, c)) + `<circle r="${(dr + w / 2 - t / 2).toFixed(2)}" fill="${c}"/>`;
      const id = 'xm' + (this._xmid = (this._xmid || 0) + 1);
      const mask = (sfx, outer, inner) => `<mask id="${id}${sfx}" maskUnits="userSpaceOnUse" x="${-H}" y="${-H}" width="${2 * H}" height="${2 * H}"><rect x="${-H}" y="${-H}" width="${2 * H}" height="${2 * H}" fill="#000"/>${shape(t + outer, '#fff')}${shape(t + inner, '#000')}</mask>`;
      const full = `<rect x="${-H}" y="${-H}" width="${2 * H}" height="${2 * H}"`;
      x.innerHTML = `<defs>${mask('a', 2 * lw + 2, -2)}${mask('b', 2 * lw, 0)}</defs>` +
        `${full} fill="${out}" mask="url(#${id}a)" opacity="0.55"/>` +
        `${full} fill="${col}" mask="url(#${id}b)"/>`;
      return;
    }
    const br = (m) => `<path d="${arc}" ${under}${m}/><path d="${arc}" ${over}${m}/>`;
    x.innerHTML = (melee ? '' : br('') + br(' transform="scale(-1,1)"')) +
      `<circle r="${(3.2 * S).toFixed(2)}" ${st}/>`;
  }

  renderFP(real) {
    const pl = this.player, L = this.look, cam = this.camera;
    for (let n = Math.min(8, Math.ceil(real / 0.008)), i = 0, h = real / Math.max(1, n); i < n; i++) {
      this.camPunchV.addScaledVector(this.camPunch, -420 * h).multiplyScalar(Math.max(0, 1 - 24 * h));
      this.camPunch.addScaledVector(this.camPunchV, h);
    }
    if (!Number.isFinite(this.camPunch.x + this.camPunch.y + this.camPunchV.x + this.camPunchV.y)) { this.camPunch.set(0, 0, 0); this.camPunchV.set(0, 0, 0); }
    // (the bodycam's lens magnifies the middle: it sees wider to make up for it)
    const baseFov = Math.min(120, (this.view.fov || FP_FOV) + (this.bodycamOn() ? 20 : 0));
    const fov = THREE.MathUtils.lerp(baseFov, baseFov * FP_FOV_ADS / FP_FOV, this.ads);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const d = $('dot');
    if (pl.alive) {
      this.thirdPerson = false;
      cam.position.copy(this.fpEye);
      const sk = this.view.shake ? 1 : 0;
      const shake = this.shake * sk;
      // shake as smooth noise (a few sines out of step), not a fresh random jolt every frame
      const st = (this.shakeT = (this.shakeT || 0) + real * 38);
      const nx = Math.sin(st) * 0.6 + Math.sin(st * 2.31 + 1.7) * 0.4, ny = Math.sin(st * 1.13 + 0.4) * 0.6 + Math.sin(st * 2.77 + 2.9) * 0.4;
      const pu = this.fpPunch || { p: 0, y: 0 };
      // bodycam: the camera's strapped to the chest, not the eyes: it trails the aim a moment, so
      // the gun swings out ahead of it and the view catches up
      let vy = L.yaw, vp = L.pitch;
      {
        const B = this.bcView || (this.bcView = { y: L.yaw, p: L.pitch });
        const kk = 1 - Math.exp(-real * 11);
        B.y += wrapA(L.yaw - B.y) * kk; B.p += (L.pitch - B.p) * kk;
        if (Math.abs(wrapA(L.yaw - B.y)) > 1.2) B.y = L.yaw - Math.sign(wrapA(L.yaw - B.y)) * 1.2;
        vy = B.y; vp = B.p;
      }
      // (shake and jolts at twice their old strength)
      cam.rotation.set(vp + this.camPunch.y * 0.08 * sk + ny * shake * 0.032 + pu.p * sk, vy + this.camPunch.x * 0.08 * sk + nx * shake * 0.032 + pu.y * sk, 0, 'YXZ');
      {
        // a camera on the chest sways and rolls with every step
        const bt = this.fpBobT || 0, mv = Math.min(1, pl.rootVel.length() / 4) * (pl.airborne ? 0.3 : 1);
        cam.rotation.z = Math.sin(bt) * 0.014 * mv;
        cam.rotation.x += Math.abs(Math.cos(bt)) * 0.01 * mv;
        cam.rotation.y += Math.sin(bt * 0.5) * 0.004 * mv;
      }
      this.shake = Math.max(0, this.shake - real * 2.5);
      // crosshair: where the rounds go (the gun's aim, not the camera's), its brackets opening with
      // the spread when it's dynamic
      const ingame = this.running && !this.paused && !this.over;
      document.body.classList.toggle('ingame', ingame);
      const x = $('xhair');
      let show = false;
      if (ingame && this.view.reticle && pl.hasGun && pl.state === 'active') {
        cam.updateMatrixWorld();
        _v2.copy(pl.aimPoint).project(cam);
        if (_v2.z < 1) {
          show = true;
          let sx = (_v2.x + 1) / 2, sy = (_v2.y + 1) / 2;
          if (this.bodycamOn()) [sx, sy] = this.lensInverse(sx, sy);   // (where the fisheye actually draws it)
          x.style.left = `${sx * window.innerWidth}px`; x.style.top = `${(1 - sy) * window.innerHeight}px`;
          // (gone on the sights: you aim down the gun)
          x.style.opacity = String(Math.max(0, 1 - this.ads * 2.5));
          if (this.ads > 0.4) show = false;
          const w = pl.weapon;
          let gap = 0;
          if (this.view.xdyn && !w.melee) {
            // it shows the spread while you're shooting (the weapon's own, and the bloom of sustained
            // fire); at rest, or just moving, it stays closed
            const ang = ((w.spread || 0) * (1 - 0.55 * (pl.focus || 0)) * (this.fpFiring || 0) + (this.fpHeat || 0)) * (1 - 0.6 * this.ads);
            gap = Math.tan(ang) / Math.tan(cam.fov * Math.PI / 360) * window.innerHeight / 2;
          }
          // eased, so the brackets breathe with the spread instead of twitching frame to frame
          this.xGap = this.xGap == null ? gap : this.xGap + (gap - this.xGap) * Math.min(1, real * (gap > this.xGap ? 22 : 9));
          this.drawXhair(this.xGap, w.melee);
        }
      }
      x.style.display = show ? 'block' : 'none';
      d.style.display = 'none';
    } else {
      // dead: the camera pulls out of the body and circles it
      this.thirdPerson = true;
      this.deathCamT = (this.deathCamT || 0) + real;
      const c = pl.pelvis, a = L.yaw + this.deathCamT * 0.25, rr = Math.min(3.2, 0.6 + this.deathCamT * 2);
      _v.set(c.x + Math.sin(a) * rr, Math.min(this.env.height - 0.5, c.y + 0.6 + this.deathCamT * 0.5), c.z + Math.cos(a) * rr);
      this.env.collideCircle(_v, 0.2, 0, 3);
      cam.position.lerp(_v, Math.min(1, real * 4));
      cam.lookAt(c);
      d.style.display = 'none'; $('xhair').style.display = 'none';
      document.body.classList.toggle('ingame', false);
    }
    if (pl.alive) this.deathCamT = 0;
    this.laser.visible = false; this.aimDot.visible = false;
    this.gunfire.placeFP(pl);
    this.vmLayers(pl.alive && !this.thirdPerson);
    this.bodycamTick(real);
    this.draw();
    this.hud(real);
    this.smoothPose(false);
  }

  // ---- bodycam: the first-person view through a cheap chest camera recording to tape. The scene
  // is drawn into an HDR target, then one full-screen pass does the lot: fisheye lens, colour
  // fringing, low resolution with fake compression blocks, line wobble, scanlines, grain, a washed-out
  // grade and dark corners (it does the tone mapping itself, so colours match the normal view)
  bodycamOn() { return true; }   // (it's the only way the game is seen now)
  bodycamPass(bw, bh) {
    let P = this.postFx;
    if (!P) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, src: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, boxes: { value: Array.from({ length: CENSOR_MAX }, () => new THREE.Vector4()) }, nBox: { value: 0 } },
        depthTest: false, depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `
          uniform sampler2D tDiffuse; uniform vec2 res; uniform vec2 src; uniform float time; uniform vec4 boxes[${CENSOR_MAX}]; uniform int nBox; varying vec2 vUv;
          float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
          vec2 lens(vec2 uv){
            // barrel distortion measured against the half-diagonal, so it's the same at any aspect:
            // corners stay corners, the middle is pulled in
            float asp = res.x / res.y; vec2 p = uv * 2.0 - 1.0; p.x *= asp;
            float r2 = dot(p, p) / (asp * asp + 1.0);
            p *= (1.0 + 0.3 * r2 + 0.1 * r2 * r2) / 1.4;
            p.x /= asp; return p * 0.5 + 0.5;
          }
          vec3 tap(vec2 uv){ return texture2D(tDiffuse, uv).rgb; }
          void main(){
            vec2 uv = vUv;
            // tape: each pair of lines wobbles sideways a hair
            float line = floor(gl_FragCoord.y / 2.0);
            uv.x += (hash(vec2(line, floor(time * 30.0))) - 0.5) * 0.0011;
            vec2 d = lens(uv);
            if (d.x < 0.0 || d.x > 1.0 || d.y < 0.0 || d.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
            // censored: the bodies are pixellated out, in square tiles (fine enough to make out a shape) (before the tape and the
            // compression get at it, the way an editor would have done it)
            bool cens = false;
            for (int i = 0; i < ${CENSOR_MAX}; i++) {
              if (i >= nBox) break;
              vec4 b = boxes[i];
              if (d.x > b.x && d.x < b.z && d.y > b.y && d.y < b.w) { cens = true; break; }
            }
            if (cens) { float B = src.y / 80.0; d = (floor(d * src / B) + 0.5) * B / src; }
            // cheap glass: red and blue pulled apart toward the edges
            vec2 c = d - 0.5; vec2 ca = cens ? vec2(0.0) : c * (0.0025 + 0.012 * dot(c, c));
            vec3 col = vec3(tap(d + ca).r, tap(d).g, tap(d - ca).b);
            // compression, faked: the picture's cut into 8x8 blocks (in the camera's own pixels).
            // Colour is one smear per block, and flat areas lose their detail to the block's average,
            // banding into steps, while edges keep theirs.
            vec2 sp = d * src, bc = (floor(sp / 8.0) + 0.5) * 8.0 / src, q4 = 2.5 / src;
            vec3 b0 = tap(bc + vec2(-q4.x, -q4.y)), b1 = tap(bc + vec2(q4.x, -q4.y)), b2 = tap(bc + vec2(-q4.x, q4.y)), b3 = tap(bc + vec2(q4.x, q4.y));
            vec3 bm = (b0 + b1 + b2 + b3) * 0.25;
            float lb = luma(bm), lp = luma(col);
            float busy = clamp((abs(luma(b0) - luma(b3)) + abs(luma(b1) - luma(b2))) / max(0.02, lb) * 1.5, 0.0, 1.0);
            float l = mix(lb + (lp - lb) * 0.35, lp, busy);
            float st = max(0.004, lb * 0.09); l = floor(l / st + 0.5) * st;
            // (half the colour is the pixel's own: all of it from the block turns a thin red line grey
            // and smears its red into squares round it)
            vec3 ch = mix(bm - vec3(lb), col - vec3(lp), 0.5) * 0.95;
            // (kept in proportion to the brightness: a block holding a light would otherwise push its
            // darker pixels' colour below zero and they'd come out navy)
            col = max(vec3(l) + clamp(ch, vec3(-0.8 * l), vec3(1.5 * l + 0.02)), vec3(0.0));
            col = toneMapping(col);
            col = linearToOutputTexel(vec4(col, 1.0)).rgb;
            // grade: drained, lifted blacks, a little green, a little contrast
            float gl = luma(col);
            col = mix(vec3(gl), col, 0.7) * vec3(0.95, 1.03, 0.93);
            col = (col - 0.5) * 1.1 + 0.5;
            col = col * 0.95 + 0.06;
            // scanlines and grain
            col *= 0.93 + 0.07 * sin(gl_FragCoord.y * 1.5708);
            col += (hash(gl_FragCoord.xy + fract(time * 7.13) * 91.7) - 0.5) * 0.085;
            // corners
            vec2 q = (vUv - 0.5) * vec2(res.x / res.y, 1.0);
            col *= mix(0.96, 1.0, smoothstep(1.05, 0.3, length(q) * 1.15));   // (barely: a twentieth of what it was)
            gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
          }`,
      });
      const scene = new THREE.Scene();
      const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; scene.add(q);
      P = this.postFx = { mat, scene, cam: new THREE.Camera(), rt: null };
    }
    // a cheap camera: about 720 lines, whatever the screen
    const k = Math.min(1, 720 / bh), rw = Math.max(64, Math.round(bw * k)), rh = Math.max(64, Math.round(bh * k));
    if (!P.rt || P.rt.width !== rw || P.rt.height !== rh) {
      P.rt?.dispose();
      P.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, depthBuffer: true });
      P.mat.uniforms.tDiffuse.value = P.rt.texture;
    }
    return P;
  }
  // the censor: a screen box (scene uv: x0, y0, x1, y1) round every corpse in view, and round any
  // severed piece, nearest first. Bodies wholly behind a wall are left alone.
  censorBoxes(out) {
    const cam = this.camera, env = this.env, boxes = [];
    cam.updateMatrixWorld(); _v3c.copy(cam.position);
    const P = cam.projectionMatrix.elements, kx = P[0], ky = P[5];
    // each joint is grown by a body's thickness at its own distance (about a torso's half-width),
    // so the box just covers the body and no more
    const box = (pts) => {
      let x0 = 2, y0 = 2, x1 = -2, y1 = -2, front = 0, dist = 1e9, seen = false;
      for (const p of pts) {
        const depth = -_v.copy(p).applyMatrix4(cam.matrixWorldInverse).z;
        if (depth < 0.05) continue;   // (behind the camera)
        _v.copy(p).project(cam);
        front++;
        const R = 0.16, rx = R * kx / depth, ry = R * ky / depth;
        x0 = Math.min(x0, _v.x - rx); x1 = Math.max(x1, _v.x + rx); y0 = Math.min(y0, _v.y - ry); y1 = Math.max(y1, _v.y + ry);
        _dir.subVectors(p, _v3c); const L = _dir.length(); dist = Math.min(dist, L);
        if (!seen && L > 1e-3) { _dir.multiplyScalar(1 / L); const h = env.raycast(_v3c, _dir, L); if (!h || h.t > L - 0.15) seen = true; }
      }
      if (!front || !seen || x1 < -1.1 || x0 > 1.1 || y1 < -1.1 || y0 > 1.1) return;
      boxes.push({ dist, b: [x0 * 0.5 + 0.5, y0 * 0.5 + 0.5, x1 * 0.5 + 0.5, y1 * 0.5 + 0.5] });
    };
    for (const c of this.characters) {
      if (c.removed) continue;
      if (!c.alive) box(c.particles.filter(p => !p.detached).map(p => p.p));
      // severed pieces lie apart from the body: each clump gets its own box
      const loose = c.particles.filter(p => p.detached).map(p => p.p);
      while (loose.length) {
        const seed = loose.pop(), clump = [seed];
        for (let i = loose.length - 1; i >= 0; i--) if (loose[i].distanceTo(seed) < 0.7) clump.push(loose.splice(i, 1)[0]);
        box(clump);
      }
    }
    boxes.sort((a, b) => a.dist - b.dist);
    const n = Math.min(CENSOR_MAX, boxes.length);
    for (let i = 0; i < n; i++) out[i].set(...boxes[i].b);
    return n;
  }

  // the bodycam lens (the same as the shader's): screen uv -> scene uv, and its inverse (by
  // iteration), so the crosshair sits where the distorted picture puts the target
  lens(u, v) {
    const asp = window.innerWidth / window.innerHeight;
    const x = (u * 2 - 1) * asp, y = v * 2 - 1;
    const r2 = (x * x + y * y) / (asp * asp + 1);
    const f = (1 + 0.3 * r2 + 0.1 * r2 * r2) / 1.4;
    return [(x * f / asp) * 0.5 + 0.5, y * f * 0.5 + 0.5];
  }
  lensInverse(tu, tv) {
    let u = tu, v = tv;
    for (let i = 0; i < 12; i++) { const [lu, lv] = this.lens(u, v); u += tu - lu; v += tv - lv; }
    return [u, v];
  }

  // the overlay: recording, a clock, the unit
  bodycamTick(real) {
    const on = this.bodycamOn() && this.running && !this.paused && !this.over;
    const osd = $('bodycamosd');
    osd.style.display = on ? 'block' : 'none';
    this.audio.setBodycam?.(on);
    if (!on) return;
    const now = new Date(), sec = Math.floor(now.getTime() / 1000);
    if (sec !== this._osdSec) {
      this._osdSec = sec;
      const z = (n) => String(n).padStart(2, '0');
      const dt = `${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())} ${z(now.getHours())}:${z(now.getMinutes())}:${z(now.getSeconds())}`;
      osd.innerHTML = `<span class="rec">${sec % 2 ? '●' : '&nbsp;'} REC</span><br>${dt}<br>UNIT 4471-B · CAM 2`;
    }
  }

  // draw over the whole of whatever drawing buffer the browser actually gave us (it can be smaller
  // than asked for); point sprites are sized to that buffer too
  draw() {
    const r = this.renderer, gl = r.getContext(), cv = r.domElement;
    const t0 = performance.now();
    const q = this.running && !this.paused && this.perfAcc && this.gpuTimer();
    const pr = r.getPixelRatio(), bw = gl.drawingBufferWidth || cv.width, bh = gl.drawingBufferHeight || cv.height;
    const post = this.bodycamOn() ? this.bodycamPass(bw, bh) : null;
    // (point sprites are sized in pixels of whatever's drawn to: the bodycam draws smaller)
    const eh = post ? post.rt.height : bh;
    if (bw !== this._bw || eh !== this._bh) {
      this._bw = bw; this._bh = eh;
      this.blood.points.material.uniforms.scale.value = eh * 0.9;
      this.fx.resize(eh);
    }
    r.setViewport(0, 0, bw / pr, bh / pr);
    this.gateLights();
    if (post) r.setRenderTarget(post.rt);
    r.render(this.scene, this.camera);
    if (this._vmOn) {
      const vc = this.vmCam || (this.vmCam = new THREE.PerspectiveCamera(60, 1, 0.01, 12)), cam = this.camera;
      vc.layers.set(1);
      vc.position.copy(cam.position); vc.quaternion.copy(cam.quaternion);
      const f = THREE.MathUtils.lerp(this.view.vmfov || 68, cam.fov, this.ads);
      if (vc.fov !== f || vc.aspect !== cam.aspect) { vc.fov = f; vc.aspect = cam.aspect; vc.updateProjectionMatrix(); }
      const au = r.shadowMap.autoUpdate, ac = r.autoClear;
      r.shadowMap.autoUpdate = false; r.autoClear = false;
      // (a colour background makes three clear the screen on every render: drop it for this pass)
      const bg = this.scene.background; this.scene.background = null;
      r.clearDepth();
      r.render(this.scene, vc);
      this.scene.background = bg;
      r.shadowMap.autoUpdate = au; r.autoClear = ac;
    }
    if (post) {
      r.setRenderTarget(null);
      const u = post.mat.uniforms;
      u.res.value.set(bw, bh); u.time.value = performance.now() / 1000 % 1000; u.src.value.set(post.rt.width, post.rt.height);
      u.nBox.value = this.view.censor ? this.censorBoxes(u.boxes.value) : 0;
      r.render(post.scene, post.cam);
    }
    if (q) q.end();
    if (this.perfAcc) { this.perfAcc.draw += performance.now() - t0; this.perfAcc.calls += r.info.render.calls; }
  }

  // GPU time of the draw, measured with a timer query (results arrive a few frames late)
  gpuTimer() {
    const gl = this.renderer.getContext();
    if (this._gpuExt === undefined) this._gpuExt = gl.getExtension('EXT_disjoint_timer_query_webgl2') || null;
    const ext = this._gpuExt; if (!ext) return null;
    this._gpuQ = this._gpuQ || [];
    // collect finished queries
    for (let i = this._gpuQ.length - 1; i >= 0; i--) {
      const qq = this._gpuQ[i];
      if (gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) {
        if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { this.perfAcc.gpu += gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6; this.perfAcc.gpuN++; }
        gl.deleteQuery(qq); this._gpuQ.splice(i, 1);
      }
    }
    if (this._gpuQ.length > 6) { // results never arrive on some drivers: give up rather than leak
      if (++this._gpuStall > 120) { for (const qq of this._gpuQ) gl.deleteQuery(qq); this._gpuQ = []; this._gpuExt = null; }
      return null;
    }
    this._gpuStall = 0;
    const qq = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, qq); this._gpuQ.push(qq);
    return { end: () => gl.endQuery(ext.TIME_ELAPSED_EXT) };
  }

  // every second: average what frames cost; shown on F3, and kept as a log that F4 / the pause menu saves
  perfTick(now) {
    const A = this.perfAcc;
    if (now - A.t0 < 1000 || !A.n) return;
    const n = A.n, sec = (now - A.t0) / 1000, avg = (v) => v / n;
    const ups = Math.max(0, (this.blood.uploads || 0) - A.up0) / n;
    const cv = this.renderer.domElement, gl = this.renderer.getContext();
    const S = {
      t: (now - this.logT0) / 1000, fps: n / sec, frame: avg(A.frame), gap: avg(A.gap), worst: A.worst, spikes: A.spikes,
      phys: avg(A.physics), blood: avg(A.blood), draw: avg(A.draw), gpu: A.gpuN ? A.gpu / A.gpuN : null,
      calls: avg(A.calls), ups, bodies: this.characters.length, alive: this.characters.filter(c => c.alive).length,
      pts: this.blood.alive?.reduce ? this.blood.alive.reduce((s, v) => s + v, 0) : 0,
      res: `${gl.drawingBufferWidth}x${gl.drawingBufferHeight}`, other: avg(A.frame) - avg(A.physics) - avg(A.blood) - avg(A.draw),
    };
    const f = (v, d = 1) => v == null ? '  -' : v.toFixed(d);
    this.perfLog.push(`${f(S.t, 0).padStart(5)}s fps ${f(S.fps, 0).padStart(3)} | gap ${f(S.gap)} worst ${f(S.worst, 0)} hitches ${S.spikes} | cpu ${f(S.frame)} = phys ${f(S.phys)} blood ${f(S.blood)} draw ${f(S.draw)} other ${f(S.other)} | gpu ${f(S.gpu)} | calls ${f(S.calls, 0)} uploads ${f(S.ups)} | bodies ${S.alive}/${S.bodies} drops ${S.pts} | ${S.res} wave ${this.wave} ${this.mode}${this.mouseLine()}`);
    if (this.perfLog.length > 1800) this.perfLog.splice(0, 300);
    if (this.perfOn) {
      const p = (v) => f(v, 2).padStart(6);
      $('perf').textContent =
        `fps        ${f(S.fps, 0)}   (worst gap ${f(S.worst, 0)} ms, ${S.spikes} hitches)\n` +
        `cpu frame  ${p(S.frame)} ms   (between frames ${p(S.gap)} ms)\n` +
        `  physics  ${p(S.phys)} ms\n` +
        `  blood    ${p(S.blood)} ms\n` +
        `  draw cpu ${p(S.draw)} ms\n` +
        `  other    ${p(S.other)} ms\n` +
        `gpu        ${S.gpu != null ? p(S.gpu) + ' ms' : (this._gpuExt === null ? '   n/a (no timer)' : '   ...')}\n` +
        `draw calls ${f(S.calls, 0)}\n` +
        `uploads    ${f(S.ups)} tiles/frame\n` +
        `bodies     ${S.bodies} (${S.alive} alive)  drops ${S.pts}\n` +
        `render     ${cv.width}x${cv.height}  buffer ${S.res}  lights ${countLights(this.scene)}\n` +
        `F4 saves a log`;
    }
    this.perfReset(now);
  }
  // mouse motion this second, for the log: events, and the counts moved each way (locked or not)
  mouseLine() {
    const m = this.mv; this.mv = { n: 0, l: 0, r: 0, u: 0, d: 0, free: 0 };
    if (!m || !m.n) return ' | mouse -';
    return ` | mouse ${m.n} ev ←${m.l} →${m.r} ↑${m.u} ↓${m.d}${m.free ? ` UNLOCKED ${m.free}` : ''}`;
  }
  perfReset(now) { this.perfAcc = { t0: now, n: 0, frame: 0, gap: 0, worst: 0, spikes: 0, physics: 0, blood: 0, draw: 0, calls: 0, gpu: 0, gpuN: 0, up0: this.blood?.uploads || 0 }; }
  logEvent(msg) {
    if (!this.perfLog) return;
    this.perfLog.push(`${((performance.now() - this.logT0) / 1000).toFixed(0).padStart(5)}s ** ${msg}`);
  }
  logText() {
    const gl = this.renderer.getContext(), cv = this.renderer.domElement;
    const mem = performance.memory ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(0)} / ${(performance.memory.jsHeapSizeLimit / 1048576).toFixed(0)} MB` : 'n/a';
    return [
      `BLEEDOUT performance log`,
      `build      ${BUILD}`,
      `saved      ${new Date().toISOString()}  (session ${((performance.now() - this.logT0) / 60000).toFixed(1)} min)`,
      `gpu        ${gpuName(gl)}`,
      `browser    ${navigator.userAgent}`,
      `cpu        ${navigator.hardwareConcurrency} threads, memory ${navigator.deviceMemory ?? '?'} GB, js heap ${mem}`,
      `window     ${innerWidth}x${innerHeight} @${devicePixelRatio}  canvas ${cv.width}x${cv.height}  buffer ${gl.drawingBufferWidth}x${gl.drawingBufferHeight}  max ${gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)}`,
      `settings   ${JSON.stringify(this.view)}`,
      `gpu timer  ${this._gpuExt ? 'yes' : 'no'}`,
      `display    ${this.sysInfo ? JSON.stringify(this.sysInfo) : 'n/a'}`,
      `mouse      ${this.edgeAim ? 'edge aim (no lock)' : `lock ${this.lockKind || 'never asked'}`}, re-centred ${this.relocks || 0}x`,
      ``,
      `one line per second of play (pauses skipped). ms are averages per frame; "worst" is the longest frame; hitches = frames over 22 ms`,
      ...this.perfLog,
    ].join('\n') + '\n';
  }
  async saveLog() {
    const text = this.logText();
    const name = `bleedout-log-${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}.txt`;
    try {
      if (window.bleedoutLog) {
        const where = await window.bleedoutLog.save(name, text);
        this.announce('LOG SAVED'); this.logNote(where);
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        this.announce('LOG SAVED'); this.logNote(`your downloads folder: ${name}`);
      }
    } catch (e) { this.announce('LOG FAILED'); this.logNote(String(e?.message || e)); }
  }
  logNote(text) { const el = $('lognote'); if (el) el.textContent = `log saved to ${text}`; }

  // ------------------------------------------------------------ HUD
  updateWeaponHud() {
    const rows = this.inventory.map((k, i) => `<div class="${i === this.weaponIdx ? 'sel' : ''}"><b>${i + 1}</b> ${WEAPONS[k].name}</div>`);
    if (this.weaponIdx < 0) rows.push('<div class="sel"><b>·</b> FISTS</div>');
    $('weapons').innerHTML = rows.join('');
  }

  hud(real) {
    const pl = this.player;
    if (!pl) return;
    const frac = pl.alive ? Math.max(0, pl.hp / pl.hpMax) : 0;
    $('hpbar').style.width = `${(frac * 100).toFixed(1)}%`;
    $('hpbar').style.background = frac > 0.5 ? '#b3121e' : frac > 0.25 ? '#d8571a' : '#f0d020';
    $('hpval').textContent = `${Math.max(0, Math.ceil(frac * 100))}%`;
    $('hr').textContent = pl.alive ? Math.round(pl.hr) : '--';
    $('lowhp').textContent = pl.alive && frac < 0.25 ? 'FIND A MEDKIT' : '';
    $('slowbar').style.width = `${this.slowmo / 5 * 100}%`;
    $('wave').textContent = `WAVE ${this.wave}`;
    $('kills').textContent = `${this.stats.kills} KILLS`;
    $('threats').textContent = `${this.threats()} HOSTILE`;
    const np = pl.alive && pl.state === 'active' ? this.nearestPickup() : null;
    $('prompt').style.display = np ? 'block' : 'none';
    if (np) $('prompt').textContent = np.weapon.magSize && this.inventory.includes(np.weapon.key) ? `E · TAKE AMMO · ${np.weapon.name}` : `E · PICK UP ${np.weapon.name}`;
    // ammo
    {
      const w = pl.weapon, el = $('ammo');
      if (pl.alive && pl.hasGun && w?.magSize) {
        const A = this.ammoOf(w.key), low = A.mag <= Math.max(1, Math.floor(w.magSize * 0.25));
        const note = pl.reload ? 'RELOADING' : A.mag === 0 ? (A.res > 0 ? 'R · RELOAD' : 'EMPTY') : low && A.res > 0 ? 'R · RELOAD' : '';
        const html = `<span style="color:${A.mag === 0 ? '#ff5a4a' : low ? '#ffcf4a' : '#e6e1d5'}">${A.mag}</span><small> / ${A.res}</small>${note ? `<div class="lbl">${note}</div>` : ''}`;
        if (el._h !== html) { el._h = html; el.innerHTML = html; }
        el.style.display = 'block';
      } else el.style.display = 'none';
    }
    $('state').textContent = '';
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
    // damage vignette, and the world draining of colour as your health runs low
    this.hurt = Math.max(0, this.hurt - real * 1.5);
    const loss = (1 - frac) * 0.85;
    $('vignette').style.opacity = Math.min(1, this.hurt * 0.8 + Math.max(0, loss - 0.2) * 1.4);
    $('c').style.filter = loss > 0.25 ? `saturate(${Math.max(0.15, 1 - (loss - 0.25) * 2.4)}) brightness(${Math.max(0.55, 1 - (loss - 0.25) * 0.9)})` : 'none';
    // messages
    for (const m of this.messages) m.t -= real;
    this.messages = this.messages.filter(m => m.t > 0);
    $('msgs').innerHTML = this.messages.map(m => `<div style="opacity:${Math.min(1, m.t)}">${m.text}</div>`).join('');
  }
}

window.game = new Game();
