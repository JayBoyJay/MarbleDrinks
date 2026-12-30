// 3D for the party track parts: mystery pipes, cannon, stompers, cup pong,
// whirlpool, drawbridge, conveyor belts, wrecking balls, DJ turntable, geysers
// and fans. The timing of anything that moves comes from track.js, so what you
// see always matches the physics.
import * as THREE from 'three';
import { DS, worldPos, frameAt, surfH, renderH, LIP_W, stomperLift, drawbridgeLift, wreckerAngle, geyserJet, fanGust, slingPull, doorOpen, doorWarn, stormBolts, discoTile, magnetPull, swayRoll, logSpin } from './track.js';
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
  const out = { stompers: [], drawbridges: [], wreckers: [], decks: [], geysers: [], fans: [], spin: [], belts: [], cannons: [], cups: [], tunnels: [], slings: [], doors: [], seesaws: [], dominoes: [], coins: [], storms: [], discos: [], magnets: [], flumes: [], sways: [], logs: [], crystals: [] };

  // ---------------- mystery pipes: clear tubes so you can watch who got which ----------------
  for (const d of track.pipes) {
    const cols = [0xff3d7f, 0x3de1ff, 0xffd23f];
    const f = frameAt(track, d.sIn), a = -0.5 * d.side, z = (f.hw + 0.7) * d.side, x0 = Math.min(a, z), x1 = Math.max(a, z); // the wall only covers the pipes' side
    const shape = new THREE.Shape();
    shape.moveTo(x0, -0.4); shape.lineTo(x1, -0.4); shape.lineTo(x1, 2.6); shape.lineTo(x0, 2.6); shape.lineTo(x0, -0.4);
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

  // ---------------- rails and planks: the open lane beside a part ----------------
  for (const w of track.rails) {
    const pts = [], posts = [], u = w.u * w.side; for (let s = w.s0; s <= w.s1 + 1e-6; s += 1) { pts.push(at(track, s, u, surfH(frameAt(track, s), u) + 0.62)); if (Math.round(s - w.s0) % 2 === 0) posts.push(s); }
    const bar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.085, 8), std(T.accent, { roughness: 0.35, metalness: 0.2 })); bar.castShadow = true; g.add(bar);
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 1, 8), std(0xf2ede2), posts.length); posts.forEach((s, i) => im.setMatrixAt(i, frameMatrix(track, s, u, surfH(frameAt(track, s), u) + 0.2))); im.castShadow = true; g.add(im);
    const knob = mesh(new THREE.SphereGeometry(0.24, 16, 12), glow(0xffd23f, 0.5)); knob.position.copy(pts[0]); g.add(knob);
  }
  for (const w of track.planks) {
    const n = Math.round((w.s1 - w.s0) / 0.5), hwAt = (s) => Math.min(w.b, frameAt(track, s).hw), shades = [new THREE.Color(0x9b6b3f), new THREE.Color(0x7c5230), new THREE.Color(0x8a5f38)];
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.16, 0.45), std(0xffffff, { roughness: 0.85 }), n), S = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const s = w.s0 + (i + 0.5) * 0.5, b = hwAt(s) + 0.2; im.setMatrixAt(i, frameMatrix(track, s, w.side * (w.a + b) / 2, -0.08).multiply(S.makeScale(b - w.a, 1, 1))); im.setColorAt(i, shades[i % 3]); }
    im.castShadow = im.receiveShadow = true; g.add(im);
    const wood = std(0x5e3f22), edge = []; for (let s = w.s0; s <= w.s1 + 1e-6; s += 1) edge.push(at(track, s, w.side * (hwAt(s) + 0.15), 0.6));
    const rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), edge.length * 2, 0.07, 7), std(0xcaa36a)); rope.castShadow = true; g.add(rope);
    for (let s = w.s0 + 0.2; s <= w.s1; s += (w.s1 - w.s0 - 0.4) / Math.max(1, Math.round((w.s1 - w.s0) / 4))) for (const u of [w.a + 0.25, hwAt(s) + 0.1]) { const p = local(track, s, w.side * u, 0); p.add(mesh(new THREE.BoxGeometry(0.24, 7.2, 0.24), wood, 0, -3.1 + (u > w.a + 1 ? 0.2 : -0.6), 0)); g.add(shadow(p)); }
  }

  // ---------------- cannon ----------------
  for (const d of track.cannons) {
    const c = local(track, d.sIn + 1.4, d.u, 0.9);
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
    const tg = local(track, d.sOut + 2, d.u * 0.6, 0.05);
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
      for (let q = 0; q <= 10; q++) { const x = d.side > 0 ? f.hw * 0.93 * (1 - q / 10) : -f.hw * 0.93 * (q / 10), u = x; row.push(on(track, s, u, 0.03 + 0.6 * (k / 6) ** 2)); uv.push([q / 3, k / 6]); }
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
      for (let k = 0; k <= AN; k++) { const a = (k / AN) * Math.PI * 2; row.push(on(track, d.sc + r * Math.cos(a), d.u + r * Math.sin(a), 0.07)); uv.push([(k / AN) * 3, (i / RN) * 1.4]); }
      rings.push(row); uvs.push(uv);
    }
    const tex = waterTex(T.water && track.theme !== 'lava' ? T.water : track.theme === 'lava' ? 0xff5a00 : 0x1f8fe0);
    const water = new THREE.Mesh(strip(rings, uvs), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    water.receiveShadow = true; g.add(water);
    const hole = local(track, d.sc, d.u, surfH(frameAt(track, d.sc), d.u) + 0.1);
    hole.add(new THREE.Mesh(new THREE.CircleGeometry(0.75, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05060d })));
    hole.add(mesh(new THREE.TorusGeometry(0.78, 0.1, 8, 28).rotateX(Math.PI / 2), std(0xe9f6ff, { roughness: 0.2 })));
    g.add(hole);
    // where it spits them back out
    const ex = local(track, d.sOut - 0.4, d.u * 0.4, 0.7);
    ex.add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 24, 1, true).rotateX(Math.PI / 2), std(0x3b8f5a, { side: THREE.DoubleSide, metalness: 0.2 })));
    ex.add(mesh(new THREE.TorusGeometry(0.9, 0.14, 10, 28), std(0x52c07a), 0, 0, 0.8), mesh(new THREE.CircleGeometry(0.84, 24), new THREE.MeshBasicMaterial({ color: 0x05060d, side: THREE.DoubleSide }), 0, 0, -0.5));
    g.add(shadow(ex));
    out.spin.push({ tex, dir: d.dir });
  }

  // ---------------- drawbridge ----------------
  for (const d of track.drawbridges) {
    const f = frameAt(track, d.gap0), len = d.gap1 - d.gap0, W = f.hw / 2, inner = -d.side; // W: half the drawbridge's own width
    const hinge = local(track, d.gap0 - 0.1, d.side * (W + 0.05), 0);
    const deck = new THREE.Group();
    const wood = [std(0x9b6b3f), std(0x7c5230)];
    for (let k = 0; k < 10; k++) deck.add(mesh(new THREE.BoxGeometry(W * 2, 0.2, len / 10 - 0.05), wood[k % 2], 0, -0.1, (k + 0.5) * (len / 10) + 0.1));
    for (const x of [-W + 0.1, W - 0.1]) deck.add(mesh(new THREE.BoxGeometry(0.22, 0.4, len), std(0x4a3222), x, 0.1, len / 2 + 0.1));
    hinge.add(deck);
    const stone = std(0x8b8f99, { roughness: 0.9 });
    // a full tower on the bank, a slim one between the lanes
    const towers = [[-inner * (W + 0.95), 1.2], [inner * (W + 0.12), 0.42]].sort((a, b) => a[0] - b[0]);
    for (const [x, w] of towers) {
      hinge.add(mesh(new THREE.BoxGeometry(w, 6.4, w), stone, x, 2.4, -0.4));
      hinge.add(mesh(new THREE.ConeGeometry(w * 0.88, w * 1.25, 4).rotateY(Math.PI / 4), std(T.accent), x, 5.6 + w * 0.6, -0.4));
    }
    const lights = towers.map(([x]) => x).map((x) => { const l = mesh(new THREE.SphereGeometry(0.26, 14, 10), glow(0xff2b2b, 1.6), x, 4.3, Math.abs(x) > W + 0.5 ? -1.05 : -0.75); hinge.add(l); return l; });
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
    const base = local(track, d.sc, d.u, 0.03);
    const plat = mesh(new THREE.CylinderGeometry(d.R + 0.18, d.R + 0.18, 0.1, 56), std(0xc9ced8, { metalness: 0.85, roughness: 0.25 }), 0, 0.02, 0); base.add(plat);
    const face = new THREE.MeshStandardMaterial({ map: vinylTex(), roughness: 0.28, metalness: 0.1 });
    const rec = new THREE.Group(); rec.add(mesh(new THREE.CylinderGeometry(d.R, d.R, 0.09, 56), [std(0x0b0b10), face, face], 0, 0.1, 0)); base.add(rec);
    const W = frameAt(track, d.sc).hw + 0.9;
    // tone arm
    const arm = new THREE.Group(); arm.add(mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.7, 18), std(0x33363f, { metalness: 0.6 }), 0, 0.3, 0));
    const rod = mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.4, 8).rotateX(Math.PI / 2), std(0xe8ecf4, { metalness: 0.9, roughness: 0.2 }), 0, 0.75, 2.1); arm.add(rod);
    arm.add(mesh(new THREE.BoxGeometry(0.4, 0.25, 0.7), std(0xff3d7f), 0, 0.68, 4.3)); arm.position.set(d.side * (d.R + 1.05), 0.3, -d.R + 0.3); arm.rotation.y = -0.62 * d.side; base.add(arm);
    // speakers either side
    const cones = [];
    for (const x of [-W - 1.2, W + 1.2]) for (const z of [-2.6, 2.6]) {
      const sp = new THREE.Group(); sp.add(mesh(new THREE.BoxGeometry(1.5, 3, 1.5), std(0x17151f), 0, 1.7, 0));
      for (const [y, r] of [[1.1, 0.55], [2.4, 0.35]]) { const c = mesh(new THREE.CylinderGeometry(r, r * 0.7, 0.18, 22).rotateZ(Math.PI / 2), glow([0xff3d7f, 0x3de1ff][z > 0 ? 1 : 0], 0.6), x > 0 ? -0.78 : 0.78, y, 0); sp.add(c); cones.push(c); }
      sp.position.set(x - d.u, 0.6, z); base.add(sp);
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
  buildMore(track, g, out);
  return out;
}

