// The commentary booth: two commentators, like a real broadcast, named after the voices
// picked in the lobby.
//   Speaker 0 calls the action: overtakes, power-ups, the finish.
//   Speaker 1 sits alongside: reactions, banter, the drink stakes.
// Race events become lines (lines.js), each with a mood and an energy level that sets how fast
// it's said (delivery.js). Lines are queued by priority and dropped when stale, so the booth
// keeps up with the race instead of reading old news. While one line plays the next is
// already being fetched, and the big ones (the start, the winner) are fetched ahead of time.
// Voices are Kitten TTS, on this computer or another one. Every line is also shown as a caption.
// Optionally a local AI model writes some of the banter, moods and all.
import { POWERS } from '../powers.js';
import { KittenEngine, stopAudio } from './voices.js';
import { BanterEngine } from './banter.js';
import { LINES, REACT, POWER_LINES, POWER_MISS, POWER_ANY, GAP, SHARED } from './lines.js';
import { deliver, paceOf, readAi, SPEEDS } from './delivery.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const NTH = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
export const words = (n) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'][n] ?? String(n);
const LATE = 1600; // ms after a line's moment that it may still start

// What the AI is shown so it gets the idea. A few at a time, so it doesn't just repeat them.
const SHOWN = [
  ['Leader: Ana, 1 metre ahead of Theo. Last: Jules.', "[nervous] [fast] One metre in it! Ana, don't look back, whatever you do."],
  ['Leader: Theo, 9 metres ahead of Ana. Last: Jules, who drinks if it stays like this.', '[joyful] [normal] Jules has gone for the scenic route. <laugh> Very brave, with a drink on it.'],
  ['Holding a power-up: Ana has Homing Missile.', '[excited] [rapid] Ana\'s got a missile and nobody\'s (((noticed)))!'],
  ['Leader: Jules, 4 metres ahead of Ana. Race 80% done.', '[surprised] [fast] Hang on, Jules is actually going to do this?'],
  ['Leader: Ana, 12 metres ahead of Jules.', "[contemplative] [normal] You know what, I think Ana's been practising. That's not normal."],
  ['Last: Theo, who drinks if it stays like this. Tonight: Theo has had 4 drinks.', '[tender] [slow] Oh, Theo. <sigh> Somebody get Theo a sandwich.'],
  ['Holding a power-up: Jules has Glue Blob.', "[nervous] [normal] Jules is just sitting on that glue. I don't trust it one bit."],
];

export class Commentator {
  constructor({ onCaption, onStatus, onAiStatus, onTalk } = {}) {
    this.enabled = true;
    this.voiceNames = ['', '']; // which voice each one uses
    this.names = ['Jasper', 'Bruno']; // and so what they're called
    this.ai = false;
    this.queue = [];
    this.current = null;
    this.onCaption = onCaption || (() => {});
    this.onStatus = onStatus || (() => {}); this.onAiStatus = onAiStatus || (() => {}); this.onTalk = onTalk || (() => {});
    this.lastSaid = 0;
    this.recent = new Map(); this.bags = new Map(); this.warmed = new Map(); this.aiSaid = [];
    this.aiBusy = false; this.aiAt = 0; this.mateAt = 0;
  }

  // ---------------- voices ----------------
  // The booth always speaks with Kitten TTS. The engine is created once and kept.
  get engine() { return this._engine ||= new KittenEngine(this.onStatus); }
  // and the AI that writes some of the banter, if there is one
  get banter() { if (!this._banter) { this._banter = new BanterEngine(this.onAiStatus); this._banter.hello = () => this.brief('Introduce the next race to the party.', 'Track: Outback, about to start.'); } return this._banter; }

  // ---------------- queue ----------------
  // text can carry delivery marks and {names}; vars fills them in
  say(text, prio = 1, ttl = 4, { speaker = 0, energy = 0.5, mood = '', pace = 0, vars = {} } = {}) {
    if (!this.enabled || !text) return null;
    const line = this.make(text, speaker, vars, mood), item = { ...line, prio, until: performance.now() + ttl * 1000, speaker, pace: pace || paceOf(energy) };
    this.queue.push(item);
    if (this.current && prio >= 3 && this.current.prio < 3) this.interrupt();
    if (this.current) this.fetchNext(); else this.pump();
    return item;
  }
  make(text, speaker, vars, mood) { return deliver(text, { me: this.names[speaker], mate: this.names[1 - speaker], ...vars }, mood); }

