// A small midwestern town on a street grid, and (for home) an airfield out past it. The town: a
// courthouse square in the middle, brick storefronts round it, then blocks of clapboard houses with
// pitched roofs, yards and driveways; a water tower; on the edge an industrial block (home: your
// warehouse) and a run-down block the gangs hold. Streets are asphalt with a yellow line, sidewalks,
// street lamps. Returns where things are: the street grid (for traffic), the sidewalks (for people
// walking), the places that matter, and where you start.
import * as THREE from 'three';
import { addBreakable } from './breakables.js';
import { wreckCar } from './wrecks.js';

export const BLK = 66;          // street to street
const AS = 4;                   // half the asphalt
const SW = 2.2;                 // sidewalk width

// a sign: lettering painted on a board (its own little mesh, facing +z before it's turned)
function signMesh(text, w, h, bg = '#1c2a3a', fg = '#f0e8d0') {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w);
  const c = cv.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
  c.strokeStyle = fg; c.lineWidth = 6; c.strokeRect(8, 8, cv.width - 16, cv.height - 16);
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
  let fs = cv.height * 0.62; c.font = `bold ${fs}px Georgia, serif`;
  while (c.measureText(text).width > cv.width * 0.88 && fs > 10) { fs -= 2; c.font = `bold ${fs}px Georgia, serif`; }
  c.fillText(text, cv.width / 2, cv.height / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  // (one material, one draw: the lettering on both faces, the thin edges just smears of the board)
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }));
  m.castShadow = true;
  return m;
}

export function buildTown(kind, C) { return kind === 'airport' ? airport(C) : town(C); }

