// Paint box shared by the marble designs. Everything draws onto an equirectangular
// canvas (2:1) that gets wrapped round a sphere: lon 0 is the front of the marble.
export function rng(seed) {
  let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
export function hsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// a run of colours, evenly spaced, blended
export const ramp = (cols, t) => { const x = clamp(t) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(x)); return mix(cols[i], cols[i + 1], x - i); };

// Paint per-pixel with f(lon, lat) -> [r,g,b]; lon in [-PI,PI], lat in [-PI/2,PI/2]
export function paintFn(ctx, W, H, f) {
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W - 0.5) * Math.PI * 2;
      const c = f(lon, lat);
      const i = (y * W + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
// cartesian on the unit sphere: x right, y up, z towards you
export function dir(lon, lat) { const cl = Math.cos(lat); return [cl * Math.sin(lon), Math.sin(lat), cl * Math.cos(lon)]; }
// the same, handing over x, y, z
export const paint3 = (ctx, W, H, f) => paintFn(ctx, W, H, (lon, lat) => { const [x, y, z] = dir(lon, lat); return f(x, y, z, lon, lat); });

// smooth 3D noise, 0..1, no seams anywhere on the sphere
export function noise3(seed) {
  const r = rng(seed), P = new Float32Array(4096); for (let i = 0; i < 4096; i++) P[i] = r();
  const at = (x, y, z) => P[(Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177)) >>> 7 & 4095];
  const n = (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(at(X, Y, Z), at(X + 1, Y, Z), u), l(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), u), v), l(l(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), u), l(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), u), v), w);
  };
  const fbm = (x, y, z, o = 4) => { let a = 0.5, s = 0, t = 0; for (let i = 0; i < o; i++) { s += a * n(x, y, z); t += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 8.1; } return s / t; };
  return { n, fbm };
}

