// Modular track generator.
// A track is built from "modules" (hairpin, split, bridge, whirlpool, jump...)
// laid down by a turtle that descends a hill. The track is a channel dug into
// the hillside: a curved U-shaped trough, like Jelle's Sand Marble Rally.
// The result is sampled every DS units along the centreline; the physics and
// the renderer both work from those samples.

export const DS = 0.5;          // sample spacing along the track
export const BASE_HW = 2.6;     // half width of a normal section
export const MARBLE_R = 0.45;
export const START_S = 12;      // where the start gate stands; the grid lines up behind it
export const GRID_COLS = 4;      // marbles per grid row

export const THEMES = {
  meadow: {
    name: 'Meadow Run', sky: 0x8fd3ff, horizon: 0xdff4ff, fog: [60, 260],
    ground: [0x4f9a35, 0x7cc04f, 0x3b7a28], rockColor: 0x8a8f86,
    floor: 0xcf9e66, wall: 0x7b4a24, rail: 0xffffff, accent: 0xff4d6d,
    slow: { name: 'Mud Pit', color: 0x5b3a1e, mu: 0.33 }, fast: { name: 'Speed Strip', color: 0x2ad1ff },
    decor: 'trees', water: 0x3fa7d6, muScale: 1, sun: 0xfff2d6,
  },
  desert: {
    name: 'Desert Canyon', sky: 0xf2b872, horizon: 0xffe2b0, fog: [50, 240],
    ground: [0xd9a15f, 0xe8bd7c, 0xb87a3e], rockColor: 0xa85a32,
    floor: 0xe7c48f, wall: 0xa0522d, rail: 0xfff1d6, accent: 0x2ec4b6,
    slow: { name: 'Sand Trap', color: 0xf3d79b, mu: 0.36 }, fast: { name: 'Tailwind', color: 0xff6b35 },
    decor: 'cacti', water: null, muScale: 1.05, sun: 0xffe0b0,
  },
  snow: {
    name: 'Frozen Peaks', sky: 0xbcdcff, horizon: 0xf1f7ff, fog: [45, 220],
    ground: [0xf4f8ff, 0xffffff, 0xd5e4f5], rockColor: 0x6d7f93,
    floor: 0xb4dcf7, wall: 0x2f5f94, rail: 0xffffff, accent: 0xff3b6b,
    slow: { name: 'Snowdrift', color: 0xffffff, mu: 0.3 }, fast: { name: 'Black Ice', color: 0x6fc9ff },
    decor: 'pines', water: null, muScale: 0.65, sun: 0xffffff,
  },
  lava: {
    name: 'Volcano Dash', sky: 0x2b0c10, horizon: 0x7a2412, fog: [35, 200],
    ground: [0x2e2626, 0x3d3232, 0x1c1717], rockColor: 0x2a2020,
    floor: 0x46464f, wall: 0x1e1e24, rail: 0xff7a2a, accent: 0xffb000,
    slow: { name: 'Ash Bog', color: 0x77706b, mu: 0.34 }, fast: { name: 'Lava Vent', color: 0xff5a00 },
    decor: 'lavarocks', water: 0xff4a00, muScale: 1, sun: 0xffb27a,
  },
  moon: {
    name: 'Moon Base', sky: 0x02030a, horizon: 0x0b1030, fog: [120, 420],
    ground: [0x85858b, 0x9c9ca2, 0x5e5e66], rockColor: 0x4a4a52,
    floor: 0xb3b3b8, wall: 0x50505a, rail: 0xdfe6ff, accent: 0x4dd2ff,
    slow: { name: 'Moon Dust', color: 0x8d8d92, mu: 0.32 }, fast: { name: 'Rocket Strip', color: 0x4dd2ff },
    decor: 'moon', water: null, muScale: 0.9, sun: 0xffffff, gravity: 0.38, stars: true,
  },
  castle: {
    name: 'Castle Siege', sky: 0x7fb2e6, horizon: 0xd8e6f2, fog: [60, 260],
    ground: [0x5c8f3a, 0x77a64a, 0x456e2b], rockColor: 0x8a8580,
    floor: 0xb9ab95, wall: 0x6f6658, rail: 0xe8d9a8, accent: 0xc0392b,
    slow: { name: 'Moat Mud', color: 0x4e3b25, mu: 0.33 }, fast: { name: 'Royal Carpet', color: 0xd4202c },
    decor: 'castle', water: 0x3d6f8f, muScale: 1, sun: 0xffecc9,
  },
  candy: {
    name: 'Candy Land', sky: 0xffb3dd, horizon: 0xfff0f8, fog: [60, 260],
    ground: [0x9be8b0, 0xc8f5d0, 0x7ed99a], rockColor: 0xff9fcf,
    floor: 0xffe1b5, wall: 0xff6fae, rail: 0xffffff, accent: 0x7b4dff,
    slow: { name: 'Syrup Swamp', color: 0x9b4a1f, mu: 0.36 }, fast: { name: 'Sugar Rush', color: 0xff3dbe },
    decor: 'candy', water: 0xff8fd0, muScale: 0.95, sun: 0xfff3fa,
  },
  neon: {
    name: 'Neon City', sky: 0x090018, horizon: 0x3a0a5c, fog: [60, 300],
    ground: [0x140a2a, 0x1c0f3a, 0x0c0620], rockColor: 0x2a1d4a,
    floor: 0x2b2440, wall: 0x14102a, rail: 0x3de1ff, accent: 0xff3dbe,
    slow: { name: 'Static Field', color: 0x5a3a8a, mu: 0.32 }, fast: { name: 'Hyperlane', color: 0x3de1ff },
    decor: 'neon', water: null, muScale: 0.9, sun: 0xb9a6ff, stars: true, glow: true,
  },
  nye: {
    name: "New Year's Eve", sky: 0x060a24, horizon: 0x2c2560, fog: [70, 330],
    ground: [0x26304f, 0x313c61, 0x1a2140], rockColor: 0x39406b,
    floor: 0xe6d6a4, wall: 0x6a5a86, rail: 0xffd23f, accent: 0xffd23f,
    slow: { name: 'Spilled Champagne', color: 0xe0b64f, mu: 0.33 }, fast: { name: 'Sparkler Strip', color: 0xffd23f },
    decor: 'nye', water: 0x12305e, muScale: 0.95, sun: 0xc9d2ff, sunI: 1.5, hemiI: 1.0, stars: true, rocks: false,
  },
  party: {
    name: 'House Party', sky: 0x1a0b33, horizon: 0x6b2a6f, fog: [80, 340],
    ground: [0x9a6236, 0xaf7443, 0x7d4c28], rockColor: 0x7d4c28,
    floor: 0xf3ead8, wall: 0xc9b79a, rail: 0xff3d7f, accent: 0x3de1ff,
    slow: { name: 'Beer Spill', color: 0xd9962a, mu: 0.34 }, fast: { name: 'Dance Floor', color: 0xff3dbe },
    decor: 'party', water: null, muScale: 0.95, sun: 0xffe3c4, sunI: 1.9, hemiI: 1.2, rocks: false,
  },
  beach: {
    name: 'Beach Day', sky: 0x4fb7f0, horizon: 0xe3f7ff, fog: [80, 330],
    ground: [0xf0d9a0, 0xf7e6b8, 0xdcbf82], rockColor: 0xb59a78,
    floor: 0xe2bd7c, wall: 0xb98a4c, rail: 0xffffff, accent: 0xff6b4a,
    slow: { name: 'Wet Sand', color: 0x9b7746, mu: 0.35 }, fast: { name: 'Boardwalk Dash', color: 0x20c7c1 },
    decor: 'beach', water: 0x23b5d3, muScale: 1, sun: 0xfff4da,
  },
  casino: {
    name: 'Casino Royale', sky: 0x16040f, horizon: 0x5a1230, fog: [80, 330],
    ground: [0x0f6b3d, 0x128049, 0x0a5230], rockColor: 0x0a5230,
    floor: 0xd8b36a, wall: 0x7a1424, rail: 0xffd23f, accent: 0xe8152f,
    slow: { name: 'Sticky Carpet', color: 0x5d0f2c, mu: 0.33 }, fast: { name: 'High Roller Strip', color: 0xffd23f },
    decor: 'casino', water: null, muScale: 0.95, sun: 0xffe2b0, sunI: 1.9, hemiI: 1.1, rocks: false,
  },
  graveyard: {
    name: 'Haunted Graveyard', sky: 0x0b1020, horizon: 0x3c4a5e, fog: [28, 165],
    ground: [0x2f3b2c, 0x3c4a35, 0x222b22], rockColor: 0x565c63,
    floor: 0x7d6f60, wall: 0x3d342c, rail: 0x9be86b, accent: 0xff7a1a,
    slow: { name: 'Grave Mud', color: 0x33271d, mu: 0.35 }, fast: { name: 'Ghost Trail', color: 0x7dffb0 },
    decor: 'graveyard', water: null, muScale: 1, sun: 0xb8cbff, sunI: 1.5, hemiI: 0.95, stars: true,
  },
  dino: {
    name: 'Dino Jungle', sky: 0x7fcfc0, horizon: 0xe6f5cf, fog: [50, 230],
    ground: [0x3f7d2c, 0x5a9a3a, 0x2c5f22], rockColor: 0x6e6a58,
    floor: 0xb98d5a, wall: 0x6b4526, rail: 0xf4ead0, accent: 0xff7a1a,
    slow: { name: 'Tar Pit', color: 0x1d1a1a, mu: 0.36 }, fast: { name: 'Stampede Strip', color: 0xffa51f },
    decor: 'dino', water: 0x3c9a8a, muScale: 1, sun: 0xfff0c4,
  },
  outback: {
    name: 'Outback', sky: 0x3f9be8, horizon: 0xffdcae, fog: [70, 310],
    ground: [0xb9532a, 0xcb6a3a, 0x9a3f1e], rockColor: 0x8a3a1c,
    floor: 0xd98a55, wall: 0x8a3c1e, rail: 0xf4e3c1, accent: 0x1f8a4c,
    slow: { name: 'Bulldust', color: 0xe0a374, mu: 0.36 }, fast: { name: 'Road Train Lane', color: 0xffe14d },
    decor: 'outback', water: null, muScale: 1.03, sun: 0xffe6bf,
  },
};
export const THEME_KEYS = Object.keys(THEMES);

