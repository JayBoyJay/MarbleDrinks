// What the booth says. Speaker 0 calls the race, speaker 1 is the co-commentator.
//
// Written to be said out loud: half sentences, contractions, names first. {a}, {b} and so on
// are filled in from the race; {me} and {mate} are the two commentators, named after their voices.
// Delivery marks (see delivery.js) are for voices that can act: one [mood] at the start of a
// line, <laugh>, <gasp> and friends where they happen, and (((this))) for a word to lean on.
// Captions and simpler voices get the line without them.
//
// Each kind: { s: who says it, e: energy 0..1 (how fast), m: the usual mood, v: variants }.
// A variant is a line, or a list of [speaker, line] for a little exchange.
export const LINES = {
  // ---------- before the race ----------
  welcome: { s: 0, e: 0.6, v: [
    [[0, '[joyful] Hello, hello, and welcome to {track}! {me} here, with {mate} beside me.'], [1, "[joyful] {n} marbles tonight, and one of this lot is going home (((very))) thirsty."]],
    [[0, "[excited] It's race time! {n} marbles, one winner, and this is {track}."], [1, '<laugh> And one loser. With a drink in their hand.']],
    [[0, "[joyful] Right then, {track}. {mate}, how are we feeling?"], [1, "<laugh> Better than whoever's coming last, {mate}."]],
    [[0, "[excited] Grab your phones, grab your drinks. {n} marbles on the grid at {track}!"], [1, "Maybe don't spill either of them."]],
    [[0, "[excited] Here we go again! {track}, {n} marbles, no excuses."], [1, "Oh, there'll be excuses, {mate}. There are (((always))) excuses."]],
    [[0, "[joyful] {me} and {mate} back with you, and it's {track} up next."], [1, "I've had a look at this field. <scoff> I wouldn't bet my house on any of them."]],
  ] },
  welcomeTally: { s: 1, e: 0.5, m: 'joyful', v: [
    "{tallyLeader} is top of the table. So, you know, everybody get {tallyLeader}.",
    '{thirsty} has had {thirstyDrinks} drinks already. <laugh> Pace yourself, {thirsty}!',
    "Race {raceNo}, and {tallyLeader} is still the one to catch.",
    "[contemplative] {tallyLeader} looks calm. (((Too))) calm, if you ask me.",
    "Somebody get {thirsty} a glass of water. That's {thirstyDrinks} drinks now.",
  ] },
  grid: { s: 0, e: 0.6, m: 'nervous', v: ["They're on the line. Here we go.", 'Any second now. Watch those gates.', "Ooh, I love this bit. Quiet now.", 'Phones ready? Fingers off the snacks.', "This is it. Don't blink."] },
  go: { s: 0, e: 1, m: 'excited', v: ["And they're off! Away they go!", "Gates are down, and we are racing!", "Go, go, go! They're away!", "And we're off! Look at them all go!", "They're away! Clean start, and it's (((tight)))!"] },

  // ---------- the running order ----------
  lead: { s: 0, e: 0.9, m: 'excited', v: [
    '{a} hits the front!', "Oh, here comes {a}, and that's the lead!", '{a} goes past {b}! New leader!', "And it's {a}! {a} in front now!", "{b} had it, {a} wants it, and {a} takes it!",
    'Look at {a} go! Straight to the front!', "Change at the top! It's {a}!", "{a} finds a gap, and that's the lead!", "No, hang on, it's {a} now! {a} leads!", "{a} down the inside of {b}! Lovely!", "Goodbye {b}, hello {a}!",
  ] },
  leadHuman: { s: 0, e: 0.95, m: 'excited', v: [
    '{a} takes it off {b}! Oh, that is (((personal)))!', "Oh, {b} won't like that! {a} goes through!", "<gasp> {a} does {b} for the lead!", "{a} and {b}, side by side, and it's {a}!", "Straight past {b}! {a} didn't even wave!",
    "{a} mugs {b} for the lead! There'll be words about that later.", "{b} blinked! {a}'s gone!", "Right in front of everyone! {a} robs {b}!",
  ] },
  last: { s: 1, e: 0.6, m: 'joyful', v: [
    "Uh oh. {a}'s dropped to the back.", "{a}, mate, you're last. I'm just saying.", "[joyful] And that's {a} at the back. <giggle> Somebody get a glass.", "{a} is last. That's a drink as it stands.", "Oh, {a}. <sigh> That's not where you want to be.",
    "<um> has anyone told {a} it's a race?", "{a}'s going backwards. I can hear the fridge opening.", "Last place, {a}. Get thirsty.", "[surprised] Hang on, {a}'s at the back? When did that happen?",
  ] },
  escape: { s: 1, e: 0.7, v: [
    "{b} gets out of last! Which means, <laugh> hello, {a}!", "Oh, {b} is off the hook, and {a} is right on it.", "[joyful] {b} wriggles free! Sorry, {a}, that's you now.", "And they've swapped at the back. {a}, it's your round.",
  ] },
  toGo: { s: 0, e: 0.8, m: 'excited', v: ["{dist} metres to go, and it's {lead}!", "{dist} to go! Can anybody catch {lead}?", "{lead} still leads, {dist} metres left!", "We're down to {dist} metres! {lead} in front!", "{dist} metres! {lead} is hanging on!"] },
  homeStraight: { s: 0, e: 1, m: 'excited', v: ["Here comes {lead}! Down the home straight!", "It's {lead} on the home straight! Come on!", "{lead} can see the line! Hold on, {lead}!", "Home straight! {lead} leads, and here they all come!", "This is it! {lead}, all the way to the line!"] },
  comeback: { s: 1, e: 0.85, m: 'surprised', v: ["Hold on, where did {a} come from? Up to {pos}!", "{a} was dead last! {a} is {pos}! What?", "<gasp> {a}'s up to {pos}! That was a drink a minute ago!", "Don't look now, but {a}'s in {pos}!"] },
  section: { s: 0, e: 0.6, m: 'excited', v: ["{label} next, and it's {a} first in.", "Here's {label}. {a} leads them through.", '{a} first to {label}. Careful now.', "Right, {label}. This is where it gets silly.", "Into {label} they go, {a} in front.", "{label} coming up. Anything can happen here.", "[nervous] Ooh, {label}. I don't like this bit."] },

  // ---------- the finish ----------
  win: { s: 0, e: 1, m: 'excited', v: ["{a} wins it! {a} (((wins))) it!", "It's {a}! {a} takes the race!", "Yes! {a} gets there! What a run!", "And that's the line! {a} is your winner!", "{a}! {a}! {a} has done it!", "Nobody's catching that! {a} wins!", "{a} wins at {track}! Get in!"] },
  photo: { s: 0, e: 1, m: 'surprised', v: ["<gasp> Oh, that's close! {a}, just, from {b}!", "Did you see that? {a} by a whisker from {b}!", "You could not split them! It's {a}! Sorry, {b}!", "Photo finish! {a} pips {b} right on the line!", "By a coat of paint! {a} over {b}!"] },
  clear: { s: 0, e: 0.6, m: 'joyful', v: ["And finally, {a} gets home second. That was a (((long))) wait.", "{a} comes in second, miles back.", "Here's {a} for second. No rush, take your time."] },
  podium: { s: 0, e: 0.65, m: 'joyful', v: ['{a} gets {nth}.', "{a}'s home, that's {nth}.", "And it's {a} for {nth}. Not bad at all.", "{nth} place, {a}. Safe and dry.", "{a} grabs {nth}."] },
  lastHome: { s: 1, e: 0.7, m: 'joyful', v: ["And here's {a}. <laugh> Last! Drink up!", "Oh, bless. {a}'s last home. You know the rules.", "{a}, we were about to send someone out to look for you.", "Last across the line, {a}. <giggle> Cheers!", "And {a} brings up the rear. Bottoms up, {a}!", "There you are, {a}! Your drink's getting warm."] },
  damage: { s: 1, e: 0.6, m: 'joyful', v: ["Right, who's drinking? {list}.", "Okay, here's the bill. {list}.", "[joyful] And the damage is, {list}. Cheers!", "Glasses up. {list}."] },
  podiumTop: { s: 0, e: 0.85, m: 'joyful', v: ["Your winner, {a}! Make some noise!", "Top step, and it's {a}! Give it up!", "Take a bow, {a}!", "There's your champion. {a}, everybody!"] },
  replay: { s: 1, e: 0.55, v: ["Let's have another look at that.", "Oh, we've got to see that again.", "Roll it back. Watch this.", "Here it is again, nice and slow.", "[contemplative] See, from this side it's even worse."] },

  // ---------- quiet moments ----------
  filler: { s: 1, e: 0.45, v: [
    "{lead}'s got {gap} on {second}. That's not a lot, {mate}.", "{second}'s having a good look at {lead}. I don't think {lead}'s noticed.", "I'll be honest, {mate}, I had money on {last}.", "{last}'s still back there. Lovely day for a stroll.",
    "[contemplative] {lead} makes it look easy. It's (((really))) not.", "You can feel it, can't you? Something's about to go wrong.", "Come on, {second}! Do something!", "{gap} between {lead} and {second}. I've seen bigger leads thrown away.",
    "Anyone checked on {last}? No? Fair enough.", "<laugh> I've just seen {last}'s face. Priceless.", "This is good, this. This is really good.", "Are you nervous, {mate}? I'm nervous.", "If {lead} wins this, we'll never hear the end of it.", "Quiet out there. (((Too))) quiet.",
    "{second} needs a power-up, or a miracle.", "I tell you what, {lead} has done this before.",
    [[1, "Who've you got, {mate}?"], [0, "I'm neutral. <pause> But come on, {second}!"]],
    [[1, "[contemplative] Do you think {last} knows we can see them?"], [0, "<laugh> I don't think {last} knows it's started."]],
    [[0, "{lead} by {gap}. What do you reckon?"], [1, "I reckon {second}'s about to do something daft."]],
  ] },
  holding: { s: 1, e: 0.5, v: ["{a}'s got the {power}, and {a}'s not used it. Hmm.", "Somebody's getting that {power} from {a}. Who's it going to be?", "[nervous] {a}'s still sitting on that {power}. I don't trust it.", "Use it, {a}! What are you saving the {power} for?", "Keep an eye on {a}. That {power}'s burning a hole."] },
  pickup: { s: 1, e: 0.6, m: 'surprised', v: ["{a} has a puff, and that's the {power}. Ooh.", "Cloud of smoke, and {a} comes out with the {power}!", "{a}'s got the {power}. Look out, everybody.", "That's the {power} for {a}. <laugh> Oh no.", "{a} picks up the {power}. This'll end well.", "Ooh, {a}'s got something. It's the {power}!", "Straight through the smoke, and it's the {power} for {a}.", "{a}'s been shopping. One {power}, please.", "What's {a} got? The {power}! Nice.", "Don't upset {a}. That's the {power}."] },
  claimed: { s: 1, e: 0.65, m: 'surprised', v: ["Late money! {who} jumps on {a}!", "Oh, {who}'s in! And {who}'s picked {a}. Brave.", "[joyful] {who} joins the party, and it's {a}!"] },

  // ---------- things that happen out there ----------
  jump: { s: 0, e: 0.8, m: 'excited', v: ["Oh, {a} gets some air there!", "Up goes {a}! Look at that!", "{a} is (((flying)))!", "Big jump from {a}! Stick the landing!", "Whoa, {a}! That's a long way up!"] },
  clash: { s: 0, e: 0.8, m: 'surprised', v: ["Ooh, {a} and {b} come together!", "Oh, that's a bang! {a} into {b}!", "{a} gives {b} a shove! Play on!", "{a}, {b}, elbows out!", "Crunch! {a} and {b}, no love lost there!"] },
  boost: { s: 0, e: 0.8, m: 'excited', v: ["{a} hits the boost! Go on!", "Here goes {a}, foot down!", "Boost from {a}! Where'd that come from?", "And {a} is motoring now!"] },
  blocked: { s: 0, e: 0.9, m: 'surprised', v: ["Oh, but the shield's up! {a} is fine!", "Nope! {a} saw that coming! Blocked!", "Straight off {a}'s shield! Unlucky!"] },
  portal: { s: 0, e: 0.9, m: 'surprised', v: ["Whoa, where's {a} gone? Oh, there!", "{a} takes the portal! Is that even legal?", "In one end, out the other! {a} jumps the queue!"] },
  tramp: { s: 0, e: 0.8, m: 'joyful', v: ["Boing! Up goes {a}!", "{a}'s on the trampoline! Wheee!", "Oh, that's a big bounce for {a}!"] },
  pipeFast: { s: 0, e: 0.95, m: 'excited', v: ["{a} got the fast pipe! Gone! Bye!", "Oh, lucky {a}! Out like a rocket!", "That's the good pipe! {a}'s flying!"] },
  pipeSlow: { s: 1, e: 0.55, v: ["{a}'s got the slow pipe. <sigh> Put the kettle on.", "Oh, {a}. That's the scenic route.", "Slow pipe for {a}. Any minute now. <pause> Any minute."] },
  pipeBack: { s: 1, e: 0.9, v: ["<laugh> It's spat {a} out the wrong end!", "No! {a}'s come out where they went in! <laugh>", "[surprised] {a}'s going (((backwards)))! Oh, that's cruel!"] },
  cannon: { s: 0, e: 0.95, m: 'excited', v: ["Boom! There goes {a}!", "{a}'s in the cannon, and {a}'s out of the cannon!", "Fire! Look at {a} go!"] },
  squash: { s: 0, e: 0.95, m: 'surprised', v: ["Oh! {a}'s been flattened!", "<gasp> Splat! {a} is a pancake!", "Watch out, {a}! Oh. Too late.", "That stomper's got {a}! Ouch!"] },
  cup: { s: 1, e: 0.8, m: 'joyful', v: ["Plop! {a}'s in the cup! That's a sip!", "<laugh> {a}'s landed in a drink! So have one!", "In the cup! That's a sip for {a}, no arguing!"] },
  whirl: { s: 0, e: 0.7, m: 'surprised', v: ["Round and round goes {a}. I feel sick.", "{a}'s in the whirlpool! Who comes out first?", "Into the whirlpool! Hold your breath, {a}!"] },
  fling: { s: 0, e: 0.8, m: 'excited', v: ["The DJ flings {a} off the deck!", "Round it goes, and {a} is launched!", "{a} gets dropped like the bass!"] },
  wreck: { s: 0, e: 0.9, m: 'surprised', v: ["Bang! The wrecking ball gets {a}!", "Oh, {a} never saw that coming!", "{a}, look up! Oh, that's going to hurt!"] },
  geyser: { s: 0, e: 0.8, m: 'surprised', v: ["Whoosh! Up goes {a}, steam everywhere!", "Oh, right underneath {a}! That's hot!", "There she blows, and there goes {a}!"] },
  fall: { s: 0, e: 0.9, m: 'surprised', v: ["Trapdoor! Bye, {a}!", "<gasp> The floor's gone! {a}'s gone with it!", "And {a} just, vanishes. Down the hole!"] },
  luckyGood: { s: 0, e: 0.8, m: 'joyful', v: ["{a} picks the lucky gate! Of course they do!", "Oh, that's the good gate! Nice one, {a}!"] },
  luckyBad: { s: 1, e: 0.65, v: ["Wrong gate, {a}. <scoff> Unlucky.", "Oh, {a} chose (((badly))).", "Three gates, {a}, and you picked that one."] },
  zap: { s: 0, e: 0.9, m: 'surprised', v: ["Zap! {a}'s been hit by lightning!", "Oh! Straight on the head! {a}'s fried!", "Lightning gets {a}! That's a shock!"] },
  slip: { s: 0, e: 0.8, m: 'surprised', v: ["{a}'s on the banana skin! Whoops!", "Oh, the oldest trick in the book! {a} spins!", "Whoa, whoa, whoa! {a}'s lost it!"] },
  splash: { s: 0, e: 0.7, m: 'surprised', v: ["Splash! {a}'s in the water!", "{a} goes in the drink! Not that kind.", "Oh, {a}'s soaked!"] },
  sling: { s: 0, e: 0.85, m: 'excited', v: ["Twang! And {a} is away!", "Pull it back, and there goes {a}!", "{a} out of the slingshot! That's quick!"] },
  missileHit: { s: 0, e: 1, m: 'surprised', v: ["Direct hit! {a}'s been blown up!", "Boom! It got {a}! Oh, that is (((brutal)))!", "It's found {a}! Right on the button!"] },
  missileMiss: { s: 0, e: 0.95, m: 'excited', v: ["{a} jumps it! Oh, that's (((brilliant)))!", "It's missed! {a} hopped right over it!", "How did {a} dodge that? Wow!"] },
  mirrored: { s: 0, e: 1, m: 'surprised', v: ["No way! {a} sends it straight back to {b}!", "Off the mirror! That's {b}'s problem now!", "Return to sender! Sorry, {b}!"] },
  oiled: { s: 0, e: 0.8, m: 'surprised', v: ["{a}'s found the oil! Off they slide!", "Oh, {a}'s all over the place!", "No grip at all! {a}'s just a passenger!"] },
  bribed: { s: 1, e: 0.7, v: ["Hang on, did {who} just take a bribe? <laugh> {who} did!", "Well, well. {who} can be bought.", "[contemplative] I saw that, {who}. We (((all))) saw that.", "Money talks, and {who} was listening."] },
  goldenIs: { s: 0, e: 0.9, m: 'excited', v: ["And the golden marble was, <pause> {a}! {who} cleans up!", "It was {a} all along! {who}'s rich!"] },
  sidebet: { s: 1, e: 0.8, m: 'joyful', v: ["{who} had money on that! (((Big))) money!", "Somebody's happy. {who} just cleaned up!", "Drinks are on {who}, by the look of it!"] },
  flipLead: { s: 1, e: 0.7, v: ["{a}'s in front. Which tonight is, <laugh> terrible.", "Slow down, {a}! You don't (((want))) to win this one!", "Oh no. {a}'s leading. Hit the brakes!"] },
  flipFirst: { s: 0, e: 0.95, m: 'surprised', v: ["{a}'s home first! <laugh> And that's the wrong end!", "Oh, {a}! Too quick! Far too quick!"] },

  // ---------- special races ----------
  special_double: { s: 0, e: 0.8, v: [[[0, "[excited] Listen up, this one's special. Double coins!"], [1, "[joyful] Ooh. Now I'm interested."]]] },
  special_flip: { s: 0, e: 0.8, v: [[[0, "[excited] Forget everything you know. This time, last place (((wins)))!"], [1, "<laugh> Finally. A race for people like me."]]] },
  special_sale: { s: 1, e: 0.75, m: 'excited', v: ["Half price in the shop! Everything must go!"] },
  special_boosts: { s: 0, e: 0.8, m: 'excited', v: ["Boost bonanza! Six boosts each! Hold on to something!"] },
  special_golden: { s: 0, e: 0.7, v: [[[0, "[contemplative] One of these marbles is made of solid gold."], [1, "And we're not telling you which. <giggle>"]]] },

  // ---------- where we are ----------
  world_moon: { s: 1, e: 0.5, v: ["Low gravity up here. If you jump, you might not come back.", "One small roll for a marble, {mate}."] },
  world_castle: { s: 1, e: 0.5, v: ["Lovely old place, this. Don't fall in the moat.", "Ooh, a castle. Very fancy. Mind your manners."] },
  world_candy: { s: 1, e: 0.5, v: ["Everything out here's sticky, {mate}. (((Everything))).", "I've got toothache just looking at it."] },
  world_neon: { s: 1, e: 0.5, v: ["Bright lights, fast track. I need sunglasses.", "This one's quick, {mate}. Very quick."] },
  world_meadow: { s: 1, e: 0.45, v: ["What a lovely evening for it. Birds, flowers, violence."] },
  world_desert: { s: 1, e: 0.45, v: ["It's hot, it's dry, and there's sand in (((everything)))."] },
  world_snow: { s: 1, e: 0.45, v: ["Freezing out there, {mate}. Watch the ice.", "Bit nippy. I can't feel my microphone."] },
  world_lava: { s: 1, e: 0.45, v: ["[nervous] That's actual lava, isn't it? Right. Okay."] },
  world_nye: { s: 1, e: 0.65, m: 'joyful', v: ["New Year's Eve, fireworks going off, and we're watching marbles. Perfect.", "New year, new me, same old last place.", "Fireworks over the harbour, {mate}. Doesn't get better than this."] },
  world_party: { s: 1, e: 0.55, m: 'joyful', v: ["We're on the party table! Nobody touch the pizza.", "Somebody's ending up in a cup tonight."] },
  world_beach: { s: 1, e: 0.5, m: 'joyful', v: ["Sun's out, marbles out.", "Sand in the shorts already, {mate}."] },
  world_casino: { s: 1, e: 0.55, v: ["Place your bets. Actually, don't. Well, go on then.", "The house always wins, {mate}. Unless it's a marble."] },
  world_graveyard: { s: 1, e: 0.5, m: 'nervous', v: ["Bit spooky, this. Did that pumpkin just wink at me?", "I don't like it here, {mate}. I don't like it at all."] },
  world_dino: { s: 1, e: 0.55, m: 'nervous', v: ["{mate}, something very big just looked at us.", "Don't make eye contact with the dinosaurs."] },
  world_outback: { s: 1, e: 0.5, v: ["Red dirt, big sky, cold beer. Lovely.", "Watch out for roos. They won't watch out for you."] },
};

