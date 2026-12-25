# Genshin DPS Calculator

A free, unofficial Genshin Impact damage and DPS calculator with every character, weapon and artifact set, a live 3D landing page and intro, and official trailers. It's plain HTML, CSS and JavaScript, with no build step and no server code.

Built with Claude Code: I set the direction and the design, reviewed every version and tested the numbers, and the AI wrote the code. Every prompt I gave, and what each one changed, is in the [prompt log](PROMPTS.md). How it was built and the main design decisions are at the end of this file.

## Features

- **Calculator:** tap a slot, pick a character and you have a DPS number. Each character arrives with a suitable 4★ weapon and great artifacts; set their level, talents, constellation, weapon and artifacts to match your game and the number follows. Rotation, team buffs and enemy settings are filled in for you and folded away under Advanced. The slots always start empty, and one button brings back your last team.
- **Constellations and weapon passives count:** the calculator reads the text of your unlocked constellations and your weapon's passive at its refinement, and applies the plain bonuses it finds (ATK, HP, DEF, CRIT, Elemental Mastery, DMG Bonus by element or attack type, enemy RES decreases, ATK from Max HP or Energy Recharge). Each one can be switched off under More options.
- **Artifact set effects count:** 4-piece effects for the wearer are applied from a hand-written table, with the condition shown next to each one.
- **A rotation worked out for you:** you only say who stays on the field most. Counts and reactions can be changed hit by hit.
- **Damage of every hit and What should I upgrade next:** every talent hit's damage with your build, the next substat roll ranked by DPS gained, and a search over all main-stat combinations.
- **Team buffs switch themselves on** when a support is in the team or someone wears the set, using the supports' real stats and talent levels. The results list every buff that's counted.
- **Import:** load your real builds from a GOOD file (Genshin Optimizer, Inventory Kamera, Irminsul).
- **Artifact set picker:** every set with its photo and effects, ordered by what it does to your team's DPS. A 4-piece effect only counts if that character and team can trigger it, and the list says what's missing when they can't.
- **Compare two teams side by side:** team DPS, each character's share and the difference, for the team on screen or any saved team.
- **Saved teams, share links, undo and redo.**
- **Characters:** every playable character with base stats at every level, talent multipliers for every talent level, passives and constellations. Each page opens with the character's official trailer or demo playing muted as the header intro (111 characters), with a button to watch it with sound; the few launch characters without a wide official video show their splash art.
- **Weapons:** a page for every weapon with its wish art, stats at every level, passive at R1–R5 with the bonuses the calculator applies, ascension materials and Mora per phase, refinement costs, who can wield it, its story, and one-click equip.
- **Artifacts:** every set with photos of all its pieces and its 2-piece and 4-piece effects.
- **Dictionary:** 77 words players use, from CRIT Rate to hypercarry, in plain English with pictures. The ? on each calculator card explains the words on that card.
- **Search:** press / or Ctrl+K anywhere to find a character, weapon, artifact set or word.
- **3D landing page:** a meadow at dusk under a great tree, with grass and leaves moving in the wind, glowing flowers and fireflies in the featured character's element colour, light shafts, drifting petals and bloom. It's all generated in code with three.js, with no models or textures to download. It draws only while it's on screen, lowers its own detail on slow devices, and holds still for anyone who prefers reduced motion.
- **3D loading intro:** a gold celestial globe, an astrolabe ring of the seven official element emblems, the chosen element's star chart, and a dive into its light where a random 5★ character is revealed. Built with three.js; a 2D version runs where WebGL isn't available, it plays once a day on the landing page, shared links and direct links skip it, and it's skipped for anyone who prefers reduced motion.
- **Official trailers:** the landing page has a gallery of official trailers, and plays the latest version trailer behind the headline where the 3D scene isn't available, all embedded from the official Genshin Impact YouTube channel.
- **Featured pair:** Zhongli and Neuvillette split the landing page on a slant, each with their official character video playing muted. Point at one and that side widens; the videos load only while the feature is on screen, and splash art shows for anyone who prefers reduced motion. Each side shows that character's DPS alone, worked out live by the calculator, and adds them to your team in one tap. Around the pair, 3D stones and twisting water reach past the frame; they're generated in code with three.js, draw only while on screen, and the section works the same without them.
- **Endgame guides:** Spiral Abyss and Stygian Onslaught videos in the footer, with links to the newest guides on YouTube.
- **Admin page:** change videos and guides, start or end maintenance and announce versions from `admin.html` (see below).

