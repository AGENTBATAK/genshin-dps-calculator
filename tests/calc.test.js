// The damage formulas, checked against numbers worked out by hand from the published formulas.
const test = require('node:test'), assert = require('node:assert/strict');
const { GC } = require('./load')('calc.js');
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} should be ${b}`);

const stats = o => ({ lvl: 90, el: 'Pyro', atk: 2000, hp: 20000, def: 800, em: 0, cr: 0.5, cd: 1, dmg: { Pyro: 0.466 }, all: 0, cat: {}, ccr: {}, rxd: {}, rcr: {}, rcd: {}, rfl: {}, geoF: 0, ...o });
const enemy = o => ({ lvl: 90, dr: 0, di: 0, red: 0, res: {}, shred: {}, ...o });
const talent = o => ({ kind: 'talent', c: 'a', el: 'Pyro', cat: 'skill', rx: 'none', rxb: 0, flat: 0, bonus: 0, bm: 100, elev: 0, ign: 0, cr: 0, cd: 0, ...o });
const run = (h, st = {}, E = {}, sc = { atk: 200 }) => GC.hit(h, sc, [{ id: 'a', st: stats(st) }], enemy(E));

test('enemy RES multiplier covers all three ranges', () => {
  near(GC.resMult(0.1), 0.9); near(GC.resMult(-0.3), 1.15); near(GC.resMult(0.75), 0.25); near(GC.resMult(0), 1);
});
test('enemy DEF multiplier', () => {
  near(GC.defMult(90, 90, 0, 0), 0.5);
  near(GC.defMult(90, 100, 0, 0), 190 / 390);
  near(GC.defMult(90, 90, 0.95, 0), 190 / (190 + 0.1 * 190)); // DEF reduction stops at 90%
  near(GC.defMult(90, 90, 0, 1), 1);
});
test('Elemental Mastery curves', () => {
  near(GC.emAmp(200), 2.78 * 200 / 1600); near(GC.emCat(200), 1000 / 1400); near(GC.emTr(1000), 16000 / 3000); near(GC.emAmp(0), 0);
});
test('a plain hit', () => {
  // 200% of 2000 ATK, 46.6% bonus, half to DEF, 10% RES
  const nc = 4000 * 1.466 * 0.5 * 0.9, r = run(talent());
  near(r.nc, nc); near(r.cr, nc * 2); near(r.avg, nc * 1.5);
});
test('CRIT Rate above 100% counts as 100%', () => { const r = run(talent(), { cr: 1.4 }); near(r.avg, r.cr); });
test('Vaporize and Melt use the right multiplier for each element', () => {
  const plain = run(talent()).avg;
  near(run(talent({ rx: 'vaporize' })).avg / plain, 1.5); near(run(talent({ rx: 'melt' })).avg / plain, 2);
  near(run(talent({ rx: 'vaporize' }), { em: 100 }).avg / plain, 1.5 * (1 + 278 / 1500));
  assert.equal(GC.ampK('vaporize', 'Hydro'), 2); assert.equal(GC.ampK('melt', 'Cryo'), 1.5); assert.equal(GC.ampK('melt', 'Hydro'), 0);
});
test('a row can react on only some of its hits', () => {
  const plain = run(talent()).avg, all = run(talent({ rx: 'melt' })).avg;
  near(run(talent({ rx: 'melt', rxs: 0.25 })).avg, 0.25 * all + 0.75 * plain);
});
test('Aggravate adds flat damage before bonuses', () => {
  const st = { el: 'Electro', dmg: { Electro: 0.466 } }, r = run(talent({ el: 'Electro', rx: 'aggravate' }), st);
  near(r.nc, (4000 + 1.15 * GC.lvm(90)) * 1.466 * 0.45);
});
test('Hyperbloom ignores ATK, DEF and CRIT', () => {
  const r = run({ kind: 'trans', type: 'Hyperbloom', c: 'a', chain: 'none', rxb: 0, rf: 0, cb: 0, tcr: 0, tcd: 0 }, { em: 1000 });
  near(r.avg, 3 * 1446.853458 * (1 + 16000 / 3000) * 0.9);
});
test('a hit with nobody to deal it warns instead of guessing', () => {
  const r = GC.hit(talent({ c: 'gone' }), { atk: 100 }, [], enemy()); assert.equal(r.avg, 0); assert.ok(r.warn);
});
test('a Lunar hit: flat damage from DEF is added after the reaction bonus', () => {
  const h = { kind: 'lsd', type: 'Lunar-Crystallize', c: 'a', el: 'Geo', bm: 100, bb: 14, rxb: 0, rf: 0, elev: 0, cr: 0, cd: 0 }, st = { el: 'Geo', def: 3000, cr: 0, dmg: {} };
  const plain = 1.6 * 3000 * 2 * 1.14 * 0.9; // 200% DEF, 10% RES, no CRIT, enemy DEF ignored
  near(run(h, st, {}, { def: 200 }).avg, plain); near(run({ ...h, rfs: 60 }, st, {}, { def: 200 }).avg, plain + 0.6 * 3000 * 0.9);
});
test('flat damage from a teammate is added before the bonuses', () => {
  near(run(talent({ xf: 500 })).nc, 4500 * 1.466 * 0.5 * 0.9);
});
test('CRIT DMG for one element only helps that element', () => {
  const st = { ecd: { Pyro: 0.4 } }; near(run(talent(), st).cr, run(talent()).nc * 2.4); near(run(talent({ el: 'Geo' }), st).cr, run(talent({ el: 'Geo' })).nc * 2);
});
test('reaction bonuses from teammates apply to their own reaction', () => {
  near(run(talent({ rx: 'vaporize' }), { rxt: { vaporize: 0.15 } }).nc, run(talent()).nc * 1.5 * 1.15); near(run(talent({ rx: 'vaporize' }), { rxt: { melt: 0.15 } }).nc, run(talent()).nc * 1.5);
});
