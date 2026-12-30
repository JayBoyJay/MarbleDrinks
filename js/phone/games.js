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
