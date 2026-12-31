// The big box of marble designs. Each row: id, name, the marble's racing name (what
// a house marble wearing it is called), how it's painted, its colours (main one
// first) and any options. To add one, add a row; `p` is either the name of a
// painter (below, or in skins.js) or a painter of its own.
import { hex, mix, hsl, clamp, smooth, ramp, paintFn, paint3, noise3, spread, cells, stamp, front, pen, EMOJI, SHAPES } from './paint.js';

// ---------------- painters ----------------
const flat = (ctx, W, H, col) => { ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); };
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const white = [255, 255, 255], black = [12, 10, 16];
export const MORE = {
  // twisted threads inside clear glass
  ribbon(ctx, W, H, s) {
    const cols = s.c.map(hex), n = s.n || 6, tw = s.tw ?? 2.2;
    paintFn(ctx, W, H, (lon, lat) => { const v = ((lon / 6.2832) * n + lat * tw * 0.5 + 40) % 1, k = Math.floor((((lon / 6.2832) * n + lat * tw * 0.5 + 40) % n)), c = cols[1 + (k % (cols.length - 1))], e = smooth(0.18, 0.3, v) * (1 - smooth(0.7, 0.82, v)); const g = mix(cols[0], white, 0.14 + 0.12 * Math.sin(lon * 5 + lat * 7)); return mix(g, mix(c, white, 0.35 * Math.pow(Math.max(0, Math.sin(v * 3.14)), 9)), e); });
  },
  // cloudy glass: two or three colours folded together
  smoke(ctx, W, H, s) { const cols = s.c.map(hex), N = noise3(s.id), k = s.k || 1.6; paint3(ctx, W, H, (x, y, z) => { const a = N.fbm(x * k + 3, y * k, z * k), b = N.fbm(x * k + a * 3.4, y * k + a * 2.6 + 7, z * k); return mix(ramp(cols, smooth(0.25, 0.78, b)), white, Math.pow(clamp(a * 1.5 - 0.35), 5) * 0.8); }); },
  // colours sliding into each other from top to bottom
  fade(ctx, W, H, s) { const cols = s.c.map(hex); paintFn(ctx, W, H, (lon, lat) => ramp(cols, 0.5 - lat / 3 + Math.sin(lon * 2) * 0.03)); },
  metals(ctx, W, H, s) { const [a, b, d] = s.c.map(hex); paintFn(ctx, W, H, (lon, lat) => { const t = Math.sin(lat * 3 + Math.sin(lon * 2) * 0.4) * 0.5 + 0.5; return mix(d, mix(a, b, t * t), 0.35 + t * 0.65); }); },
  // small flecks that catch the light
  glitter(ctx, W, H, s) { const cols = s.c.map(hex), N = noise3(s.id), k = 21, v = 0.9; paint3(ctx, W, H, (x, y, z, lon, lat) => { const q = N.n(Math.floor(x * k + y * 5) + 90, Math.floor(y * k - z * 4) + 90, Math.floor(z * k + x * 6) + 90), base = s.hue ? hsl(((lon * 57.3 + lat * 40) % 360 + 360) % 360, 0.95, 0.3 + q * 0.5) : q > 0.45 ? mix(cols[1], cols[2], (q - 0.45) * 1.6) : mix(cols[0], cols[2] || cols[1], q * 2); return q > 0.93 ? white : shade(base, v + (q * 7 % 1) * 0.25); }); },
  // shapes scattered evenly over a plain colour
  scatter(ctx, W, H, s, r) { if (s.c2) { MORE.fade(ctx, W, H, { ...s, c: [s.c[0], s.c2, s.c[0]] }); } else flat(ctx, W, H, s.c[0]); const cols = s.c.slice(1), list = [].concat(s.shape), n = s.n || 34; stamp(ctx, W, H, spread(n, r, s.jit ?? 0.35), s.size || 0.085, (c, i) => { c.fillStyle = cols[i % cols.length]; c.rotate(s.rot === 0 ? 0 : (r() - 0.5) * (s.rot ?? 1.2)); const k = s.vary ? 0.6 + ((i * 7) % 5) * 0.2 : 1; c.scale(k, k); SHAPES[list[i % list.length]](c); }); },
  sticker(ctx, W, H, s, r) { if (s.c[1]) MORE.fade(ctx, W, H, { c: [s.c[0], s.c[1], s.c[0]] }); else flat(ctx, W, H, s.c[0]); const l = [].concat(s.e); stamp(ctx, W, H, spread(s.n || 20, r, 0.15), (s.size || 0.2) / 100, (c, i) => { c.rotate((i % 3 - 1) * 0.3); c.font = `100px ${EMOJI}`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(l[i % l.length], 0, 6); }); },
  // hide: spots, patches and scales
  hide(ctx, W, H, s, r) { const [a, b, d] = s.c.map(hex), f = cells(spread(s.n || 60, r, s.jit ?? 0.7)), N = noise3(s.id), e = s.edge ?? 0.05; paint3(ctx, W, H, (x, y, z) => { const w = (N.fbm(x * 5, y * 5, z * 5, 2) - 0.5) * (s.wob ?? 0.18), [k, g] = f(x + w, y + w, z - w); if (g < e) return b; return s.two ? (k % 3 === 0 ? d : a) : mix(a, d || a, s.dome ? smooth(0, 0.16, g) : N.n(x * 3, y * 3, z * 3)); }); },
  rosette(ctx, W, H, s, r) { const [a, b, d] = s.c.map(hex), N = noise3(s.id); paint3(ctx, W, H, (x, y, z, lon, lat) => mix(a, white, clamp(-y * 0.5) * 0.7)); stamp(ctx, W, H, spread(s.n || 70, r, 0.6), 0.055, (c, i) => { c.rotate(r() * 6); c.fillStyle = s.c[2]; c.beginPath(); c.ellipse(0, 0, 0.6, 0.5, 0, 0, 7); c.fill(); c.strokeStyle = s.c[1]; c.lineWidth = 0.42; for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 0, 0.82, k * 2.1 + 0.2, k * 2.1 + 1.55 + r() * 0.3); c.stroke(); } }); },
  tiger(ctx, W, H, s) { const [a, b, d] = s.c.map(hex), N = noise3(s.id); paint3(ctx, W, H, (x, y, z, lon, lat) => { const q = N.fbm(x * 2.4, y * 2.4, z * 2.4, 3), v = Math.sin((lat * 11) + q * 9 + Math.sin(lon * 3) * 0.8); const w = smooth(0.45, 0.62, v * (0.65 + Math.abs(Math.sin(lon * 1.5 + q * 3)) * 0.55)); return mix(mix(a, d, clamp(-y * 0.9)), b, w); }); },
  // tiles with grout, each its own shade
  tiles(ctx, W, H, s, r) { const g = hex(s.c[0]), cols = s.c.slice(1).map(hex), P = spread(s.n || 90, r, s.jit ?? 0.15), f = cells(P), v = P.map(() => r()); paint3(ctx, W, H, (x, y, z) => { const [k, q] = f(x, y, z); return q < (s.edge ?? 0.025) ? g : shade(cols[Math.floor(v[k] * cols.length)], s.glow ? 0.75 + 0.6 * smooth(0, 0.1, q) : 0.86 + ((k * 13) % 10) * 0.025); }); },
  // stone with veins running through it
  vein(ctx, W, H, s) { const [a, b, d] = s.c.map(hex), N = noise3(s.id), k = s.k || 1.7; paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * k, y * k, z * k, 5), m = N.fbm(x * k * 2 + 9, y * k * 2, z * k * 2, 4), v = Math.pow(1 - Math.min(1, Math.abs(n - 0.5) * (s.thin || 11)), 2), w = Math.pow(1 - Math.min(1, Math.abs(m - 0.5) * 16), 3) * 0.5; return mix(mix(a, d || a, m * 0.5), b, clamp(v + w)); }); },
  // bands of mineral, like malachite or tiger's eye
  bands(ctx, W, H, s) { const cols = s.c.map(hex), N = noise3(s.id), k = s.k || 1.3; paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * k, y * k, z * k, 3), v = (Math.sin(n * (s.f || 46) + (s.dir ? y * 10 : 0)) + 1) / 2; return ramp(cols, v); }); },
  // cut stone: flat faces, each catching a different light
  facet(ctx, W, H, s, r) { const cols = s.c.map(hex), P = spread(s.n || 46, r, 0.25), f = cells(P), v = P.map((p) => clamp(0.5 + 0.35 * p[1] - 0.25 * p[0] + (r() - 0.5) * 0.7)); paint3(ctx, W, H, (x, y, z) => { const [k, q] = f(x, y, z); return mix(ramp(cols, v[k]), white, q < 0.02 ? 0.6 : 0); }); },
  speckle(ctx, W, H, s, r) { flat(ctx, W, H, s.c[0]); const cols = s.c.slice(1); stamp(ctx, W, H, spread(s.n || 420, r, 1), s.size || 0.016, (c, i) => { c.fillStyle = cols[i % cols.length]; c.rotate(r() * 6); const k = 0.5 + r() * 1.1; c.beginPath(); c.ellipse(0, 0, k, k * (s.long ? 0.4 : 0.8), 0, 0, 7); c.fill(); }); },
  // gas giant: weather in stripes
  gas(ctx, W, H, s) { const cols = s.c.map(hex), N = noise3(s.id); paint3(ctx, W, H, (x, y, z, lon, lat) => { const w = (N.fbm(x * 2.2, y * 7, z * 2.2, 4) - 0.5) * (s.wild ?? 0.5), t = (lat / Math.PI + 0.5) * (s.n || 9) + w * 2, i = Math.floor(t), f = smooth(0.6, 1, t - i), q = (j) => cols[((j * 5 + (j % 3)) % cols.length + cols.length) % cols.length]; let c = mix(q(i), q(i + 1), f); if (s.spot) { const dx = lon - 0.5, dy = lat + 0.36, e = Math.sqrt(dx * dx * 1.6 + dy * dy * 6); if (e < 0.42) c = mix(hex(s.spot), c, smooth(0.24, 0.42, e)); } return c; }); },
  rock(ctx, W, H, s, r) { const cols = s.c.map(hex), N = noise3(s.id), C = s.craters ? spread(s.craters, r, 1).map((p) => [p, 0.05 + r() * 0.16]) : []; paint3(ctx, W, H, (x, y, z) => { let c = ramp(cols, smooth(0.28, 0.72, N.fbm(x * (s.k || 2), y * (s.k || 2), z * (s.k || 2), 5))), m = 1; for (const [p, R] of C) { const d = Math.acos(clamp(x * p[0] + y * p[1] + z * p[2], -1, 1)) / R; if (d < 1.15) m *= d < 0.85 ? 0.76 + d * 0.12 : d < 1 ? 1.22 : 1.06; } c = shade(c, m); if (s.ice) c = mix(c, white, smooth(0.86, 0.93, Math.abs(y) + (N.n(x * 6, y * 6, z * 6) - 0.5) * 0.1)); return c; }); },
  world(ctx, W, H, s) { const [sea, land, high, deep] = s.c.map(hex), N = noise3(s.id), M = noise3(s.id + 'c'); paint3(ctx, W, H, (x, y, z) => { const h = N.fbm(x * 1.6 + 2, y * 1.6, z * 1.6, 6); let c = h > 0.52 ? mix(land, high, smooth(0.54, 0.7, h)) : mix(deep, sea, smooth(0.32, 0.52, h)); c = mix(c, white, smooth(0.84, 0.9, Math.abs(y) + (h - 0.5) * 0.3)); return mix(c, white, smooth(0.55, 0.72, M.fbm(x * 2.2, y * 4.4, z * 2.2, 5)) * (s.cloud ?? 0.9)); }); },
  // woven bands crossing at right angles
  tartan(ctx, W, H, s) { const cols = s.c.map(hex), n = s.n || 8, band = (t) => { t = ((t % 1) + 1) % 1; return t < 0.36 ? 1 : t < 0.42 ? 0 : t < 0.48 ? 2 : t < 0.54 ? 0 : t < 0.9 ? 0 : 3; }; paintFn(ctx, W, H, (lon, lat) => { const a = cols[band(lon / 6.2832 * n)] || cols[0], b = cols[band(lat / 3.1416 * n / 2 + 0.05)] || cols[0], t = (Math.floor((lon * 40) + (lat * 40)) & 1) ? 0.62 : 0.38; return mix(a, b, t); }); },
  gingham(ctx, W, H, s) { const [a, b] = s.c.map(hex), n = s.n || 16; paintFn(ctx, W, H, (lon, lat) => { const i = Math.floor((lon / 6.2832 + 0.5) * n) & 1, j = Math.floor((lat / 3.1416 + 0.5) * n / 2) & 1; return mix(b, a, (i + j) / 2); }); },
  chevron(ctx, W, H, s) { const cols = s.c.map(hex), n = s.n || 9; paintFn(ctx, W, H, (lon, lat) => { const z = Math.abs((((lon / 6.2832) * 8 + 40) % 1) * 2 - 1) * 0.5, i = Math.floor((lat / 3.1416 + 0.5) * n + z * 1.6); return cols[((i % cols.length) + cols.length) % cols.length]; }); },
  waves(ctx, W, H, s) { const cols = s.c.map(hex), n = s.n || 9; paintFn(ctx, W, H, (lon, lat) => { const v = (lat / 3.1416 + 0.5) * n, i = Math.floor(v), q = Math.floor(v + 0.35 * Math.abs(Math.sin(lon * 5 + i * 1.57))); return cols[((q % cols.length) + cols.length) % cols.length]; }); },
  hound(ctx, W, H, s) { const [a, b] = s.c.map(hex), n = 18; paintFn(ctx, W, H, (lon, lat) => { const u = (lon / 6.2832 + 0.5) * n, v = (lat / 3.1416 + 0.5) * n / 2, i = Math.floor(u), j = Math.floor(v), x = u - i, y = v - j, A = i & 1, B = j & 1; const on = A && B ? 1 : !A && !B ? 0 : ((((x + y) * 2) % 1) < 0.5 ? 1 : 0); return on ? a : b; }); },
  argyle(ctx, W, H, s) { const [a, b, d, l] = s.c.map(hex), n = 6; paintFn(ctx, W, H, (lon, lat) => { const u = (lon / 6.2832 + 0.5) * n, v = (lat / 3.1416 + 0.5) * 3, x = u - Math.floor(u) - 0.5, y = v - Math.floor(v) - 0.5, on = Math.abs(x) + Math.abs(y) < 0.5, line = Math.abs(Math.abs(x) - Math.abs(y)) < 0.035; return line ? l : on ? (Math.floor(u) & 1 ? b : d) : a; }); },
  weave(ctx, W, H, s) { const [a, b] = s.c.map(hex), n = 28; paintFn(ctx, W, H, (lon, lat) => { const u = (lon / 6.2832 + 0.5) * n, v = (lat / 3.1416 + 0.5) * n / 2, i = Math.floor(u), j = Math.floor(v), h = (i + j) & 1, q = h ? v - j : u - i; return mix(b, a, 0.25 + 0.75 * Math.sin(q * 3.1416)); }); },
  brick(ctx, W, H, s) { const [m, ...c] = s.c.map(hex), rows = s.rows || 12, N = noise3(s.id); paintFn(ctx, W, H, (lon, lat) => { const v = (lat / 3.1416 + 0.5) * rows, j = Math.floor(v), cnt = Math.max(3, Math.round(16 * Math.cos((((j + 0.5) / rows) - 0.5) * 3.1416))), u = (lon / 6.2832 + 0.5) * cnt + (j & 1) * 0.5, i = Math.floor(u) % cnt, x = u - Math.floor(u), y = v - j; if (y < 0.12 || x < 0.06) return m; return shade(c[(i * 7 + j * 3) % c.length], 0.85 + 0.3 * N.n(i * 1.7, j * 2.3, 0.5)); }); },
  wood(ctx, W, H, s) { const [a, b] = s.c.map(hex), N = noise3(s.id); paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * 1.2, y * 4, z * 1.2, 3), d = Math.sqrt(x * x + z * z * 1.4) * 7 + n * 3, v = d - Math.floor(d); return shade(mix(a, b, smooth(0.55, 0.95, v) * 0.85), 0.92 + 0.16 * N.n(x * 3, y * 40, z * 3)); }); },
  tiedye(ctx, W, H, s) { const cols = s.c.map(hex), N = noise3(s.id), K = cols.length; paint3(ctx, W, H, (x, y, z) => { const a = Math.atan2(y, x), d = Math.acos(clamp(z, -1, 1)), v = (((a / 6.2832) * K + d * 1.7 + (N.fbm(x * 4, y * 4, z * 4, 3) - 0.5) * 1.1) % K + K) % K, i = Math.floor(v); return mix(mix(cols[i], cols[(i + 1) % K], smooth(0.55, 1, v - i)), white, Math.pow(Math.abs(Math.sin(v * 3.1416)), 18) * 0.5); }); },
  // glowing lines on black
  grid(ctx, W, H, s) { const [a, b, d] = s.c.map(hex), n = s.n || 16; paintFn(ctx, W, H, (lon, lat) => { const u = (lon / 6.2832 + 0.5) * n, v = (lat / 3.1416 + 0.5) * n / 2, q = Math.min(Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v))); const g = Math.exp(-q * 16), base = mix(a, d || a, clamp(0.5 + lat / 3)); return mix(base, mix(b, white, smooth(0.6, 1, g) * 0.6), clamp(g * 1.15)); }); },
  circuit(ctx, W, H, s, r) { flat(ctx, W, H, s.c[0]); ctx.strokeStyle = ctx.fillStyle = s.c[1]; ctx.lineWidth = H / 58; ctx.lineCap = 'round'; const g = H / 16; for (let i = 0; i < 80; i++) { let x = Math.round(r() * 32) * g, y = Math.round(r() * 15 + 0.5) * g, a = Math.floor(r() * 4) * 2; const P = [[x, y]]; for (let k = 0; k < 3; k++) { a += Math.floor(r() * 3) - 1; const l = (1 + Math.floor(r() * 3)) * g; x += Math.round(Math.cos((a * Math.PI) / 4)) * l; y += Math.round(Math.sin((a * Math.PI) / 4)) * l; P.push([x, y]); } for (const o of [-W, 0, W]) { ctx.strokeStyle = i % 5 ? s.c[1] : s.c[2]; ctx.beginPath(); for (const q of P) ctx.lineTo(q[0] + o, q[1]); ctx.stroke(); for (const q of [P[0], P[3]]) { ctx.fillStyle = s.c[2]; ctx.beginPath(); ctx.arc(q[0] + o, q[1], H / 38, 0, 7); ctx.fill(); } } } },
  code(ctx, W, H, s, r) { flat(ctx, W, H, s.c[0]); const g = H / 18; ctx.font = `700 ${g}px Consolas, Menlo, monospace`; ctx.textAlign = 'center'; for (let x = 0; x < 40; x++) { const top = r() * 22, len = 5 + r() * 11; for (let y = 0; y < 19; y++) { const d = ((top - y) % 22 + 22) % 22; if (d > len) continue; ctx.fillStyle = d < 1 ? '#fff' : s.c[1]; ctx.globalAlpha = d < 1 ? 1 : 1 - d / len; ctx.fillText('01アカサタナハマヤラ7391<>+*'[Math.floor(r() * 24)] || '0', (x + 0.5) * W / 40, y * g); } } ctx.globalAlpha = 1; },
  comic(ctx, W, H, s) { const [a, b] = s.c.map(hex); paintFn(ctx, W, H, (lon, lat) => { const c = Math.max(0.3, Math.cos(lat)), v = lat * 11, j = Math.round(v), n = Math.max(6, Math.round(68 * Math.cos((j / 11)))), u = (lon / 6.2832 + 0.5) * n + (j & 1) * 0.5, x = (u - Math.round(u)) * 0.9, y = v - j, R = 0.12 + 0.42 * smooth(-1.3, 1.3, lat); return Math.hypot(x, y) < R ? a : b; }); },
  topo(ctx, W, H, s) { const [a, b, d] = s.c.map(hex), N = noise3(s.id); paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * 1.5, y * 1.5, z * 1.5, 3) * 22, v = Math.abs(n - Math.round(n)), k = Math.round(n) % 4 === 0; return mix(mix(a, d, smooth(7, 15, n)), b, 1 - smooth(k ? 0.1 : 0.04, k ? 0.22 : 0.13, v)); }); },
  halo(ctx, W, H, s, r) { const [a, b, d, e] = s.c.map(hex), N = noise3(s.id); paint3(ctx, W, H, (x, y, z, lon, lat) => { const v = lat + Math.sin(lon * 3) * 0.16 + (N.fbm(x * 2, y * 2, z * 2, 3) - 0.5) * 0.9, k = Math.exp(-Math.pow((v - 0.12) * 2.8, 2)), st = 0.55 + 0.45 * N.n(lon * 9, 0, lat * 0.6 + 4); return mix(a, mix(b, d, smooth(-0.1, 0.55, v)), k * st); }); stars(ctx, W, H, r, 60); },
  // flat colours in bands round the middle, for flags and tins
  hoops(ctx, W, H, s) { const cols = s.c.map(hex); paintFn(ctx, W, H, (lon, lat) => cols[Math.min(cols.length - 1, Math.floor((0.5 - lat / 3.1416) * cols.length))]); },
  deco(ctx, W, H, s) { if (s.c2) MORE.fade(ctx, W, H, { c: [s.c2, s.c[0], s.c2] }); else flat(ctx, W, H, s.c[0]); front(ctx, W, H, s.draw, { R: s.R || 0.94 }); },
  // a flag, square on, front and back
  flag(ctx, W, H, s) { flat(ctx, W, H, s.c[0]); front(ctx, W, H, s.draw, { R: 1 }); },
  mug(ctx, W, H, s, r) { if (s.base) s.base(ctx, W, H, s, r); else { const a = hex(s.c[0]); paintFn(ctx, W, H, (lon, lat) => mix(a, black, clamp(-lat) * 0.18)); } front(ctx, W, H, (p) => s.draw(p, s), { back: false }); if (s.behind) front(ctx, W, H, s.behind, { back: true }); },
  poolball(ctx, W, H, s) { const [col, ink = '#111111'] = s.c; if (s.stripe) { flat(ctx, W, H, '#f6f1e4'); ctx.fillStyle = col; ctx.fillRect(0, H * 0.28, W, H * 0.44); } else flat(ctx, W, H, col); if (!s.n) stamp(ctx, W, H, spread(6), 0.045, (c) => pen(c).el(0, 0, 1, 1, '#d8202f')); if (s.n) front(ctx, W, H, (p) => p.el(0, 0, 0.42, 0.42, '#fbf8ef').tx(String(s.n), 0, 0, s.n > 9 ? 0.42 : 0.52, '#111')); },
};
function stars(ctx, W, H, r, n) { for (let i = 0; i < n; i++) { const p = Math.asin(r() * 2 - 1); ctx.globalAlpha = 0.4 + r() * 0.6; ctx.fillStyle = '#fff'; const q = (r() < 0.15 ? 2.4 : 1.3) * H / 128, x = r() * W, y = (0.5 - p / Math.PI) * H; ctx.fillRect(x, y, q / Math.max(0.3, Math.cos(p)), q); } ctx.globalAlpha = 1; }

