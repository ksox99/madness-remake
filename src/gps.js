// The GPS: the roads as a graph (the dirt roads between the places, the town's streets and the lanes
// out of it), and the shortest way along them from where you are to where you're going. A route is a
// line of points: from you to the nearest road, along the roads, and off them again to the place.
// Built once per map (lazily: the first time a route's asked for).

const STEP = 6;           // metres between the graph's points along a road
const CELL = 24;          // the buckets the points are filed in (for finding the nearest)

export class GPS {
  constructor(env) {
    this.env = env;
    const lines = [...(env.roads || []), ...(env.streets || [])].filter(l => l && l.length >= 2);
    const P = this.P = [];          // points: { x, z }
    const A = this.A = [];          // neighbours: [[j, cost], ...]
    const key = new Map(), grid = this.grid = new Map();
    const node = (x, z) => {
      const k = `${Math.round(x / 3)},${Math.round(z / 3)}`;
      let i = key.get(k);
      if (i == null) { i = P.length; P.push({ x, z }); A.push([]); key.set(k, i); const c = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`; let b = grid.get(c); if (!b) grid.set(c, b = []); b.push(i); }
      return i;
    };
    const link = (i, j) => { if (i === j) return; const d = Math.hypot(P[i].x - P[j].x, P[i].z - P[j].z); if (!A[i].some(e => e[0] === j)) { A[i].push([j, d]); A[j].push([i, d]); } };
    const ends = [];
    for (const [li, l] of lines.entries()) {
      // (walk the line, a point every STEP metres, the corners kept)
      let prev = node(l[0].x, l[0].z), acc = 0; ends.push([prev, li]);
      for (let k = 1; k < l.length; k++) {
        const a = l[k - 1], b = l[k], L = Math.hypot(b.x - a.x, b.z - a.z);
        if (L < 1e-6) continue;
        let t = STEP - acc;
        while (t < L) { const i = node(a.x + (b.x - a.x) * t / L, a.z + (b.z - a.z) * t / L); link(prev, i); prev = i; t += STEP; }
        acc = (acc + L) % STEP;
        if (k === l.length - 1 || L > STEP * 1.5) { const i = node(b.x, b.z); link(prev, i); prev = i; acc = 0; }
      }
      ends.push([prev, li]);
    }
    // (where one road ends near another (a dirt road stopping at the edge of town, a lane meeting a
    // street): joined, straight across)
    for (const [i] of ends) {
      let best = -1, bd = 45;
      for (const j of this.near(P[i].x, P[i].z, 45)) { if (j === i || A[i].some(e => e[0] === j)) continue; const d = Math.hypot(P[j].x - P[i].x, P[j].z - P[i].z); if (d < bd && d > 0.5) { bd = d; best = j; } }
      if (best >= 0) link(i, best);
    }
    // (anything still cut off from the rest, joined to it where they come closest: one network)
    for (let pass = 0; pass < 12; pass++) {
      const comp = new Int32Array(P.length).fill(-1), sizes = [];
      for (let i = 0; i < P.length; i++) { if (comp[i] >= 0) continue; const c = sizes.length; let st = [i], n = 0; comp[i] = c; while (st.length) { const u = st.pop(); n++; for (const [v] of A[u]) if (comp[v] < 0) { comp[v] = c; st.push(v); } } sizes.push(n); }
      if (sizes.length < 2) break;
      const main = sizes.indexOf(Math.max(...sizes));
      for (let c = 0; c < sizes.length; c++) {
        if (c === main) continue;
        let bi = -1, bj = -1, bd = Infinity;
        for (let i = 0; i < P.length; i++) { if (comp[i] !== c) continue; for (let j = 0; j < P.length; j++) { if (comp[j] !== main) continue; const d = (P[i].x - P[j].x) ** 2 + (P[i].z - P[j].z) ** 2; if (d < bd) { bd = d; bi = i; bj = j; } } }
        if (bi >= 0) link(bi, bj);
      }
    }
  }
  near(x, z, r) {
    const out = [], c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), d0 = Math.floor((z - r) / CELL), d1 = Math.floor((z + r) / CELL);
    for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const bk = this.grid.get(`${a},${b}`); if (bk) out.push(...bk); }
    return out;
  }
  nearest(x, z) {
    let best = -1, bd = Infinity;
    for (let r = 30; r <= 2000 && best < 0; r *= 2) for (const i of this.near(x, z, r)) { const d = Math.hypot(this.P[i].x - x, this.P[i].z - z); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  // the way from (ax, az) to (bx, bz): A* over the roads
  route(ax, az, bx, bz) {
    const direct = Math.hypot(bx - ax, bz - az);
    if (!this.P.length || direct < 50) return [{ x: ax, z: az }, { x: bx, z: bz }];
    const s = this.nearest(ax, az), t = this.nearest(bx, bz), P = this.P;
    if (s < 0 || t < 0) return [{ x: ax, z: az }, { x: bx, z: bz }];
    // (if getting on the road and off again's longer than going straight there, go straight)
    const off = Math.hypot(P[s].x - ax, P[s].z - az) + Math.hypot(P[t].x - bx, P[t].z - bz);
    if (off > direct * 0.9) return [{ x: ax, z: az }, { x: bx, z: bz }];
    const g = new Map([[s, 0]]), from = new Map(), h = (i) => Math.hypot(P[i].x - P[t].x, P[i].z - P[t].z);
    const heap = [[h(s), s]], done = new Set();
    const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    let found = false, n = 0;
    while (heap.length && n++ < 60000) {
      const [, i] = pop(); if (done.has(i)) continue; done.add(i);
      if (i === t) { found = true; break; }
      const gi = g.get(i);
      for (const [j, c] of this.A[i]) { const ng = gi + c; if (ng < (g.get(j) ?? Infinity)) { g.set(j, ng); from.set(j, i); push([ng + h(j), j]); } }
    }
    if (!found) return [{ x: ax, z: az }, { x: bx, z: bz }];
    const path = []; for (let i = t; i != null; i = from.get(i)) path.push(P[i]);
    path.reverse();
    return [{ x: ax, z: az }, ...path, { x: bx, z: bz }];
  }
}
