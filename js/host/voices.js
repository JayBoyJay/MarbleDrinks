// Commentary voices. The only voice engine is Kitten TTS, a small text-to-speech model. It can
// run on this computer or on another one on the network: either the service that comes with the
// game (server/kitten.py) or any Kitten server with an OpenAI-style /v1/audio/speech address.
//
// Two ways to reach it. Played from the local server, requests go through that (api/voice), so
// no browser rules get in the way. Played online, the page talks to the voice computer directly:
// Chrome and Edge allow that once you say yes to "connect to devices on your local network".
// So nothing here asks for that until somebody presses Connect, or it has been allowed before.
// No voices, no problem: the booth shows captions.

// Preset voices: [name, label]. The model's own names, then what newer versions call them.
export const KITTEN_VOICES = [
  ['expr-voice-2-m', 'Voice 2 (male)'], ['expr-voice-2-f', 'Voice 2 (female)'],
  ['expr-voice-3-m', 'Voice 3 (male)'], ['expr-voice-3-f', 'Voice 3 (female)'],
  ['expr-voice-4-m', 'Voice 4 (male)'], ['expr-voice-4-f', 'Voice 4 (female)'],
  ['expr-voice-5-m', 'Voice 5 (male)'], ['expr-voice-5-f', 'Voice 5 (female)'],
];
const NAMED = [['Jasper', 'Bruno', 'Hugo', 'Leo', 'Bella', 'Luna', 'Rosie', 'Kiki'], ['Felix', 'Marcus', 'Oscar', 'Reed', 'Amber', 'Clara', 'Ivy', 'Nora']];
// Ray (play-by-play) and Dusty (colour)
export const DEFAULT_VOICES = { kitten: ['expr-voice-2-m', 'expr-voice-3-m'] };
const HOME = 'http://127.0.0.1:8190', PORTS = [8190, 8005, 8000]; // the game's own service, then the usual ones for other Kitten servers

let actx = null;
function audioCtx() { if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; }

