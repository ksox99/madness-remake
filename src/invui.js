// The inventory (I, or F on a container): your loadout down the left (two longarms, two sidearms, a
// blade), the backpack in the middle, and on the right whatever you're going through (a crate, a
// body, a shop's shelf), or the ground. Everything drags: between cells, onto a slot, onto USE, out
// onto the ground. Double click (or right click) uses a thing; shift click moves it across.
import { itemIcon } from './icons.js';
import { SLUGGED, ITEMS, Grid, BAG_N, slotOf, SLOT_CAP, ammoClass, ARMOR_MAX, AMMO_ITEM, CARRY_MAX, itemWeight } from './career.js';
// a weight to read: kilos, to a sensible number of places (a round of 9mm is 12 g)
const kgTxt = (x) => x >= 10 ? x.toFixed(0) + ' kg' : x >= 1 ? x.toFixed(1) + ' kg' : x >= 0.1 ? x.toFixed(2) + ' kg' : Math.round(x * 1000) + ' g';
const wtLine = (id, n = 1) => { const w = itemWeight(id); return `<br><span style="color:#9a958a">WEIGHT ${kgTxt(w)}${n > 1 ? ` EACH · ${kgTxt(w * n)} IN ALL` : ''}</span>`; };
import { WEAPONS, modOk } from './weapons.js';

const $ = (id) => document.getElementById(id);
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

