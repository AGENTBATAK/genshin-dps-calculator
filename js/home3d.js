// The landing page scene: a meadow at dusk under a great tree, drawn live with three.js.
// Everything is generated here, so there are no models or textures to download.
//
// Home3D.start(box)  puts the scene in an element      Home3D.stop()  pauses it when the page changes
// Home3D.tint(css)   colours the flowers and lights to match the character on show
//
// It draws only while it's on screen, lowers its own detail on slow devices, and shows a still picture for people who prefer less motion.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const V3 = THREE.Vector3, C3 = THREE.Color;
const still = matchMedia('(prefers-reduced-motion:reduce)');
const small = Math.min(innerWidth, innerHeight) < 600;
const FULL = { grass: small ? 16000 : 52000, leaves: small ? 5200 : 17000, ratio: small ? 1.25 : 1.5 };

// Repeatable random numbers, so the meadow looks the same on every visit.
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const range = (a, b) => a + (b - a) * rnd();
const height = (x, z) => 0.32 * Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.19) + 0.16 * Math.sin(x * 0.53 + z * 0.41) + Math.max(0, -z - 4) * 0.045;

const SUN = new V3(0.3, 0.115, -1).normalize();
const U = {
  uTime: { value: 0 }, uSun: { value: SUN }, uTint: { value: new C3('#8fd8c8') }, uLight: { value: new V3(0, -50, 0) }, uTree: { value: new V3() },
  uWarm: { value: new C3('#f2a765') }, uHaze: { value: new C3('#46568c') }
};
const FOG = `
  uniform vec3 uSun, uWarm, uHaze;
  vec3 haze(vec3 col, vec3 wp){
    vec3 d = wp - cameraPosition; float l = length(d); d /= l;
    float s = max(dot(normalize(vec3(d.x, 0., d.z)), normalize(vec3(uSun.x, 0., uSun.z))), 0.);
    vec3 f = mix(uHaze * .3, uWarm * .42, pow(s, 12.) * .8);
    return mix(col, f, 1. - exp(-pow(l * .03, 2.2)));
  }`;
const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;
const mat = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: U, ...o });
const inst = (geo, list) => {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  for (const k in list) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list[k][1]), list[k][0]));
  const [n, a] = Object.values(list)[0]; g.instanceCount = a.length / n; return g;
};
const add = (scene, geo, m, order = 0) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };

// ---------- sky, clouds, stars and far mountains ----------
function sky(scene) {
  add(scene, new THREE.SphereGeometry(90, 48, 24), mat(`varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p; }`,
    `varying vec3 vD; uniform float uTime; uniform vec3 uSun, uWarm, uHaze; ${NOISE}
    void main(){
      vec3 d = normalize(vD); float e = d.y, az = atan(d.x, -d.z), s = max(dot(d, uSun), 0.);
      vec3 top = vec3(.004, .009, .042), mid = vec3(.022, .04, .15), low = mix(uHaze * .55, uWarm * vec3(1., .82, .7), pow(s, 6.));
      vec3 c = mix(low, mid, smoothstep(-.02, .2, e)); c = mix(c, top, smoothstep(.16, .62, e));
      c += vec3(1., .5, .2) * (1.1 * pow(s, 60.) + .22 * pow(s, 9.));
      c += vec3(1., .82, .55) * 2.6 * smoothstep(.99935, .9998, s);
      // stars, thinning out toward the sunset
      vec2 g = vec2(az * 60., e * 70.), id = floor(g); float r = h21(id);
      float st = smoothstep(.16, 0., length(fract(g) - .5 - (vec2(h21(id + 3.), h21(id + 9.)) - .5) * .6)) * step(.955, r);
      c += st * smoothstep(.12, .45, e) * (.55 + .45 * sin(uTime * (1. + r * 3.) + r * 90.)) * vec3(.8, .9, 1.2);
      // long evening clouds, lit from below by the sun
      float cl = smoothstep(.5, .82, fbm(vec2(az * 2.2 + uTime * .006, e * 11.)));
      c = mix(c, mix(vec3(.05, .07, .2), uWarm * vec3(1.05, .72, .6), pow(s, 4.) * .9 + .05), cl * smoothstep(.03, .14, e) * smoothstep(.62, .2, e) * .62);
      // three mountain ridges, paler with distance
      for (int i = 0; i < 3; i++) { float f = float(i), k = 2.4 + f * 1.7;
        float r1 = .105 - f * .03 + .085 * (fbm(vec2(az * k + f * 13.7, f)) - .42) + .02 * abs(sin(az * k * 3.1 + f));
        vec3 mc = mix(mix(uHaze * .45, uWarm * .5, pow(s, 8.)), vec3(.006, .016, .045), .3 + f * .28);
        c = mix(c, mc, smoothstep(.003, -.003, e - r1)); }
      gl_FragColor = vec4(c, 1.);
    }`, { side: THREE.BackSide, depthWrite: false }), -10);
}

