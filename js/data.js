// Game data from Project Amber (gi.yatta.moe), loaded live in the visitor's browser and cached for a day.
(function () {
  'use strict';
  const API = 'https://gi.yatta.moe/api/v2/';
  const ASSET = 'https://gi.yatta.moe/assets/UI/';
  const PFX = 'gdps:data:v1:';
  const TTL = 24 * 3600e3;

  const ELMAP = { Fire: 'Pyro', Water: 'Hydro', Wind: 'Anemo', Electric: 'Electro', Grass: 'Dendro', Ice: 'Cryo', Rock: 'Geo' };
  const WTYPE = { WEAPON_SWORD_ONE_HAND: 'Sword', WEAPON_CLAYMORE: 'Claymore', WEAPON_POLE: 'Polearm', WEAPON_CATALYST: 'Catalyst', WEAPON_BOW: 'Bow' };
  const PROP = {
    FIGHT_PROP_HP_PERCENT: 'hpP', FIGHT_PROP_ATTACK_PERCENT: 'atkP', FIGHT_PROP_DEFENSE_PERCENT: 'defP',
    FIGHT_PROP_ELEMENT_MASTERY: 'em', FIGHT_PROP_CHARGE_EFFICIENCY: 'er', FIGHT_PROP_CRITICAL: 'cr', FIGHT_PROP_CRITICAL_HURT: 'cd',
    FIGHT_PROP_HEAL_ADD: 'heal', FIGHT_PROP_PHYSICAL_ADD_HURT: 'Physical', FIGHT_PROP_FIRE_ADD_HURT: 'Pyro', FIGHT_PROP_WATER_ADD_HURT: 'Hydro',
    FIGHT_PROP_ELEC_ADD_HURT: 'Electro', FIGHT_PROP_ICE_ADD_HURT: 'Cryo', FIGHT_PROP_WIND_ADD_HURT: 'Anemo', FIGHT_PROP_ROCK_ADD_HURT: 'Geo',
    FIGHT_PROP_GRASS_ADD_HURT: 'Dendro', FIGHT_PROP_HP: 'hp', FIGHT_PROP_ATTACK: 'atk', FIGHT_PROP_DEFENSE: 'def'
  };
  const PNAME = {
    hpP: 'HP', atkP: 'ATK', defP: 'DEF', em: 'Elemental Mastery', er: 'Energy Recharge', cr: 'CRIT Rate', cd: 'CRIT DMG', heal: 'Healing Bonus',
    Physical: 'Physical DMG Bonus', Pyro: 'Pyro DMG Bonus', Hydro: 'Hydro DMG Bonus', Electro: 'Electro DMG Bonus', Cryo: 'Cryo DMG Bonus',
    Anemo: 'Anemo DMG Bonus', Geo: 'Geo DMG Bonus', Dendro: 'Dendro DMG Bonus', hp: 'HP', atk: 'ATK', def: 'DEF', ele: 'Elemental DMG Bonus'
  };
  const FLAT = new Set(['em', 'hp', 'atk', 'def']);
  const ELNAMES = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo', 'Physical'];

  // ---------- fetching with cache ----------
  const mem = new Map();
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(PFX + k) || 'null'); } catch (e) { return null; } };
  function prune() {
    let n = 0;
    try {
      const ks = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(PFX) && /\/./.test(k.slice(PFX.length))) ks.push(k); }
      ks.forEach(k => { localStorage.removeItem(k); n++; });
    } catch (e) { /* storage unavailable */ }
    return n > 0;
  }
  function lsSet(k, d) {
    const v = JSON.stringify({ t: Date.now(), d });
    for (let i = 0; i < 2; i++) { try { localStorage.setItem(PFX + k, v); return; } catch (e) { if (!prune()) return; } }
  }
  function get(path) {
    if (mem.has(path)) return mem.get(path);
    const p = (async () => {
      const c = lsGet(path);
      if (c && Date.now() - c.t < TTL) return c.d;
      try {
        const r = await fetch(API + path);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        if (!j || !j.data) throw new Error('No data');
        lsSet(path, j.data);
        return j.data;
      } catch (e) {
        if (c) return c.d;
        throw e;
      }
    })();
    mem.set(path, p);
    p.catch(() => mem.delete(path));
    return p;
  }

  // ---------- text ----------
  function clean(s) {
    return String(s == null ? '' : s)
      .replace(/\\n/g, '\n')
      .replace(/\{LAYOUT_PC#([^}]*)\}/g, '$1')
      .replace(/^#(?=\{|\S)/, '')
      .replace(/\{M#([^}]*)\}\{F#([^}]*)\}/g, '$1/$2')
      .replace(/\{LINK#[^}]*\}|\{\/LINK\}/g, '')
      .replace(/\{[A-Z_]+#[^}]*\}/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .trim();
  }
  function fmtParam(v, f) {
    if (!Number.isFinite(v)) return '';
    if (f === 'F1P') return (v * 100).toFixed(1) + '%';
    if (f === 'F2P') return (v * 100).toFixed(2) + '%';
    if (f === 'P') return Math.round(v * 100) + '%';
    if (f === 'F1') return v.toFixed(1);
    if (f === 'F2') return v.toFixed(2);
    if (f === 'I') return String(Math.round(v));
    return String(+v.toFixed(3));
  }
  const fillTemplate = (t, params) => clean(t).replace(/\{param(\d+):([A-Z0-9]+)\}/g, (m, i, f) => fmtParam(params[+i - 1], f));

  // ---------- talent parsing ----------
  const STAT = { 'ATK': 'atk', 'Max HP': 'hp', 'DEF': 'def', 'Elemental Mastery': 'em' };
  const SKIP_LABEL = /Bonus|Increase|Decrease|Reduction|Absorption|Heal|Shield|Regenerat|\bRES\b|Stamina|Cost|Duration|\bCD\b|Cooldown|Energy|Interval|Limit|Count|Speed|Range|Recover|Threshold|Consumption/i;
  const SKIP_VALUE = /Current HP|Bond of Life|Corresponding|Heal|Normal Attack|Charged Attack|\/s\b|[Pp]er Second|Energy|Stamina|Character/;
  function splitTop(s, ch) {
    const out = []; let d = 0, cur = '';
    for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ch && d === 0) { out.push(cur); cur = ''; } else cur += c; }
    out.push(cur); return out;
  }
  function parseValue(val) {
    if (!val || SKIP_VALUE.test(val)) return null;
    const alts = splitTop(val.replace(/\s*\/\s*([A-Za-z][A-Za-z ]*)$/, ' per $1'), '/');
    const res = [];
    for (let a of alts) {
      a = a.trim(); let mult = 1;
      const m = a.match(/^\((.*)\)\s*[×*]\s*(\d+)$/);
      if (m) { a = m[1]; mult = +m[2]; }
      const comps = [];
      for (let c of splitTop(a, '+')) {
        c = c.trim();
        const pm = c.match(/^\{param(\d+):([A-Z0-9]+)\}\s*(.*)$/);
        if (!pm || !/P$/.test(pm[2])) return null;
        let rest = pm[3].trim(), times = 1, per = '';
        const pq = rest.match(/^(.*?)\s*\b[Pp]er\b\s*(.+)$/);
        if (pq) { rest = pq[1].trim(); per = pq[2].trim(); }
        const tm = rest.match(/[×*]\s*(\d+)\s*$/);
        if (tm) { times = +tm[1]; rest = rest.slice(0, tm.index).trim(); }
        let stat = 'atk', el = null;
        if (rest) { if (STAT[rest]) stat = STAT[rest]; else if (ELNAMES.includes(rest)) el = rest; else return null; }
        comps.push({ p: +pm[1] - 1, stat, times: times * mult, el, per });
      }
      if (!comps.length) return null;
      res.push(comps);
    }
    return res;
  }
  function altLabels(label, n) {
    if (n === 1) return [label];
    const words = label.split(' ');
    const wi = words.findIndex(w => w.split('/').length === n);
    if (wi >= 0) return words[wi].split('/').map(part => words.map((w, i) => i === wi ? part : w).join(' '));
    return Array.from({ length: n }, (_, i) => `${label} (${i + 1})`);
  }

  function parseTalents(d, el, weapon) {
    const keys = Object.keys(d.talent || {}).sort((a, b) => a - b);
    const has = k => d.talent[k].promote && Object.keys(d.talent[k].promote).length;
    const act = keys.filter(k => d.talent[k].type === 0 && has(k));
    const bur = keys.filter(k => d.talent[k].type === 1 && has(k));
    const out = [];
    const add = (k, slot) => {
      const t = d.talent[k];
      const lv = Object.keys(t.promote).map(Number).sort((a, b) => a - b);
      const first = t.promote[String(lv[0])] || {};
      const lines = (first.description || []).filter(Boolean).map(line => {
        const [label, tmpl] = line.split('|');
        return { label: clean(label), tmpl: tmpl || '' };
      });
      const entries = [];
      lines.forEach((ln, li) => {
        if (!(/DMG/i.test(ln.label) || /(Charged Attack|Aimed Shot|Plunge|-Hit|DoT)\b/i.test(ln.label)) || SKIP_LABEL.test(ln.label)) return;
        const alts = parseValue(ln.tmpl);
        if (!alts) return;
        // "5%/6% Max HP" names the stat once, after the last value, but it goes for every value on the line
        const last = alts[alts.length - 1], one = last.length && last.every(c => c.stat === last[0].stat) ? last[0].stat : 'atk';
        if (alts.length > 1 && one !== 'atk' && !/ATK/.test(ln.tmpl)) alts.forEach(comps => { if (comps.every(c => c.stat === 'atk')) comps.forEach(c => { c.stat = one; }); });
        const labels = altLabels(ln.label, alts.length);
        alts.forEach((comps, ai) => {
          const groups = {};
          comps.forEach(c => { const g = c.el || ''; (groups[g] = groups[g] || []).push(c); });
          const gk = Object.keys(groups);
          gk.forEach(g => {
            const per = (groups[g].find(c => c.per) || {}).per;
            const lab = labels[ai] + (gk.length > 1 && g ? ` (${g})` : '') + (per ? ` (per ${per.toLowerCase()})` : '');
            const cat = slot === 'na' ? (/Charged|Aimed|Charge/i.test(lab) ? 'ca' : /Plung/i.test(lab) ? 'plunge' : 'na') : slot === 'bu' ? 'burst' : 'skill';
            const physical = slot === 'na' && weapon !== 'WEAPON_CATALYST' && !/Fully-Charged|Charged Aimed|Frostflake|Level [12]/i.test(lab);
            const lm = lab.match(/Lunar-Charged|Lunar-Bloom|Lunar-Crystallize|Stellar Swirl|Stellar-Conduct/i);
            const lunar = lm ? ['Lunar-Charged', 'Lunar-Bloom', 'Lunar-Crystallize', 'Stellar Swirl', 'Stellar-Conduct'].find(x => x.toLowerCase() === lm[0].toLowerCase()) : '';
            entries.push({ id: `${k}.${li}.${ai}.${g}`, label: lab, line: li, cat, el: g || (physical ? 'Physical' : el), parts: groups[g], lunar });
          });
        });
      });
      out.push({ key: k, slot, name: clean(t.name), icon: t.icon, desc: clean(t.description), levels: lv, lines, entries, promote: t.promote });
    };
    act.forEach((k, i) => add(k, i === 0 ? 'na' : i === 1 ? 'sk' : 'alt'));
    bur.forEach(k => add(k, 'bu'));
    return out;
  }
  // Scaling in % at a talent level for one parsed entry.
  function entryScale(t, e, level) {
    const lv = Math.min(Math.max(1, level), t.levels[t.levels.length - 1]);
    const params = (t.promote[String(lv)] || t.promote[String(t.levels[0])] || {}).params || [];
    const sc = { atk: 0, hp: 0, def: 0, em: 0 };
    e.parts.forEach(p => { sc[p.stat] += (params[p.p] || 0) * 100 * p.times; });
    return sc;
  }
  function consBoost(d, talents) {
    const r = { c3: null, c5: null };
    [[2, 'c3'], [4, 'c5']].forEach(([i, k]) => {
      const t = clean(d.constellation && d.constellation[i] && d.constellation[i].description);
      const s = /Level/i.test(t) && (t.match(/Increases the Level of [\s\S]*? by 3/i) || [])[0];
      if (!s) return;
      const hit = talents.find(x => x.slot !== 'alt' && s.includes(x.name));
      r[k] = hit ? hit.slot : /Normal Attack/.test(s) ? 'na' : /Elemental Skill/.test(s) ? 'sk' : /Elemental Burst/.test(s) ? 'bu' : null;
    });
    return r;
  }

  // ---------- characters ----------
  const LEVELS = [[1, 0], [20, 0], [20, 1], [40, 1], [40, 2], [50, 2], [50, 3], [60, 3], [60, 4], [70, 4], [70, 5], [80, 5], [80, 6], [90, 6], [95, 6], [100, 6]];
  const CAPS = [20, 40, 50, 60, 70, 80, 90];
  const lvLabel = ([l, p]) => l > 90 ? String(l) : `${l}/${CAPS[p]}`;
  const LVOPTS = LEVELS.map(lvLabel);
  // Accepts "level/cap" (any level, e.g. "85/90") or "95" / "100". Returns [level, ascension phase].
  function lvParse(s, maxCap = 90) {
    const mm = String(s).match(/^(\d{1,3})(?:\/(\d{2}))?$/);
    let l = mm ? +mm[1] : 90, p = mm && mm[2] ? CAPS.indexOf(+mm[2]) : -1;
    if (!(l >= 1 && l <= 100)) { l = 90; p = 6; }
    const lo = CAPS.findIndex(c => l <= c);
    if (l > 90) p = 6;
    else if (p < 0 || l > CAPS[p] || (p > 0 && l < CAPS[p - 1])) p = lo;
    if (l > maxCap) { l = maxCap; p = CAPS.indexOf(maxCap); }
    else if (CAPS[p] > maxCap) p = CAPS.indexOf(maxCap);
    return [l, p];
  }
  function upgradeStats(up, curves, l, p) {
    const cur = (curves[String(l)] || curves['90']).curveInfos;
    const pr = (up.promote || []).find(x => x.promoteLevel === p) || {};
    const add = pr.addProps || {};
    const out = {};
    (up.prop || []).forEach(x => { out[x.propType] = x.initValue * (cur[x.type] || 1) + (add[x.propType] || 0); });
    return { vals: out, add };
  }
  function charLevelStats(c, curves, l, p) {
    const { vals, add } = upgradeStats(c.raw.upgrade, curves, l, p);
    return { hp: vals.FIGHT_PROP_BASE_HP || 0, atk: vals.FIGHT_PROP_BASE_ATTACK || 0, def: vals.FIGHT_PROP_BASE_DEFENSE || 0, sp: PROP[c.special], spv: add[c.special] || 0 };
  }
  function weaponLevelStats(w, curves, l, p) {
    const { vals } = upgradeStats(w.raw.upgrade, curves, l, p);
    const sub = (w.raw.upgrade.prop || []).find(x => x.propType !== 'FIGHT_PROP_BASE_ATTACK');
    return { atk: vals.FIGHT_PROP_BASE_ATTACK || 0, sp: sub ? PROP[sub.propType] : null, spv: sub ? vals[sub.propType] : 0 };
  }
  const charName = a => {
    if (String(a.id).includes('-')) return `${String(a.id).startsWith('10000005') ? 'Aether' : 'Lumine'} (${ELMAP[a.element]})`;
    return a.name;
  };

  async function loadLists(onProgress) {
    const paths = ['en/avatar', 'en/weapon', 'en/reliquary', 'static/avatarCurve', 'static/weaponCurve'];
    let done = 0;
    const [av, wp, rq, ac, wc] = await Promise.all(paths.map(p => get(p).then(d => { done++; if (onProgress) onProgress(done / paths.length, p); return d; })));
    const chars = Object.values(av.items).filter(a => a.element && ELMAP[a.element]).map(a => ({
      id: String(a.id), name: charName(a), rank: a.rank, el: ELMAP[a.element], weapon: a.weaponType, wname: WTYPE[a.weaponType] || '',
      icon: ASSET + a.icon + '.png', region: a.region, release: a.release, special: a.specialProp
    })).sort((x, y) => (y.release || 0) - (x.release || 0) || x.name.localeCompare(y.name));
    const weapons = Object.values(wp.items).filter(w => +w.id < 100000).map(w => ({ id: String(w.id), name: clean(w.name), rank: w.rank, type: w.type, tname: WTYPE[w.type] || '', sp: PROP[w.specialProp] || null, icon: ASSET + w.icon + '.png' }))
      .sort((x, y) => y.rank - x.rank || x.name.localeCompare(y.name));
    const sets = Object.values(rq.items).map(s => {
      const af = Object.values(s.affixList || {}).map(clean);
      return { id: String(s.id), name: clean(s.name), rarity: Math.max(...(s.levelList || [5])), icon: ASSET + 'reliquary/' + s.icon + '.png', two: af.length > 1 ? af[0] : '', four: af.length > 1 ? af[1] : '', one: af.length === 1 ? af[0] : '', bonus: af.length > 1 ? parse2pc(af[0]) : {} };
    }).sort((x, y) => y.rarity - x.rarity || x.name.localeCompare(y.name));
    return { chars, weapons, sets, curves: { av: ac, w: wc } };
  }
  async function loadChar(id) {
    const d = await get('en/avatar/' + id);
    const el = ELMAP[d.element];
    const talents = parseTalents(d, el, d.weaponType);
    const iconName = String(d.icon || '').replace('UI_AvatarIcon_', '');
    return {
      id: String(id), name: charName(d), raw: d, el, rank: d.rank, weapon: d.weaponType, wname: WTYPE[d.weaponType] || '',
      special: d.specialProp, icon: ASSET + d.icon + '.png', splash: ASSET + 'UI_Gacha_AvatarImg_' + iconName + '.png',
      region: d.region, title: clean(d.fetter && d.fetter.title), detail: clean(d.fetter && d.fetter.detail),
      talents, boost: consBoost(d, talents),
      passives: Object.keys(d.talent).filter(k => d.talent[k].type === 2).map(k => ({ name: clean(d.talent[k].name), desc: clean(d.talent[k].description), icon: ASSET + d.talent[k].icon + '.png' })),
      cons: Object.values(d.constellation || {}).map(c => ({ name: clean(c.name), desc: clean(c.description), icon: ASSET + c.icon + '.png' }))
    };
  }
  async function loadWeapon(id) {
    const d = await get('en/weapon/' + id);
    const af = d.affix ? Object.values(d.affix)[0] : null;
    const maxCap = Math.max(...(d.upgrade.promote || []).map(x => x.unlockMaxLevel || 0), 20);
    return {
      id: String(id), name: clean(d.name), raw: d, rank: d.rank, icon: ASSET + d.icon + '.png', maxCap,
      type: Object.keys(WTYPE).find(k => k === d.type || WTYPE[k] === d.type) || d.type,
      passive: af ? { name: clean(af.name), text: r => clean(af.upgrade[String(r - 1)] || af.upgrade['0'] || '') } : null,
      desc: clean(d.description)
    };
  }

  // ---------- artifacts ----------
  const MAIN = {
    sands: ['atkP', 'hpP', 'defP', 'em', 'er'],
    goblet: ['ele', 'Physical', 'atkP', 'hpP', 'defP', 'em'],
    circlet: ['cr', 'cd', 'atkP', 'hpP', 'defP', 'em', 'heal']
  };
  const MAINV = { hp: 4780, atk: 311, atkP: 0.466, hpP: 0.466, defP: 0.583, em: 186.5, er: 0.518, ele: 0.466, Physical: 0.583, cr: 0.311, cd: 0.622, heal: 0.359 };
  function parse2pc(t) {
    const b = {}; let m;
    const n = s => parseFloat(String(s).replace(/,/g, ''));
    if ((m = t.match(/^ATK \+(\d+(?:\.\d+)?)%/))) b.atkP = n(m[1]) / 100;
    if ((m = t.match(/^HP \+(\d+(?:\.\d+)?)%/))) b.hpP = n(m[1]) / 100;
    if ((m = t.match(/^DEF \+(\d+(?:\.\d+)?)%/))) b.defP = n(m[1]) / 100;
    if ((m = t.match(/Max HP increased by ([\d,]+)\b/))) b.hp = n(m[1]);
    if ((m = t.match(/^DEF increased by (\d+)\./))) b.def = n(m[1]);
    if ((m = t.match(/^CRIT Rate \+(\d+(?:\.\d+)?)%/))) b.cr = n(m[1]) / 100;
    if ((m = t.match(/Elemental Mastery by (\d+)/))) b.em = n(m[1]);
    if ((m = t.match(/^Energy Recharge \+(\d+(?:\.\d+)?)%/))) b.er = n(m[1]) / 100;
    if ((m = t.match(/Normal and Charged Attack DMG \+(\d+(?:\.\d+)?)%/))) { b.na = n(m[1]) / 100; b.ca = n(m[1]) / 100; }
    if ((m = t.match(/Elemental Skill DMG by (\d+(?:\.\d+)?)%/))) b.skill = n(m[1]) / 100;
    if ((m = t.match(/Elemental Burst DMG \+(\d+(?:\.\d+)?)%/))) b.burst = n(m[1]) / 100;
    if ((m = t.match(/Plunging Attack DMG increased by (\d+(?:\.\d+)?)%/))) b.plunge = n(m[1]) / 100;
    if ((m = t.match(/Physical DMG (?:\+|is increased by )(\d+(?:\.\d+)?)%/))) b.Physical = n(m[1]) / 100;
    if ((m = t.match(/^(Pyro|Hydro|Electro|Cryo|Anemo|Geo|Dendro) DMG Bonus \+(\d+(?:\.\d+)?)%/))) b[m[1]] = n(m[2]) / 100;
    if ((m = t.match(/^Gain an? (\d+(?:\.\d+)?)% (Pyro|Hydro|Electro|Cryo|Anemo|Geo|Dendro) DMG Bonus/))) b[m[2]] = n(m[1]) / 100;
    if ((m = t.match(/Healing Bonus \+(\d+(?:\.\d+)?)%/))) b.heal = n(m[1]) / 100;
    return b;
  }

  // First number of the talent line whose label matches re, at a talent level.
  function talentNum(t, re, level) {
    if (!t) return 0;
    const li = t.lines.findIndex(l => re.test(l.label));
    if (li < 0) return 0;
    const m = t.lines[li].tmpl.match(/\{param(\d+):/);
    if (!m) return 0;
    const lv = Math.min(Math.max(1, level), t.levels[t.levels.length - 1]);
    const params = (t.promote[String(lv)] || t.promote[String(t.levels[0])] || {}).params || [];
    return params[+m[1] - 1] || 0;
  }

  // Artifact main stat values: [+0, max level] for 5★ (+20) and 4★ (+16). In-game growth is close to linear.
  const MAIN5 = { hp: [717, 4780], atk: [47, 311], atkP: [0.07, 0.466], hpP: [0.07, 0.466], defP: [0.087, 0.583], em: [28, 186.5], er: [0.078, 0.518], ele: [0.07, 0.466], Physical: [0.087, 0.583], cr: [0.047, 0.311], cd: [0.093, 0.622], heal: [0.054, 0.359] };
  const MAIN4 = { hp: [645, 3571], atk: [42, 232], atkP: [0.063, 0.348], hpP: [0.063, 0.348], defP: [0.079, 0.435], em: [25.2, 139.3], er: [0.07, 0.387], ele: [0.063, 0.348], Physical: [0.079, 0.435], cr: [0.042, 0.232], cd: [0.084, 0.464], heal: [0.048, 0.268] };
  function mainValue(key, rarity, level) {
    const k = ELNAMES.includes(key) && key !== 'Physical' ? 'ele' : key;
    const five = rarity >= 5, tbl = five ? MAIN5 : MAIN4, max = five ? 20 : 16;
    const r = tbl[k]; if (!r) return 0;
    const l = Math.min(Math.max(0, level), max);
    return r[0] + (r[1] - r[0]) * l / max;
  }
  // GOOD format (Genshin Optimizer and scanners) uses PascalCase English names.
  const goodKey = name => String(name).replace(/["“”]/g, '').split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('').replace(/[^A-Za-z0-9]/g, '');
  const GOOD_STAT = {
    hp: 'hp', atk: 'atk', def: 'def', hp_: 'hpP', atk_: 'atkP', def_: 'defP', eleMas: 'em', enerRech_: 'er', critRate_: 'cr', critDMG_: 'cd', heal_: 'heal',
    physical_dmg_: 'Physical', pyro_dmg_: 'Pyro', hydro_dmg_: 'Hydro', electro_dmg_: 'Electro', cryo_dmg_: 'Cryo', anemo_dmg_: 'Anemo', geo_dmg_: 'Geo', dendro_dmg_: 'Dendro'
  };

  // ---------- reading effects out of weapon passive and constellation text ----------
  // Finds plain bonuses (ATK %, CRIT, DMG Bonus by element or attack type, Enemy RES decrease) and two common
  // conversions (ATK from Max HP, ATK from Energy Recharge). It assumes the condition is met and stacks are full.
  // Bespoke mechanics (extra hits, Bond of Life, cooldowns) are left out: they aren't stat bonuses.
  // Each effect: { k, v } with v a fraction for % stats (0.2 = 20%) or a plain number for EM; or
  // { k: 'shred', el, v } for Enemy RES (v in points); or { k: 'conv', from: 'hp'|'er', v, cap }.
  const FX_ELN = ['Pyro', 'Hydro', 'Electro', 'Cryo', 'Anemo', 'Geo', 'Dendro'];
  const FX_NUM = '(\\d+(?:\\.\\d+)?(?:\\/\\d+(?:\\.\\d+)?)*)';           // also "8/16/28", read as the highest
  const top = s => Math.max(...s.split('/').map(Number));
  const FX_STAT = '(CRIT Rate|CRIT DMG|Energy Recharge|Elemental Mastery|Max HP|HP|ATK|DEF)';
  const FX_STATK = { 'CRIT Rate': 'cr', 'CRIT DMG': 'cd', 'Energy Recharge': 'er', 'Elemental Mastery': 'em', 'Max HP': 'hpP', HP: 'hpP', ATK: 'atkP', DEF: 'defP' };
  const FX_ATT = '((?:(?:Normal|Charged|Plunging) Attacks?|Elemental Skills?|Elemental Bursts?)(?:(?:,| and| or|, and)+ (?:(?:Normal|Charged|Plunging) Attacks?|Elemental Skills?|Elemental Bursts?))*|Normal and Charged Attacks?)';
  const catsOf = s => { const o = []; if (/Normal/i.test(s)) o.push('na'); if (/Charged/i.test(s)) o.push('ca'); if (/Plunging/i.test(s)) o.push('plunge'); if (/Skill/i.test(s)) o.push('skill'); if (/Burst/i.test(s)) o.push('burst'); return o; };
  const FX_ELW = `(${FX_ELN.join('|')}|Physical|Elemental|All Elemental)`;
  const RARE = /lethal|drops? below|falls? below|less than (?:25|30)%|upon defeating|defeat(?:s|ing)? an? (?:enemy|opponent)|is revived|would be defeated/i;
  const OTHERS = /excluding|not including|other party members|other nearby party members|the next character to take the field/i;
  const cacheFx = new Map();
  function readEffects(text) {
    if (!text) return [];
    if (cacheFx.has(text)) return cacheFx.get(text);
    const out = [], sents = String(text).split(/(?<=[.!])\s+|\n+/), rareAll = RARE.test(text);
    sents.forEach((s0, i) => {
      const next = sents[i + 1] || '';
      if (OTHERS.test(s0)) return;
      if (/for every [\d,]+ (?:points? of )?(?:Max HP|HP|ATK|DEF|Elemental Mastery|Energy Recharge)|per [\d,]+ (?:Max HP|HP|ATK|DEF|Elemental Mastery)/i.test(s0)) return;
      let s = s0;
      const stacks = (() => { const m = (s + ' ' + next).match(/(?:up to|maximum of|max(?:imum)?) (\d+) stacks|stacks? up to (\d+) times|can stack (\d+) times/i); return m ? +(m[1] || m[2] || m[3]) : 1; })();
      const capM = (s + ' ' + next).match(/maximum[^.]*?(?:is|of) (\d+(?:\.\d+)?)%/i);
      const perEnemy = /for (?:every|each) opponent|per opponent|each opponent/i.test(s);   // one target assumed
      const perStack = !perEnemy && (/\b(?:each|every|per) (?:stack|point)|for each|for every|each stack|per stack/i.test(s) || stacks > 1);
      const val = n => { let v = top(n); if (perStack) { if (capM) v = +capM[1]; else if (stacks > 1) v *= stacks; } return v; };
      const rare = rareAll;
      const push = e => out.push(Object.assign(e, { src: s0.trim(), rare }));
      const eat = (rx, f) => { s = s.replace(rx, (...m) => { const off = m[m.length - 2], str = m[m.length - 1]; const w = (str.slice(Math.max(0, off - 32), off).match(/([A-Za-z'’-]+)\s*$/) || [])[1] || ''; f(m, w); return ' · '; }); };
      const generic = w => !w || /^(the|all|their|its|his|her|wielder's|character's|equipping|this|deal|deals|dealt|and|of|by|to|will|be|is|are|gain|gains|nearby|opponents)$/i.test(w);
      // conversions first, so their "% of" numbers aren't read as plain bonuses
      eat(new RegExp(`ATK Bonus based on ${FX_NUM}% of (?:the wielder's |the character's |their |his |her )?Max HP`, 'gi'), m => push({ k: 'conv', from: 'hp', v: top(m[1]) / 100 }));
      eat(new RegExp(`ATK (?:is )?increased by ${FX_NUM}% of Energy Recharge over the base 100%`, 'gi'), m => { const c = (s0 + ' ' + next).match(/maximum bonus of (\d+(?:\.\d+)?)% ATK/i); push({ k: 'conv', from: 'er', v: top(m[1]) / 100, cap: c ? +c[1] / 100 : 9 }); });
      eat(new RegExp(`${FX_NUM}% of [^.]*?(?:ATK|HP|DEF|Elemental Mastery|Energy Recharge)`, 'gi'), () => { });
      // enemy RES decrease
      eat(new RegExp(`(?:decreases?|reduces?|lowers?)[^.]{0,40}?${FX_ELW} RES by ${FX_NUM}%`, 'gi'), m => push({ k: 'shred', el: m[1], v: val(m[2]) }));
      eat(new RegExp(`${FX_ELW} RES (?:is |are )?(?:reduced|decreased|lowered) by ${FX_NUM}%`, 'gi'), m => push({ k: 'shred', el: m[1], v: val(m[2]) }));
      eat(/(?:increas\w*|grants?)[^.]{0,40}?(?:All Elemental|Physical|Elemental) RES[^.]*/gi, () => { });   // own RES, not damage
      // attack-type DMG and CRIT Rate
      eat(new RegExp(`CRIT Rate of (?:her |his |their )?Charged Attacks? (?:is )?(?:increased|increases) by ${FX_NUM}%`, 'gi'), m => push({ k: 'cca', v: val(m[1]) / 100 }));
      eat(new RegExp(`${FX_ATT} DMG (?:dealt )?(?:is |are )?(?:increased|increases|raised|boosted) by ${FX_NUM}%`, 'gi'), m => catsOf(m[1]).forEach(k => push({ k, v: val(m[2]) / 100 })));
      eat(new RegExp(`DMG (?:dealt )?(?:by|of) (?:the wielder's |their |its |her |his )?${FX_ATT} (?:is |are )?(?:increased|increases) by ${FX_NUM}%`, 'gi'), m => catsOf(m[1]).forEach(k => push({ k, v: val(m[2]) / 100 })));
      eat(new RegExp(`increases? (?:the )?(?:DMG (?:dealt )?(?:by|of) )?${FX_ATT} DMG by ${FX_NUM}%`, 'gi'), m => catsOf(m[1]).forEach(k => push({ k, v: val(m[2]) / 100 })));
      eat(new RegExp(`${FX_ATT} (?:gain|deal|have)s? (?:a |an )?${FX_NUM}% (?:increased )?DMG(?: Bonus)?`, 'gi'), m => catsOf(m[1]).forEach(k => push({ k, v: val(m[2]) / 100 })));
      // element DMG Bonus
      const elKey = (el, ctx) => el === 'Physical' ? ['Physical'] : el === 'Elemental' || el === 'All Elemental' ? (/all elements|all Elemental/i.test(ctx) ? ['allEle'] : ['ele']) : [el];
      eat(new RegExp(`${FX_NUM}% ${FX_ELW} DMG Bonus(?: for all elements| for the character's Elemental Type)?`, 'gi'), m => elKey(m[2], m[0]).forEach(k => push({ k, v: val(m[1]) / 100 })));
      eat(new RegExp(`${FX_ELW} DMG(?: Bonus)? (?:dealt )?(?:is |are )?(?:increased|increases) by ${FX_NUM}%`, 'gi'), m => elKey(m[1], m[0]).forEach(k => push({ k, v: val(m[2]) / 100 })));
      eat(new RegExp(`increases? (?:\\w+ )?${FX_ELW} DMG(?: Bonus)? by ${FX_NUM}%`, 'gi'), m => elKey(m[1], m[0]).forEach(k => push({ k, v: val(m[2]) / 100 })));
      // DMG on every hit
      eat(new RegExp(`DMG (?:dealt )?(?:by (?:the |this |its |that )?(?:wielder|character|equipping character|equipper|active character)[^.]{0,30}? )?(?:is |are )?(?:increased|increases) by ${FX_NUM}%`, 'gi'), (m, w) => { if (generic(w)) push({ k: 'all', v: val(m[1]) / 100 }); });
      eat(new RegExp(`(?:increases?|gains?|obtains?) (?:a |an )?(?:all )?DMG(?: Bonus)?(?: dealt)? (?:by |of )${FX_NUM}%`, 'gi'), (m, w) => { if (generic(w)) push({ k: 'all', v: val(m[1]) / 100 }); });
      eat(new RegExp(`(?:gains?|obtains?|receives?) (?:a |an )?${FX_NUM}% (?:all )?DMG Bonus`, 'gi'), m => push({ k: 'all', v: val(m[1]) / 100 }));
      // plain stats
      const st = (name, n, pct) => { const k = FX_STATK[name]; if (!k) return; let v = val(n); if (k === 'em') { if (pct) return; } else v /= 100; push({ k, v }); };
      eat(new RegExp(`(?:increases? |gains? |obtains? )?(?:the wielder's |the character's |their |his |her |its )?${FX_STAT} (?:is |are )?(?:increased|increases|raised|boosted) by ${FX_NUM}(%?)(?! of)`, 'gi'), m => st(m[1], m[2], m[3]));
      eat(new RegExp(`increases? (?:the wielder's |the character's |their |his |her |all party members' |nearby party members' |[A-Z][\\w-]+(?: [A-Z][\\w-]+)?'s )?${FX_STAT} by ${FX_NUM}(%?)(?! of)`, 'gi'), m => st(m[1], m[2], m[3]));
      eat(new RegExp(`increases? the ${FX_STAT} of [^.]{1,60}? by ${FX_NUM}(%?)`, 'gi'), m => st(m[1], m[2], m[3]));
      eat(new RegExp(`(?:gains?|obtains?|receives?|grants?) (?:a |an )?${FX_NUM}% (?:increased |bonus |additional |extra )?${FX_STAT}(?! Bonus based)`, 'gi'), m => st(m[2], m[1], '%'));
      eat(new RegExp(`${FX_NUM}% (?:increased|bonus|additional|extra) ${FX_STAT}`, 'gi'), m => st(m[2], m[1], '%'));
      eat(new RegExp(`(?:gains?|obtains?) ${FX_NUM} (?:Elemental Mastery|EM)`, 'gi'), m => push({ k: 'em', v: val(m[1]) }));
      eat(new RegExp(`Elemental Mastery (?:is )?(?:increased )?by ${FX_NUM}(?!%)`, 'gi'), m => push({ k: 'em', v: val(m[1]) }));
    });
    // a sentence can repeat the same number in a summary; keep one of each
    const seen = new Set(), res = out.filter(e => { const key = `${e.k}|${e.el || ''}|${e.from || ''}|${e.v}`; if (seen.has(key)) return false; seen.add(key); return true; });
    cacheFx.set(text, res);
    return res;
  }

  window.GD = { API, ASSET, ELMAP, WTYPE, PROP, PNAME, FLAT, LEVELS, LVOPTS, CAPS, MAIN, MAINV, get, clean, fillTemplate, fmtParam, parseTalents, entryScale, consBoost, lvParse, charLevelStats, weaponLevelStats, loadLists, loadChar, loadWeapon, parse2pc, talentNum, mainValue, goodKey, GOOD_STAT, readEffects };
})();
