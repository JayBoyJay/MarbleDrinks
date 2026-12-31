// The finish, done properly: slow motion for every moment that matters at the line,
// a reel of the best bits of the race from different angles, then the top three on a podium. The show runs over
// the results phase, so phones can already be bribing and choosing.
import * as THREE from 'three';
import { frameAt, worldPos } from './track.js';
import { progress } from './sim.js';

const $ = (id) => document.getElementById(id);
const RATE = 1 / 30, F = 7; // a snapshot thirty times a second: s, u, h, size, squash, flags, spare
const FLAGS = ['ghostT', 'boostT', 'rocketT', 'starT', 'zapT', 'frozenT', 'magnetT', 'scrambleT', 'glueT', 'bubbleT', 'mirrorT', 'shieldT', 'spinT', 'anchorT', 'hidden'];

// ---------------- recording ----------------
class Tape {
  constructor(sim) { this.sim = sim; this.frames = []; this.next = 0; this.moments = []; }
  sample() {
    const sim = this.sim; if (!sim.started || sim.t < this.next) return; this.next = sim.t + RATE;
    const d = new Float32Array(sim.marbles.length * F);
    sim.marbles.forEach((m, i) => { let fl = 0; FLAGS.forEach((k, b) => { if (m[k] === true || m[k] > 0) fl |= 1 << b; }); d.set([m.s, m.u, m.h + (m.yo || 0), m.size || 1, m.squashT || 0, fl, progress(m)], i * F); });
    this.frames.push({ t: sim.t, d, slicks: sim.slicks.slice(), missiles: sim.missiles.map((q) => ({ id: q.id, s: q.s, u: q.u })), zones: sim.tempZones.slice(), peels: sim.peels.slice(), back: sim.pickups.map((p) => p.back), saws: sim.track.seesaws.map((x) => x.tilt) });
  }
  // something worth another look
  note(score, id, text, kind) { if (this.sim.t > 2.5) this.moments.push({ t: this.sim.t, score, id, text, kind }); }
  // marbles that carved through the field, worked out from the tape afterwards
  charges(name) {
    const n = this.sim.marbles.length, W = Math.round(3 / RATE), end = this.sim.track.finishS, rankAt = (f) => { const s = [...Array(n).keys()].map((i) => f.d[i * F + 6]); return s.map((x) => s.reduce((a, y) => a + (y > x), 1)); };
    const step = 15, ranks = []; for (let i = 0; i < this.frames.length; i += step) ranks.push(rankAt(this.frames[i]));
    const back = Math.round(W / step);
    for (let i = back; i < ranks.length; i++) for (let k = 0; k < n; k++) { const up = ranks[i - back][k] - ranks[i][k], f = this.frames[i * step]; if (up >= 5 && f.d[k * F + 6] < end) this.moments.push({ t: f.t - 1.2, score: 3.4 + up * 0.55, id: this.sim.marbles[k].id, text: `${name(this.sim.marbles[k])} flies past ${up} marbles`, kind: 'charge' }); }
  }
  // the n best bits, spread over the race and not all the same trick, in the order they happened
  top(n, name, lastKind) {
    this.charges(name); const T0 = this.frames[0]?.t ?? 0, T1 = this.frames.at(-1)?.t ?? 0, win = Math.min(T1, ...this.sim.marbles.filter((m) => m.finished).map((m) => m.finishTime));
    const all = this.moments.filter((m) => m.t - 1.2 > T0 && m.t < Math.min(T1, win + 1)).map((m) => ({ ...m, v: m.score + (this.sim.marbles.find((x) => x.id === m.id)?.owner ? 1.6 : 0) - (m.kind === lastKind ? 1.8 : 0) + Math.random() * 0.6 })).filter((m) => m.v >= 4.5).sort((x, y) => y.v - x.v), out = [];
    for (const m of all) if (out.length < n && !out.some((o) => Math.abs(o.t - m.t) < 2.4 || o.kind === m.kind)) out.push(m);
    return out.sort((x, y) => x.t - y.t);
  }
  // the race exactly as it was at time t, ready to draw
  at(t) {
    const fr = this.frames; let lo = 0, hi = fr.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (fr[mid].t <= t) lo = mid; else hi = mid - 1; }
    const a = fr[lo], b = fr[Math.min(fr.length - 1, lo + 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 0, sim = this.sim;
    const marbles = sim.marbles.map((m, i) => {
      const o = i * F, A = a.d, B = b.d, far = Math.abs(A[o] - B[o]) > 2.5, q = far ? 0 : k, mix = (j) => A[o + j] + (B[o + j] - A[o + j]) * q, out = { id: m.id, name: m.name, skin: m.skin, owner: m.owner, s: mix(0), u: mix(1), h: mix(2), yo: 0, size: mix(3), squashT: A[o + 4], finished: false };
      FLAGS.forEach((key, bit) => { out[key] = (A[o + 5] >> bit) & 1 ? 1 : 0; }); out.hidden = !!out.hidden; return out;
    });
    sim.track.seesaws.forEach((x, i) => { x.tilt = a.saws[i]; });
    return { t, track: sim.track, started: true, marbles, slicks: a.slicks, missiles: a.missiles, tempZones: a.zones, peels: a.peels, pickups: a.back.map((back) => ({ back })) };
  }
}

// ---------------- the podium ----------------
const STEPS = [{ h: 1.55, x: 0, c: 0xffc928, at: 2.1 }, { h: 1.0, x: -1.95, c: 0xcfd6e4, at: 1.25 }, { h: 0.62, x: 1.95, c: 0xd08a4e, at: 0.45 }], BIG = 1.75;
function label(text, bg) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(20,12,40,0.85)'; c.font = '900 92px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 64, 70); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
class Podium {
  constructor(world, top) {
    this.world = world; this.top = top; const tr = world.track, s = tr.finishS + 11, f = frameAt(tr, s), p = {}; worldPos(tr, s, 0, 0, p);
    this.fwd = new THREE.Vector3(f.f[0], 0, f.f[2]).normalize(); this.right = new THREE.Vector3().crossVectors(this.fwd, new THREE.Vector3(0, 1, 0)).normalize().negate(); // right as seen by somebody looking back up the track
    this.floor = p.y + 1.7; this.c = new THREE.Vector3(p.x, this.floor, p.z);
    const g = this.group = new THREE.Group(), face = Math.atan2(this.fwd.x, this.fwd.z);
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4.3, 7, 56), new THREE.MeshStandardMaterial({ color: 0x2b1a52, roughness: 0.55, metalness: 0.2 })); stage.position.copy(this.c).setY(this.floor - 3.5); stage.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.92, 0.09, 10, 72).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xff3d7f, emissive: 0xff3d7f, emissiveIntensity: 1.1 })); rim.position.copy(this.c); g.add(stage, rim);
    this.spots = STEPS.slice(0, top.length).map((S, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.85, S.h, 1.7), new THREE.MeshStandardMaterial({ map: label(String(i + 1), '#' + new THREE.Color(S.c).getHexString()), roughness: 0.35, metalness: 0.25, emissive: S.c, emissiveIntensity: 0.12 }));
      m.position.copy(this.c).addScaledVector(this.right, S.x).setY(this.floor + S.h / 2); m.rotation.y = face; m.castShadow = m.receiveShadow = true; g.add(m);
      return new THREE.Vector3(m.position.x, this.floor + S.h + 0.45 * BIG, m.position.z);
    });
    // confetti
    const N = 340; this.bits = Array.from({ length: N }, () => ({ p: new THREE.Vector3(0, -999, 0), v: new THREE.Vector3(), r: Math.random() * 6, w: 3 + Math.random() * 7, on: false }));
    this.conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12 }), N); this.conf.frustumCulled = false; this.conf.castShadow = false;
    const col = [0xff3d7f, 0xffd23f, 0x3de1ff, 0x5cff9d, 0xb06bff, 0xffffff].map((c) => new THREE.Color(c)); for (let i = 0; i < N; i++) this.conf.setColorAt(i, col[i % 6]); g.add(this.conf);
    world.scene.add(g); this.t = 0; this.burst = false; world.offStage = new Set(top.map((x) => x.id)); this.q = new THREE.Quaternion(); this.update(0);
  }
  update(dt) {
    this.t += dt; const t = this.t, up = new THREE.Vector3(0, 1, 0);
    this.top.forEach((x, i) => {
      const vis = this.world.marbles.get(x.id); if (!vis) return; const a = t - STEPS[i].at, spot = this.spots[i];
      // drop in from above and bounce to a stop
      let y = 9; if (a > 0) { const k = a / 0.42; y = k < 1 ? 7 * (1 - k * k) : a < 0.92 ? 1.15 * 4 * ((a - 0.42) / 0.5) * (1 - (a - 0.42) / 0.5) : a < 1.22 ? 0.4 * 4 * ((a - 0.92) / 0.3) * (1 - (a - 0.92) / 0.3) : 0; }
      vis.mesh.visible = a > 0; vis.mesh.position.set(spot.x, spot.y + y + (i === 0 && a > 1.4 ? Math.abs(Math.sin((a - 1.4) * 4.2)) * 0.28 : 0), spot.z); vis.mesh.scale.setScalar(BIG);
      vis.mesh.quaternion.copy(this.q.setFromAxisAngle(up, Math.atan2(-this.fwd.z, this.fwd.x) + Math.sin(Math.max(0, a) * 1.3) * 0.55)); vis.mesh.material.emissiveIntensity = 0; vis.mesh.material.transparent = false; vis.mesh.material.opacity = 1; vis.label.visible = false; if (vis.bubble) vis.bubble.visible = false; vis.last = null;
      if (vis.hat) { vis.hat.visible = a > 0; vis.hat.scale.setScalar(BIG); vis.hat.position.copy(vis.mesh.position); vis.hat.position.y += 0.45 * BIG + 0.05; vis.hat.rotation.set(0, Math.atan2(this.fwd.x, this.fwd.z), 0); }
    });
    if (!this.burst && t > 2.5) { this.burst = true; for (const b of this.bits) { const side = Math.random() < 0.5 ? -1 : 1; b.on = true; b.p.copy(this.c).addScaledVector(this.right, side * 3.6); b.p.y += 0.3; b.v.copy(this.right).multiplyScalar(-side * (0.5 + Math.random() * 4)).addScaledVector(this.fwd, (Math.random() - 0.4) * 4); b.v.y = 5 + Math.random() * 6.5; } }
    const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    this.bits.forEach((b, i) => {
      if (b.on && dt) { b.v.multiplyScalar(Math.pow(0.28, dt)); b.v.y -= 3.1 * dt; b.p.addScaledVector(b.v, dt); b.r += b.w * dt; if (b.p.y < this.floor + 0.03 && Math.hypot(b.p.x - this.c.x, b.p.z - this.c.z) < 3.9) { b.p.y = this.floor + 0.03; b.v.set(0, 0, 0); b.w = 0; } else if (b.p.y < this.floor - 4) { b.p.copy(this.c).addScaledVector(this.right, (Math.random() - 0.5) * 9).addScaledVector(this.fwd, (Math.random() - 0.4) * 5); b.p.y += 6.5; b.v.set(0, -0.5, 0); } }
      M.compose(b.p, Q.setFromEuler(b.w ? E.set(b.r, b.r * 0.7, i) : E.set(-Math.PI / 2, 0, i)), one); this.conf.setMatrixAt(i, M);
    });
    this.conf.instanceMatrix.needsUpdate = true;
  }
  camera() {
    const a = Math.sin(this.t * 0.35) * 0.22, d = 8.6 - Math.min(1, this.t / 5) * 1.1, dir = this.fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    return { pos: this.c.clone().addScaledVector(dir, d).add(new THREE.Vector3(0, 2.7, 0)), look: this.c.clone().add(new THREE.Vector3(0, 1.75, 0)) };
  }
  dispose() { this.world.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); this.world.offStage = null; }
}

