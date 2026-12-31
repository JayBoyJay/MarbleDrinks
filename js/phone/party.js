// Betting mode on the phone: the tab bar, picking a marble, mini-games, the
// shop, side bets, stats and bribes. The race tab itself (map, countdown, results) lives in
// play.html, which hands over here for everything else.
import { soon } from './soon.js';
import { SKIN_BY_ID, skinPreview, isCustomSkin, hasCustomSkin } from '../skins.js';
import { POWERS, PRICES, SHOP_ONLY, DRINKS, GAME_PAY, TRAILS, BET, REACTIONS } from '../powers.js';
import { GAMES, GAME_IDS, createPlayer } from './games.js';

const $ = (id) => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TABS = [['race', '🏁', 'Race'], ['games', '🎮', 'Games'], ['shop', '🛒', 'Shop'], ['bets', '🔮', 'Bets'], ['bribe', '💰', 'Bribe'], ['stats', '📊', 'Stats']];

export function createPartyPhone({ send, buzz, showSection, dock, rerender }) {
  let v = null, tab = 'race', designing = false, bribeSig = '', lastPhase = null, draftSig = '', shopSig = '', vouchSig = '';
  const thumbs = new Map(), asked = new Set();
  // a picture of any marble; photo marbles are fetched from the race screen once
  function pic(skin, size = 96) {
    if (!isCustomSkin(skin)) return skinPreview(SKIN_BY_ID[skin] ? skin : 'ruby', size);
    if (hasCustomSkin(skin)) return skinPreview(skin, size); // our own, made on this phone
    if (thumbs.has(skin)) return thumbs.get(skin);
    if (!asked.has(skin)) { asked.add(skin); send({ t: 'thumb?', skin }); }
    return skinPreview('chrome', size);
  }

  // ---------------- tabs ----------------
  const bar = $('tabs');
  for (const [id, icon, name] of TABS) {
    const b = make('button'); b.dataset.t = id; b.innerHTML = '<i></i><span></span>';
    b.children[0].textContent = icon; b.children[1].textContent = name; b.onclick = () => go(id); bar.appendChild(b);
  }
  function go(id) {
    if (tab === 'games' && id !== 'games') idle();
    tab = id; designing = false;
    if (id === 'stats') send({ t: 'stats' });
    if (id === 'bets') { sel = null; send({ t: 'board' }); }
    giving = null; $('gfCard').classList.add('hidden');
    if (id === 'games') idle();
    draftSig = shopSig = bribeSig = ''; window.scrollTo(0, 0); rerender();
  }
  setInterval(() => { if (v?.mode === 'betting' && tab === 'stats' && !document.hidden) send({ t: 'stats' }); }, 4000);
  setInterval(() => { if (v?.mode === 'betting' && tab === 'bets' && !document.hidden) send({ t: 'board' }); }, 1000);

  // ---------------- reactions ----------------
  let reactAt = 0;
  REACTIONS.forEach((e, i) => { const b = make('button', '', e); b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); const n = performance.now(); if (n - reactAt < 320) return; reactAt = n; send({ t: 'react', i }); buzz(12); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }); $('react').append(b); });
  // the emoji row and the special-race banner sit on top of the race tab, in both modes
  function extras(view, elsewhere) {
    const on = view?.you?.joined && !elsewhere, ph = view?.phase;
    $('react').classList.toggle('hidden', !on || !['countdown', 'race', 'finishing', 'results'].includes(ph));
    const S = on && ['draft', 'countdown', 'race', 'finishing'].includes(ph) ? view.special : null, el = $('special'); el.classList.toggle('hidden', !S); if (S && el.dataset.id !== S.id) { el.dataset.id = S.id; el.children[0].textContent = S.icon; el.children[1].textContent = S.name; el.children[2].textContent = S.desc; }
  }

  // called with every update from the race screen, before the race tab draws
  function update(view) {
    v = view; const on = v.mode === 'betting' && v.you?.joined;
    document.body.classList.toggle('bet', on);
    $('tabs').classList.toggle('hidden', !on); $('purse').classList.toggle('hidden', !on);
    if (!on) { $('vouch').textContent = ''; vouchSig = ''; lastPhase = v.phase; return false; }
    // picking a marble and the results need the race tab, so jump there when they start
    if (v.phase !== lastPhase) { if (v.phase === 'draft') { kind = 'win'; sel = null; brd = null; } if (['draft', 'results'].includes(v.phase) && tab !== 'race') { go2race(); } if (v.phase !== 'draft' && v.phase !== 'lobby') designing = false; lastPhase = v.phase; }
    for (const b of bar.children) { b.classList.toggle('on', b.dataset.t === tab); }
    const B = v.bet;
    $('pCoins').textContent = B.coins;
    $('pMult').textContent = '×' + B.mult; $('pMult').classList.toggle('hot', B.mult > 1);
    const r = v.race;
    $('pWho').textContent = v.phase === 'draft' ? (v.draft.mine ? '✓ ' + (v.draft.field.find((m) => m.id === v.draft.mine)?.name || '') : `Pick a marble: ${v.draft.t}s`)
      : B.marble ? B.marble.name + (r?.place ? ` · ${ord(r.place)}` : '') : v.phase === 'lobby' ? v.you.name : 'No marble';
    renderVouch(B);
    if (tab === 'race') return false; // play.html draws this one
    dock(null);
    showSection('s-' + tab);
    if (tab === 'shop') renderShop(B);
    if (tab === 'bribe') renderBribe(B);
    if (tab === 'bets') renderBets();
    if (tab === 'games') $('gPay').textContent = `${Math.round(GAME_PAY * B.mult * (B.double ? 2 : 1))} 🪙 per pass` + (B.double ? ' (double coins!)' : B.mult > 1 ? ` (your ×${B.mult} bonus)` : '');
    return true;
  }
  function go2race() { idle(); tab = 'race'; draftSig = ''; buzz([40, 40, 80]); }
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

  // ---------------- pick a marble ----------------
  function renderDraft() {
    showSection('s-draft');
    const D = v.draft, B = v.bet, my = D.field.find((m) => m.id === D.mine);
    if (!my) dock(null); else if (D.locked) dock('🔒 LOCKED IN', 'ready-on', () => { send({ t: 'lock', v: false }); buzz(15); });
    else dock(`LOCK IN ${my.name.toUpperCase()}`, 'primary lockin', () => { send({ t: 'lock', v: true }); buzz([20, 40, 60]); });
    $('dHelp').textContent = !my ? 'Tap a marble to choose it, then lock it in.' : D.locked ? 'You’re set. The race starts once everybody has. Tap the green button to change your mind.' : 'Lock it in to start sooner, or tap another to switch.';
    $('dTime').textContent = D.t; $('dTime').classList.toggle('hurry', D.t < 8);
    const sig = JSON.stringify([D.field, D.mine, D.locked, B.last, B.bonus, thumbs.size]);
    if (sig === draftSig) return; draftSig = sig;
    // up top: the best marble you have a bonus on, or else the one you backed last
    const free = D.field.filter((m) => !m.owner || m.id === D.mine), bonus = (m) => B.bonus[m.id] || 1;
    const again = free.filter((m) => bonus(m) > 1).sort((a, b) => bonus(b) - bonus(a))[0] || free.find((m) => m.id === B.last);
    const st = $('dStick'); st.classList.toggle('hidden', !again);
    if (again) {
      const x = bonus(again);
      st.className = 'stick' + (D.mine === again.id ? ' on' : ''); st.innerHTML = '<img alt=""><div><b></b><small></small></div><em></em>';
      st.querySelector('img').src = pic(again.skin, 128); st.querySelector('b').textContent = D.mine === again.id ? `You're on ${again.name}` : x > 1 ? `Back ${again.name} again` : `Stick with ${again.name}`;
      st.querySelector('small').textContent = x > 1 ? 'You’ve won with it, so it pays you more' : 'Win with it to earn ×1.5 on it from then on'; st.querySelector('em').textContent = x > 1 ? '×' + x : '';
      st.onclick = () => { send({ t: 'claim', id: again.id }); buzz(25); };
    }
    $('s-draft').classList.toggle('locked', !!D.locked); st.disabled = !!D.locked;
    const g = $('dGrid'); g.textContent = '';
    for (const m of D.field) {
      const mine = m.id === D.mine, c = make('button', 'mcard' + (mine ? ' mine' : m.owner ? ' gone' : ''));
      c.innerHTML = '<img alt=""><div><b></b><small></small></div>'; if (bonus(m) > 1) c.append(make('em', 'bon', '×' + bonus(m)));
      soon(() => { if (c.isConnected) c.querySelector('img').src = pic(m.skin); }); c.querySelector('b').textContent = m.name;
      c.querySelector('small').textContent = mine ? (D.locked ? '🔒 Locked in' : 'Your pick') : m.owner ? (m.lock ? '🔒 ' : '') + m.owner : m.form.length ? 'Last ' + m.form.slice(0, 4).join('·') : m.by ? 'by ' + m.by : 'New';
      c.disabled = (!!m.owner && !mine) || !!D.locked; c.onclick = () => { send({ t: 'claim', id: m.id }); buzz(25); };
      g.appendChild(c);
    }
    $('dDesign').textContent = B.design ? `🎨 Change my marble (${B.design.name})` : '🎨 Design my own marble';
  }
  $('dDesign').onclick = () => { designing = true; rerender(); window.scrollTo(0, 0); };
  // the design screen is the lobby screen with a name box
  function saveDesign() { send({ t: 'design', name: $('mName').value.trim() }); buzz([25, 25]); }
  $('mName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { $('mName').blur(); saveDesign(); } });
  function designUi() {
    const on = v.mode === 'betting';
    $('nameCard').classList.toggle('hidden', !on); $('skinLabel').textContent = on ? 'Design your marble' : 'Pick your marble';
    if (on && v.bet.design && !$('mName').value && document.activeElement !== $('mName')) $('mName').value = v.bet.design.name;
  }

  // ---------------- mini-games ----------------
  // Always a surprise: every game comes round once, in a shuffled order, before any
  // repeats. Walk out on one and it's waiting when you come back.
  let current = null, pending = null, lastId = null, nextT = null, bag = [];
  function draw() {
    if (!bag.length) { bag = [...GAME_IDS]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[bag.length - 1] === lastId) bag.unshift(bag.pop()); }
    return bag.pop();
  }
  const player = createPlayer($('gBox'), $('gBar'), (ok, msg) => {
    if (ok) send({ t: 'game', id: current }); lastId = current; current = null; buzz(ok ? [20, 30, 50] : 120);
    blip(ok);
    const o = make('div', 'g-result ' + (ok ? 'ok' : 'no')); o.append(make('b', '', ok ? 'Passed!' : msg || 'Missed'), make('small', '', ok ? msg || '' : 'No coins this time')); $('gBox').appendChild(o);
    nextT = setTimeout(play, ok ? 1000 : 1200);
  });
  function idle() {
    clearTimeout(nextT); player.stop(); if (current) pending = current; current = null;
    $('gName').textContent = pending ? `${GAMES[pending].icon} ${GAMES[pending].name}` : 'Sideshow Alley'; $('gHelp').textContent = pending ? 'You left this one half way. Have another go.' : 'Pass a game to win coins. You never know which is next.';
    const box = $('gBox'); box.textContent = ''; const b = make('button', 'primary g-play', '▶ Play'); b.onclick = play; box.appendChild(b);
  }
  function play() {
    clearTimeout(nextT); if (tab !== 'games') return;
    current = pending || draw(); pending = null;
    $('gName').textContent = `${GAMES[current].icon} ${GAMES[current].name}`; $('gHelp').textContent = GAMES[current].help;
    player.start(current);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && tab === 'games') idle(); });

  let actx = null;
  function blip(ok) { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime; o.type = 'triangle'; o.frequency.setValueAtTime(ok ? 880 : 220, t); if (ok) o.frequency.setValueAtTime(1320, t + 0.08); g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g).connect(actx.destination); o.start(); o.stop(t + 0.3); } catch { /* no sound */ } }

  // ---------------- shop ----------------
  function renderShop(B) {
    const sig = JSON.stringify([B.trails, B.trail, B.sale, B.coins, B.item, B.tilt, B.asking, B.waits.sip > 0 ? Math.ceil(B.waits.sip / 5) : 0, Math.ceil(B.waits.skull / 5)]);
    if (sig === shopSig) return; shopSig = sig;
    $('shHold').textContent = B.item ? `In your shop box: ${POWERS[B.item].icon} ${POWERS[B.item].name}. Use it during the race, then buy another.` : 'What you buy waits in your shop box, separate from your vape.';
    $('shGrid').textContent = ''; $('shBest').textContent = '';
    const cost = (n) => (B.sale ? Math.ceil(n / 2) : n), tag = (el, n) => { if (B.sale) { const s = make('s', '', n); el.append(s, ' '); } el.append(`${cost(n)} 🪙`); };
    for (const [key, full] of Object.entries(PRICES)) {
      const price = cost(full);
      const g = $(SHOP_ONLY.includes(key) ? 'shBest' : 'shGrid');
      if (key === 'scramble' && !B.tilt) continue;
      const P = POWERS[key], b = make('button', 'buy' + (B.item === key ? ' held' : '')); b.style.setProperty('--c', P.color);
      b.innerHTML = '<i></i><b></b><small></small><em></em>'; b.children[0].textContent = P.icon; b.children[1].textContent = P.name; b.children[2].textContent = P.desc; tag(b.children[3], full);
      b.disabled = !!B.item || B.coins < price; b.onclick = () => { send({ t: 'buy', key }); buzz(30); }; g.appendChild(b);
    }
    const tr = $('shTrails'); tr.textContent = '';
    for (const [id, T] of Object.entries(TRAILS)) {
      const own = B.trails.includes(id), on = B.trail === id, b = make('button', 'buy trail' + (on ? ' held' : '')); b.style.setProperty('--c', T.color); b.innerHTML = '<i></i><b></b><em></em>'; b.children[0].textContent = T.icon; b.children[1].textContent = T.name;
      if (own) b.children[2].textContent = on ? 'On. Tap to stop' : 'Yours. Tap to use'; else tag(b.children[2], T.price);
      b.disabled = !own && B.coins < cost(T.price); b.onclick = () => { send({ t: 'trail', id }); buzz(30); }; tr.appendChild(b);
    }
    const d = $('shDrinks'); d.textContent = '';
    for (const [kind, K] of Object.entries(DRINKS)) {
      const w = B.waits[kind], b = make('button', 'buy drink'); b.innerHTML = '<i></i><b></b><small></small><em></em>';
      b.children[0].textContent = K.icon; b.children[1].textContent = kind === 'sip' ? 'I took a sip' : 'I skulled one';
      b.children[2].textContent = B.asking === kind ? 'Waiting for someone to approve it…' : w > 0 ? `Again in ${w > 90 ? Math.ceil(w / 60) + ' min' : w + ' s'}` : 'Someone else has to approve it';
      b.children[3].textContent = `+${K.coins} 🪙`; b.disabled = !!B.asking || w > 0; b.onclick = () => { send({ t: 'drink', kind }); buzz(30); }; d.appendChild(b);
    }
  }
  function renderVouch(B) {
    const sig = B.vouch.map((d) => d.id).join(); if (sig === vouchSig) return; if (sig) buzz([60, 50, 60]); vouchSig = sig;
    const box = $('vouch'); box.textContent = '';
    for (const d of B.vouch) {
      const c = make('div', 'vcard'); c.append(make('b', '', `${DRINKS[d.kind].icon} Did ${d.name} ${d.kind === 'skull' ? 'skull their drink' : 'take a sip'}?`));
      const y = make('button', 'yes', 'Yes, saw it'), n = make('button', '', 'No');
      y.onclick = () => { send({ t: 'vouch', id: d.id, ok: true }); c.remove(); buzz(30); }; n.onclick = () => { send({ t: 'vouch', id: d.id, ok: false }); c.remove(); };
      const r = make('div', 'vrow'); r.append(y, n); c.append(r); box.append(c);
    }
  }

  // ---------------- bribes ----------------
  const deal = { to: 'winner', target: null, coins: 25 };
  for (const b of $('brTo').children) b.onclick = () => { deal.to = b.dataset.v; bribeSig = ''; renderBribe(v.bet); };
  for (const b of $('brAmt').children) b.onclick = () => { deal.coins = b.dataset.v === 'all' ? 'all' : Number(b.dataset.v); bribeSig = ''; renderBribe(v.bet); };
  // what "all" works out to, split two ways when bribing both
  const each = (B) => { const n = deal.to === 'both' && B.bribe.winner && B.bribe.second ? 2 : 1; return { n, c: deal.coins === 'all' ? Math.floor(B.coins / n) : deal.coins }; };
  function renderBribe(B) {
    const K = B.bribe, sig = JSON.stringify([K, B.coins, deal]); if (sig === bribeSig) return; bribeSig = sig;
    $('brShut').classList.toggle('hidden', K.open); $('brOpen').classList.toggle('hidden', !K.open);
    if (K.open && !K[deal.to] && deal.to !== 'both') deal.to = K.winner ? 'winner' : 'second';
    for (const b of $('brTo').children) { b.classList.toggle('on', b.dataset.v === deal.to); b.disabled = b.dataset.v === 'both' ? !(K.winner && K.second) : !K[b.dataset.v]; }
    if (deal.to === 'both' && !(K.winner && K.second)) deal.to = K.winner ? 'winner' : 'second';
    const who = { winner: K.names?.winner || 'the winner', second: K.names?.second || 'second place' };
    $('brWho').textContent = K.names ? `${deal.to === 'both' ? `${who.winner} and ${who.second}` : who[deal.to]} ${deal.to === 'both' ? 'are' : 'is'} choosing right now.` : `Whoever finishes ${deal.to === 'winner' ? 'first' : deal.to === 'second' ? 'second' : 'first or second'} gets your offer.`;
    if (!K.racers.some((r) => r.pid === deal.target)) deal.target = null;
    const g = $('brRacers'); g.textContent = '';
    for (const r of K.racers) { const b = make('button', 'mcard' + (deal.target === r.pid ? ' mine' : '')); b.innerHTML = '<img alt=""><div><b></b></div>'; b.querySelector('img').src = pic(r.skin); b.querySelector('b').textContent = r.name; b.onclick = () => { deal.target = r.pid; bribeSig = ''; renderBribe(v.bet); buzz(15); }; g.append(b); }
    if (!K.racers.length) g.append(make('p', 'dim', 'Nobody else has a marble in this race yet.'));
    for (const b of $('brAmt').children) b.classList.toggle('on', String(deal.coins) === b.dataset.v);
    const { n, c } = each(B), t = K.racers.find((r) => r.pid === deal.target), go = $('brGo'), ok = t && c >= 1 && c * n <= B.coins;
    go.disabled = !ok; go.textContent = !t ? 'Pick who should drink' : c * n > B.coins || c < 1 ? 'Not enough coins' : `Offer ${c} 🪙${n > 1 ? ' each' : ''} to make ${t.name} drink`;
    go.onclick = () => { send({ t: 'bribe', to: deal.to, target: deal.target, coins: c }); buzz([30, 30, 60]); };
    $('brMineCard').classList.toggle('hidden', !K.mine.length); const m = $('brMine'); m.textContent = '';
    for (const x of K.mine) { const d = make('div', 'srow'); const u = make('button', 'gchip', 'Take back'); u.onclick = () => { send({ t: 'unbribe', id: x.id }); buzz(20); }; d.append(make('b', '', `${x.to === 'winner' ? '🥇' : '🥈'} ${x.name} drinks`), make('span', 'gold', `${x.coins} 🪙`), u); m.append(d); }
  }

  // ---------------- side bets ----------------
  // tap once to choose, tap the same one again to bet. The odds move all the time,
  // so the tiles are updated in place and never jump about under your thumb.
  let brd = null, kind = 'win', stake = BET.stakes[1], sel = null; const tiles = new Map();
  for (const b of $('btKind').children) b.onclick = () => { kind = b.dataset.v; sel = null; renderBets(); buzz(12); };
  for (const n of BET.stakes) { const b = make('button', '', `${n} 🪙`); b.onclick = () => { stake = n; renderBets(); buzz(12); }; b.dataset.v = n; $('btAmt').append(b); }
  function renderBets() {
    const K = brd, g = $('btGrid'), open = !!K?.open, list = open ? K[kind] : [], coins = v?.bet?.coins ?? 0;
    $('btShut').classList.toggle('hidden', open || !K); $('btOpen').classList.toggle('hidden', !open);
    $('btShutT').textContent = ['race', 'finishing', 'results'].includes(v?.phase) ? 'Bets are closed for this race' : 'Bets open when the marbles are drawn';
    for (const b of $('btKind').children) b.classList.toggle('on', b.dataset.v === kind); for (const b of $('btAmt').children) { b.classList.toggle('on', Number(b.dataset.v) === stake); b.disabled = Number(b.dataset.v) > coins; }
    $('btBar').style.transform = `scaleX(${open ? 1 - K.shut : 0})`;
    $('btHelp').textContent = kind === 'win' ? 'Any marble but your own. Bets shut when the leader gets half way.' : K?.draft ? 'You can bet on this once the race starts and everyone’s picked.' : list.length ? 'Last out of the marbles people are backing.' : 'Needs at least two players with marbles.';
    const seen = new Set(), full = (K?.mine.length || 0) >= BET.slips;
    for (const m of [...list].sort((a, b) => a.name.localeCompare(b.name))) {
      const id = kind + m.id; seen.add(id); let t = tiles.get(id);
      if (!t) { t = make('button', 'mcard bt'); t.innerHTML = '<img alt=""><div><b></b><small></small></div><em></em>'; t.querySelector('b').textContent = m.name; t.onclick = () => tapBet(id, m.id); tiles.set(id, t); g.append(t); }
      const pay = Math.min(BET.max, Math.round(stake * m.x)), on = sel === id; const src = pic(m.skin); if (t.dataset.src !== src) { t.dataset.src = src; t.querySelector('img').src = src; }
      t.classList.toggle('mine', on); t.classList.toggle('gone', m.you); t.disabled = m.you || full; t.querySelector('em').textContent = '×' + m.x;
      t.querySelector('small').textContent = on ? (coins < stake ? 'Too few coins' : `Tap to win ${pay}`) : m.you ? (kind === 'win' ? 'Your marble' : 'You') : [m.place ? ord(m.place) : '', kind === 'win' ? m.by : ''].filter(Boolean).join(' · ') || 'Free';
    }
    for (const [id, t] of tiles) if (!seen.has(id)) { t.remove(); tiles.delete(id); }
    const mine = K?.mine || [], box = $('btMine'); $('btMineCard').classList.toggle('hidden', !mine.length); box.textContent = '';
    for (const b of mine) { const d = make('div', 'srow'); d.append(make('b', '', `${b.kind === 'win' ? '🏆' : '🍺'} ${b.name} ${b.kind === 'win' ? 'to win' : 'to come last'}`), make('span', '', `${b.coins} 🪙`), make('span', 'gold', `pays ${b.pays}`)); box.append(d); }
    if (full) $('btHelp').textContent = `That’s your ${BET.slips} bets for this race.`;
  }
  function tapBet(id, target) { if (sel !== id) { sel = id; buzz(15); renderBets(); return; } send({ t: 'bet', kind, target, coins: stake }); sel = null; buzz([30, 30, 60]); renderBets(); }

  // ---------------- gifts ----------------
  let giving = null;
  for (const n of [10, 25, 50, 100]) { const b = make('button', '', `${n} 🪙`); b.dataset.v = n; b.onclick = () => { if (giving) send({ t: 'gift', to: giving.pid, coins: n }); giving = null; $('gfCard').classList.add('hidden'); buzz([20, 30, 50]); }; $('gfAmt').append(b); }
  $('gfNo').onclick = () => { giving = null; $('gfCard').classList.add('hidden'); };
  function gift(r) { giving = r; $('gfWho').textContent = `Send coins to ${r.name}`; for (const b of $('gfAmt').children) b.disabled = Number(b.dataset.v) > (v?.bet?.coins ?? 0); $('gfCard').classList.remove('hidden'); window.scrollTo({ top: 0, behavior: 'smooth' }); buzz(15); }

  // ---------------- stats ----------------
  function renderStats(s) {
    const M = s.me; $('stMe').textContent = '';
    for (const [k, x] of [['Best bonus', `×${M.mult}`], ['Coins won', M.earned], ['Games passed', M.games], ['Races', M.races]]) { const d = make('div'); d.append(make('b', '', x), make('small', '', k)); $('stMe').append(d); }
    $('stLoyal').textContent = M.bonus.length ? `Your bonuses: ${M.bonus.map((b) => `${b.name} ×${b.mult}`).join(', ')}. Yours to keep, and they count whenever you back that marble.` : 'Win a race and you earn ×1.5 coins whenever you back that marble again.';
    const t = $('stRows'); t.textContent = '';
    s.rows.forEach((r, i) => { const d = make('div', 'srow' + (r.you ? ' you' : '')); const img = make('img'); img.alt = ''; img.src = pic(r.skin, 60); const two = make('div', 'two'), line = make('div'); line.append(make('span', '', `${r.pts} pts`), make('span', 'gold', `${r.coins} 🪙`), make('span', '', `🍺${r.drinks} 🥃${r.sips}`)); two.append(make('b', '', r.name), line); d.append(make('i', '', i + 1), img, two); if (r.pid) { const b = make('button', 'gchip gift', '🎁'); b.title = `Send coins to ${r.name}`; b.onclick = () => gift(r); d.append(b); } else d.append(make('span', 'gift')); t.append(d); });
    const f = $('stForm'); f.textContent = ''; $('stFormCard').classList.toggle('hidden', !s.form.length);
    for (const m of s.form) { const d = make('div', 'srow'); const img = make('img'); img.alt = ''; img.src = pic(m.skin, 60); d.append(img, make('b', '', m.name), make('span', '', m.form.join(' · ')), make('span', 'gold', m.wins ? `🏆${m.wins}` : '')); f.append(d); }
  }
  // ---------------- messages ----------------
  let toastT = null, waiting = [], busyT = 0;
  // several at once (a bet, a prize, an unlock) take turns
  function toast(text, kind = '') { const now = performance.now(); if (kind !== 'drink' && now < busyT) { waiting.push([text, kind]); if (waiting.length === 1) setTimeout(function go() { const m = waiting.shift(); if (m) { busyT = 0; say(...m); } if (waiting.length) setTimeout(go, 2100); }, busyT - now); return; } say(text, kind); }
  function say(text, kind) { busyT = performance.now() + (kind === 'drink' ? 4000 : 1900); const t = $('note'); t.textContent = text; t.className = 'note-toast show ' + kind; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), kind === 'drink' ? 6000 : 2800); if (kind === 'drink') buzz([200, 80, 200]); }
  let mnT = null;
  function midnight(m) {
    clearInterval(mnT); const box = $('mnPhone'); box.classList.toggle('hidden', m.left == null); if (m.left == null) return;
    const at = performance.now() + m.left * 1000; let was = null;
    mnT = setInterval(() => { const l = Math.ceil((at - performance.now()) / 1000); if (l === was) return; was = l; if (l <= 10 && l > 0) buzz(60); if (l === 0) buzz([300, 100, 300, 100, 500]); $('mnPhoneN').textContent = l > 0 ? l : m.year; $('mnPhoneT').textContent = l > 0 ? 'to midnight' : 'Happy New Year! 🥂'; box.classList.toggle('boom', l <= 0); if (l < -50) { clearInterval(mnT); box.classList.add('hidden'); } }, 80);
  }
  function onMsg(m) {
    if (m.t === 'note') toast(m.text, m.kind);
    else if (m.t === 'gain') { if (v?.bet) v.bet.coins = m.coins; $('pCoins').textContent = m.coins; const s = $('gBox').querySelector('.g-result.ok small'); if (s) s.textContent = `+${m.n} 🪙`; const p = $('pCoins').parentElement; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); }
    else if (m.t === 'stats') renderStats(m);
    else if (m.t === 'board') { brd = m; if (tab === 'bets') renderBets(); }
    else if (m.t === 'thumb') { if (m.data) { thumbs.set(m.skin, m.data); draftSig = ''; if (v) rerender(); } }
    else if (m.t === 'midnight') midnight(m);
    else return false;
    return true;
  }

  return { update, extras, onMsg, renderDraft, designUi, saveDesign, pic, get designing() { return designing; }, set designing(x) { designing = x; }, get tab() { return tab; }, go };
}
