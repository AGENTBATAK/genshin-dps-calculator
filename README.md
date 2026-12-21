# Genshin DPS Calculator

A free, unofficial Genshin Impact damage and DPS calculator with every character, weapon and artifact set, a live 3D intro, and official trailers. It's plain HTML, CSS and JavaScript, with no build step and no server code.

This is a **vibe-coded project**: it was built through a conversation with an AI coding assistant (Claude Code), from the prompts listed at the end of this file. The prompts are quoted exactly as they were typed.

## Features

- **Calculator:** build a team of four with level, constellation, talent levels, weapon (level and refinement) and artifacts (sets, main stats, substats). Add hits from each character's real talents, pick reactions, and read damage and DPS, which update live as you change anything.
- **Constellations and weapon passives count:** the calculator reads the text of your unlocked constellations and your weapon's passive at its refinement, and applies the plain bonuses it finds (ATK, HP, DEF, CRIT, Elemental Mastery, DMG Bonus by element or attack type, enemy RES decreases, ATK from Max HP or Energy Recharge). Each one can be switched off on the build page.
- **Quick DPS estimate:** one button builds a rough rotation for the whole team, which you then refine.
- **Damage sheet and What to improve:** every talent hit's damage with your build, the next substat roll ranked by DPS gained, and a search over all main-stat combinations.
- **Team buffs:** one-tap set, weapon and support buffs, using the supports' real stats and talent levels.
- **Import:** load your real builds from a GOOD file (Genshin Optimizer, Inventory Kamera, Irminsul).
- **My teams, Pin to compare, share links, undo and redo.**
- **Characters:** every playable character with base stats at every level, talent multipliers for every talent level, passives and constellations. Each page opens with the character's official trailer or demo playing muted as the header intro (111 characters), with a button to watch it with sound; the few launch characters without a wide official video show their splash art.
- **Weapons:** a page for every weapon with its wish art, stats at every level, passive at R1–R5 with the bonuses the calculator applies, ascension materials and Mora per phase, refinement costs, who can wield it, its story, and one-click equip.
- **Artifacts:** every set with its 2-piece and 4-piece effects.
- **3D loading intro:** a gold celestial globe, an astrolabe ring of the seven official element emblems, the chosen element's star chart, and a dive into its light where a random 5★ character is revealed. Built with three.js; a 2D version runs where WebGL isn't available, and it's skipped for anyone who prefers reduced motion.
- **Official trailers:** the landing page plays the latest version trailer muted in the background and has a gallery of official trailers, all embedded from the official Genshin Impact YouTube channel.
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
| `js/data.js` | Loads and parses data from Project Amber, computes stats from growth curves, and reads effects out of constellation and passive text |
| `js/app.js` | Views, state, saving, share links, videos, maintenance and update checks |
| `js/intro3d.js` | The 3D loading intro (three.js, loaded from a CDN) |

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
- **Change the landing trailer, the trailer gallery, each character's intro video and the endgame guides.** Paste any YouTube link; the page pulls out the video ID and shows its thumbnail, and refuses to save a link it can't read.

**Save to GitHub** commits `site.json` to your repository, and GitHub Pages republishes the site in about a minute. If `site.json` changed on GitHub since you loaded it, the page asks before overwriting. Without a token you can still edit and press **Download site.json**, then upload that file to the repository yourself.

**Security:** this is a static site, so there's no server-side login. The access token is the lock: only someone with a token for your repository can change the live site. The token is kept in your browser and only sent to GitHub. Use a fine-grained token limited to this one repository, give it an expiry, and use **Forget token** on any computer that isn't yours.

## Updating the videos by hand

You can also edit `site.json` directly. `videos.hero` is the trailer behind the landing page, `videos.gallery` the trailer gallery, `videos.characters` maps each character's name to the video that plays as their page intro, and `endgame` holds the footer guide sections. Use videos from the [official channel](https://www.youtube.com/@GenshinImpact/videos) for trailers and intros.

The character list came from the official channel's Character Demo, Character Teaser and Snezhnaya Trailers playlists, and every entry was checked with YouTube's oEmbed (uploader and title). Background videos fade in only after YouTube reports they're playing, so a blocked or slow video never covers the art underneath. Videos are embedded with YouTube's privacy-enhanced player (`youtube-nocookie.com`) and are never downloaded or re-hosted.

