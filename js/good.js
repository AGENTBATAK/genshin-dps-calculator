// Reads build files in the GOOD format (Genshin Optimizer, Inventory Kamera and other scanners). Pure functions, no page code.
//
// GOOD.parse(file, lists)          -> { chars, weapons, artifacts, skipped } or null when it isn't a GOOD file
// GOOD.member(blank, x, file, lists) -> a team member with that character's level, talents, weapon and artifacts
(function () {
  'use strict';
  const D = window.GD, { num, clamp } = window.GC;
  const PIECES = ['flower', 'plume', 'sands', 'goblet', 'circlet'];

  function level(lv, asc) {
    const l = clamp(Math.round(num(lv, 90)), 1, 100);
    if (l > 90) return String(l);
    let p = Number.isFinite(+asc) ? clamp(Math.round(+asc), 0, 6) : D.CAPS.findIndex(c => l <= c);
    if (p < 0) p = 6;
    return `${l}/${D.CAPS[p]}`;
  }
  function parse(d, L) {
    if (!d || d.format !== 'GOOD' || !Array.isArray(d.characters)) return null;
    const byKey = {};
    L.chars.forEach(c => { if (!String(c.id).includes('-')) byKey[D.goodKey(c.name)] = c; });
    const chars = d.characters.map(gc => {
      let c = gc && byKey[gc.key];
      const tm = String(gc && gc.key || '').match(/^Traveler(Anemo|Geo|Electro|Dendro|Hydro|Pyro|Cryo)$/);
      if (!c && tm) c = L.chars.find(x => x.id === '10000007-' + tm[1].toLowerCase());
      return c ? { gc, c } : null;
    }).filter(Boolean);
    return { chars, weapons: Array.isArray(d.weapons) ? d.weapons : [], artifacts: Array.isArray(d.artifacts) ? d.artifacts : [], skipped: d.characters.length - chars.length };
  }
  function member(m, { gc, c }, file, L) {
    const holder = /^Traveler/.test(gc.key) ? [gc.key, 'Traveler'] : [gc.key]; // the Traveler's gear is listed without an element
    const talent = v => clamp(Math.round(num(v, 1)), 1, 10), tl = gc.talent || {};
    m.aid = c.id; m.lv = level(gc.level, gc.ascension); m.con = clamp(Math.round(num(gc.constellation)), 0, 6);
    m.t = { na: talent(tl.auto), sk: talent(tl.skill), bu: talent(tl.burst) };

    const w = file.weapons.find(y => holder.includes(y.location)), wl = w && L.weapons.find(y => D.goodKey(y.name) === w.key);
    m.w.id = wl ? wl.id : '';
    if (wl) { m.w.lv = level(w.level, w.ascension); m.w.r = clamp(Math.round(num(w.refinement, 1)), 1, 5); }

    const arts = file.artifacts.filter(a => holder.includes(a.location)), n = {};
    arts.forEach(a => { n[a.setKey] = (n[a.setKey] || 0) + 1; });
    const sets = Object.entries(n).filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]).map(([k, cnt]) => ({ s: L.sets.find(s => D.goodKey(s.name) === k), cnt })).filter(y => y.s);
    m.a.s1 = ''; m.a.s2 = '';
    if (sets[0]) { m.a.s1 = sets[0].s.id; m.a.mode = sets[0].cnt >= 4 ? '4' : '22'; if (m.a.mode === '22' && sets[1]) m.a.s2 = sets[1].s.id; }

    m.a.q = 'custom'; // use the file's own substats, not a quality preset
    m.a.sub = { cr: 0, cd: 0, atkP: 0, atk: 0, hpP: 0, hp: 0, defP: 0, def: 0, em: 0, er: 0 };
    m.a.mv = {};
    arts.forEach(a => {
      const key = D.GOOD_STAT[a.mainStatKey], v = D.mainValue(key, num(a.rarity, 5), num(a.level, 20));
      if (a.slotKey === 'flower' || a.slotKey === 'plume') m.a.mv[a.slotKey] = v;
      else if (['sands', 'goblet', 'circlet'].includes(a.slotKey) && key) { m.a[a.slotKey] = a.slotKey === 'goblet' && key === c.el ? 'ele' : key; m.a.mv[a.slotKey] = v; }
      (a.substats || []).forEach(s => { const k = D.GOOD_STAT[s.key]; if (k && k in m.a.sub) m.a.sub[k] += num(s.value); });
    });
    PIECES.forEach(p => { if (!arts.some(a => a.slotKey === p)) m.a.mv[p] = 0; });
    for (const k in m.a.sub) m.a.sub[k] = Math.round(m.a.sub[k] * 10) / 10;
    return m;
  }
  window.GOOD = { parse, member, level };
})();
