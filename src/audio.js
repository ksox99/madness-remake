// Tiny procedural sound kit (WebAudio), no asset files needed.
// Blood's own sounds (sprays, squirts, splats and the wet layer of hits) can be switched off here.
const BLOOD_SOUNDS = false;   // wet sounds (squelches, squirts, splats): off
export class Audio {
  constructor() { this.ctx = null; this.listener = null; }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const c = this.ctx;
      // everything ends up here: straight out, or (bodycam) through a cheap body mic (see setBodycam)
      this.out = c.createGain();
      this.dry = c.createGain(); this.out.connect(this.dry); this.dry.connect(c.destination);
      // sound effects: master -> drive (soft-clipping saturation, the crunch) -> a fast, hard
      // compressor (the punch: everything slams up loud and the transient pokes through) -> out
      this.master = c.createGain(); this.master.gain.value = 1.0;
      this.drive = c.createWaveShaper(); this.drive.curve = this.satCurve(2.2); this.drive.oversample = '2x';
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16; this.comp.knee.value = 6; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.12;
      this.post = c.createGain(); this.post.gain.value = 1.15;
      this.master.connect(this.drive); this.drive.connect(this.comp); this.comp.connect(this.post); this.post.connect(this.out);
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
      const clip = c.createWaveShaper(); clip.curve = this.satCurve(7); clip.oversample = '2x';
      const sq = c.createDynamicsCompressor(); sq.threshold.value = -34; sq.knee.value = 2; sq.ratio.value = 16; sq.attack.value = 0.001; sq.release.value = 0.09;
      const mk = c.createGain(); mk.gain.value = 1.6;
      this.camIn.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(clip); clip.connect(sq); sq.connect(mk); mk.connect(c.destination);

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
  burst(t0, dur, freq, q, gain, type = 'lowpass', out = this.master, f1) {
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = this.rate || 1;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
  }
  tone(t0, dur, f0, f1, gain, type = 'sine', out = this.master) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // a dull little metal clink: noise rung through a few inharmonic bands, pitch held still and short
  // (a pure tone sliding down reads as a bird chirp through the bodycam mic)
  clink(t0, gain, f = 2000 + Math.random() * 900) {
    for (const [m, a] of [[1, 1], [1.53, 0.6], [2.31, 0.35]]) this.burst(t0, 0.025 + Math.random() * 0.02, f * m, 14, gain * a, 'bandpass');
    this.burst(t0, 0.006, 3500, 0.7, gain * 0.5, 'bandpass');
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
    const target = Math.min(1, lvl) * 0.55;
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
    const t = this.ctx.currentTime, k = v * this.vol(pos);
    if (k < 0.02) return;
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
      case 'ric': this.tone(t, 0.12, 2400 + Math.random() * 1500, 900, 0.07 * k, 'triangle'); this.burst(t, 0.05, 4000, 1, 0.2 * k, 'highpass'); break;
      // raising (or lowering) the gun: a cloth swish, and the gear on you shifting: the magazine
      // rattling in its well, a carabiner or two chinking (all very quiet)
      // gear on the move (a step, a sharp turn): a short swish, and now and then a chink or the mag
      case 'gear': {
        this.burst(t, 0.1 + Math.random() * 0.05, 1300 + Math.random() * 500, 0.9, 0.09 * k, 'bandpass', this.master, 800);
        if (Math.random() < 0.55) { const tt = t + 0.02 + Math.random() * 0.06; this.clink(tt, 0.03 * k); }
        if (Math.random() < 0.35) this.burst(t + 0.01, 0.025, 900, 3, 0.035 * k, 'bandpass', this.master, 1300);
        break;
      }
      case 'aim': case 'unaim': {
        const up = name === 'aim', g = up ? 1 : 0.6;
        this.burst(t, up ? 0.22 : 0.16, 1500, 0.9, 0.16 * k * g, 'bandpass', this.master, 700);       // cloth
        this.burst(t + 0.03, 0.12, 3200, 1.2, 0.05 * k * g, 'bandpass', this.master, 2200);          // (its rustle)
        for (let i = 0, n = up ? 3 : 2; i < n; i++) {
          const tt = t + 0.04 + i * (0.035 + Math.random() * 0.05);
          this.clink(tt, 0.04 * k * g);                                                            // chink
        }
        this.burst(t + 0.02, 0.03, 900, 3, 0.05 * k * g, 'bandpass', this.master, 1300);             // mag in the well
        break;
      }
      case 'footrun': this.footstep(t, k * 0.8, extra); break;
      case 'heart': this.tone(t, 0.12, 55, 40, 0.9 * k); this.tone(t + 0.16, 0.1, 50, 38, 0.6 * k); break;
      case 'switch': this.tone(t, 0.05, 900, 600, 0.15 * k, 'square'); break;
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
      case 'magout': this.crack(t, 0.2 * k, 3000); this.burst(t + 0.02, 0.12, 1400, 2, 0.3 * k, 'bandpass', this.master, 700); break;
      case 'magin': this.crack(t, 0.38 * k, 2200); this.thump(t, 0.05, 240, 120, 0.3 * k); break;
      case 'rack': this.crack(t, 0.3 * k, 3800); this.burst(t + 0.06, 0.06, 2000, 3, 0.3 * k, 'bandpass'); this.crack(t + 0.14, 0.36 * k, 3000); break;
      case 'shell': this.crack(t, 0.2 * k, 2600); this.thump(t, 0.04, 300, 160, 0.2 * k); break;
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