// n points spread evenly over the sphere: [x, y, z, lon, lat]
export function spread(n, r, jitter = 0) {
  return Array.from({ length: n }, (_, i) => { const y = clamp(1 - (2 * (i + 0.5)) / n + (r ? (r() - 0.5) * jitter * 2 / Math.sqrt(n) : 0), -0.995, 0.995), lat = Math.asin(y); let lon = (i * 2.399963 + (r ? (r() - 0.5) * jitter * 3 / Math.sqrt(n) : 0)) % (Math.PI * 2); if (lon > Math.PI) lon -= Math.PI * 2; const d = dir(lon, lat); return [...d, lon, lat]; });
}
// which point is nearest, and roughly how far it is to the border (in radians)
export function cells(pts, weight) {
  const sc = Math.sqrt(pts.length / 12.57);
  return (x, y, z) => { let a = -9, b = -9, k = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], d = (x * p[0] + y * p[1] + z * p[2]) * (weight ? weight[i] : 1); if (d > a) { b = a; a = d; k = i; } else if (d > b) b = d; } return [k, (a - b) * sc, a]; };
}
// stamp a drawing at each point, allowing for the stretch near the poles
export function stamp(ctx, W, H, pts, size, draw) {
  pts.forEach((p, i) => {
    const x = (p[3] / (Math.PI * 2) + 0.5) * W, y = (0.5 - p[4] / Math.PI) * H, st = 1 / Math.max(0.28, Math.cos(p[4]));
    for (const o of [-W, 0, W]) { if (x + o < -W * 0.25 || x + o > W * 1.25) continue; ctx.save(); ctx.translate(x + o, y); ctx.scale(st * size * H, size * H); draw(ctx, i, p); ctx.restore(); }
  });
}
// draw something flat on the front of the marble (and the back), with no stretching.
// draw(pen) works in units where the marble's edge is at 1; y runs down the page.
export function front(ctx, W, H, draw, { R = 0.94, back = true } = {}) {
  const S = Math.round(W * 0.75), cv = document.createElement('canvas'); cv.width = cv.height = S;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.translate(S / 2, S / 2); c.scale(S / 2, S / 2); c.lineCap = c.lineJoin = 'round'; draw(pen(c));
  const D = c.getImageData(0, 0, S, S).data, img = ctx.getImageData(0, 0, W, H), out = img.data;
  for (let j = 0; j < H; j++) { const lat = (0.5 - (j + 0.5) / H) * Math.PI, cl = Math.cos(lat), py = Math.sin(lat) / R; if (Math.abs(py) >= 1) continue;
    for (let i = 0; i < W; i++) { const lon = ((i + 0.5) / W - 0.5) * Math.PI * 2, z = Math.cos(lon); if (!back && z < 0) continue; const px = (cl * Math.sin(lon) * (z < 0 ? -1 : 1)) / R; if (px * px + py * py >= 1) continue;
      const k = (Math.min(S - 1, ((1 - py) / 2 * S) | 0) * S + Math.min(S - 1, ((px + 1) / 2 * S) | 0)) * 4, a = D[k + 3] / 255; if (!a) continue; const o = (j * W + i) * 4;
      for (let q = 0; q < 3; q++) out[o + q] = out[o + q] * (1 - a) + D[k + q] * a; } }
  ctx.putImageData(img, 0, 0);
}
export const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
export function pen(c) {
  const p = {
    c,
    el(x, y, rx, ry, col, rot = 0) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); return p; },
    ring(x, y, rx, ry, w, col, a = 0, b = 7) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(x, y, rx, ry, 0, a, b); c.stroke(); return p; },
    ln(w, col, ...q) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let i = 0; i < q.length; i += 2) (i ? c.lineTo(q[i], q[i + 1]) : c.moveTo(q[i], q[i + 1])); c.stroke(); return p; },
    po(col, ...q) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < q.length; i += 2) c.lineTo(q[i], q[i + 1]); c.closePath(); c.fill(); return p; },
    re(x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); return p; },
    cv(w, col, x0, y0, x1, y1, x2, y2) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke(); return p; },
    tx(s, x, y, size, col, font = '900 100px Arial Black, Arial, sans-serif') { c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.font = font; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 6); c.restore(); return p; },
    sh(name, x, y, size, col, rot = 0) { c.save(); c.translate(x, y); c.rotate(rot); c.scale(size, size); c.fillStyle = col; SHAPES[name](c); c.restore(); return p; },
  };
  return p;
}
// little shapes, roughly one unit from the middle to the edge
const fillPoly = (c, q) => { c.beginPath(); for (const [x, y] of q) c.lineTo(x, y); c.closePath(); c.fill(); };
const blob = (c, ...l) => { for (const [x, y, rx, ry = rx, rot = 0] of l) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); } };
export const SHAPES = {
  heart(c) { c.beginPath(); c.moveTo(0, 0.95); c.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.4); c.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.95); c.fill(); },
  star(c) { fillPoly(c, Array.from({ length: 10 }, (_, k) => { const a = (k * Math.PI) / 5 - Math.PI / 2, r = k % 2 ? 0.42 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })); },
  star7(c) { fillPoly(c, Array.from({ length: 14 }, (_, k) => { const a = (k * Math.PI) / 7 - Math.PI / 2, r = k % 2 ? 0.46 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })); },
  spark(c) { fillPoly(c, Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4 - Math.PI / 2, r = k % 2 ? 0.2 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })); },
  bolt(c) { fillPoly(c, [[0.25, -1], [-0.55, 0.15], [-0.05, 0.15], [-0.25, 1], [0.6, -0.25], [0.08, -0.25], [0.5, -1]]); },
  dot(c) { blob(c, [0, 0, 1]); },
  flower(c) { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; blob(c, [Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.42]); } c.fillStyle = '#ffd23f'; blob(c, [0, 0, 0.32]); },
  paw(c) { blob(c, [0, 0.35, 0.55, 0.45], [-0.62, -0.18, 0.2, 0.28], [-0.23, -0.62, 0.2, 0.3], [0.23, -0.62, 0.2, 0.3], [0.62, -0.18, 0.2, 0.28]); },
  note(c) { blob(c, [-0.35, 0.65, 0.36, 0.27, -0.3]); c.fillRect(-0.1, -0.85, 0.14, 1.5); fillPoly(c, [[-0.1, -0.85], [0.6, -0.55], [0.6, -0.2], [-0.1, -0.5]]); },
  leaf(c) { c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(0.75, 0, 0, 1); c.quadraticCurveTo(-0.75, 0, 0, -1); c.fill(); },
  drop(c) { c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(0.95, 0.35, 0, 0.9); c.quadraticCurveTo(-0.95, 0.35, 0, -1); c.fill(); },
  moon(c) { c.beginPath(); c.arc(0, 0, 0.95, 0.9, 5.4); c.quadraticCurveTo(-0.55, 0, 0.59, 0.74); c.fill(); },
  diamond(c) { fillPoly(c, [[0, -1], [0.72, 0], [0, 1], [-0.72, 0]]); },
  club(c) { blob(c, [0, -0.45, 0.42], [-0.45, 0.15, 0.42], [0.45, 0.15, 0.42]); fillPoly(c, [[0, 0], [0.3, 0.95], [-0.3, 0.95]]); },
  spade(c) { c.save(); c.rotate(Math.PI); c.translate(0, 0.12); c.scale(0.85, 0.85); SHAPES.heart(c); c.restore(); fillPoly(c, [[0, 0], [0.3, 0.98], [-0.3, 0.98]]); },
  flake(c) { for (let i = 0; i < 6; i++) { c.save(); c.rotate((i * Math.PI) / 3); c.fillRect(-0.07, -1, 0.14, 1); for (const s of [-1, 1]) { c.save(); c.translate(0, -0.6); c.rotate(s * 0.8); c.fillRect(-0.06, -0.38, 0.12, 0.38); c.restore(); } c.restore(); } },
};
