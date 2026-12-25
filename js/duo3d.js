// Stone and water in 3D around the featured pair on the landing page, drawn live with three.js.
// Stones gather on the first character's side of the seam, water twists along the second's, and both reach a little
// past the frame. The middle of each video stays clear. Everything is generated here; there are no models to download.
//
// Duo3D.start(section)  adds the layer to a .duo section and returns whether it could      Duo3D.stop()  pauses it
//
// It draws only while it's on screen, lowers its own detail on slow devices, and holds still for people who prefer less motion.
import * as THREE from 'three';

const V3 = THREE.Vector3, TAU = Math.PI * 2, PAD = 110;     // PAD: how far, in pixels, the layer reaches past the frame
const still = matchMedia('(prefers-reduced-motion:reduce)');
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const range = (a, b) => a + (b - a) * rnd();
// light added on top of the page: the colour adds up and the canvas stays see-through
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const NOISE = `
  float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const U = { uT: { value: 0 }, uA: { value: new V3() }, uB: { value: new V3() }, uN: { value: new V3(1, 0, 0) }, uS: { value: 1 }, uHot: { value: 0 }, uWet: { value: 0 }, uPulse: { value: 0 },
  uGold: { value: new THREE.Color('#ffb52e') }, uSea: { value: new THREE.Color('#35b8ff') } };

// ---------- stone: chipped faces, lit from both sides, with light in the cracks ----------
function stones(n) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new V3(), cut = Array.from({ length: 9 }, () => [new V3(range(-1, 1), range(-1, 1), range(-1, 1)).normalize(), range(0.62, 0.86)]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); cut.forEach(([a, d]) => { const o = v.dot(a) - d; if (o > 0) v.addScaledVector(a, -o); }); p.setXYZ(i, v.x, v.y, v.z); }
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `
    attribute float aGem; varying vec3 vW, vO; varying float vGem, vSeed;
    void main(){ vO = position; vGem = aGem; vSeed = float(gl_InstanceID); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `precision highp float; uniform float uT, uHot, uPulse; uniform vec3 uGold, uSea; varying vec3 vW, vO; varying float vGem, vSeed; ${NOISE}
    void main(){
      vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), e = normalize(cameraPosition - vW); if (dot(n, e) < 0.) n = -n;
      float warm = max(dot(n, normalize(vec3(-.55, .75, .5))), 0.), cool = max(dot(n, normalize(vec3(.95, -.1, .25))), 0.), rim = pow(1. - max(dot(n, e), 0.), 2.6);
      vec3 q = vO * 1.7 + vSeed * 3.1; float grain = n3(q * 5.) * .5 + n3(q * 13.) * .3;
      float a = abs(n3(q + n3(q * 2.) * .7) - .5), crack = smoothstep(.045, .0, a) * smoothstep(.35, .65, n3(q * .8 + 7.));
      vec3 rock = mix(vec3(.055, .045, .042), vec3(.27, .21, .16), grain) * (.35 + warm * vec3(2.5, 1.9, 1.25)) + cool * uSea * .13 + rim * vec3(.9, .6, .3) * .35;
      rock += uGold * crack * (1.1 + 1.6 * uHot + .8 * sin(uT * 1.7 + vSeed));
      vec3 gem = uGold * (.16 + warm * .95 + pow(warm, 14.) * 1.6) + vec3(1., .88, .6) * rim * 1.1 + uGold * smoothstep(.3, .75, n3(q * 2. + uT * .15)) * .4;
      gl_FragColor = vec4(mix(rock, gem, vGem) * (1. + .35 * uHot * vGem), 1.);
      #include <colorspace_fragment>
    }` });
  const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false;
  g.setAttribute('aGem', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i % 4 === 1 ? 1 : 0), 1)); return mesh;
}

