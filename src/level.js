// Stages, seen from the side. Gameplay happens in a lane around z=0; the back wall catches blood.
// buildLevel(scene) is the flat hall used by experimental mode. generateLevel(scene, wave) makes a
// random multi-tier map for wave mode: catwalks (jump up through them, stand on top), crates to vault,
// tall blocks to mantle, high perches you'll want to rappel down from, plus spots for enemies and
// weapon pickups. Every level lives in one group so it can be swapped out whole.
import * as THREE from 'three';
import { stairs, lift, crusher, floorSaw, spikePit, pit } from './features.js';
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
function shell(group, hx, hz, height, lampStep) {
  group.add(new THREE.Object3D());
  const ft = concreteTexture(256, '#5a5e61', true);
  ft.repeat.set(hx * 2 / 2.5, hz * 2 / 2.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2 + 4, hz * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  group.add(floor);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 4, 0.6, 1.2), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 1 }));
  lip.position.set(0, -0.3, hz + 0.6); group.add(lip);
  const wt = concreteTexture(256, '#454c53', false, 6);
  wt.repeat.set(hx * 2 / 4, height / 4);
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.95 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 1, height, 0.5), wallMat);
  back.position.set(0, height / 2, -hz - 0.25); back.receiveShadow = true; group.add(back);
  const endT = wt.clone(); endT.repeat.set(1, height / 5);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, hz * 2 + 1), new THREE.MeshStandardMaterial({ map: endT, roughness: 0.95 }));
    e.position.set(sx * (hx + 0.25), height / 2, 0); e.receiveShadow = true; group.add(e);
  }
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.8 });
  for (let x = -hx; x <= hx; x += 6) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, hz * 2 + 0.5), beamMat);
    b.position.set(x, height - 0.25, 0); group.add(b);
  }
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, 0.22, 0.02), new THREE.MeshStandardMaterial({ color: 0x6b5a2a, roughness: 0.8 }));
  stripe.position.set(0, 0.11, -hz + 0.01); group.add(stripe);
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6, metalness: 0.4 });
  for (const sx of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 1.6), doorMat);
    d.position.set(sx * (hx - 0.04), 1.3, -0.6); group.add(d);
  }
  group.add(new THREE.HemisphereLight(0x9fb2cc, 0x2a221c, 1.1));
  const key = new THREE.DirectionalLight(0xdfe8ff, 1.7);
  key.position.set(-6, 14 + height - 5, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 1024);
  const sc = key.shadow.camera; sc.left = -hx - 2; sc.right = hx + 2; sc.top = height + 3; sc.bottom = -8; sc.near = 1; sc.far = 60;
  sc.updateProjectionMatrix();
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.035;
  key.target.position.set(0, 0, 0);
  group.add(key); group.add(key.target);
  const lamps = [];
  for (let x = -hx + lampStep / 2; x <= hx; x += lampStep) {
    const l = new THREE.PointLight(0xffb26b, 14, 12 + height - 5, 1.6);
    l.position.set(x, height - 0.8, 0.5);
    group.add(l);
    const fix = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe0b0 }));
    fix.position.set(x, height - 0.35, 0.5); group.add(fix);
    lamps.push({ l, base: 14, flick: Math.random() < 0.4 });
  }
  return { wt, lamps, floor };
}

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

export function buildLevel(scene) {
  const hx = 30, hz = 2.2, height = 8;
  scene.background = new THREE.Color(0x0b0c0f);
  scene.fog = new THREE.Fog(0x0b0c0f, 28, 64);
  const group = new THREE.Group(); scene.add(group);
  const { wt, lamps } = shell(group, hx, hz, height, 10.5);
  // background props, out of the lane but close enough to catch blood
  const boxes = [];
  const add = boxAdder(group, boxes);
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x6d6150, roughness: 0.85 });
  const pillarMat = new THREE.MeshStandardMaterial({ map: wt, color: 0x9aa3ab, roughness: 0.9 });
  for (let x = -24; x <= 24; x += 12) add(x, -hz + 0.45, 0.9, height, 0.9, pillarMat);
  add(-17, -1.55, 1.2, 1.2, 1.1, crateMat);
  add(-15.8, -1.6, 1.0, 1.0, 1.0, crateMat);
  add(-16.6, -1.6, 0.9, 0.9, 0.9, crateMat, 1.2);
  add(5, -1.6, 1.3, 1.0, 1.0, crateMat);
  add(19, -1.55, 1.2, 1.6, 1.1, crateMat);
  const env = new Env(hx, hz, height, boxes);
  env.spawns = [new THREE.Vector3(-hx + 0.8, 0, -0.6), new THREE.Vector3(hx - 0.8, 0, -0.6)];
  env.lamps = lamps; env.group = group;
  env.spots = []; env.start = new THREE.Vector3(-4, 0, 0.15);
  return env;
}

