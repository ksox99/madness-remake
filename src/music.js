// Music from a folder of the player's own files. In the desktop app you pick a folder once: it's
// remembered, scanned (subfolders too) for mp3/wav/ogg/flac/m4a, and shuffled. In a browser the
// folder picker is used instead (it can't be remembered or rescanned without picking again).
// Playback goes through the room reverb in audio.js and slows down with the game's time.
const EXT = /\.(mp3|wav|ogg|flac|m4a|aac|opus)$/i;
const $ = (id) => document.getElementById(id);

export class Music {
  constructor(audio) {
    this.audio = audio;
    this.bridge = window.bleedoutMusic || null;   // desktop app (preload); null in a browser
    this.tracks = []; this.order = []; this.pos = -1; this.folder = null;
    this.urls = [];                               // object URLs to free (browser mode)
    const saved = JSON.parse(localStorage.getItem('bleedout.music') || '{}');
    this.volume = saved.volume ?? 0.6; this.muted = !!saved.muted;
    this.el = new window.Audio();
    this.el.crossOrigin = 'anonymous';            // lets the files run through Web Audio
    this.el.preservesPitch = false;               // slow motion drags the pitch down too
    this.el.addEventListener('ended', () => this.next());
    this.el.addEventListener('error', () => { if (this.tracks.length) { this.bad = (this.bad || 0) + 1; if (this.bad < this.tracks.length) this.next(); } });
    this.el.addEventListener('playing', () => { this.bad = 0; });
    this.node = null;
    this.env = 0.7;                               // combat envelope (0..1), scales the volume
    this.buildUI();
    if (this.bridge) this.bridge.scan().then((r) => this.load(r, false)).catch(() => {});
  }

  // hook the element into the audio graph once the context exists (needs a user gesture)
  connect() {
    this.audio.init();
    const ctx = this.audio.ctx;
    if (!ctx || this.node) return;
    try {
      this.node = ctx.createMediaElementSource(this.el);
      // volume -> "speaker" filters (highpass, nasal mid bump, lowpass) -> dry level -> music bus (+ room send)
      this.gain = ctx.createGain();
      this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.Q.value = 0.9;
      this.mid = ctx.createBiquadFilter(); this.mid.type = 'peaking'; this.mid.frequency.value = 1400; this.mid.Q.value = 1.1;
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.9;
      this.dry = ctx.createGain();
      this.node.connect(this.gain); this.gain.connect(this.hp); this.hp.connect(this.mid); this.mid.connect(this.lp); this.lp.connect(this.dry); this.dry.connect(this.audio.musicBus);
      this.applyVolume(true);
    } catch { this.node = null; }
    if (ctx.state === 'suspended') ctx.resume();
  }

  load(r, autoplay = true) {
    if (!r) return;
    this.folder = r.folder; this.missing = r.missing;
    this.tracks = r.tracks || [];
    this.shuffle();
    this.renderUI();
    if (autoplay && this.tracks.length) this.play(0);
  }
  shuffle() {
    this.order = this.tracks.map((_, i) => i);
    for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
    this.pos = -1;
  }