export class InvUI {
  constructor(game) {
    this.game = game; this.open = false; this.box = null; this.drag = null;
    document.addEventListener('dragend', () => this.ghost(null));
    // R turns a gun: the one being dragged (dropped turned), or the one under the cursor, in place
    const turn = (e) => {
      if (!this.open || e.code !== 'KeyR' || e.repeat) return;
      if (this.drag && this.drag.where !== 'slot') { this.drag.r = !this.drag.r; this.game.audio.play('switch', 0.25); e.preventDefault(); return; }
      const H = this.hover; if (!H) return;
      const G = this.gridOf(H.where), si = G?.owner(H.i); if (si == null || si < 0) return;
      const c = G.cells[si]; const [w0, h0] = Grid.size(c.id); if (w0 === h0) return;
      if (this.box?.shop && H.where === 'box') return;
      this.moveTo({ where: H.where, i: si, r: true }, { where: H.where, i: si });
      this.render(); e.preventDefault();
    };
    window.addEventListener('keydown', turn, true);
    const css = document.createElement('style');
    css.textContent = `
#inv{position:fixed;inset:0;display:none;z-index:45;background:rgba(6,7,8,.78);align-items:center;justify-content:center;font-family:"Courier New",monospace;color:#e6e1d5}
#inv.on{display:flex}
#inv .wrap{display:flex;gap:22px;align-items:flex-start}
#inv .pan{background:rgba(16,17,20,.95);border:1px solid #2f3238;padding:14px 16px}
#inv h3{margin:0 0 10px;font-size:12px;letter-spacing:5px;color:#d4a017;font-weight:normal;display:flex;justify-content:space-between;gap:20px}
#inv h3 i{font-style:normal;color:#9a958a;letter-spacing:2px}
#inv .slots{display:flex;flex-direction:column;gap:7px;width:380px}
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
        <div class="lbl" style="font-size:10px;letter-spacing:3px;color:#9a958a">WALLET</div><div class="wallet" id="invcash"></div><div id="invlvl" style="font-size:10px;letter-spacing:2px;color:#c9b27a;margin-top:2px"></div></div>
      <div class="pan"><h3>BACKPACK <i id="invfree"></i></h3><div class="grid" id="invbag" style="grid-template-columns:repeat(6,62px)"></div>
        <div class="zones"><div class="zone" id="invuse">USE</div><div class="zone" id="invdrop">DROP</div></div>
        <div class="info" id="invinfo"></div></div>
      <div class="pan" id="invboxp"><h3><span id="invboxn"></span><i id="invboxc"></i></h3><div class="grid" id="invbox" style="grid-template-columns:repeat(6,62px)"></div><div id="invboxx"></div></div>
    </div><div class="hint">DRAG TO MOVE · DOUBLE CLICK TO USE OR TAKE · RIGHT CLICK FOR MORE · SHIFT CLICK TO MOVE ACROSS · I / TAB / ESC · CLOSE</div>`;
    document.body.appendChild(el);
    addEventListener('resize', () => { if (this.open) this.fit(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('mousedown', () => this.closeMenu());
    for (const [id, fn] of [['invuse', (s) => this.useFrom(s)], ['invdrop', (s) => this.dropFrom(s)]]) {
      const z = $(id);
      z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('ov'); });
      z.addEventListener('dragleave', () => z.classList.remove('ov'));
      z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('ov'); if (this.drag) fn(this.drag); this.drag = null; this.render(); });
    }
  }
  show(box) {
    const g = this.game;
    this.open = true; this.box = box || null; this.el.classList.add('on'); this.fit();
    if (document.pointerLockElement) document.exitPointerLock?.();
    g.audio.play(box ? 'gear' : 'switch', 0.6);
    this.render();
  }
  // scaled to the screen (laid out for 900 px high, so it's the same share of a 1440p screen as of a
  // 1080p one), times the size set in the options
  fit() {
    const k = Math.max(0.5, (innerHeight / 900) * (this.game.view?.invScale ?? 1));
    this.el.querySelector('.wrap').style.zoom = k.toFixed(3); this.el.querySelector('.hint').style.zoom = k.toFixed(3);
  }
  close() {
    if (!this.open) return;
    this.open = false; this.el.classList.remove('on'); this.drag = null; this.closeMenu(); if (this.tip) this.tip.style.display = 'none';
    if (this.box?.shop) this.box = null;
    this.box = null;
    const g = this.game; g.mouseDown = false; g.focusHeld = false;   // (the keys held stay held: you walk on as it closes)
    if (g.running && !g.paused) g.regainMouse();
    g.updateWeaponHud();
  }
  // ---- what's where: a source is {where:'bag'|'box'|'slot', i}
  gridOf(where) { const g = this.game; return where === 'bag' ? g.career.bag : where === 'box' ? this.box?.grid : null; }
  stackAt(s) { const G = this.gridOf(s.where); return G ? G.at(s.i) : null; }
  // take out of a source cell whatever's there (all of it)
  clear(s) { this.gridOf(s.where)?.clearAt(s.i); }

  // a thing dropped on a cell: move it there (a big thing by its top left corner), merge it onto a
  // stack of the same, or swap two small things
  moveTo(src, dst) {
    const g = this.game, C = g.career;
    if (src.where === 'mod') { if (dst.where === 'bag' || (dst.where === 'box' && this.box && !this.box.shop)) g.unfitMod(src.key, src.sl, dst.where === 'box' ? this.box.grid : null); return; }
    if (src.where === 'slot' && (dst.where === 'box' || dst.where === 'bag')) { this.stowGun(src.key, dst.i, dst.where); return; }
    if (src.where === 'slot' || dst.where === 'slot') return;
    const A = this.gridOf(src.where), B = this.gridOf(dst.where); if (!A || !B) return;
    const si = A.owner(src.i); if (si < 0) return;
    const a = A.cells[si];
    // (turned with R on the way)
    const r0 = a.r; if (src.r) { if (a.r) delete a.r; else a.r = 1; }
    const [wa, ha] = Grid.dims(a);
    const undo = () => { if (r0) a.r = r0; else delete a.r; };
    const bi = B.owner(dst.i), b = bi >= 0 ? B.cells[bi] : null;
    if (A === B && bi === si && !src.r) return;
    // onto a stack of the same: top it up
    if (b && b.id === a.id && b.n < ITEMS[a.id].stack) {
      const k = Math.min(a.n, ITEMS[a.id].stack - b.n);
      if (!this.pay(src, dst, k)) return;
      b.n += k; a.n -= k; if (!a.n) A.clearAt(si);
      g.audio.play('switch', 0.3); return;
    }
    if (src.where === 'bag' && dst.where === 'box' && this.box?.shop) { this.quick(src); return; }   // (selling: anywhere on the shelf)
    // buying, let go over something already in the bag (or where it won't fit): into the first room
    // there is, paying only for what fits; nothing of yours is ever swapped out onto the shelf
    if (src.where === 'box' && dst.where === 'bag' && this.box?.shop && !B.fits(dst.i, wa, ha)) { undo(); this.quick(src); return; }
    // into the room there (what's being moved doesn't count against itself)
    let ok = B.fits(dst.i, wa, ha, A === B ? si : -1);
    if (ok) {
      if (!this.pay(src, dst, a.n)) { undo(); return; }
      A.clearAt(si); B.place(dst.i, a);
      g.audio.play('switch', 0.3); return;
    }
    // two small things: swap them
    undo();
    if (b && wa === 1 && ha === 1 && Grid.size(b.id).join() === '1,1') {
      if (!this.pay(src, dst, a.n)) return;
      if (!this.pay({ where: dst.where, i: bi }, src, b.n)) return;
      A.cells[si] = b; B.cells[bi] = a;
      g.audio.play('switch', 0.3); return;
    }
    g.msg('NO ROOM THERE');
  }
  // across, to the first place it fits (shift click; double click on a container's thing)
  quick(src) {
    const g = this.game, s = this.stackAt(src); if (!s) return;
    const it = ITEMS[s.id];
    // (a gun out of a container goes into a free slot, else into the bag)
    if (it.kind === 'weapon' && src.where === 'box' && !this.box?.shop && !g.slotVictim(it.key) && !g.inventory.includes(it.key)) { this.takeGun(src); return; }
    const to = src.where === 'bag' ? 'box' : 'bag', G = this.gridOf(to); if (!G) return;
    // (sold to a shop: it takes the lot, whether its shelf has room or not)
    if (to === 'box' && this.box?.shop) { if (!this.pay(src, { where: 'box' }, s.n)) return; G.add(s.id, s.n); this.clear(src); return; }
    // (only what fits is moved, and paid for)
    const room = Math.min(s.n, this.roomFor(G, s.id));
    if (room <= 0) { g.msg(to === 'bag' ? 'BAG FULL' : 'NO ROOM'); return; }
    if (!this.pay(src, { where: to }, room)) return;
    G.add(s.id, room);
    s.n -= room; if (!s.n) this.clear(src);
    g.audio.play('switch', 0.3);
  }
  // how many of id a grid can still take
  roomFor(G, id) {
    const it = ITEMS[id]; let r = 0;
    for (const c of G.cells) if (c && c.id === id) r += it.stack - c.n;
    const [w, h] = Grid.size(id);
    if (w * h === 1) r += G.free() * it.stack;
    else { const T = Grid.from(G.n, G.cells); while (T.spot(id) >= 0 && r < 99) { T.place(T.spot(id), { id, n: 1 }); r += it.stack; } }
    return r;
  }
  // a shop: taking from its shelf costs, putting something on it sells
  pay(src, dst, n) {
    const shop = this.box?.shop; if (!shop) return true;
    const g = this.game, s = this.stackAt(src); if (!s) return true;
    const it = ITEMS[s.id];
    if (src.where === 'box' && dst.where !== 'box') {
      const cost = Math.ceil((it.price ?? Math.ceil((it.value ?? 0) * 2.5)) * (this.box?.markup || 1) * n);
      if (g.career.cash < cost) { g.msg('NOT ENOUGH MONEY'); return false; }
      g.career.cash -= cost; g.audio.play('magin', 0.4); return true;
    }
    if (src.where === 'bag' && dst.where === 'box') {
      const v = Math.floor((it.value ?? (it.price ?? (it.value ?? 0) * 2.5) * 0.4) * n * (it.kind === 'weapon' ? 0.4 + 0.6 * (s.c ?? 1) : 1));
      if (it.kind === 'mission') { g.msg('THAT\'S NOT FOR SALE'); return false; }
      g.career.cash += v; g.audio.play('magin', 0.4); if (v >= 100) g.msg(`SOLD · ${money(v)}`); return true;
    }
    return true;
  }
  // double click / USE: in your bag, use it (a gun: carry it); in a container, take it
  useFrom(src) {
    const g = this.game;
    if (src.where === 'slot' || src.where === 'mod') return;
    const s = this.stackAt(src); if (!s) return;
    if (src.where === 'box') { if (this.box?.shop) { g.msg('DRAG IT TO YOUR BAG TO BUY IT'); return; } this.quick(src); return; }
    if (ITEMS[s.id].kind === 'weapon') { this.takeGun(src); return; }
    this.useNow(src);
  }
  // use it where it is (food, a plate, an injector: from a body too)
  useNow(src) {
    const g = this.game, s = this.stackAt(src); if (!s) return;
    if (ITEMS[s.id].kind === 'weapon') { this.takeGun(src); return; }
    if (this.box?.shop && src.where === 'box') { g.msg('BUY IT FIRST'); return; }
    if (g.useItem(s.id)) { s.n--; if (!s.n) this.clear(src); }
  }
  dropFrom(src) {
    const g = this.game;
    if (src.where === 'slot') { g.dropSlotWeapon(src.key); return; }
    if (src.where === 'mod') { const id = g.career.mods?.[src.key]?.[src.sl]; if (id) { g.unfitMod(src.key, src.sl, { add: () => 0 }); g.dropStack(id, 1); } return; }
    if (this.box?.shop && src.where === 'box') return;
    const s = this.stackAt(src); if (!s) return;
    if (src.where === 'box') return;   // (it's already out of your bag)
    g.dropStack(s.id, s.n);
    this.clear(src);
  }
  // ---- guns: out of a container (or the bag) into a free slot; onto a full slot, swapped (yours goes
  // back where that one was); out of the loadout into a container or the bag
  takeGun(src, swapKey) {
    const g = this.game, s = this.stackAt(src); if (!s) return;
    if (this.box?.shop && src.where === 'box') { g.msg('BUY IT FIRST'); return; }
    const key = ITEMS[s.id].key, G = this.gridOf(src.where), at = G.owner(src.i);
    if (swapKey) {
      G.clearAt(at);
      g.dropSlotWeapon(swapKey, { add: () => 0, cells: [] });
      const id = 'gun_' + swapKey, [w, h] = Grid.size(id);
      if (G.fits(at, w, h)) G.place(at, { id, n: 1, c: g.career.cond[swapKey] ?? 1 }); else if (G.add(id, 1)) g.dropStack(id, 1); else g.tagGun(G, swapKey);
      g.giveGun(key, this.box, s);
      g.msg(`SWAPPED · ${WEAPONS[swapKey]?.name} OUT, ${WEAPONS[key]?.name} IN`);   // (so it's plain what just happened)
      return;
    }
    if (g.slotVictim(key) && !g.inventory.includes(key)) {
      // (no free slot: out of a container it goes into the bag, if there's room)
      if (src.where === 'box') { if (g.career.bag.add(s.id, 1) === 0) { G.clearAt(at); g.msg('NO FREE SLOT · PUT IT IN YOUR BAG'); g.audio.play('gear', 0.5); } else g.msg('NO FREE SLOT · NO ROOM IN THE BAG'); return; }
      g.msg('NO FREE SLOT · DRAG IT ONTO ONE TO SWAP'); return;
    }
    if (g.giveGun(key, this.box, s)) G.clearAt(at);
  }
  stowGun(key, i, where = 'box') {
    if (where === 'box' && this.box?.shop) { this.sellSlotGun(key); return; }
    const g = this.game, G = this.gridOf(where); if (!G || (where === 'box' && !this.box)) return;
    const id = 'gun_' + key, [w, h] = Grid.size(id);
    if (!G.fits(i, w, h)) i = G.spot(id); if (i < 0) { g.msg('NO ROOM'); return; }
    // (the rounds in it go back into the bag: the room for it is held while they do)
    G.place(i, { id, n: 1, c: g.career.cond[key] ?? 1 });
    g.dropSlotWeapon(key, { add: () => 0, cells: [] });
  }
  // a gun sold straight out of its slot onto a shop's shelf: priced as it would be out of the bag (by
  // its condition), the rounds in it back into your bag
  sellSlotGun(key) {
    const g = this.game, id = 'gun_' + key, it = ITEMS[id], G = this.box?.grid; if (!it || !G) return;
    const c = g.career.cond[key] ?? 1;
    const v = Math.floor((it.value ?? (it.price ?? 0) * 0.4) * (0.4 + 0.6 * c));
    G.add(id, 1); const cell = G.cells.find(q => q && q.id === id && q.c == null); if (cell) cell.c = c;
    g.dropSlotWeapon(key, { add: () => 0, cells: [] });
    g.career.cash += v; g.audio.play('magin', 0.4); g.msg(`SOLD · ${money(v)}`);
    this.render();
  }
  // the right click menu: what can be done with a thing, where it is
  menu(src, x, y) {
    const g = this.game, s = this.stackAt(src); if (!s) return;
    const it = ITEMS[s.id], shop = this.box?.shop, opts = [];
    const usable = it.kind !== 'weapon' && it.kind !== 'mission' && it.kind !== 'valuable' && it.kind !== 'ammo' && it.kind !== 'mod';
    if (it.kind === 'weapon' && s.a > 0 && !(shop && src.where === 'box')) opts.push([`UNLOAD · ${s.a} × ${ITEMS[AMMO_ITEM[ammoClass(WEAPONS[it.key])]]?.name || 'ROUNDS'}`, () => this.unloadCell(src)]);
    if (src.where === 'bag') {
      if (it.kind === 'weapon') opts.push(['CARRY', () => this.takeGun(src)]);
      else if (usable) opts.push(['USE', () => this.useNow(src)]);
      if (shop && it.kind !== 'mission') opts.push([`SELL · ${money((it.value ?? (it.price ?? (it.value ?? 0) * 2.5) * 0.4) * s.n)}`, () => this.quick(src)]);
      else if (this.box) opts.push(['PUT IN', () => this.quick(src)]);
      opts.push(['DROP', () => this.dropFrom(src)]);
    } else {
      if (shop) opts.push([`BUY · ${money(Math.ceil((it.price ?? Math.ceil((it.value ?? 0) * 2.5)) * (this.box?.markup || 1) * s.n))}`, () => this.quick(src)]);
      else {
        opts.push([it.kind === 'weapon' ? 'TAKE' : 'LOOT', () => this.quick(src)]);
        if (it.kind === 'weapon') opts.push(['CARRY', () => this.takeGun(src)]);
        else if (usable) opts.push(['USE', () => this.useNow(src)]);
      }
    }
    this.closeMenu();
    if (this.tip) this.tip.style.display = 'none';   // (the item info gets out of the way of the menu)
    const m = this.menuEl = document.createElement('div');
    m.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:47;background:#15161a;border:1px solid #4a4d55;min-width:130px;font:11px "Courier New",monospace;letter-spacing:3px;box-shadow:0 4px 14px #000`;
    for (const [lab, fn] of opts) {
      const b = document.createElement('div'); b.textContent = lab;
      b.style.cssText = 'padding:8px 12px;cursor:pointer;color:#e6e1d5';
      b.onmouseenter = () => { b.style.background = '#2b2f35'; }; b.onmouseleave = () => { b.style.background = ''; };
      b.onmousedown = (e) => { e.stopPropagation(); if (e.button !== 0) return; this.closeMenu(); fn(); this.render(); };
      m.appendChild(b);
    }
    this.el.appendChild(m);
  }
  unloadCell(src) {
    const g = this.game, s = this.stackAt(src); if (!s?.a) return;
    { const k = ITEMS[s.id]?.key; if (g.rlMem && k) delete g.rlMem[k]; }
    const cls = ammoClass(WEAPONS[ITEMS[s.id].key]); if (!cls) return;
    const left = g.career.bag.add(AMMO_ITEM[cls], s.a); s.a = left;
    if (left) g.msg('NO ROOM IN THE BAG'); g.audio.play('magout', 0.5);
  }
  // the right click menu on a carried gun
  // what the load does, and what it's doing to you now (the same sums as Game: stamina past half the
  // limit, walking pace past all of it; out on the open maps only)
  weightInfo(kg) {
    const r = kg / CARRY_MAX, pc = (x) => `${Math.round(x * 100)}%`;
    let now;
    if (!this.game.env?.open) now = r > 1 ? `Over the limit, you walk at ${pc(Math.max(0.5, 1 - (r - 1) * 0.5))} pace.` : 'Here it doesn\'t tire you.';
    else if (r <= 0.5) now = `<span style="color:#7ec07a">Light: no effect.</span> Under ${(CARRY_MAX / 2).toFixed(0)} KG you run and recover as normal.`;
    else {
      const ld = r - 0.5, drain = 1 + ld * 1.6, regen = 1 / (1 + ld * 1.4);
      now = `<span style="color:${r > 1 ? '#d4503a' : '#d8b048'}">${r > 1 ? 'Overloaded' : 'Heavy'}:</span> sprinting burns stamina ${pc(drain - 1)} faster, and it comes back ${pc(1 - regen)} slower.`;
      if (r > 1) now += ` Over the limit, you walk at ${pc(Math.max(0.5, 1 - (r - 1) * 0.5))} pace.`;
    }
    return `<b>CARRY WEIGHT · ${kg.toFixed(1)} / ${CARRY_MAX} KG</b><br>Everything in your bag and slots, guns and armour included. Past half the limit, sprinting tires you sooner and stamina recovers slower; past the limit, you slow down too (to half pace at double the load).<br><br>${now}`;
  }
  slotMenu(k, x, y) {
    const g = this.game, w = WEAPONS[k], A = w.magSize ? g.ammoOf(k) : null, opts = [];
    if (w.cat === 'shotguns' && g.career) opts.push([SLUGGED.has(k) ? 'LOAD BUCKSHOT' : 'LOAD SLUGS', () => g.switchShells(k)]);
    if (A && A.mag > 0 && !w.noReload && ammoClass(w)) opts.push([`UNLOAD · ${A.mag} × ${ITEMS[AMMO_ITEM[ammoClass(w)]]?.name || 'ROUNDS'}`, () => g.unloadSlot(k)]);
    if (!w.melee && (g.career.cond[k] ?? 1) < 0.98 && g.career.bag.count('repkit') > 0) opts.push(['REPAIR', () => { if (g.repairGun(k)) g.career.bag.take('repkit', 1); }]);
    opts.push(['DROP', () => g.dropSlotWeapon(k)]);
    this.popMenu(opts, x, y);
  }
  popMenu(opts, x, y) {
    this.closeMenu();
    if (this.tip) this.tip.style.display = 'none';   // (the item info gets out of the way of the menu)
    const m = this.menuEl = document.createElement('div');
    m.style.cssText = `position:fixed;left:${x}px;top:${y}px;z-index:47;background:#15161a;border:1px solid #4a4d55;min-width:130px;font:11px "Courier New",monospace;letter-spacing:3px;box-shadow:0 4px 14px #000`;
    for (const [lab, fn] of opts) {
      const b = document.createElement('div'); b.textContent = lab;
      b.style.cssText = 'padding:8px 12px;cursor:pointer;color:#e6e1d5';
      b.onmouseenter = () => { b.style.background = '#2b2f35'; }; b.onmouseleave = () => { b.style.background = ''; };
      b.onmousedown = (e) => { e.stopPropagation(); if (e.button !== 0) return; this.closeMenu(); fn(); this.render(); };
      m.appendChild(b);
    }
    this.el.appendChild(m);
  }
  // what a gun is, for the info line: its rounds, what it takes, how worn it is
  gunInfo(key, loaded, cond) {
    const w = WEAPONS[key], cls = ammoClass(w), cal = cls ? ITEMS[AMMO_ITEM[cls]]?.tag : null, pc = Math.round((cond ?? 1) * 100);
    const cw = pc >= 80 ? '#7dcf7a' : pc >= 45 ? '#d4a017' : '#d4503a';
    return `${w.magSize ? `${loaded ?? 0} / ${w.magSize} LOADED · ` : ''}${cal ? `${cal} · ` : ''}<span style="color:${cw}">CONDITION ${pc}%</span>`;
  }
  sortGrid(G) { if (!G.sort()) this.game.msg('WON\'T PACK ANY TIGHTER'); this.game.audio.play('gear', 0.4); this.render(); }
  closeMenu() { this.menuEl?.remove(); this.menuEl = null; }
  // ---- drawing
  itemHTML(c, shop, w = 1, h = 1) {
    const it = ITEMS[c.id];
    const priceTag = shop ? `<span class="price">${money(Math.ceil((it.price ?? Math.ceil((it.value ?? 0) * 2.5)) * (this.box?.markup || 1) * (it.kind === 'ammo' ? c.n : 1)))}</span>` : '';
    if (it.kind === 'weapon') { const ic = this.game.weaponIcon(WEAPONS[it.key]), pw = (c.r ? h : w) * 67 - 14, ph = (c.r ? w : h) * 67 - 26; return `<div class="it" draggable="true" style="background:linear-gradient(160deg,#3a3c40,#141518)">${shop ? `<span class="price">${money(it.price)}</span>` : ''}${ic ? `<img src="${ic}" style="width:${pw}px;height:${ph}px;min-width:${pw}px;object-fit:contain;pointer-events:none;${c.r ? 'transform:rotate(90deg)' : ''}" alt="">` : ''}<span class="tg">${it.tag}</span></div>`; }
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
    for (const [slot, lab] of [['long', 'LONGARM'], ['side', 'SIDEARM']]) for (let n = 0; n < SLOT_CAP[slot]; n++) {
      const k = bySlot[slot][n], w = k && WEAPONS[k], d = document.createElement('div');
      d.className = 'slot' + (k ? '' : ' empty') + (k && pl?.weapon?.key === k ? ' held' : '');
      if (w) {
        const A = w.magSize ? g.ammoOf(k) : null, ic = g.weaponIcon(w);
        d.innerHTML = `<span class="lab">${lab} ${n + 1}</span>${ic ? `<img src="${ic}" alt="">` : ''}<div class="nm">${w.name}${A ? `<small>${w.noReload ? Math.ceil(A.mag / w.magSize * 100) + '% FUEL' : `${A.mag} / ${A.res} · ${(ammoClass(w) || '').toUpperCase()}`}</small>` : ''}</div>`;
        d.draggable = true;
        if (g.env?.open) d.style.paddingRight = '128px';
        d.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); this.slotMenu(k, e.clientX, e.clientY); });
        // the attachment sockets: a sight and a light (drag one on; click to take it off)
        if (g.env?.open) for (const sl of ['optic', 'light', 'muzzle']) {
          if (!modOk(w, sl)) continue;
          const id = C.mods?.[k]?.[sl], it = id && ITEMS[id], so = document.createElement('div');
          so.className = 'sock' + (it ? ' fit' : ''); so.style.cssText = `position:absolute;top:4px;${sl === 'muzzle' ? 'right:84px' : sl === 'optic' ? 'right:44px' : 'right:4px'};width:36px;height:36px;border:1px dashed #4a4d55;background:#0b0c0e;display:flex;align-items:center;justify-content:center;font-size:7px;color:#6a6d75;letter-spacing:1px;cursor:pointer`;
          so.innerHTML = it ? `<img src="${itemIcon(it)}" style="width:34px;height:34px;pointer-events:none" alt="">` : (sl === 'optic' ? 'OPTIC' : sl === 'muzzle' ? 'CAN' : 'LIGHT');
          so.addEventListener('mouseenter', (e) => { e.stopPropagation(); this.info(it ? `<b>${it.name}</b> on the ${w.name}. Click or drag it off.` : `Drag a ${sl === 'optic' ? 'sight' : sl === 'muzzle' ? 'suppressor' : 'weapon light'} here to fit it to the ${w.name}.`); });
          so.addEventListener('click', (e) => { e.stopPropagation(); if (it) { g.unfitMod(k, sl); this.render(); } });
          if (it) { so.draggable = true; so.style.cursor = 'grab'; so.addEventListener('dragstart', (e) => { e.stopPropagation(); this.closeMenu(); this.drag = { where: 'mod', key: k, sl }; }); }
          so.addEventListener('dragover', (e) => { const st = this.drag && this.drag.where !== 'slot' && this.stackAt(this.drag), mi = st && ITEMS[st.id]; if (mi?.kind === 'mod' && mi.slot === sl) { e.preventDefault(); e.stopPropagation(); so.style.borderColor = '#d4a017'; } });
          so.addEventListener('dragleave', () => { so.style.borderColor = ''; });
          so.addEventListener('drop', (e) => {
            e.preventDefault(); e.stopPropagation(); so.style.borderColor = '';
            const st = this.drag && this.drag.where !== 'slot' && this.stackAt(this.drag), mi = st && ITEMS[st.id];
            if (mi?.kind === 'mod' && mi.slot === sl && !this.box?.shop) {
              // (out of a container: through the bag)
              if (this.drag.where === 'box') { if (!C.bag.add(mi.id, 1)) { g.msg('BAG FULL'); this.drag = null; return; } const G = this.gridOf('box'), c = G.at(this.drag.i); if (--c.n <= 0) G.clearAt(this.drag.i); }
              if (!g.fitMod(k, mi.id) && this.drag.where === 'box') { /* (stays in the bag) */ }
            }
            this.drag = null; this.render();
          });
          d.appendChild(so);
        }
        d.addEventListener('dragstart', () => { this.drag = { where: 'slot', key: k }; });
        d.addEventListener('dblclick', () => { const i = g.inventory.indexOf(k); if (i >= 0) g.switchWeapon(i); this.render(); });
        d.addEventListener('mouseenter', () => this.info(`<b>${w.name}</b><br>${w.melee ? '' : this.gunInfo(k, A?.mag, C.cond[k]) + (A && !w.noReload ? ` · ${A.res} SPARE` : '') + '<br>'}Double click to take it in hand; right click to unload or repair; drag to DROP to leave it.${wtLine('gun_' + k)}`));
      } else d.innerHTML = `<span class="lab">${lab} ${n + 1}</span><div class="nm" style="color:#4a4c52">EMPTY</div>`;
      // (a slot dropped on another of the same kind: they swap places in the order)
      d.addEventListener('dragover', (e) => { if (k && (this.drag?.where === 'bag' || this.drag?.where === 'box') && ITEMS[this.stackAt(this.drag)?.id]?.kind === 'repair') { e.preventDefault(); d.classList.add('ov'); return; } if (this.drag?.where === 'slot' || ((this.drag?.where === 'box' || this.drag?.where === 'bag') && ITEMS[this.stackAt(this.drag)?.id]?.kind === 'weapon')) { e.preventDefault(); d.classList.add('ov'); } });
      d.addEventListener('dragleave', () => d.classList.remove('ov'));
      d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('ov');
        const ds = this.drag && (this.drag.where === 'bag' || this.drag.where === 'box') && this.stackAt(this.drag);
        if (k && ds && ITEMS[ds.id]?.kind === 'repair' && !(this.box?.shop && this.drag.where === 'box')) { if (g.repairGun(k) && --ds.n <= 0) this.clear(this.drag); this.drag = null; this.render(); return; }
        if (this.drag?.where === 'slot' && k && this.drag.key !== k && slotOf(WEAPONS[this.drag.key]) === slot) { g.swapWeapons(this.drag.key, k); g.msg(`SLOTS SWAPPED · ${WEAPONS[this.drag.key]?.name} ⇄ ${WEAPONS[k]?.name}`); }
        else if (this.drag?.where === 'box' || this.drag?.where === 'bag') { const it = ITEMS[this.stackAt(this.drag)?.id]; if (it?.kind === 'weapon' && slotOf(WEAPONS[it.key]) === slot) this.takeGun(this.drag, k && k !== it.key ? k : null); }
        this.drag = null; this.render(); });
      sl.appendChild(d);
    }
    // a cigarette going: put it out from here
    if (g.smoke) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = `PUT OUT CIGARETTE · ${Math.ceil(g.smoke.life * 100)}% LEFT`; b.onclick = () => { g.putOutSmoke(); this.render(); }; sl.appendChild(b); }
    // vitals and wallet
    const hp = pl ? Math.max(0, pl.hp / pl.hpMax) : 0;
    $('invhp').textContent = `${Math.ceil(hp * 100)}%`; $('invhpb').style.width = `${hp * 100}%`;
    $('invar').textContent = `${Math.ceil(C.armor)}`; $('invarb').style.width = `${C.armor / ARMOR_MAX * 100}%`;
    $('invcash').textContent = money(C.cash); $('invlvl') && ($('invlvl').textContent = `LEVEL ${C.level} · ${C.toNext} MISSION${C.toNext === 1 ? '' : 'S'} TO NEXT`);
    const kg = g.carryWeight ? (g._wtT = 0, g.carryWeight()) : 0;
    $('invfree').innerHTML = `${C.bag.free()} / ${C.bagN || BAG_N} FREE · <span id="invkg" style="cursor:help;border-bottom:1px dotted #6a665e;color:${kg > CARRY_MAX ? '#d4503a' : '#9a958a'}">${kg.toFixed(1)} / ${CARRY_MAX} KG</span> <button class="btn" id="invsort" style="margin:0 0 0 8px;padding:2px 8px;font-size:9px">SORT</button>`;
    $('invsort').onclick = () => this.sortGrid(C.bag);
    $('invkg').onmouseenter = () => this.info(this.weightInfo(kg));
    this.fill($('invbag'), 'bag', C.bag, false);
    const bp = $('invboxp');
    if (this.box) {
      bp.style.display = '';
      $('invboxn').textContent = this.box.name; $('invboxc').textContent = this.box.shop ? 'BUY · DRAG IN TO SELL' : '';
      this.fill($('invbox'), 'box', this.box.grid, !!this.box.shop);
      const x = $('invboxx'); x.innerHTML = '';
      if (!this.box.shop && this.box.grid.cells.some(c => c)) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'TAKE ALL'; b.onclick = () => { this.box.grid.cells.forEach((c, i) => c && c.id && this.quick({ where: 'box', i })); this.render(); }; x.appendChild(b); }
      if (!this.box.shop) { const b2 = document.createElement('button'); b2.className = 'btn'; b2.style.marginLeft = '6px'; b2.textContent = 'SORT'; b2.onclick = () => this.sortGrid(this.box.grid); x.appendChild(b2); }
    } else bp.style.display = 'none';
  }
  // while dragging: the cells the thing would take up there, outlined (red where it won't go)
  ghost(host, where, G, i) {
    const old = this._ghost;
    if (!host) { if (old) old.remove(); this._ghost = null; return; }
    let id = null, r = false, ign = -1, same = false;
    if (this.drag.where === 'slot') id = 'gun_' + this.drag.key;
    else if (this.drag.where === 'mod') id = this.game.career.mods?.[this.drag.key]?.[this.drag.sl] || null;
    else { const st = this.stackAt(this.drag); if (st) { id = st.id; r = !!st.r !== !!this.drag.r; const A = this.gridOf(this.drag.where); if (A === G) ign = A.owner(this.drag.i); const b = G.owner(i) >= 0 ? G.cells[G.owner(i)] : null; same = !!b && b !== st && b.id === st.id && b.n < (ITEMS[st.id]?.stack || 1); } }
    if (!id || !ITEMS[id]) { if (old) old.remove(); this._ghost = null; return; }
    let [w, h] = Grid.size(id); if (r) [w, h] = [h, w];
    const C = G.cols || 6, x = i % C, y = Math.floor(i / C), rows = Math.ceil(G.n / C);
    const ok = same || G.fits(i, w, h, ign), ww = Math.min(w, C - x), hh = Math.min(h, rows - y);
    const el = old && old.parentNode === host ? old : document.createElement('div');
    if (el !== old) { if (old) old.remove(); el.style.cssText = 'pointer-events:none;z-index:5;border-radius:3px;position:relative'; host.appendChild(el); this._ghost = el; }
    el.style.gridColumn = `${x + 1} / span ${ww}`; el.style.gridRow = `${y + 1} / span ${hh}`;
    el.style.background = ok ? 'rgba(212,160,23,0.18)' : 'rgba(212,60,40,0.28)';
    el.style.boxShadow = ok ? 'inset 0 0 0 2px #d4a017, 0 0 10px rgba(212,160,23,.5)' : 'inset 0 0 0 2px #d43c28, 0 0 10px rgba(212,60,40,.6)';
  }
  fill(host, where, G, shop) {
    host.innerHTML = '';
    const C = G.cols || 6;
    G.cells.forEach((c, i) => {
      if (c && c.ref != null) return;   // (covered by a big thing: drawn with it)
      const d = document.createElement('div'); d.className = 'cell';
      const [w, h] = c ? Grid.dims(c) : [1, 1];
      d.style.gridColumn = `${i % C + 1} / span ${w}`; d.style.gridRow = `${Math.floor(i / C) + 1} / span ${h}`;
      if (w > 1 || h > 1) { d.style.width = `${w * 62 + (w - 1) * 5}px`; d.style.height = `${h * 62 + (h - 1) * 5}px`; }
      if (c) {
        d.innerHTML = this.itemHTML(c, shop, w, h);
        const it = ITEMS[c.id], e = d.firstChild;
        e.addEventListener('dragstart', () => { this.closeMenu(); this.drag = { where, i }; });
        e.addEventListener('mouseleave', () => { if (this.hover?.i === i && this.hover.where === where) this.hover = null; });
        e.addEventListener('mouseover', () => { this.hover = { where, i }; });
        e.addEventListener('dblclick', () => { this.useFrom({ where, i }); this.render(); });
        e.addEventListener('mousedown', (ev) => {
          if (ev.button === 2) { ev.stopPropagation(); this.menu({ where, i }, ev.clientX, ev.clientY); }
          else if (ev.button === 0 && ev.shiftKey) { this.quick({ where, i }); this.render(); }
        });
        const worth = it.kind === 'weapon' ? `<br>${WEAPONS[it.key]?.melee ? '' : this.gunInfo(it.key, c.a, c.c) + '<br>'}Sells for about ${money(Math.round(it.value * (0.4 + 0.6 * (c.c ?? 1))))}.` : '';
        e.addEventListener('mouseenter', () => this.info(`<b>${it.name}</b>${c.n > 1 ? ` × ${c.n}` : ''}<br>${it.desc || (it.kind === 'ammo' ? 'Spare rounds: every gun that takes them draws from here.' : it.kind === 'valuable' ? `Worth about ${money(it.value)} to a buyer.` : it.kind === 'mission' ? 'For the job.' : '')}${worth}${wtLine(c.id, c.n)}${shop && where === 'box' ? `<br>${money(Math.ceil((it.price ?? Math.ceil((it.value ?? 0) * 2.5)) * (this.box?.markup || 1) * (it.kind === 'ammo' ? c.n : 1)))}` : ''}`));
      }
      // (a drop lands the thing's top left corner on the cell it's let go over)
      const at = (e) => { if (!c) return i; const r = d.getBoundingClientRect(); return i + Math.min(w - 1, Math.max(0, Math.floor((e.clientX - r.left) / (r.width / w)))) + Math.min(h - 1, Math.max(0, Math.floor((e.clientY - r.top) / (r.height / h)))) * C; };
      d.addEventListener('dragover', (e) => { if (this.drag && (this.drag.where !== 'slot' || where === 'bag' || (where === 'box' && this.box && !this.box.shop))) { e.preventDefault(); d.classList.add('ov'); this.ghost(host, where, G, at(e)); } });
      d.addEventListener('dragleave', () => d.classList.remove('ov'));
      d.addEventListener('drop', (e) => { e.preventDefault(); d.classList.remove('ov'); this.ghost(null); if (this.drag) this.moveTo(this.drag, { where, i: at(e) }); this.drag = null; this.render(); });
      host.appendChild(d);
    });
  }
  // item info: a small window riding along with the cursor, while it's over the thing
  info(h) {
    let t = this.tip;
    if (!t) {
      t = this.tip = document.body.appendChild(document.createElement('div'));
      t.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;max-width:280px;padding:7px 9px;background:rgba(14,16,19,.94);border:1px solid #3a3f46;font:11px/1.5 monospace;letter-spacing:1px;color:#c9c3b2;display:none;box-shadow:0 2px 8px rgba(0,0,0,.6)';
      document.addEventListener('mousemove', (e) => {
        this.mx = e.clientX; this.my = e.clientY;
        if (t.style.display === 'none') return;
        if (!this.open || !this.tipEl || !this.tipEl.matches(':hover')) { t.style.display = 'none'; return; }
        this.placeTip();
      });
    }
    $('invinfo').style.display = 'none';
    if (!h || this.menuEl) { t.style.display = 'none'; return; }   // (none while a right-click menu's open)
    t.innerHTML = h.replace(/<b>/g, '<b style="color:#d4a017;font-weight:normal;letter-spacing:2px">');
    this.tipEl = [...document.querySelectorAll(':hover')].pop() || null;
    t.style.display = 'block'; this.placeTip();
  }
  placeTip() {
    const t = this.tip, w = t.offsetWidth, h = t.offsetHeight, x = this.mx ?? 0, y = this.my ?? 0;
    t.style.left = (x + 16 + w > innerWidth ? x - w - 12 : x + 16) + 'px';
    t.style.top = (y + 18 + h > innerHeight ? y - h - 10 : y + 18) + 'px';
  }
}
