// The full arsenal: definitions, wheel categories, multi-part models, and hitscan fire.
// Every weapon lives in the screen plane: it can point anywhere around the shooter
// (ahead, behind, up, down) but never toward or away from the camera. Shots, beams,
// flames and projectiles all travel in that plane and connect with anyone they cross,
// whatever depth of the lane that person happens to be standing in.
import * as THREE from 'three';

// colours for model parts
const C = {
  K: 0x1d1f22, G: 0x3a3e44, M: 0x55595f, S: 0xb4b9bf, W: 0x6e4a2c, D: 0x3e2a1a, O: 0x4c5638, T: 0x8c7b58,
  R: 0xa3221c, Y: 0xd9b21f, P: 0xeeede6, B: 0x2a2018, C: 0x38d8ff, F: 0xff7a1a, L: 0x9aa0a6,
};
// model parts: ['b', w,h,len, x,y,z, col, rotX, glow] boxes, ['c', r,len, x,y,z, col, r2, tag] cylinders along +z
// (r2 = radius at the far end, for tapers; tag true = glowing, or a name), ['s', r, x,y,z, col, glow] spheres,
// ['spin', parts, x,y,z] a rotating sub-group. Units: metres; hand at the origin, +z is the muzzle/tip
// direction and +y is the top of the weapon.
const pistolBody = (col = 'K', slide = 0.19, h = 0.034) => [
  ['b', 0.03, h, slide, 0, 0.046, slide / 2 - 0.03, col],
  ['b', 0.027, 0.022, slide * 0.66, 0, 0.02, slide * 0.3, 'K'],
  ['b', 0.028, 0.1, 0.04, 0, -0.02, -0.004, 'K', -0.25],
  ['b', 0.006, 0.02, 0.035, 0, 0.004, 0.035, 'K'],
];