Character, weapon and artifact data and images load live from [Project Amber](https://gi.yatta.moe/), so new characters and weapons show up when Project Amber adds them. Damage formulas follow the [Genshin Impact Wiki](https://genshin-impact.fandom.com/wiki/Damage).

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page shell, navigation, the loading screen, the video player and the "How it works" text |
| `site.json` | Live settings: version and notes, maintenance, trailers, character intro videos, endgame guides |
| `admin.html`, `js/admin.js`, `css/admin.css` | The admin page that edits `site.json` |
| `css/style.css` | All site styles |
| `css/loader.css` | The loading intro and character reveal |
| `js/calc.js` | Damage formulas (pure functions) |
| `js/good.js` | Reads build files from Genshin Optimizer and scanners |
| `js/rotations.js` | The 20-second rotation, usual set and main stats of every character |
| `js/data.js` | Loads and parses data from Project Amber, computes stats from growth curves, and reads effects out of constellation and passive text |
| `js/dictionary.js` | The dictionary's words, meanings and pictures |
| `js/duo3d.js` | The 3D stone and water around the featured pair |
| `js/app.js` | Views, state, saving, share links, videos, maintenance and update checks |
| `js/weapons.js` | Weapon passives that need more than their text to read, and each character's default 4★ weapon |
| `js/home3d.js` | The 3D meadow behind the landing page |
| `js/intro3d.js` | The 3D loading intro (three.js, loaded from a CDN) |
| `tests/` | Tests, run on every pull request by `.github/workflows/tests.yml` |
| `PROMPTS.md` | Every prompt used to build the site, and what each one changed |

## Tests

With [Node.js](https://nodejs.org/) installed (no packages needed):

```powershell
node --test tests/*.test.js
```

## Run it on your computer

The pages need a small web server, because browsers block scripts opened straight from a file. From this folder:

```powershell
py -m http.server 8765 --bind 127.0.0.1
```

Then open http://127.0.0.1:8765 in your browser.

## Put it online for free with GitHub Pages

1. Create a new public repository on GitHub, for example `genshin-dps-calculator`.
2. Upload the contents of this folder to the repository root. Use **Add file → Upload files** on the website, or git:

   ```powershell
   git init
   git add .
   git commit -m "Genshin DPS Calculator"
   git branch -M main
   git remote add origin https://github.com/AGENTBATAK/genshin-dps-calculator.git
   git push -u origin main
   ```

3. In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose `main` and `/ (root)`, and save.
4. After about a minute the site is live at `https://AGENTBATAK.github.io/genshin-dps-calculator/`.

Netlify, Cloudflare Pages or Vercel work too: drag this folder onto their dashboard, with no build command.

## Admin page

Everything you'll want to change later lives in `site.json`, and `admin.html` is the editor for it. Open it at `https://AGENTBATAK.github.io/genshin-dps-calculator/admin.html` (it isn't linked from the site and asks search engines not to list it).

**Set it up once:**

1. Make a GitHub token: [GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token](https://github.com/settings/personal-access-tokens/new). Under **Repository access** choose **Only select repositories** and pick this site's repository. Under **Repository permissions** set **Contents** to **Read and write**. Nothing else is needed.
2. On the admin page, fill in your GitHub name, the repository, the branch (`main`) and the token, then press **Load from GitHub**. Tick "Remember the token" only on your own computer.

**Then you can:**

- **Start or end maintenance** with one button each. Add a message and a "back at" time; visitors see the maintenance screen with a countdown within about a minute, and it lifts the same way.
- **Announce a new version:** press **Next version**, write what's new (one line each) and save. Anyone with the site open gets "Version … is ready. Refresh to update.", and returning visitors see the notes once.
- **Change the landing trailer, the featured pair, the trailer gallery, each character's intro video and the endgame guides.** Paste any YouTube link; the page pulls out the video ID and shows its thumbnail, and refuses to save a link it can't read.

**Save to GitHub** commits `site.json` to your repository, and GitHub Pages republishes the site in about a minute. If `site.json` changed on GitHub since you loaded it, the page asks before overwriting. Without a token you can still edit and press **Download site.json**, then upload that file to the repository yourself.

**Security:** this is a static site, so there's no server-side login. The access token is the lock: only someone with a token for your repository can change the live site. The token is kept in your browser and only sent to GitHub. Use a fine-grained token limited to this one repository, give it an expiry, and use **Forget token** on any computer that isn't yours.

The token can change any file in the repository, not just `site.json`, so treat it like a password. Keep two-factor sign-in on for your GitHub account, and if a token ever leaks, delete it on GitHub straight away. Every GitHub Pages site under your name shares one browser origin, so only tick "Remember the token" if this is your only Pages site.

**Browser protections:** both pages carry a Content-Security-Policy that only allows scripts from this site and the three.js CDN, images from Project Amber and YouTube, video frames from YouTube's privacy-enhanced player, and (on the admin page) requests to GitHub's API. There is no inline JavaScript, and all text from `site.json` and the game data is escaped before it's shown. The admin page refuses to run inside another site's frame and sends no referrer.

## Updating the videos by hand

You can also edit `site.json` directly. `videos.hero` is the trailer shown on the landing page when 3D isn't available, `videos.gallery` the trailer gallery, `videos.characters` maps each character's name to the video that plays as their page intro, and `endgame` holds the footer guide sections. Use videos from the [official channel](https://www.youtube.com/@GenshinImpact/videos) for trailers and intros.

The character list came from the official channel's Character Demo, Character Teaser and Snezhnaya Trailers playlists, and every entry was checked with YouTube's oEmbed (uploader and title). Background videos fade in only after YouTube reports they're playing, so a blocked or slow video never covers the art underneath. Videos are embedded with YouTube's privacy-enhanced player (`youtube-nocookie.com`) and are never downloaded or re-hosted.

After changing the site's code (not `site.json`), bump the `?v=` numbers on the CSS and script links in `index.html` so visitors' browsers load the new files.

## Credits

Unofficial fan-made tool, not affiliated with or endorsed by HoYoverse. Genshin Impact, its characters, game images and trailers belong to HoYoverse. Game data and images: Project Amber (gi.yatta.moe). Guide videos belong to their creators.

## How it was built

The site was built in one long conversation with Claude Code. These were the main phases, in order. The [prompt log](PROMPTS.md) has every prompt and what it led to.

### 1. The calculator
- Build a Genshin Impact DPS calculator from scratch that follows the game's damage rules and works for everyone.
- Make it a full website, with every character and their art.
- Make it the best one out there: quality-of-life features and a quick DPS estimate.

### 2. The interface
- The first UI was hard to work with and had too many options. Simplify it and add proper animation.
- Later, a second round: visitors found the calculator confusing. Remove the sample team it started with, show only what a player needs to fill in, and work out the rest.
- Add a separate landing page with character art, and keep the calculator on its own page that updates live as you change things.

### 3. The loading intro
This took the most rounds.
- Spin through the elements, land on a random one, then reveal a character before the site opens.
- Each element should hit the screen in its own way, like fire for Pyro and crystals for Geo, on a black background. Take as long as it needs.
- Use the official element emblems, render it in 3D, keep the brightness down, and make it feel like a Wish.
- Tried a pentagram of stars (too cheap), a slot reel (felt like gambling) and an orbit ring. Feedback that the motion felt janky and not like Genshin led to the current celestial globe and star chart.

### 4. Promo videos
- A 30-second promo, then a 40-second Instagram reel with 3D motion and text, in high quality and without a "link in bio" or other clutter.

### 5. Getting the numbers right
- Fix the DPS not updating live.
- Redesign the constellation and talent controls on the build page.
- Going from C0 to C6 or R1 to R5 barely changed the damage. Make constellations and refinements count, which led to the effect reader described above.

### 6. Weapons
- Clicking a weapon should open a full page with everything about it, like the character pages.
- Give that page a proper backdrop built on the official weapon-type emblem.

### 7. Videos, maintenance and admin
- Use official Genshin videos to bring the site to life, with each character's video playing as the intro on their page.
- Add a maintenance mode and an update notice for new versions.
- Add Spiral Abyss and Stygian Onslaught guide videos at the bottom.
- Add an admin page for changing videos and starting maintenance without touching code.
- Write this README.

## Design decisions

- **Constellations and refinements have to matter.** At first, going from C0 to C6 or R1 to R5 barely changed the numbers, because only base stats were counted. Rather than hand-code hundreds of effects, the calculator reads each constellation and weapon passive and applies the bonuses it can read with confidence, each with its own switch. Xiangling on her own with The Catch now goes from 4,329 DPS at C0 R1 to 6,780 at C6 R5.
- **Ask only what the player knows.** People know their level, weapon and artifacts, not buff uptimes or hit counts. The calculator asks for the first three and works out the rest, then lists the team buffs it counted so nothing is hidden. Reactions the team can set off are counted automatically, and the results list which ones.
- **The intro shouldn't look like gambling.** A slot reel looked flashy but read as a gacha slot machine, the wrong message for a tool meant to help players. It became a celestial globe and star chart, which fits Genshin's constellations. A frame-rate check showed the earlier jank was the motion design, not performance, so the intro is now one continuous eased shot.
- **Embed, don't re-host.** Trailers are official videos embedded from YouTube's privacy-enhanced player, and every video was checked against the official Genshin Impact channel. No HoYoverse video is copied onto this site.
- **An admin page without a server.** The site is static and free to host, so there's no login backend. The admin page edits one file, `site.json`, and commits it through GitHub's API with a fine-grained token limited to this repository. The token stays in the browser and is only sent to GitHub.
- **A real rotation for every character.** The first version guessed hit counts from talent names and came out far too low. All 138 characters now have their own 20-second rotation in `js/rotations.js`, checked against the live talent data, with the reactions and passives that drive their damage.
- **Check the math.** Damage follows the game's formula, and results were compared against hand calculations and hundreds of teams from the gcsim simulator. The known gaps are listed below.

## Honest notes

- Automated tests cover the damage formulas, build-file import, the hand-written data and `site.json`. Whole-team DPS is still compared with the simulator by hand.
- Reading bonuses out of constellation and passive text is a heuristic. It skips anything it can't read with confidence, and assumes effects are active with full stacks.
- Rotations are estimates. They were tuned on 306 teams from [gcsim](https://gcsim.app/), then checked on 130 teams that weren't used for tuning, with the same builds copied in: the median result is 94% of the simulated DPS, and half of the teams land between 82% and 106%. Odette, Sandrone, Zibai, Illuga, Alyosha and the Cryo Traveler were then set against another 31 gcsim teams, and the median went from 70% to 82%; those teams were used for the fixes, so expect a little less elsewhere. Eleven characters, mostly from Snezhnaya, still haven't been checked this way, and the results say so when one of them is in the team. Use it to compare builds and teams, not as an exact in-game number.
- 4-piece set effects assume you use the set as intended, usually with full stacks. The main damage passives count, but some smaller extra hits don't.
- The site depends on Project Amber for game data; if that site is down, the calculator can't load characters.
