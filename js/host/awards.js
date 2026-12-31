// The awards ceremony: one button at the end of the night. Works out who earned
// what from the tally and the wallets, then hands the awards out one at a time.
import { skinPreview, SKINS } from '../skins.js';

const $ = (id) => document.getElementById(id);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
// smallest first: the ones people will argue about go last
const AWARDS = [
  { icon: '🎪', name: 'Sideshow Champion', of: (p) => p.w.games, say: (n) => `${plural(n, 'mini-game')} passed` },
  { icon: '💞', name: 'Most Loyal', of: (p) => (p.w.bestStreak > 1 ? p.w.bestStreak : 0), say: (n) => `Stuck with one marble ${n} races in a row` },
  { icon: '😈', name: 'Biggest Menace', of: (p) => p.w.hits, say: (n) => `${plural(n, 'direct hit')} on somebody else's marble` },
  { icon: '🎁', name: 'Heart of Gold', of: (p) => p.w.gifted, say: (n) => `Gave away ${plural(n, 'coin')}` },
  { icon: '🔮', name: 'Fortune Teller', of: (p) => p.w.betWon, say: (n) => `Won ${plural(n, 'coin')} on side bets` },
  { icon: '🤝', name: 'Best Briber', of: (p) => p.w.bribed, say: (n) => `Spent ${plural(n, 'coin')} on bribes that worked` },
  { icon: '🤑', name: 'Most Easily Bought', of: (p) => p.w.pocketed, say: (n) => `Pocketed ${plural(n, 'coin')} in bribes` },
  { icon: '💰', name: 'Richest', of: (p) => p.w.coins, say: (n) => `${plural(n, 'coin')} in the bank`, need: 60 },
  { icon: '🐌', name: 'Unluckiest', of: (p) => p.t.lasts, say: (n) => `Last home ${n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'}` },
  { icon: '🍺', name: 'Thirstiest', of: (p) => (p.t.drinks || 0) * 3 + (p.t.sips || 0), say: (_, p) => [p.t.drinks ? plural(p.t.drinks, 'drink') : '', p.t.sips ? plural(p.t.sips, 'sip') : ''].filter(Boolean).join(' and ') },
  { icon: '🏆', name: 'Champion of the Night', of: (p) => p.t.pts, say: (n, p) => `${plural(n, 'point')} and ${plural(p.t.wins || 0, 'race win')}`, big: true },
];
export function judge(people) {
  const out = [];
  for (const A of AWARDS) {
    const best = Math.max(0, ...people.map((p) => A.of(p) || 0)); if (best < (A.need || 1)) continue;
    const won = people.filter((p) => (A.of(p) || 0) === best); if (won.length > 3 && !A.big) continue; // everybody winning is nobody winning
    out.push({ ...A, people: won.slice(0, 3), text: A.say(best, won[0]) });
  }
  return out;
}

export class Awards {
  constructor({ sfx, caster, people, tell, onEnd }) {
    Object.assign(this, { sfx, caster, people, tell, onEnd }); this.active = false; this.bits = [];
    $('awards').onclick = () => this.step(); $('awClose').onclick = (e) => { e.stopPropagation(); this.end(); };
  }
  start() {
    this.list = judge(this.people()); if (this.active) return true; if (!this.list.length) return false;
    this.active = true; this.i = -1; $('awards').classList.remove('hidden'); this.caster.stop(); this.title('🎉', 'Awards night', this.list.length === 1 ? 'One trophy to hand out' : `${this.list.length} trophies to hand out`); this.sfx.play('fanfare'); this.waitT = 4; this.shown = true; return true;
  }
  title(icon, name, text) { $('awIcon').textContent = icon; $('awName').textContent = name; $('awWho').textContent = ''; $('awText').textContent = text; $('awards').classList.remove('open', 'big'); }
  // each award is announced, then opened
  step() {
    if (!this.active) return;
    if (!this.shown) { this.reveal(); return; }
    if (++this.i >= this.list.length) { this.end(); return; }
    const A = this.list[this.i]; this.title(A.icon, A.name, ''); $('awards').classList.toggle('big', !!A.big); $('awText').textContent = 'And the award goes to…'; this.shown = false; this.waitT = A.big ? 3.2 : 2.2; this.sfx.play('drumroll'); this.dots();
  }
  reveal() {
    const A = this.list[this.i], box = $('awWho'); this.shown = true; box.textContent = '';
    for (const p of A.people) { const d = document.createElement('div'), im = document.createElement('img'), b = document.createElement('b'); im.src = skinPreview(p.skin || SKINS[0].id, 256); im.alt = ''; b.textContent = p.name; d.append(im, b); box.append(d); this.tell(p.pid, `${A.icon} You won ${A.name}!`); }
    $('awText').textContent = A.text; $('awards').classList.add('open'); this.sfx.play(A.big ? 'fanfare' : 'cheer', 1); this.burst(A.big ? 260 : 110); const who = A.people.map((p) => p.name).join(' and ');
    this.caster.say(A.big ? '[excited] And your {name} is, <pause> {who}!' : '[joyful] {name}! That goes to {who}!', 5, 8, { speaker: 0, energy: 0.75, vars: { name: A.name, who } }); this.waitT = A.big ? 14 : 6;
  }
  dots() { $('awDots').textContent = this.list.map((_, i) => (i <= this.i ? '●' : '○')).join(' '); }
  burst(n) { for (let i = 0; i < n; i++) { const s = Math.random() < 0.5 ? 0 : 1; this.bits.push({ x: s * innerWidth, y: innerHeight * 0.75, vx: (s ? -1 : 1) * innerWidth * (0.15 + Math.random() * 0.75), vy: -innerHeight * (0.6 + Math.random() * 1.05), r: Math.random() * 6, w: (Math.random() - 0.5) * 16, h: Math.random() * 360, z: 7 + Math.random() * 9 }); } }
  tick(dt) {
    if (!this.active) return; this.waitT -= dt; if (this.waitT <= 0) this.step(); if (!this.active) return;
    const cv = $('awCv'), c = cv.getContext('2d'), W = (cv.width = innerWidth), H = (cv.height = innerHeight), k = Math.pow(0.4, dt); this.bits = this.bits.filter((b) => b.y < H + 30);
    for (const b of this.bits) { b.vx *= k; b.vy = b.vy * k + H * 0.95 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.w * dt; c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.scale(1, Math.abs(Math.cos(b.r * 1.3)) + 0.15); c.fillStyle = `hsl(${b.h} 95% 62%)`; c.fillRect(-b.z / 2, -b.z * 0.8, b.z, b.z * 1.6); c.restore(); }
  }
  end() { if (!this.active) return; this.active = false; this.bits = []; $('awards').classList.add('hidden'); this.caster.stop(); this.onEnd?.(); }
}
