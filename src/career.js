// The career: what you carry between fights. Two longarms and two sidearms (and a blade), a
// backpack of stacks (rounds, injectors, plates, food, things picked up for a job), an armour bar
// that plates fill, and a wallet. Kept in the browser's storage under one save, with the seed of
// your home town.
import { WEAPONS, RETIRED } from './weapons.js';

export const BAG_N = 48;        // backpack cells (the big pack, bought at the warehouse)
export const BAG_SMALL = 24;    // the pack you start with
export const BOX_N = 18;        // a container's cells
export const LOCKER_N = [48, 72, 96, 120];   // the warehouse stash, at each size (free to start, bigger as it's paid for)
export const RECOVER_N = 96;   // (what comes back after a death: room for all of it)
export const ARMOR_MAX = 100;

// what a gun eats: the rounds in your bag are pooled by kind, not by gun
// shotguns loaded with slugs (by gun): their rounds are slugs, not buckshot
export const SLUGGED = new Set();
export function ammoClass(w) {
  if (!w || !w.magSize) return null;
  if (w.cat === 'shotguns' && SLUGGED.has(w.key)) return 'slug';
  if (w.kind === 'flame') return 'fuel';
  if (w.kind === 'beam') return 'cell';
  if (w.cat === 'explosives') return 'grenade';
  if (w.cat === 'shotguns') return 'shell';
  if (w.cat === 'heavy') return 'belt';
  if (w.cat === 'pistols' && (w.sound === 'magnum')) return 'magnum';
  if (w.cat === 'pistols' || (w.cat === 'smgs' && w.sound === 'smg')) return 'pistol';
  return 'rifle';
}
// which slot a weapon goes in: long guns two, sidearms two, one blade (fists are always there)
export function slotOf(w) {
  if (!w || w.invisible || w.wearable) return null;
  if (w.melee) return null;   // (blades: out of the game for now: no melee slot, none in shops or loot)
  return w.twoHanded ? 'long' : 'side';
}
export const SLOT_CAP = { long: 2, side: 2, melee: 0 };
export const SLOT_ORDER = { long: 0, side: 1, melee: 2 };