export const WEAPONS = {
  // ---------------------------------------------------------------- pistols
  pistol: { name: 'PISTOL', cat: 'pistols', dmg: 34, cd: 0.18, spread: 0.012, impulse: 5, sever: 0.12, range: 60, sound: 'pistol', shake: 0.12, len: 0.17,
    model: pistolBody() },
  silenced: { name: 'SILENCED PISTOL', cat: 'pistols', dmg: 30, cd: 0.2, spread: 0.008, impulse: 4.5, sever: 0.1, range: 60, sound: 'silenced', silenced: true, shake: 0.06, len: 0.31,
    model: [...pistolBody('G'), ['c', 0.019, 0.15, 0, 0.046, 0.235, 'K']] },
  deagle: { name: 'DESERT EAGLE', cat: 'pistols', dmg: 62, cd: 0.42, spread: 0.01, impulse: 9, pen: 1, sever: 0.35, range: 70, sound: 'magnum', shake: 0.3, len: 0.22, bash: 18,
    model: [['b', 0.034, 0.048, 0.26, 0, 0.05, 0.1, 'S'], ['b', 0.03, 0.026, 0.17, 0, 0.018, 0.05, 'M'], ['b', 0.032, 0.11, 0.046, 0, -0.024, -0.006, 'K', -0.22],
      ['b', 0.012, 0.012, 0.25, 0, 0.078, 0.1, 'S']] },
  automag: { name: 'AUTOMAG', cat: 'pistols', dmg: 40, cd: 0.1, auto: true, spread: 0.028, impulse: 7, pen: 1, sever: 0.25, range: 70, sound: 'magnum', shake: 0.22, len: 0.27, bash: 16,
    model: [['b', 0.03, 0.04, 0.31, 0, 0.048, 0.125, 'S'], ['b', 0.008, 0.012, 0.3, 0, 0.074, 0.125, 'L'], ['b', 0.027, 0.022, 0.14, 0, 0.02, 0.04, 'S'],
      ['b', 0.03, 0.105, 0.044, 0, -0.022, -0.006, 'K', -0.2]] },
  // a contact stun gun: jab it into someone. One zap, then it has to charge back up
  taser: { name: 'STUN GUN', cat: 'special', melee: true, blunt: true, stun: true, recharge: 3.0, dmg: 4, cd: 0.5, impulse: 1.5, sever: 0, len: 0.24, weight: 0.4, ai: [0.8, 1.2],
    model: [['b', 0.036, 0.05, 0.13, 0, 0.04, 0.05, 'Y'], ['b', 0.038, 0.054, 0.04, 0, 0.04, 0.13, 'K'], ['b', 0.03, 0.1, 0.042, 0, -0.02, -0.004, 'K', -0.25]] },

  // ---------------------------------------------------------------- sub-machine guns
  uzi: { name: 'UZI', cat: 'smgs', dmg: 13, cd: 0.065, auto: true, spread: 0.06, impulse: 2.6, range: 40, sound: 'smg', shake: 0.05, len: 0.2, burst: 6, bash: 15,
    model: [['b', 0.04, 0.065, 0.25, 0, 0.05, 0.06, 'K'], ['b', 0.026, 0.19, 0.036, 0, -0.06, 0.0, 'K'], ['c', 0.011, 0.06, 0, 0.055, 0.2, 'K'],
      ['b', 0.008, 0.012, 0.22, 0, 0.09, -0.03, 'M']] },
  smg: { name: 'SMG', cat: 'smgs', dmg: 16, cd: 0.08, auto: true, spread: 0.045, impulse: 2.8, range: 45, sound: 'smg', shake: 0.05, twoHanded: true, len: 0.27, burst: 5, bash: 16,
    model: [['b', 0.04, 0.056, 0.32, 0, 0.05, 0.08, 'K'], ['b', 0.046, 0.05, 0.12, 0, 0.044, 0.2, 'G'], ['b', 0.024, 0.13, 0.032, 0, -0.03, 0.12, 'K', 0.28],
      ['b', 0.028, 0.09, 0.04, 0, -0.015, -0.01, 'K', -0.2], ['b', 0.03, 0.05, 0.2, 0, 0.035, -0.18, 'K'], ['c', 0.01, 0.04, 0, 0.05, 0.255, 'K']] },
  ump: { name: 'UMP', cat: 'smgs', dmg: 20, cd: 0.1, auto: true, spread: 0.035, impulse: 3.2, range: 50, sound: 'smg', shake: 0.06, twoHanded: true, len: 0.29, burst: 5, bash: 17,
    model: [['b', 0.046, 0.07, 0.36, 0, 0.048, 0.09, 'G'], ['b', 0.03, 0.15, 0.04, 0, -0.04, 0.13, 'K'], ['b', 0.03, 0.1, 0.044, 0, -0.02, -0.01, 'G', -0.2],
      ['b', 0.02, 0.06, 0.22, 0, 0.04, -0.2, 'K'], ['c', 0.012, 0.05, 0, 0.05, 0.28, 'K'], ['b', 0.02, 0.02, 0.12, 0, 0.092, 0.07, 'K']] },
  cqb: { name: 'CQB', cat: 'smgs', dmg: 26, cd: 0.09, auto: true, spread: 0.03, impulse: 4, range: 55, sound: 'rifle', shake: 0.08, twoHanded: true, len: 0.38, burst: 4, bash: 18,
    model: [['b', 0.04, 0.06, 0.22, 0, 0.05, 0.04, 'K'], ['b', 0.05, 0.05, 0.16, 0, 0.05, 0.23, 'G'], ['c', 0.011, 0.08, 0, 0.05, 0.35, 'K'],
      ['b', 0.026, 0.12, 0.04, 0, -0.03, 0.08, 'K', 0.2], ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.01, 'K', -0.2], ['b', 0.034, 0.06, 0.15, 0, 0.04, -0.14, 'K'],
      ['b', 0.024, 0.03, 0.05, 0, 0.098, 0.06, 'K'], ['s', 0.006, 0, 0.1, 0.06, 'R', true]] },

  // ---------------------------------------------------------------- rifles
  m16: { name: 'M16', cat: 'rifles', dmg: 32, cd: 0.32, roundBurst: 3, burstGap: 0.06, spread: 0.012, impulse: 5.5, pen: 1, sever: 0.2, range: 80, sound: 'rifle', shake: 0.12, twoHanded: true, len: 0.64, bash: 22,
    model: [['b', 0.04, 0.065, 0.3, 0, 0.05, 0.05, 'K'], ['b', 0.014, 0.012, 0.11, 0, 0.0885, 0.04, 'K'], ['b', 0.046, 0.046, 0.2, 0, 0.05, 0.3, 'K'],
      ['c', 0.009, 0.24, 0, 0.05, 0.52, 'K'], ['b', 0.008, 0.03, 0.012, 0, 0.08, 0.5, 'K'], ['b', 0.026, 0.14, 0.04, 0, -0.04, 0.1, 'K', 0.3],
      ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.02, 'K', -0.2], ['b', 0.036, 0.075, 0.3, 0, 0.035, -0.25, 'K']] },
  ak47: { name: 'AK-47', cat: 'rifles', dmg: 35, cd: 0.11, auto: true, spread: 0.028, impulse: 6, pen: 1, sever: 0.25, range: 75, sound: 'rifle', shake: 0.14, twoHanded: true, len: 0.62, burst: 4, bash: 24,
    model: [['b', 0.042, 0.06, 0.3, 0, 0.05, 0.06, 'G'], ['b', 0.048, 0.05, 0.16, 0, 0.042, 0.29, 'W'], ['c', 0.012, 0.2, 0, 0.072, 0.31, 'G'],
      ['c', 0.009, 0.3, 0, 0.044, 0.47, 'K'], ['b', 0.03, 0.17, 0.045, 0, -0.06, 0.14, 'R', 0.55], ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.01, 'D', -0.2],
      ['b', 0.036, 0.07, 0.3, 0, 0.025, -0.24, 'W']] },
  aug: { name: 'STEYR AUG', cat: 'rifles', dmg: 30, cd: 0.09, auto: true, spread: 0.02, impulse: 5, pen: 1, sever: 0.2, range: 80, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.48, burst: 4, bash: 22,
    model: [['b', 0.055, 0.085, 0.5, 0, 0.04, 0.0, 'O'], ['c', 0.011, 0.2, 0, 0.05, 0.36, 'K'], ['c', 0.018, 0.16, 0, 0.13, 0.08, 'K'],
      ['b', 0.012, 0.04, 0.1, 0, 0.1, 0.08, 'O'], ['b', 0.026, 0.12, 0.04, 0, -0.06, -0.12, 'K', 0.15], ['b', 0.026, 0.08, 0.03, 0, -0.04, 0.16, 'O']] },
  l85: { name: 'L85', cat: 'rifles', dmg: 32, cd: 0.1, auto: true, spread: 0.016, impulse: 5.2, pen: 1, sever: 0.2, range: 85, sound: 'rifle', shake: 0.1, twoHanded: true, len: 0.52, burst: 4, bash: 22,
    model: [['b', 0.044, 0.07, 0.5, 0, 0.05, 0.02, 'K'], ['b', 0.05, 0.05, 0.14, 0, 0.045, 0.3, 'K'], ['c', 0.01, 0.14, 0, 0.05, 0.43, 'K'],
      ['c', 0.02, 0.14, 0, 0.12, 0.06, 'K'], ['b', 0.026, 0.13, 0.04, 0, -0.055, -0.14, 'K', 0.2], ['b', 0.028, 0.09, 0.04, 0, -0.02, 0.0, 'K', -0.2]] },

  // ---------------------------------------------------------------- shotguns
  shotgun: { name: 'SHOTGUN', cat: 'shotguns', dmg: 14, pellets: 9, cd: 0.75, spread: 0.075, impulse: 3.2, sever: 0.55, range: 30, sound: 'shotgun', shake: 0.35, twoHanded: true, len: 0.72, bash: 24, bashImpulse: 13, ai: [3, 6],
    model: [['b', 0.042, 0.06, 0.2, 0, 0.05, 0.04, 'K'], ['c', 0.014, 0.6, 0, 0.065, 0.42, 'K'], ['c', 0.013, 0.46, 0, 0.038, 0.34, 'G'],
      ['b', 0.05, 0.05, 0.16, 0, 0.036, 0.32, 'W'], ['b', 0.04, 0.08, 0.34, 0, 0.02, -0.22, 'W', 0.08]] },
  saiga: { name: 'SAIGA-12', cat: 'shotguns', dmg: 12, pellets: 8, cd: 0.22, spread: 0.08, impulse: 3, sever: 0.45, range: 28, sound: 'shotgun', shake: 0.3, twoHanded: true, len: 0.6, burst: 3, bash: 22, ai: [3, 6],
    model: [['b', 0.044, 0.065, 0.32, 0, 0.05, 0.06, 'K'], ['b', 0.05, 0.05, 0.14, 0, 0.045, 0.29, 'K'], ['c', 0.015, 0.26, 0, 0.055, 0.46, 'K'],
      ['b', 0.05, 0.13, 0.08, 0, -0.04, 0.14, 'K', 0.15], ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.01, 'K', -0.2], ['b', 0.034, 0.07, 0.28, 0, 0.03, -0.22, 'K']] },

  // ---------------------------------------------------------------- heavy
  m60: { name: 'M60', cat: 'heavy', dmg: 38, cd: 0.095, auto: true, spread: 0.04, impulse: 7, pen: 1, sever: 0.35, range: 80, sound: 'heavy', shake: 0.16, twoHanded: true, len: 0.86, burst: 8, bash: 28, bashImpulse: 15, weight: 1.6, ai: [5, 10],
    model: [['b', 0.06, 0.09, 0.4, 0, 0.05, 0.08, 'G'], ['c', 0.016, 0.46, 0, 0.05, 0.62, 'K'], ['b', 0.05, 0.06, 0.12, 0, 0.05, 0.34, 'K'],
      ['b', 0.07, 0.1, 0.1, 0.05, -0.02, 0.1, 'O'], ['b', 0.008, 0.16, 0.008, 0.02, -0.03, 0.7, 'K', -0.6], ['b', 0.008, 0.16, 0.008, -0.02, -0.03, 0.7, 'K', -0.6],
      ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.02, 'K', -0.2], ['b', 0.04, 0.08, 0.3, 0, 0.035, -0.26, 'G']] },
  minigun: { name: 'MINIGUN', cat: 'heavy', dmg: 24, cd: 0.04, auto: true, spinup: 0.65, spread: 0.05, impulse: 4.5, sever: 0.3, range: 70, sound: 'minigun', shake: 0.08, twoHanded: true, len: 0.78, burst: 20, bash: 30, bashImpulse: 16, weight: 2.0, ai: [5, 10],
    model: [['b', 0.1, 0.11, 0.26, 0, 0.04, 0.02, 'G'], ['b', 0.02, 0.07, 0.16, 0, 0.12, 0.04, 'K'], ['b', 0.1, 0.12, 0.14, 0.09, -0.04, 0.0, 'O'],
      ['spin', [['c', 0.012, 0.6, 0.028, 0, 0.3, 'K'], ['c', 0.012, 0.6, -0.028, 0, 0.3, 'K'], ['c', 0.012, 0.6, 0.014, 0.024, 0.3, 'K'], ['c', 0.012, 0.6, -0.014, 0.024, 0.3, 'K'],
        ['c', 0.012, 0.6, 0.014, -0.024, 0.3, 'K'], ['c', 0.012, 0.6, -0.014, -0.024, 0.3, 'K'], ['c', 0.05, 0.025, 0, 0, 0.45, 'M'], ['c', 0.05, 0.025, 0, 0, 0.15, 'M']], 0, 0.04, 0.15]] },
  railgun: { name: 'RAILGUN', cat: 'special', kind: 'beam', dmg: 150, cd: 1.5, spread: 0, impulse: 16, pen: 99, sever: 0.95, range: 120, sound: 'rail', shake: 0.45, twoHanded: true, len: 0.92, bash: 26, weight: 1.4, ai: [8, 14],
    model: [['b', 0.05, 0.08, 0.5, 0, 0.05, 0.12, 'G'], ['b', 0.02, 0.03, 0.62, 0, 0.065, 0.6, 'K'], ['b', 0.02, 0.03, 0.62, 0, 0.025, 0.6, 'K'],
      ['b', 0.012, 0.012, 0.5, 0, 0.045, 0.62, 'C', 0, true], ['c', 0.03, 0.02, 0, 0.045, 0.44, 'C', 0, true], ['c', 0.03, 0.02, 0, 0.045, 0.6, 'C', 0, true], ['c', 0.03, 0.02, 0, 0.045, 0.76, 'C', 0, true],
      ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.02, 'K', -0.2], ['b', 0.04, 0.08, 0.26, 0, 0.04, -0.22, 'G']] },
  flamegun: { name: 'FLAMEGUN', cat: 'heavy', kind: 'flame', dmg: 2, cd: 0.03, auto: true, spread: 0.12, impulse: 0.5, range: 12, sound: 'flame', shake: 0.02, twoHanded: true, len: 0.62, burst: 30, bash: 20, weight: 1.3, ai: [3, 7], maxFire: 9,
    model: [['b', 0.05, 0.07, 0.3, 0, 0.05, 0.08, 'O'], ['c', 0.016, 0.3, 0, 0.05, 0.38, 'K'], ['c', 0.026, 0.06, 0, 0.05, 0.56, 'M', 0.03],
      ['c', 0.055, 0.22, 0, -0.06, 0.14, 'R'], ['s', 0.008, 0, 0.03, 0.6, 'F', true], ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.02, 'K', -0.2], ['b', 0.034, 0.06, 0.22, 0, 0.04, -0.18, 'O']] },

  // ---------------------------------------------------------------- explosives
  rpg: { name: 'RPG', cat: 'explosives', kind: 'rocket', dmg: 0, cd: 1.8, spread: 0.01, impulse: 0, range: 60, sound: 'rocket', shake: 0.3, twoHanded: true, len: 0.72, bash: 24, weight: 1.4, ai: [7, 12], minFire: 3.2,
    model: [['c', 0.045, 1.0, 0, 0.08, 0.2, 'O'], ['c', 0.05, 0.08, 0, 0.08, -0.26, 'K', 0.07], ['c', 0.075, 0.16, 0, 0.08, 0.78, 'O', 0.012, 'warhead'],
      ['b', 0.028, 0.09, 0.04, 0, 0.0, 0.0, 'K', -0.2], ['b', 0.028, 0.08, 0.04, 0, 0.0, 0.28, 'K', 0.2], ['b', 0.02, 0.05, 0.05, 0.05, 0.13, 0.12, 'K']] },
  gl: { name: 'GRENADE LAUNCHER', cat: 'explosives', kind: 'grenade', dmg: 0, cd: 0.7, spread: 0.02, impulse: 0, range: 24, sound: 'gl', shake: 0.2, twoHanded: true, len: 0.46, bash: 20, weight: 1.2, ai: [3, 5.5], minFire: 2,
    model: [['c', 0.03, 0.3, 0, 0.06, 0.3, 'K'], ['c', 0.065, 0.13, 0, 0.04, 0.1, 'G'], ['b', 0.02, 0.03, 0.4, 0, 0.11, 0.2, 'K'],
      ['b', 0.028, 0.09, 0.04, 0, -0.02, -0.02, 'K', -0.2], ['b', 0.026, 0.08, 0.04, 0, 0.0, 0.3, 'K', 0.2], ['b', 0.034, 0.07, 0.24, 0, 0.04, -0.18, 'K']] },
  bomb: { name: 'SUICIDE BOMB', cat: 'explosives', kind: 'bomb', dmg: 0, cd: 2, impulse: 0, sound: 'beep', len: 0.12, noAI: true,
    model: [['b', 0.04, 0.07, 0.1, 0, 0.02, 0.04, 'K'], ['s', 0.014, 0, 0.06, 0.06, 'R', true], ['c', 0.004, 0.25, 0.01, -0.02, -0.12, 'R']] },

  // ---------------------------------------------------------------- melee
  bat: { name: 'BASEBALL BAT', cat: 'melee', melee: true, blunt: true, dmg: 26, cd: 0.9, impulse: 13, sever: 0, len: 0.86, weight: 1.15,
    model: [['c', 0.019, 0.86, 0, 0, 0.36, 'W', 0.036], ['c', 0.02, 0.2, 0, 0, 0.0, 'K'], ['c', 0.026, 0.02, 0, 0, -0.1, 'W']] },
  knife: { name: 'KNIFE', cat: 'melee', melee: true, dmg: 24, cd: 0.55, impulse: 3, sever: 0.18, len: 0.3, weight: 0.5,
    model: [['b', 0.022, 0.03, 0.12, 0, 0, 0.0, 'B'], ['b', 0.018, 0.045, 0.02, 0, 0, 0.065, 'M'], ['b', 0.006, 0.036, 0.18, 0, 0.004, 0.16, 'S'], ['b', 0.006, 0.02, 0.05, 0, 0.014, 0.265, 'S', 0.35]] },
  baton: { name: 'BATON', cat: 'melee', melee: true, blunt: true, dmg: 18, cd: 0.6, impulse: 9, sever: 0, len: 0.62, weight: 0.8,
    model: [['c', 0.018, 0.62, 0, 0, 0.24, 'K', 0.016], ['c', 0.013, 0.13, 0, -0.065, 0.06, 'K'], ['c', 0.02, 0.15, 0, 0, -0.02, 'G']] },
  axe: { name: 'AXE', cat: 'melee', melee: true, dmg: 42, cd: 1.2, impulse: 9, sever: 0.7, len: 0.8, weight: 1.6,
    model: [['c', 0.017, 0.8, 0, 0, 0.32, 'W'], ['b', 0.022, 0.07, 0.07, 0, -0.01, 0.66, 'M'], ['b', 0.008, 0.16, 0.13, 0, 0.09, 0.66, 'S'], ['b', 0.02, 0.05, 0.05, 0, -0.06, 0.66, 'M']] },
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

