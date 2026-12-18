// Tiny procedural sound kit (WebAudio), no asset files needed.
// Blood's own sounds (sprays, squirts, splats and the wet layer of hits) can be switched off here.
const BLOOD_SOUNDS = true;   // wet sounds (squelches, squirts, splats, and the recorded blood)
// every sound play() knows, for the sound test room on the title screen
// recorded foley (assets/sfx/<name>.ogg), each one long take: where each sound in it starts, how
// long it runs, and its peak level (dB), so any one can be picked out and brought to a common level
const SFX_SEGS = {
  handling_pistol: [[0.036,0.14,-16.0],[0.161,0.14,-19.1],[0.316,0.135,-30.5],[0.441,0.14,-31.8],[0.691,0.125,-32.7],[1.366,0.14,-16.3],[1.491,0.145,-14.1],[1.621,0.2,-17.4],[1.806,0.105,-15.9],[1.941,0.105,-24.4],[2.136,0.155,-18.1],[2.276,0.12,-8.6],[3.441,0.14,-25.5],[3.716,0.165,-31.4],[4.361,0.14,-8.9],[4.486,0.085,-8.8]],
  handling_holster: [[0.291,0.395,-16.4],[0.671,0.315,-20.2],[0.971,0.145,-23.8],[1.101,0.235,-9.9],[1.321,0.125,-8.3],[2.151,0.14,-34.7],[2.276,0.14,-29.7],[2.401,0.17,-30.4],[2.556,0.335,-12.4],[2.881,0.155,-21.0],[3.021,0.28,-8.3],[3.286,0.22,-17.7],[3.491,0.3,-28.9],[4.346,0.21,-36.2],[4.541,0.14,-8.8],[4.666,0.165,-13.0],[4.816,0.185,-18.9],[4.986,0.14,-24.6],[5.111,0.15,-21.8],[5.246,0.14,-15.8],[5.371,0.345,-15.4],[7.011,0.285,-35.3]],
  handling_stock: [[0.036,0.08,-20.4],[0.316,0.145,-25.9],[0.446,0.14,-11.8],[0.571,0.115,-25.4],[0.906,0.14,-17.7],[1.031,0.08,-17.3]],
  cloth: [[0.076,0.27,-27.8],[0.331,0.34,-26.4],[0.656,0.28,-23.9],[0.921,0.285,-24.5],[1.191,0.47,-25.6],[1.646,0.57,-22.8],[2.201,0.56,-21.6]],
  casings_soft: [[0.121,0.18,-9.9],[0.286,0.17,-8.7],[0.641,0.19,-26.8],[0.816,0.19,-9.9],[1.181,0.195,-31.5],[1.381,0.205,-6.7],[1.656,0.16,-23.9],[1.836,0.195,-13.2],[2.121,0.085,-14.7],[2.301,0.12,-13.8],[2.466,0.17,-10.5],[2.621,0.18,-8.0],[2.941,0.205,-10.4],[3.301,0.185,-12.8],[3.476,0.085,-12.4],[3.661,0.215,-22.5],[4.036,0.09,-11.3],[4.191,0.165,-23.2],[4.441,0.08,-7.6],[4.741,0.17,-6.9],[4.896,0.17,-10.1],[5.051,0.105,-31.0],[5.281,0.08,-9.6],[5.461,0.17,-28.2],[5.616,0.175,-26.8]],
  casings_hard: [[0.636,0.18,-26.0],[0.911,0.22,-32.7],[1.116,0.145,-17.5],[1.311,0.18,-30.0],[1.506,0.19,-37.1],[1.681,0.23,-33.9],[3.451,0.21,-31.6],[3.701,0.175,-36.1],[3.861,0.205,-45.9],[4.051,0.41,-31.6],[4.761,0.275,-24.4],[5.141,0.23,-37.5],[5.356,0.175,-42.9],[5.526,0.215,-45.5],[5.731,0.26,-43.0],[5.976,0.55,-44.0],[6.601,0.22,-27.0],[6.911,0.22,-32.7],[7.116,0.25,-38.9],[7.351,0.34,-31.9],[7.676,0.22,-29.2],[7.911,0.21,-31.6],[8.111,0.34,-37.9],[8.436,0.49,-44.2],[8.911,0.715,-16.8],[10.741,0.24,-24.0],[10.966,0.17,-25.3],[11.121,0.225,-26.6],[11.351,0.19,-34.6],[11.526,0.405,-42.2],[12.351,0.22,-31.6],[12.556,0.26,-38.1],[12.801,0.18,-44.6],[14.251,0.415,-43.4],[14.991,0.21,-34.2],[15.221,0.19,-40.0],[15.396,0.17,-38.2],[15.551,0.295,-32.5],[16.986,0.19,-45.8],[17.221,0.225,-29.5],[17.511,0.24,-39.4],[17.736,0.23,-28.7],[17.951,0.17,-33.9],[18.106,0.255,-39.9],[18.346,0.255,-27.8],[18.601,0.185,-38.7],[18.771,0.285,-41.8],[19.041,0.23,-19.6],[19.286,0.28,-16.3],[19.556,0.175,-25.0],[19.716,0.28,-31.4],[19.981,0.42,-37.8],[20.396,0.37,-23.0],[20.786,0.2,-45.2],[20.971,0.185,-38.9],[21.141,0.58,-42.8],[22.731,0.2,-26.6],[22.916,0.17,-20.8],[23.071,0.22,-24.2],[23.276,0.185,-27.2],[23.446,0.71,-24.7],[25.681,0.185,-21.6],[25.916,0.185,-34.9],[26.101,0.31,-39.6],[27.506,0.24,-25.2],[27.731,0.175,-32.5],[27.891,0.21,-41.5],[28.086,0.225,-43.4],[28.676,0.165,-23.2],[28.836,0.17,-33.1],[29.151,0.17,-35.1],[29.306,0.48,-41.9],[30.436,0.21,-23.8],[30.666,0.185,-29.1],[30.876,0.19,-39.2],[31.051,0.31,-37.8],[32.216,0.21,-25.4],[32.521,0.195,-34.3],[34.496,0.165,-26.9],[34.671,0.3,-33.7],[34.986,0.245,-40.2],[36.001,0.17,-28.6],[36.156,0.22,-28.6],[36.361,0.17,-36.5],[36.516,0.17,-27.7],[36.671,0.17,-30.7],[36.891,0.24,-29.6],[37.131,0.225,-36.4],[37.341,0.175,-29.8],[37.501,0.22,-38.4],[37.706,0.295,-33.3],[37.986,0.21,-33.3],[38.181,0.17,-34.6],[38.336,0.3,-34.3],[38.621,0.175,-35.7],[38.781,0.285,-31.4],[39.051,0.205,-36.0],[39.241,0.175,-41.8],[39.401,0.18,-42.8],[39.566,0.17,-28.8],[39.721,0.255,-34.2],[39.961,0.205,-31.4],[40.151,0.27,-32.2],[40.416,0.185,-22.1],[40.586,0.17,-32.0],[40.741,0.21,-38.7],[40.936,0.355,-37.4],[42.506,0.195,-34.8],[42.686,0.28,-36.1],[42.951,0.185,-46.0],[43.121,0.205,-37.0],[43.311,0.18,-30.1],[43.476,0.23,-35.6],[43.691,0.205,-39.9],[43.881,0.185,-43.3],[44.051,0.175,-31.9],[44.211,0.205,-34.7],[44.401,0.2,-28.2],[44.586,0.305,-40.9],[44.876,0.295,-35.1],[45.156,0.27,-36.7],[45.411,0.43,-33.5],[45.826,0.235,-29.3],[46.051,0.33,-35.4],[46.366,0.17,-42.4],[46.521,0.195,-44.7]],
  // a shotgun hull: the whole recording as it is, from the second hit on, or just the first hit
  casings_shell: [[0,1.69,-6.7],[0.53,1.14,-6.7],[0.15,0.37,-6.8]],   // (the first is the whole file, start to end)
  // a shotgun's tube being fed (each file whole): the first shell of a reload, and every one after it
  shotgun_first: [[0, 0.53, 0.5]],
  shotgun_next: [[0, 0.83, 0.6]],
  bolt: [[0, 0.88, -1.5]],              // a bolt worked, up-back-forward-down (whole)
  garand_ping: [[0, 1.18, 0]],
  // blood: splashes and drops on a floor (cut from one long take); a heavy gush, then a steady stream
  // (looped while a body bleeds, with the pour under it)
  blood_splats: [[0.22,0.49,-22.4],[1.58,0.4,-29.8],[2.85,0.45,-8.2],[4.42,0.4,-23.9],[5.59,0.33,-28.3],[6.61,0.47,-22.9],[7.68,0.43,-24.0],[8.98,0.42,-19.9],[10.42,0.39,-30.4],[11.58,0.5,-21.2],[12.98,0.45,-21.4],[14.28,0.5,-18.9],[15.78,0.45,-28.0],[16.98,0.5,-20.2],[18.24,0.39,-24.4],[19.33,0.43,-18.4],[20.86,0.47,-13.1],[21.97,0.33,-17.3],[23.44,0.45,-13.8],[24.58,0.61,-13.2],[27.09,0.49,-17.1]],
  blood_gush: [[0, 1.05, -4.4]],
  blood_pour: [[0, 2.29, -10.6]],
  // footsteps, one take per ground (each step cut out of it): concrete, grass, carpet, wood, snow, sand
  step_concrete: [[0.01,0.13,-1.0],[0.31,0.12,-8.8],[0.86,0.35,-18.1],[1.21,0.16,-9.6],[2.56,0.13,-15.3],[3.29,0.27,-15.0],[3.66,0.22,-17.1],[5.09,0.38,-14.0],[5.65,0.28,-14.4],[5.96,0.16,-14.1],[7.54,0.14,-12.4],[7.87,0.22,-12.4],[8.34,0.26,-12.7],[11.47,0.22,-14.6],[11.77,0.22,-9.7],[12.24,0.34,-16.1],[12.69,0.16,-10.2],[14.62,0.3,-10.2],[15.66,0.33,-13.0],[15.98,0.18,-5.4],[18.18,0.17,-3.4],[18.87,0.17,-13.1],[19.2,0.27,-14.2],[19.52,0.11,-9.5]],
  step_grass: [[1.65,0.34,-26.6],[2.04,0.34,-21.0],[2.68,0.34,-25.9],[3.32,0.34,-10.3],[3.81,0.34,-25.8],[5.83,0.31,-1.0],[6.76,0.34,-20.4],[12.49,0.34,-18.7],[13.33,0.34,-24.7],[13.87,0.34,-22.4],[15.56,0.34,-24.9],[16.41,0.34,-23.3],[18.42,0.34,-22.8],[21.35,0.34,-18.5],[22.11,0.34,-25.7],[22.84,0.34,-23.1],[23.53,0.34,-20.4],[23.97,0.34,-23.7],[24.55,0.34,-21.8],[25.03,0.34,-25.2],[25.41,0.34,-21.8],[25.86,0.34,-21.7],[26.39,0.34,-21.8],[26.89,0.34,-20.0],[27.74,0.3,-17.3],[28.04,0.31,-14.9],[28.35,0.34,-12.1],[28.91,0.34,-7.1]],
  step_carpet: [[1.84,0.22,-12.2],[2.3,0.31,-9.2],[2.87,0.16,-11.6],[3.36,0.18,-12.8],[5.54,0.3,-1.6],[6.56,0.17,-6.0],[7.09,0.19,-10.9],[8.14,0.23,-10.8],[8.65,0.21,-7.4],[9.18,0.23,-4.2],[9.62,0.23,-11.0],[10.18,0.22,-5.5],[10.72,0.18,-9.6],[11.79,0.29,-5.9],[12.3,0.23,-4.3],[13.36,0.24,-9.0],[13.81,0.47,-12.1],[14.88,0.29,-7.0],[15.17,0.27,-11.2],[15.92,0.16,-8.9],[16.95,0.38,-2.8],[17.84,0.26,-7.8],[21.4,0.28,-3.2],[23.31,0.23,-2.7],[25.16,0.29,-9.1],[27.09,0.24,-1.1],[28.88,0.2,-1.0],[30.72,0.23,-3.0]],
  step_wood: [[0.86,0.17,-7.1],[1.58,0.16,-14.8],[3.06,0.25,-13.7],[3.35,0.14,-18.1],[4.29,0.19,-17.0],[4.62,0.15,-14.0],[7.76,0.12,-15.7],[8.74,0.12,-10.1],[9.45,0.15,-17.9],[11.65,0.11,-4.5],[15.23,0.15,-13.1],[16.71,0.15,-17.8],[17.93,0.15,-7.3],[19.2,0.14,-14.6],[20.46,0.14,-11.3],[21.77,0.15,-12.2],[23.42,0.13,-5.0],[24.07,0.14,-7.4],[24.74,0.14,-9.4],[25.4,0.13,-5.4],[26.05,0.11,-6.4],[26.72,0.12,-4.6],[27.07,0.18,-10.5],[28.08,0.12,-4.9],[28.73,0.13,-9.6],[35.56,0.23,-17.7],[37.94,0.14,-1.0]],
  step_snow: [[1.5,0.23,-6.6],[1.72,0.22,-7.8],[2.99,0.23,-7.8],[4.16,0.35,-6.4],[5.55,0.25,-6.4],[11.34,0.23,-4.2],[12.95,0.17,-7.2],[14.18,0.25,-6.6],[16.54,0.28,-5.7],[17.75,0.23,-5.0],[19.06,0.23,-8.6],[19.56,0.2,-6.7],[19.81,0.13,-4.7],[21.08,0.11,-1.0],[21.92,0.23,-7.7],[22.3,0.11,-7.7],[24.26,0.13,-2.7],[25.44,0.13,-4.6],[29.86,0.12,-1.0],[30.81,0.17,-6.5],[32.02,0.21,-8.4],[32.53,0.11,-4.5],[34.0,0.14,-4.4],[34.99,0.13,-3.8],[36.5,0.36,-8.5],[38.16,0.21,-6.3],[39.12,0.1,-3.8],[40.1,0.16,-6.1]],
  step_sand: [[0.83,0.23,-5.2],[1.05,0.23,-10.3],[1.27,0.36,-5.5],[1.62,0.19,-16.2],[2.47,0.32,-5.7],[2.78,0.24,-5.4],[3.01,0.47,-10.0],[3.54,0.47,-5.9],[4.59,0.47,-8.6],[5.13,0.27,-1.0],[5.39,0.25,-12.2],[5.63,0.38,-4.6],[6.0,0.47,-7.0],[6.51,0.47,-10.7],[7.0,0.47,-10.5],[7.51,0.23,-14.4],[7.73,0.47,-12.1],[8.44,0.34,-12.3],[8.77,0.47,-13.2],[10.14,0.47,-14.8],[10.64,0.47,-13.4],[11.97,0.47,-14.0]],          // an M1 Garand throwing out its empty clip (whole)
};
// the mix: each sound's level trim (dB), set by measuring its loudest tenth of a second through the
// whole chain and bringing it to its kind's level: guns about -9 dB, hits -13, a ricochet beside you
// -20, handling -22, casings and gear quieter still, running steps -24
const TRIM = { pistol: -0.8, silenced: 7.5, magnum: -2.2, smg: 0.7, minigun: 2.1, shotgun: -2.5, gl: 2.5, flame: 6.7, ignite: -0.5, zap: 2.8, bolt: 17.4, magout: 10.2, magin: 8.3, rack: 11.4, dry: 14.7, switch: 8.5, spin: 19.3, aim: 3.4, unaim: 9.7, gear: 6.3, chip: -5.0, swing: 0.8, slash: 1.4, stab: -0.9, thud: -8.4, smack: -6.7, bone: -7.0, flesh: -0.7, gib: -4.9, grind: -6.3, ric: -11.3, footrun: 7.6, jet: 2.2, slam: -7.2, explode: -0.5, shatter: -0.7, beep: 10.0, heart: -2.8, shell: 11.8, shellfirst: 17.8, shellnext: 21.5, ping: 7.4, splat: -19.0, squirt: -10.9, gush: 8.0, drip: -6.1, footwalk: 4.6 };
const SOFT = new Set(['footrun', 'footwalk', 'gear', 'aim', 'unaim', 'magout', 'magin', 'rack', 'shell', 'dry', 'switch', 'spin', 'bolt', 'heart', 'beep', 'shellfirst', 'shellnext', 'ping']);
const GUN_SET = new Set(['pistol', 'silenced', 'magnum', 'heavy', 'rifle', 'smg', 'minigun', 'shotgun', 'rail', 'rocket', 'gl', 'flame', 'zap']);   // (gunfire: never re-pitched)
// the mixer's channels (the options menu's volume sliders): which one each sound belongs to
const CAT_OF = {};
for (const [cat, names] of Object.entries({
  gun: [...GUN_SET],
  boom: ['explode', 'slam'],
  gore: ['swing', 'slash', 'stab', 'thud', 'impact', 'splat', 'flesh', 'smack', 'bone', 'gib', 'grind', 'squirt', 'pour', 'gush', 'drip'],
  handling: ['magout', 'magin', 'rack', 'bolt', 'ping', 'shell', 'shellfirst', 'shellnext', 'dry', 'switch', 'spin', 'aim', 'unaim'],
  foley: ['gear', 'footrun', 'footwalk', 'heart'],
  world: ['ric', 'chip', 'beep', 'ignite', 'jet', 'shatter'],
})) for (const n of names) CAT_OF[n] = cat;
export const MIX_CHANNELS = [['master', 'MASTER'], ['gun', 'GUNFIRE'], ['boom', 'EXPLOSIONS'], ['gore', 'HITS & BLOOD'], ['handling', 'WEAPON HANDLING'], ['foley', 'MOVEMENT & GEAR'], ['world', 'WORLD (RICOCHETS, CASINGS, WIND)']];
const STEP_GROUNDS = new Set(['concrete', 'grass', 'carpet', 'wood', 'snow', 'sand']);
const STEP_GAIN = { concrete: 1.6, wood: 2.2, snow: 1.15 };   // (evening the grounds out: measured)
const RIC_COUNT = 14;   // assets/sfx/ric01.ogg .. ric14.ogg
export const SOUND_LIST = {
  'GUNS': ['pistol', 'silenced', 'magnum', 'heavy', 'rifle', 'smg', 'minigun', 'shotgun', 'rail', 'rocket', 'gl', 'flame', 'ignite', 'zap'],
  'HANDLING': ['magout', 'magin', 'rack', 'bolt', 'ping', 'shell', 'shellfirst', 'shellnext', 'dry', 'switch', 'spin', 'aim', 'unaim', 'gear'],
  'MELEE & HITS': ['chip', 'swing', 'slash', 'stab', 'thud', 'impact', 'smack', 'bone', 'flesh', 'gib', 'grind'],
  'BLOOD': ['splat', 'squirt', 'gush', 'drip'],
  'RICOCHETS (ric picks one at random; the numbers are each recording)': ['ric', ...Array.from({ length: 14 }, (_, i) => 'ric:' + i)],
  'WORLD': ['footrun', 'jet', 'slam', 'explode', 'shatter', 'beep', 'heart'],
};
export class Audio {
  constructor() {
    this.ctx = null; this.listener = null;
    // the mixer: each channel's slider (0..1.5, 1 = as mixed), remembered
    this.mix = Object.assign({ master: 1, gun: 1, boom: 1, gore: 1, handling: 1, foley: 1, world: 1 }, JSON.parse(localStorage.getItem('bleedout.mix') || '{}'));
  }
  // a slider's gain: squared, so the travel feels even to the ear (half way is about -12 dB)
  mixGain(ch) { const v = this.mix[ch] ?? 1; return v * v; }
  setMix(ch, v) {
    this.mix[ch] = v; localStorage.setItem('bleedout.mix', JSON.stringify(this.mix));
    if (ch === 'master' && this.mvol) this.mvol.gain.setTargetAtTime(this.mixGain('master'), this.ctx.currentTime, 0.02);
    if (ch === 'world' && this.wind) { this.wind.lv = -1; this.setWind(this.windRaw || 0); }
  }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.loadSamples();   // (the recorded ones start loading straight away)
      const c = this.ctx;
      // everything ends up here: straight out, or (bodycam) through a cheap body mic (see setBodycam)
      this.out = c.createGain();
      this.final = c.createGain();
      // (and a safety limiter last of all, so a sharp click from a recording never clips)
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
      this.mvol = c.createGain(); this.mvol.gain.value = this.mixGain('master');   // (the master slider)
      this.final.connect(this.mvol); this.mvol.connect(lim); lim.connect(c.destination);   // (the very end: everything you hear passes here)
      this.dry = c.createGain(); this.out.connect(this.dry); this.dry.connect(this.final);
      // sound effects: master -> drive (soft-clipping saturation, the crunch) -> a fast, hard
      // compressor (the punch: everything slams up loud and the transient pokes through) -> out
      this.master = c.createGain(); this.master.gain.value = 1.0;
      this.drive = c.createWaveShaper(); this.drive.curve = this.satCurve(2.2); this.drive.oversample = '2x';
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16; this.comp.knee.value = 6; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.12;
      this.post = c.createGain(); this.post.gain.value = 1.15;
      this.master.connect(this.drive); this.drive.connect(this.comp); this.comp.connect(this.post); this.post.connect(this.out);
      // the quiet things (footsteps, gear, handling) skip the drive and the squash: they don't want the
      // punch, and their levels then mean what they say
      this.soft = c.createGain(); this.soft.gain.value = 1; this.soft.connect(this.out);
      // a harder-driven distortion send for gore and bone
      this.grit = c.createWaveShaper(); this.grit.curve = this.satCurve(9); this.grit.connect(this.master);
      // room reverb bus, shared by sound effects and music: convolver -> darkening lowpass -> out
      this.verb = c.createConvolver();
      this.verbLP = c.createBiquadFilter(); this.verbLP.type = 'lowpass'; this.verbLP.frequency.value = 6500;
      this.verbOut = c.createGain(); this.verbOut.gain.value = 1;
      this.verb.connect(this.verbLP); this.verbLP.connect(this.verbOut); this.verbOut.connect(this.out);
      this.sfxSend = c.createGain(); this.sfxSend.gain.value = 0.3; this.master.connect(this.sfxSend); this.sfxSend.connect(this.verb);
      // music: its own dry bus plus a send into the same room
      this.musicBus = c.createGain(); this.musicBus.gain.value = 1; this.musicBus.connect(this.out);
      this.musicSend = c.createGain(); this.musicSend.gain.value = 0.35; this.musicBus.connect(this.musicSend); this.musicSend.connect(this.verb);
      this.setRoom(this.roomSize || { hx: 28, height: 5 });
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // the body mic: thin (no lows, no highs, a honky middle), clipped, squashed flat by a brutal
      // compressor
      this.camIn = c.createGain(); this.camIn.gain.value = 0; this.out.connect(this.camIn);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 280; hp.Q.value = 0.9;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.Q.value = 1.1;
      const mid = c.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1700; mid.gain.value = 6; mid.Q.value = 0.8;
      // (gently: a hard clip and a brutal squash dragged every quiet sound up as loud as a gunshot,
      // so nothing faded with distance and footsteps roared; this keeps the tone and the grit, and
      // lets quiet things stay quiet)
      const clip = c.createWaveShaper(); clip.curve = this.satCurve(2.2); clip.oversample = '2x';
      const sq = c.createDynamicsCompressor(); sq.threshold.value = -20; sq.knee.value = 8; sq.ratio.value = 4; sq.attack.value = 0.003; sq.release.value = 0.15;
      const mk = c.createGain(); mk.gain.value = 1.0;
      this.camIn.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(clip); clip.connect(sq); sq.connect(mk); mk.connect(this.final);
      this.camOut = mk;
      // sounds out in the world (see spatial()) come in on their own bus: through the mic they get its
      // tone, but skip its clipper and compressor, which would squash a far-off one up as loud as a
      // close one and wipe out the distance
      this.world = c.createGain();
      this.wDry = c.createGain(); this.wDry.gain.value = 1; this.world.connect(this.wDry); this.wDry.connect(this.final);
      this.wCam = c.createGain(); this.wCam.gain.value = 0; this.world.connect(this.wCam);
      const whp = c.createBiquadFilter(); whp.type = 'highpass'; whp.frequency.value = 280; whp.Q.value = 0.9;
      const wmid = c.createBiquadFilter(); wmid.type = 'peaking'; wmid.frequency.value = 1700; wmid.gain.value = 6; wmid.Q.value = 0.8;
      const wlp = c.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 3600; wlp.Q.value = 1.1;
      const wsat = c.createWaveShaper(); wsat.curve = this.satCurve(1.5);   // (only a little grit)
      this.wCam.connect(whp); whp.connect(wmid); wmid.connect(wlp); wlp.connect(wsat); wsat.connect(this.final); this.wOut = wsat;
      const wv = c.createGain(); wv.gain.value = 0.12; this.world.connect(wv); wv.connect(this.verb);   // (a little of the room)

    } catch { this.ctx = null; }
  }
  setRate(r) { this.rate = r; }
  // bodycam sound on/off: a quick crossfade between the clean mix and the body mic
  setBodycam(on) {
    if (!this.ctx || !this.camIn || this._cam === on) return;
    this._cam = on;
    const t = this.ctx.currentTime;
    this.dry.gain.setTargetAtTime(on ? 0 : 1, t, 0.04);
    this.camIn.gain.setTargetAtTime(on ? 1 : 0, t, 0.04);
    this.wDry?.gain.setTargetAtTime(on ? 0 : 1, t, 0.04);
    this.wCam?.gain.setTargetAtTime(on ? 1 : 0, t, 0.04);
  }

  satCurve(k) {
    const n = 2048, c = new Float32Array(n), norm = Math.tanh(k);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / norm; }
    return c;
  }
  // A new room: synthesize an impulse response sized to it. Bigger, taller halls ring longer and wetter.
  setRoom({ hx, height, outdoor }) {
    this.roomSize = { hx, height, outdoor };
    if (!this.ctx) return;
    const c = this.ctx, sr = c.sampleRate;
    const size = Math.min(1, Math.max(0, (hx - 20) / 26 * 0.7 + (height - 4) / 4 * 0.3));
    const T = outdoor ? 0.45 : 0.55 + size * 0.9;                      // RT60-ish decay, seconds (kept short: a dry mix)
    const len = Math.floor(sr * (T + 0.15)), pre = Math.floor(sr * (0.012 + size * 0.02));
    const ir = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / sr;
        // noise tail, getting duller as it decays (concrete eats the highs)
        const a = 0.25 + 0.7 * Math.min(1, t / T);
        lp += (Math.random() * 2 - 1 - lp) * (1 - a * 0.9);
        d[i] = lp * Math.pow(0.001, t / T);
      }
      // a few discrete early reflections off the walls, floor and ceiling
      for (let k = 0; k < 7; k++) {
        const t = 0.008 + Math.random() * (0.03 + size * 0.07), i = pre + Math.floor(t * sr);
        if (i < len) d[i] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - k * 0.05);
      }
    }
    this.verb.buffer = ir;
    this.roomWet = (0.75 + size * 0.5) * (outdoor ? 0.16 : 0.5);   // outside: only a faint slap back off the trees and walls
    this.setEnclosure(1, true);
  }
  // How open the space around the listener is (0 = cramped under a catwalk, 1 = open hall):
  // cramped spots get a drier, darker tail
  setEnclosure(open, now) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, tc = now ? 0.01 : 0.35;
    this.verbOut.gain.setTargetAtTime((this.roomWet || 1) * (0.5 + 0.5 * open), t, tc);
    this.verbLP.frequency.setTargetAtTime(2200 + 5200 * open, t, tc);
  }
  vol(pos) {
    if (!pos || !this.listener) return 1;
    const d = Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z);
    return 1 / (1 + d * 0.08);
  }
  burst(t0, dur, freq, q, gain, type = 'lowpass', out = this.master, f1, atk = 0) {
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = (this.rate || 1) * (this.pr || 1);
    const pr = this.pr || 1; freq *= pr; if (f1) f1 *= pr;   // (the per-sound pitch nudge: see play2)
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = c.createGain();
    // (atk: a fade in, for soft sounds like cloth that shouldn't start with a click)
    // and then a long smooth tail instead of a cut-off
    let end = t0 + dur;
    if (atk > 0) {
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + atk);
      g.gain.setTargetAtTime(0.0001, t0 + atk, dur / 3.5); end = t0 + atk + dur * 1.4;
    } else { g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, end); }
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t0, Math.random() * 0.5); src.stop(end + 0.05);
  }
  tone(t0, dur, f0, f1, gain, type = 'sine', out = this.master) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    const pr = this.pr || 1; f0 *= pr; f1 *= pr;
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // a sound out in the world, heard from where the camera is (ear: {x, y, z, yaw}, set every frame):
  // it fades fast with distance, loses its top end the further off it is, arrives late (sound covers
  // about 343 m a second) and sits on the side it came from. Returns where to plug the sound in,
  // when it starts and how loud it is (or null when it's too faint to bother)
  spatial(pos, t, reach = 6) {
    const c = this.ctx, E = this.ear;
    if (!pos || !E) return { out: this.master, t, k: 1 };
    const dx = pos.x - E.x, dy = pos.y - E.y, dz = pos.z - E.z, d = Math.hypot(dx, dy, dz);
    const k = 1 / (1 + Math.pow(d / reach, 1.4));
    if (k < 0.015) return null;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(1200, 16000 / (1 + d * 0.12)); lp.Q.value = 0.5;
    const hx = Math.hypot(dx, dz) || 1, side = (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx;   // -1 left .. 1 right
    let node = lp;
    if (c.createStereoPanner) { const pn = c.createStereoPanner(); pn.pan.value = Math.max(-0.85, Math.min(0.85, side * 0.85)); lp.connect(pn); node = pn; }
    node.connect(this.world || this.master);
    setTimeout(() => { try { lp.disconnect(); node.disconnect(); } catch {} }, 5000 + d / 343 * 1000);
    return { out: lp, t: t + d / 343, k };
  }
  // a round hitting a wall or the floor: a short crack and a puff of grit, from where it hit
  chip(t, k, pos) {
    const S = this.spatial(pos, t, 5); if (!S) return;
    const g = 2.5 * k * S.k, R = Math.random, tt = S.t;
    this.burst(tt, 0.012, 2800 + R() * 1500, 0.6, 0.5 * g, 'highpass', S.out);
    this.burst(tt + 0.002, 0.05 + R() * 0.03, 900 + R() * 900, 1.1, 0.35 * g, 'bandpass', S.out);
    this.burst(tt + 0.01, 0.14, 2200 + R() * 1200, 0.8, 0.09 * g, 'bandpass', S.out, 900);   // (grit settling)
  }
  // recorded sounds (assets/sfx): fetched and decoded once, in the background
  loadSamples() {
    if (this.samples || !this.ctx) return;
    this.samples = { ric: new Array(RIC_COUNT).fill(null) };
    for (const name of Object.keys(SFX_SEGS)) {
      fetch(`assets/sfx/${name}.ogg`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(b => this.ctx.decodeAudioData(b)).then(buf => { this.samples[name] = buf; }).catch(() => {});
    }
    for (let i = 0; i < RIC_COUNT; i++) {
      fetch(`assets/sfx/ric${String(i + 1).padStart(2, '0')}.ogg`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(b => this.ctx.decodeAudioData(b)).then(buf => { this.samples.ric[i] = buf; }).catch(() => {});
    }
  }
  // one sound picked out of a foley take (a random one, never the last one twice running): brought to
  // a common level (peak about -12 dB, times gain), eased in and out so the cut never clicks.
  // opts: rate (pitch), out, fadeIn, slice (cloth: any stretch of the take, of about this length)
  seg(name, t, gain, opts = {}) {
    this.loadSamples();
    const buf = this.samples?.[name], segs = SFX_SEGS[name];
    if (!buf || !segs?.length) return false;
    const c = this.ctx, R = Math.random;
    let st, dur, pk;
    if (opts.at) [st, dur, pk] = opts.at;
    else if (opts.slice) {
      dur = opts.slice * (0.7 + R() * 0.6); st = R() * Math.max(0, buf.duration - dur);
      pk = Math.max(...segs.map(x => x[2])) - 2;
    } else {
      const L = this._lastSeg || (this._lastSeg = {});
      let i = opts.index ?? Math.floor(R() * segs.length); if (opts.index == null && i === L[name] && segs.length > 1) i = (i + 1) % segs.length; L[name] = i;
      [st, dur, pk] = segs[i];
    }
    const rate = (opts.rate || (0.94 + R() * 0.12)) * (this.rate || 1) * (this.pr || 1);
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; src.playbackRate.value = rate;
    const lvl = gain * Math.min(10, Math.pow(10, (-12 - pk) / 20)), fi = opts.fadeIn ?? 0.004, real = dur / rate;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + fi);
    g.gain.setValueAtTime(lvl, t + Math.max(fi, real * 0.6)); g.gain.linearRampToValueAtTime(0.0001, t + real + 0.02);
    src.connect(g); g.connect(opts.out || this.master);
    src.start(t, Math.max(0, st), dur + 0.03); src.stop(t + real + 0.06);
    return true;
  }
  // a stretch of the cloth take (any part of it: it's one long rustle), and a knock of metal from one of
  // the gun-handling takes. Both return false until the recordings have loaded
  cloth(t, gain, len = 0.3) { return this.seg('cloth', t, gain * 0.5, { slice: len, fadeIn: 0.03 + Math.random() * 0.04 }); }
  metal(t, gain, from) {
    const pool = ['handling_pistol', 'handling_holster', 'handling_holster', 'handling_stock'];
    return this.seg(from || pool[Math.floor(Math.random() * pool.length)], t, gain);
  }
  // a body bleeding: a looped stream with the pour under it, as loud as it's bleeding (amt 0..1), from
  // where it is. Called every frame for each; a body not heard from for a moment fades out
  bleed(id, pos, amt) {
    const c = this.ctx, S = this.samples, E = this.ear;
    if (!BLOOD_SOUNDS || !c || !S?.blood_gush || !S?.blood_pour || !E || !this.world) return;
    const L = this.bleeds || (this.bleeds = new Map()), t = c.currentTime;
    let b = L.get(id);
    if (!b) {
      if (amt < 0.04 || L.size >= 4) return;
      const g = c.createGain(); g.gain.value = 0;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8000;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      g.connect(lp); (pn ? (lp.connect(pn), pn) : lp).connect(this.world);
      const a = c.createBufferSource(); a.buffer = S.blood_gush; a.loop = true; a.loopStart = 1.1; a.loopEnd = 5.3; a.playbackRate.value = 0.92 + Math.random() * 0.16;
      const ag = c.createGain(); ag.gain.value = 1.1; a.connect(ag); ag.connect(g); a.start(t, 1.1 + Math.random() * 4);
      const p = c.createBufferSource(); p.buffer = S.blood_pour; p.loop = true; p.playbackRate.value = 0.9 + Math.random() * 0.2;
      const pg = c.createGain(); pg.gain.value = 0.7; p.connect(pg); pg.connect(g); p.start(t, Math.random() * 2);
      b = { g, lp, pn, srcs: [a, p], lv: 0 }; L.set(id, b);
    }
    b.seen = t;
    const dx = pos.x - E.x, dy = pos.y - E.y, dz = pos.z - E.z, d = Math.hypot(dx, dy, dz);
    const lv = Math.min(1, amt) * 0.22 * this.mixGain('gore') / (1 + Math.pow(d / 4, 1.4));
    if (Math.abs(lv - b.lv) > 0.002) { b.lv = lv; b.g.gain.setTargetAtTime(lv, t, 0.25); }
    b.lp.frequency.setTargetAtTime(Math.max(1200, 16000 / (1 + d * 0.12)), t, 0.2);
    if (b.pn) { const hx = Math.hypot(dx, dz) || 1; b.pn.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx * 0.85)), t, 0.1); }
  }
  // a wound opening up (never two on top of each other)
  gush(pos, v = 1) {
    if (!this.ctx || this.ctx.currentTime - (this.gushT || 0) < 0.35) return;
    this.gushT = this.ctx.currentTime; this.play('gush', v, pos);
  }
  // (once a frame) bodies that stopped bleeding, or went out of earshot, fade out and are let go;
  // all = everything (a new map, the title screen)
  bleedTick(all = false) {
    const L = this.bleeds; if (!L || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (const [id, b] of L) {
      if (all) b.seen = -9;
      const idle = t - b.seen;
      if (idle > 0.25 && b.lv !== 0) { b.lv = 0; b.g.gain.setTargetAtTime(0, t, 0.2); }
      if (idle > 1.8) {
        for (const x of b.srcs) try { x.stop(t + 0.05); } catch {}
        setTimeout(() => { try { b.g.disconnect(); } catch {} }, 200);
        L.delete(id);
      }
    }
  }
  // a spent case landing: on the floor it's what the floor's made of (hard: concrete and tile; soft:
  // carpet, sand, earth; wood: a bit of both), off a wall it's always a hard little tick
  casing(pos, kind, speed = 2, hull = false) {
    const S = this.spatial(pos, this.ctx.currentTime, 4); if (!S) return;
    const lvl = hull ? 1 : { hard: 0.4, soft: 0.35, wood: 0.56, wall: 0.32 }[kind] ?? 0.4;   // (levels from the mix: see TRIM)
    const v = lvl * this.mixGain('world') * Math.min(1, speed / 3.5) * S.k * (0.55 + Math.random() * 0.45), r = 0.95 + Math.random() * 0.2;
    // a shotgun hull: its own recording (which already bounces and rolls), at a pitch of its own
    // a shotgun hull: on carpet, sand or earth it just sounds like any case landing there; on wood, its
    // own recording with the carpet one under it; on hard floors and walls, its own recording
    if (hull) {
      const hr = 0.88 + Math.random() * 0.24;
      if (kind === 'soft') this.seg('casings_soft', S.t, 0.55 * v * 0.5, { out: S.out, rate: r });
      else if (kind === 'wood') { this.seg('casings_shell', S.t, 0.45 * v, { out: S.out, rate: hr }); this.seg('casings_soft', S.t + 0.003, 0.4 * v * 0.5, { out: S.out, rate: r * 0.9 }); }
      else this.seg('casings_shell', S.t, (kind === 'wall' ? 0.3 : 0.6) * v, { out: S.out, rate: hr });
      return;
    }
    if (kind === 'soft') this.seg('casings_soft', S.t, 0.55 * v, { out: S.out, rate: r });
    else if (kind === 'wood') { this.seg('casings_soft', S.t, 0.4 * v, { out: S.out, rate: r * 0.9 }); this.seg('casings_hard', S.t + 0.003, 0.3 * v, { out: S.out, rate: r * 0.85 }); }
    else this.seg('casings_hard', S.t, (kind === 'wall' ? 0.35 : 0.6) * v, { out: S.out, rate: r });
  }
  // the room drops back a moment under something big right on you (a running stride, a shot): the
  // mix ducks, then comes back up
  duck(amount = 0.3, hold = 0.06, back = 0.18) {
    if (!this.final || !this.ctx) return;
    const g = this.final.gain, t = this.ctx.currentTime, lo = Math.max(0.2, 1 - amount);
    if (this._duckUntil > t && this._duckLo <= lo) return;   // (already ducked at least this far)
    this._duckUntil = t + hold + back; this._duckLo = lo;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.setTargetAtTime(lo, t + 0.008, 0.012); g.setTargetAtTime(1, t + hold, back / 3);
  }
  // a ricochet: one of the recorded ones (a different one each time, or by number for the sound test),
  // a little re-pitched so even repeats differ; until they've loaded, just the crack of the hit
  ricochet(t, k, which, pos) {
    this.loadSamples();
    const S = this.spatial(pos, t, 7); if (!S) return; t = S.t; k *= S.k;
    const R = (this.samples?.ric || []).map((b, i) => [b, i]).filter(x => x[0]);
    if (!R.length) return;
    let pick;
    if (which != null) pick = R.find(x => x[1] === which) || R[0];
    else { do pick = R[Math.floor(Math.random() * R.length)]; while (pick[1] === this.lastRic && R.length > 1); }
    this.lastRic = pick[1];
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = pick[0]; src.playbackRate.value = (which != null ? 1 : 0.93 + Math.random() * 0.14) * (this.rate || 1);
    g.gain.value = 0.18 * k; src.connect(g); g.connect(S.out); src.start(t);
  }
  // a dull little metal clink: noise rung through a few inharmonic bands, pitch held still and short
  // (a pure tone sliding down reads as a bird chirp through the bodycam mic)
  clink(t0, gain, f = 2000 + Math.random() * 900, soft = 0) {
    for (const [m, a] of [[1, 1], [1.53, 0.6], [2.31, 0.35]]) this.burst(t0, (0.025 + Math.random() * 0.02) * (1 + soft * 2), f * m, 14, gain * a, 'bandpass', this.master, undefined, soft * 0.008);
    if (!soft) this.burst(t0, 0.006, 3500, 0.7, gain * 0.5, 'bandpass');
  }
  // the very front of a sound: a few milliseconds of broadband snap
  crack(t0, gain, freq = 3000) { this.burst(t0, 0.012, freq, 0.5, gain, 'highpass'); this.burst(t0, 0.02, freq * 0.5, 0.7, gain * 0.7, 'bandpass'); }
  // kick-drum body: a sine whose pitch falls fast, felt more than heard
  thump(t0, dur, f0, f1, gain) { this.tone(t0, dur, f0, f1, gain); this.tone(t0, dur * 0.4, f0 * 2, f1 * 2, gain * 0.35, 'triangle'); }
  // crunch: a rattle of tiny gritty bandpassed clicks (bone, gravel, gristle)
  crunch(t0, dur, freq, gain, n = 9) {
    for (let i = 0; i < n; i++) {
      const t = t0 + Math.pow(Math.random(), 1.6) * dur;
      this.burst(t, 0.008 + Math.random() * 0.02, freq * (0.6 + Math.random() * 0.9), 2.5, gain * (0.5 + Math.random() * 0.6), 'bandpass', this.grit);
    }
  }
  // wet: a squelch, broad-band noise through a low-Q filter that lurches about (a narrow, smoothly
  // swept filter rings like a whistle, so this one is wide and jumps)
  squelch(t0, dur, freq, gain) {
    if (!BLOOD_SOUNDS) return;
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = this.rate || 1;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(freq * 1.6, t0);
    for (let i = 1; i <= 7; i++) f.frequency.setValueAtTime(freq * (0.5 + Math.random() * 1.3), t0 + dur * i / 8);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.grit);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
  }
  // a spray: a soft-attacked hiss of fine droplets, with a little wet patter on the floor after it
  spray(t0, dur, gain) {
    if (!BLOOD_SOUNDS) return;
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = this.rate || 1;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; hp.Q.value = 0.5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5;
    lp.frequency.setValueAtTime(9000, t0); lp.frequency.exponentialRampToValueAtTime(3500, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.025);
    g.gain.setValueAtTime(gain, t0 + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
    for (let i = 0; i < 5; i++) this.burst(t0 + dur * 0.5 + Math.random() * 0.25, 0.012, 1800 + Math.random() * 1500, 0.8, gain * 0.35, 'bandpass');
  }
  // a gunshot: snap, a deep shove of air, a ragged distorted blast and the room's tail
  shot(t, k, { snap = 1, body = 1, lo = 120, bright = 2600, len = 0.18, tail = 0.45 }) {
    this.crack(t, 1.4 * snap * k, bright * 1.3);
    this.thump(t, 0.09 + len * 0.3, lo, lo * 0.3, 1.3 * body * k);
    this.burst(t, len, bright, 0.6, 1.1 * body * k, 'lowpass', this.grit, bright * 0.25);
    this.burst(t + 0.005, len * 2.2, 900, 0.5, tail * k, 'lowpass', this.master, 200);
  }
  // wind past the mic while sprinting: low, gusting rumble and hiss, up with the speed (0..1)
  setWind(lvl) {
    if (!this.ctx) return;
    this.windRaw = lvl;
    const c = this.ctx, t = c.currentTime;
    if (!this.wind) {
      if (lvl < 0.01) return;
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.7;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
      const lo = c.createGain(), hi = c.createGain(), g = c.createGain(); g.gain.value = 0; hi.gain.value = 0.25;
      src.connect(lp); lp.connect(lo); src.connect(bp); bp.connect(hi); lo.connect(g); hi.connect(g); g.connect(this.out);
      // gusts: slow wobbles on the level and the tone
      const l1 = c.createOscillator(), l1g = c.createGain(); l1.frequency.value = 0.37; l1g.gain.value = 260; l1.connect(l1g); l1g.connect(lp.frequency);
      const l2 = c.createOscillator(), l2g = c.createGain(); l2.frequency.value = 1.3; l2g.gain.value = 0.35; l2.connect(l2g); l2g.connect(lo.gain);
      src.start(); l1.start(); l2.start();
      this.wind = { g };
    }
    const mg = this.mixGain('world');
    const target = Math.min(1, lvl) * 0.28 * mg;
    if (Math.abs(target - (this.wind.lv ?? -1)) > 0.01 || (target === 0 && this.wind.lv !== 0)) { this.wind.lv = target; this.wind.g.gain.setTargetAtTime(target, t, target > this.wind.g.gain.value ? 0.25 : 0.12); }
  }
  // a running footfall: a deep thud with a scuff of whatever's underfoot
  // a footfall on this ground (concrete, grass, carpet, wood, snow, sand): one of the recorded steps
  // (the synthesized thud only until they've loaded); a running one lands harder and a shade lower
  footstep(t, k, ground, run = true) {
    const g = STEP_GROUNDS.has(ground) ? ground : ({ forest: 'grass', jungle: 'grass', desert: 'sand', backrooms: 'carpet' })[ground] || 'concrete';
    if (this.seg('step_' + g, t, (run ? 0.5 : 0.36) * k * (STEP_GAIN[g] || 1), { rate: (run ? 0.94 : 1) + Math.random() * 0.08, fadeIn: 0.003 })) return;
    const soft = g !== 'concrete' && g !== 'wood';
    const p = 0.9 + Math.random() * 0.2;
    this.tone(t, 0.14, 85 * p, 40, 1.5 * k);
    this.tone(t, 0.09, 210 * p, 95, 0.9 * k, 'triangle');
    this.burst(t, 0.07, soft ? 500 : 900, 1, (soft ? 0.5 : 0.7) * k, 'lowpass', this.master, 180);
    this.crunch(t + 0.004, 0.05, soft ? 1400 : 2600, (soft ? 0.25 : 0.18) * k, soft ? 6 : 4);
  }
  play(name, v = 1, pos, extra) {
    if (!this.ctx) return;
    if (TRIM[name]) v *= Math.pow(10, TRIM[name] / 20);
    v *= this.mixGain(CAT_OF[name] || 'gore');
    // a sound out in the world (somebody else's shot, a body hitting the floor over there): heard
    // from where it happened, its distance applied after the punch and the squash, so a far-off
    // shot really is quiet (before them, the compressor pulled it straight back up)
    const E = this.ear;
    if (pos && E && this.world && !SOFT.has(name) && name !== 'ric' && name !== 'chip') {
      const d = Math.hypot(pos.x - E.x, pos.y - E.y, pos.z - E.z);
      if (d > 2.5) return this.playAt(name, v, pos, extra, d);
    }
    if (SOFT.has(name) && this.soft) {   // (played straight into the soft bus: see init)
      const m = this.master; this.master = this.soft;
      try { return this.play2(name, v, pos, extra); } finally { this.master = m; }
    }
    return this.play2(name, v, pos, extra);
  }
  playAt(name, v, pos, extra, d) {
    const c = this.ctx, now = c.currentTime;
    const reach = GUN_SET.has(name) ? 16 : name === 'explode' || name === 'slam' ? 24 : 7;
    const S = this.spatial(pos, now, reach); if (!S) return;
    // its own little drive (the crunch the master bus would give it) and its own share of the room
    // (more of it the further off it is: a far shot is mostly the echo)
    const sh = c.createWaveShaper(); sh.curve = this.driveCurve || (this.driveCurve = this.satCurve(2.2));
    const gr = c.createWaveShaper(); gr.curve = this.gritCurve || (this.gritCurve = this.satCurve(9)); gr.connect(sh);
    const g = c.createGain(); g.gain.value = S.k * 0.65; sh.connect(g); g.connect(S.out);
    const rv = c.createGain(); rv.gain.value = 0.3 * Math.sqrt(S.k) * 0.5; sh.connect(rv); rv.connect(this.verb);
    setTimeout(() => { for (const n of [sh, gr, g, rv]) try { n.disconnect(); } catch {} }, 4000 + (S.t - now) * 1000);
    const m = this.master, gt = this.grit;
    this.master = sh; this.grit = gr; this.tDelay = S.t - now; this.noVol = true;
    try { return this.play2(name, v, null, extra); } finally { this.master = m; this.grit = gt; this.tDelay = 0; this.noVol = false; }
  }
  play2(name, v, pos, extra) {
    // every sound but a gunshot comes out a hair higher or lower each time (about 3% either way)
    this.pr = GUN_SET.has(name) ? 1 : 1 + (Math.random() - 0.5) * 0.06;
    try { return this.play3(name, v, pos, extra); } finally { this.pr = 1; }
  }
  play3(name, v, pos, extra) {
    const t = this.ctx.currentTime + (this.tDelay || 0), k = v * (this.noVol ? 1 : this.vol(pos));
    if (k < 0.002) return;
    switch (name) {
      case 'pistol': this.shot(t, k, { lo: 140, bright: 2800, len: 0.16 }); break;
      case 'shotgun': this.shot(t, k, { snap: 1.2, body: 1.4, lo: 95, bright: 1900, len: 0.32, tail: 0.8 }); this.crunch(t + 0.01, 0.06, 2500, 0.3 * k, 6); break;
      case 'rifle': this.shot(t, k, { snap: 1.2, lo: 160, bright: 3400, len: 0.13 }); break;
      case 'smg': this.shot(t, k, { snap: 0.9, body: 0.8, lo: 170, bright: 3000, len: 0.09, tail: 0.3 }); break;
      case 'swing': this.burst(t, 0.22, 700, 2, 0.45 * k, 'bandpass', this.master, 1600); break;
      case 'slash': this.crack(t, 0.5 * k, 5000); this.burst(t, 0.16, 2400, 1.2, 0.6 * k, 'bandpass', this.master, 900); this.squelch(t + 0.02, 0.22, 500, 0.9 * k); break;
      case 'stab': this.thump(t, 0.1, 130, 60, 0.8 * k); this.squelch(t, 0.18, 350, 1.2 * k); this.crunch(t, 0.05, 1600, 0.35 * k, 4); break;
      case 'thud': this.thump(t, 0.18, 95, 38, 1.1 * k); this.burst(t, 0.1, 600, 1, 0.5 * k); break;
      case 'impact': this.crack(t, 0.5 * k, 2200); this.thump(t, 0.1, 130, 55, 0.9 * k); this.burst(t, 0.09, 700, 1.5, 0.6 * k, 'bandpass'); break;
      case 'splat': if (!BLOOD_SOUNDS) break; this.squelch(t, 0.28, 420, 1.2 * k); this.thump(t, 0.1, 90, 45, 0.5 * k); this.seg('blood_splats', t, 0.5 * k); break;
      // recorded blood: drops landing, a wound opening up
      case 'drip': if (BLOOD_SOUNDS) this.seg('blood_splats', t, 0.35 * k, { rate: 1.05 + Math.random() * 0.4 }); break;
      case 'gush': if (BLOOD_SOUNDS) this.seg('blood_gush', t, 0.5 * k, { rate: 0.9 + Math.random() * 0.2, fadeIn: 0.01 }); break;
      // a round going into a body: a wet slap with a meaty thump under it
      case 'flesh': this.crack(t, 0.35 * k, 1800); this.thump(t, 0.09, 110, 50, 0.8 * k); this.squelch(t, 0.13, 600, 0.9 * k); break;
      // blunt blow: a hard smack, a body-shaking thump and some crunch
      case 'smack': this.crack(t, 0.9 * k, 2400); this.thump(t, 0.16, 120, 40, 1.4 * k); this.crunch(t + 0.005, 0.07, 1300, 0.6 * k, 7); break;
      // skull and bone: a dense crunch
      case 'bone': this.crack(t, 0.7 * k, 3200); this.crunch(t, 0.12, 1700, 0.9 * k, 14); this.thump(t, 0.12, 90, 40, 0.8 * k); break;
      // a limb or head coming off
      case 'gib': this.crunch(t, 0.18, 1200, 1.0 * k, 16); this.squelch(t, 0.45, 380, 1.4 * k); this.thump(t, 0.2, 80, 30, 1.1 * k); break;
      // a crusher hitting the floor
      case 'slam': this.crack(t, 1.4 * k, 1200); this.thump(t, 0.5, 70, 22, 2.0 * k); this.burst(t, 0.6, 900, 0.5, 1.2 * k, 'lowpass', this.grit, 120); this.tone(t + 0.02, 0.6, 210, 190, 0.12 * k, 'triangle'); break;
      // saw teeth in meat and bone
      case 'grind': this.crunch(t, 0.16, 2600, 0.9 * k, 14); this.tone(t, 0.18, 900, 700, 0.15 * k, 'sawtooth'); break;
      // arterial spurt
      case 'squirt': this.spray(t, 0.16 + Math.random() * 0.1, 0.22 * k); if (BLOOD_SOUNDS) this.seg('blood_gush', t, 0.3 * k, { at: [1.1 + Math.random() * 3.8, 0.35, -13.3], fadeIn: 0.02 }); break;
      case 'ric': this.ricochet(t, v, extra, pos); break;   // (placed in the world itself, not by vol())
      case 'chip': this.chip(t, v, pos); break;
      // raising (or lowering) the gun: a cloth swish, and the gear on you shifting: the magazine
      // rattling in its well, a carabiner or two chinking (all very quiet)
      // gear on the move (a step, a sharp turn): a short swish, and now and then a chink or the mag
      // gear on the move: a random mix from a pool of little kit noises, each one soft in and soft out
      // gear on the move: a stretch of cloth, and now and then a bit of the kit knocking (recorded
      // foley, cut up and mixed fresh each time; the synthesized kit until it's loaded)
      case 'gear':
        if (!this.cloth(t, 0.22 * k, 0.3)) break;
        if (Math.random() < 0.45) this.metal(t + 0.03 + Math.random() * 0.08, 0.1 * k);
        break;
      // raising (or lowering) the gun: the sleeve and the sling, and the gun knocking against your kit
      case 'aim': case 'unaim': {
        const up = name === 'aim', g = up ? 1 : 0.65;
        if (!this.cloth(t, 0.32 * k * g, up ? 0.4 : 0.3)) break;
        this.metal(t + 0.04 + Math.random() * 0.05, 0.13 * k * g);
        if (up && Math.random() < 0.5) this.metal(t + 0.12 + Math.random() * 0.08, 0.08 * k);
        break;
      }
      case 'footrun': this.footstep(t, k * 0.8, extra, true); break;
      case 'footwalk': this.footstep(t, k, extra, false); break;
      case 'heart': this.tone(t, 0.12, 55, 40, 0.9 * k); this.tone(t + 0.16, 0.1, 50, 38, 0.6 * k); break;
      // swapping guns: one goes away and the other comes out (a holster, and the sleeve)
      case 'switch':
        if (!this.seg('handling_holster', t, 0.3 * k)) break;
        this.cloth(t + 0.02, 0.18 * k, 0.3); break;
      case 'silenced': this.crack(t, 0.25 * k, 2500); this.burst(t, 0.07, 1400, 1.5, 0.4 * k, 'bandpass'); this.thump(t, 0.05, 220, 100, 0.25 * k); break;
      case 'magnum': this.shot(t, k, { snap: 1.4, body: 1.5, lo: 100, bright: 2200, len: 0.28, tail: 0.8 }); break;
      case 'heavy': this.shot(t, k, { snap: 1.1, body: 1.15, lo: 125, bright: 2400, len: 0.18, tail: 0.55 }); break;
      case 'minigun': this.shot(t, k, { snap: 0.8, body: 0.7, lo: 160, bright: 2800, len: 0.06, tail: 0.25 }); break;
      case 'spin': this.tone(t, 0.06, 220 + Math.random() * 40, 200, 0.05 * k, 'sawtooth'); break;
      case 'rail': this.crack(t, 1.2 * k, 6000); this.tone(t, 0.5, 2400, 180, 0.4 * k, 'sawtooth'); this.burst(t, 0.35, 5000, 0.8, 0.8 * k, 'highpass'); this.thump(t, 0.3, 90, 30, 1.2 * k); break;
      case 'rocket': this.crack(t, 0.6 * k, 2000); this.burst(t, 0.6, 900, 0.6, 1.0 * k, 'lowpass', this.grit, 300); this.thump(t, 0.3, 120, 45, 0.9 * k); break;
      case 'gl': this.crack(t, 0.5 * k, 1500); this.thump(t, 0.14, 170, 60, 1.1 * k); this.burst(t, 0.1, 700, 1, 0.5 * k); break;
      case 'flame': this.burst(t, 0.3, 600, 0.4, 0.45 * k); break;
      case 'ignite': this.burst(t, 0.5, 400, 0.5, 0.7 * k); this.burst(t, 0.2, 2500, 1, 0.2 * k, 'highpass'); break;
      case 'jet': this.burst(t, 0.3, 350, 0.5, 0.5 * k); break;
      case 'zap': for (let i = 0; i < 4; i++) this.tone(t + i * 0.03, 0.03, 1800 + Math.random() * 1500, 900, 0.08 * k, 'square'); this.burst(t, 0.12, 6000, 1, 0.25 * k, 'highpass'); break;
      // a bolt worked: up, back (a ratcheting clack), forward, down
      // a bolt worked: up, back, forward, down (all recorded handling)
      case 'bolt': this.seg('bolt', t, 0.4 * k, { rate: 0.98 + Math.random() * 0.04, fadeIn: 0.002 }); break;
      case 'ping': this.seg('garand_ping', t, 0.4 * k, { rate: 0.98 + Math.random() * 0.04, fadeIn: 0.002 }); break;
      // reloading
      // (each with a real piece of a gun being handled laid under it)
      case 'magout': this.seg('handling_pistol', t, 0.3 * k); this.metal(t + 0.1 + Math.random() * 0.05, 0.14 * k); break;
      case 'magin': this.seg('handling_stock', t, 0.36 * k); this.seg('handling_pistol', t + 0.01, 0.16 * k); break;
      case 'rack': this.seg('handling_stock', t, 0.3 * k); this.seg('handling_pistol', t + 0.14, 0.34 * k); break;
      case 'shell': this.seg('handling_pistol', t, 0.24 * k, { rate: 1.05 + Math.random() * 0.1 }); break;
      // a shotgun's tube being fed: the first shell, and every one after it (recorded)
      case 'shellfirst': case 'shellnext':
        this.seg(name === 'shellfirst' ? 'shotgun_first' : 'shotgun_next', t, 0.5 * k, { rate: 0.98 + Math.random() * 0.04, fadeIn: 0.002 });
        break;
      case 'dry': this.seg('handling_stock', t, 0.14 * k, { rate: 1.2 + Math.random() * 0.1 }); break;
      case 'beep': this.tone(t, 0.08, 1850, 1850, 0.22 * k, 'square'); break;
      case 'explode': this.crack(t, 1.6 * k, 1500); this.thump(t, 0.9, 75, 20, 2.0 * k); this.burst(t, 1.4, 1400, 0.4, 1.8 * k, 'lowpass', this.grit, 150); this.burst(t, 0.3, 2500, 0.5, 1.0 * k); this.crunch(t + 0.03, 0.5, 1800, 0.5 * k, 18); break;
      case 'shatter':
        this.burst(t, 0.25, 4500, 1.5, 0.9 * k, 'highpass'); this.tone(t, 0.15, 160, 60, 0.5 * k);
        for (let i = 0; i < 7; i++) this.clink(t + 0.02 + Math.random() * 0.25, 0.2 * k, 1800 + Math.random() * 1600);   // pieces landing
        break;
    }
  }
}