export function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const D2R = Math.PI / 180;

// ---------------- channel profile ----------------
// Cross-section of the dug channel: a flat-ish bottom that curves up into
// sandy walls, a rounded lip, then the hillside. `a` is |u| from the centre.
export const WALL_H = 0.95;   // wall height at the edge of the running surface (u = hw)
export const LIP_W = 1.5;     // width of the rounded lip outside the running surface
export const LIP_H = 1.15;    // lip crest height
export const TRI_AT = 0.36;   // where the ridges sit in a three-lane stretch, as a share of the half width

export function surfH(sm, u) {
  const a = Math.abs(u), hw = sm.hw, keep = (1 - (sm.flat || 0)) * (1 + (sm.deep || 0));
  const f = hw * 0.36;
  let h = 0;
  if (a > f) { const t = Math.min(1.15, (a - f) / (hw - f)); h = WALL_H * t * t * keep; }
  if (sm.div > 0.02) {
    const w = sm.div + 0.7;
    if (a < w) { const t = 1 - (a / w) * (a / w); h = Math.max(h, 1.2 * t * Math.min(1, sm.div / 0.5)); }
  }
  // two low ridges make three lanes
  if (sm.tri > 0.02) { const d = Math.abs(a - hw * TRI_AT); if (d < 0.62) { const k = d / 0.62; h = Math.max(h, 1.05 * (1 - k * k) * Math.min(1, sm.tri * 1.4)); } }
  // a round bowl sunk into the floor (the whirlpool)
  if (sm.bowlR) { const v = u - (sm.bowlU || 0), q = (sm.bowlD * sm.bowlD + v * v) / (sm.bowlR * sm.bowlR); if (q < 1) h -= sm.bowlH * (1 - q); }
  return h + (sm.ramp || 0);
}

export function surfSlope(sm, u) {
  const e = 0.02;
  return (surfH(sm, u + e) - surfH(sm, u - e)) / (2 * e);
}

// render profile, including the lip beyond the running surface
export function renderH(sm, u) {
  const a = Math.abs(u), hw = sm.hw;
  if (a <= hw) return surfH(sm, u);
  const keep = (1 - (sm.flat || 0)) * (1 + (sm.deep || 0));
  const t = Math.min(1, (a - hw) / LIP_W);
  const rise = Math.sin(Math.min(1, t * 1.6) * Math.PI / 2); // round over the crest
  const fall = t > 0.62 ? (t - 0.62) / 0.38 : 0;
  return (WALL_H + (LIP_H - WALL_H) * rise - 0.25 * fall * fall) * keep + (sm.ramp || 0) * (1 - t);
}

// ---------------- modules ----------------
// A module returns pieces (len, turn in degrees, slope in degrees, optional
// width/divider profiles) and features positioned in module-local distance.
// `dir` (+1 left / -1 right) is chosen by the generator so the track never runs
// into itself.

