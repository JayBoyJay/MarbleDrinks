// 3D for the party track parts: mystery pipes, cannon, stompers, cup pong,
// whirlpool, drawbridge, conveyor belts, wrecking balls, DJ turntable, geysers
// and fans. The timing of anything that moves comes from track.js, so what you
// see always matches the physics.
import * as THREE from 'three';
import { DS, worldPos, frameAt, surfH, renderH, LIP_W, stomperLift, drawbridgeLift, wreckerAngle, geyserJet, fanGust } from './track.js';
import { frameMatrix, canvasTex } from './render.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const glow = (color, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
const at = (track, s, u, h) => { const o = {}; worldPos(track, s, u, h, o); return new THREE.Vector3(o.x, o.y, o.z); };
const on = (track, s, u, h = 0) => at(track, s, u, surfH(frameAt(track, s), u) + h);
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
// a group whose local axes are: x = across (left), y = up, z = down the track
const local = (track, s, u, h) => { const g = new THREE.Group(); g.applyMatrix4(frameMatrix(track, s, u, h)); return g; };
const shadow = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

function strip(rings, uvs) {
  const pos = [], uv = [], idx = [], n = rings[0].length;
  rings.forEach((r, i) => r.forEach((p, k) => { pos.push(p.x, p.y, p.z); uv.push(...uvs[i][k]); }));
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const hazard = () => canvasTex(128, 64, (c, w, h) => {
  c.fillStyle = '#ffd400'; c.fillRect(0, 0, w, h); c.fillStyle = '#111';
  for (let x = -h; x < w + h; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 16, 0); c.lineTo(x + 16 - h, h); c.lineTo(x - h, h); c.fill(); }
});
const questionTex = () => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#1a1036'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
  c.fillStyle = '#ffd23f'; c.font = '900 96px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h / 2 + 6);
}, false);
const beltTex = (fwd) => canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = fwd ? '#0d4a2c' : '#5a1220'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(0,0,0,0.35)'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 3);
  c.strokeStyle = fwd ? '#5cff9d' : '#ff6b7a'; c.lineWidth = 16;
  const [a, b] = fwd ? [0.25, 0.7] : [0.75, 0.3];
  c.beginPath(); c.moveTo(16, h * a); c.lineTo(w / 2, h * b); c.lineTo(w - 16, h * a); c.stroke();
});
const waterTex = (hex) => canvasTex(256, 256, (c, w, h) => {
  const col = '#' + new THREE.Color(hex).getHexString();
  c.fillStyle = col; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  for (let k = -2; k < 10; k++) { c.lineWidth = 4 + (k % 3) * 4; c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 90, h); c.stroke(); }
  c.fillStyle = 'rgba(0,20,60,0.35)'; c.fillRect(0, 0, w, 40);
});
const vinylTex = () => canvasTex(512, 512, (c, w) => {
  const m = w / 2;
  c.fillStyle = '#0b0b10'; c.beginPath(); c.arc(m, m, m, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 1.5;
  for (let r = m * 0.4; r < m * 0.97; r += 5) { c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,0.13)';
  for (const a of [0.3, 3.44]) { c.beginPath(); c.moveTo(m, m); c.arc(m, m, m * 0.96, a, a + 0.5); c.fill(); }
  c.fillStyle = '#ff3d7f'; c.beginPath(); c.arc(m, m, m * 0.34, 0, 7); c.fill();
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(m, m, m * 0.27, 0, 7); c.fill();
  c.fillStyle = '#1a1036'; c.font = '900 34px Arial Black, Arial'; c.textAlign = 'center'; c.fillText('MARBLE', m, m - 14); c.fillText('MAYHEM', m, m + 34);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(m, m, 8, 0, 7); c.fill();
}, false);

export function buildParts(track, g) {
  const T = track.themeData;
  const out = { stompers: [], drawbridges: [], wreckers: [], decks: [], geysers: [], fans: [], spin: [], belts: [], cannons: [], cups: [] };

  // ---------------- mystery pipes: clear tubes so you can watch who got which ----------------
  for (const d of track.pipes) {
    const cols = [0xff3d7f, 0x3de1ff, 0xffd23f];
    const f = frameAt(track, d.sIn), W = f.hw + 0.7;
    const shape = new THREE.Shape();
    shape.moveTo(-W, -0.4); shape.lineTo(W, -0.4); shape.lineTo(W, 2.6); shape.lineTo(-W, 2.6); shape.lineTo(-W, -0.4);
    for (const u of d.us) { const hole = new THREE.Path(); hole.absarc(u, surfH(f, u) + 0.78, 0.8, 0, Math.PI * 2, true); shape.holes.push(hole); }
    const wall = local(track, d.sIn, 0, 0);
    wall.add(mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false, curveSegments: 24 }), std(0x2a1d5a, { roughness: 0.5 })));
    const sign = new THREE.MeshBasicMaterial({ map: questionTex() });
    d.us.forEach((u) => wall.add(mesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), sign, u, 3.25, -0.02)));
    g.add(shadow(wall));
    d.us.forEach((u, i) => {
      const pts = [];
      for (let s = d.sIn; s <= d.sOut; s += 1) pts.push(on(track, s, u, 0.78));
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 2, 0.8, 18), new THREE.MeshStandardMaterial({ color: cols[i], transparent: true, opacity: 0.33, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
      tube.renderOrder = 3; g.add(tube);
      for (const s of [d.sIn - 0.05, d.sIn + 7, d.sIn + 14, d.sOut]) {
        const rg = local(track, s, u, surfH(frameAt(track, s), u) + 0.78);
        rg.add(mesh(new THREE.TorusGeometry(0.84, 0.1, 10, 30), glow(cols[i], 0.7))); g.add(rg);
      }
    });
  }

  // ---------------- cannon ----------------
  for (const d of track.cannons) {
    const c = local(track, d.sIn + 1.4, 0, 0.9);
    const iron = std(0x23242c, { metalness: 0.8, roughness: 0.35 }), brass = std(0xe0a92b, { metalness: 0.9, roughness: 0.25 });
    const barrel = new THREE.Group();
    const prof = [[0, -1.5], [0.95, -1.45], [1.25, -1.1], [1.2, 0], [1.02, 2.6], [1.18, 2.75], [1.18, 3.1], [0.82, 3.1], [0.8, 0.4]].map(([x, y]) => new THREE.Vector2(x, y));
    barrel.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 32), new THREE.MeshStandardMaterial({ color: 0x23242c, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide })));
    for (const y of [-0.9, 0.7, 2.2]) barrel.add(mesh(new THREE.TorusGeometry(1.2 - y * 0.05, 0.09, 8, 32).rotateX(Math.PI / 2), brass, 0, y, 0));
    barrel.rotation.x = THREE.MathUtils.degToRad(58); barrel.position.y = 0.5;
    c.add(barrel);
    for (const x of [-1.45, 1.45]) {
      const wheel = new THREE.Group(); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.13, 10, 28).rotateY(Math.PI / 2), std(0x6b4423)));
      for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.8, 0.12), std(0x8a5a2e)); sp.rotation.x = (k * Math.PI) / 4; wheel.add(sp); }
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 12).rotateZ(Math.PI / 2), brass)); wheel.position.set(x, 0.15, -0.2); c.add(wheel);
    }
    g.add(shadow(c));
    out.cannons.push({ def: d, barrel });
    // a landing target on the far side
    const tg = local(track, d.sOut + 2, 0, 0.05);
    [[1.5, 0xe8152f], [1.0, 0xffffff], [0.5, 0xe8152f]].forEach(([r, col], i) => tg.add(mesh(new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), std(col), 0, i * 0.015, 0)));
    g.add(tg);
  }

  // ---------------- stompers ----------------
  for (const st of track.stompers) {
    const f = frameAt(track, st.s), base = local(track, st.s, 0, 0);
    const steel = std(0x5a6072, { metalness: 0.7, roughness: 0.35 }), W = f.hw + LIP_W * 0.5;
    for (const x of [-W, W]) base.add(mesh(new THREE.BoxGeometry(0.4, 6.2, 0.6), steel, x, 3, 0));
    base.add(mesh(new THREE.BoxGeometry(W * 2 + 0.6, 0.6, 1.1), std(0xffffff, { map: hazard() }), 0, 6, 0));
    const head = new THREE.Group();
    head.add(mesh(new THREE.BoxGeometry(st.w, 1.1, st.d), std(T.accent, { roughness: 0.35, metalness: 0.2 }), 0, 0.6, 0));
    head.add(mesh(new THREE.BoxGeometry(st.w + 0.06, 0.28, st.d + 0.06), std(0xffffff, { map: hazard() }), 0, 0.16, 0));
    head.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 5.4, 14), std(0xd9dde6, { metalness: 0.9, roughness: 0.2 }), 0, 3.7, 0));
    head.position.x = st.u; base.add(head);
    g.add(shadow(base));
    out.stompers.push({ def: st, head, floor: surfH(f, st.u) * 0.6 });
  }

  // ---------------- cup pong ----------------
  for (const d of track.cuppong) {
    // kicker ramp
    const rings = [], uvs = [];
    for (let k = 0; k <= 6; k++) {
      const s = d.s - 2.2 + k * 0.37, f = frameAt(track, s), row = [], uv = [];
      for (let q = 0; q <= 10; q++) { const u = f.hw * 0.9 - (f.hw * 1.8 * q) / 10; row.push(on(track, s, u, 0.03 + 0.6 * (k / 6) ** 2)); uv.push([q / 3, k / 6]); }
      rings.push(row); uvs.push(uv);
    }
    const ramp = new THREE.Mesh(strip(rings, uvs), std(0xffffff, { map: hazard(), side: THREE.DoubleSide })); ramp.receiveShadow = true; g.add(ramp);
    const prof = [[0, 0], [0.6, 0], [0.92, 1.7], [0.98, 1.72], [0.98, 1.8], [0.9, 1.8], [0.58, 0.08], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y));
    const cupGeo = new THREE.LatheGeometry(prof, 28);
    const red = new THREE.MeshStandardMaterial({ color: 0xdc1f2e, roughness: 0.35, side: THREE.DoubleSide });
    const rim = std(0xffffff, { roughness: 0.4 }), beer = std(0xf2b134, { roughness: 0.15, emissive: 0x6b4300, emissiveIntensity: 0.4 });
    for (const c of d.cups) {
      const s = d.s + c.ds, cup = local(track, s, c.u, surfH(frameAt(track, s), c.u) - 0.05);
      cup.add(new THREE.Mesh(cupGeo, red), mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 28).rotateX(Math.PI / 2), rim, 0, 1.8, 0), mesh(new THREE.CircleGeometry(0.7, 24).rotateX(-Math.PI / 2), beer, 0, 0.55, 0));
      g.add(shadow(cup)); out.cups.push(cup);
    }
  }

  // ---------------- whirlpool ----------------
  for (const d of track.whirls) {
    const rings = [], uvs = [], RN = 10, AN = 48;
    for (let i = 0; i <= RN; i++) {
      const r = 0.55 + (d.R - 0.65) * (i / RN), row = [], uv = [];
      for (let k = 0; k <= AN; k++) { const a = (k / AN) * Math.PI * 2; row.push(on(track, d.sc + r * Math.cos(a), r * Math.sin(a), 0.07)); uv.push([(k / AN) * 3, (i / RN) * 1.4]); }
      rings.push(row); uvs.push(uv);
    }
    const tex = waterTex(T.water && track.theme !== 'lava' ? T.water : track.theme === 'lava' ? 0xff5a00 : 0x1f8fe0);
    const water = new THREE.Mesh(strip(rings, uvs), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    water.receiveShadow = true; g.add(water);
    const hole = local(track, d.sc, 0, surfH(frameAt(track, d.sc), 0) + 0.1);
    hole.add(new THREE.Mesh(new THREE.CircleGeometry(0.75, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05060d })));
    hole.add(mesh(new THREE.TorusGeometry(0.78, 0.1, 8, 28).rotateX(Math.PI / 2), std(0xe9f6ff, { roughness: 0.2 })));
    g.add(hole);
    // where it spits them back out
    const ex = local(track, d.sOut - 0.4, 0, 0.7);
    ex.add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 24, 1, true).rotateX(Math.PI / 2), std(0x3b8f5a, { side: THREE.DoubleSide, metalness: 0.2 })));
    ex.add(mesh(new THREE.TorusGeometry(0.9, 0.14, 10, 28), std(0x52c07a), 0, 0, 0.8), mesh(new THREE.CircleGeometry(0.84, 24), new THREE.MeshBasicMaterial({ color: 0x05060d, side: THREE.DoubleSide }), 0, 0, -0.5));
    g.add(shadow(ex));
    out.spin.push({ tex, dir: d.dir });
  }

  // ---------------- drawbridge ----------------
  for (const d of track.drawbridges) {
    const f = frameAt(track, d.gap0), len = d.gap1 - d.gap0, W = f.hw + 0.3;
    const hinge = local(track, d.gap0 - 0.1, 0, 0);
    const deck = new THREE.Group();
    const wood = [std(0x9b6b3f), std(0x7c5230)];
    for (let k = 0; k < 10; k++) deck.add(mesh(new THREE.BoxGeometry(W * 2, 0.2, len / 10 - 0.05), wood[k % 2], 0, -0.1, (k + 0.5) * (len / 10) + 0.1));
    for (const x of [-W + 0.1, W - 0.1]) deck.add(mesh(new THREE.BoxGeometry(0.22, 0.4, len), std(0x4a3222), x, 0.1, len / 2 + 0.1));
    hinge.add(deck);
    const stone = std(0x8b8f99, { roughness: 0.9 });
    for (const x of [-W - 0.75, W + 0.75]) {
      hinge.add(mesh(new THREE.BoxGeometry(1.2, 6.4, 1.2), stone, x, 2.4, -0.4));
      hinge.add(mesh(new THREE.ConeGeometry(1.05, 1.5, 4).rotateY(Math.PI / 4), std(T.accent), x, 6.3, -0.4));
    }
    const lights = [-W - 0.75, W + 0.75].map((x) => { const l = mesh(new THREE.SphereGeometry(0.26, 14, 10), glow(0xff2b2b, 1.6), x, 4.3, -1.05); hinge.add(l); return l; });
    const chains = [-W, W].map((x) => { const c = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), std(0x333844, { metalness: 0.8 }), x, 3, 2); hinge.add(c); return c; });
    g.add(shadow(hinge));
    out.drawbridges.push({ def: d, deck, lights, chains, len, W });
  }

  // ---------------- conveyor belts ----------------
  if (track.belts.length) {
    const F = beltTex(true), B = beltTex(false);
    out.belts.push({ F, B });
    const mats = { 1: new THREE.MeshStandardMaterial({ map: F, roughness: 0.5, side: THREE.DoubleSide, emissive: 0x5cff9d, emissiveMap: F, emissiveIntensity: 0.25 }), '-1': new THREE.MeshStandardMaterial({ map: B, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xff6b7a, emissiveMap: B, emissiveIntensity: 0.25 }) };
    for (const b of track.belts) {
      const rings = [], uvs = [];
      for (let s = b.s0; s <= b.s1 + 1e-6; s += DS) {
        const f = frameAt(track, s), u0 = Math.max(b.u0, -f.hw * 0.9), u1 = Math.min(b.u1, f.hw * 0.9), row = [], uv = [];
        for (let k = 0; k <= 6; k++) { const u = u1 + ((u0 - u1) * k) / 6; row.push(on(track, s, u, 0.05)); uv.push([k / 6, (s - b.s0) / 2]); }
        rings.push(row); uvs.push(uv);
      }
      const m = new THREE.Mesh(strip(rings, uvs), mats[b.dir]); m.receiveShadow = true; g.add(m);
    }
  }

  // ---------------- wrecking balls ----------------
  for (const w of track.wreckers) {
    const f = frameAt(track, w.s), top = w.L + w.r + surfH(f, 0), W = f.hw + LIP_W * 0.7;
    const rig = local(track, w.s, 0, 0), steel = std(0xffb300, { metalness: 0.4, roughness: 0.4 });
    for (const x of [-W, W]) for (const z of [-0.9, 0.9]) {
      const leg = mesh(new THREE.CylinderGeometry(0.11, 0.14, top + 0.6, 8), steel, x, top / 2, z * 0.5); leg.rotation.x = -z * 0.16; rig.add(leg);
    }
    rig.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, W * 2 + 0.6, 10).rotateZ(Math.PI / 2), steel, 0, top, 0));
    const arm = new THREE.Group(); arm.position.y = top;
    arm.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, w.L, 8), std(0x2b2e38, { metalness: 0.9 }), 0, -w.L / 2, 0));
    arm.add(mesh(new THREE.SphereGeometry(w.r, 28, 20), std(0x2b2e38, { metalness: 0.85, roughness: 0.3 }), 0, -w.L, 0));
    arm.add(mesh(new THREE.TorusGeometry(w.r * 1.01, 0.06, 8, 32).rotateX(Math.PI / 2), glow(0xff3d3d, 0.7), 0, -w.L, 0));
    rig.add(arm); g.add(shadow(rig));
    out.wreckers.push({ def: w, arm });
  }

  // ---------------- DJ turntable ----------------
  for (const d of track.decks) {
    const base = local(track, d.sc, 0, 0.03);
    const plat = mesh(new THREE.CylinderGeometry(d.R + 0.18, d.R + 0.18, 0.1, 56), std(0xc9ced8, { metalness: 0.85, roughness: 0.25 }), 0, 0.02, 0); base.add(plat);
    const face = new THREE.MeshStandardMaterial({ map: vinylTex(), roughness: 0.28, metalness: 0.1 });
    const rec = new THREE.Group(); rec.add(mesh(new THREE.CylinderGeometry(d.R, d.R, 0.09, 56), [std(0x0b0b10), face, face], 0, 0.1, 0)); base.add(rec);
    const W = frameAt(track, d.sc).hw + 0.9;
    // tone arm
    const arm = new THREE.Group(); arm.add(mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.7, 18), std(0x33363f, { metalness: 0.6 }), 0, 0.3, 0));
    const rod = mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 8).rotateX(Math.PI / 2), std(0xe8ecf4, { metalness: 0.9, roughness: 0.2 }), 0, 0.75, 2.1); arm.add(rod);
    arm.add(mesh(new THREE.BoxGeometry(0.4, 0.25, 0.7), std(0xff3d7f), 0, 0.68, 4.3)); arm.position.set(W - 0.4, 0.3, -d.R + 0.3); arm.rotation.y = -0.62; base.add(arm);
    // speakers either side
    const cones = [];
    for (const x of [-W - 1.2, W + 1.2]) for (const z of [-2.6, 2.6]) {
      const sp = new THREE.Group(); sp.add(mesh(new THREE.BoxGeometry(1.5, 3, 1.5), std(0x17151f), 0, 1.7, 0));
      for (const [y, r] of [[1.1, 0.55], [2.4, 0.35]]) { const c = mesh(new THREE.CylinderGeometry(r, r * 0.7, 0.18, 22).rotateZ(Math.PI / 2), glow([0xff3d7f, 0x3de1ff][z > 0 ? 1 : 0], 0.6), x > 0 ? -0.78 : 0.78, y, 0); sp.add(c); cones.push(c); }
      sp.position.set(x, 0.6, z); base.add(sp);
    }
    g.add(shadow(base));
    out.decks.push({ def: d, rec, cones });
  }

  // ---------------- geysers ----------------
  const jetGeo = new THREE.CylinderGeometry(0.75, 0.32, 1, 18, 1, true).translate(0, 0.5, 0);
  for (const v of track.geysers) {
    const b = local(track, v.s, v.u, surfH(frameAt(track, v.s), v.u));
    b.add(mesh(new THREE.TorusGeometry(0.62, 0.17, 8, 22).rotateX(Math.PI / 2), std(T.rockColor, { roughness: 1 }), 0, 0.12, 0));
    b.add(mesh(new THREE.CircleGeometry(0.55, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0a0d14 }), 0, 0.14, 0));
    const hot = track.theme === 'lava';
    const jet = new THREE.Mesh(jetGeo, new THREE.MeshStandardMaterial({ color: hot ? 0xff7a1a : 0xdff4ff, emissive: hot ? 0xff4a00 : 0x9fdcff, emissiveIntensity: hot ? 1.4 : 0.5, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    const core = new THREE.Mesh(jetGeo, jet.material); core.scale.set(0.5, 1, 0.5);
    const j = new THREE.Group(); j.add(jet, core); b.add(j);
    g.add(b); out.geysers.push({ def: v, jet: j });
  }

  // ---------------- fans ----------------
  const blade = new THREE.BoxGeometry(0.5, 1.5, 0.06).translate(0, 0.85, 0);
  for (const fn of track.fans) {
    const f = frameAt(track, fn.s), u = fn.side * (f.hw + LIP_W * 0.75);
    const b = local(track, fn.s, u, renderH(f, u) + 1.55);
    b.rotateY((-fn.side * Math.PI) / 2); // face across the channel
    const cage = std(0xd9dde6, { metalness: 0.8, roughness: 0.3 });
    b.add(new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.13, 10, 36), cage), mesh(new THREE.TorusGeometry(1.0, 0.04, 6, 30), cage, 0, 0, 0.22), mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.6, 10), cage, 0, -2.3, 0));
    const rotor = new THREE.Group();
    for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(blade, std([0xff3d7f, 0x3de1ff][k % 2], { roughness: 0.35 })); bl.rotation.set(0, 0.5, 0); const h = new THREE.Group(); h.add(bl); h.rotation.z = (k * Math.PI) / 2; rotor.add(h); }
    rotor.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), std(0xffd23f))); b.add(rotor);
    g.add(shadow(b));
    // streaks of wind
    const wind = []; const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
    for (let k = 0; k < 9; k++) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.035, 0.035), wm); const holder = local(track, fn.s - 2.6 + k * 0.65, 0, 0.9 + (k % 3) * 0.35); holder.add(w); g.add(holder); wind.push({ w, off: (k * 0.37) % 1 }); }
    out.fans.push({ def: fn, rotor, wind, mat: wm, hw: f.hw + 1 });
  }
  return out;
}

