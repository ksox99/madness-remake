import * as THREE from 'three';

// Thin smoke drawn as soft see-through ribbons through chains of drifting nodes (like the blood
// streams, but slow, buoyant and wavering): the thread off a cigarette's tip, a breath blown out.
// A stream emits a node every so often at its source; each node drifts on its own velocity, slows,
// rises and wanders, and the strip through them widens and fades as it ages.
const _t = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3();

export class SmokeRibbons {
  constructor(scene, max = 4000) {
    this.streams = [];
    this.MAX = max;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 2 * 3);
    this.aux = new Float32Array(max * 2 * 2);
    this.idx = new Uint32Array(max * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aux', new THREE.BufferAttribute(this.aux, 2).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(0.8, 0.8, 0.82) } },
      vertexShader: `attribute vec2 aux; varying vec2 vA; varying vec3 vW;
        void main() { vA = aux; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 tint; varying vec2 vA; varying vec3 vW;
        float h(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
        float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main() {
          float e = 1.0 - abs(vA.x * 2.0 - 1.0);
          e = e * e * (3.0 - 2.0 * e);
          float n = 0.55 + 0.45 * n3(vW * 38.0) * n3(vW * 11.0 + 3.1) * 1.6;
          float a = vA.y * e * n;
          if (a < 0.003) discard;
          gl_FragColor = vec4(tint, a);
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6;
    scene.add(this.mesh);
  }
  // o: { src(v) -> sets v to the source point, vel(v) -> sets v to the starting velocity, every, life,
  //      w0, w1 (width at birth and at death), alpha, drag, rise, turb }
  stream(o) {
    const s = Object.assign({ nodes: [], on: true, acc: 0, age: 0, every: 0.025, life: 2.5, w0: 0.006, w1: 0.08, alpha: 0.3, drag: 1.5, rise: 0.25, turb: 0.25 }, o);
    this.streams.push(s);
    return s;
  }
  update(dt, cam) {
    const ss = this.streams;
    for (let i = ss.length - 1; i >= 0; i--) {
      const s = ss[i];
      s.age += dt;
      if (s.on && s.until != null && s.age > s.until) s.on = false;
      if (s.on) {
        s.acc += dt;
        while (s.acc >= s.every) {
          s.acc -= s.every;
          const n = { p: new THREE.Vector3(), v: new THREE.Vector3(), t: s.acc, T: s.life * (0.85 + Math.random() * 0.3), ph: s.age * 2.3, a: typeof s.alpha === 'function' ? s.alpha() : s.alpha, w: typeof s.w0 === 'function' ? s.w0() : s.w0 };
          s.src(n.p); s.vel(n.v);
          s.nodes.push(n);
        }
      }
      const N = s.nodes;
      for (const n of N) {
        n.t += dt;
        n.v.multiplyScalar(Math.exp(-s.drag * dt));
        // (wandering: smooth along the chain, since neighbours were born close together)
        const tt = n.t * 1.7 + n.ph;
        n.v.x += Math.sin(tt * 1.3) * s.turb * dt; n.v.z += Math.cos(tt * 1.1 + 0.7) * s.turb * dt;
        n.v.y += s.rise * dt;
        n.p.addScaledVector(n.v, dt);
      }
      for (let j = N.length - 1; j >= 0; j--) if (N[j].t > N[j].T) N.splice(j, 1);
      if (!s.on && !N.length) ss.splice(i, 1);
    }
    // the strips, facing the camera
    const P = this.pos, A = this.aux, I = this.idx, eye = cam.getWorldPosition(_e);
    let v = 0, ix = 0;
    for (const s of ss) {
      const N = s.nodes, len = N.length;
      if (len < 2) continue;
      if (v + len > this.MAX) break;
      const v0 = v;
      for (let j = 0; j < len; j++) {
        const n = N[j], a = N[Math.max(0, j - 1)], b = N[Math.min(len - 1, j + 1)];
        _t.subVectors(b.p, a.p);
        _s.subVectors(n.p, eye).cross(_t);
        const sl = _s.length();
        if (sl < 1e-9) _s.set(0, 1, 0); else _s.multiplyScalar(1 / sl);
        const k = Math.min(1, n.t / n.T), w = (n.w + (s.w1 - n.w) * Math.sqrt(k)) * 0.5;
        // fades in just off the source, out with age (and at the old end of the chain)
        let al = n.a * Math.min(1, n.t / 0.08) * Math.pow(1 - k, 1.6);
        if (j === 0) al = 0;
        const o = v * 3, q = v * 2;
        P[o] = n.p.x + _s.x * w; P[o + 1] = n.p.y + _s.y * w; P[o + 2] = n.p.z + _s.z * w;
        P[o + 3] = n.p.x - _s.x * w; P[o + 4] = n.p.y - _s.y * w; P[o + 5] = n.p.z - _s.z * w;
        A[q] = 0; A[q + 1] = al; A[q + 2] = 1; A[q + 3] = al;
        v++;
      }
      for (let j = 0; j < len - 1; j++) {
        // (no strip across a gap: a jump in the source, a turn of the head, never a streak across the world)
        if (N[j].p.distanceToSquared(N[j + 1].p) > 0.04) continue;
        const a = (v0 + j) * 2, b = a + 2;
        I[ix++] = a; I[ix++] = a + 1; I[ix++] = b; I[ix++] = a + 1; I[ix++] = b + 1; I[ix++] = b;
      }
    }
    // (v counts nodes; each node is two vertices)
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.aux.needsUpdate = true; g.index.needsUpdate = true;
    g.setDrawRange(0, ix);
  }
  clear() { this.streams.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
}
