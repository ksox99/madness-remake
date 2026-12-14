// Tiny procedural sound kit (WebAudio), no asset files needed.
export class Audio {
  constructor() { this.ctx = null; this.listener = null; }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(this.ctx.destination);
      // room reverb bus, shared by sound effects and music: convolver -> darkening lowpass -> out
      const c = this.ctx;
      this.verb = c.createConvolver();
      this.verbLP = c.createBiquadFilter(); this.verbLP.type = 'lowpass'; this.verbLP.frequency.value = 6500;
      this.verbOut = c.createGain(); this.verbOut.gain.value = 1;
      this.verb.connect(this.verbLP); this.verbLP.connect(this.verbOut); this.verbOut.connect(c.destination);
      this.sfxSend = c.createGain(); this.sfxSend.gain.value = 0.3; this.master.connect(this.sfxSend); this.sfxSend.connect(this.verb);
      // music: its own dry bus plus a send into the same room
      this.musicBus = c.createGain(); this.musicBus.gain.value = 1; this.musicBus.connect(c.destination);
      this.musicSend = c.createGain(); this.musicSend.gain.value = 0.35; this.musicBus.connect(this.musicSend); this.musicSend.connect(this.verb);
      this.setRoom(this.roomSize || { hx: 28, height: 5 });
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }
  setRate(r) { this.rate = r; }
  // A new room: synthesize an impulse response sized to it. Bigger, taller halls ring longer and wetter.
  setRoom({ hx, height }) {
    this.roomSize = { hx, height };
    if (!this.ctx) return;
    const c = this.ctx, sr = c.sampleRate;
    const size = Math.min(1, Math.max(0, (hx - 20) / 26 * 0.7 + (height - 4) / 4 * 0.3));
    const T = 0.8 + size * 1.5;                       // RT60-ish decay, seconds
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
    this.roomWet = 0.75 + size * 0.5;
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
  burst(t0, dur, freq, q, gain, type = 'lowpass') {
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = this.rate || 1;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
  }
  tone(t0, dur, f0, f1, gain, type = 'sine') {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  play(name, v = 1, pos) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = v * this.vol(pos);
    if (k < 0.02) return;
    switch (name) {
      case 'pistol': this.burst(t, 0.18, 2500, 0.7, 0.9 * k); this.tone(t, 0.12, 160, 50, 0.6 * k); break;
      case 'shotgun': this.burst(t, 0.4, 1600, 0.5, 1.2 * k); this.tone(t, 0.25, 110, 35, 0.9 * k); break;
      case 'rifle': this.burst(t, 0.14, 3200, 0.8, 0.8 * k); this.tone(t, 0.09, 200, 60, 0.5 * k); break;
      case 'smg': this.burst(t, 0.1, 2800, 0.8, 0.6 * k); break;
      case 'swing': this.burst(t, 0.22, 900, 2, 0.4 * k, 'bandpass'); break;
      case 'slash': this.burst(t, 0.16, 1800, 1.2, 0.6 * k, 'bandpass'); this.burst(t + 0.02, 0.25, 380, 2.5, 0.7 * k, 'bandpass'); break;
      case 'stab': this.burst(t, 0.12, 300, 3, 0.9 * k, 'bandpass'); this.tone(t, 0.1, 140, 70, 0.4 * k); break;
      case 'thud': this.tone(t, 0.18, 90, 40, 0.9 * k); this.burst(t, 0.12, 500, 1, 0.5 * k); break;
      case 'impact': this.burst(t, 0.09, 700, 1.5, 0.6 * k, 'bandpass'); this.tone(t, 0.07, 120, 60, 0.3 * k); break;
      case 'splat': this.burst(t, 0.2, 450, 3, 0.5 * k, 'bandpass'); break;
      case 'ric': this.tone(t, 0.12, 2400 + Math.random() * 1500, 900, 0.07 * k, 'triangle'); this.burst(t, 0.05, 4000, 1, 0.2 * k, 'highpass'); break;
      case 'heart': this.tone(t, 0.12, 55, 40, 0.9 * k); this.tone(t + 0.16, 0.1, 50, 38, 0.6 * k); break;
      case 'switch': this.tone(t, 0.05, 900, 600, 0.15 * k, 'square'); break;
      case 'silenced': this.burst(t, 0.07, 1400, 1.5, 0.35 * k, 'bandpass'); this.tone(t, 0.04, 300, 120, 0.12 * k); break;
      case 'magnum': this.burst(t, 0.3, 2000, 0.6, 1.2 * k); this.tone(t, 0.2, 120, 35, 0.9 * k); break;
      case 'heavy': this.burst(t, 0.18, 2200, 0.7, 0.95 * k); this.tone(t, 0.12, 140, 45, 0.6 * k); break;
      case 'minigun': this.burst(t, 0.06, 2600, 0.9, 0.55 * k); this.tone(t, 0.04, 170, 80, 0.3 * k); break;
      case 'spin': this.tone(t, 0.06, 220 + Math.random() * 40, 200, 0.05 * k, 'sawtooth'); break;
      case 'rail': this.tone(t, 0.5, 2400, 180, 0.4 * k, 'sawtooth'); this.burst(t, 0.35, 5000, 0.8, 0.8 * k, 'highpass'); this.tone(t, 0.3, 90, 30, 0.8 * k); break;
      case 'rocket': this.burst(t, 0.6, 900, 0.6, 1.0 * k); this.tone(t, 0.4, 160, 60, 0.4 * k); break;
      case 'gl': this.tone(t, 0.12, 180, 70, 0.9 * k); this.burst(t, 0.1, 700, 1, 0.5 * k); break;
      case 'flame': this.burst(t, 0.3, 600, 0.4, 0.45 * k); break;
      case 'ignite': this.burst(t, 0.5, 400, 0.5, 0.7 * k); this.burst(t, 0.2, 2500, 1, 0.2 * k, 'highpass'); break;
      case 'jet': this.burst(t, 0.3, 350, 0.5, 0.5 * k); break;
      case 'zap': for (let i = 0; i < 4; i++) this.tone(t + i * 0.03, 0.03, 1800 + Math.random() * 1500, 900, 0.08 * k, 'square'); this.burst(t, 0.12, 6000, 1, 0.25 * k, 'highpass'); break;
      case 'beep': this.tone(t, 0.08, 1850, 1850, 0.22 * k, 'square'); break;
      case 'explode': this.burst(t, 1.4, 500, 0.4, 1.8 * k); this.burst(t, 0.3, 2500, 0.5, 1.0 * k); this.tone(t, 0.8, 70, 22, 1.4 * k); break;
      case 'shatter':
        this.burst(t, 0.25, 4500, 1.5, 0.9 * k, 'highpass'); this.tone(t, 0.15, 160, 60, 0.5 * k);
        for (let i = 0; i < 7; i++) this.tone(t + 0.02 + Math.random() * 0.25, 0.08, 3000 + Math.random() * 3500, 2500, 0.06 * k, 'triangle');
        break;
    }
  }
}
