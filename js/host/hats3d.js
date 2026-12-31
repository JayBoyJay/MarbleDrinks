// 3D hat models, built from simple shapes. Each hat's base sits at y = 0,
// sized for a marble of radius 0.45.
import * as THREE from 'three';
import { buildTopper } from './toppers.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };

function stripes(c1, c2, n = 6) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const ctx = cv.getContext('2d');
  for (let i = 0; i < n; i++) { ctx.fillStyle = i % 2 ? c2 : c1; ctx.fillRect((i * 64) / n, 0, 64 / n + 1, 64); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function starry() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#3b1f7a'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#ffd23f';
  for (let i = 0; i < 14; i++) { const x = Math.random() * 128, y = Math.random() * 128, r = 3 + Math.random() * 4; ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } ctx.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

const BUILDERS = {
  tophat() {
    const g = new THREE.Group(), black = std(0x15151a, { roughness: 0.35 });
    g.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 32), black, 0, 0.015));
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.42, 32), black, 0, 0.24));
    g.add(mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.08, 32), std(0xc0392b), 0, 0.08));
    return g;
  },
  party() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.22, 0.55, 24), new THREE.MeshStandardMaterial({ map: stripes('#ff3d7f', '#ffd23f'), roughness: 0.5 }), 0, 0.275));
    g.add(mesh(new THREE.SphereGeometry(0.07, 12, 8), std(0x3de1ff), 0, 0.57));
    return g;
  },
  crown() {
    const g = new THREE.Group(), gold = std(0xf1c232, { metalness: 0.9, roughness: 0.25 });
    g.add(mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.15, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xf1c232, metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide }), 0, 0.075));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(0.06, 0.16, 8), gold, Math.cos(a) * 0.25, 0.22, Math.sin(a) * 0.25));
      g.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), std(i % 2 ? 0xe0115f : 0x2e86de, { metalness: 0.3, roughness: 0.1 }), Math.cos(a) * 0.272, 0.08, Math.sin(a) * 0.272));
    }
    return g;
  },
  cowboy() {
    const g = new THREE.Group(), brown = std(0x8b5a2b);
    const brim = mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.03, 32), brown, 0, 0.02); brim.scale.set(1, 1, 0.8); g.add(brim);
    const crown = mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.28, 24), brown, 0, 0.16); crown.scale.set(1, 1, 0.85); g.add(crown);
    g.add(mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.05, 24), std(0x2b1a0e), 0, 0.06));
    return g;
  },
  viking() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0x8e9aa6, { metalness: 0.7, roughness: 0.35 }), 0, -0.05));
    for (const side of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.06, 0.32, 12), std(0xf3ead2), side * 0.32, 0.14);
      horn.rotation.z = -side * 1.0; g.add(horn);
    }
    return g;
  },
  propeller() {
    const g = new THREE.Group();
    const cap = new THREE.SphereGeometry(0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    g.add(mesh(cap, new THREE.MeshStandardMaterial({ map: stripes('#ff3d3d', '#3d7bff', 8), roughness: 0.5 }), 0, -0.06));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 8), std(0x333333), 0, 0.28));
    const blades = new THREE.Group(); blades.position.y = 0.34; blades.name = 'spin';
    for (const a of [0, Math.PI]) { const b = mesh(new THREE.BoxGeometry(0.34, 0.01, 0.07), std(0xffd23f), Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17); blades.add(b); }
    g.add(blades);
    return g;
  },
  wizard() {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ map: starry(), roughness: 0.6 });
    g.add(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.03, 32), mat, 0, 0.015));
    const cone = mesh(new THREE.ConeGeometry(0.26, 0.75, 24), mat, 0, 0.39); cone.rotation.z = 0.12; g.add(cone);
    return g;
  },
  chef() {
    const g = new THREE.Group(), white = std(0xffffff, { roughness: 0.8 });
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 24), white, 0, 0.1));
    for (const [x, z] of [[0, 0], [0.12, 0.05], [-0.12, 0.05], [0, -0.12], [0.06, 0.12]]) g.add(mesh(new THREE.SphereGeometry(0.16, 12, 10), white, x, 0.3, z));
    return g;
  },
  halo() {
    const g = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(0.24, 0.035, 10, 32), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffd23f, emissiveIntensity: 1.2 }), 0, 0.22);
    ring.rotation.x = Math.PI / 2; ring.name = 'bob'; g.add(ring);
    return g;
  },
  cone() {
    const g = new THREE.Group(), orange = std(0xff6a13);
    g.add(mesh(new THREE.BoxGeometry(0.42, 0.04, 0.42), orange, 0, 0.02));
    g.add(mesh(new THREE.ConeGeometry(0.2, 0.5, 24), orange, 0, 0.29));
    g.add(mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.08, 24), std(0xffffff), 0, 0.26));
    return g;
  },
  santa() {
    const g = new THREE.Group();
    const cone = mesh(new THREE.ConeGeometry(0.24, 0.48, 24), std(0xd4202c), 0, 0.26); cone.rotation.z = 0.35; g.add(cone);
    const band = mesh(new THREE.TorusGeometry(0.24, 0.06, 10, 28), std(0xffffff, { roughness: 0.9 }), 0, 0.04); band.rotation.x = Math.PI / 2; g.add(band);
    g.add(mesh(new THREE.SphereGeometry(0.07, 12, 8), std(0xffffff, { roughness: 0.9 }), -0.16, 0.48));
    return g;
  },
  sombrero() {
    const g = new THREE.Group(), straw = std(0xe6c36a, { roughness: 0.9 });
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 36), straw, 0, 0.02));
    const rim = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 40), straw, 0, 0.05); rim.rotation.x = Math.PI / 2; g.add(rim);
    g.add(mesh(new THREE.ConeGeometry(0.24, 0.42, 24), straw, 0, 0.23));
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 24), new THREE.MeshStandardMaterial({ map: stripes('#e74c3c', '#27ae60', 10) }), 0, 0.09));
    return g;
  },
  bunny() {
    const g = new THREE.Group(), white = std(0xffffff, { roughness: 0.9 }), pink = std(0xff9fcf);
    for (const side of [-1, 1]) {
      const ear = new THREE.Group(); ear.position.set(side * 0.13, 0, 0); ear.rotation.z = -side * 0.18;
      const outer = mesh(new THREE.CapsuleGeometry(0.075, 0.38, 6, 12), white, 0, 0.26); outer.scale.set(1, 1, 0.5); ear.add(outer);
      const inner = mesh(new THREE.CapsuleGeometry(0.04, 0.3, 6, 12), pink, 0, 0.26, 0.03); inner.scale.set(1, 1, 0.4); ear.add(inner);
      g.add(ear);
    }
    return g;
  },
};