  async pick() {
    this.connect();
    if (this.bridge) { this.load(await this.bridge.pick()); return; }
    $('musicfiles').click();      // browser: folder input; handled in onFiles
  }
  async rescan() {
    this.connect();
    if (this.bridge) { const wasPlaying = !this.el.paused; this.load(await this.bridge.scan(), !wasPlaying); return; }
    this.pick();
  }
  onFiles(files) {
    for (const u of this.urls) URL.revokeObjectURL(u);
    const list = [...files].filter((f) => EXT.test(f.name)).sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name));
    this.urls = list.map((f) => URL.createObjectURL(f));
    const folder = list[0]?.webkitRelativePath?.split('/')[0] || (files.length ? 'selected folder' : null);
    this.load({ folder, tracks: list.map((f, i) => ({ name: f.name.replace(EXT, ''), url: this.urls[i] })) });
  }

  play(p) {
    if (!this.tracks.length) return;
    this.connect();
    if (p >= this.order.length) { this.shuffle(); p = 0; }
    this.pos = (p + this.order.length) % this.order.length;
    const t = this.tracks[this.order[this.pos]];
    this.el.src = t.url;
    this.el.play().catch(() => {});
    this.nowPlaying(t.name);
    this.renderUI();
  }
  next() { this.play(this.pos + 1); }
  prev() { this.play(this.el.currentTime > 4 ? this.pos : this.pos - 1); }
  toggleMute() { this.muted = !this.muted; this.applyVolume(); this.save(); this.renderUI(); this.nowPlaying(this.muted ? 'MUSIC MUTED' : this.current() || 'MUSIC ON'); }
  current() { return this.pos >= 0 && this.tracks.length ? this.tracks[this.order[this.pos]].name : null; }
  // The combat envelope drives the whole sound, not just the level. Calm: a tinny, boxy ceiling
  // speaker somewhere in the room, mostly heard through the reverb. Combat: full range, dry, up front.
  applyVolume(now) {
    const v = this.muted ? 0 : this.volume * this.volume * this.env;    // perceptual curve
    if (!this.gain) { this.el.volume = Math.min(1, v); return; }
    const t = this.audio.ctx.currentTime, tc = now ? 0.01 : 0.08;
    const k = Math.min(1, Math.max(0, (this.env - 0.42) / 0.58));      // 0 calm .. 1 full combat
    const ease = k * k * (3 - 2 * k);
    this.gain.gain.setTargetAtTime(v, t, tc);
    this.hp.frequency.setTargetAtTime(420 * Math.pow(20 / 420, ease), t, tc);      // 420 Hz -> 20 Hz
    this.lp.frequency.setTargetAtTime(2600 * Math.pow(20000 / 2600, ease), t, tc); // 2.6 kHz -> 20 kHz
    this.mid.gain.setTargetAtTime(7 * (1 - ease), t, tc);                            // +7 dB honk -> flat
    this.dry.gain.setTargetAtTime(0.5 + 0.5 * ease, t, tc);
    this.audio.musicSend.gain.setTargetAtTime(1.1 - 0.85 * ease, t, tc);            // far away -> up front
  }
  // combat envelope: fast attack when fighting starts, slow release after it ends
  setIntensity(target, dt) {
    const rate = target > this.env ? 2.6 : 0.16;
    const e = this.env + (target - this.env) * Math.min(1, dt * rate * 4);
    if (Math.abs(e - this.env) > 0.002) { this.env = e; this.applyVolume(); }
  }
  save() { localStorage.setItem('bleedout.music', JSON.stringify({ volume: this.volume, muted: this.muted })); }

  // called every frame with the game's time scale
  setRate(r) { const v = Math.max(0.5, Math.min(1, r)); if (Math.abs(this.el.playbackRate - v) > 0.01) this.el.playbackRate = v; }

  nowPlaying(name) {
    const el = $('nowplaying'); if (!el) return;
    el.textContent = '♪ ' + name;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  }

  buildUI() {
    $('musicpick').addEventListener('click', () => this.pick());
    $('musicscan').addEventListener('click', () => this.rescan());
    $('musicprev').addEventListener('click', () => this.prev());
    $('musicnext').addEventListener('click', () => { if (this.pos < 0) this.play(0); else this.next(); });
    $('musicmute').addEventListener('click', () => this.toggleMute());
    $('musicvol').value = Math.round(this.volume * 100);
    $('musicvol').addEventListener('input', (e) => { this.volume = e.target.value / 100; this.applyVolume(); this.save(); });
    $('musicfiles').addEventListener('change', (e) => this.onFiles(e.target.files));
    this.renderUI();
  }
  renderUI() {
    const n = this.tracks.length;
    $('musicfolder').textContent = this.folder
      ? (this.missing ? `${this.folder} (not found)` : this.folder)
      : 'no folder chosen';
    $('musicfolder').title = this.folder || '';
    $('musiccount').textContent = this.folder ? `${n} track${n === 1 ? '' : 's'}` : '';
    $('musicnow').textContent = this.current() ? '♪ ' + this.current() : (n ? 'press ▶ to play' : '');
    $('musicmute').textContent = this.muted ? 'UNMUTE' : 'MUTE';
    $('musicscan').style.display = this.bridge ? '' : 'none';
    for (const id of ['musicprev', 'musicnext']) $(id).disabled = !n;
  }
}
