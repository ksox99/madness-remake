// Tiny procedural sound kit (WebAudio), no asset files needed.
// Blood's own sounds (sprays, squirts, splats and the wet layer of hits) can be switched off here.
const BLOOD_SOUNDS = false;   // wet sounds (squelches, squirts, splats): off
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
};
// the mix: each sound's level trim (dB), set by measuring its loudest tenth of a second through the
// whole chain and bringing it to its kind's level: guns about -9 dB, hits -13, a ricochet beside you
// -20, handling -22, casings and gear quieter still, running steps -24
const TRIM = { pistol: -0.8, silenced: 7.5, magnum: -2.2, smg: 0.7, minigun: 2.1, shotgun: -2.5, gl: 2.5, flame: 6.7, ignite: -0.5, zap: 2.8, bolt: 13.1, magout: 10.2, magin: 5.2, rack: 8.0, dry: 19.3, switch: 8.5, spin: 19.3, aim: 4.5, unaim: 6.5, gear: 5.3, chip: -5.0, swing: 0.8, slash: 1.4, stab: -0.9, thud: -8.4, smack: -6.7, bone: -7.0, flesh: -0.7, gib: -4.9, grind: -6.3, ric: -11.3, footrun: -17.2, jet: 2.2, slam: -7.2, explode: -0.5, shatter: -0.7, beep: 10.0, heart: -2.8, shell: 8.3, shellfirst: 20.6, shellnext: 19.8 };
const SOFT = new Set(['footrun', 'gear', 'aim', 'unaim', 'magout', 'magin', 'rack', 'shell', 'dry', 'switch', 'spin', 'bolt', 'heart', 'beep', 'shellfirst', 'shellnext']);
const GUN_SET = new Set(['pistol', 'silenced', 'magnum', 'heavy', 'rifle', 'smg', 'minigun', 'shotgun', 'rail', 'rocket', 'gl', 'flame', 'zap']);   // (gunfire: never re-pitched)
const RIC_COUNT = 14;   // assets/sfx/ric01.ogg .. ric14.ogg
export const SOUND_LIST = {
  'GUNS': ['pistol', 'silenced', 'magnum', 'heavy', 'rifle', 'smg', 'minigun', 'shotgun', 'rail', 'rocket', 'gl', 'flame', 'ignite', 'zap', 'bolt'],
  'HANDLING': ['magout', 'magin', 'rack', 'shell', 'shellfirst', 'shellnext', 'dry', 'switch', 'spin', 'aim', 'unaim', 'gear'],
  'MELEE & HITS': ['chip', 'swing', 'slash', 'stab', 'thud', 'impact', 'smack', 'bone', 'flesh', 'splat', 'gib', 'grind', 'squirt'],
  'RICOCHETS (ric picks one at random; the numbers are each recording)': ['ric', ...Array.from({ length: 14 }, (_, i) => 'ric:' + i)],
  'WORLD': ['footrun', 'jet', 'slam', 'explode', 'shatter', 'beep', 'heart'],
};
export class Audio {
  constructor() { this.ctx = null; this.listener = null; }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.loadSamples();   // (the recorded ones start loading straight away)
      const c = this.ctx;
      // everything ends up here: straight out, or (bodycam) through a cheap body mic (see setBodycam)
      this.out = c.createGain();
      this.final = c.createGain(); this.final.connect(c.destination);   // (the very end: everything you hear passes here)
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
  // the kit on a body: little noises that get mixed at random, so no two sound quite alike
  gearBit(kind, t, k) {
    const R = Math.random, m = this.master;
    switch (kind) {
      case 'swish':    // cloth on cloth
        this.burst(t, 0.16 + R() * 0.14, 1000 + R() * 900, 0.8 + R() * 0.4, 0.045 * k, 'bandpass', m, 600 + R() * 500, 0.05 + R() * 0.05); break;
      case 'rustle':   // nylon, brighter and grainier
        this.burst(t, 0.12 + R() * 0.1, 2600 + R() * 1400, 1.2, 0.016 * k, 'bandpass', m, 1800 + R() * 900, 0.04);
        this.crunch(t + 0.02, 0.08, 3000 + R() * 1500, 0.01 * k, 5); break;
      case 'swivel': { // a sling swivel or carabiner: two or three quick knocks
        const f = 1700 + R() * 1200, n = 2 + (R() < 0.5 ? 1 : 0);
        for (let i = 0; i < n; i++) this.clink(t + i * (0.03 + R() * 0.04), 0.011 * k * (1 - i * 0.25), f * (0.96 + R() * 0.08), 1);
        break;
      }
      case 'clink':    // one ring
        this.clink(t, 0.012 * k, 1600 + R() * 1600, 1); break;
      case 'buckle':   // a plastic buckle or a strap tip tapping
        this.burst(t, 0.03, 1800 + R() * 900, 4, 0.02 * k, 'bandpass', m, undefined, 0.006);
        if (R() < 0.5) this.burst(t + 0.05 + R() * 0.04, 0.025, 1500 + R() * 700, 4, 0.012 * k, 'bandpass', m, undefined, 0.006); break;
      case 'mag':      // a magazine shifting in its well, or in a pouch
        this.burst(t, 0.06, 800 + R() * 300, 3, 0.016 * k, 'bandpass', m, 1100 + R() * 400, 0.015);
        if (R() < 0.6) this.clink(t + 0.01, 0.006 * k, 2600 + R() * 700, 1); break;
      case 'creak':    // a webbing strap taking the weight: low, slow, a slight rise
        this.burst(t, 0.22 + R() * 0.12, 420 + R() * 200, 5, 0.03 * k, 'bandpass', m, 560 + R() * 260, 0.08); break;
      case 'velcro':   // just a brush of hook-and-loop, a few short tears
        for (let i = 0, n = 3 + Math.floor(R() * 3); i < n; i++) this.burst(t + i * (0.012 + R() * 0.01), 0.02, 3200 + R() * 1500, 1.5, 0.008 * k, 'bandpass', m, undefined, 0.004);
        break;
    }
  }
  gearMix(t, k, n) {
    const pool = ['swish', 'swish', 'rustle', 'swivel', 'clink', 'buckle', 'mag', 'creak', 'velcro'];
    for (let i = 0, used = new Set(); i < n; i++) {
      let kind; do kind = pool[Math.floor(Math.random() * pool.length)]; while (used.has(kind) && used.size < 6);
      used.add(kind); this.gearBit(kind, t + i * (0.03 + Math.random() * 0.07), k);
    }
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
    if (opts.slice) {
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
  cloth(t, gain, len = 0.3) { return this.seg('cloth', t, gain, { slice: len, fadeIn: 0.03 + Math.random() * 0.04 }); }
  metal(t, gain, from) {
    const pool = ['handling_pistol', 'handling_holster', 'handling_holster', 'handling_stock'];
    return this.seg(from || pool[Math.floor(Math.random() * pool.length)], t, gain);
  }
  // a spent case landing: on the floor it's what the floor's made of (hard: concrete and tile; soft:
  // carpet, sand, earth; wood: a bit of both), off a wall it's always a hard little tick
  casing(pos, kind, speed = 2, hull = false) {
    const S = this.spatial(pos, this.ctx.currentTime, 4); if (!S) return;
    const lvl = hull ? 1 : { hard: 0.4, soft: 0.35, wood: 0.56, wall: 0.32 }[kind] ?? 0.4;   // (levels from the mix: see TRIM)
    const v = lvl * Math.min(1, speed / 3.5) * S.k * (0.55 + Math.random() * 0.45), r = 0.95 + Math.random() * 0.2;
    // a shotgun hull: its own recording (which already bounces and rolls), at a pitch of its own
    if (hull) { this.seg('casings_shell', S.t, (kind === 'soft' ? 0.4 : kind === 'wall' ? 0.3 : 0.6) * v, { out: S.out, rate: 0.88 + Math.random() * 0.24 }); return; }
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
    const target = Math.min(1, lvl) * 0.28;
    if (Math.abs(target - (this.wind.lv ?? -1)) > 0.01 || (target === 0 && this.wind.lv !== 0)) { this.wind.lv = target; this.wind.g.gain.setTargetAtTime(target, t, target > this.wind.g.gain.value ? 0.25 : 0.12); }
  }
  // a running footfall: a deep thud with a scuff of whatever's underfoot
  footstep(t, k, theme) {
    const soft = theme === 'forest' || theme === 'jungle' || theme === 'desert';
    const p = 0.9 + Math.random() * 0.2;
    this.tone(t, 0.14, 85 * p, 40, 1.5 * k);                          // the low end
    this.tone(t, 0.09, 210 * p, 95, 0.9 * k, 'triangle');            // (what a body mic keeps of it)
    this.burst(t, 0.07, soft ? 500 : 900, 1, (soft ? 0.5 : 0.7) * k, 'lowpass', this.master, 180);
    this.crunch(t + 0.004, 0.05, soft ? 1400 : 2600, (soft ? 0.25 : 0.18) * k, soft ? 6 : 4);
  }
  play(name, v = 1, pos, extra) {
    if (!this.ctx) return;
    if (TRIM[name]) v *= Math.pow(10, TRIM[name] / 20);
    if (SOFT.has(name) && this.soft) {   // (played straight into the soft bus: see init)
      const m = this.master; this.master = this.soft;
      try { return this.play2(name, v, pos, extra); } finally { this.master = m; }
    }
    return this.play2(name, v, pos, extra);
  }
  play2(name, v, pos, extra) {
    // every sound but a gunshot comes out a hair higher or lower each time (about 3% either way)
    this.pr = GUN_SET.has(name) ? 1 : 1 + (Math.random() - 0.5) * 0.06;
    try { return this.play3(name, v, pos, extra); } finally { this.pr = 1; }
  }
  play3(name, v, pos, extra) {
    const t = this.ctx.currentTime, k = v * this.vol(pos);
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
      case 'splat': if (!BLOOD_SOUNDS) break; this.squelch(t, 0.28, 420, 1.2 * k); this.thump(t, 0.1, 90, 45, 0.5 * k); break;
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
      case 'squirt': this.spray(t, 0.16 + Math.random() * 0.1, 0.22 * k); break;
      case 'ric': this.ricochet(t, v, extra, pos); break;   // (placed in the world itself, not by vol())
      case 'chip': this.chip(t, v, pos); break;
      // raising (or lowering) the gun: a cloth swish, and the gear on you shifting: the magazine
      // rattling in its well, a carabiner or two chinking (all very quiet)
      // gear on the move (a step, a sharp turn): a short swish, and now and then a chink or the mag
      // gear on the move: a random mix from a pool of little kit noises, each one soft in and soft out
      // gear on the move: a stretch of cloth, and now and then a bit of the kit knocking (recorded
      // foley, cut up and mixed fresh each time; the synthesized kit until it's loaded)
      case 'gear':
        if (!this.cloth(t, 0.22 * k, 0.3)) { this.gearMix(t, k, 1 + (Math.random() < 0.4 ? 1 : 0)); break; }
        if (Math.random() < 0.45) this.metal(t + 0.03 + Math.random() * 0.08, 0.1 * k);
        break;
      // raising (or lowering) the gun: the sleeve and the sling, and the gun knocking against your kit
      case 'aim': case 'unaim': {
        const up = name === 'aim', g = up ? 1 : 0.65;
        if (!this.cloth(t, 0.32 * k * g, up ? 0.4 : 0.3)) { this.gearBit('swish', t, k * g * 1.4); this.gearMix(t + 0.03, k * g, 2); break; }
        this.metal(t + 0.04 + Math.random() * 0.05, 0.13 * k * g);
        if (up && Math.random() < 0.5) this.metal(t + 0.12 + Math.random() * 0.08, 0.08 * k);
        break;
      }
      case 'footrun': this.footstep(t, k * 0.8, extra); break;
      case 'heart': this.tone(t, 0.12, 55, 40, 0.9 * k); this.tone(t + 0.16, 0.1, 50, 38, 0.6 * k); break;
      // swapping guns: one goes away and the other comes out (a holster, and the sleeve)
      case 'switch':
        if (!this.seg('handling_holster', t, 0.3 * k)) { this.tone(t, 0.05, 900, 600, 0.15 * k, 'square'); break; }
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
      case 'bolt': this.crack(t, 0.22 * k, 4200); this.burst(t + 0.09, 0.05, 2600, 3, 0.35 * k, 'bandpass'); this.crack(t + 0.2, 0.3 * k, 3600); this.burst(t + 0.23, 0.04, 1900, 3, 0.35 * k, 'bandpass'); this.crack(t + 0.3, 0.18 * k, 5000); break;
      // reloading
      // (each with a real piece of a gun being handled laid under it)
      case 'magout': this.crack(t, 0.2 * k, 3000); this.burst(t + 0.02, 0.12, 1400, 2, 0.3 * k, 'bandpass', this.master, 700); this.metal(t, 0.25 * k); break;
      case 'magin': this.crack(t, 0.38 * k, 2200); this.thump(t, 0.05, 240, 120, 0.3 * k); this.metal(t, 0.3 * k); break;
      case 'rack': this.crack(t, 0.3 * k, 3800); this.burst(t + 0.06, 0.06, 2000, 3, 0.3 * k, 'bandpass'); this.crack(t + 0.14, 0.36 * k, 3000); this.metal(t + 0.01, 0.28 * k, 'handling_pistol'); break;
      case 'shell': this.crack(t, 0.2 * k, 2600); this.thump(t, 0.04, 300, 160, 0.2 * k); break;
      // a shotgun's tube being fed: the first shell, and every one after it (recorded)
      case 'shellfirst': case 'shellnext':
        if (!this.seg('shotgun_load', t, 0.5 * k, { index: name === 'shellfirst' ? 0 : 1, rate: 0.97 + Math.random() * 0.06, fadeIn: 0.002 })) {
          this.crack(t + (name === 'shellfirst' ? 0.38 : 0.2), 0.2 * k, 2600);
        }
        break;
      case 'dry': this.crack(t, 0.14 * k, 6000); break;
      case 'beep': this.tone(t, 0.08, 1850, 1850, 0.22 * k, 'square'); break;
      case 'explode': this.crack(t, 1.6 * k, 1500); this.thump(t, 0.9, 75, 20, 2.0 * k); this.burst(t, 1.4, 1400, 0.4, 1.8 * k, 'lowpass', this.grit, 150); this.burst(t, 0.3, 2500, 0.5, 1.0 * k); this.crunch(t + 0.03, 0.5, 1800, 0.5 * k, 18); break;
      case 'shatter':
        this.burst(t, 0.25, 4500, 1.5, 0.9 * k, 'highpass'); this.tone(t, 0.15, 160, 60, 0.5 * k);
        for (let i = 0; i < 7; i++) this.clink(t + 0.02 + Math.random() * 0.25, 0.2 * k, 1800 + Math.random() * 1600);   // pieces landing
        break;
    }
  }
}
