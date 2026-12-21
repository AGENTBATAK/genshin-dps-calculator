// 3D loading intro, rendered live with three.js (WebGL). One continuous shot, in the visual language of the
// game's star charts: a gold celestial globe turns in a night sky; the seven element emblems glide onto an
// astrolabe ring and spin; the ring eases to a stop on the chosen element, which floats forward while the
// others dissolve into stardust; that element's constellation chart draws itself; then the camera dives into
// the emblem's light, out of which app.js reveals the character. Every change is eased: nothing pops or cuts.
// app.js drives it through window.Intro3D; without WebGL, app.js uses the 2D intro instead.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const ASSET = 'https://gi.yatta.moe/assets/UI/';
const ELS = ['Anemo', 'Geo', 'Electro', 'Dendro', 'Hydro', 'Pyro', 'Cryo'];
const FILE = { Anemo: 'Wind', Geo: 'Rock', Electro: 'Electric', Dendro: 'Grass', Hydro: 'Water', Pyro: 'Fire', Cryo: 'Ice' };
const HEX = { Anemo: 0x6fe0c2, Geo: 0xf5c242, Electro: 0xc49bff, Dendro: 0xa6d951, Hydro: 0x4cc2f1, Pyro: 0xff7a3c, Cryo: 0xa0e9f5 };
const GOLD = 0xe8cf94;
const TAU = Math.PI * 2, STEP = TAU / 7;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeInOut = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const smooth = t => t * t * (3 - 2 * t);
// eases a value toward a target at a steady rate per second, independent of frame rate
const approach = (cur, to, rate, dt) => cur + (to - cur) * (1 - Math.exp(-rate * dt));

