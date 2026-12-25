// The moving and breaking parts of buildings: glass in the windows (one shot, a kick or a body
// through it and it's gone in a shower of shards) and doors on hinges (walk into one and it swings
// open away from you; F shuts it or kicks it open). The level lays them out (env.panes, env.doors:
// see world.js house()); this makes their meshes and runs them.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const DOOR_T = 0.05;   // a door's thickness

// a hole shot in a door: dark in the middle, a ring of torn pale wood round it
let _holeMat = null;
function holeMat() {
  if (_holeMat) return _holeMat;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 14 + Math.random() * 14; x.strokeStyle = `rgba(${190 + Math.random() * 40},${150 + Math.random() * 30},${100 + Math.random() * 30},0.85)`; x.lineWidth = 2 + Math.random() * 3; x.beginPath(); x.moveTo(32, 32); x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); x.stroke(); }
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 12); g.addColorStop(0, 'rgba(8,5,3,1)'); g.addColorStop(0.75, 'rgba(25,15,8,1)'); g.addColorStop(1, 'rgba(40,25,12,0)');
  x.fillStyle = g; x.beginPath(); x.arc(32, 32, 12, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return (_holeMat = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
}

// boxes and the like into one geometry: [geometry, x, y, z] each, moved there and joined
function mergeGeos(list) {
  const parts = list.map(([g, x, y, z]) => { const n = g.index ? g.toNonIndexed() : g; n.translate(x, y, z); return n; });
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    if (!parts.every(g => g.attributes[name])) continue;
    const sz = parts[0].attributes[name].itemSize, arr = new Float32Array(parts.reduce((a, g) => a + g.attributes[name].count * sz, 0));
    let o = 0; for (const g of parts) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, sz));
  }
  out.computeBoundingSphere(); return out;
}

