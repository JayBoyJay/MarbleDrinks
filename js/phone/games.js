// Quick mini-games for the phone. Pass one, win coins. Each game gets an empty
// box to draw in and a small kit: win(), lose(why), later(fn, ms) and limit(sec).
import { SKINS, skinPreview } from '../skins.js';

const R = Math.random, pick = (a) => a[Math.floor(R() * a.length)];
const el = (cls, parent, text) => { const d = document.createElement('div'); if (cls) d.className = cls; if (text != null) d.textContent = text; parent?.appendChild(d); return d; };
const press = (node, fn) => node.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(e); });
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// pairs of marbles that look alike at a glance
const TWINS = [['ocean', 'ice'], ['lime', 'toxic'], ['catseye', 'cateye2'], ['ruby', 'lava'], ['gold', 'smiley'], ['eight', 'galaxy'], ['zebra', 'checker'], ['spots', 'halves'], ['bumble', 'sunset']];

export const GAMES = {
  bar: { name: 'Stop the Marble', icon: '🎯', help: 'Tap when the marble is in the green.', run(box, k) {
    const lane = el('g-lane', box), zone = el('g-zone', lane), dot = el('g-dot', lane);
    dot.style.backgroundImage = `url(${skinPreview(pick(SKINS).id, 96)})`;
    const w = 17, at = 12 + R() * (76 - w), speed = 0.62 + R() * 0.3, t0 = performance.now(); let x = 0;
    zone.style.left = at + '%'; zone.style.width = w + '%';
    k.frame(() => { const p = ((performance.now() - t0) / 1000) * speed; x = 3 + 94 * (0.5 - 0.5 * Math.cos(p * Math.PI)); dot.style.left = x + '%'; });
    k.limit(8); press(box, () => (x > at - 1 && x < at + w + 1 ? k.win() : k.lose('Missed the green')));
  } },
  draw: { name: 'Quick Draw', icon: '🤠', help: 'Wait for green, then tap fast.', run(box, k) {
    const pad = el('g-pad wait', box, 'Wait for it…'); let live = 0;
    k.later(() => { live = performance.now(); pad.className = 'g-pad go'; pad.textContent = 'TAP!'; k.later(() => k.lose('Too slow'), 750); }, 1100 + R() * 2300);
    press(box, () => (live ? k.win(`${Math.round(performance.now() - live)} ms`) : k.lose('Too early')));
  } },
  cups: { name: 'Cup Shuffle', icon: '🥤', help: 'Follow the marble. Which cup is it under?', run(box, k) {
    const row = el('g-cups', box), pos = [0, 1, 2], cups = pos.map((i) => { const c = el('g-cup', row); c.innerHTML = '<i></i><b></b>'; c.style.setProperty('--x', i); return c; });
    const home = Math.floor(R() * 3); cups[home].querySelector('i').style.backgroundImage = `url(${skinPreview(pick(SKINS).id, 80)})`;
    let open = false; const slot = [0, 1, 2]; // slot[c] = where cup c sits
    cups[home].classList.add('up'); k.later(() => cups[home].classList.remove('up'), 850);
    const n = 5 + Math.floor(R() * 2), step = 330;
    for (let i = 0; i < n; i++) k.later(() => { const [a, b] = shuffle([0, 1, 2]); [slot[a], slot[b]] = [slot[b], slot[a]]; cups.forEach((c, j) => c.style.setProperty('--x', slot[j])); }, 1250 + i * step);
    k.later(() => { open = true; row.classList.add('ask'); k.limit(6); }, 1300 + n * step);
    cups.forEach((c, i) => press(c, () => { if (!open) return; open = false; cups[home].classList.add('up'); k.later(() => (i === home ? k.win() : k.lose('Wrong cup')), 420); }));
  } },
  copy: { name: 'Copy Cat', icon: '🐱', help: 'Watch the pads, then copy them.', run(box, k) {
    const g = el('g-simon', box), pads = [0, 1, 2, 3].map((i) => el('p' + i, g)), seq = Array.from({ length: 4 }, () => Math.floor(R() * 4)); let i = -1;
    const flash = (p, ms = 260) => { pads[p].classList.add('lit'); k.later(() => pads[p].classList.remove('lit'), ms); };
    seq.forEach((p, n) => k.later(() => flash(p), 450 + n * 430));
    k.later(() => { i = 0; g.classList.add('ask'); k.limit(6); }, 450 + seq.length * 430);
    pads.forEach((p, n) => press(p, () => { if (i < 0) return; flash(n, 150); if (n !== seq[i]) return k.lose('Wrong pad'); if (++i === seq.length) k.win(); }));
  } },
  odd: { name: 'Odd One Out', icon: '🔍', help: 'One marble is different. Find it.', run(box, k) {
    const g = el('g-odd', box), n = 20, odd = Math.floor(R() * n), [a, b] = shuffle([...pick(TWINS)]), A = skinPreview(a, 96), B = skinPreview(b, 96);
    for (let i = 0; i < n; i++) { const c = el('', g); c.style.backgroundImage = `url(${i === odd ? B : A})`; press(c, () => (i === odd ? k.win() : k.lose('Not that one'))); }
    k.limit(3.6);
  } },
  whack: { name: 'Vape Whack', icon: '💨', help: 'Whack 6 vapes. Leave the bombs alone.', run(box, k) {
    const g = el('g-whack', box), score = el('g-score', box, '0 / 6'); let hits = 0;
    const holes = Array.from({ length: 9 }, () => el('', g));
    holes.forEach((h) => press(h, () => { const w = h.dataset.w; if (!w) return; if (w === 'b') return k.lose('Boom!'); h.dataset.w = ''; h.textContent = '💨'; h.className = 'hit'; k.later(() => { h.className = ''; h.textContent = ''; }, 180); score.textContent = `${++hits} / 6`; if (hits === 6) k.win(); }));
    const pop = () => { const free = holes.filter((h) => !h.dataset.w && !h.className); if (free.length) { const h = pick(free), bomb = R() < 0.24; h.dataset.w = bomb ? 'b' : 'v'; h.textContent = bomb ? '💣' : ''; h.className = bomb ? 'bomb' : 'vape'; k.later(() => { if (h.dataset.w) { h.dataset.w = ''; h.className = ''; h.textContent = ''; } }, 900); } k.later(pop, 360); };
    pop(); k.limit(7);
  } },
  pump: { name: 'Pump It Up', icon: '🎈', help: 'Tap like mad to pop the balloon.', run(box, k) {
    const b = el('g-balloon', box); let n = 0; const need = 22; b.style.setProperty('--h', Math.floor(R() * 360));
    press(box, () => { n++; b.style.setProperty('--k', n / need); if (n >= need) { b.classList.add('pop'); k.later(() => k.win(), 160); } });
    k.limit(4.2);
  } },
};
// ======================= sideshow alley =======================
// These draw on a canvas the size of the box. draw(c, W, H, t, dt) runs every frame.
function canvas(box, k, draw) {
  const cv = document.createElement('canvas'), W = box.clientWidth, H = box.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.className = 'g-cv'; cv.width = W * dpr; cv.height = H * dpr; box.appendChild(cv);
  const c = cv.getContext('2d'), t0 = performance.now(); let last = t0; c.scale(dpr, dpr); c.textAlign = 'center'; c.textBaseline = 'middle';
  k.frame(() => { const n = performance.now(), dt = Math.min(0.05, (n - last) / 1000); last = n; c.clearRect(0, 0, W, H); draw(c, W, H, (n - t0) / 1000, dt); });
  return { W, H, at: (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; } };
}
const TAU = Math.PI * 2;
const dot = (c, x, y, r, fill, line, w = 2) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } };
const oval = (c, x, y, a, b, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, TAU); c.fillStyle = fill; c.fill(); };
const slab = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fillStyle = fill; c.fill(); };
const words = (c, s, x, y, px, fill = '#fff') => { c.font = `900 ${px}px system-ui`; c.fillStyle = fill; c.fillText(s, x, y); };
// a striped awning along the top and a counter along the bottom
function booth(c, W, H, a = '#d61d4e', counter = 0) {
  const n = 10, w = W / n; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#fff4e0' : a; c.fillRect(i * w, 0, w + 1, 15); c.beginPath(); c.arc((i + 0.5) * w, 15, w / 2, 0, Math.PI); c.fill(); }
  if (counter) { c.fillStyle = '#7a4a26'; c.fillRect(0, H - counter, W, counter); c.fillStyle = '#9c6536'; c.fillRect(0, H - counter, W, 6); }
}
const lives = (c, W, H, n, icon) => { c.font = '19px system-ui'; for (let i = 0; i < n; i++) c.fillText(icon, 18 + i * 24, H - 16); };
// pull back anywhere on the box and let go to throw; the target sways a little
function aimer(box, k, S, throwIt) {
  const at = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', (e) => { e.preventDefault(); if (S.busy) return; try { box.setPointerCapture(e.pointerId); } catch { /* fine */ } const [x, y] = at(e); S.drag = { x0: x, y0: y, x, y }; });
  box.addEventListener('pointermove', (e) => { if (S.drag) [S.drag.x, S.drag.y] = at(e); });
  const up = () => { const d = S.drag; S.drag = null; if (!d || S.busy || Math.hypot(d.x - d.x0, d.y - d.y0) < 14) return; throwIt(...S.aim(d)); };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', () => { S.drag = null; });
}
const drawAim = (c, S, x0, y0) => { if (!S.drag) return; const [x, y] = S.aim(S.drag); c.setLineDash([3, 8]); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x) / 2, Math.min(y0, y) - 46, x, y); c.stroke(); c.setLineDash([]); dot(c, x, y, 13, null, '#ffd23f', 3); dot(c, x, y, 3, '#ffd23f'); };