// stretch a unit cylinder between two local points
function span(m, ax, ay, az, bx, by, bz) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz), d = b.clone().sub(a), L = d.length() || 1e-3;
  m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L));
}

function buildMore(track, g, out) {
  const T = track.themeData, hot = track.theme === 'lava';

  // ---------------- fun house tunnel: a see-through spinning barrel ----------------
  for (const d of track.tunnels) {
    const mid = (d.s0 + d.s1) / 2, L = d.s1 - d.s0, RT = 3.35;
    const barrel = local(track, mid, 0, 2.55), spin = new THREE.Group(); barrel.add(spin);
    const cols = [0xff3d7f, 0xffd23f, 0x3de1ff, 0xffffff, 0x5cff9d, 0xff7a1a];
    cols.forEach((c, k) => {
      const pts = Array.from({ length: 26 }, (_, i) => { const z = -L / 2 + (L * i) / 25, a = (k / 6) * Math.PI * 2 + z * 0.2; return new THREE.Vector3(Math.cos(a) * RT, Math.sin(a) * RT, z); });
      spin.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 50, 0.17, 7), glow(c, 0.45)));
    });
    for (let k = 0; k <= 8; k++) spin.add(mesh(new THREE.TorusGeometry(RT, k % 8 ? 0.07 : 0.24, 8, 48), k % 8 ? std(0xf4f0ff) : glow(0xff3d7f, 0.6), 0, 0, -L / 2 + (L * k) / 8));
    g.add(shadow(barrel)); out.tunnels.push({ def: d, spin });
  }

  // ---------------- slingshot ----------------
  for (const d of track.slings) {
    const W = d.W, rig = local(track, d.sIn, d.u, 0), wood = std(0x8a5a2e), rubber = std(0xe0263c, { roughness: 0.35 });
    for (const x of [-W, W]) { rig.add(mesh(new THREE.CylinderGeometry(0.24, 0.32, 3, 12), wood, x, 1.7, 0.3), mesh(new THREE.TorusGeometry(0.3, 0.11, 8, 18).rotateY(Math.PI / 2), rubber, x, 2.3, 0.3)); }
    const cyl = new THREE.CylinderGeometry(0.1, 0.1, 1, 8), bands = [-1, 1].map(() => { const b = new THREE.Mesh(cyl, rubber); rig.add(b); return b; });
    const pouch = mesh(new THREE.BoxGeometry(2.9, 1, 0.18), std(0x5a3a22), 0, 0.75, 0); rig.add(pouch);
    g.add(shadow(rig)); out.slings.push({ def: d, bands, pouch, W });
  }

  // ---------------- trapdoors ----------------
  for (const d of track.doors) {
    const b = local(track, d.s, d.u, surfH(frameAt(track, d.s), d.u) + 0.07);
    const hole = mesh(new THREE.PlaneGeometry(d.w, d.d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05060d }), 0, 0.01, 0); b.add(hole);
    const mat = new THREE.MeshStandardMaterial({ map: hazard(), roughness: 0.6, emissive: 0xff2b2b, emissiveIntensity: 0 });
    const leaves = [-1, 1].map((sd) => { const h = new THREE.Group(); h.position.x = (sd * d.w) / 2; h.add(mesh(new THREE.BoxGeometry(d.w / 2 - 0.02, 0.09, d.d), mat, (-sd * d.w) / 4, 0.05, 0)); b.add(h); return h; });
    b.add(mesh(new THREE.BoxGeometry(d.w + 0.2, 0.06, d.d + 0.2), std(0x2b2e38), 0, -0.05, 0));
    g.add(shadow(b)); out.doors.push({ def: d, hole, leaves, mat });
  }

  // ---------------- seesaw bridge ----------------
  for (const d of track.seesaws) {
    const f = frameAt(track, d.s), W = f.hw + 0.3, L = d.gap1 - d.gap0, base = local(track, d.s, 0, 0), deck = new THREE.Group();
    const wood = [std(0xb07a45), std(0x8f5f34)];
    for (let k = 0; k < 20; k++) deck.add(mesh(new THREE.BoxGeometry(W * 2, 0.18, L / 20 - 0.04), wood[k % 2], 0, -0.09, -L / 2 + ((k + 0.5) * L) / 20));
    for (const x of [-W, W]) deck.add(mesh(new THREE.BoxGeometry(0.2, 0.5, L), std(T.accent), x, 0.12, 0));
    base.add(deck);
    base.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, W * 2 + 0.8, 14).rotateZ(Math.PI / 2), std(0x33363f, { metalness: 0.7 }), 0, -0.45, 0));
    for (const x of [-W * 0.8, W * 0.8]) for (const z of [-1.4, 1.4]) { const leg = mesh(new THREE.BoxGeometry(0.4, 7, 0.4), std(0x6b4423), x, -3.8, z * 0.9); leg.rotation.x = -z * 0.18; base.add(leg); }
    g.add(shadow(base)); out.seesaws.push({ def: d, deck });
  }

  // ---------------- domino run ----------------
  if (track.dominoes.length) {
    const face = (n) => canvasTex(128, 256, (c, w, h) => {
      c.fillStyle = '#fbf7ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#15151c'; c.fillRect(12, h / 2 - 3, w - 24, 6);
      const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };
      [[n, h * 0.25], [7 - n, h * 0.75]].forEach(([v, cy]) => (P[v] || []).forEach(([x, y]) => { c.beginPath(); c.arc(w / 2 + x * 30, cy + y * 32, 11, 0, 7); c.fill(); }));
    }, false);
    const side = std(0xfbf7ec, { roughness: 0.35 });
    for (const d of track.dominoes) d.list.forEach((x, i) => {
      const s = d.s + x.ds, u = x.side * (frameAt(track, s).hw + 0.75), b = local(track, s, u, 0.95), slab = new THREE.Group(), m = std(0xffffff, { map: face((i % 6) + 1), roughness: 0.35 });
      slab.add(mesh(new THREE.BoxGeometry(0.42, 3.3, 1.5), [m, m, side, side, side, side], 0, 1.65, 0)); b.add(slab);
      g.add(shadow(b)); out.dominoes.push({ x, slab });
    });
  }

  // ---------------- coin rush ----------------
  for (const d of track.coins) {
    const face = canvasTex(64, 64, (c, w) => { c.fillStyle = '#ffc928'; c.fillRect(0, 0, w, w); c.strokeStyle = '#a86f00'; c.lineWidth = 5; c.beginPath(); c.arc(w / 2, w / 2, 25, 0, 7); c.stroke(); c.fillStyle = '#a86f00'; c.font = '900 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', w / 2, w / 2 + 2); }, false);
    const m = std(0xffc928, { metalness: 0.75, roughness: 0.25, emissive: 0x8a5a00, emissiveIntensity: 0.5 }), fm = std(0xffffff, { map: face, metalness: 0.5, roughness: 0.3, emissive: 0x8a5a00, emissiveIntensity: 0.4 });
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 20).rotateX(Math.PI / 2), [m, fm, fm], d.list.length);
    im.castShadow = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; g.add(im);
    out.coins.push({ d, im, at: d.list.map((c) => on(track, d.s + c.ds, c.u, 0.6)) });
  }

  // ---------------- lucky gates ----------------
  for (const d of track.luckies) {
    const f = frameAt(track, d.s), W = f.hw + 0.4, b = local(track, d.s, 0, 0), purple = std(0x6a2fd0, { roughness: 0.4 }), gold = std(0xffc928, { metalness: 0.7, roughness: 0.25 }), q = new THREE.MeshBasicMaterial({ map: questionTex() });
    for (const x of [-W, 0, W]) b.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 4, 14), purple, x, 2, 0), mesh(new THREE.SphereGeometry(0.34, 16, 12), gold, x, 4.1, 0));
    for (const x of [-W / 2, W / 2]) {
      b.add(mesh(new THREE.TorusGeometry(W / 2, 0.16, 8, 30, Math.PI), glow(0xffd23f, 0.5), x, 2.9, 0));
      b.add(mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateY(Math.PI), q, x, 3.3, -0.12));
      b.add(mesh(new THREE.PlaneGeometry(W * 0.92, 2.7), new THREE.MeshBasicMaterial({ color: 0xb06bff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }), x, 1.55, 0));
    }
    g.add(shadow(b));
  }

  // ---------------- lightning storm ----------------
  for (const d of track.storms) {
    const cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std(0x3a4052, { roughness: 1, flatShading: true }), 46), M = new THREE.Matrix4();
    for (let k = 0; k < 46; k++) { const p = at(track, d.s0 + ((d.s1 - d.s0) * ((k * 0.618) % 1)), ((k * 0.377) % 1 - 0.5) * 9, 11 + ((k * 0.73) % 1) * 1.6), r = 1.3 + ((k * 0.29) % 1) * 1.5; cloud.setMatrixAt(k, M.compose(p, new THREE.Quaternion(), new THREE.Vector3(r * 1.3, r * 0.7, r))); }
    g.add(cloud);
    const zig = []; for (let k = 0; k <= 7; k++) zig.push(new THREE.Vector3(k && k < 7 ? (k % 2 ? 0.55 : -0.55) : 0, 11 - (k / 7) * 11, k % 3 ? 0.25 : -0.2));
    const bg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zig, false, 'catmullrom', 0.02), 30, 0.13, 6), bm = new THREE.MeshBasicMaterial({ color: 0xfff6b0, fog: false });
    const bolts = [0, 1].map(() => { const h = new THREE.Group(), bolt = new THREE.Mesh(bg, bm), ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false })), burst = new THREE.Mesh(new THREE.CircleGeometry(1.7, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })); ring.position.y = 0.5; burst.position.y = 0.52; h.add(bolt, ring, burst); g.add(h); return { h, bolt, ring, burst }; });
    out.storms.push({ d, bolts, track });
  }

  // ---------------- disco floor ----------------
  for (const d of track.discos) {
    const n = d.rows * d.cols, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.18, 0.08, d.tile - 0.08), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) { const s = d.s0 + (r + 0.5) * d.tile, u = -3.1 + (c + 0.5) * 1.24; im.setMatrixAt(r * d.cols + c, frameMatrix(track, s, u, surfH(frameAt(track, s), u) + 0.02)); im.setColorAt(r * d.cols + c, new THREE.Color(0xffffff)); }
    im.receiveShadow = true; g.add(im);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1, flatShading: true, emissive: 0x8a5cff, emissiveIntensity: 0.3 })), mid = local(track, d.s0 + (d.rows * d.tile) / 2, 0, 0);
    const W = frameAt(track, d.s0 + 12).hw + 0.7, pole = std(0x33363f, { metalness: 0.8 });
    for (const x of [-W, W]) mid.add(mesh(new THREE.CylinderGeometry(0.12, 0.14, 6.6, 10), pole, x, 3.2, 0)); mid.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, W * 2, 8).rotateZ(Math.PI / 2), pole, 0, 6.5, 0)); ball.position.y = 5.2; mid.add(ball); g.add(shadow(mid));
    out.discos.push({ d, im, ball, beat: null });
  }

  // ---------------- giant magnet ----------------
  for (const d of track.magnets) {
    const list = [];
    for (const s of [d.s0 + 5, d.s1 - 5]) for (const side of [-1, 1]) {
      const f = frameAt(track, s), u = side * (f.hw + LIP_W * 0.95), b = local(track, s, u, renderH(f, u) + 1.5); b.rotateY((-side * Math.PI) / 2);
      const red = glow(0xe8152f, 0.1), arc = mesh(new THREE.TorusGeometry(1.35, 0.42, 12, 26, Math.PI).rotateX(-Math.PI / 2), red, 0, 0, -0.5), h = new THREE.Group(); h.add(arc);
      for (const x of [-1.35, 1.35]) h.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 14).rotateX(Math.PI / 2), std(0xe9edf5, { metalness: 0.8, roughness: 0.25 }), x, 0, -0.05));
      b.add(h, mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.9, 10), std(0x33363f), 0, -1.2, -1.2));
      const waves = [0, 1, 2].map(() => { const w = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 26), new THREE.MeshBasicMaterial({ color: 0xff8aa0, transparent: true, depthWrite: false })); b.add(w); return w; });
      g.add(shadow(b)); list.push({ side, red, waves });
    }
    out.magnets.push({ d, list });
  }

  // ---------------- glow cave: dark see-through roof, stone arches, crystals ----------------
  for (const d of track.caves) {
    const rnd = (k) => { const x = Math.sin(k * 127.1 + track.seed * 0.01) * 43758.5; return x - Math.floor(x); }, rings = [], uvs = [], rock = std(0x23243a, { roughness: 1, flatShading: true });
    const arc = (s, a, extra = 0) => { const f = frameAt(track, s), W = f.hw + 1.7 + extra; return at(track, s, Math.cos(a) * W, 0.7 + Math.sin(a) * (4.9 + extra)); };
    for (let s = d.s0; s <= d.s1; s += 1) { const row = [], uv = []; for (let k = 0; k <= 14; k++) { row.push(arc(s, (k / 14) * Math.PI, rnd(s * 15 + k) * 0.8)); uv.push([k / 14, s / 6]); } rings.push(row); uvs.push(uv); }
    const roof = new THREE.Mesh(strip(rings, uvs), new THREE.MeshStandardMaterial({ color: 0x0c0e20, roughness: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, flatShading: true })); roof.renderOrder = 2; roof.castShadow = true; g.add(roof); // it lets you see in, but keeps the sun out
    for (let s = d.s0; s <= d.s1 + 0.1; s += (d.s1 - d.s0) / 5) { const pts = Array.from({ length: 13 }, (_, k) => arc(s + (rnd(k + s) - 0.5) * 0.7, (k / 12) * Math.PI, 0.3 + rnd(k * 3 + s) * 0.5)); g.add(shadow(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.62, 6), rock))); }
    // crystals sprouting from the banks, four colours that breathe
    [0x3de1ff, 0xb06bff, 0x5cff9d, 0xff5fd2].forEach((col, ci) => {
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(0.45), emissive: col, emissiveIntensity: 0.8, roughness: 0.3 }), list = []; for (let k = 0; k < 26; k++) { const s = d.s0 + 1 + rnd(k * 7 + ci * 31) * (d.s1 - d.s0 - 2), side = rnd(k + ci * 9) < 0.5 ? -1 : 1, f = frameAt(track, s), u = side * (f.hw + 0.5 + rnd(k * 3 + ci) * 1.1), M = frameMatrix(track, s, u, renderH(f, u) + 0.35), z = 0.5 + rnd(k * 11 + ci) * 1.2; M.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rnd(k * 5) - 0.5) * 0.9, 0, -side * (0.2 + rnd(k * 2) * 0.6)))); M.scale(new THREE.Vector3(z, z, z)); list.push(M); }
      const im = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.36, 0).scale(0.75, 2.3, 0.75), m, list.length); list.forEach((M, i) => im.setMatrixAt(i, M)); g.add(im); out.crystals.push({ m, ci });
    });
  }
  if (track.rocks.length) {
    const stone = std(0x4a4c66, { roughness: 1, flatShading: true }), tip = glow(0x3de1ff, 0.9);
    for (const r of track.rocks) { const b = local(track, r.s, r.u, surfH(frameAt(track, r.s), r.u) - 0.05); b.add(mesh(new THREE.ConeGeometry(0.52, 1.9, 7), stone, 0, 0.9, 0), mesh(new THREE.ConeGeometry(0.34, 1, 6), stone, 0.34, 0.45, 0.18), mesh(new THREE.OctahedronGeometry(0.17, 0).scale(0.8, 1.6, 0.8), tip, 0, 1.95, 0)); g.add(shadow(b)); }
  }

  // ---------------- ice rink ----------------
  for (const d of track.rinks) {
    const L = d.s1 - d.s0, tex = canvasTex(512, 1024, (c, w, h) => {
      const g2 = c.createLinearGradient(0, 0, w, h); g2.addColorStop(0, '#e9f8ff'); g2.addColorStop(0.5, '#c8e9fb'); g2.addColorStop(1, '#f2fbff'); c.fillStyle = g2; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; for (let k = 0; k < 60; k++) { const x = (k * 97) % w, y = (k * 211) % h; c.beginPath(); c.arc(x, y, 40 + (k * 13) % 90, k, k + 0.9); c.stroke(); }
      c.fillStyle = '#d61d3e'; c.fillRect(0, h / 2 - 7, w, 14); c.fillStyle = '#1f6fe0'; c.fillRect(0, h * 0.3, w, 12); c.fillRect(0, h * 0.7, w, 12);
      c.strokeStyle = '#d61d3e'; c.lineWidth = 7; for (const [x, y] of [[0.5, 0.5], [0.26, 0.15], [0.74, 0.15], [0.26, 0.85], [0.74, 0.85]]) { c.beginPath(); c.ellipse(x * w, y * h, 62, 47, 0, 0, 7); c.stroke(); c.fillStyle = '#d61d3e'; c.beginPath(); c.arc(x * w, y * h, 8, 0, 7); c.fill(); }
    }, false), rings = [], uvs = [];
    for (let s = d.s0; s <= d.s1 + 1e-6; s += DS) { const f = frameAt(track, s), row = [], uv = []; for (let k = 0; k <= 12; k++) { const u = f.hw * 0.985 * (1 - k / 6); row.push(on(track, s, u, 0.05)); uv.push([k / 12, (s - d.s0) / L]); } rings.push(row); uvs.push(uv); }
    const ice = new THREE.Mesh(strip(rings, uvs), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide })); ice.receiveShadow = true; g.add(ice);
    for (const side of [-1, 1]) for (const [h0, h1, col] of [[0, 0.24, 0xffd23f], [0.24, 1.05, 0xffffff], [1.05, 1.17, 0x1f6fe0]]) {
      const rr = [], uu = []; for (let s = d.s0; s <= d.s1 + 1e-6; s += 1) { const f = frameAt(track, s), u = side * (f.hw + 0.05), b = surfH(f, f.hw); rr.push([at(track, s, u, b + h0), at(track, s, u, b + h1)]); uu.push([[0, s], [1, s]]); }
      g.add(new THREE.Mesh(strip(rr, uu), std(col, { side: THREE.DoubleSide, roughness: 0.35 })));
    }
  }

  // ---------------- swinging bridge ----------------
  for (const d of track.sways) {
    const f = frameAt(track, d.s), W = f.hw + 0.15, L = d.gap1 - d.gap0, b = local(track, (d.gap0 + d.gap1) / 2, 0, 0), deck = new THREE.Group(), wood = [std(0xa8733f), std(0x865a30)], rope = std(0xead9a8, { roughness: 0.95 });
    const planks = [0, 1].map((q) => { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(W * 2, 0.14, 0.62), wood[q], 15); for (let k = 0; k < 15; k++) im.setMatrixAt(k, new THREE.Matrix4().makeTranslation(0, -0.08, -L / 2 + ((k * 2 + q + 0.5) * L) / 30)); return im; }); deck.add(...planks);
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1.15, 6), wood[1], 24); for (let k = 0; k < 24; k++) posts.setMatrixAt(k, new THREE.Matrix4().makeTranslation(k % 2 ? W : -W, 0.5, -L / 2 + (Math.floor(k / 2) * L) / 11)); deck.add(posts);
    for (const x of [-W, W]) for (const h of [0.55, 1.02]) { const pts = Array.from({ length: 45 }, (_, k) => new THREE.Vector3(x, h - 0.1 * Math.abs(Math.sin((k / 4) * Math.PI)), -L / 2 + (k * L) / 44)); deck.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.045, 5), rope)); }
    b.add(deck);
    for (const z of [-L / 2 - 0.4, L / 2 + 0.4]) { for (const x of [-W - 0.8, W + 0.8]) b.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 9, 10), wood[1], x, 0.4, z)); b.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, W * 2 + 2.2, 8).rotateZ(Math.PI / 2), wood[1], 0, 4.3, z)); }
    g.add(shadow(b)); out.sways.push({ def: d, deck });
  }

  // ---------------- rolling logs over a river ----------------
  for (const d of track.logs) {
    const bark = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#7a4b28'; c.fillRect(0, 0, w, h); for (let k = 0; k < 90; k++) { c.fillStyle = k % 2 ? 'rgba(40,20,8,0.35)' : 'rgba(190,130,80,0.3)'; c.fillRect((k * 53) % w, (k * 31) % h, 26 + (k % 5) * 16, 3); } c.fillStyle = '#ffd23f'; c.fillRect(0, 10, w, 12); c.fillStyle = '#ff3d7f'; c.fillRect(0, 74, w, 12); });
    const side = std(0xffffff, { map: bark, roughness: 0.9 }), cap = std(0xe0b880), tex = waterTex(hot ? 0xff5a00 : T.water || 0x2a93d6), rings = [], uvs = [];
    for (let s = d.gap0 - 0.4; s <= d.gap1 + 0.9; s += 1) { const f = frameAt(track, s), row = [], uv = []; for (let k = 0; k <= 4; k++) { const u = (f.hw + 3) * (1 - k / 2); row.push(at(track, s, u, -0.95)); uv.push([k / 3, s / 5]); } rings.push(row); uvs.push(uv); }
    g.add(new THREE.Mesh(strip(rings, uvs), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.15, transparent: true, opacity: 0.9, side: THREE.DoubleSide })));
    const step = d.gapLen / d.n; for (let k = 0; k < d.n; k++) { const s = d.gap0 + (k + 0.5) * step, f = frameAt(track, s), b = local(track, s, 0, -0.62), log = new THREE.Mesh(new THREE.CylinderGeometry(step * 0.46, step * 0.46, f.hw * 2 + 0.9, 16).rotateZ(Math.PI / 2), [side, cap, cap]); b.add(log); g.add(shadow(b)); out.logs.push({ d, k, log }); }
    out.flumes.push({ tex });
  }

  // ---------------- staircase: a painted edge on every step ----------------
  for (const st of track.steps) {
    const rings = [], uvs = [];
    for (const ds of [-0.95, -0.5]) { const f = frameAt(track, st.s + ds), row = [], uv = []; for (let k = 0; k <= 12; k++) { const u = f.hw * 0.96 * (1 - k / 6); row.push(on(track, st.s + ds, u, 0.05)); uv.push([k / 2, ds]); } rings.push(row); uvs.push(uv); }
    const e = new THREE.Mesh(strip(rings, uvs), glow(T.accent, 0.35)); e.material.side = THREE.DoubleSide; g.add(e);
  }

  // ---------------- log flume ----------------
  for (const d of track.flumes) {
    const tex = waterTex(hot ? 0xff5a00 : 0x2aa7e8), rings = [], uvs = [];
    for (let s = d.s0; s <= d.s1 + 1e-6; s += DS) { const f = frameAt(track, s), row = [], uv = [], e = 1 - Math.max(0, 1 - Math.min(s - d.s0, d.s1 - s) / 2); for (let k = 0; k <= 8; k++) { const u = f.hw * 0.86 * (1 - k / 4); row.push(on(track, s, u, 0.16 * e - 0.02)); uv.push([k / 8, (s - d.s0) / 5]); } rings.push(row); uvs.push(uv); }
    const w = new THREE.Mesh(strip(rings, uvs), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.12, transparent: true, opacity: 0.82, side: THREE.DoubleSide })); w.receiveShadow = true; g.add(w);
    const logM = std(0x7a4b28, { roughness: 0.95 }), cap = std(0xd9ae74);
    for (let s = d.s0 + 2; s < d.s1; s += 4.2) for (const side of [-1, 1]) { const f = frameAt(track, s), u = side * (f.hw + 0.55), l = local(track, s, u, renderH(f, u) + 0.2); l.add(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 4, 12).rotateX(Math.PI / 2), [logM, cap, cap])); g.add(shadow(l)); }
    out.flumes.push({ tex });
  }
}

