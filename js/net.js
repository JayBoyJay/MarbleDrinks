// Phone ↔ race screen connections. Two interchangeable ways to carry the same messages:
//
//  'peer' — the normal way (GitHub Pages or any static host). Phones connect straight to the race
//           screen's browser over WebRTC. PeerJS's free cloud server only introduces them; after
//           that everything goes device-to-device.
//  'ws'   — the optional local Node server (server/server.js) relays over WebSockets on your Wi-Fi.
//           Works with no internet, and adds the local voice server / local AI options.
//
// The race screen sees the same events either way: 'phone-connect', 'phone-disconnect',
// 'phone-msg' and 'phones', exactly as the local server sends them.

export const PEER_PREFIX = 'marblemayhem-';
const PEERJS_URLS = [
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
  'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js',
];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

export function makeRoomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true;
    s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src));
    document.head.appendChild(s);
  });
}
export async function loadPeerJS() {
  const get = () => window.Peer || (window.peerjs && window.peerjs.Peer);
  if (get()) return get();
  for (const url of PEERJS_URLS) {
    try { await loadScript(url); if (get()) return get(); } catch { /* try the next CDN */ }
  }
  throw new Error('PeerJS could not be loaded (no internet?)');
}

// Are we being served by the local Node server?
export async function detectLocalServer() {
  try {
    const r = await fetch('api/info', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = await r.json();
    return j && j.server === 'marble-mayhem' ? j : null;
  } catch { return null; }
}

const QUIET = 7000, GONE = 30000; // how long a phone can go without answering before it's sent nothing, then let go
const randId = () => Math.random().toString(36).slice(2, 12).replace(/[^a-z0-9]/g, 'x').padEnd(10, 'x');

// ======================= race screen =======================
export class HostNet {
  // onEvent(m): m is a server-style message ({t:'phone-msg', pid, msg} etc.)
  // onStatus(text, ok): connection status for the lobby
  // onReady(net): called once the join link is known
  constructor({ onEvent, onStatus, onReady }) {
    this.onEvent = onEvent; this.onStatus = onStatus || (() => {}); this.onReady = onReady || (() => {});
    this.mode = null; this.room = null; this.joinUrl = ''; this.secureUrl = null; this.info = null;
  }

  async start() {
    // add ?online to the address to use peer-to-peer even when the local server is running
    // (handy for testing the GitHub Pages way of connecting before pushing)
    const forceOnline = new URLSearchParams(location.search).has('online');
    const info = forceOnline ? null : await detectLocalServer();
    if (info) this._startWs(info);
    else await this._startPeer();
  }

  send(pid, msg) {
    if (this.mode === 'ws') this._wsSend({ t: 'send', pid, msg });
    else if (this.mode === 'peer') this._post(this.conns.get(pid), msg);
  }
  broadcast(msg) {
    if (this.mode === 'ws') this._wsSend({ t: 'broadcast', msg });
    else if (this.mode === 'peer') for (const c of this.conns.values()) this._post(c, msg);
  }
  // A phone that's gone quiet (asleep in a pocket) gets nothing but pings: otherwise it
  // wakes up to minutes of old news. It's sent the current picture when it's back.
  _post(c, msg) {
    if (!c || !c.open || c.quiet || (c.dataChannel?.bufferedAmount || 0) > 400000) return;
    try { c.send(msg); } catch { /* closing */ }
  }
  kick(pid) {
    if (this.mode === 'ws') this._wsSend({ t: 'kick', pid });
    else this.send(pid, { t: 'kicked' });
  }
  ready() { return this.mode === 'ws' ? this.ws?.readyState === 1 : this.mode === 'peer' && !!this.room; }

  // ---------------- local server ----------------
  _wsSend(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  _startWs(info) {
    this.mode = 'ws'; this.info = info;
    this.joinUrl = info.url; this.secureUrl = info.secureUrl || null;
    this.onReady(this);
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      this.ws = ws;
      ws.onopen = () => { ws.send(JSON.stringify({ t: 'host' })); this.onStatus('', true); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } this.onEvent(m); };
      ws.onclose = () => { this.onEvent({ t: 'all-gone' }); this.onStatus('Reconnecting to the local server…', false); setTimeout(connect, 1500); };
    };
    connect();
  }

  // ---------------- peer-to-peer ----------------
  async _startPeer() {
    this.mode = 'peer';
    this.conns = new Map(); // pid -> DataConnection
    this.onStatus('Connecting…', false);
    try { this.Peer = await loadPeerJS(); } catch {
      this.onStatus('Couldn’t reach the internet to set up phone connections. Check the connection and refresh.', false);
      return;
    }
    let last = Date.now();
    setInterval(() => {
      const now = Date.now(), slept = now - last > 9000; last = now;
      if (slept) { for (const c of this.conns.values()) c.lastSeen = now; this._revive(); } // the laptop dozed off: give everyone a chance to answer
      for (const c of [...this.conns.values()]) {
        const quiet = now - c.lastSeen;
        if (quiet > GONE) { this._gone(c); try { c.close(); } catch { /* ignore */ } continue; }
        c.quiet = quiet > QUIET;
        if (c.open) { try { c.send({ t: 'ping' }); } catch { /* ignore */ } }
      }
    }, 2000);
    // can phones still find us? Ask now and then, more often while somebody's missing
    setInterval(() => { if (Date.now() - (this._checked || 0) > (this.missing?.() ? 40000 : 150000)) this._selfCheck(); }, 10000);
    window.addEventListener('online', () => this._revive());
    let hid = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) hid = Date.now(); else if (hid && Date.now() - hid > 20000) this._selfCheck(); });
    // let go of the game code on the way out, so a refresh gets it straight back
    window.addEventListener('pagehide', () => { try { this.peer?.destroy(); } catch { /* ignore */ } });
    window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
    let code = store.get('mm:room');
    if (!/^[A-Z]{4}$/.test(code || '')) code = makeRoomCode();
    this._open(code);
  }

  // Register the game code. After a crash the old registration can linger for a minute
  // and a half, and everybody's phone knows the old code, so it's worth waiting for.
  _open(code, since = Date.now()) {
    clearTimeout(this._again);
    if (this.peer) { const old = this.peer; this.peer = null; try { old.destroy(); } catch { /* ignore */ } }
    const peer = new this.Peer(PEER_PREFIX + code, { debug: 0 });
    this.peer = peer;
    const again = (ms, f) => { clearTimeout(this._again); this._again = setTimeout(() => { if (peer === this.peer) f(); }, ms); };
    peer.on('open', () => {
      clearTimeout(this._again);
      this.room = code;
      store.set('mm:room', code);
      this.joinUrl = new URL('play.html?room=' + code, location.href).href;
      this.onStatus('', true);
      this.onReady(this);
    });
    peer.on('connection', (conn) => this._accept(conn));
    const back = () => { if (peer.destroyed) this._open(code, since); else if (peer.disconnected) { try { peer.reconnect(); } catch { this._open(code, since); } } };
    peer.on('disconnected', () => {
      if (peer !== this.peer || peer.destroyed || this._quietly) return;
      this.onStatus('Lost the connection server. Reconnecting… (phones already in can keep playing)', false);
      again(1000, back);
    });
    peer.on('error', (err) => {
      if (peer !== this.peer) return;
      const type = err && err.type;
      if (type === 'unavailable-id') {
        if (Date.now() - since < 100000) { this.onStatus(`Getting game code ${code} back… (is the game open in another tab?)`, false); again(2000, () => this._open(code, since)); }
        else this._open(makeRoomCode());
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(type)) {
        this.onStatus('Can’t reach the connection server. Retrying…', false);
        again(2500, back);
      } else if (type === 'browser-incompatible') {
        this.onStatus('This browser can’t do WebRTC — try Chrome, Edge or Firefox.', false);
      }
    });
  }

  // sign in to the connection server again; phones already in don't notice
  _revive() {
    const p = this.peer; if (!p || !this.room || Date.now() - (this._revived || 0) < 5000) return; this._revived = Date.now();
    if (p.destroyed) { this._open(this.room); return; }
    this._quietly = true; try { if (!p.disconnected) p.disconnect(); } catch { /* ignore */ } this._quietly = false;
    clearTimeout(this._again); this._again = setTimeout(() => { if (p === this.peer && p.disconnected && !p.destroyed) { try { p.reconnect(); } catch { this._open(this.room); } } }, 200);
  }
  // Knock on our own door. The connection server can lose track of us without telling
  // anyone: everything looks fine here, but no phone can get back in.
  _selfCheck() {
    if (!this.room || !this.Peer || this._knock) return; this._checked = Date.now();
    let up = false, over = false; const probe = new this.Peer(PEER_PREFIX + 'k' + randId() + randId(), { debug: 0 });
    const done = (found) => { if (over) return; over = true; clearTimeout(t); this._knock = null; setTimeout(() => { try { probe.destroy(); } catch { /* ignore */ } }, 50); if (found === false) this._revive(); };
    const t = setTimeout(() => done(up ? false : null), 9000); this._knock = () => done(true);
    probe.on('open', () => { up = true; try { probe.connect(PEER_PREFIX + this.room, { metadata: { knock: 1 } }); } catch { done(null); } });
    probe.on('error', (e) => done(e?.type === 'peer-unavailable' ? false : null));
  }

  newRoom() { this._open(makeRoomCode()); }

  _gone(conn) {
    if (conn.pid && this.conns.get(conn.pid) === conn) { this.conns.delete(conn.pid); this.onEvent({ t: 'phone-disconnect', pid: conn.pid }); }
  }
  _accept(conn) {
    if (conn.metadata?.knock) { this._knock?.(); try { conn.close(); } catch { /* ignore */ } return; }
    conn.lastSeen = Date.now();
    conn.on('data', (m) => this._fromPhone(conn, m));
    conn.on('close', () => this._gone(conn));
    conn.on('error', () => this._gone(conn));
    setTimeout(() => { if (!conn.pid && !conn.swapped) { try { conn.close(); } catch { /* ignore */ } } }, 25000); // never said who it was
  }

  _fromPhone(conn, m) {
    conn.lastSeen = Date.now();
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch { return; } }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'phone') {
      const pid = typeof m.pid === 'string' && /^[a-z0-9]{6,20}$/.test(m.pid) ? m.pid : randId();
      const old = this.conns.get(pid);
      // the same page coming back on a fresh line just takes over; only another tab gets told
      if (old && old !== conn) { old.pid = null; old.swapped = true; if (!m.sid || old.sid !== m.sid) { try { old.send({ t: 'moved' }); } catch { /* ignore */ } } setTimeout(() => { try { old.close(); } catch { /* ignore */ } }, 200); }
      conn.pid = pid; conn.sid = m.sid; conn.quiet = false;
      this.conns.set(pid, conn);
      try { conn.send({ t: 'welcome', pid, host: true }); } catch { /* ignore */ }
      this.onEvent({ t: 'phone-connect', pid });
      return;
    }
    if (!conn.pid) return;
    if (conn.quiet) { conn.quiet = false; this.onEvent({ t: 'phone-connect', pid: conn.pid }); } // awake again: catch it up
    if (m.t === 'hi') { try { conn.send({ t: 'hey', n: m.n }); } catch { /* ignore */ } return; }
    if (m.t === 'pong') return;
    this.onEvent({ t: 'phone-msg', pid: conn.pid, msg: m });
  }
}

