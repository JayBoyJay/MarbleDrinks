// Betting mode, on the race screen. Sixteen marbles race; each player backs one
// (one backer per marble), plays mini-games on their phone for coins, and spends
// the coins on power-ups for the marble they backed, or on bribes. This file owns
// the draw, the wallets, the shop, drink approvals, bribes, side bets and gifts.
// main.js runs the race.
import { SKINS, SKIN_BY_ID, isCustomSkin, hasCustomSkin, customSkinId, skinColor } from '../skins.js';
import { HAT_IDS } from '../hats.js';
import { POWERS, PRICES, GAME_PAY, LOYALTY, DRINKS, TRAILS, BET } from '../powers.js';
import { winOdds, lastOdds } from './odds.js';
import { progress } from './sim.js';
import { GOLDEN } from './specials.js';
export const COIN_WORTH = 2, LUCKY = 25, UNLUCKY = 10;

export const FIELD = 16;
const PRIZES = [150, 110, 85, 65, 65, 50, 50, 50];
export const prize = (place) => PRIZES[place - 1] ?? 30;
const DESIGN_CHANCE = 0.8; // how likely a designed marble nobody has a claim on makes the draw
const HOUSE = ['Ruby Roller', 'Big Blue', 'Limey', 'Sunny Jim', 'Cosmo', 'Cheeky Cat', 'Greenie', 'Eight Ball Paul', 'The Niner', 'Checkers', 'Buzz', 'Zeb', 'Scorcher', 'Frosty', 'Smiler', 'Grumps', 'Roy G', 'Digger', 'Splitz', 'Dotty', 'Choc Top', 'Midas', 'Tin Man', 'Toxic Ted'];
const pickName = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function createParty({ state, store, net, sendTo, pushViews, pushView, feedLine, sfx, connected, nameOf, ensureTally, saveTally, marbleOf, onClaim, onTrail }) {
  const D = { wallets: {}, designs: {}, form: {}, ...store.load('party', {}) };
  const save = () => store.save('party', D);
  const drinks = new Map(); // requests waiting for a witness
  let reqId = 1;
  let field = [], picks = new Map(); // marble id -> pid
  const locked = new Set();             // players who've locked their pick in
  const betting = () => state.settings.mode === 'betting';
  const note = (pid, text, kind = '') => sendTo(pid, { t: 'note', text, kind });

  function wallet(pid) { return (D.wallets[pid] ||= { coins: 50, earned: 0, streak: 0, last: null, item: null, games: 0, sipAt: 0, skullAt: 0 }); }
  function give(pid, n, times = 1) { const w = wallet(pid), c = Math.round(n * times); w.coins += c; w.earned += c; return c; }
  // the TV was closed with offers on the table: everyone gets their coins back
  for (const b of D.bribes || []) if (D.wallets[b.from]) D.wallets[b.from].coins += b.coins;
  for (const b of D.bets || []) if (D.wallets[b.from]) D.wallets[b.from].coins += b.coins;
  D.bribes = []; D.bets = [];
  // somebody was holding a power-up that has since been retired: refund it
  for (const w of Object.values(D.wallets)) if (w.item && !PRICES[w.item]) { w.coins += { earthquake: 150, pickpocket: 50 }[w.item] || 100; w.item = null; }
  const twist = (id) => state.special?.id === id && ['draft', 'countdown', 'race', 'finishing', 'results'].includes(state.phase);
  const priceOf = (n) => (twist('sale') && state.phase !== 'results' ? Math.ceil(n / 2) : n);
  // the winner's bonus: earned by winning with a marble, kept for good, and only
  // counted while you're backing that same marble
  const bonusOn = (pid, id) => LOYALTY[Math.min(LOYALTY.length - 1, (id && wallet(pid).won?.[id]) || 0)];
  const bonuses = (pid) => Object.keys(wallet(pid).won || {}).filter((id) => byId(id)).map((id) => ({ id, mult: bonusOn(pid, id) })).sort((a, b) => b.mult - a.mult);
  let grew = null; // whose bonus went up in the last race

  // ---------------- marbles ----------------
  const houseMarble = (i) => (SKINS[i] ? { id: 'h' + i, name: HOUSE[i] || SKINS[i].nick || SKINS[i].name, skin: SKINS[i].id, hat: (i * 7) % 10 < 6 ? HAT_IDS[1 + (i * 37) % (HAT_IDS.length - 1)] : 'none', by: null } : null);
  const byId = (id) => (id?.startsWith('d_') ? D.designs[id.slice(2)] : id?.startsWith('h') ? houseMarble(Number(id.slice(1))) : null);
  const usable = (m) => (isCustomSkin(m.skin) && !hasCustomSkin(m.skin) ? { ...m, skin: SKINS[0].id } : m);
  const shuffled = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // the draw: a marble you have a bonus on comes back, then the one you backed last; designed marbles
  // probably make it, house marbles fill the rest
  function draw() {
    const people = connected(), size = Math.max(FIELD, Math.min(24, people.length));
    const out = new Map();
    const add = (m) => { if (m && out.size < size && !out.has(m.id)) out.set(m.id, m); };
    const held = people.map((p) => bonuses(p.pid)); for (const h of held) add(byId(h[0]?.id));
    for (const p of people) add(byId(wallet(p.pid).last));
    for (const d of shuffled(Object.values(D.designs))) if (Math.random() < DESIGN_CHANCE) add(d);
    for (const h of held) for (const b of h.slice(1)) add(byId(b.id));
    const skins = new Set([...out.values()].map((m) => m.skin));
    // there are hundreds of house marbles, so a few regulars come back each time: that way they have form
    const stable = shuffled(SKINS.map((_, i) => houseMarble(i))), raced = stable.filter((m) => D.form[m.id]).slice(0, 5), house = [...raced, ...stable.filter((m) => !raced.includes(m))];
    for (const m of house) if (!skins.has(m.skin)) add(m);
    for (const m of house) add(m);
    refund();
    field = shuffled([...out.values()]); picks = new Map(); locked.clear();
  }
  const pickOf = (pid) => { for (const [id, p] of picks) if (p === pid) return id; return null; };

  function claim(pid, id) {
    if (state.phase !== 'draft' || !field.some((m) => m.id === id) || locked.has(pid)) return;
    const holder = picks.get(id);
    if (holder && holder !== pid) { note(pid, `${nameOf(holder)} got there first. Pick another one.`, 'bad'); return; }
    const mine = pickOf(pid); if (mine) picks.delete(mine);
    if (mine !== id) { picks.set(id, pid); sfx.play('pop'); dropOwnBets(pid, id); }
  }
  // the skin, hat or photo changed on the phone: the designed marble follows
  function restyle(pid) { const d = D.designs[pid], p = state.players.get(pid); if (!d || !p) return; d.skin = p.skin; d.hat = p.hat || 'none'; const i = field.findIndex((m) => m.id === d.id); if (i >= 0) field[i] = d; save(); }
  // races in a row on one marble, for the Most Loyal award
  function lockIn(pid, id) {
    const w = wallet(pid), n = state.raceNo + 1; if (w.last === id && w.race === n) return; // the same race, started again
    w.streak = w.last === id ? w.streak + 1 : 1; w.last = id; w.race = n; w.bestStreak = Math.max(w.bestStreak || 0, w.streak);
  }

  function entrants() {
    return field.map((f) => {
      const m = usable(f), pid = picks.get(m.id) || null, who = pid ? nameOf(pid) : null;
      if (pid) lockIn(pid, m.id);
      return { id: m.id, name: m.name, skin: m.skin, hat: m.hat || 'none', color: skinColor(m.skin), bot: !pid, owner: pid, backer: who, trail: pid ? wallet(pid).trail : null, label: pid ? `${m.name} · ${who}` : m.name };
    });
  }

  // ---------------- dropping in mid-race ----------------
  // a lucky dip among the marbles nobody has, open until the leader reaches half way
  function dipOpen() {
    const sim = state.sim; if (state.phase !== 'race' || !sim) return false;
    const lead = sim.standings()[0];
    return !lead.finished && lead.s < sim.track.finishS * 0.5 && sim.marbles.some((m) => m.bot && !m.finished);
  }
  function dip(pid) {
    if (!dipOpen() || marbleOf(pid)) return;
    const free = state.sim.marbles.filter((m) => m.bot && !m.finished);
    const m = free[Math.floor(Math.random() * free.length)];
    if (!state.sim.claim(m.id, pid, nameOf(pid))) return;
    if (betting()) { lockIn(pid, m.id); dropOwnBets(pid, m.id); }
    onTrail(m.id, wallet(pid).trail); save(); onClaim(m, nameOf(pid));
  }

  // ---------------- messages from phones ----------------
  function onPhone(pid, msg, p) {
    if (msg.t === 'stats') { sendTo(pid, stats(pid)); return true; }
    if (msg.t === 'board') { if (p && betting()) sendTo(pid, board(pid)); return true; }
    if (!p) return false;
    const w = wallet(pid);
    switch (msg.t) {
      case 'lock': { // happy with that one: once everybody is, the race starts
        if (state.phase !== 'draft') return true;
        if (msg.v && pickOf(pid)) { if (!locked.has(pid)) sfx.play('lock'); locked.add(pid); } else locked.delete(pid);
        pushViews(); return true;
      }
      case 'claim': claim(pid, String(msg.id)); pushViews(); return true;
      case 'dip': dip(pid); pushViews(); return true;
      case 'design': {
        const name = pickName(msg.name, 14) || `${p.name}'s marble`.slice(0, 14);
        const old = D.designs[pid];
        D.designs[pid] = { id: 'd_' + pid, name, skin: p.skin, hat: p.hat || 'none', by: pid };
        const i = field.findIndex((m) => m.id === 'd_' + pid);
        if (i >= 0) field[i] = D.designs[pid]; // already in this draw: update it
        if (!old) { feedLine(`🎨 ${p.name} designed ${name}`); note(pid, `${name} is in the next draw.`, 'good'); }
        save(); pushViews(); return true;
      }
      case 'game': { // one mini-game passed
        const now = Date.now(); if (now - (p.gameAt || 0) < 1500) return true;
        p.gameAt = now; w.games++;
        const n = give(pid, GAME_PAY, multOf(pid) * (twist('double') ? 2 : 1)); save();
        sendTo(pid, { t: 'gain', n, coins: w.coins }); pushView(pid); return true;
      }
      case 'buy': {
        const price = priceOf(PRICES[msg.key] || 0); if (!price || (msg.key === 'scramble' && state.settings.steer !== 'tilt')) return true;
        if (w.item) note(pid, 'Use the one you have first.', 'bad');
        else if (w.coins < price) note(pid, `You need ${price - w.coins} more coins.`, 'bad');
        else { w.coins -= price; w.item = msg.key; save(); note(pid, `${POWERS[msg.key].icon} ${POWERS[msg.key].name} bought. It's in your shop box.`, 'good'); }
        pushView(pid); return true;
      }
      case 'item': { // set off the shop power-up
        const m = marbleOf(pid);
        if (!w.item || !m || state.phase !== 'race' || state.paused || m.finished) return true;
        if (state.sim.fire(m.id, w.item)) { w.item = null; save(); }
        else note(pid, `Can't use ${POWERS[w.item].name} right now. Try again in a second.`, 'bad');
        pushView(pid); return true;
      }
      case 'trail': { // buy one, or switch between (and off) the ones you own
        const T = TRAILS[msg.id], own = (w.trails ||= []); if (!T) return true; const price = priceOf(T.price);
        if (own.includes(msg.id)) w.trail = w.trail === msg.id ? null : msg.id;
        else if (w.coins < price) { note(pid, `You need ${price - w.coins} more coins.`, 'bad'); return true; }
        else { w.coins -= price; own.push(msg.id); w.trail = msg.id; note(pid, `${T.icon} ${T.name} is yours for the night.`, 'good'); }
        const m = marbleOf(pid); if (m) onTrail(m.id, w.trail); save(); pushView(pid); return true;
      }
      case 'bet': placeBet(pid, msg, w); pushView(pid); sendTo(pid, board(pid)); return true;
      case 'gift': {
        const to = String(msg.to), n = Math.floor(Number(msg.coins)), o = state.players.get(to);
        if (!o || to === pid || !(n >= 1)) return true;
        if (w.coins < n) { note(pid, `You only have ${w.coins} coins.`, 'bad'); return true; }
        w.coins -= n; w.gifted = (w.gifted || 0) + n; wallet(to).coins += n; save(); sfx.play('cash');
        note(pid, `🎁 ${n} coins sent to ${o.name}.`, 'good'); note(to, `🎁 ${p.name} sent you ${n} coins!`, 'good'); feedLine(`🎁 ${p.name} gave ${o.name} ${n} 🪙`);
        pushView(to); pushView(pid); sendTo(pid, stats(pid)); return true;
      }
      case 'bribe': offerBribe(pid, msg, p, w); pushViews(); return true;
      case 'unbribe': { const i = D.bribes.findIndex((b) => b.id === msg.id && b.from === pid); if (i >= 0 && slotOpen(D.bribes[i].to)) { w.coins += D.bribes[i].coins; D.bribes.splice(i, 1); save(); } pushViews(); return true; }
      case 'drink': askDrink(pid, msg.kind, p, w); pushViews(); return true;
      case 'vouch': vouch(pid, msg.id, !!msg.ok); pushViews(); return true;
    }
    return false;
  }

  // ---------------- bribes ----------------
  // Offers sit in the middle until the pick is made. If the winner (or second
  // place) picks your target they keep the coins; if not, you get them back.
  const pickFor = (slot) => state.results?.picks.find((k) => k.kind === (slot === 'winner' ? 'drink' : 'sip'));
  function slotOpen(slot) {
    if (['countdown', 'race', 'finishing'].includes(state.phase)) return true;
    const k = state.phase === 'results' && pickFor(slot); return !!k && !k.target;
  }
  // everyone who could end up drinking: whoever has a marble in this race
  const racers = () => (state.phase === 'results' ? state.results?.humans.map((h) => h.id) || [] : state.sim && state.phase !== 'draft' ? state.sim.marbles.filter((m) => m.owner).map((m) => m.owner) : []);
  function offerBribe(pid, msg, p, w) {
    const slots = msg.to === 'both' ? ['winner', 'second'] : ['winner', 'second'].includes(msg.to) ? [msg.to] : [];
    const each = Math.floor(Number(msg.coins)), target = String(msg.target);
    const open = slots.filter((s) => slotOpen(s) && pickFor(s)?.by !== target && pickFor(s)?.by !== pid);
    if (!open.length) { note(pid, 'Too late to bribe them.', 'bad'); return; }
    if (!(each >= 1) || target === pid || !racers().includes(target)) { note(pid, 'Pick somebody who has a marble in this race.', 'bad'); return; }
    if (w.coins < each * open.length) { note(pid, `That needs ${each * open.length} coins.`, 'bad'); return; }
    for (const to of open) {
      w.coins -= each;
      const old = D.bribes.find((b) => b.from === pid && b.to === to && b.target === target);
      if (old) old.coins += each; else D.bribes.push({ id: reqId++, from: pid, to, target, coins: each });
    }
    save(); sfx.play('cash');
    feedLine(`💰 Somebody's offering ${each * open.length} 🪙 to make ${nameOf(target)} drink`);
    note(pid, open.length < slots.length ? 'Offer made to the one who can still pick.' : 'Offer made. You get it back if they pick someone else.', 'good');
  }
  // what's on the table for one slot: target -> { coins, from }
  function offers(slot, picker) {
    const out = {};
    for (const b of D.bribes) if (b.to === slot && b.from !== picker) { const o = (out[b.target] ||= { coins: 0, from: [] }); o.coins += b.coins; o.from.push(nameOf(b.from)); }
    return out;
  }
  const slotOf = (kind) => (kind === 'drink' ? 'winner' : 'second');
  function payBribes(kind, picker, target) {
    const slot = slotOf(kind), won = { coins: 0, from: [] }, paidBy = [];
    D.bribes = D.bribes.filter((b) => {
      if (b.to !== slot) return true;
      if (b.target === target && b.from !== picker) { won.coins += b.coins; won.from.push(nameOf(b.from)); paidBy.push(b); } else { wallet(b.from).coins += b.coins; }
      return false;
    });
    if (won.coins) { give(picker, won.coins); const pw = wallet(picker); pw.pocketed = (pw.pocketed || 0) + won.coins; for (const b of paidBy) { const bw = wallet(b.from); bw.bribed = (bw.bribed || 0) + b.coins; } note(picker, `You pocketed a ${won.coins} coin bribe.`, 'good'); feedLine(`💰 ${nameOf(picker)} took ${won.coins} 🪙 from ${won.from.join(' and ')}`); sfx.play('cash'); }
    save(); return won.coins ? won : null;
  }
  // nobody chose in time: the biggest bribe wins, otherwise null
  function bestOffer(kind, picker, ids) { const o = offers(slotOf(kind), picker); return ids.filter((id) => o[id]).sort((a, b) => o[b].coins - o[a].coins)[0] || null; }
  // offers that can't pay out go straight back (all of them when no race is on)
  function refund(keep = () => false) { if (!betsClosed()) refundBets(() => true); D.bribes = D.bribes.filter((b) => { if (keep(b)) return true; wallet(b.from).coins += b.coins; return false; }); save(); }
  function raceOver() { refund((b) => { const k = pickFor(b.to); return k && k.by !== b.target && k.by !== b.from && racers().includes(b.target); }); }

  // ---------------- side bets ----------------
  // Two markets, open until the leader reaches half way: which marble wins, and
  // which player comes last. The odds follow the race and are locked in when you bet.
  const flip = () => twist('flip');
  function betsOpen() {
    if (state.phase === 'draft' || state.phase === 'countdown') return true;
    if (state.phase !== 'race' || !state.sim) return false; const lead = state.sim.standings()[0]; return !lead.finished && progress(lead) < state.sim.track.finishS * 0.5;
  }
  const betsClosed = () => ['finishing', 'results'].includes(state.phase);
  function markets() {
    if (state.phase === 'draft' || !state.sim) { const x = winOdds(field.map(() => 0), 400); return { win: field.map((m, i) => ({ id: m.id, name: m.name, skin: usable(m).skin, owner: picks.get(m.id) || null, place: null, x: x[i] })), last: [] }; }
    const sim = state.sim, st = sim.standings(), lead = progress(st[0]), left = sim.track.finishS - lead, back = st.map((m) => lead - progress(m)), own = st.filter((m) => m.owner), oback = own.map((m) => lead - progress(m)), n = st.length;
    const w = (flip() ? lastOdds : winOdds)(back, left), l = (flip() ? winOdds : lastOdds)(oback, left), place = (i) => (flip() ? n - i : i + 1);
    return { win: st.map((m, i) => ({ id: m.id, name: m.name, skin: m.skin, owner: m.owner, place: place(i), x: w[i] })), last: own.length < 2 ? [] : own.map((m, i) => ({ id: m.owner, name: nameOf(m.owner), skin: m.skin, owner: m.owner, place: place(st.indexOf(m)), x: l[i] })) };
  }
  const pays = (coins, x) => Math.min(BET.max, Math.round(coins * x));
  function placeBet(pid, msg, w) {
    const kind = msg.kind === 'last' ? 'last' : 'win', coins = Number(msg.coins), o = betsOpen() && markets()[kind].find((m) => m.id === String(msg.target));
    if (!betsOpen()) return note(pid, 'Bets are closed. They reopen for the next race.', 'bad');
    if (!o || o.owner === pid || !BET.stakes.includes(coins)) return note(pid, o?.owner === pid ? 'You can’t bet on yourself.' : 'That one isn’t running any more.', 'bad');
    if (D.bets.filter((b) => b.from === pid).length >= BET.slips) return note(pid, `${BET.slips} bets a race is the limit.`, 'bad');
    if (w.coins < coins) return note(pid, `You need ${coins - w.coins} more coins.`, 'bad');
    w.coins -= coins; D.bets.push({ id: reqId++, from: pid, kind, target: o.id, name: o.name, coins, x: o.x }); save(); sfx.play('cash');
    note(pid, `${o.name} ${kind === 'win' ? 'to win' : 'to come last'}. Pays ${pays(coins, o.x)} coins.`, 'good');
  }
  function refundBets(which) { if (!D.bets.length) return; D.bets = D.bets.filter((b) => { if (!which(b)) return true; wallet(b.from).coins += b.coins; return false; }); save(); }
  // you've just picked the marble you had money on: have it back
  function dropOwnBets(pid, id) { const mine = (b) => b.from === pid && b.kind === 'win' && b.target === id; if (D.bets.some(mine)) { refundBets(mine); note(pid, 'That’s your marble now, so your bet on it is back in your pocket.'); } }
  // the race is over: pay out, and say who won what
  function settleBets(winner, loser) {
    if (!loser) refundBets((b) => b.kind === 'last'); const out = [];
    for (const b of D.bets) {
      const w = wallet(b.from); if (b.target !== (b.kind === 'win' ? winner : loser)) { note(b.from, `No luck: ${b.name} didn’t ${b.kind === 'win' ? 'win' : 'come last'}.`); continue; }
      const n = pays(b.coins, b.x); w.coins += n; w.earned += n - b.coins; w.betWon = (w.betWon || 0) + n - b.coins; out.push({ who: nameOf(b.from), n, text: `${b.name} ${b.kind === 'win' ? 'to win' : 'to come last'}` });
      note(b.from, `🔮 ${b.name} ${b.kind === 'win' ? 'won' : 'came last'}! Your bet pays ${n} coins.`, 'good');
    }
    D.bets = []; save(); return out.sort((a, b) => b.n - a.n);
  }
  function board(pid) {
    const open = betsOpen(), M = open ? markets() : { win: [], last: [] }, lead = state.sim && state.phase === 'race' ? progress(state.sim.standings()[0]) / (state.sim.track.finishS * 0.5) : 0;
    const row = (m) => ({ id: m.id, name: m.name, skin: m.skin, by: m.owner ? nameOf(m.owner) : null, place: m.place, x: m.x, you: m.owner === pid });
    return { t: 'board', open, shut: Math.max(0, Math.min(1, lead)), win: M.win.map(row), last: M.last.map(row), draft: state.phase === 'draft', mine: D.bets.filter((b) => b.from === pid).map((b) => ({ id: b.id, kind: b.kind, name: b.name, coins: b.coins, pays: pays(b.coins, b.x) })) };
  }

  // ---------------- drinks for coins ----------------
  const waitFor = (w, kind) => Math.max(0, Math.ceil(DRINKS[kind].wait - (Date.now() - (w[kind + 'At'] || 0)) / 1000));
  function askDrink(pid, kind, p, w) {
    if (!DRINKS[kind]) return;
    if ([...drinks.values()].some((d) => d.pid === pid)) { note(pid, 'Your last one still needs a witness.', 'bad'); return; }
    if (waitFor(w, kind) > 0) { note(pid, 'Too soon. Pace yourself!', 'bad'); return; }
    if (connected().filter((o) => o.pid !== pid).length === 0) { note(pid, 'Somebody else has to be playing to approve it.', 'bad'); return; }
    const id = reqId++; drinks.set(id, { id, pid, kind, at: Date.now() });
    feedLine(`${DRINKS[kind].icon} ${p.name} says they ${kind === 'skull' ? 'skulled one' : 'took a sip'}. Who saw it?`);
  }
  function vouch(by, id, ok) {
    const d = drinks.get(id); if (!d || d.pid === by) return;
    drinks.delete(id);
    const K = DRINKS[d.kind], who = nameOf(d.pid);
    if (!ok) { note(d.pid, `${nameOf(by)} says that didn't happen.`, 'bad'); feedLine(`🙅 ${nameOf(by)} didn't see ${who} drink`); return; }
    wallet(d.pid)[d.kind + 'At'] = Date.now();
    const n = give(d.pid, K.coins); save();
    const t = ensureTally(d.pid); if (d.kind === 'skull') t.drinks++; else t.sips++; saveTally();
    note(d.pid, `${nameOf(by)} approved it. +${n} coins`, 'good');
    feedLine(`${K.icon} ${who} ${d.kind === 'skull' ? 'skulled a drink' : 'took a sip'}, ${nameOf(by)} approved: +${n} 🪙`);
    sfx.play(d.kind === 'skull' ? 'cheer' : 'coin');
  }

  // ---------------- what phones see ----------------
  function multOf(pid) {
    const w = wallet(pid);
    if (['race', 'finishing', 'countdown'].includes(state.phase)) return bonusOn(pid, marbleOf(pid)?.id);
    const mine = pickOf(pid);
    if (state.phase === 'draft') return bonusOn(pid, mine);
    return bonusOn(pid, w.last);
  }
  const marbleCard = (m) => { const f = D.form[m.id]; return { id: m.id, name: m.name, skin: usable(m).skin, hat: m.hat, by: m.by ? nameOf(m.by) : null, form: f?.last || [], wins: f?.wins || 0 }; };

  function view(pid, v) {
    v.mode = state.settings.mode;
    const m = marbleOf(pid);
    v.dip = !m && dipOpen();
    if (!betting()) return;
    const w = wallet(pid), now = Date.now();
    for (const [id, d] of drinks) if (now - d.at > 240000) drinks.delete(id);
    v.bet = {
      trails: w.trails || [], trail: w.trail || null, sale: twist('sale') && state.phase !== 'results', double: twist('double'), slips: D.bets.filter((b) => b.from === pid).length,
      coins: w.coins, mult: multOf(pid), bonus: Object.fromEntries(bonuses(pid).map((b) => [b.id, b.mult])), last: w.last, item: w.item, tilt: state.settings.steer === 'tilt',
      design: D.designs[pid] ? { name: D.designs[pid].name } : null,
      marble: m ? { name: m.name, skin: m.skin } : null,
      waits: { sip: waitFor(w, 'sip'), skull: waitFor(w, 'skull') },
      asking: [...drinks.values()].find((d) => d.pid === pid)?.kind || null,
      bribe: {
        open: slotOpen('winner') || slotOpen('second'), winner: slotOpen('winner'), second: slotOpen('second'),
        names: state.phase === 'results' ? { winner: pickFor('winner') && nameOf(pickFor('winner').by), second: pickFor('second') && nameOf(pickFor('second').by) } : null,
        racers: racers().filter((id) => id !== pid).map((id) => ({ pid: id, name: nameOf(id), skin: state.sim?.marbles.find((x) => x.owner === id)?.skin || 'ruby' })),
        mine: D.bribes.filter((b) => b.from === pid).map((b) => ({ id: b.id, to: b.to, name: nameOf(b.target), coins: b.coins })),
      },
      vouch: [...drinks.values()].filter((d) => d.pid !== pid).slice(0, 2).map((d) => ({ id: d.id, name: nameOf(d.pid), kind: d.kind })),
    };
    if (state.phase === 'draft') v.draft = { t: Math.max(0, Math.ceil(state.draftT)), mine: pickOf(pid), locked: locked.has(pid), field: field.map((f) => ({ ...marbleCard(f), owner: picks.has(f.id) ? nameOf(picks.get(f.id)) : null, lock: locked.has(picks.get(f.id)) })) };
  }

  function stats(pid) {
    const w = wallet(pid);
    const rows = Object.entries(D.wallets).filter(([id]) => state.players.has(id) || state.tally[id]).map(([id, x]) => { const t = state.tally[id] || {}; return { pid: state.players.has(id) && id !== pid ? id : null, name: nameOf(id), skin: state.players.get(id)?.skin || t.skin || 'ruby', coins: x.coins, earned: x.earned, pts: t.pts || 0, wins: t.wins || 0, drinks: t.drinks || 0, sips: t.sips || 0, you: id === pid }; }).sort((a, b) => b.pts - a.pts || b.earned - a.earned);
    const form = Object.entries(D.form).map(([id, f]) => { const m = byId(id); return m && { ...marbleCard(m), races: f.races }; }).filter(Boolean).sort((a, b) => b.wins - a.wins || avg(a.form) - avg(b.form)).slice(0, 24);
    return { t: 'stats', rows, form, me: { games: w.games, earned: w.earned, mult: bonuses(pid)[0]?.mult || 1, bonus: bonuses(pid).map((b) => ({ name: byId(b.id).name, mult: b.mult })), races: state.tally[pid]?.races || 0 } };
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 99);

  // ---------------- end of a race ----------------
  // form for every marble, prize coins for the backers; returns pid -> coins
  function settle(standings) {
    const paid = {}, k = twist('double') ? 2 : 1; grew = null;
    standings.forEach((m, i) => {
      const f = (D.form[m.id] ||= { races: 0, wins: 0, last: [] });
      f.races++; if (i === 0) f.wins++; f.last = [i + 1, ...f.last].slice(0, 5);
      if (m.owner) paid[m.owner] = give(m.owner, prize(i + 1), bonusOn(m.owner, m.id) * k);
    });
    // the winner earns faster on this marble from the next race on
    const w = standings[0]; if (w?.owner) { const was = bonusOn(w.owner, w.id), won = (wallet(w.owner).won ||= {}); won[w.id] = (won[w.id] || 0) + 1; const now = bonusOn(w.owner, w.id); if (now > was) { grew = { who: nameOf(w.owner), name: w.name, mult: now }; note(w.owner, `🔥 ${w.name} won! You now earn ×${now} coins whenever you back it.`, 'good'); } }
    save(); return paid;
  }
  // the golden marble: one of the backed ones, drawn now so late joiners have the same chance
  function golden(standings) {
    const own = standings.filter((m) => m.owner); if (!own.length) return null; const m = own[Math.floor(Math.random() * own.length)];
    give(m.owner, GOLDEN); save(); note(m.owner, `🌟 Your marble was made of gold! +${GOLDEN} coins`, 'good'); return { name: m.name, who: nameOf(m.owner), n: GOLDEN };
  }
  function hit(pid) { const w = wallet(pid); w.hits = (w.hits || 0) + 1; }

  // coins picked up, won or lost out on the track
  function trackCoins(pid, n) { const w = wallet(pid); if (n > 0) return give(pid, n, twist('double') ? 2 : 1); const lost = Math.min(w.coins, -n); w.coins -= lost; return -lost; }

  return {
    offers: (kind, picker) => offers(slotOf(kind), picker), payBribes, bestOffer, refund, raceOver, trackCoins, settleBets, golden, hit, betsOpen,
    onPhone, view, draw, restyle, entrants, settle, wallet, pickOf, marbleCard, save,
    bonusOn, get grew() { return grew; },
    get field() { return field; }, get picks() { return picks; },
everyoneLocked: () => { const c = connected(); return c.length > 0 && c.every((p) => locked.has(p.pid)); }, isLocked: (pid) => locked.has(pid),
    rich: () => Object.entries(D.wallets).filter(([id]) => state.players.has(id)).map(([id, w]) => ({ pid: id, name: nameOf(id), coins: w.coins, mult: multOf(id) })).sort((a, b) => b.coins - a.coins),
    peek: (pid) => D.wallets[pid] || {},
    forget(pid) { refundBets((b) => b.from === pid || (b.kind === 'last' && b.target === pid)); D.bribes = D.bribes.filter((b) => { if (b.target !== pid) return true; wallet(b.from).coins += b.coins; return false; }); locked.delete(pid); const id = pickOf(pid); if (id) picks.delete(id); for (const [k, d] of drinks) if (d.pid === pid) drinks.delete(k); },
    reset() { D.wallets = {}; D.form = {}; D.bets = []; D.bribes = []; save(); },
  };
}
