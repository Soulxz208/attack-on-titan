/* ATTACK ON TITAN 3D – PIXEL CHIBI (prototype)
 * Three.js r160, không cần build. Mọi model được dựng bằng khối voxel + texture pixel vẽ bằng canvas.
 */
(function () {
'use strict';

// ---------------------------------------------------------------- utils
const $ = (id) => document.getElementById(id);
const V3 = THREE.Vector3;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _f = new V3();
const UP = new V3(0, 1, 0);
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
if (!isTouch) document.body.classList.add('desktop');

// ---------------------------------------------------------------- renderer / scene
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const SKY = 0xa8d0f0;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 90, 330);
const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 900);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  // độ phân giải thấp có chủ đích => phong cách pixel + nhẹ cho điện thoại
  const pr = Math.min(window.devicePixelRatio || 1, Math.max(0.5, 500 / h));
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--s', clamp(Math.min(w, h) / 400, 0.72, 1.3).toFixed(3));
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));
resize();

const hemi = new THREE.HemisphereLight(0xdcecff, 0x806c50, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d2, 2.3);
const SUN_DIR = new V3(0.55, 1, 0.3).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
{ const c = sun.shadow.camera; c.left = -55; c.right = 55; c.top = 55; c.bottom = -55; c.near = 1; c.far = 320; }
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- pixel textures
function makeTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function px(g, x, y, c, w = 1, h = 1) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255) | 0, gg = clamp(((n >> 8) & 255) + amt, 0, 255) | 0, b = clamp((n & 255) + amt, 0, 255) | 0;
  return '#' + ((1 << 24) | (r << 16) | (gg << 8) | b).toString(16).slice(1);
}
function noise(g, w, h, base, v) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px(g, x, y, shade(base, (Math.random() - 0.5) * v)); }

const PLASTERS = ['#eadfc8', '#f1ece0', '#e3cfa6', '#d9c9b0'];
const wallTex = PLASTERS.map((pl, i) => makeTex(16, 16, (g) => {
  noise(g, 16, 16, pl, 14);
  const wood = i % 2 ? '#5b3a24' : '#6e4529';
  px(g, 0, 0, wood, 16, 1); px(g, 0, 15, shade(wood, -15), 16, 1); px(g, 0, 0, wood, 1, 16); px(g, 15, 0, wood, 1, 16);
  if (i === 2) { for (let k = 1; k < 7; k++) { px(g, k, 14 - k * 2, wood, 1, 2); px(g, 15 - k, 14 - k * 2, wood, 1, 2); } }
  // window
  px(g, 5, 4, '#7a5a3a', 6, 8); px(g, 6, 5, '#2d4560', 4, 6); px(g, 6, 5, '#5f86a8', 1, 2); px(g, 8, 5, '#3c5a78', 1, 6);
  px(g, 6, 8, '#3c5a78', 4, 1); px(g, 4, 12, '#8a6a48', 8, 1);
  if (i !== 2) { px(g, 3, 4, '#2f5a3a', 2, 8); px(g, 11, 4, '#2f5a3a', 2, 8); }
}));
const stoneTex = makeTex(16, 16, (g) => {
  noise(g, 16, 16, '#a19c8f', 18);
  for (let y = 0; y < 16; y += 4) { px(g, 0, y, '#77736a', 16, 1); const o = (y / 4) % 2 ? 4 : 0; for (let x = o; x < 16; x += 8) px(g, x, y, '#77736a', 1, 4); }
});
const cobbleTex = makeTex(16, 16, (g) => {
  noise(g, 16, 16, '#9b9384', 16);
  for (let y = 0; y < 16; y += 4) { px(g, 0, y, '#7a7366', 16, 1); const o = (y / 4) % 2 ? 2 : 0; for (let x = o; x < 16; x += 4) px(g, x, y, '#7a7366', 1, 4); }
});
const grassTex = makeTex(16, 16, (g) => { noise(g, 16, 16, '#6c9a4a', 22); });
const roofTex = ['#b04a32', '#8f3b2a', '#6a5a52', '#a8623a'].map((c) => makeTex(16, 16, (g) => {
  noise(g, 16, 16, c, 14);
  for (let y = 0; y < 16; y += 4) { px(g, 0, y + 3, shade(c, -45), 16, 1); const o = (y / 4) % 2 ? 2 : 0; for (let x = o; x < 16; x += 4) px(g, x, y, shade(c, -30), 1, 3); }
}));
const crateTex = makeTex(16, 16, (g) => {
  noise(g, 16, 16, '#7d5b34', 12);
  px(g, 0, 0, '#4b3420', 16, 1); px(g, 0, 15, '#4b3420', 16, 1); px(g, 0, 0, '#4b3420', 1, 16); px(g, 15, 0, '#4b3420', 1, 16);
  px(g, 6, 3, '#e8e0c8', 4, 10); px(g, 3, 6, '#e8e0c8', 10, 4); px(g, 7, 4, '#2f8a4a', 2, 8); px(g, 4, 7, '#2f8a4a', 8, 2);
});

// ---------------------------------------------------------------- materials / voxel helpers
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const matCache = {};
function mat(c) { return matCache[c] || (matCache[c] = new THREE.MeshLambertMaterial({ color: c })); }
function tmat(tex) { return new THREE.MeshLambertMaterial({ map: tex }); }
function vbox(w, h, d, m, parent, x, y, z) {
  const mesh = new THREE.Mesh(unitBox, typeof m === 'string' ? mat(m) : m);
  mesh.scale.set(w, h, d); mesh.position.set(x, y, z); mesh.castShadow = true;
  parent.add(mesh); return mesh;
}
function scaleBoxUV(geo, w, h, d, tile) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tile, uv.getY(k) * dims[f][1] / tile); }
  uv.needsUpdate = true;
}
// lăng trụ tam giác (mái nhà): x∈[-.5,.5], đáy y=0, đỉnh y=1, z∈[-.5,.5]
const prismGeo = (() => {
  const A0 = [-.5, 0, -.5], B0 = [-.5, 0, .5], C0 = [-.5, 1, 0], A1 = [.5, 0, -.5], B1 = [.5, 0, .5], C1 = [.5, 1, 0];
  const tris = [[A0, B0, C0], [A1, C1, B1], [B0, B1, C1], [B0, C1, C0], [A0, C0, C1], [A0, C1, A1], [A0, A1, B1], [A0, B1, B0]];
  const pos = [], uv = [];
  for (const t of tris) for (const v of t) { pos.push(...v); uv.push((v[0] + .5) * 3, v[1] * 2 + (v[2] + .5)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
})();

// ---------------------------------------------------------------- audio (tổng hợp, không cần file)
let actx = null, noiseBuf = null, gasGain = null;
function unlockAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.6;
    gasGain = actx.createGain(); gasGain.gain.value = 0;
    src.connect(f); f.connect(gasGain); gasGain.connect(actx.destination); src.start();
  } catch (e) { actx = null; }
}
function sNoise(dur, freq, toFreq, gain, type = 'bandpass') {
  if (!actx) return;
  const t = actx.currentTime, src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(toFreq, t + dur); f.Q.value = 1;
  const g = actx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(actx.destination); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
}
function sTone(freq, toFreq, dur, gain, type = 'square') {
  if (!actx) return;
  const t = actx.currentTime, o = actx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  hook() { sTone(1400, 500, 0.09, 0.05); sNoise(0.12, 4000, 1500, 0.08); },
  attach() { sTone(260, 120, 0.06, 0.08); sNoise(0.05, 2500, 800, 0.1); },
  slash() { sNoise(0.16, 5000, 900, 0.22); },
  hit() { sNoise(0.18, 900, 200, 0.3, 'lowpass'); sTone(180, 60, 0.15, 0.12, 'sawtooth'); },
  kill() { sNoise(0.45, 1200, 120, 0.4, 'lowpass'); sTone(110, 40, 0.4, 0.2, 'sawtooth'); },
  hurt() { sTone(220, 70, 0.3, 0.18, 'sawtooth'); },
  step(v) { sTone(70, 30, 0.25, 0.25 * v, 'sine'); },
  crash() { sNoise(0.9, 600, 80, 0.45, 'lowpass'); },
  swap() { sTone(900, 1800, 0.08, 0.05); setTimeout(() => sTone(1800, 2400, 0.06, 0.05), 120); },
  burst() { sNoise(0.25, 2500, 800, 0.18); },
};

// ---------------------------------------------------------------- world / city
const colliders = []; // {min,max,b,kind}
const buildings = [];
function addCollider(min, max, b, kind) { const c = { min, max, b, kind, on: true }; colliders.push(c); return c; }

const wallMats = wallTex.map(tmat);
const roofMats = roofTex.map(tmat);
const stoneMat = tmat(stoneTex);

function makeBuilding(x, z, w, d, floors, opt = {}) {
  const h = floors * 4;
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const geo = new THREE.BoxGeometry(w, h, d); scaleBoxUV(geo, w, h, d, 4);
  const body = new THREE.Mesh(geo, opt.mat || pick(wallMats)); body.position.y = h / 2;
  body.castShadow = true; body.receiveShadow = true; g.add(body);
  const rh = opt.roofH || Math.min(w, d) * 0.5;
  const roof = new THREE.Mesh(prismGeo, opt.roofMat || pick(roofMats)); roof.position.y = h; roof.castShadow = true;
  if (d > w) { roof.rotation.y = Math.PI / 2; roof.scale.set(d + 0.8, rh, w + 0.8); } else roof.scale.set(w + 0.8, rh, d + 0.8);
  g.add(roof);
  scene.add(g);
  const b = { g, x, z, w, d, h, rh, collapsed: false, collapseT: -1, collapsible: opt.collapsible !== false };
  b.body = addCollider(new V3(x - w / 2, 0, z - d / 2), new V3(x + w / 2, h, z + d / 2), b, 'body');
  const iw = (d > w ? w : d) * 0.25;
  b.roof = d > w
    ? addCollider(new V3(x - w / 2 + iw, h, z - d / 2), new V3(x + w / 2 - iw, h + rh * 0.55, z + d / 2), b, 'roof')
    : addCollider(new V3(x - w / 2, h, z - d / 2 + iw), new V3(x + w / 2, h + rh * 0.55, z + d / 2 - iw), b, 'roof');
  buildings.push(b);
  return b;
}

