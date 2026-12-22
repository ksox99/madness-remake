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
    // what a round has to get through, per metre (see Gunfire.trace): from its material if that says,
    // else a thin thing is soft (a board, a partition) and a thick one solid
    if (b.resist == null) b.resist = mat?.userData?.resist ?? (Math.min(w, h, d) < 0.35 ? 150 : 900);
    boxes.push(b);
    return b;
  };
}

export function disposeLevel(scene, env) {
  scene.remove(env.group);
  env.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
}

// ------------------------------------------------------------------ map themes
// Every map is the same kind of generated arena (a walled space, cover, raised places, doors the
// enemies come through), dressed as one of these. The look changes everything you see: floor,
// walls, sky or ceiling, light, the cover and the props. Collision is always plain boxes.
export const THEMES = ['facility', 'forest', 'jungle', 'desert', 'street', 'backrooms'];
export const THEME_NAMES = { facility: 'FACILITY', forest: 'FOREST', jungle: 'JUNGLE', desert: 'DESERT', street: 'THE BIG SHITTY', backrooms: 'BACKROOMS' };
const OUTDOOR = new Set(['forest', 'jungle', 'desert', 'street']);

const rnd = Math.random;
function canvasTex(w, h, draw, wrap = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'); draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function grain(ctx, w, h, amt, mono = true) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rnd() - 0.5) * amt;
    d[i] += n; d[i + 1] += mono ? n : (rnd() - 0.5) * amt; d[i + 2] += mono ? n : (rnd() - 0.5) * amt;
  }
  ctx.putImageData(img, 0, 0);
}
// soft round blotches (wrapped at the edges so the texture tiles)
function blots(ctx, w, h, n, cols, r0, r1, a = 1, sy = 1) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = a * (0.4 + rnd() * 0.6);
    ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
    const x = rnd() * w, y = rnd() * h, r = r0 + rnd() * (r1 - r0);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox < -r || x + ox > w + r || y + oy < -r * sy || y + oy > h + r * sy) continue;
      ctx.beginPath(); ctx.ellipse(x + ox, y + oy, r, r * sy, rnd() * 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
const TEX = {};   // made once, shared by every map
function tex(name, make) { return TEX[name] || (TEX[name] = make()); }

const grassTex = () => tex('grass', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#4b5a2e'; c.fillRect(0, 0, w, h);
  blots(c, w, h, 60, ['#3d4b24', '#5b6a35', '#6a5a3a', '#55613a'], 6, 30, 0.6);
  blots(c, w, h, 20, ['#5e4f34', '#4a3f2c'], 4, 16, 0.6);   // bare dirt
  for (let i = 0; i < 900; i++) {   // blades
    c.strokeStyle = ['#2f3d1a', '#6b7a3c', '#7c8a48', '#3e4c22'][i % 4]; c.globalAlpha = 0.5; c.lineWidth = 1;
    const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 3, y - 2 - rnd() * 4); c.stroke();
  }
  c.globalAlpha = 1; grain(c, w, h, 14);
}));
const litterTex = () => tex('litter', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#3b3420'; c.fillRect(0, 0, w, h);
  blots(c, w, h, 40, ['#2c2716', '#4a4024', '#2f3a1c'], 8, 30, 0.6);
  for (let i = 0; i < 260; i++) {   // fallen leaves
    c.fillStyle = ['#5d4a22', '#6e5a2a', '#3f4a1e', '#7a6430', '#4b3a1a'][i % 5]; c.globalAlpha = 0.75;
    c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 4, 1 + rnd() * 2, rnd() * 3, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1; grain(c, w, h, 16);
}));
const sandTex = () => tex('sand', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#c4a678'; c.fillRect(0, 0, w, h);
  blots(c, w, h, 40, ['#b8996a', '#cfb388', '#a98d62'], 10, 40, 0.5);
  c.strokeStyle = 'rgba(90,64,30,0.12)'; c.lineWidth = 2;   // wind ripples
  for (let y = 0; y < h; y += 9) { c.beginPath(); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / w * Math.PI * 4 + y) * 3); c.stroke(); }
  grain(c, w, h, 18);
}));
const carpetTex = () => tex('carpet', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#9c8c52'; c.fillRect(0, 0, w, h);
  grain(c, w, h, 26);
  blots(c, w, h, 6, ['#6f6234', '#7d6f3a'], 10, 40, 0.25);   // damp patches
}));
const wallpaperTex = () => tex('wallpaper', () => canvasTex(128, 256, (c, w, h) => {
  c.fillStyle = '#c9b56b'; c.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) { c.fillStyle = 'rgba(120,96,30,0.12)'; c.fillRect(x, 0, 7, h); }
  c.strokeStyle = 'rgba(110,88,30,0.25)'; c.lineWidth = 1;   // the little chevrons
  for (let y = 8; y < h; y += 16) for (let x = 4; x < w; x += 16) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 4, y - 4); c.lineTo(x + 8, y); c.stroke(); }
  const g = c.createLinearGradient(0, h, 0, h * 0.7); g.addColorStop(0, 'rgba(70,55,20,0.35)'); g.addColorStop(1, 'rgba(70,55,20,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  grain(c, w, h, 12);
}));
const ceilTileTex = () => tex('ceiltile', () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#bdb592'; c.fillRect(0, 0, w, h); grain(c, w, h, 14);
  for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(60,50,30,0.25)'; c.fillRect(rnd() * w, rnd() * h, 1, 1); }
  c.strokeStyle = '#8a8266'; c.lineWidth = 3; c.strokeRect(0, 0, w, h);
  if (rnd() < 1) blots(c, w, h, 2, ['#8c7a48'], 6, 18, 0.25);
}));
const adobeTex = () => tex('adobe', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#b48f63'; c.fillRect(0, 0, w, h);
  blots(c, w, h, 30, ['#c29e72', '#a7845a', '#9c7a52'], 10, 40, 0.5);
  c.strokeStyle = 'rgba(60,40,20,0.35)'; c.lineWidth = 1;   // cracks
  for (let i = 0; i < 7; i++) { let x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 18; y += rnd() * 12; c.lineTo(x, y); } c.stroke(); }
  grain(c, w, h, 16);
}));
const barkTex = () => tex('bark', () => canvasTex(64, 256, (c, w, h) => {
  c.fillStyle = '#4a3b2c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { c.fillStyle = ['#2f251b', '#5c4a37', '#3a2e22'][i % 3]; c.globalAlpha = 0.7; c.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 20 + rnd() * 80); }
  c.globalAlpha = 1; grain(c, w, h, 18);
}));
const plankTex = () => tex('plank', () => canvasTex(128, 128, (c, w, h) => {
  for (let y = 0; y < h; y += 16) {
    c.fillStyle = ['#6b5236', '#5e4830', '#755a3b', '#634c33'][(y / 16) % 4]; c.fillRect(0, y, w, 16);
    c.fillStyle = 'rgba(20,12,6,0.6)'; c.fillRect(0, y, w, 2);
    c.fillRect(((y * 37) % w), y, 2, 16);
  }
  grain(c, w, h, 18);
}));
const stoneTex = () => tex('stone', () => canvasTex(256, 256, (c, w, h) => {
  c.fillStyle = '#6d6e62'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? -48 : 0; x < w; x += 96) {
    c.fillStyle = ['#74766a', '#66675b', '#7b7a6c', '#5f6155'][Math.floor(rnd() * 4)]; c.fillRect(x + 3, y + 3, 90, 58);
  }
  blots(c, w, h, 26, ['#3f5a2a', '#4d6a30', '#34482a'], 6, 26, 0.55);   // moss
  grain(c, w, h, 20);
}));
const sandbagTex = () => tex('sandbag', () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#5c4f38'; c.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) {
    const x = k * 64 + (r % 2) * 32, y = r * 32;
    c.fillStyle = ['#a38f68', '#988560', '#ab9870'][(r + k + 3) % 3];
    c.beginPath(); c.roundRect(x + 2, y + 3, 60, 27, 11); c.fill();
    c.strokeStyle = 'rgba(60,45,25,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 10, y + 16); c.lineTo(x + 54, y + 16); c.stroke();
  }
  grain(c, w, h, 16);
}));
const hescoTex = () => tex('hesco', () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#b39b72'; c.fillRect(0, 0, w, h); grain(c, w, h, 20);
  c.strokeStyle = 'rgba(70,64,52,0.75)'; c.lineWidth = 2;
  for (let i = 0; i <= w; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); }
}));
// a treeline seen from inside the clearing: trunks against shade, leaves overhead
function treelineTex(jungle) {
  return tex(jungle ? 'jwall' : 'fwall', () => canvasTex(256, 288, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    if (jungle) { g.addColorStop(0, '#2f4a22'); g.addColorStop(0.6, '#1d2c14'); g.addColorStop(1, '#141c0d'); }
    else { g.addColorStop(0, '#2e3d22'); g.addColorStop(0.55, '#1f2818'); g.addColorStop(1, '#171d12'); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {   // trunks, some near, some far
      const x = rnd() * w, tw = 3 + rnd() * 12, far = rnd() < 0.5;
      c.fillStyle = far ? '#262a1e' : (jungle ? '#4a4532' : '#43392c'); c.globalAlpha = far ? 0.7 : 0.95;
      for (const ox of [-w, 0, w]) c.fillRect(x + ox, h * 0.15, tw, h);
    }
    c.globalAlpha = 1;
    blots(c, w, h * 0.5, jungle ? 120 : 70, jungle ? ['#2f5226', '#3d6a2c', '#24401c', '#4b7a34'] : ['#2c3f20', '#3a5028', '#22321a'], 8, 26, 0.85);
    // undergrowth along the bottom
    c.save(); c.translate(0, h * 0.78); blots(c, w, h * 0.22, jungle ? 120 : 70, jungle ? ['#2c4a20', '#3c6228', '#1f3416'] : ['#2a3a1c', '#36482a', '#1f2a16'], 5, 16, 0.9); c.restore();
    if (jungle) for (let i = 0; i < 22; i++) {   // vines
      const x = rnd() * w; c.strokeStyle = '#2e4a1e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 0);
      c.quadraticCurveTo(x + (rnd() - 0.5) * 20, h * 0.3, x + (rnd() - 0.5) * 10, h * (0.3 + rnd() * 0.5)); c.stroke();
    }
    grain(c, w, h, 14);
  }));
}
// a New York block front, 16 m wide and 14 m tall: brick or brownstone, rows of windows, shopfronts
function facadeTex(v) {
  return tex('facade' + v, () => canvasTex(512, 448, (c, w, h) => {
    const ppm = 32, brick = [['#7a3b2a', '#6a3222'], ['#5c3f30', '#4e352a'], ['#8a6a50', '#776048'], ['#6b6a66', '#5a5956']][v % 4];
    c.fillStyle = brick[0]; c.fillRect(0, 0, w, h);
    c.fillStyle = brick[1];
    for (let y = 0; y < h; y += 4) { c.globalAlpha = 0.35; c.fillRect(0, y, w, 1); for (let x = (y / 4) % 2 ? 4 : 0; x < w; x += 8) c.fillRect(x, y, 1, 4); }
    c.globalAlpha = 1; grain(c, w, h, 14);
    const ground = h - 3.8 * ppm;
    // floors above: windows with sills and lintels
    for (let f = 0; f < 3; f++) {
      const y = ground - (f + 1) * 3.4 * ppm + 0.6 * ppm;
      for (let k = 0; k < 6; k++) {
        const x = k * w / 6 + 0.75 * ppm, ww = 1.2 * ppm, wh = 1.8 * ppm;
        c.fillStyle = '#c9c2b2'; c.fillRect(x - 3, y - 4, ww + 6, 4); c.fillRect(x - 3, y + wh, ww + 6, 3);
        const lit = rnd() < 0.25;
        c.fillStyle = lit ? '#d9b874' : ['#2a3038', '#1f252c', '#353c44'][Math.floor(rnd() * 3)]; c.fillRect(x, y, ww, wh);
        c.fillStyle = 'rgba(230,230,220,0.6)'; c.fillRect(x + ww / 2 - 1, y, 2, wh); c.fillRect(x, y + wh / 2 - 1, ww, 2);
        if (rnd() < 0.3) { c.fillStyle = 'rgba(30,26,22,0.7)'; c.fillRect(x, y, ww, wh * (0.3 + rnd() * 0.5)); }   // blinds
      }
    }
    // a fire escape on some
    if (v % 2 === 0) {
      c.strokeStyle = '#1b1c1e'; c.lineWidth = 2;
      const x0 = w * 0.33, x1 = w * 0.67;
      for (let f = 0; f < 3; f++) { const y = ground - (f + 1) * 3.4 * ppm + 2.6 * ppm; c.strokeRect(x0, y - 18, x1 - x0, 18); c.beginPath(); c.moveTo(x0 + 10, y); c.lineTo(x1 - 10, y + 3.4 * ppm - 18); c.stroke(); }
    }
    // cornice
    c.fillStyle = '#2b2622'; c.fillRect(0, 0, w, 10); c.fillStyle = '#8c8578'; c.fillRect(0, 10, w, 4);
    // street level: shopfronts, a sign band, an awning or a roller shutter
    c.fillStyle = '#1d1e20'; c.fillRect(0, ground, w, h - ground);
    for (let k = 0; k < 2; k++) {
      const x = k * w / 2 + 0.5 * ppm, sw = w / 2 - 1 * ppm;
      c.fillStyle = ['#1f3a2c', '#5a1f1c', '#1d2b45', '#4a3a16', '#2a2a2a'][Math.floor(rnd() * 5)]; c.fillRect(x, ground + 6, sw, 0.7 * ppm);
      c.fillStyle = 'rgba(240,230,200,0.85)'; for (let i = 0; i < 6; i++) c.fillRect(x + 12 + i * 18, ground + 12, 12, 0.7 * ppm - 12);
      if (rnd() < 0.4) { c.fillStyle = '#6c6e70'; c.fillRect(x, ground + 0.8 * ppm, sw, h - ground - 0.8 * ppm); c.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = ground + 0.8 * ppm; y < h; y += 5) c.fillRect(x, y, sw, 1); }
      else { c.fillStyle = '#2a3440'; c.fillRect(x + 4, ground + 0.9 * ppm, sw - 8, h - ground - 1.2 * ppm); c.fillStyle = 'rgba(200,190,150,0.35)'; c.fillRect(x + 8, ground + 1.0 * ppm, sw * 0.3, h - ground - 1.6 * ppm); }
    }
    c.fillStyle = '#0d0d0e'; c.fillRect(0, h - 4, w, 4);
  }));
}
function windowsTex() {   // the far buildings over the roofs: just dark walls and window dots
  return tex('skyline', () => canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = '#3a3c40'; c.fillRect(0, 0, w, h);
    for (let y = 6; y < h; y += 14) for (let x = 4; x < w; x += 12) { c.fillStyle = rnd() < 0.18 ? '#c9a868' : '#202328'; c.fillRect(x, y, 6, 8); }
    grain(c, w, h, 10);
  }));
}
// the street's road surface, drawn for this map's size: asphalt, kerbs and pavements, lane lines
function streetFloorTex(hx, hz) {
  const W = hx * 2, D = hz * 2, ppm = Math.min(32, 2048 / Math.max(W, D));
  return canvasTex(Math.round(W * ppm), Math.round(D * ppm), (c, w, h) => {
    c.fillStyle = '#34363a'; c.fillRect(0, 0, w, h);
    blots(c, w, h, 60, ['#2c2e31', '#3c3e42', '#2a2b2d'], ppm * 0.5, ppm * 2.5, 0.5);
    grain(c, w, h, 22);
    // patched cracks
    c.strokeStyle = 'rgba(15,15,16,0.6)'; c.lineWidth = 1;
    for (let i = 0; i < 30; i++) { let x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * ppm; y += (rnd() - 0.5) * ppm; c.lineTo(x, y); } c.stroke(); }
    const pw = 2.6 * ppm;   // pavement along every wall
    c.fillStyle = '#7d7b76'; c.fillRect(0, 0, w, pw); c.fillRect(0, h - pw, w, pw); c.fillRect(0, 0, pw, h); c.fillRect(w - pw, 0, pw, h);
    c.strokeStyle = 'rgba(40,40,40,0.5)'; c.lineWidth = 1;
    for (let x = 0; x < w; x += 1.5 * ppm) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, pw); c.moveTo(x, h - pw); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 1.5 * ppm) { c.beginPath(); c.moveTo(0, y); c.lineTo(pw, y); c.moveTo(w - pw, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = '#a8a59c'; c.fillRect(pw, pw, w - 2 * pw, 4); c.fillRect(pw, h - pw - 4, w - 2 * pw, 4); c.fillRect(pw, pw, 4, h - 2 * pw); c.fillRect(w - pw - 4, pw, 4, h - 2 * pw);   // kerb
    // lanes run the long way
    const along = W >= D;
    c.fillStyle = '#c9a322';
    if (along) { c.fillRect(pw, h / 2 - 5, w - 2 * pw, 3); c.fillRect(pw, h / 2 + 2, w - 2 * pw, 3); }
    else { c.fillRect(w / 2 - 5, pw, 3, h - 2 * pw); c.fillRect(w / 2 + 2, pw, 3, h - 2 * pw); }
    c.fillStyle = 'rgba(225,225,215,0.85)';
    for (const f of [0.25, 0.75]) {
      if (along) for (let x = pw + ppm; x < w - pw; x += 6 * ppm) c.fillRect(x, h * f, 3 * ppm, 3);
      else for (let y = pw + ppm; y < h - pw; y += 6 * ppm) c.fillRect(w * f, y, 3, 3 * ppm);
    }
    // a crosswalk near one end
    const cx = along ? pw + 2 * ppm : 0, cy = along ? 0 : pw + 2 * ppm;
    for (let k = 0; k * 0.9 * ppm < (along ? h - 2 * pw : w - 2 * pw); k += 2) {
      if (along) c.fillRect(cx, pw + k * 0.9 * ppm, 3 * ppm, 0.45 * ppm); else c.fillRect(pw + k * 0.9 * ppm, cy, 0.45 * ppm, 3 * ppm);
    }
    // manholes
    for (let i = 0; i < 3; i++) {
      const x = pw + 2 * ppm + rnd() * (w - 2 * pw - 4 * ppm), y = pw + 2 * ppm + rnd() * (h - 2 * pw - 4 * ppm);
      c.fillStyle = '#1e1f21'; c.beginPath(); c.arc(x, y, 0.4 * ppm, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#3e3f42'; c.lineWidth = 2; for (let r = 0.12; r < 0.4; r += 0.1) { c.beginPath(); c.arc(x, y, r * ppm, 0, Math.PI * 2); c.stroke(); }
    }
  }, false);
}
function skyTex(top, horizon) {
  const t = canvasTex(4, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top); g.addColorStop(0.5, horizon); g.addColorStop(1, horizon);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, false);
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
// a box with its corners knocked about: a rock (the top stays flat enough to stand on)
function rockGeo(w, h, d) {
  // (a box's faces each have their own copy of a shared corner or edge point: the jitter is drawn once
  // per point in space, so the copies move together and the faces stay joined)
  const g = new THREE.BoxGeometry(w, h, d, 3, 2, 3), p = g.attributes.position, J = new Map();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
    let j = J.get(key); if (!j) J.set(key, j = [0.82 + rnd() * 0.2, 0.82 + rnd() * 0.2, rnd()]);
    const top = y > h / 2 - 1e-3;
    p.setXYZ(i, x * j[0], top ? y - j[2] * 0.05 : y * (0.9 + j[2] * 0.15), z * j[1]);
  }
  g.computeVertexNormals();
  return g;
}
// many copies of one mesh in a single draw
function instanced(group, geo, mat, list, shadow = false) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((it, i) => {
    o.position.set(it[0], it[1], it[2]); o.rotation.set(it[4] || 0, it[3] || 0, it[5] || 0, 'YXZ');
    const s = it[6] ?? 1; o.scale.set(it[7] ?? s, it[8] ?? s, it[9] ?? s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = shadow; m.receiveShadow = true; group.add(m);
  return m;
}

// ------------------------------------------------------------------ first-person arenas
// A walled space you can cross in any direction: perimeter doors enemies come through, cover
// scattered across the floor and a few raised platforms with steps up to them. Everything solid is
// a plain box, so the same collision, blood and AI line-of-sight code works everywhere.
export function generateArena(scene, wave = 1, theme = null, opts = {}) {
  if (!THEMES.includes(theme)) theme = THEMES[Math.floor(Math.random() * THEMES.length)];
  const outdoor = OUTDOOR.has(theme), wild = theme === 'forest' || theme === 'jungle';
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // the shape of the place: an open hall, a cross, a ring round a solid core, rooms joined by wide
  // doorways, an L; a long gallery now and then. Size and height vary too.
  const LAYOUTS = theme === 'street' ? ['gallery', 'gallery', 'hall', 'cross', 'ring', 'L']
    : theme === 'backrooms' ? ['rooms', 'rooms', 'hall', 'cross', 'ring'] : ['hall', 'cross', 'ring', 'rooms', 'L', 'gallery'];
  const layout = opts.empty ? 'hall' : pick(LAYOUTS);
  let hx, hz;
  if (layout === 'gallery') { hx = Math.round(R(22, 26)); hz = Math.round(R(8, 10)); }
  else if (opts.empty) { hx = 20; hz = 16; }
  else if (layout === 'hall') { hx = Math.round(R(13, 20)); hz = Math.round(R(11, 17)); }
  else { hx = Math.round(R(17, 23)); hz = Math.round(R(14, 19)); }
  const height = theme === 'backrooms' ? Math.round(R(3.2, 3.8) * 10) / 10 : theme === 'street' ? 14 : theme === 'desert' ? 4.6
    : wild ? 9 : Math.round(R(6.5, 11) * 2) / 2;
  const group = new THREE.Group(); scene.add(group);
  group.add(new THREE.Object3D());
  const boxes = [];
  const add = boxAdder(group, boxes);
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
  // an invisible collision box with something else drawn in its place
  const ghost = (cx, cz, w, h, d, y0 = 0, flags = {}) => { const b = add(cx, cz, w, h, d, ghostMat, y0, flags); b.mesh.visible = false; return b; };
  const ghostMat = new THREE.MeshBasicMaterial();
  const mesh = (geo, mat, x, y, z, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; group.add(m); return m; };

  // ---- sky (or the dark), fog
  const SKY = {
    facility: [null, 0x0b0c0f, 26, 70], backrooms: [null, 0x5a4e2a, 8, 38],
    forest: [['#6f8eaa', '#c2cbc6'], 0xb4beb9, 22, 80], jungle: [['#86a090', '#a6b49c'], 0x8c9a80, 9, 46],
    desert: [['#5e92c6', '#e4d8c4'], 0xdcd0bb, 40, 125], street: [['#56616f', '#9aa0a5'], 0x8b9096, 26, 95],
  }[theme];
  scene.background = SKY[0] ? skyTex(...SKY[0]) : new THREE.Color(SKY[1]);
  scene.fog = new THREE.Fog(SKY[1], SKY[2], SKY[3]);

  // ---- shell: floor, four walls, a ceiling indoors
  let ft, ftTile = 0;   // (ftTile: metres per repeat of the floor texture; blood soaking into it follows its weave)
  if (theme === 'street') ft = streetFloorTex(hx, hz);
  else {
    const [mk, m] = { facility: [() => concreteTexture(256, '#5a5e61', true), 2.5], backrooms: [carpetTex, 2], forest: [grassTex, 3], jungle: [litterTex, 3], desert: [sandTex, 4] }[theme];
    ft = theme === 'facility' ? mk() : mk().clone(); ft.repeat.set(hx * 2 / m, hz * 2 / m); ft.needsUpdate = true; ftTile = m;
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2), std({ map: ft, roughness: theme === 'street' ? 0.85 : 0.95 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.userData.deform = theme === 'desert'; group.add(floor);
  const wt = concreteTexture(256, '#454c53', false, 6);
  // the wall material for a stretch of wall this long: per theme, sized so the texture isn't stretched
  const wallMat = (len, k = 0) => {
    let t, u, v;
    if (theme === 'facility') { t = wt; u = len / 4; v = height / 4; }
    else if (theme === 'backrooms') { t = wallpaperTex(); u = len / 1.6; v = height / 3.2; }
    else if (wild) { t = treelineTex(theme === 'jungle'); u = len / 8; v = 1; }
    else if (theme === 'desert') { t = adobeTex(); u = len / 4; v = height / 4; }
    else { t = facadeTex(k % 4); u = len / 16; v = 1; }
    t = t.clone(); t.repeat.set(u, v); t.offset.x = rnd(); t.needsUpdate = true;
    const m = std({ map: t, roughness: 0.95 });
    m.userData.resist = theme === 'backrooms' ? 70 : theme === 'facility' ? 220 : theme === 'desert' ? 180 : wild ? 2000 : 400;   // (drywall, block partition, adobe, the treeline, brick)
    return m;
  };
  let wallK = Math.floor(rnd() * 4);
  for (const [w, d, x, z] of [[hx * 2 + 1, 0.5, 0, -hz - 0.25], [hx * 2 + 1, 0.5, 0, hz + 0.25], [0.5, hz * 2 + 1, -hx - 0.25, 0], [0.5, hz * 2 + 1, hx + 0.25, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), wallMat(Math.max(w, d), wallK++)); m.position.set(x, height / 2, z); m.receiveShadow = true; group.add(m);
  }
  const beamMat = std({ color: theme === 'backrooms' ? 0x8a8266 : 0x23262a, roughness: 0.8 });
  if (!outdoor) {
    const cm = theme === 'backrooms' ? (() => { const t = ceilTileTex().clone(); t.repeat.set(hx * 2 / 1.2, hz * 2 / 1.2); t.needsUpdate = true; return std({ map: t, roughness: 1 }); })()
      : std({ color: 0x15171a, roughness: 1 });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2 + 1, hz * 2 + 1), cm);
    ceil.rotation.x = Math.PI / 2; ceil.position.y = height; group.add(ceil);
  }
  if (theme === 'facility') {
    for (let x = -hx + 3; x < hx; x += 6) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, hz * 2), beamMat); b.position.set(x, height - 0.25, 0); group.add(b); }
    const stripeMat = std({ color: 0x6b5a2a, roughness: 0.8 });
    for (const [w, d, x, z] of [[hx * 2, 0.02, 0, -hz + 0.01], [hx * 2, 0.02, 0, hz - 0.01], [0.02, hz * 2, -hx + 0.01, 0], [0.02, hz * 2, hx - 0.01, 0]]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), stripeMat); s.position.set(x, 0.11, z); group.add(s);
    }
  }
  if (theme === 'backrooms') {   // the skirting board, dirty
    const sk = std({ color: 0x6e6238, roughness: 0.8 });
    for (const [w, d, x, z] of [[hx * 2, 0.03, 0, -hz + 0.015], [hx * 2, 0.03, 0, hz - 0.015], [0.03, hz * 2, -hx + 0.015, 0], [0.03, hz * 2, hx - 0.015, 0]]) mesh(new THREE.BoxGeometry(w, 0.12, d), sk, x, 0.06, z, false);
  }

  // ---- solid mass inside the shell (full height): what gives each layout its shape
  const solids = [];   // footprints {x0,x1,z0,z1}
  const nav = [];      // waypoints for getting round them (see ArenaBrain)
  const solid = (x0, x1, z0, z1) => {
    if (x1 - x0 < 0.3 || z1 - z0 < 0.3) return;
    const w = x1 - x0, d = z1 - z0;
    add((x0 + x1) / 2, (z0 + z1) / 2, w, height, d, wallMat(Math.max(w, d), wallK++));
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
  const doorMat = std({ color: { facility: 0x15171a, backrooms: 0x0c0a05, forest: 0x0e130a, jungle: 0x0b1208, desert: 0x5a3d22, street: 0x241b15 }[theme], roughness: 0.6, metalness: theme === 'facility' ? 0.4 : 0 });
  const frameMat = std({ color: theme === 'desert' ? 0x8a6a48 : theme === 'backrooms' ? 0x9a8a50 : 0x3a3530, roughness: 0.8 });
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
      // in the woods a door is a dark gap in the trees, wider and taller
      const dw = wild ? 2.2 : 1.6, dh = wild ? 3.4 : 2.6;
      const d = new THREE.Mesh(new THREE.BoxGeometry(side < 2 ? dw : 0.1, dh, side < 2 ? 0.1 : dw), doorMat);
      d.position.set(x, dh / 2, z); group.add(d);
      if (!wild && theme !== 'facility') {   // a frame round it
        const fr = new THREE.Mesh(new THREE.BoxGeometry(side < 2 ? dw + 0.24 : 0.06, dh + 0.12, side < 2 ? 0.06 : dw + 0.24), frameMat);
        fr.position.set(x - (side < 2 ? 0 : Math.sign(x) * 0.03), (dh + 0.12) / 2, z - (side < 2 ? Math.sign(z) * 0.03 : 0)); group.add(fr);
      }
      spawns.push(sp); n++;
    }
  }

  // ---- light: a soft fill and a key light for shadows (the sun, outside), lamps where there are any
  const LIGHT = {
    facility: [0x9fb2cc, 0x2a221c, 1.1, 0xdfe8ff, 1.5], backrooms: [0xfff2c4, 0xb09a5c, 1.6, 0xfff0c0, 0.35],
    forest: [0xc4d4e2, 0x3a3a20, 1.35, 0xfff0d8, 2.5], jungle: [0xbcd6ac, 0x28301a, 1.15, 0xfff2c8, 2.0],
    desert: [0xe6eef6, 0x9a7a52, 1.45, 0xfff0d0, 3.3], street: [0xaab4c4, 0x2a2622, 1.0, 0xdfe6f0, 1.15],
  }[theme];
  group.add(new THREE.HemisphereLight(LIGHT[0], LIGHT[1], LIGHT[2]));
  const key = new THREE.DirectionalLight(LIGHT[3], LIGHT[4]);
  key.position.set(outdoor ? -14 : -8, 30, outdoor ? 16 : 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera; sc.left = -Math.max(hx, hz) - 3; sc.right = -sc.left; sc.top = -sc.left; sc.bottom = sc.left; sc.near = 1; sc.far = 80;
  sc.updateProjectionMatrix();
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.04;
  key.target.position.set(0, 0, 0); group.add(key); group.add(key.target);
  const lamps = [];
  if (theme === 'facility' || theme === 'backrooms') {
    const br = theme === 'backrooms', step = br ? 4.8 : 9;
    const fixMat = new THREE.MeshBasicMaterial({ color: br ? 0xfff3d0 : 0xffe0b0, fog: !br });
    if (br) fixMat.color.multiplyScalar(4);   // (brighter than the ceiling round it, which the lamps light hard)
    for (let x = -hx + step / 2; x < hx; x += step) for (let z = -hz + step / 2; z < hz; z += step) {
      if (inSolid(x, z, 0.5)) continue;
      const l = new THREE.PointLight(br ? 0xfff0c8 : 0xffb26b, br ? 6 : 14, br ? 10 : 14, 1.6);
      l.position.set(x, height - (br ? 1.1 : 0.9), z); group.add(l);
      const fix = new THREE.Mesh(br ? new THREE.BoxGeometry(1.2, 0.05, 0.6) : new THREE.BoxGeometry(1.2, 0.08, 0.3), fixMat);
      fix.position.set(x, height - (br ? 0.05 : 0.55), z); group.add(fix);
      lamps.push({ l, base: br ? 6 : 14, flick: Math.random() < (br ? 0.18 : 0.3) });
    }
  }

  // ---- materials for cover and structures
  const crateCols = { facility: [0x6d6150, 0x5d5a4c, 0x4f5a4a], forest: [0x4d5234, 0x565a3a, 0x454a30], jungle: [0x6a5236, 0x5e4a30, 0x4e5634], desert: [0x8a6e48, 0x7c6440, 0x6e5a3e] }[theme] || [0x6d6150, 0x5d5a4c, 0x4f5a4a];
  const crateMats = crateCols.map(c => std({ color: c, roughness: 0.85 }));
  const blockMat = std({ map: wt, color: 0xb0b6bc });
  const pillarMat = std({ map: wt, color: 0x9aa3ab, roughness: 0.9 });
  const wood = outdoor && theme !== 'street';
  const plank = () => { const t = plankTex().clone(); t.repeat.set(2, 2); t.needsUpdate = true; return t; };
  const deckMat = wood ? std({ map: plank(), roughness: 0.85 }) : std({ map: grateTexture(), roughness: 0.6, metalness: 0.55 });
  const trimMat = wood ? std({ color: 0x4a3826, roughness: 0.85 }) : std({ color: 0x8a6d1c, roughness: 0.6, metalness: 0.4 });
  const legMat = wood ? std({ color: 0x4a3a2a, roughness: 0.9 }) : beamMat;
  const stepMat = wood ? std({ map: plank(), roughness: 0.85 }) : blockMat;
  const barkMat = std({ map: barkTex(), roughness: 1 });
  const stoneMat = std({ map: stoneTex(), roughness: 0.95 });
  // (how hard each is to shoot through, per metre: see Gunfire.trace)
  for (const m of crateMats) m.userData.resist = 60;
  blockMat.userData.resist = 900; pillarMat.userData.resist = 900; stoneMat.userData.resist = 700;
  deckMat.userData.resist = wood ? 60 : 260; trimMat.userData.resist = wood ? 60 : 260;
  if (stepMat !== blockMat) stepMat.userData.resist = 60;
  const rockMat = std({ map: stoneTex(), color: 0xb4b4aa, roughness: 0.95, flatShading: true }); rockMat.userData.resist = 1500;
  const leafMats = (wild ? (theme === 'jungle' ? [0x2f5a24, 0x3b6a2a, 0x27481c] : [0x23361c, 0x2c4222, 0x1f2e18]) : [0x5a6a30]).map(c => std({ color: c, roughness: 1, flatShading: true }));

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
    if (opts.empty) return false;   // (the experimental room: nothing but what's set out below)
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
  const spot = (cx, cz, W, D, y, m = 0.3) => spots.push({ x0: cx - W / 2 + m, x1: cx + W / 2 - m, z0: cz - D / 2 + m, z1: cz + D / 2 - m, y });

  // ---- street furniture first, along the pavements, so the cover keeps clear of it
  if (theme === 'street') {
    const poleMat = std({ color: 0x2a3a30, roughness: 0.6, metalness: 0.5 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    for (const sz of [-1, 1]) for (let x = -hx + 5; x < hx - 3; x += 11) {
      const z = sz * (hz - 0.7);
      if (inSolid(x, z, 0.8) || spawns.some(s => Math.hypot(s.x - x, s.z - z) < 2.4)) continue;
      add(x, z, 0.18, 6.2, 0.18, poleMat);
      mesh(new THREE.BoxGeometry(0.12, 0.12, 1.4), poleMat, x, 6.1, z - sz * 0.6);
      mesh(new THREE.BoxGeometry(0.36, 0.1, 0.5), headMat, x, 6.02, z - sz * 1.2, false);
      const l = new THREE.PointLight(0xffc27a, 16, 17, 1.5); l.position.set(x, 5.8, z - sz * 1.3); group.add(l);
      lamps.push({ l, base: 16, flick: Math.random() < 0.15 });
      placed.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 });
    }
    // fire hydrants on the kerb
    const red = std({ color: pick([0xb3261e, 0xc9a01e]), roughness: 0.6 }), cap = std({ color: 0xd8d4c8, roughness: 0.6 });
    for (let i = 0; i < 3; i++) {
      const sz = rnd() < 0.5 ? -1 : 1, x = R(-hx + 3, hx - 3), z = sz * (hz - 1.6);
      if (inSolid(x, z, 0.6) || placed.some(p => x > p.x0 - 0.6 && x < p.x1 + 0.6 && z > p.z0 - 0.6 && z < p.z1 + 0.6) || spawns.some(s => Math.hypot(s.x - x, s.z - z) < 2.4)) continue;
      ghost(x, z, 0.32, 0.75, 0.32);
      mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.62, 10), red, x, 0.31, z);
      mesh(new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), red, x, 0.62, z);
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 8), cap, x, 0.44, z).rotation.z = Math.PI / 2;
      placed.push({ x0: x - 0.3, x1: x + 0.3, z0: z - 0.3, z1: z + 0.3 });
    }
  }

  // ---- raised platforms: a deck on legs with a flight of steps up one side (not under a low ceiling)
  if (outdoor || height > 5) {
    const nPlat = 1 + Math.floor(Math.random() * 2) + (hx > 17 ? 1 : 0);
    for (let i = 0; i < nPlat; i++) {
      const y = R(1.8, outdoor ? 2.6 : Math.min(2.6, height - 2.2)), w = R(4, 6.5), d = R(3, 4.5);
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
          const leg = new THREE.Mesh(new THREE.BoxGeometry(wood ? 0.22 : 0.16, y - 0.25, wood ? 0.22 : 0.16), legMat);
          leg.position.set(px + lx * (pw / 2 - 0.15), (y - 0.25) / 2, pz + lz * (pd / 2 - 0.15)); leg.castShadow = true; group.add(leg);
          ghost(px + lx * (pw / 2 - 0.15), pz + lz * (pd / 2 - 0.15), wood ? 0.22 : 0.16, y - 0.25, wood ? 0.22 : 0.16);
        }
        // steps: 0.3 m risers filled down to the floor, built out from the deck edge so the top step
        // butts right up against it (the last rise is onto the deck itself); treads share the 3 m run
        const nSteps = Math.ceil(y / 0.3), rise = y / nSteps, tread = Math.min(0.5, 3.0 / (nSteps - 1));
        for (let k = 0; k < nSteps - 1; k++) {
          const h = rise * (k + 1), off = pc + s * (pLen / 2 + tread * (nSteps - 1.5 - k));
          const [sx, sz] = P(off, 0);
          add(sx, sz, along === 'x' ? tread : wid * 0.6, h, along === 'x' ? wid * 0.6 : tread, stepMat, 0, { stair: true });
        }
        spots.push({ x0: px - pw / 2 + 0.4, x1: px + pw / 2 - 0.4, z0: pz - pd / 2 + 0.4, z1: pz + pd / 2 - 0.4, y });
      }, 2.2);
    }
  }

  // ---- big hard cover you can't see over: pillars, trees, kiosks, partition walls
  const treeDefs = [];   // the trunks that chip (see Fixtures.buildTrees)
  const trees = [];   // [x, z, scale] of every tree, for the canopy (drawn instanced below)
  const palms = [];
  const pillar = (cx, cz) => {
    if (theme === 'facility') add(cx, cz, 0.9, height, 0.9, pillarMat);
    else if (theme === 'backrooms') add(cx, cz, 0.7, height, 0.7, wallMat(0.7));
    else if (wild && (theme === 'forest' || rnd() < 0.6)) {
      // the trunk: up to head height and a bit it's a ring of bark-and-wood chunks round a core that can
      // be shot away (Fixtures builds those); above, one piece
      const gb = ghost(cx, cz, 0.8, height, 0.8), TH = height + 4, CH = 2.6, rAt = (y) => 0.46 - 0.12 * y / TH;
      mesh(new THREE.CylinderGeometry(0.34, rAt(CH), TH - CH, 10), barkMat, cx, CH + (TH - CH) / 2, cz);
      treeDefs.push({ x: cx, z: cz, h: CH, r0: 0.46, r1: rAt(CH), box: gb });
      if (theme === 'jungle') for (let k = 0; k < 4; k++) {   // buttress roots
        const a = k * Math.PI / 2 + rnd() * 0.6, r = mesh(new THREE.BoxGeometry(0.12, 1.1, 0.9), barkMat, cx + Math.sin(a) * 0.55, 0.5, cz + Math.cos(a) * 0.55);
        r.rotation.y = a; r.rotation.x = 0.0;
      }
      trees.push([cx, cz, 1.25, true]);
    } else if (theme === 'jungle') {   // a broken temple column, mossy
      const h = R(3.2, 4.5); add(cx, cz, 0.9, h, 0.9, stoneMat);
      mesh(new THREE.BoxGeometry(1.15, 0.3, 1.15), stoneMat, cx, h + 0.15, cz);
    } else if (theme === 'desert') {
      if (rnd() < 0.5) { ghost(cx, cz, 0.6, 7, 0.6); palms.push([cx, cz, R(0.9, 1.2)]); }
      else { add(cx, cz, 0.9, height, 0.9, wallMat(0.9)); mesh(new THREE.BoxGeometry(1.1, 0.25, 1.1), std({ color: 0x8a6a48 }), cx, height - 0.1, cz); }
    } else {   // street: a newsstand or a phone booth
      if (rnd() < 0.55) {
        const kc = std({ color: pick([0x2d4a3a, 0x3a3f46, 0x5a2a22]), roughness: 0.7 });
        add(cx, cz, 1.7, 2.5, 1.5, kc);
        mesh(new THREE.BoxGeometry(2.1, 0.12, 1.9), std({ color: 0x1e2022, roughness: 0.7 }), cx, 2.56, cz);
        mesh(new THREE.BoxGeometry(1.5, 0.5, 1.52), std({ color: 0xd8cfa8, roughness: 0.8 }), cx, 2.15, cz, false);
      } else {
        add(cx, cz, 0.9, 2.3, 0.9, std({ color: 0x5a5e62, roughness: 0.5, metalness: 0.4 }));
        mesh(new THREE.BoxGeometry(0.92, 0.25, 0.92), std({ color: 0x1d4a7a, roughness: 0.6 }), cx, 2.18, cz, false);
      }
    }
  };
  for (let i = 0, n = 2 + Math.floor(Math.random() * 3) + (wild ? 3 : 0); i < n; i++) tryPlace(theme === 'street' ? 1.7 : 0.9, theme === 'street' ? 1.7 : 0.9, (cx, cz) => pillar(cx, cz), 2.4);
  if (theme === 'backrooms') {   // stretches of wall standing on their own: the place is a maze of them
    for (let i = 0, n = 7 + Math.floor(Math.random() * 5); i < n; i++) {
      const len = R(2.5, 5.5);
      tryPlace(len, 0.2, (cx, cz, W, D) => add(cx, cz, W, height, D, wallMat(Math.max(W, D))), 2.0);
    }
  }

  // ---- chest-high blocks you can mantle onto: concrete, rocks, ruin stones, hescos, cars
  const nBlock = theme === 'backrooms' ? 0 : 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < nBlock; i++) {
    if (theme === 'street') {   // a parked car (or a cab): the body, the cabin on top, wheels under
      tryPlace(4.4, 1.9, (cx, cz, W, Dd) => {
        const along = W > Dd, L = 4.4, Wd = 1.85;
        const col = rnd() < 0.3 ? 0xd9a514 : pick([0x2a2d33, 0x8a8d90, 0x6a1c18, 0x1d3550, 0xc8c8c2, 0x3a4a3a]);
        const paint = std({ color: col, roughness: 0.45, metalness: 0.3 });
        const glass = std({ color: 0x16191d, roughness: 0.15, metalness: 0.5 });
        const dark = std({ color: 0x141414, roughness: 0.9 });
        const S = (a, b) => along ? [a, b] : [b, a];   // (along the car, across it)
        const [bw, bd] = S(L, Wd);
        const body = add(cx, cz, bw, 0.72, bd, paint, 0.28, { deck: true });
        ghost(cx, cz, bw, 0.28, bd);
        mesh(new THREE.BoxGeometry(...(along ? [L - 0.5, 0.2, Wd - 0.2] : [Wd - 0.2, 0.2, L - 0.5])), dark, cx, 0.16, cz, false);
        const off = R(-0.25, 0.1), [ox, oz] = S(off, 0), [cw, cd] = S(2.2, 1.6);
        const cab = add(cx + ox, cz + oz, cw, 0.5, cd, glass, 1.0, { deck: true });
        cab.mesh.material = [glass, glass, paint, glass, glass, glass];
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          const [wx, wz] = S(a * 1.35, b * (Wd / 2 - 0.1));
          const wh = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14), dark, cx + wx, 0.33, cz + wz, false);
          wh.rotation.set(Math.PI / 2, along ? 0 : Math.PI / 2, 0, 'YXZ');
        }
        for (const a of [-1, 1]) {   // headlights and tail lights
          for (const b of [-1, 1]) { const [lx, lz] = S(a * (L / 2 + 0.01), b * 0.62); mesh(new THREE.BoxGeometry(along ? 0.03 : 0.3, 0.12, along ? 0.3 : 0.03), new THREE.MeshBasicMaterial({ color: a > 0 ? 0xe8e4d0 : 0x8a1410 }), cx + lx, 0.8, cz + lz, false); }
        }
        if (col === 0xd9a514) { const [sx, sz] = S(off, 0); mesh(new THREE.BoxGeometry(along ? 0.3 : 0.7, 0.18, along ? 0.7 : 0.3), new THREE.MeshBasicMaterial({ color: 0xf0e2a0 }), cx + sx, 1.59, cz + sz, false); }
        spot(cx, cz, bw, bd, 1.0); spot(cx + ox, cz + oz, cw, cd, 1.5, 0.25);
        void body;
      }, 1.8);
      continue;
    }
    const w = R(1.4, 3), d = R(1, 1.6), h = R(1.2, 1.6);
    tryPlace(w, d, (cx, cz, W, Dd) => {
      const mat = theme === 'facility' ? blockMat : theme === 'jungle' ? stoneMat : theme === 'desert' ? (() => { const t = hescoTex().clone(); t.repeat.set(Math.max(W, Dd) / 1.4, h / 1.4); t.needsUpdate = true; return std({ map: t }); })() : rockMat;
      const b = add(cx, cz, W, h, Dd, mat, 0, { deck: true });
      if (theme === 'forest') { b.mesh.geometry.dispose(); b.mesh.geometry = rockGeo(W, h, Dd); b.vis = false; }   // (lumpy: no flat decals on it)
      spot(cx, cz, W, Dd, h);
    }, 1.8);
  }
  // ---- waist-high cover: barriers, fallen logs, sandbags, jersey barriers
  const nBar = theme === 'backrooms' ? 0 : 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < nBar; i++) {
    const w = R(2.5, 4.5);
    if (wild) {
      tryPlace(w, 0.75, (cx, cz, W, D) => {
        ghost(cx, cz, W, 0.72, D);
        const log = mesh(new THREE.CylinderGeometry(0.36, 0.38, Math.max(W, D), 10), barkMat, cx, 0.36, cz);
        log.rotation.set(0, W > D ? 0 : Math.PI / 2, Math.PI / 2, 'YXZ');
      }, 1.6);
    } else if (theme === 'desert') {
      tryPlace(w, 0.6, (cx, cz, W, D) => { const t = sandbagTex().clone(); t.repeat.set(Math.max(W, D), 1); t.needsUpdate = true; add(cx, cz, W, 1.0, D, std({ map: t, roughness: 1 })); }, 1.6);
    } else if (theme === 'street') {
      tryPlace(w, 0.6, (cx, cz, W, D) => {
        const con = std({ color: 0xa8a59c, roughness: 0.95 });
        ghost(cx, cz, W, 0.9, D);
        const along = W > D;
        mesh(new THREE.BoxGeometry(along ? W : 0.6, 0.3, along ? 0.6 : D), con, cx, 0.15, cz);
        mesh(new THREE.BoxGeometry(along ? W : 0.28, 0.6, along ? 0.28 : D), con, cx, 0.6, cz);
      }, 1.6);
    } else tryPlace(w, 0.35, (cx, cz, W, Dd) => add(cx, cz, W, 1.0, Dd, blockMat), 1.6);
  }
  // ---- small stuff: crate stacks, barrels, dumpsters, office boxes
  const nCrate = theme === 'backrooms' ? Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * 4);
  const drumMat = std({ color: pick([0x3a4a5a, 0x6a2a1e, 0x4a5236]), roughness: 0.6, metalness: 0.3 });
  for (let i = 0; i < nCrate; i++) {
    if (theme === 'street' && rnd() < 0.6) {   // a dumpster
      tryPlace(1.9, 1.15, (cx, cz, W, D) => {
        const m = std({ color: pick([0x2c4a34, 0x24364e, 0x3a3a36]), roughness: 0.7, metalness: 0.3 });
        add(cx, cz, W, 1.15, D, m, 0, { deck: true });
        mesh(new THREE.BoxGeometry(W + 0.06, 0.06, D + 0.06), std({ color: 0x1a1a1a, roughness: 0.6 }), cx, 1.18, cz, false);
        spot(cx, cz, W, D, 1.15);
      }, 1.6);
      continue;
    }
    if (theme === 'desert' && rnd() < 0.5) {   // oil drums
      tryPlace(1.4, 1.4, (cx, cz) => {
        for (let k = 0, n = 2 + Math.floor(rnd() * 2); k < n; k++) {
          const a = k * 2.1 + rnd(), x = cx + Math.sin(a) * 0.35, z = cz + Math.cos(a) * 0.35;
          ghost(x, z, 0.56, 0.9, 0.56, 0, { mat: 'metal' });
          mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.9, 14), drumMat, x, 0.45, z);
        }
      }, 1.6);
      continue;
    }
    const s = theme === 'backrooms' ? R(0.5, 0.7) : R(0.9, 1.3);
    const cm = theme === 'backrooms' ? [std({ color: 0xa08458, roughness: 0.95 })] : crateMats;
    tryPlace(s * 2.2, s * 1.1, (cx, cz, W, Dd) => {
      const along = W > Dd, m = () => cm[Math.floor(Math.random() * cm.length)];
      for (const k of [-1, 1]) add(cx + (along ? k * s * 0.55 : 0), cz + (along ? 0 : k * s * 0.55), s, s, s, m(), 0, { deck: true });
      if (Math.random() < 0.5) add(cx + R(-0.2, 0.2), cz + R(-0.2, 0.2), s * 0.85, s * 0.85, s * 0.85, m(), s, { deck: true });
    }, 1.6);
  }

  // ---- dressing that doesn't block: bushes and grass, scrub, rubbish; and the world past the walls
  const clearOf = (x, z, m) => !placed.some(p => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m)
    && Math.hypot(x - start.x, z - start.z) > 2.5 && !spawns.some(s => Math.hypot(s.x - x, s.z - z) < 2);
  const scatter = (n, m, edge = 0.6) => {
    const out = [];
    for (let i = 0; i < n * 3 && out.length < n; i++) {
      const x = R(-hx + edge, hx - edge), z = R(-hz + edge, hz - edge);
      if (clearOf(x, z, m)) out.push([x, z]);
    }
    return out;
  };
  const icoGeo = new THREE.IcosahedronGeometry(1, 0);
  if (wild) {
    const jungle = theme === 'jungle';
    // bushes (up to the waist: you can hide in them, bullets go straight through)
    for (const [k, lm] of leafMats.entries()) {
      instanced(group, icoGeo, lm, scatter(jungle ? 16 : 10, 0.9).map(([x, z]) => [x, 0.25, z, rnd() * 6, 0, 0, 1, R(0.45, 0.8), R(0.35, 0.65), R(0.45, 0.8)]));
      // tall grass and ferns: thin cones
      instanced(group, new THREE.ConeGeometry(0.06, 1, 4), lm, scatter(jungle ? 90 : 60, 0.4).flatMap(([x, z]) =>
        Array.from({ length: 4 }, () => [x + R(-0.2, 0.2), 0.25, z + R(-0.2, 0.2), rnd() * 6, R(-0.4, 0.4), R(-0.4, 0.4), 1, 1, R(0.4, jungle ? 1.1 : 0.7), 1])));
      void k;
    }
    // the forest past the walls (and over the solid blocks of the layout): trunks and canopy
    const outer = [];
    for (let i = 0; i < 2; i++) {
      const off = 1.5 + i * 3.2;
      for (let x = -hx - off; x <= hx + off; x += R(2.2, 3.4)) { outer.push([x, -hz - off - R(0, 1)]); outer.push([x, hz + off + R(0, 1)]); }
      for (let z = -hz - off; z <= hz + off; z += R(2.2, 3.4)) { outer.push([-hx - off - R(0, 1), z]); outer.push([hx + off + R(0, 1), z]); }
    }
    for (const q of solids) for (let x = q.x0 + 1; x < q.x1 - 0.5; x += 3) for (let z = q.z0 + 1; z < q.z1 - 0.5; z += 3) outer.push([x + R(-0.5, 0.5), z + R(-0.5, 0.5)]);
    for (const [x, z] of outer) trees.push([x, z, R(0.9, 1.35), false]);
    instanced(group, new THREE.CylinderGeometry(0.3, 0.42, 1, 8), barkMat, trees.filter(t => !t[3]).map(([x, z, s]) => [x, height * 0.6 * s, z, 0, 0, 0, 1, s, height * 1.2 * s, s]));
    for (const [k, lm] of leafMats.entries()) {
      const mine = trees.filter((_, i) => i % leafMats.length === k);
      if (jungle) {   // broad flat crowns, layered
        instanced(group, icoGeo, lm, mine.flatMap(([x, z, s]) => [
          [x, height + 2.5 * s, z, rnd() * 6, 0, 0, 1, 3.4 * s, 1.3 * s, 3.4 * s],
          [x + R(-1.5, 1.5), height + 0.6 * s, z + R(-1.5, 1.5), rnd() * 6, 0, 0, 1, 2.4 * s, 1.0 * s, 2.4 * s]]), true);
      } else {        // firs: a stack of cones
        instanced(group, new THREE.ConeGeometry(1, 1, 8), lm, mine.flatMap(([x, z, s]) => [0, 1, 2].map(t =>
          [x, height * 0.42 * s + t * 2.4 * s + 1.6 * s, z, rnd() * 6, 0, 0, 1, (2.5 - t * 0.6) * s, 3.4 * s, (2.5 - t * 0.6) * s])), true);
      }
    }
    if (jungle) {   // vines hanging from the canopy
      const vineMat = std({ color: 0x2b4a1e, roughness: 1 });
      const vines = [];
      for (const [x, z, s, inner] of trees) if (inner || rnd() < 0.3) for (let k = 0; k < 3; k++) { const L = R(2, 5); vines.push([x + R(-1.8, 1.8), height + 1.5 * s - L / 2, z + R(-1.8, 1.8), 0, 0, 0, 1, 1, L, 1]); }
      instanced(group, new THREE.CylinderGeometry(0.025, 0.025, 1, 4), vineMat, vines.filter(v => Math.abs(v[0]) < hx + 1 && Math.abs(v[2]) < hz + 1));
    }
  }
  if (theme === 'desert') {
    const scrubMat = std({ color: 0x6e6a4a, roughness: 1, flatShading: true });
    instanced(group, icoGeo, scrubMat, scatter(14, 0.8).map(([x, z]) => [x, 0.1, z, rnd() * 6, 0, 0, 1, R(0.3, 0.55), R(0.2, 0.35), R(0.3, 0.55)]));
    instanced(group, icoGeo, rockMat, scatter(12, 0.6).map(([x, z]) => [x, 0.05, z, rnd() * 6, rnd(), 0, 1, R(0.12, 0.3), R(0.08, 0.18), R(0.12, 0.3)]));
    // flat-roofed houses and palms beyond the compound wall
    const houses = [];
    for (let i = 0; i < 18; i++) {
      const side = i % 4, t = R(-1, 1), d = R(3, 14);
      const x = side < 2 ? t * hx : (side === 2 ? -hx - d : hx + d), z = side < 2 ? (side === 0 ? -hz - d : hz + d) : t * hz;
      houses.push([x, 0, z, Math.floor(rnd() * 4) * Math.PI / 2, 0, 0, 1, R(4, 8), R(height + 0.5, height + 4), R(4, 8)]);
      if (rnd() < 0.4) palms.push([side < 2 ? x + R(-4, 4) : x, side < 2 ? z : z + R(-4, 4), R(1, 1.4)]);
    }
    const hg = new THREE.BoxGeometry(1, 1, 1); hg.translate(0, 0.5, 0);
    instanced(group, hg, std({ map: adobeTex(), color: 0xd8c8b0, roughness: 1 }), houses);
  }
  if (palms.length) {
    const s = palms;
    instanced(group, new THREE.CylinderGeometry(0.16, 0.26, 1, 8), barkMat, s.map(([x, z, k]) => [x, 3.5 * k, z, 0, 0, 0, 1, k, 7 * k, k]), true);
    const frond = new THREE.BoxGeometry(0.5, 0.04, 2.6); frond.translate(0, 0, 1.3);
    instanced(group, frond, std({ color: 0x4a6a2a, roughness: 1 }), s.flatMap(([x, z, k]) => Array.from({ length: 8 }, (_, i) => [x, 7 * k, z, i * Math.PI / 4 + rnd() * 0.3, 0.35 + rnd() * 0.25, 0, k])), true);
  }
  if (theme === 'street') {
    // rubbish bags heaped against the walls, traffic cones
    const bag = std({ color: 0x141518, roughness: 0.3, metalness: 0.1 });
    const bags = [];
    for (let i = 0; i < 5; i++) {
      const sz = rnd() < 0.5 ? -1 : 1, x = R(-hx + 2, hx - 2), z = sz * (hz - 0.45);
      if (!clearOf(x, z, 0.5)) continue;
      for (let k = 0; k < 4; k++) bags.push([x + R(-0.6, 0.6), 0.22, z - sz * R(0, 0.3), rnd() * 6, 0, 0, 1, R(0.28, 0.38), R(0.22, 0.3), R(0.28, 0.38)]);
    }
    instanced(group, new THREE.SphereGeometry(1, 8, 6), bag, bags);
    instanced(group, new THREE.ConeGeometry(0.16, 0.6, 10), std({ color: 0xe0601a, roughness: 0.6 }), scatter(6, 0.5, 3).map(([x, z]) => [x, 0.3, z]));
    // the city past the roofs
    const towers = [];
    for (let i = 0; i < 26; i++) {
      const side = i % 4, t = R(-1.1, 1.1), d = R(4, 16);
      const x = side < 2 ? t * hx : (side === 2 ? -hx - d : hx + d), z = side < 2 ? (side === 0 ? -hz - d : hz + d) : t * hz;
      towers.push([x, 0, z, 0, 0, 0, 1, R(7, 14), R(height + 3, height + 34), R(7, 14)]);
    }
    const tg = new THREE.BoxGeometry(1, 1, 1); tg.translate(0, 0.5, 0);
    const twt = windowsTex().clone(); twt.repeat.set(2, 3); twt.needsUpdate = true;
    instanced(group, tg, std({ map: twt, roughness: 0.9 }), towers);
    // and a water tower on one of them
    const wtm = std({ color: 0x5a4632, roughness: 1 });
    const tw = towers[Math.floor(rnd() * towers.length)];
    mesh(new THREE.CylinderGeometry(1.6, 1.6, 3, 12), wtm, tw[0], tw[8] + 2.6, tw[2], false);
    mesh(new THREE.ConeGeometry(1.75, 1.2, 12), wtm, tw[0], tw[8] + 4.7, tw[2], false);
  }

  if (opts.empty) {
    // the experimental room's fixtures: a wall standing on its own (both sides to shoot blood onto),
    // a chest-high block, a waist-high barrier, and a deck with steps up to it
    add(-8, -4, 6, 3.2, 0.4, wallMat(6, 1));
    add(4, -6, 1.6, 1.15, 1.6, blockMat);
    add(-2, 3, 3, 0.8, 0.5, blockMat);
    const b = add(10, -9, 5, 0.25, 4, deckMat, 2.05, { deck: true });
    b.mesh.material = [trimMat, trimMat, deckMat, deckMat, trimMat, trimMat];
    for (const [lx, lz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { mesh(new THREE.BoxGeometry(0.16, 2.05, 0.16), legMat, 10 + lx * 2.35, 1.025, -9 + lz * 1.85); ghost(10 + lx * 2.35, -9 + lz * 1.85, 0.16, 2.05, 0.16); }
    for (let k = 0; k < 7; k++) add(7.33 - k * 0.32, -9, 0.32, 0.3 * (7 - k), 1.6, stepMat, 0, { stair: true });
    spot(10, -9, 5, 4, 2.3);
  }

  // ---- things to shoot that burst: paper and pots on the blocks and crates, extinguishers by the walls
  const props = [];
  {
    const tops = boxes.filter(b => b.deck && !b.stair && b.max.y > 0.6 && b.max.y < 1.4 && b.max.x - b.min.x > 0.6 && b.max.z - b.min.z > 0.5);
    // (only indoors: out in the open there's nothing set down on anything. What it is goes with the place)
    const CLUTTER = { facility: [['paper', 0.45], ['monitor', 0.35], ['bottle', 0.2]], backrooms: [['paper', 0.55], ['bottle', 0.45]] }[theme];
    const pickC = () => { let q = Math.random(); for (const [k, w] of CLUTTER) { if ((q -= w) < 0) return k; } return CLUTTER[0][0]; };
    if (CLUTTER && !opts.empty) for (const b of tops) if (Math.random() < 0.3) props.push({ kind: pickC(), x: R(b.min.x + 0.3, b.max.x - 0.3), y: b.max.y, z: R(b.min.z + 0.25, b.max.z - 0.25), ry: R(0, 6.3), s: 0.7 });
    if (!outdoor) for (let i = 0, n = opts.empty ? 4 : 2 + Math.floor(Math.random() * 3); i < n; i++) {
      for (let tries = 0; tries < 20; tries++) {
        const side = Math.floor(Math.random() * 4), x = side < 2 ? R(-hx + 1, hx - 1) : (side === 2 ? -hx + 0.2 : hx - 0.2), z = side < 2 ? (side === 0 ? -hz + 0.2 : hz - 0.2) : R(-hz + 1, hz - 1);
        if (inSolid(x, z, 0.4) || props.some(p => Math.hypot(p.x - x, p.z - z) < 3) || boxes.some(b => x > b.min.x - 0.3 && x < b.max.x + 0.3 && z > b.min.z - 0.3 && z < b.max.z + 0.3 && b.min.y < 0.6)) continue;
        props.push({ kind: 'ext', x, y: 0, z, ry: R(0, 6.3) }); break;
      }
    }
    if (opts.empty) props.push({ kind: 'paper', x: 4, y: 1.15, z: -6, ry: 0.3, n: 3 }, { kind: 'pot', x: -2.8, y: 0.8, z: 3, ry: 0, s: 0.8 }, { kind: 'ext', x: 2, y: 0, z: -9.5, ry: 0 });
  }
  const env = new Env(hx, hz, height, boxes);
  env.props = props; env.trees = treeDefs; env.barkMat = barkMat;
  env.arena = true;
  env.theme = theme; env.softGround = theme === 'desert' ? 1 : 0; env.outdoor = outdoor; env.floorTex = ft; env.floorTile = ftTile;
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

// shared with the open map (world.js)
export { grassTex, litterTex, canvasTex, grain, blots, tex, sandTex, adobeTex, plankTex, stoneTex, sandbagTex, hescoTex, barkTex, concreteTexture, rockGeo, skyTex };
