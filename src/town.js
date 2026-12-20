// A small midwestern town on a street grid, and (for home) an airfield out past it. The town: a
// courthouse square in the middle, brick storefronts round it, then blocks of clapboard houses with
// pitched roofs, yards and driveways; a water tower; on the edge an industrial block (home: your
// warehouse) and a run-down block the gangs hold. Streets are asphalt with a yellow line, sidewalks,
// street lamps. Returns where things are: the street grid (for traffic), the sidewalks (for people
// walking), the places that matter, and where you start.
import * as THREE from 'three';
import { buildCar, CAR_PAINT } from './vehicles.js';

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
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x2a2a2a })).concat([new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), new THREE.MeshStandardMaterial({ color: 0x2a2a2a })]));
  m.castShadow = true;
  return m;
}

export function buildTown(kind, C) { return kind === 'airport' ? airport(C) : town(C); }

function town(C) {
  const { B, house, palm, crates, p, rng, R, hub, group, theme } = C;
  const px = p.x, pz = p.z, y = p.y, n = Math.max(1, Math.min(hub ? 3 : 2, Math.floor(p.r / BLK - 0.5)));
  const pick = (a) => a[Math.floor(rng() * a.length)];
  // street centre lines (local): the middle block is centred on the town
  const lines = []; for (let i = 0; i <= 2 * n + 1; i++) lines.push((i - n - 0.5) * BLK);
  const L0 = lines[0], L1 = lines[lines.length - 1];
  const W = (lx, lz) => [px + lx, pz + lz];
  const top = (key, x0, z0, x1, z1, yy, h = 0.01) => { const [a, b] = W(x0, z0), [c, d] = W(x1, z1); B.vboxW(a, yy, b, c, yy + h, d, key, 61); };
  // the ground: lawn over the whole grid, the streets on it, a line down each
  top('lawn', L0 - 30, L0 - 30, L1 + 30, L1 + 30, y + 0.005);
  for (const s of lines) {
    top('asphalt', s - AS, L0 - AS, s + AS, L1 + AS, y + 0.02);
    top('asphalt', L0 - AS, s - AS, L1 + AS, s + AS, y + 0.021);
    for (let a = L0 + AS + 2; a < L1 - AS - 2; a += 6) {
      if (lines.some(q => Math.abs(q - a) < AS + 1.5 || Math.abs(q - a - 3) < AS + 1.5)) continue;
      top('lineY', s - 0.08, a, s + 0.08, a + 3, y + 0.035); top('lineY', a, s - 0.08, a + 3, s + 0.08, y + 0.035);
    }
  }
  // sidewalks: a curb-high ring round every block; street lamps on the corners
  const blocks = [];
  for (let i = 0; i < lines.length - 1; i++) for (let j = 0; j < lines.length - 1; j++) {
    const x0 = lines[i] + AS, x1 = lines[i + 1] - AS, z0 = lines[j] + AS, z1 = lines[j + 1] - AS;
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + SW], [x0, z1 - SW, x1, z1], [x0, z0 + SW, x0 + SW, z1 - SW], [x1 - SW, z0 + SW, x1, z1 - SW]]) { const [wa, wb] = W(a, b), [wc, wd] = W(c, d); B.boxW(wa, y - 0.2, wb, wc, y + 0.14, wd, 'walk', { deck: true }); }
    for (const [cx, cz] of [[x0 + 0.6, z0 + 0.6], [x1 - 0.6, z1 - 0.6]]) {
      const [lx, lz] = W(cx, cz); B.boxW(lx - 0.08, y + 0.14, lz - 0.08, lx + 0.08, y + 6.5, lz + 0.08, 'steel', {}, 1);
      B.addGeo(new THREE.BoxGeometry(0.5, 0.18, 0.3), 'white', lx, y + 6.5, lz);
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ring = Math.max(Math.abs(i - n), Math.abs(j - n));
    blocks.push({ i, j, x0: x0 + SW, x1: x1 - SW, z0: z0 + SW, z1: z1 - SW, cx, cz, ring, d: Math.hypot(cx, cz) });
  }
  // what each block is: the square in the middle, downtown round it, houses beyond; home also has
  // its industrial block (your warehouse) and the gangs' block, both out on the edge
  const centre = blocks.find(b => b.ring === 0);
  for (const b of blocks) b.type = b === centre ? 'square' : b.ring === 1 ? 'downtown' : 'houses';
  const edge = blocks.filter(b => b.ring === n).sort(() => rng() - 0.5);
  const ind = edge[0]; ind.type = 'industrial';
  const gang = edge.find(b => Math.abs(b.cx + ind.cx) + Math.abs(b.cz + ind.cz) < BLK * 1.5) || edge[1]; gang.type = 'gang';
  const places = {}, posts = [];
  const shops = [];
  const nav = [];   // sidewalk waypoints
  const parked = [];
  // a parked car (a shell: not driveable), on the street or a drive
  const parkCar = (x, z, yaw, style) => {
    const built = buildCar(pick(CAR_PAINT), style || (rng() < 0.7 ? 'sedan' : 'suv'));
    const m = built.root; m.position.set(x, y + 0.42, z); m.rotation.y = yaw; group.add(m);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const along = Math.abs(Math.sin(yaw)) > 0.7, hx = along ? 2.2 : 0.88, hz = along ? 0.88 : 2.2;
    B.ghostW(x - hx, y, z - hz, x + hx, y + 1.5, z + hz, { mat: 'paint', resist: 150 });
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 })); w.rotation.z = Math.PI / 2; const lx = s * 0.74, lz = f * 1.32; w.position.set(x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, y + 0.33, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz); w.rotation.y = yaw; group.add(w); }
    parked.push({ x, z });
  };
  // a building along one side of a block: side 's' faces +z, 'n' -z, 'e' +x, 'w' -x
  const ROT = { s: 0, e: 1, n: 2, w: 3 };
  const onSide = (b, side, along, w, d, setback, o) => {
    const rot = ROT[side];
    const [lx, lz] = side === 's' ? [along, b.z1 - setback - d / 2] : side === 'n' ? [along, b.z0 + setback + d / 2] : side === 'e' ? [b.x1 - setback - d / 2, along] : [b.x0 + setback + d / 2, along];
    const [wx, wz] = W(lx, lz);
    const res = house(B, wx, wz, rot, w, d, y + 0.01, o); posts.push(...res.posts);
    const door = res.doors?.find(q => q[0] === 's');
    const c = door ? door[1] : 0;
    const out = B.tx(c, d / 2 + 2.2), ins = B.tx(c, d / 2 - 2.2);
    return { ...res, x: wx, z: wz, rot, w, d, out: { x: out[0], z: out[1], y }, in: { x: ins[0], z: ins[1], y: y + 0.01 }, side };
  };
  const sign = (bld, text, bg, fg) => {
    const m = signMesh(text, Math.min(bld.w - 1, 6), 0.9, bg, fg);
    const [sx, sz] = (() => { B.frame(bld.x, bld.z, bld.rot); return B.tx(0, bld.d / 2 + 0.12); })();
    m.position.set(sx, y + 3.4, sz); m.rotation.y = bld.rot * Math.PI / 2; group.add(m);
  };
  const awning = (bld, col) => {
    B.frame(bld.x, bld.z, bld.rot);
    B.vbox(-bld.w / 2 + 0.3, y + 2.7, bld.d / 2, bld.w / 2 - 0.3, y + 2.78, bld.d / 2 + 1.4, col, 0);
  };
  for (const b of blocks) {
    const sides = ['s', 'n', 'e', 'w'];
    // sidewalk corners for walkers
    for (const [a, c] of [[b.x0 - 1.1, b.z0 - 1.1], [b.x1 + 1.1, b.z0 - 1.1], [b.x0 - 1.1, b.z1 + 1.1], [b.x1 + 1.1, b.z1 + 1.1]]) { const [x, z] = W(a, c); nav.push({ x, z, y: y + 0.14 }); }
    if (b.type === 'square') {
      // the courthouse (city hall) in its square, a flagpole, trees, benches
      const [hx, hz] = W(b.cx, b.cz + 4);
      const res = house(B, hx, hz, 0, 22, 14, y + 0.01, { floors: 2, wall: 'brickD', floorMat: 'concrete', trim: 'white' });
      const out = B.tx(0, 7 + 2.5), ins = B.tx(0, 7 - 2.2);
      places.cityhall = { x: hx, z: hz, out: { x: out[0], z: out[1], y }, in: { x: ins[0], z: ins[1], y: y + 0.01 }, name: 'CITY HALL' };
      sign({ x: hx, z: hz, rot: 0, w: 10, d: 14 }, 'CITY HALL', '#e8e4d8', '#2a2a2a');
      { const [fx, fz] = W(b.cx, b.cz + 18); B.boxW(fx - 0.06, y, fz - 0.06, fx + 0.06, y + 10, fz + 0.06, 'steel', {}, 1); B.vboxW(fx + 0.06, y + 8.6, fz - 0.02, fx + 1.9, y + 9.8, fz + 0.02, 'clothB', 0); }
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, [tx, tz] = W(b.cx + Math.cos(a) * 24, b.cz + Math.sin(a) * 24); palm(tx, tz, y, R(0.9, 1.2)); }
      for (const [a, c] of [[-8, 16], [8, 16]]) { const [bx, bz] = W(b.cx + a, b.cz + c); B.boxW(bx - 1, y, bz - 0.25, bx + 1, y + 0.45, bz + 0.25, 'wood', { deck: true }); }
    } else if (b.type === 'downtown') {
      // brick storefronts shoulder to shoulder along the streets (the corners left for the side streets)
      for (const side of sides) {
        const long = side === 's' || side === 'n';
        const a0 = (long ? b.x0 : b.z0) + (long ? 2 : 16), a1 = (long ? b.x1 : b.z1) - (long ? 2 : 16);
        let a = a0;
        while (a < a1 - 7) {
          const w = Math.min(a1 - a, R(9, 14)); if (w < 7) break;
          const bld = onSide(b, side, a + w / 2, w - 0.2, 13, 0.4, { floors: rng() < 0.6 ? 2 : 1, wall: pick(['brick', 'brick', 'brickD', 'sidingY']), floorMat: 'concrete', trim: 'darkwood' });
          shops.push(bld);
          a += w;
        }
      }
    } else if (b.type === 'industrial') {
      // a big tin warehouse (home: yours), its roller door open on the street; sheds; a water tower
      const side = Math.abs(b.cx) > Math.abs(b.cz) ? (b.cx > 0 ? 'w' : 'e') : (b.cz > 0 ? 'n' : 's');
      const rot = ROT[side], WW = 30, DD = 22, HH = 7;
      const [lx, lz] = side === 's' ? [b.cx, b.z1 - 3 - DD / 2] : side === 'n' ? [b.cx, b.z0 + 3 + DD / 2] : side === 'e' ? [b.x1 - 3 - DD / 2, b.cz] : [b.x0 + 3 + DD / 2, b.cz];
      const [wx, wz] = W(lx, lz);
      B.frame(wx, wz, rot);
      const t = 0.25, x0 = -WW / 2, x1 = WW / 2, z0 = -DD / 2, z1 = DD / 2, gate = 7;
      B.box(x0 - 0.2, y - 1, z0 - 0.2, x1 + 0.2, y + 0.06, z1 + 0.2, 'concrete', { deck: true });
      B.box(x0, y, z0, x1, y + HH, z0 + t, 'metal'); B.box(x0, y, z0 + t, x0 + t, y + HH, z1, 'metal'); B.box(x1 - t, y, z0 + t, x1, y + HH, z1, 'metal');
      B.box(x0, y, z1 - t, -gate / 2, y + HH, z1, 'metal'); B.box(gate / 2, y, z1 - t, x1, y + HH, z1, 'metal'); B.box(-gate / 2, y + 4.6, z1 - t, gate / 2, y + HH, z1, 'metal');
      B.box(-gate / 2, y + 4.6, z1 - 0.6, gate / 2, y + 5.1, z1 - t, 'rust');   // the rolled-up door
      B.box(x0, y + HH, z0, x1, y + HH + 0.2, z1, 'metal', { deck: true });
      // inside: a desk, a cot, shelves, lockers; the strip light
      B.box(x0 + 1, y, z0 + 1, x0 + 3.2, y + 0.78, z0 + 2.1, 'wood', { deck: true });
      B.box(x1 - 3, y, z0 + 1, x1 - 1, y + 0.45, z0 + 3, 'darkwood', { deck: true });
      for (let k = 0; k < 3; k++) B.box(x0 + 6 + k * 3, y, z0 + 0.3, x0 + 8.5 + k * 3, y + 2.2, z0 + 1, 'steel');
      const desk = B.tx(x0 + 2.1, z0 + 3.0), stash = B.tx(x0 + 1.5, z0 + 5.5), carAt = B.tx(4, 2), ins = B.tx(-4, 4), out = B.tx(0, z1 + 4);
      places.warehouse = { x: wx, z: wz, rot, contact: { x: desk[0], z: desk[1], y: y + 0.06 }, stash: { x: stash[0], z: stash[1], y: y + 0.06 }, car: { x: carAt[0], z: carAt[1], y: y + 0.06, yaw: rot * Math.PI / 2 }, in: { x: ins[0], z: ins[1], y: y + 0.06 }, out: { x: out[0], z: out[1], y }, name: hub ? 'YOUR WAREHOUSE' : 'WAREHOUSE' };
      const sm = signMesh(hub ? 'STORAGE' : 'FEED & SEED', 6, 1.1, '#5a2a1a', '#f0e8d0'); const sp = B.tx(0, z1 + 0.16); sm.position.set(sp[0], y + 5.8, sp[1]); sm.rotation.y = rot * Math.PI / 2; group.add(sm);
      // a water tower on the lot beside it
      { const [tx, tz] = W(b.cx + (side === 'e' || side === 'w' ? 0 : 20), b.cz + (side === 'e' || side === 'w' ? 20 : 0)); const th = 22;
        for (const [a, c] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) { B.ghostW(tx + a - 0.15, y, tz + c - 0.15, tx + a + 0.15, y + th, tz + c + 0.15); B.addGeo(new THREE.CylinderGeometry(0.16, 0.2, th, 6), 'steel', tx + a, y + th / 2, tz + c); }
        B.addGeo(new THREE.CylinderGeometry(5, 5, 6, 20), 'white', tx, y + th + 3, tz); B.addGeo(new THREE.ConeGeometry(5.2, 2, 20), 'white', tx, y + th + 7, tz);
        B.ghostW(tx - 5, y + th, tz - 5, tx + 5, y + th + 7, tz + 5);
        const tm = signMesh('SPRINGDALE', 7, 1.4, '#e8e8e8', '#1a3a6a'); tm.position.set(tx, y + th + 3.2, tz + 5.05); group.add(tm); }
      for (let k = 0; k < 2; k++) { const [cx2, cz2] = B.tx(R(-12, 12), z1 + R(4, 9)); crates(cx2, cz2, y); }
    } else {
      // houses: each side a row of lots facing its street, a drive, a tree or two in the yard
      const rough = b.type === 'gang';
      for (const side of sides) {
        const long = side === 's' || side === 'n';
        const a0 = (long ? b.x0 : b.z0) + (long ? 3 : 20), a1 = (long ? b.x1 : b.z1) - (long ? 3 : 20), lot = long ? 17 : 14;
        for (let a = a0; a + lot <= a1 + 0.1; a += lot) {
          if (rng() < (rough ? 0.12 : 0.08)) continue;   // an empty lot
          const w = R(8, Math.min(11, lot - 4)), d = R(7, 9);
          const bld = onSide(b, side, a + lot / 2, w, d, R(5, 7), { floors: rng() < 0.3 ? 2 : 1, wall: rough ? pick(['sidingG', 'brickD', 'wood']) : pick(['sidingW', 'sidingW', 'sidingY', 'sidingB', 'sidingG', 'brick']), gable: true, roofKey: rough ? 'shingle' : pick(['shingle', 'shingle', 'shingleR']) });
          if (rough) { (places.gangHouses || (places.gangHouses = [])).push(bld); }
          // the drive and a car on it now and then; a tree in the yard
          B.frame(bld.x, bld.z, bld.rot);
          const dside = bld.w / 2 + 1.6;
          if (a + lot / 2 + dside + 1.5 < a1 + lot) {
            const [d0x, d0z, d1x, d1z] = B.world(dside - 1.4, bld.d / 2 - 1, dside + 1.4, bld.d / 2 + 7.5);
            B.vboxW(d0x, y + 0.012, d0z, d1x, y + 0.02, d1z, 'walk', 61);
            if (rng() < (rough ? 0.3 : 0.45)) { const c = B.tx(dside, bld.d / 2 + 3.4); parkCar(c[0], c[1], bld.rot * Math.PI / 2 + (rng() < 0.5 ? 0 : Math.PI)); }
          }
          if (rng() < 0.7) { const t = B.tx(-bld.w / 2 - 1, bld.d / 2 + 4); palm(t[0], t[1], y, R(0.8, 1.15)); }
          if (rough && rng() < 0.4) { const c = B.tx(R(-3, 3), bld.d / 2 + 4); crates(c[0], c[1], y); }
        }
      }
      if (rough) places.gang = { x: px + b.cx, z: pz + b.cz, r: BLK / 2, name: 'EAST SIDE' };
    }
  }
  // the special shops among the storefronts: the gun store, the general store, the police station, a bar
  const free = shops.slice().sort(() => rng() - 0.5);
  const take = (name, text, bg, fg, awn) => { const s = free.pop(); if (!s) return; places[name] = { x: s.x, z: s.z, out: s.out, in: s.in, name: text }; sign(s, text, bg, fg); if (awn) awning(s, awn); };
  take('gunshop', 'GUNS & AMMO', '#2a2a2a', '#d8a020', 'clothR');
  take('store', 'GENERAL STORE', '#1e3a2a', '#f0e8d0', 'clothB');
  take('police', 'POLICE', '#14243a', '#e8e8f0');
  take('bar', 'TAVERN', '#3a1a10', '#e8c080', 'clothK');
  for (const s of free) { if (rng() < 0.5) awning(s, pick(['clothR', 'clothB', 'clothC'])); if (rng() < 0.6) sign(s, pick(['DINER', 'BARBER', 'HARDWARE', 'PHARMACY', 'BOOKS', 'ANTIQUES', 'INSURANCE', 'PAWN', 'BAKERY', 'LAUNDRY']), pick(['#3a2a1a', '#1a2a3a', '#2a3a1a', '#3a1a1a']), '#f0e8d0'); }
  if (places.gangHouses?.length) { const h = pick(places.gangHouses); places.dealer = { x: h.x, z: h.z, out: h.out, in: h.in, name: 'TRAP HOUSE' }; delete places.gangHouses; }
  // cars parked along the downtown curbs
  for (const b of blocks.filter(q => q.type === 'downtown')) for (let k = 0; k < 3; k++) {
    const side = pick(['s', 'n', 'e', 'w']), a = R(-18, 18);
    const [x, z, yaw] = side === 's' ? [b.cx + a, b.z1 + SW + 1.4, Math.PI / 2] : side === 'n' ? [b.cx + a, b.z0 - SW - 1.4, -Math.PI / 2] : side === 'e' ? [b.x1 + SW + 1.4, b.cz + a, Math.PI] : [b.x0 - SW - 1.4, b.cz + a, 0];
    const [wx, wz] = W(x, z); parkCar(wx, wz, yaw);
  }
  B.frame(0, 0, 0);
  // the start (home): inside the warehouse beside your car
  const start = hub && places.warehouse ? places.warehouse.in : null;
  return { x: px, z: pz, y, posts, lines: lines.map(l => l), cx: px, cz: pz, half: L1 + AS, places, nav, parked, start, blocks: blocks.map(b => ({ x0: px + b.x0, z0: pz + b.z0, x1: px + b.x1, z1: pz + b.z1, type: b.type })) };
}

// ---- the airfield: a runway, an apron, a hangar, a tower, a little terminal; a private jet and a
// helicopter waiting on the apron (they take you to jobs a long way off)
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
