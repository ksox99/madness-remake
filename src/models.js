// Weapon models, family by family: plain data (see buildParts in weapons.js for what each part is).
// Shapes are drawn as side outlines ('p': [z, y] points, +z toward the muzzle, +y up, the hand at the
// origin; a third number rounds that corner off) cut from stock of some width, turned parts ('l':
// [radius, z] outlines spun round the bore), and boxes ('b' rounded over, 'bs' sharp).

// a side-outline part: pts, how wide across, colour; x to set it off-centre; holes cut through it
export const P = (pts, thick, col, x = 0, soft = 1, holes = null) => ['p', pts, thick, x, col, soft, holes];
// a turned part along the bore at height y
export const L = (pts, y, col, x = 0, segs = 20) => ['l', pts, x, y, col, segs];
// a plain round tube from z0 to z1 (r, or r0 at z0 tapering to r1 at z1)
export const tube = (r0, z0, z1, y, col, r1 = r0) => L([[r0 * 0.55, z0], [r0, z0 + 0.001], [r1, z1 - 0.001], [r1 * 0.55, z1]], y, col);

// ---------------------------------------------------------------- handguns
// A semi-auto pistol. o: len (slide), h (slide height), slide, frame, grip, panel colours; hammer,
// rail, rib, dust (frame length as a share of the slide), thick, gripH, bore
export function pistol(o = {}) {
  const len = o.len ?? 0.19, h = o.h ?? 0.034, yb = 0.029, yt = yb + h, z0 = -0.032, z1 = z0 + len;
  const sl = o.slide || 'K', fr = o.frame || 'K', gr = o.grip || fr, th = o.thick ?? 0.028, gb = -(o.gripH ?? 0.075);
  const zf = z0 + len * (o.dust ?? 0.72);
  const parts = [
    // the slide: a chamfered nose, a rounded top, its back squared off
    P([[z0, yb], [z1, yb], [z1, yt - 0.009, 0.002], [z1 - 0.013, yt, 0.004], [z0 + 0.006, yt, 0.004], [z0, yt - 0.005, 0.002]], th, sl),
    // the frame: dust cover under the slide's front, down to the trigger guard
    P([[z0 - 0.002, yb + 0.002], [zf, yb + 0.002], [zf, yb - 0.012, 0.004], [0.012, yb - 0.014], [z0 - 0.002, yb - 0.01, 0.004]], th - 0.003, fr),
    // the trigger guard: a loop
    P([[0.0, yb - 0.01], [0.054, yb - 0.01], [0.056, yb - 0.022, 0.01], [0.044, yb - 0.043, 0.012], [0.008, yb - 0.045, 0.006], [-0.002, yb - 0.03]], 0.011, fr, 0, 1,
      [[[0.007, yb - 0.016], [0.046, yb - 0.016], [0.046, yb - 0.023, 0.006], [0.038, yb - 0.037, 0.008], [0.013, yb - 0.039, 0.004], [0.007, yb - 0.03]]]),
    // the trigger
    P([[0.019, yb - 0.014], [0.026, yb - 0.014], [0.025, yb - 0.026, 0.004], [0.02, yb - 0.035, 0.002], [0.016, yb - 0.033], [0.02, yb - 0.024]], 0.006, 'K'),
    // the grip, raked back, a beavertail over the web of the hand
    P([[0.004, yb - 0.012], [-0.016, gb + 0.004, 0.004], [-0.052, gb + 0.008, 0.006], [-0.037, yb - 0.018, 0.012], [-0.047, yb - 0.004, 0.006], [-0.03, yb + 0.002, 0.003]], th + 0.001, gr),
    // the magazine's base plate
    P([[-0.014, gb + 0.006], [-0.017, gb - 0.003, 0.002], [-0.054, gb + 0.002, 0.002], [-0.052, gb + 0.009]], th + 0.002, 'K'),
    // the bore, and the sights
    ['c', 0.0052, 0.004, 0, yb + h * 0.55, z1 + 0.0005, 'K'], ['c', 0.0036, 0.006, 0, yb + h * 0.55, z1 + 0.002, 'K'],
    ['bs', 0.004, 0.007, 0.006, 0, yt + 0.003, z1 - 0.01, 'K'],
    ['bs', 0.018, 0.007, 0.007, 0, yt + 0.003, z0 + 0.008, 'K'],
    // the ejection port (on the right: -x)
    ['bs', 0.002, h * 0.45, len * 0.2, -(th / 2 + 0.0005), yb + h * 0.62, z0 + len * 0.48, 'K'],
  ];
  // slide serrations: ribs at the back
  for (let i = 0; i < 5; i++) parts.push(['bs', th + 0.001, h * 0.62, 0.0016, 0, yb + h * 0.42, z0 + 0.008 + i * 0.0045, o.serr || 'K']);
  if (o.panel) parts.push(P([[-0.004, yb - 0.022], [-0.019, gb + 0.016, 0.004], [-0.044, gb + 0.019, 0.004], [-0.034, yb - 0.024, 0.006]], th + 0.004, o.panel));
  if (o.hammer) parts.push(P([[z0 + 0.004, yt - 0.012], [z0 + 0.002, yt - 0.002], [z0 - 0.009, yt + 0.006, 0.003], [z0 - 0.012, yt + 0.001], [z0 - 0.003, yt - 0.013]], 0.008, 'K'));
  if (o.rail) parts.push(['b', th - 0.006, 0.008, (zf - 0.06), 0, yb - 0.016, (zf + 0.06) / 2, 'K']);
  if (o.rib) parts.push(['b', 0.012, 0.01, len - 0.012, 0, yt + 0.005, z0 + len / 2 + 0.004, o.ribCol || sl]);
  return parts;
}

// A revolver: frame, fluted cylinder, barrel with an underlug, a rounded wooden grip, hammer and sights.
export function revolver(o = {}) {
  const col = o.col || 'S', bl = o.barrel ?? 0.15, by = 0.058, z0 = 0.075, z1 = z0 + bl;
  const parts = [
    // the frame: the top strap over the cylinder, the window it sits in, the front of the trigger guard
    P([[-0.03, 0.04], [-0.022, 0.068, 0.006], [0.012, 0.072, 0.004], [0.078, 0.07], [0.078, 0.032], [0.06, 0.022, 0.006], [0.012, 0.02], [-0.006, 0.02], [-0.03, 0.028, 0.004]], 0.028, col, 0, 1,
      [[[0.013, 0.067], [0.074, 0.067], [0.074, 0.025], [0.013, 0.025]]]),
    // the cylinder, with its flutes
    ['c', 0.021, 0.058, 0, 0.046, 0.0435, col],
    // the barrel, and the lug under it running to the muzzle
    tube(0.0095, z0, z1, by, col),
    P([[z0, 0.052], [z1, 0.052], [z1, 0.04, 0.004], [z0 + 0.02, 0.036, 0.01], [z0, 0.034]], 0.014, col),
    // the trigger guard and trigger
    P([[-0.004, 0.024], [0.044, 0.024], [0.046, 0.012, 0.01], [0.034, -0.008, 0.01], [0.004, -0.01, 0.006], [-0.006, 0.006]], 0.01, col, 0, 1,
      [[[0.003, 0.018], [0.038, 0.018], [0.037, 0.011, 0.006], [0.028, -0.002, 0.008], [0.008, -0.004, 0.004], [0.003, 0.006]]]),
    P([[0.012, 0.02], [0.019, 0.02], [0.018, 0.008, 0.004], [0.012, -0.002, 0.002], [0.009, 0.001], [0.013, 0.01]], 0.006, 'K'),
    // the grip: a rounded wooden butt, raked back
    P([[-0.006, 0.022], [-0.026, -0.055, 0.008], [-0.042, -0.07, 0.01], [-0.06, -0.06, 0.01], [-0.045, 0.012, 0.012], [-0.03, 0.03, 0.006]], 0.03, o.grip || 'H'),
    // the hammer, and the sights
    P([[-0.024, 0.058], [-0.03, 0.078, 0.002], [-0.042, 0.082, 0.003], [-0.04, 0.074], [-0.03, 0.052]], 0.008, col),
    ['bs', 0.004, 0.012, 0.012, 0, by + 0.014, z1 - 0.01, col],
    ['c', 0.0035, 0.004, 0, by, z1 + 0.0002, 'K'],
  ];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push(['bs', 0.006, 0.006, 0.05, Math.cos(a) * 0.019, 0.046 + Math.sin(a) * 0.019, 0.0435, 'K']); }   // (flutes)
  return parts;
}

// The Luger: the toggle joint on top, its round knobs, a thin barrel, the steeply raked grip.
export function luger() {
  return [
    P([[-0.045, 0.036], [0.085, 0.036], [0.085, 0.06, 0.003], [0.06, 0.064, 0.004], [-0.03, 0.064, 0.004], [-0.045, 0.054, 0.004]], 0.026, 'K'),
    tube(0.0085, 0.08, 0.2, 0.054, 'K'), tube(0.011, 0.08, 0.1, 0.054, 'K'),
    // the toggle: two links folded over the back, the knobs either side
    P([[-0.042, 0.064], [0.02, 0.064], [0.014, 0.072, 0.004], [-0.034, 0.074, 0.005]], 0.02, 'K'),
    ['d', 0.009, 0.038, 0, 0.071, -0.036, 'K'],
    // the trigger guard, trigger and frame under it
    P([[-0.03, 0.036], [0.06, 0.036], [0.058, 0.03, 0.004], [-0.02, 0.026]], 0.024, 'K'),
    P([[0.0, 0.03], [0.048, 0.03], [0.05, 0.018, 0.01], [0.038, 0.0, 0.01], [0.008, -0.002, 0.006], [-0.002, 0.014]], 0.01, 'K', 0, 1,
      [[[0.007, 0.025], [0.041, 0.025], [0.041, 0.017, 0.006], [0.032, 0.006, 0.008], [0.012, 0.004, 0.004], [0.007, 0.014]]]),
    P([[0.02, 0.028], [0.026, 0.028], [0.024, 0.016, 0.004], [0.018, 0.008], [0.016, 0.012]], 0.006, 'K'),
    // the grip: wooden panels on a steeply raked frame
    P([[0.004, 0.03], [-0.034, -0.062, 0.006], [-0.07, -0.05, 0.008], [-0.04, 0.034, 0.008]], 0.027, 'K'),
    P([[-0.004, 0.02], [-0.034, -0.05, 0.004], [-0.06, -0.042, 0.005], [-0.036, 0.024, 0.005]], 0.031, 'W'),
    ['bs', 0.004, 0.007, 0.006, 0, 0.065, 0.19, 'K'],
  ];
}

