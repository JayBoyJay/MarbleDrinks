// Every fifth race has a twist. Each one comes round once before any repeats.
export const EVERY = 5;
export const GOLDEN = 200;
export const SPECIALS = [
  { id: 'double', name: 'Double Coins', icon: '💰', desc: 'Every prize and mini-game pays double', betting: true },
  { id: 'flip', name: 'Last Place Wins', icon: '🙃', desc: 'The slowest marble home wins. The fastest one drinks' },
  { id: 'sale', name: 'Half-Price Shop', icon: '🏷️', desc: 'Everything in the shop is half price until the finish', betting: true },
  { id: 'boosts', name: 'Boost Bonanza', icon: '⚡', desc: 'Six boosts each instead of three' },
  { id: 'golden', name: 'Golden Marble', icon: '🌟', desc: `One backed marble is secretly worth ${GOLDEN} coins. We find out which at the finish`, betting: true },
];
let bag = [];
export function nextSpecial(betting) {
  const fits = (s) => betting || !s.betting;
  if (!bag.some(fits)) bag = [...SPECIALS].sort(() => Math.random() - 0.5);
  const i = bag.findIndex(fits); return bag.splice(i, 1)[0];
}
