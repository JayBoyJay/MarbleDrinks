// Race screen controller: owns the game state, talks to phones via the local
// server, and drives the lobby -> countdown -> race -> results loop.
import { World } from './render.js';
import { Director } from './camera.js';
import { generateTrack, THEMES, THEME_KEYS, PARTS, sectionAt } from './track.js';
import { RaceSim, BOOSTS_PER_RACE, BOOST_COOLDOWN, progress } from './sim.js';
import { createParty, COIN_WORTH, LUCKY, UNLUCKY } from './party.js';
import { Sfx } from './sfx.js';
import { Midnight } from './midnight.js';
import { Show } from './show.js';
import { Awards } from './awards.js';
import { chooseWeather, WEATHER } from './fx.js';
import { nextSpecial, EVERY } from './specials.js';
import { SKINS, UNLOCKS, SKIN_BY_ID, skinPreview, registerCustomSkin, isCustomSkin, customSkinId, skinName, hasCustomSkin, skinColor } from '../skins.js';
import { POWERS, REACTIONS } from '../powers.js';
import { HostNet } from '../net.js';
import { qrSvg } from '../qr.js';
import { HATS, HAT_IDS } from '../hats.js';
import { Commentator, NTH, words } from './commentator.js';
import { boothNames } from './delivery.js';
import { DEFAULT_VOICES, GOOD_FOR_THIS } from './voices.js';

const $ = (id) => document.getElementById(id);
const BOT_NAMES = ['Rollo', 'Clink', 'Pebbles', 'Sir Bounce', 'Glassy', 'Swirly', 'Mibs', 'Bonk', 'Taw', 'Shooter'];
const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const PICK_TIMEOUT = 40;
const BRIBE_TIME = 12;            // the winner has to listen to offers this long before choosing
const DRAFT_TIME = 35;            // seconds to pick a marble in betting mode
const NEXT_RACE = { betting: 14, race: 20 }; // seconds of results before the next one starts by itself
const AFTER_WIN_TIMEOUT = 25;

// ---------------- persistent state ----------------
const store = {
  load(k, d) { try { const v = JSON.parse(localStorage.getItem('mm:' + k)); return v ?? d; } catch { return d; } },
  save(k, v) { try { localStorage.setItem('mm:' + k, JSON.stringify(v)); } catch {} },
};

const state = {
  phase: 'lobby',
  players: new Map(Object.entries(store.load('players', {})).map(([pid, p]) => [pid, { ...p, connected: false, ready: false }])),
  tally: store.load('tally', {}),
  settings: { bots: 3, boosts: true, steer: 'off', pickups: true, camera: 'carousel', mode: 'betting', auto: true, sfx: true, vol: 0.7, midnight: true, show: 'lots', specials: true, weather: 'random', banned: [], commentator: true, tempo: 'quick', voices: { kitten: [...DEFAULT_VOICES.kitten] }, aiWriter: false, aiModel: '', theme: 'random', length: 'medium', ...store.load('settings', {}) },
  track: null,
  sim: null,
  raceTime: 0,
  results: null,
  countdownT: 0,
  raceNo: store.load('raceNo', 0), // races finished tonight; every fifth has a twist
  special: null,
  weather: 'clear',
};

// settings saved by older versions: switch them to the new per-player split screen once
if ((state.settings.v || 0) < 3) { state.settings.camera = 'carousel'; state.settings.mode = 'betting'; state.settings.v = 3; store.save('settings', state.settings); }

if (typeof state.settings.show === 'boolean') state.settings.show = state.settings.show ? 'lots' : 'off';

function savePlayers() {
  const out = {};
  for (const [pid, p] of state.players) out[pid] = { pid, name: p.name, skin: p.skin, photo: p.photo, hat: p.hat };
  store.save('players', out);
}

// ---------------- photo skins ----------------
const PHOTO_MAX = 400_000; // characters of data URL (a 256px JPEG is ~30-60k)
function loadPhoto(pid, photo) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { registerCustomSkin(customSkinId(pid), img, photo.mode); resolve(true); };
    img.onerror = () => resolve(false);
    img.src = photo.data;
  });
}
// small preview images for custom skins, so phones can show other players' photo marbles
const thumbCache = new Map();
function thumbOf(skin, size = 64) {
  if (!isCustomSkin(skin) || !hasCustomSkin(skin)) return null;
  const key = skin + ':' + size;
  if (!thumbCache.has(key)) thumbCache.set(key, skinPreview(skin, size));
  return thumbCache.get(key);
}
function clearThumbs(skin) { for (const k of [...thumbCache.keys()]) if (k.startsWith(skin + ':')) thumbCache.delete(k); }

// ---------------- 3D world ----------------
const world = new World($('scene'));
const director = new Director(world);
let subTimer = null;
let voiceNote = '', aiNote = '';
function showBoothNotes() { $('voiceStatus').textContent = voiceNote; $('aiStatus').textContent = state.settings.aiWriter ? aiNote : ''; }
const caster = new Commentator({
  onCaption: (text, who, speaker = 0, secs = 4) => {
    const el = $('subtitle');
    el.textContent = '';
    if (text) { const b = document.createElement('b'); b.textContent = who || ''; el.append(b, text); }
    el.classList.toggle('mate', speaker === 1);
    el.classList.toggle('hidden', !text);
    clearTimeout(subTimer); if (text) subTimer = setTimeout(() => el.classList.add('hidden'), Math.max(5, secs + 1.2) * 1000);
  },
  onStatus: (msg) => { voiceNote = msg; showBoothNotes(); },
  onAiStatus: (msg) => { aiNote = msg; showBoothNotes(); },
  onTalk: (on) => sfx.duck(on), // the crowd drops down while somebody's talking
});

function newTrack() {
  const theme = state.settings.theme === 'random' ? THEME_KEYS[Math.floor(Math.random() * THEME_KEYS.length)] : state.settings.theme;
  state.track = generateTrack({ theme, length: state.settings.length, banned: state.settings.banned });
  state.weather = chooseWeather(theme, state.settings.weather);
  world.buildTrack(state.track, state.weather);
  director.setMode('orbit');
  renderTrackCard();
  pushViews();
}

// ---------------- networking ----------------
// Phones connect peer-to-peer (GitHub Pages) or through the local Wi-Fi server; see js/net.js.
const net = new HostNet({
  onEvent: (m) => onServer(m),
  onStatus: (text, ok) => { netStatus = ok ? '' : text; renderJoin(); findVoices(); findAi(); },
  onReady: () => { renderJoin(); pushViews(); findVoices(); findAi(); },
});
net.missing = () => [...state.players.values()].some((p) => !p.connected && !p.out);
let netStatus = 'Connecting…';
function sendTo(pid, msg) { net.send(pid, msg); }
const sfx = new Sfx();
const betting = () => state.settings.mode === 'betting';
// who a camera belongs to: the player's name and the marble's
director.who = (m) => (betting() ? { player: m.backer || '', marble: m.name } : m.bot ? { player: '', marble: m.name } : { player: m.name, marble: skinName(m.skin) });
// the marble a player is racing or backing right now
function marbleOf(pid) { return (state.sim && state.phase !== 'lobby' && state.phase !== 'draft' && state.sim.marbles.find((m) => m.owner === pid)) || null; }
function ensureTally(pid) { const p = state.players.get(pid); return (state.tally[pid] ||= { name: p?.name || '?', skin: p?.skin || 'ruby', pts: 0, wins: 0, podiums: 0, races: 0, drinks: 0, sips: 0, gaveDrinks: 0, gaveSips: 0, lasts: 0, crowns: 0 }); }
const saveTally = () => store.save('tally', state.tally);
// betting mode: the draw, wallets, shop, drink approvals and bribes
const party = createParty({
  state, store, net, sendTo, sfx, marbleOf, ensureTally, saveTally,
  pushViews: () => pushViews(), pushView: (pid) => pushView(pid), feedLine: (t) => feedLine(t), nameOf: (id) => nameOf(id), connected: () => connectedHumans(),
  onClaim: (m, who) => { // somebody dropped in mid-race
    m.color = skinColor(m.skin); world.relabel(m.id, betting() ? `${m.name} · ${who}` : who);
    feedLine(`🎲 ${who} jumps in on ${m.name}`); caster.line('claimed', { a: m.name, who }, 1.8, 5); sfx.play('coin');
  },
  onTrail: (id, trail) => world.setTrail(id, trail),
});
const cinema = new Show({ world, director, sfx, caster, name: (m) => (betting() && m.backer ? `${m.name} (${m.backer})` : m.name) });
cinema.onDone = () => { if (state.phase === 'results') renderResults(); };
const awards = new Awards({
  sfx, caster, tell: (pid, text) => sendTo(pid, { t: 'note', text, kind: 'good' }), onEnd: () => {},
  people: () => [...new Set([...state.players.keys(), ...Object.keys(state.tally)])].map((pid) => ({ pid, name: nameOf(pid), skin: state.players.get(pid)?.skin || state.tally[pid]?.skin, t: state.tally[pid] || {}, w: party.peek(pid) })),
});
function startAwards() { unlockAudio(); if (!awards.start()) toast('Finish a race first, then hand out the trophies.'); }
// an emoji from somebody's phone drifts up the screen
const reactAt = new Map();
function react(pid, i) {
  const e = REACTIONS[i], p = state.players.get(pid), now = performance.now(), box = $('floats'); if (!e || !p || now - (reactAt.get(pid) || 0) < 300 || box.children.length > 36) return; reactAt.set(pid, now);
  const d = document.createElement('div'), b = document.createElement('i'), s = document.createElement('span'); b.textContent = e; s.textContent = p.name; d.append(b, s); d.style.left = 4 + Math.random() * 64 + '%'; d.style.setProperty('--sway', (Math.random() - 0.5) * 90 + 'px'); d.onanimationend = (x) => { if (x.target === d) d.remove(); }; box.append(d); sfx.play('pop');
}
const midnight = new Midnight({ sfx, onTakeover: (left, year) => { caster.stop(); net.broadcast({ t: 'midnight', left, year }); }, onEnd: () => { net.broadcast({ t: 'midnight', left: null }); } });

function onServer(m) {
  if (m.t === 'all-gone') { for (const p of state.players.values()) p.connected = false; renderLobby(); return; }
  if (m.t === 'phones') { for (const pid of m.pids) markConnected(pid, true); }
  else if (m.t === 'phone-connect') markConnected(m.pid, true);
  else if (m.t === 'phone-disconnect') markConnected(m.pid, false);
  else if (m.t === 'phone-msg') onPhone(m.pid, m.msg);
  else if (m.t === 'replaced') toast('Race screen opened in another tab — this one is now inactive.');
}

function markConnected(pid, on) {
  const p = state.players.get(pid);
  if (p) { p.connected = on; if (!on && state.phase === 'lobby') p.ready = false; }
  renderLobby();
  pushView(pid);
}

function freeSkin() {
  const taken = new Set([...state.players.values()].map((p) => p.skin));
  const free = SKINS.filter((s) => !taken.has(s.id));
  return (free.length ? free : SKINS)[Math.floor(Math.random() * (free.length || SKINS.length))].id;
}

