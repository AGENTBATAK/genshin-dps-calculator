// The dictionary: words Genshin players use, in plain English, for the Dictionary page, the search and the "?" buttons
// in the calculator. Each entry: id, term, other names it's known by, group, meaning, and a picture.
// Pictures: el = element emblems, ch = a character, w = a weapon, set = an artifact set (with pc for one piece).
(function () {
  const PIECE = { flower: 4, plume: 2, sands: 5, goblet: 1, circlet: 3 };
  const GROUPS = [['stats', 'Stats'], ['damage', 'Damage'], ['artifacts', 'Artifacts'], ['build', 'Characters and weapons'], ['reactions', 'Reactions'], ['team', 'Team roles'], ['slang', 'Player slang']];
  const M = 'Marechaussee Hunter';
  const T = [
    // ---------- stats ----------
    ['atk', 'ATK', 'attack', 'stats', "How hard a character hits. Most characters' damage is a percentage of their ATK.", { set: M, pc: 'plume' }],
    ['hp', 'Max HP', 'health', 'stats', "A character's full health. Some characters, such as Hu Tao, Yelan and Neuvillette, also deal damage based on it.", { ch: 'Yelan' }],
    ['def', 'DEF', 'defense defence', 'stats', 'Lowers the damage a character takes. A few characters, such as Itto, Noelle and Albedo, deal damage based on it. Enemies have DEF too, which lowers your damage.', { ch: 'Noelle' }],
    ['cr', 'CRIT Rate', 'critical chance crit', 'stats', 'The chance that a hit is a critical hit. Anything above 100% is wasted.', { set: M, pc: 'circlet' }],
    ['cd', 'CRIT DMG', 'critical damage crit', 'stats', 'The extra damage of a critical hit. With 150% CRIT DMG, a critical hit deals 2.5 times a normal one.', { ch: 'Neuvillette' }],
    ['ratio', '1:2 ratio', 'crit ratio', 'stats', 'A rule of thumb: aim for about twice as much CRIT DMG as CRIT Rate, for example 70% and 140%. That usually gives the most average damage.', { set: 'Blizzard Strayer' }],
    ['em', 'Elemental Mastery', 'em', 'stats', 'Makes elemental reactions stronger. It does nothing for a hit that triggers no reaction, unless a talent uses it.', { ch: 'Kaedehara Kazuha' }],
    ['er', 'Energy Recharge', 'er', 'stats', 'How fast a character fills their Elemental Burst. At 100% they gain the normal amount; at 200%, twice as much.', { ch: 'Raiden Shogun' }],
    ['dmgbonus', 'DMG Bonus', 'elemental damage bonus goblet', 'stats', "Raises damage of one kind, such as Pyro DMG or Normal Attack DMG. All the bonuses that fit a hit are added together first, so the more you have, the less each extra one adds.", { set: M, pc: 'goblet' }],
    ['base', 'Base stat', 'base atk white number', 'stats', "The part of a stat that comes from the character's level (and, for ATK, the weapon). Percentage bonuses multiply only this part.", { w: 'Mistsplitter Reforged' }],
    // ---------- damage ----------
    ['dps', 'DPS', 'damage per second', 'damage', 'Damage per second: all the damage in a fight divided by its length. This site uses a 20-second fight and shows the average, with critical hits averaged in.', { ch: 'Hu Tao' }],
    ['rotation', 'Rotation', 'combo cycle', 'damage', "The order you use your team's skills in before starting again, usually about 20 seconds.", { ch: 'Xingqiu' }],
    ['avg', 'Average hit', 'expected damage', 'damage', 'What a hit deals once critical and normal hits are averaged. A single big number on screen can be much higher.', { ch: 'Ganyu' }],
    ['talentpct', 'Talent %', 'multiplier scaling motion value mv', 'damage', 'The number in a talent such as 180%. The hit deals that share of the stat it uses, before bonuses.', { ch: 'Kamisato Ayaka' }],
    ['res', 'RES', 'resistance', 'damage', "How much of an element an enemy shrugs off. Most have 10%. Lowering it below zero still helps, at half strength.", { set: 'Viridescent Venerer' }],
    ['shred', 'RES reduction', 'shred debuff', 'damage', "Lowering an enemy's RES so the whole team hits harder. Zhongli's shield and Viridescent Venerer are the best known sources.", { ch: 'Zhongli' }],
    ['flat', 'Flat DMG', 'additive', 'damage', "A fixed amount added to a hit before other bonuses multiply it, such as Shenhe's Icy Quills.", { ch: 'Shenhe' }],
    ['snapshot', 'Snapshot', 'dynamic', 'damage', 'An attack that keeps the stats its character had when it was cast, even after their buffs run out. The opposite is called dynamic.', { ch: 'Fischl' }],
    ['icd', 'ICD', 'internal cooldown', 'damage', "Internal cooldown: a hidden limit on how often an attack applies its element. It's why only some of your hits react.", { el: ['Hydro'] }],
    ['multitarget', 'AoE', 'area of effect multi target', 'damage', 'Area of effect: damage that hits several enemies at once. This site counts one enemy.', { ch: 'Venti' }],
    // ---------- artifacts ----------
    ['set', 'Artifact set', '2-piece 4-piece 4pc 2pc', 'artifacts', 'Wearing 2 pieces of the same set gives a small bonus, and 4 pieces a bigger one. The fifth piece can come from any set.', { set: M }],
    ['twotwo', '2 + 2', '2pc 2pc', 'artifacts', 'Two pieces each of two sets, for two small bonuses. A good stand-in until your 4-piece set is ready.', { set: "Gladiator's Finale" }],
    ['flower', 'Flower of Life', 'flower', 'artifacts', 'The first piece. Its main stat is always HP.', { set: M, pc: 'flower' }],
    ['plume', 'Plume of Death', 'feather', 'artifacts', 'The second piece. Its main stat is always ATK.', { set: M, pc: 'plume' }],
    ['sands', 'Sands of Eon', 'timepiece clock', 'artifacts', 'The third piece. Its main stat can be ATK, HP, DEF, Elemental Mastery or Energy Recharge.', { set: M, pc: 'sands' }],
    ['goblet', 'Goblet of Eonothem', 'cup', 'artifacts', "The fourth piece. Damage dealers usually want their own element's DMG Bonus here.", { set: M, pc: 'goblet' }],
    ['circlet', 'Circlet of Logos', 'hat crown', 'artifacts', 'The fifth piece. The only one that can have CRIT Rate, CRIT DMG or Healing Bonus as its main stat.', { set: M, pc: 'circlet' }],
    ['main', 'Main stat', '', 'artifacts', 'The big stat at the top of an artifact. It grows as you level the piece and matters more than the small ones.', { set: 'Emblem of Severed Fate', pc: 'sands' }],
    ['sub', 'Substats', 'sub stats minor', 'artifacts', 'The four smaller stats under the main one. Every 4 levels, one of them goes up at random.', { set: 'Emblem of Severed Fate', pc: 'goblet' }],
    ['roll', 'Roll', 'upgrade', 'artifacts', "One random increase to a substat. A 5★ piece gets five on the way to +20. A good roll lands on a stat your character uses.", { set: 'Crimson Witch of Flames', pc: 'circlet' }],
    ['cv', 'CRIT Value', 'cv', 'artifacts', "A quick score for a piece: CRIT DMG plus twice its CRIT Rate, from substats. Above 30 is good and above 40 is excellent.", { set: 'Crimson Witch of Flames', pc: 'flower' }],
    // ---------- characters and weapons ----------
    ['con', 'Constellation', 'c0 c1 c6 cons', 'build', 'Upgrades you unlock by getting the same character again, from C1 to C6. C0 means none.', { ch: 'Raiden Shogun' }],
    ['refine', 'Refinement', 'r1 r5', 'build', "Merging copies of the same weapon to make its passive stronger, from R1 to R5.", { w: 'The Catch' }],
    ['na', 'Normal Attack', 'na auto basic', 'build', 'The attack you do by tapping. Its talent also covers Charged and Plunging Attacks.', { ch: 'Yoimiya' }],
    ['ca', 'Charged Attack', 'ca', 'build', 'The stronger attack you do by holding the button, often for stamina.', { ch: 'Ganyu' }],
    ['skill', 'Elemental Skill', 'e skill', 'build', "The ability on a short cooldown (E on a keyboard). It's how most characters gain energy.", { ch: 'Nahida' }],
    ['burst', 'Elemental Burst', 'ult ultimate q', 'build', 'The big ability that needs energy (Q on a keyboard).', { ch: 'Xiangling' }],
    ['ascension', 'Ascension', 'ascend 80/90', 'build', "Raising a level cap with materials. It also adds stats, so an ascended level 80 is stronger than one that isn't.", { ch: 'Keqing' }],
    ['ascstat', 'Bonus stat', 'ascension stat', 'build', 'The special stat a character gains as they ascend, such as CRIT DMG for Hu Tao.', { ch: 'Hu Tao' }],
    ['passive', 'Weapon passive', 'effect', 'build', "A weapon's special effect. It often matters more than a little extra base ATK.", { w: 'Staff of Homa' }],
    ['infusion', 'Infusion', 'converted', 'build', 'When Normal Attacks deal an element instead of Physical DMG for a while.', { ch: 'Diluc' }],
    ['sig', 'Signature weapon', 'bis', 'build', "The 5★ weapon made to go with a character. It's usually their best, but good 4★ choices are often close.", { w: 'Staff of Homa' }],
    // ---------- reactions ----------
    ['vape', 'Vaporize', 'vape', 'reactions', 'Pyro and Hydro. Multiplies one hit: by 2 when Hydro lands on Pyro, or 1.5 when Pyro lands on Hydro.', { el: ['Pyro', 'Hydro'] }],
    ['melt', 'Melt', '', 'reactions', 'Pyro and Cryo. Multiplies one hit: by 2 when Pyro lands on Cryo, or 1.5 when Cryo lands on Pyro.', { el: ['Pyro', 'Cryo'] }],
    ['overload', 'Overloaded', 'overload', 'reactions', 'Pyro and Electro. An explosion of Pyro damage that knocks small enemies away.', { el: ['Pyro', 'Electro'] }],
    ['ec', 'Electro-Charged', 'ec taser', 'reactions', 'Hydro and Electro. Deals Electro damage again and again while both elements last.', { el: ['Hydro', 'Electro'] }],
    ['superconduct', 'Superconduct', '', 'reactions', "Cryo and Electro. Small Cryo damage, and lowers the enemy's Physical RES by 40%.", { el: ['Cryo', 'Electro'] }],
    ['freeze', 'Frozen', 'freeze', 'reactions', "Hydro and Cryo. Stops the enemy from moving. Bosses usually can't be frozen.", { el: ['Hydro', 'Cryo'] }],
    ['swirl', 'Swirl', '', 'reactions', 'Anemo with Pyro, Hydro, Electro or Cryo. Spreads that element to enemies nearby.', { el: ['Anemo', 'Pyro'] }],
    ['crystallize', 'Crystallize', 'crystal', 'reactions', 'Geo with Pyro, Hydro, Electro or Cryo. Drops a shard that gives a shield when picked up.', { el: ['Geo', 'Hydro'] }],
    ['bloom', 'Bloom', 'dendro core seed', 'reactions', 'Hydro and Dendro. Makes a Dendro Core that bursts after a few seconds.', { el: ['Hydro', 'Dendro'] }],
    ['hyperbloom', 'Hyperbloom', '', 'reactions', 'Electro on a Dendro Core. It turns into a homing shot. Elemental Mastery on the Electro character makes it strong.', { el: ['Hydro', 'Dendro', 'Electro'] }],
    ['burgeon', 'Burgeon', '', 'reactions', 'Pyro on a Dendro Core. A bigger explosion around it.', { el: ['Hydro', 'Dendro', 'Pyro'] }],
    ['burning', 'Burning', '', 'reactions', 'Pyro and Dendro. Pyro damage over time.', { el: ['Pyro', 'Dendro'] }],
    ['quicken', 'Quicken', 'catalyze', 'reactions', 'Electro and Dendro. Deals no damage itself, but opens the way to Aggravate and Spread.', { el: ['Electro', 'Dendro'] }],
    ['aggravate', 'Aggravate', '', 'reactions', 'An Electro hit on a Quickened enemy. Adds flat damage that grows with Elemental Mastery.', { el: ['Electro', 'Dendro'] }],
    ['spread', 'Spread', '', 'reactions', 'A Dendro hit on a Quickened enemy. Adds flat damage that grows with Elemental Mastery.', { el: ['Dendro', 'Electro'] }],
    ['lunar', 'Lunar reactions', 'lunar-charged lunar-bloom lunar-crystallize', 'reactions', 'Stronger forms of Electro-Charged, Bloom and Crystallize that certain characters unlock for the team. Unlike the normal ones, they can be critical hits.', { ch: 'Ineffa' }],
    ['stellar', 'Stellar reactions', 'stellar-conduct stellar swirl', 'reactions', 'Stellar-Conduct and Stellar Swirl, unlocked for the team by certain characters. They can be critical hits, and everyone who applied an element adds to them.', { ch: 'Sandrone' }],
    ['resonance', 'Elemental Resonance', 'reso', 'reactions', 'A team bonus for two characters of the same element, such as +25% ATK for two Pyro. It needs a full team of four in the game.', { el: ['Pyro', 'Pyro'] }],
    // ---------- team ----------
    ['maindps', 'Main DPS', 'carry on-field', 'team', 'The character who stays on the field and does most of the hitting.', { ch: 'Arlecchino' }],
    ['subdps', 'Sub-DPS', 'off-field', 'team', 'Someone who keeps dealing damage after you switch away from them.', { ch: 'Yelan' }],
    ['support', 'Support', 'buffer', 'team', 'Someone who makes the rest of the team stronger.', { ch: 'Bennett' }],
    ['healer', 'Healer', 'sustain', 'team', 'Someone who restores health.', { ch: 'Sangonomiya Kokomi' }],
    ['shielder', 'Shielder', 'shield sustain', 'team', 'Someone whose shield takes hits for the active character.', { ch: 'Zhongli' }],
    ['battery', 'Battery', 'energy', 'team', 'Someone who makes a lot of energy for a teammate, usually one of the same element.', { ch: 'Fischl' }],
    ['driver', 'Driver', 'enabler', 'team', "Someone on the field whose quick attacks set off a teammate's follow-up hits, more than for their own damage.", { ch: 'Sucrose' }],
    ['onfield', 'On-field and off-field', 'field time', 'team', "On-field is the character you're controlling. Off-field damage keeps going while they're switched out.", { ch: 'Furina' }],
    // ---------- slang ----------
    ['bis', 'BiS', 'best in slot', 'slang', 'Best in slot: the strongest weapon or set for a character.', { w: 'Mistsplitter Reforged' }],
    ['f2p', 'F2P', 'free to play', 'slang', "Free to play: someone who doesn't spend money, or a weapon anyone can get without wishing.", { w: 'The Catch' }],
    ['whale', 'Whale', 'spender', 'slang', 'Someone who spends a lot on the game.', { w: 'Staff of Homa' }],
    ['c6r5', 'C6R5', '', 'slang', 'A fully upgraded character with a fully refined weapon.', { ch: 'Raiden Shogun' }],
    ['hyper', 'Hypercarry', 'hyper', 'slang', 'A team where everyone else is there to boost one damage dealer.', { ch: 'Xiao' }],
    ['national', 'National team', 'nat', 'slang', 'Xiangling, Bennett and Xingqiu with one more character. Cheap to build and still strong.', { ch: 'Xiangling' }],
    ['pity', 'Pity', '50/50 guarantee', 'slang', 'The number of wishes since your last 5★. A 5★ is certain by 90 on a character banner.', { ch: 'Venti' }],
    ['domain', 'Domain', 'resin farm', 'slang', 'The places where you spend resin to get artifacts and materials.', { set: 'Noblesse Oblige' }],
    ['abyss', 'Spiral Abyss', 'abyss floor 12', 'slang', 'A timed challenge with two teams, and the usual test of how strong a team is.', { ch: 'Skirk' }]
  ].map(([id, t, aka, g, d, pic]) => ({ id, t, aka, g, d, pic }));
  // the words explained by each "?" button in the calculator
  const HELP = { char: ['con', 'na', 'skill', 'burst', 'ascension'], weapon: ['refine', 'passive', 'base', 'sig'], artifacts: ['set', 'twotwo', 'sands', 'goblet', 'circlet', 'main', 'sub', 'roll', 'cr', 'cd', 'em', 'er'], result: ['dps', 'rotation', 'avg', 'maindps', 'subdps'] };
  // finds terms by name, other names or meaning, best matches first
  function find(q) {
    q = q.trim().toLowerCase(); if (!q) return T;
    const score = x => { const t = x.t.toLowerCase(), a = x.aka.toLowerCase(); return t === q || a.split(' ').includes(q) ? 0 : t.startsWith(q) ? 1 : t.includes(q) ? 2 : a.includes(q) ? 3 : q.length > 2 && x.d.toLowerCase().includes(q) ? 4 : 9; };
    return T.map(x => [score(x), x]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  window.GT = { GROUPS, T, HELP, PIECE, find };
})();
