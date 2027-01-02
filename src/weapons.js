// The full arsenal: definitions, categories, multi-part models, and hitscan fire.
import * as THREE from 'three';
import * as M from './models.js';

// colours for model parts
const C = {
  K: 0x1d1f22, G: 0x3a3e44, M: 0x55595f, S: 0xb4b9bf, W: 0x6e4a2c, D: 0x3e2a1a, O: 0x4c5638, T: 0x8c7b58,
  R: 0xa3221c, Y: 0xd9b21f, P: 0xeeede6, B: 0x2a2018, C: 0x38d8ff, F: 0xff7a1a, L: 0x9aa0a6,
  A: 0x9c8562, N: 0x4a2326, H: 0x7a3c1e, E: 0x5c4a2a, Q: 0x2c3326,   // tan, plum polymer, red wood, dark walnut, OD green
};
// model parts: ['d', r, thickness, x,y,z, col, axis ('x' across the gun, 'y' upright, 'z' along it)] discs (drums, pans), ['b', w,h,len, x,y,z, col, rotX, glow] boxes, ['c', r,len, x,y,z, col, r2, tag] cylinders along +z
// (r2 = radius at the far end, for tapers; tag true = glowing, or a name), ['s', r, x,y,z, col, glow] spheres,
// ['spin', parts, x,y,z] a rotating sub-group. Units: metres; hand at the origin, +z is the muzzle/tip
// direction and +y is the top of the weapon.
const tint = (parts, map) => parts.map(function t(x) { return Array.isArray(x) ? x.map(t) : (typeof x === 'string' && map[x]) ? map[x] : x; });
export const WEAPONS = {
  // ---------------------------------------------------------------- pistols
  pistol: { name: 'PISTOL', cat: 'pistols', dmg: 34, cd: 0.18, spread: 0.012, impulse: 5, sever: 0.12, range: 60, sound: 'pistol', shake: 0.12, len: 0.17,
    model: M.pistol() },
  silenced: { name: 'SILENCED PISTOL', cat: 'pistols', dmg: 30, cd: 0.2, spread: 0.008, impulse: 4.5, sever: 0.1, range: 60, sound: 'silenced', silenced: true, shake: 0.06, len: 0.31,
    model: [...M.pistol({ slide: 'G' }), M.L([[0.006, 0.158], [0.016, 0.162], [0.0175, 0.17], [0.0175, 0.3], [0.016, 0.306], [0.006, 0.308]], 0.0477, 'K')] },
  deagle: { name: 'DESERT EAGLE', cat: 'pistols', dmg: 62, cd: 0.42, spread: 0.01, impulse: 9, pen: 1, sever: 0.35, range: 70, sound: 'magnum', shake: 0.3, len: 0.22, bash: 18,
    model: M.pistol({ len: 0.27, h: 0.05, slide: 'S', frame: 'M', grip: 'K', thick: 0.034, rib: true, hammer: true, dust: 0.82, gripH: 0.082 }) },
  automag: { name: 'AUTOMAG', cat: 'pistols', dmg: 40, cd: 0.1, auto: true, spread: 0.028, impulse: 7, pen: 1, sever: 0.25, range: 70, sound: 'magnum', shake: 0.22, len: 0.27, bash: 16,
    model: M.pistol({ len: 0.32, h: 0.04, slide: 'S', frame: 'S', grip: 'K', rib: true, ribCol: 'L', thick: 0.03, dust: 0.5, gripH: 0.08 }) },
  glock: { name: 'GLOCK 17', cat: 'pistols', dmg: 30, cd: 0.15, spread: 0.013, impulse: 4.5, sever: 0.1, range: 60, sound: 'pistol', shake: 0.11, len: 0.17,
    model: M.pistol({ len: 0.185, h: 0.033, rail: true, frame: 'K', slide: 'K' }) },
  m1911: { name: 'M1911', cat: 'pistols', dmg: 42, cd: 0.22, spread: 0.012, impulse: 6.5, sever: 0.18, range: 60, sound: 'pistol', shake: 0.16, len: 0.2,
    model: M.pistol({ len: 0.21, h: 0.032, slide: 'S', frame: 'S', grip: 'S', panel: 'H', hammer: true, thick: 0.027 }) },
  fiveseven: { name: 'FIVE-SEVEN', cat: 'pistols', dmg: 28, cd: 0.13, spread: 0.01, impulse: 4, pen: 1, sever: 0.1, range: 70, sound: 'pistol', shake: 0.09, len: 0.19,
    model: M.pistol({ len: 0.2, h: 0.033, slide: 'A', frame: 'K', rail: true, thick: 0.029 }) },
  revolver: { name: '.357 REVOLVER', cat: 'pistols', dmg: 70, cd: 0.5, spread: 0.008, impulse: 10, pen: 1, sever: 0.4, range: 70, sound: 'magnum', shake: 0.34, len: 0.24, bash: 16,
    model: M.revolver({ col: 'S' }) },
  // the old ones: war surplus, two world wars and Vietnam
  luger: { name: 'LUGER P08', cat: 'pistols', dmg: 32, cd: 0.17, spread: 0.012, impulse: 4.8, sever: 0.12, range: 60, sound: 'pistol', shake: 0.12, len: 0.2,
    model: M.luger() },
  p38: { name: 'WALTHER P38', cat: 'pistols', dmg: 32, cd: 0.17, spread: 0.012, impulse: 4.8, sever: 0.12, range: 60, sound: 'pistol', shake: 0.12, len: 0.2,
    model: M.pistol({ len: 0.2, h: 0.032, hammer: true, panel: 'B', thick: 0.027 }) },
  webley: { name: 'WEBLEY MK VI', cat: 'pistols', dmg: 60, cd: 0.45, spread: 0.012, impulse: 9, pen: 1, sever: 0.35, range: 60, sound: 'magnum', shake: 0.3, len: 0.26, bash: 16,
    model: M.revolver({ col: 'G', barrel: 0.17, grip: 'D' }) },
  c96: { name: 'MAUSER C96', cat: 'pistols', dmg: 36, cd: 0.16, spread: 0.014, impulse: 5.2, pen: 1, sever: 0.15, range: 65, sound: 'pistol', shake: 0.13, len: 0.27,
    model: M.c96() },

  // ---------------------------------------------------------------- sub-machine guns
  uzi: { name: 'UZI', cat: 'smgs', dmg: 13, cd: 0.065, auto: true, spread: 0.06, impulse: 2.6, range: 40, sound: 'smg', shake: 0.05, len: 0.2, burst: 6, bash: 15,
    model: M.uzi() },
  smg: { name: 'SMG', cat: 'smgs', dmg: 16, cd: 0.08, auto: true, spread: 0.045, impulse: 2.8, range: 45, sound: 'smg', shake: 0.05, twoHanded: true, len: 0.27, burst: 5, bash: 16,
    model: M.mp5() },
  ump: { name: 'UMP', cat: 'smgs', dmg: 20, cd: 0.1, auto: true, spread: 0.035, impulse: 3.2, range: 50, sound: 'smg', shake: 0.06, twoHanded: true, len: 0.29, burst: 5, bash: 17,
    model: M.ump() },
  cqb: { name: 'CQB', cat: 'smgs', dmg: 26, cd: 0.09, auto: true, spread: 0.03, impulse: 4, range: 55, sound: 'rifle', shake: 0.08, twoHanded: true, len: 0.38, burst: 4, bash: 18,
    model: M.ar({ hg: 0.15, barrel: 0.04, rail: true, hgW: 0.052, stockCol: 'G' }) },

  // ---------------------------------------------------------------- rifles
  m16: { sightY: 0.118, name: 'M16', cat: 'rifles', dmg: 32, cd: 0.32, roundBurst: 3, burstGap: 0.06, spread: 0.012, impulse: 5.5, pen: 1, sever: 0.2, range: 80, sound: 'rifle', shake: 0.12, twoHanded: true, len: 0.64, bash: 22,
    model: M.ar({ hg: 0.2, barrel: 0.24, handle: true, stock: 'fixed' }) },
  ak47: { name: 'AK-47', cat: 'rifles', dmg: 35, cd: 0.11, auto: true, spread: 0.028, impulse: 6, pen: 1, sever: 0.25, range: 75, sound: 'rifle', shake: 0.14, twoHanded: true, len: 0.62, burst: 4, bash: 24,
    model: M.ak({ wood: 'W', mag: 'R', rec: 'G' }) },
  aug: { name: 'STEYR AUG', cat: 'rifles', dmg: 30, cd: 0.09, auto: true, spread: 0.02, impulse: 5, pen: 1, sever: 0.2, range: 80, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.48, burst: 4, bash: 22,
    model: M.aug() },
  l85: { name: 'L85', cat: 'rifles', dmg: 32, cd: 0.1, auto: true, spread: 0.016, impulse: 5.2, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.52, burst: 4, bash: 22,
    model: M.l85() },

  thompson: { adsTilt: 0.06, adsFz: 0.43, name: 'THOMPSON', cat: 'smgs', dmg: 22, cd: 0.075, auto: true, spread: 0.045, impulse: 3.6, range: 45, sound: 'smg', shake: 0.07, twoHanded: true, len: 0.44, burst: 6, bash: 20, weight: 1.2,
    model: M.thompson() },
  mp40: { name: 'MP40', cat: 'smgs', dmg: 18, cd: 0.1, auto: true, spread: 0.04, impulse: 3, range: 45, sound: 'smg', shake: 0.06, twoHanded: true, sightY: 0.104, len: 0.34, burst: 6, bash: 17,
    model: M.mp40() },
  ppsh: { name: 'PPSH-41', cat: 'smgs', dmg: 17, cd: 0.055, auto: true, spread: 0.055, impulse: 2.8, range: 40, sound: 'smg', shake: 0.06, twoHanded: true, len: 0.38, burst: 8, bash: 20, weight: 1.2,
    model: M.ppsh() },
  m3grease: { name: 'M3 GREASE GUN', cat: 'smgs', dmg: 21, cd: 0.13, auto: true, spread: 0.035, impulse: 3.6, range: 40, sound: 'smg', shake: 0.07, twoHanded: true, sightY: 0.1, len: 0.3, burst: 5, bash: 16,
    model: M.greaseGun() },
  sten: { name: 'STEN', cat: 'smgs', dmg: 17, cd: 0.11, auto: true, spread: 0.05, impulse: 2.9, range: 40, sound: 'smg', shake: 0.06, twoHanded: true, sightY: 0.1, len: 0.3, burst: 5, bash: 15,
    model: M.sten() },
  stg44: { name: 'STG 44', cat: 'rifles', dmg: 33, cd: 0.11, auto: true, spread: 0.028, impulse: 5.6, pen: 1, sever: 0.22, range: 70, sound: 'rifle', shake: 0.14, twoHanded: true, len: 0.58, burst: 4, bash: 24, weight: 1.2,
    model: M.stg44() },

  // ---------------------------------------------------------------- bolt actions: one big round, then work the bolt
  mosin: { name: 'MOSIN-NAGANT', cat: 'bolt', bolt: true, dmg: 115, cd: 1.15, spread: 0.004, impulse: 12, pen: 2, sever: 0.6, range: 130, sound: 'magnum', shake: 0.34, twoHanded: true, len: 0.94, bash: 28, weight: 1.3, ai: [8, 16],
    model: M.rifle({ bolt: true,  wood: 'W', barrel: 0.5, fore: 0.48 }) },
  kar98k: { name: 'KAR98K', cat: 'bolt', bolt: true, dmg: 110, cd: 1.05, spread: 0.004, impulse: 11.5, pen: 2, sever: 0.6, range: 125, sound: 'magnum', shake: 0.33, twoHanded: true, len: 0.84, bash: 27, weight: 1.25, ai: [8, 16],
    model: M.rifle({ bolt: true,  wood: 'E', barrel: 0.42, fore: 0.46 }) },
  smle: { name: 'LEE-ENFIELD', cat: 'bolt', bolt: true, dmg: 100, cd: 0.8, spread: 0.005, impulse: 11, pen: 2, sever: 0.55, range: 120, sound: 'magnum', shake: 0.31, twoHanded: true, len: 0.78, bash: 27, weight: 1.25, ai: [8, 15],
    model: M.rifle({ bolt: true,  wood: 'W', barrel: 0.32, fore: 0.5, mag: 0.07 }) },
  m1903: { name: 'SPRINGFIELD M1903', cat: 'bolt', bolt: true, dmg: 112, cd: 1.1, spread: 0.004, impulse: 11.5, pen: 2, sever: 0.6, range: 125, sound: 'magnum', shake: 0.33, twoHanded: true, len: 0.84, bash: 27, weight: 1.25, ai: [8, 16],
    model: M.rifle({ bolt: true,  wood: 'H', barrel: 0.42, fore: 0.46 }) },
  arisaka: { name: 'ARISAKA TYPE 99', cat: 'bolt', bolt: true, dmg: 108, cd: 1.1, spread: 0.004, impulse: 11.5, pen: 2, sever: 0.6, range: 125, sound: 'magnum', shake: 0.33, twoHanded: true, len: 0.86, bash: 27, weight: 1.25, ai: [8, 16],
    model: M.rifle({ bolt: true,  wood: 'T', barrel: 0.44, fore: 0.46 }) },
  obrez: { name: 'OBREZ', cat: 'bolt', bolt: true, dmg: 105, cd: 1.2, spread: 0.03, impulse: 12, pen: 1, sever: 0.55, range: 50, sound: 'magnum', shake: 0.45, len: 0.34, bash: 18,
    model: M.obrez() },

  // ---------------------------------------------------------------- semi-automatic rifles: one round a click, hard-hitting
  sks: { name: 'SKS', cat: 'semi', dmg: 52, cd: 0.22, spread: 0.01, impulse: 7, pen: 1, sever: 0.3, range: 85, sound: 'rifle', shake: 0.16, twoHanded: true, len: 0.74, bash: 24,
    model: M.rifle({ wood: 'H', barrel: 0.36, fore: 0.42, mag: 0.05, bayonet: true }) },
  m14: { name: 'M14', cat: 'semi', dmg: 64, cd: 0.24, spread: 0.008, impulse: 8.5, pen: 2, sever: 0.4, range: 95, sound: 'rifle', shake: 0.2, twoHanded: true, len: 0.82, bash: 26,
    model: M.rifle({ wood: 'W', barrel: 0.42, fore: 0.44, mag: 0.1, brake: true }) },
  mini14: { name: 'MINI-14', cat: 'semi', dmg: 40, cd: 0.17, spread: 0.01, impulse: 5.5, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.12, twoHanded: true, len: 0.66, bash: 22,
    model: M.rifle({ wood: 'W', rec: 'S', barrel: 0.3, fore: 0.4, mag: 0.08 }) },
  svd: { name: 'SVD DRAGUNOV', cat: 'semi', dmg: 90, cd: 0.4, spread: 0.004, impulse: 11, pen: 2, sever: 0.55, range: 120, sound: 'magnum', shake: 0.3, twoHanded: true, len: 0.98, bash: 26, weight: 1.3, ai: [9, 16],
    model: M.rifle({ wood: 'H', barrel: 0.56, fore: 0.46, mag: 0.1, magCol: 'G', scope: true, thumb: true, brake: true }) },
  garand: { name: 'M1 GARAND', cat: 'semi', dmg: 66, cd: 0.26, spread: 0.008, impulse: 8.5, pen: 2, sever: 0.4, range: 95, sound: 'rifle', shake: 0.2, twoHanded: true, len: 0.84, bash: 26, weight: 1.2,
    model: M.rifle({ wood: 'E', barrel: 0.44, fore: 0.44 }) },

  m1carbine: { name: 'M1 CARBINE', cat: 'semi', dmg: 34, cd: 0.14, spread: 0.012, impulse: 4.8, sever: 0.15, range: 70, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.54, bash: 20,
    model: M.rifle({ wood: 'W', barrel: 0.22, fore: 0.36, mag: 0.07 }) },
  svt40: { name: 'SVT-40', cat: 'semi', dmg: 60, cd: 0.25, spread: 0.009, impulse: 8, pen: 2, sever: 0.4, range: 95, sound: 'rifle', shake: 0.2, twoHanded: true, len: 0.76, bash: 25,
    model: M.rifle({ wood: 'H', barrel: 0.4, fore: 0.4, mag: 0.09, brake: true }) },
  g43: { name: 'GEWEHR 43', cat: 'semi', dmg: 62, cd: 0.26, spread: 0.009, impulse: 8.2, pen: 2, sever: 0.4, range: 95, sound: 'rifle', shake: 0.2, twoHanded: true, len: 0.68, bash: 25,
    model: M.rifle({ wood: 'E', barrel: 0.34, fore: 0.38, mag: 0.08 }) },

  // ---------------------------------------------------------------- the AR family
  ar15: { name: 'AR-15', cat: 'ars', dmg: 34, cd: 0.13, spread: 0.01, impulse: 5.5, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.68, bash: 22,
    model: M.ar({ hg: 0.22, barrel: 0.24, dot: true }) },
  m4: { name: 'M4A1', cat: 'ars', dmg: 30, cd: 0.075, auto: true, spread: 0.02, impulse: 5, pen: 1, sever: 0.2, range: 80, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.56, burst: 5, bash: 22,
    model: M.ar({ hg: 0.18, barrel: 0.18, dot: true }) },
  hk416: { name: 'HK416', cat: 'ars', dmg: 31, cd: 0.08, auto: true, spread: 0.016, impulse: 5.2, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.58, burst: 5, bash: 22,
    model: M.ar({ hg: 0.24, barrel: 0.14, hgW: 0.054, rail: true, dot: true }) },
  mk18: { name: 'MK18', cat: 'ars', dmg: 28, cd: 0.07, auto: true, spread: 0.026, impulse: 4.6, pen: 1, sever: 0.18, range: 65, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.44, burst: 6, bash: 20,
    model: M.ar({ hg: 0.17, barrel: 0.07, hgW: 0.054, rail: true, dot: true }) },
  scarl: { name: 'SCAR-L', cat: 'ars', dmg: 32, cd: 0.085, auto: true, spread: 0.017, impulse: 5.3, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.58, burst: 5, bash: 22,
    model: M.ar({ col: 'A', hg: 0.22, barrel: 0.16, hgW: 0.056, magCol: 'K', rail: true, dot: true }) },

  // ---------------------------------------------------------------- the second shipment
  cz75: { name: 'CZ 75', cat: 'pistols', dmg: 32, cd: 0.16, spread: 0.011, impulse: 4.8, sever: 0.12, range: 62, sound: 'pistol', shake: 0.11, len: 0.19,
    model: M.pistol({ len: 0.2, h: 0.033, slide: 'S', frame: 'K', grip: 'H', hammer: true }) },
  m9: { name: 'BERETTA M9', cat: 'pistols', dmg: 31, cd: 0.16, spread: 0.012, impulse: 4.7, sever: 0.12, range: 60, sound: 'pistol', shake: 0.11, len: 0.21,
    model: M.pistol({ len: 0.215, h: 0.033, slide: 'K', frame: 'K', grip: 'K', hammer: true, thick: 0.03 }) },
  makarov: { name: 'MAKAROV PM', cat: 'pistols', dmg: 25, cd: 0.15, spread: 0.016, impulse: 4, sever: 0.08, range: 45, sound: 'pistol', shake: 0.1, len: 0.16,
    model: M.pistol({ len: 0.165, h: 0.031, slide: 'G', frame: 'G', grip: 'N', hammer: true }) },
  python: { name: 'COLT PYTHON', cat: 'pistols', dmg: 76, cd: 0.5, spread: 0.007, impulse: 10.5, pen: 1, sever: 0.42, range: 75, sound: 'magnum', shake: 0.34, len: 0.28, bash: 16,
    model: M.revolver({ col: 'G', barrel: 0.2 }) },
  mp5sd: { name: 'MP5 (TAN)', cat: 'smgs', dmg: 17, cd: 0.08, auto: true, spread: 0.04, impulse: 2.8, range: 48, sound: 'smg', shake: 0.05, twoHanded: true, len: 0.27, burst: 5, bash: 16,
    model: tint(M.mp5(), { K: 'A' }) },
  ump9: { name: 'UMP-9', cat: 'smgs', dmg: 17, cd: 0.075, auto: true, spread: 0.035, impulse: 2.8, range: 48, sound: 'smg', shake: 0.05, twoHanded: true, len: 0.29, burst: 6, bash: 17,
    model: tint(M.ump(), { K: 'Q' }) },
  microuzi: { name: 'MICRO UZI', cat: 'smgs', dmg: 12, cd: 0.05, auto: true, spread: 0.07, impulse: 2.4, range: 35, sound: 'smg', shake: 0.05, len: 0.18, burst: 7, bash: 14,
    model: tint(M.uzi(), { G: 'K', M: 'G' }) },
  tommy: { name: 'CHICAGO TYPEWRITER', cat: 'smgs', dmg: 22, cd: 0.075, auto: true, spread: 0.045, impulse: 3.6, range: 45, sound: 'smg', shake: 0.07, twoHanded: true, len: 0.42, burst: 7, bash: 20,
    model: tint(M.thompson(), { W: 'H' }) },
  acr: { name: 'ACR', cat: 'ars', dmg: 31, cd: 0.085, auto: true, spread: 0.018, impulse: 5.2, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.6, burst: 5, bash: 22,
    model: M.ar({ col: 'A', hg: 0.24, barrel: 0.18, hgW: 0.06, magCol: 'K', rail: true, dot: true }) },
  commando: { name: 'COLT COMMANDO', cat: 'ars', dmg: 27, cd: 0.075, auto: true, spread: 0.03, impulse: 4.5, pen: 1, sever: 0.18, range: 60, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.42, burst: 6, bash: 20,
    model: M.ar({ hg: 0.15, barrel: 0.1, handle: true }) },
  mk12: { name: 'MK12 SPR', cat: 'ars', dmg: 48, cd: 0.18, spread: 0.006, impulse: 6.5, pen: 2, sever: 0.3, range: 110, sound: 'rifle', shake: 0.13, twoHanded: true, len: 0.82, bash: 22,
    model: M.ar({ hg: 0.28, barrel: 0.36, hgW: 0.054, rail: true, dot: true, col: 'G' }) },
  sig516: { name: 'SIG 516', cat: 'ars', dmg: 32, cd: 0.09, auto: true, spread: 0.02, impulse: 5.3, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.62, burst: 5, bash: 22,
    model: M.ar({ col: 'Q', hg: 0.22, barrel: 0.2, hgW: 0.058, magCol: 'K', rail: true, dot: true }) },
  ak105: { name: 'AK-105', cat: 'aks', dmg: 31, cd: 0.09, auto: true, spread: 0.025, impulse: 5.2, pen: 1, sever: 0.2, range: 70, sound: 'rifle', shake: 0.12, twoHanded: true, len: 0.55, burst: 5, bash: 22,
    model: M.ak({ rec: 'K', wood: 'K', gas: 'K', grip: 'K', mag: 'N', brake: true, barrel: 0.2, stock: 'fold' }) },
  amd65: { name: 'AMD-65', cat: 'aks', dmg: 34, cd: 0.1, auto: true, spread: 0.036, impulse: 5.8, pen: 1, sever: 0.24, range: 55, sound: 'rifle', shake: 0.14, twoHanded: true, len: 0.45, burst: 4, bash: 20,
    model: M.ak({ wood: 'K', grip: 'H', short: true, barrel: 0.1, brake: true, mag: 'G', stock: 'fold' }) },
  ak15: { name: 'AK-15', cat: 'aks', dmg: 36, cd: 0.095, auto: true, spread: 0.019, impulse: 6, pen: 1, sever: 0.25, range: 85, sound: 'rifle', shake: 0.14, twoHanded: true, len: 0.67, burst: 4, bash: 24,
    model: M.ak({ rec: 'K', wood: 'A', gas: 'K', grip: 'A', mag: 'A', brake: true, rail: true, dot: true, barrel: 0.32, stock: 'tube' }) },
  vepr: { name: 'VEPR', cat: 'aks', dmg: 44, cd: 0.16, spread: 0.012, impulse: 6.8, pen: 1, sever: 0.3, range: 95, sound: 'rifle', shake: 0.15, twoHanded: true, len: 0.72, bash: 24,
    model: M.ak({ rec: 'K', wood: 'W', gas: 'K', grip: 'K', mag: 'K', barrel: 0.38, stock: 'tube' }) },
  fal: { name: 'FN FAL', cat: 'semi', dmg: 62, cd: 0.2, spread: 0.009, impulse: 8.4, pen: 2, sever: 0.4, range: 95, sound: 'rifle', shake: 0.19, twoHanded: true, len: 0.8, bash: 26,
    model: M.rifle({ wood: 'K', rec: 'G', barrel: 0.38, fore: 0.42, mag: 0.1, magCol: 'K', brake: true }) },
  g3: { name: 'HK G3', cat: 'rifles', dmg: 50, cd: 0.11, auto: true, spread: 0.022, impulse: 7.5, pen: 2, sever: 0.35, range: 90, sound: 'rifle', shake: 0.18, twoHanded: true, len: 0.78, burst: 3, bash: 26,
    model: M.rifle({ wood: 'K', rec: 'K', barrel: 0.36, fore: 0.42, mag: 0.1, magCol: 'K', brake: true }) },
  m24: { name: 'M24 SWS', cat: 'bolt', bolt: true, dmg: 125, cd: 1.1, spread: 0.003, impulse: 12.5, pen: 2, sever: 0.65, range: 150, sound: 'magnum', shake: 0.34, twoHanded: true, len: 0.98, bash: 26, weight: 1.3, ai: [9, 18],
    model: M.rifle({ bolt: true, wood: 'K', rec: 'K', barrel: 0.55, fore: 0.48, scope: true }) },
  r700: { name: 'REMINGTON 700', cat: 'bolt', bolt: true, dmg: 110, cd: 1.05, spread: 0.004, impulse: 11.5, pen: 2, sever: 0.6, range: 135, sound: 'magnum', shake: 0.32, twoHanded: true, len: 0.92, bash: 26, weight: 1.2, ai: [8, 16],
    model: M.rifle({ bolt: true, wood: 'W', barrel: 0.48, fore: 0.46, scope: true }) },
  m870: { adsTilt: 0.045, adsFz: 0.71, name: 'REMINGTON 870', cat: 'shotguns', dmg: 15, pellets: 9, cd: 0.7, spread: 0.07, impulse: 3.3, sever: 0.55, range: 32, sound: 'shotgun', shake: 0.35, twoHanded: true, len: 0.7, bash: 24, ai: [3, 6],
    model: M.pump({ len: 0.7, wood: 'K' }) },
  mossberg: { adsTilt: 0.045, adsFz: 0.7, name: 'MOSSBERG 500', cat: 'shotguns', dmg: 14, pellets: 9, cd: 0.7, spread: 0.075, impulse: 3.2, sever: 0.55, range: 30, sound: 'shotgun', shake: 0.35, twoHanded: true, len: 0.68, bash: 24, ai: [3, 6],
    model: M.pump({ len: 0.68, wood: 'A', rec: 'G' }) },
  spas12: { adsTilt: 0.045, adsFz: 0.65, name: 'SPAS-12', cat: 'shotguns', dmg: 13, pellets: 9, cd: 0.32, spread: 0.08, impulse: 3.1, sever: 0.5, range: 28, sound: 'shotgun', shake: 0.33, twoHanded: true, len: 0.64, burst: 2, bash: 24, ai: [3, 6],
    model: M.pump({ len: 0.64, wood: 'K', rec: 'K' }) },
  vepr12: { adsTilt: 0.05, adsFz: 0.49, name: 'VEPR-12', cat: 'shotguns', dmg: 12, pellets: 8, cd: 0.2, spread: 0.08, impulse: 3, sever: 0.45, range: 28, sound: 'shotgun', shake: 0.3, twoHanded: true, len: 0.62, burst: 3, bash: 22, ai: [3, 6],
    model: M.ak({ rec: 'K', wood: 'K', gas: 'K', grip: 'K', mag: 'K', barrel: 0.24, stock: 'fold', box: true, bore: 0.012 }) },

  // ---------------------------------------------------------------- the Kalashnikov family
  akm: { name: 'AKM', cat: 'aks', dmg: 36, cd: 0.105, auto: true, spread: 0.026, impulse: 6.2, pen: 1, sever: 0.25, range: 75, sound: 'rifle', shake: 0.15, twoHanded: true, len: 0.64, burst: 4, bash: 24,
    model: M.ak({ wood: 'H', brake: true, mag: 'N' }) },
  ak74: { name: 'AK-74', cat: 'aks', dmg: 30, cd: 0.095, auto: true, spread: 0.02, impulse: 5, pen: 1, sever: 0.2, range: 80, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.67, burst: 5, bash: 24,
    model: M.ak({ wood: 'H', brake: true, mag: 'N', barrel: 0.32 }) },
  aks74u: { name: 'AKS-74U', cat: 'aks', dmg: 27, cd: 0.08, auto: true, spread: 0.034, impulse: 4.4, sever: 0.18, range: 50, sound: 'rifle', shake: 0.12, twoHanded: true, len: 0.42, burst: 5, bash: 20,
    model: M.ak({ wood: 'H', short: true, barrel: 0.07, brake: true, mag: 'N', stock: 'fold' }) },
  ak12: { name: 'AK-12', cat: 'aks', dmg: 31, cd: 0.09, auto: true, spread: 0.018, impulse: 5.2, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.11, twoHanded: true, len: 0.67, burst: 5, bash: 24,
    model: M.ak({ rec: 'K', wood: 'K', gas: 'K', grip: 'K', mag: 'K', brake: true, rail: true, dot: true, barrel: 0.32, stock: 'tube' }) },
  ak103: { name: 'AK-103', cat: 'aks', dmg: 37, cd: 0.1, auto: true, spread: 0.024, impulse: 6.3, pen: 1, sever: 0.25, range: 80, sound: 'rifle', shake: 0.15, twoHanded: true, len: 0.67, burst: 4, bash: 24,
    model: M.ak({ rec: 'K', wood: 'K', gas: 'K', grip: 'K', mag: 'K', brake: true, barrel: 0.32, stock: 'fold' }) },
  type56: { name: 'TYPE 56', cat: 'aks', dmg: 35, cd: 0.115, auto: true, spread: 0.03, impulse: 6, pen: 1, sever: 0.25, range: 72, sound: 'rifle', shake: 0.15, twoHanded: true, len: 0.62, burst: 4, bash: 24,
    model: [...M.ak({ wood: 'W', mag: 'G' }), ['c', 0.0035, 0.2, 0, 0.031, 0.51, 'S', 0.002]] },
  m70: { name: 'ZASTAVA M70', cat: 'aks', dmg: 36, cd: 0.11, auto: true, spread: 0.027, impulse: 6.1, pen: 1, sever: 0.25, range: 75, sound: 'rifle', shake: 0.15, twoHanded: true, len: 0.62, burst: 4, bash: 24,
    model: M.ak({ wood: 'E', mag: 'G', stockCol: 'E' }) },
  rpk: { name: 'RPK', cat: 'aks', dmg: 36, cd: 0.1, auto: true, spread: 0.022, impulse: 6.2, pen: 1, sever: 0.25, range: 85, sound: 'heavy', shake: 0.15, twoHanded: true, len: 0.82, burst: 8, bash: 26, weight: 1.4, ai: [5, 11],
    model: M.ak({ wood: 'H', barrel: 0.48, mag: 'N', magH: 0.24, bipod: true }) },

  // ---------------------------------------------------------------- shotguns
  shotgun: { adsTilt: 0.045, adsFz: 0.71, name: 'SHOTGUN', cat: 'shotguns', dmg: 14, pellets: 9, cd: 0.75, spread: 0.075, impulse: 3.2, sever: 0.55, range: 30, sound: 'shotgun', shake: 0.35, twoHanded: true, len: 0.72, bash: 24, bashImpulse: 13, ai: [3, 6],
    model: M.pump() },
  saiga: { adsTilt: 0.05, adsFz: 0.49, name: 'SAIGA-12', cat: 'shotguns', dmg: 12, pellets: 8, cd: 0.22, spread: 0.08, impulse: 3, sever: 0.45, range: 28, sound: 'shotgun', shake: 0.3, twoHanded: true, len: 0.6, burst: 3, bash: 22, ai: [3, 6],
    model: M.ak({ rec: 'K', wood: 'K', gas: 'K', grip: 'K', mag: 'K', barrel: 0.2, stock: 'tube', box: true, bore: 0.012 }) },

  ithaca: { adsTilt: 0.045, adsFz: 0.61, name: 'ITHACA 37', cat: 'shotguns', dmg: 14, pellets: 9, cd: 0.65, spread: 0.08, impulse: 3.2, sever: 0.55, range: 28, sound: 'shotgun', shake: 0.35, twoHanded: true, len: 0.62, bash: 23, ai: [3, 6],
    model: M.pump({ len: 0.62, wood: 'H' }) },
  trench97: { adsTilt: 0.045, adsFz: 0.71, name: 'TRENCH GUN', cat: 'shotguns', dmg: 15, pellets: 9, cd: 0.7, spread: 0.075, impulse: 3.4, sever: 0.6, range: 30, sound: 'shotgun', shake: 0.37, twoHanded: true, len: 0.72, bash: 26, ai: [3, 6],
    model: M.pump({ rec: 'G', heat: true }) },

  // ---------------------------------------------------------------- heavy
  bar: { name: 'BAR', cat: 'heavy', dmg: 44, cd: 0.13, auto: true, spread: 0.03, impulse: 7.5, pen: 1, sever: 0.35, range: 85, sound: 'heavy', shake: 0.18, twoHanded: true, len: 0.66, burst: 5, bash: 27, weight: 1.6, ai: [5, 11],
    model: M.bar() },
  lewis: { sightY: 0.14, name: 'LEWIS GUN', cat: 'heavy', dmg: 38, cd: 0.11, auto: true, spread: 0.035, impulse: 7, pen: 1, sever: 0.3, range: 80, sound: 'heavy', shake: 0.16, twoHanded: true, len: 0.82, burst: 7, bash: 28, weight: 1.8, ai: [5, 10],
    model: M.lewis() },
  mg42: { name: 'MG 42', cat: 'heavy', dmg: 34, cd: 0.05, auto: true, spread: 0.045, impulse: 6.5, pen: 1, sever: 0.3, range: 80, sound: 'heavy', shake: 0.14, twoHanded: true, len: 0.76, burst: 12, bash: 28, weight: 1.7, ai: [5, 10],
    model: M.beltGun({ jacket: true, len: 0.74 }) },
  m60: { name: 'M60', cat: 'heavy', dmg: 38, cd: 0.095, auto: true, spread: 0.04, impulse: 7, pen: 1, sever: 0.35, range: 80, sound: 'heavy', shake: 0.16, twoHanded: true, len: 0.86, burst: 8, bash: 28, bashImpulse: 15, weight: 1.6, ai: [5, 10],
    model: M.beltGun({ len: 0.82, stock: 'G' }) },
  m249: { name: 'M249', cat: 'heavy', dmg: 33, cd: 0.075, auto: true, spread: 0.038, impulse: 6, pen: 1, sever: 0.28, range: 85, sound: 'heavy', shake: 0.13, twoHanded: true, len: 0.68, burst: 10, bash: 26, weight: 1.45, ai: [5, 11],
    model: M.m249() },
  minigun: { name: 'MINIGUN', cat: 'heavy', dmg: 24, cd: 0.04, auto: true, spinup: 0.65, spread: 0.05, impulse: 4.5, sever: 0.3, range: 70, sound: 'minigun', shake: 0.08, twoHanded: true, len: 0.78, burst: 20, bash: 30, bashImpulse: 16, weight: 2.0, ai: [5, 10],
    model: M.minigun() },
  railgun: { name: 'RAILGUN', cat: 'special', kind: 'beam', dmg: 150, cd: 1.5, spread: 0, impulse: 16, pen: 99, sever: 0.95, range: 120, sound: 'rail', shake: 0.45, twoHanded: true, len: 0.92, bash: 26, weight: 1.4, ai: [8, 14],
    model: M.railgun() },
  flamegun: { name: 'FLAMEGUN', cat: 'heavy', kind: 'flame', dmg: 2, cd: 0.03, auto: true, spread: 0.12, impulse: 0.5, range: 12, sound: 'flame', shake: 0.02, twoHanded: true, len: 0.62, burst: 30, bash: 20, weight: 1.3, ai: [3, 7], maxFire: 9,
    model: M.flamegun() },

  // ---------------------------------------------------------------- explosives
  rpg: { name: 'RPG', cat: 'explosives', kind: 'rocket', dmg: 0, cd: 1.8, spread: 0.01, impulse: 0, range: 60, sound: 'rocket', shake: 0.3, twoHanded: true, len: 0.72, bash: 24, weight: 1.4, ai: [7, 12], minFire: 3.2,
    model: M.rpg() },
  gl: { name: 'GRENADE LAUNCHER', cat: 'explosives', kind: 'grenade', dmg: 0, cd: 0.7, spread: 0.02, impulse: 0, range: 24, sound: 'gl', shake: 0.2, twoHanded: true, len: 0.46, bash: 20, weight: 1.2, ai: [3, 5.5], minFire: 2,
    model: M.gl() },
  m79: { name: 'M79 THUMPER', cat: 'explosives', kind: 'grenade', dmg: 0, cd: 1.4, spread: 0.02, impulse: 0, range: 24, sound: 'gl', shake: 0.22, twoHanded: true, len: 0.42, bash: 20, weight: 1.1, ai: [3, 6], minFire: 2,
    model: M.m79() },
  bomb: { name: 'SUICIDE BOMB', cat: 'explosives', kind: 'bomb', dmg: 0, cd: 2, impulse: 0, sound: 'beep', len: 0.12, noAI: true,
    model: M.bomb() },

  // ---------------------------------------------------------------- melee
  bat: { name: 'BASEBALL BAT', cat: 'melee', melee: true, blunt: true, dmg: 26, cd: 0.9, impulse: 13, sever: 0, len: 0.86, weight: 1.15,
    model: M.bat() },
  knife: { name: 'KNIFE', cat: 'melee', melee: true, dmg: 24, cd: 0.55, impulse: 3, sever: 0.18, len: 0.3, weight: 0.5,
    model: M.knife() },
  baton: { name: 'BATON', cat: 'melee', melee: true, blunt: true, dmg: 18, cd: 0.6, impulse: 9, sever: 0, len: 0.62, weight: 0.8,
    model: M.baton() },
  axe: { name: 'AXE', cat: 'melee', melee: true, dmg: 42, cd: 1.2, impulse: 9, sever: 0.7, len: 0.8, weight: 1.6,
    model: M.axe() },
  // the urinal breaks twice on hard contact, then stays as a jagged chunk of porcelain
  urinal: { name: 'URINAL', cat: 'melee', melee: true, blunt: true, dmg: 36, cd: 1.5, impulse: 24, sever: 0, len: 0.56, weight: 2.4, shatter: 'urinal2',
    model: [['b', 0.24, 0.3, 0.46, 0, 0, 0.27, 'P'], ['b', 0.2, 0.12, 0.2, 0, 0.18, 0.12, 'P'], ['b', 0.18, 0.2, 0.06, 0, -0.06, 0.5, 'P'],
      ['b', 0.17, 0.2, 0.3, 0, -0.03, 0.3, 'K'], ['c', 0.016, 0.16, 0, 0.27, 0.12, 'S'], ['s', 0.022, 0, 0.24, 0.12, 'S']] },
  urinal2: { name: 'CRACKED URINAL', cat: 'melee', melee: true, blunt: true, dmg: 30, cd: 1.2, impulse: 17, sever: 0, len: 0.46, weight: 1.7, shatter: 'urinal3',
    model: [['b', 0.22, 0.26, 0.3, 0, 0, 0.2, 'P'], ['b', 0.2, 0.16, 0.14, 0, 0.05, 0.38, 'P', 0.5], ['b', 0.12, 0.12, 0.08, 0.04, -0.1, 0.38, 'P', -0.6],
      ['b', 0.16, 0.18, 0.2, 0, -0.03, 0.22, 'K'], ['c', 0.016, 0.1, 0, 0.15, 0.08, 'S']] },
  urinal3: { name: 'PORCELAIN CHUNK', cat: 'melee', melee: true, blunt: true, dmg: 24, cd: 0.9, impulse: 11, sever: 0, len: 0.34, weight: 1.1,
    model: [['b', 0.16, 0.16, 0.18, 0, 0, 0.12, 'P', 0.3], ['b', 0.12, 0.1, 0.14, 0.02, 0.06, 0.25, 'P', -0.5], ['b', 0.08, 0.12, 0.06, -0.02, -0.06, 0.28, 'P', 0.9]] },
  fists: { name: 'FISTS', cat: 'melee', melee: true, blunt: true, invisible: true, dmg: 11, cd: 0.5, impulse: 7, sever: 0, len: 0.1 },

  // ---------------------------------------------------------------- special
  jetpack: { name: 'JETPACK', cat: 'special', kind: 'jetpack', wearable: true, noAI: true, len: 0.2 },
};

