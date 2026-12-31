# Marble Mayhem

A party marble-racing game inspired by Jelle's Marble Runs. The race plays on a TV or laptop in the browser (three.js). Everyone joins with their phone by scanning a QR code, and the phone becomes their remote.

## Play it online (GitHub Pages, free)

The game is a plain website, so GitHub Pages hosts it for free. Open the site on the computer connected to the TV, and everyone scans the QR code. Phones can be on Wi-Fi or mobile data, and anyone can also open `…/play.html` and type the 4-letter game code shown under the QR.

Phones connect straight to the race screen over the internet. PeerJS's free connection service only introduces them; after that, everything goes device-to-device. Tilt steering works straight away, because GitHub Pages is a secure (https) site.

To set it up on your own GitHub: push this folder to a repository, then go to **Settings → Pages**, set **Source** to *Deploy from a branch*, pick `main` and `/ (root)`, and save. A minute later the game is live at `https://<your-username>.github.io/<repo-name>/`.

## Play without internet (optional)

Run it from your own computer on your Wi-Fi instead. You need [Node.js](https://nodejs.org) 18 or newer, and nothing else to install.

- **Windows:** double-click `start.bat`
- **Anywhere:** `npm start` (or `node server/server.js`)

Then open **http://localhost:3000** on the computer connected to the TV and scan the QR with phones on the **same Wi-Fi**. The local version also unlocks the commentary booth's **Server** voice and **AI banter** options (see below).

If the phones can't connect:
- Allow Node through your computer's firewall the first time it asks (on Windows, tick "Private networks").
- If the computer has more than one network adapter, the terminal lists the other addresses. Start the server with the right one, for example `HOST_IP=192.168.1.20 npm start` (on Windows PowerShell: `$env:HOST_IP="192.168.1.20"; npm start`).
- Use a different port with `PORT=8080 npm start`.
- **Tilt steering** on the local version needs a secure link. The server makes one with `openssl` if it's installed (on port 3443; phones show a one-time "not private" warning to tap through). Without `openssl` (common on Windows), use the online version for tilt.

**Testing the online way locally:** open `http://<this computer's Wi-Fi address>:3000/?online` and the race screen uses peer-to-peer connections (with a game code), exactly like GitHub Pages, while still being served from your computer.

## Betting mode

The default way to play, made for a party where people wander in and out. Switch between **🎲 Betting** and **🏁 Racing** at the top of the lobby.

1. **Pick a marble.** 16 marbles are drawn for each race (more if more than 16 people are playing, up to 24). Each marble can have one backer. Tap one to choose it, then **Lock in**: the race starts as soon as everybody has. If the clock runs out first your pick still counts, but don't pick at all and you sit that one out.
2. **Design your own.** Name a marble, pick one of over 300 designs or your own photo, and put something on top. It goes into the draw with the house marbles and usually comes out. Anyone can back it.
3. **Win coins.** During the race (or any time), pass quick mini-games on the **Games** tab for 10 🪙 each. They come up at random, and if you walk out on one it's waiting when you come back. Finishing pays too: 150 for 1st, 110 for 2nd, 85 for 3rd, and something for everyone.
4. **Spend coins.** The **Shop** tab sells power-ups for your marble, from a 30 🪙 Super Spring to a 240 🪙 Crown Snatch. The strongest ones are only sold here. What you buy waits in the **SHOP** box. Vapes your marble rolls through go in the separate **VAPE** box. **Jump** hops your marble for 1 🪙.
5. **Win with a marble, keep the bonus.** If your marble comes first, you earn ×1.5 coins whenever you back that same marble from then on. Win with it again for ×2, ×2.5, then ×3. Back a different marble and the bonus waits for you: it never runs out, and it only counts on the marble you won with. Marbles you have a bonus on are first into the next draw, then the one you backed last.
6. **Drink for coins.** Take a sip (+25 🪙) or skull one (+120 🪙, once every 10 minutes). Somebody else has to approve it on their phone first. Any drink counts, water included.
7. **Bribe the winner.** From the start of the race until they choose, offer coins to the winner, second place or both to make somebody drink. They hear offers for 12 seconds before they can pick, and see the money next to each name. If they pick your person they keep your coins. If not, you get them back. If a winner doesn't choose in time, the biggest bribe decides.
8. **Side bets.** The **Bets** tab takes 10, 25 or 50 🪙 on a marble that isn't yours to win, or on which player comes last. The odds follow the race and are locked in when you bet, and betting shuts when the leader gets half way. One bet pays 500 🪙 at most, four bets a race. Pick the marble you bet on and you get the bet back.
9. **Gifts.** Tap 🎁 next to somebody on the **Stats** leaderboard to send them coins.
10. **The damage** works the same as racing mode, going by the backed marbles: best hands out a drink, second a sip, last drinks, second last sips.

**Coming and going:** a small join code stays on the TV during races. Scan mid-race and tap **Give me a marble** to take over a free one (until the leader reaches half way). Races start by themselves on a timer, so nobody has to tap ready. Leave and come back later, and your coins and points are still there. Set **Next race** to *Wait* in the lobby if you'd rather start each one yourself, or press **P** to hold things.

**Phone tabs:** Race (live map, picking, results), Games, Shop, Bets, Bribe and Stats (leaderboard, gifts and marble form). The race buttons stay along the bottom on every tab.

**Reactions:** the row of emoji at the top of the Race tab floats them up the TV with your name. It works in racing mode too, and for people who are only watching.

**Trails:** the shop sells Sparks, Bubbles, Stardust, Confetti, Fire and Rainbow. Buy one once and it follows whichever marble you back, all night. Tap it again to switch it off.

**Mini-games:** Laughing Clowns, High Striker, Duck Shoot, Ring Toss, Tin Can Alley, Balloon Darts, Claw Machine, Hoop Shot, Spin the Wheel, Fairy Floss, Stop the Marble, Quick Draw, Cup Shuffle, Copy Cat, Odd One Out, Vape Whack and Pump It Up.

## Special races

Every fifth race has a twist, announced while people pick their marbles. Each one comes up once before any repeats.

| Race | What changes |
|---|---|
| 💰 Double Coins | Prizes, mini-games and coins on the track pay double |
| 🙃 Last Place Wins | The slowest marble home wins and the fastest one drinks |
| 🏷️ Half-Price Shop | Everything in the shop is half price until the finish |
| ⚡ Boost Bonanza | Six boosts each instead of three |
| 🌟 Golden Marble | One backed marble is secretly worth 200 🪙. You find out which at the finish |

Racing mode has no coins, so it only gets Last Place Wins and Boost Bonanza. Turn them off with **Special races** in the lobby.

## The finish

- **Slow motion at the line:** up to six times a race. The winner always gets it, and so do fights for second and third, players going head to head, your marbles coming home, and the last two working out who's drinking. Each one is seen from a different camera. When it's close you get a still with the gap.
- **The reel:** the best three moments of the race from in front, alongside or with time all but stopped, then the finish itself in extra slow motion.
- **Podium:** the top three, with their backers' names.

Phones show the results straight away, so people can bribe and choose while the TV plays the reel. Press **Enter** or **Skip** for the next clip. **Slow-mo and replays** in the lobby has *Lots*, *A little* (photo finishes and one replay) and *Off*.

## Awards night

**🏆 Awards night** in the lobby (or **🏆 Awards** on the results screen) hands out the trophies one at a time: Sideshow Champion, Most Loyal, Biggest Menace, Heart of Gold, Fortune Teller, Best Briber, Most Easily Bought, Richest, Unluckiest, Thirstiest and Champion of the Night. Awards nobody earned are left out. Click or press Enter to move along. The race flow waits until it's done, and nothing is reset afterwards.

## Weather

Rain, fog and snow change the look and the light, never the racing. By default about half the races get some, depending on the world (the moon and the two indoor ones stay clear). Pick one yourself with **Weather** in the lobby.

## Midnight on New Year's Eve

From ten minutes out the TV shows a small countdown. For the last minute it takes over the screen, everything pauses, and phones count down too. At midnight: fireworks and a toast, then the race carries on. It goes by the clock on the computer running the TV. Press **Rehearse** next to *Midnight* in the lobby for a 12-second practice run.

## How a round works (racing mode)

1. **Lobby:** players join, pick a marble skin (24 to choose from, one per player) and tap **I'm ready**. The race starts automatically when everyone is ready. You can also press **Start race** on the big screen.
2. **Countdown, then race:** the camera cuts between leader cam, the pack, trackside shots and the *fight for last place*. Phones show your live position and a **BOOST** button: 3 boosts per race, with a cooldown. You can turn boosts off in the lobby.
3. **Results and the damage**, among phone players only (CPU marbles race but never drink):
   - 🥇 Winner picks someone to take a **drink**. If a CPU marble wins, the best human picks.
   - 🥈 Second picks someone to take a **sip**.
   - 🐌 Last takes a **drink**.
   - 🐢 Second last takes a **sip**.

   Picks are made on the winner's phone. The big screen also has buttons in case a phone is asleep, and a random pick happens after 45 seconds.
4. **Tally:** points (25/18/15/12/10…), wins, and drinks and sips taken are kept across races, even if the page reloads. Use **Reset tally** to start a new night.

With 2 players, there's no sip round (the winner picks, and last drinks). The sip round needs 3 or more.

## Photo marbles

In the lobby, the first tile in **Pick your marble** is **📷 Your photo**. Take a selfie or choose any image from the phone, drag and zoom to line it up, then pick a style:
- **😀 Face on the front:** the circle you line up goes on the front of the marble, and the rest takes on the colour around the edge of the photo.
- **🌐 Wrap around:** the image wraps right around the marble. This suits patterns, logos and pets.

The phone shows a live preview of the marble before you confirm. The picture is cropped to a small square on the phone and only sent to the race screen. The race screen remembers it, so **Use my last photo again** brings it back after you've tried other skins. Removing a player from the lobby removes their photo too.

## Seeing your marble

**TV camera: Per player** (the default) splits the screen into one view per phone player, each following that player's marble with a glowing arrow over it in their colour. The top left corner of each view shows whose it is: the player's name, then their place and marble. The last-placed person gets a 🍺. Two players sit side by side, 3–4 get a 2×2, 9 get a 3×3 and 16 get a 4×4. Any spare spot in the grid follows the leader. With more than 4 players, the standings, timer and pause button move into a sidebar so they don't cover anyone's view. Up to 24 marbles race at once (for example 16 phones plus 8 CPU marbles); there's no hard limit on phones, but skins start repeating after 24 players.

**Carousel** (the default in betting mode) gives the leaders the bottom three quarters of the screen. A strip of live cameras along the top, one per marble, rolls round like a carousel. Each one has the player's name in the top left corner, and the marble's place and name in the bottom left. Marbles nobody is backing just show the marble.

**All marbles** keeps every marble on screen instead. While the field is close together it's one view, and as it spreads out the screen splits into up to four panes, each following a group. **Broadcast** is the cinematic camera, cutting between leader cam, the pack, trackside and the fight for last.

With lots of players, the laptop draws the race many times per frame. A decent graphics card handles 16 views fine; if it stutters, the game lowers its quality automatically, or switch to **All marbles**.

Each phone also gets a **live track radar**: a top-down map of the track around your marble, with the way ahead pointing up. It shows walls, the split, slow and fast patches, moving sweepers and hazards, jumps, vapes you can grab, dropped sand bombs, and every rival by name. A tag shows what's next ("Next: The Split in 34 m"). The phone builds its own copy of the track from the race's seed, so only marble positions are sent over Wi-Fi, about ten times a second.

## Pausing and menus

- **Pause:** during a race, click **⏸ Pause** on the race screen (or press Esc, P or Space). The race freezes and phones show "Paused".
  - **Resume:** carries on where you left off.
  - **Restart race:** starts the same track again from the grid.
  - **Exit to main menu:** abandons the race and goes back to the lobby. Abandoned and restarted races don't count on the tally.
- **After a race:** **Race again** starts the next race straight away on a fresh track. **🏠 Main menu** goes back to the lobby to change settings, worlds or players. If someone is still choosing who drinks when you leave, a random pick is made so the tally stays complete.

## Commentary booth

Two commentators call every race. The first calls the action (overtakes, power-ups, distance calls, the finish) and the second brings the banter (reactions, side comments, who's in drinking territory). **They're named after the voices you pick**, so choose Marcus and Dante and that's who's on air: in the captions, when they introduce themselves and when they talk to each other. They know about rivalries between players, comebacks from last, photo finishes and the tally, and they read out the damage at the end. Every line shows as a caption on the TV. Set it all up in the **🎙️ Commentary booth** card in the lobby, and use **Test the booth** to hear it.

- **Talking speed:** *Calm*, *Quick* or *Rapid*. The game trims the silences and speeds the voices up without making them squeaky, and big moments come out faster than quiet ones.
- **Expression:** with Kitten TTS 2, lines are performed: excited, nervous, surprised and so on, with laughs, gasps and the odd word leaned on. It's on by itself when the voices can do it. If you ever hear a mood read out loud ("excited!"), your server doesn't support it, so switch it off.
- The next line is fetched while the current one plays, and the start and the winner are fetched ahead of time, so the booth keeps up. If a line arrives too late, it's dropped rather than read out as old news.

### Voices: Kitten TTS

The booth speaks with **Kitten TTS**, a text-to-speech model that runs on your own computer, or on another one in the house. **Kitten TTS 2** is the one to use if you can: it has over 100 voices and it can act. It works from the online version (GitHub Pages) as well as the local one.

**Already running Kitten's own server?** (`python -m kittenml.kittentts2.docker.server`, or its Docker container, usually on port 8000.)

- *Playing on the local version:* just connect to it.
- *Playing online:* it doesn't let web pages in, so run the game's helper beside it, which passes it on. It needs Python but nothing installed, and doesn't load a second model:
  ```
  python server/kitten.py --share --from 8000
  ```

**On another computer:**

1. On that computer, run `python server/kitten.py --share`. It prints the address to type in. (Without `--share` it only answers the computer it's on. On an older copy use `KITTEN_HOST=0.0.0.0 python server/kitten.py`.) If that computer has a firewall, allow port 8190, for example `sudo ufw allow 8190/tcp`.
2. In the lobby, under **Commentary booth**, set **Voices from** to *Another one*, type the address (such as `192.168.1.20` or `aipc.local`) and press **Connect voices**.
3. Playing online, Chrome or Edge asks whether the page may connect to devices on your local network. Choose **Allow**. It remembers, and next time the booth connects by itself.

- The online version needs an up-to-date Chrome or Edge (142 or later) to reach another computer. Other browsers refuse, unless that computer has an `https://` address. The local version works in any browser.
- Other Kitten TTS servers work too, if they have the OpenAI-style `/v1/audio/speech` address. The port is found by itself if it's 8190, 8005 or 8000; otherwise add it, like `192.168.1.20:9000`. Online, they also need to allow web pages (CORS).
- If the voice computer goes to sleep, the booth carries on with captions and picks up again when it's back.

**Setting up Kitten TTS 2:**

- You need Python 3.10 or newer. In the MarbleDrinks folder on Windows:
  ```
  py -3.12 -m venv server\venv
  server\venv\Scripts\pip install kittenml
  ```
  On a Mac or Linux: `python3 -m venv server/venv && server/venv/bin/pip install kittenml`, then `server/venv/bin/python server/kitten.py`.
- It runs on the processor, but a graphics card is much quicker. On Windows with an NVIDIA card, install the CUDA version of PyTorch first (pytorch.org has the command). On an Apple silicon Mac, install `kittenml[mlx]` and start it with `KITTEN_BACKEND=mlx`.
- The model (about 500 MB) downloads the first time. The lobby says how long a line takes. Under about a second is great; over about three and the booth skips the quick calls.

**Or the small first version**, which runs on anything but can't act:

- One-time setup (Windows): install **Python 3.12** from python.org. Kitten TTS doesn't install on Python 3.13 yet. Then, in the MarbleDrinks folder, run:
  ```
  py -3.12 -m venv server\venv
  server\venv\Scripts\pip install https://github.com/KittenML/KittenTTS/releases/download/0.1/kittentts-0.1.0-py3-none-any.whl
  ```
  `start.bat` uses that environment automatically. Kitten TTS also needs **espeak-ng** for pronunciation (install it from the espeak-ng releases page).
- `start.bat` starts the voice service in its own window when Python is found. You can also run it yourself with `python server/kitten.py`.
- The model is kept in `server/models/` after the first run, so it works offline after that. To add it by hand, download the files from the model's Hugging Face page into `server/models/kitten-tts-nano-0.1/`.
- A bigger model sounds better but is slower: `KITTEN_MODEL=KittenML/kitten-tts-mini-0.8 python server/kitten.py`.
- If the voice service isn't running, the game still works and the booth shows captions.

### AI banter (optional)

With an AI model running at home, the second commentator writes fresh banter from the live race (positions, gaps, who's holding what, the tally) every 15 seconds or so, plus a one-line reaction after each race. The AI also decides how each line is said: the mood, how fast, and where to laugh. The scripted calls still handle the fast action, because they're instant. It works from the online version as well as the local one.

1. Run **Ollama** (`ollama pull llama3.2`, or any chat model you already have) or **LM Studio** with a small model loaded and its server started.
2. In the lobby, under **Commentary booth**, turn **AI banter** on. Set **AI from** to *This computer*, or to *Another one* and type its address (such as `192.168.1.20`, or `https://…` if it's behind something like Caddy). Press **Connect AI**.
3. Pick the **AI model**. The game suggests a small one, wakes it up, and says how long a line takes. Anything slower than about 6 seconds is too slow for live banter, and the lobby says so. Newer models that think before they answer are asked not to.

**Sharing it.** Both programs start out answering only their own computer:

- **Ollama, for another computer:** turn on *Expose Ollama to the network* in its settings, or set `OLLAMA_HOST=0.0.0.0`.
- **Ollama, for the online version:** it also has to be told which web page to trust: set `OLLAMA_ORIGINS=https://<your-username>.github.io`. This applies even if Ollama is on the same computer as the TV page. The local version doesn't need it.
- On a Mac, set them with `launchctl setenv OLLAMA_ORIGINS "https://<your-username>.github.io"` and restart Ollama. On Linux, run `sudo systemctl edit ollama.service`, add the lines below, then `sudo systemctl daemon-reload && sudo systemctl restart ollama`:
  ```
  [Service]
  Environment="OLLAMA_HOST=0.0.0.0"
  Environment="OLLAMA_ORIGINS=https://<your-username>.github.io"
  ```
- **LM Studio:** in its server settings, turn on *Serve on Local Network* and, for the online version, *Enable CORS*.
- If that computer has a firewall, allow port 11434 (Ollama) or 1234 (LM Studio).

If the AI is slow, missing or drops out mid-race, the booth goes back to the scripted lines and the game keeps checking for it. On the local version you can still set a different default with `LLM_URL` and `LLM_MODEL`.

## Designs and toppers

There are over 330 marble designs (faces, animals, food, party, Aussie, sport, space, glass, gems and metals, patterns, stickers, pool balls and flags) and 179 toppers, from top hats to a meat pie with sauce. Browse them a shelf at a time on your phone, or tap **🎲 Surprise me**. Toppers are shown on your own marble. They float just above it and stay upright while it rolls: propellers spin, wings flap, candles flicker.

**Winners only:** ten designs you earn by finishing ahead of every other player: Champion (1 win), Fireworks (2), Mirror Ball (3), Dragon Scales (4), Hologram (5), Hyperspace (6), Plasma (8), Diamond (10), Solid Gold (12) and Legend (15).

To add a design, add a row to `js/designs.js`. To add a topper, build it in `js/host/toppers.js`, list it in `js/hats.js`, then open `tools/topper-pictures.html` and save the new picture sheet over `assets/toppers.webp`.

## Coming back after a while

Phones that lock, switch apps or drop off the Wi-Fi reconnect by themselves within a second or two of being looked at again, as the same player with the same coins. If it's taking a while, tap the red bar to try straight away. If you scan the code twice, whichever tab you're looking at is the one that plays. If the TV is refreshed or its browser crashes, it takes its old game code back (that can take up to a minute and a half after a crash) and phones walk back in.

## Power-ups

Glowing vapes hover across the track every 60 m or so. Roll through one and it disappears in a puff of smoke, giving you a random power-up on your phone. Tap the power-up card to use it, which sends out another puff. You can only hold one: rolling through another vape replaces it. Vapes come back a couple of seconds after they're taken.

| Power-up | What it does |
|---|---|
| 🚀 Turbo | Huge burst of speed |
| 👻 Ghost | Pass through marbles and hazards for 3 seconds |
| 🧲 Magnet | Get dragged toward the marble ahead |
| 🛡️ Shield | Blocks the next attack and ignores slow patches |
| 💣 Sand Bomb | Dumps a slow patch on the track behind you |
| 🥊 Bonk | Knocks the marble ahead into the wall |
| 🧊 Freeze | Freezes the race leader for 2 seconds |
| 🔄 Swap | Trade places with a random marble ahead |
| 🌀 Steer Scramble | Flips everyone else's tilt steering for 5 seconds (tilt mode only) |
| 🍌 Banana Drop | Drops three slippery peels behind you |
| 🦘 Super Spring | One enormous leap forward |
| 🛢️ Oil Slick | Spills oil behind you. Marbles that hit it slide all over the place |
| 🫧 Bubble | Float over the hazards for 4 seconds |
| 💨 Slipstream | Tuck in behind the marble ahead, then slingshot past |
| 🔋 Second Wind | One extra boost |
| 🧗 Super Grip | Slow patches, ice, wind and magnets do nothing for 6 seconds |
| 🐜 Shrink | Tiny and nippy for 6 seconds, so you slip through gaps |
| 💥 Shockwave | Blasts every marble near you out of the way |
| 🍯 Glue Blob | The marble in front of you gets stuck fast |

**Only in the shop** (betting mode), because they're too strong for a lucky vape: Freeze and Swap from the list above, plus these. Racing mode has no shop, so Freeze, Swap, Anchor and Homing Missile can turn up in vapes there.

| Shop power-up | What it does |
|---|---|
| ⚓ Anchor | Chains an anchor to the marble ahead, so they crawl for 5 seconds |
| 🪞 Mirror Shield | The next attack on you hits whoever sent it instead |
| 🧨 Homing Missile | Hunts down the leader and blasts them backwards. Their phone warns them, and a well-timed jump dodges it |
| 🗿 Giant | Huge and heavy for 8 seconds: shoves everyone, ignores hazards |
| ⭐ Star Power | Faster and untouchable for 7 seconds |
| ⚡ Lightning | Stuns and shrinks everyone ahead |
| ⏱️ Time Stop | Everyone else freezes for nearly 3 seconds |
| 🎣 Reel Them In | Drags everyone just ahead back to you |
| 🎆 Rocket Ride | Flies 50 metres over the top of everything |
| 👑 Crown Snatch | Swaps places with the leader (not on the home straight) |

The draw depends on race position: marbles near the back are more likely to get Swap, Freeze and Turbo, and leaders get more Shields and Sand Bombs. CPU marbles grab and use power-ups too. Turn power-ups off in the lobby for a pure race.

## Tilt steering

Turn on **Tilt steering** in the lobby and players steer their marble left and right by tilting their phone like a tray. The phone's angle when the countdown starts counts as straight, and a **Re-centre** button resets it. Phones without a motion sensor can drag a slider instead.

Phone browsers only share motion sensors with secure (https) pages. **Online (GitHub Pages) that's automatic**: iPhones just ask to allow motion access when you tap **Enable tilt**.

On the **local version**, the QR code switches to a secure link (port 3443) in tilt mode. The first time, each phone shows a "connection isn't private" warning, because the certificate is self-signed. That's expected on your own Wi-Fi:
- **Android / Chrome:** tap *Advanced*, then *Proceed*.
- **iPhone / Safari:** tap *Show details*, then *visit this website*.

Phones that joined on the plain link get a **Switch to secure link** button and keep their player. The server makes its certificate with `openssl` the first time (saved in `server/certs/`, which is never uploaded to GitHub). If `openssl` isn't installed, play tilt mode online instead.


## Tracks

Tracks are channels dug into a hillside, like the sand rally videos. The channel is a curved U shape: marbles ride up the walls in corners and roll back down. Every race gets a freshly generated course built from modules, and it never crosses itself:

Anything that holds a marble up (a pipe, the cannon, the whirlpool, the slingshot…) sits on one side of an extra-wide stretch, picked at random for each track, and the other side is open. So part of the pack always gets past.

| Module | What it does |
|---|---|
| The Split | Track widens and splits around a divider. One lane is rough (humps or pegs), the other has a slow patch then a speed strip. |
| Rickety Bridge | Narrow plank bridge over a ravine, with rope rails (the only part not dug into the ground). |
| Big Air | Speed strip into a ramp and a gap jump. |
| Sweeper Alley | Hazard blocks sliding across the track. |
| Speed Humps | Bumps that slow and bounce marbles. |
| Trap | A slow surface patch (mud, sand, snowdrift or ash, depending on terrain), with a clear strip down one side. |
| Chute / The Plunge | Steep fast sections. |
| Rolling Waves | A run of dips and rises; marbles slow on every climb. |
| Mystery Pipes | Three pipes on one side, shuffled every track: one shoots you ahead, one is slow, one spits you out behind. The other side is open track. |
| The Cannon | Load into the barrel and get fired across a canyon, or roll over the plank bridge beside it. Quick if you're near the front of the queue. |
| The Stompers | Giant pistons, left then right, with room to weave round them. Get caught and you're squashed flat for a moment. |
| Cup Pong | A ramp on one side launches marbles over a rack of giant cups. Land in one and you're stuck, and whoever is on that marble takes a sip. The other side rolls past. |
| The Whirlpool | A pool on one side of a wide stretch. Roll in and it spins you round and drops you out further on. Stay wide and you miss it. |
| The Drawbridge | The quick way over when it's down. The planks beside it are always open, but there's a muddy patch before them. |
| Conveyor Belts | Side-by-side belts, one pushing on and one dragging back. |
| Wrecking Balls | Swing across a wide track and smack marbles about. |
| DJ Turntable | A giant record on one side that whips marbles round and flings them off ahead. Let go early and you gain; late and you lose. |
| Geyser Field | Jets blast up and launch whoever is on top. |
| Fan Alley | Big fans blow marbles sideways. |
| Fun House Tunnel | A spinning barrel that carries marbles up its walls and drops them. |
| The Slingshot | A giant rubber band on one side stretches back and flings whoever is in it. Arrive just before it fires and you fly past everyone rolling by. |
| Trapdoors | Panels flash, then flip open, left then right with a clear way round. Fall in and you pop up a little further back (twice a race at most). |
| Seesaw Bridge | Tips with the weight of the marbles on it. |
| Domino Run | Giant dominoes topple behind the leaders and block half the track, so the marbles after them have to weave. |
| Coin Rush | Lines of coins. Each one your marble rolls through is worth 2 🪙. |
| Lucky Gates | One gate pays 25 🪙 and a push, the other takes 10 🪙 and slows you. |
| Lightning Storm | A ring shows where the next bolt lands. Get hit and you're stunned. |
| Banana Peels | Hit one and you spin out. |
| Disco Floor | Green tiles speed you up, red ones slow you down, and they change on the beat. |
| Giant Magnet | Drags the pack from wall to wall. |
| Glow Cave | A dark cave lit by crystals, with rocks to dodge. |
| Ice Rink | Very wide, very slippery, with springy boards. |
| Swinging Bridge | A rope bridge that sways and tips marbles into the rails. |
| Rolling Logs | A river crossing on spinning logs that push you along or hold you up. |
| Half-Pipe | Wide with tall walls, so marbles swing from side to side. |
| Three Lanes | Three lanes with ridges between: one quick, one bumpy, one that starts slow. |
| The Staircase | A run of steps to bounce down. |
| Log Flume | A fast water slide with a splash at the bottom. |
| The Squeeze | Narrows until it's nearly single file. |
| Double Jump | Two gaps back to back. |
| Velodrome | One long, wide, high-walled turn. |
| The Windmill | Big spinning bars in the middle of a wide stretch. Slip round the ends or get swatted. |
| Portal Shortcut | One side of the channel has a portal (behind a slow patch) that pops marbles out 24 m further on. |
| Bounce Pads | Trampolines that launch marbles over a row of stakes (huge on the Moon). |
| Hairpin, Chicane, Spiral, Slalom, Sweeping Bend | Curved corners between features. |

### Worlds

| World | What's different |
|---|---|
| 🌳 Meadow Run | Grassy hills, mud pits, a lake |
| 🌵 Desert Canyon | Sand traps, cacti, canyons |
| ❄️ Frozen Peaks | Slippery ice, faster and more sliding about |
| 🌋 Volcano Dash | Ash bogs, a glowing lava lake |
| 🌙 Moon Base | **Low gravity**: jumps and bounce pads send marbles floating. Craters, domed moon bases, Earth in the sky |
| 🏰 Castle Siege | Castles with turrets and flags, a moat, the royal carpet |
| 🍭 Candy Land | Lollipops, candy canes, gumdrops, donuts and a syrup swamp |
| 🎆 New Year's Eve | A harbour at night with fireworks, city lights, balloons and champagne |
| 🍕 House Party | Marble-sized on a giant table of bottles, cups, pizza and cards, with a mirror ball |
| 🏖️ Beach Day | Palms, umbrellas, sandcastles and beach balls |
| 🎰 Casino Royale | Felt, dice, chip stacks, cards, roulette wheels and neon |
| 🎃 Haunted Graveyard | Fog, tombstones, glowing pumpkins, bare trees and drifting ghosts |
| 🦖 Dino Jungle | Ferns, bones, nests, dinosaurs and a volcano |
| 🦘 Outback | Red dirt, gum trees, hopping roos, windpumps and a tin pub |
| 🌃 Neon City | Glowing grid ground, neon-lit channel edges, skyscrapers and a synthwave sun |

**Fans:** crowds of marble fans line the banks at the start, the finish and the big features. Some wear party hats, and they jump about and go wild as the racers roll past.

The lobby lets you pick a world (or 🎲 random), track length (short ≈ 45s, medium ≈ 60–80s, long ≈ 100s+) and the number of CPU marbles (0–8). The modules on each track are picked at random, and every track gets several of the wacky ones. Open **Track parts** on the lobby's track card and tap any part to ban it.


## Performance

The race screen picks a quality level automatically. If it runs slowly, open `http://localhost:3000/?quality=low`. Use `?quality=high` to stop it lowering quality.

## Files

```
index.html              race screen (lobby, HUD, results)
play.html               phone remote
js/net.js               phone connections: peer-to-peer (GitHub Pages) or the local server
js/qr.js                draws the join QR in the browser
js/skins.js, designs.js marble designs (shared by both screens); paint.js has the brushes
js/hats.js, powers.js   topper list and power-ups (shared)
js/host/
  main.js               game flow, tally, drink rules, phone views
  track.js              modular track generator + worlds
  sim.js                marble physics
  render.js, extras.js  three.js scene: track, terrain, scenery, fans, features
  hats3d.js, toppers.js 3D toppers
  camera.js             all-marbles split screen and broadcast camera
  commentator.js        the commentary booth
  party.js, odds.js     betting mode: the draw, coins, shop, bribes, side bets, drink approvals
  specials.js           the twist every fifth race
  show.js, awards.js    slow motion, replays and podium; awards night
  fx.js                 marble trails and weather (looks only)
  parts.js, maps.js     3D for the party track parts and worlds
  sfx.js, midnight.js   sound effects (made in the browser) and the New Year takeover
js/phone/               betting tabs, mini-games and the design picker
assets/, tools/         topper pictures for the phones, and the page that makes them
css/                   styles for the betting screens
  voices.js, banter.js  Kitten TTS voices and AI banter; reach.js finds them on this computer or another one
vendor/                 three.js r170
server/server.js        optional local Wi-Fi server (also the voice/AI proxy)
server/kitten.py         Kitten TTS voice service (add --share for a game on another computer)
server/lib/             bundled ws (WebSocket) and QR encoder, so no npm install is needed
start.bat               starts the local server on Windows
```

## Ideas for later

- More modules: funnels, elevators, water sections, elimination races.
- Voice commands with a speech-to-text model such as Phonon-2: shout "boost!" or "use it!" at your phone.
- Season mode with team marbles, like the Marble League.

## Credits

three.js (MIT), PeerJS (MIT, loaded from a CDN), ws (MIT), and the QR encoder from qrcode-terminal (Apache 2.0). Licences are in `vendor` and `server/lib`.