// The Mauser C96: a long boxy receiver, the magazine in front of the trigger, the broomhandle grip.
export function c96() {
  return [
    P([[-0.045, 0.03], [0.17, 0.03], [0.17, 0.07, 0.004], [0.12, 0.074, 0.006], [-0.03, 0.074, 0.006], [-0.045, 0.064, 0.004]], 0.03, 'G'),
    tube(0.0095, 0.17, 0.29, 0.064, 'K'), ['bs', 0.004, 0.01, 0.008, 0, 0.076, 0.28, 'K'],
    // the magazine well, ahead of the trigger
    P([[0.05, 0.032], [0.13, 0.032], [0.126, -0.03, 0.006], [0.054, -0.03, 0.006]], 0.026, 'G'),
    ['bs', 0.027, 0.004, 0.06, 0, 0.0, 0.09, 'K'],
    // trigger guard and trigger
    P([[-0.004, 0.032], [0.05, 0.032], [0.05, 0.006, 0.01], [0.03, -0.01, 0.008], [0.004, -0.008, 0.006], [-0.008, 0.012]], 0.011, 'G', 0, 1,
      [[[0.004, 0.026], [0.044, 0.026], [0.043, 0.008, 0.006], [0.028, -0.004, 0.006], [0.008, -0.002, 0.004], [0.003, 0.012]]]),
    P([[0.018, 0.03], [0.025, 0.03], [0.024, 0.014, 0.004], [0.017, 0.004], [0.014, 0.008]], 0.006, 'K'),
    // the broomhandle: round-backed, grooved wood
    P([[-0.012, 0.03], [-0.03, -0.06, 0.008], [-0.072, -0.058, 0.012], [-0.06, 0.028, 0.01]], 0.03, 'W'),
    ...[0, 1, 2, 3, 4, 5].map(i => ['bs', 0.032, 0.003, 0.034, 0, -0.045 + i * 0.013, -0.046 + i * 0.0028, 'D', 0.2]),
    // the hammer
    P([[-0.042, 0.066], [-0.048, 0.082, 0.004], [-0.058, 0.082, 0.004], [-0.05, 0.062]], 0.01, 'K'),
  ];
}

// ---------------------------------------------------------------- shared long-gun parts
// a pistol grip at the hand, raked back; y: where its top meets the gun; z: the front of its top
export const grip = (o = {}) => {
  const col = o.col || 'K', y = o.y ?? 0.024, z = o.z ?? 0.016, rk = o.rake ?? 0.034, h = o.h ?? 0.095, w = o.w ?? 0.029, b = y - h;
  return [P([[z, y], [z - rk, b + 0.006, 0.006], [z - rk - 0.04, b + 0.004, 0.008], [z - 0.04, y - 0.014, 0.012], [z - 0.044, y]], w, col)];
};
// a trigger guard (a loop) and trigger under the gun, from just ahead of the grip; y: the underside
export const guard = (o = {}) => {
  const col = o.col || 'K', y = o.y ?? 0.024, z = o.z ?? 0.012, n = o.len ?? 0.056;
  return [
    P([[z - 0.004, y], [z + n, y], [z + n + 0.001, y - 0.01, 0.006], [z + n - 0.01, y - 0.03, 0.01], [z + 0.004, y - 0.032, 0.005], [z - 0.004, y - 0.02]], 0.011, col, 0, 1,
      [[[z + 0.003, y - 0.006], [z + n - 0.005, y - 0.006], [z + n - 0.005, y - 0.012, 0.005], [z + n - 0.014, y - 0.025, 0.006], [z + 0.008, y - 0.026, 0.004], [z + 0.003, y - 0.018]]]),
    P([[z + 0.016, y], [z + 0.023, y], [z + 0.022, y - 0.012, 0.004], [z + 0.016, y - 0.021, 0.002], [z + 0.012, y - 0.019], [z + 0.016, y - 0.01]], 0.006, 'K'),
  ];
};
// a straight box magazine hanging from (z, y) (the middle of its top), h long, len deep, leaning its
// foot forward by lean metres, with a base plate
export const mag = (z, y, h, len, col = 'K', lean = 0, w = 0.026) => {
  const zb = z + lean;
  return tagMag([
    P([[z - len / 2, y], [z + len / 2, y], [zb + len / 2, y - h, 0.004], [zb - len / 2, y - h, 0.004]], w, col),
    P([[zb - len / 2 - 0.002, y - h + 0.007], [zb + len / 2 + 0.002, y - h + 0.007], [zb + len / 2 + 0.002, y - h - 0.004, 0.002], [zb - len / 2 - 0.002, y - h - 0.004, 0.002]], w + 0.003, col),
  ]);
};
// (marked as the magazine: kept a separate mesh, so it can leave the gun in a reload)
const tagMag = (parts) => { for (const p of parts) p.mag = true; return parts; };
// a curved (banana) magazine: an even arc from straight down at its top to `bend` radians forward
export const curveMag = (z, y, h, len, bend, col = 'K', w = 0.028) => {
  const n = 10, front = [], back = [];
  let cz = z, cy = y;
  for (let i = 0; i <= n; i++) {
    const a = bend * i / n;
    front.push([cz + Math.cos(a) * len / 2, cy + Math.sin(a) * len / 2]); back.push([cz - Math.cos(a) * len / 2, cy - Math.sin(a) * len / 2]);
    const am = bend * (i + 0.5) / n; cz += Math.sin(am) * h / n; cy -= Math.cos(am) * h / n;
  }
  front[n].push(0.004); back[n].push(0.004);
  return tagMag([P([...front, ...back.reverse()], w, col)]);
};
// sights: a post (with protective ears if wings) and a rear notch block
export const post = (z, y, col = 'K', wings = false) => [['bs', 0.0035, 0.012, 0.004, 0, y + 0.006, z, col], ...(wings ? [['bs', 0.003, 0.014, 0.012, 0.008, y + 0.007, z, col], ['bs', 0.003, 0.014, 0.012, -0.008, y + 0.007, z, col]] : [])];
export const notch = (z, y, col = 'K') => [['bs', 0.006, 0.01, 0.008, 0.006, y + 0.005, z, col], ['bs', 0.006, 0.01, 0.008, -0.006, y + 0.005, z, col]];