// What the co-commentator might throw in straight after a big moment
export const REACT = {
  lead: ["Ooh, lovely move.", "I did not see that coming.", "That's how you do it!", "Cheeky. I like it.", "[surprised] Oh, hello there!"],
  leadHuman: ["<laugh> Friendships ending, live on air.", "Oh, that's going to sting.", "[joyful] They are (((not))) sitting together later.", "I'd check the group chat after this one."],
  power: ["Oh, that's nasty. <laugh>", "No mercy tonight!", "I love it. I absolutely love it.", "That's just rude.", "Ouch. Remember who did that."],
  clash: ["That'll leave a mark.", "<gasp> Ooh, that looked sore.", "Handbags at dawn, these two!"],
  jump: ["Beautiful. Ten out of ten.", "I'd have been sick.", "Lovely bit of hang time, that.", "[surprised] That was enormous!", "Nobody told them marbles can't fly."],
  win: ["[excited] What a race that was!", "[joyful] Oh, that was (((good)))!", "[excited] Get in! Unbelievable!", "I need a sit down after that."],
  photo: ["I'd like to see that again, please.", "[surprised] My heart can't take this!"],
  squash: ["<laugh> Sorry. That's not funny. <laugh>", "Ooh, right on the head."],
};

export const POWER_LINES = {
  turbo: ["{a} hits the turbo! Look at that!", "Turbo! {a}'s off!"],
  ghost: ["{a}'s gone see-through! Ghost!", "Spooky! {a}'s going straight through them!"],
  magnet: ["{a}'s got the magnet out! Here they come!", "That's the magnet! {a}'s being dragged up the field!"],
  shield: ["{a} puts the shield up. Smart.", "Shield on for {a}. Go on then, have a go."],
  sandbomb: ["{a} drops a sand bomb! Watch out behind!", "Sand everywhere! Thanks, {a}!"],
  bonk: ["Bonk! {a} sends {t} into the wall!", "Oh, {a} has (((walloped))) {t}!"],
  freeze: ["{a} freezes {t}! Ice cold!", "{t}'s frozen solid! That's {a}'s doing!"],
  swap: ["What? {a}'s swapped places with {t}! Robbery!", "Now you see {t}, now it's {a}! Swapped!"],
  scramble: ["{a}'s scrambled everybody's steering! Left is right!", "Nobody can steer! That's {a}!"],
  oil: ["{a}'s tipped oil all over the track!", "Oil from {a}! Slippery customer!"],
  bubble: ["{a}'s in a bubble! Up and over!", "Look at {a}, floating off like that!"],
  slip: ["{a} tucks in behind. Here comes the slingshot!", "Slipstream for {a}! Clever!"],
  wind: ["{a} gets a second wind! Here we go!", "Oh, {a}'s woken up!"],
  grip: ["{a} digs in! Proper grip now!", "Super grip for {a}! Stuck like glue!"],
  shrink: ["{a}'s gone tiny! Where's {a}?", "Blink and you'll miss {a}! Shrunk!"],
  shock: ["Shockwave! {a} clears the room!", "Everybody out! {a} lets off a shockwave!"],
  glue: ["{a} glues {t} to the track! Oh, that's horrible!", "{t}'s stuck! {a}, that's nasty!"],
  anchor: ["{a} hangs an anchor on {t}! Good luck with that!", "{t}'s dragging an anchor! Cheers, {a}!"],
  mirror: ["{a}'s holding a mirror up. Don't. Just don't.", "Mirror on {a}. I wouldn't touch that."],
  missile: ["Missile away! {t}, it's coming for you!", "{a} fires a missile at {t}! Run!", "[nervous] Oh, {t}. Look behind you. {a}'s sent a missile!"],
  banana: ["Bananas on the track! That's {a}!", "{a} leaves some peels behind. Lovely manners."],
  spring: ["Boing! {a} goes right over the top!", "{a} jumps the lot of them!"],
  giant: ["{a} is (((massive)))! Get out of the way!", "Good grief, look at the size of {a}!"],
  star: ["Star power! Nobody touch {a}!", "{a}'s glowing! {a} can't be stopped!"],
  lightning: ["{a} calls down the lightning! They've all shrunk!", "Lightning from {a}! Everyone ahead's tiny!"],
  rocket: ["{a}'s got a rocket! Of course {a}'s got a rocket!", "Lift off! There goes {a}!"],
  reel: ["{a}'s reeling them all back in!", "Gone fishing! {a}'s dragging the lot of them back!"],
  timestop: ["{a}'s stopped time! Nobody move!", "Everything's frozen! Everything except {a}!"],
  crown: ["{a} snatches the crown off {t}! The (((cheek))) of it!", "Outrageous! {a} just takes the lead off {t}!"],
};
export const POWER_MISS = ["{a} goes for the {power}, and, <pause> nothing.", "{a} uses the {power}! And misses! <laugh>", "That's the {power} from {a}, and it's hit absolutely nobody."];
export const POWER_ANY = ["{a} uses the {power}!"];

// how often a kind may come round again, in seconds
export const GAP = { lead: 3, leadHuman: 3, last: 7, escape: 6, jump: 8, boost: 5, clash: 8, section: 12, pickup: 9, holding: 20, tramp: 8, portal: 3, whirl: 14, fling: 10, wreck: 9, geyser: 9, cannon: 8, pipeSlow: 8, pipeFast: 4, pipeBack: 3, squash: 4, fall: 6, slip: 7, splash: 12, sling: 9, zap: 5, luckyGood: 5, luckyBad: 5 };
// these are rationed across the whole race, the rest for each marble
export const SHARED = new Set(['section', 'pickup', 'clash', 'jump', 'boost', 'filler', 'tramp', 'whirl', 'fling', 'wreck', 'geyser', 'cannon', 'pipeSlow', 'fall', 'slip', 'splash', 'sling']);