// ---------- things power-ups leave lying about ----------
export function placeSlick(track, q) {
  const rings = [], uvs = []; for (let i = 0; i <= 5; i++) { const row = [], uv = []; for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2, r = (i / 5) * q.r * (1 + 0.12 * Math.sin(a * 5 + q.id)); row.push(on(track, q.s + r * Math.cos(a), q.u + r * Math.sin(a), 0.06)); uv.push([k / 24, i / 5]); } rings.push(row); uvs.push(uv); }
  return new THREE.Mesh(strip(rings, uvs), new THREE.MeshPhysicalMaterial({ color: 0x0b0b14, roughness: 0.05, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, metalness: 0.5, side: THREE.DoubleSide }));
}
export function makeMissile() {
  const g = new THREE.Group(), red = glow(0xe8152f, 0.35), w = std(0xf4f4f8, { metalness: 0.4, roughness: 0.3 });
  g.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.5, 16).rotateX(Math.PI / 2), w), mesh(new THREE.ConeGeometry(0.26, 0.6, 16).rotateX(Math.PI / 2), red, 0, 0, 1.05), mesh(new THREE.ConeGeometry(0.2, 0.7, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb02e }), 0, 0, -1.1));
  for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.45), red), h = new THREE.Group(); f.position.set(0, 0.36, -0.55); h.add(f); h.rotation.z = (k * Math.PI) / 2; g.add(h); }
  g.scale.setScalar(1.35); g.traverse((o) => { o.castShadow = true; }); return g;
}
export function makeAnchor() {
  const g = new THREE.Group(), iron = std(0x3c4658, { metalness: 0.85, roughness: 0.35 });
  g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 10), iron, 0, 0.1, 0), mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 18), iron, 0, 0.86, 0), mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8).rotateZ(Math.PI / 2), iron, 0, 0.5, 0), mesh(new THREE.TorusGeometry(0.55, 0.09, 8, 20, Math.PI).rotateZ(Math.PI), iron, 0, 0.05, 0));
  for (const x of [-0.55, 0.55]) g.add(mesh(new THREE.ConeGeometry(0.17, 0.34, 4), iron, x, 0.14, 0));
  g.rotation.x = -1.15; const o = new THREE.Group(); o.add(g); o.traverse((q) => { q.castShadow = true; }); return o;
}

