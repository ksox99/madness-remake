// The stage: a long concrete hall seen from the side. Gameplay happens in a lane around z=0;
// the back wall catches blood, background props give depth.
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

export function buildLevel(scene) {
  const hx = 28, hz = 2.2, height = 5;
  scene.background = new THREE.Color(0x0b0c0f);
  scene.fog = new THREE.Fog(0x0b0c0f, 18, 40);

  const ft = concreteTexture(256, '#5a5e61', true);
  ft.repeat.set(hx * 2 / 2.5, hz * 2 / 2.5);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2 + 4, hz * 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);
  // a darker strip of floor in front so the lane edge reads
  const lip = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 4, 0.6, 1.2), new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 1 }));
  lip.position.set(0, -0.3, hz + 0.6); scene.add(lip);

  const wt = concreteTexture(256, '#454c53', false, 6);
  wt.repeat.set(hx * 2 / 4, height / 4);
  const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.95 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 1, height, 0.5), wallMat);
  back.position.set(0, height / 2, -hz - 0.25); back.receiveShadow = true; scene.add(back);
  const endT = wt.clone(); endT.repeat.set(1, 1);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, height, hz * 2 + 1), new THREE.MeshStandardMaterial({ map: endT, roughness: 0.95 }));
    e.position.set(sx * (hx + 0.25), height / 2, 0); e.receiveShadow = true; scene.add(e);
  }
  // ceiling beams for framing
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.8 });
  for (let x = -hx; x <= hx; x += 6) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, hz * 2 + 0.5), beamMat);
    b.position.set(x, height - 0.25, 0); scene.add(b);
  }
  // hazard stripe at the base of the back wall
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, 0.22, 0.02), new THREE.MeshStandardMaterial({ color: 0x6b5a2a, roughness: 0.8 }));
  stripe.position.set(0, 0.11, -hz + 0.01); scene.add(stripe);
  // doors at each end (where enemies come from)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.6, metalness: 0.4 });
  for (const sx of [-1, 1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 1.6), doorMat);
    d.position.set(sx * (hx - 0.04), 1.3, -0.6); scene.add(d);
  }

  // background props, out of the lane but close enough to catch blood
  const boxes = [];
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x6d6150, roughness: 0.85 });
  const pillarMat = new THREE.MeshStandardMaterial({ map: wt, color: 0x9aa3ab, roughness: 0.9 });
  const add = (cx, cz, w, h, d, mat, y0 = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(cx, y0 + h / 2, cz); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    boxes.push({ min: new THREE.Vector3(cx - w / 2, y0, cz - d / 2), max: new THREE.Vector3(cx + w / 2, y0 + h, cz + d / 2) });
  };
  for (let x = -24; x <= 24; x += 12) add(x, -hz + 0.45, 0.9, height, 0.9, pillarMat);
  add(-17, -1.55, 1.2, 1.2, 1.1, crateMat);
  add(-15.8, -1.6, 1.0, 1.0, 1.0, crateMat);
  add(-16.6, -1.6, 0.9, 0.9, 0.9, crateMat, 1.2);
  add(5, -1.6, 1.3, 1.0, 1.0, crateMat);
  add(19, -1.55, 1.2, 1.6, 1.1, crateMat);

  scene.add(new THREE.HemisphereLight(0x9fb2cc, 0x2a221c, 1.1));
  const key = new THREE.DirectionalLight(0xdfe8ff, 1.7);
  key.position.set(-6, 14, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 1024);
  const sc = key.shadow.camera; sc.left = -hx - 2; sc.right = hx + 2; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 50;
  key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
  key.target.position.set(0, 0, 0);
  scene.add(key); scene.add(key.target);
  const lamps = [];
  for (let x = -21; x <= 21; x += 10.5) {
    const l = new THREE.PointLight(0xffb26b, 14, 12, 1.6);
    l.position.set(x, 4.2, 0.5);
    scene.add(l);
    const fix = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe0b0 }));
    fix.position.set(x, 4.65, 0.5); scene.add(fix);
    lamps.push({ l, base: 14, flick: Math.random() < 0.4 });
  }

  const env = new Env(hx, hz, height, boxes);
  env.spawns = [new THREE.Vector3(-hx + 0.8, 0, -0.6), new THREE.Vector3(hx - 0.8, 0, -0.6)];
  env.lamps = lamps;
  return env;
}
