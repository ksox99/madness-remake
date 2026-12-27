// Home, and the work. In town: the people who give you jobs (your government contact in the
// warehouse, the mayor, the sheriff, a gang boss, a dealer), the shops (guns and ammo, a general
// store), townsfolk walking the sidewalks, a few cars about the streets. A job is taken by talking to
// whoever's giving it (F); it's done somewhere else: flown in from the airfield (land at the start,
// the ride leaves, finish the job, get to the landing zone for the ride home), driven to down the
// highway out of town, or here in town. Paid when you're home.
import * as THREE from 'three';
import { Character } from './body.js';
import { WEAPONS } from './weapons.js';
import { ITEMS, Grid, BOX_N, BAG_N, LOCKER_N, RECOVER_N, registerItem, ammoClass, AMMO_ITEM, slotOf, gunItem } from './career.js';
import { makeTransportHeli } from './town.js';
import { CAR_PAINT, randomCar, trunkName } from './vehicles.js';
const GARAGE_MAX = 3, REG_FEE = 2000;
// dying: the bill (the doctor on retainer halves it), and what the warehouse can be built up with
export const MED_BILL = 1000;
export const UPGRADES = {
  locker: { name: 'STASH EXPANSION', costs: [2000, 4000, 8000], text: (l) => `More shelving for the warehouse stash: ${LOCKER_N[l]} spaces to ${LOCKER_N[l + 1]}. What's in the stash is never lost when you are.` },
  pack: { name: 'BIGGER PACK', costs: [3000], text: () => 'A proper rucksack: 48 spaces to carry instead of 24.' },
  bench: { name: 'WORKBENCH', costs: [2500], text: () => 'A bench and tools in back. Every gun you carry put right for free, any time you ask.' },
  crew: { name: 'RECOVERY CREW', costs: [3000, 6000], text: (l) => l ? 'A second team: they get there first nearly every time and lose almost nothing.' : 'People on call to go for your gear when you go down: more of it comes back, more often.' },
  doc: { name: 'DOCTOR ON RETAINER', costs: [4000], text: () => `A doctor who makes house calls. The bill when you go down is halved to ${money(MED_BILL / 2)}.` },
};
const SCAV = [[0.18, 0.45], [0.08, 0.28], [0.03, 0.15]];   // (by recovery crew: the odds nothing comes back, and of each thing being picked off)
const AIR_GIVERS = ['contact', 'mayor'];   // (the big-job people: they stop trusting you after a death)

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = new THREE.Vector3();

// ---- guns for sale, and what they cost
// what the gun counter will sell you at each level (a level for every five jobs)
export const GUN_LEVEL = { pistol: 1, glock: 1, m1911: 1, mosin: 1, shotgun: 1, revolver: 2, kar98k: 2, sks: 2, ithaca: 2, mini14: 2, uzi: 3, ar15: 3, fiveseven: 3, m14: 3, ak47: 4, akm: 4, ump: 4, deagle: 4, saiga: 4, m4: 5, mk18: 5, svd: 5, hk416: 6, scarl: 6, rpk: 6, m249: 8, makarov: 1, m9: 1, m870: 1, cz75: 2, mossberg: 2, python: 3, microuzi: 3, r700: 3, commando: 4, mp5sd: 4, ump9: 4, amd65: 4, vepr: 4, fal: 5, ak105: 5, sig516: 5, spas12: 5, g3: 6, acr: 6, mk12: 6, m24: 6, ak15: 7, vepr12: 7, tommy: 7 };
// and the shelf behind it
const SHELF_LEVEL = [['ammo_slug', 2, 3], ['fl_light', 2, 2], ['opt_dot', 3, 2], ['opt_holo', 3, 1], ['opt_scope15', 3, 1], ['opt_scope3', 4, 1], ['opt_scope6', 5, 1], ['opt_scope12', 7, 1], ['opt_scope2', 3, 1], ['opt_scope', 4, 1], ['opt_scope8', 6, 1], ['ammo_grenade', 4, 4], ['nvg', 5, 1], ['opt_nvdot', 6, 1], ['opt_nvscope', 7, 1]];
export const GUN_PRICES = {
  glock: 450, m1911: 500, pistol: 380, revolver: 650, fiveseven: 900, deagle: 1200,
  shotgun: 600, ithaca: 700, saiga: 1800, uzi: 1100, ump: 1600, ar15: 1400, mini14: 1200, sks: 900,
  m4: 2600, hk416: 3200, mk18: 2900, scarl: 3400, ak47: 1800, akm: 1900, m14: 2400, mosin: 700,
  kar98k: 900, svd: 3800, rpk: 4200, m249: 6500,
  makarov: 300, m9: 480, cz75: 550, python: 1500, microuzi: 1000, mp5sd: 1700, ump9: 1500, tommy: 3600, acr: 3300, commando: 2400, mk12: 3900, sig516: 3000,
  ak105: 2300, amd65: 1700, ak15: 3500, vepr: 2000, fal: 2700, g3: 3100, m24: 4400, r700: 2600, m870: 650, mossberg: 620, spas12: 2100, vepr12: 2500,
};

// ---- who gives work, and what sort
export const GIVERS = {
  contact: { name: 'THE CONTACT', title: 'Government', hello: ['You\'re late. Sit down.', 'Got something that needs doing quietly.', 'Wheels up when you\'re ready.', 'Close the door.', 'We have a situation.', 'You didn\'t see me.'], air: 1 },
  mayor: { name: 'MAYOR HALE', title: 'City Hall', hello: ['This conversation never happened.', 'I have a problem only a private citizen can solve.', 'Discretion is the whole point.', 'Election\'s coming. I need things tidy.', 'My office doesn\'t know you\'re here.', 'Make it go away.'], air: 0.6 },
  sheriff: { name: 'SHERIFF DUNN', title: 'Police', hello: ['Can\'t do this one with a badge on.', 'County\'s going to hell. Help me out.', 'Off the books. You understand.', 'Paperwork\'s killing me. You\'re faster.', 'The DA can\'t touch these guys. You can.', 'Keep your head down.'], air: 0 },
  boss: { name: 'BIG RAY', title: 'East Side', hello: ['You looking for work or trouble?', 'The block don\'t run itself.', 'Talk quick.', 'Respect is earned, kid.', 'Somebody owes me.', 'You strapped? Good.'], air: 0 },
  dealer: { name: 'TWITCH', title: 'Supplier', hello: ['Man, keep it down. What you need?', 'I got a thing, if you\'re cool.', 'Yo. Business.', 'You ain\'t a cop, right?', 'Quick, quick, I got places.', 'This one\'s sweet, trust.'], air: 0 },
};
const FETCH = [
  ['drugs', 'BRICK OF PRODUCT', 'PRD', '#e8e8e0'], ['ledger', 'LEDGER', 'LDG', '#6a3a22'], ['drive', 'HARD DRIVE', 'HDD', '#3a3a44'],
  ['necklace', 'DIAMOND NECKLACE', 'NCK', '#c8e0f0'], ['idol', 'JADE IDOL', 'IDL', '#3a8a5a'], ['pistolg', 'GOLD-PLATED PISTOL', 'GLD', '#d4a017'],
  ['gnome', 'GARDEN GNOME', 'GNM', '#c83a2a'], ['tape', 'VHS TAPE', 'VHS', '#1a1a1a'], ['bowling', 'BOWLING TROPHY', 'TRP', '#c8a83a'], ['urn', 'GRANDMA\'S URN', 'URN', '#5a6a7a'],
  ['briefcase', 'LOCKED BRIEFCASE', 'BRF', '#2a2a2a'], ['codebook', 'CODE BOOK', 'CDE', '#4a1a1a'], ['vial', 'SAMPLE VIAL', 'VIAL', '#4ac8a8'], ['painting', 'STOLEN PAINTING', 'ART', '#a87a3a'],
  ['ring2', 'SIGNET RING', 'SIG', '#d8b84a'], ['keycard', 'KEYCARD', 'KEY', '#3a6ac8'], ['film', 'ROLL OF FILM', 'FLM', '#2a2a2a'], ['bonds', 'BEARER BONDS', 'BND', '#c8d8a8'],
  ['parrot', 'STUFFED PARROT', 'PRT', '#3ac85a'], ['guitar', 'SIGNED GUITAR', 'GTR', '#a83a2a'],
];
// the bosses: who leads them (a name, how they dress, what they carry, what they shout)
const BOSSES = [
  { name: 'EL CARNICERO', title: 'CARTEL BUTCHER', guns: ['saiga', 'm249'], shirt: 0x5a1a1a, chain: true, helmet: false, shades: true, lines: ['You came all this way to die?', 'Cut him to pieces!', 'Nobody leaves!', 'I will hang you from the bridge!'] },
  { name: 'MAJOR VOSK', title: 'DESERTER', guns: ['rpk', 'pkm', 'm60', 'ak15'], beret: 0x4a1418, lines: ['Hold the line!', 'Flank him, you dogs!', 'I\'ve killed better men than you!', 'Suppressing fire!'] },
  { name: 'BIG TINY', title: 'ENFORCER', guns: ['m60', 'm249', 'saiga', 'vepr12'], helmet: false, chain: true, lines: ['Come here, little man!', 'I\'m gonna fold you in half!', 'That tickles!', 'You\'re done!'] },
  { name: 'THE DEACON', title: 'MILITIA PREACHER', guns: ['m14', 'svd', 'saiga', 'spas12'], shirt: 0x1a1a1a, pants: 0x1a1a1a, helmet: false, lines: ['Judgment day, sinner!', 'Repent!', 'The Lord guides my aim!', 'Ashes to ashes!'] },
  { name: 'GHOST', title: 'CONTRACTOR', guns: ['hk416', 'scarl', 'mk18', 'acr'], shades: true, lines: ['Contact. Engaging.', 'You\'re outclassed, friend.', 'Nothing personal.', 'Target acquired.'] },
  { name: 'MAMA ROSE', title: 'SMUGGLER QUEEN', guns: ['saiga', 'ak47', 'rpk', 'tommy'], shirt: 0x6a2a4a, helmet: false, shades: true, lines: ['You touch my product, you die!', 'Get him, boys!', 'Honey, you picked the wrong house!', 'Nobody steals from Mama!'] },
  { name: 'SERGEANT KRUG', title: 'WARLORD', guns: ['m249', 'rpk', 'm60'], lines: ['Fresh meat!', 'Burn it all!', 'You will not take this ground!', 'Kill him and you eat tonight!'] },
  { name: 'THE DOCTOR', title: 'BLACK-MARKET SURGEON', guns: ['svd', 'm14', 'mosin', 'm24'], shirt: 0xd8d8d0, helmet: false, lines: ['I\'ll take your kidneys for that.', 'Hold still. This will hurt.', 'Such waste.', 'I need you in one piece. Mostly.'] },
];
const TARGETS = ['a cartel accountant', 'a defector', 'an arms broker', 'a militia captain', 'a rival enforcer', 'a crooked judge\'s fixer', 'a smuggler', 'a warlord\'s nephew', 'a mercenary colonel', 'a bent customs officer', 'a cult leader', 'a bomb maker', 'a loan shark', 'a human trafficker', 'a rogue chemist', 'a gunrunner'];

// a job offer: who, what, where, how you get there, what it pays
export function makeOffer(giver, career) {
  const G = GIVERS[giver], rnd = Math.random;
  let travel = rnd() < G.air ? 'air' : 'road';
  let type = pick(giver === 'boss' ? ['kill', 'kill', 'fetch', 'hit'] : giver === 'dealer' ? ['fetch', 'fetch', 'kill'] : giver === 'sheriff' ? ['raid', 'kill', 'clear'] : ['kill', 'fetch', 'clear', 'raid', 'hit']);
  if (type === 'war') travel = 'local';
  const theme = travel === 'air' ? pick(['desert', 'forest', 'jungle', 'newyork']) : travel === 'road' ? pick(['forest', 'smalltown', 'newyork']) : 'hub';
  const o = { id: Math.random().toString(36).slice(2, 9), giver, type, travel, theme, seed: Math.floor(rnd() * 2 ** 31), ride: travel === 'air' ? (rnd() < 0.5 ? 'jet' : 'heli') : null };
  const where = { desert: 'out in the desert', forest: 'up in the woods', jungle: 'down in the jungle', smalltown: 'a town up the highway', newyork: 'up in the Big Shitty', hub: 'here in town' }[theme];
  const lvl = 1 + (career?.done?.length || 0) * 0.08;
  if (type === 'kill') { o.who = pick(TARGETS); o.title = 'ASSASSINATION'; o.text = `Take out ${o.who}, holed up ${where}. Guarded.`; o.pay = 1600; }
  if (type === 'fetch') { const f = pick(FETCH); o.item = { id: 'job_' + o.id, base: f[0], name: f[1], tag: f[2], col: f[3] }; o.title = 'RETRIEVAL'; o.text = `Bring back the ${f[1].toLowerCase()}. It's ${where}, in a case they're sitting on.`; o.pay = 1200; }
  if (type === 'hit') { o.title = 'DOUBLE HIT'; o.text = `Two lieutenants, two hideouts ${where}. Both of them, tonight.`; o.pay = 3200; }
  if (type === 'raid') { o.title = 'RAID'; o.text = `There's a crew holed up in a settlement ${where}. Clear every last one out.`; o.pay = 2000; }
  if (type === 'clear') { o.n = 3; o.title = 'CLEAR OUTPOSTS'; o.text = `Three armed posts ${where}. Wipe out the force at each.`; o.pay = 2800; }
  if (type === 'war') { o.war = pick(['take', 'hold']); o.title = o.war === 'take' ? 'GANG WAR · TAKE THE BLOCK' : 'GANG WAR · HOLD THE BLOCK'; o.text = o.war === 'take' ? 'The Southside crew moved onto our block. Put them in the ground.' : 'They\'re coming for the block tonight. Three carloads. Hold it.'; o.pay = 1400; }
  o.pay = Math.round(o.pay * lvl * rand(0.85, 1.2) / 50) * 50;
  o.how = travel === 'air' ? `FLY · ${o.ride === 'jet' ? 'PRIVATE JET' : 'HELICOPTER'} FROM THE AIRFIELD` : travel === 'road' ? 'DRIVE · TAKE THE HIGHWAY OUT OF TOWN' : 'LOCAL';
  return o;
}

