// Item icons: each thing in a bag painted on a little canvas (shaded shapes, its own colours), made
// once and kept as an image. Drawn in a 112 px square, shown at half that.
const S = 112, cache = new Map();

const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, col]) => g.addColorStop(t, col)); return g; };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const shine = (c, x, y, w, h) => { c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(x, y, w, h); };
const shadow = (c) => { c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = 8; c.shadowOffsetY = 4; };
const noShadow = (c) => { c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0; };
const label = (c, t, x, y, col = '#fff', size = 13) => { c.font = `bold ${size}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };

// a cartridge standing up: brass case, a coloured or copper tip
function round(c, x, y, w, h, tip = '#b06a3a', brass = '#c8a04a') {
  c.fillStyle = lg(c, x, 0, x + w, 0, [[0, '#7a5a20'], [0.4, brass], [0.6, '#f0d890'], [1, '#6a4a18']]);
  c.fillRect(x, y + h * 0.32, w, h * 0.68);
  c.fillStyle = lg(c, x, 0, x + w, 0, [[0, '#5a3018'], [0.5, tip], [1, '#4a2814']]);
  c.beginPath(); c.moveTo(x, y + h * 0.34); c.quadraticCurveTo(x, y, x + w / 2, y); c.quadraticCurveTo(x + w, y, x + w, y + h * 0.34); c.fill();
  c.fillStyle = '#5a4018'; c.fillRect(x - 1, y + h - 4, w + 2, 4);
}
function shell(c, x, y, w, h, col) {
  c.fillStyle = lg(c, x, 0, x + w, 0, [[0, '#4a1010'], [0.45, col], [1, '#3a0c0c']]); rr(c, x, y, w, h * 0.78, 3); c.fill();
  c.fillStyle = lg(c, x, 0, x + w, 0, [[0, '#7a5a20'], [0.5, '#f0d890'], [1, '#6a4a18']]); c.fillRect(x - 1, y + h * 0.74, w + 2, h * 0.26);
}
function box(c, x, y, w, h, col, dark) {
  c.fillStyle = lg(c, x, y, x + w, y + h, [[0, col], [1, dark]]); rr(c, x, y, w, h, 5); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 2; c.stroke();
}

const DRAW = {
  injector(c) {   // an auto-injector: a red-capped tube with a window of fluid
    c.translate(56, 56); c.rotate(-0.7);
    c.fillStyle = lg(c, 0, -10, 0, 10, [[0, '#f0f0f0'], [0.5, '#c8ccd0'], [1, '#7a7e84']]); rr(c, -38, -10, 66, 20, 6); c.fill();
    c.fillStyle = lg(c, 0, -6, 0, 6, [[0, '#ff7a6a'], [1, '#a01a1a']]); rr(c, -24, -6, 34, 12, 3); c.fill();
    c.fillStyle = lg(c, 0, -11, 0, 11, [[0, '#e83a2a'], [1, '#7a0a0a']]); rr(c, 26, -11, 16, 22, 4); c.fill();
    c.fillStyle = '#c8ccd0'; c.fillRect(-46, -2, 9, 4);
    label(c, '+', 33, 0, '#fff', 16);
  },
  plate(c) {   // a ceramic armour plate, cut corners, in its grey cover
    c.beginPath(); c.moveTo(30, 18); c.lineTo(82, 18); c.lineTo(94, 32); c.lineTo(94, 92); c.quadraticCurveTo(56, 100, 18, 92); c.lineTo(18, 32); c.closePath();
    c.fillStyle = lg(c, 18, 18, 94, 96, [[0, '#7a8494'], [0.5, '#4a5260'], [1, '#262a32']]); c.fill();
    c.strokeStyle = '#1a1c20'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.beginPath(); c.moveTo(32, 26); c.lineTo(80, 26); c.stroke();
    label(c, 'III+', 56, 62, '#d8dce4', 16);
  },
  mre(c) {   // a tan foil pouch
    c.fillStyle = lg(c, 0, 20, 0, 96, [[0, '#b8a070'], [1, '#6a5a32']]); rr(c, 22, 20, 68, 78, 4); c.fill();
    c.fillStyle = '#4a3e22'; for (let x = 24; x < 90; x += 6) c.fillRect(x, 20, 3, 7);
    c.fillStyle = '#e8e0c8'; c.fillRect(30, 46, 52, 24); label(c, 'MRE', 56, 58, '#3a2a10', 16);
  },
  beans(c) { can(c, '#8a3a1a', '#e8c060', 'BEANS'); },
  cola(c) { can(c, '#c81a1a', '#ffffff', 'COLA'); },
  jerky(c) {   // a resealable bag with a strip of jerky showing through its window
    c.fillStyle = lg(c, 0, 18, 0, 98, [[0, '#3a2a1a'], [1, '#140c06']]); rr(c, 26, 18, 60, 80, 6); c.fill();
    c.fillStyle = '#b8a070'; c.fillRect(26, 22, 60, 5);
    c.fillStyle = '#6a2a12'; rr(c, 36, 50, 40, 30, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(36, 50, 40, 30);
    label(c, 'JERKY', 56, 38, '#e8b050', 12);
  },
  bar(c) {   // a wrapped bar, crimped ends
    c.translate(56, 56); c.rotate(-0.35);
    c.fillStyle = lg(c, 0, -14, 0, 14, [[0, '#f0c040'], [1, '#8a5a10']]); c.fillRect(-36, -14, 72, 28);
    c.fillStyle = '#c89020'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) c.fillRect(s * 38 - 2, -14 + k * 7, 4, 4);
    c.fillStyle = '#2a1a0a'; c.fillRect(-20, -6, 40, 12); label(c, 'ENERGY', 0, 0, '#f0c040', 10);
  },
  water(c) {   // a clear bottle with a blue label and cap
    c.fillStyle = lg(c, 40, 0, 72, 0, [[0, 'rgba(150,200,230,0.55)'], [0.5, 'rgba(230,245,255,0.8)'], [1, 'rgba(120,170,210,0.55)']]);
    rr(c, 40, 30, 32, 70, 8); c.fill(); c.beginPath(); c.moveTo(42, 32); c.lineTo(50, 18); c.lineTo(62, 18); c.lineTo(70, 32); c.fill();
    c.fillStyle = '#2a5aa8'; c.fillRect(48, 10, 16, 9);
    c.fillStyle = '#3a7ac8'; c.fillRect(40, 54, 32, 20); label(c, 'H2O', 56, 64, '#fff', 11);
  },
  watch(c) {   // a gold wristwatch
    c.fillStyle = '#8a6a1a'; c.fillRect(46, 12, 20, 88);
    c.fillStyle = lg(c, 0, 12, 0, 100, [[0, '#f0d060'], [0.5, '#a07a20'], [1, '#f0d060']]); for (let y = 12; y < 100; y += 9) c.fillRect(46, y, 20, 6);
    c.beginPath(); c.arc(56, 56, 22, 0, 7); c.fillStyle = lg(c, 34, 34, 78, 78, [[0, '#fff0a0'], [1, '#8a6010']]); c.fill();
    c.beginPath(); c.arc(56, 56, 17, 0, 7); c.fillStyle = '#f8f4e8'; c.fill();
    c.strokeStyle = '#222'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(56, 56); c.lineTo(56, 44); c.moveTo(56, 56); c.lineTo(65, 59); c.stroke();
  },
  chain(c) {   // gold links in a loop
    c.strokeStyle = '#6a4a10'; c.lineWidth = 7; c.beginPath(); c.ellipse(56, 56, 34, 28, 0, 0, 7); c.stroke();
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, x = 56 + Math.cos(a) * 34, y = 56 + Math.sin(a) * 28; c.beginPath(); c.ellipse(x, y, 6, 4, a + (k % 2) * 1.5, 0, 7); c.strokeStyle = k % 2 ? '#f0d060' : '#c8a030'; c.lineWidth = 3; c.stroke(); }
  },
  phone(c) {
    c.fillStyle = '#111216'; rr(c, 34, 14, 44, 84, 8); c.fill();
    c.fillStyle = lg(c, 38, 20, 74, 88, [[0, '#3a6ab8'], [1, '#1a2a5a']]); rr(c, 38, 22, 36, 64, 3); c.fill();
    shine(c, 38, 22, 36, 8); c.fillStyle = '#333'; c.fillRect(50, 90, 12, 3);
  },
  cigs(c) {   // a soft pack, two showing
    c.fillStyle = '#e8d8b8'; c.fillRect(44, 14, 8, 26); c.fillRect(56, 10, 8, 30); c.fillStyle = '#c8783a'; c.fillRect(44, 14, 8, 8); c.fillRect(56, 10, 8, 8);
    c.fillStyle = lg(c, 30, 0, 82, 0, [[0, '#d8d0c0'], [0.5, '#fff'], [1, '#b8b0a0']]); c.fillRect(30, 34, 52, 64);
    c.fillStyle = '#a81a1a'; c.beginPath(); c.moveTo(30, 34); c.lineTo(82, 34); c.lineTo(82, 52); c.lineTo(56, 64); c.lineTo(30, 52); c.fill();
  },
  scrap(c) { c.fillStyle = lg(c, 0, 30, 0, 90, [[0, '#9a9a94'], [1, '#4a4a46']]); c.beginPath(); c.moveTo(20, 70); c.lineTo(44, 34); c.lineTo(70, 44); c.lineTo(92, 30); c.lineTo(88, 80); c.lineTo(40, 88); c.closePath(); c.fill(); c.fillStyle = '#7a4a2a'; c.fillRect(50, 56, 22, 8); c.fillRect(30, 72, 12, 6); },
  wire(c) { c.strokeStyle = '#d07a34'; c.lineWidth = 5; for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(56, 58, 30 - k * 5, 22 - k * 4, 0.3, 0, 7); c.stroke(); } c.strokeStyle = '#f0a060'; c.lineWidth = 2; c.beginPath(); c.ellipse(56, 58, 30, 22, 0.3, 3.6, 4.6); c.stroke(); },
  battery(c) { c.fillStyle = lg(c, 0, 34, 0, 92, [[0, '#3a3c40'], [1, '#141518']]); rr(c, 14, 38, 84, 52, 4); c.fill(); c.fillStyle = '#b02020'; c.fillRect(26, 28, 12, 10); c.fillStyle = '#202020'; c.fillRect(74, 28, 12, 10); label(c, '12V', 56, 66, '#e8d24a', 16); },
  radio(c) { c.fillStyle = lg(c, 0, 30, 0, 90, [[0, '#7a5a3a'], [1, '#3a2a1a']]); rr(c, 14, 34, 84, 54, 8); c.fill(); c.fillStyle = '#1a1612'; c.beginPath(); c.arc(40, 61, 17, 0, 7); c.fill(); c.fillStyle = '#d8c8a0'; c.fillRect(64, 46, 26, 12); c.fillStyle = '#2a2018'; c.beginPath(); c.arc(70, 74, 5, 0, 7); c.arc(84, 74, 5, 0, 7); c.fill(); c.strokeStyle = '#888'; c.lineWidth = 2; c.beginPath(); c.moveTo(84, 34); c.lineTo(100, 10); c.stroke(); },
  coffee(c) { c.fillStyle = lg(c, 32, 0, 80, 0, [[0, '#3a1a0a'], [0.4, '#8a4a1a'], [0.6, '#b8783a'], [1, '#3a1a0a']]); c.fillRect(32, 28, 48, 64); c.fillStyle = '#c8c8cc'; c.beginPath(); c.ellipse(56, 28, 24, 6, 0, 0, 7); c.fill(); label(c, 'COFFEE', 56, 62, '#f0e0c0', 10); },
  whiskey(c) { c.fillStyle = lg(c, 38, 0, 74, 0, [[0, '#5a3006'], [0.5, '#c87a1a'], [1, '#5a3006']]); rr(c, 38, 44, 36, 52, 6); c.fill(); c.fillRect(50, 20, 12, 26); c.fillStyle = '#1a1a1a'; c.fillRect(49, 14, 14, 8); c.fillStyle = '#e8dcc0'; c.fillRect(42, 60, 28, 18); },
  tapes(c) { for (let k = 0; k < 2; k++) { const y = 30 + k * 26; c.fillStyle = '#26262a'; rr(c, 16 + k * 6, y, 74, 44, 4); c.fill(); c.fillStyle = k ? '#d84a2a' : '#e8d8b0'; c.fillRect(24 + k * 6, y + 6, 58, 14); c.fillStyle = '#0a0a0a'; c.beginPath(); c.arc(38 + k * 6, y + 30, 5, 0, 7); c.arc(68 + k * 6, y + 30, 5, 0, 7); c.fill(); } },
  tools(c) { c.fillStyle = lg(c, 0, 40, 0, 80, [[0, '#6a5038'], [1, '#2a1e12']]); rr(c, 10, 44, 92, 34, 6); c.fill(); c.fillStyle = '#b8bcc0'; for (let k = 0; k < 5; k++) c.fillRect(20 + k * 16, 26 + (k % 2) * 6, 6, 26); c.fillStyle = '#b02020'; c.fillRect(18, 22, 10, 8); },
  binos(c) { for (const x of [36, 76]) { c.fillStyle = lg(c, x - 16, 0, x + 16, 0, [[0, '#1a1c1a'], [0.5, '#4a4e48'], [1, '#141614']]); rr(c, x - 15, 30, 30, 56, 8); c.fill(); c.fillStyle = '#4a7a9a'; c.beginPath(); c.ellipse(x, 86, 11, 5, 0, 0, 7); c.fill(); } c.fillStyle = '#2a2c2a'; c.fillRect(48, 44, 16, 16); },
  laptop(c) { c.fillStyle = '#2a2c30'; c.beginPath(); c.moveTo(22, 24); c.lineTo(90, 24); c.lineTo(90, 70); c.lineTo(22, 70); c.fill(); c.fillStyle = '#3a5a7a'; c.fillRect(28, 30, 56, 34); c.strokeStyle = '#ddd'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(34, 34); c.lineTo(60, 58); c.stroke(); c.fillStyle = '#4a4c50'; c.beginPath(); c.moveTo(14, 82); c.lineTo(98, 82); c.lineTo(90, 70); c.lineTo(22, 70); c.fill(); },
  ring(c) { c.strokeStyle = lg(c, 30, 0, 82, 0, [[0, '#8a6a1a'], [0.5, '#ffe08a'], [1, '#8a6a1a']]); c.lineWidth = 10; c.beginPath(); c.ellipse(56, 62, 24, 20, 0, 0, 7); c.stroke(); c.fillStyle = '#e8f4ff'; c.beginPath(); c.moveTo(56, 26); c.lineTo(66, 36); c.lineTo(56, 46); c.lineTo(46, 36); c.fill(); },
  coins(c) { for (const [x, y] of [[40, 70], [70, 72], [56, 50], [46, 42]]) { c.fillStyle = lg(c, x - 14, 0, x + 14, 0, [[0, '#7a6030'], [0.5, '#e0c890'], [1, '#7a6030']]); c.beginPath(); c.ellipse(x, y, 16, 15, 0, 0, 7); c.fill(); c.strokeStyle = '#5a4420'; c.lineWidth = 1.5; c.stroke(); } },
  tooth(c) { c.fillStyle = lg(c, 34, 0, 78, 0, [[0, '#9a7a1a'], [0.5, '#ffe070'], [1, '#9a7a1a']]); c.beginPath(); c.moveTo(34, 34); c.quadraticCurveTo(56, 22, 78, 34); c.lineTo(74, 62); c.lineTo(66, 92); c.lineTo(58, 64); c.lineTo(52, 64); c.lineTo(46, 92); c.lineTo(38, 62); c.fill(); },
  dogtags(c) { c.strokeStyle = '#8a8c90'; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 14); c.quadraticCurveTo(56, 50, 82, 14); c.stroke(); for (const [x, a] of [[46, -0.2], [64, 0.25]]) { c.save(); c.translate(x, 64); c.rotate(a); c.fillStyle = lg(c, -14, 0, 14, 0, [[0, '#7a7c80'], [0.5, '#e0e2e6'], [1, '#7a7c80']]); rr(c, -14, -20, 28, 40, 8); c.fill(); c.restore(); } },
  fuses(c) { c.fillStyle = lg(c, 0, 30, 0, 90, [[0, '#a83a2a'], [1, '#4a1a10']]); rr(c, 18, 36, 76, 50, 4); c.fill(); for (let k = 0; k < 4; k++) { c.fillStyle = '#d8d0c0'; c.fillRect(26 + k * 17, 20, 10, 22); c.fillStyle = '#b8bcc0'; c.fillRect(26 + k * 17, 18, 10, 5); } label(c, 'FUSE', 56, 66, '#fff', 13); },
  lighter(c) {
    c.fillStyle = lg(c, 36, 0, 76, 0, [[0, '#6a6a70'], [0.4, '#e8e8f0'], [1, '#5a5a60']]); rr(c, 36, 40, 40, 56, 4); c.fill();
    c.fillStyle = lg(c, 36, 0, 76, 0, [[0, '#7a7a80'], [0.5, '#f0f0f8'], [1, '#6a6a70']]); rr(c, 36, 22, 40, 20, 3); c.fill();
    c.fillStyle = '#ff9a2a'; c.beginPath(); c.moveTo(60, 20); c.quadraticCurveTo(48, 4, 60, -2); c.quadraticCurveTo(72, 6, 60, 20); c.fill();
  },
  gascan(c) {   // a red jerry can
    c.fillStyle = lg(c, 20, 26, 92, 100, [[0, '#ff4a2a'], [1, '#7a0a06']]); rr(c, 22, 30, 66, 70, 6); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 44); c.lineTo(80, 88); c.moveTo(80, 44); c.lineTo(30, 88); c.stroke();
    c.fillStyle = '#8a1008'; rr(c, 30, 16, 30, 16, 4); c.fill(); c.fillStyle = '#e8c020'; c.fillRect(66, 18, 14, 14);
  },
  gascanE(c) {   // the same can, empty: grey, dented
    c.fillStyle = lg(c, 20, 26, 92, 100, [[0, '#a8a8a8'], [1, '#4a4a4a']]); rr(c, 22, 30, 66, 70, 6); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(30, 44); c.lineTo(80, 88); c.moveTo(80, 44); c.lineTo(30, 88); c.stroke();
    c.fillStyle = '#5a5a5a'; rr(c, 30, 16, 30, 16, 4); c.fill(); c.fillStyle = '#8a8a8a'; c.fillRect(66, 18, 14, 14);
  },
  case(c) {   // a locked aluminium case
    c.fillStyle = lg(c, 0, 30, 0, 96, [[0, '#d8dce0'], [0.5, '#9aa0a8'], [1, '#5a6068']]); rr(c, 14, 34, 84, 60, 6); c.fill();
    c.strokeStyle = '#3a3e44'; c.lineWidth = 3; c.stroke(); c.beginPath(); c.moveTo(14, 60); c.lineTo(98, 60); c.stroke();
    c.fillStyle = '#2a2c30'; rr(c, 42, 22, 28, 14, 5); c.fill(); c.fillStyle = '#c8a040'; c.fillRect(30, 54, 10, 12); c.fillRect(72, 54, 10, 12);
  },
  package(c) {   // a taped brick in plastic
    c.fillStyle = lg(c, 16, 30, 96, 90, [[0, '#d8c8a0'], [1, '#7a6a48']]); rr(c, 16, 32, 80, 52, 4); c.fill();
    c.fillStyle = 'rgba(200,180,120,0.8)'; c.fillRect(16, 50, 80, 12); c.fillRect(50, 32, 12, 52);
  },
  // weapon attachments
  flashlight(c) {   // a weapon light: a black tube, a bezel, a beam
    c.fillStyle = 'rgba(255,240,180,0.35)'; c.beginPath(); c.moveTo(80, 46); c.lineTo(112, 26); c.lineTo(112, 86); c.lineTo(80, 66); c.fill();
    c.fillStyle = lg(c, 0, 44, 0, 68, [[0, '#4a4c50'], [0.5, '#1a1b1e'], [1, '#0a0a0c']]); rr(c, 18, 46, 52, 20, 4); c.fill();
    c.fillStyle = lg(c, 0, 40, 0, 72, [[0, '#5a5c60'], [1, '#141518']]); rr(c, 66, 40, 16, 32, 4); c.fill();
    c.fillStyle = '#fff6c8'; c.beginPath(); c.ellipse(81, 56, 3, 12, 0, 0, 7); c.fill();
    c.fillStyle = '#2a2c30'; c.fillRect(30, 36, 24, 10);
  },
  optic(c, it) {   // a sight: a red dot box, a holo, or a scope tube; green glass for night vision
    const nv = it?.nv, scope = it?.scope;
    if (scope) {
      c.fillStyle = lg(c, 0, 40, 0, 72, [[0, '#4a4c50'], [0.5, '#1a1b1e'], [1, '#0a0a0c']]); rr(c, 14, 46, 84, 20, 8); c.fill();
      rr(c, 10, 40, 22, 32, 6); c.fill(); rr(c, 78, 38, 24, 36, 6); c.fill(); c.fillRect(50, 34, 12, 14);
      c.fillStyle = nv ? '#4aff6a' : '#6ab0ff'; c.beginPath(); c.ellipse(100, 56, 3, 13, 0, 0, 7); c.fill();
    } else {
      c.fillStyle = lg(c, 0, 30, 0, 86, [[0, '#4a4c50'], [1, '#0e0f12']]); rr(c, 24, 34, 64, 46, 8); c.fill();
      c.fillStyle = nv ? 'rgba(80,255,110,0.45)' : 'rgba(120,170,220,0.45)'; rr(c, 32, 40, 48, 32, 5); c.fill();
      c.fillStyle = nv ? '#7aff8a' : '#ff2a1a'; c.beginPath(); c.arc(56, 56, 4, 0, 7); c.fill();
      c.fillStyle = '#1a1b1e'; c.fillRect(30, 80, 52, 10);
    }
    if (nv) label(c, 'NV', 26, 24, '#7aff8a', 13);
  },
  nvg(c) {   // goggles: two tubes on a mount
    c.fillStyle = '#2a2c24'; rr(c, 40, 14, 32, 20, 4); c.fill();
    for (const x of [34, 78]) { c.fillStyle = lg(c, x - 16, 0, x + 16, 0, [[0, '#1a1b16'], [0.5, '#4a4e40'], [1, '#141510']]); rr(c, x - 15, 32, 30, 54, 8); c.fill(); c.fillStyle = '#4aff6a'; c.beginPath(); c.ellipse(x, 86, 11, 5, 0, 0, 7); c.fill(); }
    c.fillStyle = '#2a2c24'; c.fillRect(46, 44, 20, 14);
  },
};
function can(c, col, txt, word) {
  c.fillStyle = lg(c, 30, 0, 82, 0, [[0, '#3a0a0a'], [0.35, col], [0.55, '#fff3'], [0.7, col], [1, '#2a0606']]); c.fillRect(30, 24, 52, 70);
  c.fillStyle = lg(c, 30, 0, 82, 0, [[0, '#6a6a70'], [0.5, '#e0e0e8'], [1, '#5a5a60']]); c.beginPath(); c.ellipse(56, 24, 26, 7, 0, 0, 7); c.fill(); c.fillRect(30, 90, 52, 5);
  label(c, word, 56, 60, txt, 12);
}
// a box of rounds: the box, with a few rounds stood in front of it
function ammo(c, it) {
  const cls = it.cls, col = it.col || '#8a7a4a';
  if (cls === 'fuel') { DRAW.gascan(c); label(c, 'FUEL', 56, 66, '#fff', 13); return; }
  if (cls === 'cell') { c.fillStyle = lg(c, 30, 0, 82, 0, [[0, '#0a3a4a'], [0.5, '#3ad8ff'], [1, '#0a3a4a']]); rr(c, 34, 22, 44, 72, 6); c.fill(); c.fillStyle = '#c8ccd0'; c.fillRect(46, 14, 20, 9); label(c, '⚡', 56, 58, '#fff', 26); return; }
  if (cls === 'grenade') { c.fillStyle = lg(c, 0, 40, 0, 72, [[0, '#7a8a5a'], [1, '#2a321e']]); rr(c, 14, 44, 64, 24, 10); c.fill(); c.beginPath(); c.moveTo(76, 44); c.lineTo(100, 56); c.lineTo(76, 68); c.fill(); c.fillStyle = '#c8a040'; c.fillRect(30, 44, 4, 24); return; }
  // (each calibre its own look: a small blue carton of 9mm, a squat orange one of magnum, an olive
  // ammo can of rifle rounds, a red box of shells, a belt in a green can)
  if (cls === 'pistol') {
    box(c, 22, 30, 68, 40, '#2a4e8a', '#0e1a2e'); label(c, it.tag, 56, 50, '#fff', 17);
    for (let k = 0; k < 6; k++) round(c, 22 + k * 11, 80, 9, 22, '#c8a040');
    return;
  }
  if (cls === 'magnum') {
    box(c, 20, 34, 72, 36, '#c8641a', '#3a1a06'); label(c, it.tag, 56, 52, '#fff', 16);
    for (let k = 0; k < 5; k++) round(c, 24 + k * 13, 76, 11, 26, '#b8b8c0');
    return;
  }
  if (cls === 'rifle' || cls === 'belt') {
    const g = cls === 'belt' ? '#3a4a2a' : '#5a6a32';
    c.fillStyle = lg(c, 0, 18, 0, 78, [[0, g], [1, '#1e2414']]); rr(c, 12, 22, 88, 54, 4); c.fill();
    c.fillStyle = '#1a1e12'; c.fillRect(12, 30, 88, 4); rr(c, 40, 12, 32, 10, 3); c.fill();
    label(c, it.tag, 56, 54, '#e8d24a', 18);
    if (cls === 'belt') { c.save(); c.translate(18, 94); c.rotate(-0.12); for (let k = 0; k < 8; k++) { round(c, k * 10, -22, 8, 22, '#d0a040'); c.fillStyle = '#3a3a3a'; c.fillRect(k * 10, -6, 9, 4); } c.restore(); }
    else for (let k = 0; k < 4; k++) round(c, 26 + k * 18, 64, 10, 44, '#d0a040');
    return;
  }
  box(c, 14, 24, 84, 46, col, '#1a1a14');
  label(c, it.tag, 56, 47, '#fff', 16);
  if (cls === 'shell') for (let k = 0; k < 4; k++) shell(c, 22 + k * 18, 66, 14, 38, '#c82a1a');
  else { const n = cls === 'belt' ? 6 : 5, w = cls === 'pistol' || cls === 'magnum' ? 10 : 9, h = cls === 'pistol' ? 26 : cls === 'magnum' ? 30 : 40; for (let k = 0; k < n; k++) round(c, 24 + k * (64 / n), 104 - h, w, h, cls === 'magnum' ? '#c87a4a' : '#b06a3a'); }
}

// the icon for an item (a data URL), drawn the first time it's asked for
export function itemIcon(it) {
  if (!it) return null;
  const key = (it.icon || '') + ':' + it.id;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d');
  c.save(); shadow(c);
  const fn = DRAW[it.icon] || DRAW[it.id];
  if (fn) fn(c, it);
  else if (it.kind === 'ammo') ammo(c, it);
  else if (it.kind === 'mission') { (/(PACK|BRICK|DRUG|STASH)/.test(it.name || '') ? DRAW.package : DRAW.case)(c); }
  else if (it.kind === 'valuable') DRAW.watch(c);
  else { c.fillStyle = it.col || '#666'; rr(c, 24, 24, 64, 64, 8); c.fill(); }
  c.restore(); noShadow(c);
  const url = cv.toDataURL();
  cache.set(key, url);
  return url;
}
