// Marble race physics, in track coordinates:
//   s = distance along the track, u = sideways offset (+ is left), h = height above the floor.
// Working in track space keeps marbles on the course (no flying off into the void)
// while still giving bumps, bounces, pile-ups, jumps and overtakes.

import { DS, MARBLE_R as R, sectionAt, surfSlope, START_S, GRID_COLS, stomperLift, stomperSlamming, drawbridgeLift, wreckerAngle, geyserJet, fanGust, slingPull, slingFires, doorOpen, stormBolts, discoTile, magnetPull, TRI_AT, swayRoll, logSpin } from './track.js';
import { rollPower } from '../powers.js';

const G = 9.81;
const GE = 7.0;          // effective gravity for a rolling sphere (5/7 g)
const ROLL_MU = 0.012;   // rolling resistance
const DRAG = 0.0054;     // air drag (sets top speed)
const MAX_V = 22;
const STEP = 1 / 120;

export const BOOSTS_PER_RACE = 3;
export const BOOST_COOLDOWN = 3;
export const STEER_ACC = 9;    // sideways push at full tilt (tilt-steer mode)
// how far round the course a marble is; steady while it whirls round a bowl or a record
export const progress = (m) => m.camS ?? m.s;
export const gateAmp = (hw, w) => Math.max(0.3, hw * 0.62 - w / 2);

export class RaceSim {
  constructor(track, entrants, rand = Math.random, opts = {}) {
    this.track = track;
    this.opts = { pickups: true, tilt: false, ...opts };
    this.pickups = (this.opts.pickups ? track.pickups || [] : []).map((p) => ({ ...p, back: 0 }));
    this.tempZones = [];
    this.zoneId = 0;
    this.rank = new Map();
    this.rand = rand;
    this.t = 0;
    this.acc = 0;
    this.started = false;
    this.events = [];
    this.finishOrder = [];
    this.pegs = [...track.pegs].sort((a, b) => a.s - b.s);
    this.zones = track.zones.map((z) => ({ ...z, mu: z.type === 'slow' ? track.themeData.slow.mu : z.type === 'runout' ? 0.9 : 0 }));
    this.muScale = track.themeData.muScale;
    this.gravity = track.themeData.gravity || 1; // the moon is floaty
    this.windmills = track.windmills || [];
    this.portals = track.portals || [];
    this.tramps = track.tramps || [];
    this.waiting = new Map(); // cannon queues and busy cups, per track feature
    // parts that remember things start every race fresh
    for (const d of track.seesaws) { d.tilt = 0; d.v = 0; }
    for (const d of track.dominoes) for (const x of d.list) x.at = null;
    for (const d of track.coins) for (const c of d.list) c.back = 0;
    this.slicks = []; this.missiles = [];
    this.peels = track.peels.map((p, i) => ({ id: 't' + i, s: p.s, u: p.u, back: 0 }));

    // starting grid behind the gate: rows of 4
    const n = entrants.length;
    const order = [...entrants].sort(() => rand() - 0.5);
    this.marbles = order.map((e, i) => {
      const row = Math.floor(i / GRID_COLS), col = i % GRID_COLS;
      const inRow = Math.min(GRID_COLS, n - row * GRID_COLS);
      const spread = 1.2;
      return {
        id: e.id, name: e.name, skin: e.skin, bot: !!e.bot, color: e.color, owner: e.owner || null, backer: e.backer || null,
        hold: null, camS: null, hidden: false, squashT: 0, waitT: 0, hitCd: 0, size: 1, bigT: 0, tinyT: 0, starT: 0, zapT: 0, spinT: 0, rocketT: 0, yo: 0,
        anchorT: 0, mirrorT: 0, bubbleT: 0, slipT: 0, gripT: 0, shrinkT: 0, glueT: 0, slideT: 0,
        s: START_S - 0.8 - row * 1.0, u: (col - (inRow - 1) / 2) * spread + (rand() - 0.5) * 0.1, h: 0,
        vs: 0, vu: 0, vh: 0,
        // tiny per-marble differences, like real marbles of slightly different weight
        drag: 0.97 + rand() * 0.06, roll: 0.9 + rand() * 0.2,
        ph1: rand() * 100, ph2: rand() * 100, wob: 0.7 + rand() * 0.6,
        finished: false, finishTime: null, place: null,
        boosts: this.opts.boostCount || BOOSTS_PER_RACE, boostT: 0, boostCd: 0, stuckT: 0,
        lastSection: null, airT: 0, steer: 0,
        power: null, botUseAt: 0, ghostT: 0, magnetT: 0, shieldT: 0, frozenT: 0, scrambleT: 0,
        botBoostAt: [8 + rand() * 20, 25 + rand() * 25, 45 + rand() * 30],
      };
    });
    this.leaderId = null;
    this.lastId = null;
  }

  start() { this.started = true; this.t = 0; }

  boost(id) {
    const m = this.marbles.find((x) => x.id === id);
    if (!m || !this.started || m.finished || m.boosts <= 0 || m.boostCd > 0) return false;
    m.boosts--; m.boostT = 0.9; m.boostCd = BOOST_COOLDOWN;
    this.events.push({ type: 'boost', id: m.id });
    return true;
  }

  // hop over trouble: only from the ground, with a short breather in between
  jump(id) {
    const m = this.marbles.find((x) => x.id === id);
    if (!m || !this.started || m.finished || m.hold || m.squashT > 0 || m.frozenT > 0 || m.h > 0.05 || (m.jumpCd || 0) > this.t) return false;
    m.jumpCd = this.t + 0.9;
    m.vh = 5.4 * Math.sqrt(this.gravity); m.h = 0.002; m.vs += 0.6;
    this.events.push({ type: 'hop', id: m.id });
    return true;
  }

  setSteer(id, v) {
    const m = this.marbles.find((x) => x.id === id);
    if (m) m.steer = Math.max(-1, Math.min(1, Number(v) || 0));
  }

  // ---------------- power-ups ----------------
  // the vape a marble is holding
  usePower(id) {
    const m = this.marbles.find((x) => x.id === id);
    if (!m || !m.power || !this.fire(id, m.power)) return false;
    m.power = null;
    return true;
  }

  // a phone player takes over a marble nobody is backing, mid-race
  claim(id, owner, backer) {
    const m = this.marbles.find((x) => x.id === id);
    if (!m || m.owner || m.finished) return false;
    m.owner = owner; m.backer = backer; m.bot = false; m.steer = 0;
    return true;
  }

