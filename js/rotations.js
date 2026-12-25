// How each character is normally played, per 20 seconds: which hits land and how often, the bonuses their own
// talents give them, and a suitable artifact set. Written by hand from the talent text and common play patterns,
// because hit counts can't be read from a talent table. Counts are for one enemy and ordinary play, not perfect play.
//
// all  hits they land whether or not they stay on the field      off  only while someone else is on the field
// on   extra hits when they're the one who stays on the field    need seconds the "on" hits take (default 13)
// ft   seconds of field time they use otherwise (default 2)      fx   bonuses from their own talents (list, or a function of the team)
// set  artifact set      b  sands, goblet, circlet               sw   Swirls triggered      tr  which reaction they're built to trigger
//
// A hit is [label, count, options]. Labels are "slot:talent line" without the word DMG; "N3" means hits 1 to 3 of the combo.
// Counts and options can also be functions of the team. "+Name" is an extra hit from a passive: pct is its percent of stat (ATK unless named), and field: true gives it to whoever is on the field.
// Options: v    share of these hits that react when the team allows it (Vaporize, Melt, Aggravate, Spread)
//          bm   multiplier on the hit's scaling, as a number or a talent value        add  extra scaling: [stat, percent or talent value]
//          el / cat  element or attack type, where the talent table doesn't say       c    counts by constellation: {2: 45}
//          when 'sc' | 'ss' | 'st' | 'no': only with Stellar-Conduct, Stellar Swirl, either, or neither;  'lunar' | 'nolunar'
//          lu   counts as this Lunar or Stellar reaction's damage               fl   flat damage added to it, as a percent of DEF
// A talent value is [slot, text in the talent line, multiplier].
(function () {
  'use strict';
  const CW = 'Crimson Witch of Flames', EMB = 'Emblem of Severed Fate', GT = 'Golden Troupe', NOB = 'Noblesse Oblige', VV = 'Viridescent Venerer', MH = 'Marechaussee Hunter',
    BS = 'Blizzard Strayer', OBS = 'Obsidian Codex', DM = 'Deepwood Memories', GD = 'Gilded Dreams', HUSK = 'Husk of Opulent Dreams', GLAD = "Gladiator's Finale",
    WT = "Wanderer's Troupe", HOD = 'Heart of Depth', SHIM = "Shimenawa's Reminiscence", SCR = 'Scroll of the Hero of Cinder City', TF = 'Thundering Fury', TOM = 'Tenacity of the Millelith',
    NSU = "Night of the Sky's Unveiling", FIN = 'Finale of the Deep Galleries', LNO = "Long Night's Oath", FRAG = 'Fragment of Harmonic Whimsy';
  const EM3 = 'em,em,em';
  const own = (v, when = '') => ['ele', v, when];
  // Pyro, Hydro, Electro and Cryo: how many kinds are in the team, and the one most of the team shares.
  const PHEC = ['Pyro', 'Hydro', 'Cryo', 'Electro'], PH = x => PHEC.filter(e => x.n[e]).length, PEL = x => PHEC.filter(e => x.n[e]).sort((a, b) => x.n[b] - x.n[a])[0] || 'Anemo';
  // Varka's and Skirk's own damage multipliers, which depend on the team.
  const VK = x => x.n.Anemo > 1 && PHEC.some(e => x.n[e] > 1) ? 2.2 : x.n.Anemo > 1 || PHEC.some(e => x.n[e] > 1) ? 1.4 : 1;
  const cold = x => Math.min(3, (x.n.Hydro || 0) + (x.n.Cryo || 1) - 1), SKN = x => [1, 1.1, 1.2, 1.7][cold(x)], SKB = x => [1, 1.05, 1.15, 1.6][cold(x)];

  const R = {
    // ---------------- Pyro ----------------
    'Hu Tao': { all: [['sk:Blood Blossom', 3, { v: 0.5 }], ['bu:Low HP Skill', 1, { v: 1 }]], on: [['na:1-Hit', 9, { v: 0 }], ['na:Charged Attack', 9, { v: 1 }]], need: 10,
      fx: [['conv:hp', ['sk', 'ATK Increase', 1], 'in Paramita Papilio'], own(0.33, 'below 50% HP')], set: CW, b: 'hpP,ele,cr' },
    Yoimiya: { all: [['bu:Skill', 1], ['bu:Aurous Blaze Explosion', 5, { v: 0.6 }]], on: [['na:N5', 4, { v: 0.4, el: 'Pyro', bm: ['sk', 'Blazing Arrow', 1] }]], need: 11, fx: [own(0.2, 'ten stacks')], set: SHIM },
    Arlecchino: { all: [['sk:Spike', 1], ['sk:Cleave', 1, { v: 1 }], ['sk:Blood-Debt Directive', 2, { v: 0 }], ['bu:Skill', 1, { v: 1 }]], on: [['na:N3', 7, { v: 0.4, el: 'Pyro', add: ['atk', ['na', 'Masque of the Red Death', 0.9]] }]], need: 14, fx: [own(0.4, 'in combat')], set: FRAG },
    Diluc: { all: [['sk:N3', 2, { v: 0.6 }], ['bu:Slashing', 1, { v: 1 }], ['bu:DoT', 3], ['bu:Explosion', 1, { v: 1 }]], on: [['na:N3', 5, { v: 0.4, el: 'Pyro' }]], ft: 5, need: 10, fx: [own(0.2, 'after the burst')], set: CW },
    Klee: { all: [['sk:Jumpy Dumpty', 3], ['sk:Mine', 6, { v: 0.2 }], ["bu:Sparks 'n' Splash", 13]], on: [['na:1-Hit', 7.5, { v: 0.4 }], ['na:Charged Attack', 5.5, { v: 0.5 }]], need: 13, fx: [['ca', 0.5, 'with an Explosive Spark']], set: CW },
    Yanfei: { all: [['sk:Skill', 2, { v: 0.6 }], ['bu:Skill', 1, { v: 1 }]], on: [['na:N3', 5, { v: 0.2 }], ['na:Charged Attack (4)', 5, { v: 0.6 }]], need: 14, fx: [own(0.15, 'after a Charged Attack'), ['ca', ['bu', 'Charged Attack DMG Bonus', 1], 'after the burst']], set: CW },
    Lyney: { all: [['bu:Skill', 0.9, { v: 0.7 }], ['bu:Explosive Firework', 0.9, { v: 0.7 }]], on: [['sk:Skill', 1, { v: 0.7, add: ['atk', ['sk', 'Skill DMG Bonus', 4]] }], ['na:Prop Arrow', 4.8, { v: 0.7, el: 'Pyro', cat: 'ca' }], ['na:Pyrotechnic Strike', 5.8, { v: 0.5, el: 'Pyro', cat: 'ca', add: ['atk', 80] }], ['na:Spiritbreath Thorn', 2]], off: [['sk:Skill', 1, { add: ['atk', ['sk', 'Skill DMG Bonus', 2]] }]], need: 12, fx: x => [['all', Math.min(1, 0.6 + 0.2 * ((x.n.Pyro || 1) - 1)), 'against enemies affected by Pyro']], set: MH },
    Gaming: { all: [['bu:Suanni Man Chai Smash', 1, { v: 1 }]], off: [['sk:Plunging Attack: Charmed Cloudstrider', 2, { v: 1, cat: 'plunge' }]], on: [['na:N2', 1], ['sk:Plunging Attack: Charmed Cloudstrider', 7, { v: 0.9, cat: 'plunge' }]], need: 14, fx: [['plunge', 0.2, 'above 50% HP']], set: MH },
    Mavuika: { all: [['sk:Skill', 1, { v: 1 }], ['bu:Skill', 1, { v: 1, add: ['atk', ['bu', 'Sunfell Slice', 200]] }], ['sk:Flamestrider Charged Attack Cyclic', 1, { v: 0.4, cat: 'ca', add: ['atk', ['bu', 'Flamestrider Charged Attack DMG Bonus', 200]] }]],
      off: [['sk:Ring of Searing Radiance', 5], ['sk:Flamestrider Sprint', 1]], on: [['sk:Flamestrider Charged Attack Cyclic', 10, { v: 0.4, cat: 'ca', add: ['atk', ['bu', 'Flamestrider Charged Attack DMG Bonus', 200]] }], ['sk:Flamestrider Sprint', 7], ['sk:Ring of Searing Radiance', 3]], ft: 3, need: 11, fx: [['atkP', 0.3, 'after a Nightsoul Burst'], ['all', 0.2, 'after the burst, fading']], set: OBS },
    Xiangling: { all: [['sk:Flame', 4, { v: 0.5 }], ['bu:1-Hit Swing', 1], ['bu:2-Hit Swing', 1], ['bu:3-Hit Swing', 1], ['bu:Pyronado', 9, { v: 0.9, c: { 4: 12 } }]], set: EMB, b: 'er,ele,cr' },
    Bennett: { all: [['sk:Press', 1.5], ['bu:Skill', 1, { v: 1 }]], ft: 3, set: NOB },
    Thoma: { all: [['sk:Skill', 1], ['bu:Skill', 1], ['bu:Fiery Collapse', 12, { v: 0.4 }]], set: EMB, tr: 'Burgeon' },
    Chevreuse: { all: [['sk:Hold', 1], ['sk:Overcharged Ball', 1], ['bu:Explosive Grenade', 1], ['bu:Secondary Explosive Shell', 4]], set: NOB, b: 'hpP,ele,cr' },
    Dehya: { all: [['sk:Indomitable Flame', 1], ['sk:Ranging Flame', 1], ['sk:Field', 5]], on: [["bu:Flame-Mane's Fist", 9, { v: 0.4 }], ['bu:Incineration Drive', 1, { v: 1 }]], need: 5, set: EMB },
    Nicole: { all: [['sk:Skill', 1], ['bu:Skill', 1], ['+Arcane Projection', 4, { field: true, pct: 171, v: 0.5 }]], set: NOB },
    Durin: { all: [['sk:Transmutation: Denial of Darkness', 1, { when: 'dark' }], ['bu:Principle of Darkness: As the Stars Smolder', 1, { when: 'dark', v: 1, rxb: 40 }], ['bu:Dragon of Dark Decay', 15, { when: 'dark', bm: 1.5, v: 0.5, rxb: 40 }], ['sk:Transmutation: Confirmation of Purity', 1, { when: 'light' }], ['bu:Principle of Purity: As the Light Shifts', 1, { when: 'light' }], ['bu:Dragon of White Flame', 16, { when: 'light', bm: 1.45 }]], set: EMB },
    Amber: { all: [['sk:Explosion', 1], ['bu:Total Fiery Rain', 1]], on: [['na:Fully-Charged Aimed Shot', 7, { v: 0.7 }]], need: 14, set: EMB },
    Xinyan: { all: [['sk:Swing', 1], ['sk:DoT', 4], ['bu:Skill', 1, { el: 'Physical' }], ['bu:Pyro DoT', 6]], set: EMB },
    'Traveler (Pyro)': { all: [['sk:Hold', 1], ['bu:Skill', 1]], off: [['sk:Hold', 4]], set: SCR },
    // ---------------- Hydro ----------------
    Xingqiu: { all: [['sk:Skill', 1], ['bu:Sword Rain', 34, { c: { 2: 41, 6: 55 } }]], fx: [own(0.2)], set: EMB },
    Yelan: { all: [['sk:Skill', 2], ['na:Breakthrough Barb', 1, { el: 'Hydro' }], ['bu:Skill', 1], ['bu:Exquisite Throw', 15]], ft: 3, fx: x => [['hpP', 0.06 * Math.min(3, x.els) + (x.els > 3 ? 0.12 : 0), 'from different elements in the team']], set: EMB, b: 'hpP,ele,cr' },
    Mona: { all: [['sk:DoT', 4], ['sk:Explosion', 1], ['bu:Illusory Bubble Explosion', 1]], fx: [own(0.3, 'from Energy Recharge')], set: NOB },
    Tartaglia: { all: [['bu:Skill: Melee', 1, { v: 1 }], ['bu:Riptide Blast', 1]], on: [['sk:Stance Change', 1], ['sk:N3', 4, { v: 0.35, cat: 'na' }], ['sk:Charged Attack', 4, { v: 0.35, cat: 'ca' }], ['na:Riptide Burst', 4, { el: 'Hydro', cat: 'skill' }]], need: 11, set: HOD },
    'Kamisato Ayato': { all: [['sk:Water Illusion', 1], ['bu:Bloomwater Blade', 34]], on: [['sk:Shunsuiken 1-Hit', 7, { cat: 'na', v: 0.2, add: ['hp', ['sk', 'Namisen', 4]] }], ['sk:Shunsuiken 2-Hit', 7, { cat: 'na', v: 0.2, add: ['hp', ['sk', 'Namisen', 4]] }], ['sk:Shunsuiken 3-Hit', 7, { cat: 'na', v: 0.2, add: ['hp', ['sk', 'Namisen', 4]] }]], need: 10, fx: [['na', ['bu', 'Normal Attack DMG Bonus', 1], "in the burst's field"]], set: HOD },
    'Sangonomiya Kokomi': { all: [['sk:Ripple', 8], ['bu:Skill', 1]], on: [['na:N3', 5, { add: ['hp', ['bu', 'Normal Attack DMG Bonus', 1.6]] }]], need: 10, set: TOM, b: 'hpP,ele,heal' },
    Neuvillette: { all: [['sk:Skill', 1], ['bu:Skill', 1], ['bu:Waterfall', 2]], on: [['na:Charged Attack: Equitable Judgment', 26, { bm: 1.5 }]], need: 15, ft: 3, fx: [own(0.3, 'from high HP')], set: MH, b: 'hpP,ele,cr' },
    Furina: { all: [['sk:Ousia Bubble', 1], ['sk:Gentilhomme Usher', 6, { bm: 1.4 }], ['sk:Surintendante Chevalmarin', 12, { bm: 1.4 }], ['sk:Mademoiselle Crabaletta', 4, { bm: 1.4 }], ['bu:Skill', 1]], fx: [['skill', 0.25, 'from Max HP']], set: GT, b: 'hpP,hpP,cr' },
    Nilou: { all: [['sk:Skill', 1], ['sk:Sword Whirling Steps 1-Hit', 1], ['sk:Sword Whirling Steps 2-Hit', 1], ['sk:Luminous Water Wheel', 1], ['bu:Skill', 1], ['bu:Lingering Aeon', 1]], set: TOM, b: 'hpP,hpP,hpP' },
    Barbara: { all: [['sk:Droplet', 2]], set: TOM, b: 'hpP,hpP,heal' },
    Candace: { all: [['sk:Charged Up', 1], ['bu:Skill', 1], ['bu:Wave Impact', 3]], set: NOB, b: 'hpP,ele,cr' },
    Sigewinne: { all: [['sk:Bolstering Bubblebalm', 5], ['bu:Skill', 5]], ft: 4, set: GT, b: 'hpP,ele,cr' },
    Mualani: { all: [['bu:Skill', 0.8, { v: 0.9, add: ['hp', 45] }]], on: [["sk:Sharky's Bite Base", 3.8, { v: 0.95, cat: 'na', add: ['hp', ['sk', 'Wave Momentum', 8]] }]], need: 10, set: OBS, b: 'hpP,ele,cr' },
    Columbina: { all: [['sk:Skill', 1], ['sk:Gravity Ripple: Continuous', 10], ['bu:Skill', 1], ['sk:Gravity Interference: Lunar-Charged', 4, { when: 'lc', sh: 1 }], ['sk:Gravity Interference: Lunar-Bloom', 13, { when: 'lb', sh: 1 }], ['sk:Gravity Interference: Lunar-Crystallize', 4, { when: 'lz', sh: 1 }]], fx: [['cr', 0.15, 'three stacks']], on: [['na:Moondew Cleanse', 18, { when: 'lunar' }]], need: 12, set: NSU, b: 'hpP,ele,cr' },
    Aino: { all: [['sk:Stage 1', 2], ['sk:Stage 2', 2], ['bu:Water Ball', 14, { add: ['em', 50] }]], set: 'Instructor', b: 'em,ele,cr' },
    Dahlia: { all: [['sk:Skill', 2], ['bu:Skill', 1]], set: NOB },
    Vodyanitsa: { all: [['sk:Skill', 1], ["sk:Horn of Spring's Call", 5], ['bu:Skill', 1, { bm: 2.05 }]], set: TOM, b: 'hpP,ele,cr' },
    'Traveler (Hydro)': { all: [['sk:Torrent Surge', 1], ['sk:Dewdrop', 6], ['bu:Skill', 8]], ft: 4, set: NOB },
    // ---------------- Electro ----------------
    'Raiden Shogun': { all: [['sk:Skill', 1], ['bu:Musou no Hitotachi Base', 1, { v: 1, add: ['atk', ['bu', 'Resolve Bonus', 55]] }], ['bu:N3', 4, { v: 0.35, add: ['atk', ['bu', 'Resolve Bonus', 10.2]] }], ['bu:Charged Attack', 3, { v: 0.35, add: ['atk', ['bu', 'Resolve Bonus', 20.4]] }], ['sk:Coordinated ATK', 17, { v: 0.4 }]], ft: 8, need: 8, on: [],
      fx: [own(0.24, 'from Energy Recharge'), ['burst', ['sk', 'Elemental Burst DMG Bonus', 90], 'from the Eye of Stormy Judgment']], set: EMB, b: 'er,ele,cr', tr: 'Hyperbloom' },
    Fischl: { all: [["sk:Oz's ATK", 14, { v: 0.35, c: { 6: 18 } }], ['sk:Summoning', 1], ['bu:Falling Thunder', 1], ['+Thundering Retribution', 10, { pct: 80, cat: 'skill', v: 0.7, when: 'elec' }], ['+Evernight Raven', 0, { pct: 30, cat: 'other', v: 0.3, c: { 6: 13 } }]], set: GT },
    Beidou: { all: [['sk:Base', 1, { add: ['atk', ['sk', 'DMG Bonus on Hit Taken', 2]] }], ['bu:Skill', 1], ['bu:Lightning', 13, { v: 0.4 }]], set: EMB },
    'Yae Miko': { all: [['sk:Sesshou Sakura: Level 3', 19, { v: 0.5 }], ['bu:Skill', 0.8], ['bu:Tenko Thunderbolt', 2.3, { v: 1 }], ['+Edict of Cleansing', 8, { when: 'sup', pct: 80, cat: 'skill' }], ['+Edict of Cleansing, Stellar-Conduct', 8, { when: 'sc', pct: 200, lu: 'Stellar-Conduct' }]], ft: 4, fx: [['skill', 0.12, 'from Elemental Mastery']], set: GT },
    'Kuki Shinobu': { all: [['sk:Skill', 1], ['sk:Grass Ring of Sanctification', 9, { v: 0.4, add: ['em', 25] }]], set: GD, b: EM3, tr: 'Hyperbloom' },
    Keqing: { all: [['sk:Lightning Stiletto', 2, { v: 0.5 }], ['sk:Slashing', 2, { v: 0.8 }], ['bu:Skill', 1], ['bu:Consecutive Slash', 1, { v: 0.35 }], ['bu:Last Attack', 1, { v: 1 }]], on: [['na:1-Hit', 8, { v: 0.3 }], ['na:Charged Attack', 8, { v: 0.45 }]], ft: 5, need: 9, fx: [['cr', 0.15, 'after the burst']], set: TF },
    Cyno: { all: [], on: [['bu:N3', 8, { v: 0.4, cat: 'na', add: ['em', 150] }], ['sk:Mortuary Rite', 3.6, { v: 0.8 }], ['+Duststalker Bolt', 8, { v: 0.35, pct: 100, cat: 'skill', add: ['em', 250] }]], off: [['sk:Skill', 2]], need: 13, ft: 2, fx: [['em', ['bu', 'Elemental Mastery Bonus', 1], 'during the burst'], ['skill', 0.35, 'with Endseer']], set: GD, b: 'em,ele,cr' },
    Clorinde: { all: [['bu:Skill', 1, { v: 0.3, add: ['atk', 300] }]], on: [['sk:Swift Hunt (2)', 21, { v: 0.35, cat: 'na', add: ['atk', 60] }], ['sk:Impale the Night (3)', 7.5, { v: 0.35, cat: 'na', add: ['atk', 180] }], ['sk:Surging Blade', 1]], need: 9, fx: [['cr', 0.2, 'from Bond of Life']], set: FRAG },
    'Kujou Sara': { all: [['sk:Tengu Juurai: Ambush', 1], ['bu:Tengu Juurai: Titanbreaker', 1], ['bu:Tengu Juurai: Stormcluster', 4]], set: NOB },
    Lisa: { all: [['sk:Stack 3 Conductive Hold', 1, { v: 1 }], ['bu:Discharge', 28, { v: 0.35 }]], ft: 4, set: TF },
    Razor: { all: [['sk:Press Skill', 1], ['bu:Burst', 1]], on: [['sk:Press Skill', 3.2, { v: 0.8 }], ['na:N3', 5.5], ['na:N3', 5.5, { el: 'Electro', cat: 'burst', v: 0.7, bm: ['bu', 'Soul Companion', 1], add: x => ['atk', x.hex ? 70 : 0] }], ['+Surge of Lightning', 3, { when: 'hex', pct: 150, cat: 'burst', v: 0.6 }]], need: 12, set: GLAD },
    Dori: { all: [['sk:Troubleshooter Shot', 2], ['sk:After-Sales Service Round', 4], ['bu:Connector', 28, { v: 0.35 }]], set: NOB },
    Ororon: { all: [['sk:Spirit Orb', 1], ['bu:Ritual', 1], ['bu:Soundwave Collision', 12, { v: 0.35 }], ['+Hypersense', 6, { pct: 160, when: 'hsense' }]], set: SCR },
    Iansan: { all: [['sk:Skill', 1], ['bu:Skill', 1]], ft: 3, set: SCR },
    Varesa: { all: [], on: [['sk:Rush', 2.2, { v: 0.4 }], ['sk:Fiery Passion Rush', 2.6, { v: 0.4 }], ['na:Charged Attack', 3.6], ['na:Fiery Passion Charged Attack', 2.6], ['na:High Plunge', 3.6, { v: 0.6, add: ['atk', 50] }], ['na:Fiery Passion High Plunge', 2.6, { v: 0.6, add: ['atk', 180] }], ['na:Plunge', 6], ['bu:Volcano Kablam', 2.2, { v: 0.8, cat: 'plunge' }], ['bu:Fiery Passion Flying Kick', 0.3, { cat: 'plunge' }]], need: 12, fx: [['atkP', 0.35, 'after a Nightsoul Burst']], set: OBS },
    Sethos: { all: [['sk:Skill', 2, { v: 0.5 }]], on: [['na:Shadowpiercing Shot', 1.1, { v: 0.9, el: 'Electro', cat: 'ca', add: ['em', 700] }], ['na:1-Hit', 9, { v: 0.5, el: 'Electro', cat: 'ca', add: ['em', ['bu', 'Dusk Bolt', 1]] }], ['na:2-Hit', 9, { v: 0.1, el: 'Electro', cat: 'ca', add: ['em', ['bu', 'Dusk Bolt', 2]] }]], need: 12, set: WT, b: 'em,ele,cr' },
    'Traveler (Electro)': { all: [['sk:Skill', 3], ['bu:Skill', 1], ['bu:Falling Thunder', 16, { v: 0.35 }]], set: NOB },
    Flins: { all: [['bu:Thunderous Symphony', 3, { lu: 'Lunar-Charged', when: 'lc' }], ['bu:Thunderous Symphony Additional', 3, { lu: 'Lunar-Charged', when: 'lc' }], ['bu:Initial Skill', 1, { when: 'nolunar' }]], on: [['sk:N3', 5, { cat: 'na', v: 0.3 }], ['sk:Northland Spearstorm', 2]], need: 11, ft: 5, fx: x => [['em', 160, 'from ATK'], ['lc', x.moon > 1 ? 0.2 : 0]], set: NSU },
    Ineffa: { all: [['sk:Skill', 1], ['sk:Birgitta Discharge', 10, { v: 0.4 }], ['+Birgitta, Overclocking Circuit', 10, { when: 'lc', pct: 65, lu: 'Lunar-Charged' }], ['bu:Skill', 1]], fx: x => x.lc ? [['cr', 0.05, 'Gleaming Moon']] : [], set: NSU },
    Danica: { all: [['sk:Skill', 1], ['bu:1-Hit Electro', 1], ['bu:2/3/4-Hit Electro', 3], ['bu:5-Hit Electro', 1], ['bu:1-Hit Electro Stellar-Conduct', 1, { when: 'sc' }], ['bu:5-Hit Electro Stellar-Conduct', 1, { when: 'sc' }]],
      off: [['sk:Storm Anchor Coordinated Attack', 11, { v: 0.35 }], ['sk:Will to Protect Stellar-Conduct', 1, { when: 'sc' }]],
      on: [['sk:Storm Anchor Normal Attack 1-Hit Electro', 7, { cat: 'na', v: 0.35 }], ['sk:Storm Anchor Normal Attack 2-Hit Electro', 7, { cat: 'na', v: 0.35 }], ['sk:Storm Anchor Normal Attack 3-Hit Electro', 7, { cat: 'na', v: 0.35 }], ['sk:Storm Anchor Normal Attack 4-Hit Electro', 7, { cat: 'na', v: 0.35 }], ['sk:Will to Purge Stellar-Conduct', 6, { bm: 1.66, when: 'sc' }]], need: 16, set: TOM },
    Mitya: { all: [['sk:Tap Skill', 1], ['bu:Skill', 1]], off: [['sk:Steady State Core', 6, { v: 0.35 }]], on: [['na:Gradient Detonation', 4, { v: 0.5 }], ['na:Gradient Detonation Stellar-Conduct', 12, { when: 'sc' }]], need: 13, fx: [['cr', 0.2, 'four stacks']], set: 'Disenchantment in Deep Shadow', b: 'em,ele,cr' },
    Valeriy: { all: [['sk:Skill', 2], ['bu:Skill', 1], ['bu:Thunderburst Shell', 12, { v: 0.35 }], ['na:Direct-Fire Mortar: Point-Blank Bombardment', 2, { el: 'Electro' }]], ft: 3, set: NOB },
    Alyosha: { all: [['sk:Hold', 1], ['bu:Fulgurite Hunting Field', 7, { v: 0.35 }], ['bu:Tugarin', 7, { v: 0.35 }]], fx: [['skill', 0.4, 'from Energy Recharge'], ['burst', 0.4, 'from Energy Recharge']], set: NOB },
    // ---------------- Cryo ----------------
    Ganyu: { all: [['sk:Skill', 2], ['bu:Ice Shard', 20, { v: 0.2 }]], on: [['na:Frostflake Arrow', 6, { v: 0.5 }], ['na:Frostflake Arrow Bloom', 6, { v: 1 }]], need: 13, fx: [['cca', 0.2, 'after a Frostflake Arrow'], own(0.2, "in the burst's field")], set: WT },
    'Kamisato Ayaka': { all: [['sk:Skill', 2], ['bu:Cutting', 19, { v: 0.3 }], ['bu:Bloom', 1]], on: [['na:N2', 4, { v: 0.2 }], ['na:Charged Attack', 4, { v: 0.3 }]], ft: 5, need: 7, fx: [own(0.18, 'after the sprint'), ['na', 0.3, 'after a skill'], ['ca', 0.3, 'after a skill']], set: BS },
    Shenhe: { all: [['sk:Press Skill', 2], ['bu:Skill', 1], ['bu:DoT', 12]], set: NOB },
    Rosaria: { all: [['sk:Skill', 3], ['bu:Skill', 1], ['bu:Ice Lance DoT', 4]], ft: 3, set: NOB },
    Kaeya: { all: [['sk:Skill', 3], ['bu:Skill', 13, { v: 0.3 }]], set: NOB },
    Chongyun: { all: [['sk:Skill', 1], ['bu:Skill', 3]], set: NOB },
    Diona: { all: [['sk:Icy Paw (per paw)', 5], ['bu:Skill', 1], ['bu:Continuous Field', 6]], set: NOB },
    Layla: { all: [['sk:Skill', 1], ['sk:Shooting Star', 16], ['bu:Starlight Slug', 8]], fx: [['skill', 0.2]], set: TOM, b: 'hpP,ele,cr' },
    Charlotte: { all: [['sk:Photo (Press)', 1], ['sk:"Snappy Silhouette" Mark', 4], ['bu:Skill', 1], ['bu:Kamera', 9]], set: NOB },
    Mika: { all: [['sk:Flowfrost Arrow', 1], ['sk:Rimestar Shard', 3]], set: NOB, b: 'hpP,hpP,heal' },
    Qiqi: { all: [['sk:Skill', 1], ['sk:Herald of Frost', 7], ['bu:Skill', 1]], set: TOM },
    Eula: { all: [['bu:Skill', 1], ['bu:Lightfall Sword Base', 1, { el: 'Physical', add: ['atk', ['bu', 'DMG Per Stack', 13]] }], ['sk:Hold', 1], ['sk:Icewhirl Brand', 2]], on: [['na:N5', 3], ['sk:Press', 2], ['sk:Hold', 1]], need: 13, ft: 9, fx: [['shred:Physical', 24, 'after a held skill']], set: 'Pale Flame', b: 'atkP,Physical,cr' },
    Wriothesley: { all: [['bu:Skill', 0.5, { v: 0.5 }]], on: [['na:N3', 5.7, { v: 0.35, bm: ['sk', 'Enhanced Repelling Fist', 1] }], ['na:Charged Attack', 4, { v: 0.6, bm: 1.2 }], ['na:3-Hit', 4, { when: 'sc', lu: 'Stellar-Conduct', bm: 1 }], ['na:5-Hit', 4, { when: 'sc', lu: 'Stellar-Conduct', bm: 1.33 }], ['na:Charged Attack', 5, { when: 'sc', lu: 'Stellar-Conduct', bm: 1.5 }]], need: 12, fx: x => [['atkP', 0.18, 'average stacks'], ...(x.sc ? [['sc', 0.3]] : [])], set: MH },
    Freminet: { all: [['bu:Skill', 1]], on: [['sk:Upward Thrust', 3.7], ['sk:Level 4 Shattering Pressure', 3.7, { el: 'Physical', bonus: 40 }], ['na:N2', 4.6]], need: 11, set: 'Pale Flame', b: 'atkP,Physical,cr' },
    Aloy: { all: [['sk:Freeze Bomb', 1], ['sk:Chillwater Bomblet', 4], ['bu:Skill', 1]], set: NOB },
    Citlali: { all: [['sk:Obsidian Tzitzimitl', 1], ['sk:Frostfall Storm', 16, { v: 0.3, add: ['em', 90] }], ['bu:Ice Storm', 1, { v: 1, add: ['em', 1200] }], ['bu:Spiritvessel Skull', 1]], set: SCR, b: 'em,em,em' },
    Escoffier: { all: [['sk:Skill', 1], ['sk:Frosty Parfait', 17], ['bu:Skill', 1]], set: GT },
    Skirk: { on: [['sk:1-Hit', 6.5, { cat: 'na', bm: SKN }], ['sk:2-Hit', 6.5, { cat: 'na', bm: SKN }], ['sk:3-Hit', 3.8, { cat: 'na', bm: SKN }], ['sk:4-Hit', 3.8, { cat: 'na', bm: SKN }], ['sk:5-Hit', 3.8, { cat: 'na', bm: SKN }], ['sk:Charged Attack', 1.2, { cat: 'ca' }], ['bu:Slash', 0.25, { bm: SKB, add: ['atk', ['bu', "Serpent's Subtlety Bonus", 60]] }]], off: [['bu:Slash', 0.8, { bm: SKB, add: ['atk', ['bu', "Serpent's Subtlety Bonus", 60]] }], ['bu:Final Slash', 1, { bm: SKB, add: ['atk', ['bu', "Serpent's Subtlety Bonus", 12]] }]], need: 12, fx: x => [['na', 0.15, 'from Void Rifts']], set: FIN },
    Anastasya: { off: [['sk:Tap Skill', 1], ['sk:Palestar Crown Cryo', 9, { v: 0.3 }], ['sk:Palestar Crown Cryo', 9, { when: 'no' }], ['sk:Palestar Crown Stellar-Conduct Swirl', 9, { when: 'sc' }], ['sk:Palestar Crown Stellar Swirl', 9, { when: 'ss' }], ['bu:To the New World Skill', 1], ['bu:Palestar Crown Additional Stellar-Conduct Swirl', 9, { when: 'sc' }], ['bu:Palestar Crown Additional Stellar Swirl', 9, { when: 'ss' }], ['bu:Triumph Stellar-Conduct Swirl', 1, { when: 'sc' }], ['bu:Triumph Stellar Swirl', 1, { when: 'ss' }]],
      on: [['sk:Hold Skill', 1], ['sk:1-Hit Cryo', 5], ['sk:2-Hit Cryo', 5], ['sk:3-Hit Cryo', 5], ['sk:4-Hit Cryo', 5], ['sk:5-Hit Cryo', 5]].concat([1, 2, 3, 4, 5].flatMap(i => [[`sk:${i}-Hit Stellar-Conduct Swirl`, 5, { when: 'sc' }], [`sk:${i}-Hit Stellar Swirl`, 5, { when: 'ss' }]]),
        [['bu:The Evernight Yields to Dawn Stellar-Conduct Swirl', 1, { when: 'sc' }], ['bu:The Evernight Yields to Dawn Stellar Swirl', 1, { when: 'ss' }], ['bu:Doom 1-Hit Cryo', 1], ['bu:Doom 1-Hit Stellar-Conduct Swirl', 1, { when: 'sc' }], ['bu:Doom 2-Hit Stellar-Conduct Swirl', 1, { when: 'sc' }], ['bu:Doom 3-Hit Stellar-Conduct Swirl', 1, { when: 'sc' }], ['bu:Doom 1-Hit Stellar Swirl', 1, { when: 'ss' }], ['bu:Doom 2-Hit Stellar Swirl', 1, { when: 'ss' }], ['bu:Doom 3-Hit Stellar Swirl', 1, { when: 'ss' }]]),
      need: 14, set: 'Epochal Advent' },
    Odette: { all: [['sk:Skill', 1], ["sk:Coda at Dawn's Tolling DoT", 3], ['bu:Slash', 1], ['bu:Final Slash', 1], ['sk:"Plume" Dance Move', 5], ['sk:"Wing" Dance Move', 5], ['sk:"Plume" Dance Move Stellar-Conduct Swirl', 5, { when: 'sc', bm: 1.25 }], ['sk:"Wing" Dance Move Stellar-Conduct Swirl', 5, { when: 'sc', bm: 1.25 }], ['sk:"Plume" Dance Move Stellar Swirl', 5, { when: 'ss', bm: 1.25 }], ['sk:"Wing" Dance Move Stellar Swirl', 5, { when: 'ss', bm: 1.25 }], ["sk:Coda at Dawn's Tolling Stellar-Conduct Swirl", 1, { when: 'sc', bm: 1.25, rxb: 60 }], ["sk:Coda at Dawn's Tolling Stellar Swirl", 1, { when: 'ss', bm: 1.25, rxb: 60 }]], fx: x => x.st ? [['stel', ['bu', 'Reaction DMG Bonus', 1], 'after the burst']] : [], set: 'Heart of the Furnace' },
    Sandrone: { all: [['sk:Prism Shot', 8, { when: 'no' }], ['sk:Prism Shot', 4, { when: 'st' }], ['sk:Prism Shot Stellar-Conduct', 4, { when: 'sc', bm: 3.25 }], ['sk:Prism Shot Stellar Swirl', 4, { when: 'ss', bm: 3.25 }], ['bu:Bombardment', 1], ['bu:Convective Inhibition Ray', 1, { when: 'no' }], ['bu:Convective Inhibition Ray Stellar-Conduct', 1, { when: 'sc', bm: 2 }], ['bu:Convective Inhibition Ray Stellar Swirl', 1, { when: 'ss', bm: 2 }]],
      on: [['na:Charged Attack Sweeping Fire', 27, { el: 'Cryo' }], ['na:Charged Attack Condensed Beam', 9, { when: 'no', el: 'Cryo' }], ['na:Charged Attack Condensed Beam Stellar-Conduct', 9, { when: 'sc' }], ['na:Charged Attack Condensed Beam Stellar Swirl', 9, { when: 'ss' }]], need: 13, fx: [['em', 160, 'from ATK']], set: 'Epochal Advent' },
    Lohen: { all: [['bu:Skill', 1, { v: 0.5, bm: 1.3 }]], on: [['sk:N4', 4, { cat: 'na', v: 0.3 }], ['sk:Etched Into Bone and Soul', 3, { v: 1, bm: 1.3 }]], need: 13, fx: [['atkP', 0.15, 'after a Cryo reaction']], set: BS },
    'Traveler (Cryo)': { all: [['sk:Skill', 1], ['sk:Ice Crystal', 8], ['bu:Ice Javelin (per strike)', 5, { when: 'no', add: ['atk', 38] }], ['bu:Stellar-Conduct Ice Javelin Single Strike', 5, { when: 'sc', add: ['atk', 25] }], ['bu:Stellar Swirl Ice Javelin Single Strike', 5, { when: 'ss', add: ['atk', 38] }]], on: [['na:N5', 4, { when: 'sc', el: 'Cryo', add: ['atk', 80] }], ['na:N5', 4, { when: 'nosc' }]], need: 11, fx: [['em', 160, 'from ATK']], set: 'Epochal Advent' },
    // ---------------- Anemo ----------------
    'Kaedehara Kazuha': { all: [['sk:Press Skill', 2], ['na:High Plunge', 2, { el: 'Anemo' }], ['bu:Slashing', 1], ['bu:DoT', 4]], ft: 4, sw: 8, set: VV, b: EM3 },
    Sucrose: { all: [['sk:Skill', 1], ['bu:DoT', 3]], sw: 6, set: VV, b: EM3 },
    Venti: { all: [['sk:Press', 2], ['bu:DoT', 20]], sw: 12, set: VV, b: EM3 },
    Jean: { all: [['sk:Skill', 2], ['bu:Burst', 1], ['bu:Field Entering/Exiting', 1]], sw: 5, set: VV, b: 'atkP,ele,cr' },
    Sayu: { all: [['sk:Fuufuu Whirlwind Kick Press', 2], ['bu:Skill Activation', 1], ['bu:Muji-Muji Daruma', 7]], sw: 5, set: VV, b: EM3 },
    Lynette: { all: [['sk:Enigma Thrust', 1], ['bu:Skill', 1], ['bu:Bogglecat Box', 12], ['bu:Vivid Shot', 6]], sw: 5, set: VV },
    Faruzan: { all: [['sk:Skill', 1], ['sk:Pressurized Collapse Vortex', 2], ['bu:Skill', 1]], sw: 3, set: TOM },
    'Lan Yan': { all: [['sk:Feathermoon Ring', 2], ['bu:Skill', 1]], sw: 4, set: VV, b: 'atkP,ele,cr' },
    Ifa: { all: [['sk:Tonicshot', 6], ['bu:Skill', 1], ['bu:Sedation Mark', 1]], ft: 5, sw: 6, set: VV, b: EM3 },
    'Shikanoin Heizou': { all: [['sk:Skill', 1, { add: ['atk', ['sk', 'Declension DMG Bonus', 6]] }], ['bu:Fudou Style Vacuum Slugger', 1], ['bu:Windmuster Iris', 1]], on: [['na:N5', 4], ['na:Charged Attack', 4], ['sk:Skill', 1, { add: ['atk', ['sk', 'Declension DMG Bonus', 6]] }]], need: 12, sw: 6, set: VV },
    Xianyun: { all: [['sk:Driftcloud Wave (1)', 1, { cat: 'plunge' }], ['bu:Skill', 1], ['bu:Starwicker', 6]], sw: 3, set: VV },
    'Yumemizuki Mizuki': { all: [['sk:Skill', 1], ['bu:Skill', 1], ['bu:Munen Shockwave', 3]], on: [['sk:Continuous Attack', 14], ['+Vast Be the Dream', 5, { stat: 'em', pct: 1000, cat: 'skill' }], ['+Vast Be the Dream, Stellar Swirl', 5, { when: 'ss', stat: 'em', pct: 1000, lu: 'Stellar Swirl' }]], need: 11, sw: 10, set: VV, b: EM3 },
    Chasca: { all: [['bu:Galesplitting Soulseeker Shell', 1], ['bu:Soulseeker Shell', 3], ['bu:Radiant Soulseeker Shell', 3, { v: 0.3, el: PEL }]], on: [['sk:Resonance', 2], ['sk:Shadowhunt Shell', 11, { cat: 'ca' }], ['sk:Shining Shadowhunt Shell', x => 5.3 * Math.max(1, Math.min(3, PH(x))), { cat: 'ca', el: PEL, v: 0.25, bonus: x => [0, 15, 35, 65][Math.min(3, PH(x))] }], ['sk:Shining Shadowhunt Shell', 1.5, { cat: 'ca', el: PEL, bm: 1.5 }]], need: 13, sw: 3, set: OBS },
    Wanderer: { all: [['bu:Skill', 1]], on: [['sk:Skill', 1], ['na:N3', 8, { bm: ['sk', 'Fushoudan', 1] }]], need: 12, sw: 4, set: 'Desert Pavilion Chronicle' },
    Xiao: { all: [['sk:Skill', 2]], on: [['na:High Plunge', 11, { el: 'Anemo' }], ['na:Plunge', 10, { el: 'Anemo', cat: 'plunge' }]], need: 13, sw: 8, fx: [['na', ['bu', 'Attack DMG Bonus', 1], 'during the burst'], ['ca', ['bu', 'Attack DMG Bonus', 1], 'during the burst'], ['plunge', ['bu', 'Attack DMG Bonus', 1], 'during the burst'], ['skill', 0.15, 'two stacks'], ['all', 0.15, 'average over the burst']], set: LNO },
    Vesna: { all: [['bu:Spirit Blade', 1, { when: 'noss', bm: 1.2 }], ['bu:Spirit Blade Stellar Swirl', 1, { when: 'ss', bm: 1.2 }]],
      on: [['sk:Skill', 1], ['na:N5', 4, { el: 'Anemo' }], ['sk:Wind Pinion', 20], ['sk:Windborne Sword Lv. 1', 1], ['sk:Windborne Sword Lv. 2', 4], ['sk:Windborne Sword Lv. 2 Spirit Blade', 1, { when: 'noss', bm: 1.3 }], ['sk:Windborne Sword Lv. 3 Spirit Blade', 3, { when: 'noss', bm: 1.4 }], ['sk:Windborne Sword Lv. 3 Spirit Blade Final Hit', 1, { when: 'noss', bm: 1.5 }], ['sk:Windborne Sword Lv. 2 Spirit Blade Stellar Swirl', 1, { when: 'ss', bm: 1.3 }], ['sk:Windborne Sword Lv. 3 Spirit Blade Stellar Swirl', 3, { when: 'ss', bm: 1.4 }], ['sk:Windborne Sword Lv. 3 Spirit Blade Final Hit Stellar Swirl', 1, { when: 'ss', bm: 1.5 }]], need: 13, sw: 5, set: 'Scarlet Proof' },
    Varka: { all: [['sk:Skill', 1], ['bu:Skill 1-Hit', 0.3], ['bu:Skill 2-Hit', 0.3]], on: [['sk:Sturm und Drang 1-Hit', 5, { cat: 'na', bm: VK }], ['sk:Sturm und Drang 2-Hit', 4, { cat: 'na', bm: VK }], ['sk:Sturm und Drang 3-Hit', 4, { cat: 'na', bm: VK }], ['sk:Sturm und Drang 4-Hit', 4, { cat: 'na', bm: VK }], ['sk:Sturm und Drang 5-Hit', 2, { cat: 'na', bm: VK }], ["sk:Four Winds' Ascension", 3.7, { bm: VK }], ['sk:Azure Devour', 3.7, { bm: VK, cat: 'ca' }]], need: 12, sw: 6, fx: [own(0.25, 'from ATK'), ['all', 0.3, 'after Swirls']], set: 'A Day Carved From Rising Winds' },
    Prune: { all: [['sk:Ring-A-Ding-Ding! Hexhunter Chime', 1], ['sk:Clang Clang! Witch-tribution Comes!', 1], ['bu:Skill', 1], ['bu:Witchlure Bell', 7.5], ['+Banehunter Oathhammer', 7.5, { pct: 150, cat: 'burst' }]], sw: 6, set: VV },
    Jahoda: { all: [['sk:Filled Treasure Flask', 1], ['sk:Meowball', 4], ['bu:Skill', 1], ['bu:Purrsonal Coordinated Assistance Robot', 12]], sw: 4, set: VV },
    'Traveler (Anemo)': { all: [['sk:Max Storm', 1], ['sk:Max Cutting', 5], ['bu:Tornado', 9]], ft: 4, sw: 8, set: VV, b: EM3 },
    // ---------------- Geo ----------------
    Zhongli: { all: [['sk:Hold', 1, { add: ['hp', 1.9] }], ['sk:Stone Resonance', 8, { add: ['hp', 1.9] }], ['bu:Skill', 1, { add: ['hp', 33] }]], set: TOM, b: 'hpP,ele,cr' },
    Albedo: { all: [['sk:Skill', 1], ['sk:Transient Blossom', 9], ['bu:Burst', 1]], set: GT, b: 'defP,ele,cr' },
    Ningguang: { all: [['sk:Skill', 1], ['bu:Per Gem', 12]], on: [['na:Normal Attack', 12], ['na:Charged Attack', 5], ['na:per Star Jade', 15]], need: 13, fx: [own(0.12, 'through the Jade Screen')], set: WT },
    Noelle: { all: [['sk:Skill', 1], ['bu:Burst', 1], ['bu:Skill', 1]], on: [['na:N3', 4.5, { el: 'Geo' }], ['na:Charged Attack Cyclic', 9, { el: 'Geo' }]], need: 14, ft: 4, fx: [['conv:def', ['bu', 'ATK Bonus', 1], 'during the burst']], set: HUSK, b: 'defP,ele,cr' },
    'Arataki Itto': { all: [['sk:Skill', 1]], on: [['na:Arataki Kesagiri Combo Slash', 14, { cat: 'ca', add: ['def', 35] }], ['na:Arataki Kesagiri Final Slash', 3, { cat: 'ca', add: ['def', 35] }], ['na:N4', 2], ['sk:Skill', 1]], need: 12, fx: [['conv:def', ['bu', 'ATK Bonus', 1], 'during the burst']], set: HUSK, b: 'defP,ele,cr' },
    Navia: { all: [['sk:Rosula Shardshot Base', 2.2, { bm: 2, bonus: 45 }], ['bu:Skill', 1], ['bu:Cannon Fire Support', 18]], on: [['na:N3', 4.6, { el: 'Geo', bonus: 40 }]], ft: 4, need: 8, fx: [['atkP', 0.4, 'with two other elements']], set: 'Nighttime Whispers in the Echoing Woods' },
    Chiori: { all: [['sk:Upward Sweep Attack', 1], ['sk:Tamoto', 9], ['bu:Skill', 1]], fx: [own(0.2, 'with a Geo Construct')], set: GT, b: 'defP,ele,cr' },
    Gorou: { all: [['sk:Skill', 1], ['bu:Skill', 1], ['bu:Crystal Collapse', 6]], set: NOB, b: 'defP,ele,cr' },
    'Yun Jin': { all: [['sk:Press', 2], ['bu:Skill', 1]], set: NOB, b: 'defP,ele,cr' },
    Kachina: { all: [['sk:Turbo Twirly Independent', 6], ['bu:Skill', 1]], set: SCR, b: 'defP,ele,cr' },
    Xilonen: { all: [['sk:Rush', 2], ['bu:Skill', 1]], off: [['na:Blade Roller 1-Hit', 2], ['na:Blade Roller 2-Hit', 2]], on: [['na:Blade Roller 1-Hit', 5, { bonus: 30 }], ['na:Blade Roller 2-Hit', 4, { bonus: 30 }], ['na:Blade Roller 3-Hit', 4, { bonus: 30 }], ['na:Blade Roller 4-Hit', 3.7, { bonus: 30 }], ['bu:Skill', 1.7]], ft: 4, need: 14, set: SCR, b: 'defP,ele,cr' },
    Illuga: { all: [['sk:Hold', 1], ['bu:Skill', 1], ['+Aedon', 0, { c: { 2: 3 }, stat: 'def', pct: 200, add: ['em', 400], cat: 'burst' }]], set: 'Instructor', b: 'em,ele,cr' },
    Linnea: { all: [['sk:Lumi Pound-Pound Pummeler', 7], ['sk:Lumi Heavy Overdrive Hammer', 4, { lu: 'Lunar-Crystallize', when: 'lz' }], ['sk:Lumi Million Ton Crush', 1, { lu: 'Lunar-Crystallize', when: 'lz' }]], set: GT, b: 'defP,ele,cr' },
    Zibai: { all: [['bu:Skill 1-Hit', 1.1], ['bu:Skill 2-Hit', 1.1, { lu: 'Lunar-Crystallize', when: 'lz' }], ['bu:Skill 2-Hit', 1.1, { when: 'nolz' }]], on: [['sk:Lunar Phase Shift 1-Hit', 5, { cat: 'na' }], ['sk:Lunar Phase Shift 2-Hit', 4.5, { cat: 'na' }], ['sk:Lunar Phase Shift 3-Hit', 4.5, { cat: 'na' }], ['sk:Lunar Phase Shift 4-Hit', 4.5, { cat: 'na' }], ['sk:Lunar Phase Shift 4-Hit Additional', 4.5, { lu: 'Lunar-Crystallize', when: 'lz' }], ["sk:Spirit Steed's Stride 1-Hit", 4.4], ["sk:Spirit Steed's Stride 2-Hit", 4.4, { lu: 'Lunar-Crystallize', when: 'lz', fl: 60 }], ["sk:Spirit Steed's Stride 2-Hit", 4.4, { when: 'nolz', add: ['def', 60] }]], need: 14, fx: x => [['defP', 0.15 * ((x.n.Geo || 1) - 1), 'from other Geo characters'], ['em', 60 * (x.n.Hydro || 0), 'from Hydro characters']], set: NSU, b: 'defP,ele,cr' },
    'Traveler (Geo)': { all: [['sk:Skill', 2], ['bu:Per Shockwave', 4]], set: NOB },
    // ---------------- Dendro ----------------
    Nahida: { all: [['sk:Hold', 1, { v: 1 }], ['sk:Tri-Karma Purification', 9, { v: 1 }]], fx: [['skill', 0.6, 'from Elemental Mastery'], ['cr', 0.15, 'from Elemental Mastery']], set: DM, b: 'em,ele,cr' },
    Alhaitham: { all: [['bu:Single-Instance', 4, { v: 0.35 }], ['sk:Rush Attack', 1, { v: 1 }]], on: [['sk:3-Mirror Projection Attack', 6.6, { v: 0.7 }], ['sk:2-Mirror Projection Attack', 2, { v: 0.8 }], ['na:N3', 7, { v: 0.35, el: 'Dendro' }]], need: 12, fx: [['skill', 0.35, 'from Elemental Mastery'], ['burst', 0.35, 'from Elemental Mastery']], set: GD, b: 'em,ele,cr' },
    Tighnari: { all: [['sk:Skill', 1, { v: 1 }], ['bu:Tanglevine Shaft', 6, { v: 0.4 }], ['bu:Secondary Tanglevine Shaft', 6, { v: 0.4 }]], on: [['na:Wreath Arrow', 4, { v: 1, el: 'Dendro', cat: 'ca' }], ['na:Clusterbloom Arrow', 16, { v: 0.35, el: 'Dendro', cat: 'ca' }]], need: 9, fx: [['em', 50, 'after a Wreath Arrow'], ['ca', 0.15, 'from Elemental Mastery'], ['burst', 0.15, 'from Elemental Mastery']], set: WT },
    Kaveh: { all: [['sk:Skill', 1], ['bu:Skill', 1]], on: [['sk:Skill', 2], ['na:N4', 4, { v: 0.35 }]], need: 13, set: 'Flower of Paradise Lost', b: EM3, tr: 'Bloom' },
    Kirara: { all: [['sk:Tail-Flicking Flying Kick', 1], ['bu:Skill', 1], ['bu:Cat Grass Cardamom Explosion', 6]], set: DM },
    Yaoyao: { all: [['sk:White Jade Radish', 9], ['bu:Skill', 1], ['bu:Adeptal Legacy White Jade Radish', 5]], ft: 3, set: DM },
    Baizhu: { all: [['sk:Skill', 3], ['bu:Spiritvein', 5]], set: DM, b: 'hpP,hpP,heal' },
    Collei: { all: [['sk:Skill', 2], ['bu:Explosion', 1], ['bu:Leap', 12]], set: DM },
    Emilie: { all: [['sk:Skill', 1], ['sk:Level 2 Lumidouce Case Attack', 11, { v: 0.4 }], ['bu:Level 3 Lumidouce Case Attack', 4]], fx: x => x.n.Pyro ? [['all', 0.3, 'against burning enemies']] : [], set: GT },
    Kinich: { all: [['bu:Skill', 0.6], ['bu:Dragon Breath', 3, { v: 0.4 }]], on: [['sk:Loop Shot', 22, { v: 0.3 }], ['sk:Scalespiker Cannon', 5, { v: 1, add: ['atk', 240] }]], need: 13, set: OBS },
    Lauma: { all: [['sk:Press', 1], ['sk:2-Hit Hold (per verdant dew)', 3, { lu: 'Lunar-Bloom', when: 'lb' }], ['sk:Frostgrove Sanctuary Attack', 8, { v: 0.4 }]], fx: [['skill', 0.25, 'from Elemental Mastery']], set: "Silken Moon's Serenade", b: EM3 },
    Nefer: { all: [['sk:Skill', 1], ['bu:1-Hit', 1], ['bu:2-Hit', 1]], on: [['na:N3', 2], ['sk:Phantasm Performance 1-Hit (Nefer)', 5], ['sk:Phantasm Performance 2-Hit (Nefer)', 5], ['sk:Phantasm Performance 1-Hit (Shades)', 5, { lu: 'Lunar-Bloom', when: 'lb' }], ['sk:Phantasm Performance 2-Hit (Shades)', 5, { lu: 'Lunar-Bloom', when: 'lb' }], ['sk:Phantasm Performance 3-Hit (Shades)', 5, { lu: 'Lunar-Bloom', when: 'lb' }]], need: 12, fx: [['em', 100, 'three Veils of Falsehood']], set: NSU, b: 'em,ele,cr' },
    'Traveler (Dendro)': { all: [['sk:Skill', 2], ['bu:Lea Lotus Lamp Attack', 10, { v: 0.4 }]], set: DM }
  };
  // Characters whose passive turns a reaction into its Lunar or Stellar form for the whole team.
  const LUNAR = { lc: ['Ineffa', 'Flins', 'Columbina'], lb: ['Lauma', 'Nefer', 'Columbina'], lz: ['Zibai', 'Linnea', 'Columbina'] };
  // How much each character raises the Base DMG of these reactions for the whole team, in percent, at the most. They add up.
  const BASE = {
    'Lunar-Charged': { Ineffa: 14, Flins: 14, Columbina: 7 }, 'Lunar-Bloom': { Lauma: 14, Nefer: 14, Columbina: 7 }, 'Lunar-Crystallize': { Zibai: 14, Linnea: 14, Columbina: 7 },
    'Stellar-Conduct': { Odette: 14, Sandrone: 14, Anastasya: 14, Mitya: 14, 'Traveler (Cryo)': 7 }, 'Stellar Swirl': { Odette: 14, Sandrone: 14, Anastasya: 14, Vesna: 14, 'Traveler (Cryo)': 7 }
  };
  const STELLAR = { sc: ['Anastasya', 'Danica', 'Mitya', 'Odette', 'Sandrone', 'Traveler (Cryo)'], ss: ['Anastasya', 'Vesna', 'Odette', 'Sandrone', 'Traveler (Cryo)'] };
  // Characters whose hit counts haven't been checked against simulator teams. The results say so when one is in the team.
  const UNTESTED = ['Anastasya', 'Danica', 'Mitya', 'Valeriy', 'Vesna', 'Vodyanitsa', 'Lohen', 'Linnea', 'Nefer', 'Iansan', 'Kachina'];
  const key = name => String(name).replace(/^(?:Aether|Lumine) \(/, 'Traveler (');
  window.GR = { R, LUNAR, STELLAR, base: (type, names) => Object.entries(BASE[type.replace(/ \(.*/, '')] || {}).reduce((s, [n, v]) => s + (names.includes(n) ? v : 0), 0), key, untested: name => !R[key(name)] || UNTESTED.includes(key(name)), get: name => R[key(name)] || null, norm: l => l.replace(/ ?DMG ?/g, ' ').replace(/\s+:/g, ':').replace(/\s+/g, ' ').trim() };
})();