// ---------------------------------------------------------------- sub-machine guns
export function uzi() {
  return [
    P([[-0.07, 0.02], [0.185, 0.02], [0.185, 0.075, 0.006], [0.172, 0.083, 0.006], [-0.06, 0.083, 0.006], [-0.07, 0.072, 0.004]], 0.042, 'K'),
    ['b', 0.032, 0.006, 0.2, 0, 0.085, 0.06, 'G'],                                        // top cover
    ['b', 0.008, 0.012, 0.018, 0.018, 0.086, 0.12, 'K'],                                  // cocking knob
    L([[0.008, 0.185], [0.016, 0.186], [0.017, 0.2], [0.01, 0.202]], 0.052, 'K'), tube(0.0065, 0.2, 0.228, 0.052, 'K'),   // barrel nut, barrel
    ...post(0.172, 0.083, 'K', true), ...notch(-0.05, 0.083),
    // the grip, with the magazine through it, and its trigger guard
    P([[0.024, 0.02], [0.018, -0.086, 0.006], [-0.03, -0.086, 0.006], [-0.024, 0.02]], 0.034, 'K'),
    P([[0.014, -0.08], [0.012, -0.156, 0.003], [-0.018, -0.156, 0.003], [-0.016, -0.08]], 0.024, 'G'),
    ...guard({ y: 0.02, z: 0.026, len: 0.05 }),
    ['b', 0.008, 0.012, 0.2, 0, 0.094, -0.04, 'M'],                                       // the stock, folded
  ];
}
export function mp5() {
  return [
    P([[-0.085, 0.024], [0.16, 0.024], [0.16, 0.072, 0.012], [0.14, 0.08, 0.008], [-0.07, 0.08, 0.012], [-0.085, 0.07, 0.006]], 0.038, 'K'),
    tube(0.009, 0.14, 0.262, 0.074, 'K'),                                                 // cocking tube
    ['b', 0.006, 0.008, 0.018, 0.022, 0.074, 0.21, 'K'],                                  // its handle
    P([[0.15, 0.022], [0.262, 0.026], [0.268, 0.058, 0.01], [0.258, 0.066, 0.006], [0.15, 0.066]], 0.046, 'G'),   // slim handguard
    tube(0.0075, 0.26, 0.312, 0.046, 'K'), tube(0.011, 0.272, 0.29, 0.046, 'K'),
    ['d', 0.013, 0.008, 0, 0.088, 0.268, 'K', 'z'], ...post(0.268, 0.078),                // hooded front sight
    ['d', 0.012, 0.016, 0, 0.09, -0.05, 'K'],                                             // drum rear sight
    ...curveMag(0.115, 0.024, 0.13, 0.03, 0.38, 'K', 0.024),
    ...grip({ y: 0.024 }), ...guard({ y: 0.024 }),
    P([[-0.082, 0.076], [-0.29, 0.068, 0.01], [-0.302, 0.064, 0.004], [-0.302, -0.01, 0.006], [-0.288, -0.014, 0.01], [-0.2, 0.018, 0.02], [-0.082, 0.03]], 0.032, 'K'),
  ];
}
export function ump() {
  return [
    P([[-0.09, 0.015], [0.22, 0.015], [0.275, 0.03, 0.008], [0.275, 0.078, 0.006], [0.25, 0.084, 0.006], [-0.08, 0.084, 0.006], [-0.09, 0.075, 0.004]], 0.046, 'G'),
    ['b', 0.02, 0.012, 0.16, 0, 0.09, 0.07, 'K'],                                          // rail
    ...[0, 1, 2].map(i => ['bs', 0.047, 0.004, 0.03, 0, 0.032 + i * 0.012, 0.215, 'K']),  // vents
    tube(0.009, 0.275, 0.305, 0.05, 'K'),
    ...mag(0.13, 0.016, 0.14, 0.04, 'K', 0.012),
    ...grip({ y: 0.016, col: 'G' }), ...guard({ y: 0.016, col: 'G' }),
    P([[-0.09, 0.075], [-0.3, 0.07, 0.008], [-0.31, 0.0, 0.008], [-0.22, 0.012], [-0.09, 0.03]], 0.024, 'K', 0, 1, [[[-0.12, 0.062], [-0.28, 0.058], [-0.286, 0.014], [-0.22, 0.024], [-0.12, 0.042]]]),
  ];
}
export function thompson() {
  const parts = [
    P([[-0.085, 0.02], [0.18, 0.02], [0.18, 0.072, 0.006], [0.165, 0.08, 0.006], [-0.07, 0.08, 0.008], [-0.085, 0.07, 0.005]], 0.044, 'G'),
    ['b', 0.02, 0.014, 0.03, 0, 0.087, -0.05, 'G'],                                        // rear sight
    ['b', 0.008, 0.016, 0.02, 0.026, 0.06, 0.06, 'K'],                                    // cocking knob
    tube(0.0085, 0.18, 0.43, 0.05, 'K'),
    L([[0.011, 0.402], [0.0145, 0.406], [0.0145, 0.44], [0.011, 0.445]], 0.05, 'K'),       // Cutts compensator
    ...post(0.43, 0.057),
    // the vertical foregrip
    P([[0.195, 0.022], [0.252, 0.022], [0.246, -0.05, 0.01], [0.236, -0.066, 0.008], [0.214, -0.066, 0.008], [0.2, -0.04, 0.008], [0.205, -0.02]], 0.03, 'W'),
    // the drum, its feed lips, its key
    ...tagMag([['d', 0.065, 0.045, 0, -0.05, 0.11, 'K', 'z'], ['b', 0.03, 0.03, 0.04, 0, 0.005, 0.11, 'K'], ['c', 0.012, 0.012, 0, -0.05, 0.083, 'G']]),
    ...grip({ y: 0.022, col: 'W', z: 0.006 }), ...guard({ y: 0.022, col: 'G', z: 0.002 }),
    P([[-0.085, 0.076], [-0.37, 0.056, 0.012], [-0.376, 0.05], [-0.376, -0.035, 0.01], [-0.36, -0.04, 0.012], [-0.16, 0.0, 0.02], [-0.085, 0.026]], 0.038, 'W'),
    P([[-0.376, 0.052], [-0.382, 0.052], [-0.382, -0.038], [-0.376, -0.038]], 0.04, 'K'),  // butt plate
  ];
  for (let i = 0; i < 11; i++) parts.push(['d', 0.016, 0.006, 0, 0.05, 0.19 + i * 0.019, 'K', 'z']);   // cooling fins
  return parts;
}
export function mp40() {
  return [
    tube(0.021, -0.09, 0.2, 0.05, 'K'), L([[0.002, -0.1], [0.016, -0.098], [0.021, -0.088]], 0.05, 'K'),
    P([[0.1, 0.03], [0.165, 0.03], [0.16, -0.04, 0.004], [0.105, -0.04, 0.004]], 0.03, 'K'),         // magazine well
    P([[-0.07, 0.03], [0.105, 0.03], [0.1, 0.012, 0.006], [0.03, 0.008], [-0.06, 0.01, 0.006]], 0.03, 'N'),   // bakelite lower
    tube(0.0085, 0.2, 0.33, 0.05, 'K'),
    P([[0.2, 0.033], [0.3, 0.033], [0.3, 0.024], [0.2, 0.02]], 0.018, 'K'),                         // the barrel rest
    ['d', 0.012, 0.008, 0, 0.066, 0.322, 'K', 'z'], ...post(0.322, 0.062), ...notch(0.0, 0.07),
    ['b', 0.006, 0.01, 0.018, 0.026, 0.05, 0.02, 'K'],                                              // bolt knob
    ...mag(0.133, -0.035, 0.14, 0.03, 'K', 0, 0.022),
    ...grip({ y: 0.012, col: 'N', z: 0.008 }), ...guard({ y: 0.012, z: 0.004 }),
    // the folding stock: two struts and a butt plate
    ['c', 0.0045, 0.24, 0.0, 0.05, -0.2, 'K'], ['c', 0.0045, 0.25, 0.0, 0.004, -0.205, 'K'],
    P([[-0.325, 0.068], [-0.31, 0.068, 0.004], [-0.31, -0.012, 0.004], [-0.325, -0.016, 0.006], [-0.33, 0.026]], 0.018, 'K'),
  ];
}
export function ppsh() {
  const parts = [
    P([[-0.05, 0.03], [0.17, 0.03], [0.17, 0.078, 0.008], [-0.04, 0.08, 0.01], [-0.05, 0.07]], 0.042, 'G'),
    tube(0.02, 0.17, 0.35, 0.058, 'G'), tube(0.0075, 0.17, 0.355, 0.058, 'K'),
    P([[0.342, 0.035], [0.376, 0.035], [0.366, 0.082, 0.004], [0.342, 0.082]], 0.03, 'G'),          // slanted muzzle brake
    ...post(0.34, 0.08), ['b', 0.014, 0.012, 0.03, 0, 0.087, 0.0, 'G'],
    ...tagMag([['d', 0.068, 0.05, 0, -0.045, 0.1, 'K', 'z'], ['d', 0.071, 0.012, 0, -0.045, 0.1, 'G', 'z']]),              // the drum, its rim
    ...guard({ y: 0.012, z: -0.004 }),
    // the one-piece wooden stock and wrist
    P([[0.075, 0.03], [-0.05, 0.03], [-0.05, 0.074, 0.006], [-0.12, 0.068, 0.02], [-0.395, 0.05, 0.01], [-0.4, 0.042], [-0.4, -0.055, 0.008], [-0.385, -0.062, 0.01],
      [-0.15, -0.035, 0.03], [-0.06, -0.005, 0.02], [0.075, 0.008, 0.008]], 0.04, 'H'),
  ];
  for (let i = 0; i < 6; i++) parts.push(['bs', 0.042, 0.008, 0.014, 0, 0.058, 0.185 + i * 0.028, 'K']);   // the shroud's cooling slots
  return parts;
}
export function greaseGun() {
  return [
    L([[0.001, -0.068], [0.022, -0.066], [0.03, -0.05], [0.03, 0.17], [0.026, 0.18], [0.012, 0.183]], 0.04, 'G'),
    L([[0.012, 0.18], [0.014, 0.182], [0.014, 0.2], [0.01, 0.202]], 0.04, 'K'), tube(0.0075, 0.2, 0.29, 0.04, 'K'),
    ['b', 0.006, 0.026, 0.05, 0.03, 0.045, 0.06, 'K'],                                                // ejection cover
    P([[0.08, 0.016], [0.13, 0.016], [0.126, -0.03, 0.004], [0.084, -0.03, 0.004]], 0.03, 'G'),
    ...mag(0.105, -0.025, 0.15, 0.03, 'K', 0, 0.022),
    ...grip({ y: 0.012, col: 'G', z: -0.04 }), ...guard({ y: 0.012, z: -0.046, col: 'G' }),
    ['c', 0.0042, 0.27, 0, 0.05, -0.2, 'S'], ['c', 0.0042, 0.27, 0, 0.0, -0.2, 'S'],
    P([[-0.34, 0.058], [-0.33, 0.058, 0.004], [-0.33, -0.006, 0.004], [-0.34, -0.008]], 0.014, 'S'),
  ];
}
export function sten() {
  const parts = [
    tube(0.019, -0.11, 0.19, 0.05, 'K'), L([[0.002, -0.118], [0.015, -0.116], [0.019, -0.106]], 0.05, 'K'),
    tube(0.015, 0.19, 0.29, 0.05, 'K'), tube(0.0065, 0.29, 0.31, 0.05, 'K'),
    // the magazine, out to the left
    ['b', 0.05, 0.03, 0.042, 0.035, 0.05, 0.1, 'K'], ['b', 0.16, 0.022, 0.033, 0.13, 0.05, 0.1, 'K'],
    P([[-0.06, 0.034], [0.03, 0.034], [0.03, 0.02, 0.004], [-0.05, 0.016, 0.006]], 0.024, 'K'),       // trigger housing
    ...guard({ y: 0.018, z: -0.04, len: 0.05 }),
    ['b', 0.02, 0.06, 0.03, 0, 0.004, -0.04, 'K', 0.25],                                           // the little grip
    // the skeleton stock: a tube and a T butt
    ['c', 0.0055, 0.22, 0, 0.026, -0.215, 'K'],
    P([[-0.335, 0.06], [-0.322, 0.06, 0.004], [-0.322, -0.02, 0.004], [-0.335, -0.024, 0.004]], 0.018, 'K'),
  ];
  for (let i = 0; i < 8; i++) parts.push(['c', 0.0035, 0.004, 0.0152, 0.05 + (i % 2 ? 0.004 : -0.004), 0.2 + i * 0.011, 'K']);   // (shroud holes)
  return parts;
}

// ---------------------------------------------------------------- optics and rails
// a picatinny rail along the top from z0 to z1, its top at y
export const rail = (z0, z1, y, col = 'K', w = 0.021) => {
  const parts = [['b', w, 0.007, z1 - z0, 0, y - 0.0035, (z0 + z1) / 2, col]];
  for (let z = z0 + 0.006; z < z1 - 0.004; z += 0.01) parts.push(['bs', w + 0.003, 0.0045, 0.005, 0, y - 0.002, z, col]);
  return parts;
};
// a reflex sight on the rail (top of the rail at y); its window is round the optic's centre (0.117, z)
export const reflex = (z = 0.045, y = 0.095, col = 'K') => [
  P([[z - 0.03, y], [z + 0.03, y], [z + 0.03, y + 0.007, 0.002], [z - 0.03, y + 0.007, 0.002]], 0.032, col),   // mount
  // the hood: two cheeks and a roof, rounded over, leaving the window open
  P([[z - 0.026, y + 0.006], [z + 0.026, y + 0.006], [z + 0.026, y + 0.04, 0.01], [z + 0.014, y + 0.042, 0.004], [z - 0.022, y + 0.042, 0.004], [z - 0.026, y + 0.034, 0.008]], 0.005, col, 0.0155),
  P([[z - 0.026, y + 0.006], [z + 0.026, y + 0.006], [z + 0.026, y + 0.04, 0.01], [z + 0.014, y + 0.042, 0.004], [z - 0.022, y + 0.042, 0.004], [z - 0.026, y + 0.034, 0.008]], 0.005, col, -0.0155),
  ['b', 0.036, 0.006, 0.048, 0, y + 0.039, z - 0.002, col],
  ['d', 0.006, 0.01, 0.022, y + 0.026, z - 0.004, col],   // the brightness knob (left)
];

