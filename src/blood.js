// Blood: simulated droplets, paintable floor/wall layers, pools, wall runs, wetness map.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);

function bloodColor(alpha, dark = 0) {
  const r = Math.floor(rand(105, 140) * (1 - dark * 0.55));
  const g = Math.floor(rand(0, 8));
  const b = Math.floor(rand(6, 16) * (1 - dark * 0.4));
  return `rgba(${r},${g},${b},${alpha})`;
}

// A big paintable surface made of canvas tiles, so only touched tiles get re-uploaded.
class PaintLayer {
  // u,v are metres across the surface; canvas y grows with v unless flipV
  constructor(widthM, heightM, ppm, cols, rows) {
    this.ppm = ppm; this.widthM = widthM; this.heightM = heightM;
    this.cols = cols; this.rows = rows;
    this.tileW = Math.ceil(widthM * ppm / cols);
    this.tileH = Math.ceil(heightM * ppm / rows);
    this.tiles = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = document.createElement('canvas');
      c.width = this.tileW; c.height = this.tileH;
      const ctx = c.getContext('2d');
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      this.tiles.push({ i, j, c, ctx, tex, dirty: false, sent: 0 });
    }
  }
  // draw(ctx) is called with ctx transformed so that 1 unit = 1 metre in (u,v)
  paint(u, v, radius, draw) {
    const ppm = this.ppm;
    const x0 = (u - radius) * ppm, x1 = (u + radius) * ppm, y0 = (v - radius) * ppm, y1 = (v + radius) * ppm;
    const i0 = Math.max(0, Math.floor(x0 / this.tileW)), i1 = Math.min(this.cols - 1, Math.floor(x1 / this.tileW));
    const j0 = Math.max(0, Math.floor(y0 / this.tileH)), j1 = Math.min(this.rows - 1, Math.floor(y1 / this.tileH));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const tile = this.tiles[j * this.cols + i];
      const ctx = tile.ctx;
      ctx.setTransform(ppm, 0, 0, ppm, -i * this.tileW, -j * this.tileH);
      draw(ctx);
      tile.dirty = true;
    }
  }
  // Send changed tiles to the GPU. A tile is re-uploaded whole (and its mipmaps rebuilt), so with
  // bodies bleeding everywhere this was megabytes a frame: now each tile goes at most every
  // ~0.1 s, and only `budget` tiles per call (the longest-waiting first). Returns how many went.
  flush(budget = 2, now = performance.now()) {
    let sent = 0;
    const due = this.tiles.filter(t => t.dirty && now - t.sent > 100).sort((a, b) => a.sent - b.sent);
    for (const t of due) {
      if (sent >= budget) break;
      t.tex.needsUpdate = true; t.dirty = false; t.sent = now; sent++;
      if (t.mesh) t.mesh.visible = true;
    }
    return sent;
  }
  clear() { for (const t of this.tiles) { t.ctx.setTransform(1, 0, 0, 1, 0, 0); t.ctx.clearRect(0, 0, t.c.width, t.c.height); t.tex.needsUpdate = true; if (t.mesh) t.mesh.visible = false; } }
}

// a blood plane covers a whole stretch of floor or wall but is mostly empty: alphaTest throws the
// empty pixels away before any lighting is worked out (it was ~40% of the GPU's work), and a tile
// isn't drawn at all until something has been painted on it
const bloodMat = (tex) => new THREE.MeshStandardMaterial({
  map: tex, transparent: true, alphaTest: 0.03, roughness: 0.18, metalness: 0.05, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});