// fill in defaults so every def has the full set of fields the game reads
for (const [k, w] of Object.entries(WEAPONS)) {
  w.key = k;
  w.kind ??= w.melee ? 'melee' : 'bullet';
  w.pellets ??= 1; w.pen ??= 0; w.sever ??= 0; w.spread ??= 0.02; w.range ??= 60; w.shake ??= 0.1; w.auto ??= false;
  w.weight ??= 1;
  w.mesh = [0.05, 0.08, w.len]; // [2] = reach: muzzle / tip distance from the hand
  w.color ??= 0x222326;
}

export const CATEGORIES = [
  { id: 'pistols', label: 'PISTOLS', keys: ['pistol', 'silenced', 'deagle', 'automag'] },
  { id: 'smgs', label: 'SMGS', keys: ['uzi', 'smg', 'ump', 'cqb'] },
  { id: 'rifles', label: 'RIFLES', keys: ['m16', 'ak47', 'aug', 'l85'] },
  { id: 'shotguns', label: 'SHOTGUNS', keys: ['shotgun', 'saiga'] },
  { id: 'heavy', label: 'HEAVY', keys: ['m60', 'minigun', 'flamegun'] },
  { id: 'explosives', label: 'EXPLOSIVES', keys: ['rpg', 'gl', 'bomb'] },
  { id: 'melee', label: 'MELEE', keys: ['fists', 'bat', 'knife', 'baton', 'axe', 'urinal', 'urinal2', 'urinal3'] },
  { id: 'special', label: 'SPECIAL', keys: ['taser', 'railgun', 'jetpack'] },
];
// everything in experimental mode (the cracked urinal stages only exist by breaking one)
export const ALL_WEAPONS = CATEGORIES.flatMap(c => c.keys).filter(k => k !== 'urinal2' && k !== 'urinal3');
export const PLAYER_ARSENAL = ['pistol', 'shotgun', 'm16', 'knife', 'bat'];
export function pickupKey(def) { return def.key; }
export function weaponTag(w) {
  if (w.stun) return 'STUN · CONTACT, RECHARGES';
  if (w.kind === 'melee') return w.invisible ? 'BARE HANDS' : w.shatter ? 'BLUNT · BREAKABLE' : w.blunt ? 'BLUNT' : 'BLADE';
  return { beam: 'PIERCING BEAM', rocket: 'ROCKET', grenade: 'IMPACT GRENADES', flame: 'INCENDIARY', taser: 'STUN', bomb: 'DETONATOR', jetpack: 'HOLD W TO FLY' }[w.kind]
    || (w.spinup ? 'SPIN-UP' : w.roundBurst ? '3-ROUND BURST' : w.pellets > 1 ? (w.cd < 0.3 ? 'AUTO SCATTER' : 'SCATTER') : w.auto ? 'AUTOMATIC' : w.silenced ? 'SUPPRESSED' : 'SEMI-AUTO');
}