function town(C) {
  const { city, B, house, palm, crates, p, rng, R, hub, group, terrain, pad, drape, ribbon, noise, pois, markRoad, theme } = C;
  // the look of the place by where it is: the Midwest (home, the small towns), a desert town of mud
  // brick and flat roofs, a jungle town of plaster and rusty tin, a logging town of timber in the woods
  const STY = {
    desert: { shop: ['adobe', 'plaster', 'plasterT', 'concrete'], house: ['adobe', 'adobe', 'plaster', 'plasterT', 'concrete'], gable: false, roof: ['plaster'], church: 'plaster',
      signs: ['CAFE', 'MARKET', 'TEA HOUSE', 'GARAGE', 'BAKERY', 'TAILOR', 'SPICES', 'PHONES', 'BARBER', 'PHARMACY', 'CARPETS', 'BUTCHER'] },
    jungle: { shop: ['plasterT', 'plasterB', 'plaster', 'wood'], house: ['wood', 'woodR', 'plasterT', 'plasterB', 'plaster'], gable: true, roof: ['metal', 'rust', 'rust'], church: 'plaster',
      signs: ['CANTINA', 'MERCADO', 'FERRETERIA', 'FARMACIA', 'PANADERIA', 'TIENDA', 'HOTEL', 'BARBERIA', 'TALLER', 'CARNICERIA'] },
    forest: { shop: ['woodR', 'sidingG', 'wood', 'brick'], house: ['woodR', 'wood', 'sidingG', 'sidingW', 'woodR'], gable: true, roof: ['shingle', 'metal', 'rust', 'shingle'], church: 'sidingW',
      signs: ['LUMBER', 'TACKLE & BAIT', 'DINER', 'TAVERN', 'HARDWARE', 'GENERAL STORE', 'TRADING POST', 'MOTEL', 'FEED & SEED', 'TAXIDERMY'] },
  }[theme] || null;
  const px = p.x, pz = p.z, n = Math.max(1, Math.min(hub || city ? 3 : 2, Math.floor(p.r / BLK - 0.5)));
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const W = (lx, lz) => [px + lx, pz + lz];
  const G = (lx, lz) => terrain.heightAt(px + lx, pz + lz);   // the ground (it rolls: the town sits on hills)
  const y = p.y;
  // street centre lines (local), each way on its own: the square's block in the middle, the blocks
  // out from it all different sizes
  const linesOf = () => { const half = R(31, 36), a = [-half, half]; for (let k = 0; k < n; k++) { a.unshift(a[0] - R(48, 80)); a.push(a[a.length - 1] + R(48, 80)); } return a; };
  const xs = linesOf(), zs = linesOf(), NB = xs.length - 1;
  // which blocks there are: all of the middle, then fewer going out, so the edge of town is ragged
  // (each one kept must touch one kept nearer the middle)
  const has = Array.from({ length: NB }, () => new Array(NB).fill(false));
  for (let r = 0; r <= n; r++) for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
    if (Math.max(Math.abs(i - n), Math.abs(j - n)) !== r) continue;
    if (r <= 1) { has[i][j] = true; continue; }
    const corner = Math.abs(i - n) === r && Math.abs(j - n) === r;
    const keep = r === n ? (corner ? 0.2 : 0.6) : (corner ? 0.6 : 0.9);
    const inner = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const u = i + a, v = j + b; return u >= 0 && v >= 0 && u < NB && v < NB && has[u][v] && Math.max(Math.abs(u - n), Math.abs(v - n)) < r; });
    has[i][j] = inner && rng() < keep;
  }
  const blk = (i, j) => i >= 0 && j >= 0 && i < NB && j < NB && has[i][j];
  // what kind of street each line is: a four-lane avenue through the middle each way (two in the city),
  // a few one-way streets (in pairs, opposite ways, the city's whole inner grid), the rest two lanes.
  // AX/AZ: half the asphalt of the street along x = xs[i] / z = zs[j]; OX/OZ: one-way, +1 / -1 (which
  // way along the line, toward the higher index) or 0
  const AX = xs.map(() => AS), AZ = zs.map(() => AS), OX = xs.map(() => 0), OZ = zs.map(() => 0), AV = 7;
  const jmPre = n + (rng() < 0.5 ? 0 : 1);   // (the highway's street: kept two-lane, the highway runs on from it)
  { const avX = [n + (rng() < 0.5 ? 0 : 1)], avZ = [jmPre === n ? n + 1 : n];
    if (city) { avX.push(avX[0] === n ? n - 1 : n + 2); avZ.push(avZ[0] === n ? n - 1 : n + 2); }
    for (const i of avX) if (i > 0 && i < NB) AX[i] = AV;
    for (const j of avZ) if (j > 0 && j < NB && j !== jmPre) AZ[j] = AV;
    const ones = (A, O, skip) => { let d = rng() < 0.5 ? 1 : -1, k = 0;
      for (let i = 1; i < A.length - 1; i++) { if (A[i] !== AS || i === skip) continue; if (city ? Math.abs(i - n) <= 2 || rng() < 0.3 : Math.abs(i - n) <= 2 && rng() < 0.4 && k < 2) { O[i] = d; d = -d; k++; } } };
    ones(AX, OX, -1); ones(AZ, OZ, jmPre); }
  // the streets: a stretch runs between two corners wherever a block lies along it
  const nodes = new Map(), segs = [];
  const node = (i, j) => { const k = i + ',' + j; let o = nodes.get(k); if (!o) nodes.set(k, o = { i, j, x: px + xs[i], z: pz + zs[j], adj: [], hx: AX[i], hz: AZ[j], way: new Map() }); return o; };
  for (let i = 0; i <= NB; i++) for (let j = 0; j < NB; j++) if (blk(i - 1, j) || blk(i, j)) segs.push([node(i, j), node(i, j + 1), 'z']);
  for (let j = 0; j <= NB; j++) for (let i = 0; i < NB; i++) if (blk(i, j - 1) || blk(i, j)) segs.push([node(i, j), node(i + 1, j), 'x']);
  for (const [a, b, ax] of segs) {
    a.adj.push(b); b.adj.push(a);
    // (each way along it: may you drive it (one-way), and how many lanes that way)
    const one = ax === 'z' ? OX[a.i] : OZ[a.j], four = (ax === 'z' ? AX[a.i] : AZ[a.j]) === AV;
    a.way.set(b, { ok: one >= 0, lanes: four ? 2 : one ? 2 : 1, one: !!one, four }); b.way.set(a, { ok: one <= 0, lanes: four ? 2 : one ? 2 : 1, one: !!one, four });
  }
  // the highway out east, off the easternmost corner of a middle street
  const jm = jmPre;
  let east = null; for (const o of nodes.values()) if (o.j === jm && (!east || o.i > east.i)) east = o;
  // (the city's highway runs on out over its water to dry land the far side: it ended halfway across and you drove off into the river)
  const exitLen = city ? Math.max(175, p.r + 95 - Math.abs(east.x - px)) : 175, exit = { x: east.x + exitLen - 14, z: east.z + 2.1 };
  // the blocks, and what each one is
  const blocks = [];
  for (let i = 0; i < NB; i++) for (let j = 0; j < NB; j++) {
    if (!has[i][j]) continue;
    const x0 = xs[i] + AX[i], x1 = xs[i + 1] - AX[i + 1], z0 = zs[j] + AZ[j], z1 = zs[j + 1] - AZ[j + 1];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ring = Math.max(Math.abs(i - n), Math.abs(j - n));
    blocks.push({ i, j, ox0: x0, ox1: x1, oz0: z0, oz1: z1, x0: x0 + SW, x1: x1 - SW, z0: z0 + SW, z1: z1 - SW, cx, cz, ring, d: Math.hypot(cx, cz), diag: Math.abs(i - n) === 1 && Math.abs(j - n) === 1 });
  }
  const centre = blocks.find(b => b.ring === 0);
  for (const b of blocks) b.type = b === centre ? 'square' : b.ring === 1 && (!b.diag || rng() < 0.4) ? 'downtown' : 'houses';
  const maxRing = Math.max(...blocks.map(b => b.ring));
  const edge = blocks.filter(b => b.ring === maxRing).sort(() => rng() - 0.5);
  const ind = edge[0]; ind.type = 'industrial';
  const gang = edge.filter(b => b !== ind).sort((a, b) => Math.hypot(b.cx - ind.cx, b.cz - ind.cz) - Math.hypot(a.cx - ind.cx, a.cz - ind.cz))[0] || edge[1]; if (gang) gang.type = 'gang';
  // the odd block round the middle left to a park or a church
  // (the city: the middle all towers, brick rows round it, the suburbs further out)
  if (city) for (const b of blocks) { if (b.type === 'houses' && b.ring === 1) b.type = 'downtown'; else if (b.type === 'houses' && b.ring === 2 && rng() < 0.8) b.type = 'rows'; }
  for (const b of blocks) if (b.type === 'houses' && b.ring <= 2 && rng() < 0.22) b.type = rng() < 0.5 ? 'park' : 'church';
  // parking lots (a Midwest town parks off the street): a block or two by downtown given over to one
  { const cand = blocks.filter(b => ['houses', 'rows', 'park'].includes(b.type) && b.ring <= 2).sort((a, b) => a.ring - b.ring || rng() - 0.5);
    for (const b of cand.slice(0, city ? 3 : 2)) b.type = 'lot'; }
  // the warehouse's yard levelled before anything's laid over the ground
  let whSide = null;
  if (ind) {
    whSide = Math.abs(ind.cx) > Math.abs(ind.cz) ? (ind.cx > 0 ? 'w' : 'e') : (ind.cz > 0 ? 'n' : 's');
    const [a, b] = W(ind.x0, ind.z0), [c, d] = W(ind.x1, ind.z1);
    // (levelled to the street the door opens onto, not the middle of the block: the floor runs out
    // flat onto the road, no lip, no ramp)
    const [ex, ez] = whSide === 's' ? [ind.cx, ind.z1 + 4] : whSide === 'n' ? [ind.cx, ind.z0 - 4] : whSide === 'e' ? [ind.x1 + 4, ind.cz] : [ind.x0 - 4, ind.cz];
    pad(a + 2, b + 2, c - 2, d - 2, terrain.heightAt(px + ex, pz + ez), 7);
  }
  // ---- the streets laid over the hills, a yellow line down each; the highway out
  // (two-lane: a dashed yellow line; an avenue: a double yellow, dashed white between its lanes; one-way:
  // a dashed white line, and arrows painted down it the way it goes)
  for (const [a, b, ax] of segs) {
    const h = ax === 'z' ? AX[a.i] : AZ[a.j], one = ax === 'z' ? OX[a.i] : OZ[a.j];
    const s0 = (ax === 'z' ? a.z + AZ[a.j] : a.x + AX[a.i]), s1 = (ax === 'z' ? b.z - AZ[b.j] : b.x - AX[b.i]), c = ax === 'z' ? a.x : a.z;
    // (a stripe along the street, at an offset across it: [s from, s to] along, [o0, o1] across)
    const st = (m, f, t, o0, o1) => ax === 'z' ? drape(B, m, c + o0, f, c + o1, t, 0.06) : drape(B, m, f, c + o0, t, c + o1, 0.06);
    if (ax === 'z') drape(B, 'asphalt', c - h, s0, c + h, s1, 0.04); else drape(B, 'asphalt', s0, c - h, s1, c + h, 0.04);
    if (h === AV) {
      st('lineY', s0 + 1, s1 - 1, -0.26, -0.1); st('lineY', s0 + 1, s1 - 1, 0.1, 0.26);
      for (let t = s0 + 2; t < s1 - 3; t += 7) for (const o of [-3.5, 3.5]) st('lineW', t, t + 3, o - 0.08, o + 0.08);
    } else if (one) {
      for (let t = s0 + 2; t < s1 - 3; t += 6) st('lineW', t, t + 3, -0.08, 0.08);
      // arrows, one in each lane, every so often
      for (let t = s0 + 8; t < s1 - 8; t += 22) for (const o of [-2, 2]) {
        const tip = one > 0 ? t + 2.2 : t - 2.2, dd = one > 0 ? 1 : -1;
        st('lineW', Math.min(t - dd * 1.6, t + dd * 0.6), Math.max(t - dd * 1.6, t + dd * 0.6), o - 0.12, o + 0.12);
        for (let k = 0; k < 4; k++) { const w = 0.55 - k * 0.14, at = t + dd * (0.6 + k * 0.4); st('lineW', Math.min(at, at + dd * 0.4), Math.max(at, at + dd * 0.4), o - w, o + w); }
      }
    } else for (let t = s0 + 2; t < s1 - 3; t += 6) st('lineY', t, t + 3, -0.08, 0.08);
  }
  for (const o of nodes.values()) drape(B, 'asphalt', o.x - o.hx, o.z - o.hz, o.x + o.hx, o.z + o.hz, 0.045);
  // ONE WAY signs at the corners where a one-way street starts
  for (const [a, b, ax] of segs) {
    const one = ax === 'z' ? OX[a.i] : OZ[a.j]; if (!one) continue;
    const from = one > 0 ? a : b, to = one > 0 ? b : a, L = Math.hypot(to.x - from.x, to.z - from.z) || 1, ux = (to.x - from.x) / L, uz = (to.z - from.z) / L, rx = -uz, rz = ux;
    const hw = ax === 'z' ? from.hz : from.hx, ha = ax === 'z' ? from.hx : from.hz;
    const sx = from.x + ux * (hw + 1.6) + rx * (ha + 0.9), sz = from.z + uz * (hw + 1.6) + rz * (ha + 0.9), sy = terrain.heightAt(sx, sz);
    B.boxW(sx - 0.04, sy, sz - 0.04, sx + 0.04, sy + 2.6, sz + 0.04, 'steel', {}, 1);
    const m = signMesh('←  ONE WAY', 1.1, 0.34, '#111111', '#f4f4f4'); m.position.set(sx, sy + 2.45, sz); m.rotation.y = Math.atan2(-rx, -rz); group.add(m);   // (facing the street: its arrow points the way it goes)
  }
  // (the country's scrub kept off the streets and sidewalks)
  for (const [a, b, ax] of segs) { const h = ax === 'z' ? AX[a.i] : AZ[a.j], hn = ax === 'z' ? Math.max(a.hz, b.hz) : Math.max(a.hx, b.hx); markRoad(Math.min(a.x, b.x) - (ax === 'z' ? h : hn) - SW, Math.min(a.z, b.z) - (ax === 'z' ? hn : h) - SW, Math.max(a.x, b.x) + (ax === 'z' ? h : hn) + SW, Math.max(a.z, b.z) + (ax === 'z' ? hn : h) + SW); }
  markRoad(east.x, east.z - AS - 2, east.x + exitLen + 4, east.z + AS + 2);
  drape(B, 'asphalt', east.x + AS, east.z - AS, east.x + exitLen, east.z + AS, 0.04);
  for (let t = east.x + AS + 2; t < east.x + exitLen - 3; t += 6) drape(B, 'lineY', t, east.z - 0.08, t + 3, east.z + 0.08, 0.06);
  // white edge lines, and a green highway sign over the shoulder on the way out
  drape(B, 'lineW', east.x + AS + 1, east.z - AS + 0.3, east.x + exitLen, east.z - AS + 0.45, 0.06); drape(B, 'lineW', east.x + AS + 1, east.z + AS - 0.45, east.x + exitLen, east.z + AS - 0.3, 0.06);
  for (const [sx, txt] of [[east.x + 30, 'HWY 60 EAST'], [exit.x - 6, city ? 'LEAVING HAVERSTOCK' : 'LEAVING SPRINGDALE']]) {
    const sz = east.z + AS + 1.6, sy = terrain.heightAt(sx, sz);
    for (const o of [-1.4, 1.4]) B.boxW(sx + o - 0.06, sy - 0.3, sz - 0.06, sx + o + 0.06, sy + 3.2, sz + 0.06, 'steel', {}, 1);
    const m = signMesh(txt, 3.6, 1.1, '#1e5a32', '#f0f0f0'); m.position.set(sx, sy + 3.6, sz); m.rotation.y = -Math.PI / 2; group.add(m);
  }
  // ---- country lanes winding off out of town from corners on its edge (houses get strung along them below)
  const inBlock = (lx, lz, m) => blocks.some(b => lx > b.ox0 - m && lx < b.ox1 + m && lz > b.oz0 - m && lz < b.oz1 + m);
  const lanes = [];
  {
    const cand = [...nodes.values()].filter(o => o !== east && o.adj.length <= 3).sort((a, b) => Math.hypot(b.x - px, b.z - pz) - Math.hypot(a.x - px, a.z - pz));
    const angs = [Math.atan2(east.z - pz, east.x - px)];
    for (const o of cand) {
      if (lanes.length >= (hub ? 4 : 2)) break;
      const lx = o.x - px, lz = o.z - pz, ang = Math.atan2(lz, lx);
      if (angs.some(a => Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))) < 1.0)) continue;
      // out the way no street goes from that corner, away from the middle
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, c]) => !o.adj.some(q => Math.sign(q.x - o.x) === a && Math.sign(q.z - o.z) === c) && a * lx + c * lz > 0);
      if (!dirs.length) continue;
      const [dx0, dz0] = dirs.sort((u, v) => (v[0] * lx + v[1] * lz) - (u[0] * lx + u[1] * lz))[0];
      let h = Math.atan2(dz0, dx0); const h0 = h, len = R(170, 280), ph = rng() * 100, pts = [{ x: o.x, z: o.z }];
      let x = o.x, z = o.z;
      // (a city's lane goes on over the water ring to dry land, or stops short of it: never ends out on the water)
      for (let t = 4; t < (city ? 900 : len); t += 4) {
        if (city && t >= len && Math.hypot(x - px, z - pz) > p.r + 90) break;
        if (t > 24) h += 0.05 * noise(t / 60 + ph, ph, 2) * 4; h = h0 + Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(h - h0), Math.cos(h - h0))));
        x += Math.cos(h) * 4; z += Math.sin(h) * 4;
        if (Math.abs(x) > (C.half || 805) - 25 || Math.abs(z) > (C.half || 805) - 25 || (pois || []).some(q => q !== p && Math.hypot(q.x - x, q.z - z) < q.r + 25)) break;
        if (t > 12 && inBlock(x - px, z - pz, 2)) break;
        pts.push({ x, z });
      }
      if (city) { const out = (q) => Math.hypot(q.x - px, q.z - pz); while (pts.length && out(pts[pts.length - 1]) > p.r - 45 && out(pts[pts.length - 1]) < p.r + 85) pts.pop(); }
      if (pts.length < 12) continue;
      angs.push(ang); lanes.push(pts);
      ribbon(B, 'asphalt', pts, 3.2, 0.05);
      for (const q of pts) markRoad(q.x - 5, q.z - 5, q.x + 5, q.z + 5);
    }
  }
  // ---- sidewalks round every block (a curb's height up off the street); street lamps on the corners
  const nav = [], lamps = [], walks = [];   // (walks: the sidewalks, drawn 13 cm up off the ground)
  for (const b of blocks) {
    for (const [a, c, d, e] of [[b.ox0, b.oz0, b.ox1, b.oz0 + SW], [b.ox0, b.oz1 - SW, b.ox1, b.oz1], [b.ox0, b.oz0 + SW, b.ox0 + SW, b.oz1 - SW], [b.ox1 - SW, b.oz0 + SW, b.ox1, b.oz1 - SW]]) { const [wa, wb] = W(a, c), [wc, wd] = W(d, e); drape(B, 'walk', wa, wb, wc, wd, 0.13); walks.push([wa, wb, wc, wd]); }
    for (const [cx, cz] of [[b.ox0 + 0.6, b.oz0 + 0.6], [b.ox1 - 0.6, b.oz1 - 0.6]]) {
      // (drawn and knocked down by the game: see lamps.js. Here, just where it stands and what it is)
      const [lx, lz] = W(cx, cz), ly = G(cx, cz) + 0.1;
      const box = B.ghostW(lx - 0.08, ly - 0.3, lz - 0.08, lx + 0.08, ly + 6.5, lz + 0.08, { mat: 'steel', resist: 900 });
      lamps.push({ x: lx, z: lz, y: ly, box, li: B.lights ? B.lights.length : -1, yaw: Math.atan2(cx - (b.ox0 + b.ox1) / 2, cz - (b.oz0 + b.oz1) / 2) });
      box.lamp = lamps[lamps.length - 1];
      B.lights?.push({ x: lx, y: ly + 6.36, z: lz, c: 0xffd9a0, r: 16 });
    }
    for (const [a, c] of [[b.ox0 + 1.1, b.oz0 + 1.1], [b.ox1 - 1.1, b.oz0 + 1.1], [b.ox0 + 1.1, b.oz1 - 1.1], [b.ox1 - 1.1, b.oz1 - 1.1]]) { const [x, z] = W(a, c); nav.push({ x, z, y: G(a, c) + 0.13 }); }
  }
  const places = {}, posts = [], shops = [], parked = [], curb = [];
  // a car left in a drive: up on blocks or rusting (wrecks.js); the ones at the curbs downtown are
  // real, driveable cars (put there by the game: see Hub.parkCurb)
  const parkCar = (x, z, yaw) => { wreckCar(group, B, x, terrain.heightAt(x, z), z, yaw, rng() < 0.6 ? 'blocks' : 'rust', rng, (a, b) => terrain.heightAt(a, b)); parked.push({ x, z }); };
  // a building on the slope: its floor level with the highest corner of its lot, a foundation showing
  // down the low side, steps up to the front door
  const ROT = { s: 0, e: 1, n: 2, w: 3 };
  const build = (wx, wz, rot, w, d, o) => {
    const ex = rot % 2 ? d / 2 : w / 2, ez = rot % 2 ? w / 2 : d / 2;
    // (the ground sampled all over the footprint, not just the corners: a hump between them, and a
    // sidewalk or road line draped over it, came up through the floor as a stripe)
    const hs = []; for (let a = -1; a <= 1.001; a += 0.25) for (let c = -1; c <= 1.001; c += 0.25) hs.push(terrain.heightAt(wx + a * ex, wz + c * ez));
    const hi = Math.max(...hs), lo = Math.min(...hs), fy = hi + 0.03;
    if (fy - lo > 1.3) B.boxW(wx - ex - 0.15, lo - 0.4, wz - ez - 0.15, wx + ex + 0.15, fy - 1.3, wz + ez + 0.15, 'concrete', { deck: true });
    const res = house(B, wx, wz, rot, w, d, fy, o); posts.push(...res.posts);
    const door = res.doors?.find(q => q[0] === 's'), c = door ? door[1] : 0;
    B.frame(wx, wz, rot);
    const floor = fy + 0.2, [gx, gz] = B.tx(c, d / 2 + 0.8), g0 = terrain.heightAt(gx, gz), rise = floor - g0;
    if (rise > 0.14) { const k = Math.min(8, Math.ceil(rise / 0.2)); for (let s2 = 0; s2 < k; s2++) B.box(c - 0.8, g0 - 0.4, d / 2 + 0.15 + s2 * 0.32, c + 0.8, floor - s2 * rise / k, d / 2 + 0.15 + (s2 + 1) * 0.32, 'concrete', { deck: true }); }
    const out = B.tx(c, d / 2 + 0.6 + Math.max(0, Math.ceil(rise / 0.2)) * 0.32 + 1.2), ins = B.tx(c, d / 2 - 2.2);
    return { ...res, x: wx, z: wz, rot, w, d, y: fy, out: { x: out[0], z: out[1], y: terrain.heightAt(out[0], out[1]) }, in: { x: ins[0], z: ins[1], y: floor + 0.01 } };
  };
  // a building along one side of a block: side 's' faces +z, 'n' -z, 'e' +x, 'w' -x
  const onSide = (b, side, along, w, d, setback, o) => {
    const [lx, lz] = side === 's' ? [along, b.z1 - setback - d / 2] : side === 'n' ? [along, b.z0 + setback + d / 2] : side === 'e' ? [b.x1 - setback - d / 2, along] : [b.x0 + setback + d / 2, along];
    const [wx, wz] = W(lx, lz);
    return { ...build(wx, wz, ROT[side], w, d, o), side };
  };
  const sign = (bld, text, bg, fg) => {
    const m = signMesh(text, Math.min(bld.w - 1, 6), 0.9, bg, fg);
    B.frame(bld.x, bld.z, bld.rot); const [sx, sz] = B.tx(0, bld.d / 2 + 0.12);
    m.position.set(sx, bld.y + 3.4, sz); m.rotation.y = bld.rot * Math.PI / 2; group.add(m);
  };
  const awning = (bld, col) => {
    B.frame(bld.x, bld.z, bld.rot);
    B.vbox(-bld.w / 2 + 0.3, bld.y + 2.7, bld.d / 2, bld.w / 2 - 0.3, bld.y + 2.78, bld.d / 2 + 1.4, col, 0);
  };
  // more storeys stacked on a building (the city's towers): solid above the ones you can get into,
  // rows of dark windows round them
  const tower = (bld, fl, extra) => {
    B.frame(bld.x, bld.z, bld.rot);
    const w = bld.w, d = bld.d, y1 = bld.y + 0.2 + fl * 3 + 0.15, mat = pick(['concrete', 'brickD', 'brick', 'plasterB']);
    B.box(-w / 2, y1, -d / 2, w / 2, y1 + extra, d / 2, mat, {});
    for (let yy = y1 + 0.8; yy < y1 + extra - 1.5; yy += 3.2) {
      B.vbox(-w / 2 + 0.4, yy, d / 2, w / 2 - 0.4, yy + 1.5, d / 2 + 0.06, 'glass', 0); B.vbox(-w / 2 + 0.4, yy, -d / 2 - 0.06, w / 2 - 0.4, yy + 1.5, -d / 2, 'glass', 0);
      B.vbox(w / 2, yy, -d / 2 + 0.4, w / 2 + 0.06, yy + 1.5, d / 2 - 0.4, 'glass', 0); B.vbox(-w / 2 - 0.06, yy, -d / 2 + 0.4, -w / 2, yy + 1.5, d / 2 - 0.4, 'glass', 0);
      // (some windows lit: somebody's still at work)
      for (let a = -w / 2 + 0.6; a < w / 2 - 2; a += 2.4) { if (rng() < 0.18) B.vbox(a, yy + 0.1, d / 2 + 0.06, a + 1.9, yy + 1.4, d / 2 + 0.09, 'winLit', 0); if (rng() < 0.18) B.vbox(a, yy + 0.1, -d / 2 - 0.09, a + 1.9, yy + 1.4, -d / 2 - 0.06, 'winLit', 0); }
      for (let a = -d / 2 + 0.6; a < d / 2 - 2; a += 2.4) { if (rng() < 0.18) B.vbox(w / 2 + 0.06, yy + 0.1, a, w / 2 + 0.09, yy + 1.4, a + 1.9, 'winLit', 0); if (rng() < 0.18) B.vbox(-w / 2 - 0.09, yy + 0.1, a, -w / 2 - 0.06, yy + 1.4, a + 1.9, 'winLit', 0); }
    }
    if (extra > 20) B.vbox(-w / 2 + 1.5, y1 + extra, -d / 2 + 1.5, w / 2 - 1.5, y1 + extra + 1.6, d / 2 - 1.5, 'metal', 0);   // (plant on the roof)
  };
  const tree = (lx, lz, k) => { const [x, z] = W(lx, lz); palm(x, z, terrain.heightAt(x, z) - 0.05, k); };
  const bench = (lx, lz) => { const [bx, bz] = W(lx, lz), by = terrain.heightAt(bx, bz); addBreakable(B, 'bench', bx, by, bz, rng() < 0.5 ? 0 : Math.PI); };
  for (const b of blocks) {
    const sides = ['s', 'n', 'e', 'w'];
    if (b.type === 'square') {
      // the courthouse (city hall) in its square, a flagpole, trees, benches
      const [hx, hz] = W(b.cx, b.cz + 4);
      const res = build(hx, hz, 0, 22, 14, { floors: 2, wall: 'brickD', floorMat: 'concrete', trim: 'white' });
      places.cityhall = { x: hx, z: hz, out: res.out, in: res.in, name: 'CITY HALL' };
      sign({ x: hx, z: hz, rot: 0, w: 10, d: 14, y: res.y }, 'CITY HALL', '#e8e4d8', '#2a2a2a');
      { const [fx, fz] = W(b.cx, b.cz + 18), fy = terrain.heightAt(fx, fz); B.boxW(fx - 0.06, fy - 0.3, fz - 0.06, fx + 0.06, fy + 10, fz + 0.06, 'steel', {}, 1); B.vboxW(fx + 0.06, fy + 8.6, fz - 0.02, fx + 1.9, fy + 9.8, fz + 0.02, 'clothB', 0); }
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; tree(b.cx + Math.cos(a) * 24, b.cz + Math.sin(a) * 24, R(0.9, 1.2)); }
      bench(b.cx - 8, b.cz + 16); bench(b.cx + 8, b.cz + 16);
    } else if (b.type === 'downtown') {
      // brick storefronts shoulder to shoulder along the streets, each stepping with the hill
      for (const side of sides) {
        const long = side === 's' || side === 'n';
        const a0 = (long ? b.x0 : b.z0) + (long ? 2 : 16), a1 = (long ? b.x1 : b.z1) - (long ? 2 : 16);
        let a = a0;
        while (a < a1 - 7) {
          const w = Math.min(a1 - a, R(9, 14)); if (w < 7) break;
          const s2 = onSide(b, side, a + w / 2, w - 0.2, 13, 0.4, { floors: city || rng() < 0.6 ? 2 : 1, wall: city ? pick(['brick', 'brickD', 'concrete', 'plasterB']) : (STY ? pick(STY.shop) : pick(['brick', 'brick', 'brickD', 'sidingY'])), floorMat: 'concrete', trim: 'darkwood' });
          shops.push(s2); if (city && rng() < 0.85) tower(s2, 2, (b.ring === 0 ? R(30, 70) : R(10, 40)) * (rng() < 0.15 ? 1.8 : 1));
          a += w;
        }
      }
    } else if (b.type === 'rows') {
      // brick rowhouses wall to wall, two and three storeys, stoops up to the doors
      for (const side of sides) {
        const long = side === 's' || side === 'n';
        const a0 = (long ? b.x0 : b.z0) + (long ? 2 : 14), a1 = (long ? b.x1 : b.z1) - (long ? 2 : 14);
        for (let a = a0; a < a1 - 6;) {
          const w = Math.min(a1 - a, R(6.5, 8.5)); if (w < 6) break;
          const fl = rng() < 0.5 ? 2 : 3, r = onSide(b, side, a + w / 2, w - 0.1, 11, 2.2, { floors: Math.min(2, fl), wall: pick(['brick', 'brickD', 'brick', 'sidingB']), floorMat: 'wood', trim: 'white' });
          if (fl > 2) tower(r, 2, 3);
          a += w;
        }
      }
    } else if (b.type === 'lot') {
      // asphalt laid over the block (draped on the hill), rows of stalls either side of the aisles,
      // painted lines, a light pole or two; the stalls are where the parked cars go (see Hub.parkCurb)
      const lx0 = b.x0 - 1, lx1 = b.x1 + 1, lz0 = b.z0 - 1, lz1 = b.z1 + 1;
      for (let z = lz0 + 1.6; z < lz1; z += 3.2) { const pts = []; for (let x = lx0; x <= lx1 + 0.01; x += 4) { const [wx, wz] = W(Math.min(x, lx1), Math.min(z, lz1 - 1.6)); pts.push({ x: wx, z: wz }); } ribbon(B, 'asphalt', pts, 1.7, 0.08); }
      const line = (ax, az, bx, bz) => { const [x0, z0] = W(ax, az), [x1, z1] = W(bx, bz); ribbon(B, 'lineW', [{ x: x0, z: z0 }, { x: x1, z: z1 }], 0.06, 0.1); };
      for (let z = lz0 + 1.5; z + 18 <= lz1 - 1; z += 18) {
        for (const [r0, yaw] of [[z, 0], [z + 12.5, Math.PI]]) {   // (a row nosing into the aisle, and the row across it)
          for (let x = lx0 + 2; x + 2.8 <= lx1 - 2; x += 2.8) {
            line(x, r0, x, r0 + 5.5);
            const [wx, wz] = W(x + 1.4, r0 + 2.75); curb.push({ x: wx, z: wz, yaw });
          }
        }
      }
      for (let k = 0; k < 2; k++) { const [lx, lz] = W(b.cx + (k ? 14 : -14), b.cz), ly = terrain.heightAt(lx, lz); B.boxW(lx - 0.1, ly, lz - 0.1, lx + 0.1, ly + 7, lz + 0.1, 'steel', {}); B.vboxW(lx - 0.6, ly + 6.9, lz - 0.25, lx + 0.6, ly + 7.1, lz + 0.25, 'dark'); }
    } else if (b.type === 'park') {
      // a park: trees about a lawn, benches, a little bandstand
      for (let k = 0; k < 14; k++) tree(R(b.x0 + 3, b.x1 - 3), R(b.z0 + 3, b.z1 - 3), R(0.9, 1.3));
      for (let k = 0; k < 4; k++) bench(R(b.x0 + 5, b.x1 - 5), R(b.z0 + 5, b.z1 - 5));
      { const [gx, gz] = W(b.cx, b.cz), gy = terrain.heightAt(gx, gz); B.boxW(gx - 3, gy - 0.5, gz - 3, gx + 3, gy + 0.4, gz + 3, 'wood', { deck: true });
        for (const [a, c] of [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]]) B.boxW(gx + a - 0.1, gy + 0.4, gz + c - 0.1, gx + a + 0.1, gy + 3, gz + c + 0.1, 'white', {});
        B.boxW(gx - 3.3, gy + 3, gz - 3.3, gx + 3.3, gy + 3.25, gz + 3.3, 'shingleR', {}); }
    } else if (b.type === 'church') {
      // a white clapboard church, its steeple over the street, and the churchyard's trees
      const side = pick(sides), long = side === 's' || side === 'n';
      const ch = onSide(b, side, long ? b.cx : b.cz, 11, 20, 6, { wall: STY?.church || 'sidingW', gable: STY ? STY.gable : true, roofKey: STY ? STY.roof[0] : 'shingle', floorMat: 'wood' });
      B.frame(ch.x, ch.z, ch.rot); B.box(-1.8, ch.y + 0.2, 6, 1.8, ch.y + 12, 9.6, 'sidingW', {}); B.box(-2, ch.y + 12, 5.8, 2, ch.y + 12.3, 9.8, 'white', {});
      B.addGeo(new THREE.ConeGeometry(2.2, 6, 4), 'shingle', ...(() => { const [sx, sz] = B.tx(0, 7.8); return [sx, ch.y + 15.3, sz]; })(), Math.PI / 4);
      for (let k = 0; k < 8; k++) tree(R(b.x0 + 3, b.x1 - 3), R(b.z0 + 3, b.z1 - 3), R(0.9, 1.25));
    } else if (b.type === 'industrial') {
      // a big tin warehouse (home: yours), its roller door open on the street; sheds; a water tower
      const side = whSide, rot = ROT[side], WW = 30, DD = 22, HH = 7;
      const [lx, lz] = side === 's' ? [b.cx, b.z1 - 3 - DD / 2] : side === 'n' ? [b.cx, b.z0 + 3 + DD / 2] : side === 'e' ? [b.x1 - 3 - DD / 2, b.cz] : [b.x0 + 3 + DD / 2, b.cz];
      const [wx, wz] = W(lx, lz), yw = terrain.heightAt(wx, wz);
      B.frame(wx, wz, rot);
      const t = 0.25, x0 = -WW / 2, x1 = WW / 2, z0 = -DD / 2, z1 = DD / 2, gate = 7, y = yw;
      B.box(x0 - 0.2, y - 1.5, z0 - 0.2, x1 + 0.2, y + 0.06, z1 + 0.2, 'concrete', { deck: true });
      B.box(x0, y, z0, x1, y + HH, z0 + t, 'metal'); B.box(x0, y, z0 + t, x0 + t, y + HH, z1, 'metal'); B.box(x1 - t, y, z0 + t, x1, y + HH, z1, 'metal');
      B.box(x0, y, z1 - t, -gate / 2, y + HH, z1, 'metal'); B.box(gate / 2, y, z1 - t, x1, y + HH, z1, 'metal'); B.box(-gate / 2, y + 4.6, z1 - t, gate / 2, y + HH, z1, 'metal');
      B.box(-gate / 2, y + 4.6, z1 - 0.6, gate / 2, y + 5.1, z1 - t, 'rust');   // the rolled-up door
      B.box(x0, y + HH, z0, x1, y + HH + 0.2, z1, 'metal', { deck: true });
      // inside: a desk, a cot, shelves, lockers
      B.box(x0 + 1, y, z0 + 1, x0 + 3.2, y + 0.78, z0 + 2.1, 'wood', { deck: true });
      B.box(x1 - 3, y, z0 + 1, x1 - 1, y + 0.45, z0 + 3, 'darkwood', { deck: true });
      for (let k = 0; k < 3; k++) B.box(x0 + 6 + k * 3, y, z0 + 0.3, x0 + 8.5 + k * 3, y + 2.2, z0 + 1, 'steel');
      // a working shop: pallet racking down the west wall, a workbench and tool board, drums, tyres,
      // pallets of crates, bay lines on the floor, roof trusses and high-bay lamps (lit day and night)
      for (const rz of [0, 6]) {   // (clear of the stash by the desk)
        for (const [a2, b2] of [[rz - 2.6, rz - 2.45], [rz + 2.45, rz + 2.6]]) for (const xx of [x0 + 0.35, x0 + 1.5]) B.box(xx, y, a2, xx + 0.12, y + 4.2, b2, 'rust');
        for (const sh of [0.15, 1.5, 2.85]) {
          B.box(x0 + 0.35, y + sh, rz - 2.6, x0 + 1.62, y + sh + 0.1, rz + 2.6, 'wood', { deck: true });
          for (let q = 0; q < 3; q++) if (Math.random() < 0.75) { const cz = rz - 2.2 + q * 1.5 + Math.random() * 0.3, hh = 0.5 + Math.random() * 0.6; B.box(x0 + 0.45, y + sh + 0.1, cz, x0 + 1.5, y + sh + 0.1 + hh, cz + 1.1, Math.random() < 0.5 ? 'wood' : 'darkwood', { deck: true }); }
        }
      }
      B.box(1, y, z0 + 0.3, 6, y + 0.9, z0 + 1.2, 'darkwood', { deck: true }); B.vbox(1, y + 1.1, z0 + 0.26, 6, y + 2.4, z0 + 0.3, 'wood');
      B.vbox(1.4, y + 0.9, z0 + 0.4, 1.9, y + 1.2, z0 + 0.8, 'steel'); B.vbox(3, y + 0.9, z0 + 0.5, 3.8, y + 1.05, z0 + 0.9, 'rust');
      for (let q = 0; q < 5; q++) { const dx = 12.6 + (q % 3) * 0.7, dz = 7.6 + Math.floor(q / 3) * 0.75; B.box(dx - 0.3, y, dz - 0.3, dx + 0.3, y + 0.9, dz + 0.3, q % 2 ? 'rust' : 'paint', { deck: true }); }
      for (let q = 0; q < 4; q++) B.box(-8.4, y + q * 0.25, 8.4, -7.6, y + q * 0.25 + 0.24, 9.2, 'dark', { deck: true });
      for (const [px2, pz2] of [[-10, -1], [-10, 2.5]]) { B.box(px2 - 0.6, y, pz2 - 0.5, px2 + 0.6, y + 0.15, pz2 + 0.5, 'wood', { deck: true }); if (Math.random() < 0.8) B.box(px2 - 0.5, y + 0.15, pz2 - 0.4, px2 + 0.5, y + 1.0, pz2 + 0.4, 'darkwood', { deck: true }); }
      for (const [bx2, bz2] of [[4, 2], [9.5, 2], [9.5, -5]]) for (const sx of [-1.35, 1.35]) B.vbox(bx2 + sx - 0.05, y + 0.065, bz2 - 2.9, bx2 + sx + 0.05, y + 0.07, bz2 + 2.9, 'lineY');
      for (let tx2 = x0 + 3; tx2 < x1 - 1; tx2 += 5) { B.vbox(tx2 - 0.1, y + HH - 0.45, z0, tx2 + 0.1, y + HH - 0.1, z1, 'rust'); }
      if (B.lights) for (const [lx2, lz2] of [[-8, -4], [0, -4], [8, -4], [-8, 5], [0, 5], [8, 5]]) {
        B.vbox(lx2 - 0.35, y + HH - 1.2, lz2 - 0.35, lx2 + 0.35, y + HH - 0.95, lz2 + 0.35, 'steel'); B.vbox(lx2 - 0.03, y + HH - 0.95, lz2 - 0.03, lx2 + 0.03, y + HH - 0.1, lz2 + 0.03, 'steel');
        const [qx, qz] = B.tx(lx2, lz2); B.lights.push({ x: qx, y: y + HH - 1.35, z: qz, c: 0xf2f4ff, r: 12, k: 0.42, always: true, inside: true });   // (k: dimmer, six of them under a low roof)
      }
      const desk = B.tx(x0 + 2.1, z0 + 3.0), stash = B.tx(x0 + 1.5, z0 + 5.5), carAt = B.tx(4, 2), ins = B.tx(-4, 4), out = B.tx(0, z1 + 4);
      places.warehouse = { x: wx, z: wz, rot, hw: (rot % 2 ? DD : WW) / 2, hd: (rot % 2 ? WW : DD) / 2, contact: { x: desk[0], z: desk[1], y: y + 0.06 }, stash: { x: stash[0], z: stash[1], y: y + 0.06 }, car: { x: carAt[0], z: carAt[1], y: y + 0.06, yaw: rot * Math.PI / 2 }, bays: [[4, 2], [9.5, 2], [9.5, -5]].map(([a, b]) => { const [bx, bz] = B.tx(a, b); return { x: bx, z: bz, y: y + 0.06, yaw: rot * Math.PI / 2 }; }), in: { x: ins[0], z: ins[1], y: y + 0.06 }, out: { x: out[0], z: out[1], y: terrain.heightAt(out[0], out[1]) }, name: hub ? 'YOUR WAREHOUSE' : 'WAREHOUSE' };
      const sm = signMesh(hub ? 'STORAGE' : 'FEED & SEED', 6, 1.1, '#5a2a1a', '#f0e8d0'); const sp = B.tx(0, z1 + 0.16); sm.position.set(sp[0], y + 5.8, sp[1]); sm.rotation.y = rot * Math.PI / 2; group.add(sm);
      // a water tower on the lot beside it
      { const along = side === 'e' || side === 'w', room = (along ? b.z1 - b.z0 : b.x1 - b.x0) / 2 - 6, off = Math.max(17, Math.min(22, room)) * (rng() < 0.5 ? 1 : -1), [tx, tz] = W(b.cx + (along ? 0 : off), b.cz + (along ? off : 0)), th = 22, ty = terrain.heightAt(tx, tz);
        for (const [a, c] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) { B.ghostW(tx + a - 0.15, ty, tz + c - 0.15, tx + a + 0.15, ty + th, tz + c + 0.15); B.addGeo(new THREE.CylinderGeometry(0.16, 0.2, th + 1, 6), 'steel', tx + a, ty + th / 2 - 0.5, tz + c); }
        B.addGeo(new THREE.CylinderGeometry(5, 5, 6, 20), 'white', tx, ty + th + 3, tz); B.addGeo(new THREE.ConeGeometry(5.2, 2, 20), 'white', tx, ty + th + 7, tz);
        B.ghostW(tx - 5, ty + th, tz - 5, tx + 5, ty + th + 7, tz + 5);
        const tm = signMesh('SPRINGDALE', 7, 1.4, '#e8e8e8', '#1a3a6a'); tm.position.set(tx, ty + th + 3.2, tz + 5.05); group.add(tm); }
      B.frame(wx, wz, rot);
      for (let k = 0; k < 2; k++) { const [cx2, cz2] = B.tx(x1 - 2.6, z0 + 6 + k * 4 + R(0, 1)); crates(cx2, cz2, y); }   // (inside, along the wall: not out in the street)
    } else {
      // houses: each side a row of lots facing its street, a drive, a tree or two in the yard; out at
      // the edge of town the lots thin out into trees
      const rough = b.type === 'gang', outer = b.ring === maxRing && !rough;
      for (const side of sides) {
        const long = side === 's' || side === 'n';
        const a0 = (long ? b.x0 : b.z0) + (long ? 3 : 20), a1 = (long ? b.x1 : b.z1) - (long ? 3 : 20), lot = long ? R(15, 19) : R(13, 16);
        for (let a = a0; a + lot <= a1 + 0.1; a += lot) {
          if (rng() < (rough ? 0.12 : outer ? 0.35 : 0.08)) { if (rng() < 0.6) { const [lx, lz] = side === 's' ? [a + lot / 2, b.z1 - 8] : side === 'n' ? [a + lot / 2, b.z0 + 8] : side === 'e' ? [b.x1 - 8, a + lot / 2] : [b.x0 + 8, a + lot / 2]; tree(lx + R(-3, 3), lz + R(-3, 3), R(0.9, 1.3)); } continue; }   // an empty lot
          const w = R(8, Math.min(11, lot - 4)), d = R(7, 9);
          const bld = onSide(b, side, a + lot / 2, w, d, R(5, 7), { floors: rng() < 0.3 ? 2 : 1, wall: rough ? pick(['sidingG', 'brickD', 'wood']) : (STY ? pick(STY.house) : pick(['sidingW', 'sidingW', 'sidingY', 'sidingB', 'sidingG', 'brick'])), gable: STY ? STY.gable : true, roofKey: STY ? pick(STY.roof) : rough ? 'shingle' : pick(['shingle', 'shingle', 'shingleR']) });
          if (rough) { (places.gangHouses || (places.gangHouses = [])).push(bld); }
          // the drive and a car on it now and then; a tree in the yard
          B.frame(bld.x, bld.z, bld.rot);
          const dside = bld.w / 2 + 1.6;
          if (a + lot / 2 + dside + 1.5 < a1 + lot) {
            const [d0x, d0z, d1x, d1z] = B.world(dside - 1.4, bld.d / 2 - 1, dside + 1.4, bld.d / 2 + 7.5);
            drape(B, 'walk', d0x, d0z, d1x, d1z, 0.05);
            if (rng() < (rough ? 0.35 : 0.15)) { B.frame(bld.x, bld.z, bld.rot); const c = B.tx(dside, bld.d / 2 + 3.4); parkCar(c[0], c[1], bld.rot * Math.PI / 2 + (rng() < 0.5 ? 0 : Math.PI)); }
          }
          B.frame(bld.x, bld.z, bld.rot);
          if (rng() < 0.7) { const t = B.tx(-bld.w / 2 - 1, bld.d / 2 + 4); palm(t[0], t[1], terrain.heightAt(t[0], t[1]) - 0.05, R(0.8, 1.15)); }
          if (rng() < 0.4) { const t = B.tx(R(-bld.w / 2, bld.w / 2), -bld.d / 2 - R(3, 5)); palm(t[0], t[1], terrain.heightAt(t[0], t[1]) - 0.05, R(0.9, 1.3)); }   // (out back)
          if (rough && rng() < 0.4) { const c = B.tx(R(-3, 3), bld.d / 2 + 4); crates(c[0], c[1], terrain.heightAt(c[0], c[1])); }
        }
      }
      if (rough) places.gang = { x: px + b.cx, z: pz + b.cz, r: Math.max(b.x1 - b.x0, b.z1 - b.z0) / 2 + 4, name: 'EAST SIDE' };
    }
  }
  // houses out along the lanes, set back in big yards facing the road, with woods between
  { const spots = [];
    for (const pts of lanes) for (let k = 6; k < pts.length - 2; k += 6 + Math.floor(rng() * 5)) {
      const a = pts[k - 1], c = pts[k + 1], dx = c.x - a.x, dz = c.z - a.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      const sd = rng() < 0.5 ? 1 : -1, off = R(13, 17), hx = pts[k].x + nx * sd * off, hz = pts[k].z + nz * sd * off;
      if (rng() < 0.25) { palm(hx, hz, terrain.heightAt(hx, hz) - 0.05, R(0.9, 1.3)); continue; }
      if (inBlock(hx - px, hz - pz, 8) || spots.some(q => Math.hypot(q.x - hx, q.z - hz) < 18) || lanes.some(l => l.some(q => Math.hypot(q.x - hx, q.z - hz) < 10))) continue;
      const fx = -nx * sd, fz = -nz * sd, rot = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 1 : 3) : (fz > 0 ? 0 : 2);
      const w = R(8, 11), d = R(7, 9);
      const bld = build(hx, hz, rot, w, d, { floors: rng() < 0.25 ? 2 : 1, wall: STY ? pick(STY.house) : pick(['sidingW', 'sidingY', 'sidingB', 'sidingG', 'wood', 'brick']), gable: STY ? STY.gable : true, roofKey: STY ? pick(STY.roof) : pick(['shingle', 'shingleR']) });
      spots.push({ x: hx, z: hz });
      ribbon(B, 'walk', [{ x: bld.out.x, z: bld.out.z }, { x: pts[k].x + nx * sd * 3, z: pts[k].z + nz * sd * 3 }], 1.4, 0.06);
      if (rng() < 0.3) { B.frame(bld.x, bld.z, bld.rot); const cpos = B.tx(w / 2 + 2.5, d / 2 + 2); parkCar(cpos[0], cpos[1], bld.rot * Math.PI / 2); }
      for (let t = 0; t < 3; t++) { const tx = hx + R(-14, 14), tz = hz + R(-14, 14); if (Math.hypot(tx - hx, tz - hz) > 8 && !lanes.some(l => l.some(q => Math.hypot(q.x - tx, q.z - tz) < 5))) palm(tx, tz, terrain.heightAt(tx, tz) - 0.05, R(0.9, 1.3)); }
    }
  }
  B.frame(0, 0, 0);
  // ---- the gas station on the way out of town (home town only): a forecourt levelled into the hill,
  // a canopy over two islands of pumps, the kiosk behind. The pumps work: $500 fills a tank (see Hub)
  if (hub) {
    const FW = 13, FD = 11;
    // (the flattest stretch beside the highway, either side of it: the forecourt is levelled to the
    // middle of its ground, and stepped gently down or up to the road in front)
    let gx = east.x + 34, gz = east.z - AS - 14, rot = 0, bestV = Infinity;
    for (let ox = 24; ox <= 130; ox += 6) for (const sd of [-1, 1]) {
      const cx = east.x + ox, cz = east.z + sd * (AS + 4 + FD + 3);
      const hs = []; for (let a = -1; a <= 1; a += 0.5) for (let c = -1; c <= 1; c += 0.5) hs.push(terrain.heightAt(cx + a * FW, cz + c * (FD + 3)));
      const ry = terrain.heightAt(cx, east.z), v = Math.max(...hs) - Math.min(...hs) + Math.abs(hs.reduce((u, w) => u + w, 0) / hs.length - ry) * 1.5;
      if (v < bestV) { bestV = v; gx = cx; gz = cz; rot = sd < 0 ? 0 : 2; }
    }
    const hs = []; for (let a = -1; a <= 1; a += 0.5) for (let c = -1; c <= 1; c += 0.5) hs.push(terrain.heightAt(gx + a * FW, gz + c * FD));
    const gy = hs.reduce((u, w) => u + w, 0) / hs.length + 0.06, lo = Math.min(...hs);
    B.frame(gx, gz, rot);
    B.box(-FW, lo - 1.5, -FD, FW, gy, FD + 3, 'concrete', { deck: true });
    // (the apron down to the road: shallow steps a car rolls over, as many as the drop needs)
    { const [ax, az] = B.tx(0, FD + 3), ry = terrain.heightAt(ax, az), dy = gy - ry, n = Math.min(14, Math.ceil(Math.abs(dy) / 0.07));
      if (dy > 0.08) for (let k = 0; k < n; k++) B.box(-7, ry - 1.5, FD + 3 + k * 0.55, 7, gy - (k + 1) * dy / (n + 1), FD + 3 + (k + 1) * 0.55, 'concrete', { deck: true }); }
    for (const [a, b] of [[-7, -1.5], [7, -1.5], [-7, 5.5], [7, 5.5]]) B.box(a - 0.2, gy, b - 0.2, a + 0.2, gy + 4.6, b + 0.2, 'concrete');
    B.box(-9, gy + 4.6, -3, 9, gy + 5.2, 8, 'paint', { deck: true }, 0);
    const pumps = [];
    for (const a of [-3.5, 3.5]) {
      B.box(a - 1.7, gy, 1.5, a + 1.7, gy + 0.18, 2.5, 'concrete', { deck: true });
      for (const b of [-1, 1]) { B.box(a + b - 0.3, gy + 0.18, 1.75, a + b + 0.3, gy + 1.55, 2.25, 'paint'); const [x, z] = B.tx(a + b, 2); pumps.push({ x, z, y: gy }); }
    }
    const [kx, kz] = B.tx(0, -7.5); const kiosk = house(B, kx, kz, rot, 12, 6, gy, { wall: 'brick', floorMat: 'concrete', trim: 'white' }); posts.push(...kiosk.posts);
    sign({ x: kx, z: kz, rot, w: 12, d: 6, y: gy }, 'GAS · $500 A TANK', '#8a1a14', '#f8f0e0');
    B.frame(gx, gz, rot);
    { const [sx, sz] = B.tx(11, 10); B.boxW(sx - 0.15, gy, sz - 0.15, sx + 0.15, gy + 7, sz + 0.15, 'metal'); const m = signMesh('GAS', 2.6, 1.4, '#8a1a14', '#f8f0e0'); m.position.set(sx, gy + 7.4, sz); m.rotation.y = rot * Math.PI / 2; group.add(m); }
    for (const [a, b] of [[-9, -2], [9, -2], [-9, 7.5], [9, 7.5]]) { const [x, z] = B.tx(a, b); B.lights?.push({ x, y: gy + 4.5, z, c: 0xfff0d8, r: 14 }); }
    markRoad(gx - FW - 2, gz - FD - 8, gx + FW + 2, gz + FD + 8);
    places.gas = { x: gx, z: gz, y: gy, pumps, name: 'GAS STATION' };
    B.frame(0, 0, 0);
  }
  // the special shops among the storefronts: the gun store, the general store, the police station, a bar
  const free = shops.slice().sort(() => rng() - 0.5);
  const take = (name, text, bg, fg, awn) => { const s = free.pop(); if (!s) return; places[name] = { x: s.x, z: s.z, out: s.out, in: s.in, name: text }; sign(s, text, bg, fg); if (awn) awning(s, awn); };
  take('gunshop', 'GUNS & AMMO', '#2a2a2a', '#d8a020', 'clothR');
  take('store', 'GENERAL STORE', '#1e3a2a', '#f0e8d0', 'clothB');
  take('police', 'POLICE', '#14243a', '#e8e8f0');
  take('bar', 'TAVERN', '#3a1a10', '#e8c080', 'clothK');
  for (const s of free) { if (rng() < 0.5) awning(s, pick(['clothR', 'clothB', 'clothC'])); if (rng() < 0.6) sign(s, pick(STY ? STY.signs : ['DINER', 'BARBER', 'HARDWARE', 'PHARMACY', 'BOOKS', 'ANTIQUES', 'INSURANCE', 'PAWN', 'BAKERY', 'LAUNDRY']), pick(['#3a2a1a', '#1a2a3a', '#2a3a1a', '#3a1a1a']), '#f0e8d0'); }
  if (places.gangHouses?.length) { const h = pick(places.gangHouses); places.dealer = { x: h.x, z: h.z, out: h.out, in: h.in, name: 'TRAP HOUSE' }; delete places.gangHouses; }
  B.frame(0, 0, 0);
  // traffic lights at the crossings (three streets or more): a pole on the far right-hand corner of
  // each street coming in, its head facing the traffic on it; the lamps lit by the game, on a cycle
  // (see Hub: the east-west streets and the north-south ones take turns)
  const crossings = [], tlights = [];
  for (const o of nodes.values()) {
    if (o.adj.length < 3) continue;
    crossings.push(o);
    for (const q of o.adj) {
      const L = Math.hypot(q.x - o.x, q.z - o.z) || 1, ux = (q.x - o.x) / L, uz = (q.z - o.z) / L, rx = uz, rz = -ux;   // (the right-hand side for the cars coming in, toward -u)
      const hA = Math.abs(ux) > Math.abs(uz) ? o.hx : o.hz, hS = Math.abs(ux) > Math.abs(uz) ? o.hz : o.hx;   // (the street across, and this one's own half-width)
      const x = o.x - ux * (hA + 1.1) + rx * (hS + 0.9), z = o.z - uz * (hA + 1.1) + rz * (hS + 0.9), y = terrain.heightAt(x, z) + 0.13;   // (across the crossing, on the far right corner, American style: in plain sight as you come up to it)
      const ax = Math.abs(ux) > Math.abs(uz) ? 'A' : 'B';
      // (drawn, knocked down and put back up by the game: see lamps.js. Here, where it stands)
      const box = B.ghostW(x - 0.08, y, z - 0.08, x + 0.08, y + 4.3, z + 0.08, { mat: 'steel', resist: 900 });
      tlights.push({ x, y, z, ux, uz, ax, box }); box.tl = tlights[tlights.length - 1];
    }
  }
  // the start (home): inside the warehouse beside your car
  const start = hub && places.warehouse ? places.warehouse.in : null;
  const half = Math.max(-xs[0], xs[xs.length - 1], -zs[0], zs[zs.length - 1]) + AV;
  // (the streets as lines, for the map and the GPS: every block's edge, the highway out, the lanes)
  const streets = segs.map(([a, b]) => [{ x: a.x, z: a.z }, { x: b.x, z: b.z }]);
  streets.push([{ x: east.x, z: east.z }, { x: east.x + exitLen, z: east.z }]);
  for (const l of lanes) streets.push(l.map(q => ({ x: q.x, z: q.z })));
  return { crossings, tlights, walks, x: px, z: pz, y, lamps, posts, curb, nodes: [...nodes.values()], exit, exitLen, lanes, streets, cx: px, cz: pz, half, places, nav, parked, start, blocks: blocks.map(b => ({ x0: px + b.x0, z0: pz + b.z0, x1: px + b.x1, z1: pz + b.z1, type: b.type })) };
}

