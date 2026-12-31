// Sound effects, all made on the fly with Web Audio (no sound files to load, so
// they work on GitHub Pages and offline). Browsers only allow sound after a click
// on the page, so unlock() is called from the first click.
export class Sfx {
  constructor() { this.on = true; this.vol = 0.7; this.low = 1; this.last = new Map(); }

  unlock() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.on ? this.vol : 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8;
    this.out.connect(lim).connect(c.destination);
    // two seconds of noise to carve everything else out of
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; d[i] = w * 0.5 + b * 4; }
    // the rolling rumble and the crowd run all the time; their volume follows the race
    this.roll = this.loop('bandpass', 190, 0.7);
    this.hiss = this.loop('bandpass', 1500, 0.9);
    this.crowd = this.loop('bandpass', 850, 0.6);
    this.crowd2 = this.loop('bandpass', 1750, 1.2);
    this.rainy = this.loop('highpass', 2400, 0.4);
  }
  set(on, vol) { this.on = on; this.vol = vol; this.level(0.05); }
  duck(on) { this.low = on ? 0.5 : 1; this.level(on ? 0.06 : 0.3); }
  level(t) { if (this.out) this.out.gain.setTargetAtTime(this.on ? this.vol * this.low : 0, this.ctx.currentTime, t); }

  loop(type, f, q) {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
    s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 1.5);
    return { g: g.gain, f: fl.frequency };
  }
  limited(key, sec) { const n = performance.now(); if ((this.last.get(key) || 0) > n) return true; this.last.set(key, n + sec * 1000); return false; }

  tone(f, dur, { type = 'sine', vol = 0.2, to = f, at = 0, attack = 0.004 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  burst(dur, { f = 1000, to = f, q = 0.8, type = 'bandpass', vol = 0.3, at = 0, attack = 0.005 } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t); if (to !== f) fl.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(fl).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  // called every frame: how fast the pack is rolling, and how excited the crowd is
  race(speed, excite) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, k = Math.min(1, speed / 16);
    this.roll.g.setTargetAtTime(k * 0.34, t, 0.12); this.roll.f.setTargetAtTime(110 + k * 230, t, 0.12);
    this.hiss.g.setTargetAtTime(k * k * 0.05, t, 0.12);
    this.crowd.g.setTargetAtTime(excite * 0.13, t, 0.35); this.crowd2.g.setTargetAtTime(excite * 0.05, t, 0.35);
  }

  // rain on the roof
  rain(on) { if (this.ctx && on !== this.raining) { this.raining = on; this.rainy.g.setTargetAtTime(on ? 0.045 : 0, this.ctx.currentTime, 0.8); } }

  play(name, a) {
    if (!this.ctx || !this.on) return;
    const S = SOUNDS[name]; if (!S || this.limited(name, S.gap || 0.05)) return;
    S.run(this, a);
  }
}