// ---- ammunition: rounds a load holds, how long a reload takes, and whether it's a whole magazine
// swapped at once ('mag') or rounds pushed in one at a time ('single': tube shotguns, bolt actions,
// single-shot launchers), which a pull of the trigger interrupts
const MAGS = {
  cz75: 16, m9: 15, makarov: 8, python: 6, mp5sd: 30, ump9: 30, microuzi: 20, tommy: 50, acr: 30, commando: 30, mk12: 20, sig516: 30,
  ak105: 30, amd65: 30, ak15: 30, vepr: 10, fal: 20, g3: 20, m24: 5, r700: 5, m870: 6, mossberg: 6, spas12: 8, vepr12: 8,
  pistol: 15, glock: 17, m1911: 7, fiveseven: 20, silenced: 12, deagle: 7, revolver: 6, automag: 10, luger: 8, p38: 8, webley: 6, c96: 10,
  uzi: 32, smg: 30, ump: 25, cqb: 30, thompson: 50, mp40: 32, ppsh: 71, m3grease: 30, sten: 32,
  m16: 30, aug: 30, l85: 30, stg44: 30, ar15: 30, m4: 30, hk416: 30, mk18: 30, scarl: 30,
  ak47: 30, akm: 30, ak74: 30, aks74u: 30, ak12: 30, ak103: 30, type56: 30, m70: 30, rpk: 45,
  sks: 10, m14: 20, mini14: 20, svd: 10, garand: 8, m1carbine: 15, svt40: 10, g43: 10,
  mosin: 5, kar98k: 5, smle: 10, m1903: 5, arisaka: 5, obrez: 5,
  shotgun: 6, saiga: 8, ithaca: 5, trench97: 5,
  m60: 100, m249: 200, minigun: 300, flamegun: 500, bar: 20, lewis: 47, mg42: 50,
  rpg: 1, gl: 6, m79: 1, railgun: 4,
};
const SINGLE = new Set(['m24', 'r700', 'm870', 'mossberg', 'spas12', 'shotgun', 'ithaca', 'trench97', 'mosin', 'kar98k', 'm1903', 'arisaka', 'obrez', 'm79', 'sks']);
const RELOAD_T = { pistols: 1.5, smgs: 2.0, rifles: 2.3, ars: 2.3, aks: 2.4, semi: 2.4, shotguns: 2.4, heavy: 4.6, explosives: 2.8, special: 2.6, bolt: 2.4 };