function airport(C) {
  const { B, house, p, rng, group } = C;
  const px = p.x, pz = p.z, y = p.y, along = rng() < 0.5;
  B.frame(px, pz, along ? 0 : 1);
  const top = (key, x0, z0, x1, z1, yy) => { const [a, b, c, d] = B.world(x0, z0, x1, z1); B.vboxW(a, yy, b, c, yy + 0.01, d, key, 61); };
  top('asphalt', -150, -16, 150, 16, y + 0.03);
  for (let a = -140; a < 140; a += 12) top('lineW', a, -0.25, a + 6, 0.25, y + 0.045);
  for (const e of [-1, 1]) for (let k = -5; k <= 5; k++) top('lineW', e * 146 - 2, k * 2.6 - 0.5, e * 146 + 2, k * 2.6 + 0.5, y + 0.045);
  top('asphalt', -60, 16, 60, 70, y + 0.025);   // the apron
  top('asphalt', -6, 70, 6, 120, y + 0.024);    // the lane out to the road
  // the hangar: open on the apron side
  { const H = 10, x0 = 20, x1 = 58, z0 = 74, z1 = 108, t = 0.3;
    B.box(x0, y, z1 - t, x1, y + H, z1, 'metal'); B.box(x0, y, z0, x0 + t, y + H, z1, 'metal'); B.box(x1 - t, y, z0, x1, y + H, z1, 'metal');
    B.box(x0, y + H, z0, x1, y + H + 0.3, z1, 'metal', { deck: true }); B.box(x0, y + 7.5, z0, x1, y + H, z0 + t, 'metal'); }
  // the tower and the terminal
  { const [tx, tz] = B.tx(-40, 80); B.boxW(tx - 2, y, tz - 2, tx + 2, y + 14, tz + 2, 'concrete'); B.boxW(tx - 2.6, y + 14, tz - 2.6, tx + 2.6, y + 14.3, tz + 2.6, 'concrete', { deck: true }); B.vboxW(tx - 2.5, y + 14.3, tz - 2.5, tx + 2.5, y + 16.4, tz + 2.5, 'glass'); B.boxW(tx - 2.8, y + 16.4, tz - 2.8, tx + 2.8, y + 16.7, tz + 2.8, 'concrete', { deck: true }); }
  const [hx, hz] = B.tx(-18, 86); const term = house(B, hx, hz, along ? 2 : 3, 14, 9, y + 0.01, { wall: 'concrete', floorMat: 'tile' });
  void term;
  B.frame(px, pz, along ? 0 : 1);
  const turn = (along ? 0 : 1) * Math.PI / 2;
  // the jet and the helicopter on the apron
  const jetAt = B.tx(-22, 42), heliAt = B.tx(26, 44);
  const jet = makeJet(); jet.position.set(jetAt[0], y, jetAt[1]); jet.rotation.y = turn + Math.PI / 2; group.add(jet);
  B.ghostW(jetAt[0] - 2, y, jetAt[1] - 2, jetAt[0] + 2, y + 3.2, jetAt[1] + 2);
  const heli = makeTransportHeli(); heli.position.set(heliAt[0], y, heliAt[1]); heli.rotation.y = turn; group.add(heli);
  B.ghostW(heliAt[0] - 1.3, y, heliAt[1] - 1.3, heliAt[0] + 1.3, y + 2.6, heliAt[1] + 1.3);
  const jb = B.tx(-22, 48.5), hb = B.tx(26, 48.5);
  const sm = signMesh('SPRINGDALE MUNICIPAL', 9, 1.2, '#e8e8e8', '#1a3a6a'); const sp = B.tx(-18, 81.4); sm.position.set(sp[0], y + 3.6, sp[1]); sm.rotation.y = turn + (along ? Math.PI : -Math.PI / 2); group.add(sm);
  B.frame(0, 0, 0);
  return { x: px, z: pz, y, jet: { x: jetAt[0], z: jetAt[1], board: { x: jb[0], z: jb[1], y } }, heli: { x: heliAt[0], z: heliAt[1], board: { x: hb[0], z: hb[1], y } }, name: 'AIRFIELD' };
}

