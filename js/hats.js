// Toppers that sit on a marble (they don't roll with it). Shared by phones and the race
// screen. The 3D models are in js/host/hats3d.js and js/host/toppers.js; the pictures the
// phones show come from assets/toppers.webp, one square per topper in the order below. After
// adding one, open tools/topper-pictures.html to make a new picture sheet.
export const HAT_CATS = [
  ['hats', 'Hats and hair', '🎩'], ['party', 'Party', '🎉'], ['animals', 'Animals', '🐰'], ['food', 'Food and drink', '🍔'], ['aussie', 'Aussie', '🦘'], ['silly', 'Silly', '💩'],
];
export const HATS = [{ id: 'none', name: 'No topper', icon: '🚫' }];
const cat = (c, ...rows) => { for (const [id, icon, name] of rows) HATS.push({ id, name, icon, cat: c }); };
cat('hats',
  ['tophat', '🎩', 'Top hat'], ['crown', '👑', 'Crown'], ['cowboy', '🤠', 'Cowboy'], ['cap', '🧢', 'Cap'], ['beanie', '🧶', 'Beanie'], ['bucket', '🪣', 'Bucket hat'], ['wizard', '🧙', 'Wizard'], ['witch', '🧹', 'Witch'], ['pirate', '🏴‍☠️', 'Pirate'], ['viking', '🪓', 'Viking'],
  ['chef', '👨‍🍳', 'Chef'], ['santa', '🎅', 'Santa'], ['sombrero', '🪇', 'Sombrero'], ['propeller', '🚁', 'Propeller cap'], ['fedora', '🕵️', 'Fedora'], ['bowler', '🎩', 'Bowler'], ['boater', '🚣', 'Boater'], ['beret', '🎨', 'Beret'], ['fez', '🎩', 'Fez'], ['grad', '🎓', 'Graduate'],
  ['jester', '🃏', 'Jester'], ['captain', '⚓', 'Captain'], ['leprechaun', '🍀', 'Lucky hat'], ['detective', '🔎', 'Detective'], ['trapper', '🥶', 'Trapper'], ['hardhat', '👷', 'Hard hat'], ['police', '👮', 'Police'], ['firey', '🚒', 'Firey'], ['army', '🪖', 'Army'], ['knight', '⚔️', 'Knight'],
  ['gladiator', '🏛️', 'Gladiator'], ['samurai', '🥷', 'Samurai'], ['astronaut', '🧑‍🚀', 'Astronaut'], ['tiara', '💍', 'Tiara'], ['flowers', '🌸', 'Flower crown'], ['headphones', '🎧', 'Headphones'], ['sunnies', '😎', 'Sunnies'], ['goggles', '⛷️', 'Ski goggles'], ['snorkel', '🤿', 'Snorkel'],
  ['afro', '🦱', 'Afro'], ['mohawk', '🤘', 'Mohawk'], ['wig', '🌈', 'Rainbow wig'], ['halo', '😇', 'Halo']);
cat('party',
  ['party', '🥳', 'Party hat'], ['newyear', '🎊', 'The year'], ['hny', '🎆', 'Happy New Year'], ['midnight', '🕛', '12:00'], ['clock', '⏰', 'Midnight clock'], ['bubbly', '🍾', 'Bubbly'], ['flutes', '🥂', 'Cheers'], ['disco', '🪩', 'Disco ball'], ['sparklers', '🎇', 'Sparklers'], ['firework', '🎆', 'Firework'],
  ['rocket', '🚀', 'Sky rocket'], ['balloon', '🎈', 'Balloon'], ['balloons', '🎈', 'Balloon bunch'], ['bdaycake', '🎂', 'Party cake'], ['present', '🎁', 'Present'], ['popper', '🎉', 'Party popper'], ['glowsticks', '✨', 'Glow sticks'], ['mic', '🎤', 'Karaoke'], ['record', '💿', 'Record'], ['boombox', '📻', 'Boombox'],
  ['kiss', '💋', 'Midnight kiss'], ['trophy', '🏆', 'Trophy'], ['redcup', '🥤', 'Red cup'], ['pinata', '🪅', 'Piñata'], ['lantern', '🏮', 'Lantern']);
cat('animals',
  ['bunny', '🐰', 'Bunny ears'], ['catears', '🐱', 'Cat ears'], ['dogears', '🐶', 'Dog ears'], ['bearears', '🐻', 'Bear ears'], ['koalaears', '🐨', 'Koala ears'], ['foxears', '🦊', 'Fox ears'], ['pigears', '🐷', 'Pig'], ['unicorn', '🦄', 'Unicorn'], ['antlers', '🦌', 'Reindeer'], ['devil', '😈', 'Devil horns'],
  ['bee', '🐝', 'Antennae'], ['frogeyes', '🐸', 'Frog eyes'], ['rooster', '🐓', 'Rooster'], ['duck', '🦆', 'Rubber duck'], ['parrot', '🦜', 'Parrot'], ['shark', '🦈', 'Shark fin'], ['octopus', '🐙', 'Octopus'], ['crab', '🦀', 'Crab'], ['fish', '🐠', 'Fish'], ['turtle', '🐢', 'Turtle'],
  ['snail', '🐌', 'Snail'], ['butterfly', '🦋', 'Butterfly'], ['spider', '🕷️', 'Spider'], ['dino', '🦕', 'Dino spikes'], ['dragon', '🐉', 'Dragon horns'], ['wings', '🪽', 'Angel wings'], ['batwings', '🦇', 'Bat wings']);
