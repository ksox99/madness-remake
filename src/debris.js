// Bits knocked off the world: glass from a blown-out window, chips and chunks of stone and plaster
// from a wall being shot up, splinters of wood, sheets of paper. Each kind is one instanced mesh of
// a few hundred pieces that fly, tumble, bounce, slide to a stop and lie there a while, then sink
// out of sight. (Dust goes through Effects.smokeAt; sparks through Gunfire.spark.)
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = new THREE.Vector3(), _ax = new THREE.Vector3(), _c = new THREE.Color();

// a shard: a thin, sharp, uneven triangle (a little thickness so it catches the light edge on)
function shardGeo() {
  const g = new THREE.BufferGeometry(), h = 0.004;
  const P = [[-0.5, 0, -0.35], [0.5, 0, -0.2], [0.05, 0, 0.6]];
  const v = [];
  for (const y of [h, -h]) for (const p of (y > 0 ? P : [P[0], P[2], P[1]])) v.push(p[0], y, p[2]);
  for (let i = 0; i < 3; i++) { const a = P[i], b = P[(i + 1) % 3]; v.push(a[0], h, a[2], a[0], -h, a[2], b[0], -h, b[2], a[0], h, a[2], b[0], -h, b[2], b[0], h, b[2]); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return g;
}
function chunkGeo() { const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position; const J = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; let j = J.get(k); if (!j) J.set(k, j = [rand(0.7, 1.2), rand(0.6, 1.1), rand(0.7, 1.2)]); p.setXYZ(i, p.getX(i) * j[0], p.getY(i) * j[1], p.getZ(i) * j[2]); } g.computeVertexNormals(); return g; }
function sheetGeo() { const g = new THREE.PlaneGeometry(1, 1.3, 2, 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * 0.12); g.computeVertexNormals(); return g; }

const KINDS = {
  //          geometry      material                                                                      max   life  bounce fric  drag  flat
  glass:   { geo: shardGeo, mat: () => new THREE.MeshStandardMaterial({ color: 0xcfe2e6, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), max: 500, life: 14, b: 0.25, f: 0.55, drag: 0.4, flat: true },
  chunk:   { geo: chunkGeo, mat: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), max: 600, life: 22, b: 0.3, f: 0.6, drag: 0.15 },
  splinter: { geo: () => new THREE.BoxGeometry(0.12, 0.12, 1), mat: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), max: 300, life: 18, b: 0.35, f: 0.6, drag: 0.5 },
  paper:   { geo: sheetGeo, mat: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), max: 400, life: 30, b: 0.05, f: 0.4, drag: 4.5, flat: true },
  metal:   { geo: () => new THREE.BoxGeometry(1, 0.15, 0.7), mat: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.7 }), max: 200, life: 20, b: 0.4, f: 0.6, drag: 0.2, flat: true },
};

export class Debris {
  constructor(game) {
    this.game = game;
    this.pools = {};
    for (const [k, K] of Object.entries(KINDS)) {
      const mesh = new THREE.InstancedMesh(K.geo(), K.mat(), K.max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, _c.set(1, 1, 1));
      mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = k !== 'glass' && k !== 'paper'; mesh.receiveShadow = true;
      game.scene.add(mesh);
      this.pools[k] = { K, mesh, items: [] };
    }
  }
  reset() { for (const P of Object.values(this.pools)) { P.items.length = 0; P.mesh.count = 0; } }