function onPhone(pid, msg) {
  let p = state.players.get(pid);
  if (party.onPhone(pid, msg, p)) { if (['claim', 'lock', 'dip', 'drink', 'vouch'].includes(msg.t)) renderDraft(true); if (msg.t === 'bribe' || msg.t === 'unbribe') { if (state.phase === 'results') renderResults(); } return; }
  if (msg.t === 'react') { react(pid, msg.i); return; }
  const mb = marbleOf(pid);
  switch (msg.t) {
    case 'join': {
      const name = String(msg.name || '').trim().slice(0, 16) || 'Player';
      if (!p) {
        sfx.play('pop');
        p = { pid, name, skin: freeSkin(), connected: true, ready: false };
        state.players.set(pid, p);
        feedLine(`👋 ${name} joined`);
      } else p.name = name;
      if (state.tally[pid]) state.tally[pid].name = name;
      savePlayers();
      break;
    }
    case 'thumb?': { if (hasCustomSkin(msg.skin)) sendTo(pid, { t: 'thumb', skin: msg.skin, data: thumbOf(msg.skin, 168) }); return; }
    case 'photo': {
      if (!p || typeof msg.data !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(msg.data) || msg.data.length > PHOTO_MAX) break;
      const photo = { data: msg.data, mode: msg.mode === 'wrap' ? 'wrap' : 'face' };
      loadPhoto(pid, photo).then((ok) => {
        if (!ok) return;
        const id = customSkinId(pid);
        clearThumbs(id);
        p.photo = photo; p.skin = id;
        savePlayers(); party.restyle(pid); for (const o of state.players.keys()) sendTo(o, { t: 'thumb', skin: id, data: thumbOf(id, 168) }); renderLobby(); pushViews();
      });
      return;
    }
    case 'hat': {
      if (p && HAT_IDS.includes(msg.hat)) { p.hat = msg.hat; savePlayers(); party.restyle(pid); }
      break;
    }
    case 'skin': {
      if (!p) break;
      if (isCustomSkin(msg.skin)) { if (msg.skin === customSkinId(pid) && p.photo) { p.skin = msg.skin; savePlayers(); party.restyle(pid); } break; }
      if (!SKIN_BY_ID[msg.skin]) break;
      const need = SKIN_BY_ID[msg.skin].need || 0;
      if ((state.tally[pid]?.crowns || 0) < need) { sendTo(pid, { t: 'note', text: `Beat every other player ${need === 1 ? 'once' : need + ' times'} to unlock that one.`, kind: 'bad' }); break; }
      const takenBy = [...state.players.values()].find((o) => o.skin === msg.skin && o.pid !== pid);
      if (!takenBy || betting()) { p.skin = msg.skin; savePlayers(); party.restyle(pid); }
      break;
    }
    case 'ready': {
      if (!p) break;
      p.ready = !!msg.v; if (p.ready) p.out = false;
      if (state.phase === 'results' && p.ready) maybeLeaveResults();
      break;
    }
    case 'out': { if (p) { p.out = !!msg.v; p.ready = false; } break; }
    case 'jump': {
      // a hop costs a coin when there are coins to spend
      if (!p || !mb || state.paused || state.phase !== 'race') return;
      const w = betting() ? party.wallet(pid) : null;
      if (w && w.coins < 1) { sendTo(pid, { t: 'note', text: 'A jump costs 1 coin. Win some in Games.', kind: 'bad' }); return; }
      if (state.sim.jump(mb.id) && w) { w.coins--; party.save(); }
      pushView(pid);
      return;
    }
    case 'steer': {
      if (p && !state.paused && (state.phase === 'race' || state.phase === 'finishing') && state.settings.steer === 'tilt' && mb) state.sim.setSteer(mb.id, msg.v);
      return; // high-frequency message: no lobby re-render
    }
    case 'power': {
      if (p && !state.paused && state.phase === 'race' && state.settings.pickups && mb) state.sim.usePower(mb.id);
      pushView(pid); return;
    }
    case 'boost': {
      if (p && !state.paused && state.phase === 'race' && state.settings.boosts && mb) state.sim.boost(mb.id);
      pushView(pid); return;
    }
    case 'pick': {
      if (state.phase === 'results') resolvePick(pid, msg.target);
      break;
    }
    case 'leave': {
      // walk away any time; coins and points are kept for when they come back
      if (p) {
        if (mb) { mb.owner = null; mb.backer = null; mb.bot = true; world.relabel(mb.id, mb.name); }
        party.forget(pid); state.players.delete(pid); savePlayers(); feedLine(`👋 ${p.name} left the game`);
      }
      break;
    }
  }
  renderLobby();
  pushViews();
  checkAutoStart();
}

// what each phone should show
function viewFor(pid) {
  const p = state.players.get(pid);
  const all = [...state.players.values()];
  const v = {
    t: 'view', phase: state.phase,
    you: p ? { joined: true, name: p.name, skin: p.skin, hat: p.hat || 'none', ready: !!p.ready, out: !!p.out, hasPhoto: !!p.photo, crowns: state.tally[pid]?.crowns || 0 } : { joined: false },
    taken: betting() ? [] : all.filter((o) => o.pid !== pid).map((o) => o.skin),
    players: state.phase !== 'lobby' ? [] : all.map((o) => ({ name: o.name, skin: o.skin, ready: !!o.ready, connected: !!o.connected, you: o.pid === pid })),
    boostsOn: state.settings.boosts,
    tilt: state.settings.steer === 'tilt',
    secureUrl: net.secureUrl || null,
    track: state.track ? { name: THEMES[state.track.theme].name } : null,
    countdown: state.phase === 'countdown' ? Math.ceil(state.countdownT) : null,
    paused: !!state.paused,
    special: state.special && state.phase !== 'lobby' ? { id: state.special.id, name: state.special.name, icon: state.special.icon, desc: state.special.desc } : null,
  };
  party.view(pid, v);
  // what the phone needs to draw its own radar: the track seed (phones rebuild
  // the identical track) and who's in the race; positions stream separately
  if (['countdown', 'race', 'finishing'].includes(state.phase) && state.sim) {
    const tr = state.sim.track;
    v.field = {
      track: { seed: tr.seed, theme: tr.theme, lengthKey: tr.lengthKey, banned: state.settings.banned },
      pickupsOn: state.settings.pickups,
      marbles: state.sim.marbles.map((m) => ({ id: m.id, name: m.name, color: skinColor(m.skin), bot: m.bot, you: m.owner === pid })),
    };
  }
  if ((state.phase === 'race' || state.phase === 'finishing') && state.sim) {
    const st = state.sim.ranking();
    const idx = st.findIndex((m) => m.owner === pid);
    if (idx >= 0) {
      const m = st[idx];
      v.race = { place: idx + 1, total: st.length, boosts: m.boosts, cd: Math.max(0, m.boostCd), maxBoosts: Math.max(BOOSTS_PER_RACE, m.boosts), cooldown: BOOST_COOLDOWN, finished: m.finished, progress: Math.min(1, Math.max(0, progress(m)) / state.sim.track.finishS) };
      v.race.pickupsOn = state.settings.pickups;
      v.race.power = m.power ? { key: m.power, ...POWERS[m.power] } : null;
      v.race.pickCount = m.pickCount || 0;
      v.race.replaced = m.lastReplaced ? { key: m.lastReplaced, ...POWERS[m.lastReplaced] } : null;
      v.race.status = m.glueT > 0 ? '🍯 Stuck in glue!' : m.anchorT > 0 ? '⚓ Dragging an anchor' : m.slideT > 0 ? '🛢️ Sliding on oil!' : m.bubbleT > 0 ? '🫧 Floating' : m.slipT > 0 ? '💨 In the slipstream…' : m.mirrorT > 0 ? '🪞 Mirror shield up' : m.gripT > 0 ? '🧗 Super grip' : m.shrinkT > 0 ? '🐜 Tiny and nippy' : m.zapT > 0 ? '⚡ Zapped!' : m.starT > 0 ? '⭐ Star power!' : m.bigT > 0 ? '🗿 You are enormous' : m.rocketT > 0 ? '🎆 Flying!' : m.hold?.type === 'fall' ? '🕳️ Down the trapdoor!' : m.hold?.type === 'sling' ? '🪃 In the slingshot…' : m.spinT > 0 ? '🍌 Spinning out!' : m.squashT > 0 ? '🥞 Squashed!' : m.hold?.type === 'cup' ? '🥤 Stuck in a cup!' : m.hold?.type === 'pipe' ? '❓ In a mystery pipe…' : m.hold?.type === 'whirl' ? '🌀 Going round the whirlpool' : m.hold?.type === 'spin' ? '💿 On the decks!' : m.waitT > 0 ? '🚧 Drawbridge is up' : m.frozenT > 0 ? '🧊 Frozen!' : m.scrambleT > 0 ? '🌀 Steering scrambled!' : m.ghostT > 0 ? '👻 Ghost mode' : m.magnetT > 0 ? '🧲 Magnet on' : m.shieldT > 0 ? '🛡️ Shielded' : '';
    } else v.race = { spectator: true };
  }
  if (state.phase === 'results' && state.results) {
    const R = state.results;
    const mine = R.order.findIndex((o) => o.id === pid);
    v.results = {
      place: mine >= 0 ? mine + 1 : null, total: R.order.length,
      winner: R.order[0]?.name,
      bestHuman: R.humans[0]?.id === pid && R.order[0]?.id !== pid,
      openIn: Math.max(0, Math.ceil(R.openIn)),
      picks: R.picks.filter((k) => k.by === pid && !k.target).map((k) => ({ kind: k.kind, offers: betting() ? party.offers(k.kind, pid) : {}, options: R.humans.filter((h) => h.id !== pid).map((h) => ({ pid: h.id, name: nameOf(h.id), skin: h.skin })) })),
      nextIn: R.done && state.settings.auto ? Math.max(0, Math.ceil(R.nextIn)) : null,
      paid: R.paid?.[pid] ?? null,
      waiting: R.picks.filter((k) => !k.target).map((k) => ({ kind: k.kind, by: nameOf(k.by) })),
      damage: R.done ? (R.damage[pid] || { drinks: 0, sips: 0, why: [] }) : null,
      allDamage: R.done ? Object.entries(R.damage).map(([id, d]) => ({ name: nameOf(id), skin: skinOf(id), ...d })) : null,
      done: R.done,
    };
  }
  return v;
}
function nameOf(id) { return state.players.get(id)?.name || state.tally[id]?.name || '?'; }
// on the results screen that's the marble they raced; anywhere else, their own
function skinOf(id) { return state.results?.humans.find((h) => h.id === id)?.skin || state.players.get(id)?.skin || state.tally[id]?.skin || 'ruby'; }

let viewQueued = false;
function pushViews() {
  if (viewQueued) return; viewQueued = true;
  queueMicrotask(() => { viewQueued = false; for (const pid of state.players.keys()) pushView(pid); });
}
function pushView(pid) { sendTo(pid, viewFor(pid)); }

// ---------------- lobby ----------------
function humans() { return [...state.players.values()]; }
function connectedHumans() { return humans().filter((p) => p.connected); }

function renderLobby() {
  $('botCount').textContent = state.settings.bots;
  for (const [seg, key] of [['boostSeg', 'boosts'], ['pickSeg', 'pickups'], ['steerSeg', 'steer'], ['camSeg', 'camera'], ['modeSeg', 'mode'], ['autoSeg', 'auto'], ['sfxSeg', 'sfx'], ['mnSeg', 'midnight'], ['showSeg', 'show'], ['specSeg', 'specials'], ['wxSeg', 'weather'], ['comSeg', 'commentator'], ['aiSeg', 'aiWriter'], ['tempoSeg', 'tempo'], ['themeSeg', 'theme'], ['lenSeg', 'length']]) {
    for (const b of $(seg).querySelectorAll('button')) {
      const val = ['boosts', 'pickups', 'commentator', 'aiWriter', 'auto', 'sfx', 'midnight', 'specials'].includes(key) ? (b.dataset.v === 'on') : b.dataset.v;
      b.classList.toggle('on', state.settings[key] === val);
    }
  }
  const grid = $('pgrid'); grid.textContent = '';
  for (const p of humans()) {
    const d = document.createElement('div');
    d.className = 'pcard' + (p.ready ? ' ready' : '') + (p.connected ? '' : ' off');
    d.innerHTML = `<img alt=""><div style="min-width:0"><div class="nm"></div><div class="st"></div></div><button class="x" title="Remove">✕</button>`;
    d.querySelector('img').src = skinPreview(p.skin, 80);
    d.querySelector('.nm').textContent = p.name;
    d.querySelector('.st').textContent = !p.connected ? 'offline' : p.ready ? 'READY' : skinName(p.skin);
    d.querySelector('.x').onclick = () => { state.players.delete(p.pid); net.kick(p.pid); savePlayers(); renderLobby(); pushViews(); };
    grid.appendChild(d);
  }
  $('botRow').classList.toggle('hidden', betting()); $('botRow2').classList.toggle('hidden', betting());
  $('startBtn').textContent = betting() ? 'Start betting' : 'Start race';
  for (let i = 0; i < (betting() ? 0 : state.settings.bots); i++) {
    const d = document.createElement('div');
    d.className = 'pcard'; d.style.opacity = 0.6;
    d.innerHTML = `<div style="width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,0.12);display:grid;place-items:center">🤖</div><div><div class="nm"></div><div class="st">CPU</div></div>`;
    d.querySelector('.nm').textContent = BOT_NAMES[i];
    grid.appendChild(d);
  }
  const ch = connectedHumans();
  const ready = ch.filter((p) => p.ready).length;
  $('readyNote').textContent = ch.length === 0
    ? (state.settings.bots >= 2 ? 'No phones yet — you can still watch a CPU race.' : 'Waiting for players to join…')
    : `${ready}/${ch.length} ready — starts automatically when everyone is ready`;
  if (betting() && !ch.length) $('readyNote').textContent = 'Scan the code to join. You can also start now and let people drop in.';
  $('startBtn').disabled = !betting() && ch.length + state.settings.bots < 2;
  renderTally();
}