// ---------- water: clear in the middle, bright at the edges ----------
const WATER = `
  uniform float uT, uWet; uniform vec3 uSea; varying vec3 vW, vN; ${NOISE}
  void main(){
    vec3 n = normalize(vN), e = normalize(cameraPosition - vW); if (dot(n, e) < 0.) n = -n;
    n = normalize(n + (vec3(n3(vW * 5. + uT * .6), n3(vW * 5. + 9. - uT * .5), .5) - .5) * .55);
    float f = pow(1. - max(dot(n, e), 0.), 2.2), s = pow(max(dot(reflect(-e, n), normalize(vec3(.45, .75, .5))), 0.), 46.), w = pow(max(dot(reflect(-e, n), normalize(vec3(-.8, .2, .5))), 0.), 20.);
    float c = smoothstep(.09, .0, abs(n3(vW * 3.2 + vec3(0., uT * .5, 0.)) - .5));
    vec3 col = uSea * (.22 + f * 1.15 + c * .5) + vec3(.8, .95, 1.) * (s * 1.9 + f * f * .5) + vec3(1., .7, .3) * w * .4;
    gl_FragColor = vec4(col * (1. + .3 * uWet), clamp(.26 + f * .75 + s + c * .22, 0., 1.) * FADE);
    #include <colorspace_fragment>
  }`;
function ribbons(k, seg, ring) {
  const U_ = [], K_ = [], I = [];
  for (let s = 0; s < k; s++) for (let i = 0; i <= seg; i++) for (let j = 0; j <= ring; j++) { U_.push(i / seg, j / ring * TAU); K_.push(s); }
  const row = ring + 1, strand = (seg + 1) * row;
  for (let s = 0; s < k; s++) for (let i = 0; i < seg; i++) for (let j = 0; j < ring; j++) { const a = s * strand + i * row + j; I.push(a, a + row, a + 1, a + 1, a + row, a + row + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(K_.length * 3), 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(U_, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K_, 1)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `
    attribute vec2 aU; attribute float aK; uniform float uT, uS, uWet; uniform vec3 uA, uB, uN; varying vec3 vW, vN; varying float vU;
    vec3 path(float u){ float a = u * (8.5 + aK * 1.3) - uT * (1.1 + .22 * aK) + aK * 2.1, r = uS * (.20 + .07 * aK + .07 * sin(u * 9. + uT * .8 + aK * 2.)) * (1. + .25 * uWet);
      return mix(uA, uB, u * 1.12 - .06) + uN * (uS * .16 + r * cos(a)) + vec3(0., 0., r * sin(a) * 1.3); }
    void main(){ float u = aU.x; vU = u; vec3 c = path(u), t = normalize(path(u + .004) - c), b = normalize(cross(t, vec3(.1, .2, 1.))), d = cross(b, t);
      float w = uS * (.030 + .022 * aK * .6) * (1. + .55 * sin(u * 23. - uT * 3. + aK * 4.)) * smoothstep(0., .1, u) * smoothstep(1., .9, u);
      vN = b * cos(aU.y) + d * sin(aU.y); vec3 p = c + b * cos(aU.y) * w * 1.9 + d * sin(aU.y) * w; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: 'precision highp float; varying float vU;' + WATER.replace('FADE', '(smoothstep(0., .08, vU) * smoothstep(1., .92, vU))') });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
function drops(n) {
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `
    uniform float uT; varying vec3 vW, vN; ${NOISE}
    void main(){ float id = float(gl_InstanceID); vec3 q = position * 1.3 + id * 5. + uT * .35; float d = n3(q) - .5; vec4 w = instanceMatrix * vec4(position * (1. + d * .34), 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: 'precision highp float;' + WATER.replace('FADE', '1.') });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 4), m, n); mesh.frustumCulled = false; return mesh;
}
// ---------- light: the seam itself, and sparks and spray drifting off it ----------
function glow() {
  const g = new THREE.PlaneGeometry(1, 1), m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, ...ADD, vertexShader: `
    uniform vec3 uA, uB, uN; uniform float uS; varying vec2 q; void main(){ q = vec2(position.x * 2., position.y + .5); vec3 p = mix(uB, uA, q.y) + uN * q.x * uS * .62; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
  fragmentShader: `precision highp float; uniform float uT, uHot, uWet, uPulse; uniform vec3 uGold, uSea; varying vec2 q; ${NOISE}
    void main(){ float x = q.x + (n3(vec3(q.y * 7., uT * .7, 1.)) - .5) * .22, side = smoothstep(-.12, .12, x), a = exp(-abs(x) * mix(7., 6., side)), core = exp(-abs(x) * 60.);
      float flow = .55 + .7 * n3(vec3(x * 5., q.y * 9. - uT * 1.4, uT * .3)), run = exp(-pow((q.y - uPulse) * 6., 2.));
      vec3 c = mix(uGold * (1. + uHot), uSea * (1. + uWet), side); float end = smoothstep(0., .1, q.y) * smoothstep(1., .9, q.y);
      gl_FragColor = vec4((c * a * flow * (.42 + run * .8) + vec3(1., .97, .9) * core * (.55 + run)) * end, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1; return mesh;
}
function motes(n) {
  const g = new THREE.BufferGeometry(), r = Float32Array.from({ length: n * 4 }, rnd); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4));
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 1 } }, transparent: true, depthWrite: false, ...ADD, vertexShader: `
    attribute vec4 aR; uniform float uT, uS, uPx, uHot, uWet; uniform vec3 uA, uB, uN; varying float vS, vA;
    void main(){ float l = fract(aR.x + uT * (.05 + .07 * aR.y)); vS = step(.5, aR.w); float s = vS * 2. - 1.;
      vec3 p = mix(uA, uB, aR.z * 1.1 - .05) + uN * s * uS * (.1 + l * (1.1 + 1.3 * aR.y)) + vec3(sin(uT + aR.x * 40.) * .06, l * uS * (.3 + .5 * aR.x), (aR.y - .3) * 1.2);
      vA = sin(l * 3.1416) * (.55 + .45 * sin(uT * 3. + aR.x * 60.)) * (.8 + mix(uHot, uWet, vS) * .6); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = uPx * (2.5 + 6. * aR.y * aR.y); }`,
  fragmentShader: `precision highp float; uniform vec3 uGold, uSea; varying float vS, vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(mix(uGold, uSea, vS) * (exp(-d * 3.2) + smoothstep(.35, .1, d)) * vA * smoothstep(1., .7, d), 1.); }` });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; return mesh;
}

