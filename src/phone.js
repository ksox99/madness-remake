// The phone (up arrow): texts from the people you work for, the hospital, the bank. Job offers come in
// on it now and then (better money than the walk-in work, gone by tomorrow), and it's how you hear
// things: the bill after you go down, the contact cutting you off and taking you back, your gear coming
// back, the money landing. Kept in the save (C.phone: { msgs, queue, intro, nextJob })
import { GIVERS, makeOffer } from './hub.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

// who texts (the givers by their names; and the rest)
const WHO = {
  contact: 'THE CONTACT', mayor: 'MAYOR HALE', sheriff: 'SHERIFF DUNN', boss: 'BIG RAY', dealer: 'TWITCH',
  hospital: 'COUNTY GENERAL', clinic: 'FREE CLINIC', bank: 'FIRST FEDERAL', unknown: 'UNKNOWN NUMBER',
};

// ---- what they say, by the kind of message (and for some, who's saying it). {pay}, {title}, {n} filled in
const LINES = {
  // a job worth texting about: the opener before the offer card
  job: {
    contact: ['Something came across my desk with your name on it. Pays well.', 'I need someone who doesn\'t ask questions. That\'s you.', 'Priority job. Quiet, clean, and the money\'s better than usual.', 'Got a window that closes tomorrow. Interested?', 'Upstairs asked for you by name. Don\'t make me regret it.', 'This one\'s off every book I keep. Double-tap it if you\'re in.', 'Delicate. Lucrative. Short notice. Pick two, you get all three.', 'Wheels can be up within the hour. Read it and tell me.'],
    mayor: ['A matter has come up that requires a private citizen.', 'I\'d consider it a personal favor. The city would too, if it knew.', 'Discretion pays. This pays more than usual.', 'Don\'t call City Hall about this. Just read it.', 'My office has a problem and a budget. You\'re the solution.', 'Election year. I need this handled before anyone notices.', 'This message will be denied. The money won\'t.'],
    sheriff: ['Got one I can\'t touch with the badge on. You can.', 'County\'s got a problem and I\'ve got a little money for it.', 'Off the books. Pays better than my last guy. He\'s retired now.', 'Need a hand with something. Keep my name out of it.', 'You still doing favors? This one\'s worth your while.', 'Deputies can\'t know about this. Read it and delete it.', 'I\'ll look the other way. You do the rest.'],
    boss: ['Yo. Got a real one for you. Real money too.', 'You around? Got work. Pays heavy.', 'Somebody\'s been disrespecting the block. Fix it, get paid.', 'Don\'t call me, I\'ll call you. This is me calling.', 'Big money job. Don\'t make me ask twice.', 'Need somebody with no ties to me. That\'s you now.', 'Business is business. This business pays.'],
    dealer: ['yo yo yo got a thing', 'man u up? got work. good work', 'need a favor and i pay good for favors', 'cant say much on here. just read it', 'this one\'s worth it trust me', 'u still need cash? cuz i got cash', 'my guy. big opportunity. dont sleep on it'],
  },
  // after a death: the contact and the mayor won't use you
  ban: {
    contact: ['Heard you went down. I don\'t put careless people on real work. Do some small jobs around town. Show me.', 'You got yourself killed and cost me a cleanup. Until you prove otherwise, I don\'t know you.', 'Two jobs. For anyone else in town. Then we talk.', 'You\'re a liability right now. Go do small work for the locals and keep your head down.', 'My people had to scrape your gear off the ground. You\'re benched.', 'Don\'t come to me for work. Not till you\'ve shown you can stay breathing.', 'Zealous is one word for it. Reckless is mine. Prove me wrong somewhere else first.'],
    mayor: ['I can\'t have my office anywhere near someone that reckless. Not for now.', 'Word gets around. My name can\'t be attached to you until things settle.', 'Do some smaller work. Make yourself boring for a while. Then call me.', 'Our arrangement is suspended. Show some restraint and we\'ll revisit it.', 'Overzealous people make headlines. I can\'t afford headlines.', 'Please don\'t contact City Hall until you\'ve cooled off.'],
  },
  // trusted again
  unban: {
    contact: ['Heard you kept your head down. Good. Come see me.', 'You\'ve made your point. My desk is open again.', 'All right. You\'re back on the list. Don\'t make me take you off it.', 'Word is you can be careful after all. I\'ve got work when you want it.', 'Probation\'s over. Swing by the warehouse.'],
    mayor: ['Things have quieted down. My door is open again.', 'I\'m told you\'ve been discreet. That\'s all I ask. Let\'s talk.', 'Our arrangement is back on. Discretion, as always.', 'Your recent conduct has been noted. Favorably.', 'City Hall has work again, should you want it.'],
  },
  progress: ['One more job for the locals and the big people will talk to you again.', 'Halfway there. Keep it small, keep it clean.'],
  // your gear, after a death
  gear: ['My people got some of your things back. It\'s at my desk.', 'Recovered what we could. Scavengers got the rest. Come get it.', 'Your gear\'s here. Not all of it. Be glad there\'s any.', 'We went back for your stuff. Some of it made it. Warehouse, my desk.', 'Picked up what was left of your kit. It\'s waiting for you.'],
  nogear: ['We went back for your gear. Scavengers beat us to it. Nothing left.', 'Nothing to recover. Picked clean by the time we got there.', 'Sorry. Your kit\'s gone. Somebody\'s wearing it now.', 'My people found your spot. Empty. Start over.'],
  // the bill
  bill: ['You were treated in our emergency department. {pay} has been charged to your account. Get well soon.', 'Statement: trauma care, 1 night. Amount charged: {pay}. Thank you for choosing County General.', 'Your balance of {pay} has been collected. Please try to stay out of our ER.', 'Billing notice: {pay} for services rendered. Our staff wish you a speedy recovery.'],
  clinic: ['You were seen at the free clinic. Rest, fluids, and please try not to get shot again.', 'We patched you up as best we could. No charge. Come back if the bleeding starts again.', 'Free clinic visit logged. We\'re short on everything, so we did half a job. Take it easy.', 'You couldn\'t pay, so you got the basics. Get some armor before you go back out there.'],
  // a job paid
  paid: {
    contact: ['Payment\'s cleared. {pay}. Good work.', 'Clean job. {pay} wired.', 'Money\'s in. {pay}. Upstairs is pleased.', '{pay} sent. I may have more soon.'],
    mayor: ['The city thanks you. Privately. {pay}.', '{pay} has been transferred from a fund that doesn\'t exist.', 'Excellent work. {pay}, as agreed.'],
    sheriff: ['{pay} sent. You didn\'t get it from me.', 'Good work. {pay}. Keep your nose clean.', 'County owes you. Here\'s {pay} of it.'],
    boss: ['Respect. {pay} sent your way.', '{pay}. Block\'s quiet. That\'s how I like it.', 'You did good. {pay}. Stay ready.'],
    dealer: ['{pay} sent!! ur the best', 'ayyy {pay} for u my guy', 'money sent. {pay}. we good'],
  },
  deposit: ['Deposit received: {pay}. Available balance updated.', 'A deposit of {pay} has posted to your account.', 'Incoming transfer: {pay}.'],
  // a new save: the contact introducing the phone
  intro: [
    'This is a clean phone. Keep it on you. Don\'t give the number out.',
    'Jobs worth your time come in here. Better money than walking into somebody\'s office. They don\'t keep: answer by tomorrow or it goes to someone else.',
    'Your stash is in the warehouse. Anything in it stays safe. Anything on you when you die doesn\'t. Pack accordingly.',
    'Come see me at my desk when you\'re ready. I\'ve got work.',
  ],
  // an offer that went stale
  expired: ['Job\'s gone to someone else. Answer faster next time.', 'Never mind. Found somebody.', 'Window closed. Maybe next time.', 'Too slow. It\'s handled.'],
};