// ------------------------------------------------------------------ random maps
export function generateLevel(scene, wave = 1) {
  const R = (a, b) => a + Math.random() * (b - a);
  const hx = Math.round(R(34, 42 + Math.min(10, wave))), hz = 2.2, height = 11.5;
  scene.background = new THREE.Color(0x0b0c0f);
  scene.fog = new THREE.Fog(0x0b0c0f, 30, 72);
  const group = new THREE.Group(); scene.add(group);
  const { wt, lamps, floor } = shell(group, hx, hz, height, 9);
  const boxes = [];
  const add = boxAdder(group, boxes);
  const gt = grateTexture();
  const deckMat = (len) => { const t = gt.clone(); t.repeat.set(len / 0.8, hz * 2 / 0.8); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.55 }); };
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8a6d1c, roughness: 0.6, metalness: 0.4 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.6 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x33373c, roughness: 0.55, metalness: 0.55 });
  const crateMats = [0x6d6150, 0x5d5a4c, 0x4f5a4a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }));
  const blockMat = new THREE.MeshStandardMaterial({ map: wt, color: 0xb0b6bc, roughness: 0.92 });
  const D = hz * 2; // features span the whole lane depth: in side view they're floors and walls
  const features = [];
  const mats = {
    block: blockMat, trim: trimMat, post: postMat,
    rubber: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc6d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.18, depthWrite: false }),
    lift: new THREE.MeshStandardMaterial({ color: 0x3b4148, roughness: 0.5, metalness: 0.7 }),
    crusher: new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.4, metalness: 0.85 }),
    rod: new THREE.MeshStandardMaterial({ color: 0xa8adb3, roughness: 0.2, metalness: 1 }),
    slot: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.9 }),
    blade: new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.25, metalness: 1 }),
    spike: new THREE.MeshStandardMaterial({ color: 0x8d9296, roughness: 0.35, metalness: 0.9 }),
  };

  const spots = [];   // {x, y, z, w}: places to stand (enemies, pickups)
  const catwalk = (x0, x1, y, hang = true) => {
    const len = x1 - x0, cx = (x0 + x1) / 2;
    // grating on the top and underside only: stretched over the thin edges it turns into dense
    // stripes that shimmer as the camera moves. The edges get plain steel.
    const dm = deckMat(len);
    const b = add(cx, 0, len, 0.22, D, [edgeMat, edgeMat, dm, dm, edgeMat, edgeMat], y - 0.22, { oneWay: true, full: true, deck: true });
    // the yellow edge trim stands a hair proud of the deck so their faces never share a plane
    const trim = new THREE.Mesh(new THREE.BoxGeometry(len + 0.01, 0.09, 0.07), trimMat); trim.position.set(cx, y - 0.04, hz - 0.03); group.add(trim);
    // supports: posts at the back to the floor, or chains up to the beams
    for (const px of [x0 + 0.2, x1 - 0.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, hang ? height - y : y - 0.22, 0.1), postMat);
      post.position.set(px, hang ? (y + height) / 2 : (y - 0.22) / 2, -hz + 0.12); group.add(post);
    }
    spots.push({ x0: x0 + 0.5, x1: x1 - 0.5, y });
    return b;
  };
  const block = (x0, x1, h, crate) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    const b = add(cx, 0, w, h, D, crate ? crateMats[Math.floor(Math.random() * 3)] : blockMat, 0, { full: true, deck: true });
    if (crate) for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.2) { // plank seams so stacks read as crates
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, 0.02), postMat); s.position.set(x, h / 2, hz + 0.005); group.add(s);
    }
    spots.push({ x0: x0 + 0.3, x1: x1 - 0.3, y: h });
    return b;
  };

  const holes = [];
  const ctx = { add, group, D, hz, height, mats, features, holes };

  // walk the hall from the player's start to the far door, dropping features into it
  let x = -hx + 7;
  spots.push({ x0: -hx + 8, x1: hx - 2, y: 0, floor: true });
  while (x < hx - 6) {
    const r = Math.random();
    // tiers sit ~2.5 m apart, so there's full headroom under every catwalk
    if (r < 0.13) { // vaultable crate stack
      const w = R(1.2, 2.4); block(x, x + w, R(0.75, 1.1), true); x += w + R(4, 7);
    } else if (r < 0.2 && x < hx - 14) { // stairs (or an escalator) up to a walkway
      const y = Math.random() < 0.5 ? R(2.5, 2.85) : R(4.2, 4.6), esc = Math.random() < 0.45;
      const x1 = stairs(ctx, x, 1, y, esc ? (Math.random() < 0.6 ? 1.1 : -1.1) : 0);
      const len = R(3.5, 7); catwalk(x1, x1 + len, y, Math.random() < 0.5);
      x = x1 + len + R(4.5, 7.5);
    } else if (r < 0.27 && x < hx - 14) { // a lift up to a high walkway (sometimes one each side)
      const y = R(4.2, 5.2), w = 1.8;
      if (Math.random() < 0.4) catwalk(x - R(3, 5), x - 0.05, y);
      lift(ctx, x, w, y);
      const len = R(4, 8); catwalk(x + w + 0.05, x + w + len, y);
      x += w + len + R(4.5, 7.5);
    } else if (r < 0.34) { // ceiling crusher
      const w = R(1.6, 2.3); crusher(ctx, x, w); x += w + R(5, 8);
    } else if (r < 0.4) { // floor saw
      const len = R(2.5, 4.5); floorSaw(ctx, x + 0.5, x + 0.5 + len); x += len + 1 + R(4.5, 7);
    } else if (r < 0.44) { // spike pit: jump it
      const gap = R(1.8, 2.5); spikePit(ctx, x + 0.6, x + 0.6 + gap); x += gap + 1.2 + R(4.5, 7);
    } else if (r < 0.48) { // a hole in the floor with no bottom you can see
      const gap = R(1.6, 2.3); pit(ctx, x + 0.6, x + 0.6 + gap); x += gap + 1.2 + R(4.5, 7);
    } else if (r < 0.52) { // tall block: jump & mantle onto it, maybe with a perch above
      const w = R(1.8, 3.2), h = R(1.5, 1.9); block(x, x + w, h, false);
      if (Math.random() < 0.45) catwalk(x - R(0.5, 1.5), x + w + R(0.5, 1.5), h + R(2.4, 2.7));
      x += w + R(4.5, 7.5);
    } else if (r < 0.74) { // catwalk, sometimes a second tier, sometimes a high perch
      const len = R(4, 8.5), y = R(2.5, 2.85);
      catwalk(x, x + len, y, Math.random() < 0.6);
      if (Math.random() < 0.5) {
        const l2 = R(3.5, 6), off = R(-1.5, len - 2), y2 = y + R(2.4, 2.75);
        catwalk(x + off, x + off + l2, y2);
        if (Math.random() < 0.3) { const l3 = R(3, 4.5), o3 = off + R(-1, l2 - 1.5); catwalk(x + o3, x + o3 + l3, y2 + R(2.4, 2.7)); }
      }
      x += len + R(5, 8.5);
    } else if (r < 0.86) { // long high walkway with a step up to it
      const len = R(8, 13), y = R(4.2, 4.6);
      block(x, x + R(1.4, 2), R(1.6, 1.85), false);
      catwalk(x + 1, x + 1 + len, y);
      x += len + R(5, 8);
    } else x += R(6, 11); // open floor
  }
  // background dressing
  const pillarMat = new THREE.MeshStandardMaterial({ map: wt, color: 0x9aa3ab, roughness: 0.9 });
  for (let px = -hx + 6; px <= hx - 6; px += R(9, 14)) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, height, 0.6), pillarMat); m.position.set(px, height / 2, -hz - 0.05); group.add(m);
  }

  // the floor, in pieces round the pits
  if (holes.length) {
    group.remove(floor);
    holes.sort((a, b) => a.x0 - b.x0);
    let fx = -hx - 2;
    for (const h of [...holes, { x0: hx + 2, x1: hx + 2 }]) {
      const w = h.x0 - fx;
      if (w > 0.01) {
        const t = floor.material.map.clone(); t.repeat.set(w / 2.5, hz * 2 / 2.5); t.offset.x = (fx + hx + 2) / 2.5; t.needsUpdate = true;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hz * 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
        m.rotation.x = -Math.PI / 2; m.position.x = fx + w / 2; m.receiveShadow = true; group.add(m);
      }
      fx = h.x1;
    }
  }
  const env = new Env(hx, hz, height, boxes);
  env.holes = holes;
  env.spawns = [new THREE.Vector3(-hx + 0.8, 0, -0.6), new THREE.Vector3(hx - 0.8, 0, -0.6)];
  env.lamps = lamps; env.group = group;
  env.spots = spots;
  env.features = features;
  env.stepFeatures = (dt, game) => { for (const f of features) f.step(dt, game); };
  env.start = new THREE.Vector3(-hx + 3, 0, 0.15);
  // a random standing spot at least `minX` from the start; returns {x, y}
  env.randomSpot = (minX = 8, tries = 30) => {
    for (let i = 0; i < tries; i++) {
      const s = spots[Math.floor(Math.random() * spots.length)];
      if (s.x1 - s.x0 < 0.2) continue;
      const sx = R(s.x0, s.x1);
      if (sx < env.start.x + minX) continue;
      // standing room: nothing solid in the way above the spot
      if (boxes.some(b => !b.oneWay && sx > b.min.x && sx < b.max.x && b.min.y < s.y + 1.7 && b.max.y > s.y + 0.05)) continue;
      // standing on the actual top surface here (not inside something taller)
      if (Math.abs(env.groundAt(sx, 0, s.y + 0.05) - s.y) > 0.02) continue;
      return { x: sx, y: s.y };
    }
    return { x: R(env.start.x + minX, hx - 2), y: 0 };
  };
  return env;
}

export function disposeLevel(scene, env) {
  scene.remove(env.group);
  env.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
}

// ------------------------------------------------------------------ first-person arenas
// A walled hall you can cross in any direction: perimeter doors enemies come through, cover
// scattered across the floor (crates, low barriers, concrete blocks, pillars) and a few raised
// platforms with steps up to them. Everything is plain boxes, so the same collision, blood and
// AI line-of-sight code works as in the side-on stages.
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