const MODULES = {
  sweeper: { label: 'Sweeping Bend', make(r, dir) {
    const a = 70 + r() * 60, R = 13 + r() * 7;
    return { pieces: [{ len: R * a * D2R, turn: a * dir, slope: 6 + r() * 2 }] };
  } },
  hairpin: { label: 'Hairpin', make(r, dir) {
    const R = 9 + r() * 2;
    return { pieces: [{ len: 4, turn: 0, slope: 5 }, { len: R * 175 * D2R, turn: 175 * dir, slope: 6.5 }, { len: 5, turn: 0, slope: 6 }] };
  } },
  chicane: { label: 'Chicane', make(r, dir) {
    const a = 45 + r() * 15, R = 9 + r() * 2;
    return { pieces: [{ len: R * a * D2R, turn: a * dir, slope: 7 }, { len: R * a * 2 * D2R, turn: -2 * a * dir, slope: 7 }, { len: R * a * D2R, turn: a * dir, slope: 7 }] };
  } },
  spiral: { label: 'Spiral', make(r, dir) {
    const a = 210 + r() * 40, R = 11.5;
    return { pieces: [{ len: R * a * D2R, turn: a * dir, slope: 8.5 }] };
  } },
  split: { label: 'The Split', make(r, dir) {
    const len = 46, W = 4.5;
    const hw = (s) => BASE_HW + (W - BASE_HW) * smooth01((s - 1) / 8) * (1 - smooth01((s - 37) / 8));
    const div = (s) => 1.15 * smooth01((s - 6) / 7) * (1 - smooth01((s - 32) / 7));
    const f = { bumps: [], zones: [], pegs: [], split: [{ s0: 6, s1: 39 }] };
    // two lanes with different flavours; the coin decides which side gets which
    const side = r() < 0.5 ? 1 : -1; // +1 = left lane gets the rough option
    const rough = r() < 0.5 ? 'humps' : 'pegs';
    if (rough === 'humps') for (const s of [15, 20, 25, 30]) f.bumps.push({ s, u0: side > 0 ? 0 : -9, u1: side > 0 ? 9 : 0 });
    else for (let s = 14, k = 0; s < 31; s += 1.7, k++) for (const u of (k % 2 ? [2.85] : [1.3, 4.6])) f.pegs.push({ s, u: u * side, r: 0.2 });
    // the other lane: a slow patch followed by a speed strip (risk then reward)
    f.zones.push({ s0: 13, s1: 21, type: 'slow', u0: side > 0 ? -9 : 0, u1: side > 0 ? 0 : 9 });
    f.zones.push({ s0: 24, s1: 31, type: 'fast', u0: side > 0 ? -9 : 0, u1: side > 0 ? 0 : 9 });
    return { pieces: [{ len, turn: r() * 35 * dir, slope: 7.5, hw, div }], feats: f };
  } },
  bridge: { label: 'Rickety Bridge', make(r, dir) {
    const len = 36, BH = 1.55;
    const hw = (s) => BASE_HW + (BH - BASE_HW) * smooth01((s - 3) / 3) * (1 - smooth01((s - 30) / 3));
    // the channel flattens out as it reaches the planks, then curves back after
    const flat = (s) => smooth01((s - 2) / 4) * (1 - smooth01((s - 30) / 4));
    return { pieces: [{ len, turn: r() * 14 * dir, slope: 3.5, hw, flat, bridge: [7, 29] }], feats: { bridges: [{ s0: 7, s1: 29 }] } };
  } },
  sandtrap: { label: 'Trap', make(r) {
    // a clear strip down one side for anybody who finds it
    const side = r() < 0.5 ? 1 : -1;
    return { pieces: [{ len: 28, turn: 0, slope: 8.5, hw: (s) => BASE_HW + 1 * smooth01(s / 6) * (1 - smooth01((s - 21) / 6)) }], feats: { zones: [{ s0: 6, s1: 19, type: 'slow', u0: side > 0 ? -9 : -0.9, u1: side > 0 ? 0.9 : 9 }] } };
  } },
  humps: { label: 'Speed Humps', make() {
    return { pieces: [{ len: 26, turn: 0, slope: 9 }], feats: { bumps: [6, 11, 16, 21].map((s) => ({ s })) } };
  } },
  jump: { label: 'Big Air', make() {
    return {
      pieces: [{ len: 32, turn: 0, slope: 9, gap: [21, 24.5] }],
      feats: { zones: [{ s0: 8, s1: 18, type: 'fast' }], jumps: [{ s: 21, gap0: 21, gap1: 24.5 }] },
    };
  } },
  gates: { label: 'Sweeper Alley', make(r, dir) {
    const g = [];
    for (const s of [8, 15, 22]) g.push({ s, w: 1.2, d: 0.55, speed: 1.1 + r() * 0.8, phase: r() * 6.28 });
    return { pieces: [{ len: 31, turn: r() * 18 * dir, slope: 7.5, hw: (s) => BASE_HW + 1.7 * smooth01(s / 6) * (1 - smooth01((s - 24) / 6)), flat: (s) => 0.6 * smooth01(s / 6) * (1 - smooth01((s - 24) / 6)) }], feats: { gates: g } };
  } },
  plunge: { label: 'The Plunge', make() {
    return { pieces: [{ len: 5, turn: 0, slope: 6 }, { len: 14, turn: 0, slope: 21 }, { len: 8, turn: 0, slope: 4 }] };
  } },
  chute: { label: 'Chute', make(r, dir) {
    return { pieces: [{ len: 30, turn: r() * 22 * dir, slope: 10 }], feats: { zones: [{ s0: 5, s1: 25, type: 'fast' }] } };
  } },
};

// ---------- wackier modules ----------
Object.assign(MODULES, {
  waves: { label: 'Rolling Waves', make(r, dir) {
    // a run of humps: down, up, down, up… marbles slow on every rise
    const pieces = [];
    for (let k = 0; k < 4; k++) pieces.push({ len: 9, turn: (r() - 0.5) * 8, slope: 15 }, { len: 6, turn: 0, slope: -6 });
    pieces.push({ len: 6, turn: 0, slope: 8 });
    return { pieces };
  } },
  windmill: { label: 'The Windmill', make(r, dir) {
    // a big spinning bar right across the channel
    const w = [{ s: 14, len: BASE_HW - 0.5, omega: (1.3 + r() * 0.6) * (r() < 0.5 ? 1 : -1), phase: r() * 6.28 }, { s: 26, len: BASE_HW - 0.5, omega: (1.0 + r() * 0.6) * (r() < 0.5 ? 1 : -1), phase: r() * 6.28 }];
    // wider than the bar is long, so there's room to slip round the ends
    return { pieces: [{ len: 36, turn: r() * 10 * dir, slope: 8, hw: (s) => BASE_HW + 2.3 * smooth01((s - 1) / 8) * (1 - smooth01((s - 29) / 7)), flat: (s) => 0.85 * smooth01((s - 1) / 8) * (1 - smooth01((s - 29) / 7)) }], feats: { windmills: w } };
  } },
  portal: { label: 'Portal Shortcut', make(r, dir) {
    // one half of the channel has a portal that jumps marbles 24 m ahead
    const side = r() < 0.5 ? 1 : -1;
    const u0 = side > 0 ? 0.2 : -9, u1 = side > 0 ? 9 : -0.2;
    return {
      pieces: [{ len: 40, turn: r() * 20 * dir, slope: 7 }],
      feats: { portals: [{ sIn: 8, sOut: 32, u0, u1, side }], zones: [{ s0: 3, s1: 7.5, type: 'slow', u0, u1 }] },
    };
  } },
  tramps: { label: 'Bounce Pads', make(r, dir) {
    // trampolines launch marbles high over the pegs between them
    const pegs = [];
    for (const s of [12, 14.4]) for (const u of [-1.6, 0, 1.6]) pegs.push({ s: s + (r() - 0.5) * 0.3, u, r: 0.2 });
    return {
      pieces: [{ len: 32, turn: r() * 12 * dir, slope: 8 }],
      feats: { tramps: [{ s: 8 }, { s: 21 }], pegs },
    };
  } },
  slalom: { label: 'Slalom', make(r, dir) {
    const R = 8.5, a = 38;
    const pieces = [];
    for (let k = 0; k < 4; k++) pieces.push({ len: R * a * D2R * (k === 0 ? 1 : 2), turn: (k % 2 ? -1 : 1) * dir * a * (k === 0 ? 1 : 2), slope: 7.5 });
    pieces.push({ len: R * a * D2R, turn: dir * a, slope: 7 });
    return { pieces };
  } },
});