// mặt đất
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(340, 340), tmat(cobbleTex));
  cobbleTex.repeat.set(85, 85);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), tmat(grassTex));
  grassTex.repeat.set(350, 350);
  grass.rotation.x = -Math.PI / 2; grass.position.y = -1.5; scene.add(grass);
}
// tường thành (Wall) bao quanh
const WALL = 160, WALL_H = 52;
for (const [x, z, w, d] of [[0, -WALL, 2 * WALL + 8, 8], [0, WALL, 2 * WALL + 8, 8], [-WALL, 0, 8, 2 * WALL], [WALL, 0, 8, 2 * WALL]]) {
  const geo = new THREE.BoxGeometry(w, WALL_H, d); scaleBoxUV(geo, w, WALL_H, d, 6);
  const m = new THREE.Mesh(geo, stoneMat); m.position.set(x, WALL_H / 2, z); m.receiveShadow = true; scene.add(m);
  addCollider(new V3(x - w / 2, 0, z - d / 2), new V3(x + w / 2, WALL_H, z + d / 2), null, 'wall');
}
// lưới thành phố
const CELL = 40;
const streetPts = [];
for (let i = -4; i <= 3; i++) for (let j = -4; j <= 3; j++) streetPts.push(new V3(i * CELL + 20, 0, j * CELL + 20));
for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
  const cx = i * CELL, cz = j * CELL;
  if (i === 0 && j === 0) continue; // quảng trường
  const r = Math.random();
  if (r < 0.1) { // công viên nhỏ
    for (let k = 0; k < 3; k++) makeTree(cx + rand(-9, 9), cz + rand(-9, 9));
    continue;
  }
  if (r < 0.22) { // tháp cao / nhà thờ
    makeBuilding(cx, cz, 12, 12, 6 + ((Math.random() * 3) | 0), { roofH: 9 });
    makeBuilding(cx + (Math.random() < .5 ? -1 : 1) * 4, cz + 10, 16, 8, 2);
    continue;
  }
  for (const [ox, oz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
    if (Math.random() < 0.18) continue;
    const w = pick([8, 12]), d = pick([8, 12]);
    makeBuilding(cx + ox + rand(-0.5, 0.5), cz + oz + rand(-0.5, 0.5), w, d, 2 + ((Math.random() * 3) | 0));
  }
}
// quảng trường trung tâm: tháp đồng hồ
const clockTower = makeBuilding(0, 0, 8, 8, 9, { mat: stoneMat, roofMat: roofMats[1], roofH: 10, collapsible: false });
{
  const face = makeTex(16, 16, (g) => {
    px(g, 0, 0, '#a19c8f', 16, 16); px(g, 2, 2, '#f4eed8', 12, 12); px(g, 3, 1, '#f4eed8', 10, 14); px(g, 1, 3, '#f4eed8', 14, 10);
    px(g, 7, 3, '#222', 2, 6); px(g, 8, 7, '#222', 4, 2);
  });
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), tmat(face));
    const a = k * Math.PI / 2; m.position.set(Math.sin(a) * 4.02, 30, Math.cos(a) * 4.02); m.rotation.y = a; scene.add(m);
  }
}
function makeTree(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  vbox(0.8, 3, 0.8, '#6b4a2e', g, 0, 1.5, 0);
  const leaf = pick(['#4f8a3a', '#5d9a40', '#3f7a34']);
  vbox(4, 3, 4, leaf, g, 0, 4, 0); vbox(2.8, 1.6, 2.8, shade(leaf, 15), g, 0, 6, 0);
  scene.add(g);
}
for (const [x, z] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) makeTree(x, z);

// mây (instanced)
{
  const N = 60, cm = new THREE.InstancedMesh(unitBox, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777 }), N);
  const o = new THREE.Object3D(); let k = 0;
  for (let c = 0; c < 15; c++) {
    const cx = rand(-450, 450), cz = rand(-450, 450), cy = rand(110, 160);
    for (let i = 0; i < 4; i++, k++) { o.position.set(cx + rand(-18, 18), cy + rand(-3, 3), cz + rand(-10, 10)); o.scale.set(rand(14, 30), rand(5, 9), rand(10, 20)); o.updateMatrix(); cm.setMatrixAt(k, o.matrix); }
  }
  scene.add(cm);
}

// hòm tiếp tế (gas + kiếm + máu)
const supplies = [];
function makeSupply(x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const box = vbox(1.3, 1.1, 1.3, tmat(crateTex), g, 0, 0.55, 0);
  const flag = vbox(0.12, 2.6, 0.12, '#ddd', g, 0.5, 1.3, 0.5);
  const cloth = vbox(0.9, 0.6, 0.05, '#2f8a4a', g, 0.95, 2.3, 0.5);
  scene.add(g);
  supplies.push({ g, box, cloth, cd: 0, pos: new V3(x, y, z) });
}
makeSupply(6, 0, 6);
{ // trên vài mái nhà thấp
  const cands = buildings.filter((b) => b.collapsible && b.h <= 12).sort(() => Math.random() - 0.5).slice(0, 5);
  for (const b of cands) { b.supply = true; b.collapsible = false; makeSupply(b.x, b.h + b.rh - 0.3, b.z); }
}

// ---------------------------------------------------------------- particles (1 InstancedMesh)
const PMAX = 900;
const pMesh = new THREE.InstancedMesh(unitBox, new THREE.MeshBasicMaterial({ color: 0xffffff }), PMAX);
pMesh.frustumCulled = false; pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const P = { x: new Float32Array(PMAX), y: new Float32Array(PMAX), z: new Float32Array(PMAX), vx: new Float32Array(PMAX), vy: new Float32Array(PMAX), vz: new Float32Array(PMAX),
  life: new Float32Array(PMAX), max: new Float32Array(PMAX), size: new Float32Array(PMAX), grav: new Float32Array(PMAX), drag: new Float32Array(PMAX), grow: new Float32Array(PMAX), live: new Uint8Array(PMAX) };
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), _col = new THREE.Color(), _o3 = new THREE.Object3D();
for (let i = 0; i < PMAX; i++) { pMesh.setMatrixAt(i, ZERO); pMesh.setColorAt(i, _col.set(0xffffff)); }
scene.add(pMesh);
let pNext = 0;
function emit(pos, n, o) {
  for (let k = 0; k < n; k++) {
    const i = pNext; pNext = (pNext + 1) % PMAX;
    const sp = o.speed * rand(0.4, 1);
    let dx = rand(-1, 1), dy = rand(-1, 1), dz = rand(-1, 1);
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    if (o.dir) { const s = o.spread ?? 0.5; dx = o.dir.x + dx * s; dy = o.dir.y + dy * s; dz = o.dir.z + dz * s; }
    P.x[i] = pos.x + rand(-1, 1) * (o.jitter || 0); P.y[i] = pos.y + rand(-1, 1) * (o.jitter || 0); P.z[i] = pos.z + rand(-1, 1) * (o.jitter || 0);
    P.vx[i] = dx * sp; P.vy[i] = dy * sp + (o.up || 0); P.vz[i] = dz * sp;
    P.life[i] = P.max[i] = o.life * rand(0.6, 1.2); P.size[i] = o.size * rand(0.6, 1.3);
    P.grav[i] = o.grav || 0; P.drag[i] = o.drag || 0; P.grow[i] = o.grow || 0; P.live[i] = 1;
    _col.set(o.color); if (o.cj) _col.offsetHSL(0, 0, rand(-o.cj, o.cj));
    pMesh.setColorAt(i, _col);
  }
  pMesh.instanceColor.needsUpdate = true;
}
function updateParticles(dt) {
  for (let i = 0; i < PMAX; i++) {
    if (!P.live[i]) continue;
    P.life[i] -= dt;
    if (P.life[i] <= 0) { P.live[i] = 0; pMesh.setMatrixAt(i, ZERO); continue; }
    const dr = Math.exp(-P.drag[i] * dt);
    P.vx[i] *= dr; P.vz[i] *= dr; P.vy[i] = P.vy[i] * dr - P.grav[i] * dt;
    P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt; P.z[i] += P.vz[i] * dt;
    if (P.y[i] < 0.05 && P.grav[i] > 0) { P.y[i] = 0.05; P.vy[i] *= -0.3; P.vx[i] *= 0.6; P.vz[i] *= 0.6; }
    const t = P.life[i] / P.max[i];
    const cx = P.x[i] - camera.position.x, cy = P.y[i] - camera.position.y, cz = P.z[i] - camera.position.z;
    if (cx * cx + cy * cy + cz * cz < 12) { pMesh.setMatrixAt(i, ZERO); continue; }
    const s = P.size[i] * (P.grow[i] ? (1 + (1 - t) * P.grow[i]) * Math.min(1, t * 3) : Math.min(1, t * 2.5));
    _o3.position.set(P.x[i], P.y[i], P.z[i]); _o3.rotation.set(i, i * 1.7 + t, 0); _o3.scale.setScalar(s); _o3.updateMatrix();
    pMesh.setMatrixAt(i, _o3.matrix);
  }
  pMesh.instanceMatrix.needsUpdate = true;
}

// vệt chém
const trailGeo = new THREE.RingGeometry(0.5, 1.45, 16, 1, 0, Math.PI * 1.35);
const trails = [];
for (let i = 0; i < 5; i++) {
  const m = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.visible = false; scene.add(m); trails.push({ m, life: 0 });
}
let trailI = 0;
function spawnTrail(yaw, tilt, scale = 1) {
  const t = trails[trailI++ % trails.length];
  t.life = 0.22; t.m.visible = true; t.yaw = yaw; t.tilt = tilt; t.scale = scale;
}
function updateTrails(dt) {
  for (const t of trails) {
    if (t.life <= 0) { t.m.visible = false; continue; }
    t.life -= dt;
    const k = Math.max(0, t.life / 0.22);
    t.m.material.opacity = k * 0.95;
    t.m.position.copy(player.pos).y += 0.8;
    t.m.rotation.set(-Math.PI / 2 + t.tilt, 0, t.yaw + (1 - k) * 2.4, 'YXZ');
    t.m.scale.setScalar(t.scale * (1 + (1 - k) * 0.4));
  }
}

// ---------------------------------------------------------------- LEVI (voxel chibi)
const C = { skin: '#f2d0b4', hair: '#17171c', jacket: '#7a5236', shirt: '#eeeeea', pants: '#e9e6da', boot: '#3a2618', strap: '#3b2a1e',
  metal: '#8b939d', dark: '#4a5058', blade: '#dfe6ee', cape: '#2f5d3c' };