// fill in defaults so every def has the full set of fields the game reads
for (const [k, w] of Object.entries(WEAPONS)) {
  if (MAGS[k] && !w.melee) {
    w.magSize = MAGS[k];
    w.reloadKind = SINGLE.has(k) ? 'single' : 'mag';
    w.revolver = k === 'revolver' || k === 'webley' || k === 'python';   // (speedloaders: no magazine to drop)
    w.reloadT = k === 'minigun' || k === 'm60' || k === 'mg42' || k === 'm249' ? 5.2 : k === 'revolver' || k === 'webley' || k === 'python' ? 2.2 : k === 'ppsh' || k === 'thompson' || k === 'tommy' ? 2.8 : RELOAD_T[w.cat] || 2.2;
    w.singleT = w.cat === 'bolt' || k === 'sks' ? 0.42 : k === 'm79' ? 1.4 : 0.5;   // a round in (single loaders)
  }
  if (k === 'flamegun') w.noReload = true;   // (one fuel tank: it burns until it's dry, nothing to reload; fuel you find tops it up)
  w.key = k;
  w.kind ??= w.melee ? 'melee' : 'bullet';
  w.pellets ??= 1; w.pen ??= 0; w.sever ??= 0; w.spread ??= 0.02; w.range ??= 60; w.shake ??= 0.1; w.auto ??= false;
  w.weight ??= 1;
  w.mesh = [0.05, 0.08, w.len]; // [2] = reach: muzzle / tip distance from the hand
  w.color ??= 0x222326;
}