// ---------- party modules ----------
// Several of these take hold of a marble for a moment (a pipe, a cannon, a cup…);
// js/host/sim.js moves held marbles along a script and then lets them go.
//
// Anything that holds a marble up sits on one side of a wide stretch (`side`: +1
// left, -1 right) and leaves the other side open, so there's always a way past.
// A `rail` keeps the two apart; `planks` carry the open lane over a gap.
const sideOf = (r) => (r() < 0.5 ? 1 : -1);
const flatten = (k, a, b, c, d) => (s) => k * smooth01((s - a) / (b - a)) * (1 - smooth01((s - c) / (d - c)));
const lane = (side, a, b) => (side > 0 ? { u0: a, u1: b } : { u0: -b, u1: -a }); // a..b metres towards `side`
const widen = (W, a, b, c, d) => (s) => BASE_HW + (W - BASE_HW) * smooth01((s - a) / (b - a)) * (1 - smooth01((s - c) / (d - c)));
Object.assign(MODULES, {
  pipes: { label: 'Mystery Pipes', make(r) {
    // three pipes: one quick, one slow, one spits you out behind. Shuffled per track.
    const kinds = ['fast', 'slow', 'back'];
    shuffle(kinds, r); const side = sideOf(r);
    return {
      pieces: [{ len: 52, turn: 0, slope: 6.5, hw: widen(6, 1, 10, 40, 50), flat: flatten(0.75, 2, 10, 38, 48) }],
      feats: { pipes: [{ sIn: 16, sOut: 37, sBack: 6, side, us: [4.7, 2.6, 0.5].map((u) => u * side), kinds }], rails: [{ s0: 16, s1: 37, side, u: -0.5 }], nopick: [{ s0: 2, s1: 44 }] },
    };
  } },
  cannon: { label: 'The Cannon', make(r) {
    // fly over the canyon, or take the plank bridge beside it
    const side = sideOf(r);
    return {
      pieces: [{ len: 54, turn: 0, slope: 6, gap: [14, 34], noRamp: true, hw: widen(4.8, 1, 8, 40, 51), flat: flatten(1, 6, 13, 35, 42) }],
      feats: { cannons: [{ sIn: 9, sOut: 38, gap0: 14, gap1: 34, side, u: side * 2.4 }], planks: [{ s0: 14, s1: 34, side: -side, a: 0.1, b: 4.8 }], rails: [{ s0: 12, s1: 34, side, u: -0.1 }], nopick: [{ s0: 3, s1: 46 }] },
    };
  } },
  stompers: { label: 'The Stompers', make(r, dir) {
    const st = [];
    [8, 16, 24].forEach((s, k) => st.push({ s, u: (k % 2 ? -1 : 1) * dir * 1.75, w: 3.1, d: 1.8, period: 2.5 + r() * 0.5, phase: r() * 3 }));
    return { pieces: [{ len: 34, turn: r() * 8 * dir, slope: 7.5, hw: widen(3.9, 0, 6, 27, 33), flat: flatten(0.6, 0, 6, 27, 33) }], feats: { stompers: st, nopick: [{ s0: 6, s1: 26 }] } };
  } },
  cups: { label: 'Cup Pong', make(r) {
    // a launch ramp, then a rack of six giant cups to clear. Or roll round the outside
    const side = sideOf(r), c = side * 3.05, cups = [{ ds: 9, u: c }, { ds: 11, u: c + 1.02 }, { ds: 11, u: c - 1.02 }, { ds: 13, u: c + 2.04 }, { ds: 13, u: c }, { ds: 13, u: c - 2.04 }];
    return {
      pieces: [{ len: 48, turn: 0, slope: 6.5, hw: widen(6.1, 1, 9, 32, 45), flat: flatten(0.75, 2, 9, 32, 44) }],
      feats: { cuppong: [{ s: 11, sOut: 31, side, u: c, cups }], rails: [{ s0: 11, s1: 27, side, u: 0 }], zones: [{ s0: 5, s1: 10, type: 'fast', ...lane(side, 0.2, 9) }], nopick: [{ s0: 2, s1: 36 }] },
    };
  } },
  whirl: { label: 'The Whirlpool', make(r) {
    const side = sideOf(r), u = side * 3.1;
    return {
      pieces: [{ len: 42, turn: 0, slope: 5, hw: widen(7.3, 0, 8, 19, 32), flat: flatten(0.85, 0, 8, 20, 32), bowl: { s: 13.5, R: 3.6, h: 1.8, u } }],
      feats: { whirls: [{ sc: 13.5, R: 3.6, u, side, sOut: 27, dir: r() < 0.5 ? 1 : -1 }], nopick: [{ s0: 2, s1: 30 }] },
    };
  } },
  drawbridge: { label: 'The Drawbridge', make(r) {
    // the drawbridge is the quick way when it's down; the muddy planks are always open
    const side = sideOf(r);
    return {
      pieces: [{ len: 37, turn: 0, slope: 6, gap: [17, 23], noRamp: true, hw: widen(4.7, 2, 10, 26, 36), flat: flatten(1, 8, 16, 24, 31) }],
      feats: { drawbridges: [{ s: 17, gap0: 17, gap1: 23, side, period: 8, phase: r() * 8 }], planks: [{ s0: 17, s1: 23, side: -side, a: 0.1, b: 4.7 }], rails: [{ s0: 16.8, s1: 23, side, u: -0.1 }], zones: [{ s0: 11, s1: 15.5, type: 'slow', ...lane(-side, 0.4, 9) }], nopick: [{ s0: 10, s1: 26 }] },
    };
  } },
  belts: { label: 'Conveyor Belts', make(r, dir) {
    // two lanes, one pushing on and one dragging back; they swap over half way
    const L = [0.08, 9], R = [-9, -0.08], a = dir > 0;
    return {
      pieces: [{ len: 36, turn: r() * 10 * dir, slope: 7 }],
      feats: { belts: [
        { s0: 5, s1: 16, u0: (a ? L : R)[0], u1: (a ? L : R)[1], dir: 1 }, { s0: 5, s1: 16, u0: (a ? R : L)[0], u1: (a ? R : L)[1], dir: -1 },
        { s0: 19, s1: 30, u0: (a ? R : L)[0], u1: (a ? R : L)[1], dir: 1 }, { s0: 19, s1: 30, u0: (a ? L : R)[0], u1: (a ? L : R)[1], dir: -1 },
      ] },
    };
  } },
  wreckers: { label: 'Wrecking Balls', make(r, dir) {
    const w = [];
    for (const s of [8, 16, 24]) w.push({ s, L: 5.2, amp: 0.6, speed: 1.7 + r() * 0.5, phase: r() * 6.28, r: 0.85 });
    return { pieces: [{ len: 34, turn: r() * 8 * dir, slope: 7.5, hw: widen(4.6, 0, 6, 27, 33), flat: flatten(0.6, 0, 6, 27, 33) }], feats: { wreckers: w, nopick: [{ s0: 6, s1: 26 }] } };
  } },
  turntable: { label: 'DJ Turntable', make(r) {
    const side = sideOf(r);
    return {
      pieces: [{ len: 45, turn: 0, slope: 5, hw: widen(7.3, 0, 8, 20, 33), flat: flatten(1, 1, 8, 20, 32) }],
      feats: { decks: [{ sc: 13.5, R: 3.6, u: side * 3.2, side, sOut: 27, omega: (r() < 0.5 ? 1 : -1) * 4.4 }], nopick: [{ s0: 2, s1: 34 }] },
    };
  } },
  geysers: { label: 'Geyser Field', make(r, dir) {
    const v = [];
    [[7, 1.2], [10.5, -1], [14, 0.4], [18, -1.4], [21.5, 1.1], [25, -0.2]].forEach(([s, u]) => v.push({ s, u: u + (r() - 0.5) * 0.5, period: 2.8 + r() * 0.9, phase: r() * 4 }));
    return { pieces: [{ len: 33, turn: r() * 14 * dir, slope: 7.5 }], feats: { geysers: v, nopick: [{ s0: 5, s1: 27 }] } };
  } },
  fans: { label: 'Fan Alley', make(r, dir) {
    return {
      pieces: [{ len: 36, turn: r() * 6 * dir, slope: 7.5 }],
      feats: { fans: [9, 18, 27].map((s, k) => ({ s, side: (k % 2 ? -1 : 1) * dir, phase: r() * 6.28 })) },
    };
  } },
});