const leviFace = makeTex(16, 16, (g) => {
  px(g, 0, 0, C.skin, 16, 16);
  px(g, 0, 0, C.hair, 16, 6);
  for (const [x, w] of [[0, 4], [5, 3], [9, 2], [12, 4]]) px(g, x, 6, C.hair, w, 1);
  for (const [x, w] of [[0, 3], [6, 1], [10, 1], [13, 3]]) px(g, x, 7, C.hair, w, 1);
  px(g, 0, 8, C.hair, 2, 1); px(g, 14, 8, C.hair, 2, 1);
  px(g, 3, 8, '#2a2222', 4, 1); px(g, 9, 8, '#2a2222', 4, 1);     // lông mày
  px(g, 3, 9, '#1d1a1a', 4, 1); px(g, 9, 9, '#1d1a1a', 4, 1);     // mí mắt sắc
  px(g, 3, 10, '#f8f8f8'); px(g, 4, 10, '#4f5866', 2, 1); px(g, 6, 10, '#f8f8f8');
  px(g, 9, 10, '#f8f8f8'); px(g, 10, 10, '#4f5866', 2, 1); px(g, 12, 10, '#f8f8f8');
  px(g, 4, 11, '#ddb59a', 2, 1); px(g, 10, 11, '#ddb59a', 2, 1);  // quầng mắt
  px(g, 7, 13, '#b06e64', 2, 1);                                    // miệng
});
const leviSide = makeTex(16, 16, (g) => { px(g, 0, 0, C.hair, 16, 8); px(g, 0, 8, '#3d383a', 16, 8); px(g, 6, 9, '#e7c2a5', 4, 4); });
const leviBack = makeTex(16, 16, (g) => { px(g, 0, 0, C.hair, 16, 10); px(g, 0, 10, '#3d383a', 16, 6); });
const torsoFront = makeTex(16, 16, (g) => {
  px(g, 0, 0, C.shirt, 16, 16);
  px(g, 0, 0, C.jacket, 5, 10); px(g, 11, 0, C.jacket, 5, 10); px(g, 4, 0, shade(C.jacket, 20), 1, 10); px(g, 11, 0, shade(C.jacket, 20), 1, 10);
  px(g, 6, 0, '#ffffff', 4, 5); px(g, 7, 5, '#ffffff', 2, 2);  // cravat
  px(g, 2, 0, C.strap, 1, 16); px(g, 13, 0, C.strap, 1, 16); px(g, 0, 11, C.strap, 16, 1); px(g, 3, 13, C.strap, 10, 1);
});
const torsoSide = makeTex(16, 16, (g) => { px(g, 0, 0, C.shirt, 16, 16); px(g, 0, 0, C.jacket, 16, 10); px(g, 0, 11, C.strap, 16, 1); });
const capeBack = makeTex(16, 20, (g) => {
  noise(g, 16, 20, C.cape, 8);
  // biểu tượng đôi cánh (đơn giản hoá)
  px(g, 4, 6, '#f4f4f4', 4, 6); px(g, 3, 7, '#f4f4f4', 1, 4); px(g, 5, 12, '#f4f4f4', 3, 1);
  px(g, 8, 6, '#3a66c4', 4, 6); px(g, 12, 7, '#3a66c4', 1, 4); px(g, 8, 12, '#3a66c4', 3, 1);
  px(g, 5, 8, '#cfcfcf', 3, 1); px(g, 8, 8, '#2a4c98', 3, 1); px(g, 5, 10, '#cfcfcf', 3, 1); px(g, 8, 10, '#2a4c98', 3, 1);
});

function buildLevi() {
  const root = new THREE.Group();
  const pivot = new THREE.Group(); pivot.position.y = 0.75; root.add(pivot);
  const Y = (y) => y - 0.75;
  const legs = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.12 * sx, Y(0.46), 0); pivot.add(g);
    vbox(0.19, 0.24, 0.21, C.pants, g, 0, -0.11, 0);
    vbox(0.21, 0.26, 0.24, C.boot, g, 0, -0.33, 0.01);
    vbox(0.215, 0.035, 0.225, C.strap, g, 0, -0.05, 0);
    legs.push(g);
  }
  vbox(0.48, 0.07, 0.3, C.strap, pivot, 0, Y(0.49), 0);
  const torso = new THREE.Mesh(unitBox, [tmat(torsoSide), tmat(torsoSide), mat(C.jacket), mat(C.shirt), tmat(torsoFront), tmat(torsoSide)]);
  torso.scale.set(0.46, 0.4, 0.28); torso.position.set(0, Y(0.69), 0); torso.castShadow = true; pivot.add(torso);
  vbox(0.13, 0.1, 0.06, '#ffffff', pivot, 0, Y(0.83), 0.15); // cravat
  // ODM gear
  for (const sx of [-1, 1]) {
    vbox(0.1, 0.2, 0.46, C.metal, pivot, 0.31 * sx, Y(0.38), -0.02);
    vbox(0.11, 0.04, 0.47, C.dark, pivot, 0.31 * sx, Y(0.46), -0.02);
  }
  vbox(0.6, 0.13, 0.13, '#a3adb8', pivot, 0, Y(0.56), -0.22);
  vbox(0.6, 0.13, 0.13, '#a3adb8', pivot, 0, Y(0.42), -0.22);
  vbox(0.16, 0.16, 0.1, C.dark, pivot, 0, Y(0.49), -0.31);
  // tay + kiếm
  const arms = [], blades = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(0.29 * sx, Y(0.85), 0); pivot.add(g);
    vbox(0.14, 0.34, 0.16, C.jacket, g, 0, -0.17, 0);
    vbox(0.13, 0.11, 0.13, C.skin, g, 0, -0.39, 0);
    const hand = new THREE.Group(); hand.position.set(0, -0.4, 0); g.add(hand);
    vbox(0.07, 0.07, 0.2, C.dark, hand, 0, 0, 0.04);
    const bl = vbox(0.03, 0.09, 0.85, new THREE.MeshLambertMaterial({ color: C.blade, emissive: 0x2a3138 }), hand, 0, 0, 0.56);
    arms.push(g); blades.push(bl);
  }
  // đầu
  const head = new THREE.Group(); head.position.set(0, Y(0.88), 0); pivot.add(head);
  const hm = new THREE.Mesh(unitBox, [tmat(leviSide), tmat(leviSide), mat(C.hair), mat(C.skin), tmat(leviFace), tmat(leviBack)]);
  hm.scale.set(0.62, 0.56, 0.56); hm.position.y = 0.29; hm.castShadow = true; head.add(hm);
  vbox(0.66, 0.12, 0.6, C.hair, head, 0, 0.6, 0);
  vbox(0.66, 0.16, 0.6, C.hair, head, 0, 0.5, 0.005);
  vbox(0.22, 0.08, 0.06, C.hair, head, -0.14, 0.42, 0.29);
  vbox(0.18, 0.06, 0.06, C.hair, head, 0.16, 0.43, 0.29);
  // áo choàng
  const cape = new THREE.Group(); cape.position.set(0, Y(0.87), -0.31); pivot.add(cape);
  const cm = new THREE.Mesh(unitBox, [mat(C.cape), mat(C.cape), mat(C.cape), mat(C.cape), mat(shade(C.cape, -10)), tmat(capeBack)]);
  cm.scale.set(0.52, 0.62, 0.03); cm.position.y = -0.31; cm.castShadow = true; cape.add(cm);
  vbox(0.4, 0.1, 0.22, C.cape, pivot, 0, Y(0.88), -0.2);
  scene.add(root);
  return { root, pivot, legs, arms, blades, head, cape };
}

// ---------------------------------------------------------------- player state
const player = {
  pos: new V3(0, 0, 14), vel: new V3(), onGround: true, facing: Math.PI, hp: 100, gas: 100, blade: 100, spares: 6,
  alive: true, inv: 0, slashCD: 0, slashT: 0, spinT: 0, flipT: 0, swapT: 0, kills: 0, hurtT: 0, deadT: 0, lastHurt: 0,
  center: new V3(), model: null, animT: 0,
};
player.model = buildLevi();
const PR = 0.32, PH = 1.5, G = 25, RUN = 10;

// ---------------------------------------------------------------- hooks
const ropeMat = new THREE.LineBasicMaterial({ color: 0x262a30 });
function makeHook(side) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3));
  const line = new THREE.Line(geo, ropeMat); line.frustumCulled = false; line.visible = false; scene.add(line);
  const headMesh = vbox(0.14, 0.14, 0.3, '#3c4148', scene, 0, 0, 0); headMesh.visible = false; headMesh.castShadow = false;
  return { side, state: 'idle', head: new V3(), target: new V3(), obj: null, local: new V3(), titan: null, b: null, len: 0, miss: false, owner: null, line, headMesh, t: 0 };
}
const hooks = [makeHook(-1), makeHook(1)];
function gearPos(side, out) {
  const f = player.facing, ox = -side * 0.32, oz = -0.05;
  return out.set(player.pos.x + ox * Math.cos(f) + oz * Math.sin(f), player.pos.y + 0.5, player.pos.z - ox * Math.sin(f) + oz * Math.cos(f));
}

// ray tests
function rayAABB(o, d, mn, mx, tmax) {
  let t0 = 0, t1 = tmax;
  for (const k of ['x', 'y', 'z']) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < mn[k] || o[k] > mx[k]) return -1; continue; }
    let a = (mn[k] - o[k]) / d[k], b = (mx[k] - o[k]) / d[k];
    if (a > b) { const tt = a; a = b; b = tt; }
    if (a > t0) t0 = a; if (b < t1) t1 = b;
    if (t0 > t1) return -1;
  }
  return t0;
}
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - cc;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc); let t = -b - s; if (t < 0) t = -b + s; return t;
}
const hitRes = { t: 0, point: new V3(), b: null, titan: null, obj: null };
function raycast(o, d, maxT, minT, withTitans = true) {
  let best = maxT, found = false;
  hitRes.b = null; hitRes.titan = null; hitRes.obj = null;
  for (const c of colliders) {
    if (!c.on) continue;
    const t = rayAABB(o, d, c.min, c.max, best);
    if (t >= minT && t < best) { best = t; found = true; hitRes.b = c.b; hitRes.titan = null; hitRes.obj = null; }
  }
  if (withTitans) for (const ti of titans) {
    if (!ti.alive) continue;
    for (const s of ti.sph) {
      const t = raySphere(o, d, s.c, s.wr);
      if (t >= minT && t < best) { best = t; found = true; hitRes.b = null; hitRes.titan = ti; hitRes.obj = s.o; }
    }
  }
  if (!found) return null;
  hitRes.t = best; hitRes.point.copy(o).addScaledVector(d, best);
  return hitRes;
}

