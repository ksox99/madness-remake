// Active ragdoll characters: a Verlet skeleton driven by muscles toward procedural poses,
// with balance/stagger/fall/brace/clutch/writhe/get-up behaviours, wounds, physiology
// (blood volume, heart rate, consciousness) and dismemberment.
import { Balance } from './balance.js';
import * as THREE from 'three';
import { Particle, Constraint, integrate, applyMuscles, rayCapsule, segSeg, H } from './physics.js';
import { WEAPONS, makeWeaponMesh } from './weapons.js';
import { fleshHoleTexture } from './blood.js';
import { CAMO } from './factions.js';

export const P = { HEAD: 0, NECK: 1, LSH: 2, LEL: 3, LHA: 4, RSH: 5, REL: 6, RHA: 7, PELV: 8, LHIP: 9, LKN: 10, LFT: 11, RHIP: 12, RKN: 13, RFT: 14 };
const _jU = new THREE.Vector3(), _jL = new THREE.Vector3(), _jF = new THREE.Vector3(), _jT = new THREE.Vector3(), _jT2 = new THREE.Vector3();
// (pairs of points a limp body keeps apart, and how far: knees, feet, knee and the other foot, head and knees, hands and hips)
const SELF = [[10, 13, 0.17], [11, 14, 0.15], [10, 14, 0.13], [13, 11, 0.13], [0, 10, 0.22], [0, 13, 0.22], [4, 8, 0.1], [7, 8, 0.1], [3, 8, 0.12], [6, 8, 0.12]];
// rest pose, character facing +z, its left is +x
// lying prone, in the same frame as REST (left +x, up, forward +z), per particle; the arms are left to the aim
const PRONE = [
  [0, 0.3, 0.86], [0, 0.22, 0.64],
  [0.19, 0.18, 0.6], null, null, [-0.19, 0.18, 0.6], null, null,
  [0, 0.17, 0.02], [0.1, 0.15, -0.02], [0.16, 0.1, -0.46], [0.2, 0.08, -0.92], [-0.1, 0.15, -0.02], [-0.16, 0.1, -0.46], [-0.2, 0.08, -0.92],
];
const GROAN_CHANCE = 0.4, DEATH_GROAN_CHANCE = 0.2;
const FALL_PARTS = [P.PELV, P.NECK, P.LSH, P.RSH, P.HEAD, P.LKN, P.RKN];   // (the heavy parts: their landing is heard)   // how often someone down for good groans
const REST = [
  [0, 1.70, 0.02], [0, 1.47, 0],
  [0.19, 1.43, 0], [0.23, 1.15, -0.03], [0.25, 0.89, 0.02],
  [-0.19, 1.43, 0], [-0.23, 1.15, -0.03], [-0.25, 0.89, 0.02],
  [0, 1.0, 0],
  [0.1, 0.93, 0], [0.11, 0.5, 0.04], [0.12, 0.065, 0],
  [-0.1, 0.93, 0], [-0.11, 0.5, 0.04], [-0.12, 0.065, 0],
];
const MASS = [5, 9, 3.5, 2, 1, 3.5, 2, 1, 11, 5, 4, 1.5, 5, 4, 1.5];
const RAD = [0.12, 0.11, 0.08, 0.055, 0.05, 0.08, 0.055, 0.05, 0.13, 0.09, 0.07, 0.065, 0.09, 0.07, 0.065];
// active muscle strengths
// muscle parents (see applyMuscles): standing, only arms and head are internal (the trunk and feet
// hold balance); otherwise every muscle is internal, so a falling or downed body moves only by
// gravity, momentum and contact, never pulled around by its own pose targets
const PAR_ACTIVE = [1, -1, -1, 2, 2, -1, 5, 5, -1, -1, -1, -1, -1, -1, -1];
const PAR_LIMP = [1, 8, 1, 2, 2, 1, 5, 5, -1, 8, 9, 10, 8, 12, 13];
// get-up poses, per particle [ahead (toward where the head was), left, height] in metres, for a
// body of scale 1 (HEAD NECK LSH LEL LHA RSH REL RHA PELV LHIP LKN LFT RHIP RKN RFT)
const GETUP_POSES = [
  // on hands and knees
  [[0.64, 0, 0.56], [0.45, 0, 0.5], [0.42, 0.17, 0.48], [0.44, 0.19, 0.26], [0.46, 0.2, 0.05], [0.42, -0.17, 0.48], [0.44, -0.19, 0.26], [0.46, -0.2, 0.05],
    [-0.02, 0, 0.55], [-0.04, 0.09, 0.5], [0.0, 0.11, 0.07], [-0.42, 0.12, 0.08], [-0.04, -0.09, 0.5], [0.0, -0.11, 0.07], [-0.42, -0.12, 0.08]],
  // a foot brought through: kneeling on one knee, a hand on the other
  [[0.28, 0, 1.2], [0.22, 0, 1.03], [0.2, 0.18, 0.99], [0.3, 0.21, 0.74], [0.38, 0.14, 0.5], [0.2, -0.18, 0.99], [0.22, -0.25, 0.78], [0.25, -0.26, 0.6],
    [0.0, 0, 0.62], [0.0, 0.09, 0.56], [0.36, 0.11, 0.45], [0.42, 0.12, 0.07], [0.0, -0.09, 0.56], [-0.08, -0.11, 0.07], [-0.48, -0.12, 0.1]],
  // standing
  [[0.05, 0, 1.69], [0.03, 0, 1.47], [0.02, 0.19, 1.43], [0.04, 0.22, 1.17], [0.07, 0.23, 0.92], [0.02, -0.19, 1.43], [0.04, -0.22, 1.17], [0.07, -0.23, 0.92],
    [0.0, 0, 1.0], [0.0, 0.1, 0.93], [0.06, 0.11, 0.5], [0.08, 0.12, 0.07], [0.0, -0.1, 0.93], [0.04, -0.11, 0.5], [-0.06, -0.12, 0.07]],
];
const K_ACTIVE = [0.1, 0.2, 0.15, 0.07, 0.08, 0.15, 0.07, 0.08, 0.26, 0.2, 0.15, 0.35, 0.2, 0.15, 0.35];

// (a jolt in the ragdoll's solver reads as a huge speed for a step: blood isn't flung off by it)
const clampV = (v) => { const l = v.length(); if (l > 5) v.multiplyScalar(5 / l); return v; };
export const STYLES = {
  player:   { body: 0xe6e1d5, limb: 0xd9d3c5, head: 0xefebe2, visor: 0x101010, scale: 1.0, hp: 1.0 },   // (plain: no gold scarf or joints, the old look)
  drone:    { body: 0xaaa69c, limb: 0x9d998f, head: 0xc4c0b6, visor: 0x18181a, scale: 1.0, hp: 1.0 },
  enforcer: { joint: 0x22272c, body: 0x66737f, limb: 0x58646f, head: 0xb9bcbd, visor: 0xff7a1a, glow: true, band: 0xd8d2c4, scale: 1.03, hp: 1.3 },
  brute:    { joint: 0x5a1f1a, body: 0xd2cabb, limb: 0xc5bdac, head: 0xd8d2c4, visor: 0x2a2522, vertical: true, strap: 0x2a2522, scale: 1.14, hp: 2.0 },
};

const BLOOD_COL = new THREE.Color(0x5a0208);
const CHAR_COL = new THREE.Color(0x15110e);
const UP = new THREE.Vector3(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;
// a ram-air canopy: a wing of cells bowed over in an arc, its span across your shoulders, lines
// from under each cell down to the risers (see Character.updateChute). Built facing -z, like a look.
function makeChute() {
  const g = new THREE.Group(), R = 4.2, N = 9, A = 0.9, chord = 2.5, th = 0.38, rim = [];
  const mats = [new THREE.MeshLambertMaterial({ color: 0x8a9a80 }), new THREE.MeshLambertMaterial({ color: 0x7a8a72 })];
  const cw = 2 * R * Math.sin(A / N) * 1.04;
  for (let i = 0; i < N; i++) {
    const t = -A + (i + 0.5) / N * 2 * A, cx = R * Math.sin(t), cy = R * Math.cos(t) - R;
    // a cell: a fat aerofoil, its nose rounded and open at the front, tapering to the tail
    const cell = new THREE.Group(); cell.position.set(cx, cy, 0); cell.rotation.z = -t;
    const body = new THREE.Mesh(new THREE.BoxGeometry(cw, th, chord * 0.72), mats[i % 2]); body.position.z = chord * 0.06; cell.add(body);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(th * 0.5, th * 0.5, cw, 10, 1, true), mats[i % 2]); nose.rotation.z = Math.PI / 2; nose.position.z = -chord * 0.3; cell.add(nose);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(cw, th * 0.35, chord * 0.22), mats[i % 2]); tail.position.set(0, th * 0.2, chord * 0.5); cell.add(tail);
    for (const m of [body, nose, tail]) { m.castShadow = true; m.material.side = THREE.DoubleSide; }
    g.add(cell);
    // two line points under it, front and back
    const dn = new THREE.Vector3(Math.sin(t), Math.cos(t), 0).multiplyScalar(-th * 0.5);
    rim.push(new THREE.Vector3(cx + dn.x, cy + dn.y, -chord * 0.25), new THREE.Vector3(cx + dn.x, cy + dn.y, chord * 0.3));
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rim.length * 6), 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xd8d8d0, transparent: true, opacity: 0.7 })); lines.frustumCulled = false; g.add(lines);
  g.userData.rim = rim; g.userData.lines = lines;
  return g;
}
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _m = new THREE.Matrix4(), _zAx = new THREE.Vector3(0, 0, 1);

let uid = 0;
const NO_BLOOD = { spray() {}, jet() {}, emit() {}, feed() { return null; }, deposit() {}, smear() {}, footprint() {}, wetAt() { return 0; }, takeWet() {} };
const _ra = new THREE.Vector3(), _rb = new THREE.Vector3();

