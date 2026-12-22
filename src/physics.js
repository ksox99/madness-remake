// Position-based (Verlet) physics core used by every ragdoll, prop and controller.
import * as THREE from 'three';

export const H = 1 / 120;            // physics substep (seconds)
export const GRAVITY = -9.81;
const G_STEP = GRAVITY * H * H;

export class Particle {
  constructor(x, y, z, mass, radius) {
    this.p = new THREE.Vector3(x, y, z);
    this.o = this.p.clone();                 // previous position
    this.mass = mass;
    this.w = mass > 0 ? 1 / mass : 0;        // inverse mass
    this.r = radius;
    this.t = new THREE.Vector3(x, y, z);     // muscle target
    this.k = 0;                              // muscle strength (0..~0.5 per substep)
    this.friction = 0.55;
    this.blood = 0;                          // how soaked in blood this part is (0..1)
    this.detached = false;                   // severed from the body
    this.grounded = false;
    this.lastSmear = null;
  }
  addVel(vx, vy, vz) { this.o.x -= vx * H; this.o.y -= vy * H; this.o.z -= vz * H; }
  vel(out) { return out.subVectors(this.p, this.o).multiplyScalar(1 / H); }
  teleport(x, y, z) { this.p.set(x, y, z); this.o.set(x, y, z); }
}

// type 0 = exact distance, 1 = minimum distance, 2 = maximum distance
export class Constraint {
  constructor(a, b, rest, stiff = 1, type = 0) {
    this.a = a; this.b = b; this.rest = rest ?? a.p.distanceTo(b.p); this.stiff = stiff; this.type = type;
  }
  solve() {
    const a = this.a.p, b = this.b.p;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    if (this.type === 1 && len >= this.rest) return;
    if (this.type === 2 && len <= this.rest) return;
    const wa = this.a.w, wb = this.b.w, ws = wa + wb;
    if (ws === 0) return;
    const f = (len - this.rest) / (len * ws) * this.stiff;
    a.x += dx * wa * f; a.y += dy * wa * f; a.z += dz * wa * f;
    b.x -= dx * wb * f; b.y -= dy * wb * f; b.z -= dz * wb * f;
  }
}

export function integrate(particles, damping = 0.995) {
  for (const pt of particles) {
    const p = pt.p, o = pt.o;
    const vx = (p.x - o.x) * damping, vy = (p.y - o.y) * damping, vz = (p.z - o.z) * damping;
    o.copy(p);
    p.x += vx; p.y += vy + G_STEP; p.z += vz;
  }
}

// Muscles: a PD controller expressed as position corrections. Modifying p without o
// injects velocity, so this behaves like a damped spring towards the target pose.
// A muscle with a parent is internal: it pulls the limb toward its target and pushes the parent
// back by the same amount (momentum is kept), with damping on the velocity relative to the parent.
// Limbs can't drag a body around the world that way; only the root "balance" muscles (no parent) can.
// With rel, the target is taken relative to where the parent really is, not where it should be,
// so a shoved body carries its limb poses along with it.
export function applyMuscles(particles, tone, parents = null, rel = false, dampScale = 1) {
  if (tone <= 0) return;
  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    if (pt.k <= 0 || pt.detached) continue;
    const k = Math.min(0.6, pt.k * tone);
    const kd = Math.min(0.55, 0.77 * Math.sqrt(k)) * dampScale;
    const p = pt.p, o = pt.o, t = pt.t;
    const qi = parents && i < parents.length ? parents[i] : -1;
    const q = qi >= 0 ? particles[qi] : null;
    if (!q || q.detached) {
      p.x += (t.x - p.x) * k - (p.x - o.x) * kd;
      p.y += (t.y - p.y) * k - (p.y - o.y) * kd;
      p.z += (t.z - p.z) * k - (p.z - o.z) * kd;
      continue;
    }
    const qp = q.p, qo = q.o;
    const tx = rel ? qp.x + t.x - q.t.x : t.x, ty = rel ? qp.y + t.y - q.t.y : t.y, tz = rel ? qp.z + t.z - q.t.z : t.z;
    const dx = (tx - p.x) * k - ((p.x - o.x) - (qp.x - qo.x)) * kd;
    const dy = (ty - p.y) * k - ((p.y - o.y) - (qp.y - qo.y)) * kd;
    const dz = (tz - p.z) * k - ((p.z - o.z) - (qp.z - qo.z)) * kd;
    const m = pt.mass + q.mass, wi = q.mass / m, wq = pt.mass / m;
    p.x += dx * wi; p.y += dy * wi; p.z += dz * wi;
    qp.x -= dx * wq; qp.y -= dy * wq; qp.z -= dz * wq;
  }
}