// ---------------- faces: eyes, mouths and bits ----------------
const eye = (p, x, y, r = 0.17, look = 0, col = '#fff', ink = '#161018') => p.el(x, y, r, r * 1.15, col).el(x + look * r, y + r * 0.15, r * 0.52, r * 0.6, ink).el(x + look * r - r * 0.18, y - r * 0.15, r * 0.17, r * 0.17, '#fff');
const eyes = (p, gap = 0.3, y = -0.15, r, look) => { eye(p, -gap, y, r, look); return eye(p, gap, y, r, look); };
const dots = (p, gap = 0.28, y = -0.15, r = 0.09, col = '#161018') => p.el(-gap, y, r, r * 1.3, col).el(gap, y, r, r * 1.3, col);
const smile = (p, y = 0.18, w = 0.38, d = 0.3, col = '#161018', lw = 0.075) => p.cv(lw, col, -w, y, 0, y + d * 2, w, y);
const grin = (p, y = 0.15, w = 0.44, d = 0.42, teeth = true) => { const c = p.c; c.fillStyle = '#5a1020'; c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + d * 2, w, y); c.closePath(); c.fill(); if (teeth) { c.save(); c.clip(); p.re(-w, y, w * 2, d * 0.32, '#fff'); c.restore(); } return p; };
const brow = (p, x, y, w, tilt, col = '#161018', lw = 0.07) => p.ln(lw, col, x - w, y - tilt, x + w, y + tilt);
const ears = (p, x, y, r, out, inn) => { for (const s of [-1, 1]) p.el(s * x, y, r, r, out).el(s * x, y, r * 0.58, r * 0.58, inn); return p; };
const points = (p, x, y, w, h, out, inn) => { for (const s of [-1, 1]) p.po(out, s * (x - w), y, s * (x + w * 0.35), y - h, s * (x + w), y + h * 0.35).po(inn, s * (x - w * 0.45), y, s * (x + w * 0.3), y - h * 0.62, s * (x + w * 0.62), y + h * 0.15); return p; };
const nose = (p, y, w, h, col) => p.el(0, y, w, h, col);
const whisk = (p, y, col) => { for (const s of [-1, 1]) for (const d of [-0.07, 0.02, 0.11]) p.ln(0.022, col, s * 0.36, y + d * 0.6, s * 0.78, y + d * 1.8); return p; };

// ---------------- the box ----------------
export const CATS = [
  ['old', 'Originals', '🔮'], ['faces', 'Faces', '😎'], ['animals', 'Animals', '🐯'], ['food', 'Food', '🍩'], ['party', 'Party', '🎉'], ['aussie', 'Aussie', '🦘'], ['sport', 'Sport', '⚽'], ['space', 'Space', '🪐'],
  ['glass', 'Glass', '🫧'], ['gems', 'Gems & metal', '💎'], ['pattern', 'Patterns', '🧩'], ['stick', 'Stickers', '🍕'], ['pool', 'Pool balls', '🎱'], ['flags', 'Flags', '🏁'], ['won', 'Winners only', '🏆'],
];
export const DESIGNS = [];
const cat = (name, ...rows) => { for (const [id, title, nick, p, c, o] of rows) DESIGNS.push({ id, name: title, nick, cat: name, type: typeof p === 'string' ? p : 'own', paint: typeof p === 'function' ? p : null, c, ...o }); };
const draw = (f, o = {}) => ({ draw: f, ...o });