// ======================= phone =======================
// onMsg(m) receives the same messages the local server sends phones
// ('welcome', 'view', 'pos', 'nohost', 'hostup', 'kicked', 'moved').
//
// Phones sleep, wander off the Wi-Fi and get switched to other apps, and a line that died
// in the meantime still looks open. So nothing here trusts an old connection: on waking up
// it asks the race screen to answer, and if it doesn't, throws everything away and dials
// again from scratch. Every try is its own `link`; anything heard on an older one is ignored.
const BACKOFF = [250, 700, 1500, 2500, 3500], NOW_ONLY = ['steer', 'jump', 'react', 'pong', 'hi'];
export class PhoneNet {
  constructor({ onMsg, onStatus }) {
    this.onMsg = onMsg; this.onStatus = onStatus || (() => {});
    const qp = new URLSearchParams(location.search);
    this.room = (qp.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    this.mode = this.room ? 'peer' : 'ws';
    this.pid = null; this.moved = false;
    this.sid = randId();    // this page, as opposed to another tab on the same phone
    this.link = null; this.tries = 0; this.heard = 0; this.outbox = []; this.lostAt = 0;
  }

  start(pid) {
    this.pid = pid; if (this.mode === 'peer') loadPeerJS().catch(() => {});
    let last = Date.now();
    setInterval(() => {
      const now = Date.now(), gap = now - last; last = now;
      if (gap > 5000) { this.wake(); return; }                                                  // timers stopped: the phone was asleep
      if (this.link?.open && !this.moved && !document.hidden && now - this.heard > 9000) this._dial(); // the race screen pings every 2 s
      if (!this.isOpen() && !this.moved && !document.hidden && this.lostAt && now - this.lostAt > 25000) this._lastResort();
    }, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) this.wake(); });
    window.addEventListener('online', () => this.wake());
    this._dial();
  }

  isOpen() { return !!(this.link && this.link.welcome); }
  send(m) {
    if (this.isOpen()) { this.link.send(m); return; }
    // between connections: hold on to taps that still make sense a moment later
    if (!NOW_ONLY.includes(m.t)) { this.outbox = this.outbox.filter((x) => x.m.t !== m.t); this.outbox.push({ m, at: Date.now() }); }
  }
  // the phone is being looked at again (or just got its Wi-Fi back)
  wake() {
    if (this.pid === undefined || document.hidden) return;
    if (this.moved) { this.moved = false; this._dial(); return; } // whichever tab you're looking at is the one that plays
    const a = this.link, now = Date.now();
    if (!a) { this._dial(); return; }
    if (!a.open) { if (now - a.at > 1500) this._dial(); return; }
    const n = this.hiN = (this.hiN || 0) + 1; a.send({ t: 'hi', n });
    setTimeout(() => { if (this.link === a && this.heyN !== n) this._dial(); }, 1300);
  }
  // somebody tapped the banner
  reconnectNow() { this.moved = false; this.tries = 0; this._dial(); }

  // ---------------- one try ----------------
  _dial() {
    clearTimeout(this.timer); this._drop(); if (this.moved) return;
    this.lostAt ||= Date.now(); this.onStatus(this.everIn ? 'Reconnecting…' : 'Connecting…');
    const a = this.link = { open: false, welcome: false, at: Date.now(), send() {}, close() {} };
    a.timer = setTimeout(() => this._fail(a), this.mode === 'ws' ? 5000 : this.tries < 2 ? 9000 : 14000);
    if (this.mode === 'ws') this._ws(a); else this._peer(a).catch(() => this._fail(a, 'Can’t reach the internet. Check your connection.'));
  }
  _drop() { const a = this.link; this.link = null; if (a) { clearTimeout(a.timer); try { a.close(); } catch { /* ignore */ } } }
  _up(a) { if (a !== this.link) return; a.open = true; this.heard = Date.now(); a.send({ t: 'phone', pid: this.pid, sid: this.sid }); }
  _fail(a, why, missing) {
    if (a !== this.link) return; this._drop(); this.lostAt ||= Date.now(); this.tries++; this.why = missing ? 'missing' : 'stuck';
    this.onStatus(why || (this.tries > 3 ? 'Still trying to reach the game… Tap to try now.' : 'Reconnecting…'));
    this.timer = setTimeout(() => { if (!document.hidden) this._dial(); }, missing ? Math.max(1200, BACKOFF[Math.min(4, this.tries)]) : BACKOFF[Math.min(4, this.tries - 1)]);
  }
  _got(a, m) {
    if (a !== this.link) return; // an older line talking: not our problem
    if (typeof m === 'string') { try { m = JSON.parse(m); } catch { return; } } if (!m || typeof m !== 'object') return;
    this.heard = Date.now();
    if (m.t === 'ping') { if (this.mode === 'peer') a.send({ t: 'pong' }); return; }
    if (m.t === 'hey') { this.heyN = m.n; return; }
    if (m.t === 'moved') { this.moved = true; this._drop(); this.lostAt = 0; }
    if (m.t === 'welcome') {
      clearTimeout(a.timer); a.welcome = this.everIn = true; this.tries = 0; this.lostAt = 0; this.pid = m.pid; this.onStatus('');
      this.onMsg(m); const box = this.outbox; this.outbox = []; for (const x of box) if (x.m.t === 'join' || Date.now() - x.at < 8000) a.send(x.m); return;
    }
    this.onMsg(m);
  }
  // Some phones' browsers can't make a new connection after a long sleep until the page is
  // loaded again. It's safe: the race screen remembers everything. At most once a minute or so.
  _lastResort() {
    if (this.why === 'missing' || navigator.onLine === false || document.activeElement?.tagName === 'INPUT') return;
    try { if (Date.now() - Number(sessionStorage.getItem('mm:reload') || 0) < 80000) return; sessionStorage.setItem('mm:reload', Date.now()); } catch { return; }
    location.reload();
  }

  // ---------------- local server ----------------
  _ws(a) {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    a.send = (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }; a.close = () => ws.close();
    ws.onopen = () => this._up(a);
    ws.onmessage = (e) => this._got(a, e.data);
    ws.onclose = ws.onerror = () => this._fail(a);
  }

  // ---------------- peer-to-peer ----------------
  async _peer(a) {
    const Peer = await loadPeerJS(); if (a !== this.link) return;
    // a brand new introduction each time: the last one may have gone stale in someone's pocket
    const peer = new Peer(PEER_PREFIX + 'p' + randId() + randId(), { debug: 0 }); a.close = () => peer.destroy();
    peer.on('open', () => {
      if (a !== this.link || a.conn) return;
      const conn = a.conn = peer.connect(PEER_PREFIX + this.room, { reliable: true });
      if (!conn) { this._fail(a); return; }
      a.send = (m) => { if (conn.open) { try { conn.send(m); } catch { /* closing */ } } };
      a.close = () => { try { conn.close(); } catch { /* ignore */ } peer.destroy(); };
      conn.on('open', () => { this._up(a); setTimeout(() => { if (a === this.link) { try { peer.disconnect(); } catch { /* ignore */ } } }, 15000); }); // introduced: no need to stay on the line
      conn.on('data', (m) => this._got(a, m));
      conn.on('close', () => this._fail(a)); conn.on('error', () => this._fail(a));
    });
    peer.on('error', (err) => {
      if (a.open) return; // only the introduction service; we're already talking directly
      if (err?.type === 'peer-unavailable') this._fail(a, `Can’t find game ${this.room}. Is it open on the TV? Still looking…`, true);
      else this._fail(a);
    });
    peer.on('disconnected', () => { if (!a.open) this._fail(a); });
  }
}
