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
    if (Math.abs(this.ky) < 0.75) { this.ky = 0; this.set(0); }   // (let go between gears: neutral)
    this.v = null; this.cv.style.display = 'none';
  }
  // the mouse, while held: the knob follows along the slots
  move(dx, dy) {
    if (!this.v) return;
    const s = 0.012;
    // (some play in the gate: the knob wobbles a little off the slot it's in, in whatever way you push,
    // up to its slop, and the rest of the push moves it along the slot)
    const SL = 0.2; this.ox = (this.ox || 0) * 0.82 + dx * s * 0.6; this.oy = (this.oy || 0) * 0.82 + dy * s * 0.6;
    const ol = Math.hypot(this.ox, this.oy); if (ol > SL) { this.ox *= SL / ol; this.oy *= SL / ol; }
    // (neutral's a wide, springy spot: near the rail the knob's pulled onto it, and a push sideways
    // from anywhere near it takes it straight onto the rail)
    // (the neutral lane, side to side, is the easy way: on it a push that's at all sideways slides the
    // knob along the lane, a wobble of up or down in it ignored; it only drops into a column's slot
    // when the push is clearly up or down)
    const onRail = Math.abs(this.ky) < 0.3, side = Math.abs(dx) > Math.abs(dy) * 0.6;
    if (Math.abs(this.ky) < 0.45 && side) this.ky = 0;
    if (onRail && side) this.kx = Math.max(-1, Math.min(1, this.kx + dx * s));
    // (up or down only in a column: it snaps into the nearest one if it's close)
    const col = COLS.reduce((a, b) => Math.abs(b - this.kx) < Math.abs(a - this.kx) ? b : a);
    if ((!side || !onRail) && Math.abs(col - this.kx) < 0.3) {
      if (dy && onRail) this.kx = col;
      if (this.kx === col) this.ky = Math.max(-1, Math.min(1, this.ky + dy * s));
    }
    if (Math.abs(this.ky) < 0.14 && Math.abs(dy) < Math.abs(dx)) this.ky *= 0.7;   // (settling onto the rail as you slide across)
    const g = Math.abs(this.ky) > 0.75 && this.kx === col ? GEARS[`${col},${Math.sign(this.ky)}`] : 0;
    this.set(g);
    this.draw();
  }
  set(g) {
    const v = this.v; if (!v || v.gear === g) return;
    const was = v.gear ?? 0; v.gear = g;
    if (g !== 0 || was !== 0) this.game.audio.shiftClunk?.(g !== 0, Math.abs(v.vel.dot(v.axis(2, v.vel.clone()))) / (v.def.vmax || 24), !!v.radio);   // (kerchunk into gear; just the rattle out of one)
    if (g !== 0 && was !== 0) v.rpm = Math.min(1, Math.max(0.15, Math.abs(v.vel.dot(v.axis(2, v.vel.clone()))) / (v.gearTop(g) || 1)));   // (the revs jump to the new gear)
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
