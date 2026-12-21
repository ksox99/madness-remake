import * as THREE from 'three';

// Distance culling for the level's small props (doors, extinguishers, bottles, paper stacks...).
// Each one costs the renderer CPU every frame however small it is on screen, and a town has
// over a thousand of them. Far ones are hidden; the game's own visible flag is kept apart, so
// a prop the game hid (a broken one) stays hidden when it comes back into range.
const _b = new THREE.Box3(), _s = new THREE.Sphere();
export class PropCull {
  constructor(env) { this.env = env; this.list = []; this.seen = new WeakSet(); this.i = 0; this.scanT = 0; }
  scan() {
    for (const o of this.env.group.children) {
      if (this.seen.has(o)) continue; this.seen.add(o);
      if (o.isLight || o.userData.deform || o.userData.rotor || o.userData.noCull) continue;
      _b.setFromObject(o); if (_b.isEmpty()) continue; _b.getBoundingSphere(_s);
      if (_s.radius > 7) continue;
      let own = o.visible, culled = false;
      Object.defineProperty(o, 'visible', { configurable: true, get: () => own && !culled, set: (v) => { own = v; } });
      this.list.push({ o, c: _s.center.clone().sub(o.position), d2: (110 + _s.radius * 25) ** 2, set: (v) => { culled = v; } });
    }
  }
  update(dt, cam) {
    if ((this.scanT -= dt) <= 0) { this.scanT = 4; this.scan(); }
    const L = this.list, n = L.length; if (!n) return;
    const p = cam.position, step = Math.max(64, n >> 3);
    for (let k = 0; k < step && k < n; k++) {
      const e = L[this.i = (this.i + 1) % n];
      if (e.o.parent !== this.env.group) continue;
      const q = e.o.position; e.set((q.x + e.c.x - p.x) ** 2 + (q.z + e.c.z - p.z) ** 2 > e.d2);
    }
  }
}