// Arena: floor at y=0, square walls at +-half, axis-aligned boxes for cover.
export class Env {
  constructor(hx, hz, height, boxes) {
    this.hx = hx; this.hz = hz; this.height = height; this.boxes = boxes; // {min:Vector3,max:Vector3}
    this.holes = [];   // pits in the floor: {x0, x1, bottom}
    this.terrain = null;   // open maps: the ground's height everywhere, {heightAt(x, z)}
    this.grid = null;      // big maps: boxes filed by 8 m cell, so a query only looks at what's near
    this._bufs = [[], [], [], []]; this._bi = 0; this._stamp = 0;
  }
  // ---- broad phase: on a big map the boxes are filed in a grid of cells and only those near the
  // query are checked (an arena has a few dozen boxes and just checks them all)
  buildGrid(cell = 8) {
    this.cell = cell; this.grid = new Map();
    for (const b of this.boxes) this.file(b);
  }
  file(b) {
    const c = this.cell, i0 = Math.floor(b.min.x / c), i1 = Math.floor(b.max.x / c), j0 = Math.floor(b.min.z / c), j1 = Math.floor(b.max.z / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = (i + 4096) * 8192 + (j + 4096);
      let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
    }
  }
  // take a box out of the cells it was filed in (before it moves: see move)
  unfile(b) {
    if (!this.grid) return;
    const c = this.cell, i0 = Math.floor(b.min.x / c), i1 = Math.floor(b.max.x / c), j0 = Math.floor(b.min.z / c), j1 = Math.floor(b.max.z / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.grid.get((i + 4096) * 8192 + (j + 4096)), k = a ? a.indexOf(b) : -1;
      if (k >= 0) a.splice(k, 1);
    }
  }
  // a box that moves (a door swinging): new corners, filed again where it now is
  move(b, x0, y0, z0, x1, y1, z1) {
    this.unfile(b);
    b.min.set(x0, y0, z0); b.max.set(x1, y1, z1);
    if (this.grid) this.file(b);
  }
  // the boxes that could touch a circle of radius r round (x, z) (a few buffers take turns, so one
  // query can be made inside another's loop)
  near(x, z, r = 0.5) {
    if (!this.grid) return this.boxes;
    const out = this._bufs[this._bi = (this._bi + 1) & 3]; out.length = 0;
    const s = ++this._stamp, c = this.cell;
    const i0 = Math.floor((x - r) / c), i1 = Math.floor((x + r) / c), j0 = Math.floor((z - r) / c), j1 = Math.floor((z + r) / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.grid.get((i + 4096) * 8192 + (j + 4096));
      if (a) for (const b of a) if (b._s !== s) { b._s = s; out.push(b); }
    }
    // (stopped cars near the player: their tops, to climb and stand on; see Game.carTops. Not in
    // alongRay, so shots don't meet them: the car's own hull takes those)
    if (this.extra) for (const G of this.extra) {
      if (x + r < G.x0 || x - r > G.x1 || z + r < G.z0 || z - r > G.z1) continue;
      for (const b of G.cells) if (x + r >= b.min.x && x - r <= b.max.x && z + r >= b.min.z && z - r <= b.max.z) out.push(b);
    }
    return out;
  }
  // the boxes in every cell a ray crosses (in the xz plane), out to maxT
  alongRay(o, d, maxT) {
    if (!this.grid) return this.boxes;
    const out = this._bufs[this._bi = (this._bi + 1) & 3]; out.length = 0;
    const s = ++this._stamp, c = this.cell;
    let i = Math.floor(o.x / c), j = Math.floor(o.z / c);
    const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1;
    const dx = Math.abs(d.x) > 1e-9 ? c / Math.abs(d.x) : Infinity, dz = Math.abs(d.z) > 1e-9 ? c / Math.abs(d.z) : Infinity;
    let tx = Math.abs(d.x) > 1e-9 ? ((si > 0 ? (i + 1) * c - o.x : o.x - i * c) / Math.abs(d.x)) : Infinity;
    let tz = Math.abs(d.z) > 1e-9 ? ((sj > 0 ? (j + 1) * c - o.z : o.z - j * c) / Math.abs(d.z)) : Infinity;
    for (let n = 0; n < 4000; n++) {
      const a = this.grid.get((i + 4096) * 8192 + (j + 4096));
      if (a) for (const b of a) if (b._s !== s) { b._s = s; out.push(b); }
      if (tx < tz) { if (tx > maxT) break; i += si; tx += dx; } else { if (tz > maxT) break; j += sj; tz += dz; }
    }
    return out;
  }
  // the ground's height at (x, z): the open map's terrain, a pit's bottom, or 0
  floorAt(x, z) {
    if (this.terrain) return this.terrain.heightAt(x, z);
    return this.holes.length ? this.floorY(x) : 0;
  }
  // where a ray first meets the terrain (marched in steps no bigger than its clearance allows, the
  // slopes being no steeper than 45 degrees, then narrowed down), or -1
  rayTerrain(o, d, maxT) {
    const T = this.terrain;
    let t = 0, prev = o.y - T.heightAt(o.x, o.z);
    if (prev < -0.05) return -1;   // (starting under it: a body lying in a hollow; let it go)
    while (t < maxT) {
      const t2 = Math.min(maxT, t + Math.max(0.25, prev * 0.45));
      const y = o.y + d.y * t2, h = T.heightAt(o.x + d.x * t2, o.z + d.z * t2), diff = y - h;
      if (diff < 0) {
        let a = t, b = t2;
        for (let k = 0; k < 10; k++) { const m = (a + b) / 2; if (o.y + d.y * m - T.heightAt(o.x + d.x * m, o.z + d.z * m) < 0) b = m; else a = m; }
        return b;
      }
      t = t2; prev = diff;
      if (d.y > 0 && diff > 120) break;   // (climbing away into the sky)
    }
    return -1;
  }
  // the floor's height at x: 0, or the bottom of a pit
  floorY(x) {
    for (const h of this.holes) if (x > h.x0 && x < h.x1) return h.bottom;
    return 0;
  }
  holeAt(x) { for (const h of this.holes) if (x > h.x0 && x < h.x1) return h; return null; }