export const CATEGORIES = [
  { id: 'pistols', label: 'PISTOLS', keys: ['m9', 'glock', 'm1911', 'fiveseven', 'cz75', 'deagle', 'revolver', 'automag', 'luger', 'p38', 'webley', 'c96', 'makarov', 'python'] },
  { id: 'smgs', label: 'SMGS', keys: ['uzi', 'mp5sd', 'ump', 'thompson', 'mp40', 'ppsh', 'm3grease', 'sten', 'ump9', 'microuzi', 'tommy'] },
  { id: 'rifles', label: 'RIFLES', keys: ['m16', 'aug', 'l85', 'stg44', 'g3'] },
  { id: 'semi', label: 'SEMI-AUTO RIFLES', keys: ['sks', 'm14', 'mini14', 'svd', 'garand', 'm1carbine', 'svt40', 'g43', 'fal'] },
  { id: 'bolt', label: 'BOLT ACTIONS', keys: ['mosin', 'kar98k', 'smle', 'm1903', 'arisaka', 'obrez', 'm24', 'r700'] },
  { id: 'ars', label: 'ARS', keys: ['ar15', 'm4', 'hk416', 'mk18', 'scarl', 'acr', 'commando', 'mk12', 'sig516'] },
  { id: 'aks', label: 'KALASHNIKOVS', keys: ['ak47', 'akm', 'ak74', 'aks74u', 'ak12', 'ak103', 'type56', 'm70', 'rpk', 'ak105', 'amd65', 'ak15', 'vepr'] },
  { id: 'shotguns', label: 'SHOTGUNS', keys: ['m870', 'saiga', 'ithaca', 'trench97', 'mossberg', 'spas12', 'vepr12'] },
  { id: 'heavy', label: 'HEAVY', keys: ['m249', 'm60', 'minigun', 'flamegun', 'bar', 'lewis', 'mg42'] },
  { id: 'explosives', label: 'EXPLOSIVES', keys: ['rpg', 'm79'] },
  { id: 'melee', label: 'MELEE', keys: ['fists'] },
];
// melee weapons are out for now (to be redone): none in the menus, nobody carries one, none lying about
export const MELEE_OFF = true;
// the old generic and fantasy guns are retired: still defined (old saves, broken urinals), never handed out;
// one in an old save turns into the real gun nearest it
export const RETIRED = {'pistol': 'm9', 'silenced': 'cz75', 'smg': 'mp5sd', 'cqb': 'mk18', 'shotgun': 'm870', 'gl': 'm79', 'railgun': 'm24'};
const noMelee = (k) => !(MELEE_OFF && WEAPONS[k]?.melee);
// everything in experimental mode (the cracked urinal stages only exist by breaking one)
export const ALL_WEAPONS = CATEGORIES.flatMap(c => c.keys).filter(k => k !== 'urinal2' && k !== 'urinal3' && noMelee(k));
export const PLAYER_ARSENAL = ['m9', 'm870', 'm16'].filter(noMelee);
export function pickupKey(def) { return def.key; }
export function weaponTag(w) {
  if (w.stun) return 'STUN · CONTACT, RECHARGES';
  if (w.kind === 'melee') return w.invisible ? 'BARE HANDS' : w.shatter ? 'BLUNT · BREAKABLE' : w.blunt ? 'BLUNT' : 'BLADE';
  return { beam: 'PIERCING BEAM', rocket: 'ROCKET', grenade: 'IMPACT GRENADES', flame: 'INCENDIARY', taser: 'STUN', bomb: 'DETONATOR', jetpack: 'HOLD W TO FLY' }[w.kind]
    || (w.bolt ? 'BOLT-ACTION' : w.spinup ? 'SPIN-UP' : w.roundBurst ? '3-ROUND BURST' : w.pellets > 1 ? (w.cd < 0.3 ? 'AUTO SCATTER' : 'SCATTER') : w.auto ? 'AUTOMATIC' : w.silenced ? 'SUPPRESSED' : 'SEMI-AUTO');
}

// enemy loadouts by kind, growing with the wave number
// what's to hand on each map: half the time an enemy carries something from the local armoury
const THEME_ARMS = {
  forest: { drone: ['luger', 'p38', 'c96', 'mp40', 'sten'], enforcer: ['kar98k', 'mosin', 'smle', 'garand', 'stg44', 'g43', 'svt40', 'mp40', 'thompson', 'ppsh', 'm1903'] },
  jungle: { drone: ['m1911', 'm3grease', 'thompson', 'sks', 'm1carbine'], enforcer: ['m16', 'ak47', 'type56', 'sks', 'm1carbine', 'ithaca', 'm14', 'arisaka', 'bar'] },
  desert: { drone: ['m9', 'aks74u', 'akm', 'sks', 'obrez'], enforcer: ['akm', 'ak47', 'ak74', 'm70', 'type56', 'ak103', 'rpk', 'svd', 'm4', 'm16'] },
  street: { drone: ['glock', 'm9', 'revolver', 'deagle', 'uzi', 'cz75', 'fiveseven'], enforcer: ['m4', 'mk18', 'hk416', 'ar15', 'mp5sd', 'ump', 'm870', 'mk18', 'scarl'] },
  backrooms: { drone: ['m9', 'glock', 'm1911'], enforcer: ['m870', 'mp5sd', 'ump', 'mini14', 'm4', 'saiga'] },
};
export function enemyLoadout(kind, wave, theme, faction) {
  const pick = (a) => { a = a.filter(noMelee); return a[Math.floor(Math.random() * a.length)]; };
  // a side carries its own guns (rockets only from wave 4)
  const fa = faction?.arms[kind]?.filter(k => WEAPONS[k] && noMelee(k) && (k !== 'rpg' || wave >= 4));
  if (fa?.length && Math.random() < 0.85) return pick(fa);
  const local = !fa?.length && THEME_ARMS[theme]?.[kind];
  if (local && Math.random() < 0.5) { const k = pick(local); if (WEAPONS[k]) return k; }
  if (kind === 'drone') return pick(['m9', 'glock', 'm1911', 'fiveseven', 'cz75', 'uzi', 'luger', 'p38', 'c96', 'sten', 'm3grease', ...(wave >= 3 ? ['deagle', 'revolver', 'webley', 'automag', 'sks', 'aks74u', 'obrez', 'm1carbine', 'mp40', 'thompson', 'ppsh'] : [])]);
  if (kind === 'enforcer') return pick(['mp5sd', 'ump', 'm16', 'ak47', 'akm', 'ak74', 'type56', 'm70', 'aks74u', 'ar15', 'm4', 'mini14', 'sks', 'mk18', 'm870',
    'thompson', 'mp40', 'ppsh', 'm1carbine', 'ithaca', 'trench97', 'mosin', 'kar98k', 'smle',
    ...(wave >= 4 ? ['aug', 'l85', 'saiga', 'hk416', 'mk18', 'scarl', 'ak12', 'ak103', 'm14', 'garand', 'svd', 'rpk', 'stg44', 'svt40', 'g43', 'm1903', 'arisaka', 'bar'] : [])]);
  return pick(['m870', 'trench97', ...(wave >= 4 ? ['m60', 'm249', 'flamegun', 'm79', 'm79', 'bar', 'lewis', 'mg42'] : []), ...(wave >= 6 ? ['minigun', 'rpg', 'm24'] : [])]);
}
// out in the open world nobody's well armed: junk pistols, blades, old bolt guns and pumps. A full auto
// longarm is a rare find; a belt-fed, a launcher or a flamethrower almost never turns up
export function scroungeLoadout(kind) {
  const r = Math.random(), one = (a) => { a = a.filter(k => WEAPONS[k]); return a[Math.floor(Math.random() * a.length)]; };
  const junkSide = ['m9', 'luger', 'p38', 'm1911', 'c96', 'webley', 'revolver', 'glock', 'makarov', 'm9', 'cz75'];
  const junkLong = ['mosin', 'kar98k', 'smle', 'arisaka', 'm1903', 'obrez', 'ithaca', 'trench97', 'm870', 'm870', 'mossberg'];
  const semi = ['sks', 'm1carbine', 'mini14', 'garand', 'svt40', 'g43', 'fal', 'vepr'];
  const auto = ['ak47', 'akm', 'type56', 'm70', 'm16', 'ar15', 'ppsh', 'thompson', 'mp40', 'stg44', 'amd65', 'ak105', 'g3'];
  const smg = ['uzi', 'sten', 'm3grease', 'mp5sd', 'microuzi', 'mp5sd'];
  const heavy = ['m60', 'm249', 'rpk', 'bar', 'mg42', 'lewis'], exotic = ['minigun', 'flamegun', 'm79', 'm79', 'rpg'];
  if (kind === 'drone') return r < 0.03 ? one(smg) : one(junkSide);
  if (kind === 'enforcer') return r < 0.03 ? one(auto) : r < 0.07 ? one(smg) : r < 0.2 ? one(semi) : r < 0.75 ? one(junkLong) : one(junkSide);
  return r < 0.004 ? one(exotic) : r < 0.02 ? one(heavy) : r < 0.05 ? one(auto) : r < 0.6 ? one(['m870', 'ithaca', 'trench97', 'obrez']) : one(junkLong);
}
// weapons lying around a wave-mode map: better stuff turns up in later waves
export function pickupLoadout(wave) {
  const pick = (a) => { a = a.filter(k => typeof k !== 'string' || noMelee(k)); return a[Math.floor(Math.random() * a.length)]; };
  const pools = [
    [0, ['m9', 'glock', 'm1911', 'fiveseven', 'cz75', 'uzi', 'luger', 'p38', 'c96', 'sten', 'm3grease', 'makarov', 'm9', 'cz75', 'microuzi']],
    [2, ['deagle', 'revolver', 'webley', 'automag', 'mp5sd', 'ump', 'm870', 'ithaca', 'trench97', 'sks', 'mini14', 'ar15', 'aks74u', 'm1carbine', 'mp40', 'thompson', 'ppsh', 'obrez', 'mosin', 'kar98k', 'smle', 'python', 'mp5sd', 'ump9', 'm870', 'mossberg', 'commando', 'amd65']],
    [3, ['m16', 'm4', 'ak47', 'akm', 'ak74', 'type56', 'm70', 'mk18', 'saiga', 'm14', 'garand', 'stg44', 'svt40', 'g43', 'm1903', 'arisaka', 'tommy', 'ak105', 'vepr', 'fal', 'g3', 'sig516', 'r700']],
    [4, ['aug', 'l85', 'hk416', 'mk18', 'scarl', 'ak12', 'ak103', 'rpk', 'svd', 'm60', 'm249', 'flamegun', 'm79', 'm79', 'bar', 'lewis', 'mg42', 'acr', 'mk12', 'ak15', 'm24', 'spas12', 'vepr12']],
    [6, ['minigun', 'rpg', 'm24']],
  ].filter(([w]) => wave >= w);
  // bias toward the newest unlocked tier
  const tier = Math.random() < 0.45 ? pools[pools.length - 1] : pick(pools);
  return pick(tier[1]);
}
export function randomLoadout() {
  const keys = ALL_WEAPONS.filter(k => !WEAPONS[k].noAI && (k !== 'fists' || Math.random() < 0.3));
  return keys[Math.floor(Math.random() * keys.length)];
}

