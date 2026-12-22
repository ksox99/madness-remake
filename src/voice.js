// ---- talking to people who aren't fighting you: T hails them, Y gives them some lip. They answer
// out loud in an old-fashioned speech-synthesiser voice, each one their own (pitch, pace, which of
// the system's voices), with the words along the bottom of the screen
// each thing you can say, with the answers to it (a person's reply goes with what was said to them;
// a general one now and then, so it isn't always the same pair)
const HAILS = [
  ['Hey there.', ['Hey yourself.', 'Hi.', 'Oh. Hello.', 'Can I help you?']],
  ['Morning.', ['Is it? Feels like it\'s been night for a week.', 'Morning.', 'If you say so.', 'Good morning to you too.']],
  ['How\'s it going?', ['Same as always. Badly.', 'Can\'t complain. Nobody listens.', 'Going. Just going.', 'Better before you asked.']],
  ['Afternoon.', ['Afternoon.', 'Hot enough for you?', 'Is it afternoon already?', 'Mm.']],
  ['Hello.', ['Hello.', 'Hi.', 'Uh. Hello?', 'Do I know you?']],
  ['Nice weather.', ['It\'ll rain. It always rains when it\'s nice.', 'Sure is.', 'Don\'t jinx it.', 'I hadn\'t noticed. I\'ve been inside crying.']],
  ['Seen anything strange round here?', ['Just you.', 'A man ate a light bulb last week. Does that count?', 'Nothing I\'m telling you about.', 'Strange? Everything here is strange.']],
  ['Where can I get a drink?', ['Anywhere, if you\'re not fussy.', 'Try the well. Or the gutter.', 'Not here. I\'m out.', 'I could use one myself.']],
  ['You live round here?', ['For my sins.', 'Born and raised. Mostly raised.', 'Not by choice.', 'Who\'s asking?']],
  ['Stay safe out there.', ['You too, friend.', 'Safe? Here? Ha.', 'I\'ll try.', 'You\'re the one with the gun.']],
  ['Need anything?', ['A new life. Got one?', 'No. Thank you.', 'Money. Always money.', 'For you to stand somewhere else.']],
  ['Good to see a friendly face.', ['Keep looking. Haven\'t found one yet.', 'Likewise. I think.', 'Is that what this is?', 'Aw. Thanks.']],
  ['Busy day?', ['Every day\'s busy. Busy doing nothing.', 'You have no idea.', 'Not really.', 'It was till you stopped me.']],
  ['Hey, you dropped something.', ['What? Where?', 'Nice try.', 'My dignity, years ago.', 'Oh! No I didn\'t.']],
  ['Lovely place you\'ve got here.', ['Are you being funny?', 'It\'s a dump. But it\'s our dump.', 'Thanks. We burned the last one.', 'You should see it at night. Actually, don\'t.']],
  ['What\'s the news?', ['Nobody tells me anything.', 'Prices are up. People are down.', 'Somebody shot the mayor\'s dog. Again.', 'You\'re the news, stranger.']],
  ['Any work going?', ['Ask the fixer. He always has something ugly.', 'Not for the likes of me.', 'Work? What\'s that?', 'Plenty, if you don\'t mind blood.']],
  ['Who\'s in charge round here?', ['Whoever\'s got the most guns that day.', 'Not me. Never me.', 'The mayor. Allegedly.', 'You tell me.']],
  ['Hot one today.', ['Melting. Literally melting.', 'I\'ve had worse.', 'Tell me about it.', 'Is it? I\'m always cold.']],
  ['Take it easy.', ['Always do.', 'Easy for you to say.', 'You too.', 'I\'ll take it however it comes.']],
  ['You look tired.', ['I am tired. Of everything.', 'Thanks. You look armed.', 'Haven\'t slept since Tuesday.', 'It\'s my face. It\'s always like this.']],
  ['Is it always this quiet?', ['Till it isn\'t.', 'Don\'t say that. Never say that.', 'Usually louder. Someone must have died.', 'Enjoy it.']],
  ['I\'m new in town.', ['I can tell.', 'Welcome. Sorry.', 'You\'ll get used to it. Or you won\'t.', 'Lucky you.']],
  ['Nice shoes.', ['Thanks. Found them.', 'Took them off a dead man.', 'Really? They\'re falling apart.', 'Don\'t even think about it.']],
  ['You okay?', ['No. But thanks for asking.', 'Fine. Why?', 'Define okay.', 'Better now.']],
  ['Lot of guns around lately.', ['Lot of reasons for them.', 'You\'re carrying one.', 'Better than a lot of knives.', 'Don\'t I know it.']],
  ['Have a good one.', ['You too.', 'I\'ll try.', 'One what?', 'Bye now.']],
  ['Hey, buddy.', ['I\'m not your buddy.', 'Hey.', 'Buddy? Okay.', 'Do I owe you money?']],
];
const TAUNTS = [
  ['What are you looking at?', ['Nothing much, apparently.', 'A sad little man.', 'I was just wondering the same.', 'Not you. Clearly.']],
  ['Move it.', ['Make me.', 'Walk round, genius.', 'I was here first.', 'Fine. Fine!']],
  ['Boo.', ['Was that meant to scare me?', 'Very grown up.', 'Ah! ...Idiot.', 'Boo yourself.']],
  ['You smell like goat.', ['And you smell like a goat\'s backside.', 'At least the goat likes me.', 'I\'ll take that as a compliment.', 'That\'s my aftershave.']],
  ['Get lost.', ['I live here. You get lost.', 'I\'ve been lost for years.', 'Charming.', 'You first.']],
  ['Nice face. Did it hurt?', ['Not as much as yours will.', 'You\'re one to talk.', 'Every morning.', 'Wow. Original.']],
  ['You call that a haircut?', ['I call it free.', 'My wife did it. Say it to her.', 'Better than that hat.', 'I didn\'t ask you.']],
  ['My dog dresses better than you.', ['Then I\'ll talk to your dog.', 'Your dog has more sense than you.', 'Lucky dog.', 'You have a dog? Who\'d live with you?']],
  ['Out of my way, peasant.', ['Peasant? Who talks like that?', 'Your majesty. Get stuffed.', 'Pfft.', 'Peasant with a knife, friend.']],
  ['Did your mother drop you?', ['Did yours raise you? Doesn\'t look like it.', 'Twice. On purpose.', 'Leave my mother out of it.', 'Unbelievable.']],
  ['I\'ve seen smarter rocks.', ['Then go talk to them.', 'You probably are one.', 'Rocks don\'t carry grudges. I do.', 'Ooh. Rocks. Clever.']],
  ['You walk funny.', ['I\'ve got a bad knee and a short temper.', 'And you talk funny.', 'Walk this way. Go on.', 'Rude.']],
  ['Nobody likes you.', ['My cat likes me.', 'I know. Thanks.', 'Nobody likes you either.', 'That\'s fine. I don\'t like them.']],
  ['Go home.', ['I am home.', 'You go home.', 'Can\'t. Somebody burned it.', 'Gladly. Away from you.']],
  ['Is that your real face?', ['Is that your real gun?', 'It\'s the only one I\'ve got.', 'Keep talking.', 'Is that your real brain?']],
  ['You throw like a girl.', ['Girls throw fine. You talk like a fool.', 'I haven\'t thrown anything. Yet.', 'Want to find out?', 'Grow up.']],
  ['I bet you cry at night.', ['Every night. What\'s it to you?', 'Only when I think of your face.', 'So what if I do?', 'You don\'t know me.']],
  ['Pathetic.', ['Look in a mirror.', 'Takes one to know one.', 'Whatever you say.', 'Thank you. I try.']],
  ['You owe me money.', ['I\'ve never seen you before in my life.', 'Prove it.', 'Take it up with my lawyer. He\'s dead.', 'Join the queue.']],
  ['Shut up.', ['I didn\'t say anything!', 'You shut up.', 'Make me.', 'Fine.']],
  ['I could take you.', ['You could try.', 'Take me where? Dinner?', 'Big talk with a gun in your hand.', 'Put it down and say that.']],
  ['Your shoes are untied.', ['I\'m wearing sandals.', 'I\'m not falling for that.', 'Oh no. Anyway.', '...They are not.']],
  ['Waste of air.', ['Says the man breathing it all.', 'Then hold yours.', 'Bold words.', 'Cheers.']],
  ['Coward.', ['Alive, is what I am.', 'Coward with a pulse.', 'Brave men die young.', 'Call me what you like.']],
  ['Your town\'s a dump.', ['Then leave it.', 'It\'s our dump.', 'You\'re not helping.', 'You make it worse.']],
  ['Hey, ugly.', ['Hey, uglier.', 'That\'s not my name.', 'You talking to yourself?', 'Wow.']],
  ['I\'ve met friendlier corpses.', ['You\'d know.', 'You\'re making me want to be one.', 'Bet you made them that way.', 'Lovely.']],
  ['Smile. It might help.', ['Nothing helps.', 'You first.', 'Don\'t tell me to smile.', 'There. Happy?']],
];
const GEN_HAIL = ['Hello, stranger.', 'Peace be with you.', 'Not much happening round here.', 'You lost?', 'Mind the dogs.', 'We don\'t get many visitors.', 'Keep that gun pointed down, friend.', 'Road out east is bad. Lot of men with guns.', 'Buy anything at the trader? He robs everyone.', 'Hello hello.'];
const GEN_TAUNT = ['Excuse me?', 'Get away from me.', 'Real mature.', 'Say that again. I dare you.', 'Whatever.', 'My grandmother hits harder than you talk.', 'I am calling my cousin.', 'Your mother would be ashamed.', 'Rude.', 'Do not test me.'];
const SCARED = ['Please! I have children!', 'Don\'t shoot! Don\'t shoot!', 'Take what you want!', 'No no no no.', 'I didn\'t see anything!', 'Please, I\'m nobody!', 'Okay! Okay! Easy!', 'I\'ll go! I\'m going!', 'Not the face!', 'I have money! Some money!', 'Mama!', 'Whatever you want, mister!'];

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
  // (never the same line twice running)
  const L = rude ? TAUNTS : HAILS; let k; do k = Math.floor(Math.random() * L.length); while (L.length > 1 && k === talkTo['last' + rude]); talkTo['last' + rude] = k;
  const [me, answers] = L[k];
  const scared = c.npc?.spooked || (game.player?.weapon && !game.player.weapon.melee && game.focusHeld);
  const reply = scared ? pick(SCARED) : Math.random() < 0.8 ? pick(answers) : pick(rude ? GEN_TAUNT : GEN_HAIL);
  const d = Math.hypot(c.root.x - game.player.root.x, c.root.z - game.player.root.z);
  game.msg(`YOU: "${me.toUpperCase()}"`);
  if (game.player) say(game.player, me, 0.8, game.audio);   // (you say it too)
  c.wantHeading = Math.atan2(game.player.root.x - c.root.x, game.player.root.z - c.root.z);
  setTimeout(() => { if (!c.alive || !c.conscious) return; game.msg(`${c.npc?.name || 'THEM'}: "${reply.toUpperCase()}"`); say(c, reply, 1 - d / 30, game.audio); }, 500 + me.length * 75);
  return { reply, scared };
}