// ---------------------------------------------------------------- the AR-15 family
// o: col, hg (handguard length), barrel, hgW, hgCol, magCol, rail (quad rail handguard), handle
// (carry handle and A-frame front sight), stock ('fixed' or collapsible), stockCol, dot
export function ar(o = {}) {
  const c = o.col || 'K', hg = o.hg ?? 0.2, bl = o.barrel ?? 0.24, e = 0.2 + hg, by = 0.05, mz = e + bl;
  const hw = (o.hgW || 0.048) / 2;
  const parts = [
    // the upper receiver: flat-topped, the brass deflector and the forward assist's hump at the back right
    P([[-0.085, 0.05], [0.2, 0.05], [0.2, 0.084, 0.004], [-0.08, 0.084, 0.003], [-0.085, 0.078, 0.003]], 0.036, c),
    L([[0.004, -0.02], [0.009, -0.018], [0.009, 0.02], [0.006, 0.024]], 0.072, c, -0.021),   // forward assist
    ['bs', 0.002, 0.016, 0.06, -0.0185, 0.064, 0.03, 'K'],                                    // ejection port cover
    ['b', 0.024, 0.008, 0.02, 0, 0.084, -0.09, 'K'],                                          // charging handle
    // the lower: magazine well, the receiver's skirt and the takedown pins
    P([[-0.085, 0.052], [0.165, 0.052], [0.165, 0.032, 0.004], [0.128, 0.004, 0.004], [0.124, -0.016], [0.072, -0.016], [0.066, 0.024], [-0.03, 0.024], [-0.085, 0.034, 0.008]], 0.034, c),
    ['d', 0.0035, 0.036, 0, 0.04, 0.15, 'K'], ['d', 0.0035, 0.036, 0, 0.04, -0.07, 'K'],
    ['bs', 0.004, 0.012, 0.016, -0.0175, 0.035, -0.02, 'K'],                                  // selector (right)
    ...curveMag(0.098, 0.0, o.magH || 0.14, 0.04, 0.2, o.magCol || 'K', 0.024),
    ...grip({ y: 0.024, z: 0.012, col: c === 'A' ? 'K' : c }), ...guard({ y: 0.026, z: 0.004 }),
    // the barrel, and its birdcage flash hider
    tube(0.0085, e - 0.01, mz, by, 'K'),
    L([[0.008, mz - 0.002], [0.011, mz], [0.011, mz + 0.035], [0.009, mz + 0.037]], by, 'K'),
    ...[0, 1, 2, 3].map(i => ['bs', 0.023, 0.003, 0.02, 0, by + (i - 1.5) * 0.0045, mz + 0.02, 'K']),
  ];
  // the handguard: a quad rail, or a round ribbed one
  if (o.rail) parts.push(['b', hw * 2, 0.044, hg, 0, by, 0.2 + hg / 2, o.hgCol || c], ...rail(0.2, e, 0.084 + 0.006, o.hgCol || c),
    ...[0, 1, 2, 3, 4].map(i => ['bs', hw * 2 + 0.002, 0.003, 0.012, 0, by - 0.006 + (i % 2) * 0.012, 0.22 + i * (hg - 0.04) / 4, 'K']));
  else {
    parts.push(L([[0.016, 0.2], [hw, 0.205], [hw, e - 0.012], [hw - 0.004, e - 0.002], [0.012, e]], by, o.hgCol || c, 0, 24),
      L([[0.017, 0.198], [hw + 0.004, 0.2], [hw + 0.004, 0.212], [0.017, 0.214]], by, 'K'));   // delta ring
    // its ribs run lengthwise, round the sides and the belly (the top is left smooth, where the vents are)
    const rl = hg - 0.04;
    for (const deg of [-35, -10, 15, 165, 190, 215, 245, 270, 295]) {
      const a = deg * Math.PI / 180;
      parts.push(['bs', 0.0035, 0.0035, rl, Math.cos(a) * hw, by + Math.sin(a) * hw, 0.2 + hg / 2 + 0.002, c === 'A' ? 'K' : c]);
    }

  }
  if (o.handle) {
    // the carry handle, with its window, and the A-frame front sight on the barrel
    parts.push(P([[-0.06, 0.083], [0.07, 0.083], [0.064, 0.112, 0.006], [-0.04, 0.112, 0.004], [-0.06, 0.104, 0.004]], 0.016, c, 0, 1, [[[-0.03, 0.088], [0.05, 0.088], [0.045, 0.104, 0.004], [-0.024, 0.104, 0.004]]]),
      // the peep at the back of the handle: a ring you look through (WEAPONS.m16.sightY is its middle)
      L([[0.0028, -0.052], [0.0068, -0.051], [0.0068, -0.043], [0.0028, -0.042]], 0.118, c, 0, 18), ['bs', 0.012, 0.008, 0.012, 0, 0.11, -0.047, c],
      // the tall A-frame front sight, its post's tip level with the peep
      P([[e + 0.03, by - 0.016], [e + 0.06, by - 0.016], [e + 0.054, by + 0.016], [e + 0.048, by + 0.054, 0.004], [e + 0.04, by + 0.054, 0.004], [e + 0.036, by + 0.016]], 0.02, c, 0, 1,
        [[[e + 0.04, by + 0.022], [e + 0.048, by + 0.022], [e + 0.046, by + 0.046], [e + 0.042, by + 0.046]]]),
      ['bs', 0.0035, 0.016, 0.004, 0, by + 0.06, e + 0.044, 'K']);
  } else {
    parts.push(...rail(-0.08, 0.2, 0.094, c));
    parts.push(P([[e + 0.02, by - 0.012], [e + 0.045, by - 0.012], [e + 0.045, by + 0.013, 0.004], [e + 0.02, by + 0.013, 0.004]], 0.022, 'K'));   // low gas block
    if (!o.dot) parts.push(...notch(-0.07, 0.094), ...post(e - 0.01, 0.094));
  }
  if (o.dot) parts.push(...reflex(0.045, 0.095));
  // the stock: a buffer tube with a collapsible stock on it, or the long fixed A2 stock
  if (o.stock === 'fixed') parts.push(P([[-0.084, 0.08], [-0.33, 0.072, 0.006], [-0.338, 0.066], [-0.338, -0.04, 0.006], [-0.322, -0.046, 0.008], [-0.15, 0.012, 0.03], [-0.084, 0.03, 0.006]], 0.036, o.stockCol || c),
    P([[-0.338, 0.068], [-0.346, 0.068, 0.002], [-0.346, -0.044, 0.002], [-0.338, -0.044]], 0.038, 'K'));
  else parts.push(tube(0.0145, -0.25, -0.083, 0.066, 'K'),
    P([[-0.17, 0.086], [-0.29, 0.082, 0.01], [-0.302, 0.074], [-0.302, -0.004, 0.006], [-0.29, -0.012, 0.01], [-0.25, -0.004, 0.012], [-0.17, 0.048, 0.014]], 0.034, o.stockCol || c, 0, 1,
      [[[-0.22, 0.04], [-0.27, 0.034], [-0.27, 0.01, 0.006], [-0.248, 0.014, 0.006]]]));
  return parts;
}

// ---------------------------------------------------------------- the Kalashnikov family
// o: rec, wood, gas, grip, mag colours; barrel; short (the 74U's stubby front); brake; rail; dot;
// bipod; stock ('fold' (underfolder skeleton), 'tube', else wooden), stockCol; magH
export function ak(o = {}) {
  const r = o.rec || 'G', w = o.wood || 'W', bl = o.barrel ?? 0.3, sh = !!o.short, by = 0.044, e = 0.32 + bl;
  const hz = sh ? 0.6 : 1, h1 = 0.24 + 0.16 * hz;   // where the handguard ends
  const parts = [
    // the stamped receiver, its top cover domed, the rear sight block and trunnion at its front
    P([[-0.07, 0.014], [0.245, 0.014], [0.245, 0.064, 0.004], [-0.06, 0.066], [-0.07, 0.058, 0.004]], 0.04, r),
    P([[-0.075, 0.064], [0.19, 0.064], [0.19, 0.072, 0.003], [-0.03, 0.08, 0.008], [-0.075, 0.076, 0.004]], 0.036, r),
    P([[0.19, 0.06], [0.25, 0.06], [0.25, 0.082, 0.004], [0.2, 0.082, 0.004], [0.19, 0.074]], 0.03, r),      // rear sight block
    ['bs', 0.012, 0.006, 0.05, 0, 0.084, 0.215, r], ...notch(0.205, 0.085, r),
    // the big selector lever on the right, and the charging handle
    P([[-0.04, 0.056], [0.13, 0.05], [0.13, 0.044, 0.002], [-0.03, 0.046]], 0.003, r, -0.0215),
    ['b', 0.006, 0.012, 0.03, -0.028, 0.058, 0.18, r], ['s', 0.007, -0.034, 0.058, 0.168, r],
    ['bs', 0.002, 0.024, 0.07, -0.0205, 0.046, 0.1, 'K'],                                      // ejection port
    // the magazine, sweeping forward, and its well
    ...(o.box ? mag(0.15, 0.016, 0.13, 0.085, o.mag || 'K', 0.012, 0.034) : curveMag(0.15, 0.016, o.magH || 0.18, 0.05, o.magH > 0.2 ? 0.6 : 0.5, o.mag || 'R')),
    // furniture: lower handguard, the gas tube and its upper handguard over the barrel
    P([[0.245, 0.018], [h1, 0.02], [h1, 0.058, 0.008], [h1 - 0.012, 0.062], [0.252, 0.062], [0.245, 0.058]], 0.05, w),
    L([[0.0125, 0.245], [0.016, 0.25], [0.016, h1 - 0.01], [0.012, h1 - 0.002]], 0.075, o.gas || w, 0, 20),
    tube(0.0075, h1 - 0.005, h1 + 0.06, 0.075, 'G'),
    P([[h1 - 0.006, by - 0.012], [h1 + 0.035, by - 0.012], [h1 + 0.035, 0.084, 0.004], [h1 + 0.02, 0.086, 0.003], [h1 - 0.006, 0.072]], 0.024, r),   // gas block
    L([[0.0115, 0.24], [0.026, 0.242], [0.026, 0.256], [0.012, 0.258]], 0.05, r),               // handguard retainer
    tube(o.bore || 0.0085, h1, e, by, 'K'),
    // the front sight block, its post in a hooded ring
    P([[e - 0.05, by - 0.012], [e - 0.016, by - 0.012], [e - 0.016, by + 0.03, 0.004], [e - 0.034, by + 0.03], [e - 0.05, by + 0.008]], 0.022, r),
    ...post(e - 0.026, by + 0.028, 'K', true),
    ...grip({ y: 0.018, z: 0.014, col: o.grip || 'D' }), ...guard({ y: 0.016, z: 0.008, col: r }),
  ];
  // the muzzle: the 74's brake, the 74U's flash cone, or a plain thread nut
  if (sh) parts.push(L([[0.009, e], [0.017, e + 0.004], [0.017, e + 0.02], [0.02, e + 0.024], [0.022, e + 0.07], [0.019, e + 0.072]], by, 'K'));
  else if (o.brake) parts.push(L([[0.009, e], [0.0135, e + 0.003], [0.0135, e + 0.05], [0.011, e + 0.054]], by, 'K'),
    ['bs', 0.03, 0.006, 0.012, 0, by, e + 0.03, 'K'], ['bs', 0.006, 0.006, 0.012, 0, by + 0.012, e + 0.016, 'K']);
  else parts.push(L([[0.009, e], [0.011, e + 0.002], [0.011, e + 0.02], [0.009, e + 0.022]], by, 'K'));
  if (o.rail) parts.push(...rail(-0.06, 0.24, 0.094, 'K'), ['bs', 0.026, 0.014, 0.3, 0, 0.082, 0.09, 'K']);
  if (o.dot) parts.push(...reflex(0.045, 0.095));
  if (o.bipod) for (const x of [0.018, -0.018]) parts.push(['c', 0.004, 0.17, x, 0.03, e - 0.13, 'K', 0.0035, 'bipod'], ['s', 0.006, x, 0.036, e - 0.045, 'K']);
  // the bipod legs fold back under the barrel
  if (o.stock === 'fold') parts.push(
    P([[-0.07, 0.07], [-0.31, 0.05, 0.004], [-0.322, 0.04, 0.006], [-0.322, -0.02, 0.006], [-0.31, -0.026, 0.004], [-0.07, 0.016]], 0.03, 'K', 0, 1,
      [[[-0.1, 0.058], [-0.3, 0.042, 0.004], [-0.304, -0.012, 0.006], [-0.1, 0.028, 0.004]]]));
  else if (o.stock === 'tube') parts.push(tube(0.013, -0.25, -0.07, 0.046, 'K'),
    P([[-0.15, 0.058], [-0.29, 0.054, 0.01], [-0.302, 0.048], [-0.302, -0.03, 0.006], [-0.29, -0.036, 0.01], [-0.15, 0.024, 0.014]], 0.034, 'K'));
  else parts.push(P([[-0.07, 0.072], [-0.36, 0.044, 0.008], [-0.366, 0.036], [-0.366, -0.05, 0.006], [-0.352, -0.056, 0.01], [-0.16, -0.006, 0.03], [-0.07, 0.018, 0.006]], 0.038, o.stockCol || w),
    P([[-0.366, 0.04], [-0.374, 0.04, 0.002], [-0.374, -0.054, 0.002], [-0.366, -0.054]], 0.04, r));
  return parts;
}

