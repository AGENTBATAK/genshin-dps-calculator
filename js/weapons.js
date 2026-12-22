// Weapon passives the text reader in data.js can't read on its own, or reads wrongly. Everything else is read from the game's text.
//
// fx   [bonus, number, multiplier, when]. The number is the 1st, 2nd... percentage in the passive's text, or a pattern that finds it,
//      so refinements are always right. The multiplier covers stacks, or the share of the time a bonus is up.
// hit  [hits per 20 seconds, number, stat] for passives that deal their own damage.
// Both can be functions of the team (x) and the character (c).
(function () {
  'use strict';
  const EM = /(?:Elemental Mastery (?:will be |is |will )?(?:increased? )?by|gaining|grant the character) (\d+)/i;
  const energy = [['burst', t => Math.min(t[0] * 260, t[1]), 1, 'from the team\'s Energy']];
  const leaf = [['em', /(\d+) Elemental Mastery/, 1, 'after picking up the Leaf']];
  const icicle = (x) => [2, x.n.Cryo ? 3 : 2, 'atk'];
  const vs = (...els) => x => els.some(e => x.n[e]) ? [['all', 1, 1, `against enemies affected by ${els.join(' or ')}`]] : [];
  const evenstar = [['conv:em', 1, 1, '']];
  window.GW = {
    'Absolution': { fx: [['cd', 1, 1], ['all', 2, 3, 'three stacks']] },
    'Akuoumaru': { fx: energy }, "Mouun's Moon": { fx: energy }, "Wavebreaker's Fin": { fx: energy },
    'Ballad of the Boundless Blue': { fx: [['na', 1, 3, 'three stacks'], ['ca', 2, 3, 'three stacks']] },
    'Ballad of the Fjords': { fx: x => x.els > 2 ? [['em', EM, 1, 'with three elements']] : [] },
    'Beacon of the Reed Sea': { fx: [['atkP', 1, 1, 'after a skill'], ['hpP', 3, 1, 'without a shield']] },
    'Beyond the Chrysalis': { fx: [['cd', 1, 0.5, 'half of the time'], ['ss', 2, 0.5, 'half of the time']] },
    'Blackmarrow Lantern': { fx: x => [['lb', x.moon > 1 ? t => t[1] + t[2] : 2, 1]] },
    'Bloodsoaked Ruins': { fx: x => x.lc ? [['lc', 1, 0.4, 'average over the rotation'], ['cd', 2, 1, 'after Lunar-Charged']] : [] },
    'Cinnabar Spindle': { hit: [8, 1, 'def', 'skill'] },
    'Cloudforged': { fx: [['em', EM, 2, 'two stacks']] },
    "Crane's Echoing Call": { fx: [['plunge', 1, 1, 'after a Plunging Attack']] },
    'Deathmatch': { fx: [['atkP', 3, 1, 'against one enemy']] },
    'Disaster and Remorse': { fx: [['na', 1, 1, 'after a skill'], ['ca', 1, 1, 'after a skill'], ['skill', 2, 1, 'after a skill'], ['burst', 2, 1, 'after a skill']] },
    "Dragon's Bane": { fx: vs('Hydro', 'Pyro') }, "Lion's Roar": { fx: vs('Pyro', 'Electro') }, 'Rainslasher': { fx: vs('Hydro', 'Electro') },
    'Dragonspine Spear': { hit: icicle }, 'Frostbearer': { hit: icicle }, 'Snow-Tombed Starsilver': { hit: icicle },
    'Emberwell': { fx: x => [['atkP', 1, 1, 'after a reaction'], ...(x.st ? [['stel', 2, 1, 'after a Stellar reaction']] : [])] },
    'End of the Line': { hit: [4, 1, 'atk'] },
    'Eye of Perception': { hit: [2, 2, 'atk'] },
    'Fading Twilight': { fx: [['all', t => (t[0] + t[1] + t[2]) / 3, 1, 'average of the three states']] },
    'Fang of the Mountain King': { fx: x => [['skill', 1, x.n.Pyro ? 6 : 3, 'from its stacks'], ['burst', 1, x.n.Pyro ? 6 : 3, 'from its stacks']] },
    'Finale of the Deep': { fx: [['atkP', 1, 1, 'after a skill'], ['atk', /maximum of (\d+) ATK/i, 1, 'after the Bond of Life clears']] },
    'Forest Regalia': { fx: leaf }, 'Sapwood Blade': { fx: leaf },
    'Forged by the Golden Melody': { fx: [['atkP', 1, 1 / 3, 'a third of the time'], ['em', /\+(\d+) Elemental Mastery/, 1 / 3, 'a third of the time'], ['stel', 2, 1 / 3, 'a third of the time']] },
    'Frostbreath': { fx: x => x.n.Cryo || x.n.Hydro ? [['atkP', 1, 1, 'after a Cryo or Hydro reaction']] : [] },
    'Fruit of Fulfillment': { fx: [['em', /gaining (\d+)/, 5, 'five stacks'], ['atkP', 1, -5, 'five stacks']] },
    "Heretic's Molten Blade": { fx: [['atkP', t => (t[0] + t[1]) / 2, 0.7, 'average over the rotation']] },
    'Ibis Piercer': { fx: [['em', EM, 2, 'two stacks']] },
    'Iron Sting': { fx: [['all', 1, 2, 'two stacks']] },
    "Jadefall's Splendor": { fx: [['ele', 2, 0.6, 'from Max HP, average over the rotation']] },
    'Kagotsurube Isshin': { fx: [['atkP', 2, 1, 'after a hit']], hit: [2.5, 1, 'atk'] },
    'Mailed Flower': { fx: [['atkP', 1, 1, 'after a reaction'], ['em', /and (\d+) respectively/, 1, 'after a reaction']] },
    'Makhaira Aquamarine': { fx: evenstar }, 'Wandering Evenstar': { fx: evenstar },
    'Moonpiercer': { fx: [['atkP', 1, 1, 'after picking up the Leaf']] },
    'Prospector\'s Shovel': { fx: x => [['lc', x.moon > 1 ? t => t[1] + t[2] : 2, 1]] },
    'Prototype Archaic': { hit: [1.3, 2, 'atk'] },
    'Prototype Crescent': { fx: [['atkP', 2, 1, 'after a weak point hit']] },
    'Prototype Rancour': { fx: [['atkP', 1, 4, 'four stacks'], ['defP', 1, 4, 'four stacks']] }, 'Whiteblind': { fx: [['atkP', 1, 4, 'four stacks'], ['defP', 1, 4, 'four stacks']] },
    'Ring of Yaxche': { fx: [['na', 2, 1, 'after a skill']] },
    'Royal Bow': { fx: [['cr', 1, 1.5, 'average stacks']] }, 'Royal Greatsword': { fx: [['cr', 1, 1.5, 'average stacks']] }, 'Royal Grimoire': { fx: [['cr', 1, 1.5, 'average stacks']] }, 'Royal Longsword': { fx: [['cr', 1, 1.5, 'average stacks']] }, 'Royal Spear': { fx: [['cr', 1, 1.5, 'average stacks']] },
    'Sacrificial Jade': { fx: [['hpP', 1, 1, 'for 10s after coming on the field'], ['em', EM, 1, 'for 10s after coming on the field']] },
    'Scion of the Blazing Sun': { fx: [['ca', 2, 1, 'after a Charged Attack']], hit: [2, 1, 'atk'] },
    'Sequence of Solitude': { hit: [1.3, 1, 'hp'] }, 'Ash-Graven Drinking Horn': { hit: [1.3, 1, 'hp'] },
    'Serpent Spine': { fx: [['all', 1, 5, 'five stacks']] },
    'Silverdawn': { fx: [['atkP', 1, 1, 'after a skill or burst']] },
    'Silvershower Heartstrings': { fx: [['hpP', 3, 1, 'three stacks']] },
    'Song of Stillness': { fx: [['all', 1, 1, 'after being healed']] },
    'Splendor of Tranquil Waters': { fx: [['skill', 1, 3, 'three stacks'], ['hpP', 2, 2, 'two stacks']] },
    'Staff of Homa': { fx: (x, c) => [['hpP', 1, 1], ['conv:hp', 2, 1], ...(c && c.name === 'Hu Tao' ? [['conv:hp', 4, 1, 'below 50% HP']] : [])] },
    'Staff of the Scarlet Sands': { fx: [['conv:em', 1, 1, ''], ['conv:em', 2, 3, 'three stacks']] },
    'The Alley Flash': { fx: [['all', 1, 1, 'while not taking damage']] },
    'The Black Sword': { fx: [['na', 1, 1], ['ca', 1, 1]] },
    'The Flute': { hit: [2.5, 1, 'atk'] },
    'The Viridescent Hunt': { hit: [11, 2, 'atk'] },
    'The Widsith': { fx: [['atkP', 1, 1 / 3, 'one of three, at random'], ['allEle', 2, 1 / 3, 'one of three, at random'], ['em', /(\d+)(?=\.| for| Elemental Mastery)(?!\.\d)(?!%)/, 1 / 3, 'one of three, at random']] },
    'Tidal Shadow': { fx: [['atkP', 1, 1, 'after being healed']] },
    'Toukabou Shigure': { fx: [['all', 1, 2 / 3, 'two thirds of the time']] },
    "Tulaytullah's Remembrance": { fx: [['na', /overall effect is ([\d.]+)%/, 0.8, 'average after a skill']] },
    'Windblume Ode': { fx: [['atkP', 1, 1, 'after a skill']] }
  };
  // The 4★ weapon each character starts with. Refinements follow what theorycrafters assume: Battle Pass weapons R1, wish weapons R3, forged ones R5.
  const TYPE = { WEAPON_SWORD_ONE_HAND: 'Finale of the Deep', WEAPON_CLAYMORE: 'Serpent Spine', WEAPON_POLE: 'Deathmatch', WEAPON_BOW: 'The Viridescent Hunt', WEAPON_CATALYST: 'The Widsith' };
  const PICK = {
    'Wolf-Fang': ['Furina', 'Xingqiu', 'Durin', 'Chiori', 'Albedo'], 'The Black Sword': ['Xilonen', 'Zibai'], "Xiphos' Moonlight": ['Kaedehara Kazuha'], 'Iron Sting': ['Kuki Shinobu'],
    'Sacrificial Jade': ['Neuvillette', 'Mualani', 'Columbina'], 'Prototype Amber': ['Sangonomiya Kokomi', 'Baizhu', 'Barbara'],
    'The Catch': ['Xiangling', 'Raiden Shogun'], 'Favonius Lance': ['Mika'],
    'The Stringless': ['Fischl', 'Kujou Sara', 'Collei'], Rust: ['Yoimiya'], 'Prototype Crescent': ['Ganyu', 'Lyney', 'Amber', 'Tighnari'], 'Song of Stillness': ['Chasca', 'Sethos']
  };
  const BP = ['Deathmatch', 'Serpent Spine', 'The Black Sword', 'Solar Pearl', 'The Viridescent Hunt', 'Wolf-Fang', 'Sacrificial Jade', 'Ballad of the Fjords', 'Scion of the Blazing Sun', 'Talking Stick'];
  const FORGED = /^(Prototype|Iron Sting|Compound Bow|Whiteblind|Crescent Pike|Blackcliff|Royal|Finale of the Deep|The Catch|Hamayumi|Mappa Mare|Song of Stillness|Tidal Shadow|Flowing Purity|Rightful Reward|Moonpiercer|Sapwood|Forest Regalia|Fruit of Fulfillment|King's Squire|Earth Shaker|Ring of Yaxche|Chain Breaker|Flute of Ezpitzal|Footprint of the Rainbow|Katsuragikiri|Kitain|Hakushin|Amenoma)/;
  const plain = s => String(s).replace(/"/g, '');
  window.GW.pick = c => Object.keys(PICK).find(w => PICK[w].includes(c.name)) || TYPE[c.weapon];
  window.GW.isPick = (w, name) => plain(w.name) === name;
  window.GW.refine = w => w.rank < 4 ? 5 : w.rank > 4 || BP.includes(plain(w.name)) ? 1 : FORGED.test(plain(w.name)) ? 5 : 3;
  // Reads one number out of a passive: percentages come back as fractions, plain numbers as they are.
  window.GW.num = (text, spec) => {
    const t = [...String(text).matchAll(/([\d.]+)%/g)].map(m => +m[1]);
    if (typeof spec === 'function') return spec(t) / 100;
    if (typeof spec === 'number') return (t[spec - 1] || 0) / 100;
    const m = String(text).match(spec); return m ? (/%/.test(m[0]) ? +m[1] / 100 : +m[1]) : 0;
  };
})();
