// Side-bet odds. How likely is each marble to win, or each player to come last,
// from how far back they are and how much track is left? The spreads were fitted
// to a few hundred simulated races, so the prices are fair minus a small cut.
const CUT = 0.9, MIN = 1.2, MAX = 20;
const price = (p) => { const x = Math.max(MIN, Math.min(MAX, CUT / Math.max(p, 1e-6))); return x >= 5 ? Math.round(x) : Math.round(x * 10) / 10; };
function odds(back, scale) {
  const w = back.map((g) => Math.exp(g / scale)), sum = w.reduce((a, b) => a + b, 0) || 1;
  return w.map((x) => price(x / sum));
}
// back: metres behind the leader; left: metres the leader still has to go
export const winOdds = (back, left) => odds(back.map((g) => -g), 5 + 0.9 * Math.sqrt(Math.max(0, left)));
export const lastOdds = (back, left) => odds(back, 2 + 1.5 * Math.sqrt(Math.max(0, left)));