const HOOK_RANGE = 120;
function fireHook(h, owner) {
  if (!player.alive) return;
  const camDir = camera.getWorldDirection(_a);
  let hit = null;
  if (lockTarget && lockTarget.alive) {
    const T = lockTarget, nape = T.napeW;
    if (nape.distanceTo(player.pos) < HOOK_RANGE + 20) {
      const camRight = _b.set(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw));
      const back = _c.set(-Math.sin(T.facing), 0, -Math.cos(T.facing));
      hitRes.point.copy(nape).addScaledVector(camRight, h.side * 0.85 * T.s).addScaledVector(back, 0.45 * T.s).y += 0.25 * T.s;
      hitRes.titan = T; hitRes.obj = T.torso; hitRes.b = null; hit = hitRes;
    }
  }
  if (!hit) {
    const spread = owner === 'both' ? 0.2 : 0.42;
    const base = _d.copy(camDir);
    const tries = [[0, 0.05], [0, 0.15], [0.12, 0.1], [-0.12, 0.1], [0, 0.28], [0, -0.08], [0.25, 0.2], [-0.25, 0.2]];
    for (const [da, dp] of tries) {
      const a = -h.side * spread + da;
      const dir = _e.set(base.x * Math.cos(a) + base.z * Math.sin(a), base.y, -base.x * Math.sin(a) + base.z * Math.cos(a));
      dir.y += dp; dir.normalize();
      hit = raycast(camera.position, dir, HOOK_RANGE + cam.dist, cam.dist * 0.9);
      if (hit && hit.point.distanceTo(player.pos) < HOOK_RANGE) break;
      hit = null;
    }
    if (!hit) _f.copy(camera.position).addScaledVector(_e.copy(base).normalize(), 70);
  }
  h.state = 'fly'; h.owner = owner; h.t = 0;
  gearPos(h.side, h.head);
  if (hit) {
    h.target.copy(hit.point); h.miss = false; h.b = hit.b; h.titan = hit.titan; h.obj = hit.obj;
    if (h.obj) { h.obj.updateMatrixWorld(true); h.local.copy(h.obj.worldToLocal(_a.copy(hit.point))); }
  } else { h.target.copy(_f); h.miss = true; h.b = null; h.titan = null; h.obj = null; }
  SFX.hook();
}
function releaseHook(h) { if (h.state !== 'idle') { h.state = 'retract'; h.obj = null; h.titan = null; h.b = null; } }
function setHook(which, down) {
  if (down) {
    if (which === 'both') { fireHook(hooks[0], 'both'); fireHook(hooks[1], 'both'); }
    else fireHook(hooks[which === 'L' ? 0 : 1], which);
  } else for (const h of hooks) if (h.owner === which) releaseHook(h);
}
function updateHooks(dt) {
  const gp = _a;
  for (const h of hooks) {
    if (h.state === 'idle') { h.line.visible = false; h.headMesh.visible = false; continue; }
    if (h.obj) {
      if (h.titan && !h.titan.alive) releaseHook(h);
      else h.target.copy(h.obj.localToWorld(_b.copy(h.local)));
    }
    if (h.b && h.b.collapsed) releaseHook(h);
    gearPos(h.side, gp);
    h.t += dt;
    if (h.state === 'fly') {
      const to = _c.copy(h.target).sub(h.head), dist = to.length(), step = 230 * dt;
      if (dist <= step) {
        h.head.copy(h.target);
        if (h.miss) { h.state = 'retract'; }
        else {
          h.state = 'attached'; h.len = h.head.distanceTo(player.pos.clone().setY(player.pos.y + 0.75));
          SFX.attach();
          emit(h.head, 6, { color: 0xffe08a, speed: 6, life: 0.25, size: 0.18, grav: 10 });
          if (h.titan) { emit(h.head, 8, { color: 0xb3121a, speed: 5, life: 0.5, size: 0.25 * h.titan.s * 0.5, grav: 12 }); }
        }
      } else h.head.addScaledVector(to, step / dist);
    } else if (h.state === 'attached') {
      h.head.copy(h.target);
    } else if (h.state === 'retract') {
      const to = _c.copy(gp).sub(h.head), dist = to.length(), step = 260 * dt;
      if (dist <= step + 0.3) { h.state = 'idle'; h.line.visible = false; h.headMesh.visible = false; continue; }
      h.head.addScaledVector(to, step / dist);
    }
    // vẽ dây
    const arr = h.line.geometry.attributes.position.array;
    const len = gp.distanceTo(h.head);
    const sag = h.state === 'attached' ? 0 : Math.min(2.5, len * 0.06);
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      arr[i * 3] = lerp(gp.x, h.head.x, t);
      arr[i * 3 + 1] = lerp(gp.y, h.head.y, t) - Math.sin(t * Math.PI) * sag + (h.state === 'fly' ? Math.sin(t * 20 + h.t * 40) * 0.08 * (1 - t) : 0);
      arr[i * 3 + 2] = lerp(gp.z, h.head.z, t);
    }
    h.line.geometry.attributes.position.needsUpdate = true;
    h.line.visible = true; h.headMesh.visible = true;
    h.headMesh.position.copy(h.head); h.headMesh.lookAt(gp);
  }
}

// ---------------------------------------------------------------- TITAN
const SKINS = ['#e8b896', '#d9a07a', '#f0c8a8', '#c98e6c', '#e2ad8c'];
const titanFaceCache = {};
function titanFace(skin, ab) {
  const key = skin + ab;
  if (titanFaceCache[key]) return titanFaceCache[key];
  const sd = shade(skin, -40);
  const t = makeTex(16, 16, (g) => {
    noise(g, 16, 16, skin, 8);
    px(g, 3, 3, sd, 4, 1); px(g, 9, 3, sd, 4, 1);
    if (ab) { px(g, 2, 4, '#f4f1e8', 5, 4); px(g, 9, 4, '#f4f1e8', 5, 4); px(g, 4, 5, '#111', 2, 2); px(g, 10, 6, '#111', 2, 1); }
    else { px(g, 3, 4, '#f4f1e8', 4, 3); px(g, 9, 4, '#f4f1e8', 4, 3); px(g, 4, 5, '#111', 2, 1); px(g, 10, 5, '#111', 2, 1); }
    px(g, 7, 8, sd, 2, 2);
    px(g, 2, 11, '#5a2420', 12, 1); px(g, 1, 10, '#5a2420'); px(g, 14, 10, '#5a2420');
    for (let x = 2; x < 14; x++) { px(g, x, 12, x % 2 ? '#b9ae95' : '#efe9d8'); }
    for (let x = 3; x < 13; x++) { px(g, x, 13, x % 2 ? '#efe9d8' : '#b9ae95'); }
    px(g, 3, 14, '#5a2420', 10, 1);
  });
  return (titanFaceCache[key] = t);
}
function titanChest(skin) {
  const sd = shade(skin, -28);
  return makeTex(16, 16, (g) => {
    noise(g, 16, 16, skin, 6);
    px(g, 2, 5, sd, 5, 1); px(g, 9, 5, sd, 5, 1); px(g, 7, 1, sd, 2, 4);
    px(g, 7, 7, sd, 2, 6); px(g, 5, 9, sd, 6, 1); px(g, 5, 11, sd, 6, 1); px(g, 7, 13, shade(skin, -55), 2, 1);
  });
}