  // set off a power-up from any source (vape or shop)
  fire(id, key) {
    const m = this.marbles.find((x) => x.id === id);
    if (!m || m.finished || !this.started) return false;
    // these move you, so not from inside a pipe or a cup
    if (['swap', 'crown', 'rocket', 'spring'].includes(key) && m.hold) return false;
    if (key === 'spring' && m.h > 0.05) return false;
    if (key === 'rocket' && m.s > this.track.finishS - 25) return false;
    const front = this.standings()[0];
    // no stealing the crown on the home straight
    if (key === 'missile' && (front === m || front.finished)) return false; // you're the one it would hunt
    if (key === 'crown' && (front === m || front.finished || front.hold || front.s > this.track.finishS - 40)) return false;
    const ev = { type: 'power', id: m.id, power: key, targets: [] };
    const racing = this.marbles.filter((x) => !x.finished && x !== m);
    const ahead = racing.filter((x) => progress(x) > progress(m)).sort((a, b) => progress(a) - progress(b));
    const hit = (x) => {
      if (x.mirrorT > 0 && x.starT <= 0) { // straight back where it came from
        x.mirrorT = 0; this.events.push({ type: 'mirror', id: x.id, by: m.id, power: key });
        if (m.starT <= 0) this.afflict(key, m, x);
        return false;
      }
      if (x.starT > 0) { this.events.push({ type: 'blocked', id: x.id, by: m.id }); return false; }
      if (x.shieldT > 0) { x.shieldT = 0; this.events.push({ type: 'blocked', id: x.id, by: m.id }); return false; }
      ev.targets.push(x.id); return true;
    };
    switch (key) {
      case 'turbo': m.boostT = 1.7; break;
      case 'ghost': m.ghostT = 3; break;
      case 'magnet': m.magnetT = 4; break;
      case 'shield': m.shieldT = 12; break;
      case 'sandbomb':
        this.tempZones.push({ id: ++this.zoneId, s0: m.s - 15, s1: m.s - 3, u0: -99, u1: 99, type: 'slow', mu: this.track.themeData.slow.mu * 2.3, until: this.t + 12 });
        break;
      case 'bonk': {
        const x = ahead[0];
        if (x && x.s - m.s < 30) { if (hit(x)) this.afflict(key, x, m); }
        else ev.miss = true;
        break;
      }
      case 'freeze': {
        const x = racing.reduce((best, y) => (!best || y.s > best.s ? y : best), null);
        if (x) { if (hit(x)) this.afflict(key, x, m); } else ev.miss = true;
        break;
      }
      case 'swap': {
        const free = ahead.filter((y) => !y.hold);
        const x = free[Math.floor(this.rand() * free.length)];
        if (x) {
          if (hit(x)) for (const k of ['s', 'u', 'vs', 'vu', 'h', 'vh']) [m[k], x[k]] = [x[k], m[k]];
        } else ev.miss = true;
        break;
      }
      // ---- shop only ----
      case 'giant': m.bigT = 8; m.tinyT = 0; break;
      case 'star': m.starT = 7; m.zapT = m.frozenT = m.scrambleT = 0; break;
      case 'rocket': m.rocketT = 2.4; this.fly(m, { s1: Math.min(this.track.finishS - 6, m.s + 50), u1: 0, peak: 5.5, T: 2.4, next: () => this.release(m, 15) }); break;
      case 'lightning': for (const x of ahead) if (hit(x)) this.afflict(key, x, m); if (!ahead.length) ev.miss = true; break;
      case 'timestop': for (const x of racing) if (hit(x)) this.afflict(key, x, m); break;
      case 'reel': // drag everyone just ahead back to you
        for (const x of ahead) if (!x.hold && x.s - m.s < 45 && hit(x)) this.fly(x, { s1: Math.max(START_S, m.s + this.rand() * 3 - 1), u1: (this.rand() - 0.5) * 3, peak: 2.2, T: 0.95, next: () => this.release(x, Math.max(3, m.vs * 0.7)) });
        if (!ev.targets.length) ev.miss = true;
        break;
      case 'crown': if (hit(front)) for (const k of ['s', 'u', 'vs', 'vu', 'h', 'vh']) [m[k], front[k]] = [front[k], m[k]]; break;
      case 'anchor': case 'glue': {
        const x = ahead[0];
        if (x && x.s - m.s < 40) { if (hit(x)) this.afflict(key, x, m); } else ev.miss = true;
        break;
      }
      case 'mirror': m.mirrorT = 15; break;
      case 'missile': this.missiles.push({ id: ++this.zoneId, from: m.id, target: front.id, s: m.s + 1, u: m.u, h: 0.8, t: 0 }); ev.targets.push(front.id); break;
      // ---- also from vapes ----
      case 'oil': this.slicks.push({ id: ++this.zoneId, s: m.s - 3, u: m.u * 0.6, r: 1.75, until: this.t + 12, by: m.id }); break;
      case 'bubble': m.bubbleT = 4; break;
      case 'slip': if (ahead.length) m.slipT = 5; else m.boostT = 1.1; break;
      case 'wind': if (this.opts.boosts === false) m.boostT = 0.9; else { m.boosts++; m.boostCd = Math.min(m.boostCd, 0.2); } break;
      case 'grip': m.gripT = 6; m.slideT = m.glueT = 0; break;
      case 'shrink': m.shrinkT = 6; m.bigT = 0; break;
      case 'shock':
        for (const x of racing) if (!x.hold && Math.abs(x.s - m.s) < 7.5 && hit(x)) this.afflict(key, x, m);
        if (!ev.targets.length) ev.miss = true;
        break;
      case 'spring': m.vh = 8.6 * Math.sqrt(this.gravity); m.h = 0.002; m.vs += 2.5; break;
      case 'banana': for (const ds of [2, 3.6, 5.2]) this.peels.push({ id: 'd' + ++this.zoneId, s: m.s - ds, u: Math.max(-2, Math.min(2, m.u + (this.rand() - 0.5) * 2.4)), back: 0, once: true, until: this.t + 25 }); break;
      case 'scramble': for (const x of racing) if (!x.bot && hit(x)) x.scrambleT = 5; break;
    }
    this.events.push(ev);
    return true;
  }

  // what an attack does to the marble it lands on (or, off a mirror, to whoever sent it)
  afflict(key, x, by) {
    switch (key) {
      case 'bonk': x.vs *= 0.45; x.vu += (x.u >= 0 ? 1 : -1) * 7; break;
      case 'freeze': x.frozenT = 2; break;
      case 'lightning': x.zapT = 1.7; x.tinyT = 6; break;
      case 'timestop': x.frozenT = 2.8; break;
      case 'anchor': x.anchorT = 5; break;
      case 'glue': x.glueT = 1.5; break;
      case 'shock': if (!x.hold) { x.vu += (Math.sign(x.u - by.u) || 1) * 10; x.vs *= 0.5; x.vh = 2.4; x.h = Math.max(x.h, 0.002); } break;
      case 'missile': if (!x.hold) { this.fly(x, { s1: Math.max(START_S, x.s - 15), u1: (this.rand() - 0.5) * 3, peak: 3.4, T: 1, next: () => this.release(x, 2) }); x.zapT = 1.3; } break;
    }
  }

  // homing missiles skim along the track after the marble that was leading
  flyMissiles(dt) {
    for (const q of this.missiles) {
      q.t += dt; const x = this.marbles.find((m) => m.id === q.target);
      if (!x || x.finished || q.t > 9) { q.gone = true; this.events.push({ type: 'boom', s: q.s, u: q.u, miss: true }); continue; }
      const gap = progress(x) - q.s;
      q.s += Math.min(Math.max(gap, 0), 34 * dt) + (gap < 0 ? gap * Math.min(1, dt * 6) : 0); q.u += (x.u - q.u) * Math.min(1, dt * 5);
      if (gap > 1.1 || (x.hold && x.hold.type !== 'spin')) continue; // wait outside a pipe or a cup
      q.gone = true;
      const from = this.marbles.find((m) => m.id === q.from);
      // up in the air or in a bubble when it arrives: it goes straight underneath
      if (x.h > 0.75 || x.ghostT > 0) { this.events.push({ type: 'boom', s: q.s + 2, u: q.u, miss: true, dodged: x.id }); continue; }
      this.events.push({ type: 'boom', s: q.s, u: q.u, id: x.id, by: q.from });
      if (x.starT > 0) this.events.push({ type: 'blocked', id: x.id, by: q.from });
      else if (x.shieldT > 0) { x.shieldT = 0; this.events.push({ type: 'blocked', id: x.id, by: q.from }); }
      else if (x.mirrorT > 0) { x.mirrorT = 0; this.events.push({ type: 'mirror', id: x.id, by: q.from, power: 'missile' }); if (from && !from.finished && from.starT <= 0) this.afflict('missile', from, x); }
      else this.afflict('missile', x, from);
    }
    if (this.missiles.length) this.missiles = this.missiles.filter((q) => !q.gone);
    if (this.slicks.length) this.slicks = this.slicks.filter((q) => q.until > this.t);
  }