cat('faces',
  ['f_cool', 'Cool Guy', 'Cool Hand Luke', 'mug', ['#ffd23f'], draw((p) => { p.po('#111018', -0.68, -0.32, 0.68, -0.32, 0.62, -0.02, 0.4, 0.12, 0.14, 0.02, 0, -0.16, -0.14, 0.02, -0.4, 0.12, -0.62, -0.02).ln(0.06, '#5d7dff', -0.52, -0.2, -0.3, -0.2).ln(0.06, '#5d7dff', 0.2, -0.2, 0.42, -0.2); smile(p, 0.3, 0.36, 0.17); })],
  ['f_love', 'Love Struck', 'Heart Eyes', 'mug', ['#ffcf3a'], draw((p) => { p.sh('heart', -0.32, -0.16, 0.27, '#e8174a').sh('heart', 0.32, -0.16, 0.27, '#e8174a'); grin(p, 0.2); })],
  ['f_lol', 'LOL', 'Sir Laughs', 'mug', ['#ffd84a'], draw((p) => { for (const s of [-1, 1]) p.cv(0.08, '#3a2200', s * 0.5, -0.12, s * 0.3, -0.42, s * 0.12, -0.12).el(s * 0.62, 0.1, 0.1, 0.18, '#4ab8ff'); grin(p, 0.08, 0.5, 0.5); })],
  ['f_wink', 'Cheeky Wink', 'Winky', 'mug', ['#ffca2c'], draw((p) => { eye(p, -0.3, -0.18); p.ln(0.08, '#2b1a00', 0.14, -0.16, 0.46, -0.2); smile(p, 0.16, 0.4, 0.26); p.el(0.14, 0.52, 0.15, 0.19, '#ff5a7d'); })],
  ['f_zany', 'Zany', 'Loose Unit', 'mug', ['#ffe14d'], draw((p) => { eye(p, -0.3, -0.2, 0.25, 0.3); eye(p, 0.32, -0.16, 0.16, -0.3); grin(p, 0.18, 0.46, 0.38); p.el(0.05, 0.6, 0.18, 0.2, '#ff4f78').ln(0.025, '#c02752', 0.05, 0.48, 0.05, 0.68); })],
  ['f_drunk', 'Tipsy', 'One Too Many', 'mug', ['#ffb59a'], draw((p) => { for (const s of [-1, 1]) p.ring(s * 0.3, -0.18, 0.17, 0.17, 0.045, '#4b1a10').ring(s * 0.3, -0.18, 0.08, 0.08, 0.045, '#4b1a10').el(s * 0.56, 0.16, 0.17, 0.1, '#ff5a5a'); p.cv(0.07, '#4b1a10', -0.3, 0.4, -0.12, 0.24, 0, 0.4).cv(0.07, '#4b1a10', 0, 0.4, 0.14, 0.56, 0.32, 0.38).el(0, 0.08, 0.13, 0.11, '#ff6a5a'); })],
  ['f_sick', 'Never Again', 'Green Gills', 'mug', ['#9fd84f'], draw((p) => { for (const s of [-1, 1]) p.ln(0.07, '#22400a', s * 0.44, -0.28, s * 0.18, -0.16).ln(0.07, '#22400a', s * 0.44, -0.06, s * 0.18, -0.16); p.el(0, 0.4, 0.3, 0.2, '#6da826').ln(0.05, '#22400a', -0.24, 0.4, -0.08, 0.34, 0.08, 0.44, 0.24, 0.38); })],
  ['f_shock', 'Oh No', 'Gasper', 'mug', ['#7fd0ff'], draw((p) => { eyes(p, 0.3, -0.18, 0.2); p.el(0, 0.42, 0.17, 0.25, '#4a1022'); brow(p, -0.3, -0.52, 0.14, -0.06); brow(p, 0.3, -0.52, 0.14, 0.06); })],
  ['f_angry', 'Raging', 'Fuming Fred', 'mug', ['#ff4b33'], draw((p) => { eyes(p, 0.28, -0.08, 0.15); brow(p, -0.32, -0.32, 0.2, 0.1, '#3d0505', 0.1); brow(p, 0.32, -0.32, 0.2, -0.1, '#3d0505', 0.1); p.re(-0.36, 0.3, 0.72, 0.24, '#fff').ln(0.05, '#3d0505', -0.36, 0.3, 0.36, 0.3, 0.36, 0.54, -0.36, 0.54, -0.36, 0.3).ln(0.035, '#3d0505', -0.36, 0.42, 0.36, 0.42); for (const x of [-0.18, 0, 0.18]) p.ln(0.035, '#3d0505', x, 0.3, x, 0.54); })],
  ['f_kiss', 'Midnight Kiss', 'Smoochie', 'mug', ['#ff9ec4'], draw((p) => { p.cv(0.075, '#5a0f33', -0.46, -0.16, -0.3, -0.02, -0.14, -0.16).cv(0.075, '#5a0f33', 0.46, -0.16, 0.3, -0.02, 0.14, -0.16); for (const s of [-1, 1]) p.el(s * 0.1, 0.32, 0.15, 0.1, '#d6154b', s * 0.35).el(s * 0.5, 0.14, 0.13, 0.08, '#ff6fa3'); p.el(0, 0.42, 0.2, 0.11, '#d6154b').ln(0.03, '#7d0628', -0.2, 0.36, 0, 0.39, 0.2, 0.36).sh('heart', 0.55, -0.42, 0.15, '#e8174a', 0.2); })],
  ['f_nerd', 'Brainiac', 'Professor Roll', 'mug', ['#ffd76b'], draw((p) => { eyes(p, 0.32, -0.14, 0.13); for (const s of [-1, 1]) p.ring(s * 0.32, -0.14, 0.25, 0.25, 0.06, '#15121c'); p.ln(0.06, '#15121c', -0.08, -0.16, 0.08, -0.16); smile(p, 0.3, 0.3, 0.14); p.re(-0.09, 0.4, 0.08, 0.13, '#fff').re(0.01, 0.4, 0.08, 0.13, '#fff'); })],
  ['f_stash', 'Moustache', 'Major Whiskers', 'mug', ['#f0b98a'], draw((p) => { dots(p, 0.27, -0.22, 0.08); brow(p, -0.28, -0.44, 0.15, -0.03, '#4a2811', 0.09); brow(p, 0.28, -0.44, 0.15, 0.03, '#4a2811', 0.09); for (const s of [-1, 1]) { p.el(s * 0.22, 0.2, 0.27, 0.13, '#4a2811', s * 0.25); p.cv(0.09, '#4a2811', s * 0.4, 0.24, s * 0.66, 0.3, s * 0.62, 0.06); } p.el(0, 0.02, 0.13, 0.11, '#dd9a68'); })],
  ['f_star', 'Star Struck', 'Fanboy', 'mug', ['#ffcf33'], draw((p) => { p.sh('star', -0.32, -0.16, 0.3, '#ff3d7f').sh('star', 0.32, -0.16, 0.3, '#ff3d7f'); grin(p, 0.18, 0.46, 0.44); })],
  ['f_sleep', 'Snoozer', 'Nana Nap', 'mug', ['#a9b8ff'], draw((p) => { for (const s of [-1, 1]) p.cv(0.07, '#1f2560', s * 0.46, -0.1, s * 0.3, 0.06, s * 0.14, -0.1); p.el(0, 0.32, 0.1, 0.13, '#1f2560').tx('Z', 0.42, -0.5, 0.32, '#fff').tx('z', 0.66, -0.28, 0.24, '#fff'); })],
  ['f_robot', 'Robot', 'Beep Boop', 'mug', ['#a8b4c4'], draw((p) => { p.re(-0.56, -0.4, 1.12, 0.42, '#26303f'); for (const s of [-1, 1]) p.re(s * 0.3 - 0.12, -0.3, 0.24, 0.22, '#3ff5ff').re(s * 0.3 - 0.05, -0.24, 0.1, 0.1, '#fff'); p.re(-0.4, 0.2, 0.8, 0.22, '#26303f'); for (let i = 0; i < 5; i++) p.re(-0.35 + i * 0.15, 0.24, 0.1, 0.14, i % 2 ? '#ff4b5c' : '#ffd23f'); for (const [x, y] of [[-0.72, 0.1], [0.72, 0.1], [-0.5, 0.58], [0.5, 0.58]]) p.el(x, y, 0.055, 0.055, '#6d798b'); })],
  ['f_alien', 'Alien', 'Zorp', 'mug', ['#7be04a'], draw((p) => { for (const s of [-1, 1]) p.el(s * 0.31, -0.08, 0.2, 0.33, '#0d0f14', s * -0.5).el(s * 0.36, -0.2, 0.05, 0.08, '#fff', s * -0.5); p.el(-0.06, 0.32, 0.025, 0.04, '#245a0c').el(0.06, 0.32, 0.025, 0.04, '#245a0c').cv(0.045, '#245a0c', -0.15, 0.5, 0, 0.58, 0.15, 0.5); })],
  ['f_skull', 'Skull', 'Bones', 'mug', ['#f2eee2'], draw((p) => { for (const s of [-1, 1]) p.el(s * 0.31, -0.12, 0.23, 0.25, '#16121b', s * 0.2).el(s * 0.3, -0.08, 0.05, 0.05, '#ff3b3b'); p.po('#16121b', 0, 0.1, -0.1, 0.3, 0.1, 0.3); p.re(-0.36, 0.44, 0.72, 0.045, '#16121b'); for (let i = -2; i <= 2; i++) p.ln(0.045, '#16121b', i * 0.14, 0.36, i * 0.14, 0.58); })],
  ['f_pump', 'Jack-o’-Lantern', 'Spooky Jack', 'mug', ['#ff8a1c'], draw((p) => { for (const s of [-1, 1]) p.po('#ffe75a', s * 0.5, -0.02, s * 0.14, -0.02, s * 0.34, -0.38); p.po('#ffe75a', 0, 0, -0.08, 0.14, 0.08, 0.14).po('#ffe75a', -0.58, 0.18, -0.3, 0.3, -0.2, 0.22, -0.1, 0.32, 0.1, 0.32, 0.2, 0.22, 0.3, 0.3, 0.58, 0.18, 0.36, 0.56, 0.18, 0.5, 0.08, 0.62, -0.08, 0.62, -0.18, 0.5, -0.36, 0.56); }, { base: (ctx, W, H) => paintFn(ctx, W, H, (lon, lat) => shade([255, 138, 28], 0.72 + 0.32 * Math.pow(Math.abs(Math.cos(lon * 5)), 0.5))) })],
  ['f_zombie', 'Zombie', 'Brainzzz', 'mug', ['#8fae6a'], draw((p) => { eye(p, -0.3, -0.16, 0.2, 0, '#f4f0c8'); eye(p, 0.32, -0.12, 0.13, 0.2, '#ffd7d7'); p.el(0.32, 0.06, 0.18, 0.05, '#6b4a78').ln(0.05, '#3b2430', -0.4, 0.36, 0.36, 0.3); for (let i = 0; i < 5; i++) p.ln(0.035, '#3b2430', -0.32 + i * 0.15, 0.24, -0.3 + i * 0.15, 0.46); p.ln(0.045, '#8c2338', 0.12, -0.62, 0.42, -0.44).ln(0.035, '#8c2338', 0.2, -0.46, 0.28, -0.62).ln(0.035, '#8c2338', 0.3, -0.42, 0.38, -0.56); })],
  ['f_ninja', 'Ninja', 'Silent Steve', 'mug', ['#1c1b26'], draw((p) => { p.po('#f1c7a0', -0.74, -0.24, 0.74, -0.24, 0.7, 0.12, -0.7, 0.12); eyes(p, 0.3, -0.05, 0.12); brow(p, -0.3, -0.2, 0.17, 0.05); brow(p, 0.3, -0.2, 0.17, -0.05); p.re(-0.9, -0.46, 1.8, 0.16, '#d6203a').el(0, -0.38, 0.12, 0.09, '#e8e4da'); })],
  ['f_pirate', 'Pirate', 'Captain Skol', 'mug', ['#e9b184'], draw((p) => { p.po('#c5203b', -1, -0.32, 1, -0.32, 1, -1, -1, -1); for (const [x, y] of [[-0.45, -0.5], [0, -0.55], [0.45, -0.5]]) p.el(x, y, 0.07, 0.07, '#fff'); p.ln(0.05, '#111', -0.9, -0.3, 0.7, 0.16).el(0.3, -0.06, 0.21, 0.19, '#111'); eye(p, -0.3, -0.06, 0.14); p.cv(0.06, '#4c1f12', -0.3, 0.34, 0, 0.54, 0.34, 0.26).re(0.08, 0.38, 0.09, 0.09, '#ffd23f'); })],
  ['f_vamp', 'Vampire', 'Count Drinkula', 'mug', ['#e4e0ee'], draw((p) => { p.po('#17121f', -1, -1, 1, -1, 0.86, -0.1, 0.5, -0.5, 0, -0.22, -0.5, -0.5, -0.86, -0.1); for (const s of [-1, 1]) eye(p, s * 0.28, -0.04, 0.13, 0, '#fff', '#c00c25'); p.cv(0.05, '#5a0a1c', -0.34, 0.32, 0, 0.44, 0.34, 0.32); for (const s of [-1, 1]) p.po('#fff', s * 0.24, 0.35, s * 0.1, 0.37, s * 0.16, 0.56); p.el(0.17, 0.62, 0.03, 0.05, '#d3112f'); })],
  ['f_clown', 'Clown', 'Giggles', 'mug', ['#fff4ea'], draw((p) => { for (const s of [-1, 1]) p.el(s * 0.86, -0.3, 0.24, 0.32, '#ff5a1f').el(s * 0.3, -0.16, 0.2, 0.26, '#4db6ff').el(s * 0.3, -0.14, 0.08, 0.1, '#111'); p.el(0, 0.36, 0.5, 0.25, '#e4153c').el(0, 0.32, 0.36, 0.12, '#fff4ea').cv(0.05, '#5a0a1c', -0.34, 0.33, 0, 0.56, 0.34, 0.33).el(0, 0.06, 0.18, 0.17, '#ff2440').el(-0.05, 0, 0.05, 0.05, '#ffb3bd'); })],
  ['f_cyc', 'Cyclops', 'Keep An Eye', 'mug', ['#8a5bd6'], draw((p) => { p.el(0, -0.12, 0.4, 0.42, '#fff').el(0, -0.08, 0.22, 0.24, '#20c0a0').el(0, -0.08, 0.12, 0.14, '#111').el(-0.07, -0.16, 0.05, 0.05, '#fff').cv(0.12, '#6b3fb3', -0.42, -0.26, 0, -0.76, 0.42, -0.26); grin(p, 0.38, 0.32, 0.18); })],
  ['f_eye', 'Eyeball', 'Eye Spy', 'mug', ['#fbf7f2'], draw((p) => { p.el(0, 0, 0.5, 0.5, '#1e6fd0').el(0, 0, 0.42, 0.42, '#46a7f0'); for (let i = 0; i < 28; i++) { const a = i * 0.2244; p.ln(0.025, i % 2 ? '#1e6fd0' : '#a5dcff', Math.cos(a) * 0.24, Math.sin(a) * 0.24, Math.cos(a) * 0.44, Math.sin(a) * 0.44); } p.el(0, 0, 0.22, 0.22, '#0b0a10').el(-0.14, -0.16, 0.1, 0.1, '#fff'); }, { base: (ctx, W, H, s, r) => { flat(ctx, W, H, '#fbf7f2'); ctx.strokeStyle = '#d2263a'; ctx.lineWidth = H / 110; for (let i = 0; i < 26; i++) { let x = r() * W, y = H * (0.2 + r() * 0.6); ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * W * 0.06; y += (r() - 0.5) * H * 0.09; ctx.lineTo(x, y); } ctx.stroke(); } } })],
  ['f_mummy', 'Mummy', 'Yo Mumma', 'mug', ['#e6d8b4'], draw((p) => { p.po('#2a2016', -0.62, -0.26, 0.62, -0.22, 0.6, 0.06, -0.6, 0.02); eyes(p, 0.28, -0.1, 0.11); }, { base: (ctx, W, H) => paintFn(ctx, W, H, (lon, lat) => { const v = lat * 5.2 + Math.sin(lon * 2 + Math.floor(lat * 5.2) * 2.1) * 0.32, f = v - Math.floor(v); return shade([230, 216, 180], f < 0.08 ? 0.6 : 0.88 + f * 0.16); }) })],
);