// ---- townsfolk (and the people who give you work): walk the sidewalks; stand where they stand;
// scatter when there's shooting
export class CivBrain {
  constructor(c, game, o = {}) {
    this.c = c; this.game = game; this.mode = o.mode || 'walk'; this.nav = o.nav || null;
    this.home = o.home || { x: c.root.x, z: c.root.z, h: c.heading };
    this.goal = null; this.fear = 0; this.hp0 = c.hp; this.from = null; this.stuck = 0; this.last = { x: c.root.x, z: c.root.z }; this.t = 0;
  }
  scare(x, z, t = rand(10, 18)) {
    if (this.c.npc?.fearless) return; this.fear = Math.max(this.fear, t); this.from = { x, z }; if (this.c.npc) this.c.npc.spooked = true; }
  update(dt) {
    const c = this.c, g = this.game, pl = g.player;
    c.aiming = false;
    if (!c.alive || !c.conscious || !c.standing) { c.moveIntent.set(0, 0, 0); return; }
    const S = g.shotAt;
    if (S && performance.now() - S.t < 600 && Math.hypot(S.x - c.root.x, S.z - c.root.z) < 55) this.scare(S.x, S.z);
    if (c.hp < this.hp0 - 0.5) { this.hp0 = c.hp; if (pl) this.scare(pl.root.x, pl.root.z, 25); }
    // a gun pointed at them (sights up, on them): they freeze with their hands up, or run, or both
    // (up a while, then off); the gun lowered, the moment passes
    if (pl && g.aimingAt === c && this.fear <= 0 && !this.held && !c.npc?.fearless) {
      const r = Math.random(); this.held = r < 0.45 ? 'hands' : r < 0.75 ? 'run' : 'both'; this.heldT = rand(2, 5);
      if (this.held === 'run') this.scare(pl.root.x, pl.root.z, rand(8, 14));
      if (c.npc && Math.random() < 0.6) import('./voice.js').then(V => V.say(c, pick(['Whoa, whoa!', 'Don\'t shoot!', 'Please, no!', 'Easy! Easy!', 'I got nothing!', 'Okay, okay!']), 0.9, g.audio));
    }
    if (this.held && this.fear <= 0) {
      if (g.aimingAt === c) this.heldT = Math.max(this.heldT, 0.8);
      this.heldT -= dt;
      if (this.held === 'both' && this.heldT < 0 && g.aimingAt === c) { this.held = null; this.scare(pl.root.x, pl.root.z, rand(8, 14)); }
      else if (this.heldT < -2 && g.aimingAt !== c) this.held = null;
      else if (this.held !== 'run') {
        c.handsUp = 0.3; c.moveIntent.set(0, 0, 0);
        c.wantHeading = Math.atan2(pl.root.x - c.root.x, pl.root.z - c.root.z);
        return;
      }
    }
    if (this.fear > 0) {
      this.fear -= dt;
      let dx = c.root.x - this.from.x, dz = c.root.z - this.from.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
      // (round whatever's in the way)
      this.t += dt; const wob = Math.sin(this.t * 0.7 + c.id) * 0.5;
      const a = Math.atan2(dx, dz) + wob + (this.stuck > 0.6 ? 1.4 : 0);
      c.moveIntent.set(Math.sin(a), 0, Math.cos(a)); c.speed = 4.2; c.wantHeading = a;
      this.checkStuck(dt);
      if (this.fear <= 0) this.goal = null;
      return;
    }
    if (this.mode === 'stand') {
      c.moveIntent.set(0, 0, 0);
      const dh = Math.hypot(this.home.x - c.root.x, this.home.z - c.root.z);
      if (dh > 1.2) { const a = Math.atan2(this.home.x - c.root.x, this.home.z - c.root.z); c.moveIntent.set(Math.sin(a), 0, Math.cos(a)); c.speed = 1.3; c.wantHeading = a; return; }
      if (pl && Math.hypot(pl.root.x - c.root.x, pl.root.z - c.root.z) < 7) c.wantHeading = Math.atan2(pl.root.x - c.root.x, pl.root.z - c.root.z);
      else c.wantHeading = this.home.h;
      return;
    }
    // about their village: from one spot to another round home, stopping a while at each
    if (this.mode === 'roam') {
      const H = this.home, R = H.r || 25;
      if (this.wait > 0) { this.wait -= dt; c.moveIntent.set(0, 0, 0); if (pl && Math.hypot(pl.root.x - c.root.x, pl.root.z - c.root.z) < 6) c.wantHeading = Math.atan2(pl.root.x - c.root.x, pl.root.z - c.root.z); return; }
      if (!this.goal || Math.hypot(this.goal.x - c.root.x, this.goal.z - c.root.z) < 0.9 || this.stuck > 2) {
        if (this.goal) { this.wait = rand(3, 14); this.goal = null; return; }
        const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * R; this.goal = { x: H.x + Math.cos(a) * r, z: H.z + Math.sin(a) * r }; this.stuck = 0;
      }
      const a = Math.atan2(this.goal.x - c.root.x, this.goal.z - c.root.z);
      c.moveIntent.set(Math.sin(a), 0, Math.cos(a)); c.speed = 1.15; c.wantHeading = a;
      this.checkStuck(dt);
      return;
    }
    // walking: corner to corner along the sidewalks (and across at the corners)
    const nav = this.nav; if (!nav?.length) { c.moveIntent.set(0, 0, 0); return; }
    if (!this.goal || Math.hypot(this.goal.x - c.root.x, this.goal.z - c.root.z) < 0.8 || this.stuck > 2.5) {
      const here = this.goal || nav.reduce((b, p) => Math.hypot(p.x - c.root.x, p.z - c.root.z) < Math.hypot(b.x - c.root.x, b.z - c.root.z) ? p : b, nav[0]);
      const next = nav.filter(p => p !== here && p !== this.prev && (Math.abs(p.x - here.x) < 0.6 || Math.abs(p.z - here.z) < 0.6) && Math.hypot(p.x - here.x, p.z - here.z) < 95);
      this.prev = this.goal ? here : null;
      this.goal = next.length ? pick(next) : here; this.stuck = 0;
      if (this.goal === here && !this.prev) { this.goal = { x: here.x, z: here.z }; }
    }
    const a = Math.atan2(this.goal.x - c.root.x, this.goal.z - c.root.z);
    c.moveIntent.set(Math.sin(a), 0, Math.cos(a)); c.speed = 1.25; c.wantHeading = a;
    this.checkStuck(dt);
  }
  checkStuck(dt) {
    const c = this.c, m = Math.hypot(c.root.x - this.last.x, c.root.z - this.last.z);
    this.last.x = c.root.x; this.last.z = c.root.z;
    this.stuck = m < dt * 0.3 ? this.stuck + dt : Math.max(0, this.stuck - dt);
  }
}

// ---- a car with somebody else at the wheel: traffic about the town's streets, or a carload of
// hostiles coming for you (they pull up close and pile out)
// ---- the traffic lights: the east-west streets (A) and the north-south ones (B) take turns, 24 s
// round: green 9 s, yellow 2.5, then red, with a moment of red both ways between
// what a pump charges to fill an empty can: a fifth less than a gas can costs
const CAN_FILL = Math.round((ITEMS.gascan?.price ?? 60) * 0.8);
export function lightOf(axis, t) {
  const k = ((t + (axis === 'B' ? 12 : 0)) % 24 + 24) % 24;
  return k < 9 ? 'G' : k < 11.5 ? 'Y' : 'R';
}
const _up = new THREE.Vector3(0, 1, 0);
// which lane, as a distance right of the street's middle: a two-lane street, the right half; an avenue,
// either of its two lanes that way; one-way, either lane of the whole street
function laneOff(a, b) {
  const w = a?.way?.get(b); if (!w) return 2.1;
  if (w.four) return Math.random() < 0.5 ? 1.9 : 5.2;
  if (w.one) return Math.random() < 0.5 ? -1.9 : 1.9;
  return 2.1;
}
export class DriverBrain {
  constructor(v, game, o) {
    this.v = v; this.game = game; this.o = o; this.mode = o.mode;   // 'traffic' | 'assault'
    this.stuckT = 0; this.hp0 = v.hp; this.done = false;
    if (o.mode === 'traffic') { this.dir = o.dir; this.at = o.at; if (o.to) { this.from = o.at; this.at = o.to; const L = Math.hypot(o.to.x - o.at.x, o.to.z - o.at.z) || 1, rx = -(o.to.z - o.at.z) / L, rz = (o.to.x - o.at.x) / L; const off = laneOff(o.at, o.to); this.goal = { x: o.to.x + rx * off, z: o.to.z + rz * off }; } else this.pickNext(); }
    // somebody in the driver's seat
    const S = v.def.seat?.pelvis || [0.36, 0.2, -0.28], col = o.mode === 'assault' ? 0x3a3a30 : pick([0x2a2c30, 0x5a5e62, 0x6a1e1e, 0x3a4a2a, 0xa8732a, 0x34445e]);
    const d = this.dummy = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.36, 4, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })); torso.position.set(0, 0.38, 0); d.add(torso); torso.visible = false;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe0d8c8, roughness: 0.7 })); head.position.set(0, 0.78, 0.02); d.add(head); head.visible = false;   // (only where a shot finds them: who you see is a real person, sat in the seat; see seatCrew)
    d.position.set(S[0], S[1], S[2]); v.mesh.add(d);
    // (a pistol in hand, out of sight till they lean out with it)
    const gm = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.5, metalness: 0.5 });
    const gun = this.gun = new THREE.Group(); gun.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.2), gm)); const gg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.045), gm); gg.position.set(0, -0.06, -0.05); gun.add(gg);
    gun.position.set(0, 0.6, 0.45); gun.visible = false; d.add(gun);
    this.S = S; this.lean = 0;
    // the rest of the crew, sat where they'd sit (the front passenger, then the back seat, or in a
    // pickup's bed); each one can be shot where they sit
    const n = o.mode === 'assault' ? (o.crew || 1) : 1, bed = v.kind === 'truck' || v.kind === 'technical';
    this.crew = [{ g: d, side: 1, z: S[2], alive: true }];
    for (let k = 1; k < n; k++) {
      const side = k % 2 ? -1 : 1, back = k >= 2, g2 = new THREE.Group();
      g2.add(torso.clone()); g2.add(head.clone());
      const z = back ? S[2] - (bed ? 1.7 : 0.95) : S[2];
      g2.position.set(side * Math.abs(S[0]), S[1] + (back && bed ? 0.3 : 0), z); v.mesh.add(g2);
      this.crew.push({ g: g2, side, z, alive: true, bed: back && bed });
    }
    this.seatCrew();
  }
  // the people in it: real ones, dressed like anyone in town, sat in their seats the way you sit at
  // the wheel (the car poses them: Vehicle.riderPose)
  seatCrew() {
    const g = this.game, v = this.v;
    for (const m of this.crew) {
      m.dress = this.mode === 'assault' ? null : civDress();
      const c = m.c = g.hub.spawnPerson('drone', { x: v.pos.x, y: v.pos.y, z: v.pos.z }, 0, null, m.dress);
      c.seat = v; c.state = 'ride'; c.crewOf = this; c.seatSlot = { side: m.side, z: m.z, bed: !!m.bed, driver: m === this.crew[0] };
      if (c.gunMesh) c.gunMesh.visible = false;
    }
  }
  dropCrew(m) {
    const g = this.game, list = m ? [m] : this.crew;
    for (const x of list) { const c = x.c; if (!c) continue; x.c = null; c.seat = null; c.dispose?.(); const i = g.characters.indexOf(c); if (i >= 0) g.characters.splice(i, 1); }
  }
  // leaning out over the sill to shoot, turned toward you (dropping back in between bursts)
  poseLean(dt) {
    const v = this.v, d = this.dummy, S = this.S, want = this.leanT > 0 ? 1 : 0;
    this.leanT = (this.leanT || 0) - dt;
    this.lean += (want - this.lean) * Math.min(1, dt * 6);
    const l = this.lean, side = this.leanSide || Math.sign(S[0]) || 1;
    d.position.set(S[0] + side * 0.5 * l, S[1] + 0.12 * l, S[2]);
    d.rotation.set(0, (this.leanYaw || 0) * l, -side * 0.45 * l);
    this.gun.visible = l > 0.3;
  }
  // traffic: on to the next corner, keeping to the right; at each, left, right or on (rarely back)
  startGlide() {
    const v = this.v, env = this.game.env;
    this.gY = v.pos.y - env.groundAt(v.pos.x, v.pos.z, v.pos.y + 3); this.gYaw = Math.atan2(v.axis(2, _v).x, _v.z); this.gSp = 11;
    v.vel.set(0, 0, 0); v.w.set(0, 0, 0); v.input.thr = 0; v.input.brake = 0;
    v.glide = (h) => {
      if (Math.hypot(this.goal.x - v.pos.x, this.goal.z - v.pos.z) < 3) this.pickNext();
      const want = Math.atan2(this.goal.x - v.pos.x, this.goal.z - v.pos.z);
      let dy = want - this.gYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.gYaw += Math.max(-1.6 * h, Math.min(1.6 * h, dy));
      let sp = this.gSp * (Math.abs(dy) > 0.6 ? 0.5 : 1);
      // (even gliding, it doesn't drive through another car: it waits behind it, or for it to cross)
      { const fx = Math.sin(this.gYaw), fz = Math.cos(this.gYaw);
        for (const o of this.game.vehicles) { if (o === v) continue; const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z, ah = dx * fx + dz * fz, sd = Math.abs(dx * fz - dz * fx);
          if (ah > 0 && ah < 9 && (sd < 2.2 || (sd < 4.5 && (o.id ?? 0) < (v.id ?? 0)))) { sp = 0; break; } } }
      v.pos.x += Math.sin(this.gYaw) * sp * h; v.pos.z += Math.cos(this.gYaw) * sp * h;
      v.pos.y = env.groundAt(v.pos.x, v.pos.z, v.pos.y + 3) + this.gY;
      v.q.setFromAxisAngle(_up, this.gYaw);
    };
  }
  endGlide() {
    const v = this.v; v.glide = null;
    v.vel.set(Math.sin(this.gYaw) * this.gSp * 0.8, 0, Math.cos(this.gYaw) * this.gSp * 0.8);   // (rolling on as it was)
  }
  pickNext() {
    // (the streets are a graph of corners: on to one joined to this, not back the way it came unless it's a dead end)
    const here = this.at, ok = (o) => here.way?.get(o)?.ok !== false;   // (no wrong way down a one-way street)
    let opts = here.adj.filter(o => o !== this.from && ok(o));
    if (!opts.length) opts = here.adj.filter(ok);
    if (!opts.length) opts = here.adj;
    const next = pick(opts); this.from = here; this.at = next;
    const L = Math.hypot(next.x - here.x, next.z - here.z) || 1; this.dir = [(next.x - here.x) / L, (next.z - here.z) / L];
    const rx = -this.dir[1], rz = this.dir[0];   // (the right-hand side of the street, going that way (an American town): east-bound, that's the south side, +z)
    const off = laneOff(here, next); this.goal = { x: next.x + rx * off, z: next.z + rz * off };
  }
  // shot where they sit: one of the crew slumps (the driver: the car's let go)
  crewHit(m, point, dir) {
    if (!m.alive) return; m.alive = false; if (m.c) m.c.slump = true;
    const g = this.game;
    m.g.rotation.set(-0.5 - Math.random() * 0.3, 0, m.side * (0.4 + Math.random() * 0.4)); m.g.position.y -= 0.12;
    g.blood?.spray?.(point, dir, 10, 2.5, 0.5);
    // (and then it runs: out under their door and down the sill, a good while)
    (this.v.bleeds ||= []).push({ side: m.side, z: m.z, t: 30, acc: 0 });
    for (const ch of m.g.children) if (ch.material?.color) { ch.material = ch.material.clone(); ch.material.color.multiplyScalar(0.7); }
    if (m === this.crew[0]) { this.gun = null; this.driverDead = true; if (!this.done) this.bail(); }
  }
  // someone getting in (you, hijacking): everyone still in it out, now. The living out of their own
  // door and off (or at you); the dead dragged out and dropped there
  evict(m) {
    const g = this.game, v = this.v, e = v.def.exit || [1.2, 0, 0];
    if (m.g?.parent) m.g.parent.remove(m.g);
    const w = v.toWorld(_v.set(e[0] * m.side * (m.bed ? 1.05 : 1), 0, m.z - (this.S?.[2] ?? 0) + e[2]), new THREE.Vector3());
    const y = g.env.groundAt(w.x, w.z, v.pos.y + 1.5);
    if (m.alive && m.c?.alive) {
      m.alive = false; this.dropCrew(m);
      if (this.mode === 'assault') g.hub.spawnHostile(pick(['drone', 'drone', 'enforcer']), { x: w.x, y, z: w.z }, this.o.gang);
      else { g.hub.spawnCiv({ x: w.x, y, z: w.z }, { dress: m.dress }); g.brains[g.brains.length - 1].scare(g.player.root.x, g.player.root.z, 40); }
      return;
    }
    if (m.c) g.dropBody(m.c, v, w, y); m.c = null;
  }
  // out they get: one after another, a door swinging open for each, not all at the one instant
  bail() {
    if (this.done) return; this.done = true;
    const v = this.v;
    v.input.thr = 0; v.input.brake = this.driverDead ? 0.25 : 1; v.input.steer = this.driverDead ? (Math.random() - 0.5) * 0.6 : 0;
    if (this.gun) this.gun.visible = false;
    let t = 0.2 + Math.random() * 0.3;
    this.exits = [];
    for (const m of this.crew) if (m.alive) { this.exits.push({ m, t }); t += 0.35 + Math.random() * 0.6; }
    this.bailT = 0;
  }
  exitStep(dt) {
    const g = this.game, v = this.v, e = v.def.exit || [1.2, 0, 0];
    this.bailT += dt;
    for (const X of this.exits) {
      const m = X.m, tt = this.bailT - X.t; if (tt < 0 || X.out) continue;
      if (!m.alive) { X.out = true; continue; }
      if (!X.door && !m.bed) {   // (the door: hinged at its front edge, swung out)
        const D = X.door = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: v.paint ?? 0x3a3a3a, roughness: 0.4, metalness: 0.3 });
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.95), pm); p.position.set(0, 0, -0.47); D.add(p);
        const gl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.8), new THREE.MeshStandardMaterial({ color: 0x1a1e22, roughness: 0.15, metalness: 0.5 })); gl.position.set(0, 0.55, -0.5); D.add(gl);
        D.position.set(m.side * ((v.def.pbox?.[0] ?? 0.86) + 0.03), 0.25, m.z + 0.6);   // (on the outside of the body, not in the cab) v.mesh.add(D); X.sd = m.side;
        g.audio?.play?.('gear', 0.5, v.pos.clone());
      }
      if (X.door) X.door.rotation.y = -X.sd * Math.min(1.1, tt / 0.3 * 1.1);   // (swung outward, about its front edge)
      // (they lean toward the door, then they're out and standing)
      if (tt < 0.45) { m.g.position.x = m.side * (Math.abs(this.S[0]) + tt * 0.6); m.g.rotation.z = -m.side * tt * 0.4; continue; }
      X.out = true; v.mesh.remove(m.g); this.dropCrew(m);
      const w = v.toWorld(_v.set(e[0] * m.side * (m.bed ? 1.05 : 1), 0, m.z - this.S[2] + e[2]), new THREE.Vector3());
      const y = g.env.groundAt(w.x, w.z, v.pos.y + 1.5);
      if (this.mode === 'assault') {
        const c = g.hub.spawnHostile(pick(['drone', 'drone', 'enforcer']), { x: w.x, y, z: w.z }, this.o.gang);
        if (this.o.guard) { g.brains[g.brains.length - 1].guard = this.o.guard; this.o.guard.chars.push(c); }
      } else { g.hub.spawnCiv({ x: w.x, y, z: w.z }, { dress: m.dress }); g.brains[g.brains.length - 1].scare(g.player.root.x, g.player.root.z, 30); }
    }
    if (this.exits.every(X => X.out)) v.ai = null;   // (empty now: the dead stay where they slumped)
  }
  update(dt) {
    const v = this.v, g = this.game, pl = g.player, I = v.input;
    if (this.done) { this.exitStep(dt); return; }
    if (v.dead) { this.bail(); return; }
    if (this.gun) this.poseLean(dt);
    if (v.rider) { this.bail(); return; }
    // (hit, shot at, rammed: they're out of there)
    if (v.hp < this.hp0 - 4 || (this.mode === 'traffic' && g.shotAt && performance.now() - g.shotAt.t < 500 && Math.hypot(g.shotAt.x - v.pos.x, g.shotAt.z - v.pos.z) < 30)) {
      if (this.mode === 'traffic') { this.panicT = (this.panicT || 0) + 1; }
      this.hp0 = v.hp;
      // (a car chasing yours keeps coming till it's well shot up)
      if ((this.mode === 'assault' && !(this.chasing && v.hp > v.def.hp * 0.4)) || v.hp < v.def.hp * 0.4) { this.bail(); return; }
    }
    // traffic out of your sight-lines (80 m off; back on at 65): no physics, no wheels, just carried along
    // its lane at a steady pace, corner to corner, till you come near
    if (this.mode === 'traffic' && !this.panicT) {
      const P = pl.seat ? pl.seat.pos : pl.root, d = Math.hypot(P.x - v.pos.x, P.z - v.pos.z);
      if (!v.glide && d > 80 && v.hp >= v.def.hp * 0.9) this.startGlide();
      else if (v.glide && d < 65) this.endGlide();
      if (v.glide) return;
    }
    const fwd = v.axis(2, _v), sp = v.vel.dot(fwd);
    let gx, gz, want;
    // you're driving: they give chase, alongside or on your tail, and shoot at you out of the windows
    // (a technical's man on the gun in the back)
    const yours = pl.alive && pl.seat && pl.seat !== v && pl.seat.kind !== 'heli' && !pl.seat.dead ? pl.seat : null;
    this.chasing = this.mode === 'assault' && !this.o.to && !!yours && Math.hypot(yours.pos.x - v.pos.x, yours.pos.z - v.pos.z) < 320;
    if (this.chasing) {
      const Y = yours, ys = Y.vel.length(), lead = Math.min(1.2, Math.hypot(Y.pos.x - v.pos.x, Y.pos.z - v.pos.z) / 30);
      gx = Y.pos.x + Y.vel.x * lead; gz = Y.pos.z + Y.vel.z * lead;
      const d = Math.hypot(Y.pos.x - v.pos.x, Y.pos.z - v.pos.z);
      { const R = this.roadGoal(gx, gz, dt); gx = R.x; gz = R.z; }
      want = Math.max(9, ys + (d > 40 ? 9 : d > 18 ? 4 : d < 9 ? -3 : 1));
      this.shoot(dt, Y, d);
    } else if (this.mode === 'assault') {
      // (a carload for the block: to the block; otherwise straight at you)
      const T = this.o.to || pl.root;
      gx = T.x; gz = T.z;
      const d = Math.hypot(gx - v.pos.x, gz - v.pos.z);
      { const R = this.roadGoal(gx, gz, dt); gx = R.x; gz = R.z; }
      if (d < 28) { I.thr = 0; I.brake = 1; I.steer = 0; if (Math.abs(sp) < 1.5) this.bail(); return; }
      want = d < 60 ? 9 : 17;
      // (not getting any closer: wedged on something, or lost: out on foot)
      this.progT = (this.progT || 0) + dt;
      if (this.progT > 10) { if (this.progD != null && this.progD - d < 3 && Math.abs(sp) < 3) { this.bail(); return; } this.progT = 0; this.progD = d; }
    } else {
      if (Math.hypot(this.goal.x - v.pos.x, this.goal.z - v.pos.z) < 6) this.pickNext();
      gx = this.goal.x; gz = this.goal.z;
      const d = Math.hypot(gx - v.pos.x, gz - v.pos.z);
      const X = this.at;
      want = d < 18 && !(X?.adj?.length >= 3) ? 5.5 : 11;
      if (this.panicT) want = 16;
      // a crossing ahead: its light. Stopped at the line on red (and on yellow, unless too close to stop)
      if (!this.panicT && X?.adj?.length >= 3 && g.env.tlMats) {
        const st = lightOf(Math.abs(this.dir[0]) > Math.abs(this.dir[1]) ? 'A' : 'B', g.lightT || 0);
        const dn = Math.hypot(X.x - v.pos.x, X.z - v.pos.z), line = (Math.abs(this.dir[0]) > Math.abs(this.dir[1]) ? X.hx : X.hz) + 3 || 7, gap = dn - line;
        if (st !== 'G' && gap > -0.5 && gap < 30 && !(st === 'Y' && gap < sp * sp / 8 + 1)) want = Math.min(want, gap < 1.2 ? 0 : Math.max(2, gap * 0.6));
        else if (gap < 18) want = Math.min(want, 7);
      }
      // (somebody in the road ahead: stop for them)
      for (const c of g.characters) {
        if (!c.alive || c.seat) continue;
        const dx = c.root.x - v.pos.x, dz = c.root.z - v.pos.z, ahead = dx * fwd.x + dz * fwd.z, side = Math.abs(dx * fwd.z - dz * fwd.x);
        if (ahead > 0 && ahead < 11 && side < 1.8) { want = 0; break; }
      }
      for (const o of g.vehicles) {
        if (o === v) continue;
        const dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z, ahead = dx * fwd.x + dz * fwd.z, side = Math.abs(dx * fwd.z - dz * fwd.x);
        // (a car ahead in the lane: keep back from it, as fast as it goes)
        if (ahead > 0 && ahead < 20 && side < 2) { const os = o.vel.dot(fwd); want = Math.min(want, ahead < 6.5 ? 0 : Math.max(0, os + (ahead - 9) * 0.6)); }
        // (one crossing just ahead, off to the side: give way to it. Only one of the two gives way, by
        // which came first, so two at a crossing never both sit waiting for the other)
        else if (ahead > 1 && ahead < 11 && side < 4.5 && (o.id ?? 0) < (v.id ?? 0)) { if (o.vel.lengthSq() > 1 || side < 3) want = Math.min(want, ahead < 6 ? 0 : 2); }
      }
      if (pl.seat && pl.seat !== v) { const o = pl.seat, dx = o.pos.x - v.pos.x, dz = o.pos.z - v.pos.z, ahead = dx * fwd.x + dz * fwd.z, side = Math.abs(dx * fwd.z - dz * fwd.x); if (ahead > 0 && ahead < 12 && side < 2.2) want = 0; }
    }
    // steer for the goal, ease off for the turn
    const ang = Math.atan2(gx - v.pos.x, gz - v.pos.z) - Math.atan2(fwd.x, fwd.z);
    const a = Math.atan2(Math.sin(ang), Math.cos(ang));
    I.steer = clamp(a * 1.6, -1, 1) * STEER_SIGN;
    if (Math.abs(a) > 0.6) want = Math.min(want, 5);
    I.hand = 0;
    if (sp < want - 0.5) { I.thr = clamp((want - sp) / 4, 0.25, 1); I.brake = 0; }
    else if (sp > want + 1) { I.thr = 0; I.brake = clamp((sp - want) / 5, 0.2, 1); }
    else { I.thr = 0.15; I.brake = 0; }
    if (want === 0) { I.thr = 0; I.brake = 1; }
    // wedged on something: back off and try again
    if (want > 2 && Math.abs(sp) < 0.6) this.stuckT += dt; else this.stuckT = Math.max(0, this.stuckT - dt);
    if (this.stuckT > 2.5) { this.reverseT = 1.6; this.stuckT = 0; }
    if (this.reverseT > 0) { this.reverseT -= dt; I.thr = -0.7; I.brake = 0; I.steer = -I.steer; }
    if (this.mode === 'assault' && !this.chasing && this.reverseT <= 0 && this.stuckT > 1.5 && Math.hypot(pl.root.x - v.pos.x, pl.root.z - v.pos.z) < 90) this.bail();
    // chasing you off the road: bogged down or wedged and backing off hasn't helped, so out and after
    // you on foot (only when you're near enough to be worth running at)
    if (this.chasing) {
      this.bogT = Math.abs(sp) < 2.5 && want > 4 ? (this.bogT || 0) + dt : Math.max(0, (this.bogT || 0) - dt * 2);
      if (this.bogT > 7 && Math.hypot(pl.root.x - v.pos.x, pl.root.z - v.pos.z) < 140) { this.bail(); return; }
    }
  }
  // the way there by road (off it the going's hard): the next point along the GPS's route that's a
  // little way ahead, worked out again every couple of seconds; the last stretch straight at it
  roadGoal(tx, tz, dt) {
    const g = this.game, v = this.v, d = Math.hypot(tx - v.pos.x, tz - v.pos.z);
    if (d < 70 || !g.env.offroad) return { x: tx, z: tz };
    if (!g.gps || g.gps.env !== g.env) return { x: tx, z: tz };
    this.rT = (this.rT || 0) - dt;
    if (this.rT <= 0 || !this.path) { this.rT = 2; this.path = g.gps.route(v.pos.x, v.pos.z, tx, tz); }
    const P = this.path; let best = P[P.length - 1];
    for (let i = 1; i < P.length; i++) if (Math.hypot(P[i].x - v.pos.x, P[i].z - v.pos.z) > 14) { best = P[i]; break; }
    return best;
  }
  // firing on your car: out of the side window toward you (pistols, a gang's uzis), or off the
  // technical's post. Short bursts, wild at speed
  shoot(dt, Y, d) {
    const g = this.game, v = this.v;
    this.shootT = (this.shootT ?? 1.5) - dt;
    if (this.shootT > 0 || d > (v.gunKey ? 120 : 65)) return;
    const w = this.wpn || (this.wpn = v.gunKey ? { ...WEAPONS[v.gunKey], spread: WEAPONS[v.gunKey].spread * 0.6 } : WEAPONS[this.o.gang ? pick(['uzi', 'glock', 'm1911', 'uzi']) : pick(['glock', 'm1911', 'revolver', 'pistol'])] || WEAPONS.pistol);
    const P = this.proxy || (this.proxy = { isPlayer: false, seat: v, root: v.pos, alive: true, focus: 0 });
    const tgt = new THREE.Vector3(Y.pos.x + (Math.random() - 0.5) * 2.4, Y.pos.y + 0.5 + Math.random() * 0.8, Y.pos.z + (Math.random() - 0.5) * 3.2);
    let pos;
    if (v.gunKey) {
      // (the gun swung round onto you)
      const l = v.toLocal(tgt, new THREE.Vector3());
      if (l) { v.tYaw = Math.atan2(l.x, l.z); v.tPitch = clamp(Math.atan2(l.y - 1.3, Math.hypot(l.x, l.z)), -0.3, 0.5); }
      pos = v.gunMuzzle(new THREE.Vector3());
    } else {
      // (the window on your side of their car)
      const S = v.def.seat?.pelvis || [0.36, 0.2, -0.28], side = Math.sign((Y.pos.x - v.pos.x) * v.axis(0, _v).x + (Y.pos.z - v.pos.z) * v.axis(0, _v).z) || 1;
      pos = v.toWorld(new THREE.Vector3(side * 1.05, S[1] + 0.8, S[2] + 0.2), new THREE.Vector3());
      // (out of the window with it, turned toward you)
      const lt = v.toLocal(tgt, new THREE.Vector3()); this.leanSide = side; this.leanYaw = Math.atan2(lt.x, lt.z); this.leanT = 1.2;
      if (this.lean < 0.6) { this.shootT = 0.15; return; }   // (not out far enough yet)
    }
    const sp = v.vel.length(), dir = tgt.sub(pos).normalize();
    dir.x += (Math.random() - 0.5) * (0.04 + sp * 0.002); dir.y += (Math.random() - 0.5) * 0.03; dir.z += (Math.random() - 0.5) * (0.04 + sp * 0.002); dir.normalize();
    g.gunfire.fire(P, pos, dir, w);
    g.onCombat?.(); g.shotAt = { x: v.pos.x, z: v.pos.z, t: performance.now() };
    this.burst = (this.burst || 0) + 1;
    const n = v.gunKey ? 8 + Math.floor(Math.random() * 10) : w.auto ? 5 : 3;
    if (this.burst >= n) { this.burst = 0; this.shootT = rand(0.9, 2.2); } else this.shootT = Math.max(w.cd || 0.1, v.gunKey ? 0 : 0.18) * (w.auto || v.gunKey ? 1 : rand(1.5, 3));
  }
}
export let STEER_SIGN = 1;