const titans = [];
class Titan {
  constructor(x, z, s, ab) {
    this.s = s; this.ab = ab; this.alive = true; this.state = 'wander';
    this.facing = rand(0, Math.PI * 2); this.walkT = 0; this.attackT = 0; this.atk = null; this.stagger = 0; this.blockT = 0; this.deadT = 0;
    this.speed = ab ? 10 : rand(4.2, 5.6); this.turnRate = ab ? 3 : 1.6; this.cool = rand(0.5, 1.5);
    this.target = pick(streetPts).clone(); this.napeW = new V3(); this.stepPhase = 0;
    const skin = pick(SKINS), sd = shade(skin, -22);
    const R = this.root = new THREE.Group(); R.position.set(x, 0, z); R.scale.setScalar(s); R.rotation.y = this.facing;
    this.legs = [];
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0.48 * sx, 1.7, 0); R.add(g);
      vbox(0.75, 1.5, 0.85, skin, g, 0, -0.75, 0);
      vbox(0.8, 0.3, 1.05, sd, g, 0, -1.55, 0.12);
      this.legs.push(g);
    }
    const T = this.torso = new THREE.Group(); T.position.y = 1.7; R.add(T);
    const sm = mat(skin);
    const tm = new THREE.Mesh(unitBox, [sm, sm, sm, sm, tmat(titanChest(skin)), sm]);
    tm.scale.set(1.9, 1.95, 1.25); tm.position.y = 0.95; tm.castShadow = true; T.add(tm);
    vbox(1.95, 0.35, 1.3, shade(skin, -35), T, 0, 0.12, 0); // khố
    this.arms = []; this.hands = [];
    for (const sx of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(1.15 * sx, 1.75, 0); T.add(g);
      vbox(0.55, 1.25, 0.6, skin, g, 0, -0.6, 0);
      vbox(0.5, 0.95, 0.55, skin, g, 0, -1.55, 0);
      vbox(0.72, 0.6, 0.72, sd, g, 0, -2.25, 0);
      this.arms.push(g);
    }
    const H = this.head = new THREE.Group(); H.position.set(0, 1.95, 0); T.add(H);
    const hm = new THREE.Mesh(unitBox, [sm, sm, sm, sm, tmat(titanFace(skin, ab)), sm]);
    hm.scale.set(2.6, 2.35, 2.3); hm.position.set(0, 1.15, 0.15); hm.castShadow = true; H.add(hm);
    vbox(0.25, 0.6, 0.4, sd, H, 1.38, 1.1, 0); vbox(0.25, 0.6, 0.4, sd, H, -1.38, 1.1, 0);
    const hs = (Math.random() * 4) | 0, hc = pick(['#2a2420', '#5a3a22', '#c9a55a', '#7a6a5a']);
    if (hs >= 1) vbox(2.7, 0.45, 2.4, hc, H, 0, 2.38, 0.12);
    if (hs >= 2) { vbox(2.75, 1.1, 0.5, hc, H, 0, 1.85, -0.95); vbox(0.4, 1.0, 2.0, hc, H, 1.3, 1.9, 0.1); vbox(0.4, 1.0, 2.0, hc, H, -1.3, 1.9, 0.1); }
    if (hs === 3) vbox(2.6, 1.7, 0.4, hc, H, 0, 1.25, -1.05);
    this.nape = new THREE.Object3D(); this.nape.position.set(0, 1.9, -0.68); T.add(this.nape);
    // hitbox cầu (local -> world)
    const S = (o, x, y, z, r) => ({ o, l: new V3(x, y, z), r, c: new V3(), wr: r * s });
    this.sph = [S(H, 0, 1.15, 0.15, 1.3), S(T, 0, 1.2, 0, 0.95), S(T, 0, 0.35, 0, 0.9),
      S(this.legs[0], 0, -0.9, 0, 0.5), S(this.legs[1], 0, -0.9, 0, 0.5),
      S(this.arms[0], 0, -1.0, 0, 0.4), S(this.arms[1], 0, -1.0, 0, 0.4),
      S(this.arms[0], 0, -2.25, 0, 0.48), S(this.arms[1], 0, -2.25, 0, 0.48)];
    this.handSph = [this.sph[7], this.sph[8]];
    scene.add(R);
    this.refresh();
  }
  refresh() {
    this.root.updateMatrixWorld(true);
    for (const s of this.sph) s.c.copy(s.l).applyMatrix4(s.o.matrixWorld);
    this.nape.getWorldPosition(this.napeW);
  }
  get pos() { return this.root.position; }
  kill() {
    this.alive = false; this.state = 'dying'; this.deadT = 0;
    if (lockTarget === this) setLock(null);
    for (const h of hooks) if (h.titan === this) releaseHook(h);
  }
  hitBody(point) {
    this.stagger = 0.55;
    emit(point, 18, { color: 0xc0101c, speed: 9, life: 0.7, size: 0.35, grav: 18, cj: 0.08 });
    emit(point, 5, { color: 0xffffff, speed: 2, up: 3, life: 1.2, size: 0.8, grow: 2, drag: 2 });
  }
  update(dt) {
    const R = this.root, s = this.s;
    if (this.state === 'dying' || this.state === 'dead') return this.updateDeath(dt);
    const p = player.pos;
    const dx = p.x - R.position.x, dz = p.z - R.position.z, dist = Math.hypot(dx, dz);
    if (this.state !== 'attack') {
      if (player.alive && dist < 80) this.state = 'chase';
      else if (this.state === 'chase' && (dist > 120 || !player.alive)) this.state = 'wander';
    }
    this.cool -= dt;
    let moveSpeed = 0, wantFace = this.facing;
    if (this.stagger > 0) { this.stagger -= dt; }
    else if (this.state === 'wander') {
      const tx = this.target.x - R.position.x, tz = this.target.z - R.position.z;
      if (Math.hypot(tx, tz) < 4) this.target.copy(pick(streetPts)).add(_a.set(rand(-4, 4), 0, rand(-4, 4)));
      wantFace = Math.atan2(tx, tz); moveSpeed = this.speed * 0.55;
    } else if (this.state === 'chase') {
      wantFace = Math.atan2(dx, dz); moveSpeed = this.speed;
      const reach = 3.1 * s;
      if (dist < reach && p.y < 7.2 * s && this.cool <= 0) this.startAttack(dx, dz, dist);
      else if (dist < reach * 0.6) moveSpeed = 0;
    } else if (this.state === 'attack') {
      wantFace = Math.atan2(dx, dz);
      this.updateAttack(dt);
    }
    // quay người
    const ad = angDiff(this.facing, wantFace);
    const tr = (this.state === 'attack' ? 0.6 : this.turnRate) * dt;
    this.facing += clamp(ad, -tr, tr);
    R.rotation.y = this.facing;
    if (Math.abs(ad) > 1.2) moveSpeed *= 0.25;
    // di chuyển + va chạm nhà
    if (moveSpeed > 0) {
      R.position.x += Math.sin(this.facing) * moveSpeed * dt;
      R.position.z += Math.cos(this.facing) * moveSpeed * dt;
      this.walkT += dt * moveSpeed / s * 1.35;
    }
    this.collide(dt);
    this.animate(dt, moveSpeed, dist);
    this.refresh();
  }
  collide(dt) {
    const R = this.root.position, rad = 1.0 * this.s;
    let blocked = null;
    for (const c of colliders) {
      if (!c.on || c.kind === 'roof') continue;
      if (c.b && c.b.collapsed) continue;
      const cx = clamp(R.x, c.min.x, c.max.x), cz = clamp(R.z, c.min.z, c.max.z);
      let dx = R.x - cx, dz = R.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= rad * rad) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); R.x += dx / d * (rad - d); R.z += dz / d * (rad - d); }
      else { R.x += (R.x > (c.min.x + c.max.x) / 2 ? 1 : -1) * rad; }
      if (c.b && c.b.collapsible) blocked = c.b;
    }
    if (blocked && this.state === 'chase') {
      this.blockT += dt;
      if (this.blockT > 1.1) { collapseBuilding(blocked); this.blockT = 0; }
    } else this.blockT = Math.max(0, this.blockT - dt);
    for (const o of titans) {
      if (o === this || !o.alive) continue;
      const dx = R.x - o.root.position.x, dz = R.z - o.root.position.z, d = Math.hypot(dx, dz), m = (this.s + o.s) * 1.1;
      if (d < m && d > 0.01) { R.x += dx / d * (m - d) * 0.5; R.z += dz / d * (m - d) * 0.5; }
    }
    R.x = clamp(R.x, -WALL + 6, WALL - 6); R.z = clamp(R.z, -WALL + 6, WALL - 6);
  }
  startAttack(dx, dz, dist) {
    this.state = 'attack'; this.attackT = 0; this.didHit = false;
    const py = player.pos.y, s = this.s;
    const localX = dx * Math.cos(this.facing) - dz * Math.sin(this.facing); // >0 => bên trái titan (+x)
    if (py > 4.2 * s) this.atk = { type: 'high', arm: 2 };
    else if (py < 1.6 * s) this.atk = { type: 'grab', arm: 2 };
    else this.atk = { type: 'swipe', arm: localX > 0 ? 1 : 0 };
    const k = this.ab ? 0.75 : 1;
    this.atk.wind = 0.6 * k; this.atk.act = 0.32 * k; this.atk.rec = 0.65 * k;
  }
  updateAttack(dt) {
    const a = this.atk; this.attackT += dt;
    const t = this.attackT;
    if (t > a.wind && t < a.wind + a.act + a.rec * 0.45 && !this.didHit) {
      // kiểm tra trúng Levi
      this.refresh();
      for (const hs of this.handSph) {
        if (hs.c.distanceTo(player.center) < hs.wr + 1.2) { this.didHit = true; hurtPlayer(28, this); break; }
      }
      // phá nhà
      for (const hs of this.handSph) for (const c of colliders) {
        if (c.kind !== 'body' || !c.b || c.b.collapsed || !c.b.collapsible) continue;
        if (hs.c.x > c.min.x - 0.5 && hs.c.x < c.max.x + 0.5 && hs.c.z > c.min.z - 0.5 && hs.c.z < c.max.z + 0.5 && hs.c.y < c.max.y) collapseBuilding(c.b);
      }
    }
    if (t > a.wind + a.act + a.rec) { this.state = 'chase'; this.cool = this.ab ? 0.4 : rand(0.6, 1.4); }
  }
  animate(dt, moveSpeed, dist) {
    const [L, Rr] = this.legs, [AL, AR] = this.arms, T = this.torso, H = this.head;
    const w = this.walkT, mv = moveSpeed > 0.1 ? 1 : 0;
    const sw = Math.sin(w) * 0.55 * mv;
    L.rotation.x = sw; Rr.rotation.x = -sw;
    let alx = -sw * 0.6, arx = sw * 0.6, alz = 0.12, arz = -0.12, tx = 0.05 * mv, tz = Math.sin(w) * 0.05 * mv;
    if (this.ab && mv) { alx = -1.3 + Math.sin(w * 2) * 0.6; arx = -1.3 - Math.sin(w * 2) * 0.6; alz = 0.7; arz = -0.7; tx = 0.4; }
    if (this.stagger > 0) { tx = -0.35; alz = 0.9; arz = -0.9; }
    if (this.state === 'attack') {
      const a = this.atk, t = this.attackT;
      const pw = clamp(t / a.wind, 0, 1), pa = clamp((t - a.wind) / a.act, 0, 1), pr = clamp((t - a.wind - a.act) / a.rec, 0, 1);
      const ease = (x) => x * x * (3 - 2 * x);
      if (a.type === 'swipe') {
        let ax = lerp(-0.3, -0.7, ease(pw)), az = lerp(0, 1.5, ease(pw));
        ax = lerp(ax, -1.5, ease(pa)); az = lerp(az, -0.5, ease(pa));
        ax = lerp(ax, 0, ease(pr)); az = lerp(az, 0.1, ease(pr));
        if (a.arm === 1) { arx = ax; arz = -az; } else { alx = ax; alz = az; }
        tz = (a.arm === 1 ? -1 : 1) * 0.15 * (ease(pa) - ease(pr));
      } else if (a.type === 'grab') {
        let ax = lerp(0, -2.7, ease(pw)); ax = lerp(ax, -2.0, ease(pa)); ax = lerp(ax, 0, ease(pr));
        alx = arx = ax; alz = -0.4 * ease(pw); arz = 0.4 * ease(pw);
        tx = lerp(-0.15 * ease(pw), 1.3, ease(pa)) * (1 - ease(pr));
      } else {
        let ax = lerp(0, -0.6, ease(pw)); ax = lerp(ax, -3.05, ease(pa)); ax = lerp(ax, 0, ease(pr));
        alx = arx = ax; alz = 0.25; arz = -0.25; tx = -0.2 * ease(pa) * (1 - ease(pr));
        this.root.position.y = Math.sin(pa * Math.PI) * 0.6 * this.s * (1 - pr);
      }
    }
    AL.rotation.x = damp(AL.rotation.x, alx, 14, dt); AR.rotation.x = damp(AR.rotation.x, arx, 14, dt);
    AL.rotation.z = damp(AL.rotation.z, -alz, 14, dt); AR.rotation.z = damp(AR.rotation.z, -arz, 14, dt);
    T.rotation.x = damp(T.rotation.x, tx, this.state === 'attack' ? 16 : 8, dt); T.rotation.z = damp(T.rotation.z, tz, 8, dt);
    if (this.state !== 'attack' || this.atk.type !== 'high') this.root.position.y = Math.abs(Math.sin(w)) * 0.12 * this.s * mv;
    // quay đầu nhìn Levi
    let hy = 0, hx = 0;
    if (this.state === 'chase' || this.state === 'attack') {
      const p = player.pos, R = this.root.position;
      hy = clamp(angDiff(this.facing, Math.atan2(p.x - R.x, p.z - R.z)), -1.1, 1.1);
      hx = -clamp(Math.atan2(p.y - 4.5 * this.s, Math.max(1, dist)), -0.5, 0.8);
    } else hy = Math.sin(this.walkT * 0.3) * 0.4;
    H.rotation.y = damp(H.rotation.y, hy, 4, dt); H.rotation.x = damp(H.rotation.x, hx, 4, dt);
    // bước chân
    const ph = Math.floor(w / Math.PI);
    if (mv && ph !== this.stepPhase) {
      this.stepPhase = ph;
      const d = this.root.position.distanceTo(player.pos);
      if (d < 70) { SFX.step(clamp(1 - d / 70, 0, 1) * this.s / 2); shake = Math.max(shake, (1 - d / 70) * 0.25 * this.s / 2); }
    }
  }
  updateDeath(dt) {
    const R = this.root;
    this.deadT += dt;
    if (this.state === 'dying') {
      const k = clamp(this.deadT / 1.5, 0, 1);
      R.rotation.x = k * k * Math.PI / 2 * 0.97;
      this.torso.rotation.x = damp(this.torso.rotation.x, 0.2, 3, dt);
      this.arms[0].rotation.x = damp(this.arms[0].rotation.x, -2.4, 3, dt); this.arms[1].rotation.x = damp(this.arms[1].rotation.x, -2.6, 3, dt);
      if (Math.random() < 0.5) emit(this.napeW, 1, { color: 0xffffff, speed: 1.5, up: 3, life: 1.5, size: 0.8 * this.s, grow: 1.5, drag: 1.5, jitter: 0.5 });
      if (k >= 1) {
        this.state = 'dead'; this.deadT = 0;
        const fp = _a.set(Math.sin(this.facing), 0, Math.cos(this.facing)).multiplyScalar(4 * this.s).add(R.position);
        emit(fp, 40, { color: 0xb9ab90, speed: 14, up: 2, life: 1.2, size: 1.0, grow: 2, drag: 3, jitter: 3 * this.s, cj: 0.05 });
        const d = R.position.distanceTo(player.pos);
        shake = Math.max(shake, clamp(1.4 - d / 60, 0, 1.2)); SFX.crash();
      }
      this.refresh();
    } else {
      // bốc hơi & tan biến
      if (Math.random() < 0.45) {
        const sph = pick(this.sph);
        emit(sph.c, 1, { color: 0xf4f4f4, speed: 1.5, up: 4, life: 1.8, size: 0.6 * this.s, grow: 1.2, drag: 1, jitter: sph.wr });
      }
      if (this.deadT > 2.5) R.position.y -= dt * 0.8 * this.s;
      if (this.deadT > 6) { scene.remove(R); this.removed = true; }
      this.refresh();
    }
  }
}
function spawnTitan() {
  const far = streetPts.filter((p) => p.distanceTo(player.pos) > 75);
  const sp = pick(far.length ? far : streetPts);
  const ab = Math.random() < 0.2;
  const t = new Titan(sp.x + rand(-3, 3), sp.z + rand(-3, 3), ab ? rand(1.4, 1.9) : rand(1.6, 2.5), ab);
  titans.push(t);
}