// ---------- the layer ----------
let S = null;
const NS = 68, ND = 40;
function build() {
  const canvas = document.createElement('canvas'); canvas.className = 'duo3d'; canvas.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true }); renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100), st = stones(NS), dr = drops(ND), mo = motes(130);
  scene.add(glow(), st, ribbons(3, 150, 9), dr, mo);
  // where each piece lives: along the seam (edge 0), or along the outer frame (edges 1 and 2)
  const sp = Array.from({ length: NS }, (_, i) => { const seam = i < 38, big = rnd() ** 2.2; return { edge: seam ? 0 : i % 5 < 3 ? 1 : 2, t: seam ? (i + rnd()) / 38 : rnd(), n: seam ? 0.05 + rnd() ** 1.7 * 0.55 : range(-0.2, 0.16), z: range(-0.5, 0.75), s: seam ? 0.05 + 0.14 * big : 0.08 + 0.34 * big, l: range(1.1, 2.1), a: range(0, TAU), b: range(0, TAU), v: range(-0.35, 0.35), ph: range(0, TAU) }; });
  const dp = Array.from({ length: ND }, (_, i) => { const seam = i < 12, big = rnd() ** 2.4; return { edge: seam ? 0 : i % 5 < 3 ? 1 : 2, t: seam ? (i + rnd()) / 12 : rnd(), n: seam ? 0.28 + rnd() * 0.45 : range(-0.2, 0.12), z: range(-0.4, 0.8), s: 0.035 + (seam ? 0.08 : 0.30) * big, ph: range(0, TAU), v: range(0.3, 0.8) }; });
  S = { canvas, renderer, scene, camera, st, dr, mo, sp, dp, box: null, raf: 0, t: 30, last: 0, seen: false, level: 0, gaps: [], w: 0, h: 0, px: 0, py: 0, cx: 0, cy: 0, hot: 0, wet: 0 };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); const b = S && S.box; stop(); if (b) b.classList.remove('has3d'); });
  S.io = new IntersectionObserver(l => { S.seen = l[l.length - 1].isIntersecting; wake(); });
  S.ro = new ResizeObserver(() => { size(); draw(0); });
}
function size() {
  if (!S || !S.box) return; const w = S.box.clientWidth, h = S.box.clientHeight + PAD * 2; if (!w || h <= PAD * 2) return;
  S.w = w; S.h = h; const r = Math.min(devicePixelRatio || 1, w < 760 ? 2 : 1.5) * [1, 0.75, 0.55][S.level];
  S.renderer.setPixelRatio(r); S.renderer.setSize(w, h, false); S.mo.material.uniforms.uPx.value = r;
  S.camera.aspect = w / h; S.dist = h / 200 / Math.tan(S.camera.fov * Math.PI / 360); S.camera.updateProjectionMatrix();   // one unit is 100 pixels at the depth of the videos
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = new V3(), Z = new V3(), X = new V3(), ZAX = new V3(0, 0, 1);
function draw(dt) {
  const s = S; if (!s.w) return; s.t += dt; const k = 1 - Math.exp(-dt * 3), w = s.w / 100, H = (s.h - PAD * 2) / 100, tall = s.w <= 760;
  const cut = parseFloat(getComputedStyle(s.box).getPropertyValue('--cut')) || 0;
  s.cx += (s.px - s.cx) * k; s.cy += (s.py - s.cy) * k; s.hot += ((cut > 0.5 ? 1 : 0) - s.hot) * k; s.wet += ((cut < -0.5 ? 1 : 0) - s.wet) * k;
  U.uT.value = s.t; U.uHot.value = s.hot; U.uWet.value = s.wet; U.uPulse.value = 1.3 - (s.t * 0.28 % 1.6);
  // the seam: slanted between the two sides, or level between them when they're stacked
  const A = U.uA.value, B = U.uB.value, N = U.uN.value;
  if (tall) { A.set(-w / 2, 0, 0); B.set(w / 2, 0, 0); N.set(0, -1, 0); } else { A.set((0.06 + cut / 100) * w, H / 2, 0); B.set((-0.06 + cut / 100) * w, -H / 2, 0); N.set(B.y - A.y, A.x - B.x, 0).normalize().multiplyScalar(-1); }
  const u = U.uS.value = tall ? 0.62 : Math.min(1.25, Math.max(0.75, w / 12)), tilt = Math.atan2(A.x - B.x, A.y - B.y);
  s.camera.position.set(s.cx * 0.55, -s.cy * 0.3, s.dist); s.camera.lookAt(s.cx * 0.12, -s.cy * 0.06, 0);
  // outer frame: stones along the first side's top and outer edge, water along the second's outer edge and bottom
  const at = (e, t, n, first) => {
    if (!e) return P.lerpVectors(A, B, t * 1.08 - 0.04).addScaledVector(N, (first ? -n : n) * u);
    if (tall) return P.set(e === 1 ? (t - 0.5) * w : (first ? -1 : 1) * (w / 2 - n * 0.4 * u), first ? H / 2 - (e === 1 ? n * u : t * H * 0.42) : -H / 2 + (e === 1 ? n * u : t * H * 0.42), 0);
    if (e === 1) return first ? P.set(-w / 2 + t * (w * 0.54), H / 2 - n * u, 0) : P.set(w / 2 - t * (w * 0.54), -H / 2 + n * u, 0);
    return P.set((first ? -1 : 1) * (w / 2 - (n * 0.7 + 0.12) * u), (first ? 1 : -1) * (H / 2 - t * H * 0.62), 0);
  };
  s.sp.forEach((o, i) => {
    at(o.edge, o.t, o.n * (1 + 0.45 * s.hot * (o.edge ? 0 : 1)) , true); P.z += o.z * u * 0.8; P.y += Math.sin(s.t * 0.8 + o.ph) * 0.05 * u; P.x += Math.cos(s.t * 0.6 + o.ph * 2) * 0.03 * u;
    E.set(o.a + s.t * o.v * 0.4, o.b + s.t * o.v, Math.sin(s.t * 0.5 + o.ph) * 0.25); Q.setFromEuler(E);
    if (!o.edge) { Q2.setFromAxisAngle(ZAX, -tilt + (tall ? Math.PI / 2 : 0)); E.set(0, o.b + s.t * o.v, Math.sin(s.t * 0.5 + o.ph) * 0.3); Q.setFromEuler(E).premultiply(Q2); }
    const z = o.s * u * (1 + 0.12 * s.hot); s.st.setMatrixAt(i, M.compose(P, Q, X.set(z, z * o.l, z * 0.85)));
  });
  s.dp.forEach((o, i) => {
    at(o.edge, o.t, o.n, false); P.z += o.z * u * 0.8; P.y += Math.sin(s.t * o.v + o.ph) * 0.12 * u; P.x += Math.cos(s.t * o.v * 0.7 + o.ph) * 0.06 * u;
    const z = o.s * u * (1 + 0.15 * s.wet); s.dr.setMatrixAt(i, M.compose(P, Q.identity(), X.set(z, z * (1 + 0.1 * Math.sin(s.t * 2 + o.ph)), z)));
  });
  s.st.instanceMatrix.needsUpdate = s.dr.instanceMatrix.needsUpdate = true; s.renderer.render(s.scene, s.camera);
}
function loop(now) {
  S.raf = 0; if (!S.box || !S.seen || document.hidden || still.matches) return;
  const raw = (now - (S.last || now)) / 1000; S.last = now; draw(Math.min(0.1, raw));
  // a long run of slow frames lowers the detail
  if (raw > 0 && raw < 0.7) { S.gaps.push(raw); if (S.gaps.length > 60) { const m = S.gaps.sort((a, b) => a - b)[30]; S.gaps = []; if (m > 0.03 && S.level < 2) { S.level++; size(); } } }
  S.raf = requestAnimationFrame(loop);
}
function wake() { if (!S || !S.box || S.raf || still.matches || document.hidden || !S.seen) return; S.last = 0; S.raf = requestAnimationFrame(loop); }
function stop() { if (!S) return; cancelAnimationFrame(S.raf); S.raf = 0; S.io.disconnect(); S.ro.disconnect(); if (S.box) S.canvas.remove(); S.box = null; }
function start(box) {
  try {
    if (!S) build(); else stop();
    S.box = box; box.appendChild(S.canvas); S.seen = false; size(); draw(0); box.classList.add('has3d'); S.io.observe(box); S.ro.observe(box); return true;
  } catch (e) { console.warn('The 3D frame could not start, so the pair shows without it.', e.message); S = null; return false; }
}
addEventListener('pointermove', e => { if (!S || !S.box || e.pointerType === 'touch') return; S.px = e.clientX / innerWidth * 2 - 1; S.py = e.clientY / innerHeight * 2 - 1; }, { passive: true });
document.addEventListener('visibilitychange', wake);
still.addEventListener('change', () => { if (S && S.box) { draw(0); wake(); } });
window.Duo3D = { start, stop, info: () => S && { level: S.level, w: S.w, h: S.h, running: !!S.raf, t: S.t, triangles: S.renderer.info.render.triangles },
  // milliseconds one frame really takes; reading a pixel back makes the graphics card finish first
  cost: () => { const gl = S.renderer.getContext(), px = new Uint8Array(4); let b = 1e9; for (let i = 0; i < 5; i++) { const a = performance.now(); draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); b = Math.min(b, performance.now() - a); } return b; } };