// ---------- more party modules ----------
Object.assign(MODULES, {
  tunnel: { label: 'Fun House Tunnel', make(r) {
    return { pieces: [{ len: 36, turn: 0, slope: 8 }], feats: { tunnels: [{ s0: 6, s1: 29, dir: r() < 0.5 ? 1 : -1, omega: 2.2 }], nopick: [{ s0: 4, s1: 31 }] } };
  } },
  sling: { label: 'The Slingshot', make(r) {
    const side = sideOf(r);
    return { pieces: [{ len: 52, turn: 0, slope: 6.5, hw: widen(5.4, 0, 8, 36, 49), flat: flatten(0.8, 1, 8, 34, 48) }], feats: { slings: [{ sIn: 11, sOut: 33, side, u: side * 2.65, W: 2.45, period: 2.3, phase: r() * 2.3 }], nopick: [{ s0: 4, s1: 42 }] } };
  } },
  trapdoors: { label: 'Trapdoors', make(r) {
    const d = [];
    [[11, 1.75], [16.5, -1.75], [22, 1.75], [27.5, -1.75]].forEach(([s, u]) => d.push({ s, u, w: 2.6, d: 2.6, period: 3.1 + r() * 0.6, phase: r() * 3, sBack: s - 6.5 }));
    return { pieces: [{ len: 37, turn: 0, slope: 7.5, hw: widen(3.9, 1, 8, 30, 36), flat: flatten(0.6, 1, 8, 30, 36) }], feats: { doors: d, nopick: [{ s0: 8, s1: 30 }] } };
  } },
  seesaw: { label: 'Seesaw Bridge', make() {
    const flat = (s) => smooth01((s - 3) / 5) * (1 - smooth01((s - 28) / 5));
    return { pieces: [{ len: 38, turn: 0, slope: 5.5, gap: [9, 25], noRamp: true, flat }], feats: { seesaws: [{ s: 17, gap0: 9, gap1: 25 }], nopick: [{ s0: 5, s1: 28 }] } };
  } },
  dominoes: { label: 'Domino Run', make(r, dir) {
    const list = [];
    for (let k = 0; k < 6; k++) list.push({ ds: k * 4, side: (k % 2 ? -1 : 1) * dir });
    return { pieces: [{ len: 37, turn: 0, slope: 8, hw: widen(4.6, 0, 6, 29, 36), flat: flatten(0.75, 0, 6, 29, 36) }], feats: { dominoes: [{ s: 7, list, u: 3.1 }], nopick: [{ s0: 4, s1: 30 }] } };
  } },
  coinrush: { label: 'Coin Rush', make(r, dir) {
    // three winding lines of coins
    const c = [], ph = r() * 6;
    for (let k = 0; k < 13; k++) for (const o of [-1.5, 0, 1.5]) c.push({ ds: k * 2, u: o + 0.45 * Math.sin(k * 0.7 + ph) });
    return { pieces: [{ len: 36, turn: r() * 20 * dir, slope: 6.5 }], feats: { coins: [{ s: 5, list: c }], nopick: [{ s0: 3, s1: 32 }] } };
  } },
  lucky: { label: 'Lucky Gates', make(r) {
    const div = (s) => 0.55 * smooth01((s - 8) / 5) * (1 - smooth01((s - 24) / 5));
    return { pieces: [{ len: 36, turn: 0, slope: 7, hw: widen(3.7, 3, 10, 23, 31), div }], feats: { luckies: [{ s: 18, good: r() < 0.5 ? 1 : -1 }], split: [{ s0: 8, s1: 28 }], nopick: [{ s0: 5, s1: 30 }] } };
  } },
  storm: { label: 'Lightning Storm', make(r, dir) {
    return { pieces: [{ len: 40, turn: r() * 14 * dir, slope: 7.5, hw: widen(4.3, 1, 7, 33, 39), flat: flatten(0.6, 1, 7, 33, 39) }], feats: { storms: [{ s0: 6, s1: 34, seed: Math.floor(r() * 1e6), beat: 1.05 }], nopick: [{ s0: 4, s1: 36 }] } };
  } },
  bananas: { label: 'Banana Peels', make(r, dir) {
    const b = [];
    for (let s = 6; s < 30; s += 2.7) b.push({ s: s + r(), u: (r() - 0.5) * 3.4 });
    return { pieces: [{ len: 35, turn: r() * 20 * dir, slope: 8.5 }], feats: { peels: b } };
  } },
  disco: { label: 'Disco Floor', make(r) {
    const flat = (s) => 0.92 * smooth01((s - 2) / 4) * (1 - smooth01((s - 31) / 4));
    return { pieces: [{ len: 37, turn: 0, slope: 7, hw: widen(3.4, 1, 6, 30, 35), flat }], feats: { discos: [{ s0: 6, rows: 10, cols: 5, tile: 2.4, seed: Math.floor(r() * 1e6), beat: 0.95 }], nopick: [{ s0: 4, s1: 32 }] } };
  } },
  magnets: { label: 'Giant Magnet', make(r) {
    return { pieces: [{ len: 36, turn: 0, slope: 8 }], feats: { magnets: [{ s0: 6, s1: 30, phase: r() * 6.28 }], nopick: [{ s0: 4, s1: 32 }] } };
  } },

  cave: { label: 'Glow Cave', make(r, dir) {
    const rocks = [];
    for (let s = 11, k = 0; s < 38; s += 4.7, k++) rocks.push({ s: s + r() * 0.8, u: (k % 3 === 0 ? 0 : k % 3 === 1 ? 2.3 : -2.3) + (r() - 0.5) * 0.6, r: 0.42 });
    const dark = (s) => smooth01((s - 4) / 4) * (1 - smooth01((s - 40) / 4));
    return { pieces: [{ len: 47, turn: (10 + r() * 22) * dir, slope: 9.5, hw: widen(4.6, 1, 9, 37, 46), flat: flatten(0.7, 1, 9, 37, 46), dark }], feats: { caves: [{ s0: 6, s1: 41 }], rocks, nopick: [{ s0: 4, s1: 43 }] } };
  } },
  rink: { label: 'Ice Rink', make(r) {
    const flat = (s) => 0.94 * smooth01((s - 2) / 5) * (1 - smooth01((s - 38) / 6));
    return { pieces: [{ len: 47, turn: 0, slope: 5.5, hw: widen(5.8, 1, 9, 36, 45), flat }], feats: { rinks: [{ s0: 7, s1: 39, phase: r() * 6.28 }], nopick: [{ s0: 4, s1: 42 }] } };
  } },
  sway: { label: 'Swinging Bridge', make(r) {
    const flat = (s) => smooth01((s - 3) / 5) * (1 - smooth01((s - 33) / 5));
    const hw = (s) => BASE_HW + (1.85 - BASE_HW) * smooth01((s - 4) / 4) * (1 - smooth01((s - 32) / 4));
    return { pieces: [{ len: 42, turn: 0, slope: 5, gap: [9, 31], noRamp: true, flat, hw }], feats: { sways: [{ s: 20, gap0: 9, gap1: 31, phase: r() * 6.28 }], nopick: [{ s0: 5, s1: 35 }] } };
  } },
  logs: { label: 'Rolling Logs', make(r) {
    const flat = (s) => smooth01((s - 4) / 5) * (1 - smooth01((s - 30) / 5));
    return { pieces: [{ len: 39, turn: 0, slope: 6, gap: [10, 28], noRamp: true, flat }], feats: { logs: [{ s: 10, gap0: 10, gap1: 28, n: 12, gapLen: 18, phase: r() * 6.28 }], nopick: [{ s0: 6, s1: 32 }] } };
  } },

  // ---------- plain track, more shapes ----------
  halfpipe: { label: 'Half-Pipe', make(r, dir) {
    const deep = (s) => 1.5 * smooth01((s - 3) / 7) * (1 - smooth01((s - 37) / 7));
    return { pieces: [{ len: 13, turn: 24 * dir, slope: 9, hw: widen(4.2, 2, 9, 99, 100), deep }, { len: 18, turn: -48 * dir, slope: 9, hw: () => 4.2, deep: (s) => deep(s + 13) }, { len: 15, turn: 24 * dir, slope: 9, hw: (s) => BASE_HW + (4.2 - BASE_HW) * (1 - smooth01((s - 5) / 8)), deep: (s) => deep(s + 31) }] };
  } },
  triple: { label: 'Three Lanes', make(r) {
    const W = 5.2, tri = (s) => smooth01((s - 7) / 5) * (1 - smooth01((s - 34) / 5));
    // one lane is quick, one is bumpy, one starts slow; who gets which is shuffled
    const lanes = [[2.05, 9], [-1.75, 1.75], [-9, -2.05]]; shuffle(lanes, r);
    const [q, b, m] = lanes;
    return { pieces: [{ len: 48, turn: 0, slope: 7, hw: widen(W, 1, 9, 36, 45), tri }], feats: {
      zones: [{ s0: 15, s1: 21, type: 'fast', u0: q[0], u1: q[1] }, { s0: 13, s1: 19, type: 'slow', u0: m[0], u1: m[1] }, { s0: 23, s1: 31, type: 'fast', u0: m[0], u1: m[1] }],
      bumps: [15, 20, 25, 30].map((s) => ({ s, u0: b[0], u1: b[1] })), nopick: [{ s0: 3, s1: 42 }] } };
  } },
  stairs: { label: 'The Staircase', make(r, dir) {
    // treads that rise a little against the slope, then drop away
    const n = 6, tread = 4.5, H = 0.62, at = 5;
    const lift = (s) => { const x = s - at; if (x < 0 || x >= n * tread) return 0; return H * ((x % tread) / tread); };
    return { pieces: [{ len: at + n * tread + 5, turn: r() * 10 * dir, slope: 12, lift }], feats: { steps: Array.from({ length: n }, (_, k) => ({ s: at + (k + 1) * tread, h: H })), nopick: [{ s0: 3, s1: at + n * tread + 2 }] } };
  } },
  flume: { label: 'Log Flume', make(r, dir) {
    return { pieces: [{ len: 26, turn: r() * 16 * dir, slope: 14 }, { len: 20, turn: 0, slope: 3 }], feats: { flumes: [{ s0: 3, s1: 41, splash: 29 }], nopick: [{ s0: 3, s1: 41 }] } };
  } },
  squeeze: { label: 'The Squeeze', make(r, dir) {
    const hw = (s) => BASE_HW + (0.95 - BASE_HW) * smooth01((s - 4) / 9) * (1 - smooth01((s - 24) / 6));
    return { pieces: [{ len: 34, turn: r() * 8 * dir, slope: 9.5, hw }], feats: { nopick: [{ s0: 6, s1: 30 }] } };
  } },
  doublejump: { label: 'Double Jump', make() {
    return { pieces: [{ len: 26, turn: 0, slope: 9, gap: [16, 19] }, { len: 24, turn: 0, slope: 9, gap: [8, 11.5] }], feats: { zones: [{ s0: 5, s1: 13, type: 'fast' }], jumps: [{ s: 16, gap0: 16, gap1: 19 }, { s: 34, gap0: 34, gap1: 37.5 }] } };
  } },
  velodrome: { label: 'Velodrome', make(r, dir) {
    const R = 14, a = 185, L = R * a * D2R, deep = (s) => 0.9 * smooth01(s / 8) * (1 - smooth01((s - L + 8) / 8));
    return { pieces: [{ len: 5, turn: 0, slope: 6 }, { len: L, turn: a * dir, slope: 6.5, hw: (s) => BASE_HW + 1.5 * smooth01(s / 8) * (1 - smooth01((s - L + 8) / 8)), deep }] };
  } },
});