let currentSrc = null;
export function stopAudio() { try { currentSrc?.stop(); } catch {} currentSrc = null; }
function playBuffer(buf) {
  return new Promise((resolve) => {
    const ctx = audioCtx();
    const src = ctx.createBufferSource();
    currentSrc = src;
    src.buffer = buf;
    const gain = ctx.createGain(); gain.gain.value = 1.1;
    src.connect(gain).connect(ctx.destination);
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

// ---------------- addresses ----------------
// Whatever somebody types ("192.168.1.20", "aipc.local:8190", "https://voices.home/") as the
// addresses to try. Null if it isn't one.
export function readAddress(typed) {
  const s = String(typed || '').trim().replace(/\s+/g, ''); if (!s) return null;
  const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'http://' + s; let u; try { u = new URL(full); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/^[a-z0-9.\-_[\]:]+$/i.test(u.hostname) || u.username) return null;
  const path = u.pathname.replace(/\/(tts|health|docs|v1(\/audio(\/(speech|voices))?)?)?\/?$/, '').replace(/\/+$/, ''), port = /^[a-z]+:\/\/(\[[^\]]*\]|[^/:]*):(\d+)/i.exec(full)?.[2];
  if (port || u.protocol === 'https:') return [u.origin + path];
  return PORTS.map((p) => `http://${u.hostname}:${p}${path}`);
}
const hostOf = (base) => new URL(base).hostname.replace(/^\[|\]$/g, '');
const isHome = (h) => h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\./.test(h);
const isLan = (h) => /^(10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\./.test(h) || h.endsWith('.local') || /^(f[cd]|fe80)/i.test(h) && h.includes(':');
const short = (base) => base.replace(/^http:\/\//, '');
const online = () => location.protocol === 'https:';

export class KittenEngine {
  // onStatus(text): one line for the lobby. onVoices(): the list of voices changed.
  constructor(onStatus) { this.kind = 'kitten'; this.onStatus = onStatus || (() => {}); this.onVoices = () => {}; this.cache = new Cache(); this.link = null; this.viaServer = false; this.turn = 0; this.fails = 0; this.voices = KITTEN_VOICES; }

  // ---------------- getting through ----------------
  async call(base, path, body, ms, json = true, signal) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms), o = { signal: ctl.signal, cache: 'no-store' }; signal?.addEventListener('abort', () => ctl.abort());
    try {
      if (this.viaServer) {
        const r = await fetch('api/voice', { ...o, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: base || undefined, path, body }) });
        const why = r.headers.get('X-Voice-Error'); if (why === 'elsewhere') this.viaServer = false; // this page is open on a different computer from the server
        else if (why) throw new Error(why); else return await this.read(r);
      }
      // plain text on purpose: the game's service reads it just the same, and the browser doesn't have to ask it first
      if (body) { o.method = 'POST'; o.headers = { 'Content-Type': json ? 'application/json' : 'text/plain' }; o.body = JSON.stringify(body); }
      const b = base || HOME, h = hostOf(b); if (online() && b.startsWith('http:') && !isHome(h) && !isLan(h)) o.targetAddressSpace = 'local'; // tell the browser a name like "aipc" is in this house
      return await this.read(await fetch(b + path, { ...o, credentials: 'omit' }));
    } finally { clearTimeout(t); }
  }
  async read(r) { return { ok: r.ok, status: r.status, type: r.headers.get('Content-Type') || '', data: await r.arrayBuffer() }; }

  // has the browser been told it may talk to other computers? 'granted', 'prompt', 'denied' or 'unknown'
  async allowed(base) {
    if (this.viaServer || !online()) return 'granted';
    try { return (await navigator.permissions.query({ name: isHome(hostOf(base || HOME)) ? 'loopback-network' : 'local-network' })).state; } catch { return 'unknown'; }
  }

  // ---------------- connecting ----------------
  // address: '' for this computer. quiet: nobody pressed anything, so don't set off a permission prompt.
  async connect(address, { quiet = false, trusted = false } = {}) {
    const me = ++this.turn, late = () => me !== this.turn; clearTimeout(this.retry); this.link = null; this.fails = 0; this.address = address || '';
    const bases = address ? readAddress(address) : [this.viaServer ? '' : HOME]; const name = address ? address.trim() : 'this computer';
    if (!bases) { this.onStatus('⚠️ That doesn’t look like an address. Type something like 192.168.1.20 or aipc.local.'); return false; }
    let may = await this.allowed(bases[0]); if (late()) return false;
    if (may === 'denied') { this.onStatus(BLOCKED); return false; }
    if (quiet && may !== 'granted' && !(may === 'unknown' && trusted)) { this.onStatus(trusted ? '🔌 Press Connect to hear the booth. Your browser wants a yes from you first.' : '🔇 Captions only. To hear the booth, run Kitten TTS on this computer or another one, then press Connect.'); return false; }
    this.onStatus(`Looking for Kitten TTS on ${name}…` + (may === 'granted' ? '' : ' If your browser asks to connect to devices on your local network, choose Allow.'));
    // the clock doesn't start until the question's been answered
    const ctl = new AbortController(); let end = Date.now() + (may === 'granted' ? 7000 : may === 'unknown' ? 20000 : 60000);
    const watch = setInterval(async () => { if (may === 'prompt') { const now = await this.allowed(bases[0]); if (now === 'denied') { may = now; ctl.abort(); } else if (now === 'granted') { may = now; end = Date.now() + 7000; } } if (Date.now() > end) ctl.abort(); }, 300);
    const extend = () => { end = Math.max(end, Date.now() + 25000); }; // somebody answered; the first line can take a while
    let link = null, why = null;
    try { link = await Promise.any(bases.map((b) => this.probe(b, ctl.signal, extend))); } catch (e) { why = (e.errors || [e]).sort((a, b) => (b.found ? 1 : 0) - (a.found ? 1 : 0))[0]; } finally { clearInterval(watch); }
    if (late()) return false;
    if (!link) {
      if (may === 'prompt') may = await this.allowed(bases[0]); const text = may === 'denied' ? BLOCKED : await this.explain(bases, name, why) + (may === 'prompt' && !why?.found ? ' If your browser asked about devices on your local network, press Connect again and choose Allow.' : '');
      if (!late()) this.onStatus(text); return false;
    }
    this.use(link); return true;
  }
  use(link) {
    this.link = link; this.fails = 0; this.down = false; this.voices = link.voices; this.cache = new Cache(); this.onVoices();
    this.onStatus(`✅ Kitten voices connected${this.address ? ` (${short(link.base)})` : ''}.`);
  }
  // is that a Kitten server, and which sort?
  async probe(base, signal, extend = () => {}) {
    const go = (path, body, ms = 60000, json) => { if (signal?.aborted) throw new Error('timeout'); return this.call(base, path, body, ms, json, signal); }, json = (r) => { try { return JSON.parse(new TextDecoder().decode(r.data)); } catch { return null; } };
    const h = await go('/health'), info = h.ok ? json(h) : null; extend();
    if (info?.engine === 'kitten-tts') return { base, kind: 'game', voices: this.label(info.voices) };
    // something else is there: try the usual way of asking for speech
    let list = null; try { const r = await go('/v1/audio/voices'), j = r.ok ? json(r) : null, l = Array.isArray(j) ? j : j?.voices || j?.data; if (Array.isArray(l)) list = l.map((v) => (typeof v === 'string' ? v : v?.id || v?.voice_id || v?.name)).filter((v) => typeof v === 'string' && v).slice(0, 120); } catch { /* it doesn't list them */ }
    let last = null;
    for (const names of list?.length ? [list] : [KITTEN_VOICES.map((v) => v[0]), ...NAMED]) {
      try { const r = await go('/v1/audio/speech', this.ask(names[0], 'Hi.', 1)); if (r.ok && r.data.byteLength > 400 && !/json|html/.test(r.type)) return { base, kind: 'openai', voices: this.label(names) }; last = r.status; } catch (e) { last = e.message; if (signal?.aborted) break; }
    }
    throw Object.assign(new Error(String(last)), { found: true });
  }
  ask(voice, text, speed) { return { model: 'kitten-tts', input: text, voice, response_format: 'wav', speed }; }
  label(names) { const known = new Map(KITTEN_VOICES); return Array.isArray(names) && names.length ? names.filter((n) => typeof n === 'string').map((n) => [n, known.get(n) || n]) : KITTEN_VOICES; }
  // the two voices to use, given what was chosen before
  pair(saved = []) { const have = this.voices.map((v) => v[0]), men = have.filter((n) => /-m$/.test(n) || NAMED.some((l) => l.slice(0, 4).includes(n))), d = men.length > 1 ? men : have; return [0, 1].map((i) => (have.includes(saved[i]) ? saved[i] : d[i] || have[0])); }

  // why it didn't work, in words somebody can act on
  async explain(bases, name, why) {
    const home = !this.address, share = 'On that computer, start it with: python server/kitten.py --share';
    if (why?.found) return `⚠️ Something answered on ${name}, but it isn’t a Kitten TTS server the booth can use (${why.message}). Check the port.`;
    if (this.viaServer) return home ? '⚠️ Kitten TTS isn’t running on this computer, so the booth shows captions only. Start it with start.bat, or choose another computer.' : `⚠️ Couldn’t reach Kitten TTS on ${name}. Check both computers are on the same network. ${share}`;
    // it may be there but not letting web pages in: a blind knock tells the two apart
    const knock = (b) => { const o = { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(2500) }; if (online() && !isHome(hostOf(b)) && !isLan(hostOf(b))) o.targetAddressSpace = 'local'; return fetch(b + '/health', o); };
    try { await Promise.any(bases.map(knock)); return `⚠️ Found a server on ${name}, but it doesn’t let web pages use it (CORS). Turn that on in its settings, or run the one that comes with the game: python server/kitten.py --share`; } catch { /* nobody home */ }
    if (online() && !/Chrome\/(14[2-9]|1[5-9]\d|[2-9]\d\d)/.test(navigator.userAgent) && bases[0].startsWith('http:') && !home) return '⚠️ This browser won’t let a website talk to another computer in your house. Open the TV page in an up-to-date Chrome or Edge.';
    return home ? '⚠️ Kitten TTS isn’t running on this computer. Start it with: python server/kitten.py, or choose another computer.' : `⚠️ Couldn’t reach Kitten TTS on ${name}. Check both computers are on the same network and nothing’s blocking the port. ${share}`;
  }

  // ---------------- speaking ----------------
  async synth(text, voice, speed) {
    const key = `${voice}|${speed.toFixed(2)}|${text}`;
    let buf = this.cache.get(key);
    if (buf) return buf;
    const L = this.link; if (!L || this.down) throw new Error('no voices');
    let r; try {
      r = L.kind === 'game' ? await this.call(L.base, '/tts', { text, voice, speed }, 9000, false) : await this.call(L.base, '/v1/audio/speech', this.ask(voice, text, speed), 9000);
    } catch (e) { this.missed(L); throw e; }
    if (!r.ok) { this.missed(L); throw new Error(`voice server said ${r.status}`); }
    buf = await audioCtx().decodeAudioData(r.data);
    this.fails = 0; this.cache.set(key, buf);
    return buf;
  }
  // The voice computer went to sleep, or its Wi-Fi dropped: carry on with captions and keep checking
  missed(L) {
    if (L !== this.link || ++this.fails < 2 || this.down) return; this.down = true; this.onStatus('⚠️ Lost the voice computer. Captions for now, and it’ll pick up again when it’s back.');
    const again = async () => { if (L !== this.link || !this.down) return; try { const r = await this.call(L.base, '/health', null, 3000); if (r.ok || L.kind === 'openai') { this.fails = 0; this.down = false; this.onStatus('✅ The voice computer is back.'); return; } } catch { /* not yet */ } this.retry = setTimeout(again, 12000); };
    this.retry = setTimeout(again, 8000);
  }
  async speak(text, { voice, speaker = 0, energy = 0.5 }) {
    if (!this.link || this.down) throw new Error('no voices');
    const v = voice && this.voices.some((x) => x[0] === voice) ? voice : this.pair()[speaker];
    const buf = await this.synth(text, v, 0.98 + energy * 0.22);
    await playBuffer(buf);
  }
  stop() {}
}
const BLOCKED = '⚠️ Your browser is blocking this page from other devices on your network. Click the icon left of the web address, allow local network access, then press Connect.';