Object.assign(GAMES, {
  clowns: { name: 'Laughing Clowns', icon: '🤡', help: 'Tap to drop the ball. Get it in the gold slot.', run(box, k) {
    const S = box.game = { goal: Math.floor(R() * 5), ball: null, th: 0 }, sp = 1.9 + R() * 0.5, ph = R() * 6;
    canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H, '#7b2fd0'); const sw = W / 5, top = H - 52, cx = W / 2, cy = H * 0.42, r = Math.min(H * 0.24, 66);
      if (!S.ball) S.th = Math.sin(t * sp + ph);
      const slot = (x) => Math.max(0, Math.min(4, Math.floor(x / sw))), aim = cx + S.th * W * 0.41; S.facing = slot(aim);
      for (let i = 0; i < 5; i++) { slab(c, i * sw + 3, top, sw - 6, 49, 9, i === S.goal ? '#ffc928' : '#33265e'); if (!S.ball && i === S.facing) { c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(i * sw + 5, top + 2, sw - 10, 45); } words(c, i === S.goal ? '★' : i + 1, (i + 0.5) * sw, top + 27, 23, i === S.goal ? '#5a3a00' : '#9d90cc'); }
      const f = S.th * r * 0.5; // the face slides round the head as it turns
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) dot(c, cx + s * (r * 0.95 - q * 4) - f * 0.25, cy - r * 0.35 + q * r * 0.32, r * 0.3, '#ff7a1a');
      dot(c, cx, cy, r, '#ffe3cf'); c.fillStyle = '#3de1ff'; c.beginPath(); c.moveTo(cx - r * 0.5, cy - r * 0.82); c.lineTo(cx + f * 0.3, cy - r * 1.62); c.lineTo(cx + r * 0.5, cy - r * 0.82); c.fill(); dot(c, cx + f * 0.3, cy - r * 1.62, 8, '#ff3d7f');
      for (const s of [-1, 1]) { oval(c, cx + f + s * r * 0.34, cy - r * 0.28, r * 0.2, r * 0.26, '#fff'); dot(c, cx + f * 1.16 + s * r * 0.34, cy - r * 0.24, r * 0.09, '#16122b'); dot(c, cx + f * 0.9 + s * r * 0.56, cy + r * 0.14, r * 0.14, '#ff9bb0'); }
      oval(c, cx + f, cy + r * 0.45, r * 0.46, r * 0.34, '#d61d4e'); oval(c, cx + f, cy + r * 0.46, r * 0.33, r * 0.23, '#2a0a18'); dot(c, cx + f * 1.2, cy + r * 0.04, r * 0.17, '#ff2b2b');
      if (S.ball) { S.ball.k = Math.min(1, S.ball.k + dt / 0.65); const q = S.ball.k; dot(c, cx + f + (S.ball.x - cx - f) * q, cy + r * 0.45 + (top + 22 - cy - r * 0.45) * q * q, 11, '#fff', '#bbb'); if (q >= 1 && !S.over) { S.over = 1; k.later(() => (S.ball.s === S.goal ? k.win() : k.lose('Wrong slot')), 260); } }
    });
    press(box, () => { if (!S.ball) S.ball = { k: 0, s: S.facing, x: (S.facing + 0.5) * (box.clientWidth / 5) }; }); k.limit(9);
  } },
  striker: { name: 'High Striker', icon: '🔨', help: 'Tap when the power is right at the top.', run(box, k) {
    const S = box.game = { p: 0, hit: null }, sp = 2.5 + R() * 0.7, ph = R() * 3;
    canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H, '#1f6fe0'); const x = W * 0.62, y1 = H - 34, y0 = 52, L = y1 - y0; if (!S.hit) S.p = Math.abs(Math.sin(t * sp + ph));
      slab(c, x - 21, y0, 42, L, 10, '#fff4e0'); for (let i = 0; i <= 10; i++) { c.fillStyle = i > 8 ? '#d61d4e' : '#b9a9d9'; c.fillRect(x - 18, y1 - (L * i) / 10 - 1, i % 5 ? 12 : 22, 3); }
      const ring = S.hit && S.hit.k >= 1 && S.hit.p > 0.9; dot(c, x, y0 - 12, ring ? 22 + 3 * Math.sin(t * 60) : 19, '#ffc928', '#a86f00', 3); words(c, '🔔', x, y0 - 12, 19);
      if (S.hit) { S.hit.k = Math.min(1, S.hit.k + dt / 0.5); if (S.hit.k >= 1 && !S.over) { S.over = 1; k.later(() => (S.hit.p > 0.9 ? k.win('DING!') : k.lose(S.hit.p > 0.7 ? 'So close' : 'Feeble')), 420); } }
      const q = S.hit ? 1 - (1 - S.hit.k) ** 2 : 0; slab(c, x - 17, y1 - 13 - (L - 8) * (S.hit ? Math.min(1, S.hit.p * 1.03) : 0) * q, 34, 15, 5, '#d61d4e');
      const mx = W * 0.2, g = c.createLinearGradient(0, y1, 0, y0); g.addColorStop(0, '#2b7bff'); g.addColorStop(0.6, '#ffd23f'); g.addColorStop(0.9, '#ff3d3d'); slab(c, mx - 19, y0, 38, L, 12, 'rgba(255,255,255,0.12)'); slab(c, mx - 15, y1 - L * S.p, 30, L * S.p, 8, g); c.fillStyle = '#fff'; c.fillRect(mx - 25, y1 - L * 0.9, 50, 3); words(c, 'POWER', mx, y1 + 17, 13);
      c.save(); c.translate(x - 84, y1 + 8); c.rotate(S.hit ? 0.35 : -0.75); slab(c, -5, -66, 10, 66, 4, '#8a5a2e'); slab(c, -25, -86, 50, 27, 7, '#5a6072'); c.restore();
    });
    press(box, () => { if (!S.hit) S.hit = { k: 0, p: S.p }; }); k.limit(8);
  } },
  ducks: { name: 'Duck Shoot', icon: '🦆', help: 'Shoot 6 yellow ducks. Leave the white swans.', run(box, k) {
    const S = box.game = { n: 0, list: [] };
    const cv = canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H); const lane = (i) => H * (0.3 + i * 0.235);
      if (!S.list.length) for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) S.list.push({ i, x: j * 82 + R() * 20, v: [66, -82, 100][i], swan: R() < 0.27, down: 0 });
      for (let i = 0; i < 3; i++) {
        for (const d of S.list) if (d.i === i) {
          d.x += d.v * dt; const span = 574; if (d.x > W + 60) { d.x -= Math.max(span, W + 110); d.down = 0; d.swan = R() < 0.27; } if (d.x < -60) { d.x += Math.max(span, W + 110); d.down = 0; d.swan = R() < 0.27; }
          const y = lane(i) + Math.sin(t * 4 + d.x * 0.05) * 3, f = Math.sign(d.v), col = d.swan ? '#ffffff' : '#ffd23f'; d.y = y - 9; if (d.down > 0) { d.down = Math.min(1, d.down + dt * 5); }
          c.save(); c.translate(d.x, y + d.down * 40); c.scale(f, 1 - d.down * 0.6); c.globalAlpha = 1 - d.down;
          oval(c, 0, 0, 25, 15, col); if (d.swan) { c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(15, -4); c.quadraticCurveTo(29, -18, 19, -31); c.stroke(); dot(c, 20, -32, 9, '#fff'); oval(c, 31, -30, 7, 4, '#ff7a1a'); dot(c, 22, -34, 2, '#111'); } else { dot(c, 16, -16, 12, col); oval(c, 30, -14, 8, 4.5, '#ff7a1a'); dot(c, 19, -19, 2.4, '#111'); oval(c, -4, 1, 12, 7, '#e0ad12'); } c.restore();
        }
        c.fillStyle = ['#2f86d6', '#2a77c0', '#2468ab'][i]; c.beginPath(); c.moveTo(0, lane(i) + 9); for (let x = 0; x <= W + 20; x += 20) c.quadraticCurveTo(x + 10, lane(i) + 9 + (i % 2 ? 9 : -5) * Math.cos(t * 2), x + 20, lane(i) + 9); c.lineTo(W, lane(i) + 27); c.lineTo(0, lane(i) + 27); c.fill();
      }
      if (S.shot) { S.shot.a -= dt * 4; if (S.shot.a > 0) dot(c, S.shot.x, S.shot.y, 26 * (1.2 - S.shot.a), null, `rgba(255,255,255,${S.shot.a})`, 4); }
      words(c, `${S.n} / 6`, W - 36, H - 16, 19);
    });
    press(box, (e) => { const [x, y] = cv.at(e); S.shot = { x, y, a: 1 }; const d = S.list.filter((q) => !q.down && Math.abs(q.x - x) < 34 && Math.abs(q.y - y) < 31).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; if (!d) return; if (d.swan) return k.lose('That was a swan!'); d.down = 0.01; if (++S.n >= 6) k.win(); }); k.limit(9);
  } },
  rings: { name: 'Ring Toss', icon: '⭕', help: 'Pull back and let go. Get a ring over a bottle.', run(box, k) {
    const S = box.game = { left: 3, fly: null, on: null }, W = box.clientWidth, H = box.clientHeight, x0 = W / 2, y0 = H - 40;
    const neck = (i, t) => [W * (0.2 + i * 0.3) + Math.sin(t * 0.9 + i * 2) * W * 0.05, H * 0.33];
    S.aim = (d) => [x0 + (d.x0 - d.x) * 1.9 + Math.sin(S.t * 3.1) * 11, y0 + (d.y0 - d.y) * 2.1 + Math.cos(S.t * 2.6) * 9]; S.neck = (i) => neck(i, S.t + 0.55);
    canvas(box, k, (c, w, h, t, dt) => {
      S.t = t; booth(c, w, h, '#1fa85a', 24);
      for (let i = 0; i < 3; i++) { const [x, y] = neck(i, t), col = ['#2f9e44', '#8a4a1c', '#2b6fd6'][i]; slab(c, x - 17, y + 40, 34, 62, 9, col); c.fillStyle = col; c.beginPath(); c.moveTo(x - 17, y + 46); c.lineTo(x - 7, y + 14); c.lineTo(x + 7, y + 14); c.lineTo(x + 17, y + 46); c.fill(); slab(c, x - 7, y - 8, 14, 26, 3, col); slab(c, x - 9, y - 13, 18, 8, 3, '#ffd23f'); slab(c, x - 17, y + 60, 34, 21, 0, '#fff4e0'); if (S.on === i) { c.strokeStyle = '#ff3d7f'; c.lineWidth = 7; c.beginPath(); c.ellipse(x, y + 30, 24, 9, 0, 0, TAU); c.stroke(); } }
      const hoop = (x, y, s = 1) => { c.strokeStyle = '#ff3d7f'; c.lineWidth = 7 * s; c.beginPath(); c.ellipse(x, y, 26 * s, 12 * s, 0, 0, TAU); c.stroke(); };
      if (S.fly) { const f = S.fly; f.k = Math.min(1, f.k + dt / 0.55); hoop(x0 + (f.x - x0) * f.k, y0 + (f.y - y0) * f.k - 60 * Math.sin(f.k * Math.PI), 1.25 - 0.25 * f.k); if (f.k >= 1) { S.fly = null; const i = [0, 1, 2].find((j) => { const [x, y] = neck(j, t); return Math.abs(x - f.x) < 19 && Math.abs(y - f.y) < 24; }); if (i != null) { S.on = i; k.later(() => k.win(), 330); } else { S.busy = false; if (!S.left) k.lose('Out of rings'); } } }
      else if (S.on == null && S.left) { hoop(x0 - (S.drag ? (S.drag.x0 - S.drag.x) * 0.2 : 0), y0 - (S.drag ? (S.drag.y0 - S.drag.y) * 0.2 : 0), 1.25); drawAim(c, S, x0, y0); }
      lives(c, w, h, S.left, '⭕');
    });
    aimer(box, k, S, (x, y) => { S.left--; S.busy = true; S.fly = { x, y, k: 0 }; }); k.limit(15);
  } },
  cans: { name: 'Tin Can Alley', icon: '🥫', help: 'Pull back and let go. Clear every can with 3 balls.', run(box, k) {
    const W = box.clientWidth, H = box.clientHeight, x0 = W / 2, y0 = H - 38, cw = 37, ch = 44, base = H * 0.6, S = box.game = { left: 3, fly: null };
    S.cans = [[-1, 0], [0, 0], [1, 0], [-0.5, 1], [0.5, 1], [0, 2]].map(([a, b], i) => ({ x: W / 2 + a * (cw + 3), y: base - b * ch - ch / 2, row: b, a, gone: 0, vx: 0, vy: 0, r: 0, i }));
    S.aim = (d) => [x0 + (d.x0 - d.x) * 1.9 + Math.sin(S.t * 3) * 10, y0 + (d.y0 - d.y) * 2.1 + Math.cos(S.t * 2.4) * 8];
    const knock = (q, dx) => { if (q.gone) return; q.gone = 1; q.vx = dx * 5 + (R() - 0.5) * 160; q.vy = -160 - R() * 150; };
    canvas(box, k, (c, w, h, t, dt) => {
      S.t = t; booth(c, w, h, '#ff7a1a', 22); slab(c, W * 0.18, base, W * 0.64, 10, 4, '#9c6536');
      for (const q of S.cans) { if (q.gone) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vx * dt * 0.05; } c.save(); c.translate(q.x, q.y); c.rotate(q.r); slab(c, -cw / 2, -ch / 2, cw, ch, 5, '#c9ced8'); slab(c, -cw / 2, -ch / 2 + 8, cw, ch - 16, 0, ['#d61d4e', '#1f6fe0', '#1fa85a'][q.i % 3]); words(c, '★', 0, 1, 17, '#fff4e0'); c.restore(); }
      if (S.fly) { const f = S.fly; f.k = Math.min(1, f.k + dt / 0.36); dot(c, x0 + (f.x - x0) * f.k, y0 + (f.y - y0) * f.k - 34 * Math.sin(f.k * Math.PI), 17 - 6 * f.k, '#fff', '#c33', 3); if (f.k >= 1) { S.fly = null;
        for (const q of S.cans) if (!q.gone && Math.abs(q.x - f.x) < cw / 2 + 13 && Math.abs(q.y - f.y) < ch / 2 + 11) knock(q, q.x - f.x);
        for (const row of [1, 2]) for (const q of S.cans) if (q.row === row && !q.gone && S.cans.some((u) => u.row === row - 1 && u.gone && Math.abs(u.a - q.a) < 0.6)) knock(q, 0); // nothing left to stand on
        const up = S.cans.filter((q) => !q.gone).length; if (!up) k.later(() => k.win(), 420); else if (!S.left) k.later(() => k.lose(`${up} still standing`), 420); else S.busy = false; } }
      else if (S.left && !S.busy) { dot(c, x0 - (S.drag ? (S.drag.x0 - S.drag.x) * 0.2 : 0), y0 - (S.drag ? (S.drag.y0 - S.drag.y) * 0.2 : 0), 17, '#fff', '#c33', 3); drawAim(c, S, x0, y0); }
      lives(c, w, h, S.left, '⚾');
    });
    aimer(box, k, S, (x, y) => { S.left--; S.busy = true; S.fly = { x, y, k: 0 }; }); k.limit(16);
  } },
  darts: { name: 'Balloon Darts', icon: '🎯', help: 'Tap to throw. Pop 3 balloons with 5 darts.', run(box, k) {
    const S = box.game = { left: 5, hits: 0, stuck: [], fx: [] }, ph = R() * 6; let L = null;
    canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H, '#7b2fd0'); const gx = Math.min(58, W / 6), gy = Math.min(56, (H - 90) / 3); if (!L) L = S.balls = Array.from({ length: 15 }, (_, i) => ({ x: W / 2 + ((i % 5) - 2) * gx, y: 62 + Math.floor(i / 5) * gy, c: ['#ff3d7f', '#3de1ff', '#ffd23f', '#5cff9d', '#ff7a1a'][(i * 3 + 1) % 5], up: R() < 0.8 }));
      slab(c, W / 2 - gx * 2.65, 32, gx * 5.3, gy * 3 + 8, 10, '#3b2a18');
      for (const b of L) if (b.up) { oval(c, b.x, b.y, 17, 20, b.c); oval(c, b.x - 6, b.y - 7, 4, 6, 'rgba(255,255,255,0.65)'); }
      S.x = W / 2 + Math.cos(t * 1.55 + ph) * gx * 2.3; S.y = 62 + gy + Math.sin(t * 2.35 + ph) * gy * 1.15;
      for (const d of S.stuck) { c.strokeStyle = '#d9dde6'; c.lineWidth = 3; c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + 7, d.y + 15); c.stroke(); c.fillStyle = '#d61d4e'; c.fillRect(d.x + 4, d.y + 13, 9, 7); }
      S.fx = S.fx.filter((f) => (f.a -= dt * 3) > 0); for (const f of S.fx) for (let q = 0; q < 8; q++) dot(c, f.x + Math.cos(q * 0.785) * (1 - f.a) * 40, f.y + Math.sin(q * 0.785) * (1 - f.a) * 40, 4 * f.a, f.c);
      if (S.left) { dot(c, S.x, S.y, 17, null, '#fff', 3); c.fillStyle = '#fff'; c.fillRect(S.x - 25, S.y - 1, 50, 2); c.fillRect(S.x - 1, S.y - 25, 2, 50); }
      lives(c, W, H, S.left, '📍'); words(c, `${S.hits} / 3`, W - 34, H - 16, 19);
    });
    press(box, () => { if (!S.left) return; S.left--; S.stuck.push({ x: S.x, y: S.y }); const b = L.find((q) => q.up && Math.hypot(q.x - S.x, (q.y - S.y) * 0.85) < 20); if (b) { b.up = false; S.hits++; S.fx.push({ x: b.x, y: b.y, c: b.c, a: 1 }); } if (S.hits >= 3) { S.left = 0; k.later(() => k.win(), 320); } else if (S.left + S.hits < 3) { S.left = 0; k.later(() => k.lose('Not enough popped'), 320); } }); k.limit(13);
  } },
  claw: { name: 'Claw Machine', icon: '🧸', help: 'Tap to drop the claw on the bear.', run(box, k) {
    const S = box.game = { d: 0, phase: 0 }, sp = 1.35 + R() * 0.4, ph = R() * 6; S.px = 0.2 + R() * 0.6; const junk = Array.from({ length: 9 }, (_, i) => [0.06 + i * 0.11, ['🎾', '🦆', '🍬', '🎁', '🧦', '🪀'][Math.floor(R() * 6)]]).filter(([x]) => Math.abs(x - S.px) > 0.09);
    canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H, '#e0449a'); c.fillStyle = 'rgba(61,225,255,0.09)'; c.fillRect(8, 34, W - 16, H - 42); c.fillStyle = '#c9ced8'; c.fillRect(8, 40, W - 16, 7);
      const floor = H - 40, bx = S.px * W; if (!S.phase) S.x = W / 2 + Math.sin(t * sp + ph) * W * 0.41;
      if (S.phase === 1) { S.d = Math.min(1, S.d + dt / 0.6); if (S.d >= 1) { S.phase = 2; S.got = Math.abs(S.x - bx) < 21; S.hold = 0.22; } } else if (S.phase === 2) { S.hold -= dt; if (S.hold <= 0) S.phase = 3; } else if (S.phase === 3) { S.d = Math.max(0, S.d - dt / 0.7); if (S.d <= 0 && !S.over) { S.over = 1; S.got ? k.win() : k.lose('Nothing but air'); } }
      const y = 62 + S.d * (floor - 98); c.font = '33px system-ui'; for (const [x, e] of junk) c.fillText(e, x * W, floor + 8); c.font = '46px system-ui'; c.fillText('🧸', S.got ? S.x : bx, S.got ? y + 38 : floor + 2);
      c.strokeStyle = '#e8ecf4'; c.lineWidth = 4; c.beginPath(); c.moveTo(S.x, 44); c.lineTo(S.x, y); c.stroke(); slab(c, S.x - 16, y - 9, 32, 15, 5, '#d61d4e'); const o = S.phase >= 2 ? 12 : 23; c.lineWidth = 5; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(S.x + s * 9, y + 5); c.lineTo(S.x + s * o, y + 21); c.lineTo(S.x + s * (o - 9), y + 37); c.stroke(); }
      if (!S.phase) { c.strokeStyle = 'rgba(255,255,255,0.16)'; c.lineWidth = 2; c.setLineDash([4, 8]); c.beginPath(); c.moveTo(S.x, y + 40); c.lineTo(S.x, floor); c.stroke(); c.setLineDash([]); }
    });
    press(box, () => { if (!S.phase) S.phase = 1; }); k.limit(11);
  } },
  hoops: { name: 'Hoop Shot', icon: '🏀', help: 'Tap to shoot. Sink 2 out of 4.', run(box, k) {
    const S = box.game = { left: 4, in: 0, fly: null }, sp = 1.5 + R() * 0.45, ph = R() * 6, T = 0.62; S.hoop = (t) => Math.sin(t * sp + ph);
    canvas(box, k, (c, W, H, t, dt) => {
      S.t = t; S.reach = W * 0.33; booth(c, W, H, '#1f6fe0', 20); const hx = W / 2 + S.hoop(t) * S.reach, hy = H * 0.36, bx = W / 2, by = H - 42;
      slab(c, hx - 44, hy - 62, 88, 58, 6, '#fff4e0'); c.strokeStyle = '#d61d4e'; c.lineWidth = 4; c.strokeRect(hx - 17, hy - 40, 34, 26);
      const net = () => { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(hx + i * 8, hy); c.lineTo(hx + i * 4.5, hy + 31); c.stroke(); } c.strokeStyle = '#ff5a1a'; c.lineWidth = 6; c.beginPath(); c.ellipse(hx, hy, 26, 8, 0, 0, TAU); c.stroke(); };
      const ball = (x, y, r) => { dot(c, x, y, r, '#f07818', '#7a3a08', 2.5); c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); c.stroke(); };
      if (S.fly) { const f = S.fly; f.k += dt / T; if (f.k < 1) { net(); ball(bx, by + (hy - by) * f.k - 74 * Math.sin(f.k * Math.PI), 20 - 5 * f.k); } else { if (f.good == null) { f.good = Math.abs(hx - bx) < 24; if (f.good) S.in++; f.dx = f.good ? 0 : Math.sign(bx - hx || 1) * 90; } const q = f.k - 1; ball((f.good ? hx : bx) + f.dx * q, hy + 260 * q * q + 14 * q, 15); net(); if (q > 0.42) { S.fly = null; if (S.in >= 2) k.win(); else if (S.in + S.left < 2) k.lose('Not enough sunk'); } } }
      else { net(); if (S.left) ball(bx, by, 20); }
      lives(c, W, H, S.left, '🏀'); words(c, `${S.in} / 2`, W - 34, H - 30, 19);
    });
    press(box, () => { if (S.fly || !S.left) return; S.left--; S.fly = { k: 0, good: null }; }); k.limit(15);
  } },
  wheel: { name: 'Spin the Wheel', icon: '🎡', help: 'Tap to stop the wheel. Land on gold.', run(box, k) {
    const n = 10, S = box.game = { a: R() * TAU, v: 8.5, stop: 0 };
    canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H, '#d61d4e'); const r = Math.min(W * 0.4, H * 0.4), cx = W / 2, cy = H * 0.56; if (S.stop) S.v = Math.max(0, S.v - S.stop * dt); S.a = (S.a + S.v * dt) % TAU;
      // which wedge is under the pointer at the top
      const at = Math.floor((((-Math.PI / 2 - S.a) % TAU) + TAU) % TAU / (TAU / n)); S.gold = at % 2 === 0;
      for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? ['#3b2a6e', '#5a2a5e'][((i - 1) / 2) % 2] : '#ffc928'; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, S.a + (i * TAU) / n, S.a + ((i + 1) * TAU) / n); c.fill(); c.save(); c.translate(cx, cy); c.rotate(S.a + ((i + 0.5) * TAU) / n); c.translate(r * 0.7, 0); c.rotate(Math.PI / 2); c.font = '22px system-ui'; c.fillText(i % 2 ? '💀' : '⭐', 0, 0); c.restore(); }
      dot(c, cx, cy, r, null, '#fff4e0', 6); for (let i = 0; i < 20; i++) dot(c, cx + Math.cos((i * TAU) / 20) * r, cy + Math.sin((i * TAU) / 20) * r, 3.4, (i + Math.floor(t * 6)) % 2 ? '#fff' : '#ff3d7f'); dot(c, cx, cy, 16, '#d61d4e', '#fff4e0', 4);
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx - 14, cy - r - 19); c.lineTo(cx + 14, cy - r - 19); c.lineTo(cx, cy - r + 11); c.fill();
      if (S.stop && S.v <= 0 && !S.over) { S.over = 1; const g = S.gold; k.later(() => (g ? k.win() : k.lose('Unlucky')), 450); }
    });
    press(box, () => { if (!S.stop) S.stop = 6 + R() * 1.6; }); k.limit(9);
  } },
  floss: { name: 'Fairy Floss', icon: '🍭', help: 'Swirl your finger round and round the stick.', run(box, k) {
    const S = box.game = { turn: 0, last: null }, need = 9 * TAU;
    const cv = canvas(box, k, (c, W, H, t, dt) => {
      booth(c, W, H, '#e0449a'); const q = Math.min(1, S.turn / need), cx = W / 2, cy = H * 0.5; oval(c, cx, cy + 8, W * 0.36, H * 0.33, '#c9ced8'); oval(c, cx, cy + 8, W * 0.33, H * 0.3, '#6d7486');
      slab(c, cx - 5, cy - 8, 10, H * 0.42, 4, '#fff4e0'); const r = 13 + q * Math.min(W, H) * 0.26;
      for (let i = 0; i < 30; i++) { const a = i * 2.4 + S.turn * 0.35, d = r * Math.sqrt((i % 11) / 11) * 0.85; dot(c, cx + Math.cos(a) * d, cy - 10 + Math.sin(a) * d * 0.86, r * 0.38, ['#ff9fd0', '#ffb8dd', '#ff86c3', '#ffd0ea'][i % 4]); }
      words(c, `${Math.round(q * 100)}%`, W - 36, H - 18, 20); if (S.p) dot(c, S.p[0], S.p[1], 13, null, 'rgba(255,255,255,0.75)', 3);
      if (q >= 1 && !S.over) { S.over = 1; k.win(); }
    });
    const move = (e) => { const [x, y] = cv.at(e); S.p = [x, y]; const a = Math.atan2(y - cv.H * 0.5, x - cv.W / 2); if (S.last != null && Math.hypot(x - cv.W / 2, y - cv.H * 0.5) > 16) { let d = a - S.last; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; S.turn += Math.min(1.2, Math.abs(d)); } S.last = a; };
    box.addEventListener('pointerdown', (e) => { e.preventDefault(); try { box.setPointerCapture(e.pointerId); } catch { /* fine */ } S.last = null; move(e); }); box.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') move(e); }); k.limit(6.5);
  } },
});
export const GAME_IDS = Object.keys(GAMES);

// runs one game at a time inside `box`; calls done(true|false, message)
export function createPlayer(box, bar, done) {
  let timers = [], raf = 0, over = true, tick = 0;
  function stop() { over = true; timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf); cancelAnimationFrame(tick); bar.style.transform = 'scaleX(0)'; }
  function start(id) {
    stop(); over = false; box.textContent = '';
    const stage = el('g-stage', box);
    const end = (ok, msg) => { if (over) return; stop(); done(ok, msg); };
    GAMES[id].run(stage, {
      win: (msg) => end(true, msg), lose: (msg) => end(false, msg),
      later: (fn, ms) => { timers.push(setTimeout(() => { if (!over) fn(); }, ms)); },
      frame: (fn) => { const f = () => { if (over) return; fn(); raf = requestAnimationFrame(f); }; f(); },
      limit: (sec) => { const t0 = performance.now(); const f = () => { if (over) return; const l = 1 - (performance.now() - t0) / (sec * 1000); bar.style.transform = `scaleX(${Math.max(0, l)})`; if (l <= 0) end(false, 'Out of time'); else tick = requestAnimationFrame(f); }; f(); },
    });
  }
  return { start, stop };
}