function renderTrackCard() {
  const tr = state.track;
  $('trackName').textContent = THEMES[tr.theme].name;
  const chips = $('trackChips'); chips.textContent = '';
  const seen = new Set();
  for (const s of tr.sections) {
    if (['start', 'finish', 'bend'].includes(s.mod) || seen.has(s.label)) continue;
    seen.add(s.label);
    const c = document.createElement('span'); c.className = 'chip'; c.textContent = s.label; chips.appendChild(c);
  }
  renderParts();
  const len = document.createElement('span'); len.className = 'chip'; len.style.background = 'var(--hot)';
  len.textContent = `${Math.round(tr.finishS)} m`; chips.appendChild(len);
  if (state.weather !== 'clear') { const w = document.createElement('span'); w.className = 'chip'; w.textContent = `${WEATHER[state.weather].icon} ${WEATHER[state.weather].name}`; chips.appendChild(w); }
}

function renderTally() {
  const rows = Object.entries(state.tally).sort((a, b) => b[1].pts - a[1].pts || b[1].wins - a[1].wins);
  const tb = $('tallyBody'); tb.textContent = '';
  if (!rows.length) { tb.innerHTML = '<tr><td colspan="6" class="note">No races yet.</td></tr>'; return; }
  rows.forEach(([pid, t], i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i + 1}</td><td><img alt=""><span></span></td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n"></td>`;
    tr.querySelector('img').src = skinPreview(t.skin || 'ruby', 44);
    tr.querySelector('span').textContent = t.name;
    const tds = tr.querySelectorAll('td.n');
    tds[0].textContent = t.pts; tds[1].textContent = t.wins; tds[2].textContent = t.drinks; tds[3].textContent = t.sips;
    tb.appendChild(tr);
  });
}

function bindLobby() {
  for (const b of document.querySelectorAll('[data-bots]')) b.onclick = () => { state.settings.bots = Math.max(0, Math.min(8, state.settings.bots + Number(b.dataset.bots))); saveSettings(); };
  for (const b of $('boostSeg').querySelectorAll('button')) b.onclick = () => { state.settings.boosts = b.dataset.v === 'on'; saveSettings(); pushViews(); };
  for (const b of $('comSeg').querySelectorAll('button')) b.onclick = () => { state.settings.commentator = b.dataset.v === 'on'; caster.enabled = state.settings.commentator; if (!caster.enabled) caster.stop(); saveSettings(); };
  for (const b of $('tempoSeg').querySelectorAll('button')) b.onclick = () => { state.settings.tempo = b.dataset.v; applyVoiceSettings(); saveSettings(); };
  for (const b of $('actSeg').querySelectorAll('button')) b.onclick = () => { state.settings.act = b.dataset.v === 'on'; applyVoiceSettings(); saveSettings(); caster.engine.hello(); };
  for (const [sel, i] of [['voiceSel', 0], ['voiceSel2', 1]]) $(sel).onchange = () => { state.settings.voices.kitten[i] = $(sel).value; applyVoiceSettings(); saveSettings(); };
  for (const [seg, key] of [['autoSeg', 'auto'], ['sfxSeg', 'sfx'], ['mnSeg', 'midnight'], ['specSeg', 'specials']]) for (const b of $(seg).querySelectorAll('button')) b.onclick = () => { state.settings[key] = b.dataset.v === 'on'; applySound(); saveSettings(); pushViews(); };
  for (const b of $('showSeg').querySelectorAll('button')) b.onclick = () => { state.settings.show = b.dataset.v; applySound(); saveSettings(); };
  for (const b of $('modeSeg').querySelectorAll('button')) b.onclick = () => {
    if (state.settings.mode === b.dataset.v) return;
    state.settings.mode = b.dataset.v; state.settings.camera = betting() ? 'carousel' : 'players'; director.style = state.settings.camera;
    for (const p of state.players.values()) p.ready = false;
    saveSettings(); pushViews();
  };
  $('vol').value = state.settings.vol; $('vol').oninput = () => { state.settings.vol = Number($('vol').value); applySound(); store.save('settings', state.settings); sfx.play('coin'); };
  $('mnTest').onclick = () => midnight.test();
  for (const b of $('wxSeg').querySelectorAll('button')) b.onclick = () => { state.settings.weather = b.dataset.v; saveSettings(); newTrack(); };
  $('awardsBtn').onclick = $('awardsBtn2').onclick = startAwards;
  applySound();
  $('voiceTest').onclick = () => {
    unlockAudio(); const was = caster.enabled; caster.enabled = true;
    caster.stop();
    caster.say("[excited] Welcome to Marble Mayhem! I'm {me}, and I'll be calling every (((single))) bump tonight!", 2.5, 40, { speaker: 0, energy: 0.9 });
    caster.say("[joyful] And I'm {me}. <laugh> I'm mostly here for the drinks.", 2.4, 40, { speaker: 1, energy: 0.5 });
    if (state.settings.aiWriter) caster.aiLine('Say hello to the party and tell them what you are looking forward to.', `Track: ${THEMES[state.track.theme].name}, about to start.`, 2.3, 40);
    if (!was) setTimeout(() => { caster.enabled = state.settings.commentator; }, 15000);
  };
  state.settings.voices = { kitten: [...DEFAULT_VOICES.kitten], ...(state.settings.voices || {}) };
  caster.engine.onVoices = () => applyVoiceSettings();
  applyVoiceSettings();
  // which computers the voices and the AI come from
  const S = state.settings;
  hostPicker({ seg: 'voiceSeg', row: 'voiceHostRow', label: 'voiceHostLabel', input: 'voiceHost', list: 'voiceHosts', button: 'voiceConnect', key: 'voice', say: (t) => { voiceNote = t; showBoothNotes(); }, connect: (at) => { if (S.actFor !== at) { S.actFor = at; S.act = null; caster.engine.act = null; } return caster.engine.connect(at); } });
  const ai = hostPicker({ seg: 'aiFromSeg', row: 'aiHostRow', label: 'aiHostLabel', input: 'aiHost', list: 'aiHosts', button: 'aiConnect', key: 'ai', say: (t) => { aiNote = t; showBoothNotes(); }, connect: (at) => caster.banter.connect(at, {}, S.aiModel || net.info?.llmModel) });
  const aiRows = () => { for (const e of document.querySelectorAll('.aiOnly')) e.classList.toggle('off', !S.aiWriter); };
  caster.banter.onModels = renderModels; renderModels(); aiRows();
  // the voices already come from another computer? The AI may well be on the same one
  const awayBtn = $('aiFromSeg').querySelectorAll('button')[1], pickAway = awayBtn.onclick; awayBtn.onclick = () => { if (!$('aiHost').value.trim() && S.voiceAway && S.voiceHost) $('aiHost').value = S.voiceHost.replace(/^https?:\/\//, '').replace(/[:/].*$/, ''); pickAway(); };
  $('aiModel').onchange = () => { caster.banter.use($('aiModel').value); };
  for (const b of $('aiSeg').querySelectorAll('button')) b.onclick = () => { S.aiWriter = b.dataset.v === 'on'; applyVoiceSettings(); saveSettings(); aiRows(); showBoothNotes(); if (S.aiWriter && !caster.banter.link) ai.go(); };
  for (const b of $('camSeg').querySelectorAll('button')) b.onclick = () => { state.settings.camera = b.dataset.v; director.style = b.dataset.v; saveSettings(); };
  for (const b of $('pickSeg').querySelectorAll('button')) b.onclick = () => { state.settings.pickups = b.dataset.v === 'on'; saveSettings(); pushViews(); };
  for (const b of $('steerSeg').querySelectorAll('button')) b.onclick = () => { state.settings.steer = b.dataset.v; saveSettings(); renderJoin(); pushViews(); };
  for (const b of $('themeSeg').querySelectorAll('button')) b.onclick = () => { state.settings.theme = b.dataset.v; saveSettings(); newTrack(); };
  for (const b of $('lenSeg').querySelectorAll('button')) b.onclick = () => { state.settings.length = b.dataset.v; saveSettings(); newTrack(); };
  $('reroll').onclick = () => newTrack();
  $('startBtn').onclick = () => { unlockAudio(); begin(); };
  $('draftGo').onclick = () => { unlockAudio(); startCountdown(); };
  $('draftMenu').onclick = () => goLobby(false);
  $('resetTally').onclick = () => { if (confirm('Reset the tally and everyone\'s coins?')) { state.tally = {}; store.save('tally', {}); state.raceNo = 0; store.save('raceNo', 0); state.special = null; party.reset(); renderTally(); pushViews(); } };
  $('fullscreen').onclick = () => { unlockAudio(); document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); };
  $('nextBtn').onclick = () => leaveResults(true);
  $('menuBtn').onclick = () => leaveResults(false);
  $('pauseBtn').onclick = () => setPaused(true);
  $('resumeBtn').onclick = () => setPaused(false);
  $('restartBtn').onclick = () => restartRace();
  $('exitBtn').onclick = () => exitToMenu();
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'f') $('fullscreen').click();
    if (midnight.active) { if (e.key === 'Escape') midnight.end(); return; }
    if (awards.active) { if (e.key === 'Escape') awards.end(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); awards.step(); } return; }
    if (cinema.active && e.key === 'Enter') { e.preventDefault(); cinema.skip(); return; }
    if ((e.key === 'Escape' || e.key === 'p' || e.key === ' ') && state.phase !== 'lobby') { e.preventDefault(); setPaused(!state.paused); }
    if (e.key === 'Enter' && state.phase === 'lobby' && !$('startBtn').disabled) $('startBtn').click();
  });
}
function applySound() { sfx.set(state.settings.sfx, state.settings.vol); midnight.enabled = state.settings.midnight; cinema.enabled = state.settings.show !== 'off'; cinema.lots = state.settings.show !== 'one'; }
// every track part, tap to ban or bring back
function renderParts() {
  const box = $('partChips'); box.textContent = '';
  for (const p of PARTS) {
    const off = state.settings.banned.includes(p.id), b = document.createElement('button');
    b.className = 'chip part' + (off ? ' off' : ''); b.textContent = p.label;
    b.onclick = () => { state.settings.banned = off ? state.settings.banned.filter((x) => x !== p.id) : [...state.settings.banned, p.id]; saveSettings(); newTrack(); };
    box.appendChild(b);
  }
}
function saveSettings() { store.save('settings', state.settings); renderLobby(); }