export class Phone {
  constructor(game) {
    this.game = game; this.open = false; this.view = null; this.t = 0;
    const css = document.createElement('style');
    css.textContent = `
#phone{position:fixed;right:36px;bottom:-560px;width:300px;height:540px;z-index:47;background:#0b0c0e;border:2px solid #2c2f35;border-radius:26px;box-shadow:0 10px 40px rgba(0,0,0,.7);font-family:"Courier New",monospace;color:#e6e1d5;transition:bottom .22s ease-out;display:flex;flex-direction:column;overflow:hidden}
#phone.on{bottom:36px}
#phone .bar{display:flex;justify-content:space-between;padding:12px 18px 6px;font-size:11px;color:#9a958a;letter-spacing:2px}
#phone .hd{padding:6px 16px 10px;border-bottom:1px solid #22252a;font-size:13px;letter-spacing:4px;color:#d4a017;display:flex;align-items:center;gap:10px}
#phone .hd button{background:none;border:1px solid #3a3d44;color:#c8c3b8;font:inherit;font-size:11px;padding:2px 8px;cursor:pointer}
#phone .body{flex:1;overflow:auto;padding:8px 12px}
#phone .th{padding:10px 6px;border-bottom:1px solid #1a1c20;cursor:pointer}
#phone .th.sel{background:#3a3220;box-shadow:inset 4px 0 0 #d4a017,0 0 0 1px #d4a01788}
#phone .th.sel b,#phone .th.sel p{color:#ffe08a}
#phone .card button.sel:not(:disabled){background:#2a5a34;border-color:#6ad08a;color:#fff}
#phone .th b{font-weight:normal;letter-spacing:2px;font-size:12px}
#phone .th p{margin:4px 0 0;font-size:11px;color:#8a857a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#phone .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#4ad66a;margin-right:6px}
#phone .bub{background:#1c1f24;border-radius:12px;padding:8px 11px;margin:8px 30px 0 0;font-size:12px;line-height:1.4}
#phone .when{font-size:9px;color:#6a665e;margin-top:3px;letter-spacing:1px}
#phone .card{border:1px solid #3a3d44;border-radius:10px;padding:9px 11px;margin:8px 10px 0 0;font-size:11px;line-height:1.4}
#phone .card b{color:#d4a017;letter-spacing:2px;font-weight:normal}
#phone .card .pay{float:right;color:#7ec07a}
#phone .card button{margin-top:8px;width:100%;background:#1e3a24;border:1px solid #3a7a4a;color:#cfe8d4;font:inherit;font-size:11px;letter-spacing:2px;padding:6px;cursor:pointer}
#phone .card button:disabled{background:#1a1c20;border-color:#2c2f35;color:#5a5650;cursor:default}
#phone .ft{padding:8px;text-align:center;font-size:10px;color:#5a5650;letter-spacing:2px;border-top:1px solid #1a1c20}
#phonebadge{position:fixed;right:22px;top:300px;z-index:20;font-family:"Courier New",monospace;font-size:11px;letter-spacing:2px;color:#4ad66a;background:rgba(10,12,14,.8);border:1px solid #2a5a34;padding:5px 9px;display:none}
#phonebadge.buzz{animation:phbuzz .12s linear 6}
@keyframes phbuzz{0%{transform:translateX(-2px)}50%{transform:translateX(2px)}100%{transform:translateX(0)}}`;
    document.head.appendChild(css);
    this.el = document.createElement('div'); this.el.id = 'phone'; document.body.appendChild(this.el);
    this.badge = document.createElement('div'); this.badge.id = 'phonebadge'; document.body.appendChild(this.badge);
  }
  get C() { return this.game.career; }
  get P() { const C = this.C; if (!C || C.temp) return null; return C.phone || (C.phone = { msgs: [], queue: [], intro: false, nextJob: 0 }); }