const furry = (light, o = {}) => ({ base: (ctx, W, H, s) => { const a = hex(s.c[0]), b = hex(light); paint3(ctx, W, H, (x, y, z) => mix(a, b, o.belly ? smooth(0.3, 0.75, z * 0.75 - y * 0.55) : 0)); } });
cat('animals',
  ['a_cow', 'Cow', 'Moo-ving On', 'mug', ['#ffffff'], draw((p) => { p.el(0, 0.3, 0.5, 0.33, '#ffb6c4').el(-0.18, 0.28, 0.07, 0.1, '#8c4a5b').el(0.18, 0.28, 0.07, 0.1, '#8c4a5b'); dots(p, 0.3, -0.24, 0.1); smile(p, 0.46, 0.18, 0.06, '#8c4a5b', 0.04); }, { base: (ctx, W, H) => { const N = noise3('cow'); paint3(ctx, W, H, (x, y, z) => (N.fbm(x * 1.7 + 4, y * 1.7, z * 1.7, 2) > 0.55 ? [28, 24, 28] : [250, 248, 244])); } })],
  ['a_panda', 'Panda', 'Bamboozle', 'mug', ['#f7f5f0'], draw((p) => { ears(p, 0.62, -0.62, 0.24, '#17141b', '#2b2731'); for (const s of [-1, 1]) p.el(s * 0.32, -0.08, 0.2, 0.26, '#17141b', s * 0.5).el(s * 0.29, -0.1, 0.075, 0.085, '#fff').el(s * 0.28, -0.09, 0.045, 0.055, '#000'); nose(p, 0.2, 0.12, 0.08, '#17141b'); smile(p, 0.32, 0.16, 0.07, '#17141b', 0.045); })],
  ['a_pig', 'Pig', 'Hamlet', 'mug', ['#ff9fb6'], draw((p) => { points(p, 0.52, -0.5, 0.2, 0.26, '#f47a98', '#d95b7c'); dots(p, 0.32, -0.16, 0.08); p.el(0, 0.18, 0.3, 0.22, '#f47a98').el(-0.11, 0.18, 0.055, 0.09, '#a8324f').el(0.11, 0.18, 0.055, 0.09, '#a8324f'); smile(p, 0.44, 0.2, 0.08, '#a8324f', 0.05); })],
  ['a_frog', 'Frog', 'Ribbit Rob', 'mug', ['#56c13c'], draw((p) => { for (const s of [-1, 1]) { p.el(s * 0.4, -0.46, 0.27, 0.27, '#7ade5c'); eye(p, s * 0.4, -0.46, 0.18); p.el(s * 0.58, 0.16, 0.13, 0.08, '#ff9aa8'); } p.cv(0.07, '#1d5410', -0.62, 0.12, 0, 0.62, 0.62, 0.12).el(-0.06, -0.06, 0.025, 0.035, '#1d5410').el(0.06, -0.06, 0.025, 0.035, '#1d5410'); })],
  ['a_koala', 'Koala', 'Gumleaf', 'mug', ['#9aa3b0'], draw((p) => { ears(p, 0.68, -0.42, 0.3, '#808997', '#f3d9e0'); dots(p, 0.3, -0.12, 0.085); p.el(0, 0.12, 0.15, 0.25, '#1d1c24').el(-0.05, 0.02, 0.04, 0.07, '#565566'); smile(p, 0.46, 0.17, 0.07, '#1d1c24', 0.045); })],
  ['a_cat', 'Ginger Cat', 'Purrcy', 'mug', ['#f2953c'], draw((p) => { points(p, 0.5, -0.5, 0.24, 0.42, '#d9762a', '#ffb7ae'); for (const s of [-1, 1]) p.el(s * 0.3, -0.12, 0.15, 0.17, '#b9f06a').el(s * 0.3, -0.12, 0.045, 0.15, '#111'); for (const x of [-0.14, 0, 0.14]) p.ln(0.06, '#c25f18', x, -0.64, x * 0.8, -0.42); p.el(0, 0.3, 0.27, 0.18, '#fff1de').po('#e8607a', -0.08, 0.14, 0.08, 0.14, 0, 0.24).cv(0.035, '#5b2a10', -0.16, 0.3, -0.06, 0.38, 0, 0.26).cv(0.035, '#5b2a10', 0.16, 0.3, 0.06, 0.38, 0, 0.26); whisk(p, 0.22, '#fff'); })],
  ['a_black', 'Black Cat', 'Bad Luck', 'mug', ['#1f1c2a'], draw((p) => { points(p, 0.5, -0.5, 0.24, 0.42, '#0f0d16', '#57415f'); for (const s of [-1, 1]) p.el(s * 0.3, -0.1, 0.19, 0.17, '#ffd837').el(s * 0.3, -0.1, 0.05, 0.16, '#0a0910'); p.po('#e08a9f', -0.07, 0.15, 0.07, 0.15, 0, 0.23); smile(p, 0.3, 0.14, 0.06, '#8c7f9c', 0.035); whisk(p, 0.24, '#cfc7dc'); })],
  ['a_dog', 'Good Boy', 'Fetch', 'mug', ['#d9a05b'], draw((p) => { for (const s of [-1, 1]) p.el(s * 0.72, -0.12, 0.2, 0.42, '#7a4520', s * 0.25); p.el(0, 0.24, 0.36, 0.3, '#fff0d8'); dots(p, 0.28, -0.18, 0.1, '#1c1210'); p.el(0, 0.1, 0.14, 0.1, '#1c1210').ln(0.04, '#1c1210', 0, 0.18, 0, 0.32).cv(0.04, '#1c1210', -0.2, 0.3, -0.08, 0.42, 0, 0.32).cv(0.04, '#1c1210', 0.2, 0.3, 0.08, 0.42, 0, 0.32).el(0, 0.5, 0.1, 0.14, '#ff5f7c'); })],
  ['a_fox', 'Fox', 'Sly Guy', 'mug', ['#ee6a1f'], draw((p) => { points(p, 0.52, -0.46, 0.24, 0.46, '#c74f10', '#2a1510'); for (const s of [-1, 1]) p.po('#fff6ea', s * 0.9, 0, s * 0.18, 0.06, 0, 0.62, s * 0.5, 0.62); dots(p, 0.3, -0.1, 0.085, '#1a0f0a'); nose(p, 0.42, 0.11, 0.09, '#1a0f0a'); })],
  ['a_bear', 'Bear', 'Grizz', 'mug', ['#8a5a33'], draw((p) => { ears(p, 0.56, -0.58, 0.2, '#6e4422', '#c99568'); p.el(0, 0.26, 0.32, 0.25, '#d6a878'); dots(p, 0.28, -0.12, 0.08); nose(p, 0.14, 0.13, 0.09, '#1c110a'); smile(p, 0.3, 0.15, 0.07, '#1c110a', 0.045); })],
  ['a_bunny', 'Bunny', 'Hop Along', 'mug', ['#f4eef0'], draw((p) => { for (const s of [-1, 1]) p.el(s * 0.26, -0.66, 0.13, 0.36, '#e6dbe0', s * 0.2).el(s * 0.26, -0.64, 0.065, 0.26, '#ff9fb9', s * 0.2).el(s * 0.5, 0.18, 0.12, 0.08, '#ffb7ca'); dots(p, 0.28, -0.04, 0.09); p.po('#ff6f94', -0.07, 0.14, 0.07, 0.14, 0, 0.22).ln(0.035, '#8f6675', 0, 0.22, 0, 0.32).re(-0.09, 0.34, 0.085, 0.14, '#fff').re(0.005, 0.34, 0.085, 0.14, '#fff').ln(0.02, '#8f6675', -0.09, 0.34, 0.09, 0.34, 0.09, 0.48, -0.09, 0.48, -0.09, 0.34); })],
  ['a_lion', 'Lion', 'King Rollo', 'mug', ['#c8641b'], draw((p) => { for (let i = 0; i < 18; i++) { const a = i * 0.349; p.el(Math.cos(a) * 0.72, Math.sin(a) * 0.72, 0.2, 0.2, i % 2 ? '#a8480d' : '#dd7a26'); } p.el(0, 0, 0.66, 0.64, '#f7c062').el(0, 0.24, 0.26, 0.18, '#fff0d0'); dots(p, 0.25, -0.12, 0.08); p.po('#5a2a10', -0.11, 0.08, 0.11, 0.08, 0, 0.2); smile(p, 0.26, 0.16, 0.07, '#5a2a10', 0.045); })],
  ['a_owl', 'Owl', 'Hoo Dat', 'mug', ['#7b5638'], draw((p) => { points(p, 0.44, -0.52, 0.16, 0.26, '#5f3f27', '#5f3f27'); for (const s of [-1, 1]) p.el(s * 0.3, -0.12, 0.31, 0.31, '#e8cfa5').el(s * 0.3, -0.12, 0.21, 0.21, '#ffb81f').el(s * 0.3, -0.12, 0.12, 0.12, '#111').el(s * 0.3 - 0.05, -0.18, 0.04, 0.04, '#fff'); p.po('#f08a1c', -0.09, 0.06, 0.09, 0.06, 0, 0.28); for (const [x, y] of [[-0.2, 0.46], [0, 0.42], [0.2, 0.46], [-0.1, 0.62], [0.1, 0.62]]) p.cv(0.04, '#e8cfa5', x - 0.08, y, x, y + 0.12, x + 0.08, y); })],
  ['a_chick', 'Chick', 'Nugget', 'mug', ['#ffe04a'], draw((p) => { dots(p, 0.3, -0.12, 0.09); p.po('#ff8a1c', -0.15, 0.08, 0.15, 0.08, 0, 0.32); for (const s of [-1, 1]) p.el(s * 0.52, 0.16, 0.12, 0.08, '#ffb02a'); for (const a of [-0.4, 0, 0.4]) p.el(Math.sin(a) * 0.3, -0.76, 0.05, 0.15, '#f7bd16', a); })],
  ['a_monkey', 'Monkey', 'Cheeky Monkey', 'mug', ['#7a4a2a'], draw((p) => { ears(p, 0.78, -0.02, 0.22, '#6a3d20', '#efc299'); for (const s of [-1, 1]) p.el(s * 0.22, -0.16, 0.27, 0.27, '#f3cda6'); p.el(0, 0.24, 0.45, 0.33, '#f3cda6'); dots(p, 0.22, -0.16, 0.09); p.el(-0.05, 0.1, 0.03, 0.03, '#6a3d20').el(0.05, 0.1, 0.03, 0.03, '#6a3d20'); smile(p, 0.26, 0.28, 0.14, '#6a3d20', 0.05); })],
  ['a_peng', 'Penguin', 'Waddles', 'mug', ['#1d2233'], draw((p) => { for (const s of [-1, 1]) p.el(s * 0.24, -0.08, 0.32, 0.36, '#fff'); p.el(0, 0.38, 0.46, 0.4, '#fff'); dots(p, 0.24, -0.14, 0.085); p.po('#ffa01c', -0.15, 0.04, 0.15, 0.04, 0, 0.22).el(-0.44, 0.12, 0.1, 0.06, '#ffc1cc').el(0.44, 0.12, 0.1, 0.06, '#ffc1cc'); })],
  ['a_shark', 'Shark', 'Finn', 'mug', ['#6d8aa3'], draw((p) => { dots(p, 0.46, -0.24, 0.08, '#0c1016'); p.po('#7d1026', -0.6, 0.12, 0.6, 0.12, 0.4, 0.5, -0.4, 0.5); for (let i = 0; i < 6; i++) p.po('#fff', -0.58 + i * 0.195, 0.12, -0.4 + i * 0.195, 0.12, -0.49 + i * 0.195, 0.28).po('#fff', -0.42 + i * 0.14, 0.5, -0.29 + i * 0.14, 0.5, -0.355 + i * 0.14, 0.38); }, { base: (ctx, W, H) => paint3(ctx, W, H, (x, y, z) => mix([232, 240, 246], [98, 128, 154], smooth(-0.28, -0.12, y))) })],
  ['a_octo', 'Octopus', 'Eight Arms Al', 'mug', ['#c0468f'], draw((p) => { eyes(p, 0.28, -0.16, 0.19); smile(p, 0.18, 0.22, 0.1, '#5b1240', 0.055); }, { base: (ctx, W, H) => paint3(ctx, W, H, (x, y, z, lon, lat) => { const c = [192, 70, 143], q = Math.abs(((lon / 6.2832) * 8 + 40) % 1 - 0.5); if (lat < -0.35) { const sk = (lat * 6) % 1; return q > 0.42 ? shade(c, 0.45) : q < 0.14 && Math.abs(sk + 0.5) < 0.26 ? [255, 190, 224] : c; } return mix(c, white, clamp(y - 0.4) * 0.35); }) })],
  ['a_lady', 'Ladybird', 'Lady Luck', (ctx, W, H) => paint3(ctx, W, H, (x, y, z, lon, lat) => { if (z > 0.72) { const e = Math.hypot(Math.abs(x) - 0.34, y - 0.22); return e < 0.12 ? white : [20, 16, 20]; } if (Math.abs(x) < 0.035 && y > -0.2) return [20, 16, 20]; for (const [a, b, c, R] of [[0.55, 0.62, 0.5, 0.2], [0.82, 0.5, -0.12, 0.22], [0.42, 0.88, -0.12, 0.2], [0.55, 0.45, -0.7, 0.2], [0.94, -0.02, 0.3, 0.2], [0.75, -0.2, -0.62, 0.2], [0.2, 0.05, -0.98, 0.14]]) if (Math.hypot(Math.abs(x) - a, y - b, z - c) < R) return [20, 16, 20]; return y < -0.62 ? [40, 30, 34] : [226, 32, 40]; }), ['#e22028']],
  ['a_leop', 'Leopard', 'Spot On', 'rosette', ['#e8b04a', '#2b1a0e', '#c8822c']],
  ['a_snowl', 'Snow Leopard', 'Snow Spot', 'rosette', ['#e9e7e4', '#2c2b33', '#b7b4b6']],
  ['a_pinkl', 'Pink Leopard', 'Party Animal', 'rosette', ['#ff7fc0', '#2a0f28', '#d6419a']],
  ['a_tiger', 'Tiger', 'Tony Stripes', 'tiger', ['#f58a1f', '#1a110d', '#fff3dc']],
  ['a_wtiger', 'White Tiger', 'Ghost Cat', 'tiger', ['#f3f1ee', '#23222b', '#dfe6ee']],
  ['a_gir', 'Giraffe', 'Stretch', 'hide', ['#b5692a', '#f6dfae', '#c97d38'], { n: 46, edge: 0.1, wob: 0.06 }],
  ['a_croc', 'Croc Skin', 'Snappy', 'hide', ['#2f6a35', '#143018', '#4f9a50'], { n: 190, edge: 0.03, wob: 0.02, dome: 1, jit: 0.3 }],
  ['a_turt', 'Turtle Shell', 'Shelly', 'hide', ['#5a7a2c', '#22300f', '#a4b84c'], { n: 34, edge: 0.05, wob: 0.01, dome: 1, jit: 0.15 }],
  ['a_snake', 'Rattlesnake', 'Sssid', 'argyle', ['#c9a96a', '#5b3b1f', '#7a5228', '#f3e3b8']],
  ['a_pea', 'Peacock', 'Show Off', (ctx, W, H, s, r) => { flat(ctx, W, H, '#0c6a6e'); stamp(ctx, W, H, spread(44, r, 0.1), 0.1, (c) => { const p = pen(c); p.el(0, 0, 1, 1.15, '#1fa37a').el(0, 0.1, 0.78, 0.86, '#d3a53a').el(0, 0.16, 0.56, 0.6, '#22c7d6').el(0, 0.24, 0.34, 0.36, '#1b2a92'); }); }, ['#0c6a6e']],
  ['a_cfish', 'Reef Fish', 'Bubbles', (ctx, W, H) => paint3(ctx, W, H, (x, y, z, lon) => { const w = Math.sin(y * 3) * 0.06, q = [Math.abs(x - 0.55 + w), Math.abs(x + 0.05 - w * 2), Math.abs(x + 0.68)], R = [0.13, 0.17, 0.09], k = q.map((v, i) => v - R[i]), m = Math.min(...k); const e = Math.hypot(x - 0.78, y - 0.16); if (e < 0.07 && Math.abs(z) > 0.3) return e < 0.035 ? white : black; return m < 0 ? white : m < 0.05 ? black : [255, 116, 20]; }), ['#ff7414']],
);

// slices: rind, flesh and pips seen front on
const slice = (rind, flesh, more) => (ctx, W, H, s, r) => { MORE.speckle(ctx, W, H, { c: [rind, s.c[1] || rind], n: 260, size: 0.012 }, r); front(ctx, W, H, (p) => { p.el(0, 0, 0.86, 0.86, flesh); more(p, r); }); };
const sprinkles = (cols, n = 170) => (ctx, W, H, s, r) => stamp(ctx, W, H, spread(n, r, 0.9), 0.026, (c, i) => { c.rotate(r() * 6); c.fillStyle = cols[i % cols.length]; c.beginPath(); c.ellipse(0, 0, 1.15, 0.36, 0, 0, 7); c.fill(); });
const RAINBOW = ['#ff3d5a', '#ffb01f', '#ffe94a', '#3fd66b', '#38a7ff', '#b45cff'];
const citrus = (p, seg, n = 9) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = 2.6 / n; p.c.fillStyle = seg; p.c.beginPath(); p.c.moveTo(Math.cos(a) * 0.1, Math.sin(a) * 0.1); p.c.lineTo(Math.cos(a - b) * 0.74, Math.sin(a - b) * 0.74); p.c.arc(0, 0, 0.74, a - b, a + b); p.c.closePath(); p.c.fill(); } };
cat('food',
  ['y_melon', 'Watermelon', 'Mel On', (ctx, W, H, s, r) => { const N = noise3('melon'); paint3(ctx, W, H, (x, y, z, lon) => { const v = Math.abs(Math.sin(lon * 5 + (N.fbm(x * 4, y * 9, z * 4, 3) - 0.5) * 2.2)); return mix([24, 84, 34], [120, 196, 84], smooth(0.35, 0.7, v)); }); front(ctx, W, H, (p) => { p.el(0, 0, 0.88, 0.88, '#d9f2b8').el(0, 0, 0.78, 0.78, '#ff4560'); for (let i = 0; i < 15; i++) { const a = i * 2.4, d = 0.18 + (i / 15) * 0.48; p.el(Math.cos(a) * d, Math.sin(a) * d, 0.035, 0.06, '#1c0d10', a + 1.57); } }, { back: false }); }, ['#2f8a3c']],
  ['y_orange', 'Orange', 'Jaffa', slice('#ff8a12', '#ffe3b0', (p) => citrus(p, '#ff9a1f')), ['#ff8a12', '#f07400']],
  ['y_limes', 'Lime Slice', 'Tequila Mate', slice('#4fae1e', '#e9ffc4', (p) => citrus(p, '#8fdb3c', 8)), ['#4fae1e', '#3c8f12']],
  ['y_lemon', 'Lemon', 'Sour Puss', slice('#ffd91f', '#fffbd6', (p) => citrus(p, '#ffe65a', 8)), ['#ffd91f', '#f0c400']],
  ['y_kiwi', 'Kiwi', 'Bro', slice('#7a5a2c', '#8fd13a', (p) => { p.el(0, 0, 0.62, 0.62, '#a8e052').el(0, 0, 0.26, 0.26, '#f4f8d2'); for (let i = 0; i < 26; i++) { const a = i * 0.2417, d = 0.36 + (i % 3) * 0.07; p.el(Math.cos(a) * d, Math.sin(a) * d, 0.022, 0.045, '#1b1c0c', a + 1.57); } }), ['#7a5a2c', '#5c421e']],
  ['y_straw', 'Strawberry', 'Berry Fast', (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z, lon) => (y > 0.62 + 0.16 * Math.abs(Math.sin(lon * 3.5)) ? [70, 170, 50] : mix([232, 24, 52], [255, 90, 90], clamp(y)))); stamp(ctx, W, H, spread(110, r, 0.2).filter((q) => q[1] < 0.58), 0.02, (c) => { c.fillStyle = '#ffe08a'; c.beginPath(); c.ellipse(0, 0, 0.55, 1, 0, 0, 7); c.fill(); }); }, ['#e81834']],
  ['y_dragon', 'Dragonfruit', 'Puff', (ctx, W, H, s, r) => { MORE.hide(ctx, W, H, { id: 'df', c: ['#ff3f8f', '#7ed957', '#e0246f'], n: 40, edge: 0.09, wob: 0.1 }, r); front(ctx, W, H, (p) => { p.el(0, 0, 0.8, 0.8, '#ff4f97').el(0, 0, 0.72, 0.72, '#fdfaf6'); for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.68; p.el(Math.cos(a) * d, Math.sin(a) * d, 0.02, 0.026, '#17131a'); } }, { back: false }); }, ['#ff3f8f']],
  ['y_avo', 'Avocado', 'Smashed Avo', (ctx, W, H, s, r) => { MORE.speckle(ctx, W, H, { c: ['#2d4a22', '#3f6330', '#20361a'], n: 300, size: 0.02 }, r); front(ctx, W, H, (p) => p.el(0, 0, 0.84, 0.84, '#b7d45a').el(0, 0, 0.74, 0.74, '#eaf0a0').el(0, 0.1, 0.36, 0.36, '#7a4a22').el(-0.1, 0, 0.1, 0.08, '#a8703c')); }, ['#2d4a22']],
  ['y_pine', 'Pineapple', 'Colada', (ctx, W, H, s, r) => { MORE.hide(ctx, W, H, { id: 'pn', c: ['#f0b323', '#8a5a10', '#ffd65a'], n: 110, edge: 0.035, wob: 0, jit: 0, dome: 1 }, r); }, ['#f0b323']],
  ['y_donut', 'Donut', 'Dough Nutt', (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z, lon) => (y > -0.12 + 0.12 * Math.sin(lon * 6) + 0.06 * Math.sin(lon * 11) ? [255, 122, 182] : [222, 160, 84])); stamp(ctx, W, H, spread(190, r, 0.8).filter((q) => q[1] > 0.14), 0.026, (c, i) => { c.rotate(r() * 6); c.fillStyle = RAINBOW[i % 6]; c.beginPath(); c.ellipse(0, 0, 1.1, 0.36, 0, 0, 7); c.fill(); }); }, ['#ff7ab6']],
  ['y_choc', 'Choc Donut', 'Cinnamon Al', (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z, lon) => (y > -0.12 + 0.12 * Math.sin(lon * 5) + 0.06 * Math.sin(lon * 9) ? [74, 40, 22] : [226, 170, 96])); stamp(ctx, W, H, spread(150, r, 0.9).filter((q) => q[1] > 0.14), 0.02, (c) => { c.fillStyle = '#fff6e0'; c.fillRect(-0.9, -0.3, 1.8, 0.6); }); }, ['#4a2816']],
  ['y_cookie', 'Choc Chip', 'Crumbs', 'speckle', ['#d99c55', '#4a2712', '#5e3318', '#3a1d0c'], { n: 55, size: 0.05 }],
  ['y_pizza', 'Pizza', 'Big Pep', (ctx, W, H, s, r) => { const N = noise3('pz'); paint3(ctx, W, H, (x, y, z) => ramp([[232, 84, 38], [255, 196, 66], [255, 226, 130]], smooth(0.32, 0.6, N.fbm(x * 3, y * 3, z * 3, 4)))); stamp(ctx, W, H, spread(22, r, 0.4), 0.11, (c) => pen(c).el(0, 0, 1, 1, '#a8241c').el(0, 0, 0.84, 0.84, '#d63a2a').el(-0.3, -0.2, 0.16, 0.12, '#f07a5a').el(0.35, 0.25, 0.14, 0.12, '#f07a5a')); stamp(ctx, W, H, spread(30, () => r(), 1.2), 0.045, (c) => { c.rotate(r() * 6); pen(c).el(0, 0, 0.9, 0.45, '#3d9438'); }); }, ['#ffc442']],
  ['y_egg', 'Fried Egg', 'Sunny Side', 'deco', ['#fdfbf5'], draw((p) => { p.el(0.02, 0.02, 0.46, 0.44, '#f09a12').el(0, 0, 0.43, 0.41, '#ffc021').el(-0.14, -0.14, 0.12, 0.09, '#fff0b0'); })],
  ['y_burger', 'Burger', 'The Lot', (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z, lon) => { const w = 0.05 * Math.sin(lon * 9), v = 0.04 * Math.sin(lon * 6 + 2); if (y > 0.22) return mix([226, 146, 62], [246, 186, 104], clamp(y)); if (y > 0.1 + w) return [116, 200, 62]; if (y > -0.02 + v) return [226, 52, 40]; if (y > -0.1 - Math.abs(w) * 1.6) return [255, 200, 44]; if (y > -0.34) return [92, 48, 24]; return [232, 162, 82]; }); stamp(ctx, W, H, spread(150, r, 0.7).filter((q) => q[1] > 0.5), 0.022, (c) => { c.rotate(r() * 6); c.fillStyle = '#fff1cc'; c.beginPath(); c.ellipse(0, 0, 1, 0.55, 0, 0, 7); c.fill(); }); }, ['#e2923e']],
  ['y_sushi', 'Sushi', 'Wasabi', (ctx, W, H, s, r) => { flat(ctx, W, H, '#12241d'); front(ctx, W, H, (p) => { p.el(0, 0, 0.8, 0.8, '#fdfcf6'); for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = 0.42 + r() * 0.34; p.el(Math.cos(a) * d, Math.sin(a) * d, 0.06, 0.035, '#ece9dc', r() * 3); } p.el(-0.12, -0.1, 0.24, 0.24, '#ff8a5c').el(0.16, 0.06, 0.18, 0.18, '#9bd65a').el(-0.06, 0.2, 0.15, 0.13, '#ffe07a').cv(0.03, '#ffc3a3', -0.3, -0.16, -0.12, -0.26, 0.06, -0.14); }); }, ['#12241d']],
  ['y_cheese', 'Swiss Cheese', 'Cheddar Bob', (ctx, W, H, s, r) => { flat(ctx, W, H, '#ffd046'); stamp(ctx, W, H, spread(34, r, 1.1), 0.06, (c) => { const k = 0.4 + r() * 1.2; pen(c).el(0, 0, k, k, '#d99a18').el(0.1 * k, 0.14 * k, k * 0.86, k * 0.86, '#f0b52c'); }); }, ['#ffd046']],
  ['y_ice', 'Neapolitan', 'Brain Freeze', 'waves', ['#ff9cb6', '#fff3dc', '#6e4026'], { n: 3 }],
  ['y_mintc', 'Peppermint', 'Fresh Prints', 'ribbon', ['#ffffff', '#e3203c', '#ffffff'], { n: 14, tw: 5 }],
  ['y_jaw', 'Jawbreaker', 'Rock Ollie', 'tiles', ['#ffffff', '#ff5d8f', '#ffd23f', '#4fc3ff', '#7ee07a', '#b78bff', '#ff9a4a'], { n: 130, jit: 0.8, edge: 0.02 }],
  ['y_beer', 'Cold Beer', 'Schooner', (ctx, W, H, s, r) => { const N = noise3('bub'); paint3(ctx, W, H, (x, y, z) => { const e = 0.36 + (N.fbm(x * 5, 0, z * 5, 2) - 0.5) * 0.3; return y > e ? mix([255, 250, 236], [236, 226, 200], N.fbm(x * 9, y * 9, z * 9, 2) * 0.8) : ramp([[214, 116, 8], [255, 178, 26], [255, 208, 80]], (y + 1) / 1.5); }); stamp(ctx, W, H, spread(120, r, 1).filter((q) => q[1] < 0.24), 0.016, (c) => { const k = 0.5 + r(); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 0.4; c.beginPath(); c.arc(0, 0, k, 0, 7); c.stroke(); }); }, ['#ffb21a']],
  ['y_wine', 'Red Wine', 'Goon Bag', 'smoke', ['#2e0412', '#7d0f2e', '#c22a50'], { k: 1.2 }],
  ['y_coffee', 'Flat White', 'Barista', (ctx, W, H) => { const N = noise3('cof'); paint3(ctx, W, H, (x, y, z) => mix([150, 92, 48], [120, 68, 32], N.fbm(x * 3, y * 3, z * 3, 3))); front(ctx, W, H, (p) => { for (let i = 5; i > 0; i--) p.sh('heart', 0, 0.1 - i * 0.03, 0.15 * i, i % 2 ? '#fff4e0' : '#b5743c'); }); }, ['#96602f']],
  ['y_bubble', 'Bubblegum', 'Pop Tart', 'smoke', ['#ff5fa8', '#ff9bcb', '#ffd3e8'], { k: 1.1 }],
);