// The join QR. Online (GitHub Pages) it's a link with the room code; on the local
// server it's the Wi-Fi address. With the local server, tilt steering needs the
// secure (https) link, because phones only share motion sensors with secure pages.
let shownUrl = '';
function renderJoin() {
  const url = net.mode === 'ws' && state.settings.steer === 'tilt' && net.secureUrl ? net.secureUrl : net.joinUrl;
  if (!url) {
    $('qr').innerHTML = ''; $('url').textContent = netStatus || 'Connecting…';
    $('netnote').textContent = '';
    return;
  }
  if (url !== shownUrl) { for (const id of ['qr', 'qrMini', 'qrDraft']) $(id).innerHTML = qrSvg(url, { margin: 2 }); shownUrl = url; }
  for (const id of ['codeMini', 'codeDraft']) $(id).textContent = net.mode === 'peer' ? net.room : 'Join in';
  $('url').textContent = net.mode === 'peer' ? `Game code: ${net.room}` : url.replace(/^https?:\/\//, '');
  const secure = url === net.secureUrl;
  $('netnote').textContent = netStatus
    ? netStatus
    : net.mode === 'peer'
      ? 'Scan with any phone (Wi-Fi or mobile data). Or open this page’s address + /play.html and enter the code.'
      : url.includes('localhost')
        ? 'Could not find a Wi-Fi address — check the network, or start the server with HOST_IP set.'
        : secure ? 'Tilt mode uses a secure link: on the warning page tap “Advanced” → “Proceed” (or “Show details” → “visit this website” on iPhone).'
          : state.settings.steer === 'tilt' ? 'Tilt steering needs the secure link, which could not start. Check the terminal.'
            : 'Phones must be on the same Wi-Fi as this computer.';
}

function checkAutoStart() {
  if (state.phase !== 'lobby') return;
  const ch = connectedHumans();
  if (ch.length >= 1 && ch.every((p) => p.ready || p.out) && ch.some((p) => p.ready)) begin();
}

// ---------------- race flow ----------------
function show(id) {
  for (const x of ['lobby', 'draft', 'hud', 'results']) $(x).classList.toggle('hidden', x !== id);
  document.body.classList.toggle('res', id === 'results');
  // a small join code stays on screen, so anyone can scan in mid-race
  $('joinMini').classList.toggle('hidden', id !== 'hud');
}

function entrants() {
  if (betting()) return party.entrants();
  const list = connectedHumans().filter((p) => !p.out).map((p) => ({ id: p.pid, owner: p.pid, backer: p.name, trail: party.peek(p.pid).trail || null, name: p.name, skin: p.skin, color: skinColor(p.skin), hat: p.hat || 'none', bot: false }));
  const taken = new Set(list.map((e) => e.skin));
  const free = SKINS.filter((s) => !taken.has(s.id)).sort(() => Math.random() - 0.5);
  for (let i = 0; i < state.settings.bots; i++) list.push({ id: 'bot' + i, name: BOT_NAMES[i], skin: (free[i] || SKINS[i]).id, hat: Math.random() < 0.5 ? HATS[1 + Math.floor(Math.random() * (HATS.length - 1))].id : 'none', bot: true });
  return list;
}

// the lobby's start button: straight to the grid, or to picking marbles in betting mode
function begin() {
  if (state.phase !== 'lobby') return;
  if (betting()) startDraft(); else startCountdown();
}
// every fifth race has a twist, unless they're switched off
function planSpecial() {
  const n = state.raceNo + 1; if (!state.settings.specials || n % EVERY) { state.special = null; return; }
  if (state.special?.n !== n || (state.special.betting && !betting())) state.special = { ...nextSpecial(betting()), n };
}
const flipped = () => state.special?.id === 'flip';
// betting mode: a fresh track and a fresh draw of sixteen marbles to pick from
function startDraft() {
  state.phase = 'draft'; state.draftT = DRAFT_TIME; state.sim = null; draftSig = ''; planSpecial();
  party.draw(); world.prepare(party.field);
  director.setMode('orbit');
  show('draft'); renderDraft(true); pushViews(); sfx.play('pop');
}
function startCountdown() {
  if (state.phase !== (betting() ? 'draft' : 'lobby')) return;
  $('pauseBtn').classList.remove('hidden');
  const ents = entrants();
  if (ents.length < 2) { state.phase = 'lobby'; return; }
  if (!betting()) planSpecial();
  state.sim = new RaceSim(state.track, ents, Math.random, { pickups: state.settings.pickups, tilt: state.settings.steer === 'tilt', shop: betting(), boosts: state.settings.boosts, flip: flipped(), boostCount: state.special?.id === 'boosts' ? 6 : 0 });
  cinema.newRace(state.sim, flipped());
  world.setMarbles(ents);
  world.syncMarbles(state.sim.marbles, 0, true);
  state.phase = 'countdown';
  // a longer build-up when the booth is on, so the welcome can be heard
  state.countdownT = caster.enabled ? 6.999 : 3.999;
  state.lastCount = 99;
  state.calls = new Set();
  state.worstPos = new Map();
  director.setMode('grid');
  show('hud');
  $('hudTrack').textContent = THEMES[state.track.theme].name;
  $('hudSection').textContent = 'On the grid';
  $('hudSpecial').textContent = state.special ? `${state.special.icon} ${state.special.name}` : ''; $('hudSpecial').classList.toggle('hidden', !state.special);
  $('feed').textContent = '';
  caster.line('welcome', { track: THEMES[state.track.theme].name, n: words(ents.length) }, 2, 9);
  caster.line('world_' + state.track.theme, {}, 1.95, 10);
  const tallies = Object.values(state.tally);
  if (state.special) caster.line('special_' + state.special.id, {}, 2.1, 12);
  else if (tallies.length) {
    const top = [...tallies].sort((a, b) => b.pts - a.pts)[0];
    const thirsty = [...tallies].sort((a, b) => b.drinks - a.drinks)[0];
    const raceNo = Math.max(...tallies.map((t) => t.races)) + 1;
    const vars = { tallyLeader: top.name, thirsty: thirsty.name, thirstyDrinks: words(thirsty.drinks), raceNo: words(raceNo) };
    if (thirsty.drinks >= 2 || top.pts > 0) setTimeout(() => caster.line('welcomeTally', vars, 1.9, 8), 300);
  }
  caster.warm('grid'); caster.warm('go');
  renderStandings();
  pushViews();
}

function startRace() {
  state.phase = 'race';
  state.raceTime = 0;
  state.winnerTime = null;
  state.sim.start();
  director.setMode('race');
  $('countdown').innerHTML = '<div style="color:var(--gold)">GO!</div>';
  setTimeout(() => { if ($('countdown').textContent === 'GO!') $('countdown').textContent = ''; }, 900);
  sfx.play('go');
  caster.line('go', {}, 3, 2);
  pushViews();
}

function finishRace() {
  const sim = state.sim;
  state.phase = 'results';
  const st = sim.ranking();
  const order = st.map((m) => ({ id: m.owner || m.id, name: m.owner && betting() ? `${m.name} (${nameOf(m.owner)})` : m.owner ? nameOf(m.owner) : m.name, skin: m.skin, bot: !m.owner, time: m.finished ? m.finishTime : null, gap: m.finished ? null : Math.round(sim.track.finishS - m.s) }));
  const humansOrder = order.filter((o) => !o.bot);
  const N = humansOrder.length;
  const picks = [], fixed = [];
  if (N >= 2) {
    picks.push({ kind: 'drink', by: humansOrder[0].id, target: null });
    if (N >= 3) picks.push({ kind: 'sip', by: humansOrder[1].id, target: null });
    fixed.push({ kind: 'drink', id: humansOrder[N - 1].id, why: flipped() ? 'First home' : 'Last place' });
    if (N >= 3) fixed.push({ kind: 'sip', id: humansOrder[N - 2].id, why: flipped() ? 'Second home' : 'Second last' });
  }
  state.results = { order, humans: humansOrder, picks, fixed, damage: {}, done: picks.length === 0, startedAt: performance.now(), openIn: betting() && N >= 3 ? BRIBE_TIME : 0, nextIn: NEXT_RACE[state.settings.mode], paid: betting() ? party.settle(st) : null };
  // side bets, and the golden marble if there is one
  if (betting()) {
    state.results.grew = party.grew; state.results.golden = state.special?.id === 'golden' ? party.golden(st) : null; state.results.bets = party.settleBets(st[0]?.id, N >= 2 ? humansOrder[N - 1].id : null);
    if (state.results.golden) setTimeout(() => caster.line('goldenIs', { a: state.results?.golden?.name || '', who: state.results?.golden?.who || '' }, 2.7, 9), 600);
    if (state.results.bets[0]?.n >= 100) setTimeout(() => caster.line('sidebet', { who: state.results?.bets?.[0]?.who || '' }, 2.2, 14), 900);
  }
  state.raceNo++; store.save('raceNo', state.raceNo);
  // points & podium tally (humans only)
  order.forEach((o, i) => {
    if (o.bot) return;
    const t = ensureTally(o.id);
    t.name = nameOf(o.id); t.skin = o.skin;
    t.races++; t.pts += POINTS[i] || 0;
    if (i === 0) t.wins++;
    if (i < 3) t.podiums++;
  });
  if (N >= 2) state.tally[humansOrder[N - 1].id].lasts++;
  // beating every other player counts towards the special skins
  if (N >= 2) { const w = humansOrder[0].id, t = state.tally[w]; t.crowns = (t.crowns || 0) + 1; const u = UNLOCKS.find((s) => s.need === t.crowns); if (u) { sendTo(w, { t: 'note', text: `🔓 New skin unlocked: ${u.name}. Find it when you design your marble.`, kind: 'good' }); feedLine(`🔓 ${nameOf(w)} unlocked the ${u.name} skin`); } }
  sfx.race(0, 0.5);
  for (const p of state.players.values()) p.ready = false;
  if (betting()) party.raceOver();
  if (state.results.done) finalizeDamage();
  store.save('tally', state.tally);
  director.setMode('results');
  show('results');
  renderResults();
  cinema.begin(st.map((m) => ({ id: m.id, name: m.name, backer: betting() ? m.backer : null })));
  pushViews();
  if (!cinema.active) sfx.play('fanfare');
  if (humansOrder.length >= 2 && !flipped()) caster.line('lastHome', { a: nameOf(humansOrder[humansOrder.length - 1].id) }, 2.5, 8);
}

// settle one pick, and any bribes riding on it
function setPick(k, target) {
  k.target = target;
  if (!betting()) return;
  k.bribe = party.payBribes(k.kind, k.by, target);
  if (k.bribe) caster.line('bribed', { who: nameOf(k.by) }, 2.4, 6);
}
// for somebody who didn't choose: the biggest bribe, or anyone
function autoPick(k) {
  const ids = state.results.humans.map((h) => h.id).filter((id) => id !== k.by);
  setPick(k, (betting() && party.bestOffer(k.kind, k.by, ids)) || ids[Math.floor(Math.random() * ids.length)]);
}
function resolvePick(pid, target) {
  const R = state.results;
  if (R.openIn > 0) return; // still taking offers
  const pick = R.picks.find((k) => k.by === pid && !k.target);
  if (!pick || !R.humans.some((h) => h.id === target) || target === pid) return;
  setPick(pick, target);
  if (R.picks.every((k) => k.target)) finalizeDamage();
  renderResults();
  pushViews();
}

function finalizeDamage() {
  const R = state.results;
  const dmg = {};
  const add = (id, kind, why) => { const d = dmg[id] ||= { drinks: 0, sips: 0, why: [] }; d[kind === 'drink' ? 'drinks' : 'sips']++; d.why.push(why); };
  for (const k of R.picks) if (k.target) add(k.target, k.kind, `${k.kind === 'drink' ? 'Drink' : 'Sip'} from ${nameOf(k.by)}${k.bribe ? `, bribed by ${k.bribe.from.join(' and ')}` : ''}`);
  for (const f of R.fixed) add(f.id, f.kind, f.why);
  R.damage = dmg; R.done = true;
  const words = (d) => [d.drinks ? (d.drinks === 1 ? 'a drink' : `${d.drinks} drinks`) : '', d.sips ? (d.sips === 1 ? 'a sip' : `${d.sips} sips`) : ''].filter(Boolean).join(' and ');
  const list = Object.entries(dmg).map(([id, d]) => `${nameOf(id)}, ${words(d)}`).join('. ');
  if (list) setTimeout(() => caster.line('damage', { list }, 2, 12), 1200);
  if (caster.ai) setTimeout(() => caster.aiLine('The race is over. React to how it went for whoever has to drink.', `${raceFacts()}\nDrinking now: ${list || 'nobody'}`, 1.8, 20), 2500);
  for (const [id, d] of Object.entries(dmg)) { const t = state.tally[id]; if (t) { t.drinks += d.drinks; t.sips += d.sips; } }
  for (const k of R.picks) { const t = state.tally[k.by]; if (t && k.target) t[k.kind === 'drink' ? 'gaveDrinks' : 'gaveSips']++; }
  store.save('tally', state.tally);
}

function maybeLeaveResults() {
  const R = state.results;
  if (!R?.done) return;
  const ch = connectedHumans();
  if (ch.length && ch.every((p) => p.ready || p.out) && ch.some((p) => p.ready)) nextRace();
}
// straight into the next one: new track, then the draw (betting) or the grid (racing)
function nextRace() {
  goLobby(false);
  if (betting()) startDraft();
  else if (entrants().length >= 2) startCountdown();
}

function goLobby(autoStart) {
  state.paused = false;
  $('pauseMenu').classList.add('hidden');
  state.phase = 'lobby';
  state.results = null; state.sim = null;
  if (betting()) party.refund();
  caster.stop(); cinema.clear();
  world.clearMarbles();
  $('countdown').textContent = '';
  if (!autoStart) for (const p of state.players.values()) p.ready = false;
  show('lobby');
  newTrack();
  renderLobby();
  pushViews();
  if (autoStart) setTimeout(checkAutoStart, 1200);
}

// ---------------- pause menu ----------------
function setPaused(on) {
  if (on && state.phase === 'lobby') return;
  $('restartBtn').classList.toggle('hidden', !['countdown', 'race', 'finishing'].includes(state.phase));
  state.paused = on;
  $('pauseMenu').classList.toggle('hidden', !on);
  $('pauseBtn').classList.toggle('hidden', on);
  if (on) caster.stop();
  else if (state.phase === 'race') caster.say("Right, where were we? And we're back underway!", 2, 3, { speaker: 0, energy: 0.7 });
  pushViews();
}
// throw this race away and go back to the lobby (nothing goes on the tally)
function exitToMenu() {
  state.paused = false;
  $('pauseMenu').classList.add('hidden');
  feedLine('Race abandoned');
  goLobby(false);
}
// same track, fresh start
function restartRace() {
  state.paused = false;
  $('pauseMenu').classList.add('hidden');
  caster.stop(); cinema.clear();
  world.clearMarbles();
  state.phase = betting() ? 'draft' : 'lobby';
  startCountdown();
}
// from the results: settle any picks still pending, then the menu or a new race
function leaveResults(raceAgain) {
  const R = state.results;
  if (R && !R.done) {
    for (const k of R.picks) if (!k.target) autoPick(k);
    finalizeDamage();
  }
  if (raceAgain) nextRace(); else goLobby(false);
}

// ---------------- results UI ----------------
function renderResults() {
  const R = state.results;
  const list = $('resList'); list.textContent = '';
  list.classList.toggle('compact', R.order.length > 12);
  const medals = ['🥇', '🥈', '🥉'];
  const winT = R.order[0]?.time, flip = flipped();
  R.order.forEach((o, i) => {
    const d = document.createElement('div');
    d.className = 'rrow' + (i === 0 ? ' first' : '') + (o.bot ? ' bot' : '');
    d.innerHTML = `<div class="p"></div><img alt=""><div class="nm"></div><div class="t"></div><div class="pts"></div>`;
    d.querySelector('.p').textContent = medals[i] || i + 1;
    d.querySelector('img').src = skinPreview(o.skin, 64);
    d.querySelector('.nm').textContent = o.name + (o.bot && !betting() ? ' (CPU)' : '');
    d.querySelector('.t').textContent = o.time == null ? `DNF · ${o.gap} m to go` : i === 0 || flip ? fmtTime(o.time) : `+${(o.time - winT).toFixed(2)}s`;
    d.querySelector('.pts').textContent = o.bot ? '' : [POINTS[i] ? `+${POINTS[i]} pts` : '', R.paid?.[o.id] ? `+${R.paid[o.id]} 🪙` : ''].filter(Boolean).join('  ');
    list.appendChild(d);
  });
  $('resTitle').textContent = R.order[0] ? `${R.order[0].name} wins!` : 'Results';
  const ex = $('resExtra'); ex.textContent = ''; const line = (t) => { const d = document.createElement('div'); d.textContent = t; ex.appendChild(d); };
  if (state.special) line(`${state.special.icon} ${state.special.name}${R.golden ? `: it was ${R.golden.name}! ${R.golden.who} gets ${R.golden.n} 🪙` : ''}`);
  if (R.grew) line(`🔥 ${R.grew.who} now earns ×${R.grew.mult} coins with ${R.grew.name}`);
  for (const b of (R.bets || []).slice(0, 4)) line(`🔮 ${b.who} had ${b.text}: ${b.n} 🪙`);

  const cons = $('cons'); cons.textContent = '';
  if (R.humans.length < 2) {
    cons.innerHTML = '<div class="note">Drinks need at least two phone players. Scan the QR code in the lobby to join.</div>';
  }
  if (R.order[0]?.bot && R.humans.length >= 2) {
    const n = document.createElement('div'); n.className = 'note';
    n.textContent = betting() ? `Nobody backed the winner, so ${nameOf(R.humans[0].id)} had the best marble and gets to pick.` : `A CPU marble won, so ${nameOf(R.humans[0].id)} — the best human — gets to pick.`;
    cons.appendChild(n);
  }
  for (const k of R.picks) {
    const c = document.createElement('div'); c.className = 'ccard give';
    c.innerHTML = `<div class="who"><img alt=""><span></span></div><div class="what"></div><div class="opts"></div>`;
    c.querySelector('img').src = skinPreview(skinOf(k.by), 64);
    c.querySelector('.who span').textContent = nameOf(k.by);
    const word = k.kind === 'drink' ? 'a drink 🍺' : 'a sip 🥃';
    if (k.target) c.querySelector('.what').textContent = `gives ${word} to ${nameOf(k.target)}` + (k.bribe ? `, and pockets ${k.bribe.coins} 🪙 from ${k.bribe.from.join(' and ')}` : '');
    else {
      const left = Math.max(0, Math.ceil(PICK_TIMEOUT - (performance.now() - R.startedAt) / 1000));
      c.querySelector('.what').textContent = R.openIn > 0 ? `is taking bribes over who gets ${word}… (${Math.ceil(R.openIn)}s)` : `is choosing who gets ${word} on their phone… (${left}s)`;
      const table = betting() ? party.offers(k.kind, k.by) : {};
      const opts = c.querySelector('.opts');
      for (const h of R.humans.filter((h) => h.id !== k.by)) {
        const b = document.createElement('button'); b.textContent = nameOf(h.id) + (table[h.id] ? `  ${table[h.id].coins} 🪙` : ''); if (table[h.id]) b.classList.add('paid'); b.disabled = R.openIn > 0;
        b.onclick = () => resolvePick(k.by, h.id);
        opts.appendChild(b);
      }
    }
    cons.appendChild(c);
  }
  for (const f of R.fixed) {
    const c = document.createElement('div'); c.className = 'ccard take';
    c.innerHTML = `<div class="who"><img alt=""><span></span></div><div class="what"></div>`;
    c.querySelector('img').src = skinPreview(skinOf(f.id), 64);
    c.querySelector('.who span').textContent = nameOf(f.id);
    c.querySelector('.what').textContent = `${f.why}: takes ${f.kind === 'drink' ? 'a drink 🍺' : 'a sip 🥃'}`;
    cons.appendChild(c);
  }
  if (R.done && Object.keys(R.damage).length) {
    const h = document.createElement('div'); h.className = 'label'; h.style.marginTop = '8px'; h.textContent = 'Total';
    cons.appendChild(h);
    const wrap = document.createElement('div'); wrap.className = 'damage';
    for (const [id, d] of Object.entries(R.damage)) {
      const e = document.createElement('div'); e.className = 'dmg';
      e.innerHTML = `<img alt=""><div><b></b><span></span></div>`;
      e.querySelector('img').src = skinPreview(skinOf(id), 64);
      e.querySelector('b').textContent = nameOf(id);
      e.querySelector('span').textContent = '🍺'.repeat(d.drinks) + '🥃'.repeat(d.sips);
      wrap.appendChild(e);
    }
    cons.appendChild(wrap);
  }
  $('nextNote').textContent = !R.done ? 'Waiting for picks… (leaving now picks at random)' : state.settings.auto ? `${state.settings.specials && (state.raceNo + 1) % EVERY === 0 ? '✨ Special race' : 'Next race'} in ${Math.max(0, Math.ceil(R.nextIn))}s. Press P to hold it.` : 'or everyone taps "Ready" on their phone';
}

// ---------------- race HUD ----------------
let feedTimer = new Map();
function feedLine(text) {
  const f = $('feed');
  const d = document.createElement('div'); d.textContent = text;
  f.appendChild(d);
  while (f.children.length > 4) f.firstChild.remove();
  setTimeout(() => d.remove(), 6000);
}
function rateLimited(key, sec) {
  const now = performance.now();
  if ((feedTimer.get(key) || 0) > now) return true;
  feedTimer.set(key, now + sec * 1000); return false;
}

function handleEvents() {
  const sim = state.sim;
  const name = (id) => sim.marbles.find((m) => m.id === id)?.name || '?';
  const ownerOf = (id) => sim.marbles.find((m) => m.id === id)?.owner || null;
  for (const e of sim.events.splice(0)) {
    const isHuman = (id) => { const m = sim.marbles.find((x) => x.id === id); return m && !m.bot; };
    if (e.type === 'lead') { if (flipped()) { caster.line('flipLead', { a: name(e.id) }, 1.6, 3); continue; } if (state.raceTime > 5) cinema.note(progress(sim.standings()[0]) > sim.track.finishS * 0.8 ? 7 : isHuman(e.id) && isHuman(e.prev) ? 5 : 3, e.id, `${name(e.id)} takes the lead`, 'lead'); caster.line(isHuman(e.id) && isHuman(e.prev) ? 'leadHuman' : 'lead', { a: name(e.id), b: name(e.prev) }, 2, 3); if (!rateLimited('lead', 2.5)) feedLine(`🔥 ${name(e.id)} takes the lead!`); }
    else if (e.type === 'last') { if (flipped()) continue; if (isHuman(e.id)) caster.line(isHuman(e.prev) ? 'escape' : 'last', { a: name(e.id), b: name(e.prev) }, 1.8, 4); if (!rateLimited('last', 6)) feedLine(`🍺 ${name(e.id)} drops to last…`); }
    else if (e.type === 'hop') { sfx.play('boing'); }
    else if (e.type === 'jump') { sfx.play('whoosh'); caster.line('jump', { a: name(e.id) }, 0.8, 2.5); if (!rateLimited('jump', 8)) feedLine(`🚀 ${name(e.id)} catches big air!`); }
    else if (e.type === 'boost') { sfx.play('boost'); if (isHuman(e.id)) caster.line('boost', { a: name(e.id) }, 0.7, 2.5); if (!rateLimited('boost' + e.id, 1)) feedLine(`⚡ ${name(e.id)} hits the boost!`); }
    else if (e.type === 'section') { caster.line('section', { a: name(e.id), label: e.label }, 0.6, 3); if (!rateLimited('sec', 4)) feedLine(`📣 ${name(e.id)} leads into ${e.label}`); }
    else if (e.type === 'clash') { sfx.play('clack'); caster.line('clash', { a: name(e.a), b: name(e.b) }, 0.7, 2.5); if (!rateLimited('clash', 7)) feedLine(`💥 Contact between ${name(e.a)} and ${name(e.b)}!`); }
    else if (e.type === 'pickup') {
      const pk = sim.pickups[e.index]; sfx.play('puff');
      world.puffAt(pk.s, pk.u, 0.9, '#ffffff', 26, 1.6);
      const m = sim.marbles.find((x) => x.id === e.id);
      if (m && !m.bot) caster.line('pickup', { a: name(e.id), power: POWERS[e.power].name }, 0.5, 3);
      if (m && !m.bot && !rateLimited('pick' + e.id, 2)) feedLine(`💨 ${name(e.id)} grabbed ${POWERS[e.power].icon} ${POWERS[e.power].name}${e.replaced ? ` (dropped ${POWERS[e.replaced].name})` : ''}`);
    }
    else if (e.type === 'power') {
      const P = POWERS[e.power]; sfx.play({ freeze: 'freeze', sandbomb: 'boom', shield: 'shield', turbo: 'boost', rocket: 'firework', spring: 'boing', lightning: 'thunder', timestop: 'freeze', star: 'coin', giant: 'stomp', missile: 'firework', anchor: 'clang', mirror: 'shield', oil: 'splash', bubble: 'plop', slip: 'whoosh', wind: 'coin', grip: 'pop', shrink: 'slip', shock: 'boom', glue: 'plop', crown: 'fanfare', banana: 'pop', reel: 'whoosh' }[e.power] || 'power');
      const at = world.marblePos(e.id);
      if (at) world.puff(at, P.color, 14, 1);
      for (const t of e.targets) { const tp = world.marblePos(t); if (tp) world.puff(tp, P.color, 10, 0.9); }
      const by = ownerOf(e.id), tn = e.targets.length === 1 ? name(e.targets[0]) : `${e.targets.length} marbles`; if (by && e.targets.length && e.power !== 'missile' && betting()) party.hit(by);
      const S = { crown: [9.5, `${name(e.id)} steals the crown from ${tn}`], lightning: [8, `Lightning hits ${tn}`], reel: [8, `${name(e.id)} reels in ${tn}`], swap: [7, `${name(e.id)} swaps with ${tn}`], bonk: [6.5, `${name(e.id)} bonks ${tn}`], rocket: [7, `${name(e.id)} takes the rocket`], shock: [5.5, `${name(e.id)} sets off a shockwave`], giant: [5.5, `${name(e.id)} goes giant`], freeze: [5, `${tn} is frozen solid`], glue: [5, `${tn} is glued to the track`], anchor: [5, `${tn} drags an anchor`] }[e.power];
      if (S && (e.targets.length || ['rocket', 'giant'].includes(e.power))) cinema.note(S[0], ['rocket', 'giant', 'reel', 'crown', 'shock'].includes(e.power) ? e.id : e.targets[0], S[1], e.power);
      if (e.power === 'missile') { const o = ownerOf(e.targets[0]); if (o) sendTo(o, { t: 'note', text: '🧨 Missile locked on to you! Jump as it arrives.', kind: 'bad' }); }
      const who = e.targets.length === 1 ? ` on ${name(e.targets[0])}` : '';
      caster.power(e.power, { a: name(e.id), t: e.targets.length === 1 ? name(e.targets[0]) : 'everyone', miss: e.miss }, isHuman(e.id) ? 1.8 : 1.2);
      if (!rateLimited('pow' + e.id, 1)) feedLine(`${P.icon} ${name(e.id)} used ${P.name}${who}${e.miss ? ' … and missed!' : '!'}`);
    }
    else if (e.type === 'portal') {
      world.puffAt(e.from, e.u, 0.9, '#ff8a00', 14, 1.1); world.puffAt(e.to, e.u, 0.9, '#2fa4ff', 14, 1.1);
      sfx.play('whoosh'); caster.line('portal', { a: name(e.id) }, 1.4, 3);
      if (!rateLimited('portal' + e.id, 2)) feedLine(`🌀 ${name(e.id)} takes the portal shortcut!`);
    }
    else if (e.type === 'tramp') { sfx.play('boing'); caster.line('tramp', { a: name(e.id) }, 0.8, 2.5); }
    // party parts
    else if (e.type === 'pipe') { if (e.kind === 'back') cinema.note(5, e.id, `${name(e.id)} comes out the wrong end`, 'pipe'); sfx.play(e.kind === 'back' ? 'ooh' : 'whoosh'); const k = { fast: 'pipeFast', slow: 'pipeSlow', back: 'pipeBack' }[e.kind]; caster.line(k, { a: name(e.id) }, isHuman(e.id) ? 1.7 : 0.8, 3); if (isHuman(e.id) || !rateLimited('pipe', 4)) feedLine({ fast: `❓ ${name(e.id)} got the FAST pipe!`, slow: `❓ ${name(e.id)} is in the slow pipe…`, back: `❓ ${name(e.id)} is going BACKWARDS!` }[e.kind]); }
    else if (e.type === 'cannon') { sfx.play('boom'); const at = world.marblePos(e.id); if (at) world.puff(at, '#e8e8e8', 12, 1.5); caster.line('cannon', { a: name(e.id) }, 1, 2.5); }
    else if (e.type === 'squash') { cinema.note(4.6, e.id, `${name(e.id)} gets flattened`, 'squash'); sfx.play('stomp'); world.shake(0.18); caster.line('squash', { a: name(e.id) }, isHuman(e.id) ? 1.8 : 0.9, 2.5); if (isHuman(e.id) || !rateLimited('squash', 5)) feedLine(`🥞 ${name(e.id)} is flattened!`); }
    else if (e.type === 'cuplaunch') sfx.play('whoosh');
    else if (e.type === 'cup') {
      cinema.note(4.2, e.id, `${name(e.id)} lands in a cup`, 'cup'); sfx.play('plop'); const at = world.marblePos(e.id); if (at) world.puff(at, '#f2c14e', 10, 0.9);
      const m = sim.marbles.find((x) => x.id === e.id);
      if (m?.owner) { // plop: that's a sip for whoever is on this marble
        ensureTally(m.owner).sips++; saveTally(); sendTo(m.owner, { t: 'note', text: `🥤 ${m.name} landed in a cup. Take a sip!`, kind: 'drink' });
        feedLine(`🥤 ${nameOf(m.owner)} lands in a cup. Sip!`); caster.line('cup', { a: name(e.id) }, 2, 3.5);
      }
    }
    else if (e.type === 'fall') { cinema.note(4.6, e.id, `${name(e.id)} falls through the trapdoor`, 'fall'); sfx.play('whoosh'); caster.line('fall', { a: name(e.id) }, isHuman(e.id) ? 1.7 : 0.8, 3); if (isHuman(e.id) || !rateLimited('fall', 5)) feedLine(`🕳️ ${name(e.id)} falls down a trapdoor!`); }
    else if (e.type === 'popup') sfx.play('pop');
    else if (e.type === 'domino') sfx.play('stomp');
    else if (e.type === 'coin') { const o = ownerOf(e.id); if (o) { sfx.play('coin'); if (betting()) party.trackCoins(o, COIN_WORTH); } }
    else if (e.type === 'lucky') {
      const o = ownerOf(e.id); caster.line(e.good ? 'luckyGood' : 'luckyBad', { a: name(e.id) }, o ? 1.6 : 0.7, 3); sfx.play(e.good ? 'coin' : 'ooh');
      if (o && betting()) { const n = party.trackCoins(o, e.good ? LUCKY : -UNLUCKY); sendTo(o, { t: 'note', text: e.good ? `🍀 Lucky gate! +${n} coins` : `💸 Wrong gate. ${n} coins`, kind: e.good ? 'good' : 'bad' }); feedLine(e.good ? `🍀 ${nameOf(o)} picks the lucky gate: +${n} 🪙` : `💸 ${nameOf(o)} picks the wrong gate`); }
    }
    else if (e.type === 'bolt') { if (sim.marbles.some((m) => Math.abs(m.s - e.s) < 40)) sfx.play('thunder'); }
    else if (e.type === 'zap') { cinema.note(4.4, e.id, `${name(e.id)} is struck by lightning`, 'zap'); caster.line('zap', { a: name(e.id) }, isHuman(e.id) ? 1.6 : 0.8, 2.5); if (isHuman(e.id)) feedLine(`⚡ ${name(e.id)} is struck by lightning!`); }
    else if (e.type === 'slip') { sfx.play('slip'); caster.line('slip', { a: name(e.id) }, isHuman(e.id) ? 1.4 : 0.7, 2.5); if (isHuman(e.id) && !rateLimited('slip' + e.id, 4)) feedLine(`🍌 ${name(e.id)} spins out!`); }
    else if (e.type === 'boom') {
      if (!e.miss) world.shake(0.35); sfx.play('boom'); world.puffAt(e.s, e.u, 0.8, e.miss ? '#c9c9c9' : '#ff8a2e', 26, 1.7);
      if (e.id) { cinema.note(10, e.id, `Direct hit on ${name(e.id)}`, 'missile'); const by = ownerOf(e.by); if (by && betting()) party.hit(by); caster.line('missileHit', { a: name(e.id) }, 2, 3); feedLine(`🧨 Direct hit on ${name(e.id)}!`); }
      else if (e.dodged) { cinema.note(9.5, e.dodged, `${name(e.dodged)} jumps the missile`, 'dodge'); caster.line('missileMiss', { a: name(e.dodged) }, 2, 3); feedLine(`🧨 ${name(e.dodged)} dodges the missile!`); }
    }
    else if (e.type === 'mirror') { cinema.note(9, e.by, `${name(e.id)} sends it back to ${name(e.by)}`, 'mirror'); sfx.play('shield'); caster.line('mirrored', { a: name(e.id), b: name(e.by) }, 2.1, 3.5); feedLine(`🪞 ${name(e.id)} bounces it back at ${name(e.by)}!`); const at = world.marblePos(e.id); if (at) world.puff(at, '#e9f3ff', 14, 1.2); }
    else if (e.type === 'slung') { sfx.play('boost'); }
    else if (e.type === 'oiled') { sfx.play('slip'); if (isHuman(e.id)) { caster.line('oiled', { a: name(e.id) }, 1.4, 2.5); if (!rateLimited('oil' + e.id, 4)) feedLine(`🛢️ ${name(e.id)} hits the oil!`); } }
    else if (e.type === 'splash') { sfx.play('splash'); const at = world.marblePos(e.id); if (at) world.puff(at, '#bfe9ff', 9, 1); caster.line('splash', { a: name(e.id) }, 0.7, 2.5); }
    else if (e.type === 'sling') { sfx.play('whoosh'); caster.line('sling', { a: name(e.id) }, 0.8, 2.5); }
    else if (e.type === 'whirl') { sfx.play('drain'); caster.line('whirl', { a: name(e.id) }, 0.8, 3); }
    else if (e.type === 'drain') sfx.play('plop');
    else if (e.type === 'spin') sfx.play('scratch');
    else if (e.type === 'fling') { sfx.play('scratch'); caster.line('fling', { a: name(e.id) }, 0.9, 2.5); }
    else if (e.type === 'wreck') { cinema.note(4.8, e.id, `${name(e.id)} meets the wrecking ball`, 'wreck'); sfx.play('clang'); caster.line('wreck', { a: name(e.id) }, isHuman(e.id) ? 1.5 : 0.8, 2.5); if (isHuman(e.id) && !rateLimited('wreck' + e.id, 3)) feedLine(`💥 ${name(e.id)} meets the wrecking ball`); }
    else if (e.type === 'geyser') { sfx.play('steam'); caster.line('geyser', { a: name(e.id) }, 0.7, 2.5); }
    else if (e.type === 'blocked' && !rateLimited('blk', 2)) {
      sfx.play('shield'); caster.line('blocked', { a: name(e.id) }, 1.9, 2.5); feedLine(`🛡️ ${name(e.id)}'s shield blocked it!`); const at = world.marblePos(e.id); if (at) world.puff(at, '#3de1ff', 10, 1); }
    else if (e.type === 'finish') {
      cinema.crossed(e.id);
      if (flipped()) { if (e.place === 1) { caster.line('flipFirst', { a: name(e.id) }, 4, 5); state.winnerTime = state.raceTime; feedLine(`🙃 ${name(e.id)} is home first. Bad luck!`); } sfx.play('tick'); continue; }
      if (e.place === 1) caster.line('win', { a: name(e.id), track: THEMES[sim.track.theme].name }, 4, 5);
      else if (e.place === 2) {
        const w = sim.marbles.find((m) => m.place === 1), me = sim.marbles.find((m) => m.id === e.id);
        if (w && me.finishTime - w.finishTime < 0.35) caster.line('photo', { a: w.name, b: me.name }, 4.5, 4);
        else caster.line(w && me.finishTime - w.finishTime > 5 ? 'clear' : 'podium', { a: name(e.id), nth: NTH[2] }, 1.5, 4);
      }
      else if (e.place === 3) caster.line('podium', { a: name(e.id), nth: NTH[3] }, 1.5, 4);
      if (e.place === 1) { feedLine(`🏆 ${name(e.id)} WINS!`); state.winnerTime = state.raceTime; sfx.play('fanfare'); }
      else if (e.place <= 3) feedLine(`🏁 ${name(e.id)} finishes ${['', '1st', '2nd', '3rd'][e.place]}`);
      else sfx.play('tick');
    }
  }
}

function renderStandings() {
  const sim = state.sim; if (!sim) return;
  const st = sim.ranking(), flip = flipped();
  const box = $('hudStandings');
  const leaderS = st[0].finished ? sim.track.finishS : st[0].s;
  const humanIdx = st.map((m, i) => (!m.bot ? i : -1)).filter((i) => i >= 0);
  const lastTwo = new Set(humanIdx.length >= 2 ? humanIdx.slice(-2) : []);
  let html = '';
  st.forEach((m, i) => {
    const gap = flip ? (m.finished ? fmtTime(m.finishTime) : `${Math.max(0, Math.round(sim.track.finishS - m.s))} m`) : m.finished ? (i === 0 ? fmtTime(m.finishTime) : '+' + (m.finishTime - st[0].finishTime).toFixed(1) + 's') : i === 0 ? `${Math.max(0, Math.round(sim.track.finishS - m.s))} m` : `−${Math.round(leaderS - m.s)} m`;
    const cls = ['row', i === 0 ? 'p1' : '', m.finished ? 'fin' : '', m.bot ? 'bot' : '', !m.finished && lastTwo.has(i) && state.phase === 'race' ? 'lastzone' : ''].join(' ');
    html += `<div class="${cls}"><div class="pos">${i + 1}</div><img src="${skinPreview(m.skin, 48)}" alt=""><div class="nm">${esc(m.name)}${m.backer && betting() ? ` <i>${esc(m.backer)}</i>` : ''}</div><div class="gap">${gap}</div></div>`;
  });
  box.innerHTML = html;
  box.classList.toggle('compact', st.length > 12);

  const dots = $('dots');
  // the draw changes every race in betting mode, so go by which marbles they are, not how many
  const field = sim.marbles.map((m) => m.id + m.skin).join();
  if (dots.dataset.field !== field) { dots.dataset.field = field; dots.textContent = ''; for (const m of sim.marbles) { const img = document.createElement('img'); img.src = skinPreview(m.skin, 44); img.dataset.id = m.id; dots.appendChild(img); } }
  for (const img of dots.children) {
    const m = sim.marbles.find((x) => x.id === img.dataset.id);
    img.style.left = `calc(14px + (100% - 28px) * ${Math.min(1, m.s / sim.track.finishS).toFixed(4)})`;
  }
  $('hudTimer').textContent = fmtTime(state.raceTime);
  const lead = sim.standings().find((m) => !m.finished) || st[0];
  const sec = sectionAt(sim.track, lead.s);
  if (state.phase === 'race') $('hudSection').textContent = sec.mod === 'bend' ? '' : sec.label;
}

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function fmtTime(t) { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; }

// distance calls, the home straight and comebacks
function raceCalls() {
  const sim = state.sim; if (flipped()) return;
  const st = sim.standings();
  const lead = st.find((m) => !m.finished);
  if (!lead) return;
  const toGo = sim.track.finishS - lead.s;
  for (const d of [150, 75]) if (toGo < d && toGo > d - 25 && !state.calls.has(d) && !st[0].finished) { state.calls.add(d); caster.line('toGo', { dist: d === 150 ? 'a hundred and fifty' : 'seventy-five', lead: lead.name }, 2.2, 3); if (d === 75) caster.warm('homeStraight', { lead: lead.name }); }
  if (toGo < 28 && !state.calls.has('home') && !st[0].finished) { state.calls.add('home'); caster.line('homeStraight', { lead: lead.name }, 2.6, 3); for (const m of st.slice(0, 2)) caster.warm('win', { a: m.name, track: THEMES[sim.track.theme].name }); }
  // a human who has been last and is now on the podium
  st.forEach((m, i) => {
    if (m.bot) return;
    const worst = Math.max(state.worstPos.get(m.id) ?? 0, i);
    state.worstPos.set(m.id, worst);
    if (worst >= st.length - 1 && i <= 2 && state.raceTime > 10 && !state.calls.has('cb' + m.id)) { state.calls.add('cb' + m.id); caster.line('comeback', { a: m.name, pos: NTH[i + 1] }, 2, 4); }
  });
}

// what's going on, in a few short lines the AI can take in at a glance
function raceFacts() {
  const sim = state.sim, st = sim.standings(), racing = st.filter((m) => !m.finished), people = st.filter((m) => !m.bot), last = people[people.length - 1], owner = (m) => (betting() && m.backer ? ` (${m.backer}'s marble)` : '');
  const holding = racing.filter((m) => !m.bot && m.power).slice(0, 3).map((m) => `${m.name} has ${POWERS[m.power].name}`), done = Math.round(Math.min(1, (racing[0] || st[0]).s / sim.track.finishS) * 100), sec = racing[0] && sectionAt(sim.track, racing[0].s);
  const tally = Object.values(state.tally), top = [...tally].sort((a, b) => b.pts - a.pts)[0], wet = [...tally].sort((a, b) => b.drinks - a.drinks)[0];
  return [
    `Track: ${THEMES[sim.track.theme].name}. Race ${done}% done.${state.special ? ` Special race: ${state.special.name}. ${state.special.desc}.` : ''}`,
    racing.length > 1 ? `Leader: ${racing[0].name}${owner(racing[0])}, ${metres(Math.round(racing[0].s - racing[1].s))} ahead of ${racing[1].name}${owner(racing[1])}.` : `Winner: ${st[0].name}${owner(st[0])}.`,
    sec && !['bend', 'start'].includes(sec.mod) && racing.length > 1 ? `They're in: ${sec.label}.` : '',
    people.length > 1 && last && racing.length > 1 ? `Last: ${last.name}${owner(last)}${flipped() ? ', which wins tonight' : ', who drinks if it stays like this'}.` : '',
    holding.length ? `Holding a power-up: ${holding.join(', ')}.` : '',
    [top?.pts ? `Tonight: ${top.name} tops the table` : '', wet?.drinks > 1 ? `${wet.name} has had ${words(wet.drinks)} drinks` : ''].filter(Boolean).join(', '),
  ].filter(Boolean).join('\n');
}
const NUDGES = ['React to what is happening right now.', 'Say something about the leader.', 'Say something about whoever is last.', 'Have a cheeky guess at what happens next.', 'Talk directly to one of the marbles.', 'Say something to your partner in the booth about this race.', 'Notice something funny about the race right now.'];

function colourCommentary() {
  const sim = state.sim;
  const st = sim.standings().filter((m) => !m.finished);
  if (st.length < 2) return; const due = caster.mateDue(); caster.mateAt = performance.now();
  // the local AI writes the banter when it's switched on
  if (caster.aiDue() || (caster.ai && caster.banter.ready && Math.random() < 0.7)) {
    caster.lastSaid = performance.now(); // don't ask again while it thinks
    caster.aiLine(NUDGES[Math.floor(Math.random() * NUDGES.length)], raceFacts(), 1.45, 6).then((ok) => { if (!ok && state.phase === 'race' && (due || caster.quietFor() > 2)) scriptedColour(due); });
    return;
  }
  scriptedColour(due);
}
const metres = (n) => (n <= 1 ? 'a metre' : `${words(n)} metres`);
function scriptedColour(due) {
  const [prio, ttl] = due ? [1.45, 6] : [0.4, 3];
  const st = state.sim.standings().filter((m) => !m.finished); if (st.length < 2) return;
  const holder = st.find((m) => !m.bot && m.power);
  if (holder && Math.random() < 0.4) { caster.line('holding', { a: holder.name, power: POWERS[holder.power].name }, prio, ttl); return; }
  const humans = st.filter((m) => !m.bot);
  caster.line('filler', {
    lead: st[0].name, second: st[1].name, gap: metres(Math.round(st[0].s - st[1].s)),
    last: (humans[humans.length - 1] || st[st.length - 1]).name,
  }, prio, ttl);
}

// ---------------- commentator settings ----------------
function applyVoiceSettings() {
  const S = state.settings;
  caster.enabled = S.commentator;
  caster.ai = S.aiWriter;
  caster.engine.tempo = { calm: 0.9, quick: 1, rapid: 1.12 }[S.tempo] || 1; caster.engine.act = S.act ?? null;
  renderVoices();
}
function renderVoices() {
  const E = caster.engine, S = state.settings, saved = S.voices.kitten || [], known = new Set(E.voices.map((v) => v[0])); let pair = E.pair(saved), list = E.voices;
  // until we're connected, don't forget what was picked on another server
  if (E.link) S.voices.kitten = pair; else if (saved[0] && saved[1]) { pair = [...saved]; list = [...new Set(saved)].filter((v) => !known.has(v)).map((v) => [v, v]).concat(list); }
  caster.voiceNames = pair; caster.names = boothNames(list, pair); $('boothWho').textContent = `${caster.names[0]} calls the race, ${caster.names[1]} brings the banter.`;
  const good = E.link?.rich ? GOOD_FOR_THIS.map((n) => list.find((v) => v[1] === n)).filter(Boolean) : [], option = ([v, label]) => { const o = document.createElement('option'); o.value = v; o.textContent = label; return o; };
  const group = (name, l) => { const g = document.createElement('optgroup'); g.label = name; g.append(...l.map(option)); return g; };
  for (const [id, i] of [['voiceSel', 0], ['voiceSel2', 1]]) {
    const sel = $(id); sel.textContent = ''; if (good.length) sel.append(group('Good behind a mic', good), group('All voices', list.filter((v) => !good.includes(v)))); else sel.append(...list.map(option));
    sel.value = pair[i];
  }
  for (const e of document.querySelectorAll('.actOnly')) e.classList.toggle('off', !E.link || (E.link.kind === 'game' && !E.link.rich)); for (const b of $('actSeg').querySelectorAll('button')) b.classList.toggle('on', (b.dataset.v === 'on') === E.acts);
}
// once we know how we're being played: look for the voices we used last time
function findVoices() {
  const E = caster.engine, S = state.settings, home = net.mode === 'ws'; if (!net.mode || E.sought === net.mode) return; E.sought = net.mode; E.viaServer = home;
  E.connect(S.voiceAway ? S.voiceHost || '' : '', { quiet: true, trusted: !!S.voiceOk });
}
// and the AI, if banter is switched on
function findAi() {
  const A = caster.banter, S = state.settings, home = net.mode === 'ws'; if (!net.mode || !S.aiWriter || A.sought === net.mode) return; A.sought = net.mode; A.viaServer = home;
  A.connect(S.aiAway ? S.aiHost || '' : '', { quiet: true, trusted: !!S.aiOk }, S.aiModel || net.info?.llmModel);
}
function renderModels() {
  const A = caster.banter, S = state.settings, sel = $('aiModel'); sel.textContent = ''; if (A.link) { S.aiModel = A.model; saveSettings(); }
  for (const [v, label] of A.models.length ? A.models : [[S.aiModel || '', S.aiModel || 'Not connected']]) { const o = document.createElement('option'); o.value = v; o.textContent = label; sel.append(o); }
  sel.value = A.link ? A.model : S.aiModel || ''; sel.disabled = !A.link;
}
// "This computer" or "Another one", an address and a Connect button: the voices and the AI both have a set
function hostPicker({ seg, row, label, input, list, button, key, say, connect }) {
  const S = state.settings, K = (k) => key + k, show = () => { const away = !!S[K('Away')]; for (const b of $(seg).querySelectorAll('button')) b.classList.toggle('on', (b.dataset.v === 'away') === away); $(row).classList.toggle('hidden', !away); $(label).classList.toggle('hidden', !away); $(list).textContent = ''; for (const h of S[K('Hosts')] || []) { const o = document.createElement('option'); o.value = h; $(list).append(o); } };
  const go = async () => {
    const away = !!S[K('Away')], at = away ? $(input).value.trim() : ''; if (away) S[K('Host')] = at; saveSettings(); if (away && !at) { say('Type the other computer’s address, then press Connect.'); $(input).focus(); return; }
    $(button).disabled = true; let ok = false; try { ok = await connect(at); } finally { $(button).disabled = false; } S[K('Ok')] = ok; if (ok && at) S[K('Hosts')] = [at, ...(S[K('Hosts')] || []).filter((h) => h !== at)].slice(0, 6); saveSettings(); show();
  };
  $(input).value = S[K('Host')] || ''; show();
  for (const b of $(seg).querySelectorAll('button')) b.onclick = () => { S[K('Away')] = b.dataset.v === 'away'; show(); go(); };
  $(button).onclick = go; $(input).addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); });
  return { show, go };
}