// ---------- moving parts ----------
// Where each moving part is at race time t. The physics, the 3D view and the
// phone radar all use these, so they always agree.
const cyc = (x, n) => ((x % n) + n) % n;
// 1 = right up, 0 = slammed down
export function stomperLift(st, t) {
  const p = cyc(t + st.phase, st.period) / st.period;
  if (p < 0.6) return 1;
  if (p < 0.65) return 1 - (p - 0.6) / 0.05;
  if (p < 0.8) return 0;
  return (p - 0.8) / 0.2;
}
export const stomperSlamming = (st, t) => { const p = cyc(t + st.phase, st.period) / st.period; return p >= 0.62 && p < 0.68; };
// 0 = flat and open, 1 = raised and shut
export function drawbridgeLift(d, t) {
  const p = cyc(t + d.phase, d.period) / d.period;
  if (p < 0.52) return 0;
  if (p < 0.6) return smooth01((p - 0.52) / 0.08);
  if (p < 0.9) return 1;
  return 1 - smooth01((p - 0.9) / 0.1);
}
export const wreckerAngle = (w, t) => w.amp * Math.sin(t * w.speed + w.phase);
export function geyserJet(g, t) { const p = cyc(t + g.phase, g.period); return p < 0.9 ? Math.sin((Math.PI * p) / 0.9) : 0; }
// slingshot: 0 = slack, 1 = stretched right back; it lets go at the end of each cycle
export function slingPull(d, t) { const p = cyc(t + d.phase, d.period) / d.period; return p < 0.12 ? 0 : smooth01((p - 0.12) / 0.8); }
export const slingFires = (d, t, dt) => cyc(t + d.phase, d.period) < dt;
// trapdoors: 0 = shut, 1 = wide open
export function doorOpen(d, t) { const p = cyc(t + d.phase, d.period) / d.period; if (p < 0.6) return 0; if (p < 0.66) return (p - 0.6) / 0.06; if (p < 0.92) return 1; return 1 - (p - 0.92) / 0.08; }
export const doorWarn = (d, t) => { const p = cyc(t + d.phase, d.period) / d.period; return p > 0.42 && p < 0.6; };
const hash = (a, b, c = 0) => { let n = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// two bolts per beat: where, and how far through the beat (it strikes at 0.6)
export function stormBolts(d, t) { const b = Math.floor(t / d.beat), k = t / d.beat - b; return [0, 1].map((i) => ({ s: d.s0 + hash(d.seed, b, i + 1) * (d.s1 - d.s0), u: (hash(d.seed, b, i + 7) - 0.5) * 3.8, k, b })); }
// disco tiles: 1 = green (fast), -1 = red (slow), 0 = just pretty
export function discoTile(d, row, col, t) { const v = hash(d.seed + row * 31, col, Math.floor(t / d.beat)); return v < 0.3 ? 1 : v < 0.58 ? -1 : 0; }
// how far the swinging bridge is leaning, in radians
export const swayRoll = (d, t) => 0.2 * Math.sin(t * 1.75 + d.phase) + 0.05 * Math.sin(t * 3.1 + d.phase * 2);
// spin of one log in the river: + carries marbles forward, - holds them up
export const logSpin = (d, k, t) => Math.sin(t * 0.9 + d.phase + k * 0.75) * 0.85 + 0.3;
// which way the giant magnet is pulling, -1 to 1
export const magnetPull = (d, t) => { const s = Math.sin(t * 1.25 + d.phase); return Math.sign(s) * Math.pow(Math.abs(s), 0.5); };
export const fanGust = (f, t) => 0.45 + 0.55 * Math.pow(Math.sin(t * 0.9 + f.phase), 2);

function smooth01(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

// every track mixes a few classics, a few plain stretches and plenty of wacky ones
const CLASSICS = ['split', 'bridge', 'jump'];
const PLAIN = ['sandtrap', 'humps', 'gates', 'plunge', 'chute', 'waves', 'halfpipe', 'triple', 'stairs', 'flume', 'squeeze', 'doublejump', 'velodrome'];
const WACKY = ['pipes', 'cannon', 'stompers', 'cups', 'whirl', 'drawbridge', 'belts', 'wreckers', 'turntable', 'geysers', 'fans', 'windmill', 'portal', 'tramps',
  'tunnel', 'sling', 'trapdoors', 'seesaw', 'dominoes', 'coinrush', 'lucky', 'storm', 'bananas', 'disco', 'magnets', 'cave', 'rink', 'sway', 'logs'];
const MIX = { short: [1, 3, 1], medium: [1, 5, 2], long: [2, 6, 3] }; // classics, wacky, plain
// every part the lobby can switch off, with its name
export const PARTS = [...WACKY, ...CLASSICS, ...PLAIN].map((id) => ({ id, label: { sandtrap: 'Slow Trap', chute: 'Speed Chute' }[id] || MODULES[id].label }));
const BEND_MODULES = ['sweeper', 'hairpin', 'chicane', 'spiral', 'sweeper', 'slalom'];


// ---------------- generator ----------------
export function generateTrack({ seed = (Math.random() * 1e9) | 0, theme = 'meadow', length = 'medium', banned = [] } = {}) {
  let best = null;
  for (let attempt = 0; attempt < 60; attempt++) {
    // very long shot, but never come back empty-handed: try a shorter course
    const t = buildOnce(seed + attempt * 7919, theme, attempt < 50 ? length : 'short', banned);
    if (!t) continue;
    if (!best || t.conflicts < best.conflicts) best = t;
    if (t.conflicts === 0) break;
  }
  return best;
}

// Rebuild one exact track from its seed (phones use this to draw their radar).
export function buildTrackFromSeed(seed, theme, lengthKey, banned = []) { return buildOnce(seed, theme, lengthKey, banned); }

// Clearance between two parts of the track that are far apart along the course.
// The channel is dug into a single hillside, so it may never cross itself.
const CLEAR = 7;

function buildOnce(seed, themeKey, lengthKey, banned = []) {
  const r = mulberry(seed);
  const theme = THEMES[themeKey];
  // draw this course's parts, skipping any switched off in the lobby
  const [nClassic, nWacky, nPlain] = MIX[lengthKey] || MIX.medium;
  const draw = (list, n) => { const l = list.filter((m) => !banned.includes(m)); shuffle(l, r); return l.slice(0, n); };
  const feats = [...draw(CLASSICS, nClassic), ...draw(WACKY, nWacky), ...draw(PLAIN, nPlain)];
  const nFeat = nClassic + nWacky + nPlain;
  const allowed = [...CLASSICS, ...WACKY, ...PLAIN].filter((m) => !banned.includes(m));
  while (feats.length < nFeat) feats.push(allowed.length ? allowed[Math.floor(r() * allowed.length)] : 'chute');
  shuffle(feats, r);
  for (let i = 1; i < feats.length; i++) if (feats[i] === feats[i - 1]) { const j = (i + 2) % feats.length; [feats[i], feats[j]] = [feats[j], feats[i]]; }

  const st = { x: 0, z: 0, yaw: 0, s: 0 };
  const placed = [];   // coarse points of everything laid so far
  const pieces = [];
  const featuresAll = { pegs: [], bumps: [], zones: [], jumps: [], gates: [], bridges: [], split: [], windmills: [], portals: [], tramps: [], pipes: [], cannons: [], stompers: [], cuppong: [], whirls: [], drawbridges: [], belts: [], wreckers: [], decks: [], geysers: [], fans: [], tunnels: [], slings: [], doors: [], seesaws: [], dominoes: [], coins: [], luckies: [], storms: [], peels: [], discos: [], magnets: [], steps: [], flumes: [], caves: [], rocks: [], rails: [], planks: [], rinks: [], sways: [], logs: [], nopick: [] };
  const sections = [];

  // lay a module only if it keeps clear of the track already laid
  const tryLay = (list) => {
    const sim = { ...st };
    const pts = [];
    for (const { built } of list) for (const p of built.pieces) traceTurtle(sim, p, pts);
    for (const q of pts) for (const o of placed) {
      if (q.s - o.s < 40) continue;
      if (Math.hypot(q.x - o.x, q.z - o.z) < q.hw + o.hw + CLEAR) return false;
    }
    for (const { mod, label, built } of list) {
      const s0 = st.s;
      for (const p of built.pieces) { p.s0 = st.s; pieces.push(p); traceTurtle(st, p, placed); }
      if (built.feats) for (const [k, l] of Object.entries(built.feats)) for (const f of l) {
        const g = { ...f };
        for (const key of ['s', 's0', 's1', 'gap0', 'gap1', 'sIn', 'sOut', 'sBack', 'sc', 'splash']) if (key in g) g[key] += s0;
        featuresAll[k].push(g);
      }
      sections.push({ s0, s1: st.s, mod, label });
    }
    return true;
  };
  const labelOf = (m) => (m === 'sandtrap' ? theme.slow.name : m === 'chute' ? theme.fast.name + ' Chute' : MODULES[m].label);
  const entry = (m, dir) => ({ mod: m, label: labelOf(m), built: MODULES[m].make(r, dir) });

  tryLay([{ mod: 'start', label: 'Start', built: { pieces: [{ len: START_S + 10, turn: 0, slope: 4 }] } }]);

  for (let i = 0; i < feats.length; i++) {
    let ok = false;
    for (let k = 0; k < 14 && !ok; k++) {
      const dir = r() < 0.5 ? 1 : -1;
      const list = [];
      // a bend between features most of the time (and always when retrying)
      if (i > 0 && (k > 0 || r() < 0.8)) list.push(entry(BEND_MODULES[Math.floor(r() * BEND_MODULES.length)], dir));
      list.push(entry(feats[i], r() < 0.5 ? 1 : -1));
      ok = tryLay(list);
    }
    if (!ok) return null;
  }
  // home straight and run-out, with a gentle bend in if needed
  let ok = false;
  for (let k = 0; k < 10 && !ok; k++) {
    const list = [];
    if (k > 0) list.push(entry('sweeper', r() < 0.5 ? 1 : -1));
    list.push({ mod: 'finish', label: 'Home Straight', built: { pieces: [{ len: 8, turn: 0, slope: 5 }, { len: 26, turn: 0, slope: -1.5 }] } });
    ok = tryLay(list);
  }
  if (!ok) return null;
  const length = st.s;
  const finishS = length - 26;

  const samples = sampleTrack(pieces, length);
  featuresAll.zones.forEach((z) => { z.u0 ??= -99; z.u1 ??= 99; });
  featuresAll.bumps.forEach((b) => { b.u0 ??= -99; b.u1 ??= 99; });
  featuresAll.zones.push({ s0: finishS + 1, s1: length, type: 'runout', u0: -99, u1: 99 });

  const conflicts = countConflicts(samples);
  const pickups = placePickups(samples, finishS, featuresAll, r);
  return { seed, theme: themeKey, themeData: theme, lengthKey, samples, length, finishS, sections, conflicts, pickups, ...featuresAll };
}

// Rows of power-up pickups (vapes) every ~60 m, kept off jumps, bridges,
// pegs and the home straight. In a split, each lane gets its own.
function placePickups(samples, finishS, feats, r) {
  const out = [];
  const blocked = (s) =>
    feats.peels.some((p) => Math.abs(p.s - s) < 1.5) ||
    feats.nopick.some((n) => s > n.s0 && s < n.s1) ||
    feats.jumps.some((j) => s > j.gap0 - 12 && s < j.gap1 + 4) ||
    feats.bridges.some((b) => s > b.s0 - 4 && s < b.s1 + 4) ||
    feats.pegs.some((p) => Math.abs(p.s - s) < 2.5) ||
    feats.gates.some((g) => Math.abs(g.s - s) < 6) ||
    feats.bumps.some((b) => Math.abs(b.s - s) < 2) ||
    feats.windmills.some((w) => Math.abs(w.s - s) < 4) ||
    feats.tramps.some((t) => Math.abs(t.s - s) < 6) ||
    feats.portals.some((p) => s > p.sIn - 3 && s < p.sOut + 2);
  for (let s = 32; s < finishS - 20; s += 55 + r() * 15) {
    let ss = s;
    for (let k = 0; k < 16 && blocked(ss); k++) ss += 3;
    if (blocked(ss) || ss > finishS - 20) continue;
    const sm = samples[Math.round(ss / DS)];
    const us = sm.div > 0.3
      ? [-(sm.div + sm.hw) / 2, (sm.div + sm.hw) / 2]
      : [-0.48 * sm.hw, 0, 0.48 * sm.hw];
    for (const u of us) out.push({ s: ss, u });
  }
  return out;
}

function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }

// advance the turtle along a piece, recording a coarse point every ~2 units
function traceTurtle(st, p, out) {
  const n = Math.max(1, Math.ceil(p.len / 2));
  for (let i = 0; i < n; i++) {
    st.yaw += (p.turn * D2R) / n;
    const h = (p.len / n) * Math.cos(p.slope * D2R);
    st.x += Math.sin(st.yaw) * h; st.z += Math.cos(st.yaw) * h;
    st.s += p.len / n;
    const ls = ((i + 1) / n) * p.len;
    out.push({ x: st.x, z: st.z, s: st.s, hw: p.hw ? p.hw(ls) : BASE_HW });
  }
}

function sampleTrack(pieces, length) {
  const N = Math.floor(length / DS) + 1;
  const kappa = new Float32Array(N), slope = new Float32Array(N), hw = new Float32Array(N), div = new Float32Array(N);
  const flat = new Float32Array(N), ramp = new Float32Array(N), deep = new Float32Array(N), tri = new Float32Array(N), dark = new Float32Array(N);
  const bridge = new Uint8Array(N), gap = new Uint8Array(N), bowl = new Array(N);
  let pi = 0;
  for (let i = 0; i < N; i++) {
    const s = i * DS;
    while (pi < pieces.length - 1 && s >= pieces[pi].s0 + pieces[pi].len) pi++;
    const p = pieces[pi], ls = s - p.s0;
    kappa[i] = (p.turn * D2R) / p.len;
    slope[i] = p.slope * D2R;
    hw[i] = p.hw ? p.hw(ls) : BASE_HW;
    div[i] = p.div ? p.div(ls) : 0;
    flat[i] = p.flat ? p.flat(ls) : 0;
    deep[i] = p.deep ? p.deep(ls) : 0;
    tri[i] = p.tri ? p.tri(ls) : 0;
    dark[i] = p.dark ? p.dark(ls) : 0;
    if (p.lift) ramp[i] = p.lift(ls);
    if (p.bridge && ls >= p.bridge[0] && ls <= p.bridge[1]) bridge[i] = 1;
    if (p.bowl && Math.abs(ls - p.bowl.s) <= p.bowl.R + 0.5) bowl[i] = { D: ls - p.bowl.s, R: p.bowl.R, H: p.bowl.h, U: p.bowl.u || 0 };
    if (p.gap) {
      if (ls >= p.gap[0] && ls < p.gap[1]) gap[i] = 1;
      // a sand kicker in front of the gap
      if (!p.noRamp && ls >= p.gap[0] - 3 && ls < p.gap[0]) ramp[i] = 0.55 * (ls - (p.gap[0] - 3)) / 3;
    }
  }
  const ks = boxSmooth(kappa, 4), sl = boxSmooth(slope, 10);
  const samples = new Array(N);
  let x = 0, y = 0, z = 0, yaw = 0;
  for (let i = 0; i < N; i++) {
    const a = sl[i], k = ks[i];
    const fx = Math.sin(yaw) * Math.cos(a), fy = -Math.sin(a), fz = Math.cos(yaw) * Math.cos(a);
    // a little banking into corners; the curved walls do the rest
    const bank = Math.max(-0.4, Math.min(0.4, 0.6 * Math.atan((8 * 8 * k) / 9.81)));
    const hlx = Math.cos(yaw), hlz = -Math.sin(yaw); // horizontal left
    const cb = Math.cos(bank), sb = Math.sin(bank);
    const lx = hlx * cb, ly = -sb, lz = hlz * cb;
    // up = forward x left
    let ux = fy * lz - fz * ly, uy = fz * lx - fx * lz, uz = fx * ly - fy * lx;
    const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    samples[i] = { s: i * DS, x, y, z, fx, fy, fz, lx, ly, lz, ux, uy, uz, slope: a, kappa: k, bank, hw: hw[i], div: div[i], flat: flat[i], ramp: ramp[i], deep: deep[i], tri: tri[i], dark: dark[i], bridge: bridge[i], gap: gap[i], bowlD: bowl[i]?.D || 0, bowlR: bowl[i]?.R || 0, bowlH: bowl[i]?.H || 0, bowlU: bowl[i]?.U || 0 };
    yaw += k * DS;
    x += fx * DS; y += fy * DS; z += fz * DS;
  }
  return samples;
}

function boxSmooth(arr, rad) {
  const out = new Float32Array(arr.length);
  let sum = 0, cnt = 0;
  const n = arr.length;
  for (let i = -rad; i < n; i++) {
    const add = i + rad, rem = i - rad - 1;
    if (add < n) { sum += arr[add]; cnt++; }
    if (rem >= 0) { sum -= arr[rem]; cnt--; }
    if (i >= 0) out[i] = sum / cnt;
  }
  return out;
}

function countConflicts(samples) {
  // the dug channel can't pass over or under itself
  let c = 0;
  for (let i = 0; i < samples.length; i += 4) {
    const a = samples[i];
    for (let j = i + 70; j < samples.length; j += 4) {
      const b = samples[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) < a.hw + b.hw + CLEAR - 1.5) c++;
    }
  }
  return c;
}