export class BloodSystem {
  constructor(scene, env) {
    this.scene = scene; this.env = env;
    this.group = new THREE.Group(); scene.add(this.group);
    const hx = env.hx, hz = env.hz;
    this.hx = hx; this.hz = hz;

    // ---- floor layer ----
    // (a deep arena floor is tiled both ways; the side-on lane is one row)
    const cols = Math.ceil(hx * 2 / 8), rows = Math.max(1, Math.ceil(hz * 2 / 8));
    this.floor = new PaintLayer(hx * 2, hz * 2, 50, cols, rows);
    for (const t of this.floor.tiles) {
      // the last canvas tile may be a few px larger than its share: size the plane to match the canvas
      const wM = this.floor.tileW / 50, hM = this.floor.tileH / 50;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), bloodMat(t.tex));
      t.mesh = m; m.visible = false;
      m.rotation.x = -Math.PI / 2;
      m.position.set(-hx + t.i * wM + wM / 2, 0.004, -hz + t.j * hM + hM / 2);
      m.receiveShadow = true;
      m.renderOrder = 1;
      this.group.add(m);
    }
    // ---- wall layers: 0 = back wall (z=-hz), 1 = front (z=+hz: only an arena has one), 2 = left end (x=-hx), 3 = right end (x=+hx)
    this.walls = [];
    const wallDefs = [
      { w: 0, len: hx * 2, place: (m, wM, hM, t) => { m.position.set(-hx + t.i * wM + wM / 2, env.height - hM / 2, -hz + 0.004); } },
      env.arena ? { w: 1, len: hx * 2, place: (m, wM, hM, t) => { m.position.set(hx - t.i * wM - wM / 2, env.height - hM / 2, hz - 0.004); m.rotation.y = Math.PI; } } : null,
      { w: 2, len: hz * 2, place: (m, wM, hM) => { m.position.set(-hx + 0.004, env.height - hM / 2, hz - wM / 2); m.rotation.y = Math.PI / 2; } },
      { w: 3, len: hz * 2, place: (m, wM, hM) => { m.position.set(hx - 0.004, env.height - hM / 2, -hz + wM / 2); m.rotation.y = -Math.PI / 2; } },
    ];
    for (const def of wallDefs) {
      if (!def) { this.walls.push(null); continue; }
      const c = Math.max(1, Math.ceil(def.len / 8));
      const layer = new PaintLayer(def.len, env.height, 50, c, 1);
      for (const t of layer.tiles) {
        const wM = layer.tileW / 50, hM = layer.tileH / 50;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), bloodMat(t.tex));
        t.mesh = m; m.visible = false;
        m.userData.cols = c;
        def.place(m, wM, hM, t);
        m.receiveShadow = true;
        this.group.add(m);
      }
      this.walls.push(layer);
    }

    // ---- deck layers: catwalk and block tops catch blood too ----
    this.decks = [];
    for (const b of env.boxes) {
      if (!b.deck) continue;
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      const layer = new PaintLayer(w, d, 50, Math.max(1, Math.ceil(w / 8)), 1);
      for (const t of layer.tiles) {
        const wM = layer.tileW / 50, hM = layer.tileH / 50;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), bloodMat(t.tex));
        t.mesh = m; m.visible = false;
        m.rotation.x = -Math.PI / 2;
        m.position.set(b.min.x + t.i * wM + wM / 2, b.max.y + 0.004, b.min.z + hM / 2);
        m.renderOrder = 1;
        this.group.add(m);
      }
      b.layer = layer;
      this.decks.push(layer);
    }

    // ---- wetness grid (litres per cell, used for footprints and soaking) ----
    this.gridRes = 0.25;
    this.gridNX = Math.ceil(hx * 2 / this.gridRes);
    this.gridNZ = Math.ceil(hz * 2 / this.gridRes);
    this.wet = new Float32Array(this.gridNX * this.gridNZ);

    // ---- droplets ----
    const N = this.N = 16000;
    this.pos = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.size = new Float32Array(N);       // visual + volume proxy (metres)
    this.life = new Float32Array(N);
    this.alive = new Uint8Array(N);
    this.cursor = 0;
    const g = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(new Float32Array(N), 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.posAttr);
    g.setAttribute('psize', this.sizeAttr);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { scale: { value: 800 } },
      vertexShader: `
        attribute float psize; uniform float scale; varying float vS;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vS = psize;
          gl_PointSize = psize>0.0 ? clamp(psize*scale*1.8/ max(-mv.z, 1.0), 2.0, 96.0) : 0.0; gl_Position = projectionMatrix*mv; if (mv.z > -1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `
        varying float vS;
        void main(){ vec2 c = gl_PointCoord-0.5; float d = dot(c,c); if(d>0.25) discard;
          float hl = smoothstep(0.08,0.0,length(c-vec2(-0.12,-0.12)));
          vec3 col = mix(vec3(0.33,0.0,0.02), vec3(0.62,0.05,0.07), 1.0-d*3.0) + hl*0.35;
          gl_FragColor = vec4(col,1.0); }`,
    }));
    this.points.frustumCulled = false;
    this.group.add(this.points);

    this.pools = [];
    this.runs = [];      // wall drips running down
    this.totalSpilled = 0;
  }

  // ------------- emission -------------
  emit(x, y, z, vx, vy, vz, size) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.N;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.size[i] = size; this.life[i] = 6; this.alive[i] = 1;
  }

  // Cone spray, e.g. exit wound mist. dir must be normalised.
  spray(p, dir, count, speed, spread, size = 0.025) {
    for (let n = 0; n < count; n++) {
      const s = speed * rand(0.35, 1.1);
      const vx = dir.x + rand(-spread, spread), vy = dir.y + rand(-spread, spread) + 0.1, vz = dir.z + rand(-spread, spread);
      const l = Math.hypot(vx, vy, vz) || 1;
      this.emit(p.x, p.y, p.z, vx / l * s, vy / l * s, vz / l * s, size * rand(0.4, 1.4));
    }
  }

  // ------------- painting helpers -------------
  cell(x, z) {
    const i = Math.floor((x + this.hx) / this.gridRes), j = Math.floor((z + this.hz) / this.gridRes);
    if (i < 0 || j < 0 || i >= this.gridNX || j >= this.gridNZ) return -1;
    return j * this.gridNX + i;
  }
  addWet(x, z, amt) { const c = this.cell(x, z); if (c >= 0) this.wet[c] = Math.min(3, this.wet[c] + amt); }
  wetAt(x, z) { const c = this.cell(x, z); return c >= 0 ? this.wet[c] : 0; }
  takeWet(x, z, amt) { const c = this.cell(x, z); if (c >= 0) this.wet[c] = Math.max(0, this.wet[c] - amt); }
  wallUV(w, x, y, z) {
    const u = w === 0 ? x + this.hx : w === 1 ? this.hx - x : w === 2 ? this.hz - z : z + this.hz;
    return [u, this.env.height - y];
  }

  splatFloor(x, z, size, vx, vz) {
    const u = x + this.hx, v = z + this.hz;
    const sp = Math.hypot(vx, vz);
    const r = size * 1.05;
    const ang = Math.atan2(vz, vx);
    const stretch = 1 + Math.min(3, sp * 0.35);
    this.floor.paint(u, v, r * stretch * 2 + 0.2, (ctx) => {
      ctx.fillStyle = bloodColor(0.85);
      ctx.beginPath();
      ctx.ellipse(u, v, r * stretch, r, ang, 0, Math.PI * 2);
      ctx.fill();
      if (sp > 2.5) { // satellite droplets thrown ahead
        const n = 1 + Math.floor(Math.random() * 3);
        for (let k = 0; k < n; k++) {
          const d = r * stretch * rand(1.2, 3.5), a = ang + rand(-0.35, 0.35);
          ctx.beginPath();
          ctx.arc(u + Math.cos(a) * d, v + Math.sin(a) * d, r * rand(0.15, 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    this.addWet(x, z, size * 2);
  }

  splatDeck(b, x, z, size, vx, vz) {
    const u = x - b.min.x, v = z - b.min.z, r = size * 1.05;
    const stretch = 1 + Math.min(3, Math.hypot(vx, vz) * 0.35), ang = Math.atan2(vz, vx);
    b.layer.paint(u, v, r * stretch * 2 + 0.1, (ctx) => {
      ctx.fillStyle = bloodColor(0.85);
      ctx.beginPath(); ctx.ellipse(u, v, r * stretch, r, ang, 0, Math.PI * 2); ctx.fill();
    });
  }

  splatWall(w, x, y, z, size, vel) {
    if (!this.walls[w]) return;
    const [u, v] = this.wallUV(w, x, y, z);
    const r = size * 1.15;
    const sp = vel.length();
    this.walls[w].paint(u, v, r * 4 + 0.1, (ctx) => {
      ctx.fillStyle = bloodColor(0.85);
      ctx.beginPath(); ctx.arc(u, v, r * (1 + Math.min(1.5, sp * 0.1)), 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(u + rand(-r, r) * 3, v + rand(-r, r) * 3, r * rand(0.1, 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    if (size > 0.016 && Math.random() < 0.4 && y > 0.1)
      this.runs.push({ w, u, v, vol: size * rand(3, 9), speed: rand(0.05, 0.2), width: r * rand(0.25, 0.5) });
  }

  bulletHole(hit, point) {
    const dark = 'rgba(18,18,20,0.9)';
    if (hit.kind === 'floor') {
      this.floor.paint(point.x + this.hx, point.z + this.hz, 0.05, (ctx) => {
        ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(point.x + this.hx, point.z + this.hz, 0.018, 0, Math.PI * 2); ctx.fill();
      });
    } else if (hit.kind === 'wall' && this.walls[hit.wall]) {
      const w = hit.wall;
      const [u, v] = this.wallUV(w, point.x, point.y, point.z);
      this.walls[w].paint(u, v, 0.05, (ctx) => { ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(u, v, 0.02, 0, Math.PI * 2); ctx.fill(); });
    }
  }

  // blast scorch: a soot burst on the floor under the explosion, and on the back wall behind it
  scorch(pos, r) {
    const soot = (ctx, u, v, rr) => {
      const g = ctx.createRadialGradient(u, v, 0, u, v, rr);
      g.addColorStop(0, 'rgba(8,7,6,0.85)'); g.addColorStop(0.5, 'rgba(14,12,10,0.5)'); g.addColorStop(1, 'rgba(20,18,16,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(u, v, rr, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 10; k++) { // streaks radiating out
        const a = Math.random() * Math.PI * 2, l = rr * (0.8 + Math.random() * 0.6);
        ctx.strokeStyle = 'rgba(10,9,8,0.35)'; ctx.lineWidth = rr * 0.06;
        ctx.beginPath(); ctx.moveTo(u, v); ctx.lineTo(u + Math.cos(a) * l, v + Math.sin(a) * l); ctx.stroke();
      }
    };
    const fr = r * Math.max(0, 1 - pos.y / (r * 2.5));
    if (fr > 0.1) { const u = pos.x + this.hx, v = pos.z + this.hz; this.floor.paint(u, v, fr * 1.5, (ctx) => soot(ctx, u, v, fr)); }
    const wr = r * Math.max(0, 1 - (pos.z + this.hz) / (r * 2.2));
    if (wr > 0.1) { const [u, v] = this.wallUV(0, pos.x, pos.y, pos.z); this.walls[0].paint(u, v, wr * 1.5, (ctx) => soot(ctx, u, v, wr)); }
    for (const w of [2, 3]) {
      const d = w === 2 ? pos.x + this.hx : this.hx - pos.x;
      const er = r * Math.max(0, 1 - d / (r * 2));
      if (er > 0.1) { const [u, v] = this.wallUV(w, pos.x, pos.y, pos.z); this.walls[w].paint(u, v, er * 1.5, (ctx) => soot(ctx, u, v, er)); }
    }
    // the heat cooks off nearby wet blood
    const c = this.cell(pos.x, pos.z); if (c >= 0) this.wet[c] *= 0.3;
  }

  footprint(x, z, angle, left, alpha) {
    const u = x + this.hx, v = z + this.hz;
    this.floor.paint(u, v, 0.2, (ctx) => {
      ctx.save();
      ctx.translate(u, v); ctx.rotate(angle);
      ctx.fillStyle = bloodColor(alpha, 0.2);
      ctx.beginPath(); ctx.ellipse(0.02, 0, 0.065, 0.04, 0, 0, Math.PI * 2); ctx.fill();   // sole
      ctx.beginPath(); ctx.ellipse(-0.085, 0, 0.035, 0.033, 0, 0, Math.PI * 2); ctx.fill(); // heel
      ctx.restore();
    });
  }

  smear(x0, z0, x1, z1, width, alpha) {
    const u0 = x0 + this.hx, v0 = z0 + this.hz, u1 = x1 + this.hx, v1 = z1 + this.hz;
    const r = Math.hypot(u1 - u0, v1 - v0) + width;
    this.floor.paint((u0 + u1) / 2, (v0 + v1) / 2, r, (ctx) => {
      ctx.strokeStyle = bloodColor(alpha, 0.1);
      ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); ctx.stroke();
    });
    this.addWet(x1, z1, alpha * 0.02);
  }

  // Blood flowing straight out of a body lying on the floor collects into pools
  deposit(x, z, litres) {
    if (this.env.holes.length && this.env.floorY(x) < 0) return;
    this.totalSpilled += litres;
    let best = null, bd = 0.35;
    for (const p of this.pools) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
    if (!best) {
      if (this.pools.length > 160) this.pools.shift();
      best = { x, z, vol: 0, drawn: 0, seed: Math.random() * 100 };
      this.pools.push(best);
    }
    // the pool's centre creeps toward where new blood arrives
    const w = litres / (best.vol + litres);
    best.x += (x - best.x) * w; best.z += (z - best.z) * w;
    best.vol += litres;
  }

  // a droplet landing in or next to a pool adds to it (doesn't start new ones: spray stays spatter)
  feedPool(x, z, litres) {
    if (this.env.holes.length && this.env.floorY(x) < 0) return;
    for (const p of this.pools) if (Math.abs(p.x - x) < p.drawn + 0.3 && Math.abs(p.z - z) < p.drawn + 0.3) { p.vol += litres; return; }
  }

  updatePools() {
    for (const p of this.pools) {
      const target = Math.min(1.7, Math.sqrt(p.vol * 0.001 / 0.0016 / Math.PI)); // litres spread as a ~1.6mm film
      if (target - p.drawn < 0.012) continue;
      const r = Math.min(target, p.drawn + 0.03);
      p.drawn = r;
      const u = p.x + this.hx, v = p.z + this.hz;
      this.floor.paint(u, v, r * 1.4, (ctx) => {
        ctx.fillStyle = bloodColor(0.22, 0.15);
        for (let k = 0; k < 4; k++) {
          const a = p.seed + k * 1.7, o = r * 0.22;
          ctx.beginPath();
          ctx.arc(u + Math.cos(a) * o, v + Math.sin(a) * o, r * (0.75 + 0.1 * k), 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // spread wetness over the pool's area
      const cells = Math.max(1, Math.ceil(r / this.gridRes));
      for (let a = -cells; a <= cells; a++) for (let b = -cells; b <= cells; b++) {
        if (a * a + b * b > cells * cells) continue;
        this.addWet(p.x + a * this.gridRes, p.z + b * this.gridRes, 0.05);
      }
    }
  }

  updateRuns(dt) {
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i];
      const v0 = r.v;
      r.v += r.speed * dt;
      r.speed *= 0.995;
      r.vol -= dt * 0.04;
      r.u += Math.sin(r.v * 9 + r.u) * 0.0015;
      const layer = this.walls[r.w];
      const done = r.vol <= 0 || r.v >= this.env.height - 0.01;
      layer.paint(r.u, r.v, 0.05, (ctx) => {
        ctx.strokeStyle = bloodColor(0.9);
        ctx.lineWidth = Math.max(0.006, r.width * Math.min(1, r.vol * 10)); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(r.u, v0); ctx.lineTo(r.u, r.v); ctx.stroke();
        if (r.vol <= 0) { ctx.fillStyle = bloodColor(0.9); ctx.beginPath(); ctx.arc(r.u, r.v, r.width * 0.9, 0, Math.PI * 2); ctx.fill(); }
      });
      if (done) this.runs.splice(i, 1);
    }
  }

  update(dt) {
    const N = this.N, pos = this.pos, vel = this.vel, env = this.env, hx = this.hx, hz = this.hz;
    const sizes = this.sizeAttr.array;
    const g = -9.81 * dt;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      if (!this.alive[i]) { sizes[i] = 0; continue; }
      const k = i * 3;
      vel[k + 1] += g;
      const drag = 1 - 0.6 * dt;
      vel[k] *= drag; vel[k + 2] *= drag;
      pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      this.life[i] -= dt;
      const x = pos[k], y = pos[k + 1], z = pos[k + 2], s = this.size[i];
      let dead = this.life[i] <= 0;
      if (y <= 0.005) {
        const fy = this.env.holes.length ? this.env.floorY(x) : 0;
        if (fy === 0) { this.splatFloor(x, z, s, vel[k], vel[k + 2]); this.feedPool(x, z, s * s * 6); dead = true; }
        else if (y <= fy + 0.005) dead = true;   // into a pit: gone
      }
      else if (x <= -hx || x >= hx || z <= -hz || z >= hz) {
        const w = z <= -hz ? 0 : z >= hz ? 1 : x <= -hx ? 2 : 3;
        if (y < env.height) this.splatWall(w, Math.max(-hx, Math.min(hx, x)), y, Math.max(-hz, Math.min(hz, z)), s, tmp.set(vel[k], vel[k + 1], vel[k + 2]));
        dead = true;
      } else {
        const b = env.insideBox(x, y, z);
        if (b) { if (b.layer && y > b.max.y - 0.15 && vel[k + 1] < 0) this.splatDeck(b, x, z, s, vel[k], vel[k + 2]); dead = true; }
      }
      if (dead) { this.alive[i] = 0; sizes[i] = 0; pos[k + 1] = -10; }
      else sizes[i] = s;
    }
    this.posAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.updatePools();
    this.updateRuns(dt);
    // puddles slowly soak into concrete / dry, so footprints don't last forever
    const decay = 1 - dt * 0.004;
    for (let i = 0; i < this.wet.length; i++) if (this.wet[i] > 0) this.wet[i] *= decay;
    // a shared budget of tile uploads per frame across every painted surface
    let budget = 3; const now = performance.now();
    budget -= this.floor.flush(budget, now);
    for (const w of this.walls) if (w && budget > 0) budget -= w.flush(budget, now);
    for (const d of this.decks) if (budget > 0) budget -= d.flush(budget, now);
    this.uploads = (this.uploads || 0) + 3 - budget;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material?.map) o.material.map.dispose(); });
  }

  reset() {
    this.alive.fill(0); this.pools.length = 0; this.runs.length = 0; this.wet.fill(0);
    this.floor.clear(); for (const w of this.walls) if (w) w.clear(); for (const d of this.decks) d.clear();
    this.totalSpilled = 0;
  }
}