const YEAR = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() > 5 ? 1 : 0); };
cat('party',
  ['p_year', 'New Year', 'Auld Lang', (ctx, W, H, s, r) => { MORE.fwork2(ctx, W, H, { c: ['#0d0930', '#ff3d7f', '#3de1ff', '#ffd23f'], n: 9 }, r); front(ctx, W, H, (p) => { p.c.lineJoin = 'round'; p.c.font = '900 60px Arial Black, Arial, sans-serif'; p.c.save(); p.c.scale(0.0105, 0.0105); p.c.textAlign = 'center'; p.c.textBaseline = 'middle'; p.c.strokeStyle = '#0d0930'; p.c.lineWidth = 16; p.c.strokeText(String(YEAR()), 0, 4, 160); p.c.fillStyle = '#ffd23f'; p.c.fillText(String(YEAR()), 0, 4, 160); p.c.restore(); }); }, ['#0d0930']],
  ['p_clock', 'Midnight', 'Father Time', 'deco', ['#15102e'], draw((p) => { p.el(0, 0, 0.86, 0.86, '#ffd23f').el(0, 0, 0.77, 0.77, '#fffaf0'); for (let i = 0; i < 12; i++) { const a = i * 0.5236; p.ln(i % 3 ? 0.03 : 0.065, '#15102e', Math.sin(a) * 0.7, -Math.cos(a) * 0.7, Math.sin(a) * (i % 3 ? 0.62 : 0.56), -Math.cos(a) * (i % 3 ? 0.62 : 0.56)); } p.ln(0.085, '#15102e', 0, 0.04, 0, -0.38).ln(0.055, '#e5164d', 0, 0.06, -0.05, -0.56).el(0, 0, 0.06, 0.06, '#15102e'); })],
  ['p_bub', 'Champagne', 'Dom Rollignon', (ctx, W, H, s, r) => { MORE.fade(ctx, W, H, { c: ['#fff2b8', '#f2c65a', '#d99a2a'] }); stamp(ctx, W, H, spread(170, r, 1.2), 0.018, (c) => { const k = 0.4 + r() * 1.6; c.fillStyle = 'rgba(255,255,255,0.25)'; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 0.28; c.beginPath(); c.arc(0, 0, k, 0, 7); c.fill(); c.stroke(); }); }, ['#f2c65a']],
  ['p_conf', 'Confetti', 'Party Popper', 'speckle', ['#fff8f0', ...RAINBOW], { n: 260, size: 0.026, long: 1 }],
  ['p_confd', 'Midnight Confetti', 'Late Night', 'speckle', ['#17123a', ...RAINBOW, '#ffffff'], { n: 240, size: 0.026, long: 1 }],
  ['p_stream', 'Streamers', 'Ticker Tape', 'tiedye', ['#ff3d7f', '#ffd23f', '#3de1ff', '#5cff9d']],
  ['p_fpink', 'Pink Fireworks', 'Boom Boom', (ctx, W, H, s, r) => MORE.fwork2(ctx, W, H, s, r), ['#2a0838', '#ff5fd2', '#ffa3f0', '#ffffff'], { n: 12 }],
  ['p_fgold', 'Gold Fireworks', 'Golden Hour', (ctx, W, H, s, r) => MORE.fwork2(ctx, W, H, s, r), ['#140d08', '#ffcf3f', '#fff0a8', '#ff9a1f'], { n: 12 }],
  ['p_ggold', 'Gold Glitter', 'Bling', 'glitter', ['#8a6410', '#ffd65a', '#c8931c']],
  ['p_gsil', 'Silver Glitter', 'Tinsel', 'glitter', ['#6b7280', '#e8eef6', '#a8b2c0']],
  ['p_gpink', 'Pink Glitter', 'Hens Night', 'glitter', ['#a11058', '#ff7fc4', '#e0308a']],
  ['p_gblue', 'Blue Glitter', 'Frosty Fizz', 'glitter', ['#0b2f7a', '#5fc3ff', '#1f63d0']],
  ['p_ggreen', 'Green Glitter', 'Ivy League', 'glitter', ['#0c4a26', '#5cf09a', '#1e9a4e']],
  ['p_grain', 'Rainbow Glitter', 'Mardi Gras', 'glitter', ['#b45cff'], { hue: 1 }],
  ['p_neon', 'Laser Grid', 'Synth Wave', 'grid', ['#12062e', '#ff3df0', '#3a0a5e']],
  ['p_cyan', 'Cyber Grid', 'Cipher', 'grid', ['#03121f', '#2df2ff', '#062a45']],
  ['p_floor', 'Dance Floor', 'Saturday Night', (ctx, W, H, s, r) => { flat(ctx, W, H, '#120c22'); const R = 8; for (let j = 0; j < R; j++) { const n = Math.max(4, Math.round(16 * Math.cos(((j + 0.5) / R - 0.5) * 3.1416))); for (let i = 0; i < n; i++) { ctx.fillStyle = `hsl(${Math.floor(r() * 8) * 45} 95% ${50 + r() * 18}%)`; ctx.fillRect(((i + 0.06) / n) * W, ((j + 0.07) / R) * H, (W / n) * 0.88, (H / R) * 0.86); } } }, ['#ff3d7f']],
  ['p_vinyl', 'Vinyl', 'DJ Groove', 'deco', ['#17151c'], draw((p) => { for (let i = 0; i < 9; i++) p.ring(0, 0, 0.42 + i * 0.055, 0.42 + i * 0.055, 0.012, i % 3 ? '#2f2b38' : '#4a4456'); p.el(0, 0, 0.36, 0.36, '#ff3d5a').el(0, 0, 0.05, 0.05, '#17151c').tx('45', 0, -0.17, 0.18, '#fff').ln(0.03, '#ffd23f', -0.18, 0.16, 0.18, 0.16).ln(0.03, '#ffd23f', -0.12, 0.23, 0.12, 0.23); })],
  ['p_lava', 'Lava Lamp', 'Groovy Baby', (ctx, W, H) => { const N = noise3('lava7'); paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * 1.6, y * 1.3, z * 1.6, 2), k = smooth(0.52, 0.56, n); return mix(ramp([[70, 16, 130], [168, 32, 150], [255, 80, 120]], (y + 1) / 2), ramp([[255, 220, 70], [255, 130, 30]], (n - 0.52) * 5), k); }); }, ['#a82096']],
  ['p_chip', 'Casino Chip', 'High Roller', (ctx, W, H) => { paintFn(ctx, W, H, (lon, lat) => (Math.abs(lat) < 0.3 && Math.floor((lon / 6.2832 + 0.5) * 16) % 2 ? white : [196, 20, 44])); front(ctx, W, H, (p) => { p.el(0, 0, 0.7, 0.7, '#fff').el(0, 0, 0.62, 0.62, '#c4142c').ring(0, 0, 0.52, 0.52, 0.03, '#fff').sh('spade', 0, 0, 0.34, '#fff'); }); }, ['#c4142c']],
  ['p_cards', 'Card Shark', 'Aces High', (ctx, W, H, s, r) => { flat(ctx, W, H, '#fbfaf6'); const l = ['heart', 'spade', 'diamond', 'club']; stamp(ctx, W, H, spread(44, r, 0.2), 0.085, (c, i) => { c.fillStyle = i % 2 ? '#17131f' : '#df1b3b'; SHAPES[l[i % 4]](c); }); }, ['#df1b3b']],
  ['p_dice', 'Lucky Dice', 'Snake Eyes', (ctx, W, H) => { paint3(ctx, W, H, (x, y, z) => { const a = [x, y, z], k = a.map(Math.abs), m = k.indexOf(Math.max(...k)), u = a[(m + 1) % 3] / k[m], v = a[(m + 2) % 3] / k[m], f = m * 2 + (a[m] < 0 ? 1 : 0), n = [1, 6, 3, 4, 5, 2][f], P = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]][n]; if (Math.max(Math.abs(u), Math.abs(v)) > 0.95) return [150, 10, 30]; return P.some(([a2, b2]) => Math.hypot(u - a2 * 0.5, v - b2 * 0.5) < 0.17) ? white : [222, 24, 48]; }); }, ['#de1830']],
  ['p_music', 'Music Notes', 'Sing Along', 'scatter', ['#ffe14d', '#17131f', '#ff3d7f'], { shape: 'note', n: 34, size: 0.1, rot: 0.6 }],
  ['p_spark', 'Sparkle', 'Twinkle', 'scatter', ['#7a2dff', '#ffffff', '#ffe27a', '#ffb3f5'], { c2: '#ff3dc8', shape: 'spark', n: 60, size: 0.085, vary: 1, rot: 0.3 }],
  ['p_glow', 'Glow Stick', 'Raver Dave', 'ribbon', ['#0c0a1c', '#39ff14', '#ff2df0', '#2df2ff', '#fff200'], { n: 8, tw: 3.4 }],
);
MORE.fwork2 = (ctx, W, H, s, r) => { flat(ctx, W, H, s.c[0]); ctx.lineCap = 'round'; const cols = s.c.slice(1), pts = spread(s.n || 12, r, 0.5); stamp(ctx, W, H, pts, 0.2, (c, i) => { const n = 16, k = 0.6 + r() * 0.55; for (let j = 0; j < n; j++) { const a = (j / n) * 6.283; c.strokeStyle = cols[i % cols.length]; c.lineWidth = 0.07; c.beginPath(); c.moveTo(Math.cos(a) * k * 0.3, Math.sin(a) * k * 0.3); c.lineTo(Math.cos(a) * k * 0.9, Math.sin(a) * k * 0.9); c.stroke(); c.fillStyle = cols[(i + 1) % cols.length]; c.beginPath(); c.arc(Math.cos(a) * k * 1.05, Math.sin(a) * k * 1.05, 0.055, 0, 7); c.fill(); } }); };

// lamington: chocolate, coconut and a line of jam
cat('aussie',
  ['z_fairy', 'Fairy Bread', 'Birthday Boy', (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z) => (Math.abs(y) > 0.86 ? [196, 130, 66] : [255, 248, 226])); stamp(ctx, W, H, spread(520, r, 1.2).filter((q) => Math.abs(q[1]) < 0.84), 0.0165, (c, i) => { c.fillStyle = RAINBOW[i % 6]; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); }); }, ['#fff8e2']],
  ['z_lam', 'Lamington', 'Lammo', (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z) => (Math.abs(y) < 0.07 ? [214, 24, 52] : [70, 38, 24])); stamp(ctx, W, H, spread(520, r, 1.3), 0.022, (c, i) => { c.rotate(r() * 6); c.fillStyle = i % 4 ? '#fffdf6' : '#eadfc8'; c.fillRect(-0.9, -0.2, 1.8, 0.4); }); }, ['#46261a']],
  ['z_gg', 'Green and Gold', 'Aussie Aussie', 'chevron', ['#00703c', '#ffcd00'], { n: 8 }],
  ['z_cross', 'Southern Cross', 'Under The Stars', 'deco', ['#0b1f5c'], draw((p) => { for (const [x, y, k] of [[0, 0.62, 0.17], [-0.42, -0.02, 0.17], [0.02, -0.62, 0.17], [0.4, -0.14, 0.17]]) p.sh('star7', x, y, k, '#fff'); p.sh('star', 0.2, 0.18, 0.09, '#fff'); }, { c2: '#050d2e' })],
  ['z_sun', 'Outback Sunset', 'Dusty', (ctx, W, H) => { const N = noise3('out'); paint3(ctx, W, H, (x, y, z, lon) => { const h = -0.16 + (N.fbm(x * 1.6, 0, z * 1.6, 3) - 0.5) * 0.3; if (y < h) return mix([88, 24, 16], [176, 62, 26], clamp((h - y) * 1.6)); const d = Math.hypot(Math.abs(z) > 0 ? x * (z > 0 ? 1 : -1) : x, y - 0.12); return d < 0.3 ? [255, 236, 130] : ramp([[255, 140, 40], [240, 70, 60], [120, 34, 110], [40, 16, 80]], (y + 0.1) / 1.1); }); }, ['#f0463c']],
  ['z_reef', 'The Reef', 'Reefer', (ctx, W, H, s, r) => { MORE.smoke(ctx, W, H, { id: 'rf', c: ['#0590b8', '#19c8d8', '#7ff0e0'], k: 1.8 }); stamp(ctx, W, H, spread(70, r, 1.2), 0.045, (c, i) => { const q = ['#ff6f61', '#ff9ecb', '#ffd166', '#a06cd5', '#fff1e0'][i % 5]; c.fillStyle = q; for (let k = 0; k < 7; k++) { c.beginPath(); c.arc(Math.cos(k * 0.9) * 0.7, Math.sin(k * 0.9) * 0.7, 0.4, 0, 7); c.fill(); } }); }, ['#19c8d8']],
  ['z_roo', 'Skippin’ Roos', 'Big Red', 'sticker', ['#ffe29a', '#f2b04a'], { e: '🦘', n: 18, size: 0.24 }],
  ['z_croc', 'Croc Country', 'Snapper', 'sticker', ['#cfe07a', '#6fa838'], { e: '🐊', n: 18, size: 0.23 }],
  ['z_wattle', 'Golden Wattle', 'Blossom', (ctx, W, H, s, r) => { flat(ctx, W, H, '#2f6b3a'); stamp(ctx, W, H, spread(60, r, 1), 0.09, (c, i) => { c.rotate(r() * 6); c.fillStyle = i % 2 ? '#4a8f4e' : '#3c7d44'; SHAPES.leaf(c); }); stamp(ctx, W, H, spread(150, r, 1), 0.034, (c, i) => { const k = 0.7 + r() * 0.6; pen(c).el(0, 0, k, k, '#f2b200').el(-0.15, -0.15, k * 0.65, k * 0.65, '#ffdc3a'); }); }, ['#ffcf1f']],
  ['z_magpie', 'Magpie', 'Swoop', 'mug', ['#14131a'], draw((p) => { p.po('#f7f7f5', -0.95, -0.42, -0.4, -0.75, 0, -0.62, 0.4, -0.75, 0.95, -0.42, 0.7, -0.3, 0, -0.4, -0.7, -0.3); for (const s of [-1, 1]) p.el(s * 0.3, -0.12, 0.14, 0.14, '#c2491a').el(s * 0.3, -0.12, 0.065, 0.065, '#0a0a0a'); p.po('#dfe4ea', -0.13, 0.04, 0.13, 0.04, 0, 0.62).po('#3a3d46', -0.05, 0.4, 0.05, 0.4, 0, 0.62); })],
  ['z_beach', 'Beach Towel', 'Bondi', 'waves', ['#ff5a4a', '#ffffff', '#1fa8d8', '#ffffff', '#ffd23f', '#ffffff'], { n: 12 }],
  ['z_viz', 'Hi-Vis', 'Smoko', (ctx, W, H) => paintFn(ctx, W, H, (lon, lat) => { const q = Math.abs(lat); if (q > 0.24 && q < 0.44) return (Math.floor(lon * 14 + lat * 14) & 1) ? [226, 230, 236] : [196, 202, 212]; return lat > 0.44 ? [255, 122, 20] : [214, 255, 30]; }), ['#d6ff1e']],
  ['z_dirt', 'Red Dirt', 'Broken Hill', 'rock', ['#7a2410', '#b5431c', '#de7a3a'], { k: 2.6 }],
  ['z_thong', 'Double Pluggers', 'Blowout', 'deco', ['#19b5c9'], draw((p) => { for (const s of [-1, 1]) { p.el(s * 0.36, 0, 0.27, 0.64, '#ff7a1f', s * 0.08).cv(0.085, '#ffe14d', s * 0.36, -0.36, s * 0.36 - 0.2, -0.16, s * 0.36 - 0.2, 0.1).cv(0.085, '#ffe14d', s * 0.36, -0.36, s * 0.36 + 0.2, -0.16, s * 0.36 + 0.2, 0.1); } })],
);