  collideParticle(pt) {
    const p = pt.p, r = pt.r;
    pt.grounded = false;
    const fy = this.terrain ? this.terrain.heightAt(p.x, p.z) + r : this.holes.length ? this.floorY(p.x) + r : r;
    if (p.y < fy) {
      p.y = fy;
      // friction against floor: bleed off horizontal velocity
      const f = pt.friction;
      pt.o.x += (p.x - pt.o.x) * f;
      pt.o.z += (p.z - pt.o.z) * f;
      if (pt.o.y > p.y) pt.o.y = p.y; // no bounce: kill downward velocity
      pt.grounded = true;
    }
    const lx = this.hx - r, lz = this.hz - r;
    if (p.x > lx) { p.x = lx; pt.o.x += (p.x - pt.o.x) * 0.3; }
    if (p.x < -lx) { p.x = -lx; pt.o.x += (p.x - pt.o.x) * 0.3; }
    if (p.z > lz) { p.z = lz; pt.o.z += (p.z - pt.o.z) * 0.3; }
    if (p.z < -lz) { p.z = -lz; pt.o.z += (p.z - pt.o.z) * 0.3; }
    for (const b of this.near(p.x, p.z, r)) {
      if (p.x < b.min.x - r || p.x > b.max.x + r || p.y < b.min.y - r || p.y > b.max.y + r || p.z < b.min.z - r || p.z > b.max.z + r) continue;
      // catwalks are solid from every side; only a body dropping through on purpose (S) passes
      if (b.oneWay && pt.noOneWay) continue;
      const cx = Math.max(b.min.x, Math.min(p.x, b.max.x));
      const cy = Math.max(b.min.y, Math.min(p.y, b.max.y));
      const cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
      let dx = p.x - cx, dy = p.y - cy, dz = p.z - cz;
      let d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r * r) continue;
      if (d2 < 1e-10) {
        // centre inside box: push out along the shallowest axis
        const pen = [p.x - b.min.x, b.max.x - p.x, p.y - b.min.y, b.max.y - p.y, p.z - b.min.z, b.max.z - p.z];
        let mi = 0; for (let i = 1; i < 6; i++) if (pen[i] < pen[mi]) mi = i;
        if (mi === 0) p.x = b.min.x - r; else if (mi === 1) p.x = b.max.x + r;
        else if (mi === 2) p.y = b.min.y - r; else if (mi === 3) p.y = b.max.y + r;
        else if (mi === 4) p.z = b.min.z - r; else p.z = b.max.z + r;
        continue;
      }
      const d = Math.sqrt(d2), push = (r - d) / d;
      p.x += dx * push; p.y += dy * push; p.z += dz * push;
      if (dy > 0.5 * d) { pt.grounded = true; pt.o.x += (p.x - (b.conv || 0) * H - pt.o.x) * pt.friction; pt.o.z += (p.z - pt.o.z) * pt.friction; }
    }
  }

  // Height of the walkable surface under (x,z): the floor, a block top or a catwalk deck, whichever
  // is highest without being above `maxY` (so you only land on things you're above).
  // open water at (x, z): its surface and how deep it is there, or null
  waterAt(x, z) {
    const W = this.water; if (!W || !W.length) return null;
    for (const w of W) {
      const dx = x - w.x, dz = z - w.z, dd = dx * dx + dz * dz; if (dd > w.r * w.r || (w.r0 && dd < w.r0 * w.r0)) continue;
      const d = w.y - this.floorAt(x, z);
      if (d > 0.02) { (this._wat || (this._wat = { y: 0, depth: 0 })).y = w.y; this._wat.depth = d; this._wat.pond = !!w.pond; return this._wat; }
    }
    return null;
  }
  groundAt(x, z, maxY = Infinity, skipOneWay = false, r = 0.12) {
    let g = this.terrain ? this.terrain.heightAt(x, z) : this.holes.length ? this.floorY(x) : 0;
    for (const b of this.near(x, z, r)) {
      if (b.max.y > maxY || b.max.y <= g || (skipOneWay && b.oneWay)) continue;
      if (x < b.min.x - r || x > b.max.x + r || z < b.min.z || z > b.max.z) continue;
      g = b.max.y;
    }
    return g;
  }

  // the ground to walk on: groundAt, except that a flight of stairs is a ramp (through the middle of
  // each riser), so a foot rises with it smoothly instead of stepping up a riser at a time (taken at a
  // run, the steps came faster than you rose and the next riser stopped you like a wall)
  walkAt(x, z, maxY = Infinity, skipOneWay = false, r = 0.12) {
    let g = this.terrain ? this.terrain.heightAt(x, z) : this.holes.length ? this.floorY(x) : 0;
    this.onRamp = false;
    for (const b of this.near(x, z, r)) {
      if (skipOneWay && b.oneWay) continue;
      if (x < b.min.x - r || x > b.max.x + r || z < b.min.z || z > b.max.z) continue;
      let top = b.max.y, ramp = false;
      if (b.stair) {
        const R = b.ramp !== undefined ? b.ramp : (b.ramp = this.stairRamp(b));
        if (R) {
          const lo = R.ax === 'x' ? b.min.x : b.min.z, hi = R.ax === 'x' ? b.max.x : b.max.z, c = R.ax === 'x' ? x : z;
          const t = Math.max(0, Math.min(1, R.s > 0 ? (c - lo) / (hi - lo) : (hi - c) / (hi - lo)));
          top = b.max.y + R.rise * (t - 0.5); ramp = true;
        }
      }
      if (top > maxY || top <= g) continue;
      g = top; this.onRamp = ramp;
    }
    return g;
  }
  // which way a step climbs, and to how much higher (the next step, or the deck at the top): the box
  // touching one of its sides that stands up to half a metre higher; null if there's none
  stairRamp(b) {
    let best = null;
    for (const n of this.boxes) {
      if (n === b) continue;
      const rise = n.max.y - b.max.y;
      if (rise < 0.05 || rise > 0.5 || n.min.y > b.max.y + 0.05) continue;
      const ovZ = n.min.z < b.max.z - 0.05 && n.max.z > b.min.z + 0.05, ovX = n.min.x < b.max.x - 0.05 && n.max.x > b.min.x + 0.05;
      let hit = null;
      if (ovZ && Math.abs(n.min.x - b.max.x) < 0.04) hit = { ax: 'x', s: 1 };
      else if (ovZ && Math.abs(n.max.x - b.min.x) < 0.04) hit = { ax: 'x', s: -1 };
      else if (ovX && Math.abs(n.min.z - b.max.z) < 0.04) hit = { ax: 'z', s: 1 };
      else if (ovX && Math.abs(n.max.z - b.min.z) < 0.04) hit = { ax: 'z', s: -1 };
      if (hit && (!best || rise < best.rise)) best = { ...hit, rise };
    }
    return best;
  }

  // An escalator tread's speed under a foot at (x, y), or 0
  conveyorAt(x, z, y) {
    // (the same 0.12 m reach as groundAt, so you ride the tread you're actually standing on)
    for (const b of this.near(x, z, 0.2)) if (b.conv && x >= b.min.x - 0.12 && x <= b.max.x + 0.12 && Math.abs(b.max.y - y) < 0.08) return b.conv;
    return 0;
  }

  // on (or just over) a flight of stairs at height y? Walking down one shouldn't count as falling.
  stairAt(x, y, z) {
    for (const b of (z == null ? this.boxes : this.near(x, z, 0.3))) if (b.stair && x >= b.min.x - 0.2 && x <= b.max.x + 0.2 && (z == null || (z >= b.min.z - 0.2 && z <= b.max.z + 0.2)) && b.max.y <= y + 0.05 && b.max.y > y - 0.36) return true;
    return false;
  }

  // The underside of whatever is overhead at (x,z): the lowest box bottom at or above y (Infinity if open).
  ceilingAt(x, z, y, r = 0.2) {
    let c = Infinity;
    for (const b of this.near(x, z, r)) {
      if (b.min.y < y || b.min.y >= c || x < b.min.x - r || x > b.max.x + r || z < b.min.z || z > b.max.z) continue;
      c = b.min.y;
    }
    return c;
  }

  // A ledge to grab: the nearest edge of a box top ahead of x (in direction dir = ±1), within
  // `reach` horizontally, whose top lies between yLo and yHi. Returns {x: edge, top, box} or null.
  ledgeAt(x, z, dir, yLo, yHi, reach = 0.5) {
    let best = null;
    for (const b of this.near(x, z, reach + 0.5)) {
      if (b.max.y < yLo || b.max.y > yHi || z < b.min.z || z > b.max.z) continue;
      const edge = dir > 0 ? b.min.x : b.max.x;
      const d = (edge - x) * dir;
      if (d < -0.15 || d > reach) continue;
      // room to stand up there?
      const cx = edge + dir * 0.35;
      if (this.near(cx, z, 0.1).some(o => o !== b && !o.oneWay && cx > o.min.x && cx < o.max.x && o.min.y < b.max.y + 1.6 && o.max.y > b.max.y + 0.05)) continue;
      if (!best || d < best.d) best = { x: edge, top: b.max.y, box: b, d };
    }
    return best;
  }

  // 2D circle collision for character controllers (xz plane), mutates v (Vector3 with x,z).
  // y0..y1 is the controller's body height: only solid boxes overlapping it block (catwalks never do).
  collideCircle(v, r, y0 = 0, y1 = 1.8, dropping = false) {
    const lx = this.hx - r, lz = this.hz - r;
    v.x = Math.max(-lx, Math.min(lx, v.x));
    v.z = Math.max(-lz, Math.min(lz, v.z));
    for (const b of this.near(v.x, v.z, r)) {
      if ((b.oneWay && dropping) || b.max.y < y0 + (b.stair ? 0.75 : 0.4) || b.min.y > y1) continue;   // (a step only blocks well above you: the walk up a flight is a ramp, see walkAt)
      if (b.full) { // spans the whole lane depth: a wall in side view, push out along x only
        if (v.x > b.min.x - r && v.x < b.max.x + r) v.x = v.x < (b.min.x + b.max.x) / 2 ? b.min.x - r : b.max.x + r;
        continue;
      }
      const cx = Math.max(b.min.x, Math.min(v.x, b.max.x));
      const cz = Math.max(b.min.z, Math.min(v.z, b.max.z));
      if (b.panel && b.panel.open(b.panel.U === 'x' ? cx : cz, y0, y1, r)) continue;   // (blown through, big enough to get through)
      const dx = v.x - cx, dz = v.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 < 1e-9) { // inside: push out shortest way
        const pen = [v.x - b.min.x, b.max.x - v.x, v.z - b.min.z, b.max.z - v.z];
        let mi = 0; for (let i = 1; i < 4; i++) if (pen[i] < pen[mi]) mi = i;
        if (mi === 0) v.x = b.min.x - r; else if (mi === 1) v.x = b.max.x + r; else if (mi === 2) v.z = b.min.z - r; else v.z = b.max.z + r;
        continue;
      }
      const d = Math.sqrt(d2);
      v.x += dx / d * (r - d); v.z += dz / d * (r - d);
    }
  }

  insideBox(x, y, z) {
    for (const b of this.near(x, z, 0)) if (x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z) return b;
    return null;
  }

  // Ray against floor, walls and boxes. Returns {t, kind, wall, normal} or null
  // (see: a line of sight, which goes through glass)
  raycast(o, d, maxT = 200, see = false) {
    let best = null;
    const consider = (t, kind, nx, ny, nz, wall = -1, box = null, tOut = 0) => {
      if (t > 1e-4 && t < maxT && (!best || t < best.t)) best = { t, kind, wall, normal: new THREE.Vector3(nx, ny, nz), box, tOut };
    };
    if (this.terrain) {
      const t = this.rayTerrain(o, d, maxT);
      if (t > 0) { const n = this.terrain.normalAt(o.x + d.x * t, o.z + d.z * t); consider(t, 'floor', n.x, n.y, n.z); }
    } else if (d.y < -1e-6) {
      let t = -o.y / d.y;
      const h = this.holes.length && this.holeAt(o.x + d.x * t);
      if (h) t = (h.bottom - o.y) / d.y;   // down into a pit (its side walls are boxes)
      consider(t, 'floor', 0, 1, 0);
    }
    const hx = this.hx, hz = this.hz;
    if (d.z < -1e-6) consider((-hz - o.z) / d.z, 'wall', 0, 0, 1, 0);
    if (d.z > 1e-6) consider((hz - o.z) / d.z, 'wall', 0, 0, -1, 1);
    if (d.x < -1e-6) consider((-hx - o.x) / d.x, 'wall', 1, 0, 0, 2);
    if (d.x > 1e-6) consider((hx - o.x) / d.x, 'wall', -1, 0, 0, 3);
    for (const b of this.alongRay(o, d, best ? best.t : maxT)) {
      if (see && b.glass) continue;
      let tmin = -Infinity, tmax = Infinity, axis = -1, sign = 0;
      for (let a = 0; a < 3; a++) {
        const oa = a === 0 ? o.x : a === 1 ? o.y : o.z;
        const da = a === 0 ? d.x : a === 1 ? d.y : d.z;
        const mn = a === 0 ? b.min.x : a === 1 ? b.min.y : b.min.z;
        const mx = a === 0 ? b.max.x : a === 1 ? b.max.y : b.max.z;
        if (Math.abs(da) < 1e-9) { if (oa < mn || oa > mx) { tmin = Infinity; break; } continue; }
        let t1 = (mn - oa) / da, t2 = (mx - oa) / da, s = -1;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
        if (t1 > tmin) { tmin = t1; axis = a; sign = s; }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) { tmin = Infinity; break; }
      }
      if (b.panel && tmin !== Infinity && tmin > 0 && axis >= 0) {   // a broken-up wall: it may have a hole here (damage.js)
        const r = b.panel.ray(o, d, tmin, tmax);
        if (!r) continue;
        if (r.n) { consider(r.t, 'box', r.n[0], r.n[1], r.n[2], -1, b, tmax); continue; }
      }
      if (tmin !== Infinity && tmin > 0 && axis >= 0) consider(tmin, 'box', axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0, -1, b, tmax);   // (and where the ray comes out of it: see Gunfire.trace)
    }
    if (best && best.kind === 'wall') {
      // walls are only 'height' tall
      const y = o.y + d.y * best.t;
      if (y > this.height) return null;
    }
    return best;
  }
}