// ---------------------------------------------------------------- models
const matCache = new Map();
function partMat(col, glow) {
  const k = col + (glow ? 'g' : '');
  if (!matCache.has(k)) {
    const c = C[col] ?? col;
    const porcelain = col === 'P', wood = col === 'W' || col === 'D' || col === 'B';
    matCache.set(k, new THREE.MeshStandardMaterial({
      color: c, roughness: porcelain ? 0.22 : wood ? 0.7 : 0.42, metalness: porcelain || wood ? 0.02 : 0.55,
      emissive: glow ? c : 0x000000, emissiveIntensity: glow ? 1.8 : 0,
    }));
  }
  return matCache.get(k);
}
// ---- shaped geometry (each made once and shared until a gun's parts are merged into its own)
const geoCache = new Map();
const shared = new WeakSet();
const cached = (key, make) => { let g = geoCache.get(key); if (!g) { g = make(); shared.add(g); geoCache.set(key, g); } return g; };
// a box with its edges rounded over (a soft corner radius round its length, a small bevel at its ends):
// machined and moulded parts never have knife edges. Very thin parts stay plain boxes.
function roundBoxGeo(w, h, l, round = 1) {
  return cached(`rb${w},${h},${l},${round}`, () => {
    const m = Math.min(w, h, l);
    if (m < 0.005 || round <= 0) return new THREE.BoxGeometry(w, h, l);
    const b = Math.min(0.0035, m * 0.14) * Math.min(1, round), r = Math.min(Math.min(w, h) * 0.32 * round, Math.min(w, h) / 2 - b - 1e-4);
    const sw = w - 2 * b, sh = h - 2 * b, rr = Math.max(0, Math.min(r - b, sw / 2 - 1e-4, sh / 2 - 1e-4));
    const sp = new THREE.Shape(), x0 = -sw / 2, y0 = -sh / 2;
    sp.moveTo(x0 + rr, y0); sp.lineTo(x0 + sw - rr, y0); sp.quadraticCurveTo(x0 + sw, y0, x0 + sw, y0 + rr);
    sp.lineTo(x0 + sw, y0 + sh - rr); sp.quadraticCurveTo(x0 + sw, y0 + sh, x0 + sw - rr, y0 + sh);
    sp.lineTo(x0 + rr, y0 + sh); sp.quadraticCurveTo(x0, y0 + sh, x0, y0 + sh - rr);
    sp.lineTo(x0, y0 + rr); sp.quadraticCurveTo(x0, y0, x0 + rr, y0);
    const d = Math.max(1e-4, l - 2 * b);
    const g = new THREE.ExtrudeGeometry(sp, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 3 });
    g.translate(0, 0, -d / 2);
    return g;
  });
}
// a side profile (the outline seen from the gun's side, as [z, y] points, or [z, y, r] to round that
// corner off with radius r) cut out of stock `thick` wide across the gun, its edges softened
function outline(sp, pts) {
    const n = pts.length, P = pts.map(q => new THREE.Vector2(q[0], q[1]));
    for (let i = 0; i < n; i++) {
      const q = pts[i], c = P[i], r = q[2] || 0;
      if (!r) { i ? sp.lineTo(c.x, c.y) : sp.moveTo(c.x, c.y); continue; }
      const a = P[(i + n - 1) % n], e = P[(i + 1) % n];
      const da = a.clone().sub(c), de = e.clone().sub(c), ra = Math.min(r, da.length() / 2), re = Math.min(r, de.length() / 2);
      const p0 = c.clone().addScaledVector(da.normalize(), ra), p1 = c.clone().addScaledVector(de.normalize(), re);
      i ? sp.lineTo(p0.x, p0.y) : sp.moveTo(p0.x, p0.y);
      sp.quadraticCurveTo(c.x, c.y, p1.x, p1.y);
    }
    sp.closePath();
    return sp;
}
// (holes: outlines cut right through it: a trigger guard's loop, a thumbhole)
function profileGeo(pts, thick, soft = 1, holes = null) {
  return cached('p' + JSON.stringify(pts) + thick + ',' + soft + JSON.stringify(holes), () => {
    const b = Math.min(0.0035, thick * 0.16) * soft, sp = outline(new THREE.Shape(), pts);
    if (holes) for (const h of holes) sp.holes.push(outline(new THREE.Path(), h));
    const d = Math.max(1e-4, thick - 2 * b);
    const g = new THREE.ExtrudeGeometry(sp, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2);   // (the outline's x runs along the gun's z, its extrusion across it)
    return g;
  });
}
// a turned part (barrel, brake, can, knob): an outline of [radius, z] points spun round the bore
function latheGeo(pts, segs = 20) {
  return cached('l' + JSON.stringify(pts) + segs, () => {
    const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(Math.max(1e-4, r), z)), segs);
    g.rotateX(Math.PI / 2);   // (the lathe's axis, y, onto the bore, z)
    return g;
  });
}
function buildParts(g, parts) {
  for (const pt of parts) {
    let m;
    if (pt[0] === 'b' || pt[0] === 'bs') {
      // 'b' a rounded-over box; 'bs' a sharp one (a blade's edge, a sight post)
      const [, w, h, l, x, y, z, col, rx, glow] = pt;
      m = new THREE.Mesh(pt[0] === 'bs' ? new THREE.BoxGeometry(w, h, l) : roundBoxGeo(w, h, l), partMat(col, glow));
      m.position.set(x, y, z); if (rx) m.rotation.x = rx;
    } else if (pt[0] === 'p') {
      // ['p', [[z, y(, r)], ...], thick, x, col, soft, holes]: a shaped piece from its side outline
      const [, pts, thick, x, col, soft, holes] = pt;
      m = new THREE.Mesh(profileGeo(pts, thick, soft ?? 1, holes), partMat(col));
      m.position.x = x || 0;
    } else if (pt[0] === 'l') {
      // ['l', [[r, z], ...], x, y, col, segs, name]: a turned part along the bore
      const [, pts, x, y, col, segs, name] = pt;
      m = new THREE.Mesh(latheGeo(pts, segs || 20), partMat(col));
      m.position.set(x || 0, y || 0, 0);
      if (name) m.name = name;
    } else if (pt[0] === 'c') {
      const [, r, l, x, y, z, col, r2, tag] = pt;
      // CylinderGeometry runs along +y with radiusTop at +y; rotating +90° about x sends +y to +z
      m = new THREE.Mesh(new THREE.CylinderGeometry(r2 > 0 ? r2 : r, r, l, 22), partMat(col, tag === true));
      m.rotation.x = Math.PI / 2; m.position.set(x, y, z);
      if (tag === 'bipod') {
        // a bipod leg: hinged at its front end, so it can swing down off the barrel (see bipodLegs)
        const hg = new THREE.Group(); hg.name = 'bipod'; hg.position.set(x, y, z + l / 2); hg.rotation.order = 'ZXY';
        hg.userData.side = Math.sign(x) || 1; hg.userData.l = l; m.position.set(0, 0, -l / 2); m.castShadow = true; m.name = 'leg';
        hg.add(m); g.add(hg); continue;
      }
      if (typeof tag === 'string') m.name = tag;
    } else if (pt[0] === 'd') {
      // a disc: a drum or pan magazine, its axis across the gun ('x'), upright ('y') or along it ('z')
      const [, r, l, x, y, z, col, axis] = pt;
      m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 32), partMat(col));
      if (axis === 'z') m.rotation.x = Math.PI / 2; else if (axis !== 'y') m.rotation.z = Math.PI / 2;
      m.position.set(x, y, z);
    } else if (pt[0] === 's') {
      const [, r, x, y, z, col, glow] = pt;
      m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), partMat(col, glow));
      m.position.set(x, y, z);
    } else if (pt[0] === 'spin') {
      const [, sub, x, y, z] = pt;
      const sg = new THREE.Group(); sg.name = 'spin'; sg.position.set(x, y, z);
      buildParts(sg, sub);
      g.add(sg); continue;
    }
    m.castShadow = true;
    if (pt.mag) m.name = 'mag';   // (not merged in: it comes out in a reload)
    g.add(m);
  }
  mergeParts(g);
}
// all of a gun's plain parts in one colour become one mesh: a detailed gun costs one draw per colour,
// not one per part (named parts, and sub-groups, stay as they are)
function mergeParts(g) {
  const byMat = new Map();
  for (const c of g.children) if (c.isMesh && !c.name) { if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(c); }
  for (const [mat, list] of byMat) {
    if (list.length < 2) continue;
    const pos = [], nor = [];
    for (const c of list) {
      c.updateMatrix();
      const geo = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()); geo.applyMatrix4(c.matrix);
      if (!geo.attributes.normal) geo.computeVertexNormals();
      pos.push(geo.attributes.position.array); nor.push(geo.attributes.normal.array); geo.dispose();
      g.remove(c);
    }
    const cat = (arrs) => { const n = arrs.reduce((a, b) => a + b.length, 0), out = new Float32Array(n); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(cat(pos), 3)); mg.setAttribute('normal', new THREE.BufferAttribute(cat(nor), 3));
    mg.computeBoundingSphere();
    const m = new THREE.Mesh(mg, mat); m.castShadow = true; g.add(m);
  }
  // (a shared geometry left on its own gets a copy: whoever's done with a gun may dispose of its geometry)
  for (const c of g.children) if (c.isMesh && shared.has(c.geometry)) c.geometry = c.geometry.clone();
}
// ---------------------------------------------------------------- optics
// Guns with a sight on them come right up to the eye when you aim, and you look through it.
// A reflex sight's dot is drawn at infinity: it sits where the sight points whatever angle you look
// through the glass from. A scope's eyepiece shows the scene magnified (rendered from the scope each
// frame: see Game.renderScope), with its reticle, and goes dark at the edge and if your eye's off-axis.
// y, z: the middle of the glass (z: the eyepiece, for a scope), in the gun's own units; r: its radius
// (a scope's glass fills the eyepiece bell right out to its wall: tube radius + 0.009, less a hair)
export const OPTICS = {
  svd: { type: 'scope', mag: 4, y: 0.125, z: -0.032, r: 0.0285, reticle: 1 },
  aug: { type: 'scope', mag: 1.5, y: 0.13, z: 0.008, r: 0.0245, reticle: 2 },
  l85: { type: 'scope', mag: 4, y: 0.12, z: -0.002, r: 0.0275, reticle: 3 },
  ar15: { type: 'dot', y: 0.117, z: 0.045, w: 0.024, h: 0.026 },
  m4: { type: 'dot', y: 0.117, z: 0.045, w: 0.024, h: 0.026 },
  hk416: { type: 'dot', y: 0.117, z: 0.045, w: 0.024, h: 0.026 },
  mk18: { type: 'dot', y: 0.117, z: 0.045, w: 0.024, h: 0.026 },
  scarl: { type: 'dot', y: 0.117, z: 0.045, w: 0.024, h: 0.026 },
  ak12: { type: 'dot', y: 0.117, z: 0.045, w: 0.024, h: 0.026 },
};
for (const k of ['acr', 'mk12', 'sig516', 'ak15']) OPTICS[k] = OPTICS.ar15;
for (const k of ['m24', 'r700']) OPTICS[k] = OPTICS.svd;
for (const k in OPTICS) if (WEAPONS[k]) WEAPONS[k].optic = OPTICS[k];
// shared by every scope: the magnified picture, and how wide the eyepiece looks from the eye
export const SCOPE = { tex: { value: null }, tanRho: { value: 0.3 }, time: { value: 0 } };
const OPTIC_VS = `
  varying vec3 vW; varying vec3 vAx; varying vec3 vRt; varying vec3 vUp; varying vec3 vC;
  uniform vec3 center;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
    vRt = normalize((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
    vUp = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    vAx = normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
    vC = (modelMatrix * vec4(center, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
function dotMat(o) {
  return new THREE.ShaderMaterial({
    uniforms: { center: { value: new THREE.Vector3(0, o.y, o.z) } },
    vertexShader: OPTIC_VS,
    fragmentShader: `
      varying vec3 vW; varying vec3 vAx; varying vec3 vRt; varying vec3 vUp; varying vec3 vC;
      void main(){
        vec3 v = normalize(vW - cameraPosition);
        float c = max(dot(v, vAx), 1e-3);
        vec2 a = vec2(dot(v, vRt), dot(v, vUp)) / c;        // the angle off the sight's line (as tangents)
        float r = length(a);
        float core = smoothstep(0.0075, 0.005, r), glow = exp(-r * r / (0.016 * 0.016)) * 0.5;
        // the glass: a faint blue-green coat, brighter toward the rim
        vec3 col = vec3(1.0, 0.12, 0.08) * (core * 1.7 + glow);
        float a0 = 0.025 + 0.06 * smoothstep(0.007, 0.014, length(vW - vC));
        gl_FragColor = vec4(mix(vec3(0.2, 0.55, 0.5), col, clamp(core + glow, 0.0, 1.0)), clamp(a0 + core + glow, 0.0, 1.0));
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}
function scopeMat(o) {
  return new THREE.ShaderMaterial({
    uniforms: { center: { value: new THREE.Vector3(0, o.y, o.z) }, tex: SCOPE.tex, tanRho: SCOPE.tanRho, live: { value: 0 }, reticle: { value: o.reticle || 1 }, lensR: { value: o.r }, nv: { value: o.nv ? 1 : 0 }, nvT: SCOPE.time },
    vertexShader: OPTIC_VS,
    fragmentShader: `
      uniform sampler2D tex; uniform float tanRho; uniform float live; uniform float reticle; uniform float lensR; uniform float nv; uniform float nvT;
      varying vec3 vW; varying vec3 vAx; varying vec3 vRt; varying vec3 vUp; varying vec3 vC;
      float line(float d, float w){ return smoothstep(w, w * 0.4, abs(d)); }
      void main(){
        vec3 v = normalize(vW - cameraPosition);
        float c = max(dot(v, vAx), 1e-3);
        vec2 a = vec2(dot(v, vRt), dot(v, vUp)) / c / tanRho;   // -1..1 across the eyepiece
        // the eye box: off the scope's axis, the picture shrinks to one side and goes black
        vec3 off = cameraPosition - vC; off -= vAx * dot(off, vAx);
        vec2 eo = vec2(dot(off, vRt), dot(off, vUp)) / 0.011;
        float r = length(a + eo * 0.45);
        float ring = smoothstep(0.98, 0.8 - 0.25 * min(1.0, length(eo)), r);
        vec3 img = texture2D(tex, vec2(-a.x, a.y) * 0.5 + 0.5).rgb;   // (the gun's +x is its left: the picture's right is -x)
        // chromatic fringe and a little darkening toward the rim
        img *= 1.0 - 0.35 * r * r;
        // night vision: the light there is, amplified many times over, in phosphor green, with grain
        if (nv > 0.5) {
          float lum = dot(img, vec3(0.3, 0.59, 0.11));
          float gr = fract(sin(dot(a * 431.0 + nvT * 37.0, vec2(12.9898, 78.233))) * 43758.5453);
          lum = 1.0 - exp(-lum * 14.0) + (gr - 0.5) * 0.09;
          img = vec3(0.18, 1.0, 0.3) * max(lum, 0.02) * 1.1;
        }
        // the reticle
        float ret = 0.0, red = 0.0;
        if (reticle < 1.5) {        // PSO: a chevron and a fine stadia under it
          vec2 p = a; float ch = line(abs(p.x) - (-p.y) * 0.7, 0.012) * step(-0.12, p.y) * step(p.y, 0.0);
          ret = max(ch, line(p.x, 0.006) * step(0.03, -p.y) * step(-p.y, 0.5));
          ret = max(ret, line(p.y, 0.006) * step(0.12, abs(p.x)) * step(abs(p.x), 0.55));
          red = ch;
        } else if (reticle < 2.5) { // AUG: a ring with a dot
          float rr = length(a); ret = line(rr - 0.18, 0.012); red = smoothstep(0.03, 0.018, rr);
        } else if (reticle > 4.5) { // prism: a lit horseshoe round a dot
          float rr = length(a); red = max(line(rr - 0.14, 0.014) * step(-0.07, a.y), smoothstep(0.022, 0.012, rr));
        } else if (reticle > 3.5) { // duplex: thick outer posts, a fine cross in the middle
          float th = mix(0.004, 0.02, step(0.25, max(abs(a.x), abs(a.y))));
          ret = max(line(a.x, th), line(a.y, th));
        } else {                    // SUSAT: a post from below, its tip lit
          ret = line(a.x * (1.0 + 4.0 * max(0.0, -a.y)), 0.02 + 0.03 * max(0.0, -a.y)) * step(a.y, 0.0);
          red = smoothstep(0.04, 0.02, length(a - vec2(0.0, -0.01)));
        }
        vec3 col = mix(img, vec3(0.0), ret * 0.95);
        col = mix(col, vec3(1.4, 0.1, 0.05), red);
        // not this player's gun: just dark glass with a sheen
        // (seen from off its axis an eyepiece shows nothing through it, only the coated glass: near black,
        // a blue-green tint, the sky caught in it and a hot little highlight)
        // a domed lens: the normal leans out toward the rim, so the sky slides across it as you turn
        vec3 lp = vW - vC; vec2 q = vec2(dot(lp, vRt), dot(lp, vUp)) / lensR;
        vec3 nn = normalize(-vAx + (vRt * q.x + vUp * q.y) * 0.3);
        vec3 rf = reflect(v, nn);
        float fr = 0.015 + 0.3 * pow(1.0 - max(0.0, dot(-v, nn)), 5.0);
        float sky = smoothstep(-0.15, 0.6, rf.y);
        // a window-bright highlight up and to one side, and a softer second one opposite
        vec3 L1 = normalize(vec3(0.0, 0.75, 0.0) - vAx * 0.55 - vRt * 0.35);
        float hot = pow(max(0.0, dot(rf, L1)), 90.0) * 2.2 + pow(max(0.0, dot(rf, L1)), 12.0) * 0.18;
        float rim = smoothstep(0.8, 0.98, length(q)) * 0.12;
        vec3 glass = vec3(0.0, 0.002, 0.004) + fr * mix(vec3(0.03, 0.035, 0.03), vec3(0.2, 0.24, 0.28), sky) + (hot + rim * sky) * vec3(0.95, 0.97, 1.0);
        glass *= 1.0 - 0.6 * smoothstep(0.7, 1.0, length(q));   // (in shadow toward the edge: it sits down inside the bell)
        gl_FragColor = vec4(mix(glass, col * ring, live), 1.0);
      }`,
  });
}