  // ---- sending: a line of a kind (from someone), now or after a delay (seconds, real time)
  line(kind, who) { const L = LINES[kind]; return Array.isArray(L) ? pick(L) : pick(L[who] || L.contact || Object.values(L)[0]); }
  text(from, body, o = {}) {
    const P = this.P; if (!P) return;
    const m = { id: Math.random().toString(36).slice(2, 9), from, body, day: this.C.day, time: this.C.time, read: false, ...o };
    if (o.delay) { delete m.delay; P.queue.push({ at: this.t + o.delay, m }); return; }
    P.msgs.push(m); if (P.msgs.length > 80) P.msgs.splice(0, P.msgs.length - 80);
    this.buzz(from);
    if (this.open) this.render();
  }
  send(kind, who, vars = {}, o = {}) { this.text(who, fill(this.line(kind, who), vars), o); }
  buzz(from) {
    const g = this.game, A = g.audio, c = A?.ctx;
    if (c && A.master) {   // (two short buzzes: a motor under the desk)
      const t = c.currentTime, o = c.createOscillator(), gn = c.createGain(); o.type = 'square'; o.frequency.value = 150; gn.gain.value = 0;
      for (const s of [0, 0.32]) { gn.gain.setValueAtTime(0, t + s); gn.gain.linearRampToValueAtTime(0.018, t + s + 0.02); gn.gain.setValueAtTime(0.018, t + s + 0.2); gn.gain.linearRampToValueAtTime(0, t + s + 0.23); }
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; o.connect(lp); lp.connect(gn); gn.connect(A.master); o.start(t); o.stop(t + 0.7);
    }
    if (!this.open) { const now = performance.now(); if (now - (this._toast || 0) > 2500) g.msg(`NEW TEXT · ${WHO[from] || from} · ↑ PHONE`, 3); this._toast = now; this.badge.classList.remove('buzz'); void this.badge.offsetWidth; this.badge.classList.add('buzz'); }
    this.updateBadge();
  }
  updateBadge() {
    const P = this.P, n = P ? P.msgs.filter(m => !m.read).length : 0, g = this.game;
    this.badge.style.display = n && g.running && g.env?.open && !this.open ? 'block' : 'none';
    this.badge.textContent = `↑ PHONE · ${n} NEW`;
  }

