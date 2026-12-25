// The manual gearbox's stick (an option, off by default): hold the middle mouse button and the gate
// comes up at the bottom of the screen; drag the knob through it into a gear. An H: 1-3-5 across the
// top, 2-4-R along the bottom, neutral the rail across the middle. The knob only slides along the
// slots: sideways on the neutral rail, up and down in a column. It's in gear once it's most of the way
// into a slot; let go part way and it springs back to the rail (neutral). Shown only while held.
const COLS = [-1, 0, 1];
const GEARS = { '-1,-1': 1, '-1,1': 2, '0,-1': 3, '0,1': 4, '1,-1': 5, '1,1': -1 };
const POS = { 1: [-1, -1], 2: [-1, 1], 3: [0, -1], 4: [0, 1], 5: [1, -1], '-1': [1, 1], 0: [0, 0] };

export class Shifter {
  constructor(game) {
    this.game = game; this.v = null; this.kx = 0; this.ky = 0;
    const c = this.cv = document.createElement('canvas'); c.width = 200; c.height = 150;
    c.style.cssText = 'position:fixed;left:50%;bottom:185px;transform:translateX(-50%);width:200px;height:150px;z-index:21;pointer-events:none;display:none';
    document.body.appendChild(c);
  }
  get on() { return !!this.v; }
  start(v) {
    this.ox = this.oy = 0; this._relax ||= setInterval(() => { if (!this.v || (Math.abs(this.ox) < 0.005 && Math.abs(this.oy) < 0.005)) return; this.ox *= 0.7; this.oy *= 0.7; this.draw(); }, 33);   // (left alone, it settles back into the slot)
    this.v = v; const p = POS[v.gear ?? 0] || [0, 0]; this.kx = p[0]; this.ky = p[1];
    this.cv.style.display = 'block'; this.draw();
  }
  end() {
    if (!this.v) return;
    // (let go most of the way into a slot: it drops on in; short of that, back to neutral)
    const g = this.gearAt(0.4); if (g) { this.ky = Math.sign(this.ky); this.set(g); } else { this.ky = 0; this.set(0); }
    this.v = null; this.cv.style.display = 'none';
  }
  // the mouse, while held. On the neutral rail it slides freely side to side (an up or down push just
  // leans it off the rail, with plenty of give); a column takes it once it leans toward a slot by a
  // column it's at or sliding toward, so a diagonal from neutral goes on into the corner gear. In a
  // slot it runs up and down, a sideways push leaning it, and near the rail a sideways shove pops it
  // back onto the rail
  move(dx, dy) {
    if (!this.v) return;
    const s = 0.014, TOL = 0.3, cl = (x, a) => Math.max(-a, Math.min(a, x));
    let ox = this.ox || 0, oy = this.oy || 0;
    if (Math.abs(this.ky) >= 0.2) {
      this.ky = cl(this.ky + dy * s, 1); ox = cl(ox + dx * s * 0.7, TOL);
      if (Math.abs(this.ky) < 0.4 && Math.abs(dx) > Math.abs(dy) * 1.5) { this.ky = 0; ox = 0; }
      if (Math.abs(this.ky) < 0.2) { this.ky = 0; oy = 0; }
    } else {
      this.ky = 0; this.kx = cl(this.kx + dx * s, 1); oy = cl(oy + dy * s, TOL); ox = 0;
      const c = COLS.reduce((a, b) => Math.abs(b - this.kx) < Math.abs(a - this.kx) ? b : a), off = c - this.kx;
      const toward = Math.abs(dx) < Math.abs(dy) * 0.5 || (Math.abs(off) > 0.02 && Math.sign(off) === Math.sign(dx)) || Math.abs(off) < 0.02 && Math.abs(dx) < Math.abs(dy);
      if (Math.abs(off) < 0.4 && Math.abs(oy) > 0.12 && toward) { this.kx = c; this.ky = Math.sign(oy) * 0.25; oy = 0; }
    }
    this.ox = ox; this.oy = oy;
    this.set(this.gearAt());
    this.draw();
  }
  gearAt(th = 0.55) { return Math.abs(this.ky) > th && COLS.includes(this.kx) ? GEARS[`${this.kx},${Math.sign(this.ky)}`] : 0; }
  set(g) {
    const v = this.v; if (!v || v.gear === g) return;
    const was = v.gear ?? 0; v.gear = g;
    if (g !== 0 || was !== 0) this.game.audio.shiftClunk?.(g !== 0, Math.abs(v.vel.dot(v.axis(2, v.vel.clone()))) / (v.def.vmax || 24), !!v.radio);   // (kerchunk into gear; just the rattle out of one)
    if (g !== 0 && was !== 0) v.rpm = Math.min(1.4, Math.max(0.15, Math.abs(v.vel.dot(v.axis(2, v.vel.clone()))) / (v.gearTop(g) || 1)));   // (the revs jump to the new gear)
  }
  draw() {
    const c = this.cv.getContext('2d'), W = 200, H = 150, X = (x) => W / 2 + x * 60, Y = (y) => H / 2 + y * 48;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(10,11,13,.72)'; c.strokeStyle = '#2f3238'; c.lineWidth = 1; c.beginPath(); c.roundRect?.(2, 2, W - 4, H - 4, 10); c.fill(); c.stroke();
    // the gate
    c.strokeStyle = '#4a4d55'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath();
    c.moveTo(X(-1), Y(0)); c.lineTo(X(1), Y(0));
    for (const x of COLS) { c.moveTo(X(x), Y(-1)); c.lineTo(X(x), Y(1)); }
    c.stroke();
    const g = this.v?.gear ?? 0;
    c.font = '13px "Courier New", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [k, [x, y]] of Object.entries(POS)) {
      if (k === '0') continue; const lab = k === '-1' ? 'R' : k;
      c.fillStyle = +k === g ? '#d4a017' : '#9a958a'; c.fillText(lab, X(x) + (x < 0 ? -16 : 16), Y(y));
    }
    c.fillStyle = g === 0 ? '#d4a017' : '#5a5650'; c.fillText('N', X(0) + 16, Y(0) - 12);
    // the knob
    c.fillStyle = g ? '#d4a017' : '#e6e1d5'; c.beginPath(); c.arc(X(this.kx + (this.ox || 0)), Y(this.ky + (this.oy || 0)), 8, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
  }
}
