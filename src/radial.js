// The experimental room's weapon wheel: a ring of categories, then a ring of that category's weapons.
// It's steered by the direction the mouse is pushed (the pointer stays captured), so it never fights
// the look: while it's open the view holds still and the mouse only picks.
import { CATEGORIES, WEAPONS, MELEE_OFF } from './weapons.js';

const R_OUT = 230, R_IN = 70;

export class WeaponRadial {
  constructor(onPick) {
    this.onPick = onPick;
    this.open = false; this.cat = null; this.dx = 0; this.dy = 0; this.sel = -1;
    const el = this.el = document.createElement('div');
    el.id = 'radial';
    el.style.cssText = 'position:fixed;inset:0;display:none;pointer-events:none;z-index:40;background:radial-gradient(circle at 50% 50%,rgba(0,0,0,.55),rgba(0,0,0,.25) 60%,rgba(0,0,0,0) 80%)';
    el.innerHTML = `<svg id="radsvg" width="${R_OUT * 2 + 40}" height="${R_OUT * 2 + 40}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);overflow:visible"></svg>
      <div id="radmid" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${R_IN * 2 - 10}px;text-align:center;font-size:11px;letter-spacing:2px;color:#e6e1d5;line-height:1.5"></div>
      <div style="position:absolute;left:50%;bottom:9vh;transform:translateX(-50%);font-size:11px;letter-spacing:3px;color:#9a958a;white-space:nowrap">CLICK A WEAPON TO TAKE IT (AS MANY AS YOU LIKE) · MIDDLE OR RIGHT CLICK BACK · X CLOSE</div>`;
    document.body.appendChild(el);
    this.svg = el.querySelector('#radsvg'); this.mid = el.querySelector('#radmid');
  }
  items() {
    if (!this.cat) return CATEGORIES.filter(c => !(MELEE_OFF && c.id === 'melee')).map(c => ({ label: c.label, cat: c }));
    return this.cat.keys.filter(k => WEAPONS[k] && k !== 'urinal2' && k !== 'urinal3').map(k => ({ label: WEAPONS[k].name, key: k }));
  }
  show(on) {
    this.open = on; this.cat = null; this.dx = this.dy = 0; this.sel = -1;
    this.el.style.display = on ? 'block' : 'none';
    document.body.classList.toggle('wheel', on);   // (the crosshair hides under it)
    if (on) this.draw();
  }
  // mouse motion (captured): a cursor on the wheel, moved as far as the mouse moves; over a slice it
  // picks that slice, over the middle it's 'back' (on a category's ring)
  move(mx, my) {
    if (!this.open) return;
    this.dx += mx; this.dy += my;
    const L = Math.hypot(this.dx, this.dy), cap = R_OUT + 30;
    if (L > cap) { this.dx *= cap / L; this.dy *= cap / L; }
    this.pick();
    this.draw();
  }
  pick() {
    const L = Math.hypot(this.dx, this.dy), n = this.items().length;
    let s = -1;
    if (L > R_IN) { const a = (Math.atan2(this.dx, -this.dy) + Math.PI * 2) % (Math.PI * 2); s = Math.floor((a / (Math.PI * 2)) * n + 0.5) % n; }
    this.sel = s;
  }
  back() { this.cat = null; this.sel = -1; this.pick(); this.draw(); }
  click(button) {
    if (!this.open) return;
    if (button === 2 || button === 1) { if (this.cat) this.back(); else this.show(false); return; }
    if (button !== 0) return;
    if (this.sel < 0) { if (this.cat) this.back(); return; }   // (the middle: back to the categories)
    const it = this.items()[this.sel];
    if (it.cat) { this.cat = it.cat; this.pick(); this.draw(); return; }
    // a weapon: into your hands, and the wheel stays up for the next one
    this.onPick(it.key);
    this.draw();
  }
  draw() {
    const items = this.items(), n = items.length, c = R_OUT + 20, svg = this.svg;
    const many = n > 10, rOut = R_OUT, rIn = R_IN;
    let h = '';
    for (let i = 0; i < n; i++) {
      const a0 = ((i - 0.5) / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2, g = 0.012;
      const P = (r, a) => `${(c + Math.cos(a) * r).toFixed(1)},${(c + Math.sin(a) * r).toFixed(1)}`;
      const on = i === this.sel, held = items[i].key && this.has?.(items[i].key);
      h += `<path d="M${P(rIn, a0 + g)} L${P(rOut, a0 + g)} A${rOut},${rOut} 0 0 1 ${P(rOut, a1 - g)} L${P(rIn, a1 - g)} A${rIn},${rIn} 0 0 0 ${P(rIn, a0 + g)} Z" fill="${on ? 'rgba(155,11,20,.88)' : 'rgba(20,22,26,.82)'}" stroke="${on ? '#d4a017' : '#2b2f35'}" stroke-width="1.5"/>`;
      const am = (i / n) * Math.PI * 2 - Math.PI / 2, rm = (rIn + rOut) / 2 + 6;
      const tx = c + Math.cos(am) * rm, ty = c + Math.sin(am) * rm;
      const words = items[i].label.split(' ');
      const lines = words.length > 1 && items[i].label.length > 9 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [items[i].label];
      lines.forEach((ln, k) => { h += `<text x="${tx.toFixed(1)}" y="${(ty + (k - (lines.length - 1) / 2) * 14 + 4).toFixed(1)}" text-anchor="middle" font-family="Courier New, monospace" font-size="${many ? 10.5 : 12}" letter-spacing="1.5" fill="${on ? '#fff' : held ? '#d4a017' : '#c9c3b2'}">${ln}</text>`; });
    }
    // the cursor: an arrow, tip at the point
    const px = c + this.dx, py = c + this.dy;
    h += `<path d="M${px},${py} l0,19 l4.6,-4.4 l3.4,7.6 l3,-1.4 l-3.3,-7.4 l6.3,-0.4 Z" fill="#f2ede0" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/>`;
    svg.innerHTML = h;
    const it = this.sel >= 0 ? items[this.sel] : null;
    this.mid.innerHTML = this.cat ? `<span style="color:#d4a017">${this.cat.label}</span><br>${it ? it.label : '◀ BACK'}` : `<span style="color:#d4a017">WEAPONS</span><br>${it ? it.label : ''}`;
  }
}