// ---------------------------------------------------------------- bullpups and the odd ones out
// a scope tube along the bore: eyepiece at z0, objective at z1, centred at height y
export const scope = (z0, z1, y, r = 0.018, col = 'K') => [
  // (the eyepiece end is open, a rim round the lens, which sits just inside it: a cap here would
  // cover the glass)
  // the eyepiece bell: wider than the tube, the glass set back inside its mouth (see OPTICS: z0 + 0.008)
  L([[r + 0.0015, z0 + 0.02], [r + 0.0015, z0 + 0.002], [r + 0.009, z0 + 0.002], [r + 0.009, z0 + 0.034], [r + 0.003, z0 + 0.05], [r, z0 + 0.058], [r, z1 - 0.04], [r + 0.005, z1 - 0.02], [r + 0.005, z1], [r * 0.7, z1 + 0.002]], y, col, 0, 28),
  // a gunmetal lip round the mouth and a rubber ring on the bell, so the end reads as one piece
  L([[r + 0.0015, z0 + 0.003], [r + 0.0015, z0 - 0.001], [r + 0.0095, z0 - 0.001], [r + 0.0095, z0 + 0.003]], y, 'G', 0, 28),
  L([[r + 0.0092, z0 + 0.012], [r + 0.0102, z0 + 0.014], [r + 0.0102, z0 + 0.024], [r + 0.0092, z0 + 0.026]], y, 'G', 0, 28),
  L([[0.009, (z0 + z1) / 2 - 0.012], [0.009, (z0 + z1) / 2 + 0.012]], y + r, col),   // (turret)
  ['d', 0.008, 0.012, 0, y + r + 0.004, (z0 + z1) / 2, col, 'y'],
];
export function aug() {
  return [
    // the one-piece stock: the action, the magazine behind the grip, the butt, all one rounded shell
    P([[-0.33, 0.07], [-0.33, -0.03, 0.02], [-0.3, -0.04, 0.012], [-0.13, -0.035, 0.01], [-0.12, 0.0], [-0.06, 0.004], [0.02, 0.014], [0.2, 0.02, 0.01], [0.22, 0.045, 0.01], [0.2, 0.074, 0.01], [-0.05, 0.086, 0.02], [-0.3, 0.084, 0.02]], 0.058, 'O'),
    P([[-0.334, 0.074], [-0.338, 0.07, 0.002], [-0.338, -0.032, 0.002], [-0.334, -0.036]], 0.06, 'K'),
    // the big guard: the whole hand inside it
    P([[-0.035, 0.008], [0.1, 0.02], [0.105, -0.04, 0.02], [0.07, -0.085, 0.02], [-0.03, -0.09, 0.01], [-0.05, -0.06, 0.01]], 0.03, 'O', 0, 1,
      [[[-0.02, -0.002], [0.084, 0.008], [0.088, -0.038, 0.012], [0.062, -0.074, 0.012], [-0.018, -0.078, 0.006], [-0.034, -0.056, 0.006]]]),
    ...grip({ y: 0.006, z: 0.02, col: 'O', h: 0.085 }),
    P([[0.04, -0.012], [0.046, -0.012], [0.044, -0.026, 0.003], [0.038, -0.034]], 0.006, 'K'),
    ...curveMag(-0.17, -0.03, 0.11, 0.045, 0.22, 'K', 0.026),
    // the carry handle with the scope cast into it
    P([[-0.02, 0.084], [0.16, 0.084], [0.15, 0.112, 0.006], [0.12, 0.112], [0.1, 0.095, 0.004], [0.02, 0.095, 0.004], [0.0, 0.112], [-0.01, 0.112, 0.006]], 0.016, 'O'),
    ...scope(0.0, 0.16, 0.13, 0.016, 'K'),
    // barrel, the folding foregrip, the flash hider
    tube(0.012, 0.2, 0.27, 0.05, 'K'), tube(0.009, 0.27, 0.44, 0.05, 'K'), L([[0.009, 0.44], [0.012, 0.442], [0.012, 0.47], [0.01, 0.472]], 0.05, 'K'),
    P([[0.165, 0.022], [0.195, 0.022], [0.19, -0.06, 0.008], [0.172, -0.064, 0.006], [0.168, -0.03]], 0.026, 'O'),
    ['b', 0.008, 0.012, 0.03, 0.03, 0.06, 0.2, 'K'],   // cocking handle (left)
  ];
}
export function l85() {
  return [
    // the steel receiver, square and long, the butt behind the grip
    P([[-0.34, 0.08], [-0.34, -0.03, 0.01], [-0.32, -0.036, 0.01], [-0.2, -0.03, 0.01], [-0.2, 0.016], [0.27, 0.016], [0.27, 0.084, 0.004], [-0.32, 0.086, 0.01]], 0.044, 'K'),
    P([[-0.344, 0.082], [-0.35, 0.082, 0.002], [-0.35, -0.034, 0.002], [-0.344, -0.034]], 0.046, 'G'),   // butt plate
    ['bs', 0.002, 0.022, 0.08, -0.0225, 0.055, -0.08, 'G'], ['b', 0.008, 0.012, 0.02, -0.028, 0.06, 0.02, 'K'],   // port, cocking handle (right)
    ...mag(-0.14, 0.016, 0.12, 0.04, 'K', 0.012, 0.024),
    ...grip({ y: 0.016, z: 0.016 }), ...guard({ y: 0.016, z: 0.012, len: 0.07 }),
    ['bs', 0.012, 0.02, 0.16, 0, 0.006, 0.08, 'K'],   // the long trigger bar's housing
    // the plastic handguard, barrel and flash hider
    P([[0.25, 0.018], [0.38, 0.022], [0.385, 0.08, 0.01], [0.27, 0.084]], 0.052, 'K'),
    ...[0, 1, 2, 3].map(i => ['bs', 0.054, 0.012, 0.004, 0, 0.05, 0.29 + i * 0.024, 'G']),
    tube(0.0085, 0.38, 0.47, 0.05, 'K'), L([[0.009, 0.47], [0.0115, 0.472], [0.0115, 0.505], [0.009, 0.507]], 0.05, 'K'),
    // the SUSAT on its mount
    P([[-0.03, 0.084], [0.14, 0.084], [0.13, 0.1, 0.004], [-0.02, 0.1, 0.004]], 0.02, 'K'),
    ...scope(-0.01, 0.13, 0.12, 0.019, 'K'),
  ];
}
export function stg44() {
  return [
    P([[-0.09, 0.016], [0.22, 0.016], [0.22, 0.076, 0.006], [-0.075, 0.08, 0.008], [-0.09, 0.07]], 0.04, 'G'),
    tube(0.015, 0.21, 0.37, 0.064, 'G'), tube(0.008, 0.2, 0.57, 0.046, 'K'),                 // gas cylinder, barrel
    P([[0.21, 0.02], [0.37, 0.024], [0.37, 0.05, 0.006], [0.21, 0.054]], 0.03, 'G'),          // the stamped front end
    L([[0.01, 0.37], [0.019, 0.372], [0.019, 0.39], [0.009, 0.394]], 0.058, 'G'),
    P([[0.53, 0.04], [0.56, 0.04], [0.56, 0.074, 0.003], [0.545, 0.074]], 0.016, 'K'), ...post(0.55, 0.07, 'K', true),
    P([[0.15, 0.076], [0.24, 0.076], [0.24, 0.088, 0.004], [0.16, 0.084]], 0.02, 'G'), ...notch(0.2, 0.084),
    ['b', 0.008, 0.012, 0.02, 0.026, 0.06, 0.14, 'K'],                                       // cocking handle (left)
    ...curveMag(0.12, 0.02, 0.2, 0.034, 0.32, 'G', 0.024),
    ...grip({ y: 0.018, z: 0.012, col: 'B' }), ...guard({ y: 0.018, z: 0.006, col: 'G' }),
    P([[-0.09, 0.072], [-0.36, 0.05, 0.008], [-0.366, 0.044], [-0.366, -0.05, 0.008], [-0.35, -0.056, 0.01], [-0.17, -0.004, 0.03], [-0.09, 0.022, 0.006]], 0.036, 'W'),
    P([[-0.366, 0.046], [-0.373, 0.046, 0.002], [-0.373, -0.054, 0.002], [-0.366, -0.054]], 0.038, 'G'),
  ];
}