  collectPickups(m) {
    if (m.finished || m.h > 0.9) return;
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (this.t < p.back || Math.abs(p.s - m.s) > 0.8 || Math.abs(p.u - m.u) > 0.75) continue;
      p.back = this.t + 2.5; // the vape reappears shortly after
      const n = this.marbles.length;
      const pos = n > 1 ? (this.rank.get(m.id) ?? 0) / (n - 1) : 0;
      const replaced = m.power;
      m.power = rollPower(pos, this.opts.tilt, this.rand, this.opts.shop);
      m.pickCount = (m.pickCount || 0) + 1; m.lastReplaced = replaced;
      if (m.bot) m.botUseAt = this.t + 1 + this.rand() * 3;
      this.events.push({ type: 'pickup', id: m.id, power: m.power, replaced, index: i });
      return;
    }
  }

  update(dt, boostsEnabled) {
    if (!this.started) return;
    this.acc += Math.min(dt, 0.6);
    while (this.acc >= STEP) { this.step(STEP, boostsEnabled); this.acc -= STEP; }
  }

  step(dt, boostsEnabled) {
    const tr = this.track, smp = tr.samples;
    this.t += dt;
    const ms = this.marbles;
    this.sharedParts(dt); this.flyMissiles(dt);

    for (const m of ms) {
      const prevS = m.s;
      const fi = Math.max(0, Math.min(smp.length - 2, Math.floor(m.s / DS)));
      const a = smp[fi], b = smp[fi + 1], ft = m.s / DS - fi;
      const slope = a.slope + (b.slope - a.slope) * ft;
      const kappa = a.kappa + (b.kappa - a.kappa) * ft;
      const latG = -(a.ly + (b.ly - a.ly) * ft);
      const hw = a.hw + (b.hw - a.hw) * ft;
      const div = a.div + (b.div - a.div) * ft;
      const flat = a.flat + (b.flat - a.flat) * ft;
      const prof = { hw, div, flat, deep: a.deep + (b.deep - a.deep) * ft, tri: a.tri + (b.tri - a.tri) * ft };
      const overGap = a.gap && b.gap;

      if (boostsEnabled && m.bot && !m.finished && m.boosts > 0 && this.t > m.botBoostAt[BOOSTS_PER_RACE - m.boosts]) this.boost(m.id);
      if (m.boostCd > 0) m.boostCd -= dt;
      if (m.bot && m.power && this.t > m.botUseAt) this.usePower(m.id);
      for (const k of ['ghostT', 'magnetT', 'shieldT', 'frozenT', 'scrambleT', 'waitT', 'hitCd', 'bigT', 'tinyT', 'starT', 'zapT', 'spinT', 'rocketT', 'anchorT', 'mirrorT', 'bubbleT', 'slipT', 'gripT', 'shrinkT', 'glueT', 'slideT']) if (m[k] > 0) m[k] -= dt;
      const want = m.hold && !['fly', 'spin', 'sling'].includes(m.hold.type) ? 1 : m.bigT > 0 ? 1.9 : m.tinyT > 0 || m.shrinkT > 0 ? 0.55 : 1;
      m.size += (want - m.size) * Math.min(1, dt * 7);
      // held by a pipe, a cannon, a cup, the whirlpool or the record: follow the script
      if (m.hold) { this.holdStep(m, dt); m.stuckT = 0; m.progS = m.s; m.progT = this.t; this.enterSection(m); continue; }
      // squashed flat by a stomper
      if (m.squashT > 0) {
        m.squashT -= dt; m.vs = m.vu = m.vh = m.h = 0; m.progT = this.t;
        if (m.squashT <= 0) m.vs = 3;
        continue;
      }

      const grounded = m.h <= 1e-4 && m.vh <= 0;
      let as = 0, au = 0;
      if (grounded) {
        let mu = ROLL_MU * this.muScale * m.roll, latDamp = 1.1, crawl = 1.2;
        for (const z of this.zones.concat(this.tempZones)) {
          if (m.s < z.s0 || m.s > z.s1 || m.u < z.u0 || m.u > z.u1) continue;
          if (z.type === 'slow') { if (m.shieldT <= 0 && m.gripT <= 0) { mu += z.mu; latDamp = 3; crawl = 2.6; } }
          else if (z.type === 'fast') { as += 6.5; latDamp = 0.5; }
          else if (z.type === 'runout') { mu += z.mu; latDamp = 4; }
        }
        // conveyor belts: one lane pushes on, the other drags back
        for (const b of tr.belts) {
          if (m.s < b.s0 || m.s > b.s1 || m.u < b.u0 || m.u > b.u1) continue;
          if (b.dir > 0) as += 5; else if (m.shieldT <= 0 && m.gripT <= 0 && m.vs > 2.4) as -= 6;
        }
        // sheet ice and spilled oil: nothing to hold on to
        if (m.gripT <= 0) { for (const d of tr.rinks) if (m.s > d.s0 && m.s < d.s1) { latDamp = 0.1; mu *= 0.4; } if (m.slideT > 0) latDamp = 0.05; } else latDamp = Math.max(latDamp, 1.6);
        if (this.muScale < 0.8) latDamp *= 0.5; // icy theme: more sliding about
        as += GE * Math.sin(slope);
        if (Math.abs(m.vs) > 0.05) as -= mu * GE * Math.cos(slope) * Math.sign(m.vs);
        as -= DRAG * m.drag * m.vs * Math.abs(m.vs);
        au += GE * latG - m.vs * m.vs * kappa - m.vu * latDamp;
        // the curved channel walls push marbles back toward the middle
        au -= GE * 0.95 * surfSlope(prof, m.u);
        if (!m.finished) au += (m.scrambleT > 0 ? -m.steer : m.steer) * STEER_ACC;
        if (m.vs < crawl && crawl > 2 && !m.finished) as = Math.max(as, 1.5); // slow going, never a standstill
        // track imperfections: gentle wandering so no two races are alike
        au += m.wob * (Math.sin(m.s * 0.83 + m.ph1) * 1.1 + Math.sin(m.s * 2.1 + m.ph2) * 0.55);
      } else {
        as -= 0.004 * m.vs * Math.abs(m.vs);
        au += m.steer * STEER_ACC * 0.3;
        m.vh -= G * this.gravity * dt;
        m.h += m.vh * dt;
        m.airT += dt;
        if (m.h <= 0) {
          if (overGap) { m.h = 0; m.vh = 2.5; } // safety net: never fall through a gap
          else {
            const impact = -m.vh;
            m.h = 0; m.vh = impact > 2.5 ? impact * 0.22 : 0;
            if (m.airT > 0.35) this.events.push({ type: 'land', id: m.id, air: m.airT });
            m.airT = 0;
          }
        }
      }

      au += this.pushes(m, grounded);
      if (m.shrinkT > 0) as += 1.6;
      if (m.slideT > 0) au += 15 * Math.sin(this.t * 6 + m.ph1);
      // in a bubble: drift along above it all
      if (m.bubbleT > 0) { m.vh = 0; m.h += (1.5 - m.h) * Math.min(1, dt * 6); as += GE * Math.sin(slope) + 1.2 - 0.004 * m.vs * Math.abs(m.vs); au -= m.vu * 1.5 + m.u * 1.2; }
      if (m.slipT > 0) {
        // close in on the marble in front, then get flung past it
        let tgt = null; for (const x of ms) if (x !== m && !x.finished && progress(x) > m.s + 0.2 && (!tgt || progress(x) < progress(tgt))) tgt = x;
        if (!tgt || progress(tgt) - m.s < 2) { m.slipT = 0; m.boostT = 1.5; if (tgt) m.vu += (m.u >= tgt.u ? 1 : -1) * 3.5; this.events.push({ type: 'slung', id: m.id }); }
        else { as += 6.5; au += Math.max(-4, Math.min(4, (tgt.u - m.u) * 2)); }
      }
      if (m.starT > 0) as += 4.5; else if (m.bigT > 0) as += 3;
      // fans blow marbles across the channel
      for (const f of tr.fans) if (Math.abs(m.s - f.s) < 3.4 && m.ghostT <= 0 && m.gripT <= 0) au -= f.side * 13 * fanGust(f, this.t);

      if (m.boostT > 0) { as += 11; m.boostT -= dt; }
      if (m.magnetT > 0 && !m.finished) {
        // pulled along toward the nearest marble ahead
        let tgt = null;
        for (const x of ms) if (x !== m && !x.finished && x.s > m.s + 1.2 && (!tgt || x.s < tgt.s)) tgt = x;
        if (tgt) { as += 7; au += Math.max(-4, Math.min(4, (tgt.u - m.u) * 2)); }
      }

      // keep marbles rolling: rarely stopped, never stuck
      if (m.waitT > 0) { m.stuckT = 0; m.progS = m.s; m.progT = this.t; } // queueing at the drawbridge
      if (!m.finished) {
        if (m.vs < 1.2) as += 2.2;
        if (m.vs < 0.4) m.stuckT += dt; else m.stuckT = Math.max(0, m.stuckT - dt);
        // properly stuck: a little hop frees it (pegs and gates are low)
        if (m.stuckT > 1.0) { m.vs += 2; m.vu += (this.rand() - 0.5) * 2; m.vh = 4.2; m.h = 0.001; m.stuckT = 0; }
        // no real progress for a few seconds (pinned by a gate, a windmill…): hop on
        if (m.progT == null || m.s > m.progS + 1.5) { m.progS = m.s; m.progT = this.t; }
        else if (this.t - m.progT > 4) { m.vs = Math.max(m.vs, 0) + 3; m.vh = 4.5; m.h = 0.001; m.progS = m.s; m.progT = this.t; }
      }

      m.vs = Math.max(-6, Math.min(MAX_V, m.vs + as * dt));
      m.vu += au * dt;
      if (m.frozenT > 0 || m.zapT > 0) m.vs = Math.min(m.vs, 1);
      if (m.glueT > 0) { m.vs = Math.min(m.vs, 0.35); m.vu *= 0.9; }
      if (m.anchorT > 0) m.vs = Math.min(m.vs, Math.max(3.6, m.vs - 30 * dt));
      m.s += m.vs * dt;
      m.u += m.vu * dt;

      // walls
      const lim = flat > 0.5 ? hw - R : hw - 0.15;
      const rink = tr.rinks.some((d) => m.s > d.s0 && m.s < d.s1) ? 0.85 : 0.45; // springy boards round the ice
      if (m.u > lim) { m.u = lim; if (m.vu > 0) { m.vu = -m.vu * rink; m.vs *= 0.996; } }
      else if (m.u < -lim) { m.u = -lim; if (m.vu < 0) { m.vu = -m.vu * rink; m.vs *= 0.996; } }
      // split divider
      if (div > 0.03 && m.h < 1.2) {
        const dl = div + R * 0.5 * Math.min(1, m.size);
        if (Math.abs(m.u) < dl) {
          const side = m.u === 0 ? (this.rand() < 0.5 ? -1 : 1) : Math.sign(m.u);
          m.u = side * dl;
          if (m.vu * side < 0) m.vu = -m.vu * 0.5;
        }
      }

      // rails between a part and the open lane beside it
      for (const w of tr.rails) if (m.s > w.s0 && m.s < w.s1 && m.h < 1.2) {
        const over = m.u * w.side - (w.u - R - 0.08);
        if (over > 0.9) m.vu -= w.side * 26 * STEP; // landed on the wrong side: roll back across
        else if (over > 0) { m.u -= w.side * over; if (m.vu * w.side > 0) m.vu = -m.vu * 0.4; }
      }

      // the ridges between three lanes
      if (prof.tri > 0.3 && m.h < 1) for (const c of [hw * TRI_AT, -hw * TRI_AT]) {
        const dl = 0.18 + R * 0.5, x = m.u - c;
        if (Math.abs(x) < dl) { const side = Math.sign(x) || 1; m.u = c + side * dl; if (m.vu * side < 0) m.vu = -m.vu * 0.4; }
      }

      // pegs
      if (m.h < 0.6 && m.ghostT <= 0) {
        let lo = 0, hi = this.pegs.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (this.pegs[mid].s < m.s - 1) lo = mid + 1; else hi = mid; }
        for (let k = lo; k < this.pegs.length && this.pegs[k].s < m.s + 1; k++) {
          const p = this.pegs[k];
          collideCircle(m, p.s, p.u, p.r + R * Math.min(1, m.size), 0, 0.3);
        }
        for (const p of tr.rocks) if (Math.abs(p.s - m.s) < 1.2 && m.starT <= 0 && m.bigT <= 0) { const was = m.vs; collideCircle(m, p.s, p.u, p.r + R * Math.min(1, m.size), 0, 0.35); if (m.vs < was) m.vs = Math.max(m.vs, Math.min(was, 4.2)); } // a knock sideways, not a dead stop
      }
      // sweeper gates
      if (m.h < 0.7 && m.ghostT <= 0) for (const g of tr.gates) {
        if (Math.abs(m.s - g.s) > 2) continue;
        const amp = gateAmp(frameHw(tr, g.s), g.w);
        const gu = Math.sin(this.t * g.speed + g.phase) * amp;
        const gv = Math.cos(this.t * g.speed + g.phase) * amp * g.speed;
        collideBox(m, g.s, gu, g.d / 2, g.w / 2, gv);
      }
      // windmills: a spinning bar across the channel
      if (m.h < 0.7 && m.ghostT <= 0) for (const w of this.windmills) {
        if (Math.abs(m.s - w.s) > w.len + 1) continue;
        const th = this.t * w.omega + w.phase, cs = Math.cos(th), sn = Math.sin(th);
        // closest point on the bar to the marble
        const rs = m.s - w.s, ru = m.u;
        const k = Math.max(-w.len, Math.min(w.len, rs * cs + ru * sn));
        const ps = k * cs, pu = k * sn;
        const ds = rs - ps, du = ru - pu, d = Math.hypot(ds, du), rad = R + 0.14;
        if (d >= rad) continue;
        const nx = d > 1e-6 ? ds / d : 1, ny = d > 1e-6 ? du / d : 0;
        m.s = w.s + ps + nx * rad; m.u = pu + ny * rad;
        const bvs = -w.omega * pu, bvu = w.omega * ps; // the bar's own speed at that point
        const vn = (m.vs - bvs) * nx + (m.vu - bvu) * ny;
        if (vn < 0) { m.vs -= 1.6 * vn * nx; m.vu -= 1.6 * vn * ny; }
      }
      // portals: roll into the ring, pop out further down the track
      for (const p of this.portals) {
        if (prevS < p.sIn && m.s >= p.sIn && m.u >= p.u0 && m.u <= p.u1 && m.h < 1.2 && !m.finished) {
          m.s = p.sOut + (m.s - p.sIn); m.vs = Math.max(m.vs, 6);
          this.events.push({ type: 'portal', id: m.id, from: p.sIn, to: p.sOut, u: m.u });
        }
      }
      this.partsStep(m, prevS);
      if (m.hold) { this.enterSection(m); continue; }
      // bounce pads
      for (const tp of this.tramps) {
        if (prevS < tp.s && m.s >= tp.s && m.h < 0.2) {
          m.vh = 6.2; m.h = 0.001; m.vs = Math.max(m.vs * 1.05, 7);
          tp.hitT = this.t;
          this.events.push({ type: 'tramp', id: m.id });
        }
      }

      // speed humps
      for (const bump of tr.bumps) {
        if (prevS < bump.s && m.s >= bump.s && m.h < 0.05 && m.u >= bump.u0 && m.u <= bump.u1) {
          m.vs *= 0.93; m.vh = Math.min(2.4, 0.17 * Math.max(0, m.vs)); m.h = 0.001;
        }
      }
      // jump ramps
      for (const j of tr.jumps) {
        if (prevS < j.gap0 && m.s >= j.gap0 && m.h < 0.3) {
          m.vs = Math.max(m.vs, 10.5);
          m.vh = m.vs * Math.sin(16 * Math.PI / 180); m.h = 0.001;
          this.events.push({ type: 'jump', id: m.id });
        }
      }

      this.collectPickups(m);

      // finish
      if (!m.finished && m.s >= tr.finishS) {
        m.finished = true; m.finishTime = this.t;
        this.finishOrder.push(m.id); m.place = this.finishOrder.length;
        this.events.push({ type: 'finish', id: m.id, place: m.place });
      }
      if (m.s > tr.length - R - 0.2) { m.s = tr.length - R - 0.2; if (m.vs > 0) m.vs = -m.vs * 0.25; }
      if (m.s < R) { m.s = R; if (m.vs < 0) m.vs = 0; }

      // commentary on the leader entering a new section
      this.enterSection(m);
    }

    // marble vs marble
    for (let i = 0; i < ms.length; i++) {
      const A = ms[i];
      for (let j = i + 1; j < ms.length; j++) {
        const B = ms[j];
        if (A.ghostT > 0 || B.ghostT > 0 || A.hold || B.hold || A.squashT > 0 || B.squashT > 0) continue;
        const ds = B.s - A.s; if (ds > 4 * R || ds < -4 * R) continue;
        const du = B.u - A.u, dh = B.h - A.h;
        const d2 = ds * ds + du * du + dh * dh, reach = R * (A.size + B.size);
        if (d2 >= reach * reach || d2 < 1e-8) continue;
        const d = Math.sqrt(d2), nx = ds / d, ny = du / d, nz = dh / d;
        // giants barge through, tiny ones get shoved: split the push by weight
        const mA = A.size ** 3, mB = B.size ** 3, sA = (2 * mB) / (mA + mB), sB = 2 - sA;
        const push = (reach - d) / 2;
        A.s -= nx * push * sA; A.u -= ny * push * sA; B.s += nx * push * sB; B.u += ny * push * sB;
        if (A.h > 0 || B.h > 0) { A.h = Math.max(0, A.h - nz * push); B.h = Math.max(0, B.h + nz * push); }
        const rv = (B.vs - A.vs) * nx + (B.vu - A.vu) * ny + (B.vh - A.vh) * nz;
        if (rv < 0) {
          const jimp = -(1 + 0.7) * rv / 2;
          A.vs -= jimp * nx * sA; A.vu -= jimp * ny * sA; B.vs += jimp * nx * sB; B.vu += jimp * ny * sB;
          if (A.h > 0.01) A.vh -= jimp * nz; if (B.h > 0.01) B.vh += jimp * nz;
          if (-rv > 4) this.events.push({ type: 'clash', a: A.id, b: B.id });
        }
      }
    }

    // standings changes
    const st = this.standings();
    st.forEach((m, i) => this.rank.set(m.id, i));
    if (this.peels.some((p) => p.once)) this.peels = this.peels.filter((p) => !p.once || (p.until > this.t && !p.gone));
    if (this.tempZones.length) this.tempZones = this.tempZones.filter((z) => z.until > this.t);
    const racing = st.filter((m) => !m.finished);
    if (st.length && st[0].id !== this.leaderId) {
      if (this.leaderId && !st[0].finished) this.events.push({ type: 'lead', id: st[0].id, prev: this.leaderId });
      this.leaderId = st[0].id;
    }
    const last = st[st.length - 1];
    if (last && last.id !== this.lastId && st.length > 2) {
      if (this.lastId && racing.length > 1) this.events.push({ type: 'last', id: last.id, prev: this.lastId });
      this.lastId = last.id;
    }
  }

  enterSection(m) {
    const sec = sectionAt(this.track, m.s);
    if (sec === m.lastSection) return;
    m.lastSection = sec;
    if (m.id === this.leaderId && sec.mod !== 'bend') this.events.push({ type: 'section', id: m.id, label: sec.label });
  }

  // ---------------- party parts ----------------
  queue(def, fresh) { if (!this.waiting.has(def)) this.waiting.set(def, fresh()); return this.waiting.get(def); }

  // fly a marble along an arc, then call next(m)
  fly(m, { s1, u1, h0 = m.h, h1 = 0, peak = 4, T = 1.2, next }) {
    m.hidden = false; m.camS = null;
    m.hold = { type: 'fly', t: 0, T, s0: m.s, s1, u0: m.u, u1, h0, h1, peak, next };
  }
  release(m, vs, vu = 0) { m.hold = null; m.camS = null; m.hidden = false; m.vs = vs; m.vu = vu; m.vh = 0; m.h = Math.max(0, m.h); m.airT = 0; }

  // parts that grab, launch, squash or shove a marble as it rolls by
  partsStep(m, prevS) {
    const tr = this.track, t = this.t, rnd = this.rand;
    if (m.finished) return;
    const crossed = (s) => prevS < s && m.s >= s;
    const tough = m.starT > 0 || m.bigT > 0 || m.bubbleT > 0; // stars and giants shrug hazards off, bubbles float over them
    const floating = m.bubbleT > 0;
    if (this.partsStep2(m, crossed, tough)) return;

    for (const d of tr.pipes) if (crossed(d.sIn) && m.u * d.side > -0.5 && m.h < 2) {
      let k = 0; d.us.forEach((u, i) => { if (Math.abs(u - m.u) < Math.abs(d.us[k] - m.u)) k = i; });
      let kind = d.kinds[k];
      if (kind === 'back' && m.sentBack === d) kind = 'slow'; // only cruel once
      if (kind === 'back') m.sentBack = d;
      m.s = d.sIn; m.vu = 0;
      m.hold = { type: 'pipe', t: 0, T: { fast: 0.95, slow: 3.6, back: 1.9 }[kind], def: d, kind, u0: m.u, u: d.us[k], told: false };
      return;
    }
    for (const d of tr.cannons) {
      // over the canyon with no planks underneath: hop across
      if (m.s > d.gap0 - 0.4 && m.s < d.gap1 && m.u * d.side > 0.1 && m.h < 0.3) { this.fly(m, { s1: d.gap1 + 2, u1: m.u, peak: 3, T: 0.9, next: () => this.release(m, 7) }); return; }
      if (m.s < d.sIn || m.s > d.gap0 - 0.4 || m.u * d.side < 0.1 || m.h > 1.5) continue;
      const q = this.queue(d, () => ({ next: 0 }));
      const at = Math.max(t + 0.55, q.next); q.next = at + 0.3;
      m.s = Math.max(m.s, d.sIn + 0.2);
      m.hold = { type: 'cannon', t: 0, at, def: d }; m.hidden = true;
      return;
    }
    // the pool and the record only take marbles that roll onto them
    const onto = (d, edge) => { const ds = m.s - d.sc, du = m.u - d.u, r0 = Math.hypot(ds, du); return m.h < 0.35 && r0 < d.R - edge ? { r0, a0: Math.atan2(du, ds) } : null; };
    if (!floating) for (const d of tr.whirls) { const e = onto(d, 0.3); if (!e) continue;
      m.hold = { type: 'whirl', t: 0, T: 1.1 + rnd() * 2.2, ...e, def: d }; m.camS = m.s;
      this.events.push({ type: 'whirl', id: m.id });
      return;
    }
    if (!floating) for (const d of tr.decks) { const e = onto(d, 0.3); if (!e) continue;
      m.hold = { type: 'spin', t: 0, T: 0.5 + rnd() * 1.7, ...e, def: d }; m.camS = m.s;
      this.events.push({ type: 'spin', id: m.id });
      return;
    }
    if (!floating) for (const d of tr.cuppong) if (crossed(d.s) && m.h < 2.5 && m.u * d.side > 0) {
      const busy = this.queue(d, () => new Set());
      const free = d.cups.filter((c) => !busy.has(c));
      this.events.push({ type: 'cuplaunch', id: m.id });
      if (free.length && rnd() < 0.42 && m.ghostT <= 0) {
        const c = free[Math.floor(rnd() * free.length)]; busy.add(c);
        this.fly(m, { s1: d.s + c.ds, u1: c.u, h1: 0.35, peak: 3.4, T: 1.05, next: () => {
          this.events.push({ type: 'cup', id: m.id });
          m.hold = { type: 'cup', t: 0, T: 1.9, done: () => { busy.delete(c); this.fly(m, { s1: d.sOut, u1: c.u * 0.7 + (rnd() - 0.5), h0: 0.35, peak: 2.6, T: 0.9, next: () => this.release(m, 6) }); } };
        } });
      } else this.fly(m, { s1: d.sOut + rnd() * 3, u1: d.u * 0.7 + (rnd() - 0.5) * 3, peak: 4.4, T: 1.45, next: () => this.release(m, 9 + rnd() * 3) });
      return;
    }

    // the drawbridge: a wall while it's up, and it tips off anyone caught on it
    for (const d of tr.drawbridges) {
      if (m.s < d.gap0 - 3 || m.s > d.gap1) continue;
      const lift = drawbridgeLift(d, t), wall = d.gap0 - 0.2 - R;
      if (lift <= 0.04 || m.u * d.side < -0.1) continue;
      if (m.s > wall + 1.2) { m.vs = Math.max(m.vs, 10); continue; }
      if (m.s > wall) { m.s = wall; if (m.vs > 0) m.vs = -m.vs * 0.2; }
      m.waitT = 0.5; m.vu -= d.side * 5 * STEP; // and shuffle towards the planks
    }

    for (const st of tr.stompers) {
      if (Math.abs(m.s - st.s) > st.d / 2 + R || m.h > 1.4 || m.ghostT > 0) continue;
      if (stomperLift(st, t) > 0.35 || tough) continue;
      const under = Math.abs(m.s - st.s) < st.d / 2 + 0.15 && Math.abs(m.u - st.u) < st.w / 2 + 0.15;
      if (under && stomperSlamming(st, t)) {
        if (m.shieldT > 0) { m.shieldT = 0; m.vs = Math.max(m.vs, 8); this.events.push({ type: 'blocked', id: m.id, by: m.id }); }
        else { m.squashT = 1.25; m.boostT = 0; this.events.push({ type: 'squash', id: m.id }); return; }
      } else collideBox(m, st.s, st.u, st.d / 2, st.w / 2, 0);
    }

    for (const w of tr.wreckers) {
      if (Math.abs(m.s - w.s) > w.r + R || m.ghostT > 0 || tough) continue;
      const th = wreckerAngle(w, t), bu = w.L * Math.sin(th), bh = w.L * (1 - Math.cos(th));
      if (m.h > bh + w.r * 2 || bh > m.h + R * 2) continue;
      const bv = w.L * Math.cos(th) * w.amp * w.speed * Math.cos(t * w.speed + w.phase);
      const ds = m.s - w.s, du = m.u - bu, d = Math.hypot(ds, du), rad = w.r + R;
      if (d >= rad || d < 1e-6) continue;
      const nx = ds / d, ny = du / d;
      m.s = w.s + nx * rad; m.u = bu + ny * rad;
      const vn = m.vs * nx + (m.vu - bv) * ny;
      if (vn < 0) { m.vs -= 1.7 * vn * nx; m.vu -= 1.7 * vn * ny; }
      if (m.vs < -1) m.vs = -1;
      if (m.hitCd <= 0) { m.hitCd = 0.8; m.vu += Math.sign(bv || ny) * 4; m.vh = 2.4; m.h = 0.001; this.events.push({ type: 'wreck', id: m.id }); }
    }

    for (const g of tr.geysers) {
      if (m.hitCd > 0 || m.h > 0.25 || geyserJet(g, t) < 0.35 || Math.hypot(m.s - g.s, m.u - g.u) > 1) continue;
      m.hitCd = 0.6; m.vh = 6.6 * Math.sqrt(this.gravity); m.h = 0.001; m.vs = Math.max(m.vs, 5); m.vu += (rnd() - 0.5) * 6;
      this.events.push({ type: 'geyser', id: m.id });
    }
  }

  // ---------------- more parts ----------------
  // things that move by themselves or by the weight of the whole pack
  sharedParts(dt) {
    const tr = this.track, t = this.t;
    for (const d of tr.seesaws) {
      let torque = 0;
      for (const m of this.marbles) if (!m.hold && m.h < 0.3 && m.s > d.gap0 && m.s < d.gap1) torque += ((m.s - d.s) / 8) * m.size ** 2;
      d.v += (torque * 0.5 - d.tilt * 5.5 - d.v * 2) * dt;
      d.tilt = Math.max(-0.12, Math.min(0.12, d.tilt + d.v * dt)); if (Math.abs(d.tilt) >= 0.12) d.v = 0;
    }
    for (const d of tr.storms) for (const b of stormBolts(d, t)) if (b.k >= 0.6 && d.struck !== b.b) { d.now = b.b; this.events.push({ type: 'bolt', s: b.s, u: b.u }); }
    for (const d of tr.storms) if (d.now != null) { d.struck = d.now; d.now = null; }
  }

  // sideways and lengthways shoves; returns the sideways part
  pushes(m, grounded) {
    const tr = this.track, t = this.t; let au = 0;
    if (m.gripT > 0) { m.yo *= 0.9; return 0; } // nothing shifts a gripping marble
    for (const d of tr.tunnels) if (m.s > d.s0 && m.s < d.s1) au += d.dir * 13 * Math.max(0, Math.sin(t * d.omega + m.s * 0.22)); // carried up the turning wall, then dropped
    for (const d of tr.magnets) if (m.s > d.s0 && m.s < d.s1 && m.ghostT <= 0) au += 14 * magnetPull(d, t);
    let yo = 0;
    for (const d of tr.rinks) if (m.s > d.s0 && m.s < d.s1) au += 4.2 * Math.sin(t * 0.8 + m.ph1) + 2.4 * Math.sin(t * 1.9 + m.ph2);
    if (grounded) {
      for (const d of tr.sways) if (m.s > d.gap0 && m.s < d.gap1) { const q = swayRoll(d, t); au -= 34 * Math.sin(q); yo = m.u * Math.sin(q); }
      for (const d of tr.logs) if (m.s > d.gap0 && m.s < d.gap1) {
        const x = ((m.s - d.gap0) / d.gapLen) * d.n, v = logSpin(d, Math.floor(x), t);
        if (v > 0 || m.vs > 2.2) m.vs += 8.5 * v * STEP;
        yo = 0.24 * Math.abs(Math.sin(x * Math.PI)) - 0.1; // up and over each log
      }
      for (const d of tr.seesaws) if (m.s > d.gap0 && m.s < d.gap1) { m.vs += 22 * Math.sin(d.tilt) * STEP; yo = -(m.s - d.s) * Math.sin(d.tilt); }
      for (const d of tr.discos) {
        const row = Math.floor((m.s - d.s0) / d.tile), col = Math.floor((m.u + 3.1) / 1.24);
        if (row < 0 || row >= d.rows || col < 0 || col >= d.cols) continue;
        const v = discoTile(d, row, col, t);
        if (v > 0) m.vs += 10 * STEP; else if (v < 0 && m.vs > 3 && m.shieldT <= 0) m.vs -= 9 * STEP;
      }
      for (const d of tr.flumes) if (m.s > d.s0 && m.s < d.s1) m.vs += (m.s < d.splash ? 2.6 : m.vs > 6 ? -4 : 1.5) * STEP;
    }
    m.yo += (yo - m.yo) * 0.12;
    return au;
  }

  // returns true when a part has taken hold of the marble
  partsStep2(m, crossed, tough) {
    const tr = this.track, t = this.t, rnd = this.rand;
    if (m.bubbleT <= 0) for (const d of tr.slings) if (crossed(d.sIn) && Math.abs(m.u - d.u) < d.W && m.h < 0.4) {
      m.s = d.sIn; m.hold = { type: 'sling', t: 0, def: d, u1: d.u + (rnd() - 0.5) * 2 };
      return true;
    }
    for (const d of tr.doors) {
      if (tough || m.h > 0.15 || m.ghostT > 0 || (m.doorSafe || 0) > t || Math.abs(m.s - d.s) > d.d / 2 - 0.1 || Math.abs(m.u - d.u) > d.w / 2 - 0.1 || doorOpen(d, t) < 0.6) continue;
      m.falls = (m.falls || 0) + 1; m.doorSafe = m.falls >= 2 ? Infinity : t + 2.2; // twice is plenty
      m.hold = { type: 'fall', t: 0, T: 1.1, def: d, s0: m.s };
      this.events.push({ type: 'fall', id: m.id });
      return true;
    }
    for (const d of tr.dominoes) for (const x of d.list) {
      const s = d.s + x.ds;
      if (crossed(s) && (x.at == null || t > x.at + 6)) { x.at = t + 0.12; this.events.push({ type: 'domino', id: m.id, s }); }
      if (x.at == null || m.ghostT > 0 || m.h > 0.7) continue;
      const f = t - x.at; if (f < 0.22 || f > 4) continue;
      if (Math.abs(m.s - s) > 0.75 + R) continue;
      if (f < 0.42) { if (m.u * x.side > d.u - 1.5 && Math.abs(m.s - s) < 0.8 && !tough && m.hitCd <= 0) { m.hitCd = 0.6; m.vu -= x.side * 6; m.vs *= 0.6; } } // clipped as it comes down
      else if (!tough) collideBox(m, s, x.side * d.u, 0.7, 1.35, 0);
    }
    for (const d of tr.coins) {
      if (m.s < d.s - 1 || m.s > d.s + 26 || m.h > 1.1) continue;
      for (const c of d.list) if (t >= c.back && Math.abs(d.s + c.ds - m.s) < 0.62 && Math.abs(c.u - m.u) < 0.62) { c.back = t + 6; this.events.push({ type: 'coin', id: m.id }); }
    }
    if (!tough && m.h < 0.3 && m.ghostT <= 0 && m.gripT <= 0 && m.slideT <= 0) for (const q of this.slicks) {
      if (Math.hypot(q.s - m.s, q.u - m.u) > q.r || (q.by === m.id && t > q.until - 1)) continue;
      if (m.shieldT > 0) { m.shieldT = 0; this.events.push({ type: 'blocked', id: m.id, by: q.by }); break; }
      m.slideT = 1.9; m.spinT = 0.9; m.vs *= 0.55; this.events.push({ type: 'oiled', id: m.id }); break;
    }
    for (const d of tr.luckies) if (crossed(d.s)) {
      const good = (m.u > 0 ? 1 : -1) === d.good;
      if (good) m.boostT = Math.max(m.boostT, 0.7); else if (!tough) m.vs *= 0.55;
      this.events.push({ type: 'lucky', id: m.id, good });
    }
    for (const d of tr.storms) {
      if (tough || m.ghostT > 0 || m.zapT > 0 || m.s < d.s0 - 2 || m.s > d.s1 + 2) continue;
      for (const b of stormBolts(d, t)) if (b.k > 0.6 && b.k < 0.68 && Math.hypot(b.s - m.s, b.u - m.u) < 1.35) {
        if (m.shieldT > 0) { m.shieldT = 0; this.events.push({ type: 'blocked', id: m.id, by: m.id }); } else { m.zapT = 0.8; this.events.push({ type: 'zap', id: m.id }); }
        break;
      }
    }
    if (m.h < 0.3 && !tough && m.ghostT <= 0 && m.spinT <= 0) for (const p of this.peels) {
      if (t < p.back || Math.abs(p.s - m.s) > 0.62 || Math.abs(p.u - m.u) > 0.66) continue;
      p.back = t + 5; if (p.once) p.gone = true;
      if (m.shieldT > 0) { m.shieldT = 0; this.events.push({ type: 'blocked', id: m.id, by: m.id }); break; }
      m.spinT = 0.9; m.vs *= 0.45; m.vu += (rnd() < 0.5 ? -1 : 1) * (7 + rnd() * 4);
      this.events.push({ type: 'slip', id: m.id }); break;
    }
    for (const st of tr.steps) if (crossed(st.s) && m.h < 0.1) { m.h = st.h; m.vh = 0; }
    for (const d of tr.flumes) if (crossed(d.splash) && m.h < 0.5) { m.vs *= 0.62; this.events.push({ type: 'splash', id: m.id, s: d.splash }); }
    return false;
  }

  // move a held marble along its script
  holdStep(m, dt) {
    const h = m.hold, rnd = this.rand;
    h.t += dt; m.vh = 0; m.vu = 0;
    const k = Math.min(1, h.t / (h.T || 1));
    const lastS = m.s;
    if (h.type === 'fly') {
      m.s = h.s0 + (h.s1 - h.s0) * k; m.u = h.u0 + (h.u1 - h.u0) * k;
      m.h = h.h0 * (1 - k) + h.h1 * k + 4 * h.peak * k * (1 - k);
      if (k >= 1) { m.h = h.h1; h.next(m); }
    } else if (h.type === 'pipe') {
      const d = h.def, inside = Math.min(1, h.t / 0.18);
      m.u = h.u0 + (h.u - h.u0) * inside; m.h = 0.22 * inside;
      if (h.kind === 'back') m.s = k < 0.4 ? d.sIn + 6 * Math.sin((k / 0.4) * Math.PI / 2) : d.sIn + 6 + (d.sBack - d.sIn - 6) * Math.pow((k - 0.4) / 0.6, 1.5);
      else if (h.kind === 'fast') m.s = d.sIn + (d.sOut - d.sIn) * k * k;
      else m.s = d.sIn + (d.sOut - d.sIn) * (k + 0.03 * Math.sin(k * 25));
      if (!h.told && h.t > 0.45) { h.told = true; this.events.push({ type: 'pipe', id: m.id, kind: h.kind }); }
      if (k >= 1) this.release(m, h.kind === 'fast' ? 16 : h.kind === 'slow' ? 5 : 0.5, (rnd() - 0.5) * (h.kind === 'back' ? 5 : 1));
    } else if (h.type === 'cannon') {
      m.u += (h.def.u - m.u) * 0.1; m.h = 0.6;
      if (this.t >= h.at) {
        const d = h.def; m.s = d.sIn + 3.2; m.u = d.u;
        this.events.push({ type: 'cannon', id: m.id, s: m.s });
        this.fly(m, { s1: d.sOut + rnd() * 4, u1: d.u * 0.6 + (rnd() - 0.5) * 2.8, h0: 3, peak: 5.5, T: 1.5, next: () => this.release(m, 11 + rnd() * 3) });
      }
    } else if (h.type === 'whirl') {
      const d = h.def;
      const r = h.r0 + (0.55 - h.r0) * Math.pow(k, 1.4);
      h.a = (h.a ?? h.a0) + d.dir * (2.4 + 6 * k) * dt;
      m.s = d.sc + r * Math.cos(h.a); m.u = d.u + r * Math.sin(h.a); m.h = 0; m.camS += (d.sc - m.camS) * Math.min(1, dt * 3);
      if (k >= 1) { m.hold = { type: 'drain', t: 0, T: 0.7, def: d }; m.hidden = true; }
    } else if (h.type === 'drain') {
      const d = h.def; m.camS = d.sc + (d.sOut - d.sc) * k; m.s = m.camS; m.u = d.u * (1 - 0.6 * k); m.h = 0;
      if (k >= 1) { this.release(m, 9 + rnd() * 3, (rnd() - 0.5) * 3); this.events.push({ type: 'drain', id: m.id }); }
    } else if (h.type === 'spin') {
      const d = h.def, r = h.r0 + (2.6 - h.r0) * k;
      h.a = (h.a ?? h.a0) + d.omega * Math.min(1, h.t * 2.5) * dt;
      m.s = d.sc + r * Math.cos(h.a); m.u = d.u + r * Math.sin(h.a); m.h = 0.12; m.camS += (d.sc - m.camS) * Math.min(1, dt * 3);
      if (k >= 1) {
        this.events.push({ type: 'fling', id: m.id });
        this.fly(m, { s1: d.sOut + rnd() * 6, u1: d.u * 0.5 + (rnd() - 0.5) * 3, peak: 2.2, T: 0.95, next: () => this.release(m, 7 + rnd() * 6) });
      }
    } else if (h.type === 'sling') {
      const d = h.def; m.s = d.sIn - 2.6 * slingPull(d, this.t); m.u += (h.u1 - m.u) * Math.min(1, dt * 4); m.h = 0.1;
      if (h.t > 0.25 && slingFires(d, this.t, dt * 1.5)) {
        this.events.push({ type: 'sling', id: m.id });
        this.fly(m, { s1: d.sOut + rnd() * 8, u1: d.u * 0.6 + (rnd() - 0.5) * 3, peak: 2.4, T: 1.15, next: () => this.release(m, 14 + rnd() * 3) });
      }
    } else if (h.type === 'fall') { // down the trapdoor, back up through the floor further back
      const d = h.def;
      if (k < 0.3) m.h = -2.4 * (k / 0.3) ** 2;
      else { m.hidden = true; const q = (k - 0.3) / 0.7; m.s = h.s0 + (d.sBack - h.s0) * q; m.u = d.u * 0.5; m.h = 0; }
      if (k >= 1) { this.release(m, 4.5); m.vh = 4.6 * Math.sqrt(this.gravity); m.h = 0.01; this.events.push({ type: 'popup', id: m.id }); }
    } else if (h.type === 'cup') {
      m.h = 0.35 + 0.05 * Math.sin(h.t * 22);
      if (k >= 1) h.done();
    }
    if (dt > 0 && m.hold) m.vs = Math.max(0, Math.min(MAX_V, (m.s - lastS) / dt));
  }

  standings() {
    return [...this.marbles].sort((a, b) => {
      if (a.finished && b.finished) return a.place - b.place;
      if (a.finished) return -1; if (b.finished) return 1;
      return progress(b) - progress(a);
    });
  }

  // the order that counts: back to front when last place wins
  ranking() { const st = this.standings(); return this.opts.flip ? st.reverse() : st; }

  allFinished() { return this.marbles.every((m) => m.finished); }
}