// a small private jet (nose along +z), standing on its gear
export function makeJet() {
  const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.3, ...o });
  const white = M(0xeeeeec), stripe = M(0x1a3a6a), dark = M(0x1a1c20, { roughness: 0.2 }), grey = M(0x8a8d90);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(1.0, 1.0, 10, 18), white, 0, 1.9, 0, Math.PI / 2);
  add(new THREE.SphereGeometry(1.0, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), white, 0, 1.9, 5, Math.PI / 2, 0, 0, 1, 2.2, 1);
  add(new THREE.ConeGeometry(1.0, 3.5, 18), white, 0, 2.05, -6.7, -Math.PI / 2, 0, 0, 1, 1, 0.75);
  add(new THREE.BoxGeometry(2.02, 0.18, 9), stripe, 0, 1.55, 0);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), dark, s * 0.98, 2.15, 3 - i * 1.0, 0, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(1.4, 0.3, 0.6), dark, 0, 2.55, 6.3, -0.5);   // the windscreen
  add(new THREE.BoxGeometry(12, 0.16, 2.2), white, 0, 1.2, -0.6, 0, 0, 0);   // the wings
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.8, 0.8), white, s * 6, 1.55, -1.0);   // winglets
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.42, 0.38, 2.4, 14), grey, s * 1.45, 2.5, -3.6, Math.PI / 2); add(new THREE.BoxGeometry(0.6, 0.2, 0.8), grey, s * 1.1, 2.4, -3.6); }
  add(new THREE.BoxGeometry(0.16, 2.6, 2.2), white, 0, 3.6, -6.0, -0.35);   // fin
  add(new THREE.BoxGeometry(4.2, 0.14, 1.3), white, 0, 4.8, -6.9);   // T-tail
  for (const [x, z] of [[0, 4], [-1.6, -1], [1.6, -1]]) { add(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), grey, x, 0.85, z); add(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), dark, x, 0.28, z, 0, 0, Math.PI / 2); }
  // the airstair, down by the door
  add(new THREE.BoxGeometry(0.9, 0.08, 2.2), grey, -1.5, 1.0, 3.8, 0.7, 0, 0);
  return g;
}
// a twin-engined transport helicopter (nose along +z), on its skids
export function makeTransportHeli() {
  const g = new THREE.Group(), M = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.25, ...o });
  const body = M(0x2a2e34), dark = M(0x101214, { roughness: 0.2 }), grey = M(0x6a6d70), blade = M(0x1a1a1a);
  const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o; };
  add(new THREE.SphereGeometry(1.3, 18, 12), body, 0, 1.6, 0.6, 0, 0, 0, 1, 0.95, 2.1);
  add(new THREE.SphereGeometry(1.0, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), dark, 0, 1.75, 2.4, Math.PI / 2.4, 0, 0, 1, 1, 0.9);
  add(new THREE.CylinderGeometry(0.22, 0.4, 5.5, 10), body, 0, 2.0, -3.6, Math.PI / 2 + 0.08);
  add(new THREE.BoxGeometry(0.12, 1.4, 0.8), body, 0, 2.6, -6.1, -0.3);
  add(new THREE.BoxGeometry(1.8, 0.08, 0.5), body, 0, 2.1, -5.6);
  add(new THREE.BoxGeometry(1.2, 0.5, 1.6), grey, 0, 2.9, 0.2);
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), grey, 0, 3.35, 0.2);
  const rotor = new THREE.Group(); rotor.position.set(0, 3.6, 0.2); g.add(rotor); g.userData.rotor = rotor;
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 5.6), blade); b.position.z = 0; b.rotation.y = i * Math.PI / 4 * 2; b.translateZ(2.8); b.castShadow = true; rotor.add(b); }
  const tr = new THREE.Group(); tr.position.set(0.2, 2.6, -6.2); g.add(tr); g.userData.tail = tr;
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.4, 0.15), blade); b.rotation.x = i * Math.PI / 2; tr.add(b); }
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.06, 0.06, 4, 8), grey, s * 1.1, 0.06, 0.6, Math.PI / 2); for (const z of [-0.4, 1.6]) add(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 6), grey, s * 0.95, 0.45, z, 0, 0, s * 0.3); }
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 0.9, 1.2), dark, s * 1.28, 1.8, 0.9);   // side windows
  return g;
}
