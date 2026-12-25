// The files that hold hand-written data, and the settings the admin page edits.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const load = require('./load'), { GR, GW } = load('calc.js', 'data.js', 'rotations.js', 'weapons.js');
const read = f => fs.readFileSync(path.join(load.root, f), 'utf8');

test('every rotation is well formed', () => {
  for (const [name, r] of Object.entries(GR.R)) {
    const rows = [...(r.all || []), ...(r.on || []), ...(r.off || [])];
    assert.ok(rows.length, `${name} has no hits`);
    rows.forEach(([label, n]) => {
      assert.match(label, /^(na|sk|bu|alt|\+)/, `${name}: ${label}`);
      if (typeof n === 'number') assert.ok(n >= 0 && n < 200, `${name}: ${label} lands ${n} times`);
    });
  }
});
test('characters without a checked rotation are marked', () => {
  assert.ok(GR.untested('Danica')); assert.ok(!GR.untested('Lumine (Cryo)')); assert.ok(GR.untested('Somebody New')); assert.ok(!GR.untested('Hu Tao'));
});
test('refinements follow how each weapon is obtained', () => {
  const r = (name, rank) => GW.refine({ name, rank });
  assert.equal(r('Staff of Homa', 5), 1); assert.equal(r('Deathmatch', 4), 1); assert.equal(r("Dragon's Bane", 4), 3); assert.equal(r('"The Catch"', 4), 5); assert.equal(r('White Tassel', 3), 5);
});
test('numbers are read out of a weapon passive', () => {
  const t = 'HP increased by 20%. ATK Bonus based on 0.8% of Max HP.'; assert.equal(GW.num(t, 1), 0.2); assert.ok(Math.abs(GW.num(t, 2) - 0.008) < 1e-12); assert.equal(GW.num(t, 9), 0);
});
test('site.json is complete and every video ID is valid', () => {
  const s = JSON.parse(read('site.json')); assert.match(s.version, /^\d+\.\d+\.\d+$/); assert.ok(s.notes.length); assert.equal(typeof s.maintenance.on, 'boolean');
  [s.videos.hero, ...s.videos.gallery.map(v => v.id), ...Object.values(s.videos.characters)].forEach(id => assert.match(id, /^[\w-]{11}$/));
});
test('the featured pair are two characters with a video', () => {
  const v = JSON.parse(read('site.json')).videos; assert.equal(v.duo.length, 2); v.duo.forEach(d => { assert.ok(v.characters[d.name], d.name); assert.ok(Number.isInteger(d.start) && d.start >= 0); });
});
test('the dictionary is complete and easy to search', () => {
  const { GT } = load('dictionary.js'), ids = GT.T.map(x => x.id), groups = GT.GROUPS.map(g => g[0]);
  assert.equal(new Set(ids).size, ids.length); GT.T.forEach(x => { assert.ok(x.t && x.d.length > 15 && x.pic, x.id); assert.ok(groups.includes(x.g), x.id); if (x.pic.pc) assert.ok(GT.PIECE[x.pic.pc], x.id); });
  Object.values(GT.HELP).flat().forEach(id => assert.ok(ids.includes(id), id));
  assert.equal(GT.find('er')[0].id, 'er'); assert.equal(GT.find('vape')[0].id, 'vape'); assert.equal(GT.find('feather')[0].id, 'plume'); assert.equal(GT.find('zzzz').length, 0);
});
test('every file the pages load exists, and no inline scripts slip past the security policy', () => {
  for (const page of ['index.html', 'admin.html']) {
    const html = read(page);
    for (const m of html.matchAll(/(?:src|href)="((?:js|css|img)\/[^"?]+)/g)) assert.ok(fs.existsSync(path.join(load.root, m[1])), `${page} needs ${m[1]}`);
    assert.doesNotMatch(html, /\son(?:click|error|load)=/i, page);
  }
});
test('the import map still matches the hash in the security policy', () => {
  const html = read('index.html').replace(/\r\n/g, '\n'), map = html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1];
  const hash = require('node:crypto').createHash('sha256').update(map).digest('base64'); assert.ok(html.includes(`'sha256-${hash}'`), 'update the hash in index.html');
});
test('base damage bonuses of Lunar and Stellar reactions add up', () => {
  assert.equal(GR.base('Stellar-Conduct', ['Odette', 'Sandrone']), 28); assert.equal(GR.base('Stellar Swirl (Lv. 1)', ['Odette', 'Traveler (Cryo)']), 21);
  assert.equal(GR.base('Lunar-Crystallize', ['Zibai', 'Columbina']), 21); assert.equal(GR.base('Lunar-Charged', ['Zibai']), 0); assert.equal(GR.base('Overloaded', ['Odette']), 0);
});
test('a talent line that names its stat once uses it for every value', () => {
  const { GD } = load('calc.js', 'data.js'), promote = { 1: { description: ['1-Hit DMG|{param1:P}'], params: [1] } };
  const sk = { 1: { description: ['Sword Dance/Whirling Steps 1-Hit DMG|{param1:F2P}/{param2:F2P} Max HP'], params: [0.05, 0.06] } };
  const t = GD.parseTalents({ talent: { 0: { type: 0, name: 'a', promote }, 1: { type: 0, name: 'b', promote: sk } } }, 'Hydro', 'WEAPON_SWORD_ONE_HAND')[1];
  assert.equal(JSON.stringify(t.entries.map(e => { const s = GD.entryScale(t, e, 1); return [Math.round(s.atk), Math.round(s.hp)]; })), '[[0,5],[0,6]]');
});
test('constellations raise the right talent even when its name has full stops', () => {
  const { GD } = load('calc.js', 'data.js'), d = { constellation: { 2: { description: 'x' }, 4: { description: 'Increases the Level of Formule Phenomenale: Q.E.D. by 3.' } } };
  assert.equal(GD.consBoost(d, [{ slot: 'bu', name: 'Formule Phenomenale: Q.E.D.' }]).c5, 'bu');
});
test('the character who attacks most is picked over supports', () => {
  assert.ok(GR.field('Raiden Shogun') > GR.field('Bennett')); assert.ok(GR.field('Hu Tao') > GR.field('Zhongli')); assert.ok(GR.field('Diluc') > GR.field('Raiden Shogun')); assert.equal(GR.field('Xingqiu'), 0);
});
