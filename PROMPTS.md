# Prompt log

I built this site by directing Claude Code, an AI coding assistant. I didn't write the code by hand: every feature, fix and design change below started as one of my prompts. I reviewed each result in the browser and sent it back when it wasn't right.

This is the full list, in order. The wording is tidied up from what I typed. Where Claude asked a multiple-choice question, my answer is in brackets. The right-hand column says what each prompt led to.

## The calculator

| # | Prompt | What it led to |
|---|---|---|
| 1 | Build a Genshin DPS calculator from scratch that follows all of the game's rules and works for everyone. | The damage engine: the game's damage formula with level, defence and resistance. |
| 2 | Not just a tool: a full website, with every character and their art. | Live data for every character, weapon and artifact set from Project Amber. |
| 3 | [Where should it live? A real website.] | A static site that runs anywhere, with no build step. |
| 4 | Make it the best one ever made, with quality-of-life features and a rough DPS estimate. | Party DPS, the damage sheet, "What to improve" and import from Genshin Optimizer files. |

## The interface

| # | Prompt | What it led to |
|---|---|---|
| 5 | The UI isn't good enough. Make it much better, with proper animation. | A full redesign of the layout and motion. |
| 6 | The UI is too hard to work with and has too many options. | A simpler layout with fewer controls on screen. |
| 7 | Make a landing page. Keep it simple, add character animation, and put the DPS calculator on its own page that updates live as you change things. | A separate home page, and a calculator that recalculates on every change. |

## The loading intro

This part took the most rounds. Each round I watched the result and said what was wrong.

| # | Prompt | What it led to |
|---|---|---|
| 8 | Make it animated, and make the character loading screen the best it can be. | The first animated loading screen. |
| 9 | The loading animation is bad and the delay is too long. Spin through the elements, land on a random one, play a character animation, then open the site. | The element spin and character reveal. |
| 10 | That's too generic. Each element should flash onto the screen in its own way, Pyro with fire, Geo with crystals and so on. Don't rush it. Make the wheel more beautiful and the background black. | A separate effect for each of the seven elements. |
| 11 | The wheel is too basic. Use the official Genshin element emblems. | The game's own emblems in place of drawn icons. |
| 12 | The element effects are still weak. Make them better, or render it in 3D. | The move to a real-time 3D scene (three.js). |
| 13–14 | Too bright. Still too bright, and it doesn't feel like Genshin. | Lower glow and lighting, colours closer to the game. |
| 15–17 | It's still not good. [Worst parts: the wheel, the element effects, the pacing and the reveal. It should feel like a Wish.] | A rework modelled on the game's Wish animation. |
| 18 | It's good, but it needs more animation. | More motion in the reveal. |
| 19 | The pentagram of stars looks cheap. Make it a slot wheel. | A slot-reel version. |
| 20–21 | The slot wheel feels like gambling. [Use an orbit ring.] | The reel dropped for an orbit ring. |
| 30–31 | The intro still isn't right. [It looks cheap, has no Genshin feel and the motion is janky.] | The current version: a celestial globe and star chart in one smooth shot. |

## Promo videos

| # | Prompt | What it led to |
|---|---|---|
| 22 | Make a short reel of it, about 30 seconds. | A 30-second promo video. |
| 23 | Make it for Instagram: 3D effects and animated text, something big in 40 seconds. | A 40-second vertical reel. |
| 24–25 | No "link in bio". Make it high quality and leave out anything unnecessary. | A cleaner, sharper re-cut. |

## Getting the numbers right

| # | Prompt | What it led to |
|---|---|---|
| 26 | The DPS isn't updating live. | Fixed labels on the party cards that weren't refreshing. |
| 27 | (A screenshot of the build panel) What is this? | Redesigned constellation and talent controls. |
| 28 | Damage barely changes between C0 and C6, or between R1 and R5. Recheck it. | The effect reader, which applies constellation and weapon passive bonuses. Xiangling with The Catch now goes from 6,603 to 9,821 DPS. |
| 29 | Is this good as a portfolio project? | A review: deploy it, and be ready to explain how it works. |

## Weapons

| # | Prompt | What it led to |
|---|---|---|
| 32 | Clicking a weapon should open a full page with everything about it, like the character pages. | Weapon pages with stats by level, the passive at R1 to R5, ascension costs, who can use it and the story. |
| 33–34 | The background is plain, and this ring looks cheap. Use the official emblem. | A backdrop built on the game's weapon-type emblem and rarity colour. |

## Videos, maintenance and admin

| # | Prompt | What it led to |
|---|---|---|
| 35 | Use official Genshin videos to bring the site to life, add a maintenance mode for new versions, put Spiral Abyss and Stygian Onslaught videos at the bottom, and write a README with my prompts. | Embedded trailers, maintenance mode and update notice, the endgame guide section and the README. |
| 36 | No, play each character's video as the intro on their page, not as a placeholder. | Each character page opens with that character's official video playing. |
| 37 | Give me admin access so I can change the YouTube links and start maintenance later. | The admin page, which saves changes to GitHub. |
| 38 | Deploy it to GitHub Pages. | This repository. |
