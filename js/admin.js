// Admin page: edits site.json (videos, endgame guides, maintenance, version) and saves it to the site's GitHub
// repository through the GitHub contents API with the owner's own access token, or downloads it.
(function () {
  'use strict';
  // GitHub Pages can't send anti-framing headers, so refuse to run inside another site's frame (clickjacking).
  if (window.top !== window.self) { document.body.textContent = 'Open the admin page directly, not inside another site.'; return; }
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GH_KEY = 'gdps-admin:gh', TOKEN_KEY = 'gdps-admin:token';
  const isId = v => /^[\w-]{11}$/.test(v || '');
  // Accepts a bare ID or any YouTube link (watch, youtu.be, shorts, embed, live).
  const toId = v => { v = String(v || '').trim(); if (isId(v)) return v; const m = v.match(/(?:v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/); return m ? m[1] : ''; };
  const thumb = id => isId(id) ? `<img class="ad-th" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy">` : '<span class="ad-th none">No video</span>';
  const watch = id => isId(id) ? `<a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Open on YouTube</a>` : '';

  // ---------- state ----------
  let cfg = null, sha = null, saved = '';
  const S = () => ({
    version: cfg.version, notes: cfg.notes, maintenance: cfg.maintenance,
    videos: { hero: cfg.hero, duo: cfg.duo.filter(d => d.name.trim()).map(d => ({ name: d.name.trim(), start: Math.max(0, Math.floor(+d.start) || 0) })), gallery: cfg.gallery.filter(g => isId(g.id)), characters: Object.fromEntries(cfg.chars.filter(c => c.name.trim() && isId(c.id)).map(c => [c.name.trim(), c.id]).sort((a, b) => a[0].localeCompare(b[0]))) },
    endgame: cfg.endgame.map(g => ({ title: g.title, search: g.search, videos: g.videos.filter(v => isId(v.id)) }))
  });
  const json = () => JSON.stringify(S(), null, 2) + '\n';
  function fromSite(j) {
    const v = j.videos || {};
    const mt = j.maintenance && typeof j.maintenance === 'object' ? j.maintenance : { on: !!j.maintenance, message: j.message || '', until: j.until || '' };
    cfg = {
      version: String(j.version || '1.0.0'), notes: Array.isArray(j.notes) ? j.notes.map(String) : [],
      maintenance: { on: !!mt.on, message: String(mt.message || ''), until: String(mt.until || '') },
      hero: isId(v.hero) ? v.hero : '',
      duo: [0, 1].map(i => { const d = (Array.isArray(v.duo) ? v.duo : [])[i] || {}; return { name: String(d.name || ''), start: d.start || 0 }; }),
      gallery: (Array.isArray(v.gallery) ? v.gallery : []).map(g => ({ id: g.id || '', title: g.title || '' })),
      chars: Object.entries(v.characters || {}).map(([name, id]) => ({ name, id })),
      endgame: (Array.isArray(j.endgame) ? j.endgame : []).map(g => ({ title: g.title || '', search: g.search || '', videos: (g.videos || []).map(x => ({ id: x.id || '', title: x.title || '', by: x.by || '' })) }))
    };
    render(); saved = json(); markDirty();
  }
  const status = (msg, kind) => { const s = $('#status'); s.textContent = msg; s.dataset.kind = kind || ''; s.closest('section').scrollIntoView({ block: 'nearest' }); };
  function markDirty() {
    if (!cfg) return;
    const now = json(), d = $('#dirty');
    d.textContent = now === saved ? 'No unsaved changes' : 'Unsaved changes';
    d.classList.toggle('on', now !== saved);
    $('#json').textContent = now;
  }

  // ---------- render ----------
  const vidField = (id, path, label) => `<div class="vf"><label class="f"><span>${label}</span><input data-vid="${path}" value="${esc(id)}" placeholder="Paste a YouTube link" spellcheck="false"></label><div class="vf-prev">${thumb(id)}${watch(id)}</div></div>`;
  function render() {
    // maintenance
    $('#mt-pill').textContent = cfg.maintenance.on ? 'On: visitors see the maintenance screen' : 'Off';
    $('#mt-pill').classList.toggle('on', cfg.maintenance.on);
    $('#mt-msg').value = cfg.maintenance.message;
    $('#mt-until').value = cfg.maintenance.until ? toLocalInput(cfg.maintenance.until) : '';
    $('#ver').value = cfg.version; $('#notes').value = cfg.notes.join('\n');
    $('#hero').innerHTML = vidField(cfg.hero, 'hero', 'Video link or ID');
    $('#duo').innerHTML = ['Left', 'Right'].map((l, i) => `<label class="f"><span>${l} character</span><input data-k="duo.${i}.name" value="${esc(cfg.duo[i].name)}" list="charnames"></label><label class="f"><span>${l} video starts at (seconds)</span><input type="number" min="0" data-k="duo.${i}.start" value="${esc(cfg.duo[i].start)}"></label>`).join('');
    $('#gallery').innerHTML = cfg.gallery.map((g, i) => `<div class="ad-item">${vidField(g.id, `gallery.${i}.id`, 'Video')}<label class="f"><span>Title</span><input data-k="gallery.${i}.title" value="${esc(g.title)}"></label>
      <div class="ad-ops"><button type="button" class="sec sm" data-move="gallery.${i}.-1" aria-label="Move up">↑</button><button type="button" class="sec sm" data-move="gallery.${i}.1" aria-label="Move down">↓</button><button type="button" class="sec sm" data-del="gallery.${i}">Remove</button></div></div>`).join('') || '<p class="note">No trailers yet.</p>';
    renderChars();
    $('#endgame').innerHTML = cfg.endgame.map((g, gi) => `<div class="ad-eg"><div class="ad-grid"><label class="f"><span>Section title</span><input data-k="endgame.${gi}.title" value="${esc(g.title)}"></label><label class="f"><span>"Newest on YouTube" search</span><input data-k="endgame.${gi}.search" value="${esc(g.search)}"></label></div>
      ${g.videos.map((v, vi) => `<div class="ad-item">${vidField(v.id, `endgame.${gi}.videos.${vi}.id`, 'Video')}<label class="f"><span>Title</span><input data-k="endgame.${gi}.videos.${vi}.title" value="${esc(v.title)}"></label><label class="f"><span>Creator</span><input data-k="endgame.${gi}.videos.${vi}.by" value="${esc(v.by)}"></label><div class="ad-ops"><button type="button" class="sec sm" data-del="endgame.${gi}.videos.${vi}">Remove</button></div></div>`).join('')}
      <div class="acts"><button type="button" class="sec sm" data-egadd="${gi}">Add a video</button><button type="button" class="sec sm" data-del="endgame.${gi}">Remove this section</button></div></div>`).join('') || '<p class="note">No sections yet.</p>';
    markDirty();
  }
  function renderChars() {
    const q = $('#ch-q').value.trim().toLowerCase();
    const rows = cfg.chars.map((c, i) => [c, i]).filter(([c]) => !q || c.name.toLowerCase().includes(q));
    $('#chars').innerHTML = rows.map(([c, i]) => `<div class="ad-item ad-ch"><label class="f"><span>Character</span><input data-k="chars.${i}.name" value="${esc(c.name)}" list="charnames"></label>${vidField(c.id, `chars.${i}.id`, 'Video')}<div class="ad-ops"><button type="button" class="sec sm" data-del="chars.${i}">Remove</button></div></div>`).join('') || '<p class="note">No characters match.</p>';
    const have = new Set(cfg.chars.map(c => c.name)), missing = NAMES.filter(n => !have.has(n));
    $('#ch-count').textContent = `${cfg.chars.length} characters have an intro video.` + (NAMES.length ? ` Without one: ${missing.length ? missing.join(', ') : 'none'}.` : '');
  }

  // ---------- editing ----------
  const getPath = p => p.split('.').reduce((o, k) => o && o[k], cfg);
  const setPath = (p, v) => { const ks = p.split('.'), last = ks.pop(); const o = ks.reduce((o, k) => o[k], cfg); o[last] = v; };
  document.addEventListener('input', e => {
    const t = e.target; if (!cfg) return;
    if (t.id === 'ch-q') { renderChars(); return; }
    if (t.id === 'mt-msg') cfg.maintenance.message = t.value;
    else if (t.id === 'mt-until') cfg.maintenance.until = t.value ? new Date(t.value).toISOString() : '';
    else if (t.id === 'ver') cfg.version = t.value.trim();
    else if (t.id === 'notes') cfg.notes = t.value.split('\n').map(s => s.trim()).filter(Boolean);
    else if (t.dataset.k) setPath(t.dataset.k, t.value);
    else if (t.dataset.vid) {
      const id = toId(t.value); t.classList.toggle('bad', !!t.value.trim() && !id);
      setPath(t.dataset.vid, id || '');
      const prev = t.closest('.vf').querySelector('.vf-prev'); prev.innerHTML = thumb(id) + watch(id);
    }
    markDirty();
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.del) { const ks = b.dataset.del.split('.'), i = +ks.pop(); getPath(ks.join('.')).splice(i, 1); render(); return; }
    if (b.dataset.move) { const ks = b.dataset.move.split('.'), d = +ks.pop(), i = +ks.pop(), arr = getPath(ks.join('.')), j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; render(); return; }
    if (b.dataset.egadd) { cfg.endgame[+b.dataset.egadd].videos.push({ id: '', title: '', by: '' }); render(); return; }
    if (b.dataset.add != null) { const m = +b.dataset.add; cfg.maintenance.until = m ? new Date(Date.now() + m * 60000).toISOString() : ''; render(); return; }
    switch (b.id) {
      case 'gal-add': cfg.gallery.push({ id: '', title: '' }); render(); break;
      case 'ch-add': cfg.chars.unshift({ name: '', id: '' }); $('#ch-q').value = ''; render(); document.querySelector('#chars input')?.focus(); break;
      case 'eg-add': cfg.endgame.push({ title: 'New section', search: '', videos: [] }); render(); break;
      case 'ver-bump': { const p = cfg.version.split('.').map(n => parseInt(n, 10) || 0); while (p.length < 3) p.push(0); p[2]++; cfg.version = p.join('.'); render(); break; }
      case 'mt-start': cfg.maintenance.on = true; render(); await publish('Start maintenance'); break;
      case 'mt-end': cfg.maintenance.on = false; render(); await publish('End maintenance'); break;
      case 'save': await publish('Update site settings'); break;
      case 'dl': download(); break;
      case 'gh-load': await loadGitHub(); break;
      case 'live-load': await loadLive(); break;
      case 'gh-forget': localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); $('#gh-token').value = ''; status('Token removed from this browser.'); break;
    }
  });
  addEventListener('beforeunload', e => { if (cfg && json() !== saved) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- GitHub ----------
  const gh = () => ({ owner: $('#gh-owner').value.trim(), repo: $('#gh-repo').value.trim(), branch: $('#gh-branch').value.trim() || 'main', path: $('#gh-path').value.trim() || 'site.json', token: $('#gh-token').value.trim() });
  function rememberGh() {
    const g = gh();
    localStorage.setItem(GH_KEY, JSON.stringify({ owner: g.owner, repo: g.repo, branch: g.branch, path: g.path }));
    if ($('#gh-remember').checked) { localStorage.setItem(TOKEN_KEY, g.token); sessionStorage.removeItem(TOKEN_KEY); }
    else { sessionStorage.setItem(TOKEN_KEY, g.token); localStorage.removeItem(TOKEN_KEY); }
  }
  const api = (g, extra = '') => `https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}/contents/${g.path.split('/').map(encodeURIComponent).join('/')}${extra}`;
  const headers = g => ({ Accept: 'application/vnd.github+json', Authorization: `Bearer ${g.token}`, 'X-GitHub-Api-Version': '2022-11-28' });
  const b64enc = s => { const bytes = new TextEncoder().encode(s); let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); }); return btoa(bin); };
  const b64dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
  const ghError = async r => { let m = ''; try { m = (await r.json()).message; } catch (e) { /* no body */ } return r.status === 401 ? 'GitHub rejected the token. Check it and its expiry.' : r.status === 403 ? 'The token can\'t write to this repository. Give it Contents: Read and write on this repository.' : r.status === 404 ? 'Repository, branch or file not found. Check the owner, repository, branch and file name.' : `GitHub said: ${m || r.status}`; };
  async function loadGitHub() {
    const g = gh(); if (!g.owner || !g.repo || !g.token) { status('Fill in the owner, repository and token first.', 'warn'); return; }
    status('Loading from GitHub…');
    try {
      const r = await fetch(api(g, `?ref=${encodeURIComponent(g.branch)}`), { headers: headers(g) });
      if (!r.ok) { status(await ghError(r), 'warn'); return; }
      const j = await r.json(); sha = j.sha; fromSite(JSON.parse(b64dec(j.content))); rememberGh();
      status(`Loaded ${g.path} from ${g.owner}/${g.repo} (${g.branch}).`, 'ok');
    } catch (e) { status(`Couldn't reach GitHub: ${e.message}`, 'warn'); }
  }
  async function loadLive() {
    try { const r = await fetch('site.json?ts=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); fromSite(await r.json()); sha = null; status('Loaded the live site.json. Connect GitHub to save changes straight to the site.', 'ok'); }
    catch (e) { status(`Couldn't load site.json: ${e.message}`, 'warn'); }
  }
  async function publish(what) {
    if (!cfg) return;
    const bad = document.querySelectorAll('input.bad').length;
    if (bad) { status(`${bad} video link${bad > 1 ? 's aren\'t' : ' isn\'t'} a YouTube link. Fix or clear ${bad > 1 ? 'them' : 'it'} first.`, 'warn'); return; }
    const g = gh();
    if (!g.owner || !g.repo || !g.token) { status('Not connected to GitHub, so nothing was published. Fill in GitHub above, or download site.json and upload it yourself.', 'warn'); return; }
    status('Saving to GitHub…');
    const body = c => JSON.stringify({ message: `${what} (admin page)`, content: b64enc(json()), branch: g.branch, ...(c ? { sha: c } : {}) });
    try {
      // fetch the file's current revision first, so a save never overwrites a change made elsewhere unknowingly
      const cur = await fetch(api(g, `?ref=${encodeURIComponent(g.branch)}`), { headers: headers(g) });
      if (cur.ok) { const j = await cur.json(); if (sha && j.sha !== sha && !confirm('site.json changed on GitHub since you loaded it. Save over it anyway?')) { status('Not saved. Load from GitHub to see the newer version.', 'warn'); return; } sha = j.sha; }
      else if (cur.status !== 404) { status(await ghError(cur), 'warn'); return; }
      const r = await fetch(api(g), { method: 'PUT', headers: { ...headers(g), 'Content-Type': 'application/json' }, body: body(cur.ok ? sha : null) });
      if (!r.ok) { status(await ghError(r), 'warn'); return; }
      const j = await r.json(); sha = j.content.sha; saved = json(); markDirty(); rememberGh();
      status(`Saved. ${what === 'Start maintenance' ? 'Maintenance turns on' : what === 'End maintenance' ? 'Maintenance ends' : 'The live site updates'} within about a minute. Commit: ${j.commit.sha.slice(0, 7)}.`, 'ok');
    } catch (e) { status(`Couldn't reach GitHub: ${e.message}`, 'warn'); }
  }
  function download() {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' })); a.download = 'site.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    status('Downloaded site.json. Upload it to the site folder (replacing the old one) to publish it.', 'ok');
  }
  function toLocalInput(iso) { const d = new Date(iso); if (isNaN(d)) return ''; const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; }

  // ---------- start ----------
  let NAMES = [];
  (async function start() {
    try { const g = JSON.parse(localStorage.getItem(GH_KEY) || '{}'); ['owner', 'repo', 'branch', 'path'].forEach(k => { if (g[k]) $('#gh-' + k).value = g[k]; }); } catch (e) { /* none saved */ }
    const tok = localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
    $('#gh-token').value = tok; $('#gh-remember').checked = !!localStorage.getItem(TOKEN_KEY);
    try { const av = await fetch('https://gi.yatta.moe/api/v2/en/avatar').then(r => r.json()); NAMES = [...new Set(Object.values(av.data.items).map(a => a.name).filter(n => n && !/Traveler/.test(n)))].sort(); $('#charnames').innerHTML = NAMES.map(n => `<option value="${esc(n)}">`).join(''); } catch (e) { /* names are only a convenience */ }
    if (tok && $('#gh-owner').value && $('#gh-repo').value) await loadGitHub(); else await loadLive();
  })();
})();