function build(canvas) {
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) return null;
  const small = innerWidth < 700, Q = small ? 0.6 : 1;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, powerPreference: 'high-performance' });
  // capped for speed; a recording can raise the cap by setting window.__introMaxPR before the page loads
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, window.__introMaxPR || (small ? 1.5 : 1.75)));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.set(0, 0, 11.5); scene.add(camera);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.6, 0.72);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- textures ----------
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h, c); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const radial = (x, s, stops) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g; x.fillRect(0, 0, s, s); };
  const glowTex = tex(128, 128, (x, s) => radial(x, s, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.45)'], [0.55, 'rgba(255,255,255,.08)'], [1, 'rgba(255,255,255,0)']]));
  const dotTex = tex(64, 64, (x, s) => radial(x, s, [[0, 'rgba(255,255,255,1)'], [0.16, 'rgba(255,255,255,.9)'], [0.45, 'rgba(255,255,255,.12)'], [1, 'rgba(255,255,255,0)']]));
  // the four-point glint of a bright star
  const glintTex = tex(256, 256, (x, s) => {
    const c = s / 2; x.globalCompositeOperation = 'lighter';
    const ray = (rot, len, wid) => { x.save(); x.translate(c, c); x.rotate(rot); const g = x.createLinearGradient(-len, 0, len, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(-len, 0); x.quadraticCurveTo(0, -wid, len, 0); x.quadraticCurveTo(0, wid, -len, 0); x.fill(); x.restore(); };
    ray(0, c, 6); ray(Math.PI / 2, c, 6); ray(Math.PI / 4, c * 0.4, 2.5); ray(-Math.PI / 4, c * 0.4, 2.5);
    const g = x.createRadialGradient(c, c, 0, c, c, c * 0.28); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s);
  });
  // the night sky: deep indigo, a band of soft violet and teal nebula across it, and fine stars
  const skyTex = tex(2048, 1024, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#02030b'); g.addColorStop(0.5, '#060b22'); g.addColorStop(0.85, '#0f1638'); g.addColorStop(1, '#17173d');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) {
      const f = Math.random(), cx = f * w, cy = h * (0.75 - f * 0.45) + rnd(-110, 110), r = rnd(80, 260);
      const hue = ['90,110,220', '150,100,210', '60,140,170', '200,160,110'][Math.floor(Math.random() * 4)];
      const n = x.createRadialGradient(cx, cy, 0, cx, cy, r); n.addColorStop(0, `rgba(${hue},.07)`); n.addColorStop(1, `rgba(${hue},0)`); x.fillStyle = n; x.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    for (let i = 0; i < 3200; i++) { const a = Math.pow(Math.random(), 3); x.fillStyle = `rgba(236,236,255,${0.12 + a * 0.8})`; const s = a > 0.9 ? 2 : 1; x.fillRect(Math.random() * w, Math.random() * h, s, s); }
  });
  // each emblem on a medallion: dark glass, a glow of its element, a gold rim with fine beads
  const medalTex = {};
  ELS.forEach(e => {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), m = S / 2;
    const hex = '#' + HEX[e].toString(16).padStart(6, '0');
    const paint = img => {
      x.clearRect(0, 0, S, S);
      const g = x.createRadialGradient(m, m * 0.78, 6, m, m, m); g.addColorStop(0, '#2a3460'); g.addColorStop(1, '#070a18');
      x.fillStyle = g; x.beginPath(); x.arc(m, m, m - 10, 0, TAU); x.fill();
      const r = x.createRadialGradient(m, m, 0, m, m, m * 0.72); r.addColorStop(0, hex + '70'); r.addColorStop(1, hex + '00'); x.fillStyle = r; x.fill();
      const rim = x.createLinearGradient(0, 0, S, S); rim.addColorStop(0, '#fff1c8'); rim.addColorStop(0.45, '#c9a35a'); rim.addColorStop(1, '#f3d996');
      x.lineWidth = 8; x.strokeStyle = rim; x.beginPath(); x.arc(m, m, m - 10, 0, TAU); x.stroke();
      x.lineWidth = 2; x.strokeStyle = 'rgba(243,217,150,.45)'; x.beginPath(); x.arc(m, m, m - 26, 0, TAU); x.stroke();
      x.fillStyle = 'rgba(243,217,150,.9)'; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; x.beginPath(); x.arc(m + Math.cos(a) * (m - 18), m + Math.sin(a) * (m - 18), 2.3, 0, TAU); x.fill(); }
      if (img) { x.imageSmoothingQuality = 'high'; x.shadowColor = hex; x.shadowBlur = 18; x.drawImage(img, S * 0.2, S * 0.2, S * 0.6, S * 0.6); x.shadowBlur = 0; }
    };
    paint(null);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; medalTex[e] = t;
    const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { paint(im); t.needsUpdate = true; }; im.src = `${ASSET}UI_Buff_Element_${FILE[e]}.png`;
  });

  const addMat = (c, o = 1) => ({ color: c, transparent: true, opacity: o, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprite = (map, c, o = 0) => new THREE.Sprite(new THREE.SpriteMaterial({ map, ...addMat(c, o) }));
  const col = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
  const view = z => { const h = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z - z); return { w: h * camera.aspect, h }; };

  // ---------- the sky ----------
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: skyTex, depthWrite: false, transparent: true, opacity: 0 })); sky.position.z = -40; scene.add(sky);
  const twinkle = { value: 0 }, starFade = { value: 0 };
  {
    const n = Math.round(800 * Q), pos = new Float32Array(n * 3), ph = new Float32Array(n), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) { pos.set([rnd(-40, 40), rnd(-22, 22), rnd(-32, -10)], i * 3); ph[i] = rnd(0, TAU); sz[i] = Math.pow(Math.random(), 4) * 2.6 + 0.5; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: dotTex }, time: twinkle, fade: starFade, scale: { value: 300 } },
      vertexShader: 'attribute float ph; attribute float sz; uniform float time; uniform float scale; varying float vA; void main(){ vA = 0.45 + 0.55 * sin(time * (0.7 + fract(ph) * 1.8) + ph); vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = sz * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; uniform float fade; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vec3(0.93,0.93,1.0) * t.rgb, t.a * vA * fade); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    })));
  }

  // ---------- particles (ring buffer, for continuous emitters) ----------
  const PVS = 'attribute float size; attribute float alpha; attribute vec3 pcolor; varying float vA; varying vec3 vC; uniform float scale; void main(){ vA = alpha; vC = pcolor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }';
  const PFS = 'uniform sampler2D map; varying float vA; varying vec3 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb, t.a * vA); }';
  const scaleU = { value: 400 };
  class Cloud {
    constructor(n, map = dotTex) {
      this.n = n; this.ps = new Array(n).fill(null); this.k = 0; this.keep = false;
      const g = this.geo = new THREE.BufferGeometry();
      this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n);
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 3));
      g.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
      this.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, scale: scaleU }, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
    }
    add(p) { this.ps[this.k] = Object.assign({ age: 0, drag: 0, gy: 0, delay: 0, a: 1 }, p); this.k = (this.k + 1) % this.n; }
    update(dt) {
      let alive = 0;
      for (let i = 0; i < this.n; i++) {
        const p = this.ps[i];
        if (!p) { this.alpha[i] = 0; continue; }
        if (p.delay > 0) { p.delay -= dt; this.alpha[i] = 0; alive++; continue; }
        p.age += dt; const t = p.age / p.life;
        if (t >= 1) { this.alpha[i] = 0; this.ps[i] = null; continue; }
        alive++;
        p.vy += p.gy * dt; const d = Math.max(0, 1 - p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d;
        if (p.fn) p.fn(p, dt, t);
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
        const a = p.c0, b = p.c1;
        this.col[i * 3] = a.r + (b.r - a.r) * t; this.col[i * 3 + 1] = a.g + (b.g - a.g) * t; this.col[i * 3 + 2] = a.b + (b.b - a.b) * t;
        this.size[i] = p.s0 + (p.s1 - p.s0) * t;
        this.alpha[i] = smooth(Math.min(1, t * 5)) * (1 - smooth(t)) * p.a;
      }
      const at = this.geo.attributes; at.position.needsUpdate = at.pcolor.needsUpdate = at.size.needsUpdate = at.alpha.needsUpdate = true;
      return alive > 0 || this.keep;
    }
    dispose() { scene.remove(this.points); this.geo.dispose(); this.mat.dispose(); }
  }
  const live = [];
  const spawn = x => { live.push(x); return x; };
  const timed = (obj, life, step, parent = scene) => { parent.add(obj); let age = 0; return spawn({ update(dt) { age += dt; const t = Math.min(1, age / life); step(obj, t, age); return t < 1; }, dispose() { parent.remove(obj); obj.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); } }); };

  // gold dust drifting through the whole shot
  const dust = spawn(new Cloud(Math.round(420 * Q), glowTex)); dust.keep = true;
  let dustEl = null;

  // ---------- the celestial globe: latitude rings, meridians and a tick-marked band ----------
  const globe = new THREE.Group(); globe.position.set(0, 0.25, -7); globe.rotation.set(0.42, 0, -0.22); scene.add(globe);
  const globeMat = new THREE.LineBasicMaterial({ color: col(GOLD, 0.9), transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const bandMat = globeMat.clone();
  const GR = 7.2, circle = (r, n = 160) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; p.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); } return new THREE.BufferGeometry().setFromPoints(p); };
  [-62, -40, -18, 0, 18, 40, 62].forEach(lat => { const l = new THREE.Line(circle(GR * Math.cos(lat * Math.PI / 180)), globeMat); l.position.y = GR * Math.sin(lat * Math.PI / 180); globe.add(l); });
  for (let k = 0; k < 8; k++) { const l = new THREE.Line(circle(GR), globeMat); l.rotation.set(Math.PI / 2, 0, k * Math.PI / 8); const p = new THREE.Group(); p.rotation.y = k * Math.PI / 8; l.rotation.set(Math.PI / 2, 0, 0); p.add(l); globe.add(p); }
  {
    const band = new THREE.Group(); band.rotation.set(0.38, 0, 0.12); globe.add(band);
    band.add(new THREE.Line(circle(GR * 1.04, 220), bandMat), new THREE.Line(circle(GR * 1.08, 220), bandMat));
    const tk = []; for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, r0 = GR * 1.04, r1 = GR * (i % 5 === 0 ? 1.1 : 1.075); tk.push(new THREE.Vector3(Math.cos(a) * r0, 0, Math.sin(a) * r0), new THREE.Vector3(Math.cos(a) * r1, 0, Math.sin(a) * r1)); }
    band.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tk), bandMat));
  }
  const nebula = sprite(glowTex, col(0x5a6cff, 0.5), 0); nebula.scale.set(16, 11, 1); nebula.position.set(0, 0.2, -9); scene.add(nebula);

  // ---------- the astrolabe ring and the seven emblems ----------
  const orbit = new THREE.Group(); orbit.position.y = 0.1; scene.add(orbit);
  const tilt = new THREE.Group(); tilt.rotation.x = 0.34; orbit.add(tilt);
  const OR = 2.6;
  const ringMat = new THREE.LineBasicMaterial({ color: col(GOLD, 1.15), transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Group(); tilt.add(ring);
  ring.add(new THREE.Line(circle(OR, 240), ringMat), new THREE.Line(circle(OR + 0.14, 240), ringMat), new THREE.Line(circle(OR - 0.14, 240), ringMat));
  { const tk = []; for (let i = 0; i < 84; i++) { const a = i / 84 * TAU, l = i % 12 === 0 ? 0.12 : 0.06; tk.push(new THREE.Vector3(Math.sin(a) * (OR + 0.14), 0, Math.cos(a) * (OR + 0.14)), new THREE.Vector3(Math.sin(a) * (OR + 0.14 + l), 0, Math.cos(a) * (OR + 0.14 + l))); } ring.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tk), ringMat)); }
  const coins = ELS.map((e, i) => {
    const g = new THREE.Group(); tilt.add(g);
    const glow = sprite(glowTex, col(HEX[e], 1), 0); glow.scale.setScalar(1.7); g.add(glow);
    const medal = new THREE.Sprite(new THREE.SpriteMaterial({ map: medalTex[e], transparent: true, opacity: 0, depthWrite: false })); medal.scale.setScalar(0.95); g.add(medal);
    return { e, th: i * STEP, g, glow, medal, inT: -0.15 * i, sel: 0, from: null };
  });
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();

  // ---------- the constellation chart drawn around the chosen emblem ----------
  const chart = new THREE.Group(); chart.position.set(0, 0.25, 1.2); scene.add(chart);
  let chartStars = [], chartLines = [], chartT = -1;
  function makeChart(el) {
    const c = col(HEX[el], 1).lerp(col(GOLD), 0.35);
    const n = 7, pts = [];
    const a0 = rnd(0, TAU);
    for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + rnd(-0.25, 0.25), r = rnd(1.55, 2.6); pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.82, rnd(-0.3, 0.3))); }
    const order = [0, 1, 2, 3, 4, 5, 6, 2];   // a loop with one cross-link, like a real star chart
    chartStars = pts.map((p, i) => {
      const s = sprite(glintTex, col(0xffffff, 1.3), 0); s.position.copy(p); s.scale.setScalar(0.01); chart.add(s);
      const h = sprite(glowTex, c.clone().multiplyScalar(1.2), 0); h.position.copy(p); h.scale.setScalar(0.9); chart.add(h);
      return { s, h, at: 0.12 + i * 0.16 };
    });
    for (let i = 0; i < order.length - 1; i++) {
      const a = pts[order[i]], b = pts[order[i + 1]];
      // a thin glowing strip from a toward b, drawn by stretching it along its length
      const g = new THREE.PlaneGeometry(1, 0.028); g.translate(0.5, 0, 0);
      const ln = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(1.6), transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ln.position.copy(a); ln.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); ln.scale.x = 0.0001;
      chart.add(ln); chartLines.push({ ln, a, b, len: Math.hypot(b.x - a.x, b.y - a.y), at: 0.2 + i * 0.16 });
    }
    chartT = 0;
  }

  // ---------- the light the camera dives into, and the wash it leaves ----------
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }));
  veil.position.z = -1; veil.renderOrder = 999; camera.add(veil);
  const heart = sprite(glowTex, col(GOLD, 1.2), 0); heart.scale.setScalar(3); scene.add(heart);

  // ---------- the timeline ----------
  const ST = { mode: 'idle', rot: 0, vel: 0.35, land: null, sel: null, selT: 0, dive: -1, after: -1, el: null, globeTint: 0, camZ: 11.5, ringFade: 1, tick: 0, bump: 0 };
  const elCol = new THREE.Color(GOLD);
  let landRes = null, diveRes = null;

  function spin() { ST.mode = 'spin'; }
  // Slow to a stop with the chosen element at the front. Hermite easing: it starts at the current speed and
  // ends at rest, so there's no jump at either end.
  function land(el) {
    return new Promise(res => {
      landRes = res; ST.el = el; elCol.set(HEX[el]);
      const idx = ELS.indexOf(el), v0 = Math.max(ST.vel, 0.8), T = clamp(2.2 + v0 * 0.12, 2.2, 3);
      let to = idx * STEP; while (to - ST.rot < v0 * T * 0.42) to += TAU;
      ST.land = { from: ST.rot, to, v0, T, t: 0 }; ST.mode = 'land'; ST.sel = coins[idx];
    });
  }
  function dive() { return new Promise(res => { diveRes = res; ST.dive = 0; }); }
  function ambient(el) { ST.after = 0; dustEl = el; }

  // ---------- size ----------
  let fit = 1;
  function resize() {
    const wv = innerWidth, hv = innerHeight, aspect = wv / hv;
    renderer.setSize(wv, hv, false); composer.setSize(wv, hv); bloom.setSize(wv / 2, hv / 2);
    camera.aspect = aspect; camera.updateProjectionMatrix();
    const v = view(0); fit = Math.min(1, (v.w * 0.88) / (OR + 0.6), (v.h * 0.62) / (OR * 0.55 + 0.9));
    const vc = view(1.2); chart.scale.setScalar(Math.min(1, (vc.w * 0.86) / 2.85));   // keep the star chart on screen
    const vs = view(-40); sky.scale.set(vs.w * 2.4, vs.h * 2.4, 1);
    const vw = view(-1); veil.scale.set(vw.w * 2.6, vw.h * 2.6, 1);
    scaleU.value = hv * renderer.getPixelRatio() * 0.5;
  }
  resize(); addEventListener('resize', resize);

  const clock = new THREE.Clock(); let running = true, T = 0;
  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta()); T += dt;
    twinkle.value = T;
    const intro = smooth(clamp(T / 2.2));

    // sky and globe fade up from black
    sky.material.opacity = intro; starFade.value = intro;
    globe.rotation.y += dt * 0.035;
    ST.globeTint = approach(ST.globeTint, ST.el ? 1 : 0, 1.6, dt);
    const gc = col(GOLD, 0.9).lerp(elCol.clone().multiplyScalar(1.1), ST.globeTint * 0.75);
    globeMat.color.copy(gc); bandMat.color.copy(gc);
    globeMat.opacity = 0.09 * intro + ST.globeTint * 0.05; bandMat.opacity = 0.22 * intro + ST.globeTint * 0.1;
    nebula.material.color.copy(col(0x5a6cff, 0.45).lerp(elCol.clone().multiplyScalar(0.7), ST.globeTint));
    nebula.material.opacity = 0.22 * intro + ST.globeTint * 0.2;

    // gold dust, which takes the element's colour after the reveal
    if (Math.random() < 0.5) {
      const v = view(-4), c = dustEl ? col(HEX[dustEl], 1.2) : col(GOLD, 1);
      dust.add({ x: rnd(-v.w, v.w), y: rnd(-v.h, v.h * 0.6), z: rnd(-8, 2), vx: rnd(-0.1, 0.1), vy: rnd(0.12, 0.4), vz: 0, life: rnd(4, 7), s0: rnd(0.1, 0.22), s1: rnd(0.04, 0.1), c0: c, c1: c.clone().multiplyScalar(0.4), a: 0.55, fn: p => { p.vx += Math.sin(p.age * 0.8 + p.y) * 0.003; } });
    }

    // ring spin: eased toward its target speed, never stepped
    if (ST.mode === 'idle') ST.vel = approach(ST.vel, 0.35, 2, dt);
    if (ST.mode === 'spin') ST.vel = approach(ST.vel, 3.2, 0.9, dt);
    let selProgress = 0;
    if (ST.mode === 'land' || ST.mode === 'chosen') {
      const L = ST.land; L.t += dt;
      const u = clamp(L.t / L.T), D = L.to - L.from;
      const h10 = u * u * u - 2 * u * u + u, h01 = -2 * u * u * u + 3 * u * u;
      ST.rot = L.from + L.v0 * L.T * h10 + D * h01;
      if (u >= 1 && ST.mode === 'land') { ST.mode = 'chosen'; ST.selT = 0; }
    } else ST.rot += ST.vel * dt;
    if (ST.mode === 'chosen') { ST.selT += dt; selProgress = clamp(ST.selT / 1.1); }
    const tick = Math.floor((ST.rot + STEP / 2) / STEP); if (tick !== ST.tick) { ST.tick = tick; ST.bump = 1; }
    ST.bump = Math.max(0, ST.bump - dt * 5);

    // orbit: rises in at the start, fades away once the chosen emblem has come forward
    orbit.scale.setScalar(fit * (0.82 + 0.18 * ease(intro)));
    tilt.rotation.x = 0.34 + (1 - ease(intro)) * 0.5 + Math.sin(T * 0.35) * 0.02;
    ST.ringFade = approach(ST.ringFade, ST.mode === 'chosen' ? 0 : 1, 2.2, dt);
    ringMat.opacity = 0.55 * ease(clamp((T - 0.4) / 1.4)) * ST.ringFade;
    coins.forEach(k => {
      const a = k.th - ST.rot, f = (Math.cos(a) + 1) / 2, chosen = k === ST.sel;
      const inT = ease(clamp((T + k.inT - 0.6) / 1.3));            // each glides in from further out, one after another
      const r = OR * (1 + (1 - inT) * 1.4);
      const base = tmp.set(Math.sin(a) * r, (1 - inT) * 0.8, Math.cos(a) * r);
      let op = inT * (0.45 + 0.55 * f), sc = (0.72 + 0.4 * f) * (0.6 + 0.4 * inT);
      if (ST.mode === 'chosen') {
        if (chosen) {
          // float to the centre and toward the camera, in world space
          if (!k.from) { k.g.getWorldPosition(tmp2); k.from = tmp2.clone(); }
          const e = easeInOut(selProgress), to = tmp2.set(0, 0.25, 1.2);
          const w = k.from.clone().lerp(to, e); tilt.worldToLocal(w); base.copy(w);
          sc = (0.72 + 0.4 * f) + e * 0.75; op = 1;
        } else {
          op *= 1 - smooth(selProgress);
          if (!k.gone && selProgress > 0.05) { k.gone = true; k.g.getWorldPosition(tmp2); burstDust(tmp2.clone(), k.e); }
        }
      }
      k.g.position.copy(base);
      k.medal.material.opacity = op; k.medal.scale.setScalar(sc * (chosen && ST.mode === 'chosen' ? 1 : 1 + ST.bump * 0.04 * f));
      k.glow.material.opacity = op * (0.18 + 0.3 * f) + (chosen && ST.mode === 'chosen' ? 0.45 * selProgress : 0);
      k.glow.scale.setScalar(1.5 + f * 0.5 + (chosen && ST.mode === 'chosen' ? selProgress * 1.6 : 0));
    });
    if (ST.mode === 'chosen' && selProgress >= 1 && chartT < 0) makeChart(ST.el);

    // the star chart draws itself: stars bloom one by one, lines trace between them
    if (chartT >= 0) {
      chartT += dt;
      chartStars.forEach(s => { const k = clamp((chartT - s.at) / 0.45); s.s.material.opacity = smooth(k) * 0.95; s.s.scale.setScalar(0.01 + ease(k) * 0.75); s.s.material.rotation = k * 0.4; s.h.material.opacity = smooth(k) * 0.5; });
      chartLines.forEach(l => { const k = easeInOut(clamp((chartT - l.at) / 0.35)); l.ln.scale.x = Math.max(0.0001, l.len * k); });
      chart.rotation.z = Math.sin(chartT * 0.3) * 0.05;
      if (landRes && chartT > 1.75) { const r = landRes; landRes = null; r(); }
    }
    heart.position.set(0, 0.25, 1.1);
    heart.material.color.copy(ST.el ? elCol.clone().multiplyScalar(1.3) : col(GOLD, 1.2));
    heart.material.opacity = ST.mode === 'chosen' ? 0.35 * smooth(selProgress) : 0;

    // the camera: a slow push-in over the whole shot, then the dive into the light
    let camZ = 11.5 - ease(clamp(T / 9)) * 1.3;
    if (ST.dive >= 0) {
      ST.dive += dt;
      const k = clamp(ST.dive / 1.0);
      camZ = camZ + (2.2 - camZ) * easeIn(k);
      veil.material.color.copy(elCol).lerp(new THREE.Color(0xffffff), 0.55);
      veil.material.opacity = smooth(clamp((ST.dive - 0.35) / 0.6));
      if (diveRes && ST.dive >= 1.0) { const r = diveRes; diveRes = null; r(); }
    }
    if (ST.after >= 0) {
      // behind the light, reset to a quiet wide shot of the element-tinted sky, then let the light fade
      ST.after += dt;
      if (ST.after < dt * 1.5) { chart.visible = false; orbit.visible = false; heart.visible = false; ST.dive = -1; }
      camZ = 10.5;
      veil.material.opacity = 1 - smooth(clamp(ST.after / 1.4));
    }
    camera.position.set(Math.sin(T * 0.12) * 0.22, Math.sin(T * 0.16) * 0.1 - (1 - ease(intro)) * 0.6, camZ);
    camera.lookAt(0, 0.1 - (1 - ease(intro)) * 0.3, -6);

    for (let i = live.length - 1; i >= 0; i--) { if (!live[i].update(dt)) { live[i].dispose(); live.splice(i, 1); } }
    composer.render();
  }
  // the emblems that weren't chosen dissolve into stardust in their own colour
  function burstDust(p, el) {
    const c = spawn(new Cloud(Math.round(90 * Q), glowTex)), cc = col(HEX[el], 1.3);
    for (let i = 0; i < c.n; i++) { const a = rnd(0, TAU), v = rnd(0.3, 1.4); c.add({ x: p.x + rnd(-0.15, 0.15), y: p.y + rnd(-0.15, 0.15), z: p.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 0.25, vz: rnd(-0.3, 0.3), drag: 0.8, life: rnd(1.2, 2.2), s0: rnd(0.12, 0.26), s1: 0.03, c0: cc, c1: cc.clone().multiplyScalar(0.3), a: 0.8 }); }
  }
  frame();

  return {
    spin, land, dive, ambient,
    dispose() {
      running = false; removeEventListener('resize', resize);
      live.forEach(x => x.dispose()); live.length = 0;
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); });
      [...Object.values(medalTex), glowTex, dotTex, glintTex, skyTex].forEach(t => t.dispose());
      composer.dispose(); renderer.dispose();
    }
  };
}

try {
  const canvas = document.getElementById('ld3d');
  if (canvas && document.getElementById('loader') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const api = build(canvas);
    if (api) { window.Intro3D = api; dispatchEvent(new Event('intro3d')); }
  }
} catch (e) {
  console.warn('3D intro unavailable, using the 2D one', e);
}