// ---------------- split-screen pane labels ----------------
let paneSig = '', lastSide = -1;
function renderPaneLabels() {
  const panes = (state.phase === 'race' || state.phase === 'finishing') && !director.carousel ? director.panes : null;
  // the top row sits just under the track name and timer, unless those have moved to the sidebar
  const under = panes && !director.sidebar ? Math.ceil(Math.max(76, $('hud').querySelector('.tl').getBoundingClientRect().bottom + 8)) : 0;
  const sig = panes ? under + panes.map((p) => p.label + (p.who?.player || '') + JSON.stringify(p.rect)).join('|') : '';
  if (sig === paneSig) return;
  paneSig = sig;
  const layer = $('paneLayer'); layer.textContent = '';
  if (!panes || (panes.length < 2 && !panes[0].who)) return;
  for (const p of panes) {
    const d = document.createElement('div'); d.className = 'pane';
    Object.assign(d.style, { left: p.rect.x * 100 + '%', top: p.rect.y * 100 + '%', width: p.rect.w * 100 + '%', height: p.rect.h * 100 + '%' });
    const l = document.createElement('div'); l.className = 'who'; const s = document.createElement('span'); s.textContent = p.label;
    // player's name first, then place and marble, in the corner of their own view
    if (p.who?.player) { const n = document.createElement('b'); n.textContent = p.who.player; l.append(n); }
    l.append(s); if (p.rect.y === 0 && under) l.style.top = under + 'px';
    if (p.color) { s.style.borderColor = p.color; d.style.boxShadow = `inset 0 0 0 2px rgba(10,6,24,0.9), inset 0 -3px 0 ${p.color}`; }
    if (panes.length > 9) l.classList.add('small');
    d.appendChild(l);
    layer.appendChild(d);
  }
}