  // ---- every frame: queued texts arriving, job texts now and then (at home, between jobs)
  update(dt) {
    const g = this.game, P = this.P; if (!P || !g.running || !g.env?.open) { this.badge.style.display = 'none'; return; }
    { const now = performance.now() / 1000; this.t += Math.min(1, Math.max(0, now - (this._last ?? now))); this._last = now; }   // (wall-clock time: frames can be slow)
    for (const q of P.queue.slice()) if (q.at <= this.t || q.at > this.t + 600) { P.queue.splice(P.queue.indexOf(q), 1); P.msgs.push(q.m); this.buzz(q.m.from); if (this.open) this.render(); }
    // (old offers die the next day)
    for (const m of P.msgs) if (m.job && !m.job.taken && !m.job.gone && m.job.day < this.C.day) { m.job.gone = true; }
    // a job worth a text: every few minutes, at home with nothing on, from somebody who'll still use you
    const C = this.C, home = !g.mission && g.env.town?.places?.warehouse;
    // (one offer at a time: none while one's still open, until it's taken and done, turned down, or gone stale)
    const opens = P.msgs.filter(m => m.job && !m.job.taken && !m.job.gone);
    for (let i = 0; i < opens.length - 1; i++) opens[i].job.gone = true;   // (an old save with a pile of them: the newest stands)
    const open = opens.length > 0;
    if (home && !C.job && !open && P.intro && !g.over) {
      if (!P.nextJob || P.nextJob > this.t + 900) P.nextJob = this.t + 90 + Math.random() * 120;
      if (this.t > P.nextJob) {
        P.nextJob = this.t + 180 + Math.random() * 240;
        const who = pick(Object.keys(GIVERS).filter(k => !(C.benched > 0 && (k === 'contact' || k === 'mayor'))));
        const o = makeOffer(who, C); o.pay = Math.round(o.pay * 1.5 / 50) * 50; o.day = C.day; o.phone = true;
        if (o.type !== 'war') this.send('job', who, {}, { job: o });
      }
    }
    this.updateBadge();
  }

