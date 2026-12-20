// Sides for the outdoor maps. On forest, jungle and desert you pick a team; the enemies are the
// other one. A faction decides what its people wear and carry, and the guns you start with.
// (All of them are made up: the names, the badges-free uniforms, the palettes.)

// camouflage palettes (the first colour is the ground). 'digital' is drawn in squares, 'tiger' in stripes
export const CAMO = {
  woodland: ['#4b5530', '#6b5a3a', '#2e3322', '#1c1b16'],
  tiger: ['#56633a', '#3a3a22', '#7b6b40', '#16180f'],
  desert: ['#b09a74', '#8a7250', '#64503a', '#c4b28c'],
  urban: ['#6a6c70', '#3a3c40', '#9a9ca0', '#222326'],
  multi: ['#a08c68', '#6f6a48', '#857552', '#4a4632', '#c2ae88'],     // a mixed tan-and-green
  digital: ['#55603c', '#3c4430', '#78785a', '#262a1e'],
  erdl: ['#5c6a3a', '#3a4426', '#7a6a44', '#1c2014'],
  chip: ['#b09872', '#6a4a2e', '#d2c4a4', '#5c5a44'],   // the six-colour desert: tan, brown, pale, with black and white chips (see camoTex)
};

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const bareHead = (o) => { for (const k of ['headband', 'beanie', 'cap', 'fedora', 'helmet', 'boonie', 'shemagh', 'hood', 'pith', 'conical', 'respirator', 'bandana', 'shades']) delete o[k]; };