function frameHw(tr, s) { const i = Math.max(0, Math.min(tr.samples.length - 1, Math.round(s / DS))); return tr.samples[i].hw; }

function collideCircle(m, cs, cu, rad, vs0, e) {
  const ds = m.s - cs, du = m.u - cu;
  const d2 = ds * ds + du * du;
  if (d2 >= rad * rad || d2 < 1e-9) return;
  const d = Math.sqrt(d2), nx = ds / d, ny = du / d;
  m.s = cs + nx * rad; m.u = cu + ny * rad;
  const vn = (m.vs - vs0) * nx + m.vu * ny;
  if (vn < 0) {
    m.vs -= (1 + e) * vn * nx; m.vu -= (1 + e) * vn * ny;
    // pegs deflect more than they stop: turn part of the impact into a sideways kick
    const side = Math.abs(ny) > 0.05 ? Math.sign(ny) : (Math.random() < 0.5 ? -1 : 1);
    m.vu += side * -vn * 0.55;
    if (m.vs < 1) m.vs = 1;
  }
}

function collideBox(m, bs, bu, hs, hu, bv) {
  const cs = Math.max(bs - hs, Math.min(bs + hs, m.s));
  const cu = Math.max(bu - hu, Math.min(bu + hu, m.u));
  let ds = m.s - cs, du = m.u - cu;
  let d2 = ds * ds + du * du;
  if (d2 >= R * R) return;
  if (d2 < 1e-9) { ds = m.s < bs ? -1 : 1; du = 0; d2 = 1; }
  const d = Math.sqrt(d2), nx = ds / d, ny = du / d;
  m.s = cs + nx * R; m.u = cu + ny * R;
  const vn = m.vs * nx + (m.vu - bv) * ny;
  if (vn < 0) { m.vs -= 1.5 * vn * nx; m.vu -= 1.5 * vn * ny; }
}
