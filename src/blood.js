// Blood: simulated droplets, paintable floor/wall layers, pools, wall runs, wetness map.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a);
const _sv = new THREE.Vector3();
const _hn = new THREE.Vector3(), _hp = new THREE.Vector3(), _hs = new THREE.Vector3(), _hz = new THREE.Vector3(0, 0, 1), _hq = new THREE.Quaternion(), _hr = new THREE.Quaternion(), _hm = new THREE.Matrix4();

function bloodColor(alpha, dark = 0) {
  const r = Math.floor(rand(105, 140) * (1 - dark * 0.55));
  const g = Math.floor(rand(0, 8));
  const b = Math.floor(rand(6, 16) * (1 - dark * 0.4));
  return `rgba(${r},${g},${b},${alpha})`;
}

// Bullet-hole textures, drawn once: a hole in concrete (a black core, a dark scorched ring, a
// pale chipped crater with cracks), and one in a body (a black core, raw red, a torn dark rim)
const _hc = new THREE.Color();
function holeTexture(flesh) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), m = S / 2;
  if (!flesh) {
    // chips knocked out round it, pale dust
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, r0 = S * 0.12, r1 = S * (0.26 + Math.random() * 0.2);
      g.strokeStyle = `rgba(${150 + Math.random() * 40 | 0},${150 + Math.random() * 40 | 0},${150 + Math.random() * 40 | 0},${0.12 + Math.random() * 0.2})`;   // (grey: tinted to the wall)
      g.lineWidth = S * (0.015 + Math.random() * 0.03);
      g.beginPath(); g.moveTo(m + Math.cos(a) * r0, m + Math.sin(a) * r0); g.lineTo(m + Math.cos(a) * r1, m + Math.sin(a) * r1); g.stroke();
    }
    let gr = g.createRadialGradient(m, m, 0, m, m, S * 0.3);
    gr.addColorStop(0, 'rgba(40,40,40,0.95)'); gr.addColorStop(0.6, 'rgba(90,90,90,0.6)'); gr.addColorStop(1, 'rgba(120,120,120,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(m, m, S * 0.3, 0, Math.PI * 2); g.fill();
    // hairline cracks
    g.strokeStyle = 'rgba(25,24,22,0.55)'; g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      let a = Math.random() * Math.PI * 2, r = S * 0.1, x = m + Math.cos(a) * r, y = m + Math.sin(a) * r;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { a += (Math.random() - 0.5) * 0.9; r += S * (0.05 + Math.random() * 0.06); x = m + Math.cos(a) * r; y = m + Math.sin(a) * r; g.lineTo(x, y); }
      g.stroke();
    }
  } else {
    // torn cloth and bruised skin round a raw wound
    g.fillStyle = 'rgba(150,10,16,0.95)';
    g.beginPath();
    for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, r = S * (0.34 + Math.random() * 0.14); i ? g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r) : g.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); }
    g.closePath(); g.fill();
    const gr = g.createRadialGradient(m, m, 0, m, m, S * 0.32);
    gr.addColorStop(0, 'rgba(230,30,36,1)'); gr.addColorStop(0.6, 'rgba(190,16,24,1)'); gr.addColorStop(1, 'rgba(160,10,18,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(m, m, S * 0.32, 0, Math.PI * 2); g.fill();
  }
  // the hole itself
  const core = flesh ? 0.08 : 0.1;
  const gr = g.createRadialGradient(m, m, 0, m, m, S * core * 1.5);
  gr.addColorStop(0, flesh ? 'rgba(30,0,3,1)' : 'rgba(4,2,2,1)'); gr.addColorStop(0.65, flesh ? 'rgba(70,0,6,1)' : 'rgba(10,10,10,1)'); gr.addColorStop(1, flesh ? 'rgba(170,10,18,0)' : 'rgba(30,30,30,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(m, m, S * core * 1.5, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function fleshHoleTexture() { return holeTexture(true); }

// A big paintable surface made of canvas tiles, so only touched tiles get re-uploaded.
class PaintLayer {
  // u,v are metres across the surface; canvas y grows with v unless flipV
  // (lazy: a tile's canvas is only made the first time something is painted on it, and makeMesh(tile)
  // is called then to put it in the world: a mile of open ground can't have them all up front)
  constructor(widthM, heightM, ppm, cols, rows, makeMesh = null) {
    this.ppm = ppm; this.widthM = widthM; this.heightM = heightM;
    this.cols = cols; this.rows = rows;
    this.tileW = Math.ceil(widthM * ppm / cols);
    this.tileH = Math.ceil(heightM * ppm / rows);
    this.tiles = [];
    this.makeMesh = makeMesh;
    if (makeMesh) { this.at = new Map(); return; }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) this.tiles.push(this.newTile(i, j));
  }
  newTile(i, j) {
    const c = document.createElement('canvas');
    c.width = this.tileW; c.height = this.tileH;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { i, j, c, ctx, tex, dirty: false, sent: 0 };
  }
  tile(i, j) {
    if (!this.at) return this.tiles[j * this.cols + i];
    const k = j * this.cols + i;
    let t = this.at.get(k);
    if (!t) { t = this.newTile(i, j); this.at.set(k, t); this.tiles.push(t); this.makeMesh(t); }
    return t;
  }
  // draw(ctx) is called with ctx transformed so that 1 unit = 1 metre in (u,v)
  paint(u, v, radius, draw) {
    const ppm = this.ppm;
    const x0 = (u - radius) * ppm, x1 = (u + radius) * ppm, y0 = (v - radius) * ppm, y1 = (v + radius) * ppm;
    const i0 = Math.max(0, Math.floor(x0 / this.tileW)), i1 = Math.min(this.cols - 1, Math.floor(x1 / this.tileW));
    const j0 = Math.max(0, Math.floor(y0 / this.tileH)), j1 = Math.min(this.rows - 1, Math.floor(y1 / this.tileH));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const tile = this.tile(i, j);
      const ctx = tile.ctx;
      ctx.setTransform(ppm, 0, 0, ppm, -i * this.tileW, -j * this.tileH);
      draw(ctx);
      tile.dirty = true;
    }
  }
  // the same, onto the tiles' roughness instead (white: matte): soot is dry, blood is wet, and both are
  // painted on one layer. A tile gets a roughness map the first time anything's painted on it here,
  // filled with the layer's own roughness, and the material's roughness goes to 1 to read it
  paintMatte(u, v, radius, draw) {
    const ppm = this.ppm;
    const x0 = (u - radius) * ppm, x1 = (u + radius) * ppm, y0 = (v - radius) * ppm, y1 = (v + radius) * ppm;
    const i0 = Math.max(0, Math.floor(x0 / this.tileW)), i1 = Math.min(this.cols - 1, Math.floor(x1 / this.tileW));
    const j0 = Math.max(0, Math.floor(y0 / this.tileH)), j1 = Math.min(this.rows - 1, Math.floor(y1 / this.tileH));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const tile = this.tile(i, j), mat = tile.mesh?.material;
      if (!mat) continue;
      if (!tile.rc) {
        const c = tile.rc = document.createElement('canvas'); c.width = this.tileW; c.height = this.tileH;
        tile.rctx = c.getContext('2d'); const g = Math.round((mat.roughness ?? 0.5) * 255);
        tile.rbase = `rgb(${g},${g},${g})`; tile.rctx.fillStyle = tile.rbase; tile.rctx.fillRect(0, 0, c.width, c.height);
        tile.rtex = new THREE.CanvasTexture(c);
        mat.roughnessMap = tile.rtex; mat.roughness = 1; mat.needsUpdate = true;
      }
      tile.rctx.setTransform(ppm, 0, 0, ppm, -i * this.tileW, -j * this.tileH);
      draw(tile.rctx);
      tile.rdirty = true;
    }
  }
  // Send changed tiles to the GPU. A tile is re-uploaded whole (and its mipmaps rebuilt), so with
  // bodies bleeding everywhere this was megabytes a frame: now each tile goes at most every
  // ~0.1 s, and only `budget` tiles per call (the longest-waiting first). Returns how many went.
  flush(budget = 2, now = performance.now()) {
    let sent = 0;
    const due = this.tiles.filter(t => (t.dirty || t.rdirty) && now - t.sent > 100).sort((a, b) => a.sent - b.sent);
    for (const t of due) {
      if (sent >= budget) break;
      t.tex.needsUpdate = true; t.dirty = false; t.sent = now; sent++;
      if (t.rdirty) { t.rtex.needsUpdate = true; t.rdirty = false; }
      if (t.mesh) { t.painted = true; t.mesh.visible = !t.hidFar; }
    }
    return sent;
  }
  clear() { for (const t of this.tiles) { t.ctx.setTransform(1, 0, 0, 1, 0, 0); t.ctx.clearRect(0, 0, t.c.width, t.c.height); t.tex.needsUpdate = true; if (t.rctx) { t.rctx.setTransform(1, 0, 0, 1, 0, 0); t.rctx.fillStyle = t.rbase; t.rctx.fillRect(0, 0, t.rc.width, t.rc.height); t.rtex.needsUpdate = true; } if (t.mesh) t.mesh.visible = false; } }
}