// ---------- banana peels: the ones on the track and the ones players drop ----------
let peelGeo = null;
export function makePeel() {
  if (!peelGeo) {
    const legs = [0, 1, 2, 3].map((k) => { const a = (k / 4) * Math.PI * 2 + 0.4; return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.34], [0.22, 0.3], [0.46, 0.08], [0.66, 0.05]].map(([r, y]) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))), 10, 0.11, 6); });
    peelGeo = legs;
  }
  const g = new THREE.Group(), y = std(0xffdc2e, { roughness: 0.55 });
  for (const l of peelGeo) g.add(new THREE.Mesh(l, y)); g.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.2, 7), std(0x6b4a1a), 0, 0.46, 0));
  g.traverse((o) => { o.castShadow = true; }); return g;
}
export function placePeel(track, p) { const g = makePeel(); g.applyMatrix4(frameMatrix(track, p.s, p.u, surfH(frameAt(track, p.s), p.u) + 0.02)); g.rotateY(p.s * 7); return g; }

const DISCO = [[0x7b4dff, 0xff3dbe, 0x3de1ff, 0xffffff], 0x2bff7a, 0xff2b3d];
function animateMore(p, t) {
  for (const d of p.tunnels) d.spin.rotation.z = d.def.dir * t * 1.7;
  for (const s of p.slings) { const z = -2.6 * slingPull(s.def, t) - 0.3; s.pouch.position.z = z; s.bands.forEach((b, i) => { const x = i ? s.W : -s.W; span(b, x, 2.3, 0.3, i ? 1.4 : -1.4, 0.8, z); }); }
  for (const d of p.doors) { const o = doorOpen(d.def, t); d.hole.visible = o > 0.03; d.leaves[0].rotation.z = -o * 1.75; d.leaves[1].rotation.z = o * 1.75; d.mat.emissiveIntensity = doorWarn(d.def, t) && Math.sin(t * 28) > 0 ? 0.9 : 0; }
  for (const s of p.seesaws) s.deck.rotation.x = s.def.tilt || 0;
  for (const { x, slab } of p.dominoes) { const f = x.at == null ? -1 : t - x.at; const k = f < 0 ? 0 : f < 0.45 ? (f / 0.45) ** 2 : f < 4 ? 1 : f < 4.9 ? 1 - (f - 4) / 0.9 : 0; slab.rotation.z = x.side * k * 1.86; }
  for (const c of p.coins) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(1e-4, 1e-4, 1e-4), v = new THREE.Vector3();
    c.d.list.forEach((x, i) => { q.setFromAxisAngle(up, t * 3 + i * 0.4); v.copy(c.at[i]); v.y += Math.sin(t * 3 + i) * 0.06; c.im.setMatrixAt(i, M.compose(v, q, x.back > t ? none : one)); }); c.im.instanceMatrix.needsUpdate = true;
  }
  for (const s of p.storms) stormBolts(s.d, t).forEach((b, i) => { const o = s.bolts[i], hit = b.k >= 0.6 && b.k < 0.76; o.h.position.copy(on(s.track, b.s, b.u, 0)); o.h.rotation.y = b.b * 2.1; o.bolt.visible = hit; o.burst.visible = hit; o.burst.material.opacity = hit ? 0.9 * (1 - (b.k - 0.6) / 0.16) : 0; o.ring.visible = b.k < 0.6; o.ring.scale.setScalar(1.9 - 0.95 * Math.min(1, b.k / 0.6)); });
  for (const f of p.discos) {
    f.ball.rotation.y = t * 1.2; const beat = Math.floor(t / f.d.beat); if (beat === f.beat) continue; f.beat = beat;
    const c = new THREE.Color(); for (let r = 0; r < f.d.rows; r++) for (let k = 0; k < f.d.cols; k++) { const v = discoTile(f.d, r, k, t); f.im.setColorAt(r * f.d.cols + k, c.setHex(v > 0 ? DISCO[1] : v < 0 ? DISCO[2] : DISCO[0][(r * 3 + k * 5 + beat) % 4])); } f.im.instanceColor.needsUpdate = true;
  }
  for (const m of p.magnets) { const k = magnetPull(m.d, t); for (const x of m.list) { const on = Math.max(0, k * x.side); x.red.emissiveIntensity = 0.1 + 1.5 * on; x.waves.forEach((w, i) => { const q = 1 - ((t * 1.3 + i / 3) % 1); w.position.z = 0.4 + q * 3; w.scale.setScalar(0.4 + q * 0.9); w.material.opacity = 0.75 * on * (1 - Math.abs(q - 0.5) * 1.6); }); } }
  for (const f of p.flumes) f.tex.offset.y = -t * 0.9;
  for (const s of p.sways) s.deck.rotation.z = swayRoll(s.def, t);
  for (const { d, k, log } of p.logs) { const a = 0.9; log.rotation.x = 4.2 * ((-0.85 * Math.cos(t * a + d.phase + k * 0.75)) / a + 0.3 * t); } // the logs' spin, added up over time
  for (const c of p.crystals) c.m.emissiveIntensity = 0.75 + 0.3 * Math.sin(t * 1.6 + c.ci * 1.6);
}

export function animateParts(p, t) {
  if (!p) return;
  animateMore(p, t);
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