export class Character {
  // the bits a head bursts into (shared, built once: see shatterHead; also shown to the shader warm-up)
  static gibKit() { return Character.gib || (Character.gib = {
      shell: new THREE.IcosahedronGeometry(1, 0),
      // grey matter: knobbly lumps, grey with blood smeared through them in blotches (a flat grey
      // just vanishes into a bright floor)
      lumps: [0, 1, 2].map(() => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(); const a = g.attributes.position, col = new Float32Array(a.count * 3);
        const key = new Map();
        for (let i = 0; i < a.count; i++) {
          const id = `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
          if (!key.has(id)) key.set(id, [0.75 + Math.random() * 0.5, Math.random() < 0.45]);
          const [k, red] = key.get(id); a.setXYZ(i, a.getX(i) * k, a.getY(i) * k, a.getZ(i) * k);
          if (red) col.set([0.32, 0.02, 0.03], i * 3); else { const gq = 0.4 + Math.random() * 0.1; col.set([gq, gq * 0.84, gq * 0.86], i * 3); }
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }),
      bone: new THREE.MeshStandardMaterial({ color: 0xd8cfbb, roughness: 0.6 }), raw: new THREE.MeshStandardMaterial({ color: 0x6e0a0c, roughness: 0.3 }),
      grey: [0xffffff, 0xf0e6e6, 0xe2dcdc].map(c => new THREE.MeshStandardMaterial({ color: c, vertexColors: true, roughness: 0.22, metalness: 0.05 })),
      gore: new THREE.MeshStandardMaterial({ color: 0x7a2e30, roughness: 0.25 }),
    }); }
  constructor(game, kind, x, z, heading, weapon) {
    this.game = game; this.kind = kind; this.id = uid++;
    const st = this.style = STYLES[kind];
    const sc = this.sc = st.scale;
    this.isPlayer = kind === 'player';
    this.root = new THREE.Vector3(x, 0, z);
    this.rootPrev = this.root.clone();
    this.rootVel = new THREE.Vector3();
    this.gaitVel = new THREE.Vector3();
    this.heading = heading;
    this.wantHeading = heading;
    this.moveIntent = new THREE.Vector3();
    this.speed = 2.2;
    this.aimPoint = new THREE.Vector3(x + Math.sin(heading) * 5, 1.3, z + Math.cos(heading) * 5);
    this.aiming = !!weapon;
    this.phase = 0;
    this.crouch = 0;

    // ---- skeleton ----
    const fwd = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
    this.particles = REST.map((r, i) => {
      const px = x + left.x * r[0] * sc + fwd.x * r[2] * sc;
      const pz = z + left.z * r[0] * sc + fwd.z * r[2] * sc;
      const pt = new Particle(px, r[1] * sc, pz, MASS[i] * sc * sc, RAD[i] * sc);
      pt.idx = i;
      return pt;
    });
    const p = this.particles;
    this.constraints = [];
    const C = (a, b, stiff = 1, type = 0, rest) => { const c = new Constraint(p[a], p[b], rest, stiff, type); this.constraints.push(c); return c; };
    // trunk: rigid pelvis-to-neck (it renders as one piece); it bends over at the hip joints
    const torso = [P.NECK, P.LSH, P.RSH, P.PELV, P.LHIP, P.RHIP];
    for (let i = 0; i < torso.length; i++) for (let j = i + 1; j < torso.length; j++) C(torso[i], torso[j]);
    C(P.HEAD, P.NECK); C(P.HEAD, P.LSH, 0.5); C(P.HEAD, P.RSH, 0.5); C(P.HEAD, P.PELV, 1, 1, 0.62 * sc);
    C(P.LSH, P.LEL); C(P.LEL, P.LHA); C(P.LSH, P.LHA, 1, 1, 0.14 * sc); C(P.LHA, P.NECK, 1, 1, 0.12 * sc);
    C(P.RSH, P.REL); C(P.REL, P.RHA); C(P.RSH, P.RHA, 1, 1, 0.14 * sc); C(P.RHA, P.NECK, 1, 1, 0.12 * sc);
    C(P.LHIP, P.LKN); C(P.LKN, P.LFT); C(P.LHIP, P.LFT, 1, 1, 0.3 * sc);
    C(P.RHIP, P.RKN); C(P.RKN, P.RFT); C(P.RHIP, P.RFT, 1, 1, 0.3 * sc);
    C(P.LKN, P.RKN, 1, 1, 0.13 * sc); C(P.LFT, P.RFT, 1, 1, 0.13 * sc); C(P.LHA, P.RHA, 1, 1, 0.08 * sc);
    C(P.LKN, P.PELV, 1, 1, 0.25 * sc); C(P.RKN, P.PELV, 1, 1, 0.25 * sc);

    // ---- bones: rendering + hit volumes ----
    const B = (name, a, b, r, region, kind = 'limb') => ({ name, a: p[a], b: p[b], r: r * sc, region, kind });
    this.bones = [
      B('head', P.HEAD, P.HEAD, 0.13, 'head', 'head'),
      B('neck', P.NECK, P.HEAD, 0.055, 'neck'),
      B('torso', P.PELV, P.NECK, 0.17, 'torso', 'torso'),
      B('lUpperArm', P.LSH, P.LEL, 0.058, 'larm'), B('lForearm', P.LEL, P.LHA, 0.05, 'larm'),
      B('rUpperArm', P.RSH, P.REL, 0.058, 'rarm'), B('rForearm', P.REL, P.RHA, 0.05, 'rarm'),
      B('lThigh', P.LHIP, P.LKN, 0.08, 'lleg'), B('lShin', P.LKN, P.LFT, 0.064, 'lleg'),
      B('rThigh', P.RHIP, P.RKN, 0.08, 'rleg'), B('rShin', P.RKN, P.RFT, 0.064, 'rleg'),
    ];
    this.boneByName = Object.fromEntries(this.bones.map(b => [b.name, b]));
    this.headRef = p[P.NECK]; // head sphere orientation reference

    // ---- physiology ----
    const hp = st.hp;
    this.health = { head: 55 * hp, neck: 45 * hp, torso: 140 * hp, larm: 60 * hp, rarm: 60 * hp, lleg: 70 * hp, rleg: 70 * hp };
    this.bloodMax = 5.0 * sc * sc;
    this.blood = this.bloodMax;
    // the player runs on one health pool instead (4x what it takes to put an enemy down through the
    // body), topped up by medkits: no bleeding out, no limbs giving out, no flinching except to blasts
    this.hpMax = this.isPlayer ? PLAYER_HP : 0; this.hp = this.hpMax;
    this.hr = 72; this.heartPhase = Math.random(); this.pulse = 0;
    this.wounds = [];
    this.shock = 0; this.hitStun = 0;
    this.state = 'active'; this.stateTime = 0;
    this.conscious = true; this.alive = true;
    this.legOut = [false, false]; this.armOut = [false, false];
    this.bloodRuns = [];   // blood running down the skin from wounds (see updateBloodRuns)
    this.severed = new Set();
    this.fallDir = new THREE.Vector3(0, 0, 1);
    this.clutch = null; this.clutchTime = 0;
    this.downPlan = 'writhe'; this.getupDelay = rand(2.5, 5);
    this.twitch = 0;
    this.footDown = [true, true]; this.footWet = [0, 0];
    this.grabbedBy = null;
    this.kickTime = -1;
    this.laneZ = 0;
    this.rootY = 0; this.vy = 0; this.airborne = false; this.landT = 0; this.crouchWant = false; this.fastFall = false; this.crouchAmt = 0;
    this.prevTip = null; this.meleeHits = new Map();
    this.staggerTime = 0;
    this.animBlend = 1; this.physT = 0; this.calmT = 0; this.control = 1;
    this.burn = 0; this.burnT = 0; this.charred = 0; this.burnSpreadT = 0; // on fire / charring
    this.shockT = 0;                                   // tased: locked up and convulsing
    this.twoHand = false; this.focus = 0;
    this.airJumps = 1; this.peakY = 0; this.wallSide = 0; this.wallSliding = false; this.airLock = 0; this.dropT = 0;
    this.mantle = null; this.rappel = null; this.rope = null; this.rappelWant = false; this.climbWant = false;              // two-handed grip toggle (cosmetic) / held focus (0..1)
    this.spin = 0; this.spinHeld = 0;                  // minigun barrels
    this.burstQ = 0; this.burstT = 0;                  // M16 3-round burst
    this.jetpack = null; this.jetOn = false; this.jetUp = this.jetDown = false;   // worn jetpack (mesh), lit, W/S

    // ---- weapon ----
    this.weapon = weapon || null;
    this.hasGun = !!weapon;
    this.cooldown = rand(0.3, 1);
    this.gunDir = fwd.clone();
    this.embed = null;
    this.tipVel = new THREE.Vector3();

    this.outfit = (kind !== 'player' && game.dressNext) || pickOutfit(kind, game.env?.theme, game.factions && (kind === 'player' ? game.factions.player : game.factions.enemy));
    this.buildMeshes();
  }

  // ------------------------------------------------------------------ meshes
  buildMeshes() {
    const st = this.style, scene = this.game.scene, sc = this.sc;
    this.meshes = [];
    const mat = (c, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.02, ...extra });
    // clothes: a colour, or 'camo' for the outfit's camouflage pattern; the mannequin's own colour if none
    const cloth = (c, dflt) => c === 'camo' ? mat(0xffffff, { map: camoTex(this.outfit.camo), roughness: 0.92 }) : mat(c ?? dflt);
    const add = (m, bone, update) => { m.castShadow = !!bone;   // (only the main pieces: every caster is drawn again into the shadow map)
      m.receiveShadow = true; scene.add(m); this.meshes.push({ m, bone, update, base: m.material.color ? m.material.color.clone() : null }); return m; };
    for (const bone of this.bones) {
      let geo, m;
      if (bone.kind === 'head') {
        geo = new THREE.SphereGeometry(bone.r, 20, 16);
        m = new THREE.Mesh(geo, mat(st.head));
        m.scale.set(1, 1.18, 1.06);
        const visor = new THREE.Mesh(
          st.vertical ? new THREE.BoxGeometry(0.03 * sc, 0.13 * sc, 0.05 * sc) : new THREE.BoxGeometry(0.17 * sc, 0.032 * sc, 0.05 * sc),
          new THREE.MeshStandardMaterial({ color: st.visor, roughness: 0.25, metalness: 0.3, emissive: st.glow ? st.visor : 0x000000, emissiveIntensity: st.glow ? 1.6 : 0 }));
        visor.position.set(0, st.vertical ? -0.005 : 0.012 * sc, 0.108 * sc);
        m.add(visor);
        this.visor = visor;
        this.dressHead(m, mat);
      } else if (bone.kind === 'torso') {
        const len = bone.a.p.distanceTo(bone.b.p);
        geo = new THREE.CapsuleGeometry(0.15 * sc * (this.outfit.baggy ? 1.08 : 1), Math.max(0.05, len - 0.2 * sc), 6, 14);
        m = new THREE.Mesh(geo, cloth(this.outfit.shirt, st.body));
        m.userData.len = len;
      } else {
        const len = bone.a.p.distanceTo(bone.b.p);
        const o = this.outfit, rg = bone.region;
        geo = new THREE.CapsuleGeometry(bone.r * 0.92 * (o.baggy ? 1.16 : 1), len, 5, 10);   // (an oversuit hangs loose on the arms and legs)
        m = new THREE.Mesh(geo, rg === 'larm' || rg === 'rarm' ? cloth(o.sleeve ?? o.shirt, st.limb) : rg === 'lleg' || rg === 'rleg' ? cloth(o.pants, st.limb)
          : cloth(o.hazmat ? o.shirt : undefined, st.limb));
      }
      add(m, bone);
      bone.mesh = m;
    }
    // hips block
    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.15 * sc * (this.outfit.baggy ? 1.08 : 1), 14, 10), cloth(this.outfit.pants, st.limb));
    hips.scale.set(1.2, 0.75, 0.85);
    add(hips, null, (m, f) => { m.position.copy(this.particles[P.PELV].p).addScaledVector(f.up, -0.03 * sc); setBasis(m, f.left, f.up, f.fwd); });
    hips.userData.parts = [this.particles[P.PELV], this.particles[P.LHIP], this.particles[P.RHIP]];
    // ball joints: darker, slightly proud of the limbs, like a poseable mannequin
    const jointMat = () => mat(st.joint ?? 0x3a3d42, { roughness: 0.4, metalness: 0.35 });
    for (const [ji, r] of [[P.LSH, 0.07], [P.RSH, 0.07], [P.LEL, 0.06], [P.REL, 0.06], [P.LHIP, 0.085], [P.RHIP, 0.085], [P.LKN, 0.075], [P.RKN, 0.075], [P.NECK, 0.06]]) {
      const jm = new THREE.Mesh(new THREE.SphereGeometry(r * sc, 12, 10), jointMat());
      add(jm, null, (m) => m.position.copy(this.particles[ji].p));
      jm.userData.parts = [this.particles[ji]];
    }
    // hands and shoes
    for (const hi of [P.LHA, P.RHA]) {
      const glove = this.outfit.gloves;
      const hm = new THREE.Mesh(new THREE.SphereGeometry((glove ? 0.058 : 0.052) * sc, 10, 8), mat(glove ?? st.head, glove ? { roughness: 0.6 } : {}));
      add(hm, null, (m) => m.position.copy(this.particles[hi].p));
      hm.userData.parts = [this.particles[hi]];
      hm.userData.pi = hi;
    }
    for (const [fi, ki] of [[P.LFT, P.LKN], [P.RFT, P.RKN]]) {
      const ob = this.outfit.boots;   // (rubber overboots: a size up, black, a little shiny)
      const sm = new THREE.Mesh(ob ? new THREE.BoxGeometry(0.12 * sc, 0.09 * sc, 0.27 * sc) : new THREE.BoxGeometry(0.1 * sc, 0.075 * sc, 0.25 * sc), mat(ob || 0x2b2a28, ob ? { roughness: 0.45 } : {}));
      add(sm, null, (m, f) => {
        const ft = this.particles[fi], kn = this.particles[ki];
        const up = _v.subVectors(kn.p, ft.p).normalize();
        const fw = _v2.copy(f.fwd).addScaledVector(up, -f.fwd.dot(up)).normalize();
        const lf = _v3.crossVectors(up, fw);
        setBasis(m, lf, up, fw);
        m.position.copy(ft.p).addScaledVector(fw, 0.05 * sc).addScaledVector(up, -0.025 * sc);
      });
      sm.userData.parts = [this.particles[fi]];
      sm.userData.pi = fi;
    }
    // clothing on the body
    const o = this.outfit;
    if (o.vest) {
      // a plate carrier: the soft carrier and cummerbund round the chest, a hard plate front and back
      // (cut away at the top corners for the arms), straps over the shoulders, a row of rifle-mag
      // pouches across the front plate and a radio pouch on one side
      const vc = new THREE.Color(o.vest), dk = vc.clone().multiplyScalar(0.72).getHex(), dk2 = vc.clone().multiplyScalar(0.55).getHex();
      const fit = (geo, mt, place, parts = [this.particles[P.NECK], this.particles[P.LSH], this.particles[P.RSH]]) => {
        const m = new THREE.Mesh(geo, mt);
        add(m, null, (m, f) => { setBasis(m, f.left, f.up, f.fwd); m.position.copy(this.particles[P.PELV].p).lerp(this.particles[P.NECK].p, 0.62); place(m, f); });
        m.userData.parts = parts; return m;
      };
      const at = (l, u, w) => (m, f) => m.position.addScaledVector(f.left, l * sc).addScaledVector(f.up, u * sc).addScaledVector(f.fwd, w * sc);
      const soft = mat(o.vest, { roughness: 0.95 }), plateM = mat(dk, { roughness: 0.75 }), pouchM = mat(dk2, { roughness: 0.95 });
      fit(new THREE.BoxGeometry(0.39 * sc, 0.3 * sc, 0.27 * sc), soft, at(0, -0.03, 0));                     // carrier and cummerbund
      const pg = plateGeo(0.27 * sc, 0.31 * sc, 0.03 * sc);
      fit(pg, plateM, at(0, 0.01, 0.142));                                                                 // front plate
      fit(pg, plateM, (m, f) => { at(0, 0.01, -0.142)(m, f); m.rotateY(Math.PI); });                       // back plate
      for (const sg of [1, -1]) fit(new THREE.BoxGeometry(0.06 * sc, 0.035 * sc, 0.3 * sc), soft, at(0.085 * sg, 0.175, 0));   // shoulder straps
      for (const l of [-0.08, 0, 0.08]) {                                                                  // mag pouches
        const pm = fit(new THREE.BoxGeometry(0.07 * sc, 0.115 * sc, 0.05 * sc), pouchM, at(l, -0.06, 0.18));
        pm.userData.upper = true;
        fit(new THREE.BoxGeometry(0.074 * sc, 0.025 * sc, 0.056 * sc), soft, at(l, 0.0, 0.18));            // (its flap)
      }
      fit(new THREE.BoxGeometry(0.05 * sc, 0.12 * sc, 0.07 * sc), pouchM, at(-0.21, -0.02, -0.02));          // radio pouch
      fit(new THREE.CylinderGeometry(0.006 * sc, 0.006 * sc, 0.2 * sc, 5), mat(0x15161a), (m, f) => { at(-0.21, 0.12, -0.03)(m, f); }); // its antenna
    }
    if (o.maskbag) {   // the gas mask's carrier, slung on the left hip
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.07 * sc, 0.17 * sc, 0.2 * sc), mat(o.maskbag, { roughness: 1 }));
      add(bag, null, (m, f) => { setBasis(m, f.left, f.up, f.fwd); m.position.copy(this.particles[P.PELV].p).addScaledVector(f.left, 0.2 * sc).addScaledVector(f.up, -0.06 * sc).addScaledVector(f.fwd, 0.02 * sc); });
      bag.userData.parts = [this.particles[P.PELV], this.particles[P.LHIP]];
    }
    if (o.gloves) {
      for (const [ei, hi] of [[P.LEL, P.LHA], [P.REL, P.RHA]]) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.056 * sc, 0.06 * sc, 0.07 * sc, 10), mat(o.gloves, { roughness: 0.6 }));
        add(cuff, null, (m, f) => orientSegment(m, this.particles[ei].p, this.particles[hi].p, 0.82, f));
        cuff.userData.parts = [this.particles[hi]];
      }
    }
    // style accents
    if (st.accent) {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.04, 8, 16), mat(st.accent));
      add(scarf, null, (m, f) => { setBasis(m, f.left, f.fwd, _v.copy(f.up).negate()); m.position.copy(this.particles[P.NECK].p).addScaledVector(f.up, 0.06); });
      scarf.userData.parts = [this.particles[P.NECK]];
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.025), mat(st.accent));
      add(tail, null, (m, f) => { setBasis(m, f.left, f.up, f.fwd); m.position.copy(this.particles[P.NECK].p).addScaledVector(f.up, -0.1).addScaledVector(f.fwd, -0.13).addScaledVector(f.left, 0.06); });
      tail.userData.parts = [this.particles[P.NECK]];
    }
    if (st.band) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.066 * sc, 0.066 * sc, 0.06 * sc, 12), mat(st.band));
      const bone = this.boneByName.lUpperArm;
      add(band, null, (m, f) => orientSegment(m, bone.a.p, bone.b.p, 0.35, f));
      band.userData.parts = [bone.a, bone.b];
    }
    if (st.strap || this.outfit.strap) {   // (a webbing strap across the chest, for a faction's kit)
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.07 * sc, 0.6 * sc, (this.outfit.vest && typeof this.outfit.strap === 'number' ? 0.37 : 0.29) * sc), mat(typeof this.outfit.strap === 'number' ? this.outfit.strap : st.strap || 0x3a3424));
      add(strap, null, (m, f) => {
        setBasis(m, f.left, f.up, f.fwd); m.rotateZ(0.6);
        m.position.copy(this.particles[P.PELV].p).lerp(this.particles[P.NECK].p, 0.55);
      });
      strap.userData.parts = [this.particles[P.NECK], this.particles[P.PELV]];
    }
    this.buildGun();
    // wounds container
    this.stumpMat = new THREE.MeshStandardMaterial({ color: 0x8a0b0f, roughness: 0.35 });
    this.woundGeo = new THREE.SphereGeometry(1, 8, 6);
    // a bullet hole on the body: a flat torn hole laid on the skin
    if (!Character.holeMat) Character.holeMat = new THREE.MeshStandardMaterial({ map: fleshHoleTexture(), transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    if (!Character.holeGeo) Character.holeGeo = new THREE.PlaneGeometry(1, 1);
  }

  buildGun() {
    if (this.gunMesh) { this.game.scene.remove(this.gunMesh); this.gunMesh = null; }
    if (!this.weapon) return;
    this.gunMesh = makeWeaponMesh(this.weapon);
    this.game.scene.add(this.gunMesh);
  }

  setWeapon(w) {
    if (this.armOut[1] || this.particles[P.RHA].detached || !this.alive) return;
    if (this.embed) this.ripOut();
    this.weapon = w; this.hasGun = true; this.buildGun(); this.cooldown = 0.15;
    this.reload = null; this.boltNeeded = false; this.mag = w.magSize || 0; this.res = Infinity;   // (NPCs carry plenty; the player's ammo is kept by the game)
  }

  // hats, bands and masks are children of the head mesh (local +z = face, +y = up)
  dressHead(head, mat) {
    const o = this.outfit, r = 0.13 * this.sc;
    if (o.headband) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, 0.017 * this.sc, 6, 28), mat(o.headband));
      band.rotation.x = Math.PI / 2; band.position.y = r * 0.36; band.scale.set(1, 0.96, 1);
      head.add(band);
      for (const [a, len] of [[0.35, 0.16], [-0.3, 0.13]]) { // knot tails flutter off the back
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03 * this.sc, len * this.sc, 0.008), mat(o.headband));
        tail.position.set(a * 0.05, r * 0.2 - len * 0.35, -r * 1.02);
        tail.rotation.set(-0.5, 0, a);
        head.add(tail);
      }
    }
    this.headwear = [];
    // (both sides drawn: a helmet or hat knocked off shows its inside)
    const loose = (g, kind) => { g.userData.kind = kind; g.traverse(o => { if (o.material && o.material.side !== THREE.DoubleSide) { o.material.side = THREE.DoubleSide; o.material.needsUpdate = true; } }); head.add(g); this.headwear.push(g); return g; };
    if (o.beanie) {
      const g = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(o.beanie, { roughness: 1 }));
      cap.position.y = r * 0.06; g.add(cap);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.022 * this.sc, 6, 24), mat(o.beanie, { roughness: 1 }));
      rim.rotation.x = Math.PI / 2; rim.position.y = r * 0.3; g.add(rim);
      loose(g, 'hat');
    }
    if (o.cap) {
      const g = new THREE.Group();
      const crown = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.4), mat(o.cap, { roughness: 0.9 }));
      crown.position.y = r * 0.1; g.add(crown);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), mat(o.cap, { roughness: 0.9 }));
      brim.position.set(0, r * 0.42, r * 0.62); brim.rotation.x = 0.12; brim.scale.set(1, 1, 1.1); g.add(brim);
      loose(g, 'hat');
    }
    if (o.fedora) {
      const g = new THREE.Group();
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.92, r * 0.75, 16), mat(o.fedora, { roughness: 0.85 }));
      crown.position.y = r * 0.82; g.add(crown);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.55, r * 1.55, 0.012, 22), mat(o.fedora, { roughness: 0.85 }));
      brim.position.y = r * 0.5; g.add(brim);
      const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r * 0.93, r * 0.16, 16, 1, true), mat(0x1a1a1a));
      ribbon.position.y = r * 0.58; g.add(ribbon);
      loose(g, 'hat');
    }
    if (o.helmet) {   // a steel pot: a dome sitting low, with a lip
      const g = new THREE.Group(), hm = o.helmet === 'camo' ? mat(0xffffff, { map: camoTex(o.helmetCamo || o.camo), roughness: 0.9 }) : mat(o.helmet, { roughness: 0.75, metalness: 0.15 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.2, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), hm);
      dome.position.y = r * 0.12; dome.scale.set(1, 0.92, 1.08); g.add(dome);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(r * 1.2, 0.012 * this.sc, 5, 24), hm);
      lip.rotation.x = Math.PI / 2; lip.position.y = r * 0.13; lip.scale.set(1, 1.08, 1); g.add(lip);
      if (o.mount) { const nm = mat(0x1a1c1e, { roughness: 0.5, metalness: 0.4 }); const mt = new THREE.Mesh(new THREE.BoxGeometry(r * 0.32, r * 0.24, r * 0.18), nm); mt.position.set(0, r * 0.62, r * 1.12); g.add(mt); }   // a mount on the front
      if (o.helmetStrap !== false) { const st = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.006 * this.sc, 4, 20, Math.PI), mat(0x2a2620)); st.position.y = r * 0.05; st.rotation.y = Math.PI / 2; st.rotation.z = Math.PI; g.add(st); }
      loose(g, 'hat').userData.steel = true;
    }
    if (o.pith) {   // a pith helmet: a tall rounded dome with a brim all round
      const g = new THREE.Group(), pm = mat(o.pith, { roughness: 0.85 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), pm);
      dome.position.y = r * 0.25; dome.scale.set(1, 1.15, 1.1); g.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.5, r * 0.18, 20, 1, true), mat(o.pith, { roughness: 0.85, side: THREE.DoubleSide }));
      brim.position.y = r * 0.18; brim.scale.set(1, 1, 1.12); g.add(brim);
      loose(g, 'hat');
    }
    if (o.conical) {   // a woven conical hat
      const g = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 2.3, r * 1.25, 22, 1, true), mat(o.conical, { roughness: 1, side: THREE.DoubleSide }));
      cone.position.y = r * 1.0; g.add(cone);
      loose(g, 'hat');
    }
    if (o.boonie) {   // a floppy bush hat: soft crown, wide drooping brim
      const g = new THREE.Group(), bm = o.boonie === 'camo' ? mat(0xffffff, { map: camoTex(o.camo), roughness: 1, side: THREE.DoubleSide }) : mat(o.boonie, { roughness: 1, side: THREE.DoubleSide });
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r * 1.0, r * 0.62, 16), bm);
      crown.position.y = r * 0.68; g.add(crown);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.62, r * 0.28, 20, 1, true), bm);
      brim.position.y = r * 0.3; g.add(brim);
      loose(g, 'hat');
    }
    if (o.shemagh) {   // a scarf wound over the head and across the face, eyes left clear
      const sm = mat(o.shemagh, { roughness: 1, side: THREE.DoubleSide });
      const top = new THREE.Mesh(new THREE.SphereGeometry(r * 1.08, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), sm);
      top.position.y = r * 0.04; head.add(top);
      const back = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 18, 10, Math.PI * 0.85, Math.PI * 1.3, Math.PI * 0.3, Math.PI * 0.5), sm);
      head.add(back);
      const face = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 18, 8, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.32), sm);
      head.add(face);
    }
    if (o.hood) {   // up over the head, open at the face
      const hd = mat(o.hood, { roughness: 1, side: THREE.DoubleSide });
      const h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.13, 18, 12, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.68), hd);
      h.position.set(0, r * 0.04, -r * 0.04); head.add(h);
    }
    if (o.shades || o.goggles) {
      const g = new THREE.Group();
      const lensMat = new THREE.MeshStandardMaterial({ color: o.shades ? 0x0a0a0c : 0x3d7a86, roughness: 0.08, metalness: 0.6, transparent: !!o.goggles, opacity: 0.85 });
      for (const sg of [1, -1]) {
        const lens = o.shades ? new THREE.Mesh(new THREE.BoxGeometry(r * 0.42, r * 0.24, 0.012), lensMat)
                              : new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.03, 14), lensMat);
        if (o.goggles) lens.rotation.x = Math.PI / 2;
        lens.position.set(sg * r * 0.3, r * 0.1, r * 1.02); lens.rotation.y = sg * 0.25;
        g.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(r * 0.2, 0.012, 0.012), mat(o.goggles ? o.goggles : 0x222222));
      bridge.position.set(0, r * 0.14, r * 1.06); g.add(bridge);
      for (const sg of [1, -1]) { // arms of the frame
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, r * 0.9), mat(o.goggles ? o.goggles : 0x222222));
        arm.position.set(sg * r * 0.53, r * 0.12, r * 0.55); arm.rotation.y = sg * -0.35; g.add(arm);
      }
      loose(g, 'eyewear');
    }
    if (o.bandana) {
      const cloth = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 18, 8, 0, Math.PI, Math.PI * 0.53, Math.PI * 0.3), mat(o.bandana, { roughness: 1, side: THREE.DoubleSide }));
      head.add(cloth);
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.05 * this.sc, 0.08 * this.sc, 4), mat(o.bandana, { roughness: 1 }));
      point.position.set(0, -r * 0.92, r * 0.55); point.rotation.x = Math.PI;
      head.add(point);
    }
    if (o.mopphood) {   // the protective hood: over the head under the helmet, sealed round the mask, a cape over the shoulders
      const hm = o.mopphood === 'camo' ? mat(0xffffff, { map: camoTex(o.camo), roughness: 0.95, side: THREE.DoubleSide }) : mat(o.mopphood, { roughness: 0.55, side: THREE.DoubleSide });
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.1, 18, 12, Math.PI * 0.78, Math.PI * 1.44, 0, Math.PI * 0.75), hm);
      cap.position.set(0, r * 0.03, -r * 0.03); head.add(cap);
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.75, r * 1.15, 18, 1, true), hm);
      cape.position.set(0, -r * 1.05, -r * 0.08); cape.scale.set(1.05, 1, 0.92); head.add(cape);
    }
    if (o.gasmask) {   // a full-face mask: a black rubber face, two big round eyepieces, a filter on the cheek
      const g = new THREE.Group(), rub = mat(0x17181a, { roughness: 0.5, metalness: 0.05 });
      const face = new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 18, 12, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.18, Math.PI * 0.62), rub);
      face.rotation.y = 0; g.add(face);   // (theta from +x round through +z: the front of the head)
      const glass = new THREE.MeshStandardMaterial({ color: 0x4a5a5e, roughness: 0.05, metalness: 0.7 });
      for (const sg of [1, -1]) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.27, r * 0.05, 6, 18), rub);
        rim.position.set(sg * r * 0.36, r * 0.13, r * 1.02); rim.rotation.y = sg * 0.32; g.add(rim);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(r * 0.26, 18), glass);
        lens.position.set(sg * r * 0.355, r * 0.13, r * 1.015); lens.rotation.y = sg * 0.32; g.add(lens);
      }
      // the snout: the voicemitter in front, the outlet valve under it
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.26, r * 0.3, 14), rub);
      snout.rotation.x = Math.PI / 2; snout.position.set(0, -r * 0.42, r * 1.06); g.add(snout);
      const vm = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.15, r * 0.15, r * 0.05, 14), mat(0x2a2c2e, { roughness: 0.4, metalness: 0.4 }));
      vm.rotation.x = Math.PI / 2; vm.position.set(0, -r * 0.42, r * 1.22); g.add(vm);
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r * 0.13, r * 0.18, 10), rub);
      valve.position.set(0, -r * 0.74, r * 0.94); valve.rotation.x = 0.5; g.add(valve);
      // the filter canister screwed on the left cheek
      const can = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.32, r * 0.32, r * 0.3, 18), mat(0x1c1d1f, { roughness: 0.45, metalness: 0.2 }));
      can.position.set(r * 0.62, -r * 0.42, r * 0.8);
      can.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.75, -0.1, 0.65).normalize()); g.add(can);
      // the head harness round the back
      const strap = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, 0.009 * this.sc, 4, 24), rub);
      strap.rotation.x = Math.PI / 2 + 0.4; strap.position.y = r * 0.12; g.add(strap);
      if (this.visor) this.visor.visible = false;
      loose(g, 'mask');
    }
    if (o.respirator) {
      const g = new THREE.Group();
      const dark = mat(0x1d1f22, { roughness: 0.5, metalness: 0.3 });
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.075 * this.sc, 0.06 * this.sc, 0.06 * this.sc), dark);
      snout.position.set(0, -r * 0.45, r * 0.92); g.add(snout);
      for (const sg of [1, -1]) {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * this.sc, 0.025 * this.sc, 0.04 * this.sc, 10), mat(o.respirator, { roughness: 0.6, metalness: 0.2 }));
        can.position.set(sg * r * 0.5, -r * 0.55, r * 0.78); can.rotation.set(Math.PI / 2, 0, sg * 0.7);
        g.add(can);
      }
      const strap = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, 0.01 * this.sc, 4, 24), dark);
      strap.rotation.x = Math.PI / 2 + 0.35; strap.position.y = -r * 0.05;
      g.add(strap);
      loose(g, 'mask');
    }
  }

  // Hats and eyewear can be knocked off by force on the upper body: the higher up the force lands
  // and the harder it is, the likelier they go. (Headbands, bandanas, respirators are strapped on.)
  knockHeadwear(region, s, J, dir) {
    if (!this.headwear || !this.headwear.length) return;
    const height = region === 'head' ? 1 : region === 'neck' ? 0.75 : region === 'torso' ? 0.08 + 0.42 * s
      : (region === 'larm' || region === 'rarm') ? 0.08 : 0;
    if (height <= 0) return;
    const force = clamp(J / 7, 0.1, 1.4);
    for (const item of [...this.headwear]) {
      if (item.userData.kind === 'mask' && region !== 'head') continue; // strapped on: only a direct blow to the head
      const chance = height * force * (item.userData.kind === 'eyewear' ? 1.1 : 0.95);
      if (Math.random() < chance) this.detachHeadwear(item, dir, J);
    }
  }

  // the head bursts: it's gone, and in its place a spray of skull (skin outside, bone and blood
  // inside) and grey matter, flung along the shot, bouncing and sliding to rest where they land
  shatterHead(dir, piece) {
    const hb = this.boneByName.head, nb = this.boneByName.neck, at = _v.copy(this.particles[P.HEAD].p);
    for (const item of [...(this.headwear || [])]) this.detachHeadwear(item, dir, 14);
    hb.gone = true; if (nb) nb.gone = true;
    for (const q of piece) q.gone = true;
    // (whatever was on it goes with it: its wounds, the blood running down it)
    this.wounds = this.wounds.filter(w => { const g = piece.has(w.pt) || w.bone === hb || w.bone === nb; if (g && w.mesh) this.game.scene.remove(w.mesh); return !g; });
    this.bloodRuns = this.bloodRuns.filter(r => r.bone !== hb && r.bone !== nb);
    const G = Character.gibKit();
    const skin = this.boneByName.head.mesh.material, scene = this.game.scene, base = this.particles[P.NECK].vel(new THREE.Vector3());
    const fling = (m, r, sp, up) => {
      m.position.copy(at).add(_v2.set(rand(-0.06, 0.06), rand(-0.05, 0.08), rand(-0.06, 0.06)));
      m.rotation.set(rand(0, 6.3), rand(0, 6.3), rand(0, 6.3)); m.castShadow = true; scene.add(m);
      const v = base.clone().addScaledVector(dir, rand(0.3, 1) * sp).add(_v3.set(rand(-1, 1) * sp * 0.4, rand(0.5, 1) * up, rand(-1, 1) * sp * 0.4));
      return [m, v, r];
    };
    const out = [];
    // skull: curved plates, skin on the outside, and bone or raw flesh showing on the broken side
    // (few and big: anything small is lost in the bodycam's compression)
    for (let i = 0; i < 8; i++) {
      const r = rand(0.045, 0.075) * this.sc, m = new THREE.Mesh(G.shell, skin);
      m.scale.set(r, r * rand(0.35, 0.5), r * rand(0.8, 1.2));
      const inner = new THREE.Mesh(G.shell, Math.random() < 0.6 ? G.bone : G.raw); inner.scale.set(0.92, 0.75, 0.92); inner.position.y = -0.32; m.add(inner);
      out.push(fling(m, r * 0.4, rand(1, 3.5), rand(0.8, 2.4)));
    }
    for (let i = 0; i < 5; i++) { const r = rand(0.025, 0.04) * this.sc, m = new THREE.Mesh(G.shell, G.bone); m.scale.set(r, r * 0.4, r); out.push(fling(m, r * 0.4, rand(1.2, 4), rand(0.8, 2.6))); }
    // grey matter: soft wet lumps, slower, heavier, that slap down and stay
    for (let i = 0; i < 10; i++) {
      const r = rand(0.05, 0.085) * this.sc, m = new THREE.Mesh(G.lumps[i % 3], i % 5 === 0 ? G.gore : G.grey[i % 3]);
      m.scale.set(r * rand(0.9, 1.4), r * rand(0.6, 0.9), r * rand(0.9, 1.3));
      out.push(fling(m, r * 0.7, rand(0.5, 2.5), rand(0.5, 1.8)).concat([{ soft: true }]));
    }
    const blood0 = this.bloodOut;
    for (const [m, v, r, o] of out) this.game.addLoose(m, v, r, o?.soft
      ? { bounce: 0.05, fric: 0.35, land: (p) => blood0.splatFloor?.(p.x, p.z, r * rand(2.2, 3.2), 0, 0) }   // (where it slaps down it leaves a smear)
      : { bounce: 0.3, fric: 0.7 });
    // and the mess of it: a burst of blood and mist the way the shot went
    const blood = this.bloodOut;
    blood.spray(at, dir, 46, 6.5, 0.9, 0.03);
    blood.spray(at, _v2.set(0, 1, 0), 22, 3.5, 1.2, 0.022);
  }

  detachHeadwear(item, dir, J) {
    const head = this.boneByName.head.mesh;
    head.updateMatrixWorld(true);
    item.updateMatrixWorld(true);
    const mw = item.matrixWorld.clone();
    head.remove(item);
    this.game.scene.add(item);
    mw.decompose(item.position, item.quaternion, item.scale);
    this.headwear.splice(this.headwear.indexOf(item), 1);
    const v = clampV(this.particles[P.HEAD].vel(new THREE.Vector3()));
    const k = clamp(J * 0.35, 1, 6) * rand(0.6, 1.2);
    v.addScaledVector(dir, k).add(new THREE.Vector3(rand(-0.6, 0.6), rand(1.2, 3), rand(-0.6, 0.6)));
    this.game.addLoose(item, v, item.userData.kind === 'eyewear' ? 0.03 : 0.07);
  }

  dispose() {
    const scene = this.game.scene;
    for (const { m } of this.meshes) { scene.remove(m); if (!m.geometry.userData.shared) m.geometry.dispose(); }
    for (const w of this.wounds) if (w.mesh) scene.remove(w.mesh);
    if (this.gunMesh) scene.remove(this.gunMesh);
    if (this.jetpack) scene.remove(this.jetpack);
    if (this.rope) scene.remove(this.rope);
    this.embed = null;
    this.removed = true;
  }

  // move the whole character (body, controller) to stand at (x, y)
  // has the simulation blown up for this body (a NaN or a particle flung off to infinity)?
  broken() {
    for (const pt of this.particles) if (!Number.isFinite(pt.p.x + pt.p.y + pt.p.z + pt.o.x + pt.o.y + pt.o.z) || Math.abs(pt.p.x) > 1e4 || Math.abs(pt.p.y) > 1e4) return true;
    return !Number.isFinite(this.root.x + this.root.z + this.rootY);
  }
  // emergency: rebuild a blown-up body in its rest pose at (x, y), at rest
  rebuild(x, y, z = 0) {
    const sc = this.sc || 1;
    this.particles.forEach((pt, i) => { const r = REST[i]; pt.p.set(x + r[2] * sc, y + r[1] * sc, z + r[0] * sc); pt.o.copy(pt.p); });
    this.root.set(x, 0, z); this.rootPrev.copy(this.root); this.rootY = y; this.rootVel.set(0, 0, 0);
    this.vy = 0; this.mantle = null; this.dropRope();
    this.prevTip = null;
  }
  teleport(x, y, z = this.root.z) {
    this.cutChute();
    const dx = x - this.root.x, dy = y - this.rootY, dz = z - this.root.z;
    for (const pt of this.particles) { pt.p.x += dx; pt.p.y += dy; pt.p.z += dz; pt.o.copy(pt.p); }
    this.root.set(x, 0, z); this.rootPrev.copy(this.root); this.rootY = y; this.rootVel.set(0, 0, 0);
    this.airborne = false; this.vy = 0; this.mantle = null; this.dropRope();
    this.prevTip = null;
  }

  // ------------------------------------------------------------------ frames
  frame(out = this._f || (this._f = { up: new THREE.Vector3(), left: new THREE.Vector3(), fwd: new THREE.Vector3() })) {
    const p = this.particles;
    out.up.subVectors(p[P.NECK].p, p[P.PELV].p).normalize();
    out.left.subVectors(p[P.LSH].p, p[P.RSH].p);
    out.left.addScaledVector(out.up, -out.left.dot(out.up)).normalize();
    out.fwd.crossVectors(out.left, out.up);
    return out;
  }
  // local pose -> world target, relative to the controller root & heading
  L(out, lx, ly, lz) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading), sc = this.sc;
    return out.set(this.root.x + (c * lx + s * lz) * sc, ly * sc + this.rootY, this.root.z + (-s * lx + c * lz) * sc);
  }
  get pelvis() { return this.particles[P.PELV].p; }
  get chest() { return _v.copy(this.particles[P.NECK].p).lerp(this.particles[P.PELV].p, 0.3); }
  centerOfMass(out) {
    out.set(0, 0, 0); let m = 0;
    for (const pt of this.particles) { if (pt.detached) continue; out.addScaledVector(pt.p, pt.mass); m += pt.mass; }
    return out.multiplyScalar(1 / m);
  }
  get standing() { return this.state === 'active' || this.state === 'getup'; }
  // the floor taking a body: each heavy part (hips, chest, shoulders, head, knees) that was coming down
  // fast and has just stopped on the ground; the hardest of them this step, as one sandbag slam
  fallSounds(dt) {
    const p = this.particles;
    if (this.standing && !this.stumble) { for (const i of FALL_PARTS) p[i]._vy = 0; return; }
    let best = 0, at = null;
    const env = this.game.env;
    for (const i of FALL_PARTS) {
      const q = p[i]; if (!q || q.detached) continue;
      const vy = (q.p.y - q.o.y) / H, was = q._vy || 0;   // (its speed over the last physics step)
      q._vy = vy;
      if (was > -1.6 || vy < was * 0.35) continue;   // (it wasn't falling fast, or it's still falling)
      if (q.p.y - env.groundAt(q.p.x, q.p.z, q.p.y + 0.2) > 0.18) continue;   // (stopped short of the floor)
      const s = -was * (i === P.PELV || i === P.NECK ? 1 : 0.75);
      if (s > best) { best = s; at = q.p; }
    }
    this.fallCd = Math.max(0, (this.fallCd || 0) - dt);
    if (at && this.fallCd <= 0) {
      this.fallCd = 0.12;
      // your own body hitting the ground, the camera on your chest: the whole weight of it, right
      // in the mic, once
      if (this.isPlayer && !this.alive && !this.game.deathSlam) {
        this.game.deathSlam = true;
        this.game.audio.play('bodyfall', 1); this.game.audio.play('slam', 1);
        this.game.shake = Math.max(this.game.shake, 0.9);
      } else this.game.audio.play('bodyfall', Math.min(1, 0.45 + (best - 1.6) / 4), this.isPlayer ? null : at);   // (even a slump is a full-grown man landing)
    }
  }
  bloodFactor() { return clamp((this.blood - 0.4 * this.bloodMax) / (0.35 * this.bloodMax), 0.12, 1); }

  // ------------------------------------------------------------------ update (before physics)
  update(dt) {
    if (this.removed) return;
    this.stateTime += dt;
    this.updatePhysiology(dt);
    // control of their own body comes back over a few seconds (slower when hurt and bleeding)
    if (this.control < 1) this.control = Math.min(1, this.control + dt * (0.12 + 0.2 * this.bloodFactor()) * (this.state === 'active' ? 1 : 0.5));
    const drop = this.dropT > 0;
    for (const pt of this.particles) { pt.k = 0; pt.noOneWay = drop; if (pt.w === 0 && pt.mass > 0) pt.w = 1 / pt.mass; }   // un-pin feet (balance.js pins planted ones)
    this.fallSounds(dt);
    // dead on their feet (the headshot stagger) only as long as the stagger lasts
    if (!this.alive && this.standing && !this.stumble?.dying) this.fall(this.fallDir, 'dead');
    if (this.seat) { /* (riding: the vehicle holds the body in its seat, see Vehicle.seatRider) */ }
    else switch (this.state) {
      case 'active': this.updateActive(dt); break;
      case 'getup': this.updateGetup(dt); break;
      case 'falling': this.updateFalling(dt); break;
      case 'down': this.updateDown(dt); break;
      case 'dead': this.updateDead(dt); break;
    }
    if (!this.alive) this.deadT = (this.deadT || 0) + dt;   // (5 s after death its blood goes quiet: see blood.hushed, main.updateBloodSounds)
    this.bleed(dt);
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.stunT > 0) this.stunT -= dt;
    // minigun barrels spin up while the trigger is held, and coast down after
    if (this.spinHeld > 0) { this.spinHeld -= dt; this.spin = Math.min(1, this.spin + dt / (this.weapon?.spinup || 0.6)); }
    else this.spin = Math.max(0, this.spin - dt * 0.9);
    if (this.shockT > 0) this.updateShock(dt);
    if (this.tasedT > 0) {   // the player, tased: stays up, but slowed and shaking (see playerInputFP)
      this.tasedT -= dt;
      if (this.alive) this.hr = Math.min(185, this.hr + dt * 30);
      if (Math.random() < dt * 8) this.game.audio.play('zap', 0.3, this.pelvis);
    }
    if (this.burn > 0 || this.burnT > 0) this.updateBurn(dt);
  }

  // Tased: every muscle seizes at once. The body locks rigid in whatever pose it was in and
  // trembles in place (the tremor averages to nothing: no hop, no float), then topples over
  // stiff as a plank, slowly, and stays locked up on the ground until the current stops.
  updateShock(dt) {
    this.shockT -= dt;
    const p = this.particles;
    if (this.shockT <= 0) { this.shockPose = null; return; }
    const f = this.frame();
    if (!this.shockPose) {
      // the locked pose: every joint's offset from its parent, in the body's own frame
      this.shockPose = p.map((pt, i) => {
        const q = PAR_LIMP[i] >= 0 ? p[PAR_LIMP[i]] : null;
        if (!q) return null;
        _v.subVectors(pt.p, q.p);
        return [_v.dot(f.left), _v.dot(f.up), _v.dot(f.fwd)];
      });
      // seized legs give no support: just a lean the way it was pushed, so it tips over slowly
      if (this.standing && this.alive) this.fall(this.fallDir.lengthSq() > 0 ? this.fallDir : _v.set(Math.sin(this.heading), 0, 0), 'shock');
      p[P.NECK].addVel(this.fallDir.x * 0.35, 0, this.fallDir.z * 0.35);
    }
    if (this.standing && this.alive) this.fall(this.fallDir, 'shock');
    for (let i = 0; i < p.length; i++) {
      const pt = p[i], o = this.shockPose[i];
      if (pt.detached || !o) continue;
      const q = p[PAR_LIMP[i]];
      pt.t.copy(q.p).addScaledVector(f.left, o[0]).addScaledVector(f.up, o[1]).addScaledVector(f.fwd, o[2]);
      pt.k = 0.07;   // stiff, but not a strut: gravity still tips it over
      // tremor: a tiny zero-mean shake of position (not velocity), so it buzzes without going anywhere
      const j = 0.006;
      const jx = rand(-j, j), jy = rand(-j, j), jz = rand(-j, j) * 0.4;
      pt.p.x += jx; pt.p.y += jy; pt.p.z += jz; pt.o.x += jx; pt.o.y += jy; pt.o.z += jz;
    }
    if (this.alive) { this.shock = Math.max(this.shock, 40); this.hr = Math.min(185, this.hr + dt * 30); }
    if (Math.random() < dt * 8) this.game.audio.play('zap', 0.35, this.pelvis);
  }

  // tased for t seconds. Enemies seize up and topple (updateShock); the player is never put on the
  // floor: they stay standing, slowed, with the gun jerking about in their hands
  tase(t, dir) {
    if (this.isPlayer) { if (this.alive) { this.tasedT = Math.max(this.tasedT || 0, t); this.game.msg?.('TASED'); } return; }
    this.shockT = Math.max(this.shockT, t);
    if (this.standing) this.fall(dir, 'shock');
  }

  hurt(amount, cause) {
    if (!this.alive || this.god) return;
    this.hp -= amount;
    if (this.hp <= 0) this.kill(cause);
  }
  heal(amount) { this.hp = Math.min(this.hpMax, this.hp + amount); }
  // patch everything up: every wound closes and stops bleeding (a stump stays a stump, but sealed)
  healWounds() {
    for (const w of this.wounds) if (w.mesh && !w.stump) this.game.scene.remove(w.mesh);
    for (const w of this.wounds) { w.rate = 0; w.acc = 0; }
    this.wounds = this.wounds.filter(w => w.stump);
    for (const pt of this.particles) if (pt.blood) pt.blood = 0;
  }

  ignite(a) {
    if (a <= 0) return;
    if (this.burn <= 0) this.game.audio.play('ignite', 0.6, this.pelvis);
    this.burn = Math.min(1.2, this.burn + a);
    this.burnT = Math.max(this.burnT, 3 + 4 * this.burn);
  }
  burnDamage(k) {
    if (!this.alive) return;
    if (this.isPlayer) { this.hurt(1.2 * k * 4, 'burned'); return; }
    this.health.torso -= 1.2 * k; this.shock += 2 * k;
    if (this.health.torso <= -40) this.kill('burned');
  }
  // On fire: damage over time, panic (the brain reads `burn`), charring, flames licking off the body,
  // and it spreads to anyone pressed up against the burning person.
  updateBurn(dt) {
    const fx = this.game.fx;
    if (this.burnT > 0) this.burnT -= dt; else this.burn = Math.max(0, this.burn - dt * 0.45);
    const b = this.burn;
    if (b <= 0) return;
    this.charred = Math.min(1, this.charred + dt * 0.1 * b);
    if (this.alive) {
      if (this.isPlayer) { this.hurt(dt * 7 * b * 4, 'burned'); this.game.hurt = Math.min(1, this.game.hurt + dt * b); }
      else {
        this.health.torso -= dt * 7 * b; this.shock += dt * 14 * b;
        for (const r of ['larm', 'rarm', 'lleg', 'rleg']) this.health[r] -= dt * 3 * b;
        if (this.health.torso <= -40) this.kill('burned');
      }
    }
    // flames
    if (fx) {
      const n = Math.random() < dt * 60 * b ? 1 + (Math.random() < b * 0.5 ? 1 : 0) : 0;
      for (let i = 0; i < n; i++) {
        const pt = this.particles[Math.floor(Math.random() * this.particles.length)];
        fx.flameAt(_v.copy(pt.p).add(_v2.set(rand(-0.06, 0.06), rand(-0.04, 0.06), rand(-0.06, 0.06))), _v3.set(rand(-0.2, 0.2), rand(0.4, 1.2), 0), rand(0.3, 0.6), rand(0.12, 0.26) * (0.6 + b * 0.5));
      }
      if (Math.random() < dt * 8 * b) fx.smokeAt(this.particles[P.NECK].p, _v.set(rand(-0.2, 0.2), rand(0.4, 0.9), 0), rand(1.5, 2.5), 0.35, 0.12);
    }
    // spread to anyone touching
    this.burnSpreadT -= dt;
    if (this.burnSpreadT <= 0 && b > 0.2) {
      this.burnSpreadT = 0.25;
      for (const o of this.game.characters) {
        if (o === this || o.removed || o.burn > b) continue;
        if (Math.abs(o.pelvis.x - this.pelvis.x) < 0.65 && Math.abs(o.pelvis.y - this.pelvis.y) < 1) o.ignite(0.12 * b);
      }
    }
  }

  updatePhysiology(dt) {
    this.shock = Math.max(0, this.shock - dt * 18);
    this.hitStun = Math.max(0, this.hitStun - dt);
    if (!this.alive) { this.hr = Math.max(0, this.hr - dt * 60); return; }
    // (the player's heart races as their health runs down instead)
    const frac = this.isPlayer ? 0.52 + 0.48 * clamp(this.hp / this.hpMax, 0, 1) : this.blood / this.bloodMax;
    // compensatory tachycardia, then collapse as the heart runs out of volume
    let target = frac > 0.5 ? 72 + (1 - frac) * 190 : 167 - (0.5 - frac) * 500;
    if (this.state === 'active' && this.rootVel.lengthSq() > 4) target += 15;
    this.hr += (clamp(target, 20, 185) - this.hr) * Math.min(1, dt * 0.8);
    this.heartPhase += dt * this.hr / 60;
    const ph = this.heartPhase % 1;
    this.pulse = Math.pow(Math.max(0, Math.cos(ph * Math.PI * 2)), 10);
    if (this.conscious && frac < 0.48) this.loseConsciousness();
    if (frac < 0.3) this.kill('blood loss');
  }

  loseConsciousness() {
    if (this.isPlayer) return;   // (the player never passes out on their feet: they fight on until they die)
    this.conscious = false;
    this.clutch = null;
    if (this.standing) this.fall(this.fallDir, 'faint');
    this.dropWeapon();
  }

  kill(cause) {
    if (!this.alive) return;
    if (this.seat) this.game.leaveVehicle?.(this, true);   // (thrown off it, limp)
    // shot through the head on their feet: more often than not the legs don't get the news at
    // once: a few blind, stumbling steps, then down
    const stagger = !this.isPlayer && cause === 'head' && this.state === 'active' && !this.airborne && !this.mantle && !this.rappel && Math.random() < 0.6;
    this.alive = false; this.conscious = false; this.cause = cause; this.diedAt = performance.now();
    if (stagger) {
      const T = rand(0.6, 1.5), d = this.fallDir;
      this.moveIntent.set(0, 0, 0);
      this.stumble = { t: T + 1, str: 1.4, vel: new THREE.Vector3(d.x * 1.3, 0, d.z * 1.3), nextT: rand(0.15, 0.3), hunch: 0.8, side: (Math.random() - 0.5) * 0.6, hits: 1, buck: 0, phase: Math.random() * 9, collapse: T, dying: true };
    } else { this.state = 'dead'; this.stateTime = 0; }
    this.twitch = cause === 'head' || cause === 'decapitated' ? 0.4 : 1.6;
    // a dying groan: one in five, unless the head's off or they already groaned while down
    if (!this.isPlayer && !this.groaned && cause !== 'decapitated' && !this.severed.has('head') && !this.severed.has('neck') && Math.random() < DEATH_GROAN_CHANCE) {
      this.groaned = true; this.game.audio.play('groan', 1, this.pelvis);
    }
    if (this.isPlayer || !this.game.rules) this.dropWeapon();   // (out in the world the dead keep hold of their guns)
    this.game.onDeath?.(this, cause);
  }

  // ---- Euphoria-style hit reaction: stagger around on loose legs, hunched over the wound ----
  addStumble(dir, dmg, region) {
    if (!this.alive || this.state !== 'active' || this.airborne || this.mantle || this.rappel) return;
    const regionK = region === 'lleg' || region === 'rleg' ? 1.25 : region === 'larm' || region === 'rarm' ? 0.55 : region === 'head' ? 1.2 : 1;
    let str = clamp(dmg / 30, 0.25, 1.6) * regionK * (this.isPlayer ? 0.3 : 1);
    const s = this.stumble || (this.stumble = { t: 0, str: 0, vel: new THREE.Vector3(), nextT: 0, hunch: 0, side: 0, hits: 0, buck: 0, phase: Math.random() * 9, collapse: -1 });
    s.hits++;
    s.t = Math.min(this.isPlayer ? 0.8 : 4.5, s.t + (this.isPlayer ? 0.35 : 1.0 + 0.9 * str));
    s.str = Math.min(this.isPlayer ? 0.5 : 2.4, s.str * 0.7 + str);
    // shoved away from the shot first
    s.vel.x += dir.x * (0.7 + 0.8 * str); s.vel.z += dir.z * 0.4 * str;
    s.nextT = rand(0.3, 0.55);
    s.hunch = Math.min(1, s.hunch + (region === 'torso' || region === 'neck' ? 0.6 : 0.35) * str);
    s.side = region === 'larm' || region === 'lleg' ? 1 : region === 'rarm' || region === 'rleg' ? -1 : (Math.random() - 0.5) * 0.6;
    // sometimes the legs just go: more likely with leg wounds and the more hits pile up
    if (!this.isPlayer && !this.physical && s.collapse < 0) {
      const legs = (this.legOut[0] || this.legOut[1]) ? 0.5 : 0;
      if (Math.random() < 0.05 * str * s.hits + legs) s.collapse = rand(0.5, Math.max(0.6, s.t - 0.3));
    }
  }
  updateStumble(dt, vel) {
    const s = this.stumble;
    s.t -= dt; s.phase += dt;
    if (s.t <= 0 || this.airborne || this.mantle) { this.stumble = null; if (s.dying) this.fall(this.fallDir, 'dead'); return; }
    const fade = Math.min(1, s.t / 0.8);                     // eases out as they regain their feet
    // lurch: every few tenths of a second the balance goes a new way, back and forth
    s.nextT -= dt;
    if (s.nextT <= 0) {
      s.nextT = rand(0.28, 0.6);
      // usually over-correct back the other way, and off to one side
      const sp = Math.hypot(s.vel.x, s.vel.z), ux = sp > 1e-3 ? s.vel.x / sp : 1, uz = sp > 1e-3 ? s.vel.z / sp : 0;
      const back = Math.random() < 0.55 ? -1 : 1, side = rand(-0.6, 0.6), mag = rand(0.35, 1.1) * Math.min(1.3, s.str) * fade;
      s.vel.x = s.vel.x * 0.35 + (back * ux - side * uz) * mag;
      s.vel.z = s.vel.z * 0.35 + (back * uz + side * ux) * mag;
    }
    s.vel.multiplyScalar(Math.exp(-dt * 1.2));
    // knees buckle in dips
    s.buck = Math.max(0, Math.sin(s.phase * 5.3) * 0.5 + Math.sin(s.phase * 2.1 + 1) * 0.5) * 0.11 * Math.min(1, s.str) * fade;
    s.hunch = Math.max(0, s.hunch - dt * 0.18);
    // enemies lose their footing control to it; the player keeps most of theirs
    const own = this.isPlayer ? 1 : clamp(1 - s.str * 0.7, 0, 1) * (1 - fade * 0.5);
    vel.multiplyScalar(own).add(s.vel);
    if (s.collapse >= 0 && (s.collapse -= dt) < 0) { const d = _v3.set(s.vel.x, 0, s.vel.z); this.stumble = null; this.fall(d.lengthSq() > 1e-4 ? d : this.fallDir, 'hit'); }
  }

  fall(dir, why) {
    this.cutChute(); this.gu = null;
    this.stumble = null;
    if (!this.standing) return;
    if (this.isPlayer && this.alive) return;   // the player is never knocked down: they stay on their feet until they die
    this.vy = 0; this.jetOn = false; this.airborne = false; this.mantle = null; this.wallSliding = false; this.dropRope();
    this.fallDir.set(dir.x, 0, dir.z);
    if (this.fallDir.lengthSq() < 1e-4) this.fallDir.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.fallDir.normalize();
    this.state = this.alive ? 'falling' : 'dead';
    this.stateTime = 0;
    this.downTime = 0;
    this.getupDelay = this.isPlayer ? 6 : rand(2.5, 5.5);   // the player mashes W to get up sooner
    this.getupMash = 0;
    if (this.hasGun && !this.isPlayer && Math.random() < 0.35) this.dropWeapon();
    this.game.onFall?.(this, why);
  }

  // ---------------- active: locomotion, gait, aiming, balance ----------------
  // NPCs stand and walk on physics (balance.js) whenever their feet are on the ground; jumps, mantles,
  // ropes and drops hand over to the kinematic controller below
  // NPCs walk animated, and go over to physics the moment anything disturbs them (a hit, a shove,
  // a blast, a knock from a vehicle or another body), until the legs have steadied them again
  // (rattle: how much it knocks their control of their own body: see control, balance.js)
  disturb(t = 1.2, rattle = 0.15) {
    if (this.isPlayer || !this.physCapable || !this.alive) return;
    this.physical = true; this.physT = Math.max(this.physT || 0, t); this.calmT = 0;
    this.control = Math.max(0, this.control - rattle);
  }
  usePhysical() {
    return this.physical && this.state === 'active' && !this.airborne && !this.mantle && !this.rappel && !this.jetpack && !this.rappelWant && !(this.kickTime >= 0) && !(this.landT > 0.04);   // (a landing is absorbed first)
  }
  updateActive(dt) {
    this.physActive = false;
    if (this.usePhysical()) {
      if (!this.bal) this.bal = new Balance(this);
      if (!this.wasPhys) { this.bal.swing = null; this.bal.noSupportT = 0; this.bal.dropOff = false; }
      const spd = this.speed * (0.6 + 0.4 * this.bloodFactor()) ;
      if (this.dropT > 0) this.dropT -= dt;
      if (this.landT > 0) this.landT -= dt;
      this.bal.update(dt, spd);
      this.wasPhys = !this.airborne;
      if (!this.airborne) {
        this.physActive = true;
        // steady again (both feet down, no step under way, going at the pace it wants, the shock
        // worn off) for a moment: hand back to the animation, which eases in (see animBlend)
        if (this.physCapable && !this.isPlayer) {
          const B = this.bal;
          this.physT = Math.max(0, (this.physT || 0) - dt);
          // (walking, a foot is always in the air: then it's a steady stride at the pace it wants)
          const walking = B.vds > 0.25, err = Math.hypot(B.comV.x - B.vd.x, B.comV.z - B.vd.z);
          const calm = this.physT <= 0 && this.control > 0.85 && !this.stumble && this.hitStun <= 0 && this.frame().up.y > 0.93 && (walking
            ? (B.urgency || 0) < 0.3 && err < 0.45
            : !B.swing && B.planted[0] && B.planted[1] && (B.urgency || 0) < 0.04 && err < 0.35);
          this.calmT = calm ? (this.calmT || 0) + dt : 0;
          if (this.calmT > (walking ? 0.6 : 0.35)) {
            this.physical = false; this.physActive = false; this.wasPhys = false; this.animBlend = 0.15; this.calmT = 0;
            this.rootVel.set(B.comV.x, 0, B.comV.z); this.root.x = B.com.x; this.root.z = B.com.z; this.rootPrev.copy(this.root);
            for (const q of this.particles) { if (q.w === 0 && q.mass > 0 && !q.detached) q.w = 1 / q.mass; q.friction = 1; }
            this.stumble = null; this.staggerTime = 0;
            return this.updateActive(dt);
          }
        }
        // pushing into a waist-high block: vault it
        if (this.landT <= 0 && !this.isPlayer) {   // (the player vaults only on Space: see jump())
          const ledge = this.findLedge(this.rootY + 0.35, this.rootY + 1.25, 0.75);
          if (ledge) { this.physActive = false; this.wasPhys = false; this.startMantle(ledge); }
        }
        return;
      }
    }
    this.wasPhys = false;
    if (this.animBlend < 1) this.animBlend = Math.min(1, this.animBlend + dt / 0.5);
    const env = this.game.env, sc = this.sc;
    const legPenalty = (this.legOut[0] || this.legOut[1]) ? 0.3 : 1 - 0.5 * (1 - clamp(Math.min(this.health.lleg, this.health.rleg) / (70 * this.style.hp), 0, 1));
    const spd = this.speed * legPenalty * (0.6 + 0.4 * this.bloodFactor());
    if (this.dropT > 0) this.dropT -= dt;
    if (this.airLock > 0) this.airLock -= dt;
    // turn toward wanted heading
    let dh = this.wantHeading - this.heading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.heading += dh * Math.min(1, dt * 10);
    this.ropeTick(dt);
    if (this.mantle) { this.updateMantle(dt); return; }

    // horizontal: full control on the ground, less in the air (none right after a wall jump)
    _v.copy(this.moveIntent).multiplyScalar(spd);
    if (this.stumble) this.updateStumble(dt, _v);
    // water: it drags at you the deeper you wade; out of your depth you swim, head above it
    const wat = env.waterAt?.(this.root.x, this.root.z), SW = 1.3 * sc;
    this.swim = !!wat && wat.depth > SW;
    this.wade = wat && !this.swim ? clamp(wat.y - this.rootY, 0, SW) : 0;
    const floatY = this.swim ? wat.y - SW : -Infinity;
    if (wat) { const slow = this.swim ? 0.5 : 1 - 0.4 * clamp(this.wade / 1.1, 0, 1); _v.x *= slow; _v.z *= slow; }
    if (this.chute && this.airborne) {   // (the canopy carries you forward the way it faces)
      const C = this.chute, In = this.chuteIn || { f: 0 }, sp = (9 + Math.max(0, In.f) * 3 - C.flare * 5) * Math.min(1, C.t / 0.8);
      _v.set(-Math.sin(C.dir) * sp, 0, -Math.cos(C.dir) * sp);
    }
    const ctl = !this.airborne ? 9 : this.chute ? 1.6 : this.airLock > 0 ? 0.5 : this.jetOn ? 7 : 4;
    this.rootVel.lerp(_v, Math.min(1, dt * ctl));
    const prevX = this.root.x;
    if (!this.rappel) this.root.addScaledVector(this.rootVel, dt);
    if (!this.game.env.arena) this.root.z += (this.laneZ - this.root.z) * Math.min(1, dt * 2.5);
    const bx = this.root.x;
    env.collideCircle(this.root, 0.28 * sc, this.rootY, this.rootY + 1.7 * sc, this.dropT > 0);
    this.wallSide = Math.abs(this.root.x - bx) > 1e-5 ? Math.sign(bx - this.root.x) : 0;
    if (this.wallSide && Math.sign(this.rootVel.x) === this.wallSide) this.rootVel.x = 0;

    // what's underfoot
    if (!this.airborne) {
      const g = Math.max(floatY, (env.walkAt || env.groundAt).call(env, this.root.x, this.root.z, this.rootY + 0.45, this.dropT > 0)), ramp = !!env.onRamp;
      if (g < this.rootY - (env.stairAt(this.root.x, this.rootY, this.root.z) ? 0.36 : 0.12)) {
        // walked off an edge: on the rope you swing down under the lip, otherwise you fall
        if (this.rappelWant && !this.legOut[0] && !this.legOut[1]) this.startRappel(prevX);
        else { this.airborne = true; this.vy = 0; this.airJumps = 1; this.peakY = this.rootY; this.leftAt = { x: prevX, y: this.rootY, t: 0.8 }; }
      } else this.rootY += (g - this.rootY) * Math.min(1, dt * (ramp ? 40 : 14));   // (up a flight of stairs: kept right on its slope)
      // riding an escalator
      if (!this.airborne) { const cv = env.conveyorAt(this.root.x, this.root.z, this.rootY); if (cv) this.root.x += cv * dt; }
      // pushing into a waist-high block: vault it
      if (!this.airborne && this.state === 'active' && this.landT <= 0 && !this.isPlayer) {
        const ledge = this.findLedge(this.rootY + 0.35, this.rootY + 1.25, 0.75);
        if (ledge) this.startMantle(ledge);
      }
    }
    if (this.jetOn && (!this.jetpack || this.legOut[0] || this.legOut[1] || !this.alive)) this.jetOn = false;
    if (this.jetOn) {
      // jetpack lit: it holds you up; W climbs, S sinks, A/D fly you along (ordinary air control)
      this.dropRope();
      if (!this.airborne) { this.airborne = true; this.vy = Math.max(this.vy, 2.6); this.landT = 0; this.airJumps = 1; this.jetLift = 0.4; }
      if (this.jetLift > 0) this.jetLift -= dt;   // lighting it on the ground lifts you clear first
      const want = this.jetUp || this.jetLift > 0 ? 4.2 : this.jetDown ? -3.2 : 0;
      this.vy += clamp(want - this.vy, -30 * dt, 30 * dt) + 9.81 * dt;   // (gravity is applied below as usual)
      this.peakY = this.rootY;
      for (const pt of this.particles) if (!pt.detached) pt.addVel(0, 9.81 * dt * 0.7, 0);
      this.jetFx(dt);
    }
    if (this.chute && (!this.airborne || this.state !== 'active' || !this.alive || this.rappel || this.mantle)) this.cutChute();
    if (this.rappel) this.updateRappel(dt);
    else if (this.airborne) {
      const prevY = this.rootY;
      this.vy -= (this.fastFall && !this.jetOn ? 26 : 9.81) * dt;
      if (this.chute) {
        // under the canopy: the drag pulls the fall back to a few metres a second as it fills, and
        // once it's open a landing is a soft one
        const C = this.chute; C.t += dt;
        const k = Math.min(1, C.t / 0.8);
        // a ram-air wing: it flies forward all the time; A/D turn it (banking), W dives it faster,
        // S flares it, slowing the glide and the sink
        const In = this.chuteIn || { f: 0, t: 0 };
        C.dir -= In.t * 0.95 * dt * k;
        C.bank += (In.t * 0.38 - C.bank) * Math.min(1, dt * 3);
        C.flare += ((In.f < 0 ? 1 : 0) - C.flare) * Math.min(1, dt * 2.5);
        C.tilt = (C.tilt || 0) + ((In.f > 0 ? -0.22 : 0) + C.flare * 0.26 - (C.tilt || 0)) * Math.min(1, dt * 2.2);   // (W pitches it down into a dive, S rocks it back)
        const sink = -(4.2 + Math.max(0, In.f) * 1.6 - C.flare * 2.1 + Math.abs(In.t) * 0.8);
        this.vy += 9.81 * dt * k; this.vy += (sink - this.vy) * Math.min(1, dt * 2.5 * k);
        if (k >= 1 && this.vy > -5) this.peakY = this.rootY;
        this.updateChute(dt);
      }
      // sliding down a wall you're pressing into: friction caps the fall speed
      const into = this.wallSide && Math.sign(this.moveIntent.x) === this.wallSide;
      this.wallSliding = into && this.vy < -1.4;
      if (this.wallSliding) {
        this.vy = Math.max(this.vy, -2.2);
        this.peakY = Math.min(this.peakY, this.rootY + 0.5);
        if (Math.random() < dt * 14) this.game.fx?.smokeAt(_v.set(this.root.x + this.wallSide * 0.3, this.rootY + 0.9, this.root.z), _v2.set(0, 0.4, 0), 0.6, 0.12, 0.55);
      }
      if (this.rootY > env.height - 2.0 && this.vy > 0) this.vy = 0;
      this.rootY += this.vy * dt;
      // head into the underside of a catwalk or block: stop there
      if (this.vy > 0) {
        const tall = 1.75 * sc, ceil = env.ceilingAt(this.root.x, this.root.z, prevY + tall - 0.05, 0.18);
        if (this.rootY + tall > ceil) {
          this.rootY = ceil - tall; this.vy = 0; this.jetLift = 0;
          this.game.audio.play('thud', 0.35, this.root);
        }
      }
      this.peakY = Math.max(this.peakY ?? this.rootY, this.rootY);
      // catch a ledge on the way: mantle up onto it
      if (this.vy < 3) {
        const ledge = this.findLedge(this.rootY + 0.45, this.rootY + 1.65, 0.5, this.wallSide);
        if (ledge) { this.startMantle(ledge); return; }
      }
      // grab F just after leaving a ledge: throw the rope over it and swing in under the edge
      if (this.leftAt && (this.leftAt.t -= dt) <= 0) this.leftAt = null;
      if (this.rappelWant && this.leftAt && this.vy < 0 && this.rootY < this.leftAt.y - 0.1 && this.catchRope()) return;
      // land on whatever we were above
      let g = env.groundAt(this.root.x, this.root.z, prevY + 0.06, this.dropT > 0);
      // (into deep water: it breaks the fall, however far)
      if (floatY > g) { g = floatY; if (this.rootY <= g) { this.peakY = g; if (this.vy < -3) this.game.audio.play('footwalk', 1.4, this.root, 'swim'); } }
      if (this.vy < 0 && this.rootY <= g) this.land(g);
    }
    if (this.landT > 0) this.landT -= dt;
    const wantCrouch = (this.crouchWant && !this.airborne ? 0.55 : 0) + (this.landT > 0 ? 0.35 : 0) + (this.rappel ? 0.2 : 0);
    this.crouchAmt += (Math.min(0.6, wantCrouch) - this.crouchAmt) * Math.min(1, dt * 12);
    // prone (the player, Z): down onto the belly over most of a second, and back up the same
    { const want = this.proneWant && !this.airborne && !this.rappel ? 1 : 0, P0 = this.proneAmt || 0, step = dt / 0.7;
      this.proneAmt = P0 + Math.max(-step, Math.min(step, want - P0)); }
    this.computeStandingTargets(dt, this.crouchAmt * (1 - (this.proneAmt || 0)), 1);
    if (this.rappel) this.rappelPose();
  }

  // Touchdown. Hard landings hurt, judged by how far you actually fell (from the top of the jump),
  // not how fast: slamming down with S isn't punished. Past ~7.3 m the legs take damage; much
  // further and they give way, or break.
  land(g) {
    const impact = -this.vy;
    const drop = Math.max(0, (this.peakY ?? g) - g);
    const fallSpeed = Math.sqrt(2 * 9.81 * drop);   // what that drop would hit at under plain gravity
    this.rootY = g; this.airborne = false; this.airJumps = 1; this.wallSliding = false; this.leftAt = null;
    if (this.chute) { this.cutChute(); this.game.audio.play('gear', 0.7, this.root); }
    if (this.jetOn) { this.jetOn = false; this.game.audio.play('switch', 0.4, this.root); }   // touching down cuts the engine
    this.landT = 0.18 + Math.min(0.25, impact * 0.03);
    this.game.audio.play('thud', Math.min(1, 0.25 + impact * 0.05), this.root);
    const excess = fallSpeed - 12;
    this.peakY = g;
    if (excess > 0 && !this.jetpack && this.isPlayer) {
      this.hurt(excess * 60 + (excess > 4 ? excess * 30 : 0), 'fall');
      this.game.onFallDamage?.(this, excess);
      if (excess > 2.2) this.fall(_v.set(Math.sin(this.heading), 0, 0), 'fall');
    } else if (excess > 0 && !this.jetpack) {
      for (const r of ['lleg', 'rleg']) this.health[r] -= excess * 24 * rand(0.8, 1.2);
      this.shock += excess * 14;
      this.game.onFallDamage?.(this, excess);
      if (excess > 2.2) {
        if (Math.random() < 0.5 + excess * 0.1) this.legOut[Math.random() < 0.5 ? 0 : 1] = true;
        if (excess > 4) this.health.torso -= excess * 8;
        this.fall(_v.set(Math.sin(this.heading), 0, 0), 'fall');
      }
      if (this.health.lleg <= 0) this.legOut[0] = true;
      if (this.health.rleg <= 0) this.legOut[1] = true;
    }
  }

  // Space: jump. In the air: off a wall you're touching, or a second (double) jump.
  // Crouching on a catwalk: drop through it. On a rope: kick away from it.
  jump() {
    if (this.state !== 'active' || this.mantle || this.legOut[0] || this.legOut[1]) return false;
    const push = (vy) => { for (const pt of this.particles) if (!pt.detached) { const v = pt.vel(_v3).y; pt.addVel(this.rootVel.x * 0.15, Math.max(0, vy - v), 0); } };
    if (this.rappel) {
      // on the rope: let go and jump, keeping the swing (plus a push the way you're steering)
      const r = this.rappel;
      this.dropRope();
      this.vy = Math.max(r.vy, 0) + 3.4; this.rootVel.x = r.vx + this.moveIntent.x * 2; this.airLock = 0.15; push(3);
      return true;
    }
    if (!this.airborne) {
      if (this.landT > 0.12) return false;
      const env = this.game.env;
      if (this.crouchWant) {
        const g = env.groundAt(this.root.x, this.root.z, this.rootY + 0.1);
        const solid = env.groundAt(this.root.x, this.root.z, this.rootY + 0.1, true);
        if (g > solid + 0.05) { this.dropT = 0.4; this.airborne = true; this.vy = -0.5; this.airJumps = 1; this.peakY = this.rootY; return true; }
      }
      // a block in reach the way you're going: haul up onto it instead of jumping (on the ground, that's
      // the only way to mantle: walking into a ledge doesn't climb it by itself)
      if (!this.crouchWant) {
        const ledge = this.findLedge(this.rootY + 0.35, this.rootY + 1.25, 0.75);
        if (ledge) { this.physActive = false; this.wasPhys = false; this.startMantle(ledge); return true; }
      }
      this.airborne = true; this.vy = 4.6; this.landT = 0; this.airJumps = 1; this.peakY = this.rootY;
      this.leftAt = { x: this.root.x, y: this.rootY, t: 1.6 };
      // push off: give the whole body the take-off velocity so it really leaves the ground
      for (const pt of this.particles) if (!pt.detached) pt.addVel(this.rootVel.x * 0.2, 3.4, this.rootVel.z * 0.2);
      return true;
    }
    // in the air, high up: Space opens a parachute (and again cuts it away)
    if (this.isPlayer && !this.jetpack) {
      if (this.chute) { this.cutChute(true); return true; }
      if (this.chuteHeight() > 6) { this.openChute(); return true; }
    }
    return false;   // (one jump, from the ground: no second jump in the air, none off walls)
  }
  // how far it is to the ground straight down
  chuteHeight() { return this.rootY - this.game.env.groundAt(this.root.x, this.root.z, this.rootY + 0.1); }
  openChute() {
    const lk = this.game.look, dir = this.isPlayer && lk ? lk.yaw : Math.atan2(-this.rootVel.x, -this.rootVel.z);
    this.chute = { t: 0, dir, bank: 0, flare: 0, mesh: this.chuteMesh || (this.chuteMesh = makeChute()) };
    this.game.scene.add(this.chute.mesh); this.chute.mesh.scale.setScalar(0.05);
    this.game.audio.play('swing', 1, this.root); this.game.audio.play('gear', 0.8, this.root);
  }
  cutChute(cut = false) {
    if (!this.chute) return;
    this.game.scene.remove(this.chute.mesh); this.chute = null;
    if (cut) { this.peakY = this.rootY; this.game.audio.play('switch', 0.5, this.root); }
  }
  // the canopy over you, its lines down to your shoulders; it opens out over most of a second and
  // leans the way you're going
  updateChute(dt) {
    const C = this.chute, m = C.mesh, k = Math.min(1, C.t / 0.8), e = 1 - (1 - k) ** 3;
    m.scale.set(0.12 + 0.88 * e, 0.4 + 0.6 * e, 0.3 + 0.7 * e);
    const sc = this.sc, fx = -Math.sin(C.dir), fz = -Math.cos(C.dir);
    // (it flies a little ahead of you, and leans into a turn; flaring rocks it back)
    m.position.set(this.root.x + fx * 0.9, this.rootY + 1.5 * sc + 4.6 * e, this.root.z + fz * 0.9);
    m.rotation.set(-0.08 + (C.tilt || 0), C.dir, -C.bank, 'YXZ');   // (it banks into the turn)
    m.updateMatrixWorld(true);
    const L = m.userData.lines, pos = L.geometry.attributes.position, rim = m.userData.rim, inv = _m.copy(m.matrixWorld).invert();
    const ls = this.particles[P.LSH].p, rs = this.particles[P.RSH].p;
    for (let i = 0; i < rim.length; i++) {
      const sh = rim[i].x < 0 ? ls : rs, a = _v.copy(sh).applyMatrix4(inv);
      pos.setXYZ(i * 2, rim[i].x, rim[i].y, rim[i].z); pos.setXYZ(i * 2 + 1, a.x, a.y + 0.25, a.z);
    }
    pos.needsUpdate = true;
  }

  // ---------------- mantling: hands on the edge, haul up and over ----------------
  // a ledge ahead, the way you're moving: {ex, ez: the edge point, top, dx, dz: the way over it}. Side
  // on, only along x; in the round, any direction, onto any box top in reach with room to stand on it
  findLedge(yLo, yHi, reach, side = 0) {
    const env = this.game.env;
    if (!env.arena) {
      const dir = Math.sign(this.moveIntent.x) || side;
      if (!dir) return null;
      const l = env.ledgeAt(this.root.x, this.root.z, dir, yLo, yHi, reach);
      return l && { ex: l.x, ez: this.root.z, top: l.top, dx: dir, dz: 0 };
    }
    const mx = this.moveIntent.x, mz = this.moveIntent.z, ml = Math.hypot(mx, mz);
    if (ml < 0.3) return null;
    if (env.stairAt?.(this.root.x, this.rootY, this.root.z)) return null;   // (on a flight of stairs: nothing to vault, just climb)
    const dx = mx / ml, dz = mz / ml, x = this.root.x, z = this.root.z;
    let best = null;
    for (const b of env.near(x, z, reach + 0.5)) {
      if (b.stair) continue;
      if (b.max.y < yLo || b.max.y > yHi) continue;
      // where the line ahead enters the box's footprint (slabs), and which face it crosses
      let t0 = -Infinity, t1 = Infinity, nx = 0, nz = 0;
      for (const [o, d, lo, hi, ax] of [[x, dx, b.min.x, b.max.x, 0], [z, dz, b.min.z, b.max.z, 1]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t0 = Infinity; break; } continue; }
        let a = (lo - o) / d, c = (hi - o) / d; if (a > c) [a, c] = [c, a];
        if (a > t0) { t0 = a; nx = ax === 0 ? -Math.sign(d) : 0; nz = ax === 1 ? -Math.sign(d) : 0; }
        t1 = Math.min(t1, c);
      }
      // a window's sill: over it and through, if there's no glass in the way, down the far side
      if (b.sill) {
        if (!(t0 <= t1) || t0 < -0.15 || t0 > reach || -(nx * dx + nz * dz) < 0.6) continue;
        const mx = x + dx * (t0 + t1) / 2, mz = z + dz * (t0 + t1) / 2;
        if (env.near(mx, mz, 0.2).some(o => o !== b && mx > o.min.x - 0.05 && mx < o.max.x + 0.05 && mz > o.min.z - 0.05 && mz < o.max.z + 0.05 && o.min.y < b.max.y + 0.9 && o.max.y > b.max.y + 0.02)) continue;
        const over = t1 - t0 + 0.55, lx = x + dx * (t0 + over), lz = z + dz * (t0 + over);
        if (!best || t0 < best.t) best = { t: t0, ex: x + dx * t0, ez: z + dz * t0, top: b.max.y, dx, dz, over, vault: true, land: env.groundAt(lx, lz, b.max.y + 0.3) };
        continue;
      }
      if (!(t0 <= t1) || t0 < -0.15 || t0 > reach || t1 - t0 < 0.25) continue;
      if (-(nx * dx + nz * dz) < 0.45) continue;   // (too glancing a line: you'd slide along it)
      // room to stand up there?
      const sx = x + dx * Math.min(t1 - 0.05, t0 + 0.4), sz = z + dz * Math.min(t1 - 0.05, t0 + 0.4);
      if (env.near(sx, sz, 0.3).some(o => o !== b && !o.oneWay && sx > o.min.x - 0.2 && sx < o.max.x + 0.2 && sz > o.min.z - 0.2 && sz < o.max.z + 0.2 && o.min.y < b.max.y + 1.6 && o.max.y > b.max.y + 0.05)) continue;
      if (!best || t0 < best.t) best = { t: t0, ex: x + dx * t0, ez: z + dz * t0, top: b.max.y, dx, dz, over: Math.min(t1 - 0.05, t0 + 0.4) - t0 };
    }
    return best;
  }
  startMantle(ledge) {
    this.mantle = { t: 0, T: ledge.vault ? 0.75 : 0.55 + Math.max(0, ledge.top - this.rootY - 0.8) * 0.25, x0: this.root.x, z0: this.root.z, y0: this.rootY, ex: ledge.ex, ez: ledge.ez, top: ledge.top, dx: ledge.dx, dz: ledge.dz, over: ledge.over ?? 0.4, vault: ledge.vault, land: ledge.land };
    this.airborne = false; this.vy = 0; this.rootVel.set(0, 0, 0); this.wallSliding = false;
    this.endRappel();   // a planted rope stays in hand while F is held
    this.game.audio.play('thud', 0.2, this.root);
  }
  updateMantle(dt) {
    const m = this.mantle, p = this.particles, sc = this.sc;
    m.t += dt;
    const u = clamp(m.t / m.T, 0, 1);
    const ease = (x) => x * x * (3 - 2 * x);
    let rise, over;
    if (m.vault) {
      // a vault: up onto the sill, ducked low, and on through without stopping, down the far side
      rise = clamp(u / 0.4, 0, 1); over = clamp((u - 0.12) / 0.88, 0, 1);
      const fall = clamp((u - 0.55) / 0.45, 0, 1), peak = m.top + 0.05;
      const drop = m.land < peak - 1.4;   // (out of an upstairs window: over the sill, then it's a fall)
      this.rootY = u < 0.55 ? m.y0 + (peak - m.y0) * ease(rise) : drop ? peak : peak + (m.land - peak) * (fall * fall);
      this.root.x = m.x0 + (m.ex + m.dx * m.over - m.x0) * ease(over);
      this.root.z = m.z0 + (m.ez + m.dz * m.over - m.z0) * ease(over);
      this.computeStandingTargets(dt, 0.75, 1.2);
      if (drop && u > 0.7) { this.mantle = null; this.airborne = true; this.vy = 0; this.rootVel.set(m.dx * 2.2, 0, m.dz * 2.2); this.peakY = this.rootY; this.airJumps = 1; return; }
    } else {
      rise = clamp(u / 0.65, 0, 1); over = clamp((u - 0.45) / 0.55, 0, 1);
      this.rootY = m.y0 + (m.top - m.y0) * ease(rise);
      this.root.x = m.x0 + (m.ex + m.dx * m.over - m.x0) * ease(over);
      if (this.game.env.arena) this.root.z = m.z0 + (m.ez + m.dz * m.over - m.z0) * ease(over);
      this.computeStandingTargets(dt, 0.55 * (1 - over * 0.8), 1.2);
    }
    // hands planted on the edge while hauling up
    if (u < (m.vault ? 0.5 : 0.8)) {
      for (const [hi, ei, sg] of [[P.LHA, P.LEL, 1], [P.RHA, P.REL, -1]]) {
        if (p[hi].detached) continue;
        p[hi].t.set(m.ex + m.dx * 0.08 - m.dz * sg * 0.14, m.top + 0.06, m.ez + m.dz * 0.08 + (m.dz ? m.dx * sg * 0.14 : this.root.z - m.ez + sg * 0.14));
        p[ei].t.copy(p[hi].t).lerp(p[sg > 0 ? P.LSH : P.RSH].p, 0.5).addScaledVector(UP, -0.1 * sc);
        p[hi].k = 0.45; p[ei].k = 0.15;
      }
    }
    // help the body up: a lift on the torso during the haul
    if (rise < 1) for (const i of [P.PELV, P.NECK, P.LHIP, P.RHIP]) p[i].addVel(m.dx * 0.4 * dt * 10, 4 * dt * 10 * (1 - rise), m.dz * 0.4 * dt * 10);
    if (u >= 1) { this.mantle = null; this.rootY = m.vault ? m.land : m.top; this.airJumps = 1; this.landT = 0.08; }
  }

  // ---------------- the rope ----------------
  // Hold F and you plant a rope where you stand (an NPC plants it at once; for the player a quick
  // tap is still a kick). Walk about freely, paying it out. Go off an edge and you hang from it,
  // swinging around the lip like a pendulum: A/D pump the swing, W climbs, S lets it run, and on
  // its own it pays out slowly. Let go of F and you drop; Space jumps off with your swing.
  ropeTick(dt) {
    const held = this.rappelWant && this.state === 'active' && !this.legOut[0] && !this.legOut[1] && !this.jetOn && !this.mantle;
    if (!held) { this.ropeHeld = 0; if (!this.mantle && (this.ropeAnchor || this.rappel)) this.dropRope(); return; }
    this.ropeHeld = (this.ropeHeld || 0) + dt;
    if (this.isPlayer && !this.ropeAnchor && !this.airborne && this.ropeHeld > 0.18) this.plantRope(this.root.x, this.rootY);
  }
  plantRope(x, y) {
    this.ropeAnchor = new THREE.Vector3(x, y + 0.04, this.root.z);
    const h = this.particles[P.LHA].p, N = 26;
    this.ropeChain = [];
    for (let i = 0; i < N; i++) { const q = new Particle(0, 0, 0, 1, 0.02); q.p.copy(this.ropeAnchor).lerp(h, i / (N - 1)); q.o.copy(q.p); q.friction = 0.6; this.ropeChain.push(q); }
    this.showRope();
  }
  // walked off an edge with the rope planted: hang from the lip
  startRappel(prevX) {
    const env = this.game.env;
    const dir = Math.sign(this.root.x - prevX) || Math.sign(Math.sin(this.heading)) || 1;
    let edge = this.root.x;
    for (let k = 0; k < 12; k++) { const x = this.root.x - dir * k * 0.05; if (env.groundAt(x, this.root.z, this.rootY + 0.05, false, 0) >= this.rootY - 0.05) { edge = x; break; } }
    if (!this.ropeAnchor) this.plantRope(edge - dir * 0.1, this.rootY);
    const hy = this.rootY + 1.72 * this.sc;
    this.rappel = { px: edge, py: this.rootY, dir, L: 1.2, hx: this.root.x, hy, vx: this.rootVel.x, vy: 0 };
    this.airborne = true; this.vy = 0; this.peakY = this.rootY; this.airJumps = 1;
  }
  // mid-air just after leaving a ledge: throw the rope over it and swing in under the edge
  catchRope() {
    const env = this.game.env, a = this.leftAt;
    if (this.legOut[0] || this.legOut[1] || this.state !== 'active') return false;
    if (env.groundAt(this.root.x, this.root.z, this.rootY) > this.rootY - 1.2) return false; // nearly down anyway
    const dir = Math.sign(this.root.x - a.x) || Math.sign(Math.sin(this.heading)) || 1;
    let edge = null;
    for (let k = 0; k < 44; k++) {
      const x = this.root.x - dir * k * 0.05;
      if (env.groundAt(x, this.root.z, a.y + 0.05, false, 0) >= a.y - 0.05) { edge = x; break; }
    }
    if (edge === null) return false;
    this.plantRope(edge - dir * 0.1, a.y);
    const hx = this.root.x, hy = this.rootY + 1.72 * this.sc;
    this.rappel = { px: edge, py: a.y, dir, L: Math.max(0.6, Math.hypot(hx - edge, hy - a.y)), hx, hy, vx: this.rootVel.x, vy: this.vy };
    this.peakY = this.rootY; this.airJumps = 1; this.leftAt = null;
    return true;
  }
  showRope() {
    if (!this.rope) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3));
      this.rope = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xd8c08a }));
      this.rope.frustumCulled = false; this.game.scene.add(this.rope);
    }
    this.rope.visible = true;
    this.game.audio.play('swing', 0.5, this.root);
  }
  updateRappel(dt) {
    const r = this.rappel, env = this.game.env, sc = this.sc;
    // pay out: on its own just until you hang below the lip, then it holds; S lets it run, W hauls you up
    const taut = Math.hypot(r.hx - r.px, r.hy - r.py) > r.L - 0.05;
    const pay = this.climbWant ? -1.4 : this.crouchWant || !this.isPlayer ? 3.5 : r.L < 1.7 ? 1.2 : 0;
    if (pay < 0 || taut) r.L = Math.max(0.25, r.L + pay * dt);
    if (this.climbWant && r.L <= 0.3) { // up at the lip: climb over it
      const top = r.py, ex = r.px, d = r.dir;
      this.endRappel(); this.startMantle({ ex, ez: this.root.z, top, dx: -d, dz: 0 }); return;
    }
    // the hand is a pendulum bob on the rope; A/D pump it
    const n = 4, h = dt / n;
    for (let i = 0; i < n; i++) {
      r.vy -= 9.81 * h;
      r.vx += this.moveIntent.x * 7 * h;
      r.vx *= 1 - 0.12 * h; r.vy *= 1 - 0.12 * h;
      r.hx += r.vx * h; r.hy += r.vy * h;
      const dx = r.hx - r.px, dy = r.hy - r.py, d = Math.hypot(dx, dy);
      if (d > r.L) {
        const nx = dx / d, ny = dy / d;
        r.hx = r.px + nx * r.L; r.hy = r.py + ny * r.L;
        const vr = r.vx * nx + r.vy * ny;
        if (vr > 0) { r.vx -= nx * vr; r.vy -= ny * vr; }
      }
    }
    this.root.x = r.hx; this.rootY = r.hy - 1.72 * sc;
    // swinging into a wall: bump off it
    const bx = this.root.x;
    env.collideCircle(this.root, 0.28 * sc, this.rootY, this.rootY + 1.7 * sc);
    if (Math.abs(this.root.x - bx) > 1e-5) { r.hx = this.root.x; if (Math.sign(r.vx) === Math.sign(bx - this.root.x)) r.vx *= -0.25; }
    this.rootVel.set(r.vx, 0, 0); this.vy = r.vy;
    this.peakY = this.rootY;
    const g = env.groundAt(this.root.x, this.root.z, this.rootY + 0.3);
    if (this.rootY <= g) { this.endRappel(); this.vy = Math.min(-1, this.vy); this.land(g); }   // feet down: walking again, rope still in hand
  }
  rappelPose() {
    const r = this.rappel, p = this.particles;
    if (!r || p[P.LHA].detached) return;
    // off hand up on the rope; legs left to dangle
    p[P.LHA].t.set(r.hx, r.hy, this.root.z);
    p[P.LEL].t.copy(p[P.LHA].t).lerp(p[P.LSH].p, 0.5).addScaledVector(UP, -0.05);
    p[P.LHA].k = 0.5; p[P.LEL].k = 0.15;
  }
  // stop hanging (feet down, or climbed over): the rope stays planted while F is held
  endRappel() { this.rappel = null; }
  // let go of the rope altogether
  dropRope() {
    const r = this.rappel;
    if (r) { this.rappel = null; this.airborne = true; this.vy = r.vy; this.rootVel.x = r.vx; this.peakY = this.rootY; }
    this.ropeAnchor = null; this.ropeChain = null;
    if (this.rope) this.rope.visible = false;
  }
  // the rope itself: a floppy chain from the anchor to your hand that sags, drapes over the lip
  // and swings about
  updateRopeChain(dt) {
    const c = this.ropeChain; if (!c || !this.ropeAnchor) return;
    const env = this.game.env, N = c.length, z = this.root.z;
    const hand = this.particles[P.LHA].detached ? this.particles[P.RHA].p : this.particles[P.LHA].p;
    const a = this.ropeAnchor, r = this.rappel;
    const total = r ? Math.hypot(a.x - r.px, a.y - r.py) + r.L + 0.1 : a.distanceTo(hand) * 1.06 + 0.25;
    const rest = total / (N - 1);
    const g = -9.81 * dt * dt;
    for (let i = 1; i < N - 1; i++) {
      const q = c[i], vx = (q.p.x - q.o.x) * 0.985, vy = (q.p.y - q.o.y) * 0.985;
      q.o.copy(q.p); q.p.x += vx; q.p.y += vy + g; q.p.z = z;
    }
    c[0].p.copy(a); c[0].o.copy(a);
    c[N - 1].p.set(hand.x, hand.y, z); c[N - 1].o.copy(c[N - 1].p);
    for (let it = 0; it < 14; it++) {
      for (let i = 0; i < N - 1; i++) {
        const q0 = c[i], q1 = c[i + 1];
        const dx = q1.p.x - q0.p.x, dy = q1.p.y - q0.p.y, d = Math.hypot(dx, dy) || 1e-6;
        if (d <= rest) continue;   // a rope goes slack, it never pushes
        const k = (d - rest) / d * 0.5;
        const w0 = i === 0 ? 0 : 1, w1 = i + 1 === N - 1 ? 0 : 1, ws = w0 + w1 || 1;
        q0.p.x += dx * k * 2 * w0 / ws; q0.p.y += dy * k * 2 * w0 / ws;
        q1.p.x -= dx * k * 2 * w1 / ws; q1.p.y -= dy * k * 2 * w1 / ws;
      }
      if (it % 3 === 2) for (let i = 1; i < N - 1; i++) { c[i].noOneWay = false; env.collideParticle(c[i]); }
    }
    const pos = this.rope.geometry.attributes.position;
    for (let i = 0; i < N; i++) pos.setXYZ(i, c[i].p.x, c[i].p.y, z);
    pos.needsUpdate = true;
  }


  computeStandingTargets(dt, crouch, kScale) {
    const p = this.particles, sc = this.sc;
    // gait from measured root motion (includes stagger)
    _v.subVectors(this.root, this.rootPrev).multiplyScalar(1 / Math.max(dt, 1e-4));
    this.rootPrev.copy(this.root);
    this.gaitVel.lerp(_v, Math.min(1, dt * 10));
    const gs = Math.hypot(this.gaitVel.x, this.gaitVel.z);
    const st = this.stumble, sa = st ? Math.min(1, st.str) : 0;
    const stepLen = clamp(0.35 + gs * 0.17, 0.35, 0.95) * (1 - 0.35 * sa);     // stumbling: short, quick steps
    this.phase += dt * gs / stepLen * Math.PI;
    const amp = stepLen / 2 * Math.min(1, gs / 0.5);
    const lift = this.airborne ? 0 : Math.min(0.17, gs * 0.07);
    const mvx = gs > 1e-3 ? this.gaitVel.x / gs : 0, mvz = gs > 1e-3 ? this.gaitVel.z / gs : 0;
    const fwd = _v2.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    const bob = 0.035 * Math.abs(Math.cos(this.phase)) * Math.min(1, gs);
    const lean = Math.min(0.12, gs * 0.03);
    const cr = crouch;

    const pelvY = 1.0 - bob - cr * 0.42 - (this.legOut[0] || this.legOut[1] ? 0.06 : 0) - (st ? st.buck : 0);
    this.L(p[P.PELV].t, 0, pelvY, -cr * 0.08);
    this.L(p[P.LHIP].t, 0.1, pelvY - 0.07, -cr * 0.08);
    this.L(p[P.RHIP].t, -0.1, pelvY - 0.07, -cr * 0.08);
    const neckY = pelvY + 0.47 - cr * 0.05;
    this.L(p[P.NECK].t, 0, neckY, 0.02 + cr * 0.22).addScaledVector(_v.set(mvx, 0, mvz), lean);
    this.L(p[P.LSH].t, 0.19, neckY - 0.04, 0.02 + cr * 0.2).addScaledVector(_v.set(mvx, 0, mvz), lean);
    this.L(p[P.RSH].t, -0.19, neckY - 0.04, 0.02 + cr * 0.2).addScaledVector(_v.set(mvx, 0, mvz), lean);
    if (st) {
      // hunched over the wound, leaning toward that side, swaying
      const h = st.hunch * (this.isPlayer ? 0.4 : 1), sway = Math.sin(st.phase * 3.7) * 0.05 * sa;
      for (const i of [P.NECK, P.LSH, P.RSH]) {
        p[i].t.addScaledVector(fwd, 0.34 * h * sc).addScaledVector(_v.set(fwd.z, 0, -fwd.x), (st.side * 0.08 * h + sway) * sc);
        p[i].t.y -= 0.15 * h * sc;
      }
    }
    // head looks toward aim
    _v3.subVectors(this.aimPoint, p[P.NECK].t); _v3.y = 0; _v3.normalize();
    p[P.HEAD].t.copy(p[P.NECK].t).addScaledVector(UP, 0.23 * sc).addScaledVector(_v3, 0.03 * sc);
    if (st) p[P.HEAD].t.addScaledVector(fwd, 0.1 * st.hunch * sc).y -= 0.07 * st.hunch * sc;   // head drops

    // legs
    for (let side = 0; side < 2; side++) {
      const sg = side === 0 ? 1 : -1;
      const ph = this.phase + side * Math.PI;
      const s = Math.sin(ph), c = Math.cos(ph);
      const ft = p[side === 0 ? P.LFT : P.RFT].t, kn = p[side === 0 ? P.LKN : P.RKN].t, hip = p[side === 0 ? P.LHIP : P.RHIP].t;
      this.L(ft, 0.12 * sg, 0.065, cr * 0.1);
      ft.x += mvx * amp * s * sc; ft.z += mvz * amp * s * sc;
      const l = lift * Math.max(0, c) * (this.legOut[side] ? 0.2 : 1);
      ft.y += l;
      if (this.airborne) { ft.y += 0.22 * sc; ft.addScaledVector(fwd, 0.05 * sg * sc); } // tuck the legs mid-air
      kn.copy(hip).add(ft).multiplyScalar(0.5).addScaledVector(fwd, (0.09 + l * 0.6 + cr * 0.32) * sc);
      kn.y += cr * 0.05;
      if (this.airborne) kn.addScaledVector(fwd, 0.12 * sc).y += 0.1 * sc;
      // a limp: shot leg collapses a little
      if (this.legOut[side]) { kn.y -= 0.12; ft.y = this.rootY + 0.065 * sc; }
    }
    // lying prone: the body laid out flat along the way it faces, the legs trailing, a slow
    // crawl working the knees (blended in as you go down)
    const pa = this.proneAmt || 0;
    if (pa > 0.001) {
      const e = pa * pa * (3 - 2 * pa), cs = Math.sin(this.phase * 0.5), cc = Math.cos(this.phase * 0.5), cg = Math.min(1, gs / 0.4);
      const PR = PRONE;
      for (let i = 0; i < PR.length; i++) {
        const q = PR[i]; if (!q) continue;
        let [lx, ly, lz] = q;
        if (i === P.LKN || i === P.LFT) { lx += 0.12 * cs * cg; lz += 0.12 * cs * cg; ly += 0.05 * Math.max(0, cs) * cg; }
        if (i === P.RKN || i === P.RFT) { lx -= 0.12 * cc * cg; lz += 0.12 * cc * cg; ly += 0.05 * Math.max(0, cc) * cg; }
        const tx = this.L(_v3.set(0, 0, 0), lx, ly, lz);
        p[i].t.lerp(tx, e);
      }
      if (!this.aiming || !this.hasGun) for (const [i, lx, ly, lz] of [[P.LEL, 0.3, 0.1, 0.62], [P.REL, -0.3, 0.1, 0.62], [P.LHA, 0.22, 0.08, 0.92], [P.RHA, -0.22, 0.08, 0.92]]) p[i].t.lerp(this.L(_v3.set(0, 0, 0), lx, ly, lz), e);
    }
    // arms
    this.computeArms(dt, fwd, gs, amp);
    // (prone and aiming: the elbows down on the ground under the gun)
    if (pa > 0.001 && this.aiming && this.hasGun) for (const [i, lx] of [[P.LEL, 0.22], [P.REL, -0.22]]) p[i].t.lerp(this.L(_v3.set(0, 0, 0), lx, 0.1, 0.55), pa * 0.7);

    for (let i = 0; i < 15; i++) p[i].k = K_ACTIVE[i] * kScale;
    if (st) for (let i = 8; i < 15; i++) p[i].k *= 1 - 0.4 * sa;        // legs and hips go loose
    if (st) p[P.NECK].k *= 1 - 0.45 * sa;
    // jarred by a heavy blow: the posture goes slack for a moment, so the shove plays out on the body;
    // the balance checks (see postPhysics) then decide if they stagger it off or go over
    if (this.jarT > 0) { this.jarT -= dt; const j = this.jarA * Math.min(1, this.jarT / 0.15); for (let i = 0; i < 15; i++) p[i].k *= 1 - 0.85 * j; }
    if (this.armTargetsK) for (const [i, k] of this.armTargetsK) p[i].k = k * kScale;
    // feet grip the floor while alive and standing
    p[P.LFT].friction = p[P.RFT].friction = 0.9;
    if (this.kickTime >= 0) this.applyKickPose(dt);
  }

  computeArms(dt, fwd, gs, amp) {
    const p = this.particles, sc = this.sc;
    const left = _v.set(fwd.z, 0, -fwd.x).clone();
    const ks = [];
    const hang = (side) => {
      const sg = side === 0 ? 1 : -1;
      const sh = p[side === 0 ? P.LSH : P.RSH].t, el = p[side === 0 ? P.LEL : P.REL].t, ha = p[side === 0 ? P.LHA : P.RHA].t;
      const swing = -Math.sin(this.phase + side * Math.PI) * amp * 0.7;
      ha.copy(sh).addScaledVector(UP, -0.5 * sc).addScaledVector(fwd, swing * sc + 0.04).addScaledVector(left, 0.05 * sg * sc);
      el.copy(sh).addScaledVector(UP, -0.27 * sc).addScaledVector(fwd, swing * 0.4 * sc - 0.04).addScaledVector(left, 0.04 * sg * sc);
    };
    const windmill = (side) => {
      const sg = side === 0 ? 1 : -1;
      const sh = p[side === 0 ? P.LSH : P.RSH].t, el = p[side === 0 ? P.LEL : P.REL].t, ha = p[side === 0 ? P.LHA : P.RHA].t;
      // arm thrown out for balance, swinging with the lurches
      const ph = (this.stumble ? this.stumble.phase : this.stateTime) * 6 + side * 2;
      ha.copy(sh).addScaledVector(left, 0.36 * sg * sc).addScaledVector(UP, (Math.sin(ph) * 0.2 - 0.2) * sc).addScaledVector(fwd, Math.cos(ph * 0.7) * 0.22 * sc);
      el.copy(sh).lerp(ha, 0.5).addScaledVector(UP, -0.05);
      ks.push([side === 0 ? P.LHA : P.RHA, 0.12]);
    };
    const clutchArm = (side, w) => {
      const sh = p[side === 0 ? P.LSH : P.RSH].t, el = p[side === 0 ? P.LEL : P.REL].t, ha = p[side === 0 ? P.LHA : P.RHA].t;
      this.woundPos(w, ha, _v3);
      ha.addScaledVector(_v3, 0.05);
      el.copy(sh).lerp(ha, 0.5).addScaledVector(UP, -0.12).addScaledVector(left, (side === 0 ? 1 : -1) * 0.08);
      ks.push([side === 0 ? P.LHA : P.RHA, 0.2], [side === 0 ? P.LEL : P.REL, 0.1]);
    };
    const w = this.weapon;
    const armOk = (s) => !this.armOut[s] && !this.severed.has(s === 0 ? 'lUpperArm' : 'rUpperArm') && !this.severed.has(s === 0 ? 'lForearm' : 'rForearm');
    const staggering = this.staggerTime > 0 || (this.stumble && this.stumble.str > 0.6 && !this.isPlayer);

    // right arm: the weapon hand chases the aim point (the mouse, for the player) within arm's reach
    // (on physics legs the gun arm stays on target through ordinary catch-steps: only a real
    // loss of balance throws it out; the free arm does the flailing)
    const lost = !this.isPlayer && this.physActive ? 1 - this.control : 0;   // rattled: the arms go their own way
    const severe = !this.isPlayer && (this.physActive ? (this.bal?.urgency || 0) > 0.75 || (this.stumble && this.stumble.str > 1.3) || this.control < 0.4 : staggering);
    if (severe) windmill(1);
    else if (this.hasGun && w && this.aiming && armOk(1)) {
      const sh = p[P.RSH].t;
      // focus (held right click): tucked in tighter and steadier, like shouldering it
      const foc = this.focus || 0;
      const reach = 0.53 * sc * (1 - 0.1 * foc);
      const kf = 1 + 0.35 * foc;
      // both hands on it: by choice (middle click), while focusing, or because it needs two
      const freeL = armOk(0) && !(this.clutch && this.clutchTime > 0) && !(this.game.grab && this.game.grab.by === this);
      const both = freeL && (w.twoHanded || this.twoHand || foc > 0.3);
      // the player's hand goes straight for the cursor, measured from where the shoulder really is
      // (not where the pose wants it), so the body's sway doesn't drag the hand around
      const shW = this.isPlayer ? p[P.RSH].p : sh;
      const fpv = this.isPlayer && this.fpHand && this.game.fp;
      const to = _v2.subVectors(fpv ? this.fpTip : this.aimPoint, shW);
      if (!this.game.env.arena) to.z = 0; // side-on, every weapon moves in the screen plane only: a full circle around the body, never toward/away from the camera
      const dist = Math.max(1e-3, to.length());
      const a = fpv ? this.fpAim.clone() : to.multiplyScalar(1 / dist).clone();
      // elbow bends outward/downward, away from the body
      const out = _v3.crossVectors(a, UP);
      if (out.lengthSq() < 1e-3) out.copy(left); else out.normalize();
      if (out.dot(left) > 0) out.negate();
      if (w.melee) {
        const hd = clamp(dist, 0.18 * sc, reach);
        p[P.RHA].t.copy(sh).addScaledVector(a, hd);
        p[P.REL].t.copy(sh).addScaledVector(a, hd * 0.5).addScaledVector(UP, -0.06 * sc).addScaledVector(out, Math.sqrt(Math.max(0, reach * reach - hd * hd)) * 0.5);
        // heavy things lag behind the hand (an urinal or axe swings slower than a knife)
        // a two-handed grip carries the weight better
        const wf = clamp(1.25 - 0.32 * w.weight * (both ? 0.6 : 1), 0.42, 1.1) * kf;
        ks.push([P.RHA, this.isPlayer ? 0.6 * clamp(wf, 0.75, 1) : 0.45 * wf], [P.REL, 0.2 * wf]);
        if (both) {
          // off hand lower on the handle (fists: a guard beside the lead hand)
          p[P.LHA].t.copy(p[P.RHA].t).addScaledVector(a, w.invisible ? -0.04 * sc : -0.1 * sc).addScaledVector(left, 0.04 * sc);
          if (w.invisible) p[P.LHA].t.addScaledVector(UP, -0.06 * sc);
          p[P.LEL].t.copy(p[P.LSH].t).lerp(p[P.LHA].t, 0.5).addScaledVector(UP, -0.12 * sc);
          ks.push([P.LHA, 0.4 * wf], [P.LEL, 0.14]);
        }
      } else {
        const hd = clamp(dist, 0.3 * sc, reach * (w.twoHanded ? 0.8 : 0.96));
        p[P.RHA].t.copy(sh).addScaledVector(a, hd);
        if (w.twoHanded) p[P.RHA].t.addScaledVector(left, 0.08 * sc).addScaledVector(UP, -0.03 * sc);
        p[P.REL].t.copy(sh).addScaledVector(a, hd * 0.5).addScaledVector(UP, -0.08 * sc).addScaledVector(out, 0.06 * sc);
        if (both) {
          // long guns: support hand out on the fore-end; pistols: cupped under the grip hand
          if (w.twoHanded) p[P.LHA].t.copy(p[P.RHA].t).addScaledVector(a, 0.28 * sc);
          else p[P.LHA].t.copy(p[P.RHA].t).addScaledVector(a, 0.03 * sc).addScaledVector(UP, -0.035 * sc).addScaledVector(left, 0.03 * sc);
          p[P.LEL].t.copy(p[P.LSH].t).lerp(p[P.LHA].t, 0.5).addScaledVector(UP, -0.14 * sc);
          ks.push([P.LHA, 0.32], [P.LEL, 0.12]);
        }
        const wf = clamp(1.2 - 0.2 * w.weight * (both ? 0.7 : 1), 0.7, 1) * kf;
        ks.push([P.RHA, this.isPlayer ? 0.6 : 0.4 * wf], [P.REL, 0.16 * wf]);
      }
      if (this.isPlayer) {
        // the hand target in the world: the cursor, clamped to arm's reach from the real shoulder.
        // It's pulled there directly (not relative to the shoulder): the mouse is the hand.
        const off = _v.subVectors(p[P.RHA].t, sh);
        const hw = this.handGoal || (this.handGoal = new THREE.Vector3());
        if (fpv) hw.copy(this.fpHand); else hw.copy(shW).add(off);
        const lOff = both ? _v3.subVectors(p[P.LHA].t, p[P.RHA].t) : null;
        p[P.RHA].t.copy(hw);
        if (lOff) p[P.LHA].t.copy(hw).add(lOff);
        this.handAbs = true; this.offAbs = !!lOff;
        // how fast the hand target (and the weapon's tip) is moving: a throw takes this velocity
        const tip = _v3.copy(hw).addScaledVector(a, w.len || 0.4);
        const gv = this.handGoalVel || (this.handGoalVel = new THREE.Vector3()), tv = this.tipGoalVel || (this.tipGoalVel = new THREE.Vector3());
        if (this.handGoalPrev && dt > 0) {
          const s = 1 - Math.exp(-dt / 0.035);
          gv.lerp(_v.subVectors(hw, this.handGoalPrev).multiplyScalar(1 / dt), s);
          tv.lerp(_v.subVectors(tip, this.tipGoalPrev).multiplyScalar(1 / dt), s);
          this.handGoalPrev.copy(hw); this.tipGoalPrev.copy(tip);
        } else { this.handGoalPrev = hw.clone(); this.tipGoalPrev = tip.clone(); gv.set(0, 0, 0); tv.set(0, 0, 0); }
      }
    } else hang(1);

    // left arm (unless already set for a two-handed grip)
    if (!ks.some(k => k[0] === P.LHA)) {
      if (this.game.grab && this.game.grab.by === this) {
        const ha = p[P.LHA].t;
        ha.copy(p[P.LSH].t).addScaledVector(fwd, -0.15).addScaledVector(left, 0.25).addScaledVector(UP, -0.45);
        p[P.LEL].t.copy(p[P.LSH].t).lerp(ha, 0.5);
        ks.push([P.LHA, 0.35], [P.LEL, 0.1]);
      }
      else if (this.clutch && this.clutchTime > 0 && armOk(0) && this.clutch.bone.region !== 'larm') clutchArm(0, this.clutch);
      else if (staggering || lost > 0.3) windmill(0);
      else hang(0);
    }
    // NPCs: when an arm changes what it's doing (thrown out for balance -> back on the gun, hanging ->
    // up to aim...) it doesn't snap to the new pose: it starts from where the arm really is and eases
    // over, the muscle firming up as it goes
    if (!this.isPlayer) {
      const leftMode = ks.some(k => k[0] === P.LHA) ? (ks.find(k => k[0] === P.LHA)[1] === 0.12 ? 'w' : 'g') : 'h';
      const modes = [leftMode, severe ? 'w' : this.hasGun && w && this.aiming && armOk(1) ? 'g' : 'h'];
      const AB = this.armB || (this.armB = [0, 1].map(() => ({ m: null, b: 1, s: [new THREE.Vector3(), new THREE.Vector3()] })));
      for (let side = 0; side < 2; side++) {
        const A = AB[side], idx = side ? [P.RHA, P.REL] : [P.LHA, P.LEL], sh = p[side ? P.RSH : P.LSH];
        if (A.m !== null && A.m !== modes[side]) { A.b = 0; for (let i = 0; i < 2; i++) A.s[i].subVectors(p[idx[i]].p, sh.p); }
        A.m = modes[side];
        if (A.b >= 1) continue;
        A.b = Math.min(1, A.b + dt / 0.45);
        const e = A.b * A.b * (3 - 2 * A.b);
        for (let i = 0; i < 2; i++) {
          const t = p[idx[i]].t;
          _v.subVectors(t, sh.t); t.copy(sh.t).add(_v.lerp(A.s[i], 1 - e));
          const kk = ks.find(k => k[0] === idx[i]);
          if (kk) kk[1] *= 0.3 + 0.7 * e;
        }
      }
    }
    // hands up (a gun pointed at them): both up beside the head, palms out
    if (this.handsUp > 0 && !this.hasGun) {
      this.handsUp -= dt;
      for (const side of [0, 1]) {
        const sg = side === 0 ? 1 : -1, sh = p[side === 0 ? P.LSH : P.RSH].t;
        p[side === 0 ? P.LHA : P.RHA].t.copy(sh).addScaledVector(UP, 0.42 * sc).addScaledVector(left, 0.16 * sg * sc).addScaledVector(fwd, 0.06 * sc);
        p[side === 0 ? P.LEL : P.REL].t.copy(sh).addScaledVector(UP, 0.1 * sc).addScaledVector(left, 0.3 * sg * sc).addScaledVector(fwd, 0.04 * sc);
        ks.push([side === 0 ? P.LHA : P.RHA, 0.5], [side === 0 ? P.LEL : P.REL, 0.3]);
      }
    }
    if (lost > 0) for (const k of ks) k[1] *= 1 - 0.6 * lost;   // (and loosely: they flop and swing)
    this.armTargetsK = ks;
    // which hands are pulled straight to a world target this frame (see substep)
    if (this.isPlayer) {
      const pa = this.parA || (this.parA = PAR_ACTIVE.slice());
      pa[P.RHA] = this.handAbs ? -1 : PAR_ACTIVE[P.RHA];
      pa[P.LHA] = this.offAbs ? -1 : PAR_ACTIVE[P.LHA];
      this.handAbs = this.offAbs = false;
    }
  }

  applyKickPose(dt) {
    const p = this.particles, t = this.kickTime;
    this.kickTime += dt;
    if (t > 0.45) { this.kickTime = -1; return; }
    const ext = t < 0.12 ? t / 0.12 : t < 0.28 ? 1 : 1 - (t - 0.28) / 0.17;
    const ft = p[P.RFT].t, kn = p[P.RKN].t;
    const base = this.L(_v, -0.1, 0.065, 0);
    this.L(ft, -0.08, 0.55, 0.75).lerp(base, 1 - ext);
    this.L(kn, -0.1, 0.85, 0.35).lerp(_v.copy(p[P.RHIP].t).lerp(base, 0.5), 1 - ext);
    p[P.RFT].k = 0.55; p[P.RKN].k = 0.3;
    // lean back to counterbalance
    this.L(p[P.NECK].t, 0, 1.45, -0.1 * ext);
  }

  // lying: which way up, the way the head points (A), their left (S), the floor under them
  lieFrame() {
    const p = this.particles, f = this.frame(), o = this._lf || (this._lf = { A: new THREE.Vector3(), S: new THREE.Vector3(), n: new THREE.Vector3() });
    o.A.set(f.up.x, 0, f.up.z); if (o.A.lengthSq() < 1e-4) o.A.set(Math.sin(this.heading), 0, Math.cos(this.heading)); o.A.normalize();
    o.S.crossVectors(UP, o.A).normalize();
    o.n.copy(f.fwd);
    o.lie = f.fwd.y > 0.45 ? 'back' : f.fwd.y < -0.45 ? 'front' : 'side';
    o.g = this.game.env.groundAt(p[P.PELV].p.x, p[P.PELV].p.z, p[P.PELV].p.y + 0.3);
    return o;
  }

  // ---- getting up, in stages, the way a person does: roll over onto the front if they're on their
  // back, push up onto hands and knees, bring a foot through into a kneel, stand. Each stage is a
  // pose the muscles pull toward from wherever the body actually is (it can be knocked back down)
  startGetup() {
    const p = this.particles, LF = this.lieFrame();
    const G = this.gu = { A: LF.A.clone(), S: LF.S.clone(), g: LF.g, O: new THREE.Vector3(p[P.PELV].p.x, LF.g, p[P.PELV].p.z), from: p.map(q => q.p.clone()), stage: 0, t: 0, roll: 0, ang: 0 };
    if (LF.lie !== 'front') {
      // roll over (toward whichever way the chest already turns down)
      const n = _v.copy(LF.n), A = G.A;
      const nn = n.addScaledVector(A, -n.dot(A)).normalize(), d = _v2.set(0, -1, 0);
      G.ang = Math.atan2(_v3.crossVectors(nn, d).dot(A), nn.dot(d));
      G.roll = Math.max(0.5, Math.abs(G.ang) * 0.42);
      G.axis = new THREE.Vector3(G.O.x, G.g + 0.15 * this.sc, G.O.z);
    }
    this.animBlend = 1;
  }
  updateGetup(dt) {
    const p = this.particles, sc = this.sc, G = this.gu;
    if (!G) { this.state = 'active'; this.stateTime = 0; return; }
    G.t += dt;
    const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
    const A = G.A, S = G.S, g = G.g;
    const K = (u) => 0.35 + 0.65 * sm(u);
    // 1. the roll
    if (G.t < G.roll) {
      const q = _q.setFromAxisAngle(A, G.ang * sm(G.t / G.roll));
      for (let i = 0; i < 15; i++) {
        p[i].t.subVectors(G.from[i], G.axis).applyQuaternion(q).add(G.axis);
        p[i].t.y = Math.max(p[i].t.y, g + p[i].r);
        p[i].k = (i === P.PELV || i === P.NECK || i === P.LSH || i === P.RSH || i === P.LHIP || i === P.RHIP ? 0.1 : 0.05) * this.bloodFactor();
      }
      p[P.LFT].friction = p[P.RFT].friction = 0.3;
      return;
    }
    if (!G.risen) {
      // the rise starts from wherever the roll actually left it
      G.risen = true; G.t0 = G.t; G.O.set(p[P.PELV].p.x, g, p[P.PELV].p.z);
      if (G.roll > 0) { const f = this.frame(); A.set(f.up.x, 0, f.up.z); if (A.lengthSq() < 1e-4) A.copy(G.A); A.normalize(); S.crossVectors(UP, A).normalize(); }
      G.start = p.map(q => q.p.clone());
    }
    const u = G.t - G.t0, D = [0.55, 0.5, 0.6];
    const poses = GETUP_POSES;
    let st = 0, uu = u; while (st < 3 && uu > D[st]) { uu -= D[st]; st++; }
    if (st >= 3) {
      // up: on its own two feet, facing the way the head was; the legs (or the animation) take it from here
      this.gu = null; this.state = 'active'; this.stateTime = 0;
      this.root.set(p[P.PELV].p.x, 0, p[P.PELV].p.z); this.rootY = g; this.rootPrev.copy(this.root); this.rootVel.set(0, 0, 0); this.gaitVel.set(0, 0, 0);
      this.heading = this.wantHeading = Math.atan2(A.x, A.z); this.wasPhys = false;
      if (this.physCapable) this.disturb(0.5, 0); else this.animBlend = 0.6;
      return;
    }
    const e = sm(uu / D[st]);
    const tmp = _v3;
    for (let i = 0; i < 15; i++) {
      const b = poses[st][i];
      tmp.set(G.O.x + (A.x * b[0] + S.x * b[1]) * sc, g + b[2] * sc, G.O.z + (A.z * b[0] + S.z * b[1]) * sc);
      if (st === 0) p[i].t.copy(G.start[i]).lerp(tmp, e);
      else { const a = poses[st - 1][i]; p[i].t.set(G.O.x + (A.x * a[0] + S.x * a[1]) * sc, g + a[2] * sc, G.O.z + (A.z * a[0] + S.z * a[1]) * sc).lerp(tmp, e); }
      p[i].k = K_ACTIVE[i] * K(st === 0 ? uu / D[0] : 1) * (0.6 + 0.4 * this.bloodFactor());
    }
    p[P.LFT].friction = p[P.RFT].friction = 0.9; p[P.LHA].friction = p[P.RHA].friction = 0.9;
  }

  updateFalling(dt) {
    const p = this.particles, sc = this.sc;
    const t = this.stateTime;
    // brace: throw the arms toward where the body is going to land
    const pel = p[P.PELV].p;
    const f = this.frame();
    const tone = 1 - clamp(t / 1.0, 0, 1);
    for (const [hi, ei, sg] of [[P.LHA, P.LEL, 1], [P.RHA, P.REL, -1]]) {
      if (this.armOut[sg > 0 ? 0 : 1]) continue;
      p[hi].t.copy(pel).addScaledVector(this.fallDir, 0.6 * sc).addScaledVector(f.left, 0.22 * sg * sc);
      p[hi].t.y = this.game.env.groundAt(p[hi].t.x, p[hi].t.z, pel.y) + 0.05;
      p[ei].t.copy(p[hi].t).lerp(p[sg > 0 ? P.LSH : P.RSH].p, 0.5);
      p[hi].k = 0.14 * (0.3 + tone); p[ei].k = 0.05;
    }
    // tuck the head
    p[P.HEAD].t.copy(p[P.NECK].p).addScaledVector(f.up, 0.2 * sc).addScaledVector(this.fallDir, -0.05);
    p[P.HEAD].k = 0.08 * tone;
    // knees buckle progressively
    for (const i of [P.NECK, P.PELV, P.LHIP, P.RHIP, P.LSH, P.RSH]) { p[i].t.copy(p[i].p); p[i].k = 0; }
    for (const i of [P.LKN, P.RKN]) { p[i].t.copy(p[i].p).addScaledVector(this.fallDir, 0.05); p[i].k = 0.02 * tone; }
    p[P.LFT].friction = p[P.RFT].friction = 0.6;
    if (t > 1.0 || (t > 0.4 && p[P.NECK].p.y - this.game.env.groundAt(p[P.NECK].p.x, p[P.NECK].p.z, p[P.NECK].p.y) < 0.45)) { this.state = 'down'; this.stateTime = 0; this.downTime = 0; this.pickDownPlan(); }
  }

  pickDownPlan() {
    const r = Math.random();
    if (!this.conscious) this.downPlan = 'limp';
    else if (this.hasGun && !this.isPlayer && !this.weapon.melee && r < 0.35) this.downPlan = 'shoot';
    else this.downPlan = 'writhe';
  }

  updateDown(dt) {
    const p = this.particles, sc = this.sc;
    this.downTime += dt;
    // stop mashing and it drains; fill it and it holds until you're up
    if (this.getupMash >= 0.999) this.getupMash = 1; else if (this.getupMash > 0) this.getupMash = Math.max(0, this.getupMash - dt * 0.5);
    if (!this.conscious) return;
    const f = this.frame();
    const t = this.stateTime;
    const weak = this.bloodFactor();
    // how they're lying decides what the body does (everything in the world's terms: head-ward A,
    // their left S, straight up; a pose that's right on the back is nonsense face down)
    const LF = this.lieFrame(), A = LF.A, S = LF.S, g = LF.g;
    const noise = (a) => Math.sin(t * 1.3 + a * 1.7 + this.id) * 0.5 + Math.sin(t * 2.1 + a) * 0.5;
    const at = (out, base, a, sd, y) => out.set(base.x + A.x * a + S.x * sd, g + y, base.z + A.z * a + S.z * sd);
    const kw = weak * (this.downTime < 0.6 ? this.downTime / 0.6 : 1);   // (the fall plays out first)
    for (const [ki, fi, hip, sg, a] of [[P.LKN, P.LFT, P.LHIP, 1, 0], [P.RKN, P.RFT, P.RHIP, -1, 2]]) {
      if (p[ki].detached) continue;
      const hp = p[hip].p, n = noise(a);
      if (LF.lie === 'back') {
        // knees drawn up, feet flat on the floor, rocking (the one that's hurting most)
        const up = 0.5 + 0.5 * Math.max(0, n);
        at(p[ki].t, hp, -0.2 * up, sg * (0.1 + 0.08 * noise(a + 4)), 0.08 + 0.3 * up);
        at(p[fi].t, hp, -0.42 + 0.12 * (1 - up), sg * 0.12, 0.07);
        p[ki].k = 0.03 * kw; p[fi].k = 0.02 * kw;
      } else if (LF.lie === 'front') {
        // flat, a knee dragging up now and then as if to crawl
        const up = Math.max(0, n);
        at(p[ki].t, hp, -0.4 + 0.18 * up, sg * (0.12 + 0.12 * up), 0.07);
        at(p[fi].t, hp, -0.8 + 0.15 * up, sg * (0.14 + 0.12 * up), 0.08 + 0.12 * up);
        p[ki].k = 0.02 * kw; p[fi].k = 0.012 * kw;
      } else {
        // curled up on the side
        const fwd = _v2.set(LF.n.x, 0, LF.n.z).normalize();
        p[ki].t.copy(hp).addScaledVector(fwd, 0.28 + 0.06 * n).addScaledVector(A, -0.12); p[ki].t.y = Math.max(p[ki].t.y, g + 0.08);
        p[fi].t.copy(p[ki].t).addScaledVector(A, -0.38).addScaledVector(fwd, -0.12); p[fi].t.y = g + 0.08;
        p[ki].k = 0.025 * kw; p[fi].k = 0.015 * kw;
      }
    }
    if (!p[P.HEAD].detached) {
      // the head lifts off the floor (face down: up on the forearms now and then, to look round)
      const nk = p[P.NECK].p;
      if (LF.lie === 'front') {
        const prop = Math.max(0, noise(7)) * weak;
        at(p[P.HEAD].t, nk, 0.17, 0, 0.12 + 0.2 * prop); p[P.HEAD].k = 0.05 * kw;
        at(p[P.NECK].t, nk, 0, 0, 0.1 + 0.2 * prop); p[P.NECK].k = 0.03 * kw * prop;
        for (const [hi, ei, si, sg] of [[P.LHA, P.LEL, P.LSH, 1], [P.RHA, P.REL, P.RSH, -1]]) {
          if (p[hi].detached) continue;
          at(p[hi].t, p[si].p, 0.2, sg * 0.08, 0.04); at(p[ei].t, p[si].p, 0.02, sg * 0.14, 0.04);
          p[hi].k = 0.05 * kw; p[ei].k = 0.04 * kw;
        }
      } else { p[P.HEAD].t.copy(nk).addScaledVector(A, 0.16 * sc).addScaledVector(UP, 0.1 * sc); p[P.HEAD].k = 0.04 * kw; }
    }

    // clutch the worst wound with a free hand
    const w = this.worstWound();
    const target = this.game.player;
    if (this.downPlan === 'shoot' && this.hasGun && target && target.alive) {
      const sh = p[P.RSH].p;
      const a = _v.subVectors(target.chest, sh).normalize();
      p[P.RHA].t.copy(sh).addScaledVector(a, 0.5 * sc); p[P.RHA].k = 0.25 * weak;
      p[P.REL].t.copy(sh).addScaledVector(a, 0.25 * sc); p[P.REL].k = 0.1 * weak;
      p[P.NECK].t.copy(p[P.NECK].p).addScaledVector(UP, 0.08); p[P.NECK].k = 0.03 * weak;
      this.aimPoint.copy(target.chest);
      this.aiming = true;
    } else if (w && w.bone) {
      const side = w.bone.region === 'larm' ? 1 : 0;
      for (const s2 of [side, w.bone.region === 'torso' || w.bone.region === 'neck' ? 1 - side : -1]) {
        if (s2 < 0) continue;
        const hi = s2 === 0 ? P.LHA : P.RHA, ei = s2 === 0 ? P.LEL : P.REL, si = s2 === 0 ? P.LSH : P.RSH;
        if (p[hi].detached || w.bone.a === p[hi] || w.bone.b === p[hi]) continue;
        this.woundPos(w, p[hi].t, _v3);
        p[hi].t.addScaledVector(_v3, 0.05 + s2 * 0.03);
        p[ei].t.copy(p[si].p).lerp(p[hi].t, 0.5).addScaledVector(f.fwd, 0.1);
        p[hi].k = 0.16 * weak; p[ei].k = 0.05 * weak;
      }
    }
    // get back up?
    const legsOk = !this.legOut[0] && !this.legOut[1] && !this.severed.has('lThigh') && !this.severed.has('rThigh') && !this.severed.has('lShin') && !this.severed.has('rShin');
    // down for good (a leg gone or dead, or too much blood lost: neither ever comes back), and awake:
    // once, a two-in-five chance they groan (it plays out whatever happens to them after)
    if (!this.isPlayer && !this.groanRolled && this.alive && this.conscious && !(legsOk && this.blood > 0.7 * this.bloodMax)) {
      this.groanRolled = true; this.game.onDownForGood?.(this);
      if (Math.random() < GROAN_CHANCE) { this.groaned = true; this.game.audio.play('groan', 1, this.pelvis); }
    }
    if (legsOk && this.blood > 0.7 * this.bloodMax && this.shock < 30 && this.shockT <= 0 && (this.downTime > this.getupDelay || (this.getupMash >= 0.999 && this.downTime > 0.35)) && !this.grabbedBy && this.alive) {
      this.state = 'getup'; this.stateTime = 0; this.startGetup();
      this.root.set(p[P.PELV].p.x, 0, p[P.PELV].p.z);
      this.rootY = this.game.env.groundAt(this.root.x, this.root.z, p[P.PELV].p.y);
      this.game.env.collideCircle(this.root, 0.28, this.rootY, this.rootY + 1.7);
      this.rootPrev.copy(this.root); this.rootVel.set(0, 0, 0); this.gaitVel.set(0, 0, 0);
      const fl = _v.copy(f.up); fl.y = 0;
      if (fl.lengthSq() > 0.01) this.heading = Math.atan2(fl.x, fl.z);
      this.wantHeading = this.heading;
    }
  }

  updateDead(dt) {
    // death throes: a few weakening spasms
    if (this.twitch > 0) {
      this.twitch -= dt;
      if (Math.random() < dt * 9) {
        const pt = this.particles[Math.floor(Math.random() * 15)];
        if (!pt.detached) pt.addVel(rand(-1, 1) * this.twitch, rand(0, 1.2) * this.twitch, rand(-1, 1) * this.twitch);
      }
    }
  }

  // ------------------------------------------------------------------ physics substep
  substep(env) {
    const p = this.particles;
    if (this.seat) { this.seat.seatRider(this); return; }
    // a body that's come to rest sleeps (its joints and the ground aren't worked out every step); a
    // shot, a kick, a drag, anything that moves a part of it, wakes it
    if (!this.alive && this.state === 'dead') {
      let mv = 0;
      for (const pt of p) { const d = Math.abs(pt.p.x - pt.o.x) + Math.abs(pt.p.y - pt.o.y) + Math.abs(pt.p.z - pt.o.z); if (d > mv) mv = d; }
      if (this.sleepT > 1.2 && mv < 1e-6) return;
      this.sleepT = mv < 0.002 ? (this.sleepT || 0) + H : 0;
      if (this.sleepT > 1.2) { for (const pt of p) pt.o.copy(pt.p); return; }
    } else this.sleepT = 0;
    const tone = this.state === 'active' || this.state === 'getup'
      ? this.bloodFactor() * (1 - 0.72 * clamp(this.hitStun / 0.25, 0, 1)) * (this.physActive ? 1 : this.animBlend * this.animBlend)
      : this.alive ? 1 : 0;
    const standing = this.state === 'active' || this.state === 'getup';
    if (this.physActive && this.state === 'active') this.bal.substep();
    // a staggered body is loose: less damping, so it sways and wobbles
    // (tased: the seized pose holds with little damping, so it judders and topples freely as one piece)
    const loose = this.shockT > 0 ? 0.06 : standing ? (this.stumble ? 0.45 : 0.75) : 0.6;
    applyMuscles(p, tone, standing ? (this.parA || PAR_ACTIVE) : PAR_LIMP, standing, loose);
    // a body down in deep water floats: lifted where it's under, slowed by the water, and bleeds into it
    if (!standing && !this.isPlayer && env.water?.length) {
      const w = env.waterAt?.(this.root.x, this.root.z);
      if (w && w.depth > 0.5) {
        this.inWater = w.y;
        for (const pt of p) { const sub = Math.min(1, Math.max(0, (w.y + 0.06 - pt.p.y) / 0.25)); if (!sub) continue;
          pt.p.y += 9.81 * H * H * 1.3 * sub;   // (a little lighter than water: it rides just at the surface)
          const k = 0.045 * sub; pt.o.x += (pt.p.x - pt.o.x) * k; pt.o.y += (pt.p.y - pt.o.y) * k * 2; pt.o.z += (pt.p.z - pt.o.z) * k; }
      } else this.inWater = null;
    }
    integrate(p, 0.997);
    const cs = this.constraints;
    const lim = this.state !== 'active';   // (limp bodies only: a walking body's legs are the animation's)
    for (let it = 0; it < 6; it++) {
      for (let i = 0; i < cs.length; i++) cs[i].solve();
      if (lim) this.jointLimits();
      if (it % 2 === 1) for (let i = 0; i < p.length; i++) env.collideParticle(p[i]);
    }
    this.kneeHinge();
    if (this.embed) this.embedConstraint();
  }

  // a limp body's joints held to what a body can do, and its limbs kept out of each other: the thighs
  // swing forward a long way, out to the side only so far and barely across; a knee bends only straight
  // ahead (never out sideways, the frog-legged sprawl); knees, feet and the head keep apart. Each push is
  // shared between the two points by their weight, so it never shoves the body as a whole
  jointLimits() {
    const p = this.particles, sc = this.sc || 1, up = _jU.subVectors(p[P.NECK].p, p[P.PELV].p).normalize();
    const left = _jL.subVectors(p[P.LHIP].p, p[P.RHIP].p); left.addScaledVector(up, -left.dot(up)); if (left.lengthSq() < 1e-6) return; left.normalize();
    const fwd = _jF.crossVectors(left, up);
    // (a correction moves the old position with the new, so it puts a limb back without giving it speed:
    // a big overlap when they died, legs crossed mid-stride, fixed in one go otherwise kicked the body
    // up into the air; and a little at a time)
    const push = (a, b, dir, amt) => { amt = Math.max(-0.03, Math.min(0.03, amt)); const A = p[a], B = p[b], m = A.mass + B.mass, ka = amt * B.mass / m, kb = -amt * A.mass / m; A.p.addScaledVector(dir, ka); A.o.addScaledVector(dir, ka); B.p.addScaledVector(dir, kb); B.o.addScaledVector(dir, kb); };
    for (const [h, k, ft, s, name] of [[P.LHIP, P.LKN, P.LFT, 1, 'l'], [P.RHIP, P.RKN, P.RFT, -1, 'r']]) {
      if (this.severed.has(name + 'Thigh')) continue;
      const t = _jT.subVectors(p[k].p, p[h].p), L = t.length() || 1, out = t.dot(left) * s;
      // (out to the side: up to about 45 degrees; across the other leg: about 12)
      if (out > 0.7 * L) push(k, h, left, -(out - 0.7 * L) * s);
      else if (out < -0.2 * L) push(k, h, left, (-0.2 * L - out) * s);
      // (back behind the body: only a little)
      const bk = -t.dot(fwd); if (bk > 0.45 * L) push(k, h, fwd, bk - 0.45 * L);
      if (this.severed.has(name + 'Shin')) continue;
      // (the knee out of line with hip and foot, sideways: put back in line)
      _jT.copy(p[h].p).add(p[ft].p).multiplyScalar(0.5);
      const side = _jT2.subVectors(p[k].p, _jT).dot(left);
      if (Math.abs(side) > 0.05 * sc) { const c = side - Math.sign(side) * 0.05 * sc; p[k].p.addScaledVector(left, -c * 0.6); p[h].p.addScaledVector(left, c * 0.2); p[ft].p.addScaledVector(left, c * 0.2); }
    }
    // (limbs through each other)
    for (const [a, b, r] of SELF) {
      const A = p[a], B = p[b], d = _jT.subVectors(A.p, B.p), l = d.length(), rr = r * sc;
      if (l < rr && l > 1e-5) push(a, b, d.multiplyScalar(1 / l), rr - l);
    }
  }

  // keep knees bending the right way (a cheap hinge limit)
  kneeHinge() {
    const p = this.particles;
    const f = this.frame();
    for (const [h, k, ft, name] of [[P.LHIP, P.LKN, P.LFT, 'l'], [P.RHIP, P.RKN, P.RFT, 'r']]) {
      if (this.severed.has(name + 'Thigh') || this.severed.has(name + 'Shin')) continue;
      _v.copy(p[h].p).add(p[ft].p).multiplyScalar(0.5);
      const d = _v2.subVectors(p[k].p, _v).dot(f.fwd);
      // internal: the knee goes forward, the hip back (no net shove on the body)
      if (d < 0.02) { const c = (0.02 - d) * 0.5, m = p[k].mass + p[h].mass; p[k].p.addScaledVector(f.fwd, c * p[h].mass / m); p[h].p.addScaledVector(f.fwd, -c * p[k].mass / m); }
    }
  }

  // ------------------------------------------------------------------ after physics
  postPhysics(dt) {
    const p = this.particles, blood = this.game.blood, env = this.game.env;
    if (this.seat) return;
    const dfm = this.game.deform?.on ? this.game.deform : null;
    if (this.staggerTime > 0) this.staggerTime -= dt;
    if (this.hasGun && this.weapon) this.meleeSweep(dt);
    if (this.embed) this.checkPullOut(dt);
    if (this.state === 'active') {
      // balance: the controller follows the pelvis when it's shoved (stagger steps)
      const pt = p[P.PELV];
      const ox = pt.p.x - pt.t.x, oz = pt.p.z - pt.t.z, off = this.physActive || (this.proneAmt || 0) > 0.05 ? 0 : Math.hypot(ox, oz);   // (lying prone the laid-out pelvis never quite meets its mark: following it crept you forward)
      if (off > 0.05) {
        const k = Math.min(1, dt * 7);
        this.root.x += ox * k; this.root.z += oz * k;
        this.game.env.collideCircle(this.root, 0.28 * this.sc, this.rootY, this.rootY + 1.7 * this.sc);
        if (off > 0.16) { this.staggerTime = 0.5; this.fallDir.set(ox, 0, oz); }
      }
      const f = this.frame();
      // (on physics legs only a real collapse counts: a landing crouch or a deep stagger is the balance's to save)
      const lowAt = this.physActive ? 0.36 : 0.55 - 0.42 * this.crouchAmt;
      const tooLow = p[P.PELV].p.y - this.rootY < lowAt * this.sc && this.state === 'active' && !this.airborne && !this.mantle && !this.rappel;
      if (f.up.y < (this.physActive ? 0.45 : 0.55) || tooLow || (off > 0.6 && this.animBlend >= 1)) {
        this.fall(_v.set(f.up.x, 0, f.up.z).lengthSq() > 0.01 ? _v : this.fallDir, 'balance');
      }
      // footprints
      for (let s = 0; s < 2; s++) {
        const ft = p[s === 0 ? P.LFT : P.RFT];
        if (ft.detached) continue;
        const down = ft.p.y < ft.r + 0.025 + (env.terrain ? env.groundAt(ft.p.x, ft.p.z, ft.p.y + 0.1) : 0);
        if (down && !this.footDown[s]) {
          // a print in soft ground (sand, snow)
          if (dfm && dfm.onGround(ft.p.x, ft.p.y - ft.r, ft.p.z)) dfm.foot(ft.p.x + Math.sin(this.heading) * 0.04, ft.p.z + Math.cos(this.heading) * 0.04, Math.atan2(Math.cos(this.heading), Math.sin(this.heading)), this.rootVel.lengthSq() > 16 ? 0.042 : 0.032);
          const wet = blood.wetAt(ft.p.x, ft.p.z);
          if (wet > 0.05) { const np = !this.isPlayer; this.footWet[s] = Math.min(np ? 3 : 12, this.footWet[s] + (np ? 1.5 : 3) + wet * (np ? 1 : 4)); blood.takeWet(ft.p.x, ft.p.z, np ? 0.12 : 0.02); }   // (passers-by: a few prints, and their feet wear the pool down, or the whole town tracks one pool about)
          if (this.footWet[s] > 0.5) {
            blood.footprint(ft.p.x, ft.p.z, Math.atan2(Math.cos(this.heading), Math.sin(this.heading)), s === 0, 0.18 + 0.06 * Math.min(10, this.footWet[s]), ft.p.y);
            this.footWet[s] -= 1;
            ft.blood = Math.min(1, ft.blood + 0.1);
          }
        }
        this.footDown[s] = down;
      }
    } else {
      p[P.LFT].friction = p[P.RFT].friction = 0.55;
    }
    // a hard knock of the head on the floor can send a hat flying too
    const hd = p[P.HEAD];
    if (this.headwear && this.headwear.length && hd.p.y < hd.r + 0.03 + (env.terrain ? env.groundAt(hd.p.x, hd.p.z, hd.p.y + 0.1) : 0)) {
      const vy = (hd.p.y - hd.o.y) / H, vh = Math.hypot(hd.p.x - hd.o.x, hd.p.z - hd.o.z) / H;
      const slam = Math.max(-vy, 0) + vh * 0.5;
      if (slam > 2.2 && Math.random() < 0.5) this.detachHeadwear(this.headwear[0], _v.set(hd.p.x - hd.o.x, 0, hd.p.z - hd.o.z).normalize(), slam * 2);
    }
    // soak up and smear blood when lying in it / being dragged through it
    for (const pt of p) {
      if (pt.p.y > pt.r + 0.04 + (env.terrain ? env.groundAt(pt.p.x, pt.p.z, pt.p.y + 0.1) : 0)) { pt.lastSmear = null; continue; }
      const wet = blood.wetAt(pt.p.x, pt.p.z);
      if (wet > 0.02) { pt.blood = Math.min(1, pt.blood + dt * wet * 0.8); }
      if (!pt.lastSmear) { pt.lastSmear = new THREE.Vector2(pt.p.x, pt.p.z); if (dfm && !this.standing && dfm.onGround(pt.p.x, pt.p.y - pt.r, pt.p.z, 0.06)) dfm.dent(pt.p.x, pt.p.z, pt.r * 1.1, Math.min(0.05, 0.012 + pt.mass * 0.003)); continue; }
      const dx = pt.p.x - pt.lastSmear.x, dz = pt.p.z - pt.lastSmear.y;
      if (dx * dx + dz * dz > 0.0016) {
        // a body down in soft ground leaves its shape, and a furrow where it's dragged or slides
        if (dfm && !(this.standing && (pt.idx === P.LFT || pt.idx === P.RFT)) && dfm.onGround(pt.p.x, pt.p.y - pt.r, pt.p.z, 0.06)) dfm.rut(pt.lastSmear.x, pt.lastSmear.y, pt.p.x, pt.p.z, pt.r * 1.5, Math.min(0.05, 0.012 + pt.mass * 0.003));
        if (pt.blood > 0.12 && !(this.standing && (pt.idx === P.LFT || pt.idx === P.RFT))) {
          blood.smear(pt.lastSmear.x, pt.lastSmear.y, pt.p.x, pt.p.z, pt.r * 1.5, 0.22 * pt.blood, pt.p.y);
          pt.blood = Math.max(0, pt.blood - 0.008);
        }
        pt.lastSmear.set(pt.p.x, pt.p.z);
      }
    }
    if (this.clutchTime > 0) this.clutchTime -= dt;
    if (this.state === 'active') this.stateTimeActive = (this.stateTimeActive || 0) + dt;
  }

  // ------------------------------------------------------------------ wounds & bleeding
  boneAxisFrame(bone, outAxis, outX, outY) {
    const f = this._f || this.frame();
    if (bone.kind === 'head') outAxis.subVectors(bone.a.p, this.headRef.p).normalize();
    else outAxis.subVectors(bone.b.p, bone.a.p).normalize();
    outX.copy(f.fwd).addScaledVector(outAxis, -f.fwd.dot(outAxis));
    if (outX.lengthSq() < 1e-4) outX.copy(f.left).addScaledVector(outAxis, -f.left.dot(outAxis));
    outX.normalize();
    outY.crossVectors(outAxis, outX);
  }

  woundPos(w, outPos, outN) {
    if (w.pt) {
      outPos.copy(w.pt.p);
      outN.subVectors(w.pt.p, w.from.p).normalize();
      return outPos;
    }
    const ax = this._ax || (this._ax = new THREE.Vector3()), bx = this._bx || (this._bx = new THREE.Vector3()), by = this._by || (this._by = new THREE.Vector3());
    this.boneAxisFrame(w.bone, ax, bx, by);
    if (w.bone.kind === 'head') {
      const h = w.s * 2 - 1, rr = Math.sqrt(Math.max(0, 1 - h * h));
      outN.copy(ax).multiplyScalar(h).addScaledVector(bx, Math.cos(w.phi) * rr).addScaledVector(by, Math.sin(w.phi) * rr).normalize();
      return outPos.copy(w.bone.a.p).addScaledVector(outN, w.bone.r);
    }
    outN.copy(bx).multiplyScalar(Math.cos(w.phi)).addScaledVector(by, Math.sin(w.phi));
    const r = w.bone.kind === 'torso' ? 0.16 * this.sc : w.bone.r;
    return outPos.copy(w.bone.a.p).lerp(w.bone.b.p, w.s).addScaledVector(outN, r);
  }

  addWound(bone, s, phi, rate, arterial, opts = {}) {
    if (this.wounds.length > 36) {
      const w = this.wounds[Math.floor(Math.random() * this.wounds.length)];
      w.rate += rate; return w;
    }
    const w = { bone, s, phi, rate, arterial, acc: 0, age: 0, chunk: !!opts.chunk, pt: opts.pt, from: opts.from, stump: !!opts.stump, bandaged: false };
    if (!w.stump && !w.chunk && bone && bone.kind !== 'head') { w.runT = rand(0.05, 0.4); w.nRuns = 0; }
    // now and then a wound (more often an artery) keeps pumping out a jet for a while
    if (!this.isPlayer && !w.chunk && Math.random() < (arterial ? 0.6 : 0.3)) { w.sprayT0 = w.sprayT = rand(2, 8); w.sph = Math.random() * 3; w.sacc = 0; }
    let m;
    if (w.stump) { m = new THREE.Mesh(this.woundGeo, this.stumpMat); const r = 0.05 * this.sc; m.scale.set(r, r, r); }
    else {
      // a bullet hole: just the flat torn hole, laid on the skin
      m = new THREE.Object3D();
      const d = (arterial ? 0.075 : 0.06) * this.sc * (0.85 + Math.random() * 0.3);
      const h = new THREE.Mesh(Character.holeGeo, Character.holeMat);
      h.scale.set(d, d, d); h.rotation.z = Math.random() * Math.PI * 2; h.renderOrder = 2;
      m.add(h); w.hole = h;
    }
    this.game.scene.add(m);
    w.mesh = m;
    this.wounds.push(w);
    // an artery opening (or a limb coming off): the gush of it
    if ((arterial || w.stump) && !w.chunk && !(this.isPlayer && this.alive) && !this.bloodOut?.hushed(this)) this.game.audio.gush?.(this.pelvis, w.stump ? 1 : 0.7, this.game.bloodGround?.(this.pelvis));
    return w;
  }

  // where this body's own blood goes: nowhere for the player in first person (sprays from your own
  // wounds would only fill the camera), the blood system otherwise
  get bloodOut() { return this.isPlayer && this.game.fp && this.alive ? NO_BLOOD : this.game.blood; }

  totalBleedRate() { let r = 0; for (const w of this.wounds) if (!w.chunk && !w.bandaged) r += w.rate; return r; }
  worstWound() { let b = null; for (const w of this.wounds) if (!w.chunk && !w.bandaged && (!b || w.rate > b.rate)) b = w; return b; }

  bleed(dt) {
    const blood = this.bloodOut, env = this.game.env; if (blood) blood.src = this;
    const pressure = this.alive ? clamp(this.blood / this.bloodMax, 0, 1) * (0.6 + this.hr / 180) : 0;
    const pos = this._wp || (this._wp = new THREE.Vector3()), n = this._wn || (this._wn = new THREE.Vector3());
    const pv = this._pv || (this._pv = new THREE.Vector3());
    this.frame();
    let jetSnd = 0;   // how hard it's spraying a stream right now (0..1), for the sound of it (see main)
    for (const w of this.wounds) {
      w.age += dt;
      this.woundPos(w, pos, n);
      if (w.bandaged) continue;
      // some wounds keep spraying for a few seconds whatever else is going on (dead or alive):
      // a pulsing jet that weakens as it runs out
      if (w.sprayT > 0) {
        w.sprayT -= dt;
        const f = Math.max(0, w.sprayT / w.sprayT0);
        jetSnd = Math.max(jetSnd, 0.3 + 0.7 * f);
        w.sph += dt * (this.alive ? 7.5 : 5.5);
        const beat = Math.max(0, Math.sin(w.sph)) ** 2;
        const sp = (0.9 + 4.4 * beat) * (0.3 + 0.7 * f);
        (w.pt || w.bone.a).vel(pv);
        // (flung through the air: nothing let go until it's come down, or the drops hang where it
        // passed, in streaks across the sky)
        const flung = pv.length() > 6;
        clampV(pv);
        w.sacc = flung ? 0 : w.sacc + dt * 150 * (0.25 + 0.75 * beat);
        if (flung) w.sjet = null;
        while (w.sacc >= 1) {
          w.sacc -= 1;
          w.sjet = blood.feed(w.sjet, pos.x, pos.y, pos.z, n.x * sp + pv.x * 0.8, n.y * sp + pv.y * 0.8 + 0.15, n.z * sp + pv.z * 0.8, 0.024 * (0.55 + 0.45 * f));
        }
        if (pv.length() < 4.9 && Math.random() < dt * 6 * beat) blood.emit(pos.x, pos.y, pos.z, n.x * sp + rand(-0.5, 0.5), n.y * sp + rand(-0.1, 0.4), n.z * sp + rand(-0.5, 0.5), rand(0.014, 0.024));
      }
      // blood welling out runs down the skin: a fresh run every few seconds while it bleeds
      if (w.runT !== undefined && blood !== NO_BLOOD && w.rate > 0.0008 && w.nRuns < 3 && (w.runT -= dt) <= 0) {
        w.runT = rand(1.5, 4); w.nRuns++;
        if (this.bloodRuns.length >= 30) this.bloodRuns.shift();
        this.bloodRuns.push({ bone: w.bone, s: w.s, phi: w.phi + rand(-0.15, 0.15), pts: [[w.s, w.phi]], trav: 0, vol: rand(0.25, 0.6) * (w.arterial ? 1.5 : 1), v: rand(0.035, 0.07), w: rand(0.011, 0.017) * this.sc, drip: false, dripT: 0 });
      }
      // clotting
      const tau = (w.chunk ? 5 : w.stump ? 70 : w.arterial ? 80 : 26) * (this.isPlayer && this.alive ? 0.35 : 1);   // the player's wounds spray a while, then close (no bleed-out)
      w.rate *= Math.exp(-dt / tau);
      if (w.rate < 0.0006) continue;
      let flow, speed;
      if (w.chunk) { flow = w.rate; speed = 0.5; }
      else if (this.alive) {
        const beat = w.arterial ? 0.25 + 1.9 * this.pulse : 1;
        flow = w.rate * pressure * beat;
        // every wound spurts with the heartbeat, arteries hard
        speed = (w.arterial ? 0.8 + 5.2 * this.pulse : 0.7 + 1.5 * this.pulse) * pressure;
      } else {
        flow = w.rate * 0.5 * Math.exp(-this.stateTime / 40); // a fresh corpse keeps pouring, then oozes
        speed = 0.05;
      }
      const vol = flow * dt;
      if (!w.chunk && !this.isPlayer) this.blood = Math.max(0, this.blood - vol);
      // clothes soak
      const bp = w.pt ? w.pt : w.bone.a; bp.blood = Math.min(1, bp.blood + vol * 18);
      if (w.bone && w.bone.b) w.bone.b.blood = Math.min(1, w.bone.b.blood + vol * 10);
      // body velocity at the wound
      (w.pt || w.bone.a).vel(pv);
      // (a jolt in the ragdoll's solver reads as a huge speed for a step: blood isn't flung off by it)
      // (and a body flying through the air lets go of nothing till it's down: drops left behind at
      // five metres a second hung where it passed, in streaks high over the ground)
      { const l = pv.length(); if (l > 6) { w.acc = 0; w.jet = null; continue; } if (l > 5) pv.multiplyScalar(5 / l); }
      const nearFloor = pos.y < 0.45 + (env.terrain ? env.groundAt(pos.x, pos.z, pos.y + 0.1) : 0);
      if (nearFloor && speed < 1.2) {
        // pours onto the floor: most of it goes straight into a pool
        // (all of it: drops let go a hand's width over their own pool hung there as specks)
        blood.deposit(pos.x + n.x * 0.05, pos.z + n.z * 0.05, vol * 1.5, pos.y);
      } else w.acc += vol;
      const per = 0.0012;
      // no wound goes quiet while it's open: at least a droplet every few hundredths of a second
      if (this.alive && !nearFloor && (w.spurtT = (w.spurtT ?? 0) - dt) <= 0) { w.spurtT = rand(0.03, 0.07); w.acc = Math.max(w.acc, per * 1.01); }
      // an artery squirts audibly with each beat
      // (now and then a beat is heard, not every one)
      if (w.arterial && this.pulse > 0.6 && !w.squirted) { w.squirted = true; if (!(this.isPlayer && this.alive) && !blood?.hushed(this) && Math.random() < 0.35) this.game.audio.play('spurt', 0.5 + 0.5 * this.pulse, pos, this.game.bloodGround?.(pos)); } else if (this.pulse < 0.3) w.squirted = false;
      let guard = 0;
      // a pumping artery shoots a stream (with the odd loose droplet), the rest drips and dribbles
      const jetting = w.arterial && this.alive && speed > 1.6 && !nearFloor;
      if (jetting) {
        jetSnd = Math.max(jetSnd, Math.min(1, speed / 5));
        while (w.acc > per * 0.5 && guard++ < 40) {
          w.acc -= per * 0.5;
          w.jet = blood.feed(w.jet, pos.x, pos.y, pos.z, n.x * speed + pv.x * 0.8, n.y * speed + pv.y * 0.8 + 0.1, n.z * speed + pv.z * 0.8, 0.026);
          if (Math.random() < 0.15) blood.emit(pos.x, pos.y, pos.z, n.x * speed + rand(-0.4, 0.4), n.y * speed + rand(-0.1, 0.3), n.z * speed + rand(-0.4, 0.4), rand(0.014, 0.026));
        }
      }
      while (w.acc > per && guard++ < 40) {
        w.acc -= per;
        const jitter = 0.25 + speed * 0.12;
        blood.emit(pos.x, pos.y, pos.z,
          n.x * speed + pv.x * 0.8 + rand(-jitter, jitter) * 0.4,
          n.y * speed + pv.y * 0.8 + rand(-0.1, 0.25),
          n.z * speed + pv.z * 0.8 + rand(-jitter, jitter) * 0.4,
          rand(0.018, w.arterial ? 0.034 : 0.026));
      }
    }
    this.jetSnd = jetSnd;
    if (this.bloodRuns.length) this.updateBloodRuns(dt, blood);
  }

  // a point on a bone's skin: s along it (0 at a, 1 at b), phi round it; out: position, normal
  // (and the bone's axis frame in _ax/_bx/_by)
  skinPoint(bone, s, phi, outPos, outN) {
    const ax = this._ax || (this._ax = new THREE.Vector3()), bx = this._bx || (this._bx = new THREE.Vector3()), by = this._by || (this._by = new THREE.Vector3());
    this.boneAxisFrame(bone, ax, bx, by);
    outN.copy(bx).multiplyScalar(Math.cos(phi)).addScaledVector(by, Math.sin(phi));
    const r = bone.kind === 'torso' ? 0.16 * this.sc : bone.r;
    return outPos.copy(bone.a.p).lerp(bone.b.p, s).addScaledVector(outN, r);
  }

  // Blood runs creep downhill over the skin (whichever way is down for that limb right now), cross
  // joints onto the next limb, and drip off whatever's lowest: a hanging hand, an elbow, a jaw
  updateBloodRuns(dt, blood) {
    if (this.bloodOut) this.bloodOut.src = this;
    const pos = this._rp || (this._rp = new THREE.Vector3()), n = this._rn || (this._rn = new THREE.Vector3());
    this.frame();
    for (let i = this.bloodRuns.length - 1; i >= 0; i--) {
      const R = this.bloodRuns[i];
      if (R.vol <= 0 || R.done) continue;
      const bone = R.bone;
      this.skinPoint(bone, R.s, R.phi, pos, n);
      const ax = this._ax, bx = this._bx, by = this._by;
      // gravity in the bone's terms: along it, and round it at this point
      const ga = -ax.y, gx = -bx.y, gy = -by.y;
      const c = Math.cos(R.phi), sn = Math.sin(R.phi);
      const gt = -sn * gx + c * gy, gn = c * gx + sn * gy;
      const L = Math.max(0.05, bone.a.p.distanceTo(bone.b.p)), r = bone.kind === 'torso' ? 0.16 * this.sc : bone.r;
      const atBottom = gn > 0.8 && Math.abs(gt) < 0.35 && Math.abs(ga) < 0.35;
      if (R.drip && !atBottom && !R.end) R.drip = false;
      if (!R.drip) {
        if (atBottom) R.drip = true;
        else {
          // (a little wobble, so it doesn't run dead straight)
          const v = R.v * (this.alive ? 1 : 0.8);
          const ds = v * ga / L * dt, dp = v * (gt + Math.sin(R.s * 40 + R.w * 900) * 0.15) / r * dt;
          R.s += ds; R.phi += dp;
          const step = Math.hypot(ds * L, dp * r);
          R.trav += step; R.vol -= step;
          if (R.trav > 0.012) { R.trav = 0; R.pts.push([Math.min(1, Math.max(0, R.s)), R.phi]); if (R.pts.length > 32) R.vol = 0; }
          if (R.s < 0 || R.s > 1) {
            // off the end of the bone: on to the next one through the joint if there is one
            const joint = R.s > 1 ? bone.b : bone.a;
            R.s = Math.min(1, Math.max(0, R.s)); R.pts.push([R.s, R.phi]);
            const next = this.bones.find(b => b !== bone && b.kind !== 'head' && (b.a === joint || b.b === joint) && !(bone.name === 'neck' && b.name === 'torso'));
            if (next && R.vol > 0.03) {
              const s0 = next.a === joint ? 0.02 : 0.98;
              this.skinPoint(next, s0, 0, pos, n);
              // start on the downhill side of the new limb
              const phi = Math.atan2(-this._by.y, -this._bx.y);
              R.done = true;
              if (this.bloodRuns.length < 40) this.bloodRuns.push({ bone: next, s: s0, phi, pts: [[s0, phi]], trav: 0, vol: R.vol, v: R.v, w: R.w * 0.92, drip: false, dripT: 0 });
              continue;
            }
            R.drip = true; R.end = true;
          }
        }
      }
      if (R.drip) {
        if ((R.dripT -= dt) <= 0) {
          R.dripT = rand(0.3, 0.9);
          this.skinPoint(bone, R.s, R.phi, pos, n);
          blood.emit(pos.x + n.x * 0.01, pos.y + n.y * 0.01 - 0.005, pos.z + n.z * 0.01, rand(-0.05, 0.05), -0.3, rand(-0.05, 0.05), rand(0.016, 0.024));
          R.vol -= 0.04;
        }
      }
    }
  }

  // draw the runs (at draw time, on the smoothed pose) into the blood system's trail mesh
  drawBloodRuns(blood) {
    const pos = this._dp || (this._dp = new THREE.Vector3()), n = this._dn || (this._dn = new THREE.Vector3()), prev = this._dq || (this._dq = new THREE.Vector3()), side = this._ds || (this._ds = new THREE.Vector3());
    const lift = 0.005 * this.sc;
    for (const R of this.bloodRuns) {
      const k = R.pts.length + (R.done ? 0 : 1);
      if (k < 2) continue;
      for (let j = 0; j < k; j++) {
        const [s, phi] = j < R.pts.length ? R.pts[j] : [Math.min(1, Math.max(0, R.s)), R.phi];
        this.skinPoint(R.bone, s, phi, pos, n);
        pos.addScaledVector(n, lift);
        // the run's direction here, and across it on the skin
        if (j === 0) { const [s1, p1] = j + 1 < R.pts.length ? R.pts[j + 1] : [R.s, R.phi]; this.skinPoint(R.bone, s1, p1, prev, side); prev.addScaledVector(side, lift); side.subVectors(prev, pos); }
        else side.subVectors(pos, prev);
        side.cross(n); if (side.lengthSq() < 1e-12) side.set(0, 1, 0); side.normalize();
        // thick at the wound, thinning out, with a bead at the tip
        const f = j / (k - 1), w = R.w * (j === k - 1 && !R.done ? 1.15 : 1 - 0.45 * f) * 0.5;
        blood.trailPoint(j === 0, pos, side, w);
        prev.copy(pos);
      }
    }
  }

  // ------------------------------------------------------------------ melee: any held weapon is a swept segment
  // Blades hit with their edge and can sink in; guns and blunt weapons bludgeon.
  meleeSweep(dt) {
    const w = this.weapon, ha = this.particles[P.RHA];
    if (ha.detached) return;
    const tip = _v.copy(ha.p).addScaledVector(this.gunDir, w.mesh[2] * 0.95);
    const base = _v2.copy(ha.p).addScaledVector(this.gunDir, w.mesh[2] * (w.invisible ? 0 : 0.25));
    if (!this.prevTip || dt <= 0) { this.prevTip = tip.clone(); return; }
    this.tipVel.subVectors(tip, this.prevTip).multiplyScalar(1 / dt);
    this.prevTip.copy(tip);
    for (const [k, t] of this.meleeHits) { if (t - dt <= 0) this.meleeHits.delete(k); else this.meleeHits.set(k, t - dt); }
    if (this.embed) return;
    const speed = this.tipVel.length();
    // a charged stun gun only has to touch: pressed into someone is enough
    const zap = w.stun && !(this.stunT > 0);
    if (!w.melee && !zap) return;   // (a gun swung into someone does nothing for now: no butt strokes till melee is redone)
    if (speed < (zap ? 0.6 : w.melee ? 3.2 : 4.5) || !this.alive || !this.conscious) return;
    const hit = sweepHit(base, tip, this.game.characters, (v) => v === this || this.meleeHits.has(v));
    if (!hit) return;
    const v = hit.char, dir = this.tipVel.clone().normalize();
    const point = new THREE.Vector3().copy(hit.bone.a.p).lerp(hit.bone.b.p, hit.t);
    const scale = clamp(speed / 9, 0.3, 1.6);
    let wpn = w.melee ? w : bashOf(w);
    // a blade cuts and carries on through; it only sinks in and stays on a real stab: driven
    // hard, point first
    const sharp = !wpn.blunt;
    const pointFirst = dir.dot(this.gunDir) > 0.6;
    const sinks = sharp && pointFirst && speed > 8.5 && !hit.bone.a.detached;
    if (sinks) wpn = stabOf(wpn); // a blade that sinks in carries the body with it instead of knocking it away
    this.meleeHits.set(v, 0.28);
    if (zap) {
      // the zap: they seize up and go down; the stun gun is spent until it charges again
      this.stunT = w.recharge;
      v.applyHit({ bone: hit.bone, s: hit.t, point, char: v }, dir, w, 0.3);
      v.tase(this.isPlayer ? 3.2 : 2.2, dir);
      this.game.audio.play('zap', 1, point);
      this.game.gunfire.spark(point, _v.copy(dir).negate(), 16, 1.2);
      if (this.isPlayer) this.game.msg?.('TASED');
      return;
    }
    const res = v.applyHit({ bone: hit.bone, s: hit.t, point, char: v }, dir, wpn, scale);
    this.game.onHit?.(this, v, { bone: hit.bone, point }, res);
    this.game.audio.play(wpn.blunt ? 'smack' : 'slash', Math.min(1.2, scale), point);
    if (wpn.blunt && hit.bone.region === 'head' && scale > 0.6) this.game.audio.play('bone', Math.min(1, scale), point);
    if (this.isPlayer) this.game.shake = Math.max(this.game.shake, 0.12 * scale);
    // a blade driven in hard enough stays in
    if (sinks && !res.severed) {
      // it holds a moment, then their weight slides them off it
      this.embed = { victim: v, bone: hit.bone, s: hit.t, L: Math.max(0.12, ha.p.distanceTo(point)), pull: 0, t: 0, hold: rand(0.8, 1.2) };
      this.game.audio.hit('stab', 0.8, point, v);
    } else if (!sharp) ha.addVel(-dir.x * speed * 0.25, -dir.y * speed * 0.25, -dir.z * speed * 0.25); // a blunt blow jars the arm
    else ha.addVel(-dir.x * speed * 0.04, -dir.y * speed * 0.04, -dir.z * speed * 0.04);          // a blade just drags a little
    // breakables: a hard enough blow shatters it down to its next stage
    if (w.shatter && speed > SHATTER_SPEED) this.shatterWeapon(point, dir);
  }

  shatterWeapon(point, dir) {
    const next = WEAPONS[this.weapon.shatter];
    if (!next) return;
    this.game.fx?.shards(point, dir, this.weapon.key === 'urinal' ? 11 : 8);
    this.game.audio.play('shatter', 1, point);
    const old = this.weapon.key;
    this.weapon = next; this.buildGun(); this.prevTip = null;
    if (this.isPlayer) this.game.onWeaponShatter?.(old, next.key);
  }

  // While a blade is stuck, hand and victim are tied together: you can drag them around by it.
  embedConstraint() {
    const e = this.embed, ha = this.particles[P.RHA];
    if (e.victim.removed || ha.detached || !this.hasGun || e.bone.a.detached !== e.bone.b.detached) { this.embed = null; return; }
    const A = _v.copy(e.bone.a.p).lerp(e.bone.b.p, e.s);
    const d = _v2.subVectors(A, ha.p);
    const len = d.length() || 1e-6;
    if (len <= e.L) return;
    const corr = (len - e.L) / len;
    ha.p.addScaledVector(d, corr * 0.3);
    e.bone.a.p.addScaledVector(d, -corr * 0.35 * (1 - e.s));
    e.bone.b.p.addScaledVector(d, -corr * 0.35 * e.s);
  }

  // Yank the hand far enough away from the wound and the blade tears free.
  checkPullOut(dt) {
    const e = this.embed, ha = this.particles[P.RHA];
    if (!e) return;
    const A = _v.copy(e.bone.a.p).lerp(e.bone.b.p, e.s);
    // only pulling back along the blade (or a violent sideways wrench) tears it free;
    // pushing in or moving sideways just drags the victim along with it
    const blade = _v2.subVectors(A, ha.p).normalize();
    const rel = _v3.subVectors(ha.t, ha.p);           // where the player wants the hand, relative to it
    const back = -rel.dot(blade);                      // drawing back along the blade
    const side = rel.addScaledVector(blade, back).length();
    const wantAway = back > 0.1 || side > 0.35 || !this.standing;
    e.pull = wantAway ? e.pull + dt : Math.max(0, e.pull - dt);
    e.t += dt;
    // pull it back and it comes free; leave it and they slide off it after a second anyway
    if (e.pull > 0.05 || e.t > e.hold) this.ripOut();
  }

  ripOut() {
    const e = this.embed; if (!e) return;
    this.embed = null;
    const A = new THREE.Vector3().copy(e.bone.a.p).lerp(e.bone.b.p, e.s);
    const out = new THREE.Vector3().subVectors(this.particles[P.RHA].p, A).normalize();
    pullOutGush(this.game, e.victim, e.bone, A, out);
    this.meleeHits.set(e.victim, 0.3);
  }

  // Let go of the weapon. Mid-swing, it keeps the blade's real velocity and spin: a throw.
  throwWeapon() {
    if (!this.hasGun || !this.weapon || this.weapon.invisible || !this.gunMesh) return null;
    const ha = this.particles[P.RHA];
    const stuck = this.embed;
    this.embed = null;
    this.hasGun = false;
    // the player's throw goes the way the mouse flung the hand (the physics hand is too noisy to trust)
    const mouse = this.isPlayer && this.handGoalVel && this.parA && this.parA[P.RHA] === -1;
    const gripV = mouse ? this.handGoalVel.clone() : ha.vel(new THREE.Vector3());
    const tipV = mouse ? this.tipGoalVel.clone() : this.tipVel.clone();
    const boost = this.isPlayer ? 1.35 : 1;
    gripV.z = 0; tipV.z = 0; // thrown things stay in the lane
    const prop = new Prop(this.game, this.weapon, this.gunMesh, ha.p, this.gunDir, gripV.multiplyScalar(boost), tipV.multiplyScalar(boost), this);
    if (this.weapon.magSize) prop.rounds = Math.max(0, this.mag | 0) + (this.isPlayer ? 0 : this.weapon.magSize);   // what's left in it, and their spare
    if (stuck) prop.stickInto(stuck.victim, stuck.bone, stuck.s);
    this.gunMesh = null;
    this.game.addProp(prop);
    return prop;
  }

  dropWeapon() {
    if (!this.hasGun) return;
    const ha = this.particles[P.RHA];
    if (ha.detached) { this.hasGun = false; return; } // stays in the severed hand
    this.tipVel.multiplyScalar(0.5);
    this.throwWeapon();
    this.hasGun = false;
  }

  // ------------------------------------------------------------------ getting shot
  // flat: test bones in the ray's own depth plane (side-on shots hit anyone they cross)
  raycast(o, d, L, flat = false) {
    let best = null;
    for (const bone of this.bones) {
      if (bone.gone) continue;
      let hit;
      const A = flat ? _ra.set(bone.a.p.x, bone.a.p.y, o.z) : bone.a.p, B = flat ? _rb.set(bone.b.p.x, bone.b.p.y, o.z) : bone.b.p;
      if (bone.kind === 'head') {
        hit = raySphere(o, d, L, A, bone.r * 1.08);
      } else hit = rayCapsule(o, d, L, A, B, bone.kind === 'torso' ? 0.175 * this.sc : bone.r);
      if (hit && (!best || hit.t < best.t)) best = { t: hit.t, s: hit.s, bone, char: this };
    }
    if (best) best.point = new THREE.Vector3().copy(o).addScaledVector(d, best.t);
    return best;
  }

  // dir: unit bullet direction. Returns {killed, severed}
  applyHit(hit, dir, wpn, dmgScale = 1) {
    if (this.god && !this.isPlayer) return;   // (the people who give you work: untouchable)
    if (this.bloodOut) this.bloodOut.src = this;
    const { bone, point } = hit;
    const blood = this.bloodOut;
    const region = bone.region;
    let dmg = wpn.dmg * dmgScale;
    // body armour: a plate front and back over the chest. A round that strikes it throws sparks and
    // rings the steel; most still punch through (the bigger the round, the likelier), but one that
    // doesn't is stopped there: a hard blow, no wound
    let plated = false, stopped = false;
    if (this.outfit?.vest && region === 'torso' && !wpn.blast && !wpn.melee && !wpn.blunt && (hit.s ?? 0.5) > 0.38) {
      const f = this.frame(), fb = Math.abs(dir.x * f.fwd.x + dir.y * f.fwd.y + dir.z * f.fwd.z);
      if (fb > 0.45) {   // (front or back: the sides are only the soft cummerbund)
        plated = true;
        const cal = wpn.dmg * (wpn.pellets > 1 ? 0.6 : 1) + 12 * (wpn.pen || 0);
        stopped = Math.random() > Math.max(0.12, Math.min(0.95, (cal - 9) / 40));   // (a pistol about half the time, a rifle nearly always, buckshot hardly ever)
        if (stopped) dmg *= 0.22;
        const G = this.game.gunfire, nrm = _v.copy(dir).negate();
        // a shower of sparks off the steel: a big fan of them back out of the plate, a hotter burst at
        // the strike, more the heavier the round
        if (G) { const n = Math.round((26 + Math.random() * 14) * Math.min(1.6, 0.7 + cal / 60)); G.spark(point, nrm, n, 1.5, 1.6); G.spark(point, nrm, 8, 0.6, 1); }
        if (!this.isPlayer) this.game.audio?.play('plate', 0.8, point);   // (not on you: your own plate taking one is felt, not heard)
      }
    }
    // a steel helmet: the dome over the top and sides of the head (not the face). Anything striking it
    // throws sparks; a round that comes in glancing skips off it and goes on along its bounce (a knock,
    // no wound), one that comes in square goes through
    let deflected = null;
    if (region === 'head' && this.headwear?.some(g => g.userData.steel) && !wpn.blast && !wpn.melee && !wpn.blunt) {
      const c = bone.a.p, nk = this.particles[P.NECK]?.p, f = this.frame();
      const n = _v.copy(point).sub(c).normalize(), up = nk ? new THREE.Vector3().copy(c).sub(nk).normalize() : new THREE.Vector3(0, 1, 0);
      const nu = n.dot(up), nf = n.x * f.fwd.x + n.y * f.fwd.y + n.z * f.fwd.z;
      if (nu > -0.05 && !(nf > 0.5 && nu < 0.45)) {
        const cal = wpn.dmg * (wpn.pellets > 1 ? 0.6 : 1) + 12 * (wpn.pen || 0);
        const dn = dir.dot(n), graze = 1 - Math.abs(dn);
        // (the shallower, the likelier it skips; a light round skips at steeper angles than a heavy one)
        const skip = graze > 0.82 - Math.min(0.3, 9 / Math.max(10, cal)) * 0.6 || (graze > 0.45 && Math.random() < 0.6 - cal / 120);
        const G = this.game.gunfire, nrm = n.clone();
        if (skip) {
          const r = new THREE.Vector3().copy(dir).addScaledVector(n, -2 * dn);
          r.x += (Math.random() - 0.5) * 0.12; r.y += (Math.random() - 0.5) * 0.12; r.z += (Math.random() - 0.5) * 0.12; r.normalize();
          if (r.dot(n) < 0.05) r.addScaledVector(n, 0.1 - r.dot(n)).normalize();
          deflected = r; stopped = true; dmg *= 0.08;
          // the sparks go off along the skip
          if (G) { G.spark(point, r.clone().add(n).normalize(), Math.round(18 * Math.min(1.6, 0.7 + cal / 60)), 1.6, 1.4); G.spark(point, nrm, 6, 0.6, 1); }
          this.game.audio?.play('ric', 0.9, point.clone());
        } else if (G) { const k = Math.round((20 + Math.random() * 10) * Math.min(1.6, 0.7 + cal / 60)); G.spark(point, nrm, k, 1.3, 1.4); G.spark(point, nrm, 6, 0.6, 1); }
        if (!this.isPlayer || skip) this.game.audio?.play('plate', skip ? 0.7 : 0.55, point);
      }
    }
    const mult = { head: this.isPlayer ? 1.3 : 2.2, neck: 1.6, torso: 1, larm: 0.8, rarm: 0.8, lleg: 0.85, rleg: 0.85 }[region];
    // enemies are bullet sponges to the body: the torso soaks most of it (heads stay one-shot,
    // limbs still break and come off), so fights last and bodies get thrown around longer
    this.game.onCombat?.();
    const sponge = !this.isPlayer && region === 'torso' && !wpn.blast ? BODY_SPONGE : 1;
    // the player: one health pool, and only blasts rock you (bullets and blows just mark you)
    const steady = this.isPlayer && !wpn.blast;
    if (!this.isPlayer) this.health[region] -= dmg * mult * sponge;
    const res = { killed: false, severed: null, region, plated, stopped, deflected };
    if (this.isPlayer && this.alive && !this.god) {
      this.hp -= this.game.absorbArmor ? this.game.absorbArmor(dmg * mult, region, wpn) : dmg * mult;
      if (this.hp <= 0) { this.kill(region === 'head' ? 'head' : wpn.blast ? 'blast' : 'torso'); res.killed = true; }
    }

    // impulse (J / m)
    const J = wpn.impulse * dmgScale * (steady ? 0.12 : 1);
    let s = hit.s ?? 0.5;
    if (bone.kind === 'head') s = 0;
    const a = bone.a, b = bone.b;
    const kick = (pt, f) => { if (f > 0) pt.addVel(dir.x * J * f / pt.mass * 6, (dir.y * J * f / pt.mass + 0.05 * J / pt.mass) * 6, dir.z * J * f / pt.mass * 6); };
    if (a === b) kick(a, 1); else { kick(a, 1 - s); kick(b, s); }
    if (bone.region === 'head' || !this.severed.has('head')) this.knockHeadwear(wpn.blast ? 'head' : region, bone.kind === 'torso' ? s : 0.5, wpn.blast ? dmg * 0.4 : J, dir);
    if (!a.detached) {
      // a little goes to the whole body so hits rock it
      for (const pt of this.particles) if (!pt.detached) pt.addVel(dir.x * J * 0.05, 0, dir.z * J * 0.05);
    }

    // wound geometry: angle around the bone where the round went in
    const ax = new THREE.Vector3(), bx = new THREE.Vector3(), by = new THREE.Vector3();
    this.frame();
    this.boneAxisFrame(bone, ax, bx, by);
    let ws = s, phi;
    if (bone.kind === 'head') {
      const nrm = _v.subVectors(point, bone.a.p).normalize();
      ws = (nrm.dot(ax) + 1) / 2; phi = Math.atan2(nrm.dot(by), nrm.dot(bx));
    } else {
      const c = _v.copy(bone.a.p).lerp(bone.b.p, s);
      const q = _v2.subVectors(point, c);
      phi = Math.atan2(q.dot(by), q.dot(bx));
    }
    if (!a.detached && !stopped) {   // (a round the plate stopped leaves no hole)
      const base = { head: 0.05, neck: 0.12, torso: 0.045, larm: 0.025, rarm: 0.025, lleg: 0.035, rleg: 0.035 }[region];
      const bodyWound = !this.isPlayer && region !== 'head' && region !== 'neck';
      let arterial = false, rate = base * (0.6 + dmg / 30) * (bodyWound ? BODY_BLEED : 1);
      if (region === 'neck' && Math.random() < 0.7) arterial = true;
      if (region === 'torso' && Math.random() < (this.isPlayer ? 0.14 : 0.08)) arterial = true;
      if ((bone.name === 'lThigh' || bone.name === 'rThigh') && Math.random() < 0.22) arterial = true; // femoral
      if ((region === 'larm' || region === 'rarm') && Math.random() < 0.08) arterial = true;
      if (arterial) rate *= 3.2;
      if (wpn.blunt) { arterial = false; rate *= 0.25; }
      const entry = this.addWound(bone, ws, phi, rate, arterial);
      // (a long gun: half the time the support hand stays on it; otherwise it grabs the wound a
      // moment and then goes back to the gun, eased over by the arm blend below)
      const longGun = this.hasGun && this.weapon?.twoHanded;
      if (this.alive && this.conscious && !steady && (!longGun || Math.random() < 0.5)) { this.clutch = entry; this.clutchTime = longGun ? 0.7 + Math.random() * 0.5 : 1.4; }
      // exit wound for through-and-through shots
      if (!wpn.blunt && (wpn.pen > 0 || dmg >= 22 || region === 'larm' || region === 'rarm' || region === 'neck')) {
        this.addWound(bone, bone.kind === 'head' ? 1 - ws : ws, phi + Math.PI, rate * 0.7, arterial);
        const exitP = _v3.copy(point).addScaledVector(dir, bone.kind === 'torso' ? 0.3 : bone.r * 2);
        // a jet out the back, with some spatter and mist around it
        blood.jet(exitP, dir, 6 + dmg * 0.07, 0.14 + Math.min(0.2, dmg * 0.003), 0.03, 0.12);
        blood.spray(exitP, dir, Math.floor(8 + dmg * 0.35), 7 + dmg * 0.08, 0.22, 0.024);
        blood.spray(exitP, dir, Math.floor(10 + dmg * 0.3), 11 + dmg * 0.1, 0.35, 0.011);   // fine mist out the back
      }
    }
    // back-spatter at the entry
    if (!stopped) blood.spray(point, _v.copy(dir).negate(), wpn.blunt ? 5 : 8, 2.4, 0.6, 0.02);
    if (!wpn.blunt && !stopped) { _v.copy(dir).negate(); _v.y += 0.5; blood.jet(point, _v.normalize(), 2.6, 0.1, 0.018, 0.2); blood.spray(point, _v, 5, 3.5, 0.5, 0.014); }   // a spurt back out of the entry
    if (region === 'head' && !stopped) { blood.jet(point, dir, 8, 0.3, 0.034, 0.15); blood.spray(point, dir, 18, 8.5, 0.35, 0.026); blood.spray(point, dir, 16, 12, 0.5, 0.012); }

    if (this.alive && !steady) {
      const rk = region === 'lleg' || region === 'rleg' ? 1.5 : region === 'head' || region === 'neck' ? 1.3 : region === 'larm' || region === 'rarm' ? 0.55 : 1;
      this.disturb(1.0 + Math.min(1.5, dmg * 0.02), clamp(dmg / 70, 0.12, 0.7) * rk * (wpn.blast ? 1.6 : 1));
      // halfway up off the ground: a hit puts them back down
      if (this.state === 'getup' && dmg > 8) this.fall(dir, 'hit');
      this.shock += dmg * (region === 'torso' || region === 'head' ? 1.0 : 0.65);
      this.hitStun = Math.max(this.hitStun, 0.12 + dmg * 0.007);
      this.fallDir.copy(dir);
    }
    // consequences
    if (!a.detached && !this.isPlayer) {
      if (region === 'head' && this.health.head <= 0) { this.kill('head'); res.killed = true; }
      if (region === 'neck' && this.health.neck <= -30) { this.kill('neck'); res.killed = true; }
      if (region === 'torso' && this.health.torso <= -40) { this.kill('torso'); res.killed = true; }
      if (region === 'lleg' && this.health.lleg <= 0) this.legOut[0] = true;
      if (region === 'rleg' && this.health.rleg <= 0) this.legOut[1] = true;
      if (region === 'larm' && this.health.larm <= 0) this.armOut[0] = true;
      if (region === 'rarm' && this.health.rarm <= 0) { this.armOut[1] = true; this.dropWeapon(); }
      // dismemberment
      if (wpn.sever > 0 && dmg >= 9 && !stopped) {
        const lim = bone.kind === 'head' || bone.name === 'neck' ? (wpn.melee ? -30 : -45) : -12;
        if (this.health[region] <= lim && Math.random() < wpn.sever) { res.severed = this.severBone(bone, dir); if (res.severed) this.game.audio.hit('gib', 1, point, this); }
      }
    }
    if (this.alive && this.standing && !steady) {
      const big = J * dmgScale > 18 || this.shock > (this.isPlayer ? 95 : 125 * this.style.hp);
      if (big) this.fall(dir, 'hit');
      else this.addStumble(dir, dmg, region);
    }
    return res;
  }

  severBone(bone, dir) {
    if (this.bloodOut) this.bloodOut.src = this;
    const p = this.particles;
    const map = {
      lForearm: [P.LEL, [P.LHA], P.LSH], lUpperArm: [P.LSH, [P.LEL, P.LHA], P.NECK],
      rForearm: [P.REL, [P.RHA], P.RSH], rUpperArm: [P.RSH, [P.REL, P.RHA], P.NECK],
      lShin: [P.LKN, [P.LFT], P.LHIP], lThigh: [P.LHIP, [P.LKN, P.LFT], P.PELV],
      rShin: [P.RKN, [P.RFT], P.RHIP], rThigh: [P.RHIP, [P.RKN, P.RFT], P.PELV],
      neck: [P.NECK, [P.HEAD], P.PELV], head: [P.NECK, [P.HEAD], P.PELV],
    }[bone.name];
    if (!map) return null;
    const [ji, childIdx, parentIdx] = map;
    const joint = p[ji];
    const child = new Set(childIdx.map(i => p[i]));
    if ([...child].some(c => c.detached)) return null;
    // duplicate the joint particle for the severed piece
    const np = new Particle(joint.p.x, joint.p.y, joint.p.z, joint.mass * 0.3, joint.r * 0.8);
    np.o.copy(joint.o); np.detached = true; np.idx = -1; np.blood = 1;
    p.push(np);
    child.add(np);
    for (const c of child) { c.detached = true; c.k = 0; c.blood = Math.max(c.blood, 0.5); }
    // rewire constraints
    this.constraints = this.constraints.filter(c => {
      const aIn = child.has(c.a), bIn = child.has(c.b);
      if (c.a === joint && bIn) { c.a = np; return true; }
      if (c.b === joint && aIn) { c.b = np; return true; }
      if (aIn !== bIn) return false; // ties between piece and body
      return true;
    });
    for (const b of this.bones) {
      if (b.a === joint && child.has(b.b)) b.a = np;
      if (b.b === joint && child.has(b.a)) b.b = np;
    }
    if (bone.name === 'neck' || bone.name === 'head') this.headRef = np;
    const firstChild = p[childIdx[0]];
    const names = { lForearm: ['lForearm'], lUpperArm: ['lUpperArm', 'lForearm'], rForearm: ['rForearm'], rUpperArm: ['rUpperArm', 'rForearm'],
      lShin: ['lShin'], lThigh: ['lThigh', 'lShin'], rShin: ['rShin'], rThigh: ['rThigh', 'rShin'], neck: ['neck', 'head'], head: ['neck', 'head'] }[bone.name];
    for (const n of names) this.severed.add(n);
    // fling the piece
    for (const c of child) c.addVel(dir.x * 4 + rand(-1, 1), 2 + rand(0, 2), dir.z * 4 + rand(-1, 1));
    // stumps: the body one pumps, the piece dribbles
    const bodyStump = this.addWound(null, 0, 0, bone.name === 'neck' || bone.name === 'head' ? 0.55 : 0.3, true, { pt: joint, from: p[parentIdx], stump: true });
    this.addWound(null, 0, 0, 0.06, false, { pt: np, from: firstChild, stump: true, chunk: true });
    const blood = this.bloodOut;
    // the stump gushes in pulses, riding the body as it falls; the piece throws out a gout
    blood.jet(joint.p, _v.subVectors(joint.p, p[parentIdx].p).normalize(), 5.5, 1.6, 0.04, 0.18, { pt: joint, from: p[parentIdx] }, 1);
    blood.spray(joint.p, _v, 28, 5.5, 0.6, 0.028);
    const head = bone.name === 'neck' || bone.name === 'head';
    if (head) this.shatterHead(dir, child);   // (a head doesn't come off whole: it bursts)
    else { blood.jet(np.p, dir, 3.8, 0.25, 0.03, 0.25, { pt: np, from: firstChild }); blood.spray(np.p, dir, 16, 4.5, 0.7, 0.024); }
    void bodyStump;
    if (bone.region === 'larm') this.armOut[0] = true;
    if (bone.region === 'rarm') { this.armOut[1] = true; this.hasGun = false; }
    if (bone.region === 'lleg') this.legOut[0] = true;
    if (bone.region === 'rleg') this.legOut[1] = true;
    if (bone.name === 'neck' || bone.name === 'head') this.kill('decapitated');
    else if (this.alive) { this.shock += 80; if (this.standing) this.fall(dir, 'sever'); }
    this.game.onSever?.(this, bone.name);
    return bone.name;
  }

  // ------------------------------------------------------------------ weapon handling
  muzzle(outPos, outDir) {
    const ha = this.particles[P.RHA];
    outDir.copy(this.gunDir);
    return outPos.copy(ha.p).addScaledVector(outDir, (this.weapon?.mesh[2] || 0.2) * 0.85);
  }

  canFire() { return !this.reload && !(this.armB && this.armB[1].b < 0.75) && !(this.stumble && this.stumble.str > 0.8 && !this.isPlayer) && this.hasGun && this.cooldown <= 0 && this.alive && this.conscious && this.shockT <= 0 && !this.armOut[1] && (this.standing || this.downPlan === 'shoot') && (!this.weapon.spinup || this.spin >= 1); }

  // ------------------------------------------------------------------ rendering
  // worn on the neck or shoulders (or flagged as chest gear): hidden with the trunk in first person
  upperPiece(m) {
    const u = m.userData;
    if (u.upperK === undefined) {
      const p = this.particles, ps = u.parts || [];
      u.upperK = !!u.upper || ps.includes(p[P.NECK]) || (ps.length === 1 && (ps[0] === p[P.LSH] || ps[0] === p[P.RSH]));
    }
    return u.upperK;
  }
  // hands, cuffs, elbow joints and arm bands: the arm pieces that aren't bones
  armPiece(m) {
    const ps = m.userData.parts, p = this.particles;
    if (!ps || !ps.length) return false;
    const armP = (q) => q === p[P.LEL] || q === p[P.REL] || q === p[P.LHA] || q === p[P.RHA];
    return ps.every(q => armP(q) || q === p[P.LSH] || q === p[P.RSH]) && ps.some(armP);
  }
  elbowPiece(m) { const ps = m.userData.parts; return !!ps && ps.length === 1 && (ps[0] === this.particles[P.LEL] || ps[0] === this.particles[P.REL]); }
  sync() {
    if (this.removed) return;
    const f = this.frame();
    const p = this.particles;
    // wound marks ride on the body (placed here, at draw time, so they move with the smoothed pose)
    const fpBody = this.isPlayer && this.game.fp && this.alive && !this.game.thirdPerson;
    if (this.wounds.length) { const wp = this._wsp || (this._wsp = new THREE.Vector3()), wn = this._wsn || (this._wsn = new THREE.Vector3()); for (const w of this.wounds) if (w.mesh) {
      this.woundPos(w, wp, wn); w.mesh.position.copy(wp); w.mesh.visible = !fpBody;
      // the hole faces out of the body, sitting just proud of the skin
      if (w.hole && wn.lengthSq() > 1e-6) { w.mesh.quaternion.setFromUnitVectors(_zAx, wn); w.mesh.position.addScaledVector(wn, 0.006 * this.sc); }
    } }
    if (this.bloodRuns.length && !fpBody) this.drawBloodRuns(this.game.blood);
    // first person: only your arms are drawn (and the gun in them); the rest of the body would
    // only crowd the camera. (Looking well down, even the upper arms go: they start beside the eye.)
    for (const e of this.meshes) {
      const { m, bone } = e;
      if (bone?.gone) { m.visible = false; continue; }   // (a head that's been blown apart)
      if (fpBody) {
        const arm = bone ? bone.region === 'larm' || bone.region === 'rarm' : this.armPiece(m);
        const upper = bone ? bone.name === 'lUpperArm' || bone.name === 'rUpperArm' : this.elbowPiece(m);
        m.visible = arm;
      } else if (!m.visible) m.visible = true;
      let bl = 0;
      if (bone) {
        if (bone.kind === 'head') {
          const up = _v.subVectors(bone.a.p, this.headRef.p).normalize();
          const fw = _v2.copy(f.fwd).addScaledVector(up, -f.fwd.dot(up)).normalize();
          const lf = _v3.crossVectors(up, fw);
          setBasis(m, lf, up, fw);
          m.scale.set(1, 1.18, 1.06);
          m.position.copy(bone.a.p);
          bl = bone.a.blood;
        } else if (bone.kind === 'torso') {
          setBasis(m, f.left, f.up, f.fwd);
          m.scale.set(1.25, 1, 0.78);
          m.position.copy(bone.a.p).lerp(bone.b.p, 0.5).addScaledVector(f.up, -0.02);
          bl = (bone.a.blood + bone.b.blood + p[P.LSH].blood + p[P.RSH].blood) / 4;
        } else {
          orientSegment(m, bone.a.p, bone.b.p, 0.5, f);
          bl = (bone.a.blood + bone.b.blood) / 2;
        }
      } else {
        e.update(m, f);
        const parts = m.userData.parts;
        if (parts) { for (const q of parts) bl += q.blood; bl /= parts.length; }
      }
      if (fpBody) bl = 0;   // (no blood soaked into your own arms in first person: it's right in your face)
      if (e.base) { m.material.color.copy(e.base).lerp(BLOOD_COL, Math.min(0.88, bl * 1.1)); if (this.charred > 0) m.material.color.lerp(CHAR_COL, this.charred * 0.88); }
    }
    if (this.visor && !this.alive) this.visor.material.emissiveIntensity = Math.max(0, this.visor.material.emissiveIntensity - 0.02);
    // weapon (put away while riding)
    if (this.gunMesh) this.gunMesh.visible = !this.seat && !(this.isPlayer && this.swim);   // (swimming in deep water: no gun up, you're stroking)
    if (this.gunMesh && !this.seat) {
      {
        const ha = p[P.RHA], el = p[P.REL], arena = this.game.env.arena;
        if (this.isPlayer && this.game.fp && this.alive && !this.game.thirdPerson && this.fpAim && this.state === 'active' && this.hasGun && !ha.detached) {
          // first person: the view model's own aim (the arms are posed from it too; see Game.fpPose)
          this.gunDir.copy(this.fpAim);
        } else if (this.state === 'active' && this.aiming && this.hasGun && !this.weapon.melee && !ha.detached) {
          _v.subVectors(this.aimPoint, ha.p).normalize();
          // blend with actual forearm so a staggered arm throws the aim off
          _v2.subVectors(ha.p, el.p).normalize();
          const wild = clamp(this.hitStun / 0.25 + (this.staggerTime > 0 ? 0.6 : 0), 0, 1);
          this.gunDir.copy(_v).lerp(_v2, wild * 0.7).normalize();
        } else if (this.embed && !ha.detached) {
          // stuck in someone: the blade runs from the hand through the anchor point
          const e = this.embed;
          this.gunDir.copy(e.bone.a.p).lerp(e.bone.b.p, e.s).sub(ha.p); if (!arena) this.gunDir.z = 0; this.gunDir.normalize();
        } else if (this.weapon.melee && !ha.detached) {
          const sh = this.particles[P.RSH].p;
          _v.subVectors(ha.p, sh); if (!arena) _v.z = 0; _v.normalize();
          _v2.subVectors(this.aimPoint, ha.p); if (!arena) _v2.z = 0;
          if (this.standing && this.aiming && _v2.lengthSq() > 0.02) _v.lerp(_v2.normalize(), 0.5);
          else { _v2.subVectors(ha.p, el.p); if (!arena) _v2.z = 0; _v.lerp(_v2.normalize(), 0.5); }
          if (_v.lengthSq() < 1e-6) _v.set(Math.sin(this.heading), 0, 0);
          this.gunDir.copy(_v).normalize();
        } else if (this.downPlan === 'shoot' && this.state === 'down') {
          _v.subVectors(this.aimPoint, ha.p).normalize();
          _v2.subVectors(ha.p, el.p).normalize();
          this.gunDir.copy(_v).lerp(_v2, 0.5).normalize();
        } else this.gunDir.subVectors(ha.p, el.p).normalize();
        // side-on, the weapon only ever points around the body in the screen plane
        if (!arena) this.gunDir.z = 0;
        if (this.gunDir.lengthSq() < 1e-6) this.gunDir.set(Math.sin(this.heading) || 1, 0, 0);
        this.gunDir.normalize();
        let up;
        if (arena) {
          // in the round: the top of the gun is up (world up, square to the barrel)
          up = _v.set(0, 1, 0).addScaledVector(this.gunDir, -this.gunDir.y);
          if (up.lengthSq() < 1e-4) up.set(Math.sin(this.heading), 0, Math.cos(this.heading));
          up.normalize();
          if (this.isPlayer && this.fpRoll && this.game.fp) up.applyAxisAngle(this.gunDir, this.fpRoll);   // canted over for a reload
        } else {
          up = _v.set(-this.gunDir.y, this.gunDir.x, 0); // weapon's top stays in the plane (flat faces the camera)
          // the top of a gun is up relative to the way you face: reach back behind you and it's upside down
          if (!this.weapon.melee && Math.sin(this.heading) < 0) up.negate();
        }
        // Matrix4.lookAt makes +z point from target to eye, so this aims +z along gunDir
        _m.lookAt(this.gunDir, _v2.set(0, 0, 0), up);
        this.gunMesh.quaternion.setFromRotationMatrix(_m);
        this.gunMesh.position.copy(ha.p);
        const ud = this.gunMesh.userData;
        if (ud.spin) ud.spin.rotation.z += this.spin * 0.9;
        if (ud.warhead) ud.warhead.visible = this.cooldown <= 0.05;
      }
    }
    if (this.rope && this.ropeChain) this.updateRopeChain(1 / 60);
    if (this.jetpack) {
      setBasis(this.jetpack, f.left, f.up, f.fwd);
      this.jetpack.position.copy(this.particles[P.NECK].p).lerp(this.particles[P.PELV].p, 0.38).addScaledVector(f.fwd, -0.17 * this.sc);
    }
  }

  setJetOn(on) {
    if (!this.jetpack || this.state !== 'active') on = false;
    if (on === this.jetOn) return;
    this.jetOn = on;
    this.game.audio.play(on ? 'ignite' : 'switch', on ? 0.5 : 0.4, this.root);
  }
  setJetpack(on) {
    if (!on) { this.jetOn = false; }
    if (!on) { if (this.jetpack) this.game.scene.remove(this.jetpack); this.jetpack = null; return; }
    if (this.jetpack) return;
    const g = new THREE.Group(), sc = this.sc;
    const metal = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.35, metalness: 0.7 });
    const red = new THREE.MeshStandardMaterial({ color: 0xa3221c, roughness: 0.5, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.5, metalness: 0.5 });
    for (const sx of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.06 * sc, 0.26 * sc, 4, 12), red);
      tank.position.set(sx * 0.08 * sc, 0, 0); tank.castShadow = true; g.add(tank);
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * sc, 0.05 * sc, 0.08 * sc, 10), dark);
      noz.position.set(sx * 0.08 * sc, -0.22 * sc, 0); g.add(noz);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22 * sc, 0.3 * sc, 0.04 * sc), metal);
    frame.position.z = 0.06 * sc; g.add(frame);
    this.jetpack = g; this.game.scene.add(g);
  }

  // exhaust from both nozzles, straight down the body's axis
  jetFx(dt) {
    const fx = this.game.fx; if (!fx || !this.jetpack) return;
    const f = this.frame();
    for (const sx of [-1, 1]) {
      const at = _v.copy(this.jetpack.position).addScaledVector(f.left, sx * 0.08 * this.sc).addScaledVector(f.up, -0.27 * this.sc);
      const v = _v2.copy(f.up).multiplyScalar(-rand(4, 6)).add(_v3.set(rand(-0.4, 0.4), 0, 0));
      fx.flameAt(at, v, rand(0.12, 0.22), 0.11);
      if (Math.random() < 0.35) fx.smokeAt(at, _v3.copy(v).multiplyScalar(0.3), 1, 0.2, 0.4);
    }
    // the exhaust scorches and burns whoever is underneath
    const below = _v.copy(this.jetpack.position); below.y -= 0.8;
    for (const o of this.game.characters) if (o !== this && !o.removed && Math.abs(o.pelvis.x - below.x) < 0.4 && o.particles[P.HEAD].p.y > below.y - 0.4 && o.particles[P.HEAD].p.y < this.jetpack.position.y) o.ignite(dt * 0.6);
    if (Math.random() < dt * 4) this.game.audio.play('jet', 0.5, this.pelvis);
  }
}

// A loose weapon: two particles (grip, tip) and a stick. Thrown ones hit people: blades that
// arrive point-first stick into bodies, walls and floors; everything else bludgeons and bounces.
export class Prop {
  constructor(game, weapon, mesh, at, dir, gripVel, tipVel, thrower) {
    this.game = game; this.weapon = weapon; this.mesh = mesh; this.thrower = thrower; this.age = 0;
    const len = this.len = weapon.mesh[2];
    this.a = new Particle(at.x, at.y, at.z, 1.2, 0.04);
    this.b = new Particle(at.x + dir.x * len, at.y + dir.y * len, at.z + dir.z * len, 0.8, 0.04);
    this.a.friction = this.b.friction = 0.35;
    if (gripVel) this.a.addVel(gripVel.x, gripVel.y, gripVel.z);
    if (tipVel) this.b.addVel(tipVel.x, tipVel.y, tipVel.z);
    this.c = new Constraint(this.a, this.b, len);
    this.parts = [this.a, this.b];
    this.stuck = null;
    this.sharp = !!weapon.melee && !weapon.blunt;
    this.hitCool = new Map();
  }
  speed() { return Math.max(this.a.vel(_v).length(), this.b.vel(_v).length()); }
  stickInto(victim, bone, s) {
    const ax = new THREE.Vector3(), bx = new THREE.Vector3(), by = new THREE.Vector3();
    victim.frame(); victim.boneAxisFrame(bone, ax, bx, by);
    const d = _v.subVectors(this.b.p, this.a.p).normalize();
    this.stuck = { kind: 'body', victim, bone, s, l: [d.dot(ax), d.dot(bx), d.dot(by)], depth: 0.1 + Math.random() * 0.08 };
  }
  substep(env) {
    if (this.stuck || this.float) return;   // floating map pickups are held by the game
    // breakables: how much speed the world itself takes away on contact (not the stick's own spin)
    const brk = !!this.weapon.shatter;
    let impact = 0;
    integrate(this.parts, 0.997);
    const fast = this.sharp && this.b.vel(_v).length() > 5;
    for (let i = 0; i < 3; i++) {
      this.c.solve();
      if (brk) _v3.copy(this.a.p);
      env.collideParticle(this.a);
      if (brk) impact = Math.max(impact, _v3.distanceTo(this.a.p) / H);
      const before = _v3.copy(this.b.p);
      env.collideParticle(this.b);
      if (brk) impact = Math.max(impact, before.distanceTo(this.b.p) / H);
      // a blade that hits a surface point-first at speed sinks in and stays
      if (fast && !this.stuck && before.distanceToSquared(this.b.p) > 1e-10) {
        const along = _v.subVectors(this.b.p, this.a.p).normalize();
        const push = _v2.subVectors(this.b.p, before).normalize();
        if (along.dot(push) < -0.5) {
          this.b.p.copy(before).addScaledVector(push, 0).addScaledVector(along, 0); // tip stays embedded where it struck
          this.a.p.copy(this.b.p).addScaledVector(along, -this.len);
          this.stuck = { kind: 'env' };
          this.game.audio.play('stab', 0.6, this.b.p);
        }
      }
    }
    if (this.stuck) { this.a.o.copy(this.a.p); this.b.o.copy(this.b.p); }
    if (impact > SHATTER_SPEED && !this.pendingShatter) this.pendingShatter = this.b.p.y < this.a.p.y ? this.b.p.clone() : this.a.p.clone();
  }
  // break down to the next stage in flight: new mesh, shorter stick, same motion
  shatter(point, dir) {
    const next = WEAPONS[this.weapon.shatter];
    if (!next) return;
    this.game.fx?.shards(point, dir, this.weapon.key === 'urinal' ? 11 : 8);
    this.game.audio.play('shatter', 1, point);
    this.weapon = next;
    this.game.scene.remove(this.mesh);
    this.mesh = makeWeaponMesh(next); this.game.scene.add(this.mesh);
    this.len = this.c.rest = next.mesh[2];
    this.hitCool.clear();
  }
  update(dt) {
    this.age += dt;
    if (this.pendingShatter) {
      const at = this.pendingShatter; this.pendingShatter = null;
      this.shatter(at, this.a.vel(_v2).normalize().clone());
    }
    for (const [k, t] of this.hitCool) if (t - dt <= 0) this.hitCool.delete(k); else this.hitCool.set(k, t - dt);
    if (this.stuck) {
      if (this.stuck.kind === 'body') {
        const st = this.stuck, v = st.victim;
        if (v.removed) { this.stuck = null; return; }
        // a thrown blade works loose and drops out after a moment
        st.t = (st.t || 0) + dt;
        if (st.t > (st.hold || (st.hold = rand(1.2, 2)))) {
          this.stuck = null;
          this.a.o.copy(this.a.p); this.b.o.copy(this.b.p);
          this.hitCool.set(v, 1);
          return;
        }
        const ax = new THREE.Vector3(), bx = new THREE.Vector3(), by = new THREE.Vector3();
        v.frame(); v.boneAxisFrame(st.bone, ax, bx, by);
        const d = ax.multiplyScalar(st.l[0]).addScaledVector(bx, st.l[1]).addScaledVector(by, st.l[2]).normalize();
        const A = _v.copy(st.bone.a.p).lerp(st.bone.b.p, st.s);
        this.b.p.copy(A).addScaledVector(d, st.depth); this.a.p.copy(this.b.p).addScaledVector(d, -this.len);
        this.a.o.copy(this.a.p); this.b.o.copy(this.b.p);
      }
      return;
    }
    const spd = this.speed();
    if (spd < 3) return;
    const hit = sweepHit(this.a.p, this.b.p, this.game.characters, (c) => (c === this.thrower && this.age < 0.35) || this.hitCool.has(c));
    if (!hit) return;
    const c = hit.char;
    this.hitCool.set(c, 0.3);
    const vel = this.b.vel(new THREE.Vector3()).add(this.a.vel(_v)).multiplyScalar(0.5);
    const dir = vel.clone().normalize();
    const point = new THREE.Vector3().copy(hit.bone.a.p).lerp(hit.bone.b.p, hit.t);
    const scale = clamp(spd / 9, 0.3, 1.8);
    const tipFirst = hit.u > 0.6;
    const wpn = this.sharp && tipFirst ? this.weapon : bashOf(this.weapon);
    const res = c.applyHit({ bone: hit.bone, s: hit.t, point, char: c }, dir, wpn, scale);
    this.game.onHit?.(this.thrower || c, c, { bone: hit.bone, point }, res);
    if (this.sharp && tipFirst && spd > 5 && !res.severed && !hit.bone.a.detached) {
      this.stickInto(c, hit.bone, hit.t);
      this.game.audio.hit('stab', 1, point, c);
    } else {
      this.game.audio.play('smack', Math.min(1, scale), point);
      if (this.weapon.shatter && spd > SHATTER_SPEED) this.shatter(point, dir);
      // bounce off
      for (const pt of this.parts) { const pv = pt.vel(_v2); pt.o.copy(pt.p).addScaledVector(pv, H * 0.3); }
    }
  }
  // pulled from a body by hand: a gush of blood
  release() {
    if (this.stuck && this.stuck.kind === 'body') {
      const st = this.stuck, A = new THREE.Vector3().copy(st.bone.a.p).lerp(st.bone.b.p, st.s);
      pullOutGush(this.game, st.victim, st.bone, A, _v.subVectors(this.a.p, this.b.p).normalize().clone());
    }
    this.stuck = null;
  }
  sync() {
    const d = _v.subVectors(this.b.p, this.a.p).normalize();
    const up = this.weapon.melee ? _v3.set(-d.y, d.x, 0) : _v3.set(0, 1, 0);
    if (up.lengthSq() < 1e-4 || Math.abs(up.dot(d)) > 0.95) up.set(0, 0, 1);
    _m.lookAt(d, _v2.set(0, 0, 0), up);
    this.mesh.quaternion.setFromRotationMatrix(_m);
    this.mesh.position.copy(this.a.p);
  }
}

// breakables shatter above this impact speed (m/s at the tip)
// enemy body-shot tuning: share of torso damage taken, and bleed-rate scale for body wounds
export const BODY_SPONGE = 0.42, BODY_BLEED = 0.55;
// enemies go down after ~180 through the body (torso 140 to -40): the player takes four times that
export const PLAYER_HP = 720;
export const SHATTER_SPEED = 6.2;

// Gun butts, bat ends, flat of a blade: everything works as a club.
const bashCache = new Map();
function bashOf(w) {
  if (w.blunt) return w;
  if (!bashCache.has(w)) bashCache.set(w, { name: w.name, dmg: w.bash ?? (w.melee ? w.dmg * 0.5 : 14), impulse: w.bashImpulse ?? (w.melee ? 6 : 10), blunt: true, sever: 0, pen: 0, melee: true });
  return bashCache.get(w);
}

function stabOf(w) {
  const k = 'stab:' + w.name;
  if (!bashCache.has(k)) bashCache.set(k, { ...w, impulse: w.impulse * 0.3 });
  return bashCache.get(k);
}

// Segment (p0→p1) against every character's bones, tested in the segment's own depth plane so
// side-on melee connects with anyone roughly in the same lane. Returns the closest hit.
const _pa = new THREE.Vector3(), _pb = new THREE.Vector3();
function sweepHit(p0, p1, chars, skip) {
  let best = null;
  const z = (p0.z + p1.z) / 2;
  for (const v of chars) {
    if (v.removed || skip(v)) continue;
    if (Math.abs(v.pelvis.x - p0.x) > 2.5 && !v.severed.size) continue;
    for (const bone of v.bones) {
      if (Math.abs((bone.a.p.z + bone.b.p.z) / 2 - z) > 0.9) continue;
      _pa.set(bone.a.p.x, bone.a.p.y, z); _pb.set(bone.b.p.x, bone.b.p.y, z);
      const r = (bone.kind === 'torso' ? 0.17 * v.sc : bone.kind === 'head' ? bone.r * 1.1 : bone.r) + 0.035;
      const res = segSeg(p0, p1, _pa, _pb);
      if (res.d2 < r * r && (!best || res.d2 < best.d2)) best = { char: v, bone, t: res.t, u: res.s, d2: res.d2 };
    }
  }
  return best;
}

function pullOutGush(game, victim, bone, A, out) {
  victim.bloodOut.jet(A, out, 3.6, 0.35, 0.032, 0.2);
  victim.bloodOut.spray(A, out, 18, 3.6, 0.45, 0.026);
  for (const w of victim.wounds) if (w.bone === bone) w.rate *= 1.4;
  game.audio.hit('slash', 0.7, A, victim);
}

// random clothing per character kind (colours are all ours: rust, olive, bone, teal…)
const pickFrom = (a) => a[Math.floor(Math.random() * a.length)];
function pickOutfit(kind, theme, faction) {
  const o = {};
  const cloth = [0x9b2d20, 0x56643a, 0x2f5d62, 0xc9b27c, 0x6e3b5c, 0x8a8f94];
  const felt = [0x3a3028, 0x5a5048, 0x22252a, 0x6b4f35];
  if (kind === 'player') { o.gloves = 0x3b2a1e; if (faction) faction.dress(o, kind, true); return o; }   // (only a faction's uniform, which you see on your arms)
  if (kind === 'drone') {
    const r = Math.random();
    if (r < 0.22) o.headband = pickFrom(cloth);
    else if (r < 0.42) o.beanie = pickFrom(cloth);
    else if (r < 0.64) o.cap = pickFrom(cloth);
    else if (r < 0.78) o.fedora = pickFrom(felt);
    if (Math.random() < 0.3) o.bandana = pickFrom(cloth);
    if (Math.random() < 0.35) o.shades = true;
    if (Math.random() < 0.5) o.gloves = pickFrom([0x2a2622, 0x5b4632, 0x7d7f78]);
  }
  if (kind === 'enforcer') {
    o.respirator = pickFrom([0x5c6a3c, 0x7a5c2a]); o.vest = 0x3a4048; o.gloves = 0x1e2024;
    if (Math.random() < 0.6) o.goggles = 0x2a2d30;
    if (Math.random() < 0.4) o.cap = 0x2a2f36;
  }
  if (kind === 'brute') {
    const r = Math.random();
    if (r < 0.35) o.beanie = pickFrom([0x4a2c22, 0x2f3a2a]); else if (r < 0.6) o.headband = pickFrom([0x9b2d20, 0xc9b27c]); else o.fedora = pickFrom(felt);
    if (Math.random() < 0.4) o.bandana = pickFrom([0x9b2d20, 0x3a3a3a]);
    if (Math.random() < 0.45) o.shades = true;
    o.gloves = 0x4a3526;
  }
  if (faction) { faction.dress(o, kind, false); return o; }
  return themeOutfit(o, kind, theme === 'hub' || theme === 'smalltown' || theme === 'newyork' ? 'street' : theme);
}
// the clothes for the map: woodland camo in the forest, tiger stripe in the jungle, khaki and
// shemaghs in the desert, hoodies and jeans in New York, hazmat suits in the backrooms
const camoCache = new Map();
function camoTex(pal) {
  pal = pal || CAMO.woodland;
  const k = pal.join();
  if (camoCache.has(k)) return camoCache.get(k);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = pal[0]; x.fillRect(0, 0, 128, 128);
  const tiger = pal === CAMO.tiger;
  if (pal === CAMO.chip) {   // chocolate chip: soft brown and pale blobs, then a scatter of black chips each with a white one beside it
    for (const [cl, n, s0] of [[pal[1], 12, 16], [pal[2], 10, 12], [pal[3], 6, 9]]) for (let i = 0; i < n; i++) {
      x.fillStyle = cl; const cx = Math.random() * 128, cy = Math.random() * 128, rr = s0 * (0.6 + Math.random() * 0.6);
      for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { x.beginPath(); x.ellipse(cx + ox, cy + oy, rr, rr * 0.7, Math.random() * 3, 0, 6.29); x.fill(); }
    }
    for (let i = 0; i < 40; i++) {
      const cx = Math.random() * 124, cy = Math.random() * 124, w = 2 + Math.random() * 3;
      x.fillStyle = '#f2eee4'; x.fillRect(cx + 1.5, cy + 1.5, w, w * 0.8);
      x.fillStyle = '#16130f'; x.fillRect(cx, cy, w, w * 0.8);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(2, 2);
    camoCache.set(k, t); return t;
  }
  if (pal === CAMO.digital) {   // pixels: clusters of little squares
    for (let L = 1; L < pal.length; L++) for (let i = 0; i < 60; i++) {
      x.fillStyle = pal[L]; let cx = Math.floor(Math.random() * 32) * 4, cy = Math.floor(Math.random() * 32) * 4;
      for (let k = 0; k < 6; k++) { x.fillRect(cx % 128, cy % 128, 4, 4); cx += (Math.floor(Math.random() * 3) - 1) * 4 + 128; cy += (Math.floor(Math.random() * 3) - 1) * 4 + 128; }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(2, 2); t.magFilter = THREE.NearestFilter;
    camoCache.set(k, t); return t;
  }
  for (let L = 1; L < pal.length; L++) for (let i = 0; i < (tiger ? 9 : 16); i++) {
    x.fillStyle = pal[L];
    const cx = Math.random() * 128, cy = Math.random() * 128, rx = tiger ? 18 + Math.random() * 30 : 8 + Math.random() * 14, ry = tiger ? 2 + Math.random() * 4 : 5 + Math.random() * 10;
    for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) {
      x.beginPath();
      for (let a = 0; a < 6.28; a += 0.5) { const w = 0.7 + Math.random() * 0.5; x.lineTo(cx + ox + Math.cos(a) * rx * w, cy + oy + Math.sin(a) * ry * w); }
      x.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(2, 2);
  camoCache.set(k, t);
  return t;
}
function themeOutfit(o, kind, theme) {
  if (!theme || theme === 'facility' || kind === 'player') return o;
  const hats = () => { delete o.headband; delete o.beanie; delete o.cap; delete o.fedora; };
  const r = Math.random(), drone = kind === 'drone', enf = kind === 'enforcer', brute = kind === 'brute';
  if (theme === 'forest') {
    o.camo = CAMO.woodland; o.shirt = 'camo'; o.pants = pickFrom(['camo', 0x3e4428, 0x4a4a32]);
    if (drone) { hats(); delete o.fedora; if (r < 0.4) o.helmet = pickFrom([0x3f4628, 'camo']); else if (r < 0.65) o.boonie = pickFrom(['camo', 0x4a5230]); else if (r < 0.82) o.cap = 0x3e4428; else o.beanie = 0x2e3324; }
    if (enf) { o.helmet = 'camo'; o.vest = 0x3f4630; if (Math.random() < 0.5) delete o.respirator; delete o.cap; }
    if (brute) { o.shirt = pickFrom([0x7a2b22, 0x2e4a5a, 0x5a3a22]); o.pants = 0x3b4a5e; hats(); o.cap = 0xd0601a; }   // a hunter in flannel
  } else if (theme === 'jungle') {
    o.camo = CAMO.tiger; o.shirt = pickFrom(['camo', 'camo', 0x4d5530]); o.pants = pickFrom([0x4d5530, 'camo', 0x3a3f2a]);
    if (drone) { hats(); if (r < 0.5) o.boonie = pickFrom(['camo', 0x55603a]); else if (r < 0.78) o.helmet = 0x4e5632; else o.headband = pickFrom([0x2a2a20, 0x9b2d20]); if (Math.random() < 0.25) o.bandana = 0x2a2a20; }
    if (enf) { o.helmet = 0x4e5632; o.vest = 0x4a5030; if (Math.random() < 0.7) delete o.respirator; delete o.cap; }
    if (brute) { o.shirt = 0x4f5634; o.sleeve = null; o.pants = 0x3a3f2a; hats(); o.headband = 0x9b2d20; }
  } else if (theme === 'desert') {
    o.camo = CAMO.desert; o.shirt = pickFrom(['camo', 0xb39d76, 0x8a7a5c, 0x6a6048]); o.pants = pickFrom([0xa89270, 0x8a7a5c, 'camo']);
    if (drone) { hats(); delete o.bandana; if (r < 0.45) o.shemagh = pickFrom([0xd6cfbf, 0x8a8a80, 0xb8a07a, 0x3a3a38]); else if (r < 0.7) o.helmet = 0xa08a62; else if (r < 0.85) o.boonie = 0xb39d76; else o.cap = 0x8a7a5c; if (Math.random() < 0.2) o.shades = true; }
    if (enf) { o.helmet = 0x9a8462; o.vest = 0x9a8462; o.goggles = 0x2a2d30; if (Math.random() < 0.6) { delete o.respirator; o.shemagh = 0xb8a07a; } delete o.cap; }
    if (brute) { o.shirt = 0x5a4a38; o.pants = 0x4a3e30; hats(); delete o.bandana; o.shemagh = pickFrom([0x2a2a2a, 0xd6cfbf]); }
  } else if (theme === 'street') {
    if (drone) {
      o.shirt = pickFrom([0x2a2c30, 0x5a5e62, 0x1e2a44, 0x6a1e1e, 0x3a4a2a, 0x8a8a86, 0xa8732a]); o.pants = pickFrom([0x34445e, 0x2b2f38, 0x4a5568, 0x1c1c1e]);
      if (r < 0.35) { hats(); o.hood = o.shirt; }
    }
    if (enf) { o.shirt = 0x1e2430; o.pants = 0x1e2430; o.vest = 0x15181c; o.helmet = 0x15181c; delete o.cap; if (Math.random() < 0.6) delete o.respirator; }   // tactical
    if (brute) { o.shirt = 0x1a1614; o.pants = pickFrom([0x34445e, 0x2b2f38]); }   // a leather jacket
  } else if (theme === 'backrooms') {
    const col = pickFrom([0xd9b521, 0xd9b521, 0xc96a1a, 0xd8d6cc]);
    o.shirt = o.sleeve = o.pants = col; o.hazmat = true; hats(); delete o.shades; delete o.bandana;
    o.hood = col; o.gloves = 0x1a1a1a;
    if (Math.random() < 0.8 || enf) { o.respirator = 0x2a2d30; o.goggles = 0x2a2d30; }
    if (enf) o.vest = 0x2a2d30;
  }
  return o;
}

function setBasis(m, x, y, z) {
  _m.makeBasis(x, y, z);
  m.quaternion.setFromRotationMatrix(_m);
}
const _q = new THREE.Quaternion(), _dir = new THREE.Vector3(), _fq = new THREE.Quaternion();
function orientSegment(m, a, b, t, f) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 1e-6) { m.position.copy(a); return; }
  _dir.multiplyScalar(1 / len);
  // turned from where it pointed last frame by just the swing between (not from straight up each
  // time: that twists it about its own length by however it happens to face, so arms spun as you
  // turned). Done in the body's own frame, so turning the whole body doesn't wind it either.
  const ud = m.userData;
  if (f) { setBasis(m, f.left, f.up, f.fwd); _fq.copy(m.quaternion); _dir.applyQuaternion(_q.copy(_fq).invert()); }
  if (!ud.lq) ud.lq = new THREE.Quaternion();
  if (ud.pd && ud.pd.dot(_dir) > -0.95) { _q.setFromUnitVectors(ud.pd, _dir); ud.lq.premultiply(_q).normalize(); }
  else ud.lq.setFromUnitVectors(UP, _dir);
  (ud.pd || (ud.pd = new THREE.Vector3())).copy(_dir);
  if (f) m.quaternion.copy(_fq).multiply(ud.lq); else m.quaternion.copy(ud.lq);
  m.position.copy(a).lerp(b, t);
}
function raySphere(o, d, L, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t < 0 || t > L) return null;
  return { t, s: 0 };
}

// an armour plate: a rounded rectangle with its top corners cut away (the shooter's cut, so the arms
// can come in to a stock), a little thickness and softened edges; facing +z, centred
const _plates = new Map();
function plateGeo(w, h, t) {
  const key = `${w.toFixed(4)}:${h.toFixed(4)}:${t.toFixed(4)}`;
  if (_plates.has(key)) return _plates.get(key);
  const s = new THREE.Shape(), r = w * 0.06, cut = w * 0.2, x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - cut * 1.4); s.lineTo(x1 - cut, y1 - r * 0.5); s.quadraticCurveTo(x1 - cut - r * 0.5, y1, x1 - cut - r, y1);
  s.lineTo(x0 + cut + r, y1); s.quadraticCurveTo(x0 + cut + r * 0.5, y1, x0 + cut, y1 - r * 0.5); s.lineTo(x0, y1 - cut * 1.4);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const b = t * 0.3, g = new THREE.ExtrudeGeometry(s, { depth: t - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -(t - 2 * b) / 2); g.userData.shared = true;
  _plates.set(key, g); return g;
}