// seams that wrap round a ball: how far each point is from the curve
const seam = (a = 0.75) => { const b = 1 - a, c = 2 * Math.sqrt(a * b), P = Array.from({ length: 150 }, (_, i) => { const t = (i / 150) * 6.2832; return [a * Math.cos(t) + b * Math.cos(3 * t), c * Math.sin(2 * t), a * Math.sin(t) - b * Math.sin(3 * t)]; }); return (x, y, z) => { let m = 9, k = 0; for (let i = 0; i < 150; i++) { const p = P[i], d = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2; if (d < m) { m = d; k = i; } } return [Math.sqrt(m), k]; }; };
const G1 = 1.618034, PENT = [[0, 1, G1], [0, -1, G1], [0, 1, -G1], [0, -1, -G1], [1, G1, 0], [-1, G1, 0], [1, -G1, 0], [-1, -G1, 0], [G1, 0, 1], [G1, 0, -1], [-G1, 0, 1], [-G1, 0, -1]].map((p) => p.map((v) => v / 1.902113)), Q = 1 / G1;
const HEXA = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1], [0, Q, G1], [0, Q, -G1], [0, -Q, G1], [0, -Q, -G1], [Q, G1, 0], [-Q, G1, 0], [Q, -G1, 0], [-Q, -G1, 0], [G1, 0, Q], [G1, 0, -Q], [-G1, 0, Q], [-G1, 0, -Q]].map((p) => p.map((v) => v / 1.732051));
const footy = (a, b) => (ctx, W, H) => { const f = cells([...PENT, ...HEXA], [...PENT.map(() => 1 / 2.327), ...HEXA.map(() => 1 / 2.267)]); paint3(ctx, W, H, (x, y, z) => { const [k, g] = f(x, y, z); return g < 0.011 ? shade(a, 0.55) : k < 12 ? b : a; }); };
const leather = (ctx, W, H, col) => { const N = noise3('grain'); paint3(ctx, W, H, (x, y, z) => shade(col, 0.86 + 0.26 * N.n(x * 26, y * 26, z * 26))); };
cat('sport',
  ['s_soccer', 'Soccer Ball', 'Offside', footy([248, 248, 248], [22, 22, 28]), ['#f8f8f8']],
  ['s_gold', 'Golden Boot', 'Striker', footy([255, 214, 74], [120, 74, 6]), ['#ffd64a']],
  ['s_basket', 'Basketball', 'Slam Dunk', (ctx, W, H) => { const N = noise3('grain'); paint3(ctx, W, H, (x, y, z) => { const l = Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.abs(x) - (0.52 + 0.32 * y * y))); return l < 0.028 ? [24, 16, 14] : shade([232, 112, 34], 0.86 + 0.26 * N.n(x * 30, y * 30, z * 30)); }); }, ['#e87022']],
  ['s_tennis', 'Tennis Ball', 'New Balls Please', (ctx, W, H) => { const f = seam(), N = noise3('fuzz'); paint3(ctx, W, H, (x, y, z) => (f(x, y, z)[0] < 0.055 ? white : shade([214, 240, 52], 0.84 + 0.3 * N.n(x * 34, y * 34, z * 34)))); }, ['#d6f034']],
  ['s_base', 'Baseball', 'Home Run', (ctx, W, H) => { const f = seam(); paint3(ctx, W, H, (x, y, z) => { const [d, k] = f(x, y, z); return d < 0.014 ? [190, 170, 150] : d < 0.09 && k % 3 === 0 ? [214, 28, 44] : [250, 247, 240]; }); }, ['#faf7f0']],
  ['s_cricket', 'Cricket Ball', 'Howzat', (ctx, W, H) => { leather(ctx, W, H, [168, 20, 32]); paintOver(ctx, W, H, (x, y, z, lon) => { const q = Math.abs(y); if (q < 0.012) return [120, 12, 22]; for (const v of [0.035, 0.07, 0.105]) if (Math.abs(q - v) < 0.012 && Math.sin(lon * 60) > -0.2) return [250, 244, 230]; return null; }); }, ['#a81420']],
  ['s_white', 'One Day Ball', 'Six Hitter', (ctx, W, H) => { leather(ctx, W, H, [250, 248, 242]); paintOver(ctx, W, H, (x, y, z, lon) => { const q = Math.abs(y); if (q < 0.012) return [170, 166, 156]; for (const v of [0.035, 0.07, 0.105]) if (Math.abs(q - v) < 0.012 && Math.sin(lon * 60) > -0.2) return [30, 100, 60]; return null; }); }, ['#faf8f2']],
  ['s_pink', 'Day-Night Ball', 'Adelaide Test', (ctx, W, H) => { leather(ctx, W, H, [255, 74, 140]); paintOver(ctx, W, H, (x, y, z, lon) => { const q = Math.abs(y); if (q < 0.012) return [160, 20, 74]; for (const v of [0.035, 0.07, 0.105]) if (Math.abs(q - v) < 0.012 && Math.sin(lon * 60) > -0.2) return [20, 20, 26]; return null; }); }, ['#ff4a8c']],
  ['s_footy', 'Footy', 'Speccy', (ctx, W, H) => { leather(ctx, W, H, [196, 36, 26]); paintOver(ctx, W, H, (x, y, z, lon) => (Math.abs(x) < 0.012 || (Math.abs(z) < 0.012) ? [96, 12, 10] : null)); front(ctx, W, H, (p) => { p.ln(0.05, '#fbf6ea', 0, -0.5, 0, 0.5); for (let i = -4; i <= 4; i++) p.ln(0.055, '#fbf6ea', -0.12, i * 0.115, 0.12, i * 0.115); }); }, ['#c4241a']],
  ['s_yfooty', 'Night Footy', 'Torpedo Punt', (ctx, W, H) => { leather(ctx, W, H, [250, 206, 30]); paintOver(ctx, W, H, (x, y, z) => (Math.abs(x) < 0.012 || (Math.abs(z) < 0.012) ? [150, 106, 6] : null)); front(ctx, W, H, (p) => { p.ln(0.05, '#1a1620', 0, -0.5, 0, 0.5); for (let i = -4; i <= 4; i++) p.ln(0.055, '#1a1620', -0.12, i * 0.115, 0.12, i * 0.115); }); }, ['#face1e']],
  ['s_volley', 'Volleyball', 'Spike', (ctx, W, H) => paint3(ctx, W, H, (x, y, z) => { const a = [x, y, z], k = a.map(Math.abs), m = k.indexOf(Math.max(...k)), v = a[(m + 1) % 3] / k[m], u = a[(m + 2) % 3] / k[m], i = Math.floor((v + 1) * 1.5), e = Math.min(Math.abs(v + 0.333), Math.abs(v - 0.333), 1 - Math.abs(u), 1 - Math.abs(v)); return e < 0.03 ? [120, 120, 130] : [[255, 214, 40], white, [30, 92, 200]][clamp(i, 0, 2)]; }), ['#ffd628']],
  ['s_beach', 'Beach Ball', 'Bouncer', (ctx, W, H) => { const c = ['#ff3b4e', '#ffffff', '#ffd23f', '#ffffff', '#2a9df4', '#ffffff', '#3fcf6e', '#ffffff'].map(hex); paintFn(ctx, W, H, (lon, lat) => (Math.abs(lat) > 1.32 ? white : c[Math.floor((lon / 6.2832 + 0.5) * 8) % 8])); }, ['#ff3b4e']],
  ['s_golf', 'Golf Ball', 'Fore', (ctx, W, H) => { const f = cells(spread(300)); paint3(ctx, W, H, (x, y, z) => { const d = f(x, y, z)[2], q = smooth(0.9966, 0.9993, d); return shade([252, 252, 250], 1 - q * 0.24); }); }, ['#fcfcfa']],
  ['s_bowl', 'Bowling Ball', 'Gutter Ball', (ctx, W, H, s, r) => { MORE.smoke(ctx, W, H, { id: 'bowl', c: ['#160a3a', '#5a1fb0', '#2f6fe0'], k: 1.4 }); front(ctx, W, H, (p) => p.el(-0.16, -0.24, 0.12, 0.12, '#07040f').el(0.18, -0.24, 0.12, 0.12, '#07040f').el(0.02, 0.18, 0.14, 0.14, '#07040f'), { back: false }); }, ['#5a1fb0']],
  ['s_dart', 'Dart Board', 'One Eighty', 'deco', ['#141218'], draw((p) => { const c = p.c, w = (R, a, b) => { for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? a : b; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, i * 0.31416 - 0.157, i * 0.31416 + 0.157); c.fill(); } }; w(0.9, '#1c8a3f', '#d8232f'); w(0.82, '#f2e6c4', '#17141c'); w(0.52, '#1c8a3f', '#d8232f'); w(0.45, '#f2e6c4', '#17141c'); p.el(0, 0, 0.14, 0.14, '#1c8a3f').el(0, 0, 0.065, 0.065, '#d8232f'); }, { R: 1 })],
  ['s_target', 'Bullseye', 'Robin', 'deco', ['#ffffff'], draw((p) => { for (const [R, c] of [[0.95, '#e01f35'], [0.74, '#fff'], [0.54, '#e01f35'], [0.34, '#fff'], [0.16, '#e01f35']]) p.el(0, 0, R, R, c); })],
  ['s_net', 'Netball', 'Goal Attack', (ctx, W, H) => { const c = [[240, 244, 250], [30, 150, 200], [240, 244, 250], [240, 90, 160]]; paint3(ctx, W, H, (x, y, z, lon, lat) => { const v = (lon / 6.2832) * 8 + Math.sin(lat * 2) * 0.9 + 20; return v % 1 < 0.05 ? [40, 40, 60] : c[Math.floor(v) % 4]; }); }, ['#1e96c8']],
  ['s_grass', 'Lawn Bowls', 'Barefoot', (ctx, W, H, s, r) => { MORE.wood(ctx, W, H, { id: 'lb', c: ['#3a1a10', '#5e2c18'] }); front(ctx, W, H, (p) => p.ring(0, 0, 0.62, 0.62, 0.03, '#e8c878').ring(0, 0, 0.54, 0.54, 0.015, '#e8c878').el(0, 0, 0.4, 0.4, '#e8c878').sh('flower', 0, 0, 0.3, '#7a2a18')); }, ['#5e2c18']],
);
function paintOver(ctx, W, H, f) { const img = ctx.getImageData(0, 0, W, H); for (let y = 0; y < H; y++) { const lat = (0.5 - (y + 0.5) / H) * Math.PI, cl = Math.cos(lat), sy = Math.sin(lat); for (let x = 0; x < W; x++) { const lon = ((x + 0.5) / W - 0.5) * Math.PI * 2, c = f(cl * Math.sin(lon), sy, cl * Math.cos(lon), lon, lat); if (c) { const i = (y * W + x) * 4; img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; } } } ctx.putImageData(img, 0, 0); }

cat('space',
  ['o_earth', 'Earth', 'Home Planet', 'world', ['#1f6fd0', '#3f9a4a', '#b59a5c', '#0a2c6a']],
  ['o_moon', 'The Moon', 'Neil', 'rock', ['#8d8d92', '#b8b8bc', '#dcdcde'], { craters: 70 }],
  ['o_blood', 'Blood Moon', 'Howler', 'rock', ['#5e1408', '#a8341a', '#d86a3a'], { craters: 60 }],
  ['o_mars', 'Mars', 'Red Rover', 'rock', ['#8a3414', '#c4582a', '#e8995c'], { craters: 22, ice: 1 }],
  ['o_jup', 'Jupiter', 'Big Unit', 'gas', ['#e8cfa8', '#b5794a', '#f3e6cf', '#c99868', '#8f5a36'], { n: 11, spot: '#c4472a' }],
  ['o_sat', 'Saturn', 'Ringo', 'gas', ['#f0dca4', '#dcbf7c', '#f8ecc6', '#c9a566'], { n: 14, wild: 0.16 }],
  ['o_nep', 'Neptune', 'King Tide', 'gas', ['#2a5cf0', '#1c3fc0', '#5a8cff', '#3a6ff5'], { n: 9, spot: '#12267a' }],
  ['o_ura', 'Uranus', 'Go On Say It', 'gas', ['#9fe8e8', '#8adada', '#b5f2ee', '#94e0e4'], { n: 8, wild: 0.2 }],
  ['o_ven', 'Venus', 'Goddess', 'gas', ['#f0c470', '#d99a42', '#fbe0a4', '#c47e2e'], { n: 7, wild: 1.5 }],
  ['o_merc', 'Mercury', 'Quicksilver', 'rock', ['#5c5450', '#8a7f78', '#b0a49a'], { craters: 110, k: 3 }],
  ['o_plu', 'Pluto', 'Still A Planet', (ctx, W, H, s, r) => { MORE.rock(ctx, W, H, { id: 'plu', c: ['#5a3a28', '#b58f70', '#e4d2bc'], craters: 20, k: 1.6 }, r); front(ctx, W, H, (p) => p.sh('heart', 0.1, 0.12, 0.5, '#f6eee2'), { back: false }); }, ['#b58f70']],
  ['o_sun', 'The Sun', 'Hot Stuff', (ctx, W, H) => { const N = noise3('sol'); paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * 4, y * 4, z * 4, 5), m = N.fbm(x * 2 + 5, y * 2, z * 2, 3); return mix(ramp([[190, 40, 0], [255, 120, 0], [255, 196, 30], [255, 246, 170]], smooth(0.25, 0.75, n)), [90, 20, 0], smooth(0.66, 0.72, m)); }); }, ['#ffa01a']],
  ['o_hole', 'Black Hole', 'No Escape', (ctx, W, H, s, r) => { flat(ctx, W, H, '#05030c'); stars(ctx, W, H, r, 120); front(ctx, W, H, (p) => { for (let i = 22; i > 0; i--) p.ring(0, 0, 0.3 + i * 0.026, 0.3 + i * 0.026, 0.03, `hsl(${46 - i * 2.4} 100% ${78 - i * 3}% / ${1 - i / 24})`); p.el(0, 0, 0.34, 0.34, '#000').ln(0.07, '#ffe9a8', -0.95, 0, 0.95, 0).el(0, -0.06, 0.32, 0.26, '#000').ring(0, 0, 0.34, 0.34, 0.03, '#fff3cc'); }, { R: 1 }); }, ['#ff9a2a']],
  ['o_aur', 'Aurora', 'Northern Al', 'halo', ['#070b24', '#38ffa8', '#7a5cff', '#ffffff']],
  ['o_aurp', 'Pink Aurora', 'Southern Belle', 'halo', ['#10061f', '#ff5fc8', '#5a7bff', '#ffffff']],
  ['o_star', 'Starry Night', 'Stargazer', (ctx, W, H, s, r) => { MORE.fade(ctx, W, H, { c: ['#1b2a7a', '#0a0f3a', '#040616'] }); stars(ctx, W, H, r, 320); stamp(ctx, W, H, spread(16, r, 1.3), 0.05, (c) => { c.fillStyle = '#fff'; SHAPES.spark(c); }); }, ['#1b2a7a']],
  ['o_neb', 'Nebula', 'Gas Cloud', 'galaxy', ['#041428', '#1fb8c8', '#ff7a3d']],
  ['o_neb2', 'Emerald Nebula', 'Ozzy', 'galaxy', ['#03140e', '#1fd082', '#f0ff6a']],
  ['o_lava', 'Lava Planet', 'Floor Is Lava', 'lava', ['#241018', '#ff2d12', '#ffb01f']],
  ['o_icep', 'Ice Planet', 'Chill Bill', 'crackle', ['#e8f7ff', '#7ac8f0', '#2f86c8']],
  ['o_alien', 'Alien World', 'Xeno', 'world', ['#7a2dc8', '#ff8a3d', '#ffe07a', '#2a0a5a'], { cloud: 0.6 }],
  ['o_ufo', 'UFO Spotter', 'Area 51', 'sticker', ['#151038', '#3a1f7a'], { e: ['🛸', '👽', '⭐'], n: 22, size: 0.19 }],
);

