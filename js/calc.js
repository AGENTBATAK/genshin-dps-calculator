// Damage formulas. Pure functions, no page code.
// Sources: Genshin Impact Wiki "Damage" and "Elemental Reaction/Level Scaling" (checked 20 Dec 2026).
(function () {
  'use strict';

  // Character level multiplier, Lv. 1-100 (wiki; Lv. 91-94 and 96-99 from the genshin-calc-core datamined table).
  const LV = [17.165605, 18.535048, 19.904854, 21.274903, 22.6454, 24.649613, 26.640643, 28.868587, 31.367679, 34.143343,
    37.201, 40.66, 44.446668, 48.563519, 53.74848, 59.081897, 64.420047, 69.724455, 75.123137, 80.584775,
    86.112028, 91.703742, 97.244628, 102.812644, 108.409563, 113.201694, 118.102906, 122.979318, 129.72733, 136.29291,
    142.67085, 149.029029, 155.416987, 161.825495, 169.106313, 176.518077, 184.072741, 191.709518, 199.556908, 207.382042,
    215.3989, 224.165667, 233.50216, 243.350573, 256.063067, 268.543493, 281.526075, 295.013648, 309.067188, 323.601597,
    336.757542, 350.530312, 364.482705, 378.619181, 398.600417, 416.398254, 434.386996, 452.951051, 472.606217, 492.88489,
    513.568543, 539.103198, 565.510563, 592.538753, 624.443427, 651.470148, 679.49683, 707.79406, 736.671422, 765.640231,
    794.773403, 824.677397, 851.157781, 877.74209, 914.229123, 946.746752, 979.411386, 1011.223022, 1044.791746, 1077.443668,
    1109.99754, 1142.976615, 1176.369483, 1210.184393, 1253.835659, 1288.952801, 1325.484092, 1363.456928, 1405.097377, 1446.853458,
    1462.788, 1475.6956, 1497.9644, 1516.9423, 1561.468, 1593.5062, 1621.0258, 1643.8679, 1662.1382, 1674.8092];

  const ELS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo', 'Physical'];
  const TRANS = {
    Swirl: { k: 0.6, el: null }, Overloaded: { k: 2.75, el: 'Pyro' }, Superconduct: { k: 1.5, el: 'Cryo' },
    'Electro-Charged': { k: 2, el: 'Electro' }, Shattered: { k: 3, el: 'Physical' }, Burning: { k: 0.25, el: 'Pyro' },
    Bloom: { k: 2, el: 'Dendro' }, Hyperbloom: { k: 3, el: 'Dendro' }, Burgeon: { k: 3, el: 'Dendro' }, 'Sea-Dyed Foam': { k: 0, el: 'Physical' }
  };
  const LSD = {
    'Lunar-Charged': { k: 3, el: 'Electro' }, 'Lunar-Bloom': { k: 1, el: 'Dendro' }, 'Lunar-Crystallize': { k: 1.6, el: 'Geo' },
    'Stellar Swirl': { k: 1, el: 'Cryo' }, 'Stellar-Conduct': { k: 0, el: 'Electro' }
  };
  const LSI = {
    'Lunar-Charged': { k: 3, el: 'Electro', els: ['Hydro', 'Electro'] },
    'Lunar-Crystallize': { k: 1.6, el: 'Geo', els: ['Hydro', 'Geo'] },
    'Stellar Swirl (initial)': { k: 0.75, el: 'Cryo', els: ['Cryo', 'Anemo'] },
    'Stellar Swirl (Lv. 1)': { k: 2, el: 'Cryo', els: ['Cryo', 'Anemo'] },
    'Stellar Swirl (Lv. 2)': { k: 3, el: 'Cryo', els: ['Cryo', 'Anemo'] }
  };
  const W = [0.6, 0.3, 0.05, 0.05];

  const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lvm = l => LV[clamp(Math.round(num(l, 90)), 1, 100) - 1];
  const resMult = r => r < 0 ? 1 - r / 2 : r < 0.75 ? 1 - r : 1 / (4 * r + 1);
  const defMult = (cl, el, red, ign) => {
    const k = (1 - Math.min(red, 0.9)) * (1 - clamp(ign, 0, 1));
    return (cl + 100) / ((cl + 100) + k * (el + 100));
  };
  const emAmp = m => m > 0 ? 2.78 * m / (m + 1400) : 0;
  const emCat = m => m > 0 ? 5 * m / (m + 1200) : 0;
  const emTr = m => m > 0 ? 16 * m / (m + 2000) : 0;
  const emLS = m => m > 0 ? 6 * m / (m + 2000) : 0;
  const ampK = (rx, el) => rx === 'vaporize' ? (el === 'Hydro' ? 2 : el === 'Pyro' ? 1.5 : 0)
    : rx === 'melt' ? (el === 'Pyro' ? 2 : el === 'Cryo' ? 1.5 : 0) : 0;
  const catK = (rx, el) => rx === 'aggravate' && el === 'Electro' ? 1.15 : rx === 'spread' && el === 'Dendro' ? 1.25 : 0;

  function rxOpts(el) {
    const o = [['none', 'No reaction']];
    if (el === 'Pyro') o.push(['vaporize', 'Vaporize (×1.5)'], ['melt', 'Melt (×2)']);
    if (el === 'Hydro') o.push(['vaporize', 'Vaporize (×2)']);
    if (el === 'Cryo') o.push(['melt', 'Melt (×1.5)']);
    if (el === 'Electro') o.push(['aggravate', 'Aggravate']);
    if (el === 'Dendro') o.push(['spread', 'Spread']);
    return o;
  }
  const transEl = h => h.type === 'Swirl' ? h.sel : TRANS[h.type].el;
  function chainOpts(h) {
    const o = [['none', 'Nothing']];
    if (h.type !== 'Swirl' && h.type !== 'Burning') return o;
    const el = transEl(h);
    if (el === 'Pyro') o.push(['vaporize', 'Vaporize (×1.5)'], ['melt', 'Melt (×2)']);
    if (el === 'Hydro') o.push(['vaporize', 'Vaporize (×2)']);
    if (el === 'Cryo') o.push(['melt', 'Melt (×1.5)']);
    if (el === 'Electro') o.push(['aggravate', 'Aggravate']);
    return o;
  }
  const crit = (nc, cr, cd) => { nc = Math.max(0, nc); cr = clamp(cr, 0, 1); return { nc, cr: nc * (1 + cd), avg: nc * (1 + cr * cd), rate: cr }; };

  const at = (o, k) => o && num(o[k]) || 0;
  const rxd = (f, t) => at(f.rxd, String(t).replace(/ \(.*/, ''));  // the character's own bonus for that Lunar or Stellar reaction
  // h: hit row. sc: scaling in % {atk,hp,def,em}. team: [{id, st}] where st = final stats.
  // st: {lvl, el, atk, hp, def, em, cr, cd (fractions), dmg:{Element: fraction}, all, cat:{na,ca,plunge,skill,burst}}
  //     ecd: extra CRIT DMG by element, rxt: extra reaction bonus by reaction
  // E: enemy {lvl, dr, di, red, res:{el:%}, shred:{el:%}}
  // A row can react on only some of its hits: rxs is that share, and the average blends reacting and plain hits.
  function hit(h, sc, team, E) {
    const r = hit1(h, sc, team, E), s = h.rxs == null ? 1 : clamp(num(h.rxs, 1), 0, 1);
    if (h.kind !== 'talent' || h.rx === 'none' || s >= 1 || r.warn) return r;
    const p = hit1({ ...h, rx: 'none' }, sc, team, E);
    r.avg = s * r.avg + (1 - s) * p.avg;
    for (const k in r.per) r.per[k] = r.avg;
    return r;
  }
  function hit1(h, sc, team, E) {
    const res = el => resMult((num(E.res[el], 10) - num(E.shred[el])) / 100);
    if (h.kind === 'lsi') {
      const t = LSI[h.type], ps = [];
      team.forEach(m => {
        const k = h.co && h.co[m.id]; if (!k || !k.on || !m.st) return;
        const f = m.st;
        ps.push({ id: m.id, v: Math.max(0, t.k * lvm(f.lvl) * (1 + h.bb / 100) * (1 + emLS(f.em) + rxd(f, h.type) + (h.rxb + num(k.b)) / 100) * (1 + h.elev / 100) * res(t.el)), cr: clamp(f.cr, 0, 1), cd: f.cd });
      });
      if (!ps.length) return { nc: 0, cr: 0, avg: 0, el: t.el, per: {}, warn: 'Tick at least one character who applied the elements.' };
      const sum = vals => vals.slice().sort((a, b) => b - a).reduce((a, v, r) => a + v * (W[r] || 0), 0);
      const per = {}; let avg = 0;
      for (let m = 0; m < 1 << ps.length; m++) {
        let p = 1;
        const vals = ps.map((q, i) => { const on = (m >> i) & 1; p *= on ? q.cr : 1 - q.cr; return q.v * (on ? 1 + q.cd : 1); });
        if (!p) continue;
        vals.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).forEach(([v, i], r) => { const x = p * v * (W[r] || 0); avg += x; per[ps[i].id] = (per[ps[i].id] || 0) + x; });
      }
      return { nc: sum(ps.map(q => q.v)), cr: sum(ps.map(q => q.v * (1 + q.cd))), avg, el: t.el, per, rate: null };
    }
    const m = team.find(x => x.id === h.c && x.st);
    if (!m) return { nc: 0, cr: 0, avg: 0, el: h.el, per: {}, warn: 'Pick a character for this hit.' };
    const f = m.st;
    const base = ((sc.atk || 0) * f.atk + (sc.hp || 0) * f.hp + (sc.def || 0) * f.def + (sc.em || 0) * f.em) / 100;
    let r, el = h.el;
    if (h.kind === 'talent') {
      let flat = h.flat + (el === 'Geo' ? num(f.geoF) : 0) + num(h.xf), amp = 1;   // xf: flat DMG this hit gets from teammates, such as Icy Quills
      const ak = ampK(h.rx, el), ck = catK(h.rx, el);
      if (ak) amp = ak * (1 + emAmp(f.em) + h.rxb / 100 + at(f.rxt, h.rx));
      if (ck) flat += ck * lvm(f.lvl) * (1 + emCat(f.em) + h.rxb / 100 + at(f.rxt, h.rx));
      const db = Math.max(0, 1 + (f.dmg[el] || 0) + f.all + (f.cat[h.cat] || 0) + h.bonus / 100 - E.red / 100);
      const nc = (base * h.bm / 100 + flat) * db * (1 + h.elev / 100) * defMult(f.lvl, E.lvl, E.dr / 100, (E.di + h.ign) / 100) * res(el) * amp;
      r = crit(nc, f.cr + (f.ccr[h.cat] || 0) + h.cr / 100, f.cd + at(f.ecd, el) + h.cd / 100);
    } else if (h.kind === 'trans') {
      const t = TRANS[h.type]; el = transEl(h);
      let b = t.k * lvm(f.lvl) * (1 + emTr(f.em) + h.rxb / 100 + at(f.rxt, h.type)) + h.rf + at(f.rfl, h.type), amp = 1;
      const ak = ampK(h.chain, el);
      if (ak) amp = ak * (1 + emAmp(f.em) + h.cb / 100);
      if (h.chain === 'aggravate' && el === 'Electro') b += 1.15 * lvm(f.lvl) * (1 + emCat(f.em) + h.cb / 100);
      r = crit(b * res(el) * amp, h.tcr / 100, h.tcd / 100);
      if (!(h.tcr > 0)) r.rate = null;
    } else {
      const t = LSD[h.type];
      const k = h.type === 'Stellar-Conduct' ? (h.rec >= 1 ? 1.4 + 0.05 * Math.min(Math.floor(h.rec), 12) : 1) : t.k;
      const nc = (k * base * h.bm / 100 * (1 + h.bb / 100) * (1 + emLS(f.em) + rxd(f, h.type) + h.rxb / 100) + h.rf + num(h.rfs) / 100 * f.def + at(f.rfl, h.type)) * (1 + h.elev / 100) * res(el);
      r = crit(nc, f.cr + at(f.rcr, h.type) + h.cr / 100, f.cd + at(f.rcd, h.type) + h.cd / 100);
    }
    r.el = el; r.per = { [m.id]: r.avg };
    return r;
  }

  window.GC = { LV, ELS, TRANS, LSD, LSI, W, num, clamp, lvm, resMult, defMult, emAmp, emCat, emTr, emLS, ampK, catK, rxOpts, chainOpts, transEl, hit };
})();