// ---------------- New Year's Eve ----------------
// the year we're all counting down to (or, in January, the one that just started)
const newYear = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() > 0 ? 1 : 0); };
function drawn(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
Object.assign(BUILDERS, {
  newyear() { // the year on a glittery headband
    const g = new THREE.Group(), gold = std(0xffcf3f, { metalness: 0.8, roughness: 0.25 }), text = String(newYear());
    const band = mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 32, Math.PI), std(0x1b1330), 0, -0.14); g.add(band);
    const map = drawn(256, 128, (c, w, h) => { c.font = '900 104px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.lineJoin = 'round'; c.strokeStyle = '#7a1f5c'; c.strokeText(text, w / 2, h / 2 + 4, w - 18); const gr = c.createLinearGradient(0, 10, 0, h); gr.addColorStop(0, '#fff6c8'); gr.addColorStop(0.5, '#ffc928'); gr.addColorStop(1, '#ff8a1f'); c.fillStyle = gr; c.fillText(text, w / 2, h / 2 + 4, w - 18); });
    // two faces, so it reads the right way round from behind the marble and in front of it
    for (const turn of [0, Math.PI]) { const p = mesh(new THREE.PlaneGeometry(0.92, 0.46), new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.3, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35, roughness: 0.4 }), 0, 0.42, turn ? -0.012 : 0.012); p.rotation.y = turn; g.add(p); }
    for (const x of [-0.2, 0.2]) g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6), gold, x, 0.14));
    return g;
  },
  bubbly() {
    const g = new THREE.Group(), glass = std(0x1f5a34, { roughness: 0.12, metalness: 0.1 }), foil = std(0xe8b93a, { metalness: 0.9, roughness: 0.3 });
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.34, 24), glass, 0, 0.17)); g.add(mesh(new THREE.CylinderGeometry(0.06, 0.17, 0.16, 24), glass, 0, 0.42)); g.add(mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.17, 20), foil, 0, 0.57));
    g.add(mesh(new THREE.CylinderGeometry(0.174, 0.174, 0.15, 24), std(0xfff3d0), 0, 0.18)); const cork = mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.08, 12), std(0xc99a62), 0, 0.72); cork.name = 'bob'; cork.userData.y = 0.74; g.add(cork); return g;
  },
  disco() {
    const g = new THREE.Group(), map = drawn(128, 64, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { const v = 150 + Math.random() * 105; c.fillStyle = Math.random() < 0.25 ? `hsl(${Math.random() * 360} 90% 75%)` : `rgb(${v},${v},${v + 10})`; c.fillRect(x * 8 + 0.6, y * 8 + 0.6, 6.8, 6.8); } });
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), std(0x999999), 0, 0.05)); const ball = mesh(new THREE.SphereGeometry(0.27, 24, 16), new THREE.MeshStandardMaterial({ map, metalness: 0.75, roughness: 0.15, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3, flatShading: true }), 0, 0.36); ball.name = 'turn'; g.add(ball); return g;
  },
  sparklers() {
    const g = new THREE.Group(); g.add(mesh(new THREE.TorusGeometry(0.31, 0.028, 8, 32, Math.PI), std(0x8a1f4f), 0, -0.14));
    for (const s of [-1, 1]) { const st = new THREE.Group(); st.position.set(s * 0.17, 0.12, 0); st.rotation.z = -s * 0.3; st.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 6), std(0x777777), 0, 0.2)); const tip = new THREE.Group(); tip.position.y = 0.42; tip.name = 'fizz' + (s > 0 ? 1 : 0); for (let i = 0; i < 9; i++) { const r = mesh(new THREE.BoxGeometry(0.012, 0.3, 0.012), new THREE.MeshBasicMaterial({ color: i % 3 ? 0xffe27a : 0xffffff })); r.castShadow = false; r.rotation.set(Math.random() * 3.1, Math.random() * 3.1, Math.random() * 3.1); tip.add(r); } st.add(tip); g.add(st); }
    return g;
  },
  clock() {
    const g = new THREE.Group(), rim = std(0xe8b93a, { metalness: 0.85, roughness: 0.25 }), map = drawn(128, 128, (c, w) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, w); c.translate(64, 64); c.strokeStyle = '#1b1330'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { c.save(); c.rotate((i * Math.PI) / 6); c.lineWidth = i % 3 ? 3 : 6; c.beginPath(); c.moveTo(0, -54); c.lineTo(0, i % 3 ? -48 : -43); c.stroke(); c.restore(); } c.lineWidth = 7; c.beginPath(); c.moveTo(0, 4); c.lineTo(0, -28); c.stroke(); c.rotate(-0.12); c.lineWidth = 4; c.strokeStyle = '#d61d4e'; c.beginPath(); c.moveTo(0, 8); c.lineTo(0, -44); c.stroke(); });
    const body = mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 32), rim, 0, 0.32); body.rotation.x = Math.PI / 2; g.add(body); for (const turn of [0, Math.PI]) { const f = mesh(new THREE.CircleGeometry(0.235, 32), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }), 0, 0.32, turn ? -0.063 : 0.063); f.rotation.y = turn; g.add(f); }
    for (const s of [-1, 1]) { g.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), rim, s * 0.17, 0.6)); g.add(mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.1, 8), rim, s * 0.15, 0.04)); } return g;
  },
  rocket() {
    const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.36, 20), new THREE.MeshStandardMaterial({ map: stripes('#ff3d7f', '#ffffff', 6), roughness: 0.4 }), 0, 0.3)); g.add(mesh(new THREE.ConeGeometry(0.135, 0.2, 20), std(0x3d7bff), 0, 0.58)); g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), std(0xc99a62), 0.1, 0.12));
    const f = mesh(new THREE.ConeGeometry(0.075, 0.2, 12), new THREE.MeshBasicMaterial({ color: 0xffa21f })); f.rotation.x = Math.PI; f.position.y = 0.03; f.name = 'flame'; f.castShadow = false; g.add(f); return g;
  },
});