cat('glass',
  ['g_blue', 'Blue Eye', 'Old Blue Eyes', 'catseye', ['#e3ecff', '#1747c9', '#6fb4ff']],
  ['g_red', 'Red Eye', 'No Sleep', 'catseye', ['#ffeceb', '#d0182c', '#ff8a7a']],
  ['g_vio', 'Violet Eye', 'Shrinking Vi', 'catseye', ['#f3eaff', '#6a22c4', '#d59bff']],
  ['g_black', 'Midnight Eye', 'Nightowl', 'catseye', ['#2a2d3a', '#ffd23f', '#fff6c4']],
  ['g_pea', 'Peach Fizz', 'Bellini', 'smoke', ['#ff8a5c', '#ffc08a', '#ffe9cc'], { k: 1.2 }],
  ['g_candy', 'Cotton Candy', 'Show Bag', 'smoke', ['#ff8fd0', '#b9a4ff', '#7fd8ff'], { k: 1.3 }],
  ['g_grape', 'Grape Soda', 'Purple Rain', 'swirl', ['#6a1fb0', '#d08aff', '#2a0650']],
  ['g_cola', 'Root Beer', 'Sarsaparilla', 'swirl', ['#7a3a12', '#ffb35a', '#2a1004']],
  ['g_emer', 'Emerald Swirl', 'Green Machine', 'swirl', ['#0c8a4e', '#7dffc0', '#04331c']],
  ['g_tang', 'Tangerine Swirl', 'Tango', 'swirl', ['#ff7a12', '#ffe07a', '#a83200']],
  ['g_ink', 'Ink Drop', 'Squid', 'smoke', ['#f4f7ff', '#8fa4e8', '#16205e'], { k: 1.5 }],
  ['g_storm', 'Storm Glass', 'Thunder', 'smoke', ['#1a2230', '#52637c', '#c8d6ea'], { k: 1.7 }],
  ['g_trop', 'Tropical Smoke', 'Mai Tai', 'smoke', ['#ff3d6e', '#ff9a3d', '#ffe45c', '#2fd6b0'], { k: 1.2 }],
  ['g_deep', 'Abyss', 'Deep Blue', 'smoke', ['#02102e', '#0b4a9a', '#1fd0e0'], { k: 1.4 }],
  ['g_rib', 'Ribbon Core', 'Old School', 'ribbon', ['#dff1f5', '#e0243c', '#ffffff', '#1f57c8'], { n: 6 }],
  ['g_rib2', 'Lutz Ribbon', 'Grandpa’s Best', 'ribbon', ['#1c2f5a', '#ffd23f', '#ffffff', '#ff8a1f'], { n: 6, tw: 3 }],
  ['g_barb', 'Barber Pole', 'Short Back', 'ribbon', ['#ffffff', '#e0243c', '#1f57c8'], { n: 10, tw: 5 }],
  ['g_joseph', 'Joseph’s Coat', 'Dreamcoat', 'ribbon', ['#f4f0e4', '#e0243c', '#ff9a1f', '#ffe14d', '#2fae5a', '#1f57c8', '#8a2dc8'], { n: 18, tw: 2 }],
  ['g_hyp', 'Hypno', 'Dizzy', 'spiral', ['#ffffff', '#111111', '#777777']],
  ['g_cane', 'Candy Cane', 'Boxing Day', 'spiral', ['#ff2d46', '#ffffff', '#ffb3bd']],
  ['g_vort', 'Vortex', 'Twister', 'spiral', ['#2df2ff', '#1a0a4a', '#ff3df0']],
  ['g_dream', 'Dreamsicle', 'Splice', 'fade', ['#ff8a3d', '#ffe9d6', '#ffffff']],
  ['g_vap', 'Vaporwave', 'Miami', 'fade', ['#ff5fd2', '#9a6bff', '#2df2ff']],
  ['g_dawn', 'Daybreak', 'Early Bird', 'fade', ['#2a2f7a', '#ff6f91', '#ffd27a']],
);
cat('gems',
  ['m_emer', 'Emerald', 'Envy', 'facet', ['#04562f', '#12a05c', '#8dffc4']],
  ['m_ruby', 'Ruby', 'Tuesday', 'facet', ['#5e0018', '#d0123c', '#ff9ab0']],
  ['m_sapp', 'Sapphire', 'Royal Blue', 'facet', ['#06185e', '#1f55e0', '#a8cbff']],
  ['m_amet', 'Amethyst', 'Amy', 'facet', ['#34085e', '#8a35d8', '#e3b8ff']],
  ['m_topaz', 'Topaz', 'Honey', 'facet', ['#8a4200', '#ffa51f', '#fff0a8']],
  ['m_pinkd', 'Pink Diamond', 'Argyle', 'facet', ['#e07ab0', '#ffc4e0', '#ffffff']],
  ['m_opal', 'Opal', 'Coober Pedy', (ctx, W, H, s, r) => { const N = noise3('opal'), f = cells(spread(180, r, 1)); paint3(ctx, W, H, (x, y, z) => { const [k] = f(x + (N.n(x * 6, y * 6, z * 6) - 0.5) * 0.12, y, z), n = N.fbm(x * 3, y * 3, z * 3, 3); return mix([238, 240, 246], hsl((k * 47) % 360, 0.85, 0.66), smooth(0.38, 0.62, n) * 0.85); }); }, ['#cfe8f0']],
  ['m_bopal', 'Black Opal', 'Lightning Ridge', (ctx, W, H, s, r) => { const N = noise3('bopal'), f = cells(spread(200, r, 1)); paint3(ctx, W, H, (x, y, z) => { const [k] = f(x + (N.n(x * 6, y * 6, z * 6) - 0.5) * 0.14, y, z), n = N.fbm(x * 2.6, y * 2.6, z * 2.6, 3); return mix([10, 14, 36], hsl((k * 37 + 120) % 300, 0.95, 0.52), smooth(0.44, 0.64, n)); }); }, ['#1fa0a8']],
  ['m_jade', 'Jade', 'Dragon Eye', 'smoke', ['#1f7a4e', '#4fb884', '#b5ecc8'], { k: 2 }],
  ['m_lapis', 'Lapis Lazuli', 'Pharaoh', (ctx, W, H, s, r) => { MORE.smoke(ctx, W, H, { id: 'lap', c: ['#0a1a6a', '#1f3fb0', '#3a62d8'], k: 2.4 }); stamp(ctx, W, H, spread(140, r, 1.5), 0.014, (c) => { c.fillStyle = '#f2cf6a'; c.rotate(r() * 6); const k = 0.4 + r() * 1.4; c.fillRect(-k, -k * 0.4, k * 2, k * 0.8); }); }, ['#1f3fb0']],
  ['m_mal', 'Malachite', 'Mal', 'bands', ['#0a4a2e', '#1f9a62', '#6fe0a4'], { f: 60 }],
  ['m_tig', 'Tiger’s Eye', 'Hunter', 'bands', ['#3a1c06', '#a8641a', '#f2bc5a'], { f: 26, dir: 1 }],
  ['m_agate', 'Blue Agate', 'Geode', 'bands', ['#0f2f6e', '#3a8ad0', '#d8f0ff', '#ffffff'], { f: 54 }],
  ['m_rose', 'Rose Quartz', 'Rosie', 'vein', ['#f7b8c8', '#ffffff', '#ffd9e2']],
  ['m_amber', 'Amber', 'Mozzie', 'smoke', ['#9a4a00', '#ff9a12', '#ffd86a'], { k: 1.8 }],
  ['m_turq', 'Turquoise', 'Rodeo', 'vein', ['#2fc4bc', '#5a3a22', '#55dcd0'], { thin: 14 }],
  ['m_carr', 'White Marble', 'Carrara', 'vein', ['#f4f3f0', '#7d808a', '#e2e2e2']],
  ['m_nero', 'Black Marble', 'Nero', 'vein', ['#15141a', '#e8d8b0', '#2a2830'], { thin: 14 }],
  ['m_goldv', 'Gold Vein', 'Kintsugi', 'vein', ['#fbfaf7', '#e0a41c', '#efece4'], { thin: 12 }],
  ['m_obs', 'Obsidian', 'Shadow', 'vein', ['#0c0a14', '#5a3a9a', '#1c1430'], { thin: 7 }],
  ['m_gran', 'Granite', 'Benchtop', 'speckle', ['#9a9a9e', '#2a2a30', '#f0f0f0', '#6a6066', '#c8b8a8'], { n: 900, size: 0.016 }],
  ['m_cop', 'Copper', 'Penny', 'metals', ['#c8683a', '#ffd0a8', '#5e2410']],
  ['m_rosg', 'Rose Gold', 'Fancy Pants', 'metals', ['#e09a8a', '#ffe6dc', '#8a4438']],
  ['m_bron', 'Bronze', 'Third Place', 'metals', ['#a8702a', '#f2cc8a', '#4a2a08']],
  ['m_blue', 'Blue Chrome', 'Turbo', 'metals', ['#2f6fe8', '#d0e6ff', '#0a2060']],
  ['m_pink', 'Pink Chrome', 'Hot Rod', 'metals', ['#ff4fa0', '#ffe0f0', '#7a0a44']],
  ['m_grn', 'Green Chrome', 'Lean Mean', 'metals', ['#2fc85a', '#dcffd8', '#0a4a1c']],
  ['m_blk', 'Black Chrome', 'Blackout', 'metals', ['#2a2c34', '#a8b0c0', '#08080c']],
  ['m_oil', 'Oil Slick', 'Slippery Pete', (ctx, W, H) => { const N = noise3('oil'); paint3(ctx, W, H, (x, y, z) => { const n = N.fbm(x * 1.5, y * 1.5, z * 1.5, 4), c = hsl((n * 900 + y * 60) % 360, 0.75, 0.42); return mix(c, [14, 12, 28], 0.35 + 0.3 * Math.sin(n * 30)); }); }, ['#5a3a9a']],
  ['m_tita', 'Burnt Titanium', 'Exhaust Note', 'fade', ['#2f6fe8', '#8a35d8', '#e0a03a', '#b8bcc4']],
  ['m_rust', 'Rust Bucket', 'Unroadworthy', 'rock', ['#4a2412', '#a85020', '#8f9aa0'], { k: 3.4 }],
  ['m_dam', 'Damascus Steel', 'Blade', 'bands', ['#3a3f48', '#8a929e', '#dfe4ea'], { f: 80, k: 1 }],
);