cat('food',
  ['beer', '🍺', 'Beer'], ['cocktail', '🍹', 'Cocktail'], ['wine', '🍷', 'Wine'], ['coffee', '☕', 'Coffee'], ['burger', '🍔', 'Burger'], ['pizza', '🍕', 'Pizza'], ['hotdog', '🌭', 'Hot dog'], ['taco', '🌮', 'Taco'], ['sushi', '🍣', 'Sushi'], ['popcorn', '🍿', 'Popcorn'],
  ['donut', '🍩', 'Donut'], ['icecream', '🍦', 'Ice cream'], ['cupcake', '🧁', 'Cupcake'], ['lolly', '🍭', 'Lollipop'], ['pineapple', '🍍', 'Pineapple'], ['melon', '🍉', 'Watermelon'], ['banana', '🍌', 'Banana'], ['cherries', '🍒', 'Cherries'], ['avocado', '🥑', 'Avocado'], ['chilli', '🌶️', 'Chilli'],
  ['eggy', '🍳', 'Fried egg'], ['toast', '🍞', 'Toast'], ['mushroom', '🍄', 'Mushroom'], ['broccoli', '🥦', 'Broccoli']);
cat('aussie',
  ['corks', '🪰', 'Cork hat'], ['pie', '🥧', 'Meat pie'], ['snag', '🌭', 'Snag in bread'], ['lamington', '🍫', 'Lamington'], ['tinnie', '🥫', 'Tinnie'], ['goon', '🍷', 'Goon bag'], ['esky', '🧊', 'Esky'], ['bbq', '🔥', 'Barbie'], ['clothesline', '👕', 'Clothesline'], ['thongs', '🩴', 'Thongs'],
  ['stumps', '🏏', 'Stumps'], ['surfboard', '🏄', 'Surfboard'], ['windpump', '🌾', 'Windmill'], ['zinc', '🧴', 'Zinc and cap']);
cat('silly',
  ['poo', '💩', 'Poo'], ['plunger', '🪠', 'Plunger'], ['loo', '🧻', 'Loo roll'], ['cone', '🚧', 'Traffic cone'], ['lights', '🚦', 'Traffic lights'], ['arrow', '🏹', 'Arrow'], ['axe', '🪓', 'Axe'], ['tap', '🚰', 'Tap'], ['bulb', '💡', 'Bright idea'], ['brolly', '⛱️', 'Umbrella'],
  ['cactus', '🌵', 'Cactus'], ['sprout', '🌱', 'Sprout'], ['fire', '🔥', 'On fire'], ['bomb', '💣', 'Bomb'], ['ufo', '🛸', 'UFO'], ['raincloud', '⛈️', 'Storm cloud'], ['rainbow', '🌈', 'Rainbow'], ['sunny', '☀️', 'Sunshine'], ['moony', '🌙', 'Moon'], ['tornado', '🌪️', 'Tornado'],
  ['volcano', '🌋', 'Volcano'], ['vape', '💨', 'Vape'], ['cash', '💵', 'Cash'], ['gem', '💎', 'Gem'], ['bullion', '🪙', 'Gold bars'], ['heart', '❤️', 'Heart'], ['star', '⭐', 'Star'], ['question', '❓', 'Question'], ['exclaim', '❗', 'Alert'], ['skull', '💀', 'Skull'],
  ['ghost', '👻', 'Ghost'], ['tomb', '🪦', 'Tombstone'], ['brain', '🧠', 'Big brain'], ['eyestalks', '👀', 'Eye stalks'], ['robot', '🤖', 'Robot aerial'], ['dish', '📡', 'Satellite dish'], ['telly', '📺', 'Telly'], ['lavalamp', '🫠', 'Lava lamp'], ['candle', '🕯️', 'Candle'], ['crystal', '🔮', 'Crystal ball'],
  ['hourglass', '⏳', 'Hourglass'], ['dice', '🎲', 'Dice'], ['magnet', '🧲', 'Magnet'], ['windup', '🗝️', 'Wind-up key'], ['pinwheel', '🎡', 'Pinwheel'], ['sandcastle', '🏖️', 'Sandcastle']);
export const HAT_IDS = HATS.map((h) => h.id);
// where a topper sits on the picture sheet
export const SHEET = { url: 'assets/toppers.webp', cols: 12, get rows() { return Math.ceil((HATS.length - 1) / 12); } };
export function hatStyle(id) { const i = HAT_IDS.indexOf(id) - 1; if (i < 0) return ''; const c = i % SHEET.cols, r = Math.floor(i / SHEET.cols); return `background-image:url(${SHEET.url}?n=${HATS.length});background-size:${SHEET.cols * 100}% ${SHEET.rows * 100}%;background-position:${(c / (SHEET.cols - 1)) * 100}% ${SHEET.rows > 1 ? (r / (SHEET.rows - 1)) * 100 : 0}%`; }
