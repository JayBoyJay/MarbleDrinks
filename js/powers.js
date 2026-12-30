// Power-ups, shared by the race screen and the phones.
// Marbles grab one by rolling through a vape pickup; the power is picked at
// random, weighted by race position (the further back, the nastier the power).
// A marble holds one power at a time: grabbing a new one replaces it.

export const POWERS = {
  turbo:      { name: 'Turbo',          icon: '🚀', color: '#ff7a1a', desc: 'Huge burst of speed' },
  ghost:      { name: 'Ghost',          icon: '👻', color: '#c9d6ff', desc: 'Pass through marbles and pegs for 3s' },
  magnet:     { name: 'Magnet',         icon: '🧲', color: '#ff3355', desc: 'Get dragged toward the marble ahead' },
  shield:     { name: 'Shield',         icon: '🛡️', color: '#3de1ff', desc: 'Blocks the next attack and slow patches' },
  sandbomb:   { name: 'Sand Bomb',      icon: '💣', color: '#e3b56b', desc: 'Dump a slow patch on the track behind you' },
  bonk:       { name: 'Bonk',           icon: '🥊', color: '#ff5a5a', desc: 'Knock the marble ahead into the wall' },
  freeze:     { name: 'Freeze',         icon: '🧊', color: '#7fd8ff', desc: 'Freezes the race leader for 2s' },
  swap:       { name: 'Swap',           icon: '🔄', color: '#b06bff', desc: 'Trade places with a random marble ahead' },
  scramble:   { name: 'Steer Scramble', icon: '🌀', color: '#5cff9d', desc: "Flips everyone else's tilt steering for 5s" },
  banana:     { name: 'Banana Drop',    icon: '🍌', color: '#ffe14d', desc: 'Drop three slippery peels behind you' },
  spring:     { name: 'Super Spring',   icon: '🦘', color: '#3ddc84', desc: 'One enormous leap forward' },
  oil:        { name: 'Oil Slick',      icon: '🛢️', color: '#6f7a8c', desc: 'Spill oil behind you. Whoever hits it slides all over' },
  bubble:     { name: 'Bubble',         icon: '🫧', color: '#ff9fe0', desc: 'Float over the hazards for 4s' },
  slip:       { name: 'Slipstream',     icon: '💨', color: '#57c7ff', desc: 'Tuck in behind the marble ahead, then slingshot past' },
  wind:       { name: 'Second Wind',    icon: '🔋', color: '#5cff9d', desc: 'One extra boost' },
  grip:       { name: 'Super Grip',     icon: '🧗', color: '#ff9a3d', desc: 'Slow patches, ice, wind and magnets do nothing for 6s' },
  shrink:     { name: 'Shrink',         icon: '🐜', color: '#c58bff', desc: 'Tiny and nippy for 6s. Slip through the gaps' },
  shock:      { name: 'Shockwave',      icon: '💥', color: '#ff6b3d', desc: 'Blast every marble near you out of the way' },
  glue:       { name: 'Glue Blob',      icon: '🍯', color: '#e0b13d', desc: 'The marble in front of you gets stuck fast' },
  // the good stuff: only ever sold in the shop
  anchor:     { name: 'Anchor',         icon: '⚓', color: '#6f8fb8', desc: 'Chain an anchor to the marble ahead. They crawl for 5s' },
  mirror:     { name: 'Mirror Shield',  icon: '🪞', color: '#d5e4f5', desc: 'The next attack on you hits whoever sent it instead' },
  missile:    { name: 'Homing Missile', icon: '🧨', color: '#ff4a3d', desc: 'Hunts down the leader and blasts them backwards' },
  giant:      { name: 'Giant',          icon: '🗿', color: '#c58b5a', desc: 'Huge and heavy for 8s. Shove everyone, ignore hazards' },
  star:       { name: 'Star Power',     icon: '⭐', color: '#ffd23f', desc: 'Faster and untouchable for 7s' },
  lightning:  { name: 'Lightning',      icon: '⚡', color: '#ffe95c', desc: 'Stun and shrink everyone ahead of you' },
  rocket:     { name: 'Rocket Ride',    icon: '🎆', color: '#ff5a3d', desc: 'Fly 50 metres over the top of everything' },
  reel:       { name: 'Reel Them In',   icon: '🎣', color: '#3dc8ff', desc: 'Drag everyone just ahead back to you' },
  timestop:   { name: 'Time Stop',      icon: '⏱️', color: '#9fe8ff', desc: 'Everyone else freezes for nearly 3s' },
  crown:      { name: 'Crown Snatch',   icon: '👑', color: '#ffb800', desc: 'Swap places with the leader. Not on the home straight' },
};