  // ---- hooks: what the rest of the game tells it
  newSave() {   // (the first time home on a save: the contact's texts about the phone)
    const P = this.P; if (!P || P.intro) return; P.intro = true;
    LINES.intro.forEach((s, i) => this.text('contact', s, { delay: 5 + i * 3.5 }));
    setTimeout(() => this.game.msg('YOUR PHONE IS BUZZING · PRESS ↑ (UP ARROW) TO READ IT', 6), 6500);
  }
  died(paid, bill, kept, nothing) {
    if (paid) this.send('bill', 'hospital', { pay: money(bill) }, { delay: 4 }); else this.send('clinic', 'clinic', {}, { delay: 4 });
    this.send('ban', 'contact', {}, { delay: 10 }); this.send('ban', 'mayor', {}, { delay: 16 });
    if (!nothing) this.send(kept ? 'gear' : 'nogear', 'contact', {}, { delay: 24 });
    for (const m of this.P?.msgs || []) if (m.job && !m.job.taken) m.job.gone = true;
  }
  trusted(left) {
    if (left > 0) { this.send('progress', 'contact', { n: left }); return; }
    this.send('unban', 'contact', {}, { delay: 3 }); this.send('unban', 'mayor', {}, { delay: 9 });
  }
  paid(job) {
    if (!job) return;
    this.send('paid', job.giver, { pay: money(job.pay) }, { delay: 3 });
    this.send('deposit', 'bank', { pay: money(job.pay) }, { delay: 6 });
  }