// ---------- ground and grass ----------
function meadow(scene, tree) {
  const g = new THREE.PlaneGeometry(90, 60, 90, 60); g.rotateX(-Math.PI / 2); g.translate(0, 0, -18);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)) - 0.03); g.computeVertexNormals();
  add(scene, g, mat('varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    `varying vec3 vP; ${FOG} void main(){ gl_FragColor = vec4(haze(vec3(.002, .008, .009), vP), 1.); }`));

  const seg = 4, pos = [], idx = [];
  for (let i = 0; i <= seg; i++) { const y = i / seg, w = i === seg ? 0 : 0.5 * (1 - y * y * 0.75); pos.push(-w, y, 0, w, y, 0); if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setIndex(idx);
  const at = [], sh = [];
  for (let i = 0; i < FULL.grass; i++) {
    const z = 7.1 - 27 * Math.pow(rnd(), 1.55), x = range(-1, 1) * (5 + (8 - z) * 0.95), patch = Math.sin(x * 0.9 + 2) * Math.cos(z * 0.8) * 0.5 + 0.5;
    at.push(x, height(x, z), z); sh.push(range(0, 6.283), range(0.34, 0.62) * (0.75 + patch * 0.75), range(0.7, 1.3), rnd());
  }
  const grass = inst(blade, { aAt: [3, at], aSh: [4, sh] });
  add(scene, grass, mat(`attribute vec3 aAt; attribute vec4 aSh; uniform float uTime; uniform vec3 uLight; varying float vY, vR; varying vec3 vW, vN;
    void main(){
      float y = position.y, c = cos(aSh.x), s = sin(aSh.x), dist = length(aAt.xz - cameraPosition.xz);
      vec2 face = vec2(c, s), lean = vec2(-s, c) * (.25 + aSh.w * .35);
      // gusts roll across the field; small flutters sit on top
      float gust = sin(aAt.x * .32 - uTime * .9 + aAt.z * .22) * .5 + .5; gust = gust * gust;
      lean += vec2(.62, .12) * (gust * .75 + .12 * sin(uTime * 2.6 + aSh.w * 40. + aAt.x));
      vec2 away = aAt.xz - uLight.xz; lean += normalize(away + 1e-4) * .8 * exp(-dot(away, away) * 1.1);
      float b = y * y * aSh.y; vec3 w = aAt;
      w.xz += face * position.x * .034 * aSh.z * (1. + dist * .07) + lean * b; w.y += y * aSh.y * (1. - .22 * dot(lean, lean) * y);
      vW = w; vY = y; vR = aSh.w; vN = normalize(vec3(-s, .5, c));
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
    }`, `varying float vY, vR; varying vec3 vW, vN; uniform vec3 uTint, uLight, uTree; ${FOG}
    void main(){
      vec3 v = normalize(vW - cameraPosition);
      vec3 c = mix(vec3(.001, .006, .008), mix(vec3(.004, .085, .058), vec3(.04, .115, .012), vR), vY * vY);
      float shade = 1. - .68 * exp(-dot(vW.xz - uTree.xz, vW.xz - uTree.xz) * .045);        // under the tree
      float back = pow(max(dot(v, uSun), 0.), 22.) * vY * vY * vY;                                  // sun through the tips
      c *= .45 + .55 * shade; c += vec3(1., .46, .1) * back * .8 * shade * (.35 + .9 * vR * vR);
      c += vec3(.008, .02, .05) * vY * max(vN.y, 0.);                                    // blue light from the sky
      vec3 l = uLight - vW; c += uTint * .3 * vY / (1. + dot(l, l) * 2.4);                    // the light that follows the pointer
      gl_FragColor = vec4(haze(c, vW), 1.);
    }`, { side: THREE.DoubleSide }));

  // Flowers with softly glowing hearts, in the element colour of the character on show.
  const fa = [], fs = [];
  for (let i = 0; i < (small ? 130 : 300); i++) { const a = range(0, 6.283), k = range(0, 1); let x, z;
    if (i % 3) { x = tree.x + Math.cos(a) * (1.2 + 6 * k); z = tree.z + 3.4 + Math.sin(a) * (1 + 3.6 * k); } else { z = 4.2 - 14 * k; x = range(-1, 1) * (4 + (8 - z) * 0.8); }
    if (z > 4.2) z = 4.2; fa.push(x, height(x, z) + range(0.36, 0.72), z); fs.push(range(0.06, 0.12), rnd()); }
  add(scene, inst(new THREE.PlaneGeometry(2, 2), { aAt: [3, fa], aSh: [2, fs] }), mat(`attribute vec3 aAt; attribute vec2 aSh; uniform float uTime; varying vec2 vU; varying float vR; varying vec3 vW;
    void main(){ vU = position.xy; vR = aSh.y; float g = sin(aAt.x * .32 - uTime * .9 + aAt.z * .22) * .5 + .5;
      vec3 a = aAt; a.x += .2 * g * g + .02 * sin(uTime * 2. + aSh.y * 30.); vW = a; vec4 m = viewMatrix * vec4(a, 1.);
      float r = aSh.y * 6.; vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy; q.y *= .72; m.xy += q * aSh.x; gl_Position = projectionMatrix * m; }`,
    `varying vec2 vU; varying float vR; varying vec3 vW; uniform vec3 uTint; uniform float uTime; ${FOG}
    void main(){ float r = length(vU), a = atan(vU.y, vU.x), edge = .52 + .4 * pow(abs(cos(a * 2.5)), .7); if (r > edge) discard;
      float heart = smoothstep(.34, .05, r), pulse = .8 + .2 * sin(uTime * 1.4 + vR * 20.);
      vec3 c = mix(uTint * uTint * 1.3, mix(uTint * uTint * 1.6, vec3(.5), .22) * .8, smoothstep(.15, edge, r)); c *= .65 + .35 * pow(abs(cos(a * 2.5)), .5);
      gl_FragColor = vec4(haze(c, vW) + (uTint * uTint * 5. + uTint * 1.4) * heart * pulse, 1.); }`, { side: THREE.DoubleSide }));
  return grass;
}

// ---------- the great tree ----------
function bigTree(scene, at) {
  const geos = [], tips = [];
  const limb = (a, dir, len, r, depth) => {
    const pts = [a.clone()], d = dir.clone(), p = a.clone();
    for (let i = 0; i < 4; i++) { d.add(new V3(range(-0.2, 0.2), range(-0.06, 0.16), range(-0.2, 0.2))).normalize(); p.addScaledVector(d, len / 4); pts.push(p.clone()); }
    const curve = new THREE.CatmullRomCurve3(pts), sides = depth > 3 ? 9 : 5, tube = new THREE.TubeGeometry(curve, 6, 1, sides, false), q = tube.attributes.position;
    for (let i = 0; i <= 6; i++) { const c = curve.getPointAt(i / 6), base = depth === 5 ? Math.pow(1 - i / 6, 5) * 1.1 : 0, k = r * (1 - 0.38 * i / 6 + base);
      for (let j = 0; j <= sides; j++) { const n = i * (sides + 1) + j, flare = depth === 5 ? 1 + 0.18 * Math.sin(j * 2.1 + i * 0.5) : 1; q.setXYZ(n, c.x + (q.getX(n) - c.x) * k * flare, c.y + (q.getY(n) - c.y) * k, c.z + (q.getZ(n) - c.z) * k * flare); } }
    geos.push(tube);
    if (depth <= 2) tips.push(p.clone()); if (depth <= 1) { tips.push(pts[2].clone()); return; }
    const kids = depth === 5 ? 5 : 3, turn = range(0, 6.283);
    for (let i = 0; i < kids; i++) { const t = turn + i * 6.283 / kids + range(-0.35, 0.35), out = depth === 5 ? range(0.75, 1.15) : range(0.5, 0.95);
      limb(p, d.clone().multiplyScalar(0.62).add(new V3(Math.cos(t) * out, range(0.08, 0.5), Math.sin(t) * out)).normalize(), len * range(0.66, 0.8), r * 0.56, depth - 1); }
  };
  limb(at.clone().add(new V3(0, -0.3, 0)), new V3(-0.06, 1, 0.02), 3.3, 0.46, 5);
  // one geometry for all the wood
  const P = [], N = [], I = []; geos.forEach(g => { g.computeVertexNormals(); const o = P.length / 3; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (const i of g.index.array) I.push(i + o); g.dispose(); });
  const wood = new THREE.BufferGeometry(); wood.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wood.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); wood.setIndex(I);
  add(scene, wood, mat('varying vec3 vW, vN; void main(){ vW = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    `varying vec3 vW, vN; uniform vec3 uTint; ${FOG} ${NOISE}
    void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float bark = .6 + .5 * fbm(vec2(atan(n.x, n.z) * 5., vW.y * 1.6));
      vec3 c = vec3(.009, .006, .009) * bark; float rim = pow(1. - max(dot(n, v), 0.), 2.6);
      c += uWarm * rim * (.08 + .7 * max(dot(n, uSun), 0.)) * .6 + vec3(.004, .009, .024) * max(n.y, 0.) + uTint * .06 * exp(-max(vW.y - .4, 0.) * 1.1);
      gl_FragColor = vec4(haze(c, vW), 1.); }`));

  const la = [], ls = []; const mid = at.clone().add(new V3(0, 6.2, 0));
  for (let i = 0; i < FULL.leaves; i++) { const t = tips[Math.floor(rnd() * tips.length)], r = 0.95 * Math.cbrt(rnd()), a = range(0, 6.283), b = Math.acos(range(-1, 1));
    la.push(t.x + r * Math.sin(b) * Math.cos(a), t.y + r * Math.cos(b) * 0.7, t.z + r * Math.sin(b) * Math.sin(a)); ls.push(range(0, 6.283), range(0.09, 0.19) * (small ? 1.5 : 1), rnd()); }
  U.uMid = { value: mid };
  const leaves = inst(new THREE.PlaneGeometry(2, 2), { aAt: [3, la], aSh: [3, ls] });
  add(scene, leaves, mat(`attribute vec3 aAt; attribute vec3 aSh; uniform float uTime; uniform vec3 uMid; varying vec2 vU; varying vec3 vW, vN; varying float vR;
    void main(){ vU = position.xy; vR = aSh.z; vN = normalize(aAt - uMid); vec3 a = aAt; float g = sin(aAt.x * .4 - uTime * .9) * .5 + .5;
      a += vec3(.1, .03, .05) * g * sin(uTime * 1.7 + aSh.z * 30.) + vec3(.09 * g, 0., 0.); vW = a; vec4 m = viewMatrix * vec4(a, 1.);
      float r = aSh.x + .22 * sin(uTime * 1.3 + aSh.z * 50.) * g; vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * position.xy; m.xy += q * aSh.y; gl_Position = projectionMatrix * m; }`,
    `varying vec2 vU; varying vec3 vW, vN; varying float vR; uniform vec3 uMid; ${FOG}
    float leaf(vec2 p, float a){ p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p; p.y -= .45; float w = .24 * (1. - pow(abs(p.y) / .48, 2.)); return step(abs(p.x), w) * step(abs(p.y), .48); }
    void main(){ float m = max(max(leaf(vU, .2), leaf(vU, 2.2)), max(leaf(vU, 4.1), leaf(vU, 5.3))); if (m < .5) discard;
      vec3 v = normalize(vW - cameraPosition); float top = vN.y * .5 + .5, thin = pow(max(dot(v, uSun), 0.), 26.);
      vec3 c = mix(vec3(.001, .008, .012), vec3(.006, .085, .05), top * top * (.4 + .8 * vR)); float outer = smoothstep(.55, 1.15, length((vW - uMid) / vec3(4.4, 2.6, 4.4)));
      c *= .35 + .8 * outer; c += vec3(1., .44, .1) * (thin * (.06 + .8 * vR * vR) * (.25 + outer) + .2 * vR * pow(max(dot(vN, normalize(uSun + vec3(-.2, .9, 0.))), 0.), 3.) * outer);  // sunlight coming through
      c += vec3(.006, .016, .045) * top * outer; gl_FragColor = vec4(haze(c, vW), 1.); }`, { side: THREE.DoubleSide }));
  return leaves;
}

// ---------- plants close to the camera, dark and framing the view ----------
function frame(scene) {
  const la = [], ld = [], ls = [];
  const frond = (x, y, z, dir, up, len) => { for (let i = 2; i < 24; i++) { const t = i / 24, bx = x + dir * len * t * (0.55 + 0.45 * t), by = y + up * len * (t - 0.62 * t * t), w = Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.36 * len;
    for (const s of [-1, 1]) { la.push(bx, by, z + t * 0.12); ld.push(dir * 0.5, s * 0.9 - 0.15); ls.push(w, t, rnd()); } } };
  [[-3.6, -0.3, 1, 1.5, 1.5], [-3.5, -0.35, 1, 0.95, 1.7], [-3.9, 0.1, 1, 1.9, 1.3], [3.7, -0.35, -1, 1.4, 1.5], [3.5, -0.4, -1, 0.85, 1.7], [4, 0.1, -1, 1.9, 1.35]].forEach(([x, y, d, u, l]) => frond(x, y, 0, d, u, l));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.45, 0.13, 0, 0.45, -0.13, 0, 1, 0, 0], 3)); g.setIndex([0, 2, 1, 1, 2, 3]);
  const o = add(scene, inst(g, { aAt: [3, la], aDir: [2, ld], aSh: [3, ls] }), mat(`attribute vec3 aAt; attribute vec2 aDir; attribute vec3 aSh; uniform float uTime; varying float vT;
    void main(){ float sw = .05 * aSh.y * sin(uTime * 1.1 + aAt.x); float a = atan(aDir.y, aDir.x) + sw + .05 * sin(uTime * 1.8 + aSh.z * 9.);
      vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * aSh.x; vT = position.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(aAt + vec3(p.x, p.y + sw * 2., 0.), 1.); }`,
    'varying float vT; uniform vec3 uTint; void main(){ gl_FragColor = vec4(mix(vec3(.004, .01, .014), vec3(.012, .034, .034), vT) + uTint * .006, 1.); }', { side: THREE.DoubleSide }));
  o.position.set(0, 0.72, 5.2); return o;
}

// ---------- light shafts, petals and fireflies ----------
function air(scene, tree) {
  const sa = [], ss = []; for (let i = 0; i < 9; i++) { sa.push(tree.x + range(-5.5, 4.5), 3.6, tree.z + range(0.5, 4)); ss.push(range(0.35, 0.95), rnd()); }
  const glow = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  add(scene, inst(new THREE.PlaneGeometry(2, 2), { aAt: [3, sa], aSh: [2, ss] }), mat(`attribute vec3 aAt; attribute vec2 aSh; varying vec2 vU; varying float vR;
    void main(){ vU = position.xy; vR = aSh.y; vec3 p = aAt + vec3(position.x * aSh.x * (1.4 - position.y * .5) - position.y * 1.7, position.y * 4.2, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `varying vec2 vU; varying float vR; uniform float uTime; uniform vec3 uWarm; void main(){ float a = pow(1. - vU.x * vU.x, 2.) * smoothstep(-1., -.2, vU.y) * smoothstep(1., .1, vU.y);
      gl_FragColor = vec4(uWarm * a * (.032 + .026 * sin(uTime * .35 + vR * 20.)), 1.); }`, { ...glow, side: THREE.DoubleSide }), 5);

  const n = small ? 150 : 380, pa = [], ps = []; for (let i = 0; i < n; i++) { pa.push(rnd(), rnd(), rnd()); ps.push(rnd(), i % 5 < 2 ? 1 : 0); }
  add(scene, inst(new THREE.PlaneGeometry(2, 2), { aAt: [3, pa], aSh: [2, ps] }), mat(`attribute vec3 aAt; attribute vec2 aSh; uniform float uTime; varying vec2 vU, vS; varying float vA;
    void main(){ vU = position.xy; vS = aSh; float t = uTime, r = aSh.x; vec3 p;
      if (aSh.y > .5) { p = vec3(aAt.x * 22. - 11., .35 + aAt.y * 2.1, aAt.z * 12. - 8.5); p += vec3(sin(t * .31 + r * 40.), .35 * sin(t * .5 + r * 70.), cos(t * .27 + r * 55.)) * .8; vA = pow(.5 + .5 * sin(t * (.7 + r) + r * 60.), 2.5); }
      else { p = vec3(mod(aAt.x * 24. + t * (.35 + r * .4), 24.) - 12., 7. - mod(aAt.y * 7. + t * (.16 + r * .14), 7.), aAt.z * 10. - 7.); p.xz += vec2(sin(t * .8 + r * 30.), cos(t * .6 + r * 20.)) * .4; vA = smoothstep(0., .8, p.y) * smoothstep(7., 5.6, p.y); }
      vec4 m = viewMatrix * vec4(p, 1.); float a = t * (.6 + r) + r * 60.; vec2 q = aSh.y > .5 ? position.xy * .085 : mat2(cos(a), -sin(a), sin(a), cos(a)) * (position.xy * vec2(.05, .02 + .014 * sin(a * 1.7)));
      m.xy += q; gl_Position = projectionMatrix * m; }`,
    `varying vec2 vU, vS; varying float vA; uniform vec3 uTint, uWarm; void main(){ float r = length(vU); if (r > 1.) discard;
      if (vS.y > .5) gl_FragColor = vec4((uTint * uTint * 2.2 + .12) * (2.4 * exp(-r * r * 22.) + .16 * pow(1. - r, 2.)) * vA, 1.);
      else gl_FragColor = vec4(mix(uWarm, uTint, .35) * .55 * vA, 1.); }`, glow), 6);
}

let S = null;
function build() {
  const canvas = document.createElement('canvas'); canvas.className = 'h3d-c';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200), tree = new V3(3.5, height(3.5, -5.2), -5.2);
  U.uTree.value.copy(tree);
  sky(scene); const grass = meadow(scene, tree), leaves = bigTree(scene, tree), near = frame(scene); air(scene, tree);
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
  const composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.7, 0.75, 0.72);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  S = { canvas, renderer, scene, camera, composer, bloom, grass, leaves, near, tree, box: null, raf: 0, t: 0, last: 0, seen: true, level: 0, slow: [], sum: 0, px: 0, py: 0, cx: 0, cy: 0, tint: U.uTint.value.clone(), lit: new V3(0.5, 0.7, 2.6), w: 0, h: 0 };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); if (S && S.box) S.box.classList.remove('on'); });
  S.io = new IntersectionObserver(l => { S.seen = l[l.length - 1].isIntersecting; wake(); });
  S.ro = new ResizeObserver(() => { size(); draw(0); });
  S.fresh = true;
}
function size() {
  if (!S || !S.box) return; const w = S.box.clientWidth, h = S.box.clientHeight; if (!w || !h) return;
  S.w = w; S.h = h; const r = Math.min(devicePixelRatio || 1, FULL.ratio) * [1, 0.8, 0.62, 0.5][S.level];
  S.renderer.setPixelRatio(r); S.renderer.setSize(w, h, false); S.composer.setPixelRatio(r); S.composer.setSize(w, h);
  const a = w / h; S.camera.aspect = a; S.camera.fov = a < 0.8 ? 58 : a < 1.2 ? 50 : 42; S.camera.updateProjectionMatrix();
  S.shift = a < 0.9 ? 3.2 : a < 1.4 ? 1.6 : 0;   // on tall screens the camera moves over so the tree stays in view
  S.near.scale.x = Math.tan(S.camera.fov * Math.PI / 360) * 3.4 * a / 3.25;
}
const ray = new THREE.Raycaster(), flat = new THREE.Plane(new V3(0, 1, 0), -0.45), hit = new V3();
function draw(dt) {
  const s = S; s.t += dt; U.uTime.value = 40 + s.t; const k = 1 - Math.exp(-dt * 2.4);
  s.cx += (s.px - s.cx) * k; s.cy += (s.py - s.cy) * k; U.uTint.value.lerp(s.tint, dt ? k * 0.7 : 1);
  s.camera.position.set(s.shift + s.cx * 0.55 + Math.sin(s.t * 0.11) * 0.16, 1.62 - s.cy * 0.16, 8.6); s.camera.lookAt(s.shift + s.cx * 0.16, 2.45 - s.cy * 0.1, 0);
  s.near.position.x = s.shift - s.cx * 0.12;
  // the wandering light: follows the pointer over the grass, or drifts by itself
  if (s.moved && s.t - s.moved < 6) { ray.setFromCamera({ x: s.px, y: Math.min(-0.12, -s.py) }, s.camera); if (ray.ray.intersectPlane(flat, hit) && hit.z > -9) s.lit.copy(hit); }
  else s.lit.set(s.shift + Math.sin(s.t * 0.23) * 2.6, 0.6, 2.4 + Math.cos(s.t * 0.31) * 1.6);
  U.uLight.value.lerp(s.lit, dt ? k : 1);
  s.composer.render(dt);
}
// How long one frame really takes to draw, in milliseconds. Reading a pixel back makes the graphics card finish first.
const px = new Uint8Array(4);
function cost() {
  const gl = S.renderer.getContext(); let best = 1e9;
  for (let i = 0; i < 2; i++) { const a = performance.now(); draw(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); best = Math.min(best, performance.now() - a); }
  return best;
}
function lower(n) { S.level = Math.min(3, S.level + n); S.grass.instanceCount = Math.round(FULL.grass * [1, 0.7, 0.45, 0.28][S.level]); if (S.level > 1) S.bloom.strength = 0.5; size(); draw(0); }
// Lower the detail while drawing is slow. If even the lowest detail crawls, hold a still picture instead.
function fit(ms) { if (ms > 20 && S.level < 3) lower(ms > 45 ? 2 : 1); else if (ms > 90) S.held = true; }
// Gaps between frames can also come from a throttled tab, so a slow spell is confirmed by timing a frame.
function pace(dt) {
  S.slow.push(dt); S.sum += dt; if (S.slow.length < 45 && !(S.sum > 2.5 && S.slow.length > 7)) return;
  const m = S.slow.sort((a, b) => a - b)[S.slow.length >> 1]; S.slow = []; S.sum = 0;
  if (m > 0.027) fit(cost());
}
function loop(now) {
  S.raf = 0; if (!S.box || !S.seen || document.hidden || still.matches) return;
  const raw = (now - (S.last || now)) / 1000; S.last = now; draw(Math.min(0.1, raw)); if (raw > 0 && raw < 0.7) pace(raw); if (S.held) return;
  S.raf = requestAnimationFrame(loop);
}
function wake() { if (!S || !S.box || S.raf || S.held || still.matches || document.hidden || !S.seen) return; S.last = 0; S.raf = requestAnimationFrame(loop); }
function stop() { if (!S) return; cancelAnimationFrame(S.raf); S.raf = 0; S.io.disconnect(); S.ro.disconnect(); S.box = null; }
function start(box) {
  try {
    if (!S) build(); else stop();
    S.box = box; box.prepend(S.canvas); S.seen = true; size(); draw(0); if (S.fresh) { S.fresh = false; for (let i = 0; i < 3 && !S.held; i++) fit(cost()); } box.classList.add('on'); S.io.observe(box); S.ro.observe(box); wake(); return true;
  } catch (e) { console.warn('The landing scene could not start, so the page uses its plain background.', e.message); S = null; return false; }
}
addEventListener('pointermove', e => { if (!S || !S.w || e.pointerType === 'touch') return; S.px = e.clientX / innerWidth * 2 - 1; S.py = (e.clientY + 0) / Math.max(1, S.h) * 2 - 1; S.py = Math.max(-1, Math.min(1, S.py)); S.moved = S.t; }, { passive: true });
document.addEventListener('visibilitychange', wake);
still.addEventListener('change', () => { if (S && S.box) { draw(0); wake(); } });
window.Home3D = {
  start, stop, info: () => S && { level: S.level, grass: S.grass.instanceCount, w: S.w, h: S.h, t: S.t, running: !!S.raf, held: !!S.held, calls: S.renderer.info.render.triangles },
  step: dt => S && S.box && draw(dt), fit: ms => S && fit(ms), cost: () => S && S.box && cost(),
  tint: css => { const c = new C3(css), h = {}; c.getHSL(h); c.setHSL(h.h, Math.max(0.72, h.s), Math.min(0.6, Math.max(0.48, h.l))); if (S) { S.tint.copy(c); if (still.matches && S.box) draw(0); } else U.uTint.value.copy(c); }
};