cat('pattern',
  ['t_red', 'Red Tartan', 'Hamish', 'tartan', ['#b8182c', '#0f3a24', '#ffd23f', '#f4f0e8']],
  ['t_blue', 'Blue Tartan', 'Angus', 'tartan', ['#16306e', '#0f4a34', '#f4f0e8', '#d0243c']],
  ['t_gin', 'Picnic Rug', 'Gingham Style', 'gingham', ['#d81f38', '#ffffff']],
  ['t_hound', 'Houndstooth', 'Dapper Dan', 'hound', ['#17151c', '#f4f1ea']],
  ['t_arg', 'Argyle Socks', 'Caddy', 'argyle', ['#f0e4cc', '#1f6a4e', '#c83a4a', '#17263a']],
  ['t_chev', 'Zigzag', 'Ziggy', 'chevron', ['#17131f', '#ffd23f', '#ff3d7f', '#ffffff'], { n: 10 }],
  ['t_retro', 'Retro Waves', 'Seventies', 'waves', ['#5a2a14', '#d8541f', '#f29a2a', '#f8dfa0'], { n: 8 }],
  ['t_surf', 'Surf', 'Hang Ten', 'waves', ['#0a4a8a', '#1f8ad0', '#5fd0f0', '#ffffff'], { n: 10 }],
  ['t_heart', 'Hearts', 'Lover Boy', 'scatter', ['#fff0f4', '#ff2d5a', '#ff8fae'], { shape: 'heart', n: 46, size: 0.085 }],
  ['t_star', 'Stars', 'Starboy', 'scatter', ['#1f3fc8', '#ffffff', '#ffd23f'], { shape: 'star', n: 46, size: 0.09 }],
  ['t_daisy', 'Daisies', 'Maisie', 'scatter', ['#4fb8e8', '#ffffff'], { shape: 'flower', n: 32, size: 0.12 }],
  ['t_retf', 'Flower Power', 'Hippy Shake', 'scatter', ['#ff8a1f', '#ff3d7f', '#ffffff', '#8a35d8'], { shape: 'flower', n: 26, size: 0.14 }],
  ['t_paw', 'Paw Prints', 'Walkies', 'scatter', ['#ffe6c4', '#7a4520'], { shape: 'paw', n: 34, size: 0.1 }],
  ['t_bolt', 'Lightning', 'Zap', 'scatter', ['#17131f', '#ffe14d', '#3de1ff'], { shape: 'bolt', n: 34, size: 0.12, rot: 0.5 }],
  ['t_flake', 'Snowflakes', 'Let It Snow', 'scatter', ['#2f7ad8', '#ffffff'], { c2: '#8fd0ff', shape: 'flake', n: 32, size: 0.11 }],
  ['t_leaf', 'Leafy', 'Russell', 'scatter', ['#f4f0dc', '#2f7a3a', '#6fae4a', '#1f5a3a'], { shape: 'leaf', n: 60, size: 0.11, rot: 6 }],
  ['t_moon', 'Moon and Stars', 'Bedtime', 'scatter', ['#241f5e', '#ffe58a', '#ffffff'], { shape: ['moon', 'star'], n: 40, size: 0.09 }],
  ['t_hive', 'Honeycomb', 'Queen Bee', 'tiles', ['#7a4200', '#ffb81f', '#ffcf4a', '#f2a312'], { n: 120, jit: 0, edge: 0.03, glow: 1 }],
  ['t_glass', 'Stained Glass', 'Cathedral', 'tiles', ['#15121c', '#e0243c', '#1f6fe0', '#ffd23f', '#2fae5a', '#8a35d8', '#ff8a1f'], { n: 90, jit: 1, edge: 0.03, glow: 1 }],
  ['t_mos', 'Mosaic', 'Tiler', 'tiles', ['#f4f0e6', '#1f8a9a', '#5fc8c0', '#e89a4a', '#d0503a', '#1f4a6a'], { n: 260, jit: 0.4, edge: 0.018 }],
  ['t_scale', 'Mermaid Scales', 'Splash', 'tiles', ['#083a4a', '#1fc8b0', '#2f8ae0', '#8a5ce0', '#5fe8c8'], { n: 220, jit: 0, edge: 0.014, glow: 1 }],
  ['t_terr', 'Terrazzo', 'Lobby', 'tiles', ['#f7f3ea', '#f7f3ea', '#f7f3ea', '#e08a6a', '#4a8a8a', '#e8bc5a', '#3a3f55'], { n: 150, jit: 1.3, edge: 0.035 }],
  ['t_brick', 'Brick Wall', 'Another One', 'brick', ['#d8d0c4', '#b0482e', '#9a3a24', '#c45a3a']],
  ['t_disco', 'Pixel Party', 'Eight Bit', 'brick', ['#0f0b1f', ...RAINBOW], { rows: 14 }],
  ['t_circ', 'Circuit Board', 'Motherboard', 'circuit', ['#0a5a34', '#5fe09a', '#ffd23f']],
  ['t_circ2', 'Mainframe', 'The Server', 'circuit', ['#0b1030', '#3a7aff', '#ff3df0']],
  ['t_code', 'Code Rain', 'Hacker Man', 'code', ['#020a04', '#2dff6a']],
  ['t_tie', 'Tie-Dye', 'Woodstock', 'tiedye', ['#ff3d5a', '#ff9a1f', '#ffe94a', '#3fd66b', '#38a7ff', '#a44cff']],
  ['t_tie2', 'Ocean Tie-Dye', 'Byron Bay', 'tiedye', ['#0b4fa8', '#1fb8d8', '#b8fff0', '#5a7bff']],
  ['t_wood', 'Oak', 'Woody', 'wood', ['#d8a05a', '#8a5222']],
  ['t_ebony', 'Walnut', 'Nutso', 'wood', ['#7a4a2a', '#3a1f10']],
  ['t_wick', 'Wicker', 'Basket Case', 'weave', ['#e8c078', '#8a5a20']],
  ['t_carb', 'Carbon Fibre', 'Race Spec', 'weave', ['#4a4e58', '#121319']],
  ['t_topo', 'Topographic', 'Contour', 'topo', ['#e8f0d0', '#5a7a3a', '#c8945a']],
  ['t_topd', 'Night Map', 'Sat Nav', 'topo', ['#0f1a30', '#3de1ff', '#2a2f6a']],
  ['t_pop', 'Pop Art', 'Kapow', 'comic', ['#ff3d5a', '#ffe94a']],
  ['t_pop2', 'Comic Blue', 'Wham', 'comic', ['#1f6fe0', '#ffffff']],
  ['t_pcam', 'Pink Camo', 'Can’t See Me', 'camo', ['#ff8fc0', '#e0508f', '#ffc4de', '#a82a64']],
  ['t_bcam', 'Navy Camo', 'Sub Marine', 'camo', ['#2a4a7a', '#4a78b0', '#16284a', '#8fb0d8']],
  ['t_dcam', 'Desert Camo', 'Sandy', 'camo', ['#d8b888', '#b08a58', '#eed8b0', '#8a6a40']],
  ['t_graph', 'Graph Paper', 'Homework', (ctx, W, H) => paintFn(ctx, W, H, (lon, lat) => { const u = (lon / 6.2832 + 0.5) * 48, v = (lat / 3.1416 + 0.5) * 24, a = Math.min(Math.abs(u - Math.round(u)), Math.abs(v - Math.round(v))), b = Math.min(Math.abs(u / 4 - Math.round(u / 4)), Math.abs(v / 4 - Math.round(v / 4))); return b < 0.028 ? [70, 130, 210] : a < 0.06 ? [170, 205, 240] : [252, 253, 255]; }), ['#46a0e0']],
  ['t_static', 'No Signal', 'Static', (ctx, W, H, s, r) => { const c = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'].map(hex); paintFn(ctx, W, H, (lon, lat) => { const b = c[Math.floor((lon / 6.2832 + 0.5) * 14) % 7]; if (lat < -0.55) { const n = r() * 255; return [n, n, n]; } return shade(b, 0.92 + r() * 0.12); }); }, ['#c000c0']],
  ['t_bar', 'Barcode', 'Beep', (ctx, W, H, s, r) => { const w = []; let x = 0; while (x < 1) { const q = 0.006 + r() * 0.022; w.push([x, q]); x += q + 0.006 + r() * 0.02; } paintFn(ctx, W, H, (lon) => { const u = lon / 6.2832 + 0.5; return w.some(([a, b]) => u >= a && u < a + b) ? black : white; }); }, ['#222222']],
);

const E = (id, name, nick, e, a, b, o = {}) => [id, name, nick, 'sticker', [a, b], { e, ...o }];
cat('stick',
  E('e_pizza', 'Pizza Party', 'Slice', '🍕', '#2f7ae0', '#1f4a9a'), E('e_beer', 'Cheers', 'Bottoms Up', '🍻', '#3a7bd8', '#1f3f8a'), E('e_cock', 'Cocktail Hour', 'Happy Hour', ['🍹', '🍸', '🍍'], '#ff6fa8', '#ffb86a'), E('e_poo', 'Oh Poo', 'Number Two', '💩', '#ffe0f0', '#ffb3d8'),
  E('e_fire', 'On Fire', 'Lit', '🔥', '#1f1420', '#5a1a14'), E('e_money', 'Cash Money', 'Big Spender', ['💸', '💰'], '#1f7a4a', '#0f4a2c'), E('e_kiss', 'Kisses', 'Pash', '💋', '#ffd6e2', '#ff9ab8'), E('e_dino', 'Dinosaurs', 'Rex', ['🦖', '🦕'], '#ffe9a8', '#ffb85a'),
  E('e_uni', 'Unicorns', 'Majestic', ['🦄', '🌈'], '#e6d0ff', '#b0e6ff'), E('e_taco', 'Taco Tuesday', 'El Rolo', ['🌮', '🌶️'], '#2fb8a0', '#1f7a7a'), E('e_ghost', 'Ghosts', 'Boo', '👻', '#5a2d9a', '#2a1454'), E('e_avo', 'Avo Toast', 'Millennial', '🥑', '#ffc0d6', '#ff8fb4'),
  E('e_flam', 'Flamingos', 'Florida', ['🦩', '🌴'], '#8fe8e0', '#ffd0b0'), E('e_cact', 'Cactus', 'Prickles', ['🌵', '☀️'], '#ffd9a0', '#ff9a6a'), E('e_mush', 'Magic Mushrooms', 'Fun Guy', '🍄', '#8fd06a', '#3f8a4a'), E('e_crab', 'Crabs', 'Pinchy', ['🦀', '🐚'], '#7fd8f0', '#f8e4b0'),
  E('e_bfly', 'Butterflies', 'Flutter', '🦋', '#fff0fa', '#d8c4ff'), E('e_cherry', 'Cherries', 'Jackpot', '🍒', '#fff4d8', '#ffe08a'), E('e_ban', 'Bananas', 'Split', '🍌', '#5ac8ff', '#2a7ae0'), E('e_cat', 'Cats', 'Cat Lady', ['🐱', '🐾'], '#ffc4a0', '#ff8a9a'),
  E('e_duck', 'Ducks', 'Duck Off', '🦆', '#7fc8f0', '#3a8ac8'), E('e_rock', 'Rockets', 'Lift Off', ['🚀', '⭐'], '#1a1f5a', '#5a2d9a'), E('e_party', 'Party Mix', 'Wild One', ['🎉', '🥳', '🎈', '🎂'], '#ffffff', '#ffd0ec'), E('e_shaka', 'Shaka', 'Too Easy', '🤙', '#1fb0c8', '#1f5ac0'),
  E('e_disc', 'Disco Fever', 'Boogie', ['🪩', '🕺', '💃'], '#5a1f9a', '#ff3da0'), E('e_clown', 'Clowning', 'Muppet', ['🤡', '🎪'], '#ffe14d', '#ff5a3d'),
);

const BALLS = [['#f2b705', 'Uno'], ['#1f4fc8', 'Deuce'], ['#d8202f', 'Trey'], ['#5a2d9a', 'Quattro'], ['#f27a1a', 'High Five'], ['#0f7a44', 'Sixer'], ['#7a1a24', 'Lucky Seven']];
cat('pool',
  ['q_cue', 'Cue Ball', 'Whitey', 'poolball', ['#fbf8ef']],
  ...BALLS.map(([c, nick], i) => ['q_' + (i + 1), `${['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][i]} Ball`, nick, 'poolball', [c], { n: i + 1 }]),
  ...BALLS.slice(1).map(([c], i) => ['q_' + (i + 10), `${['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'][i]} Ball`, ['Perfect Ten', 'Legs', 'The Dozen', 'Unlucky', 'Valentine', 'Love Fifteen'][i], 'poolball', [c], { n: i + 10, stripe: 1 }]),
);

// flags, drawn square on so they read from the front
const cross = (p, v, w, a, b) => { p.re(-1, -w, 2, w * 2, a).re(v - w, -1, w * 2, 2, a); if (b) p.re(-1, -w * 0.5, 2, w, b).re(v - w * 0.5, -1, w, 2, b); return p; };
const bars = (cols, up) => draw((p) => cols.forEach((c, i) => (up ? p.re(-1 + (i * 2) / cols.length, -1, 2 / cols.length + 0.01, 2, c) : p.re(-1, -1 + (i * 2) / cols.length, 2, 2 / cols.length + 0.01, c))));
const jack = (p, x, y, w, h) => { const c = p.c; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x + w / 2, y + h / 2); c.scale(w / 2, h / 2); c.lineCap = 'butt'; p.re(-1, -1, 2, 2, '#012169').ln(0.36, '#fff', -1.2, -1.2, 1.2, 1.2).ln(0.36, '#fff', -1.2, 1.2, 1.2, -1.2).ln(0.13, '#c8102e', -1.2, -1.2, 1.2, 1.2).ln(0.13, '#c8102e', -1.2, 1.2, 1.2, -1.2); p.re(-1, -0.3, 2, 0.6, '#fff').re(-0.3, -1, 0.6, 2, '#fff').re(-1, -0.18, 2, 0.36, '#c8102e').re(-0.18, -1, 0.36, 2, '#c8102e'); c.restore(); };
cat('flags',
  ['n_au', 'Australia', 'Oi Oi Oi', 'flag', ['#00008b'], draw((p) => { p.re(-1, -1, 2, 2, '#00008b'); jack(p, -0.92, -0.62, 0.92, 0.6); p.sh('star7', -0.46, 0.34, 0.2, '#fff'); for (const [x, y] of [[0.5, 0.56], [0.2, -0.06], [0.5, -0.5], [0.76, -0.16]]) p.sh('star7', x, y, 0.13, '#fff'); p.sh('star', 0.62, 0.14, 0.07, '#fff'); })],
  ['n_nz', 'New Zealand', 'Sweet As', 'flag', ['#00247d'], draw((p) => { p.re(-1, -1, 2, 2, '#00247d'); jack(p, -0.92, -0.62, 0.92, 0.6); for (const [x, y, k] of [[0.5, 0.52, 0.16], [0.24, -0.08, 0.13], [0.5, -0.5, 0.13], [0.76, -0.18, 0.11]]) p.sh('star', x, y, k * 1.25, '#fff').sh('star', x, y, k * 0.9, '#cc142b'); })],
  ['n_uk', 'United Kingdom', 'Guvnor', 'flag', ['#012169'], draw((p) => jack(p, -1, -1, 2, 2))],
  ['n_ie', 'Ireland', 'Craic Up', 'flag', ['#169b62'], bars(['#169b62', '#ffffff', '#ff883e'], 1)],
  ['n_it', 'Italy', 'Ciao Bella', 'flag', ['#009246'], bars(['#009246', '#ffffff', '#ce2b37'], 1)],
  ['n_fr', 'France', 'Baguette', 'flag', ['#0055a4'], bars(['#0055a4', '#ffffff', '#ef4135'], 1)],
  ['n_de', 'Germany', 'Hans', 'flag', ['#dd0000'], bars(['#000000', '#dd0000', '#ffce00'])],
  ['n_nl', 'Netherlands', 'Van Roll', 'flag', ['#ae1c28'], bars(['#ae1c28', '#ffffff', '#21468b'])],
  ['n_jp', 'Japan', 'Sakura', 'flag', ['#ffffff'], draw((p) => p.re(-1, -1, 2, 2, '#fff').el(0, 0, 0.48, 0.48, '#bc002d'))],
  ['n_se', 'Sweden', 'Meatball', 'flag', ['#006aa7'], draw((p) => cross(p.re(-1, -1, 2, 2, '#006aa7'), -0.22, 0.15, '#fecc00'))],
  ['n_gr', 'Greece', 'Souvlaki', 'flag', ['#0d5eaf'], draw((p) => { for (let i = 0; i < 9; i++) p.re(-1, -1 + (i * 2) / 9, 2, 2 / 9 + 0.01, i % 2 ? '#fff' : '#0d5eaf'); p.re(-1, -1, 1.111, 1.111, '#0d5eaf').re(-1, -0.555, 1.111, 0.222, '#fff').re(-0.555, -1, 0.222, 1.111, '#fff'); })],
  ['n_in', 'India', 'Chakra', 'flag', ['#ff9933'], draw((p) => { p.re(-1, -1, 2, 0.67, '#ff9933').re(-1, -0.333, 2, 0.67, '#fff').re(-1, 0.333, 2, 0.67, '#138808').ring(0, 0, 0.24, 0.24, 0.03, '#000080').el(0, 0, 0.045, 0.045, '#000080'); for (let i = 0; i < 24; i++) p.ln(0.012, '#000080', 0, 0, Math.cos(i * 0.2618) * 0.23, Math.sin(i * 0.2618) * 0.23); })],
  ['n_jm', 'Jamaica', 'Cool Runner', 'flag', ['#009b3a'], draw((p) => p.re(-1, -1, 2, 2, '#009b3a').po('#111', -1, -1, -1, 1, 0, 0).po('#111', 1, -1, 1, 1, 0, 0).ln(0.24, '#fed100', -1.2, -1.2, 1.2, 1.2).ln(0.24, '#fed100', -1.2, 1.2, 1.2, -1.2))],
  ['n_ch', 'Switzerland', 'Fondue', 'flag', ['#da291c'], draw((p) => p.re(-1, -1, 2, 2, '#da291c').re(-0.5, -0.16, 1, 0.32, '#fff').re(-0.16, -0.5, 0.32, 1, '#fff'))],
  ['n_dk', 'Denmark', 'Pastry', 'flag', ['#c8102e'], draw((p) => cross(p.re(-1, -1, 2, 2, '#c8102e'), -0.22, 0.14, '#ffffff'))],
  ['n_no', 'Norway', 'Fjord Focus', 'flag', ['#ba0c2f'], draw((p) => cross(p.re(-1, -1, 2, 2, '#ba0c2f'), -0.22, 0.2, '#ffffff', '#00205b'))],
  ['n_pride', 'Pride', 'Loud and Proud', 'flag', ['#e40303'], bars(['#e40303', '#ff8c00', '#ffed00', '#008026', '#24408e', '#732982'])],
  ['n_pirate', 'Jolly Roger', 'Walk The Plank', 'deco', ['#15131a'], draw((p) => { p.ln(0.11, '#f4f1e6', -0.6, 0.28, 0.6, 0.74).ln(0.11, '#f4f1e6', 0.6, 0.28, -0.6, 0.74); p.el(0, -0.14, 0.42, 0.4, '#f4f1e6').re(-0.22, 0.12, 0.44, 0.24, '#f4f1e6').el(-0.17, -0.12, 0.12, 0.14, '#15131a').el(0.17, -0.12, 0.12, 0.14, '#15131a').po('#15131a', 0, 0.02, -0.06, 0.13, 0.06, 0.13); for (const x of [-0.1, 0, 0.1]) p.ln(0.025, '#15131a', x, 0.24, x, 0.36); })],
);

// Earned, not picked: finish ahead of every other player this many times.
export const WINNERS = [
  { id: 'w_dragon', name: 'Dragon Scales', need: 4, cat: 'won', type: 'own', c: ['#c81f2a'], paint: (ctx, W, H, s, r) => { const P = spread(260), f = cells(P); paint3(ctx, W, H, (x, y, z) => { const [k, g] = f(x, y, z), p = P[k]; return g < 0.016 ? [40, 6, 6] : ramp([[110, 8, 14], [232, 40, 30], [255, 190, 60]], clamp(0.35 + (y - p[1]) * 5 + ((k * 7) % 5) * 0.05)); }); } },
  { id: 'w_hyper', name: 'Hyperspace', need: 6, cat: 'won', type: 'own', c: ['#3a6aff'], paint: (ctx, W, H, s, r) => { flat(ctx, W, H, '#02030f'); const c = document.createElement('canvas'); front(ctx, W, H, (p) => { for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = 0.05 + r() * 0.5, l = 0.12 + r() * 0.5; p.ln(0.008 + r() * 0.022, `hsl(${200 + r() * 90} 100% ${65 + r() * 30}%)`, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * (d + l), Math.sin(a) * (d + l)); } p.el(0, 0, 0.08, 0.08, '#fff'); }, { R: 1 }); } },
  { id: 'w_diam', name: 'Diamond', need: 10, cat: 'won', type: 'facet', c: ['#2f7fc0', '#a8dcf8', '#ffffff', '#ffffff'], n: 60 },
  { id: 'w_solid', name: 'Solid Gold', need: 12, cat: 'won', type: 'own', c: ['#f2b81f'], paint: (ctx, W, H, s, r) => { const f = cells(spread(120, r, 0.2)); paint3(ctx, W, H, (x, y, z) => { const g = f(x, y, z)[1]; return shade(ramp([[130, 78, 4], [244, 184, 40], [255, 246, 190]], 0.5 + 0.5 * Math.sin(y * 4 + x)), g < 0.022 ? 0.5 : 0.9 + smooth(0.02, 0.12, g) * 0.2); }); } },
  { id: 'w_legend', name: 'Legend', need: 15, cat: 'won', type: 'own', c: ['#ffd23f'], paint: (ctx, W, H, s, r) => { paint3(ctx, W, H, (x, y, z, lon, lat) => { const c = hsl(((lon * 57.3 + lat * 90) % 360 + 360) % 360, 0.95, 0.58); return mix(c, white, Math.pow(Math.abs(Math.sin(lon * 6 + lat * 9)), 20)); }); front(ctx, W, H, (p) => { p.sh('star', 0, 0, 0.92, '#15121f').sh('star', 0, 0, 0.78, '#ffd23f').tx('1', 0, 0.02, 0.62, '#15121f'); }); } },
];