// ---------------------------------------------------------------- long rifles
// one-piece wooden stock from butt to fore-end, a round receiver, the barrel running out of it.
// o: wood, rec, barrel, fore, mag (how far it hangs), magCol, scope, bayonet, brake, bolt, thumb
// (the SVD's skeleton stock), bands
export function rifle(o = {}) {
  const w = o.wood || 'W', rc = o.rec || 'G', bl = o.barrel ?? 0.3, fe = o.fore ?? 0.42, by = 0.058, mz = fe - 0.04 + bl;
  const parts = [
    // the stock: butt, wrist under the hand, the long fore-end
    P([[fe, 0.062, 0.006], [0.0, 0.062], [-0.05, 0.05, 0.02], [-0.38, 0.06, 0.01], [-0.43, 0.058, 0.004], [-0.43, -0.082, 0.006], [-0.41, -0.088, 0.01],
      [-0.07, -0.022, 0.03], [-0.012, 0.004, 0.012], [0.15, 0.004, 0.01], [fe - 0.012, 0.022, 0.006], [fe, 0.034, 0.006]], 0.042, w, 0, 1,
      o.thumb ? [[[-0.1, 0.024], [-0.3, 0.032, 0.012], [-0.32, -0.04, 0.012], [-0.12, -0.012, 0.012]]] : null),
    P([[-0.432, 0.06], [-0.44, 0.06, 0.002], [-0.44, -0.086, 0.002], [-0.432, -0.086]], 0.044, rc),   // butt plate
    // the upper handguard over the barrel
    P([[0.2, by], [fe * 0.92, by], [fe * 0.92 - 0.006, by + 0.019, 0.006], [0.21, by + 0.021, 0.006]], 0.03, w),
    // the round receiver and bolt sleeve, the barrel
    L([[0.006, -0.07], [0.012, -0.068], [0.0155, -0.05], [0.0155, 0.17], [0.012, 0.18]], by, rc, 0, 20),
    tube(0.011, 0.17, mz, by, 'K', 0.008),
    ...grip0(o),
    ...guard({ y: 0.012, z: -0.008, col: rc, len: 0.05 }),
    // sights: a leaf ahead of the receiver, a post at the muzzle
    P([[0.19, by + 0.006], [0.23, by + 0.006], [0.228, by + 0.022, 0.003], [0.196, by + 0.016]], 0.02, rc), ...notch(0.215, by + 0.018, rc),
    P([[mz - 0.03, by + 0.004], [mz - 0.004, by + 0.004], [mz - 0.006, by + 0.02, 0.002], [mz - 0.022, by + 0.012]], 0.012, rc), ...post(mz - 0.012, by + 0.018, 'K', o.wings),
  ];
  // barrel bands
  for (const z of o.bands || [fe * 0.6, fe - 0.012]) parts.push(L([[0.012, z - 0.008], [0.024, z - 0.006], [0.024, z + 0.006], [0.012, z + 0.008]], 0.05, rc));
  if (o.mag) parts.push(...mag(0.09, 0.012, o.mag, 0.06, o.magCol || 'K', 0.008, 0.028));
  if (o.bolt) parts.push(['b', 0.04, 0.007, 0.008, -0.03, by, -0.01, 'S'], ['s', 0.0095, -0.052, by - 0.008, -0.012, 'S']);   // the bolt handle (right)
  else parts.push(['b', 0.008, 0.012, 0.022, -0.02, by + 0.004, 0.1, rc]);                                                  // operating handle (right)
  if (o.scope) parts.push(...scope(-0.04, 0.16, 0.125, 0.02, 'K'), ['b', 0.014, 0.05, 0.028, 0, 0.096, 0.0, 'K'], ['b', 0.014, 0.05, 0.028, 0, 0.096, 0.12, 'K']);
  if (o.bayonet) parts.push(P([[fe - 0.02, by - 0.02], [fe + 0.2, by - 0.018], [fe + 0.18, by - 0.026, 0.004], [fe - 0.02, by - 0.03]], 0.006, 'S'));
  if (o.brake) parts.push(L([[0.008, mz], [0.0135, mz + 0.003], [0.0135, mz + 0.05], [0.011, mz + 0.054]], by, 'K'), ['bs', 0.03, 0.005, 0.01, 0, by, mz + 0.03, 'K']);
  return parts;
}
// (the wrist of a stock needs no separate grip: the stock profile covers it)
const grip0 = () => [];
export function obrez() {
  return [
    // the sawn-off: the action and a stub of fore-end, the stock cut back to a rough pistol grip
    P([[0.16, 0.062, 0.006], [0.0, 0.062], [-0.03, 0.05, 0.01], [-0.075, -0.05, 0.012], [-0.06, -0.075, 0.008], [-0.03, -0.07, 0.006], [-0.012, 0.004, 0.012], [0.16, 0.012, 0.01]], 0.042, 'W'),
    L([[0.006, -0.07], [0.012, -0.068], [0.0155, -0.05], [0.0155, 0.17], [0.012, 0.18]], 0.058, 'G', 0, 20),
    tube(0.012, 0.17, 0.33, 0.058, 'K', 0.011), ['c', 0.006, 0.004, 0, 0.058, 0.331, 'B'],
    ...guard({ y: 0.012, z: -0.008, col: 'G', len: 0.05 }),
    ...mag(0.09, 0.012, 0.02, 0.06, 'G', 0, 0.028),
    ['b', 0.04, 0.007, 0.008, -0.03, 0.058, -0.01, 'S'], ['s', 0.0095, -0.052, 0.05, -0.012, 'S'],
  ];
}

// ---------------------------------------------------------------- shotguns
// a pump gun: receiver, barrel over the magazine tube, the ribbed slide on it, a wooden stock.
// o: len (to the muzzle), rec, wood, heat (the trench gun's ventilated shield), lug
export function pump(o = {}) {
  const mz = o.len ?? 0.72, rc = o.rec || 'K', w = o.wood || 'W', by = 0.064, ty = 0.037;
  const parts = [
    P([[-0.075, 0.02], [0.175, 0.02], [0.175, 0.074, 0.004], [0.16, 0.084, 0.006], [-0.06, 0.086, 0.01], [-0.075, 0.07, 0.004]], 0.044, rc),
    ['bs', 0.002, 0.024, 0.07, -0.0225, 0.058, 0.07, 'K'],                                       // ejection port (right)
    tube(0.0118, 0.17, mz, by, 'K'), ['b', 0.004, 0.012, 0.01, 0, by + 0.012, mz - 0.012, 'K'], ['s', 0.0032, 0, by + 0.019, mz - 0.012, 'P'],   // barrel, bead on its ramp
    tube(0.0115, 0.17, mz - 0.11, ty, rc), L([[0.008, mz - 0.11], [0.012, mz - 0.108], [0.012, mz - 0.095], [0.006, mz - 0.093]], ty, rc),   // mag tube, cap
    // the slide, its grip grooves
    L([[0, 0.235], [0.016, 0.235], [0.024, 0.24], [0.026, 0.26], [0.026, 0.4], [0.024, 0.42], [0.016, 0.425], [0, 0.425]], ty, w, 0, 22),   // (closed at both ends: no hollow shell to see into)
    ...[0, 1, 2, 3, 4, 5, 6].map(i => L([[0.0255, 0.27 + i * 0.018], [0.027, 0.272 + i * 0.018], [0.027, 0.278 + i * 0.018], [0.0255, 0.28 + i * 0.018]], ty, 'D')),
    ['bs', 0.006, 0.006, 0.07, 0.01, 0.05, 0.2, rc], ['bs', 0.006, 0.006, 0.07, -0.01, 0.05, 0.2, rc],   // action bars
    ...guard({ y: 0.02, z: -0.004, col: rc }),
    // the stock: straight wrist, the butt dropping a little, a black recoil pad
    P([[-0.074, 0.058], [-0.12, 0.054, 0.012], [-0.4, 0.044, 0.01], [-0.4, -0.066, 0.006], [-0.385, -0.072, 0.01], [-0.08, -0.016, 0.03], [-0.015, 0.012, 0.012], [-0.074, 0.03]], 0.042, w),
    P([[-0.4, 0.05], [-0.418, 0.05, 0.004], [-0.418, -0.07, 0.004], [-0.4, -0.07]], 0.044, 'K'),
  ];
  if (o.heat) {   // a ventilated heat shield over the barrel, and the bayonet lug
    parts.push(L([[0.016, 0.44], [0.0165, 0.442], [0.0165, mz - 0.06], [0.016, mz - 0.058]], by + 0.005, rc, 0, 18));
    for (let i = 0; i < 9; i++) parts.push(['d', 0.0045, 0.035, 0, by + 0.008, 0.455 + i * (mz - 0.53) / 8, 'K']);
    parts.push(['bs', 0.012, 0.018, 0.04, 0, ty - 0.004, mz - 0.07, rc]);
  }
  return parts;
}

// ---------------------------------------------------------------- machine guns
// bipod legs folded back under the barrel from a clamp at z
export const bipod = (z, y, col = 'K') => [L([[0.012, z - 0.012], [0.017, z - 0.01], [0.017, z + 0.01], [0.012, z + 0.012]], y, col),
  ['c', 0.0042, 0.2, 0.017, y - 0.016, z - 0.1, col, 0.0035, 'bipod'], ['c', 0.0042, 0.2, -0.017, y - 0.016, z - 0.1, col, 0.0035, 'bipod']];