// ---------------- audio ----------------
function unlockAudio() { sfx.unlock(); applySound(); }
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 5000);
}

// ---------------- main loop ----------------
let lastT = performance.now(), hudT = 0, phoneT = 0, resT = 0, posT = 0;
// marble positions for the phone radars, ~10 times a second
function broadcastPositions() {
  const sim = state.sim;
  if (!sim || !net.ready()) return;
  const r2 = (x) => Math.round(x * 100) / 100;
  net.broadcast({
    t: 'pos', st: r2(sim.t),
    m: sim.marbles.map((m) => [r2(m.s), r2(m.u)]),
    pk: sim.pickups.map((p) => (sim.t >= p.back ? 1 : 0)).join(''),
    ol: sim.slicks.map((q) => [r2(q.s), r2(q.u)]), ms: sim.missiles.map((q) => [r2(q.s), r2(q.u)]),
    pl: sim.peels.filter((p) => p.once).map((p) => [r2(p.s), r2(p.u)]),
    tz: sim.tempZones.map((z) => [r2(z.s0), r2(z.s1)]),
  });
}
// ---------------- betting: pick a marble ----------------
let draftSig = '';
function renderDraft(force) {
  if (state.phase !== 'draft') return;
  $('draftTimer').textContent = Math.max(0, Math.ceil(state.draftT));
  $('draftTimer').classList.toggle('hurry', state.draftT < 8);
  if (!force) return;
  $('draftTrack').textContent = THEMES[state.track.theme].name + (state.weather === 'clear' ? '' : `  ${WEATHER[state.weather].icon} ${WEATHER[state.weather].name}`);
  const sp = $('draftSpecial'); sp.classList.toggle('hidden', !state.special); if (state.special) { sp.children[0].textContent = state.special.icon; sp.children[1].textContent = state.special.name; sp.children[2].textContent = state.special.desc; }
  const grid = $('draftGrid'); grid.textContent = ''; grid.classList.toggle('many', party.field.length > 16);
  for (const f of party.field) {
    const c = party.marbleCard(f), pid = party.picks.get(f.id), d = document.createElement('div');
    d.className = 'dcard' + (pid ? ' taken' : '') + (pid && party.isLocked(pid) ? ' locked' : '') + (c.by ? ' made' : '');
    d.innerHTML = '<img alt=""><div class="dn"></div><div class="df"></div><div class="dw"></div>';
    d.querySelector('img').src = skinPreview(c.skin, 128);
    d.querySelector('.dn').textContent = c.name;
    d.querySelector('.df').textContent = c.form.length ? 'Last: ' + c.form.join(' · ') : c.by ? `by ${c.by}` : 'First race';
    const bonus = pid ? party.bonusOn(pid, f.id) : 1;
    d.querySelector('.dw').textContent = pid ? (party.isLocked(pid) ? '🔒 ' : '') + nameOf(pid) + (bonus > 1 ? `  🔥×${bonus}` : '') : 'Free';
    grid.appendChild(d);
  }
  const rich = $('richList'); rich.textContent = '';
  for (const r of party.rich().slice(0, 8)) {
    const d = document.createElement('div'); d.innerHTML = '<span></span><b></b>';
    d.querySelector('span').textContent = r.name; d.querySelector('b').textContent = `${r.coins} 🪙`; rich.appendChild(d);
  }
  const ch = connectedHumans(), n = ch.filter((p) => party.isLocked(p.pid)).length;
  $('draftNote').textContent = ch.length ? n === ch.length ? 'Everybody’s locked in. Here we go!' : `${n} of ${ch.length} locked in. We start as soon as everybody has.` : 'Scan the code to join. The marbles race either way.';
}

