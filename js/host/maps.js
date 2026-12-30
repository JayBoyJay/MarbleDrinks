// Scenery for the party worlds: New Year's Eve, House Party, Beach Day, Casino
// Royale, Haunted Graveyard, Dino Jungle and Outback.
// Everything that repeats is instanced (one draw call per shape), so these stay
// fast even when the TV is drawing lots of camera views at once.
import * as THREE from 'three';
import { LIP_W } from './track.js';
import { canvasTex, mulberry32 } from './render.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });
const glow = (color, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.5 });
const two = { side: THREE.DoubleSide };

// ---------- little geometry kit ----------
const mv = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const box = (w, h, d, ...p) => mv(new THREE.BoxGeometry(w, h, d), ...p);
const cyl = (a, b, h, ...p) => mv(new THREE.CylinderGeometry(a, b, h, 16), ...p);
const cone = (r, h, ...p) => mv(new THREE.ConeGeometry(r, h, 10), ...p);
const ball = (r, ...p) => mv(new THREE.SphereGeometry(r, 18, 12), ...p);
const egg = (rx, ry, rz, ...p) => mv(new THREE.SphereGeometry(1, 18, 12).scale(rx, ry, rz), ...p);
const ring = (r, t, ...p) => mv(new THREE.TorusGeometry(r, t, 8, 28), ...p);
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const tube = (pts, r, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8);
function join(...geos) { // merge shapes that share a material
  const pos = [], nrm = [], uv = [];
  for (let g of geos) { g = g.index ? g.toNonIndexed() : g; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nrm.push(v); for (const v of g.attributes.uv.array) uv.push(v); }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return o;
}

const text = (w, h, bg, draw) => canvasTex(w, h, (c) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c, w, h); }, false);

export function buildMapDecor(track, terrain, center) {
  const build = BUILDERS[track.theme];
  if (!build) return null;
  const g = new THREE.Group(), rand = mulberry32(track.seed ^ 0x3a95), anim = [];
  const { minX, maxX, minZ, maxZ } = terrain.bounds;
  const used = [];
  // random spots clear of the track and of each other
  const spots = (n, pad, { gap = 0, near = 0, s = [0.8, 1.3], tries = n * 40, lift = 0 } = {}) => {
    const out = [];
    for (let k = 0; k < tries && out.length < n; k++) {
      let x, z;
      if (near) { // hug the course so the cameras actually see it
        const p = terrain.pts[Math.floor(rand() * terrain.pts.length)], a = rand() * Math.PI * 2, d = p.hw + LIP_W + pad + rand() * near;
        x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d;
      } else { x = minX + 25 + rand() * (maxX - minX - 50); z = minZ + 25 + rand() * (maxZ - minZ - 50); }
      if (terrain.pts.some((p) => Math.hypot(x - p.x, z - p.z) < p.hw + LIP_W + pad)) continue;
      if (gap && used.some((q) => Math.hypot(x - q.x, z - q.z) < gap + q.gap)) continue;
      const y = terrain.heightAt(x, z);
      if (y < terrain.waterY + 0.8) continue;
      const sp = { x, y: y + lift, z, r: rand() * Math.PI * 2, s: s[0] + rand() * (s[1] - s[0]), gap };
      out.push(sp); if (gap) used.push(sp);
    }
    return out;
  };
  // draw one kind of object (a list of [shape, material] layers) at every spot
  const scatter = (layers, list, shadow = true) => {
    if (!list.length) return [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    return layers.map(([geo, mat]) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((sp, i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(sp.x, sp.y, sp.z), q.setFromEuler(e.set(sp.tx || 0, sp.r, sp.tz || 0, 'YXZ')), new THREE.Vector3(sp.s, sp.s, sp.s))));
      im.castShadow = shadow; im.receiveShadow = shadow; g.add(im); return im;
    });
  };
  build({ g, rand, spots, scatter, anim, center, terrain, track, bounds: terrain.bounds });
  return { group: g, animate: (t) => { for (const f of anim) f(t); } };
}

// ---------- fireworks: one cloud of points, reused burst after burst ----------
export function makeFireworks(center, { radius = 150, height = 80, bursts = 9, size = 3.2 } = {}) {
  const PER = 90, N = bursts * PER, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), dir = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  const B = Array.from({ length: bursts }, (_, i) => ({ t0: -10, wait: i * 0.45, c: new THREE.Color(), c2: new THREE.Color(), o: new THREE.Vector3(), r: 20, kind: 0 }));
  let last = null;
  const launch = (b, i, t) => {
    b.t0 = t; b.dur = 2 + Math.random() * 0.9; b.wait = b.dur + 0.2 + Math.random() * 1.6; b.r = 22 + Math.random() * 26; b.kind = Math.floor(Math.random() * 3);
    const a = Math.random() * Math.PI * 2, d = radius * (0.85 + Math.random() * 0.6);
    b.o.set(center.x + Math.cos(a) * d, center.y + height * (0.1 + Math.random() * 0.65), center.z + Math.sin(a) * d);
    b.c.setHSL(Math.random(), 1, 0.6); b.c2.setHSL(Math.random(), 1, 0.7);
    for (let k = 0; k < PER; k++) {
      const u = Math.random() * 2 - 1, th = Math.random() * 6.283, q = Math.sqrt(1 - u * u), v = b.kind === 1 ? 1 : 0.55 + Math.random() * 0.45;
      const y = b.kind === 2 ? Math.abs(u) * 0.4 : u;
      dir.set([Math.cos(th) * q * v, y * v, Math.sin(th) * q * v], (i * PER + k) * 3);
    }
  };
  return { points: pts, update(t) {
    if (last == null) B.forEach((b) => { b.t0 = t - 10; b.wait += 10; });
    last = t;
    B.forEach((b, i) => {
      if (t - b.t0 > b.wait) launch(b, i, t);
      const a = t - b.t0, k = a / (b.dur || 1), live = k < 1;
      const sp = 1 - Math.pow(1 - Math.min(1, k), 3), fade = live ? Math.pow(1 - k, 1.3) : 0;
      for (let j = 0; j < PER; j++) {
        const n = (i * PER + j) * 3, tw = fade * (0.55 + 0.45 * Math.sin(t * 28 + j * 7)) * 1.5, c = j % 3 ? b.c : b.c2;
        pos[n] = b.o.x + dir[n] * b.r * sp; pos[n + 1] = b.o.y + dir[n + 1] * b.r * sp - 7 * k * k; pos[n + 2] = b.o.z + dir[n + 2] * b.r * sp;
        col[n] = c.r * tw; col[n + 1] = c.g * tw; col[n + 2] = c.b * tw;
      }
    });
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
  } };
}