// how high the iron sights are, for aiming down them: the top of the gun along its middle, from the
// cheek forward (the sights are what stands highest there on nearly everything)
function sightLine(g) {
  // (rays straight down the middle every 2 mm: an extruded part has no vertices along its middle)
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), rc = new THREE.Raycaster(), o = new THREE.Vector3(), dn = new THREE.Vector3(0, -1, 0);
  const lens = g.userData.lens, hits = [];
  let top = -1;
  for (let z = -0.04; z <= box.max.z; z += 0.002) {
    o.set(0, box.max.y + 0.1, z); rc.set(o, dn);
    hits.length = 0;
    const h = rc.intersectObject(g, true, hits).find(x => x.object !== lens);
    if (h && h.point.y > top) top = h.point.y;
  }
  return top > 0 ? top : null;
}
// The line of sight of a gun with open sights: its front sight (the last thing standing up before
// the muzzle) and how far the gun tips about it, nose up, for the line from the eye over everything
// behind it (the rear sight, a receiver, a drum) to just clear it. Held level at its highest point, a
// gun whose rear sight stands taller than its front one hides the front one behind it.
// Returns { y, fz, tilt } (the front sight's tip, where it is along the gun, the tip in radians), or null.
// machine guns that rest on a bipod (on the sights without one they're pointed, not sighted), and
// the heavies carried at the hip on a sling
export const BIPOD_GUNS = new Set(['m60', 'm249', 'mg42', 'bar', 'lewis', 'rpk']);
export const HIP_GUNS = new Set(['minigun', 'flamegun']);
const NO_SIGHTS = new Set(['minigun', 'flamegun', 'railgun', 'gl', 'rpg', 'jetpack', 'm79', 'bomb']);
function sightPicture(g, minZ = 0.1) {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), rc = new THREE.Raycaster(), o = new THREE.Vector3(), dn = new THREE.Vector3(0, -1, 0);
  const lens = g.userData.lens, hits = [], P = [], Q = [];
  const st = 0.0015;
  const cast = (x, z) => { o.set(x, box.max.y + 0.1, z); rc.set(o, dn); hits.length = 0; const h = rc.intersectObject(g, true, hits).find(x => x.object !== lens); return h ? h.point.y : -1; };
  // P: down the middle (where the front post is); Q: the highest across a 14 mm band (a rear sight's
  // notch shoulders stand either side of the middle: the line has to clear them, not the notch)
  for (let z = Math.max(box.min.z, -0.2); z <= box.max.z; z += st) {
    const c = cast(0, z); P.push(c);
    Q.push(Math.max(c, cast(-0.007, z), cast(0.007, z)));
  }
  const z0 = Math.max(box.min.z, -0.2), Z = (i) => z0 + i * st, top = Math.max(...P);
  // the front sight: the frontmost peak standing within 2 cm of the gun's top (the top of everything
  // 6 mm either side of it, and the profile dropping 3 mm somewhere in the 2 cm in front of it)
  let f = -1;
  for (let i = P.length - 5; i > 4; i--) {
    if (Z(i) < minZ) break;
    if (P[i] < top - 0.02) continue;
    let peak = true; for (let k = -4; k <= 4 && peak; k++) if (P[i + k] > P[i] + 1e-4) peak = false;
    if (!peak) continue;
    let drop = false; for (let k = 1; k <= 14 && i + k < P.length; k++) if (P[i + k] < P[i] - 0.003) { drop = true; break; }
    // (and standing up off what's behind it: the end of a flat slide or a suppressor isn't a sight)
    let rise = false; for (let k = 3; k <= 20 && i - k >= 0; k++) if (P[i - k] < P[i] - 0.002) { rise = true; break; }
    if (!rise) continue;
    if (drop) { f = i; break; }
  }
  if (f < 0) return null;
  const yf = P[f], zf = Z(f);
  // the line through the front sight's tip that clears everything behind it by 1.5 mm
  let s = Infinity;
  for (let i = 0; i < f - 10; i++) { const y = i < f - 27 ? Q[i] : P[i]; if (y > -1) s = Math.min(s, (yf - (y + 0.0015)) / (zf - Z(i))); }   // (the band only well back: a front sight's own hood ears stand beside its post)
  if (!isFinite(s)) return null;
  return { y: yf, fz: zf, tilt: Math.max(-0.06, Math.min(0.12, -s)) };
}
// the open-sight picture of a gun, worked out from its model (unless it was set by hand: sightY,
// adsTilt); kept on the weapon. A few hundred rays, so they're done one gun at a time while the game's
// idle (see main), and on the spot for one that's needed before then
export function sightPic(w) {
  if (w.sightPic !== undefined) return w.sightPic;
  if (w.optic || w.melee || !w.model || w.sightY != null || w.adsTilt != null || NO_SIGHTS.has(w.key)) return (w.sightPic = null);
  const g = new THREE.Group(); buildParts(g, w.model);
  w.sightPic = sightPicture(g, w.twoHanded ? 0.1 : 0.04);
  g.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  return w.sightPic;
}
// ---- attachments: a sight or a light fitted to a gun. modOk: can this gun take one there? (a gun
// with a sight built in takes no other; scopes go on long guns only)
export const canFits = (w) => (w.cat === 'pistols' || w.cat === 'smgs') ? 'pistol' : ['ars', 'aks', 'rifles', 'semi', 'bolt'].includes(w.cat) ? 'rifle' : null;
export function modOk(w, slot, item) {
  if (!w || w.melee || w.invisible || !w.model || !w.magSize || NO_SIGHTS.has(w.key) || HIP_GUNS.has(w.key) || w.cat === 'explosives' || w.kind === 'flame' || w.kind === 'beam') return false;
  if (slot === 'optic') { if (OPTICS[w.key]) return false; if (item?.long && !w.twoHanded) return false; }
  // a suppressor: a pistol can for handguns and SMGs, a rifle can for the rest; not on shotguns, belt-feds or revolvers
  if (slot === 'muzzle') { const fits = canFits(w); if (!fits || w.revolver || w.suppressedBuiltIn) return false; if (item?.fits && item.fits !== fits) return false; }
  return true;
}
// the gun as you carry it with what's fitted to it: the same gun underneath, with the sight's own
// optic (where it sits worked out from the top of the gun) and the parts to draw
const _modCache = new Map();
export function moddedWeapon(base, mods, ITEMS) {
  const o = mods?.optic && ITEMS[mods.optic], l = mods?.light && ITEMS[mods.light], sp = mods?.muzzle && ITEMS[mods.muzzle];
  if (!o && !l && !sp) return base;
  const sig = base.key + '|' + (o?.id || '') + '|' + (l?.id || '') + '|' + (sp?.id || '');
  if (_modCache.has(sig)) return _modCache.get(sig);
  if (base.sightAuto == null) makeWeaponMesh(base);   // (the gun's top, for where a sight sits)
  const w = Object.create(base), top = (base.twoHanded ? base.sightAuto : Math.min(base.sightAuto ?? 0.045, 0.06)) ?? 0.09;
  const zc = base.twoHanded ? 0.05 : -0.005;
  w.mods = { optic: o?.id || null, light: l?.id || null, muzzle: sp?.id || null };
  if (sp) {
    // suppressed: a quieter report (heard only close by: see ArenaBrain), next to no flash, a can on the
    // muzzle that adds to the reach, and a tighter spread from the hip (not through the sights)
    const L = sp.fits === 'pistol' ? 0.13 : 0.17;
    w.suppressed = true; w.silenced = true; w.sound = sp.fits === 'pistol' ? 'supp_p' : 'supp_r';
    w.hipTight = 0.7; w.modCan = { L, r: sp.fits === 'pistol' ? 0.0165 : 0.021 };
    w.mesh = [base.mesh[0], base.mesh[1], base.mesh[2] + L * 0.9];
  }
  if (o) {
    const d = o.optic;
    w.optic = d.type === 'scope' ? { ...d, y: top + 0.038, z: zc - 0.085 } : { ...d, y: top + 0.026, z: zc - 0.012 };
    w.modOptic = { ...w.optic, top, zc };
    w.sightPic = null;
  }
  if (l) w.modLight = { y: base.twoHanded ? 0.035 : 0.005, z: base.twoHanded ? 0.28 : 0.1 };
  _modCache.set(sig, w);
  return w;
}
function modParts(g, w) {
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1b1e, roughness: 0.45, metalness: 0.5 });
  const add = (geo, x, y, z, m = dark) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
  const o = w.modOptic;
  if (o) {
    const { top, zc } = o;
    if (o.type === 'scope') {
      // a tube on two rings, the bells at either end
      const tube = new THREE.CylinderGeometry(0.0145, 0.0145, 0.17, 14).rotateX(Math.PI / 2), bell = new THREE.CylinderGeometry(0.0235, 0.017, 0.045, 16).rotateX(Math.PI / 2);
      add(tube, 0, o.y, zc); add(bell.clone().rotateX(Math.PI), 0, o.y, zc - 0.085 + 0.0225); add(bell, 0, o.y, zc + 0.095);   // (each bell wide at its end: the eyepiece behind, the objective in front)
      for (const dz of [-0.035, 0.045]) { add(new THREE.BoxGeometry(0.02, o.y - top, 0.012), 0, (o.y + top) / 2, zc + dz); }
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 10), 0, o.y + 0.02, zc + 0.005);
      if (o.nv) add(new THREE.BoxGeometry(0.018, 0.022, 0.05), 0.022, o.y, zc - 0.02, new THREE.MeshStandardMaterial({ color: 0x24301e, roughness: 0.7 }));
    } else {
      // a base on the rail and a hood round the glass
      add(new THREE.BoxGeometry(0.026, 0.01, 0.045), 0, top + 0.005, zc);
      const hy = o.y, hz = zc - 0.012;
      add(new THREE.BoxGeometry(0.004, 0.03, 0.03), 0.014, hy, hz + 0.01); add(new THREE.BoxGeometry(0.004, 0.03, 0.03), -0.014, hy, hz + 0.01);
      add(new THREE.BoxGeometry(0.032, 0.004, 0.03), 0, hy + 0.014, hz + 0.01);
    }
  }
  const C = w.modCan;
  if (C) {
    // the can: screwed on the end of the barrel (the frontmost part of the gun, at its height)
    const bb = new THREE.Box3(), mb = new THREE.Box3(); let z1 = -1e9; const ends = [];
    g.traverse(m => { if (!m.isMesh || m === g) return; mb.setFromObject(m); if (mb.max.z > z1 - 0.025) ends.push([mb.max.z, (mb.min.y + mb.max.y) / 2]); z1 = Math.max(z1, mb.max.z); });
    const ys = ends.filter(e => e[0] > z1 - 0.025).map(e => e[1]), y = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : 0.05;
    const can = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.6, metalness: 0.35 });
    add(new THREE.CylinderGeometry(C.r, C.r, C.L, 16).rotateX(Math.PI / 2), 0, y, z1 + C.L / 2 - 0.008, can);
    add(new THREE.CylinderGeometry(C.r * 0.45, C.r * 0.45, 0.004, 10).rotateX(Math.PI / 2), 0, y, z1 + C.L - 0.006, new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }));
  }
  const L = w.modLight;
  if (L) {
    add(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 12).rotateX(Math.PI / 2), 0.022, L.y, L.z);
    add(new THREE.CylinderGeometry(0.015, 0.012, 0.02, 12).rotateX(Math.PI / 2), 0.022, L.y, L.z + 0.04);
    add(new THREE.CircleGeometry(0.011, 12), 0.022, L.y, L.z + 0.0505, new THREE.MeshBasicMaterial({ color: 0xfff4d0 }));
  }
}
export function makeWeaponMesh(w) {
  const g = new THREE.Group();
  if (w.invisible || !w.model) return g;
  buildParts(g, w.model);
  if (w.modOptic || w.modLight || w.modCan) modParts(g, w);
  if (w.optic) {
    const o = w.optic, geo = o.type === 'scope' ? new THREE.CircleGeometry(o.r, 32) : new THREE.PlaneGeometry(o.w, o.h);
    geo.rotateY(Math.PI); geo.translate(0, o.y, o.z);   // (facing back, toward the eye; the mesh keeps the gun's frame)
    const lens = new THREE.Mesh(geo, o.type === 'scope' ? scopeMat(o) : dotMat(o));
    lens.renderOrder = 5; lens.castShadow = false;
    g.add(lens); g.userData.lens = lens;
  }
  g.userData.spin = g.getObjectByName('spin') || null;
  g.userData.warhead = g.getObjectByName('warhead') || null;
  if (w.sightAuto == null) w.sightAuto = sightLine(g);

  return g;
}

const _d = new THREE.Vector3(), _end = new THREE.Vector3(), _s1 = new THREE.Vector3(), _s2 = new THREE.Vector3(), _fm = new THREE.Matrix4();

