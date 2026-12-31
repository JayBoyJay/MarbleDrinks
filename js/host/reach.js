// Finding helpers on other computers in the house: the Kitten TTS voices (voices.js) and the
// AI that writes the banter (banter.js).
//
// Two ways to reach one. Played from the local server, requests go through that (api/voice,
// api/ai), so no browser rules get in the way. Played online, the page talks to the other
// computer directly: Chrome and Edge allow that once you say yes to "connect to devices on
// your local network". So nothing here asks for that until somebody presses Connect, or it
// has been allowed before.

// Whatever somebody types ("192.168.1.20", "aipc.local:8190", "https://ai.home/") as the
// addresses to try, one per usual port. Null if it isn't one.
export function readAddress(typed, ports, tail) {
  const s = String(typed || '').trim().replace(/\s+/g, ''); if (!s) return null;
  const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'http://' + s; let u; try { u = new URL(full); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/^[a-z0-9.\-_[\]:]+$/i.test(u.hostname) || u.username) return null;
  const path = u.pathname.replace(tail, '').replace(/\/+$/, ''), port = /^[a-z]+:\/\/(\[[^\]]*\]|[^/:]*):(\d+)/i.exec(full)?.[2];
  if (port || u.protocol === 'https:') return [u.origin + path];
  return ports.map((p) => `http://${u.hostname}:${p}${path}`);
}
export const hostOf = (base) => new URL(base).hostname.replace(/^\[|\]$/g, '');
const isHome = (h) => h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\./.test(h);
const isLan = (h) => /^(10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\./.test(h) || h.endsWith('.local') || (/^(f[cd]|fe80)/i.test(h) && h.includes(':'));
export const short = (base) => base.replace(/^http:\/\//, '');
export const online = () => location.protocol === 'https:';
// tell the browser that a plain name like "aipc" is in this house
const inHouse = (base) => online() && base.startsWith('http:') && !isHome(hostOf(base)) && !isLan(hostOf(base));
const BLOCKED = '⚠️ Your browser is blocking this page from other devices on your network. Click the icon left of the web address, allow local network access, then press Connect.';

export class Reach {
  // what: its name. route: the local server's way through. home: where it is on this computer
  // (the first is the usual one). ports, tail: for reading a typed address. knock: a harmless page.
  constructor(onStatus, about) { this.onStatus = onStatus || (() => {}); Object.assign(this, about); this.link = null; this.viaServer = false; this.turn = 0; this.fails = 0; this.down = false; this.address = ''; }

  async call(base, path, body, ms, { json = true, signal } = {}) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms), o = { signal: ctl.signal, cache: 'no-store' }; signal?.addEventListener('abort', () => ctl.abort());
    const read = async (r) => ({ ok: r.ok, status: r.status, type: r.headers.get('Content-Type') || '', data: await r.arrayBuffer() });
    try {
      if (this.viaServer) {
        const r = await fetch(this.route, { ...o, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ base: base || undefined, path, body }) });
        const why = r.headers.get('X-Relay-Error'); if (why === 'elsewhere') this.viaServer = false; // this page is open on a different computer from the server
        else if (why) throw new Error(why); else return await read(r);
      }
      if (body) { o.method = 'POST'; o.headers = { 'Content-Type': json ? 'application/json' : 'text/plain' }; o.body = JSON.stringify(body); }
      const b = base || this.home[0]; if (inHouse(b)) o.targetAddressSpace = 'local';
      return await read(await fetch(b + path, { ...o, credentials: 'omit' }));
    } finally { clearTimeout(t); }
  }
  json(r) { try { return JSON.parse(new TextDecoder().decode(r.data)); } catch { return null; } }

  // has the browser been told it may talk to other computers? 'granted', 'prompt', 'denied' or 'unknown'
  async allowed(base) {
    if (this.viaServer || !online()) return 'granted';
    try { return (await navigator.permissions.query({ name: isHome(hostOf(base || this.home[0])) ? 'loopback-network' : 'local-network' })).state; } catch { return 'unknown'; }
  }

  // Look for it. address: '' for this computer. quiet: nobody pressed anything, so don't set off
  // a permission prompt. trusted: it worked last time. Gives back what probe() found, or null.
  async seek(address, { quiet = false, trusted = false } = {}) {
    const me = ++this.turn, late = () => me !== this.turn; clearTimeout(this.retry); this.link = null; this.fails = 0; this.down = false; this.address = String(address || '').trim();
    const bases = this.address ? readAddress(this.address, this.ports, this.tail) : this.viaServer ? ['', ...this.home.slice(1)] : this.home, name = this.address || 'this computer';
    if (!bases) { this.onStatus('⚠️ That doesn’t look like an address. Type something like 192.168.1.20 or aipc.local.'); return null; }
    let may = await this.allowed(bases[0]); if (late()) return null;
    if (may === 'denied') { this.onStatus(BLOCKED); return null; }
    if (quiet && may !== 'granted' && !(may === 'unknown' && trusted)) { this.onStatus(trusted ? this.again : this.idle); return null; }
    this.onStatus(`Looking for ${this.what} on ${name}…` + (may === 'granted' ? '' : ' If your browser asks to connect to devices on your local network, choose Allow.'));
    // the clock doesn't start until the question's been answered
    const ctl = new AbortController(); let end = Date.now() + (may === 'granted' ? 7000 : may === 'unknown' ? 20000 : 60000);
    const watch = setInterval(async () => { if (may === 'prompt') { const now = await this.allowed(bases[0]); if (now === 'denied') { may = now; ctl.abort(); } else if (now === 'granted') { may = now; end = Date.now() + 7000; } } if (Date.now() > end) ctl.abort(); }, 300);
    const extend = () => { end = Math.max(end, Date.now() + 25000); }; // somebody answered; the rest can take a while
    let link = null, why = null;
    try { link = await Promise.any(bases.map((b) => this.probe(b, ctl.signal, extend))); } catch (e) { why = (e.errors || [e]).sort((a, b) => (b.found ? 1 : 0) - (a.found ? 1 : 0))[0]; } finally { clearInterval(watch); }
    if (late()) return null;
    if (!link) {
      if (may === 'prompt') may = await this.allowed(bases[0]); const text = may === 'denied' ? BLOCKED : await this.explain(bases, name, why) + (may === 'prompt' && !why?.found ? ' If your browser asked about devices on your local network, press Connect again and choose Allow.' : '');
      if (!late()) this.onStatus(text); return null;
    }
    this.link = link; return link;
  }

  // why it didn't work, in words somebody can act on
  async explain(bases, name, why) {
    const home = !this.address, W = this.words; if (why?.found) return `⚠️ ${W.odd(name, why.message)}`;
    if (!this.viaServer) {
      // it may be there but not letting web pages in: a blind knock tells the two apart
      const knock = (b) => { const o = { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(2500) }; if (inHouse(b)) o.targetAddressSpace = 'local'; return fetch(b + this.knock, o); };
      try { await Promise.any(bases.map(knock)); return `⚠️ ${W.shut(name)}`; } catch { /* nobody home */ }
      if (online() && !/Chrome\/(14[2-9]|1[5-9]\d|[2-9]\d\d)/.test(navigator.userAgent) && bases[0].startsWith('http:') && !home) return '⚠️ This browser won’t let a website talk to another computer in your house. Open the TV page in an up-to-date Chrome or Edge.';
      if (bases[0].startsWith('https:')) return `⚠️ Couldn’t reach ${name}. If it uses its own certificate, open ${bases[0]} in this browser and accept it first.`;
    }
    return `⚠️ ${home ? W.none(this.viaServer) : `Couldn’t reach ${this.what} on ${name}. Check both computers are on the same network and nothing’s blocking the port. ${W.share}`}`;
  }

  // It went to sleep, or its Wi-Fi dropped: carry on without it and keep checking. One bad answer
  // isn't enough if it's still there, but if nobody's home there's no point asking again.
  async missed(L, limit = 2) {
    if (L !== this.link || this.down) return;
    if (++this.fails < limit) { if (this.checking) return; this.checking = true; let up = false; try { up = await this.alive(L); } catch { /* gone */ } finally { this.checking = false; } if (up || L !== this.link || this.down) return; }
    this.down = true; this.onStatus(`⚠️ ${this.words.lost}`);
    const again = async () => { if (L !== this.link || !this.down) return; try { if (await this.alive(L)) { if (L !== this.link) return; this.fails = 0; this.down = false; this.onStatus(`✅ ${this.words.back}`); return; } } catch { /* not yet */ } this.retry = setTimeout(again, 12000); };
    this.retry = setTimeout(again, 8000);
  }
  get ready() { return !!this.link && !this.down; }
}