// giant bottles and cups, shared by a few worlds
const bottle = (glass, label, cap) => [
  [lathe([[0, 0], [1.5, 0], [1.6, 0.3], [1.6, 6.2], [1.3, 7.4], [0.62, 9], [0.55, 11], [0.66, 11.1], [0.66, 11.5], [0, 11.5]]), new THREE.MeshPhysicalMaterial({ color: glass, roughness: 0.12, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.88 })],
  [cyl(1.64, 1.64, 3, 0, 3.6, 0), label], [cyl(0.72, 0.72, 0.6, 0, 11.7, 0), std(cap, { metalness: 0.7, roughness: 0.3 })],
];
const redCup = (scale = 1) => [
  [lathe([[0, 0], [1.7, 0], [2.5, 6], [2.35, 6], [1.6, 0.3], [0, 0.3]]).scale(scale, scale, scale), std(0xd9202e, { roughness: 0.35, ...two })],
  [ring(2.45, 0.13, 0, 6, 0, Math.PI / 2).scale(scale, scale, scale), std(0xffffff)],
];

const BUILDERS = {
  // ---------------- New Year's Eve: a harbour full of fireworks ----------------
  nye({ g, rand, spots, scatter, anim, center, terrain, bounds }) {
    const fw = makeFireworks(center, { radius: Math.max(120, (bounds.maxX - bounds.minX) * 0.5), height: 95, bursts: 16, size: 3.6 });
    g.add(fw.points); anim.push((t) => fw.update(t));
    // the city across the water
    const win = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#0b1030'; c.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 9) for (let x = 4; x < w; x += 9) if (rand() < 0.5) { c.fillStyle = ['#ffe9a8', '#ffd23f', '#bcd6ff', '#fff6dc'][Math.floor(rand() * 4)]; c.fillRect(x, y, 5, 5); } });
    const sky = new THREE.MeshStandardMaterial({ color: 0x11163a, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 1, fog: false });
    const R = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.62 + 40, towers = [];
    for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + rand() * 0.06, d = R + rand() * 40; towers.push({ x: center.x + Math.cos(a) * d, y: center.y - 34, z: center.z + Math.sin(a) * d, r: a, s: 1 }); }
    const shapes = [[11, 46], [15, 62], [9, 78], [18, 38]];
    shapes.forEach(([w, h], k) => { const geo = box(w, h, w, 0, h / 2, 0); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 14), uv.getY(i) * (h / 28)); scatter([[geo, sky]], towers.filter((_, i) => i % 4 === k), false); });
    // festoon lights on poles, balloons, champagne and gold stars
    scatter([[join(cyl(0.09, 0.12, 5, 0, 2.5, 0), cyl(0.5, 0.6, 0.25, 0, 0.1, 0)), std(0x2a2f4d, { metalness: 0.6 })], [ball(0.42, 0, 5.3, 0), glow(0xffe2a0, 2.2)]], spots(46, 1.6, { near: 9, gap: 2 }), false);
    const cols = [0xffd23f, 0xff3d7f, 0x3de1ff, 0xffffff, 0xb06bff];
    cols.forEach((c) => scatter([[join(egg(0.9, 1.15, 0.9, 0, 4.6, 0), egg(0.9, 1.15, 0.9, 1.3, 3.9, 0.4), egg(0.85, 1.1, 0.85, -1.1, 3.7, 0.6)), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.18, clearcoat: 1, metalness: 0.2 })], [join(cyl(0.02, 0.02, 3.4, 0, 1.8, 0), cyl(0.02, 0.02, 2.8, 0.7, 1.4, 0.2, 0, 0, -0.42), cyl(0.02, 0.02, 2.7, -0.6, 1.3, 0.3, 0, 0, 0.4)), std(0xffffff)]], spots(9, 2.2, { near: 14, gap: 2, s: [0.9, 1.5] })));
    const lab = new THREE.MeshStandardMaterial({ map: text(256, 128, '#f6e9c4', (c, w, h) => { c.fillStyle = '#7a5a10'; c.font = '900 40px Georgia'; c.fillText('BUBBLES', w / 2, h * 0.4); c.font = '600 22px Georgia'; c.fillText('brut · extra fizzy', w / 2, h * 0.72); }), roughness: 0.6 });
    scatter(bottle(0x1f4d2b, lab, 0xe7b416), spots(12, 4, { near: 26, gap: 4, s: [0.7, 1.1] }));
    const star = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 0.55 : 1.3; star[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); }
    scatter([[mv(new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelEnabled: false }), 0, 2.6, 0), glow(0xffd23f, 0.7)], [cyl(0.05, 0.05, 1.6, 0, 0.7, 0), std(0xcccccc)]], spots(26, 1.8, { near: 16, gap: 1.5 }));
    const big = new Date(); const yr = big.getMonth() === 11 ? big.getFullYear() + 1 : big.getFullYear();
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), new THREE.MeshBasicMaterial({ map: canvasTex(512, 216, (c, w, h) => { c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 210px Arial Black, Arial'; c.shadowColor = '#ffb000'; c.shadowBlur = 24; c.fillStyle = '#ffe9a8'; c.fillText(String(yr), w / 2, h / 2 + 8, w - 20); }, false), transparent: true, ...two, fog: false }));
    const fp = terrain.pts[terrain.pts.length - 1]; sign.position.set(fp.x + fp.fx * 24, fp.y + 13, fp.z + fp.fz * 24); sign.lookAt(fp.x, fp.y + 6, fp.z); g.add(sign);
  },

  // ---------------- House Party: marble-sized on a giant table ----------------
  party({ g, rand, spots, scatter, anim, center, bounds }) {
    const beer = text(256, 128, '#f2ead6', (c, w, h) => { c.fillStyle = '#0e5a34'; c.fillRect(0, 8, w, 14); c.fillRect(0, h - 22, w, 14); c.font = '900 42px Arial Black, Arial'; c.fillText('LAGER', w / 2, h / 2); });
    const rum = text(256, 128, '#1b1b22', (c, w, h) => { c.fillStyle = '#ffd23f'; c.font = '900 44px Georgia'; c.fillText('OLD ROLLER', w / 2, h / 2, w - 20); });
    scatter(bottle(0x2f7d3a, std(0xffffff, { map: beer }), 0xd9a520), spots(14, 4, { near: 24, gap: 4, s: [1.1, 1.6] }));
    scatter(bottle(0x7a3b12, std(0xffffff, { map: rum }), 0x222222), spots(8, 4, { near: 30, gap: 4, s: [1.2, 1.7] }));
    scatter(redCup(), spots(22, 3.6, { near: 22, gap: 3.2, s: [0.9, 1.4] }));
    scatter(redCup(), spots(8, 5, { near: 20, gap: 5, s: [0.9, 1.2] }).map((s) => ({ ...s, tz: Math.PI / 2 - 0.13, y: s.y + 2.2 }))); // knocked over
    // pizza slices
    const sl = new THREE.Shape(); sl.moveTo(0, 0); sl.lineTo(-3.4, 9); sl.quadraticCurveTo(0, 10.6, 3.4, 9); sl.lineTo(0, 0);
    const flat = (o, d) => new THREE.ExtrudeGeometry(o, { depth: d, bevelEnabled: false }).rotateX(-Math.PI / 2);
    scatter([[flat(sl, 0.5), std(0xe9a83c)], [mv(flat(sl, 0.12).scale(0.9, 1, 0.9), 0, 0.5, -0.3), std(0xffd86b)], [join(cyl(0.9, 0.9, 0.14, 0.9, 0.68, -7), cyl(0.9, 0.9, 0.14, -1.2, 0.68, -6.2), cyl(0.75, 0.75, 0.14, 0.2, 0.68, -3.8)), std(0xb8291f)], [tube([[-3.5, 0.5, -8.8], [0, 0.6, -10], [3.5, 0.5, -8.8]], 0.62), std(0xc98139)]], spots(16, 7, { near: 20, gap: 5, s: [0.8, 1.2] }).map((s) => ({ ...s, y: s.y + 0.5 })));
    // bottle caps, crisps, ping pong balls, playing cards
    [0xe8152f, 0x1f6fe0, 0xffd23f].forEach((c) => scatter([[join(cyl(1.3, 1.45, 0.5, 0, 0.25, 0), ring(1.42, 0.09, 0, 0.08, 0, Math.PI / 2)), std(c, { metalness: 0.65, roughness: 0.3 })]], spots(16, 1.8, { near: 16, gap: 1.5 })));
    scatter([[egg(1.9, 0.22, 1.35, 0, 0.5, 0, 0.25), std(0xf4c64a, { roughness: 0.8 })]], spots(50, 2, { near: 20, s: [0.6, 1.1] }));
    scatter([[ball(1.05, 0, 1, 0), std(0xffffff, { roughness: 0.4 })]], spots(20, 1.8, { near: 16, gap: 1.4 }));
    ['A♠', 'K♥', 'Q♦', 'J♣'].forEach((t) => { const r = /[♥♦]/.test(t); const m = std(0xffffff, { map: text(128, 180, '#fffdf6', (c, w, h) => { c.fillStyle = r ? '#d4152a' : '#15151c'; c.font = '900 70px Arial'; c.fillText(t, w / 2, h / 2); }), ...two }); scatter([[box(4, 0.06, 5.6, 0, 0.35, 0), m]], spots(7, 3.6, { near: 20, gap: 3 }).map((s) => ({ ...s, tx: 0.05 }))); });
    // streamers and a mirror ball with sweeping coloured spots
    [0xff3d7f, 0x3de1ff, 0xffd23f, 0x5cff9d].forEach((c) => scatter([[tube(Array.from({ length: 26 }, (_, i) => [Math.cos(i * 0.9) * 0.9, 0.5 + Math.sin(i * 0.9) * 0.5 + 0.3, i * 0.32]), 0.11, 90), std(c)]], spots(9, 2, { near: 18, gap: 1.5 })));
    const disco = new THREE.Mesh(new THREE.SphereGeometry(16, 28, 18), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.12, flatShading: true, emissive: 0x8a5cff, emissiveIntensity: 0.25, fog: false }));
    disco.position.set(center.x, center.y + 105, center.z); g.add(disco);
    const lights = [0xff3d7f, 0x3de1ff, 0xffd23f].map((c) => { const l = new THREE.PointLight(c, 900, 120, 1.6); g.add(l); return l; });
    const span = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.28;
    anim.push((t) => { disco.rotation.y = t * 0.5; lights.forEach((l, i) => { const a = t * 0.55 + (i * Math.PI * 2) / 3; l.position.set(center.x + Math.cos(a) * span, center.y + 16, center.z + Math.sin(a * 1.3) * span); }); });
  },

  // ---------------- Beach Day ----------------
  beach({ spots, scatter }) {
    const frond = (a) => { const p = []; for (let i = 0; i <= 6; i++) { const k = i / 6; p.push([Math.cos(a) * k * 3.6, 6.9 + Math.sin(k * 2.6) * 1 - k * k * 1.6, Math.sin(a) * k * 3.6]); } const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))); return new THREE.TubeGeometry(c, 8, 0.42, 4).scale(1, 1, 1); };
    scatter([[tube([[0, 0, 0], [0.3, 2.4, 0], [0.2, 4.8, 0.1], [0, 7, 0]], 0.28), std(0x9a6b3f)], [join(...[0, 1, 2, 3, 4, 5, 6].map((k) => frond((k / 7) * 6.283))), std(0x2fa14a, { flatShading: true })], [join(ball(0.28, 0.35, 6.6, 0), ball(0.28, -0.2, 6.6, 0.3), ball(0.28, -0.1, 6.55, -0.35)), std(0x5a3a1a)]], spots(44, 3, { near: 30, gap: 2.5, s: [0.9, 1.6] }));
    // umbrellas with towels
    [[0xff4d6d, 0xffffff], [0x1fb6ff, 0xffe14d], [0xffb000, 0xffffff]].forEach(([a, b]) => {
      const seg = (from) => join(...[0, 1, 2, 3].map((k) => mv(new THREE.ConeGeometry(2.5, 1.1, 4, 1, true, (k * Math.PI) / 2 + from, Math.PI / 4), 0, 4.1, 0)));
      scatter([[seg(0), std(a, two)], [seg(Math.PI / 4), std(b, two)], [cyl(0.07, 0.07, 4.2, 0, 2.1, 0), std(0xf4f4f4)], [box(1.7, 0.06, 3.6, 1.6, 0.1, 0.4), std(a)], [join(box(1.72, 0.07, 0.4, 1.6, 0.1, -0.6), box(1.72, 0.07, 0.4, 1.6, 0.1, 1.4)), std(b)]], spots(11, 2.6, { near: 18, gap: 3 }));
    });
    // sandcastles
    const sand = std(0xe8c882, { roughness: 1 });
    scatter([[join(box(3.4, 1.3, 3.4, 0, 0.6, 0), ...[[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].flatMap(([x, z]) => [cyl(0.6, 0.72, 2.2, x, 1.1, z), cone(0.72, 0.9, x, 2.6, z)]), cyl(0.8, 0.95, 3, 0, 1.6, 0), cone(1, 1.2, 0, 3.6, 0)), sand], [join(cyl(0.03, 0.03, 1, 0, 4.6, 0), box(0.6, 0.35, 0.03, 0.3, 4.9, 0)), std(0xff4d6d)]], spots(15, 2.4, { near: 15, gap: 2.6 }));
    // beach balls, surfboards, starfish, buckets
    const bb = canvasTex(128, 64, (c, w, h) => ['#ff4d6d', '#fff', '#ffd23f', '#fff', '#1fb6ff', '#fff'].forEach((k, i) => { c.fillStyle = k; c.fillRect((i * w) / 6, 0, w / 6 + 1, h); }));
    scatter([[ball(1, 0, 1, 0), std(0xffffff, { map: bb, roughness: 0.3 })]], spots(20, 1.8, { near: 14, gap: 1.6, s: [0.8, 1.5] }));
    [0xff7a1a, 0x20c7c1, 0xff5fa8].forEach((c) => scatter([[egg(0.75, 3.1, 0.14, 0, 2.6, 0), std(c, { roughness: 0.25 })], [egg(0.14, 2.9, 0.16, 0, 2.6, 0), std(0xffffff)]], spots(7, 2, { near: 16, gap: 1.6 }).map((s) => ({ ...s, tx: 0.14 }))));
    scatter([[join(...[0, 1, 2, 3, 4].map((k) => egg(0.26, 0.14, 0.75, Math.sin((k / 5) * 6.283) * 0.55, 0.16, Math.cos((k / 5) * 6.283) * 0.55, 0, (k / 5) * 6.283))), std(0xff8a4d)]], spots(28, 1.5, { near: 10, s: [0.7, 1.3] }));
    scatter([[lathe([[0, 0], [0.6, 0], [0.8, 1.2], [0.74, 1.2], [0.55, 0.1], [0, 0.1]]), std(0x1f8fe0, two)], [ring(0.75, 0.05, 0, 1.4, 0), std(0xffffff)]], spots(16, 1.6, { near: 12, gap: 1.2 }));
  },

  // ---------------- Casino Royale ----------------
  casino({ g, rand, spots, scatter, anim }) {
    const die = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4122b'; for (const [x, y] of [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]]) { c.beginPath(); c.arc(x * w, y * h, w * 0.095, 0, 7); c.fill(); } }, false);
    const die2 = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d4152a'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (const x of [0.28, 0.72]) for (const y of [0.25, 0.5, 0.75]) { c.beginPath(); c.arc(x * w, y * h, w * 0.09, 0, 7); c.fill(); } }, false);
    [die, die2].forEach((m) => scatter([[box(3.4, 3.4, 3.4, 0, 1.7, 0), std(0xffffff, { map: m, roughness: 0.25 })]], spots(15, 3.2, { near: 20, gap: 3, s: [0.7, 1.5] }).map((s, i) => (i % 3 ? s : { ...s, tz: 0.6, y: s.y + 0.8 }))));
    // chip stacks
    [[0xd4152a, 5], [0x1f4fd0, 9], [0x15151c, 13], [0x118a4a, 7]].forEach(([c, n]) => {
      const edge = canvasTex(256, 32, (x, w, h) => { x.fillStyle = '#' + new THREE.Color(c).getHexString(); x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (let k = 0; k < 8; k++) x.fillRect((k * w) / 8, 0, w / 18, h); x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, w, 3); });
      const discs = []; for (let k = 0; k < n; k++) discs.push(cyl(1.6, 1.6, 0.42, (k % 3) * 0.08 - 0.08, 0.22 + k * 0.44, (k % 2) * 0.1));
      scatter([[join(...discs), std(0xffffff, { map: edge, roughness: 0.45 })], [cyl(1.05, 1.05, 0.03, 0, 0.45 + (n - 1) * 0.44, 0), std(0xfff3d0)]], spots(13, 2.4, { near: 16, gap: 2.2 }));
    });
    // standing cards
    [['A', '♠'], ['K', '♥'], ['Q', '♦'], ['J', '♣'], ['7', '♥']].forEach(([n, s]) => { const m = std(0xffffff, { ...two, roughness: 0.5, map: text(180, 260, '#fffdf6', (c, w, h) => { c.fillStyle = /[♥♦]/.test(s) ? '#d4152a' : '#15151c'; c.font = '900 50px Arial'; c.fillText(n, 28, 36); c.fillText(n, w - 28, h - 34); c.font = '120px Arial'; c.fillText(s, w / 2, h / 2 + 6); }) }); scatter([[join(box(4.2, 6, 0.07, 0, 2.9, 0.75, 0.25), box(4.2, 6, 0.07, 0, 2.9, -0.75, -0.25)), m]], spots(7, 3, { near: 20, gap: 3 })); });
    // roulette wheels that spin
    const wheel = canvasTex(512, 512, (c, w) => { const m = w / 2; for (let k = 0; k < 36; k++) { c.fillStyle = k === 0 ? '#118a4a' : k % 2 ? '#d4152a' : '#15151c'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, (k / 36) * 6.284, ((k + 1) / 36) * 6.284 + 0.01); c.fill(); } c.fillStyle = '#6b3a18'; c.beginPath(); c.arc(m, m, m * 0.6, 0, 7); c.fill(); c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.stroke(); }, false);
    for (const sp of spots(4, 8, { near: 16, gap: 8 })) {
      const w = new THREE.Group(); w.add(new THREE.Mesh(join(cyl(5.6, 5.2, 1.4, 0, 0.7, 0)), std(0x5a2f14, { roughness: 0.3 })));
      const top = new THREE.Mesh(cyl(5, 5, 0.1, 0, 1.45, 0), std(0xffffff, { map: wheel, roughness: 0.3 })), hub = new THREE.Mesh(lathe([[0, 3.4], [0.35, 3.3], [0.3, 2.4], [0.9, 1.9], [1.2, 1.4]]), std(0xe7b416, { metalness: 0.9, roughness: 0.2 }));
      w.add(top, hub); w.position.set(sp.x, sp.y, sp.z); g.add(w); anim.push((t) => { top.rotation.y = t * 1.2 + sp.r; });
    }
    // neon signs that flicker
    ['JACKPOT', 'LUCKY 7', 'ALL IN', '21'].forEach((t, i) => { const col = ['#ff3dbe', '#ffd23f', '#3de1ff', '#5cff9d'][i]; const m = new THREE.MeshBasicMaterial({ map: text(512, 180, '#0d0614', (c, w, h) => { c.strokeStyle = col; c.lineWidth = 10; c.shadowColor = col; c.shadowBlur = 22; c.strokeRect(16, 16, w - 32, h - 32); c.fillStyle = col; c.font = '900 100px Arial Black, Arial'; c.fillText(t, w / 2, h / 2 + 6, w - 60); }) }); scatter([[box(8, 2.8, 0.3, 0, 6.2, 0), m], [join(cyl(0.14, 0.14, 5, -2.8, 2.4, 0), cyl(0.14, 0.14, 5, 2.8, 2.4, 0)), std(0x222230, { metalness: 0.7 })]], spots(4, 3, { near: 18, gap: 4 })); anim.push((tm) => { m.color.setScalar(Math.sin(tm * 3 + i * 2) > -0.92 ? 1 : 0.35); }); });
  },

  // ---------------- Haunted Graveyard ----------------
  graveyard({ g, rand, spots, scatter, anim, center }) {
    const stoneM = std(0x7b828c, { roughness: 1 });
    ['RIP', 'LAST', 'DNF', 'OOPS'].forEach((t) => { const face = std(0xffffff, { roughness: 1, map: text(128, 160, '#7b828c', (c, w, h) => { c.fillStyle = '#3a3f47'; c.font = '900 44px Georgia'; c.fillText(t, w / 2, h * 0.42, w - 16); c.fillRect(w * 0.25, h * 0.62, w * 0.5, 5); c.fillRect(w * 0.32, h * 0.72, w * 0.36, 5); }) }); scatter([[join(box(1.7, 1.9, 0.42, 0, 0.95, 0), mv(new THREE.CylinderGeometry(0.85, 0.85, 0.42, 20), 0, 1.9, 0, Math.PI / 2)), stoneM], [mv(new THREE.PlaneGeometry(1.3, 1.6), 0, 1.25, 0.22), face]], spots(20, 1.8, { near: 18, gap: 1.6, s: [0.9, 1.5] }).map((s) => ({ ...s, tz: (rand() - 0.5) * 0.22, y: s.y - 0.12 }))); });
    scatter([[join(box(0.4, 3, 0.4, 0, 1.5, 0), box(1.7, 0.4, 0.4, 0, 2.1, 0), box(1.3, 0.5, 1.1, 0, 0.1, 0)), stoneM]], spots(18, 1.8, { near: 18, gap: 1.5 }).map((s) => ({ ...s, tz: (rand() - 0.5) * 0.25 })));
    // glowing pumpkins
    const pump = []; for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283; pump.push(egg(0.45, 0.72, 0.6, Math.cos(a) * 0.42, 0.65, Math.sin(a) * 0.42)); }
    const faceS = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return new THREE.ShapeGeometry(s); };
    const eyes = join(...[-0.32, 0.32].map((x) => mv(faceS([[-0.17, 0], [0.17, 0], [0, 0.28]]), x, 0.78, 1.0)), mv(faceS([[-0.5, 0.12], [-0.3, -0.04], [-0.18, 0.05], [0, -0.1], [0.18, 0.05], [0.3, -0.04], [0.5, 0.12], [0.3, -0.24], [-0.3, -0.24]]), 0, 0.5, 1.02));
    const eyeM = new THREE.MeshBasicMaterial({ color: 0xffd34d, ...two });
    scatter([[join(...pump), std(0xf07818, { roughness: 0.6, emissive: 0x7a2c00, emissiveIntensity: 0.5 })], [cyl(0.09, 0.14, 0.45, 0.05, 1.5, 0), std(0x3f6b2a)], [eyes, eyeM]], spots(46, 1.4, { near: 9, gap: 1.2, s: [0.8, 1.6] }));
    anim.push((t) => { eyeM.color.setHSL(0.11, 1, 0.55 + 0.12 * Math.sin(t * 9) * Math.sin(t * 5.3)); });
    // bare twisted trees
    const br = (x, y, z, a, l, r) => tube([[x, y, z], [x + Math.cos(a) * l * 0.5, y + l * 0.35, z + Math.sin(a) * l * 0.5], [x + Math.cos(a + 0.5) * l, y + l * 0.9, z + Math.sin(a + 0.5) * l]], r, 6);
    scatter([[join(tube([[0, -0.3, 0], [0.35, 2, 0.1], [-0.2, 4, 0], [0.2, 6, 0.2]], 0.36), br(0.2, 2.4, 0, 0.3, 2.8, 0.17), br(0, 3.5, 0, 2.6, 2.6, 0.16), br(-0.1, 4.3, 0, 4.3, 2.3, 0.14), br(0.1, 5.2, 0, 5.6, 1.9, 0.12), br(0.1, 5.4, 0, 1.6, 1.8, 0.11)), std(0x1c1715, { roughness: 1 })]], spots(54, 2.4, { near: 34, gap: 2, s: [1, 2] }));
    scatter([[join(...[-2, -1.2, -0.4, 0.4, 1.2, 2].flatMap((x) => [cyl(0.05, 0.05, 2, x, 1, 0), cone(0.12, 0.35, x, 2.15, 0)]), box(4.6, 0.09, 0.09, 0, 1.6, 0), box(4.6, 0.09, 0.09, 0, 0.5, 0)), std(0x15171c, { metalness: 0.6 })]], spots(26, 2.4, { near: 14, gap: 2.4 }));
    // ghosts drifting about
    const body = lathe([[0, 2.2], [0.5, 2.08], [0.82, 1.6], [0.9, 0.9], [1.02, 0.1], [0.75, 0.28], [0.5, 0.05], [0.2, 0.25], [0, 0.1]], 22);
    const gm = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xa8d8ff, emissiveIntensity: 0.55, transparent: true, opacity: 0.72, depthWrite: false, ...two }), dark = new THREE.MeshBasicMaterial({ color: 0x0b0d14 });
    for (const sp of spots(20, 1.4, { near: 10, gap: 3, s: [1, 1.8] })) {
      const gh = new THREE.Group(); gh.add(new THREE.Mesh(body, gm), new THREE.Mesh(join(egg(0.13, 0.2, 0.06, -0.26, 1.6, 0.78), egg(0.13, 0.2, 0.06, 0.26, 1.6, 0.78), egg(0.14, 0.2, 0.06, 0, 1.15, 0.88)), dark)); gh.scale.setScalar(sp.s); g.add(gh);
      anim.push((t) => { const a = t * 0.35 + sp.r; gh.position.set(sp.x + Math.cos(a) * 2, sp.y + 1.3 + Math.sin(t * 1.3 + sp.r) * 0.6, sp.z + Math.sin(a) * 2); gh.rotation.y = -a; });
    }
    const moon = new THREE.Mesh(new THREE.SphereGeometry(26, 32, 20), new THREE.MeshBasicMaterial({ color: 0xfdf3cf, fog: false })); moon.position.set(center.x + 190, center.y + 170, center.z + 330); g.add(moon);
  },

  // ---------------- Dino Jungle ----------------
  dino({ g, rand, spots, scatter, anim, center, bounds }) {
    const leaf = (a, l, lift) => tube([[0, 0.2, 0], [Math.cos(a) * l * 0.5, lift, Math.sin(a) * l * 0.5], [Math.cos(a) * l, lift * 0.35, Math.sin(a) * l]], 0.22, 6);
    scatter([[join(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => leaf(k * 0.785, 2.1, 1.5))), std(0x3fae3a, { flatShading: true })]], spots(110, 1.4, { near: 18, s: [0.7, 1.7] }));
    scatter([[tube([[0, 0, 0], [0.2, 3.5, 0], [0, 7, 0.2]], 0.42), std(0x6b4a2a)], [join(...[0, 1, 2, 3, 4, 5, 6].map((k) => mv(leaf(k * 0.9, 4.4, 1.7), 0, 6.7, 0))), std(0x2c8f34, { flatShading: true })]], spots(64, 3, { near: 40, gap: 2.4, s: [1, 2] }));
    // ribcages, skulls and nests of eggs
    const bone = std(0xf1e8cf, { roughness: 0.8 });
    const ribs = [tube([[0, 2.6, -4], [0, 3, 0], [0, 2.4, 4.5]], 0.26)]; for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) ribs.push(tube([[0, 2.9, k * 1.05], [sd * 1.9, 2.3, k * 1.05], [sd * 1.75, 0.1, k * 1.05 + 0.2]], 0.15, 8));
    scatter([[join(...ribs), bone]], spots(11, 4, { near: 18, gap: 4 }));
    scatter([[join(egg(1, 0.85, 1.5, 0, 0.9, 0), egg(0.75, 0.4, 1.2, 0, 0.35, 1.2), cone(0.16, 0.5, 0.35, 0.35, 2.1, Math.PI), cone(0.16, 0.5, -0.35, 0.35, 2.1, Math.PI)), bone], [join(ball(0.28, 0.6, 1.15, 0.85), ball(0.28, -0.6, 1.15, 0.85)), std(0x1a1512)]], spots(13, 2, { near: 14, gap: 2, s: [0.9, 1.6] }));
    scatter([[ring(1.5, 0.4, 0, 0.25, 0, Math.PI / 2), std(0x8a6a3a, { roughness: 1 })], [join(egg(0.55, 0.78, 0.55, 0.45, 0.8, 0), egg(0.55, 0.78, 0.55, -0.45, 0.8, 0.3), egg(0.55, 0.78, 0.55, 0, 0.8, -0.55)), std(0xe9f0c9, { roughness: 0.4 })]], spots(18, 2, { near: 12, gap: 2 }));
    // long-necks grazing and a two-legged one with a big mouth, both nodding along
    const eye = std(0x15151c), white = std(0xffffff);
    const long = (c) => { const m = std(c, { roughness: 0.8 }), d = new THREE.Group(); d.add(new THREE.Mesh(join(egg(2.2, 2, 3.6, 0, 4.6, 0), tube([[0, 5, -3], [0, 4.4, -5.5], [0, 2.6, -9]], 0.6), ...[[-1.3, 2], [1.3, 2], [-1.3, -2], [1.3, -2]].map(([x, z]) => cyl(0.7, 0.8, 4, x, 1.9, z))), m)); const n = new THREE.Group(); n.position.set(0, 5.4, 2.8); n.add(new THREE.Mesh(join(tube([[0, -0.4, -0.6], [0, 2.6, 1.6], [0, 6, 2.6], [0, 8.6, 3.4]], 0.75), egg(0.85, 0.75, 1.35, 0, 9, 4.2)), m), new THREE.Mesh(join(ball(0.2, 0.7, 9.3, 4.4), ball(0.2, -0.7, 9.3, 4.4)), eye)); d.add(n); return [d, n]; };
    const biter = (c) => { const m = std(c, { roughness: 0.8 }), d = new THREE.Group(); d.add(new THREE.Mesh(join(egg(1.7, 2.1, 2.8, 0, 5, 0), tube([[0, 5, -2], [0, 4.6, -4.6], [0, 5.2, -8]], 0.7), ...[-1.2, 1.2].flatMap((x) => [egg(0.85, 1.7, 1.1, x, 3.4, -0.2), cyl(0.38, 0.45, 2.4, x, 1.2, 0.1), box(0.9, 0.4, 1.7, x, 0.2, 0.5)]), ...[-1, 1].map((x) => tube([[x, 5.4, 2.2], [x * 1.1, 4.8, 3], [x, 4.9, 3.5]], 0.17))), m)); const n = new THREE.Group(); n.position.set(0, 6.4, 1.8); n.add(new THREE.Mesh(join(tube([[0, -0.6, -0.6], [0, 1, 0.6], [0, 1.8, 1.4]], 0.95), egg(1.1, 0.8, 2, 0, 2.5, 2.7), egg(0.9, 0.35, 1.6, 0, 1.3, 2.6, 0.18)), m), new THREE.Mesh(join(...[-0.6, -0.2, 0.2, 0.6].map((x) => cone(0.13, 0.42, x, 1.85, 4.1, Math.PI)), ...[1.9, 2.6, 3.3].flatMap((z) => [cone(0.12, 0.4, 0.75, 1.8, z, Math.PI), cone(0.12, 0.4, -0.75, 1.8, z, Math.PI)])), white), new THREE.Mesh(join(ball(0.2, 0.8, 3, 2.6), ball(0.2, -0.8, 3, 2.6)), eye)); d.add(n); return [d, n]; };
    const place = (mk, cols, n, pad, near) => { for (const sp of spots(n, pad, { near, gap: 6, s: [0.9, 1.5] })) { const [d, neck] = mk(cols[Math.floor(rand() * cols.length)]); d.position.set(sp.x, sp.y - 0.2, sp.z); d.rotation.y = sp.r; d.scale.setScalar(sp.s); d.traverse((o) => { o.castShadow = true; }); g.add(d); anim.push((t) => { neck.rotation.x = 0.16 * Math.sin(t * 0.9 + sp.r); neck.rotation.y = 0.3 * Math.sin(t * 0.5 + sp.r * 2); }); } };
    place(long, [0x5f9e6e, 0x5a86a8, 0x8f7fb0], 7, 9, 26); place(biter, [0xb0552f, 0x7a9a3a], 6, 6, 18);
    // a smoking volcano on the horizon
    const R = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.55 + 60;
    const v = new THREE.Mesh(new THREE.CylinderGeometry(16, 85, 95, 24, 1), new THREE.MeshStandardMaterial({ color: 0x5c5148, roughness: 1, flatShading: true, fog: false })); v.position.set(center.x - R, center.y + 5, center.z + R * 0.4);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(15, 17, 4, 24), glow(0xff5a1a, 2)); l.position.copy(v.position).add(new THREE.Vector3(0, 47, 0)); g.add(v, l);
  },

  // ---------------- Outback ----------------
  outback({ g, rand, spots, scatter, anim, center, bounds }) {
    // gum trees
    const can = std(0x7d9a5a, { flatShading: true });
    scatter([[join(tube([[0, -0.2, 0], [0.35, 2.4, 0.1], [0, 5, 0]], 0.3), tube([[0.2, 2.9, 0], [1.4, 4.4, 0.3], [2, 6, 0.4]], 0.17), tube([[0.1, 3.7, 0], [-1.1, 5, -0.4], [-1.6, 6.4, -0.5]], 0.15)), std(0xe9e0d0)], [join(mv(new THREE.IcosahedronGeometry(1.7, 1).scale(1.2, 0.7, 1.1), 0, 6, 0), mv(new THREE.IcosahedronGeometry(1.3, 1).scale(1.2, 0.65, 1), 2.1, 6.6, 0.4), mv(new THREE.IcosahedronGeometry(1.2, 1).scale(1.2, 0.65, 1), -1.7, 7, -0.5)), can]], spots(58, 2.6, { near: 38, gap: 2.4, s: [0.9, 1.9] }));
    scatter([[join(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => cone(0.09, 1.1, Math.cos(k * 0.7) * 0.25, 0.5, Math.sin(k * 0.7) * 0.25, Math.sin(k) * 0.4, 0, Math.cos(k * 2) * 0.4))), std(0xd9c27a)]], spots(150, 1.3, { near: 24, s: [0.7, 1.5] }), false);
    scatter([[join(cone(0.9, 2.6, 0, 1.2, 0), cone(0.6, 1.8, 0.6, 0.8, 0.3), cone(0.5, 1.5, -0.5, 0.7, -0.3)), std(0xa0431f, { roughness: 1, flatShading: true })]], spots(28, 1.8, { near: 22, gap: 1.6 }));
    // kangaroos that hop on the spot
    const fur = std(0xb5794a, { roughness: 0.9 }), dk = std(0x2a1a12);
    const roo = join(egg(0.6, 0.95, 0.75, 0, 1.35, 0, 0.35), tube([[0, 0.95, -0.4], [0, 0.45, -1.2], [0, 0.18, -2.2]], 0.17), egg(0.3, 0.62, 0.32, 0, 2.3, 0.45, 0.3), egg(0.25, 0.26, 0.45, 0, 2.95, 0.78), egg(0.09, 0.36, 0.07, 0.16, 3.4, 0.62), egg(0.09, 0.36, 0.07, -0.16, 3.4, 0.62), ...[-0.42, 0.42].flatMap((x) => [egg(0.24, 0.5, 0.42, x, 0.75, 0.1), box(0.2, 0.14, 1.1, x, 0.08, 0.45), tube([[x * 0.8, 2, 0.6], [x * 0.8, 1.6, 0.95]], 0.07, 4)]));
    const rf = join(ball(0.06, 0.18, 3.05, 1.05), ball(0.06, -0.18, 3.05, 1.05), ball(0.09, 0, 2.92, 1.24));
    for (const sp of spots(18, 1.8, { near: 12, gap: 2.4, s: [0.9, 1.4] })) { const r = new THREE.Group(); const a = new THREE.Mesh(roo, fur); a.castShadow = true; r.add(a, new THREE.Mesh(rf, dk)); r.scale.setScalar(sp.s); r.rotation.y = sp.r; g.add(r); anim.push((t) => { const h = Math.max(0, Math.sin(t * 5 + sp.r * 3)) * (Math.sin(t * 0.6 + sp.r) > 0 ? 1.1 : 0); r.position.set(sp.x, sp.y + h, sp.z); r.rotation.x = -h * 0.12; }); }
    // windpumps that turn
    const met = std(0xb9c0c9, { metalness: 0.7, roughness: 0.4 });
    for (const sp of spots(6, 3, { near: 16, gap: 5, s: [1, 1.5] })) {
      const w = new THREE.Group(); w.add(new THREE.Mesh(join(...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => mv(new THREE.CylinderGeometry(0.07, 0.09, 8.2, 6), x * 0.6, 4, z * 0.6, -z * 0.12, 0, x * 0.12)), ring(0.8, 0.05, 0, 3, 0, Math.PI / 2), ring(0.55, 0.05, 0, 5.4, 0, Math.PI / 2), box(0.06, 1.2, 1.7, 0, 8.2, -2)), met));
      const fan = new THREE.Group(); fan.position.set(0, 8.2, 0.5); fan.add(new THREE.Mesh(join(ring(1.75, 0.05), ...Array.from({ length: 14 }, (_, k) => box(0.42, 1.25, 0.05, 0, 1.1, 0, 0.35).rotateZ((k / 14) * 6.283))), met)); w.add(fan);
      w.position.set(sp.x, sp.y, sp.z); w.rotation.y = sp.r; w.scale.setScalar(sp.s); w.traverse((o) => { o.castShadow = true; }); g.add(w); anim.push((t) => { fan.rotation.z = t * 1.6 + sp.r; });
    }
    // the pub: corrugated iron, a verandah and a sign
    const iron = canvasTex(128, 128, (c, w, h) => { for (let x = 0; x < w; x += 8) { c.fillStyle = (x / 8) % 2 ? '#c3c8cc' : '#8e959b'; c.fillRect(x, 0, 8, h); } c.fillStyle = 'rgba(160,80,30,0.3)'; for (let k = 0; k < 14; k++) c.fillRect(rand() * w, rand() * h, 10 + rand() * 24, 3 + rand() * 12); }); iron.repeat.set(3, 2);
    const signT = text(512, 110, '#1d5a35', (c, w, h) => { c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#ffe9a8'; c.font = '900 56px Georgia'; c.fillText('THE DUSTY MARBLE', w / 2, h / 2 + 3, w - 40); });
    for (const sp of spots(3, 9, { near: 12, gap: 9, s: [1, 1.2], tries: 900 })) {
      const p = new THREE.Group(), wood = std(0x8a5a34), im = std(0xffffff, { map: iron, metalness: 0.4, roughness: 0.6 });
      p.add(new THREE.Mesh(box(12, 4.6, 7, 0, 2.3, 0), std(0xe9d3a4)), new THREE.Mesh(box(13, 0.18, 4.6, 0, 5.9, -2.1, 0.4), im), new THREE.Mesh(box(13, 0.18, 4.6, 0, 5.9, 2.1, -0.4), im), new THREE.Mesh(box(13, 0.15, 3, 0, 4.3, 5, 0.14), im));
      p.add(new THREE.Mesh(join(...[-6, -2, 2, 6].map((x) => box(0.22, 4.2, 0.22, x, 2, 6.2)), box(13, 0.25, 3, 0, 0.1, 5), box(1.5, 3, 0.1, 0, 1.6, 3.55)), wood), new THREE.Mesh(join(box(2, 1.4, 0.1, -3.6, 2.6, 3.55), box(2, 1.4, 0.1, 3.6, 2.6, 3.55)), glow(0xffcf6b, 0.8)));
      const s = new THREE.Mesh(new THREE.BoxGeometry(8, 1.7, 0.15), new THREE.MeshStandardMaterial({ map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: 0.25 })); s.position.set(0, 5.6, 6.5); p.add(s);
      p.position.set(sp.x, sp.y - 0.3, sp.z); p.rotation.y = sp.r; p.scale.setScalar(sp.s); p.traverse((o) => { o.castShadow = true; o.receiveShadow = true; }); g.add(p);
    }
    // a great red rock on the horizon
    const R = Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 0.55 + 90;
    const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(120, 44, 60), new THREE.MeshStandardMaterial({ color: 0xc4532a, roughness: 1, flatShading: true, fog: false })); rock.position.set(center.x + R * 0.3, center.y - 28, center.z + R); g.add(rock);
  },
};
