// Betting mode, on the race screen. Sixteen marbles race; each player backs one
// (one backer per marble), plays mini-games on their phone for coins, and spends
// the coins on power-ups for the marble they backed, or on bribes. This file owns
// the draw, the wallets, the shop, drink approvals and bribes. main.js runs the race.
import { SKINS, SKIN_BY_ID, isCustomSkin, hasCustomSkin, customSkinId, skinColor } from '../skins.js';
import { HAT_IDS } from '../hats.js';
import { POWERS, PRICES, GAME_PAY, LOYALTY, DRINKS } from '../powers.js';
export const COIN_WORTH = 2, LUCKY = 25, UNLUCKY = 10;

export const FIELD = 16;
const PRIZES = [150, 110, 85, 65, 65, 50, 50, 50];
export const prize = (place) => PRIZES[place - 1] ?? 30;
const DESIGN_CHANCE = 0.8; // how likely a designed marble nobody is loyal to makes the draw
const HOUSE = ['Ruby Roller', 'Big Blue', 'Limey', 'Sunny Jim', 'Cosmo', 'Cheeky Cat', 'Greenie', 'Eight Ball Paul', 'The Niner', 'Checkers', 'Buzz', 'Zeb', 'Scorcher', 'Frosty', 'Smiler', 'Grumps', 'Roy G', 'Digger', 'Splitz', 'Dotty', 'Choc Top', 'Midas', 'Tin Man', 'Toxic Ted'];
const pickName = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function createParty({ state, store, net, sendTo, pushViews, pushView, feedLine, sfx, connected, nameOf, ensureTally, saveTally, marbleOf, onClaim }) {
  const D = { wallets: {}, designs: {}, form: {}, ...store.load('party', {}) };
  const save = () => store.save('party', D);
  const drinks = new Map(); // requests waiting for a witness
  let reqId = 1;
  let field = [], picks = new Map(); // marble id -> pid
  const betting = () => state.settings.mode === 'betting';
  const note = (pid, text, kind = '') => sendTo(pid, { t: 'note', text, kind });

  function wallet(pid) { return (D.wallets[pid] ||= { coins: 50, earned: 0, streak: 0, last: null, item: null, games: 0, sipAt: 0, skullAt: 0 }); }
  function give(pid, n, times = 1) { const w = wallet(pid), c = Math.round(n * times); w.coins += c; w.earned += c; return c; }
  // the TV was closed with offers on the table: everyone gets their coins back
  for (const b of D.bribes || []) if (D.wallets[b.from]) D.wallets[b.from].coins += b.coins;
  D.bribes = [];
  // somebody was holding a power-up that has since been retired: refund it
  for (const w of Object.values(D.wallets)) if (w.item && !PRICES[w.item]) { w.coins += { earthquake: 150, pickpocket: 50 }[w.item] || 100; w.item = null; }
  const boostFor = (streak) => LOYALTY[Math.max(0, Math.min(LOYALTY.length, streak) - 1)];

  // ---------------- marbles ----------------
  const houseMarble = (i) => ({ id: 'h' + i, name: HOUSE[i], skin: SKINS[i].id, hat: i % 3 === 1 ? HAT_IDS[1 + (i * 5) % (HAT_IDS.length - 1)] : 'none', by: null });
  const byId = (id) => (id?.startsWith('d_') ? D.designs[id.slice(2)] : id?.startsWith('h') ? houseMarble(Number(id.slice(1))) : null);
  const usable = (m) => (isCustomSkin(m.skin) && !hasCustomSkin(m.skin) ? { ...m, skin: SKINS[0].id } : m);
  const shuffled = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // the draw: marbles people are loyal to always come back, designed marbles
  // probably make it, house marbles fill the rest
  function draw() {
    const people = connected(), size = Math.max(FIELD, Math.min(24, people.length));
    const out = new Map();
    const add = (m) => { if (m && out.size < size && !out.has(m.id)) out.set(m.id, m); };
    for (const p of people) add(byId(wallet(p.pid).last));
    for (const d of shuffled(Object.values(D.designs))) if (Math.random() < DESIGN_CHANCE) add(d);
    const skins = new Set([...out.values()].map((m) => m.skin));
    const house = shuffled(SKINS.map((_, i) => houseMarble(i)));
    for (const m of house) if (!skins.has(m.skin)) add(m);
    for (const m of house) add(m);
    refund();
    field = shuffled([...out.values()]); picks = new Map();
  }
  const pickOf = (pid) => { for (const [id, p] of picks) if (p === pid) return id; return null; };

  function claim(pid, id) {
    if (state.phase !== 'draft' || !field.some((m) => m.id === id)) return;
    const holder = picks.get(id);
    if (holder && holder !== pid) { note(pid, `${nameOf(holder)} got there first. Pick another one.`, 'bad'); return; }
    const mine = pickOf(pid); if (mine) picks.delete(mine);
    if (mine !== id) { picks.set(id, pid); sfx.play('pop'); }
  }
  // the skin, hat or photo changed on the phone: the designed marble follows
  function restyle(pid) { const d = D.designs[pid], p = state.players.get(pid); if (!d || !p) return; d.skin = p.skin; d.hat = p.hat || 'none'; const i = field.findIndex((m) => m.id === d.id); if (i >= 0) field[i] = d; save(); }
  // sticking with a marble builds the multiplier; switching starts again
  function lockIn(pid, id) { const w = wallet(pid); w.streak = w.last === id ? w.streak + 1 : 1; w.last = id; }

  function entrants() {
    return field.map((f) => {
      const m = usable(f), pid = picks.get(m.id) || null, who = pid ? nameOf(pid) : null;
      if (pid) lockIn(pid, m.id);
      return { id: m.id, name: m.name, skin: m.skin, hat: m.hat || 'none', color: skinColor(m.skin), bot: !pid, owner: pid, backer: who, label: pid ? `${m.name} · ${who}` : m.name };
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
    if (betting()) lockIn(pid, m.id);
    save(); onClaim(m, nameOf(pid));
  }

  // ---------------- messages from phones ----------------
  function onPhone(pid, msg, p) {
    if (msg.t === 'stats') { sendTo(pid, stats(pid)); return true; }
    if (!p) return false;
    const w = wallet(pid);
    switch (msg.t) {
      case 'claim': claim(pid, String(msg.id)); pushViews(); return true;
      case 'dip': dip(pid); pushViews(); return true;
      case 'design': {
        const name = pickName(msg.name, 14) || `${p.name}'s marble`.slice(0, 14);
        const old = D.designs[pid];
        D.designs[pid] = { id: 'd_' + pid, name, skin: p.skin, hat: p.hat || 'none', by: pid };
        const i = field.findIndex((m) => m.id === 'd_' + pid);
        if (i >= 0) field[i] = D.designs[pid]; // already in this draw: update it
        if (!old) { feedLine(`🎨 ${p.name} designed ${name}`); note(pid, `${name} is in the hat for the next draw.`, 'good'); }
        save(); pushViews(); return true;
      }
      case 'game': { // one mini-game passed
        const now = Date.now(); if (now - (p.gameAt || 0) < 1500) return true;
        p.gameAt = now; w.games++;
        const n = give(pid, GAME_PAY, multOf(pid)); save();
        sendTo(pid, { t: 'gain', n, coins: w.coins }); pushView(pid); return true;
      }
      case 'buy': {
        const price = PRICES[msg.key]; if (!price || (msg.key === 'scramble' && state.settings.steer !== 'tilt')) return true;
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
    const slot = slotOf(kind), won = { coins: 0, from: [] };
    D.bribes = D.bribes.filter((b) => {
      if (b.to !== slot) return true;
      if (b.target === target && b.from !== picker) { won.coins += b.coins; won.from.push(nameOf(b.from)); } else { wallet(b.from).coins += b.coins; }
      return false;
    });
    if (won.coins) { give(picker, won.coins); note(picker, `You pocketed a ${won.coins} coin bribe.`, 'good'); feedLine(`💰 ${nameOf(picker)} took ${won.coins} 🪙 from ${won.from.join(' and ')}`); sfx.play('cash'); }
    save(); return won.coins ? won : null;
  }
  // nobody chose in time: the biggest bribe wins, otherwise null
  function bestOffer(kind, picker, ids) { const o = offers(slotOf(kind), picker); return ids.filter((id) => o[id]).sort((a, b) => o[b].coins - o[a].coins)[0] || null; }
  // offers that can't pay out go straight back (all of them when no race is on)
  function refund(keep = () => false) { D.bribes = D.bribes.filter((b) => { if (keep(b)) return true; wallet(b.from).coins += b.coins; return false; }); save(); }
  function raceOver() { refund((b) => { const k = pickFor(b.to); return k && k.by !== b.target && k.by !== b.from && racers().includes(b.target); }); }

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
    if (['race', 'finishing', 'countdown'].includes(state.phase)) return marbleOf(pid) ? boostFor(w.streak) : 1;
    const mine = pickOf(pid);
    if (state.phase === 'draft') return mine ? boostFor(mine === w.last ? w.streak + 1 : 1) : 1;
    return w.last ? boostFor(w.streak) : 1;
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
      coins: w.coins, mult: multOf(pid), streak: w.streak, last: w.last, item: w.item, tilt: state.settings.steer === 'tilt',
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
    if (state.phase === 'draft') v.draft = { t: Math.max(0, Math.ceil(state.draftT)), mine: pickOf(pid), field: field.map((f) => ({ ...marbleCard(f), owner: picks.has(f.id) ? nameOf(picks.get(f.id)) : null })) };
  }

  function stats(pid) {
    const w = wallet(pid);
    const rows = Object.entries(D.wallets).filter(([id]) => state.players.has(id) || state.tally[id]).map(([id, x]) => { const t = state.tally[id] || {}; return { name: nameOf(id), skin: state.players.get(id)?.skin || t.skin || 'ruby', coins: x.coins, earned: x.earned, pts: t.pts || 0, wins: t.wins || 0, drinks: t.drinks || 0, sips: t.sips || 0, you: id === pid }; }).sort((a, b) => b.pts - a.pts || b.earned - a.earned);
    const form = Object.entries(D.form).map(([id, f]) => { const m = byId(id); return m && { ...marbleCard(m), races: f.races }; }).filter(Boolean).sort((a, b) => b.wins - a.wins || avg(a.form) - avg(b.form)).slice(0, 24);
    return { t: 'stats', rows, form, me: { games: w.games, earned: w.earned, streak: w.streak, mult: boostFor(w.streak), marble: byId(w.last)?.name || null, races: state.tally[pid]?.races || 0 } };
  }
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 99);

  // ---------------- end of a race ----------------
  // form for every marble, prize coins for the backers; returns pid -> coins
  function settle(standings) {
    const paid = {};
    standings.forEach((m, i) => {
      const f = (D.form[m.id] ||= { races: 0, wins: 0, last: [] });
      f.races++; if (i === 0) f.wins++; f.last = [i + 1, ...f.last].slice(0, 5);
      if (m.owner) paid[m.owner] = give(m.owner, prize(i + 1), boostFor(wallet(m.owner).streak));
    });
    save(); return paid;
  }

  // coins picked up, won or lost out on the track
  function trackCoins(pid, n) { const w = wallet(pid); if (n > 0) return give(pid, n); const lost = Math.min(w.coins, -n); w.coins -= lost; return -lost; }

  return {
    offers: (kind, picker) => offers(slotOf(kind), picker), payBribes, bestOffer, refund, raceOver, trackCoins,
    onPhone, view, draw, restyle, entrants, settle, wallet, pickOf, marbleCard, save,
    get field() { return field; }, get picks() { return picks; },
    everyonePicked: () => { const c = connected(); return c.length > 0 && c.every((p) => pickOf(p.pid)); },
    rich: () => Object.entries(D.wallets).filter(([id]) => state.players.has(id)).map(([id, w]) => ({ pid: id, name: nameOf(id), coins: w.coins, mult: boostFor(w.streak), streak: w.streak })).sort((a, b) => b.coins - a.coins),
    forget(pid) { D.bribes = D.bribes.filter((b) => { if (b.target !== pid) return true; wallet(b.from).coins += b.coins; return false; }); const id = pickOf(pid); if (id) picks.delete(id); for (const [k, d] of drinks) if (d.pid === pid) drinks.delete(k); },
    reset() { D.wallets = {}; D.form = {}; save(); },
  };
}