// ---------------- running order ----------------
const PODIUM = 7.2, STILL = 3.2;
const BEATS = 6;                                       // slow-mo moments at the line, at most, in one race
const LINE_CAMS = ['low', 'beam', 'top', 'chase'], REACH = { low: 6.5, chase: 6.5, top: 3.4, beam: 2.9 }, // how far out each one can see them coming
   REEL_CAMS = ['front', 'bullet', 'side'];
export class Show {
  constructor({ world, director, sfx, caster, name }) {
    Object.assign(this, { world, director, sfx, caster, name }); this.enabled = true; this.lots = true; this.beats = 0; this.rest = 0; this.k = 1; this.said = new Set(); this.camN = Math.floor(Math.random() * 4); this.reelN = Math.floor(Math.random() * 3); this.tape = null; this.photo = null; this.queue = []; this.now = null; this.podium = null; this.lastKind = null; this.stillT = 0;
    $('cineSkip').onclick = () => this.skip();
  }
  get active() { return !!this.now; }
  newRace(sim, flip) { this.clear(); this.flip = flip; this.tape = this.enabled ? new Tape(sim) : null; }
  record() { this.tape?.sample(); }
  note(...a) { this.tape?.note(...a); }

  // ---------------- slow motion at the line ----------------
  // Is something about to happen that's worth slowing down for? Marbles near the line, not
  // caught up in anything, and close enough to each other to be a contest.
  spot(sim, far) {
    const st = sim.standings(), F = sim.track.finishS, run = st.filter((m) => !m.finished), home = st.length - run.length, [a, b] = run; if (!a) return null;
    const near = (m, far, close = 0.5) => m && !m.hold && F - m.s < far && F - m.s > close, gap = (x, y) => (x.s - y.s) / Math.max(4, y.vs), duel = (x, y, g, out = far) => near(x, out) && y && !y.hold && gap(x, y) < g;
    const own = st.filter((m) => m.owner), left = run.filter((m) => m.owner), n = (m) => this.name(m), flip = this.flip, fresh = (key, beat) => (this.said.has(key) ? null : { key, ...beat });
    if (!home) {
      if (duel(a, b, 0.24, 6.5)) return fresh('first', { who: [a, b], title: 'Photo finish', cam: 'low', close: true, rate: 0.2 });
      if (!this.lots) return null;
      if (near(a, 3.6)) return fresh('first', { who: [a], title: flip ? 'First home. Bad luck!' : `${n(a)} takes it`, cam: 'dolly', rate: 0.3 });
      return null;
    }
    if (!this.lots) return null;
    // the last two players: one of them's drinking (or, back to front, winning)
    if (own.length >= 2 && left.length === 2 && duel(left[0], left[1], 0.4)) return fresh('last', { who: left, title: flip ? 'Who wins it?' : 'Who’s drinking?', close: true, last: true, rate: 0.2 });
    if (home < 3 && duel(a, b, 0.2)) return fresh('p' + home, { who: [a, b], title: `Fight for ${home === 1 ? 'second' : 'third'}`, rate: 0.24 });
    for (let i = 0; i + 1 < left.length; i++) if (duel(left[i], left[i + 1], 0.2)) return fresh(left[i].id + left[i + 1].id, { who: [left[i], left[i + 1]], title: `${n(left[i])} v ${n(left[i + 1])}`, rate: 0.24 });
    if (own.length >= 3 && left.length === 1 && near(left[0], 3.2)) return fresh('last', { who: left, title: flip ? `${n(left[0])} wins it!` : `Last one home: ${n(left[0])}`, cam: this.lastCam === 'chase' ? 'dolly' : 'chase', rate: 0.34 });
    // nobody close? Still a moment for the podium places and every player's marble, keeping one back for last place
    const keep = own.length >= 2 && left.length ? 1 : 0, place = home + 1;
    if (this.beats < BEATS - keep && this.rest < -0.45 && near(a, 3.2, 0.8) && (a.owner || (place < 4 && !flip))) return fresh('h' + a.id, { who: [a], title: flip ? `${n(a)} is home too soon` : place === 2 ? `${n(a)} takes second` : place === 3 ? `${n(a)} takes third` : `${n(a)} is home: ${place}th`, cam: ['dolly', 'beam', 'chase'].filter((c) => c !== this.lastCam)[this.beats % 2], rate: 0.36, brief: true });
    return null;
  }
  // how fast time runs during the race: 1, or a crawl when it matters
  speed(sim, dt, fresh = true) {
    if (!this.enabled || !this.tape) return 1;
    let P = this.photo;
    if (!P && fresh) {
      if (LINE_CAMS[this.camN % 4] === this.lastCam) this.camN++;
      this.rest -= dt; const cam = LINE_CAMS[this.camN % 4], x = this.rest <= 0 && this.beats < BEATS && this.spot(sim, REACH[cam]);
      if (x) {
        this.said.add(x.key); this.beats++; if (!x.cam) { x.cam = cam; this.camN++; } this.lastCam = x.cam;
        P = this.photo = { ...x, m: x.who[0], t: 0, side: Math.random() < 0.5 ? -1 : 1 }; this.director.photo = P; this.stillT = 0; $('still').classList.add('hidden'); this.cine('photo', P.title); this.sfx.play('slowmo');
      }
    }
    if (P) {
      P.t += dt; const home = P.who.filter((m) => m.finished).length;
      if (P.end == null && home === P.who.length) P.end = P.t + (P.who.length > 1 ? 0.75 : P.brief ? 0.4 : 0.6); // both over: let it breathe
      if (home && P.late == null) P.late = P.t + 1.9;                                                 // one's over and the other's got stuck
      if (P.t > Math.min(P.end ?? 9, P.late ?? 9, P.who.length > 1 ? 6.5 : 3.6)) { this.finish(P); P = null; }
    }
    // ease in and out of it rather than slamming the brakes on
    this.k += ((P ? P.rate : 1) - this.k) * Math.min(1, dt * (P ? 14 : 7)); if (!P && this.k > 0.97) this.k = 1; return this.k;
  }
  finish(P) {
    this.photo = this.director.photo = null; this.rest = 0.75; this.cine(null); const [w, l] = P.who.filter((m) => m.finished).sort((x, y) => x.finishTime - y.finishTime);
    if (P.snap && w && l) { const by = (l.finishTime - w.finishTime).toFixed(2); $('stillText').textContent = P.last ? (this.flip ? `${this.name(l)} by ${by}s` : `${this.name(l)} drinks, by ${by}s`) : `${this.name(w)} by ${by}s`; this.stillT = STILL; $('still').classList.remove('hidden'); }
  }
  // somebody has just broken the line: keep the picture (called straight after drawing)
  crossed(id) { const P = this.photo; if (P?.close && !P.snap && P.who.some((m) => m.id === id)) P.want = true; }
  afterRender() {
    const P = this.photo; if (!P?.want) return; P.want = false; P.snap = true;
    const src = this.world.renderer.domElement, cv = $('stillCv'), w = src.width, h = src.height, k = Math.min(w, h * 0.8 * 1.6); cv.getContext('2d').drawImage(src, (w - k) / 2, h * 0.12, k, k / 1.6, 0, 0, cv.width, cv.height);
    const fl = $('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go'); this.sfx.play('shutter');
  }