export function bar() {
  return [
    P([[-0.08, 0.016], [0.25, 0.016], [0.25, 0.082, 0.004], [-0.07, 0.084, 0.008], [-0.08, 0.074]], 0.046, 'G'),
    ['b', 0.01, 0.012, 0.024, 0.03, 0.05, 0.12, 'K'],                                            // cocking handle (left)
    P([[0.25, 0.02], [0.42, 0.024], [0.425, 0.055, 0.008], [0.25, 0.06]], 0.044, 'W'),            // fore-end
    tube(0.009, 0.42, 0.52, 0.04, 'G'), tube(0.0105, 0.25, 0.64, 0.058, 'K'),
    L([[0.011, 0.62], [0.016, 0.624], [0.016, 0.67], [0.012, 0.672]], 0.058, 'K'),                 // flash hider
    ...post(0.615, 0.07, 'K', true), ['b', 0.014, 0.02, 0.03, 0, 0.09, -0.04, 'G'],
    ...mag(0.15, 0.016, 0.1, 0.075, 'K', 0, 0.03), ...bipod(0.58, 0.058),
    ...guard({ y: 0.016, z: 0.0, col: 'G' }),
    P([[-0.08, 0.078], [-0.13, 0.068, 0.02], [-0.42, 0.058, 0.01], [-0.42, -0.07, 0.006], [-0.4, -0.076, 0.01], [-0.09, -0.02, 0.03], [-0.015, 0.008, 0.012], [-0.08, 0.026]], 0.042, 'W'),
    P([[-0.42, 0.06], [-0.428, 0.06, 0.002], [-0.428, -0.074, 0.002], [-0.42, -0.074]], 0.044, 'G'),
  ];
}
export function lewis() {
  const by = 0.05;
  const parts = [
    P([[-0.08, 0.02], [0.14, 0.02], [0.14, 0.08, 0.006], [-0.07, 0.084, 0.008], [-0.08, 0.072]], 0.05, 'G'),
    // the fat cooling shroud: a smooth tube from the receiver, a clamp ring at each end, and the long
    // cone at the front drawing it down round the muzzle (the barrel just pokes out of its mouth)
    L([[0.02, 0.12], [0.036, 0.122], [0.042, 0.135], [0.042, 0.5], [0.04, 0.52], [0.024, 0.66], [0.018, 0.67], [0.012, 0.672]], by, 'K', 0, 28),
    L([[0.042, 0.135], [0.046, 0.138], [0.046, 0.16], [0.042, 0.163]], by, 'G', 0, 28),
    L([[0.042, 0.47], [0.0455, 0.472], [0.0455, 0.49], [0.042, 0.492]], by, 'G', 0, 28),
    tube(0.0085, 0.66, 0.72, by, 'K'),
    // the sights stand tall, to see over the pan (see WEAPONS.lewis.sightY): a blade on the cone's mouth, a leaf at the back
    ['b', 0.004, 0.066, 0.008, 0, 0.107, 0.664, 'K'], ['b', 0.014, 0.012, 0.01, 0, 0.08, 0.664, 'K'],
    // the pan: a wide flat drum, stepped, its centre boss and the latch on top
    ['d', 0.124, 0.026, 0, 0.104, 0.03, 'K', 'y'], ['d', 0.128, 0.006, 0, 0.092, 0.03, 'G', 'y'],
    ['d', 0.1, 0.006, 0, 0.119, 0.03, 'G', 'y'], ['d', 0.028, 0.016, 0, 0.122, 0.03, 'G', 'y'], ['d', 0.011, 0.01, 0, 0.132, 0.03, 'S', 'y'],
    ['b', 0.05, 0.005, 0.012, 0, 0.124, 0.03, 'K'],
    // the rear sight leaf on the receiver, the cocking handle (left), a folded bipod under the shroud
    ['b', 0.016, 0.058, 0.006, 0, 0.112, -0.066, 'G'], ['b', 0.024, 0.006, 0.03, 0, 0.087, -0.06, 'G'],
    ['b', 0.024, 0.012, 0.016, 0.035, 0.05, 0.08, 'K'],
    L([[0.042, 0.4], [0.047, 0.402], [0.047, 0.418], [0.042, 0.42]], by, 'K', 0, 24),
    ['c', 0.0045, 0.22, 0.024, by - 0.044, 0.3, 'K', 0.004, 'bipod'], ['c', 0.0045, 0.22, -0.024, by - 0.044, 0.3, 'K', 0.004, 'bipod'],
    ...grip({ y: 0.022, z: 0.016, col: 'W' }), ...guard({ y: 0.022, z: 0.01, col: 'G' }),
    P([[-0.08, 0.078], [-0.36, 0.05, 0.01], [-0.36, -0.04, 0.006], [-0.34, -0.046, 0.01], [-0.14, 0.0, 0.03], [-0.08, 0.026]], 0.036, 'W'),
  ];
  return parts;
}
// a belt-fed gun: o: col, jacket (MG 42's holed barrel jacket), len, box colour, stock colour
export function beltGun(o = {}) {
  const c = o.col || 'G', mz = o.len ?? 0.76, by = 0.05;
  const parts = [
    P([[-0.09, 0.012], [0.26, 0.012], [0.26, 0.084, 0.006], [0.0, 0.092, 0.01], [-0.08, 0.09, 0.008], [-0.09, 0.08]], 0.056, c),
    P([[-0.02, 0.09], [0.15, 0.09], [0.15, 0.1, 0.004], [-0.01, 0.104, 0.006]], 0.052, c),      // feed cover
    ['b', 0.012, 0.014, 0.03, -0.034, 0.05, 0.16, 'K'],                                         // charging handle (right)
    // the rear sight: a leaf standing up at the back of the receiver (the front post's tip is level with its notch)
    ['b', 0.03, 0.018, 0.03, 0, 0.099, -0.06, 'K'], ...notch(-0.06, 0.108),
    // the ammunition box on the left, the belt running up into the feed
    P([[0.04, -0.01], [0.16, -0.01], [0.16, -0.1, 0.006], [0.04, -0.1, 0.006]], 0.06, o.box || 'O', 0.065),
    ['b', 0.03, 0.05, 0.05, 0.04, 0.03, 0.08, 'Y'],
    ...grip({ y: 0.014, z: 0.016, col: 'K' }), ...guard({ y: 0.014, z: 0.01, col: c }),
    ...bipod(mz - 0.14, by),
    P([[-0.09, 0.084], [-0.38, 0.066, 0.01], [-0.38, -0.04, 0.008], [-0.36, -0.046, 0.01], [-0.16, 0.0, 0.03], [-0.09, 0.02]], 0.04, o.stock || c),
  ];
  if (o.jacket) {
    parts.push(L([[0.02, 0.26], [0.024, 0.262], [0.024, mz - 0.07], [0.02, mz - 0.06]], by, c, 0, 18), tube(0.009, mz - 0.07, mz, by, 'K'),
      L([[0.012, mz - 0.03], [0.018, mz - 0.028], [0.018, mz + 0.01], [0.012, mz + 0.012]], by, 'K'));
    for (let i = 0; i < 8; i++) { parts.push(['d', 0.008, 0.05, 0, by, 0.3 + i * 0.042, 'K'], ['d', 0.008, 0.05, 0, by, 0.321 + i * 0.042, 'K', 'y']); }
    parts.push(['b', 0.006, 0.04, 0.014, 0, 0.09, mz - 0.05, 'K'], ...post(mz - 0.05, 0.106));   // (the front sight, up on its stalk)
  } else {
    parts.push(P([[0.26, 0.02], [0.44, 0.024], [0.44, 0.06, 0.01], [0.26, 0.07]], 0.05, 'K'),      // the M60's fore-end
      tube(0.013, 0.26, mz, by, 'K', 0.011), L([[0.012, mz], [0.015, mz + 0.002], [0.015, mz + 0.04], [0.012, mz + 0.042]], by, 'K'),
      ['b', 0.008, 0.05, 0.026, 0, by + 0.034, mz - 0.03, 'K'], ...post(mz - 0.03, 0.106),
      L([[0.014, 0.44], [0.02, 0.45], [0.02, 0.5], [0.014, 0.51]], by - 0.026, 'K'));                    // gas cylinder
  }
  return parts;
}
// a light machine gun on the pattern of the M249: a short square receiver with a rail along its feed
// cover, a carry handle over the barrel, a heat shield, a plastic box of belted rounds hung on the left,
// the bipod folded under the gas tube, a solid ribbed polymer stock
export function m249() {
  const by = 0.056, mz = 0.6;
  return [
    P([[-0.085, 0.016], [0.2, 0.016], [0.2, 0.082, 0.004], [0.185, 0.09, 0.006], [-0.075, 0.09, 0.008], [-0.085, 0.078, 0.004]], 0.056, 'K'),   // receiver
    P([[-0.06, 0.09], [0.14, 0.09], [0.14, 0.1, 0.004], [-0.05, 0.104, 0.008]], 0.052, 'K'),                                                      // feed cover
    ...rail(-0.055, 0.135, 0.111, 'K'),
    ['b', 0.012, 0.016, 0.03, -0.034, 0.052, 0.14, 'K'],                                                                                            // charging handle (right)
    ['bs', 0.002, 0.022, 0.06, -0.0285, 0.056, 0.06, 'K'],                                                                                          // ejection port (right)
    // the barrel, its flash hider, the gas tube under it and the plastic handguard round that
    tube(0.0105, 0.2, mz, by, 'K'), L([[0.011, mz], [0.0145, mz + 0.003], [0.0145, mz + 0.045], [0.011, mz + 0.048]], by, 'K'),
    tube(0.009, 0.2, 0.5, by - 0.03, 'K'), L([[0.011, 0.47], [0.016, 0.475], [0.016, 0.505], [0.011, 0.51]], by - 0.03, 'K'),
    P([[0.2, 0.004], [0.36, 0.006], [0.365, 0.05, 0.008], [0.2, 0.052]], 0.05, 'G'),
    ...[0, 1, 2, 3].map(i => ['bs', 0.052, 0.003, 0.006, 0, 0.012 + i * 0.01, 0.37, 'G']),
    // the heat shield: a strip over the top of the barrel, slotted
    P([[0.24, by + 0.01], [0.43, by + 0.01], [0.43, by + 0.017, 0.003], [0.24, by + 0.019, 0.003]], 0.026, 'K'),
    // the carry handle on the barrel, the front sight post on its block, the rear sight on the cover
    P([[0.22, by + 0.012], [0.25, by + 0.06, 0.01], [0.36, by + 0.06, 0.01], [0.38, by + 0.012], [0.35, by + 0.012], [0.34, by + 0.045, 0.006], [0.26, by + 0.045, 0.006], [0.25, by + 0.012]], 0.014, 'K'),
    ['b', 0.012, 0.03, 0.02, 0, by + 0.024, mz - 0.03, 'K'], ...post(mz - 0.03, by + 0.038),
    ['b', 0.024, 0.014, 0.018, 0, 0.118, -0.04, 'K'], ...notch(-0.04, 0.124),
    // the box of belted rounds, hung on the left, and the belt running up into the feed
    ...tagMag([P([[0.02, 0.0], [0.15, 0.0], [0.15, -0.1, 0.008], [0.02, -0.1, 0.008]], 0.06, 'Q', 0.058),
      ['b', 0.06, 0.008, 0.13, 0.058, 0.002, 0.085, 'K'], ['b', 0.02, 0.04, 0.04, 0.04, 0.04, 0.085, 'Y']]),
    ...grip({ y: 0.018, z: 0.016, col: 'K' }), ...guard({ y: 0.018, z: 0.01, col: 'K' }),
    ...bipod(0.47, by - 0.03),
    // the stock: solid, ribbed, a rubber butt pad
    P([[-0.085, 0.084], [-0.13, 0.078, 0.01], [-0.38, 0.064, 0.008], [-0.38, -0.05, 0.006], [-0.36, -0.056, 0.01], [-0.16, -0.006, 0.03], [-0.085, 0.024, 0.008]], 0.044, 'K'),
    ...[0, 1, 2].map(i => ['bs', 0.046, 0.004, 0.05, 0, 0.0 + i * 0.022, -0.27, 'G']),
    P([[-0.38, 0.066], [-0.396, 0.066, 0.004], [-0.396, -0.054, 0.004], [-0.38, -0.054]], 0.046, 'G'),
  ];
}
export function minigun() {
  const spin = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; spin.push(L([[0.006, 0.0], [0.011, 0.002], [0.011, 0.6], [0.008, 0.602]], Math.sin(a) * 0.028, 'K', Math.cos(a) * 0.028, 12)); }
  spin.push(L([[0.02, 0.14], [0.047, 0.145], [0.047, 0.165], [0.02, 0.17]], 0, 'M', 0, 24), L([[0.02, 0.44], [0.047, 0.445], [0.047, 0.465], [0.02, 0.47]], 0, 'M', 0, 24),
    L([[0.015, 0.0], [0.05, 0.004], [0.05, 0.06], [0.03, 0.07]], 0, 'G', 0, 24));
  return [
    // the motor housing, the carry handle over it, the ammo can and the chute
    P([[-0.13, -0.02], [0.15, -0.02], [0.15, 0.1, 0.01], [-0.12, 0.1, 0.02], [-0.13, 0.08, 0.01]], 0.1, 'G'),
    P([[-0.08, 0.1], [0.12, 0.1], [0.1, 0.16, 0.02], [0.05, 0.16], [0.05, 0.13, 0.006], [-0.03, 0.13, 0.006], [-0.03, 0.16], [-0.06, 0.16, 0.02]], 0.02, 'K'),
    P([[-0.08, -0.02], [0.08, -0.02], [0.08, -0.12, 0.01], [-0.08, -0.12, 0.01]], 0.1, 'O', 0.09),
    ['c', 0.01, 0.12, 0.06, -0.01, 0.12, 'Y'],
    ...grip({ y: -0.018, z: 0.03, col: 'K', h: 0.085 }), ...guard({ y: -0.018, z: 0.02, col: 'G' }),
    ['spin', spin, 0, 0.04, 0.15],
  ];
}

