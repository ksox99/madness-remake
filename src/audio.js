// Tiny procedural sound kit (WebAudio), no asset files needed.
// Blood's own sounds (sprays, squirts, splats and the wet layer of hits) can be switched off here.
const BLOOD_SOUNDS = true;   // blood you can hear (all recorded: see the blood_ takes)
// every sound play() knows, for the sound test room on the title screen
// recorded foley (assets/sfx/<name>.ogg), each one long take: where each sound in it starts, how
// long it runs, and its peak level (dB), so any one can be picked out and brought to a common level
const GLASS_BITS = [[0.81,0.42,-9.5],[1.23,0.15,-22.8],[1.42,0.15,-26.0],[12.12,0.4,-17.2],[14.03,0.26,-14.0],[15.22,0.42,-14.8],[15.88,0.52,-8.3],[16.86,1.05,-10.5],[18.20,0.28,-14.2],[18.61,0.15,-27.9],[20.48,0.55,-10.9],[3.01,0.15,-36.2],[9.58,0.15,-34.9]];
// the recorded engines: which takes, how the revs map onto them. idle: the loop; accel: the run-up read
// in grains at the point the revs are at (span: how far along it full revs reach; rate0/rateK: its
// pitch); coast: the lift-off wind-down, read the same way; catchT: how long the start takes to catch
const ATV_SND = { idle: 'atv_idle', accel: 'atv_accel', start: 'atv_start', stop: 'atv_stop', coast: null, catchT: 0.9, idleRate: 1, idleRise: 0.8, idleG: 0.95, accelG: 1.05, coastG: 0, span: 2.55, rate0: 0.94, rateK: 0.42, ref: 16, inside: 0.75, level: 1 };
const CAR_SND = { idle: 'car_idle', accel: 'car_accel', start: null, stop: null, coast: 'car_coast', catchT: 0, idleRate: 1, idleRise: 0.9, idleG: 1.0, accelG: 1.0, coastG: 1.1, span: 3.45, rate0: 0.9, rateK: 0.45, coastSpan: 3.6, coastRate0: 0.85, coastRateK: 0.3, ref: 18, inside: 0.6, level: 1.25, loadK: 0.25 };
const TRUCK_SND = { ...CAR_SND, idleRate: 0.86, rate0: 0.8, rateK: 0.4, coastRate0: 0.76, level: 1.4 };
// one set of recordings, many engines: each sort of vehicle plays them at its own pitch (a small car
// buzzes, a muscle car or a log truck growls low), brightness (tone: how much top end gets through)
// and loudness, and its tyres hum at their own size. base: which recordings (car, truck, quad)
const VOICES = {
  sedan: [1, 1, 1], taxi: [1.02, 1, 1], police: [1.06, 1.08, 1.1], wagon: [0.96, 0.95, 1], hatch: [1.14, 1.1, 0.9],
  coupe: [1.12, 1.25, 1.05], convert: [1.08, 1.2, 1], micro: [1.34, 1.25, 0.75, 'car', 0.8], suv: [0.9, 0.9, 1.1, 'car', 1.15],
  muscle: [0.72, 0.8, 1.55, 'car', 1.1], van: [0.88, 0.85, 1.05, 'car', 1.1], jeep: [0.84, 0.9, 1.15, 'car', 1.15],
  oldsedan: [0.9, 0.7, 1.1], limo: [0.84, 0.85, 0.85, 'car', 1.1], cruiser: [0.8, 0.85, 1.2, 'car', 1.2],
  ranger: [0.86, 0.9, 1.15, 'car', 1.15], box: [0.95, 0.9, 1.2, 'truck', 1.35], minibus: [0.98, 0.8, 1.15, 'truck', 1.25],
  hauler: [0.8, 0.75, 1.55, 'truck', 1.5], sports: [1.2, 1.4, 1.3, 'car', 1.0], ambulance: [0.92, 0.88, 1.2, 'truck', 1.3], hearse: [0.8, 0.8, 1.0, 'car', 1.1], rally: [1.25, 1.35, 1.2, 'car', 0.95],
  lowrider: [0.78, 0.7, 1.3, 'car', 1.1], icecream: [1.0, 0.85, 1.0, 'truck', 1.2], swat: [0.74, 0.8, 1.45, 'truck', 1.45], safari: [0.82, 0.85, 1.2, 'car', 1.2], keivan: [1.38, 1.25, 0.7, 'car', 0.8], truck: [1, 1, 1, 'truck', 1.3], technical: [0.97, 1, 1.05, 'truck', 1.3],
  quad: [1, 1, 1, 'atv', 0.8], tuktuk: [1.22, 1.15, 0.85, 'atv', 0.7], scooter: [1.45, 1.35, 0.7, 'atv', 0.6],
};
const _vo = {};
export function engineVoice(kind) {
  if (_vo[kind]) return _vo[kind];
  const [pitch, tone, lvl, base = 'car', tyre = 1] = VOICES[kind] || [1, 1, 1], B = base === 'atv' ? ATV_SND : base === 'truck' ? TRUCK_SND : CAR_SND;
  return (_vo[kind] = { ...B, base, pitch, tone, tyre, level: B.level * lvl });
}
// (and no two quite alike: each one a shade off the next, from its id)
const detune = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return 1 + ((h >>> 0) % 1000 / 1000 - 0.5) * 0.07; };
const SFX_SEGS = {
  handbrake: [[0.0, 0.495, -8.8]],
  vcasing: [[0.0,0.772,-2.5],[0.852,0.542,-1.7],[1.474,1.2,-1.6],[2.754,0.522,-3.0],[3.356,0.542,-3.1],[3.978,0.612,-3.3],[4.67,0.572,-1.9],[5.322,0.592,-1.0],[5.994,0.652,-1.8],[6.726,1.012,-3.7],[7.818,0.972,-2.5],[8.87,0.892,-2.5],[9.842,0.992,-3.0],[10.914,1.142,-2.5],[12.136,0.802,-2.4],[13.018,0.772,-2.5],[13.87,0.482,-2.9]],
  crack: [[0.0,0.492,-2.4],[0.572,0.362,-1.9],[1.014,0.692,-1.0],[1.786,0.442,-2.3],[2.308,0.442,-3.2],[2.83,0.422,-1.4],[3.332,0.432,-1.8],[3.844,0.422,-2.8],[4.346,0.412,-2.2],[4.838,0.442,-1.3],[5.36,0.442,-1.8],[5.882,0.402,-2.4],[6.364,0.382,-2.8],[6.826,0.472,-2.1],[7.378,0.412,-1.7],[7.87,0.412,-1.9],[8.362,0.422,-2.1],[8.864,0.422,-1.4],[9.366,0.422,-2.6],[9.868,0.382,-2.7],[10.33,0.402,-2.1],[10.812,0.402,-2.4]],
  vhit: [[0.0,0.422,-10.4],[0.502,0.462,-4.8],[1.044,0.392,-7.0],[1.516,0.392,-1.2],[1.988,0.442,-3.3],[2.51,0.472,-4.0],[3.062,0.392,-12.7],[3.534,0.482,-9.0],[4.096,0.402,-10.4],[4.578,0.392,-5.3],[5.05,0.42,-4.3],[5.55,0.522,-7.8],[6.152,0.442,-2.8],[6.674,0.362,-3.7],[7.116,0.412,-9.1],[7.608,0.382,-5.9],[8.07,0.372,-10.7],[8.522,0.342,-4.9],[8.944,0.352,-12.7],[9.376,0.352,-4.7],[9.808,0.372,-1.1],[10.26,0.372,-10.8],[10.712,0.402,-1.0],[11.194,0.362,-8.6],[11.636,0.372,-6.9],[12.088,0.392,-7.2],[12.56,0.462,-1.4],[13.102,0.362,-12.2],[13.544,0.362,-9.8],[13.986,0.412,-5.6],[14.478,0.432,-5.0],[14.99,0.382,-7.2],[15.452,0.442,-9.3],[15.974,0.452,-3.8],[16.506,0.372,-11.4],[16.958,0.392,-5.3],[17.43,0.392,-10.4],[17.903,0.412,-5.1],[18.395,0.432,-7.3],[18.907,0.392,-6.7],[19.379,0.362,-12.0],[19.821,0.342,-12.9],[20.243,0.372,-10.0]],
  crash_l: [[0.0,1.092,-12.4],[1.172,0.752,-13.4],[2.004,0.682,-15.5],[2.766,1.882,-2.6],[4.728,2.2,-10.4],[7.008,0.902,-9.1],[7.99,2.2,-6.0],[10.27,0.992,-9.0],[11.342,1.142,-5.3],[12.564,0.922,-8.6],[13.566,1.222,-1.0]],
  crash_m: [[0.0,0.712,-12.8],[0.792,0.672,-13.3],[1.544,0.562,-15.4],[2.186,0.952,-14.0],[3.218,0.882,-2.7],[4.18,1.742,-10.1],[6.002,0.812,-7.8],[6.894,1.772,-11.0],[8.746,0.722,-11.5],[9.548,0.672,-8.9],[10.3,0.622,-13.6],[11.002,1.01,-6.8],[12.092,0.862,-9.1],[13.034,0.952,-9.0],[14.066,0.722,-8.9],[14.868,0.942,-4.9],[15.89,0.832,-8.6],[16.802,0.982,-1.0]],
  crash_h: [[0.0,1.832,-4.4],[1.912,1.802,-1.8],[3.794,1.912,-3.1],[5.786,1.902,-4.9],[7.768,3.2,-10.4],[11.048,1.572,-2.0],[12.7,2.062,-3.2],[14.842,1.962,-6.0],[16.884,2.852,-3.5],[19.816,2.312,-3.1],[22.208,1.862,-4.0],[24.15,3.2,-3.7],[27.43,2.852,-2.3],[30.362,2.172,-6.7],[32.614,2.162,-1.7],[34.856,1.562,-1.0],[36.498,3.2,-1.8]],
  creak: [[0,3.55,-1]],
  skid_dirt: [[0,1.65,-1]],
  skid_hard: [[0,5.6,-1]],
  atv_idle: [[0, 5, -13]], atv_accel: [[0, 2.95, -16]], atv_start: [[0, 2.2, -17]], atv_stop: [[0, 2.36, -20]],
  car_idle: [[0, 6.0, -10]], car_accel: [[0, 3.85, -10]], car_coast: [[0, 4.3, -10]],
  chute_open: [[0, 9, -0.5]], chute_flap: [[0, 11.9, -0.8]], wind: [[0, 11.4, -3.0]],
  handling_pistol: [[0.036,0.14,-16.0],[0.161,0.14,-19.1],[0.316,0.135,-30.5],[0.441,0.14,-31.8],[0.691,0.125,-32.7],[1.366,0.14,-16.3],[1.491,0.145,-14.1],[1.621,0.2,-17.4],[1.806,0.105,-15.9],[1.941,0.105,-24.4],[2.136,0.155,-18.1],[2.276,0.12,-8.6],[3.441,0.14,-25.5],[3.716,0.165,-31.4],[4.361,0.14,-8.9],[4.486,0.085,-8.8]],
  handling_holster: [[0.291,0.395,-16.4],[0.671,0.315,-20.2],[0.971,0.145,-23.8],[1.101,0.235,-9.9],[1.321,0.125,-8.3],[2.151,0.14,-34.7],[2.276,0.14,-29.7],[2.401,0.17,-30.4],[2.556,0.335,-12.4],[2.881,0.155,-21.0],[3.021,0.28,-8.3],[3.286,0.22,-17.7],[3.491,0.3,-28.9],[4.346,0.21,-36.2],[4.541,0.14,-8.8],[4.666,0.165,-13.0],[4.816,0.185,-18.9],[4.986,0.14,-24.6],[5.111,0.15,-21.8],[5.246,0.14,-15.8],[5.371,0.345,-15.4],[7.011,0.285,-35.3]],
  handling_stock: [[0.036,0.08,-20.4],[0.316,0.145,-25.9],[0.446,0.14,-11.8],[0.571,0.115,-25.4],[0.906,0.14,-17.7],[1.031,0.08,-17.3]],
  cloth: [[0.076,0.27,-27.8],[0.331,0.34,-26.4],[0.656,0.28,-23.9],[0.921,0.285,-24.5],[1.191,0.47,-25.6],[1.646,0.57,-22.8],[2.201,0.56,-21.6]],
  casings_soft: [[0.121,0.18,-9.9],[0.286,0.17,-8.7],[0.641,0.19,-26.8],[0.816,0.19,-9.9],[1.181,0.195,-31.5],[1.381,0.205,-6.7],[1.656,0.16,-23.9],[1.836,0.195,-13.2],[2.121,0.085,-14.7],[2.301,0.12,-13.8],[2.466,0.17,-10.5],[2.621,0.18,-8.0],[2.941,0.205,-10.4],[3.301,0.185,-12.8],[3.476,0.085,-12.4],[3.661,0.215,-22.5],[4.036,0.09,-11.3],[4.191,0.165,-23.2],[4.441,0.08,-7.6],[4.741,0.17,-6.9],[4.896,0.17,-10.1],[5.051,0.105,-31.0],[5.281,0.08,-9.6],[5.461,0.17,-28.2],[5.616,0.175,-26.8]],
  casings_hard: [[0.636,0.18,-26.0],[0.911,0.22,-32.7],[1.116,0.145,-17.5],[1.311,0.18,-30.0],[1.506,0.19,-37.1],[1.681,0.23,-33.9],[3.451,0.21,-31.6],[3.701,0.175,-36.1],[3.861,0.205,-45.9],[4.051,0.41,-31.6],[4.761,0.275,-24.4],[5.141,0.23,-37.5],[5.356,0.175,-42.9],[5.526,0.215,-45.5],[5.731,0.26,-43.0],[5.976,0.55,-44.0],[6.601,0.22,-27.0],[6.911,0.22,-32.7],[7.116,0.25,-38.9],[7.351,0.34,-31.9],[7.676,0.22,-29.2],[7.911,0.21,-31.6],[8.111,0.34,-37.9],[8.436,0.49,-44.2],[8.911,0.715,-16.8],[10.741,0.24,-24.0],[10.966,0.17,-25.3],[11.121,0.225,-26.6],[11.351,0.19,-34.6],[11.526,0.405,-42.2],[12.351,0.22,-31.6],[12.556,0.26,-38.1],[12.801,0.18,-44.6],[14.251,0.415,-43.4],[14.991,0.21,-34.2],[15.221,0.19,-40.0],[15.396,0.17,-38.2],[15.551,0.295,-32.5],[16.986,0.19,-45.8],[17.221,0.225,-29.5],[17.511,0.24,-39.4],[17.736,0.23,-28.7],[17.951,0.17,-33.9],[18.106,0.255,-39.9],[18.346,0.255,-27.8],[18.601,0.185,-38.7],[18.771,0.285,-41.8],[19.041,0.23,-19.6],[19.286,0.28,-16.3],[19.556,0.175,-25.0],[19.716,0.28,-31.4],[19.981,0.42,-37.8],[20.396,0.37,-23.0],[20.786,0.2,-45.2],[20.971,0.185,-38.9],[21.141,0.58,-42.8],[22.731,0.2,-26.6],[22.916,0.17,-20.8],[23.071,0.22,-24.2],[23.276,0.185,-27.2],[23.446,0.71,-24.7],[25.681,0.185,-21.6],[25.916,0.185,-34.9],[26.101,0.31,-39.6],[27.506,0.24,-25.2],[27.731,0.175,-32.5],[27.891,0.21,-41.5],[28.086,0.225,-43.4],[28.676,0.165,-23.2],[28.836,0.17,-33.1],[29.151,0.17,-35.1],[29.306,0.48,-41.9],[30.436,0.21,-23.8],[30.666,0.185,-29.1],[30.876,0.19,-39.2],[31.051,0.31,-37.8],[32.216,0.21,-25.4],[32.521,0.195,-34.3],[34.496,0.165,-26.9],[34.671,0.3,-33.7],[34.986,0.245,-40.2],[36.001,0.17,-28.6],[36.156,0.22,-28.6],[36.361,0.17,-36.5],[36.516,0.17,-27.7],[36.671,0.17,-30.7],[36.891,0.24,-29.6],[37.131,0.225,-36.4],[37.341,0.175,-29.8],[37.501,0.22,-38.4],[37.706,0.295,-33.3],[37.986,0.21,-33.3],[38.181,0.17,-34.6],[38.336,0.3,-34.3],[38.621,0.175,-35.7],[38.781,0.285,-31.4],[39.051,0.205,-36.0],[39.241,0.175,-41.8],[39.401,0.18,-42.8],[39.566,0.17,-28.8],[39.721,0.255,-34.2],[39.961,0.205,-31.4],[40.151,0.27,-32.2],[40.416,0.185,-22.1],[40.586,0.17,-32.0],[40.741,0.21,-38.7],[40.936,0.355,-37.4],[42.506,0.195,-34.8],[42.686,0.28,-36.1],[42.951,0.185,-46.0],[43.121,0.205,-37.0],[43.311,0.18,-30.1],[43.476,0.23,-35.6],[43.691,0.205,-39.9],[43.881,0.185,-43.3],[44.051,0.175,-31.9],[44.211,0.205,-34.7],[44.401,0.2,-28.2],[44.586,0.305,-40.9],[44.876,0.295,-35.1],[45.156,0.27,-36.7],[45.411,0.43,-33.5],[45.826,0.235,-29.3],[46.051,0.33,-35.4],[46.366,0.17,-42.4],[46.521,0.195,-44.7]],
  // a shotgun hull: the whole recording as it is, from the second hit on, or just the first hit
  casings_shell: [[0,1.69,-6.7],[0.53,1.14,-6.7],[0.15,0.37,-6.8]],   // (the first is the whole file, start to end)
  // a shotgun's tube being fed (each file whole): the first shell of a reload, and every one after it
  shotgun_first: [[0, 0.53, 0.5]],
  // a round off a plate carrier: three recorded dings (a hit plate, a hammer on steel, a clang)
  armor_ding: [[0, 0.638, -0.5], [0.788, 1.0, 0], [2.022, 1.2, -0.7]],
  // a pane going: the big breaks out of a take of glass being smashed (its smaller bits, the pieces
  // landing and crunching, are GLASS_BITS, out of the same take)
  glass: [[0.10,0.85,-0.5],[2.27,0.6,-4.4],[3.53,0.9,-3.5],[5.40,0.75,-0.7],[6.87,1.4,1.0],[8.81,0.9,0.1],[10.28,0.45,-1.2],[10.95,0.7,-3.8],[12.85,0.8,-1.5],[14.65,0.65,-1.0],[19.46,0.45,-6.1]],
  shotgun_next: [[0, 0.83, 0.6]],
  bolt: [[0, 0.88, -1.5]],              // a bolt worked, up-back-forward-down (whole)
  garand_ping: [[0, 1.18, 0]],
  // blood, each in two kinds: hard (concrete, tile, wood, stone) and cloth (carpet, sand, grass, snow).
  // drips, splashes and short spurts are single hits cut out of their takes; long spurts and pours
  // are looped (the longest steady stretch of each); pools are stretches of wet movement. (The third
  // number is each piece's loudest tenth of a second plus 12 dB, so they all come out alike, but
  // never under its peak less 10 dB, so a sharp one isn't pushed into clipping)
  blood_drip_hard: [[14.92,0.22,-23.8],[17.64,0.21,-25.2],[18.93,0.27,-19.4],[19.23,0.25,-21.7],[21.17,0.42,-23.2],[23.74,0.23,-20.8],[27.84,0.33,-12.8],[28.16,0.32,-28.1],[32.08,0.17,-20.3],[32.38,0.29,-11.0],[35.19,0.18,-18.8],[35.64,0.32,-11.0],[35.95,0.33,-14.8],[36.27,0.38,-23.7]],
  blood_drip_cloth: [[4.15,0.28,-18.1],[5.24,0.2,-19.6],[8.44,0.38,-27.5],[9.22,0.4,-29.8],[9.93,0.31,-26.1],[11.09,0.13,-12.7],[13.12,0.25,-20.6],[13.42,0.4,-26.2],[14.03,0.42,-11.4],[15.66,0.42,-26.0],[16.21,0.4,-20.4],[17.48,0.42,-31.6],[17.93,0.25,-14.7],[18.81,0.35,-21.5],[20.85,0.36,-25.0],[21.56,0.42,-27.0],[23.24,0.38,-19.8],[24.97,0.42,-18.5],[26.41,0.38,-21.8]],
  blood_splash_hard: [[3.41,0.36,-23.6],[3.76,0.25,-13.8],[4.59,0.14,-26.3],[4.95,0.38,-8.2],[6.25,0.29,-14.2],[8.62,0.5,-18.5],[9.78,0.36,-23.6],[10.98,0.64,-14.9],[12.29,0.48,-12.4],[12.76,0.22,-16.2],[13.64,0.38,-17.0],[14.01,0.29,-13.5],[16.8,0.4,-18.7],[17.19,0.4,-18.0],[17.64,0.22,-24.9],[17.99,0.45,-17.9],[18.43,0.25,-13.3],[19.28,0.59,-9.9],[19.87,0.24,-30.3]],
  blood_splash_cloth: [[0.25,0.42,-16.4],[1.33,0.44,-14.6],[2.4,0.43,-16.2],[4.46,0.46,-6.8],[4.91,0.45,-29.7],[5.49,0.55,-7.0],[6.67,0.47,-9.7],[7.78,0.34,-14.0],[10.16,0.17,-16.9],[10.94,0.13,-28.8],[11.32,0.33,-10.5],[11.69,0.31,-29.1],[15.89,0.39,-10.8]],
  blood_spurt_short_hard: [[0.17,0.24,-16.8],[0.74,0.16,-18.6],[1.52,0.26,-9.1],[2.14,0.27,-14.9],[2.59,0.29,-15.3],[3.19,0.22,-3.6],[3.57,0.16,-21.1],[4.16,0.22,-15.4],[5.18,0.23,-9.5],[5.6,0.23,-17.7],[6.16,0.21,-6.3],[7.2,0.08,-16.7],[7.7,0.29,-13.5],[8.15,0.25,-15.4],[8.79,0.33,-8.9],[9.23,0.26,-18.2],[9.48,0.18,-19.2],[9.65,0.18,-15.2],[9.82,0.32,-5.7],[10.35,0.22,-11.3],[10.79,0.18,-11.6],[10.96,0.17,-8.5],[11.73,0.19,-5.1],[12.11,0.1,-20.7]],
  blood_spurt_short_cloth: [[0.43,0.34,-13.4],[1.54,0.24,-9.2],[2.48,0.28,-17.6],[3.26,0.17,-23.7],[4.16,0.44,-17.5],[4.93,0.34,-18.5],[5.32,0.19,-16.6],[5.5,0.39,-16.8],[5.97,0.2,-15.0],[9.5,0.23,-10.9],[10.13,0.2,-8.8],[10.58,0.21,-18.6],[12.34,0.33,-14.5],[12.68,0.34,-13.9],[13.56,0.31,-14.1],[13.93,0.25,-13.6],[16.02,0.36,-15.8],[16.37,0.3,-18.2],[17.02,0.26,-21.5],[19.19,0.18,-13.9],[20.35,0.28,-13.5],[20.62,0.31,-14.2],[20.92,0.47,-9.6],[21.45,0.17,-21.0]],
  blood_spurt_long_hard: [[0.21,5.0,-8.4],[12.23,4.28,-8.6]],
  blood_spurt_long_cloth: [[0.51,0.81,-7.0],[3.07,3.05,-3.9],[8.52,1.14,-8.1]],
  blood_pour_hard: [[0.4,2.19,-11.0],[2.94,18.8,-11.3],[22.75,1.14,-18.9],[24.92,1.19,-19.7],[29.19,1.45,-15.8]],
  blood_pour_cloth: [[0.17,7.09,-11.0],[8.1,0.9,-22.7],[9.41,1.68,-12.9],[11.42,1.99,-18.1],[15.4,1.68,-14.8]],
  blood_pool_hard: [[2.39,1.16,-15.3],[6.24,2.16,-19.2],[9.38,0.85,-18.0],[12.69,2.56,-15.1],[17.83,2.73,-13.6],[22.11,6.49,-8.8]],
  blood_pool_cloth: [[2.32,5.08,-11.5],[7.79,1.38,-13.0],[12.29,3.09,-8.6],[15.69,1.61,-11.4],[18.85,4.9,-10.7],[25.1,3.99,-13.2]],
  // footsteps, one take per ground (each step cut out of it): concrete, grass, carpet, wood, snow, sand
  step_concrete: [[0.01,0.13,-1.0],[0.31,0.12,-8.8],[0.86,0.35,-18.1],[1.21,0.16,-9.6],[2.56,0.13,-15.3],[3.29,0.27,-15.0],[3.66,0.22,-17.1],[5.09,0.38,-14.0],[5.65,0.28,-14.4],[5.96,0.16,-14.1],[7.54,0.14,-12.4],[7.87,0.22,-12.4],[8.34,0.26,-12.7],[11.47,0.22,-14.6],[11.77,0.22,-9.7],[12.24,0.34,-16.1],[12.69,0.16,-10.2],[14.62,0.3,-10.2],[15.66,0.33,-13.0],[15.98,0.18,-5.4],[18.18,0.17,-3.4],[18.87,0.17,-13.1],[19.2,0.27,-14.2],[19.52,0.11,-9.5]],
  step_grass: [[1.65,0.34,-26.6],[2.04,0.34,-21.0],[2.68,0.34,-25.9],[3.32,0.34,-10.3],[3.81,0.34,-25.8],[5.83,0.31,-1.0],[6.76,0.34,-20.4],[12.49,0.34,-18.7],[13.33,0.34,-24.7],[13.87,0.34,-22.4],[15.56,0.34,-24.9],[16.41,0.34,-23.3],[18.42,0.34,-22.8],[21.35,0.34,-18.5],[22.11,0.34,-25.7],[22.84,0.34,-23.1],[23.53,0.34,-20.4],[23.97,0.34,-23.7],[24.55,0.34,-21.8],[25.03,0.34,-25.2],[25.41,0.34,-21.8],[25.86,0.34,-21.7],[26.39,0.34,-21.8],[26.89,0.34,-20.0],[27.74,0.3,-17.3],[28.04,0.31,-14.9],[28.35,0.34,-12.1],[28.91,0.34,-7.1]],
  step_carpet: [[1.84,0.22,-12.2],[2.3,0.31,-9.2],[2.87,0.16,-11.6],[3.36,0.18,-12.8],[5.54,0.3,-1.6],[6.56,0.17,-6.0],[7.09,0.19,-10.9],[8.14,0.23,-10.8],[8.65,0.21,-7.4],[9.18,0.23,-4.2],[9.62,0.23,-11.0],[10.18,0.22,-5.5],[10.72,0.18,-9.6],[11.79,0.29,-5.9],[12.3,0.23,-4.3],[13.36,0.24,-9.0],[13.81,0.47,-12.1],[14.88,0.29,-7.0],[15.17,0.27,-11.2],[15.92,0.16,-8.9],[16.95,0.38,-2.8],[17.84,0.26,-7.8],[21.4,0.28,-3.2],[23.31,0.23,-2.7],[25.16,0.29,-9.1],[27.09,0.24,-1.1],[28.88,0.2,-1.0],[30.72,0.23,-3.0]],
  step_wood: [[0.86,0.17,-7.1],[1.58,0.16,-14.8],[3.06,0.25,-13.7],[3.35,0.14,-18.1],[4.29,0.19,-17.0],[4.62,0.15,-14.0],[7.76,0.12,-15.7],[8.74,0.12,-10.1],[9.45,0.15,-17.9],[11.65,0.11,-4.5],[15.23,0.15,-13.1],[16.71,0.15,-17.8],[17.93,0.15,-7.3],[19.2,0.14,-14.6],[20.46,0.14,-11.3],[21.77,0.15,-12.2],[23.42,0.13,-5.0],[24.07,0.14,-7.4],[24.74,0.14,-9.4],[25.4,0.13,-5.4],[26.05,0.11,-6.4],[26.72,0.12,-4.6],[27.07,0.18,-10.5],[28.08,0.12,-4.9],[28.73,0.13,-9.6],[35.56,0.23,-17.7],[37.94,0.14,-1.0]],
  step_snow: [[1.5,0.23,-6.6],[1.72,0.22,-7.8],[2.99,0.23,-7.8],[4.16,0.35,-6.4],[5.55,0.25,-6.4],[11.34,0.23,-4.2],[12.95,0.17,-7.2],[14.18,0.25,-6.6],[16.54,0.28,-5.7],[17.75,0.23,-5.0],[19.06,0.23,-8.6],[19.56,0.2,-6.7],[19.81,0.13,-4.7],[21.08,0.11,-1.0],[21.92,0.23,-7.7],[22.3,0.11,-7.7],[24.26,0.13,-2.7],[25.44,0.13,-4.6],[29.86,0.12,-1.0],[30.81,0.17,-6.5],[32.02,0.21,-8.4],[32.53,0.11,-4.5],[34.0,0.14,-4.4],[34.99,0.13,-3.8],[36.5,0.36,-8.5],[38.16,0.21,-6.3],[39.12,0.1,-3.8],[40.1,0.16,-6.1]],
  step_sand: [[0.83,0.23,-5.2],[1.05,0.23,-10.3],[1.27,0.36,-5.5],[1.62,0.19,-16.2],[2.47,0.32,-5.7],[2.78,0.24,-5.4],[3.01,0.47,-10.0],[3.54,0.47,-5.9],[4.59,0.47,-8.6],[5.13,0.27,-1.0],[5.39,0.25,-12.2],[5.63,0.38,-4.6],[6.0,0.47,-7.0],[6.51,0.47,-10.7],[7.0,0.47,-10.5],[7.51,0.23,-14.4],[7.73,0.47,-12.1],[8.44,0.34,-12.3],[8.77,0.47,-13.2],[10.14,0.47,-14.8],[10.64,0.47,-13.4],[11.97,0.47,-14.0]],          // an M1 Garand throwing out its empty clip (whole)
  // wading through shallow water (each a slosh cut out of the take), and swimming strokes
  step_water: [[0.24,0.36,-13.2],[0.94,0.34,-11.5],[1.12,0.36,-11.5],[1.46,0.34,-20.0],[2.56,0.34,-16.1],[2.88,0.34,-17.8]],
  swim: [[0.62,0.62,-6.0],[1.4,0.52,-17.2],[2.3,0.58,-12.4]],
  // groans (each file whole): someone down for good. (Levelled like the blood: loudest tenth of a
  // second plus 12 dB, but never under the peak less 10)
  groan1: [[0, 9.86, -10.0]],
  groan2: [[0, 9.93, -9.6]],
  groan3: [[0, 15.62, -12.7]],
  groan4: [[0, 7.47, -9.4]],
  groan5: [[0, 11.71, -14.2]],
  groan6: [[0, 11.58, -10.7]],
  groan7: [[0, 5.93, -13.7]],
  groan8: [[0, 8.0, -6.7]],
  groan9: [[0, 18.14, -12.8]],
  groan10: [[0, 10.75, -18.3]],
  groan11: [[0, 11.86, -9.5]],
  groan12: [[0, 9.91, -17.4]],
  groan13: [[0, 14.71, -11.8]],
  groan14: [[0, 7.83, -11.6]],
  groan15: [[0, 19.33, -11.7]],
  groan16: [[0, 10.19, -5.7]],
  groan17: [[0, 9.98, -7.9]],
  groan18: [[0, 5.37, -8.6]],
  groan19: [[0, 6.49, -11.8]],
  groan20: [[0, 14.45, -16.0]],
  groan21: [[0, 16.8, -11.3]],
};
// the mix: each sound's level trim (dB), set by measuring its loudest tenth of a second through the
// whole chain and bringing it to its kind's level: guns about -9 dB, hits -13, a ricochet beside you
// -20, handling -22, casings and gear quieter still, running steps -24
const TRIM = { pistol: -0.8, silenced: 7.5, supp_p: 2, supp_r: 0.5, magnum: -2.2, smg: 0.7, minigun: 2.1, shotgun: -2.5, gl: 2.5, flame: 6.7, ignite: -0.5, zap: 2.8, bolt: 17.4, magout: 10.2, magin: 8.3, rack: 11.4, dry: 14.7, switch: 8.5, spin: 19.3, aim: 3.4, unaim: 9.7, gear: 6.3, chip: -5.0, swing: 0.8, slash: 3.0, stab: -0.9, thud: -8.4, smack: -6.7, bone: -7.0, flesh: -0.7, gib: -4.9, grind: -6.3, ric: -11.3, footrun: 7.6, jet: 2.2, slam: -7.2, explode: -0.5, shatter: -0.7, beep: 10.0, heart: -2.8, shell: 11.8, shellfirst: 17.8, shellnext: 21.5, ping: 7.4, splat: 15.1, squirt: 26.6, gush: 21.0, drip: 9.9, footwalk: 4.6, splash: 13.8, spurt: 13.3, pool: 9.3, groan: 7.4 };
const SOFT = new Set(['bodyfall', 'groan', 'splash', 'drip', 'spurt', 'pool', 'footrun', 'footwalk', 'gear', 'aim', 'unaim', 'magout', 'magin', 'rack', 'shell', 'dry', 'switch', 'spin', 'bolt', 'heart', 'beep', 'shellfirst', 'shellnext', 'ping']);
const GUN_SET = new Set(['pistol', 'silenced', 'supp_p', 'supp_r', 'magnum', 'heavy', 'rifle', 'smg', 'minigun', 'shotgun', 'rail', 'rocket', 'gl', 'zap']);   // (gunfire: never re-pitched)
// the mixer's channels (the options menu's volume sliders): which one each sound belongs to
const CAT_OF = {};
for (const [cat, names] of Object.entries({
  gun: [...GUN_SET],
  boom: ['explode', 'slam', 'crash'],
  gore: ['bodyfall', 'swing', 'slash', 'stab', 'thud', 'impact', 'splat', 'flesh', 'smack', 'bone', 'gib', 'grind', 'plate'],
  blood: ['splash', 'drip', 'spurt', 'pool'],
  handling: ['magout', 'magin', 'rack', 'bolt', 'ping', 'shell', 'shellfirst', 'shellnext', 'dry', 'switch', 'spin', 'aim', 'unaim'],
  foley: ['gear', 'heart'],
  steps: ['footrun', 'footwalk'],
  voice: ['groan'],
  world: ['ric', 'chip', 'beep', 'ignite', 'jet', 'shatter', 'glassbits', 'glassstep', 'vhit'],
})) for (const n of names) CAT_OF[n] = cat;
export const MIX_CHANNELS = [['master', 'MASTER'], ['gun', 'GUNFIRE'], ['boom', 'EXPLOSIONS'], ['gore', 'HITS'], ['blood', 'BLOOD'], ['handling', 'WEAPON HANDLING'], ['foley', 'GEAR'], ['steps', 'FOOTSTEPS'], ['voice', 'VOICES'], ['casings', 'CASINGS'], ['world', 'WORLD (RICOCHETS, GLASS)'], ['wind', 'WIND'], ['amb', 'AMBIENCE']];
// how loud a sound is from this far away (1 at a metre, about half at a metre plus 'reach', then
// falling away steeply: roughly what a real sound does, which loses 6 dB each time the distance doubles)
const falloff = (d, reach) => 1 / (1 + Math.pow(Math.max(0, d - 1) / reach, 1.7));
const BLOOD_REACH = 2;   // blood is quiet: it's gone within a few metres (see falloff)
const BLOOD_SET = new Set(['splash', 'drip', 'spurt', 'pool']);
const gr = (g) => g === 'cloth' ? 'cloth' : 'hard';   // (a blood sound's ground)
const STEP_GROUNDS = new Set(['concrete', 'grass', 'carpet', 'wood', 'snow', 'sand', 'water']);
const STEP_GAIN = { water: 0.7, concrete: 0.51, grass: 0.51, wood: 1.57, snow: 0.42, sand: 0.3 };   // (every ground as loud as carpet to the ear: measured through an A-weighting, since the bright crunch of sand and grass sounds far louder than the same energy in a thud)
const RIC_COUNT = 14;
const GROAN_COUNT = 21;   // assets/sfx/groan1.ogg .. groan21.ogg   // assets/sfx/ric01.ogg .. ric14.ogg
export const SOUND_LIST = {
  'GUNS': ['pistol', 'silenced', 'supp_p', 'supp_r', 'magnum', 'heavy', 'rifle', 'smg', 'minigun', 'shotgun', 'rail', 'rocket', 'gl', 'flame', 'ignite', 'zap'],
  'HANDLING': ['magout', 'magin', 'rack', 'bolt', 'ping', 'shell', 'shellfirst', 'shellnext', 'dry', 'switch', 'spin', 'aim', 'unaim', 'gear'],
  'MELEE & HITS': ['chip', 'swing', 'slash', 'stab', 'thud', 'bodyfall', 'impact', 'smack', 'bone', 'flesh', 'gib', 'grind', 'plate'],
  'VOICES': ['groan'],
  'BLOOD': ['splash', 'drip', 'spurt', 'pool'].flatMap(k => [k + ':hard', k + ':cloth']).concat(['loop:spurt:hard', 'loop:spurt:cloth', 'loop:pour:hard', 'loop:pour:cloth']),
  'RICOCHETS (ric picks one at random; the numbers are each recording)': ['ric', ...Array.from({ length: 14 }, (_, i) => 'ric:' + i)],
  'WORLD': ['footrun', 'jet', 'slam', 'crash', 'explode', 'shatter', 'glassbits', 'glassstep', 'beep', 'heart'],
  'VEHICLES & ROUNDS GOING PAST': ['vhit', 'crash:l', 'crash:m', 'crash:h', 'flyby:crack', 'flyby:whiz', 'casing:car'],
};
// a running sound per car (its tyres, engine, scrape, horn): each one stamped whenever it's looked up,
// so one nothing's kept up (a car gone some way that didn't stop its sounds) can be found and hushed
class LiveMap extends Map {
  constructor(a) { super(); this.a = a; }
  get(k) { const e = super.get(k); if (e) e._t = this.a.ctx?.currentTime ?? 0; return e; }
  set(k, e) { if (e) e._t = this.a.ctx?.currentTime ?? 0; return super.set(k, e); }
}
export class Audio {
  constructor() {
    this.ctx = null; this.listener = null;
    // the mixer: each channel's slider (0..1.5, 1 = as mixed), remembered
    this.mix = Object.assign({ master: 1, gun: 1, boom: 1, gore: 1, blood: 0.7, handling: 1, foley: 1, steps: 1, voice: 1, casings: 1, world: 1, wind: 1, amb: 1 }, JSON.parse(localStorage.getItem('bleedout.mix') || '{}'));
  }
  // a slider's gain: squared, so the travel feels even to the ear (half way is about -12 dB)
  mixGain(ch) { const v = this.mix[ch] ?? 1; return v * v; }
  setMix(ch, v) {
    this.mix[ch] = v; localStorage.setItem('bleedout.mix', JSON.stringify(this.mix));
    if (ch === 'master' && this.mvol) this.mvol.gain.setTargetAtTime(this.mixGain('master'), this.ctx.currentTime, 0.02);
    if (ch === 'wind' && this.wind) { this.wind.lv = -1; this.setWind(this.windRaw || 0); }
  }
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.loadSamples();   // (the recorded ones start loading straight away)
      const c = this.ctx;
      // every sound that starts is kept track of until it ends, so a new game can stop whatever the
      // last one left ringing (a groan runs twenty seconds; see hushAll)
      this.live = new Set();
      for (const k of ['createBufferSource', 'createOscillator']) {
        const make = c[k].bind(c);
        c[k] = () => {
          const n = make(), st = n.start.bind(n), live = this.live;
          n.start = (...a) => { live.add(n); n.addEventListener('ended', () => live.delete(n)); return st(...a); };
          return n;
        };
      }
      // everything ends up here: straight out, or (bodycam) through a cheap body mic (see setBodycam)
      this.out = c.createGain();
      this.final = c.createGain();
      // (and a safety limiter last of all, so a sharp click from a recording never clips)
      const lim = c.createDynamicsCompressor(); lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
      this.mvol = c.createGain(); this.mvol.gain.value = this.mixGain('master');   // (the master slider)
      this.final.connect(this.mvol); this.mvol.connect(lim); lim.connect(c.destination);   // (the very end: everything you hear passes here)
      this.dry = c.createGain(); this.out.connect(this.dry);
      // (the clean mix gets a gentle leveller of its own: the body mic's squash is what had brought the quiet
      // things up, a reload, a lighter, a drag on a cigarette, and without it they were lost under the rest)
      { const dc = c.createDynamicsCompressor(); dc.threshold.value = -30; dc.knee.value = 12; dc.ratio.value = 3.5; dc.attack.value = 0.012; dc.release.value = 0.18;
        const dm = c.createGain(); dm.gain.value = 1.35; this.dry.connect(dc); dc.connect(dm); dm.connect(this.final); }
      // sound effects: master -> drive (soft-clipping saturation, the crunch) -> a fast, hard
      // compressor (the punch: everything slams up loud and the transient pokes through) -> out
      this.master = c.createGain(); this.master.gain.value = 1.0; this.mainMaster = this.master;
      this.drive = c.createWaveShaper(); this.drive.curve = this.satCurve(2.2); this.drive.oversample = '2x';
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -16; this.comp.knee.value = 6; this.comp.ratio.value = 6; this.comp.attack.value = 0.003; this.comp.release.value = 0.12;
      this.post = c.createGain(); this.post.gain.value = 1.15;
      // the bed: everything but your own gunfire goes through it, and it ducks under each shot (see duck)
      this.bed = c.createGain(); this.bed.connect(this.out);
      this.master.connect(this.drive); this.drive.connect(this.comp); this.comp.connect(this.post); this.post.connect(this.bed);
      // your own gunfire: the same punch and crunch on a chain of its own that joins after the bed,
      // so it stays full while everything else drops under it
      this.gunMaster = c.createGain();
      const gd = c.createWaveShaper(); gd.curve = this.drive.curve; gd.oversample = '2x';
      const gc = c.createDynamicsCompressor(); gc.threshold.value = -16; gc.knee.value = 6; gc.ratio.value = 6; gc.attack.value = 0.003; gc.release.value = 0.12;
      const gp = c.createGain(); gp.gain.value = 1.15;
      this.gunMaster.connect(gd); gd.connect(gc); gc.connect(gp); gp.connect(this.out);
      this.gunGrit = c.createWaveShaper(); this.gunGrit.curve = this.satCurve(9); this.gunGrit.connect(this.gunMaster);
      // the quiet things (footsteps, gear, handling) skip the drive and the squash: they don't want the
      // punch, and their levels then mean what they say
      this.soft = c.createGain(); this.soft.gain.value = 1; this.soft.connect(this.bed);
      // a harder-driven distortion send for gore and bone
      this.grit = c.createWaveShaper(); this.grit.curve = this.satCurve(9); this.grit.connect(this.master);
      // room reverb bus, shared by sound effects and music: convolver -> darkening lowpass -> out
      this.verb = c.createConvolver();
      this.verbLP = c.createBiquadFilter(); this.verbLP.type = 'lowpass'; this.verbLP.frequency.value = 6500;
      this.verbOut = c.createGain(); this.verbOut.gain.value = 1;
      this.verb.connect(this.verbLP); this.verbLP.connect(this.verbOut); this.verbOut.connect(this.out);
      this.sfxSend = c.createGain(); this.sfxSend.gain.value = 0.3; this.master.connect(this.sfxSend); this.gunMaster.connect(this.sfxSend); this.sfxSend.connect(this.verb);
      // music: its own dry bus plus a send into the same room
      this.musicBus = c.createGain(); this.musicBus.gain.value = 1; this.musicBus.connect(this.bed);
      this.musicSend = c.createGain(); this.musicSend.gain.value = 0.35; this.musicBus.connect(this.musicSend); this.musicSend.connect(this.verb);
      this.setRoom(this.roomSize || { hx: 28, height: 5 });
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // the body mic: thin (no lows, no highs, a honky middle), clipped, squashed flat by a brutal
      // compressor
      this.camIn = c.createGain(); this.camIn.gain.value = 0; this.out.connect(this.camIn);
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 280; hp.Q.value = 0.9;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600; lp.Q.value = 1.1;
      const mid = c.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1700; mid.gain.value = 5; mid.Q.value = 0.8;
      // (gently: a hard clip and a brutal squash dragged every quiet sound up as loud as a gunshot,
      // so nothing faded with distance and footsteps roared; this keeps the tone and the grit, and
      // lets quiet things stay quiet)
      const clip = c.createWaveShaper(); clip.curve = this.satCurve(2.2); clip.oversample = '2x';
      const sq = c.createDynamicsCompressor(); sq.threshold.value = -24; sq.knee.value = 8; sq.ratio.value = 5; sq.attack.value = 0.012;   /* (a slower attack: the crack of a shot gets through before it clamps, the beds stay down) */ sq.release.value = 0.15;
      const mk = c.createGain(); mk.gain.value = 0.68;   // (level-matched to the clean mix: the mid boost, the saturation and the squash all add loudness)
      this.camIn.connect(hp); hp.connect(mid); mid.connect(lp); lp.connect(clip); clip.connect(sq); sq.connect(mk); mk.connect(this.final);
      this.camOut = mk;
      // sounds out in the world (see spatial()) come in on their own bus: through the mic they get its
      // tone, but skip its clipper and compressor, which would squash a far-off one up as loud as a
      // close one and wipe out the distance
      this.world = c.createGain();
      this.wDry = c.createGain(); this.wDry.gain.value = 1; this.world.connect(this.wDry); this.wDry.connect(this.final);
      this.wCam = c.createGain(); this.wCam.gain.value = 0; this.world.connect(this.wCam);
      const whp = c.createBiquadFilter(); whp.type = 'highpass'; whp.frequency.value = 280; whp.Q.value = 0.9;
      const wmid = c.createBiquadFilter(); wmid.type = 'peaking'; wmid.frequency.value = 1700; wmid.gain.value = 6; wmid.Q.value = 0.8;
      const wlp = c.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 3600; wlp.Q.value = 1.1;
      const wsat = c.createWaveShaper(); wsat.curve = this.satCurve(1.5);   // (only a little grit)
      this.wCam.connect(whp); whp.connect(wmid); wmid.connect(wlp); wlp.connect(wsat); wsat.connect(this.final); this.wOut = wsat;
      const wv = c.createGain(); wv.gain.value = 0.12; this.world.connect(wv); wv.connect(this.verb);   // (a little of the room)

    } catch { this.ctx = null; }
  }
  setRate(r) { this.rate = r; }
  // your death: a thin ringing in the ears rises slowly as the world sinks away under it (the
  // ringing goes in past everything else, so nothing ducks or squashes it); then it all cuts dead
  deathStart(T = 6) {
    if (!this.ctx) return;
    this.deathReset();
    const c = this.ctx, t = c.currentTime, g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + T * 0.3); g.gain.linearRampToValueAtTime(0.06, t + T);
    const oscs = [6150, 6172, 3075].map((f, i) => {
      const o = c.createOscillator(); o.frequency.value = f;
      const k = c.createGain(); k.gain.value = i === 2 ? 0.25 : 0.5; o.connect(k); k.connect(g); o.start(t); return o;
    });
    g.connect(this.mvol);
    this.final.gain.cancelScheduledValues(t); this.final.gain.setValueAtTime(1, t); this.final.gain.linearRampToValueAtTime(0.4, t + T);
    this.ring = { g, oscs };
  }
  deathCut() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.final.gain.cancelScheduledValues(t); this.final.gain.setValueAtTime(0, t);
    if (this.ring) { this.ring.g.gain.cancelScheduledValues(t); this.ring.g.gain.setValueAtTime(0, t); }
  }
  // a new game (or back to the title): everything the last one was still playing stops dead
  hushAll() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const n of this.live || []) if (!n.keep) { try { n.stop(t); } catch {} this.live.delete(n); }
    this.movers = [];
    this.bleedTick(true);
    // (anything cached that held what was just stopped is dropped, so it's built afresh next time)
    if (this.skyV) { for (const v of this.skyV.values()) try { v.g?.disconnect(); } catch {} this.skyV.clear(); }
    if (this.chuteSnd) { try { this.chuteSnd.out.disconnect(); } catch {} this.chuteSnd = null; }
  }
  // the bodies cleared away (experimental mode): anything still groaning stops, the rest plays on
  hushVoices() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const n of this.live || []) if (n.voice) { try { n.stop(t); } catch {} this.live.delete(n); }
  }
  deathReset() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.ring) { for (const o of this.ring.oscs) try { o.stop(); } catch {} this.ring.g.disconnect(); this.ring = null; }
    this.final.gain.cancelScheduledValues(t); this.final.gain.setValueAtTime(1, t);
  }
  // bodycam sound on/off: a quick crossfade between the clean mix and the body mic
  setBodycam(on) {
    if (!this.ctx || !this.camIn || this._cam === on) return;
    this._cam = on;
    const t = this.ctx.currentTime;
    this.dry.gain.setTargetAtTime(on ? 0 : 1, t, 0.04);
    this.camIn.gain.setTargetAtTime(on ? 1 : 0, t, 0.04);
    this.wDry?.gain.setTargetAtTime(on ? 0 : 1, t, 0.04);
    this.wCam?.gain.setTargetAtTime(on ? 1 : 0, t, 0.04);
  }

  satCurve(k) {
    const n = 2048, c = new Float32Array(n), norm = Math.tanh(k);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / norm; }
    return c;
  }
  // A new room: synthesize an impulse response sized to it. Bigger, taller halls ring longer and wetter.
  setRoom({ hx, height, outdoor }) {
    this.roomSize = { hx, height, outdoor };
    if (!this.ctx) return;
    const c = this.ctx, sr = c.sampleRate;
    const size = Math.min(1, Math.max(0, (hx - 20) / 26 * 0.7 + (height - 4) / 4 * 0.3));
    const T = outdoor ? 0.45 : 0.55 + size * 0.9;                      // RT60-ish decay, seconds (kept short: a dry mix)
    const len = Math.floor(sr * (T + 0.15)), pre = Math.floor(sr * (0.012 + size * 0.02));
    const ir = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / sr;
        // noise tail, getting duller as it decays (concrete eats the highs)
        const a = 0.25 + 0.7 * Math.min(1, t / T);
        lp += (Math.random() * 2 - 1 - lp) * (1 - a * 0.9);
        d[i] = lp * Math.pow(0.001, t / T);
      }
      // a few discrete early reflections off the walls, floor and ceiling
      for (let k = 0; k < 7; k++) {
        const t = 0.008 + Math.random() * (0.03 + size * 0.07), i = pre + Math.floor(t * sr);
        if (i < len) d[i] += (Math.random() < 0.5 ? -1 : 1) * (0.5 - k * 0.05);
      }
    }
    this.verb.buffer = ir;
    this.roomWet = (0.75 + size * 0.5) * (outdoor ? 0.16 : 0.5);   // outside: only a faint slap back off the trees and walls
    this.setEnclosure(1, true);
  }
  // How open the space around the listener is (0 = cramped under a catwalk, 1 = open hall):
  // cramped spots get a drier, darker tail
  setEnclosure(open, now) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, tc = now ? 0.01 : 0.35;
    this.verbOut.gain.setTargetAtTime((this.roomWet || 1) * (0.5 + 0.5 * open), t, tc);
    this.verbLP.frequency.setTargetAtTime(2200 + 5200 * open, t, tc);
  }
  vol(pos) {
    if (!pos || !this.listener) return 1;
    const d = Math.hypot(pos.x - this.listener.x, pos.z - this.listener.z);
    return 1 / (1 + d * 0.08);
  }
  burst(t0, dur, freq, q, gain, type = 'lowpass', out = this.master, f1, atk = 0) {
    const c = this.ctx, src = c.createBufferSource();
    src.buffer = this.noise; src.playbackRate.value = (this.rate || 1) * (this.pr || 1);
    const pr = this.pr || 1; freq *= pr; if (f1) f1 *= pr;   // (the per-sound pitch nudge: see play2)
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = c.createGain();
    // (atk: a fade in, for soft sounds like cloth that shouldn't start with a click)
    // and then a long smooth tail instead of a cut-off
    let end = t0 + dur;
    if (atk > 0) {
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + atk);
      g.gain.setTargetAtTime(0.0001, t0 + atk, dur / 3.5); end = t0 + atk + dur * 1.4;
    } else { g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, end); }
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t0, Math.random() * 0.5); src.stop(end + 0.05);
  }
  tone(t0, dur, f0, f1, gain, type = 'sine', out = this.master) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    const pr = this.pr || 1; f0 *= pr; f1 *= pr;
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // a sound out in the world, heard from where the camera is (ear: {x, y, z, yaw}, set every frame):
  // it fades fast with distance, loses its top end the further off it is, arrives late (sound covers
  // about 343 m a second) and sits on the side it came from. Returns where to plug the sound in,
  // when it starts and how loud it is (or null when it's too faint to bother)
  spatial(pos, t, reach = 6, hold = 5) {
    const c = this.ctx, E = this.ear;
    if (!pos || !E) return { out: this.master, t, k: 1 };
    const dx = pos.x - E.x, dy = pos.y - E.y, dz = pos.z - E.z, d = Math.hypot(dx, dy, dz);
    const k = falloff(d, reach);
    if (k < 0.01 && hold <= 5) return null;
    const long = hold > 5, vg = c.createGain(); vg.gain.value = long ? k : 1;   // (a long sound carries its distance here, and moves it as you and it move)
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(1200, 16000 / (1 + d * 0.12)); lp.Q.value = 0.5;
    const hx = Math.hypot(dx, dz) || 1, side = (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx;   // -1 left .. 1 right
    vg.connect(lp);
    let node = lp, pn = null;
    if (c.createStereoPanner) { pn = c.createStereoPanner(); pn.pan.value = Math.max(-0.85, Math.min(0.85, side * 0.85)); lp.connect(pn); node = pn; }
    node.connect(this.world || this.master);
    const life = hold * 1000 + d / 343 * 1000;
    setTimeout(() => { try { vg.disconnect(); lp.disconnect(); node.disconnect(); } catch {} }, life);   // (hold: as long as the sound can last)
    // a long one (a groan) keeps up: where it is (it follows the body) against where you are and which
    // way you're facing, every frame, for as long as it plays (see moveTick)
    if (long) (this.movers || (this.movers = [])).push({ pos: { x: pos.x, y: pos.y, z: pos.z }, src: pos, vg, lp, pn, reach, until: c.currentTime + life / 1000 });
    return { out: vg, t: t + d / 343, k: long ? 1 : k };
  }
  moveTick() {
    const L = this.movers, E = this.ear; if (!L?.length || !E || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i];
      if (t > m.until) { L.splice(i, 1); continue; }
      const s = m.src; if (s && Number.isFinite(s.x)) { m.pos.x = s.x; m.pos.y = s.y; m.pos.z = s.z; }
      const dx = m.pos.x - E.x, dy = m.pos.y - E.y, dz = m.pos.z - E.z, d = Math.hypot(dx, dy, dz), hx = Math.hypot(dx, dz) || 1;
      m.vg.gain.setTargetAtTime(falloff(d, m.reach), t, 0.08);
      m.lp.frequency.setTargetAtTime(Math.max(1200, 16000 / (1 + d * 0.12)), t, 0.08);
      if (m.pn) m.pn.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx * 0.85)), t, 0.05);
    }
  }
  // a round hitting a wall or the floor: a short crack and a puff of grit, from where it hit
  chip(t, k, pos) {
    const S = this.spatial(pos, t, 5); if (!S) return;
    const g = 2.5 * k * S.k, R = Math.random, tt = S.t;
    this.burst(tt, 0.012, 2800 + R() * 1500, 0.6, 0.5 * g, 'highpass', S.out);
    this.burst(tt + 0.002, 0.05 + R() * 0.03, 900 + R() * 900, 1.1, 0.35 * g, 'bandpass', S.out);
    this.burst(tt + 0.01, 0.14, 2200 + R() * 1200, 0.8, 0.09 * g, 'bandpass', S.out, 900);   // (grit settling)
  }
  // recorded sounds (assets/sfx): fetched and decoded once, in the background
  loadSamples() {
    if (this.samples || !this.ctx) return;
    this.samples = { ric: new Array(RIC_COUNT).fill(null) };
    for (const name of Object.keys(SFX_SEGS)) {
      fetch(`assets/sfx/${name}.ogg`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(b => this.ctx.decodeAudioData(b)).then(buf => { this.samples[name] = buf; }).catch(() => {});
    }
    for (let i = 0; i < RIC_COUNT; i++) {
      fetch(`assets/sfx/ric${String(i + 1).padStart(2, '0')}.ogg`).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(b => this.ctx.decodeAudioData(b)).then(buf => { this.samples.ric[i] = buf; }).catch(() => {});
    }
  }
  // one sound picked out of a foley take (a random one, never the last one twice running): brought to
  // a common level (peak about -12 dB, times gain), eased in and out so the cut never clicks.
  // opts: rate (pitch), out, fadeIn, slice (cloth: any stretch of the take, of about this length)
  seg(name, t, gain, opts = {}) {
    this.loadSamples();
    const buf = this.samples?.[name], segs = SFX_SEGS[name];
    if (!buf || !segs?.length) return false;
    const c = this.ctx, R = Math.random;
    let st, dur, pk;
    if (opts.at) [st, dur, pk] = opts.at;
    else if (opts.slice) {
      dur = opts.slice * (0.7 + R() * 0.6); st = R() * Math.max(0, buf.duration - dur);
      pk = Math.max(...segs.map(x => x[2])) - 2;
    } else {
      const L = this._lastSeg || (this._lastSeg = {});
      let i = opts.index ?? Math.floor(R() * segs.length); if (opts.index == null && i === L[name] && segs.length > 1) i = (i + 1) % segs.length; L[name] = i;
      [st, dur, pk] = segs[i];
    }
    const rate = (opts.rate || (0.94 + R() * 0.12)) * (this.rate || 1) * (this.pr || 1);
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; src.playbackRate.value = rate;
    const lvl = gain * Math.min(10, Math.pow(10, (-12 - pk) / 20)), fi = opts.fadeIn ?? 0.004, real = dur / rate;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + fi);
    g.gain.setValueAtTime(lvl, t + Math.max(fi, real - (opts.fadeOut ?? real * 0.4)));   // (fadeOut: how long the tail eases away) g.gain.linearRampToValueAtTime(0.0001, t + real + 0.02);
    src.connect(g); g.connect(opts.out || this.master);
    src.start(t, Math.max(0, st), dur + 0.03); src.stop(t + real + 0.06);
    return true;
  }
  // a stretch of the cloth take (any part of it: it's one long rustle), and a knock of metal from one of
  // the gun-handling takes. Both return false until the recordings have loaded
  cloth(t, gain, len = 0.3) { return this.seg('cloth', t, gain * 0.5, { slice: len, fadeIn: 0.03 + Math.random() * 0.04 }); }
  metal(t, gain, from) {
    const pool = ['handling_pistol', 'handling_holster', 'handling_holster', 'handling_stock'];
    return this.seg(from || pool[Math.floor(Math.random() * pool.length)], t, gain);
  }
  // a body bleeding hard: a looped sound from where it is, as loud as it's going (amt 0..1). kind
  // 'spurt' (an artery jetting a stream) or 'pour' (a bad wound, a stump, just emptying out); ground
  // 'hard' or 'cloth' (what it lands on). Called every frame for each; one that changes kind crossfades
  bleed(id, pos, amt, kind = 'pour', ground = 'hard') {
    const c = this.ctx, S = this.samples, E = this.ear;
    const name = `blood_${kind === 'spurt' ? 'spurt_long' : 'pour'}_${gr(ground)}`, buf = S?.[name];
    if (!BLOOD_SOUNDS || !c || !buf || !this.world) return;
    const L = this.bleeds || (this.bleeds = new Map()), t = c.currentTime;
    let b = L.get(id);
    if (b && b.name !== name) { b.seen = -9; L.delete(id); (this.bleedOld || (this.bleedOld = [])).push(b); b = null; }
    if (!b) {
      if (amt < 0.04 || L.size >= 4) return;
      const g = c.createGain(); g.gain.value = 0;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8000;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      g.connect(lp); (pn ? (lp.connect(pn), pn) : lp).connect(this.world);
      // loop the longest steady stretch of the take, starting anywhere in it
      const seg = SFX_SEGS[name].reduce((a, x) => x[1] > a[1] ? x : a);
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      src.loopStart = seg[0]; src.loopEnd = Math.min(buf.duration, seg[0] + seg[1]); src.playbackRate.value = 0.94 + Math.random() * 0.12;
      const sg = c.createGain(); sg.gain.value = Math.min(6, Math.pow(10, (-12 - seg[2]) / 20)); src.connect(sg); sg.connect(g);
      src.start(t, seg[0] + Math.random() * seg[1] * 0.8);
      b = { name, g, lp, pn, srcs: [src], lv: 0 }; L.set(id, b);
    }
    b.seen = t;
    const d = E ? Math.hypot(pos.x - E.x, pos.y - E.y, pos.z - E.z) : 1, dx = E ? pos.x - E.x : 0, dz = E ? pos.z - E.z : 0;
    const lv = Math.min(1, amt) * (kind === 'spurt' ? 0.8 : 1.6) * this.mixGain('blood') * falloff(d, BLOOD_REACH);
    if (Math.abs(lv - b.lv) > 0.002) { b.lv = lv; b.g.gain.setTargetAtTime(lv, t, 0.25); }
    b.lp.frequency.setTargetAtTime(Math.max(1200, 16000 / (1 + d * 0.12)), t, 0.2);
    if (b.pn && E) { const hx = Math.hypot(dx, dz) || 1; b.pn.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx * 0.85)), t, 0.1); }
  }
  // a blow landing on someone: the player's own body makes no wet sounds (only the knock of it)
  hit(name, v, pos, victim) {
    this.noWet = !!victim?.isPlayer;
    try { return this.play(name, v, pos); } finally { this.noWet = false; }
  }
  // a wound opening up: a hard spurt of it (never two on top of each other)
  gush(pos, v = 1, ground = 'hard') {
    if (!this.ctx || this.ctx.currentTime - (this.gushT || 0) < 0.35) return;
    this.gushT = this.ctx.currentTime; this.play('spurt', v, pos, ground);
  }
  // (once a frame) bodies that stopped bleeding, or went out of earshot, fade out and are let go;
  // all = everything (a new map, the title screen)
  bleedTick(all = false) {
    const L = this.bleeds; if (!L || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.bleedOld?.length) for (const b of this.bleedOld) L.set(b, b);   // (old ones crossfading out: let go below)
    this.bleedOld = [];
    for (const [id, b] of L) {
      if (all) b.seen = -9;
      const idle = t - b.seen;
      if (idle > 0.25 && b.lv !== 0) { b.lv = 0; b.g.gain.setTargetAtTime(0, t, 0.2); }
      if (idle > 1.8) {
        for (const x of b.srcs) try { x.stop(t + 0.05); } catch {}
        setTimeout(() => { try { b.g.disconnect(); } catch {} }, 200);
        L.delete(id);
      }
    }
  }
  // a spent case landing: on the floor it's what the floor's made of (hard: concrete and tile; soft:
  // carpet, sand, earth; wood: a bit of both), off a wall it's always a hard little tick
  casing(pos, kind, speed = 2, hull = false) {
    const S = this.spatial(pos, this.ctx.currentTime, 4); if (!S) return;
    const lvl = hull ? 1 : { hard: 0.4, soft: 0.35, wood: 0.56, wall: 0.32 }[kind] ?? 0.4;   // (levels from the mix: see TRIM)
    const v = 2 * lvl * this.mixGain('casings') * Math.min(1, speed / 3.5) * S.k * (0.55 + Math.random() * 0.45), r = 0.95 + Math.random() * 0.2;   // (2x: they were getting lost)
    // a shotgun hull: its own recording (which already bounces and rolls), at a pitch of its own
    // a shotgun hull: on carpet, sand or earth it just sounds like any case landing there; on wood, its
    // own recording with the carpet one under it; on hard floors and walls, its own recording
    // on a vehicle's panels: the hollow bonk of thin sheet steel, with the case's own landing over it
    if (kind === 'car') {
      this.seg('vcasing', S.t, 0.5 * v, { out: S.out, rate: r * (hull ? 0.9 : 1), fadeOut: 0.25 });
      this.seg(hull ? 'casings_shell' : 'casings_hard', S.t + 0.002, (hull ? 0.35 : 0.3) * v, { out: S.out, rate: r });
      return;
    }
    if (hull) {
      const hr = 0.88 + Math.random() * 0.24;
      if (kind === 'soft') this.seg('casings_soft', S.t, 0.55 * v * 0.5, { out: S.out, rate: r });
      else if (kind === 'wood') { this.seg('casings_shell', S.t, 0.45 * v, { out: S.out, rate: hr }); this.seg('casings_soft', S.t + 0.003, 0.4 * v * 0.5, { out: S.out, rate: r * 0.9 }); }
      else this.seg('casings_shell', S.t, (kind === 'wall' ? 0.3 : 0.6) * v, { out: S.out, rate: hr });
      return;
    }
    if (kind === 'soft') this.seg('casings_soft', S.t, 0.55 * v, { out: S.out, rate: r });
    else if (kind === 'wood') { this.seg('casings_soft', S.t, 0.4 * v, { out: S.out, rate: r * 0.9 }); this.seg('casings_hard', S.t + 0.003, 0.3 * v, { out: S.out, rate: r * 0.85 }); }
    else this.seg('casings_hard', S.t, (kind === 'wall' ? 0.35 : 0.6) * v, { out: S.out, rate: r });
  }
  // the room drops back a moment under something big right on you (a running stride, a shot): the
  // mix ducks, then comes back up
  duck(amount = 0.3, hold = 0.06, back = 0.18) {
    if (!this.bed || !this.ctx) return;
    const t = this.ctx.currentTime, lo = Math.max(0.02, 1 - amount);
    if (this._duckUntil > t && this._duckLo <= lo) return;   // (already ducked at least this far)
    this._duckUntil = t + hold + back; this._duckLo = lo;
    for (const n of [this.bed, this.world]) {
      if (!n) continue;
      const g = n.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.setTargetAtTime(lo, t + 0.004, 0.01); g.setTargetAtTime(1, t + hold, back / 3);
    }
  }
  // a ricochet: one of the recorded ones (a different one each time, or by number for the sound test),
  // a little re-pitched so even repeats differ; until they've loaded, just the crack of the hit
  ricochet(t, k, which, pos) {
    this.loadSamples();
    const S = this.spatial(pos, t, 7); if (!S) return; t = S.t; k *= S.k;
    const R = (this.samples?.ric || []).map((b, i) => [b, i]).filter(x => x[0]);
    if (!R.length) return;
    let pick;
    if (which != null) pick = R.find(x => x[1] === which) || R[0];
    else { do pick = R[Math.floor(Math.random() * R.length)]; while (pick[1] === this.lastRic && R.length > 1); }
    this.lastRic = pick[1];
    const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
    src.buffer = pick[0]; src.playbackRate.value = (which != null ? 1 : 0.93 + Math.random() * 0.14) * (this.rate || 1);
    g.gain.value = 0.18 * k; src.connect(g); g.connect(S.out); src.start(t);
  }
  // a dull little metal clink: noise rung through a few inharmonic bands, pitch held still and short
  // (a pure tone sliding down reads as a bird chirp through the bodycam mic)
  clink(t0, gain, f = 2000 + Math.random() * 900, soft = 0) {
    for (const [m, a] of [[1, 1], [1.53, 0.6], [2.31, 0.35]]) this.burst(t0, (0.025 + Math.random() * 0.02) * (1 + soft * 2), f * m, 14, gain * a, 'bandpass', this.master, undefined, soft * 0.008);
    if (!soft) this.burst(t0, 0.006, 3500, 0.7, gain * 0.5, 'bandpass');
  }
  // the very front of a sound: a few milliseconds of broadband snap
  crack(t0, gain, freq = 3000) { this.burst(t0, 0.012, freq, 0.5, gain, 'highpass'); this.burst(t0, 0.02, freq * 0.5, 0.7, gain * 0.7, 'bandpass'); }
  // kick-drum body: a sine whose pitch falls fast, felt more than heard
  thump(t0, dur, f0, f1, gain) { this.tone(t0, dur, f0, f1, gain); this.tone(t0, dur * 0.4, f0 * 2, f1 * 2, gain * 0.35, 'triangle'); }
  // crunch: a rattle of tiny gritty bandpassed clicks (bone, gravel, gristle)
  crunch(t0, dur, freq, gain, n = 9) {
    for (let i = 0; i < n; i++) {
      const t = t0 + Math.pow(Math.random(), 1.6) * dur;
      this.burst(t, 0.008 + Math.random() * 0.02, freq * (0.6 + Math.random() * 0.9), 2.5, gain * (0.5 + Math.random() * 0.6), 'bandpass', this.grit);
    }
  }
  // wet: a piece of the recorded splashes (lower for a bigger, duller one), on the quiet bus: the gun
  // bus's drive and squash turned the wet sounds into shots (out in the world, it goes where the rest
  // of the sound goes)
  squelch(t0, dur, freq, gain) {
    if (!BLOOD_SOUNDS || this.noWet) return;
    gain *= this.mixGain('blood') / Math.max(0.01, this.mixGain('gore'));   // (the wet's on the blood slider, not the hits')
    const out = this.master === this.mainMaster ? this.soft : this.master;
    this.seg('blood_spurt_short_hard', t0, gain * 0.3, { rate: Math.min(1.3, Math.max(0.8, freq / 450)) * (0.94 + Math.random() * 0.12), out });
  }
  // a gunshot: snap, a deep shove of air, a ragged distorted blast and the room's tail
  shot(t, k, { snap = 1, body = 1, lo = 120, bright = 2600, len = 0.18, tail = 0.45 }) {
    // each gun's own voice (see gunVoice in weapons.js): its boom pitched, its blast brighter or
    // darker, longer or shorter, and a ring of its own in the middle, so no two sound alike
    const V = this.gv;
    if (V) { snap *= V.snap; body *= V.body; lo *= V.lo; bright *= V.bright; len *= V.len; tail *= V.tail;
      this.burst(t + 0.002, len * 0.9, V.bark, 5, V.barkG * body * k, 'bandpass', this.grit);
      if (V.mech) this.burst(t + 0.012 + V.mechT, 0.025, V.mech, 6, 0.18 * k, 'bandpass'); }
    this.crack(t, 1.4 * snap * k, bright * 1.3);
    this.thump(t, 0.09 + len * 0.3, lo, lo * 0.3, 1.3 * body * k);
    this.burst(t, len, bright, 0.6, 1.1 * body * k, 'lowpass', this.grit, bright * 0.25);
    this.burst(t + 0.005, len * 2.2, 900, 0.5, tail * k, 'lowpass', this.master, 200);
  }
  // ---- the world around you, quietly: air moving through the place, a town's far-off hum, insects
  // by day in the jungle, crickets at night, birds in the trees, a dog or a car horn in town now and
  // then. L: { air, hum, insects, crickets, birds, town, indoor } each 0..1; eased toward
  // aircraft overhead (see SkyTraffic): a looped rumble each, panned and swelled as it goes over
  skyCraft(list) {
    const c = this.ctx; if (!c || !this.noise) return;
    const V = this.skyV || (this.skyV = new Map()), t = c.currentTime, seen = new Set(), mg = this.mixGain('amb');
    for (const s of list) {
      seen.add(s.id);
      let v = V.get(s.id);
      if (!v) {
        const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true; src.playbackRate.value = s.kind === 'heli' ? 0.7 : 0.5;
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = s.kind === 'heli' ? 520 : 340; f.Q.value = 0.8;
        const g = c.createGain(); g.gain.value = 0; const pan = c.createStereoPanner();
        src.connect(f); f.connect(g);
        if (s.kind === 'heli') {
          // (the blades: the level beaten up and down eleven or twelve times a second)
          const am = c.createGain(); am.gain.value = 0.35; const lfo = c.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 10.5 + Math.random() * 2;
          const dep = c.createGain(); dep.gain.value = 0.65; lfo.connect(dep); dep.connect(am.gain); g.connect(am); am.connect(pan); lfo.start(); v = { src, g, pan, f, lfo };
        } else if (s.kind === 'prop') {
          // (a light plane: the engine's buzz, a raspy note with a slow waver, higher than an airliner's roar)
          const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 92 + Math.random() * 14;
          const og = c.createGain(); og.gain.value = 0.5; const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 900;
          const w = c.createOscillator(); w.frequency.value = 0.4; const wd = c.createGain(); wd.gain.value = 3; w.connect(wd); wd.connect(o.frequency);
          o.connect(of); of.connect(og); og.connect(g); f.frequency.value = 1400; g.connect(pan); o.start(); w.start(); v = { src, g, pan, f, lfo: o, lfo2: w };
        } else { g.connect(pan); v = { src, g, pan, f }; }
        pan.connect(this.master); src.start(); V.set(s.id, v);
      }
      v.g.gain.setTargetAtTime(s.g * (s.kind === 'heli' ? 0.09 : s.kind === 'prop' ? 0.04 : 0.05) * mg, t, 0.6);
      v.pan.pan.setTargetAtTime(s.pan, t, 0.3);
      if (s.kind === 'jet') v.f.frequency.setTargetAtTime(260 + s.g * 260, t, 1);
    }
    for (const [id, v] of V) if (!seen.has(id)) { v.g.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => { try { v.src.stop(); v.lfo?.stop(); v.lfo2?.stop(); v.pan.disconnect(); } catch (e) {} }, 2500); V.delete(id); }
  }
  ambience(L, dt) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, A = this.amb || (this.amb = this.makeAmb());
    const mg = this.mixGain('amb') * (L.indoor ? 0.45 : 1) * 0.5;   // (it's the background: kept well under everything)
    A.air.gain.setTargetAtTime((L.air || 0) * 0.05 * mg, t, 1.2);
    A.airLp.frequency.setTargetAtTime(L.indoor ? 260 : 700, t, 0.5);
    A.hum.gain.setTargetAtTime((L.hum || 0) * 0.06 * mg, t, 1.2);
    // rain: a hiss of it all round (on the roof, indoors), and the wind getting up with the weather
    A.rain.gain.setTargetAtTime(((L.rain || 0) > 0.01 ? 0.25 + 0.75 * Math.sqrt(L.rain) : 0) * 0.13 * this.mixGain('amb') * (L.indoor ? 0.6 : 1), t, 1.5);
    A.rainF.frequency.setTargetAtTime(L.indoor ? 1400 : 3200, t, 0.5);
    if (L.gale) A.air.gain.setTargetAtTime(((L.air || 0) * 0.05 + L.gale * 0.07) * mg, t, 1.2);
    A.ins.gain.setTargetAtTime((L.insects || 0) * 0.018 * mg, t, 1.5);
    // (the gusting: the air swells and drops on its own)
    A.gT = (A.gT || 0) - dt; if (A.gT <= 0) { A.gT = 2 + Math.random() * 5; A.airLp.Q.setTargetAtTime(0.3 + Math.random() * 1.2, t, 1); A.gust.gain.setTargetAtTime(0.5 + Math.random() * 0.9, t, 1.5); }
    // crickets: little trills, here and there
    if ((L.crickets || 0) > 0.05 && Math.random() < dt * 0.22 * L.crickets) {   // (a cricket here and there, not a chorus)
      const f = 3900 + Math.random() * 900, n = 2 + Math.floor(Math.random() * 4), g = 0.006 * L.crickets * mg, pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.master);
      for (let i = 0; i < n; i++) this.tone(t + i * 0.045, 0.03, f, f * 0.98, g, 'sine', pan);
    }
    // birds: a chirp or a little run of them
    if ((L.birds || 0) > 0.05 && Math.random() < dt * 0.1 * L.birds) {
      const f = 2200 + Math.random() * 2600, n = 1 + Math.floor(Math.random() * 4), g = 0.012 * L.birds * mg, pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.master);
      for (let i = 0; i < n; i++) { const a = t + i * (0.09 + Math.random() * 0.08); this.tone(a, 0.07 + Math.random() * 0.05, f * (1 + Math.random() * 0.3), f * (0.7 + Math.random() * 0.2), g, 'sine', pan); }
    }
    // owls by night: a soft low hoo, hoo-hoo, now and then, off in the trees
    if ((L.owls || 0) > 0.05 && Math.random() < dt * 0.035 * L.owls) {
      const f = 330 + Math.random() * 90, g = 0.02 * L.owls * mg, pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.master);
      const pat = Math.random() < 0.5 ? [0, 0.55, 0.8] : [0, 0.4];
      for (const o of pat) this.tone(t + o, 0.28, f * 1.04, f * 0.92, g, 'sine', pan);
    }
    // a toad now and then at night: a low rough croak, a couple of times
    if ((L.toads || 0) > 0.05 && Math.random() < dt * 0.03 * L.toads) {
      const f = 150 + Math.random() * 60, g = 0.018 * L.toads * mg, pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.master);
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) { const a = t + i * (0.35 + Math.random() * 0.15); this.tone(a, 0.16, f * 1.1, f * 0.85, g, 'square', pan); this.tone(a, 0.16, f * 2.03, f * 1.7, g * 0.4, 'sawtooth', pan); }
    }
    // town: a far dog, a far horn, a car going by a block over
    if ((L.town || 0) > 0.05 && Math.random() < dt * 0.06 * L.town) {
      const k = Math.random(), pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.4 - 0.7; pan.connect(this.master);
      if (k < 0.4) { const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const a = t + i * 0.32; this.tone(a, 0.11, 620, 380, 0.01 * mg, 'sawtooth', pan); this.burst(a, 0.1, 700, 1.5, 0.012 * mg, 'bandpass', pan); } }
      else if (k < 0.6) this.tone(t, 0.45, 410, 400, 0.006 * mg, 'square', pan);
      else { this.burst(t, 2.6, 420, 0.7, 0.02 * mg, 'lowpass', pan); }
    }
  }
  // thunder, far off: a crack (if it's near) and a long low roll
  thunder(k = 0.5) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime, g = Math.max(0.05, Math.min(1, k)) * this.mixGain('amb');
    if (k > 0.7) this.burst(t, 0.25, 900, 0.6, 0.12 * g, 'lowpass');
    this.burst(t + 0.05, 3.5 + Math.random() * 2, 140, 0.7, 0.35 * g, 'lowpass');
    this.burst(t + 0.4, 2.5, 70, 0.9, 0.3 * g, 'lowpass');
  }
  makeAmb() {
    const c = this.ctx, sr = c.sampleRate, len = sr * 4, nb = c.createBuffer(1, len, sr), d = nb.getChannelData(0);
    // (pink-ish noise, looped)
    let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.02) * 1.6; }
    const src = (rate = 1) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = rate; s.loopStart = 0; s.keep = true; s.start(c.currentTime, Math.random() * 3.5); return s; };
    // air: noise through a moving low-pass, swelling with the gusts
    const air = c.createGain(), airLp = c.createBiquadFilter(), gust = c.createGain(); air.gain.value = 0; gust.gain.value = 1;
    airLp.type = 'lowpass'; airLp.frequency.value = 700; src(0.9).connect(airLp); airLp.connect(gust); gust.connect(air); air.connect(this.master);
    // hum: the low rumble of a town (traffic far off, machinery)
    const hum = c.createGain(), hLp = c.createBiquadFilter(); hum.gain.value = 0; hLp.type = 'lowpass'; hLp.frequency.value = 160; src(0.5).connect(hLp); hLp.connect(hum); hum.connect(this.master);
    // insects: a high band of noise, buzzing (pulsed fast)
    const ins = c.createGain(), bp = c.createBiquadFilter(), am = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    ins.gain.value = 0; bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 4; am.gain.value = 0.5; lfo.frequency.value = 38; lg.gain.value = 0.5; lfo.connect(lg); lg.connect(am.gain); (lfo.keep = true, lfo.start());
    src(1.3).connect(bp); bp.connect(am); am.connect(ins); ins.connect(this.master);
    const rain = c.createGain(), rainF = c.createBiquadFilter(); rain.gain.value = 0; rainF.type = 'lowpass'; rainF.frequency.value = 3200;
    const rhp = c.createBiquadFilter(); rhp.type = 'highpass'; rhp.frequency.value = 500; src(1.7).connect(rhp); rhp.connect(rainF); rainF.connect(rain); rain.connect(this.master);
    return { air, airLp, gust, hum, ins, rain, rainF };
  }
  // wind past the mic while sprinting: a busy, gusting rumble and hiss, up with the speed (0..1)
  setWind(lvl) {
    if (!this.ctx) return;
    this.loadSamples();
    this.windRaw = lvl;
    const c = this.ctx, t = c.currentTime, buf = this.samples?.wind;
    // (the recording, once it's in: the stand-in made of noise fades out for it)
    if (this.wind?.noise && buf) { const W = this.wind; W.g.gain.setTargetAtTime(0, t, 0.2); setTimeout(() => { for (const s of W.srcs) try { s.stop(); } catch {} W.dk.disconnect(); }, 1500); this.wind = null; }
    if (!this.wind) {
      if (lvl < 0.01) return;
      const g = c.createGain(), dk = c.createGain(); g.gain.value = 0;
      g.connect(dk); dk.connect(this.bed || this.out);   // (dk: dips under each running footfall, see footstep)
      if (buf) {
        // a recorded wind, looped: brighter as it gets stronger, and gusting a little on its own
        const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500; lp.Q.value = 0.5;
        const gst = c.createGain(); src.connect(lp); lp.connect(gst); gst.connect(g);
        const l1 = c.createOscillator(), l1g = c.createGain(); l1.frequency.value = 0.23; l1g.gain.value = 0.25; l1.connect(l1g); l1g.connect(gst.gain);
        src.keep = l1.keep = true;   // (the wind runs for good: hushAll leaves it)
        src.start(t, Math.random() * buf.duration); l1.start();
        this.wind = { g, dk, lp, srcs: [src, l1] };
      } else {
        const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
        // a busy, gusting rumble and hiss (the footfalls duck it hard: see footstep)
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.7;
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
        const lo = c.createGain(), hi = c.createGain(); hi.gain.value = 0.25;
        src.connect(lp); lp.connect(lo); src.connect(bp); bp.connect(hi); lo.connect(g); hi.connect(g);
        const l1 = c.createOscillator(), l1g = c.createGain(); l1.frequency.value = 0.37; l1g.gain.value = 260; l1.connect(l1g); l1g.connect(lp.frequency);
        const l2 = c.createOscillator(), l2g = c.createGain(); l2.frequency.value = 1.3; l2g.gain.value = 0.35; l2.connect(l2g); l2g.connect(lo.gain);
        src.keep = l1.keep = l2.keep = true;
        src.start(); l1.start(); l2.start();
        this.wind = { g, dk, noise: true, srcs: [src, l1, l2] };
      }
    }
    const mg = this.mixGain('wind');
    const target = Math.min(1, lvl) * (this.wind.noise ? 0.28 : 0.9) * mg;
    if (this.wind.lp) this.wind.lp.frequency.setTargetAtTime(1400 + 9000 * Math.min(1, lvl) ** 1.5, t, 0.3);
    if (Math.abs(target - (this.wind.lv ?? -1)) > 0.01 || (target === 0 && this.wind.lv !== 0)) { this.wind.lv = target; this.wind.g.gain.setTargetAtTime(target, t, target > this.wind.g.gain.value ? 0.25 : 0.12); }
  }
  // the parachute: the canopy cracking open, the fabric fading in under it and thrumming as long as
  // it's up (louder the harder it's flying, amt 0..1); on = false lets it go
  chute(on, amt = 0.5) {
    const c = this.ctx; if (!c) return;
    this.loadSamples();
    const S = this.samples, t = c.currentTime, mg = this.mixGain('foley');
    if (on && !this.chuteSnd) {
      const out = c.createGain(); out.connect(this.master);
      if (S?.chute_open) { const s = c.createBufferSource(); s.buffer = S.chute_open; const g = c.createGain(); g.gain.value = 0.85 * mg; s.connect(g); g.connect(out); s.start(t); }
      const fl = c.createGain(); fl.gain.value = 0; fl.connect(out);
      let src = null;
      if (S?.chute_flap) { src = c.createBufferSource(); src.buffer = S.chute_flap; src.loop = true; src.connect(fl); src.start(t + 0.4, Math.random() * 8); }
      fl.gain.setValueAtTime(0, t + 0.5); fl.gain.linearRampToValueAtTime(0.12 * mg, t + 3);
      this.chuteSnd = { out, fl, src, t0: t };
    } else if (!on && this.chuteSnd) {
      const C = this.chuteSnd; this.chuteSnd = null;
      C.out.gain.setTargetAtTime(0, t, 0.12);
      setTimeout(() => { try { C.src?.stop(); } catch {} C.out.disconnect(); }, 1000);
    } else if (on && t - this.chuteSnd.t0 > 3) this.chuteSnd.fl.gain.setTargetAtTime((0.07 + 0.11 * Math.min(1, amt)) * mg, t, 0.4);
  }
  // a round passing close by your head (pos: the nearest point of its path; dir: which way it went):
  // the recorded supersonic crack (with a good share of the room's echo: outdoors it slaps back off
  // whatever's out there), or a synthesized whizz, a narrow hiss falling in pitch as it goes, swept
  // across from the side it came from to the side it left on
  flyby(pos, dir, kind, k = 1) {
    if (!this.ctx) return;
    this.loadSamples();
    const c = this.ctx, t = c.currentTime + 0.005, E = this.ear, R = Math.random;
    let p0 = (R() - 0.5) * 0.6, p1 = -p0;
    if (pos && dir && E) {
      const side = (x, z) => { const dx = x - E.x, dz = z - E.z, hx = Math.hypot(dx, dz) || 1; return Math.max(-0.9, Math.min(0.9, (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx)); };
      p0 = side(pos.x - dir.x * 4, pos.z - dir.z * 4); p1 = side(pos.x + dir.x * 4, pos.z + dir.z * 4);
    }
    const out = c.createGain(); out.gain.value = this.mixGain('world') * (0.55 + 0.6 * k);
    const pn = c.createStereoPanner ? c.createStereoPanner() : null;
    if (pn) { out.connect(pn); pn.connect(this.world || this.master); } else out.connect(this.world || this.master);
    if (kind === 'crack' && this.samples?.crack) {
      if (pn) { pn.pan.setValueAtTime(p0, t); pn.pan.linearRampToValueAtTime(p1, t + 0.06); }
      const vs = c.createGain(); vs.gain.value = 0.45 + 0.3 * k; out.connect(vs); vs.connect(this.verb);
      this.seg('crack', t, 1.1, { out, rate: 0.92 + R() * 0.16, fadeOut: 0.25 });
      setTimeout(() => { try { out.disconnect(); vs.disconnect(); pn?.disconnect(); } catch {} }, 2500);
      return;
    }
    const dur = 0.16 + R() * 0.16;
    if (pn) { pn.pan.setValueAtTime(p0, t); pn.pan.linearRampToValueAtTime(p1, t + dur); }
    const n = c.createBufferSource(); n.buffer = this.noise; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5 + R() * 4;
    const f0 = 3600 + R() * 1800; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f0 * (0.22 + R() * 0.1), t + dur);
    const g = c.createGain(), pk = 0.55 + 0.3 * R(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + dur * 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(out); n.start(t, R() * 0.6); n.stop(t + dur + 0.02);
    // (and a thin whistle in it, dropping with the Doppler)
    const o = c.createOscillator(); o.type = 'sine'; const w0 = 2400 + R() * 1600; o.frequency.setValueAtTime(w0 * 1.15, t); o.frequency.exponentialRampToValueAtTime(w0 * 0.6, t + dur);
    const og = c.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.06 + 0.06 * R(), t + dur * 0.45); og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(og); og.connect(out); o.start(t); o.stop(t + dur + 0.02);
    setTimeout(() => { try { out.disconnect(); pn?.disconnect(); } catch {} }, (dur + 0.5) * 1000);
  }
  // a land vehicle's tyres, kept running and updated every frame: s = { speed (m/s), skid (0..1),
  // loose (sand, snow, grass, earth) or not, heavy (a truck), pos, inside }. Rolling is synthesized:
  // on hard ground a smooth hiss and a low road rumble; on loose ground a broadband crunch, roughened
  // by a fast random flutter (the grit giving under the tread). Skidding is the recorded slide on dirt
  // or on tarmac, as hard as it's sliding
  tires(id, s) {
    if (!this.ctx || !this.noise || !this.world) return;
    const c = this.ctx, t = c.currentTime, M = this.tyres || (this.tyres = new LiveMap(this));
    let e = M.get(id);
    if (!e) {
      if (s.speed < 0.5 && !(s.skid > 0)) return;
      const out = c.createGain(); out.gain.value = 0;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      const far = c.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 16000;
      out.connect(far); if (pn) { far.connect(pn); pn.connect(this.world); } else far.connect(this.world);
      const src = () => { const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; n.keep = true; n.start(t, Math.random() * 0.9); return n; };
      // rolling: a band of noise, its gain shaken by slow noise (the flutter)
      const n1 = src(), bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7;
      const rg = c.createGain(); rg.gain.value = 0; n1.connect(bp); bp.connect(rg); rg.connect(out);
      const n2 = src(), flp = c.createBiquadFilter(); flp.type = 'lowpass'; flp.frequency.value = 28; const fg = c.createGain(); fg.gain.value = 0;
      n2.connect(flp); flp.connect(fg); fg.connect(rg.gain);
      // the rumble under it
      const n3 = src(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110; const ug = c.createGain(); ug.gain.value = 0;
      n3.connect(lp); lp.connect(ug); ug.connect(out);
      e = { out, pn, far, bp, rg, fg, ug, srcs: [n1, n2, n3], skid: {} };
      M.set(id, e);
    }
    const T = (p, v, tc = 0.08) => p.setTargetAtTime(v, t, tc);
    const sp = Math.max(0, s.speed), r = Math.min(1, sp / 22), tz = s.tyre || (s.heavy ? 1.3 : 1), hv = tz, fz = 1 / Math.sqrt(tz);   // (big tyres: louder, lower; a scooter's: a thin, high whirr)
    if (s.loose) {
      T(e.bp.frequency, (700 + sp * 45) * fz); e.bp.Q.value = 0.55;
      T(e.rg.gain, r * 0.16 * hv); T(e.fg.gain, r * 0.5 * hv); T(e.ug.gain, r * 0.25 * hv);
    } else {
      T(e.bp.frequency, (300 + sp * 32) * fz); e.bp.Q.value = 0.9;
      T(e.rg.gain, r * 0.12 * hv); T(e.fg.gain, r * 0.06 * hv); T(e.ug.gain, r * 0.55 * hv);
    }
    // the skid: a loop of whichever recording fits the ground (the other fading away)
    const S = this.samples || {}, want = s.loose ? 'skid_dirt' : 'skid_hard', sk = Math.max(0, Math.min(1, s.skid || 0));
    for (const name of ['skid_dirt', 'skid_hard']) {
      let L = e.skid[name];
      const lvl = name === want ? sk : 0;
      if (!L) {
        if (lvl < 0.02 || !S[name]) continue;
        // (the short dirt one loops; the long tarmac screech plays once through per skid, from near its
        // start, and is let go when the skid ends: no screech going round and round)
        const once = name === 'skid_hard', n = c.createBufferSource(); n.buffer = S[name]; n.keep = true;
        const end = Math.min(S[name].duration, SFX_SEGS[name][0][1]);
        if (!once) { n.loop = true; n.loopStart = 0; n.loopEnd = end; }
        const g = c.createGain(); g.gain.value = 0; n.connect(g); g.connect(e.out); n.start(t, once ? Math.random() * 0.6 : Math.random() * end * 0.8, once ? end : undefined);
        L = e.skid[name] = { n, g, once, quiet: 0 };
        if (once) n.onended = () => { if (e.skid[name] === L) L.done = true; };
      }
      if (L.once) {
        L.quiet = lvl < 0.02 ? L.quiet + 1 : 0;
        if (L.quiet > 12) { T(L.g.gain, 0, 0.08); try { L.n.stop(t + 0.4); } catch {} e.skid[name] = null; continue; }
        if (L.done) continue;   // (played out while still sliding: it stays quiet till this skid's over)
      }
      T(L.g.gain, lvl * (name === 'skid_hard' ? 0.85 : 1.0) * hv, lvl > 0 ? 0.05 : 0.12);
      T(L.n.playbackRate, (s.heavy ? 0.85 : 1) * (0.9 + 0.2 * sk));
    }
    let k = 1, side = 0, d = 0;
    const Ear = this.ear;
    if (s.pos && Ear && !s.inside) {
      const dx = s.pos.x - Ear.x, dy = s.pos.y - Ear.y, dz = s.pos.z - Ear.z; d = Math.hypot(dx, dy, dz);
      k = falloff(d, 12); const hx = Math.hypot(dx, dz) || 1; side = (dx * Math.cos(Ear.yaw) - dz * Math.sin(Ear.yaw)) / hx;
    }
    T(e.out.gain, k * this.mixGain('world') * (s.inside ? 0.7 : 1), 0.1);
    T(e.far.frequency, Math.max(900, 16000 / (1 + d * 0.1)));
    if (e.pn) T(e.pn.pan, Math.max(-0.8, Math.min(0.8, side * 0.8)));
  }
  tiresStop(id) {
    const e = this.tyres?.get(id); if (!e) return;
    this.tyres.delete(id); e.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    setTimeout(() => { for (const n of [...e.srcs, ...Object.values(e.skid).filter(Boolean).map(L => L.n)]) try { n.stop(); } catch {} e.out.disconnect(); }, 600);
  }
  // a vehicle's engine, kept running and updated every frame: s = { kind: 'quad' | 'heli', on, rpm
  // (0..1), load (0..1), rotor (0..1, the minicopter's blades), pos, inside (you're on it) }
  engine(id, s) {
    if (!this.ctx || !this.noise) return;
    // the quad: the recorded engine, once it's in (the synthesized one only until then)
    const V = s.kind !== 'heli' ? engineVoice(s.kind) : null;
    if (V?.base === 'atv' && this.samples?.atv_idle && this.samples?.atv_accel) {
      const old = this.engines?.get(id); if (old) { old.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); this.engines.delete(id); }
      return this.atvEngine(id, s, V);
    }
    // the cars and pickups: the recorded car (an idle, a pull up through first, and the lift-off wind-down)
    if (V && V.base !== 'atv' && this.samples?.car_idle && this.samples?.car_accel) {
      const old = this.engines?.get(id); if (old) { old.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); this.engines.delete(id); }
      return this.atvEngine(id, s, V);
    }
    const c = this.ctx, t = c.currentTime, E = this.engines || (this.engines = new LiveMap(this));
    let e = E.get(id);
    if (!e) {
      if (!s.on && !(s.rotor > 0.01)) return;
      const out = c.createGain(); out.gain.value = 0;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      out.connect(lp); if (pn) { lp.connect(pn); pn.connect(this.world || this.master); } else lp.connect(this.world || this.master);
      // the motor: a sawtooth at the firing rate and a square an octave under, roughed up and filtered
      const o1 = c.createOscillator(); o1.type = 'sawtooth';
      const o2 = c.createOscillator(); o2.type = 'square';
      const g1 = c.createGain(), g2 = c.createGain(); g1.gain.value = 0.5; g2.gain.value = 0.28;
      const sh = c.createWaveShaper(); sh.curve = this.satCurve(5);
      const mlp = c.createBiquadFilter(); mlp.type = 'lowpass'; mlp.Q.value = 2.5;
      const mg = c.createGain(); mg.gain.value = 0;
      o1.connect(g1); o2.connect(g2); g1.connect(sh); g2.connect(sh); sh.connect(mlp); mlp.connect(mg); mg.connect(out);
      // exhaust hiss / rotor wash: noise, band-passed
      const ns = c.createBufferSource(); ns.buffer = this.noise; ns.loop = true;
      const nb = c.createBiquadFilter(); nb.type = s.kind === 'heli' ? 'lowpass' : 'bandpass'; nb.frequency.value = s.kind === 'heli' ? 520 : 900; nb.Q.value = 0.9;
      const ng = c.createGain(); ng.gain.value = 0;
      // the blades: the wash chopped by each blade going past (a gain swung by a low oscillator)
      const chop = c.createGain(); chop.gain.value = 0.5;
      const lfo = c.createOscillator(); lfo.type = 'triangle'; lfo.frequency.value = 0.1;
      const lg = c.createGain(); lg.gain.value = s.kind === 'heli' ? 0.5 : 0.15; lfo.connect(lg); lg.connect(chop.gain);
      ns.connect(nb); nb.connect(chop); chop.connect(ng); ng.connect(out);
      o1.keep = o2.keep = ns.keep = lfo.keep = true;
      o1.start(); o2.start(); ns.start(); lfo.start();
      e = { out, lp, pn, o1, o2, mlp, mg, ng, lfo, nb, kind: s.kind };
      E.set(id, e);
    }
    const r = Math.max(0, Math.min(s.manual ? 1.4 : 1, s.rpm || 0)), on = s.on ? 1 : 0, load = s.load || 0;
    // where it is: fades with distance, loses its top, sits on its side
    let k = 1, side = 0, d = 0;
    const Ear = this.ear;
    if (s.pos && Ear && !s.inside) {
      const dx = s.pos.x - Ear.x, dy = s.pos.y - Ear.y, dz = s.pos.z - Ear.z; d = Math.hypot(dx, dy, dz);
      k = falloff(d, s.ref || 14); const hx = Math.hypot(dx, dz) || 1; side = (dx * Math.cos(Ear.yaw) - dz * Math.sin(Ear.yaw)) / hx;
    }
    const W = this.mixGain('world');
    const T = (p, v, tc = 0.06) => p.setTargetAtTime(v, t, tc);
    if (e.kind === 'truck') {
      // (a four-pot diesel: low and gruff, a lazy idle, a deep exhaust rumble under the load)
      const f = 11 + r * 52;
      T(e.o1.frequency, f); T(e.o2.frequency, f * 0.5);
      T(e.mlp.frequency, 180 + r * 900 + load * 380);
      T(e.mg.gain, on * (0.2 + 0.1 * load + 0.08 * r));
      T(e.ng.gain, on * (0.025 + 0.04 * r * load));
      T(e.nb.frequency, 260 + r * 400);
      T(e.lfo.frequency, f * 0.5);
    } else if (e.kind === 'quad') {
      const f = 14 + r * 62;   // (firing rate: idle to the top of the revs)
      T(e.o1.frequency, f); T(e.o2.frequency, f * 0.5);
      T(e.mlp.frequency, 260 + r * 1500 + load * 500);
      T(e.mg.gain, on * (0.16 + 0.1 * load + 0.08 * r));
      T(e.ng.gain, on * (0.02 + 0.05 * r * load));
      T(e.lfo.frequency, f * 0.5);
    } else {
      const ro = Math.max(0, Math.min(1, s.rotor || 0));
      const f = 30 + r * 55;
      T(e.o1.frequency, f); T(e.o2.frequency, f * 0.5);
      T(e.mlp.frequency, 380 + r * 1300);
      T(e.mg.gain, on * (0.07 + 0.06 * r));
      T(e.ng.gain, ro * ro * (0.5 + 0.35 * load));
      T(e.lfo.frequency, 1 + ro * 11);   // (two blades: the chop speeds up as they wind up)
      T(e.nb.frequency, 300 + ro * 500 + load * 300);
    }
    // (the manual box: loud with the revs, so a shift up drops it back, and an over-rev screams)
    const rv = s.manual ? 0.45 + 0.6 * Math.min(r, 1) + 0.5 * Math.max(0, r - 1) : 1;
    T(e.out.gain, k * W * (s.inside ? 0.8 : 1.1) * rv, 0.08);
    T(e.lp.frequency, Math.max(900, 16000 / (1 + d * 0.1)));
    if (e.pn) T(e.pn.pan, Math.max(-0.8, Math.min(0.8, side * 0.8)));
  }
  // a machine's frame dragged along the ground or a wall: a ragged metallic hiss and grind (sped up
  // and brightened the faster it slides), held while it lasts. amt: how fast it's sliding (m/s), 0 to stop
  scrape(id, amt, pos) {
    if (!this.ctx || !this.noise || !this.world) return;
    const c = this.ctx, t = c.currentTime, M = this.scrapes || (this.scrapes = new LiveMap(this));
    let e = M.get(id);
    if (!e) {
      if (amt < 1.5) return;
      const out = c.createGain(); out.gain.value = 0;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      if (pn) { out.connect(pn); pn.connect(this.world); } else out.connect(this.world);
      const ns = c.createBufferSource(); ns.buffer = this.noise; ns.loop = true; ns.playbackRate.value = 0.8;
      const b1 = c.createBiquadFilter(); b1.type = 'bandpass'; b1.Q.value = 4; b1.frequency.value = 2400;
      const b2 = c.createBiquadFilter(); b2.type = 'bandpass'; b2.Q.value = 7; b2.frequency.value = 3900;
      const lo = c.createBiquadFilter(); lo.type = 'bandpass'; lo.Q.value = 0.8; lo.frequency.value = 420;
      const g1 = c.createGain(), g2 = c.createGain(), g3 = c.createGain(); g1.gain.value = 0.6; g2.gain.value = 0.35; g3.gain.value = 0.7;
      // (the grind judders: its level swung by a fast wobble)
      const wob = c.createGain(); wob.gain.value = 0.7;
      const lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 17;
      const lg = c.createGain(); lg.gain.value = 0.3; lfo.connect(lg); lg.connect(wob.gain);
      ns.connect(b1); ns.connect(b2); ns.connect(lo); b1.connect(g1); b2.connect(g2); lo.connect(g3);
      g1.connect(wob); g2.connect(wob); g3.connect(wob); wob.connect(out);
      ns.keep = lfo.keep = true; ns.start(); lfo.start();
      e = { out, pn, ns, lfo, b1, b2 }; M.set(id, e);
    }
    let k = 1, side = 0; const E = this.ear;
    if (pos && E) { const dx = pos.x - E.x, dy = pos.y - E.y, dz = pos.z - E.z, d = Math.hypot(dx, dy, dz); k = falloff(d, 8); const hx = Math.hypot(dx, dz) || 1; side = (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx; }
    const a = Math.max(0, Math.min(1, (amt - 1.2) / 9)), W = this.mixGain('world');
    e.out.gain.setTargetAtTime(a > 0 ? (0.15 + 0.5 * a) * k * W : 0, t, a > 0 ? 0.03 : 0.08);
    e.b1.frequency.setTargetAtTime(1800 + 2200 * a + Math.random() * 500, t, 0.03);
    e.b2.frequency.setTargetAtTime(3200 + 2500 * a + Math.random() * 800, t, 0.03);
    e.lfo.frequency.setTargetAtTime(9 + 30 * a, t, 0.05);
    if (e.pn) e.pn.pan.setTargetAtTime(Math.max(-1, Math.min(1, side * 0.8)), t, 0.05);
  }
  // a horn, held: two reedy notes a third apart (a car's), lower and fatter on the pickups, a thin
  // bleat on the quad. on = held this frame; it's kept running and faded in and out
  horn(id, on, pos, kind) {
    if (!this.ctx || !this.world) return;
    const c = this.ctx, t = c.currentTime, M = this.horns || (this.horns = new LiveMap(this));
    let e = M.get(id);
    if (!e) {
      if (!on) return;
      const out = c.createGain(); out.gain.value = 0;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.1; bp.frequency.value = kind === 'quad' ? 1400 : 900;
      const sh = c.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; cv[i] = Math.tanh(x * 2.2); } sh.curve = cv;
      out.connect(bp); bp.connect(sh); const post = c.createGain(); post.gain.value = 0.5; sh.connect(post);
      if (pn) { post.connect(pn); pn.connect(this.world); } else post.connect(this.world);
      const f = kind === 'quad' ? [620, 0] : kind === 'truck' ? [330, 415] : [405, 510];
      const oscs = f.filter(Boolean).map((hz, i) => { const o = c.createOscillator(); o.type = i ? 'square' : 'sawtooth'; o.frequency.value = hz; const g = c.createGain(); g.gain.value = i ? 0.35 : 0.5; o.connect(g); g.connect(out); o.keep = true; o.start(); return o; });
      e = { out, pn, oscs }; M.set(id, e);
    }
    let k = 1, side = 0; const E = this.ear;
    if (pos && E) { const dx = pos.x - E.x, dy = pos.y - E.y, dz = pos.z - E.z, d = Math.hypot(dx, dy, dz); k = falloff(d, 30); const hx = Math.hypot(dx, dz) || 1; side = (dx * Math.cos(E.yaw) - dz * Math.sin(E.yaw)) / hx; }
    e.out.gain.setTargetAtTime(on ? 0.55 * k * this.mixGain('world') : 0, t, on ? 0.012 : 0.04);
    if (e.pn) e.pn.pan.setTargetAtTime(Math.max(-1, Math.min(1, side * 0.6)), t, 0.05);
  }
  // once a frame: any car's loop not kept up for half a second fades out (stuck white noise otherwise)
  reap() {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    for (const M of [this.tyres, this.engines, this.scrapes, this.horns, this.atvs]) if (M) for (const e of Map.prototype.values.call(M))
      if (e._t != null && t - e._t > 0.5 && !e._hushed) { e._hushed = true; e.out?.gain.setTargetAtTime(0, t, 0.08); }
      else if (e._t != null && t - e._t <= 0.5) e._hushed = false;
  }
  engineStop(id) {
    const e = this.engines?.get(id); if (e) e.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    const a = this.atvs?.get(id);
    if (a) { a.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); this.atvs.delete(id); setTimeout(() => { try { a.I.n.stop(); } catch {} a.out.disconnect(); }, 800); }
  }
  // the quad from the recordings: its idle, looped and sped up a little with the revs, and a run-up
  // through the gears (a recording of one pulling away, its fade taken out) played in short overlapping
  // grains read from wherever along the run-up the revs are, so holding the throttle sweeps up through
  // it the way the real thing climbs, and easing off slides back down. Crossfaded from the idle as soon as
  // it's worked; brighter with the throttle open. Getting on it starts it, getting off cuts it
  atvEngine(id, s, P = ATV_SND) {
    const c = this.ctx, t = c.currentTime, S = this.samples, A = this.atvs || (this.atvs = new LiveMap(this));
    let e = A.get(id);
    if (!e) {
      if (!s.on) return;
      const out = c.createGain(); out.gain.value = 0;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.value = 3000;
      const far = c.createBiquadFilter(); far.type = 'lowpass'; far.Q.value = 0.5; far.frequency.value = 16000;
      const pn = c.createStereoPanner ? c.createStereoPanner() : null;
      lp.connect(out); out.connect(far); if (pn) { far.connect(pn); pn.connect(this.world || this.master); } else far.connect(this.world || this.master);
      // (looped to the length it was cut to: the decoder can leave a few ms of padding on the end, a click every lap)
      const loop = (buf, len) => { const n = c.createBufferSource(); n.buffer = buf; n.loop = true; n.loopStart = 0; n.loopEnd = Math.min(buf.duration, len); n.keep = true; const g = c.createGain(); g.gain.value = 0; n.connect(g); g.connect(lp); n.start(t, Math.random() * buf.duration * 0.9); return { n, g }; };
      const I = loop(S[P.idle], SFX_SEGS[P.idle][0][1]);
      const ga = c.createGain(); ga.gain.value = 0; ga.connect(lp);
      const gc = c.createGain(); gc.gain.value = 0; gc.connect(lp);
      e = { out, lp, far, pn, I, ga, gc, on: false, onT: 0, nextG: 0, nextC: 0, lastR: 0, coast: 0, pm: (P.pitch ?? 1) * detune(id) };
      A.set(id, e);
    }
    const r = Math.max(0, Math.min(1, s.rpm || 0)), load = Math.max(0, Math.min(1, s.load || 0));
    const oneShot = (buf, gain) => { if (!buf) return; const n = c.createBufferSource(); n.buffer = buf; const g = c.createGain(); g.gain.value = gain; n.connect(g); g.connect(e.out); n.start(t); };
    if (s.on && !e.on) { e.on = true; e.onT = t; oneShot(S[P.start], 1.15); }
    else if (!s.on && e.on) { e.on = false; oneShot(S[P.stop], 0.9); }
    // (the loops come in under the end of the start: it catches, then settles into the idle)
    const run = e.on ? Math.max(0, Math.min(1, (t - e.onT - P.catchT) / 0.6)) : 0;
    // off the throttle with the revs up: the wind-down (the engine braking, a lower, hollower note)
    // takes over from the pull, fading back into the idle as the revs fall
    const lift = P.coast && S[P.coast] && load < 0.08 && r > 0.12;
    e.coast += ((lift ? 1 : 0) - e.coast) * Math.min(1, (lift ? 6 : 2.5) * Math.max(0.016, t - (e.lastT || t))); e.lastT = t;
    const mix = Math.max(0, Math.min(1, (r - 0.04) * 3 + load * (P.loadK ?? 0.6))), cm = e.coast * Math.min(1, r * 3);
    const T = (p, v, tc = 0.06) => p.setTargetAtTime(v, t, tc);
    T(e.I.n.playbackRate, (P.idleRate + r * P.idleRise) * e.pm);
    T(e.I.g.gain, run * (1 - 0.85 * mix) * P.idleG, e.on ? 0.07 : 0.04);
    T(e.ga.gain, run * mix * (1 - cm) * P.accelG, e.on ? 0.07 : 0.04);
    T(e.gc.gain, run * mix * cm * P.coastG, e.on ? 0.07 : 0.04);
    // the run-up's grains: 120 ms each, a new one every 60 ms (triangular windows, half overlapped, sum
    // flat), from the point along it the revs are at (and pitched on past its top for the last of them)
    if (run > 0 && mix > 0.01) {
      const B = S[P.accel], G = 0.12, hop = G / 2;
      if (e.nextG < t) e.nextG = t + 0.01;
      while (e.nextG < t + 0.14) {
        const at = e.nextG, pos = Math.min(B.duration - G * 2.2, 0.05 + r * P.span + (Math.random() - 0.5) * 0.04);
        const n = c.createBufferSource(); n.buffer = B; n.playbackRate.value = (P.rate0 + r * P.rateK + load * 0.04) * e.pm;
        const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + G / 2); g.gain.linearRampToValueAtTime(0, at + G);
        n.connect(g); g.connect(e.ga); n.start(at, Math.max(0, pos)); n.stop(at + G + 0.01);
        e.nextG += hop;
      }
      // (the wind-down's grains the same way: read from where along the fall the revs are now, high
      // revs near its start)
      if (cm > 0.01) {
        const Cb = S[P.coast];
        if (e.nextC < t) e.nextC = t + 0.01;
        while (e.nextC < t + 0.14) {
          const at = e.nextC, pos = Math.max(0, Math.min(Cb.duration - G * 2.2, (1 - r) * P.coastSpan + (Math.random() - 0.5) * 0.04));
          const n = c.createBufferSource(); n.buffer = Cb; n.playbackRate.value = (P.coastRate0 + r * P.coastRateK) * e.pm;
          const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + G / 2); g.gain.linearRampToValueAtTime(0, at + G);
          n.connect(g); g.connect(e.gc); n.start(at, pos); n.stop(at + G + 0.01);
          e.nextC += hop;
        }
      }
    }
    T(e.lp.frequency, (1800 + r * 5000 + load * 4000) * (P.tone ?? 1));
    // where it is: fades with distance, loses its top, sits on its side
    let k = 1, side = 0, d = 0;
    const Ear = this.ear;
    if (s.pos && Ear && !s.inside) {
      const dx = s.pos.x - Ear.x, dy = s.pos.y - Ear.y, dz = s.pos.z - Ear.z; d = Math.hypot(dx, dy, dz);
      k = falloff(d, P.ref); const hx = Math.hypot(dx, dz) || 1; side = (dx * Math.cos(Ear.yaw) - dz * Math.sin(Ear.yaw)) / hx;
    }
    T(e.out.gain, k * this.mixGain('world') * (s.inside ? P.inside : 1.0) * P.level, 0.08);
    T(e.far.frequency, Math.max(900, 16000 / (1 + d * 0.1)));
    if (e.pn) T(e.pn.pan, Math.max(-0.8, Math.min(0.8, side * 0.8)));
  }
  // a running footfall: a deep thud with a scuff of whatever's underfoot
  // a footfall on this ground (concrete, grass, carpet, wood, snow, sand): one of the recorded steps
  // (the synthesized thud only until they've loaded); a running one lands harder and a shade lower
  // sprinting with the camera on your chest: a deep thump through it with every footfall, and the
  // housing and its mount rattling (hard plastic clicks and a hollow clack, different every stride)
  camJolt(k = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, R = Math.random, mg = this.mixGain('foley') * k;
    if (mg < 0.002) return;
    this.tone(t, 0.2, 68 + R() * 10, 34, 1.5 * mg);                                 // the thump
    this.tone(t + 0.004, 0.09, 140 + R() * 30, 70, 0.45 * mg, 'triangle');
    this.burst(t, 0.06, 260, 0.9, 0.45 * mg, 'lowpass', this.master, 90);
    const n = 2 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {                                                    // the rattle
      const tt = t + 0.012 + i * (0.018 + R() * 0.03), f = 2200 + R() * 2600;
      this.burst(tt, 0.012 + R() * 0.012, f, 6 + R() * 6, (0.16 + R() * 0.12) * mg * (i ? 0.7 : 1), 'bandpass');
    }
    this.burst(t + 0.02 + R() * 0.03, 0.035, 650 + R() * 350, 4, 0.22 * mg, 'bandpass');   // (the hollow clack of the shell)
  }
  // your own flamethrower, held on: a roar of burning fuel (a deep rumble under a hiss, gusting and
  // crackling), up in a moment when the trigger goes down and gone just after it's let go
  flameLoop(on) {
    const c = this.ctx; if (!c || !this.noise) return;
    const t = c.currentTime;
    if (!this.flameS) {
      if (!on) return;
      const src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.9;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.7;
      const lo = c.createGain(), hi = c.createGain(), g = c.createGain(); lo.gain.value = 1.2; hi.gain.value = 0.22; g.gain.value = 0;
      src.connect(lp); lp.connect(lo); src.connect(bp); bp.connect(hi); lo.connect(g); hi.connect(g); g.connect(this.master);
      const l1 = c.createOscillator(), l1g = c.createGain(); l1.frequency.value = 5.3; l1g.gain.value = 160; l1.connect(l1g); l1g.connect(lp.frequency);
      const l2 = c.createOscillator(), l2g = c.createGain(); l2.frequency.value = 11.7; l2g.gain.value = 0.25; l2.connect(l2g); l2g.connect(lo.gain);
      src.keep = l1.keep = l2.keep = true;   // (kept through level changes, like the wind)
      src.start(); l1.start(); l2.start();
      this.flameS = { g, srcs: [src, l1, l2], on: false };
    }
    const F = this.flameS, mg = this.mixGain('gun');
    if (on !== F.on) { F.on = on; F.g.gain.setTargetAtTime(on ? 0.55 * mg : 0, t, on ? 0.04 : 0.09); if (on) this.burst(t, 0.25, 900, 0.6, 0.5 * mg, 'lowpass', this.master, 250); }   // (the whoomp as it lights)
    if (on && Math.random() < 0.3) this.burst(t, 0.02, 1800 + Math.random() * 2500, 4, 0.06 * mg, 'bandpass');   // (crackle)
  }
  footstep(t, k, ground, run = true) {
    // sprinting: the wind dips under each footfall and swells back up between them
    const W = run && this.wind?.dk; if (W) { const g = W.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0.25, t, 0.015); g.setTargetAtTime(1, t + 0.08, 0.1); }
    if (ground === 'swim') { this.seg('swim', t, 0.55 * k, { rate: 0.95 + Math.random() * 0.1, fadeIn: 0.01 }); return; }
    const g = STEP_GROUNDS.has(ground) ? ground : ({ forest: 'grass', jungle: 'grass', desert: 'sand', backrooms: 'carpet' })[ground] || 'concrete';
    if (this.seg('step_' + g, t, (run ? 0.5 : 0.36) * k * (STEP_GAIN[g] || 1), { rate: (run ? 0.94 : 1) + Math.random() * 0.08, fadeIn: 0.003 })) return;
    const soft = g !== 'concrete' && g !== 'wood';
    const p = 0.9 + Math.random() * 0.2;
    this.tone(t, 0.14, 85 * p, 40, 1.5 * k);
    this.tone(t, 0.09, 210 * p, 95, 0.9 * k, 'triangle');
    this.burst(t, 0.07, soft ? 500 : 900, 1, (soft ? 0.5 : 0.7) * k, 'lowpass', this.master, 180);
    this.crunch(t + 0.004, 0.05, soft ? 1400 : 2600, (soft ? 0.25 : 0.18) * k, soft ? 6 : 4);
  }
  // drawing on a cigarette: an airy hiss through the filter and the cherry's faint crackle, held while you draw
  cigDrag(level) {
    const c = this.ctx; if (!c || !this.noise) return;
    let D = this._drag;
    if (!D) {
      if (level <= 0) return;
      const sr = c.sampleRate, cb = c.createBuffer(1, sr * 2, sr), d = cb.getChannelData(0);
      for (let i = 0; i < d.length; i++) if (Math.random() < 0.0016) { const a = 0.3 + Math.random() * 0.7, n = 20 + (Math.random() * 60 | 0); for (let k = 0; k < n && i + k < d.length; k++) d[i + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / (n * 0.3)); }
      const hs = c.createBufferSource(); hs.buffer = this.noise; hs.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 0.8;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
      const hg = c.createGain(); hg.gain.value = 0;
      hs.connect(bp); bp.connect(lp); lp.connect(hg); hg.connect(this.master);
      const cs = c.createBufferSource(); cs.buffer = cb; cs.loop = true;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
      const cg = c.createGain(); cg.gain.value = 0;
      cs.connect(hp); hp.connect(cg); cg.connect(this.master);
      hs.keep = cs.keep = true;   // (kept through a level change: hushAll stopping them left the drag silent for good)
      hs.start(); cs.start();
      D = this._drag = { hg, cg, bp };
    }
    const t = c.currentTime, g0 = this.mixGain('foley');
    D.hg.gain.setTargetAtTime(level * 0.18 * g0, t, level > 0 ? 0.12 : 0.08);
    D.cg.gain.setTargetAtTime(level * 0.32 * g0, t, level > 0 ? 0.2 : 0.06);
    D.bp.frequency.setTargetAtTime(1100 + level * 500, t, 0.3);   // (the draw tightens as it goes)
  }
  // the radio's switch: a sharp plastic tick (two clicks, the detent) and a little thunk in the dash
  // the gear stick: a rattle of the linkage coming out of the gate, then (into a gear) the heavy
  // kerchunk of the synchros catching: a thud low in the floor, a clack of metal on top
  // the phone's own little noises: a key click, a beep opening something, a lower one backing out,
  // a two-note chirp taking a job, and the screen waking / going dark
  phoneTone(kind) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, G = this.mixGain('ui') || 1;
    const note = (f, at, len, v, type = 'square') => {
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800;
      o.type = type; o.frequency.setValueAtTime(f, t + at);
      g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(v * G, t + at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      o.connect(lp); lp.connect(g); g.connect(this.master); o.start(t + at); o.stop(t + at + len + 0.02);
    };
    if (kind === 'nav') { note(2600, 0, 0.018, 0.05); note(1300, 0.004, 0.02, 0.03, 'triangle'); }
    else if (kind === 'open') { note(1320, 0, 0.06, 0.05); note(1760, 0.065, 0.08, 0.05); }
    else if (kind === 'back') { note(1500, 0, 0.05, 0.045); note(1050, 0.055, 0.07, 0.045); }
    else if (kind === 'pick') { note(1568, 0, 0.07, 0.055); note(2093, 0.08, 0.07, 0.055); note(2637, 0.16, 0.12, 0.05); }
    else if (kind === 'wake') { note(880, 0, 0.05, 0.035, 'sine'); note(1760, 0.05, 0.09, 0.04, 'sine'); }
    else if (kind === 'sleep') { note(1500, 0, 0.05, 0.035, 'sine'); note(700, 0.05, 0.08, 0.03, 'sine'); }
    else if (kind === 'deny') { note(330, 0, 0.12, 0.05); }
  }
  shiftClunk(into, fast = 0, radio = false) {   // (radio on: louder all round, to be heard over the music)   // (fast 0..1: louder the faster you're going, to be heard over the road)
    const c = this.ctx; if (!c || !this.noise) return; const t = c.currentTime, g0 = 2 * (0.9 + 1.8 * Math.min(1, fast)) * (radio ? 1.8 : 1) * this.mixGain('foley');
    const burst = (at, f, q, v, len) => {
      const s = c.createBufferSource(); s.buffer = this.noise;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.9 + Math.random() * 0.2); bp.Q.value = q;
      const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * g0, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      s.connect(bp); bp.connect(g); g.connect(this.master); s.start(at, Math.random() * 0.5, len + 0.02);
    };
    if (this._cam !== false) {   // (bodycam: the bassier, heavier clunk; clean audio keeps the lighter one)
      burst(t, 1400, 3, 0.25, 0.035); burst(t + 0.025, 900, 3, 0.2, 0.035);
      if (!into) return;
      const k = t + 0.07;
      burst(k, 650, 1.4, 0.8, 0.07); burst(k + 0.004, 2400, 4, 0.18, 0.04); burst(k + 0.03, 380, 2, 0.45, 0.1); burst(k + 0.002, 180, 1.2, 0.7, 0.12);
      const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(95, k); o.frequency.exponentialRampToValueAtTime(34, k + 0.16);
      const og = c.createGain(); og.gain.setValueAtTime(1.5 * g0, k); og.gain.exponentialRampToValueAtTime(0.0001, k + 0.22);
      o.connect(og); og.connect(this.master); o.start(k); o.stop(k + 0.24);
      return;
    }
    burst(t, 2200, 3, 0.25, 0.03); burst(t + 0.025, 1500, 3, 0.18, 0.03);   // (out of the old gear)
    if (!into) return;
    const k = t + 0.07;
    burst(k, 900, 1.5, 0.8, 0.06); burst(k + 0.004, 3200, 4, 0.35, 0.04); burst(k + 0.03, 600, 2, 0.3, 0.08);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, k); o.frequency.exponentialRampToValueAtTime(45, k + 0.12);
    const og = c.createGain(); og.gain.setValueAtTime(0.9 * g0, k); og.gain.exponentialRampToValueAtTime(0.0001, k + 0.16);
    o.connect(og); og.connect(this.master); o.start(k); o.stop(k + 0.18);
  }
  // the handbrake lever, yanked up: it's in the cabin, by your hip. Heard from inside (first person) at
  // a sensible level, not blaring; from the chase camera outside a closed car, through the body, dull
  handbrake(inside, shut) {
    const c = this.ctx; if (!c) return;
    let out = this.master;
    if (!inside && shut) { const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(this.master); out = lp; }
    this.loadSamples(); const buf = this.samples?.handbrake; if (!buf) return;
    this.handbrakeOff();
    const t = c.currentTime, src = c.createBufferSource(), g = c.createGain(), lvl = (inside ? 0.5 : shut ? 0.32 : 0.42) * this.mixGain('foley') * Math.pow(10, (-12 + 8.8) / 20);
    src.buffer = buf; src.playbackRate.value = 0.97 + Math.random() * 0.06;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + 0.004);
    src.connect(g); g.connect(out); src.start(t); src.stop(t + buf.duration + 0.05);
    this._hb = { src, g }; src.onended = () => { if (this._hb?.src === src) this._hb = null; };
  }
  // let go of it early (a short tug): the rest of the ratchet cut off, a quick fade
  handbrakeOff() {
    const h = this._hb; if (!h) return; this._hb = null;
    const t = this.ctx.currentTime; h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0.0001, t + 0.04);
    try { h.src.stop(t + 0.05); } catch (e) {}
  }
  radioClick(on) {
    const c = this.ctx; if (!c || !this.noise) return; const t = c.currentTime, g0 = 0.5 * this.mixGain('handling');
    const tick = (at, f, v) => {
      const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 1;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 2.5;
      const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * g0, at + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
      s.connect(bp); bp.connect(g); g.connect(this.master); s.start(at, Math.random() * 0.5, 0.05);
    };
    tick(t, on ? 3600 : 3000, 1); tick(t + 0.018, on ? 2400 : 1900, 0.55);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(on ? 190 : 150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.05);
    const og = c.createGain(); og.gain.setValueAtTime(0.35 * g0, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(og); og.connect(this.master); o.start(t); o.stop(t + 0.08);
  }
  play(name, v = 1, pos, extra) {
    if (!this.ctx) return;
    // a voice (the groans): whatever it starts is marked, so hushVoices can stop just those
    if (name === 'groan' && !this._voicing) {
      const before = new Set(this.live); this._voicing = true;
      try { return this.play(name, v, pos, extra); } finally { this._voicing = false; for (const n of this.live) if (!before.has(n)) n.voice = true; }
    }
    if (TRIM[name]) v *= Math.pow(10, TRIM[name] / 20);
    v *= this.mixGain(CAT_OF[name] || 'gore');
    if (CAT_OF[name] === 'handling' && name !== 'aim' && name !== 'unaim') v *= 0.9;   // (weapon handling: was halved, but with the softer mic chain that left reloads too quiet)
    // a sound out in the world (somebody else's shot, a body hitting the floor over there): heard
    // from where it happened, its distance applied after the punch and the squash, so a far-off
    // shot really is quiet (before them, the compressor pulled it straight back up)
    const E = this.ear;
    if (pos && E && this.world && name !== 'ric' && name !== 'chip') {
      const d = Math.hypot(pos.x - E.x, pos.y - E.y, pos.z - E.z);
      if (d > 1.2) return this.playAt(name, v, pos, extra, d);
    }
    if (SOFT.has(name) && this.soft) {   // (played straight into the soft bus: see init)
      const m = this.master; this.master = this.soft;
      try { return this.play2(name, v, pos, extra); } finally { this.master = m; }
    }
    if (GUN_SET.has(name) && this.gunMaster) {   // (your own shot: on its own chain, past the bed: see init)
      const m = this.master, gt = this.grit; this.master = this.gunMaster; this.grit = this.gunGrit;
      try { return this.play2(name, v, pos, extra); } finally { this.master = m; this.grit = gt; }
    }
    return this.play2(name, v, pos, extra);
  }
  playAt(name, v, pos, extra, d) {
    const c = this.ctx, now = c.currentTime;
    const reach = GUN_SET.has(name) ? 14 : name === 'crash' ? 45 : name === 'explode' || name === 'slam' ? 22 : name === 'bodyfall' ? 9 : BLOOD_SET.has(name) ? BLOOD_REACH : 4;
    const hold = name === 'groan' ? 22 : 5;   // (a groan runs up to twenty seconds: nothing may cut it short)
    const S = this.spatial(pos, now, reach, hold); if (!S) return;
    // its own little drive (the crunch the master bus would give it) and its own share of the room
    // (more of it the further off it is: a far shot is mostly the echo)
    let sh; if (SOFT.has(name)) sh = c.createGain(); else { sh = c.createWaveShaper(); sh.curve = this.driveCurve || (this.driveCurve = this.satCurve(2.2)); }   // (the wet ones: no drive)
    const gr = c.createWaveShaper(); gr.curve = this.gritCurve || (this.gritCurve = this.satCurve(9)); gr.connect(sh);
    const g = c.createGain(); g.gain.value = S.k * (SOFT.has(name) ? 1 : 0.65); sh.connect(g); g.connect(S.out);
    const rv = c.createGain(); rv.gain.value = 0.15 * (GUN_SET.has(name) || name === 'explode' ? Math.sqrt(S.k) : S.k);   // (a far shot is mostly echo; a far splat just fades)
    sh.connect(rv); rv.connect(this.verb);
    setTimeout(() => { for (const n of [sh, gr, g, rv]) try { n.disconnect(); } catch {} }, (hold - 1) * 1000 + (S.t - now) * 1000);
    const m = this.master, gt = this.grit;
    this.master = sh; this.grit = gr; this.tDelay = S.t - now; this.noVol = true;
    try { return this.play2(name, v, null, extra); } finally { this.master = m; this.grit = gt; this.tDelay = 0; this.noVol = false; }
  }
  play2(name, v, pos, extra) {
    // every sound but a gunshot comes out a hair higher or lower each time (about 3% either way)
    this.pr = GUN_SET.has(name) ? 1 : 1 + (Math.random() - 0.5) * 0.06;
    this.gv = GUN_SET.has(name) && extra?.bark ? extra : null;
    try { return this.play3(name, v, pos, extra); } finally { this.pr = 1; this.gv = null; }
  }
  play3(name, v, pos, extra) {
    const t = this.ctx.currentTime + (this.tDelay || 0), k = v * (this.noVol ? 1 : this.vol(pos));
    if (k < 0.002) return;
    switch (name) {
      case 'pistol': this.shot(t, k, { lo: 140, bright: 2800, len: 0.16 }); break;
      case 'shotgun': this.shot(t, k, { snap: 1.2, body: 1.4, lo: 95, bright: 1900, len: 0.32, tail: 0.8 }); this.crunch(t + 0.01, 0.06, 2500, 0.3 * k, 6); break;
      case 'rifle': this.shot(t, k, { snap: 1.2, lo: 160, bright: 3400, len: 0.13 }); break;
      case 'smg': this.shot(t, k, { snap: 0.9, body: 0.8, lo: 170, bright: 3000, len: 0.09, tail: 0.3 }); break;
      case 'swing': this.burst(t, 0.22, 700, 2, 0.45 * k, 'bandpass', this.master, 1600); break;
      case 'slash': this.crack(t, 0.5 * k, 5000); this.burst(t, 0.16, 2400, 1.2, 0.6 * k, 'bandpass', this.master, 900); this.squelch(t + 0.02, 0.22, 500, 0.9 * k); break;
      case 'stab': this.thump(t, 0.1, 130, 60, 0.8 * k); this.squelch(t, 0.18, 350, 1.2 * k); this.crunch(t, 0.05, 1600, 0.35 * k, 4); break;
      case 'thud': this.thump(t, 0.18, 95, 38, 1.1 * k); this.burst(t, 0.1, 600, 1, 0.5 * k); break;
      // a 90 kg body hitting the floor like a sack of sand: a deep, dead slam with no ring to it (and a
      // sub punch under it you feel more than hear), the heavy shush of the sack and the slap of its
      // cloth, a rattle of whatever's on it, and from a hard one a second, settling thud as it rolls
      case 'bodyfall': {
        const p = 0.88 + Math.random() * 0.24;
        this.thump(t, 0.32 + 0.12 * k, 62 * p, 24, 2.6 * k);
        this.tone(t, 0.22, 42 * p, 26, 1.6 * k);
        this.burst(t, 0.14 + 0.1 * k, 300 * p, 0.7, 1.6 * k, 'lowpass', this.master, 110);
        this.burst(t + 0.003, 0.05, 900 * p, 1.1, 0.45 * k, 'bandpass');
        this.burst(t + 0.002, 0.025, 2600, 1.4, 0.12 * k, 'bandpass');   // (the cloth's slap)
        this.cloth(t, 0.5 * k, 0.22);
        if (k > 0.45) this.metal(t + 0.02 + Math.random() * 0.04, 0.06 * k);   // (their kit)
        if (k > 0.5) { const d = 0.09 + Math.random() * 0.07; this.thump(t + d, 0.2, 54 * p, 24, 0.9 * k); this.burst(t + d, 0.12, 260, 0.7, 0.55 * k, 'lowpass', this.master, 100); }
        break;
      }
      case 'impact': this.crack(t, 0.5 * k, 2200); this.thump(t, 0.1, 130, 55, 0.9 * k); this.burst(t, 0.09, 700, 1.5, 0.6 * k, 'bandpass'); break;
      // blood (all recorded; extra = the ground it lands on, 'hard' or 'cloth'): a lot of it hitting a
      // wall or the floor, a drop landing, a wound spurting, a pool spreading (a stretch of its take)
      case 'splash': if (BLOOD_SOUNDS) this.seg('blood_splash_' + gr(extra), t, 0.5 * k, { rate: 0.92 + Math.random() * 0.16 }); break;
      case 'spurt': if (BLOOD_SOUNDS) this.seg('blood_spurt_short_' + gr(extra), t, 0.45 * k, { rate: 0.92 + Math.random() * 0.16, fadeIn: 0.006 }); break;
      case 'pool': {
        if (!BLOOD_SOUNDS) break;
        const P = SFX_SEGS['blood_pool_' + gr(extra)], r = P[Math.floor(Math.random() * P.length)], len = Math.min(r[1], 0.8 + Math.random() * 1.2);
        this.seg('blood_pool_' + gr(extra), t, 0.4 * k, { at: [r[0] + Math.random() * (r[1] - len), len, r[2]], fadeIn: 0.12 });
        break;
      }
      // recorded blood: drops landing, a wound opening up
      // someone down for good, groaning: one of the takes, whole (it plays out even if they die)
      case 'groan': {
        let n; do n = 1 + Math.floor(Math.random() * GROAN_COUNT); while (n === this._lastGroan);
        this._lastGroan = n; this.seg('groan' + n, t, 0.5 * k, { rate: 1, fadeIn: 0.02, fadeOut: 0.3 });
        break;
      }
      case 'drip': if (BLOOD_SOUNDS) this.seg('blood_drip_' + gr(extra), t, 0.35 * k, { rate: 0.94 + Math.random() * 0.12 }); break;
      // a round going into a body: a wet slap with a meaty thump under it
      case 'flesh': this.crack(t, 0.35 * k, 1800); this.thump(t, 0.09, 110, 50, 0.8 * k); this.squelch(t, 0.13, 600, 0.9 * k); break;
      // blunt blow: a hard smack, a body-shaking thump and some crunch
      case 'smack': this.crack(t, 0.9 * k, 2400); this.thump(t, 0.16, 120, 40, 1.4 * k); this.crunch(t + 0.005, 0.07, 1300, 0.6 * k, 7); break;
      // skull and bone: a dense crunch
      case 'bone': this.crack(t, 0.7 * k, 3200); this.crunch(t, 0.12, 1700, 0.9 * k, 14); this.thump(t, 0.12, 90, 40, 0.8 * k); break;
      // a limb or head coming off
      case 'gib': this.crunch(t, 0.18, 1200, 1.0 * k, 16); this.squelch(t, 0.45, 380, 1.4 * k); this.thump(t, 0.2, 80, 30, 1.1 * k); break;
      // a crusher hitting the floor
      // a machine hitting something: built fresh every time out of its parts, all scaled by how hard
      // (k up to ~1.6): the snap and the weight of it, sheet metal folding, the frame and panels ringing
      // at their own odd pitches, plastic cracking, glass on a big one, and bits clattering down after
      // a round into a vehicle's body: the recorded thunk of it punching through sheet metal
      case 'vhit': if (!this.seg('vhit', t, 0.95 * k, { rate: 0.9 + Math.random() * 0.2, fadeOut: 0.2 })) this.chip(t, k, null); break;
      case 'crash': {
        const s = Math.min(1.6, k), R = Math.random, big = Math.max(0, s - 0.6);
        // the recorded knocks, light, medium or heavy as hard as it hit (extra.tier, or by the force);
        // the bigger ones with the frame creaking and groaning after
        const tier = extra?.tier || (s < 0.45 ? 'l' : s < 1.0 ? 'm' : 'h');
        if (this.seg('crash_' + tier, t, Math.min(3.4, 1.7 + 1.3 * s) * (tier === 'h' ? 1.15 : 1), { rate: 0.9 + R() * 0.16, fadeOut: 0.6 })) {
          this.thump(t, 0.35 + 0.4 * s, 70 + R() * 25, 22, 1.2 + 1.2 * s);   // (the weight of it, under the recording)
          if (tier !== 'l' && R() < (tier === 'h' ? 0.85 : 0.45)) this.seg('creak', t + 0.06 + R() * 0.2, (tier === 'h' ? 1.0 : 0.65) * Math.min(1, s + 0.3), { slice: 0.5 + 0.5 * s, fadeIn: 0.05, rate: 0.8 + R() * 0.3 });
          if (tier === 'h' && big > 0.25 && R() < 0.5) this.seg('glass', t + 0.015, 0.35 * big, { at: GLASS_BITS[Math.floor(R() * GLASS_BITS.length)], rate: 0.9 + R() * 0.2, fadeOut: 0.15 });
          break;
        }
        this.crack(t, 0.8 * s, 1300 + R() * 900);
        this.thump(t, 0.22 + 0.28 * s, 80 + R() * 30, 26, 1.4 * s);
        this.burst(t, 0.16 + 0.32 * s, 650 + R() * 500, 0.6, 0.9 * s, 'lowpass', this.grit, 160);
        this.crunch(t + 0.004, 0.05 + 0.14 * s, 1900 - 600 * Math.min(1, s), 0.55 * s, Math.round(8 + 16 * s));
        const f0 = 150 + R() * 120;
        for (const [m, a] of [[1, 1], [2.63 + R() * 0.3, 0.55], [4.07 + R() * 0.5, 0.35], [6.3 + R(), 0.2]]) this.burst(t + R() * 0.01, 0.2 + 0.35 * s * a, f0 * m, 16 + R() * 10, 0.32 * s * a, 'bandpass');
        const pool = ['handling_holster', 'handling_stock', 'handling_pistol'];
        for (let i = 0, n = 1 + Math.round(2 * s); i < n; i++) this.seg(pool[Math.floor(R() * pool.length)], t + R() * 0.07, 0.4 * s, { rate: 0.5 + R() * 0.35 });
        if (R() < 0.75) this.burst(t + 0.008 + R() * 0.02, 0.03, 2200 + R() * 1200, 3, 0.45 * s, 'bandpass');
        if (big > 0.25 && R() < 0.8) this.seg('glass', t + 0.015, 0.45 * big, { at: GLASS_BITS[Math.floor(R() * GLASS_BITS.length)], rate: 0.9 + R() * 0.2, fadeOut: 0.15 });
        for (let i = 0, n = Math.round(2 + 7 * s); i < n; i++) this.clink(t + 0.07 + Math.pow(R(), 0.7) * (0.25 + 0.55 * s), 0.09 * s * (0.4 + R()), 900 + R() * 2600, R() < 0.4 ? 1 : 0);
        break;
      }
      case 'slam': this.crack(t, 1.4 * k, 1200); this.thump(t, 0.5, 70, 22, 2.0 * k); this.burst(t, 0.6, 900, 0.5, 1.2 * k, 'lowpass', this.grit, 120); this.tone(t + 0.02, 0.6, 210, 190, 0.12 * k, 'triangle'); break;
      // saw teeth in meat and bone
      case 'grind': this.crunch(t, 0.16, 2600, 0.9 * k, 14); this.tone(t, 0.18, 900, 700, 0.15 * k, 'sawtooth'); break;
      // arterial spurt
      case 'ric': this.ricochet(t, v, extra, pos); break;   // (placed in the world itself, not by vol())
      case 'chip': this.chip(t, v, pos); break;
      // a round striking armour plate: a hard tick and a short, bright, inharmonic ring (a steel plate
      // is not a bell: a few partials, gone in a fifth of a second)
      case 'plate': { if (this.seg('armor_ding', t, 0.85 * k, { rate: 0.9 + Math.random() * 0.2, fadeOut: 0.35 })) { this.crack(t, 0.25 * k, 5200); break; }   // (a slightly different pitch each time)
        const f = 2500 + Math.random() * 1100; this.crack(t, 0.45 * k, 5200); this.tone(t, 0.2, f, f * 0.996, 0.1 * k); this.tone(t, 0.14, f * 1.59, f * 1.585, 0.06 * k); this.tone(t, 0.09, f * 2.41, f * 2.4, 0.035 * k); this.thump(t, 0.06, 180, 90, 0.35 * k); break; }
      // raising (or lowering) the gun: a cloth swish, and the gear on you shifting: the magazine
      // rattling in its well, a carabiner or two chinking (all very quiet)
      // gear on the move (a step, a sharp turn): a short swish, and now and then a chink or the mag
      // gear on the move: a random mix from a pool of little kit noises, each one soft in and soft out
      // gear on the move: a stretch of cloth, and now and then a bit of the kit knocking (recorded
      // foley, cut up and mixed fresh each time; the synthesized kit until it's loaded)
      case 'gear': {
        const q = 0.25 * k;   // (a quarter: it was too much)
        if (!this.cloth(t, 0.22 * q, 0.3)) break;
        if (Math.random() < 0.45) this.metal(t + 0.03 + Math.random() * 0.08, 0.1 * q);
        break;
      }
      // raising (or lowering) the gun: the sleeve and the sling, and the gun knocking against your kit
      case 'aim': case 'unaim': {
        const q = 0.25 * k;   // (a quarter: it was too much)
        const up = name === 'aim', g = up ? 1 : 0.65;
        if (!this.cloth(t, 0.32 * q * g, up ? 0.4 : 0.3)) break;
        this.metal(t + 0.04 + Math.random() * 0.05, 0.13 * q * g);
        if (up && Math.random() < 0.5) this.metal(t + 0.12 + Math.random() * 0.08, 0.08 * q);
        break;
      }
      case 'footrun': this.footstep(t, k * 0.8, extra, true); break;
      case 'footwalk': this.footstep(t, k, extra, false); break;
      case 'heart': this.tone(t, 0.12, 55, 40, 0.9 * k); this.tone(t + 0.16, 0.1, 50, 38, 0.6 * k); break;
      // swapping guns: one goes away and the other comes out (a holster, and the sleeve)
      case 'switch':
        if (!this.seg('handling_holster', t, 0.3 * k)) break;
        this.cloth(t + 0.02, 0.18 * k, 0.3); break;
      // suppressed: no pew. A dull heavy cough out of the can (low, lowpassed), the action cycling
      // loud and metallic over it, a short muffled tail; a rifle keeps a dry supersonic snap
      case 'supp_p': {
        const bark = this.gv ? this.gv.bark : 1;
        this.burst(t, 0.07, 520 * bark, 0.9, 0.75 * k, 'lowpass', this.master, 220);
        this.thump(t, 0.07, 150, 65, 0.55 * k);
        this.burst(t + 0.004, 0.018, 2600, 2.5, 0.28 * k, 'bandpass');   // (the slide going back)
        this.burst(t + 0.05, 0.02, 3400, 3, 0.24 * k, 'bandpass');       // (and home)
        this.burst(t + 0.02, 0.28, 380, 0.7, 0.12 * k, 'lowpass', this.master, 160, 0.02); break;
      }
      case 'supp_r': {
        const bark = this.gv ? this.gv.bark : 1;
        this.crack(t, 0.32 * k, 3800);
        this.burst(t, 0.1, 700 * bark, 0.8, 0.85 * k, 'lowpass', this.master, 260);
        this.thump(t, 0.09, 120, 50, 0.7 * k);
        this.burst(t + 0.006, 0.022, 2200, 2.2, 0.3 * k, 'bandpass');
        this.burst(t + 0.045, 0.024, 3000, 2.5, 0.26 * k, 'bandpass');
        this.burst(t + 0.025, 0.4, 450, 0.7, 0.16 * k, 'lowpass', this.master, 170, 0.02); break;
      }
      case 'silenced': if (this.gv) this.burst(t, 0.05, this.gv.bark * 1.4, 4, 0.2 * k, 'bandpass'); this.crack(t, 0.25 * k, 2500); this.burst(t, 0.07, 1400, 1.5, 0.4 * k, 'bandpass'); this.thump(t, 0.05, 220, 100, 0.25 * k); break;
      case 'magnum': this.shot(t, k, { snap: 1.4, body: 1.5, lo: 100, bright: 2200, len: 0.28, tail: 0.8 }); break;
      case 'heavy': this.shot(t, k, { snap: 1.1, body: 1.15, lo: 125, bright: 2400, len: 0.18, tail: 0.55 }); break;
      case 'minigun': this.shot(t, k, { snap: 0.8, body: 0.7, lo: 160, bright: 2800, len: 0.06, tail: 0.25 }); break;
      case 'spin': this.tone(t, 0.06, 220 + Math.random() * 40, 200, 0.05 * k, 'sawtooth'); break;
      case 'rail': this.crack(t, 1.2 * k, 6000); this.tone(t, 0.5, 2400, 180, 0.4 * k, 'sawtooth'); this.burst(t, 0.35, 5000, 0.8, 0.8 * k, 'highpass'); this.thump(t, 0.3, 90, 30, 1.2 * k); break;
      case 'rocket': this.crack(t, 0.6 * k, 2000); this.burst(t, 0.6, 900, 0.6, 1.0 * k, 'lowpass', this.grit, 300); this.thump(t, 0.3, 120, 45, 0.9 * k); break;
      case 'gl': this.crack(t, 0.5 * k, 1500); this.thump(t, 0.14, 170, 60, 1.1 * k); this.burst(t, 0.1, 700, 1, 0.5 * k); break;
      case 'flame': this.burst(t, 0.3, 600, 0.4, 0.45 * k); break;
      case 'ignite': this.burst(t, 0.5, 400, 0.5, 0.7 * k); this.burst(t, 0.2, 2500, 1, 0.2 * k, 'highpass'); break;
      case 'jet': this.burst(t, 0.3, 350, 0.5, 0.5 * k); break;
      case 'zap': for (let i = 0; i < 4; i++) this.tone(t + i * 0.03, 0.03, 1800 + Math.random() * 1500, 900, 0.08 * k, 'square'); this.burst(t, 0.12, 6000, 1, 0.25 * k, 'highpass'); break;
      // a bolt worked: up, back (a ratcheting clack), forward, down
      // a bolt worked: up, back, forward, down (all recorded handling)
      case 'bolt': this.seg('bolt', t, 0.4 * k, { rate: 0.98 + Math.random() * 0.04, fadeIn: 0.002 }); break;
      case 'ping': this.seg('garand_ping', t, 0.4 * k, { rate: 0.98 + Math.random() * 0.04, fadeIn: 0.002 }); break;
      // reloading
      // (each with a real piece of a gun being handled laid under it)
      case 'magout': this.seg('handling_pistol', t, 0.3 * k); this.metal(t + 0.1 + Math.random() * 0.05, 0.14 * k); break;
      case 'magin': this.seg('handling_stock', t, 0.36 * k); this.seg('handling_pistol', t + 0.01, 0.16 * k); break;
      case 'rack': this.seg('handling_stock', t, 0.3 * k); this.seg('handling_pistol', t + 0.14, 0.34 * k); break;
      case 'shell': this.seg('handling_pistol', t, 0.24 * k, { rate: 1.05 + Math.random() * 0.1 }); break;
      // a shotgun's tube being fed: the first shell, and every one after it (recorded)
      case 'shellfirst': case 'shellnext':
        this.seg(name === 'shellfirst' ? 'shotgun_first' : 'shotgun_next', t, 0.5 * k, { rate: 0.98 + Math.random() * 0.04, fadeIn: 0.002 });
        break;
      case 'dry': this.seg('handling_stock', t, 0.14 * k, { rate: 1.2 + Math.random() * 0.1 }); break;
      case 'beep': this.tone(t, 0.08, 1850, 1850, 0.22 * k, 'square'); break;
      case 'explode': this.crack(t, 1.6 * k, 1500); this.thump(t, 0.9, 75, 20, 2.0 * k); this.burst(t, 1.4, 1400, 0.4, 1.8 * k, 'lowpass', this.grit, 150); this.burst(t, 0.3, 2500, 0.5, 1.0 * k); this.crunch(t + 0.03, 0.5, 1800, 0.5 * k, 18); break;
      case 'shatter':
        // (recorded: one of the breaks, a little different in pitch each time, and the pieces coming down after it)
        if (this.seg('glass', t, 0.9 * k, { rate: 0.9 + Math.random() * 0.2, fadeOut: 0.3 })) {
          for (let i = 0; i < 2; i++) this.seg('glass', t + 0.35 + Math.random() * 0.5, 0.3 * k, { at: GLASS_BITS[Math.floor(Math.random() * GLASS_BITS.length)], rate: 0.95 + Math.random() * 0.15, fadeOut: 0.15 });
          break;
        }
        this.burst(t, 0.25, 4500, 1.5, 0.9 * k, 'highpass'); this.tone(t, 0.15, 160, 60, 0.5 * k);
        for (let i = 0; i < 7; i++) this.clink(t + 0.02 + Math.random() * 0.25, 0.2 * k, 1800 + Math.random() * 1600);   // pieces landing
        break;
      // a piece of glass landing (or breaking again), and broken glass underfoot
      case 'glassbits': case 'glassstep': {
        const step = name === 'glassstep', at = GLASS_BITS[Math.floor(Math.random() * GLASS_BITS.length)];
        if (this.seg('glass', t, (step ? 0.3 : 0.45) * k, { at: step ? [at[0], Math.min(at[1], 0.22), at[2]] : at, rate: (step ? 1.1 : 1) + Math.random() * 0.2, fadeOut: step ? 0.1 : 0.15 })) break;
        for (let i = 0; i < (step ? 2 : 3); i++) this.clink(t + Math.random() * 0.08, 0.12 * k, 2200 + Math.random() * 1800);
        break;
      }
    }
  }
}