// everything that goes in a bag. stack: how many to a cell. price: what a shop asks (0: not sold)
export const ITEMS = {
  injector: { name: 'HEALTH INJECTOR', tag: 'INJ', kind: 'med', stack: 4, price: 220, col: '#b8202a', use: 'H', desc: 'Fills your health and seals every wound.' },
  plate: { name: 'ARMOR PLATE', tag: 'PLT', kind: 'armor', stack: 3, price: 300, col: '#4a5260', use: 'B', desc: 'Slides into the carrier: fills your armor.' },
  mre: { name: 'MRE', tag: 'MRE', kind: 'food', heal: 0.35, food: 0.6, drink: 0.1, stack: 3, price: 40, col: '#7a6a3a', desc: 'A full meal in a bag. Restores a third of your health.' },
  beans: { name: 'CAN OF BEANS', tag: 'BNS', kind: 'food', heal: 0.2, food: 0.35, drink: 0.05, stack: 4, price: 12, col: '#8a4a2a', desc: 'Cold beans. Restores a fifth of your health.' },
  jerky: { name: 'BEEF JERKY', tag: 'JRK', kind: 'food', heal: 0.12, food: 0.2, stack: 6, price: 8, col: '#6a3a22', desc: 'Restores a little health.' },
  bar: { name: 'ENERGY BAR', tag: 'BAR', kind: 'food', heal: 0.08, food: 0.12, stamina: 1, stack: 8, price: 5, col: '#b08a2a', desc: 'A little health, and your wind back.' },
  water: { name: 'BOTTLED WATER', tag: 'H2O', kind: 'food', heal: 0.06, drink: 0.45, stamina: 1, stack: 6, price: 3, col: '#5a8aa8', desc: 'A little health, and your wind back.' },
  chips: { name: 'BAG OF CHIPS', tag: 'CHP', kind: 'food', heal: 0.06, food: 0.12, stack: 6, price: 3, col: '#c8a02a', desc: 'Salt and grease. A little health.' },
  peaches: { name: 'CANNED PEACHES', tag: 'PCH', kind: 'food', heal: 0.15, food: 0.25, drink: 0.15, stack: 4, price: 9, col: '#e0904a', desc: 'Sweet syrup and fruit. Restores some health.' },
  tuna: { name: 'CAN OF TUNA', tag: 'TUN', kind: 'food', heal: 0.14, food: 0.3, stack: 5, price: 7, col: '#4a6a8a', desc: 'Protein in a tin. Restores some health.' },
  ramen: { name: 'INSTANT NOODLES', tag: 'RMN', kind: 'food', heal: 0.1, food: 0.28, stack: 6, price: 4, col: '#d8c060', desc: 'Dry, crunchy. Restores a little health.' },
  sandwich: { name: 'GAS STATION SANDWICH', tag: 'SND', kind: 'food', heal: 0.22, food: 0.4, stack: 2, price: 14, col: '#c8b088', desc: 'Questionable. Restores a fifth of your health.' },
  energy: { name: 'ENERGY DRINK', tag: 'NRG', kind: 'food', heal: 0.05, drink: 0.3, stamina: 1, stack: 6, price: 4, col: '#3ac84a', desc: 'Your wind back, and your heart going.' },
  pills: { name: 'PAINKILLERS', tag: 'PIL', kind: 'food', heal: 0.3, stack: 4, price: 90, col: '#e8e8f0', desc: 'Takes the edge off. Restores almost a third of your health.' },
  firstaid: { name: 'FIRST AID KIT', tag: 'AID', kind: 'food', heal: 0.6, stack: 2, price: 160, col: '#c82a2a', desc: 'Gauze, tape and antiseptic. Restores most of your health.' },
  cola: { name: 'COLA', tag: 'COL', kind: 'food', heal: 0.05, drink: 0.25, food: 0.04, stamina: 1, stack: 6, price: 2, col: '#8a1a1a', desc: 'Sugar. Your wind back.' },
  ammo_pistol: { name: '9MM ROUNDS', tag: '9MM', kind: 'ammo', cls: 'pistol', stack: 150, price: 0.6, box: 50, col: '#a8883a' },
  ammo_magnum: { name: 'MAGNUM ROUNDS', tag: '.357', kind: 'ammo', cls: 'magnum', stack: 60, price: 1.4, box: 24, col: '#b8783a' },
  ammo_rifle: { name: 'RIFLE ROUNDS', tag: '5.56', kind: 'ammo', cls: 'rifle', stack: 180, price: 0.9, box: 60, col: '#9a8a4a' },
  ammo_slug: { name: '12 GAUGE SLUGS', tag: 'SLG', kind: 'ammo', cls: 'slug', stack: 32, price: 2.5, box: 10, col: '#c8a23a', desc: 'One heavy lead slug a shell: a shotgun that reaches out a hundred metres.' },
  ammo_shell: { name: '12 GAUGE SHELLS', tag: '12G', kind: 'ammo', cls: 'shell', stack: 48, price: 1.2, box: 16, col: '#a83a2a' },
  ammo_belt: { name: 'BELTED ROUNDS', tag: 'BELT', kind: 'ammo', cls: 'belt', stack: 300, price: 0.8, box: 100, col: '#7a7a4a' },
  ammo_grenade: { name: 'ROCKETS & GRENADES', tag: 'HE', kind: 'ammo', cls: 'grenade', stack: 8, price: 90, box: 2, col: '#4a5a3a' },
  ammo_fuel: { name: 'FUEL CANISTER', tag: 'FUEL', kind: 'ammo', cls: 'fuel', stack: 400, price: 0.3, box: 100, col: '#c86a1a' },
  ammo_cell: { name: 'POWER CELLS', tag: 'CELL', kind: 'ammo', cls: 'cell', stack: 20, price: 40, box: 4, col: '#3aa8c8' },
  // worth money to someone
  watch: { name: 'GOLD WATCH', tag: 'WTCH', kind: 'valuable', value: 180, stack: 1, col: '#c8a83a' },
  chain: { name: 'GOLD CHAIN', tag: 'CHN', kind: 'valuable', value: 120, stack: 2, col: '#d8b84a' },
  phone: { name: 'PHONE', tag: 'PHN', kind: 'valuable', value: 60, stack: 2, col: '#2a2a30' },
  cigs: { name: 'CIGARETTES', tag: 'CIG', kind: 'smoke', value: 8, stack: 10, col: '#d8d0c0', desc: 'Light one up: it sits in your mouth. hold right click to take a drag with your off hand (you can fire from the hip while you do; no aiming down the sights while you smoke). Put it out here, or let it burn down: two minutes.' },
  // gun attachments (fitted at a loadout slot in the inventory), gear, fuel for the car
  opt_dot: { name: 'RED DOT SIGHT', tag: 'DOT', kind: 'mod', slot: 'optic', icon: 'optic', optic: { type: 'dot', w: 0.022, h: 0.02 }, stack: 1, price: 350, col: '#3a3c42', desc: 'A reflex sight. Fits most guns: drag it onto a gun\'s OPTIC socket.' },
  opt_holo: { name: 'HOLOGRAPHIC SIGHT', tag: 'HOLO', kind: 'mod', slot: 'optic', icon: 'optic', optic: { type: 'dot', w: 0.03, h: 0.024 }, stack: 1, price: 500, col: '#2a2c30', desc: 'A wide window and a ring round the dot. Fast to pick up.' },
  opt_scope15: { name: '1.5X PRISM', tag: '1.5X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 1.5, r: 0.0215, reticle: 5 }, long: true, stack: 1, price: 400, col: '#3a3c42', desc: 'A barely-magnified prism sight with a lit horseshoe. Good up close.' },
  opt_scope3: { name: '3.5X COMBAT SCOPE', tag: '3.5X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 3.5, r: 0.0215, reticle: 3 }, long: true, stack: 1, price: 650, col: '#5a5038', desc: 'A rugged combat scope: a lit post for mid range.' },
  opt_scope6: { name: '6X SCOPE', tag: '6X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 6, r: 0.0215, reticle: 4 }, long: true, stack: 1, price: 900, col: '#3a3c42', desc: 'A six-power hunting scope with a duplex crosshair.' },
  opt_scope12: { name: '12X SNIPER SCOPE', tag: '12X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 12, r: 0.0215, reticle: 4 }, long: true, stack: 1, price: 1600, col: '#1a1c20', desc: 'Twelve power. Hold your breath.' },
  opt_scope2: { name: '2X SCOPE', tag: '2X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 2, r: 0.0215, reticle: 2 }, long: true, stack: 1, price: 450, col: '#3a3c42', desc: 'A two-power scope: a little closer, still quick to look through.' },
  opt_scope: { name: '4X SCOPE', tag: '4X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 4, r: 0.0215, reticle: 2 }, long: true, stack: 1, price: 700, col: '#3a3c42', desc: 'A four-power scope for a long gun.' },
  opt_scope8: { name: '8X SCOPE', tag: '8X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, optic: { type: 'scope', mag: 8, r: 0.0215, reticle: 2 }, long: true, stack: 1, price: 1100, col: '#3a3c42', desc: 'An eight-power scope: right up to the eye, for the far ones.' },
  opt_nvscope: { name: 'NIGHT SCOPE', tag: 'NV4X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, nv: true, optic: { type: 'scope', mag: 4, r: 0.0215, reticle: 2, nv: true }, long: true, stack: 1, price: 1800, col: '#2a4a32', desc: 'A four-power night vision scope: sees in the dark. Long guns only.' },
  opt_nvdot: { name: 'NIGHT SIGHT', tag: 'NV1X', kind: 'mod', slot: 'optic', icon: 'optic', scope: true, nv: true, optic: { type: 'scope', mag: 1.25, r: 0.0215, reticle: 2, nv: true }, long: true, stack: 1, price: 1200, col: '#2a4a32', desc: 'A low-power night vision sight for close work in the dark. Long guns only.' },
  sup_pistol: { name: 'PISTOL SUPPRESSOR', tag: 'SUP9', kind: 'mod', slot: 'muzzle', fits: 'pistol', icon: 'optic', stack: 1, price: 650, col: '#26282c', desc: 'A can for pistols and SMGs. Quieter: heard only close by, and it takes a few shots to stir anyone. Tighter from the hip. Drag it onto a gun\'s MUZZLE socket.' },
  sup_rifle: { name: 'RIFLE SUPPRESSOR', tag: 'SUP', kind: 'mod', slot: 'muzzle', fits: 'rifle', icon: 'optic', stack: 1, price: 950, col: '#26282c', desc: 'A can for rifles. Quieter: heard only close by, and it takes a few shots to stir anyone. Tighter from the hip. Drag it onto a gun\'s MUZZLE socket.' },
  fl_light: { name: 'WEAPON LIGHT', tag: 'LGT', kind: 'mod', slot: 'light', icon: 'flashlight', stack: 1, price: 150, col: '#3a3c42', desc: 'A light under the barrel. Drag it onto a gun\'s LIGHT socket; L switches it on and off.' },
  nvg: { name: 'NIGHT VISION GOGGLES', tag: 'NVG', kind: 'gear', icon: 'nvg', stack: 1, price: 2400, col: '#2a4a32', desc: 'Kept in the bag: N flips them down and up.' },
  gascan: { name: 'GAS CAN', tag: 'GAS', kind: 'fuel', icon: 'gascan', fuel: 0.5, stack: 2, price: 60, col: '#a8201a', desc: 'Half a tank. Stand by a car and use it (or drag it to USE) to fill up.' },
  gascan_f: { name: 'GAS CAN (FULL)', tag: 'GAS', kind: 'fuel', icon: 'gascan', fuel: 0.8, stack: 2, price: 90, col: '#a8201a', desc: 'Brimming: most of a tank. Stand by a car and use it to fill up.' },
  gascan_q: { name: 'GAS CAN (1/4)', tag: 'GAS', kind: 'fuel', icon: 'gascan', fuel: 0.2, stack: 2, price: 25, col: '#a8201a', desc: 'Sloshing round the bottom: a fifth of a tank. Stand by a car and use it.' },
  gascan_e: { name: 'GAS CAN (EMPTY)', tag: 'EMPTY', kind: 'empty', value: 4, icon: 'gascanE', stack: 2, price: 10, col: '#7a7a7a', desc: 'Bone dry. Fill it at a pump ($48), or stand by a car and use it to siphon its tank.' },
  gascan_l: { name: 'GAS CAN (DREGS)', tag: 'GAS', kind: 'fuel', icon: 'gascan', fuel: 0.08, stack: 2, price: 8, col: '#a8201a', desc: 'Fumes, mostly. Might get you to the next one.' },
  // junk: worth something to a buyer, no use to you
  scrap: { name: 'SCRAP METAL', tag: 'SCRP', kind: 'valuable', value: 14, stack: 5, col: '#7a7a74' },
  wire: { name: 'COPPER WIRE', tag: 'CU', kind: 'valuable', value: 35, stack: 4, col: '#c86a2a' },
  battery: { name: 'CAR BATTERY', tag: 'BATT', kind: 'valuable', value: 85, stack: 1, col: '#2a2c30', size: [2, 1] },
  radio: { name: 'OLD RADIO', tag: 'RAD', kind: 'valuable', value: 70, stack: 1, col: '#5a4a3a' },
  coffee: { name: 'TIN OF COFFEE', tag: 'COF', kind: 'valuable', value: 22, stack: 3, col: '#6a3a1a' },
  whiskey: { name: 'BOTTLE OF WHISKEY', tag: 'WHSK', kind: 'valuable', value: 55, stack: 2, col: '#a86a1a' },
  tapes: { name: 'CASSETTE TAPES', tag: 'TAPE', kind: 'valuable', value: 6, stack: 8, col: '#2a2a2e' },
  tools: { name: 'TOOL ROLL', tag: 'TOOL', kind: 'valuable', value: 80, stack: 1, col: '#4a3a2a', size: [2, 1] },
  binos: { name: 'BINOCULARS', tag: 'BINO', kind: 'valuable', value: 110, stack: 1, col: '#2a2e2a' },
  laptop: { name: 'BEAT-UP LAPTOP', tag: 'LAP', kind: 'valuable', value: 160, stack: 1, col: '#3a3c40', size: [2, 1] },
  ring: { name: 'WEDDING RING', tag: 'RING', kind: 'valuable', value: 140, stack: 3, col: '#d8b84a' },
  coins: { name: 'OLD COINS', tag: 'COIN', kind: 'valuable', value: 40, stack: 6, col: '#b8a070' },
  tooth: { name: 'GOLD TOOTH', tag: 'TTH', kind: 'valuable', value: 45, stack: 6, col: '#e0c050' },
  dogtags: { name: 'DOG TAGS', tag: 'TAGS', kind: 'valuable', value: 18, stack: 6, col: '#a8acb0' },
  fuses: { name: 'BOX OF FUSES', tag: 'FUSE', kind: 'valuable', value: 28, stack: 3, col: '#8a2a1a' },
  repkit: { name: 'WEAPON REPAIR KIT', tag: 'FIX', kind: 'repair', icon: 'tools', stack: 2, price: 450, col: '#5a6a4a', desc: 'Oils, springs and a brush. Drag it onto a gun in your loadout (or use it) to put it back in good order.' },
  goldbar: { name: 'GOLD BAR', tag: 'AU', kind: 'valuable', value: 650, stack: 2, col: '#e8c040' },
  silver: { name: 'SILVER CUTLERY', tag: 'AG', kind: 'valuable', value: 75, stack: 2, col: '#c8ccd0' },
  camera: { name: 'FILM CAMERA', tag: 'CAM', kind: 'valuable', value: 95, stack: 1, col: '#2a2a2a' },
  cigar: { name: 'BOX OF CIGARS', tag: 'CGR', kind: 'valuable', value: 65, stack: 2, col: '#7a4a2a' },
  perfume: { name: 'PERFUME', tag: 'PRF', kind: 'valuable', value: 50, stack: 3, col: '#c88ab8' },
  vinyl: { name: 'RECORD ALBUMS', tag: 'LP', kind: 'valuable', value: 30, stack: 4, col: '#1a1a1a' },
  medals: { name: 'WAR MEDALS', tag: 'MDL', kind: 'valuable', value: 120, stack: 3, col: '#b89a4a' },
  gpsunit: { name: 'GPS UNIT', tag: 'GPS', kind: 'valuable', value: 90, stack: 1, col: '#2a3a2a' },
  pipe: { name: 'COPPER PIPE', tag: 'PIPE', kind: 'valuable', value: 22, stack: 4, col: '#b8683a' },
  bolts: { name: 'BOX OF BOLTS', tag: 'BLT', kind: 'valuable', value: 12, stack: 6, col: '#6a6a6a' },
  sparkplugs: { name: 'SPARK PLUGS', tag: 'SPK', kind: 'valuable', value: 16, stack: 6, col: '#c8c8c0' },
  keys: { name: 'RING OF KEYS', tag: 'KEY', kind: 'valuable', value: 5, stack: 6, col: '#a89a6a' },
  photo: { name: 'FAMILY PHOTO', tag: 'PHO', kind: 'valuable', value: 2, stack: 6, col: '#c8b898' },
  wallet: { name: 'LEATHER WALLET', tag: 'WLT', kind: 'valuable', value: 35, stack: 4, col: '#5a3a22' },
  lighter: { name: 'ZIPPO', tag: 'ZIP', kind: 'valuable', value: 25, stack: 3, col: '#9a9aa0' },
};
for (const [id, it] of Object.entries(ITEMS)) it.id = id;
export const AMMO_ITEM = {};
for (const it of Object.values(ITEMS)) if (it.kind === 'ammo') AMMO_ITEM[it.cls] = it.id;

// mission items are made up as jobs are: registered here so the bag can show them
// a gun as a thing in a container: gun_<key> (taking it puts it straight into a free loadout slot)
export const gunItem = (key) => 'gun_' + key;
for (const [k, w] of Object.entries(WEAPONS)) {
  if (!slotOf(w) || w.invisible || k === 'fists') continue;
  // (in a bag it takes the room its shape does: a pistol two cells, a rifle four or five, a launcher
  // two rows; and a gun sells well)
  const len = w.len || 0.5, cat = w.cat;
  const size = w.melee ? [2, 1] : cat === 'pistols' ? [2, 1] : cat === 'smgs' ? [3, 1] : (cat === 'heavy' || cat === 'special' || cat === 'explosives') ? [len < 0.75 ? 4 : 5, 2] : [len < 0.7 ? 4 : 5, 1];
  const base = { pistols: 250, smgs: 450, ars: 700, aks: 650, rifles: 700, semi: 550, bolt: 600, shotguns: 450, heavy: 1200, melee: 80, explosives: 900, special: 1000 }[cat] ?? 300, value = Math.round(base / 2);   // (a buyer pays half what it used to)
  ITEMS['gun_' + k] = { id: 'gun_' + k, name: w.name, tag: w.name.replace(/[^A-Z0-9-]/g, '').slice(0, 5), kind: 'weapon', key: k, stack: 1, col: '#4a4c50', size, value, price: Math.round(base * 2.2), desc: 'Drag it onto a loadout slot to carry it, or into the bag to sell it later.' };
}
// what a thing weighs (kg): guns are the heavy part of a load
export const CARRY_MAX = 32;
export function itemWeight(id) {
  const it = ITEMS[id]; if (!it) return 0;
  if (it.wt != null) return it.wt;
  if (it.kind === 'weapon') { const w = WEAPONS[it.key]; return w?.melee ? 0.8 : ({ pistols: 1.1, smgs: 3, heavy: 10, explosives: 7, special: 8 }[w?.cat] ?? 4.2); }
  if (it.kind === 'ammo') return { pistol: 0.012, magnum: 0.016, rifle: 0.02, shell: 0.04, belt: 0.025, grenade: 1.2, fuel: 0.02, cell: 0.3 }[it.cls] ?? 0.02;
  if (it.kind === 'fuel') return 1 + 14 * (it.fuel || 0);
  return { battery: 14, laptop: 2.2, tools: 3, radio: 1.8, binos: 0.9, whiskey: 1, scrap: 1.5, wire: 0.8, plate: 2.6, mre: 0.6, beans: 0.45, water: 0.55, cola: 0.4, nvg: 1, repkit: 1.2 }[id] ?? 0.25;
}
export function registerItem(id, def) { ITEMS[id] = { stack: 1, kind: 'mission', col: '#d4a017', ...def, id }; return ITEMS[id]; }

const R = (a, b) => a + Math.random() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
// a piece of junk worth selling, for a kind of place
const JUNK = {
  home: ['radio', 'coffee', 'whiskey', 'tapes', 'coins', 'ring', 'fuses', 'laptop', 'binos', 'silver', 'camera', 'cigar', 'perfume', 'vinyl', 'medals', 'photo', 'keys'],
  work: ['scrap', 'wire', 'battery', 'tools', 'fuses', 'scrap', 'wire', 'pipe', 'bolts', 'sparkplugs', 'gpsunit', 'bolts'],
  body: ['tooth', 'dogtags', 'coins', 'ring', 'tapes', 'whiskey', 'wallet', 'keys', 'photo', 'medals', 'lighter'],
};
const junk = (k) => pick(JUNK[k]);
// junk turns up far less than it did, and fetches three times what it did
const JUNK_SET = new Set(Object.values(JUNK).flat());
for (const id of JUNK_SET) ITEMS[id].value *= 3;

// ---------------------------------------------------------------- a grid of stacks
export class Grid {
  // cells: a thing is kept at its top left cell ({id, n}); a thing bigger than one cell (a gun) also
  // covers the cells to its right and below, each holding {ref: that top left cell}
  constructor(n, cols = 6) { this.n = n; this.cols = cols; this.cells = new Array(n).fill(null); }
  static size(id) { return ITEMS[id]?.size || [1, 1]; }
  // the cells a thing in the grid takes, turned or not (r: a long gun stood on end)
  static dims(cell) { const [w, h] = Grid.size(cell.id); return cell.r ? [h, w] : [w, h]; }
  // the top left cell of whatever covers cell i (-1: nothing)
  owner(i) { const c = this.cells[i]; return !c ? -1 : c.ref != null ? c.ref : i; }
  at(i) { const o = this.owner(i); return o < 0 ? null : this.cells[o]; }
  // would a w×h thing fit with its top left at i (ignoring what's at the top left cell `ignore`)?
  fits(i, w, h, ignore = -1) {
    const C = this.cols, x = i % C, y = Math.floor(i / C);
    if (i < 0 || x + w > C || (y + h - 1) * C + x + w - 1 >= this.n) return false;
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const o = this.owner((y + b) * C + x + a); if (o >= 0 && o !== ignore) return false; }
    return true;
  }
  // the first place a thing of this kind fits (-1: none)
  spot(id) { const [w, h] = Grid.size(id); for (let i = 0; i < this.n; i++) if (this.fits(i, w, h)) return i; return -1; }
  place(i, cell) {
    const [w, h] = Grid.dims(cell), C = this.cols, x = i % C, y = Math.floor(i / C);
    for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) this.cells[(y + b) * C + x + a] = { ref: i };
    this.cells[i] = cell;
  }
  // take whatever covers cell i out whole; returns it
  clearAt(i) {
    const o = this.owner(i); if (o < 0) return null;
    const c = this.cells[o];
    for (let k = 0; k < this.n; k++) if (this.owner(k) === o) this.cells[k] = null;
    return c;
  }
  count(id) { let s = 0; for (const c of this.cells) if (c && c.id === id) s += c.n; return s; }
  // put n of id in: topping up stacks first, then empty cells; returns what didn't fit
  add(id, n = 1) {
    const it = ITEMS[id]; if (!it || n <= 0) return n;
    for (const c of this.cells) if (c && c.id === id && c.n < it.stack) { const k = Math.min(n, it.stack - c.n); c.n += k; n -= k; if (!n) return 0; }
    while (n > 0) { const i = this.spot(id); if (i < 0) break; const k = Math.min(n, it.stack); this.place(i, { id, n: k }); n -= k; }
    return n;
  }
  // take up to n of id out (from the last stacks first); returns how many came out
  take(id, n = 1) {
    let got = 0;
    for (let i = this.n - 1; i >= 0 && got < n; i--) { const c = this.cells[i]; if (!c || c.id !== id) continue; const k = Math.min(n - got, c.n); c.n -= k; got += k; if (!c.n) this.clearAt(i); }
    return got;
  }
  free() { return this.cells.filter(c => !c).length; }
  toJSON() { return this.cells; }
  // a cell's thing, copied (with its turn, a gun's condition and the rounds in it)
  static copy(c) { const o = { id: c.id, n: c.n }; if (c.r) o.r = 1; if (c.c != null) o.c = c.c; if (c.a) o.a = c.a; return o; }
  // tidy up: like things stacked together, sorted by kind and then size, packed from the top left
  sort() {
    const ORD = { weapon: 0, mod: 1, gear: 2, ammo: 3, med: 4, armor: 5, food: 6, fuel: 7, repair: 8, smoke: 9, valuable: 10, mission: 11 };
    const all = [], keep = [];
    for (const c of this.cells) if (c && c.ref == null) { if (c.c != null || c.a) keep.push(Grid.copy(c)); else all.push(c); }
    const merged = new Map(); for (const c of all) merged.set(c.id, (merged.get(c.id) || 0) + c.n);
    const list = [...keep];
    for (const [id, n0] of merged) { const st = ITEMS[id].stack; for (let n = n0; n > 0; n -= st) list.push({ id, n: Math.min(st, n) }); }
    const area = (c) => { const [w, h] = Grid.size(c.id); return w * h; };
    list.sort((a, b) => (ORD[ITEMS[a.id].kind] ?? 20) - (ORD[ITEMS[b.id].kind] ?? 20) || area(b) - area(a) || a.id.localeCompare(b.id) || b.n - a.n);
    const old = this.cells; this.cells = new Array(this.n).fill(null);
    for (const c of list) {
      delete c.r; let [w, h] = Grid.size(c.id), i = -1;
      for (let k = 0; k < this.n && i < 0; k++) if (this.fits(k, w, h)) i = k;
      if (i < 0 && w !== h) { for (let k = 0; k < this.n && i < 0; k++) if (this.fits(k, h, w)) i = k; if (i >= 0) c.r = 1; }
      if (i < 0) { this.cells = old; return false; }   // (it won't pack: left as it was)
      this.place(i, c);
    }
    return true;
  }
  // what it all weighs (kg)
  weight() { let k = 0; for (const c of this.cells) if (c && c.ref == null) k += itemWeight(c.id) * c.n; return k; }
  static from(n, cells) {
    const g = new Grid(n), late = [];
    (cells || []).slice(0, n).forEach((c, i) => {
      if (!c || !ITEMS[c.id]) return;
      const [w, h] = Grid.dims(c);
      if (g.fits(i, w, h)) g.place(i, Grid.copy(c)); else late.push(c);
    });
    for (const c of late) g.add(c.id, c.n);
    return g;
  }
}

// what's in a container, by its kind
export const BOX_KINDS = {
  crate: { name: 'SUPPLY CRATE', loot: () => [[pick(['ammo_rifle', 'ammo_pistol', 'ammo_shell', 'ammo_belt', 'ammo_magnum']), 1], [pick(['ammo_rifle', 'ammo_pistol', 'ammo_shell', 'ammo_slug']), 0.6], ['plate', 0.25], ['injector', 0.2], ['mre', 0.4], ['ammo_grenade', 0.12], ['cash', 0.3], ['gascan', 0.203], ['repkit', 0.06], [junk('work'), 0.6], [junk('work'), 0.3]] },
  locker: { name: 'FOOTLOCKER', loot: () => [['cash', 0.8], [pick(['ammo_rifle', 'ammo_pistol', 'ammo_magnum']), 0.8], ['plate', 0.3], ['watch', 0.15], ['chain', 0.2], ['cigs', 0.5], ['lighter', 0.25], ['jerky', 0.4], [junk('home'), 0.7], [junk('body'), 0.4]] },
  medbox: { name: 'MEDICAL CABINET', loot: () => [['injector', 0.9], ['injector', 0.35], ['firstaid', 0.45], ['pills', 0.6], ['water', 0.6], ['bar', 0.5]] },
  cooler: { name: 'COOLER', loot: () => [['water', 0.9], ['cola', 0.7], ['beans', 0.6], ['jerky', 0.5], ['mre', 0.3], ['bar', 0.5], ['whiskey', 0.2], [pick(['energy', 'sandwich', 'peaches', 'tuna']), 0.5]] },
  cabinet: { name: 'CABINET', loot: () => [['beans', 0.6], [pick(['chips', 'ramen', 'tuna', 'peaches', 'pills']), 0.5], ['goldbar', 0.01], ['cigs', 0.4], ['phone', 0.25], ['cash', 0.5], ['lighter', 0.2], ['ammo_pistol', 0.3], ['bar', 0.4], ['gascan', 0.162], [junk('home'), 0.8], [junk('home'), 0.45], [junk('work'), 0.3]] },
  body: { name: 'BODY', loot: () => [['cash', 0.6], ['cigs', 0.35], ['phone', 0.15], ['jerky', 0.2], ['water', 0.2], ['injector', 0.06], ['plate', 0.05], ['chain', 0.06], [junk('body'), 0.55], [junk('body'), 0.2]] },
  stash: { name: 'DROPPED', loot: () => [] },
  // a car's trunk: a gas can (anywhere from fumes to full) now and then (about a third of them), and whatever the owner
  // left rattling round in there
  trunk: { name: 'TRUNK', loot: () => [[pick(['gascan_l', 'gascan_q', 'gascan_q', 'gascan', 'gascan', 'gascan_f']), 0.405], [pick(['gascan_l', 'gascan_q', 'gascan']), 0.095], ['tools', 0.25], ['repkit', 0.04], [junk('work'), 0.5], [junk('home'), 0.3], ['water', 0.25], ['cigs', 0.15], [pick(['ammo_pistol', 'ammo_shell', 'ammo_rifle']), 0.25], ['plate', 0.04], ['injector', 0.08]] },
  guncase: { name: 'GUN CASE', loot: () => [[pick(['ammo_rifle', 'ammo_pistol', 'ammo_shell']), 1], [pick(['ammo_rifle', 'ammo_pistol', 'ammo_magnum']), 0.5], ['plate', 0.5], [pick(['sup_pistol', 'sup_rifle', 'opt_dot', 'opt_scope2', 'opt_scope8', 'opt_holo', 'opt_scope15', 'opt_scope3', 'opt_scope6', 'opt_scope12', 'fl_light', 'opt_scope', 'opt_scope', 'opt_nvdot', 'opt_nvscope', 'nvg']), 0.55], [pick(['opt_dot', 'fl_light', 'opt_scope']), 0.2], ['repkit', 0.15]] },
};
// out on a job, food and injectors are next to nowhere to be found (bring your own): set as each place loads
let scarce = false;
export function setLootScarce(on) { scarce = !!on; }
// fill a grid from a kind's table (cash goes in as money: returned separately)
export function rollLoot(kind, extra = []) {
  const g = new Grid(BOX_N); let cash = 0;
  for (const [id, p] of [...BOX_KINDS[kind].loot(), ...extra]) {
    const sk = scarce && (ITEMS[id]?.kind === 'food' || ITEMS[id]?.kind === 'med') ? 0.08 : 1;   // (on a job: about one in twelve as often)
    if (Math.random() > (ITEMS[id]?.kind === 'ammo' ? p * 0.2 : JUNK_SET.has(id) ? p * 0.25 : p) * sk) continue;   // (rounds are scarce: a fifth as often as the table says)
    if (id === 'cash') { cash += RI(2, 30) * 5 * (kind === 'locker' ? 3 : 1); continue; }
    const it = ITEMS[id]; g.add(id, it.kind === 'ammo' ? Math.max(1, Math.round(it.box * R(0.15, 0.5))) : 1);   // (and a handful, not a box)
  }
  return { grid: g, cash };
}

// a fallback kit in the stash: a worn, cheap gun (loaded), a few mags' worth of rounds for it, and
// something to patch up with and something to eat
const KIT_GUNS = ['glock', 'm1911', 'revolver', 'mosin', 'kar98k', 'm870', 'sks', 'mini14'];
export function stockKits(grid, n) {
  for (let k = 0; k < n; k++) {
    const key = pick(KIT_GUNS.filter(g => WEAPONS[g] && ITEMS['gun_' + g])); if (!key) return;
    const w = WEAPONS[key], id = 'gun_' + key, i = grid.spot(id);
    if (i >= 0) grid.place(i, { id, n: 1, c: Math.round(R(0.6, 0.9) * 100) / 100, a: w.magSize || 0 });
    const cls = ammoClass(w); if (cls && !w.noReload) grid.add(AMMO_ITEM[cls], (w.magSize || 5) * 3);
    grid.add(pick(['plate', 'injector', 'injector']), 1); grid.add(pick(['mre', 'beans', 'jerky']), 1); grid.add('water', 1);
  }
}

// ---------------------------------------------------------------- the save
const KEY = 'bleedout.career';
const slotKey = (n) => n > 1 ? `${KEY}.${n}` : KEY;   // (slot 1 is the old single save)
export const SAVE_SLOTS = 3;
export class Career {
  constructor(data) {
    const d = data || {};
    if (d.job?.item) registerItem(d.job.item.id, { name: d.job.item.name, tag: d.job.item.tag, col: d.job.item.col, desc: 'What you came for.' });
    this.key = slotKey(Career.slot);       // (the slot it was loaded from, and saves back to)
    this.seed = d.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.cash = d.cash ?? 400;
    this.bag = Grid.from(BAG_N, d.bag);   // (sized properly below, once the upgrades are read)
    this.armor = d.armor ?? 0;
    this.weapons = d.weapons || null;      // the guns carried (keys), and what's loaded in each
    this.mags = d.mags || {};
    this.day = d.day ?? 1;
    this.done = d.done || [];              // jobs finished
    this.rep = d.rep || {};
    this.job = d.job || null;             // the job taken (and not yet paid)
    this.offers = d.offers || {};         // what each giver's offering today
    this.home = d.home || 'warehouse';
    this.time = d.time ?? 0.08;           // the time of day (see daynight.js)
    this.cond = d.cond || {};             // how worn each gun carried is (0 to 1; 1 is like new)
    this.tips = d.tips || {};   // (first-time tips already shown in this save)
    this.mods = d.mods || {}; SLUGGED.clear(); for (const k of d.slugs || []) SLUGGED.add(k);             // attachments on each gun carried: { key: { optic, light } }    // where you turn up in town next
    this.garage = d.garage ?? null;        // registered cars, kept at the warehouse (null: not set up yet)
    this.airCar = d.airCar || null;        // the car you left at the airfield when you flew out (it waits there)
    this.ride = d.ride || null;            // the car you drove off to a job in (and back in)
    this.snap = d.snap || null;            // what you set out on the job with (put back if it's quit)
    // after a death: what your contact's people got back (picked up from him; null: nothing coming),
    // how it went, how you came round (a paid hospital or the free clinic), and how many small jobs for
    // somebody else before the contact and the mayor will trust you again
    this.recover = d.recover ? Grid.from(RECOVER_N, d.recover) : null; this.recoverNote = d.recoverNote || null;
    this.phone = d.phone || null;   // the phone's texts (see phone.js)
    this.woke = d.woke || null; this.benched = d.benched || 0; this.deaths = d.deaths || 0;
    // the warehouse: what's been paid for (a locker and its size, a workbench, a recovery crew, a doctor)
    this.up = { locker: 0, bench: 0, crew: 0, doc: 0, ...(d.up || {}) };
    this.locker = Grid.from(LOCKER_N[this.up.locker] || LOCKER_N[0], d.locker);
    if (d.locker == null) stockKits(this.locker, 2);   // (a new stash: a couple of kits to fall back on)
    // (anything in the bag that's not in the catalogue any more: gone)
    // the pack: small until the big one's bought; anything that won't fit in it goes to the stash
    { const n = this.up.pack ? BAG_N : BAG_SMALL, old = this.bag.cells; this.bag = new Grid(n);
      old.forEach((c, k) => {
        if (!c || c.ref != null || !ITEMS[c.id]) return;
        const [w, h] = Grid.dims(c), cp = Grid.copy(c);
        if (k < n && this.bag.fits(k, w, h)) return this.bag.place(k, cp);
        let at = this.bag.spot(c.id); if (at >= 0) { delete cp.r; return this.bag.place(at, cp); }
        at = this.locker.spot(c.id); if (at >= 0) { delete cp.r; this.locker.place(at, cp); }
      }); }
  }
  get bagN() { return this.up.pack ? BAG_N : BAG_SMALL;
  }
  get level() { return 1 + Math.floor(this.done.length / 5); }   // a level for every five jobs done
  get toNext() { return 5 - this.done.length % 5; }
  // three save slots: the one picked on the title screen is the one loaded and saved to
  static slot = 1;
  static load() { try { let s = localStorage.getItem(slotKey(Career.slot)); if (s) for (const [k, v] of Object.entries(RETIRED)) s = s.split(`"gun_${k}"`).join(`"gun_${v}"`); return s ? new Career(JSON.parse(s)) : null; } catch { return null; } }
  static wipe(n = Career.slot) { try { localStorage.removeItem(slotKey(n)); } catch {} }
  // what's in a slot, for the title screen (null: empty)
  static peek(n) { try { const s = localStorage.getItem(slotKey(n)); if (!s) return null; const d = JSON.parse(s); const done = (d.done || []).length; return { level: 1 + Math.floor(done / 5), done, cash: d.cash ?? 0, day: d.day ?? 1 }; } catch { return null; } }
  save(game) {
    if (game) {
      this.weapons = [...game.inventory];
      this.mags = {}; for (const k of game.inventory) { const A = game.ammo[k]; if (A) this.mags[k] = A.mag; }
    }
    if (this.temp) return;   // (an arena's kit: not a career)
    try { localStorage.setItem(this.key || slotKey(Career.slot), JSON.stringify({ tips: this.tips || {}, slugs: [...SLUGGED], seed: this.seed, cash: this.cash, bag: this.bag.cells, armor: this.armor, weapons: this.weapons, mags: this.mags, day: this.day, done: this.done, rep: this.rep, job: this.job, offers: this.offers, home: this.home, time: this.time, mods: this.mods, snap: this.snap, cond: this.cond, garage: this.garage, ride: this.ride, airCar: this.airCar || null, recover: this.recover?.cells || null, recoverNote: this.recoverNote, phone: this.phone, woke: this.woke, benched: this.benched, deaths: this.deaths, up: this.up, locker: this.locker.cells })); } catch {}
  }
  // a fresh start: a pistol, a carbine, a few rounds, a couple of injectors and a plate
  starter(keys) {
    this.weapons = keys;
    for (const k of keys) { const w = WEAPONS[k], c = ammoClass(w); if (c && !w.noReload) this.bag.add(AMMO_ITEM[c], w.magSize * 3); }
    this.bag.add('injector', 2); this.bag.add('plate', 1); this.bag.add('mre', 1); this.bag.add('water', 2);
    this.armor = ARMOR_MAX;
  }
  // the spare rounds for a class (everything of it in the bag), and setting them (spread back over the stacks)
  pool(cls) { return this.bag.count(AMMO_ITEM[cls]); }
  setPool(cls, v) {
    const id = AMMO_ITEM[cls], have = this.bag.count(id); v = Math.max(0, Math.round(v));
    if (v < have) this.bag.take(id, have - v); else if (v > have) this.bag.add(id, v - have);
  }
}
