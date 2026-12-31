// Commentary voices. The only voice engine is Kitten TTS, a text-to-speech model. It can run on
// this computer or on another one on the network (see reach.js): the service that comes with the
// game (server/kitten.py), Kitten's own server, or anything else with an OpenAI-style
// /v1/audio/speech address. No voices, no problem: the booth shows captions.
//
// Kitten TTS 2 can act (see delivery.js) but has only one speed; older ones are the other way
// round. The booth uses whatever there is and does the rest itself (see speech.js).
import { Reach, short } from './reach.js';
import { tighten, faster, output } from './speech.js';
import { plain } from './delivery.js';

// The first version's voices only had codes; these are the names they were given later.
export const KITTEN_VOICES = [
  ['expr-voice-2-m', 'Jasper'], ['expr-voice-3-m', 'Bruno'], ['expr-voice-4-m', 'Hugo'], ['expr-voice-5-m', 'Leo'],
  ['expr-voice-2-f', 'Bella'], ['expr-voice-3-f', 'Luna'], ['expr-voice-4-f', 'Rosie'], ['expr-voice-5-f', 'Kiki'],
];
const NAMED = [['Jasper', 'Bruno', 'Hugo', 'Leo', 'Bella', 'Luna', 'Rosie', 'Kiki'], ['Felix', 'Marcus', 'Oscar', 'Reed', 'Amber', 'Clara', 'Ivy', 'Nora']];
// Kitten TTS 2 has over a hundred. These sound most at home behind a microphone.
export const GOOD_FOR_THIS = ['Marcus', 'Dante', 'Claire', 'Martha'];
const ONLY_IN_2 = /^(dolores|victor|willow|reginald|maeve|walter|sable|saoirse)$/i;
export const DEFAULT_VOICES = { kitten: ['expr-voice-2-m', 'expr-voice-3-m'] };

let actx = null;
function audioCtx() { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; }

let currentSrc = null;
export function stopAudio() { try { currentSrc?.stop(); } catch {} currentSrc = null; }
function playBuffer(buf, speaker) {
  return new Promise((resolve) => {
    const ctx = audioCtx();
    const src = ctx.createBufferSource();
    currentSrc = src;
    src.buffer = buf;
    src.connect(output(ctx, speaker));
    src.onended = () => resolve();
    src.start();
    // safety net in case onended never fires
    setTimeout(resolve, buf.duration * 1000 + 400);
  });
}

// small cache so repeated calls ("And they're off!") don't re-synthesise
class Cache {
  constructor(n = 80) { this.n = n; this.map = new Map(); }
  get(k) { const v = this.map.get(k); if (v) { this.map.delete(k); this.map.set(k, v); } return v; }
  set(k, v) { this.map.set(k, v); if (this.map.size > this.n) this.map.delete(this.map.keys().next().value); }
}