// ---- talking: a panel with who it is, what they've got for you, and (at the shops) what's for sale
export class Talk {
  constructor(game) {
    this.game = game; this.open = false;
    const css = document.createElement('style');
    css.textContent = `
#talk{position:fixed;inset:0;display:none;z-index:46;background:rgba(6,7,8,.72);align-items:center;justify-content:center;font-family:"Courier New",monospace;color:#e6e1d5}
#talk.on{display:flex}
#talk .pan{background:rgba(16,17,20,.96);border:1px solid #2f3238;padding:18px 22px;width:620px;max-height:86vh;overflow:auto}
#talk h2{margin:0;font-size:16px;letter-spacing:6px;color:#d4a017;font-weight:normal}
#talk h4{margin:2px 0 12px;font-size:10px;letter-spacing:4px;color:#7e796e;font-weight:normal}
#talk .say{font-size:13px;line-height:1.6;margin-bottom:14px;color:#c9c3b2;font-style:italic}
#talk .job{border:1px solid #33363c;background:#0c0d0f;padding:10px 12px;margin:8px 0}
#talk .job b{letter-spacing:3px;font-weight:normal;color:#e6e1d5}
#talk .job .pay{float:right;color:#7dcf7a;letter-spacing:2px}
#talk .job p{margin:6px 0;font-size:12px;color:#b8b2a2;line-height:1.5}
#talk .job small{font-size:10px;letter-spacing:2px;color:#7e796e}
#talk .btn{font-size:11px;letter-spacing:3px;padding:7px 12px;margin:8px 8px 0 0;background:#2b2f35;color:#e6e1d5;border:0;cursor:pointer;font-family:inherit}
#talk .btn:hover{background:#3c424a}
#talk .btn.go{background:#4a3a10;color:#f0d890}
#talk .btn.go:hover{background:#6a5418}
#talk .btn[disabled]{opacity:.35;cursor:default}
#talk .gun{display:flex;align-items:center;gap:10px;border-bottom:1px solid #22252a;padding:5px 0;font-size:12px;letter-spacing:2px}
#talk .gun span{flex:1}
#talk .gun i{font-style:normal;color:#7dcf7a;width:80px;text-align:right}
#talk .cash{float:right;color:#7dcf7a;font-size:14px;letter-spacing:3px}`;
    document.head.appendChild(css);
    const el = this.el = document.createElement('div'); el.id = 'talk';
    el.innerHTML = '<div class="pan" id="talkp"></div>';
    document.body.appendChild(el);
    el.addEventListener('mousedown', (e) => { if (e.target === el) this.close(); });
  }
  show(npc) {
    const g = this.game;
    this.npc = npc; this.open = true; this.el.classList.add('on'); this.tab = 'main';
    if (document.pointerLockElement) document.exitPointerLock?.();
    g.audio.play('switch', 0.5);
    this.render();
  }
  close() {
    if (!this.open) return;
    this.open = false; this.el.classList.remove('on');
    const g = this.game; g.keys = {}; g.mouseDown = false; g.focusHeld = false;
    if (g.running && !g.paused && !g.inv.open) g.regainMouse();
  }
  render() {
    const g = this.game, C = g.career, n = this.npc, H = g.hub, p = $('talkp');
    const btn = (label, fn, cls = '', dis = false) => { const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label; b.disabled = dis; b.onclick = () => { fn(); }; return b; };
    p.innerHTML = `<span class="cash">${money(C.cash)}</span><h2>${n.name}</h2><h4>${n.title}</h4><div class="say">"${n.line}"</div>`;
    if (this.tab === 'ware' && n.role === 'contact') { H.warePanel(p, btn, () => this.render(), () => { this.tab = 'main'; this.render(); }); return; }
    if (this.tab === 'guns') {
      p.insertAdjacentHTML('beforeend', `<h4>FIREARMS · YOU'RE LEVEL ${C.level} (${C.toNext} JOB${C.toNext > 1 ? 'S' : ''} TO THE NEXT) · BETTER IRON COMES OUT FOR PEOPLE WHO'VE PROVEN THEMSELVES</h4>`);
      for (const k of [...n.guns].sort((a, b) => (GUN_LEVEL[a] || 1) - (GUN_LEVEL[b] || 1))) {
        const w = WEAPONS[k]; if (!w) continue;
        const row = document.createElement('div'); row.className = 'gun';
        row.innerHTML = `<span>${w.name} <small style="color:#7e796e">${slotOf(w) === 'long' ? 'LONGARM' : 'SIDEARM'} · ${(ammoClass(w) || '').toUpperCase()}</small></span><i>${money(GUN_PRICES[k])}</i>`;
        const own = g.inventory.includes(k), lv = GUN_LEVEL[k] || 1, locked = C.level < lv;
        row.appendChild(btn(locked ? `LEVEL ${lv}` : own ? 'OWNED' : 'BUY', () => { H.buyGun(k); this.render(); }, '', locked || own || C.cash < GUN_PRICES[k]));
        p.appendChild(row);
      }
      p.appendChild(btn('BACK', () => { this.tab = 'main'; this.render(); }));
      return;
    }
    // the job they've got going with you, or what they're offering
    const job = C.job;
    if (job && job.giver === n.role) {
      p.insertAdjacentHTML('beforeend', `<div class="job"><b>${job.title}</b><span class="pay">${money(job.pay)}</span><p>${job.text}</p><small>${job.how} · IN PROGRESS</small></div>`);
      p.appendChild(btn('CALL IT OFF', () => { C.job = null; C.save(g); H.refreshMarks(); g.msg('JOB DROPPED'); this.render(); }));
    } else if (n.role in GIVERS && AIR_GIVERS.includes(n.role) && C.benched > 0) {
      p.insertAdjacentHTML('beforeend', `<div class="say">${n.role === 'contact' ? 'You got yourself killed out there. I can\'t put someone that careless on anything that matters.' : 'I heard what happened. I can\'t have my name near anybody that reckless.'} Do some smaller work around town and show me you can keep your head down. <b>${C.benched} more job${C.benched > 1 ? 's' : ''}</b> for the sheriff, Big Ray or Twitch.</div>`);
    } else if (n.role in GIVERS) {
      const offers = H.offersFor(n.role);
      if (!offers.length) p.insertAdjacentHTML('beforeend', '<div class="say">Nothing right now. Come back tomorrow.</div>');
      for (const o of offers) {
        const d = document.createElement('div'); d.className = 'job';
        d.innerHTML = `<b>${o.title}</b><span class="pay">${money(o.pay)}</span><p>${o.text}</p><small>${o.how}</small><br>`;
        d.appendChild(btn(job ? 'FINISH YOUR OTHER JOB FIRST' : 'TAKE THE JOB', () => { H.accept(o); this.close(); }, 'go', !!job));
        p.appendChild(d);
      }
    }
    if (n.dmv) {
      const cand = [g.player?.seat, g.lastVeh, H.myCar].find(v => v && !v.dead && v.kind !== 'heli' && !(v.reg >= 0) && g.player && Math.hypot(v.pos.x - g.player.root.x, v.pos.z - g.player.root.z) < 80);
      const G = C.garage || [];
      p.insertAdjacentHTML('beforeend', `<h4>REGISTERED · ${G.length} / ${GARAGE_MAX} · KEPT AT YOUR WAREHOUSE, AS YOU LEFT THEM</h4>`);
      G.forEach((d, i) => {
        const row = document.createElement('div'); row.className = 'gun';
        row.innerHTML = `<span><i style="display:inline-block;width:12px;height:12px;background:#${(d.paint ?? 0x777777).toString(16).padStart(6, '0')};margin-right:8px;vertical-align:middle;font-style:normal"></i>${d.kind.toUpperCase()} <small style="color:#7e796e">TANK ${Math.round((d.fuel ?? 1) * 100)}% · TRUNK ${(d.trunk || []).filter(c => c).length} THINGS</small></span>`;
        if (d.town) row.insertAdjacentHTML('beforeend', '<small style="color:#8a8a8a">OFF THE STREET HERE · CAN\'T BE SCRAPPED</small>');
        else row.appendChild(btn('SCRAP IT', () => { H.unregister(i); this.render(); }));
        p.appendChild(row);
      });
      if (cand) p.appendChild(btn(`REGISTER THE ${cand.name} OUTSIDE · ${money(REG_FEE)}`, () => { H.register(cand); this.render(); }, 'go', G.length >= GARAGE_MAX || C.cash < REG_FEE));
      else p.insertAdjacentHTML('beforeend', '<div class="say">Bring a car round front and I\'ll do the paperwork. One off the street round here, I\'ll register, but I won\'t scrap it after: those have owners.</div>');
    }
    if (n.role === 'contact') {
      if (C.recover) {
        const got = C.recover.cells.filter(c => c && c.ref == null).length;
        if (!got && C.recoverNote) p.insertAdjacentHTML('beforeend', `<div class="say">${C.recoverNote}</div>`);
        else p.appendChild(btn(`YOUR GEAR · ${got} THING${got > 1 ? 'S' : ''} MY PEOPLE GOT BACK`, () => { this.close(); g.inv.show({ name: 'RECOVERED GEAR', grid: C.recover, cash: 0, recovered: true }); }, 'go'));
        if (!got) { C.recover = null; C.recoverNote = null; C.save(g); }
      }
      p.appendChild(btn('THE WAREHOUSE · UPGRADES & REPAIRS', () => { this.tab = 'ware'; this.render(); }, 'go'));
    }
    if (n.shop) p.appendChild(btn(n.shop === 'guns' ? 'AMMO & PLATES' : n.shop === 'trader' ? 'TRADE' : 'BROWSE THE SHELVES', () => { H.openShop(n.shop); this.close(); }, 'go'));
    if (n.guns) p.appendChild(btn('FIREARMS', () => { this.tab = 'guns'; this.render(); }, 'go'));
    p.appendChild(btn('LEAVE', () => { this.tab = 'main'; this.close(); }));
  }
}