  // every variant gets a turn before any comes round again
  choose(key, list) { let bag = this.bags.get(key); if (!bag?.length) { const last = this.bags.get(key + '!'); bag = list.map((v, i) => i).sort(() => Math.random() - 0.5); if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop()); this.bags.set(key, bag); } const i = bag.pop(); this.bags.set(key + '!', i); return list[i]; }
  // a variant as [speaker, text] pairs
  parts(L, v) { return Array.isArray(v) ? v : [[L.s, v]]; }

  line(kind, vars = {}, prio = 1, ttl = 4) {
    const L = LINES[kind]; if (!L || !this.enabled) return false;
    // some calls are rationed per marble, chatty ones across the whole race
    const k = SHARED.has(kind) ? kind : kind + (vars.a || '');
    const last = this.recent.get(k) || -1e9, now = performance.now();
    if (now - last < (GAP[kind] ?? 0) * 1000) return false;
    this.recent.set(k, now);
    const early = kind + JSON.stringify(vars), v = this.warmed.get(early) ?? this.choose(kind, L.v); this.warmed.delete(early);
    // a little exchange plays in order, as one block
    this.parts(L, v).forEach(([speaker, text], i) => this.say(text, prio - i * 0.01, ttl + i * 4, { speaker, energy: L.e, mood: L.m, vars }));
    if (REACT[kind] && !Array.isArray(v) && Math.random() < (this.mateDue() ? 0.9 : 0.4)) this.say(this.choose('re' + kind, REACT[kind]), prio - 0.05, ttl + 2, { speaker: 1, energy: L.e * 0.75, vars });
    return true;
  }
  // Something that's about to be needed: choose it now and have it ready, so it lands on the beat
  warm(kind, vars = {}) {
    const L = LINES[kind], early = kind + JSON.stringify(vars), E = this.engine; if (!L || !this.enabled || !E.ready || this.warmed.has(early)) return;
    const v = this.choose(kind, L.v); this.warmed.set(early, v); if (this.warmed.size > 30) this.warmed.delete(this.warmed.keys().next().value);
    for (const [speaker, text] of this.parts(L, v)) this.fetch({ ...this.make(text, speaker, vars, L.m), speaker, pace: paceOf(L.e) }).catch(() => {});
  }

  power(key, vars, prio = 1.6) {
    const list = vars.miss ? POWER_MISS : POWER_LINES[key] || POWER_ANY; vars = { ...vars, power: POWERS[key].name };
    this.say(this.choose(vars.miss ? 'miss' : 'power' + key, list), prio, 3.5, { speaker: 0, energy: 0.9, mood: vars.miss ? '' : 'excited', vars });
    if (!vars.miss && vars.t && vars.t !== 'everyone' && Math.random() < 0.35) this.say(this.choose('repower', REACT.power), prio - 0.05, 5, { speaker: 1, energy: 0.65, vars });
  }

  // ---------------- on air ----------------
  fetch(item) { return this.engine.prepare(item, this.voiceNames[item.speaker], item.speaker, item.pace); }
  // the best line still worth saying. If the voice computer is slow, skip what would arrive too late.
  next() {
    const now = performance.now(), E = this.engine; this.queue = this.queue.filter((q) => q.until > now && (q.prio >= 2 || !E.ready || q.sound || now + E.wait(q) < q.until + LATE)); this.queue.sort((a, b) => b.prio - a.prio); return this.queue[0];
  }
  fetchNext() { if (!this.engine.ready) return; const q = this.next(); if (q && !q.sound && !this.queue.some((x) => x.asked && !x.sound)) { q.asked = true; this.fetch(q).then((b) => { q.sound = b; }, () => { q.asked = false; }); } }

  async pump() {
    if (!this.enabled || this.current) return;
    const item = this.next(); if (!item) return; this.queue.shift();
    this.current = item; this.lastSaid = performance.now(); if (item.speaker) this.mateAt = this.lastSaid;
    let sound = item.sound || null; if (!sound && this.engine.ready) { try { sound = await this.fetch(item); } catch { /* no voices: the caption still shows the line */ } }
    if (this.current !== item) return; // something bigger happened
    const t = performance.now(), late = t > item.until + LATE && item.prio < 3;
    if (!late) {
      const secs = sound ? sound.duration : Math.min(4.2, 0.9 + item.text.length * 0.042);
      this.onCaption(item.text, this.names[item.speaker], item.speaker, secs); this.fetchNext();
      if (sound) { this.onTalk(true); try { await this.engine.play(sound, item.speaker); } catch { sound = null; } }
      // with nobody speaking, leave the caption up long enough to read
      if (!sound) await new Promise((r) => { item.skip = r; setTimeout(r, Math.min(4200, 900 + item.text.length * 42) - (performance.now() - t)); });
    }
    if (this.current !== item) return;
    this.current = null; this.lastSaid = performance.now(); setTimeout(() => { if (!this.current && !this.queue.length) this.onTalk(false); this.pump(); }, late ? 0 : 70);
  }

  interrupt() { stopAudio(); this.current?.skip?.(); this.current = null; }
  // it's a double act: the caller doesn't get to go on and on
  mateDue() { return this.enabled && performance.now() - this.mateAt > 10000; }
  quietFor() { return this.current ? 0 : (performance.now() - this.lastSaid) / 1000; }
  stop() { this.queue = []; this.interrupt(); this.onTalk(false); this.onCaption(''); }

  // ---------------- local AI banter ----------------
  // facts: a few short lines about what's going on
  brief(task, facts) {
    const [boss, me] = this.names, shown = [...SHOWN].sort(() => Math.random() - 0.5).slice(0, 3), avoid = this.aiSaid.slice(-3);
    return [
      { role: 'system', content: `You are ${me}, co-commentator on a marble race at a house party, live on air next to ${boss}, who calls the race. You're quick, warm and cheeky, like the funny one on a darts or football broadcast. Last place has to drink.

Say ONE thing, the way people really talk: 6 to 18 words, contractions, half sentences are fine. Pick one thing from the facts and react to it. Use a name. Don't list the facts, don't explain, don't narrate like a storybook. Tease the marbles and the drinking, never anyone's looks, body or life. Nothing crude.

Start with a mood and a speed in square brackets, then the line:
[mood] [speed] What you say.
Moods: excited, joyful, surprised, nervous, contemplative, tender, stern, sad, angry, mundane.
Speeds: slow, normal, fast, rapid. Use fast or rapid when it's exciting.
If it fits, add one sound: <laugh> <giggle> <gasp> <sigh> <scoff>. If one word needs punch, write it like (((this))).
Match the mood to what's happening, and change it from line to line. No emojis, no hashtags, nothing else.` },
      ...shown.flatMap(([f, l]) => [{ role: 'user', content: f }, { role: 'assistant', content: l }]),
      { role: 'user', content: `${task}\n${facts}${avoid.length ? `\nAlready said, so say something different: ${avoid.join(' / ')}` : ''}` },
    ];
  }
  // a busy race leaves no quiet moments, so the AI gets a word in every so often anyway
  aiDue() { return this.ai && this.enabled && !this.aiBusy && this.banter.ready && performance.now() - this.aiAt > 15000; }
  async aiLine(task, facts, prio = 0.5, ttl = 6) {
    if (!this.ai || this.aiBusy || !this.enabled || !this.banter.ready) return false;
    this.aiBusy = true; this.aiAt = performance.now();
    try {
      const said = readAi(await this.banter.line(this.brief(task, facts))); if (!said) return false;
      if (this.aiSaid.includes(this.make(said.line, 1, {}, '').text)) return false; // small models like to repeat themselves
      const item = this.say(said.line, prio, ttl, { speaker: 1, mood: said.mood, pace: SPEEDS[said.speed] }); if (item) { this.aiSaid.push(item.text); this.aiSaid = this.aiSaid.slice(-6); }
      return !!item;
    } catch (e) {
      return false;
    } finally { this.aiBusy = false; }
  }
}