export class Fixtures {
  constructor(game, env) {
    this.game = game; this.env = env;
    this.panes = env.panes || []; this.doors = env.doors || []; this.props = [];
    const grp = env.group;
    // ---- the glass: every pane one instance of a unit box, scaled to it
    if (this.panes.length) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.04, metalness: 0.5, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
      const mesh = this.paneMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.panes.length);
      mesh.renderOrder = 3;   // (glass: after the craters and decals behind it)
      this.panes.forEach((pn, i) => {
        const b = pn.box; pn.i = i;
        _m.compose(_p.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2), _q.identity(), _s.set(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z));
        mesh.setMatrixAt(i, _m);
        b.pane = pn;
      });
      mesh.computeBoundingSphere();
      grp.add(mesh);
    }
    if (env.props?.length) this.buildProps(env.props);
    this.trees = env.trees || []; if (this.trees.length) this.buildTrees();
    // ---- the doors: a slab of planks on a pivot at its hinge, a knob
    if (this.doors.length) {
      const dm = env.doorMat || new THREE.MeshStandardMaterial({ color: 0x5a3d22, roughness: 0.8 });
      const km = new THREE.MeshStandardMaterial({ color: 0x8a7a50, roughness: 0.35, metalness: 0.8 });
      for (const D of this.doors) {
        // (the slab and its two cross rails one mesh, the two knobs another: two draws a door, not five)
        const piv = new THREE.Group();
        const slab = new THREE.Mesh(mergeGeos([[new THREE.BoxGeometry(D.W, D.H, DOOR_T), D.W / 2, D.H / 2, 0], ...[0.45, D.H - 0.45].map(y => [new THREE.BoxGeometry(D.W - 0.1, 0.12, DOOR_T + 0.02), D.W / 2, y, 0])]), dm);
        slab.castShadow = true; slab.receiveShadow = true; piv.add(slab);
        D.parts = [slab]; D.mat = dm;
        const kn = new THREE.Mesh(mergeGeos([-1, 1].map(z => [new THREE.SphereGeometry(0.035, 8, 6), D.W - 0.09, 1.0, z * (DOOR_T / 2 + 0.03)])), km); piv.add(kn); D.knobs = [kn];
        piv.position.set(D.hx, D.y, D.hz);
        D.piv = piv; grp.add(piv);
        // the turn of the slab shut (along u), and the quarter turn from there to open outward (along n)
        D.yaw0 = Math.atan2(-D.uz, D.ux);
        let q = Math.atan2(-D.nz, D.nx) - D.yaw0; q = Math.atan2(Math.sin(q), Math.cos(q)); D.q = q;
        D.a = D.open || 0; D.target = D.a;
        D.box.door = D;
        this.place(D, true);
      }
    }
  }

  // ---------------------------------------------------------------- trees
  // the lower trunk of a tree: a finely cut cylinder that rounds carve into. Each tree has a damage map
  // (round the trunk by up it); a round gouges a ragged splat into it, the vertices there are pushed in
  // toward the axis (bark giving way to pale heartwood), never past the core (so the tree always
  // stands, however much of it's shot away)
  buildTrees() { for (const t of this.trees) this.buildTree(t); }
  // a tree of the open world's woods (one of thousands, drawn together) made carvable when it's first
  // hit: the lower trunk becomes a tree of its own, the drawn one cut down to what's above it
  carveWorldTree(box) {
    const w = box.wtree; if (!w) return null; box.wtree = null;
    const hl = Math.min(3.2 * w.k, w.th * 0.5), r0 = 0.26 * w.k, r1 = (0.26 - 0.1 * hl / w.th) * w.k;
    const o = new THREE.Object3D(); o.position.set(w.x, w.y + hl, w.z); o.rotation.set(0, w.ry, 0);
    if (w.lean) { o.rotation.order = 'YXZ'; o.rotation.set(w.lean, w.ry, 0); }   // (a palm's lean kept above the carved stub)
    o.scale.set(w.k * r1 / (0.26 * w.k), w.th - hl, w.k * r1 / (0.26 * w.k)); o.updateMatrix();
    w.mesh.setMatrixAt(w.i, o.matrix); w.mesh.instanceMatrix.needsUpdate = true;
    const t = { x: w.x, z: w.z, y0: w.y, h: hl, r0, r1, box };
    this.buildTree(t); this.trees.push(t);
    return t;
  }
  buildTree(t) {
    const W = 48, H = 40, F = 0.42;
    const bark = this.env.barkMat || this._bark || (this._bark = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1, map: this.env.barkMap || null }));
    {
      t.W = W; t.H = H; t.F = F; t.y0 = t.y0 || 0;
      t.dent = new Float32Array(W * H); t.data = new Uint8Array(W * H * 4);
      const tex = t.tex = new THREE.DataTexture(t.data, W, H, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
      const mat = (t.stone && this.env.stoneMat ? this.env.stoneMat : bark).clone(); mat.flatShading = true;
      if (mat.map) { mat.map = mat.map.clone(); mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping; mat.map.repeat.set(t.stone ? 1.4 : 1, t.stone ? t.h / 2 : 1); mat.map.needsUpdate = true; }
      const heart = t.stone ? 'diffuseColor.rgb * 0.82' : 'vec3(0.4, 0.29, 0.17)';   // (stone's the same stuff all through: just shaded in the gouge; a tree's pale heartwood shows)
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uDent = { value: tex }; sh.uniforms.uF = { value: F };
        sh.vertexShader = 'uniform sampler2D uDent; uniform float uF; varying float vDent;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          float dn = texture2D(uDent, uv).r;
          // ragged: a little hash noise on the gouge (none on sound bark)
          float hn = fract(sin(dot(position.xyz * 37.0, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
          dn = clamp(dn + (hn - 0.5) * 0.35 * smoothstep(0.03, 0.25, dn), 0.0, 1.0);
          transformed.xz *= 1.0 - dn * (1.0 - uF);
          vDent = dn;`);
        sh.fragmentShader = 'varying float vDent;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, ${heart}, smoothstep(0.06, 0.22, vDent));`);
      };
      mat.customProgramCacheKey = () => t.stone ? 'stone-carve' : 'tree-carve';
      const m = t.mesh = new THREE.Mesh(new THREE.CylinderGeometry(t.r1, t.r0, t.h, W, H, true), mat);
      m.position.set(t.x, t.y0 + t.h / 2, t.z); m.castShadow = true; m.receiveShadow = true; this.env.group.add(m);
      t.box.tree = t;
    }
  }
  rAt(t, y) { return t.r0 + (t.r1 - t.r0) * y / t.h; }
  // a round (cal: its weight against an AK's) into the trunk at p going dir. Returns false above the carving
  chipTree(box, p, dir, cal, quiet = false) {
    const t = box.tree || this.carveWorldTree(box); if (!t) return false;
    const ly = p.y - t.y0; if (ly > t.h - 0.05 || ly < 0) return false;
    // where it went in: the ray against the trunk's circle (the box is square; the trunk is round)
    const r = this.rAt(t, ly), ox = p.x - dir.x * 1.2 - t.x, oz = p.z - dir.z * 1.2 - t.z;
    const a2 = dir.x * dir.x + dir.z * dir.z, b = ox * dir.x + oz * dir.z, c = ox * ox + oz * oz - r * r, disc = b * b - a2 * c;
    let hx = p.x - t.x, hz = p.z - t.z;
    if (a2 > 1e-6 && disc > 0) { const s = (-b - Math.sqrt(disc)) / a2; hx = ox + dir.x * s; hz = oz + dir.z * s; }
    let u = Math.atan2(hx, hz) / (Math.PI * 2); u -= Math.floor(u);
    const v = ly / t.h;
    // the splat: ragged, wider the heavier the round, deepest in the middle (a texel's worth of jitter
    // each, and lopsided so no two are the same shape)
    const cx = u * t.W, cy = v * t.H, circ = Math.PI * 2 * r;
    const rad = (0.05 + 0.035 * cal) * rand(0.8, 1.25);                    // metres
    const rx = rad / circ * t.W * rand(0.8, 1.3), ry = rad / t.h * t.H * rand(0.8, 1.4);
    const depth = Math.min(0.9, 0.3 + 0.16 * cal) * rand(0.8, 1.2), sk = rand(-0.5, 0.5);
    let took = 0;
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
      if (y < 0 || y >= t.H) continue;
      for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, q = Math.hypot(dx + sk * dy, dy) * rand(0.75, 1.25);
        if (q >= 1) continue;
        const xi = ((x % t.W) + t.W) % t.W, k = y * t.W + xi, d0 = t.dent[k];
        const d1 = Math.min(1, d0 + depth * (1 - q * q) * rand(0.7, 1.2));
        t.dent[k] = d1; t.data[k * 4] = Math.round(d1 * 255); took += d1 - d0;
      }
    }
    t.tex.needsUpdate = true;
    this.treeBits(t, u * Math.PI * 2, ly, Math.min(3, took * 0.6), rad);
    if (!quiet) this.game.audio?.play('chip', Math.min(1, 0.35 + cal * 0.2), p.clone());
    return true;
  }
  // what flies off a gouge (k: how much wood went, rad: how wide): bark, splinters, chunks, dust
  treeBits(t, a, y, k, rad) {
    const D = this.game.debris, fx = this.game.fx, r = this.rAt(t, y);
    const n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), at = new THREE.Vector3(t.x + n.x * r, t.y0 + y, t.z + n.z * r);
    if (t.stone) {   // stone: chips and grit, a thick puff of its dust
      D?.burst('chunk', at, n, n, Math.round(2 + k * 5), 0.02 + rad * 0.35, 0xc8b89a, 3 + k);
      for (let q = 0; q < 2 + k * 2.5; q++) fx?.dustAt(at, _s.copy(n).multiplyScalar(rand(0.6, 2.5)).add(_p.set(rand(-0.4, 0.4), rand(-0.1, 0.6), rand(-0.4, 0.4))), rand(0.8, 1.6), rand(0.14, 0.26) * (0.8 + k * 0.3), 0xcdbd9e, 0.55);
      return;
    }
    D?.burst('splinter', at, n, n, Math.round(2 + k * 5), 0.04 + rad * 0.5, 0xa88458, 3 + k);
    D?.burst('chunk', at, n, n, Math.round(1 + k * 3), 0.025 + rad * 0.35, 0x3e3024, 2.5 + k);
    for (let q = 0; q < 1 + k * 2; q++) fx?.dustAt(at, _s.copy(n).multiplyScalar(rand(0.6, 2.2)).add(_p.set(rand(-0.4, 0.4), rand(-0.1, 0.6), rand(-0.4, 0.4))), rand(0.7, 1.4), rand(0.12, 0.22) * (0.8 + k * 0.3), 0x9a7a52, 0.5);
  }

  // ---------------------------------------------------------------- props
  // things that burst when shot: a stack of paper (a cloud of sheets), a clay pot (shards), a fire
  // extinguisher (it vents, then goes off)
  buildProps(defs) {
    const env = this.env, grp = env.group;
    const M = this.pm = {
      paper: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.9 }), band: new THREE.MeshStandardMaterial({ color: 0x3a6aa0, roughness: 0.8 }),
      red: new THREE.MeshStandardMaterial({ color: 0xb4161a, roughness: 0.35, metalness: 0.3 }), black: new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.6 }),
      clay: new THREE.MeshStandardMaterial({ color: 0xa8603c, roughness: 0.95 }),
      glassG: new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.75 }),
      glassB: new THREE.MeshStandardMaterial({ color: 0x5a3414, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.78 }),
      glassC: new THREE.MeshStandardMaterial({ color: 0xb8c8c4, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45 }),
      plastic: new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5 }), screen: new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.15, metalness: 0.4 }),
    };
    const bottleGeo = new THREE.LatheGeometry([[0.001, 0], [0.035, 0.002], [0.036, 0.15], [0.03, 0.18], [0.013, 0.215], [0.012, 0.27], [0.014, 0.275], [0.001, 0.275]].map(([x, y]) => new THREE.Vector2(x, y)), 10);
    const potGeo = new THREE.LatheGeometry([[0.001, 0], [0.12, 0.01], [0.2, 0.12], [0.21, 0.22], [0.16, 0.36], [0.09, 0.42], [0.1, 0.46], [0.085, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    for (const d of defs) {
      const g = new THREE.Group(); g.position.set(d.x, d.y, d.z); g.rotation.y = d.ry || 0;
      let hw, hh, hd;
      if (d.kind === 'paper') {
        const n = d.n || 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const r = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.215), M.paper); r.position.set(rand(-0.01, 0.01), 0.0275 + i * 0.056, rand(-0.01, 0.01)); r.rotation.y = rand(-0.08, 0.08); r.castShadow = true; g.add(r);
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.302, 0.03, 0.06), M.band); b.position.copy(r.position); b.rotation.y = r.rotation.y; g.add(b);
        }
        d.n = n; hw = 0.17; hh = n * 0.056; hd = 0.13;
      } else if (d.kind === 'ext') {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.46, 12), M.red); body.position.y = 0.23; body.castShadow = true; g.add(body);
        const top = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.red); top.position.y = 0.46; g.add(top);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.12), M.black); head.position.set(0, 0.55, 0.02); g.add(head);
        const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), M.black); hose.position.set(0, 0.38, 0.09); hose.rotation.x = 0.2; g.add(hose);
        hw = 0.09; hh = 0.6; hd = 0.09;
      } else if (d.kind === 'bottle') {   // a bottle or two: green, brown, clear
        const n = 1 + Math.floor(Math.random() * 3), mats = [M.glassG, M.glassB, M.glassC];
        d.cols = [];
        for (let i = 0; i < n; i++) {
          const mt = mats[Math.floor(Math.random() * 3)], m = new THREE.Mesh(bottleGeo, mt);
          m.position.set((i - (n - 1) / 2) * 0.08 + rand(-0.01, 0.01), 0, rand(-0.03, 0.03)); m.castShadow = true; g.add(m); d.cols.push(mt.color.getHex());
        }
        hw = 0.04 + (n - 1) * 0.04; hh = 0.28; hd = 0.06;
      } else if (d.kind === 'monitor') {   // an old box monitor on a stand
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.36), M.plastic); body.position.set(0, 0.25, -0.03); body.castShadow = true; g.add(body);
        const sc = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.01), M.screen); sc.position.set(0, 0.26, 0.152); g.add(sc);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.2), M.plastic); st.position.y = 0.03; g.add(st);
        hw = 0.22; hh = 0.42; hd = 0.2;
      } else {   // pot
        const m = new THREE.Mesh(potGeo, M.clay); m.castShadow = true; m.scale.setScalar(d.s || 1); g.add(m);
        hw = hd = 0.21 * (d.s || 1); hh = 0.46 * (d.s || 1);
      }
      grp.add(g);
      const box = { min: new THREE.Vector3(d.x - hw, d.y, d.z - hd), max: new THREE.Vector3(d.x + hw, d.y + hh, d.z + hd), resist: 5, prop: d, mat: d.kind === 'ext' || d.kind === 'monitor' ? 'metal' : 'cloth' };
      env.boxes.push(box); if (env.grid) env.file(box);
      d.box = box; d.mesh = g; this.props.push(d);
    }
  }
  // a round (or a blast) into a prop. Returns true if it stopped the round
  hitProp(box, at, dir, shooter, force = 1) {
    const P = box.prop; if (!P || P.broken) return false;
    const game = this.game, D = game.debris, fx = game.fx, c = _p.set(P.x, P.y + (box.max.y - box.min.y) / 2, P.z);
    if (P.kind === 'ext') {
      if (P.vent == null) {
        // punctured: it screams out a jet of white for a moment, kicking about, then bursts
        P.vent = rand(0.25, 0.45); P.ventAt = (at || c).clone(); P.ventDir = dir ? dir.clone().negate().setY(0.2).normalize() : new THREE.Vector3(0, 1, 0); P.shooter = shooter;
        game.audio?.play('jet', 0.7, c.clone()); game.audio?.play('ping', 0.6, c.clone());
      }
      return true;
    }
    this.breakProp(P);
    if (P.kind === 'paper') {
      // a blizzard of sheets, flung the way the round went and up, fluttering down for seconds
      const n = 30 + P.n * 25;
      for (let i = 0; i < n; i++) {
        _v.set(rand(-1, 1), rand(0.3, 1.6), rand(-1, 1)).multiplyScalar(rand(1, 3.2) * force);
        if (dir) _v.addScaledVector(dir, rand(0.5, 4) * force);
        D?.add('paper', _s.set(P.x + rand(-0.12, 0.12), P.y + rand(0, P.n * 0.056), P.z + rand(-0.1, 0.1)), _v, rand(0.13, 0.18), Math.random() < 0.85 ? 0xf2f0ea : 0xe8e0c8);
      }
      for (let i = 0; i < 5; i++) fx?.dustAt(c, _v.set(rand(-1, 1), rand(0.2, 1.2), rand(-1, 1)), rand(0.5, 1), 0.18, 0xf0eee8, 0.45);
      game.audio?.play('swing', 0.6, c.clone()); game.audio?.play('chip', 0.4, c.clone());
    } else if (P.kind === 'bottle') {
      // a burst of glass the colour of each, and whatever was in them
      for (const col of P.cols || [0x2f5a2a]) { D?.burst('glass', c, null, dir, 14, 0.03, col, 3.5 * force); D?.burst('glass', c, null, dir, 8, 0.012, col, 5 * force); }
      for (let i = 0; i < 4; i++) fx?.dustAt(c, _v.set(rand(-1, 1), rand(0.2, 1), rand(-1, 1)), rand(0.4, 0.8), 0.12, 0xd8d8d0, 0.35);
      game.audio?.play('shatter', 0.5, c.clone());
    } else if (P.kind === 'monitor') {
      // the tube goes: a pop, a spit of sparks, glass and bits of the case
      game.gunfire?.spark(_s.set(P.x, P.y + 0.26, P.z), dir ? dir.clone().negate() : new THREE.Vector3(0, 1, 0), 24, 1.4, 1.2);
      D?.burst('glass', c, null, dir, 22, 0.035, 0x6a7a80, 3.5 * force);
      D?.burst('metal', c, null, dir, 8, 0.05, 0x2a2a2c, 3 * force);
      for (let i = 0; i < 8; i++) fx?.smokeAt(c, _v.set(rand(-0.3, 0.3), rand(0.3, 0.9), rand(-0.3, 0.3)), rand(1, 2), 0.25, 0.25);
      game.audio?.play('shatter', 0.8, c.clone()); game.audio?.play('ping', 0.4, c.clone());
    } else {
      D?.burst('chunk', c, null, dir, 22, 0.05, 0xa8603c, 3.5 * force);
      D?.burst('chunk', c, null, dir, 14, 0.02, 0x7a4028, 4.5 * force);
      for (let i = 0; i < 6; i++) fx?.dustAt(c, _v.set(rand(-1.5, 1.5), rand(0.2, 1.5), rand(-1.5, 1.5)), rand(0.8, 1.6), 0.25, 0xb88a64, 0.5);
      game.audio?.play('shatter', 0.55, c.clone());
    }
    return false;
  }
  breakProp(P) {
    P.broken = true; P.mesh.visible = false;
    const b = P.box; this.env.unfile(b); b.min.set(P.x, -1e4, P.z); b.max.set(P.x, -1e4, P.z);
  }
  updateProps(dt) {
    const game = this.game, fx = game.fx;
    for (const P of this.props) {
      if (P.broken || P.vent == null) continue;
      P.vent -= dt;
      // the jet of powder, and the cylinder skittering about on it
      for (let i = 0; i < 3; i++) fx?.dustAt(P.ventAt, _v.copy(P.ventDir).multiplyScalar(rand(4, 9)).add(_s.set(rand(-0.6, 0.6), rand(-0.3, 0.6), rand(-0.6, 0.6))), rand(0.8, 1.6), rand(0.15, 0.3), 0xf4f4f2, 0.6);
      P.mesh.rotation.z = rand(-0.12, 0.12); P.mesh.rotation.x = rand(-0.12, 0.12);
      if (P.vent > 0) continue;
      // and it goes: a bang, a shock of white, red shrapnel
      this.breakProp(P);
      const c = _p.set(P.x, P.y + 0.3, P.z).clone();
      fx?.explode(c, 0.45, P.shooter || null);
      for (let i = 0; i < 26; i++) fx?.dustAt(c, _v.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(2, 7)), rand(2.5, 4.5), rand(0.5, 1.0), 0xf2f2f0, 0.7);
      game.debris?.burst('metal', c, null, null, 7, 0.08, 0xb4161a, 9);
    }
  }

  // ---------------------------------------------------------------- glass
  // break a pane (its box: from a bullet, a kick, a body): it's gone, in pieces, falling mostly the
  // way the blow went
  shatter(box, at, dir, force = 1) {
    const pn = box.pane; if (!pn || pn.broken) return;
    pn.broken = true;
    const game = this.game, b = box;
    const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
    const sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z, alongX = sx > sz;
    const L = alongX ? sx : sz, nx = alongX ? 0 : 1, nz = alongX ? 1 : 0;
    // the blow's side: which way through the pane
    const sg = dir ? Math.sign(dir.x * nx + dir.z * nz) || 1 : 1;
    const bmin = b.min.clone(), bmax = b.max.clone();
    // out of the world: no more collision, no more drawing
    this.env.unfile(b); b.min.set(cx, -1e4, cz); b.max.set(cx, -1e4, cz); b.glass = false;
    _m.compose(_p.set(0, -1e4, 0), _q.identity(), _s.set(0, 0, 0)); this.paneMesh.setMatrixAt(pn.i, _m); this.paneMesh.instanceMatrix.needsUpdate = true;
    // the shards: all over the pane, flying out through it (fast near where it was hit), some just dropping
    // the pane itself in pieces (see glass.js), and a little glitter with them
    const made = game.glass ? game.glass.shatter(bmin, bmax, at, dir, force) : 0;
    const n = made ? Math.min(16, Math.round(5 + L * sy * 5)) : Math.min(70, Math.round(18 + L * sy * 22)), D = game.debris;
    for (let i = 0; i < n; i++) {
      const u = rand(-0.5, 0.5) * L, y = cy + rand(-0.5, 0.5) * sy;
      _p.set(alongX ? cx + u : cx, y, alongX ? cz : cz + u);
      const near = at ? Math.max(0, 1 - _p.distanceTo(at) / 0.8) : 0.5;
      const sp = (0.6 + 3.5 * near * Math.random()) * force;
      _v.set(nx * sg * sp + rand(-0.5, 0.5), rand(-0.6, 0.8) * (0.5 + near), nz * sg * sp + rand(-0.5, 0.5));
      if (dir) _v.addScaledVector(dir, sp * 0.4);
      D?.add('glass', _p, _v, rand(0.03, 0.12) * (Math.random() < 0.15 ? 2 : 1), 0xd8e8ec);
    }
    // the glitter of it: a few hot little glints, a puff of fine dust
    if (at) game.gunfire?.spark?.(at, _v.set(nx * sg, 0, nz * sg), 4, 0.6);
    for (let i = 0; i < 4; i++) game.fx?.smokeAt(_p.set(cx + rand(-0.3, 0.3) * (alongX ? L : 0), cy + rand(-0.4, 0.4) * sy, cz + rand(-0.3, 0.3) * (alongX ? 0 : L)), _v.set(nx * sg * 0.4, 0.1, nz * sg * 0.4), rand(0.5, 0.9), 0.25, 0.9);
    game.audio?.play('shatter', 1, _p.set(cx, cy, cz).clone());
    game.onNoise?.(_p, 18);
  }
  // the pane (whole) nearest p within r, ahead along dir if given
  paneNear(p, r, dir) {
    let best = null, bd = r;
    for (const pn of this.panes) {
      if (pn.broken) continue;
      const b = pn.box, x = Math.max(b.min.x, Math.min(p.x, b.max.x)), y = Math.max(b.min.y, Math.min(p.y, b.max.y)), z = Math.max(b.min.z, Math.min(p.z, b.max.z));
      const d = Math.hypot(x - p.x, y - p.y, z - p.z);
      if (d >= bd) continue;
      if (dir && d > 0.05 && ((x - p.x) * dir.x + (z - p.z) * dir.z) / d < 0.3) continue;
      best = pn; bd = d;
    }
    return best;
  }

  // ---------------------------------------------------------------- doors
  // its box where the slab is, shut (in the doorway) or open (standing out square from the hinge)
  place(D, force = false) {
    const side = Math.abs(D.target) > 0.01 ? Math.sign(D.target) : 0;
    if (!force && side === D.side) return;
    D.side = side;
    const h = DOOR_T / 2 + 0.01;
    let x0, z0, x1, z1;
    if (!side) { const ex = D.hx + D.ux * D.W, ez = D.hz + D.uz * D.W; x0 = Math.min(D.hx, ex) - Math.abs(D.nx) * h; x1 = Math.max(D.hx, ex) + Math.abs(D.nx) * h; z0 = Math.min(D.hz, ez) - Math.abs(D.nz) * h; z1 = Math.max(D.hz, ez) + Math.abs(D.nz) * h; }
    else {
      const ox = D.hx + D.ux * 0.04, oz = D.hz + D.uz * 0.04, ex = ox + D.nx * side * D.W, ez = oz + D.nz * side * D.W;
      x0 = Math.min(ox, ex) - Math.abs(D.ux) * h; x1 = Math.max(ox, ex) + Math.abs(D.ux) * h; z0 = Math.min(oz, ez) - Math.abs(D.uz) * h; z1 = Math.max(oz, ez) + Math.abs(D.uz) * h;
    }
    this.env.move(D.box, x0, D.y, z0, x1, D.y + D.H, z1);
  }
  // swing it: toward side (+1 out, -1 in, 0 shut)
  swing(D, side, loud = 0.35) {
    if (D.target === side) return;
    D.target = side; this.place(D);
    const at = _p.set(D.hx + D.ux * D.W / 2, D.y + 1, D.hz + D.uz * D.W / 2).clone();
    this.game.audio?.play(side ? 'thud' : 'slam', side ? loud : 0.35, at);
  }
  // which side of door D a point is on (+1 out, -1 in), and how far along and off it
  rel(D, x, z) { const dx = x - D.hx, dz = z - D.hz; return { along: dx * D.ux + dz * D.uz, off: dx * D.nx + dz * D.nz }; }
  // the door nearest p within r (by its middle), ahead along dir if given
  doorNear(p, r, dir) {
    let best = null, bd = r;
    for (const D of this.doors) {
      if (D.broken || Math.abs(p.y - D.y - 1) > 1.6) continue;
      const mx = D.hx + D.ux * D.W / 2, mz = D.hz + D.uz * D.W / 2, d = Math.hypot(mx - p.x, mz - p.z);
      if (d >= bd) continue;
      if (dir && d > 0.1 && ((mx - p.x) * dir.x + (mz - p.z) * dir.z) / d < 0.25) continue;
      best = D; bd = d;
    }
    return best;
  }
  // a round into a door: a heavy one (or a shotgun's whole charge) knocks a shut one swinging open the
  // way it was going; an open one rocks back on its hinge, harder the heavier the round
  shove(D, dir, e) {
    if (D.broken) return;
    if (!D.target) {
      if (e < 55 || Math.random() > (e - 40) / 80) return;
      this.swing(D, Math.sign(dir.x * D.nx + dir.z * D.nz) || 1, Math.min(1, 0.4 + e / 200));
    } else D.a -= Math.sign(D.target) * Math.min(0.45, e / 350);
  }
  // F at a door: shut an open one, kick a shut one open away from you
  // ---------------------------------------------------------------- doors shot up
  // the first round into a door swaps its slab and rails for a copy cut into irregular cells (the rails
  // thicker rows of it). Rounds leave holes in both faces; each wears the cell it lands in and its
  // neighbours, and a cell that gives is knocked out in splinters (rounds and eyes then go through
  // the gap). Shot away far enough, or blown apart, the rest of it goes.
  doorGrid(D) {
    if (D.grid) return D.grid;
    const W = D.W, H = D.H, nc = Math.max(3, Math.round(W / 0.13));
    const xs = []; for (let i = 0; i <= nc; i++) xs.push(i * W / nc);
    const rails = [0.39, 0.51, H - 0.51, H - 0.39], marks = [0, ...rails, H], ys = [0];
    for (let k = 0; k < marks.length - 1; k++) { const a = marks[k], b = marks[k + 1], n = Math.max(1, Math.round((b - a) / 0.13)); for (let j = 1; j <= n; j++) ys.push(a + (b - a) * j / n); }
    const nr = ys.length - 1, fix = (j) => j === 0 || j === nr || rails.some(r => Math.abs(r - ys[j]) < 1e-6);
    const P = [];
    for (let i = 0; i <= nc; i++) { P.push([]); for (let j = 0; j <= nr; j++) {
      const x = xs[i] + (i > 0 && i < nc ? rand(-0.32, 0.32) * W / nc : 0);
      const y = ys[j] + (fix(j) ? 0 : rand(-0.3, 0.3) * Math.min(ys[j] - ys[j - 1], ys[j + 1] - ys[j]));
      P[i].push([x, y]);
    } }
    const rail = []; for (let j = 0; j < nr; j++) { const m = (ys[j] + ys[j + 1]) / 2; rail.push((m > rails[0] && m < rails[1]) || (m > rails[2] && m < rails[3])); }
    const mat = D.mat.clone(); mat.vertexColors = true;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.castShadow = true; mesh.receiveShadow = true;
    for (const m of D.parts) D.piv.remove(m);
    D.piv.add(mesh);
    const hm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), holeMat(), 160); hm.count = 0; hm.frustumCulled = false; hm.renderOrder = 1; D.piv.add(hm);
    D.grid = { nc, nr, xs, ys, P, rail, alive: new Uint8Array(nc * nr).fill(1), hp: new Float32Array(nc * nr).fill(70), gone: 0, mesh, hm, holes: [] };
    this.doorBuild(D);
    return D.grid;
  }
  doorBuild(D) {
    const G = D.grid, { nc, nr, P, rail, alive } = G, W = D.W, H = D.H;
    const pos = [], nor = [], uv = [], col = [];
    const T = (j) => (rail[j] ? DOOR_T + 0.02 : DOOR_T) / 2;
    const on = (i, j) => i >= 0 && j >= 0 && i < nc && j < nr && alive[i * nr + j];
    const put = (x, y, z, n, k, u, v) => { pos.push(x, y, z); nor.push(n[0], n[1], n[2]); uv.push(u, v); col.push(k, k, k); };
    for (let i = 0; i < nc; i++) for (let j = 0; j < nr; j++) {
      if (!alive[i * nr + j]) continue;
      const c = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]], h = T(j);
      for (const sg of [1, -1]) {
        const o = sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const q of o) put(c[q][0], c[q][1], sg * h, [0, 0, sg], 1, c[q][0] / W, c[q][1] / H);
      }
      // the sides: round the outside of the door, along a gap shot through it, and where a rail stands proud
      const nb = [[i, j - 1], [i + 1, j], [i, j + 1], [i - 1, j]];
      for (let e = 0; e < 4; e++) {
        const [ni, nj] = nb[e], border = ni < 0 || nj < 0 || ni >= nc || nj >= nr, other = on(ni, nj);
        if (other && T(nj) >= h) continue;
        const a = c[e], b = c[(e + 1) % 4];
        let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
        const k = border || other ? 1 : 1.25, n = [nx, ny, 0], h0 = other ? T(nj) : -h;
        // (a gap: the whole thickness; a rail's proud step: just the part standing out, each face)
        const spans = other ? [[T(nj), h], [-h, -T(nj)]] : [[-h, h]];
        for (const [z0, z1] of spans) {
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          put(a[0], a[1], z1, n, k, 0, z1 * 10); put(a[0], a[1], z0, n, k, 0, z0 * 10); put(b[0], b[1], z0, n, k, L, z0 * 10);
          put(a[0], a[1], z1, n, k, 0, z1 * 10); put(b[0], b[1], z0, n, k, L, z0 * 10); put(b[0], b[1], z1, n, k, L, z1 * 10);
        }
        void h0;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    G.mesh.geometry.dispose(); G.mesh.geometry = g;
    // a winding that faces backwards on the side quads is fixed by drawing both sides
    G.mesh.material.side = THREE.DoubleSide;
  }
  // which cell a point on the door is in (local x, y), or -1
  doorCell(D, x, y) {
    const G = D.grid; if (x < 0 || y < 0 || x > D.W || y > D.H) return -1;
    let i = 0; while (i < G.nc - 1 && x > G.xs[i + 1]) i++;
    let j = 0; while (j < G.nr - 1 && y > G.ys[j + 1]) j++;
    return i * G.nr + j;
  }
  // is there a gap shot through door D where p (world) is on it
  doorGap(D, p) {
    if (D.broken) return true;
    if (!D.grid) return false;
    D.piv.updateMatrixWorld(); const l = D.piv.worldToLocal(_v.copy(p)), c = this.doorCell(D, l.x, l.y);
    return c >= 0 && !D.grid.alive[c];
  }
  // a round into door D at p (world; or at uv: {u, v} over it), going along dir, with this much in it.
  // Returns 'gap' when it went through a hole that's already there
  doorHit(D, p, dir, e, uv = null) {
    if (D.broken) return 'gap';
    const G = this.doorGrid(D);
    D.piv.updateMatrixWorld();
    const l = uv ? _v.set(uv.u * D.W, uv.v * D.H, 0) : D.piv.worldToLocal(_v.copy(p));
    const c = this.doorCell(D, l.x, l.y);
    if (c < 0) return null;
    if (!G.alive[c]) return 'gap';
    // the holes, in and out (unless it's a blast)
    if (!uv) {
      const t = (G.rail[c % G.nr] ? DOOR_T + 0.02 : DOOR_T) / 2 + 0.002, sz = Math.min(0.09, 0.022 + e * 0.0005) * rand(0.85, 1.2);
      for (const sg of [1, -1]) {
        if (G.hm.count >= 160) { G.holes.shift(); this.doorHoles(D); }
        G.holes.push({ x: l.x, y: l.y, z: sg * t, s: sz * (sg * (D.piv.worldToLocal(_s.copy(p).add(dir)).z - l.z) > 0 ? 1.35 : 1), r: rand(0, 6.3), c });
      }
      this.doorHoles(D);
    }
    // the wear: the cell it hit, a share to the ones round it
    const { nc, nr } = G, i0 = Math.floor(c / nr), j0 = c % nr;
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      if (i < 0 || j < 0 || i >= nc || j >= nr) continue;
      const k = i * nr + j; if (!G.alive[k]) continue;
      G.hp[k] -= e * (k === c ? 1 : 0.3) * (G.rail[j] ? 0.7 : 1);
      if (G.hp[k] <= 0) this.doorKnock(D, k, dir);
    }
    if (G.dirty) { G.dirty = false; this.doorBuild(D); this.doorHoles(D); }
    if (G.gone > nc * nr * 0.45) this.doorBreak(D, dir, 1);
    return null;
  }
  doorHoles(D) {
    const G = D.grid, hm = G.hm; let n = 0;
    for (const h of G.holes) {
      if (!G.alive[h.c]) continue;
      _q.setFromAxisAngle(_v.set(0, 0, 1), h.r); if (h.z < 0) _q.premultiply(new THREE.Quaternion().setFromAxisAngle(_s.set(0, 1, 0), Math.PI));
      _m.compose(_p.set(h.x, h.y, h.z), _q, _s.set(h.s, h.s, 1)); hm.setMatrixAt(n++, _m);
    }
    hm.count = n; hm.instanceMatrix.needsUpdate = true;
  }
  // a cell gives: out in splinters and dust
  doorKnock(D, k, dir) {
    const G = D.grid, i = Math.floor(k / G.nr), j = k % G.nr;
    G.alive[k] = 0; G.gone++; G.dirty = true;
    const c = [G.P[i][j], G.P[i + 1][j], G.P[i + 1][j + 1], G.P[i][j + 1]], cx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, cy = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4;
    const w = D.piv.localToWorld(new THREE.Vector3(cx, cy, 0)), col = D.mat.color?.getHex?.() ?? 0x5a3d22;
    this.game.debris?.burst('splinter', w, null, dir, 3 + Math.floor(Math.random() * 3), 0.09, col, 3.5);
    if (Math.random() < 0.5) this.game.fx?.dustAt?.(w, dir.clone().multiplyScalar(0.8), rand(0.6, 1), 0.15, 0x8a6a48, 0.35);
    this.game.audio?.play('thud', 0.3, w);
    // the knob goes with its cell
    if (D.knobs.length && this.doorCell(D, D.W - 0.09, 1.0) === k) { for (const kb of D.knobs) { D.piv.remove(kb); this.game.debris?.add('metal', w, _v.copy(dir).multiplyScalar(2).setY(1), 0.05, 0x8a7a50); } D.knobs = []; }
  }
  // the door gone: what's left of it flies apart, the doorway clear
  doorBreak(D, dir, force = 1) {
    if (D.broken) return;
    this.doorGrid(D);
    const G = D.grid; D.broken = true;
    D.piv.updateMatrixWorld();
    let n = 0;
    for (let k = 0; k < G.alive.length; k++) {
      if (!G.alive[k] || (n++ % 2)) continue;
      const i = Math.floor(k / G.nr), j = k % G.nr, c = G.P[i][j];
      const w = D.piv.localToWorld(new THREE.Vector3(c[0] + 0.06, c[1] + 0.06, 0));
      this.game.debris?.add('splinter', w, _v.copy(dir).multiplyScalar(rand(1, 4) * force).add(_s.set(rand(-1, 1), rand(0, 2), rand(-1, 1))), rand(0.12, 0.3), D.mat.color?.getHex?.() ?? 0x5a3d22);
    }
    for (let q = 0; q < 5; q++) this.game.fx?.dustAt?.(D.piv.localToWorld(new THREE.Vector3(rand(0, D.W), rand(0, D.H), 0)), _v.copy(dir).multiplyScalar(0.6), rand(0.8, 1.4), 0.3, 0x8a6a48, 0.4);
    this.game.audio?.play('smack', 0.8, D.piv.localToWorld(new THREE.Vector3(D.W / 2, 1, 0)));
    D.piv.visible = false;
    const b = D.box; this.env.unfile(b); b.min.set(D.hx, -1e4, D.hz); b.max.set(D.hx, -1e4, D.hz);
  }

  use(D, from) {
    if (D.broken) return;
    if (D.target) { this.swing(D, 0); return; }
    const r = this.rel(D, from.x, from.z);
    this.swing(D, r.off > 0 ? -1 : 1, 0.9);
    this.game.audio?.play('smack', 0.5, _p.set(D.hx, D.y + 1, D.hz).clone());
  }

  // a blast at p reaching r: windows near it blown in, doors near it thrown open
  blast(p, r) {
    for (const pn of this.panes) {
      if (pn.broken) continue;
      const b = pn.box, c = _v.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2), d = c.distanceTo(p);
      if (d < r * 2.2) { const dir = c.clone().sub(p).normalize(); this.shatter(b, c.clone(), dir, 1 + 1.5 * Math.max(0, 1 - d / (r * 2.2))); }
    }
    for (const P of this.props) {
      if (P.broken) continue;
      const d = Math.hypot(P.x - p.x, P.y + 0.2 - p.y, P.z - p.z);
      if (d < r * 1.3 && d > 0.3) this.hitProp(P.box, null, _v.set(P.x - p.x, P.y + 0.2 - p.y, P.z - p.z).normalize().clone(), null, 1 + Math.max(0, 1 - d / r));
    }
    // trees: the low chunks facing the blast torn out (the nearer, the more)
    for (const t of this.trees || []) {
      const dx = t.x - p.x, dz = t.z - p.z, dd = Math.hypot(dx, dz);
      if (dd > r * 1.1 || p.y > t.y0 + t.h + r * 0.5 || p.y < t.y0 - r) continue;
      const k = 1 - dd / (r * 1.1), dir = _v.set(dx, 0, dz).normalize().clone();
      for (let q = 0; q < 3 + k * 10; q++) {
        const y = t.y0 + Math.max(0.05, Math.min(t.h - 0.05, p.y - t.y0 + rand(-1, 1) * r * 0.5)), sd = new THREE.Vector3(rand(-0.6, 0.6), 0, rand(-0.6, 0.6)).add(dir).normalize();
        this.chipTree(t.box, new THREE.Vector3(t.x - sd.x * 0.5, y, t.z - sd.z * 0.5), sd, 1 + k * 3, q > 0);
      }
    }
    for (const D of this.doors) {
      const mx = D.hx + D.ux * D.W / 2, mz = D.hz + D.uz * D.W / 2;
      if (Math.hypot(mx - p.x, mz - p.z) > r * 1.2 || Math.abs(p.y - D.y - 1) > r) continue;
      const side = -Math.sign(this.rel(D, p.x, p.z).off) || 1;
      if (D.broken) continue;
      // close to it: torn up, or blown to bits (the nearer, the more)
      const dd = Math.hypot(mx - p.x, D.y + 1 - p.y, mz - p.z);
      if (dd < r * 0.9) {
        const k = 1 - dd / (r * 0.9), dir = _v.set(mx - p.x, 0, mz - p.z).normalize().clone();
        if (k > 0.55) { this.doorBreak(D, dir, 1 + k * 2); continue; }
        for (let q = 0; q < 4 + k * 14; q++) this.doorHit(D, null, dir, 60 + k * 120, { u: rand(0.05, 0.95), v: Math.max(0.03, Math.min(0.97, (p.y - D.y) / D.H + rand(-0.35, 0.35))) });
        if (D.broken) continue;
      }
      if (D.target !== side) { D.target = side; this.place(D); D.a = D.a * 0.3 + side * 0.7; }
    }
  }

  update(dt) {
    if (this.props.length) this.updateProps(dt);
    if (!this.doors.length) return;
    const chars = this.game.characters;
    for (const D of this.doors) {
      if (D.broken) continue;
      // anyone walking into a shut one pushes it open, away from them
      if (!D.target) {
        for (const c of chars) {
          if (!c.alive || c.state !== 'active' || Math.abs(c.rootY - D.y) > 1.2) continue;
          const r = this.rel(D, c.root.x, c.root.z);
          if (r.along < -0.15 || r.along > D.W + 0.15 || Math.abs(r.off) > 0.6) continue;
          const mi = c.moveIntent, into = -(mi.x * D.nx + mi.z * D.nz) * Math.sign(r.off);
          if (into < 0.3) continue;
          this.swing(D, -Math.sign(r.off) || 1);
          break;
        }
      }
      // the slab swings to where it's going (quick, slowing into the end of its travel)
      if (D.a !== D.target) { const d = D.target - D.a, st = Math.sign(d) * Math.min(Math.abs(d), dt * (1.5 + 5 * Math.abs(d))); D.a += st; }
      D.piv.rotation.y = D.yaw0 + D.q * D.a;
    }
  }
}