// Too strong for a lucky vape. In betting mode these are only sold in the shop.
// (Racing mode has no shop, so freeze and swap still turn up in vapes there.)
export const SHOP_ONLY = ['freeze', 'anchor', 'mirror', 'missile', 'giant', 'swap', 'star', 'lightning', 'rocket', 'reel', 'timestop', 'crown'];

// weight of each power for a marble at race position p (0 = leader, 1 = last)
export function powerWeights(p, tilt) {
  return {
    turbo: 1 + 2 * p,
    ghost: 1,
    magnet: 0.5 + 1.5 * p,
    shield: 1.6 - 1.1 * p,
    sandbomb: 1.6 - 1.1 * p,
    bonk: 0.5 + 1.5 * p,
    freeze: 0.3 + 1.7 * p,
    swap: 3 * p * p,
    scramble: tilt ? 0.5 + p : 0,
    banana: 1.5 - 0.9 * p,
    spring: 0.8 + 0.8 * p,
    oil: 1.5 - 0.9 * p,
    bubble: 0.9,
    slip: 0.6 + 1.3 * p,
    wind: 0.9,
    grip: 0.7,
    shrink: 0.7,
    shock: 1,
    glue: 0.5 + 1.2 * p,
    // racing mode only: these are shop stock in betting mode
    anchor: 0.3 + 0.8 * p,
    missile: 0.8 * p,
  };
}

export function rollPower(p, tilt, rand = Math.random, shop = false) {
  const w = powerWeights(p, tilt);
  if (shop) for (const k of SHOP_ONLY) delete w[k];
  let total = 0; for (const k in w) total += w[k];
  let x = rand() * total;
  for (const k in w) { x -= w[k]; if (x <= 0) return k; }
  return 'turbo';
}

// What each power-up costs in the phone shop (betting mode), in coins.
export const PRICES = {
  spring: 30, banana: 35, wind: 35, grip: 35, shrink: 35, oil: 40, shield: 40, slip: 45, bubble: 45, sandbomb: 45, magnet: 50, ghost: 50, shock: 50, glue: 55, turbo: 60, bonk: 70, scramble: 90,
  freeze: 75, anchor: 80, mirror: 90, missile: 140, giant: 120, swap: 130, star: 150, lightning: 150, timestop: 170, reel: 180, rocket: 190, crown: 240,
};
// Trails for the marble you're backing. Buy one once and it's yours for the night.
export const TRAILS = {
  sparks:   { name: 'Sparks',   icon: '✨', color: '#ffb02e', price: 60 },
  bubbles:  { name: 'Bubbles',  icon: '🫧', color: '#6fd3ff', price: 60 },
  stars:    { name: 'Stardust', icon: '🌟', color: '#ff8fd0', price: 90 },
  confetti: { name: 'Confetti', icon: '🎊', color: '#5cff9d', price: 90 },
  fire:     { name: 'Fire',     icon: '🔥', color: '#ff5a1f', price: 120 },
  rainbow:  { name: 'Rainbow',  icon: '🌈', color: '#b06bff', price: 160 },
};
// What you can send floating up the TV.
export const REACTIONS = ['😂', '🔥', '😱', '👏', '🍺', '💀', '🎉'];
// Side bets: stakes on offer, and the most one bet can pay.
export const BET = { stakes: [10, 25, 50], max: 500, slips: 4 };
// Coins for one passed mini-game, before the winner's bonus.
export const GAME_PAY = 10;
// Win with a marble and you earn faster whenever you back that marble: after 0, 1, 2… wins.
export const LOYALTY = [1, 1.5, 2, 2.5, 3];
// Real drinks earn coins once somebody else says they saw it. `wait` is seconds between them.
export const DRINKS = {
  sip: { name: 'Sip', icon: '🥃', coins: 25, wait: 45 },
  skull: { name: 'Skull', icon: '🍺', coins: 120, wait: 600 },
};
