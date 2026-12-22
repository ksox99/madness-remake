// Music from a folder of the player's own files. In the desktop app you pick a folder once: it's
// remembered, scanned (subfolders too) for mp3/wav/ogg/flac/m4a, and shuffled. In a browser the
// folder picker is used instead (it can't be remembered or rescanned without picking again).
// It's the car radio: it plays (shuffled) only in or around a vehicle, through its little
// speakers; inside, a full but boxy car sound; outside, muffled through the body and fading off.
const EXT = /\.(mp3|wav|ogg|flac|m4a|aac|opus)$/i;
const $ = (id) => document.getElementById(id);

// the host's clips (assets/radio/host<n>.mp3)
const HOST_CLIPS = [1, 2, 3, 4, 5, ...Array.from({ length: 33 }, (_, i) => 10 + i)];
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
    this.el.addEventListener('ended', () => this.ended());
    this.el.addEventListener('error', () => { if (this.host) { this.host = false; this.next(); return; } if (this.tracks.length) { this.bad = (this.bad || 0) + 1; if (this.bad < this.tracks.length) this.next(); } });
    this.el.addEventListener('playing', () => { this.bad = 0; });
    this.node = null;
    this.lvl = 0; this.muf = 1;                   // radio: how loud (0 off .. 1 in the car), how muffled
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
    if (autoplay && this.tracks.length && this.lvl > 0.01) this.play(0);   // (only if you're in a car: it's the radio)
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

  play(p, at = 0) {
    if (!this.tracks.length) return;
    // (joining partway in: the station's been on the air all along)
    if (at > 0) this.el.addEventListener('loadedmetadata', () => { if (this.el.duration > 0) this.el.currentTime = this.el.duration * at; }, { once: true });
    this.connect();
    if (p >= this.order.length) { this.shuffle(); p = 0; }
    this.pos = (p + this.order.length) % this.order.length; this.host = false;
    const t = this.tracks[this.order[this.pos]];
    this.el.src = t.url;
    this.el.play().catch(() => {});
    this.nowPlaying(t.name);
    this.renderUI();
  }
  next() { this.play(this.pos + 1); }
  stopRadio() { this.el.pause(); this.host = false; this.pos = -1; this.lvl = 0; this.applyVolume(true); if (this.tracks.length) this.shuffle(); }
  // between songs, the station's host has a word (a folder of one song gets its own line about that)
  ended() {
    if (this.host || !this.tracks.length) { this.host = false; this.next(); return; }
    // (the host has a word every one to three songs, not after every one)
    if (this.tracks.length > 1) { this.songsLeft = (this.songsLeft ?? Math.floor(Math.random() * 3)) - 1; if (this.songsLeft >= 0) { this.next(); return; } this.songsLeft = Math.floor(Math.random() * 3); }
    let clip;
    if (this.tracks.length === 1) clip = 'onesong';
    else {   // (through all of them in a shuffled order before any comes round again)
      if (!this.hostBag?.length) { this.hostBag = HOST_CLIPS.slice().sort(() => Math.random() - 0.5); if (this.hostBag[0] === this.lastHost) this.hostBag.push(this.hostBag.shift()); }
      this.lastHost = this.hostBag.shift(); clip = 'host' + this.lastHost;
    }
    this.host = true;
    // (fetched into a blob: the desktop app's own scheme won't hand a cross-origin media element its files)
    const C = this.hostUrls || (this.hostUrls = {});
    const go = (u) => { if (!this.host) return; this.el.src = u; this.el.play().catch(() => {}); };
    if (C[clip]) go(C[clip]);
    else fetch(`assets/radio/${clip}.mp3`).then(r => { if (!r.ok) throw 0; return r.blob(); })
      .then(b => go(C[clip] = URL.createObjectURL(b))).catch(() => { this.host = false; this.next(); });
    this.nowPlaying('RADIO HOST');
  }
  prev() { this.play(this.el.currentTime > 4 ? this.pos : this.pos - 1); }
  toggleMute() { this.muted = !this.muted; this.applyVolume(); this.save(); this.renderUI(); this.nowPlaying(this.muted ? 'MUSIC MUTED' : this.current() || 'MUSIC ON'); }
  current() { return this.pos >= 0 && this.tracks.length ? this.tracks[this.order[this.pos]].name : null; }
  // the car radio: in the seat it's a full but boxy little speaker; outside, it's through the
  // body and the glass (all low end) and fades off with distance
  applyVolume(now) {
    const v = this.muted ? 0 : this.volume * this.volume * this.lvl;    // perceptual curve
    if (!this.gain) { this.el.volume = Math.min(1, v); return; }
    const t = this.audio.ctx.currentTime, tc = now ? 0.01 : 0.08, m = this.muf;
    this.gain.gain.setTargetAtTime(v, t, tc);
    // (a car's door speakers: some bass, no air, a honky mid; through the body it's all thump)
    this.hp.frequency.setTargetAtTime(70 + 20 * m, t, tc);
    this.lp.frequency.setTargetAtTime(4200 * Math.pow(600 / 4200, m), t, tc);
    this.mid.gain.setTargetAtTime(6 * (1 - m), t, tc);
    this.dry.gain.setTargetAtTime(1, t, tc);
    this.audio.musicSend.gain.setTargetAtTime(0.08 + 0.25 * m, t, tc);
  }
  // each frame: level 0..1 and muffle 0..1 (from where you are against the car); off for a while: paused
  setRadio(level, muffle, dt) {
    const k = Math.min(1, dt * 6);
    const l = this.lvl + (level - this.lvl) * k, f = this.muf + (muffle - this.muf) * k;
    if (Math.abs(l - this.lvl) > 0.002 || Math.abs(f - this.muf) > 0.002) { this.lvl = l; this.muf = f; this.applyVolume(); }
    if (!this.tracks.length || this.muted) return;
    if (level > 0.01) {
      this.offT = 0;
      if (this.pos < 0) { this.connect(); this.play(0, 0.1 + Math.random() * 0.7); }   // (tune in mid-song)
      else if (this.el.paused) {
        // the station kept playing while you weren't listening: pick up where it would be now
        const gone = this.offAt ? (performance.now() - this.offAt) / 1000 : 0; this.offAt = 0;
        const d = this.el.duration, t = this.el.currentTime + gone;
        if (this.host || !(d > 0) || t > d - 1) { if (gone > 2) this.next(); else this.el.play().catch(() => {}); }
        else { if (gone > 0.5) this.el.currentTime = t; this.el.play().catch(() => {}); }
      }
    }
    else if (!this.el.paused && (this.offT = (this.offT || 0) + dt) > 1) { this.el.pause(); this.offAt = performance.now() - 1000; }
  }
  save() { localStorage.setItem('bleedout.music', JSON.stringify({ volume: this.volume, muted: this.muted })); }

  // called every frame with the game's time scale
  setRate(r) { const v = Math.max(0.5, Math.min(1, r)); if (Math.abs(this.el.playbackRate - v) > 0.01) this.el.playbackRate = v; }

  nowPlaying(name) {
    return;   // (no song names on screen: it's a car radio)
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