// ---------------------------------------------------------------- phá huỷ nhà
function collapseBuilding(b) {
  if (b.collapsed || !b.collapsible) return;
  b.collapsed = true; b.collapseT = 0;
  b.body.max.y = b.h * 0.18; b.roof.on = false;
  const c = _a.set(b.x, b.h * 0.6, b.z);
  emit(c, 30, { color: 0xd8c8a8, speed: 12, up: 6, life: 1.4, size: 0.9, grav: 20, jitter: b.w * 0.4, cj: 0.15 });
  emit(c.set(b.x, b.h + 1, b.z), 12, { color: 0xa8432e, speed: 10, up: 6, life: 1.2, size: 0.8, grav: 20, jitter: b.w * 0.3 });
  emit(c.set(b.x, 2, b.z), 26, { color: 0xbab0a0, speed: 8, up: 2, life: 2, size: 2.4, grow: 2, drag: 2, jitter: b.w * 0.5, cj: 0.05 });
  const d = Math.hypot(b.x - player.pos.x, b.z - player.pos.z);
  if (d < 80) { SFX.crash(); shake = Math.max(shake, clamp(1 - d / 80, 0, 0.8)); }
}
function updateBuildings(dt) {
  for (const b of buildings) {
    if (b.collapseT < 0 || b.collapseT > 1) continue;
    b.collapseT += dt * 1.3;
    const k = Math.min(1, b.collapseT);
    b.g.scale.y = lerp(1, 0.18, k * k);
    b.g.rotation.z = Math.sin(k * 9) * 0.03 * (1 - k);
    if (k >= 1) b.collapseT = 2;
  }
}
function restoreBuildings() {
  for (const b of buildings) { b.collapsed = false; b.collapseT = -1; b.g.scale.y = 1; b.g.rotation.z = 0; b.body.max.y = b.h; b.roof.on = true; }
}

// ---------------------------------------------------------------- lock-on
let lockTarget = null;
function setLock(t) { lockTarget = t; $('bLock').classList.toggle('active', !!t); }
function toggleLock() {
  if (lockTarget) { setLock(null); toast('Bỏ khoá'); return; }
  const fwd = camera.getWorldDirection(_a);
  let best = null, bs = 1e9;
  for (const t of titans) {
    if (!t.alive) continue;
    const to = _b.copy(t.napeW).sub(camera.position); const d = to.length(); to.divideScalar(d);
    const ang = Math.acos(clamp(to.dot(fwd), -1, 1));
    const score = d * (1 + ang * 3);
    if (d < 170 && score < bs) { bs = score; best = t; }
  }
  if (best) { setLock(best); toast('ĐÃ KHOÁ GÁY TITAN'); } else toast('Không có Titan gần');
}

// ---------------------------------------------------------------- combat
let hitStop = 0, shake = 0;
function doSlash() {
  const p = player;
  if (!p.alive || p.slashCD > 0 || p.swapT > 0) return;
  p.slashCD = 0.3; p.slashT = 0.28;
  if (!p.onGround) p.spinT = 0.38;
  SFX.slash();
  if (p.blade <= 0) { toast('KIẾM ĐÃ CÙN! Bấm THAY KIẾM'); return; }
  spawnTrail(p.facing, rand(-0.5, 0.5), p.onGround ? 1 : 1.3);
  spawnTrail(p.facing + 2, rand(-0.5, 0.5), p.onGround ? 0.9 : 1.2);
  // gáy?
  let killT = null, kd = 1e9;
  for (const t of titans) {
    if (!t.alive) continue;
    const d = t.napeW.distanceTo(p.center);
    if (d < 2.6 + 0.6 * t.s && d < kd) { kd = d; killT = t; }
  }
  if (killT) {
    killT.kill(); p.kills++; p.blade = Math.max(0, p.blade - 18);
    emit(killT.napeW, 45, { color: 0xc0101c, speed: 16, life: 0.9, size: 0.45, grav: 20, cj: 0.1 });
    emit(killT.napeW, 12, { color: 0xffffff, speed: 4, up: 4, life: 1.5, size: 1.4, grow: 2, drag: 2 });
    hitStop = 0.18; shake = Math.max(shake, 0.6); SFX.kill();
    toast('TIÊU DIỆT!', true);
    p.vel.y = Math.max(p.vel.y, 9);
    return;
  }
  // thân
  for (const t of titans) {
    if (!t.alive) continue;
    for (const s of t.sph) {
      if (s.c.distanceTo(p.center) < s.wr + 1.3) {
        const pt = _a.copy(p.center).sub(s.c).setLength(s.wr).add(s.c);
        t.hitBody(pt); p.blade = Math.max(0, p.blade - 10); SFX.hit(); shake = Math.max(shake, 0.25); hitStop = 0.05;
        if (Math.random() < 0.5) toast('Phải chém vào GÁY!');
        return;
      }
    }
  }
}
function doSwap() {
  const p = player;
  if (!p.alive || p.swapT > 0) return;
  if (p.spares <= 0) { toast('Hết lưỡi dự phòng! Tìm hòm tiếp tế'); return; }
  if (p.blade >= 100) { toast('Kiếm vẫn còn sắc'); return; }
  p.swapT = 0.55; SFX.swap();
}
function hurtPlayer(dmg, src) {
  const p = player;
  if (!p.alive || p.inv > 0) return;
  p.hp -= dmg; p.inv = 1.2; p.hurtT = 0.5; p.lastHurt = 0;
  SFX.hurt(); shake = Math.max(shake, 0.8);
  for (const h of hooks) releaseHook(h);
  const away = _a.copy(p.pos).sub(src.root.position).setY(0).normalize();
  p.vel.copy(away.multiplyScalar(18)).y = 10;
  emit(p.center, 12, { color: 0xd01020, speed: 7, life: 0.6, size: 0.15, grav: 18 });
  if (p.hp <= 0) { p.hp = 0; p.alive = false; p.deadT = 0; setLock(null); }
}

// ---------------------------------------------------------------- input
const input = { mx: 0, my: 0, gas: false, gasE: false, jumpE: false, slashE: false, swapE: false, lockE: false, keys: {} };
const hint = $('hint');
let started = false;
function startGame() { if (started) return; started = true; hint.classList.add('gone'); unlockAudio(); }
hint.addEventListener('pointerdown', (e) => { e.preventDefault(); startGame(); });
setTimeout(startGame, 9000);

function press(name, down) {
  switch (name) {
    case 'slash': if (down) input.slashE = true; break;
    case 'jump': if (down) input.jumpE = true; break;
    case 'swap': if (down) input.swapE = true; break;
    case 'lock': if (down) input.lockE = true; break;
    case 'gas': if (down && !input.gas) input.gasE = true; input.gas = down; break;
    case 'hook': setHook('both', down); break;
    case 'hookL': setHook('L', down); break;
    case 'hookR': setHook('R', down); break;
  }
}
document.querySelectorAll('[data-b]').forEach((el) => {
  const name = el.dataset.b;
  let pid = null;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); startGame(); unlockAudio();
    if (pid !== null) return;
    pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {}
    el.classList.add('on'); press(name, true);
  });
  const up = (e) => { if (e.pointerId !== pid) return; pid = null; el.classList.remove('on'); press(name, false); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
});

// joystick + xoay camera
const touchEl = $('touch'), joy = $('joy'), knob = $('knob');
let joyId = null, joyCx = 0, joyCy = 0, camId = null, camLx = 0, camLy = 0;
const joyHome = () => { joy.style.left = ''; joy.style.top = ''; joy.style.bottom = ''; };
touchEl.addEventListener('pointerdown', (e) => {
  e.preventDefault(); startGame(); unlockAudio();
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement !== touchEl && touchEl.requestPointerLock) { try { touchEl.requestPointerLock(); } catch (_) {} }
    if (e.button === 0) input.slashE = true;
    if (e.button === 2) setHook('both', true);
    camId = e.pointerId; camLx = e.clientX; camLy = e.clientY;
    return;
  }
  if (e.clientX < window.innerWidth * 0.42 && joyId === null) {
    joyId = e.pointerId;
    const r = joy.getBoundingClientRect();
    joyCx = e.clientX; joyCy = e.clientY;
    joy.style.left = (e.clientX - r.width / 2) + 'px'; joy.style.top = (e.clientY - r.height / 2) + 'px'; joy.style.bottom = 'auto';
    joy.classList.add('active');
  } else if (camId === null) { camId = e.pointerId; camLx = e.clientX; camLy = e.clientY; }
  try { touchEl.setPointerCapture(e.pointerId); } catch (_) {}
});
touchEl.addEventListener('pointermove', (e) => {
  if (e.pointerId === joyId) {
    const r = joy.getBoundingClientRect().width / 2;
    let dx = e.clientX - joyCx, dy = e.clientY - joyCy; const l = Math.hypot(dx, dy);
    if (l > r) { dx *= r / l; dy *= r / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    input.mx = dx / r; input.my = -dy / r;
  } else if (e.pointerId === camId && document.pointerLockElement !== touchEl) {
    const sens = e.pointerType === 'mouse' ? 0.005 : 0.0075;
    cam.yaw -= (e.clientX - camLx) * sens; cam.pitch += (e.clientY - camLy) * sens * 0.8;
    camLx = e.clientX; camLy = e.clientY; cam.idle = 0;
  }
});
const endPtr = (e) => {
  if (e.pointerId === joyId) { joyId = null; input.mx = input.my = 0; knob.style.transform = ''; joy.classList.remove('active'); joyHome(); }
  if (e.pointerId === camId) camId = null;
  if (e.pointerType === 'mouse' && e.button === 2) setHook('both', false);
};
touchEl.addEventListener('pointerup', endPtr); touchEl.addEventListener('pointercancel', endPtr);
touchEl.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === touchEl) { cam.yaw -= e.movementX * 0.0035; cam.pitch += e.movementY * 0.0035; cam.idle = 0; }
});
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

const KEYMAP = { KeyF: 'hook', KeyQ: 'hookL', KeyE: 'hookR', ShiftLeft: 'gas', ShiftRight: 'gas', Space: 'jump', KeyJ: 'slash', KeyR: 'swap', KeyT: 'lock', Tab: 'lock' };
window.addEventListener('keydown', (e) => {
  startGame(); unlockAudio();
  if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
  if (input.keys[e.code]) return;
  input.keys[e.code] = true;
  if (KEYMAP[e.code]) press(KEYMAP[e.code], true);
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; if (KEYMAP[e.code]) press(KEYMAP[e.code], false); });
window.addEventListener('blur', () => { input.keys = {}; input.gas = false; for (const h of hooks) releaseHook(h); });

