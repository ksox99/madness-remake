import { DayNight } from './daynight.js';
import { NightLights } from './nightlights.js';
import { Music } from './music.js';
import * as THREE from 'three';
import { H, collideBodies } from './physics.js';
import { Character, P, Prop } from './body.js';
import { BloodSystem, BLOOD_ENV } from './blood.js';
import { generateArena, disposeLevel, THEMES, THEME_NAMES } from './level.js';
import { generateWorld } from './world.js';
import { FACTIONS, factionsFor } from './factions.js';
import { BUILD } from './version.js';
import { Gunfire, WEAPONS, sightPic, BIPOD_GUNS, HIP_GUNS, pickupKey, weaponTag, enemyLoadout, scroungeLoadout, pickupLoadout, makeWeaponMesh, SCOPE, moddedWeapon, modOk, OPTICS } from './weapons.js';
import { Effects } from './effects.js';
import { GlassShards } from './glass.js';
import { Debris } from './debris.js';
import { Fixtures } from './fixtures.js';
import { Damage } from './damage.js';
import { ArenaBrain } from './ai.js';
import { Vehicle, VehicleCam, collideVehicles, CAR_STYLES, randomCar, trunkName } from './vehicles.js';
import { Deform } from './deform.js';
import { PDA } from './pda.js';
import { gunItem, SLUGGED } from './career.js';
import { GPS } from './gps.js';
import { SmokeRibbons } from './smokeribbons.js';
import { StreetLamps, TrafficLights } from './lamps.js';
import { talkTo } from './voice.js';
import { Weather } from './weather.js';
import { Career, SAVE_SLOTS, ITEMS, Grid, slotOf, SLOT_CAP, SLOT_ORDER, ammoClass, AMMO_ITEM, rollLoot, setLootScarce, BOX_KINDS, BOX_N, ARMOR_MAX, CARRY_MAX, itemWeight } from './career.js';
import { InvUI } from './invui.js';
import { Hub, Talk } from './hub.js';
import { WeaponRadial } from './radial.js';
const _fr = new THREE.Vector3(), _ff = new THREE.Vector3(), _fd = new THREE.Vector3(), _fp = new THREE.Vector3(), _fu = new THREE.Vector3();
const _rv1 = new THREE.Vector3(), _rv2 = new THREE.Vector3(), _rv3 = new THREE.Vector3(), _rv4 = new THREE.Vector3(), _rm = new THREE.Matrix4();
import { Audio, SOUND_LIST, MIX_CHANNELS, engineVoice } from './audio.js';
import { Phone } from './phone.js';
import { Shifter } from './shifter.js';
import { Breakables } from './breakables.js';
const BLEED_LOUD = 0.6;   // a body bleeding this fast (see Character.totalBleedRate) is heard at full
const BLEED_BAD = 0.25;   // ...and this fast, it's a bad wound, heard pouring out
const POOL_LOUD = 2;   // a pool growing by this much in a moment (see BloodSystem.deposit) is heard at full
// the ground of each map, for footsteps (snow: ready for a winter map)
const SURFACE = { facility: 'concrete', street: 'concrete', forest: 'grass', jungle: 'grass', desert: 'sand', backrooms: 'carpet', snow: 'snow', winter: 'snow', arctic: 'snow' };

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const LAMP_POOL = 4;   // real lights kept for the hall's lamps (see poolLamps)
const MEDKIT_HEAL = 0.45, MEDKIT_DROP = 0.15;   // a medkit gives back 45% of your health; 15% of kills drop one
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _dir = new THREE.Vector3();
const _dUp = new THREE.Vector3(), _dRt = new THREE.Vector3(), _dFw = new THREE.Vector3(), _dBk = new THREE.Vector3(), _dM = new THREE.Matrix4(), _dQ = new THREE.Quaternion();
const DEATH_T = 6;   // (seconds from your death to the cut to black)
const _qFlip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const _qf = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _rmG = new THREE.Matrix4();
const _ar = new THREE.Vector3(), _au = new THREE.Vector3(), _ad = new THREE.Vector3();
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
// first person (arena): free aim the way Insurgency does it. The mouse moves the gun first, inside
// a deadzone; only when the gun reaches the deadzone's edge does it drag the view round with it.
// edge aim (for when the mouse can't be locked): the cursor's place in the window swings the gun this far
// either way, and past EDGE_Z (of the half-width) the view turns, faster the deeper in
const EDGE_X = 0.42, EDGE_Y = 0.26, EDGE_Z = 0.8, EDGE_YAW = 3.4, EDGE_PITCH = 1.9;
const FP_SENS = 0.0021, FP_DZ_X = 0.08, FP_DZ_Y = 0.05, FP_FOV = 74, FP_FOV_ADS = 52;
const ARENA_ARSENAL = ['m9', 'm870', 'm16'];
const CENSOR_MAX = 24;   // most bodies (and severed pieces) the censor will cover at once
const _v3c = new THREE.Vector3(), _v4c = new THREE.Vector3(); const _q2c = new THREE.Quaternion();
const _m4c = new THREE.Matrix4();
const _fw = new THREE.Vector3(), _fe = new THREE.Vector3();
// first-person crosshair colours (the pause menu cycles through them)
const XHAIR_COLORS = [['BLACK', '#000000'], ['WHITE', '#ffffff'], ['RED', '#ff2d2d'], ['GREEN', '#3cff3c'], ['CYAN', '#2ee8ff'], ['YELLOW', '#ffe23a'], ['MAGENTA', '#ff3cf0'], ['ORANGE', '#ff8a1e'], ['GOLD', '#d4a017']];

function countLights(scene) { let n = 0; scene.traverse(o => { if (o.isPointLight) n++; }); return n; }

function gpuName(gl) {
  const d = gl.getExtension('WEBGL_debug_renderer_info');
  return String(d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 80);
}

const _hc = new THREE.Vector3();
// skidmarks: dark rubber streaks laid down behind each sliding tyre, in one instanced mesh (a ring of
// the last few thousand, the oldest overwritten), fading in with how hard it's sliding
const SKID_N = 3000, _sq = new THREE.Quaternion(), _sm = new THREE.Matrix4(), _ss = new THREE.Vector3(), _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3(), _sb = new THREE.Matrix4();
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
    this.bloodEnv(this.env); this.blood = new BloodSystem(this.scene, this.env);
    this.audio = new Audio();
    this.pda = new PDA(this);
    this.inv = new InvUI(this); this.talk = new Talk(this); this.phone = new Phone(this); this.shifter = new Shifter(this); this.hub = new Hub(this); this.VehicleClass = Vehicle;
    this.music = new Music(this.audio);
    // display toggles (remembered): crosshair, shake, shadows, censor...
    // defaults (until changed in the menu): a white hollow crosshair at half size, an 8 px dot, and a
    // field of view to suit the screen: 65° on an ultrawide, 80° on anything narrower (16:9 and so on)
    const ultra = (screen.width || innerWidth) / (screen.height || innerHeight) > 2.1;
    this.view = Object.assign({ laser: true, reticle: true, shake: true, shadows: true, quality: 1, dot: 8, xcolor: 8, xsize: 0.5, xdyn: true, xhollow: true, censor: true, res: 1080, manualBolt: false, mblur: true, fov: ultra ? 65 : 80, vmfov: 75 }, JSON.parse(localStorage.getItem('bleedout.view') || '{}'));
    if (this.view.xcolV !== 2) { this.view.xcolor = 8; this.view.xcolV = 2; }   // (gold, the HUD's own colour, now the default: once over an old setting)
    // (the censor is on out of the box: settings saved before that changed get it switched on once)
    if (!this.view.censorV2) { this.view.censor = true; this.view.censorV2 = true; }
    // the open map used to be one of the maps; it's its own mode now
    if (this.view.map === 'open') { this.view.mode = 'open'; this.view.map = 'random'; }
    if (!['arena', 'open', 'exp'].includes(this.view.mode)) this.view.mode = 'arena';
    for (const key of ['reticle', 'shake', 'shadows', 'mblur', 'carcam', 'nocam']) $('view' + key).addEventListener('click', () => this.toggleView(key));
    // resolution (what's rendered, scaled to fill the window), frame limiter, vsync, fps counter
    {
      const opt = (sel, list) => { sel.innerHTML = ''; for (const [v, t] of list) { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); } };
      this.fillRes = () => {
        const asp = innerWidth / innerHeight, nat = Math.round(innerHeight * Math.min(2, devicePixelRatio));
        opt($('vres'), [[0, `NATIVE (${Math.round(nat * asp)}x${nat})`], ...[2160, 1440, 1080, 900, 720, 540].filter(hh => hh < nat * 0.99 || hh === this.view.res).map(hh => [hh, `${Math.round(hh * asp / 2) * 2}x${hh}`])]);
        $('vres').value = String(this.view.res || 0);
      };
      this.fillRes();
      $('vres').addEventListener('change', (e) => { this.view.res = +e.target.value; saveView(); this._size = null; });
      opt($('vcap'), [[0, 'OFF'], [30, '30 FPS'], [60, '60 FPS'], [75, '75 FPS'], [90, '90 FPS'], [120, '120 FPS'], [144, '144 FPS'], [165, '165 FPS'], [240, '240 FPS']]);
      $('vcap').value = String(this.view.fpsCap || 0);
      $('vcap').addEventListener('change', (e) => { this.view.fpsCap = +e.target.value; this._capT = null; saveView(); });
      if (this.view.vsync == null) this.view.vsync = true;
      if (!window.bleedoutWindow?.setVsync) $('vsync').style.display = 'none';   // (in a browser the page can't turn it off)
      $('vsync').addEventListener('click', () => { this.view.vsync = !this.view.vsync; window.bleedoutWindow?.setVsync?.(this.view.vsync); this.vsyncChanged = true; saveView(); });
      $('vfps').addEventListener('click', () => { this.view.fpsShow = !this.view.fpsShow; saveView(); });
    }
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
    $('manualgears').addEventListener('click', () => { this.view.manualGears = !this.view.manualGears; saveView(); });
    $('invfly').addEventListener('click', () => { this.view.invFly = !this.view.invFly; saveView(); });
    // the map (title screen only): a picture of each, or random; then the side, where the map has them
    // the mode first: arena (waves, a map per run), open world (free roam), experimental (a bare room,
    // any weapon, enemies where you want them)
    for (const [m, name, img, blurb] of [['arena', 'ARENA', 'random', 'waves of them, a new map each time you clear one'], ['open', 'MISSIONS', 'open', 'a home town, jobs for pay, out into the wilds and back'], ['exp', 'EXPERIMENTAL', 'facility', 'a bare room: any weapon, enemies where you look']]) {
      const el = document.createElement('div'); el.className = 'mapt modet'; el.dataset.mode = m;
      el.innerHTML = `<img src="assets/maps/${img}.jpg" alt=""><span>${name}</span><i>${blurb}</i>`;
      el.addEventListener('click', () => { this.view.mode = m; saveView(); });
      $('modes').appendChild(el);
    }
    // open world: three save slots (pick one to carry on in, or start fresh in an empty one)
    Career.slot = this.view.slot || 1;
    this.renderSaves = () => {
      const box = $('saves'); box.innerHTML = '';
      for (let n = 1; n <= SAVE_SLOTS; n++) {
        const d = Career.peek(n), el = document.createElement('div');
        el.className = 'slot' + (n === Career.slot ? ' sel' : '');
        el.innerHTML = d ? `<b>SLOT ${n}</b>LEVEL ${d.level} · DAY ${d.day}<br>${d.done} JOB${d.done === 1 ? '' : 'S'} · $${d.cash.toLocaleString()}` : `<b>SLOT ${n}</b>EMPTY<br>NEW GAME`;
        el.addEventListener('click', () => { this.view.slot = Career.slot = n; if (this.career && !this.career.temp) this.career = null; saveView(); });
        if (d) { const x = document.createElement('button'); x.className = 'del'; x.textContent = 'DELETE'; x.addEventListener('click', (e) => { e.stopPropagation(); if (!confirm(`Delete the save in slot ${n}? This can't be undone.`)) return; Career.wipe(n); if (n === Career.slot && this.career && !this.career.temp) this.career = null; this.renderSaves(); }); el.appendChild(x); }
        box.appendChild(el);
      }
    };
    for (const m of ['random', ...THEMES]) {
      const el = document.createElement('div'); el.className = 'mapt'; el.dataset.map = m;
      el.innerHTML = `<img src="assets/maps/${m}.jpg" alt=""><span>${m === 'random' ? 'RANDOM' : THEME_NAMES[m]}</span>`;
      el.addEventListener('click', () => { this.view.map = m; this.view.team = 0; saveView(); });
      $('maps').appendChild(el);
    }
    $('sens').value = Math.round((this.view.sens ?? 0.8) * 100);
    $('sens').addEventListener('input', (e) => { this.view.sens = +e.target.value / 100; saveView(); });
    $('invsize').value = Math.round((this.view.invScale ?? 1) * 100);
    $('invsize').addEventListener('input', (e) => { this.view.invScale = +e.target.value / 100; saveView(); this.inv?.fit(); });
    $('fovcam').value = this.view.fov; $('fovvm').value = this.view.vmfov;
    $('fovcam').addEventListener('input', (e) => { this.view.fov = +e.target.value; saveView(); });
    $('fovvm').addEventListener('input', (e) => { this.view.vmfov = +e.target.value; saveView(); });
    this.renderView();
    this.setupOptions();
    this.radial = new WeaponRadial((k) => this.expGive(k));
    // every gun's open-sight picture, one at a time while nothing else is going on (see sightPic)
    { const keys = Object.keys(WEAPONS), idle = window.requestIdleCallback || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 50));
      const step = (dl) => { while (keys.length && dl.timeRemaining() > 4) sightPic(WEAPONS[keys.shift()]); if (keys.length) idle(step); };
      idle(step); }
    this.radial.has = (k) => this.inventory?.includes(k);
    this.gunfire = new Gunfire(this);
    this.fx = new Effects(this);
    this.debris = new Debris(this); this.glass = new GlassShards(this);
    this.damage = new Damage(this);
    this.characters = [];
    this.vehicles = []; this.vcam = new VehicleCam(); this.deform = new Deform(); this.freeDX = 0; this.freeDY = 0;
    this.brains = [];
    this.keys = {};
    this.mouse = new THREE.Vector2();
    this.mouseDown = false; this.firedThisPress = false;
    this.raycaster = new THREE.Raycaster();
    this.timeScale = 1;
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
    // (a resolution picked in the menu is the height drawn, whatever the window's size; the render
    // scale then applies on top of either)
    let pr = (this.view?.res > 0 ? this.view.res / h : Math.min(2, window.devicePixelRatio)) * (this.view?.quality ?? 1);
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
    if (this._size !== size) this.fillRes?.();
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
    // (the desktop app: Esc with a menu open comes from the shell instead, see desktop/main.cjs)
    window.bleedoutWindow?.onEsc?.(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' })); });
    setInterval(() => { const on = !!(this.inv?.open || this.phone?.open || this.talk?.open || this.pda?.open || this.optOpen || this.paused); if (on !== this._uiOn) { this._uiOn = on; window.bleedoutWindow?.uiOpen?.(on); } }, 50);
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', ' ', 'shift', 'e', 'g', 'f', 'v', 'tab', 'q', 'control', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!this.keys[k]) { if (k === 'r') this._rAt = performance.now(); this.onKeyDown(k); }
      this.keys[k] = true;
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys[k] = false;
      // (R tapped in a car: the radio on/off; held, it's the volume on the wheel; with a gun out the window, a reload)
      if (k === 'r' && this.player?.seat && this.player.seat.gunner !== this.player && !this.driveBy) {
        const v = this.player.seat, held = performance.now() - (this._rAt || 0);
        if (!this.radioScrolled && held < 1000) {
          if (!this.music.tracks.length) this.msg('CAR RADIO · NO MUSIC · PICK A FOLDER IN OPTIONS > MUSIC', 4);
          else { v.radio = !v.radio; this.radioPref = v.radio; this.audio.radioClick?.(v.radio); this.msg(v.radio ? 'RADIO ON' : 'RADIO OFF', 1.5); }
        }
        this.radioScrolled = false;
      }
      if (k === 'f' && this.trunkHold) { const T = this.trunkHold; this.trunkHold = null; if (T.t < 0.45 && !this.inv.open && !this.player?.seat) { if (T.v.upright() < 0.5) this.flipVehicle(T.v); else this.enterVehicle(T.v); } }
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
      if (locked && this.radial?.open) { this.radial.move(e.movementX, e.movementY); return; }   // (the weapon wheel has the mouse)
      if (locked && this.pda?.open) { this.pda.moveCursor(e.movementX, e.movementY); return; }   // (the map open: the mouse moves its cursor, not your view)
      if (this.shifter?.on) { this.shifter.move(e.movementX, e.movementY); return; }   // (the stick has the mouse while it's held)
      if (locked) { const sn = (this.view.sens ?? 0.8) / 0.8; this.lookDX += e.movementX * sn; this.lookDY += e.movementY * sn; }
      else if (this.running && !this.paused && !this.inv?.open) { const sn = (this.view.sens ?? 0.8) / 0.8; this.freeDX += (e.movementX || 0) * sn; this.freeDY += (e.movementY || 0) * sn; }   // (sensitivity: 80%, the default, is how it's always been)
      else this.mousePx.set(e.clientX, e.clientY);
      this.mouse.set(this.mousePx.x / window.innerWidth * 2 - 1, -(this.mousePx.y / window.innerHeight) * 2 + 1);
    });
    // the mouse is captured while playing (it can't wander onto another screen); losing it (Esc) pauses
    document.addEventListener('pointerlockchange', () => {
      const on = document.pointerLockElement === c;
      if (on && this.picking) { document.exitPointerLock(); return; }   // (a late lock while choosing a side: let the cursor go again)
      window.bleedoutWindow?.lockState?.(on);
      if (on) {
        if (this.relocking) { this.relocking = false; clearTimeout(this.relockTimer); this.skipMove = 2; }
        else this.logEvent(`mouse locked (${this.lockKind || '?'})`);
        return;
      }
      if (this.relocking) return;   // the desktop shell is putting the pointer back in the middle
      if (this.inv?.open || (this.talk?.open || this.phone?.open)) return;   // (let go for the inventory)
      // (Esc closing the inventory, a talk or the phone: the browser lets go of the mouse for that same Esc a
      // moment after we took it back. That's not the pause menu: take it again)
      if (performance.now() - (this.uiEscAt || -1e9) < 800) { setTimeout(() => { if (this.running && !this.paused && document.pointerLockElement !== c) (window.bleedoutWindow?.relock || (() => this.lockMouse()))(); }, 120); return; }
      this.logEvent('mouse released');
      this.lockLostAt = performance.now();
      if (this.running && !this.paused && !this.over && !this.picking) this.setPaused(true);
    });
    document.addEventListener('pointerlockerror', () => {
      this.logEvent('mouse lock refused');
      // just after choosing a side the browser can refuse the first ask (too soon after a release): once more
      if (this.running && !this.paused && !this.picking && performance.now() - (this.pickedAt || -1e9) < 3000 && !this.lockRetried) { this.lockRetried = true; setTimeout(() => this.lockMouse(), 350); }
    });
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
      if (this.picking) return;
      if (this.inv?.open || (this.talk?.open || this.phone?.open)) return;
      if (this.running && !this.paused && !this.edgeAim && document.pointerLockElement !== c) { this.lockMouse(); return; }
      if (this.radial?.open) { this.radial.click(e.button); return; }
      if (this.pda?.open && e.button === 0) { this.pda.setPing(); return; }   // (the map: a ping where its cursor is)
      if (this.pda?.open && e.button === 2) { this.pda.drag = true; return; }   // (and the right button drags it about)
      if (e.button === 0) { this.mouseDown = true; this.firedThisPress = false; } if (e.button === 2) this.focusHeld = true; if (e.button === 1) { e.preventDefault(); const sv = this.player?.seat; if (this.view.manualGears && sv && sv.rider === this.player && sv.kind !== 'heli') this.shifter.start(sv); else this.toggleTwoHand(); } });
    window.addEventListener('mouseup', (e) => { if (e.button === 1) this.shifter.end(); if (e.button === 0) this.mouseDown = false; if (e.button === 2) { this.focusHeld = false; if (this.pda) this.pda.drag = false; } });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (!this.running) return;
      if (this.pda.open) { this.pda.zoom(e.deltaY); return; }
      // (R held in a car: the wheel is the radio's volume)
      if (this.player?.seat && this.keys.r) {
        const M = this.music; M.volume = Math.max(0, Math.min(1, M.volume + (e.deltaY > 0 ? -0.05 : 0.05))); M.applyVolume(); M.save();
        this.radioScrolled = true; this.radioKnob(M.volume); return;
      }
      if (this.player?.seat) {
        // (driving: the wheel swaps pistols for the window)
        const ps = this.inventory.filter(k => WEAPONS[k]?.cat === 'pistols' && WEAPONS[k].magSize);
        if (ps.length > 1 && this.player.seat.rider === this.player) { const i = ps.indexOf(this.driveByGun()); this.dbPick = ps[(i + (e.deltaY > 0 ? 1 : ps.length - 1)) % ps.length]; this.dbReload = null; this.audio.play('gear', 0.6); this.msg(WEAPONS[this.dbPick].name); }
        return;
      }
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
    $('pquit').addEventListener('click', () => { if (this.hub?.quitJob()) this.setPaused(false); });
    // exit: the desktop app closes; in a browser tab, close the tab if it's allowed, else go back to the title
    const exitGame = () => { if (window.bleedoutWindow?.quit) window.bleedoutWindow.quit(); else { window.close(); if (this.running) this.quitToTitle(); } };
    $('exit').addEventListener('click', exitGame); $('pexit').addEventListener('click', exitGame);
    this.setupSoundRoom();
    // clicking out of the window pauses instead of running on unseen
    window.addEventListener('blur', () => { if (this.running && !this.over && !this.inv?.open && !(this.talk?.open || this.phone?.open)) this.setPaused(true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running && !this.over) this.setPaused(true); });
  }

  setPaused(on) {
    if (!this.running) on = false;
    if (on) this.radial?.show(false);
    this.paused = on;
    if (on) this.audio.setWind?.(0);
    $('paused').style.display = on ? 'flex' : 'none';
    $('pquit').style.display = on && this.hub?.canQuit() ? 'block' : 'none';
    if (on) document.exitPointerLock?.(); else if (this.running) this.regainMouse();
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
    this.music.stopRadio();   // (silence on the menu; the next game starts on a fresh random song)
    if (this.env?.open && this.player?.alive) this.career?.save(this);
    this.running = false;   // (first, so unpausing doesn't grab the mouse again)
    this.setPaused(false);
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.over = false;
    $('gameover').style.display = 'none';
    this.running = false;
    this.reset();
    $('title').style.display = 'flex'; this.renderView();
  }

  begin() {
    this.audio.init();
    this.music.connect(); this.music.stopRadio();   // (the car radio: it starts, on a random song, when you get in a car)
    $('title').style.display = 'none';
    this.running = true; this.startedAt = performance.now(); this.windBuild = 0;
    this.setFP(true);
    this.reset();
    // (not while choosing a side: the cursor's wanted for that, and a lock asked for now would land
    // after the side screen let go of it, hiding the cursor over the cards)
    if (!this.picking) { this.lockMouse(); this.announce(this.startLine()); }
  }
  // the start of an arena match on a map with sides: the game holds while you pick yours (the map's
  // known by now, random or not), then the run starts over on the same map as that side
  teamPick() {
    const F = FACTIONS[this.env.theme], T = $('teampick'), row = $('teamrow');
    this.picking = true;
    if (document.pointerLockElement) document.exitPointerLock?.();
    $('teammap').textContent = THEME_NAMES[this.env.theme] || '';
    row.innerHTML = '';
    F.forEach((f, i) => {
      const foes = (f.vs ? [].concat(f.vs).map(id => F.find(o => o.id === id)) : F.filter(o => o !== f)).map(o => o.name).join(' or ');
      const bt = document.createElement('div'); bt.className = 'mapt teamt';
      bt.innerHTML = `<img src="assets/teams/${f.id}.jpg" alt=""><span>${f.name}</span><i>${f.blurb}<br>against ${foes}</i>`;
      bt.addEventListener('click', () => {
        T.style.display = 'none'; this.picking = false; this.pickedAt = performance.now(); this.lockRetried = false;
        this.view.team = i; localStorage.setItem('bleedout.view', JSON.stringify(this.view));
        this.reset(true);
        this.lockMouse();
        this.announce(this.startLine());
      });
      row.appendChild(bt);
    });
    T.style.display = 'flex';
  }
  startLine() { if (this.env.experimental) return 'EXPERIMENTAL · X WEAPONS · T SPAWN'; if (this.env.open) return `${this.env.worldTheme || 'OPEN'} · FREE ROAM${this.factions ? ` · ${this.factions.player.name}` : ''}`; return `${THEME_NAMES[this.env.theme] || ''}${this.factions ? ` · ${this.factions.player.name} vs ${this.factions.enemy.name}` : ''} · WAVE ${this.wave}`; }
  // the next run's map: the one picked in the menu, or a random one that isn't the last one
  pickTheme() {
    if (this.view.mode === 'open') return 'open';
    if (this.view.mode === 'exp') return 'exp';
    if (THEMES.includes(this.view.map)) return this.view.map;
    const opts = THEMES.filter(t => t !== this.env?.theme);
    return opts[Math.floor(Math.random() * opts.length)];
  }
  // into or out of first person: camera lens, captured mouse
  setFP() {
    this.fp = true;
    this.camera.near = 0.04; this.camera.fov = FP_FOV; this.camera.updateProjectionMatrix();
    this.fpEyeY = null; this.ads = 0; this.adsP = 0; this.thirdPerson = false;
  }
  // capture the mouse for play (asked for on a click or key press: browsers only allow it then)
  // take the mouse back after a panel (inventory, talk) shuts, from a key press as much as a click:
  // ask now, then again through the desktop shell (which can ask as if clicked) if it didn't take
  regainMouse() {
    if (this.edgeAim || !this.running || this.paused) return;
    this.lockMouse();
    const c = $('c');
    for (const t of [120, 450, 1000, 1700, 2600]) setTimeout(() => {
      if (document.pointerLockElement === c || !this.running || this.paused || this.inv?.open || (this.talk?.open || this.phone?.open)) return;
      if (window.bleedoutWindow?.relock) window.bleedoutWindow.relock(); else this.lockMouse();
    }, t);
  }
  // (a safety net: playing, nothing open, yet the mouse isn't held: take it back, every 1.5 s at most)
  keepMouse() {
    const c = $('c');
    if (document.pointerLockElement === c || this.edgeAim || !this.running || this.paused || this.over || this.picking) return;
    if (this.inv?.open || (this.talk?.open || this.phone?.open) || this.pda?.open || this.optOpen || this.relocking) return;
    const now = performance.now(); if (now - (this._keepT || 0) < 1500) return; this._keepT = now;
    window.bleedoutWindow?.relock?.();   // (the desktop app only: it can ask as if clicked; a browser needs a real click)
  }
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
    if (this.optOpen) { if (k === 'escape') this.showOptions(false); return; }   // (the options menu takes the keys)
    if (k === 'f4') { this.saveLog(); return; }
    if (k === 'f3') { this.perfOn = !this.perfOn; $('perf').style.display = this.perfOn ? 'block' : 'none'; return; }
    if (!this.running) { if (k === 'enter') this.begin(); return; }
    const pl = this.player;
    if (this.picking) return;   // (choosing a side: the game's waiting)
    if (k === 'r' && this.over) { this.reset(); if (!this.picking) this.announce(this.startLine()); return; }
    if (k === 'k') { this.toggleView('reticle'); return; }
    if (k === 'j') { this.toggleView('shake'); return; }
    if (k === ']' || (k === 'n' && !(this.env.open && this.running && this.career?.bag.count('nvg')))) { if (this.music.pos < 0) this.music.play(0); else this.music.next(); return; }
    // (Esc isn't a key the browser lets take the mouse back with: closing with it, the desktop shell
    // takes it back instead, or it stayed loose until a click)
    const escBack = () => { if (k === 'escape') this.uiEscAt = performance.now(); if (k === 'escape') setTimeout(() => { if (document.pointerLockElement !== $('c') && this.running && !this.paused) (window.bleedoutWindow?.relock || (() => this.lockMouse()))(); }, 30); };
    if (this.talk.open) { if (k === 'escape' || k === 'f') { this.talk.close(); escBack(); } return; }
    if (this.phone?.open) { if (!this.phone.key(k)) { this.phone.close(); escBack(); } return; }
    if (k === 'arrowup' && this.env?.open && this.career && !this.career.temp && pl?.alive && !this.over) { this.pda?.close?.(); this.phone.show(); return; }
    if (this.inv.open) { if (k === 'escape' || k === 'i' || k === 'tab' || k === 'f') { this.inv.close(); escBack(); } return; }   // (the inventory has the mouse)
    if (k === 'm') { this.pda.toggle(); this.focusHeld = false; this.mouseDown = false; return; }   // (no aiming down the sights with the map up)
    // (in a car: the backpack with the car's trunk beside it, empty or not)
    if ((k === 'i' || k === 'tab') && pl?.alive && !this.over && pl.seat && this.rules && (pl.seat.car || pl.seat.truck)) {
      const v = pl.seat;
      if (!v.trunk) { const L = v.reg >= 0 ? { grid: new Grid(BOX_N), cash: 0 } : rollLoot('trunk'); v.trunk = { kind: 'trunk', name: trunkName(v), grid: L.grid, cash: L.cash, x: v.pos.x, y: v.pos.y, z: v.pos.z }; }
      this.pda.close(); this.radial?.show(false); this.search(v.trunk); return;
    }
    if ((k === 'i' || k === 'tab') && pl?.alive && !this.over && !pl.seat && this.rules) { this.pda.close(); this.radial?.show(false);
      // (at the back of a car: its trunk, even an empty one)
      const tv = !this.nearestContainer() && this.trunkVehicle();
      if (tv) { if (!tv.trunk) { const L = tv.reg >= 0 ? { grid: new Grid(BOX_N), cash: 0 } : rollLoot('trunk'); tv.trunk = { kind: 'trunk', name: trunkName(tv), grid: L.grid, cash: L.cash, x: tv.pos.x, y: tv.pos.y, z: tv.pos.z }; } this.search(tv.trunk); return; }
      this.inv.show(this.nearestContainer() || (this.hub.inWarehouse?.() ? this.hub.lockerBox : null)); return; }
    if (k === 'escape' || k === 'p') {
      if (k === 'escape' && performance.now() - (this.lockLostAt || 0) < 400) return;
      this.setPaused(!this.paused); return;
    }
    if (!pl || !pl.alive) return;
    // T: hail whoever you're facing (not fighting you); Y: give them some lip
    if ((k === 't' || k === 'y') && this.env.open && !this.env.experimental) {
      const c = this.facingCiv();
      if (c) { const r = talkTo(this, c, k === 'y'); const br = this.brains.find(b => b.c === c); if (r.scared && br?.scare) br.scare(pl.root.x, pl.root.z, 25); else if (k === 'y' && br?.scare && Math.random() < 0.2) br.scare(pl.root.x, pl.root.z, 8); }
      return;
    }
    if (this.env.experimental && !pl.seat) {
      if (k === 'x') { this.radial.show(!this.radial.open); this.mouseDown = false; this.focusHeld = false; return; }
      if (k === 't') { this.expSpawn(!!this.keys.shift); return; }
      if (k === 'backspace') { this.expClear(); return; }
    }
    // vehicles: F gets on (or rights one that's over) and off; V changes the camera
    if (pl.seat) {
      if (k === 'f') this.leaveVehicle(pl);
      else if (k === 'v' && pl.seat.gunner !== pl) this.vcam.cycle();
      else if ((k === 'h' || k === 'l') && pl.seat.rider === pl && pl.seat.lampF) { const v = pl.seat; v.lightsSet = !this.vehLightsOn(v); this.audio.play('switch', 0.5); this.msg(v.lightsSet ? 'HEADLIGHTS ON' : 'HEADLIGHTS OFF'); }
      else if (k === 'g' && pl.seat.gunKey) { const v = pl.seat, to = v.gunner === pl ? 'drive' : 'gun'; if (to === 'gun') v.rider = null; else v.gunner = null; this.enterVehicle(v, to); }   // (over into the other seat)
      return;
    }
    if (k === 'f' && this.env.open && this.hub.use()) return;   // (someone to talk to, a ride to take: before the car beside them)
    if (k === 'f') { const tv = this.trunkVehicle(); if (tv) { if (!this.trunkHold) this.trunkHold = { v: tv, t: 0 }; return; } }
    if (k === 'f') { const v = this.nearestVehicle(); if (v) {
      // (at the back of a car or a pickup: held, it's the trunk; let go quick, it's still the door)
      if (this.atTrunk(v)) { if (!this.trunkHold) this.trunkHold = { v, t: 0 }; return; }
      if (v.upright() < 0.5) this.flipVehicle(v); else this.enterVehicle(v); return; } }
    if (k === 'v' && pl.chute) { this.chuteCam = this.chuteCam ? 0 : 1; return; }   // (the parachute's camera: first or third person)
    if (k === 'r') { this.startReload(pl); return; }
    if (this.rules && k === 'h') { this.useKind('med'); return; }
    if (this.rules && k === 'b') { this.useKind('armor'); return; }
    if (k.length === 1 && k >= '1' && k <= '9') {
      // (at the wheel: the number picks which pistol goes out of the window, if it's a pistol)
      if (this.player?.seat) { const key = this.inventory[+k - 1], w = WEAPONS[key]; if (this.player.seat.rider === this.player && w?.cat === 'pistols' && w.magSize) { this.dbPick = key; this.dbReload = null; this.audio.play('gear', 0.6); this.msg(w.name); } return; }
      this.switchWeapon(+k - 1);
    }
    if (k === 'l' && this.env.open) { const L = pl?.weapon?.modLight; if (L) { this.lightOn = !this.lightOn; this.audio.play('switch', 0.5); } else this.msg('NO LIGHT ON THIS GUN'); return; }
    if (k === 'n' && this.env.open) { if (this.career?.bag.count('nvg')) { this.nvOn = !this.nvOn; this.audio.play('gear', 0.6); } else this.msg('NO NIGHT VISION GOGGLES'); return; }
    if (k === 'z') { this.prone = !this.prone && !pl.airborne && pl.state === 'active' && !pl.rappel && !pl.chute; this.audio.play('gear', 0.5, pl.root); return; }
    if (k === ' ') { if (this.prone || (pl.proneAmt || 0) > 0.3) { this.prone = false; return; } pl.jump(); }
    if (k === 'g') this.tryPickup();
    if (k === 'f') {
      // F is use: a vehicle (above), a door (shut it, or kick it open), a weapon lying there
      const fw = _fw.set(-Math.sin(this.look?.yaw || 0), 0, -Math.cos(this.look?.yaw || 0)), eye = _fe.set(pl.root.x, pl.rootY + 1.2, pl.root.z);
      const D = this.fixtures?.doorNear(eye, 1.7, fw);
      if (D) { this.fixtures.use(D, pl.root); return; }
      const box = this.nearestContainer(); if (box) { this.search(box); return; }
      // (no rifle butt or melee for now: F is use. Nothing else to use: a weapon on the ground)
      this.tryPickup();
    }
  }


  switchWeapon(i) {
    const pl = this.player;
    if (!pl || !pl.alive || i === this.weaponIdx || i >= this.inventory.length) return;
    // the gun being put away is topped up on the way (no time's spent: it happens off screen)
    const old = pl.weapon;
    if (old?.magSize && this.inventory.includes(old.key)) { const A = this.ammoOf(old.key), n = Math.min(old.magSize - A.mag, A.res); if (n > 0) { A.mag += n; A.res -= n; } }
    pl.boltNeeded = false; pl.boltA = null; pl.reload = null;
    this.weaponIdx = i;
    // the change takes time: the old one goes down out of view, the new one comes up (a handgun's
    // quick, a long gun half a second, something heavy a second). It's swapped in the hands at the bottom
    const nw = WEAPONS[this.inventory[i]], T = nw.cat === 'heavy' || (nw.cat === 'explosives' && nw.twoHanded) ? 1 : nw.cat === 'pistols' || nw.melee || !nw.twoHanded ? 0.25 : 0.5;
    const S = this.swap, down = Math.min(0.2, T * 0.35);
    // the old one lowered (the same sound as coming off the sights) with a rattle of kit
    if (!S || S.set) { this.aimSndT = performance.now(); this.audio.play('unaim', 1); this.audio.play('gear', 0.7); }
    // (changing your mind on the way down: it carries on down from where it is)
    this.swap = { t: S && !S.set ? S.t * down / S.down : 0, T, down, key: this.inventory[i], set: false };
    this.updateWeaponHud();
  }
  updateSwap(dt) {
    const S = this.swap, pl = this.player;
    if (!S || !pl) return;
    S.t += dt;
    if (!S.set && S.t >= S.down) { S.set = true; if (pl.alive) { pl.setWeapon(this.gunDef(S.key)); this.audio.play('aim', 1); this.audio.play('gear', 0.8); } }
    pl.cooldown = Math.max(pl.cooldown, S.T - S.t);   // (nothing fires till it's up)
    if (S.t >= S.T) this.swap = null;
  }

  // ------------------------------------------------------------ game state
  reset(keepLevel = false) {
    this.stamina = 1; this.blown = false;
    for (const c of this.characters) c.dispose();
    this.characters = []; this.brains = [];
    for (const l of this.loose || []) this.scene.remove(l.obj);
    for (const k of this.casings || []) this.scene.remove(k.m);
    this.casings = [];
    this.audio.hushAll?.();
    this.loose = [];
    for (const pr of this.props || []) this.scene.remove(pr.mesh);
    this.props = [];
    for (const v of this.vehicles || []) v.dispose();
    this.vehicles = []; this.pda?.close();
    this.clearMedkits();
    this.fx.reset(); this.debris.reset(); this.glass.reset(); this.damage.reset();
    this.radial?.show(false);
    this.picking = false; $('teampick').style.display = 'none';
    if (this.running && !keepLevel) { const th = this.pickTheme(); if (th === 'open') { this.career = Career.load() || new Career(); if (this.mission && this.career.job?.id !== this.mission.id) this.mission = null; } this.setLevel(th === 'open' ? generateWorld(this.scene, this.mission ? this.mission.seed : this.career.seed, { theme: this.mission?.theme || 'hub' }) : th === 'exp' ? generateArena(this.scene, 1, 'facility', { empty: true }) : generateArena(this.scene, 1, th)); if (th === 'exp') this.env.experimental = true; }
    // forest, jungle and desert have sides: you're on the team picked, they're on the other
    this.factions = this.running && !this.env.experimental ? factionsFor(this.env.theme, this.view.team ?? 0) : null;
    this.inventory = [...(this.factions?.player.start.filter(k => WEAPONS[k]) || ARENA_ARSENAL)];
    this.ammo = {};   // the player's rounds, per weapon: { mag: in the gun, res: spare (from the bag) }
    this.inv?.close(); this.prone = false;
    this.clearContainers();
    // what you carry: in the open world it's your career (kept between runs); an arena hands you a
    // fresh kit each time
    if (this.running && this.env.open) {
      if (!this.career || this.career.temp) this.career = Career.load() || new Career();
      if (this.career.weapons == null || (!this.career.weapons.length && !this.career.deaths && !this.career.done.length)) { this.career.starter(this.fitSlots(['ar15', 'glock'].filter(k => WEAPONS[k]))); this.career.save(); }
      this.inventory = this.career.weapons.filter(k => WEAPONS[k] && slotOf(WEAPONS[k]));   // (a blade from an old save: gone)
      for (const k of this.inventory) { const w = WEAPONS[k]; if (w.magSize) this.ammoOf(k).mag = Math.min(w.magSize, this.career.mags[k] ?? w.magSize); }
    } else {
      this.career = new Career({ cash: 0 }); this.career.temp = true;
      if (!this.env?.experimental) this.career.starter(this.inventory = this.fitSlots(this.inventory));
    }
    this.sortInventory();
    this.blood.reset();
    this.over = false; this.overTime = 0; this.deathCut = false;
    this.audio.deathReset?.(); $('blackout').style.display = 'none';
    this.wave = 1; this.spawnQueue = []; this.spawnTimer = 0; this.waveClearT = 0;
    this.stats = { kills: 0, headshots: 0, severed: 0 };
    this.weaponIdx = 0; this.swap = null;
    this.player = new Character(this, 'player', this.env.start.x, this.env.start.z, Math.PI, (this.inventory.length ? this.gunDef(this.inventory[0]) || WEAPONS[this.inventory[0]] : WEAPONS.fists));   // (nothing carried: bare hands)   // (as it's fitted: its light and sight on it from the start)
    this.player.speed = 4.2;
    this.player.twoHand = true;   // every gun in both hands by default (middle click lets go)
    this.player.laneZ = this.env.start.z;
    if (this.env.terrain) this.player.teleport(this.env.start.x, this.env.start.y, this.env.start.z);
    this.look = { yaw: 0, pitch: 0, aimYaw: 0, aimPitch: 0 }; this.fpEyeY = null; this.thirdPerson = false; this.vmKick = null; this.fpSwing = null; this.fpBash = null; this.leanP = 0; this.leanShown = 0; this.leanAmt = 0; this.fpHeat = 0; this.fpPunch = null; this.fpFiring = 0;
    this.characters.push(this.player);
    $('gameover').style.display = 'none';
    // an arena map with sides: pick yours first (asked once a match, before anything's started)
    if (this.running && !keepLevel && !this.env.open && !this.env.experimental && FACTIONS[this.env.theme]) { this.teamPick(); this.updateWeaponHud(); return; }
    if (this.hub.ride) { this.scene.remove(this.hub.ride.m); this.hub.ride = null; this.audio.engineStop?.('ride'); }
    this.hub.obj = null; this.hub.npcs = []; this.hub.cars = []; this.marks = [];
    if (this.running) { if (this.env.open) { this.setupOpen(); if (this.mission) this.hub.setupMission(); else if (this.env.town?.places?.warehouse) this.hub.setupHub(); } else if (!this.env.experimental) { this.queueWave(1); this.placePickups(); } }
    this.updateWeaponHud();
  }

  // ---- the open map: no waves. Some places have a few guards posted (made when you come near, so
  // a mile of map isn't simulating people nobody can see); each place has a gun and a medkit lying about
  setupOpen() {
    this.garrisons = [];
    const env = this.env, pl = this.player, home = !!env.town?.places?.warehouse && !this.mission;
    for (const p of env.pois) {
      const near = Math.hypot(p.x - pl.root.x, p.z - pl.root.z) < p.r + 60;
      if (p.kind === 'town' || p.kind === 'airport' || (p.community && Math.random() > 0.3)) continue;   // (where people live: mostly nobody posted with guns; now and then they're there among them, and you find out when you get there)
      // (a minicopter: hardly ever, and somewhere well guarded)
      const copter = !home && p.kind === 'compound' && !near && Math.random() < 0.08;
      if (!home && (copter || Math.random() < (near ? 0.15 : this.mission ? 0.35 : 0.55))) {
        const n = 2 + Math.floor(Math.random() * (p.kind === 'compound' || p.kind === 'village' ? 4 : 2)) + (copter ? 5 : 0);
        const spots = (p.posts || []).slice().sort(() => Math.random() - 0.5);
        const at = [];
        for (let i = 0; i < n; i++) {
          if (spots[i]) at.push(spots[i]);
          else { const a = Math.random() * 6.28, d = rand(4, p.r * 0.6), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; at.push({ x, y: env.groundAt(x, z, 1e4), z }); }
        }
        this.garrisons.push({ poi: p, at, made: false, alert: false, chars: [] });
      }
      // a quad or two parked about the places, a minicopter at the outposts and compounds
      const K = p.kind, lived = K === 'gas' || K === 'village' || K === 'farm' || K === 'cabins' || K === 'ranch' || K === 'hamlet';
      if ((lived || K === 'camp' || K === 'checkpoint' || K === 'outpost') && Math.random() < 0.75) this.placeVehicle(['desert', 'jungle'].includes(this.env.theme) && Math.random() < 0.6 ? (Math.random() < 0.5 ? 'tuktuk' : 'scooter') : this.env.theme === 'newyork' && Math.random() < 0.5 ? 'scooter' : 'quad', p, p.r * 0.7);
      if (lived && Math.random() < 0.55) this.placeVehicle(randomCar(this.env.theme), p, p.r * 0.7);   // (the family car out front)
      // pickups: plain ones about the villages and fuel stops, technicals at the armed places
      if ((lived || K === 'compound') && Math.random() < 0.5) this.placeVehicle('truck', p, p.r * 0.7);
      if ((p.kind === 'checkpoint' || p.kind === 'camp' || p.kind === 'outpost' || p.kind === 'compound') && Math.random() < 0.2) this.placeVehicle('technical', p, p.r * 0.7);
      if (copter) this.placeVehicle('heli', p, p.r * 0.5);
      // a gun case: raaare, but worth the trip when there is one (anything from a decent rifle to a belt-fed)
      for (const s of env.loot.filter(l => !home && Math.random() < 0.08 && Math.hypot(l.x - p.x, l.z - p.z) < p.r + 10).slice(0, 1)) {
        const r = Math.random(), key = pickupLoadout(r < 0.45 ? 2 : r < 0.8 ? 3 : r < 0.98 ? 4 : 6), L = rollLoot('guncase');
        if (ITEMS[gunItem(key)]) { L.grid.add(gunItem(key), 1); const gc = L.grid.cells.find(c => c?.id === gunItem(key)); if (gc) { gc.c = 0.7 + Math.random() * 0.3; gc.a = WEAPONS[key].magSize || 0; } }
        const q = this.floorSpot(s, 0, 4) || { x: s.x, y: env.groundAt(s.x, s.z, s.y + 1.5), z: s.z };
        this.addContainer('guncase', q.x, q.y, q.z, Math.random() * 6.28, L.grid, L.cash);
        const m = env.randomSpot(2, 30, s); this.addItemPickup(Math.random() < (this.mission ? 0.05 : 0.6) ? 'injector' : 'plate', 1, m.x, m.y, m.z);
      }
      // things to go through: crates and lockers at the armed places, coolers and cabinets where people live
      const kinds = { village: ['cabinet', 'cooler', 'cabinet', 'locker'], compound: ['crate', 'crate', 'locker', 'medbox'], outpost: ['crate', 'medbox'], checkpoint: ['crate', 'cooler'], camp: ['cooler', 'crate', 'locker'], gas: ['cooler', 'cabinet'], oasis: ['cooler'], crash: ['crate', 'medbox'], ruins: ['locker'] }[p.kind] || [];
      for (const kind of kinds) {
        const q = this.floorSpot(p, 3, p.r * 0.85); if (q) this.addContainer(kind, q.x, q.y, q.z);
      }
    }
    // the furniture worth going through (fridges, wardrobes, desks: see furnish.js), out on a job: about half of it
    // (not too many: a city's full of furniture. Crates are mostly empty; a map holds forty at most)
    if (!home && this.mission) { let n = 0; for (const s of (env.stores || []).slice().sort(() => Math.random() - 0.5)) if (n < 40 && Math.random() < (s.kind === 'crate' ? 0.15 : 0.35)) { n++; this.addContainer(s.kind, s.x, s.y, s.z, 0, undefined, undefined, s.name); } }
    // and one of each a short walk from where you start
    if (!home && !this.mission) {
      this.placeVehicle('quad', { x: pl.root.x, z: pl.root.z }, 7);
      this.placeVehicle('truck', { x: pl.root.x, z: pl.root.z }, 10);
    }
    this.announce(this.startLine());
  }
  // hunger and thirst (open maps, with a career): each runs empty in 15 minutes (sooner sprinting, thirst
  // sooner in the desert heat); low, your wind comes back slowly; empty, you weaken, a little at a time
  needs(dt) {
    const C = this.career, pl = this.player; if (!C || !this.env.open || !pl?.alive || this.paused) return;
    if (this._needPl !== pl) { this._needPl = pl; C.food = Math.max(C.food ?? 1, 0.5); C.drink = Math.max(C.drink ?? 1, 0.5); }   // (a new life starts fed enough)
    const k = dt / 900 * (this.sprinting ? 1.4 : 1), hot = this.env.themeT?.veg === 'desert' ? 1.3 : 1;
    const f0 = C.food ?? 1, d0 = C.drink ?? 1;
    C.food = Math.max(0, f0 - k); C.drink = Math.max(0, d0 - k * hot);
    for (const [a, b, w] of [[f0, C.food, 'HUNGRY'], [d0, C.drink, 'THIRSTY']]) { if (a >= 0.2 && b < 0.2) this.msg(`${w} · EAT OR DRINK SOMETHING`); if (a > 0 && b <= 0) this.msg(`STARVING · ${w === 'HUNGRY' ? 'FIND FOOD' : 'FIND WATER'}`); }
    const empty = (C.food <= 0) + (C.drink <= 0);
    if (empty && (this._needT = (this._needT || 0) + dt) > 4) { this._needT = 0; pl.hp = Math.max(0, pl.hp - pl.hpMax * 0.01 * empty); if (pl.hp <= 0) pl.kill('starved'); }
  }
  // a vehicle parked on open, fairly level ground about `from`, at least minD off
  placeVehicle(kind, from, minD, yaw) {
    const env = this.env;
    for (let i = 0; i < 120; i++) {
      const s = env.randomSpot(minD + i * 0.4, 6, from);   // (further out the longer it looks)
      if (!s || (env.waterAt?.(s.x, s.z) && i < 110)) continue;   // (not in the water)
      const n = env.terrain ? env.terrain.normalAt(s.x, s.z) : _up;
      if (n.y < (i < 60 ? 0.96 : 0.9) || Math.abs(s.y - env.floorAt(s.x, s.z)) > 0.05) continue;
      const r = kind === 'heli' ? 4 : kind === 'truck' || kind === 'technical' || CAR_STYLES[kind] ? 2.8 : 1.6;   // (room for the blades; a truck's length)
      if (env.near(s.x, s.z, r).some(b => b.max.x > s.x - r && b.min.x < s.x + r && b.max.z > s.z - r && b.min.z < s.z + r && b.max.y > s.y + 0.1 && b.min.y < s.y + 2.5)) continue;
      if (this.vehicles.some(v => Math.hypot(v.pos.x - s.x, v.pos.z - s.z) < r + 4)) continue;
      const v = new Vehicle(this, kind, s.x, s.y, s.z, yaw ?? Math.random() * Math.PI * 2);
      this.vehicles.push(v);
      return v;
    }
    return null;
  }
  nearestVehicle() {
    const pl = this.player; if (!pl) return null;
    let best = null, bd = 2.6;
    for (const v of this.vehicles) {
      if ((v.rider && (!v.gunKey || v.gunner)) || v.dead) continue;
      let d = Math.hypot(v.pos.x - pl.root.x, v.pos.z - pl.root.z) - (v.kind === 'heli' ? 0.3 : 0);
      if (v.def.pbox) { const l = this.vehLocal(v, pl.root.x, pl.root.z); d = Math.hypot(Math.max(0, Math.abs(l.x) - v.def.pbox[0]), Math.max(0, Math.abs(l.z) - v.def.pbox[2])) + 0.6; }
      if (d < bd && Math.abs(v.pos.y - pl.rootY - 0.7) < 1.6 && (pl.seat || this.lookingAtVehicle(v))) { bd = d; best = v; }
    }
    // (a body or a crate you're looking at, nearer your line of sight than the car is: that's what F
    // is for, not getting in)
    if (best && !pl.seat) {
      const box = this.nearestContainer();
      if (box) {
        const yaw = this.look?.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const bp = this.containerPos(box), bx = bp.x - pl.root.x, bz = bp.z - pl.root.z, bl = Math.hypot(bx, bz) || 1;
        const vx = best.pos.x - pl.root.x, vz = best.pos.z - pl.root.z, vl = Math.hypot(vx, vz) || 1;
        if ((bx * fx + bz * fz) / bl > (vx * fx + vz * fz) / vl - 0.15) return null;
      }
    }
    return best;
  }
  // is the way you're facing (on the ground plane) into the machine's footprint, close by? You have to
  // look at a car to be offered it: one parked beside a body you're looting stays out of the way
  lookingAtVehicle(v) {
    const pl = this.player, yaw = this.look?.yaw || 0;
    const B = v.def.pbox || [0.9, 0, 1.1], ex = B[0] + 0.25, ez = B[2] + 0.25;
    const l = this.vehLocal(v, pl.root.x, pl.root.z), ox = l.x, oz = l.z;
    const dl = _v.set(-Math.sin(yaw), 0, -Math.cos(yaw)).applyQuaternion(_qf.copy(v.q).invert()), dx = dl.x, dz = dl.z;
    // (standing in it already: yes)
    if (Math.abs(ox) < ex && Math.abs(oz) < ez) return true;
    let t0 = 0, t1 = 3.2;
    for (const [o, d, e] of [[ox, dx, ex], [oz, dz, ez]]) {
      if (Math.abs(d) < 1e-6) { if (Math.abs(o) > e) return false; continue; }
      let a = (-e - o) / d, b = (e - o) / d; if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
    }
    return true;
  }
  // a world point (x, z) in a vehicle's own frame
  // what's moving near you (cars going, people about): the street lamps over them redraw their shadows
  lightMovers() {
    const M = this._movers || (this._movers = []), cp = this.camera.position; M.length = 0;
    for (const v of this.vehicles) if (v.vel.lengthSq() > 0.04 || v.w.lengthSq() > 0.01) M.push(v.pos);
    for (const c of this.characters) if (c.alive && (c.root.x - cp.x) ** 2 + (c.root.z - cp.z) ** 2 < 6400) M.push(c.root);
    return M;
  }
  // the GPS: a green line along the roads to the job (the nearest thing marked for it), an aqua one to
  // the ping you put on the map. Worked out again every half second or so, on the open maps only
  gpsTick() {
    const pl = this.player, env = this.env;
    if (!env?.open || !pl || !this.running) { this.routes = null; return; }
    const now = performance.now(); if (now - (this._gpsT || 0) < 500) return; this._gpsT = now;
    if (!this.gps || this.gps.env !== env) { this.gps = new GPS(env); this.ping = null; }
    const at = pl.seat ? pl.seat.pos : pl.root, R = [];
    let goal = null, gd = Infinity, gpts = null;
    const cand = (this.marks || []).filter(m => m.gps), len = (P) => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); return s; };
    const keyOf = (m) => `${Math.round(m.x)},${Math.round(m.z)}`;
    if (cand.length > 1) {
      // (several to go for: the nearest by the roads, not as the crow flies; worked out every few seconds)
      if (now - (this._gpsPickT || 0) > 4000 || !cand.some(m => keyOf(m) === this._gpsKey)) {
        this._gpsPickT = now; let best = Infinity;
        for (const m of cand) { const P = this.gps.route(at.x, at.z, m.x, m.z), L = len(P); if (L < best) { best = L; goal = m; gpts = P; } }
        this._gpsKey = goal && keyOf(goal);
      } else goal = cand.find(m => keyOf(m) === this._gpsKey);
    } else goal = cand[0] || null;
    if (goal) gd = Math.hypot(goal.x - at.x, goal.z - at.z);
    if (goal && gd > 25) R.push({ col: '#ffd23a', pts: gpts || this.gps.route(at.x, at.z, goal.x, goal.z) });
    if (this.ping) { const d = Math.hypot(this.ping.x - at.x, this.ping.z - at.z); if (d < 12) { this.ping = null; this.msg('REACHED YOUR PING'); } else R.push({ col: '#4ad6c8', pts: this.gps.route(at.x, at.z, this.ping.x, this.ping.z) }); }
    this.routes = R.reverse();   // (the job's line drawn last: on top where they share a road)
  }
  // standing at the back of a car or a pickup (its trunk or tailgate), facing it more or less
  atTrunk(v) {
    const pl = this.player; if (!pl || !v || v.dead || v.kind === 'heli' || v.upright() < 0.5) return false;
    const l = this.vehLocal(v, pl.root.x, pl.root.z), H = v.boxH;
    return l.z < -H.z + 0.3 && l.z > -H.z - 1.7 && Math.abs(l.x) < H.x + 0.2;
  }
  // the nearest person ahead of you who isn't out to kill you (within 14 m)
  facingCiv() {
    const pl = this.player, yaw = this.look?.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw); let best = null, bd = 14;
    for (const c of this.characters) {
      if (!c.civ || !c.alive || !c.conscious || !c.standing || c.dead || c.state === 'ragdoll' || c.state === 'dying') continue;   // (not someone who's down)
      const dx = c.root.x - pl.root.x, dz = c.root.z - pl.root.z, d = Math.hypot(dx, dz);
      if (d < bd && (d < 2 || (dx * fx + dz * fz) / d > 0.8)) { bd = d; best = c; }
    }
    return best;
  }
  // the car whose trunk you're standing at (looking at it or not)
  trunkVehicle() {
    const pl = this.player; if (!pl || pl.seat) return null;
    for (const v of this.vehicles) if (!v.rider && Math.hypot(v.pos.x - pl.root.x, v.pos.z - pl.root.z) < 6 && Math.abs(v.pos.y - pl.rootY - 0.7) < 1.6 && this.atTrunk(v)) return v;
    return null;
  }
  // holding F at the trunk: after a moment it opens (what's in it rolled the first time)
  trunkTick() {
    const now = performance.now(), dt = Math.min(0.1, (now - (this._trunkLast || now)) / 1000); this._trunkLast = now;
    const T = this.trunkHold; if (!T) return;
    if (!this.keys.f || !this.atTrunk(T.v) || this.player?.seat) { if (!this.keys.f) this.trunkHold = null; return; }
    T.t += dt;
    if (T.t >= 0.6) {
      this.trunkHold = null; const v = T.v;
      if (!v.trunk) { const L = rollLoot('trunk'); v.trunk = { kind: 'trunk', name: trunkName(v), grid: L.grid, cash: L.cash, x: v.pos.x, y: v.pos.y, z: v.pos.z }; }
      this.audio.play('gear', 0.7, v.pos.clone()); this.search(v.trunk);
    }
  }
  // a car's top in its own frame, from front (z+) to back: hood, windscreen, roof, boot (the same
  // profile bodies landing on it use)
  carTopL(v, z) {
    const box = v.def.pbox || [0.6, 0.8, 1.05]; let top = box[1];
    if (v.car) top = z > 1.3 ? 0.44 : z > 0.7 ? box[1] + (0.44 - box[1]) * (z - 0.7) / 0.6 : z < -1.75 ? (v.def.boot ? 0.42 : 0.78) : top;
    return top;
  }
  // stopped cars near you become things to climb onto, stand on and vault: their tops in half-metre
  // cells (env.extra, which env.near hands out with the level's boxes)
  carTops() {
    const env = this.env, pl = this.player; if (!env) return;
    const L = env.extra || (env.extra = []); L.length = 0;
    if (!pl || pl.seat || !this.running) return;
    for (const v of this.vehicles) {
      if (!v.car || v.kind === 'heli' || v.vel.lengthSq() > 0.25 || v.rider) continue;
      if (Math.abs(v.pos.x - pl.root.x) > 12 || Math.abs(v.pos.z - pl.root.z) > 12) continue;
      const up = v.axis ? v.axis(1, _v3c) : null; if (up && up.y < 0.9) continue;   // (on its side or roof: no)
      const box = v.def.pbox || [0.6, 0.8, 1.05], G = v._tops || (v._tops = { cells: [] });
      const nx = Math.max(1, Math.round(box[0] * 2 / 0.5)), nz = Math.max(1, Math.round(box[2] * 2 / 0.5)), dx = box[0] * 2 / nx, dz = box[2] * 2 / nz;
      let k = 0; G.x0 = G.z0 = Infinity; G.x1 = G.z1 = -Infinity;
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        const lx0 = -box[0] + i * dx, lz0 = -box[2] + j * dz, top = this.carTopL(v, lz0 + dz / 2);
        const b = G.cells[k] || (G.cells[k] = { min: new THREE.Vector3(), max: new THREE.Vector3(), car: v });
        b.min.set(Infinity, v.pos.y - 0.55, Infinity); b.max.set(-Infinity, v.pos.y + top, -Infinity);
        for (const [cx, cz] of [[lx0, lz0], [lx0 + dx, lz0], [lx0, lz0 + dz], [lx0 + dx, lz0 + dz]]) {
          const w = _v.set(cx, 0, cz).applyQuaternion(v.q);
          b.min.x = Math.min(b.min.x, v.pos.x + w.x); b.max.x = Math.max(b.max.x, v.pos.x + w.x); b.min.z = Math.min(b.min.z, v.pos.z + w.z); b.max.z = Math.max(b.max.z, v.pos.z + w.z);
        }
        G.x0 = Math.min(G.x0, b.min.x); G.x1 = Math.max(G.x1, b.max.x); G.z0 = Math.min(G.z0, b.min.z); G.z1 = Math.max(G.z1, b.max.z);
        k++;
      }
      G.cells.length = k; L.push(G);
    }
  }
  vehLocal(v, x, z) { return _v.set(x - v.pos.x, 0, z - v.pos.z).applyQuaternion(_qf.copy(v.q).invert()); }
  // a technical: whichever seat's nearer (the cab or the gun in the bed) unless that one's taken
  vehRole(v) {
    if (!v.gunKey) return 'drive';
    if (v.rider) return 'gun'; if (v.gunner) return 'drive';
    return this.vehLocal(v, this.player.root.x, this.player.root.z).z < -0.9 ? 'gun' : 'drive';
  }
  // the tank, as a row of bars (open world only)
  fuelGauge(v) {
    if (!this.env.open || v.fuel === undefined) return '';
    const f = v.fuel, n = Math.ceil(f * 10), col = f <= 0 ? '#e33' : f < 0.2 ? '#e8a23a' : '#cfe8c0';
    return `<div style="color:${col}">FUEL ${'▮'.repeat(n)}${'▯'.repeat(10 - n)} ${f <= 0 ? 'EMPTY · USE A GAS CAN' : Math.round(f * 100) + '%'}</div>`;
  }
  // a gas can poured into the nearest machine (in it, or within a few metres)
  // an empty can and a car beside you: a hose down its filler, up to half a tank out of it into the can
  // (what comes out is the can you get: a full one, a quarter, the dregs)
  siphon() {
    const pl = this.player, C = this.career; if (pl.seat) { this.msg('GET OUT OF THE CAR FIRST'); return; }
    let best = null, bd = 4.5;
    for (const v of this.vehicles) { if (v.dead || v.kind === 'heli' || (v.ai && !v.ai.done && v.vel.length() > 0.5)) continue; const d = Math.hypot(v.pos.x - pl.root.x, v.pos.z - pl.root.z); if (d < bd) { bd = d; best = v; } }
    if (!best) { this.msg('NO CAR CLOSE ENOUGH TO SIPHON'); return; }
    const f = best.fuel ?? 1;
    if (f < 0.06) { this.msg(`THE ${best.name}'S TANK IS DRY`); return; }
    const take = Math.min(0.5, f), id = take >= 0.449 ? 'gascan' : take >= 0.195 ? 'gascan_q' : 'gascan_l', got = ITEMS[id].fuel;
    C.bag.take('gascan_e', 1); C.bag.add(id, 1);
    best.fuel = Math.max(0, f - got); C.save(this);
    this.audio.play('splash', 0.45, best.pos.clone());
    this.msg(`SIPHONED THE ${best.name} · ${ITEMS[id].name} · ITS TANK ${Math.round(best.fuel * 100)}%`);
    this.inv?.render?.();
  }
  refuel(it) {
    const pl = this.player;
    let best = pl.seat || null, bd = 4.5;
    if (!best) for (const v of this.vehicles) { if (v.dead) continue; const d = Math.hypot(v.pos.x - pl.root.x, v.pos.z - pl.root.z); if (d < bd) { bd = d; best = v; } }
    if (!best) { this.msg?.('NO VEHICLE CLOSE ENOUGH'); return false; }
    if (best.fuel >= 0.99) { this.msg?.('THE TANK IS FULL'); return false; }
    best.fuel = Math.min(1, best.fuel + (it.fuel || 0.5));
    this.audio.play('splash', 0.5, best.pos.clone());
    this.msg?.(`${best.name} FUEL ${Math.round(best.fuel * 100)}% · THE EMPTY CAN'S IN YOUR BAG`);
    // (the can, emptied, back in the bag once the full one's gone from it: fill it at a pump, or siphon with it)
    setTimeout(() => { const left = this.career?.bag.add('gascan_e', 1); if (left) this.msg?.('NO ROOM FOR THE EMPTY CAN'); this.inv?.render?.(); }, 0);
    return true;
  }
  // a prompt's "KEY · WHAT IT DOES · KEY · ..." lines as a list, one control a row, the keys drawn as keycaps
  // the radio's volume: a knob turning and a bar filling, bottom middle; gone a moment after you stop
  radioKnob(v) {
    let el = $('radiovol');
    if (!el) {
      el = document.createElement('div'); el.id = 'radiovol';
      el.innerHTML = '<div class="rk"><i></i></div><div class="rb"><b></b></div><span></span>';
      ($('prompt')?.parentElement || document.body).appendChild(el);   // (in the HUD's layer: over the game's canvas)
    }
    el.querySelector('.rk').style.transform = `rotate(${-135 + 270 * v}deg)`;
    el.querySelector('.rb b').style.height = `${Math.round(v * 100)}%`;
    el.querySelector('span').textContent = Math.round(v * 100);
    el.classList.add('on'); clearTimeout(this._rkT); this._rkT = setTimeout(() => el.classList.remove('on'), 1400);
  }
  keyList(html, inline = false) {
    const KEY = /^(HOLD |TAP )?(HOLD R|F|V|M|G|T|Y|R|E|Q|C|N|W|S|LMB|RMB|SPACE|SHIFT|A\/D|[1-9])$/;
    return html.replace(/<div>([^<]*·[^<]*)<\/div>/g, (_, txt) => {
      const rows = [];
      for (const t of txt.split(' · ')) {
        const k = KEY.exec(t.trim());
        if (k) rows.push({ k: `${k[1] ? `<span class="kpre">${k[1].trim()}</span>` : ''}${k[2].split('/').map(x => `<kbd>${x}</kbd>`).join('')}`, a: [] });
        else if (rows.length) rows[rows.length - 1].a.push(t); else rows.push({ k: '', a: [t] });
      }
      if (inline) return `<div class="kline">${rows.map(r => `<span class="kitem">${r.k}<span class="ka">${r.a.join(' · ')}</span></span>`).join('')}</div>`;
      return `<div class="klist">${rows.map(r => `<div class="krow"><span class="kk">${r.k}</span><span class="ka">${r.a.join(' · ')}</span></div>`).join('')}</div>`;
    });
  }
  enterVehicle(v, role = this.vehRole(v)) {
    if (role === 'drive' && v.kind !== 'heli' && v.kind !== 'jet' && !v.def?.air) { this.lastDriven = v; if (v.airCar && this.career) { this.career.airCar = null; v.airCar = false; } }   // (the car left at the airfield: yours again once you're in it)
    // (anybody else in your seat's row or the back: hauled out first, the dead and the living)
    if (role === 'drive') {
      const B = v.ai; if (B?.crew) { for (const m of B.crew) if (m.c || m.alive) B.evict(m); B.done = true; B.exits = []; v.ai = null; }
      for (const c of [...this.characters]) if (c !== this.player && c.seat === v && v.gunner !== c) {
        const side = c.seatSlot?.side ?? 1, e = v.def.exit || [1.2, 0, 0], w = v.toWorld(_v.set(e[0] * side, 0, (c.seatSlot?.z ?? 0) + e[2]), new THREE.Vector3());
        this.dropBody(c, v, w, this.env.groundAt(w.x, w.z, v.pos.y + 1.5));
      }
      v.input = { thr: 0, brake: 0, steer: 0, hand: 0, pitch: 0, roll: 0, yaw: 0, lift: 0 };
    }
    if (v.kind !== 'heli') this.lastVeh = v;
    // (a car whose radio you've not touched: as you had the last one, on or off; never from a gun in the back)
    if (role === 'drive' && v.radio === undefined && v.kind !== 'heli') v.radio = !!this.radioPref;
    // (the first time in a car: tell them about its trunk, and how to get into it)
    const tips = this.career ? (this.career.tips ||= {}) : {};
    if (this.rules && (v.car || v.truck) && !tips.trunk) {
      tips.trunk = 1; this.career?.save();
      const bed = trunkName(v);
      setTimeout(() => { this.msg(`TIP · THIS ${v.name || 'CAR'} HAS A ${bed} TO STORE LOOT IN`, 7); this.msg(`GET OUT, STAND AT THE BACK AND HOLD F TO OPEN IT`, 7); this.msg(`R · RADIO ON/OFF · HOLD R + SCROLL · VOLUME · N · NEXT SONG`, 7); }, 1200);
    }
    const pl = this.player;
    if (pl.reload) { (this.rlMem || (this.rlMem = {}))[pl.reload.key] = pl.reload; pl.reload = null; }   // (remembered for later)
    pl.stumble = null; pl.mantle = null; pl.dropRope?.(); pl.setJetOn?.(false);
    pl.seat = v; pl.state = 'ride'; pl.stateTime = 0;
    if (!this.music.tracks.length && !tips.radio) { tips.radio = 1; this.career?.save(); setTimeout(() => this.msg('CAR RADIO · PICK A MUSIC FOLDER IN OPTIONS > MUSIC, IT PLAYS ON SHUFFLE', 6), 900); }
    if (role === 'gun') { v.gunner = pl; v.tYaw = 0; v.tPitch = 0; } else v.rider = pl;
    this.ads = 0; this.adsP = 0; this.sprinting = false; this.sprintAmt = 0; this.fpSwing = null; this.fpBash = null; this.smoke = null;
    this.vcam.start(v, this.look.yaw); v.cmd = { p: 0, r: 0, idle: 9, lock: false };
    this.lookDX = this.lookDY = this.freeDX = this.freeDY = 0;
    this.audio.play('gear', 0.9);
  }
  // a body out of a car door: limp, tipped out sideways onto the road, and dead if it wasn't quite
  dropBody(c, v, w, y) {
    c.seat = null; c.slump = false; c.crewOf = null; c.seatSlot = null; c.state = 'active';
    if (v.rider === c) v.rider = null;
    c.teleport(w.x, y + 0.25, w.z);
    const ox = w.x - v.pos.x, oz = w.z - v.pos.z, L = Math.hypot(ox, oz) || 1;
    for (const pt of c.particles) pt.o.set(pt.p.x - ox / L * 0.035, pt.p.y + 0.01, pt.p.z - oz / L * 0.035);
    if (c.alive) c.kill('vehicle'); else { c.state = 'dead'; c.stateTime = 0; }
    this.audio.play('bodyfall', 0.7, new THREE.Vector3(w.x, y, w.z));
  }
  // off it: beside it on the left (or the right, or on top, whichever's clear); dead, just let go
  leaveVehicle(c, dead = false) {
    const v = c.seat; if (!v) return;
    if (c.isPlayer) { this.driveBy = null; this.dbReload = null; v.leanOut = 0; if (this.dbGun) this.dbGun.visible = false; if (this._dbDot) this._dbDot.style.display = 'none'; }
    const gunner = v.gunner === c;
    c.seat = null; c.offVeh = v; c.offT = performance.now();   // (a moment's grace from your own blades as you climb out)
    if (gunner) v.gunner = null;
    else { v.rider = null; v.input = { thr: 0, brake: 1, steer: 0, hand: 0, pitch: 0, roll: 0, yaw: 0, lift: 0 }; }
    // (you get out and leave it running: ticking over, lamps on)
    if (c.isPlayer && !gunner && !dead && v.kind !== 'heli' && !v.dead && (v.fuel ?? 1) > 0) { v.idle = true; this.idleCar = v; }
    if (dead) return;
    const env = this.env;
    let spot = null;
    // jumping out in the air: out of the side at the height you were, and down you go
    const hAir = v.pos.y - env.groundAt(v.pos.x, v.pos.z, v.pos.y + 0.5);
    if (hAir > 2.5) {
      const e = gunner ? v.def.exit2 : v.def.exit, w = v.toWorld(_v.set(e[0], 0, e[2]), new THREE.Vector3());
      spot = { x: w.x, y: Math.max(env.groundAt(w.x, w.z, v.pos.y + 0.5), v.pos.y - 0.6), z: w.z };
    }
    for (const sx of [1, -1]) {
      if (spot) break;
      const e = gunner ? v.def.exit2 : v.def.exit, w = v.toWorld(_v.set(e[0] * sx, 0, e[2]), new THREE.Vector3());
      const y = env.groundAt(w.x, w.z, v.pos.y + 1.2);
      if (Math.abs(y - v.pos.y) > 2) continue;
      if (env.near(w.x, w.z, 0.4).some(b => w.x > b.min.x - 0.35 && w.x < b.max.x + 0.35 && w.z > b.min.z - 0.35 && w.z < b.max.z + 0.35 && b.min.y < y + 1.7 && b.max.y > y + 0.05)) continue;
      spot = { x: w.x, y, z: w.z }; break;
    }
    if (!spot) spot = { x: v.pos.x, y: env.groundAt(v.pos.x, v.pos.z, v.pos.y + 2.5), z: v.pos.z };
    c.state = 'active'; c.stateTime = 0; c.heading = c.wantHeading = v.yaw();
    c.teleport(spot.x, spot.y, spot.z);
    if (hAir > 2.5) { c.airborne = true; c.vy = v.vel.y; c.peakY = spot.y; c.rootVel.set(v.vel.x, 0, v.vel.z); }   // (carrying the machine's speed)
    for (const pt of c.particles) pt.t.copy(pt.p);   // (the pose targets were left where you got on)
    c.aimPoint.set(spot.x - Math.sin(c.heading + Math.PI) * 5, spot.y + 1.3, spot.z - Math.cos(c.heading + Math.PI) * 5);
    if (c.fpHand) c.fpHand.set(spot.x, spot.y + 1.3, spot.z); if (c.fpTip) c.fpTip.set(spot.x, spot.y + 1.3, spot.z);
    if (c === this.player) {
      const cy = this.camera.rotation; _v.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.look.yaw = this.look.aimYaw = Math.atan2(-_v.x, -_v.z); this.look.pitch = this.look.aimPitch = 0;
      this.fpEyeY = null; this.thirdPerson = false; this.bcView = null;
      this.audio.play('gear', 0.8);
    }
  }
  // put a vehicle that's gone over back on its wheels (you heave it over)
  flipVehicle(v) {
    const yaw = v.yaw();
    v.q.setFromAxisAngle(_up, yaw); v.pq.copy(v.q);
    v.pos.y = this.env.groundAt(v.pos.x, v.pos.z, v.pos.y + 2) + v.def.spawnH; v.pp.copy(v.pos);
    v.vel.set(0, 0, 0); v.w.set(0, 0, 0);
    this.audio.play('bodyfall', 0.6, v.pos); this.audio.play('gear', 1);
  }
  // the gun you'd lean out of a window with: the one in hand if it's one-handed, else your first sidearm
  driveByGun() {
    // (pistols only; the mouse wheel picks between them, when you've more than one)
    const ok = (k) => { const w = WEAPONS[k]; return w && w.cat === 'pistols' && w.magSize; };
    if (this.dbPick && this.inventory.includes(this.dbPick) && ok(this.dbPick)) return this.dbPick;
    const cur = this.inventory[this.weaponIdx];
    if (cur && ok(cur)) return cur;
    return this.inventory.find(ok) || null;
  }
  driveByFire(v, dt, key) {
    const pl = this.player, w = this.gunDef(key), A = this.ammoOf(key), cam = this.camera;
    // (the driver's window: knocked out with the butt the first time)
    const S = v.def.seat?.pelvis || [0.36, 0.2, -0.28], win = v.toWorld(_v.set(Math.sign(S[0] || 1) * (v.bike ? 0.5 : 0.92), S[1] + 0.72, S[2] + 0.25), new THREE.Vector3());
    if (!v.winOut && !v.bike) { v.winOut = true; this.audio.play('shatter', 0.8, win); this.debris?.burst('glass', win, null, v.axis(0, _v2).multiplyScalar(Math.sign(S[0] || 1)), 14, 0.03, 0xa8c0c8, 2.5); }
    this.dbCd = Math.max(0, (this.dbCd || 0) - dt);
    // (where the middle of the screen is, out to 80 m; the arm and the gun pointed at it)
    const aimW = _v3c.set(0, 0, -1).applyQuaternion(cam.quaternion), far = cam.position.clone().addScaledVector(aimW, 80);
    const from = v.handW && v.leanOut > 0.5 ? v.handW : win, dir = far.sub(from).normalize();
    v.leanAim = (v.leanAim || new THREE.Vector3()).copy(dir).applyQuaternion(_q2c.copy(v.q).invert());
    if (!this.dbGun) { this.dbGun = new THREE.Group(); this.scene.add(this.dbGun); }
    // (the gun you're actually holding, the same model as on foot: seen out the window in third person)
    if (this.dbGun.userData.key !== key) {
      const G = this.dbGun; G.userData.key = key;
      for (const c of [...G.children]) G.remove(c);
      const w = this.equipped?.(key) || WEAPONS[key]; G.add(makeWeaponMesh(w));
    }
    const G = this.dbGun; G.visible = !!v.handW && v.leanOut > 0.3;
    if (G.visible) {
      G.position.copy(v.handW); G.lookAt(_v.copy(v.handW).add(dir));
      // (which hand it's in, and the aim: the drawing puts it in the hand as the hand's drawn, see below)
      const ps = this.player.particles; this.dbHand = ps[P.RHA].p.distanceToSquared(v.handW) < ps[P.LHA].p.distanceToSquared(v.handW) ? P.RHA : P.LHA; (this.dbDir || (this.dbDir = new THREE.Vector3())).copy(dir);
    }
    const muz = G.visible ? _v2.copy(v.handW).addScaledVector(dir, 0.18).clone() : win;
    // (empty and there's more: straight into a reload, on its own)
    if (!this.dbReload && A.mag <= 0 && A.res > 0) { this.dbReload = { t: (w.reload || 1.6) * 1.2 }; this.audio.play('magout', 0.7); this.msg('RELOADING'); }
    if (this.dbReload) {
      this.dbReload.t -= dt;
      if (this.dbReload.t <= 0) { const n = Math.min(w.magSize - A.mag, A.res); A.mag += n; A.res -= n; this.dbReload = null; this.audio.play('magin', 0.7); this.updateWeaponHud(); }
      return;
    }
    if (!this.mouseDown || this.dbCd > 0) return;
    if (!w.auto && this.firedThisPress) return;
    if (A.mag <= 0) {
      if (A.res > 0) { this.dbReload = { t: (w.reload || 1.6) * 1.2 }; this.audio.play('magout', 0.7); this.msg('RELOADING'); }
      else { this.audio.play('dry', 1); this.firedThisPress = true; }
      return;
    }
    A.mag--; if (A.mag <= 0) this.firedEmpty = w.key; this.firedThisPress = true; this.dbCd = w.cd || 0.15;
    if (this.career?.cond && this.rules) this.career.cond[key] = Math.max(0, (this.career.cond[key] ?? 1) - 0.0005);
    this.onCombat(); this.shotAt = { x: pl.root.x, z: pl.root.z, t: performance.now() };
    const sv = pl.focus; pl.focus = 0.3; this.gunfire.fire(pl, muz, dir, { ...w, spread: (w.spread || 0.02) * 1.6 + (1 - (this.career?.cond?.[key] ?? 1)) * 0.03 }); pl.focus = sv;
    this.ejectCasing?.(pl, w, muz, dir, 0.4);
    this.shake = Math.max(this.shake, (w.shake || 0.1) * 0.5);
    this.updateWeaponHud();
  }
  // the dash: a speedometer and the gear, lit, on a little pod over the steering column (on a bike or
  // a quad, up on the bars); from the chase camera the same readout sits at the bottom of the screen
  dashTick(v) {
    const fp = v && (this.vcam?.fp ?? 0) > 0.5 && !this.thirdPerson;
    const el = this._spdHud || (this._spdHud = Object.assign(document.body.appendChild(document.createElement('div')), { id: 'spdhud' }));
    if (!el.style.cssText) el.style.cssText = 'position:fixed;left:50%;bottom:62px;transform:translateX(-50%);z-index:20;pointer-events:none;font:bold 15px "Courier New",monospace;letter-spacing:3px;color:#e6e1d5;background:rgba(8,9,10,.62);padding:5px 14px;border-radius:3px;display:none;white-space:nowrap';
    if (this._dashV && this._dashV !== v) { this._dashV.mesh.remove(this._dash.m); this._dashV = null; }
    if (!v) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
    const vf = v.vel.dot(v.axis(2, _v)), mph = Math.round(Math.abs(vf) * 2.237);
    const gear = v.manual ? (v.gear > 0 ? String(v.gear) : v.gear < 0 ? 'R' : 'N') : (v.input.thr < 0 && vf < 0.5 ? 'R' : Math.abs(vf) < 0.3 && !v.input.thr ? 'P' : 'D');
    const hd = fp ? 'none' : 'block'; if (el.style.display !== hd) el.style.display = hd;
    if (!fp) { const t = `${String(mph).padStart(3, ' ')} MPH  ·  ${gear}`; if (el.textContent !== t) el.textContent = t; }
    // the pod
    let D = this._dash;
    if (!D) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 112;
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.074), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.086, 0.04), new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.7 })); back.position.z = -0.021; m.add(back);
      D = this._dash = { cv, tex, m, k: '' };
    }
    if (this._dashV !== v) {
      const d = v.def, w = d.seat?.wheel, e = d.eye || [0, 1, 0];
      const p = w ? [0, e[1] - 0.22, e[2] + 0.58] : [e[0], e[1] - 0.3, e[2] + 0.45];   // (a car: the middle of the dash, clear of the wheel)
      D.m.position.set(...p);
      const dir = _v2.set(e[0] - p[0], e[1] - p[1], e[2] - p[2]).normalize();
      D.m.quaternion.setFromRotationMatrix(_m4c.lookAt(_v3c.set(...e), _v4c.set(...p), _v.set(0, 1, 0)));   // (square to you, upright: no roll)
      v.mesh.add(D.m); this._dashV = v; D.k = '';
    }
    D.m.visible = fp;
    if (!fp) return;
    const key = mph + gear; if (D.k === key) return; D.k = key;
    const c = D.cv.getContext('2d'); c.fillStyle = '#060708'; c.fillRect(0, 0, 256, 112);
    // the dial: 0 to 120, a needle
    const cx = 72, cy = 64, R = 46, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
    c.strokeStyle = '#3a3d44'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
    c.fillStyle = '#9a958a'; c.font = '11px "Courier New",monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let s = 0; s <= 120; s += 20) { const a = a0 + (a1 - a0) * s / 120; c.strokeStyle = '#c8c3b8'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7)); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); c.fillText(s, cx + Math.cos(a) * (R - 17), cy + Math.sin(a) * (R - 17)); }
    const an = a0 + (a1 - a0) * Math.min(mph, 125) / 120;
    c.strokeStyle = '#ff6a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(an) * (R - 4), cy + Math.sin(an) * (R - 4)); c.stroke();
    c.fillStyle = '#ff6a2a'; c.beginPath(); c.arc(cx, cy, 4, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e6e1d5'; c.font = 'bold 13px "Courier New",monospace'; c.fillText(mph, cx, cy + 26);
    // the gear
    c.strokeStyle = '#3a3d44'; c.lineWidth = 2; c.strokeRect(160, 18, 76, 76);
    c.fillStyle = gear === 'R' ? '#ff5a3a' : '#d4a017'; c.font = 'bold 54px "Courier New",monospace'; c.fillText(gear, 198, 58);
    D.tex.needsUpdate = true;
  }
  // driving: WASD (and the camera's own mouse look: see VehicleCam)
  vehicleInput(dt) {
    const pl = this.player, v = pl.seat, k = this.keys, I = v.input;
    const fw = (k.w ? 1 : 0) - (k.s ? 1 : 0), st = (k.a ? 1 : 0) - (k.d ? 1 : 0);
    if (v.gunner === pl) { this.mountedFire(v, dt); }
    // a one-handed gun out of the window: right mouse held to aim (the glass knocked out the first
    // time), left to fire. Otherwise left mouse is the horn
    const dbk = v.rider === pl && v.kind !== 'heli' && !this.smoke && this.focusHeld && !this.paused && !this.pda.open && !this.inv?.open ? this.driveByGun() : null;
    this.driveBy = dbk;
    v.leanOut = (v.leanOut || 0) + ((dbk ? 1 : 0) - (v.leanOut || 0)) * Math.min(1, dt * 7);
    if (!dbk && this.dbGun) this.dbGun.visible = false;
    { const el = this._dbDot || (this._dbDot = Object.assign(document.body.appendChild(document.createElement('div')), { id: 'dbdot' })); if (!el.style.cssText) el.style.cssText = 'position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(240,230,210,.85);box-shadow:0 0 2px #000;z-index:30;pointer-events:none;display:none'; el.style.display = dbk ? 'block' : 'none'; }
    if (dbk) this.driveByFire(v, dt, dbk);
    else if (this.dbReload) this.dbReload = null;
    // the horn: left mouse, held (a driver's got no gun out)
    if (v.rider === pl && v.kind !== 'heli') this.audio.horn?.(v.id, !dbk && this.mouseDown && !this.paused && !this.pda.open && !this.inv?.open, v.pos, v.truck ? 'truck' : v.kind);
    if (v.gunner === pl) { /* (shooting, above) */ }
    else if (v.kind !== 'heli') {
      const vf = v.vel.dot(v.axis(2, _v));
      I.steer = st;
      I.hand = k[' '] ? 1 : 0;
      if (I.hand && !v._handWas && !this.paused) this.audio.handbrake?.((this.vcam?.fp ?? 0) > 0.5, !v.bike && !CAR_STYLES[v.kind]?.open);   // (the lever, yanked)
      if (!I.hand && v._handWas) this.audio.handbrakeOff?.();
      v._handWas = I.hand;
      I.pitch = fw;
      // S brakes while it's going forward, then backs up; W the same the other way
      v.manual = !!this.view.manualGears;
      if (v.manual) {   // (the manual box: W is the gas, S the brake; which way it goes is the gear's business)
        if (v.gear == null) v.gear = 0;
        I.thr = fw > 0 ? 1 : 0; I.brake = fw < 0 ? 1 : (fw === 0 && Math.abs(vf) < 0.6 ? 0.3 : 0);
      }
      else if (fw > 0) { I.thr = vf < -1 ? 0 : 1; I.brake = vf < -1 ? 1 : 0; }
      else if (fw < 0) { I.thr = vf > 1 ? 0 : -1; I.brake = vf > 1 ? 1 : 0; }
      else { I.thr = 0; I.brake = Math.abs(vf) < 0.6 ? 0.3 : 0; }
    } else {
      // the mouse is the stick (pitch and roll: see renderVehicle); W/SPACE climb, S/CTRL let down,
      // A/D the pedals. Holding the right button locks the attitude where it is, heading and all
      const C = v.cmd || (v.cmd = { p: 0, r: 0, idle: 9, lock: false });
      C.lock = !!this.focusHeld;
      I.pitch = clampN(C.p * 4, -1, 1); I.roll = clampN(C.r * 4, -1, 1); I.yaw = C.lock ? 0 : -st;   // (the pitch and roll only move the hands on the stick: see Vehicle.fly)
      I.lift = (k[' '] || k.w ? 1 : 0) - (k.control || k.c || k.s ? 1 : 0);
      I.brake = v.onGround && v.col < 0.8 ? 1 : 0; I.thr = 0; I.steer = 0;
    }
    pl.moveIntent.set(0, 0, 0); this.sprinting = false; this.sprintAmt = 0;
    this.stamina = Math.min(1, (this.stamina ?? 1) + dt / 5);
  }
  // after the physics: vehicles against bodies, crashes, thrown riders, engines, ruts in the sand
  updateVehicles(dt) {
    const pl = this.player, dfm = this.deform.on ? this.deform : null;
    for (const v of this.vehicles) {
      // (shadows: the small parts never cast one; a car more than 35 m off casts none at all, it's a
      // smudge at that distance and every part's another draw in the shadow pass)
      { const far = (v.pos.x - this.camera.position.x) ** 2 + (v.pos.z - this.camera.position.z) ** 2 > 35 * 35;
        if (!v._shParts) { v._shParts = []; const _s = new THREE.Vector3(); v.mesh.traverse(o => { if (!o.isMesh || !o.castShadow || !o.geometry) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(...o.getWorldScale(_s).toArray()) < 0.4) o.castShadow = false; else v._shParts.push(o); }); v._shFar = null; }
        if (v._shFar !== far) { v._shFar = far; for (const o of v._shParts) o.castShadow = !far; } }
      if (v.rider !== pl) { v.manual = false; if (this.shifter?.v === v) this.shifter.end(); }
      if (!v.rider && !v.ai) { const I = v.input; I.thr = 0; I.steer = 0; I.hand = 0; I.pitch = 0; I.roll = 0; I.yaw = 0; I.lift = 0; I.brake = 1; }
      // the knocks: damage and dents; the blades striking anything snap off
      v.takeHits();
      if (v.rotorStrike) {
        const p = v.rotorStrike; v.rotorStrike = null; v.breakRotor(); v.hurt(35);
        this.audio.play('shatter', 1, p); this.audio.play('slam', 1, p); this.gunfire.spark(p, _up, 24, 1.5);
      }
      this.vehicleFire(v, dt);
      // a hard knock: it hurts whoever's on it
      if ((v.rider || v.gunner) && v.impact > 7) {
        const dmg = (v.impact - 7) * (v.truck ? 6 : 9);   // (inside a cab you're held in better)
        if (v.rider === pl || v.gunner === pl) { pl.hurt(dmg, 'crash'); this.shake = Math.max(this.shake, Math.min(1.2, v.impact / 12)); this.hurt = Math.max(this.hurt, Math.min(1, dmg / 30)); }
      }
      // the crash itself (see Audio 'crash': put together fresh each time, as hard as the hit), never
      // twice inside a few hundredths of a second; and the frame grinding along while it drags
      { const now = performance.now();
        // (the recorded knocks: light, medium or heavy as hard as it hit; a heavier machine hits harder)
        const heavy = v.truck ? 0.75 : 1, tierOf = (dv) => dv < 6 * heavy ? 'l' : dv < 11 * heavy ? 'm' : 'h';
        if (v.impact > 2.5 && now - (v._crashT || 0) > 90) { v._crashT = now; this.audio.play('crash', Math.min(1.6, (v.impact - 1.5) / 8), v.pos.clone(), { tier: tierOf(v.impact) }); }
        // coming down off a jump: the same, as hard as it lands (mostly light or medium)
        if (v.landV > 2.2 && now - (v._crashT || 0) > 90) { v._crashT = now; const lv = v.landV * 0.8; this.audio.play('crash', Math.min(1.4, (lv - 1) / 7), v.pos.clone(), { tier: tierOf(lv) }); if (v.rider === pl) this.shake = Math.max(this.shake, Math.min(0.8, lv / 12)); }
        v.landV = 0;
        this.audio.scrape?.(v.id, v.scrapeV || 0, v.pos); v.scrapeV = 0; }
      v.impact = 0;
      // over on its side or its back: you come off
      const up = v.upright();
      v.upsideT = up < (v.kind === 'heli' ? -0.1 : 0.25) ? v.upsideT + dt : 0;
      // (the minicopter can loop and roll in the air: only a crashed one, on its back on the ground and
      // all but stopped, throws you out)
      const downed = v.kind !== 'heli' || (v.pos.y - this.env.groundAt(v.pos.x, v.pos.z, v.pos.y + 0.5) < 2.5 && v.vel.length() < 4);
      if (v.rider && downed && v.upsideT > (v.kind === 'heli' ? 0.8 : 0.35)) this.leaveVehicle(v.rider);
      if (v.gunner && v.upsideT > 0.2) this.leaveVehicle(v.gunner);
      // bodies in its way: knocked flying, or run down
      const vs = v.vel.length();
      const box = v.def.pbox || (v.kind === 'heli' ? [0.75, 1.3, 1.1] : [0.6, 0.8, 1.05]);
      for (const c of this.characters) {
        if (c.seat || c.removed) continue;
        const pv = c.pelvis;
        if (Math.abs(pv.x - v.pos.x) > 3 || Math.abs(pv.z - v.pos.z) > 3) continue;
        if (vs < 0.5 && v.car && c.standing && c.rootY > v.pos.y + 0.2) continue;   // (up on it: standing on the hood or the roof)
        _qf.copy(v.q).invert();
        let hitAny = false;
        for (const pt of c.particles) {
          if (pt.detached) continue;
          const l = _v.subVectors(pt.p, v.pos).applyQuaternion(_qf);
          // (a car's top isn't flat: the hood and the boot are well below the roof, so what lands on them
          // lies on them, not up in the air at roof height)
          let top = box[1];
          if (v.car) { const z = l.z; top = z > 1.3 ? 0.44 : z > 0.7 ? box[1] + (0.44 - box[1]) * (z - 0.7) / 0.6 : z < -1.75 ? (v.def.boot ? 0.42 : 0.78) : top; }
          const ex = box[0] + pt.r, ey = top + pt.r, ez = box[2] + pt.r;
          if (Math.abs(l.x) > ex || l.y > ey || l.y < -0.6 - pt.r || Math.abs(l.z) > ez) continue;
          hitAny = true;
          // out the nearest side. Only the push the machine gives along that side's normal is taken (and a
          // little drag along it): a body isn't glued to the bumper but slides off it; and the nose and
          // hood slope back, so anything struck above the bumper is lifted, up and over the hood and roof
          const px = ex - Math.abs(l.x), py = ey - l.y, pz = ez - Math.abs(l.z);
          const nL = _v3c.set(0, 0, 0);
          if (py < px && py < pz) { l.y = ey; nL.y = 1; }
          else if (px < pz) { l.x = Math.sign(l.x) * ex; nL.x = Math.sign(l.x); }
          else { l.z = Math.sign(l.z) * ez; nL.z = Math.sign(l.z); if (l.y > -0.3 && v.kind !== 'heli') nL.set(0, 0.75, Math.sign(l.z) * 0.66); }
          const w = l.applyQuaternion(v.q).add(v.pos);
          const pvel = v.pointVel(w, _v2);
          const nW = nL.applyQuaternion(v.q);
          const rv = _v4c.subVectors(pt.p, pt.o).multiplyScalar(1 / H).sub(pvel);
          const vn = rv.dot(nW);
          if (vn < 0) rv.addScaledVector(nW, -vn * 1.15);
          const vn2 = rv.dot(nW); rv.addScaledVector(nW, -vn2).multiplyScalar(0.92).addScaledVector(nW, vn2);
          pt.p.copy(w); pt.o.copy(pt.p).addScaledVector(rv.add(pvel), -H);
        }
        if (!hitAny) continue;
        c.disturb?.(1.5);
        // (how hard it's coming at them: the machine's own speed their way; walking or running into a
        // parked one is no hit at all)
        const tx = c.root.x - v.pos.x, tz = c.root.z - v.pos.z, tl = Math.hypot(tx, tz) || 1;
        const rel = Math.max(0, (v.vel.x * tx + v.vel.z * tz) / tl, vs > 3 ? vs * 0.5 : 0);
        if (c.standing && rel > 3.2) {
          if (c === pl) { if (rel > 6) { pl.hurt((rel - 6) * 6, 'vehicle'); this.hurt = Math.max(this.hurt, 0.6); this.shake = Math.max(this.shake, 0.7); } }
          else {
            c.fall(_v.copy(v.vel), 'hit');
            // thrown: the whole body takes most of the vehicle's speed, and up off its feet
            const up = Math.min(4.5, rel * 0.28);
            for (const pt of c.particles) if (!pt.detached) pt.o.copy(pt.p).addScaledVector(v.vel, -H * 0.8).addScaledVector(_up, -H * up * (0.6 + 0.4 * Math.random()));
            if (rel > 10 && c.alive) c.kill('vehicle');
            else if (rel > 6) c.addStumble?.(_v, rel * 6, 'torso');
          }
          // (blood: a burst off them the way the car's going and up, more the harder it hit, and a splash
          // straight onto the car's nose where they met it)
          if (this.blood && c !== pl && rel > 4.5) {
            const vd = _v.copy(v.vel).normalize(), at = (this._hitAt ||= new THREE.Vector3()).copy(c.pelvis); at.y += 0.25;
            this.blood.spray(at, _v4c.copy(vd).multiplyScalar(0.6).add(_up), Math.min(60, Math.round(rel * 3)), Math.min(9, 2 + rel * 0.4), 0.7, 0.03);
            const back = _v4c.copy(vd).negate();
            for (let q = 0; q < Math.min(10, 2 + rel * 0.5); q++) v.bloodSplat(_v3c.copy(at).addScaledVector(vd, 0.6).add(_v2.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.9)), back, 0.05 + Math.random() * 0.05);
          }
          this.audio.play('slam', Math.min(1, rel / 14), c.pelvis); this.audio.play('bodyfall', Math.min(1, rel / 10), c.pelvis);
          v.vel.multiplyScalar(0.96);
        } else if (c.standing) {
          // walking into a parked one: kept out of it
          const l = _v.set(c.root.x - v.pos.x, 0, c.root.z - v.pos.z).applyQuaternion(_qf), ex = box[0] + 0.3, ez = box[2] + 0.3;
          if (Math.abs(l.x) < ex && Math.abs(l.z) < ez) { if (ex - Math.abs(l.x) < ez - Math.abs(l.z)) l.x = Math.sign(l.x) * ex; else l.z = Math.sign(l.z) * ez; l.y = 0; l.applyQuaternion(v.q); c.root.x = v.pos.x + l.x; c.root.z = v.pos.z + l.z; }
        }
      }
      // the minicopter's blades: anyone who walks into them
      if (v.kind === 'heli' && v.rotor > 0.5) {
        const hub = v.toWorld(_v3c.set(0, 1.65, -0.32), new THREE.Vector3()), upv = v.axis(1, new THREE.Vector3());
        for (const c of this.characters) {
          if (c.seat || c.removed || (c.offVeh === v && performance.now() - c.offT < 2500) || Math.hypot(c.pelvis.x - hub.x, c.pelvis.z - hub.z) > 4.5) continue;
          for (const b of c.bones) {
            if (c.severed.has(b.name) || b.name === 'torso') continue;
            const d = _v.subVectors(b.b.p, hub), along = d.dot(upv);
            if (Math.abs(along) > 0.22 || d.addScaledVector(upv, -along).length() > 3.25) continue;
            const dir = _v2.crossVectors(upv, d).normalize();
            c.severBone(b.name, dir);
            if (c.alive && (b.name === 'head' || b.name === 'neck')) c.kill('decapitated');
            this.audio.play('bone', 1, b.b.p); this.audio.play('splat', 1, b.b.p);
            v.rotor *= 0.93;
            break;
          }
        }
      }
      // the engine (and the horn let go of, once nobody's at the wheel)
      if (v.rider !== pl && this.audio.horns?.has(v.id)) this.audio.horn(v.id, false);
      if (v.dead || v.drowned) this.audio.engineStop?.(v.id);
      else {
        const vf = Math.abs(v.vel.dot(v.axis(2, _v)));
        let want = v.kind !== 'heli' ? (v.truck ? (v.onGround ? clampN(vf / 44, 0, 1) * 0.85 + Math.abs(v.input.thr) * 0.15 : Math.abs(v.input.thr) * 0.5) : v.onGround ? clampN(vf / 24, 0, 1) * 0.75 + Math.abs(v.input.thr) * 0.25 : Math.abs(v.input.thr)) : clampN(v.col / 1.4, 0, 1);   // (a car: the revs go with the road speed, flat out only past its top speed, rolling downhill)
        // (the manual box: the revs go with the road speed against the gear's top (a low gear screams,
        // a shift up drops them); in neutral the gas just revs it, free)
        // (in gear the revs are the road speed through the gear: a downshift at speed over-revs it, up past the redline and bouncing off the limiter)
        if (v.manual && v.kind !== 'heli') { want = !v.gear ? Math.abs(v.input.thr) * 0.95 : clampN(Math.abs(vf) / v.gearTop(v.gear), 0, 1.45) * 0.88 + Math.abs(v.input.thr) * 0.12; if (want > 1.05) want += Math.sin(performance.now() / 28) * 0.04; }
        v.rpm += (want - v.rpm) * Math.min(1, dt * (want > v.rpm ? (v.manual && !v.gear ? 7 : 4) : 2));
        if (v.idle && !(v.fuel > 0)) v.idle = false;   // (out of gas: it stalls)
        this.audio.engine?.(v.id, { kind: v.kind, on: (!!v.rider || (v.idle && !v.drowned)) && v.fuel > 0, rpm: v.rpm, manual: !!v.manual, load: v.kind !== 'heli' ? Math.abs(v.input.thr) : v.load || 0, rotor: v.rotor, pos: v.pos, inside: (v.rider === pl && (this.vcam.fp > 0.5 || v.truck)) });
      }
      // the tyres: rolling and sliding (heard), and the dust they throw up off loose ground
      if (v.kind !== 'heli') this.vehicleTires(v, dt);
      // tracks in the sand
      if (dfm) for (const w of v.wheels) {
        if (!w.contact || !dfm.onGround(w.cp.x, w.cp.y, w.cp.z, 0.12)) { w.last = null; continue; }
        if (w.last) { const dx = w.cp.x - w.last.x, dz = w.cp.z - w.last.z; if (dx * dx + dz * dz < 0.01) continue; dfm.rut(w.last.x, w.last.z, w.cp.x, w.cp.z, w.w * 0.95, clampN(0.012 + w.load / 1e5 + w.slip * 0.03, 0.012, 0.06)); }
        (w.last || (w.last = new THREE.Vector3())).copy(w.cp);
      }
    }
  }
  // what a wheel's on: a box top or a floor indoors is hard; outside, the theme's ground
  groundUnder(w) {
    const env = this.env, cp = w.cp;
    if (env.groundAt(cp.x, cp.z, cp.y + 0.3) > env.floorAt(cp.x, cp.z) + 0.05) return 'hard';
    const g = SURFACE[env.theme] || (env.terrain ? 'sand' : 'concrete');
    return g === 'concrete' || g === 'wood' || g === 'carpet' ? 'hard' : g;
  }
  vehicleTires(v, dt) {
    const pl = this.player, A = this.audio;
    const far = Math.hypot(v.pos.x - pl.root.x, v.pos.z - pl.root.z) > 70;
    let n = 0, slide = 0, loose = 0, ground = null;
    for (const w of v.wheels) {
      if (!w.contact || w.gone) continue;
      n++;
      // sliding: sideways across the tyre, or along it with the wheel locked or spinning past its grip
      const s = Math.max(Math.abs(w.vS || 0), w.slip > 0.05 ? Math.abs(w.vL || 0) * Math.min(1, w.slip * 2.5) : 0);
      slide += s;
      const gnd = this.groundUnder(w); ground = gnd; if (gnd !== 'hard') loose++;
      // dust off loose ground, more the faster it's going and the more it's sliding
      if (!far && gnd !== 'hard' && gnd !== 'water') {
        // (a light haze in ordinary driving; the thick rooster tail only off the handbrake)
        const hb = v.input.hand > 0.5 || (v.input.brake > 0.5 && v.vel.length() > 4), sp = v.vel.length(), rate = (sp > 3 ? sp * 0.05 : 0) + (hb ? Math.max(0, s - 1) * 4 : Math.max(0, s - 4) * 0.8);
        if (Math.random() < rate * dt) {
          // (the colour of the ground it's thrown off: brown earth in the woods and the farm country, sand in the desert, grey grit in the city)
          const tx = this.env.themeT?.tex, col = gnd === 'snow' ? 0xeceef2 : tx === 'grass' ? (gnd === 'grass' ? 0x6a5a3e : 0x7a6146) : tx === 'litter' ? 0x777064 : 0xc8b08a;
          const up = v.axis(1, new THREE.Vector3());
          const vel = v.vel.clone().multiplyScalar(-0.12).addScaledVector(up, 0.5 + Math.random() * 0.6).add(new THREE.Vector3(rand(-0.5, 0.5), 0, rand(-0.5, 0.5)));
          this.fx.dustAt(w.cp.clone().addScaledVector(up, 0.1), vel, 1.2 + Math.random() * 1.2 + s * 0.15, (v.truck ? 0.45 : 0.32) + Math.min(0.4, s * 0.05) * (hb ? 1 : 0.4), col, hb ? 0.2 + Math.min(0.2, s * 0.03) : 0.1);
        }
      }
    }
    // a skid is a real slide, not a turn: the tyres going sideways hard (a spin, a slide out), or the
    // handbrake hauled on at speed. An ordinary corner, however quick, is quiet
    const sp = v.vel.length(), avg = n ? slide / n : 0;
    let side = 0; for (const w of v.wheels) if (w.contact && !w.gone) side = Math.max(side, Math.abs(w.vS || 0));
    const spin = Math.abs(v.w.y);   // (yaw rate)
    let skid = n && sp > 5 ? clampN((side - 4.5) / 5, 0, 1) * clampN((side / sp - 0.3) / 0.25, 0, 1) : 0;
    if (n && v.input.hand > 0.5 && sp > 9) skid = Math.max(skid, clampN((sp - 9) / 10, 0, 1) * clampN((avg - 1.2) / 3, 0, 1));
    if (n && spin > 1.6 && sp > 5) skid = Math.max(skid, clampN((spin - 1.6) / 1.5, 0, 1) * clampN((side - 2.5) / 4, 0, 1));
    if (!far) this.skidMarks(v, skid, dt);
    if (far && !(v.tireOn)) return;
    v.tireOn = !far;
    if (far) { A.tiresStop?.(v.id); return; }
    A.tires?.(v.id, { speed: n ? sp : 0, skid, loose: loose * 2 >= n && n > 0, heavy: !!v.truck, tyre: engineVoice(v.kind).tyre, pos: v.pos, inside: v.rider === pl && (v.truck || this.vcam.fp > 0.5) });
  }
  // a machine that's hurt smokes; at nothing it burns a few seconds and goes up; the wreck burns on
  vehicleFire(v, dt) {
    const fx = this.fx, D = v.def;
    const eng = v.toWorld(_v3c.set(...D.engine), new THREE.Vector3());
    if (!v.dead && v.hp < D.hp * 0.5 && Math.random() < dt * (v.hp < D.hp * 0.25 ? 14 : 6)) fx.smokeAt(eng, _v.set((Math.random() - 0.5) * 0.4, 1.2 + Math.random(), (Math.random() - 0.5) * 0.4), 2.2, 0.3, v.hp < D.hp * 0.25 ? 0.08 : 0.3);
    if (!v.dead && v.hp < D.hp * 0.25 && Math.random() < dt * 2) this.gunfire.spark(eng, _up, 4, 0.6);
    if (v.burnT > 0 && !v.dead) {
      v.burnT += dt;
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 30) fx.flameAt(eng, _v.set((Math.random() - 0.5) * 0.8, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 0.8), 0.5, 0.25 + v.burnT * 0.05);
      if (Math.random() < dt * 10) fx.smokeAt(eng, _v.set((Math.random() - 0.5), 1.5 + Math.random(), (Math.random() - 0.5)), 2.6, 0.5, 0.06);
      if (v.burnT > 4) {
        if (v.rider) this.leaveVehicle(v.rider);
        if (v.gunner) this.leaveVehicle(v.gunner);
        v.wreck(); v.wreckT = 0;
        fx.explode(eng.clone().addScaledVector(_up, 0.3), 1.4, null);
      }
    }
    if (v.dead) {
      v.wreckT += dt;
      const f = v.wreckT < 25 ? 1 : 0, sm = v.wreckT < 90;
      if (f && Math.random() < dt * 22) fx.flameAt(eng, _v.set((Math.random() - 0.5) * 0.6, 0.8 + Math.random(), (Math.random() - 0.5) * 0.6), 0.6, 0.3);
      if (sm && Math.random() < dt * 5) fx.smokeAt(eng, _v.set((Math.random() - 0.5) * 0.6, 1.4 + Math.random(), (Math.random() - 0.5) * 0.6), 3.5, 0.6, 0.05);
    }
  }
  // the technical's gun, worked from the bed: it runs hot (let it cool or it won't fire), kicks up and
  // about on its post and shakes the truck a little
  mountedFire(v, dt) {
    const w = v.mountW || (v.mountW = { ...WEAPONS[v.gunKey], spread: WEAPONS[v.gunKey].spread * 0.45 }), pl = this.player;
    v.gunCd -= dt;
    v.heat = Math.max(0, v.heat - dt * (v.overheat ? 0.12 : 0.08));
    if (v.overheat && v.heat < 0.35) v.overheat = false;
    if (v.rounds == null) v.rounds = 400;   // (a mounted gun: one belt of 400, no reloading it)
    if (!this.mouseDown || this.paused || this.pda.open || v.dead || v.overheat) return;
    if (v.gunCd > 0) return;
    if (v.rounds <= 0) { if (!v.dryT || performance.now() - v.dryT > 400) { v.dryT = performance.now(); this.audio.play('click', 0.8); this.msg('BELT\'S EMPTY'); } return; }
    v.rounds--;
    v.gunCd += w.cd; if (v.gunCd < -0.05) v.gunCd = 0;
    v.heat += 1 / 45; if (v.heat >= 1) { v.heat = 1; v.overheat = true; this.audio.play('click', 1); }
    const pos = v.gunMuzzle(new THREE.Vector3()), dir = v.gunDir(new THREE.Vector3());
    this.onCombat();
    this.shotAt = { x: pl.root.x, z: pl.root.z, t: performance.now() };
    this.gunfire.fire(pl, pos, dir, w);
    this.ejectCasing(pl, w, pos, dir, 0.3);   // (off a mounted gun they mostly spill into the bed)
    v.aimGun((Math.random() - 0.5) * 0.008, 0.004 + Math.random() * 0.005);
    this.shake = Math.max(this.shake, (w.shake || 0.1) * 0.7);
    v.impulse(_v.copy(dir).multiplyScalar(-w.impulse * 5), pos);
  }
  // the nearest machine along a bullet's ray (not the one the shooter's on)
  // a round into a car's cab: whoever's sat in it (see DriverBrain.crew)
  hitCrew(o, d, maxT, skip) {
    let best = null;
    for (const v of this.vehicles) {
      const C = v.ai?.crew; if (!C || v === skip) continue;
      if (Math.abs((v.pos.x - o.x) * d.z - (v.pos.z - o.z) * d.x) > v.radius + 1) continue;
      for (const m of C) {
        if (!m.alive || !m.g.parent) continue;
        for (const [hy, r] of [[0.38, 0.24], [0.78, 0.14]]) {
          const c = m.g.localToWorld(_hc.set(0, hy, 0)), wx = c.x - o.x, wy = c.y - o.y, wz = c.z - o.z, t = wx * d.x + wy * d.y + wz * d.z;
          if (t < 0 || t > maxT || (best && t > best.t)) continue;
          const px = wx - d.x * t, py = wy - d.y * t, pz = wz - d.z * t;
          if (px * px + py * py + pz * pz < r * r) best = { t, m, brain: v.ai, point: new THREE.Vector3(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t) };
        }
      }
    }
    return best;
  }
  hitVehicle(o, d, maxT, shooter, skip) {
    let best = null;
    for (const v of this.vehicles) {
      if (shooter?.seat === v || v === skip) continue;   // (nor, from the bed of a technical, your own truck)
      if (Math.abs((v.pos.x - o.x) * d.z - (v.pos.z - o.z) * d.x) > v.radius + 1) continue;
      const h = v.rayHit(o, d, best ? best.t : maxT);
      if (h && (!best || h.t < best.t)) best = h;
    }
    return best;
  }
  // the sound of the place: its air, its creatures, the town's noise; by the time of day
  ambTick(dt) {
    const env = this.env, T = env.themeT || {}, n = this.dayNight?.night ?? 0, day = 1 - n, pl = this.player;
    const veg = T.veg, town = !!env.town && !this.mission, live = this.running && !this.paused && pl?.alive;
    const inCar = pl?.seat && this.vcam?.fp > 0.5 && !pl.seat.bike;
    const L = live ? {
      air: veg === 'desert' ? 1 : 0.7,
      hum: town ? 0.9 - 0.4 * n : 0,
      insects: veg === 'jungle' ? 0.9 * day + 0.5 * n : veg === 'forest' || veg === 'farm' ? 0.25 * day : 0,
      crickets: veg === 'desert' ? 0.35 * n : n,
      birds: (n > 0.25 ? 0 : 1) * (veg === 'desert' ? 0.15 : town ? 0.4 : 1) * day,
      owls: n > 0.6 && veg !== 'desert' ? (town ? 0.3 : 1) : 0,
      toads: n > 0.5 && veg !== 'desert' ? (veg === 'jungle' ? 1 : 0.6) : 0,
      town: town ? 1 - 0.5 * n : 0,
      indoor: (this._encl ?? 1) < 0.9 || inCar,
      rain: this.wx?.rain || 0, gale: this.wx?.wind || 0,
    } : {};
    this.audio.ambience?.(L, dt);
  }
  updateOpen(dt) {
    const pl = this.player; if (!pl) return;
    for (const g of this.garrisons || []) {
      const d = Math.hypot(g.poi.x - pl.root.x, g.poi.z - pl.root.z);
      if (!g.made && d < g.poi.r + 120) {
        g.made = true;
        for (const s of g.at) {
          const kind = Math.random() < 0.2 ? 'enforcer' : 'drone';
          this.spawnArena(kind, null, s);
          const c = this.characters[this.characters.length - 1], b = this.brains[this.brains.length - 1];
          b.guard = g; c.heading = c.wantHeading = Math.random() * 6.28;
          g.chars.push(c);
        }
      }
      // gone far off with nobody stirred up: they're put away again (the dead stay where they fell)
      if (g.made && !g.alert && d > g.poi.r + 260 && g.chars.every(c => c.alive)) {
        for (const c of g.chars) { c.dispose(); this.containers = this.containers.filter(k => k.body !== c); this.characters.splice(this.characters.indexOf(c), 1); this.brains = this.brains.filter(b => b.c !== c); }
        g.chars = []; g.made = false;
      }
    }
  }
  // the top-left line on the open map: which way you're facing, and the nearest place
  compassLine() {
    const d = this.camera.getWorldDirection(_v3c), yaw = (Math.atan2(d.x, -d.z) * 180 / Math.PI + 360) % 360;
    const card = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(yaw / 45) % 8];
    const pl = this.player; if (!pl || !this.env.pois) return card;
    const NAMES = { quarry: 'QUARRY', sawmill: 'SAWMILL', trailerpark: 'TRAILER PARK', market: 'MARKET', warehouse: 'WAREHOUSES', base: 'MILITIA BASE', village: 'VILLAGE', compound: 'COMPOUND', oasis: 'OASIS', gas: 'GAS STATION', outpost: 'OUTPOST', crash: 'CRASH SITE', junkyard: 'JUNKYARD', tower: 'RADIO TOWER', bunker: 'BUNKER', graveyard: 'GRAVEYARD', watertower: 'WATER TOWER', motel: 'MOTEL', ruins: 'RUINS', camp: 'CAMP', checkpoint: 'CHECKPOINT', town: 'TOWN', airport: 'AIRFIELD', farm: 'FARM', cabins: 'CABINS' };
    let best = null, bd = Infinity;
    for (const p of this.env.pois) { const dd = Math.hypot(p.x - pl.root.x, p.z - pl.root.z) - p.r; if (dd > 0 && dd < bd) { bd = dd; best = p; } }
    if (!best) return `${card} ${Math.round(yaw)}°`;
    const bear = (Math.atan2(best.x - pl.root.x, -(best.z - pl.root.z)) * 180 / Math.PI + 360) % 360;
    const rel = ((bear - yaw + 540) % 360) - 180;
    const arrow = Math.abs(rel) < 22 ? '↑' : Math.abs(rel) > 158 ? '↓' : rel > 0 ? (rel > 67 ? '→' : '↗') : (rel < -67 ? '←' : '↖');
    return `${card} ${Math.round(yaw)}° · ${best.name || NAMES[best.kind] || best.kind.toUpperCase()} ${Math.round(bd + best.r)} m ${arrow}`;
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
  // people by how far off they are (each is ~30 parts, every one a draw, and a dozen more in the shadow
  // pass: a busy street was 1800 draws): past 25 m no shadow, past 40 m the small parts (hands, feet,
  // eyes, buckles) not drawn, past 160 m not drawn at all. Only ever puts back what it took away
  charLod(dt) {
    if ((this._lodT = (this._lodT || 0) - dt) > 0) return;
    this._lodT = 0.2;
    const cp = this.camera.position;
    for (const c of this.characters) {
      if (c.isPlayer || !c.meshes) continue;
      const p = c.pelvis, d = Math.hypot(p.x - cp.x, p.z - cp.z), lvl = d > 125 || (d > 50 && this.hillHides(p.x, p.y + 1.9, p.z)) ? 3 : d > 32 ? 2 : d > 22 ? 1 : 0;
      if (c._lod === lvl) continue;
      c._lod = lvl;
      for (const e of c.meshes) e.m?.traverse?.(o => {
        if (!o.isMesh) return;
        if (o._sh0 === undefined) { o._sh0 = o.castShadow; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o._small = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.09; }
        o.castShadow = o._sh0 && lvl === 0;
        const hide = lvl === 3 || (lvl === 2 && o._small);
        if (hide && o.visible) { o.visible = false; o._lh = true; } else if (!hide && o._lh) { o.visible = true; o._lh = false; }
      });
    }
    // cars the same: past 60 m their small parts (mirrors, handles, lamps' trim, wheel nuts) go, past 300 m the car
    const mine = this.player?.seat;
    for (const v of this.vehicles) {
      if (v === mine || !v.mesh) continue;
      const d = Math.hypot(v.pos.x - cp.x, v.pos.z - cp.z), lvl = d > 230 || (d > 60 && this.hillHides(v.pos.x, v.pos.y + 2, v.pos.z)) ? 3 : d > 45 ? 2 : 0;
      if (v._lod === lvl) continue;
      v._lod = lvl;
      v.mesh.traverse(o => {
        if (!o.isMesh) return;
        if (o._small === undefined) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); o._small = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.16; }
        const hide = lvl === 3 || (lvl === 2 && o._small);
        if (hide && o.visible) { o.visible = false; o._lh = true; } else if (!hide && o._lh) { o.visible = true; o._lh = false; }
      });
    }
  }
  // is the ground in the way? The line from the camera to (x, y, z) (the top of a thing) checked against
  // the terrain at a dozen points along it: a town over the brow of a hill isn't drawn at all (the GPU
  // would draw all of it only for the hill to cover it)
  hillHides(x, y, z) {
    const t = this.env?.terrain; if (!t?.heightAt) return false;
    const p = this.camera.position;
    for (let i = 1; i < 12; i++) {
      const f = i / 12, lx = p.x + (x - p.x) * f, lz = p.z + (z - p.z) * f, ly = p.y + (y - p.y) * f;
      if (t.heightAt(lx, lz) > ly + 1.5) return true;
    }
    return false;
  }
  farCullTick(dt) {
    if (!this.farCull?.length || (this.farT -= dt) > 0) return;
    this.farT = 0.3;
    const p = this.camera.position;
    for (const e of this.farCull) {
      const o = e.o; if (!o.parent) continue;
      const dd = (e.x - p.x) ** 2 + (e.z - p.z) ** 2;
      const far = dd + (e.y - p.y) ** 2 * 0.5 > e.d2 || (dd > (60 + e.r) ** 2 && this.hillHides(e.x, e.y + e.r, e.z) && (e.r < 25 || [0, 1.57, 3.14, 4.71].every(a => this.hillHides(e.x + Math.cos(a) * e.r * 0.8, e.y + e.r, e.z + Math.sin(a) * e.r * 0.8))));
      // (only ever un-hide what this hid: something smashed or taken away stays gone)
      if (far && o.visible) { o.visible = false; o._fc = true; } else if (!far && o._fc) { o.visible = true; o._fc = false; }
    }
  }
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
    // (small things cast no shadow: a post, a hydrant, a sign's a few pixels of shadow, and each is one
    // more draw in the shadow pass, which redraws everything within 48 m every frame)
    const _s = new THREE.Sphere();
    env.group.traverse((o) => {
      if (!o.isMesh || !o.castShadow || o.isInstancedMesh || !o.geometry) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const sc = o.getWorldScale(_v3c), r = o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z);
      if (r < 0.45) o.castShadow = false;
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
      // compile every shader the level can need now, while it loads, with the flash lights both off and
      // on: the level, and a kit of everything that only turns up later (gibs, wound decals, scopes and
      // dots, camo and two-sided cloth, glass...). One compiled mid-fight is a stutter, worst on Windows
      this._warmLights = false;
      // (and for both places the scene's drawn to: the screen, and the bodycam's half-float buffer,
      // which needs its own versions of every shader)
      const kit = this.warmKit(); this.scene.add(kit);
      const r = this.renderer, prev = r.getRenderTarget(), wrt = this._warmRT || (this._warmRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true }));
      for (const target of [null, wrt]) for (const st of [!on, on]) { for (const l of dyn) l.visible = st; r.setRenderTarget(target); try { r.compile(this.scene, this.camera); } catch {} }
      r.setRenderTarget(prev);
      this.scene.remove(kit);
      this._dynOn = undefined;
    }
    if (on !== this._dynOn) { this._dynOn = on; for (const l of dyn) l.visible = on; }
  }
  warmKit() {
    if (this._warmKit) return this._warmKit;
    const g = new THREE.Group(), box = new THREE.BoxGeometry(0.1, 0.1, 0.1), tex = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); tex.needsUpdate = true;
    const mats = [];
    for (const side of [THREE.FrontSide, THREE.DoubleSide]) for (const map of [null, tex]) for (const tr of [false, true]) {
      mats.push(new THREE.MeshStandardMaterial({ side, map, transparent: tr, opacity: tr ? 0.85 : 1, depthWrite: !tr }));
      mats.push(new THREE.MeshLambertMaterial({ side, map, transparent: tr }));
      mats.push(new THREE.MeshBasicMaterial({ side, map, transparent: tr }));
    }
    mats.push(new THREE.MeshStandardMaterial({ flatShading: true }), new THREE.MeshStandardMaterial({ vertexColors: true }), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    const G = Character.gibKit(); mats.push(G.bone, G.raw, G.gore, ...G.grey);
    if (Character.holeMat) mats.push(Character.holeMat);
    for (const m of mats) for (const rs of [false, true]) { const ms = new THREE.Mesh(m.vertexColors ? G.lumps[0] : box, m); ms.receiveShadow = rs; ms.castShadow = rs; g.add(ms); }
    // the guns with glass (their lens shaders), and one plain one
    for (const k of ['svd', 'aug', 'l85', 'm4', 'glock']) if (WEAPONS[k]) g.add(makeWeaponMesh(WEAPONS[k]));
    { const M = this.medkitKit(); for (const m of [M.white, M.red, M.dark]) g.add(new THREE.Mesh(M.box, m)); }
    g.position.set(0, -500, 0);
    return (this._warmKit = g);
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

  // what wet blood reflects: a blurred stand-in for the level's surroundings (sky over the ground
  // outdoors; indoors a dark room with the lights' bright patches overhead), made once per level
  bloodEnv(env) {
    const out = env.open || env.outdoor, sc = new THREE.Scene();
    const fog = this.scene.fog?.color || new THREE.Color(0x9a9a9a);
    const top = out ? fog.clone().multiplyScalar(1.1) : new THREE.Color(0x4a4a4e), bot = out ? fog.clone().multiplyScalar(0.45) : new THREE.Color(0x101012);
    const geo = new THREE.SphereGeometry(10, 24, 12), P = geo.attributes.position, C = [];
    const c = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const t = THREE.MathUtils.smoothstep(P.getY(i) / 10, -0.25, 0.35); c.copy(bot).lerp(top, t); C.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    if (!out) for (let i = 0; i < 14; i++) {   // the lights, overhead and off down the room
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.8), new THREE.MeshBasicMaterial({ color: 0x6e6a62 }));
      const a = i / 7 * Math.PI * 2 + (i >= 7 ? 0.4 : 0), e = i < 7 ? 0.95 : 0.35;
      m.position.set(Math.cos(a) * Math.cos(e) * 8, Math.sin(e) * 8, Math.sin(a) * Math.cos(e) * 8); m.lookAt(0, 0, 0); sc.add(m);
    }
    const pm = this._pmrem || (this._pmrem = new THREE.PMREMGenerator(this.renderer));
    const rt = pm.fromScene(sc, 0.02);
    if (this._bloodRT) this._bloodRT.dispose();
    this._bloodRT = rt; BLOOD_ENV.map = rt.texture; BLOOD_ENV.k = out ? 0.55 : 1.6;   // (outdoors the open sky made every wet patch glare)
    sc.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  }

  // swap the stage: old geometry and blood go, a fresh blood system paints the new one
  setLevel(env) {
    setLootScarce(!!(env.open && this.mission));   // (food and injectors all but gone out on a job)
    this.audio?.ambience?.({}, 0);   // (the last place's sounds die away)
    if (this.env === env) return;
    this.logEvent?.(`level: ${env.features?.length ?? 0} features, ${env.boxes?.length ?? '?'} boxes, ${env.lamps?.length ?? '?'} lamps`);
    disposeLevel(this.scene, this.env);
    this.blood.dispose();
    this.env = env;
    this.poolLamps(env); this.cheapenLevel(env);
    this.deform.setLevel(env);
    this.bloodEnv(env);
    this.blood = new BloodSystem(this.scene, env);
    this.fixtures = new Fixtures(this, env);
    // small things far off aren't drawn: a post, a sign, a crate is a pixel or two past 90 m (a car
    // or a shed past 170), and each is a draw. Checked a few times a second, not every frame
    this.farCull = [];
    if (env.open) for (const o of env.group.children) {
      if (!o.isMesh || !o.visible || o === env.terrain?.mesh) continue;
      if (o.isInstancedMesh) o.computeBoundingSphere();
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const bs = o.isInstancedMesh ? o.boundingSphere : g.boundingSphere;
      const r = bs.radius * Math.max(o.scale.x, o.scale.y, o.scale.z); if (r > 400) continue;   // (the big ones: hidden only behind a hill)
      o.updateMatrixWorld(); const c = bs.center.clone().applyMatrix4(o.matrixWorld);
      this.farCull.push({ o, x: c.x, y: c.y, z: c.z, r, d2: o.isInstancedMesh ? 1e12 : (r < 0.8 ? 65 : r < 2 ? 105 : r < 4 ? 150 : r < 10 ? 330 : r < 25 ? 520 : 1e6) ** 2 });
    }
    this.farT = 0;
    // (the fixtures' small things, a bottle, a knob, a stack of paper, cast no shadow either: see cheapenLevel)
    env.group.traverse(o => { if (o.isMesh && o.castShadow && !o.isInstancedMesh) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.45) o.castShadow = false; } });
    this.audio.setRoom(env);
    this.camera.far = env.viewFar || 120; this.camera.updateProjectionMatrix();
    this.resize();
    this.cullList = null;
    // the open maps keep the clock going (carried across trips, and in the save)
    const t0 = this.dayNight ? this.dayNight.t : (this.career?.time ?? 0.08);
    this.dayNight?.dispose(); this.dayNight = null;
    if (env.open && env.themeT) this.dayNight = new DayNight(this.scene, env, env.themeT, t0);
    this.weather?.dispose(); this.weather = env.open && env.themeT && !env.themeT.town?.hub ? new Weather(this.scene, env) : null;   // (home stays fair: the weather's out on the jobs)
    this.lamps?.dispose(); this.lamps = (env.streetLamps || env.town?.lamps)?.length ? new StreetLamps(this, env) : null;
    this.breakables?.dispose(); this.breakables = env.breakables?.length ? new Breakables(this, env) : null;
    this.tlights?.dispose(); this.tlights = env.trafficLights?.length ? new TrafficLights(this, env) : null;
    this.nightLights?.dispose(); this.nightLights = env.open && env.nightLights?.length ? new NightLights(this.scene, env.nightLights, (x, z, y) => Math.max(env.groundAt(x, z, y) + (env.surfLift?.(x, z) || 0), env.surfaceAt ? Math.min(env.surfaceAt(x, z), y) : -1e9)) : null;
    // the weapon light: always in the scene (a light coming and going would rebuild every shader),
    // dark until it's switched on
    if (env.open && !this.headL) {
      // the car you're in: two headlamp beams and a glow off the back (always in the scene, dark when
      // not wanted: adding a light later would recompile every shader)
      this.headL = [0, 1].map(() => { const L = new THREE.SpotLight(0xffc888, 0, 70, 0.42, 0.55, 1.2); this.scene.add(L); this.scene.add(L.target); return L; });
      this.tailL = new THREE.PointLight(0xff2010, 0, 7, 1.6); this.scene.add(this.tailL);
    }
    if (env.open && !this.wlight) {
      const L = this.wlight = new THREE.SpotLight(0xfff0d8, 0, 90, 0.36, 0.55, 1.1);
      this.scene.add(L); this.scene.add(L.target);
    }
  }
  // ---- far-off small things not drawn at all (the open map: thousands of doors, bits of clutter,
  // wrecks, signs; parked cars; townsfolk), so the draw calls go on what you can actually see.
  // (each a sphere: where it is and how far off it's still worth drawing)
  buildCull() {
    const env = this.env, L = [], box = new THREE.Box3(), sph = new THREE.Sphere();
    if (env.open && env.group) for (const o of env.group.children) {
      if (o.isLight || o.isInstancedMesh || (!o.isGroup && !o.isMesh)) continue;
      box.setFromObject(o); if (box.isEmpty()) continue; box.getBoundingSphere(sph);
      if (sph.radius > 8) continue;   // (the merged buildings and ground: never)
      L.push({ o, x: sph.center.x, y: sph.center.y, z: sph.center.z, r2: (sph.radius < 1.2 ? 60 : sph.radius < 3.5 ? 150 : 230) ** 2, move: false });
    }
    this.cullList = L;
  }
  cullTick() {
    if (!this.env.open) return;
    if (!this.cullList) this.buildCull();
    const c = this.camera.position, cx = c.x, cz = c.z;
    for (const e of this.cullList) {
      const dx = e.x - cx, dz = e.z - cz, show = dx * dx + dz * dz < e.r2;
      if (show !== !e.hid) { e.hid = !show; e.o.visible = show; }
    }
    // the machines: out past 280 m nothing of them is worth the draws (the one you're on always is)
    for (const v of this.vehicles) {
      const dx = v.pos.x - cx, dz = v.pos.z - cz, d2 = dx * dx + dz * dz, mine = v === this.player?.seat, show = mine || d2 < 280 * 280;
      if (v.mesh.visible !== show) v.mesh.visible = show;
      // (and past 45 m, the little bits of it: handles, mirrors, lamps, badges)
      if (!v._detail) { v._detail = []; v.mesh.traverse(o => { if (!o.isMesh) return; o.geometry.boundingSphere || o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.3) v._detail.push(o); }); }
      const fine = mine || d2 < 45 * 45;
      if (fine !== !v._coarse) { v._coarse = !fine; for (const o of v._detail) o.layers.mask = fine ? 1 : 0; }
    }
    // townsfolk past 140 m (those with guns stay: they can be seen through a scope)
    for (const ch of this.characters) {
      if (!ch.civ) continue;
      const dx = ch.root.x - cx, dz = ch.root.z - cz, show = dx * dx + dz * dz < 140 * 140;
      if (show === !ch._culled) continue;
      ch._culled = !show;
      for (const { m } of ch.meshes) m.layers.mask = show ? 1 : 0;
      if (ch.gunMesh) ch.gunMesh.layers.mask = show ? 1 : 0;
    }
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
  medkitKit() {
    if (!this.medkitGeo) {
      this.medkitGeo = {
        box: new THREE.BoxGeometry(0.36, 0.24, 0.2), bar: new THREE.BoxGeometry(0.16, 0.05, 0.01), handle: new THREE.BoxGeometry(0.12, 0.04, 0.04),
        white: new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.6 }), red: new THREE.MeshBasicMaterial({ color: 0xc8101c }),
        dark: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.8 }),
      };
    }
    return this.medkitGeo;
  }
  addMedkit(x, y, z) {
    const G = this.medkitKit(), g = new THREE.Group();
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
  clearMedkits() { for (const m of this.medkits || []) this.dropMedkit(m); this.medkits = []; }
  dropMedkit(m) { this.scene.remove(m.mesh); }
  updateMedkits(dt) {
    const pl = this.player;
    for (const m of this.medkits) {
      m.t += dt;
      m.mesh.position.y = m.y + 0.16 + Math.sin(m.t * 2.6) * 0.04;
      m.mesh.rotation.y = Math.sin(m.t * 0.9) * 0.5;
      if (m.item) {   // a thing to carry: into the bag as you walk over it (if there's room)
        if (!pl || !pl.alive || pl.seat || Math.abs(pl.root.x - m.x) > 0.6 || Math.abs(pl.rootY - m.y) > 1.0 || Math.abs(pl.root.z - m.z) > 0.6) continue;
        if (m.item === 'cash') { this.career.cash += m.n; this.msg(`+$${m.n}`); }
        else { const left = this.career.bag.add(m.item, m.n); if (left === m.n) { if (!m.full) { m.full = true; this.msg('BACKPACK FULL'); } continue; } this.msg(`${ITEMS[m.item].name}${m.n - left > 1 ? ` ×${m.n - left}` : ''}`); m.n = left; if (left) continue; }
        this.audio.play('switch', 1, pl.root); this.dropMedkit(m); m.used = true; continue;
      }
      if (!pl || !pl.alive || !pl.standing || (pl.hp >= pl.hpMax && !pl.wounds.some(w => w.rate > 0))) continue;
      if (Math.abs(pl.root.x - m.x) < 0.5 && Math.abs(pl.rootY - m.y) < 1.0 && (!this.env.arena || Math.abs(pl.root.z - m.z) < 0.6)) {
        const before = pl.hp;
        pl.heal(pl.hpMax * MEDKIT_HEAL); pl.healWounds();
        this.msg(`MEDKIT +${Math.round((pl.hp - before) / pl.hpMax * 100)}%`);
        this.audio.play('switch', 1, pl.root);
        this.dropMedkit(m); m.used = true;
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

  // ------------------------------------------------------------ the career's things
  // the rules: two longarms, two sidearms, a blade; rounds from the bag (not in experimental mode)
  get rules() { return !!this.env && !this.env.experimental; }
  // a list of guns cut down to what the slots hold
  fitSlots(keys) {
    const n = { long: 0, side: 0, melee: 0 }, out = [];
    for (const k of keys) { const s = slotOf(WEAPONS[k]); if (!s || n[s] >= SLOT_CAP[s]) continue; n[s]++; out.push(k); }
    return out;
  }
  sortInventory() {
    const held = this.inventory[this.weaponIdx];
    this.inventory.sort((a, b) => (SLOT_ORDER[slotOf(WEAPONS[a])] ?? 3) - (SLOT_ORDER[slotOf(WEAPONS[b])] ?? 3));
    if (held) this.weaponIdx = this.inventory.indexOf(held);
  }
  // no room for another of its kind: the one it would replace (the one in your hands, if it's that kind)
  slotVictim(key) {
    const s = slotOf(WEAPONS[key]); if (!s || !this.rules) return null;
    const same = this.inventory.filter(k => slotOf(WEAPONS[k]) === s);
    if (same.length < SLOT_CAP[s]) return null;
    const held = this.inventory[this.weaponIdx];
    return same.includes(held) ? held : same[0];
  }
  // a gun laid on the ground at your feet, with what's in it
  spawnWeaponProp(key, rounds, at) {
    const w = WEAPONS[key], pl = this.player, mesh = makeWeaponMesh(w); this.scene.add(mesh);
    const yaw = this.look?.yaw || 0, p = at || { x: pl.root.x - Math.sin(yaw) * 0.7, z: pl.root.z - Math.cos(yaw) * 0.7 };
    const y = this.env.groundAt(p.x, p.z, pl.rootY + 1);
    const pr = new Prop(this, w, mesh, new THREE.Vector3(p.x - w.len / 2, y + 0.3, p.z), new THREE.Vector3(1, 0, 0));
    if (w.magSize) pr.rounds = rounds;
    this.addProp(pr);
    return pr;
  }
  // out of the loadout and onto the ground
  // the weapon light (from under the barrel, the way you look), the night vision goggles (the whole
  // view amplified, in green, with grain) and the night scope's grain clock
  // a cigarette: in the corner of your mouth, leaning left, burning down over two minutes (faster with
  // every drag); C brings the off hand up for a drag, and you breathe it out after
  putOutSmoke(msg = 'PUT IT OUT') { if (!this.smoke) return; if (this.smoke.tip) this.smoke.tip.on = false; this.smoke = null; if (this.cig) this.cig.g.visible = false; this.msg(msg); this.audio.play('gear', 0.3); }
  smokeTick() {
    const S = this.smoke, pl = this.player, cam = this.camera;
    cam.updateMatrixWorld();   // (this frame's camera, not last frame's: the cigarette and its smoke stay put in your mouth, no jitter)
    const dt = Math.min(0.1, (performance.now() - (this._smokeLast || performance.now())) / 1000); this._smokeLast = performance.now();
    if (!this.smokeRib) this.smokeRib = new SmokeRibbons(this.scene);
    this.smokeRib.mat.uniforms.tint.value.setScalar(0.85 - 0.6 * (this.dayNight?.night ?? 0));
    this.smokeRib.update(this.paused ? 0 : dt, cam);
    if (S && (!pl?.alive || !this.running || pl.swim)) { this.putOutSmoke(pl?.swim ? 'IT\'S OUT · SOAKED' : 'IT\'S OUT'); return; }
    if (!S) { if (this.cig) this.cig.g.visible = false; if (this.audio._drag) this.audio.cigDrag(0); return; }
    const live = !this.paused && !this.inv?.open || (this.inv?.open && !this.paused);
    if (!this.cig) {
      const g = new THREE.Group(), std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
      const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 1, 10), std(0xf2efe6)); paper.geometry.translate(0, 0.5, 0);
      const filt = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.022, 10), std(0xc8843a)); filt.position.y = 0.011;
      const emberM = new THREE.MeshStandardMaterial({ color: 0x3a2a22, emissive: 0xff5a10, emissiveIntensity: 1.5, roughness: 1 });
      const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.0043, 0.0041, 0.005, 10), emberM);
      const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.0041, 0.0043, 0.004, 10), std(0x8a8680));
      g.add(paper, filt, ember, ash);
      this.scene.add(g);
      this.cig = { g, paper, ember, ash, emberM };
    }
    const C = this.cig;
    // a drag (right mouse, held): the off hand comes up and grips it (0.3 s), and while the button's
    // held you draw on it, the cherry bright and burning fast; let go and the hand takes it out of your
    // mouth, you blow out a cloud as thick as the drag was long, and it goes back in
    const want = !!(this.focusHeld && !this.inv?.open && !this.paused && !this.pda?.open && (!pl.seat || (pl.seat.gunner !== pl && pl.seat.kind !== 'heli')));   // (in a car too: right mouse is the drag, not the gun out of the window)
    if (!S.ph) S.ph = 'idle';
    S.pt = (S.pt || 0) + dt;
    const go = (ph) => { S.ph = ph; S.pt = 0; };
    if (S.ph === 'idle' && want) { go('reach'); S.held = 0; }
    else if (S.ph === 'reach' && S.pt > 0.3) go(want ? 'draw' : 'out');
    else if (S.ph === 'draw') { S.held += dt; if (!want || S.held > 5) go('out'); }
    else if (S.ph === 'out' && S.pt > 0.35) { go('away'); S.blowT = 0.5 + Math.min(1, S.held / 3) * 2; S.blowK = Math.min(1, 0.25 + S.held / 3); }
    else if (S.ph === 'away' && S.pt > Math.max(0.6, S.blowT * 0.6)) go('back');
    else if (S.ph === 'back' && S.pt > 0.4) go('drop');
    else if (S.ph === 'drop' && S.pt > 0.3) go('idle');
    const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
    // lift: the hand up at the cigarette (0..1); outK: the cigarette out of the mouth in the hand (0..1)
    const lift = S.ph === 'reach' ? sm(S.pt / 0.3) : S.ph === 'drop' ? 1 - sm(S.pt / 0.3) : S.ph === 'idle' ? 0 : 1;
    const outK = S.ph === 'out' ? sm(S.pt / 0.35) : S.ph === 'away' ? 1 : S.ph === 'back' ? 1 - sm(S.pt / 0.4) : 0;
    const inhale = S.ph === 'draw' ? 1 : 0;
    this.audio.cigDrag?.(inhale && live ? Math.min(1, 0.45 + S.held / 3) : 0);
    S.life -= dt / 120 * (inhale ? 9 : 1);
    if (S.life <= 0) { this.putOutSmoke('THE CIGARETTE\'S OUT'); return; }
    // where it sits: under the eye, a little left, pointing out and down and off to the left; lifted a
    // touch by the hand on a drag
    const show = !this.thirdPerson && (!pl.seat || (this.vcam?.fp ?? 0) > 0.5 || pl.seat.gunner === pl);
    C.g.visible = show;
    // (drawn in the view model pass with your arms and gun, so it's never under them)
    const lay = this._vmOn ? 1 : 0;
    if (C.lay !== lay) { C.lay = lay; C.g.traverse(o => o.layers.set(lay)); }
    cam.updateMatrixWorld();
    const L = 0.028 + 0.057 * S.life;   // (a full one 8.5 cm, burnt down to a 2.8 cm stub)
    const mouth = _v.set(-0.014 - outK * 0.045, -0.058 - outK * 0.03, -0.085 - outK * 0.06);
    C.paper.scale.y = L; C.ember.position.y = L + 0.0025; C.ash.position.y = L + 0.0055;
    // the cherry glows brighter the longer you draw on it, and dies back after
    const drawK = inhale ? Math.min(1, S.held / 2.5) : 0;
    S.glow = inhale ? Math.max(S.glow || 0, 0.25 + 0.75 * drawK) : Math.max(0, (S.glow || 0) - dt * 0.8);
    C.emberM.emissiveIntensity = 1.4 + Math.sin(performance.now() / 300) * 0.3 + S.glow * (5 + Math.random() * 1.5);
    C.ember.scale.set(1 + S.glow * 0.12, 1 + S.glow * 0.6, 1 + S.glow * 0.12);
    const qd = (this._cigQ || (this._cigQ = new THREE.Quaternion())).setFromUnitVectors(_v2.set(0, 1, 0), _v3c.set(-0.3 + outK * 0.08, -0.17 + outK * 0.7, -1 + outK * 0.4).normalize());
    C.g.position.copy(mouth).applyMatrix4(cam.matrixWorld); C.g.quaternion.copy(cam.quaternion).multiply(qd);
    // your own off hand comes off the gun and takes it between its fingers, a little way along it from
    // the lips (the arm pose reads this, in the camera's frame, see fpArms)
    {
      // (under it, near the filter: the tip, the cherry and the smoke off it stay in sight)
      const grip = _v.set(0, 0.022, 0).applyQuaternion(C.g.quaternion).add(C.g.position);
      grip.add(_v2.set(-0.012, -0.085, -0.03).applyQuaternion(cam.quaternion));
      this.cigGrip = (this.cigGrip || new THREE.Vector3()).copy(grip).applyMatrix4(_m4c.copy(cam.matrixWorld).invert());
      this.cigLift = show ? lift : 0;
    }
    // smoke: a thread off the tip, and the breath out
    // smoke: a thread off the tip the whole time, thicker off a hot cherry; and the breath, blown out
    // the moment the cigarette leaves your lips (see SmokeRibbons)
    // (the smoke rides along with you: walking forward you don't leave it behind; it lets go as it ages)
    {
      // (how fast you're going, smoothed (the head bob taken out): each puff is born with it, and the air
      // takes it off: the breath rolls on ahead, then you walk through it and it drifts behind; the thread
      // off the tip stands straight over it at first and bends back as it ages)
      const pv = this._cigPrev || (this._cigPrev = cam.position.clone()), dl = _v3c.copy(cam.position).sub(pv), cv = this._cigVel || (this._cigVel = new THREE.Vector3());
      if (dt > 0 && dl.lengthSq() < 4) cv.lerp(dl.multiplyScalar(1 / dt).setY(0), Math.min(1, dt * 6)); else if (dl.lengthSq() >= 4) cv.set(0, 0, 0);
      pv.copy(cam.position);
    }
    // (soft little puffs off the tip, left where they're made in the world: they only float up and
    // gather into a haze, never strung out after the hand)
    if (show && live) {
      S.tipAcc = (S.tipAcc || 0) + dt;
      const every = 0.07 - (S.glow || 0) * 0.03;
      while (S.tipAcc > every) {
        S.tipAcc -= every;
        const p = _v.set(0, C.paper.scale.y + 0.007, 0).applyQuaternion(C.g.quaternion).add(C.g.position);
        const vel = _v2.set((Math.random() - 0.5) * 0.03, 0.09 + Math.random() * 0.06 + (S.glow || 0) * 0.08, (Math.random() - 0.5) * 0.03);
        const col = this.dayNight?.night > 0.5 ? 0x8a929e : 0xc4ccd6;   // (a blue-grey haze: shows against bright walls and dark ones)
        this.fx.cigPuff(p, vel, 2.2 + Math.random(), 0.012 + Math.random() * 0.006 + (S.glow || 0) * 0.008, col, 0.45, this._cigVel, this.player?.seat ? 0.25 : 1.4);
      }
    }
    // the breath: soft puffs blown out in front of your face, rolling forward and spreading
    if (S.puff > 0) {
      S.puff -= dt; S.puffAcc = (S.puffAcc || 0) + dt;
      while (S.puffAcc > 0.035) {
        S.puffAcc -= 0.035;
        const k = S.puffK, Q = S.puffQ || cam.quaternion, p = _v.set((Math.random() - 0.5) * 0.03, -0.06, -0.14).applyQuaternion(Q).add(S.puffCar && this.player?.particles ? _v4c.copy(this.player.particles[0].p) : cam.getWorldPosition(_v4c));   // (in a car: from your own head, whatever the camera's doing)   // (blown the way you faced when you breathed out: turning your head doesn't swing it)
        const vel = _v2.set((Math.random() - 0.5) * 0.12, -0.02 + Math.random() * 0.06, -(0.25 + k * 0.3)).applyQuaternion(Q); vel.y += 0.12 + Math.random() * 0.06;   // (out of the mouth, slowly, and drifting up)
        const tone = Math.round(0xd8 * (1 - 0.55 * (this.dayNight?.night ?? 0))), col = (tone << 16) | (tone << 8) | (tone + 4 > 255 ? 255 : tone + 4);
        this.fx.cigPuff(p, vel, 2.2 + k * 1.6, 0.025 + k * 0.015 + Math.random() * 0.01, col, 0.35 + k * 0.2, this._cigVel, S.puffCar ? 2.4 : this.player?.seat ? 0.25 : 1.1);   // (out of the window: the slipstream takes it)
      }
    }
    if (S.ph === 'out' && !S.blown) {
      S.blown = true;
      const k = Math.min(1, 0.25 + S.held / 3), dur = 0.5 + k * 1.6;
      S.puff = dur; S.puffK = k; S.puffQ = (S.puffQ || new THREE.Quaternion()).copy(cam.getWorldQuaternion(_q2c));
      // (in a car with windows: blown out of your side's window (the driver's on the left), a little forward)
      const sv = pl.seat; S.puffCar = !!(sv && !sv.bike && !CAR_STYLES[sv.kind]?.open && sv.kind !== 'heli');
      if (S.puffCar) {
        const side = sv.axis(0, _v3c).multiplyScalar(sv.rider === pl ? 1 : -1), fwd = sv.axis(2, _v4c);
        const out = side.multiplyScalar(0.85).addScaledVector(fwd, 0.35).normalize();
        S.puffQ.setFromUnitVectors(_v2.set(0, 0, -1), out);
      }
    }
    if (S.ph !== 'out' && S.ph !== 'away') S.blown = false;
  }
  vehLightsOn(v) { return v.lightsSet ?? ((this.dayNight?.night ?? 0) > 0.45); }
  // headlights, brake and reversing lamps of the car you're in: lighting the road and what's behind
  vehLights() {
    if (!this.headL) return;
    const pl = this.player, ic = this.idleCar && this.idleCar.idle && !this.idleCar.rider && !this.idleCar.dead && this.vehicles.includes(this.idleCar) ? this.idleCar : null;
    const v = pl?.alive && pl.seat && (pl.seat.rider === pl || pl.seat.gunner === pl) ? pl.seat : ic;
    const on = !!(v && v.lampF && !v.dead && v.kind !== 'heli' && this.vehLightsOn(v) && v.fuel > 0);
    // (cars driven by anyone else: their lamps lit after dark)
    const dark = (this.dayNight?.night ?? 0) > 0.45;
    for (const o of this.vehicles) if (o !== v && o.headMat) { const w = dark && !!(o.ai || o.rider || o.idle) && !o.dead; if (o._hl !== w) { o._hl = w; o.headMat.emissive.setHex(w ? 0xffcc80 : 0x302810); o.headMat.emissiveIntensity = w ? 3 : 1; } }
    if (v?.headMat) { const w = on; if (v._hl !== w) { v._hl = w; v.headMat.emissive.setHex(w ? 0xffcc80 : 0x302810); v.headMat.emissiveIntensity = w ? 2.6 : 1; } }
    this.headL.forEach((L, i) => {
      L.intensity = on ? 135 : 0; if (!on) return;   // (halogen: warm, a touch dimmer than the white it was)
      const s = i ? 1 : -1, p = _v.set(s * v.lampW, v.lampF.y, v.lampF.z); v.toWorld(p, p); L.position.copy(p);
      const t = _v2.set(s * v.lampW * 1.6, v.lampF.y - 2.2, v.lampF.z + 22); v.toWorld(t, t); L.target.position.copy(t); L.target.updateMatrixWorld();
    });
    // (the back: red with the brake on, bright white reversing, a faint red with the lamps on)
    const br = v && v._br, rv = v && v._rv, T = this.tailL;
    T.intensity = !v || v.dead ? 0 : rv ? 8 : br ? 6 : on ? 0.5 : 0;
    if (T.intensity > 0) { T.color.setHex(rv ? 0xfff4e8 : 0xff2010); const p = _v.copy(v.lampR); v.toWorld(p, p); T.position.copy(p); }
  }
  nightGear() {
    this.vehLights();
    const pl = this.player, cam = this.camera, L = this.wlight, open = this.env?.open && this.running;
    SCOPE.time.value = performance.now() / 1000 % 100;
    if (L) {
      const on = !!(open && this.lightOn && pl?.alive && pl.weapon?.modLight && !pl.seat && !this.inv?.open);
      L.intensity = on ? 115 : 0;
      if (on) {
        // (from under the barrel, the way the barrel points: where the gun's swung, so is the beam)
        if (pl.fpAim && pl.fpTip && !this.thirdPerson && pl.fpAim.lengthSq() > 0.5) {
          L.position.copy(pl.fpTip).addScaledVector(pl.fpAim, -0.15); L.position.y -= 0.04;
          L.target.position.copy(L.position).addScaledVector(pl.fpAim, 30); L.target.updateMatrixWorld();
        } else {
          const f = _v.set(0, 0, -1).applyQuaternion(cam.quaternion), r = _v2.set(1, 0, 0).applyQuaternion(cam.quaternion);
          L.position.copy(cam.position).addScaledVector(r, 0.14).addScaledVector(f, 0.3); L.position.y -= 0.12;
          L.target.position.copy(cam.position).addScaledVector(f, 30); L.target.updateMatrixWorld();
        }
      }
    }
    if (this.nvOn && !(this.career?.bag.count('nvg'))) this.nvOn = false;
    const nv = !!(open && this.nvOn && pl?.alive);
    const night = this.dayNight?.night ?? 0;
    this.renderer.toneMappingExposure = 1.35 * (nv ? 1.5 + 7 * night : 1);
    const cv = this.renderer.domElement;
    const want = nv ? 'grayscale(1) sepia(1) hue-rotate(58deg) saturate(3.2) brightness(1.05) contrast(1.25)' : '';
    if (cv.style.filter !== want) cv.style.filter = want;
    let ov = this._nvOv;
    if (!ov && nv) {
      ov = this._nvOv = document.createElement('div');
      const n = document.createElement('canvas'); n.width = n.height = 192; const c = n.getContext('2d'), d = c.createImageData(192, 192);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 46; }
      c.putImageData(d, 0, 0);
      ov.style.cssText = `position:fixed;inset:0;pointer-events:none;z-index:4;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,8,0,.85) 78%, #000 92%), url(${n.toDataURL()});mix-blend-mode:normal`;
      document.body.appendChild(ov);
    }
    if (ov) { ov.style.display = nv ? 'block' : 'none'; if (nv) ov.style.backgroundPosition = `0 0, ${Math.floor(Math.random() * 192)}px ${Math.floor(Math.random() * 192)}px`; }
  }
  // ---- attachments: the gun as carried (with what's fitted to it), fitting and taking off
  gunDef(key) { return this.slugDef(this.gunDef0(key)); }
  // a shotgun loaded with slugs: one heavy ball, tight and far-reaching (it'll snipe, near enough)
  slugDef(w) {
    if (!w || w.cat !== 'shotguns' || !SLUGGED.has(w.key) || !this.env?.open) return w;
    const C = this._slugC || (this._slugC = new Map()); if (C.has(w)) return C.get(w);
    const s = Object.create(w); s.pellets = 1; s.dmg = Math.round(w.dmg * (w.pellets || 8) * 0.62); s.spread = 0.005; s.range = 140; s.pen = 1; s.impulse = w.impulse * 1.6; s.slug = true;
    C.set(w, s); return s;
  }
  // buckshot or slugs: what's in it goes back in the bag, the other kind goes in (a reload)
  switchShells(key) {
    const w = WEAPONS[key], C = this.career; if (!w || w.cat !== 'shotguns' || !C) return;
    const A = this.ammoOf(key), to = SLUGGED.has(key) ? 'shell' : 'slug';
    if (!C.pool(to)) { this.msg(to === 'slug' ? 'NO SLUGS IN THE BAG' : 'NO BUCKSHOT IN THE BAG'); return; }
    if (A.mag > 0) C.bag.add(AMMO_ITEM[ammoClass(w)], A.mag); A.mag = 0;
    if (to === 'slug') SLUGGED.add(key); else SLUGGED.delete(key);
    const pl = this.player; pl.reload = null; if (this.rlMem) delete this.rlMem[key];
    if (pl.weapon?.key === key) { pl.setWeapon(this.gunDef(key)); this.startReload(pl); }
    this.msg(to === 'slug' ? `${w.name} · LOADING SLUGS` : `${w.name} · LOADING BUCKSHOT`); C.save(this);
  }
  gunDef0(key) { const m = this.env?.open && this.career?.mods?.[key]; return m && (m.optic || m.light || m.muzzle) ? moddedWeapon(WEAPONS[key], m, ITEMS) : WEAPONS[key]; }
  refitHeld(key) { const pl = this.player; if (pl?.alive && pl.weapon?.key === key) pl.setWeapon(this.gunDef(key)); }
  fitMod(key, id) {
    const C = this.career, it = ITEMS[id], w = WEAPONS[key]; if (!C || !it || it.kind !== 'mod') return false;
    if (!modOk(w, it.slot, it)) { this.msg(it.slot === 'optic' && OPTICS[w.key] ? `${w.name} HAS ITS OWN SIGHT` : `WON'T FIT THE ${w.name}`); return false; }
    const m = C.mods[key] || (C.mods[key] = {}), old = m[it.slot];
    if (!C.bag.take(id, 1)) return false;
    if (old) C.bag.add(old, 1) || this.dropStack(old, 1);
    m[it.slot] = id; this.refitHeld(key); this.audio.play('magin', 0.5); C.save(this);
    return true;
  }
  unfitMod(key, slot, into) {
    const C = this.career, m = C?.mods?.[key]; if (!m?.[slot]) return;
    const id = m[slot]; m[slot] = null;
    if (into) into.add(id, 1); else if (!C.bag.add(id, 1)) this.dropStack(id, 1);
    if (!m.optic && !m.light && !m.muzzle) delete C.mods[key];
    this.refitHeld(key); this.audio.play('gear', 0.4); C.save(this);
  }
  dropSlotWeapon(key, into) {
    const i = this.inventory.indexOf(key), pl = this.player; if (i < 0 || !pl?.alive) return;
    // (what's fitted to it comes off with it: into the bag, or the same place it goes)
    for (const sl of ['optic', 'light', 'muzzle']) this.unfitMod(key, sl, null);
    const w = WEAPONS[key], A = this.ammo[key];
    // (what was in it goes back with the spares)
    const cls = ammoClass(w); if (A && cls && !w.noReload && A.mag > 0 && this.rules) this.career.bag.add(AMMO_ITEM[cls], A.mag);
    if (this.env.open || into) { if (into) { into.add(gunItem(key), 1); this.tagGun(into, key); } else this.dropStack(gunItem(key), 1); }
    else this.spawnWeaponProp(key, A ? A.mag : 0, null).rounds = A ? A.mag : 0;
    const held = i === this.weaponIdx;
    this.inventory.splice(i, 1); delete this.ammo[key];
    if (held) { this.weaponIdx = -1; this.swap = null; pl.reload = null; pl.setWeapon(WEAPONS.fists); }
    else if (this.weaponIdx > i) this.weaponIdx--;
    this.audio.play('gear', 0.7, pl.root);
    if (!into) this.msg(`DROPPED ${w.name}`);
    this.updateWeaponHud();
  }
  // a gun into the loadout (out of a body, a case, the shop): loaded, and in your hands
  giveGun(key, from, cell) {
    const w = WEAPONS[key]; if (!w) return false;
    if (this.inventory.includes(key)) { const cls = ammoClass(w); if (cls && w.magSize) this.career.bag.add(AMMO_ITEM[cls], w.magSize); this.msg(`+${w.magSize || 0} ${w.name} ROUNDS`); return true; }
    if (this.slotVictim(key)) return false;
    this.inventory.push(key);
    if (w.magSize) { delete this.ammo[key]; this.ammoOf(key).mag = cell ? Math.min(w.magSize, cell.a || 0) : w.magSize; }
    if (this.career) this.career.cond[key] = cell?.c ?? 1;
    this.sortInventory();
    // (off a body: the gun it dropped is the one you took)
    if (from?.body) { for (const pr of this.props.filter(q => q.thrower === from.body)) { pr.release?.(); this.props.splice(this.props.indexOf(pr), 1); this.scene.remove(pr.mesh); } if (from.body.gunMesh) from.body.gunMesh.visible = false; if (from.body.alive) { from.body.hasGun = false; from.body.setWeapon?.(WEAPONS.fists); } }
    this.audio.play('magin', 0.6, this.player?.root);
    this.msg(`TOOK ${w.name}`);
    this.updateWeaponHud();
    return true;
  }
  // what you're carrying (kg): the bag and the guns in the loadout (worked out twice a second)
  carryWeight() {
    const now = performance.now(); if (this._wtT && now - this._wtT < 500) return this._wt;
    this._wtT = now; if (!this.career || !this.rules) return (this._wt = 0);
    return (this._wt = this.career.bag.weight() + this.inventory.reduce((k, key) => k + itemWeight(gunItem(key)), 0));
  }
  repairGun(key) {
    const C = this.career; if ((C.cond[key] ?? 1) >= 0.98) { this.msg('IT\'S IN GOOD ORDER'); return false; }
    C.cond[key] = 1; this.audio.play('gear', 0.7); this.audio.play('magin', 0.5); this.msg(`${WEAPONS[key].name} REPAIRED`); return true;
  }
  // a gun just put in a grid: the cell carries its wear
  tagGun(G, key) { const c = [...G.cells].reverse().find(c => c?.id === gunItem(key) && c.c == null); if (c) c.c = this.career?.cond?.[key] ?? 1; }
  // the rounds out of a carried gun, into the bag
  unloadSlot(key) {
    if (this.rlMem) delete this.rlMem[key]; if (this.firedEmpty === key) this.firedEmpty = null;
    const w = WEAPONS[key], A = this.ammo[key], cls = ammoClass(w); if (!A || !cls || w.noReload || A.mag <= 0) return;
    if (this.career.bag.add(AMMO_ITEM[cls], A.mag)) { this.msg('NO ROOM IN THE BAG'); return; }
    A.mag = 0; this.audio.play('magout', 0.5); this.updateWeaponHud();
  }
  // two of a kind trade places in the order (which is 1, which is 2)
  swapWeapons(a, b) {
    const i = this.inventory.indexOf(a), j = this.inventory.indexOf(b); if (i < 0 || j < 0) return;
    const held = this.inventory[this.weaponIdx];
    this.inventory[i] = b; this.inventory[j] = a;
    if (held) this.weaponIdx = this.inventory.indexOf(held);
    this.updateWeaponHud();
  }
  // using something from the bag: true if it was used up
  useItem(id) {
    const it = ITEMS[id], pl = this.player, C = this.career; if (!it || !pl?.alive) return false;
    if (it.kind === 'med') {
      if (pl.hp >= pl.hpMax && !pl.wounds.some(w => w.rate > 0)) { this.msg('NOT HURT'); return false; }
      pl.heal(pl.hpMax); pl.healWounds(); this.hurt = 0;
      this.audio.play('gear', 0.6); this.audio.play('magin', 0.5); this.msg('INJECTED · HEALTH FULL');
      pl.cooldown = Math.max(pl.cooldown, 0.6);
      return true;
    }
    if (it.kind === 'armor') {
      if (C.armor >= ARMOR_MAX) { this.msg('ARMOR FULL'); return false; }
      C.armor = ARMOR_MAX; this.audio.play('plate', 0.5); this.audio.play('gear', 0.8); this.msg('PLATE IN · ARMOR FULL');
      pl.cooldown = Math.max(pl.cooldown, 1.0);
      return true;
    }
    if (it.kind === 'smoke') {
      if (this.smoke) { this.msg('ALREADY SMOKING'); return false; }
      this.smoke = { life: 1, drag: 0, puffT: 0 }; this.audio.play('switch', 0.7); this.audio.play('gear', 0.3); { const tp = this.career ? (this.career.tips ||= {}) : {}; if (!tp.cig) { tp.cig = 1; this.career?.save(); this.msg('HOLD <kbd>M2</kbd> TO DRAG', 4); } }
      this.msg('LIT ONE UP (M2 TO DRAG)', 4);
      return true;
    }
    if (it.kind === 'food') {
      const Cn = this.career;
      if (pl.hp >= pl.hpMax && !it.stamina && !(Cn && ((it.food && (Cn.food ?? 1) < 0.95) || (it.drink && (Cn.drink ?? 1) < 0.95)))) { this.msg('NOT HUNGRY'); return false; }
      const before = pl.hp; pl.heal(pl.hpMax * (it.heal || 0)); if (it.stamina) { this.stamina = 1; this.blown = false; }
      if (Cn) { if (it.food) Cn.food = Math.min(1, (Cn.food ?? 1) + it.food); if (it.drink) Cn.drink = Math.min(1, (Cn.drink ?? 1) + it.drink); }
      this.audio.play('gear', 0.4); this.msg(`${it.name}${pl.hp > before ? ` +${Math.round((pl.hp - before) / pl.hpMax * 100)}%` : ''}`);
      return true;
    }
    if (it.kind === 'repair') {
      const k = this.inventory.filter(k => !WEAPONS[k].melee).sort((a, b) => (C.cond[a] ?? 1) - (C.cond[b] ?? 1))[0];
      if (k && pl.weapon?.key && !pl.weapon.melee && (C.cond[pl.weapon.key] ?? 1) < 0.98) return this.repairGun(pl.weapon.key);
      if (!k || (C.cond[k] ?? 1) >= 0.98) { this.msg('NOTHING NEEDS FIXING'); return false; }
      return this.repairGun(k);
    }
    if (it.kind === 'ammo') { this.msg('LOADED FROM THE BAG AS YOU RELOAD'); return false; }
    // (a sight or light: onto the gun in hand; the goggles: on or off; a gas can: into the car beside you)
    if (it.kind === 'mod') { const k = pl.weapon?.key; if (!k || !this.inventory.includes(k)) { this.msg('TAKE THE GUN IN HAND TO FIT IT'); return false; } this.fitMod(k, id); return false; }
    if (it.kind === 'gear') { this.nvOn = !this.nvOn; this.audio.play('gear', 0.6); this.msg(this.nvOn ? 'NIGHT VISION ON (N)' : 'NIGHT VISION OFF'); return false; }
    if (it.kind === 'fuel') return this.refuel(it);
    if (it.kind === 'empty') { this.siphon(); return false; }
    return false;
  }
  // a quick key for a kind of thing (H: an injector, B: a plate): the first one in the bag
  useKind(kind) {
    const C = this.career; if (!C) return;
    const i = C.bag.cells.findIndex(c => c && c.id && ITEMS[c.id]?.kind === kind);
    if (i < 0) { this.msg(kind === 'med' ? 'NO INJECTORS' : 'NO PLATES'); return; }
    const c = C.bag.cells[i];
    if (this.useItem(c.id)) { c.n--; if (!c.n) C.bag.clearAt(i); }
  }
  // armour takes most of a hit to the body (and some of a blast) and wears down doing it
  absorbArmor(d, region, wpn) {
    const C = this.career; if (!C || C.armor <= 0) return d;
    const cover = wpn?.blast ? 0.5 : region === 'torso' ? 0.8 : 0;
    if (!cover) return d;
    const take = Math.min(C.armor / (1 + (wpn?.pen || 0) * 0.3), d * cover);
    C.armor = Math.max(0, C.armor - take * (1 + (wpn?.pen || 0) * 0.3));
    if (!wpn?.blast && Math.random() < 0.3) this.audio.play('plate', 0.14);   // (now and then a faint ring off the plate)
    if (C.armor <= 0) this.msg('ARMOR BROKEN');
    return d - take;
  }
  // things lying about to walk over: an injector, a plate, cash, food (they hover like medkits)
  itemMesh(id) {
    const it = ITEMS[id] || {}, g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
    const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
    if (id === 'injector') { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10), M(0xd8c020)); c.rotation.z = Math.PI / 2; g.add(c); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.05, 10), M(0xc81818)); t.rotation.z = Math.PI / 2; t.position.x = 0.09; g.add(t); g.scale.setScalar(1.6); }
    else if (id === 'plate') { box(0.26, 0.32, 0.03, M(0x2e3238, { roughness: 0.8 })); box(0.2, 0.05, 0.032, M(0x4a5260), 0, 0.08, 0); }
    else if (id === 'cash') { box(0.16, 0.05, 0.08, M(0x5a8a4a)); box(0.04, 0.052, 0.082, M(0xe8e0c8)); }
    else box(0.2, 0.14, 0.12, M(new THREE.Color(it.col || '#8a7a5a').getHex()));
    return g;
  }
  addItemPickup(id, n, x, y, z) {
    const g = this.itemMesh(id); g.position.set(x, y + 0.14, z); this.scene.add(g);
    this.medkits.push({ mesh: g, x, y, z, t: Math.random() * 6, item: id, n });
  }
  // ---- containers: a crate, a locker, a cabinet, a body. F goes through one (see InvUI)
  boxMesh(kind) {
    const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
    const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    if (kind === 'crate') { box(0.9, 0.55, 0.6, M(0x7a5a34)); box(0.92, 0.06, 0.62, M(0x5a4024), 0, 0.5); for (const x of [-0.3, 0.3]) box(0.06, 0.56, 0.62, M(0x5a4024), x); }
    else if (kind === 'locker') { box(0.8, 0.36, 0.42, M(0x4a5230)); box(0.82, 0.05, 0.44, M(0x3a4024), 0, 0.33); box(0.1, 0.06, 0.02, M(0x9a9a90, { metalness: 0.6 }), 0, 0.26, 0.215); }
    else if (kind === 'medbox') { box(0.5, 0.36, 0.3, M(0xe8e4da)); box(0.24, 0.07, 0.01, M(0xc8101c), 0, 0.145, 0.151); box(0.07, 0.24, 0.01, M(0xc8101c), 0, 0.06, 0.151); }
    else if (kind === 'cooler') { box(0.62, 0.38, 0.4, M(0x2a5aa8)); box(0.64, 0.08, 0.42, M(0xe8e8e8), 0, 0.34); }
    else if (kind === 'cabinet') { box(0.8, 1.1, 0.45, M(0x6a6e72, { metalness: 0.4, roughness: 0.6 })); box(0.02, 0.9, 0.01, M(0x2a2c30), 0, 0.1, 0.226); }
    else if (kind === 'guncase') { box(1.15, 0.16, 0.4, M(0x1e2022, { roughness: 0.5 })); box(1.17, 0.03, 0.42, M(0x2a2c2e), 0, 0.15); for (const x of [-0.3, 0.3]) box(0.08, 0.05, 0.02, M(0x9a9a90, { metalness: 0.6 }), x, 0.08, 0.205); }
    else if (kind === 'stash') { box(0.45, 0.3, 0.28, M(0x3a3a30)); box(0.3, 0.05, 0.05, M(0x2a2a24), 0, 0.3); }
    return g;
  }
  addContainer(kind, x, y, z, rot = Math.random() * 6.28, grid, cash, fixed = null) {
    const L = grid ? { grid, cash: cash || 0 } : rollLoot(kind);
    const c = { kind, name: BOX_KINDS[kind].name, grid: L.grid, cash: L.cash, x, y, z };
    if (fixed) { c.name = fixed; c.fixed = true; }   // (a piece of the furniture: a fridge, a wardrobe; drawn with the house)
    if (kind !== 'body' && !fixed) { c.mesh = this.boxMesh(kind); c.mesh.position.set(x, y, z); c.mesh.rotation.y = rot; this.scene.add(c.mesh); }
    // a small faint marker over anything not yet gone through (it goes once you've looked inside)
    if (kind !== 'body' && kind !== 'stash' && (c.mesh || fixed)) {
      const sp = new THREE.Sprite(this.lootMarkMat()); const top = c.mesh ? new THREE.Box3().setFromObject(c.mesh).max.y : y + 1.1;
      sp.position.set(x, top + 0.35, z); sp.scale.setScalar(0.16); sp.visible = false; this.scene.add(sp); c.mark = sp;
    }
    this.containers.push(c);
    return c;
  }
  lootMarkMat() {
    if (this._lootMat) return this._lootMat;
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d');
    x.strokeStyle = '#e8d8a8'; x.lineWidth = 3; x.beginPath(); x.moveTo(16, 4); x.lineTo(28, 16); x.lineTo(16, 28); x.lineTo(4, 16); x.closePath(); x.stroke();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return (this._lootMat = new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0.4, depthWrite: false, fog: true }));
  }
  // the markers: shown near (within 18 m), gone once searched
  lootMarks() {
    const p = this.camera.position;
    for (const c of this.containers || []) {
      if (!c.mark) continue;
      if (c.searched || !(c.mesh?.parent || c.fixed)) { if (c.mark.parent) this.scene.remove(c.mark); c.mark = null; continue; }
      const d = Math.hypot(c.x - p.x, c.z - p.z); c.mark.visible = d < 18 && d > 1.2;
    }
  }
  // somewhere on the ground (or a floor, indoors) near `from`, clear of walls: {x, y, z}
  floorSpot(from, r0, r1, tries = 40) {
    const env = this.env;
    for (let i = 0; i < tries; i++) {
      const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d;
      const base = env.terrain ? env.terrain.heightAt(x, z) : 0, y = env.groundAt(x, z, base + 1.0);
      if (env.near(x, z, 0.6).some(b => x > b.min.x - 0.5 && x < b.max.x + 0.5 && z > b.min.z - 0.5 && z < b.max.z + 0.5 && b.min.y < y + 1.6 && b.max.y > y + 0.05)) continue;
      return { x, y, z };
    }
    return null;
  }
  clearContainers() { for (const c of this.containers || []) { if (c.mesh) this.scene.remove(c.mesh); if (c.mark) this.scene.remove(c.mark); } this.containers = []; }
  // what you're about to go through: a body by whose it was (a name, a faction, a crew), else the box's name
  containerLabel(c) {
    const b = c.body; if (!b) return c.name;
    const who = b.npc?.name || (b.civ ? 'CIVILIAN' : b.gangName || (b.isPlayer ? 'YOUR GEAR' : this.factions?.enemy?.name || 'HOSTILE'));
    return `${who}${b.alive && b.state !== 'dead' && !b.dead ? ' · DOWN' : ' · BODY'}`;
  }
  containerPos(c) { if (c.body) { const p = c.body.pelvis; return _v3c.set(p.x, p.y - 0.3, p.z); } return _v3c.set(c.x, c.y, c.z); }
  nearestContainer() {
    const pl = this.player; if (!pl?.alive || pl.seat || !this.containers?.length) return null;
    const yaw = this.look?.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let best = null, bd = 3.4;   // (twice what it was)
    for (const c of this.containers) {
      const p = this.containerPos(c), dx = p.x - pl.root.x, dz = p.z - pl.root.z, d = Math.hypot(dx, dz);
      if (Math.abs(p.y - pl.rootY) > 2.2 || d > bd) continue;
      if (d > 0.6 && (dx * fx + dz * fz) / d < 0.2) continue;   // (one you're facing)
      bd = d; best = c;
    }
    return best;
  }
  search(c) {
    if (c.cash) { this.career.cash += c.cash; this.msg(`+$${c.cash}`); this.audio.play('magin', 0.4); c.cash = 0; }
    c.searched = true;
    this.inv.show(c);
  }
  // a bag of things dropped at your feet: a container of its own (picked up again the same way)
  dropStack(id, n) {
    const pl = this.player; if (!pl) return;
    let st = this.containers.find(c => c.kind === 'stash' && Math.hypot(c.x - pl.root.x, c.z - pl.root.z) < 1.2);
    if (!st) { const yaw = this.look?.yaw || 0, x = pl.root.x - Math.sin(yaw) * 0.6, z = pl.root.z - Math.cos(yaw) * 0.6; st = this.addContainer('stash', x, this.env.groundAt(x, z, pl.rootY + 1), z, yaw, new Grid(BOX_N)); }
    st.grid.add(id, n);
    this.audio.play('gear', 0.5, pl.root);
  }

  // ---- ammunition
  skidMarks(v, skid, dt) {
    let S = this.skids;
    if (!S) {
      const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: 0x141210, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const m = new THREE.InstancedMesh(geo, mat, SKID_N); m.count = 0; m.frustumCulled = false; m.renderOrder = 1;
      // (bounds as big as the world, as with the blood: computed once with every mark at the origin, the
      // marks were culled from any view that didn't take in the origin)
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m);
      S = this.skids = { m, i: 0 };
    }
    for (const w of v.wheels) {
      const on = skid > 0.2 && w.contact && !w.gone && w.cp;
      if (!on) { w.skidP = null; continue; }
      const p = _sx.copy(w.cp).addScaledVector(w.n, 0.075); p.y += this.env.surfLift?.(p.x, p.z) || 0;   // (over the road: it's draped 4.5 cm above the ground the wheels ride on)
      if (!w.skidP) { w.skidP = p.clone(); continue; }
      const L = p.distanceTo(w.skidP); if (L < 0.25) continue;
      if (L > 3) { w.skidP.copy(p); continue; }
      // (a strip from the last mark to here, as wide as the tyre, lying on the ground under it)
      _sz.subVectors(p, w.skidP).normalize(); _sy.copy(w.n); _ss.crossVectors(_sy, _sz).normalize(); _sy.crossVectors(_sz, _ss);
      _sb.makeBasis(_ss, _sy, _sz); _sq.setFromRotationMatrix(_sb);
      const mid = _sy.copy(p).add(w.skidP).multiplyScalar(0.5);
      _sm.compose(mid, _sq, _ss.set((w.w || 0.2) * (0.7 + 0.3 * skid), 1, L + 0.05));
      S.m.setMatrixAt(S.i, _sm); S.i = (S.i + 1) % SKID_N; S.m.count = Math.max(S.m.count, S.i === 0 ? SKID_N : S.i);
      S.m.instanceMatrix.needsUpdate = true; w.skidP.copy(p);
    }
  }
  ammoOf(key) {
    const w = WEAPONS[key], m = w?.magSize || 0;
    let A = this.ammo[key];
    if (!A) {
      // (under the career's rules the spares are the rounds of its kind in your bag, shared by every
      // gun that takes them)
      const cls = this.rules && this.career ? ammoClass(w) : null;
      if (cls) { const C = this.career; A = this.ammo[key] = { mag: m }; Object.defineProperty(A, 'res', { get: () => C.pool(ammoClass(w) || cls), set: (v) => C.setPool(ammoClass(w) || cls, v), enumerable: true }); }
      else A = this.ammo[key] = { mag: m, res: w?.noReload ? 0 : m * 3 };
    }
    // (a tank, not magazines: anything found goes straight in, up to what it holds)
    if (w?.noReload && A.res > 0) { A.mag = Math.min(m, A.mag + A.res); A.res = 0; }
    return A;
  }
  ammoFor(c) {
    if (c.isPlayer) return this.ammoOf(c.weapon.key);
    if (c.mag == null) c.mag = c.weapon.noReload ? Infinity : c.weapon.magSize || 0;
    if (c.res == null) c.res = Infinity;
    return c;
  }
  startReload(c) {
    const w = c.weapon;
    if (!c.alive || !c.hasGun || !w?.magSize || w.noReload || c.reload) return false;
    // (switched away part way through: it picks up where it left off)
    const M = c.isPlayer && this.rlMem?.[w.key]; if (M) { delete this.rlMem[w.key]; c.reload = M; this.firedEmpty = null; return true; }
    if (c.isPlayer) this.firedEmpty = null;
    const A = this.ammoFor(c);
    if (A.mag >= w.magSize || A.res <= 0) return false;
    const empty = A.mag <= 0 || !!c.boltNeeded;   // (a spent case to clear: the action's worked at the end)
    c.boltNeeded = false;
    c.reload = { t: 0, key: w.key, kind: w.reloadKind, T: w.reloadT + (empty && w.reloadKind === 'mag' ? 0.35 : 0), empty, next: w.cat === 'shotguns' && w.reloadKind !== 'mag' ? 0.4 : 0.32, last: -1 };
    c.burstQ = 0; c.spinHeld = 0;
    return true;
  }
  updateReload(c, dt) {
    const R = c.reload, w = c.weapon;
    if (!c.alive || !c.hasGun || !w || w.key !== R.key) { if (c.isPlayer && c.alive && R.t > 0) (this.rlMem || (this.rlMem = {}))[R.key] = R; c.reload = null; return; }   // (put away mid-reload: remembered, not finished)
    const A = this.ammoFor(c), at = c.root, k = c.isPlayer ? 1 : 0.6;
    R.t += dt;
    if (R.kind === 'mag') {
      if (!R.out && R.t > R.T * 0.18) { R.out = true; this.audio.play('magout', k, at); }
      if (!R.in && R.t > R.T * 0.62) { R.in = true; this.audio.play('magin', k, at); if (c.isPlayer && this.vmKick) this.vmKick.vu += 0.8; }
      if (R.empty && !R.rack && R.t > R.T * 0.86) { R.rack = true; this.audio.play(w.bolt ? 'bolt' : 'rack', k, at); if (c.isPlayer && this.vmKick) this.vmKick.vb += 1.2; }
      if (R.t >= R.T) { const n = Math.min(w.magSize - A.mag, A.res); A.mag += n; A.res -= n; c.reload = null; }
    } else {
      // a shotgun: its recorded load sounds start ahead, so the shell seats (0.38 s into the first one,
      // 0.68 s into the others) just as the round counts
      const tube = w.cat === 'shotguns', n = R.n || 0;
      if (tube && A.mag < w.magSize && A.res > 0 && R.sndN !== n && R.t >= R.next - (n ? 0.68 : 0.38)) { R.sndN = n; this.audio.play(n ? 'shellnext' : 'shellfirst', k, at); }
      if (R.t < R.next) return;
      // one round at a time; then, if it went in empty, work the action
      if (A.mag < w.magSize && A.res > 0) { A.mag++; A.res--; R.n = n + 1; R.last = R.t; R.next += w.singleT; if (!tube) this.audio.play('shell', k, at); if (c.isPlayer && this.vmKick) this.vmKick.vu += 0.5; }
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
      this.containers = this.containers.filter(k => k.body !== old);
      this.characters.splice(this.characters.indexOf(old), 1);
      this.brains = this.brains.filter(b => b.c !== old);
    }
  }

  // ---- experimental mode
  // the weapon picked off the wheel: into your hands (in the slot you're on, if all nine are full), and
  // all the rounds you could want
  expGive(key) {
    const pl = this.player; if (!pl || !pl.alive || !WEAPONS[key]) return;
    let i = this.inventory.indexOf(key);
    if (i < 0) { if (this.inventory.length < 9) { this.inventory.push(key); i = this.inventory.length - 1; } else { i = Math.max(0, this.weaponIdx); this.inventory[i] = key; this.weaponIdx = -1; } }
    const A = this.ammoOf(key), w = WEAPONS[key]; A.mag = w.magSize || 0; if (!w.noReload) A.res = (w.magSize || 0) * 30;
    if (i === this.weaponIdx) this.weaponIdx = -1;
    this.switchWeapon(i);
    this.msg(w.name);
  }
  // someone where the crosshair is: on the floor (or the deck) it points at, stood back off any wall
  expSpawn(dummy) {
    const pl = this.player, eye = this.fpEye || pl.root, L = this.look;
    const d = _v2.set(-Math.sin(L.aimYaw) * Math.cos(L.aimPitch), Math.sin(L.aimPitch), -Math.cos(L.aimYaw) * Math.cos(L.aimPitch));
    const h = this.env.raycast(eye, d, 40);
    let t = h ? h.t : 40;
    const flat = Math.hypot(d.x, d.z) || 1;
    if (h && h.kind !== 'floor' && Math.abs(h.normal.y) < 0.5) t = Math.max(0.5, t - 0.6 / flat);   // (a wall: a step back from it)
    let x = eye.x + d.x * t, z = eye.z + d.z * t;
    const env = this.env, m = 0.8;
    x = Math.max(-env.hx + m, Math.min(env.hx - m, x)); z = Math.max(-env.hz + m, Math.min(env.hz - m, z));
    if (Math.hypot(x - pl.root.x, z - pl.root.z) < 1.2) { x = pl.root.x + d.x / flat * 1.5; z = pl.root.z + d.z / flat * 1.5; }
    const top = h && h.normal.y > 0.5 ? eye.y + d.y * t + 0.3 : 4;
    let y = env.groundAt(x, z, top);
    // inside something? walk it back toward you till it's clear
    for (let k = 0; k < 20 && env.insideBox(x, y + 1, z); k++) { x -= d.x / flat * 0.3; z -= d.z / flat * 0.3; y = env.groundAt(x, z, top); }
    this.spawnArena('drone', null, { x, y, z });
    const c = this.characters.at(-1);
    if (dummy) { this.brains = this.brains.filter(b => b.c !== c); c.dummy = true; }
  }
  // clear away everyone but you, and the blood
  expClear() {
    for (const c of this.characters) if (!c.isPlayer) c.dispose();
    this.characters = this.characters.filter(c => c.isPlayer); this.brains = [];
    this.blood.reset();
    this.audio.hushVoices?.();
    this.msg('CLEARED');
  }

  threats() {
    let n = 0;
    for (const c of this.characters) {
      if (c.isPlayer || c.civ || !c.alive || !c.conscious) continue;
      const canGetUp = !c.legOut[0] && !c.legOut[1] && c.blood > 0.7 * c.bloodMax && !c.severed.size;
      if (c.standing || c.state === 'falling' || (c.state === 'down' && (c.downPlan === 'shoot' && c.hasGun || canGetUp))) n++;
    }
    return n + this.spawnQueue.length;
  }

  // ------------------------------------------------------------ knocked-off hats & glasses
  // ---- spent cases: thrown out of the port to the right, tumbling, bouncing off the floor and walls,
  // each knock heard from where it happens and sounding like what it hit
  ejectCasing(c, w, muzzle, dir, throwK = 1) {
    if (!w.magSize || w.melee || /revolver|webley|taser/.test(w.key || '') || ['explosives', 'special'].includes(w.cat)) return;
    if (!c.isPlayer && c.root.distanceTo(this.player.root) > 30) return;   // (too far off to matter)
    const shell = w.cat === 'shotguns', rifle = ['ars', 'aks', 'rifles', 'semi', 'bolt', 'heavy'].includes(w.cat);
    const C = this.casingKit || (this.casingKit = {
      brass: new THREE.MeshStandardMaterial({ color: 0xb8913f, roughness: 0.35, metalness: 0.85 }),
      hull: new THREE.MeshStandardMaterial({ color: 0x9b2018, roughness: 0.55 }),
      pistol: new THREE.CylinderGeometry(0.006, 0.006, 0.026, 6), rifle: new THREE.CylinderGeometry(0.0065, 0.0072, 0.058, 6),   // (a touch bigger than life, to read on the ground)
      shell: new THREE.CylinderGeometry(0.012, 0.012, 0.082, 8) });
    const len = (w.mesh?.[2] || 0.4);
    dir = dir.clone(); const right = new THREE.Vector3().crossVectors(dir, _ff.set(0, 1, 0)).normalize();   // (copies: a bolt's case flies later)
    const port = muzzle.clone().addScaledVector(dir, -len * 0.55).addScaledVector(right, 0.02).add(new THREE.Vector3(0, 0.03, 0));
    const delay = w.bolt ? 0.34 : (shell && !w.auto ? 0.3 : 0);   // (a bolt or a pump throws it out as it's worked)
    const go = () => {
      const m = new THREE.Mesh(shell ? C.shell : rifle ? C.rifle : C.pistol, shell ? C.hull : C.brass);
      m.position.copy(port); m.quaternion.setFromUnitVectors(_ff.set(0, 1, 0), right);
      this.scene.add(m);
      const v = right.clone().multiplyScalar((1.6 + Math.random() * 1.4) * throwK).addScaledVector(dir, -0.3 - Math.random() * 0.5);
      v.y += (1.2 + Math.random() * 1.2) * throwK; if (c.rootVel) v.add(c.rootVel);
      const list = this.casings || (this.casings = []);
      list.push({ m, v, w: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(40), r: shell ? 0.013 : 0.0068, hull: shell, rest: 0, hits: 0, life: 0 });
      if (list.length > 220) this.scene.remove(list.shift().m);
    };
    if (delay) setTimeout(() => { if (this.running) go(); }, delay * 1000); else go();
  }
  // what blood lands on here: 'cloth' (carpet, sand, grass, earth, snow) or 'hard' (concrete, tile,
  // stone, and the wood of crates and platforms)
  bloodGround(p) {
    const env = this.env; if (!p || !env) return 'hard';
    if (env.groundAt && env.groundAt(p.x, p.z, (p.y ?? 0) + 0.3) > env.floorAt(p.x, p.z) + 0.05) return 'hard';   // (on a crate)
    const g = SURFACE[env.theme] || 'concrete';
    return g === 'concrete' || g === 'wood' ? 'hard' : 'cloth';
  }
  // blood you can hear (all recorded, each on the ground it lands on):
  //  - drops landing: a patter of drips, as heavy as the rain of them
  //  - heavy or fast ones, and any on a wall: a splash
  //  - pools spreading: a stretch of wet movement from the one growing fastest nearby
  //  - bodies bleeding hard, the nearest few: a sustained spurt while an artery jets a stream, or a
  //    pour from a stump or a body just emptying out, as loud as it's going
  updateBloodSounds(dt) {
    const A = this.audio, B = this.blood; if (!A.ctx || !B) return;
    const L = B.landed, Wh = B.wallHit, E = A.ear;
    const yAt = (x, z) => this.env.groundAt ? this.env.groundAt(x, z, 50) : 0;
    this.dripT = (this.dripT || 0) - dt; this.splashT = (this.splashT || 0) - dt; this.poolT = (this.poolT || 0) - dt;
    if (L?.big && this.splashT <= 0) {
      const p = { x: L.bx, y: yAt(L.bx, L.bz), z: L.bz };
      A.play('splash', Math.min(1, 0.4 + L.big * 0.08), p, this.bloodGround(p));
      this.splashT = 0.35 + Math.random() * 0.3; L.big = 0;
    }
    if (Wh?.n && this.splashT <= 0) {
      A.play('splash', Math.min(0.8, 0.3 + Wh.n * 0.06), { x: Wh.x, y: Wh.y, z: Wh.z }, 'hard');
      this.splashT = 0.35 + Math.random() * 0.3; Wh.n = 0;
    }
    if (L?.n && this.dripT <= 0) {
      const p = { x: L.x, y: yAt(L.x, L.z), z: L.z };
      A.play('drip', Math.min(1, 0.25 + L.n * 0.04 + L.size * 8), p, this.bloodGround(p));
      this.dripT = 0.09 + Math.random() * 0.16; L.n = 0; L.size = 0;
    }
    if (this.poolT <= 0 && B.pools?.length) {
      let best = null, bs = 0;
      for (const P of B.pools) {
        const g = P.grow || 0; P.grow = 0;
        if (!g) continue;
        const d = E ? Math.hypot(P.x - E.x, P.z - E.z) : 0, sc = g / (1 + d * 0.15);
        if (sc > bs) { bs = sc; best = [P, g]; }
      }
      if (best) {
        const [P, g] = best, p = { x: P.x, y: yAt(P.x, P.z), z: P.z };
        A.play('pool', Math.min(1, 0.35 + g / POOL_LOUD), p, this.bloodGround(p));
      }
      this.poolT = 0.7 + Math.random() * 0.9;
    }
    if (E) {
      const near = [];
      for (const c of this.characters) {
        if (c.removed || !c.totalBleedRate || (c.isPlayer ? c.alive : !c.alive && (c.deadT || 0) > 5)) continue;   // (a corpse's loops stop 5 s after death; yours only sound once you're dead)
        const r = c.totalBleedRate(), jet = c.jetSnd || 0;
        const stump = c.wounds.some(w => w.stump && !w.chunk && w.rate > 0.002);
        const kind = jet > 0.15 ? 'spurt' : stump || r > BLEED_BAD ? 'pour' : null;
        if (!kind) continue;
        const p = c.pelvis || c.root, d = Math.hypot(p.x - E.x, p.z - E.z);
        if (d < 25) near.push([d, c, p, kind, kind === 'spurt' ? jet : Math.min(1, r / BLEED_LOUD)]);
      }
      near.sort((a, b) => a[0] - b[0]);
      for (const [, c, p, kind, amt] of near.slice(0, 4)) A.bleed(c, p, amt, kind, this.bloodGround(p));
    }
    A.bleedTick(); A.moveTick?.();
  }
  // what a body's standing on, for its footsteps: the map's ground, or the wood of a crate or platform
  surfaceUnder(c) {
    if (c.swim) return 'swim';
    if (c.wade > 0.04) return 'water';
    const env = this.env, x = c.root.x, z = c.root.z;
    const g = env.groundAt ? env.groundAt(x, z, (c.rootY ?? c.root.y) + 0.3) : 0;
    if (g > env.floorAt(x, z) + 0.05) return env.open ? 'concrete' : 'wood';
    return SURFACE[env.theme] || 'concrete';
  }
  // what the floor here is made of, for the sound of a case landing on it
  floorKind(onTop) {
    const th = this.env?.theme;
    if (onTop) return 'wood';                                          // (crates and platforms)
    if (th === 'backrooms' || th === 'desert' || th === 'forest' || th === 'jungle') return 'soft';   // carpet, sand, earth
    return 'hard';                                                       // concrete, tile, asphalt
  }
  updateCasings(dt) {
    const env = this.env, L = this.casings; if (!L?.length) return;
    const q = new THREE.Quaternion(), ax = new THREE.Vector3();
    // (they lie where they fell for half a minute, then shrink away)
    const lv = this._cl || (this._cl = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()]);
    for (const k of L) {
      k.life += dt;
      // (lying on a vehicle: it goes where the vehicle goes)
      if (k.veh) {
        const V = k.veh;
        if (V.dead || !this.vehicles.includes(V) || V.upright() < 0.4) { k.veh = null; k.rest = 0; k.v.copy(V.vel); }
        else { k.m.position.copy(k.lp).applyQuaternion(V.mesh.quaternion).add(V.mesh.position); k.m.quaternion.copy(V.mesh.quaternion).multiply(k.lq); }
      }
      if (k.life > 29.5) { k.m.scale.setScalar(Math.max(0.01, (30 - k.life) * 2)); if (k.life > 30) { this.scene.remove(k.m); k.gone = true; } continue; }
      if (k.rest > 0.5) continue;
      k.v.y -= 9.81 * dt;
      const p = k.m.position, px = p.x, py = p.y, pz = p.z;
      p.addScaledVector(k.v, dt);
      const sp = k.w.length();
      if (sp > 1e-3) { q.setFromAxisAngle(ax.copy(k.w).multiplyScalar(1 / sp), sp * dt); k.m.quaternion.premultiply(q); }
      // walls (the arena's edge, or the side of a block): a hard little tick, and back off it
      let wall = false;
      const lx = env.hx - k.r, lz = env.hz - k.r;
      if (Math.abs(p.x) > lx) { p.x = Math.sign(p.x) * lx; k.v.x *= -0.35; wall = true; }
      if (Math.abs(p.z) > lz) { p.z = Math.sign(p.z) * lz; k.v.z *= -0.35; wall = true; }
      if (env.insideBox(p.x, p.y, p.z) && !env.insideBox(p.x, p.y + 0.06, p.z)) { /* landed on a top: the ground test below takes it */ }
      else if (env.insideBox(p.x, p.y, p.z)) { p.x = px; p.z = pz; k.v.x *= -0.35; k.v.z *= -0.35; wall = true; }
      if (wall && !k.hull && k.hits < 3 && Math.hypot(k.v.x, k.v.z) > 0.4) { k.hits++; this.audio.casing(p, 'wall', Math.hypot(k.v.x, k.v.z)); }
      // a vehicle's panels: off them with a hollow bonk, or come to rest on them (and ride along)
      let onVeh = false;
      for (const V of this.vehicles) {
        if (Math.abs(V.pos.x - p.x) > V.radius || Math.abs(V.pos.z - p.z) > V.radius || Math.abs(V.pos.y - p.y) > V.radius) continue;
        const l = V.toLocal(p, lv[0]), nL = lv[1], pen = V.solidAt(l, k.r, nL, V.toLocal(_ff.set(px, py, pz), lv[2]).y);
        if (pen == null) continue;
        l.addScaledVector(nL, pen); V.toWorld(l, p);
        const nW = nL.applyQuaternion(V.q), pv = V.pointVel(p, lv[2]);
        const rel = k.v.sub(pv), vn = rel.dot(nW);
        if (vn < 0) {
          if (-vn > 0.6 && k.hits < (k.hull ? 2 : 4)) { k.hits++; this.audio.casing(p, 'car', -vn, k.hull); }
          rel.addScaledVector(nW, -(1 + 0.32) * vn);
          const tn = rel.dot(nW); rel.addScaledVector(nW, -tn).multiplyScalar(0.6).addScaledVector(nW, tn);
          k.w.multiplyScalar(0.6);
        }
        k.v.copy(rel).add(pv);
        if (nW.y > 0.7 && rel.lengthSq() < 0.25) {
          // settled: on its side, fixed to the vehicle from here
          const a = lv[2].set(0, 1, 0).applyQuaternion(k.m.quaternion); a.addScaledVector(nW, -a.dot(nW));
          if (a.lengthSq() > 1e-4) k.m.quaternion.setFromUnitVectors(_ff.set(0, 1, 0), a.normalize());
          k.veh = V; k.lp = V.toLocal(p, new THREE.Vector3()); k.lq = lv[3].copy(V.mesh.quaternion).invert().multiply(k.m.quaternion).clone(); k.rest = 1;
        }
        onVeh = true; break;
      }
      if (onVeh) continue;
      // the floor (or a box top): bounce, losing most of it each time, and a knock each time
      const g = env.groundAt(p.x, p.z, p.y + 0.08) + k.r;
      if (p.y < g) {
        p.y = g;
        const vy = -k.v.y;
        if (vy > 0.6 && k.hits < (k.hull ? 1 : 4)) { k.hits++; this.audio.casing(p, this.floorKind(g - k.r > env.floorAt(p.x, p.z) + 0.05), vy, k.hull); }
        k.v.y = vy > 0.35 ? vy * 0.3 : 0;
        k.v.x *= 0.6; k.v.z *= 0.6; k.w.multiplyScalar(0.55);
        if (k.v.lengthSq() < 0.03) {
          // lie on its side
          const a = ax.set(0, 1, 0).applyQuaternion(k.m.quaternion);
          a.y = 0; if (a.lengthSq() > 1e-4) k.m.quaternion.slerp(q.setFromUnitVectors(_ff.set(0, 1, 0), a.normalize()), Math.min(1, dt * 10));
          k.w.multiplyScalar(0.7); k.rest += dt;
        }
      }
      if (k.life > 20) k.rest = 1;   // (stop moving: a case still rolling by now never will settle)
    }
    if (L.some(k => k.gone)) this.casings = L.filter(k => !k.gone);
  }
  // o: bounce (of what's left of the speed coming down), fric (what's kept along the ground per hit)
  addLoose(obj, v, r, o = {}) {
    this.loose.push({ obj, v, w: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(rand(6, 16)), r, rest: 0, b: o.bounce ?? 0.3, f: o.fric ?? 0.75, land: o.land });
    if (this.loose.length > 240) this.scene.remove(this.loose.shift().obj);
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
      const fl = (env.groundAt ? env.groundAt(p.x, p.z, p.y + 0.3) : env.floorAt(p.x, p.z)) + l.r;
      if (p.y < fl) {
        p.y = fl;
        if (l.land && l.v.y < -0.8) l.land(p);
        if (l.v.y < 0) l.v.y *= -l.b;
        l.v.x *= l.f; l.v.z *= l.f; l.w.multiplyScalar(l.b > 0.1 ? 0.6 : 0.2);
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
      // into the side (or underside) of a box: out the nearest face, bounced off it, spin knocked out
      // (it used to turn round in place, and sat there spinning, half in the wall, for ever)
      for (const b of env.near ? env.near(p.x, p.z, l.r) : []) {
        const r = l.r;
        if (p.x <= b.min.x - r || p.x >= b.max.x + r || p.y <= b.min.y - r || p.y >= b.max.y + r || p.z <= b.min.z - r || p.z >= b.max.z + r) continue;
        const d = [p.x - (b.min.x - r), (b.max.x + r) - p.x, p.y - (b.min.y - r), (b.max.y + r) - p.y, p.z - (b.min.z - r), (b.max.z + r) - p.z];
        let mi = 0; for (let i = 1; i < 6; i++) if (d[i] < d[mi]) mi = i;
        const ax = mi >> 1, sg = mi & 1 ? 1 : -1, key = ax === 0 ? 'x' : ax === 1 ? 'y' : 'z';
        p[key] += sg * d[mi];
        if (l.v[key] * sg < 0) l.v[key] *= -l.b;
        const t1 = ax === 0 ? 'y' : 'x', t2 = ax === 2 ? 'y' : 'z';
        l.v[t1] *= l.f; l.v[t2] *= l.f; l.w.multiplyScalar(0.5);
        if (ax === 1 && sg > 0 && l.v.lengthSq() < 0.05) l.rest += dt;   // (come to rest on top)
      }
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
    const wpn = wpnOverride || WEAPONS[this.env.open ? scroungeLoadout(kind) : enemyLoadout(kind, this.wave, this.env.theme, this.factions?.enemy)];
    const c = new Character(this, kind, p.x, p.z, Math.atan2(pl.root.x - p.x, pl.root.z - p.z), wpn);
    if (p.y > 0 || this.env.terrain) c.teleport(p.x, p.y, p.z);
    c.speed = 2.3;
    c.physCapable = true; c.physical = false;   // animated walking; physics (balance.js) the moment they're hit or shoved (see Character.disturb)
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
        if (c.isPlayer) { this.audio.play('dry', 1, c.root); if (A.res <= 0) this.msg(w.noReload ? 'OUT OF FUEL' : 'OUT OF AMMO'); }
        c.cooldown = 0.25;
        this.startReload(c);
        return;
      }
      A.mag--; if (c.isPlayer && A.mag <= 0) this.firedEmpty = w.key;   // (shot dry: that, and only that, reloads it by itself)
      if (c.isPlayer && this.career?.cond && !w.melee) this.career.cond[w.key] = Math.max(0, (this.career.cond[w.key] ?? 1) - (w.cat === 'heavy' ? 0.00025 : 0.0005));
      // the Garand's last round throws the empty clip out: that ping
      if (w.key === 'garand' && A.mag === 0) this.audio.play('ping', c.isPlayer ? 1 : 0.7, c.root);
    }
    this.onCombat();
    // (posted guards hear it: see ArenaBrain. Suppressed, only close by, and it takes a few)
    if (c.isPlayer && w.suppressed) { const q = this.quietShots || (this.quietShots = []), now = performance.now(); q.push({ x: c.root.x, z: c.root.z, t: now, r: w.modCan?.L > 0.15 ? 30 : 22 }); while (q.length && now - q[0].t > 1500) q.shift(); }
    else if (c.isPlayer && !w.silent) this.shotAt = { x: c.root.x, z: c.root.z, t: performance.now() };
    c.cooldown = w.cd * (c.isPlayer ? 1 : (w.auto ? 1.25 : 1.6));
    // a bolt action: worked by itself a moment after the shot, or (manual bolt) by your next click
    if (w.bolt) { if (c.isPlayer && this.view.manualBolt) { c.boltNeeded = true; c.cooldown = 0.3; } else c.boltT = 0.32; }
    const pos = _v.set(0, 0, 0), dir = _dir.set(0, 0, 1);
    c.muzzle(pos, dir);
    if (c.isPlayer && w.kind !== 'flame') this.audio.duck(0.95, 0.1, 0.5);   // (your shot: everything else all but drops out under it, and swells back)
    if (w.kind !== 'flame') this.ejectCasing(c, w, pos, dir);
    const arena = true;
    if (c.isPlayer && this.fpAimDir) {
      // first person: the round goes from the muzzle to where the crosshair says, however the view
      // model is kicking about
      const want = _v2.subVectors(c.aimPoint, pos);
      if (want.lengthSq() > 0.25) dir.copy(want.normalize()); else dir.copy(this.fpAimDir);
      // looking through an optic, it goes where the sight's pointing: the dot or the reticle, wherever
      // the gun's drifted to (not the middle of the screen)
      // (and so do iron sights on a long gun: it's swinging loose, and the sights are what you aim with)
      if (c.weapon && !c.weapon.melee && this.ads > 0.5 && c.fpAim) {
        // (from the muzzle to whatever the sight line lands on: the sights sit a few cm over the bore)
        const S = c.fpSight || c.fpAim;
        let t = 300; const eh = this.env.raycast(this.fpEye, S, t); if (eh) t = eh.t;
        for (const o of this.characters) { if (o === c) continue; const h = o.raycast(this.fpEye, S, t); if (h && h.t < t) t = h.t; }
        const tgt = _v2.copy(this.fpEye).addScaledVector(S, Math.max(2, t)).sub(pos);
        if (tgt.lengthSq() > 1) dir.copy(tgt.normalize()); else dir.copy(S);
      }   // (a handgun too: it swings the same way)
    }
    dir.normalize();
    // (your muzzle's past a wall you're right up against: the round starts this side of it)
    if (c.isPlayer && this.fp && this.fpEye) {
      const toM = _v2.subVectors(pos, this.fpEye), L = toM.length();
      if (L > 1e-3) { toM.multiplyScalar(1 / L); const bh = this.env.raycast(this.fpEye, toM, L); if (bh) pos.copy(this.fpEye).addScaledVector(toM, Math.max(0, bh.t - 0.04)); }
    }
    let k = 1.8;
    const steady = 1 - 0.45 * (c.focus || 0);
    switch (w.kind) {
      case 'bullet':
        this.gunfire.fire(c, pos.clone(), dir.clone(), w);
        if (w.roundBurst && !c.inBurst) { c.burstQ = w.roundBurst - 1; c.burstT = w.burstGap; }
        k = w.pellets > 1 ? 3.5 : w.auto ? (w.weight > 1.5 ? 0.8 : 1.2) : w.dmg > 45 ? 3 : 1.8;
        break;
      case 'beam':
        this.audio.play('rail', 1, c.isPlayer ? null : pos); this.fx.rail(c, pos.clone(), dir.clone(), w); this.gunfire.flash(pos, dir, 1.6, 0x60d8ff); k = 4; break;
      case 'rocket':
        this.audio.play('rocket', 1, c.isPlayer ? null : pos); this.fx.fireRocket(c, pos.clone(), dir.clone()); k = 2.5;
        // back-blast out of the tube
        this.fx.smokeAt(_v2.copy(pos).addScaledVector(dir, -1.1), _v2.clone().set(-dir.x * 3, 0.3, 0), 1.2, 0.5, 0.4);
        break;
      case 'grenade': this.audio.play('gl', 1, c.isPlayer ? null : pos); this.fx.fireGrenade(c, pos.clone(), dir.clone()); k = 2.2; break;
      case 'flame':
        if (c.isPlayer) this.flameT = 0.1; else if (Math.random() < 0.35) this.audio.play('flame', 0.4, pos);   // (yours roars on while the trigger's held: see flameLoop)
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
      if (this.bipod > 0) k *= 1 - 0.72 * this.bipod;   // (rested on a bipod, the ledge takes most of it)
      const kick = 0.011 * k * (0.6 + 0.4 * Math.random());
      if (this.edgeAim) this.fpKick = Math.min(0.35, (this.fpKick || 0) + kick); else this.look.aimPitch += kick;
      this.look.aimYaw += (Math.random() - 0.5) * 0.008 * k;
      { const kc = k * (1 - 0.6 * (this.bipod || 0)); this.camPunchV.y += 1.3 * kc; this.camPunchV.x += (Math.random() - 0.5) * 0.8 * kc; }
      // the view model takes it hard: slammed back into the shoulder, muzzle flipping up, a twist
      // to one side; a stiff spring snaps it back
      const kk = Math.min(1.8, k / 2.2) * (1 - (this.adsK?.kick ?? 0.2) * this.ads), V = this.vmKick || (this.vmKick = { b: 0, u: 0, p: 0, s: 0, vb: 0, vu: 0, vp: 0, vs: 0 });
      // long guns are fought down, from the hip or on the sights: driven straight back into the
      // shoulder, held level, shaking side to side; a pistol's muzzle rides up instead
      const lg = w.twoHanded ? 1 : 0;
      V.vb += 2.6 * kk * (1 + 0.9 * lg); V.vu += kk * (0.7 - 1.1 * lg);
      V.vp += 11 * kk * (0.8 + 0.4 * Math.random()) * (1 - 0.8 * lg) + (Math.random() - 0.5) * 4 * kk * lg;
      V.vs += (Math.random() - 0.5) * 5 * kk * (1 + 0.6 * lg);
      // the camera punch (a sharp snap, not a spring): mostly up, a random flick sideways
      const pu = this.fpPunch || (this.fpPunch = { p: 0, y: 0 }), pk = k * (1 - (this.adsK?.kick ?? 0.2) * 1.4 * this.ads);
      pu.p = Math.min(0.17, pu.p + 0.014 * pk * (0.5 + 0.5 * Math.random()));
      pu.y = clampN(pu.y + (Math.random() - 0.5) * 0.013 * pk, -0.09, 0.09);
      this.fpFiring = 1;
      // and sustained fire blooms the spread (the dynamic crosshair opens with it)
      this.fpHeat = Math.min(0.09, (this.fpHeat || 0) + 0.25 * (w.spread || 0) + 0.006 * kk);
      c.particles[P.RHA].addVel(-dir.x * k * 0.35, 0.5 * k, kz * k * 0.35);
      this.shake = Math.min(0.85, this.shake + w.shake * 1.05 * steady);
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
    if (this.swap) this.updateSwap(dt);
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

  // weapons lying about glow a faint red. One you already carry shows as a box of its rounds instead,
  // and walking over it takes them
  updatePickups(dt) {
    const pl = this.player;
    if (!this.glowTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,60,40,0.9)'); gr.addColorStop(0.35, 'rgba(255,30,20,0.35)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      this.glowTex = new THREE.CanvasTexture(cv);
    }
    this.glowT = (this.glowT || 0) + dt;
    for (let i = this.props.length - 1; i >= 0; i--) {
      const pr = this.props[i];
      if (pr.stuck || pr.weapon?.invisible) continue;
      const key = pickupKey(pr.weapon), w = WEAPONS[key];
      const ammo = !!(w?.magSize && this.inventory.includes(key) && pl?.alive);
      if (!pr.glow) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true }));
        sp.position.set(0, 0, pr.len / 2); pr.mesh.add(sp); pr.glow = sp;
      }
      // swap what it looks like when it turns into (or out of) an ammo pickup
      if (ammo !== !!pr.isAmmo) {
        pr.isAmmo = ammo;
        for (const c of pr.mesh.children) if (c !== pr.glow && c !== pr.ammoBox) c.visible = !ammo;
        if (ammo && !pr.ammoBox) {
          const box = new THREE.Group(), olive = new THREE.MeshStandardMaterial({ color: 0x4a5230, roughness: 0.8 });
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.17), olive); b.castShadow = true; box.add(b);
          const band = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.02, 0.172), new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.6 })); band.position.y = 0.02; box.add(band);
          const lid = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2d22 })); lid.position.y = 0.051; box.add(lid);
          box.position.set(0, 0, pr.len / 2); pr.mesh.add(box); pr.ammoBox = box;
        }
        if (pr.ammoBox) pr.ammoBox.visible = ammo;
      }
      const s = (ammo ? 0.32 : Math.max(0.35, pr.len * 0.9)) * (1 + 0.08 * Math.sin(this.glowT * 3 + i));
      pr.glow.scale.set(s, s, 1);
      pr.glow.material.opacity = 0.32 + 0.1 * Math.sin(this.glowT * 3 + i);
      // walk over it and the rounds are yours
      if (ammo && pl.state === 'active') {
        const mx = (pr.a.p.x + pr.b.p.x) / 2, mz = (pr.a.p.z + pr.b.p.z) / 2, my = Math.min(pr.a.p.y, pr.b.p.y);
        if (Math.hypot(mx - pl.root.x, mz - pl.root.z) < 0.9 && my - pl.rootY < 1.4 && my - pl.rootY > -0.6) this.takeAmmo(pr);
      }
    }
  }
  takeAmmo(pr) {
    const key = pickupKey(pr.weapon), w = WEAPONS[key];
    const rounds = pr.rounds ?? (pr.float ? w.magSize * 3 : w.magSize);
    pr.release?.();
    this.props.splice(this.props.indexOf(pr), 1);
    this.scene.remove(pr.mesh);
    if (rounds > 0) { this.ammoOf(key).res += rounds; this.msg(w.noReload ? `${w.name} FUEL TOPPED UP` : `+${rounds} ${w.name} ROUNDS`); }
    this.audio.play('magin', 0.6, this.player.root);
    this.updateWeaponHud();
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
        if (pr.isAmmo) continue;   // (walk over those)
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
    if (this.env.open) return false;   // (open world: guns come off bodies and out of cases, not off the ground)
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
      this.msg(w.noReload ? `${w.name} FUEL TOPPED UP` : `+${rounds} ${w.name} ROUNDS`);
      this.updateWeaponHud();
      return true;
    }
    // no room for another of its kind: it takes the place of the one in your hands (or the first of
    // that kind), which goes down where this one was
    const out = this.slotVictim(key);
    if (out) {
      const A0 = this.ammo[out], j = this.inventory.indexOf(out);
      this.spawnWeaponProp(out, A0 ? A0.mag : 0, { x: (best.a.p.x + best.b.p.x) / 2, z: (best.a.p.z + best.b.p.z) / 2 });
      this.inventory[j] = key; delete this.ammo[out]; i = j;
      if (this.weaponIdx === j) this.weaponIdx = -2;
      this.msg(`SWAPPED ${WEAPONS[out].name} FOR ${w.name}`);
    } else this.msg(`PICKED UP ${w.name}`);
    if (i < 0) { this.inventory.push(key); i = this.inventory.length - 1; }
    if (w.magSize) { delete this.ammo[key]; const A = this.ammoOf(key); A.mag = Math.min(rounds, w.magSize); if (rounds > w.magSize) A.res += rounds - w.magSize; if (w.noReload) A.mag = w.magSize; }
    this.sortInventory(); i = this.inventory.indexOf(key);
    this.weaponIdx = -2; // force the switch
    this.switchWeapon(i);
    return true;
  }


  onHit(shooter, victim, hit, res) {
    if (victim.isPlayer) { this.hurt = Math.min(1, this.hurt + 0.5); this.shake = Math.max(this.shake, 0.2); }
    if (shooter.isPlayer && hit.bone.region === 'head' && res.killed) { this.stats.headshots++; this.msg('HEADSHOT'); }
  }
  onSever(c, name) {
    if (!c.isPlayer) { this.stats.severed++; this.msg(name === 'neck' || name === 'head' ? 'DECAPITATED' : 'DISMEMBERED'); }
    if (!this.blood?.hushed(c)) this.audio.play('splash', 1, c.isPlayer ? null : c.pelvis, this.bloodGround(c.pelvis));   // (the living player's body makes no blood sounds)
  }
  onDeath(c, cause) {
    if (c.isPlayer) {
      this.over = true; this.overTime = 0; this.deathCut = false; this.deathSlam = false;
      // your last moments: a groan, the ringing rising, the picture coming apart, then black
      this.audio.play('groan', 1);
      this.audio.deathStart(DEATH_T);
      $('cause').textContent = { fall: 'FELL TO YOUR DEATH', head: 'HEADSHOT', burned: 'BURNED ALIVE', blast: 'BLOWN APART', decapitated: 'DECAPITATED' }[cause] || 'YOU DIED';
      // the career: everything carried lost, a bill, the work drying up (settled now: quitting doesn't dodge it)
      this.deathNote = this.env?.open && this.career && !this.career.temp && this.hub ? this.hub.died() : null;
      return;
    }
    this.stats.kills++;
    // a body to go through (the career's rules): a few things in the pockets, spares for their gun
    this.bodyContainer(c);
    // now and then they leave a medkit behind (wave mode)
    if (Math.random() < MEDKIT_DROP) this.addMedkit(c.root.x, this.env.groundAt(c.root.x, c.root.z, c.rootY + 0.5), rand(-0.3, 0.3));
    if (cause === 'blood loss') this.msg('BLED OUT');
    if (cause === 'burned') this.msg('BURNED ALIVE');
    if (cause === 'blast') this.msg('BLOWN APART');
  }
  // someone down to be gone through: dead, or down for good and groaning (searched alive, too)
  bodyContainer(c) {
    if (!this.rules || !this.containers || c.isPlayer || c.civ) return null;
    let k = this.containers.find(q => q.body === c); if (k) { if (!c.alive) k.name = 'BODY'; return k; }
    const cls = ammoClass(c.weapon), L = rollLoot('body', cls && !c.weapon?.noReload ? [[AMMO_ITEM[cls], 0.25]] : []);
    const gk = c.weapon && c.weapon !== WEAPONS.fists && pickupKey(c.weapon), gi = gk && gunItem(gk); if (gi && ITEMS[gi]) { L.grid.add(gi, 1); const gc = L.grid.cells.find(c => c?.id === gi); if (gc) { gc.c = 0.35 + Math.random() * 0.5; const A = this.ammo?.[c.id] ?? null; gc.a = c.weapon.magSize ? Math.max(0, Math.round((c.mag ?? c.weapon.magSize * Math.random()))) : 0; void A; } }
    k = this.addContainer('body', 0, 0, 0, 0, L.grid, L.cash); k.body = c; k.name = c.alive ? 'WOUNDED' : 'BODY';
    return k;
  }
  onDownForGood(c) { if (this.env?.open) this.bodyContainer(c); }
  onFallDamage(c, excess) {
    if (c.isPlayer) { this.hurt = Math.min(1, this.hurt + 0.3 + excess * 0.15); this.shake = Math.max(this.shake, 0.3 + excess * 0.1); this.msg(excess > 2.2 ? 'HARD LANDING' : 'FALL DAMAGE'); }
    this.audio.play('impact', 1, c.pelvis);
  }
  onFall(c, why) { if (!c.isPlayer && why === 'kick') this.msg('KICKED DOWN'); }

  toggleView(key) {
    this.view[key] = !this.view[key];
    localStorage.setItem('bleedout.view', JSON.stringify(this.view));
    this.renderView();
    if (this.running) this.msg(`${{ reticle: 'CROSSHAIR', shake: 'SCREEN SHAKE', mblur: 'MOTION BLUR', carcam: 'BODYCAM IN 3RD-PERSON DRIVING', nocam: 'BODYCAM FILTER' }[key]} ${(key === 'nocam' ? !this.view[key] : this.view[key]) ? 'ON' : 'OFF'}`);
  }
  renderView() {
    $('viewreticle').textContent = `CURSOR DOT: ${this.view.reticle ? 'ON' : 'OFF'}`;
    $('viewshake').textContent = `SHAKE: ${this.view.shake ? 'ON' : 'OFF'}`;
    $('viewshadows').textContent = `SHADOWS: ${this.view.shadows ? 'ON' : 'OFF'}`;
    $('viewmblur').textContent = `MOTION BLUR: ${this.view.mblur ? 'ON' : 'OFF'}`;
    $('viewcarcam').textContent = `CAR CAM FILTER: ${this.view.carcam ? 'ON' : 'OFF'}`; $('viewcarcam').style.display = this.view.nocam ? 'none' : '';
    $('viewnocam').textContent = `BODYCAM FILTER: ${this.view.nocam ? 'OFF' : 'ON'}`;
    // shadows off: no shadow map pass at all (the biggest single cost after the lights)
    if (this.renderer.shadowMap.enabled !== !!this.view.shadows) {
      this.renderer.shadowMap.enabled = !!this.view.shadows;
      this.scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    }
    $('dotsizeval').textContent = `${this.view.dot}px`;
    if ($('invsizeval')) $('invsizeval').textContent = `${Math.round((this.view.invScale ?? 1) * 100)}%`;
    $('xcolor').textContent = `COLOR: ${XHAIR_COLORS[this.view.xcolor % XHAIR_COLORS.length][0]}`;
    $('xdyn').textContent = `DYNAMIC: ${this.view.xdyn ? 'ON' : 'OFF'}`;
    $('xfill').textContent = `FILL: ${this.view.xhollow ? 'HOLLOW' : 'SOLID'}`;
    $('xsizeval').textContent = `${Math.round(this.view.xsize * 100)}%`;
    $('censor').textContent = `CENSOR BODIES: ${this.view.censor ? 'ON' : 'OFF'}`;
    $('vsync').textContent = `VSYNC: ${this.view.vsync !== false ? 'ON' : 'OFF'}`;
    $('vsyncnote').textContent = this.vsyncChanged ? 'RESTART' : '';
    $('sensval').textContent = `${Math.round((this.view.sens ?? 0.8) * 100)}%`;
    $('vfps').textContent = `FPS COUNTER: ${this.view.fpsShow ? 'ON' : 'OFF'}`;
    $('fpsc').style.display = this.view.fpsShow ? 'block' : 'none';
    $('manualbolt').textContent = `MANUAL BOLT: ${this.view.manualBolt ? 'ON' : 'OFF'}`;
    $('manualgears').textContent = `MANUAL GEARBOX: ${this.view.manualGears ? 'ON (HOLD MIDDLE MOUSE TO SHIFT)' : 'OFF'}`;
    $('invfly').textContent = `INVERT FLIGHT: ${this.view.invFly ? 'ON' : 'OFF'}`;
    const map = THEMES.includes(this.view.map) ? this.view.map : 'random';
    for (const el of $('maps').children) el.classList.toggle('sel', el.dataset.map === map);
    for (const el of $('modes').children) el.classList.toggle('sel', el.dataset.mode === this.view.mode);
    $('mapblock').style.display = this.view.mode === 'arena' ? '' : 'none';
    $('modenote').style.display = this.view.mode === 'arena' ? 'none' : '';
    $('saves').style.display = this.view.mode === 'open' ? 'flex' : 'none'; if (this.view.mode === 'open') this.renderSaves?.();
    $('modenote').innerHTML = this.view.mode === 'exp' ? '<b>X</b> weapon wheel · <b>T</b> an enemy where you look · <b>SHIFT+T</b> a dummy that stands still · <b>Z</b> clear the bodies'
      : 'your career: a home town with shops, a DMV and your warehouse; take jobs from the people there, travel out to forest, jungle, desert or the Big Shitty to do them, and come home with the pay';
    $('fovcamval').textContent = `${this.view.fov}°`; $('fovvmval').textContent = `${this.view.vmfov}°`;
    $('rscaleval').textContent = `${Math.round((this.view.quality ?? 1) * 100)}%`;
    const d = $('dot'); d.style.width = d.style.height = `${this.view.dot}px`;
  }
  // ---- the options menu (title screen or pause): tabs for audio (the mixer), music, video, the
  // crosshair and gameplay. The settings themselves are wired up where they always were (by id)
  setupOptions() {
    const tabs = [...document.querySelectorAll('#opttabs button')], secs = [...document.querySelectorAll('#optpanel section')];
    const pick = (t) => { this.optTab = t; for (const b of tabs) b.classList.toggle('on', b.dataset.tab === t); for (const x of secs) x.classList.toggle('on', x.dataset.tab === t); };
    for (const b of tabs) b.addEventListener('click', () => pick(b.dataset.tab));
    pick('audio');
    // the mixer: one slider a channel, 0-150%, remembered
    const rows = $('mixrows'), A = this.audio;
    for (const [ch, label] of MIX_CHANNELS) {
      const r = document.createElement('div'); r.className = 'orow';
      r.innerHTML = `<span>${label}</span><input type="range" min="0" max="150" step="5"><b></b>`;
      const inp = r.querySelector('input'), val = r.querySelector('b');
      const show = () => { val.textContent = `${inp.value}%`; };
      inp.value = Math.round((A.mix[ch] ?? 1) * 100); show();
      inp.addEventListener('input', () => { A.setMix(ch, +inp.value / 100); show(); });
      // (letting go of a slider plays a sound from its channel, to hear where it sits)
      const probe = { gun: 'rifle', boom: 'explode', gore: 'flesh', blood: 'splash', handling: 'magin', foley: 'gear', steps: 'footwalk', world: 'ric', master: 'pistol' }[ch];
      inp.addEventListener('change', () => {
        A.init(); A.ctx?.resume?.();
        if (ch === 'wind') { A.setWind(1); clearTimeout(this._windProbe); this._windProbe = setTimeout(() => A.setWind(0), 1400); }   // (a gust of it)
        else if (ch === 'casings') { A.casing(null, 'hard', 3); setTimeout(() => A.casing(null, 'hard', 2), 180); }   // (a case bouncing)
        else if (probe) A.play(probe, 0.8);
      });
      rows.appendChild(r);
      if (ch === 'master') { const sp = document.createElement('div'); sp.style.height = '8px'; rows.appendChild(sp); }
    }
    $('optbtn').addEventListener('click', () => this.showOptions(true));
    const ctl = (on) => { $('controls').style.display = on ? 'flex' : 'none'; $('title').style.display = on ? 'none' : 'flex'; };
    $('ctlbtn').addEventListener('click', () => ctl(true));
    $('ctlclose').addEventListener('click', () => ctl(false));
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('controls').style.display !== 'none') ctl(false); });
    $('popt').addEventListener('click', () => this.showOptions(true));
    $('optclose').addEventListener('click', () => this.showOptions(false));
  }
  showOptions(on) {
    this.optOpen = on;
    $('options').style.display = on ? 'flex' : 'none';
    if (on) this.audio.init();
  }
  // F: hit them with the gun (a melee weapon just swings)
  startBash(pl) {
    const w = pl.weapon;
    if (!w || pl.state !== 'active' || this.fpBash || this.fpSwing) return;
    if (w.melee) { this.fMelee = true; return; }   // (a melee weapon: F swings it, like a click)
    if (pl.reload) pl.reload = null;   // (it's dropped: the round-by-round kind just stops)
    pl.boltA = null;
    this.fpBash = { t: 0, T: w.twoHanded ? 0.55 : 0.45, done: false };
    pl.cooldown = Math.max(pl.cooldown, this.fpBash.T);
    this.audio.play('swing', 0.9);
  }
  bashHit(pl, w, d, r, u) {
    let best = null, bd = null;
    for (const [oy, op] of [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15], [0.1, -0.25]]) {
      const rd = d.clone().addScaledVector(r, oy).addScaledVector(u, op).normalize();
      for (const c of this.characters) { if (c === pl || !c.alive) continue; const h = c.raycast(this.fpEye, rd, 1.9); if (h && (!best || h.t < best.t)) { best = h; bd = rd; } }
    }
    const wall = this.env.raycast(this.fpEye, d, 1.5);
    if (best && !(wall && wall.t < best.t)) {
      best.point = this.fpEye.clone().addScaledVector(bd, best.t);
      const two = !!w.twoHanded;
      const bash = this.bashWpn || (this.bashWpn = {});
      const B = bash[two ? 2 : 1] || (bash[two ? 2 : 1] = { name: 'butt stroke', dmg: two ? 38 : 26, impulse: two ? 17 : 12, blunt: true, sever: 0, pen: 0, melee: true });
      const res = best.char.applyHit(best, bd, B, 1.2);
      // the blow goes in as momentum (a heavier gun, a harder hit); whether they stagger or go down is
      // left to their balance
      const v = best.char;
      if (v.alive && !v.isPlayer) { v.jarT = two ? 0.5 : 0.35; v.jarA = two ? 0.9 : 0.6; }
      this.onHit?.(pl, best.char, best, res);
      this.audio.play('smack', 1.2, best.point);
      if (best.bone.region === 'head') this.audio.play('bone', 1, best.point);
      this.shake = Math.max(this.shake, 0.3);
      if (this.vmKick) { this.vmKick.vb -= 1.2; this.vmKick.vp -= 2; }
    } else if (wall) {
      this.audio.play('impact', 0.8, this.fpEye.clone().addScaledVector(d, wall.t));
      this.shake = Math.max(this.shake, 0.15);
      if (this.vmKick) this.vmKick.vb -= 0.8;
    }
  }
  // the scope's picture: the scene from the scope, magnified, for its eyepiece (see weapons.js)
  renderScope() {
    const pl = this.player, lens = pl?.gunMesh?.userData.lens, o = pl?.weapon?.optic;
    if (!lens || o?.type !== 'scope') return;
    // the picture only exists once your eye's behind it: it fades in from the black glass as the gun comes up
    const on = this.ads > 0.03 && pl.alive && this.running;
    lens.material.uniforms.live.value = on ? Math.min(1, (this.ads - 0.03) / 0.35) : 0;
    if (this.scopeView) this.scopeView.live = on ? 1 : 0;
    if (!on) return;
    const g = pl.gunMesh; g.updateMatrixWorld(true);
    const c = _v.set(0, o.y, o.z).applyMatrix4(g.matrixWorld);
    const tanRho = Math.max(0.12, o.r / Math.max(0.03, c.distanceTo(this.camera.position)));
    SCOPE.tanRho.value = tanRho;
    const sc = this.scopeCam || (this.scopeCam = new THREE.PerspectiveCamera(10, 1, 0.05, 400));
    sc.fov = 2 * Math.atan(tanRho / o.mag) * 180 / Math.PI; sc.updateProjectionMatrix();
    sc.position.copy(c);
    g.getWorldQuaternion(sc.quaternion); sc.quaternion.multiply(_qFlip);   // (the camera looks down its -z: turn it to the gun's +z)
    const r = this.renderer, rt = this.scopeRT || (this.scopeRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, depthBuffer: true }));
    SCOPE.tex.value = rt.texture;
    // (kept for the censor: where the scope looks from, and how its picture lands on the lens)
    const me = g.matrixWorld.elements, S = this.scopeView || (this.scopeView = { rt: new THREE.Vector3(), up: new THREE.Vector3(), ax: new THREE.Vector3() });
    S.rt.set(me[0], me[1], me[2]).normalize(); S.up.set(me[4], me[5], me[6]).normalize(); S.ax.set(me[8], me[9], me[10]).normalize();
    S.tanRho = tanRho; S.live = lens.material.uniforms.live.value; S.frame = this.frameNo || 0;
    // (the scope's eye sits inside its own tube: the gun, your own body and the rain streaks right about
    // your head aren't in its picture, and nothing nearer than its objective lens is)
    sc.near = 0.35; sc.updateProjectionMatrix();
    const hide = [g, ...pl.meshes.map(e => e.m), this.weather?.lines].filter(o => o && o.visible);
    for (const o of hide) o.visible = false;
    const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    r.setRenderTarget(rt); r.render(this.scene, sc); r.setRenderTarget(null);
    r.shadowMap.autoUpdate = au;
    for (const o of hide) o.visible = true;
  }
  // a weapon's picture for the HUD: its model drawn side-on as a flat silhouette (made once per weapon)
  weaponIcon(w) {
    const C = this.icons || (this.icons = {}), key = w.key || w.name;
    if (key in C) return C[key];
    C[key] = null;
    try {
      const mesh = makeWeaponMesh(w);
      if (!mesh.children.length) return null;
      const box = new THREE.Box3().setFromObject(mesh), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      const W = 256, H = 96, asp = W / H;
      const hw = Math.max(size.z / 2, size.y / 2 * asp) * 1.06, hh = hw / asp;
      const cam = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.01, 10);
      cam.position.set(ctr.x - 3, ctr.y, ctr.z); cam.lookAt(ctr);   // from the left side: the muzzle points right
      const sc = new THREE.Scene(); sc.add(mesh);
      // (in its own colours: lit soft from the front and above, with a rim from behind)
      sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 2.6));
      const kl = new THREE.DirectionalLight(0xffffff, 2.2); kl.position.set(ctr.x - 3, ctr.y + 3, ctr.z - 1); kl.target.position.copy(ctr); sc.add(kl, kl.target);
      const rl = new THREE.DirectionalLight(0xffffff, 1.2); rl.position.set(ctr.x + 2, ctr.y + 1, ctr.z + 2); rl.target.position.copy(ctr); sc.add(rl, rl.target);
      const r = this.renderer, rt = this.iconRT || (this.iconRT = new THREE.WebGLRenderTarget(W, H, { samples: 4 }));
      const prev = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam);
      const px = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, px);
      r.setRenderTarget(prev); r.setClearColor(cc, ca);
      mesh.traverse(o => o.geometry?.dispose());
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const cx = cv.getContext('2d'), img = cx.createImageData(W, H);
      for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // (GL rows run bottom up)
      // (premultiplied by the target's blending: undone where it's see-through at the edges)
      for (let i = 0; i < img.data.length; i += 4) { const a = img.data[i + 3]; if (a > 0) for (let j = 0; j < 3; j++) img.data[i + j] = 255 * Math.pow(Math.min(1, img.data[i + j] / a), 1 / 2.2); }   // (and the target holds linear light: into sRGB)
      cx.putImageData(img, 0, 0);
      C[key] = cv.toDataURL();
    } catch (e) { this.logEvent?.('icon failed: ' + e.message); }
    return C[key];
  }
  onCombat() { this.lastCombat = performance.now() / 1000; }
  msg(text, t = 2.2) {
    this.messages.push({ text, t });
    if (this.messages.length > 5) this.messages.shift();
  }
  announce(text) { const el = $('announce'); el.textContent = text; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }


  // First person. Mouse turns the gun (aimYaw/aimPitch); the view (yaw/pitch) follows only once the
  // gun leaves the deadzone. Right click raises the sights: the view swings onto the gun, the lens
  // narrows and the deadzone closes up.
  playerInputFP(dt) {
    const pl = this.player, k = this.keys, L = this.look;
    const ads = this.ads;
    const opt = this.player?.weapon?.optic, AK = opt ? (opt.type === 'scope' ? { sens: 0.55, spread: 0.6, kick: 0.35, move: 0.4, bob: 0.7 } : { sens: 0.3, spread: 0.6, kick: 0.35, move: 0.35, bob: 0.7 }) : { sens: 0.3, spread: 0.55, kick: 0.42, move: 0.25, bob: 0.7 };
    this.adsK = AK; if (this.adsCant == null) this.adsCant = 0.14;
    if (pl.alive && this.edgeAim && !this.inv?.open) {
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
      const sens = FP_SENS * (1 - AK.sens * ads);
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
    // hanging under a canopy: it carries the view round as it turns (easing it back toward the way
    // it's flying when the mouse is left alone); you can look out to the sides and up and down, never behind
    if (pl.chute) {
      const C = pl.chute, dd = this.chuteDir == null ? 0 : wrapA(C.dir - this.chuteDir);
      this.chuteDir = C.dir;
      L.yaw += dd; L.aimYaw += dd;
      const ease = Math.abs(this.lookDX) > 0.5 ? 0 : 1 - Math.exp(-dt * 0.5);
      for (const key of ['aimYaw', 'yaw']) { let rel = wrapA(L[key] - C.dir); rel = clampN(rel * (1 - ease), -1.45, 1.45); L[key] = C.dir + rel; }
    } else this.chuteDir = null;
    this.lookDX = this.lookDY = 0;
    if (!pl.alive) { pl.moveIntent.set(0, 0, 0); this.sprinting = false; this.sprintAmt = 0; return; }
    // sprint (shift, any direction): faster, but no sights, and the camera's thrown about
    const moving = (k.w || k.a || k.s || k.d) && !(k.control || k.c);
    // stamina: ten seconds of sprinting from full, and five to get it all back. Run it dry and you're
    // blown: no sprinting again until it's back to a third
    if (this.stamina == null) this.stamina = 1;
    if (this.stamina <= 0) this.blown = true; else if (this.stamina >= 0.33) this.blown = false;
    if (k.shift && moving && this.prone) this.prone = false;   // (sprint from prone: up and away)
    this.sprinting = !!(k.shift && moving && pl.state === 'active' && !(pl.tasedT > 0) && !this.blown && (pl.proneAmt || 0) < 0.2);
    // (the more you carry past half the limit, the faster it goes and the slower it comes back)
    const ld = this.env?.open ? Math.max(0, this.carryWeight() / CARRY_MAX - 0.5) : 0;
    this.needs(dt);
    this.stamina = Math.max(0, Math.min(1, this.stamina + (this.sprinting ? -dt / 10 * (1 + ld * 1.6) : dt / 5 / (1 + ld * 1.4) * (this.career && Math.min(this.career.food ?? 1, this.career.drink ?? 1) < 0.2 ? 0.5 : 1))));
    this.sprintAmt = (this.sprintAmt || 0) + ((this.sprinting ? 1 : 0) - (this.sprintAmt || 0)) * Math.min(1, dt * 7);
    // a bipod: a machine gun up on the sights, standing on solid ground, facing a ledge at about
    // chest height within reach, rests its legs on it (eased in and out; shown on the hold below)
    {
      const W = pl.weapon; let rest = null;
      if (W && BIPOD_GUNS.has(W.key) && this.focusHeld && !this.sprinting && !pl.airborne && pl.state === 'active' && Math.hypot(pl.rootVel.x, pl.rootVel.z) < 2.6) {
        const fx = -Math.sin(L.yaw), fz = -Math.cos(L.yaw);
        for (const dist of [0.42, 0.58, 0.74, 0.9]) {
          const x = this.fpEye.x + fx * dist, z = this.fpEye.z + fz * dist;
          const top = this.env.groundAt(x, z, this.fpEye.y - 0.1);
          if (top - pl.rootY > 0.5 && top < this.fpEye.y - 0.12 && top > this.fpEye.y - 0.62) { rest = top; break; }
        }
        // lying prone the legs go down on whatever's under the muzzle, anywhere
        if (rest == null && (pl.proneAmt || 0) > 0.85) {
          const x = this.fpEye.x + fx * 0.6, z = this.fpEye.z + fz * 0.6, top = this.env.groundAt(x, z, this.fpEye.y + 0.2);
          if (top < this.fpEye.y - 0.08 && top > this.fpEye.y - 0.9) rest = top;
        }
      }
      const was = (this.bipod || 0) > 0.5;
      this.bipod = Math.max(0, Math.min(1, (this.bipod || 0) + (rest != null ? 1 : -1) * dt / 0.25));
      if (!was && this.bipod > 0.5) this.audio.play('gear', 0.9);
      if (was && this.bipod <= 0.5) this.audio.play('gear', 0.5);
      this.bipodY = rest ?? this.bipodY;
    }
    const canAds = !!(!this.sprinting && !this.smoke && this.focusHeld && pl.state === 'active' && pl.hasGun && !pl.weapon.melee && !pl.reload && !this.swap);   // (a real true or false: undefined here once read as a change every frame, and the gun's lowering sound streamed out as a roar)
    if (canAds !== !!this.adsWas) { this.adsWas = canAds; if (pl.hasGun && !pl.weapon?.melee && performance.now() - (this.aimSndT || 0) > 150) { this.aimSndT = performance.now(); this.audio.play(canAds ? 'aim' : 'unaim', 1); } }
    // raising and lowering the gun: four tenths of a second, eased in and out (no snap)
    { const step = dt / 0.4, P0 = this.adsP || 0; this.adsP = P0 + Math.max(-step, Math.min(step, (canAds ? 1 : 0) - P0)); const x = this.adsP; this.ads = x * x * (3 - 2 * x); }
    pl.focus = this.ads * (opt ? 1 : 0.5);
    // walk where you look
    const fw = (k.w ? 1 : 0) - (k.s ? 1 : 0), st = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const sy = Math.sin(L.yaw), cy = Math.cos(L.yaw);
    const mv = pl.moveIntent.set(-sy * fw + cy * st, 0, -cy * fw - sy * st);
    if (mv.lengthSq() > 1) mv.normalize();
    // (carrying more than you can: slower, down to half pace at twice the load)
    const over = this.carryWeight() / CARRY_MAX; if (over > 1) mv.multiplyScalar(Math.max(0.5, 1 - (over - 1) * 0.5));
    pl.chuteIn = { f: fw, t: st };   // (under a canopy W/S and A/D fly it: see Character.updateChute)
    if ((k.control || k.c) && this.prone) this.prone = false;   // (crouch from prone: up onto the knees)
    if (this.prone && (pl.airborne || pl.state !== 'active' || pl.seat)) this.prone = false;
    const crouch = !!(k.control || k.c);
    pl.proneWant = !!this.prone; const pA = pl.proneAmt || 0;
    pl.crouchWant = crouch; pl.fastFall = false; pl.jetUp = pl.jetDown = false; pl.rappelWant = false; pl.climbWant = false;
    // tased: the current's still running through you: slowed right down, the gun jerking in your hands
    const tz = pl.tasedT > 0 ? Math.min(1, pl.tasedT / 1.2) : 0;   // (eases off over its last second)
    pl.speed = (pA > 0.05 ? 0.85 : crouch ? 1.9 : this.sprinting ? 6.9 : 4.2) * (1 - AK.move * this.ads) * (1 - 0.55 * tz);
    pl.wantHeading = L.yaw + Math.PI;    // the body faces the view
    pl.aiming = true;
    // the eye: over the feet, at standing (or crouched) height, a little forward of the neck
    const eyeH = THREE.MathUtils.lerp(1.62 * pl.sc * (1 - 0.3 * (pl.crouchAmt || 0)), 0.5 * pl.sc, pA * pA * (3 - 2 * pA));
    let ey = pl.rootY + eyeH;
    // never up into whatever's overhead (a window's top going through it in a vault, a low ceiling
    // in a mantle): the head ducks under it
    if (pl.mantle) {
      const fo = 0.1 + 0.15 * Math.max(0, -L.pitch), ox = pl.root.x - Math.sin(L.yaw) * fo, oz = pl.root.z - Math.cos(L.yaw) * fo;
      // (the boxes over the head, near enough: the ray cast walks the ground's grid, so not straight up)
      let cap = Infinity; const r = 0.42, y0 = pl.rootY + 0.25;   // (a good way round: it ducks on the way in, not once already under)
      for (const B of this.env.near(ox, oz, r + 0.05)) {
        if (B.min.y <= y0 || B.min.y > y0 + eyeH + 0.2 || ox < B.min.x - r || ox > B.max.x + r || oz < B.min.z - r || oz > B.max.z + r) continue;
        cap = Math.min(cap, B.min.y - 0.14);
      }
      if (cap < ey) ey = Math.max(pl.rootY + 0.3, cap);
      this.fpEyeY = this.fpEyeY == null ? ey : Math.min(this.fpEyeY, ey + 0.02);   // (no lag up into it)
    }
    this.fpEyeY = this.fpEyeY == null || Math.abs(this.fpEyeY - ey) > 1.5 ? ey : this.fpEyeY + (ey - this.fpEyeY) * Math.min(1, dt * 16);
    // looking down, the eye slides forward over the chest (the way RDR2 does it) so you see your
    // legs and feet rather than the inside of your own shoulders
    const fwdOff = 0.1 + 0.15 * Math.max(0, -L.pitch) + 0.78 * pA * pl.sc;
    this.fpEye.set(pl.root.x - sy * fwdOff, this.fpEyeY - 0.08 * Math.max(0, -L.pitch), pl.root.z - cy * fwdOff);
    // lean (Q left, E right): eased in and out, never snapped; a wall that side stops it short
    {
      const want = this.sprinting || pl.state !== 'active' ? 0 : (k.e ? 1 : 0) - (k.q ? 1 : 0);
      const P0 = this.leanP || 0, stepL = dt / 0.32;
      this.leanP = P0 + Math.max(-stepL, Math.min(stepL, want - P0));
      const a = Math.abs(this.leanP), sh = Math.sign(this.leanP) * a * a * (3 - 2 * a);
      let reach = 0.38;
      if (Math.abs(sh) > 0.001) {
        const side = _v.set(cy * Math.sign(sh), 0, -sy * Math.sign(sh));
        const wh = this.env.raycast(this.fpEye, side, reach + 0.2);
        if (wh) reach = Math.max(0, wh.t - 0.2);
      }
      const amt = Math.sign(sh) * Math.min(Math.abs(sh) * 0.38, reach);
      this.leanShown = amt / 0.38; this.leanAmt = amt;
      this.fpEye.x += cy * amt; this.fpEye.z -= sy * amt; this.fpEye.y -= 0.07 * Math.abs(amt / 0.38);
    }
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
    // held the way people really carry them: low, and in toward the middle of the chest. Aiming
    // with open sights only tucks it in a little tighter; a gun with an optic comes right up to the
    // eye, the glass on the line of sight (a scope close, a reflex sight out at arm's length)
    let hd = twoH ? 0.38 : 0.44, hr = twoH ? 0.06 : 0.075, hu = twoH ? -0.2 : -0.215;
    if (opt) { const relief = opt.type === 'scope' ? 0.2 - Math.max(0, (opt.mag || 4) - 2) * 0.012 : 0.17;   /* (the stronger the glass, the closer to the eye: 2x 20 cm, 4x 17.6, 8x 12.8) */ hd = THREE.MathUtils.lerp(hd, relief - opt.z, ads); hr = THREE.MathUtils.lerp(hr, 0, ads); hu = THREE.MathUtils.lerp(hu, -opt.y, ads); }
    // open sights: the gun comes up the middle, straight along the aim, at the height that puts its
    // sights on the middle of the view (the bore's 5 cm over the grip, the sights a few above that)
    // (a long gun comes right up to the cheek, the rear sight a hand's width from the eye, both sights
    // dead in the middle of the view; a handgun's held out at arm's length)
    else { hd = THREE.MathUtils.lerp(hd, twoH ? 0.24 : 0.6, ads); hr = THREE.MathUtils.lerp(hr, 0, ads); hu = THREE.MathUtils.lerp(hu, -(pl.weapon?.sightY ?? (pl.weapon && sightPic(pl.weapon))?.y ?? (twoH ? pl.weapon?.sightAuto ?? 0.095 : 0.045)), ads); }   // (a gun with tall sights says how high: sightY)
    // the heavies carried at the hip on a sling (the minigun, the flamethrower): down at the waist off
    // to the right; aiming brings it up to the chest, square, and you look along over the top of it
    if (pl.weapon && HIP_GUNS.has(pl.weapon.key)) {
      const top = pl.weapon.sightAuto ?? 0.1;
      hd = THREE.MathUtils.lerp(0.42, 0.36, ads); hr = THREE.MathUtils.lerp(0.15, 0.08, ads); hu = THREE.MathUtils.lerp(-0.35, -(top + 0.09), ads);
    }
    hand.copy(this.fpEye).addScaledVector(d, hd).addScaledVector(r, hr).addScaledVector(u, hu);
    // walking bob
    const bob = Math.min(1, pl.rootVel.length() / 4) * (pl.airborne ? 0 : 1) * (1 - AK.bob * ads) * (1 - (this.bipod || 0));
    const lockB = 1 - (this.bipod || 0);   // (rested on a bipod the gun's set down: no bob, sway, drift or roll, little kick)
    // (strides lengthen as you run: the step rate tops out at about three a second)
    const oldBob = this.fpBobT || 0;
    this.fpBobT = oldBob + dt * Math.min(pl.rootVel.length(), 4.6) * 2.1;
    // footfalls: one each time the bob comes round, on whatever's underfoot (running ones heavier,
    // and the mix ducks under them)
    if (Math.floor(this.fpBobT / Math.PI) !== Math.floor(oldBob / Math.PI) && !pl.airborne) {
      const sp = Math.hypot(pl.rootVel.x, pl.rootVel.z);
      // your own prints in soft ground (left, right, left...), the way you're walking
      if (this.deform.on && sp > 0.5 && !pl.wade && !pl.swim) {
        const side = (Math.floor(this.fpBobT / Math.PI) & 1) ? 0.11 : -0.11, ux = pl.rootVel.x / sp, uz = pl.rootVel.z / sp;
        const fx = pl.root.x + uz * side + ux * 0.25, fz = pl.root.z - ux * side + uz * 0.25;
        if (this.deform.onGround(fx, pl.rootY, fz)) this.deform.foot(fx, fz, Math.atan2(uz, ux), this.sprintAmt > 0.5 ? 0.042 : 0.032);
      }
      if (this.sprintAmt > 0.5 && sp > 3) { this.audio.play('footrun', 1, null, this.surfaceUnder(pl)); this.audio.camJolt(Math.min(1, (this.sprintAmt - 0.5) * 2)); this.audio.duck(0.22, 0.05, 0.16); }
      else if (sp > 0.7) this.audio.play('footwalk', Math.min(1, 0.45 + sp * 0.14) * (this.keys.control || this.keys.c ? 0.55 : 1), null, this.surfaceUnder(pl));
    }
    // the kit you're carrying shifts now and then as you go (more often, and louder, the faster)
    if (Math.floor(this.fpBobT / Math.PI) !== Math.floor(oldBob / Math.PI) && !pl.airborne && pl.rootVel.length() > 0.8 && Math.random() < (this.sprinting ? 0.4 : 0.22))
      this.audio.play('gear', Math.min(1.3, 0.35 + pl.rootVel.length() * 0.14));
    // and with a sharp turn
    {
      const G = this.gearTurn || (this.gearTurn = { y: L.yaw, acc: 0, cd: 0 });
      G.acc = G.acc * Math.exp(-dt * 3) + Math.abs(wrapA(L.yaw - G.y)); G.y = L.yaw; G.cd -= dt;
      if (G.acc > 0.9 && G.cd <= 0) { if (Math.random() < 0.5) this.audio.play('gear', 0.55); G.acc = 0; G.cd = 0.6; }
    }
    const spr = this.sprintAmt;
    hand.addScaledVector(u, Math.abs(Math.sin(this.fpBobT)) * -(0.012 + 0.03 * spr) * bob).addScaledVector(r, Math.sin(this.fpBobT) * (0.01 + 0.025 * spr) * bob);
    hand.addScaledVector(u, -0.03 * spr);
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
    // on an optic the glass is right at your eye: the kick can't drive it back into your face. The flip
    // is gentler, and what's left of the room between eye and glass (less what the flip tips the
    // eyepiece back) is all the way back it can come
    let kb = V.b, kp = V.p;
    if (opt && ads > 0) {
      const scope = opt.type === 'scope';
      kp = V.p * (1 - (scope ? 0.85 : 0.5) * ads);
      // (a telescopic sight's eyepiece hardly comes back at all: under a centimetre, the kick goes into the shoulder)
      const relief = scope ? 0.18 : 0.17, room = scope ? 0.008 : Math.max(0.004, relief - 0.03 - Math.abs(opt.y) * Math.max(0, Math.sin(kp)));
      kb = Math.min(V.b, THREE.MathUtils.lerp(0.2, room, ads));
    }
    { const kk = 1 - 0.8 * (this.bipod || 0); kb *= kk; kp *= kk; }
    hand.addScaledVector(d, -kb).addScaledVector(u, V.u * lockB);
    const va = _v2.copy(d).multiplyScalar(Math.cos(kp)).addScaledVector(u, Math.sin(kp)).addScaledVector(r, V.s).normalize();
    // a gun whose stock would stand up in the view on the sights (the shotguns): tipped nose-up about
    // its front sight and let down to match, so the bead stays on the aim and the butt drops out of sight
    // (worked out from the model for the rest: see sightPicture in weapons.js, tipped as much as it takes
    // for the front sight to show over the rear one)
    this.fpTiltA = 0;
    { const W = pl.weapon; let tilt = W?.adsTilt ?? (W && sightPic(W))?.tilt;
      // (a machine gun off its bipod: pointed over its front sight, the butt down out of the way, like
      // the problem guns; rested on one, the proper sight picture)
      if (W && BIPOD_GUNS.has(W.key)) { const off = 1 - (this.bipod || 0); tilt = (tilt || 0) + 0.07 * off; hand.addScaledVector(r, 0.025 * off * ads).addScaledVector(u, -0.02 * off * ads); }
      if (tilt && !opt && ads > 0) { const t = tilt * ads; this.fpTiltA = t; va.addScaledVector(u, t).normalize(); hand.addScaledVector(u, -t * (W.adsFz ?? W.sightPic?.fz ?? W.len * 0.9)); } }
    // jumping and landing: the gun's weight lags the body: pressed down on the way up, floating on the
    // way down, and a dip and a bounce or two when you land
    {
      const J = this.vmJump || (this.vmJump = { y: 0, v: 0, air: false, vy: 0 });
      const vy = pl.airborne ? (pl.vy || 0) : 0;
      if (pl.airborne && !J.air) J.v -= 0.55;                                  // take-off
      if (!pl.airborne && J.air) J.v -= Math.min(1.6, 0.25 + Math.max(0, -J.vy) * 0.17);   // touch-down
      J.air = pl.airborne; J.vy = vy;
      for (let n = Math.min(8, Math.ceil(dt / 0.004)), i = 0, h = dt / Math.max(1, n); i < n; i++) {
        J.v += (-140 * J.y - 8 * J.v - (pl.airborne ? vy * 1.1 : 0)) * h; J.y += J.v * h;
      }
      J.y = clampN(J.y, -0.09, 0.06);
      if (!Number.isFinite(J.y + J.v)) J.y = J.v = 0;
      hand.addScaledVector(u, J.y);
      va.addScaledVector(u, J.y * 0.9).normalize();
    }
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
    // mantling: the gun swings down and out to the right, out of the way, while the off hand goes
    // out and plants on the edge (see fpPose); it comes back up as you get your feet over
    {
      const M = pl.mantle, k = M ? Math.min(1, M.t / M.T) : 0;
      const want = M ? Math.min(1, k / 0.15, (1 - k) / 0.3) : 0;
      const MA = this.mantleA || (this.mantleA = { e: 0 });
      MA.e += (want - MA.e) * Math.min(1, dt * 14);
      if (MA.e > 0.001) {
        const e = MA.e;
        hand.addScaledVector(u, -0.06 * e).addScaledVector(r, 0.1 * e).addScaledVector(d, -0.06 * e);
        va.addScaledVector(u, -0.35 * e).addScaledVector(r, 0.55 * e).normalize();
      }
    }
    // the gun-butt strike (F): wind back, then drive the stock (a handgun: the butt, chopping down) in
    if (this.fpBash) {
      const B = this.fpBash; B.t += dt;
      const f = B.t / B.T, ease = (x) => x * x * (3 - 2 * x), two = !!w.twoHanded;
      if (!B.done && f > 0.42) { B.done = true; this.bashHit(pl, w, d, r, u); }
      if (f >= 1) this.fpBash = null;
      else {
        // a: 0 rest, 1 wound back, 2 struck; then back to rest
        const a = f < 0.3 ? ease(f / 0.3) : f < 0.45 ? 1 + ease((f - 0.3) / 0.15) : 2 * (1 - ease((f - 0.45) / 0.55));
        const back = Math.min(a, 1), hit = Math.max(0, a - 1);
        if (two) {
          // rifle: pulled back and to the right, muzzle swung left so the stock faces the front, then
          // the stock driven forward and across
          hand.addScaledVector(d, -0.1 * back + 0.32 * hit).addScaledVector(r, 0.1 * back - 0.16 * hit).addScaledVector(u, 0.06 * back + 0.02 * hit);
          va.addScaledVector(r, -1.7 * back).addScaledVector(u, 0.5 * back - 0.3 * hit).normalize();
        } else {
          // handgun: up and back, then chopped down and forward, butt first
          hand.addScaledVector(u, 0.14 * back - 0.2 * hit).addScaledVector(d, -0.06 * back + 0.26 * hit).addScaledVector(r, 0.04 * back - 0.06 * hit);
          va.addScaledVector(u, 1.4 * back - 1.9 * hit).normalize();
        }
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
      // (the magazine's gone from the gun from when it drops till the fresh one goes in, and back if the
      // reload's cut short)
      { const out = !!(RL && RL.kind === 'mag' && RL.dropped && RL.t < RL.T * 0.64), gm = pl.gunMesh;
        if (out !== !!this._magHid || gm !== this._magGun) { this._magHid = out; this._magGun = gm; gm?.traverse(o => { if (o.name === 'mag') o.visible = !out; }); } }
      // the bipod's legs swing down off the barrel and splay as it's set on a ledge, run out a little
      // longer, and fold back up under it when it's lifted off
      { const gm = pl.gunMesh;
        if (gm !== this._bpGun) { this._bpGun = gm; this._bpLegs = []; gm?.traverse(o => { if (o.name === 'bipod') this._bpLegs.push(o); }); }
        if (this._bpLegs.length) {
          const x = Math.max(0, Math.min(1, (this.bipod || 0) * 1.25)), e = x * x * (3 - 2 * x), ext = Math.max(0, Math.min(1, (this.bipod || 0) * 2 - 1));
          for (const hg of this._bpLegs) {
            hg.rotation.x = -1.68 * e; hg.rotation.z = 0.3 * hg.userData.side * e;
            const leg = hg.children[0], k = 1 + 0.3 * ext * ext * (3 - 2 * ext);
            if (leg) { leg.scale.y = k; leg.position.z = -hg.userData.l / 2 * k; }
          }
        } }
      if (pl.boltA != null) {   // working the action: a short cant, hand to the handle, back, forward
        pl.boltA += dt / (w.bolt ? 0.55 : 0.4);
        if (pl.boltA >= 1 || !w.magSize) pl.boltA = null;
        else { want = Math.max(want, 0.45 * Math.sin(Math.PI * pl.boltA)); roll = Math.max(roll, 0.3); S.lh = { kind: 'bolt', p: pl.boltA }; }
      }
      S.e += (want - S.e) * Math.min(1, dt * 12);
      S.roll += (roll - S.roll) * Math.min(1, dt * 10);
      const e = S.e;
      pl.fpRoll = S.roll * e + 0.6 * (this.mantleA?.e || 0) + 0;   // (on the sights every gun's level, handguns too: the roll's the swing into a turn, below)
      if (e > 0.001) {
        // (in toward the middle and out a little, the muzzle swung up and off to the left, so the
        // side of the gun and its magazine well are in view, and both hands with it)
        const one = !w.twoHanded;   // (a handgun comes up higher: its magazine goes in through the grip)
        hand.addScaledVector(u, (one ? 0.03 : -0.02) * e).addScaledVector(r, (one ? -0.08 : -0.12) * e).addScaledVector(d, (one ? 0.12 : 0.1) * e);
        va.addScaledVector(r, -0.45 * e).addScaledVector(u, 0.35 * e).normalize();
      }
    }
    // looking around: the gun lags the turn a touch and rolls into it, then settles (less on the sights)
    {
      const SW = this.sway || (this.sway = { y: L.yaw, p: L.pitch, vy: 0, vp: 0, roll: 0, ox: 0, oy: 0 });
      const ry = wrapA(L.yaw - SW.y) / Math.max(dt, 1e-3), rp = (L.pitch - SW.p) / Math.max(dt, 1e-3);
      SW.y = L.yaw; SW.p = L.pitch;
      const ks = 1 - Math.exp(-dt * 10);
      SW.vy += (clampN(ry, -8, 8) - SW.vy) * ks; SW.vp += (clampN(rp, -8, 8) - SW.vp) * ks;
      const calm = (1 - (opt ? 0.35 : 0.8) * ads) * lockB, kr = 1 - Math.exp(-dt * 7);
      SW.roll += (clampN(SW.vy * 0.07, -0.3, 0.3) * calm - SW.roll) * kr;
      SW.ox += (clampN(SW.vy * 0.012, -0.05, 0.05) * calm - SW.ox) * kr;
      SW.oy += (clampN(-SW.vp * 0.01, -0.04, 0.04) * calm - SW.oy) * kr;
      if (!Number.isFinite(SW.roll + SW.ox + SW.oy + SW.vy + SW.vp)) Object.assign(SW, { vy: 0, vp: 0, roll: 0, ox: 0, oy: 0 });
      pl.fpRoll = (pl.fpRoll || 0) + SW.roll;
      hand.addScaledVector(r, SW.ox).addScaledVector(u, SW.oy);
      va.addScaledVector(r, SW.ox * 0.6).addScaledVector(u, SW.oy * 0.6);
      // held up to the eye, nothing's perfectly still: a slow drift with the breathing, more on the move
      if (opt && ads > 0.01) {
        const bt = (this.breathT = (this.breathT || 0) + dt), mv = (1 + 2.5 * Math.min(1, pl.rootVel.length() / 4)) * (1 - 0.85 * (this.bipod || 0));
        va.addScaledVector(r, (Math.sin(bt * 0.83) * 0.0035 + Math.sin(bt * 2.1 + 1) * 0.0012) * ads * mv)
          .addScaledVector(u, (Math.sin(bt * 1.27 + 0.5) * 0.004 + Math.sin(bt * 0.41) * 0.002) * ads * mv);
      }
      va.normalize();
    }
    // a gun has weight: it swings after the aim on a spring, overshoots and settles, rolls into a fast
    // turn and trails behind when you start, stop and strafe (a little less on the sights; a handgun
    // the same way, a bit lighter)
    if (w && !w.melee) {
      const LZ = this.looseVM || (this.looseVM = { y: ay, p: ap, vy: 0, vp: 0, mx: 0, mz: 0, vmx: 0, vmz: 0 });
      const n = Math.min(8, Math.ceil(dt / 0.004)), h = dt / Math.max(1, n);
      const om = twoH ? 7 : 8.5, ze = 0.28, omM = 5.5, zeM = 0.28, rv = pl.rootVel;
      for (let i = 0; i < n; i++) {
        const ey = wrapA(LZ.y - ay), ep = LZ.p - ap;
        LZ.vy += (-om * om * ey - 2 * ze * om * LZ.vy) * h; LZ.vp += (-om * om * ep - 2 * ze * om * LZ.vp) * h;
        LZ.y += LZ.vy * h; LZ.p += LZ.vp * h;
        LZ.vmx += (-omM * omM * (LZ.mx - rv.x) - 2 * zeM * omM * LZ.vmx) * h; LZ.vmz += (-omM * omM * (LZ.mz - rv.z) - 2 * zeM * omM * LZ.vmz) * h;
        LZ.mx += LZ.vmx * h; LZ.mz += LZ.vmz * h;
      }
      // (a flick can only leave it so far behind)
      const lim = 0.42;
      if (Math.abs(wrapA(LZ.y - ay)) > lim) { LZ.y = ay + Math.sign(wrapA(LZ.y - ay)) * lim; LZ.vy *= 0.5; }
      if (Math.abs(LZ.p - ap) > lim) { LZ.p = ap + Math.sign(LZ.p - ap) * lim; LZ.vp *= 0.5; }
      if (!Number.isFinite(LZ.y + LZ.p + LZ.vy + LZ.vp + LZ.mx + LZ.mz + LZ.vmx + LZ.vmz)) Object.assign(LZ, { y: ay, p: ap, vy: 0, vp: 0, mx: rv.x, mz: rv.z, vmx: 0, vmz: 0 });
      const loose = (0.3 - 0.1 * ads) * lockB,   // (a third tighter up on the sights; none of it on a bipod)
        ey = wrapA(LZ.y - ay) * loose, ep = (LZ.p - ap) * loose;
      va.addScaledVector(r, -ey * Math.cos(ap)).addScaledVector(u, ep).normalize();
      // the body's lag: where the hands are, behind where the body's going
      const lx = clampN((LZ.mx - rv.x) * 0.022, -0.07, 0.07), lz = clampN((LZ.mz - rv.z) * 0.022, -0.07, 0.07);
      const side = lx * r.x + lz * r.z, fwd = lx * d.x + lz * d.z;
      hand.addScaledVector(r, (side - ey * 0.12) * loose).addScaledVector(d, fwd * 0.5 * loose).addScaledVector(u, ep * 0.1 * loose);
      va.addScaledVector(r, side * 0.8 * loose).normalize();
      pl.fpRoll = (pl.fpRoll || 0) + clampN(-LZ.vy * 0.15 - side * 3.5, -0.6, 0.6) * loose;   // (it rolls into a fast turn, sights up or not)
    }
    if (this.bipod) pl.fpRoll = (pl.fpRoll || 0) * lockB;
    // changing guns: down and in out of sight, then the new one comes up from there
    if (this.swap) {
      const S = this.swap, k = !S.set ? S.t / S.down : 1 - (S.t - S.down) / (S.T - S.down), e = Math.max(0, Math.min(1, k)), es = e * e * (3 - 2 * e);
      hand.addScaledVector(u, -0.34 * es).addScaledVector(d, -0.08 * es).addScaledVector(r, -0.05 * es);
      va.addScaledVector(u, -1.1 * es).addScaledVector(r, -0.35 * es).normalize();
      pl.fpRoll = (pl.fpRoll || 0) + 0.5 * es;
    }
    // up against a wall: the muzzle would go into it, so the gun's tipped up out of the way (high
    // ready) and pulled in a little, eased, and it can't be fired while it's up (see the trigger)
    if (w && !w.melee) {
      const reach = Math.max(0, _v.subVectors(hand, this.fpEye).dot(va)) + (w.len || 0.4) * (twoH ? 0.75 : 0.9) + 0.06;
      const wh = this.env.raycast(this.fpEye, va, reach + 0.4);
      const want = (wh ? clampN((reach - wh.t) / 0.32 + 0.15, 0, 1) : 0) * lockB;   // (on a bipod it's resting on the ledge it would bump)
      const W0 = this.fpWall || 0;
      this.fpWall = W0 + (want - W0) * Math.min(1, dt * (want > W0 ? 12 : 7));
      const e = this.fpWall * this.fpWall * (3 - 2 * this.fpWall);
      if (e > 0.001) {
        const ang = (twoH ? 0.95 : 1.05) * e, c0 = Math.cos(ang), s0 = Math.sin(ang);
        const up = _v.copy(u).addScaledVector(va, -u.dot(va)).normalize();
        va.multiplyScalar(c0).addScaledVector(up, s0).addScaledVector(r, -0.12 * e).normalize();
        hand.addScaledVector(d, -0.06 * e).addScaledVector(u, -0.08 * e).addScaledVector(r, (twoH ? 0.08 : 0.03) * e);
        pl.fpRoll = (pl.fpRoll || 0) - 0.25 * e;
      }
    } else this.fpWall = 0;
    // around people who mean no harm: the gun's held low (low ready), so as not to point it at them;
    // up on the sights (or firing) it comes up, and then it's pointed, and they know it
    {
      this._civT = (this._civT || 0) - dt;
      if (this._civT <= 0) {
        this._civT = 0.15;
        const yaw = this.look?.yaw || 0, pit = this.look?.pitch || 0, fx = -Math.sin(yaw) * Math.cos(pit), fz = -Math.cos(yaw) * Math.cos(pit);
        let near = false, aimed = null, best = 0.985;
        if (this.env.open && w && !w.melee && pl.alive) for (const c of this.characters) {
          if (!c.civ || !c.alive || !c.conscious) continue;
          const dx = c.root.x - pl.root.x, dz = c.root.z - pl.root.z, d = Math.hypot(dx, dz); if (d > 45 || d < 0.3) continue;
          const cs = (dx * fx + dz * fz) / d;
          if (d < 14 && cs > 0.6) near = true;
          if (cs > best) { best = cs; aimed = c; }
        }
        this._civNear = near; this.aimingAt = (this.ads || 0) > 0.4 || this.mouseDown ? aimed : null;
      }
      // (always carried low now: up only on the sights, on the trigger, and for 10 s after the last shot)
      this.hotT = Math.max(0, (this.hotT || 0) - dt);
      const want = !((this.ads || 0) > 0.2) && !this.mouseDown && !(this.hotT > 0) && !pl.seat && this.fp ? 1 : 0;
      this.fpLow = (this.fpLow || 0) + (want - (this.fpLow || 0)) * Math.min(1, dt * (want ? 5 : 10));
      const e = this.fpLow * this.fpLow * (3 - 2 * this.fpLow);
      // (pistols sit a little higher in the frame, off the sights)
      if (w?.cat === 'pistols') hand.addScaledVector(u, 0.025 * (1 - Math.min(1, this.ads || 0)));
      if (w && !w.melee && e > 0.001) {
        // (the muzzle dipped and turned across the body, the whole gun lowered with it: tipped about the
        // grip alone, the stock came up into your face)
        const ang = (/^(ak|rpk)/.test(w.key || '') ? 0.42 : 0.55) * e, c0 = Math.cos(ang), s0 = Math.sin(ang);
        const up = _v.copy(u).addScaledVector(va, -u.dot(va)).normalize();
        va.multiplyScalar(c0).addScaledVector(up, -s0).addScaledVector(r, -0.28 * e).normalize();
        // (a pistol held lower than this drops right out of the frame)
        // (the AKs: their deep magazines and the way they're held carried them lower than the rest, half out of frame)
        const ak = /^(ak|rpk)/.test(w.key || '');
        const pz = w.cat === 'pistols' ? 0.45 : ak ? 0.55 : 1;
        hand.addScaledVector(u, -0.13 * pz * e).addScaledVector(d, 0.05 * e).addScaledVector(r, 0.03 * e);
      }
    }
    (pl.fpAim || (pl.fpAim = new THREE.Vector3())).copy(va);
    // the line of sight: the barrel's tipped nose-up (see above) to show the front sight over the
    // rear, so the round goes along the sights, not the barrel (or it lands high, more so further off)
    { const S = pl.fpSight || (pl.fpSight = new THREE.Vector3()); S.copy(va); if (this.fpTiltA) { const up = _v.copy(u).addScaledVector(va, -u.dot(va)).normalize(); S.addScaledVector(up, -Math.tan(this.fpTiltA)).normalize(); } }
    (pl.fpTip || (pl.fpTip = new THREE.Vector3())).copy(hand).addScaledVector(va, 0.6);
    // spread bloom: sustained fire (fading), moving, in the air; aiming down the sights tightens it
    this.fpHeat = (this.fpHeat || 0) * Math.exp(-dt * 4.5);
    this.fpFiring = (this.fpFiring || 0) * Math.exp(-dt * 5);
    // the punch snaps back fast (faster the further out it is)
    if (this.fpPunch) for (const a of ['p', 'y']) { const v = this.fpPunch[a]; this.fpPunch[a] = v - Math.sign(v) * Math.min(Math.abs(v), dt * (0.25 + Math.abs(v) * 9)); }
    pl.extraSpread = (1 - (this.career?.cond?.[w.key] ?? 1)) * 0.03 + (this.fpHeat + Math.min(1, pl.rootVel.length() / 4.2) * 0.022 + (pl.airborne ? 0.035 : 0)) * (1 - AK.spread * ads);
    if (this.fMelee && !w.melee) this.fMelee = false;
    if ((this.mouseDown && !this.firedThisPress || this.fMelee) && pl.state === 'active' && w.melee && !this.fpSwing && pl.cooldown <= 0 && (document.pointerLockElement || this.edgeAim)) {
      if (this.mouseDown) this.firedThisPress = true;
      this.fMelee = false;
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
    if (w.magSize && !pl.reload && !this.mouseDown && pl.cooldown <= 0 && !(pl.boltT > 0) && pl.state === 'active') { const A = this.ammoOf(w.key); if ((A.mag <= 0 && A.res > 0 && this.firedEmpty === w.key) || this.rlMem?.[w.key]) this.startReload(pl); }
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
    if (this.mouseDown && (document.pointerLockElement || this.edgeAim) && pl.canFire() && !pl.swim && !(this.fp && this.fpWall > 0.55) && !((this.fpLow || 0) > 0.4) && !pl.boltNeeded && !this.fpBash && pl.state === 'active' && !w.melee && (w.auto || !this.firedThisPress)) {
      this.fireWeapon(pl);
      this.firedThisPress = true; this.hotT = 10;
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
      if (this.blood) this.blood.cars = this.vehicles;
      for (const v of this.vehicles) v.step();
      for (let i = 0; i < this.vehicles.length; i++) { const A = this.vehicles[i]; if (A.glide) continue; for (let j = i + 1; j < this.vehicles.length; j++) if (!this.vehicles[j].glide) collideVehicles(A, this.vehicles[j]); }
      for (const c of chars) c.substep(this.env);
      for (const pr of this.props) pr.substep(this.env);
      // body vs body
      for (let i = 0; i < chars.length; i++) for (let j = i + 1; j < chars.length; j++) {
        const a = chars[i], b = chars[j];
        if (a.pelvis.distanceToSquared(b.pelvis) > 9 && !a.severed.size && !b.severed.size) continue;
        // bumped hard enough (walked or thrown into): an animated body goes over to physics
        const bump = collideBodies(a.particles, b.particles);
        if (bump > 1.0) { a.disturb?.(0.8); b.disturb?.(0.8); }
      }
      this.acc -= H; steps++;
    }
    if (steps === 5) this.acc = 0;
    // a blown-up simulation (NaN) would poison the camera and every draw: drop that body instead
    if (steps) for (const c of [...chars]) {
      if (!c.broken()) continue;
      console.warn('physics blew up for', c.isPlayer ? 'the player' : 'an NPC', '- recovering');
      if (c === this.player) { const s = this.lastGood || this.env.start; c.rebuild(s.x, s.y ?? 0, s.z ?? 0.15); }
      else { c.dispose(); this.characters.splice(this.characters.indexOf(c), 1); this.brains = this.brains.filter(b => b.c !== c && b.char !== c && b.body !== c); }
    }
    // too many bodies: clear the oldest, off-screen ones first
    if (steps) {
      const dead = chars.filter(c => !c.isPlayer && !c.alive && c !== this.player?.embed?.victim);
      if (dead.length > 15) {
        dead.sort((a, b) => (this.onScreen(a, 0.1) - this.onScreen(b, 0.1)) || (a.diedAt || 0) - (b.diedAt || 0));
        for (const c of dead.slice(0, dead.length - 15)) { c.dispose(); this.containers = this.containers.filter(k => k.body !== c); this.characters.splice(this.characters.indexOf(c), 1); this.brains = this.brains.filter(b => b.c !== c && b.char !== c && b.body !== c); }
      }
    }
    const pl = this.player;
    if (pl && pl.alive && pl.standing && !pl.airborne) (this.lastGood || (this.lastGood = { x: 0, y: 0, z: 0 })).x = pl.root.x, this.lastGood.y = pl.rootY, this.lastGood.z = pl.root.z;
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    // fullscreen / monitor switches don't always fire 'resize' (ultrawide alt+enter): check every frame
    if (this._size !== `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`) this.resize();
    if (this.contextLost) return;
    // the frame limiter: skip a refresh until a frame's due (paced off when the last one was due, so
    // the frames come out even)
    { const cap = this.view.fpsCap | 0;
      if (cap > 0) { const iv = 1000 / cap; if (this._capT == null || now - this._capT > iv * 2) this._capT = now - iv; if (now - this._capT < iv - 1) return; this._capT += iv; } }
    const tF = performance.now();
    if (!this.perfAcc) this.perfReset(tF);
    { const g = now - this.last, A = this.perfAcc; A.gap += g; if (g > A.worst) A.worst = g; if (g > 1000 / 45) A.spikes++;
      // a hitch: say in the log what happened in that frame (new shaders compiled, textures or meshes
      // made, the heap dropping: a garbage collection), so a stutter can be traced
      const inf = this.renderer.info, H0 = this._hPrev, hp = performance.memory?.usedJSHeapSize || 0;
      this._hPrev = { pg: inf.programs?.length || 0, tx: inf.memory.textures, ge: inf.memory.geometries, hp };
      const avg = this._gapAvg ?? g; this._gapAvg = avg + (Math.min(g, 100) - avg) * 0.05;
      if (H0 && g > Math.max(50, avg * 2.5) && this.running && !this.paused && this.last) {
        const d = this._hPrev, mb = (d.hp - H0.hp) / 1048576;
        this.logEvent(`hitch ${g.toFixed(0)} ms: shaders +${d.pg - H0.pg}, textures ${d.tx - H0.tx >= 0 ? '+' : ''}${d.tx - H0.tx}, meshes ${d.ge - H0.ge >= 0 ? '+' : ''}${d.ge - H0.ge}, heap ${mb >= 0 ? '+' : ''}${mb.toFixed(1)} MB${mb < -4 ? ' (gc)' : ''}${this._hitchNote ? ', ' + this._hitchNote : ''}`);
      }
      this._hitchNote = '';
      // the fps counter (twice a second)
      if (this.view.fpsShow) { const F = this._fpsC || (this._fpsC = { t: now, n: 0, worst: 0 }); F.n++; F.worst = Math.max(F.worst, g);
        if (now - F.t > 500) { $('fpsc').textContent = `${Math.round(F.n * 1000 / (now - F.t))} FPS  ${(1000 * (now - F.t) / F.n / 1000).toFixed(1)} ms  worst ${F.worst.toFixed(0)}`; F.t = now; F.n = 0; F.worst = 0; } } }
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.running || this.paused || this.picking || this.talk?.open || this.travelling) { /* (the inventory doesn't stop the world: you can walk with it open) */ this.windBuild = 0; if (!this.sfxOpen) this.audio.setWind?.(0); this.audio.chute?.(false); this.audio.flameLoop?.(false); this.audio.bleedTick?.(); this.audio.moveTick?.(); this.music.setRate(1); this.render(real); this.perfReset(performance.now()); return; }
    // slow motion
    const pl = this.player;
    const target = 1;   // (no slow motion: you die at full speed)
    this.timeScale += (target - this.timeScale) * Math.min(1, real * 8);
    this.audio.setRate(0.6 + 0.4 * this.timeScale);
    // wind past the mic: only after a moment of flat-out running, gone quickly once you stop (set
    // here, every frame, so nothing can leave it hanging)
    {
      // (along the ground only, and never in the first moments of a map, when a spawn can fling the body)
      const ok = this.running && !this.paused && !this.over && pl?.alive && this.sprinting && !pl.airborne && pl.state === 'active'
        && performance.now() - (this.startedAt || 0) > 1500 && Math.hypot(pl.rootVel.x, pl.rootVel.z) > 4.3 && Math.hypot(pl.rootVel.x, pl.rootVel.z) < 12;
      this.windBuild = ok ? Math.min(0.9, (this.windBuild || 0) + real) : Math.max(0, (this.windBuild || 0) - real * 4);
      const x = Math.min(1, Math.max(0, (this.windBuild - 0.15) / 0.5));
      // and on the wind of falling: hanging under the canopy, or a long free fall; out in the open
      // desert a breeze all the time, low under everything
      const live = this.running && !this.paused && !this.over && pl?.alive;
      const sp3 = pl ? Math.hypot(pl.rootVel.x, pl.vy || 0, pl.rootVel.z) : 0;
      const chuteW = live && pl.chute ? clampN(0.08 + sp3 / 70, 0, 0.3) : 0;
      const fallW = live && pl.airborne && !pl.chute && (pl.vy || 0) < -7 ? clampN((-pl.vy - 7) / 18, 0, 1) : 0;
      // (the breeze: now and then a gust picks up for a few seconds and dies away, and between them
      // there can be a minute or more of nothing)
      const G = this.gustS || (this.gustS = { next: 10 + Math.random() * 25, t: -1, dur: 0, pk: 0 });
      let amb = 0;
      if (live && this.env?.open && !pl.seat) {
        if (G.t < 0) { G.next -= real; if (G.next <= 0) { G.t = 0; G.dur = 3 + Math.random() * 6; G.pk = 0.02 + Math.random() * 0.035; } }
        else { G.t += real; const u = Math.min(1, G.t / G.dur); amb = G.pk * Math.sin(Math.PI * u) ** 2; if (u >= 1) { G.t = -1; G.next = 12 + Math.random() * 70; } }
      }
      this.audio.setWind?.(Math.max(x * x * (3 - 2 * x), chuteW, fallW, amb));
      this.audio.chute?.(!!(live && pl.chute), sp3 / 14);
      this.flameT = Math.max(0, (this.flameT || 0) - real); this.audio.flameLoop?.(!!live && this.flameT > 0);
    }
    this.music.setRate(0.6 + 0.4 * this.timeScale);
    // the car radio: on in any car (a quad has none); heard muffled outside it, fading off by 18 m
    {
      let lv = 0, mf = 1; const st = pl?.seat;
      if (st && !st.dead) { this.radioCar = st; if (st.radio) { lv = 1; mf = 0; } }   // (off till you turn it on: R)
      // otherwise the nearest radio that's on: the car you left it playing in, or someone out driving
      // with the station on (about a third of traffic): one station, so they're all on the same song
      if (pl && !(lv === 1)) {   // (switched off where you sit: the others still heard through the glass)
        let best = 0, bestMf = 1;
        // (an open top, a jeep or a convertible: nothing between you and the speakers, so clearer, louder, further)
        const hear = (v, k) => { if (!v || v.dead) return; const open = !!CAR_STYLES[v.kind]?.open || v.bike, d = Math.hypot(v.pos.x - pl.root.x, v.pos.z - pl.root.z); const l = Math.max(0, 1 - d / (open ? 30 : 18)) * k * (open ? 1.4 : 1); if (l > best) { best = l; bestMf = open ? 0.2 + 0.4 * Math.min(1, d / 30) : 1; } };
        for (const v of this.vehicles) if (v.radio && v !== st && !v.ai) hear(v, st ? 0.3 : 0.55);   // (any car you left playing)
        for (const v of this.vehicles) {
          if (v.ai?.mode !== 'traffic' && v.ai?.opts?.mode !== 'traffic') continue;
          if (v.npcRadio === undefined) v.npcRadio = Math.random() < 0.35;
          if (v.npcRadio) hear(v, 0.45);
        }
        if (best > lv) { lv = best; mf = bestMf; }
      }
      this.music.setRadio(this.running && !this.paused ? lv : 0, mf, real);
    }
    // reverb follows the space around you: low headroom (under a catwalk) is drier and darker
    if (pl) {
      let ceil = this.env.height;
      const hy = pl.rootY + 1.6;
      for (const b of this.env.near(pl.root.x, pl.root.z, 0)) if (pl.root.x > b.min.x && pl.root.x < b.max.x && (!this.env.grid || (pl.root.z > b.min.z && pl.root.z < b.max.z)) && b.min.y > hy && b.min.y < ceil) ceil = b.min.y;
      this.audio.setEnclosure(this._encl = Math.min(1, Math.max(0, (ceil - hy) / 3.5)));
    }
    const dt = real * this.timeScale;

    // looting on the move: walk off from what you're going through and it's out of reach
    if (this.inv?.open && this.inv.box && !this.inv.box.shop) {
      const B = this.inv.box, bp = B.body?.pelvis || B;
      // (a car's trunk goes where the car goes: measured from the car as it is now, and fine from the seat)
      const tv = bp.kind === 'trunk' ? this.vehicles.find(v => v.trunk === bp) : null, at = tv ? tv.pos : bp;
      const far = bp === this.hub.lockerBox ? !this.hub.inWarehouse() : tv ? pl.seat !== tv && Math.hypot(at.x - pl.root.x, at.z - pl.root.z) > tv.boxH.z + 3.2 : bp.x != null && Math.hypot(bp.x - pl.root.x, bp.z - pl.root.z) > 4.6;
      if (far) { this.inv.box = null; this.inv.render(); }
    }
    if (pl.seat) this.vehicleInput(dt); else this.playerInputFP(dt);
    // (the thinking of people far off done less often, on the time saved up: past 60 m every other frame,
    // past 120 m every fourth. Their bodies still move every frame; only the deciding is thinned out)
    { const px = pl.root.x, pz = pl.root.z, F = this._bF = (this._bF || 0) + 1;
      for (const b of this.brains) {
        const c = b.c, d2 = c?.pelvis ? (c.pelvis.x - px) ** 2 + (c.pelvis.z - pz) ** 2 : 0, every = d2 > 14400 ? 4 : d2 > 3600 ? 2 : 1;
        b._acc = (b._acc || 0) + dt;
        if (every === 1 || (F + (b._ph ??= Math.floor(Math.random() * 4))) % every === 0) { const t = b._acc; b._acc = 0; b.update(Math.min(t, 0.1)); }
      } }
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
    if (this.vehicles.length) this.updateVehicles(dt);
    const tB = performance.now();
    this.blood.update(dt, this.camera);
    this.perfAcc.physics += tB - tP; this.perfAcc.blood += performance.now() - tB;
    this.gunfire.update(dt);
    this.fixtures?.update(dt); this.lamps?.update(dt); this.breakables?.update(dt); this.tlights?.update(dt); this.farCullTick(dt); this.charLod(dt); this.lootMarks(); this.debris.update(dt); this.glass.update(dt);
    this.fx.update(dt);
    this.updateTriggers(dt);
    this.updateLoose(dt); this.updateCasings(dt); this.updateBloodSounds(dt);
    this.updateMedkits(dt);
    for (const pr of this.props) pr.update(dt);
    if (!this.rules) this.updatePickups(dt);   // (out in the world they can't be picked up off the ground: no glow, no ammo boxes)

    // waves (the open map has none: just who's posted about the places, see updateOpen)
    if (this.env.open) { this.dayNight?.update(dt, this.camera); this.audio.skyCraft?.(this.dayNight?.traffic?.sounds || []); this.wx = this.weather?.update(dt, this.camera, this) || null; if (this.career && this.dayNight) this.career.time = this.dayNight.t; if (this.dayNight && this.env.winLitMat) this.env.winLitMat.emissiveIntensity = (0.15 + this.dayNight.night * 1.6) * (this.env.city ? 0.6 : 1); if (this.dayNight) this.nightLights?.update(dt, this.dayNight.night, this.camera, this.renderer, this.lightMovers());
      // what wet blood mirrors is the sky: by night there's next to nothing to mirror
      if (this.dayNight && (this._bloodLT = (this._bloodLT || 0) - dt) <= 0) { this._bloodLT = 0.5; const k = BLOOD_ENV.k * (1 - 0.85 * this.dayNight.night); this.blood?.group?.traverse(o => { if (o.material?.envMap) o.material.envMapIntensity = k; }); } this.updateOpen(dt); this.ambTick(dt); this.hub.update(dt); this.phone?.update(real); if ((this._cullT = (this._cullT || 0) + dt) > 0.2) { this._cullT = 0; this.cullTick(); } }
    else if (this.env.experimental) { /* (no waves: you bring them in yourself) */ }
    else if (this.spawnQueue.length) {
      this.spawnTimer -= dt;
      const alive = this.characters.filter(c => !c.isPlayer && c.alive && c.conscious).length;
      const cap = Math.min(9, 3 + this.wave);
      if (this.spawnTimer <= 0 && alive < cap) { this.spawn(this.spawnQueue.shift()); this.spawnTimer = rand(2.5, 4.5); }
    } else if (pl.alive && this.threats() === 0) {
      this.waveClearT += real;
      if (this.waveClearT > 1 && !this.clearSaid) { this.clearSaid = true; this.announce('CLEAR'); }
      if (this.waveClearT > 4.5) { this.waveClearT = 0; this.clearSaid = false; this.nextMap(); }
    }
    if (this.over) { this.overTime += real; if (this.overTime > DEATH_T && !this.deathCut) { this.deathCut = true; $('blackout').style.display = 'block'; this.audio.deathCut(); } if (this.overTime > DEATH_T + 1.2) { $('gameover').style.display = 'flex'; $('final').textContent = this.deathNote || `wave ${this.wave} · ${this.stats.kills} kills · ${this.stats.headshots} headshots · ${this.stats.severed} limbs`; } }

    // heartbeat audio when the player is losing blood
    if (pl.alive) {
      const beat = Math.floor(pl.heartPhase);
      if (beat !== this.lastBeat) { this.lastBeat = beat; const loss = 1 - pl.blood / pl.bloodMax; if (loss > 0.2) this.audio.play('heart', Math.min(1, (loss - 0.2) * 3)); }
    }
    this.audio.listener = pl.root;
    this.audio.reap?.();
    { const cp = this.camera.position, E = this.audio.ear || (this.audio.ear = {}); E.x = cp.x; E.y = cp.y; E.z = cp.z; E.yaw = this.look.yaw; }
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
      } else if (pt.sp) pt.p.copy(pt.sp);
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
    // leaning: the shoulders go over with the head (not left standing over the feet while the gun
    // leans out, squeezing the arms together), tipped with it, the side leant to going down
    const lean = this.leanAmt || 0, tip = (this.leanShown || 0) * 0.2 * 0.19 * sc;
    const bx = pl.root.x + right.x * lean * 0.9, bz = pl.root.z + right.z * lean * 0.9, by = shY - 0.06 * Math.abs(this.leanShown || 0);
    const a = pl.fpAim;
    // a handgun canted over takes the wrists and elbows round with it (a rifle's support hand is out on
    // the barrel's own line, so its arms follow already)
    const one = !w.twoHanded && !w.melee, rollK = one ? (pl.fpRoll || 0) : 0;
    const ik = (si, ei, hi, l1, l2, side) => {
      const S = p[si].p, Hh = p[hi].p, E = p[ei].p;
      _fd.subVectors(Hh, S);
      let d = _fd.length();
      const max = (l1 + l2) * 0.995;
      if (d > max) { S.addScaledVector(_fd, (d - max) / d); _fd.subVectors(Hh, S); d = max; }
      d = Math.max(d, Math.abs(l1 - l2) + 1e-3, 1e-3);
      _fd.multiplyScalar(1 / d);
      // (near full stretch the bend is twitchy: a hair's move of the hand swings the elbow about; the
      // last stretch is eased so the elbow always keeps a little give)
      const dk = d > max * 0.86 ? max * (0.86 + 0.1 * (1 - Math.exp(-(d / max - 0.86) / 0.1))) : d;
      const x = (l1 * l1 - l2 * l2 + dk * dk) / (2 * dk) * (d / dk), h = Math.sqrt(Math.max(0, l1 * l1 - ((l1 * l1 - l2 * l2 + dk * dk) / (2 * dk)) ** 2));
      // elbows hang down and a little out
      _fp.set(0, -1, 0).addScaledVector(right, 0.55 * side).addScaledVector(fwd, -0.2);
      if (rollK) _fp.applyAxisAngle(a, rollK * 0.9);
      _fp.addScaledVector(_fd, -_fp.dot(_fd));
      if (_fp.lengthSq() < 1e-6) _fp.copy(right).multiplyScalar(side);
      _fp.normalize();
      E.copy(S).addScaledVector(_fd, x).addScaledVector(_fp, h);
    };
    // gun arm
    p[P.RSH].p.set(bx, by - tip, bz).addScaledVector(right, 0.19 * sc).addScaledVector(fwd, -0.02 * sc);
    p[P.RHA].p.copy(pl.fpHand);
    ik(P.RSH, P.REL, P.RHA, pl._armLen[0], pl._armLen[1], 1);
    // off arm
    if (!armOk(0) || p[P.LHA].detached) return;
    p[P.LSH].p.set(bx, by + tip, bz).addScaledVector(right, -0.19 * sc).addScaledVector(fwd, -0.02 * sc);
    const freeL = !pl.clutch;
    const both = freeL && (w.twoHanded || (w.melee ? pl.twoHandMelee : pl.twoHand) || (pl.focus || 0) > 0.3);
    const up = _fu.crossVectors(right, a).normalize();   // the gun's own up
    const LH = p[P.LHA].p;
    // (the support hand cups the grip from below and to the side: it goes round with the cant)
    const upR = _rv3.copy(up).applyAxisAngle(a, rollK), rtR = _rv4.crossVectors(a, upR).normalize();
    if (both && w.melee) LH.copy(pl.fpHand).addScaledVector(a, w.invisible ? -0.04 * sc : -0.1 * sc).addScaledVector(right, -0.04 * sc);
    else if (both && w.twoHanded) LH.copy(pl.fpHand).addScaledVector(a, 0.28 * sc).addScaledVector(up, -0.025 * sc);
    else if (both) LH.copy(pl.fpHand).addScaledVector(a, 0.03 * sc).addScaledVector(upR, -0.035 * sc).addScaledVector(rtR, -0.03 * sc);
    else LH.copy(p[P.LSH].p).addScaledVector(fwd, 0.12 * sc).addScaledVector(right, 0.03 * sc).add(_fd.set(0, -(pl._armLen[2] + pl._armLen[3]) * 0.85, 0));
    // mantling: the off hand plants on the edge, left of where you're going over
    const M = pl.mantle, me = this.mantleA?.e || 0;
    if (M && me > 0.02 && freeL) LH.lerp(_fd.set(M.ex + M.dx * 0.5 + M.dz * 0.14, M.top + 0.04, M.ez + M.dz * 0.5 - M.dx * 0.14), me);
    this.reloadHand(pl, LH, a, up, right, fwd, sc, freeL);
    if (this.smoke && this.cigLift > 0.001 && this.cigGrip && freeL) {
      this.camera.updateMatrixWorld();
      LH.lerp(_fd.copy(this.cigGrip).applyMatrix4(this.camera.matrixWorld), this.cigLift);
    }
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
    this._realDt = real;
    { const a = Math.min(1, Math.max(0, this.acc / H)); for (const v of this.vehicles) v.sync(a); }
    // a door someone died behind: blood seeping out along the bottom of it and dripping off the sill,
    // heavy at first, tailing off over half a minute
    for (const v of this.vehicles) if (v.bleeds?.length) {
      for (const b of v.bleeds) {
        const bd = real * this.timeScale; b.t -= bd; const k = Math.max(0, b.t / 30); b.acc += bd * (4 + 30 * k * k);
        while (b.acc > 1) {
          b.acc -= 1;
          const w = v.toWorld(_v.set(b.side * ((v.def.pbox?.[0] ?? 0.86) + 0.03), -0.12, b.z + (Math.random() - 0.3) * 0.7), new THREE.Vector3());
          const ox = w.x - v.pos.x, oz = w.z - v.pos.z, L = Math.hypot(ox, oz) || 1;
          this.blood.emit(w.x, w.y, w.z, ox / L * 0.25 + (Math.random() - 0.5) * 0.1, -0.2, oz / L * 0.25 + (Math.random() - 0.5) * 0.1, 0.02 + 0.025 * k * Math.random());
        }
      }
      v.bleeds = v.bleeds.filter(b => b.t > 0);
    }
    // (the drive-by gun held in the hand where the hand's drawn, between physics steps, not where it was last step: no jitter)
    if (this.dbGun?.visible && pl.seat && this.dbHand != null) { const h = pl.particles[this.dbHand].p; this.dbGun.position.copy(h); this.dbGun.lookAt(_v.copy(h).add(this.dbDir)); }
    this.placeLamps();
    if (this.running && pl.seat) { this.renderVehicle(real); return; }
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
    const opt = pl.weapon?.optic;
    const fov = baseFov * (1 - (opt ? (opt.type === 'scope' ? 0.08 : 0.04) : 0.2) * this.ads) + 5 * (this.sprintAmt || 0);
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
        // sprinting: it's thrown about (hard bounce on every footfall, rolling, juddering)
        const sp = (this.sprintAmt || 0) * mv * (this.view.shake ? 1 : 0.45);
        const jt = st * 0.55, jx = Math.sin(jt * 1.7) * 0.5 + Math.sin(jt * 3.9 + 1.1) * 0.3 + Math.sin(jt * 7.3 + 2.2) * 0.2, jy = Math.sin(jt * 1.3 + 0.6) * 0.5 + Math.sin(jt * 4.4 + 2.5) * 0.3 + Math.sin(jt * 8.1) * 0.2;
        cam.rotation.z = Math.sin(bt) * (0.014 + 0.07 * sp) * mv + jx * 0.02 * sp;
        cam.rotation.x += Math.abs(Math.cos(bt)) * (0.01 + 0.06 * sp) * mv - Math.pow(Math.abs(Math.sin(bt)), 8) * 0.035 * sp + jy * 0.025 * sp;
        cam.rotation.y += Math.sin(bt * 0.5) * (0.004 + 0.045 * sp) * mv + jx * 0.02 * sp;
        cam.position.y += -Math.abs(Math.sin(bt)) * 0.05 * sp + 0.025 * sp;
        cam.rotation.z -= (this.leanShown || 0) * 0.2;
        // mantling: the view dips toward the edge and tilts with the effort
        { const me = this.mantleA?.e || 0; if (me > 0.001) { cam.rotation.x -= 0.6 * me; cam.rotation.z += 0.06 * me; } }
      }
      // under a canopy: the view swings out and rolls into a turn, tips forward in a dive; V puts
      // the camera out behind (first person by default)
      if (pl.chute) {
        const C = pl.chute; cam.rotation.z -= C.bank * 0.75; cam.rotation.x += (C.tilt || 0) * 0.4;
        if (this.chuteCam) {
          _v.set(0, 0.25, 1).applyQuaternion(cam.quaternion);
          cam.position.addScaledVector(_v, 7.5); cam.position.y += 1.2;
          this.thirdPerson = true;
        }
      } else this.chuteCam = 0;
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
            const ang = ((w.spread || 0) * (1 - 0.55 * (pl.focus || 0)) * (this.fpFiring || 0) + (this.fpHeat || 0)) * (1 - (this.adsK?.spread ?? 0.3) * this.ads);
            gap = Math.tan(ang) / Math.tan(cam.fov * Math.PI / 360) * window.innerHeight / 2;
          }
          // eased, so the brackets breathe with the spread instead of twitching frame to frame
          this.xGap = this.xGap == null ? gap : this.xGap + (gap - this.xGap) * Math.min(1, real * (gap > this.xGap ? 22 : 9));
          this.drawXhair(this.xGap, w.melee);
        }
      }
      // (none while the gun's carried low: only up, or when there's something to search under it)
      if ((this.fpLow || 0) > 0.5 && !this._lootCls) show = false;
      x.style.display = show ? 'block' : 'none';
      d.style.display = 'none';
    } else {
      // dead: still first person, the camera strapped to the chest going down with the body,
      // looking wherever the chest faces
      this.thirdPerson = false;
      this.deathCamT = (this.deathCamT || 0) + real;
      const q = pl.particles, nk = q[P.NECK].p, pv = q[P.PELV].p, ls = q[P.LSH].p, rs = q[P.RSH].p;
      const up = _dUp.subVectors(nk, pv).normalize(), rt = _dRt.subVectors(rs, ls);
      rt.addScaledVector(up, -rt.dot(up)).normalize();
      const fw = _dFw.crossVectors(up, rt).normalize();
      _v.copy(nk).lerp(pv, 0.3).addScaledVector(fw, 0.13).addScaledVector(up, 0.02);
      _dM.makeBasis(rt, up, _dBk.copy(fw).negate());
      _dQ.setFromRotationMatrix(_dM);
      // (eased in from where the living view left off, then held tight to the body)
      const ke = Math.min(1, this.deathCamT * 3);
      cam.position.lerp(_v, Math.min(1, real * (6 + 24 * ke))); cam.quaternion.slerp(_dQ, Math.min(1, real * (5 + 15 * ke)));
      // (the jolt as you hit the ground)
      if (this.shake > 0.01 && this.view.shake) { const st = (this.shakeT = (this.shakeT || 0) + real * 38); cam.rotateX(Math.sin(st * 1.13) * this.shake * 0.05); cam.rotateY(Math.sin(st + 1.7) * this.shake * 0.05); }
      this.shake = Math.max(0, this.shake - real * 2.5);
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

  // riding: the vehicle camera (third person at three distances, or first person: see VehicleCam)
  renderVehicle(real) {
    const pl = this.player, cam = this.camera, v = pl.seat;
    const baseFov = Math.min(120, (this.view.fov || FP_FOV) + (this.bodycamOn() ? 20 : 0));
    if (Math.abs(cam.fov - baseFov) > 0.01) { cam.fov = baseFov; cam.updateProjectionMatrix(); }
    const locked = document.pointerLockElement === $('c');
    const dx = locked ? this.lookDX : this.freeDX, dy = locked ? this.lookDY : this.freeDY;
    this.lookDX = this.lookDY = this.freeDX = this.freeDY = 0;
    // on the technical's gun: the mouse swings it, and you look down it
    if (v.gunner === pl) {
      v.aimGun(-dx * FP_SENS, -dy * FP_SENS);   // (the map open or not: you can still look about)
      const G = this._gv || (this._gv = [0, 0, 0, 0, 0].map(() => new THREE.Vector3()));
      const eye = G[0], dir = G[1];
      v.gunView(eye, dir);
      const upv = G[2].set(0, 1, 0).applyQuaternion(v.mesh.quaternion), rt = G[3].crossVectors(dir, upv).normalize(), up2 = G[4].crossVectors(rt, dir);
      cam.position.copy(eye); cam.quaternion.setFromRotationMatrix(_rmG.makeBasis(rt, up2, dir.clone().negate()));
      if (this.shake > 0.01 && this.view.shake) { const st = (this.shakeT = (this.shakeT || 0) + real * 38); cam.rotateX(Math.sin(st * 1.13) * this.shake * 0.02); cam.rotateY(Math.sin(st + 1.7) * this.shake * 0.02); }
      this.shake = Math.max(0, this.shake - real * 2.5);
      _v.set(0, 0, -1).applyQuaternion(cam.quaternion); this.look.yaw = Math.atan2(-_v.x, -_v.z);
      this.thirdPerson = false;
      document.body.classList.toggle('ingame', this.running && !this.paused && !this.over);
      $('xhair').style.display = 'none'; $('dot').style.display = this.view.reticle ? 'block' : 'none';
      this.laser.visible = false; this.aimDot.visible = false;
      this.vmLayers(false); this.bodycamTick(real); this.draw(); this.hud(real); this.smoothPose(false);
      return;
    }
    // the minicopter: the mouse flies it (unless the right button's held: then it looks round)
    let fly = false;
    if (v.kind === 'heli' && !this.pda.open) {
      fly = !this.focusHeld;
      if (fly) {
        // the mouse turns the machine (radians per pixel): mouse forward, nose down; sideways, roll
        const C = v.cmd || (v.cmd = { p: 0, r: 0, idle: 9, lock: false }), k = 0.0032;
        C.p += (this.view.invFly ? dy : -dy) * k; C.r += dx * k;
        if (Math.abs(dx) + Math.abs(dy) > 0.01) C.idle = 0;
      }
    }
    const f = fly ? this.vcam.update(real, v, 0, 0, cam, this.env, FP_SENS, fly) : this.vcam.update(real, v, dx, dy, cam, this.env, FP_SENS);
    this.thirdPerson = f < 0.5;
    // knocks shake it
    if (this.shake > 0.01 && this.view.shake) { const st = (this.shakeT = (this.shakeT || 0) + real * 38); cam.rotateX(Math.sin(st * 1.13) * this.shake * 0.03); cam.rotateY(Math.sin(st + 1.7) * this.shake * 0.03); }
    this.shake = Math.max(0, this.shake - real * 2.5);
    // (the look, for when you get off and for the sound's sense of left and right)
    _v.set(0, 0, -1).applyQuaternion(cam.quaternion); this.look.yaw = Math.atan2(-_v.x, -_v.z);
    document.body.classList.toggle('ingame', this.running && !this.paused && !this.over);
    $('xhair').style.display = 'none'; $('dot').style.display = 'none';
    this.laser.visible = false; this.aimDot.visible = false;
    this.vmLayers(false);
    this.bodycamTick(real);
    this.draw();
    this.hud(real);
    this.smoothPose(false);
  }

  // ---- bodycam: the first-person view through a cheap chest camera recording to tape. The scene
  // is drawn into an HDR target, then one full-screen pass does the lot: fisheye lens, colour
  // fringing, low resolution with fake compression blocks, line wobble, scanlines, grain, a washed-out
  // grade and dark corners (it does the tone mapping itself, so colours match the normal view)
  // the sound test room (title screen): a labelled button for every sound, played the way the game plays it
  setupSoundRoom() {
    const room = $('sfxroom'), grid = $('sfxgrid'), A = this.audio;
    this.sfxMic = true;
    const groups = { ...SOUND_LIST,
      'FOLEY (recorded, a different piece each time)': ['foley:cloth', 'foley:metal', 'foley:pistol', 'foley:holster', 'foley:stock'],
      'CASINGS': ['casing:hard', 'casing:soft', 'casing:wood', 'casing:wall', 'casing:hull'],
      'FOOTSTEPS (walk / run)': ['concrete', 'grass', 'carpet', 'wood', 'sand', 'snow', 'water'].flatMap(k => ['walk:' + k, 'run:' + k]).concat(['walk:swim']),
      'LOOPS': ['wind', 'parachute'] };
    let last = null, loop = 0, windOn = false;
    const fire = (name) => {
      A.init(); A.ctx?.resume?.();
      if (name === 'wind') {
        windOn = !windOn; A.setWind(windOn ? 1 : 0); $('sfxlast').textContent = 'wind ' + (windOn ? 'on' : 'off');
        return;
      }
      if (name === 'parachute') {   // open it, fly six seconds, land
        A.chute(true, 0.6); $('sfxlast').textContent = 'parachute'; clearTimeout(this._chuteT);
        const iv = setInterval(() => A.chute(true, 0.6), 200);
        this._chuteT = setTimeout(() => { clearInterval(iv); A.chute(false); }, 6000);
        return;
      }
      last = name; $('sfxlast').textContent = '▶ ' + name;
      const t = A.ctx.currentTime;
      if (/^(splash|drip|spurt|pool):/.test(name)) { const [k, g] = name.split(':'); A.play(k, 1, null, g); }
      else if (name.startsWith('loop:')) {   // a bleeding loop: three seconds of it
        const [, kind, g] = name.split(':'), id = {}, t0 = performance.now();
        const iv = setInterval(() => { if (performance.now() - t0 > 3000) { clearInterval(iv); return; } A.bleed(id, { x: 0, y: 0, z: 0 }, 1, kind, g); A.bleedTick(); }, 50);
      }
      else if (name.startsWith('walk:')) A.play('footwalk', 1, null, name.slice(5));
      else if (name.startsWith('run:')) A.play('footrun', 1, null, name.slice(4));
      else if (name === 'foley:cloth') A.cloth(t, 0.4, 0.4);
      else if (name === 'foley:metal') A.metal(t, 0.4);
      else if (name.startsWith('foley:')) A.metal(t, 0.4, 'handling_' + name.slice(6));
      else if (name.startsWith('casing:')) A.casing(null, name === 'casing:hull' ? 'hard' : name.slice(7), 3, name === 'casing:hull');
      else if (name.startsWith('ric:')) A.play('ric', 1, null, +name.slice(4));
      else if (name.startsWith('crash:')) A.play('crash', 1, null, { tier: name.slice(6) });
      else if (name.startsWith('flyby:')) A.flyby(null, null, name.slice(6), 1);
      else A.play(name, 1);
    };
    for (const [g, names] of Object.entries(groups)) {
      const row = document.createElement('div'); row.className = 'grp';
      row.innerHTML = `<b>${g}</b>`;
      for (const n of names) {
        const b = document.createElement('button'); b.className = 'alt'; b.textContent = n.startsWith('ric:') ? 'ric ' + (+n.slice(4) + 1) : n.replace(/^(gear|step|foley|casing):/, '').replace(/^loop:(\w+):(\w+)/, '$1 loop $2').replace(/^(splash|drip|spurt|pool):/, '$1 ').replace(/^(walk|run):(.*)/, '$2 $1');
        b.title = n; b.addEventListener('click', () => fire(n)); row.appendChild(b);
      }
      grid.appendChild(row);
    }
    const mic = () => { $('sfxmic').textContent = 'BODYCAM MIC: ' + (this.sfxMic ? 'ON' : 'OFF'); };
    $('sfxmic').addEventListener('click', () => { this.sfxMic = !this.sfxMic; mic(); });
    $('sfxloop').addEventListener('click', () => {
      if (loop) { clearInterval(loop); loop = 0; } else loop = setInterval(() => { if (last && room.style.display !== 'none') fire(last); }, 900);
      $('sfxloop').textContent = 'REPEAT: ' + (loop ? 'ON' : 'OFF');
    });
    window.addEventListener('keydown', (e) => { if (room.style.display !== 'none' && last && /^[0-9 ]$/.test(e.key)) { e.preventDefault(); fire(last); } });
    $('sfxbtn').addEventListener('click', () => { A.init(); room.style.display = 'flex'; this.sfxOpen = true; });
    $('sfxclose').addEventListener('click', () => {
      room.style.display = 'none'; this.sfxOpen = false; if (windOn) { windOn = false; A.setWind(0); }
      if (loop) { clearInterval(loop); loop = 0; $('sfxloop').textContent = 'REPEAT: OFF'; }
    });
  }
  // (the way the game is seen, except driving in third person, where it's off unless you turn it on)
  bodycamOn() { if (this.view.nocam) return false; const v = this.player?.seat; return !(v && this.vcam && this.vcam.fp < 0.5 && !this.view.carcam); }
  bodycamPass(bw, bh, clean = false) {
    let P = this.postFx;
    if (!P) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { clean: { value: 0 }, tDiffuse: { value: null }, res: { value: new THREE.Vector2(1, 1) }, src: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, hurt: { value: 0 }, mb: { value: new THREE.Vector3() }, keep: { value: new THREE.Vector3(0.5, 0.5, 0) }, boxes: { value: Array.from({ length: CENSOR_MAX }, () => new THREE.Vector4()) }, nBox: { value: 0 } },
        depthTest: false, depthWrite: false,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `
          uniform float clean; uniform sampler2D tDiffuse; uniform vec2 res; uniform vec2 src; uniform float time; uniform float hurt; uniform vec4 boxes[${CENSOR_MAX}]; uniform int nBox; uniform vec3 mb; uniform vec3 keep; varying vec2 vUv;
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
          // motion blur: the camera's turn over the exposure, smeared along (mb.xy: the shift in
          // picture units, mb.z: the roll); a jittered start keeps the steps from banding
          vec3 tap(vec2 uv){
            if (abs(mb.x) + abs(mb.y) + abs(mb.z) < 0.0006) return texture2D(tDiffuse, uv).rgb;
            vec2 c = uv - 0.5;
            vec2 v = mb.xy + mb.z * vec2(-c.y * res.y / res.x, c.x * res.x / res.y);
            // (the car you're driving, from behind: it turns with the camera, so it isn't smeared)
            if (keep.z > 0.0) { vec2 kd = (uv - keep.xy) * vec2(res.x / res.y, 1.0); v *= smoothstep(keep.z, keep.z * 1.7, length(kd)); }
            float j = hash(gl_FragCoord.xy + fract(time)) - 0.5;
            vec3 a = vec3(0.0);
            for (int i = 0; i < 7; i++) a += texture2D(tDiffuse, clamp(uv + v * ((float(i) + 0.5 + j) / 7.0 - 0.5), 0.001, 0.999)).rgb;
            return a / 7.0;
          }
          void main(){
            vec2 uv = vUv;
            // (no bodycam, only the motion blur: the picture as it is, smeared, censored if that's on)
            if (clean > 0.5) {
              vec2 d0 = uv; bool cz = false;
              for (int i = 0; i < ${CENSOR_MAX}; i++) { if (i >= nBox) break; vec4 b = boxes[i]; if (d0.x > b.x && d0.x < b.z && d0.y > b.y && d0.y < b.w) { cz = true; break; } }
              if (cz) { float B = src.y / 80.0; d0 = (floor(d0 * src / B) + 0.5) * B / src; }
              vec3 c0 = toneMapping(tap(d0)); gl_FragColor = vec4(linearToOutputTexel(vec4(c0, 1.0)).rgb, 1.0); return;
            }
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
            // (badly hurt, the camera's starved: bigger blocks, coarser steps, more of the colour smeared)
            float bs = 8.0 + 8.0 * hurt;
            vec2 sp = d * src, bc = (floor(sp / bs) + 0.5) * bs / src, q4 = bs * 0.31 / src;
            vec3 b0 = tap(bc + vec2(-q4.x, -q4.y)), b1 = tap(bc + vec2(q4.x, -q4.y)), b2 = tap(bc + vec2(-q4.x, q4.y)), b3 = tap(bc + vec2(q4.x, q4.y));
            vec3 bm = (b0 + b1 + b2 + b3) * 0.25;
            float lb = luma(bm), lp = luma(col);
            float busy = clamp((abs(luma(b0) - luma(b3)) + abs(luma(b1) - luma(b2))) / max(0.02, lb) * 1.5, 0.0, 1.0);
            float h1 = min(hurt, 1.0);
            float l = mix(lb + (lp - lb) * 0.35 * max(0.0, 1.0 - 0.45 * hurt), lp, busy * max(0.0, 1.0 - 0.4 * hurt));
            float st = max(0.004, lb * (0.09 + 0.16 * hurt)); l = floor(l / st + 0.5) * st;
            // (half the colour is the pixel's own: all of it from the block turns a thin red line grey
            // and smears its red into squares round it)
            vec3 ch = mix(bm - vec3(lb), col - vec3(lp), max(0.0, 0.5 - 0.2 * hurt)) * 0.95;
            // (kept in proportion to the brightness: a block holding a light would otherwise push its
            // darker pixels' colour below zero and they'd come out navy)
            col = max(vec3(l) + clamp(ch, vec3(-0.8 * l), vec3(1.5 * l + 0.02)), vec3(0.0));
            col = toneMapping(col);
            col = linearToOutputTexel(vec4(col, 1.0)).rgb;
            // grade: drained, lifted blacks, a little green, a little contrast
            float gl = luma(col);
            col = mix(vec3(gl), col, 0.92 + 0.35 * h1) * vec3(0.97, 1.02, 0.95);
            col = (col - 0.5) * 1.12 + 0.5;
            col = col * 0.97 + 0.035;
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
    // a cheap camera: about 720 lines, whatever the screen (down to 360 as your health runs out)
    // (and dying, on down toward 180)
    const lines = clean ? bh : 720 - 90 * Math.round((this.hurtFx || 0) * 4) - 60 * Math.round((this.deathFx || 0) * 3);   // (clean: the screen's own size)
    const k = Math.min(1, lines / bh), rw = Math.max(64, Math.round(bw * k)), rh = Math.max(64, Math.round(bh * k));
    if (!P.rt || P.rt.width !== rw || P.rt.height !== rh || P.rtClean !== clean) {
      P.rt?.dispose(); P.rtClean = clean;
      P.rt = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, depthBuffer: true, samples: clean ? 4 : 0 });   // (clean: smoothed edges, as the screen has)
      P.mat.uniforms.tDiffuse.value = P.rt.texture;
    }
    P.mat.uniforms.clean.value = clean ? 1 : 0;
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
      const loose = c.particles.filter(p => p.detached && !p.gone).map(p => p.p);
      while (loose.length) {
        const seed = loose.pop(), clump = [seed];
        for (let i = loose.length - 1; i >= 0; i--) if (loose[i].distanceTo(seed) < 0.7) clump.push(loose.splice(i, 1)[0]);
        box(clump);
      }
    }
    // through a scope: the same bodies, boxed in the scope's own magnified picture, then carried
    // through the lens onto the screen (and kept inside the eyepiece)
    const S = this.scopeView, sc = this.scopeCam;
    if (S?.live > 0.3 && sc) {
      sc.updateMatrixWorld(); const Ps = sc.projectionMatrix.elements, kxs = Ps[0], kys = Ps[5];
      const toScreen = (ax, ay, o) => {   // a point on the eyepiece (-1..1 across) -> screen ndc
        _v.copy(S.ax).addScaledVector(S.rt, ax * S.tanRho).addScaledVector(S.up, ay * S.tanRho).add(_v3c).project(cam);
        o[0] = _v.x; o[1] = _v.y;
      };
      const c0 = [0, 0], c1 = [0, 0];
      const sbox = (pts) => {
        let x0 = 2, y0 = 2, x1 = -2, y1 = -2, front = 0, dist = 1e9, seen = false;
        for (const p of pts) {
          const depth = -_v.copy(p).applyMatrix4(sc.matrixWorldInverse).z;
          if (depth < 0.05) continue;
          _v.copy(p).project(sc); front++;
          const R = 0.16, rx = R * kxs / depth, ry = R * kys / depth;
          x0 = Math.min(x0, _v.x - rx); x1 = Math.max(x1, _v.x + rx); y0 = Math.min(y0, _v.y - ry); y1 = Math.max(y1, _v.y + ry);
          _dir.subVectors(p, sc.position); const L = _dir.length(); dist = Math.min(dist, L);
          if (!seen && L > 1e-3) { _dir.multiplyScalar(1 / L); const h = env.raycast(sc.position, _dir, L); if (!h || h.t > L - 0.15) seen = true; }
        }
        if (!front || !seen || x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) return;
        // (the picture's x runs the other way across the eyepiece: see the scope shader)
        toScreen(-Math.max(-1, x0), Math.max(-1, y0), c0); toScreen(-Math.min(1, x1), Math.min(1, y1), c1);
        const bx0 = Math.min(c0[0], c1[0]), bx1 = Math.max(c0[0], c1[0]), by0 = Math.min(c0[1], c1[1]), by1 = Math.max(c0[1], c1[1]);
        boxes.push({ dist: dist * 0.01, b: [bx0 * 0.5 + 0.5, by0 * 0.5 + 0.5, bx1 * 0.5 + 0.5, by1 * 0.5 + 0.5] });   // (first in line)
      };
      for (const c of this.characters) {
        if (c.removed) continue;
        if (!c.alive) sbox(c.particles.filter(p => !p.detached).map(p => p.p));
        const loose = c.particles.filter(p => p.detached && !p.gone).map(p => p.p);
        while (loose.length) {
          const seed = loose.pop(), clump = [seed];
          for (let i = loose.length - 1; i >= 0; i--) if (loose[i].distanceTo(seed) < 0.7) clump.push(loose.splice(i, 1)[0]);
          sbox(clump);
        }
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
    this.audio.setBodycam?.(on || (this.sfxOpen && this.sfxMic));   // (the sound test hears it through the same mic)
    if (!on) return;
    const now = new Date(), sec = Math.floor(now.getTime() / 1000);
    if (sec !== this._osdSec) {
      this._osdSec = sec;
      const z = (n) => String(n).padStart(2, '0');
      const [gh, gm] = this.dayNight ? this.dayNight.clock() : [now.getHours(), now.getMinutes()];   // (the open maps: their own time of day)
      const dt = `${now.getFullYear()}-${z(now.getMonth() + 1)}-${z(now.getDate())} ${z(gh)}:${z(gm)}:${z(now.getSeconds())}`;
      osd.innerHTML = `<span class="rec">${sec % 2 ? '●' : '&nbsp;'} REC</span><br>${dt}<br>UNIT 4471-B · CAM 2`;
    }
  }

  // draw over the whole of whatever drawing buffer the browser actually gave us (it can be smaller
  // than asked for); point sprites are sized to that buffer too
  draw() {
    const r = this.renderer, gl = r.getContext(), cv = r.domElement;
    if (r.shadowMap.enabled) { r.shadowMap.autoUpdate = true; }   // (every frame: at half rate a moving car's shadow lagged a frame behind it every other frame, and juddered)
    this.env.follow?.(this.camera.position);
    if (this.dayNight) this.dayNight.dome.position.copy(this.camera.position);
    this.nightGear();
    this.trunkTick(); this.keepMouse(); this.carTops();
    this.gpsTick();
    this.smokeTick();
    if (this.deform.on && this.player) this.deform.follow(this.player.root.x, this.player.root.z, performance.now());
    if (this.pda.open) this.pda.draw();
    const t0 = performance.now();
    const q = this.running && !this.paused && this.perfAcc && this.gpuTimer();
    const pr = r.getPixelRatio(), bw = gl.drawingBufferWidth || cv.width, bh = gl.drawingBufferHeight || cv.height;
    // (no bodycam: the pass still runs for the motion blur, clean, if that's on)
    const post = this.bodycamOn() ? this.bodycamPass(bw, bh) : this.view.mblur && this.running && !this.paused ? this.bodycamPass(bw, bh, true) : null;
    // (point sprites are sized in pixels of whatever's drawn to: the bodycam draws smaller)
    const eh = post ? post.rt.height : bh;
    if (bw !== this._bw || eh !== this._bh) {
      this._bw = bw; this._bh = eh;
      this.blood.points.material.uniforms.scale.value = eh * 0.9;
      this.fx.resize(eh);
    }
    r.setViewport(0, 0, bw / pr, bh / pr);
    this.gateLights();
    this.renderScope();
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
      u.res.value.set(bw, bh); u.time.value = performance.now() / 1000 % 1000; u.hurt.value = (this.hurtFx || 0) + 1.6 * Math.pow(this.deathFx || 0, 1.4); u.src.value.set(post.rt.width, post.rt.height);
      u.nBox.value = this.view.censor ? this.censorBoxes(u.boxes.value) : 0;
      // motion blur from how fast the camera's turning (an exposure of about a fiftieth of a second)
      {
        const cam = this.camera, M = this.mbState || (this.mbState = { x: cam.rotation.x, y: cam.rotation.y, z: cam.rotation.z, t: performance.now() });
        const now = performance.now(), fdt = Math.max(0.004, (now - M.t) / 1000);
        const dx = cam.rotation.x - M.x, dy = Math.atan2(Math.sin(cam.rotation.y - M.y), Math.cos(cam.rotation.y - M.y)), dz = cam.rotation.z - M.z;
        M.x = cam.rotation.x; M.y = cam.rotation.y; M.z = cam.rotation.z; M.t = now;
        const on = this.view.mblur && this.running && !this.paused && fdt < 0.1 && Math.abs(dx) + Math.abs(dy) < 0.5;
        const ex = 0.02 / fdt, vs = 0.5 / Math.tan(cam.fov * Math.PI / 360);
        let mx = on ? -dy * ex * vs / cam.aspect : 0, my = on ? dx * ex * vs : 0;
        const len = Math.hypot(mx, my); if (len > 0.06) { mx *= 0.06 / len; my *= 0.06 / len; }
        u.mb.value.set(mx, my, on ? clampN(dz * ex, -0.06, 0.06) : 0);
        // (third person in a machine: where it sits on screen, and how big)
        const sv = this.player?.seat;
        if (on && sv && this.vcam && this.vcam.fp < 0.5) {
          const p = _v.copy(sv.pos); p.y += 0.6; const d = p.distanceTo(cam.position); p.project(cam);
          u.keep.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, p.z < 1 ? Math.min(0.6, (sv.radius || 2.5) * 0.75 / Math.max(1, d) / Math.tan(cam.fov * Math.PI / 360)) : 0);
        } else u.keep.value.z = 0;
      }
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
  seatGunKey() { const pl = this.player, v = pl?.seat; return v && v.rider === pl && v.kind !== 'heli' ? this.driveByGun() : null; }
  updateWeaponHud() {
    // (at the wheel, the pistol for the window is what's shown as in hand)
    const dk = this.seatGunKey(), sel = dk ? this.inventory.indexOf(dk) : this.weaponIdx; this._hudSel = sel;
    const rows = this.inventory.map((k, i) => `<div class="${i === sel ? 'sel' : ''}"><b>${i + 1}</b> ${WEAPONS[k].name}</div>`);
    if (sel < 0) rows.push('<div class="sel"><b>·</b> FISTS</div>');
    $('weapons').innerHTML = rows.join('');
  }

  hud(real) {
    const pl = this.player;
    if (!pl) return;
    const frac = pl.alive ? Math.max(0, pl.hp / pl.hpMax) : 0;
    $('hpbar').style.width = `${(frac * 100).toFixed(1)}%`;
    { const Cn = this.career, ne = $('needs'); if (ne) { ne.style.display = Cn && this.env.open ? '' : 'none'; if (Cn) { const f = Cn.food ?? 1, d = Cn.drink ?? 1, fb = $('fdbar'), db = $('dkbar'); fb.style.width = `${(f * 100).toFixed(1)}%`; db.style.width = `${(d * 100).toFixed(1)}%`; fb.style.background = f < 0.2 ? '#c84a2a' : '#b89a4a'; db.style.background = d < 0.2 ? '#c84a2a' : '#5a9ac8'; } } }
    // the tank in the vitals, ten lit cells, only while you're at the wheel of something that burns gas
    { const v = pl?.seat, on = !!(v && v.gunner !== pl && this.env.open && v.fuel !== undefined), row = $('fuelrow');
      if (row.style.display !== (on ? '' : 'none')) row.style.display = on ? '' : 'none';
      if (on) {
        const f = Math.max(0, v.fuel), n = Math.ceil(f * 10), col = f <= 0 ? '#ff4a3a' : f < 0.2 ? '#ffae3a' : '#bff0a8', key = n + col;
        const seg = $('fuseg'); if (seg._k !== key) { seg._k = key; seg.innerHTML = Array.from({ length: 10 }, (_, i) => i < n ? `<div style="flex:1;background:${col};box-shadow:0 0 5px ${col}aa,0 0 1px ${col}"></div>` : `<div style="flex:1;background:#ffffff14;border:1px solid #ffffff1a"></div>`).join(''); }
        const t = f <= 0 ? 'EMPTY' : Math.round(f * 100) + '%', fv = $('fuval'); if (fv.textContent !== t) { fv.textContent = t; fv.style.color = col; fv.style.textShadow = `0 0 6px ${col}88`; }
      } }
    this.dashTick(pl?.seat && pl.seat.rider === pl && pl.seat.kind !== 'heli' ? pl.seat : null);
    { const sb = $('stbar'), st = this.stamina ?? 1; sb.style.width = `${(st * 100).toFixed(1)}%`; sb.style.background = this.blown ? '#7a4a2a' : '#c9c3b2'; }
    $('hpbar').style.background = frac > 0.5 ? '#b3121e' : frac > 0.25 ? '#d8571a' : '#f0d020';
    $('hpval').textContent = `${Math.max(0, Math.ceil(frac * 100))}%`;
    $('hr').textContent = pl.alive ? Math.round(pl.hr) : '--';
    {
      const C = this.career, on = !!(C && this.rules);
      $('armorrow').style.display = on ? '' : 'none';
      if (on) { const a = C.armor / ARMOR_MAX; $('arbar').style.width = `${(a * 100).toFixed(1)}%`; $('arval').textContent = Math.ceil(C.armor); }
      const wl = on && this.env.open ? `$${Math.round(C.cash).toLocaleString('en-US')}` : ''; if ($('wallet')._t !== wl) { $('wallet')._t = wl; $('wallet').textContent = wl; }
      { const lv = on && this.env.open ? `LEVEL ${C.level} · ${C.toNext} MISSION${C.toNext === 1 ? '' : 'S'} TO NEXT` : ''; if ($('lvl')._t !== lv) { $('lvl')._t = lv; $('lvl').textContent = lv; } }
      // the minimap: heading up, every frame
      const mm = $('minimap'), show = this.env.open && this.running && !this.over;
      mm.style.display = show ? 'block' : 'none';
      if (show) this.pda.mini(mm);
      // (the career's kept as you go: every minute you're alive out there)
      if (on && this.env.open && pl.alive && !this.over && (this._saveT = (this._saveT || 0) + real) > 60) { this._saveT = 0; C.save(this); }
    }
    $('lowhp').textContent = pl.alive && frac < 0.25 ? 'FIND A MEDKIT' : '';
    if (this.env.open) {
      const ob = this.hub.objectiveLine(), u = this.hub.useTarget(), bx = !u && !this.inv?.open ? this.nearestContainer() : null;
      const ul = u && !this.player?.seat ? `F · ${u.label}` : bx ? `F · SEARCH ${this.containerLabel(bx)}` : '';
      if (this._lootCls !== !!bx) { this._lootCls = !!bx; document.body.classList.toggle('loot', !!bx); }
      if ($('objective')._t !== ob) { $('objective')._t = ob; $('objective').textContent = ob; }
      if ($('usehint')._t !== ul) { $('usehint')._t = ul; $('usehint').innerHTML = ul ? this.keyList(`<div>${ul}</div>`, true) : ''; }
    } else if ($('objective')._t) { $('objective')._t = ''; $('objective').textContent = ''; $('usehint').textContent = ''; $('usehint')._t = ''; }
    $('wave').textContent = this.env.open ? this.compassLine() : this.env.experimental ? 'EXPERIMENTAL' : `WAVE ${this.wave}`;
    $('kills').textContent = `${this.stats.kills} KILLS`;
    $('threats').textContent = `${this.threats()} HOSTILE`;
    const np = pl.alive && pl.state === 'active' && !this.env.open ? this.nearestPickup() : null;
    const nv = !np && pl.alive && pl.state === 'active' ? (this.trunkVehicle() || this.nearestVehicle()) : null;
    const chuteHint = pl.alive && pl.state === 'active' && pl.airborne && !pl.seat && !pl.jetpack && (pl.chute || pl.chuteHeight() > 6);
    const fc = !np && !nv && !pl.seat && !chuteHint && this.env.open && pl.alive && !this.env.experimental ? this.facingCiv() : null;
    $('prompt').style.display = np || nv || pl.seat || chuteHint || fc ? 'block' : 'none';
    $('prompt').classList.toggle('seat', !!pl.seat);   // (in a seat: down at the bottom, on a dark backing)
    {
      // (the in-car list: 10 s after you get in it fades away; it's back while R's held a second)
      if (pl.seat !== this._seatOf) { this._seatOf = pl.seat; this.seatT = 0; } else this.seatT = (this.seatT || 0) + real;
      const rHeld = this.keys.r && !this.radioScrolled && performance.now() - (this._rAt || 0) >= 1000;   // (R held a second: the list's back)
      if (rHeld) this.seatT = Math.min(this.seatT, 10);
      const op = pl.seat && !rHeld && this.seatT > 10 ? Math.max(0, 1 - (this.seatT - 10)).toFixed(2) : '';
      if ($('prompt').style.opacity !== op) $('prompt').style.opacity = op;
    }
    if (fc) { const el = $('prompt'), h = `<div>T · HAIL · Y · TAUNT${fc.npc ? ` · F · TALK TO ${fc.npc.name}` : ''}</div>`; if (el._h !== h) { el._h = h; el.innerHTML = h; } }
    if (chuteHint && !pl.seat) { const el = $('prompt'), h = `<div>SPACE · ${pl.chute ? 'CUT AWAY' : 'PARACHUTE'}${pl.chute ? ' · A/D · TURN · W · DIVE · S · FLARE · V · CAMERA' : ''}</div>`; if (el._h !== h) { el._h = h; el.innerHTML = this.keyList(h); } }
    else if (pl.seat || nv) {
      const v = pl.seat || nv, el = $('prompt');
      const gun = pl.seat && pl.seat.gunner === pl;
      const h = gun ? `<div>LMB · FIRE ${WEAPONS[v.gunKey].name} · ${v.rounds ?? 400} / 400 · F · GET OFF · G · DRIVE · M · MAP${v.heat > 0.05 ? ` · HEAT ${Math.round(v.heat * 100)}%${v.overheat ? ' · TOO HOT' : ''}` : ''}</div>`
        : pl.seat ? `<div>F · GET OFF · V · CAMERA · M · MAP${true ? ` · R · RADIO${this.music.tracks.length ? ' · HOLD R · SCROLL VOLUME · N · NEXT SONG' : ''}` : ''}${pl.seat.kind === 'heli' ? ' · RMB · LOOK' : ''}${pl.seat.gunKey ? ' · G · GUN' : ''}${pl.seat.kind !== 'heli' && pl.seat.rider === pl && this.driveByGun() ? (this.driveBy ? ` · LMB · FIRE ${WEAPONS[this.driveBy].name} ${this.ammoOf(this.driveBy).mag}/${this.ammoOf(this.driveBy).res}${this.dbReload ? ' · RELOADING' : ''}` : ' · RMB · AIM OUT THE WINDOW') : ''}</div>${this.fuelGauge(v)}`
        : this.atTrunk(v) ? `<div>HOLD F · ${trunkName(v)} · TAP F · DRIVE ${v.name}</div>${this.trunkHold ? `<!--fill ${Math.round(Math.min(1, this.trunkHold.t / 0.6) * 100)}-->` : ''}`
        : `<div>F · ${v.upright() < 0.5 ? 'TURN OVER' : v.kind === 'heli' ? 'FLY' : this.vehRole(v) === 'gun' ? 'MAN THE ' + WEAPONS[v.gunKey].name + ' ON THE' : 'DRIVE'} ${v.name}</div>`;
      const h2 = !pl.seat && this.env.open && v.fuel !== undefined ? h + this.fuelGauge(v) : h;
      if (el._h !== h2) {
        el._h = h2; let out = this.keyList(h2, !!pl.seat);
        // (holding a key: its cap fills up as it's held)
        const fm = /<!--fill (\d+)-->/.exec(h2); if (fm) out = out.replace('<kbd>', `<kbd class="kfill" style="--p:${fm[1]}%">`);
        el.innerHTML = out;
      }   // (in a seat: one line along the bottom; on foot: a list)
    } else if (np) {
      const txt = np.weapon.magSize && this.inventory.includes(np.weapon.key) ? `G · TAKE AMMO · ${np.weapon.name}` : `G · PICK UP ${np.weapon.name}`;
      const ic = this.weaponIcon(np.weapon), el = $('prompt'), h = `${ic ? `<img src="${ic}" alt="">` : ''}<div>${txt}</div>`;
      if (el._h !== h) { el._h = h; el.innerHTML = this.keyList(h, true); }
    }
    // ammo
    {
      const dk = this.seatGunKey(), w = dk ? this.gunDef(dk) : pl.weapon, el = $('ammo');
      { const sel = dk ? this.inventory.indexOf(dk) : this.weaponIdx; if (sel !== this._hudSel) this.updateWeaponHud(); }
      if (pl.alive && (pl.hasGun || dk) && w?.magSize) {
        const A = this.ammoOf(w.key), low = A.mag <= Math.max(1, Math.floor(w.magSize * 0.25));
        const note = (dk ? this.dbReload : pl.reload) ? 'RELOADING' : A.mag === 0 ? (A.res > 0 ? 'R · RELOAD' : 'EMPTY') : low && A.res > 0 ? 'R · RELOAD' : '';
        const html = w.noReload ? `<span style="color:${A.mag === 0 ? '#ff5a4a' : low ? '#ffcf4a' : '#e6e1d5'}">${Math.ceil(A.mag / w.magSize * 100)}%</span><div class="lbl">${A.mag === 0 ? 'EMPTY' : 'FUEL'}</div>`
          : `<span style="color:${A.mag === 0 ? '#ff5a4a' : low ? '#ffcf4a' : '#e6e1d5'}">${A.mag}</span><small> / ${A.res}</small>${note ? `<div class="lbl">${note.includes(' · ') ? this.keyList(`<div>${note}</div>`, true) : note}</div>` : ''}`;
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
    // damage vignette; and as your health runs low the camera gets worse: blockier, lower resolution,
    // the colour pushed (see bodycamPass)
    this.hurt = Math.max(0, this.hurt - real * 1.5);
    const loss = (1 - frac) * 0.85;
    $('vignette').style.opacity = Math.min(1, this.hurt * 0.8 + Math.max(0, loss - 0.2) * 1.4);
    this.hurtFx = THREE.MathUtils.clamp((loss - 0.25) / 0.6, 0, 1);
    // dying: it gets worse and worse until the cut to black
    this.deathFx = this.over ? Math.min(1, this.overTime / DEATH_T) : 0;
    // messages
    for (const m of this.messages) m.t -= real;
    this.messages = this.messages.filter(m => m.t > 0);
    $('msgs').innerHTML = this.messages.map(m => `<div style="opacity:${Math.min(1, m.t)}">${m.text}</div>`).join('');
  }
}

window.game = new Game();
