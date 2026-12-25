// Importing a real build file (GOOD format).
const test = require('node:test'), assert = require('node:assert/strict');
const { GOOD, GD } = require('./load')('calc.js', 'data.js', 'good.js');

const L = {
  chars: [{ id: '10000046', name: 'Hu Tao', el: 'Pyro' }, { id: '10000005-pyro', name: 'Aether (Pyro)', el: 'Pyro' }, { id: '10000007-pyro', name: 'Lumine (Pyro)', el: 'Pyro' }],
  weapons: [{ id: '13501', name: 'Staff of Homa' }, { id: '11424', name: 'Wolf-Fang' }, { id: '13302', name: "Dragon's Bane" }],
  sets: [{ id: '15006', name: 'Crimson Witch of Flames' }, { id: '15001', name: "Gladiator's Finale" }]
};
const blank = () => ({ aid: '', lv: '90/90', con: 0, t: {}, w: { id: 'old', lv: '90/90', r: 1 }, a: { s1: 'old', s2: '', mode: '4', sands: 'atkP', goblet: 'ele', circlet: 'cr', q: 'high', sub: { cr: 99 }, mv: {} } });
const art = (setKey, slotKey, mainStatKey, location, substats = [], level = 20) => ({ setKey, slotKey, mainStatKey, location, level, rarity: 5, substats });
const file = {
  format: 'GOOD', characters: [
    { key: 'HuTao', level: 90, ascension: 6, constellation: 1, talent: { auto: 10, skill: 9, burst: 8 } },
    { key: 'TravelerPyro', level: 80, ascension: 6, constellation: 6, talent: { auto: 1, skill: 9, burst: 9 } },
    { key: 'NotInTheGame', level: 1 }],
  weapons: [{ key: 'StaffOfHoma', level: 90, ascension: 6, refinement: 2, location: 'HuTao' }, { key: 'WolfFang', level: 80, ascension: 5, refinement: 5, location: 'Traveler' }],
  artifacts: [
    art('CrimsonWitchOfFlames', 'flower', 'hp', 'HuTao', [{ key: 'critRate_', value: 10.5 }, { key: 'eleMas', value: 40 }]),
    art('CrimsonWitchOfFlames', 'plume', 'atk', 'HuTao', [{ key: 'critRate_', value: 3.9 }]),
    art('CrimsonWitchOfFlames', 'sands', 'hp_', 'HuTao'), art('CrimsonWitchOfFlames', 'goblet', 'pyro_dmg_', 'HuTao'),
    art('GladiatorsFinale', 'circlet', 'critDMG_', 'HuTao'), art('GladiatorsFinale', 'flower', 'hp', 'Traveler')]
};
const g = GOOD.parse(file, L);
const get = i => GOOD.member(blank(), g.chars[i], g, L);

test('names match the way scanners write them', () => {
  assert.equal(GD.goodKey('Staff of Homa'), 'StaffOfHoma'); assert.equal(GD.goodKey("Dragon's Bane"), 'DragonsBane'); assert.equal(GD.goodKey('"The Catch"'), 'TheCatch');
});
test('other files are turned away', () => { assert.equal(GOOD.parse({ format: 'x' }, L), null); assert.equal(GOOD.parse(null, L), null); });
test('unknown characters are counted, not fatal', () => { assert.equal(g.chars.length, 2); assert.equal(g.skipped, 1); });
test('level, talents, constellation and weapon come across', () => {
  const m = get(0); assert.equal(m.lv, '90/90'); assert.equal(m.con, 1);
  assert.deepEqual({ ...m.t }, { na: 10, sk: 9, bu: 8 }); assert.deepEqual({ ...m.w }, { id: '13501', lv: '90/90', r: 2 });
});
test("the file's own substats are used, not a quality preset", () => {
  const m = get(0); assert.equal(m.a.q, 'custom'); assert.equal(m.a.sub.cr, 14.4); assert.equal(m.a.sub.em, 40); assert.equal(m.a.sub.cd, 0);
});
test('set and main stats come across', () => {
  const m = get(0); assert.equal(m.a.s1, '15006'); assert.equal(m.a.mode, '4');
  assert.deepEqual([m.a.sands, m.a.goblet, m.a.circlet], ['hpP', 'ele', 'cd']); assert.ok(Math.abs(m.a.mv.circlet - 0.622) < 1e-9);
});
test("the Traveler's gear is found, and empty slots count as empty", () => {
  const m = get(1); assert.equal(m.w.id, '11424'); assert.equal(m.w.lv, '80/80'); assert.equal(m.a.mv.flower, 4780); assert.equal(m.a.mv.sands, 0);
});
