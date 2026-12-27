// The map (M): a rugged field PDA held up in front of you, its screen a north-up map of the area:
// the lie of the land shaded with contour lines, the roads, the buildings, the places by name, any
// vehicles about, and you (an arrow, the way you're facing). The scroll wheel zooms in and out.
const $ = (id) => document.getElementById(id);
const NAMES = { quarry: 'QUARRY', sawmill: 'SAWMILL', trailerpark: 'TRAILER PARK', market: 'MARKET', warehouse: 'WAREHOUSES', base: 'MILITIA BASE', village: 'VILLAGE', compound: 'COMPOUND', oasis: 'OASIS', gas: 'GAS STATION', outpost: 'OUTPOST', crash: 'CRASH SITE', junkyard: 'JUNKYARD', tower: 'RADIO TOWER', bunker: 'BUNKER', graveyard: 'GRAVEYARD', watertower: 'WATER TOWER', motel: 'MOTEL', ruins: 'RUINS', camp: 'CAMP', checkpoint: 'CHECKPOINT', town: 'TOWN', airport: 'AIRFIELD', farm: 'FARM', cabins: 'CABINS' };

// a mark on the minimap as a little coloured badge with a picture of what it is (a pump for gas, a gun
// for the gun shop, a bag for a store, a house for your warehouse, a car for the DMV, a plane for the
// ride, a crosshair for trouble, a ! for someone with work), kept upright as the map turns
const iconOf = (m) => {
  const L = (m.label || '').toUpperCase();
  if (/GAS/.test(L)) return 'gas'; if (/GUN|AMMO/.test(L)) return 'gun'; if (/DMV/.test(L)) return 'car';
  if (/WAREHOUSE/.test(L)) return 'home'; if (/JET|HELI|AIRFIELD/.test(L)) return 'plane'; if (/HIGHWAY/.test(L)) return 'road';
  if (/STORE|TRADER|SHOP|DINER|BAR|TAVERN/.test(L)) return 'shop';
  if (m.col === '#ff4a3a' || /GANG|BLOCK|TARGET|HOSTILE/.test(L)) return 'target';
  if (m.col === '#7dcf7a' || m.col === '#ffcf4a') return 'job';
  return 'dot';
};
// a vehicle seen from above, nose to -y: a body with rounded ends, the windscreen and rear glass
// dark across it, and four tyres at the corners (size: half-length)
function carTop(ctx, h, col, stroke) {
  const w = h * 0.62, t = h * 0.22;
  ctx.fillStyle = '#111';
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(a * w - (a > 0 ? t * 0.55 : t * 0.45), b * h * 0.58 - t * 0.6, t, t * 1.2);
  ctx.beginPath(); ctx.roundRect(-w, -h, w * 2, h * 2, w * 0.55); ctx.fillStyle = col; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, h * 0.14); ctx.stroke(); }
  ctx.fillStyle = 'rgba(10,14,18,0.85)';
  ctx.beginPath(); ctx.moveTo(-w * 0.78, -h * 0.28); ctx.lineTo(-w * 0.62, -h * 0.55); ctx.lineTo(w * 0.62, -h * 0.55); ctx.lineTo(w * 0.78, -h * 0.28); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-w * 0.74, h * 0.42); ctx.lineTo(-w * 0.6, h * 0.62); ctx.lineTo(w * 0.6, h * 0.62); ctx.lineTo(w * 0.74, h * 0.42); ctx.closePath(); ctx.fill();
}
function markIcon(ctx, x, y, m, rot) {
  const k = iconOf(m);
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = m.col || '#ffcf4a'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, k === 'dot' ? 6 : 10.5, 0, 7); ctx.fill(); ctx.stroke();
  if (k !== 'dot') {
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    const R = (a, b, c, d) => ctx.fillRect(a, b, c, d), L = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); };
    if (k === 'gas') { R(-5, -5, 6, 11); ctx.fillStyle = m.col; R(-4, -4, 4, 3); ctx.fillStyle = '#111'; L([1, -3, 4, -1, 4, 4, 2, 5]); }
    else if (k === 'gun') { R(-6, -4, 11, 3.5); R(-6, -4, 3.5, 9); R(0, -1, 2, 2); }
    else if (k === 'shop') { R(-5, -2, 10, 8); ctx.beginPath(); ctx.arc(0, -2, 3, Math.PI, 0); ctx.stroke(); }
    else if (k === 'home') { ctx.beginPath(); ctx.moveTo(-6, -0.5); ctx.lineTo(0, -6); ctx.lineTo(6, -0.5); ctx.closePath(); ctx.fill(); R(-4.5, -1, 9, 7); ctx.fillStyle = m.col; R(-1.2, 2, 2.4, 4); }
    else if (k === 'car') {
      // a car side-on: long low body with a bonnet and boot, a sloped cabin with two windows, two wheels
      ctx.beginPath(); ctx.moveTo(-7.5, 3); ctx.lineTo(-7.5, 0); ctx.lineTo(-4.5, -0.5); ctx.lineTo(-2.5, -4.2); ctx.lineTo(2.8, -4.2); ctx.lineTo(4.8, -0.5); ctx.lineTo(7.5, 0.2); ctx.lineTo(7.5, 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = m.col || '#ffcf4a';
      ctx.beginPath(); ctx.moveTo(-3.4, -0.9); ctx.lineTo(-2, -3.3); ctx.lineTo(-0.2, -3.3); ctx.lineTo(-0.2, -0.9); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0.6, -0.9); ctx.lineTo(0.6, -3.3); ctx.lineTo(2.3, -3.3); ctx.lineTo(3.8, -0.9); ctx.closePath(); ctx.fill();
      for (const wx of [-4.2, 4.2]) { ctx.beginPath(); ctx.arc(wx, 3.2, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(wx, 3.2, 1.9, 0, 7); ctx.fill(); ctx.fillStyle = m.col || '#ffcf4a'; ctx.beginPath(); ctx.arc(wx, 3.2, 0.7, 0, 7); ctx.fill(); }
    }
    else if (k === 'plane') { L([0, -7, 0, 7]); L([-7, 0, 7, 0]); L([-3, 6, 3, 6]); }
    else if (k === 'road') { L([0, 6, 0, -5]); L([-4, -1, 0, -6, 4, -1]); }
    else if (k === 'target') { ctx.beginPath(); ctx.arc(0, 0, 5, 0, 7); ctx.stroke(); L([0, -8, 0, -2]); L([0, 2, 0, 8]); L([-8, 0, -2, 0]); L([2, 0, 8, 0]); }
    else if (k === 'job') { R(-1.4, -7, 2.8, 9); R(-1.4, 4, 2.8, 2.8); }
  }
  ctx.restore();
}
export class PDA {
  constructor(game) {
    this.game = game; this.open = false; this.zoomK = 2.5; this.base = null; this.baseFor = null;
    const css = document.createElement('style');
    css.textContent = `
#pda{position:fixed;left:50%;top:50%;transform:translate(-50%,-46%) scale(.96);opacity:0;pointer-events:none;transition:transform .22s ease-out,opacity .18s;z-index:40;
 width:min(86vh,92vw);aspect-ratio:0.86;box-sizing:border-box;padding:3.2% 4% 11%;border-radius:4.5% / 3.8%;
 background:linear-gradient(160deg,#4a4f3e 0%,#363a2c 45%,#2a2d22 100%);box-shadow:0 30px 80px #000c, inset 0 2px 0 #6a7058, inset 0 -3px 0 #1a1c14, inset 0 0 0 3px #2a2d21;}
#pda.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
#pda .bar{display:flex;justify-content:space-between;align-items:center;font:600 1.7vh/1 monospace;letter-spacing:.25em;color:#c8c9a8;opacity:.85;margin:0 1% 2.2%}
#pda .bar i{display:inline-block;width:.8vh;height:.8vh;border-radius:50%;background:#7dff7a;box-shadow:0 0 6px #7dff7a;margin-right:.8vh;vertical-align:middle}
#pda .scr{position:relative;width:100%;aspect-ratio:1;border-radius:1.6%;overflow:hidden;background:#111;box-shadow:inset 0 0 0 2px #0c0d09,0 0 0 4px #1f2119,0 0 0 5px #545a46}
#pda canvas{width:100%;height:100%;display:block;image-rendering:auto}
#pda .scr:after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,#0000 0 2px,#0001 2px 3px),radial-gradient(ellipse at 50% 40%,#fff1 0%,#0000 55%,#0004 100%)}
#pda .btns{position:absolute;left:0;right:0;bottom:3.2%;display:flex;justify-content:center;gap:5%}
#pda .btns b{width:11%;aspect-ratio:2.2;border-radius:40%;background:linear-gradient(#2b2d25,#1a1b16);box-shadow:inset 0 1px 0 #555b48,0 2px 3px #0008}
#pda .hint{position:absolute;left:0;right:0;bottom:.9%;text-align:center;font:1.25vh monospace;letter-spacing:.3em;color:#a6a888;opacity:.6}
#pda .screw{position:absolute;width:1.4vh;height:1.4vh;border-radius:50%;background:radial-gradient(circle at 35% 35%,#8a8f78,#2a2c22);box-shadow:inset 0 0 0 1px #1b1c16}
#pda .screw:after{content:'';position:absolute;left:20%;right:20%;top:45%;height:10%;background:#1b1c16}`;
    document.head.appendChild(css);
    const el = this.el = document.createElement('div'); el.id = 'pda';
    el.innerHTML = `<div class="bar"><span><i></i>FIELD NAV</span><span id="pdat">GPS</span></div><div class="scr"><canvas id="pdac" width="1024" height="1024"></canvas></div><div class="btns"><b></b><b></b><b></b></div><div class="hint">SCROLL · ZOOM &nbsp; MOUSE · MOVE CURSOR · RMB · DRAG &nbsp; LMB · PING &nbsp; M · CLOSE</div>`
      + ['left:2.2%;top:1.6%', 'right:2.2%;top:1.6%', 'left:2.2%;bottom:1.6%', 'right:2.2%;bottom:1.6%'].map(s => `<div class="screw" style="${s}"></div>`).join('');
    document.body.appendChild(el);
    this.cv = el.querySelector('canvas'); this.ctx = this.cv.getContext('2d');
  }
  toggle() { if (this.open) this.close(); else this.show(); }
  show() {
    this.open = true; this.el.classList.add('on');
    this.game.audio.play('gear', 0.6);
    const env = this.game.env;
    if (this.baseFor !== env) this.makeBase(env);
    this.cur = null; this.pan = { x: 0, z: 0 }; this._panT = 0;
    this.draw();
  }
  close() { this.drag = false; if (!this.open) return; this.open = false; this.el.classList.remove('on'); }
  // the cursor, moved by the mouse (right button held): it starts where you are each time the map opens
  moveCursor(dx, dy) {
    const V = this.view; if (!V || !this.cur) return;
    const k = V.span / (this.cv.clientWidth || 600);
    // (right button held: the map's dragged under the cursor, which stays put on the screen)
    if (this.drag) {
      const P = this.pan || (this.pan = { x: 0, z: 0 }), pl = this.game.player, lim = this.half - V.span / 2;
      if (!pl) return;
      const nx = Math.max(-lim, Math.min(lim, pl.root.x + P.x - dx * k)), nz = Math.max(-lim, Math.min(lim, pl.root.z + P.z - dy * k));
      this.cur.x += nx - (pl.root.x + P.x); this.cur.z += nz - (pl.root.z + P.z);
      P.x = nx - pl.root.x; P.z = nz - pl.root.z;
      return;
    }
    this.cur.x = Math.max(V.cx - V.span / 2, Math.min(V.cx + V.span / 2, this.cur.x + dx * k));
    this.cur.z = Math.max(V.cz - V.span / 2, Math.min(V.cz + V.span / 2, this.cur.z + dy * k));
  }
  // a ping where the cursor is (the GPS shows the way, in aqua); on the ping already there: taken off
  setPing() {
    const g = this.game, V = this.view; if (!this.cur || !V) return;
    if (g.ping && Math.hypot(g.ping.x - this.cur.x, g.ping.z - this.cur.z) < V.span * 0.03) { g.ping = null; g.audio.play('switch', 0.5); }
    else { g.ping = { x: this.cur.x, z: this.cur.z }; g.audio.play('beep', 0.4); }
    g._gpsT = 0;
  }
  // the GPS's lines: dark under, coloured over
  routes(ctx, sx, sy, w) {
    for (const r of this.game.routes || []) {
      if (!r.pts || r.pts.length < 2) continue;
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const [lw, col, a] of [[w + 4, '#0a0b08', 0.75], [w, r.col, 0.95]]) {
        ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
        r.pts.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.z)) : ctx.moveTo(sx(p.x), sy(p.z))); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  // the ping: an aqua pin (rot: turned back upright on the minimap, which turns with you)
  pin(ctx, x, y, k, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k);
    ctx.fillStyle = '#4ad6c8'; ctx.strokeStyle = '#0a0b08'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-4, -8, -11, -12, -11, -20); ctx.arc(0, -20, 11, Math.PI, 0); ctx.bezierCurveTo(11, -12, 4, -8, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a0b08'; ctx.beginPath(); ctx.arc(0, -20, 4, 0, 7); ctx.fill();
    ctx.restore();
  }
  zoom(dy) { this.zoomK = Math.max(1, Math.min(14, this.zoomK * (dy > 0 ? 0.85 : 1.18))); }
  // the land, once per map: colour by height, lit from the north-west, contours every 5 m (bold every
  // 25), the roads, the buildings' footprints
  makeBase(env) {
    this.baseFor = env;
    const N = 1024, cv = this.base || (this.base = document.createElement('canvas')); cv.width = cv.height = N;
    const ctx = cv.getContext('2d'), T = env.terrain;
    const half = this.half = T ? env.hx : Math.max(env.hx, env.hz);
    const s = N / (half * 2), toPx = (x) => (x + half) * s;
    if (T) {
      const n = 512, step = half * 2 / n, Hh = new Float32Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) Hh[j * n + i] = T.heightAt(-half + (i + 0.5) * step, -half + (j + 0.5) * step);
      const img = ctx.createImageData(n, n), d = img.data;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const k = j * n + i, h = Hh[k];
        const hx = Hh[j * n + Math.min(n - 1, i + 1)] - Hh[j * n + Math.max(0, i - 1)], hz = Hh[Math.min(n - 1, j + 1) * n + i] - Hh[Math.max(0, j - 1) * n + i];
        const shade = Math.max(-0.5, Math.min(0.5, (-hx - hz) / (2 * step) * 0.9));
        const t = Math.max(0, Math.min(1, (h + 15) / 55));
        let r = 196 + t * 30, g = 172 + t * 20, b = 128 + t * 6;
        r *= 1 + shade * 0.5; g *= 1 + shade * 0.5; b *= 1 + shade * 0.45;
        const c5 = Math.floor(h / 5), cR = Math.floor(Hh[j * n + Math.min(n - 1, i + 1)] / 5), cD = Math.floor(Hh[Math.min(n - 1, j + 1) * n + i] / 5);
        if (c5 !== cR || c5 !== cD) { const bold = Math.max(c5, cR, cD) % 5 === 0 ? 0.62 : 0.82; r *= bold; g *= bold; b *= bold; }
        d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = 255;
      }
      const tmp = document.createElement('canvas'); tmp.width = tmp.height = n; tmp.getContext('2d').putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.drawImage(tmp, 0, 0, N, N);
      // (the water: rivers, lakes, the city's ring), blue over the land
      ctx.fillStyle = '#5f8fb4';
      for (const w of env.water || []) { ctx.beginPath(); ctx.arc(toPx(w.x), toPx(w.z), w.r * s, 0, Math.PI * 2); if (w.r0) ctx.arc(toPx(w.x), toPx(w.z), w.r0 * s, 0, Math.PI * 2, true); ctx.fill('evenodd'); }
    } else { ctx.fillStyle = '#8f8f88'; ctx.fillRect(0, 0, N, N); ctx.fillStyle = '#b8b6aa'; ctx.fillRect(toPx(-env.hx), toPx(-env.hz), env.hx * 2 * s, env.hz * 2 * s); }
    // roads (the dirt roads between the places), then the town's streets, paved
    if (env.streets?.length) {
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const [w, col] of [[Math.max(3, 10 * s), '#3e3a34'], [Math.max(1.6, 7 * s), '#77736a']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w;
        for (const pts of env.streets) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(toPx(p.x), toPx(p.z)) : ctx.moveTo(toPx(p.x), toPx(p.z))); ctx.stroke(); }
      }
    }
    if (env.roads) {
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const [w, col] of [[Math.max(2.5, 7 * s), '#6d5a43'], [Math.max(1.2, 4 * s), '#b49a74']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w;
        for (const pts of env.roads) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(toPx(p.x), toPx(p.z)) : ctx.moveTo(toPx(p.x), toPx(p.z))); ctx.stroke(); }
      }
    }
    // water at the oasis
    for (const p of env.pois || []) if (p.kind === 'oasis') { ctx.fillStyle = '#4f7f8a'; ctx.beginPath(); ctx.arc(toPx(p.x), toPx(p.z), 13 * s, 0, 7); ctx.fill(); }
    // buildings and walls: what stands taller than a man
    ctx.fillStyle = '#3d3a33';
    for (const b of env.boxes) {
      const tall = b.max.y - b.min.y;
      if (tall < 1.2 || b.stair) continue;
      const w = (b.max.x - b.min.x) * s, hh = (b.max.z - b.min.z) * s;
      ctx.globalAlpha = tall > 2.2 ? 0.85 : 0.55;
      ctx.fillRect(toPx(b.min.x), toPx(b.min.z), Math.max(1, w), Math.max(1, hh));
    }
    ctx.globalAlpha = 1;
    this.baseS = s;
  }
  // the minimap in the corner: 160 m across, turned so the way you face is up; you in the middle,
  // vehicles, the places, anything marked for a job
  mini(cv) {
    const g = this.game, env = g.env, pl = g.player; if (!pl) return;
    if (this.baseFor !== env) this.makeBase(env);
    const ctx = cv.getContext('2d'), W = cv.width, span = 160, k = W / span, half = this.half, bs = this.baseS;
    let yaw;
    if (pl.seat) { const yw = pl.seat.yaw(); yaw = Math.atan2(-Math.sin(yw), -Math.cos(yw)); } else yaw = g.look.yaw;
    ctx.save(); ctx.clearRect(0, 0, W, W);
    ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2, 0, 7); ctx.clip();
    ctx.fillStyle = '#20211b'; ctx.fillRect(0, 0, W, W);
    ctx.translate(W / 2, W / 2); ctx.rotate(yaw);
    const sx = (x) => (x - pl.root.x) * k, sy = (z) => (z - pl.root.z) * k;
    const d = span * 0.75;   // (the corners show when it turns)
    ctx.drawImage(this.base, (pl.root.x - d + half) * bs, (pl.root.z - d + half) * bs, d * 2 * bs, d * 2 * bs, -d * k, -d * k, d * 2 * k, d * 2 * k);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-W, -W, W * 2, W * 2);
    this.routes(ctx, sx, sy, 6);
    if (g.ping) this.pin(ctx, sx(g.ping.x), sy(g.ping.z), 0.8, -yaw);
    for (const p of env.pois || []) { const x = sx(p.x), y = sy(p.z); if (Math.hypot(x, y) > W) continue; ctx.strokeStyle = 'rgba(160,30,14,.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(x, y, Math.max(5, p.r * k), 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    for (const m of g.marks || []) { const x = sx(m.x), y = sy(m.z), r = Math.hypot(x, y), lim = W / 2 - 13, q = r > lim ? lim / r : 1; markIcon(ctx, x * q, y * q, m, -yaw); }
    // your registered car, wherever it is on the map: a green car badge, pinned to the edge when it's off it
    for (const v of g.vehicles || []) { if (!(v.reg >= 0) || v.dead || v.rider === g.player) continue; const x = sx(v.pos.x), y = sy(v.pos.z), r = Math.hypot(x, y), lim = W / 2 - 13, q = r > lim ? lim / r : 1; markIcon(ctx, x * q, y * q, { col: '#4ad66a', label: 'DMV' }, -yaw); }
    for (const v of g.vehicles) { if (v.rider === pl || v.gunner === pl) continue; const x = sx(v.pos.x), y = sy(v.pos.z); ctx.save(); ctx.translate(x, y); ctx.rotate(-v.yaw()); if (v.kind === 'heli') { ctx.fillStyle = v.reg >= 0 ? '#4ad66a' : '#2a6a90'; ctx.fillRect(-4, -6, 8, 12); } else carTop(ctx, 6.5, v.reg >= 0 ? '#4ad66a' : '#2a6a90', '#000'); ctx.restore(); }
    for (const c of g.characters) if (!c.isPlayer && c.alive && c.civ) { const x = sx(c.root.x), y = sy(c.root.z); ctx.fillStyle = '#d8d0b8'; ctx.fillRect(x - 2, y - 2, 4, 4); }
    ctx.restore();
    // you, and north
    ctx.fillStyle = '#e8321e'; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(W / 2, W / 2 - 11); ctx.lineTo(W / 2 + 7, W / 2 + 8); ctx.lineTo(W / 2, W / 2 + 4); ctx.lineTo(W / 2 - 7, W / 2 + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    const na = yaw, nx = W / 2 + Math.sin(na) * (W / 2 - 14), ny = W / 2 - Math.cos(na) * (W / 2 - 14);
    ctx.font = '700 16px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText('N', nx, ny); ctx.fillStyle = '#f0e8d0'; ctx.fillText('N', nx, ny);
  }
  draw() {
    const g = this.game, env = g.env, pl = g.player, ctx = this.ctx, W = this.cv.width;
    if (!pl || !this.base) return;
    if (this.baseFor !== env) this.makeBase(env);
    const half = this.half, Z = this.zoomK;
    const span = half * 2 / Z;   // metres across the screen
    // centred on you (moved off by edge scrolling: the cursor held at an edge of the screen scrolls the
    // map that way, like a strategy game), but kept on the map
    const P = this.pan || (this.pan = { x: 0, z: 0 }), now = performance.now(), fdt = Math.min(0.1, (now - (this._panT || now)) / 1000); this._panT = now;
    const clampC = (v) => Math.max(-half + span / 2, Math.min(half - span / 2, v));
    if (this.cur && this.view) {
      const V0 = this.view, e = V0.span * 0.06, sp = span * 0.9 * fdt;
      const ex = this.cur.x < V0.cx - V0.span / 2 + e ? -1 : this.cur.x > V0.cx + V0.span / 2 - e ? 1 : 0;
      const ez = this.cur.z < V0.cz - V0.span / 2 + e ? -1 : this.cur.z > V0.cz + V0.span / 2 - e ? 1 : 0;
      if (ex || ez) {
        const ox = clampC(pl.root.x + P.x), oz = clampC(pl.root.z + P.z);
        P.x = clampC(pl.root.x + P.x + ex * sp) - pl.root.x; P.z = clampC(pl.root.z + P.z + ez * sp) - pl.root.z;
        // (the cursor rides along with the view)
        this.cur.x += clampC(pl.root.x + P.x) - ox; this.cur.z += clampC(pl.root.z + P.z) - oz;
      }
    }
    const cx = clampC(pl.root.x + P.x), cz = clampC(pl.root.z + P.z);
    const k = W / span, sx = (x) => (x - cx) * k + W / 2, sy = (z) => (z - cz) * k + W / 2;
    ctx.fillStyle = '#20211b'; ctx.fillRect(0, 0, W, W);
    const bs = this.baseS, srcX = (cx - span / 2 + half) * bs, srcY = (cz - span / 2 + half) * bs;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.base, srcX, srcY, span * bs, span * bs, 0, 0, W, W);
    // a grid every 100 m (or 200, zoomed out), with its numbers along the edges
    const gs = span > 900 ? 200 : span > 300 ? 100 : 50;
    ctx.strokeStyle = 'rgba(40,44,30,.22)'; ctx.lineWidth = 1; ctx.font = '600 15px monospace'; ctx.fillStyle = 'rgba(30,32,24,.65)';
    for (let x = Math.ceil((cx - span / 2) / gs) * gs; x < cx + span / 2; x += gs) { ctx.beginPath(); ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), W); ctx.stroke(); ctx.fillText(String(Math.round((x + half) / 10)).padStart(3, '0'), sx(x) + 4, 18); }
    for (let z = Math.ceil((cz - span / 2) / gs) * gs; z < cz + span / 2; z += gs) { ctx.beginPath(); ctx.moveTo(0, sy(z)); ctx.lineTo(W, sy(z)); ctx.stroke(); ctx.fillText(String(Math.round((half - z) / 10)).padStart(3, '0'), 4, sy(z) - 4); }
    this.routes(ctx, sx, sy, 8);
    // the places
    ctx.textAlign = 'center';
    for (const p of env.pois || []) {
      const x = sx(p.x), y = sy(p.z);
      if (x < -60 || x > W + 60 || y < -60 || y > W + 60) continue;
      ctx.strokeStyle = 'rgba(120,20,10,.75)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(x, y, Math.max(7, p.r * k), 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = `700 ${Z > 4 ? 22 : 18}px monospace`;
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(235,225,200,.85)'; ctx.strokeText(p.name || NAMES[p.kind] || p.kind.toUpperCase(), x, y - Math.max(10, p.r * k) - 8);
      ctx.fillStyle = '#5a140c'; ctx.fillText(p.name || NAMES[p.kind] || p.kind.toUpperCase(), x, y - Math.max(10, p.r * k) - 8);
    }
    // vehicles
    for (const v of g.vehicles) {
      if (v.rider === pl || v.gunner === pl) continue;
      const x = sx(v.pos.x), y = sy(v.pos.z);
      // (yours, registered: the same green car badge as on the minimap)
      if (v.reg >= 0 && !v.dead) { markIcon(ctx, x, y, { col: '#4ad66a', label: 'DMV' }, 0); continue; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(-v.yaw());
      ctx.fillStyle = v.reg >= 0 ? '#2f9a48' : '#1b4f6e'; ctx.strokeStyle = '#e8e2cc'; ctx.lineWidth = 2;   // (yours, registered: green)
      if (v.kind === 'heli') { ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.moveTo(0, -14); ctx.lineTo(0, 14); ctx.stroke(); }
      else carTop(ctx, 10, ctx.fillStyle, '#e8e2cc');
      ctx.restore();
    }
    // what's marked for the job (the same as on the minimap): a ringed diamond and its name; past
    // the edge of the view, pinned to the edge
    ctx.textAlign = 'center';
    for (const m of g.marks || []) {
      let x = sx(m.x), y = sy(m.z); const off = x < 16 || y < 16 || x > W - 16 || y > W - 16;
      x = Math.max(16, Math.min(W - 16, x)); y = Math.max(16, Math.min(W - 16, y));
      const col = m.col || '#ffcf4a';
      ctx.fillStyle = col; ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 11); ctx.lineTo(x - 9, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!off) { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 17, 0, 7); ctx.stroke(); }
      if (m.label) { const ly = y > W - 40 ? y - 22 : y + 28; ctx.font = '700 17px monospace'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,15,12,.9)'; ctx.strokeText(m.label, x, ly); ctx.fillStyle = col; ctx.fillText(m.label, x, ly); }
    }
    // the ping, and the cursor (moved with the mouse while the right button's held)
    if (g.ping) this.pin(ctx, sx(g.ping.x), sy(g.ping.z), 1.3, 0);
    if (!this.cur) this.cur = { x: pl.root.x, z: pl.root.z };
    this.view = { cx, cz, span, W };
    { const x = Math.max(0, Math.min(W, sx(this.cur.x))), y = Math.max(0, Math.min(W, sy(this.cur.z)));
      ctx.strokeStyle = '#0c0d09'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.lineTo(x - 7, y); ctx.moveTo(x + 7, y); ctx.lineTo(x + 22, y); ctx.moveTo(x, y - 22); ctx.lineTo(x, y - 7); ctx.moveTo(x, y + 7); ctx.lineTo(x, y + 22); ctx.stroke();
      ctx.strokeStyle = '#4ad6c8'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.stroke(); }
    // you: an arrow the way you face (on a vehicle, the way it faces)
    {
      const x = sx(pl.root.x), y = sy(pl.root.z);
      let a;
      if (pl.seat) { const yw = pl.seat.yaw(); a = Math.atan2(Math.sin(yw), -Math.cos(yw)); }
      else { const yw = g.look.yaw; a = Math.atan2(-Math.sin(yw), Math.cos(yw)); }
      // (a: the screen angle, clockwise from up)
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = 'rgba(255,60,30,.18)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 60, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8321e'; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(11, 12); ctx.lineTo(0, 6); ctx.lineTo(-11, 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // the scale bar and north
    ctx.textAlign = 'left';
    const bar = gs, bw = bar * k;
    ctx.fillStyle = 'rgba(25,26,20,.8)'; ctx.fillRect(20, W - 34, bw, 6); ctx.fillStyle = 'rgba(235,225,200,.9)'; ctx.fillRect(20, W - 34, bw / 2, 6);
    ctx.fillStyle = '#1e2018'; ctx.font = '600 16px monospace'; ctx.fillText(`${bar} m`, 26 + bw, W - 26);
    ctx.textAlign = 'center'; ctx.font = '700 22px monospace'; ctx.fillText('N', W - 34, 40);
    ctx.beginPath(); ctx.moveTo(W - 34, 46); ctx.lineTo(W - 42, 66); ctx.lineTo(W - 26, 66); ctx.closePath(); ctx.fill();
    // the header: where you are (grid reference) and the time
    const t = $('pdat'); if (t) { const e = Math.round((pl.root.x + half) / 10), n = Math.round((half - pl.root.z) / 10), d = new Date(), [hh, mm] = g.dayNight ? g.dayNight.clock() : [d.getHours(), d.getMinutes()]; t.textContent = `${String(e).padStart(3, '0')} ${String(n).padStart(3, '0')} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; }
  }
}