// Parts that move, by name; everything else in a topper is melted down into as few
// pieces as possible, since every marble's topper gets drawn again on every split screen.
const MOVES = {
  spin: (o, t) => { o.rotation.y = t * 14; }, turn: (o, t) => { o.rotation.y = t * 1.8; }, wheel: (o, t) => { o.rotation.z = t * 3.2; },
  bob: (o, t) => { o.position.y = (o.userData.y ?? 0.24) + Math.sin(t * 3) * 0.04; }, sway: (o, t) => { o.rotation.z = (o.userData.rz || 0) + Math.sin(t * 2.3) * 0.11; },
  pulse: (o, t) => { o.scale.setScalar(1 + 0.11 * Math.sin(t * 5)); }, flame: (o, t) => { o.scale.set(1, 0.8 + 0.5 * Math.abs(Math.sin(t * 23)), 1); },
  flapL: (o, t) => { o.rotation.y = 0.25 + 0.5 * Math.sin(t * 8); }, flapR: (o, t) => { o.rotation.y = -0.25 - 0.5 * Math.sin(t * 8); },
  fizz0: (o, t) => fizz(o, t, 0), fizz1: (o, t) => fizz(o, t, 1),
};
const fizz = (o, t, k) => { o.rotation.set(t * 9 + k, t * 7, t * 11); o.scale.setScalar(0.75 + 0.35 * Math.abs(Math.sin(t * 31 + k * 2))); };
function melt(root) {
  const out = new THREE.Group(), lots = new Map(), v = new THREE.Vector3(), N = new THREE.Matrix3();
  const pour = (mesh, M) => {
    const m = mesh.material; if (m.map) { const c = new THREE.Mesh(mesh.geometry, m); M.decompose(c.position, c.quaternion, c.scale); c.castShadow = mesh.castShadow; out.add(c); return; }
    const glow = m.emissive && m.emissiveIntensity > 0 && m.emissive.getHex() ? m.emissive.getHex() + '*' + m.emissiveIntensity : '', key = [m.type, m.roughness, m.metalness, glow, m.side, m.opacity, m.flatShading].join('|');
    let L = lots.get(key); if (!L) { const w = m.clone(); w.color.set(0xffffff); w.vertexColors = true; if (m.opacity < 1) w.depthWrite = false; lots.set(key, L = { w, p: [], n: [], c: [], shadow: mesh.castShadow }); }
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, P = g.attributes.position, Q = g.attributes.normal, flip = M.determinant() < 0; N.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) { const j = flip ? i - (i % 3) + (2 - (i % 3)) : i; v.fromBufferAttribute(P, j).applyMatrix4(M); L.p.push(v.x, v.y, v.z); v.fromBufferAttribute(Q, j).applyMatrix3(N).normalize(); L.n.push(v.x, v.y, v.z); L.c.push(m.color.r, m.color.g, m.color.b); }
  };
  const walk = (o, M) => { for (const c of o.children) {
    c.updateMatrix(); const W = M.clone().multiply(c.matrix);
    if (MOVES[c.name]) { const q = c.isMesh ? new THREE.Mesh(c.geometry, c.material) : melt(c); q.name = c.name; W.decompose(q.position, q.quaternion, q.scale); q.userData = { ...c.userData, rz: c.rotation.z }; q.castShadow = c.castShadow; out.add(q); } else { if (c.isMesh) pour(c, W); walk(c, W); }
  } };
  walk(root, new THREE.Matrix4());
  for (const L of lots.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(L.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(L.c, 3)); const m = new THREE.Mesh(g, L.w); m.castShadow = L.shadow; out.add(m); }
  return out;
}

const made = new Map(); // each topper is built once, then copied
export function makeHat(id) {
  if (!made.has(id)) { const raw = BUILDERS[id] ? BUILDERS[id]() : buildTopper(id); made.set(id, raw ? melt(raw) : null); }
  const t = made.get(id); if (!t) return null;
  const g = t.clone(true); g.userData.hat = id; g.userData.moves = [];
  g.traverse((o) => { if (MOVES[o.name]) g.userData.moves.push(o); });
  return g;
}

// gentle idle animation: propellers spin, halos bob, wings flap
export function animateHat(g, t) { for (const o of g.userData.moves || []) MOVES[o.name](o, t); }