// enemy loadouts by kind, growing with the wave number
export function enemyLoadout(kind, wave) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  if (kind === 'drone') return pick(['pistol', 'pistol', 'silenced', 'knife', 'knife', 'bat', 'baton', 'uzi', ...(wave >= 3 ? ['deagle', 'automag', 'axe', 'urinal', 'taser'] : [])]);
  if (kind === 'enforcer') return pick(['smg', 'ump', 'm16', 'ak47', 'cqb', 'shotgun', ...(wave >= 4 ? ['aug', 'l85', 'saiga', 'taser'] : [])]);
  return pick(['axe', 'bat', 'baton', 'urinal', 'shotgun', ...(wave >= 4 ? ['m60', 'flamegun', 'gl'] : []), ...(wave >= 6 ? ['minigun', 'rpg', 'railgun'] : [])]);
}
// weapons lying around a wave-mode map: better stuff turns up in later waves
export function pickupLoadout(wave) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const pools = [
    [0, ['pistol', 'silenced', 'knife', 'bat', 'baton', 'uzi', 'urinal']],
    [2, ['deagle', 'automag', 'smg', 'ump', 'shotgun', 'axe', 'taser']],
    [3, ['m16', 'ak47', 'cqb', 'saiga']],
    [4, ['aug', 'l85', 'm60', 'flamegun', 'gl']],
    [6, ['minigun', 'rpg', 'railgun']],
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
function buildParts(g, parts) {
  for (const pt of parts) {
    let m;
    if (pt[0] === 'b') {
      const [, w, h, l, x, y, z, col, rx, glow] = pt;
      m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), partMat(col, glow));
      m.position.set(x, y, z); if (rx) m.rotation.x = rx;
    } else if (pt[0] === 'c') {
      const [, r, l, x, y, z, col, r2, tag] = pt;
      // CylinderGeometry runs along +y with radiusTop at +y; rotating +90° about x sends +y to +z
      m = new THREE.Mesh(new THREE.CylinderGeometry(r2 > 0 ? r2 : r, r, l, 14), partMat(col, tag === true));
      m.rotation.x = Math.PI / 2; m.position.set(x, y, z);
      if (typeof tag === 'string') m.name = tag;
    } else if (pt[0] === 's') {
      const [, r, x, y, z, col, glow] = pt;
      m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), partMat(col, glow));
      m.position.set(x, y, z);
    } else if (pt[0] === 'spin') {
      const [, sub, x, y, z] = pt;
      const sg = new THREE.Group(); sg.name = 'spin'; sg.position.set(x, y, z);
      buildParts(sg, sub);
      g.add(sg); continue;
    }
    m.castShadow = true;
    g.add(m);
  }
}
export function makeWeaponMesh(w) {
  const g = new THREE.Group();
  if (w.invisible || !w.model) return g;
  buildParts(g, w.model);
  g.userData.spin = g.getObjectByName('spin') || null;
  g.userData.warhead = g.getObjectByName('warhead') || null;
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
    // sparks for environment hits (tiny additive points)
    this.sparks = [];
    const sg = new THREE.BufferGeometry();
    this.sparkPos = new Float32Array(300 * 3);
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkPts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffd38a, size: 0.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparkPts.frustumCulled = false;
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
    game.audio.play(wpn.sound, shooter.isPlayer ? 1 : 0.55, origin);
    // (your own, right in front of the camera in first person, is drawn smaller)
    const fk = wpn.silenced ? 0.15 : wpn.pellets > 1 ? 1.7 : wpn.dmg > 45 ? 1.6 : wpn.weight > 1.5 ? 1.35 : 1.1;
    const own = shooter.isPlayer && game.fp;
    this.flash(origin, dir, fk, undefined, own ? 0 : 1);
    if (own && fk >= 0.3) this.fpFlash(fk);
    // focusing (held right click) tightens the spread
    // (in first person your own spread also blooms with movement and sustained fire)
    const spread = (wpn.spread + (shooter.isPlayer ? 0 : 0.02)) * (1 - 0.55 * (shooter.focus || 0)) + (own ? shooter.extraSpread || 0 : 0);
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
      if (ignore.has(c) || c.removed) continue;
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
    const ignore = new Set([shooter]);
    for (let hop = 0; hop < 4; hop++) {
      const envHit = game.env.raycast(o, d, remaining);
      const maxT = envHit ? envHit.t : remaining;
      const best = this.hitChar(o, d, maxT, ignore);
      if (best) {
        this.addTracer(o, best.point, shooter.isPlayer);
        // close range shotgun pellets hit harder
        const dist = best.point.distanceTo(origin);
        const falloff = wpn.pellets > 1 ? Math.max(0.35, 1.25 - dist / 14) : 1;
        const res = best.char.applyHit(best, d, wpn, dmgScale * falloff);
        game.onHit?.(shooter, best.char, best, res);
        // the round going in: a wet slap, plus a crunch for a skull (shotgun pellets share one sound)
        if (!(wpn.pellets > 1) || !best.char._pelletSnd || performance.now() - best.char._pelletSnd > 40) {
          best.char._pelletSnd = performance.now();
          const hv = Math.min(1.1, 0.55 + wpn.dmg * dmgScale / 80) * (shooter.isPlayer || best.char.isPlayer ? 1 : 0.7);
          game.audio.play('flesh', hv, best.point);
          if (best.bone.region === 'head') game.audio.play('bone', hv * 0.9, best.point);
        }
        if (pen > 0) { pen--; dmgScale *= 0.6; ignore.add(best.char); remaining -= best.t; o = best.point.clone().addScaledVector(d, 0.05); continue; }
        return best;
      }
      _end.copy(o).addScaledVector(d, maxT);
      this.addTracer(o, _end, shooter.isPlayer);
      if (envHit) {
        game.blood.bulletHole(envHit, _end);
        this.spark(_end, envHit.normal);
        game.audio.play('ric', 0.25, _end);
      }
      return null;
    }
    return null;
  }

  addTracer(a, b, player, col) {
    if (this.tracers.length >= this.max) this.tracers.shift();
    this.tracers.push({ a: a.clone(), b: b.clone(), t: 0.07, c: col || (player ? [1, 0.85, 0.55] : [1, 0.45, 0.25]) });
  }

  spark(p, n, count = 6, speed = 1) {
    for (let i = 0; i < count; i++) {
      if (this.sparks.length > 290) this.sparks.shift();
      this.sparks.push({ p: p.clone(), v: new THREE.Vector3(n.x + (Math.random() - 0.5) * 1.5, n.y + Math.random(), (n.z + (Math.random() - 0.5) * 1.5) * 0.3).multiplyScalar((3 + Math.random() * 3) * speed), t: 0.25 + Math.random() * 0.2 * speed });
    }
  }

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
    let s = 0;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.t -= dt; if (sp.t <= 0) { this.sparks.splice(i, 1); continue; }
      sp.v.y -= 9.8 * dt; sp.p.addScaledVector(sp.v, dt);
      if (sp.p.y < 0.01) { sp.p.y = 0.01; sp.v.y *= -0.3; }
    }
    for (const sp of this.sparks) { this.sparkPos[s * 3] = sp.p.x; this.sparkPos[s * 3 + 1] = sp.p.y; this.sparkPos[s * 3 + 2] = sp.p.z; s++; }
    this.sparkPts.geometry.setDrawRange(0, s);
    this.sparkPts.geometry.attributes.position.needsUpdate = true;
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
