// The inventory (I, or F on a container): your loadout down the left (two longarms, two sidearms, a
// blade), the backpack in the middle, and on the right whatever you're going through (a crate, a
// body, a shop's shelf), or the ground. Everything drags: between cells, onto a slot, onto USE, out
// onto the ground. Double click (or right click) uses a thing; shift click moves it across.
import { itemIcon } from './icons.js';
import { ITEMS, BAG_N, slotOf, SLOT_CAP, ammoClass, ARMOR_MAX } from './career.js';
import { WEAPONS, modOk } from './weapons.js';

const $ = (id) => document.getElementById(id);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

export class InvUI {
  constructor(game) {
    this.game = game; this.open = false; this.box = null; this.drag = null;
    const css = document.createElement('style');
    css.textContent = `
#inv{position:fixed;inset:0;display:none;z-index:45;background:rgba(6,7,8,.78);align-items:center;justify-content:center;font-family:"Courier New",monospace;color:#e6e1d5}
#inv.on{display:flex}
#inv .wrap{display:flex;gap:22px;align-items:flex-start}
#inv .pan{background:rgba(16,17,20,.95);border:1px solid #2f3238;padding:14px 16px}
#inv h3{margin:0 0 10px;font-size:12px;letter-spacing:5px;color:#d4a017;font-weight:normal;display:flex;justify-content:space-between;gap:20px}
#inv h3 i{font-style:normal;color:#9a958a;letter-spacing:2px}
#inv .slots{display:flex;flex-direction:column;gap:7px;width:290px}
#inv .slot{height:58px;border:1px solid #33363c;background:#0c0d0f;display:flex;align-items:center;gap:10px;padding:0 10px;position:relative;cursor:grab}
#inv .slot.empty{cursor:default}
#inv .slot .lab{position:absolute;left:6px;top:3px;font-size:9px;letter-spacing:3px;color:#6e6a62}
#inv .slot img{width:120px;height:44px;object-fit:contain;filter:drop-shadow(0 1px 2px #000)}
#inv .slot .nm{font-size:11px;letter-spacing:2px;line-height:1.5}
#inv .slot .nm small{display:block;color:#9a958a;font-size:10px}
#inv .slot.held{border-color:#d4a017}
#inv .grid{display:grid;gap:5px}
#inv .cell{width:62px;height:62px;border:1px solid #2a2d33;background:#0b0c0e;position:relative;box-sizing:border-box}
#inv .it{position:absolute;inset:3px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:grab;font-size:11px;letter-spacing:1px;font-weight:bold;border-radius:2px;text-shadow:0 1px 2px #000}
#inv .it .tg{position:absolute;left:3px;bottom:2px;font-size:8px;color:#d8d4c8;opacity:.85}
#inv .it b{font-size:10px;position:absolute;right:3px;bottom:2px;color:#fff;font-weight:normal}
#inv .ov{outline:2px solid #d4a017}
#inv .bars{margin-top:12px;font-size:10px;letter-spacing:2px;color:#9a958a}
#inv .bars .b{height:8px;background:#1c1c1e;border:1px solid #444;margin:3px 0 8px}
#inv .bars .b div{height:100%}
#inv .zones{display:flex;gap:8px;margin-top:10px}
#inv .zone{flex:1;height:54px;border:1px dashed #4a4c52;display:flex;align-items:center;justify-content:center;font-size:11px;letter-spacing:4px;color:#9a958a}
#inv .zone.ov{border-color:#d4a017;color:#e6e1d5;outline:none}
#inv .info{margin-top:10px;min-height:46px;font-size:11px;letter-spacing:1px;color:#c9c3b2;width:420px;line-height:1.5}
#inv .info b{color:#d4a017;font-weight:normal;letter-spacing:3px}
#inv .wallet{font-size:20px;letter-spacing:3px;color:#7dcf7a}
#inv .hint{position:fixed;bottom:16px;left:0;right:0;text-align:center;font-size:11px;letter-spacing:3px;color:#6e6a62}
#inv .btn{font-size:11px;letter-spacing:3px;padding:7px 12px;margin-top:8px;background:#2b2f35;color:#e6e1d5;border:0;cursor:pointer}
#inv .btn:hover{background:#3c424a}
#inv .price{position:absolute;left:3px;top:2px;font-size:9px;color:#7dcf7a;font-weight:normal}`;
    document.head.appendChild(css);
    const el = this.el = document.createElement('div'); el.id = 'inv';
    el.innerHTML = `<div class="wrap">
      <div class="pan"><h3>LOADOUT</h3><div class="slots" id="invslots"></div>
        <div class="bars"><div>HEALTH <span id="invhp" style="float:right"></span></div><div class="b"><div id="invhpb" style="background:#b3121e"></div></div>
        <div>ARMOR <span id="invar" style="float:right"></span></div><div class="b"><div id="invarb" style="background:#5a86b8"></div></div></div>
        <div class="lbl" style="font-size:10px;letter-spacing:3px;color:#9a958a">WALLET</div><div class="wallet" id="invcash"></div></div>
      <div class="pan"><h3>BACKPACK <i id="invfree"></i></h3><div class="grid" id="invbag" style="grid-template-columns:repeat(6,62px)"></div>
        <div class="zones"><div class="zone" id="invuse">USE</div><div class="zone" id="invdrop">DROP</div></div>
        <div class="info" id="invinfo"></div></div>
      <div class="pan" id="invboxp"><h3><span id="invboxn"></span><i id="invboxc"></i></h3><div class="grid" id="invbox" style="grid-template-columns:repeat(6,62px)"></div><div id="invboxx"></div></div>
    </div><div class="hint">DRAG TO MOVE · DOUBLE CLICK OR RIGHT CLICK TO USE · SHIFT CLICK TO MOVE ACROSS · I / TAB / ESC · CLOSE</div>`;
    document.body.appendChild(el);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    for (const [id, fn] of [['invuse', (s) => this.useFrom(s)], ['invdrop', (s) => this.dropFrom(s)]]) {
      const z = $(id);
      z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('ov'); });
      z.addEventListener('dragleave', () => z.classList.remove('ov'));
      z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('ov'); if (this.drag) fn(this.drag); this.drag = null; this.render(); });
    }
  }
  show(box) {
    const g = this.game;
    this.open = true; this.box = box || null; this.el.classList.add('on');
    if (document.pointerLockElement) document.exitPointerLock?.();
    g.audio.play(box ? 'gear' : 'switch', 0.6);
    this.render();
  }
  close() {
    if (!this.open) return;
    this.open = false; this.el.classList.remove('on'); this.drag = null;
    if (this.box?.shop) this.box = null;
    this.box = null;
    const g = this.game; g.mouseDown = false; g.focusHeld = false;   // (the keys held stay held: you walk on as it closes)
    if (g.running && !g.paused) g.regainMouse();
    g.updateWeaponHud();
  }
  // ---- what's where: a source is {where:'bag'|'box'|'slot', i}
  gridOf(where) { const g = this.game; return where === 'bag' ? g.career.bag : where === 'box' ? this.box?.grid : null; }
  stackAt(s) { const G = this.gridOf(s.where); return G ? G.cells[s.i] : null; }

  // a thing dropped on a cell: move it, merge it onto a stack of the same, or swap the two
  moveTo(src, dst) {
    if (src.where === 'slot' && dst.where === 'box') { this.stowGun(src.key, dst.i); return; }
    if (src.where === 'slot' || dst.where === 'slot') return;
    { const a = this.stackAt(src); if (a && ITEMS[a.id].kind === 'weapon' && dst.where === 'bag') { this.takeGun(src); return; } }
    const A = this.gridOf(src.where), B = this.gridOf(dst.where); if (!A || !B) return;
    const a = A.cells[src.i], b = B.cells[dst.i]; if (!a || (A === B && src.i === dst.i)) return;
    if (!this.pay(src, dst, a.n)) return;
    if (b && b.id === a.id) { const k = Math.min(a.n, ITEMS[a.id].stack - b.n); b.n += k; a.n -= k; if (!a.n) A.cells[src.i] = null; }
    else { if (b && !this.pay(dst, src, b.n)) return; A.cells[src.i] = b; B.cells[dst.i] = a; }
    this.game.audio.play('switch', 0.3);
  }
  // across, to the first place it fits (shift click)
  quick(src) {
    const s = this.stackAt(src); if (!s) return;
    if (ITEMS[s.id].kind === 'weapon') { if (src.where === 'box') this.takeGun(src); return; }
    const to = src.where === 'bag' ? 'box' : 'bag', G = this.gridOf(to); if (!G) return;
    if (!this.pay(src, { where: to }, s.n)) return;
    const left = G.add(s.id, s.n);
    if (left === s.n) return;
    s.n = left; if (!s.n) this.gridOf(src.where).cells[src.i] = null;
    this.game.audio.play('switch', 0.3);
  }
  // a shop: taking from its shelf costs, putting something on it sells
  pay(src, dst, n) {
    const shop = this.box?.shop; if (!shop) return true;
    const g = this.game, s = this.stackAt(src); if (!s) return true;
    const it = ITEMS[s.id];
    if (src.where === 'box' && dst.where !== 'box') {
      const cost = Math.ceil(it.price * n);
      if (g.career.cash < cost) { g.msg('NOT ENOUGH MONEY'); return false; }
      g.career.cash -= cost; g.audio.play('magin', 0.4); return true;
    }
    if (src.where === 'bag' && dst.where === 'box') {
      const v = Math.floor((it.value ?? it.price * 0.4) * n);
      if (it.kind === 'mission') { g.msg('THAT\'S NOT FOR SALE'); return false; }
      g.career.cash += v; g.audio.play('magin', 0.4); return true;
    }
    return true;
  }
  useFrom(src) {
    const g = this.game;
    if (src.where === 'slot') return;
    const s = this.stackAt(src); if (!s) return;
    if (ITEMS[s.id].kind === 'weapon') { if (src.where === 'box') this.takeGun(src); return; }
    if (this.box?.shop && src.where === 'box') { g.msg('BUY IT FIRST'); return; }
    if (g.useItem(s.id)) { s.n--; if (!s.n) this.gridOf(src.where).cells[src.i] = null; }
  }
  dropFrom(src) {
    const g = this.game;
    if (src.where === 'slot') { g.dropSlotWeapon(src.key); return; }
    if (this.box?.shop && src.where === 'box') return;
    const s = this.stackAt(src); if (!s) return;
    if (src.where === 'box') return;   // (it's already out of your bag)
    g.dropStack(s.id, s.n);
    this.gridOf(src.where).cells[src.i] = null;
  }
  // ---- guns: out of a container into a free slot; onto a full slot, swapped (yours goes back where
  // that one was); out of the loadout into a container
  takeGun(src, swapKey) {
    const g = this.game, s = this.stackAt(src); if (!s) return;
    if (this.box?.shop) { g.msg('BUY IT FIRST'); return; }
    const key = ITEMS[s.id].key;
    if (swapKey) {
      g.dropSlotWeapon(swapKey, { add: () => {} });
      this.gridOf(src.where).cells[src.i] = { id: 'gun_' + swapKey, n: 1 };
      g.giveGun(key, this.box);
      return;
    }
    if (g.slotVictim(key) && !g.inventory.includes(key)) { g.msg('NO FREE SLOT · DRAG IT ONTO ONE TO SWAP'); return; }
    if (g.giveGun(key, this.box)) this.gridOf(src.where).cells[src.i] = null;
  }
  stowGun(key, i) {
    const g = this.game; if (!this.box || this.box.shop) return;
    if (this.box.grid.cells[i]) i = this.box.grid.cells.findIndex(c => !c); if (i < 0) { g.msg('NO ROOM'); return; }
    g.dropSlotWeapon(key, { add: () => {} });
    this.box.grid.cells[i] = { id: 'gun_' + key, n: 1 };
  }
  // ---- drawing
  itemHTML(c, shop) {
    const it = ITEMS[c.id];
    const priceTag = shop ? `<span class="price">${it.kind === 'ammo' ? money(Math.ceil(it.price * c.n)) : money(it.price)}</span>` : '';
    if (it.kind === 'weapon') { const ic = this.game.weaponIcon(WEAPONS[it.key]); return `<div class="it" draggable="true" style="background:linear-gradient(160deg,#3a3c40,#141518)">${ic ? `<img src="${ic}" style="width:56px;height:30px;object-fit:contain" alt="">` : ''}<span style="font-size:8px">${it.tag}</span></div>`; }
    const ic = itemIcon(it);
    return `<div class="it" draggable="true" style="background:radial-gradient(circle at 50% 40%,${it.col}55,#121316 75%)">${priceTag}<img src="${ic}" style="width:52px;height:52px;pointer-events:none" alt=""><span class="tg">${it.tag}</span>${c.n > 1 ? `<b>${c.n}</b>` : ''}</div>`;
  }
  render() {
    if (!this.open) return;
    const g = this.game, C = g.career, pl = g.player;
    // loadout slots
    const sl = $('invslots'); sl.innerHTML = '';
    const bySlot = { long: [], side: [], melee: [] };
    for (const k of g.inventory) { const s = slotOf(WEAPONS[k]); if (s) bySlot[s].push(k); }
    for (const [slot, lab] of [['long', 'LONGARM'], ['side', 'SIDEARM'], ['melee', 'BLADE']]) for (let n = 0; n < SLOT_CAP[slot]; n++) {
      const k = bySlot[slot][n], w = k && WEAPONS[k], d = document.createElement('div');
      d.className = 'slot' + (k ? '' : ' empty') + (k && pl?.weapon?.key === k ? ' held' : '');
      if (w) {
        const A = w.magSize ? g.ammoOf(k) : null, ic = g.weaponIcon(w);
        d.innerHTML = `<span class="lab">${lab} ${n + 1}</span>${ic ? `<img src="${ic}" alt="">` : ''}<div class="nm">${w.name}${A ? `<small>${w.noReload ? Math.ceil(A.mag / w.magSize * 100) + '% FUEL' : `${A.mag} / ${A.res} · ${(ammoClass(w) || '').toUpperCase()}`}</small>` : ''}</div>`;
        d.draggable = true;
        // the attachment sockets: a sight and a light (drag one on; click to take it off)
        if (g.env?.open) for (const sl of ['optic', 'light']) {
          if (!modOk(w, sl)) continue;
          const id = C.mods?.[k]?.[sl], it = id && ITEMS[id], so = document.createElement('div');
          so.className = 'sock' + (it ? ' fit' : ''); so.style.cssText = `position:absolute;top:4px;${sl === 'optic' ? 'right:44px' : 'right:4px'};width:36px;height:36px;border:1px dashed #4a4d55;background:#0b0c0e;display:flex;align-items:center;justify-content:center;font-size:7px;color:#6a6d75;letter-spacing:1px;cursor:pointer`;
          so.innerHTML = it ? `<img src="${itemIcon(it)}" style="width:34px;height:34px;pointer-events:none" alt="">` : (sl === 'optic' ? 'OPTIC' : 'LIGHT');
          so.addEventListener('mouseenter', (e) => { e.stopPropagation(); this.info(it ? `<b>${it.name}</b> on the ${w.name}. Click to take it off.` : `Drag a ${sl === 'optic' ? 'sight' : 'weapon light'} here to fit it to the ${w.name}.`); });
          so.addEventListener('click', (e) => { e.stopPropagation(); if (it) { g.unfitMod(k, sl); this.render(); } });
          so.addEventListener('dragover', (e) => { const st = this.drag && this.drag.where !== 'slot' && this.stackAt(this.drag), mi = st && ITEMS[st.id]; if (mi?.kind === 'mod' && mi.slot === sl) { e.preventDefault(); e.stopPropagation(); so.style.borderColor = '#d4a017'; } });
          so.addEventListener('dragleave', () => { so.style.borderColor = ''; });
          so.addEventListener('drop', (e) => {
            e.preventDefault(); e.stopPropagation(); so.style.borderColor = '';
            const st = this.drag && this.drag.where !== 'slot' && this.stackAt(this.drag), mi = st && ITEMS[st.id];
            if (mi?.kind === 'mod' && mi.slot === sl && !this.box?.shop) {
              // (out of a container: through the bag)
              if (this.drag.where === 'box') { if (!C.bag.add(mi.id, 1)) { g.msg('BAG FULL'); this.drag = null; return; } const G = this.gridOf('box'), c = G.cells[this.drag.i]; if (--c.n <= 0) G.cells[this.drag.i] = null; }
              if (!g.fitMod(k, mi.id) && this.drag.where === 'box') { /* (stays in the bag) */ }
            }
            this.drag = null; this.render();
          });
          d.appendChild(so);
        }
        d.addEventListener('dragstart', () => { this.drag = { where: 'slot', key: k }; });
        d.addEventListener('dblclick', () => { const i = g.inventory.indexOf(k); if (i >= 0) g.switchWeapon(i); this.render(); });
        d.addEventListener('mouseenter', () => this.info(`<b>${w.name}</b><br>${A ? `${A.mag} loaded, ${A.res} spare. ` : ''}Double click to take it in hand; drag to DROP to leave it.`));
      } else d.innerHTML = `<span class="lab">${lab} ${n + 1}</span><div class="nm" style="color:#4a4c52">EMPTY</div>`;
      // (a slot dropped on another of the same kind: they swap places in the order)
      d.addEventListener('dragover', (e) => { if (this.drag?.where === 'slot' || (this.drag?.where === 'box' && ITEMS[this.stackAt(this.drag)?.id]?.kind === 'weapon')) { e.preventDefault(); d.classList.add('ov'); } });
      d.addEventListener('dragleave', () => d.classList.remove('ov'));
      d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('ov'); if (this.drag?.where === 'slot' && k && this.drag.key !== k && slotOf(WEAPONS[this.drag.key]) === slot) g.swapWeapons(this.drag.key, k);
        else if (this.drag?.where === 'box') { const it = ITEMS[this.stackAt(this.drag)?.id]; if (it?.kind === 'weapon' && slotOf(WEAPONS[it.key]) === slot) this.takeGun(this.drag, k && k !== it.key ? k : null); }
        this.drag = null; this.render(); });
      sl.appendChild(d);
    }
    // vitals and wallet
    const hp = pl ? Math.max(0, pl.hp / pl.hpMax) : 0;
    $('invhp').textContent = `${Math.ceil(hp * 100)}%`; $('invhpb').style.width = `${hp * 100}%`;
    $('invar').textContent = `${Math.ceil(C.armor)}`; $('invarb').style.width = `${C.armor / ARMOR_MAX * 100}%`;
    $('invcash').textContent = money(C.cash);
    $('invfree').textContent = `${C.bag.free()} / ${BAG_N} FREE`;
    this.fill($('invbag'), 'bag', C.bag, false);
    const bp = $('invboxp');
    if (this.box) {
      bp.style.display = '';
      $('invboxn').textContent = this.box.name; $('invboxc').textContent = this.box.shop ? 'BUY · DRAG IN TO SELL' : '';
      this.fill($('invbox'), 'box', this.box.grid, !!this.box.shop);
      const x = $('invboxx'); x.innerHTML = '';
      if (!this.box.shop && this.box.grid.cells.some(c => c)) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'TAKE ALL'; b.onclick = () => { this.box.grid.cells.forEach((c, i) => c && this.quick({ where: 'box', i })); this.render(); }; x.appendChild(b); }
    } else bp.style.display = 'none';
  }
  fill(host, where, G, shop) {
    host.innerHTML = '';
    G.cells.forEach((c, i) => {
      const d = document.createElement('div'); d.className = 'cell';
      if (c) {
        d.innerHTML = this.itemHTML(c, shop);
        const it = ITEMS[c.id], e = d.firstChild;
        e.addEventListener('dragstart', () => { this.drag = { where, i }; });
        e.addEventListener('dblclick', () => { this.useFrom({ where, i }); this.render(); });
        e.addEventListener('mousedown', (ev) => {
          if (ev.button === 2) { this.useFrom({ where, i }); this.render(); }
          else if (ev.button === 0 && ev.shiftKey) { this.quick({ where, i }); this.render(); }
        });
        e.addEventListener('mouseenter', () => this.info(`<b>${it.name}</b>${c.n > 1 ? ` × ${c.n}` : ''}<br>${it.desc || (it.kind === 'ammo' ? 'Spare rounds: every gun that takes them draws from here.' : it.kind === 'valuable' ? `Worth about ${money(it.value)} to a buyer.` : it.kind === 'mission' ? 'For the job.' : '')}${shop && where === 'box' ? `<br>${money(Math.ceil(it.price * (it.kind === 'ammo' ? c.n : 1)))}` : ''}`));
      }
      d.addEventListener('dragover', (e) => { if (this.drag && (this.drag.where !== 'slot' || (where === 'box' && this.box && !this.box.shop))) { e.preventDefault(); d.classList.add('ov'); } });
      d.addEventListener('dragleave', () => d.classList.remove('ov'));
      d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('ov'); if (this.drag) this.moveTo(this.drag, { where, i }); this.drag = null; this.render(); });
      host.appendChild(d);
    });
  }
  info(h) { $('invinfo').innerHTML = h; }
}