  // ---- the screen
  show() { if (this.open) return; if (!this.P) return; this.open = true; this.view = null; this.sel = 0; this.el.classList.add('on'); this.tone('wake'); this.render(); this.updateBadge(); }
  close() {
    if (!this.open) return; this.open = false; this.el.classList.remove('on'); this.tone('sleep');
    const g = this.game; g.mouseDown = false; if (g.running && !g.paused) g.regainMouse(); this.updateBadge();
  }
  // the keys (the phone's run off the arrows, not the mouse): in the list ↑↓ pick a thread, → or
  // ENTER open it, ← or ESC put it away; in a thread ↑↓ scroll, → or ENTER take the latest job on
  // offer, ← back to the list. Returns false when the phone should go away
  key(k) {
    const P = this.P; if (!P) return false;
    if (!this.view) {
      const n = new Set(P.msgs.map(m => m.from)).size;
      if (k === 'arrowup') { this.tone(this.sel > 0 ? 'nav' : 'deny'); this.sel = Math.max(0, (this.sel || 0) - 1); this.tick(); }
      else if (k === 'arrowdown') { this.tone((this.sel || 0) < n - 1 ? 'nav' : 'deny'); this.sel = Math.min(n - 1, (this.sel || 0) + 1); this.tick(); }
      else if (k === 'arrowright' || k === 'enter') { const t = this.el.querySelector('.th.sel'); if (t) { this.tone('open'); this.view = t.dataset.from; this.tick(); } else this.tone('deny'); }
      else if (k === 'arrowleft' || k === 'escape') return false;
      return true;
    }
    const body = this.el.querySelector('.body');
    if (k === 'arrowup' && body) { body.scrollTop -= 60; this.tone('nav'); }
    else if (k === 'arrowdown' && body) { body.scrollTop += 60; this.tone('nav'); }
    else if (k === 'backspace' || k === 'delete') { const b = [...this.el.querySelectorAll('[data-deny]')].pop(); if (b) b.click(); else this.tone('deny'); }
    else if (k === 'arrowright' || k === 'enter') { const b = this.el.querySelector('[data-job].sel'); if (b) { this.tone('pick'); b.click(); } else this.tone('deny'); }
    else if (k === 'arrowleft' || k === 'escape') { this.tone('back'); this.view = null; this.tick(); }
    return true;
  }
  tick() { this.render(); }
  tone(k) { this.game.audio.phoneTone?.(k); }
  render() {
    const P = this.P, g = this.game, C = this.C; if (!P) return;
    const d = new Date(), clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;   // (the same clock as the bodycam's stamp)
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    let html = `<div class="bar"><span>${clock}</span><span>BLEEDCELL ▂▄▆</span><span>DAY ${C.day}</span></div>`;
    if (!this.view) {
      // threads: one per sender, newest first
      const by = new Map(); for (const m of P.msgs) by.set(m.from, m);
      const list = [...by.values()].sort((a, b) => P.msgs.indexOf(b) - P.msgs.indexOf(a));
      html += `<div class="hd">MESSAGES</div><div class="body">`;
      if (!list.length) html += '<div class="th"><p>No messages.</p></div>';
      for (const m of list) { const un = P.msgs.some(q => q.from === m.from && !q.read); html += `<div class="th" data-from="${m.from}"><b>${un ? '<span class="dot"></span>' : ''}${WHO[m.from] || m.from}</b><p>${esc(m.job ? '[JOB] ' + m.body : m.body)}</p></div>`; }
      html += '</div>';
    } else {
      const ms = P.msgs.filter(m => m.from === this.view);
      html += `<div class="hd"><button data-back>‹</button>${WHO[this.view] || this.view}</div><div class="body">`;
      for (const m of ms) {
        m.read = true;
        html += `<div class="bub">${esc(m.body)}<div class="when">DAY ${m.day}</div></div>`;
        if (m.job) {
          const o = m.job, st = o.taken ? 'TAKEN' : o.declined ? 'DECLINED' : o.gone ? 'GONE' : C.job ? 'FINISH YOUR CURRENT JOB FIRST' : g.mission ? 'GET HOME FIRST' : null;
          html += `<div class="card"><b>${o.title}</b><span class="pay">${money(o.pay)}</span><br>${esc(o.text)}<br><span style="color:#6a665e">${o.how}</span><button data-job="${m.id}" ${st ? 'disabled' : ''}>${st || 'ACCEPT'}</button>${!o.taken && !o.gone ? `<button data-deny="${m.id}">DECLINE</button>` : ''}</div>`;
        }
      }
      html += '</div>';
    }
    html += `<div class="ft">${this.view ? '↑↓ SCROLL · → / ENTER ACCEPT · BACKSPACE DECLINE · ← BACK' : '↑↓ PICK · → / ENTER OPEN · ← / ESC PUT IT AWAY'}</div>`;
    this.el.innerHTML = html;
    const ths = this.el.querySelectorAll('[data-from]'); this.sel = Math.max(0, Math.min(ths.length - 1, this.sel || 0)); ths[this.sel]?.classList.add('sel'); ths[this.sel]?.scrollIntoView({ block: 'nearest' });
    const jb = [...this.el.querySelectorAll('[data-job]')].filter(b => !b.disabled); jb[jb.length - 1]?.classList.add('sel');
    for (const e of ths) e.onclick = () => { this.view = e.dataset.from; this.render(); };
    const bk = this.el.querySelector('[data-back]'); if (bk) bk.onclick = () => { this.view = null; this.render(); };
    for (const e of this.el.querySelectorAll('[data-deny]')) e.onclick = () => {
      const m = P.msgs.find(q => q.id === e.dataset.deny); if (!m || m.job.taken) return;
      m.job.gone = true; m.job.declined = true; P.nextJob = this.t + 120 + Math.random() * 180; this.tone('back'); this.render();
    };
    for (const e of this.el.querySelectorAll('[data-job]')) e.onclick = () => {
      const m = P.msgs.find(q => q.id === e.dataset.job); if (!m || C.job || g.mission) return;
      m.job.taken = true; g.hub.accept(m.job); this.render();
    };
    const body = this.el.querySelector('.body'); if (body && this.view) body.scrollTop = body.scrollHeight;
    this.updateBadge();
  }
}
