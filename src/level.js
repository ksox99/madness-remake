// First-person arenas. generateArena(scene, wave) builds a random walled hall; every level lives
// in one group so it can be swapped out whole.
import * as THREE from 'three';
import { Env } from './physics.js';

function concreteTexture(size, base, lines, seams = 0) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, size, size);
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 16;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
    ctx.beginPath(); ctx.arc(Math.random() * size, Math.random() * size, Math.random() * size * 0.15, 0, Math.PI * 2); ctx.fill();
  }
  if (lines) { ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, size - 2, size - 2); }
  for (let i = 0; i < seams; i++) { // vertical water stains
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    const x = Math.random() * size; ctx.fillRect(x, 0, 2 + Math.random() * 6, size * (0.3 + Math.random() * 0.7));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grateTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3a3e42'; ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#25282b'; ctx.lineWidth = 3;
  for (let i = 0; i <= 64; i += 8) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 64); ctx.stroke(); }
  ctx.strokeStyle = '#4a4f54'; ctx.lineWidth = 1;
  for (let i = 4; i <= 64; i += 8) { ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(64, i); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// the shell every stage shares: floor, back wall, end walls, beams, doors, lights
function boxAdder(group, boxes) {
  return (cx, cz, w, h, d, mat, y0 = 0, flags = {}) => {
    // pulled in a hair from the lane's back wall so faces never sit in the same plane (z-fighting)
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, flags.full ? d - 0.03 : d), mat);
    m.position.set(cx, y0 + h / 2, cz); m.castShadow = true; m.receiveShadow = true; group.add(m);
    const b = { min: new THREE.Vector3(cx - w / 2, y0, cz - d / 2), max: new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2), ...flags, mesh: m };
    boxes.push(b);
    return b;
  };
}

export function disposeLevel(scene, env) {
  scene.remove(env.group);
  env.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
}

