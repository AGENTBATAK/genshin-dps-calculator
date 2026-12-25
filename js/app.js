// Page code: state, views and events.
(function () {
  'use strict';
  const C = window.GC, D = window.GD;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = C.num, clamp = C.clamp;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const fmt = n => Number.isFinite(n) ? Math.round(n).toLocaleString() : '0';
  const fmt1 = n => Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 1 }) : '0';
  const pct = x => (Number.isFinite(x) ? x * 100 : 0).toLocaleString(undefined, { maximumFractionDigits: 1 }) + '%';
  const ELV = e => `var(--${String(e || 'physical').toLowerCase()})`;
  const ELS = C.ELS, CEL = ELS.slice(0, 7);
  const STATE_KEY = 'gdps:state:v2', LAST_KEY = 'gdps:last:v1'; // the team on screen, and the one from the visit before
  const STATN = { atk: 'ATK', hp: 'Max HP', def: 'DEF', em: 'EM' };
  const CATS = [['na', 'Normal Attack'], ['ca', 'Charged Attack'], ['plunge', 'Plunging Attack'], ['skill', 'Elemental Skill'], ['burst', 'Elemental Burst'], ['other', 'Other']];
  const KINDS = [['talent', 'Talent hit'], ['trans', 'Transformative reaction'], ['lsd', 'Lunar or Stellar hit'], ['lsi', 'Lunar or Stellar reaction (team)']];
  const BUFF_KEYS = [['atkP', 'ATK %'], ['atk', 'Flat ATK'], ['hpP', 'HP %'], ['hp', 'Flat HP'], ['defP', 'DEF %'], ['def', 'Flat DEF'], ['em', 'Elemental Mastery'],
    ['cr', 'CRIT Rate %'], ['cd', 'CRIT DMG %'], ['ele', 'Own element DMG Bonus %'], ['Physical', 'Physical DMG Bonus %'], ['all', 'DMG Bonus % on every hit'],
    ['na', 'Normal Attack DMG %'], ['ca', 'Charged Attack DMG %'], ['plunge', 'Plunging Attack DMG %'], ['skill', 'Elemental Skill DMG %'], ['burst', 'Elemental Burst DMG %'], ['cca', 'Charged Attack CRIT Rate %']];
  const SUB_KEYS = [['cr', 'CRIT Rate %'], ['cd', 'CRIT DMG %'], ['atkP', 'ATK %'], ['atk', 'Flat ATK'], ['hpP', 'HP %'], ['hp', 'Flat HP'], ['defP', 'DEF %'], ['def', 'Flat DEF'], ['em', 'Elemental Mastery'], ['er', 'Energy Recharge %']];
  const SLOTN = { na: 'Normal Attack', sk: 'Elemental Skill', bu: 'Elemental Burst', alt: 'Alternate sprint' };

  // ---------- state ----------
  const MEMBER = i => ({
    id: 'm' + i, aid: '', lv: '90/90', t: { na: 9, sk: 9, bu: 9 }, con: 0, inf: false, w: { id: '', lv: '90/90', r: 1 },
    a: { s1: '', s2: '', mode: '4', sands: 'atkP', goblet: 'ele', circlet: 'cr', q: 'high', sub: { cr: 20, cd: 40, atkP: 10, atk: 30, hpP: 5, hp: 250, defP: 5, def: 20, em: 40, er: 10 }, mv: {} },
    b: Object.fromEntries(BUFF_KEYS.map(k => [k[0], 0])),
    fx: {}   // effects read from constellation and weapon text that the user switched on or off
  });
  const PIECES = ['flower', 'plume', 'sands', 'goblet', 'circlet'];
  // Artifact substat quality presets, counted in average 5★ rolls. "m" rolls go to the stat the character scales with.
  const QUAL = {
    none: { label: 'No substats', cr: 0, cd: 0, m: 0, er: 0, em: 0, flat: 0 },
    low: { label: 'Starter (about 10 good rolls)', cr: 3, cd: 3, m: 2, er: 1, em: 0, flat: 1 },
    mid: { label: 'Good (about 20 good rolls)', cr: 5, cd: 6, m: 4, er: 2, em: 1, flat: 2 },
    high: { label: 'Excellent (about 30 good rolls)', cr: 8, cd: 10, m: 6, er: 3, em: 1, flat: 2 }
  };
  const QOPTS = Object.entries(QUAL).map(([k, v]) => [k, v.label]).concat([['custom', 'My exact numbers']]);
  const cleanMv = mv => { const o = {}; if (mv && typeof mv === 'object') PIECES.forEach(p => { const v = parseFloat(mv[p]); if (Number.isFinite(v)) o[p] = v; }); return o; };

  // Common team buffs. fx returns stat adds in internal units (fractions for %, plain numbers for flat) or {shred}.
  const ONFIELD = (r, m) => fieldOf() === m ? r : {}; // only the character on the field gets it
  const QB = [
    { id: 'nob', set: 'Noblesse Oblige', name: 'Noblesse Oblige (4-piece)', note: 'Party ATK +20% after the wearer uses their burst.', party: true, fx: () => ({ atkP: 0.2 }) },
    { id: 'mill', set: 'Tenacity of the Millelith', name: 'Tenacity of the Millelith (4-piece)', note: "Party ATK +20% after the wearer's skill hits.", party: true, fx: () => ({ atkP: 0.2 }) },
    { id: 'inst', set: 'Instructor', name: 'Instructor (4-piece)', note: 'Party Elemental Mastery +120 after the wearer triggers a reaction.', party: true, fx: () => ({ em: 120 }) },
    { id: 'ttds', wep: 'Thrilling Tales of Dragon Slayers', name: 'Thrilling Tales of Dragon Slayers', note: 'The character who comes in next gets ATK +24% to +48% (R1 to R5).', one: true, ref: true, fx: q => ({ atkP: [0.24, 0.3, 0.36, 0.42, 0.48][q.r - 1] || 0.24 }) },
    { id: 'petra', set: 'Archaic Petra', name: 'Archaic Petra (4-piece)', note: 'Party +35% DMG for the element of the crystallize shard picked up.', party: true, el: ['Pyro', 'Hydro', 'Electro', 'Cryo'], fx: q => ({ [q.el]: 0.35 }) },
    { id: 'vv', set: 'Viridescent Venerer', name: 'Viridescent Venerer (4-piece)', note: 'Enemy RES −40% to the swirled element.', el: ['Pyro', 'Hydro', 'Electro', 'Cryo'], fx: q => ({ shred: { [q.el]: 40 } }) },
    { id: 'deep', set: 'Deepwood Memories', name: 'Deepwood Memories (4-piece)', note: 'Enemy Dendro RES −30% after the wearer hits with Dendro.', fx: () => ({ shred: { Dendro: 30 } }) },
    { id: 'scroll', set: 'Scroll of the Hero of Cinder City', name: 'Scroll of the Hero of Cinder City (4-piece)', note: 'Party +12% DMG for the element that reacted, or +40% if the wearer uses Nightsoul.', party: true, el: ['Pyro', 'Hydro', 'Electro', 'Cryo', 'Anemo', 'Geo', 'Dendro'], fx: q => ({ [q.el]: q.by && /Nightsoul/i.test(charOf(q.by).talents.map(t => t.desc).join(' ')) ? 0.4 : 0.12 }) },
    { id: 'silk', set: "Silken Moon's Serenade", name: "Silken Moon's Serenade (4-piece)", note: 'Party Elemental Mastery +60 after the wearer deals Elemental DMG, or +120 with two Nod-Krai characters.', party: true, fx: () => ({ em: teamX().moon > 1 ? 120 : 60 }) },
    { id: 'furnace', set: 'Heart of the Furnace', name: 'Heart of the Furnace (4-piece)', note: 'Party Stellar reaction DMG +50%.', party: true, fx: () => ({ stel: teamX().st ? 0.5 : 0 }) },
    { id: 'gleam', find: ms => teamX().lunar ? ms.find(m => GLEAM.some(s => has4(m, s))) : null, name: 'Gleaming Moon', note: "Party Lunar reaction DMG +10% for each different one of Night of the Sky's Unveiling and Silken Moon's Serenade.", party: true, fx: () => ({ lun: 0.1 * GLEAM.filter(s => filled().some(m => has4(m, s))).length }) },
    { id: 'zl', who: '10000030', name: "Zhongli's Jade Shield", note: 'Enemy RES −20% to every element while shielded characters attack.', fx: () => ({ shred: Object.fromEntries(ELS.map(e => [e, 20])) }) },
    { id: 'ben', who: '10000032', name: 'Bennett: Fantastic Voyage', party: true, note: "Flat ATK = Bennett's base ATK (character + weapon) × his burst's ATK Bonus Ratio, +20% of base ATK at C1. The field doesn't last the whole rotation, so 90% of it counts for the character on the field and 65% for the others.",
      fx: (q, x) => { const t = x.c.talents.find(s => s.slot === 'bu'); const r = D.talentNum(t, /ATK Bonus Ratio/i, effLv(x.m, x.c, 'bu')) + (x.m.con >= 1 ? 0.2 : 0); return { atk: x.ms.base.atk * r }; }, per: (r, m) => ({ atk: (fieldOf() === m ? 0.9 : 0.65) * r.atk }) },
    { id: 'sara', who: '10000056', name: 'Kujou Sara: Tengu Juurai', note: "Flat ATK = Sara's base ATK × her skill's ATK Bonus Ratio.", one: true,
      fx: (q, x) => { const t = x.c.talents.find(s => s.slot === 'sk'); return { atk: x.ms.base.atk * D.talentNum(t, /ATK Bonus Ratio/i, effLv(x.m, x.c, 'sk')) }; } },
    { id: 'mona', who: '10000041', name: 'Mona: Omen', note: "Party DMG Bonus from Mona's burst. Counted at half, because Omen lasts only part of the rotation.", party: true,
      fx: (q, x) => ({ all: 0.5 * D.talentNum(x.c.talents.find(s => s.slot === 'bu'), /^DMG Bonus$/i, effLv(x.m, x.c, 'bu')) }) },
    { id: 'furina', who: '10000089', name: 'Furina: Let the People Rejoice', note: 'Party DMG Bonus at 240 Fanfare on average (360 from C1). The most is 300, or 400 from C1.', party: true,
      fx: (q, x) => ({ all: (x.m.con >= 1 ? 360 : 240) * D.talentNum(x.c.talents.find(s => s.slot === 'bu'), /Fanfare to DMG Increase/i, effLv(x.m, x.c, 'bu')) }) },
    { id: 'kazuha', who: '10000047', name: 'Kazuha: Poetics of Fuubutsu', note: "Party +0.04% DMG per point of Kazuha's Elemental Mastery for the swirled element.", party: true, el: ['Pyro', 'Hydro', 'Electro', 'Cryo'],
      fx: (q, x) => ({ [q.el]: 0.0004 * x.ms.st.em }) },
    { id: 'sucrose', who: '10000043', name: 'Sucrose: Mollis Favonius', note: "Everyone except Sucrose gets Elemental Mastery equal to 20% of hers.", party: true, notSelf: true,
      fx: (q, x) => ({ em: 0.2 * x.ms.st.em }) },
    { id: 'nahida', who: '10000073', name: 'Nahida: Compassion Illuminated', note: "Elemental Mastery equal to 25% of the party's highest EM (max 250) for the character in her burst field.", one: true,
      fx: (q, x) => ({ em: Math.min(250, 0.25 * Math.max(0, ...Object.values(x.all).filter(Boolean).map(s => s.st.em))) }) },
    { id: 'yelan', who: '10000060', name: 'Yelan: Adapt With Ease', note: 'The character on the field gets DMG that climbs from 1% to 50% over 15 seconds. Counted at 25%, the average.', one: true, fx: () => ({ all: 0.25 }) },
    { id: 'raiden', who: '10000052', name: 'Raiden Shogun: Eye of Stormy Judgment', note: "Teammates' Elemental Burst DMG rises with their Energy cost. Counted for a 70-Energy burst.", party: true, notSelf: true, fx: (q, x) => ({ burst: 70 * tn(x, 'sk', /Elemental Burst DMG Bonus/i) }) },
    { id: 'rosaria', who: '10000045', name: 'Rosaria: Shadow Samaritan', note: "Teammates get CRIT Rate equal to 15% of Rosaria's, up to 15%.", party: true, notSelf: true, fx: (q, x) => ({ cr: Math.min(0.15, 0.15 * x.ms.st.cr) }) },
    { id: 'candace', who: '10000072', name: 'Candace: Prayer of the Crimson Crown', note: "Party Normal Attack Elemental DMG from Candace's burst.", party: true, fx: (q, x) => ({ na: tn(x, 'bu', /^DMG Bonus/i) }) },
    { id: 'faruzan', who: '10000076', name: "Faruzan: The Wind's Secret Ways", note: 'Party Anemo DMG Bonus, and enemy Anemo RES goes down.', party: true, fx: (q, x) => ({ Anemo: tn(x, 'bu', /Anemo DMG Bonus/i), shred: { Anemo: 100 * tn(x, 'bu', /Anemo RES Decrease/i) } }) },
    { id: 'shenhe', who: '10000063', name: "Shenhe: Divine Maiden's Deliverance", note: 'Party Cryo DMG +15%, and enemy Cryo and Physical RES goes down. Icy Quill damage is not included.', party: true, fx: (q, x) => { const v = 100 * tn(x, 'bu', /RES Decrease/i); return { Cryo: 0.15, shred: { Cryo: v, Physical: v } }; } },
    { id: 'gorou', who: '10000055', name: "Gorou: Inuzaka All-Round Defense", note: 'Party flat DEF, and Geo DMG +15% with three Geo characters.', party: true, fx: (q, x) => ({ def: tn(x, 'sk', /DEF Increase/i), Geo: x.n.Geo >= 3 ? tn(x, 'sk', /Geo DMG Bonus/i) : 0 }) },
    { id: 'chev', who: '10000090', name: 'Chevreuse: Coordinated Tactics', note: 'In a team of only Pyro and Electro characters: enemy Pyro and Electro RES −40%, and ATK +1% per 1,000 of her Max HP, up to 40%.', party: true, fx: (q, x) => x.n.Pyro && x.n.Electro && Object.keys(x.n).length === 2 ? { atkP: Math.min(0.4, x.ms.st.hp / 1e5), shred: { Pyro: 40, Electro: 40 } } : {} },
    { id: 'iansan', who: '10000110', name: 'Iansan: The Three Principles of Power', note: "The character on the field gets ATK from Iansan's ATK.", one: true, fx: (q, x) => ({ atk: Math.min(tn(x, 'bu', /Max ATK Bonus/i), x.ms.st.atk * tn(x, 'bu', /High Nightsoul Points ATK/i)) }) },
    { id: 'nicole', who: '10000131', name: 'Nicole: Guidance of Theosis', note: "Party ATK from Nicole's ATK, plus 300.", party: true, fx: (q, x) => ({ atk: 300 + Math.min(tn(x, 'sk', /Max ATK Bonus/i), x.ms.st.atk * tn(x, 'sk', /ATK Bonus Ratio/i)) }) },
    { id: 'ineffa', who: '10000116', name: 'Ineffa: Panoramic Permutation Protocol', note: "The character on the field gets Elemental Mastery equal to 6% of Ineffa's ATK.", one: true, fx: (q, x) => ({ em: 0.06 * x.ms.st.atk }) },
    { id: 'danica', who: '10000147', name: 'Danica: Storm Anchor', note: "Party ATK from Danica's ATK. Enemy Electro RES −15%, or Electro and Cryo RES −30% with Stellar-Conduct.", party: true, fx: (q, x) => ({ atk: Math.min(tn(x, 'bu', /Max ATK Bonus/i), x.ms.st.atk * tn(x, 'bu', /ATK Bonus Ratio/i)), shred: teamX().sc ? { Electro: 30, Cryo: 30 } : { Electro: 15 } }) },
    { id: 'anastasya', who: '10000149', name: 'Anastasya: Accolades', note: 'Party CRIT DMG +12% after her skill. While she is off the field, her burst also raises party Stellar reaction DMG.', party: true, fx: (q, x) => ({ cd: 0.12, stel: teamX().st && fieldOf() !== x.m ? tn(x, 'bu', /Reaction DMG Increase/i) : 0 }) },
    { id: 'columbina', who: '10000125', name: 'Columbina: Moonlit Melancholy', note: 'Party Lunar reaction DMG Bonus in her Lunar Domain.', party: true, fx: (q, x) => ({ lun: teamX().lunar ? tn(x, 'bu', /Lunar Reaction DMG Bonus/i) : 0 }) },
    { id: 'illuga', who: '10000127', name: "Illuga: Oriole-Song", note: "Flat DMG from Illuga's Elemental Mastery on the team's Geo and Lunar-Crystallize hits.", party: true, fx: (q, x) => { const k = Math.min(3, (x.n.Geo || 0) + (x.n.Hydro || 0)) - 1, em = x.ms.st.em; return { geoF: em * (tn(x, 'bu', /^Geo DMG Bonus/i) + [0.07, 0.14, 0.24][Math.max(0, k)]), lzF: teamX().lz ? em * (tn(x, 'bu', /Lunar-Crystallize Reaction DMG Bonus/i) + [0.48, 0.96, 1.6][Math.max(0, k)]) : 0 }; } },
    { id: 'oath', who: '10000127', name: "Illuga: Lightkeeper's Oath", note: "Teammates' Geo DMG gets CRIT Rate +5% and CRIT DMG +10% (10% and 30% at C6). With two Nod-Krai characters, Elemental Mastery +50 (80 at C6). From C4, the character on the field gets 200 DEF.", party: true, notSelf: true,
      fx: (q, x) => { const six = x.m.con >= 6; return { em: teamX().moon > 1 ? (six ? 80 : 50) : 0, cr: six ? 0.1 : 0.05, cd: six ? 0.3 : 0.1, def: x.m.con >= 4 ? 200 : 0 }; },
      per: (r, m) => { const { cr, cd, def, ...o } = r; return { ...o, ...(charOf(m).el === 'Geo' ? { cr, cd } : {}), ...(fieldOf() === m ? { def } : {}) }; } },
    { id: 'moonsign', find: ms => { const t = teamX(); return t.lunar && t.moon > 1 ? ms.find(m => !MOON.includes(charOf(m).name)) : null; }, stat: true, name: 'Moonsign: Ascendant Gleam', note: 'With two Nod-Krai characters, any other character who uses a skill or burst raises party Lunar reaction DMG, by up to 36%. It grows with their ATK, Max HP, DEF or Elemental Mastery, depending on their element. The best one in the team counts.', party: true,
      fx: (q, x) => ({ lun: Math.max(0, ...filled().filter(m => !MOON.includes(charOf(m).name) && x.all[m.id]).map(m => { const s = x.all[m.id].st, e = charOf(m).el; return Math.min(0.36, e === 'Hydro' ? s.hp * 0.000006 : e === 'Geo' ? s.def * 0.0001 : e === 'Dendro' || e === 'Anemo' ? s.em * 0.000225 : s.atk * 0.00009); })) }) },
    { id: 'odette', who: '10000150', name: 'Odette: Marvelous Splendor', note: "Teammates' Stellar reaction DMG +60% while her Dance Double is out (90% from C1). C2 adds ATK and lowers enemy RES, and C4 adds half of her burst's bonus.", party: true, notSelf: true,
      fx: (q, x) => { const t = teamX(), c = x.m.con, n = c >= 1 ? 6 : 4; return t.st ? { stel: 0.15 * n + (c >= 4 ? 0.5 * tn(x, 'bu', /Reaction DMG Bonus/i) : 0), atkP: c >= 2 ? 0.07 * n : 0, ...(c >= 2 ? { shred: t.sc ? { Cryo: 20, Electro: 20 } : { Cryo: 20, Anemo: 20 } } : {}) } : {}; } },
    { id: 'alyosha', who: '10000148', name: "Alyosha: Hunter's Precision", note: 'The character on the field gets ATK, and Stellar-Conduct DMG +20%.', one: true, fx: (q, x) => ({ atkP: tn(x, 'sk', /Precision ATK Bonus/i), sc: teamX().sc ? 0.2 : 0 }) },
    { id: 'cryotrav', find: ms => teamX().st ? ms.find(m => /-cryo$/.test(m.aid)) : null, stat: true, name: 'Cryo Traveler: Frostglow', note: "From C2, the character on the field gets Elemental Mastery +120. At C6, teammates' Stellar reaction DMG +40%.", party: true, notSelf: true,
      fx: (q, x) => ({ stel: x.m.con >= 6 ? 0.4 : 0, em: x.m.con >= 2 ? 120 : 0 }), per: (r, m) => { const { em, ...o } = r; return fieldOf() === m && em ? { ...o, em } : o; } },
    { id: 'linnea', who: '10000130', name: 'Linnea: Field Observation Notes', note: 'Enemy Geo RES −15%, or −30% with two Nod-Krai characters.', fx: () => ({ shred: { Geo: teamX().moon > 1 ? 30 : 15 } }) },
    { id: 'hymn', who: '10000119', name: 'Lauma: Pale Hymn', note: "Flat DMG from Lauma's Elemental Mastery on bloom reactions, and Lunar-Bloom CRIT Rate +10% and CRIT DMG +20%.", party: true, fx: (q, x) => ({ blF: x.ms.st.em * tn(x, 'bu', /^Bloom, Hyperbloom/i), ...(teamX().lb ? { lbF: x.ms.st.em * tn(x, 'bu', /^Lunar-Bloom DMG Increase/i), lbcr: 0.1, lbcd: 0.2 } : {}) }) },
    { id: 'xilonen', who: '10000103', name: "Xilonen: Yohual's Scratch", note: "Enemy RES goes down for Geo and for the team's Pyro, Hydro, Cryo and Electro.", fx: (q, x) => { const v = 100 * tn(x, 'sk', /RES Decrease/i), l = ['Pyro', 'Hydro', 'Cryo', 'Electro'].filter(e => x.n[e]); const o = Object.fromEntries(l.map(e => [e, v])); if (l.reduce((s, e) => s + x.n[e], 0) < 3) o.Geo = v; return { shred: o }; } },
    { id: 'citlali', who: '10000107', name: "Citlali: Mamaloaco's Frigid Rain", note: 'Enemy Pyro and Hydro RES −20% after Melt or Frozen.', fx: (q, x) => ({ shred: x.n.Pyro || x.n.Hydro ? { Pyro: 20, Hydro: 20 } : {} }) },
    { id: 'escoffier', who: '10000112', name: 'Escoffier: Inspiration-Immersed Seasoning', note: 'Enemy Hydro and Cryo RES −5%, −10%, −15% or −55% with one to four Hydro or Cryo characters.', fx: (q, x) => { const v = [0, 5, 10, 15, 55][Math.min(4, (x.n.Hydro || 0) + (x.n.Cryo || 0))]; return { shred: { Hydro: v, Cryo: v } }; } },
    { id: 'vody', who: '10000140', name: 'Vodyanitsa: Sonorous Dawn', note: 'Enemy Hydro and Cryo RES goes down, and Anemo RES −35% with Stellar Swirl.', fx: (q, x) => { const v = 100 * tn(x, 'sk', /RES Reduction$/i); return { shred: { Hydro: v, Cryo: v, ...(teamX().ss ? { Anemo: 35 } : {}) } }; } },
    { id: 'lauma', who: '10000119', name: 'Lauma: Dawnless Rest of Karsikko', note: 'Enemy Dendro and Hydro RES goes down.', fx: (q, x) => { const v = 100 * tn(x, 'sk', /RES Decrease$/i); return { shred: { Dendro: v, Hydro: v } }; } },
    { id: 'polestar', find: ms => teamX().sc ? ms[0] : null, name: 'Polestar Field', note: 'Party Cryo and Electro DMG +36% and enemy Physical RES −40% inside the field Stellar-Conduct creates. Counted for 8 recorded hits; the range is 20% to 40%.', party: true, fx: () => ({ Cryo: 0.36, Electro: 0.36, shred: { Physical: 40 } }) },
    { id: 'durin', who: '10000123', name: 'Durin: Dragon of White Flame', note: "In a team without Hydro or Cryo: enemy RES −20% for Pyro and the element it reacts with, or −35% with two Hexerei characters.", fx: (q, x) => { const t = teamX(); if (!t.light) return {}; const v = t.hex ? 35 : 20, o = { Pyro: v }; ['Electro', 'Dendro', 'Geo'].forEach(e => { if (x.n[e]) o[e] = v; }); return x.n.Electro || x.n.Dendro || x.n.Geo || x.n.Anemo ? { shred: o } : {}; } },
    { id: 'fischl', who: '10000031', name: 'Fischl: Phantasmal Nocturne', note: 'With two Hexerei characters: ATK +22.5% after Overloaded, or Elemental Mastery +90 after Electro-Charged.', party: true, fx: (q, x) => teamX().hex ? { ...(x.n.Pyro ? { atkP: 0.225 } : {}), ...(x.n.Hydro ? { em: 90 } : {}) } : {} },
    { id: 'suchex', who: '10000043', name: 'Sucrose: Sevenfold Transmutation', note: 'With two Hexerei characters: party DMG +5.7%, and Hexerei characters another 7.1%.', party: true, fx: () => ({ all: teamX().hex ? 0.057 : 0 }), per: (r, m) => ({ all: r.all + (HEX.includes(charOf(m).name) ? 0.071 : 0) }) },
    { id: 'sucem', who: '10000043', name: 'Sucrose: Catalyst Conversion', note: 'Elemental Mastery +50 for characters of the swirled element. At C6, the party gets +20% DMG of that element.', party: true, notSelf: true, fx: (q, x) => ({ em: 50, ...(x.m.con >= 6 ? { [defEl()]: 0.2 } : {}) }), per: (r, m) => { const { em, ...o } = r; return charOf(m).el === defEl() ? r : o; } },
    { id: 'albem', who: '10000038', name: 'Albedo: Homuncular Nature', note: 'Party Elemental Mastery +125 for 10 seconds after his burst, counted at half. With two Hexerei characters, party DMG +4% per 1,000 of his DEF, and Hexerei characters another 10%.', party: true, fx: (q, x) => ({ em: 62, all: teamX().hex ? 0.00004 * x.ms.st.def : 0 }), per: (r, m) => ({ ...r, ...(r.all ? { all: r.all * (HEX.includes(charOf(m).name) ? 3.5 : 1) } : {}) }) },
    { id: 'quill', who: '10000063', name: 'Shenhe: Icy Quill', note: "Flat DMG from Shenhe's ATK on the party's Cryo hits, 9 per character every 20 seconds, and up to 15% more skill, burst or attack DMG, counted at about half.", party: true,
      fx: (q, x) => ({ skill: 0.09, burst: 0.09, na: 0.07, ca: 0.07, plunge: 0.07, quota: { el: 'Cryo', n: 9, notBy: true, v: x.ms.st.atk * tn(x, 'sk', /^DMG Bonus/i), what: '9 Cryo hits each' } }) },
    { id: 'yunjin', who: '10000064', name: 'Yun Jin: Flying Cloud Flag Formation', note: "Flat DMG from Yun Jin's DEF on the party's Normal Attacks, 30 hits per character. At C2, Normal Attack DMG +15%.", party: true,
      fx: (q, x) => ({ na: x.m.con >= 2 ? 0.15 : 0, quota: { cat: ['na'], n: 30, v: x.ms.st.def * (tn(x, 'bu', /DMG Increase/i) + [0, 0.025, 0.05, 0.075, 0.115][Math.min(4, teamX().els)]), what: '30 Normal Attacks each' } }) },
    { id: 'gorou2', who: '10000055', name: 'Gorou: Heedless of the Wind and Weather', note: "Party DEF +25% after his burst. At C6, party Geo CRIT DMG +10%, +20% or +40% with one, two or three Geo characters.", party: true, fx: (q, x) => ({ defP: 0.25, cdGeo: x.m.con >= 6 ? [0, 0.1, 0.2, 0.4][Math.min(3, x.n.Geo || 1)] : 0 }) },
    { id: 'nichex', who: '10000131', name: "Nicole: Hexerei Projections", note: "With two Hexerei characters, a Hexerei character's Arcane Projections gain 300% of Nicole's ATK.", party: true, fx: (q, x) => teamX().hex && HEX.includes(charOf(fieldOf()).name) ? { quota: { name: 'Arcane Projection', n: 99, v: 3 * x.ms.st.atk, what: 'Arcane Projections' } } : {} },
    { id: 'chev6', who: '10000090', name: 'Chevreuse: In Pursuit of Ending Evil', note: 'At C6, party Pyro and Electro DMG +20% per heal, up to 60%. Counted at 40%.', party: true, fx: (q, x) => x.m.con >= 6 ? { Pyro: 0.4, Electro: 0.4 } : {} },
    { id: 'xl6', who: '10000023', name: 'Xiangling: Condensed Pyronado', note: 'At C6, party Pyro DMG +15% during Pyronado. Counted at 11%.', party: true, fx: (q, x) => x.m.con >= 6 ? { Pyro: 0.11 } : {} },
    { id: 'ben6', who: '10000032', name: 'Bennett: Fire Ventures With Me', note: 'At C6, sword, claymore and polearm users in his field get Pyro DMG +15%.', party: true, fx: (q, x) => x.m.con >= 6 ? { Pyro: 0.15 } : {}, per: (r, m) => melee(charOf(m)) ? r : {} },
    { id: 'sara6', who: '10000056', name: 'Kujou Sara: Sin of Pride', note: 'At C6, the character on the field gets Electro CRIT DMG +60%.', one: true, fx: (q, x) => x.m.con >= 6 ? { cdElectro: 0.6 } : {} },
    { id: 'far6', who: '10000076', name: 'Faruzan: Hurricane Guard', note: "Flat DMG from 32% of Faruzan's base ATK on the party's Anemo hits. At C6, party Anemo CRIT DMG +40%.", party: true, fx: (q, x) => ({ cdAnemo: x.m.con >= 6 ? 0.4 : 0, quota: { el: 'Anemo', n: 18, v: 0.32 * x.ms.base.atk, what: 'Anemo hits' } }) },
    { id: 'xq2', who: '10000025', name: 'Xingqiu: Rainbow Upon the Azure Sky', note: 'At C2, enemy Hydro RES −15%.', fx: (q, x) => x.m.con >= 2 ? { shred: { Hydro: 15 } } : {} },
    { id: 'bei6', who: '10000024', name: 'Beidou: Bane of Evil', note: 'At C6, enemy Electro RES −15%.', fx: (q, x) => x.m.con >= 6 ? { shred: { Electro: 15 } } : {} },
    { id: 'chong', who: '10000036', name: 'Chongyun: Rimechaser Blade', note: 'Enemy Cryo RES −10% after his skill field ends.', fx: () => ({ shred: { Cryo: 10 } }) },
    { id: 'lisa', who: '10000006', name: 'Lisa: Static Electricity Field', note: 'Enemy DEF −15% from Lightning Rose.', fx: () => ({ defr: 15 }) },
    { id: 'razor4', who: '10000020', name: 'Razor: Bite', note: 'At C4, enemy DEF −15% after his skill.', fx: (q, x) => x.m.con >= 4 ? { defr: 15 } : {} },
    { id: 'aino', who: '10000121', name: 'Aino: Theory of Ash-Field Equilibrium', note: 'At C1, the character on the field gets Elemental Mastery +80. At C6, Lunar, Bloom and Electro-Charged DMG +15%, or +35% with two Nod-Krai characters.', party: true,
      fx: (q, x) => { const v = x.m.con >= 6 ? (teamX().moon > 1 ? 0.35 : 0.15) : 0; return { em: x.m.con >= 1 ? 80 : 0, lun: v, rxBloom: v, 'rxElectro-Charged': v }; }, per: (r, m) => { const { em, ...o } = r; return em && fieldOf() === m ? r : o; } },
    { id: 'baizhu', who: '10000082', name: 'Baizhu: All Things Are of the Earth', note: "Bloom, Hyperbloom, Burgeon and Burning DMG +2% per 1,000 of Baizhu's Max HP, up to 100%. Aggravate and Spread +0.8% per 1,000, up to 40%.", party: true,
      fx: (q, x) => { const k = Math.min(50, x.ms.st.hp / 1000); return { rxBloom: 0.02 * k, rxHyperbloom: 0.02 * k, rxBurgeon: 0.02 * k, rxBurning: 0.02 * k, rxaggravate: 0.008 * k, rxspread: 0.008 * k, lb: 0.007 * k }; } },
    { id: 'ganyu', who: '10000037', name: 'Ganyu: Harmony between Heaven and Earth', note: "The character on the field gets Cryo DMG +20% in Ganyu's burst.", party: true, notSelf: true, fx: () => ({ Cryo: 0.2 }), per: ONFIELD },
    { id: 'ayato', who: '10000066', name: 'Ayato: Kamisato Art: Suiyuu', note: "The character on the field gets Normal Attack DMG from Ayato's burst.", party: true, notSelf: true, fx: (q, x) => ({ na: tn(x, 'bu', /Normal Attack DMG Bonus/i) }), per: ONFIELD },
    { id: 'mavuika', who: '10000106', name: 'Mavuika: Kiongozi', note: 'The character on the field gets up to 40% more DMG after her burst, fading over 20 seconds. Counted at 20%.', party: true, notSelf: true, fx: () => ({ all: 0.2 }), per: ONFIELD },
    { id: 'venti', who: '10000022', name: 'Venti: Hexerei Rite', note: 'With two Hexerei characters, the character on the field deals 50% more DMG after a Swirl during his burst. Counted at 20%.', party: true, notSelf: true, fx: () => ({ all: teamX().hex ? 0.2 : 0 }), per: ONFIELD },
    { id: 'xianyun', who: '10000093', name: 'Xianyun: Galefeather Pursuit', note: "Flat DMG from 200% of Xianyun's ATK, up to 9,000, on eight Plunging Attacks of the character on the field.", party: true, notSelf: true, fx: (q, x) => ({ quota: { cat: ['plunge'], not: /^Plunge DMG/, n: 8, v: Math.min(9000, 2 * x.ms.st.atk), what: 'eight Plunging Attacks' } }) },
    { id: 'sigew', who: '10000095', name: 'Sigewinne: Requires Appropriate Rest', note: "Flat DMG from Sigewinne's Max HP above 30,000, up to 2,800, on ten Elemental Skill hits of teammates off the field.", party: true, notSelf: true, fx: (q, x) => ({ quota: { cat: ['skill'], n: 5, v: clamp((x.ms.st.hp - 30000) * 0.08, 0, 2800), what: 'Elemental Skill hits' } }) },
    { id: 'layla4', who: '10000074', name: 'Layla: Starry Illumination', note: "At C4, flat DMG from 5% of Layla's Max HP on a few Normal and Charged Attacks.", party: true, fx: (q, x) => x.m.con >= 4 ? { quota: { cat: ['na', 'ca'], n: 5, v: 0.05 * x.ms.st.hp, what: 'five attacks each' } } : {} },
    { id: 'lynette', who: '10000083', name: 'Lynette: Sophisticated Synergy', note: "Party ATK +8% to +20% by the number of elements in the team, for 10 seconds after Lynette's burst. Counted at 70%.", party: true, fx: () => ({ atkP: 0.7 * [0, 0.08, 0.12, 0.16, 0.2][Math.min(4, teamX().els)] }) },
    { id: 'yoimiya', who: '10000049', name: 'Yoimiya: Summer Night’s Dawn', note: "Teammates' ATK +10% to +20% for 15 seconds after her burst. Counted at 12%.", party: true, notSelf: true, fx: () => ({ atkP: 0.12 }) },
    { id: 'heizou', who: '10000059', name: 'Heizou: Penetrative Reasoning', note: "Teammates' Elemental Mastery +80 for 10 seconds after his skill.", party: true, notSelf: true, fx: () => ({ em: 60 }) },
    { id: 'collei4', who: '10000067', name: 'Collei: Gift of the Woods', note: "At C4, teammates' Elemental Mastery +60 during her burst.", party: true, notSelf: true, fx: (q, x) => x.m.con >= 4 ? { em: 60 } : {} },
    { id: 'lanyan4', who: '10000108', name: 'Lan Yan: With Drakefalcon’s Blood-Pearls Adorned', note: 'At C4, party Elemental Mastery +60 after her burst.', party: true, fx: (q, x) => x.m.con >= 4 ? { em: 60 } : {} },
    { id: 'kirara6', who: '10000061', name: 'Kirara: Countless Sights to See', note: 'At C6, party Elemental DMG +12%.', party: true, fx: (q, x) => x.m.con >= 6 ? { allEle: 0.12 } : {} },
    { id: 'thoma6', who: '10000050', name: 'Thoma: Burning Heart', note: 'At C6, party Normal, Charged and Plunging Attack DMG +15%.', party: true, fx: (q, x) => x.m.con >= 6 ? { na: 0.15, ca: 0.15, plunge: 0.15 } : {} },
    { id: 'candace2', who: '10000072', name: 'Candace: Celestial Dome of Sand', note: "Party Normal Attack Elemental DMG +0.5% per 1,000 of Candace's Max HP.", party: true, fx: (q, x) => ({ na: 0.000005 * x.ms.st.hp }) },
    { id: 'barbara2', who: '10000014', name: 'Barbara: Vitality Burst', note: 'At C2, the character on the field gets Hydro DMG +15%.', one: true, fx: (q, x) => x.m.con >= 2 ? { Hydro: 0.15 } : {} },
    { id: 'yaoyao1', who: '10000077', name: 'Yaoyao: Adeptus’ Tutelage', note: 'At C1, the character on the field gets Dendro DMG +15%.', one: true, fx: (q, x) => x.m.con >= 1 ? { Dendro: 0.15 } : {} },
    { id: 'diona6', who: '10000039', name: 'Diona: Cat’s Tail Closing Time', note: 'At C6, the character on the field gets Elemental Mastery +200 above half HP.', one: true, fx: (q, x) => x.m.con >= 6 ? { em: 200 } : {} },
    { id: 'ororon6', who: '10000105', name: 'Ororon: Ode to Deep Springs', note: 'At C6, the character on the field gets ATK +10% per Hypersense, up to 30%. Counted at 20%.', one: true, fx: (q, x) => x.m.con >= 6 ? { atkP: 0.2 } : {} },
    { id: 'mika', who: '10000080', name: 'Mika: Suppressive Barrage', note: 'The character on the field gets Physical DMG +30%, and at C6 another 10% and Physical CRIT DMG +60%.', one: true, fx: (q, x) => ({ Physical: x.m.con >= 6 ? 0.4 : 0.3, cdPhysical: x.m.con >= 6 ? 0.6 : 0 }) },
    { id: 'jahoda6', who: '10000124', name: 'Jahoda: C6', note: 'At C6 with two Nod-Krai characters, those characters get CRIT Rate +5% and CRIT DMG +40%.', party: true, fx: (q, x) => x.m.con >= 6 && teamX().moon > 1 ? { cr: 0.05, cd: 0.4 } : {}, per: (r, m) => MOON.includes(charOf(m).name) ? r : {} },
    { id: 'kachina4', who: '10000100', name: 'Kachina: More Foes, More Caution', note: 'At C4, the character on the field gets DEF +8% against one enemy.', one: true, fx: (q, x) => x.m.con >= 4 ? { defP: 0.08 } : {} },
    { id: 'valeriy2', who: '10000137', name: 'Valeriy: C2', note: 'At C2, party Elemental Mastery +100 after his skill.', party: true, fx: (q, x) => x.m.con >= 2 ? { em: 100 } : {} },
    { id: 'tdendro', find: ms => ms.find(m => /-grass$|-dendro$/.test(m.aid)) || null, stat: true, name: 'Dendro Traveler: Verdant Overgrowth', note: 'The character on the field gets Elemental Mastery +60 near the lamp, and Dendro DMG +12% at C6.', one: true, fx: (q, x) => ({ em: 60, Dendro: x.m.con >= 6 ? 0.12 : 0 }) },
    { id: 'tpyro', find: ms => ms.find(m => /-fire$|-pyro$/.test(m.aid)) || null, stat: true, name: 'Pyro Traveler: C1', note: 'At C1, the character on the field deals 6% more DMG, or 15% in Nightsoul.', one: true, fx: (q, x) => x.m.con >= 1 ? { all: NATLAN.includes(charOf(fieldOf()).name) || fieldOf() === x.m ? 0.15 : 0.06 } : {} },
    { id: 'tgeo', find: ms => ms.find(m => /-rock$|-geo$/.test(m.aid)) || null, stat: true, name: 'Geo Traveler: Invincible Stonewall', note: 'At C1, the character on the field gets CRIT Rate +10% inside his burst.', one: true, fx: (q, x) => x.m.con >= 1 ? { cr: 0.1 } : {} },
    { id: 'nilouem', who: '10000070', name: 'Nilou: Court of Dancing Petals', note: 'In a team of only Dendro and Hydro characters, party Elemental Mastery +100.', party: true, fx: (q, x) => x.n.Dendro && x.n.Hydro && teamX().els === 2 ? { em: 100 } : {} },
    { id: 'prune', who: '10000132', name: 'Prune: Tolling Synchronicity', note: "Teammates' DMG goes up with Prune's ATK above 2,000, up to 50%.", party: true, notSelf: true, fx: (q, x) => ({ all: Math.min(0.5, Math.max(0, x.ms.st.atk - 2000) * 0.00025) }) },
    { id: 'qiqi', who: '10000035', name: 'Qiqi: Seven Sacred Treasures', note: 'Party Stellar reaction DMG +50%.', party: true, fx: () => ({ stel: teamX().st ? 0.5 : 0 }) },
    { id: 'mizuki', who: '10000109', name: 'Mizuki: Vast Be the Dream', note: "Teammates get Elemental Mastery equal to 10% of Mizuki's while she is on the field.", party: true, notSelf: true, fx: (q, x) => ({ em: fieldOf() === x.m ? 0.1 * x.ms.st.em : 0 }) },
    { id: 'superc', find: ms => { const x = teamX(); return x.n.Cryo && x.n.Electro && !x.sc ? ms.find(m => charOf(m).el === 'Electro') : null; }, name: 'Superconduct', note: 'Enemy Physical RES −40% when Cryo meets Electro.', fx: () => ({ shred: { Physical: 40 } }) }
  ];
  const GLEAM = ["Night of the Sky's Unveiling", "Silken Moon's Serenade"];
  // A value from the talent table of the character giving the buff.
  const tn = (x, slot, re) => D.talentNum(x.c.talents.find(t => t.slot === slot), re, effLv(x.m, x.c, slot));
  const ENEMY = () => ({ lvl: 100, dr: 0, di: 0, red: 0, res: Object.fromEntries(ELS.map(e => [e, 10])), shred: Object.fromEntries(ELS.map(e => [e, 0])) });
  const RESO = () => ({ Pyro: true, Hydro: true, Cryo: true, Geo: true, Dendro: 50 });
  const HIT = (kind, c) => ({
    id: uid(), kind, c: c || '', n: 1, name: '', src: '', el: 'Pyro', cat: 'na', atk: kind === 'talent' || kind === 'lsd' ? 100 : 0, hp: 0, def: 0, em: 0,
    bonus: 0, cr: 0, cd: 0, flat: 0, bm: 100, elev: 0, ign: 0, rx: 'none', rxb: 0, type: '', sel: 'Hydro', chain: 'none', cb: 0, tcr: 0, tcd: 0, bb: 0, rf: 0, rec: 0,
    rxs: 1, xa: 0, xh: 0, xd: 0, xe: 0, co: {}   // share of these hits that react, and extra scaling in % of ATK, Max HP, DEF and EM
  });
  const BLANK = () => ({ v: 2, time: 20, sel: 0, field: '', rot: 'auto', ov: {}, team: [0, 1, 2, 3].map(MEMBER), reso: RESO(), enemy: ENEMY(), hits: [], qb: {} });

  function fill(o, t) {
    const x = Array.isArray(t) ? [] : {};
    for (const k in t) {
      const v = o == null ? undefined : o[k];
      if (typeof t[k] === 'number') x[k] = num(v, t[k]);
      else if (typeof t[k] === 'string') x[k] = v == null ? t[k] : String(v).slice(0, 80);
      else if (typeof t[k] === 'boolean') x[k] = v == null ? t[k] : !!v;
      else if (t[k] && typeof t[k] === 'object') x[k] = fill(v && typeof v === 'object' ? v : {}, t[k]);
      else x[k] = t[k];
    }
    return x;
  }
  const cleanId = v => String(v == null ? '' : v).replace(/[^a-z0-9-]/gi, '').slice(0, 24);
  const cleanFx = o => { const r = {}; if (o && typeof o === 'object') for (const k in o) if (/^(?:c[1-6]|w|s|t)-\d{1,2}$/.test(k)) r[k] = !!o[k]; return r; };
  function norm(d) {
    if (!d || typeof d !== 'object' || !Array.isArray(d.team)) return null;
    const s = fill(d, { v: 2, time: 20, sel: 0 });
    s.sel = clamp(Math.round(s.sel), 0, 3);
    s.team = [0, 1, 2, 3].map(i => { const t = MEMBER(i); const src = d.team[i] || {}; const m = fill(src, t); m.id = t.id; m.aid = cleanId(m.aid); m.w.id = cleanId(m.w.id); m.a.s1 = cleanId(m.a.s1); m.a.s2 = cleanId(m.a.s2); m.a.mv = cleanMv(src.a && src.a.mv); m.fx = cleanFx(src.fx); return m; });
    s.field = /^m[0-3]$/.test(String(d.field || '')) ? d.field : '';
    s.team.forEach((m, i) => {
      const sa = (d.team[i] || {}).a;
      if (sa && sa.sub && sa.q == null) m.a.q = 'custom'; // builds saved before quality presets keep their numbers
      if (m.a.q !== 'custom' && !QUAL[m.a.q]) m.a.q = 'custom';
    });
    // Older saved builds have no rotation mode: keep their own rows if they have any.
    s.rot = d.rot === 'auto' || d.rot === 'custom' ? d.rot : (Array.isArray(d.hits) && d.hits.length ? 'custom' : 'auto');
    s.ov = {};
    if (d.ov && typeof d.ov === 'object') for (const k in d.ov) {
      const key = String(k).replace(/[^\w.|-]/g, '').slice(0, 60), o = d.ov[k] || {};
      if (!key) continue;
      const x = {}; if (o.n != null) x.n = Math.max(0, num(o.n)); if (typeof o.rx === 'string') x.rx = o.rx.replace(/\W/g, '').slice(0, 12);
      s.ov[key] = x;
    }
    s.qb = {};
    if (d.qb && typeof d.qb === 'object') for (const k in d.qb) {
      if (!QB.some(x => x.id === k)) continue;
      const q = d.qb[k] || {};
      s.qb[k] = { on: !!q.on, to: /^m[0-3]$/.test(String(q.to || '')) ? q.to : '', el: ELS.includes(q.el) ? q.el : '', r: clamp(Math.round(num(q.r, 1)), 1, 5) };
    }
    s.reso = fill(d.reso, RESO());
    s.enemy = fill(d.enemy, ENEMY());
    s.hits = (Array.isArray(d.hits) ? d.hits : []).slice(0, 200).map(h => {
      const x = fill(h, HIT('talent'));
      x.id = cleanId(h && h.id).replace(/-/g, '') || uid();
      x.c = cleanId(x.c); x.src = String(x.src || '').replace(/[^\w.-]/g, '').slice(0, 40);
      if (!KINDS.some(k => k[0] === x.kind)) x.kind = 'talent';
      if (!ELS.includes(x.el)) x.el = 'Pyro';
      if (!CATS.some(k => k[0] === x.cat)) x.cat = 'other';
      x.co = {};
      if (h && h.co && typeof h.co === 'object') for (const k in h.co) { const id = cleanId(k); if (/^m[0-3]$/.test(id)) x.co[id] = { on: !!(h.co[k] && h.co[k].on), b: num(h.co[k] && h.co[k].b) }; }
      return x;
    });
    return s;
  }

  // ---------- data ----------
  let L = null;            // lists
  const CH = {};           // loaded characters
  const WP = {};           // loaded weapons
  let S = null, hist = [], hi = 0, saveT = 0, dockT = 0, msgT = 0;
  let view = 'calc', arg = '', fromLink = false, advT = 0, lastDps = 0;
  const sheetRx = {};
  const openMore = new Set(), openRows = new Set();
  const summoned = new Set(); // party slots that just got a character, for the arrival animation

  async function ensure(m) {
    const jobs = [];
    if (m.aid && !CH[m.aid]) jobs.push(D.loadChar(m.aid).then(c => { CH[m.aid] = c; }).catch(() => { }));
    if (m.w.id && !WP[m.w.id]) jobs.push(D.loadWeapon(m.w.id).then(w => { WP[m.w.id] = w; }).catch(() => { }));
    await Promise.all(jobs);
  }
  const ensureAll = () => Promise.all(S.team.map(ensure));
  const charOf = m => m && m.aid ? CH[m.aid] : null;
  const setById = id => L && L.sets.find(s => s.id === id);

  function effLv(m, c, slot) {
    let b = slot === 'na' ? m.t.na : slot === 'bu' ? m.t.bu : m.t.sk;
    b = clamp(Math.round(num(b, 1)), 1, 10);
    if (slot !== 'alt') {
      if (m.con >= 3 && c.boost.c3 === slot) b += 3;
      if (m.con >= 5 && c.boost.c5 === slot) b += 3;
    }
    return b;
  }
  function findEntry(c, src) {
    for (const t of c.talents) { const e = t.entries.find(x => x.id === src); if (e) return { t, e }; }
    return null;
  }
  function activeSets(m) {
    const a = setById(m.a.s1), b = setById(m.a.s2);
    if (!a) return b && m.a.mode !== '4' ? [b] : [];
    if (m.a.mode === '4' || m.a.s1 === m.a.s2) return [a];
    return b ? [a, b] : [a];
  }
  function teamEls() { const n = {}; S.team.forEach(m => { const c = charOf(m); if (c) n[c.el] = (n[c.el] || 0) + 1; }); return n; }
  function reso() {
    const n = teamEls(), r = S.reso;
    return { Pyro: n.Pyro >= 2 && r.Pyro, Hydro: n.Hydro >= 2 && r.Hydro, Cryo: n.Cryo >= 2 && r.Cryo, Geo: n.Geo >= 2 && r.Geo, Dendro: n.Dendro >= 2 ? num(r.Dendro, 50) : 0, n };
  }

  // The stat a character's damage mostly scales with, from their talent hits.
  function scaleOf(c) {
    if (c._scale) return c._scale;
    const n = { atk: 0, hp: 0, def: 0, em: 0 };
    c.talents.forEach(t => t.entries.forEach(e => e.parts.forEach(p => { n[p.stat] += t.slot === 'na' ? 0.5 : 1; })));
    c._scale = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || 'atk';
    return c._scale;
  }
  function presetSubs(q, scale) {
    const p = QUAL[q] || QUAL.mid;
    const s = { cr: 3.3 * p.cr, cd: 6.6 * p.cd, atkP: 0, atk: 0, hpP: 0, hp: 0, defP: 0, def: 0, em: 19.82 * p.em, er: 5.51 * p.er };
    if (scale === 'hp') { s.hpP = 4.96 * p.m; s.hp = 253.94 * p.flat; }
    else if (scale === 'def') { s.defP = 6.2 * p.m; s.def = 19.68 * p.flat; }
    else if (scale === 'em') { s.em += 19.82 * p.m; s.atk = 16.54 * p.flat; }
    else { s.atkP = 4.96 * p.m; s.atk = 16.54 * p.flat; }
    for (const k in s) s[k] = Math.round(s[k] * 10) / 10;
    return s;
  }
  const subsOf = (m, c) => m.a.q === 'custom' || !c ? m.a.sub : presetSubs(m.a.q, scaleOf(c));
  // Bonuses read from the unlocked constellations and the weapon passive at its refinement (see GD.readEffects).
  // Each is on unless the user turned it off; ones with a rare trigger (near death, on a kill) start off.
  const RXT = ['Swirl', 'Electro-Charged', 'Bloom', 'Hyperbloom', 'Burgeon', 'Burning', 'Overloaded', 'Superconduct', 'vaporize', 'melt', 'aggravate', 'spread'];
  const RXB = { 'Stellar-Conduct': ['sc', 'stel'], 'Stellar Swirl': ['ss', 'stel'], 'Lunar-Charged': ['lc', 'lun'], 'Lunar-Bloom': ['lb', 'lun'], 'Lunar-Crystallize': ['lz', 'lun'] };
  const MOON = ['Ineffa', 'Flins', 'Lauma', 'Aino', 'Nefer', 'Columbina', 'Zibai', 'Illuga', 'Linnea', 'Jahoda'];
  const HEX = ['Lohen', 'Nicole', 'Prune', 'Varka', 'Durin', 'Albedo', 'Fischl', 'Klee', 'Mona', 'Razor', 'Sucrose', 'Venti'];
  // Who stays on the field: the user's choice, or the first character who is built for it.
  function fieldOf() {
    const ms = filled(), odds = m => GR.field(charOf(m).name);
    return ms.find(m => m.id === S.field) || ms.slice().sort((a, b) => odds(b) - odds(a))[0] || null; // sort keeps the team's order for ties
  }
  // What the team's elements and characters make possible. Used by the rotation table.
  // Whose attacks set off Ororon's extra hits.
  const NATLAN = ['Mualani', 'Kinich', 'Kachina', 'Xilonen', 'Chasca', 'Citlali', 'Mavuika', 'Ifa', 'Iansan', 'Varesa'];
  function teamX() {
    const n = teamEls(), names = filled().map(m => GR.key(charOf(m).name)), has = l => l.some(x => names.includes(x)), e = (p, q) => !!(n[p] && n[q]);
    const sc = e('Cryo', 'Electro') && has(GR.STELLAR.sc), ss = !sc && e('Cryo', 'Anemo') && has(GR.STELLAR.ss);
    const lc = e('Hydro', 'Electro') && has(GR.LUNAR.lc), lb = e('Hydro', 'Dendro') && has(GR.LUNAR.lb), lz = e('Hydro', 'Geo') && has(GR.LUNAR.lz);
    return { n, els: Object.keys(n).length, size: names.length, sc, ss, lc, lb, lz, st: sc || ss, no: !(sc || ss), nosc: !sc, noss: !ss, nolz: !lz, lunar: lc || lb || lz, nolunar: !(lc || lb || lz), moon: names.filter(y => MOON.includes(y)).length, names, hex: names.filter(y => HEX.includes(y)).length > 1,
      phec: ['Pyro', 'Hydro', 'Cryo', 'Electro'].some(e => n[e]), xy: names.includes('Xianyun'), noxy: !names.includes('Xianyun'), geo2: n.Geo > 1, elec: names.length > 1 && ['Pyro', 'Hydro', 'Cryo', 'Dendro', 'Anemo'].some(e => n[e]), hsense: !!n.Hydro || has(NATLAN), sup: e('Cryo', 'Electro'), dark: !!(n.Hydro || n.Cryo), light: !(n.Hydro || n.Cryo) };
  }
  // A number, or a value read from a talent's table: [slot, text in the line, multiplier].
  const talV = (m, c, v) => Array.isArray(v) ? num(v[2], 1) * D.talentNum(c.talents.find(t => t.slot === v[0]), new RegExp(v[1], 'i'), effLv(m, c, v[0])) : num(v);
  // Bonuses from a character's own talents and passives.
  function talFx(m, c) {
    const r = GR.get(c.name); if (!r || !r.fx) return [];
    return (typeof r.fx === 'function' ? r.fx(teamX()) : r.fx).filter(f => !(f[3] > m.con)).map(([k, v, when], j) => {
      if (k.startsWith('to:')) return { k: 'conv', to: k.slice(3), from: v[0], v: v[1], cap: v[2], over: v[3] || 0, when: when || '', id: `t-${j}`, tag: 'T' };
      const e = { k, v: talV(m, c, v), when: when || '', id: `t-${j}`, tag: 'T' };
      if (k.startsWith('conv:')) Object.assign(e, { k: 'conv', from: k.slice(5), own: true });
      if (k.startsWith('shred:')) Object.assign(e, { k: 'shred', el: k.slice(6) });
      return e;
    }).filter(e => e.v);
  }
  // Weapon passives: from the hand-written table when the weapon is in it, otherwise read from the text.
  const refine = m => clamp(Math.round(num(m.w.r, 1)), 1, 5);
  const own = (f, c) => typeof f === 'function' ? f(teamX(), c) : f;
  function weaponFx(m, w, c) {
    const text = w.passive.text(refine(m)), g = GW[w.name];
    if (!g) return D.readEffects(text);
    return (own(g.fx, c) || []).map(([k, n, mul, when]) => {
      const e = { k, v: GW.num(text, n) * mul, when: when || '', src: text };
      return k.startsWith('conv:') ? Object.assign(e, { k: 'conv', from: k.slice(5) }) : e;
    }).filter(e => e.v);
  }
  // Reaction bonuses from 4-piece sets, in percent.
  function setRx(m, rx) {
    const amp = rx === 'vaporize' || rx === 'melt', tr = String(rx).toLowerCase();
    if (has4(m, 'Crimson Witch of Flames')) return amp ? 15 : /overload|burning|burgeon/.test(tr) ? 40 : 0;
    if (has4(m, 'Thundering Fury')) return tr === 'aggravate' ? 20 : /overload|electro-charged|superconduct|hyperbloom/.test(tr) ? 40 : 0;
    if (has4(m, 'Flower of Paradise Lost')) return /bloom|burgeon/.test(tr) ? 80 : 0;
    return 0;
  }
  // Constellations whose text can't be read as a bonus for their owner: they buff the team (see QB), one hit only (see rotations.js) or flat DEF.
  const NOTOWN = { Illuga: [4, 6], Kachina: [4], 'Traveler (Dendro)': [6], 'Traveler (Pyro)': [1], 'Traveler (Geo)': [1], Jahoda: [6], Valeriy: [2, 6], Ororon: [6], Alyosha: [6], Sethos: [1, 4], Kirara: [6], Barbara: [2], Yaoyao: [1], Xinyan: [2], Gaming: [6], 'Shikanoin Heizou': [6], 'Yun Jin': [2], Sucrose: [6], Faruzan: [6], Xiangling: [6], Bennett: [6], Chevreuse: [6], Thoma: [6], Lisa: [2], Diona: [6] };
  function autoFx(m, c) {
    const list = []; if (!c) return list;
    (c.cons || []).slice(0, clamp(Math.round(num(m.con)), 0, 6)).forEach((k, i) => (NOTOWN[GR.key(c.name)] || []).includes(i + 1) ? null : D.readEffects(k.desc).forEach((e, j) => list.push({ ...e, id: `c${i + 1}-${j}`, tag: `C${i + 1}` })));
    const w = WP[m.w.id];
    if (w && w.type === c.weapon && w.passive) weaponFx(m, w, c).forEach((e, j) => list.push({ ...e, id: `w-${j}`, tag: `R${refine(m)}` }));
    list.push(...set4Fx(m, c), ...talFx(m, c));
    list.forEach(e => { const u = m.fx && m.fx[e.id]; e.on = u === undefined ? !e.rare : !!u; });
    return list;
  }
  const FXN = { atkP: 'ATK', hpP: 'Max HP', defP: 'DEF', cr: 'CRIT Rate', cd: 'CRIT DMG', er: 'Energy Recharge', all: 'DMG', allEle: 'Elemental DMG', na: 'Normal Attack DMG', ca: 'Charged Attack DMG', plunge: 'Plunging Attack DMG', skill: 'Elemental Skill DMG', burst: 'Elemental Burst DMG', cca: 'Charged Attack CRIT Rate',
    stel: 'Stellar reaction DMG', sc: 'Stellar-Conduct DMG', ss: 'Stellar Swirl DMG', lun: 'Lunar reaction DMG', lc: 'Lunar-Charged DMG', lb: 'Lunar-Bloom DMG', lz: 'Lunar-Crystallize DMG', stcr: 'Stellar reaction CRIT Rate' };
  RXT.forEach(t => { FXN['rx' + t] = `${t[0].toUpperCase()}${t.slice(1)} DMG`; }); ELS.forEach(e => { FXN['cd' + e] = `${e} CRIT DMG`; });
  const fxLabel = (e, c) => e.k === 'shred' ? `Enemy ${/Elemental/.test(e.el) ? 'Elemental' : e.el} RES −${fmt1(e.v)}%`
    : e.k === 'conv' && e.to ? `${e.to === 'ele' ? c.el + ' DMG' : FXN[e.to] || e.to} from ${e.from === 'er' ? 'Energy Recharge' : STATN[e.from]}${e.cap < 9 ? `, up to ${fmt1(e.cap * 100)}%` : ''}`
    : e.k === 'conv' ? (e.from === 'erb' ? `Elemental Burst DMG + ${fmt1(e.v * 100)}% of Energy Recharge (up to ${fmt1(e.cap * 100)}%)` : e.from === 'em' ? `ATK + ${fmt1(e.v * 100)}% of Elemental Mastery` : e.from === 'def' ? `ATK + ${fmt1(e.v * 100)}% of DEF` : e.from === 'hp' ? `ATK + ${fmt1(e.v * 100)}% of Max HP` : `ATK + ${fmt1(e.v * 100)}% of Energy Recharge above 100% (up to ${fmt1(e.cap * 100)}%)`)
    : e.k === 'em' ? `Elemental Mastery +${fmt(e.v)}` : e.k === 'atk' ? `ATK +${fmt(e.v)}` : `${FXN[e.k] || `${e.k === 'ele' ? c.el : e.k} DMG`} +${fmt1(e.v * 100)}%`;
  // 4-piece set effects, written out by hand from the game's text: set wording is too varied to read automatically.
  // They assume you use the set as intended. "when" is shown next to each one so it can be switched off if it doesn't apply.
  // Effects that buff the whole team are in QB below instead, and reaction-only bonuses are left out.
  const P4 = (k, v, when = '', rare = false) => ({ k, v, when, rare });
  const melee = c => ['WEAPON_SWORD_ONE_HAND', 'WEAPON_CLAYMORE', 'WEAPON_POLE'].includes(c.weapon);
  const SET4 = {
    'A Day Carved From Rising Winds': c => [P4('atkP', 0.25, 'after hitting an enemy'), ...(HEX.includes(c.name) ? [P4('cr', 0.2, 'as a Hexerei character')] : [])],
    'Blizzard Strayer': (c, x) => [P4('cr', x.n.Cryo && x.n.Hydro ? 0.4 : 0.2, x.n.Cryo && x.n.Hydro ? 'against frozen enemies' : 'against enemies affected by Cryo')],
    'Bloodstained Chivalry': () => [P4('ca', 0.5, 'after defeating an enemy', true)],
    'Crimson Witch of Flames': () => [P4('Pyro', 0.075, 'one stack, after a skill')],
    'Desert Pavilion Chronicle': () => ['na', 'ca', 'plunge'].map(k => P4(k, 0.4, 'after a Charged Attack')),
    'Disenchantment in Deep Shadow': (c, x) => x.n.Cryo && x.n.Electro ? [P4('cr', 0.16, 'against enemies with Superconduct'), P4('sc', 0.4)] : [],
    'Emblem of Severed Fate': () => [{ k: 'conv', from: 'erb', v: 0.25, cap: 0.75, when: '' }],
    'Empyrean Sojourn': () => [P4('skill', 0.25), P4('burst', 0.25)],
    'Epochal Advent': c => c.el === 'Cryo' ? [P4('cr', 0.2, 'on Cryo damage'), P4('stcr', 0.2, 'on top')] : [],
    'Finale of the Deep Galleries': () => [P4('na', 0.6, 'at 0 Energy'), P4('burst', 0.6, 'at 0 Energy')],
    'Fragment of Harmonic Whimsy': () => [P4('all', 0.54, 'three stacks, from Bond of Life changes')],
    'Gilded Dreams': (c, x) => { const same = Math.min(3, (x.n[c.el] || 1) - 1), diff = Math.min(3, x.size - (x.n[c.el] || 1)); return [same ? P4('atkP', 0.14 * same, 'after a reaction') : null, diff ? P4('em', 50 * diff, 'after a reaction') : null].filter(Boolean); },
    "Gladiator's Finale": c => melee(c) ? [P4('na', 0.35)] : [],
    'Golden Troupe': (c, x) => [P4('skill', x.off ? 0.5 : 0.25, x.off ? 'while off the field' : 'while on the field')],
    'Heart of Depth': () => [P4('na', 0.3, 'after a skill'), P4('ca', 0.3, 'after a skill')],
    'Husk of Opulent Dreams': () => [P4('defP', 0.24, 'four stacks'), P4('Geo', 0.24, 'four stacks')],
    Lavawalker: (c, x) => x.n.Pyro ? [P4('all', 0.35, 'against enemies affected by Pyro')] : [],
    "Long Night's Oath": () => [P4('plunge', 0.75, 'five stacks')],
    'Marechaussee Hunter': () => [P4('cr', 0.36, 'three stacks, when HP changes')],
    "Night of the Sky's Unveiling": () => { const x = teamX(); return x.lunar ? [P4('cr', x.moon > 1 ? 0.3 : 0.15, 'after Lunar reactions')] : []; },
    'Nighttime Whispers in the Echoing Woods': () => [P4('Geo', 0.5, 'after a skill, behind a Crystallize shield')],
    "Nymph's Dream": () => [P4('atkP', 0.25, 'three stacks'), P4('Hydro', 0.15, 'three stacks')],
    'Obsidian Codex': () => [P4('cr', 0.4, 'in Nightsoul\'s Blessing')],
    'Pale Flame': () => [P4('atkP', 0.18, 'two stacks'), P4('Physical', 0.25, 'two stacks')],
    'Retracing Bolide': () => [P4('na', 0.4, 'while shielded'), P4('ca', 0.4, 'while shielded')],
    'Scarlet Proof': () => teamX().ss ? [P4('cr', 0.16, 'after Stellar Swirl'), P4('ss', 0.4, 'after Stellar Swirl')] : [],
    'Heart of the Furnace': () => teamX().st ? [P4('atkP', 0.12, 'after a Stellar reaction')] : [],
    "Shimenawa's Reminiscence": () => ['na', 'ca', 'plunge'].map(k => P4(k, 0.5, 'after a skill')),
    Thundersoother: (c, x) => x.n.Electro ? [P4('all', 0.35, 'against enemies affected by Electro')] : [],
    'Unfinished Reverie': (c, x) => x.n.Dendro && x.n.Pyro ? [P4('all', 0.5, 'near a burning enemy')] : [],
    'Vermillion Hereafter': () => [P4('atkP', 0.48, 'after a burst, with four HP drops')],
    "Vourukasha's Glow": () => [P4('skill', 0.1), P4('burst', 0.1)],
    "Wanderer's Troupe": c => melee(c) ? [] : [P4('ca', 0.35)],
    Berserker: () => [P4('cr', 0.24, 'below 70% HP', true)],
    'Brave Heart': () => [P4('all', 0.15, 'half of its 30%, as it only works while the enemy is above 50% HP')],
    'Martial Artist': () => [P4('na', 0.25, 'after a skill'), P4('ca', 0.25, 'after a skill')],
    'Resolution of Sojourner': () => [P4('cca', 0.3)]
  };
  // Some 4-piece effects only work for certain characters or teams. Returns what's missing, or '' if the set works here.
  // A character's own usual set always counts.
  const ownText = c => c._txt || (c._txt = [...c.talents, ...(c.passives || [])].map(t => String(t.desc || '')).join(' '));
  const hpMoves = c => /(?:consum|los[et]|drain|decreas|reduc)[^.]{0,45}\bHP\b|\bHP\b[^.]{0,35}(?:consum|decreas|lost|drain)/i.test(ownText(c));
  function setNeeds(name, m, c) {
    if ((GR.get(c.name) || {}).set === name) return '';
    const n = teamEls(), team = filled().map(charOf), w = WP[m.w.id], furina = team.some(x => x.name === 'Furina');
    switch (name) {
      case 'Obsidian Codex': return /Nightsoul/i.test(ownText(c)) ? '' : 'needs Nightsoul, which only Natlan characters have';
      case 'Fragment of Harmonic Whimsy': return /Bond of Life/i.test(ownText(c) + (w && w.passive ? w.passive.text(1) : '')) ? '' : 'needs a Bond of Life';
      case 'Marechaussee Hunter': case 'Vermillion Hereafter': return furina || hpMoves(c) ? '' : 'needs their HP to go up or down often, for example with Furina';
      case 'Finale of the Deep Galleries': return 'needs them to stay at 0 Energy, as Skirk does';
      case 'Blizzard Strayer': return n.Cryo ? '' : 'needs Cryo in the team';
      case 'Retracing Bolide': return team.some(x => /shield/i.test(ownText(x))) ? '' : 'needs a shield';
      case 'Archaic Petra': return n.Geo && Object.keys(n).length > 1 ? '' : 'needs Geo and another element in the team';
      case 'Deepwood Memories': return c.el === 'Dendro' ? '' : 'needs a Dendro character to wear it';
      case 'Viridescent Venerer': return c.el === 'Anemo' ? '' : 'needs an Anemo character to wear it';
      default: return '';
    }
  }
  const has4 = (m, name) => { const a = setById(m.a.s1); return !!a && a.name === name && (m.a.mode === '4' || m.a.s1 === m.a.s2); };
  function set4Fx(m, c) {
    const a = setById(m.a.s1); if (!a || !SET4[a.name] || !has4(m, a.name)) return [];
    const n = teamEls(), ms = filled(), f = fieldOf();
    const miss = setNeeds(a.name, m, c);
    return SET4[a.name](c, { n, size: ms.length, off: !!f && f.id !== m.id }).map((e, j) => ({ ...e, rare: e.rare || !!miss, id: `s-${j}`, tag: 'S', src: a.four }));
  }
  // Characters whose skill or burst turns their own normal attacks elemental ("... that cannot be overridden").
  // INF_YES covers those whose conversion is written in a passive or a normal-attack description; Xinyan's text only applies Pyro to themself.
  const INF_YES = ['Arlecchino', 'Keqing', 'Navia', 'Skirk', 'Xilonen'], INF_NO = ['Xinyan'];
  const infuses = c => INF_YES.includes(c.name) || !INF_NO.includes(c.name) && c.weapon !== 'WEAPON_CATALYST' && c.weapon !== 'WEAPON_BOW' && c.talents.some(t => t.slot !== 'na' && String(t.desc || '').split(/\n|\.\s/).some(s => /infus|overrid/i.test(s) && !(/Plunging Attack/i.test(s) && !/Normal/i.test(s))));

  function memberStats(m, R, extra) {
    const c = charOf(m); if (!c || !L) return null;
    const [l, p] = D.lvParse(m.lv);
    const cs = D.charLevelStats(c, L.curves.av, l, p);
    const acc = { atkP: 0, hpP: 0, defP: 0, atk: 0, hp: 0, def: 0, em: 0, er: 1, cr: 0.05, cd: 0.5, heal: 0, all: 0, na: 0, ca: 0, plunge: 0, skill: 0, burst: 0, cca: 0 };
    ELS.forEach(e => { acc[e] = 0; });
    const add = (k, v) => { if (!k || !v) return; if (k === 'allEle') { ELS.forEach(e => { if (e !== 'Physical') acc[e] += v; }); return; } if (k === 'ele') k = c.el; acc[k] = (acc[k] || 0) + v; };
    add(cs.sp, cs.spv);
    const w = WP[m.w.id]; let ws = null;
    if (w && w.type === c.weapon) { const [wl, wp] = D.lvParse(m.w.lv, w.maxCap); ws = D.weaponLevelStats(w, L.curves.w, wl, wp); add(ws.sp, ws.spv); }
    const mv = m.a.mv || {};
    const mainV = (p, k) => Number.isFinite(mv[p]) ? mv[p] : (D.MAINV[k] != null ? D.MAINV[k] : (ELS.includes(k) ? D.MAINV.ele : 0));
    add('hp', mainV('flower', 'hp')); add('atk', mainV('plume', 'atk'));
    ['sands', 'goblet', 'circlet'].forEach(s => add(m.a[s], mainV(s, m.a[s])));
    const subs = subsOf(m, c);
    SUB_KEYS.forEach(([k]) => add(k, D.FLAT.has(k) ? num(subs[k]) : num(subs[k]) / 100));
    activeSets(m).forEach(s => Object.entries(s.bonus).forEach(([k, v]) => add(k, v)));
    if (R.Pyro) add('atkP', 0.25);
    if (R.Hydro) add('hpP', 0.25);
    if (R.Cryo) add('cr', 0.15);
    if (R.Geo) add('all', 0.08); // half of its 15%, as it only works while shielded
    if (R.Dendro) add('em', R.Dendro);
    BUFF_KEYS.forEach(([k]) => { const v = num(m.b[k]); if (v) add(k, D.FLAT.has(k) ? v : v / 100); });
    if (extra) for (const k in extra) add(k, extra[k]);
    const convs = [];
    autoFx(m, c).forEach(e => {
      if (!e.on || e.k === 'shred') return;
      if (e.k === 'conv') convs.push(e);
      else if (e.k === 'allEle') ELS.filter(x => x !== 'Physical').forEach(x => add(x, e.v));
      else add(e.k, e.v);
    });
    const baseAtk = cs.atk + (ws ? ws.atk : 0);
    const st = {
      lvl: l, el: c.el, atk: baseAtk * (1 + acc.atkP) + acc.atk, hp: cs.hp * (1 + acc.hpP) + acc.hp, def: cs.def * (1 + acc.defP) + acc.def,
      em: acc.em, cr: acc.cr, cd: acc.cd, er: acc.er, heal: acc.heal, dmg: Object.fromEntries(ELS.map(e => [e, acc[e]])), all: acc.all,
      cat: { na: acc.na, ca: acc.ca, plunge: acc.plunge, skill: acc.skill, burst: acc.burst }, ccr: { ca: acc.cca },
      // Lunar, Stellar and bloom reactions: DMG bonus, extra CRIT and flat DMG by reaction. geoF is flat DMG on Geo hits.
      rxd: Object.fromEntries(Object.entries(RXB).map(([t, [k, all]]) => [t, (acc[k] || 0) + (acc[all] || 0)])),
      rcr: { 'Stellar-Conduct': acc.stcr || 0, 'Stellar Swirl': acc.stcr || 0, 'Lunar-Bloom': acc.lbcr || 0 }, rcd: { 'Lunar-Bloom': acc.lbcd || 0 },
      rfl: { 'Lunar-Bloom': acc.lbF || 0, 'Lunar-Crystallize': acc.lzF || 0, Bloom: acc.blF || 0, Hyperbloom: acc.blF || 0, Burgeon: acc.blF || 0 }, geoF: acc.geoF || 0,
      ecd: Object.fromEntries(ELS.map(e => [e, acc['cd' + e] || 0])), rxt: Object.fromEntries(RXT.map(t => [t, acc['rx' + t] || 0]))
    };
    // conversions use the finished stats: ATK from Max HP (Staff of Homa), ATK from Energy Recharge (Engulfing Lightning)
    convs.forEach(e => { if (e.to) return; if (e.from === 'hp') st.atk += e.own ? Math.min(e.v * st.hp, 4 * baseAtk) : e.v * st.hp; else if (e.from === 'em') st.atk += e.v * st.em; else if (e.from === 'def') st.atk += e.v * st.def; else if (e.from === 'erb') st.cat.burst += Math.min(e.cap, e.v * st.er); else if (e.from === 'er') st.atk += baseAtk * Math.min(e.cap, e.v * Math.max(0, st.er - 1)); });
    // bonuses that grow with one of their own stats, such as Nahida's from Elemental Mastery: ['to:skill', [stat, per point, at most, from this much]]
    convs.filter(e => e.to).forEach(e => { const x = clamp((st[e.from] - e.over) * e.v, 0, e.cap); if (e.to in st.cat) st.cat[e.to] += x; else if (e.to === 'ele') st.dmg[c.el] += x; else st[e.to] += x; });
    return { st, base: { hp: cs.hp, atk: baseAtk, def: cs.def, catk: cs.atk }, ws, cs, w };
  }
  function hitScale(h) {
    if (h.src) {
      const m = S.team.find(x => x.id === h.c), c = charOf(m), f = c && findEntry(c, h.src);
      if (f) {
        const lv = effLv(m, c, f.t.slot), sc = D.entryScale(f.t, f.e, lv);
        sc.atk += num(h.xa); sc.hp += num(h.xh); sc.def += num(h.xd); sc.em += num(h.xe);
        return { sc, f, lv };
      }
    }
    return { sc: { atk: h.atk, hp: h.hp, def: h.def, em: h.em }, f: null };
  }
  const scaleText = sc => Object.entries(sc).filter(([, v]) => v > 0).map(([k, v]) => `${fmt1(v)}% ${STATN[k]}`).join(' + ') || '0%';

  const filled = () => S.team.filter(m => charOf(m));
  function defEl() {
    const n = {}; filled().forEach(m => { const e = charOf(m).el; if (['Pyro', 'Hydro', 'Electro', 'Cryo'].includes(e)) n[e] = (n[e] || 0) + 1; });
    const f = fieldOf(), fe = f ? charOf(f).el : '';
    return Object.keys(n).sort((a, b) => n[b] - n[a] || (b === fe) - (a === fe))[0] || 'Pyro';
  }
  // Who in the team provides this buff, if anyone: the character themself, or whoever wears the set or holds the weapon.
  function qbBy(d) {
    const ms = filled();
    if (d.who) return ms.find(m => m.aid === d.who) || null;
    if (d.find) return d.find(ms) || null;
    if (d.set) return ms.find(m => has4(m, d.set) && !setNeeds(d.set, m, charOf(m))) || null;
    if (d.wep) return ms.find(m => WP[m.w.id] && WP[m.w.id].name.replace(/["“”]/g, '') === d.wep) || null;
    return null;
  }
  // Team buffs are on by themselves when someone in the team provides them. A tick or untick by the user wins.
  function qbState(d) {
    const u = S.qb[d.id], q = u || {}, by = qbBy(d), ms = filled();
    const main = fieldOf();
    const to = ms.some(m => m.id === q.to) ? q.to : main ? main.id : '';
    const dflt = d.el && d.el.includes(defEl()) ? defEl() : d.el ? d.el[0] : '';
    const el = d.el && d.el.includes(q.el) ? q.el : dflt;
    const self = d.one && by && to === by.id && !d.who; // the next character in, never the holder
    return { on: u ? !!u.on : !!by && !self, auto: !u && !!by, by, to, el, r: clamp(num(u ? q.r : by && d.ref ? by.w.r : 1, 1), 1, 5) };
  }
  function computeAll() {
    const R = reso();
    const present = {}; filled().forEach(m => { present[m.aid] = m; });
    const active = QB.filter(d => (!d.who || present[d.who]) && qbState(d).on);
    const extra = {}, shred = {}, info = {}, quotas = []; let defr = 0;
    const addX = (mid, obj) => { const x = extra[mid] || (extra[mid] = {}); for (const k in obj) x[k] = (x[k] || 0) + obj[k]; };
    const pass = () => { const st = {}; S.team.forEach(m => { st[m.id] = memberStats(m, R, extra[m.id]); }); return st; };
    const applyQB = (d, ctx) => {
      const q = qbState(d), r = d.fx(q, ctx) || {};
      let res = '';
      const quota = r.quota; delete r.quota; if (quota && ctx) quota.by = ctx.m.id;
      if (r.defr) { defr += r.defr; res = `−${fmt1(r.defr)}% enemy DEF`; delete r.defr; }
      if (r.shred) {
        const l = Object.entries(r.shred).filter(([, v]) => v), by = {}; delete r.shred;
        l.forEach(([e, v]) => { shred[e] = (shred[e] || 0) + v; (by[v] || (by[v] = [])).push(e); });
        res = l.length === ELS.length ? `−${l[0][1]}% RES to all` : Object.entries(by).map(([v, es]) => `−${fmt1(+v)}% ${es.join(' and ')} RES`).join(', ');
      }
      for (const k in r) if (!r[k]) delete r[k];
      if (quota) { res = `${res ? res + ', ' : ''}+${fmt(quota.v)} flat DMG on ${quota.what}`; }
      if (!Object.keys(r).length) { if (quota) quotas.push({ ...quota, to: d.party ? filled().filter(m => !(d.notSelf && ctx && ctx.m.id === m.id)).map(m => m.id) : [q.to] }); if (res) info[d.id] = res; return; }
      if (quota) quotas.push({ ...quota, to: d.party ? filled().filter(m => !(d.notSelf && ctx && ctx.m.id === m.id)).map(m => m.id) : [q.to], });
      const targets = d.party ? filled().filter(m => !(d.notSelf && ctx && ctx.m.id === m.id)).map(m => m.id) : (q.to ? [q.to] : []);
      targets.forEach(t => addX(t, d.per ? d.per(r, S.team.find(m => m.id === t)) : r));
      const [k, v] = Object.entries(r)[0] || [];
      const val = k ? (D.FLAT.has(k) ? `+${fmt(v)} ${k === 'em' ? 'EM' : k.toUpperCase()}` : /F$/.test(k) ? `+${fmt(v)} flat DMG` : `+${fmt1(v * 100)}% ${FXN[k] || (ELS.includes(k) ? Object.keys(r).filter(e => ELS.includes(e) && r[e] === v).join(' and ') : k) + ' DMG'}`) : '';
      info[d.id] = val + (d.per === ONFIELD ? ' to the character on the field' : d.party ? (d.notSelf ? ' to the others' : ' to the team') : targets[0] ? ` to ${memberName(targets[0])}` : '') + (res ? `, ${res}` : '');
    };
    const late = d => (d.who || d.stat) && d.id !== 'zl'; // needs the giver's finished stats
    active.filter(d => !late(d)).forEach(d => applyQB(d, null));
    const p1 = pass();
    active.filter(late).forEach(d => { const m = d.who ? present[d.who] : qbBy(d); if (!m) return; if (p1[m.id]) applyQB(d, { m, c: charOf(m), ms: p1[m.id], all: p1, n: R.n }); });
    const stats = pass();
    const team = S.team.map(m => ({ id: m.id, st: stats[m.id] && stats[m.id].st })).filter(x => x.st);
    // Enemy RES decreases read from constellations and weapon passives
    filled().forEach(m => autoFx(m, charOf(m)).forEach(e => {
      if (!e.on || e.k !== 'shred') return;
      (/Elemental/.test(e.el) ? ELS.filter(x => x !== 'Physical') : [e.el]).forEach(x => { shred[x] = (shred[x] || 0) + e.v; });
    }));
    const E = JSON.parse(JSON.stringify(S.enemy));
    if (R.Geo) E.shred.Geo = num(E.shred.Geo) + 10; // likewise half
    for (const e in shred) E.shred[e] = num(E.shred[e]) + shred[e];
    E.dr = num(E.dr) + defr;
    // Flat damage that only so many hits can use (n per 20 seconds) is spread evenly over the hits that qualify.
    const flat = {};
    quotas.forEach(u => u.to.forEach(id => {
      const l = S.hits.filter(h => h.c === id && !(u.notBy && u.by === id) && h.kind === 'talent' && cnt(h) > 0 && (!u.cat || u.cat.includes(h.cat)) && (!u.el || h.el === u.el) && (!u.name || (h.name || '').includes(u.name)) && !(u.not && h.src && u.not.test((findEntry(charOf(S.team.find(m => m.id === id)), h.src) || { e: { label: '' } }).e.label))), N = l.reduce((a, h) => a + cnt(h), 0);
      l.forEach(h => { flat[h.id] = (flat[h.id] || 0) + u.v * Math.min(1, u.n * num(S.time, 20) / 20 / N); });
    }));
    const rows = S.hits.map(h => { const s = hitScale(h); return { h, s, r: C.hit(flat[h.id] ? { ...h, xf: flat[h.id] } : h, s.sc, team, E) }; });
    const tot = rows.reduce((a, x) => a + x.r.avg * cnt(x.h), 0);
    return { R, stats, team, rows, tot, E, info, shred };
  }
  // Run computeAll on a modified copy of the build, then put the real build back.
  function trial(mutate) {
    const keep = S; S = JSON.parse(JSON.stringify(keep));
    try { mutate(S); return computeAll(); } finally { S = keep; }
  }
  const cnt = h => Math.max(0, num(h.n));

  // ---------- persistence and history ----------
  function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(STATE_KEY, JSON.stringify(S)); } catch (e) { /* storage full or blocked */ } }, 300); }
  function commit() {
    const j = JSON.stringify(S); if (j === hist[hi]) return;
    hist = hist.slice(0, hi + 1); hist.push(j); if (hist.length > 150) hist.shift(); hi = hist.length - 1;
    undoBtns(); save();
  }
  async function go(i) {
    if (i < 0 || i >= hist.length) return;
    hi = i; S = JSON.parse(hist[hi]); rotSig = ''; save(); await ensureAll(); await render(); undoBtns();
  }
  function undoBtns() { document.querySelectorAll('[data-undo]').forEach(b => { b.disabled = hi <= 0; }); document.querySelectorAll('[data-redo]').forEach(b => { b.disabled = hi >= hist.length - 1; }); }
  function say(t) { const m = $('#msg'); if (m) m.textContent = t; const d = $('#toast'); if (d) { d.textContent = t; d.hidden = !t; clearTimeout(msgT); msgT = setTimeout(() => { d.hidden = true; }, 5000); } }

  // ---------- small view helpers ----------
  const fld = (o, k, lab, v, x = '') => `<label class="f"><span>${lab}</span><input id="${o}-${k}" data-o="${o}" data-k="${k}" type="number" inputmode="decimal" step="any" value="${esc(v)}"${x}></label>`;
  const txt = (o, k, lab, v, ph = '') => `<label class="f wide"><span>${lab}</span><input id="${o}-${k}" data-o="${o}" data-k="${k}" type="text" maxlength="60" autocomplete="off" value="${esc(v)}" placeholder="${esc(ph)}"></label>`;
  const sel = (o, k, lab, v, opts, cls = '') => `<label class="f ${cls}"><span>${lab}</span><select id="${o}-${k}" data-o="${o}" data-k="${k}" data-r>${opts.map(x => { const [a, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(a)}"${String(a) === String(v) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select></label>`;
  const stars = n => '★'.repeat(n || 0);
  // Broken-image handling without inline handlers, so the Content-Security-Policy can forbid inline script.
  document.addEventListener('error', e => {
    const t = e.target; if (!(t instanceof HTMLImageElement)) return;
    if (t.dataset.fallback) { const f = t.dataset.fallback; delete t.dataset.fallback; t.src = f; return; }
    if (t.dataset.onerr === 'remove') t.remove(); else if (t.dataset.onerr === 'hide') t.style.visibility = 'hidden';
  }, true);
  const img = (src, alt, cls = '') => `<img class="${cls} fade" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async" data-onerr="hide">`;
  // Images fade in once they've loaded instead of popping in half-drawn.
  const shown = i => { if (i.classList.contains('fade')) i.classList.add('ok'); };
  document.addEventListener('load', e => { if (e.target.tagName === 'IMG') shown(e.target); }, true);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    (n.tagName === 'IMG' ? [n] : n.querySelectorAll('img.fade')).forEach(i => { if (i.complete && i.naturalWidth) shown(i); });
  }))).observe(document.documentElement, { childList: true, subtree: true });
  const mname = (m, i) => { const c = charOf(m); return c ? c.name : `Slot ${i + 1}`; };
  const hname = h => h.name.trim() || (h.kind === 'talent' ? 'Hit' : h.kind === 'lsi' ? `${h.type} (team)` : h.type || 'Hit');
  const memberName = id => { const i = S.team.findIndex(m => m.id === id); return i < 0 ? 'Team' : mname(S.team[i], i); };

  // ---------- calculator view ----------
  // Advanced sections. They start folded away, because the estimate fills all of them in on its own.
  const CTABS = [['rot', 'Rotation'], ['buffs', 'Team buffs'], ['enemy', 'Enemy']];
  let ctab = 'rot';
  function showTab(k, focus) {
    ctab = k;
    CTABS.forEach(([x]) => {
      const t = document.getElementById('ct-' + x), p = document.getElementById('pane-' + x);
      if (t) t.setAttribute('aria-selected', x === k);
      if (p) { const was = p.hidden; p.hidden = x !== k; if (was && x === k) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); } }
    });
    if (focus) { const t = document.getElementById('ct-' + k); if (t) t.focus(); }
  }
  // Opens a folded section and brings it into view.
  function openSection(id, k) {
    const d = document.getElementById(id); if (!d) return;
    d.open = true; if (k) showTab(k);
    d.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  }
  function calcHTML() {
    const op = id => openMore.has(id) ? ' open' : '';
    return `
<div class="app" id="app">
<section class="party" aria-labelledby="h-party">
  <div class="party-h"><div><h1 id="h-party"></h1><p id="p-party"></p></div><button type="button" class="sec" id="clear">Clear team</button><button type="button" class="sec" id="unclear" data-undo>Undo</button><button type="button" class="sec" id="lastteam" hidden>Bring back my last team</button></div>
  <div class="lineup" id="slots"></div>
</section>
<aside class="results" id="results" aria-label="Results">
  <div class="res-in">
    <div class="res-n">
      <p class="lab">Team DPS</p>
      <p class="big" id="dps">0</p>
      <p class="hint">Average damage per second over a <span id="secs">20</span>-second fight. New characters start with Great artifacts, so lower that if yours aren't there yet.</p>
      <p class="cmp" id="cmp"></p>
      <div class="acts"><button type="button" class="pri" id="gosave">Save team</button><button type="button" class="sec" id="share">Copy link</button><button type="button" class="sec" data-cmp="">Compare teams</button></div>
    </div>
    <div class="res-w">
      <div id="mainatk"></div>
      <div id="counted"></div>
    </div>
    <details class="inline" id="more-break"${op('more-break')}><summary>Where the damage comes from</summary>
      <p class="note"><b id="tot">0</b> total damage. <span id="cnt"></span></p>
      <div class="bars" id="byhit"></div>
      <div class="acts"><button type="button" class="sec" id="pin">Compare from here</button><button type="button" class="sec" id="unpin" hidden>Stop comparing</button></div>
    </details>
    <div class="acts ur"><button type="button" class="sec" data-undo>Undo</button><button type="button" class="sec" data-redo>Redo</button></div>
  </div>
</aside>
<div class="main-col">
<div id="build"></div>
<details class="more" id="adv"${op('adv')}><summary><span>Advanced<small>Rotation, team buffs and enemy. These are filled in for you, so you can skip them.</small></span></summary><div class="more-in">
  <div class="ctabs" role="tablist" aria-label="Advanced settings">
    ${CTABS.map(([k, l]) => `<button type="button" role="tab" id="ct-${k}" data-ctab="${k}" aria-controls="pane-${k}" aria-selected="${ctab === k}">${l}</button>`).join('')}
  </div>
  <section class="pane" id="pane-rot" role="tabpanel" aria-labelledby="ct-rot"${ctab === 'rot' ? '' : ' hidden'}>
    <div class="rot-h" id="roth"></div>
    <div class="rlist" id="hits"></div>
    <div class="acts"><button type="button" class="sec" id="addhit">Add a hit</button></div>
  </section>
  <section class="pane" id="pane-buffs" role="tabpanel" aria-labelledby="ct-buffs"${ctab === 'buffs' ? '' : ' hidden'}>
    <p class="note">Buffs from your characters and the sets they wear are switched on for you. Untick any you don't keep up.</p>
    <div class="qlist" id="qb"></div>
    <h4 class="qh">Elemental resonance</h4><div class="reso" id="reso"></div>
  </section>
  <section class="pane" id="pane-enemy" role="tabpanel" aria-labelledby="ct-enemy"${ctab === 'enemy' ? '' : ' hidden'}>
    <div class="grid" id="enemy"></div>
    <details class="inline" id="more-res"><summary>Resistance for each element</summary><p class="note">Shred lowers resistance, such as Viridescent Venerer (−40% to the swirled element) or Zhongli's shield (−20% to all).</p><div class="resg" id="resg"></div></details>
  </section>
</div></details>
<details class="more" id="saved"${op('saved')}><summary><span>Saved teams and import<small>Keep teams in this browser, or bring in your real builds from a file.</small></span></summary><div class="more-in saves">
  <div class="sv" id="savebox">
    <h4>Save this team</h4>
    <div class="row"><label class="f grow"><span>Team name</span><input id="tname" type="text" maxlength="40" autocomplete="off"></label><button type="button" class="sec" id="savet">Save</button></div>
  </div>
  <div class="sv"><h4>Saved teams</h4><div id="teams" class="teams"></div></div>
  <div class="sv">
    <h4>Import your real builds</h4>
    <p class="note">Choose the file exported by <a href="https://frzyc.github.io/genshin-optimizer/">Genshin Optimizer</a> (Database, then Download) or by a scanner such as Inventory Kamera or Irminsul. It never leaves your browser.</p>
    <label class="f"><span>Build file (.json, GOOD format)</span><input id="goodfile" type="file" accept=".json,application/json"></label>
    <details class="inline"><summary>Paste a link or text instead</summary><label class="f"><span>Share link or file text</span><textarea id="imp" spellcheck="false"></textarea></label><div class="acts"><button type="button" class="sec" id="load">Load it</button></div></details>
  </div>
  <p class="msg" id="msg" role="status"></p>
</div></details>
</div>
</div>`;
  }

  // What the page shows depends on whether there's anyone in the team yet: an empty team is just four slots to fill.
  function fixSel() { if (!S.team[S.sel].aid) { const i = S.team.findIndex(m => m.aid); if (i >= 0) S.sel = i; } }
  function renderShell() {
    const app = $('#app'); if (!app) return;
    const any = S.team.some(m => m.aid);
    app.classList.toggle('none', !any);
    ['results', 'build', 'adv', 'clear', 'savebox'].forEach(id => { const e = document.getElementById(id); if (e) e.hidden = !any; });
    const dk = $('.dock'); if (dk) dk.hidden = !any;
    $('#unclear').hidden = any || hi < 1;
    $('#lastteam').hidden = any || hi > 0 || !lastTeam();
    $('#h-party').textContent = any ? 'Your team' : 'Build your team';
    $('#p-party').textContent = any ? 'Tap a character to set their level, weapon and artifacts.' : 'Tap a slot to add a character. One is enough to get a number.';
    renderMainAtk();
  }
  // The one thing about how you play that the estimate can't guess: who stays on the field.
  const mainOf = () => fieldOf();
  function renderMainAtk() {
    const b = $('#mainatk'); if (!b) return;
    const ms = filled(), f = mainOf();
    b.innerHTML = ms.length > 1 && S.rot === 'auto' ? `<h2 class="rh" id="h-main">Who stays on the field most?</h2><div class="mainpick" role="group" aria-labelledby="h-main">${ms.map(m => { const c = charOf(m); return `<button type="button" data-field="${m.id}" aria-pressed="${m === f}"><span class="pic r${c.rank}">${img(c.icon, '')}</span><span>${esc(c.name)}</span></button>`; }).join('')}</div>` : '';
  }
  // Team buffs that are in the number, in plain words, so nothing is counted behind the user's back.
  function countedHTML(A) {
    const it = QB.filter(d => A.info[d.id]).map(d => [d.name.replace(/ \(4-piece\)/, '').split(':')[0], A.info[d.id]]);
    if (A.R.Pyro) it.push(['Two Pyro characters', '+25% ATK to the team']);
    if (A.R.Hydro) it.push(['Two Hydro characters', '+25% Max HP to the team']);
    if (A.R.Cryo) it.push(['Two Cryo characters', '+15% CRIT Rate to the team']);
    if (A.R.Geo) it.push(['Two Geo characters', '+8% DMG to the team, half of the full bonus']);
    if (A.R.Dendro) it.push(['Two Dendro characters', `+${fmt(A.R.Dendro)} EM to the team`]);
    const els = new Set(filled().map(m => charOf(m).el)), rx = [];
    if (els.has('Pyro') && els.has('Hydro')) rx.push('Vaporize');
    if (els.has('Pyro') && els.has('Cryo')) rx.push('Melt');
    if (els.has('Electro') && els.has('Dendro')) rx.push('Aggravate', 'Spread');
    const used = [...new Set(S.hits.filter(h => h.kind === 'talent' && h.rx !== 'none' && num(h.n) > 0).map(h => h.rx[0].toUpperCase() + h.rx.slice(1)))];
    S.hits.forEach(h => { if (h.kind !== 'talent' && num(h.n) > 0) { const t = h.type.replace(/ \(.*/, ''); if (!used.includes(t)) used.push(t); } });
    if (used.length) it.push(['Reactions', used.join(', ')]);
    const need = rx.length && !S.hits.some(h => h.kind === 'talent' && h.rx !== 'none');
    const est = filled().map(m => charOf(m).name).filter(n => GR.untested(n)), names = est.length > 1 ? est.slice(0, -1).join(', ') + ' and ' + est[est.length - 1] : est[0];
    return (it.length ? `<h2 class="rh">Counted for you</h2><ul class="cntd">${it.map(([a, b]) => `<li><span>${esc(a)}</span><b>${esc(b)}</b></li>`).join('')}</ul>` : '')
      + (need ? `<p class="note">${esc(rx.join(' and '))} ${rx.length > 1 ? "aren't" : "isn't"} counted yet, so your real damage may be higher. <button type="button" class="link" data-a="addrx">Choose which hits react</button></p>` : '')
      + (est.length ? `<p class="note">Less certain: ${esc(names)}. ${est.length > 1 ? 'Their' : 'This character\'s'} attack counts are estimates that haven't been checked against a simulator yet.</p>` : '');
  }

  // Party lineup: tall portraits with a light pillar sized to each character's share of team damage.
  const metaHTML = m => `<span>Lv. ${esc(String(m.lv).split('/')[0])}</span><span>C${m.con}</span>`;
  // The weapon and artifact sets someone has on, as small photos.
  const gearHTML = m => { const w = WP[m.w.id], g = w ? [[w.icon, w.name, w.rank]] : []; activeSets(m).forEach(s => g.push([s.icon, s.name, s.rarity])); return g.map(([src, n, r]) => `<span class="pic xs r${r}" title="${esc(n)}">${img(src, n)}</span>`).join(''); };
  function slotsHTML() {
    return S.team.map((m, i) => {
      const c = charOf(m);
      if (!c) return `<button type="button" class="pcard empty${i === S.sel ? ' on' : ''}" data-slot="${i}" style="--i:${i}" aria-label="Add a character to slot ${i + 1}"><span class="pc-plus" aria-hidden="true"></span><span class="pc-add">Add character</span></button>`;
      return `<button type="button" class="pcard r${c.rank}${i === S.sel ? ' on' : ''}${summoned.has(i) ? ' summon' : ''}" data-slot="${i}" style="--el:${ELV(c.el)};--i:${i}" aria-label="${esc(c.name)}, edit build" aria-pressed="${i === S.sel}">
        <span class="pc-bg" aria-hidden="true"></span>
        <span class="pc-fill" id="pf-${m.id}" aria-hidden="true"></span>
        <span class="pc-art">${img(c.splash, '')}</span>
        <span class="pc-shade" aria-hidden="true"></span>
        <span class="pc-el" title="${esc(c.el)}"></span>
        <span class="pc-txt"><b>${esc(c.name)}</b><span class="pc-meta" id="pm-${m.id}">${metaHTML(m)}</span><span class="pc-gear" id="pg-${m.id}">${gearHTML(m)}</span></span>
        <span class="pc-dps" id="pd-${m.id}"></span>
      </button>`;
    }).join('');
  }
  // The list of effects applied from constellations ('C'), the weapon passive ('R') or a 4-piece set ('S'), each with an on/off box.
  function fxBoxHTML(m, c, kind) {
    const arr = autoFx(m, c).filter(e => e.tag[0] === kind);
    if (!arr.length) return '';
    const head = kind === 'C' ? 'From constellations' : kind === 'R' ? 'From the weapon' : kind === 'T' ? 'From their talents' : 'From the artifact set';
    return `<div class="f fxbox"><span>${head}</span><div class="fxl">${arr.map(e => `<label class="fxr" title="${esc(e.src || '')}"><input type="checkbox" data-o="mf_${m.id}" data-k="${e.id}"${e.on ? ' checked' : ''}><b>${kind === 'S' ? 'Set' : kind === 'T' ? 'Talent' : e.tag}</b><span>${esc(fxLabel(e, c))}${e.when ? ` <small>${esc(e.when)}</small>` : ''}${e.rare ? ' <small>rarely active, so off to start</small>' : ''}</span></label>`).join('')}</div></div>`;
  }
  const fxAll = (m, c) => fxBoxHTML(m, c, 'T') + fxBoxHTML(m, c, 'C') + fxBoxHTML(m, c, 'R') + fxBoxHTML(m, c, 'S') || '<p class="note">No bonuses from talents, constellations, weapon or set to list for this build.</p>';
  const fxSig = (m, c) => m.id + '|' + autoFx(m, c).map(e => e.id + fxLabel(e, c)).join(',');
  // Levels in plain words. 80/90 in the game's shorthand is "Level 80"; 80/80 is the same level before ascending.
  function lvName(v) {
    const s = String(v), [l, cap] = s.split('/').map(Number);
    return `Level ${l}${cap && l === cap && l < 90 ? ' (not ascended)' : ''}`;
  }
  const lvList = (opts, cur) => { const o = opts.slice().reverse(); if (!o.includes(cur)) o.unshift(cur); return o.map(x => [x, lvName(x)]); };
  const QPICK = [['low', 'Starter'], ['mid', 'Good'], ['high', 'Great'], ['custom', 'Type my own']];
  const QHINT = { none: 'No substats are counted.', low: 'Correct main stats, but few CRIT substats.', mid: 'Most pieces have some CRIT. Pick this if you aren\'t sure.', high: 'Nearly every piece rolled well into CRIT.', custom: 'Add up the substats from all five pieces.' };
  function buildHTML() {
    const m = S.team[S.sel], c = charOf(m), o = 'm_' + m.id;
    if (!m.aid) return '';
    if (!c) return `<div class="empty-slot"><p>Loading this character…</p></div>`;
    const w = WP[m.w.id] && WP[m.w.id].type === c.weapon ? WP[m.w.id] : null;
    const wCap = w ? w.maxCap : 90;
    const wOpts = D.LVOPTS.filter(x => { const [l] = D.lvParse(x, 100); const cap = x.includes('/') ? +x.split('/')[1] : l; return cap <= wCap; });
    const gobOpts = D.MAIN.goblet.slice(); if (!gobOpts.includes(m.a.goblet)) gobOpts.push(m.a.goblet);
    const hasMv = Object.keys(m.a.mv || {}).length > 0;
    const rxs = C.rxOpts(c.el);
    // talents: the game's icon with - and + buttons; a level raised by constellations shows in cyan, as in the game.
    // The hidden select underneath is what saves the value, so the usual change handling applies.
    const tl = ['na', 'sk', 'bu'].map(s => {
      const t = c.talents.find(x => x.slot === s), cur = clamp(Math.round(num(m.t[s], 1)), 1, 10), id = `mt_${m.id}-${s}`, nm = esc(SLOTN[s]);
      return `<div class="tal-c"${t ? ` title="${esc(t.name)}"` : ''}>
        <span class="tal-i">${t && t.icon ? img(D.ASSET + t.icon + '.png', '') : ''}</span>
        <span class="tal-n">${nm}</span>
        <div class="step"><button type="button" data-step="${id}" data-d="-1" aria-label="Lower ${nm} level"${cur <= 1 ? ' disabled' : ''}>&minus;</button><output id="tv-${s}" aria-live="polite">Lv. <b>${cur}</b></output><button type="button" data-step="${id}" data-d="1" aria-label="Raise ${nm} level"${cur >= 10 ? ' disabled' : ''}>+</button></div>
        <select id="${id}" class="vh" tabindex="-1" aria-hidden="true" data-o="mt_${m.id}" data-k="${s}">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<option value="${n}"${n === cur ? ' selected' : ''}>${n}</option>`).join('')}</select>
      </div>`;
    }).join('');
    const consUI = `<div class="f"><span>Constellation</span><div class="cons" role="group" aria-label="Constellation">${[0, 1, 2, 3, 4, 5, 6].map(n => `<button type="button" class="${n === +m.con ? 'on' : ''}${n > 0 && n <= +m.con ? ' lit' : ''}" data-setsel="${o}-con" data-v="${n}" aria-pressed="${n === +m.con}" title="${n ? `Constellation ${n}` : 'No constellations'}">C${n}</button>`).join('')}</div></div>`;
    const sets = activeSets(m), split = m.a.s1 && m.a.mode !== '4';
    const setOpts = [['', 'No set']].concat(L.sets.filter(s => s.two).map(s => [s.id, s.name]).sort((a, b) => a[1].localeCompare(b[1])));
    const mainName = k => k === 'ele' ? `${c.el} DMG` : k === 'Physical' ? 'Physical DMG' : D.PNAME[k] + (k === 'atkP' || k === 'hpP' || k === 'defP' ? ' %' : '');
    const more = (id, title, body) => `<details class="more" id="${id}"${openMore.has(id) ? ' open' : ''}><summary>${title}</summary><div class="more-in">${body}</div></details>`;
    return `
<div class="build" style="--el:${ELV(c.el)}">
  <div class="bhead r${c.rank}">
    <span class="bh-art">${img(c.icon, '')}</span>
    <div class="bh-txt">
      <h2>${esc(c.name)}</h2>
      <p class="note">Set these to match your game.</p>
    </div>
    <div class="acts"><button type="button" class="sec" data-a="pickc" data-i="${S.sel}">Swap</button><button type="button" class="sec" data-a="clearc" data-i="${S.sel}">Remove</button></div>
  </div>
  <div class="bgrid">
    <div class="card">
      ${cardHead('Character', 'char')}
      ${sel(o, 'lv', 'Level', m.lv, lvList(D.LVOPTS, m.lv))}
      <div class="f"><span>Talent levels</span><div class="tals">${tl}</div></div>
      ${consUI}${sel(o, 'con', 'Constellation', m.con, [0, 1, 2, 3, 4, 5, 6].map(n => [n, 'C' + n]), 'vh')}
    </div>
    <div class="card">
      ${cardHead('Weapon', 'weapon')}
      <button type="button" class="wpick" data-a="pickw">
        ${w ? `<span class="pic r${w.rank}">${img(w.icon, '')}</span><span><b>${esc(w.name)}</b><small id="wstat"></small></span><span class="wp-go">Change</span>` : `<span class="pic empty" aria-hidden="true"></span><span><b>${m.w.id ? 'Loading the weapon…' : `Choose a ${esc(c.wname.toLowerCase())}`}</b><small>${m.w.id ? '' : 'No weapon yet'}</small></span>`}
      </button>
      ${w ? `<div class="grid two">${sel('mw_' + m.id, 'lv', 'Level', m.w.lv, lvList(wOpts, m.w.lv))}${sel('mw_' + m.id, 'r', 'Refinement', m.w.r, [1, 2, 3, 4, 5].map(n => [n, 'R' + n]))}</div>
      ${w.passive ? `<details class="inline"><summary>What this weapon does</summary><p class="ptxt">${esc(w.passive.text(clamp(m.w.r, 1, 5)))}</p></details>` : ''}` : ''}
    </div>
    <div class="card">
      ${cardHead('Artifacts', 'artifacts')}
      ${m.a.s1 ? `<div class="seg" role="group" aria-label="How many pieces of each set">${[['4', '4 pieces of one set'], ['22', '2 + 2 pieces']].map(([v, l]) => `<button type="button" data-setsel="ma_${m.id}-mode" data-ev="input" data-v="${v}" aria-pressed="${m.a.mode === v}">${l}</button>`).join('')}</div>` : ''}
      ${setBtn(m, 's1', split ? 'First 2 pieces' : '4 pieces')}
      ${split ? setBtn(m, 's2', 'Second 2 pieces') : ''}
      <div hidden>${sel('ma_' + m.id, 's1', 'Set', m.a.s1, setOpts)}${sel('ma_' + m.id, 's2', 'Second set', m.a.s2, setOpts)}${sel('ma_' + m.id, 'mode', 'Pieces', m.a.mode, [['4', '4'], ['22', '2 + 2']])}</div>
      ${sets.length ? `<div class="setfx">${sets.map(s => `<p><b>2 pieces</b>${esc(s.two)}</p>${has4(m, s.name) ? `<p><b>4 pieces</b>${esc(s.four)}</p>${setNeeds(s.name, m, c) ? `<p class="miss"><b>Not counted</b>The 4-piece effect ${esc(setNeeds(s.name, m, c))}.</p>` : ''}` : ''}`).join('')}</div>` : ''}
      <div class="f"><span>How good are they?</span><div class="qpick" role="group" aria-label="Artifact quality">${QPICK.map(([k, l]) => `<button type="button" data-setsel="ma_${m.id}-q" data-ev="input" data-v="${k}" aria-pressed="${m.a.q === k}">${l}</button>`).join('')}</div><small>${QHINT[m.a.q] || ''}</small></div>
      ${sel('ma_' + m.id, 'q', 'Artifact quality', m.a.q, QOPTS, 'vh')}
      ${m.a.q === 'custom' ? `<div class="grid">${SUB_KEYS.map(([k, l]) => fld('ms_' + m.id, k, l, m.a.sub[k])).join('')}</div>` : ''}
      <div class="f"><span>Main stat of each piece</span><div class="pieces">
        ${piece(m, 'flower', '<span class="f"><span>Flower</span><b>HP</b></span>')}
        ${piece(m, 'plume', '<span class="f"><span>Plume</span><b>ATK</b></span>')}
        ${piece(m, 'sands', sel('ma_' + m.id, 'sands', 'Sands', m.a.sands, D.MAIN.sands.map(k => [k, mainName(k)])))}
        ${piece(m, 'goblet', sel('ma_' + m.id, 'goblet', 'Goblet', m.a.goblet, gobOpts.map(k => [k, mainName(k)])))}
        ${piece(m, 'circlet', sel('ma_' + m.id, 'circlet', 'Circlet', m.a.circlet, D.MAIN.circlet.map(k => [k, mainName(k)])))}
      </div></div>
      <div class="acts"><button type="button" class="sec" id="bestmain">Pick the best main stats for me</button></div>
      ${hasMv ? `<p class="note">Main stat values come from your import. <button type="button" class="link" data-a="resetmv">Use fully levelled values</button></p>` : ''}
    </div>
  </div>
  ${more('more-adv', 'What should I upgrade next?', `<p class="note">How much team DPS one more good substat roll would add to ${esc(c.name)}, best first.</p><div id="advice" class="bars light"></div>`)}
  ${more('more-stats', `Check ${esc(c.name)}'s stats against your game`, `<div class="stats"><dl id="fstats"></dl></div>`)}
  ${more('more-opts', `More options for ${esc(c.name)}`, `
    <div class="f"><span>Bonuses counted</span><small>Untick any that aren't active when you play.</small></div>
    <div id="fxc">${fxAll(m, c)}</div>
    ${c.weapon !== 'WEAPON_CATALYST' ? `<label class="ck small"><input type="checkbox" id="m_${m.id}-inf" data-o="m_${m.id}" data-k="inf"${m.inf ? ' checked' : ''}>Normal attacks deal ${esc(c.el)} damage</label>` : ''}
    <details class="inline"><summary>Add other buffs by hand</summary><p class="note">For food, passives or anything else that's active. ${esc(c.name)}'s passives are on the <a href="#character/${esc(c.id)}">character page</a>.</p><div class="grid">${BUFF_KEYS.map(([k, l]) => fld('mb_' + m.id, k, k === 'ele' ? `${c.el} DMG Bonus %` : l, m.b[k])).join('')}</div></details>
    <details class="inline" id="sheetbox"><summary>Damage of every talent hit</summary><div class="sheet-h"><p class="note">Each hit with this build and your team's buffs.</p><label class="f"><span>Reaction</span><select id="sheetrx">${rxs.map(([v, l]) => `<option value="${v}"${(sheetRx[m.id] || 'none') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
      <div class="scroll"><table class="num sheet"><thead><tr><th>Hit</th><th>Scaling</th><th>Non-crit</th><th>Crit</th><th>Average</th></tr></thead><tbody id="sheet"></tbody></table></div></details>`)}
</div>`;
  }

  // A card's title with a button that explains its words.
  const cardHead = (t, k) => `<div class="chd"><h3>${t}</h3><button type="button" class="qm" data-words="${k}" aria-label="What the words under ${t} mean" title="What do these words mean?">?</button></div>`;
  // The photo of one piece of a set. Icons are numbered 1 goblet, 2 plume, 3 circlet, 4 flower, 5 sands.
  const pieceIcon = (s, pc) => s.icon.replace(/_\d\.png$/, `_${s.two ? GT.PIECE[pc] : 3}.png`);
  function setBtn(m, k, lab) {
    const s = setById(m.a[k]);
    return `<button type="button" class="wpick" data-a="picks" data-k="${k}">${s ? `<span class="pic r${s.rarity}">${img(s.icon, '')}</span><span><b>${esc(s.name)}</b><small>${lab}</small></span><span class="wp-go">Change</span>` : `<span class="pic empty" aria-hidden="true"></span><span><b>Choose an artifact set</b><small>${lab}</small></span>`}</button>`;
  }
  // One artifact with its photo. With 2 + 2, the fifth piece can come from any set, so the circlet shows no photo.
  function piece(m, pc, body) {
    const two = m.a.s1 && m.a.mode !== '4', s = setById(!two ? m.a.s1 : pc === 'flower' || pc === 'plume' ? m.a.s1 : pc === 'circlet' ? '' : m.a.s2);
    return `<div class="piece ${pc}"><span class="pic ${s ? `r${s.rarity}` : 'empty'}"${s ? ` title="${esc(s.name)}"` : ''}>${s ? img(pieceIcon(s, pc), '') : ''}</span>${body}</div>`;
  }

  // Contents of the "Add a hit" dialog: every party member's talent hits, plus other kinds of rows.
  function addHitHTML() {
    const ms = filled();
    const talents = ms.map(m => {
      const c = charOf(m);
      return `<div class="ah" style="--el:${ELV(c.el)}"><h3><span class="pic sm r${c.rank}">${img(c.icon, '')}</span>${esc(c.name)}</h3>
        ${c.talents.filter(t => t.entries.length).map(t => {
          const lv = effLv(m, c, t.slot);
          return `<div class="tl"><h4>${img(D.ASSET + t.icon + '.png', '', 'ti')}${esc(t.name)} <small>${esc(SLOTN[t.slot])}, Lv. ${lv}</small></h4>
          <div class="chips">${t.entries.map(e => `<button type="button" class="chip" data-addsrc="${esc(e.id)}" data-m="${m.id}"><span class="dot" style="--el:${ELV(effEl(m, e))}"></span>${esc(e.label)} <small>${esc(scaleText(D.entryScale(t, e, lv)))}</small></button>`).join('')}</div></div>`;
        }).join('')}</div>`;
    }).join('');
    return `${talents || '<p class="note">Add characters to your team first.</p>'}
      <div class="ah"><h3>Something else</h3><div class="chips">
        <button type="button" class="chip" data-add="talent">A hit with my own numbers</button>
        <button type="button" class="chip" data-add="trans">Transformative reaction (Swirl, Bloom, Overloaded…)</button>
        <button type="button" class="chip" data-add="lsd">Lunar or Stellar hit</button>
        <button type="button" class="chip" data-add="lsi">Lunar or Stellar reaction from the team</button>
      </div></div>`;
  }
  function openAddHit() {
    const dlg = $('#pick'); pick = { kind: 'addhit', i: S.sel };
    dlg.innerHTML = `<div class="pk"><div class="pkh"><h2>Add a hit</h2><button type="button" data-close>Close</button></div>${addHitHTML()}</div>`;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function rotHeadHTML() {
    const auto = S.rot === 'auto';
    return `<div class="seg" role="group" aria-label="Rotation"><button type="button" data-rot="auto" aria-pressed="${auto}">Worked out for me</button><button type="button" data-rot="custom" aria-pressed="${!auto}">My own</button></div>
      <p class="note">${auto ? 'Everyone uses their burst once and their skill whenever it\'s ready, and your on-field character attacks in between. Change how often a hit lands, or which reaction it triggers, right here.' : 'Your own rotation. Add, edit and reorder hits to match how you play.'}</p>
      <div class="grid">
        <label class="f"><span>Fight length (seconds)</span><input id="t_-time2" data-o="t_" data-k="time" type="number" inputmode="decimal" step="any" min="1" value="${esc(S.time)}"></label>
        ${auto && Object.keys(S.ov).length ? `<div class="f"><span>&nbsp;</span><button type="button" class="sec" id="resetov">Clear my changes</button></div>` : ''}
      </div>`;
  }

  // One rotation row: the essentials on one line, everything else behind Edit.
  function hitHTML(h, i) {
    const auto = S.rot === 'auto', open = openRows.has(h.id);
    const o = 'h_' + h.id, n = S.hits.length; let g = '', adv = '', srcLine = '';
    const members = S.team.filter(m => charOf(m)).map(m => [m.id, charOf(m).name]);
    if (h.kind !== 'lsi' && !members.some(x => x[0] === h.c)) members.unshift([h.c || '', 'Choose a character']);
    const s = hitScale(h), mc = charOf(S.team.find(m => m.id === h.c));
    const label = s.f && !h.name.trim() ? s.f.e.label : hname(h);
    const sub = h.kind === 'lsi' ? 'Team reaction' : `${mc ? mc.name : 'No character'}${s.f ? ', ' + SLOTN[s.f.t.slot] : h.kind === 'trans' ? ', reaction' : ''}`;
    const elc = h.kind === 'trans' ? (h.type === 'Swirl' ? h.sel : (C.TRANS[h.type] || {}).el || 'Anemo') : h.kind === 'lsi' ? (C.LSI[h.type] || {}).el || 'Electro' : h.el;
    const rxs = h.kind === 'talent' ? C.rxOpts(h.el) : [];
    const rxCell = rxs.length > 1
      ? `<label class="rrx"><span class="vh">Reaction</span><select id="${o}-rx" data-o="${o}" data-k="rx" data-r>${rxs.map(([v, l]) => `<option value="${v}"${v === h.rx ? ' selected' : ''}>${esc(l)}${v === h.rx && v !== 'none' && num(h.rxs, 1) < 1 ? `, ${Math.round(h.rxs * 100)}% of hits` : ''}</option>`).join('')}</select></label>`
      : `<span class="rrx none">${esc(h.kind === 'trans' ? (h.type === 'Swirl' ? `${h.sel} Swirl` : h.type) : h.kind === 'talent' ? 'No reaction' : h.type)}</span>`;
    const main = `<div class="rmain">
        ${mc && h.kind !== 'lsi' ? `<span class="pic sm r${mc.rank}">${img(mc.icon, '')}</span>` : '<span class="pic sm empty"></span>'}
        <div class="rn"><b><span class="dot" id="hd-${h.id}"></span><span id="hn-${h.id}">${esc(label)}</span></b><small>${esc(sub)}</small></div>
        <label class="rcnt"><span aria-hidden="true">×</span><span class="vh">Times in rotation</span><input id="${o}-n" data-o="${o}" data-k="n" type="number" inputmode="decimal" min="0" step="any" value="${esc(h.n)}"></label>
        ${rxCell}
        <b class="rdmg" id="o-${h.id}"></b>
        <button type="button" class="ebtn" data-a="edit" data-id="${h.id}" aria-expanded="${open}" aria-controls="rd-${h.id}">${open ? 'Close' : 'Details'}</button>
      </div>`;
    if (auto) {
      return `<div class="rrow${justAdded.has(h.id) ? ' new' : ''}${num(h.n) === 0 ? ' zero' : ''}" style="--el:${ELV(elc)}">${main}
        <div class="rdet" id="rd-${h.id}"${open ? '' : ' hidden'}><p class="note" id="od-${h.id}"></p>
        <p class="note">This row comes from the estimate. To change more than its count and reaction, <button type="button" class="link" data-a="tocustom">make the rotation your own</button>.</p></div></div>`;
    }
    g += txt(o, 'name', 'Label', h.name, s.f ? s.f.e.label : hname({ ...h, name: '' })) + sel(o, 'kind', 'Kind', h.kind, KINDS);
    if (h.kind !== 'lsi') g += sel(o, 'c', h.kind === 'trans' ? 'Triggered by' : 'Character', h.c, members);
    const scaleFields = () => s.f ? '' : fld(o, 'atk', 'Talent % of ATK', h.atk) + fld(o, 'hp', 'Talent % of Max HP', h.hp) + fld(o, 'def', 'Talent % of DEF', h.def) + fld(o, 'em', 'Talent % of EM', h.em);
    if (s.f) srcLine = `<p class="src">From <b>${esc(s.f.t.name)}</b>, ${esc(s.f.e.label)} at talent Lv. ${s.lv}: <b id="sc-${h.id}">${esc(scaleText(s.sc))}</b> <button type="button" class="link" data-a="detach" data-id="${h.id}">Type my own numbers</button></p>`;
    else if (h.src) srcLine = `<p class="src warn">This hit's talent wasn't found for the chosen character, so it uses the numbers below.</p>`;
    if (h.kind === 'talent') {
      g += sel(o, 'el', 'Element', h.el, ELS) + sel(o, 'cat', 'Attack type', h.cat, CATS) + scaleFields() + fld(o, 'bonus', 'Extra DMG Bonus % for this hit', h.bonus);
      if (h.rx !== 'none') g += fld(o, 'rxb', 'Reaction DMG bonus %', h.rxb);
      adv = fld(o, 'cr', 'Extra CRIT Rate %', h.cr) + fld(o, 'cd', 'Extra CRIT DMG %', h.cd) + fld(o, 'flat', 'Flat DMG added to base', h.flat) + fld(o, 'bm', 'Base DMG Multiplier %', h.bm) + fld(o, 'elev', 'Elevation %', h.elev) + fld(o, 'ign', 'Extra DEF ignored %', h.ign);
    } else if (h.kind === 'trans') {
      g += sel(o, 'type', 'Reaction', h.type, Object.keys(C.TRANS));
      if (h.type === 'Swirl') g += sel(o, 'sel', 'Swirled element', h.sel, ['Pyro', 'Hydro', 'Electro', 'Cryo']);
      g += fld(o, 'rxb', 'Reaction DMG bonus %', h.rxb);
      if (h.type === 'Swirl' || h.type === 'Burning') { g += sel(o, 'chain', 'Then triggers', h.chain, C.chainOpts(h)); if (h.chain !== 'none') g += fld(o, 'cb', 'Bonus % for that reaction', h.cb); }
      adv = fld(o, 'rf', 'Reaction flat DMG', h.rf) + fld(o, 'tcr', 'Reaction CRIT Rate %', h.tcr) + fld(o, 'tcd', 'Reaction CRIT DMG %', h.tcd);
    } else if (h.kind === 'lsd') {
      g += sel(o, 'type', 'Reaction type', h.type, Object.keys(C.LSD)) + sel(o, 'el', 'Element', h.el, CEL) + scaleFields() + fld(o, 'bb', 'Reaction Base DMG Bonus %', h.bb) + fld(o, 'rxb', 'Reaction DMG bonus %', h.rxb);
      if (h.type === 'Stellar-Conduct') g += fld(o, 'rec', 'Recorded Cryo and Electro hits', h.rec, ' min="0" max="12" step="1"');
      adv = fld(o, 'cr', 'Extra CRIT Rate %', h.cr) + fld(o, 'cd', 'Extra CRIT DMG %', h.cd) + fld(o, 'rf', 'Reaction flat DMG', h.rf) + fld(o, 'bm', 'Base DMG Multiplier %', h.bm) + fld(o, 'elev', 'Elevation %', h.elev);
    } else {
      const t = C.LSI[h.type];
      g += sel(o, 'type', 'Reaction', h.type, Object.keys(C.LSI)) + fld(o, 'bb', 'Reaction Base DMG Bonus %', h.bb) + fld(o, 'rxb', 'Party reaction DMG bonus %', h.rxb);
      g += `<fieldset class="wide"><legend>Characters who applied ${t.els.join(' or ')}</legend>${S.team.filter(m => charOf(m)).map(m => {
        const k = h.co[m.id] || { on: false, b: 0 }, ko = `k_${h.id}_${m.id}`, c = charOf(m);
        return `<div class="co"><label class="ck"><input type="checkbox" id="${ko}-on" data-o="${ko}" data-k="on"${k.on ? ' checked' : ''}><span class="dot" style="--el:${ELV(c.el)}"></span>${esc(c.name)}</label>${fld(ko, 'b', 'Own reaction bonus %', k.b)}</div>`;
      }).join('') || '<p class="note">Add characters first.</p>'}</fieldset>`;
      adv = fld(o, 'elev', 'Elevation %', h.elev);
    }
    return `<div class="rrow${justAdded.has(h.id) ? ' new' : ''}${num(h.n) === 0 ? ' zero' : ''}" style="--el:${ELV(elc)}">${main}
      <div class="rdet" id="rd-${h.id}"${open ? '' : ' hidden'}>
        ${srcLine}
        <div class="grid">${g}</div>
        ${adv ? `<details class="inline"><summary>Rarely needed</summary><div class="grid">${adv}</div></details>` : ''}
        <p class="note" id="od-${h.id}"></p>
        <div class="acts"><button type="button" class="sec" data-a="dup" data-id="${h.id}">Duplicate</button><button type="button" class="sec" data-a="up" data-id="${h.id}"${i < 1 ? ' disabled' : ''}>Move up</button><button type="button" class="sec" data-a="down" data-id="${h.id}"${i >= n - 1 ? ' disabled' : ''}>Move down</button><button type="button" class="sec" data-a="del" data-id="${h.id}">Remove</button></div>
      </div>
    </div>`;
  }

  function enemyHTML() {
    const E = S.enemy; if (!$('#enemy')) return;
    const same = ELS.every(e => num(E.res[e]) === num(E.res.Pyro));
    $('#enemy').innerHTML = fld('e_', 'lvl', 'Enemy level', E.lvl, ' min="1" max="200" step="1"') +
      `<label class="f"><span>RES to every element %</span><input id="resall" type="number" inputmode="decimal" step="any" value="${same ? esc(E.res.Pyro) : ''}" placeholder="${same ? '' : 'Differs by element'}"></label>` +
      fld('e_', 'dr', 'DEF reduction %', E.dr) + `<p class="fin wide" id="defo"></p>`;
    $('#resg').innerHTML = `<div class="grid">${fld('e_', 'di', 'DEF ignored %', E.di)}${fld('e_', 'red', 'Enemy DMG Reduction %', E.red)}</div>
      <div class="acts"><button type="button" class="sec" id="res10">Set all RES to 10%</button><button type="button" class="sec" id="shred0">Clear all shred</button></div>
      <div class="resg-in">${ELS.map(e => `<div class="rc"><h4><span class="dot" style="--el:${ELV(e)}"></span>${e}</h4><div class="two">${fld('r_', e, 'RES %', E.res[e])}${fld('s_', e, 'Shred %', E.shred[e])}</div><p id="ro-${e}"></p></div>`).join('')}</div>`;
    const n = teamEls(), r = S.reso;
    const row = (el, key, label, effect, ctl) => `<div class="rs${n[el] >= 2 ? '' : ' off'}" style="--el:${ELV(el)}"><span class="dot"></span><div><b>${label}</b><span>${effect}</span>${n[el] >= 2 ? ctl : '<span class="note">Needs 2 ' + el + ' characters.</span>'}</div></div>`;
    const ck = (key, lab) => `<label class="ck"><input type="checkbox" id="R_-${key}" data-o="R_" data-k="${key}"${r[key] ? ' checked' : ''}>${lab}</label>`;
    $('#reso').innerHTML =
      row('Pyro', 'Pyro', 'Fervent Flames', 'ATK +25%.', ck('Pyro', 'Active')) +
      row('Hydro', 'Hydro', 'Soothing Water', 'Max HP +25%.', ck('Hydro', 'Active')) +
      row('Cryo', 'Cryo', 'Shattering Ice', 'CRIT Rate +15% against enemies that are Frozen or affected by Cryo.', ck('Cryo', 'Enemy is affected by Cryo')) +
      row('Geo', 'Geo', 'Enduring Rock', 'Shielded characters deal 15% more DMG, and Geo hits lower Geo RES by 20%.', ck('Geo', 'Characters are shielded')) +
      row('Dendro', 'Dendro', 'Sprawling Greenery', 'EM +50, +30 after Burning, Quicken or Bloom, +20 after Aggravate, Spread, Hyperbloom or Burgeon.', sel('R_', 'Dendro', 'Total EM from resonance', r.Dendro, [[50, '+50'], [80, '+80'], [70, '+70'], [100, '+100']]));
  }

  function renderEst() { const g = $('#roth'); if (g) g.innerHTML = rotHeadHTML(); }
  function qbHTML() {
    const present = new Set(S.team.map(m => m.aid));
    const ms = filled();
    const row = d => {
      const q = qbState(d), o = 'q_' + d.id;
      return `<div class="qrow${q.on ? ' on' : ''}">
        <label class="ck"><input type="checkbox" id="${o}-on" data-o="${o}" data-k="on"${q.on ? ' checked' : ''}><span class="qn"><b>${esc(d.name)}</b><small>${esc(d.note)}${q.auto && q.on ? ' Added for you.' : ''}</small></span></label>
        ${q.on ? `<span class="qv" id="qv-${d.id}"></span>` : ''}
        ${q.on && (d.one || d.el || d.ref) ? `<div class="qopts">${d.one ? sel(o, 'to', 'Who gets it', q.to, ms.map(m => [m.id, charOf(m).name])) : ''}${d.el ? sel(o, 'el', 'Element', q.el, d.el) : ''}${d.ref ? sel(o, 'r', 'Refinement', q.r, [1, 2, 3, 4, 5].map(n => [n, 'R' + n])) : ''}</div>` : ''}
      </div>`;
    };
    const mine = QB.filter(d => (d.who && present.has(d.who)) || (!d.who && qbBy(d))), common = QB.filter(d => !d.who && !mine.includes(d));
    return (mine.length ? `<h4 class="qh">From your team</h4>${mine.map(row).join('')}` : '') + `<h4 class="qh">Other sets and weapons</h4>${common.map(row).join('')}`;
  }
  function renderQB() { const q = $('#qb'); if (q) q.innerHTML = qbHTML(); }
  function renderSlots() { const s = $('#slots'); if (s) s.innerHTML = slotsHTML(); summoned.clear(); renderShell(); navTeam(); }
  let lastSel = -1;
  function renderBuild() {
    const b = $('#build'); if (!b) return;
    b.innerHTML = buildHTML();
    if (lastSel !== S.sel && lastSel !== -1 && b.firstElementChild) b.firstElementChild.classList.add('enter');
    lastSel = S.sel;
  }
  function renderHits() {
    const h = $('#hits'); if (!h) return;
    h.innerHTML = S.hits.length ? S.hits.map(hitHTML).join('') : `<p class="note empty-rot">No hits yet. Press Add a hit to choose from your characters' talents.</p>`;
    justAdded.clear();
  }
  // Does nothing if the visitor moved to another page while a character was loading.
  function renderCalcParts() { if (!$('.app')) return; if (!pick) fixSel(); renderSlots(); renderBuild(); renderQB(); renderEst(); renderHits(); enemyHTML(); const tl = $('#teams'); if (tl) tl.innerHTML = teamsHTML(); const tn = $('#tname'); if (tn) tn.placeholder = teamName(); update(); undoBtns(); }

  // ---------- motion helpers ----------
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Counts a number from its last value to the new one.
  function tween(el, to) {
    if (!el) return;
    el.style.setProperty('--n', Math.max(5, fmt(to).length));
    const from = Number.isFinite(el._v) ? el._v : 0;
    cancelAnimationFrame(el._raf);
    if (calm() || Math.abs(to - from) < 0.5) { el._v = to; el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 520;
    el.classList.remove('bump', 'up', 'down'); void el.offsetWidth; el.classList.add('bump', to >= from ? 'up' : 'down');
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el._v = from + (to - from) * e; el.textContent = fmt(el._v);
      if (p < 1) el._raf = requestAnimationFrame(step); else { el._v = to; el.textContent = fmt(to); el.classList.remove('up', 'down'); }
    };
    el._raf = requestAnimationFrame(step);
  }
  // Bars that keep their elements between updates, so widths and order animate instead of jumping.
  function keyedBars(box, items, max, more, empty) {
    if (!box) return;
    if (!items.length) { box.innerHTML = `<p class="empty">${esc(empty)}</p>`; return; }
    box.querySelectorAll(':scope > p').forEach(p => p.remove());
    const have = new Map([...box.querySelectorAll(':scope > .bar')].map(b => [b.dataset.k, b]));
    items.forEach((it, i) => {
      let b = have.get(it.k);
      if (!b) {
        b = document.createElement('div'); b.className = 'bar'; b.dataset.k = it.k;
        b.innerHTML = '<div class="bl"><span class="bn"></span><b class="bv"></b></div><div class="tr"><i style="width:0%"></i></div><div class="bs"><span class="bw"></span><span class="bp"></span></div>';
      }
      have.delete(it.k);
      b.querySelector('.bn').textContent = it.label; b.querySelector('.bv').textContent = fmt(it.v);
      b.querySelector('.bw').textContent = it.who; b.querySelector('.bp').textContent = it.share;
      const bar = b.querySelector('i'); bar.style.setProperty('--c', ELV(it.el));
      if (box.children[i] !== b) box.insertBefore(b, box.children[i] || null);
      const w = max > 0 ? Math.max(0.8, it.v / max * 100) : 0;
      requestAnimationFrame(() => { bar.style.width = w + '%'; });
    });
    have.forEach(b => b.remove());
    if (more) { const p = document.createElement('p'); p.className = 'bs'; p.textContent = more; box.appendChild(p); }
  }
  // Swaps page content with a cross-fade where the browser supports view transitions.
  function swap(fn) {
    if (document.startViewTransition && !calm() && !document.hidden) {
      try {
        const vt = document.startViewTransition(fn);
        vt.ready.catch(() => { }); vt.finished.catch(() => { });
        return vt.updateCallbackDone.catch(() => { });
      } catch (e) { /* fall through to a plain swap */ }
    }
    return Promise.resolve(fn());
  }
  const justAdded = new Set();
  function update() {
    if (view !== 'calc' || !$('#dps')) return;
    if (syncAuto()) renderHits();
    const A = computeAll();
    const time = Math.max(0.1, num(S.time, 20)), tot = A.tot, dps = tot / time;
    A.rows.forEach(({ h, r, s }) => {
      const o = document.getElementById('o-' + h.id); if (!o) return;
      const n = cnt(h), t = r.avg * n;
      const hn = document.getElementById('hn-' + h.id); if (hn) hn.textContent = s.f && !h.name.trim() ? s.f.e.label : hname(h);
      const hd = document.getElementById('hd-' + h.id); if (hd) hd.style.setProperty('--el', ELV(r.el));
      const sc = document.getElementById('sc-' + h.id); if (sc) sc.textContent = scaleText(s.sc);
      o.innerHTML = r.warn ? '<span class="warn">Needs setup</span>' : `${fmt(t)}<small>${pct(tot ? t / tot : 0)}</small>`;
      const od = document.getElementById('od-' + h.id);
      if (od) od.textContent = r.warn ? r.warn : `One hit averages ${fmt(r.avg)} (non-crit ${fmt(r.nc)}, crit ${fmt(r.cr)}${r.rate != null ? `, ${pct(r.rate)} CRIT Rate` : h.kind === 'lsi' ? ', each character uses their own CRIT' : ", this hit can't crit"}). It deals ${r.el} damage.`;
    });
    tween($('#dps'), dps);
    $('#tot').textContent = fmt(tot);
    const nh = S.hits.reduce((a, h) => a + cnt(h), 0); $('#cnt').textContent = nh ? `${fmt(nh)} hits, biggest first:` : '';
    const sorted = A.rows.map(x => ({ ...x, t: x.r.avg * cnt(x.h) })).sort((a, b) => b.t - a.t), mx = sorted[0] ? sorted[0].t : 0;
    keyedBars($('#byhit'), sorted.slice(0, 6).map(x => ({ k: x.h.id, label: x.s.f && !x.h.name.trim() ? x.s.f.e.label : hname(x.h), who: x.h.kind === 'lsi' ? 'Team' : memberName(x.h.c), share: pct(tot ? x.t / tot : 0), v: x.t, el: x.r.el })), mx,
      sorted.length > 6 ? `and ${sorted.length - 6} smaller hits` : '', 'Add hits to see your biggest ones here.');
    // party pillars: each character's share of team damage
    const per = {}; S.team.forEach(m => { per[m.id] = A.rows.reduce((a, x) => a + (x.r.per[m.id] || 0) * cnt(x.h), 0); });
    const topShare = Math.max(0, ...Object.values(per)) / (tot || 1);
    S.team.forEach(m => {
      const f = document.getElementById('pf-' + m.id), dd = document.getElementById('pd-' + m.id); if (!f) return;
      const share = tot ? per[m.id] / tot : 0;
      f.style.setProperty('--h', topShare > 0 ? (0.08 + 0.84 * share / topShare).toFixed(3) : '0.08');
      if (dd) dd.innerHTML = `<b>${fmt(per[m.id] / time)}</b><small>${pct(share)} of team</small>`;
      const pm = document.getElementById('pm-' + m.id), meta = metaHTML(m); if (pm && pm.innerHTML !== meta) pm.innerHTML = meta;
      const pg = document.getElementById('pg-' + m.id), gsig = [m.w.id, m.a.mode, m.a.s1, m.a.s2, !!WP[m.w.id]].join(); if (pg && pg.dataset.sig !== gsig) { pg.dataset.sig = gsig; pg.innerHTML = gearHTML(m); }
    });
    // build panel numbers
    const m = S.team[S.sel], ms = A.stats[m.id], c = charOf(m);
    const fs = $('#fstats');
    if (fs && ms && c) {
      const st = ms.st, b = ms.base;
      const row = (k, v, x = '') => `<div><dt>${k}</dt><dd>${v}${x ? `<small>${x}</small>` : ''}</dd></div>`;
      const otherEl = ELS.filter(e => e !== c.el && st.dmg[e] > 0.0001);
      fs.innerHTML = row('Max HP', fmt(st.hp), `${fmt(b.hp)} + ${fmt(st.hp - b.hp)}`) + row('ATK', fmt(st.atk), `${fmt(b.atk)} + ${fmt(st.atk - b.atk)}`) + row('DEF', fmt(st.def), `${fmt(b.def)} + ${fmt(st.def - b.def)}`) +
        row('Elemental Mastery', fmt(st.em)) + row('CRIT Rate', pct(st.cr)) + row('CRIT DMG', pct(st.cd)) + row('Energy Recharge', pct(st.er)) +
        row(`${c.el} DMG Bonus`, pct(st.dmg[c.el])) + otherEl.map(e => row(`${e} DMG Bonus`, pct(st.dmg[e]))).join('') + (st.all ? row('DMG Bonus on every hit', pct(st.all)) : '') + (st.heal ? row('Healing Bonus', pct(st.heal)) : '');
      const ws = $('#wstat');
      if (ws) ws.textContent = ms.ws ? `${fmt(ms.ws.atk)} base ATK${ms.ws.sp ? `, ${D.FLAT.has(ms.ws.sp) ? fmt(ms.ws.spv) : pct(ms.ws.spv)} ${D.PNAME[ms.ws.sp]}` : ''}` : '';
      ['na', 'sk', 'bu'].forEach(s => {
        const e = document.getElementById('tv-' + s); if (!e) return;
        const base = clamp(Math.round(num(m.t[s], 1)), 1, 10), v = effLv(m, c, s);
        e.innerHTML = v > base ? `Lv. <b class="boost">${v}</b><small>+${v - base}</small>` : `Lv. <b>${base}</b>`;
        e.title = v > base ? `Level ${base}, raised to ${v} by constellations` : `Level ${base}`;
        e.parentElement.querySelectorAll('[data-step]').forEach(b => { b.disabled = +b.dataset.d < 0 ? base <= 1 : base >= 10; });
      });
      const box = $('#fxc'); if (box) { const sig = fxSig(m, c); if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = fxAll(m, c); } }
      document.querySelectorAll('.cons [data-v]').forEach(b => { const n = +b.dataset.v, cn = +m.con; b.classList.toggle('on', n === cn); b.classList.toggle('lit', n > 0 && n <= cn); b.setAttribute('aria-pressed', n === cn); });
    }
    // damage sheet for the selected member
    const sh = $('#sheet');
    if (sh && ms && c) {
      const rx = sheetRx[m.id] || 'none';
      sh.innerHTML = c.talents.map(t => { const lv = effLv(m, c, t.slot); return t.entries.map(e => {
        const sc = D.entryScale(t, e, lv);
        const h = Object.assign(HIT(e.lunar ? 'lsd' : 'talent', m.id), { el: e.lunar ? C.LSD[e.lunar].el : effEl(m, e), cat: e.cat, type: e.lunar || '' });
        if (!e.lunar && C.rxOpts(h.el).some(o => o[0] === rx)) h.rx = rx;
        const r = C.hit(h, sc, A.team, A.E);
        return `<tr><th><span class="dot" style="--el:${ELV(r.el)}"></span> ${esc(e.label)}<small>${esc(t.name)}, Lv. ${lv}${e.lunar ? ', ' + esc(e.lunar) : ''}${h.rx !== 'none' ? ', ' + esc(h.rx) : ''}</small></th><td>${esc(scaleText(sc))}</td><td>${fmt(r.nc)}</td><td>${fmt(r.cr)}</td><td><b>${fmt(r.avg)}</b></td></tr>`;
      }).join(''); }).join('') || `<tr><td colspan="5">This character's talents have no damage numbers.</td></tr>`;
    }
    clearTimeout(advT);
    advT = setTimeout(() => {
      const box = $('#advice'); if (!box || view !== 'calc' || !box.closest('details').open) return;
      const list = rollAdvice(S.sel, computeAll().tot).filter(x => x.g > 0.00005);
      const mxg = list[0] ? list[0].g : 0;
      box.innerHTML = list.length ? list.slice(0, 6).map(x => `<div class="bar"><div class="bl"><span>${esc(x.n)} +${fmt1(x.v)}${x.u}</span><b>+${(x.g * 100).toFixed(2)}%</b></div><div class="tr"><i style="width:${Math.max(1, x.g / mxg * 100)}%;background:var(--acc)"></i></div></div>`).join('')
        : `<p class="note">${esc(c ? c.name : 'This character')} deals no damage in this rotation, so there's nothing to compare.</p>`;
    }, 250);
    // team buff values
    QB.forEach(d => { const e = document.getElementById('qv-' + d.id); if (e) e.textContent = A.info[d.id] || ''; });
    // comparison with the pinned DPS
    const cmp = $('#cmp');
    if (cmp) {
      if (pin && pin.dps > 0) { const g = dps / pin.dps - 1; cmp.innerHTML = `${g >= 0 ? '▲' : '▼'} <b>${g >= 0 ? '+' : ''}${(g * 100).toFixed(1)}%</b> compared with ${fmt(pin.dps)}`; cmp.className = 'cmp ' + (g >= 0 ? 'up' : 'down'); }
      else cmp.textContent = '';
      $('#unpin').hidden = !pin;
    }
    const te = document.getElementById('t_-time2'); if (te && te !== document.activeElement && num(te.value) !== num(S.time)) te.value = S.time;
    $('#secs').textContent = fmt1(time);
    const cb = $('#counted'); if (cb) { const h = countedHTML(A); if (cb.dataset.h !== h) { cb.dataset.h = h; cb.innerHTML = h; } }
    const E = A.E;
    ELS.forEach(e => { const r = (num(E.res[e]) - num(E.shred[e])) / 100, o = document.getElementById('ro-' + e); if (o) o.textContent = `RES ${fmt1(r * 100)}%${num(E.shred[e]) !== num(S.enemy.shred[e]) ? ' with team buffs' : ''} → damage × ${C.resMult(r).toFixed(3)}`; });
    const df = $('#defo'); if (df) df.textContent = `DEF multiplier for a Lv. 90 character: × ${C.defMult(90, E.lvl, E.dr / 100, E.di / 100).toFixed(3)}${E.dr > 90 ? ' (DEF reduction is capped at 90%)' : ''}`;
    clearTimeout(dockT); dockT = setTimeout(() => { const k = $('#dock'); if (k) k.textContent = `${fmt(dps)} DPS${pin && pin.dps > 0 ? ` (${dps >= pin.dps ? '+' : ''}${((dps / pin.dps - 1) * 100).toFixed(1)}%)` : ''}`; }, 300);
    lastDps = dps;
    window.__rows = sorted.map(x => ({ Hit: x.s.f && !x.h.name.trim() ? x.s.f.e.label : hname(x.h), Character: x.h.kind === 'lsi' ? 'Team' : memberName(x.h.c), Count: fmt1(cnt(x.h)), 'Average per hit': fmt(x.r.avg), Total: fmt(x.t), Share: pct(tot ? x.t / tot : 0) }));
  }

  // ---------- browse views ----------
  const filt = { q: '', el: '', wt: '', r: 0 };
  function filterBar(kind) {
    const els = kind === 'char' ? CEL.map(e => `<button type="button" class="chip${filt.el === e ? ' on' : ''}" aria-pressed="${filt.el === e}" data-fel="${e}"><span class="dot" style="--el:${ELV(e)}"></span>${e}</button>`).join('') : '';
    const wts = kind !== 'set' ? Object.entries(D.WTYPE).map(([k, v]) => `<button type="button" class="chip${filt.wt === k ? ' on' : ''}" aria-pressed="${filt.wt === k}" data-fwt="${k}">${v}</button>`).join('') : '';
    const rs = (kind === 'char' ? [5, 4] : [5, 4, 3]).map(r => `<button type="button" class="chip${filt.r === r ? ' on' : ''}" aria-pressed="${filt.r === r}" data-fr="${r}">${r}★</button>`).join('');
    return `<div class="filters"><label class="f search"><span>Search</span><input id="fq" type="search" value="${esc(filt.q)}" placeholder="Name" autocomplete="off"></label><div class="chips">${els}${wts}${rs}</div></div>`;
  }
  const matches = (x, kind) => (!filt.q || x.name.toLowerCase().includes(filt.q.toLowerCase())) && (!filt.el || x.el === filt.el) && (!filt.wt || (kind === 'char' ? x.weapon : x.type) === filt.wt) && (!filt.r || (kind === 'set' ? x.rarity : x.rank) === filt.r);

  function charsGrid(pick) {
    const list = L.chars.filter(x => matches(x, 'char'));
    const inTeam = new Set(S.team.map(m => m.aid));
    return list.length ? list.map(x => {
      const dis = pick && inTeam.has(x.id) && S.team[pick.i].aid !== x.id;
      return `<${pick ? 'button type="button"' : 'a'} class="ci r${x.rank}" ${pick ? `data-pick="${x.id}"${dis ? ' disabled' : ''}` : `href="#character/${x.id}"`} style="--el:${ELV(x.el)}"><span class="ci-art">${img(x.icon, '')}</span><span class="ci-el" title="${esc(x.el)}"></span><span class="nm">${esc(x.name)}</span>${dis ? '<small class="ci-tag">In team</small>' : ''}</${pick ? 'button' : 'a'}>`;
    }).join('') : `<p class="note">No characters match.</p>`;
  }
  function charsHTML() {
    return `<section class="page"><div class="sh"><div><h1>Characters</h1><p>All ${L.chars.length} playable characters, newest first. Open one for stats, talent multipliers at every level, passives and constellations.</p></div></div>
      ${filterBar('char')}<div class="cgrid" id="grid">${charsGrid()}</div></section>`;
  }
  async function charPage(id) {
    let c = CH[id];
    if (!c) { try { c = CH[id] = await D.loadChar(id); } catch (e) { return `<section class="band"><div class="wrap"><p class="warn">Couldn't load this character. <a href="#characters">Back to characters</a></p></div></section>`; } }
    const rows = D.LVOPTS.map(lv => { const [l, p] = D.lvParse(lv, 100); const s = D.charLevelStats(c, L.curves.av, l, p); return `<tr><td>${esc(lv)}</td><td>${fmt(s.hp)}</td><td>${fmt(s.atk)}</td><td>${fmt(s.def)}</td><td>${s.sp ? (D.FLAT.has(s.sp) ? fmt1(s.spv) : pct(s.spv)) : ''}</td></tr>`; }).join('');
    const spn = D.PNAME[D.PROP[c.special]] || 'Bonus stat';
    const talents = c.talents.map(t => {
      const lv = t.levels.filter(x => x <= 15);
      return `<article class="talent"><h3>${img(D.ASSET + t.icon + '.png', '', 'ti')}${esc(t.name)} <small>${esc(SLOTN[t.slot])}</small></h3><p class="desc">${esc(t.desc)}</p>
        ${t.lines.length ? `<div class="scroll"><table><thead><tr><th>Attribute</th>${lv.map(x => `<th>Lv. ${x}</th>`).join('')}</tr></thead><tbody>${t.lines.map(ln => `<tr><th>${esc(ln.label)}</th>${lv.map(x => `<td>${esc(D.fillTemplate(ln.tmpl, (t.promote[String(x)] || {}).params || []))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</article>`;
    }).join('');
    return `<section class="char-hero r${c.rank}" style="--el:${ELV(c.el)}">
      <div class="ch-art">${img(c.splash, c.name, 'art')}${YT.chars[c.name] && !quietVideo() ? bgVideo(YT.chars[c.name], 'ch-video') : ''}</div>
      <div class="ch-info"><p class="meta"><span class="tag el"><span class="dot"></span>${esc(c.el)}</span><span class="tag">${esc(c.wname)}</span><span class="stars" aria-label="${c.rank} stars">${stars(c.rank)}</span></p><h1>${esc(c.name)}</h1>${c.title ? `<p class="ttl">${esc(c.title)}</p>` : ''}${c.detail ? `<p class="lede">${esc(c.detail)}</p>` : ''}
      <div class="acts"><button type="button" class="pri" data-a="addteam" data-id="${esc(c.id)}">Add to my team</button>${YT.chars[c.name] ? `<button type="button" class="sec" data-yt="${esc(YT.chars[c.name])}" data-ytt="${esc(c.name)}: official video">Watch with sound</button>` : ''}<a class="btn sec" href="#characters">All characters</a></div></div>
    </section>
    <section class="page">
      <div class="panel"><h2>Base stats</h2><p class="note">Before weapon and artifacts. The level after the slash is the cap after ascending.</p>
      <div class="scroll"><table class="num"><thead><tr><th>Level</th><th>Base HP</th><th>Base ATK</th><th>Base DEF</th><th>${esc(spn)}</th></tr></thead><tbody>${rows}</tbody></table></div></div>
      <div class="panel"><h2>Talents</h2>${talents}</div>
      <div class="two-col">
        <div class="panel"><h2>Passive talents</h2>${c.passives.map(p => `<article class="pass"><h3>${img(p.icon, '', 'ti')}${esc(p.name)}</h3><p class="desc">${esc(p.desc)}</p></article>`).join('')}</div>
        <div class="panel"><h2>Constellations</h2>${c.cons.map((p, i) => `<article class="pass"><h3>${img(p.icon, '', 'ti')}<span class="cn">C${i + 1}</span>${esc(p.name)}</h3><p class="desc">${esc(p.desc)}</p></article>`).join('')}</div>
      </div>
    </section>`;
  }
  // Weapon page: wish art, stats at every level, the passive at each refinement with what the calculator
  // applies, ascension and refinement costs, who can wield it, and its story.
  async function weaponPage(id) {
    let w = WP[id];
    if (!w) { try { w = WP[id] = await D.loadWeapon(id); } catch (e) { return `<section class="band"><div class="wrap"><p class="warn">Couldn't load this weapon. <a href="#weapons">Back to weapons</a></p></div></section>`; } }
    const raw = w.raw, li = L.weapons.find(x => x.id === String(id)) || {};
    const tname = li.tname || D.WTYPE[w.type] || w.type;
    const art = D.ASSET + 'UI_Gacha_EquipIcon_' + String(raw.icon).replace(/^UI_EquipIcon_/, '') + '.png';
    const lvls = D.LVOPTS.filter(x => { const [l] = D.lvParse(x, 100); const cap = x.includes('/') ? +x.split('/')[1] : l; return cap <= w.maxCap; });
    const at = x => { const [l, p] = D.lvParse(x, w.maxCap); return D.weaponLevelStats(w, L.curves.w, l, p); };
    const top = at(lvls[lvls.length - 1] || '90/90'), spName = top.sp ? D.PNAME[top.sp] : '';
    const spv = s => D.FLAT.has(s.sp) ? fmt1(s.spv) : pct(s.spv);
    const rows = lvls.map(x => { const s = at(x); return `<tr><td>Lv. ${esc(x)}</td><td>${fmt(s.atk)}</td>${top.sp ? `<td>${spv(s)}</td>` : ''}</tr>`; }).join('');
    // the passive at each refinement, and the bonuses the calculator reads from it
    const fxC = { el: 'Own element' };
    const passive = w.passive ? [1, 2, 3, 4, 5].map(r => {
      const fx = D.readEffects(w.passive.text(r));
      return `<article class="pass"><h3><span class="cn">R${r}</span>${esc(w.passive.name)}</h3><p class="desc">${esc(w.passive.text(r))}</p>${fx.length ? `<p class="fxp">${fx.map(e => `<span>${esc(fxLabel(e, fxC))}</span>`).join('')}</p>` : ''}</article>`;
    }).join('') : '<p class="note">This weapon has no passive.</p>';
    // ascension: the materials and Mora for each phase, and the total
    const phases = (raw.upgrade.promote || []).filter(p => p.costItems);
    const ids = [...new Set(phases.flatMap(p => Object.keys(p.costItems)))];
    const mats = Object.fromEntries(await Promise.all(ids.map(async m => { try { const d = await D.get('en/material/' + m); return [m, { name: D.clean(d.name), icon: D.ASSET + d.icon + '.png', rank: d.rank || 1 }]; } catch (e) { return [m, { name: `Item ${m}`, icon: '', rank: 1 }]; } })));
    const matChip = (m, n) => `<span class="mat r${mats[m].rank}" title="${esc(mats[m].name)}">${img(mats[m].icon, mats[m].name)}<b>×${fmt(n)}</b></span>`;
    let prevCap = 20; const total = {}; let mora = 0;
    const ascRows = phases.map(p => {
      const from = prevCap; prevCap = p.unlockMaxLevel; mora += p.coinCost || 0;
      Object.entries(p.costItems).forEach(([m, n]) => { total[m] = (total[m] || 0) + n; });
      return `<tr><td>Lv. ${from} → ${p.unlockMaxLevel}</td><td class="mats">${Object.entries(p.costItems).map(([m, n]) => matChip(m, n)).join('')}</td><td>${fmt(p.coinCost || 0)}</td></tr>`;
    }).join('');
    const totRow = phases.length ? `<tr class="tot"><td>Total</td><td class="mats">${Object.entries(total).map(([m, n]) => matChip(m, n)).join('')}</td><td>${fmt(mora)}</td></tr>` : '';
    const ref = Array.isArray(raw.upgrade.awakenCost) ? raw.upgrade.awakenCost : [];
    // story
    let story = '';
    const sid = Array.isArray(raw.storyId) ? raw.storyId[0] : raw.storyId;
    if (sid) { try { const s = await D.get('en/readable/Weapon' + sid); story = D.clean(typeof s === 'string' ? s : (s && (s.content || s.text)) || '').trim(); } catch (e) { story = ''; } }
    // who can use it
    const users = L.chars.filter(c => c.weapon === w.type).sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name));
    const party = S.team.map((m, i) => ({ m, i, c: charOf(m) })).filter(x => x.c && x.c.weapon === w.type);
    const equip = party.length ? party.map(x => `<button type="button" class="${x.m.w.id === String(id) ? 'sec' : 'pri'}" data-a="equipw" data-id="${esc(String(id))}" data-i="${x.i}"${x.m.w.id === String(id) ? ' disabled' : ''}>${x.m.w.id === String(id) ? `${esc(x.c.name)} has it` : `Equip on ${esc(x.c.name)}`}</button>`).join('') : `<p class="note">No one in your party uses a ${esc(tname.toLowerCase())}.</p>`;
    return `<section class="char-hero weapon-hero r${w.rank}">
      <div class="wp-art"><span class="wp-rays" aria-hidden="true"></span><span class="wp-glow" aria-hidden="true"></span>
        <img class="wp-type" src="${D.ASSET}UI_GachaTypeIcon_${{ WEAPON_SWORD_ONE_HAND: 'Sword', WEAPON_CLAYMORE: 'Claymore', WEAPON_POLE: 'Pole', WEAPON_CATALYST: 'Catalyst', WEAPON_BOW: 'Bow' }[w.type] || 'Sword'}.png" alt="" aria-hidden="true" data-onerr="remove">
        <span class="wp-dust" aria-hidden="true">${Array.from({ length: 22 }, () => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--d:${(-Math.random() * 9).toFixed(2)}s;--t:${(6 + Math.random() * 6).toFixed(2)}s;--s:${(2 + Math.random() * 3).toFixed(1)}px;--w:${(Math.random() * 40 - 20).toFixed(0)}px"></i>`).join('')}</span><img class="art fade" src="${esc(art)}" alt="${esc(w.name)}" data-fallback="${esc(w.icon)}"></div>
      <div class="ch-info"><p class="meta"><span class="tag">${esc(tname)}</span>${spName ? `<span class="tag">${esc(spName)}</span>` : ''}<span class="stars" aria-label="${w.rank} stars">${stars(w.rank)}</span></p><h1>${esc(w.name)}</h1>
      <p class="wp-key"><span><b>${fmt(top.atk)}</b> base ATK</span>${top.sp ? `<span><b>${spv(top)}</b> ${esc(spName)}</span>` : ''}<small>at Lv. ${esc(lvls[lvls.length - 1] || '90/90')}</small></p>
      ${w.desc ? `<p class="lede">${esc(w.desc)}</p>` : ''}
      <div class="acts">${equip}<a class="btn sec" href="#weapons">All weapons</a></div></div>
    </section>
    <section class="page">
      <div class="two-col">
        <div class="panel"><h2>Stats by level</h2><p class="note">The level after the slash is the cap after ascending.</p>
        <div class="scroll"><table class="num"><thead><tr><th>Level</th><th>Base ATK</th>${top.sp ? `<th>${esc(spName)}</th>` : ''}</tr></thead><tbody>${rows}</tbody></table></div></div>
        <div class="panel"><h2>Passive at each refinement</h2>${w.passive ? '<p class="note">Gold labels are the bonuses the calculator applies on its own, assuming the effect is active with full stacks.</p>' : ''}${passive}
        ${ref.length ? `<p class="note">Refining costs ${ref.map((n, i) => `${fmt(n)} Mora for R${i + 2}`).join(', ')}, plus a copy of the weapon each time.</p>` : ''}</div>
      </div>
      ${phases.length ? `<div class="panel"><h2>Ascension materials</h2><div class="scroll"><table class="asc"><thead><tr><th>Phase</th><th>Materials</th><th>Mora</th></tr></thead><tbody>${ascRows}${totRow}</tbody></table></div></div>` : ''}
      <div class="panel"><h2>Who can wield it</h2><p class="note">Every ${esc(tname.toLowerCase())} user, ${users.length} in all.</p><div class="cgrid sm">${users.map(x => `<a class="ci r${x.rank}" href="#character/${x.id}" style="--el:${ELV(x.el)}"><span class="ci-art">${img(x.icon, '')}</span><span class="ci-el" title="${esc(x.el)}"></span><span class="nm">${esc(x.name)}</span></a>`).join('')}</div></div>
      ${story ? `<div class="panel"><h2>Story</h2><p class="desc story">${esc(story)}</p></div>` : ''}
    </section>`;
  }
  function weaponsList() {
    const list = L.weapons.filter(x => matches(x, 'weapon'));
    return list.length ? list.map(w => `<a class="wi wl" href="#weapon/${w.id}"><span class="pic r${w.rank}">${img(w.icon, '')}</span><span class="wn"><b>${esc(w.name)}</b><span class="wm"><span class="stars">${stars(w.rank)}</span><span>${esc(w.tname)}</span>${w.sp ? `<span>${esc(D.PNAME[w.sp])}</span>` : ''}</span></span><span class="go" aria-hidden="true">›</span></a>`).join('') : `<p class="note">No weapons match.</p>`;
  }
  function weaponsHTML() {
    return `<section class="page"><div class="sh"><div><h1>Weapons</h1><p>All ${L.weapons.length} weapons. Open one for its stats, its passive at every refinement, ascension materials and story.</p></div></div>
      ${filterBar('weapon')}<div class="wlist" id="grid">${weaponsList()}</div></section>`;
  }
  async function fillWeapon(id) {
    const box = document.getElementById('wd-' + id); if (!box || box.dataset.done) return;
    try {
      const w = WP[id] || (WP[id] = await D.loadWeapon(id));
      const [l, p] = D.lvParse('90/90', w.maxCap); const s = D.weaponLevelStats(w, L.curves.w, l, p);
      box.innerHTML = `<p class="fin">At Lv. ${l}: base ATK ${fmt(s.atk)}${s.sp ? ` · ${esc(D.PNAME[s.sp])} ${D.FLAT.has(s.sp) ? fmt(s.spv) : pct(s.spv)}` : ''}</p>${w.passive ? [1, 2, 3, 4, 5].map(r => `<p class="ptxt"><b>R${r} · ${esc(w.passive.name)}</b> ${esc(w.passive.text(r))}</p>`).join('') : '<p class="note">No passive.</p>'}`;
      box.dataset.done = '1';
    } catch (e) { box.textContent = "Couldn't load this weapon."; }
  }
  function setsList() {
    const list = L.sets.filter(x => matches(x, 'set'));
    return list.length ? list.map(s => `<article class="setc" id="set-${s.id}"><div class="setp">${(s.two ? ['flower', 'plume', 'sands', 'goblet', 'circlet'] : ['circlet']).map(p => `<span class="pic r${s.rarity}" title="${p[0].toUpperCase() + p.slice(1)}">${img(pieceIcon(s, p), '')}</span>`).join('')}</div><div><h3>${esc(s.name)} <small>up to ${s.rarity}★</small></h3>${s.two ? `<p><b>2-piece</b> ${esc(s.two)}</p><p><b>4-piece</b> ${esc(s.four)}</p>` : `<p><b>1-piece</b> ${esc(s.one)}</p>`}</div></article>`).join('') : `<p class="note">No sets match.</p>`;
  }
  function setsHTML() {
    return `<section class="page"><div class="sh"><div><h1>Artifact sets</h1><p>All ${L.sets.length} sets with photos of every piece and their 2-piece and 4-piece effects.</p></div></div>${filterBar('set')}<div class="slist" id="grid">${setsList()}</div></section>`;
  }
  // ---------- dictionary (words in js/dictionary.js) ----------
  const EMB = { Anemo: 'Wind', Geo: 'Rock', Electro: 'Electric', Dendro: 'Grass', Hydro: 'Water', Pyro: 'Fire', Cryo: 'Ice' };
  const bare = n => n.replace(/["“”]/g, '');
  function termPic(x) {
    const p = x.pic || {};
    if (p.el) return `<span class="tp els">${p.el.map(e => `<span style="--el:${ELV(e)}">${img(`${D.ASSET}UI_Buff_Element_${EMB[e]}.png`, '')}</span>`).join('')}</span>`;
    const hit = p.ch ? L.chars.find(c => c.name === p.ch) : p.w ? L.weapons.find(w => bare(w.name) === p.w) : p.set ? L.sets.find(s => s.name === p.set) : null;
    if (!hit) return '<span class="tp"><span class="pic empty"></span></span>';
    return `<span class="tp"><span class="pic r${hit.rank || hit.rarity}" title="${esc(hit.name)}">${img(p.pc ? pieceIcon(hit, p.pc) : hit.icon, '')}</span></span>`;
  }
  const termHTML = x => `<article class="term" id="word-${x.id}">${termPic(x)}<div><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></div></article>`;
  let dcat = '';
  function dictList() {
    const found = GT.find(filt.q).filter(x => !dcat || x.g === dcat);
    if (!found.length) return '<p class="note">No words match. Try a shorter one, such as "crit".</p>';
    if (filt.q.trim()) return `<div class="tgrid">${found.map(termHTML).join('')}</div>`;
    return GT.GROUPS.map(([k, n]) => { const xs = found.filter(x => x.g === k); return xs.length ? `<section class="tg"><h2>${n}</h2><div class="tgrid">${xs.map(termHTML).join('')}</div></section>` : ''; }).join('');
  }
  function dictHTML() {
    return `<section class="page"><div class="sh"><div><h1>Dictionary</h1><p>${GT.T.length} words Genshin players use, in plain English.</p></div></div>
      <div class="filters"><label class="f search"><span>Search</span><input id="fq" type="search" value="${esc(filt.q)}" placeholder="A word, such as ER or vape" autocomplete="off"></label><div class="chips">${GT.GROUPS.map(([k, n]) => `<button type="button" class="chip${dcat === k ? ' on' : ''}" aria-pressed="${dcat === k}" data-dcat="${k}">${n}</button>`).join('')}</div></div><div id="grid">${dictList()}</div></section>`;
  }
  function openWords(k) {
    const d = $('#words'); d.innerHTML = `<div class="pk"><div class="pkh"><h2 id="wordsh">What these words mean</h2><button type="button" data-wclose>Close</button></div><div class="tgrid">${GT.HELP[k].map(id => termHTML(GT.T.find(x => x.id === id))).join('').replace(/ id="word-[^"]+"/g, '')}</div><p class="note"><a href="#dictionary" data-wclose>Open the whole dictionary</a></p></div>`;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  const shut = d => { if (d.close) d.close(); else d.removeAttribute('open'); };
  // Search everything from the top bar: pages, characters, weapons, sets and words.
  function findHTML(q) {
    q = q.trim().toLowerCase();
    const row = (href, pic, t, sub) => `<a class="fr" href="${href}">${pic}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span></a>`;
    const pic = x => `<span class="pic r${x.rank || x.rarity}">${img(x.icon, '')}</span>`;
    const by = (list, n) => list.map(x => { const t = bare(x.name).toLowerCase(); return [t.startsWith(q) ? 0 : t.split(/[\s-]+/).some(w => w.startsWith(q)) ? 1 : t.includes(q) ? 2 : 9, x]; }).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
    if (!L) return '<p class="note">Still loading. Try again in a moment.</p>';
    const groups = q ? [
      ['Characters', by(L.chars, 6).map(c => row('#character/' + c.id, pic(c), c.name, `${c.el}, ${c.wname}`))],
      ['Weapons', by(L.weapons, 5).map(w => row('#weapon/' + w.id, pic(w), w.name, `${w.rank}★ ${w.tname}`))],
      ['Artifact sets', by(L.sets, 5).map(s => row('#artifacts/' + s.id, pic(s), s.name, s.two || s.one))],
      ['Dictionary', GT.find(q).slice(0, 5).map(x => row('#dictionary/' + x.id, termPic(x), x.t, x.d))]
    ] : [['Newest characters', L.chars.filter(plain).slice(0, 6).map(c => row('#character/' + c.id, pic(c), c.name, `${c.el}, ${c.wname}`))]];
    return groups.filter(g => g[1].length).map(([n, r]) => `<section><h3>${n}</h3>${r.join('')}</section>`).join('') || '<p class="note">Nothing matches. Check the spelling, or try part of the name.</p>';
  }
  function openFind() {
    const d = $('#find'); if (d.open) return; toggleMenu(false);
    d.innerHTML = `<div class="fd"><div class="fdh"><label class="vh" for="findq">Search the site</label><input id="findq" type="search" placeholder="Search characters, weapons, artifacts and words" autocomplete="off"><button type="button" data-wclose>Close</button></div><div id="findr">${findHTML('')}</div></div>`;
    if (d.showModal) d.showModal(); else d.setAttribute('open', ''); $('#findq').focus();
  }
  function toggleMenu(on) { const h = $('.top'), b = $('#menub'); h.classList.toggle('open', on); b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', on ? 'Close the menu' : 'Open the menu'); }
  // How many characters are in the team, next to Calculator in the top bar.
  function navTeam() { const n = $('#navteam'); if (!n || !S) return; const k = S.team.filter(m => m.aid).length; n.hidden = !k; n.innerHTML = `${k}<span class="vh"> in your team</span>`; }
  function aboutHTML() { return $('#about-tpl').innerHTML; }

  // ---------- landing page ----------
  const splashOf = c => c.icon.replace('UI_AvatarIcon_', 'UI_Gacha_AvatarImg_');
  const plain = c => !String(c.id).includes('-');
  // ---------- official videos and endgame guides ----------
  // Trailers are embedded from the official Genshin Impact YouTube channel (never downloaded or re-hosted).
  // Update these lists each version; IDs were checked against YouTube's oEmbed for the channel name.
  const YT = {
    hero: 'v-8PXQzDsRg',                                  // Version 7.3 "The World She Loves" trailer
    gallery: [
      ['v-8PXQzDsRg', 'Version 7.3 "The World She Loves" trailer'],
      ['sjFzNk_wbEM', 'Character trailer: Anastasya, "Dawnbreak"'],
      ['FKS98trxNgM', 'Character trailer: Danica, "Whirling Anchorblade"'],
      ['9OHKzmmq2e8', 'Character trailer: Mitya, "Everything\'s in Order"'],
      ['DBgFuu5Lrww', 'Character trailer: Vesna, "Spring Morning Dance"'],
      ['6gFCnMLSw-Y', 'Version 7.2 "Hour of Ruin" trailer']
    ],
    duo: [{ name: 'Zhongli', start: 24 }, { name: 'Neuvillette', start: 46 }],   // the split feature on the landing page, and the second each video starts at
    // each character's official trailer or demo, played as the intro on their page. Taken from the official channel's
    // Character Demo, Character Teaser and Snezhnaya Trailers playlists and checked with oEmbed (uploader and title).
    // Launch characters without a wide official video keep their splash art.
    chars: { Aino: 'POc2ByGpsW0', Albedo: 'A3U51KyZLxE', Alhaitham: '6XbHqN8Cs60', Aloy: 'NQBk9S1fpcw', Alyosha: 'h6fP4pv6sIo', Anastasya: 'sjFzNk_wbEM', 'Arataki Itto': 'iXeJ94AFZDw', Arlecchino: 'TnYFVP3c_bs', Baizhu: 'HtiJkMsNtHg', Bennett: 'tW8EDwoW80k', Candace: '-n5ZlOtLzKU', Charlotte: 'MDgHVVPqVmU', Chasca: 'dRbFN8hrCLs', Chevreuse: 'J7gnFCdZNmU', Chiori: 'lFlgRCLUYNY', Citlali: 'aac4tq2Y7MQ', Clorinde: 'lXcn3yr7VQ4', Collei: 'J-nGm9BmKtE', Columbina: 'WsYsNoNjbaw', Cyno: 'J9WuPBOC_S8', Dahlia: 'KKAZiyeTUQQ', Danica: 'FKS98trxNgM', Dehya: 'AKDz1h2871E', Diona: '9cti_Dwd3Hc', Dori: 'P08q5Y7r9Z4', Durin: 'MOkyO-PYAGY', Emilie: 'bSCzO5pcp0w', Escoffier: '1yMiRtdOVmM', Eula: 'Go7SeJ-yOL4', Faruzan: '0grd767X4Jg', Fischl: '3VtfVPCbNzk', Flins: 'bxya0iOjQMk', Freminet: 'mdFtOZNcj9Y', Furina: 'EN79SfbcvIE', Gaming: 'QQpPDeqUxrg', Ganyu: 'FHRXP8ceeBU', Gorou: 'O9Z96Mg-pk0', 'Hu Tao': 'qrH9vMZBwAk', Iansan: 'e1F-tQKeuOw', Ifa: 'sQrF4WV942k', Illuga: 'qoF5VjO0_iE', Ineffa: 's-n9weZtcN0', Jahoda: '5nQUNbAvCGE', Kachina: 'uKr_9h79yf0', 'Kaedehara Kazuha': 'zif0Lmhrivc', Kaeya: 'M2blSYJ6hrE', 'Kamisato Ayaka': '5RCsr1Y8UZA', 'Kamisato Ayato': 'KxMs7IsSTgs', Kaveh: 'MciOgsEOHZM', Keqing: 'rPLh5QAedUE', Kinich: 'dz0w5JRG3jY', Kirara: 'hkUFz8n4rUU', Klee: 'C_duDk5e8yU', 'Kujou Sara': 'RPAoXtU5Kgg', 'Kuki Shinobu': '13fviLTc0Aw', 'Lan Yan': '4pvAszQHJvc', Lauma: 'CpWtxWvbOK0', Layla: 'mXFg0bsuvcs', Linnea: 'G3VvCIa-jB0', Lohen: 'PYA-iyy2fxA', Lynette: '0b_9wOmgiIA', Lyney: 'InFM4OvLbxk', Mavuika: 'fd5vxULcZYw', Mika: 'U8EWojkDwPc', Mitya: '9OHKzmmq2e8', Mona: 'QUioSVENXcI', Mualani: 'lmZvYv-pQVk', Nahida: 'dpZhGzZ3hNc', Navia: 'o1EEvbQXe6Y', Nefer: 'jcFd1qbRg_I', Neuvillette: 'v2QSNQXRSkE', Nicole: '-8JSKIEGYyo', Nilou: 'P5DeAD_uXE0', Odette: 'eMBXOgXC48M', Ororon: 'cLhXZ_CYuVg', Prune: 'ZtW1XtqT4nw', Qiqi: '_ndVJlqBYLY', 'Raiden Shogun': 'mvrW4aKwAXw', Rosaria: 'KJwOW1zS8UM', Sandrone: 'x4YPOr0fGYo', 'Sangonomiya Kokomi': 'fVf0RB3nvOU', Sayu: 'PXp8qKZeHeY', Sethos: 'XmmoxwtnERU', Shenhe: 'piiSGbsxMRQ', 'Shikanoin Heizou': 'mp-u0LmUikU', Sigewinne: '_QusNJbJK7I', Skirk: 'IWa3Xvn2MhQ', Thoma: 'HPoeE5PRWTw', Tighnari: 'oSSCRUmaquo', Valeriy: 'vtOodOYxzp0', Varesa: 'vgdhWQ5aL0s', Varka: '_Q-i5CA0ogM', Venti: 'TSsWsCdiiPI', Vesna: 'DBgFuu5Lrww', Vodyanitsa: '8Ty-Btue6OI', Wanderer: 'NHEE_-87mNE', Wriothesley: 'kdQOis0VRoo', Xiangling: 'TvqGRUWm8qE', Xianyun: '4vlTklgTWaQ', Xiao: 'sjozpa9DsZU', Xilonen: '5KxK37KN7Hk', Xinyan: 'MXSgda3ySTg', 'Yae Miko': '4yFiBhNIWYo', Yanfei: 'y43rmAQ-l_M', Yaoyao: 'JTVQdw8jDp0', Yelan: 'MDpYYzMvnHI', Yoimiya: 'dn8etqEPtFg', 'Yumemizuki Mizuki': 'Qsu1tKL16Do', 'Yun Jin': 'YxIa114Od84', Zhongli: '4oBpaBEMBIM', Zibai: '6iE9Gwiuz3E' }
  };
  // Community guides for the endgame modes, shown in the footer. "Newest" opens YouTube sorted by upload date.
  const ENDGAME = [
    { title: 'Spiral Abyss', q: 'genshin impact spiral abyss guide', vids: [['3iXlSzOjAhg', 'How to beat the 7.3 Spiral Abyss, F2P guide', 'Mr. Mondstadt'], ['8wDAPVY8QvA', '7.2 Spiral Abyss guide', 'Watchful']] },
    { title: 'Stygian Onslaught', q: 'genshin impact stygian onslaught', vids: [['CAoqzr9gxeU', '7.2 Dire Stygian Onslaught', 'Mayaona'], ['tmjCi0NRQPk', 'C0R1 Dire, 7.2 Stygian Onslaught', 'San']] }
  ];
  const ytThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const ytEmbed = (id, bg, start) => `https://www.youtube-nocookie.com/embed/${id}?` + (bg
    ? `autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&disablekb=1&fs=0&iv_load_policy=3&modestbranding=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}${start ? `&start=${start}` : ''}`
    : 'autoplay=1&rel=0&modestbranding=1&playsinline=1');
  // A muted background video, shown only once YouTube reports it's playing (plus a moment for its title overlay to
  // clear), so a blocked or slow video never covers what's underneath.
  const bgVideo = (id, cls, start) => `<div class="ytwrap ${cls}" aria-hidden="true"><iframe class="ytbg" src="${ytEmbed(id, true, start)}" title="" tabindex="-1" allow="autoplay; encrypted-media"></iframe></div>`;
  addEventListener('message', e => {
    if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(e.origin)) return;
    let d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (er) { return; }
    const st = d && (d.event === 'onStateChange' ? d.info : d.info && d.info.playerState);
    if (st !== 1) return;
    document.querySelectorAll('iframe.ytbg').forEach(f => { const w = f.closest('.ytwrap'); if (f.contentWindow === e.source && w && !w.dataset.t) w.dataset.t = setTimeout(() => w.classList.add('playing'), 2600); });
  });
  const ytListen = f => { const ping = () => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (er) { /* not ready */ } }; f.addEventListener('load', () => { ping(); setTimeout(ping, 700); setTimeout(ping, 2000); }); };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) (n.matches('iframe.ytbg') ? [n] : n.querySelectorAll('iframe.ytbg')).forEach(ytListen); }))).observe(document.documentElement, { childList: true, subtree: true });
  const vidCard = (id, title, by) => `<button type="button" class="vcard" data-yt="${esc(id)}" data-ytt="${esc(title)}"><span class="vthumb"><img class="fade" src="${ytThumb(id)}" alt="" loading="lazy" decoding="async"><span class="vplay" aria-hidden="true"></span></span><span class="vt"><b>${esc(title)}</b>${by ? `<small>${esc(by)}</small>` : ''}</span></button>`;
  const quietVideo = () => calm() || (navigator.connection && navigator.connection.saveData);
  function openVideo(id, title) {
    const d = $('#vbox'), f = $('#vframe'); if (!d || !f) { window.open('https://www.youtube.com/watch?v=' + id, '_blank', 'noopener'); return; }
    f.innerHTML = `<iframe src="${ytEmbed(id)}" title="${esc(title || 'Video')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    $('#vtitle').textContent = title || '';
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
  function closeVideo() { const d = $('#vbox'); if (!d) return; $('#vframe').innerHTML = ''; if (d.close && d.open) d.close(); else d.removeAttribute('open'); }
  function endgameHTML() {
    return `<h2>Endgame guides</h2><p class="note">Community videos for the current cycle. Open the newest for this week's lineup.</p>
      <div class="eg">${ENDGAME.map(g => `<div class="egc"><div class="sh"><h3>${esc(g.title)}</h3><a class="btn sec sm" href="https://www.youtube.com/results?search_query=${encodeURIComponent(g.q)}&sp=CAI%253D" target="_blank" rel="noopener">Newest on YouTube</a></div>
        <div class="vrow">${g.vids.map(v => vidCard(v[0], v[1], v[2])).join('')}</div></div>`).join('')}</div>`;
  }

  // Two characters side by side on the landing page, each with their official video playing muted behind them.
  function duoHTML() {
    const cs = L ? YT.duo.map(d => L.chars.find(c => c.name === d.name)).filter(c => c && YT.chars[c.name]) : [];
    if (cs.length !== 2) return '';
    return `<section class="duo" aria-label="${esc(cs[0].name)} and ${esc(cs[1].name)}"><div class="duo-in">${cs.map((c, i) => `<div class="duo-p ${i ? 'b' : 'a'}" style="--el:${ELV(c.el)}"><div class="duo-art" data-duo="${esc(YT.chars[c.name])}" data-start="${YT.duo[i].start}">${img(splashOf(c), '')}</div></div>`).join('')}
      <span class="duo-seam" aria-hidden="true" style="--ea:${ELV(cs[0].el)};--eb:${ELV(cs[1].el)}"></span></div>
      ${cs.map((c, i) => `<div class="duo-t ${i ? 'b' : 'a'}" style="--el:${ELV(c.el)}"><span class="tag el"><span class="dot"></span>${esc(c.el)}</span><h2>${esc(c.name)}</h2>
        <p class="duo-n" data-solo="${esc(c.id)}" hidden><b>0</b> DPS alone, with a usual build</p>
        <div class="acts"><button type="button" class="pri" data-a="addteam" data-id="${esc(c.id)}">Add to my team</button><button type="button" class="sec" data-yt="${esc(YT.chars[c.name])}" data-ytt="${esc(c.name)}: official character video">Watch with sound</button></div></div>`).join('')}</section>`;
  }
  // The videos load when the feature comes into view and stop when it leaves, so they never play unseen.
  const duoWatch = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => {
    const box = e.target, v = box.querySelector('.ytwrap');
    if (e.isIntersecting && !v && !quietVideo()) box.insertAdjacentHTML('beforeend', bgVideo(box.dataset.duo, 'duo-video', +box.dataset.start));
    else if (!e.isIntersecting && v) v.remove();
  }), { threshold: 0.15 }) : null;
  // One character's DPS alone with a usual build, worked out by the calculator without touching the team on screen.
  async function soloDps(id) {
    const s = norm({ team: [{ aid: id }] }), m = s.team[0]; await ensure(m);
    if (!await usualBuild(m, [])) return 0;
    const r = await evalTeam(s); return r ? r.dps : 0;
  }
  const soloWatch = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return; soloWatch.unobserve(e.target);
    for (const p of e.target.querySelectorAll('[data-solo]')) { const n = await soloDps(p.dataset.solo).catch(() => 0); if (n > 0) { p.hidden = false; tween(p.querySelector('b'), n); } }
  }), { rootMargin: '200px' }) : null;
  // The 3D stone and water around the pair (js/duo3d.js) is a finishing touch: the section works the same without it.
  function startDuo3D(n = 0) {
    const d = $('.duo'); if (!d || view !== 'home') return;
    if ($('#loader') || (!window.Duo3D && n < 40)) { setTimeout(startDuo3D, 250, $('#loader') ? n : n + 1); return; }
    if (window.Duo3D) Duo3D.start(d);
  }
  const startDuo = () => { if ($('.duo')) { if (soloWatch) { soloWatch.disconnect(); soloWatch.observe($('.duo')); } startDuo3D(); } if (duoWatch) { duoWatch.disconnect(); document.querySelectorAll('[data-duo]').forEach(b => duoWatch.observe(b)); } };

  function homeHTML() {
    const feat = L ? L.chars.filter(c => c.rank === 5 && plain(c)).slice(0, 6) : [];
    const newest = L ? L.chars.filter(plain).slice(0, 8) : [];
    // Sparks that drift up around the featured character, in their element colour.
    const sparks = Array.from({ length: 18 }, (_, k) => `<i class="pt" style="--x:${(k * 37) % 100}%;--s:${4 + (k * 7) % 7}px;--t:${5 + (k * 3) % 6}s;--dl:${-((k * 1.7) % 6).toFixed(1)}s"></i>`).join('');
    const stage = feat.length ? `<div class="sparks" aria-hidden="true">${sparks}</div>` + feat.map((c, i) => `<figure class="slide${i === 0 ? ' on' : ''}" style="--el:${ELV(c.el)}" aria-hidden="${i !== 0}">
        <span class="aura" aria-hidden="true"></span>
        <span class="float"><img class="fade" src="${esc(splashOf(c))}" alt="${esc(c.name)}" decoding="async"${i ? ' loading="lazy"' : ''} data-onerr="hide"></span>
        <figcaption><span class="tag el"><span class="dot"></span>${esc(c.el)}</span><b>${esc(c.name)}</b><a href="#character/${esc(c.id)}">See talents</a></figcaption>
      </figure>`).join('') + `<div class="sdots">${feat.map((c, i) => `<button type="button" class="sdot${i === 0 ? ' on' : ''}" data-show="${i}" aria-label="Show ${esc(c.name)}"></button>`).join('')}</div>`
      : '<div class="slide on skel"></div>';
    return `
<section class="home-hero">
  <div class="h3d" id="h3d" aria-hidden="true"></div>
  <div class="hh-txt">
    <h1 aria-label="See how hard your team really hits.">${'See how hard your team really hits.'.split(' ').map((w, i) => `<span class="w" aria-hidden="true" style="--d:${i}">${w}</span>`).join(' ')}</h1>
    <p class="lede">Pick your characters and get a DPS estimate right away. Match their levels, weapons and artifacts to your game, and the number follows.</p>
    <div class="acts"><a class="btn pri" href="#calc">Build your team</a><a class="btn sec" href="#characters">Browse characters</a></div>
    <p class="hint">${L ? `${L.chars.length} characters, ${L.weapons.length} weapons and ${L.sets.length} artifact sets, loaded live, so new releases show up on their own.` : 'Loading characters, weapons and artifacts…'}</p>
  </div>
  <div class="stage" id="stage" aria-label="Newest five-star characters" style="--el:${feat[0] ? ELV(feat[0].el) : 'var(--gold)'}">${stage}</div>
</section>
<section class="home-sec reveal" id="yourteam" hidden></section>
${duoHTML()}
<section class="home-sec reveal">
  <h2>Three steps</h2>
  <ol class="steps">
    <li><b>Pick your team</b><span>Choose up to four characters. Each one arrives ready to go, so you see a number straight away.</span></li>
    <li><b>Match your game</b><span>Set each character's level, weapon and artifacts. That's all you need to fill in.</span></li>
    <li><b>Read your DPS</b><span>Team buffs and attacks are worked out for you, and the number updates with every change.</span></li>
  </ol>
</section>
<section class="home-sec reveal">
  <div class="sh"><h2>Watch the latest from Teyvat</h2><a class="btn sec" href="https://www.youtube.com/@GenshinImpact/videos" target="_blank" rel="noopener">Official channel</a></div>
  <div class="vgrid">${YT.gallery.map(v => vidCard(v[0], v[1], 'Genshin Impact')).join('')}</div>
</section>
${newest.length ? `<section class="home-sec reveal"><div class="sh"><h2>Newest characters</h2><a class="btn sec" href="#characters">See all ${L.chars.length}</a></div>
  <div class="cgrid">${newest.map((x, k) => `<a class="ci r${x.rank}" href="#character/${x.id}" style="--el:${ELV(x.el)};--i:${k}"><span class="ci-art">${img(x.icon, '')}</span><span class="ci-el" title="${esc(x.el)}"></span><span class="nm">${esc(x.name)}</span></a>`).join('')}</div></section>` : ''}`;
  }
  // Your saved party with its DPS, worked out live from the same numbers as the calculator.
  async function fillYourTeam() {
    const box = $('#yourteam'); if (!box || !L) return;
    await ensureAll();
    if (view !== 'home') return;
    const ms = filled(); if (!ms.length) { box.hidden = true; return; }
    syncAuto();
    const A = computeAll(), time = Math.max(0.1, num(S.time, 20));
    box.innerHTML = `<div class="yt"><div class="yt-t"><h2>Your team</h2><p class="hint">The DPS updates as soon as you change anything.</p></div>
      <div class="yt-ics">${ms.map(m => { const c = charOf(m); return `<span class="pic r${c.rank}" title="${esc(c.name)}">${img(c.icon, c.name)}</span>`; }).join('')}</div>
      <p class="yt-dps"><b id="ytdps">0</b><small>team DPS</small></p>
      <a class="btn pri" href="#calc">Continue</a></div>`;
    box.hidden = false;
    tween($('#ytdps'), A.tot / time);
  }
  let showT = 0, showI = 0;
  function stopShow() { clearInterval(showT); showT = 0; }
  // The 3D meadow behind the landing page (js/home3d.js). It waits for the intro to finish, and the official trailer takes its place where 3D isn't available.
  let sceneTry = 0;
  function startScene(n = 0) {
    clearTimeout(sceneTry);
    const box = $('#h3d'); if (!box || view !== 'home') return;
    if ($('#loader') || (!window.Home3D && n < 40)) { sceneTry = setTimeout(startScene, 200, $('#loader') ? n : n + 1); return; }
    if (window.Home3D && Home3D.start(box)) { box.parentNode.classList.add('lit'); tintScene(); }
    else if (!quietVideo()) box.outerHTML = bgVideo(YT.hero, 'hh-video');
  }
  function tintScene() {
    const st = $('#stage'), k = st && st.style.getPropertyValue('--el').match(/--[\w-]+/); if (!window.Home3D || !k) return;
    const css = getComputedStyle(document.documentElement).getPropertyValue(k[0]).trim(); if (css) Home3D.tint(css);
  }
  function showSlide(i) {
    const s = [...document.querySelectorAll('#stage .slide')]; if (!s.length) return;
    showI = (i + s.length) % s.length;
    s.forEach((x, k) => { x.classList.toggle('on', k === showI); x.setAttribute('aria-hidden', k !== showI); });
    const st = $('#stage'); if (st) st.style.setProperty('--el', s[showI].style.getPropertyValue('--el'));
    document.querySelectorAll('#stage .sdot').forEach((d, k) => d.classList.toggle('on', k === showI));
    tintScene();
  }
  // Sections slide in the first time they scroll into view.
  const revealer = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealer.unobserve(e.target); } }), { threshold: 0.12 }) : null;
  function observeReveals() {
    document.querySelectorAll('.reveal:not(.in)').forEach(el => { if (revealer && !calm()) revealer.observe(el); else el.classList.add('in'); });
  }
  function startShow() {
    stopShow(); showI = 0;
    if (calm()) return;
    showT = setInterval(() => { if (!document.hidden && view === 'home') showSlide(showI + 1); }, 5200);
  }
  document.addEventListener('pointermove', e => {
    const st = e.target.closest && e.target.closest('#stage'); if (!st || calm()) return;
    const r = st.getBoundingClientRect();
    st.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
    st.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
  });
  // A change saved in another tab shows up here too.
  addEventListener('storage', e => {
    if (e.key !== STATE_KEY || !e.newValue) return;
    try { const s = norm(JSON.parse(e.newValue)); if (!s) return; S = s; rotSig = ''; } catch (er) { return; }
    if (view === 'home') fillYourTeam(); else if (view === 'calc') ensureAll().then(() => { renderCalcParts(); });
  });
  function refreshGrid() {
    const g = $('#grid'); if (!g) return;
    if (view === 'characters') g.innerHTML = charsGrid();
    if (view === 'weapons') g.innerHTML = weaponsList();
    if (view === 'artifacts') g.innerHTML = setsList();
    if (view === 'dictionary') g.innerHTML = dictList();
    document.querySelectorAll('.filters .chip').forEach(b => {
      const on = (b.dataset.fel && filt.el === b.dataset.fel) || (b.dataset.fwt && filt.wt === b.dataset.fwt) || (b.dataset.fr && filt.r === +b.dataset.fr);
      b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', !!on);
    });
  }

  // ---------- picker dialog ----------
  let pick = null;
  function openPicker(kind, i, multi, key) {
    const dlg = $('#pick');
    pick = { kind, i, multi: !!multi, first: i, key };
    Object.assign(filt, { q: '', el: '', wt: '', r: 0 });
    const m = S.team[i], c = charOf(m);
    if (kind === 'weapon' && c) filt.wt = c.weapon;
    const chips = kind === 'char'
      ? CEL.map(e => `<button type="button" class="chip" aria-pressed="false" data-fel="${e}"><span class="dot" style="--el:${ELV(e)}"></span>${e}</button>`).join('')
      : [5, 4, 3].map(r => `<button type="button" class="chip" aria-pressed="false" data-fr="${r}">${r}★</button>`).join('');
    dlg.innerHTML = `<div class="pk"><div class="pkh"><h2 id="pkt">${kind === 'char' ? (multi ? 'Pick your team' : 'Choose a character') : `Choose ${kind === 'set' ? 'an artifact set' : 'a weapon'} for ${esc(c.name)}`}</h2>${multi ? '<div class="pkteam" id="pkteam" aria-live="polite"></div>' : ''}<button type="button" class="${multi ? 'pri' : ''}" data-close>${multi ? 'Done' : 'Close'}</button></div>
      <div class="filters"><label class="f search"><span>Search</span><input id="fq" type="search" placeholder="Name" autocomplete="off"></label><div class="chips">${chips}</div></div>${kind === 'set' ? `<p class="note">Best first. The percentage is how much your team's DPS would change, with the effects this character can use.</p>` : ''}
      <div class="${kind === 'char' ? 'cgrid' : kind === 'set' ? 'sgrid' : 'wgrid'}" id="pgrid"></div></div>`;
    renderPick();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    const q = $('#fq', dlg); if (q && matchMedia('(pointer:fine)').matches) q.focus();
  }
  function renderPick() {
    const g = $('#pgrid'); if (!g || !pick) return;
    const pt = $('#pkteam'); if (pt) pt.innerHTML = S.team.map(m => { const c = charOf(m); return c ? `<span class="pic sm r${c.rank}">${img(c.icon, c.name)}</span>` : '<span class="pic sm empty"></span>'; }).join('') + `<span class="vh">${filled().length} of 4 picked</span>`;
    if (pick.kind === 'char') g.innerHTML = charsGrid(pick);
    else if (pick.kind === 'set') g.innerHTML = setsPick();
    else {
      const list = L.weapons.filter(w => w.type === filt.wt && (!filt.q || w.name.toLowerCase().includes(filt.q.toLowerCase())) && (!filt.r || w.rank === filt.r));
      g.innerHTML = list.map(w => `<button type="button" class="wi-b" data-pick="${w.id}"><span class="pic r${w.rank}">${img(w.icon, '')}</span><span><b>${esc(w.name)}</b><small>${stars(w.rank)}${w.sp ? ' · ' + esc(D.PNAME[w.sp]) : ''}</small></span></button>`).join('') || '<p class="note">No weapons match.</p>';
    }
    document.querySelectorAll('#pick .chip').forEach(b => {
      const on = (b.dataset.fel && filt.el === b.dataset.fel) || (b.dataset.fwt && filt.wt === b.dataset.fwt) || (b.dataset.fr && filt.r === +b.dataset.fr);
      b.classList.toggle('on', !!on); b.setAttribute('aria-pressed', !!on);
    });
  }
  // Every set worn by this character in turn, to see what each does to the team's DPS.
  function rankSets(i, key) {
    const tot = id => trial(s => { const m = s.team[i]; m.a[key] = id; m.fx = noSetFx(m.fx); }).tot, now = computeAll().tot;
    return new Map(L.sets.filter(s => s.two).map(s => [s.id, now > 0 ? tot(s.id) / now - 1 : 0]));
  }
  const noSetFx = fx => Object.fromEntries(Object.entries(fx || {}).filter(([k]) => !k.startsWith('s-')));
  function setsPick() {
    const m = S.team[pick.i], c = charOf(m), cur = m.a[pick.key], four = pick.key === 's1' && m.a.mode === '4';
    const rank = pick.rank || (pick.rank = rankSets(pick.i, pick.key)), q = filt.q.toLowerCase();
    const list = L.sets.filter(s => s.two && (!q || (s.name + ' ' + s.two + ' ' + s.four).toLowerCase().includes(q)) && (!filt.r || s.rarity === filt.r)).sort((a, b) => rank.get(b.id) - rank.get(a.id) || b.rarity - a.rarity);
    const diff = s => { if (s.id === cur) return '<em class="on">Wearing</em>'; const d = rank.get(s.id) * 100; return `<em class="${d >= 0.05 ? 'up' : d <= -0.05 ? 'down' : ''}">${d >= 0.05 ? '+' : d <= -0.05 ? '−' : ''}${Math.abs(d).toFixed(1)}%</em>`; };
    return list.map(s => `<button type="button" class="sp" data-pick="${s.id}"${s.id === cur ? ' aria-current="true"' : ''}><span class="pic r${s.rarity}">${img(s.icon, '')}</span><span class="sp-t"><span class="sp-n"><b>${esc(s.name)}</b>${diff(s)}</span><span><b>2</b> ${esc(s.two)}</span>${four ? `<span><b>4</b> ${esc(s.four)}</span>${setNeeds(s.name, m, c) ? `<span class="miss">Not counted: ${esc(setNeeds(s.name, m, c))}.</span>` : ''}` : ''}</span></button>`).join('')
      + (cur && !q ? '<button type="button" class="sp none" data-pick="none"><span class="pic empty" aria-hidden="true"></span><span class="sp-t"><b>No set</b><span>Five pieces that don\'t match</span></span></button>' : '') || '<p class="note">No sets match.</p>';
  }
  function closePicker() { const d = $('#pick'); if (d.close) d.close(); else d.removeAttribute('open'); pick = null; }
  async function choose(id) {
    if (!pick || pick.busy) return;
    const p = pick, { kind, i } = p;
    if (kind === 'char' && p.multi) {
      p.busy = true; const g = $('#pgrid'); if (g) g.classList.add('busy');
      await setChar(i, id);
      S.sel = p.first; p.busy = false; if (g) g.classList.remove('busy');
      renderCalcParts(); commit();
      if (pick !== p) return;
      const next = S.team.findIndex(m => !m.aid);
      if (next < 0) { closePicker(); return; }
      p.i = next; filt.q = ''; const q = $('#fq'); if (q) q.value = ''; renderPick();
      return;
    }
    closePicker();
    const m = S.team[i];
    if (kind === 'set') {
      m.a[p.key] = id === 'none' ? '' : id; m.fx = noSetFx(m.fx); if (!m.a.s1) { m.a.s1 = m.a.s2; m.a.s2 = ''; m.a.mode = '4'; }
      renderCalcParts(); commit();
      const t = document.querySelector(`[data-a="picks"][data-k="${p.key}"]`) || document.querySelector('[data-a="picks"]'); if (t) t.focus({ preventScroll: true });
      return;
    }
    if (kind === 'char') await setChar(i, id);
    else { m.w.id = id; m.w.r = GW.refine(L.weapons.find(w => w.id === id) || { rank: 5 }); m.fx = Object.fromEntries(Object.entries(m.fx || {}).filter(([k]) => !k.startsWith('w-'))); await ensure(m); const w = WP[id]; if (w) m.w.lv = w.maxCap < 90 ? `${w.maxCap}/${w.maxCap}` : '90/90'; }
    renderCalcParts(); commit();
    const t = document.querySelector(kind === 'weapon' ? '.wpick' : `.pcard[data-slot="${i}"]`); if (t) t.focus({ preventScroll: true });
  }
  // Gives a freshly picked character the build most people use. rs: the team's resonances.
  async function usualBuild(m, rs) {
    const c = charOf(m); if (!c) return null;
    // A usual build to start from: main stats and set from the rotation table, and a 4★ weapon with the stat they want.
    const r = GR.get(c.name) || {}, [sands, goblet, circlet] = String(r.b || '').split(',');
    const four = L.weapons.filter(w => w.type === c.weapon && w.rank === 4), want = sands === 'er' ? 'er' : circlet === 'em' ? 'em' : 'cr';
    const w = (want !== 'em' && four.find(x => GW.isPick(x, GW.pick(c)))) || four.find(x => x.sp === want) || four.find(x => x.sp === 'cr') || four[0] || L.weapons.find(x => x.type === c.weapon);
    if (w) { m.w.id = w.id; m.w.r = GW.refine(w); await ensure(m); }
    if (c.rank === 4) m.con = 6; // 4★ characters usually end up at C6, and it changes them a lot
    m.a.sands = sands || { hp: 'hpP', def: 'defP', em: 'em' }[scaleOf(c)] || 'atkP'; // the stat their talents use
    if (goblet) m.a.goblet = goblet;
    if (circlet) m.a.circlet = circlet;
    const set = L.sets.find(s => s.name === r.set); if (set) { m.a.s1 = set.id; m.a.mode = '4'; }
    m.inf = infuses(c);
    // CRIT Rate above 100% is wasted, so start with whichever circlet does more damage.
    if (m.a.circlet === 'cr') {
      const val = k => { m.a.circlet = k; const s = memberStats(m, rs); return s ? Math.min(1, s.st.cr) * s.st.cd : 0; };
      m.a.circlet = val('cd') > val('cr') ? 'cd' : 'cr';
      const s = memberStats(m, rs), alt = s && s.st.cr > 1 && (four.find(x => x.sp === 'cd') || four.find(x => x.sp === 'atkP'));
      if (alt) { m.w.id = alt.id; m.w.r = GW.refine(alt); await ensure(m); }
    }
    return c;
  }
  async function setChar(i, id) {
    const m = S.team[i], old = m.aid;
    if (old === id) return;
    const removed = S.hits.filter(h => h.c === m.id && h.src).length;
    S.hits = S.hits.filter(h => !(h.c === m.id && h.src));
    Object.assign(m, MEMBER(i), { aid: id });
    S.sel = i; summoned.add(i);
    await ensure(m);
    const c = await usualBuild(m, reso());
    if (S.rot === 'custom' && c) say(`${c.name} has no hits in your own rotation yet. Add some under Advanced, or switch it to Worked out for me.`);
    else if (removed) say(`Removed ${removed} rotation rows from the previous character. Undo brings them back.`);
  }

  // ---------- router ----------
  const NAV = ['home', 'calc', 'characters', 'weapons', 'artifacts', 'dictionary', 'about'];
  let introDone = false;
  async function render() {
    const v = $('#view');
    const nav = () => {
      document.body.dataset.view = view;
      document.querySelectorAll('.nav a').forEach(a => { if (a.getAttribute('href') === '#' + (view === 'character' ? 'characters' : view === 'weapon' ? 'weapons' : view)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    };
    stopShow(); if (window.Home3D) Home3D.stop(); if (window.Duo3D) Duo3D.stop();
    if (view === 'home') {
      await swap(() => { nav(); v.innerHTML = homeHTML(); });
      document.title = 'Genshin DPS Calculator';
      startScene(); startShow(); observeReveals(); startDuo(); fillYourTeam(); return;
    }
    if (view === 'about') { await swap(() => { nav(); v.innerHTML = aboutHTML(); }); document.title = 'How it works · Genshin DPS Calculator'; return; }
    if (!L) { nav(); v.innerHTML = loadingHTML(); return; }
    if (view === 'calc') {
      await swap(() => {
        nav(); lastSel = -1; v.innerHTML = calcHTML();
        if (!introDone && !calm()) { const a = $('.app'); a.classList.add('intro'); setTimeout(() => a.classList.remove('intro'), 2400); }
        introDone = true; renderCalcParts();
      });
      document.title = 'Genshin DPS Calculator'; return;
    }
    if (view === 'characters') { await swap(() => { nav(); v.innerHTML = charsHTML(); }); document.title = 'Characters · Genshin DPS Calculator'; return; }
    if (view === 'weapons') { await swap(() => { nav(); v.innerHTML = weaponsHTML(); }); document.title = 'Weapons · Genshin DPS Calculator'; return; }
    if (view === 'artifacts') { await swap(() => { nav(); v.innerHTML = setsHTML(); }); document.title = 'Artifact sets · Genshin DPS Calculator'; return; }
    if (view === 'dictionary') { await swap(() => { nav(); v.innerHTML = dictHTML(); }); document.title = 'Dictionary · Genshin DPS Calculator'; return; }
    if (view === 'character') {
      nav();
      if (!CH[arg]) v.innerHTML = loadingHTML('Opening character');
      const html = await charPage(arg);
      if (view === 'character') { await swap(() => { v.innerHTML = html; }); const c = CH[arg]; document.title = `${c ? c.name : 'Character'} · Genshin DPS Calculator`; }
    }
    if (view === 'weapon') {
      nav();
      const want = arg;
      if (!WP[arg]) v.innerHTML = loadingHTML('Opening weapon');
      const html = await weaponPage(arg);
      if (view === 'weapon' && arg === want) { await swap(() => { v.innerHTML = html; }); const w = WP[arg]; document.title = `${w ? w.name : 'Weapon'} · Genshin DPS Calculator`; }
    }
  }
  function loadingHTML(t) {
    return `<section class="loading"><div class="lineup ghostline" aria-hidden="true">${'<span class="pcard skel"></span>'.repeat(4)}</div><p class="note" id="loadmsg" role="status">${esc(t || 'Loading characters, weapons and artifacts from Project Amber')}…</p></section>`;
  }
  async function onRoute() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('build=')) { await importCode(h.slice(6)); history.replaceState(null, '', location.pathname + location.search + '#calc'); view = 'calc'; await render(); return; }
    const [v, a] = h.split('/');
    view = (v === 'character' || v === 'weapon') && a ? v : NAV.includes(v) ? v : 'home';
    arg = a || ''; dcat = ''; toggleMenu(false); ['#find', '#words'].forEach(s => { const d = $(s); if (d && d.open) shut(d); });
    Object.assign(filt, { q: '', el: '', wt: '', r: 0 });
    await render();
    if (h) window.scrollTo(0, 0);
    const at = arg && (view === 'artifacts' || view === 'dictionary') && document.getElementById((view === 'artifacts' ? 'set-' : 'word-') + arg);
    if (at) { at.scrollIntoView({ block: 'center', behavior: 'instant' }); at.classList.add('hit'); }
  }

  // ---------- share ----------
  const b64 = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(s); return Uint8Array.from(bin, c => c.charCodeAt(0)); };
  async function encode(obj) {
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (window.CompressionStream) {
      try { const buf = await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer(); return 'z' + b64(new Uint8Array(buf)); } catch (e) { /* fall through */ }
    }
    return 'j' + b64(raw);
  }
  async function decode(code) {
    const k = code[0], bytes = unb64(code.slice(1));
    if (k === 'z') { const buf = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); return JSON.parse(new TextDecoder().decode(buf)); }
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  async function importCode(code) {
    try { const s = norm(await decode(code)); if (!s) throw new Error('bad'); S = s; fromLink = true; await ensureAll(); commit(); say('Loaded the shared build. Undo goes back to yours.'); }
    catch (e) { say("That share link doesn't hold a build."); }
  }
  async function copyText(t, okMsg) {
    const ta = $('#imp');
    try { await navigator.clipboard.writeText(t); say(okMsg); }
    catch (e) { if (ta) { ta.value = t; ta.focus(); ta.select(); } say('Press Ctrl+C (or Cmd+C) to copy the selected text.'); }
  }

  // ---------- rotation helpers and estimate ----------
  // Element a talent hit deals, with the character's elemental infusion switch applied.
  const effEl = (m, e) => m && m.inf && e.el === 'Physical' && ['na', 'ca', 'plunge'].includes(e.cat) && charOf(m) ? charOf(m).el : e.el;
  function entryHit(m, f, n) {
    const c = charOf(m), sc = D.entryScale(f.t, f.e, effLv(m, c, f.t.slot));
    const h = Object.assign(HIT(f.e.lunar ? 'lsd' : 'talent', m.id), { src: f.e.id, el: effEl(m, f.e), cat: f.e.cat, atk: sc.atk, hp: sc.hp, def: sc.def, em: sc.em, n: n == null ? 1 : n });
    if (f.e.lunar) { h.type = f.e.lunar; h.el = C.LSD[f.e.lunar].el; }
    return h;
  }
  const COMBO = { WEAPON_SWORD_ONE_HAND: 2.4, WEAPON_CLAYMORE: 3.2, WEAPON_POLE: 2.7, WEAPON_BOW: 2.6, WEAPON_CATALYST: 2.1 };
  const PHEC = ['Pyro', 'Hydro', 'Electro', 'Cryo'], XK = { atk: 'xa', hp: 'xh', def: 'xd', em: 'xe' };
  // The talent entries a rotation label points at. "N3" is hits 1 to 3 of the combo.
  function entriesOf(c, label) {
    const i = label.indexOf(':'), t = c.talents.find(x => x.slot === label.slice(0, i)), want = label.slice(i + 1); if (!t) return [];
    const nk = want.match(/^N(\d)$/), l = t.entries.map(e => ({ t, e, l: GR.norm(e.label) }));
    if (nk) return l.filter(x => { const k = x.l.match(/^(\d)-Hit(?: |$)/); return k && +k[1] <= +nk[1] && !/Plunge/i.test(x.l); });
    const f = l.find(x => x.l === want); return f ? [f] : [];
  }
  // Which side of Vaporize or Melt reacts. Usually Pyro, unless the character on the field is a Hydro or Cryo attacker built for it.
  function ampFor(el, x, fieldEl, strong) {
    const side = o => x.n[o] && fieldEl === o && strong;
    if (el === 'Pyro') return x.n.Hydro ? (side('Hydro') ? '' : 'vaporize') : x.n.Cryo ? (side('Cryo') ? '' : 'melt') : '';
    if (el === 'Hydro') return x.n.Pyro && side('Hydro') ? 'vaporize' : '';
    if (el === 'Cryo') return x.n.Pyro && !x.n.Hydro ? (side('Cryo') ? 'melt' : 'melt?') : ''; // off the field, about half as many Cryo hits find a Pyro aura
    if (el === 'Electro') return x.n.Dendro ? 'aggravate' : '';
    if (el === 'Dendro') return x.n.Electro ? 'spread' : '';
    return '';
  }
  // Builds the rotation from the table in rotations.js, scaled to the rotation length. Everyone lands their skills and
  // bursts, the character on the field attacks in the time that's left, and hits react when the team has the elements.
  function estimateHits() {
    const T = Math.max(5, num(S.time, 20)), k = T / 20, ms = filled(); if (!ms.length) return [];
    const field = fieldOf(), x = teamX(), hits = [], fr = GR.get(charOf(field).name) || {};
    const strong = [].concat(fr.all || [], fr.on || []).some(h => h[2] && h[2].v >= 0.9);
    const bb = type => GR.base(type, x.names); // Base DMG of Lunar and Stellar reactions, from the characters who unlock them
    const push = (m, [label, n, o = {}], mul) => {
      if (typeof n === 'function') n = n(x);
      if (Object.values(o).some(v => typeof v === 'function')) o = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'function' ? v(x) : v]));
      if (o.con) for (const c in o.con) if (m.con >= +c) o = { ...o, ...o.con[c] };
      if (o.when && !x[o.when] || o.min > m.con || o.max < m.con) return;
      if (o.sh) n /= [x.lc, x.lb, x.lz].filter(Boolean).length || 1; // one effect at a time, so mixed teams split them
      if (o.c) for (const c in o.c) if (m.con >= +c) n = o.c[c];
      n = Math.round(n * mul * k * 10) / 10; if (!(n > 0)) return;
      // "+Name" is an extra hit from a passive, which has no line in a talent table
      const own = label[0] === '+' ? m : null, who = own && o.field ? field : m, c = charOf(who);
      (own ? [null] : entriesOf(c, label)).forEach(f => {
        const h = f ? entryHit(m, f, n) : Object.assign(HIT('talent', who.id), { name: label.slice(1), el: c.el, cat: 'other', n, atk: 0, [o.stat || 'atk']: Array.isArray(o.pct) ? 100 * talV(m, c, o.pct) : o.pct });
        if (o.el && h.kind === 'talent') h.el = o.el;
        if (o.cat) h.cat = o.cat;
        if (o.lu) { h.kind = 'lsd'; h.type = o.lu; h.el = C.LSD[o.lu].el; }
        if (o.bm) h.bm = 100 * talV(m, c, o.bm);
        if (o.bonus) h.bonus = o.bonus; if (o.rxb) h.rxb = o.rxb; if (o.cr) h.cr = o.cr; if (o.cd) h.cd = o.cd;
        if (o.add) h[XK[o.add[0]]] = Array.isArray(o.add[1]) ? 100 * talV(m, c, o.add[1]) : o.add[1];
        if (o.fl) h.rfs = o.fl;
        if (h.kind === 'lsd') { h.bb = bb(h.type); if (h.type === 'Stellar-Conduct') h.rec = 8; }
        else if (o.v) {
          let rx = ampFor(h.el, x, charOf(field).el, strong); const half = rx === 'melt?'; if (half) rx = 'melt';
          if (rx) { h.rx = rx; const b = setRx(m, rx); if (b) h.rxb = (h.rxb || 0) + b; h.rxs = o.v * (half ? 0.5 : 1) * ((rx === 'aggravate' || rx === 'spread') && x.n.Hydro ? 0.5 : 1); }
        }
        hits.push(h);
      });
    };
    const ft = m => { const r = GR.get(charOf(m).name); return r && r.ft != null ? r.ft : 2; };
    const left = Math.max(0, 20 - ms.filter(m => m !== field).reduce((s, m) => s + ft(m), 0));
    ms.forEach(m => {
      const r = GR.get(charOf(m).name) || { all: [] };
      (r.all || []).forEach(h => push(m, h, 1));
      if (m !== field) (r.off || []).forEach(h => push(m, h, 1));
      else if (r.on) r.on.forEach(h => push(m, h, clamp(left / (r.need || 13), 0, 1)));
      else {
        const na = charOf(m).talents.find(t => t.slot === 'na'), combos = Math.floor(Math.max(0, left - ft(m)) / (COMBO[charOf(m).weapon] || 2.5));
        if (na && combos > 0) push(m, ['na:N9', combos], 1);
      }
    });
    // Weapon passives that deal their own damage.
    ms.forEach(m => {
      const w = WP[m.w.id], g = w && w.passive && GW[w.name], h = g && own(g.hit, charOf(m)); if (!h || w.type !== charOf(m).weapon) return;
      push(m, ['+' + w.name, h[0], { pct: 100 * GW.num(w.passive.text(refine(m)), h[1]), stat: h[2], cat: h[3] || 'other', el: h[3] ? charOf(m).el : 'Physical' }], 1);
    });
    // Reactions that deal their own damage.
    const n = x.n, by = l => ms.find(m => l.includes(charOf(m).el)), named = t => ms.find(m => (GR.get(charOf(m).name) || {}).tr === t);
    const trans = (m, type, c, o) => { if (m && c > 0) hits.push(Object.assign(HIT('trans', m.id), { type, name: type, n: Math.round(c * k * 10) / 10, rxb: setRx(m, type) }, o)); };
    const lsi = (type, c) => { const els = C.LSI[type].els; hits.push(Object.assign(HIT('lsi', ''), { type, n: Math.round(c * k * 10) / 10, bb: bb(type), co: Object.fromEntries(ms.filter(m => els.includes(charOf(m).el)).map(m => [m.id, { on: true, b: 0 }])) })); };
    const swirled = defEl();
    if (PHEC.some(e => n[e])) ms.filter(m => charOf(m).el === 'Anemo').forEach(m => {
      const r = GR.get(charOf(m).name) || {}, vv = has4(m, 'Viridescent Venerer');
      if (x.ss && swirled === 'Cryo') { if (!hits.some(h => h.kind === 'lsi')) { lsi('Stellar Swirl (initial)', r.sw || 4); lsi(x.names.includes('Anastasya') ? 'Stellar Swirl (Lv. 2)' : 'Stellar Swirl (Lv. 1)', 5); } }
      else trans(m, 'Swirl', (m === field && r.swOn) || r.sw || 4, { sel: swirled, name: `${swirled} Swirl`, rxb: vv ? 60 : 0 });
    });
    if (n.Dendro && n.Hydro) {
      const nilou = ms.find(m => charOf(m).name === 'Nilou'), pure = nilou && x.els === 2;
      if (n.Electro) { trans(named('Hyperbloom') || by(['Electro']), 'Hyperbloom', 14); if (x.lc) lsi('Lunar-Charged', 4.5); else trans(by(['Electro']), 'Electro-Charged', 5.5); }
      else if (n.Pyro) { trans(named('Burgeon') || by(['Pyro']), 'Burgeon', named('Burgeon') ? 10 : 3); trans(by(['Dendro']), 'Burning', 20); }
      else trans(named('Bloom') || (pure ? ms.find(m => charOf(m).el === 'Dendro') : by(['Dendro'])), 'Bloom', pure ? 16 : 11, { rxb: pure ? 300 : 0 });
    }
    if (n.Dendro && n.Pyro && !n.Hydro) trans(by(['Dendro']), 'Burning', n.Electro ? 27 : 50);
    if (n.Hydro && n.Electro && !n.Dendro) x.lc ? lsi('Lunar-Charged', n.Pyro ? 8.8 : 10) : trans(by(['Electro']), 'Electro-Charged', n.Cryo ? 4.3 : n.Pyro ? 11 : 15);
    if (n.Pyro && n.Electro) trans(by(['Electro']), 'Overloaded', n.Hydro ? 8.4 : 10.5);
    if (n.Cryo && n.Electro && !x.sc) trans(by(['Electro']), 'Superconduct', 4);
    if (x.lz) lsi('Lunar-Crystallize', 20);
    // Ocean-Hued Clam turns healing into a burst of damage every few seconds.
    ms.forEach(m => { if (has4(m, 'Ocean-Hued Clam')) trans(m, 'Sea-Dyed Foam', 4.5, { rf: 17800 }); });
    const seen = {};
    hits.forEach(h => { const q = hkey(h); seen[q] = (seen[q] || 0) + 1; if (seen[q] > 1) h.dup = seen[q]; });
    return hits;
  }
  // Key of a row in the estimated rotation, so your count and reaction changes survive rebuilds.
  const hkey = h => `${h.c}|${h.src || (h.kind + h.type + (S.rot === 'auto' && h.kind !== 'trans' ? h.name : '')).replace(/[^\w.-]/g, '')}${h.dup ? '.' + h.dup : ''}`;
  const hid = k => 'a' + [...k].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7).toString(36);
  function autoHits() {
    return estimateHits().map(h => {
      const k = hkey(h), o = S.ov[k] || {};
      h.id = hid(k);
      if (o.n != null) h.n = o.n;
      if (o.rx && h.kind === 'talent' && C.rxOpts(h.el).some(x => x[0] === o.rx)) { h.rx = o.rx; h.rxs = 1; }
      return h;
    });
  }
  let rotSig = '';
  // Rebuilds the estimated rotation. Returns true when its rows changed, so the list needs drawing again.
  function syncAuto() {
    if (S.rot !== 'auto') return false;
    const hits = autoHits();
    const sig = hits.map(h => `${h.id}:${h.n}:${h.rx}:${h.rxs}:${h.el}:${h.sel}`).join(',');
    S.hits = hits;
    if (sig === rotSig) return false;
    rotSig = sig; return true;
  }

  // ---------- stat advice ----------
  const ROLLS = [['cr', 'CRIT Rate', 3.3, '%'], ['cd', 'CRIT DMG', 6.6, '%'], ['atkP', 'ATK', 4.96, '%'], ['hpP', 'HP', 4.96, '%'], ['defP', 'DEF', 6.2, '%'], ['em', 'Elemental Mastery', 19.82, ''], ['atk', 'Flat ATK', 16.54, ''], ['hp', 'Flat HP', 253.94, ''], ['def', 'Flat DEF', 19.68, '']];
  function rollAdvice(i, base) {
    if (!(base > 0)) return [];
    return ROLLS.map(([k, n, v, u]) => {
      const t = trial(s => {
        const a = s.team[i].a;
        if (a.q !== 'custom') { a.sub = presetSubs(a.q, scaleOf(charOf(s.team[i]))); a.q = 'custom'; }
        a.sub[k] = num(a.sub[k]) + v;
      }).tot;
      return { k, n, v, u, g: t / base - 1 };
    }).sort((a, b) => b.g - a.g);
  }
  function bestMains(i) {
    const m = S.team[i], base = computeAll().tot; let best = null;
    D.MAIN.sands.forEach(s => D.MAIN.goblet.forEach(g => D.MAIN.circlet.forEach(c => {
      const t = trial(x => { const a = x.team[i].a; a.sands = s; a.goblet = g; a.circlet = c; delete a.mv.sands; delete a.mv.goblet; delete a.mv.circlet; }).tot;
      if (!best || t > best.t) best = { s, g, c, t };
    })));
    return best && { ...best, gain: base > 0 ? best.t / base - 1 : 0, same: best.s === m.a.sands && best.g === m.a.goblet && best.c === m.a.circlet };
  }

  // ---------- saved teams and comparison ----------
  const TEAMS_KEY = 'gdps:teams:v1', PIN_KEY = 'gdps:pin:v1';
  const loadTeams = () => { try { const t = JSON.parse(localStorage.getItem(TEAMS_KEY) || '[]'); return Array.isArray(t) ? t : []; } catch (e) { return []; } };
  const storeTeams = t => { try { localStorage.setItem(TEAMS_KEY, JSON.stringify(t)); return true; } catch (e) { return false; } };
  let pin = null;
  try { pin = JSON.parse(localStorage.getItem(PIN_KEY) || 'null'); } catch (e) { pin = null; }
  function teamsHTML() {
    const t = loadTeams();
    if (!t.length) return `<p class="note">No saved teams yet.</p>`;
    return t.map((x, i) => `<div class="steam"><span class="ics">${(x.s && Array.isArray(x.s.team) ? x.s.team : []).map(m => { const c = L && L.chars.find(y => y.id === m.aid); return c ? `<span class="pic sm r${c.rank}">${img(c.icon, c.name)}</span>` : ''; }).join('')}</span>
      <span class="tn"><b>${esc(x.name)}</b><small>${esc(new Date(x.t).toLocaleDateString())}</small></span>
      <span class="acts"><button type="button" data-lt="${i}">Open</button><button type="button" data-cmp="${i}" aria-label="Compare with ${esc(x.name)}">Compare</button><button type="button" data-dt="${i}" aria-label="Delete ${esc(x.name)}">Delete</button></span></div>`).join('');
  }

  // Two teams side by side. "now" is the team on screen, a number is a saved team.
  let vs = ['now', '0'];
  async function evalTeam(raw) {
    const s = norm(JSON.parse(JSON.stringify(raw || null))); if (!s || !s.team.some(m => m.aid)) return null;
    await Promise.all(s.team.map(ensure));
    const keep = S, sig = rotSig;
    try {
      S = s; if (S.rot === 'auto') S.hits = autoHits();
      const A = computeAll(), time = Math.max(1, num(S.time, 20));
      const ms = filled().map(m => ({ m, c: charOf(m), w: WP[m.w.id], dps: A.rows.reduce((a, x) => a + (x.r.per[m.id] || 0) * cnt(x.h), 0) / time }));
      return { dps: A.tot / time, time, enemy: num(S.enemy.lvl), ms };
    } finally { S = keep; rotSig = sig; }
  }
  const vsTeam = k => k === 'now' ? { name: 'Team on screen', s: S } : loadTeams()[+k];
  async function openCompare(k) {
    const n = loadTeams().length, now = S.team.some(m => m.aid);
    if (!n || (!now && n < 2)) { say(now ? 'Save this team first, then build another one to compare it with.' : 'Save two teams first, then compare them here.'); openSection('saved'); return; }
    const other = k !== '' && k !== undefined ? k : '0';
    vs = now ? ['now', other] : [other === '0' ? '1' : '0', other];
    const dlg = $('#vsd');
    dlg.innerHTML = `<div class="pk"><div class="pkh"><h2 id="vsh">Compare teams</h2><button type="button" data-vsclose>Done</button></div><div class="vs" id="vsb"></div><p class="note" id="vsn" role="status"></p></div>`;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    await drawCompare();
  }
  async function drawCompare() {
    const box = $('#vsb'), saved = loadTeams(); if (!box) return;
    const r = await Promise.all(vs.map(k => { const t = vsTeam(k); return t ? evalTeam(t.s) : null; }));
    if (!$('#vsb')) return;
    const top = Math.max(1, ...r.filter(Boolean).flatMap(x => x.ms.map(y => y.dps)));
    const opts = k => (S.team.some(m => m.aid) ? [['now', 'Team on screen']] : []).concat(saved.map((t, i) => [String(i), t.name])).map(([v, t]) => `<option value="${v}"${v === k ? ' selected' : ''}>${esc(t)}</option>`).join('');
    box.innerHTML = r.map((x, i) => {
      const o = r[1 - i], g = x && o && o.dps > 0 ? x.dps / o.dps - 1 : 0;
      return `<section class="vsc${g > 0.0005 ? ' win' : ''}" aria-label="${i ? 'Second' : 'First'} team"><label class="f"><span>${i ? 'Second' : 'First'} team</span><select data-vs="${i}">${opts(vs[i])}</select></label>
        ${x ? `<p class="big">${fmt(x.dps)}</p><p class="vsg">${Math.abs(g) < 0.0005 ? 'Same DPS' : g > 0 ? `<b>+${(g * 100).toFixed(1)}%</b> more DPS` : `${(-g * 100).toFixed(1)}% less DPS`}</p>
        <ul class="vsm">${x.ms.slice().sort((a, b) => b.dps - a.dps).map(y => `<li><span class="pic sm r${y.c.rank}">${img(y.c.icon, '')}</span><span class="vst"><span class="vsl"><b>${esc(y.c.name)}</b><b>${fmt(y.dps)}</b></span><span class="tr"><i style="width:${Math.max(1, y.dps / top * 100).toFixed(1)}%;--c:${ELV(y.c.el)}"></i></span><small>C${num(y.m.con)}${y.w ? `, ${esc(y.w.name)} R${num(y.m.w.r, 1)}` : ''}</small></span></li>`).join('')}</ul>
        ${vs[i] === 'now' ? '' : `<button type="button" class="sec" data-vsopen="${vs[i]}">Open this team</button>`}` : '<p class="note">This team is empty.</p>'}</section>`;
    }).join('');
    const [a, b] = r, d = a && b ? [a.enemy !== b.enemy ? 'enemy levels' : '', a.time !== b.time ? 'fight lengths' : ''].filter(Boolean) : [];
    $('#vsn').textContent = d.length ? `These teams use different ${d.join(' and ')}, so the comparison isn't quite like for like.` : '';
  }

  // ---------- GOOD import (Genshin Optimizer, Inventory Kamera and other scanners) ----------
  let goodFile = null; // the build file being picked from, read by js/good.js
  function openGood() {
    const free = S.team.findIndex(m => !m.aid); if (free >= 0) S.sel = free;
    const dlg = $('#pick'); pick = { kind: 'good', i: S.sel };
    dlg.innerHTML = `<div class="pk"><div class="pkh"><h2>Pick characters from your file</h2><button type="button" data-close>Done</button></div>
      <p class="note" id="goodhint"></p><div class="cgrid" id="pgrid"></div></div>`;
    renderGood();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function renderGood() {
    const g = $('#pgrid'); if (!g || !goodFile) return;
    $('#goodhint').textContent = `Tap a character to put them in slot ${S.sel + 1}. The next tap fills the next slot.${goodFile.skipped ? ` ${goodFile.skipped} ${goodFile.skipped === 1 ? 'entry' : 'entries'} in the file didn't match a character here.` : ''}`;
    const inTeam = new Set(S.team.map(m => m.aid));
    g.innerHTML = goodFile.chars.map((x, k) => `<button type="button" class="ci r${x.c.rank}" data-gpick="${k}" style="--el:${ELV(x.c.el)}"${inTeam.has(x.c.id) ? ' disabled' : ''}><span class="pic r${x.c.rank}">${img(x.c.icon, '')}<span class="dot"></span></span><span class="nm">${esc(x.c.name)}</span><small>Lv. ${esc(x.gc.level)} · C${esc(x.gc.constellation || 0)}${inTeam.has(x.c.id) ? ' · in team' : ''}</small></button>`).join('') || '<p class="note">No characters found in this file.</p>';
  }

  // Earlier versions started everyone with a sample team. If that's still what's saved, untouched, start empty instead.
  // The calculator always opens with empty slots. The team from the visit before is kept aside, one tap away.
  function lastTeam() { try { const s = norm(JSON.parse(localStorage.getItem(LAST_KEY) || 'null')); return s && s.team.some(m => m.aid) ? s : null; } catch (e) { return null; } }
  function isOldSample(s) {
    const ids = ['10000023', '10000032', '10000025', '10000043'];
    return s.team.every((m, i) => m.aid === ids[i] && m.lv === '90/90' && m.con === 0 && m.w.r === 1 && m.a.q === 'mid' && m.t.na === 9 && m.t.sk === 9 && m.t.bu === 9)
      && num(s.team[0].b.atk) === 1000 && num(s.enemy.shred.Pyro) === 40 && s.rot === 'auto' && s.time === 20;
  }
  const teamName = () => filled().map(m => charOf(m).name).join(', ').slice(0, 40) || 'My team';

  // ---------- events ----------
  function tgt(o) {
    const [t, a, b] = o.split('_');
    const m = S.team.find(x => x.id === a);
    if (t === 'm') return m;
    if (t === 'mt') return m && m.t;
    if (t === 'mw') return m && m.w;
    if (t === 'ma') return m && m.a;
    if (t === 'ms') return m && m.a.sub;
    if (t === 'mb') return m && m.b;
    if (t === 'mf') return m && (m.fx || (m.fx = {}));
    if (t === 'h') return S.hits.find(h => h.id === a);
    if (t === 'e') return S.enemy;
    if (t === 'r') return S.enemy.res;
    if (t === 's') return S.enemy.shred;
    if (t === 't') return S;
    if (t === 'R') return S.reso;
    if (t === 'q') { const d = QB.find(x => x.id === a); if (!d) return null; if (!S.qb[a]) { const q = qbState(d); S.qb[a] = { on: q.on, to: '', el: '', r: q.r }; } return S.qb[a]; }
    if (t === 'k') { const h = S.hits.find(x => x.id === a); if (!h) return null; return h.co[b] || (h.co[b] = { on: false, b: 0 }); }
    return null;
  }
  const NUMSEL = new Set(['con', 'r', 'Dendro', 'na', 'sk', 'bu']);
  // Adding or reordering rows needs a rotation of your own; the estimate keeps only count and reaction changes.
  function ensureCustom() {
    if (S.rot !== 'auto') return;
    S.rot = 'custom'; renderEst(); renderMainAtk();
    say('Switched to your own rotation, starting from the estimate.');
  }
  function apply(el) {
    const ob = tgt(el.dataset.o), k = el.dataset.k; if (!ob) return false;
    let v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? num(el.value) : el.value;
    if (el.tagName === 'SELECT' && NUMSEL.has(k)) v = num(v);
    if (ob[k] === v) return false;
    ob[k] = v; return true;
  }
  function fixHit(h) {
    const map = h.kind === 'trans' ? C.TRANS : h.kind === 'lsd' ? C.LSD : h.kind === 'lsi' ? C.LSI : null;
    if (map && !(h.type in map)) h.type = Object.keys(map)[0];
    if (h.kind === 'lsd' && h.el === 'Physical') h.el = C.LSD[h.type].el;
    if (h.kind === 'talent' && !C.rxOpts(h.el).some(x => x[0] === h.rx)) h.rx = 'none';
    if (h.kind === 'trans') { if (!['Pyro', 'Hydro', 'Electro', 'Cryo'].includes(h.sel)) h.sel = 'Hydro'; if (!C.chainOpts(h).some(x => x[0] === h.chain)) h.chain = 'none'; }
    if (h.kind === 'lsi' && !Object.values(h.co).some(k => k.on)) defaultCo(h);
    if (h.kind === 'lsi' || h.kind === 'trans') h.src = '';
  }
  function defaultCo(h) { const els = C.LSI[h.type].els; h.co = {}; S.team.forEach(m => { const c = charOf(m); if (c) h.co[m.id] = { on: els.includes(c.el), b: 0 }; }); }

  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'findq') { $('#findr').innerHTML = findHTML(el.value); return; }
    if (el.id === 'fq') { filt.q = el.value; if (pick) renderPick(); else refreshGrid(); return; }
    if (!S) return;
    if (el.id === 'sheetrx') { sheetRx[S.team[S.sel].id] = el.value; update(); return; }
    if (el.id === 'resall') {
      if (el.value.trim() === '') return;
      const v = num(el.value); ELS.forEach(x => { S.enemy.res[x] = v; const f = document.getElementById('r_-' + x); if (f) f.value = v; });
      update(); save(); return;
    }
    if (!el.dataset || !el.dataset.o) return;
    const prevQ = el.dataset.k === 'q' && el.dataset.o.startsWith('ma_') ? (tgt(el.dataset.o) || {}).q : null;
    if (!apply(el)) return;
    const [t, id] = el.dataset.o.split('_');
    if (prevQ && el.value === 'custom') {
      const m = S.team.find(x => x.id === id), c = charOf(m);
      if (m && c && prevQ !== 'custom') m.a.sub = presetSubs(prevQ, scaleOf(c));
    }
    // In the estimated rotation, remember count and reaction changes so they survive rebuilds.
    if (t === 'h' && S.rot === 'auto' && (el.dataset.k === 'n' || el.dataset.k === 'rx')) {
      const h = S.hits.find(x => x.id === id);
      if (h) { const k = hkey(h); S.ov[k] = Object.assign({}, S.ov[k], { [el.dataset.k]: h[el.dataset.k] }); syncAuto(); }
      if (el.dataset.k === 'rx') { renderHits(); renderEst(); const back = document.getElementById(el.id); if (back) back.focus({ preventScroll: true }); }
      else { const row = el.closest('.rrow'); if (row) row.classList.toggle('zero', num(el.value) === 0); }
      update(); save(); if (el.dataset.k === 'rx') commit();
      return;
    }
    if (t === 'ma' && ['sands', 'goblet', 'circlet'].includes(el.dataset.k)) { const m = S.team.find(x => x.id === id); if (m && m.a.mv) delete m.a.mv[el.dataset.k]; }
    if (t === 'm' && el.dataset.k === 'inf') {
      const m = S.team.find(x => x.id === id), c = charOf(m);
      if (c) S.hits.forEach(h => { if (h.c !== m.id || !h.src) return; const f = findEntry(c, h.src); if (f && f.e.el === 'Physical' && ['na', 'ca', 'plunge'].includes(f.e.cat)) { h.el = effEl(m, f.e); fixHit(h); } });
      renderHits(); update(); save(); commit(); return;
    }
    if (t === 'ma' && ['s1', 's2', 'mode'].includes(el.dataset.k)) {
      const m = S.team.find(x => x.id === id); m.fx = Object.fromEntries(Object.entries(m.fx || {}).filter(([k]) => !k.startsWith('s-')));
      renderQB();
    }
    if (t === 'q') { renderQB(); const back = document.getElementById(el.id); if (back) back.focus({ preventScroll: true }); update(); save(); commit(); return; }
    if ('r' in el.dataset) {
      if (t === 'h') {
        const h = S.hits.find(x => x.id === id);
        if (el.dataset.k === 'type' && h.kind === 'lsd') h.el = C.LSD[h.type].el;
        if (el.dataset.k === 'kind') { if (h.kind === 'lsd') h.el = C.LSD[h.type] ? C.LSD[h.type].el : 'Electro'; if (h.kind === 'lsi') defaultCo(h); if ((h.kind === 'talent' || h.kind === 'lsd') && !h.src && !(h.atk || h.hp || h.def || h.em)) h.atk = 100; }
        if (el.dataset.k === 'type' && h.kind === 'lsi') defaultCo(h);
        fixHit(h); renderHits();
      } else if (t === 'm' || t === 'mw' || t === 'ma') { renderBuild(); renderSlots(); renderHits(); }
      else if (t === 'R') enemyHTML();
      const back = document.getElementById(el.id); if (back) back.focus({ preventScroll: true });
    }
    update(); save();
    if ('r' in el.dataset || el.type === 'checkbox') commit();
  });
  function useGood(d) {
    const g = GOOD.parse(d, L);
    if (!g) { say("That file isn't in GOOD format."); return; }
    if (!g.chars.length) { say('No characters in that file matched characters here.'); return; }
    goodFile = g; openGood();
    say(`Found ${g.chars.length} characters. Tap the ones you want in your team.`);
  }
  document.addEventListener('change', async e => {
    if (e.target.dataset && e.target.dataset.vs !== undefined) { const i = e.target.dataset.vs; vs[i] = e.target.value; await drawCompare(); const s = document.querySelector(`[data-vs="${i}"]`); if (s) s.focus(); return; }
    const el = e.target;
    if (el.id === 'goodfile' && el.files && el.files[0]) {
      try { useGood(JSON.parse(await el.files[0].text())); } catch (er) { say("Couldn't read that file. Choose the .json file your optimizer or scanner exported."); }
      el.value = ''; return;
    }
    if (!el.dataset || !el.dataset.o || !S) return;
    if (apply(el)) update();
    const t = el.dataset.o.split('_')[0];
    if (t === 'mt') { renderHits(); update(); }
    commit();
  });
  document.addEventListener('toggle', e => {
    const d = e.target; if (!d.matches) return;
    if (d.matches('details.wi') && d.open) fillWeapon(d.dataset.wid);
    if (d.matches('details.more') && d.id) { if (d.open) openMore.add(d.id); else openMore.delete(d.id); if (d.open) update(); }
  }, true);
  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.yt) { openVideo(b.dataset.yt, b.dataset.ytt); return; }
    if (b.classList.contains('vclose')) { closeVideo(); return; }
    if (b.id === 'mretry') { checkVersion(); return; }
    if (b.id === 'upreload') { location.reload(); return; }
    if (b.id === 'updismiss') { b.closest('.upbar')?.remove(); return; }
    if ('close' in b.dataset) { closePicker(); return; }
    // the constellation buttons and talent steppers set their hidden select, which saves through the change handler
    if (b.dataset.words) { openWords(b.dataset.words); return; }
    if (b.dataset.wclose != null) { shut(b.closest('dialog')); return; }
    if (b.dataset.dcat) { dcat = dcat === b.dataset.dcat ? '' : b.dataset.dcat; $('#grid').innerHTML = dictList(); document.querySelectorAll('[data-dcat]').forEach(x => { const on = x.dataset.dcat === dcat; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.id === 'findb') { openFind(); return; }
    if (b.id === 'menub') { toggleMenu(!$('.top').classList.contains('open')); return; }
    if (b.dataset.setsel || b.dataset.step) {
      const s = document.getElementById(b.dataset.setsel || b.dataset.step); if (!s) return;
      const v = b.dataset.setsel ? b.dataset.v : String(clamp(+s.value + +b.dataset.d, 1, 10));
      if (v !== s.value) { s.value = v; s.dispatchEvent(new Event(b.dataset.ev || 'change', { bubbles: true })); if (b.dataset.ev) { const n = document.querySelector(`[data-setsel="${b.dataset.setsel}"][data-v="${v}"]`); if (n) n.focus({ preventScroll: true }); } }
      return;
    }
    if (b.dataset.pick) { await choose(b.dataset.pick); return; }
    if (b.dataset.fel !== undefined) { filt.el = filt.el === b.dataset.fel ? '' : b.dataset.fel; pick ? renderPick() : refreshGrid(); return; }
    if (b.dataset.fwt !== undefined) { filt.wt = filt.wt === b.dataset.fwt ? '' : b.dataset.fwt; pick ? renderPick() : refreshGrid(); return; }
    if (b.dataset.fr !== undefined) { filt.r = filt.r === +b.dataset.fr ? 0 : +b.dataset.fr; pick ? renderPick() : refreshGrid(); return; }
    if (b.dataset.show !== undefined) { showSlide(+b.dataset.show); startShow(); showSlide(+b.dataset.show); return; }
    if ('undo' in b.dataset) { go(hi - 1); return; }
    if ('redo' in b.dataset) { go(hi + 1); return; }
    if (!S) return;
    if (b.dataset.ctab) { showTab(b.dataset.ctab); return; }
    if (b.dataset.field) { S.field = b.dataset.field; renderMainAtk(); renderQB(); update(); commit(); const n = document.querySelector(`[data-field="${S.field}"]`); if (n) n.focus({ preventScroll: true }); return; }
    if (b.id === 'gosave') { openSection('saved'); const n = $('#tname'); if (n) n.focus({ preventScroll: true }); return; }
    if (b.dataset.a === 'addrx') { openSection('adv', 'rot'); return; }
    if (b.dataset.rot) { S.rot = b.dataset.rot; rotSig = ''; renderEst(); renderMainAtk(); update(); renderHits(); update(); commit(); return; }
    if (b.id === 'addhit') { openAddHit(); return; }
    if (b.id === 'resetov') { S.ov = {}; rotSig = ''; renderEst(); update(); commit(); say('Back to the plain estimate.'); return; }
    if (b.dataset.a === 'tocustom') { ensureCustom(); renderHits(); update(); commit(); return; }
    if (b.dataset.a === 'edit') {
      const id = b.dataset.id, d = document.getElementById('rd-' + id); if (!d) return;
      const open = d.hidden; d.hidden = !open; b.setAttribute('aria-expanded', open); b.textContent = open ? 'Close' : 'Details';
      if (open) openRows.add(id); else openRows.delete(id);
      return;
    }
    if ((b.dataset.addsrc || b.dataset.add) && pick && pick.kind === 'addhit') { ensureCustom(); closePicker(); openSection('adv', 'rot'); }
    if (b.dataset.slot !== undefined) {
      const i = +b.dataset.slot;
      if (!S.team[i].aid) { openPicker('char', i, true); return; }
      S.sel = i; save();
      document.querySelectorAll('.pcard').forEach(p => { const on = +p.dataset.slot === i; p.classList.toggle('on', on); p.setAttribute('aria-pressed', on); });
      renderBuild(); update();
      if (matchMedia('(max-width: 1099px)').matches) { const bd = $('#build'); if (bd) bd.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' }); }
      return;
    }
    if (b.dataset.addsrc) {
      const m = S.team.find(x => x.id === b.dataset.m), c = charOf(m), f = c && findEntry(c, b.dataset.addsrc); if (!f) return;
      const h = entryHit(m, f, 1);
      if (b.dataset.rx && h.kind === 'talent' && C.rxOpts(h.el).some(o => o[0] === b.dataset.rx)) h.rx = b.dataset.rx;
      justAdded.add(h.id); S.hits.push(h); renderHits(); update(); commit(); say(`Added ${f.e.label}${h.rx !== 'none' ? ' (' + h.rx + ')' : ''} to the rotation.`);
      return;
    }
    if (b.dataset.gpick !== undefined && goodFile) {
      const x = goodFile.chars[+b.dataset.gpick]; if (!x) return;
      const i = S.sel, old = S.team[i];
      S.hits = S.hits.filter(h => !(h.c === old.id && h.src));
      S.team[i] = GOOD.member(MEMBER(i), x, goodFile, L); summoned.add(i);
      await ensure(S.team[i]);
      const cc = charOf(S.team[i]); if (cc) S.team[i].inf = infuses(cc);
      const next = S.team.findIndex((m, k) => k > i && !m.aid);
      S.sel = next >= 0 ? next : (i + 1) % 4;
      renderGood(); renderCalcParts(); commit();
      say(`${x.c.name} imported into slot ${i + 1}.`);
      return;
    }
    if (b.dataset.lt !== undefined) {
      const t = loadTeams()[+b.dataset.lt]; const s = t && norm(t.s); if (!s) { say("That saved team couldn't be opened."); return; }
      S = s; await ensureAll(); renderCalcParts(); commit(); say(`Opened ${t.name}. Undo goes back.`); return;
    }
    if (b.dataset.cmp !== undefined) { openCompare(b.dataset.cmp); return; }
    if (b.dataset.vsclose !== undefined) { $('#vsd').close(); return; }
    if (b.dataset.vsopen !== undefined) {
      const t = loadTeams()[+b.dataset.vsopen], s = t && norm(t.s); $('#vsd').close(); if (!s) return;
      S = s; await ensureAll(); renderCalcParts(); commit(); say(`Opened ${t.name}. Undo goes back.`); return;
    }
    if (b.dataset.dt !== undefined) {
      const all = loadTeams(), t = all.splice(+b.dataset.dt, 1)[0];
      storeTeams(all); $('#teams').innerHTML = teamsHTML(); say(t ? `Deleted ${t.name}.` : ''); return;
    }
    if (b.dataset.add) {
      const first = S.team.find(m => charOf(m));
      const h = HIT(b.dataset.add, first ? first.id : '');
      if (h.kind === 'trans') { const an = S.team.find(m => charOf(m) && charOf(m).el === 'Anemo'); if (an) h.c = an.id; }
      fixHit(h); if (h.kind === 'lsd') h.el = C.LSD[h.type].el;
      if (h.kind === 'talent' && first) { h.el = charOf(first).el; h.cat = 'skill'; }
      justAdded.add(h.id); S.hits.push(h); renderHits(); update(); commit();
      const n = document.getElementById(`h_${h.id}-name`); if (n) n.focus();
      return;
    }
    const a = b.dataset.a, id = b.dataset.id;
    if (a === 'pickc') { openPicker('char', +b.dataset.i); return; }
    if (a === 'pickw') { openPicker('weapon', S.sel); return; }
    if (a === 'picks') { openPicker('set', S.sel, false, b.dataset.k); return; }
    if (a === 'clearc') { const i = +b.dataset.i, m = S.team[i]; S.hits = S.hits.filter(h => h.c !== m.id); S.hits.forEach(h => { delete h.co[m.id]; }); S.team[i] = MEMBER(i); renderCalcParts(); commit(); say('Slot emptied. Undo brings it back.'); return; }
    if (a === 'equipw') {
      const i = +b.dataset.i, m = S.team[i]; if (!m || !charOf(m)) return;
      m.w.id = id; m.w.r = GW.refine(L.weapons.find(w => w.id === id) || { rank: 5 }); m.fx = Object.fromEntries(Object.entries(m.fx || {}).filter(([k]) => !k.startsWith('w-')));
      await ensure(m); const w = WP[id]; if (w) m.w.lv = w.maxCap < 90 ? `${w.maxCap}/${w.maxCap}` : '90/90';
      S.sel = i; commit(); save(); location.hash = '#calc'; say(`${w ? w.name : 'Weapon'} equipped on ${charOf(m).name}.`); return;
    }
    if (a === 'addteam') {
      let i = S.team.findIndex(m => m.aid === id);
      if (i < 0) { i = S.team.findIndex(m => !m.aid); if (i < 0) i = S.sel; await setChar(i, id); commit(); }
      S.sel = i; save(); location.hash = '#calc'; return;
    }
    if (a === 'resetmv') { const m = S.team[S.sel]; m.a.mv = {}; renderBuild(); update(); commit(); say('Main stats now use 5★ +20 values.'); return; }
    if (a === 'detach') { const h = S.hits.find(x => x.id === id), s = h && hitScale(h); if (!h) return; Object.assign(h, s.sc, { src: '', xa: 0, xh: 0, xd: 0, xe: 0, name: h.name || (s.f ? s.f.e.label : '') }); renderHits(); update(); commit(); return; }
    if (['del', 'dup', 'up', 'down'].includes(a)) {
      const i = S.hits.findIndex(h => h.id === id); if (i < 0) return;
      if (a === 'del') S.hits.splice(i, 1);
      if (a === 'dup') { const c = JSON.parse(JSON.stringify(S.hits[i])); c.id = uid(); justAdded.add(c.id); S.hits.splice(i + 1, 0, c); }
      if (a === 'up' && i > 0) [S.hits[i - 1], S.hits[i]] = [S.hits[i], S.hits[i - 1]];
      if (a === 'down' && i < S.hits.length - 1) [S.hits[i + 1], S.hits[i]] = [S.hits[i], S.hits[i + 1]];
      renderHits(); update(); commit();
      const next = a === 'del' ? (S.hits[i] || S.hits[i - 1]) : a === 'dup' ? S.hits[i + 1] : S.hits.find(h => h.id === id);
      if (next) { const f = document.querySelector(`[data-id="${next.id}"][data-a="${a === 'del' || a === 'dup' ? 'dup' : a}"]:not(:disabled)`); if (f) f.focus({ preventScroll: a !== 'dup' }); }
      return;
    }
    if (b.id === 'pin') { pin = { dps: lastDps, t: Date.now() }; try { localStorage.setItem(PIN_KEY, JSON.stringify(pin)); } catch (er) { /* fine */ } update(); say('Now change something to see how much better or worse it is.'); return; }
    if (b.id === 'unpin') { pin = null; try { localStorage.removeItem(PIN_KEY); } catch (er) { /* fine */ } update(); return; }
    if (b.id === 'savet') {
      const nm = ($('#tname').value || '').trim() || teamName();
      const all = loadTeams(); const i = all.findIndex(x => x.name === nm);
      const rec = { name: nm.slice(0, 40), t: Date.now(), s: JSON.parse(JSON.stringify(S)) };
      if (i >= 0) all[i] = rec; else all.unshift(rec);
      if (!storeTeams(all.slice(0, 50))) { say("Couldn't save: this browser's storage is full or blocked."); return; }
      $('#teams').innerHTML = teamsHTML(); $('#tname').value = ''; say(i >= 0 ? `Updated ${rec.name}.` : `Saved ${rec.name}.`); return;
    }
    if (b.id === 'bestmain') {
      b.disabled = true; b.textContent = 'Checking every combination…';
      await new Promise(r => setTimeout(r, 30));
      const i = S.sel, m = S.team[i], best = bestMains(i), c = charOf(m);
      const nm = k => k === 'ele' ? `${c.el} DMG` : k === 'Physical' ? 'Physical DMG' : D.PNAME[k];
      if (!best || !(best.t > 0)) { renderBuild(); update(); say(`${c.name} deals no damage in this rotation, so there's nothing to compare.`); return; }
      Object.assign(m.a, { sands: best.s, goblet: best.g, circlet: best.c });
      ['sands', 'goblet', 'circlet'].forEach(p => { if (m.a.mv) delete m.a.mv[p]; });
      renderBuild(); update(); commit();
      const pick3 = `${nm(best.s)}, ${nm(best.g)} and ${nm(best.c)}`;
      say(best.same || best.gain < 0.0005 ? `You already have the best main stats: ${pick3}.` : `Set to ${pick3}: +${(best.gain * 100).toFixed(1)}% team DPS. Undo goes back.`);
      const n = $('#bestmain'); if (n) n.focus({ preventScroll: true });
      return;
    }
    if (b.id === 'res10') { ELS.forEach(x => { S.enemy.res[x] = 10; }); enemyHTML(); update(); commit(); return; }
    if (b.id === 'shred0') { ELS.forEach(x => { S.enemy.shred[x] = 0; }); enemyHTML(); update(); commit(); return; }
    if (b.id === 'share') { const code = await encode(S); await copyText(location.origin + location.pathname + '#build=' + code, 'Share link copied. Anyone who opens it sees this exact team.'); return; }
    if (b.id === 'load') {
      const v = $('#imp').value.trim(); const mm = v.match(/#build=([\w-]+)/);
      if (mm) { await importCode(mm[1]); await render(); return; }
      let d; try { d = JSON.parse(v); } catch (er) { say("That isn't build text, a share link or a GOOD file."); return; }
      if (d && d.format === 'GOOD') { useGood(d); return; }
      const s = norm(d); if (!s) { say("That build text is missing its team."); return; }
      S = s; await ensureAll(); commit(); await render(); say('Build loaded. Undo goes back.'); return;
    }
    if (b.id === 'lastteam') { const s = lastTeam(); if (!s) return; S = s; await ensureAll(); renderCalcParts(); commit(); say('Your last team is back.'); return; }
    if (b.id === 'clear') { S = BLANK(); commit(); await render(); say('Team cleared.'); return; }
  });
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || view !== 'calc') return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); go(hi - 1); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); go(hi + 1); }
  });
  $('#pick').addEventListener('click', e => { if (e.target === e.currentTarget) closePicker(); });
  $('#pick').addEventListener('close', () => { if ($('#pick').open) return; /* already open again: this event is late */ pick = null; if (S && view === 'calc' && !S.team[S.sel].aid && S.team.some(m => m.aid)) renderCalcParts(); });
  addEventListener('hashchange', onRoute);
  ['#find', '#words'].forEach(s => $(s).addEventListener('click', e => { if (e.target === e.currentTarget || e.target.closest('a')) shut($(s)); }));
  addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) { if ($('#loader') || document.querySelector('dialog[open]')) return; e.preventDefault(); openFind(); return; }
    if (e.key === 'Escape' && $('.top').classList.contains('open')) { toggleMenu(false); $('#menub').focus(); return; }
    // in the search, the arrow keys move through the results and Enter opens the first one
    const f = $('#find'); if (!f.open) return; const rows = [...f.querySelectorAll('.fr')], i = rows.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && rows.length) { e.preventDefault(); rows[Math.min(rows.length - 1, i + 1)].focus(); }
    else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (i ? rows[i - 1] : $('#findq')).focus(); }
    else if (e.key === 'Enter' && e.target.id === 'findq' && rows.length) { e.preventDefault(); rows[0].click(); }
  });
  addEventListener('claude:export', e => e.detail && e.detail.setRows && e.detail.setRows('#hits', window.__rows || []));

  // ---------- loading screen ----------
  // On a black screen, an ornate wheel of the seven elements appears. Each element in turn lights up and floods
  // the screen with its own effect: a gust, crystals, lightning, leaves, a wave, flames and frost. Then the wheel
  // spins, stops on a random element, and a 5★ character of that element is revealed before the site opens.
  // Skip, a click or any key ends it at any point.
  const WHEEL = ['Anemo', 'Geo', 'Electro', 'Dendro', 'Hydro', 'Pyro', 'Cryo'];
  // The game's own element emblems on Project Amber are named after the in-game element ids.
  const EMBLEM = { Anemo: 'Wind', Geo: 'Rock', Electro: 'Electric', Dendro: 'Grass', Hydro: 'Water', Pyro: 'Fire', Cryo: 'Ice' };
  // The full opening plays once a day, on the landing page. Shared links, direct links to a page and repeat visits go straight in.
  const INTRO_KEY = 'gdps:intro';
  function introDue() {
    if (!['', 'home'].includes(location.hash.slice(1))) return false;
    try { const t = +localStorage.getItem(INTRO_KEY); if (Date.now() - t < 20 * 3600 * 1000) return false; localStorage.setItem(INTRO_KEY, Date.now()); } catch (e) { /* private mode */ }
    return true;
  }
  const LD = { r: 0, raf: 0, speed: 0, spinning: false, skip: false, ready: false };
  // The 3D version of the intro (js/intro3d.js) takes over when WebGL and three.js are available.
  let G3 = null;
  const wait3D = ms => new Promise(res => {
    if (window.Intro3D) return res(window.Intro3D);
    const t = setTimeout(() => res(window.Intro3D || null), ms);
    addEventListener('intro3d', () => { clearTimeout(t); res(window.Intro3D); }, { once: true });
  });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const r2 = (a, b) => rnd(a, b).toFixed(2);
  const wrapEl = () => $('.wheel-wrap');
  function spinStart(speed) {
    const w = wrapEl(); if (!w || calm()) return;
    LD.speed = speed;
    if (LD.spinning) return;
    LD.spinning = true;
    let last = performance.now();
    const step = now => {
      if (!LD.spinning) return;
      LD.r += LD.speed * Math.min(0.05, (now - last) / 1000); last = now;
      w.style.setProperty('--r', LD.r.toFixed(2) + 'deg');
      LD.raf = requestAnimationFrame(step);
    };
    LD.raf = requestAnimationFrame(step);
  }
  // Eases the wheel to a stop with element k at the top, starting at the speed it was spinning.
  function spinStop(k) {
    return new Promise(res => {
      LD.spinning = false; cancelAnimationFrame(LD.raf);
      const w = wrapEl(); if (!w || calm()) return res();
      const a0 = LD.r, v = Math.max(LD.speed, 200); let target = -k * 360 / 7;
      while (target < a0 + 200) target += 360;
      const dur = 2 * (target - a0) / v * 1000, t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - (1 - p) * (1 - p);
        LD.r = a0 + (target - a0) * e; w.style.setProperty('--r', LD.r.toFixed(2) + 'deg');
        if (p < 1 && !LD.skip) requestAnimationFrame(tick); else res();
      };
      requestAnimationFrame(tick);
    });
  }
  function setLoad(p, msg) {
    const ring = $('#ldring'); if (ring) ring.style.strokeDashoffset = (622 * (1 - Math.min(1, p))).toFixed(1);
    const m = $('#ldmsg'); if (m && msg) m.textContent = msg;
  }
  function hideLoader() {
    const l = $('#loader'); if (!l || l.classList.contains('done')) return;
    LD.spinning = false; cancelAnimationFrame(LD.raf);
    l.classList.add('done');
    setTimeout(() => { l.remove(); if (G3) { G3.dispose(); G3 = null; } }, calm() ? 0 : 900);
  }
  function skipLoader() { LD.skip = true; if (LD.ready) hideLoader(); }
  // Each element's own screen effect, as particles that clean themselves up.
  const FX = {
    Anemo: () => Array.from({ length: 10 }, () => `<svg class="gust" viewBox="0 0 400 100" preserveAspectRatio="none" style="top:${r2(0, 84)}%;--dl:${r2(0, 0.35)}s;--t:${r2(0.8, 1.25)}s;--flip:${Math.random() < 0.5 ? -1 : 1}"><path d="M0 70 C100 10,200 110,300 50 S380 30,400 40" pathLength="1"/></svg>`).join('') + '<i class="swirl"></i><i class="swirl s2"></i>',
    Geo: () => '<i class="georing"></i><i class="georing g2"></i>' + Array.from({ length: 30 }, () => `<i class="shard" style="--a:${r2(0, 360)}deg;--d:${r2(26, 60)}vmax;--s:${r2(0.5, 1.6)};--r:${r2(-260, 260)}deg;--dl:${r2(0, 0.2)}s"></i>`).join(''),
    Electro: () => Array.from({ length: 5 }, (_, k) => {
      let x = rnd(8, 92), y = 0; const p = [[x.toFixed(1), 0]];
      while (y < 100) { y = Math.min(100, y + rnd(6, 13)); x += rnd(-9, 9); p.push([x.toFixed(1), y.toFixed(1)]); }
      const pts = p.map(q => q.join(',')).join(' ');
      return `<svg class="bolt" viewBox="0 0 100 100" preserveAspectRatio="none" style="--dl:${(k * 0.11).toFixed(2)}s"><polyline points="${pts}" class="b1"/><polyline points="${pts}" class="b2"/></svg>`;
    }).join('') + '<i class="flicker"></i>',
    Dendro: () => '<i class="bloom"></i>' + Array.from({ length: 32 }, () => `<svg class="leaf" style="left:${r2(0, 100)}%;--s:${r2(14, 36)}px;--t:${r2(1.4, 2.3)}s;--dl:${r2(0, 0.5)}s;--sx:${r2(-70, 70)}px"><use href="#g-dendro"/></svg>`).join(''),
    Hydro: () => '<svg class="wave w1" viewBox="0 0 1200 300" preserveAspectRatio="none"><path d="M0 150 Q150 50 300 150 T600 150 T900 150 T1200 150 V300 H0z"/></svg><svg class="wave w2" viewBox="0 0 1200 300" preserveAspectRatio="none"><path d="M0 170 Q150 90 300 170 T600 170 T900 170 T1200 170 V300 H0z"/></svg>' + Array.from({ length: 24 }, () => `<i class="bubble" style="left:${r2(0, 100)}%;--s:${r2(6, 24)}px;--t:${r2(1, 1.7)}s;--dl:${r2(0.1, 0.6)}s"></i>`).join(''),
    Pyro: () => '<i class="heat"></i>' + Array.from({ length: 36 }, () => `<i class="flame" style="left:${r2(-4, 100)}%;--s:${r2(0.6, 1.8)};--t:${r2(0.9, 1.5)}s;--dl:${r2(0, 0.4)}s;--x:${r2(-50, 50)}px"></i>`).join(''),
    Cryo: () => '<i class="frost"></i>' + Array.from({ length: 36 }, () => `<svg class="flake" style="left:${r2(0, 100)}%;--s:${r2(10, 32)}px;--t:${r2(1.3, 2.2)}s;--dl:${r2(0, 0.5)}s;--r:${r2(-320, 320)}deg"><use href="#g-cryo"/></svg>`).join('')
  };
  // One element's moment: the screen flashes, its symbol pops up big, and its effect fills the screen.
  function flashElement(el, big) {
    const layer = $('#ldfx'); if (!layer) return;
    const box = document.createElement('div');
    box.className = `fxb fx-${el.toLowerCase()}${big ? ' big' : ''}`;
    box.style.setProperty('--el', ELV(el));
    box.innerHTML = `<i class="fxflash"></i>${FX[el]()}<span class="fxicon"><img src="${D.ASSET}UI_Buff_Element_${EMBLEM[el]}.png" alt=""></span>`;
    layer.appendChild(box);
    setTimeout(() => box.remove(), 2800);
  }
  // The dial: a dark disc, engraved rings turning in opposite directions, the element names around the rim,
  // a seven-point star joining the sockets, beams that light from the centre to each element, and gems between them.
  function buildOrnament() {
    const o = $('#orn'); if (!o) return;
    const pt = (i, r, off = 0) => { const a = (-90 + i * 360 / 7 + off) * Math.PI / 180; return [+(100 + r * Math.cos(a)).toFixed(2), +(100 + r * Math.sin(a)).toFixed(2)]; };
    const star = Array.from({ length: 7 }, (_, i) => pt((i * 3) % 7, 70).join(',')).join(' ');
    const inner = Array.from({ length: 7 }, (_, i) => pt((i * 2) % 7, 70).join(',')).join(' ');
    const gems = Array.from({ length: 7 }, (_, i) => { const [x, y] = pt(i, 70, 360 / 14); return `<rect class="gem" x="${x - 2.4}" y="${y - 2.4}" width="4.8" height="4.8" transform="rotate(45 ${x} ${y})"/><circle class="gemdot" cx="${pt(i, 61, 360 / 14)[0]}" cy="${pt(i, 61, 360 / 14)[1]}" r=".9"/>`; }).join('');
    const spokes = WHEEL.map((el, i) => { const [x1, y1] = pt(i, 30), [x2, y2] = pt(i, 62); return `<line class="spoke" data-el="${el}" style="--el:${ELV(el)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
    const bigTicks = Array.from({ length: 28 }, (_, i) => { const [x1, y1] = pt(0, 92.5, i * 360 / 28), [x2, y2] = pt(0, i % 4 ? 95.5 : 97.5, i * 360 / 28); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`; }).join('');
    const sun = Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180, b = (i * 30 + 15) * Math.PI / 180; return `${(100 + 27 * Math.sin(a)).toFixed(2)},${(100 - 27 * Math.cos(a)).toFixed(2)} ${(100 + 19 * Math.sin(b)).toFixed(2)},${(100 - 19 * Math.cos(b)).toFixed(2)}`; }).join(' ');
    const names = WHEEL.join('  ✦  ').toUpperCase() + '  ✦  ';
    o.innerHTML = `<defs>
        <radialGradient id="ldisc" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#241f12"/><stop offset=".55" stop-color="#0d0c09"/><stop offset=".97" stop-color="#050505"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
        <linearGradient id="lgold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c9"/><stop offset=".5" stop-color="#d3bc8e"/><stop offset="1" stop-color="#8a6a33"/></linearGradient>
        <path id="lname" d="M100,100 m-81.5,0 a81.5,81.5 0 1,1 163,0 a81.5,81.5 0 1,1 -163,0"/>
      </defs>
      <circle cx="100" cy="100" r="99" fill="url(#ldisc)"/>
      <g class="spin"><circle cx="100" cy="100" r="96" class="ticks"/><g class="bt">${bigTicks}</g></g>
      <circle cx="100" cy="100" r="91.5" class="o1"/>
      <g class="rev"><text class="names"><textPath href="#lname" textLength="508" lengthAdjust="spacing">${names}</textPath></text></g>
      <circle cx="100" cy="100" r="77.5" class="o1"/><circle cx="100" cy="100" r="75.5" class="o2"/>
      <g class="rot">
        <polygon points="${star}" class="star"/><polygon points="${inner}" class="star s2"/>
        ${spokes}${gems}
      </g>
      <g class="rev slow"><circle cx="100" cy="100" r="44" class="o2" stroke-dasharray="1 2.4"/></g>
      <circle cx="100" cy="100" r="36" class="o1"/><circle cx="100" cy="100" r="33.5" class="o2"/>
      <g class="spin fast"><polygon points="${sun}" class="sun"/></g>`;
  }
  (function () {
    const l = $('#loader'); if (!l) return;
    buildOrnament();
    l.addEventListener('click', skipLoader);
    // the character art and the emblem behind it shift a little with the pointer, for depth
    l.addEventListener('pointermove', e => { l.style.setProperty('--mx', (e.clientX / innerWidth * 2 - 1).toFixed(3)); l.style.setProperty('--my', (e.clientY / innerHeight * 2 - 1).toFixed(3)); });
    if (!introDue()) skipLoader();
    addEventListener('keydown', function k() { if ($('#loader')) skipLoader(); else removeEventListener('keydown', k); });
    spinStart(14);
  })();
  // The opening: each element lights up on the wheel and takes over the screen for a moment.
  async function intro() {
    if (calm() || LD.skip) return;
    G3 = await wait3D(2600);
    if (LD.skip) return;
    if (G3) {
      // 3D: the ring of the seven elements rises out of the night sky and spins up
      LD.spinning = false; cancelAnimationFrame(LD.raf); $('#loader').classList.add('gl');
      await sleep(1900);                  // the emblems glide onto the ring first
      if (LD.skip) return;
      G3.spin();
      await sleep(1600);
      return;
    }
    await sleep(1000);
    for (let k = 0; k < WHEEL.length; k++) {
      if (LD.skip) return;
      const el = WHEEL[k];
      const m = $('#ldmsg'); if (m) m.textContent = el;
      const em = document.querySelector(`.em[data-el="${el}"]`);
      if (em) em.classList.add('lit');
      const sp = document.querySelector(`.spoke[data-el="${el}"]`); if (sp) sp.classList.add('lit');
      const w = wrapEl(); if (w) { w.style.setProperty('--lit', k + 1); w.style.setProperty('--el', ELV(el)); }
      flashElement(el);
      await sleep(1050);
    }
  }
  async function revealCharacter() {
    if (LD.skip || calm()) return hideLoader();
    const pool = el => L.chars.filter(c => c.el === el && c.rank === 5 && plain(c));
    const els = WHEEL.filter(e => pool(e).length);
    if (!els.length) return hideLoader();
    const el = els[Math.floor(Math.random() * els.length)], list = pool(el), c = list[Math.floor(Math.random() * list.length)];
    const pic = new Image(); pic.src = splashOf(c);
    const art = (pic.decode ? pic.decode() : Promise.resolve()).catch(() => { });
    const l = $('#loader');
    const fill = () => {
      $('#ldimg').src = pic.src;
      $('#ldname').textContent = c.name;
      $('#ldel').innerHTML = `<span class="dot"></span>${esc(el)}`;
      $('#ldstars').innerHTML = Array.from({ length: c.rank }, (_, i) => `<i style="--i:${i}">★</i>`).join('');
      $('#ldchar').hidden = false;
    };
    if (G3) {
      // 3D: the ring eases to a stop on the chosen element, its star chart draws, and the camera dives into its light
      setLoad(1, 'Making a wish');
      l.style.setProperty('--el', ELV(el));
      await G3.land(el);
      setLoad(1, el);
      if (LD.skip) return hideLoader();
      await art;
      await G3.dive();
      if (LD.skip) return hideLoader();
      fill();
      l.classList.add('showchar');
      G3.ambient(el);
      await sleep(5000);
      return hideLoader();
    }
    l.classList.add('spinning');
    setLoad(1, 'Choosing a character');
    spinStart(620); await sleep(1300); await spinStop(WHEEL.indexOf(el));
    if (LD.skip) return hideLoader();
    l.style.setProperty('--el', ELV(el));
    const chosen = l.querySelector(`.em[data-el="${el}"]`); if (chosen) chosen.classList.add('chosen');
    l.classList.add('picked');
    setLoad(1, el);
    flashElement(el, true);
    await Promise.all([art, sleep(1300)]);
    if (LD.skip) return hideLoader();
    fill();
    l.classList.add('showchar');
    setTimeout(() => { if (!LD.skip) flashElement(el, true); }, 2300);
    await sleep(5200);
    hideLoader();
  }

  // ---------- site settings, maintenance and updates ----------
  // site.json (next to index.html, edited from admin.html) holds the live version and its notes, the maintenance
  // switch, the trailers and the endgame guides. The site reads it on load, every 5 minutes and whenever the tab
  // comes back into view. Maintenance shows to everyone at once; a new "version" makes open copies offer a refresh,
  // and after refreshing the notes show once.
  const SITE_FILE = 'site.json', SEEN_KEY = 'gdps:seenver';
  let liveVersion = null, upShown = false, maintTimer = 0;
  const isId = v => typeof v === 'string' && /^[\w-]{11}$/.test(v);
  // Copy the video and guide lists from site.json over the built-in defaults, keeping only well-formed entries.
  function applySite(cfg) {
    const v = cfg.videos || {};
    if (isId(v.hero)) YT.hero = v.hero;
    if (Array.isArray(v.gallery)) { const g = v.gallery.filter(x => x && isId(x.id)).map(x => [x.id, String(x.title || '')]); if (g.length) YT.gallery = g; }
    if (Array.isArray(v.duo)) YT.duo = v.duo.filter(d => d && d.name).slice(0, 2).map(d => ({ name: String(d.name), start: Math.max(0, Math.floor(+d.start) || 0) }));
    if (v.characters && typeof v.characters === 'object') { const c = {}; for (const k in v.characters) if (isId(v.characters[k])) c[k] = v.characters[k]; YT.chars = c; }
    if (Array.isArray(cfg.endgame)) {
      const eg = cfg.endgame.filter(g => g && g.title).map(g => ({ title: String(g.title), q: String(g.search || g.title), vids: (Array.isArray(g.videos) ? g.videos : []).filter(x => x && isId(x.id)).map(x => [x.id, String(x.title || ''), String(x.by || '')]) }));
      ENDGAME.splice(0, ENDGAME.length, ...eg);
    }
  }
  const untilText = until => {
    const ms = Date.parse(until) - Date.now(); if (!Number.isFinite(ms)) return '';
    if (ms <= 0) return 'Should be back any moment.';
    const h = Math.floor(ms / 3600000), m = Math.ceil((ms % 3600000) / 60000);
    return `Back in about ${h ? `${h} h ` : ''}${m} min.`;
  };
  function showMaintenance(mt) {
    let o = $('#maint');
    if (!o) { o = document.createElement('div'); o.id = 'maint'; o.setAttribute('role', 'alertdialog'); o.setAttribute('aria-labelledby', 'mt-h'); document.body.appendChild(o); }
    o.innerHTML = `<div class="mt-in"><img class="mt-em" src="${D.ASSET}UI_Buff_Element_Rock.png" alt="" aria-hidden="true">
      <h2 id="mt-h">Under maintenance</h2>
      <p>${esc(mt.message || "We're updating the calculator. It'll be back shortly.")}</p>
      ${mt.until ? `<p class="mt-eta" id="mt-eta">${esc(untilText(mt.until))}</p>` : ''}
      <button type="button" class="pri" id="mretry">Check again</button></div>`;
    document.body.classList.add('in-maint');
    clearInterval(maintTimer);
    if (mt.until) maintTimer = setInterval(() => { const e = $('#mt-eta'); if (e) e.textContent = untilText(mt.until); }, 30000);
  }
  function hideMaintenance() { const o = $('#maint'); if (o) o.remove(); document.body.classList.remove('in-maint'); clearInterval(maintTimer); }
  function showUpdate(ver) {
    if (upShown || $('.upbar')) return; upShown = true;
    const b = document.createElement('div'); b.className = 'upbar'; b.setAttribute('role', 'status');
    b.innerHTML = `<span><b>Version ${esc(ver)} is ready.</b> Refresh to update the calculator.</span><button type="button" class="pri sm" id="upreload">Refresh</button><button type="button" class="sec sm" id="updismiss">Later</button>`;
    document.body.appendChild(b);
  }
  function showNotes(cfg) {
    let seen = null; try { seen = localStorage.getItem(SEEN_KEY); localStorage.setItem(SEEN_KEY, cfg.version); } catch (e) { /* private mode */ }
    if (seen && seen !== cfg.version && Array.isArray(cfg.notes) && cfg.notes.length) say(`Updated to version ${cfg.version}: ${cfg.notes.slice(0, 3).join(', ')}.`);
  }
  async function checkVersion() {
    let cfg;
    try { const r = await fetch(SITE_FILE + '?ts=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; cfg = await r.json(); } catch (e) { return; }
    if (!cfg || typeof cfg !== 'object') return;
    const mt = cfg.maintenance && typeof cfg.maintenance === 'object' ? cfg.maintenance : { on: !!cfg.maintenance };
    if (mt.on) showMaintenance(mt); else hideMaintenance();
    if (liveVersion === null) { liveVersion = String(cfg.version || ''); applySite(cfg); showNotes(cfg); }
    else if (cfg.version && String(cfg.version) !== liveVersion) showUpdate(String(cfg.version));
  }
  // ---------- start ----------
  async function start() {
    // maintenance check first, then every 5 minutes and whenever the tab comes back into view
    // read site.json first (briefly), so the first page drawn already has the current videos and maintenance state
    const lists = D.loadLists(p => setLoad(0.08 + p * 0.72, p < 1 ? 'Loading characters, weapons and artifacts' : 'Almost ready'));
    lists.catch(() => { }); // handled below, where it's awaited
    await Promise.race([checkVersion(), sleep(1500)]);
    setInterval(checkVersion, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
    const eg = $('#endgame'); if (eg) eg.innerHTML = endgameHTML();
    const vb = $('#vbox'); if (vb) { vb.addEventListener('close', () => { $('#vframe').innerHTML = ''; }); vb.addEventListener('click', e => { if (e.target === vb) closeVideo(); }); }
    setLoad(0.08, 'Loading characters');
    const opening = intro();
    try {
      const s = norm(JSON.parse(localStorage.getItem(STATE_KEY) || 'null'));
      if (s && s.team.some(m => m.aid) && !isOldSample(s)) localStorage.setItem(LAST_KEY, JSON.stringify(s));
    } catch (e) { /* no saved build */ }
    S = BLANK();
    view = 'calc';
    await onRoute();
    try {
      L = await lists;
    } catch (e) {
      hideLoader();
      const v = $('#view');
      v.innerHTML = `<section class="band"><div class="wrap"><h2>Couldn't load game data</h2><p class="note">The character data comes from Project Amber (gi.yatta.moe), which didn't answer. Check your connection and try again.</p><div class="acts"><button type="button" class="pri" id="retry">Try again</button></div></div></section>`;
      $('#retry').addEventListener('click', () => location.reload());
      return;
    }
    await ensureAll();
    setLoad(0.9);
    await render();
    // The starting point for Undo, taken once the rotation has been worked out.
    hist = [JSON.stringify(S)]; hi = 0; undoBtns();
    save();
    LD.ready = true;
    if (LD.skip) { hideLoader(); return; }
    await opening;
    await revealCharacter();
  }
  // Computes a team without touching the one on screen, for checking results: await gdps.quick(['Hu Tao', 'Yelan']).
  async function quick(names, o = {}) {
    const keep = S, sig = rotSig, sum = new Set(summoned);
    try {
      S = norm({ team: [] });
      for (let i = 0; i < names.length; i++) {
        const c = L.chars.find(x => x.name === names[i] || GR.key(x.name) === names[i]); if (!c) throw new Error('No character called ' + names[i]);
        await setChar(i, c.id); const m = S.team[i]; if (o.q) m.a.q = o.q; if (o.con) m.con = o.con; if (o.r) m.w.r = o.r; if (o.con4 && c.rank === 4) m.con = o.con4;
      }
      if (o.tune) await o.tune(S.team, L, ensure); // lets a check copy an exact build
      if (o.field) S.field = S.team[names.indexOf(o.field)].id;
      S.hits = autoHits();
      const A = computeAll(), per = {};
      A.rows.forEach(x => { for (const id in x.r.per) { const n = memberName(id); per[n] = (per[n] || 0) + x.r.per[id] * cnt(x.h) / S.time; } });
      return { dps: Math.round(A.tot / S.time), per: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, Math.round(v)])), info: A.info, stats: Object.fromEntries(S.team.filter(m => A.stats[m.id]).map(m => [charOf(m).name, A.stats[m.id].st])), rows: A.rows.map(x => [charOf(S.team.find(m => m.id === x.h.c)) ? charOf(S.team.find(m => m.id === x.h.c)).name : 'team', x.s.f ? x.s.f.e.label : x.h.type, x.h.n, x.h.rx + (x.h.rxs < 1 ? Math.round(x.h.rxs * 100) : ''), Math.round(x.r.avg)]) };
    } finally { S = keep; rotSig = sig; summoned.clear(); sum.forEach(x => summoned.add(x)); }
  }
  window.gdps = { state: () => S, computeAll, memberStats, CH, WP, list: () => L, effLv, quick };
  start();
})();
