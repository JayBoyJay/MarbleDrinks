// The AI that writes fresh banter: Ollama, or LM Studio and anything else with the
// OpenAI-style /v1/chat/completions address, on this computer or another one (see reach.js).
import { Reach, short } from './reach.js';

const PATIENCE = 6000; // a line that takes longer than this has missed its moment
const NOT_CHAT = /embed|bge-|minilm|rerank|whisper|clip|nomic-|tts|flux|diffusion/i;
const gb = (n) => (n > 0 ? ` · ${(n / 1e9).toFixed(n < 1e10 ? 1 : 0)} GB` : '');

export class BanterEngine extends Reach {
  constructor(onStatus) {
    const share = 'Ollama only answers its own computer until it’s shared: turn on “Expose Ollama to the network” in its settings, or set OLLAMA_HOST=0.0.0.0. In LM Studio, turn on “Serve on Local Network”.';
    super(onStatus, {
      what: 'Ollama or LM Studio', route: 'api/ai', home: ['http://127.0.0.1:11434', 'http://127.0.0.1:1234'], ports: [11434, 1234, 8080], tail: /\/(api(\/(chat|tags))?|v1(\/(models|chat(\/completions)?))?)?\/?$/, knock: '/v1/models',
      idle: 'The banter’s scripted for now. Choose where the AI runs, then press Connect AI.', again: '🔌 Press Connect AI to bring the AI back. Your browser wants a yes from you first.',
      words: {
        odd: (name, why) => (why === 'empty' ? `Found it on ${name}, but it has no models to chat with. For Ollama, run: ollama pull llama3.2` : `Something answered on ${name}, but it isn’t Ollama or LM Studio. Check the port.`),
        shut: (name) => `Found it on ${name}, but it doesn’t let web pages in yet. For Ollama, set OLLAMA_ORIGINS=${location.origin} and restart it. For LM Studio, turn on Enable CORS in its server settings.`,
        none: () => 'Ollama and LM Studio aren’t running on this computer. Start one, or choose another computer.', share,
        lost: 'Lost the AI computer. Back to the scripted lines for now, and it’ll pick up again when it’s back.', back: 'The AI computer is back.',
      },
    });
    this.models = []; this.model = ''; this.plain = new Set(); this.wordy = new Set(); this.onModels = () => {}; this.hello = () => [{ role: 'user', content: 'Say hello in one sentence.' }];
  }

  async probe(base, signal, extend = () => {}) {
    const get = async (path) => { const r = await this.call(base, path, null, 60000, { signal }); return r.ok ? this.json(r) : null; }, chat = (l) => l.filter((m) => m.id && !NOT_CHAT.test(m.id));
    let found = null; const tags = await get('/api/tags'); extend();
    if (Array.isArray(tags?.models)) found = { base, kind: 'ollama', models: chat(tags.models.map((m) => ({ id: m.name || m.model, size: m.size || 0 }))) };
    else { const l = await get('/v1/models'); if (Array.isArray(l?.data)) found = { base, kind: 'openai', models: chat(l.data.map((m) => ({ id: m.id, size: 0 }))) }; }
    if (!found?.models.length) throw Object.assign(new Error(found ? 'empty' : 'odd'), { found: true });
    return found;
  }
  async alive(L) { return (await this.call(L.base, L.kind === 'ollama' ? '/api/tags' : '/v1/models', null, 3000)).ok; }

  // wanted: the model used last time
  async connect(address, opts, wanted) {
    const L = await this.seek(address, opts); if (!L) return false;
    this.models = L.models.map((m) => [m.id, m.id + gb(m.size)]); this.model = L.models.some((m) => m.id === wanted) ? wanted : this.choose(L.models); this.onModels();
    await this.wake(); return this.link === L;
  }
  // one-liners want something quick: the biggest that's still small, on this network rather than in a cloud
  choose(models) { const near = models.filter((m) => !/cloud$/.test(m.id)), l = near.length ? near : models, small = l.filter((m) => m.size <= 7e9).sort((a, b) => b.size - a.size); return (small[0] || [...l].sort((a, b) => a.size - b.size)[0]).id; }
  async use(model) { this.model = model; this.onModels(); if (this.link) await this.wake(); }

  // load the model now, so the first race doesn't wait for it, and see if it can keep up
  async wake() {
    const L = this.link, model = this.model, same = () => L === this.link && model === this.model, at = this.address ? ` on ${short(L.base)}` : ''; this.slow = false; this.waking = true;
    this.onStatus(`Waking up ${model}${at}… The first time can take a minute.`);
    const hello = this.hello(); // the same sort of thing it'll be asked in a race
    try {
      let t = performance.now(), text = await this.ask(hello, 120000); if (!same()) return;
      if (performance.now() - t > PATIENCE * 0.8) { t = performance.now(); text = await this.ask(hello, 30000); if (!same()) return; } // that one included loading it
      const s = (performance.now() - t) / 1000;
      if (!text) { this.slow = true; this.onStatus(`⚠️ ${model}${at} didn’t come up with a line. Try another model; the scripted lines still play.`); }
      else if (s * 1000 > PATIENCE * 0.9) { this.slow = true; this.onStatus(`⚠️ ${model}${at} takes ${Math.round(s)} seconds a line, too slow for live banter. Pick a smaller model; the scripted lines still play.`); }
      else this.onStatus(`✅ AI banter ready: ${model}${at}, about ${s < 1 ? 'a second' : Math.round(s) === 1 ? 'a second' : Math.round(s) + ' seconds'} a line.`);
    } catch (e) { if (same()) { this.slow = true; this.onStatus(`⚠️ ${model}${at} didn’t answer (${e.name === 'AbortError' ? 'it took too long' : e.message}). Try another model; the scripted lines still play.`); } } finally { if (same()) this.waking = false; }
  }
  get ready() { return !!this.link && !this.down && !this.slow && !this.waking; }

  // One reply. Newer models think first, which eats the whole allowance and the clock, so ask
  // them not to; the ones that can't help it get more room.
  async ask(messages, ms = PATIENCE) {
    const L = this.link, model = this.model; if (!L) throw new Error('not connected');
    const room = this.wordy.has(model) || /gpt-oss|think|reason|-r1/i.test(model) ? 500 : 110, end = performance.now() + ms;
    const send = async (n) => {
      const body = L.kind === 'ollama' ? { model, messages, stream: false, keep_alive: '30m', options: { temperature: 0.95, num_predict: n }, ...(this.plain.has(model) ? {} : { think: false }) } : { model, messages, stream: false, temperature: 0.95, max_tokens: n };
      const r = await this.call(L.base, L.kind === 'ollama' ? '/api/chat' : '/v1/chat/completions', body, Math.max(500, end - performance.now())), j = this.json(r);
      if (!r.ok) { const why = String(j?.error?.message || j?.error || `it said ${r.status}`); if (L.kind === 'ollama' && /think/i.test(why) && !this.plain.has(model)) { this.plain.add(model); return send(n); } throw new Error(why.slice(0, 90)); }
      const m = L.kind === 'ollama' ? j?.message : j?.choices?.[0]?.message, text = String(m?.content || '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trim();
      const cut = (j?.done_reason || j?.choices?.[0]?.finish_reason) === 'length'; if (!text && cut && n < 500) { this.wordy.add(model); return send(500); }
      return text;
    };
    return send(room);
  }
  // a live line, or null if there isn't one in time
  async line(messages) {
    if (!this.ready) return null; const L = this.link;
    try { const t = await this.ask(messages); this.fails = 0; return t || null; } catch { this.missed(L, 3); return null; }
  }
}
