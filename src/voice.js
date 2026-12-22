// ---- talking to people who aren't fighting you: T hails them, Y gives them some lip. They answer
// out loud in an old-fashioned speech-synthesiser voice, each one their own (pitch, pace, which of
// the system's voices), with the words along the bottom of the screen
const HAIL_ME = ['Hey there.', 'Morning.', 'How\'s it going?', 'Hey. You.', 'Afternoon.', 'Hello.'];
const TAUNT_ME = ['What are you looking at?', 'Nice hat. Idiot.', 'Move it.', 'Boo.', 'You smell like goat.', 'Get lost.'];
const HAIL = [
  'Hello, stranger.', 'Afternoon.', 'Peace be with you.', 'Not much happening round here.', 'You lost?', 'Mind the dogs.', 'Nice day for it.',
  'You with the people from town?', 'Water\'s by the well.', 'Hm. Hello.', 'We don\'t get many visitors.', 'Keep that gun pointed down, friend.',
  'Road east is bad. Lot of men with guns.', 'Buy anything at the trader? He robs everyone.', 'Hot one today.', 'Hello hello.', 'Go on, then.',
];
const TAUNT = [
  'Excuse me?', 'Get away from me.', 'Real mature.', 'I\'ve met goats with better manners.', 'Say that again. I dare you.', 'Whatever.',
  'You want trouble? Go find it somewhere else.', 'My grandmother hits harder than you talk.', 'Leave me alone.', 'Hah. Funny man.',
  'I am calling my cousin.', 'Your mother would be ashamed.', 'Rude.', 'Please. Just go.', 'Do not test me.',
];
const SCARED = ['Please! I have children!', 'Don\'t shoot! Don\'t shoot!', 'Take what you want!', 'No no no no.'];