// said once when connecting, to see that it works and how long a line takes
const TRY = 'And they are away, down the first straight and into the bend.';
const SHARE = 'On that computer, start it with: python server/kitten.py --share';
export class KittenEngine extends Reach {
  // onStatus(text): one line for the lobby. onVoices(): the list of voices changed.
  constructor(onStatus) {
    super(onStatus, {
      what: 'Kitten TTS', route: 'api/voice', home: ['http://127.0.0.1:8190', 'http://127.0.0.1:8000'], ports: [8190, 8005, 8000], tail: /\/(tts|health|docs|v1(\/(voices|models|audio(\/(speech|voices))?))?)?\/?$/, knock: '/health', // the game's own port, then the usual ones for other Kitten servers
      idle: '🔇 Captions only. To hear the booth, run Kitten TTS on this computer or another one, then press Connect voices.', again: '🔌 Press Connect voices to hear the booth. Your browser wants a yes from you first.',
      words: {
        odd: (name, why) => `Something answered on ${name}, but it isn’t a Kitten TTS server the booth can use (${why}). Check the port.`,
        shut: (name) => `Found a server on ${name}, but it doesn’t let web pages use it (CORS). Kitten’s own server is like that. On that computer, also run the game’s helper, which passes it on: python server/kitten.py --share --from 8000`,
        none: (served) => `Kitten TTS isn’t running on this computer${served ? ', so the booth shows captions only. Start it with start.bat' : '. Start it with: python server/kitten.py'}, or choose another computer.`, share: SHARE,
        lost: 'Lost the voice computer. Captions for now, and it’ll pick up again when it’s back.', back: 'The voice computer is back.',
      },
    });
    this.kind = 'kitten'; this.onVoices = () => {}; this.cache = new Cache(); this.busy = new Map(); this.voices = KITTEN_VOICES;
    this.tempo = 1; this.act = null; this.each = 0; // act: true or false once somebody has chosen; null to go by the server
  }
  async connect(address, opts) { const link = await this.seek(address, opts); if (link) this.use(link); return !!link; }
  use(link) {
    this.link = link; this.fails = 0; this.down = false; this.voices = link.voices; this.each = 0; this.cache = new Cache(); this.busy = new Map(); this.onVoices();
    this.hello(); this.rehearse(link);
  }
  get acts() { return !!this.link && (this.act ?? this.link.rich); }
  hello(s) {
    const L = this.link, at = this.address ? ` (${short(L.base)})` : '', who = L.rich ? 'Kitten TTS 2' : 'Kitten voices', n = s < 0.95 ? s.toFixed(1) : s < 9.5 ? String(Math.round(s * 2) / 2) : Math.round(s);
    if (s > 3.4) this.onStatus(`⚠️ ${who} connected${at}, but a line takes about ${n} seconds, so the booth will skip the quick calls. It’s faster on a computer with a graphics card.`);
    else this.onStatus(`✅ ${who} connected${at}${this.acts ? ', with expression' : ''}.${s ? ` About ${n} second${n === '1' ? '' : 's'} a line.` : ''}`);
  }
  async rehearse(L) {
    try {
      for (let i = L.took > 0 && L.took < 2500 ? 2 : 0; i < 2; i++) { const t = performance.now(), r = await this.request(L, this.pair()[0], TRY, 1, 60000); if (!r.ok) throw new Error(String(this.json(r)?.error?.message || this.json(r)?.error || `it said ${r.status}`).slice(0, 140)); L.took = performance.now() - t; if (L.took < 2500) break; } // the first one may include loading the model
      if (L !== this.link || this.down) return; this.each = L.took / (TRY.length + 20); this.hello(L.took / 1000);
    } catch (e) { if (L === this.link && !this.down) this.onStatus(`⚠️ Found Kitten TTS, but it couldn’t say a line (${e.name === 'AbortError' ? 'it took too long' : e.message}). Captions still show.`); }
  }
  // is that a Kitten server, and which sort?
  async probe(base, signal, extend = () => {}) {
    const go = (path, body) => { if (signal?.aborted) throw new Error('timeout'); return this.call(base, path, body, 60000, { signal }); }, json = (r) => this.json(r);
    const h = await go('/health'), info = h.ok ? json(h) : null; extend();
    if (info?.engine === 'kitten-tts') return { base, kind: 'game', voices: this.label(info.voices), rich: !!info.expression, steady: info.speed === false };
    // something else is there. What voices has it got?
    const own = !!info && 'backend' in info && 'sample_rate' in info, get = async (path) => { try { const r = await go(path); return r.ok ? json(r) : null; } catch { return null; } };
    let list = null, official = own; for (const path of own ? ['/v1/voices'] : ['/v1/audio/voices', '/v1/voices']) { const j = await get(path), l = Array.isArray(j) ? j : j?.voices || j?.data; if (Array.isArray(l) && l.length) { list = this.label(l); official ||= l[0]?.object === 'audio.voice'; break; } }
    let two = official; if (!two && list?.filter((v) => ONLY_IN_2.test(v[1])).length > 1) { const m = await get('/v1/models'); two = !/nano|pico|mini/i.test(JSON.stringify(m?.data || m || '')); } // the small ones have the names but can't act
    // then try the usual ways of asking for speech
    let last = null;
    for (const kind of official ? ['official', 'openai'] : ['openai', 'official']) for (const voices of list ? [list] : [KITTEN_VOICES, ...NAMED.map((l) => l.map((n) => [n, n]))]) {
      const L = { base, kind, voices, rich: two || kind === 'official', steady: kind === 'official' }, t = performance.now();
      try { const r = await this.request(L, voices[0][0], TRY, 1, 60000, signal); if (r.ok && r.data.byteLength > 400 && !/json|html/.test(r.type)) return { ...L, took: performance.now() - t }; last = r.status; } catch (e) { last = e.message; if (signal?.aborted) break; }
    }
    throw Object.assign(new Error(String(last)), { found: true });
  }
  request(L, voice, text, speed, ms, signal) {
    if (L.kind === 'game') return this.call(L.base, '/tts', { text, voice, speed }, ms, { json: false, signal });
    if (L.kind === 'official') return this.call(L.base, '/v1/audio/speech', { model: 'kitten-tts-2-latest', input: text, voice, response_format: 'wav', mode: 'expressive', stream: false }, ms, { signal });
    return this.call(L.base, '/v1/audio/speech', { model: 'kitten-tts', input: text, voice, response_format: 'wav', speed }, ms, { signal });
  }
  label(list) {
    const known = new Map(KITTEN_VOICES), out = (Array.isArray(list) ? list : []).map((v) => (typeof v === 'string' ? [v, known.get(v) || v] : Array.isArray(v) ? v : [v?.id || v?.voice_id || v?.name, v?.name || v?.id || v?.voice_id])).filter((v) => typeof v[0] === 'string' && v[0]).map(([a, b]) => [a, String(b)]).slice(0, 300);
    return out.length ? out : KITTEN_VOICES;
  }
  // the two voices to use, given what was chosen before
  pair(saved = []) {
    const have = this.voices.map((v) => v[0]), named = (n) => this.voices.find((v) => v[1] === n)?.[0], good = this.link?.rich ? GOOD_FOR_THIS.map(named).filter(Boolean) : [], men = have.filter((n) => /-m$/.test(n) || NAMED.some((l) => l.slice(0, 4).includes(n)));
    const d = good.length > 1 ? good : men.length > 1 ? men : have; return [0, 1].map((i) => (have.includes(saved[i]) ? saved[i] : d[i] || have[0]));
  }