  // one piece: kind, where, how fast, how big (metres), colour (hex or a Color)
  add(kind, p, v, size, color = 0xffffff) {
    const P = this.pools[kind]; if (!P) return null;
    if (P.items.length >= P.K.max) P.items.shift();
    const o = {
      p: p.clone(), v: v.clone(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(0, 6.3), rand(0, 6.3), rand(0, 6.3))),
      w: new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(rand(8, 22)),
      s: new THREE.Vector3(size * rand(0.7, 1.3), size * rand(0.7, 1.3), size * rand(0.7, 1.3)),
      t: 0, T: P.K.life * rand(0.7, 1.2), rest: 0, c: new THREE.Color(color), ph: rand(0, 6.3),
    };
    if (kind === 'splinter') o.s.set(size * 0.25, size * 0.25, size * rand(1, 2.5));
    P.items.push(o);
    return o;
  }

  // a spray of pieces off a surface at p: out along n (the face it came off), pushed along d (the
  // round's way), n pieces of `size`
  burst(kind, p, n, d, count, size, color, speed = 3) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(rand(-1, 1), rand(-0.4, 1), rand(-1, 1)).multiplyScalar(speed * 0.5);
      if (n) v.addScaledVector(n, speed * rand(0.4, 1.2));
      if (d) v.addScaledVector(d, speed * rand(0, 0.5));
      this.add(kind, _s.copy(p).add(_ax.set(rand(-0.04, 0.04), rand(-0.04, 0.04), rand(-0.04, 0.04))), v, size * rand(0.5, 1.4), color);
    }
  }

  update(dt) {
    const env = this.game.env; if (!env) return;
    for (const P of Object.values(this.pools)) {
      const { K, mesh, items } = P;
      let n = 0;
      for (let i = 0; i < items.length; i++) {
        const o = items[i];
        o.t += dt;
        if (o.t > o.T) continue;
        if (o.rest < 0.5) {
          // paper: drags hard against the air and slides sideways as it rocks
          if (kind(K) === 'paper') {
            o.v.y -= 9.81 * dt * 0.35;
            const k = Math.exp(-K.drag * dt); o.v.x *= k; o.v.z *= k; o.v.y = Math.max(o.v.y * Math.exp(-K.drag * 0.5 * dt), -0.9);
            o.v.x += Math.sin(o.t * 5 + o.ph) * 2.2 * dt; o.v.z += Math.cos(o.t * 4.3 + o.ph) * 2.2 * dt;
          } else { o.v.y -= 9.81 * dt; o.v.multiplyScalar(Math.exp(-K.drag * dt)); }
          o.p.addScaledVector(o.v, dt);
          const sp = o.w.length();
          if (sp > 1e-3) { _q.setFromAxisAngle(_ax.copy(o.w).multiplyScalar(1 / sp), sp * dt); o.q.premultiply(_q); }
          if (kind(K) === 'paper') o.w.multiplyScalar(Math.exp(-1.5 * dt));
          const r = Math.min(o.s.x, o.s.y, o.s.z) * 0.5;
          const fl = (env.groundAt ? env.groundAt(o.p.x, o.p.z, o.p.y + 0.15) : env.floorAt(o.p.x, o.p.z)) + r;
          if (o.p.y < fl) {
            o.p.y = fl;
            if (o.v.y < 0) o.v.y *= -K.b;
            o.v.x *= K.f; o.v.z *= K.f; o.w.multiplyScalar(0.5);
            // the slower it goes, the flatter it lies (glass and paper face up or down)
            if (o.v.lengthSq() < 0.4) {
              if (K.flat) {
                const up = _ax.set(0, 1, 0).applyQuaternion(o.q);
                _q2.setFromUnitVectors(up, _s.set(0, up.y >= 0 ? 1 : -1, 0)).multiply(o.q);
                o.q.slerp(_q2, Math.min(1, dt * 10));
              }
              o.w.multiplyScalar(0.7);
              if (o.v.lengthSq() < 0.03) o.rest += dt;
            }
          }
          // into a wall: out the near face, bounced
          if (env.near) for (const b of env.near(o.p.x, o.p.z, 0.05)) {
            const p = o.p;
            if (p.x <= b.min.x || p.x >= b.max.x || p.y <= b.min.y || p.y >= b.max.y || p.z <= b.min.z || p.z >= b.max.z) continue;
            const d = [p.x - b.min.x, b.max.x - p.x, p.y - b.min.y, b.max.y - p.y, p.z - b.min.z, b.max.z - p.z];
            let mi = 0; for (let j = 1; j < 6; j++) if (d[j] < d[mi]) mi = j;
            const key = ['x', 'x', 'y', 'y', 'z', 'z'][mi], sg = mi & 1 ? 1 : -1;
            p[key] += sg * (d[mi] + 0.002);
            if (o.v[key] * sg < 0) o.v[key] *= -K.b;
            break;
          }
        }
        // the last couple of seconds: sinks away
        const sink = Math.max(0, (o.t - (o.T - 1.5)) / 1.5);
        _s.copy(o.s).multiplyScalar(1 - sink * 0.9);
        _m.compose(o.p, o.q, _s);
        mesh.setMatrixAt(n, _m); mesh.setColorAt(n, o.c);
        items[n++] = o;
      }
      items.length = n; mesh.count = n;
      if (n) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    }
  }
}
const kind = (K) => K === KINDS.paper ? 'paper' : '';