export class Gunfire {
  constructor(game) {
    this.game = game;
    const max = 256;
    this.tracerPos = new Float32Array(max * 6);
    this.tracerCol = new Float32Array(max * 6);
    this.tracers = [];
    this.max = max;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.tracerPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.tracerCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false;
    game.scene.add(this.lines);
    this.flashes = [];
    for (let i = 0; i < 1; i++) {   // (every light costs every lit pixel, lit or not: keep few)
      const l = new THREE.PointLight(0xffc46b, 0, 7, 2);
      game.scene.add(l);
      this.flashes.push({ l, t: 0, k: 1 });
    }
    this.flashIdx = 0;
    // muzzle flashes: big jagged comic-book star-bursts in the screen plane, one of several drawn
    // at random (and flipped, stretched, turned a little) every shot so fire reads as animated
    this.flashTex = [];
    for (let v = 0; v < 6; v++) this.flashTex.push(makeFlashTexture(v));
    const flashGeo = new THREE.PlaneGeometry(1, 250 / 320).translate(0.2, 0, 0);   // (muzzle at 30% across the texture)
    this.flashMeshes = [];
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ map: this.flashTex[0], color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = 5;
      game.scene.add(m);
      this.flashMeshes.push({ m, t: 0, T: 0.05 });
    }
    this.fmIdx = 0;
    // first person: your own flash is a 3D burst fixed to the barrel tip of the gun as drawn (a flash
    // left where the muzzle was at the shot ends up inside the gun once the view model moves on).
    // Three bursts crossed along the barrel, and a star facing out of the muzzle.
    this.fp = { g: new THREE.Group(), t: 0, T: 0.055, k: 1, planes: [], disc: null };
    this.fp.g.visible = false; this.fp.g.frustumCulled = false;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ map: this.flashTex[i], transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = 20;
      m.rotation.x = i * Math.PI / 3;
      this.fp.g.add(m); this.fp.planes.push(m);
    }
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: makeStarTexture(), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    disc.frustumCulled = false; disc.renderOrder = 21;
    this.fp.g.add(disc); this.fp.disc = disc;
    game.scene.add(this.fp.g);
    this.fp.g.traverse(o => o.layers.set(1));   // (drawn in the view model pass, see Game.draw)
    // sparks: each a hot streak (a line from where it is back along its motion, white-hot fading
    // through yellow to orange as it cools) with a soft glow on its head, and a flash where it struck
    this.sparks = [];
    const SN = 400;
    const lg = new THREE.BufferGeometry();
    this.sparkLine = new Float32Array(SN * 6); this.sparkLineCol = new Float32Array(SN * 6);
    lg.setAttribute('position', new THREE.BufferAttribute(this.sparkLine, 3).setUsage(THREE.DynamicDrawUsage));
    lg.setAttribute('color', new THREE.BufferAttribute(this.sparkLineCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparkLines.frustumCulled = false; this.sparkLines.renderOrder = 6;
    game.scene.add(this.sparkLines);
    const sg = new THREE.BufferGeometry();
    this.sparkPos = new Float32Array(SN * 3); this.sparkCol = new Float32Array(SN * 3); this.sparkSize = new Float32Array(SN);
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3).setUsage(THREE.DynamicDrawUsage));
    sg.setAttribute('size', new THREE.BufferAttribute(this.sparkSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.sparkPts = new THREE.Points(sg, new THREE.ShaderMaterial({
      uniforms: { scale: { value: 600 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 vC; uniform float scale; void main() { vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(size * scale / -mv.z, 1.0, 64.0); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - 0.5; float r = length(q) * 2.0; float a = exp(-r * r * 5.0) * (1.0 - smoothstep(0.85, 1.0, r)); gl_FragColor = vec4(vC * a, 1.0); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.sparkPts.frustumCulled = false; this.sparkPts.renderOrder = 6;
    game.scene.add(this.sparkPts);
  }

  flash(pos, dir, k = 1, color = 0xffc46b, size = 1) {
    const f = this.flashes[this.flashIdx++ % this.flashes.length];
    f.l.color.setHex(color);
    f.l.position.copy(pos); f.k = k; f.l.intensity = 14 * k; f.t = 0.07;
    if (k < 0.3 || size <= 0) return; // suppressed (or drawn as the first-person burst): no flame here
    // two layered bursts: a long one along the barrel and a shorter, rounder one at the muzzle
    for (let layer = 0; layer < 2; layer++) {
      const fm = this.flashMeshes[this.fmIdx++ % this.flashMeshes.length];
      fm.m.material.map = this.flashTex[Math.floor(Math.random() * this.flashTex.length)];
      fm.m.position.copy(pos).addScaledVector(dir, 0.02);
      if (this.game.env.arena) {
        // in the round the burst lies along the barrel, turned to face the camera as far as it can
        _s2.subVectors(this.game.camera.position, pos); _s2.addScaledVector(dir, -_s2.dot(dir));
        if (_s2.lengthSq() < 1e-6) _s2.set(0, 1, 0).addScaledVector(dir, -dir.y);
        _s2.normalize(); _s1.crossVectors(_s2, dir).normalize();
        _fm.makeBasis(dir, _s1, _s2); fm.m.quaternion.setFromRotationMatrix(_fm);
        fm.m.rotateX((Math.random() - 0.5) * 0.4);
      } else {
        fm.m.position.z += 0.02;
        fm.m.rotation.set(0, 0, Math.atan2(dir.y, dir.x) + (Math.random() - 0.5) * 0.25);
      }
      const sz = (layer ? 0.55 : 0.95 + Math.random() * 0.5) * k * size;
      fm.m.scale.set(sz, sz * (Math.random() < 0.5 ? -1 : 1), 1);
      fm.m.material.color.setHex(color === 0xffc46b ? 0xffffff : color);
      fm.m.material.opacity = 1; fm.T = fm.t = layer ? 0.035 : 0.05;
    }
  }

  // first person: a fresh burst (placed on the barrel every frame by placeFP)
  fpFlash(k = 1, color = 0xffffff) {
    const f = this.fp;
    f.t = f.T = 0.05 + Math.random() * 0.015; f.k = k;
    for (const m of f.planes) {
      m.material.map = this.flashTex[Math.floor(Math.random() * this.flashTex.length)];
      const L = 0.72 * k * (0.85 + Math.random() * 0.4);
      m.scale.set(L, L * (Math.random() < 0.5 ? -1 : 1), 1);
      m.material.color.setHex(color);
    }
    f.disc.scale.setScalar(0.32 * k * (0.85 + Math.random() * 0.3));
    f.disc.material.color.setHex(color);
    f.g.rotation.set(0, 0, 0); f.roll = Math.random() * Math.PI;
  }
  // put the burst on the muzzle of the gun as it's drawn this frame
  placeFP(c) {
    const f = this.fp;
    if (!(f.t > 0) || !c?.gunMesh || !c.alive) { f.g.visible = false; return; }
    const dir = c.gunDir, len = (c.weapon?.mesh?.[2] || 0.3) * 0.95;
    _s1.copy(c.gunMesh.position).addScaledVector(dir, len);
    f.g.position.copy(_s1);
    _s2.set(0, 1, 0).addScaledVector(dir, -dir.y); if (_s2.lengthSq() < 1e-6) _s2.set(1, 0, 0); _s2.normalize();
    _end.crossVectors(dir, _s2);
    _fm.makeBasis(dir, _s2, _end); f.g.quaternion.setFromRotationMatrix(_fm);
    f.g.rotateX(f.roll);
    const a = Math.min(1, 1.6 * f.t / f.T);
    for (const m of f.planes) m.material.opacity = a;
    f.disc.material.opacity = a;
    // it billows out a little over its short life
    const grow = 1 + 0.35 * (1 - f.t / f.T);
    f.g.scale.set(grow, grow, grow);
    f.g.visible = true;
  }

  // Fire a bullet weapon from shooter along `dir` (in the screen plane) from `origin`
  fire(shooter, origin, dir, wpn) {
    const game = this.game;
    // (your own shot is always yours: never placed out in the world, however far the muzzle sits
    // from your ear, or a long gun at the hip flips between the two from shot to shot)
    game.audio.play(wpn.sound, shooter.isPlayer ? 1 : 0.55, shooter.isPlayer ? null : origin, gunVoice(wpn));
    // (your own, right in front of the camera in first person, is drawn smaller)
    const fk = wpn.silenced ? 0.15 : wpn.pellets > 1 ? 1.7 : wpn.dmg > 45 ? 1.6 : wpn.weight > 1.5 ? 1.35 : 1.1;
    const own = shooter.isPlayer && game.fp;
    this.flash(origin, dir, fk, undefined, own ? 0 : 1);
    if (own && fk >= 0.3) this.fpFlash(fk);
    // focusing (held right click) tightens the spread
    // (in first person your own spread also blooms with movement and sustained fire)
    const spread = ((wpn.spread + (shooter.isPlayer ? 0 : 0.02)) * (1 - 0.55 * (shooter.focus || 0)) + (own ? shooter.extraSpread || 0 : 0)) * (own ? 1 - 0.6 * (game.bipod || 0) : 1) * (wpn.hipTight && shooter.isPlayer && (game.ads || 0) < 0.5 ? wpn.hipTight : 1);   // (rested on a bipod: tight)
    const arena = game.env.arena;
    for (let k = 0; k < wpn.pellets; k++) {
      if (arena) {
        // in the round: a cone around the barrel
        const r = Math.sqrt(Math.random()) * spread, th = Math.random() * Math.PI * 2;
        _s1.set(-dir.z, 0, dir.x); if (_s1.lengthSq() < 1e-6) _s1.set(1, 0, 0); _s1.normalize();
        _s2.crossVectors(dir, _s1);
        _d.copy(dir).addScaledVector(_s1, Math.cos(th) * r).addScaledVector(_s2, Math.sin(th) * r).normalize();
      } else {
        // side-on, spread is an angle in the plane: pellets fan out up/down, never in depth
        const a = Math.atan2(dir.y, dir.x) + (Math.random() - 0.5) * 2 * spread;
        _d.set(Math.cos(a), Math.sin(a), 0);
      }
      this.trace(shooter, origin, _d.clone(), wpn);
    }
  }

  // nearest character hit along a planar ray (bones are tested in the ray's own depth plane)
  hitChar(o, d, maxT, ignore) {
    let best = null;
    const arena = this.game.env.arena;
    for (const c of this.game.characters) {
      if (ignore.has(c) || c.removed || c.crewOf) continue;   // (sat in a car: found by the car's own crew test, hitCrew)
      const along = (c.pelvis.x - o.x) * d.x + (c.pelvis.y - o.y) * d.y + (arena ? (c.pelvis.z - o.z) * d.z : 0);
      if ((along < -1.5 || along > maxT + 1.5) && !c.severed.size) continue;
      const h = c.raycast(o, d, maxT, !arena);
      if (h && (!best || h.t < best.t)) best = h;
    }
    return best;
  }

  trace(shooter, origin, d, wpn) {
    const game = this.game;
    let o = origin.clone(), remaining = wpn.range, pen = wpn.pen, dmgScale = shooter.isPlayer ? 1 : 0.5;
    // what the round has left to push through things with: its weight and speed (damage), more for
    // one made to penetrate, a buckshot pellet next to nothing (see the wall below)
    let energy = wpn.dmg * (1 + 0.6 * (wpn.pen || 0)) * (wpn.pellets > 1 ? 0.45 : 1);
    const ignore = new Set([shooter]);
    let skipVeh = null;   // (through a window into a cab: that vehicle's behind it now)
    for (let hop = 0; hop < 7; hop++) {
      const envHit = game.env.raycast(o, d, remaining);
      let maxT = envHit ? envHit.t : remaining;
      // a vehicle in the way: the round goes into the metal and plastic (sparks, a ping, a dent)
      const vh = game.vehicles?.length ? game.hitVehicle(o, d, maxT, shooter, skipVeh) : null;
      // (whoever's sat in a car: seen through the glass, or a rifle round on through the door to them)
      if (game.hitCrew) {
        const pen = vh && (wpn.dmg || 0) >= 30 ? 1.6 : 0, cr = game.hitCrew(o, d, vh ? vh.t + pen : maxT, shooter?.seat || shooter?.carRef || null);
        if (cr) {
          this.addTracer(o, cr.point, shooter.isPlayer); cr.brain.crewHit(cr.m, cr.point, d);
          if (vh && cr.t > vh.t) { this.spark(vh.point, vh.normal); vh.veh.dent?.(vh.point, d, 0.01, 0.12); }
          return null;
        }
      }
      if (vh) maxT = vh.t;
      const best = this.hitChar(o, d, maxT, ignore);
      if (vh && !best) {
        this.addTracer(o, vh.point, shooter.isPlayer); this.flyby(o, vh.point, shooter, wpn);
        // a window: it goes, and the round's on into the cab (whoever's sat there)
        if (vh.veh.hitGlass?.(vh.point, d)) { skipVeh = vh.veh; remaining -= vh.t; if (remaining <= 0) return null; o = vh.point.clone().addScaledVector(d, 0.02); continue; }
        this.spark(vh.point, vh.normal);
        // into the body: the thunk of the sheet metal, and as often as not the whine of it glancing off,
        // now and then the ring of it striking something heavier
        const R = Math.random();
        game.audio.play('vhit', 0.9, vh.point.clone());
        if (R < 0.6) game.audio.play('ric', 0.8, vh.point.clone());
        else if (R < 0.66) game.audio.play('plate', 0.22, vh.point.clone());   // (the odd ring, quietly)
        vh.veh.hurt(wpn.dmg * (wpn.pellets > 1 ? 0.1 : 0.15) * (shooter.isPlayer ? 1 : 0.5));
        vh.veh.dent(vh.point, d, 0.012 + Math.min(0.03, wpn.dmg * 0.0004), 0.12);
        return null;
      }
      if (best) {
        this.addTracer(o, best.point, shooter.isPlayer); this.flyby(o, best.point, shooter, wpn);
        // close range shotgun pellets hit harder
        const dist = best.point.distanceTo(origin);
        const falloff = wpn.pellets > 1 ? Math.max(0.35, 1.25 - dist / 14) : 1;
        const res = best.char.applyHit(best, d, wpn, dmgScale * falloff);
        game.onHit?.(shooter, best.char, best, res);
        // the round going in: a wet slap, plus a crunch for a skull (shotgun pellets share one sound)
        if (!(wpn.pellets > 1) || !best.char._pelletSnd || performance.now() - best.char._pelletSnd > 40) {
          best.char._pelletSnd = performance.now();
          const hv = Math.min(1.1, 0.55 + wpn.dmg * dmgScale / 80) * (shooter.isPlayer || best.char.isPlayer ? 1 : 0.7);
          if (!res?.stopped) game.audio.hit('flesh', hv, best.point, best.char);
          if (best.bone.region === 'head' && !res?.stopped) game.audio.play('bone', hv * 0.9, best.point);
        }
        // off a helmet: the round skips away along its bounce and flies on (it can still find someone)
        if (res?.deflected) { ignore.add(best.char); remaining -= best.t; if (remaining <= 1) return best; o = best.point.clone().addScaledVector(res.deflected, 0.06); d = res.deflected.clone(); continue; }
        if (pen > 0 && !res?.stopped) { pen--; dmgScale *= 0.6; energy *= 0.6; ignore.add(best.char); remaining -= best.t; o = best.point.clone().addScaledVector(d, 0.05); continue; }
        return best;
      }
      _end.copy(o).addScaledVector(d, maxT);
      this.addTracer(o, _end, shooter.isPlayer); this.flyby(o, _end, shooter, wpn);
      // a window: the pane goes, the round hardly slowed
      if (envHit?.box?.glass) {
        game.fixtures?.shatter(envHit.box, _end.clone(), d, Math.min(3, 0.5 + wpn.dmg * (1 + 0.3 * (wpn.pen || 0)) / 60));
        remaining -= envHit.t; if (remaining <= 0) return null;
        o = _end.clone().addScaledVector(d, 0.03); energy *= 0.97;
        continue;
      }
      // a prop: paper, a pot burst and the round goes on; an extinguisher takes it (and goes off)
      if (envHit?.box?.prop) {
        if (game.fixtures?.hitProp(envHit.box, _end.clone(), d, shooter, Math.min(3, 0.6 + wpn.dmg * (1 + 0.3 * (wpn.pen || 0)) / 60))) { this.spark(_end, envHit.normal, 3, 0.6); return null; }
        remaining -= envHit.t; if (remaining <= 0) return null;
        o = _end.clone().addScaledVector(d, 0.03);
        continue;
      }
      if (envHit) {
        // a door: holed in and out, the wood round it worn and knocked out in splinters under sustained
        // fire (see Fixtures.doorHit); a gap already shot through it lets the round straight on
        if (envHit.box?.door && game.fixtures?.doorHit) {
          const r = game.fixtures.doorHit(envHit.box.door, _end, d, wpn.dmg * (1 + 0.3 * (wpn.pen || 0)));
          if (r === 'gap') { const tt = (envHit.tOut > envHit.t ? envHit.tOut : envHit.t + 0.1) + 0.01; remaining -= tt; if (remaining <= 0) return null; o = o.clone().addScaledVector(d, tt); continue; }
        }
        // a heavy enough round knocks a shut one swinging (the way it went), an open one rocks
        if (envHit.box?.door && game.fixtures?.shove) game.fixtures.shove(envHit.box.door, d, wpn.dmg * (1 + 0.3 * (wpn.pen || 0)) * (wpn.pellets > 1 ? wpn.pellets * 0.5 : 1));
        // a tree low down: the round knocks a chunk of it in (no hole, no crater: the chunk is the hole)
        const treeHit = (envHit.box?.tree || envHit.box?.wtree) && game.fixtures?.chipTree(envHit.box, _end, d, Math.max(0.4, wpn.dmg * (1 + 0.3 * (wpn.pen || 0)) / 35));
        // (no hole inside a crater: the crater is the holes)
        if (!treeHit && !game.damage?.inCrater(_end) && (!envHit.box || !game.damage || game.damage.flat(envHit.box))) game.blood.bulletHole(envHit, _end, game.damage?.tintOf(envHit.box));
        if (envHit.kind === 'floor' && game.deform?.on) game.deform.dent(_end.x, _end.z, 0.055, 0.035, 0.7);   // (a little hole kicked in the sand)
        if (treeHit) { /* (its bits flew in chipTree) */ } else if (game.damage) game.damage.impact(envHit, _end, d, wpn, _end.distanceTo(origin), shooter); else this.spark(_end, envHit.normal);   // (dust and chips, or sparks off metal)
        // every hit chips the surface; only some rounds glance off and go whining away: the
        // shallower the angle, the likelier (straight on, hardly ever; the ground's soft-ish), and
        // never more than one at a time
        // (a shotgun blast is one shot: its pellets share three chips at most, and one chance at a ricochet)
        const now = performance.now(), blast = wpn.pellets > 1;
        if (blast && now - (shooter._blastT || 0) > 40) { shooter._blastT = now; shooter._blastChips = 0; shooter._blastRic = false; }
        if (!blast || shooter._blastChips++ < 3) game.audio.play('chip', blast ? 0.5 : 0.8, _end);
        const graze = 1 - Math.abs(d.dot(envHit.normal));
        const chance = 1.2 * (0.03 + 0.55 * graze * graze * graze) * (envHit.normal.y > 0.7 ? 0.5 : 1) * (blast ? 1.2 : 1);   // (x1.2: a fifth more often)
        if (!(blast && shooter._blastRic)) {
          if (blast) shooter._blastRic = true;   // (the first pellet to hit a wall rolls for the whole blast)
          if (Math.random() < chance && !(now - (game._ricT || 0) < 450)) { game._ricT = now; game.audio.play('ric', 1, _end.clone()); }
        }
        // through it: a box the round has the push to get through (how much depends on what it's made
        // of and how far through it is along the round's path) is holed on the far side too, and the
        // round goes on, weaker, to hit whatever's behind it
        const B = envHit.box;
        if (B && B.resist < 5000 && envHit.tOut > envHit.t) {
          const thick = envHit.tOut - envHit.t, cost = thick * B.resist;
          if (energy > cost && graze < 0.92) {
            const frac = cost / energy;
            energy -= cost; dmgScale *= Math.max(0.1, 1 - frac);
            const ex = _end.clone().addScaledVector(d, thick);
            // (which face it comes out of)
            const dl = [ex.x - B.min.x, B.max.x - ex.x, ex.y - B.min.y, B.max.y - ex.y, ex.z - B.min.z, B.max.z - ex.z];
            let fi = 0; for (let i = 1; i < 6; i++) if (dl[i] < dl[fi]) fi = i;
            const en = new THREE.Vector3(fi === 0 ? -1 : fi === 1 ? 1 : 0, fi === 2 ? -1 : fi === 3 ? 1 : 0, fi === 4 ? -1 : fi === 5 ? 1 : 0);
            if (!game.damage?.inCrater(ex) && (!game.damage || game.damage.flat(B))) game.blood.bulletHole({ kind: 'box', normal: en, box: B }, ex, game.damage?.tintOf(B));
            if (game.damage) game.damage.impact({ box: B, normal: en }, ex, d.clone().negate(), { dmg: wpn.dmg * 0.6, pen: 0, pellets: wpn.pellets }); else this.spark(ex, en, 3, 0.7);
            game.onWallPierce?.(ex, en, d, B);
            if (!blast || shooter._blastChips < 4) game.audio.play('chip', 0.5, ex);
            remaining -= envHit.t + thick; if (remaining <= 0) return null;
            o = ex.addScaledVector(d, 0.01);
            continue;
          }
        }
      }
      return null;
    }
    return null;
  }

  // a round going past your head (anyone else's): the crack of it breaking the air, heard in the room
  // it's in, or now and then (and mostly from a handgun or a sub-gun's slower rounds) the whizz of it
  flyby(a, b, shooter, wpn) {
    const game = this.game, pl = game.player;
    if (!pl || shooter === pl || !pl.alive || wpn.pellets > 1 && Math.random() < 0.7) return;
    const E = pl.particles?.[0]?.p || pl.pelvis; if (!E) return;
    const ab = _s1.subVectors(b, a), L2 = ab.lengthSq(); if (L2 < 1) return;
    const t = ((E.x - a.x) * ab.x + (E.y - a.y) * ab.y + (E.z - a.z) * ab.z) / L2;
    if (t < 0.02 || t > 0.98) return;   // (it stopped short of you, or that was you it hit)
    const cp = _s2.copy(a).addScaledVector(ab, t), dist = cp.distanceTo(E);
    if (dist > 2.4) return;
    const now = performance.now(); if (now - (this._flyT || 0) < 55) return; this._flyT = now;
    const supersonic = ['ars', 'aks', 'rifles', 'semi', 'bolt', 'heavy', 'snipers'].includes(wpn.cat);
    const whiz = Math.random() < (supersonic ? 0.22 : 0.7);
    game.audio.flyby?.(cp.clone(), ab.clone().normalize(), whiz ? 'whiz' : 'crack', 1 - dist / 2.4);
  }
  addTracer(a, b, player, col) {
    if (this.tracers.length >= this.max) this.tracers.shift();
    this.tracers.push({ a: a.clone(), b: b.clone(), t: 0.07, c: col || (player ? [1, 0.85, 0.55] : [1, 0.45, 0.25]) });
  }

  spark(p, n, count = 6, speed = 1, life = 1) {
    // a hot flash where it struck (a glow with no motion, gone in a few hundredths of a second)
    // each shower its own size: most about as asked, some a few sparks, now and then a big spray
    const roll = Math.random(), size = roll < 0.25 ? 0.35 + roll * 1.6 : roll > 0.88 ? 1.6 + (roll - 0.88) * 12 : 0.75 + (roll - 0.25) * 0.8;
    count = Math.max(1, Math.round(count * size)); speed *= 0.8 + 0.25 * Math.sqrt(size); life *= 0.85 + 0.2 * Math.sqrt(size);
    this.pushSpark({ p: p.clone(), v: new THREE.Vector3(), t: 0.045, T: 0.045, flash: true });
    for (let i = 0; i < count; i++) {
      // flung out of the surface in a wide cone, most fast and low, a few hard and high
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      v.addScaledVector(n, 1.1 + Math.random() * 0.6).normalize();
      const sp = (4 + Math.random() * Math.random() * 12) * speed;
      const T = (0.07 + Math.random() * Math.random() * 0.28) * life;
      this.pushSpark({ p: p.clone().addScaledVector(n, 0.01), v: v.multiplyScalar(sp), t: T, T, prev: p.clone() });
    }
  }
  pushSpark(s) { if (this.sparks.length >= 399) this.sparks.shift(); this.sparks.push(s); }

  update(dt) {
    let n = 0;
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.t -= dt;
      if (t.t <= 0) { this.tracers.splice(i, 1); continue; }
    }
    for (const t of this.tracers) {
      const k = n * 6, f = t.t / 0.07;
      // tracer is a short streak travelling down the line
      const s0 = 1 - f, s1 = Math.min(1, s0 + 0.5);
      this.tracerPos[k] = t.a.x + (t.b.x - t.a.x) * s0; this.tracerPos[k + 1] = t.a.y + (t.b.y - t.a.y) * s0; this.tracerPos[k + 2] = t.a.z + (t.b.z - t.a.z) * s0;
      this.tracerPos[k + 3] = t.a.x + (t.b.x - t.a.x) * s1; this.tracerPos[k + 4] = t.a.y + (t.b.y - t.a.y) * s1; this.tracerPos[k + 5] = t.a.z + (t.b.z - t.a.z) * s1;
      for (let j = 0; j < 2; j++) { this.tracerCol[k + j * 3] = t.c[0] * f; this.tracerCol[k + j * 3 + 1] = t.c[1] * f; this.tracerCol[k + j * 3 + 2] = t.c[2] * f; }
      n++;
    }
    this.lines.geometry.setDrawRange(0, n * 2);
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.geometry.attributes.color.needsUpdate = true;
    for (const f of this.flashes) { if (f.t > 0) { f.t -= dt; f.l.intensity = f.t > 0 ? 14 * f.k * f.t / 0.07 : 0; } }
    if (this.fp.t > 0) { this.fp.t -= dt; if (this.fp.t <= 0) this.fp.g.visible = false; }
    for (const f of this.flashMeshes) { if (f.t > 0) { f.t -= dt; f.m.material.opacity = f.t > 0 ? Math.min(1, 1.6 * f.t / f.T) : 0; } }
    let s = 0, ln = 0;
    const env = this.game.env;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.t -= dt; if (sp.t <= 0) { this.sparks.splice(i, 1); continue; }
      if (sp.flash) continue;
      sp.v.multiplyScalar(Math.exp(-dt * 2.5)); sp.v.y -= 9.8 * dt;
      sp.p.addScaledVector(sp.v, dt);
      const fy = (env.terrain ? env.terrain.heightAt(sp.p.x, sp.p.z) : env.groundAt ? env.groundAt(sp.p.x, sp.p.z, sp.p.y + 0.05) : 0) + 0.005;
      if (sp.p.y < fy) { sp.p.y = fy; sp.v.y = Math.abs(sp.v.y) * 0.35; sp.v.x *= 0.6; sp.v.z *= 0.6; }
    }
    for (const sp of this.sparks) {
      const f = sp.t / sp.T;   // 1 fresh .. 0 gone
      // white-hot -> yellow -> orange -> out
      const r = 1, g = 0.35 + 0.6 * f, b = 0.08 + 0.75 * f * f * f, k = sp.flash ? 1 : Math.min(1, f * 1.6);
      this.sparkPos[s * 3] = sp.p.x; this.sparkPos[s * 3 + 1] = sp.p.y; this.sparkPos[s * 3 + 2] = sp.p.z;
      const gl = sp.flash ? 1.6 : 0.5;
      this.sparkCol[s * 3] = r * k * gl; this.sparkCol[s * 3 + 1] = g * k * gl; this.sparkCol[s * 3 + 2] = b * k * gl;
      this.sparkSize[s] = sp.flash ? 0.11 * (0.5 + f) : 0.022;
      s++;
      if (!sp.flash && ln < 399) {
        // the streak: its last 15 ms of travel (a fast one draws long, a slow one a dot)
        const L = 0.015, o = ln * 6;
        this.sparkLine[o] = sp.p.x; this.sparkLine[o + 1] = sp.p.y; this.sparkLine[o + 2] = sp.p.z;
        this.sparkLine[o + 3] = sp.p.x - sp.v.x * L; this.sparkLine[o + 4] = sp.p.y - sp.v.y * L; this.sparkLine[o + 5] = sp.p.z - sp.v.z * L;
        this.sparkLineCol[o] = 1.4 * k; this.sparkLineCol[o + 1] = (g + 0.2) * k; this.sparkLineCol[o + 2] = b * k;
        this.sparkLineCol[o + 3] = this.sparkLineCol[o + 4] = this.sparkLineCol[o + 5] = 0;
        ln++;
      }
    }
    const G = this.sparkPts.geometry; G.setDrawRange(0, s);
    G.attributes.position.needsUpdate = G.attributes.color.needsUpdate = G.attributes.size.needsUpdate = true;
    const LG = this.sparkLines.geometry; LG.setDrawRange(0, ln * 2);
    LG.attributes.position.needsUpdate = LG.attributes.color.needsUpdate = true;
  }
}

// muzzle-flash textures: soft, glowing fire shapes (a forward plume with side jets, a three-pronged
// burst, a fat blob, a streaky fan), each built from feathered streaks drawn three times: a wide
// blurred orange glow, a tighter yellow body and a white-hot core. The muzzle sits at 30% across.
const FLASH_SHAPES = [
  [[0, 1.0, 0.30], [Math.PI / 2, 0.36, 0.11, 0.16], [-Math.PI / 2, 0.36, 0.11, 0.16]],            // plume + side jets
  [[0, 0.75, 0.34], [Math.PI / 2, 0.3, 0.1, 0.14], [-Math.PI / 2, 0.3, 0.1, 0.14]],                // shorter, fatter
  [[-0.15, 0.62, 0.22], [1.95, 0.55, 0.22], [4.05, 0.58, 0.22]],                                   // three prongs
  [[0, 0.55, 0.5]],                                                                                 // blob
  [[0, 0.95, 0.3], [0.55, 0.6, 0.16], [-0.55, 0.6, 0.16], [1.0, 0.45, 0.12], [-1.0, 0.45, 0.12], [0.25, 0.8, 0.2], [-0.25, 0.8, 0.2]], // fan
  [[0, 1.0, 0.24], [0.35, 0.7, 0.18], [-0.35, 0.7, 0.18], [Math.PI / 2, 0.25, 0.1, 0.12], [-Math.PI / 2, 0.25, 0.1, 0.12]],          // spiky plume
];
// the muzzle seen end-on: a hot core with jagged rays all round
function makeStarTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), o = S / 2;
  g.globalCompositeOperation = 'lighter';
  let r = 7;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (const [blur, col, k] of [[10, 'rgba(255,95,10,0.35)', 1], [4, 'rgba(255,175,60,0.45)', 0.8], [1.5, 'rgba(255,245,200,0.6)', 0.55]]) {
    g.filter = `blur(${blur}px)`; g.fillStyle = col;
    const n = 11;
    g.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = i / (n * 2) * Math.PI * 2, rr = (i % 2 ? 0.16 : 0.32 + rnd() * 0.16) * S * k;
      const x = o + Math.cos(a) * rr, y = o + Math.sin(a) * rr;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.fill();
  }
  g.filter = 'blur(6px)';
  const gr = g.createRadialGradient(o, o, 0, o, o, S * 0.2);
  gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(o, o, S * 0.2, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeFlashTexture(v) {
  let r = v * 7919 + 104729;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const W = 320, Hh = 250, c = document.createElement('canvas');
  c.width = W; c.height = Hh;
  const g = c.getContext("2d"), ox = W * 0.3, oy = Hh / 2, U = W * 0.58;
  const lobes = FLASH_SHAPES[v % FLASH_SHAPES.length];
  // fixed streak layout per texture, re-drawn for every pass
  const streaks = [];
  for (const [a, len, wid, gap = 0] of lobes) {
    const n = 16;
    for (let j = 0; j < n; j++) {
      const aj = a + (rnd() - 0.5) * wid * 0.9;
      const d = (gap + (len - gap) * (0.2 + 0.6 * rnd())) * U;
      const rl = (len - gap) * U * (0.18 + 0.3 * rnd()), rw = wid * U * (0.12 + 0.2 * rnd());
      streaks.push([aj, d, rl, rw]);
    }
  }
  const pass = (blur, color, k) => {
    g.filter = `blur(${blur}px)`; g.fillStyle = color;
    for (const [a, d, rl, rw] of streaks) {
      g.beginPath();
      g.ellipse(ox + Math.cos(a) * d * k, oy + Math.sin(a) * d * k, rl * k, rw * k, a, 0, Math.PI * 2);
      g.fill();
    }
  };
  g.globalCompositeOperation = 'lighter';
  pass(14, 'rgba(255,95,10,0.16)', 1.08);
  pass(6, 'rgba(255,170,50,0.22)', 0.92);
  pass(2.5, 'rgba(255,240,190,0.3)', 0.7);
  // the hot spot at the muzzle
  g.filter = 'blur(4px)';
  const grd = g.createRadialGradient(ox, oy, 0, ox, oy, Hh * 0.16);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,240,180,0.7)'); grd.addColorStop(1, 'rgba(255,160,40,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(ox, oy, Hh * 0.16, 0, Math.PI * 2); g.fill();
  g.filter = 'none';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// each gun's own sound: the same every shot, different from every other gun. From what it is (the
// round it fires, how fast it cycles, how long its barrel is) and, for the rest, a fixed roll of the
// dice seeded by its name, so two rifles of the same kind still don't sound the same
export function gunVoice(w) {
  if (w._gv) return w._gv;
  let h = 2166136261; for (const ch of w.name || '') { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const r = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const dmg = w.dmg || 30, cyc = w.cd || 0.2, bl = w.len || 0.4;
  const big = cl((dmg - 30) / 40, -0.6, 1.2);   // (the round: bigger is deeper and fatter)
  return (w._gv = {
    lo: cl(1 - 0.18 * big, 0.75, 1.25) * (0.86 + 0.28 * r()),
    body: cl(1 + 0.2 * big, 0.8, 1.35) * (0.9 + 0.2 * r()),
    bright: (bl < 0.4 ? 1.12 : bl > 0.8 ? 0.86 : 1) * (0.78 + 0.44 * r()),   // (a short barrel barks brighter)
    snap: 0.85 + 0.35 * r(),
    len: (cyc < 0.08 ? 0.8 : cyc > 0.4 ? 1.15 : 1) * (0.8 + 0.4 * r()),
    tail: 0.8 + 0.45 * r(),
    bark: 420 + 1500 * r(), barkG: 0.25 + 0.35 * r(),
    mech: r() < 0.6 ? 2200 + 3000 * r() : 0, mechT: 0.01 + 0.04 * r(),   // (the action cycling, on some)
  });
}