// ---------- lookup helpers ----------
export function sampleAt(track, s) {
  const smp = track.samples;
  const f = Math.max(0, Math.min(smp.length - 1.001, s / DS));
  const i = Math.floor(f), t = f - i;
  const a = smp[i], b = smp[i + 1];
  return { a, b, t, i };
}

// world position of track point (s, u, h above the centreline plane)
export function worldPos(track, s, u, h, out) {
  const { a, b, t } = sampleAt(track, s);
  const L = (k) => a[k] + (b[k] - a[k]) * t;
  out.x = L('x') + L('lx') * u + L('ux') * h;
  out.y = L('y') + L('ly') * u + L('uy') * h;
  out.z = L('z') + L('lz') * u + L('uz') * h;
  return out;
}

export function frameAt(track, s) {
  const { a, b, t } = sampleAt(track, s);
  const L = (k) => a[k] + (b[k] - a[k]) * t;
  return {
    x: L('x'), y: L('y'), z: L('z'),
    f: [L('fx'), L('fy'), L('fz')], l: [L('lx'), L('ly'), L('lz')], u: [L('ux'), L('uy'), L('uz')],
    slope: L('slope'), kappa: L('kappa'), hw: L('hw'), div: L('div'), bank: L('bank'), flat: L('flat'), ramp: L('ramp'), deep: L('deep'), tri: L('tri'),
    bridge: a.bridge, gap: a.gap && b.gap,
    bowlD: L('bowlD'), bowlR: a.bowlR && b.bowlR ? a.bowlR : 0, bowlH: a.bowlH, bowlU: a.bowlU,
  };
}

export function sectionAt(track, s) {
  for (const sec of track.sections) if (s >= sec.s0 && s < sec.s1) return sec;
  return track.sections[track.sections.length - 1];
}