// ---------------------------------------------------------------- camera
const cam = { yaw: Math.PI, pitch: 0.22, dist: 6, fov: 72, idle: 9, focus: new V3() };
function updateCamera(dt) {
  const p = player, spd = p.vel.length();
  cam.idle += dt;
  const attached = hooks.some((h) => h.state === 'attached');
  if (lockTarget && lockTarget.alive && cam.idle > 0.35) {
    const n = lockTarget.napeW;
    const ty = Math.atan2(n.x - p.pos.x, n.z - p.pos.z);
    cam.yaw += angDiff(cam.yaw, ty) * Math.min(1, dt * 2.5);
    const tp = -Math.atan2(n.y - (p.pos.y + 1.3), Math.hypot(n.x - p.pos.x, n.z - p.pos.z)) + 0.18;
    cam.pitch = damp(cam.pitch, clamp(tp, -0.9, 1.1), 2, dt);
  } else if (!p.onGround && spd > 14 && cam.idle > 0.8) {
    const ty = Math.atan2(p.vel.x, p.vel.z);
    cam.yaw += angDiff(cam.yaw, ty) * Math.min(1, dt * 1.1);
  }
  cam.pitch = clamp(cam.pitch, -1.05, 1.35);
  const want = 4.6 + Math.min(spd, 55) * 0.075 + (attached ? 0.8 : 0);
  cam.dist = damp(cam.dist, want, 3, dt);
  cam.focus.x = damp(cam.focus.x, p.pos.x, 20, dt); cam.focus.z = damp(cam.focus.z, p.pos.z, 20, dt);
  cam.focus.y = damp(cam.focus.y, p.pos.y + 1.35, 16, dt);
  if (cam.focus.distanceTo(p.pos) > 8) cam.focus.copy(p.pos).y += 1.35;
  const cy = Math.cos(cam.pitch), look = _a.set(Math.sin(cam.yaw) * cy, -Math.sin(cam.pitch), Math.cos(cam.yaw) * cy);
  const right = _b.set(-Math.cos(cam.yaw), 0, Math.sin(cam.yaw));
  const origin = _c.copy(cam.focus).addScaledVector(right, 0.6);
  const back = _d.copy(look).negate();
  let dist = cam.dist;
  const hit = raycast(origin, back, dist + 0.5, 0, false);
  if (hit) dist = Math.max(1.0, hit.t - 0.45);
  camera.position.copy(origin).addScaledVector(back, dist);
  if (camera.position.y < 0.4) camera.position.y = 0.4;
  if (shake > 0) {
    camera.position.x += rand(-1, 1) * shake * 0.35; camera.position.y += rand(-1, 1) * shake * 0.35;
    shake = Math.max(0, shake - dt * 2.2);
  }
  camera.lookAt(_e.copy(camera.position).add(look));
  cam.fov = damp(cam.fov, 70 + Math.min(spd, 55) * 0.4, 4, dt);
  camera.fov = cam.fov; camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- player update
const _mv = new V3(), _acc = new V3(), _anc = new V3();
function updatePlayer(dt) {
  const p = player, m = p.model;
  p.slashCD -= dt; p.inv -= dt; p.hurtT -= dt; p.lastHurt += dt;
  if (p.slashT > 0) p.slashT -= dt;
  if (p.spinT > 0) p.spinT -= dt;
  if (p.flipT > 0) p.flipT -= dt;
  if (p.swapT > 0) { p.swapT -= dt; if (p.swapT <= 0) { p.blade = 100; p.spares--; toast('Đã thay lưỡi kiếm mới'); } }

  // input -> hướng thế giới theo camera
  let ix = input.mx, iy = input.my;
  const K = input.keys;
  if (K.KeyW || K.ArrowUp) iy += 1; if (K.KeyS || K.ArrowDown) iy -= 1;
  if (K.KeyD || K.ArrowRight) ix += 1; if (K.KeyA || K.ArrowLeft) ix -= 1;
  const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
  _mv.set(fx * iy - fz * ix, 0, fz * iy + fx * ix);
  const ml = _mv.length(); if (ml > 1) _mv.divideScalar(ml);

  if (!p.alive) { input.slashE = input.jumpE = input.swapE = input.lockE = input.gasE = false; input.gas = false; }
  if (input.slashE) { input.slashE = false; doSlash(); }
  if (input.swapE) { input.swapE = false; doSwap(); }
  if (input.lockE) { input.lockE = false; toggleLock(); }

  const attached = hooks.filter((h) => h.state === 'attached');
  const camDir = camera.getWorldDirection(_f);

  if (input.jumpE) {
    input.jumpE = false;
    if (p.onGround) { p.vel.y = 10.5; p.onGround = false; }
    else if (p.gas > 4 && p.flipT <= 0) { p.vel.y = Math.max(p.vel.y, 0) + 8; p.vel.addScaledVector(_mv, 6); p.flipT = 0.5; p.gas -= 4; SFX.burst(); }
  }
  // GAS
  let gasOn = input.gas && p.gas > 0 && p.alive;
  const boost = _e.set(0, 0, 0);
  if (gasOn || input.gasE) {
    boost.copy(camDir);
    if (attached.length) { _anc.set(0, 0, 0); for (const h of attached) _anc.add(_a.copy(h.head).sub(p.pos).normalize()); boost.add(_anc.normalize()); }
    boost.addScaledVector(_mv, 0.8);
    if (!attached.length) boost.y += 0.55;
    boost.normalize();
  }
  if (input.gasE) {
    input.gasE = false;
    if (p.gas > 5 && p.alive) { p.vel.addScaledVector(boost, 12); p.gas -= 5; SFX.burst(); if (p.onGround) p.vel.y = Math.max(p.vel.y, 6); emit(p.center, 8, { color: 0xffffff, speed: 6, life: 0.35, size: 0.18, drag: 4, dir: _a.copy(boost).negate(), spread: 0.8 }); }
  }
  if (actx && gasGain) gasGain.gain.setTargetAtTime(gasOn ? 0.13 : (attached.length ? 0.03 : 0), actx.currentTime, 0.05);

  const steps = p.vel.lengthSq() > 900 ? 3 : 2, h = dt / steps;
  for (let s = 0; s < steps; s++) {
    _acc.set(0, -G, 0);
    if (p.alive && attached.length) {
      for (const hk of attached) {
        const to = _a.copy(hk.head).sub(p.center); const d = to.length(); to.divideScalar(d || 1);
        hk.len = Math.min(hk.len, d);
        hk.len = Math.max(1.4, hk.len - (gasOn ? 20 : 11) * h);
        const pull = (lockTarget && hk.titan === lockTarget ? 52 : 36) / attached.length * 1.35 * clamp(d / 3, 0.15, 1);
        _acc.addScaledVector(to, pull);
        if (d < 2.2) p.vel.multiplyScalar(Math.exp(-5 * h));
      }
      _acc.addScaledVector(_mv, 24);
      p.gas = Math.max(0, p.gas - 1.2 * h);
    } else if (!p.onGround) _acc.addScaledVector(_mv, 9);
    if (gasOn) { _acc.addScaledVector(boost, attached.length ? 40 : 46); }
    // chạy trên mặt đất
    if (p.onGround && !attached.length && p.alive) {
      const k = 1 - Math.exp(-(ml > 0.05 ? 14 : 10) * h);
      p.vel.x = lerp(p.vel.x, _mv.x * RUN, k); p.vel.z = lerp(p.vel.z, _mv.z * RUN, k);
    } else if (!p.alive && p.onGround) { p.vel.x *= 0.9; p.vel.z *= 0.9; }
    p.vel.addScaledVector(_acc, h);
    if (!p.onGround) { const dr = Math.exp(-0.12 * h); p.vel.x *= dr; p.vel.z *= dr; }
    const maxV = gasOn ? 68 : 58, sp = p.vel.length(); if (sp > maxV) p.vel.multiplyScalar(maxV / sp);
    p.pos.addScaledVector(p.vel, h);
    // ràng buộc dây (đu)
    for (const hk of attached) {
      p.center.copy(p.pos).y += 0.75;
      const to = _a.copy(p.center).sub(hk.head); const d = to.length();
      if (d > hk.len) {
        to.divideScalar(d);
        p.pos.addScaledVector(to, hk.len - d);
        const vr = p.vel.dot(to); if (vr > 0) p.vel.addScaledVector(to, -vr);
      }
    }
    collidePlayer();
  }
  p.center.copy(p.pos).y += 0.75;

  // tài nguyên
  if (gasOn) {
    p.gas = Math.max(0, p.gas - 14 * dt);
    if (Math.random() < 0.9) emit(_a.copy(p.center).addScaledVector(boost, -0.3), 1, { color: 0xf0f4f8, speed: 5, life: 0.3, size: 0.16, drag: 5, grow: 1.2, dir: _b.copy(boost).negate().add(UP).normalize(), spread: 0.5, cj: 0.05 });
    if (p.gas <= 0) toast('HẾT GAS!');
  } else if (p.onGround) p.gas = Math.min(100, p.gas + 7 * dt);
  if (p.alive && p.lastHurt > 5) p.hp = Math.min(100, p.hp + 2 * dt);
  // hòm tiếp tế
  for (const s of supplies) {
    s.cd -= dt;
    s.cloth.rotation.y = Math.sin(performance.now() * 0.004) * 0.4;
    s.box.material.color.setScalar(s.cd > 0 ? 0.45 : 1);
    if (s.cd <= 0 && p.alive && s.pos.distanceTo(p.pos) < 3.6) {
      s.cd = 25; p.gas = 100; p.spares = 6; p.hp = Math.min(100, p.hp + 35); if (p.blade <= 0) p.blade = 100;
      toast('TIẾP TẾ: GAS + KIẾM + MÁU'); SFX.swap();
      emit(p.center, 14, { color: 0x6aff8a, speed: 5, up: 3, life: 0.8, size: 0.25 });
    }
  }
  // hướng nhân vật
  const hs = Math.hypot(p.vel.x, p.vel.z);
  if (p.slashT > 0 && lockTarget) p.facing += angDiff(p.facing, Math.atan2(lockTarget.napeW.x - p.pos.x, lockTarget.napeW.z - p.pos.z)) * Math.min(1, dt * 15);
  else if (hs > 1.2) p.facing += angDiff(p.facing, Math.atan2(p.vel.x, p.vel.z)) * Math.min(1, dt * (p.onGround ? 14 : 6));
  animateLevi(dt, hs, attached.length > 0, gasOn);
}

function collidePlayer() {
  const p = player, pos = p.pos, v = p.vel;
  p.onGround = false;
  if (pos.y <= 0) { pos.y = 0; if (v.y < 0) v.y = 0; p.onGround = true; }
  for (const c of colliders) {
    if (!c.on) continue;
    const mn = c.min, mx = c.max;
    if (pos.x + PR <= mn.x || pos.x - PR >= mx.x || pos.z + PR <= mn.z || pos.z - PR >= mx.z || pos.y + PH <= mn.y || pos.y >= mx.y) continue;
    const px1 = pos.x + PR - mn.x, px2 = mx.x - (pos.x - PR);
    const pz1 = pos.z + PR - mn.z, pz2 = mx.z - (pos.z - PR);
    const py1 = pos.y + PH - mn.y, py2 = mx.y - pos.y;
    const mxp = Math.min(px1, px2), mzp = Math.min(pz1, pz2), myp = Math.min(py1, py2);
    if (py2 <= 0.45 && py2 <= mxp + 0.2 && py2 <= mzp + 0.2 && v.y <= 2) { pos.y = mx.y; if (v.y < 0) v.y = 0; p.onGround = true; continue; }
    if (myp < mxp && myp < mzp) {
      if (py2 < py1) { pos.y = mx.y; if (v.y < 0) v.y = 0; p.onGround = true; }
      else { pos.y = mn.y - PH; if (v.y > 0) v.y = 0; }
    } else if (mxp < mzp) {
      if (px1 < px2) { pos.x = mn.x - PR; if (v.x > 0) v.x *= -0.1; } else { pos.x = mx.x + PR; if (v.x < 0) v.x *= -0.1; }
    } else {
      if (pz1 < pz2) { pos.z = mn.z - PR; if (v.z > 0) v.z *= -0.1; } else { pos.z = mx.z + PR; if (v.z < 0) v.z *= -0.1; }
    }
  }
  // không xuyên qua thân Titan
  p.center.copy(pos).y += 0.75;
  for (const t of titans) {
    if (!t.alive && t.state !== 'dying') continue;
    for (const s of t.sph) {
      const dx = p.center.x - s.c.x, dy = p.center.y - s.c.y, dz = p.center.z - s.c.z, d = Math.hypot(dx, dy, dz), r = s.wr + 0.35;
      if (d < r && d > 0.001) {
        const k = (r - d) / d; pos.x += dx * k; pos.y += dy * k; pos.z += dz * k; p.center.copy(pos).y += 0.75;
        const nx = dx / d, ny = dy / d, nz = dz / d, vn = v.x * nx + v.y * ny + v.z * nz;
        if (vn < 0) { v.x -= vn * nx; v.y -= vn * ny; v.z -= vn * nz; }
        if (ny > 0.6) p.onGround = true;
      }
    }
  }
  pos.x = clamp(pos.x, -400, 400); pos.z = clamp(pos.z, -400, 400);
}

function animateLevi(dt, hs, attached, gasOn) {
  const p = player, m = p.model;
  p.animT += dt;
  const t = p.animT;
  m.root.position.copy(p.pos);
  m.root.rotation.y = p.facing;
  let lx = 0, rx = 0, alx = 0.25, arx = 0.25, alz = 0.12, arz = -0.12, pvx = 0, pvz = 0, capeX = 0.15, headX = 0;
  let bob = 0;
  if (!p.alive) {
    p.deadT += dt;
    m.pivot.rotation.x = damp(m.pivot.rotation.x, -Math.PI / 2, 6, dt);
    m.pivot.position.y = damp(m.pivot.position.y, 0.25, 6, dt);
    return;
  }
  if (p.onGround && !attached) {
    if (hs > 0.6) {
      const ph = t * (8 + hs * 0.9), a = Math.min(1, hs / RUN);
      lx = Math.sin(ph) * 0.9 * a; rx = -lx;
      alx = 0.7 - Math.sin(ph) * 0.2 * a; arx = 0.7 + Math.sin(ph) * 0.2 * a; // ninja run: tay ra sau
      alz = 0.35; arz = -0.35; pvx = 0.35 * a; bob = Math.abs(Math.sin(ph)) * 0.06 * a; capeX = 0.3 + 0.6 * a;
    } else { bob = Math.sin(t * 2) * 0.015; capeX = 0.08; }
  } else {
    // trên không
    const vy = p.vel.y;
    lx = 0.6; rx = 0.25; alx = 0.9; arx = 0.9; alz = 0.6; arz = -0.6;
    pvx = clamp(hs / 40, 0, 0.9) - clamp(vy / 40, -0.6, 0.6);
    if (attached) { alx = -0.4; arx = -0.4; alz = 0.9; arz = -0.9; }
    capeX = 0.4 + Math.min(1.3, p.vel.length() / 25) + Math.sin(t * 30) * 0.12;
    headX = -pvx * 0.6;
  }
  if (p.slashT > 0) {
    const k = 1 - p.slashT / 0.28;
    alx = lerp(-2.4, 0.8, k); arx = lerp(-2.4, 0.8, k); alz = lerp(1.2, -0.3, k); arz = lerp(-1.2, 0.3, k);
  }
  if (p.swapT > 0) { const k = Math.sin((1 - p.swapT / 0.55) * Math.PI); alx = arx = 0.2 + k * 0.6; alz = 0.1; arz = -0.1; }
  for (const b of m.blades) b.visible = p.blade > 0 && !(p.swapT > 0 && p.swapT < 0.35);
  m.legs[0].rotation.x = damp(m.legs[0].rotation.x, lx, 18, dt); m.legs[1].rotation.x = damp(m.legs[1].rotation.x, rx, 18, dt);
  const ak = p.slashT > 0 ? 40 : 14;
  m.arms[0].rotation.x = damp(m.arms[0].rotation.x, alx, ak, dt); m.arms[1].rotation.x = damp(m.arms[1].rotation.x, arx, ak, dt);
  m.arms[0].rotation.z = damp(m.arms[0].rotation.z, -alz, ak, dt); m.arms[1].rotation.z = damp(m.arms[1].rotation.z, -arz, ak, dt);
  m.cape.rotation.x = damp(m.cape.rotation.x, capeX, 10, dt);
  m.head.rotation.x = damp(m.head.rotation.x, headX, 8, dt);
  // nhào lộn & xoay chém
  let flip = 0, spin = 0;
  if (p.flipT > 0) flip = (1 - p.flipT / 0.5) * Math.PI * 2;
  if (p.spinT > 0) spin = (1 - p.spinT / 0.38) * Math.PI * 4;
  m.pitch = damp(m.pitch || 0, pvx, 8, dt);
  m.pivot.rotation.set(m.pitch + flip, spin, pvz, 'YXZ');
  m.pivot.position.y = 0.75 + bob;
  m.root.visible = !(p.inv > 0 && Math.floor(p.inv * 20) % 2 === 0);
}

// ---------------------------------------------------------------- HUD
const hud = { hp: $('hpF'), gas: $('gasF'), blade: $('bladeF'), spares: $('spares'), kills: $('kills'), tc: $('tcount'), cross: $('cross'),
  lock: $('lockRet'), arrow: $('arrow'), speed: $('speedlines'), dmg: $('dmg'), toast: $('toast'), swap: $('bSwap') };
let toastT = 0;
function toast(msg, big) { hud.toast.textContent = msg; hud.toast.className = 'show' + (big ? ' big' : ''); toastT = big ? 1.4 : 1.6; }
const last = {};
function setW(el, key, v) { const r = Math.round(v); if (last[key] !== r) { last[key] = r; el.style.width = r + '%'; el.classList.toggle('low', r < 25); } }
const _proj = new V3();
function updateHUD(dt) {
  const p = player;
  setW(hud.hp, 'hp', p.hp); setW(hud.gas, 'gas', p.gas); setW(hud.blade, 'bl', p.blade);
  if (last.sp !== p.spares) { last.sp = p.spares; hud.spares.textContent = 'x' + p.spares; }
  if (last.k !== p.kills) { last.k = p.kills; hud.kills.textContent = p.kills; }
  const alive = titans.filter((t) => t.alive).length;
  if (last.tc !== alive) { last.tc = alive; hud.tc.textContent = alive; }
  hud.swap.classList.toggle('need', p.blade <= 0 && p.spares > 0);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) hud.toast.classList.remove('show'); }
  // tâm ngắm: có thể móc?
  const dir = camera.getWorldDirection(_a);
  const hit = raycast(camera.position, dir, HOOK_RANGE + cam.dist, cam.dist * 0.9);
  hud.cross.className = hit && hit.point.distanceTo(p.pos) < HOOK_RANGE ? (hit.titan ? 'titan' : 'hit') : '';
  const W = window.innerWidth, H = window.innerHeight;
  // khoá mục tiêu
  if (lockTarget && lockTarget.alive) {
    _proj.copy(lockTarget.napeW).project(camera);
    if (_proj.z < 1) { hud.lock.style.display = 'block'; hud.lock.style.left = ((_proj.x + 1) / 2 * W) + 'px'; hud.lock.style.top = ((1 - _proj.y) / 2 * H) + 'px'; }
    else hud.lock.style.display = 'none';
  } else hud.lock.style.display = 'none';
  // mũi tên chỉ titan gần nhất
  let near = null, nd = 1e9;
  for (const t of titans) { if (!t.alive) continue; const d = t.pos.distanceTo(p.pos); if (d < nd) { nd = d; near = t; } }
  if (near) {
    _proj.copy(near.napeW).project(camera);
    const on = _proj.z < 1 && Math.abs(_proj.x) < 0.95 && Math.abs(_proj.y) < 0.95;
    if (on) hud.arrow.style.display = 'none';
    else {
      let ax = _proj.x, ay = _proj.y; if (_proj.z > 1) { ax = -ax; ay = -ay; }
      const ang = Math.atan2(ax * W, ay * H), rr = Math.min(W, H) * 0.32;
      hud.arrow.style.display = 'block';
      hud.arrow.style.transform = `translate(${Math.sin(ang) * rr}px,${-Math.cos(ang) * rr}px) rotate(${ang}rad)`;
    }
  } else hud.arrow.style.display = 'none';
  const spd = p.vel.length();
  hud.speed.style.opacity = clamp((spd - 20) / 30, 0, 0.75).toFixed(2);
  hud.speed.style.transform = `rotate(${(Math.random() * 6) | 0}deg)`;
  hud.dmg.style.opacity = Math.max(0, p.hurtT * 2).toFixed(2);
}