// ---------------- the carousel strip's captions ----------------
let carEls = new Map(), carTextT = 0;
function renderCarousel(dt) {
  const c = ['race', 'finishing'].includes(state.phase) ? director.carousel : null, layer = $('carousel');
  layer.classList.toggle('hidden', !c); $('hud').classList.toggle('car', !!c);
  if (!c) { if (carEls.size) { carEls.clear(); layer.textContent = ''; } return; }
  carTextT -= dt; const text = carTextT <= 0; if (text) carTextT = 0.2;
  if (carEls.size) { const now = new Set(c.cells.map((x) => x.id)); for (const [id, el] of carEls) if (!now.has(id)) { el.remove(); carEls.delete(id); } }
  for (const x of c.cells) {
    let el = carEls.get(x.id);
    if (!el) { el = document.createElement('div'); el.className = 'ccell'; el.innerHTML = '<b></b><span></span><i></i>'; el.children[2].className = 'pl'; layer.appendChild(el); carEls.set(x.id, el); }
    el.style.display = x.on ? '' : 'none';
    if (!x.on) continue;
    el.style.width = c.w * 100 + '%'; el.style.transform = `translateX(${x.x * innerWidth}px)`;
    if (text || !el.dataset.p) {
      const [b, s, i] = el.children; el.dataset.p = x.place;
      b.textContent = (x.finished ? '🏁' : '') + x.place; b.className = x.place === 1 ? 'p1' : ''; s.textContent = x.marble; i.textContent = x.player; i.style.display = x.player ? '' : 'none';
      el.style.setProperty('--c', x.player ? x.color : 'transparent');
    }
  }
}