// ---- the whole of it: setting up home or the job's ground, and keeping track
export class Hub {
  constructor(game) { this.game = game; this.npcs = []; this.cars = []; this.marks = []; this.ride = null; }
  get C() { return this.game.career; }
  // ---- people
  spawnPerson(kind, at, heading, wpn, dress) {
    const g = this.game, env = g.env;
    g.dressNext = dress || null;
    const c = new Character(g, kind, at.x, at.z, heading, wpn || WEAPONS.fists);
    g.dressNext = null;
    c.teleport(at.x, at.y ?? env.groundAt(at.x, at.z, 1e4), at.z);
    c.speed = 1.3; c.physCapable = true; c.physical = false; c.laneZ = at.z; c.aiming = false;
    g.characters.push(c);
    return c;
  }
  spawnCiv(at, o = {}) {
    const g = this.game, c = this.spawnPerson('drone', at, o.h ?? rand(0, 6.28), null, o.dress || civDress());
    c.civ = true; if (o.npc) c.npc = o.npc;
    g.brains.push(new CivBrain(c, g, { mode: o.mode || 'walk', nav: g.env.town?.nav, home: o.home }));
    return c;
  }
  // ---- bosses: a named, armoured, heavily armed leader with a crew round him, four times as hard to put
  // down (twice through the head), who calls out as you come; his bar shows on screen while he's near, and
  // he drops a crate of the good stuff
  spawnBoss(at, G, title) {
    const g = this.game, pl = g.player, B = pick(BOSSES), th = g.env.theme;
    const camo = { forest: 0x3f4630, jungle: 0x4a5030, desert: 0x9a8462 }[th] ?? 0x15181c;
    g.dressNext = { shirt: B.shirt ?? camo, pants: B.pants ?? 0x1e2024, vest: B.vest ?? 0x15181c, helmet: B.helmet === false ? undefined : 0x5a1418, headband: B.helmet === false ? 0xb0141a : undefined, strap: 0xb0141a, gloves: 0x1e2024, shades: !!B.shades, chain: !!B.chain };   // (a boss wears red: a blood-red sash, a red helmet or headband)
    g.spawnArena('brute', WEAPONS[pick(B.guns.filter(k => WEAPONS[k]))] || WEAPONS.m249, at);
    g.dressNext = null;
    const c = g.characters[g.characters.length - 1], br = g.brains[g.brains.length - 1];
    // (tougher than his men: twice the punishment, twice the blood to lose)
    for (const k in c.health) c.health[k] *= 2;
    c.bloodMax *= 2; c.blood = c.bloodMax;
    c.boss = { name: B.name, title: title || B.title, hp0: Object.values(c.health).reduce((a, b) => a + b, 0), lines: B.lines, said: 0, sayT: 0, looted: false };
    c.heading = c.wantHeading = Math.atan2(pl.root.x - at.x, pl.root.z - at.z);
    if (G && br) { br.guard = G; G.chars.push(c); }
    (this.bosses || (this.bosses = [])).push(c);
    return c;
  }
  bossTick(dt) {
    const g = this.game, pl = g.player; if (!this.bosses?.length || !pl) { this.bossBar(null); return; }
    let near = null, nd = 1e9;
    for (const c of this.bosses) {
      if (c.removed) continue;
      const B = c.boss, d = Math.hypot(c.root.x - pl.root.x, c.root.z - pl.root.z);
      const down = !c.alive || (!c.conscious && c.hp <= 0) || c.health.torso <= 0 || c.health.head <= 0;
      if (down) {
        if (!B.looted) {
          B.looted = true;
          const grid = new Grid(BOX_N), gk = pick(['m249', 'rpk', 'svd', 'scarl', 'hk416', 'm14', 'saiga', 'mk18', 'm24', 'ak15', 'acr', 'mk12', 'vepr12', 'g3', 'tommy', 'python'].filter(k => WEAPONS[k] && ITEMS['gun_' + k]));
          if (gk) { const w = WEAPONS[gk], id = 'gun_' + gk, i = grid.spot(id); if (i >= 0) grid.place(i, { id, n: 1, c: Math.round(rand(0.75, 1) * 100) / 100, a: w.magSize || 0 }); const cls = ammoClass(w); if (cls && !w.noReload) grid.add(AMMO_ITEM[cls], (w.magSize || 10) * 3); }
          for (const id of ['plate', 'plate', 'injector', 'injector']) if (ITEMS[id]) grid.add(id, 1);
          const y = g.env.groundAt(c.pelvis.x, c.pelvis.z, c.pelvis.y + 1);
          const box = g.addContainer('stash', c.pelvis.x + 0.8, y, c.pelvis.z, Math.random() * 6.28, grid, Math.floor(rand(150, 400)) * 5);
          if (box) box.name = `${B.name}'S STASH`;
          if (g.mission) g.mission.bonus = (g.mission.bonus || 0) + 750;
          g.announce(`${B.name} IS DOWN · +$750 BONUS · HIS STASH IS BY THE BODY`);
          g.marks = (g.marks || []).filter(m => m.boss !== c);
        }
        continue;
      }
      // (he calls out: once when you're close, then now and then when hit or closing)
      B.sayT -= dt;
      if (d < 40 && B.sayT <= 0 && c.conscious) {
        B.sayT = rand(9, 16);
        import('./voice.js').then(V => V.say(c, pick(B.lines), 1, g.audio)).catch(() => {});
        if (!B.said++) g.announce(`${B.name} · ${B.title}`);
      }
      if (d < nd) { nd = d; near = c; }
    }
    this.bossBar(near && nd < 70 ? near : null);
  }
  bossBar(c) {
    let el = this._bossEl;
    if (!c) { if (el) el.style.display = 'none'; return; }
    if (!el) {
      el = this._bossEl = document.createElement('div');
      el.style.cssText = 'position:fixed;top:54px;left:50%;transform:translateX(-50%);width:420px;max-width:60vw;z-index:30;pointer-events:none;font:12px "Courier New",monospace;letter-spacing:3px;color:#e8d8b0;text-align:center;text-shadow:0 0 6px #000';
      el.innerHTML = '<div class="n"></div><div style="height:7px;margin-top:4px;background:rgba(0,0,0,.55);border:1px solid rgba(232,216,176,.45)"><div class="f" style="height:100%;background:linear-gradient(90deg,#8a1010,#d4381e)"></div></div>';
      document.body.appendChild(el);
    }
    const B = c.boss, hp = Object.values(c.health).reduce((a, b) => a + Math.max(0, b), 0);
    el.style.display = 'block'; el.querySelector('.n').textContent = `${B.name} · ${B.title}`;
    el.querySelector('.f').style.width = `${Math.max(0, Math.min(100, Math.min(hp / B.hp0, c.blood / c.bloodMax, c.health.torso / (B.hp0 * 0.25)) * 100))}%`;
  }
  spawnHostile(kind, at, gang) {
    const g = this.game, pl = g.player;
    g.spawnArena(kind, gang ? WEAPONS[Math.random() < 0.05 ? pick(['uzi', 'ak47']) : pick(['glock', 'm1911', 'revolver', 'pistol', 'shotgun', 'obrez'])] : null, at);
    const c = g.characters[g.characters.length - 1];
    if (gang) c.gangName = typeof gang === 'string' ? gang.toUpperCase() : 'SOUTHSIDE CREW';
    c.heading = c.wantHeading = Math.atan2(pl.root.x - at.x, pl.root.z - at.z);
    return c;
  }
  // ---- setting up home
  setupHub() {
    const g = this.game, env = g.env, T = env.town, C = this.C, P = T.places;
    this.npcs = []; this.cars = []; this.ride = null; this.trafficT = 0; this.game.audio.engineStop?.('ride');
    const face = (pl, from) => Math.atan2(pl.out.x - from.x, pl.out.z - from.z);
    const giver = (role, at, h, dress, extra = {}) => {
      if (!at) return;
      const G = GIVERS[role] || {};
      const c = this.spawnCiv(at, { mode: 'stand', h, home: { x: at.x, z: at.z, h }, dress, npc: { role, name: extra.name || G.name, title: extra.title || G.title, line: pick(extra.hello || G.hello), ...extra } });
      c.god = true; c.npc.fearless = true;   // (the work's givers: no harm comes to them, and nothing rattles them)
      this.npcs.push(c);
    };
    if (P.warehouse) giver('contact', P.warehouse.contact, P.warehouse.rot * Math.PI / 2 + Math.PI, { shirt: 0x22252a, pants: 0x22252a, shades: true });
    if (P.gunshop) giver('gunsmith', P.gunshop.in, face(P.gunshop, P.gunshop), { shirt: 0x5a4a2a, pants: 0x34445e, cap: 0x2a3a2a }, { name: 'EARL', title: 'Guns & Ammo', hello: ['Cash only.', 'Look, don\'t touch.', 'Background check\'s in the back. Ha.'], shop: 'guns', guns: Object.keys(GUN_PRICES).filter(k => WEAPONS[k]) });
    if (P.store) giver('clerk', P.store.in, face(P.store, P.store), { shirt: 0x8a1e1e, pants: 0x2b2f38 }, { name: 'DOTTIE', title: 'General Store', hello: ['Morning, hon.', 'Find everything all right?', 'We close at six.'], shop: 'store' });
    if (P.police) giver('sheriff', P.police.out, face(P.police, P.police), { shirt: 0x1e2a44, pants: 0x1e2a44, cap: 0x14243a, shades: true });
    if (P.cityhall) giver('mayor', P.cityhall.out, face(P.cityhall, P.cityhall), { shirt: 0x2a2c34, pants: 0x2a2c34 });
    if (P.cityhall?.in) giver('dmv', P.cityhall.in, face(P.cityhall, P.cityhall) + Math.PI, { shirt: 0x6a7a8a, pants: 0x2a2c34 }, { name: 'MARGE', title: 'DMV · Vehicle Registration', hello: ['Take a number.', 'Form 12-B. In triplicate.', 'Next.'], dmv: true });
    if (P.bar) giver('boss', P.bar.out, face(P.bar, P.bar), { shirt: 0x1a1614, pants: 0x1c1c1e, chain: true, bandana: 0x9b2d20 });
    if (P.dealer) giver('dealer', P.dealer.out, face(P.dealer, P.dealer), { shirt: 0x3a4a2a, pants: 0x34445e, hood: 0x3a4a2a });
    // townsfolk on the sidewalks
    const nav = T.nav;
    for (let i = 0; i < 18; i++) { const p = pick(nav); this.spawnCiv({ x: p.x + rand(-0.5, 0.5), y: p.y, z: p.z + rand(-0.5, 0.5) }); }
    // your car: at the warehouse (or wherever you came back to)
    const home = C.home || 'warehouse';
    if (C.garage == null) C.garage = [{ kind: 'suv', paint: CAR_PAINT[Math.floor(Math.random() * CAR_PAINT.length)], fuel: 1, trunk: null }];
    const ride = home === 'exit' ? C.ride : null, bays = P.warehouse?.bays || (P.warehouse?.car ? [P.warehouse.car] : []);
    this.myCar = null;
    const AC = C.airCar;
    C.garage.forEach((d, i) => { if (ride && ride.reg === i) return; if (AC && AC.reg === i) return; const b = bays[i]; if (b) { const v = this.spawnCar({ ...d, reg: i }, b); if (!this.myCar) this.myCar = v; } });
    let rideCar = null;
    if (AC && env.airport) { const v = this.spawnCar(AC, AC); v.airCar = true; if (!(AC.reg >= 0)) v.fromJob = !AC.town; }   // (still where you left it at the airfield)
    if (ride) { const at = this.exitSpot(4); rideCar = this.myCar = this.spawnCar(ride, at); rideCar.fromJob = true; }   // (driven home from a job: yours to register)
    // and where you start: home in the warehouse, off the plane at the airfield, or back down the highway
    const st = home === 'airport' && env.airport ? env.airport.jet.board : home === 'exit' ? this.exitSpot(0) : null;
    if (st) g.player.teleport(st.x, env.groundAt(st.x, st.z, 1e4), st.z);
    if (rideCar) g.enterVehicle(rideCar, 'drive');   // (back down the highway at the wheel)
    C.ride = null;
    C.home = 'warehouse';
    // your locker (once it's bought): at the stash spot in the warehouse, the same grid the save keeps
    this.lockerBox = null;
    if (P.warehouse?.stash) { const s = P.warehouse.stash; this.lockerBox = g.addContainer('locker', s.x, s.y, s.z, P.warehouse.rot * Math.PI / 2, C.locker, 0); this.lockerBox.name = 'WAREHOUSE STASH'; this.lockerBox.searched = true; }
    // come round after a death: patched up at the hospital, or the free clinic's half job
    if (C.woke) {
      const pl = g.player;
      if (C.woke === 'clinic') { pl.hp = pl.hpMax * 0.5; C.armor = 0; }
      setTimeout(() => g.announce(C.woke === 'clinic' ? 'FREE CLINIC · HALF PATCHED UP · NO ARMOR' : `PATCHED UP · ${money(C.woke === 'paid' ? (C.up.doc ? MED_BILL / 2 : MED_BILL) : 0)} MEDICAL BILL`), 600);
      setTimeout(() => g.msg('YOUR CONTACT\'S PEOPLE ARE GOING FOR YOUR GEAR · SEE HIM AT THE WAREHOUSE', 6), 3200);
      C.woke = null; C.save(g);
    }
    g.phone?.newSave();   // (first time home on this save: the contact texts about the phone)
    this.parkCurb(10);
    // a few cars about the streets
    for (let i = 0; i < 16; i++) this.addTraffic();
    this.refreshMarks();
    // a job in town: under way the moment you're home
    if (C.job?.type === 'war') C.job = null;   // (gang wars are off for now: an old one taken is dropped)
    if (C.job?.travel === 'local') this.startLocal();
  }
  exitSpot(off = 0) {
    const T = this.game.env.town, e = T.exit;
    // (facing into town, the way you'd be driving in off the highway: a car's nose is its +z)
    return { x: e.x + off, z: e.z, yaw: Math.atan2((T.cx ?? T.x) - e.x, (T.cz ?? T.z) - e.z) };
  }
  // cars parked at the curbs downtown: real ones, keys in (it's that kind of town)
  parkCurb(n) {
    const g = this.game, T = g.env.town; if (!T?.curb) return;
    for (const c of T.curb.slice().sort(() => Math.random() - 0.5).slice(0, n)) {
      if (g.vehicles.some(v => Math.hypot(v.pos.x - c.x, v.pos.z - c.z) < 5)) continue;
      const v = new (g.VehicleClass)(g, randomCar(g.env.theme), c.x, g.env.groundAt(c.x, c.z, 1e4), c.z, c.yaw + (Math.random() < 0.5 ? 0 : Math.PI));
      g.vehicles.push(v);
    }
  }
  // the town doesn't fill up: a car its driver got out of and left, a frightened passer-by, once
  // they're well away from you, are taken away (traffic and people keep coming in to replace them)
  tidy(dt) {
    if ((this.tidyT = (this.tidyT || 0) - dt) > 0) return;
    this.tidyT = 2;
    const g = this.game, pl = g.player, px = pl.root.x, pz = pl.root.z, far = (p, r) => Math.hypot(p.x - px, p.z - pz) > r;
    const mine = pl.seat || null;
    for (const v of this.cars.slice()) {
      if (v === mine || v.rider || v.gunner || (v.ai && !v.ai.done && !v.dead)) continue;
      if (!far(v.pos, 110)) continue;
      v.ai?.dropCrew?.(); v._crewGone?.(); v.dispose(); g.vehicles.splice(g.vehicles.indexOf(v), 1); this.cars.splice(this.cars.indexOf(v), 1);
    }
    const civs = g.characters.filter(c => c.civ && !c.npc && c.alive);
    for (const c of civs) {
      const br = g.brains.find(b => b.c === c);
      if (!(civs.length > 30 || br?.fear > 0) || !far(c.root, 120)) continue;
      c.dispose(); g.characters.splice(g.characters.indexOf(c), 1); g.brains = g.brains.filter(b => b.c !== c);
      civs.length--;
    }
  }
  addTraffic() {
    const g = this.game, T = g.env.town;
    for (let tries = 0; tries < 10; tries++) {
      const at = pick(T.nodes), okA = at.adj.filter(q => at.way?.get(q)?.ok !== false), to = pick(okA.length ? okA : at.adj), x = at.x, z = at.z;
      const dir = [Math.sign(to.x - at.x), Math.sign(to.z - at.z)];
      if (Math.hypot(x - g.player.root.x, z - g.player.root.z) < 40) continue;
      if (g.vehicles.some(v => Math.hypot(v.pos.x - x, v.pos.z - z) < 14)) continue;
      const v = new (g.VehicleClass)(g, randomCar(g.env.theme), x, g.env.groundAt(x, z, 1e4), z, Math.atan2(dir[0], dir[1]));
      g.vehicles.push(v);
      v.ai = new DriverBrain(v, g, { mode: 'traffic', town: T, at, to, dir });
      this.cars.push(v);
      return v;
    }
  }
  // ---- dying (the career): everything you carried is gone; the contact sends people for it and some
  // of it comes back (picked off by scavengers, or none at all); the bill comes out of your cash, or it's
  // the free clinic; any job is lost; the contact and the mayor won't use you till you've done two
  // smaller jobs for somebody else. Returns the line for the game-over screen
  died() {
    const g = this.game, C = this.C;
    const all = [];
    for (const c of C.bag.cells) if (c && c.ref == null && !c.id.startsWith('job_')) all.push(Grid.copy(c));
    for (const k of g.inventory || []) {
      const w = WEAPONS[k], id = gunItem?.(k) || 'gun_' + k; if (!w || w.melee || !ITEMS[id]) continue;
      all.push({ id, n: 1, c: C.cond[k] ?? 1, a: g.ammo?.[k]?.mag || 0 });
      for (const m of Object.values(C.mods[k] || {})) if (ITEMS[m]) all.push({ id: m, n: 1 });
    }
    const [none, pick] = SCAV[C.up.crew] || SCAV[0], rec = new Grid(RECOVER_N);
    // (anything from last time still waiting at the contact's: it's safe there)
    let kept = 0, old = 0;
    for (const c of C.recover?.cells || []) if (c && c.ref == null) { const i = rec.spot(c.id); if (i >= 0) { rec.place(i, Grid.copy(c)); old++; } }
    if (Math.random() >= none) for (const c of all) {
      if (c.n > 1) c.n = Math.round(c.n * (1 - Math.random() * pick * 1.6));   // (a stack: some taken out of it)
      if (c.n < 1 || Math.random() < pick) continue;
      const i = rec.spot(c.id); if (i < 0) continue; rec.place(i, c); kept++;
    }
    C.recover = rec; C.recoverNote = old && !kept ? null : !all.length ? 'You had nothing on you worth going back for.' : !kept ? 'My people went for your gear. Scavengers had been through it. There was nothing left.' : null;
    // nothing carried any more
    C.bag = new Grid(C.bagN); C.weapons = []; C.mags = {}; C.mods = {}; C.cond = {}; C.armor = 0;
    g.inventory = [];
    // the bill
    const bill = C.up.doc ? MED_BILL / 2 : MED_BILL;
    if (C.cash >= bill) { C.cash -= bill; C.woke = 'paid'; } else C.woke = 'clinic';
    // the job's gone, home to town, and the big work dries up for a while
    C.job = null; C.snap = null; C.ride = null; C.home = 'warehouse'; C.day++;
    g.mission = null;
    C.benched = 2; C.deaths++;
    g.phone?.died(C.woke === 'paid', bill, kept || old, !all.length && !old);
    C.save();
    return `EVERYTHING ON YOU IS GONE · ${C.woke === 'paid' ? `${money(bill)} MEDICAL BILL` : 'NO MONEY FOR THE BILL · THE FREE CLINIC'} · THE CONTACT AND THE MAYOR WON'T USE YOU FOR A WHILE`;
  }
  trustBack(job) {
    const C = this.C;
    if (C.benched > 0 && job && !AIR_GIVERS.includes(job.giver)) { C.benched--; this.game.phone?.trusted(C.benched); this.game.msg(C.benched ? `${C.benched} MORE JOB BEFORE THE BIG WORK COMES BACK` : 'THE CONTACT AND THE MAYOR WILL TALK TO YOU AGAIN', 5); }
  }
  // the warehouse tab at the contact's desk: what can be bought for the place, guns put right at the
  // bench, and the cars in the bays fixed up
  warePanel(p, btn, rerender, back) {
    const g = this.game, C = this.C;
    p.insertAdjacentHTML('beforeend', '<h4>THE WAREHOUSE · WHAT MONEY BUYS HERE</h4>');
    for (const [k, U] of Object.entries(UPGRADES)) {
      const l = C.up[k] || 0, max = l >= U.costs.length, cost = U.costs[l];
      const row = document.createElement('div'); row.className = 'job';
      row.innerHTML = `<b>${U.name}${U.costs.length > 1 ? ` · ${max ? 'MAXED' : `TIER ${l + 1} OF ${U.costs.length}`}` : max ? ' · BOUGHT' : ''}</b>${max ? '' : `<span class="pay">${money(cost)}</span>`}<p>${max ? 'Done.' : U.text(l)}</p>`;
      if (!max) row.appendChild(btn(C.cash < cost ? 'NOT ENOUGH CASH' : 'BUY', () => this.buyUpgrade(k), 'go', C.cash < cost));
      p.appendChild(row);
    }
    if (C.up.bench) {
      const worn = (g.inventory || []).filter(k => (C.cond[k] ?? 1) < 0.999);
      p.appendChild(btn(worn.length ? `WORKBENCH · PUT ${worn.length} GUN${worn.length > 1 ? 'S' : ''} RIGHT (FREE)` : 'WORKBENCH · YOUR GUNS ARE IN SHAPE', () => { for (const k of worn) C.cond[k] = 1; g.audio.play('magin', 0.6); g.msg('GUNS REPAIRED'); C.save(g); rerender(); }, '', !worn.length));
    }
    // the cars in the bays: what's broken on each, and the bill to fix it
    this.syncGarage();
    const G = C.garage || [];
    if (G.length) p.insertAdjacentHTML('beforeend', '<h4>REPAIRS · THE CARS IN YOUR BAYS</h4>');
    G.forEach((d, i) => {
      const hp = d.hp ?? 1, cost = this.repairCost(d), v = g.vehicles.find(q => q.reg === i && !q.dead);
      const row = document.createElement('div'); row.className = 'gun';
      row.innerHTML = `<span>${d.kind.toUpperCase()} <small style="color:#7e796e">${Math.round(hp * 100)}%${v?.dents ? ' · DENTED' : ''}</small></span>`;
      const fresh = hp >= 0.999 && !this.dented(v);
      row.appendChild(btn(fresh ? 'NOTHING TO FIX' : !v ? 'NOT HERE' : `REPAIR · ${money(cost)}`, () => this.repairCar(i), '', fresh || !v || C.cash < cost));
      p.appendChild(row);
    });
    p.appendChild(btn('BACK', back));
  }
  // standing in your warehouse (home, not on a job): the stash comes up with your inventory
  inWarehouse() {
    const g = this.game, W = g.env?.town?.places?.warehouse, p = g.player?.root;
    return !!(W && p && !g.mission && this.lockerBox && W.hw && Math.abs(p.x - W.x) < W.hw && Math.abs(p.z - W.z) < W.hd);
  }
  dented(v) { return !!v && (v.hp < v.def.hp - 0.5 || v.hullOff?.size > 0 || v.wheels?.some(w => w.gone)); }
  repairCost(d) { return Math.max(150, Math.round((1 - (d.hp ?? 1)) * 2400 / 50) * 50 + 150); }
  buyUpgrade(k) {
    const g = this.game, C = this.C, U = UPGRADES[k], l = C.up[k] || 0, cost = U.costs[l];
    if (cost == null || C.cash < cost) return;
    C.cash -= cost; C.up[k] = l + 1;
    if (k === 'pack') C.bag = Grid.from(C.bagN, C.bag.cells);
    if (k === 'locker') {
      C.locker = Grid.from(LOCKER_N[C.up.locker], C.locker.cells);
      if (this.lockerBox) this.lockerBox.grid = C.locker;
      else { const P = g.env.town?.places, s = P?.warehouse?.stash; if (s) { this.lockerBox = g.addContainer('locker', s.x, s.y, s.z, P.warehouse.rot * Math.PI / 2, C.locker, 0); this.lockerBox.name = 'WAREHOUSE STASH'; this.lockerBox.searched = true; } }
    }
    g.audio.play('magin', 0.7); g.msg(`${U.name} BOUGHT`); C.save(g);
    if (g.talk?.open) g.talk.render();
  }
  // a car fixed up in its bay: taken away and brought back like new (dents and all gone), its fuel,
  // radio and trunk as they were
  repairCar(i) {
    const g = this.game, C = this.C, d = C.garage?.[i], v = g.vehicles.find(q => q.reg === i && !q.dead);
    if (!d || !v) return; const cost = this.repairCost(d); if (C.cash < cost) return;
    if (g.player?.seat === v) g.leaveVehicle(g.player);
    const data = { ...this.carData(v), hp: 1 }, at = { x: v.pos.x, z: v.pos.z, y: v.pos.y - 1, yaw: Math.atan2(v.axis(2, new THREE.Vector3()).x, v.axis(2, new THREE.Vector3()).z) };
    v.dispose(); g.vehicles.splice(g.vehicles.indexOf(v), 1); const ci = this.cars.indexOf(v); if (ci >= 0) this.cars.splice(ci, 1);
    const nv = this.spawnCar({ ...data, reg: i }, at); if (this.myCar === v) this.myCar = nv;
    C.garage[i] = { ...data, reg: undefined }; C.cash -= cost;
    g.audio.play('magin', 0.7); g.msg(`${d.kind.toUpperCase()} REPAIRED`); C.save(g);
    if (g.talk?.open) g.talk.render();
  }
  // ---- jobs
  offersFor(role) {
    const C = this.C; C.offers = C.offers || {};
    if (!C.offers[role] || C.offers[role].day !== C.day) C.offers[role] = { day: C.day, list: Array.from({ length: role === 'contact' ? 3 : 2 }, () => makeOffer(role, C)) };
    C.offers[role].list = C.offers[role].list.filter(o => o.type !== 'war');
    return C.offers[role].list;
  }
  accept(o) {
    const g = this.game, C = this.C;
    C.job = { ...o, state: 'go' };
    for (const k in C.offers) C.offers[k].list = C.offers[k].list.filter(q => q.id !== o.id);
    C.save(g);
    g.audio.play('magin', 0.5);
    g.announce(`${o.title} · ${o.how}`);
    this.refreshMarks();
    if (o.travel === 'local') this.startLocal();
  }
  refreshMarks() {
    const g = this.game, env = g.env, C = this.C, M = [];
    if (env.town && !g.mission) {
      for (const c of this.npcs) if (c.alive && c.npc && c.npc.role in GIVERS) M.push({ x: c.root.x, z: c.root.z, col: C.job?.giver === c.npc.role ? '#7dcf7a' : '#ffcf4a', label: c.npc.name });
      if (env.town.places.gas) M.push({ x: env.town.places.gas.x, z: env.town.places.gas.z, col: '#4ad6c8', label: 'GAS STATION' });
      // the DMV (in City Hall), and your warehouse
      for (const c of this.npcs) if (c.alive && c.npc?.dmv) M.push({ x: c.root.x, z: c.root.z, col: '#4ad6c8', label: 'DMV' });
      if (env.town.places.warehouse && env.themeT?.town?.hub) M.push({ x: env.town.places.warehouse.x, z: env.town.places.warehouse.z, col: '#4ad6c8', label: 'YOUR WAREHOUSE' });
      // the shops: anyone with something to sell
      for (const c of this.npcs) if (c.alive && c.npc && (c.npc.shop || c.npc.guns) && !(c.npc.role in GIVERS)) M.push({ x: c.root.x, z: c.root.z, col: '#4ad6c8', label: c.npc.title.toUpperCase() });
      if (C.job?.travel === 'air' && env.airport) { const jet = C.job.ride === 'jet', B = jet ? env.airport.jet.board : env.airport.heli.board; M.push({ x: B.x, z: B.z, col: '#5aa8ff', label: jet ? 'YOUR JET' : 'YOUR HELICOPTER', gps: true }); }   // (right to the ride waiting for you, not just the gate)
      if (C.job?.travel === 'road') { const e = this.exitSpot(); M.push({ x: e.x, z: e.z, col: '#5aa8ff', label: 'HIGHWAY', gps: true }); }
      if (C.job?.travel === 'local' && env.town.places.gang) { const p = env.town.places.gang; M.push({ x: p.x, z: p.z, col: '#ff4a3a', label: 'THE BLOCK', gps: true }); }
    }
    if (g.mission) for (const m of this.objMarks()) M.push(m);
    if (g.mission && this.trader?.alive) M.push({ x: this.trader.root.x, z: this.trader.root.z, col: '#4ad6c8', label: 'TRADER' });
    if (g.mission) for (const S of this.cityShops || []) if (S.c.alive) M.push({ x: S.c.root.x, z: S.c.root.z, col: '#4ad6c8', label: S.label });
    if (g.mission) for (const s of env.gas || []) M.push({ x: s.x, z: s.z, col: '#4ad6c8', label: 'GAS STATION' });
    g.marks = M;
  }
  // ---- travel: off to the job (the job's ground is built from its seed), and home again
  depart() {
    const g = this.game, C = this.C, job = C.job; if (!job) return;
    this.snapshot();
    if (g.player?.seat) job.fuel = g.player.seat.fuel;
    this.syncGarage();
    // (flying out: the car you drove to the airfield is left parked where you got out of it, and waits there)
    if (job.travel === 'air' && !g.mission) { const lv = g.lastDriven; if (lv && !lv.dead && g.vehicles.includes(lv) && g.env.airport) { const A = g.env.airport; if (Math.hypot(lv.pos.x - A.x, lv.pos.z - A.z) < 260) C.airCar = { ...this.carData(lv), reg: lv.reg ?? -1, x: lv.pos.x, y: lv.pos.y, z: lv.pos.z, yaw: lv.yaw() }; } }
    const sv = g.player?.seat; C.ride = job.travel === 'road' && sv && sv.kind !== 'heli' && !sv.dead ? this.carData(sv) : null;
    g.mission = job; job.state = 'field'; C.save(g);
    this.fade(job.travel === 'air' ? `${job.ride === 'jet' ? 'WHEELS UP' : 'DUSTOFF'} · ${job.title}` : `ON THE ROAD · ${job.title}`, () => { g.reset(); g.announce(job.title); });
  }
  // what you set out with: put back if the job is quit
  snapshot() {
    const g = this.game, C = this.C; C.save(g);
    C.snap = JSON.parse(JSON.stringify({ bag: C.bag.cells, weapons: C.weapons, mags: C.mags, armor: C.armor, mods: C.mods || {} }));
  }
  canQuit() { return !!(this.game.mission || (this.C?.job?.travel === 'local' && this.obj?.local && !this.obj.done)); }
  // walking out on the job: home to the warehouse with what you left with (anything picked up there
  // is gone), the job dropped, $500 lost
  quitJob() {
    const g = this.game, C = this.C; if (!this.canQuit() || g.travelling) return false;
    const S = C.snap;
    if (S) { C.bag = Grid.from(C.bag.n, S.bag); C.weapons = S.weapons; C.mags = S.mags; C.armor = S.armor; C.mods = S.mods; }
    C.cash = Math.max(0, C.cash - 500);
    C.job = null; C.snap = null; C.home = 'warehouse'; C.day++;
    g.mission = null;
    C.save();
    this.fade('JOB ABANDONED · −$500', () => { g.reset(); g.announce('BACK AT THE WAREHOUSE'); });
    return true;
  }
  goHome(paid) {
    const g = this.game, C = this.C, job = C.job;
    if (paid && job) {
      C.cash += job.pay + (job.bonus || 0); C.done.push(job.id); C.rep[job.giver] = (C.rep[job.giver] || 0) + 1;
      if (job.item) C.bag.take(job.item.id, 1);
      this.trustBack(job); this.game.phone?.paid(job);
    }
    C.home = job?.travel === 'air' ? 'airport' : job?.travel === 'road' ? 'exit' : 'warehouse';
    { const sv = g.player?.seat; C.ride = job?.travel === 'road' && sv && sv.kind !== 'heli' && !sv.dead ? this.carData(sv) : null; this.syncGarage(); }
    C.job = paid ? null : job; if (C.job) C.job.state = 'go';
    C.day++;
    g.mission = null;
    C.save(g);
    this.fade(paid ? `JOB DONE · +${money(job.pay)}` : 'BACK HOME', () => { g.reset(); g.announce(paid ? `PAID ${money(job.pay)}` : 'HOME'); });
  }
  // ---- cars you own: what one is (to be rebuilt the same somewhere else), and building it
  carData(v) { return { hp: v.def?.hp ? Math.max(0.05, Math.min(1, v.hp / v.def.hp)) : 1, radio: !!v.radio, town: !!(v.townCar || (!this.game.mission && !v.fromJob && !(v.reg >= 0))), kind: v.kind, paint: v.paint, fuel: v.fuel ?? 1, trunk: v.trunk ? v.trunk.grid.cells.map(c => c && c.ref == null ? Grid.copy(c) : null) : null, reg: v.reg ?? -1 }; }
  dressCar(v, d) {
    v.mine = true; v.reg = d.reg ?? -1; v.townCar = !!d.town; if (d.radio != null) v.radio = d.radio; if (d.fuel != null) v.fuel = d.fuel; if (d.hp != null && v.def?.hp) v.hp = v.def.hp * d.hp;
    if (d.trunk) v.trunk = { kind: 'trunk', name: trunkName(v), grid: Grid.from(BOX_N, d.trunk), cash: 0, x: v.pos.x, y: v.pos.y, z: v.pos.z };
    else if (v.reg >= 0 || d.trunk === null) v.trunk = { kind: 'trunk', name: trunkName(v), grid: new Grid(BOX_N), cash: 0, x: v.pos.x, y: v.pos.y, z: v.pos.z };
    return v;
  }
  spawnCar(d, at) {
    const g = this.game, env = g.env;
    g.nextPaint = d.paint ?? null;
    const v = new (g.VehicleClass)(g, d.kind || 'suv', at.x, env.groundAt(at.x, at.z, at.y != null ? at.y + 1 : 1e4), at.z, at.yaw ?? 0);
    g.nextPaint = null; g.vehicles.push(v);
    return this.dressCar(v, d);
  }
  // the registered cars' tanks and trunks, as they are now
  syncGarage() {
    const C = this.C; if (!C.garage) return;
    for (const v of this.game.vehicles || []) if (v.reg >= 0 && C.garage[v.reg] && !v.dead) C.garage[v.reg] = { ...this.carData(v), reg: undefined };
  }
  register(v) {
    const g = this.game, C = this.C; if (!C.garage) C.garage = [];
    if (C.garage.length >= GARAGE_MAX) { g.msg('YOUR WAREHOUSE HOLDS THREE'); return false; }
    if (C.cash < REG_FEE) { g.msg('NOT ENOUGH MONEY'); return false; }
    C.cash -= REG_FEE; v.mine = true; v.reg = C.garage.length; C.garage.push({ ...this.carData(v), town: !!(v.townCar || !v.fromJob), reg: undefined });
    if (!v.trunk) this.dressCar(v, { reg: v.reg, fuel: v.fuel, trunk: [] });
    g.audio.play('magin', 0.5); g.msg('REGISTERED · IT\'LL BE KEPT AT YOUR WAREHOUSE'); C.save(g); return true;
  }
  unregister(i) {
    const g = this.game, C = this.C; if (!C.garage?.[i]) return;
    C.garage.splice(i, 1);
    for (const v of g.vehicles) if (v.reg === i) v.reg = -1; else if (v.reg > i) v.reg--;
    C.save(g);
  }
  fade(text, fn) {
    const el = $('blackout'), g = this.game;
    el.style.display = 'block'; el.style.opacity = 1; el.textContent = text; el.style.cssText += ';display:flex;align-items:center;justify-content:center;color:#d4a017;font:16px "Courier New",monospace;letter-spacing:6px';
    g.travelling = true;
    setTimeout(() => { fn(); setTimeout(() => { el.style.display = 'none'; el.textContent = ''; g.travelling = false; }, 400); }, 60);
  }
  // ---- on the job's ground
  setupMission() {
    const g = this.game, env = g.env, job = g.mission, pl = g.player;
    this.npcs = []; this.cars = []; this.obj = { done: false, pois: [], t: 0 }; this.trader = null; this.bosses = []; this.bossBar(null);
    const st = { x: pl.root.x, z: pl.root.z };
    const far = (p) => Math.hypot(p.x - st.x, p.z - st.z);
    const pois = env.pois.filter(p => p.kind !== 'town' && p.kind !== 'airport' && far(p) > 220);
    const guard = (p, n) => {
      let G = g.garrisons.find(q => q.poi === p);
      if (!G) { G = { poi: p, at: [], made: false, alert: false, chars: [] }; g.garrisons.push(G); }
      const spots = (p.posts || []).slice().sort(() => Math.random() - 0.5);
      G.at = [];
      for (let i = 0; i < n; i++) { if (spots[i]) G.at.push(spots[i]); else { const a = Math.random() * 6.28, d = rand(4, p.r * 0.6), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; G.at.push({ x, y: env.groundAt(x, z, 1e4), z }); } }
      return G;
    };
    const pickP = (kinds) => { const a = pois.filter(p => kinds.includes(p.kind)); return pick(a.length ? a : pois); };
    if (job.type === 'kill') { const p = pickP(['compound', 'village', 'farm', 'camp', 'cabins']); this.obj.pois = [p]; this.obj.G = guard(p, 6); this.obj.target = null; }
    if (job.type === 'fetch') {
      const p = pickP(['compound', 'outpost', 'village', 'farm', 'cabins', 'ruins']); this.obj.pois = [p]; guard(p, 5);
      registerItem(job.item.id, { name: job.item.name, tag: job.item.tag, col: job.item.col, desc: `What you came for. ${GIVERS[job.giver]?.name || ''} wants it.` });
      const s = g.floorSpot(p, 2, Math.min(18, p.r * 0.5)) || { x: p.x, y: env.groundAt(p.x, p.z, 1e4), z: p.z };
      const grid = new Grid(BOX_N); grid.add(job.item.id, 1);
      this.obj.box = g.addContainer('stash', s.x, s.y, s.z, Math.random() * 6.28, grid, Math.floor(rand(40, 160)));
      this.obj.box.name = 'LOCKED CASE';
    }
    if (job.type === 'hit') {
      const list = pois.filter(p => ['compound', 'village', 'farm', 'camp', 'cabins', 'outpost', 'trailerpark', 'sawmill', 'base'].includes(p.kind)).sort(() => Math.random() - 0.5);
      while (list.length < 2 && pois.length) { const q = pick(pois); if (!list.includes(q)) list.push(q); }
      this.obj.pois = list.slice(0, 2); this.obj.Gs = this.obj.pois.map(p => guard(p, 5)); this.obj.hits = [];
    }
    if (job.type === 'raid') { const p = pickP(['village', 'cabins', 'farm', 'compound']); this.obj.pois = [p]; this.obj.Gs = [guard(p, 9)]; }
    if (job.type === 'clear') {
      const list = pois.filter(p => ['outpost', 'camp', 'checkpoint', 'compound', 'crash', 'base', 'warehouse', 'quarry'].includes(p.kind)).sort(() => Math.random() - 0.5);
      while (list.length < 3 && pois.length) { const q = pick(pois); if (!list.includes(q)) list.push(q); }
      this.obj.pois = list.slice(0, job.n || 3); this.obj.Gs = this.obj.pois.map(p => guard(p, 5));
    }
    // a city on the job's map (the Big Shitty): people on its sidewalks, cars at its curbs and on its
    // streets, and its shops open (the general store's clerk and the gun shop's man trade with you)
    this.cityShops = [];
    if (env.town?.nav?.length) {
      const T = env.town, P = T.places || {};
      for (let i = 0; i < 26; i++) { const q = pick(T.nav); this.spawnCiv({ x: q.x + rand(-0.5, 0.5), y: q.y, z: q.z + rand(-0.5, 0.5) }); }
      this.parkCurb(12); for (let i = 0; i < 16; i++) this.addTraffic();
      const shopkeep = (pl, shop, name, title, line, dress) => {
        if (!pl?.in) return;
        const at = { x: pl.in.x, y: pl.in.y ?? env.groundAt(pl.in.x, pl.in.z, 1e4), z: pl.in.z }, h = Math.atan2(pl.out.x - pl.x, pl.out.z - pl.z);
        const c = this.spawnCiv(at, { mode: 'stand', h, home: { x: at.x, z: at.z, h }, dress, npc: { role: 'trader', name, title, line, shop } });
        c.npc.fearless = true; this.npcs.push(c); this.cityShops.push({ c, label: shop === 'guns' ? 'GUNS & AMMO' : 'STORE' });
      };
      shopkeep(P.store, 'trader', pick(['RITA', 'SAL', 'VINNIE', 'DEB']), 'General Store', pick(['What, you gonna buy something or what?', 'We got everything. Mostly.', 'Cash. No checks.']), { shirt: 0x8a1e1e, pants: 0x2b2f38 });
      shopkeep(P.gunshop, 'guns', pick(['TONY', 'MARCO', 'BIG LOU']), 'Guns & Ammo', pick(['No questions. No refunds.', 'You want it, I got it.', 'Don\'t touch nothing you ain\'t buying.']), { shirt: 0x2a2a2a, pants: 0x34445e, cap: 0x1a1a1a });
    }
    // now and then a trader's set up out here, somewhere nobody's holding: ammo, plates, food, a
    // repair kit or two, at out-here prices (and he'll buy what you've picked up)
    if (Math.random() < 0.6) {
      const quiet = pois.filter(p => !this.obj.pois.includes(p) && !g.garrisons.some(G => G.poi === p) && far(p) > 120).sort(() => Math.random() - 0.5)[0];
      if (quiet) {
        const s = g.floorSpot?.(quiet, 2, Math.min(14, (quiet.r || 30) * 0.4)) || { x: quiet.x + 3, y: env.groundAt(quiet.x + 3, quiet.z, 1e4), z: quiet.z };
        const c = this.spawnCiv(s, { mode: 'stand', h: Math.random() * 6.28, home: { x: s.x, z: s.z, h: 0 }, dress: { shirt: pick([0x6a5a3a, 0x4a3a2a, 0x3a4a3a]), pants: 0x2e2a24, cap: 0x3a3226 }, npc: { role: 'trader', name: pick(['SAUL', 'MO', 'RUSTY', 'HAMID', 'NIKO', 'OLD JOE']), title: 'Trader', line: pick(['You look like you need something.', 'Prices are what they are out here.', 'No trouble. Just trade.']), shop: 'trader' } });
        this.npcs.push(c); this.trader = c;
      }
    }
    // the way home: the landing zone (flown in) or the road back (driven)
    if (job.travel === 'air') {
      const lz = pois.filter(p => far(p) > 350).sort(() => Math.random() - 0.5)[0];
      let x, z;
      if (lz) { const a = Math.random() * 6.28; x = lz.x + Math.cos(a) * (lz.r + 40); z = lz.z + Math.sin(a) * (lz.r + 40); } else { x = -st.x * 0.8; z = -st.z * 0.8; }
      this.obj.exit = { x, z, y: env.groundAt(x, z, 1e4), label: 'LZ' };
      this.insertRide(st);
      // (now and then something to drive left near where you're set down: a long walk otherwise)
      if (Math.random() < 0.55) {
        const a2 = Math.random() * 6.28, d2 = rand(25, 60), kind = pick(['quad', 'quad', randomCar(g.env.theme), randomCar(g.env.theme), 'truck']);
        g.placeVehicle(kind, { x: st.x + Math.cos(a2) * d2, z: st.z + Math.sin(a2) * d2 }, 0, Math.random() * 6.28);
      }
    } else {
      this.obj.exit = { x: st.x, z: st.z, y: pl.rootY, label: 'ROAD HOME' };
      // (and other ways out by road: out at the far ends of the map's roads, well apart from each
      // other and from where you came in, so finishing at the far end doesn't mean driving all the way back)
      this.obj.exits = [this.obj.exit];
      const ends = [];
      for (const r of env.roads || []) for (let i = 0; i < r.length; i += 8) { const q = r[i]; if (!pois.some(p => Math.hypot(p.x - q.x, p.z - q.z) < (p.r || 40) + 30)) ends.push(q); }
      for (let k = 0; k < 2 && ends.length; k++) {
        let best = null, bs = 0;
        for (const q of ends) { const s = Math.min(...this.obj.exits.map(e => Math.hypot(e.x - q.x, e.z - q.z))); if (s > bs) { bs = s; best = q; } }
        if (!best || bs < 450) break;
        this.obj.exits.push({ x: best.x, z: best.z, y: env.groundAt(best.x, best.z, 1e4), label: 'ROAD HOME' });
      }
      // you drove here: you turn up at the wheel, pointed at the nearest of the places (with what was
      // left in the tank when you left town)
      const tgt = pois.slice().sort((a, b) => far(a) - far(b))[0], yaw = tgt ? Math.atan2(tgt.x - st.x, tgt.z - st.z) : Math.random() * 6.28;
      const R = this.C.ride || { kind: 'suv', fuel: job.fuel ?? 1 };
      g.nextPaint = R.paint ?? null;
      const v = g.placeVehicle(R.kind || 'suv', { x: st.x, z: st.z }, 0, yaw);
      g.nextPaint = null;
      if (v) { this.dressCar(v, R); this.myCar = v; if (job.fuel != null) v.fuel = Math.max(0.15, job.fuel); g.enterVehicle(v, 'drive'); }
    }
    if (env.town) this.parkCurb(8);
    this.assaultT = rand(70, 120);
    this.refreshMarks();
  }
  // the ride in: it sets you down and lifts off again
  insertRide(at) {
    const g = this.game, env = g.env, m = makeTransportHeli();
    const x = at.x + 9, z = at.z + 4; m.position.set(x, env.groundAt(x, z, 1e4), z); m.rotation.y = rand(0, 6.28);
    g.scene.add(m); this.ride = { m, t: 0, y0: m.position.y, mode: 'leave' };
  }
  pickupRide() {
    const g = this.game, env = g.env, E = this.obj.exit, m = makeTransportHeli();
    m.position.set(E.x, E.y + 70, E.z); g.scene.add(m);
    if (this.ride) g.scene.remove(this.ride.m);
    g.audio.engineStop?.('ride');
    this.ride = { m, t: 0, y0: E.y, mode: 'land' };
  }
  objMarks() {
    const o = this.obj, M = []; if (!o) return M;
    if (!o.done) {
      for (const p of o.pois) { const cleared = o.Gs && o.Gs[o.pois.indexOf(p)] && this.cleared(o.Gs[o.pois.indexOf(p)]); if (!cleared) M.push({ x: p.x, z: p.z, col: '#ff4a3a', label: 'TARGET', gps: true }); }
      if (o.target?.alive) M.push({ x: o.target.root.x, z: o.target.root.z, col: '#ff2a1a', gps: !o.pois.length });
    }
    for (const E of o.exits || (o.exit ? [o.exit] : [])) if (o.done || this.game.mission?.travel === 'road') M.push({ x: E.x, z: E.z, col: o.done ? '#7dcf7a' : '#5aa8ff', label: E.label, gps: !!o.done || (!o.pois?.length && !o.target?.alive) });
    return M;
  }
  cleared(G) { return G.made && G.chars.length && G.chars.every(c => !c.alive || !c.conscious); }
  objectiveLine() {
    const g = this.game, job = g.mission || this.C?.job, o = this.obj; if (!job) return '';
    if (!g.mission) {
      if (job.travel === 'air') return `${job.title} · GET TO THE AIRFIELD`;
      if (job.travel === 'road') return `${job.title} · TAKE THE HIGHWAY EAST`;
      if (job.travel === 'local' && o?.war) return this.warLine();
      return job.title;
    }
    if (o?.done) return job.travel === 'air' ? 'DONE · GET TO THE LZ' : 'DONE · HEAD FOR THE ROAD HOME';
    if (job.type === 'kill') return `KILL ${job.who?.toUpperCase() || 'THE TARGET'}`;
    if (job.type === 'hit') return `KILL BOTH LIEUTENANTS (${(o?.hits || []).filter(c => c.boss.looted).length}/2)`;
    if (job.type === 'fetch') return `FIND THE ${job.item.name}`;
    if (job.type === 'raid') { const n = o?.Gs?.[0]?.made ? o.Gs[0].chars.filter(c => c.alive && c.conscious).length : 0; return `CLEAR THE SETTLEMENT${n ? ` · ${n} LEFT` : ''}`; }
    if (job.type === 'clear') return `CLEAR THE OUTPOSTS · ${o?.Gs ? o.Gs.filter(G => this.cleared(G)).length : 0}/${o?.pois.length || 3}`;
    return job.title;
  }
  // ---- a job in town: the gang war
  startLocal() {
    const g = this.game, P = g.env.town?.places, job = this.C.job; if (!P?.gang) return;
    this.snapshot();
    const b = P.gang, gang = job.war;
    this.obj = { war: gang, waves: gang === 'hold' ? 3 : 0, wave: 0, chars: [], t: gang === 'hold' ? 25 : 0, done: false, local: true };
    if (gang === 'take') for (let i = 0; i < 9; i++) {
      const s = g.floorSpot(b, 3, b.r * 0.85) || { x: b.x, y: g.env.groundAt(b.x, b.z, 1e4), z: b.z };
      this.obj.chars.push(this.spawnHostile(pick(['drone', 'drone', 'brute']), s, true));
      const br = g.brains[g.brains.length - 1]; br.guard = this.obj.G || (this.obj.G = { poi: { x: b.x, z: b.z, r: b.r, y: s.y }, at: [], made: true, alert: false, leash: true, chars: this.obj.chars });
    }
    g.marks = g.marks || [];
  }
  // still in the fight: alive, awake, and on their feet or with a gun in hand, and not run off
  // (a body going down and getting up, or a hand on and off a gun, doesn't flick them in and out of the
  // count: they stay counted a couple of seconds after they last looked in it; dead is out at once)
  inFight(c) {
    if (!c.alive) return false;
    const b = this.game.env.town?.places?.gang, now = performance.now();
    const inNow = c.conscious && (c.standing || c.hasGun) && (!b || Math.hypot(c.root.x - b.x, c.root.z - b.z) < 260);
    if (inNow) c._inT = now;
    return now - (c._inT ?? -1e9) < 2500;
  }
  warLine() {
    const o = this.obj;
    if (o.war === 'take') return `TAKE THE BLOCK · ${o.chars.filter(c => this.inFight(c)).length} LEFT`;
    return o.wave < o.waves ? `HOLD THE BLOCK · CARLOAD ${o.wave + 1} OF ${o.waves}${o.t > 0 ? ` IN ${Math.ceil(o.t)}` : ''}` : `HOLD THE BLOCK · ${o.chars.filter(c => this.inFight(c)).length} LEFT`;
  }
  // ---- random encounters out on a job: now and then, somewhere off ahead of you (out of sight, not on
  // top of you), something's going on: a patrol, a wreck with its dead, a car broken down with its
  // people held up by bandits, a supply drop with a couple of guards, a dead traveller and his things
  encounters(dt, force = null) {
    const g = this.game, pl = g.player, env = g.env;
    this.encT = (this.encT ?? rand(50, 100)) - dt;
    if ((this.encT > 0 && !force) || !pl.alive) return;
    this.encT = rand(70, 140);
    const from = pl.seat ? { x: pl.seat.pos.x + pl.seat.vel.x * 6, z: pl.seat.pos.z + pl.seat.vel.z * 6 } : pl.root;
    let s = null;
    for (let i = 0; i < 12 && !s; i++) { const q = env.randomSpot(110, 30, from); if (Math.hypot(q.x - pl.root.x, q.z - pl.root.z) > 90 && !env.waterAt?.(q.x, q.z) && (!env.town || Math.hypot(q.x - env.town.x, q.z - env.town.z) > env.town.R + 40)) s = q; }
    if (!s) return;
    const near = (r) => { const q = env.randomSpot(2, 20, s); return Math.hypot(q.x - s.x, q.z - s.z) < r + 4 ? q : { x: s.x, y: s.y, z: s.z }; };
    const G = { poi: { x: s.x, z: s.z, r: 25, y: s.y }, at: [], made: true, alert: false, leash: true, chars: [] };
    const guard = (c) => { const b = g.brains[g.brains.length - 1]; if (b) b.guard = G; G.chars.push(c); return c; };
    const dead = (k) => { const c = this.spawnHostile(k, near(6), false); c.kill('encounter'); return c; };
    // (one of a man's own gun, kept to him: a sniper's rifle, a brute's machine gun)
    const armed = (k, wk, at) => { g.spawnArena(k, WEAPONS[wk] || null, at); const c = g.characters[g.characters.length - 1]; c.heading = c.wantHeading = Math.random() * 6.28; return c; };
    const box = (k, r = 5, grid = null, cash = 0) => { const q = near(r); return g.addContainer(k, q.x, q.y, q.z, undefined, grid, cash); };
    const civDead = (r = 4) => { const c = this.spawnCiv(near(r)); c?.kill?.('encounter'); return c; };
    const kind = force || pick(['patrol', 'patrol', 'wreck', 'stranded', 'drop', 'traveller', 'execution', 'camp', 'roadblock', 'sniper', 'grave', 'helicrash',
      'abandoned', 'survivor', 'cache', 'aftermath', 'convoy', 'squad', 'looters', 'fuel', 'brokedown', 'warband', 'bounty', 'ambush', 'mercs', 'deserter']);
    g.logEvent?.(`encounter: ${kind}`);
    // (the new ones: a boss on the move with his crew; a boss camped up with a price on his head; men lying in
    // wait; two hired guns with good kit; a deserter bleeding out with what he ran off with)
    if (kind === 'warband') { this.spawnBoss(near(4), G, 'WARBAND LEADER'); for (let i = 0; i < 4; i++) guard(this.spawnHostile(pick(['drone', 'enforcer', 'enforcer']), near(9), false)); G.leash = false; return; }
    if (kind === 'bounty') { this.spawnBoss(near(3), G, 'WANTED MAN'); for (let i = 0; i < 2; i++) guard(this.spawnHostile('enforcer', near(7), false)); box('crate', 5); g.msg('A NAME ON THE RADIO · SOMEONE WANTED IS CAMPED NEARBY', 4); return; }
    if (kind === 'ambush') { for (let i = 0; i < 6; i++) { const c = guard(this.spawnHostile(pick(['drone', 'drone', 'enforcer']), near(14), false)); c.crouch = true; } return; }
    if (kind === 'mercs') { for (const wk of [pick(['hk416', 'scarl', 'mk18', 'acr', 'sig516', 'ak15']), pick(['svd', 'm14', 'rpk', 'm24', 'mk12', 'fal'])]) guard(armed('enforcer', wk, near(6))); box('guncase', 4); return; }
    if (kind === 'deserter') { const c = guard(this.spawnHostile('drone', near(2), false)); c.blood = c.bloodMax * 0.25; const grid = new Grid(BOX_N); for (const id of ['injector', 'plate', 'goldbar', 'watch']) if (ITEMS[id] && Math.random() < 0.6) grid.add(id, 1); box('stash', 3, grid, Math.floor(rand(40, 120)) * 5); return; }
    if (kind === 'patrol') { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) guard(this.spawnHostile(pick(['drone', 'drone', 'enforcer']), near(8), false)); G.leash = false; }
    else if (kind === 'wreck') {
      const v = g.placeVehicle(pick(['truck', randomCar(g.env.theme), randomCar(g.env.theme), 'technical']), s, 0); if (v) { v.hp = v.def.hp * 0.12; v.fuel = Math.random() * 0.2; }
      for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) dead(pick(['drone', 'enforcer']));
      const q = near(5); g.addContainer(pick(['crate', 'locker']), q.x, q.y, q.z);
    } else if (kind === 'stranded') {
      const v = g.placeVehicle(pick([randomCar(g.env.theme), randomCar(g.env.theme), 'truck']), s, 0); if (v) v.fuel = 0;
      for (let i = 0; i < 2; i++) { const q = near(4); this.spawnCiv(q); }
      for (let i = 0, n = 2 + Math.floor(Math.random() * 2); i < n; i++) guard(this.spawnHostile('drone', near(7), true));
    } else if (kind === 'drop') {
      for (const k of ['crate', 'crate', 'medbox']) { const q = near(5); g.addContainer(k, q.x, q.y, q.z); }
      for (let i = 0; i < 2; i++) guard(this.spawnHostile(pick(['drone', 'enforcer']), near(8), false));
    } else if (kind === 'traveller') {
      const c = this.spawnCiv(near(3)); c?.kill?.('encounter');
      const q = near(3); g.addContainer(Math.random() < 0.25 ? 'guncase' : 'cooler', q.x, q.y, q.z);
    } else if (kind === 'execution') {   // (a prisoner or two, about to be shot, unless you get there first)
      for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) this.spawnCiv(near(2), { mode: 'stand' });
      for (let i = 0; i < 3; i++) guard(this.spawnHostile(pick(['drone', 'enforcer']), near(6), true));
      civDead(4);
    } else if (kind === 'camp') {   // (bandits settled in for the night: their stores about them)
      for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) guard(this.spawnHostile('drone', near(9), true));
      box('crate'); box('crate'); box('cooler'); box('locker');
    } else if (kind === 'roadblock') {   // (across the nearest road: two trucks and the men who stop people)
      let r = s, bd = Infinity; for (const pts of env.roads || []) for (const q of pts) { const d = Math.hypot(q.x - s.x, q.z - s.z); if (d < bd) { bd = d; r = q; } }
      if (bd < 60) { s.x = r.x; s.z = r.z; s.y = env.groundAt(r.x, r.z, 1e4); G.poi.x = s.x; G.poi.z = s.z; }
      for (const k of [pick(['truck', 'technical']), pick(['truck', randomCar(g.env.theme), randomCar(g.env.theme)])]) { const q = near(5); g.placeVehicle(k, q, 0, Math.random() * 6.28); }
      for (let i = 0, n = 3 + Math.floor(Math.random() * 2); i < n; i++) guard(this.spawnHostile(pick(['drone', 'enforcer']), near(8), false));
      box('crate', 6);
    } else if (kind === 'sniper') {   // (a marksman out on his own, and a spotter beside him)
      guard(armed('enforcer', pick(['svd', 'mosin', 'kar98k', 'm14']), near(3))); guard(this.spawnHostile('drone', near(4), false)); G.leash = true;
      box('locker', 3);
    } else if (kind === 'grave') {   // (somebody's been busy: a row of the dead, and what they had)
      for (let i = 0, n = 4 + Math.floor(Math.random() * 3); i < n; i++) civDead(6);
      box('cabinet', 4); box('stash', 6, null, 20 + Math.floor(Math.random() * 80));
    } else if (kind === 'helicrash') {   // (a minicopter come down: the pilot dead, his gun case)
      const v = g.placeVehicle('heli', s, 0); if (v) { v.hp = v.def.hp * 0.08; v.fuel = Math.random() * 0.3; }
      dead('enforcer'); box('guncase', 4); box('medbox', 5);
    } else if (kind === 'abandoned') {   // (a car left at the roadside, keys in, half a tank, something in the trunk)
      const v = g.placeVehicle(pick([randomCar(g.env.theme), randomCar(g.env.theme), 'truck']), s, 0); if (v) v.fuel = 0.25 + Math.random() * 0.45;
    } else if (kind === 'survivor') {   // (the last one standing from a fight: his friends dead about him, the medicine he was after)
      for (let i = 0; i < 3; i++) dead(pick(['drone', 'enforcer']));
      guard(this.spawnHostile('enforcer', near(4), false)); box('medbox', 4);
    } else if (kind === 'cache') {   // (hidden, and nobody minding it: lucky)
      box('guncase', 3); box('crate', 3); box('locker', 3);
    } else if (kind === 'aftermath') {   // (two sides met here: a few left of each)
      for (let i = 0; i < 3; i++) dead(pick(['drone', 'enforcer'])); civDead(7); civDead(7);
      guard(this.spawnHostile('drone', near(9), false)); box('crate', 7); box('locker', 7);
    } else if (kind === 'convoy') {   // (stopped for the night: two vehicles, their crews, their cargo)
      for (const k of ['truck', pick(['technical', 'suv'])]) { const q = near(6); g.placeVehicle(k, q, 0, Math.random() * 6.28); }
      guard(armed('brute', pick(['rpk', 'm60', 'm249', 'mg42']), near(6)));
      for (let i = 0; i < 3; i++) guard(this.spawnHostile(pick(['drone', 'enforcer']), near(8), false));
      box('crate', 6); box('crate', 6); box('guncase', 6);
    } else if (kind === 'squad') {   // (a heavy patrol: a brute with a machine gun out front)
      guard(armed('brute', pick(['rpk', 'm60', 'm249']), near(4)));
      for (let i = 0; i < 4; i++) guard(this.spawnHostile(pick(['enforcer', 'enforcer', 'drone']), near(8), false));
      G.leash = false;
    } else if (kind === 'looters') {   // (going through someone's things: the someone lying there)
      civDead(3); box('cabinet', 3); box('stash', 4, null, 30 + Math.floor(Math.random() * 120));
      for (let i = 0; i < 3; i++) guard(this.spawnHostile('drone', near(6), true));
    } else if (kind === 'fuel') {   // (somebody's fuel dump: cans in a footlocker, a guard or none)
      const F = new Grid(BOX_N); F.add('gascan_f', 1); F.add(pick(['gascan', 'gascan_q']), 1); if (Math.random() < 0.4) F.add('gascan', 1);
      box('locker', 3, F);
      if (Math.random() < 0.6) for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) guard(this.spawnHostile('drone', near(7), true));
    } else {   // brokedown: a car out of gas and its people beside it, nobody bothering them (yet)
      const v = g.placeVehicle(pick([randomCar(g.env.theme), randomCar(g.env.theme), 'truck']), s, 0); if (v) v.fuel = 0;
      for (let i = 0, n = 1 + Math.floor(Math.random() * 2); i < n; i++) this.spawnCiv(near(4), { mode: 'stand' });
    }
  }
  // a carload of them, from off down the road
  sendCar(to, gang, guard = null, chase = false) {
    const g = this.game, pl = g.player;
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * 6.28, d = rand(170, 240), x = to.x + Math.cos(a) * d, z = to.z + Math.sin(a) * d;
      if (Math.abs(x) > g.env.hx - 45 || Math.abs(z) > g.env.hx - 45) continue;
      if (g.env.offroad && g.env.offroad(x, z) > 0.2 && k < 17) continue;   // (on a road: they'd only bog down out in the rough)
      const v = g.placeVehicle(gang ? randomCar(g.env.theme) : (Math.random() < (chase ? 0.3 : 0.17) ? 'technical' : pick(chase ? ['truck', 'sedan', 'suv'] : ['truck'])), { x, z }, 0);
      if (!v) continue;
      v.ai = new DriverBrain(v, g, { mode: 'assault', crew: gang ? 4 : 3, gang, to: guard ? to : null, guard });
      this.cars.push(v); void pl;
      return v;
    }
    return null;
  }
  // ---- buying
  openShop(kind) {
    const g = this.game, grid = new Grid(BOX_N);
    if (kind === 'guns') { for (const c of ['pistol', 'magnum', 'rifle', 'shell', 'belt']) { const id = AMMO_ITEM[c]; grid.add(id, ITEMS[id].box * 2); } grid.add('plate', 6); for (const [id, lv, n] of SHELF_LEVEL) if (this.C.level >= lv) grid.add(id, n); }
    else { for (const [id, n] of [['injector', 4], ['mre', 6], ['beans', 8], ['jerky', 12], ['bar', 16], ['water', 12], ['cola', 12], ['cigs', 10], ['lighter', 3]]) grid.add(id, n); }
    if (kind === 'trader') {
      grid.cells.fill(null);
      for (const c of ['pistol', 'rifle', 'shell']) if (Math.random() < 0.8) { const id = AMMO_ITEM[c]; grid.add(id, ITEMS[id].box); }
      for (const [id, n, ch] of [['plate', 2, 0.7], ['injector', 2, 0.8], ['mre', 3, 0.7], ['water', 4, 0.9], ['jerky', 4, 0.6], ['cigs', 4, 0.5], ['gascan', 2, 0.6], ['repkit', 1, 0.35]]) if (ITEMS[id] && Math.random() < ch) grid.add(id, n);
    }
    g.inv.show({ name: kind === 'guns' ? 'GUNS & AMMO' : kind === 'trader' ? 'TRADER' : 'GENERAL STORE', grid, shop: true, cash: 0, markup: kind === 'trader' ? 1.5 : 1 });
  }
  buyGun(k) {
    const g = this.game, C = this.C, w = WEAPONS[k], price = GUN_PRICES[k];
    if (!w || C.cash < price || C.level < (GUN_LEVEL[k] || 1)) return;
    C.cash -= price;
    if (!g.giveGun(k)) { g.dropStack(gunItem(k), 1); g.msg(`NO FREE SLOT · ${w.name} LEFT ON THE COUNTER (F)`); }
    const cls = ammoClass(w); if (cls) C.bag.add(AMMO_ITEM[cls], w.magSize || 0);
    g.audio.play('magin', 0.6);
    C.save(g);
  }
  // ---- what's near enough to use (F): someone to talk to, a ride, the highway
  useTarget() {
    const g = this.game, pl = g.player, C = this.C; if (!pl?.alive) return null;
    const yaw = g.look?.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    let best = null, bd = 2.6;
    for (const c of this.npcs) {
      if (!c.alive || !c.conscious || !c.npc || c.npc.spooked) continue;
      const dx = c.root.x - pl.root.x, dz = c.root.z - pl.root.z, d = Math.hypot(dx, dz);
      if (d < bd && (d < 1 || (dx * fx + dz * fz) / d > 0.3)) { bd = d; best = { kind: 'talk', c, label: `TALK TO ${c.npc.name}` }; }
    }
    if (best) return best;
    const env = g.env, job = C?.job;
    if (!g.mission && job?.travel === 'air' && env.airport) {
      const B = job.ride === 'jet' ? env.airport.jet.board : env.airport.heli.board;
      if (Math.hypot(B.x - pl.root.x, B.z - pl.root.z) < 5) return { kind: 'depart', label: job.ride === 'jet' ? 'BOARD THE JET' : 'BOARD THE HELICOPTER' };
    }
    // a pump at the town's gas station, a car beside it: fill it up
    const stations = g.mission ? env.gas || [] : env.town?.places?.gas ? [env.town.places.gas] : [];
    if (!pl.seat) for (const gas of stations) for (const q of gas.pumps) {
      if (Math.hypot(q.x - pl.root.x, q.z - pl.root.z) > 2.2) continue;
      // (stood between the pump and a car, looking at the car: F gets in it, the pump doesn't take it)
      const nv = g.nearestVehicle?.();
      if (nv) { const yaw = g.look?.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw), dir = (x, z) => { const dx = x - pl.root.x, dz = z - pl.root.z, l = Math.hypot(dx, dz) || 1; return (dx * fx + dz * fz) / l; };
        if (dir(nv.pos.x, nv.pos.z) > dir(q.x, q.z)) continue; }
      let v = null, vd = 7; for (const u of g.vehicles) { if (u.dead || u.kind === 'heli') continue; const d = Math.hypot(u.pos.x - q.x, u.pos.z - q.z); if (d < vd) { vd = d; v = u; } }
      // (empty cans on you, and no car here wanting gas: fill them)
      const nE = C.bag?.count?.('gascan_e') || 0;
      if (nE && (!v || v.fuel >= 0.99)) return { kind: 'cans', n: nE, label: `FILL ${nE > 1 ? nE + ' EMPTY CANS' : 'THE EMPTY CAN'} · $${CAN_FILL * nE}` };
      return v ? { kind: 'pump', v, label: v.fuel >= 0.99 ? `THE ${v.name}'S TANK IS FULL` : `FILL UP THE ${v.name} · $${this.fillCost(v)} (FUEL ${Math.round(v.fuel * 100)}%)` } : { kind: 'pump', v: null, label: 'PUMP · PULL A CAR UP TO IT' };
    }
    if (g.mission && this.obj?.done && this.ride?.mode === 'wait' && Math.hypot(this.ride.m.position.x - pl.root.x, this.ride.m.position.z - pl.root.z) < 6) return { kind: 'home', label: 'BOARD · HEAD HOME' };
    return null;
  }
  fillCost(v) { return Math.max(1, Math.ceil((1 - v.fuel) * 400)); }
  use() {
    const t = this.useTarget(); if (!t) return false;
    if (t.kind === 'talk') { this.game.talk.show(t.c.npc); return true; }
    if (t.kind === 'depart') { this.depart(); return true; }
    if (t.kind === 'home') { this.goHome(true); return true; }
    if (t.kind === 'cans') {
      const g = this.game, C = this.C, n = Math.min(t.n, Math.floor(C.cash / CAN_FILL));
      if (n < 1) { g.msg(`FILLING A CAN'S $${CAN_FILL} · NOT ENOUGH CASH`); return true; }
      C.bag.take('gascan_e', n); const left = n - (C.bag.add('gascan', n) ?? 0);
      C.cash -= CAN_FILL * n; C.save(g); g.audio.play('splash', 0.6); g.audio.play('magin', 0.4);
      g.msg(`${n > 1 ? n + ' CANS' : 'CAN'} FILLED · -$${CAN_FILL * n}`); return true;
    }
    if (t.kind === 'pump') {
      const g = this.game, C = this.C, v = t.v;
      if (!v) { g.msg('PULL A CAR UP TO THE PUMP'); return true; }
      if (v.fuel >= 0.99) { g.msg('THE TANK\'S ALREADY FULL'); return true; }
      // (what it takes to fill it: $400 a whole tank, by how empty it is; short of that, as much as you can pay for)
      const cost = this.fillCost(v);
      if (C.cash < 1) { g.msg(`FILLING IT'S $${cost} · NO CASH`); return true; }
      const pay = Math.min(cost, Math.floor(C.cash)), full = pay >= cost;
      C.cash -= pay; v.fuel = full ? 1 : Math.min(1, v.fuel + pay / 400); C.save(g);
      g.audio.play('splash', 0.7, v.pos.clone()); g.audio.play('magin', 0.4);
      g.msg(full ? `${v.name} FILLED · -$${pay}` : `ALL YOU COULD PAY FOR · ${Math.round(v.fuel * 100)}% · -$${pay}`);
      return true;
    }
    return false;
  }
  // ---- each frame
  update(dt) {
    const g = this.game, pl = g.player, env = g.env, C = this.C; if (!pl || g.travelling) return;
    for (const v of g.vehicles) v.ai?.update(dt);
    // the traffic lights: their clock, and the lamps lit to match
    if (env.tlMats) {
      g.lightT = (g.lightT || 0) + dt; const M = env.tlMats;
      for (const a of ['A', 'B']) { const st = lightOf(a, g.lightT); for (const c of ['R', 'Y', 'G']) M[c + a].emissiveIntensity = st === c ? 3 : 0.04; }
    }
    // the communities out on the map: their people about the place once you're near (not one that's
    // the job: a settlement to be cleared is held by the ones you're there for)
    if (env.open && !env.town && (this._comT = (this._comT || 0) - dt) <= 0) {
      this._comT = 1;
      for (const p of env.pois) {
        if (!p.community || p.peopled || this.obj?.pois?.includes(p) || Math.hypot(p.x - pl.root.x, p.z - pl.root.z) > p.r + 220) continue;
        p.peopled = true;
        for (let i = 0; i < p.pop; i++) {
          const s = g.floorSpot?.(p, 2, p.r * 0.6) || (() => { const a = Math.random() * 6.28, r = rand(5, p.r * 0.6), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; return { x, y: env.groundAt(x, z, 1e4), z }; })();
          const c = this.spawnCiv(s, { mode: Math.random() < 0.25 ? 'stand' : 'roam', home: { x: s.x, z: s.z, h: Math.random() * 6.28, r: Math.min(30, p.r * 0.6) } });
          c.community = p;
        }
      }
    }
    // the ride: lifting off after it set you down; coming in for you at the LZ
    const R = this.ride;
    if (R) {
      R.t += dt; const m = R.m;
      if (m.userData.rotor) m.userData.rotor.rotation.y += dt * 28; if (m.userData.tail) m.userData.tail.rotation.x += dt * 40;
      if (R.mode === 'leave') { const k = Math.max(0, R.t - 3); m.position.y = R.y0 + k * k * 1.2; m.position.x += dt * k * 4; if (R.t > 25) { g.scene.remove(m); this.ride = null; g.audio.engineStop?.('ride'); } }
      if (R.mode === 'land') { m.position.y = Math.max(R.y0, m.position.y - dt * 9); if (m.position.y <= R.y0 + 0.01) R.mode = 'wait'; }
      // the rotor and turbine, heard: working hard lifting off and settling, idling on the pad
      const hard = R.mode === 'wait' ? 0.25 : R.mode === 'leave' ? Math.min(1, 0.5 + R.t * 0.1) : 0.7;
      if (this.ride === R) g.audio.engine?.('ride', { kind: 'heli', on: true, rpm: 0.55 + hard * 0.45, load: hard, rotor: 1, pos: m.position, inside: false, ref: 45 });
      else g.audio.engineStop?.('ride');
    }
    // a city on a job's map: its traffic kept up too
    if (g.mission && env.town?.nodes?.length) { this.tidy(dt); this.trafficT -= dt; if (this.trafficT <= 0) { this.trafficT = 4; if (this.cars.filter(v => v.ai && !v.dead).length < 18) this.addTraffic(); } }
    // home: the highway out of town takes you to the job
    if (!g.mission && env.town) {
      const job = C.job;
      if (job?.travel === 'road') { const e = this.exitSpot(); if (Math.hypot(e.x - pl.root.x, e.z - pl.root.z) < 9 || (pl.seat && Math.hypot(e.x - pl.seat.pos.x, e.z - pl.seat.pos.z) < 10)) { this.depart(); return; } }
      // traffic: the odd car more if some have been left stranded
      this.tidy(dt);
      this.trafficT -= dt;
      if (this.trafficT <= 0) { this.trafficT = 4; if (this.cars.filter(v => v.ai && !v.dead).length < 18) this.addTraffic(); }
      // the gang war
      const o = this.obj;
      if (o?.local && !o.done && job?.travel === 'local') {
        const b = env.town.places.gang;
        if (o.war === 'hold') {
          o.t = Math.max(0, o.t - dt);
          if (o.wave < o.waves) { if (o.t <= 0) { this.sendCar(b, true, o.G || (o.G = { poi: { x: b.x, z: b.z, r: b.r, y: g.env.groundAt(b.x, b.z, 1e4) }, at: [], made: true, alert: true, leash: true, chars: [] })); o.wave++; o.t = 40; } }
          o.chars = g.characters.filter(c => !c.isPlayer && !c.civ && c.alive);
          if (o.wave >= o.waves && o.t < 25 && !o.chars.some(c => this.inFight(c)) && !this.cars.some(v => v.ai?.mode === 'assault' && !v.ai.done && !v.dead)) this.finishLocal();
        } else if (!o.chars.some(c => this.inFight(c))) this.finishLocal();
        // the last few: on the map, so a straggler can be found
        if ((this.warMarkT = (this.warMarkT || 0) - dt) <= 0) {
          this.warMarkT = 1;
          const left = o.chars.filter(c => this.inFight(c));
          g.marks = (g.marks || []).filter(m => !m.war);
          if (left.length && left.length <= 3) for (const c of left) g.marks.push({ x: c.root.x, z: c.root.z, col: '#ff4a3a', label: 'GANGSTER', war: true });
        }
      }
    }
    // on the job: is it done, is the ride here, are they coming for you
    if (g.mission && this.obj) {
      const o = this.obj, job = g.mission;
      this.bossTick(dt);
      if (!o.done) {
        if (job.type === 'kill') {
          if (!o.target && o.G?.made) { const s = o.G.at[0] || o.pois[0]; o.target = this.spawnBoss({ x: s.x + 1, y: s.y, z: s.z + 1 }, o.G, job.who?.toUpperCase()); }
          if (o.target && o.target.boss?.looted) this.complete('TARGET DOWN');
        }
        if ((job.type === 'raid' || job.type === 'clear') && o.Gs?.length) { const G = o.Gs[o.Gs.length - 1]; if (G.made && !G.bossMade) { G.bossMade = true; const s = G.at[0] || G.poi; this.spawnBoss({ x: s.x + 1.2, y: s.y ?? g.env.groundAt(s.x, s.z, 1e4), z: s.z + 1.2 }, G, job.type === 'raid' ? 'CREW LEADER' : 'POST COMMANDER'); } }
        if (job.type === 'hit' && o.Gs) {
          for (const G of o.Gs) if (G.made && !G.bossMade) { G.bossMade = true; const s = G.at[0] || G.poi; o.hits.push(this.spawnBoss({ x: s.x + 1, y: s.y ?? g.env.groundAt(s.x, s.z, 1e4), z: s.z + 1 }, G, 'LIEUTENANT')); }
          if (o.hits.length === o.Gs.length && o.hits.every(c => c.boss.looted)) this.complete('BOTH LIEUTENANTS DOWN');
        }
        if (job.type === 'fetch' && C.bag.count(job.item.id) > 0) this.complete(`GOT THE ${job.item.name}`);
        if ((job.type === 'raid' || job.type === 'clear') && o.Gs.every(G => this.cleared(G))) this.complete(job.type === 'raid' ? 'SETTLEMENT CLEARED' : 'ALL POSTS CLEARED');
        // a carload of them now and then
        this.assaultT -= dt;
        // (not while you're working through a place that has to be cleared: everyone there should count)
        const inZone = (job.type === 'raid' || job.type === 'clear') && (o.pois || []).some(p => Math.hypot(p.x - pl.root.x, p.z - pl.root.z) < (p.r || 40) + 300);
        if (pl.seat && pl.seat.kind !== 'heli' && this.assaultT > 140) this.assaultT = rand(70, 140);   // (out on the roads: they come after you sooner)
        this.encounters(dt);
        if (this.assaultT <= 0) { this.assaultT = rand(200, 320); if (!inZone && this.cars.filter(v => v.ai && !v.dead).length < 2) this.sendCar(pl.root, false, null, !!pl.seat); }
      } else {
        const E = (o.exits || [o.exit]).reduce((a, b) => Math.hypot(a.x - pl.root.x, a.z - pl.root.z) < Math.hypot(b.x - pl.root.x, b.z - pl.root.z) ? a : b), d = Math.hypot(E.x - pl.root.x, E.z - pl.root.z);
        if (job.travel === 'air') { if (d < 60 && (!this.ride || this.ride.mode === 'leave')) this.pickupRide(); }
        else if (d < 10 || (pl.seat && Math.hypot(E.x - pl.seat.pos.x, E.z - pl.seat.pos.z) < 12)) this.goHome(true);
      }
      o.t += dt; if (o.t > 1) { o.t = 0; this.refreshMarks(); }
    } else if (env.town && !g.mission) { this.markT = (this.markT || 0) - dt; if (this.markT <= 0) { this.markT = 1; this.refreshMarks(); } }
  }
  complete(text) {
    const g = this.game; this.obj.done = true;
    g.announce(`${text} · ${g.mission.travel === 'air' ? 'GET TO THE LZ' : 'HEAD FOR THE ROAD HOME'}`);
    g.audio.play('magin', 0.7);
    this.refreshMarks();
  }
  finishLocal() {
    const g = this.game, C = this.C, job = C.job; this.obj.done = true;
    C.cash += job.pay; C.done.push(job.id); C.rep[job.giver] = (C.rep[job.giver] || 0) + 1; this.trustBack(job); this.game.phone?.paid(job); C.job = null; C.day++;
    C.save(g);
    g.announce(`THE BLOCK IS OURS · PAID ${money(job.pay)}`);
    g.audio.play('magin', 0.7);
    this.refreshMarks();
  }
}

// what people in town wear
export function civDress() {
  const o = {};
  o.shirt = pick([0x2a2c30, 0x5a5e62, 0x1e2a44, 0x6a1e1e, 0x3a4a2a, 0x8a8a86, 0xa8732a, 0x7a2b22, 0x2e4a5a, 0xc9b27c, 0x6e3b5c]);
  o.pants = pick([0x34445e, 0x2b2f38, 0x4a5568, 0x1c1c1e, 0x6a5a40, 0x3a3428]);
  const r = Math.random();
  if (r < 0.25) o.cap = pick([0x2a3a2a, 0x8a1e1e, 0x1e2a44, 0xc9b27c]); else if (r < 0.32) o.beanie = pick([0x3a3a3a, 0x6a1e1e]); else if (r < 0.38) o.fedora = 0x3a3028;
  if (Math.random() < 0.15) o.shades = true;
  return o;
}
