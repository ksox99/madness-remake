// Cars that don't go anywhere, and look it: up on cinder blocks with the wheels gone, rusted out on
// flat tyres with the glass out, or burnt to the frame on bare rims. Built from the real car models
// (vehicles.js), so they're the same cars you drive, only finished.
import * as THREE from 'three';
import { buildCar, CAR_PAINT } from './vehicles.js';

const RUST = new THREE.Color(0x6a3a22), CHAR = new THREE.Color(0x1a1612);
const blockMat = new THREE.MeshStandardMaterial({ color: 0x8a8a84, roughness: 1 });
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 1, metalness: 0.2 });
const blockGeo = new THREE.BoxGeometry(0.4, 0.2, 0.2);

// kind: 'blocks' | 'rust' | 'burnt'. (x, y, z): where it stands on the ground; yaw: which way the nose
// points. B (the world's Builder): its collision goes in there. Returns the mesh.
export function wreckCar(group, B, x, y, z, yaw, kind, rnd = Math.random, ground = null) {
  const style = rnd() < 0.5 ? 'suv' : 'sedan';
  const paint = CAR_PAINT[Math.floor(rnd() * CAR_PAINT.length)];
  const built = buildCar(paint, style), m = built.root;
  // the paint gone: faded and rusting, rust all over, or burnt black
  const seen = new Map();
  m.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const out = mats.map(mt => {
      if (seen.has(mt)) return seen.get(mt);
      const c = mt.clone(); if (c.emissive) c.emissive.setHex(0);
      if (kind === 'burnt') { c.color.copy(CHAR).offsetHSL(0, 0, rnd() * 0.04); c.roughness = 1; c.metalness = 0.1; }
      else if (kind === 'rust') { c.color.lerp(RUST, 0.72 + rnd() * 0.22); c.roughness = 1; c.metalness = 0.1; }
      else { c.color.lerp(new THREE.Color(0x8a8378), 0.35); c.roughness = Math.max(c.roughness, 0.8); }
      seen.set(mt, c); return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  // the glass: gone from a rusted one now and then, all of it from a burnt one
  for (const p of built.panes || []) if (kind === 'burnt' || (kind === 'rust' && rnd() < 0.6)) p.visible = false;
  const W = [[0.74, 1.32], [-0.74, 1.32], [0.74, -1.3], [-0.74, -1.3]];
  let lift;
  if (kind === 'blocks') {
    // up on blocks: two or three high under each corner, the wheels off (one leant against it)
    lift = 0.78;
    for (const [wx, wz] of W) {
      const n = 3;
      for (let i = 0; i < n; i++) { const b = new THREE.Mesh(blockGeo, blockMat); b.position.set(wx, -lift + 0.1 + i * 0.2, wz); b.rotation.y = (i % 2) * Math.PI / 2 + (rnd() - 0.5) * 0.2; b.castShadow = true; m.add(b); }
    }
    if (rnd() < 0.6) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 14), tyreMat); t.rotation.z = Math.PI / 2 - 0.25; t.position.set(1.15, -lift + 0.34, 0.2); m.add(t); }
  } else if (kind === 'rust') {
    // sat down on flat tyres, leaning on the flattest
    lift = 0.5;
    for (const [wx, wz] of W) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), tyreMat); t.rotation.z = Math.PI / 2; t.scale.set(0.55, 1, 1); t.position.set(wx, -lift + 0.19, wz); m.add(t); }
    m.rotation.z = (rnd() - 0.5) * 0.06;
  } else {
    // down on its bare rims
    lift = 0.42;
    for (const [wx, wz] of W) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 10), rimMat); t.rotation.z = Math.PI / 2; t.position.set(wx, -lift + 0.25, wz); m.add(t); }
  }
  mergeByMaterial(m);
  m.position.set(x, y + lift, z); m.rotation.y = yaw;
  // on a slope: sat down on it, the nose and the sides following the ground under the wheels
  if (ground) {
    const c = Math.cos(yaw), s = Math.sin(yaw), h = W.map(([wx, wz]) => ground(x + wx * c + wz * s, z - wx * s + wz * c));
    const hf = (h[0] + h[1]) / 2, hb = (h[2] + h[3]) / 2, hr = (h[0] + h[2]) / 2, hl = (h[1] + h[3]) / 2;
    m.rotation.order = 'YXZ'; m.rotation.x = -Math.atan2(hf - hb, 2.62); m.rotation.z += Math.atan2(hr - hl, 1.48);
    m.position.y = (h[0] + h[1] + h[2] + h[3]) / 4 + lift - 0.03;
  }
  group.add(m);
  // its collision: a box round it (squared to the nearest quarter turn)
  const along = Math.abs(Math.sin(yaw)) > 0.7, hx = along ? 2.25 : 0.9, hz = along ? 0.9 : 2.25;
  if (B) {
    B.ghostW(x - hx, y, z - hz, x + hx, y + lift + 0.45, z + hz, { mat: 'paint', resist: 150, deck: true });
    B.ghostW(x - hx * (along ? 0.6 : 1), y + lift + 0.45, z - hz * (along ? 1 : 0.6), x + hx * (along ? 0.6 : 1), y + lift + 1.1, z + hz * (along ? 1 : 0.6), { mat: 'paint', resist: 150, deck: true });
  }
  return m;
}

// a thing that never moves, put together from dozens of little meshes: one mesh per material (a
// wreck goes from forty-odd draws to about ten)
export function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), by = new Map();
  root.traverse(o => { if (o.isMesh && o.visible && !Array.isArray(o.material)) { const l = by.get(o.material) || []; l.push(o); by.set(o.material, l); } });
  const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const o of [...root.children]) root.remove(o);
  for (const [mat, list] of by) {
    const P = [], N = [], U = [];
    for (const o of list) {
      m4.multiplyMatrices(inv, o.matrixWorld); n3.getNormalMatrix(m4);
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
      for (let i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(m4); P.push(v.x, v.y, v.z);
        if (na) { v.fromBufferAttribute(na, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z); } else N.push(0, 1, 0);
        if (ua) U.push(ua.getX(i), ua.getY(i)); else U.push(0, 0);
      }
      if (g !== o.geometry) g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh);
  }
}
