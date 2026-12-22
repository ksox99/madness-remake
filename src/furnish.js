// ---- what's in a room: each room given a use (a living room, a kitchen, a bedroom, a bathroom; a
// store's shelves, an office, a bandits' den, a barn's stores; out in the desert and the jungle the
// simpler things of a mud house), and furnished to suit, piece by piece, from boxes: couches with
// their backs and arms, a fridge and a stove, a counter with its sink, beds with their headboards,
// shelves full of books and tins. Pictures on the walls, things left on the floor; on a job's map,
// now and then a house gone through (chairs over, papers everywhere, blood dried on the floor)
//
// The room's frame is the house's local one: x from ra to rb, z from zA to zB, the floor at fy.
// A piece is drawn in its own frame: u along the wall it's backed against (0..W), v out from it into
// the room (0..D), y up from the floor

const FAB = ['clothR', 'clothB', 'clothK', 'clothC'], BOOK = ['clothR', 'clothB', 'clothC', 'clothK', 'sign', 'darkwood', 'lineY', 'white'];

export function furnishRoom(B, R) {
  const { ra, rb, zA, zB, fy, free, placed, prop, rnd, role, rustic, ransacked } = R;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  // a piece W wide (along the wall) and D deep, against a wall (or out in the room: centre)
  const place = (W, D, build, centre = false, H = 1) => {
    for (let tries = 0; tries < 14; tries++) {
      const side = centre ? 4 : Math.floor(rnd() * 4), across = side === 2 || side === 3;
      const iw = across ? D : W, id = across ? W : D;
      let ax, az;
      if (side === 0) { ax = ra + 0.05 + rnd() * (rb - ra - iw - 0.1); az = zA + 0.05; }
      else if (side === 1) { ax = ra + 0.05 + rnd() * (rb - ra - iw - 0.1); az = zB - id - 0.05; }
      else if (side === 2) { ax = ra + 0.05; az = zA + 0.05 + rnd() * (zB - zA - id - 0.1); }
      else if (side === 3) { ax = rb - iw - 0.05; az = zA + 0.05 + rnd() * (zB - zA - id - 0.1); }
      else { ax = (ra + rb) / 2 - iw / 2 + (rnd() - 0.5) * Math.max(0, rb - ra - iw - 2.4); az = (zA + zB) / 2 - id / 2 + (rnd() - 0.5) * Math.max(0, zB - zA - id - 2.4); }
      if (ax < ra || ax + iw > rb || az < zA || az + id > zB) continue;
      const m = centre ? 0.6 : 0.3;
      if (!free(ax - m, az - m, ax + iw + m, az + id + m) || placed.some(p => ax < p[2] + 0.35 && ax + iw > p[0] - 0.35 && az < p[3] + 0.35 && az + id > p[1] - 0.35)) continue;
      placed.push([ax, az, ax + iw, az + id, H]);
      // (u, v) in the piece's frame to the room's (x, z)
      const at = (u, v) => side === 1 ? [ax + iw - u, az + id - v] : side === 2 ? [ax + v, az + u] : side === 3 ? [ax + iw - v, az + u] : [ax + u, az + v];
      const pb = (u0, y0, v0, u1, y1, v1, mat, solid = false) => {
        const [p, q] = at(u0, v0), [r, s] = at(u1, v1);
        const x0 = Math.min(p, r), x1 = Math.max(p, r), z0 = Math.min(q, s), z1 = Math.max(q, s);
        if (solid) B.box(x0, fy + y0, z0, x1, fy + y1, z1, mat, { deck: true }); else B.vbox(x0, fy + y0, z0, x1, fy + y1, z1, mat);
      };
      const pp = (kind, u, y, v, s = 1) => { const [x, z] = at(u, v); prop(kind, x, fy + y, z, s); };
      // (something to go through: where you stand to open it, just in front)
      const st = (kind, name, u, v) => { const [x, z] = at(u, v), [wx, wz] = B.tx(x, z); (B.stores || (B.stores = [])).push({ x: wx, y: fy + 0.02, z: wz, kind, name }); };
      build(pb, W, D, pp, st);
      return true;
    }
    return false;
  };

  // ---- the pieces
  const P = {
    couch: () => { const f = pick(FAB), W = 1.7 + rnd() * 0.5; place(W, 0.9, (pb) => {
      pb(0, 0, 0, W, 0.42, 0.9, f, true); pb(0, 0.42, 0, W, 0.88, 0.24, f, true);
      pb(0, 0.42, 0.24, 0.18, 0.64, 0.9, f); pb(W - 0.18, 0.42, 0.24, W, 0.64, 0.9, f);
      for (let k = 0, n = W > 1.9 ? 3 : 2; k < n; k++) { const a = 0.2 + k * (W - 0.4) / n; pb(a + 0.02, 0.42, 0.26, a + (W - 0.4) / n - 0.02, 0.5, 0.88, f); }
      pb(0.05, 0, 0.05, 0.1, 0.06, 0.1, 'darkwood');
    }, false, 0.9); },
    armchair: () => { const f = pick(FAB); place(0.9, 0.85, (pb) => {
      pb(0, 0, 0, 0.9, 0.42, 0.85, f, true); pb(0, 0.42, 0, 0.9, 0.95, 0.22, f, true); pb(0, 0.42, 0.22, 0.16, 0.66, 0.85, f); pb(0.74, 0.42, 0.22, 0.9, 0.66, 0.85, f);
    }, false, 1); },
    tv: () => place(1.3, 0.45, (pb, W, D, pp) => {
      pb(0, 0, 0, 1.3, 0.5, 0.45, 'darkwood', true); pb(0.05, 0.08, 0.44, 1.25, 0.42, 0.46, 'dark');
      pb(0.2, 0.5, 0.12, 1.1, 1.05, 0.3, 'dark'); pb(0.24, 0.54, 0.3, 1.06, 1.01, 0.31, 'glass');
      if (rnd() < 0.4) pp('bottle', 1.2, 0.5, 0.3);
    }, false, 1.1),
    coffee: () => place(1.0, 0.55, (pb, W, D, pp) => {
      pb(0, 0.36, 0, 1.0, 0.42, 0.55, 'wood', true); for (const [u, v] of [[0.04, 0.04], [0.9, 0.04], [0.04, 0.45], [0.9, 0.45]]) pb(u, 0, v, u + 0.06, 0.36, v + 0.06, 'darkwood');
      if (rnd() < 0.6) pp(pick(['paper', 'bottle', 'pot']), 0.5, 0.42, 0.27);
    }, true, 0.45),
    shelf: (fill) => place(1.1, 0.35, (pb) => {
      const m = rustic ? 'wood' : 'darkwood';
      pb(0, 0, 0, 1.1, 1.9, 0.04, m, true); pb(0, 0, 0, 0.04, 1.9, 0.35, m); pb(1.06, 0, 0, 1.1, 1.9, 0.35, m);
      for (let s = 0; s < 5; s++) pb(0.04, s * 0.45, 0.04, 1.06, s * 0.45 + 0.03, 0.35, m);
      // what's on it: rows of books, or tins and jars, or boxes
      for (let s = 0; s < 4; s++) {
        if (rnd() < 0.15) continue;
        const y = s * 0.45 + 0.03, kind = fill || (rnd() < 0.55 ? 'books' : rnd() < 0.5 ? 'tins' : 'boxes');
        let u = 0.06 + rnd() * 0.1;
        while (u < 1.0) {
          if (kind === 'books') { const w = 0.03 + rnd() * 0.04, h = 0.2 + rnd() * 0.1; if (u + w > 1.04) break; pb(u, y, 0.08, u + w, y + h, 0.3, pick(BOOK)); u += w + (rnd() < 0.1 ? 0.12 : 0.004); }
          else if (kind === 'tins') { const w = 0.07, h = 0.1 + rnd() * 0.06; if (u + w > 1.04) break; pb(u, y, 0.14, u + w, y + h, 0.24, pick(['steel', 'paint', 'clothR', 'lineY', 'white'])); u += w + 0.03 + rnd() * 0.05; }
          else { const w = 0.2 + rnd() * 0.15, h = 0.15 + rnd() * 0.2; if (u + w > 1.04) break; pb(u, y, 0.06, u + w, y + h, 0.32, pick(['wood', 'clothC', 'clothK'])); u += w + 0.04; }
        }
      }
    }, false, 1.9),
    fridge: () => place(0.75, 0.7, (pb, W, D, pp, st) => { st('cooler', 'FRIDGE', 0.375, 0.85);
      pb(0, 0, 0, 0.75, 1.8, 0.7, 'white', true); pb(0.02, 1.18, 0.7, 0.73, 1.2, 0.71, 'dark');
      pb(0.62, 1.3, 0.7, 0.66, 1.6, 0.74, 'steel'); pb(0.62, 0.7, 0.7, 0.66, 1.05, 0.74, 'steel');
    }, false, 1.8),
    stove: () => place(0.75, 0.65, (pb) => {
      pb(0, 0, 0, 0.75, 0.9, 0.65, 'white', true); pb(0.1, 0.25, 0.65, 0.65, 0.65, 0.66, 'glass');
      for (const [u, v] of [[0.12, 0.12], [0.45, 0.12], [0.12, 0.38], [0.45, 0.38]]) pb(u, 0.9, v, u + 0.18, 0.92, v + 0.18, 'dark');
      pb(0, 0.9, 0, 0.75, 1.05, 0.06, 'white');
    }, false, 1),
    counter: () => { const W = 1.4 + rnd() * 0.8; place(W, 0.62, (pb, _, __, pp, st) => { st('cabinet', rustic ? 'SHELF' : 'CUPBOARDS', W / 2, 0.8);
      pb(0, 0, 0, W, 0.86, 0.6, rustic ? 'stone' : 'wood', true); pb(-0.01, 0.86, 0, W + 0.01, 0.91, 0.62, rustic ? 'stone' : 'concrete', true);
      if (!rustic) { for (let u = 0.05; u < W - 0.3; u += 0.48) pb(u, 0.1, 0.6, u + 0.42, 0.78, 0.61, 'darkwood');
        const s = 0.25 + rnd() * (W - 0.9); pb(s, 0.89, 0.1, s + 0.55, 0.92, 0.5, 'steel'); pb(s + 0.25, 0.91, 0.04, s + 0.3, 1.15, 0.09, 'steel'); }
      if (rnd() < 0.6) pp(pick(['pot', 'bottle']), W - 0.25, 0.91, 0.3);
      if (!rustic && rnd() < 0.6) pb(0, 1.45, 0, W, 2.1, 0.35, 'wood', true);   // (cupboards on the wall over it)
    }, false, 1); },
    table: (n = 4) => place(1.3, 0.85, (pb, W, D, pp) => {
      pb(0, 0.7, 0, 1.3, 0.76, 0.85, 'wood', true); for (const [u, v] of [[0.05, 0.05], [1.19, 0.05], [0.05, 0.74], [1.19, 0.74]]) pb(u, 0, v, u + 0.06, 0.7, v + 0.06, 'darkwood');
      // the chairs round it (one knocked over in a ransacked house)
      const spots = [[0.2, -0.5, 0], [0.7, -0.5, 0], [0.2, 0.9, 1], [0.7, 0.9, 1]].slice(0, n);
      for (const [u, v, back] of spots) chair(pb, u, v, back, ransacked && rnd() < 0.5);
      if (rnd() < 0.7) pp(pick(['paper', 'bottle', 'pot']), 0.4 + rnd() * 0.5, 0.76, 0.3 + rnd() * 0.3);
    }, true, 0.8),
    bed: (dbl = rnd() < 0.5) => { const W = dbl ? 1.5 : 0.95, f = pick(FAB); place(W, 2.0, (pb) => {
      pb(0, 0, 0, W, 1.05, 0.07, 'darkwood', true); pb(0, 0, 0.07, W, 0.32, 2.0, 'darkwood', true); pb(0.03, 0.32, 0.08, W - 0.03, 0.5, 1.98, 'clothC', true);
      pb(0.02, 0.5, 0.7, W - 0.02, 0.55, 1.99, f); pb(0.01, 0.2, 0.7, 0.03, 0.55, 1.99, f); pb(W - 0.03, 0.2, 0.7, W - 0.01, 0.55, 1.99, f);
      for (let k = 0; k < (dbl ? 2 : 1); k++) { const a = 0.1 + k * (W / 2); pb(a, 0.5, 0.12, a + (dbl ? W / 2 - 0.2 : W - 0.2), 0.62, 0.5, 'white'); }
    }, false, 1); },
    mattress: () => { const f = pick(FAB); place(0.9, 1.9, (pb) => { pb(0, 0, 0, 0.9, 0.16, 1.9, 'clothC', true); if (rnd() < 0.7) pb(0.05, 0.16, 0.6, 0.85, 0.2, 1.85, f); }, false, 0.2); },
    wardrobe: () => place(1.2, 0.6, (pb, W, D, pp, st) => { st('locker', 'WARDROBE', 0.6, 0.85); pb(0, 0, 0, 1.2, 2.0, 0.6, 'wood', true); pb(0.59, 0.05, 0.6, 0.61, 1.95, 0.61, 'dark'); pb(0.5, 0.95, 0.6, 0.54, 1.15, 0.64, 'steel'); pb(0.66, 0.95, 0.6, 0.7, 1.15, 0.64, 'steel'); }, false, 2),
    dresser: () => place(1.1, 0.5, (pb, W, D, pp, st) => { st('cabinet', 'DRESSER', 0.55, 0.75);
      pb(0, 0, 0, 1.1, 0.85, 0.5, 'wood', true); for (let k = 0; k < 3; k++) { const y = 0.08 + k * 0.26; pb(0.04, y, 0.5, 1.06, y + 0.22, 0.51, 'darkwood'); pb(0.5, y + 0.09, 0.51, 0.6, y + 0.13, 0.54, 'steel'); }
      if (rnd() < 0.6) pp(pick(['bottle', 'paper', 'pot']), 0.3 + rnd() * 0.5, 0.85, 0.25);
    }, false, 0.9),
    desk: () => place(1.3, 0.65, (pb, W, D, pp, st) => { st('cabinet', 'DESK', 0.22, 0.9);
      pb(0, 0.72, 0, 1.3, 0.76, 0.65, 'wood', true); pb(0, 0, 0, 0.45, 0.72, 0.65, 'darkwood', true); pb(1.24, 0, 0, 1.3, 0.72, 0.65, 'darkwood');
      for (let k = 0; k < 3; k++) pb(0.04, 0.06 + k * 0.22, 0.65, 0.41, 0.24 + k * 0.22, 0.66, 'wood');
      if (rnd() < 0.5) { pb(0.55, 0.76, 0.1, 1.0, 1.1, 0.4, 'dark'); pb(0.58, 0.8, 0.4, 0.97, 1.07, 0.41, 'glass'); } else pp('paper', 0.8, 0.76, 0.3);
      chair(pb, 0.55, 0.75, 1, ransacked && rnd() < 0.4);
    }, false, 0.8),
    filing: () => place(0.5, 0.6, (pb, W, D, pp, st) => { st('cabinet', 'FILING CABINET', 0.25, 0.85); pb(0, 0, 0, 0.5, 1.3, 0.6, 'paint', true); for (let k = 0; k < 4; k++) { const y = 0.05 + k * 0.32; pb(0.03, y, 0.6, 0.47, y + 0.28, 0.61, 'steel'); } }, false, 1.3),
    cooler: () => place(0.35, 0.35, (pb) => { pb(0, 0, 0, 0.35, 0.95, 0.35, 'white', true); pb(0.05, 0.95, 0.05, 0.3, 1.35, 0.3, 'sign'); }, false, 1.35),
    toilet: () => place(0.45, 0.7, (pb) => { pb(0.05, 0, 0.2, 0.4, 0.4, 0.68, 'white', true); pb(0, 0.4, 0.2, 0.45, 0.44, 0.7, 'white'); pb(0, 0.35, 0, 0.45, 0.8, 0.2, 'white', true); }, false, 0.8),
    tub: () => place(1.7, 0.75, (pb) => {
      pb(0, 0, 0, 1.7, 0.08, 0.75, 'white', true); pb(0, 0.08, 0, 1.7, 0.55, 0.07, 'white', true); pb(0, 0.08, 0.68, 1.7, 0.55, 0.75, 'white', true);
      pb(0, 0.08, 0.07, 0.07, 0.55, 0.68, 'white', true); pb(1.63, 0.08, 0.07, 1.7, 0.55, 0.68, 'white', true); pb(1.5, 0.55, 0.02, 1.56, 0.9, 0.08, 'steel');
    }, false, 0.6),
    sink: () => place(0.55, 0.45, (pb, W, D, pp, st) => { st('medbox', 'MEDICINE CABINET', 0.27, 0.7); pb(0.2, 0, 0.1, 0.35, 0.75, 0.3, 'white', true); pb(0, 0.75, 0, 0.55, 0.88, 0.45, 'white'); pb(0.05, 1.2, 0, 0.5, 1.7, 0.03, 'glass'); }, false, 0.9),
    crates: () => place(0.9, 0.9, (pb, W, D, pp, st) => { st('crate', 'CRATES', 0.45, 1.15); const n = 1 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) { const s = 0.85 - k * 0.12, o = (0.9 - s) / 2 + (rnd() - 0.5) * 0.08, y = [0, 0.85, 1.58][k]; pb(o, y, o, o + s, y + s * (k ? 0.85 : 1), o + s, 'wood', true); } }, false, 2),
    ammo: () => place(0.7, 0.35, (pb, W, D, pp, st) => { st('crate', 'AMMO BOXES', 0.35, 0.6); for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) pb(0.02, k * 0.2, 0.02, 0.68, k * 0.2 + 0.19, 0.33, k % 2 ? 'rust' : 'paint', true); }, false, 0.6),
    sacks: () => place(1.2, 0.6, (pb) => { for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) { const u = (k % 3) * 0.4, y = Math.floor(k / 3) * 0.28; pb(u + 0.02, y, 0.05, u + 0.38, y + 0.3, 0.58, 'clothC', true); } }, false, 0.6),
    cushions: () => place(1.6, 0.7, (pb) => { const f = pick(FAB); pb(0, 0, 0, 1.6, 0.14, 0.7, f, true); for (let k = 0; k < 3; k++) pb(0.05 + k * 0.52, 0.14, 0.03, 0.5 + k * 0.52, 0.5, 0.2, pick(FAB)); }, false, 0.5),
    lowtable: () => place(0.9, 0.6, (pb, W, D, pp) => { pb(0, 0.26, 0, 0.9, 0.31, 0.6, 'wood', true); pb(0.05, 0, 0.05, 0.85, 0.26, 0.55, 'darkwood'); if (rnd() < 0.7) pp(pick(['pot', 'bottle']), 0.45, 0.31, 0.3, 0.7); }, true, 0.3),
    chest: () => place(0.9, 0.5, (pb, W, D, pp, st) => { st('locker', 'CHEST', 0.45, 0.75); pb(0, 0, 0, 0.9, 0.5, 0.5, 'darkwood', true); pb(-0.01, 0.38, -0.01, 0.91, 0.42, 0.51, 'rust'); pb(0.4, 0.28, 0.5, 0.5, 0.38, 0.52, 'rust'); }, false, 0.5),
    radio: () => place(1.0, 0.6, (pb, W, D, pp) => {
      pb(0, 0.7, 0, 1.0, 0.75, 0.6, 'wood', true); for (const [u, v] of [[0.03, 0.03], [0.91, 0.03], [0.03, 0.51], [0.91, 0.51]]) pb(u, 0, v, u + 0.06, 0.7, v + 0.06, 'darkwood');
      pb(0.15, 0.75, 0.1, 0.55, 0.98, 0.35, 'paint'); pb(0.5, 0.98, 0.15, 0.52, 1.5, 0.17, 'steel'); pb(0.2, 0.85, 0.35, 0.5, 0.92, 0.36, 'dark');
      pb(0.1, 1.2, -0.02, 0.95, 1.85, 0.0, 'clothC'); pb(0.3, 1.45, -0.025, 0.5, 1.55, -0.02, 'clothR');   // (a map pinned up over it)
      chair(pb, 0.3, 0.75, 1, false);
    }, false, 0.8),
    counterShop: () => { const W = 2.2; place(W, 0.6, (pb) => { pb(0, 0, 0, W, 1.0, 0.6, 'wood', true); pb(-0.02, 1.0, -0.02, W + 0.02, 1.04, 0.62, 'darkwood'); pb(0.3, 1.04, 0.15, 0.7, 1.25, 0.45, 'paint'); }, true, 1); },
  };
  // a chair: seat, legs, a back (or lying on its back, knocked over)
  function chair(pb, u, v, back, over) {
    const w = 0.42;
    if (over) { pb(u, 0, v, u + w, 0.05, v + 0.9, 'wood'); pb(u, 0.05, v + 0.45, u + w, 0.45, v + 0.5, 'darkwood'); return; }
    pb(u, 0.42, v, u + w, 0.46, v + w, 'wood', true);
    for (const [a, b] of [[0, 0], [w - 0.04, 0], [0, w - 0.04], [w - 0.04, w - 0.04]]) pb(u + a, 0, v + b, u + a + 0.04, 0.42, v + b + 0.04, 'darkwood');
    const bv = back ? v + w - 0.04 : v; pb(u, 0.46, bv, u + w, 0.95, bv + 0.04, 'darkwood');
  }

  // ---- what goes in each kind of room (each piece with its chance)
  const PLAN = rustic ? {
    living: [['cushions', 1], ['cushions', 0.6], ['lowtable', 0.9], ['shelf', 0.5, 'boxes'], ['chest', 0.5]],
    kitchen: [['counter', 1], ['sacks', 0.8], ['lowtable', 0.6], ['shelf', 0.6, 'tins']],
    bedroom: [['mattress', 1], ['mattress', 0.5], ['chest', 0.7], ['cushions', 0.3]],
    studio: [['mattress', 1], ['cushions', 0.8], ['lowtable', 0.8], ['counter', 0.6], ['sacks', 0.5]],
    bath: [['sacks', 0.6], ['chest', 0.5]], storage: [['sacks', 1], ['sacks', 0.7], ['crates', 0.8], ['shelf', 0.6, 'tins']],
  } : {
    living: [['couch', 1], ['armchair', 0.6], ['tv', 0.7], ['coffee', 0.6], ['shelf', 0.5, 'books'], ['armchair', 0.3]],
    kitchen: [['counter', 1], ['fridge', 0.85], ['stove', 0.85], ['table', 0.8], ['shelf', 0.35, 'tins']],
    bedroom: [['bed', 1], ['wardrobe', 0.7], ['dresser', 0.6], ['desk', 0.3], ['shelf', 0.25, 'books']],
    studio: [['bed', 1], ['counter', 0.8], ['fridge', 0.5], ['table', 0.7], ['armchair', 0.5], ['tv', 0.4]],
    bath: [['toilet', 1], ['tub', 0.8], ['sink', 0.9]],
    storage: [['crates', 1], ['crates', 0.7], ['shelf', 0.8, 'boxes'], ['sacks', 0.5], ['shelf', 0.5, 'tins']],
  };
  PLAN.office = [['desk', 1], ['desk', 0.8], ['filing', 0.9], ['filing', 0.5], ['cooler', 0.6], ['shelf', 0.5, 'books'], ['desk', 0.3]];
  PLAN.bandit = [['mattress', 1], ['mattress', 0.8], ['mattress', 0.4], ['radio', 0.8], ['crates', 0.9], ['ammo', 0.8], ['ammo', 0.5], ['table', 0.4]];
  PLAN.shop = [['counterShop', 1], ['shelf', 1, 'tins'], ['shelf', 0.9, 'boxes'], ['shelf', 0.7, 'tins'], ['crates', 0.4]];
  for (const [k, ch, arg] of PLAN[role] || PLAN.living) if (rnd() < ch) P[k](arg);

  // ---- pictures on the walls (living rooms, bedrooms, offices): a frame and a picture in it
  if (!rustic && ['living', 'bedroom', 'office', 'studio'].includes(role)) {
    for (let i = 0, n = 1 + Math.floor(rnd() * 2); i < n; i++) for (let tries = 0; tries < 8; tries++) {
      const side = Math.floor(rnd() * 4), w = 0.4 + rnd() * 0.5, h = 0.3 + rnd() * 0.35, y = fy + 1.35 + rnd() * 0.25;
      const along = side < 2, span = along ? rb - ra : zB - zA; if (span < w + 1) continue;
      const c = (along ? ra : zA) + 0.5 + rnd() * (span - w - 1), off = 0.02;
      const rect = side === 0 ? [c, zA, c + w, zA + 0.3] : side === 1 ? [c, zB - 0.3, c + w, zB] : side === 2 ? [ra, c, ra + 0.3, c + w] : [rb - 0.3, c, rb, c + w];
      if (!free(...rect) || placed.some(p => p[4] > 1.3 && rect[0] < p[2] && rect[2] > p[0] && rect[1] < p[3] && rect[3] > p[1])) continue;
      const art = pick(['clothB', 'clothR', 'leaf', 'clothC', 'sign', 'lineY']);
      const box = (d0, d1, a0, a1, y0, y1, m) => side === 0 ? B.vbox(c + a0, y0, zA + d0, c + a1, y1, zA + d1, m) : side === 1 ? B.vbox(c + a0, y0, zB - d1, c + a1, y1, zB - d0, m)
        : side === 2 ? B.vbox(ra + d0, y0, c + a0, ra + d1, y1, c + a1, m) : B.vbox(rb - d1, y0, c + a0, rb - d0, y1, c + a1, m);
      box(0, off + 0.02, 0, w, y, y + h, 'darkwood'); box(off + 0.02, off + 0.025, 0.04, w - 0.04, y + 0.04, y + h - 0.04, art);
      break;
    }
  }
  // ---- left on the floor: clothes, newspapers, a bottle; more in a house that's been gone through
  const mess = (ransacked ? 4 : 0) + Math.floor(rnd() * (role === 'bandit' ? 4 : 3));
  for (let i = 0; i < mess; i++) {
    const x = ra + 0.4 + rnd() * (rb - ra - 0.8), z = zA + 0.4 + rnd() * (zB - zA - 0.8);
    if (!free(x - 0.3, z - 0.3, x + 0.3, z + 0.3) || placed.some(p => x > p[0] - 0.1 && x < p[2] + 0.1 && z > p[1] - 0.1 && z < p[3] + 0.1)) continue;
    const q = rnd();
    if (q < 0.3) prop(rnd() < 0.5 ? 'paper' : 'bottle', x, fy + 0.01, z);
    else if (q < 0.6) { const a = 0.25 + rnd() * 0.25, b = 0.2 + rnd() * 0.2; B.vbox(x - a / 2, fy + 0.012, z - b / 2, x + a / 2, fy + 0.03 + rnd() * 0.03, z + b / 2, pick(FAB)); }
    else if (q < 0.85) B.vbox(x - 0.18, fy + 0.012, z - 0.25, x + 0.18, fy + 0.02, z + 0.25, 'white');
    else if (ransacked) { const a = 0.3 + rnd() * 0.6, b = 0.25 + rnd() * 0.5; B.vbox(x - a / 2, fy + 0.012, z - b / 2, x + a / 2, fy + 0.016, z + b / 2, 'clothR'); }
  }
}
