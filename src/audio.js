// Tiny procedural sound kit (WebAudio), no asset files needed.
export class Audio {
  constructor() { this.ctx = null; this.listener = null; }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.55; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }
  setRate(r) { this.rate = r; }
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
    }
  }
}