// Closest points between segments p1q1 and p2q2. Returns {s,t,d2} (s on first, t on second)
const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _r = new THREE.Vector3();
export function segSeg(p1, q1, p2, q2) {
  _d1.subVectors(q1, p1); _d2.subVectors(q2, p2); _r.subVectors(p1, p2);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r);
  let s, t;
  if (a <= 1e-9 && e <= 1e-9) { s = t = 0; }
  else if (a <= 1e-9) { s = 0; t = THREE.MathUtils.clamp(f / e, 0, 1); }
  else {
    const c = _d1.dot(_r);
    if (e <= 1e-9) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
    else {
      const b = _d1.dot(_d2), den = a * e - b * b;
      s = den !== 0 ? THREE.MathUtils.clamp((b * f - c * e) / den, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = THREE.MathUtils.clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = THREE.MathUtils.clamp((b - c) / a, 0, 1); }
    }
  }
  const cx = p1.x + _d1.x * s - (p2.x + _d2.x * t);
  const cy = p1.y + _d1.y * s - (p2.y + _d2.y * t);
  const cz = p1.z + _d1.z * s - (p2.z + _d2.z * t);
  return { s, t, d2: cx * cx + cy * cy + cz * cz };
}

// Ray (origin o, unit dir d, length L) vs capsule (a,b,r). Returns {t (distance), s (along bone)} or null
const _end = new THREE.Vector3();
export function rayCapsule(o, d, L, a, b, r) {
  _end.copy(o).addScaledVector(d, L);
  const res = segSeg(o, _end, a, b);
  if (res.d2 > r * r) return null;
  const back = Math.sqrt(Math.max(0, r * r - res.d2));
  return { t: Math.max(0, res.s * L - back), s: res.t };
}

// Particle-particle collisions between two different bodies
// Returns the hardest closing speed among the contacts (m/s), so a bump can be felt.
export function collideBodies(A, B) {
  let hit = 0;
  for (const pa of A) {
    for (const pb of B) {
      const dx = pb.p.x - pa.p.x, dy = pb.p.y - pa.p.y, dz = pb.p.z - pa.p.z;
      const rr = pa.r + pb.r;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= rr * rr || d2 < 1e-10) continue;
      const d = Math.sqrt(d2), ws = pa.w + pb.w;
      if (ws <= 0) continue;                       // two planted feet
      const cv = ((pa.p.x - pa.o.x - pb.p.x + pb.o.x) * dx + (pa.p.y - pa.o.y - pb.p.y + pb.o.y) * dy + (pa.p.z - pa.o.z - pb.p.z + pb.o.z) * dz) / (d * H);
      if (cv > hit) hit = cv;
      const f = (rr - d) / (d * ws) * 0.8;
      pa.p.x -= dx * f * pa.w; pa.p.y -= dy * f * pa.w; pa.p.z -= dz * f * pa.w;
      pb.p.x += dx * f * pb.w; pb.p.y += dy * f * pb.w; pb.p.z += dz * f * pb.w;
    }
  }
  return hit;
}