// a blood plane covers a whole stretch of floor or wall but is mostly empty: alphaTest throws the
// empty pixels away before any lighting is worked out (it was ~40% of the GPU's work), and a tile
// isn't drawn at all until something has been painted on it
// The droplet, stream and skin-run shaders are unlit and pick their colours as they'd look on screen.
// The picture goes through the bodycam pass, which treats what it's given as linear light, so they're
// turned into linear (and toned down to sit in a dim room) instead of glowing
const BLOOD_GLSL = `vec3 BLOOD_LIN(vec3 c){ return pow(max(c, vec3(0.0)), vec3(2.2)) * 0.8; }\n`;
// (what wet blood mirrors: the level's surroundings, blurred, set by the game for each level: see
// Game.bloodEnv. Soaked-in blood on soft floors turns its roughness up and loses most of it)
export const BLOOD_ENV = { map: null, k: 1 };
const bloodMat = (tex) => new THREE.MeshStandardMaterial({
  map: tex, transparent: true, alphaTest: 0.03, roughness: 0.06, metalness: 0.35, depthWrite: false,
  envMap: BLOOD_ENV.map, envMapIntensity: BLOOD_ENV.k,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});

// blood soaked into a soft floor takes on its weave: the floor's own texture, sampled at the same spot,
// darkens the blood in its dark fibres and lets it thin out on the light tufts, and frays the stain's
// edge along them
const _fiberMean = new Map();
function soakInto(mat, tex, tile, hx, hz) {
  // the texture's average brightness, so only its pattern (not its colour) shows through
  let mean = _fiberMean.get(tex.image);
  if (mean == null) {
    mean = 0.5;
    try { const im = tex.image, c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 32, 32); const d = x.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 765; mean = s / (d.length / 4); } catch {}
    _fiberMean.set(tex.image, mean);
  }
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { fiberMap: { value: tex }, fiberTile: { value: tile }, fiberHalf: { value: new THREE.Vector2(hx, hz) }, fiberMean: { value: mean } });
    sh.vertexShader = 'varying vec2 vFiberW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFiberW = (modelMatrix * vec4(position, 1.0)).xz;');
    sh.fragmentShader = 'uniform sampler2D fiberMap; uniform float fiberTile; uniform vec2 fiberHalf; uniform float fiberMean; varying vec2 vFiberW;\n' +
      sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec2 fuv = vec2(vFiberW.x + fiberHalf.x, fiberHalf.y - vFiberW.y) / fiberTile;
        float f = dot(texture2D(fiberMap, fuv).rgb, vec3(0.3333)) - fiberMean;   // (-.. + around the weave's average)
        float n = clamp(1.0 + f * 10.0, 0.25, 1.8);
        diffuseColor.rgb *= mix(0.6, 1.25, clamp(n - 0.5, 0.0, 1.0));            // (dark fibres: darker, soaked deeper)
        diffuseColor.a = clamp(max(diffuseColor.a * (1.45 - 0.45 * n), min(diffuseColor.a, 0.4)), 0.0, 1.0);   // (thinner on the light tufts, which frays a big stain's edge, but never so thin a faint speck vanishes)
      }`);
  };
  mat.customProgramCacheKey = () => 'bloodSoak';
  mat.needsUpdate = true;
}

export class BloodSystem {
  constructor(scene, env) {
    this.scene = scene; this.env = env;
    this.group = new THREE.Group(); scene.add(this.group);
    const hx = env.hx, hz = env.hz;
    this.hx = hx; this.hz = hz;

    // ---- floor layer ----
    // (a deep arena floor is tiled both ways; the side-on lane is one row)
    const cols = Math.ceil(hx * 2 / 8), rows = Math.max(1, Math.ceil(hz * 2 / 8));
    const soak = { backrooms: [0.92, 0.8], forest: [0.78, 0.85], jungle: [0.78, 0.85], desert: [0.74, 0.85], snow: [0.5, 1], winter: [0.5, 1], arctic: [0.5, 1] }[env.theme];
    if (env.terrain) {
      // open ground: each 8 m tile is a sheet laid over the terrain (its corners follow the ground's
      // rise and fall), made the first time blood lands on it
      this.floor = new PaintLayer(hx * 2, hz * 2, 50, cols, rows, (t) => {
        const wM = this.floor.tileW / 50, hM = this.floor.tileH / 50, x0 = -hx + t.i * wM, z0 = -hz + t.j * hM;
        const geo = new THREE.PlaneGeometry(wM, hM, 8, 8); geo.rotateX(-Math.PI / 2);
        const P = geo.attributes.position;
        for (let k = 0; k < P.count; k++) { const x = x0 + wM / 2 + P.getX(k), z = z0 + hM / 2 + P.getZ(k); P.setY(k, (env.surfaceAt ? env.surfaceAt(x, z) : env.terrain.heightAt(x, z)) + 0.012); }
        geo.computeVertexNormals(); geo.computeBoundingSphere();
        const m = new THREE.Mesh(geo, bloodMat(t.tex));
        m.material.polygonOffsetFactor = 0; m.material.polygonOffsetUnits = -4; t.far = true;   // (a slope-scaled offset pushes far blood seen edge-on through the rise in front of it)
        t.mesh = m; m.visible = false; m.position.set(x0 + wM / 2, 0, z0 + hM / 2);
        m.receiveShadow = true; m.renderOrder = 1;
        if (soak) { m.material.roughness = soak[0]; m.material.metalness = 0; m.material.color.setScalar(soak[1]); if (env.floorTex && env.floorTile) soakInto(m.material, env.floorTex, env.floorTile, hx, hz); }
        this.group.add(m);
      });
    } else this.floor = new PaintLayer(hx * 2, hz * 2, 50, cols, rows);
    for (const t of this.floor.tiles) {
      // the last canvas tile may be a few px larger than its share: size the plane to match the canvas
      const wM = this.floor.tileW / 50, hM = this.floor.tileH / 50;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), bloodMat(t.tex));
      t.mesh = m; m.visible = false;
      m.rotation.x = -Math.PI / 2;
      m.position.set(-hx + t.i * wM + wM / 2, 0.004, -hz + t.j * hM + hM / 2);
      m.receiveShadow = true;
      // soaked into a soft floor it's a dull stain, not a wet sheen: carpet drinks it in, earth and
      // sand nearly as much, snow less (hard floors and walls keep the shine)
      if (soak) { m.material.roughness = soak[0]; m.material.metalness = 0; m.material.color.setScalar(soak[1]); if (env.floorTex && env.floorTile) soakInto(m.material, env.floorTex, env.floorTile, hx, hz); }
      m.renderOrder = 1;
      this.group.add(m);
    }
    // ---- wall layers: 0 = back wall (z=-hz), 1 = front (z=+hz: only an arena has one), 2 = left end (x=-hx), 3 = right end (x=+hx)
    this.walls = [];
    const wallDefs = [
      { w: 0, len: hx * 2, place: (m, wM, hM, t) => { m.position.set(-hx + t.i * wM + wM / 2, env.height - hM / 2, -hz + 0.004); } },
      env.arena ? { w: 1, len: hx * 2, place: (m, wM, hM, t) => { m.position.set(hx - t.i * wM - wM / 2, env.height - hM / 2, hz - 0.004); m.rotation.y = Math.PI; } } : null,
      { w: 2, len: hz * 2, place: (m, wM, hM, t) => { m.position.set(-hx + 0.004, env.height - hM / 2, hz - t.i * wM - wM / 2); m.rotation.y = Math.PI / 2; } },
      { w: 3, len: hz * 2, place: (m, wM, hM, t) => { m.position.set(hx - 0.004, env.height - hM / 2, -hz + t.i * wM + wM / 2); m.rotation.y = -Math.PI / 2; } },
    ];
    for (const def of wallDefs) {
      if (!def || env.open) { this.walls.push(null); continue; }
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
    if (!env.open) for (const b of env.boxes) if (b.deck) this.deckLayer(b);

    // ---- wetness grid (litres per cell, used for footprints and soaking) ----
    // (on an open map it's kept in 16 m patches, made where blood actually is)
    this.gridRes = 0.25;
    this.gridNX = Math.ceil(hx * 2 / this.gridRes);
    this.gridNZ = Math.ceil(hz * 2 / this.gridRes);
    if (env.open) { this.wetPatches = new Map(); this.wet = new Float32Array(1); }
    else this.wet = new Float32Array(this.gridNX * this.gridNZ);

    // ---- droplets ----
    const N = this.N = 16000;
    this.srcOf = new Array(N).fill(null);   // the body each drop came from (src is set by whoever's bleeding), so a corpse's blood goes quiet (see hushed)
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
        // (sized by the projection too, so a wide field of view draws them smaller, like everything else;
        // 0.622 keeps the side view's 42 degree camera exactly as it was)
        attribute float psize; uniform float scale; varying float vS;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vS = psize;
          gl_PointSize = psize>0.0 ? clamp(psize*scale*projectionMatrix[1][1]*0.622/ max(-mv.z, 1.0), 1.5, 96.0) : 0.0; gl_Position = projectionMatrix*mv; if (mv.z > -1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: BLOOD_GLSL + `
        varying float vS;
        void main(){ vec2 c = gl_PointCoord-0.5; float d = dot(c,c); if(d>0.25) discard;
          float hl = smoothstep(0.08,0.0,length(c-vec2(-0.12,-0.12)));
          vec3 col = mix(vec3(0.33,0.0,0.02), vec3(0.62,0.05,0.07), 1.0-d*3.0) + hl*0.35;
          gl_FragColor = vec4(BLOOD_LIN(col),1.0); }`,
    }));
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // ---- streams: jets of blood drawn as ribbons through a chain of simulated nodes ----
    this.streams = [];
    const SN = this.SN = 6000;
    const sg = new THREE.BufferGeometry();
    this.sPos = new Float32Array(SN * 2 * 3); this.sAcr = new Float32Array(SN * 2);
    this.sPosAttr = new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage);
    this.sAcrAttr = new THREE.BufferAttribute(this.sAcr, 1).setUsage(THREE.DynamicDrawUsage);
    sg.setAttribute('position', this.sPosAttr); sg.setAttribute('acr', this.sAcrAttr);
    this.sIdx = new THREE.BufferAttribute(new Uint32Array(SN * 6), 1).setUsage(THREE.DynamicDrawUsage);
    sg.setIndex(this.sIdx); sg.setDrawRange(0, 0);
    sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.ribbons = new THREE.Mesh(sg, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `attribute float acr; varying float vA; void main(){ vA = acr; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: BLOOD_GLSL + `varying float vA; void main(){ float d = abs(vA);
          vec3 col = mix(vec3(0.62,0.05,0.07), vec3(0.3,0.0,0.02), d*d);
          col += smoothstep(0.35,0.0,abs(vA+0.35))*0.22;
          gl_FragColor = vec4(BLOOD_LIN(col),1.0); }`,
    }));
    this.ribbons.frustumCulled = false;
    this.group.add(this.ribbons);
    this.clock = 0;

    // ---- blood running on bodies: one ribbon mesh, rebuilt every frame by the characters ----
    const TN = this.TN = 6000;
    const tg = new THREE.BufferGeometry();
    this.tPos = new Float32Array(TN * 2 * 3); this.tAcr = new Float32Array(TN * 2);
    this.tPosAttr = new THREE.BufferAttribute(this.tPos, 3).setUsage(THREE.DynamicDrawUsage);
    this.tAcrAttr = new THREE.BufferAttribute(this.tAcr, 1).setUsage(THREE.DynamicDrawUsage);
    tg.setAttribute('position', this.tPosAttr); tg.setAttribute('acr', this.tAcrAttr);
    this.tIdx = new THREE.BufferAttribute(new Uint32Array(TN * 6), 1).setUsage(THREE.DynamicDrawUsage);
    tg.setIndex(this.tIdx); tg.setDrawRange(0, 0);
    tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.trails = new THREE.Mesh(tg, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `attribute float acr; varying float vA; void main(){ vA = acr; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: BLOOD_GLSL + `varying float vA; void main(){ float d = abs(vA);
          vec3 col = mix(vec3(0.5,0.02,0.05), vec3(0.24,0.0,0.02), d*d);
          col += smoothstep(0.3,0.0,abs(vA+0.3))*0.18;
          gl_FragColor = vec4(BLOOD_LIN(col),1.0); }`,
    }));
    this.trails.frustumCulled = false; this.trails.renderOrder = 2;
    this.group.add(this.trails);
    this.tv = 0; this.ti = 0;

    // ---- bullet holes: one pooled instanced decal for every surface (oldest reused first) ----
    const HN = this.HN = 900;
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
      map: holeTexture(false), transparent: true, depthWrite: false, roughness: 0.95,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), HN);
    this.holes.setColorAt(0, new THREE.Color(1, 1, 1));
    this.holes.count = 0; this.holes.frustumCulled = false; this.holes.renderOrder = 1; this.holes.receiveShadow = true;
    this.holeN = 0;
    this.group.add(this.holes);

    this.pools = [];
    this.runs = [];      // wall drips running down
    this.totalSpilled = 0;
  }

  // ------------- emission -------------
  emit(x, y, z, vx, vy, vz, size) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.N;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.size[i] = size; this.life[i] = 6; this.alive[i] = 1; this.srcOf[i] = this.src || null;
  }

  // A jet: a continuous stream from p along dir for T seconds, losing pressure as it goes.
  // width in metres; spread: how much it wavers. With anchor {pt, from} it rides a moving body
  // point and points away from `from` (a severed stump); pulse makes it surge with a heartbeat.
  jet(p, dir, speed, T, width = 0.026, spread = 0.05, anchor = null, pulse = 0) {
    if (this.streams.length > 60) this.streams.shift();
    const s = { src: this.src || null, nodes: [], e: { p: p.clone(), dir: dir.clone().normalize(), speed, t: 0, T, acc: 0, w: width, spread, anchor, pulse, ph: Math.random() * 6, wx: rand(-1, 1), wz: rand(-1, 1) } };
    this.streams.push(s);
    return s;
  }
  // add one node to a stream fed from outside (a pumping wound); returns the stream to keep feeding
  feed(s, x, y, z, vx, vy, vz, w) {
    if (!s || s.dead) { if (this.streams.length > 60) this.streams.shift(); s = { src: this.src || null, nodes: [] }; this.streams.push(s); }
    this.node(s, x, y, z, vx, vy, vz, w);
    return s;
  }
  node(s, x, y, z, vx, vy, vz, w) {
    // (nothing streams from a wound hung up in the air: a piece caught on something unseen, high over the
    // ground with nothing under it, otherwise left a red cloud hanging in the sky. On a roof or a deck the
    // ground found is that, so those still bleed)
    const E = this.env; if (E.terrain && y - E.groundAt(x, z, y + 0.2) > 3) return null;
    if (s.nodes.length >= 90) s.nodes.shift();
    const n = { x, y, z, vx, vy, vz, w, age: 0, t: this.clock, live: true };
    s.nodes.push(n); return n;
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

  // a deck's blood layer, made the first time something lands on it
  deckLayer(b) {
    if (b.layer) return b.layer;
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
    const layer = new PaintLayer(w, d, 50, Math.max(1, Math.ceil(w / 8)), Math.max(1, Math.ceil(d / 8)));
    for (const t of layer.tiles) {
      const wM = layer.tileW / 50, hM = layer.tileH / 50;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), bloodMat(t.tex));
      t.mesh = m; m.visible = false;
      m.rotation.x = -Math.PI / 2;
      m.position.set(b.min.x + t.i * wM + wM / 2, b.max.y + 0.018, b.min.z + t.j * hM + hM / 2);   // (over the tiles or boards laid on it)
      m.renderOrder = 1;
      this.group.add(m);
    }
    b.layer = layer;
    this.decks.push(layer);
    return layer;
  }
  // ------------- painting helpers -------------
  // open maps: the wetness patch holding (x, z) and the cell's index in it (this._wi), or null
  wetPatch(x, z, make) {
    const i = Math.floor((x + this.hx) / this.gridRes), j = Math.floor((z + this.hz) / this.gridRes);
    if (i < 0 || j < 0 || i >= this.gridNX || j >= this.gridNZ) return null;
    const k = (i >> 6) * 8192 + (j >> 6);
    let a = this.wetPatches.get(k);
    if (!a) { if (!make) return null; this.wetPatches.set(k, a = new Float32Array(4096)); }
    this._wi = (j & 63) * 64 + (i & 63);
    return a;
  }
  cell(x, z) {
    const i = Math.floor((x + this.hx) / this.gridRes), j = Math.floor((z + this.hz) / this.gridRes);
    if (i < 0 || j < 0 || i >= this.gridNX || j >= this.gridNZ) return -1;
    return j * this.gridNX + i;
  }
  addWet(x, z, amt) {
    if (this.wetPatches) { const a = this.wetPatch(x, z, true); if (a) a[this._wi] = Math.min(3, a[this._wi] + amt); return; }
    const c = this.cell(x, z); if (c >= 0) this.wet[c] = Math.min(3, this.wet[c] + amt);
  }
  wetAt(x, z) {
    if (this.wetPatches) { const a = this.wetPatch(x, z, false); return a ? a[this._wi] : 0; }
    const c = this.cell(x, z); return c >= 0 ? this.wet[c] : 0;
  }
  takeWet(x, z, amt) {
    if (this.wetPatches) { const a = this.wetPatch(x, z, false); if (a) a[this._wi] = Math.max(0, a[this._wi] - amt); return; }
    const c = this.cell(x, z); if (c >= 0) this.wet[c] = Math.max(0, this.wet[c] - amt);
  }
  wallUV(w, x, y, z) {
    const u = w === 0 ? x + this.hx : w === 1 ? this.hx - x : w === 2 ? this.hz - z : z + this.hz;
    return [u, this.env.height - y];
  }

  // the player's blood, and a body's once it's been dead 5 s, lands without a sound (its pools still sound)
  // (your own blood is silent while you live, and heard as you die, right to the cut to black)
  hushed(src) { return !!src && (src.isPlayer ? src.alive : !src.alive && (src.deadT || 0) > 5); }
  // blood into water: a dark red cloud on the surface that spreads, thins and goes (near ones merge)
  inWater(x, z, amt) {
    const w = this.env.water?.length ? this.env.waterAt?.(x, z) : null;
    if (!w || w.depth < 0.12) return false;
    const C = this.clouds || (this.clouds = []);
    for (const c of C) if (Math.hypot(c.x - x, c.z - z) < c.r * 0.7 + 0.25) { c.amt = Math.min(3, c.amt + amt); c.life = Math.max(c.life, 0.6); return true; }
    if (C.length >= 48) { const o = C.shift(); this.group.remove(o.m); o.m.material.dispose(); }
    const m = new THREE.Mesh(this.cloudGeo || (this.cloudGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)),
      new THREE.MeshBasicMaterial({ color: 0x5a0606, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.set(x, w.y + 0.02, z); m.renderOrder = 3; this.group.add(m);
    C.push({ m, x, z, r: 0.15, amt, life: 1 });
    return true;
  }
  updateClouds(dt) {
    const C = this.clouds; if (!C) return;
    for (let i = C.length - 1; i >= 0; i--) { const c = C[i];
      c.r += dt * (0.05 + c.amt * 0.12) / (1 + c.r * 0.4); c.life -= dt / (30 + c.amt * 20);
      c.m.scale.setScalar(c.r); c.m.material.opacity = Math.min(0.55, 0.12 + c.amt * 0.25) * Math.max(0, Math.min(1, c.life * 2)) / (1 + c.r * 0.15);
      if (c.life <= 0) { this.group.remove(c.m); c.m.material.dispose(); C.splice(i, 1); } }
  }
  splatFloor(x, z, size, vx, vz) {
    if (this.inWater(x, z, size * 4)) return;
    // (for the sound of it, see main: every drop that lands, and the hard, heavy ones that splash)
    const L = this.landed || (this.landed = { n: 0, x: 0, z: 0, size: 0, big: 0, bx: 0, bz: 0 });
    if (!this.mute) {
    L.n++; L.x = x; L.z = z; L.size = Math.max(L.size, size);
    if (size > 0.03 || Math.hypot(vx, vz) > 4.5) { L.big++; L.bx = x; L.bz = z; }
    }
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
    // (never on top of something not drawn: a hidden collider, or a bare one up in the air with nothing
    // shown there, left a patch of blood hanging over the ground)
    if (!(b.vis || (b.mesh && b.mesh.visible))) return;   // (the same rule as a box's sides: see splatBox)
    const u = x - b.min.x, v = z - b.min.z, r = size * 1.05;
    const stretch = 1 + Math.min(3, Math.hypot(vx, vz) * 0.35), ang = Math.atan2(vz, vx);
    this.deckLayer(b).paint(u, v, r * stretch * 2 + 0.1, (ctx) => {
      ctx.fillStyle = bloodColor(0.85);
      ctx.beginPath(); ctx.ellipse(u, v, r * stretch, r, ang, 0, Math.PI * 2); ctx.fill();
    });
  }

  // the side of a box (a wall of a building, cover, a crate) a drop flew into, from where it was a
  // moment before: 0 -x, 1 +x, 2 -z, 3 +z (or -1: it came in from above or below)
  faceHit(b, x, y, z, px, py, pz) {
    const vx = x - px, vy = y - py, vz = z - pz;
    let best = -1, bt = Infinity;
    const tryF = (f, p0, v, plane) => { if (Math.abs(v) < 1e-9) return; const t = (plane - p0) / v; if (t >= -1e-3 && t < bt) { bt = t; best = f; } };
    if (px <= b.min.x) tryF(0, px, vx, b.min.x); else if (px >= b.max.x) tryF(1, px, vx, b.max.x);
    if (pz <= b.min.z) tryF(2, pz, vz, b.min.z); else if (pz >= b.max.z) tryF(3, pz, vz, b.max.z);
    if (py >= b.max.y || py <= b.min.y) { const t = ((py >= b.max.y ? b.max.y : b.min.y) - py) / (vy || 1e-9); if (t >= -1e-3 && t < bt) return -1; }
    return best;   // (-1 too if it started out inside the box: let go up against it, no side to show it on)
  }
  // the first box a drop's path this step runs into (sampled every 6 cm, so a fast drop can't skip
  // through a thin wall between frames): the box, with the drop moved to where it went in and
  // this.hitPrev the point just before; or null
  sweepBox(x0, y0, z0, x1, y1, z1) {
    const env = this.env, L = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.06));
    const H = this.hitPrev || (this.hitPrev = new THREE.Vector3()), P = this.hitAt || (this.hitAt = new THREE.Vector3());
    H.set(x0, y0, z0);
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t;
      const b = env.insideBox(x, y, z);
      if (b) { P.set(x, y, z); return b; }
      H.set(x, y, z);
    }
    return null;
  }
  // a box side's blood layer (made the first time something lands on it; tiles as they're painted)
  faceLayer(b, f) {
    const F = b.faces || (b.faces = []);
    if (F[f]) return F[f];
    const W = f < 2 ? b.max.z - b.min.z : b.max.x - b.min.x, top = b.max.y, Hm = Math.min(16, b.max.y - b.min.y);
    const T = 4, ppm = 50;
    const L = new PaintLayer(W, Hm, ppm, Math.max(1, Math.ceil(W / T)), Math.max(1, Math.ceil(Hm / T)), (t) => {
      const wM = L.tileW / ppm, hM = L.tileH / ppm, c = (t.i + 0.5) * wM, y = top - (t.j + 0.5) * hM;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), bloodMat(t.tex));
      t.mesh = m; m.visible = false; m.receiveShadow = true;
      if (f === 3) m.position.set(b.min.x + c, y, b.max.z + 0.004);
      else if (f === 2) { m.position.set(b.max.x - c, y, b.min.z - 0.004); m.rotation.y = Math.PI; }
      else if (f === 1) { m.position.set(b.max.x + 0.004, y, b.max.z - c); m.rotation.y = Math.PI / 2; }
      else { m.position.set(b.min.x - 0.004, y, b.min.z + c); m.rotation.y = -Math.PI / 2; }
      this.group.add(m);
    });
    L.top = top;
    this.decks.push(L);   // (flushed with the decks)
    return (F[f] = L);
  }
  faceUV(b, f, x, y, z) { return [f === 3 ? x - b.min.x : f === 2 ? b.max.x - x : f === 1 ? b.max.z - z : z - b.min.z, b.max.y - y]; }
  // a drop into the side of a box: a splat there (only if that side is drawn: never on a hidden collider)
  splatBox(b, x, y, z, size, vel, prev) {
    if (!(b.vis || (b.mesh && b.mesh.visible))) return false;
    const f = this.faceHit(b, x, y, z, prev.x, prev.y, prev.z);
    if (f < 0) return false;
    const L = this.faceLayer(b, f), [u, v] = this.faceUV(b, f, x, y, z);
    if (v < 0 || v > L.heightM) return false;
    const W = this.wallHit || (this.wallHit = { n: 0, x: 0, y: 0, z: 0 });   // (heard like a wall splash)
    if (!this.mute) { W.n++; W.x = x; W.y = y; W.z = z; }
    const g = this.env.terrain ? this.env.groundAt(x, z, y + 0.2) : 0;
    this.splatOn(L, u, v, size, vel, b.max.y - g);
    return true;
  }

  splatWall(w, x, y, z, size, vel) {
    const W = this.wallHit || (this.wallHit = { n: 0, x: 0, y: 0, z: 0 });   // (a splash on a wall: see main)
    if (!this.mute) { W.n++; W.x = x; W.y = y; W.z = z; }
    if (!this.walls[w]) return;
    const [u, v] = this.wallUV(w, x, y, z);
    this.splatOn(this.walls[w], u, v, size, vel, this.env.height - 0.01);
  }
  // a splat on a wall-like layer at (u, v) (v measured down from the top; bottom: v of the floor)
  splatOn(L, u, v, size, vel, bottom) {
    const r = size * 1.15;
    const sp = vel.length();
    L.paint(u, v, r * 4 + 0.1, (ctx) => {
      ctx.fillStyle = bloodColor(0.85);
      ctx.beginPath(); ctx.arc(u, v, r * (1 + Math.min(1.5, sp * 0.1)), 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(u + rand(-r, r) * 3, v + rand(-r, r) * 3, r * rand(0.1, 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    });
    if (size > 0.016 && Math.random() < 0.4 && bottom - v > 0.1)
      this.runs.push({ L, bottom, u, v, vol: size * rand(3, 9), speed: rand(0.05, 0.2), width: r * rand(0.25, 0.5) });
  }

  // trail drawing, once a frame: reset, then each body adds its points, then end
  trailReset() { this.tv = 0; this.ti = 0; }
  trailPoint(start, p, side, w) {
    if (this.tv >= this.TN) return;
    const v = this.tv, o = v * 6, P = this.tPos;
    P[o] = p.x + side.x * w; P[o + 1] = p.y + side.y * w; P[o + 2] = p.z + side.z * w;
    P[o + 3] = p.x - side.x * w; P[o + 4] = p.y - side.y * w; P[o + 5] = p.z - side.z * w;
    this.tAcr[v * 2] = 1; this.tAcr[v * 2 + 1] = -1;
    if (!start && v > 0) {
      const I = this.tIdx.array, p0 = (v - 1) * 2, p1 = v * 2;
      I[this.ti++] = p0; I[this.ti++] = p0 + 1; I[this.ti++] = p1; I[this.ti++] = p0 + 1; I[this.ti++] = p1 + 1; I[this.ti++] = p1;
    }
    this.tv++;
  }
  trailEnd() {
    this.trails.geometry.setDrawRange(0, this.ti);
    if (this.tv) { this.tPosAttr.needsUpdate = true; this.tAcrAttr.needsUpdate = true; this.tIdx.needsUpdate = true; }
  }

  // a hole where a round struck the level: hit carries the surface normal (or, side-on, which
  // floor or wall it was)
  bulletHole(hit, point, tint) {
    const n = _hn;
    if (hit.normal) n.copy(hit.normal);
    else if (hit.kind === 'floor') n.set(0, 1, 0);
    else if (hit.kind === 'wall') n.set(hit.wall === 2 ? 1 : hit.wall === 3 ? -1 : 0, 0, hit.wall === 0 ? 1 : hit.wall === 1 ? -1 : 0);
    else n.set(0, 1, 0);
    if (n.lengthSq() < 1e-6) n.set(0, 1, 0);
    n.normalize();
    _hq.setFromUnitVectors(_hz, n).multiply(_hr.setFromAxisAngle(_hz, Math.random() * Math.PI * 2));
    const sz = rand(0.09, 0.13);
    _hm.compose(_hp.copy(point).addScaledVector(n, 0.004), _hq, _hs.set(sz, sz, sz));
    const i = this.holeN % this.HN; this.holeN++;
    this.holes.setMatrixAt(i, _hm);
    this.holes.setColorAt(i, _hc.setHex(tint ?? 0xb0aca4)); this.holes.instanceColor.needsUpdate = true;   // (the wall's colour: a pale ring on a dark wall glowed)
    this.holes.count = Math.min(this.HN, this.holeN);
    this.holes.instanceMatrix.needsUpdate = true;
    (this.holeAt || (this.holeAt = []))[i] = point.clone();
  }
  // the holes on a piece of wall that's just been knocked out (within r of p): gone with it
  clearHoles(p, r) {
    if (!this.holeAt) return;
    let any = false;
    for (let i = 0; i < this.holeAt.length; i++) {
      const q = this.holeAt[i]; if (!q || q.distanceToSquared(p) > r * r) continue;
      this.holes.setMatrixAt(i, _hm.makeScale(0, 0, 0)); this.holeAt[i] = null; any = true;
    }
    if (any) this.holes.instanceMatrix.needsUpdate = true;
  }

  // blast scorch: a soot burst on the floor under the explosion, and on the back wall behind it
  scorch(pos, r) {
    // (the streaks' angles are drawn once, so the matte pass covers exactly the soot)
    const soot = (ctx, u, v, rr, A, white) => {
      const c = white ? '255,255,255' : null;
      const g = ctx.createRadialGradient(u, v, 0, u, v, rr);
      g.addColorStop(0, white ? `rgba(${c},1)` : 'rgba(8,7,6,0.85)'); g.addColorStop(0.5, white ? `rgba(${c},0.8)` : 'rgba(14,12,10,0.5)'); g.addColorStop(1, white ? `rgba(${c},0)` : 'rgba(20,18,16,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(u, v, rr, 0, Math.PI * 2); ctx.fill();
      for (const [a, l] of A) { // streaks radiating out
        ctx.strokeStyle = white ? `rgba(${c},0.6)` : 'rgba(10,9,8,0.35)'; ctx.lineWidth = rr * 0.06;
        ctx.beginPath(); ctx.moveTo(u, v); ctx.lineTo(u + Math.cos(a) * l * rr, v + Math.sin(a) * l * rr); ctx.stroke();
      }
    };
    const both = (L, u, v, rr) => {
      const A = []; for (let k = 0; k < 10; k++) A.push([Math.random() * Math.PI * 2, 0.8 + Math.random() * 0.6]);
      L.paint(u, v, rr * 1.5, (ctx) => soot(ctx, u, v, rr, A, false));
      L.paintMatte(u, v, rr * 1.5, (ctx) => soot(ctx, u, v, rr, A, true));
    };
    const fr = r * Math.max(0, 1 - pos.y / (r * 2.5));
    if (fr > 0.1) { const u = pos.x + this.hx, v = pos.z + this.hz; both(this.floor, u, v, fr); }
    const wr = r * Math.max(0, 1 - (pos.z + this.hz) / (r * 2.2));
    if (wr > 0.1 && this.walls[0]) { const [u, v] = this.wallUV(0, pos.x, pos.y, pos.z); both(this.walls[0], u, v, wr); }
    for (const w of [2, 3]) {
      const d = w === 2 ? pos.x + this.hx : this.hx - pos.x;
      const er = r * Math.max(0, 1 - d / (r * 2));
      if (er > 0.1 && this.walls[w]) { const [u, v] = this.wallUV(w, pos.x, pos.y, pos.z); both(this.walls[w], u, v, er); }
    }
    // the heat cooks off nearby wet blood
    if (this.wetPatches) { const a = this.wetPatch(pos.x, pos.z, false); if (a) a[this._wi] *= 0.3; }
    else { const c = this.cell(pos.x, pos.z); if (c >= 0) this.wet[c] *= 0.3; }
  }

  // open maps: the deck (a building's floor, a roof) a body at height y is lying or standing on, or
  // null on the open ground; what's painted there goes on that deck's layer
  deckUnder(x, z, y) {
    const env = this.env;
    if (!env.open || y == null) return null;
    const g = env.groundAt(x, z, y + 0.25);
    if (g < env.floorAt(x, z) + 0.03) return null;
    for (const b of env.near(x, z, 0)) if (b.deck && (b.vis || (b.mesh && b.mesh.visible)) && Math.abs(b.max.y - g) < 0.01 && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z) return b;
    return null;
  }
  // the layer and (u, v) to paint at (x, z): the ground's, or the deck's
  layerAt(x, z, deck) {
    if (deck) { this._u = x - deck.min.x; this._v = z - deck.min.z; return this.deckLayer(deck); }
    this._u = x + this.hx; this._v = z + this.hz; return this.floor;
  }
  footprint(x, z, angle, left, alpha, y) {
    const L = this.layerAt(x, z, this.deckUnder(x, z, y)), u = this._u, v = this._v;
    L.paint(u, v, 0.2, (ctx) => {
      ctx.save();
      ctx.translate(u, v); ctx.rotate(angle);
      ctx.fillStyle = bloodColor(alpha, 0.2);
      ctx.beginPath(); ctx.ellipse(0.02, 0, 0.065, 0.04, 0, 0, Math.PI * 2); ctx.fill();   // sole
      ctx.beginPath(); ctx.ellipse(-0.085, 0, 0.035, 0.033, 0, 0, Math.PI * 2); ctx.fill(); // heel
      ctx.restore();
    });
  }

  smear(x0, z0, x1, z1, width, alpha, y) {
    const dk = this.deckUnder(x1, z1, y), L = this.layerAt(x0, z0, dk), u0 = this._u, v0 = this._v;
    this.layerAt(x1, z1, dk); const u1 = this._u, v1 = this._v;
    const r = Math.hypot(u1 - u0, v1 - v0) + width;
    L.paint((u0 + u1) / 2, (v0 + v1) / 2, r, (ctx) => {
      ctx.strokeStyle = bloodColor(alpha, 0.1);
      ctx.lineWidth = width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(u1, v1); ctx.stroke();
    });
    this.addWet(x1, z1, alpha * 0.02);
  }

  // Blood flowing straight out of a body lying on the floor collects into pools
  deposit(x, z, litres, y) {
    if (this.env.holes.length && this.env.floorY(x) < 0) return;
    this.totalSpilled += litres;
    const deck = this.deckUnder(x, z, y);
    let best = null, bd = 0.35;
    for (const p of this.pools) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd && (p.deck || null) === deck) { bd = d; best = p; } }
    if (!best) {
      if (this.pools.length > 160) this.pools.shift();
      best = { x, z, vol: 0, drawn: 0, seed: Math.random() * 100, deck };
      this.pools.push(best);
    }
    // the pool's centre creeps toward where new blood arrives
    const w = litres / (best.vol + litres);
    best.x += (x - best.x) * w; best.z += (z - best.z) * w;
    best.vol += litres; best.grow = (best.grow || 0) + litres;   // (growth since it was last heard: see main)
  }

  // a droplet landing in or next to a pool adds to it (doesn't start new ones: spray stays spatter)
  feedPool(x, z, litres) {
    if (this.inWater(x, z, litres * 3)) return;
    if (this.env.holes.length && this.env.floorY(x) < 0) return;
    for (const p of this.pools) if (Math.abs(p.x - x) < p.drawn + 0.3 && Math.abs(p.z - z) < p.drawn + 0.3) { p.vol += litres; p.grow = (p.grow || 0) + litres; return; }
  }

  updatePools() {
    for (const p of this.pools) {
      const target = Math.min(1.7, Math.sqrt(p.vol * 0.001 / 0.0016 / Math.PI)); // litres spread as a ~1.6mm film
      if (target - p.drawn < 0.012) continue;
      const r = Math.min(target, p.drawn + 0.03);
      p.drawn = r;
      const L = this.layerAt(p.x, p.z, p.deck), u = this._u, v = this._v;
      L.paint(u, v, r * 1.4, (ctx) => {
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
      r.speed *= Math.pow(0.74, dt);   // (per second, not per frame: at a high frame rate it was all but stopping it)
      r.vol -= dt * 0.04;
      // a slight waver as it runs down, set by how far it's gone, not how many frames have passed (added
      // up each frame, it carried the drip sideways faster than it fell at a high frame rate)
      const u0 = r.u;
      if (r.u0 == null) { r.u0 = r.u; r.ph = Math.random() * 6.3; }
      r.u = r.u0 + Math.sin(r.v * 30 + r.ph) * 0.004;
      const layer = r.L;
      const done = r.vol <= 0 || r.v >= r.bottom;
      layer.paint(r.u, r.v, 0.05, (ctx) => {
        ctx.strokeStyle = bloodColor(0.9);
        ctx.lineWidth = Math.max(0.006, r.width * Math.min(1, r.vol * 10)); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(u0, v0); ctx.lineTo(r.u, r.v); ctx.stroke();
        if (r.vol <= 0) { ctx.fillStyle = bloodColor(0.9); ctx.beginPath(); ctx.arc(r.u, r.v, r.width * 0.9, 0, Math.PI * 2); ctx.fill(); }
      });
      if (done) this.runs.splice(i, 1);
    }
  }

  // move the stream nodes (each one is a droplet in flight) and splat the ones that land
  updateStreams(dt, cam) {
    const env = this.env, hx = this.hx, hz = this.hz, g = -9.81 * dt, drag = 1 - 0.45 * dt, tmp = _sv;
    this.clock += dt;
    for (let i = this.streams.length - 1; i >= 0; i--) {
      const s = this.streams[i], e = s.e; this.mute = this.hushed(s.src);
      if (e && e.t < e.T) {
        // emit: ~200 nodes a second while the jet runs
        e.t += dt; e.acc += dt * 200;
        let flying = false;
        if (e.anchor) {
          const a = e.anchor;
          // (a stump on a limb or body flying through the air: nothing let go while it's moving that
          // fast, or the stream's left hanging along where it flew, streaked across the sky)
          flying = a.pt.p.distanceTo(a.pt.o) > 0.05;   // (6 m/s at the solver's step)
          e.p.copy(a.pt.p); _sv.subVectors(a.pt.p, a.from.p);
          if (_sv.lengthSq() > 1e-8) e.dir.copy(_sv.normalize());
        }
        // the nodes due this frame, spaced out along the frame as if each left the wound on time
        // (oldest furthest along), so the stream is a smooth line however long the frame was
        let m = Math.floor(e.acc); e.acc -= m; if (flying) m = 0;
        for (let j = 0; j < m; j++) {
          const lag = dt * (m - j) / m;              // how long ago, within this frame, it left
          const tt = e.t - lag, f = Math.min(1, Math.max(0, tt / e.T));
          let sp = e.speed * (1 - 0.6 * f);
          if (e.pulse) sp *= 0.45 + 0.75 * Math.max(0, Math.sin((this.clock - lag) * 9 + e.ph));
          // a slow waver, so the jet curls rather than ruling a straight line
          const wv = Math.sin((this.clock - lag) * 7 + e.ph) * e.spread;
          const vx = e.dir.x + wv * e.wx, vy = e.dir.y + wv * 0.6, vz = e.dir.z + wv * e.wz;
          const l = Math.hypot(vx, vy, vz) || 1;
          const ux = vx / l * sp, uy = vy / l * sp, uz = vz / l * sp;
          const nn = this.node(s, e.p.x + ux * lag, e.p.y + uy * lag - 4.9 * lag * lag, e.p.z + uz * lag, ux, uy - 9.81 * lag, uz, e.w * (1 - 0.45 * f));
          if (nn) { nn.t = this.clock - lag; nn.fresh = true; }
        }
      }
      let live = 0;
      for (const n of s.nodes) {
        if (!n.live) continue;
        if (n.fresh) { n.fresh = false; live++; continue; }
        n.vy += g; n.vx *= drag; n.vz *= drag;
        const ox = n.x, oy = n.y, oz = n.z;
        n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; n.age += dt;
        const hb = this.sweepBox(ox, oy, oz, n.x, n.y, n.z);
        if (hb) { n.x = this.hitAt.x; n.y = this.hitAt.y; n.z = this.hitAt.z; }
        let dead = n.age > 4;
        const gy = env.terrain ? env.terrain.heightAt(n.x, n.z) : 0;
        if (n.y <= gy + 0.005) {
          const fy = env.terrain ? gy : env.floorAt(n.x, n.z);
          if (fy === gy) { if (Math.random() < 0.5) this.splatFloor(n.x, n.z, n.w * 0.9, n.vx, n.vz); this.feedPool(n.x, n.z, n.w * n.w * 4); this.addWet(n.x, n.z, n.w); dead = true; }
          else if (n.y <= fy + 0.005) dead = true;
        } else if (n.x <= -hx || n.x >= hx || n.z <= -hz || n.z >= hz) {
          const w = n.z <= -hz ? 0 : n.z >= hz ? 1 : n.x <= -hx ? 2 : 3;
          if (n.y < env.height && Math.random() < 0.5) this.splatWall(w, Math.max(-hx, Math.min(hx, n.x)), n.y, Math.max(-hz, Math.min(hz, n.z)), n.w * 0.9, tmp.set(n.vx, n.vy, n.vz));
          dead = true;
        } else {
          const b = hb;
          if (b) {
            if (b.deck && n.y > b.max.y - 0.15 && n.vy < 0) { if (Math.random() < 0.5) this.splatDeck(b, n.x, n.z, n.w * 0.9, n.vx, n.vz); }
            else if (Math.random() < 0.5) this.splatBox(b, n.x, n.y, n.z, n.w * 0.9, tmp.set(n.vx, n.vy, n.vz), this.hitPrev);
            dead = true;
          }
        }
        if (dead) n.live = false; else live++;
      }
      if (!live && !(e && e.t < e.T)) { s.dead = true; this.streams.splice(i, 1); }
    }
    // the ribbons: a strip through each run of live nodes, turned to face the camera
    let v = 0, ix = 0;
    const fid = this.fid = (this.fid || 0) + 1;
    const P = this.sPos, A = this.sAcr, I = this.sIdx.array, SN = this.SN;
    const cx = cam ? cam.position.x : 0, cy = cam ? cam.position.y : 0, cz = cam ? cam.position.z : 10;
    for (const s of this.streams) {
      const ns = s.nodes;
      for (let k = 0; k < ns.length; k++) {
        const n = ns[k];
        if (!n.live || v >= SN) continue;
        const pr = k > 0 && ns[k - 1].live && n.t - ns[k - 1].t < 0.08 ? ns[k - 1] : null;
        const nx = k + 1 < ns.length && ns[k + 1].live && ns[k + 1].t - n.t < 0.08 ? ns[k + 1] : null;
        if (!pr && !nx) continue;
        const a = pr || n, b = nx || n;
        let tx = b.x - a.x, ty = b.y - a.y, tz = b.z - a.z;
        const ox = cx - n.x, oy = cy - n.y, oz = cz - n.z;
        let sx = ty * oz - tz * oy, sy = tz * ox - tx * oz, sz = tx * oy - ty * ox;
        const sl = Math.hypot(sx, sy, sz);
        if (sl < 1e-9) { sx = 0; sy = 1; sz = 0; } else { sx /= sl; sy /= sl; sz /= sl; }
        // thins as it flies (and at the leading tip)
        const w = n.w * 0.75 * Math.max(0.25, 1 - n.age * 0.9) * (pr ? 1 : 0.5);
        const o = v * 6;
        P[o] = n.x + sx * w; P[o + 1] = n.y + sy * w; P[o + 2] = n.z + sz * w;
        P[o + 3] = n.x - sx * w; P[o + 4] = n.y - sy * w; P[o + 5] = n.z - sz * w;
        A[v * 2] = 1; A[v * 2 + 1] = -1;
        if (pr && pr._f === fid && pr._vi === v - 1) {
          const p0 = (v - 1) * 2, p1 = v * 2;
          I[ix++] = p0; I[ix++] = p0 + 1; I[ix++] = p1; I[ix++] = p0 + 1; I[ix++] = p1 + 1; I[ix++] = p1;
        }
        n._vi = v; n._f = fid;
        v++;
      }
    }
    this.sPosAttr.needsUpdate = true; this.sAcrAttr.needsUpdate = true; this.sIdx.needsUpdate = true;
    this.ribbons.geometry.setDrawRange(0, ix);
  }

  update(dt, cam) {
    this.updateStreams(dt, cam); this.updateClouds(dt);
    // (blood on the open ground: not drawn past 70 m; a smear that far off is a pixel, and at a low
    // angle over the dunes it can only z-fight)
    if (cam && this.floor?.tiles && (this._farT = (this._farT || 0) - dt) <= 0) {
      this._farT = 0.25;
      for (const t of this.floor.tiles) if (t.far && t.mesh) { const p = t.mesh.position, far = Math.hypot(p.x - cam.position.x, p.z - cam.position.z) > 70; if (far !== !!t.hidFar) { t.hidFar = far; t.mesh.visible = !!t.painted && !far; } }
    }
    const N = this.N, pos = this.pos, vel = this.vel, env = this.env, hx = this.hx, hz = this.hz;
    const sizes = this.sizeAttr.array;
    const g = -9.81 * dt;
    const tmp = new THREE.Vector3(), tmp2 = this._t2 || (this._t2 = new THREE.Vector3());
    for (let i = 0; i < N; i++) {
      if (!this.alive[i]) { sizes[i] = 0; continue; }
      const k = i * 3; this.mute = this.hushed(this.srcOf[i]);
      vel[k + 1] += g;
      const drag = 1 - 0.6 * dt;
      vel[k] *= drag; vel[k + 2] *= drag;
      const ox = pos[k], oy = pos[k + 1], oz = pos[k + 2];
      pos[k] += vel[k] * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      this.life[i] -= dt;
      // (into a wall or a box on the way: it stops there)
      // (a car on the way: it lands on the paint)
      if (this.cars?.length) { let hitCar = false;
        for (const v of this.cars) { if (!v.car || v.glide) continue; const dx = pos[k] - v.pos.x, dz = pos[k + 2] - v.pos.z; if (dx * dx + dz * dz > (v.radius + 0.3) ** 2) continue;
          if (v.bloodSplat(tmp.set(ox, oy, oz), tmp2.set(vel[k], vel[k + 1], vel[k + 2]), this.size[i])) { hitCar = true; break; } }
        if (hitCar) { this.alive[i] = 0; sizes[i] = 0; pos[k + 1] = -10; continue; } }
      const hb = this.sweepBox(ox, oy, oz, pos[k], pos[k + 1], pos[k + 2]);
      if (hb) { pos[k] = this.hitAt.x; pos[k + 1] = this.hitAt.y; pos[k + 2] = this.hitAt.z; }
      const x = pos[k], y = pos[k + 1], z = pos[k + 2], s = this.size[i];
      let dead = this.life[i] <= 0;
      const gy = env.terrain ? env.terrain.heightAt(x, z) : 0;
      if (y <= gy + 0.005) {
        const fy = env.terrain ? gy : env.floorAt(x, z);
        if (fy === gy) { this.splatFloor(x, z, s, vel[k], vel[k + 2]); this.feedPool(x, z, s * s * 6); dead = true; }
        else if (y <= fy + 0.005) dead = true;   // into a pit: gone
      }
      else if (x <= -hx || x >= hx || z <= -hz || z >= hz) {
        const w = z <= -hz ? 0 : z >= hz ? 1 : x <= -hx ? 2 : 3;
        if (y < env.height) this.splatWall(w, Math.max(-hx, Math.min(hx, x)), y, Math.max(-hz, Math.min(hz, z)), s, tmp.set(vel[k], vel[k + 1], vel[k + 2]));
        dead = true;
      } else {
        const b = hb;
        if (b) {
          if (b.deck && y > b.max.y - 0.15 && vel[k + 1] < 0) this.splatDeck(b, x, z, s, vel[k], vel[k + 2]);
          else this.splatBox(b, x, y, z, s, tmp.set(vel[k], vel[k + 1], vel[k + 2]), this.hitPrev);
          dead = true;
        }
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
    if (this.wetPatches) for (const a of this.wetPatches.values()) for (let i = 0; i < 4096; i++) if (a[i] > 0) a[i] *= decay;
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
    this.alive.fill(0); this.tv = this.ti = 0; this.trails.geometry.setDrawRange(0, 0); this.holeN = 0; this.holes.count = 0; this.streams.length = 0; this.ribbons.geometry.setDrawRange(0, 0); this.pools.length = 0; this.runs.length = 0; this.wet.fill(0);
    this.floor.clear(); for (const w of this.walls) if (w) w.clear(); for (const d of this.decks) d.clear();
    this.totalSpilled = 0;
  }
}
