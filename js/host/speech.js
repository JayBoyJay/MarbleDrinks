// Making speech sound like race commentary. Kitten TTS 2 has no speed setting, so the game does it:
// trim the silence, close up the gaps between sentences, then play it quicker without
// raising the pitch (WSOLA: slide short overlapping slices closer together, each lined up with
// the wave before it).

// most: the longest this line could reasonably take, in seconds. The model sometimes doesn't know when to stop.
export function tighten(x, rate, { gap = 0.12, most = Infinity } = {}) {
  const F = Math.round(rate * 0.01), n = Math.floor(x.length / F); if (n < 4) return x;
  const loud = new Float32Array(n); let peak = 0;
  for (let i = 0; i < n; i++) { let e = 0; for (let j = i * F, z = j + F; j < z; j++) e += x[j] * x[j]; loud[i] = Math.sqrt(e / F); if (loud[i] > peak) peak = loud[i]; }
  if (peak < 1e-4) return x;
  const floor = Math.max(0.0015, peak * 0.035), on = (i) => loud[i] > floor; let first = 0, last = n - 1; while (first < n && !on(first)) first++; while (last > first && !on(last)) last--;
  // the stretches worth keeping, with a little air either side
  const keep = [], air = 3, G = Math.max(2, Math.round(gap * 100)); let from = Math.max(0, first - 2), quiet = 0;
  for (let i = first; i <= last; i++) {
    if (on(i)) { if (quiet > G) { const a = i - quiet; keep.push([from, a + Math.max(air, G - air)]); from = i - Math.min(air, G - 1); } quiet = 0; } else quiet++;
  }
  keep.push([from, Math.min(n, last + 7)]);
  const fade = Math.round(rate * 0.004), room = keep.reduce((t, [a, b]) => t + (b - a) * F, 0), out = new Float32Array(room); let at = 0;
  for (const [a, b] of keep) { const s = a * F, e = Math.min(x.length, b * F), len = e - s; for (let j = 0; j < len; j++) out[at + j] = x[s + j] * Math.min(1, (j + 1) / fade, (len - j) / fade); at += len; }
  let end = at; const cap = Math.round(most * rate);
  if (end > cap) { // stop at the quietest moment just before the limit
    const lo = Math.floor(cap * 0.8 / F), hi = Math.floor(cap / F); let best = hi, least = Infinity; for (let i = lo; i < hi; i++) { let e = 0; for (let j = i * F; j < (i + 1) * F; j++) e += out[j] * out[j]; if (e < least) { least = e; best = i; } }
    end = best * F; const f = Math.round(rate * 0.05); for (let j = 0; j < f && j < end; j++) out[end - 1 - j] *= j / f;
  }
  return out.subarray(0, end);
}

export function faster(x, rate, k) {
  if (!(Math.abs(k - 1) > 0.015) || x.length < rate * 0.12) return x;
  const H = Math.round(rate * 0.014), N = H * 2, S = Math.round(rate * 0.009), step = Math.max(1, Math.round(rate / 12000)), pad = new Float32Array(x.length + N + S * 2 + H); pad.set(x, 0);
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const frames = Math.ceil(x.length / k / H), out = new Float32Array(frames * H + N);
  // how well the slice at p carries on from the one at q
  const match = (p, q, st) => { let c = 0, e = 1e-9; for (let j = 0; j < N; j += st) { const v = pad[p + j]; c += v * pad[q + j]; e += v * v; } return c / Math.sqrt(e); };
  let prev = -1;
  for (let f = 0; f < frames; f++) {
    const want = Math.min(x.length, Math.round(f * H * k)); let p = want;
    if (prev >= 0) {
      const q = prev + H; let best = -Infinity; const lo = Math.max(0, want - S), hi = want + S;
      for (let c = lo; c <= hi; c += step * 2) { const m = match(c, q, step * 2); if (m > best) { best = m; p = c; } }
      const mid = p; best = -Infinity; for (let c = Math.max(0, mid - step * 2); c <= mid + step * 2; c++) { const m = match(c, q, step * 2); if (m > best) { best = m; p = c; } }
    }
    const o = f * H; for (let j = 0; j < N; j++) out[o + j] += pad[p + j] * (f === 0 && j < H ? 1 : win[j]); prev = p;
  }
  return out.subarray(0, Math.min(out.length, Math.ceil(x.length / k)));
}

// A bit of commentary box: less rumble, more bite, evened out so the shouty bits and the quiet
// bits both carry over a room, and the two of them sat either side of the microphone.
let desk = null;
export function output(ctx, speaker) {
  if (desk?.ctx !== ctx) {
    const low = ctx.createBiquadFilter(), bite = ctx.createBiquadFilter(), even = ctx.createDynamicsCompressor(), out = ctx.createGain();
    low.type = 'highpass'; low.frequency.value = 95; bite.type = 'peaking'; bite.frequency.value = 2900; bite.Q.value = 0.8; bite.gain.value = 3.5;
    even.threshold.value = -24; even.knee.value = 10; even.ratio.value = 4; even.attack.value = 0.004; even.release.value = 0.16; out.gain.value = 1.15;
    low.connect(bite).connect(even).connect(out).connect(ctx.destination);
    desk = { ctx, seats: [-0.14, 0.14].map((p) => { if (!ctx.createStereoPanner) return low; const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(low); return s; }) };
  }
  return desk.seats[speaker] || desk.seats[0];
}