// ------------------------------------------------------------------ first-person arenas
// A walled hall you can cross in any direction: perimeter doors enemies come through, cover
// scattered across the floor (crates, low barriers, concrete blocks, pillars) and a few raised
// platforms with steps up to them. Everything is plain boxes, so the same collision, blood and
// AI line-of-sight code works everywhere.
export function generateArena(scene, wave = 1) {
  const R = (a, b) => a + Math.random() * (b - a);
  // the shape of the place: an open hall, a cross, a ring round a solid core, rooms joined by wide
  // doorways, an L; a long gallery now and then. Size and ceiling height vary too.
  const LAYOUTS = ['hall', 'cross', 'ring', 'rooms', 'L', 'gallery'];
  const layout = LAYOUTS[Math.floor(Math.random() * LAYOUTS.length)];
  let hx, hz;
  if (layout === 'gallery') { hx = Math.round(R(22, 26)); hz = Math.round(R(8, 10)); }
  else if (layout === 'hall') { hx = Math.round(R(13, 20)); hz = Math.round(R(11, 17)); }
  else { hx = Math.round(R(17, 23)); hz = Math.round(R(14, 19)); }
  const height = Math.round(R(6.5, 11) * 2) / 2;
  scene.background = new THREE.Color(0x0b0c0f);
  scene.fog = new THREE.Fog(0x0b0c0f, 26, 70);
  const group = new THREE.Group(); scene.add(group);
  group.add(new THREE.Object3D());
  const boxes = [];
  const add = boxAdder(group, boxes);

  // ---- shell: floor, four walls, ceiling with beams
  const ft = concreteTexture(256, '#5a5e61', true); ft.repeat.set(hx * 2 / 2.5, hz * 2 / 2.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  const wt = concreteTexture(256, '#454c53', false, 6);
  const wallMat = (len) => { const t = wt.clone(); t.repeat.set(len / 4, height / 4); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); };
  for (const [w, d, x, z] of [[hx * 2 + 1, 0.5, 0, -hz - 0.25], [hx * 2 + 1, 0.5, 0, hz + 0.25], [0.5, hz * 2 + 1, -hx - 0.25, 0], [0.5, hz * 2 + 1, hx + 0.25, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), wallMat(Math.max(w, d))); m.position.set(x, height / 2, z); m.receiveShadow = true; group.add(m);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2 + 1, hz * 2 + 1), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = height; group.add(ceil);
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.8 });
  for (let x = -hx + 3; x < hx; x += 6) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, hz * 2), beamMat); b.position.set(x, height - 0.25, 0); group.add(b); }
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x6b5a2a, roughness: 0.8 });
  for (const [w, d, x, z] of [[hx * 2, 0.02, 0, -hz + 0.01], [hx * 2, 0.02, 0, hz - 0.01], [0.02, hz * 2, -hx + 0.01, 0], [0.02, hz * 2, hx - 0.01, 0]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), stripeMat); s.position.set(x, 0.11, z); group.add(s);
  }

  // ---- solid mass inside the shell (full height): what gives each layout its shape
  const solids = [];   // footprints {x0,x1,z0,z1}
  const nav = [];      // waypoints for getting round them (see ArenaBrain)
  const solidMat = (len) => wallMat(len);
  const solid = (x0, x1, z0, z1) => {
    if (x1 - x0 < 0.3 || z1 - z0 < 0.3) return;
    const w = x1 - x0, d = z1 - z0;
    add((x0 + x1) / 2, (z0 + z1) / 2, w, height, d, solidMat(Math.max(w, d)));
    solids.push({ x0, x1, z0, z1 });
  };
  if (layout === 'cross') {
    // the corners filled in: a plus-shaped hall with arms 9-12 m wide
    const ax = Math.min(hx - 4, R(4.5, 6)), az = Math.min(hz - 4, R(4.5, 6));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x0 = sx < 0 ? -hx : ax, x1 = sx < 0 ? -ax : hx, z0 = sz < 0 ? -hz : az, z1 = sz < 0 ? -az : hz;
      solid(x0, x1, z0, z1);
      nav.push([sx * (ax - 1.4), sz * (az - 1.4)]);
    }
  } else if (layout === 'ring') {
    // a solid core with a corridor all the way round it (sometimes split by a cut through the middle)
    const cx = R(hx * 0.35, hx * 0.5), cz = R(hz * 0.3, hz * 0.42);
    if (Math.random() < 0.5) { const g = 1.6; solid(-cx, -g, -cz, cz); solid(g, cx, -cz, cz); nav.push([0, -cz - 1.6], [0, cz + 1.6]); }
    else solid(-cx, cx, -cz, cz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) nav.push([sx * (cx + 1.8), sz * (cz + 1.8)]);
  } else if (layout === 'rooms') {
    // a wall down the middle (and maybe one across), each with two wide doorways
    const doorways = (along, at, lo, hi) => {
      const span = hi - lo, w = R(2.6, 3.4);
      const c1 = lo + span * R(0.18, 0.32), c2 = lo + span * R(0.68, 0.82);
      const cuts = [[lo, c1 - w / 2], [c1 + w / 2, c2 - w / 2], [c2 + w / 2, hi]];
      for (const [a, b] of cuts) {
        if (along === 'z') solid(at - 0.25, at + 0.25, a, b); else solid(a, b, at - 0.25, at + 0.25);
      }
      for (const c of [c1, c2]) for (const o of [-1.4, 1.4]) nav.push(along === 'z' ? [at + o, c] : [c, at + o]);
    };
    const xw = R(-hx * 0.2, hx * 0.2);
    doorways('z', xw, -hz, hz);
    if (Math.random() < 0.6) { const zw = R(-hz * 0.25, hz * 0.1); const k = Math.random(); doorways('x', zw, k < 0.66 ? -hx : xw + 0.25, k < 0.33 ? xw - 0.25 : hx); }
  } else if (layout === 'L') {
    // one corner block taken out of the room (never the one with the way in)
    const sx = Math.random() < 0.5 ? -1 : 1;
    const x0 = R(hx * 0.05, hx * 0.3), z0 = R(-hz * 0.15, hz * 0.2);
    if (sx > 0) solid(x0, hx, -hz, z0); else solid(-hx, -x0, -hz, z0);
    nav.push([sx * (x0 - 1.6), z0 + 1.6]);
  }
  const inSolid = (x, z, m = 0) => solids.some(q => x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m);

  // ---- doors: on the walls wherever there's room in front; enemies walk in through them
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6, metalness: 0.4 });
  const spawns = [];
  for (const side of [0, 1, 2, 3]) {
    let n = 0;
    for (const f of [-0.42, 0.42, -0.2, 0.2, 0, -0.3, 0.3]) {
      if (n >= 2) break;
      const along = side < 2 ? f * hx * 2 : f * hz * 2;
      const x = side < 2 ? along : (side === 2 ? -hx + 0.04 : hx - 0.04), z = side < 2 ? (side === 0 ? -hz + 0.04 : hz - 0.04) : along;
      const sp = new THREE.Vector3(side < 2 ? x : x - Math.sign(x) * 0.8, 0, side < 2 ? z - Math.sign(z) * 0.8 : z);
      if (inSolid(x - (side < 2 ? 0 : Math.sign(x) * 0.3), z - (side < 2 ? Math.sign(z) * 0.3 : 0), 1.0) || inSolid(sp.x, sp.z, 1.2)) continue;
      if (spawns.some(o => o.distanceTo(sp) < 4)) continue;
      const d = new THREE.Mesh(new THREE.BoxGeometry(side < 2 ? 1.6 : 0.1, 2.6, side < 2 ? 0.1 : 1.6), doorMat);
      d.position.set(x, 1.3, z); group.add(d);
      spawns.push(sp); n++;
    }
  }

  // ---- light: a soft key light for shadows, lamps hung in a grid
  group.add(new THREE.HemisphereLight(0x9fb2cc, 0x2a221c, 1.1));
  const key = new THREE.DirectionalLight(0xdfe8ff, 1.5);
  key.position.set(-8, 30, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera; sc.left = -Math.max(hx, hz) - 3; sc.right = -sc.left; sc.top = -sc.left; sc.bottom = sc.left; sc.near = 1; sc.far = 70;
  sc.updateProjectionMatrix();
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.04;
  key.target.position.set(0, 0, 0); group.add(key); group.add(key.target);
  const lamps = [];
  for (let x = -hx + 4.5; x < hx; x += 9) for (let z = -hz + 4.5; z < hz; z += 9) {
    if (inSolid(x, z, 0.5)) continue;
    const l = new THREE.PointLight(0xffb26b, 14, 14, 1.6);
    l.position.set(x, height - 0.9, z); group.add(l);
    const fix = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe0b0 }));
    fix.position.set(x, height - 0.55, z); group.add(fix);
    lamps.push({ l, base: 14, flick: Math.random() < 0.3 });
  }

  // ---- cover and structures, kept apart so there's always a way round
  const crateMats = [0x6d6150, 0x5d5a4c, 0x4f5a4a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const blockMat = new THREE.MeshStandardMaterial({ map: wt, color: 0xb0b6bc, roughness: 0.92 });
  const pillarMat = new THREE.MeshStandardMaterial({ map: wt, color: 0x9aa3ab, roughness: 0.9 });
  const deckMat = new THREE.MeshStandardMaterial({ map: grateTexture(), roughness: 0.6, metalness: 0.55 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8a6d1c, roughness: 0.6, metalness: 0.4 });
  const placed = solids.map(q => ({ ...q }));   // footprints {x0,x1,z0,z1} (with clearance) already used
  // the way in: near the front wall, clear of the walls inside
  const start = new THREE.Vector3(0, 0, hz - 3);
  for (const [x, z] of [[0, hz - 3], [-hx * 0.5, hz - 3], [hx * 0.5, hz - 3], [-hx + 3, 0], [hx - 3, 0], [0, -hz + 3], [-hx + 3, hz - 3], [hx - 3, hz - 3]]) {
    if (!inSolid(x, z, 2)) { start.set(x, 0, z); break; }
  }
  const free = (x0, x1, z0, z1, gap = 1.6) => {
    if (x0 < -hx + 1.2 || x1 > hx - 1.2 || z0 < -hz + 1.2 || z1 > hz - 1.2) return false;
    for (const s of spawns) if (s.x > x0 - 2.5 && s.x < x1 + 2.5 && s.z > z0 - 2.5 && s.z < z1 + 2.5) return false;
    if (start.x > x0 - 2 && start.x < x1 + 2 && start.z > z0 - 2 && start.z < z1 + 2) return false;
    return !placed.some(p => x0 < p.x1 + gap && x1 > p.x0 - gap && z0 < p.z1 + gap && z1 > p.z0 - gap);
  };
  const tryPlace = (w, d, make, gap) => {
    for (let i = 0; i < 40; i++) {
      const rot = Math.random() < 0.5, W = rot ? d : w, Dd = rot ? w : d;
      const cx = R(-hx + W / 2 + 1.2, hx - W / 2 - 1.2), cz = R(-hz + Dd / 2 + 1.2, hz - Dd / 2 - 1.2);
      if (!free(cx - W / 2, cx + W / 2, cz - Dd / 2, cz + Dd / 2, gap)) continue;
      placed.push({ x0: cx - W / 2, x1: cx + W / 2, z0: cz - Dd / 2, z1: cz + Dd / 2 });
      make(cx, cz, W, Dd, rot);
      return true;
    }
    return false;
  };
  const spots = [];   // raised places to stand: {x0,x1,z0,z1,y}
  // raised platforms: a deck on legs with a flight of steps up one side
  const nPlat = 1 + Math.floor(Math.random() * 2) + (hx > 17 ? 1 : 0);
  for (let i = 0; i < nPlat; i++) {
    const y = R(1.8, 2.6), w = R(4, 6.5), d = R(3, 4.5);
    tryPlace(w + 3.2, d, (cx, cz, W, Dd, rot) => {
      // steps run along the longer axis, on one end
      const along = rot ? 'z' : 'x', len = rot ? Dd : W, wid = rot ? W : Dd, s = Math.random() < 0.5 ? -1 : 1;
      const pLen = len - 3.2, pc = s * -1.6;   // platform centre offset along that axis
      const P = (a, b) => along === 'x' ? [cx + a, cz + b] : [cx + b, cz + a];
      const [px, pz] = P(pc, 0);
      const pw = along === 'x' ? pLen : wid, pd = along === 'x' ? wid : pLen;
      const b = add(px, pz, pw, 0.25, pd, deckMat, y - 0.25, { deck: true });
      b.mesh.material = [trimMat, trimMat, deckMat, deckMat, trimMat, trimMat];
      for (const [lx, lz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, y - 0.25, 0.16), beamMat);
        leg.position.set(px + lx * (pw / 2 - 0.15), (y - 0.25) / 2, pz + lz * (pd / 2 - 0.15)); leg.castShadow = true; group.add(leg);
      }
      // steps: 0.3 m risers, 0.38 m treads, filled down to the floor
      const nSteps = Math.ceil(y / 0.3), rise = y / nSteps, tread = Math.min(0.38, 3.0 / nSteps);
      for (let k = 0; k < nSteps - 1; k++) {
        const h = rise * (k + 1), off = pc + s * (pLen / 2 + 3.0 - tread * (k + 0.5));
        const [sx, sz] = P(off, 0);
        add(sx, sz, along === 'x' ? tread : wid * 0.6, h, along === 'x' ? wid * 0.6 : tread, blockMat, 0, { stair: true });
      }
      spots.push({ x0: px - pw / 2 + 0.4, x1: px + pw / 2 - 0.4, z0: pz - pd / 2 + 0.4, z1: pz + pd / 2 - 0.4, y });
    }, 2.2);
  }
  // pillars: full height, hard cover you can't see over
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) tryPlace(0.9, 0.9, (cx, cz) => add(cx, cz, 0.9, height, 0.9, pillarMat), 2.4);
  // concrete blocks: chest high, can be mantled
  for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) {
    const w = R(1.4, 3), d = R(1, 1.6), h = R(1.2, 1.6);
    tryPlace(w, d, (cx, cz, W, Dd) => { add(cx, cz, W, h, Dd, blockMat, 0, { deck: true }); spots.push({ x0: cx - W / 2 + 0.3, x1: cx + W / 2 - 0.3, z0: cz - Dd / 2 + 0.3, z1: cz + Dd / 2 - 0.3, y: h }); }, 1.8);
  }
  // low barriers: waist high, long, crouch behind them
  for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) {
    const w = R(2.5, 4.5);
    tryPlace(w, 0.35, (cx, cz, W, Dd) => add(cx, cz, W, 1.0, Dd, blockMat), 1.6);
  }
  // crate stacks
  for (let i = 0, n = 4 + Math.floor(Math.random() * 4); i < n; i++) {
    const s = R(0.9, 1.3);
    tryPlace(s * 2.2, s * 1.1, (cx, cz, W, Dd) => {
      const along = W > Dd, m = () => crateMats[Math.floor(Math.random() * 3)];
      for (const k of [-1, 1]) add(cx + (along ? k * s * 0.55 : 0), cz + (along ? 0 : k * s * 0.55), s, s, s, m(), 0, { deck: true });
      if (Math.random() < 0.5) add(cx + R(-0.2, 0.2), cz + R(-0.2, 0.2), s * 0.85, s * 0.85, s * 0.85, m(), s, { deck: true });
    }, 1.6);
  }

  const env = new Env(hx, hz, height, boxes);
  env.arena = true;
  env.spawns = spawns;
  env.lamps = lamps; env.group = group;
  env.spots = spots;
  env.layout = layout;
  env.nav = nav.filter(([x, z]) => Math.abs(x) < hx - 0.8 && Math.abs(z) < hz - 0.8 && !inSolid(x, z, 0.6)).map(([x, z]) => new THREE.Vector3(x, 0, z));
  env.features = [];
  env.stepFeatures = () => {};
  env.start = start;
  // somewhere to stand at least minD from the start (or from `from`): {x, y, z}
  env.randomSpot = (minD = 8, tries = 60, from = start) => {
    for (let i = 0; i < tries; i++) {
      let x, z, y = 0;
      if (spots.length && Math.random() < 0.25) {
        const s = spots[Math.floor(Math.random() * spots.length)];
        x = R(s.x0, s.x1); z = R(s.z0, s.z1); y = s.y;
      } else { x = R(-hx + 1, hx - 1); z = R(-hz + 1, hz - 1); }
      if (Math.hypot(x - from.x, z - from.z) < minD) continue;
      if (Math.abs(env.groundAt(x, z, y + 0.05) - y) > 0.02) continue;
      if (boxes.some(b => x > b.min.x - 0.4 && x < b.max.x + 0.4 && z > b.min.z - 0.4 && z < b.max.z + 0.4 && b.min.y < y + 1.8 && b.max.y > y + 0.05)) continue;
      return { x, y, z };
    }
    return { x: R(-hx + 2, hx - 2), y: 0, z: -hz + 2 };
  };
  return env;
}