const TIME_SCALE = Number(new URLSearchParams(location.search).get('speed')) || 1; // testing aid
function frame(now) {
  const realDt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  midnight.tick(); if (!midnight.active) awards.tick(realDt);
  const dt = state.paused || midnight.active || awards.active ? 0 : realDt * TIME_SCALE;
  const sim = state.sim;

  if (state.phase === 'draft') {
    state.draftT -= dt;
    // everyone's locked in: don't make them wait
    if (state.draftT > 2.6 && state.draftT < DRAFT_TIME - 2 && party.everyoneLocked()) state.draftT = 2.6;
    const sec = Math.ceil(state.draftT);
    if (sec !== state.draftSec) { state.draftSec = sec; renderDraft(sec % 3 === 0); if (sec <= 5 && sec > 0) sfx.play('tick'); pushViews(); }
    if (state.draftT <= 0) startCountdown();
  }
  if (state.phase === 'countdown') {
    state.countdownT -= dt;
    const c = Math.ceil(state.countdownT);
    if (c !== state.lastCount && c > 0) {
      state.lastCount = c;
      if (c <= 3) { $('countdown').innerHTML = `<div>${c}</div>`; sfx.play('beep', 440); if (c === 3) caster.line('grid', {}, 2.2, 2.5); }
      else $('countdown').innerHTML = '<div style="font-size:12vh">GET READY</div>';
      pushViews();
    }
    if (state.countdownT <= 0) startRace();
  }
  if (state.phase === 'race') {
    const rdt = dt * cinema.speed(sim, dt); // slow motion when it's close at the line
    state.raceTime += rdt;
    sim.update(rdt, state.settings.boosts); cinema.record();
    handleEvents();
    raceCalls();
    // colour commentary when it's been quiet for a while
    if (caster.enabled && state.raceTime > 5 && (caster.quietFor() > 4.5 || caster.aiDue() || caster.mateDue())) colourCommentary();
    const doneByTime = state.winnerTime != null && state.raceTime - state.winnerTime > AFTER_WIN_TIMEOUT;
    // once every player's marble is home there's nobody left to wait for
    const mine = sim.marbles.filter((m) => m.owner);
    if (mine.length && mine.every((m) => m.finished)) state.homeT = (state.homeT || 0) + dt; else state.homeT = 0;
    sfx.race(sim.standings().filter((m) => !m.finished).slice(0, 5).reduce((a, m, _, l) => a + Math.abs(m.vs) / l.length, 0), state.winnerTime != null ? 1 : 0.3 + 0.5 * Math.pow(Math.min(1, Math.max(0, progress(sim.standings()[0]) / sim.track.finishS)), 3));
    if (sim.allFinished() || doneByTime || state.homeT > 4 || state.raceTime > 300) {
      state.phase = 'finishing';
      state.finishT = 2.5;
    }
    phoneT += dt;
    if (phoneT > 0.25) { phoneT = 0; pushViews(); }
    posT += realDt;
    if (posT > 0.1) { posT = 0; broadcastPositions(); }
  }
  if (state.phase === 'finishing') {
    sim.update(dt, false); cinema.record(); if (cinema.photo) cinema.speed(sim, dt, false);
    state.finishT -= dt;
    if (state.finishT <= 0) finishRace();
  }
  if (state.phase !== 'race' && state.phase !== 'finishing' || state.paused || midnight.active) sfx.race(0, state.phase === 'countdown' ? 0.25 : state.phase === 'results' ? 0.2 : 0);
  if (state.phase === 'results') {
    // keep marbles settling in the run-out while results show
    sim?.update(dt, false);
    resT += dt;
    const R = state.results;
    // the last few seconds of bribing wait for the show to finish
    if (R.openIn > 0) { if (!cinema.active || R.openIn > 5) R.openIn -= dt; if (R.openIn <= 0) { renderResults(); pushViews(); } }
    if (resT > 1) {
      resT = 0;
      if (!R.done && (performance.now() - R.startedAt) / 1000 > PICK_TIMEOUT) {
        for (const k of R.picks) if (!k.target) autoPick(k);
        finalizeDamage(); pushViews();
      }
      // somebody owed a pick has wandered off: choose for them
      if (!R.done && R.openIn <= 0 && (performance.now() - R.startedAt) / 1000 > 6) {
        const gone = R.picks.filter((k) => !k.target && !state.players.get(k.by)?.connected);
        for (const k of gone) autoPick(k);
        if (gone.length && R.picks.every((k) => k.target)) finalizeDamage();
      }
      pushViews();
      renderResults();
    }
    if (R.done && state.settings.auto && !cinema.active) { R.nextIn -= dt; if (R.nextIn <= 0) nextRace(); }
  }

  cinema.update(dt); sfx.rain(state.weather === 'rain' && !state.paused && ['draft', 'countdown', 'race', 'finishing', 'results'].includes(state.phase));
  const racingNow = state.sim === sim && sim && state.phase !== 'lobby' && state.phase !== 'draft';
  const rp = racingNow ? cinema.replay : null, seen = rp || sim; // a replay draws the race as it was
  if (racingNow) world.syncMarbles(seen.marbles, rp ? dt * 0.8 : dt, state.phase !== 'results' || !!rp);
  world.animate(now / 1000, racingNow && sim.started, state.raceTime, racingNow ? seen.t : now / 1000);
  world.syncFans(now / 1000, racingNow && sim.started ? seen.marbles.filter((m) => !m.finished).map((m) => m.s) : null);
  const inRace = racingNow;
  world.syncPickups(inRace ? seen.pickups : null, inRace ? seen.t : 0, now / 1000, realDt, state.settings.pickups);
  if (inRace) world.syncTempZones(seen.tempZones);
  world.syncFx(inRace ? seen : null);
  world.syncPeels(inRace ? seen.peels : state.track?.peels.map((p, i) => ({ ...p, id: 't' + i, back: 0 })), inRace ? seen.t : 0);
  director.style = state.settings.camera;
  // with lots of players the standings move into a sidebar beside the split screen
  const side = ['race', 'finishing'].includes(state.phase) ? director.sidebar : 0;
  if (side !== lastSide) { lastSide = side; $('hud').classList.toggle('side', side > 0); $('hud').style.setProperty('--side', side + 'px'); document.body.style.setProperty('--side', side + 'px'); $('subtitle').classList.toggle('side', side > 0); }
  director.update(dt, sim);
  renderPaneLabels(); renderCarousel(realDt);

  hudT += dt;
  if (hudT > 0.1 && (state.phase === 'race' || state.phase === 'finishing' || state.phase === 'countdown')) {
    hudT = 0;
    renderStandings();
    const cap = $('caption');
    cap.textContent = director.caption;
    cap.classList.toggle('hidden', !director.caption);
  }
  world.render(realDt); cinema.afterRender();
  requestAnimationFrame(frame);
}

// ---------------- boot ----------------
// re-load saved photo skins, then refresh anything showing them
Promise.all([...state.players.values()].filter((p) => p.photo).map((p) => loadPhoto(p.pid, p.photo))).then(() => { renderLobby(); pushViews(); });
bindLobby();
newTrack();
renderLobby();
renderJoin();
net.start();
requestAnimationFrame(frame);

// handy for testing from the browser console
window.mm = { state, caster, startCountdown, begin, newTrack, world, director, net, party, midnight, sfx, cinema, awards, finishRace, handleEvents };