export function animateParts(p, t) {
  if (!p) return;
  for (const s of p.stompers) s.head.position.y = s.floor + 3.3 * stomperLift(s.def, t);
  for (const d of p.drawbridges) {
    const lift = drawbridgeLift(d.def, t), a = lift * 1.25;
    d.deck.rotation.x = -a;
    for (const l of d.lights) { const c = lift > 0.04 ? 0xff2b2b : 0x2bff6a; l.material.color.setHex(c); l.material.emissive.setHex(c); }
    d.chains.forEach((c, i) => { // from the towers to the end of the deck
      const y1 = 4.8, z1 = -0.2, y2 = Math.sin(a) * d.len, z2 = Math.cos(a) * d.len, L = Math.hypot(y2 - y1, z2 - z1);
      c.position.set(i ? d.W : -d.W, (y1 + y2) / 2, (z1 + z2) / 2); c.scale.y = L; c.rotation.x = Math.atan2(z2 - z1, y2 - y1);
    });
  }
  for (const w of p.wreckers) w.arm.rotation.z = wreckerAngle(w.def, t);
  for (const d of p.decks) { d.rec.rotation.y = -t * d.def.omega; const k = 1 + 0.12 * Math.max(0, Math.sin(t * 13)); d.cones.forEach((c) => c.scale.set(1, k, k)); }
  for (const s of p.spin) { s.tex.offset.x = t * 0.55 * s.dir; s.tex.offset.y = t * 0.25; }
  for (const b of p.belts) { b.F.offset.y = -t * 1.6; b.B.offset.y = t * 1.6; }
  for (const v of p.geysers) { const k = geyserJet(v.def, t); v.jet.visible = k > 0.02; v.jet.scale.set(0.7 + 0.5 * k, 0.05 + 4.2 * k, 0.7 + 0.5 * k); }
  for (const f of p.fans) {
    const k = fanGust(f.def, t); f.rotor.rotation.z = t * 16; f.mat.opacity = 0.1 + 0.4 * k;
    for (const { w, off } of f.wind) { const q = (t * 1.1 + off) % 1; w.position.x = f.def.side * (f.hw - q * 2 * f.hw); }
  }
}
