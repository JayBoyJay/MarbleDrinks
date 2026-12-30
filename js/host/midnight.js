// The New Year takeover: a chip counts down from ten minutes out, the TV takes
// over for the last minute, and at midnight there are fireworks and a toast.
// It goes by the clock on the computer running the race screen.
const $ = (id) => document.getElementById(id);
const PARTY = 45; // seconds of fireworks after midnight

export class Midnight {
  constructor({ sfx, onTakeover, onEnd }) {
    this.sfx = sfx; this.onTakeover = onTakeover; this.onEnd = onEnd;
    this.enabled = true; this.active = false; this.bursts = []; this.lastN = null;
    const y = new Date().getFullYear();
    this.year = y + 1; this.at = new Date(y + 1, 0, 1).getTime();
    $('mnClose').onclick = () => this.end();
  }
  // a twelve-second rehearsal
  test() { this.sfx.unlock(); this.saved = this.at; this.at = Date.now() + 12000; this.forced = true; this.lastN = null; }
  left() { return (this.at - Date.now()) / 1000; }

  tick() {
    const left = this.left(), chip = $('mnChip');
    if (!this.enabled && !this.forced) { chip.classList.add('hidden'); return; }
    const show = left > 60 && left < 600;
    chip.classList.toggle('hidden', !show);
    if (show) { const m = Math.floor(left / 60), s = Math.floor(left % 60); chip.textContent = `🎆 ${this.year} in ${m}:${String(s).padStart(2, '0')}`; }
    if (!this.active && left <= 60 && left > -PARTY + 5) {
      this.active = true; this.lastN = null; $('midnight').classList.remove('hidden', 'boom');
      $('mnLabel').textContent = 'Grab a drink. Find someone you like.'; $('mnFoot').textContent = '';
      this.onTakeover?.(left, this.year);
    }
    if (!this.active) return;
    const n = Math.ceil(left);
    if (n !== this.lastN) {
      this.lastN = n;
      if (n > 0) {
        const el = $('mnNum'); el.textContent = n; el.classList.toggle('last', n <= 10); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
        if (n <= 10) { this.sfx.play('beep', n <= 3 ? 880 : 587); $('mnLabel').textContent = n <= 5 ? 'Shout it!' : 'Here we go'; }
        else if (n % 10 === 0) this.sfx.play('beep', 440);
      } else if (n === 0 || !this.boomed) {
        this.boomed = true; $('midnight').classList.add('boom');
        $('mnNum').textContent = this.year; $('mnLabel').textContent = 'Happy New Year!'; $('mnFoot').textContent = '🥂 Raise a glass, everybody. Cheers!';
        this.sfx.play('fanfare');
      }
    }
    this.draw(left <= 0);
    if (left < -PARTY) this.end();
  }
  end() {
    if (!this.active) return;
    this.active = false; this.boomed = false; this.bursts = []; $('midnight').classList.add('hidden');
    if (this.forced) { this.forced = false; this.at = this.saved; } else { this.at = new Date(this.year + 1, 0, 1).getTime(); this.year += 1; }
    this.onEnd?.();
  }

  // 2D fireworks over everything
  draw(big) {
    const cv = $('mnCv'), c = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight, now = performance.now() / 1000;
    // a steady barrage whatever the frame rate: three a second after midnight, a teaser before
    if (now > (this.nextShot || 0)) {
      this.nextShot = now + (big ? 0.18 + Math.random() * 0.3 : 2.5 + Math.random() * 3);
      const hue = Math.random() * 360, n = 90;
      this.bursts.push({ t: now + 0.5, x: W * (0.1 + Math.random() * 0.8), y: H * (0.1 + Math.random() * 0.45), hue, p: Array.from({ length: n }, () => { const a = Math.random() * 6.283, v = (0.35 + Math.random() * 0.65) * H * 0.3; return [Math.cos(a) * v, Math.sin(a) * v, hue + (Math.random() < 0.3 ? 50 : 0)]; }) });
      this.sfx.play('firework'); if (big && Math.random() < 0.2) this.sfx.play('cheer', 1);
    }
    c.globalCompositeOperation = 'lighter';
    this.bursts = this.bursts.filter((b) => now - b.t < 2.2);
    for (const b of this.bursts) {
      const a = now - b.t;
      if (a < 0) { const k = 1 + a / 0.5; c.fillStyle = `hsl(${b.hue} 100% 80%)`; c.beginPath(); c.arc(b.x, H - (H - b.y) * k, 3, 0, 7); c.fill(); continue; }
      const k = 1 - Math.pow(1 - Math.min(1, a / 1.6), 3), f = Math.max(0, 1 - a / 2.2);
      for (const [vx, vy, h] of b.p) { c.fillStyle = `hsl(${h} 100% ${55 + 25 * f}% / ${f * (0.6 + 0.4 * Math.random())})`; c.beginPath(); c.arc(b.x + vx * k, b.y + vy * k + 60 * a * a, 1.2 + 2.6 * f, 0, 7); c.fill(); }
    }
    c.globalCompositeOperation = 'source-over';
  }
}