After changing the site's code (not `site.json`), bump the `?v=` numbers on the CSS and script links in `index.html` so visitors' browsers load the new files.
## Credits

Unofficial fan-made tool, not affiliated with or endorsed by HoYoverse. Genshin Impact, its characters, game images and trailers belong to HoYoverse. Game data and images: Project Amber (gi.yatta.moe). Guide videos belong to their creators.

## How it was built

The whole site was built by prompting Claude Code. These are the requests that shaped it, in the order they were made, with the wording cleaned up.

### 1. The calculator
- Build a Genshin Impact DPS calculator from scratch that follows the game's damage rules and works for everyone.
- Make it a full website, with every character and their art.
- Make it the best one out there: quality-of-life features and a quick DPS estimate.

### 2. The interface
- The first UI was hard to work with and had too many options. Simplify it and add proper animation.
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

### The prompts

Every prompt, in order, with spelling and wording tidied up. Answers to Claude's multiple-choice questions are in brackets.

1. Build a Genshin DPS calculator from scratch that follows all of the game's rules and works for everyone.
2. Not just a tool: a full website, with every character and their art.
3. [Where should it live? A real website.]
4. Make it the best one ever made, with quality-of-life features and a rough DPS estimate.
5. The UI isn't good enough. Make it much better, with proper animation.
6. The UI is too hard to work with and has too many options.
7. Make a landing page. Keep it simple, add character animation, and put the DPS calculator on its own page that updates live as you change things.
8. Make it animated, and make the character loading screen the best it can be.
9. The loading animation is bad and the delay is too long. Spin through the elements, land on a random one, play a beautiful character animation, then open the site.
10. That's too generic. Each element should flash onto the screen in its own way, Pyro with fire, Geo with crystals and so on, and then the character appears. Don't rush it. Make the wheel more beautiful and the background black.
11. The wheel is dull and too basic. Use the official Genshin element emblems.
12. The wheel is still generic and the element effects are weak. Make them better, or render it in 3D. Do you need Blender?
13. Too bright.
14. Still too bright, and the element effects are dull. It doesn't feel like Genshin.
15. Do you need Blender?
16. It's still not good.
17. [Which parts are worst? The wheel, the element effects, the pacing and the character reveal. What should it feel like? A Wish animation.]
18. It's good, but it needs more animation.
19. The pentagram of stars looks cheap. Make it a slot wheel.
20. The slot wheel feels like gambling.
21. Use an orbit ring.
22. Make a short reel of it, about 30 seconds, with animation.
23. Make it for Instagram: 3D effects and animated text, something big in 40 seconds.
24. No "link in bio". Make it high quality and leave out anything unnecessary.
25. Use your video editing skills.
26. The DPS isn't updating live.
27. (With a screenshot of the build panel) What is this?
28. Damage barely changes between C0 and C6, or between R1 and R5. Recheck it.
29. Is this good as a vibe-coded portfolio project?
30. The landing animation is bad.
31. [Which animation? The loading intro. What's wrong? It looks cheap, has no Genshin feel and the motion is janky.]
32. Clicking a weapon should open a full page with everything about it, like the character pages.
33. The weapon page background is plain.
34. Use the official Genshin emblem instead; this ring looks cheap.
35. The site feels plain. Use official Genshin videos to bring it to life, add a maintenance mode for new versions, put Spiral Abyss and Stygian Onslaught video links at the bottom, and write a README for this vibe-coded project with my prompts.
36. No, play each character's video as the intro on their page, not as a placeholder.
37. Give me admin access so I can change the YouTube links and start maintenance in the future.
38. Deploy it to GitHub Pages.
39. Clean up the prompts in the README.

## Honest notes

- The damage formulas were checked against hand calculations and the game's numbers for a few characters and weapons, but there are no automated tests yet.
- Reading bonuses out of constellation and passive text is a heuristic. It skips anything it can't read with confidence, and assumes effects are active with full stacks.
- The site depends on Project Amber for game data; if that site is down, the calculator can't load characters.
