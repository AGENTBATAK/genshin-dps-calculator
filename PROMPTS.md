# Prompt log

I built this site by directing Claude Code, an AI coding assistant. I didn't write the code by hand: every feature, fix and design change below started as one of my prompts. I reviewed each result in the browser and sent it back with feedback when it wasn't right.

This is the full list, in order. Each prompt is rewritten here in clear, professional language. What it asked for, and the order, are unchanged. Where Claude asked a multiple-choice question, my answer is in brackets. The right-hand column says what each prompt led to.

## The calculator

| # | Prompt | What it led to |
|---|---|---|
| 1 | Build a Genshin Impact DPS calculator from scratch. It must follow the game's damage rules exactly and work for any player. | The damage engine: the game's damage formula with level, defence and resistance. |
| 2 | Scope it as a full website rather than a single tool, with a page and official art for every character. | Live data for every character, weapon and artifact set from Project Amber. |
| 3 | [Hosting: a real website.] | A static site that runs anywhere, with no build step. |
| 4 | Aim for the best calculator available. Prioritise quality-of-life features and give a quick DPS estimate. | Party DPS, the damage sheet, "What to improve" and import from Genshin Optimizer files. |

## The interface

| # | Prompt | What it led to |
|---|---|---|
| 5 | The current UI doesn't meet the bar. Redesign it, with purposeful animation. | A full redesign of the layout and motion. |
| 6 | The interface is hard to use and shows too many options at once. Simplify it. | A simpler layout with fewer controls on screen. |
| 7 | Add a simple landing page with character animation. Move the calculator to its own page and have results update live as inputs change. | A separate home page, and a calculator that recalculates on every change. |

## The loading intro

This part took the most rounds. After each one I reviewed the result and gave specific feedback.

| # | Prompt | What it led to |
|---|---|---|
| 8 | Animate the loading screen and make the character reveal a highlight of the site. | The first animated loading screen. |
| 9 | The loading sequence drags. Restructure it: cycle through the elements, settle on one at random, reveal a character, then open the site. | The element spin and character reveal. |
| 10 | The effects feel generic. Give each element its own entrance, such as fire for Pyro and crystals for Geo, on a black background. Favour a deliberate pace over speed, and refine the wheel. | A separate effect for each of the seven elements. |
| 11 | Replace the drawn icons with the official Genshin element emblems. | The game's own emblems in place of drawn icons. |
| 12 | The effects still lack impact. Improve them, or move the scene to real-time 3D. | The move to a real-time 3D scene (three.js). |
| 13–14 | Reduce the overall brightness, which is overexposed, and bring the look closer to Genshin's art style. | Lower glow and lighting, colours closer to the game. |
| 15–17 | The sequence still isn't working. [Main issues: the wheel, the element effects, the pacing and the reveal. Target feel: the game's Wish animation.] | A rework modelled on the game's Wish animation. |
| 18 | Good progress. Add more motion to the reveal. | More motion in the reveal. |
| 19 | The star-pattern layout looks low quality. Try a slot-reel format. | A slot-reel version. |
| 20–21 | The slot reel reads as gambling, which is the wrong association. [Replace it with an orbit ring.] | The reel dropped for an orbit ring. |
| 30–31 | The intro still falls short. [Issues: it looks low quality, lacks Genshin's character and the motion is uneven.] | The current version: a celestial globe and star chart in one smooth shot. |

## Promo videos

| # | Prompt | What it led to |
|---|---|---|
| 22 | Produce a short promo video of about 30 seconds that shows off the animation. | A 30-second promo video. |
| 23 | Adapt it as a 40-second Instagram reel, with 3D motion and animated text. | A 40-second vertical reel. |
| 24–25 | Remove the "link in bio" call to action, raise the video quality and cut anything that doesn't serve the reel. | A cleaner, sharper re-cut. |

## Getting the numbers right

| # | Prompt | What it led to |
|---|---|---|
| 26 | Bug: the DPS figures don't update live when the build changes. | Fixed labels on the party cards that weren't refreshing. |
| 27 | (With a screenshot) The build panel layout is confusing. Rework it. | Redesigned constellation and talent controls. |
| 28 | Damage barely changes between C0 and C6, or between R1 and R5. Audit how constellations and refinements are applied. | The effect reader, which applies constellation and weapon passive bonuses. Xiangling with The Catch now goes from 6,603 to 9,821 DPS. |
| 29 | Assess whether this holds up as an AI-assisted portfolio project. | A review: deploy it, and be ready to explain how it works. |

## Weapons

| # | Prompt | What it led to |
|---|---|---|
| 32 | Make each weapon open its own detail page, as complete as the character pages. | Weapon pages with stats by level, the passive at R1 to R5, ascension costs, who can use it and the story. |
| 33–34 | The weapon page background is too plain, and the ring design looks low quality. Use the official emblem instead. | A backdrop built on the game's weapon-type emblem and rarity colour. |

## Videos, maintenance and admin

| # | Prompt | What it led to |
|---|---|---|
| 35 | Use official Genshin videos to add life to the site. Add a maintenance mode for new releases, a section of Spiral Abyss and Stygian Onslaught guide videos at the bottom, and a README that documents the prompts. | Embedded trailers, maintenance mode and update notice, the endgame guide section and the README. |
| 36 | Correction: each character's video should play as the intro on their page, not as a placeholder. | Each character page opens with that character's official video playing. |
| 37 | Add an admin page so I can manage the YouTube links and start maintenance without editing code. | The admin page, which saves changes to GitHub. |
| 38 | Deploy the site to GitHub Pages. | This repository. |
| 39 | Simplify the calculator so anyone can use it without help, and remove the preloaded characters, which confuse visitors. | An empty start with four slots, one short form per character, buffs and set effects that switch themselves on, and everything else folded away under Advanced. |
| 40 | The DPS figures are not accurate. Audit and correct the calculation. | Hand-written rotations for all 138 characters, automatic reactions, more team buffs and passives, sensible default builds, and a comparison with 439 published team figures. |
| 41 | The DPS still reads low, so recheck the calculator. Give the landing page a 3D scene with bloom, lighting and foliage. | Rotations tuned against the gcsim simulator, about 60 weapon passives that were missing or misread, realistic default builds, and a live 3D meadow behind the landing page. |
| 42 | Make sure the team slots are empty whenever the site opens. | The calculator always opens with four empty slots, with a button to bring back the last team. |
| 43 | Choose the next goal yourself and keep improving the site in rounds. | An audit first, then fixes for what it found: a build import that ignored real substats, 24 automated tests on every pull request, a note on less certain numbers, and a preview card for shared links. |
| 44 | Build the next version from the to-do list. | Six of the newest characters checked against simulator teams, with missing team bonuses added; an opening that plays once a day; and a side-by-side team comparison. |
| 45 | Feature Zhongli and Neuvillette using their official YouTube videos. | A split feature on the landing page with both official character videos playing, and a setting on the admin page to change the pair. |
| 46 | Surround the featured pair with 3D effects without losing sight of what the site is for. | Live 3D stone and water around the two videos, with each character's DPS and a button to add them to the team. |
| 47 | Show artifact sets clearly with photos when building a character, add a dictionary, and improve the navigation bar. | A photo picker that ranks sets by DPS, pictures of all five pieces, a 77-word dictionary, site-wide search, and a top bar with icons and a phone menu. |
| 48 | The calculations are wrong. Study everything. | An audit of every layer against simulator data, character by character: hit counts for about 80 characters, 45 missing team buffs, reaction counts and several bugs corrected, then checked on 131 teams that weren't used for the fixes. |
