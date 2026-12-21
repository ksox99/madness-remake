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
export function say(c, text, vol = 1) {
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
  c.wantHeading = Math.atan2(game.player.root.x - c.root.x, game.player.root.z - c.root.z);
  setTimeout(() => { if (!c.alive || !c.conscious) return; game.msg(`${c.npc?.name || 'THEM'}: "${reply.toUpperCase()}"`); say(c, reply, 1 - d / 30); }, 700);
  return { reply, scared };
}