  // ---------------- speaking ----------------
  // roughly how long this line will take to arrive, in ms
  wait(line) { return this.each * (line.bare.length + 20); }
  // A line as sound, ready to play. line: from deliver(). Asking twice is free, so it can be fetched early.
  prepare(line, voice, speaker, pace) {
    const L = this.link; if (!L || this.down) return Promise.reject(new Error('no voices'));
    const v = voice && this.voices.some((x) => x[0] === voice) ? voice : this.pair()[speaker], k = Math.max(0.8, Math.min(1.6, pace * this.tempo)), text = this.acts ? line.acted : line.bare, key = `${v}|${k.toFixed(2)}|${text}`;
    const buf = this.cache.get(key); if (buf) return Promise.resolve(buf);
    let job = this.busy.get(key); if (!job) { const busy = this.busy; job = this.synth(L, v, text, k, key).finally(() => busy.delete(key)); busy.set(key, job); } return job;
  }
  async synth(L, voice, text, k, key) {
    const own = L.steady ? 1 : Math.min(1.35, k), t = performance.now(); let r;
    try { r = await this.request(L, voice, text, own, 15000); } catch (e) { this.missed(L); throw e; }
    if (!r.ok) { this.missed(L); throw new Error(`voice server said ${r.status}`); }
    this.fails = 0; const ctx = audioCtx(), raw = await ctx.decodeAudioData(r.data), said = plain(text), took = (performance.now() - t) / (said.length + 20); this.each = this.each ? this.each * 0.7 + took * 0.3 : took;
    const sounds = (text.match(/<[a-z]+>/g) || []).length, gap = /<pause>/.test(text) ? 0.55 : Math.max(0.1, 0.24 - (k - 1) * 0.36);
    const x = faster(tighten(raw.getChannelData(0), raw.sampleRate, { gap, most: L.steady ? 2.4 + said.length * 0.1 + sounds * 1.6 : Infinity }), raw.sampleRate, k / own);
    const buf = ctx.createBuffer(1, Math.max(1, x.length), raw.sampleRate); buf.copyToChannel(x, 0); if (L === this.link) this.cache.set(key, buf); return buf;
  }
  async alive(L) { return (await this.call(L.base, '/health', null, 3000)).ok || L.kind === 'openai'; }
  play(buf, speaker) { return playBuffer(buf, speaker); }
}