const R = Math.random;
const SOUNDS = {
  clack: { gap: 0.045, run: (s) => { const f = 2200 + R() * 1500; s.tone(f, 0.05, { vol: 0.09 }); s.tone(f * 1.52, 0.035, { vol: 0.05 }); } }, // glass on glass
  beep: { run: (s, f) => s.tone(f || 440, 0.16, { type: 'triangle', vol: 0.2 }) },
  go: { run: (s) => { s.tone(880, 0.45, { type: 'square', vol: 0.12 }); s.tone(1320, 0.45, { type: 'triangle', vol: 0.12 }); SOUNDS.cheer.run(s, 0.6); } },
  cheer: { gap: 0.6, run: (s, k = 1) => { for (const [f, v] of [[700, 0.26], [1200, 0.2], [2300, 0.09]]) s.burst(1.7 + R() * 0.8, { f, to: f * 0.85, vol: v * k, attack: 0.25 }); for (let i = 0; i < 5; i++) s.tone(520 + R() * 700, 0.35, { type: 'sawtooth', vol: 0.018 * k, to: 700 + R() * 900, at: R() * 0.7, attack: 0.05 }); if (R() < 0.5) s.tone(1500, 0.5, { vol: 0.05 * k, to: 2700, at: 0.4 + R() * 0.4 }); } },
  ooh: { gap: 2, run: (s) => { for (const f of [330, 415, 500]) s.tone(f * (0.95 + R() * 0.1), 0.9, { type: 'triangle', vol: 0.05, to: f * 0.7, attack: 0.12 }); s.burst(0.9, { f: 600, to: 380, vol: 0.18, attack: 0.15 }); } },
  boost: { gap: 0.1, run: (s) => { s.burst(0.6, { f: 500, to: 3200, vol: 0.2 }); s.tone(180, 0.5, { type: 'sawtooth', vol: 0.06, to: 620 }); } },
  puff: { gap: 0.12, run: (s) => { s.burst(0.5, { f: 3800, to: 900, vol: 0.16, attack: 0.05 }); s.tone(900, 0.12, { vol: 0.08, to: 1500 }); } },
  power: { gap: 0.1, run: (s) => { s.tone(420, 0.28, { type: 'square', vol: 0.06, to: 1250 }); s.burst(0.35, { f: 1500, to: 400, vol: 0.18 }); } },
  freeze: { run: (s) => { for (let i = 0; i < 6; i++) s.tone(2600 + R() * 2600, 0.25, { vol: 0.05, at: i * 0.04 }); } },
  boom: { gap: 0.08, run: (s) => { s.tone(150, 0.5, { vol: 0.6, to: 34 }); s.burst(0.55, { type: 'lowpass', f: 1800, to: 120, vol: 0.55 }); } },
  stomp: { gap: 0.1, run: (s) => { s.tone(95, 0.3, { vol: 0.6, to: 38 }); s.burst(0.16, { type: 'lowpass', f: 900, to: 200, vol: 0.4 }); s.tone(300, 0.2, { type: 'square', vol: 0.05, to: 90, at: 0.04 }); } },
  plop: { run: (s) => { s.tone(260, 0.16, { vol: 0.35, to: 900 }); s.burst(0.35, { f: 1400, to: 500, vol: 0.2, at: 0.07 }); } },
  boing: { gap: 0.1, run: (s) => { s.tone(170, 0.42, { type: 'triangle', vol: 0.26, to: 560 }); s.tone(340, 0.3, { vol: 0.09, to: 900, at: 0.03 }); } },
  whoosh: { gap: 0.1, run: (s) => s.burst(0.75, { f: 350, to: 2700, q: 1.6, vol: 0.28, attack: 0.12 }) },
  drain: { gap: 0.4, run: (s) => { s.burst(1.2, { f: 900, to: 220, q: 3, vol: 0.3, attack: 0.1 }); s.tone(420, 1, { vol: 0.07, to: 110 }); } },
  scratch: { gap: 0.3, run: (s) => { s.burst(0.13, { f: 900, to: 3200, q: 4, vol: 0.35 }); s.burst(0.17, { f: 3000, to: 700, q: 4, vol: 0.35, at: 0.14 }); } },
  clang: { gap: 0.15, run: (s) => { for (const f of [310, 467, 733, 1180]) s.tone(f, 0.55, { type: 'triangle', vol: 0.09 }); s.tone(90, 0.25, { vol: 0.35, to: 45 }); } },
  steam: { gap: 0.25, run: (s) => s.burst(0.75, { type: 'highpass', f: 2200, vol: 0.17, attack: 0.04 }) },
  thunder: { gap: 0.3, run: (s) => { s.burst(0.09, { type: 'highpass', f: 3000, vol: 0.4 }); s.burst(1.3, { type: 'lowpass', f: 700, to: 70, vol: 0.5, at: 0.05 }); } },
  slip: { gap: 0.15, run: (s) => { s.tone(1500, 0.4, { vol: 0.13, to: 320 }); s.tone(300, 0.1, { type: 'square', vol: 0.05, at: 0.36 }); } },
  cash: { gap: 0.2, run: (s) => { s.burst(0.09, { f: 5200, vol: 0.2 }); for (const [f, at] of [[1568, 0.06], [2093, 0.13], [2637, 0.2]]) s.tone(f, 0.3, { type: 'triangle', vol: 0.11, at }); } },
  splash: { gap: 0.15, run: (s) => { s.burst(0.6, { f: 1900, to: 420, q: 0.6, vol: 0.32, attack: 0.02 }); s.tone(200, 0.18, { vol: 0.2, to: 520 }); } },
  shield: { run: (s) => { s.tone(760, 0.4, { vol: 0.13 }); s.tone(1140, 0.5, { vol: 0.1, at: 0.05 }); } },
  coin: { gap: 0.07, run: (s) => { s.tone(988, 0.08, { type: 'square', vol: 0.06 }); s.tone(1319, 0.32, { type: 'square', vol: 0.06, at: 0.08 }); } },
  slowmo: { gap: 1, run: (s) => { s.tone(420, 1.5, { type: 'sawtooth', vol: 0.07, to: 62 }); s.burst(1.6, { f: 1800, to: 160, q: 1.2, vol: 0.3, attack: 0.05 }); } },
  lock: { gap: 0.1, run: (s) => { s.burst(0.05, { f: 900, q: 2, vol: 0.55 }); s.burst(0.07, { f: 380, q: 2, vol: 0.7, at: 0.09 }); s.tone(330, 0.16, { type: 'triangle', vol: 0.12, at: 0.1, to: 660 }); } },
  shutter: { gap: 0.3, run: (s) => { s.burst(0.05, { type: 'highpass', f: 3400, vol: 0.5 }); s.burst(0.07, { f: 1700, vol: 0.4, at: 0.09 }); s.tone(2600, 0.5, { vol: 0.03, to: 5200, at: 0.12 }); } },
  drumroll: { gap: 1, run: (s) => { for (let i = 0; i < 46; i++) s.burst(0.06, { f: 260 + R() * 90, q: 1.1, vol: 0.12 + i * 0.006, at: i * 0.044 }); s.burst(1.1, { type: 'highpass', f: 5200, vol: 0.2, at: 2.05 }); s.tone(110, 0.4, { vol: 0.4, to: 48, at: 2.05 }); } },
  tick: { gap: 0.2, run: (s) => s.tone(1100, 0.05, { type: 'square', vol: 0.05 }) },
  pop: { gap: 0.05, run: (s) => s.tone(520, 0.09, { vol: 0.14, to: 880 }) },
  fanfare: { gap: 1, run: (s) => { [523, 659, 784, 1046].forEach((f, i) => { s.tone(f, 0.32, { type: 'square', vol: 0.07, at: i * 0.13 }); s.tone(f / 2, 0.32, { type: 'triangle', vol: 0.1, at: i * 0.13 }); }); SOUNDS.cheer.run(s, 1.2); } },
  firework: { gap: 0.12, run: (s) => { const at = 0.35 + R() * 0.2; s.tone(500, at, { vol: 0.04, to: 1900 + R() * 700 }); s.tone(120, 0.45, { vol: 0.35, to: 40, at }); s.burst(0.5, { type: 'lowpass', f: 2600, to: 200, vol: 0.32, at }); for (let i = 0; i < 9; i++) s.burst(0.05, { f: 4000 + R() * 3000, vol: 0.1, at: at + 0.25 + R() * 0.7 }); } },
};