export const FACTIONS = {
  forest: [
    {
      id: 'westmark', name: 'WESTMARK', blurb: 'mixed-tan camo, plate carriers, AR platforms',
      start: ['glock', 'm4', 'mk18'],
      arms: { drone: ['m4', 'glock', 'mk18', 'ump', 'fiveseven', 'hk416'], enforcer: ['hk416', 'scarl', 'm4', 'mk18', 'm14'], brute: ['m249', 'm60', 'saiga', 'cqb'] },
      dress(o, kind, player) {
        o.camo = CAMO.multi; o.shirt = 'camo'; o.pants = 'camo'; o.gloves = 0x6a5a40; o.vest = 0x8a7656;
        if (player) return;
        bareHead(o); o.helmet = 0x7a6a4c; o.goggles = Math.random() < 0.5 ? 0x2a2d30 : undefined; o.mount = true;
        if (kind === 'drone' && Math.random() < 0.3) { delete o.helmet; delete o.mount; o.cap = 0x6a5e44; }
        if (Math.random() < 0.3) o.shades = !o.goggles;
      },
    },
    {
      id: 'vostra', name: 'VOSTRA', blurb: 'digital green, Kalashnikovs and a Dragunov',
      start: ['pistol', 'ak12', 'svd'],
      arms: { drone: ['ak74', 'aks74u', 'ak12', 'pistol', 'pistol'], enforcer: ['ak12', 'ak74', 'svd', 'rpk', 'ak103'], brute: ['rpk', 'saiga', 'm60'] },
      dress(o, kind, player) {
        o.camo = CAMO.digital; o.shirt = 'camo'; o.pants = 'camo'; o.gloves = 0x2a2e22; o.vest = 0x3e4630;
        if (player) return;
        bareHead(o); o.helmet = 'camo';
        if (kind === 'drone' && Math.random() < 0.35) { delete o.helmet; o.beanie = 0x3a4030; }
        if (Math.random() < 0.35) o.bandana = 0x2a2e22;   // a balaclava, near enough
      },
    },
  ],
  jungle: [
    {
      id: 'riverforce', name: 'RIVER FORCE', blurb: 'olive drab, steel pots, M16s',
      start: ['m1911', 'm16', 'ithaca'],
      arms: { drone: ['m16', 'm16', 'm1911', 'm3grease', 'm1carbine', 'thompson'], enforcer: ['m16', 'm14', 'ithaca', 'm79', 'm16'], brute: ['m60', 'm60', 'ithaca'] },
      dress(o, kind, player) {
        o.camo = CAMO.erdl; o.shirt = Math.random() < 0.3 && !player ? 'camo' : 0x4d5530; o.pants = 0x4a5230; o.gloves = player ? 0x3a3020 : undefined;
        if (player) return;
        bareHead(o); o.strap = true;
        const r = Math.random();
        if (r < 0.6) o.helmet = 'camo'; else if (r < 0.85) o.boonie = pick(['camo', 0x55603a]); else o.headband = 0x2a2a20;
        if (kind === 'brute') { o.shirt = 0x4f5634; o.sleeve = 0x4f5634; }
      },
    },
    {
      id: 'peoplesfront', name: "PEOPLE'S FRONT", blurb: 'black pyjamas and khaki, AKs and SKSs',
      start: ['pistol', 'type56', 'sks'],
      arms: { drone: ['type56', 'ak47', 'sks', 'sks', 'ppsh', 'mosin', 'pistol'], enforcer: ['ak47', 'type56', 'rpk', 'sks', 'ppsh'], brute: ['rpk', 'rpg', 'ppsh'] },
      dress(o, kind, player) {
        const black = Math.random() < 0.55;
        o.shirt = black ? 0x1c1c1e : pick([0x7c6e48, 0x5e6236]); o.pants = black ? 0x1c1c1e : pick([0x6a5e40, 0x4e5232]);
        delete o.gloves; delete o.vest;
        if (player) return;
        bareHead(o); o.strap = true;
        const r = Math.random();
        if (r < 0.45) o.pith = pick([0x5e6236, 0x6a6a3a]); else if (r < 0.7) o.conical = 0xc9b27c; else if (r < 0.85) o.headband = 0x9b2d20;
        if (Math.random() < 0.3) o.bandana = pick([0x2a2a2a, 0x8a7a5c]);
      },
    },
  ],
  desert: [
    {
      id: 'coalition', name: 'COALITION', blurb: 'desert camo, helmets and goggles, M4s', vs: 'insurgents',
      start: ['m1911', 'm4', 'm14'],
      arms: { drone: ['m4', 'm16', 'm1911', 'm4', 'mk18'], enforcer: ['m4', 'm14', 'hk416', 'm16', 'shotgun'], brute: ['m249', 'm60', 'shotgun', 'saiga'] },
      dress(o, kind, player) {
        o.camo = CAMO.desert; o.shirt = 'camo'; o.pants = 'camo'; o.gloves = 0x8a7656; o.vest = 0xa08a62;
        if (player) return;
        bareHead(o); o.helmet = 0xa08a62; o.goggles = Math.random() < 0.6 ? 0x2a2d30 : undefined;
        if (!o.goggles) o.shades = true;
        if (kind === 'drone' && Math.random() < 0.25) { delete o.helmet; o.boonie = 'camo'; }
      },
    },
    {
      // the first months: still in green woodland, before the desert kit arrived
      id: 'coalition-early', name: 'COALITION (EARLY)', blurb: 'woodland camo in the sand, M16s, an M60', vs: 'insurgents',
      start: ['pistol', 'm16', 'shotgun'],
      arms: { drone: ['m16', 'm16', 'pistol', 'm4', 'm1911'], enforcer: ['m16', 'm14', 'shotgun', 'm4', 'm16'], brute: ['m249', 'm60', 'shotgun'] },
      // (and, with a gas attack expected any day, about two in five of them buttoned up in MOPP gear:
      // a charcoal-lined woodland oversuit, rubber gloves and overboots, the mask and its hood)
      dress(o, kind, player) {
        o.camo = CAMO.woodland; o.shirt = 'camo'; o.pants = 'camo'; o.gloves = 0x3a3424; o.vest = pick([0x4a5030, 0x8a7656]);
        const mopp = Math.random() < 0.4;
        if (mopp) { o.baggy = true; o.gloves = 0x141416; o.boots = 0x161618; if (Math.random() < 0.2) { o.shirt = o.pants = 0x4a5038; } }   // (a few in the plain olive suit)
        if (player) return;
        bareHead(o); o.helmet = 'camo'; o.helmetCamo = Math.random() < 0.5 ? CAMO.chip : CAMO.woodland;
        if (mopp) {
          o.gasmask = true; o.mopphood = pick(['camo', 0x26282a, 0x3a3e34]); o.maskbag = 0x4a4c3a;
          if (Math.random() < 0.15) { delete o.helmet; delete o.helmetCamo; }   // (the hood alone)
          return;
        }
        if (Math.random() < 0.6) o.maskbag = 0x4a4c3a;   // (the mask's never far)
        if (Math.random() < 0.5) o.goggles = 0x2a2d30; else if (Math.random() < 0.5) o.shades = true;
        if (kind === 'drone' && Math.random() < 0.25) { delete o.helmet; delete o.goggles; o.boonie = 'camo'; }
      },
    },
    {
      id: 'insurgents', name: 'INSURGENTS', vs: ['coalition', 'coalition-early'], blurb: 'whatever they had on, shemaghs, Kalashnikovs',
      start: ['pistol', 'akm', 'svd'],
      arms: { drone: ['akm', 'ak47', 'aks74u', 'sks', 'pistol', 'obrez'], enforcer: ['akm', 'rpk', 'svd', 'ak47', 'm70'], brute: ['rpk', 'rpg', 'saiga'] },
      dress(o, kind, player) {
        o.shirt = pick([0x5a4a38, 0x8a8a80, 0x3a3a38, 0x6a5a40, 0xd6cfbf, 0x4a5a6a]); o.pants = pick([0x2a2a2c, 0x4a3e30, 0x6a604c, 0xb8ab90]);
        o.sleeve = o.shirt; delete o.gloves; o.vest = Math.random() < 0.4 ? 0x3a3a30 : undefined;
        if (player) return;
        bareHead(o);
        const r = Math.random();
        if (r < 0.6) o.shemagh = pick([0xd6cfbf, 0x8a8a80, 0x2a2a2a, 0xb8a07a]); else if (r < 0.8) o.headband = pick([0x1a1a1a, 0x5a1e1e]); else o.cap = pick([0x3a3a38, 0x8a7a5c]);
      },
    },
  ],
};

// the sides for a run on this map, given the team picked (0, 1, 2...); null where the map has none
// (a side can name who it fights, `vs`; given several, one is picked for the run)
export function factionsFor(theme, team) {
  const F = FACTIONS[theme];
  if (!F) return null;
  const me = F[(team | 0) % F.length];
  let vs = me.vs ? [].concat(me.vs) : F.filter(f => f !== me).map(f => f.id);
  vs = vs[Math.floor(Math.random() * vs.length)];
  return { player: me, enemy: F.find(f => f.id === vs) };
}