let voices = null;
const loadVoices = () => { if (typeof speechSynthesis === 'undefined') return []; const v = speechSynthesis.getVoices(); if (v.length) voices = v; return voices || []; };
if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = loadVoices;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// each person: a voice of their own, kept
export function voiceOf(c) {
  if (!c._voice) {
    const V = loadVoices().filter(v => /^en/i.test(v.lang)), r = (n) => Math.random() * n;
    c._voice = { v: V.length ? V[Math.floor(r(V.length))] : null, pitch: 0.35 + r(1.3), rate: 0.75 + r(0.45) };
  }
  return c._voice;
}
// a robot voice of our own (the system's speech isn't there in every build): a buzz at the
// speaker's pitch through two formant filters, the letters read off as rough phonemes, a hiss for the
// s's and f's, a click for the t's and k's. Monotone and stilted, like the old desktop voices
const VOW = { a: [730, 1090], e: [530, 1840], i: [390, 1990], o: [570, 840], u: [440, 1020], y: [400, 2000] };
const VOI = { m: [280, 900], n: [280, 1700], l: [360, 1300], r: [420, 1300], w: [300, 700], v: [300, 1400], z: [300, 1500], j: [300, 2000] };
const FRIC = { s: 5000, f: 3200, h: 1500, x: 4200, c: 4500, z: 4800 };
const PLOS = { p: 900, t: 3500, k: 2000, b: 600, d: 2600, g: 1600, q: 2000 };
export function robotSay(audio, c, text, vol = 1) {
  const ctx = audio?.ctx; if (!ctx || !text) return;
  const V = voiceOf(c), t0 = ctx.currentTime + 0.03, f0 = c?.isPlayer ? 48 : 70 + V.pitch * 75, rate = 1 / V.rate;
  const out = ctx.createGain(); out.gain.value = Math.max(0, Math.min(1, vol)) * (c?.isPlayer ? 0.6 : 0.24) * (audio.mixGain?.('voice') ?? 1);
  out.connect(audio.master || ctx.destination);
  const src = ctx.createOscillator(); src.type = 'sawtooth';
  const vg = ctx.createGain(); vg.gain.value = 0;
  const F1 = ctx.createBiquadFilter(), F2 = ctx.createBiquadFilter(), F3 = ctx.createBiquadFilter();
  for (const [F, q] of [[F1, 6], [F2, 8], [F3, 6]]) { F.type = 'bandpass'; F.Q.value = q; }
  F3.frequency.value = 2600;
  src.connect(vg); vg.connect(F1); vg.connect(F2); vg.connect(F3);
  const g2 = ctx.createGain(); g2.gain.value = 0.7; F2.connect(g2); const g3 = ctx.createGain(); g3.gain.value = 0.25; F3.connect(g3);
  F1.connect(out); g2.connect(out); g3.connect(out);
  // the hiss: noise through a band, gated
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
  const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.Q.value = 2; const ng = ctx.createGain(); ng.gain.value = 0;
  ns.connect(nf); nf.connect(ng); ng.connect(out);
  let t = t0; const txt = text.toLowerCase().replace(/[^a-z ,.!?']/g, '');
  const words = txt.split(/\s+/).filter(Boolean);
  words.forEach((w, wi) => {
    const end = /[.!?]$/.test(w), pf = f0 * (1.08 - 0.18 * wi / Math.max(1, words.length - 1)) * (/\?$/.test(text) && wi === words.length - 1 ? 1.25 : 1);
    for (let i = 0; i < w.length; i++) {
      const ch = w[i], nx = w[i + 1];
      if (ch === "'" || ch === ',' || ch === '.' || ch === '!' || ch === '?') continue;
      if (ch === 'e' && i === w.length - 1 && w.length > 2) continue;   // (a silent e)
      src.frequency.setValueAtTime(pf * (1 + (Math.random() - 0.5) * 0.04), t);
      if (VOW[ch]) {
        const [a, b] = VOW[ch], d = (VOW[nx] ? 0.07 : 0.12) * rate;
        F1.frequency.setValueAtTime(a, t); F2.frequency.setValueAtTime(b, t);
        vg.gain.setTargetAtTime(1, t, 0.012); ng.gain.setTargetAtTime(0, t, 0.01); t += d;
      } else if (VOI[ch]) {
        const [a, b] = VOI[ch], d = 0.06 * rate;
        F1.frequency.setValueAtTime(a, t); F2.frequency.setValueAtTime(b, t);
        vg.gain.setTargetAtTime(0.55, t, 0.012); ng.gain.setTargetAtTime(ch === 'z' || ch === 'v' ? 0.15 : 0, t, 0.01); t += d;
      } else if (FRIC[ch]) {
        const d = (ch === 'h' ? 0.04 : 0.075) * rate;
        nf.frequency.setValueAtTime(FRIC[ch], t); vg.gain.setTargetAtTime(0, t, 0.01); ng.gain.setTargetAtTime(ch === 'h' ? 0.15 : 0.32, t, 0.01); t += d;
      } else if (PLOS[ch]) {
        vg.gain.setTargetAtTime(0, t, 0.006); ng.gain.setTargetAtTime(0, t, 0.006); t += 0.035 * rate;
        nf.frequency.setValueAtTime(PLOS[ch], t); ng.gain.setValueAtTime(0.5, t); ng.gain.setTargetAtTime(0, t + 0.01, 0.01); t += 0.03 * rate;
      } else t += 0.04 * rate;
    }
    vg.gain.setTargetAtTime(0, t, 0.015); ng.gain.setTargetAtTime(0, t, 0.01);
    t += (end ? 0.22 : 0.07) * rate;
  });
  src.start(t0); ns.start(t0); src.stop(t + 0.2); ns.stop(t + 0.2);
  src.onended = () => out.disconnect();
}
export function say(c, text, vol = 1, audio = null) {
  if (audio?.ctx) { robotSay(audio, c, text, vol); return; }
  if (typeof speechSynthesis === 'undefined' || !text) return;
  const V = voiceOf(c), u = new SpeechSynthesisUtterance(text);
  if (V.v) u.voice = V.v; u.pitch = V.pitch; u.rate = V.rate; u.volume = Math.max(0, Math.min(1, vol));
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
// T or Y at someone: what you say, what they say back (and whether they run)
export function talkTo(game, c, rude) {
  const me = rude ? pick(TAUNT_ME) : pick(HAIL_ME);
  const scared = c.npc?.spooked || (game.player?.weapon && !game.player.weapon.melee && game.focusHeld);
  const reply = scared ? pick(SCARED) : rude ? pick(TAUNT) : pick(HAIL);
  const d = Math.hypot(c.root.x - game.player.root.x, c.root.z - game.player.root.z);
  game.msg(`YOU: "${me.toUpperCase()}"`);
  if (game.player) say(game.player, me, 0.8, game.audio);   // (you say it too)
  c.wantHeading = Math.atan2(game.player.root.x - c.root.x, game.player.root.z - c.root.z);
  setTimeout(() => { if (!c.alive || !c.conscious) return; game.msg(`${c.npc?.name || 'THEM'}: "${reply.toUpperCase()}"`); say(c, reply, 1 - d / 30, game.audio); }, 500 + me.length * 75);
  return { reply, scared };
}