  // ---------------- the reel, then the podium ----------------
  begin(order) {
    $('still').classList.add('hidden'); this.stillT = 0; this.photo = this.director.photo = null; this.k = 1; this.cine(null); if (!this.enabled || !this.tape) return;
    const T = this.tape, best = T.top(this.lots ? 3 : 1, this.name, this.lastKind), cut = (x) => this.queue.push({ kind: 'replay', ...x }); if (best.length) this.lastKind = best[0].kind;
    for (const m of best) { const cam = REEL_CAMS[this.reelN++ % 3]; cut(cam === 'bullet' ? { m, cam, from: m.t - 1.1, to: m.t + 0.8, near: 0.16, slow: 0.1 } : { m, cam, from: m.t - 1.4, to: m.t + 1, near: 0.42, slow: 0.3 }); }
    if (this.lots) {
      const home = T.sim.marbles.filter((m) => m.finished).sort((x, y) => x.finishTime - y.finishTime), own = home.filter((m) => m.owner), n = this.name;
      const line = (w, l, text, cam, pre = 0.6) => cut({ m: { t: w.finishTime, id: w.id, text }, cam, from: w.finishTime - pre, to: Math.max(w.finishTime + 0.3, Math.min(w.finishTime + 0.6, (l?.finishTime ?? 0) + 0.12)), near: 9, slow: 0.22 });
      // the race for last between two players, if it was a race
      const [p, q] = own.slice(-2); if (own.length >= 3 && q && q.finishTime - p.finishTime < 0.45) line(p, q, this.flip ? `${n(q)} hangs back to win` : `${n(q)} is last by ${(q.finishTime - p.finishTime).toFixed(2)}s`, 'top');
      if (home.length && !this.flip) { const [w, l] = home, tight = l && l.finishTime - w.finishTime < 0.3; line(w, l, tight ? `${n(w)} by ${(l.finishTime - w.finishTime).toFixed(2)}s` : `${n(w)} wins it`, 'beam'); if (tight) line(w, l, 'And from above', 'top', 0.35); }
    }
    this.queue.forEach((x, i) => { x.tag = this.queue.length > 1 ? `Replay ${i + 1} of ${this.queue.length}` : 'Replay'; });
    if (order.length >= 3) this.queue.push({ kind: 'podium', order: order.slice(0, 3) });
    this.next();
  }
  next() {
    const it = this.now = this.queue.shift() || null; this.replay = null; this.director.replay = null;
    if (!it) { this.cine(null); this.tape = null; this.onDone?.(); return; }
    it.t = 0;
    if (it.kind === 'replay') { it.at = Math.max(this.tape.frames[0].t, it.from); it.end = Math.min(this.tape.frames.at(-1).t, it.to); this.side = -(this.side || 1); this.director.cutNow(); this.cine('replay', it.m.text, '', it.tag); if (!this.saidReplay) { this.saidReplay = true; this.caster.line('replay', {}, 2.6, 3); } this.sfx.play('whoosh'); for (const v of this.world.marbles.values()) v.last = null; }
    else { this.director.podium = this.podium = new Podium(this.world, it.order); const w = it.order[0]; this.cine('podium', `${w.name} wins!`, w.backer ? `Backed by ${w.backer}` : ''); this.caster.line('podiumTop', { a: w.name }, 2.6, 4); $('steps').textContent = ''; it.tags = it.order.map((o, i) => { const d = document.createElement('div'); d.className = 'step s' + (i + 1); const b = document.createElement('b'), s = document.createElement('span'); b.textContent = o.name; s.textContent = o.backer || ''; d.append(b, s); $('steps').append(d); return d; }); this.sfx.play('drumroll'); }
  }
  skip() { if (this.now) this.next(); }
  update(dt) {
    if (this.stillT > 0) { this.stillT -= dt; if (this.stillT <= 0) $('still').classList.add('hidden'); }
    const it = this.now; if (this.podium) this.podium.update(dt); if (!it) return; it.t += dt;
    if (it.kind === 'replay') {
      const near = Math.abs(it.at - it.m.t) < it.near; it.at += dt * (near ? it.slow : 0.95); if (near && !it.whoom) { it.whoom = true; this.sfx.play('slowmo'); } if (it.at >= it.end) { this.next(); return; }
      const st = this.replay = this.tape.at(it.at), m = st.marbles.find((x) => x.id === it.m.id); this.director.replay = { m, side: this.side, cam: it.cam, k: Math.min(1, it.t / 4.6) };
    } else {
      if (!it.pop && it.t > 2.5) { it.pop = true; this.sfx.play('fanfare'); this.sfx.play('cheer', 1.2); }
      const cam = this.world.camera, v = new THREE.Vector3(); it.tags.forEach((d, i) => { const p = this.podium.spots[i]; v.set(p.x, p.y + (this.world.marbles.get(it.order[i].id)?.hat ? 2.2 : 1.35), p.z).project(cam); d.style.transform = `translate(-50%, -100%) translate(${((v.x + 1) / 2) * innerWidth}px, ${((1 - v.y) / 2) * innerHeight}px)`; d.classList.toggle('in', it.t > STEPS[i].at + 0.4); });
      if (it.t > PODIUM) this.next();
    }
  }
  cine(kind, title = '', sub = '', tag = '') { document.body.classList.toggle('cine', !!kind); const el = $('cine'); el.className = kind || 'hidden'; $('cineTag').textContent = tag; $('cineTitle').textContent = title; $('cineSub').textContent = sub; }
  clear() { this.queue = []; this.now = null; this.replay = null; this.photo = null; this.tape = null; this.beats = 0; this.rest = 0; this.k = 1; this.said.clear(); this.saidReplay = false; this.director.photo = this.director.replay = null; this.stillT = 0; $('still').classList.add('hidden'); if (this.podium) { this.podium.dispose(); this.podium = this.director.podium = null; } this.cine(null); }
}