// ---------------------------------------------------------------- game flow
const overEl = $('over');
function resetGame() {
  for (const t of titans) scene.remove(t.root);
  titans.length = 0;
  restoreBuildings();
  Object.assign(player, { hp: 100, gas: 100, blade: 100, spares: 6, alive: true, inv: 1.5, kills: 0, slashT: 0, spinT: 0, flipT: 0, swapT: 0, deadT: 0 });
  player.pos.set(0, 0, 14); player.vel.set(0, 0, 0); player.model.pivot.rotation.set(0, 0, 0);
  for (const h of hooks) { h.state = 'idle'; h.obj = null; h.titan = null; }
  for (const s of supplies) s.cd = 0;
  setLock(null); cam.yaw = Math.PI; cam.pitch = 0.22;
  for (let i = 0; i < 4; i++) spawnTitan();
  overEl.classList.add('hidden');
}
$('restart').addEventListener('pointerup', (e) => { e.preventDefault(); resetGame(); });
for (let i = 0; i < 4; i++) spawnTitan();
cam.focus.copy(player.pos).y += 1.35;

let spawnT = 0, lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (hitStop > 0) { hitStop -= dt; dt *= 0.12; }
  updatePlayer(dt);
  for (const t of titans) t.update(dt);
  for (let i = titans.length - 1; i >= 0; i--) if (titans[i].removed) titans.splice(i, 1);
  // duy trì số Titan
  const want = Math.min(7, 4 + Math.floor(player.kills / 3));
  if (titans.filter((t) => t.alive).length < want) { spawnT += dt; if (spawnT > 3) { spawnT = 0; spawnTitan(); } }
  updateHooks(dt);
  updateBuildings(dt);
  updateParticles(dt);
  updateTrails(dt);
  updateCamera(dt);
  // bóng đổ đi theo Levi
  sun.position.copy(player.pos).addScaledVector(SUN_DIR, 150); sun.target.position.copy(player.pos); sun.target.updateMatrixWorld();
  updateHUD(dt);
  if (!player.alive && player.deadT > 1.6 && overEl.classList.contains('hidden')) { $('overKills').textContent = player.kills; overEl.classList.remove('hidden'); }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// debug hook cho test tự động
window.__aot = { scene, renderer, player, titans, hooks, cam, buildings, input, press, setHook, toggleLock, camera };
})();