// ---------------------------------------------------------------- the strange ones
export function railgun() {
  const parts = [
    P([[-0.1, 0.0], [0.38, 0.0], [0.38, 0.09, 0.01], [0.0, 0.1, 0.02], [-0.08, 0.095, 0.01], [-0.1, 0.08]], 0.056, 'G'),
    // the two rails, the glowing bar between them, the coils
    P([[0.3, 0.056], [0.93, 0.056], [0.93, 0.074, 0.004], [0.3, 0.078]], 0.022, 'K'), P([[0.3, 0.014], [0.93, 0.016], [0.93, 0.034, 0.004], [0.3, 0.034]], 0.022, 'K'),
    ['b', 0.012, 0.012, 0.5, 0, 0.045, 0.62, 'C', 0, true],
    ...grip({ y: 0.002, z: 0.016 }), ...guard({ y: 0.002, z: 0.01, col: 'G' }),
    P([[-0.1, 0.09], [-0.36, 0.08, 0.01], [-0.36, -0.03, 0.006], [-0.34, -0.036, 0.01], [-0.18, 0.0, 0.03], [-0.1, 0.02]], 0.04, 'G', 0, 1, [[[-0.17, 0.07], [-0.32, 0.064, 0.008], [-0.32, 0.0, 0.008], [-0.2, 0.03, 0.01]]]),
    ['b', 0.024, 0.03, 0.12, 0, 0.12, 0.08, 'K'], ['d', 0.012, 0.004, 0, 0.12, 0.141, 'C', 'z'],
  ];
  for (const z of [0.44, 0.6, 0.76]) parts.push(L([[0.034, z - 0.012], [0.038, z - 0.01], [0.038, z + 0.01], [0.034, z + 0.012]], 0.045, 'C', 0, 24), L([[0.033, z - 0.02], [0.036, z - 0.018], [0.036, z + 0.018], [0.033, z + 0.02]], 0.045, 'K', 0, 24));
  parts.push(['c', 0.03, 0.02, 0, 0.045, 0.44, 'C', 0, true]);   // (one coil glows on its own)
  return parts;
}
export function flamegun() {
  return [
    P([[-0.08, 0.014], [0.24, 0.014], [0.24, 0.08, 0.008], [-0.07, 0.086, 0.01], [-0.08, 0.072]], 0.05, 'O'),
    tube(0.016, 0.24, 0.53, 0.05, 'K'), L([[0.016, 0.53], [0.022, 0.535], [0.028, 0.6], [0.022, 0.605]], 0.05, 'M', 0, 20),
    ['s', 0.008, 0, 0.03, 0.6, 'F', true], tube(0.004, 0.3, 0.59, 0.03, 'S'),                     // pilot light and its fuel line
    // the tank, slung under the front
    L([[0.02, 0.04], [0.05, 0.05], [0.055, 0.08], [0.055, 0.2], [0.05, 0.23], [0.02, 0.24]], -0.06, 'R', 0, 24),
    ['b', 0.02, 0.06, 0.02, 0, -0.01, 0.14, 'K'],
    ...grip({ y: 0.016, z: 0.016 }), ...guard({ y: 0.016, z: 0.01, col: 'O' }),
    P([[0.28, 0.034], [0.31, 0.034], [0.305, -0.05, 0.008], [0.29, -0.054, 0.006], [0.282, -0.02]], 0.026, 'K'),
    P([[-0.08, 0.08], [-0.3, 0.07, 0.01], [-0.3, 0.0, 0.006], [-0.28, -0.006, 0.01], [-0.16, 0.02, 0.02], [-0.08, 0.03]], 0.034, 'O'),
  ];
}
export function rpg() {
  return [
    // the launch tube with its wooden heat guard, the flared venturi at the back
    tube(0.022, -0.32, 0.72, 0.08, 'K'),
    L([[0.022, -0.06], [0.03, -0.05], [0.03, 0.2], [0.022, 0.21]], 0.08, 'W', 0, 22),
    L([[0.022, -0.3], [0.03, -0.32], [0.05, -0.38], [0.052, -0.4], [0.046, -0.402]], 0.08, 'K', 0, 22),
    // the warhead: the pointed nose, the fat charge, the motor back into the tube
    L([[0.005, 0.86], [0.012, 0.858], [0.04, 0.82], [0.042, 0.78], [0.038, 0.74], [0.02, 0.72], [0.018, 0.69]], 0.08, 'O', 0, 22, 'warhead'),
    ...grip({ y: 0.056, z: 0.016 }), ...guard({ y: 0.056, z: 0.01 }),
    ...grip({ y: 0.056, z: 0.29, col: 'K' }),
    // the optic, off on the left
    P([[0.06, 0.1], [0.16, 0.1], [0.16, 0.12], [0.06, 0.12]], 0.012, 'K', 0.028), tube(0.012, 0.06, 0.17, 0.13, 'K').map((v, i) => i === 2 ? 0.045 : v),
    ...post(0.62, 0.1), ['bs', 0.006, 0.02, 0.01, 0, 0.11, 0.12, 'K'],
  ];
}
export function gl() {
  const parts = [
    // the cylinder (a revolving drum of grenades), the barrel ahead of it
    L([[0.03, 0.04], [0.062, 0.045], [0.065, 0.06], [0.065, 0.15], [0.062, 0.165], [0.03, 0.17]], 0.04, 'G', 0, 24),
    tube(0.03, 0.17, 0.46, 0.06, 'K'), L([[0.026, 0.43], [0.033, 0.432], [0.033, 0.46], [0.027, 0.462]], 0.06, 'K'),
    ['b', 0.02, 0.03, 0.4, 0, 0.11, 0.2, 'K'],
    P([[-0.06, 0.02], [0.05, 0.02], [0.05, 0.1, 0.006], [-0.06, 0.1, 0.006]], 0.03, 'K'),
    ...grip({ y: 0.02, z: 0.016 }), ...guard({ y: 0.02, z: 0.01 }),
    P([[0.28, 0.03], [0.31, 0.03], [0.305, -0.05, 0.008], [0.29, -0.054, 0.006], [0.282, -0.02]], 0.026, 'K'),
    // the folded stock
    P([[-0.06, 0.09], [-0.27, 0.08, 0.01], [-0.27, 0.0, 0.006], [-0.25, -0.006, 0.01], [-0.06, 0.04]], 0.03, 'K', 0, 1, [[[-0.09, 0.075], [-0.24, 0.068], [-0.24, 0.014], [-0.09, 0.05]]]),
  ];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; parts.push(['d', 0.016, 0.004, Math.cos(a) * 0.04, 0.04 + Math.sin(a) * 0.04, 0.038, 'K', 'z']); }
  return parts;
}
export function m79() {
  return [
    tube(0.033, 0.08, 0.42, 0.064, 'Q'), L([[0.02, 0.42], [0.029, 0.421], [0.029, 0.425]], 0.064, 'K'),
    P([[-0.05, 0.03], [0.09, 0.03], [0.09, 0.1, 0.006], [-0.04, 0.1, 0.006], [-0.05, 0.09]], 0.044, 'G'),
    // the ladder sight, folded up
    P([[0.07, 0.096], [0.13, 0.096], [0.128, 0.14, 0.004], [0.115, 0.14, 0.004]], 0.01, 'K', 0, 1, [[[0.08, 0.1], [0.12, 0.1], [0.118, 0.13], [0.116, 0.13]]]),
    ...post(0.4, 0.097),
    ...guard({ y: 0.03, z: 0.0, col: 'G' }),
    P([[0.09, 0.034], [0.3, 0.034], [0.3, 0.05, 0.006], [0.09, 0.056]], 0.05, 'W'),
    P([[-0.05, 0.094], [-0.1, 0.08, 0.02], [-0.38, 0.06, 0.01], [-0.38, -0.08, 0.008], [-0.36, -0.086, 0.01], [-0.08, -0.03, 0.03], [-0.01, 0.02, 0.01], [-0.05, 0.036]], 0.044, 'W'),
    P([[-0.38, 0.062], [-0.398, 0.062, 0.004], [-0.398, -0.084, 0.004], [-0.38, -0.084]], 0.046, 'K'),
  ];
}
export function bomb() {
  return [
    // a dead man's switch: the grip, its lever, the red button, the wire running back to the vest
    P([[-0.03, -0.005], [0.09, -0.005], [0.09, 0.045, 0.01], [-0.03, 0.045, 0.01]], 0.04, 'K'),
    P([[-0.02, 0.046], [0.08, 0.05], [0.076, 0.058, 0.004], [-0.016, 0.054, 0.004]], 0.03, 'M'),
    ['s', 0.012, 0, 0.06, 0.06, 'R', true], ['bs', 0.02, 0.008, 0.012, 0, 0.0, 0.03, 'G'],
    ['c', 0.004, 0.25, 0.01, -0.0, -0.15, 'R'],
  ];
}

// ---------------------------------------------------------------- melee
export function bat() {
  return [
    L([[0.004, -0.13], [0.024, -0.128], [0.026, -0.118], [0.017, -0.105], [0.016, 0.1], [0.022, 0.32], [0.033, 0.56], [0.036, 0.7], [0.035, 0.74], [0.025, 0.755], [0.004, 0.758]], 0, 'W', 0, 24),
    L([[0.0175, -0.1], [0.018, -0.098], [0.018, 0.1], [0.0175, 0.102]], 0, 'K', 0, 20),   // grip tape
  ];
}
export function knife() {
  return [
    // the handle, swelling to the hand, its butt cap and guard
    L([[0.005, -0.075], [0.014, -0.074], [0.016, -0.06], [0.014, -0.02], [0.016, 0.03], [0.014, 0.05]], 0.0, 'B', 0, 16),
    ['b', 0.022, 0.05, 0.008, 0, 0.0, 0.055, 'M'],
    // the blade: flat spine, a clip point, the edge sweeping up to it
    P([[0.058, -0.016], [0.2, -0.016], [0.25, -0.006, 0.02], [0.272, 0.016], [0.24, 0.012], [0.21, 0.018], [0.058, 0.018]], 0.0045, 'S', 0, 0.3),
    ['bs', 0.006, 0.004, 0.13, 0, 0.012, 0.13, 'L'],   // (the fuller)
  ];
}
export function baton() {
  return [
    // a telescoping baton: foam grip, then two steel sections stepping down to the tip
    L([[0.004, -0.1], [0.017, -0.098], [0.018, -0.085], [0.017, 0.1], [0.014, 0.104]], 0, 'K', 0, 18),
    L([[0.011, 0.1], [0.012, 0.102], [0.012, 0.32], [0.0105, 0.322]], 0, 'G', 0, 16),
    L([[0.0085, 0.32], [0.0095, 0.322], [0.0095, 0.5], [0.013, 0.506], [0.013, 0.53], [0.004, 0.536]], 0, 'G', 0, 16),
  ];
}
export function axe() {
  return [
    // the haft: an oval, the swell at its end
    L([[0.004, -0.14], [0.022, -0.138], [0.024, -0.12], [0.017, -0.09], [0.016, 0.4], [0.018, 0.7], [0.017, 0.72], [0.004, 0.722]], 0, 'W', 0, 18),
    // the head: the eye round the haft, the poll behind it, the cheek flaring out to the bit
    P([[0.63, -0.03], [0.69, -0.03], [0.69, 0.03], [0.71, 0.09, 0.01], [0.775, 0.165, 0.004], [0.6, 0.185, 0.004], [0.625, 0.09, 0.01], [0.63, 0.03]], 0.022, 'M', 0, 1),
    P([[0.745, 0.13], [0.775, 0.165, 0.004], [0.6, 0.185, 0.004], [0.607, 0.155], [0.69, 0.145]], 0.008, 'S', 0, 0.3),
    P([[0.63, -0.03], [0.69, -0.03], [0.685, -0.07, 0.006], [0.635, -0.07, 0.006]], 0.03, 'M'),
  ];
}
